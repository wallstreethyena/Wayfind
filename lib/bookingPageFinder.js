// lib/bookingPageFinder.js - find a restaurant's own online reservation page on the spot.
//
// Why: Wayfind has 13,867 restaurants and a known booking page for only a handful, so the Reserve concierge
// used to answer "I can't book X through Wayfind yet" for nearly everyone. The embedded live browser can open a
// Resy / Tock / SevenRooms / Toast page inside Wayfind, but only if it knows the URL. This module finds it.
//
// THE MODEL ONLY NOMINATES. One OpenAI Responses web search returns {"url": string|null}. Everything it (and the
// web) returns is untrusted data. The code decides, in acceptBookingUrl (PURE, exported): https only, an allowed
// provider host, no tracking params, and an identity check that FAILS CLOSED (the restaurant's name must be in the
// URL path, and for Resy / OpenTable the city must match too). When unsure, reject.
//
// Switch and spend (CLAUDE.md revenue rules 1 and 2):
//   - Off unless BOOKING_PAGE_FINDER_ENABLED === "1". Off means no cache read, no ledger read, no network.
//   - Its own ledger lane: sku openai_booking_page_finder, cap BOOKING_PAGE_FINDER_MONTHLY_CAP (default 300; a bad
//     value means 0, which refuses). Account cap OPENAI_MONTHLY_REQUEST_CAP, WAYFIND_GATE open|free and the OpenAI
//     breaker all have to allow it. An unreadable ledger or an unreadable cache means NO paid call.
//   - A billing or quota failure trips the breaker and is never retried. The only second request is the one
//     localTrends makes when the configured model or tool is rejected (400/404 "not supported"), same as there.
//   - Each restaurant costs at most one lookup: results (found or not) are cached in wf_reserve_booking_pages.
//     A "not found" is rechecked only after 30 days. A lookup that failed for a provider error is rechecked after 1 day.
//
// Never invents availability and never says "booked". A found page is only ever opened for the guest to look at.
import { paidOpenAiWebSearch, OPENAI_SKU } from "./paidOpenAi.js";
import { openaiKey } from "./openaiKey.js";
import { readLedgerUsed } from "./spendGate.js";
import { breakerOpen, tripBreaker, classifyProviderFailure } from "./providerHealth.js";
import { providerLabelForUrl } from "./bookingAgent/liveBrowser.js";

export const BOOKING_PAGE_FINDER_SKU = "openai_booking_page_finder";
export const BOOKING_PAGE_FINDER_DEFAULT_CAP = 300;
export const BOOKING_PAGE_FINDER_METHOD = "openai_web_search";
export const NEGATIVE_RECHECK_MS = 30 * 24 * 60 * 60 * 1000;
export const ERROR_RECHECK_MS = 24 * 60 * 60 * 1000;
// Copied from lib/localTrends.js (LOCAL_TRENDS_SEARCH_MODEL / LOCAL_TRENDS_FALLBACK_MODEL); the guard
// scripts/test-booking-page-finder.mjs asserts they stay equal. gpt-6-luna is the cheap Responses model that lists
// web_search; gpt-6.1-terra is the one retry when the service rejects that model or tool.
export const BOOKING_PAGE_FINDER_MODEL = "gpt-6-luna";
export const BOOKING_PAGE_FINDER_FALLBACK_MODEL = "gpt-6.1-terra";
const MODEL_RX = /^(gpt-[a-z0-9]+([.-][a-z0-9]+)*|o[1-9][a-z0-9.-]*)$/;
const MAX_OUTPUT_TOKENS = 2048;
const OPENAI_BREAKER = "openai";
const PLACE_ID = /^[A-Za-z0-9_-]{5,200}$/;
const MAX_URL_LENGTH = 400;

/** The switch. Exactly "1". Anything else, including unset, is off. PURE. */
export function bookingPageFinderEnabled(env = process.env) {
  return String((env && env.BOOKING_PAGE_FINDER_ENABLED) || "").trim() === "1";
}

/** Monthly lane cap. Unset or empty is the default 300. A set but bad value (or 0) is 0: refuse. PURE. */
export function bookingPageFinderCap(env = process.env) {
  const raw = String((env && env.BOOKING_PAGE_FINDER_MONTHLY_CAP) ?? "").trim();
  if (raw === "") return BOOKING_PAGE_FINDER_DEFAULT_CAP;
  if (/^[1-9]\d{0,6}$/.test(raw)) return Number(raw);
  return 0;
}

function accountCap(env) {
  const raw = String((env && env.OPENAI_MONTHLY_REQUEST_CAP) || "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const cap = Number(raw);
  return Number.isSafeInteger(cap) ? cap : null;
}

function gateAllows(env) {
  const v = String((env && env.WAYFIND_GATE) || "").trim().toLowerCase();
  return v === "open" || v === "free";
}

function finderModel(env) {
  const raw = String((env && env.OPENAI_BOOKING_PAGE_FINDER_MODEL) || "").trim();
  return raw.length <= 100 && MODEL_RX.test(raw) ? raw : BOOKING_PAGE_FINDER_MODEL;
}

// ------------------------------------------------------------------ the code decides: acceptBookingUrl
const FILLER = new Set(["the", "and", "restaurant", "bar", "grill", "kitchen"]);
const ABBREV = { st: "saint", ft: "fort", mt: "mount" };
const TRACKING_PARAM = /^(utm_.*|gclid|gbraid|wbraid|fbclid|msclkid|dclid|twclid|ttclid|igshid|srsltid|_ga|_gl|mc_.*|mkt_tok|cmpid|campaign|campaignid|source|src|ref|ref_.*|referrer|referral|affiliate|aff|affid|clickid|click_id|yclid|vero_.*|hsa_.*|hsctatracking|_hsenc|_hsmi)$/i;

const HOSTS = [
  { platform: "resy", match: /(^|\.)resy\.com$/i },
  { platform: "tock", match: /(^|\.)exploretock\.com$/i },
  { platform: "sevenrooms", match: /(^|\.)sevenrooms\.com$/i },
  { platform: "toast", match: /(^|\.)toasttab\.com$/i },
  { platform: "opentable", match: /(^|\.)opentable\.com$/i },
];

/** lowercase, strip accents and apostrophes, "&" is "and", punctuation is a space; "st" is "saint". Returns tokens. PURE. */
export function nameTokens(text) {
  const s = String(text == null ? "" : text)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!s) return [];
  return s.split(" ").map((t) => ABBREV[t] || t);
}

/** Significant name tokens: filler words (the, and, restaurant, bar, grill, kitchen) dropped only when others remain. */
export function significantTokens(text) {
  const all = nameTokens(text);
  const kept = all.filter((t) => !FILLER.has(t));
  return kept.length ? kept : all;
}

const sameSet = (a, b) => a.length > 0 && a.length === b.length && a.every((t) => b.includes(t));
const hasAll = (hay, needles) => needles.length > 0 && needles.every((t) => hay.includes(t));
const reject = (reason) => ({ ok: false, reason });

function cleanQuery(u) {
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_PARAM.test(key)) u.searchParams.delete(key);
  }
}

/**
 * Accept or reject one nominated booking URL for one restaurant. PURE, fails closed.
 * place: { name, locality, metro }. Returns { ok:true, url, platform, provider } or { ok:false, reason }.
 */
export function acceptBookingUrl(rawUrl, place) {
  if (typeof rawUrl !== "string") return reject("not_a_string");
  const text = rawUrl.trim();
  if (!text || text.length > MAX_URL_LENGTH) return reject("bad_length");
  if (/[\s\u0000-\u001f\u007f<>"'`\\]/.test(text)) return reject("bad_characters");
  if (!/^https:\/\//i.test(text)) return reject("not_https");
  let u;
  try { u = new URL(text); } catch { return reject("unparseable"); }
  if (u.protocol !== "https:") return reject("not_https");
  if (u.username || u.password) return reject("credentials_in_url");
  if (u.port) return reject("custom_port");
  const host = u.hostname.toLowerCase();
  const hostRule = HOSTS.find((h) => h.match.test(host));
  if (!hostRule) return reject("host_not_allowed");
  const platform = hostRule.platform;

  const nameT = significantTokens(place && place.name);
  if (!nameT.length) return reject("no_name");
  const localityT = nameTokens(place && place.locality);
  const metroT = nameTokens(place && place.metro);

  const segs = u.pathname.split("/").filter(Boolean);
  let slugTokens = [];
  if (platform === "resy") {
    // /cities/<city-slug>/venues/<venue-slug>
    if (segs.length < 4 || segs[0].toLowerCase() !== "cities" || segs[2].toLowerCase() !== "venues") return reject("resy_path_shape");
    slugTokens = nameTokens(segs[3]);
    let cityT = nameTokens(segs[1]);
    if (cityT.length > 1 && /^[a-z]{2}$/.test(cityT[cityT.length - 1])) {
      if (cityT[cityT.length - 1] !== "fl") return reject("resy_city_not_florida");
      cityT = cityT.slice(0, -1);
    }
    if (!cityT.length) return reject("resy_city_missing");
    if (!sameSet(cityT, localityT) && !sameSet(cityT, metroT)) return reject("resy_city_mismatch");
  } else if (platform === "opentable") {
    // /r/<slug>: the city has to be in the slug too
    if (segs.length < 2 || segs[0].toLowerCase() !== "r") return reject("opentable_path_shape");
    slugTokens = nameTokens(segs[1]);
    if (!hasAll(slugTokens, localityT) && !hasAll(slugTokens, metroT)) return reject("opentable_city_missing");
  } else if (platform === "sevenrooms") {
    if (segs.length < 2 || !["reservations", "explore"].includes(segs[0].toLowerCase())) return reject("sevenrooms_path_shape");
    slugTokens = nameTokens(segs[1]);
  } else if (platform === "toast") {
    // Only the reservation page (Toast Tables), never the takeout ordering pages.
    if (segs.length < 2 || !segs.some((s) => s.toLowerCase() === "findatable")) return reject("toast_not_reservations");
    if (/^order\./i.test(host) || segs[0].toLowerCase() === "online") return reject("toast_not_reservations");
    slugTokens = nameTokens(segs[0]);
  } else {
    // tock
    if (!segs.length) return reject("tock_path_shape");
    slugTokens = nameTokens(segs[0]);
  }
  if (!hasAll(slugTokens, nameT)) return reject("name_not_in_url");

  cleanQuery(u);
  u.hash = "";
  const url = u.toString();
  if (url.length > MAX_URL_LENGTH) return reject("bad_length");
  const provider = platform === "opentable" ? "OpenTable" : providerLabelForUrl(url);
  if (!provider) return reject("host_not_allowed");
  return { ok: true, url, platform, provider };
}

/**
 * Prefill day and party only where the format is known. Resy: ?date=YYYY-MM-DD&seats=N. Everything else is
 * returned unchanged. Never adds a time (Resy lists its own slots). PURE.
 */
export function prefillBookingUrl(url, { platform, date = null, partySize = null } = {}) {
  if (platform !== "resy") return url;
  try {
    const u = new URL(url);
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) u.searchParams.set("date", date);
    if (Number.isInteger(partySize) && partySize >= 1 && partySize <= 20) u.searchParams.set("seats", String(partySize));
    return u.toString();
  } catch { return url; }
}

// ------------------------------------------------------------------ the model nominates
/** The prompt. Name and city are ours (inventory), never the guest's words. PURE. */
export function bookingPagePrompt(place) {
  const facts = JSON.stringify({ name: place.name, city: place.locality || place.metro || null, state: "FL" });
  return [
    "Find the restaurant's own online reservation page.",
    `Restaurant: ${facts}.`,
    "Look for its booking page on Resy, Tock, SevenRooms, Toast Tables or OpenTable for this exact restaurant in this city in Florida.",
    "Do not return a page for a different restaurant, a different city, a delivery or takeout page, a review site or a social media page.",
    'Answer with strict JSON only, no other text: {"url": string|null}. Use null when you are not sure.',
  ].join("\n");
}

function payloadText(payload) {
  if (!payload || typeof payload !== "object") return "";
  if (typeof payload.output_text === "string") return payload.output_text;
  const parts = [];
  for (const item of Array.isArray(payload.output) ? payload.output : []) {
    if (!item || item.type !== "message") continue;
    for (const c of Array.isArray(item.content) ? item.content : []) {
      if (c && typeof c.text === "string") parts.push(c.text);
    }
  }
  return parts.join("\n");
}

function citedUrls(payload) {
  const out = [];
  for (const item of Array.isArray(payload && payload.output) ? payload.output : []) {
    if (item && item.type === "message") {
      for (const c of Array.isArray(item.content) ? item.content : []) {
        for (const a of Array.isArray(c && c.annotations) ? c.annotations : []) {
          if (a && typeof a.url === "string") out.push(a.url);
        }
      }
    }
    const sources = item && item.action && item.action.sources;
    for (const s of Array.isArray(sources) ? sources : []) {
      if (s && typeof s.url === "string") out.push(s.url);
    }
  }
  return out;
}

/** Pull {"url": ...} out of model text. Only the url key is read; any other text or key is ignored. Null when unusable. PURE. */
export function parseNominatedUrl(text) {
  const raw = typeof text === "string" ? text : "";
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  if (a < 0 || b <= a) return { ok: false, url: null };
  let j;
  try { j = JSON.parse(raw.slice(a, b + 1)); } catch { return { ok: false, url: null }; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return { ok: false, url: null };
  if (j.url === null) return { ok: true, url: null };
  return typeof j.url === "string" ? { ok: true, url: j.url } : { ok: false, url: null };
}

function modelOrToolRejected(status, raw) {
  if (status !== 400 && status !== 404) return false;
  return /not supported|model_not_found|does not exist|unknown model|invalid model/i.test(String(raw || ""));
}

// ------------------------------------------------------------------ cache rules
function cacheVerdict(row, nowMs) {
  if (!row || typeof row !== "object") return { use: false };
  const checked = Date.parse(row.checked_at);
  if (!Number.isFinite(checked)) return { use: false };
  if (row.found === true) return { use: true, found: true };
  const isError = row.evidence && typeof row.evidence === "object" && row.evidence.outcome === "provider_error";
  const window = isError ? ERROR_RECHECK_MS : NEGATIVE_RECHECK_MS;
  return nowMs - checked < window ? { use: true, found: false } : { use: false };
}

const inflight = new Map();
export function clearBookingPageFlight() { inflight.clear(); }

const result = (reason, page = null, extra = {}) => ({ page, reason, paidCalls: 0, ...extra });

/**
 * Find a booking page for one restaurant. Never throws. { page: {url, platform, provider} | null, reason, paidCalls }.
 * deps (all optional, for tests): env, repository, apiKey, request, readLedgerUsed, breakerOpen, tripBreaker, nowMs.
 */
export async function findBookingPage({ placeId, repository = null, env = process.env, deps = {}, cacheOnly = false } = {}) {
  try {
    if (!bookingPageFinderEnabled(env)) return result("off");
    if (!PLACE_ID.test(String(placeId || ""))) return result("bad_place");
    // cacheOnly (the /api/reserve/go redirect): read what a chat lookup already found, never spend. Not shared with
    // the in-flight map, so a redirect can never be handed, or hand out, a paid lookup.
    if (cacheOnly) return await lookup({ placeId, repository, env, deps, cacheOnly: true });
    const existing = inflight.get(placeId);
    if (existing) return await existing;
    const job = lookup({ placeId, repository, env, deps }).finally(() => { if (inflight.get(placeId) === job) inflight.delete(placeId); });
    inflight.set(placeId, job);
    return await job;
  } catch {
    return result("error");
  }
}

async function lookup({ placeId, repository, env, deps, cacheOnly = false }) {
  if (!repository || typeof repository.getBookingPageCache !== "function" || typeof repository.getInventoryPlace !== "function") return result("no_repository");
  const nowMs = Number.isFinite(deps.nowMs) ? deps.nowMs : Date.now();

  // 1. the cache. If it cannot be read there is NO paid call (an unbounded retry is the risk).
  let row;
  try { row = await repository.getBookingPageCache(placeId); } catch { return result("cache_unreadable"); }
  const verdict = cacheVerdict(row, nowMs);

  // 2. who is this restaurant (our inventory, never the guest's words)
  let inv = null;
  try { inv = await repository.getInventoryPlace(placeId); } catch { inv = null; }
  const place = inv && typeof inv.name === "string" && inv.name.trim() ? { name: inv.name.trim(), locality: inv.locality || null, metro: inv.metro || null } : null;
  if (!place || (!place.locality && !place.metro)) return result("no_place");

  if (verdict.use) {
    if (!verdict.found) return result("cached_not_found");
    // Re-check what the cache hands back with the same rules, so a bad row can never bypass them.
    const again = acceptBookingUrl(row.url, place);
    return again.ok ? result("cached_found", { url: again.url, platform: again.platform, provider: again.provider }) : result("cached_rejected");
  }


  if (cacheOnly) return result("cache_only_miss");

  // 3. the spend gates. Every one of them must say yes.
  if (!gateAllows(env)) return result("gate_shut");
  const laneCap = bookingPageFinderCap(env);
  if (!laneCap) return result("lane_cap_zero");
  const acctCap = accountCap(env);
  if (!acctCap) return result("account_cap_missing");
  const breaker = deps.breakerOpen || breakerOpen;
  try { if (await breaker(OPENAI_BREAKER)) return result("breaker_open"); } catch { return result("breaker_open"); }
  const readUsed = deps.readLedgerUsed || readLedgerUsed;
  let acctUsed, laneUsed;
  try { acctUsed = await readUsed(OPENAI_SKU); laneUsed = await readUsed(BOOKING_PAGE_FINDER_SKU); } catch { return result("ledger_unreadable"); }
  if (!Number.isFinite(acctUsed) || !Number.isFinite(laneUsed)) return result("ledger_unreadable");
  if (acctUsed >= acctCap) return result("account_cap");
  if (laneUsed >= laneCap) return result("lane_cap");
  const apiKey = deps.apiKey != null ? String(deps.apiKey) : openaiKey();
  if (!apiKey) return result("no_key");

  // 4. one paid web search
  const request = deps.request || paidOpenAiWebSearch;
  const body = {
    input: bookingPagePrompt(place),
    reasoning: { effort: "low" },
    max_output_tokens: MAX_OUTPUT_TOKENS,
    max_tool_calls: 1,
    tool_choice: "required",
    store: false,
    include: ["web_search_call.action.sources"],
    tools: [{
      type: "web_search",
      search_context_size: "low",
      user_location: { type: "approximate", city: String(place.locality || place.metro).slice(0, 80), region: "Florida", country: "US" },
    }],
  };
  const lane = { sku: BOOKING_PAGE_FINDER_SKU, cap: laneCap, timeoutMs: 30_000 };
  const readText = async (r) => { try { return r && r.text ? await r.text() : ""; } catch { return ""; } };
  let model = finderModel(env);
  let paidCalls = 1;
  let response = await request({ model, apiKey, body }, lane);
  let raw = "";
  if (!response || !response.ok) {
    raw = await readText(response);
    if (BOOKING_PAGE_FINDER_FALLBACK_MODEL !== model && modelOrToolRejected(response ? response.status : 0, raw)) {
      model = BOOKING_PAGE_FINDER_FALLBACK_MODEL;
      paidCalls += 1;
      response = await request({ model, apiKey, body }, lane);
      raw = "";
      if (!response || !response.ok) raw = await readText(response);
    }
  }
  if (!response || !response.ok) {
    const kind = classifyProviderFailure(response ? response.status : 0, raw);
    if (kind) {
      // Billing or quota: deterministic, never retried, nothing cached.
      try { await (deps.tripBreaker || tripBreaker)(OPENAI_BREAKER, kind, "openai booking page finder"); } catch { /* fail soft */ }
      return result("provider_" + kind, null, { paidCalls });
    }
    await save(repository, { place_id: placeId, url: null, platform: null, found: false, method: BOOKING_PAGE_FINDER_METHOD, evidence: { outcome: "provider_error", status: response ? response.status : 0, model } });
    return result("provider_error", null, { paidCalls });
  }

  // 5. the code decides
  const payload = await response.json().catch(() => null);
  const nominated = parseNominatedUrl(payloadText(payload));
  let evidence = { outcome: "not_found", model };
  let accepted = null;
  if (nominated.ok && nominated.url) {
    const verdict2 = acceptBookingUrl(nominated.url, place);
    if (verdict2.ok) {
      accepted = verdict2;
      const cited = citedUrls(payload);
      evidence = { outcome: "found", model, cited: cited.some((c) => { try { return new URL(c).hostname === new URL(verdict2.url).hostname; } catch { return false; } }) };
    } else {
      evidence = { outcome: "rejected", model, reason: verdict2.reason };
    }
  } else if (!nominated.ok) {
    evidence = { outcome: "unparseable", model };
  }
  await save(repository, accepted
    ? { place_id: placeId, url: accepted.url, platform: accepted.platform, found: true, method: BOOKING_PAGE_FINDER_METHOD, evidence }
    : { place_id: placeId, url: null, platform: null, found: false, method: BOOKING_PAGE_FINDER_METHOD, evidence });
  return accepted
    ? result("found", { url: accepted.url, platform: accepted.platform, provider: accepted.provider }, { paidCalls })
    : result(evidence.outcome, null, { paidCalls });
}

async function save(repository, row) {
  if (typeof repository.saveBookingPageCache !== "function") return false;
  try { await repository.saveBookingPageCache(row); return true; } catch { return false; } // a failed write is a skipped write
}
