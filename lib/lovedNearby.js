// Memory layer. Pure merge of places a visitor already loved, then a distance
// filter. Learn only: lib/taste.js weights are read and never rewritten, and
// nothing here ranks the feed or touches the Wayfind Score.
//
// Flag memory_layer_v1 stays off unless PostHog says it is exactly true.
// Preview and local hosts may force it with ?memory_layer_v1=1. The production
// host ignores that query. Flag off is the caller's job: gatherLovedNearby
// returns before it touches storage, catalog, or outcomes.

import { SIGNAL_WEIGHT } from "./taste.js";
import { distanceMiles, normalizeCoordinates } from "./deviceDistance.js";
import { isSeedCenter } from "./locationHonesty.js";
import { previewHostAllowsOverride } from "./outcomeLoopFlags.js";

export const MEMORY_LAYER_FLAG = "memory_layer_v1";
export const LOVED_NEARBY_COPY = "You loved this, and it is nearby";
export const LOVED_NEARBY_MILES = 5;
export const LOVED_NEARBY_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
export const LOVED_NEARBY_SHOWN_KEY = "wf_loved_nearby_shown_id";
export const LOVED_NEARBY_DISMISS_KEY = "wf_loved_nearby_dismissed";
export const FEEDBACK_QUEUE_KEY = "wf_feedback_queue";
export const LOVED_IT = "Loved it";

const USER_ID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PLACE_ID_RX = /^[A-Za-z0-9_.:-]{4,160}$/;
const SOURCE_RANK = { save: 5, share: 4, like: 3, feedback: 2, outcome: 1 };

function queryOn(search, key) {
  try {
    const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return q.get(key) === "1";
  } catch (e) {
    return false;
  }
}

export function readMemoryLayerEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, MEMORY_LAYER_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(MEMORY_LAYER_FLAG) === true;
  } catch (e) {
    return false;
  }
}

// A taste action counts as loved only when its existing weight is at least
// the save weight (save, like, share). Open is milder. Dislike is not loved.
export function tasteActionIsLoved(action) {
  const weight = SIGNAL_WEIGHT[action];
  const save = SIGNAL_WEIGHT.save;
  return typeof weight === "number" && typeof save === "number" && weight >= save;
}

export function visitorOrigin(center) {
  const coords = normalizeCoordinates(center);
  if (!coords || isSeedCenter(coords)) return null;
  return coords;
}

export function lovedPlaceHref(id) {
  const s = String(id || "");
  if (!PLACE_ID_RX.test(s)) return "";
  return "/p/" + encodeURIComponent(s);
}

function cleanId(id) {
  const s = String(id || "").trim();
  return PLACE_ID_RX.test(s) ? s : "";
}

function cleanName(name) {
  const s = String(name || "").replace(/\s+/g, " ").trim();
  if (!s || s.length > 80) return "";
  return s;
}

function finiteTs(ts) {
  if (ts == null || ts === "") return null;
  let n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 1e12) n *= 1000;
  return n;
}

export function placeCoordinates(place) {
  if (!place || typeof place !== "object") return null;
  const direct = normalizeCoordinates(place);
  if (direct) return direct;
  if (place.location) {
    const loc = normalizeCoordinates(place.location);
    if (loc) return loc;
  }
  const geo = place.geometry && place.geometry.location;
  if (geo) return normalizeCoordinates(geo);
  return null;
}

function hardDisliked(storage) {
  const ids = new Set();
  const mark = (map) => {
    if (!map || typeof map !== "object" || Array.isArray(map)) return;
    for (const [id, value] of Object.entries(map)) {
      if (value) {
        const clean = cleanId(id);
        if (clean) ids.add(clean);
      }
    }
  };
  mark(storage && storage.disliked);
  mark(storage && storage.dislikedItems);
  return ids;
}

function latestDislikeTs(storage, id) {
  const signals = storage && Array.isArray(storage.signals) ? storage.signals : [];
  let latest = null;
  for (const row of signals) {
    if (!row || cleanId(row.id) !== id || row.action !== "dislike") continue;
    const ts = finiteTs(row.ts) || 0;
    if (latest == null || ts > latest) latest = ts;
  }
  return latest;
}

function sourceForTaste(action) {
  if (action === "share") return "share";
  if (action === "save") return "save";
  return "like";
}

function pushLoved(bucket, disliked, record) {
  const id = cleanId(record && record.id);
  if (!id || disliked.has(id) || !SOURCE_RANK[record.source]) return;
  const next = {
    id,
    name: cleanName(record.name),
    coords: placeCoordinates(record),
    ts: finiteTs(record.ts),
    source: record.source,
  };
  const prev = bucket.get(id);
  if (!prev) {
    bucket.set(id, next);
    return;
  }
  const nextWins = SOURCE_RANK[next.source] > SOURCE_RANK[prev.source];
  const tsCandidates = [prev.ts, next.ts].filter((n) => Number.isFinite(n) && n > 0);
  bucket.set(id, {
    id,
    name: (nextWins ? next.name : prev.name) || prev.name || next.name,
    coords: (nextWins ? next.coords : prev.coords) || prev.coords || next.coords,
    ts: tsCandidates.length ? Math.max(...tsCandidates) : null,
    source: nextWins ? next.source : prev.source,
  });
}

function fromLists(lists, bucket, disliked) {
  if (!lists || typeof lists !== "object") return;
  for (const list of Object.values(lists)) {
    if (!list || typeof list !== "object") continue;
    const label = String(list.name || list.id || "").toLowerCase();
    if (label === "disliked") continue;
    const places = Array.isArray(list.places) ? list.places : [];
    for (const place of places) {
      if (!place || typeof place !== "object") continue;
      pushLoved(bucket, disliked, {
        ...place,
        ts: place.savedAt || place.ts,
        source: "save",
      });
    }
  }
}

function fromItemMap(map, source, bucket, disliked) {
  if (!map || typeof map !== "object" || Array.isArray(map)) return;
  for (const [key, entry] of Object.entries(map)) {
    const place = entry && entry.place && typeof entry.place === "object" ? entry.place : null;
    pushLoved(bucket, disliked, {
      ...(place || {}),
      id: (place && place.id) || key,
      ts: entry && entry.ts,
      source,
    });
  }
}

function fromBoolMap(map, source, bucket, disliked) {
  if (!map || typeof map !== "object" || Array.isArray(map)) return;
  for (const [id, on] of Object.entries(map)) {
    if (on === true) pushLoved(bucket, disliked, { id, source });
  }
}

function fromSignals(signals, bucket, disliked) {
  if (!Array.isArray(signals)) return;
  for (const row of signals) {
    if (!row || !tasteActionIsLoved(row.action)) continue;
    pushLoved(bucket, disliked, {
      id: row.id,
      ts: row.ts,
      source: sourceForTaste(row.action),
    });
  }
}

function feedbackAnswer(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  return String(value.answer || value.response || value.choice || value.sentiment || "").trim();
}

// The one-tap feedback card is a separate branch and may be absent. Any shape
// other than a Loved it answer is ignored.
export function feedbackLovedRecords(raw) {
  const out = [];
  const take = (fallbackId, value, ts) => {
    if (feedbackAnswer(value) !== LOVED_IT) return;
    const place = value && typeof value === "object" && value.place && typeof value.place === "object" ? value.place : null;
    const fromValue = value && typeof value === "object" ? (value.placeId || value.place_id) : "";
    const resolved = cleanId((place && place.id) || fromValue || fallbackId);
    if (!resolved) return;
    out.push({
      id: resolved,
      name: (place && place.name) || (value && value.name) || "",
      lat: place && place.lat != null ? place.lat : value && value.lat,
      lng: place && place.lng != null ? place.lng : value && value.lng,
      ts: ts != null ? ts : value && typeof value === "object" && (value.ts || value.t),
      source: "feedback",
    });
  };
  if (Array.isArray(raw)) {
    for (const row of raw) take(row && row.place && row.place.id, row, row && (row.ts || row.t));
    return out;
  }
  if (!raw || typeof raw !== "object") return out;
  const wrapped = Array.isArray(raw.items) ? raw.items : Array.isArray(raw.queue) ? raw.queue : Array.isArray(raw.answers) ? raw.answers : null;
  if (wrapped) return feedbackLovedRecords(wrapped);
  for (const [key, value] of Object.entries(raw)) {
    if (key === "items" || key === "queue" || key === "answers") continue;
    take(key, value, value && typeof value === "object" && (value.ts || value.t));
  }
  return out;
}

function fillFromCatalog(record, catalog) {
  if (!catalog || typeof catalog.get !== "function") return record;
  const found = catalog.get(record.id);
  if (!found || typeof found !== "object") return record;
  return {
    ...record,
    name: record.name || cleanName(found.name),
    coords: record.coords || placeCoordinates(found),
  };
}

export function readBrowserLovedStorage(storage) {
  const read = (key) => {
    try {
      if (!storage || typeof storage.getItem !== "function") return null;
      const raw = storage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  };
  return {
    lists: read("wayfind_lists"),
    liked: read("wf_liked"),
    likedItems: read("wf_liked_items"),
    disliked: read("wf_disliked"),
    dislikedItems: read("wf_disliked_items"),
    sharedItems: read("wf_shared_items"),
    signals: read("wf_signals"),
    feedbackQueue: read(FEEDBACK_QUEUE_KEY),
  };
}

export function readLovedSession(storage) {
  try {
    if (!storage || typeof storage.getItem !== "function") return { dismissed: false, shownId: "" };
    return {
      dismissed: storage.getItem(LOVED_NEARBY_DISMISS_KEY) === "1",
      shownId: String(storage.getItem(LOVED_NEARBY_SHOWN_KEY) || ""),
    };
  } catch (e) {
    return { dismissed: false, shownId: "" };
  }
}

function indexCatalog(catalog) {
  const map = new Map();
  if (!Array.isArray(catalog)) return map;
  for (const place of catalog) {
    const id = cleanId(place && place.id);
    if (id && !map.has(id)) map.set(id, place);
  }
  return map;
}

export function mergeLovedPlaces({ storage, catalog, serverPlaces } = {}) {
  const bag = storage && typeof storage === "object" ? storage : {};
  const disliked = hardDisliked(bag);
  const bucket = new Map();
  fromLists(bag.lists, bucket, disliked);
  fromItemMap(bag.likedItems, "like", bucket, disliked);
  fromBoolMap(bag.liked, "like", bucket, disliked);
  fromItemMap(bag.sharedItems, "share", bucket, disliked);
  fromSignals(bag.signals, bucket, disliked);
  for (const row of feedbackLovedRecords(bag.feedbackQueue)) pushLoved(bucket, disliked, row);
  for (const row of Array.isArray(serverPlaces) ? serverPlaces : []) {
    if (!row || row.source !== "outcome") continue;
    pushLoved(bucket, disliked, row);
  }
  const indexed = indexCatalog(catalog);
  const merged = [];
  for (const record of bucket.values()) {
    const filled = fillFromCatalog(record, indexed);
    const dislikeTs = latestDislikeTs(bag, filled.id);
    if (dislikeTs != null && (filled.ts == null || dislikeTs >= filled.ts)) continue;
    merged.push(filled);
  }
  return merged;
}

function withinAge(ts, now, maxAgeMs) {
  if (ts == null) return true;
  const age = now - ts;
  if (!Number.isFinite(age)) return false;
  return age <= maxAgeMs;
}

export function nearbyLovedPlaces(records, origin, opts = {}) {
  const coords = normalizeCoordinates(origin);
  if (!coords || isSeedCenter(coords)) return [];
  const maxMiles = Number.isFinite(opts.miles) ? opts.miles : LOVED_NEARBY_MILES;
  const maxAgeMs = Number.isFinite(opts.maxAgeMs) ? opts.maxAgeMs : LOVED_NEARBY_MAX_AGE_MS;
  const now = Number.isFinite(opts.now) ? opts.now : 0;
  const near = [];
  for (const record of records || []) {
    if (!record || !record.coords || !record.name) continue;
    if (!withinAge(record.ts, now, maxAgeMs)) continue;
    const miles = distanceMiles(coords, record.coords);
    if (miles == null || miles > maxMiles) continue;
    const href = lovedPlaceHref(record.id);
    if (!href) continue;
    near.push({ id: record.id, name: record.name, href, source: record.source, ts: record.ts, miles });
  }
  near.sort((a, b) => a.miles - b.miles || (b.ts || 0) - (a.ts || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return near.map(({ miles, ...rest }) => rest);
}

export function gatherLovedNearby({ enabled, origin, storage, catalog, serverPlaces, now, session, miles, maxAgeMs } = {}) {
  if (enabled !== true) return { place: null };
  const here = visitorOrigin(origin);
  if (!here) return { place: null };
  const merged = mergeLovedPlaces({ storage, catalog, serverPlaces });
  const near = nearbyLovedPlaces(merged, here, { now, miles, maxAgeMs });
  if (session && session.dismissed) return { place: null };
  if (session && session.shownId) {
    const kept = near.find((place) => place.id === session.shownId);
    return { place: kept || null };
  }
  return { place: near[0] || null };
}

export function lovedNearbyEventProps(place) {
  return {
    place_id: String(place && place.id || "").slice(0, 160),
    source: String(place && place.source || "").slice(0, 24),
  };
}

export function outcomeCountsAsLoved(row) {
  if (!row || typeof row !== "object") return false;
  if (row.item_type && row.item_type !== "place") return false;
  if (row.partner_clicked === true) return true;
  if (row.commission_usd != null && row.commission_usd !== "") {
    const money = Number(row.commission_usd);
    if (Number.isFinite(money) && money > 0) return true;
  }
  const state = String(row.sale_state || "").trim().toLowerCase();
  if (!state) return false;
  if (/cancel|refund|reject|void|fail|chargeback/.test(state)) return false;
  return /paid|approved|confirmed|complete|locked/.test(state);
}

export function outcomesToLovedPlaces(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    if (!outcomeCountsAsLoved(row)) continue;
    const id = cleanId(row.item_id);
    if (!id) continue;
    out.push({
      id,
      source: "outcome",
      ts: finiteTs(Date.parse(row.shown_at)),
    });
  }
  return out;
}

// Service-role read path. The id is the verified auth user, never a query
// param. The select list has no coordinates and no other visitor's id.
export function lovedOutcomesPath(userId) {
  const id = String(userId || "").trim().toLowerCase();
  if (!USER_ID_RX.test(id)) return null;
  const q = new URLSearchParams();
  q.set("distinct_id", "eq." + id);
  q.set("item_type", "eq.place");
  q.set("or", "(partner_clicked.eq.true,commission_usd.not.is.null,sale_state.not.is.null)");
  q.set("select", "item_id,item_type,shown_at,partner_clicked,commission_usd,sale_state");
  q.set("order", "shown_at.desc");
  q.set("limit", "20");
  return "/rest/v1/wf_recommendation_outcomes?" + q.toString();
}
