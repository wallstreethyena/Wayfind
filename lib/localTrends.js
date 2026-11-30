// lib/localTrends.js — area-keyed OpenAI trend intelligence.
//
// One shared result per Florida city or market slug, kept 8 hours in the
// existing wf_places_cache (lib/serverCache.js). The key is local-trends:v1:<slug>.
// It never includes a user id, email, phone, or coordinate. A visitor who
// changes area reads the other area's row. A visitor who comes back reads the
// first row again. At most one OpenAI refresh is started per area per window.
//
// The call goes through lib/paidOpenAi.js on the search model already used by
// lib/aiEngine.js (gpt-4o-mini-search-preview). The lane SKU is
// openai_local_trends. OPENAI_MONTHLY_REQUEST_CAP and WAYFIND_GATE are honored
// the same way lib/openAiCopy.js honors them: missing account cap or a shut
// gate fails closed before the network. WAYFIND_LOCAL_TRENDS must be exactly
// "on". Anything else, including unset, returns an empty list.
//
// Estimate, not a bill. lib/aiEngine.js prices one search-preview call at
// $0.025 ($25 per 1,000) plus a short prompt at gpt-4o-mini list rates, and
// treats search content tokens as free. At the default cap of 1,500 that is
// about $38 if every grant is used. Real calls cost less. The cap is the stop.
//
// Grok X cache (open PR #2934, branch feat/grok-florida-buzz, table
// wf_grok_buzz, id 'current'): this module does not read that table and does
// not call xAI. placesFromGrokBuzz() accepts rows a later change already
// loaded, and the same city rule applies.

import { SEARCH_MODEL, SEARCH_CALL_USD, MODEL_PRICES, findPersonalData } from "./aiEngine.js";
import { paidOpenAiRequest, OPENAI_SKU } from "./paidOpenAi.js";
import { openaiKey } from "./openaiKey.js";
import { readLedgerUsed } from "./spendGate.js";
import { breakerOpen, tripBreaker, classifyProviderFailure } from "./providerHealth.js";
import { cget, cset, cdel, sbEnv } from "./serverCache.js";
import { COVERED_CITIES } from "./landingCities.js";
import {
  LOCAL_TRENDS_DEFAULT_CAP,
  LOCAL_TRENDS_SKU,
  LOCAL_TRENDS_TTL_MS,
  floridaAreaSlug,
  localTrendsCacheKey,
} from "./localTrendsArea.js";
import {
  areaPlaceReads,
  matchTopicsToPlaces,
  placesFromGrokBuzz,
  rowToPlace,
  topicsFromSearchPayload,
} from "./localTrendsMatch.js";

const OPENAI_BREAKER = "openai";
const LOCK_MS = 90 * 1000;
const inflight = new Map();

export function localTrendsEnabled(env = process.env) {
  return String((env && env.WAYFIND_LOCAL_TRENDS) || "").trim() === "on";
}

/** Positive integer cap. An invalid override keeps the hard default of 1,500. */
export function localTrendsMonthlyCap(env = process.env) {
  const raw = String((env && env.OPENAI_LOCAL_TRENDS_MONTHLY_CAP) || "").trim();
  if (/^[1-9]\d{0,6}$/.test(raw)) return Number(raw);
  return LOCAL_TRENDS_DEFAULT_CAP;
}

/** Same shape as paidOpenAi.openaiMonthlyCap, but pure over the passed env. */
export function accountMonthlyCap(env = process.env) {
  const raw = String((env && env.OPENAI_MONTHLY_REQUEST_CAP) || "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const cap = Number(raw);
  return Number.isSafeInteger(cap) ? cap : null;
}

export function gateAllows(env = process.env) {
  const v = String((env && env.WAYFIND_GATE) || "").trim().toLowerCase();
  return v === "open" || v === "free";
}

/**
 * Estimate only. searchUsd is the repo's published per-call search fee.
 * tokenUsd uses gpt-4o-mini list rates on a short prompt (500 in, 400 out).
 */
export function localTrendsCostEstimate(cap = LOCAL_TRENDS_DEFAULT_CAP) {
  const calls = Number.isInteger(cap) && cap > 0 ? cap : LOCAL_TRENDS_DEFAULT_CAP;
  const searchUsd = calls * SEARCH_CALL_USD;
  const price = MODEL_PRICES["gpt-4o-mini"];
  const tokenUsd = calls * ((500 * price.input + 400 * price.output) / 1_000_000);
  const totalUsd = Math.round((searchUsd + tokenUsd) * 100) / 100;
  return {
    label: "estimate",
    calls,
    searchUsd: Math.round(searchUsd * 100) / 100,
    tokenUsd: Math.round(tokenUsd * 100) / 100,
    totalUsd,
    sku: LOCAL_TRENDS_SKU,
  };
}

export function localTrendsPrompt(area) {
  const slug = floridaAreaSlug(area);
  if (!slug) return null;
  const city = COVERED_CITIES[slug];
  const text = [
    `What is publicly trending in ${city.name}, Florida right now?`,
    'Reply with one JSON object and nothing else: {"topics":[{"topic":"short public topic","sources":["https://example.com/source"]}]}',
    "At most 6 topics. Every topic needs a real https source from the pages you found.",
    "Do not invent a place, an address, a date, a ranking, or a price.",
    "Do not name a business unless a cited page names it.",
    "Do not rank anything because it is paid, sponsored, or an advertisement.",
    "Topics only. Do not return a place list, a score, or an address.",
  ].join(" ");
  if (findPersonalData(text)) return null;
  return text;
}

function empty(reason, area = null) {
  return {
    status: 200,
    headers: { "cache-control": "no-store" },
    body: { area, places: [], reason, cached: false },
  };
}

function hit(area, places, reason, cached) {
  return {
    status: 200,
    headers: { "cache-control": "no-store" },
    body: { area, places: Array.isArray(places) ? places : [], reason, cached: !!cached },
  };
}

async function defaultCacheGet(key) {
  const row = await cget(key);
  return row && row.v !== undefined ? row : null;
}

async function loadPlaces(area, deps) {
  if (Array.isArray(deps.places)) return deps.places;
  const cfg = deps.sb || sbEnv();
  if (!cfg) return null;
  const reads = areaPlaceReads(area);
  if (!reads) return null;
  const fetchImpl = deps.fetchImpl || fetch;
  const out = [];
  for (const path of [reads.documents, reads.inventory]) {
    try {
      const response = await fetchImpl(`${cfg.url}/rest/v1/${path}`, {
        headers: { apikey: cfg.key, authorization: "Bearer " + cfg.key },
        cache: "no-store",
        redirect: "error",
      });
      if (!response || !response.ok) continue;
      const rows = await response.json();
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        const place = rowToPlace(row);
        if (place) out.push(place);
      }
    } catch {
      // One source failing still leaves the other. Both failing returns what we have.
    }
  }
  return out;
}

async function accountOpen(env, deps) {
  const cap = accountMonthlyCap(env);
  if (!cap) return false;
  try {
    const read = deps.readLedgerUsed || readLedgerUsed;
    const used = await read(OPENAI_SKU);
    if (used == null) return true;
    return Number(used) < cap;
  } catch {
    return false;
  }
}

async function laneOpen(env, deps) {
  const cap = localTrendsMonthlyCap(env);
  try {
    const read = deps.readLedgerUsed || readLedgerUsed;
    const used = await read(LOCAL_TRENDS_SKU);
    if (used == null) return true;
    return Number(used) < cap;
  } catch {
    return false;
  }
}

async function verifySession(req, deps) {
  if (deps.verifySession) return !!(await deps.verifySession(req));
  const env = deps.env || process.env;
  const header = String((req.headers && req.headers.get && req.headers.get("authorization")) || "");
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || match[1].length < 20) return false;
  const raw = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const url = raw ? (raw.startsWith("http") ? raw.replace(/^http:/i, "https:") : "https://" + raw) : "";
  const anon = String(env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anon) return false;
  const fetchImpl = deps.fetchImpl || fetch;
  try {
    const response = await fetchImpl(url + "/auth/v1/user", {
      headers: { apikey: anon, authorization: "Bearer " + match[1] },
      cache: "no-store",
      redirect: "error",
    });
    if (!response || !response.ok) return false;
    const user = await response.json();
    return !!(user && user.id);
  } catch {
    return false;
  }
}

async function refreshArea(area, deps) {
  const env = deps.env || {};
  const key = localTrendsCacheKey(area);
  const lockKey = key + ":lock";
  const cacheGet = deps.cacheGet || defaultCacheGet;
  const cacheSet = deps.cacheSet || ((k, v, ttl) => cset(k, v, ttl));
  const cacheDel = deps.cacheDel || ((k) => cdel(k));
  const lock = await cacheGet(lockKey);
  if (lock && lock.v && lock.stale !== true) return empty("refreshing", area);
  await cacheSet(lockKey, { area }, LOCK_MS);
  try {
    const places = await loadPlaces(area, deps);
    if (!Array.isArray(places)) return empty("places_unavailable", area);
    if (!places.length) {
      await cacheSet(key, { area, places: [] }, LOCAL_TRENDS_TTL_MS);
      return hit(area, [], "no_places", false);
    }
    const prompt = localTrendsPrompt(area);
    if (!prompt) return empty("bad_area", area);
    const apiKey = deps.apiKey != null ? String(deps.apiKey) : openaiKey();
    if (!apiKey) return empty("no_key", area);
    const request = deps.request || paidOpenAiRequest;
    const response = await request({
      model: SEARCH_MODEL,
      apiKey,
      body: {
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 500,
        web_search_options: { search_context_size: "low" },
      },
    }, { sku: LOCAL_TRENDS_SKU, cap: localTrendsMonthlyCap(env), timeoutMs: 30_000 });
    if (!response || !response.ok) {
      let detail = "";
      try { if (response && response.text) detail = await response.text(); } catch { detail = ""; }
      const kind = classifyProviderFailure(response ? response.status : 0, detail);
      if (kind) {
        const trip = deps.tripBreaker || tripBreaker;
        await trip(OPENAI_BREAKER, kind, "openai local trends");
      }
      await cacheSet(key, { area, places: [] }, LOCAL_TRENDS_TTL_MS);
      return empty("provider", area);
    }
    const payload = await response.json();
    const topics = topicsFromSearchPayload(payload);
    let matched = matchTopicsToPlaces(topics, places, area);
    const grokItems = Array.isArray(deps.grokBuzzItems) ? deps.grokBuzzItems : [];
    if (grokItems.length) {
      const seen = new Set(matched.map((row) => row.place_id));
      for (const row of placesFromGrokBuzz(grokItems, places, area)) {
        if (seen.has(row.place_id)) continue;
        seen.add(row.place_id);
        matched.push(row);
        if (matched.length >= 8) break;
      }
    }
    const stored = { area, places: matched };
    await cacheSet(key, stored, LOCAL_TRENDS_TTL_MS);
    return hit(area, matched, matched.length ? "ok" : "no_match", false);
  } finally {
    try { await cacheDel(lockKey); } catch { /* the lock expires on its own */ }
  }
}

async function localTrendsForArea(area, deps) {
  const key = localTrendsCacheKey(area);
  const cacheGet = deps.cacheGet || defaultCacheGet;
  const cached = await cacheGet(key);
  if (cached && cached.v && Array.isArray(cached.v.places) && cached.stale !== true) {
    return hit(area, cached.v.places, cached.v.places.length ? "ok" : "no_match", true);
  }
  const existing = inflight.get(key);
  if (existing) return existing;
  const job = refreshArea(area, deps).finally(() => {
    if (inflight.get(key) === job) inflight.delete(key);
  });
  inflight.set(key, job);
  return job;
}

export function clearLocalTrendsFlight() {
  inflight.clear();
}

/**
 * One request. Always an empty-or-places JSON body. Never throws.
 * Identity from the session is used only as a yes/no and is not stored.
 */
export async function serveLocalTrends(req, deps = {}) {
  const env = deps.env || process.env;
  try {
    const url = new URL(req.url);
    const area = floridaAreaSlug(url.searchParams.get("area") || "");
    if (!localTrendsEnabled(env)) return empty("flag_off", area);
    if (!area) return empty("unknown_area", null);
    if (!(await verifySession(req, deps))) return empty("signed_out", area);
    if (!gateAllows(env)) return empty("gate_shut", area);
    const breaker = deps.breakerOpen || breakerOpen;
    if (await breaker(OPENAI_BREAKER)) return empty("breaker_open", area);
    if (!(await accountOpen(env, deps))) return empty("account_cap", area);
    if (!(await laneOpen(env, deps))) return empty("lane_cap", area);
    return await localTrendsForArea(area, { ...deps, env });
  } catch {
    return empty("error", null);
  }
}
