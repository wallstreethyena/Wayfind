// Post engagement feedback queue. Pure aside from the browser storage and
// the impression post the caller passes in. The card stays off unless the
// PostHog flag feedback_card_v1 is exactly true, or a preview host forces
// ?feedback_card_v1=1. Flag off writes nothing and posts nothing.
//
// The impression uses the existing /api/recs contract (lib/outcomeLoopClient
// sendImpressions). That route is what capture hardening wraps later. This
// file does not read WF_CAPTURE_HARDENING and does not need that flag.
//
// A feedback answer is a separate public.events row (action feedback_answer).
// wf_recommendation_outcomes does not count that action. The row is still
// written so a later view change can see it.

import { mintRecId, REC_ID_RX, previewHostAllowsOverride } from "./outcomeLoopFlags.js";
import { sendImpressions } from "./outcomeLoopClient.js";
import { canInterrupt, claimInterruption } from "./interruptionBudget.js";
import { optedOut } from "./reengageClient.js";

export const FEEDBACK_CARD_FLAG = "feedback_card_v1";
export const QUEUE_KEY = "wf_feedback_queue";
export const DONE_KEY = "wf_feedback_done";
export const DISMISS_COUNT_KEY = "wf_feedback_dismiss_count";
export const OPT_OUT_KEY = "wf_feedback_opt_out";
export const SESSION_SHOWN_KEY = "wf_feedback_session_shown";
export const SHOWN_ITEM_KEY = "wf_feedback_session_item";
export const VIEW_KEY = "wf_feedback_view";
export const VIEW_TOKEN_KEY = "wf_feedback_view_token";
export const SCREEN_SEEN_KEY = "wf_feedback_screen_seen";

export const MAX_QUEUE = 20;
export const TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const MIN_DELAY_MS = 6 * 60 * 60 * 1000;
export const DEDUPE_MS = 2000;
export const DISMISS_BEFORE_OPT_OUT = 2;

export const ENGAGEMENT_ACTIONS = Object.freeze([
  "tickets_out",
  "deal_card_outbound",
  "reserve_booked",
  "one_move_cta_click",
  "save",
  "share",
  "commerce_cta_clicked",
]);

export const FEEDBACK_BUTTONS = Object.freeze([
  { id: "loved", label: "Loved it" },
  { id: "meh", label: "Meh" },
  { id: "didnt_go", label: "Didn't go" },
]);
export const DISMISS_LABEL = "Dismiss";
export const OPT_OUT_LABEL = "Don't ask me again";

const ACTION_SET = new Set(ENGAGEMENT_ACTIONS);
const ITEM_RX = /^[A-Za-z0-9_.:/-]{1,160}$/;
const DASH_RX = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212-]/;
const listeners = new Set();

function queryOn(search, key) {
  try {
    const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return q.get(key) === "1";
  } catch (e) {
    return false;
  }
}

export function readFeedbackCardEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, FEEDBACK_CARD_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(FEEDBACK_CARD_FLAG) === true;
  } catch (e) {
    return false;
  }
}

export function feedbackCardOn(win) {
  try {
    const w = win || (typeof window !== "undefined" ? window : null);
    if (!w) return false;
    return readFeedbackCardEnabled({
      posthog: w.posthog,
      search: w.location && w.location.search,
      hostname: w.location && w.location.hostname,
    });
  } catch (e) {
    return false;
  }
}

// Do Not Track, the wf_optout flag, Global Privacy Control, and the shared
// analytics opt out. Any one of them blocks storage, the impression post,
// and the card. A check we cannot finish fails closed.
export function feedbackTrackingBlocked(win) {
  if (!win) return true;
  try {
    const nav = win.navigator || {};
    if (nav.doNotTrack === "1" || win.doNotTrack === "1") return true;
    if (nav.globalPrivacyControl === true) return true;
    try {
      if (win.localStorage && win.localStorage.getItem("wf_optout") === "1") return true;
    } catch (e) {
      return true;
    }
    if (optedOut(win)) return true;
    return false;
  } catch (e) {
    return true;
  }
}

export function promptFor(name) {
  const clean = String(name || "this place").replace(new RegExp(DASH_RX.source, "g"), " ").replace(/\s+/g, " ").trim();
  return "Did you make it to " + (clean || "this place") + "?";
}

export function copyHasDash(text) {
  return DASH_RX.test(String(text || ""));
}

export function tasteAnswer(answer) {
  return answer === "loved" ? "like" : null;
}

export function feedbackAnswerRow(entry, answer, device) {
  return {
    action: "feedback_answer",
    place_id: entry && entry.itemId ? String(entry.itemId) : null,
    place_name: entry && entry.name ? String(entry.name).slice(0, 160) : null,
    device_id: device || null,
    user_id: null,
    meta: {
      rec_id: entry && entry.recId ? String(entry.recId) : null,
      answer: String(answer || ""),
    },
  };
}

function notify() {
  listeners.forEach((fn) => { try { fn(); } catch (e) {} });
}

export function subscribeFeedback(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function feedbackSnapshot() {
  try {
    if (typeof window === "undefined") return "0";
    return [
      sessionStorage.getItem(VIEW_KEY) || "",
      sessionStorage.getItem(SESSION_SHOWN_KEY) || "",
      sessionStorage.getItem(SHOWN_ITEM_KEY) || "",
      localStorage.getItem(QUEUE_KEY) || "",
      localStorage.getItem(DONE_KEY) || "",
      localStorage.getItem(OPT_OUT_KEY) || "",
      localStorage.getItem(DISMISS_COUNT_KEY) || "",
    ].join("|");
  } catch (e) {
    return "0";
  }
}

function storageGet(storage, key) {
  try { return storage && typeof storage.getItem === "function" ? storage.getItem(key) : null; }
  catch (e) { return null; }
}

function storageSet(storage, key, value) {
  storage.setItem(key, value);
}

export function currentViewId(session) {
  return String(storageGet(session, VIEW_KEY) || "");
}

export function advanceFeedbackView(session, token) {
  if (!session || typeof session.getItem !== "function") return "";
  const t = String(token || "");
  if (!t) return currentViewId(session);
  if (storageGet(session, VIEW_TOKEN_KEY) === t) return currentViewId(session);
  const id = t + ":" + Date.now().toString(36) + ":" + Math.random().toString(36).slice(2, 8);
  storageSet(session, VIEW_KEY, id);
  storageSet(session, VIEW_TOKEN_KEY, t);
  notify();
  return id;
}

export function notePageView(session, pathname) {
  return advanceFeedbackView(session, "path:" + String(pathname || "/"));
}

// The first screen of a visit is the same page view the path token opened.
// A later screen (detail, another list) is a new view. Same screen twice
// does not move the view.
export function noteScreenView(session, screen) {
  if (!session || typeof session.getItem !== "function") return { advanced: false };
  const token = "screen:" + String(screen || "");
  const seen = storageGet(session, SCREEN_SEEN_KEY);
  if (seen === token) return { advanced: false, token };
  storageSet(session, SCREEN_SEEN_KEY, token);
  if (!seen) return { advanced: false, token, first: true };
  advanceFeedbackView(session, token);
  return { advanced: true, token };
}

export function easternEndMs(date, time) {
  const d = String(date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const hm = /^(\d{1,2}):(\d{2})/.exec(String(time || ""));
  const hh = hm ? String(hm[1]).padStart(2, "0") : "23";
  const mm = hm ? hm[2] : "59";
  const ss = hm ? "00" : "59";
  for (const offset of ["-05:00", "-04:00"]) {
    const ms = Date.parse(d + "T" + hh + ":" + mm + ":" + ss + offset);
    if (!Number.isFinite(ms)) continue;
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(ms));
    const get = (type) => {
      const part = parts.find((p) => p.type === type);
      return part ? part.value : "";
    };
    const hour = get("hour") === "24" ? "00" : get("hour");
    if (get("year") + "-" + get("month") + "-" + get("day") + "T" + hour + ":" + get("minute") === d + "T" + hh + ":" + mm) {
      return ms;
    }
  }
  return null;
}

function parseEnd(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const n = Number(value);
  if (Number.isFinite(n) && n > 1e11) return n;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function itemIdFrom(params) {
  const p = params || {};
  const raw = p.place_id || p.item_id || p.id || p.content_id || p.canonical_place_id || p.deal_id || "";
  const id = String(raw || "").trim();
  if (!id || id.length > 160) return "";
  return id;
}

function kindFrom(params, itemId) {
  const p = params || {};
  const k = String(p.item_type || p.kind || "");
  if (k === "event" || k === "place") return k;
  const surface = String(p.surface || "");
  if (surface === "event_detail" || surface.indexOf("event") === 0) return "event";
  if (parseEnd(p.eventEnd || p.event_end || p.end_at) != null) return "event";
  if (itemId && /event/i.test(String(p.surface || ""))) return "event";
  return "place";
}

export function planEngagement(action, params, now, viewId) {
  const name = typeof action === "string" ? action.trim() : "";
  if (!ACTION_SET.has(name)) return null;
  const itemId = itemIdFrom(params);
  if (!itemId) return null;
  const supplied = params && params.rec_id ? String(params.rec_id) : "";
  const explicitRec = REC_ID_RX.test(supplied);
  const recId = explicitRec ? supplied : mintRecId();
  const label = String((params && (params.place_name || params.name || params.title)) || "").trim().slice(0, 160);
  const category = String((params && (params.category || params.primaryCategory)) || "").trim().slice(0, 80);
  return {
    recId,
    explicitRec,
    itemId,
    name: label,
    kind: kindFrom(params, itemId),
    category,
    at: Number(now) || Date.now(),
    viewId: String(viewId || ""),
    eventEnd: parseEnd(params && (params.eventEnd || params.event_end || params.end_at)),
    action: name,
  };
}

export function engagementFields(place, extra) {
  const x = extra && typeof extra === "object" ? extra : {};
  const event = place && place._event;
  return {
    place_id: (place && place.id) || x.place_id || null,
    place_name: (place && place.name) || x.place_name || x.name || null,
    id: x.id || null,
    content_id: x.content_id || null,
    deal_id: x.deal_id || null,
    kind: event ? "event" : (x.item_type === "event" || x.kind === "event" ? "event" : null),
    item_type: x.item_type || null,
    category: (place && (place.category || place.primaryCategory)) || x.category || null,
    rec_id: x.rec_id || null,
    eventEnd: (event && (event.end || event.eventEnd)) || x.eventEnd || x.event_end || null,
    surface: x.surface || (event ? "event_detail" : null),
  };
}

function readJson(storage, key) {
  try {
    const raw = storageGet(storage, key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export function readQueue(storage, now) {
  const parsed = readJson(storage, QUEUE_KEY);
  const list = Array.isArray(parsed) ? parsed : [];
  const t = Number(now) || Date.now();
  return list.filter((e) => e && e.itemId && Number.isFinite(Number(e.at)) && t - Number(e.at) <= TTL_MS);
}

export function readDone(storage) {
  const parsed = readJson(storage, DONE_KEY);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
}

export function applyEngagement(queue, entry, now) {
  const t = Number(now) || Date.now();
  const fresh = (queue || []).filter((e) => e && e.itemId && Number.isFinite(Number(e.at)) && t - Number(e.at) <= TTL_MS);
  const prev = fresh.find((e) => String(e.itemId) === String(entry.itemId));
  if (prev && t - Number(prev.at) < DEDUPE_MS) {
    return { queue: fresh, stored: false, duplicate: true, entry: prev };
  }
  const without = fresh.filter((e) => String(e.itemId) !== String(entry.itemId));
  without.push(entry);
  without.sort((a, b) => Number(a.at) - Number(b.at));
  const capped = without.length > MAX_QUEUE ? without.slice(without.length - MAX_QUEUE) : without;
  return { queue: capped, stored: true, duplicate: false, entry };
}

function postImpression(entry, deps) {
  if (!ITEM_RX.test(entry.itemId) || !REC_ID_RX.test(String(entry.recId || ""))) return false;
  const input = {
    surface: "feedback_engage",
    recId: entry.recId,
    items: [{
      item_type: entry.kind === "event" ? "event" : "place",
      item_id: entry.itemId,
      rank: 1,
    }],
    context: { source: "feedback" },
  };
  if (typeof deps.send === "function") {
    deps.send(input);
    return true;
  }
  const sent = sendImpressions(input, {
    enabled: true,
    distinctId: deps.distinctId,
    deviceId: deps.deviceId,
    variant: FEEDBACK_CARD_FLAG,
  });
  return !!(sent && sent.sent);
}

export function noteFeedbackEngagement(action, params, deps = {}) {
  try {
    const enabled = typeof deps.enabled === "boolean" ? deps.enabled : feedbackCardOn(deps.win);
    if (!enabled) return { stored: false, posted: false, reason: "flag" };
    const blocked = typeof deps.blocked === "boolean" ? deps.blocked : feedbackTrackingBlocked(deps.win || (typeof window !== "undefined" ? window : null));
    if (blocked) return { stored: false, posted: false, reason: "privacy" };
    const now = Number(deps.now) || Date.now();
    const session = deps.session || (typeof sessionStorage !== "undefined" ? sessionStorage : null);
    const viewId = deps.viewId != null ? String(deps.viewId) : currentViewId(session);
    const entry = planEngagement(action, params, now, viewId);
    if (!entry) return { stored: false, posted: false, reason: "skip" };
    const storage = deps.storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!storage || typeof storage.getItem !== "function") return { stored: false, posted: false, reason: "storage" };
    const done = readDone(storage);
    if (done[entry.itemId]) return { stored: false, posted: false, reason: "done" };
    if (storageGet(storage, OPT_OUT_KEY) === "1") return { stored: false, posted: false, reason: "optout" };
    const applied = applyEngagement(readQueue(storage, now), entry, now);
    if (applied.stored) storageSet(storage, QUEUE_KEY, JSON.stringify(applied.queue));
    let posted = false;
    if (applied.stored) posted = postImpression(applied.entry, deps);
    if (applied.stored) notify();
    return { stored: applied.stored, posted, duplicate: applied.duplicate, recId: applied.entry && applied.entry.recId, itemId: entry.itemId, reason: applied.stored ? "stored" : "duplicate" };
  } catch (e) {
    return { stored: false, posted: false, reason: "error" };
  }
}

export function delaySatisfied(entry, now, presented) {
  if (!entry || !Number.isFinite(Number(entry.at))) return false;
  const t = Number(now) || 0;
  if (entry.kind === "event") {
    const ownEnd = parseEnd(entry.eventEnd);
    const shownEnd = presented && presented.kind === "event" ? parseEnd(presented.eventEnd) : null;
    const end = ownEnd != null ? ownEnd : shownEnd;
    if (end != null) return t >= end;
  }
  return t >= Number(entry.at) + MIN_DELAY_MS;
}

function sameItem(entry, item) {
  const id = String(entry.itemId || "");
  if (!id || !item) return false;
  if (id === String(item.itemId || "")) return true;
  const aliases = Array.isArray(item.aliases) ? item.aliases : [];
  return aliases.some((alias) => alias != null && String(alias) === id);
}

// The card shows only when every gate below is true. Same view id as the
// engagement is a hard no, so the card cannot appear on the page view where
// the visitor tapped. The 6 hour wait (or the event end, for an event) is
// the other half. One session slot and the shared interruption budget are
// checked here too.
export function pickFeedback(state, item, now) {
  if (!state || state.enabled !== true || state.blocked === true) return null;
  if (state.optOut) return null;
  if (!item || item.itemId == null || item.itemId === "") return null;
  const queue = Array.isArray(state.queue) ? state.queue : [];
  const entry = queue.find((e) => sameItem(e, item));
  if (!entry) return null;
  const owns = state.sessionShown === true && String(state.shownItem || "") === String(entry.itemId);
  if (!owns) {
    if (state.sessionShown) return null;
    if (state.canInterrupt !== true) return null;
  }
  const done = state.done || {};
  if (done[entry.itemId] || done[String(item.itemId)]) return null;
  if (String(entry.viewId) === String(state.viewId || "")) return null;
  if (!delaySatisfied(entry, now, item)) return null;
  return {
    entry,
    offerOptOut: Number(state.dismissCount) >= DISMISS_BEFORE_OPT_OUT,
    prompt: promptFor(entry.name || item.name),
  };
}

export function readFeedbackState(storage, session, opts = {}) {
  const now = Number(opts.now) || Date.now();
  return {
    enabled: opts.enabled === true,
    blocked: opts.blocked === true,
    optOut: storageGet(storage, OPT_OUT_KEY) === "1",
    sessionShown: storageGet(session, SESSION_SHOWN_KEY) === "1",
    shownItem: storageGet(session, SHOWN_ITEM_KEY) || "",
    canInterrupt: canInterrupt(session),
    dismissCount: Number(storageGet(storage, DISMISS_COUNT_KEY) || 0),
    queue: readQueue(storage, now),
    done: readDone(storage),
    viewId: currentViewId(session),
  };
}

export function claimFeedbackShow(session, itemId) {
  if (!session || typeof session.getItem !== "function" || itemId == null || itemId === "") return false;
  const id = String(itemId);
  const owned = storageGet(session, SHOWN_ITEM_KEY);
  if (owned) return owned === id;
  if (storageGet(session, SESSION_SHOWN_KEY) === "1") return false;
  if (!claimInterruption(session, "feedback_card")) return false;
  try {
    storageSet(session, SESSION_SHOWN_KEY, "1");
    storageSet(session, SHOWN_ITEM_KEY, id);
    notify();
    return true;
  } catch (e) {
    return false;
  }
}

export function rememberOutcome(storage, itemId, how) {
  if (!storage || itemId == null || itemId === "") return;
  const done = readDone(storage);
  done[String(itemId)] = how === "dismissed" ? "dismissed" : "answered";
  storageSet(storage, DONE_KEY, JSON.stringify(done));
  notify();
}

export function bumpDismissals(storage) {
  const n = Number(storageGet(storage, DISMISS_COUNT_KEY) || 0) + 1;
  storageSet(storage, DISMISS_COUNT_KEY, String(n));
  notify();
  return n;
}

export function setFeedbackOptOut(storage) {
  storageSet(storage, OPT_OUT_KEY, "1");
  notify();
}
