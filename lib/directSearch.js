// lib/directSearch.js — FREE, server-only search over places Wayfind already owns.
//
// This module never calls Google or another metered provider. It searches the
// fresh (<=30 day) identity fields in wf_inventory, then joins exact place IDs
// to addresses Wayfind already stores in its publish-ready Atlas and creator
// registries. The route returns candidates; it never guesses which candidate a
// user meant. A caller may auto-open only when exactly one returned candidate
// carries exactMatch=true.

import { allCreators } from "./creatorVideos.js";
import { atlasPlaceFor, listPublishReadyAtlasIds, usableSupabaseEnv } from "./atlasPlaceAllowlist.js";
import { isOperational } from "./businessStatus.js";
import { deadlineSignal, DB_DEADLINE_MS } from "./fetchDeadline.js";
import { invRowToPlace, distMeters, boxForRadius } from "./inventoryServe.js";
import { COVERED_CITIES, CITY_ALIASES } from "./landingCities.js";
import { bucketMetro } from "./promoteIndex.js";
import { VERIFIED_MENU_DISHES } from "./verifiedMenuDishes.js";

export const DIRECT_SEARCH_RADIUS_M = 80_000;
export const QUALIFIED_CITY_RADIUS_M = 30_000;
export const DIRECT_SEARCH_LIMIT = 8;
export const DIRECT_SEARCH_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const SOURCE_LIMIT = 100;

const PLACE_ID_RX = /^[A-Za-z0-9_-]+$/;
const STATE_NAMES = Object.freeze({ FL: "florida", HI: "hawaii" });
const STOP_TOKENS = new Set(["a", "an", "and", "at", "in", "of", "the"]);
// Observed first-party standalone city submissions outside COVERED_CITIES.
// Treating one as a venue near the device would silently substitute the
// current city for explicit intent. This list does not claim coverage or coords.
// (Pensacola left this list when it became a covered market, 2026-10-01.)
const OBSERVED_UNSUPPORTED_CITIES = new Set(["gastonia"]);

/** Punctuation/accent-insensitive text identity shared by names and addresses. */
export function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019'`]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function exactNameMatch(query, name) {
  const q = normalizeSearchText(query);
  return !!q && q === normalizeSearchText(name);
}

function cityForms(city, aliases = []) {
  const state = normalizeSearchText(city.state);
  const fullState = STATE_NAMES[String(city.state || "").toUpperCase()] || state;
  const names = [normalizeSearchText(city.name), ...aliases.map(normalizeSearchText)];
  return [...new Set(names.flatMap((name) => [name, `${name} ${state}`, `${name} ${fullState}`, `${name} ${state} usa`, `${name} ${fullState} usa`]))]
    .sort((a, b) => b.length - a.length);
}

const CITY_SUFFIXES = Object.entries(COVERED_CITIES)
  .flatMap(([slug, city]) => cityForms(city, CITY_ALIASES[slug] || []).map((form) => ({ city, form })))
  .sort((a, b) => b.form.length - a.form.length);

/**
 * Pull only an exact known city suffix from a venue query. The city is allowed
 * to override a supplied device center because it is explicit user intent.
 */
export function splitCityQualifier(query) {
  const normalized = normalizeSearchText(query);
  if (!normalized) return { text: "", city: null };
  for (const candidate of CITY_SUFFIXES) {
    if (normalized === candidate.form) return { text: "", city: candidate.city };
    if (!normalized.endsWith(` ${candidate.form}`)) continue;
    const rawText = normalized.slice(0, -(candidate.form.length + 1)).trim();
    const text = rawText.replace(/\s+(?:in|near|around|at)$/, "").trim();
    if (text && !/^(?:in|near|around|at)$/.test(text)) return { text, city: candidate.city };
  }
  return { text: normalized, city: null };
}

export function unsupportedLocationIntent(query, parsed = splitCityQualifier(query)) {
  if (parsed.city) return false;
  const normalized = normalizeSearchText(query);
  if (OBSERVED_UNSUPPORTED_CITIES.has(normalized)) return true;
  // An explicit City, ST/State shape that was not in the exact owned city table
  // must never fall back to the device center.
  const raw = String(query || "").trim();
  return /^[a-z][a-z .'-]{1,60},\s*(?:[a-z]{2}|[a-z]{4,20})(?:,\s*usa)?$/i.test(raw)
    || /,\s*[a-z][a-z .'-]{1,60},\s*(?:[a-z]{2}|[a-z]{4,20})(?:,\s*usa)?$/i.test(raw);
}

function envForRead(env) {
  const source = env || {};
  const raw = String(source.SUPABASE_URL || source.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^http:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : (/^https:\/\//i.test(raw) ? raw : `https://${raw}`)) : "";
  const key = source.SUPABASE_SERVICE_ROLE_KEY || source.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return usableSupabaseEnv(url, key) ? { url, key } : null;
}

let STORED_ADDRESSES = null;

/** Addresses are curated owned records. Keep one deterministic record per ID. */
export function storedAddressIndex() {
  if (STORED_ADDRESSES) return STORED_ADDRESSES;
  const byId = new Map();
  for (const id of listPublishReadyAtlasIds()) {
    const place = atlasPlaceFor(id);
    if (!place || !PLACE_ID_RX.test(String(place.placeId || ""))) continue;
    byId.set(place.placeId, {
      placeId: place.placeId,
      name: place.name,
      address: place.address || null,
      city: null,
      category: place.category || null,
    });
  }
  const creatorLibrary = allCreators();
  const creatorSpots = [
    ...(creatorLibrary.creators || []).flatMap((creator) => creator.spots || []),
    ...(creatorLibrary.unattributed || []),
  ];
  for (const spot of creatorSpots) {
    if (!spot || !PLACE_ID_RX.test(String(spot.placeId || ""))) continue;
    const prior = byId.get(spot.placeId) || {};
    byId.set(spot.placeId, {
      placeId: spot.placeId,
      name: spot.name || prior.name || null,
      address: spot.address || prior.address || null,
      city: spot.city || prior.city || null,
      category: spot.category || prior.category || null,
    });
  }
  for (const entry of VERIFIED_MENU_DISHES) {
    const prior = byId.get(entry.placeId) || {};
    byId.set(entry.placeId, {
      ...prior, placeId: entry.placeId, name: entry.name, city: entry.city, address: entry.address,
      menuDishes: [...(prior.menuDishes || []), entry],
    });
  }
  STORED_ADDRESSES = [...byId.values()];
  return STORED_ADDRESSES;
}

function queryTokens(text) {
  return normalizeSearchText(text).split(" ").filter((token) => token.length > 1 && !STOP_TOKENS.has(token));
}

function storedMatch(text, item, fullQuery, nowMs) {
  const q = normalizeSearchText(text);
  const full = normalizeSearchText(fullQuery);
  const name = normalizeSearchText(item && item.name);
  const address = normalizeSearchText(item && item.address);
  if (!q) return null;
  // A business whose own name ends in a city ("Hotel St. Pete") keeps its
  // exact status even though splitCityQualifier peeled the city off `text`.
  if (name === q || (full && name === full)) return { rank: 0, kind: "exact-name", exact: true };
  if (address === q || address === full) return { rank: 0, kind: "exact-address", exact: true };
  // An exact menu phrase identifies a dish, never an exact venue. The later
  // inventory/index join separately enforces fresh place identity and suppression.
  for (const entry of item?.menuDishes || []) {
    const age = nowMs - Date.parse(entry.checkedAt);
    if (age >= 0 && age < DIRECT_SEARCH_MAX_AGE_MS && normalizeSearchText(entry.dish) === q) {
      return { rank: 3, kind: "verified-dish", exact: false, dish: entry.dish };
    }
  }
  if (name.startsWith(`${q} `) || q.startsWith(`${name} `)) return { rank: 1, kind: "name-prefix", exact: false };
  const tokens = queryTokens(q);
  if (tokens.length && tokens.every((token) => name.includes(token))) return { rank: 2, kind: "name", exact: false };
  if (address.startsWith(`${q} `) || address.includes(` ${q} `) || address.endsWith(` ${q}`)) {
    return { rank: 3, kind: "address", exact: false };
  }
  return null;
}

function inventoryMatch(text, row, fullQuery = text) {
  const q = normalizeSearchText(text);
  const name = normalizeSearchText(row && row.name);
  if (!q || !name) return null;
  if (name === q || name === normalizeSearchText(fullQuery)) return { rank: 0, kind: "exact-name", exact: true };
  if (name.startsWith(`${q} `) || q.startsWith(`${name} `)) return { rank: 1, kind: "name-prefix", exact: false };
  const tokens = queryTokens(q);
  if (tokens.length && tokens.every((token) => name.includes(token))) return { rank: 2, kind: "name", exact: false };
  return null;
}

/**
 * Category/cuisine identity (#1684): a category word ("sushi") must find a
 * place whose owned type data carries that word even when its name does not
 * ("Masa", cuisines ["sushi"]). Every query token must be carried by the
 * row's type vocabulary, so dish phrases ("key lime pie") stay unmatched
 * unless owned data actually carries them. Never a name or exact match.
 */
function categoryMatch(text, row) {
  const tokens = queryTokens(text);
  if (!tokens.length || !row) return null;
  const vocab = new Set();
  for (const cuisine of row.cuisines || []) for (const t of normalizeSearchText(cuisine).split(" ")) if (t) vocab.add(t);
  for (const type of [row.primary_type, ...(row.google_types || [])]) {
    for (const t of normalizeSearchText(String(type || "").replace(/_/g, " ")).split(" ")) if (t) vocab.add(t);
  }
  if (!vocab.size) return null;
  return tokens.every((token) => vocab.has(token)) ? { rank: 3, kind: "category", exact: false } : null;
}

function storedCoveredCities(item) {
  if (!item) return [];
  if (item.city) {
    const storedCityName = normalizeSearchText(item.city);
    return Object.values(COVERED_CITIES).filter((c) => normalizeSearchText(c.name) === storedCityName);
  }
  const address = normalizeSearchText(item.address);
  if (!address) return [];
  return Object.values(COVERED_CITIES).filter((known) => address.includes(normalizeSearchText(known.name)));
}

function cityMatchesStored(item, city) {
  if (!city) return true;
  const cityName = normalizeSearchText(city.name);
  if (item.city && normalizeSearchText(item.city) === cityName) return true;
  const address = normalizeSearchText(item.address);
  if (!item.city && (!address || address.includes(cityName))) return true;
  const matched = storedCoveredCities(item);
  if (!matched.length) return !item.city;
  // Adjacent towns inside the 30km city-qualified radius (e.g. Sarasota's
  // Ca' d'Zan searched from Bradenton/Palmetto/Ellenton) stay eligible; the
  // coordinate distance check and cityTier still enforce radius and rank.
  return matched.some((known) => distMeters(city.lat, city.lng, known.lat, known.lng) <= QUALIFIED_CITY_RADIUS_M);
}

/** Accent-preserved twin of a normalized token ("dali" -> "dalí"), so the
 * database prefilter can match accented stored names in their own spelling. */
function rawVariantFor(broad, rawQuery) {
  if (!broad || !rawQuery) return "";
  const rawTokens = String(rawQuery).split(/[^A-Za-z\u00C0-\u024F0-9]+/).filter(Boolean);
  for (const raw of rawTokens) if (normalizeSearchText(raw) === broad) return raw.toLowerCase().replace(/[*,()]/g, "");
  return "";
}

/** Longest contiguous alphanumeric stem inside an apostrophe-joined token
 * ("Ca' d'Zan" -> broad "dzan" -> stem "zan"; "McGuire's" -> "mcguire"), so
 * Postgres ilike matches stored names that retain the apostrophe. */
function apostropheStemFor(broad, rawQuery) {
  if (!broad || !rawQuery) return "";
  const parts = String(rawQuery)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length >= 3 && !STOP_TOKENS.has(part) && broad.includes(part) && part !== broad)
    .sort((a, b) => b.length - a.length);
  return parts[0] || "";
}

function ownedQueryUrl(config, { table, freshnessColumn, fields, text, rawQuery, storedIds, lat, lng, radiusMeters, nowMs }) {
  const box = boxForRadius(lat, lng, radiusMeters);
  const url = new URL(`/rest/v1/${table}`, config.url);
  url.searchParams.set("select", fields);
  url.searchParams.set("lat", `gte.${box.minLat.toFixed(5)}`);
  url.searchParams.append("lat", `lte.${box.maxLat.toFixed(5)}`);
  url.searchParams.set("lng", `gte.${box.minLng.toFixed(5)}`);
  url.searchParams.append("lng", `lte.${box.maxLng.toFixed(5)}`);
  url.searchParams.set(freshnessColumn, `gte.${new Date(nowMs - DIRECT_SEARCH_MAX_AGE_MS).toISOString()}`);
  // One sentinel row proves truncation rather than guessing from a full page.
  url.searchParams.set("limit", String(SOURCE_LIMIT + 1));

  const tokens = queryTokens(text).sort((a, b) => b.length - a.length);
  const broad = (tokens[0] || normalizeSearchText(text)).slice(0, 80);
  const clauses = [];
  if (broad) clauses.push(`name.ilike.*${broad.replace(/[*,()]/g, "")}*`);
  // #1684: stored names keep their accents ("The Dalí Museum") while the JS
  // matcher folds them away. The database prefilter must try the accented
  // spelling and a short stem, or fresh accented rows are never fetched.
  const rawBroad = rawVariantFor(broad, rawQuery);
  if (rawBroad && rawBroad !== broad) clauses.push(`name.ilike.*${rawBroad}*`);
  const apoStem = apostropheStemFor(broad, rawQuery);
  if (apoStem) clauses.push(`name.ilike.*${apoStem}*`);
  if (broad.length > 3) clauses.push(`name.ilike.*${broad.slice(0, 3)}*`);
  // Category words also live in owned type fields; fetch those rows too.
  // Inventory carries them; the permanent index has no such columns.
  if (table === "wf_inventory" && broad && !broad.includes(" ")) {
    clauses.push(`primary_type.ilike.*${broad.replace(/[*,()]/g, "")}*`);
    clauses.push(`cuisines.cs.{${broad.replace(/[*,(){}]/g, "")}}`);
    clauses.push(`google_types.cs.{${broad.replace(/[*,(){}]/g, "")}}`);
  }
  const ids = [...new Set(storedIds || [])].filter((id) => PLACE_ID_RX.test(id)).slice(0, 50);
  if (ids.length) clauses.push(`place_id.in.(${ids.join(",")})`);
  if (clauses.length) url.searchParams.set("or", `(${clauses.join(",")})`);
  return url;
}

function suppressionQueryUrl(config, ids) {
  const url = new URL("/rest/v1/wf_inventory", config.url);
  url.searchParams.set("select", "place_id,status,excluded");
  url.searchParams.set("place_id", `in.(${ids.join(",")})`);
  url.searchParams.set("limit", String(SOURCE_LIMIT));
  return url;
}

function indexRowToPlace(row) {
  const signals = row.signals && typeof row.signals === "object" ? row.signals : {};
  const types = row.category ? [String(row.category).toLowerCase()] : [];
  return {
    id: row.place_id,
    displayName: { text: row.name },
    location: { latitude: row.lat, longitude: row.lng },
    types,
    rating: typeof signals.rating === "number" ? signals.rating : null,
    userRatingCount: typeof signals.reviews === "number" ? signals.reviews : 0,
    _wfInventory: true,
  };
}

function freshAt(row, source, nowMs) {
  const raw = source === "inventory" ? row.refreshed_at : row.seen_at;
  const timestamp = Date.parse(raw);
  return Number.isFinite(timestamp) && timestamp >= nowMs - DIRECT_SEARCH_MAX_AGE_MS && timestamp <= nowMs + 5 * 60 * 1000;
}

function coverageFor(lat, lng, city, radiusMeters) {
  const metro = bucketMetro(lat, lng);
  // "global" is a queue bucket, explicitly not a served market.
  if (!metro || metro === "global") return null;
  return {
    kind: "owned-inventory",
    metro,
    radiusMeters,
    ...(city ? { city: `${city.name}, ${city.state}` } : {}),
  };
}

function nearestCoveredCity(lat, lng) {
  let best = null, bestM = Infinity;
  for (const city of Object.values(COVERED_CITIES)) {
    const m = distMeters(lat, lng, city.lat, city.lng);
    if (m < bestM) { bestM = m; best = city; }
  }
  return best;
}

/** Pure deterministic ordering; no quality score or invented relevance.
 * Exact identity leads, then the explicit city's own places, then NEAREST
 * (#1684: a 34 mi name-prefix must not outrank a 9 mi match for "sushi").
 * Match rank remains the tiebreak among near-equals. */
export function rankOwnedCandidates(candidates, limit = DIRECT_SEARCH_LIMIT) {
  return [...(candidates || [])]
    .sort((a, b) => (a.matchRank === 0 ? 0 : 1) - (b.matchRank === 0 ? 0 : 1) || (a.cityTier || 0) - (b.cityTier || 0) || a.distanceMeters - b.distanceMeters || a.matchRank - b.matchRank || a.place.displayName.text.localeCompare(b.place.displayName.text) || a.place.id.localeCompare(b.place.id))
    .slice(0, limit)
    .map(({ place }) => place);
}

function response(status, query, extra = {}) {
  return { status, places: [], source: "owned-inventory", query, ...extra };
}

function noPointFallbackCity(query, addressIndex) {
  const normalized = normalizeSearchText(query);
  if (!normalized) return null;
  for (const candidate of CITY_SUFFIXES) {
    if (!normalized.startsWith(`${candidate.form} `)) continue;
    const rest = normalized.slice(candidate.form.length + 1).trim();
    if (rest.length >= 2) return candidate.city;
  }
  const index = addressIndex || storedAddressIndex();
  const exactCities = [];
  for (const item of index) {
    if (normalizeSearchText(item && item.name) !== normalized) continue;
    for (const c of storedCoveredCities(item)) {
      if (!exactCities.includes(c)) exactCities.push(c);
    }
  }
  return exactCities.length === 1 ? exactCities[0] : null;
}

/**
 * Search fresh owned inventory. Dependencies are injectable so the complete
 * read/failure/empty contract is executable without network or real secrets.
 */
export async function searchOwnedPlaces({ query, lat, lng, env = process.env, fetchImpl = fetch, nowMs = Date.now(), addressIndex } = {}) {
  const original = String(query || "").trim().slice(0, 160);
  const parsed = splitCityQualifier(original);
  if (unsupportedLocationIntent(original, parsed)) return response("unavailable", original, { reason: "unsupported_location" });
  // A bare covered-city query ("saint pete", "Pensacola, FL") is first a city
  // (the client offers it from localCitySuggestions). It is ALSO a name search
  // near that city, so "Saint Pete Salt Room" is still offered beside the city.
  // Nothing found keeps the old place-query-required answer.
  const bareCity = !!parsed.city && parsed.text.length < 2;
  if (parsed.text.length < 2 && !bareCity) return response("unavailable", original, { reason: "invalid-query" });
  const searchText = bareCity
    ? normalizeSearchText(original).replace(/(?: (?:fl|florida|hi|hawaii))?(?: usa)?$/, "").trim()
    : parsed.text;
  if (searchText.length < 2) return response("unavailable", original, { reason: "place-query-required" });
  const placeQueryRequired = () => response("unavailable", original, { reason: "place-query-required" });

  const hasLat = lat !== null && lat !== undefined && String(lat).trim() !== "";
  const hasLng = lng !== null && lng !== undefined && String(lng).trim() !== "";
  const suppliedLat = hasLat ? Number(lat) : NaN, suppliedLng = hasLng ? Number(lng) : NaN;
  const hasPoint = Number.isFinite(suppliedLat) && Math.abs(suppliedLat) <= 90 && Number.isFinite(suppliedLng) && Math.abs(suppliedLng) <= 180;
  const effectiveCity = parsed.city || (!hasPoint ? noPointFallbackCity(original, addressIndex) : null);
  const centerLat = effectiveCity ? effectiveCity.lat : (hasPoint ? suppliedLat : null);
  const centerLng = effectiveCity ? effectiveCity.lng : (hasPoint ? suppliedLng : null);
  if (centerLat == null || centerLng == null) return response("unavailable", original, { reason: "unsupported_location" });

  const radiusMeters = effectiveCity ? QUALIFIED_CITY_RADIUS_M : DIRECT_SEARCH_RADIUS_M;
  const coverage = coverageFor(centerLat, centerLng, effectiveCity, radiusMeters);
  if (!coverage) return response("unavailable", original, { reason: "unsupported_location", coverage: { kind: "owned-inventory", available: false } });
  const config = envForRead(env);
  if (!config) return response("unavailable", original, { reason: "not_configured", coverage });

  const stored = (addressIndex || storedAddressIndex())
    .map((item) => ({ item, match: storedMatch(searchText, item, original, nowMs) }))
    .filter(({ item, match }) => match && cityMatchesStored(item, effectiveCity));
  const storedById = new Map(stored.map(({ item, match }) => [item.placeId, { item, match }]));
  const commonQuery = {
    text: searchText,
    rawQuery: original,
    storedIds: [...storedById.keys()],
    lat: centerLat,
    lng: centerLng,
    radiusMeters,
    nowMs,
  };
  const inventoryUrl = ownedQueryUrl(config, {
    ...commonQuery,
    table: "wf_inventory",
    freshnessColumn: "refreshed_at",
    fields: "place_id,name,locality,lat,lng,category,primary_type,google_types,cuisines,status,excluded,signals,photo_ref,refreshed_at,independent_coords",
  });
  const indexUrl = ownedQueryUrl(config, {
    ...commonQuery,
    table: "wf_place_ids",
    freshnessColumn: "seen_at",
    fields: "place_id,name,lat,lng,category,signals,seen_at",
  });

  const read = async (url) => {
    try {
      const result = await fetchImpl(url, {
        headers: { apikey: config.key, Authorization: `Bearer ${config.key}` },
        cache: "no-store",
        signal: deadlineSignal(DB_DEADLINE_MS),
      });
      if (!result || !result.ok) return null;
      const rows = await result.json();
      return Array.isArray(rows) ? { rows: rows.slice(0, SOURCE_LIMIT), truncated: rows.length > SOURCE_LIMIT } : null;
    } catch {
      return null;
    }
  };
  const [inventoryResult, indexResult] = await Promise.all([read(inventoryUrl), read(indexUrl)]);
  if (!inventoryResult && !indexResult) return response("unavailable", original, { reason: "source_unavailable", coverage });
  const inventoryRows = inventoryResult && inventoryResult.rows;
  const indexRows = indexResult && indexResult.rows;

  // seen_at is written when a Google result is actually observed and its
  // identity skeleton is upserted. It is valid freshness evidence, but the
  // permanent index does not carry inventory's excluded/closed controls. Read
  // those controls independently by exact ID; on failure, index-only rows do
  // not serve.
  const freshIndexRows = (indexRows || []).filter((row) => row && freshAt(row, "index", nowMs));
  const indexIds = [...new Set(freshIndexRows.map((row) => row.place_id).filter((id) => PLACE_ID_RX.test(String(id || ""))))];
  const suppressionResult = indexIds.length ? await read(suppressionQueryUrl(config, indexIds)) : { rows: [], truncated: false };
  const suppressedIds = new Set((suppressionResult && suppressionResult.rows || [])
    .filter((row) => row && (row.excluded === true || !isOperational(row)))
    .map((row) => row.place_id));
  const sourcePartial = !inventoryResult || !indexResult || !suppressionResult;
  const sourceTruncated = !!(inventoryResult && inventoryResult.truncated) || !!(indexResult && indexResult.truncated);

  // Inventory is richer and wins when both sources carry a fresh row. The
  // permanent ID index fills identities seen more recently than inventory was
  // refreshed; it never upgrades a stale row or invents missing fields.
  const rowsById = new Map();
  if (suppressionResult) {
    for (const row of freshIndexRows) {
      if (!suppressedIds.has(row.place_id)) rowsById.set(row.place_id, { row, source: "index" });
    }
  }
  for (const row of inventoryRows || []) {
    if (row && freshAt(row, "inventory", nowMs)) rowsById.set(row.place_id, { row, source: "inventory" });
  }

  const candidates = [];
  for (const { row, source } of rowsById.values()) {
    if (!row || !PLACE_ID_RX.test(String(row.place_id || "")) || row.excluded === true || !isOperational(row)) continue;
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) continue;
    const distanceMeters = distMeters(centerLat, centerLng, row.lat, row.lng);
    if (distanceMeters > radiusMeters) continue;
    const storedHit = storedById.get(row.place_id) || null;
    const match = storedHit ? storedHit.match : (inventoryMatch(searchText, row, original) || (source === "inventory" ? categoryMatch(searchText, row) : null));
    if (!match) continue;
    const place = source === "inventory" ? invRowToPlace(row) : indexRowToPlace(row);
    if (storedHit && storedHit.item.address) place.formattedAddress = storedHit.item.address;
    place.exactMatch = match.exact;
    place.matchKind = match.kind;
    if (match.dish) place.verifiedDish = match.dish;
    // Distance is from the request's search center (or the explicit qualifier's
    // center), never a claim about which municipality the venue belongs to.
    // The client may render this as "X mi from search area" without guessing a
    // place city from coordinates.
    place.distanceMeters = Math.round(distanceMeters);
    // An explicit city ranks the places nearest THAT city ahead of places that
    // sit nearer another covered city (Tampa's pizza under "pizza st pete").
    // Those stay listed, labelled by distance; exact matches still lead.
    const cityTier = parsed.city && nearestCoveredCity(row.lat, row.lng) !== parsed.city ? 1 : 0;
    candidates.push({ place, matchRank: match.rank, distanceMeters, cityTier });
  }

  const ambiguity = sourceTruncated ? "source_truncated" : sourcePartial ? "source_partial" : candidates.length > 1 ? "multiple_candidates" : null;
  const places = rankOwnedCandidates(candidates);
  if (sourcePartial || sourceTruncated) for (const place of places) place.exactMatch = false;
  const freshness = { maxAgeDays: 30, cutoff: new Date(nowMs - DIRECT_SEARCH_MAX_AGE_MS).toISOString() };
  if (!places.length && bareCity) return placeQueryRequired();
  if (!places.length && sourcePartial) {
    return response("unavailable", original, { reason: "source_unavailable", coverage, freshness });
  }
  if (!places.length && sourceTruncated) {
    return response("unavailable", original, { reason: "source_truncated", coverage, freshness, ambiguity: "source_truncated" });
  }
  if (!places.length) return response("empty", original, { reason: "not_in_library", coverage, freshness });
  return {
    status: "ok", places, source: "owned-inventory", query: original, coverage, freshness,
    candidateCount: candidates.length,
    ...(ambiguity ? { ambiguity } : {}),
  };
}
