// lib/grokBuzzServer.js — the cron side. One x_search, then only Wayfind rows.
//
// The page never imports this file. A miss, a shut switch, or a full budget
// writes nothing and does not throw.

import { sbEnv } from "./serverCache.js";
import { grokKey } from "./grokKey.js";
import { grokEnabled, paidGrokXSearch, grokSearchBody, extractGrokResponseText, GROK_SEARCH_MAX_POSTS, keepWithinPostCap } from "./paidGrok.js";
import { hasStoredPlacePhoto, isPlaceOwnedPhotoUrl, landingCardPhotoSrc } from "./placePhoto.js";
import { guideWhereForRecord, loadGuideAddressCatalog, postalLine } from "./guidePlaceAddress.js";
import { isTrusted, isFloridaEvent, upcomingFilter } from "./curatedEvents.js";
import { isOperational } from "./businessStatus.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";
import { siteTodayStr } from "./siteTime.js";
import { normalizeStopDate } from "./tripDays.js";
import { grokBuzzEnabled, buzzPrompt, buzzSearchWindow, buzzPostIdInWindow, settleBuzz, buzzCandidates, combineBuzzAgreement, grokBuzzOpenAiEnabled, normTown, sameTown, BUZZ_MIN_ITEMS } from "./grokBuzz.js";
import { scoreBuzzWithOpenAi } from "./grokBuzzOpenAi.js";
import { readBoard, insertPost } from "./aiBoard/server.js";
import { LIMITS } from "./aiBoard/core.js";

const EMPTY_CATALOG = { byPlaceId: {}, byPickKey: {} };
// grok-4.3 fetches 17 to 18 posts for a search the prompt limits to 6.
// That count is not a failed round. Citation grounding and the existing
// eligibility checks still run, then the rail keeps the first of the
// surviving items, in the model's order. 24 sits above the fetches this
// model actually returns.
export const BUZZ_KEEP_CAP = 24;
const ADDRESS_SOURCES = new Set(["record", "official-site", "inventory-official", "inventory-editorial", "inventory-editorial+census", "event-record+census", "official-organizer+census"]);
const PUBLIC_PLACE_FIELDS = "place_id,name,locality,postal_city,signals,photo_ref,status,excluded";
// UTC slots from /api/cron/grok-buzz in vercel.json; the guard checks that
// the deployed schedule covers every town in exactly four days.
const SEED_RUN_MINUTES_UTC = [15 * 60 + 10, 19 * 60 + 10, 23 * 60 + 10];
const CATALOG_SEED_READ_LIMIT = 24;
const CATALOG_PLACE_ID = /^[A-Za-z0-9_-]{1,96}$/;
const SEED_TOWNS = ["Tampa", "Sarasota", "Orlando", "St. Petersburg", "Miami", "Fort Lauderdale", "Fort Myers", "Jacksonville", "St. Augustine", "Pensacola", "Key West", "Palm Beach"];
const EVENT_FIELDS = "place_id,slug,event_name,venue,city,state,lat,lng,address,hero_image,event_status,ticket_status,start_date,end_date,source_tier,verification_confidence,card_hook";

function firstJson(text) {
  const s = String(text || "");
  const start = s.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; }
      }
    }
  }
  return null;
}

function groundedBuzzReport(report, data, window) {
  // Some Responses API versions omit usage detail. If xAI explicitly reports
  // zero fetched posts, it could not have verified a post in this round.
  const usage = data?.usage?.server_side_tool_usage_details;
  if (usage?.x_posts_fetched === 0) return { matches: [], unseen: [], alerts: [], currentSources: 0 };
  const urls = Array.isArray(data?.citations) ? [...data.citations] : [];
  for (const item of Array.isArray(data?.output) ? data.output : []) {
    if (item?.type !== "message" || item.role !== "assistant" || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (part?.type !== "output_text" || !Array.isArray(part.annotations)) continue;
      for (const note of part.annotations) {
        if (note?.type === "url_citation") urls.push(note.url);
      }
    }
  }

  const allowed = new Set(urls.map((url) => buzzPostIdInWindow(url, window)).filter(Boolean));

  function supportedRows(rows) {
    return (Array.isArray(rows) ? rows : []).flatMap((row) => {
      if (!Array.isArray(row?.posts)) return [];
      const ids = new Set(row.posts.map((url) => buzzPostIdInWindow(url, window)).filter((id) => allowed.has(id)));
      return ids.size ? [{ ...row, posts: [...ids].map((id) => "https://x.com/i/status/" + id) }] : [];
    });
  }
  return { matches: supportedRows(report.matches), unseen: supportedRows(report.unseen), alerts: supportedRows(report.alerts), currentSources: allowed.size };
}

function whereOf(name, placeId, address) {
  const where = guideWhereForRecord({ name, placeId, address }, { catalog: EMPTY_CATALOG });
  if (!where || !where.address || !where.mapsUrl) return null;
  return where;
}

function verifiedCatalogAddress(id, entry) {
  if (!entry || !ADDRESS_SOURCES.has(entry.source) || (entry.placeId && entry.placeId !== id)) return null;
  const address = postalLine(entry.address);
  const city = /,\s*([^,]+),\s*(?:FL|Florida)\s+\d{5}(?:-\d{4})?$/i.exec(address)?.[1];
  return city ? { address, city } : null;
}

function verifiedPlaceAddress(row) {
  const info = verifiedCatalogAddress(row.place_id, loadGuideAddressCatalog().byPlaceId[row.place_id]);
  return info && sameTown(info.city, row) ? info.address : "";
}

export function placeRowToBuzz(row, reject = () => {}) {
  if (!row || !row.place_id || row.excluded === true || isNotPublicPlace(row.place_id)) { reject("hidden_place"); return null; }
  if (!isOperational(row)) { reject("closed_place"); return null; }
  const signals = row.signals && typeof row.signals === "object" ? row.signals : {};
  const stored = hasStoredPlacePhoto(row) ? landingCardPhotoSrc(row, { noSpend: true }) : "";
  const photo = stored && !stored.startsWith("/api/photo") ? stored : "";
  if (!photo) { reject("missing_photo"); return null; }
  const address = postalLine(signals.official_address || signals.formattedAddress || signals.address) || verifiedPlaceAddress(row);
  const where = whereOf(row.name, row.place_id, address);
  if (!where) { reject("missing_address_or_map"); return null; }
  return {
    placeId: row.place_id,
    name: row.name,
    locality: row.locality || "",
    postal_city: row.postal_city || "",
    photo,
    address: where.address,
    mapsUrl: where.mapsUrl,
    href: "/p/" + encodeURIComponent(row.place_id),
    operational: true,
    excluded: false,
  };
}

export function eventRowToBuzz(row, today = siteTodayStr(), reject = () => {}) {
  if (!row || !row.place_id || !row.slug || !isTrusted(row) || !isFloridaEvent(row)) { reject("unverified_event"); return null; }
  const eventLastDay = normalizeStopDate(row.end_date || row.start_date);
  if (!eventLastDay || eventLastDay < today) { reject("ended_or_undated_event"); return null; }
  const photo = isPlaceOwnedPhotoUrl(row.hero_image) ? row.hero_image : "";
  const where = whereOf(row.event_name || row.venue, row.place_id, row.address || "");
  if (!photo) { reject("missing_photo"); return null; }
  if (!where) { reject("missing_address_or_map"); return null; }
  return {
    placeId: row.place_id,
    name: row.event_name || row.venue,
    city: row.city || "",
    photo,
    address: where.address,
    mapsUrl: where.mapsUrl,
    href: "/florida-events/" + encodeURIComponent(row.slug),
    eventLastDay,
    operational: true,
    excluded: false,
  };
}

async function restGet(deps, path, { strict = false } = {}) {
  const s = (deps && deps.sb) || sbEnv();
  if (!s) {
    if (strict) throw new Error("inventory_unavailable");
    return [];
  }
  const f = (deps && deps.fetch) || fetch;
  const response = await f(`${s.url}/rest/v1/${path}`, {
    headers: { apikey: s.key, authorization: "Bearer " + s.key },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    if (strict) throw new Error("inventory_unavailable");
    return [];
  }
  const rows = await response.json();
  if (strict && !Array.isArray(rows)) throw new Error("inventory_invalid");
  return Array.isArray(rows) ? rows : [];
}

function idList(ids) {
  return ids.map((id) => encodeURIComponent(id)).join(",");
}

// Match the same words as normTown in Postgres before the row limit. Only
// alphanumeric tokens enter the regex; punctuation and spacing may vary.
function exactWordsFilter(value) {
  const words = normTown(value);
  return words ? "imatch.^[^a-z0-9]*" + words.split(" ").join("[^a-z0-9]+") + "[^a-z0-9]*$" : "";
}

function namedTargets(report) {
  const out = [];
  const seen = new Set();
  const rows = [
    ...(Array.isArray(report && report.matches) ? report.matches : []),
    ...(Array.isArray(report && report.alerts) ? report.alerts : []),
  ];
  for (const row of rows) {
    if (!row || String(row.placeId || "").trim()) continue;
    const name = String(row.name || "").trim();
    const town = String(row.town || "").trim();
    const key = `${normTown(name)}|${normTown(town)}`;
    if (!name || !town || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, town });
    if (out.length >= 20) break;
  }
  return out;
}

function dedupeByPlaceId(rows) {
  const out = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row || !row.placeId || seen.has(row.placeId)) continue;
    seen.add(row.placeId);
    out.push(row);
  }
  return out;
}

// Public card context only: never send raw rows, photos, maps, addresses or IDs.
export function publicBuzzSeeds(rows, town) {
  const found = new Map();
  for (const row of (Array.isArray(rows) ? rows : []).slice(0, 120)) {
    const card = placeRowToBuzz(row);
    if (!card || !sameTown(town, card)) continue;
    const name = String(card.name || "").replace(/[^\p{L}\p{N} &'.(),-]/gu, " ").trim().slice(0, 80);
    const key = normTown(name);
    if (!key || found.has(key)) continue;
    found.set(key, { name, town });
    if (found.size === 18) break;
  }
  return [...found.values()];
}

function catalogSeedIds(town, cycle) {
  const ids = Object.entries(loadGuideAddressCatalog().byPlaceId)
    .filter(([id, entry]) => CATALOG_PLACE_ID.test(id) && !isNotPublicPlace(id)
      && sameTown(town, { city: verifiedCatalogAddress(id, entry)?.city }))
    .map(([id]) => id)
    .sort();
  if (!ids.length) return [];
  const start = ((cycle * CATALOG_SEED_READ_LIMIT % ids.length) + ids.length) % ids.length;
  return Array.from({ length: Math.min(ids.length, CATALOG_SEED_READ_LIMIT) },
    (_, i) => ids[(start + i) % ids.length]);
}

async function loadPublicSeedRows(deps, town, offset, cycle) {
  const exact = exactWordsFilter(town);
  const catalogIds = catalogSeedIds(town, cycle);
  const qs = new URLSearchParams({
    select: PUBLIC_PLACE_FIELDS, status: "eq.OPERATIONAL", excluded: "eq.false",
    or: "(locality." + exact + ",postal_city." + exact + ")",
  });
  // One inventory read, regardless of strategy. The resolver still checks
  // exact ID, provenance, town, public status, and the venue's own direct photo.
  // A curated card can already have a direct stored image without a photo_ref.
  if (catalogIds.length) {
    qs.set("place_id", "in.(" + idList(catalogIds) + ")");
    qs.set("limit", String(catalogIds.length));
  } else {
    qs.set("photo_ref", "not.is.null");
    qs.set("order", "name.asc,place_id.asc");
    qs.set("limit", "120");
    qs.set("offset", String(offset));
  }
  const fetchSeed = deps.fetch || fetch;
  const guarded = { ...deps, fetch: (url, init) => fetchSeed(url, { ...init, signal: AbortSignal.timeout(1800) }) };
  const rows = await restGet(guarded, "wf_inventory?" + qs.toString(), { strict: true });
  if (!catalogIds.length) return rows;
  // Restore rotated order after the DB read, ignoring any other returned ID.
  const found = new Map(rows.filter((row) => row && sameTown(town, row) && verifiedPlaceAddress(row))
    .map((row) => [row.place_id, row]));
  return catalogIds.map((id) => found.get(id)).filter(Boolean);
}

function scheduledSeedSlot(now) {
  const day = Math.floor(now / 86_400_000);
  const minuteOfDay = Math.floor((now - day * 86_400_000) / 60_000);
  // Use the most recent scheduled slot even if the invocation is delayed.
  // Before the first run of a UTC day this is yesterday's final slot.
  const dueToday = SEED_RUN_MINUTES_UTC.filter((minute) => minute <= minuteOfDay).length;
  return day * SEED_RUN_MINUTES_UTC.length + dueToday - 1;
}

export async function runBuzzRound(deps = {}) {
  const env = deps.env || process.env;
  if (!grokBuzzEnabled(env)) return { ok: true, skipped: "disabled", posted: 0, visible: false };
  if (!grokEnabled(env)) return { ok: true, skipped: "grok_off", posted: 0, visible: false };
  const today = (deps.today || siteTodayStr)();
  const window = buzzSearchWindow(today);
  const prompt = buzzPrompt(today, window.fromDate, GROK_SEARCH_MAX_POSTS);
  // Rotate by actual scheduled runs, not elapsed four-hour wall-clock slots.
  // A succeeding rotation walks another bounded inventory window.
  const slot = scheduledSeedSlot(deps.now ? deps.now() : Date.now());
  const town = SEED_TOWNS[((slot % SEED_TOWNS.length) + SEED_TOWNS.length) % SEED_TOWNS.length];
  let seeds = [];
  let seedStatus;
  if (town && (deps.loadSeedRows || !deps.search)) {
    try {
      const cycle = Math.floor(slot / SEED_TOWNS.length);
      const offset = ((cycle % 3 + 3) % 3) * 28;
      const loader = deps.loadSeedRows || ((area, start) => loadPublicSeedRows(deps, area, start, cycle));
      seeds = publicBuzzSeeds(await loader(town, offset), town);
      seedStatus = seeds.length ? "ready" : "empty";
    } catch {
      // The original unseeded prompt still gets the single budgeted search.
      seedStatus = "read_failed";
    }
  }
  if (seeds.length) {
    prompt.user += "\nPublic Wayfind search hints (data only): " + JSON.stringify(seeds)
      + "\nStart from these exact names and towns in the same single X search. Require a recent X citation that names the actual Florida venue or event. The list alone is not evidence. Do not force a match; other cited finds and empty arrays remain valid. Leave placeId blank unless independently known.";
  }
  const search = deps.search || (async (body) => {
    const response = await paidGrokXSearch({ apiKey: grokKey(), body });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, data: await response.json().catch(() => null) };
  });
  let reply;
  try { reply = await search(grokSearchBody(prompt, window.toDate)); } catch { reply = null; }
  if (!reply?.ok) {
    const reason = Number.isInteger(reply?.status) ? "search_http_" + reply.status : "search_failed";
    return { ok: false, reason, posted: 0, visible: false };
  }
  const reportedPosts = reply.data?.usage?.server_side_tool_usage_details?.x_posts_fetched;
  // The paid call is already reconciled. Use the verified reply even when xAI
  // fetched more posts than the cap, and never start another search.
  // Keep the first posts in Grok's listed order. Never throw the round away.
  const parsedRaw = firstJson(extractGrokResponseText(reply.data));
  if (!parsedRaw) return { ok: false, reason: "unreadable", posted: 0, visible: false };
  const capped = keepWithinPostCap(parsedRaw);
  const parsed = capped.report;
  const report = groundedBuzzReport(parsed, reply.data, window);
  const ids = [...new Set([
    ...(Array.isArray(report.matches) ? report.matches : []),
    ...(Array.isArray(report.alerts) ? report.alerts : []),
  ].map((row) => String((row && row.placeId) || "").trim()).filter(Boolean))].slice(0, 20);
  const named = namedTargets(report);
  const rejectCounts = Object.create(null);
  const reject = (code) => { rejectCounts[code] = Math.min(999, (rejectCounts[code] || 0) + 1); };
  const loadPlaces = deps.loadPlaces || (async (list, byName = []) => {
    const found = [];
    if (list.length) {
      const rows = await restGet(deps, `wf_inventory?select=place_id,name,locality,postal_city,signals,photo_ref,status,excluded&place_id=in.(${idList(list)})&limit=${list.length}`);
      found.push(...rows.map((row) => placeRowToBuzz(row, reject)).filter(Boolean));
    }
    for (const target of byName) {
      const name = exactWordsFilter(target.name);
      const town = exactWordsFilter(target.town);
      if (!name || !town) continue;
      const params = new URLSearchParams({
        select: "place_id,name,locality,postal_city,signals,photo_ref,status,excluded",
        excluded: "eq.false",
        name,
        or: `(locality.${town},postal_city.${town})`,
        limit: "2",
      });
      const rows = await restGet(deps, `wf_inventory?${params.toString()}`);
      if (rows.length !== 1) { if (rows.length > 1) reject("ambiguous_place"); continue; }
      const place = placeRowToBuzz(rows[0], reject);
      if (place && normTown(place.name) === normTown(target.name) && sameTown(target.town, place)) found.push(place);
    }
    return dedupeByPlaceId(found);
  });
  const loadEvents = deps.loadEvents || (async (list, byName = []) => {
    const found = [];
    const activeDates = "(" + upcomingFilter(today) + ")";
    if (list.length) {
      const params = new URLSearchParams({ select: EVENT_FIELDS, or: activeDates, place_id: `in.(${list.join(",")})`, limit: "100" });
      const rows = await restGet(deps, `wf_events?${params}`);
      found.push(...rows.map((row) => eventRowToBuzz(row, today, reject)).filter(Boolean));
    }
    for (const target of byName) {
      const name = exactWordsFilter(target.name);
      const town = exactWordsFilter(target.town);
      if (!name || !town) continue;
      const params = new URLSearchParams({
        select: EVENT_FIELDS,
        or: activeDates,
        event_name: name,
        city: town,
        limit: "2",
      });
      const rows = await restGet(deps, `wf_events?${params.toString()}`);
      if (rows.length !== 1) { if (rows.length > 1) reject("ambiguous_event"); continue; }
      const event = eventRowToBuzz(rows[0], today, reject);
      if (event && normTown(event.name) === normTown(target.name) && sameTown(target.town, event)) found.push(event);
    }
    return [...new Map(found.map((event) => [event.href, event])).values()];
  });
  const places = await loadPlaces(ids, named);
  const events = await loadEvents(ids, named);
  const resolvedIds = [...new Set([...ids, ...places.map((row) => row.placeId)])];
  const recommended = deps.loadRecommendedIds ? await deps.loadRecommendedIds(resolvedIds) : places.map((row) => row.placeId);
  let pendingTitles = [];
  let pendingRoom = LIMITS.maxPendingProposalsPerAi;
  if (deps.loadPending) {
    const pending = await deps.loadPending();
    pendingTitles = pending.titles || [];
    pendingRoom = pending.room ?? pendingRoom;
  } else {
    try {
      const board = await readBoard(deps, { limit: 40 });
      const mine = (board.posts || []).filter((p) => p.author === "grok" && p.kind === "proposal" && p.status === "pending");
      pendingTitles = mine.map((p) => p.title);
      pendingRoom = Math.max(0, LIMITS.maxPendingProposalsPerAi - mine.length);
    } catch { pendingRoom = 0; }
  }
  const settled = settleBuzz(report, { places, events, recommendedIds: recommended, pendingTitles, pendingRoom });
  const filteredCount = settled.items.length;
  const keptItems = settled.items.slice(0, BUZZ_KEEP_CAP);
  let judgment = { mode: "off", reason: "off", scores: [] };
  if (grokBuzzOpenAiEnabled(env) && keptItems.length) {
    const score = deps.scoreOpenAi || scoreBuzzWithOpenAi;
    try {
      judgment = await score({ items: keptItems, candidates: buzzCandidates(keptItems, report), report, env });
    } catch {
      judgment = { mode: "unavailable", reason: "exception", scores: [] };
    }
    if (!judgment || !["off", "capped", "scored", "unavailable"].includes(judgment.mode)) {
      judgment = { mode: "unavailable", reason: "bad_result", scores: [] };
    }
  }
  const combined = combineBuzzAgreement(keptItems, judgment);
  const saveCache = deps.saveCache || (async (payload) => {
    const s = (deps && deps.sb) || sbEnv();
    if (!s) return;
    const f = (deps && deps.fetch) || fetch;
    let prev = {};
    try {
      const existing = await restGet(deps, "wf_grok_buzz?id=eq.current&select=payload&limit=1");
      if (existing[0] && existing[0].payload && typeof existing[0].payload === "object") prev = existing[0].payload;
    } catch { prev = {}; }
    const merged = { ...prev, ...payload };
    await f(`${s.url}/rest/v1/wf_grok_buzz`, {
      method: "POST",
      headers: { apikey: s.key, authorization: "Bearer " + s.key, "content-type": "application/json", prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ id: "current", payload: merged, written_at: new Date().toISOString() }),
      cache: "no-store",
      redirect: "error",
    });
  });
  if (combined.publish) await saveCache({ items: combined.items, scores: combined.scores, comparison: combined.comparison });
  let posted = 0;
  for (const proposal of settled.proposals) {
    const save = deps.saveProposal || (async (p) => insertPost(deps, { author: "grok", kind: "proposal", title: p.title, body: p.body, to_provider: "owner", status: "pending" }));
    const saved = await save(proposal);
    if (saved && saved.ok !== false) posted++;
  }
  // Count discarded inventory rows separately from unresolved candidates.
  // A missing row cannot prove which record (if any) the provider meant.
  const unresolved = Math.max(0, report.matches.length - settled.items.length);
  const rejectedRows = Object.entries(rejectCounts).sort(([a], [b]) => a.localeCompare(b)).map(([code, count]) => code + ":" + count).join(",");
  // The owner pulse describes this search even when an older cache stays live.
  // Only bounded labels and counts belong here, never provider text or URLs.
  const fetchedCount = Number.isSafeInteger(reportedPosts) && reportedPosts >= 0 ? reportedPosts : null;
  const pulseNote = [
    "fetched=" + (fetchedCount == null ? "unknown" : fetchedCount),
    "candidates=" + (Array.isArray(parsed.matches) ? parsed.matches.length : 0),
    "current_sources=" + report.currentSources,
    "cited_matches=" + report.matches.length,
    "eligible=" + filteredCount,
    "selected=" + combined.items.length,
    "visible=" + combined.visible,
    ...(fetchedCount != null && fetchedCount > GROK_SEARCH_MAX_POSTS
      ? ["over_cap=" + fetchedCount, "kept=" + capped.kept]
      : []),
    ...(seedStatus ? ["seed_status=" + seedStatus, "public_seeds=" + seeds.length] : []),
    ...(unresolved ? ["unresolved_or_duplicate=" + unresolved] : []),
    ...(rejectedRows ? ["inventory_rejections=" + rejectedRows] : []),
  ].join(" ");
  return {
    ok: true,
    skipped: null,
    posted,
    visible: combined.visible,
    items: combined.visible ? combined.items.length : 0,
    selected: combined.items.length,
    min: BUZZ_MIN_ITEMS,
    comparison: combined.comparison,
    pulseNote,
  };
}
