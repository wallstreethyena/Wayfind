// lib/searchUnderstand.js — optional Google Gemini filter for searches the phrase map missed.
//
// Off unless WAYFIND_SEARCH_UNDERSTAND is exactly "on". The model returns
// strict JSON from an allowlist. It does not name places, does not write
// anything the reader sees, and does not order results. A bad payload, a
// missing key, a monthly cap, or a timeout falls back to the phrase map and
// the index. A Gemini timeout may try the OpenAI backup once, on a shorter
// timer, and that backup fails closed the same way. Nothing here writes
// Vercel env.

import { paidGeminiRequest, extractGeminiText, GEMINI_DEFAULT_MODEL } from "./paidGemini.js";
import { paidOpenAiRequest, extractOpenAiText, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { credential } from "./envPlaceholder.js";
import { COVERED_CITIES } from "./landingCities.js";

// Kept exported for existing Claude callers (boHauntChat, santaFinder).
export const UNDERSTAND_MODEL = "claude-haiku-5-5";
// Gemini 4 Hydrogen. Its default thinking level is high, which is too slow for
// a search, so askGemini sends thinkingLevel low. 3.5s is enough headroom for
// an uncached Hydrogen answer and still fails closed quickly.
export const SEARCH_GEMINI_MODEL = GEMINI_DEFAULT_MODEL;
export const UNDERSTAND_TIMEOUT_MS = 3500;
export const UNDERSTAND_MAX_TOKENS = 120;
export const UNDERSTAND_CACHE_MS = 7 * 24 * 60 * 60 * 1000;

// OpenAI backup (owner yes 2026-11-27: "I like the smarter search", and the
// OpenAI credit should go far). Runs when Gemini could not answer because it
// has no key, hit the monthly cap, was blocked, failed, or timed out. Same
// public-terms prompt, same allowlist parser, cached 7 days like Gemini's
// answers. Its own ledger lane with a hard monthly ceiling: ~$0.0001 a request
// on gpt-4o-mini (≈500 tokens in, ≤120 out), so 3,000 a month is about $0.30
// at most. The backup timer stays at 1.5s. Gemini may already have used 3.5s,
// and the search box aborts /api/search at 10s, so a second stall has to end
// while phrase-map and index results can still be returned.
export const SEARCH_OPENAI_SKU = "openai_search_understand";
export const SEARCH_OPENAI_MONTHLY_CAP = 3000;
export const SEARCH_OPENAI_MODEL = OPENAI_DEFAULT_MODEL;
export const OPENAI_BACKUP_TIMEOUT_MS = 1500;
const OPENAI_BACKUP_REASONS = new Set(["not_configured", "cap", "blocked", "failed", "timeout"]);

export const CATEGORY_ALLOWLIST = Object.freeze(["food", "nightlife", "attractions", "beach", "hotels", "shopping", "events", "guides", "coupons"]);
export const PRICE_ALLOWLIST = Object.freeze(["free", "$", "$$", "$$$", "$$$$"]);
export const WHEN_ALLOWLIST = Object.freeze(["today", "tonight", "weekend", "anytime"]);
export const KEYWORD_ALLOWLIST = Object.freeze([
  "beach", "brunch", "breakfast", "coffee", "pizza", "seafood", "tacos", "barbecue",
  "museum", "park", "garden", "zoo", "aquarium", "trail", "kayak", "boat", "fishing",
  "manatee", "dolphin", "wildlife", "hiking", "outdoor", "indoor", "rainy", "family",
  "kids", "romantic", "nightlife", "bar", "halloween", "festival", "market", "cheap",
  "free", "art", "history", "shopping", "hotel", "sunset", "brewery", "dessert",
  "burger", "sushi", "mexican", "italian", "cuban", "bakery", "springs", "theater",
  "sports", "golf", "picnic",
]);

const FILTER_KEYS = ["city", "category", "price", "when", "kid_friendly", "keywords"];
const CITY_SLUGS = new Set(Object.keys(COVERED_CITIES));
const CATEGORIES = new Set(CATEGORY_ALLOWLIST);
const PRICES = new Set(PRICE_ALLOWLIST);
const WHENS = new Set(WHEN_ALLOWLIST);
const KEYWORDS = new Set(KEYWORD_ALLOWLIST);
const SEARCH_TERMS = new Set([
  ...CATEGORY_ALLOWLIST, ...PRICE_ALLOWLIST, ...WHEN_ALLOWLIST, ...KEYWORD_ALLOWLIST,
  "accessible", "adults", "afternoon", "allergy", "arts", "books",
  "budget", "cafe", "casual", "concert", "cortado", "craft", "dance", "dinner", "dog",
  "espresso", "exhibit", "expensive", "friendly", "gallery", "gluten", "group", "ice",
  "lake", "latte", "live", "lunch", "matinee", "morning", "music", "outdoors", "paperback",
  "patio", "pet", "playground", "quiet", "read", "reading", "river", "scalloping",
  "sit", "small", "snorkel", "spicy", "stroller", "swim", "tea", "tour", "vegan",
  "vegetarian", "walk", "waterfront", "wheelchair", "wine",
]);
const SEARCH_QUALIFIERS = new Set(["after", "before", "no", "not", "with", "without"]);

export function searchUnderstandEnabled(env = process.env) {
  return String((env || {}).WAYFIND_SEARCH_UNDERSTAND || "").trim() === "on";
}

function publicSearchTerms(query) {
  // The unpaid API receives a controlled vocabulary, never free-form search text.
  const words = String(query || "").slice(0, 160).toLowerCase().match(/[a-z]+|\$+/g) || [];
  if (!words.some((word) => SEARCH_TERMS.has(word))) return [];
  return words.filter((word) => SEARCH_TERMS.has(word) || SEARCH_QUALIFIERS.has(word));
}

export function understandRequestParts(query, citySlug) {
  const terms = publicSearchTerms(query);
  const city = CITY_SLUGS.has(citySlug) ? citySlug : "none";
  const system = [
    "Convert the public terms extracted from one Wayfind search into filters. Return one JSON object and nothing else.",
    "Never name a business, venue, address, or person. Never rank, sort, or recommend.",
    "Keys, and only these keys: city, category, price, when, kid_friendly, keywords.",
    `city is null or one of: ${[...CITY_SLUGS].join(", ")}.`,
    `category is null or one of: ${CATEGORY_ALLOWLIST.join(", ")}.`,
    `price is null or one of: ${PRICE_ALLOWLIST.join(", ")}.`,
    `when is null or one of: ${WHEN_ALLOWLIST.join(", ")}.`,
    "kid_friendly is true, false, or null.",
    `keywords is an array of 0 to 4 strings, each exactly one of: ${KEYWORD_ALLOWLIST.join(", ")}.`,
    "Use null and [] when unsure.",
  ].join(" ");
  const user = `search_terms: ${JSON.stringify(terms)}\nselected_city: ${city}`;
  const cacheKey = terms.length ? `public-v1|${terms.join(" ")}|${city}` : null;
  return { system, user, cacheKey, maxTokens: UNDERSTAND_MAX_TOKENS, model: SEARCH_GEMINI_MODEL };
}

/** Exact request size. Tokens are the published ~4 characters per English token, not a live count. */
export function measureUnderstandRequest(query, citySlug) {
  const parts = understandRequestParts(query, citySlug);
  const inputChars = parts.system.length + parts.user.length;
  return {
    inputChars,
    inputTokens: Math.ceil(inputChars / 4),
    maxOutputTokens: parts.maxTokens,
  };
}

export function parseUnderstandFilters(text) {
  const raw = String(text || "").trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj;
  try { obj = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const keys = Object.keys(obj);
  if (keys.some((key) => !FILTER_KEYS.includes(key))) return null;
  if (obj.city != null && (typeof obj.city !== "string" || !CITY_SLUGS.has(obj.city))) return null;
  if (obj.category != null && !CATEGORIES.has(obj.category)) return null;
  if (obj.price != null && !PRICES.has(obj.price)) return null;
  if (obj.when != null && !WHENS.has(obj.when)) return null;
  if (obj.kid_friendly != null && typeof obj.kid_friendly !== "boolean") return null;
  const keywords = obj.keywords == null ? [] : obj.keywords;
  if (!Array.isArray(keywords) || keywords.length > 4) return null;
  if (keywords.some((word) => typeof word !== "string" || !KEYWORDS.has(word))) return null;
  return {
    city: obj.city || null,
    category: obj.category || null,
    price: obj.price || null,
    when: obj.when || null,
    kid_friendly: obj.kid_friendly == null ? null : obj.kid_friendly,
    keywords,
  };
}

function supabaseConfig(env) {
  const raw = String((env && (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL)) || "").trim().replace(/\/+$/, "");
  const url = raw ? (raw.startsWith("http") ? raw : `https://${raw}`) : "";
  const key = String((env && env.SUPABASE_SERVICE_ROLE_KEY) || "").trim();
  return url && key ? { url, key } : null;
}

async function readCache(config, cacheKey, fetchImpl, nowMs) {
  if (!config) return null;
  const url = new URL("/rest/v1/wf_search_understand_cache", config.url);
  url.searchParams.set("select", "filters");
  url.searchParams.set("cache_key", `eq.${cacheKey}`);
  url.searchParams.set("expires_at", `gte.${new Date(nowMs).toISOString()}`);
  url.searchParams.set("limit", "1");
  try {
    const response = await fetchImpl(url, {
      headers: { apikey: config.key, Authorization: `Bearer ${config.key}` },
      cache: "no-store",
    });
    if (!response || !response.ok) return null;
    const rows = await response.json();
    const filters = rows && rows[0] && rows[0].filters;
    return filters && typeof filters === "object" ? parseUnderstandFilters(JSON.stringify(filters)) : null;
  } catch {
    return null;
  }
}

async function writeCache(config, cacheKey, filters, fetchImpl, nowMs) {
  if (!config || !filters) return;
  try {
    await fetchImpl(new URL("/rest/v1/wf_search_understand_cache", config.url), {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "content-type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        cache_key: cacheKey,
        filters,
        created_at: new Date(nowMs).toISOString(),
        expires_at: new Date(nowMs + UNDERSTAND_CACHE_MS).toISOString(),
      }),
      cache: "no-store",
    });
  } catch {
    // A missed cache write still returns the filters for this request.
  }
}

/**
 * Validated filters, or null. `reason` is a short code. The model text is never returned.
 */
export async function understandSearch({ query, city, requestCountry, env = process.env, fetchImpl = fetch, geminiRequestImpl = paidGeminiRequest, openaiRequestImpl = paidOpenAiRequest, nowMs = Date.now() } = {}) {
  if (!searchUnderstandEnabled(env)) return { filters: null, reason: "flag_off", called: false };
  if (requestCountry !== "US") return { filters: null, reason: "region", called: false };
  const parts = understandRequestParts(query, city && city.slug);
  if (!parts.cacheKey) return { filters: null, reason: "no_public_terms", called: false };
  const { cacheKey } = parts;
  const config = supabaseConfig(env);
  const cached = await readCache(config, cacheKey, fetchImpl, nowMs);
  if (cached) return { filters: cached, reason: "cache", called: false };
  const gemini = await askGemini({ parts, env, geminiRequestImpl });
  let answer = gemini;
  if (!gemini.filters && OPENAI_BACKUP_REASONS.has(gemini.reason)) {
    const backup = await askOpenAiBackup({ parts, env, openaiRequestImpl });
    // A backup that did not answer keeps Gemini's reason, so the trace says
    // why the filter is missing; one that answered reports "ok_openai".
    if (backup.filters) answer = backup;
    else answer = { ...gemini, called: gemini.called || backup.called };
  }
  if (answer.filters) await writeCache(config, cacheKey, answer.filters, fetchImpl, nowMs);
  return answer;
}

async function askGemini({ parts, env, geminiRequestImpl }) {
  const apiKey = String(env.GEMINI_API_KEY || env.GOOGLE_AI_API_KEY || "").trim();
  if (!apiKey) return { filters: null, reason: "not_configured", called: false };
  const model = String(env.GEMINI_MODEL || parts.model || SEARCH_GEMINI_MODEL).trim();
  const signal = AbortSignal.timeout(UNDERSTAND_TIMEOUT_MS);
  let response;
  try {
    response = await geminiRequestImpl({
      model,
      apiKey,
      body: {
        systemInstruction: { parts: [{ text: parts.system }] },
        contents: [{ role: "user", parts: [{ text: parts.user }] }],
        generationConfig: {
          maxOutputTokens: parts.maxTokens,
          temperature: 0,
          responseMimeType: "application/json",
          // Hydrogen defaults to high. low is the supported latency setting.
          // thinkingBudget is rejected on Gemini 4, so this is the only knob.
          ...(/^gemini-([3-9]|\d{2,})/.test(model) ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
        },
      },
      signal,
    });
  } catch {
    return { filters: null, reason: signal.aborted ? "timeout" : "failed", called: true };
  }
  if (signal.aborted) return { filters: null, reason: "timeout", called: true };
  if (!response || !response.ok) {
    let reason = "failed";
    try {
      const body = await response.json();
      const code = body && body.reason;
      if (code === "monthly_request_cap_reached_or_ledger_unavailable") reason = "cap";
      else if (code === "missing_or_invalid_GEMINI_MONTHLY_REQUEST_CAP") reason = "cap";
      else if (typeof code === "string" && code) reason = "blocked";
    } catch { /* ignore */ }
    return { filters: null, reason, called: reason !== "cap" && reason !== "blocked" };
  }
  let payload;
  try { payload = await response.json(); } catch { return { filters: null, reason: "invalid", called: true }; }
  const filters = parseUnderstandFilters(extractGeminiText(payload));
  if (!filters) return { filters: null, reason: "invalid", called: true };
  return { filters, reason: "ok", called: true };
}

async function askOpenAiBackup({ parts, env, openaiRequestImpl }) {
  // Same placeholder handling as lib/openaiKey.js ("[SENSITIVE]" → no key).
  const apiKey = String(credential(env.OPENAI_API_KEY) || "").trim();
  if (!apiKey) return { filters: null, reason: "not_configured", called: false };
  const signal = AbortSignal.timeout(OPENAI_BACKUP_TIMEOUT_MS);
  let response;
  try {
    response = await openaiRequestImpl({
      model: SEARCH_OPENAI_MODEL,
      apiKey,
      signal,
      body: {
        max_tokens: parts.maxTokens,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: parts.system },
          { role: "user", content: parts.user },
        ],
      },
    }, { sku: SEARCH_OPENAI_SKU, cap: SEARCH_OPENAI_MONTHLY_CAP, timeoutMs: OPENAI_BACKUP_TIMEOUT_MS });
  } catch {
    return { filters: null, reason: signal.aborted ? "timeout" : "failed", called: true };
  }
  if (signal.aborted) return { filters: null, reason: "timeout", called: true };
  if (!response || !response.ok) return { filters: null, reason: "failed", called: false };
  let payload;
  try { payload = await response.json(); } catch { return { filters: null, reason: "invalid", called: true }; }
  const filters = parseUnderstandFilters(extractOpenAiText(payload));
  if (!filters) return { filters: null, reason: "invalid", called: true };
  return { filters, reason: "ok_openai", called: true };
}
