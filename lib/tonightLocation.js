// lib/tonightLocation.js — single source of truth for /tonight location
// resolution, Florida coverage validation, honest notices, city switching,
// and coordinate-free share URLs.
//
// Resolution priority (strict):
//   1. Explicit known Florida destination city (?city= or city picker) —
//      ALWAYS wins over mismatched URL coordinates, conflicting saved
//      localStorage (wf_center), device location, and IP geolocation.
//   2. Explicit valid Florida URL coordinates (?lat=&lng= without ?city=) —
//      ranks from those coordinates and only names a city within
//      OWNED_CITY_LABEL_MI (30 mi).
//   3. Fresh, coherent, in-coverage saved Florida location (wf_center with
//      finite positive ts < STORED_PIN_TTL_MS), then already-granted or
//      deliberate opt-in Florida device location (never auto-prompting).
//   4. NO automatic /api/geo IP lookup on cold bare /tonight and NO guessed
//      Tampa Bay or Sarasota fallback. Unresolved, denied, stale,
//      unknown-city, and out-of-coverage visits stay unresolved and render
//      the Florida city chooser immediately.

import { COVERED_CITIES, normalizeCityText, cityNameForms } from "./landingCities.js";
import { COVERAGE_MI, nearestCoveredCity, railDistanceMi } from "./railCoverage.js";
import {
  OWNED_CITY_LABEL_MI,
  PAIRING_MAX_MI,
  STORED_PIN_TTL_MS,
  centerAgreesWithLabel,
  cityLabel,
  isNamedCity,
  sameCity,
  storedPinFresh,
} from "./locationHonesty.js";
import { canonicalShareUrl } from "./site.js";

export const FLORIDA_BOUNDS = Object.freeze({
  minLat: 24.3,
  maxLat: 31.1,
  minLng: -87.7,
  maxLng: -79.7,
});

export const FLORIDA_COVERED_CITIES = Object.freeze(
  Object.fromEntries(
    Object.entries(COVERED_CITIES)
      .filter(([, city]) => city && city.state === "FL")
      .map(([slug, city]) => [slug, Object.freeze({ slug, ...city })]),
  ),
);

const FLORIDA_CITY_LOOKUP = (() => {
  const map = new Map();
  for (const [slug, city] of Object.entries(FLORIDA_COVERED_CITIES)) {
    map.set(slug, city);
    map.set(normalizeCityText(slug.replace(/-/g, " ")), city);
    for (const form of cityNameForms(slug)) {
      if (form) map.set(form, city);
    }
  }
  return map;
})();

const FL_ZIP_RX = /^3[234]\d{3}(?:-\d{4})?$/;
const FL_STATE_ZIP_RX = /^(?:fl|florida)\s+3[234]\d{3}(?:-\d{4})?$/i;
const ALLOWED_FL_QUALIFIERS = new Set([
  "fl", "florida", "us", "usa", "united states", "united states of america",
]);

function hasExplicitNonFloridaQualifier(raw) {
  const parts = String(raw || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return false;
  for (let i = 1; i < parts.length; i += 1) {
    const segment = parts[i].trim();
    const lower = segment.toLowerCase().replace(/\s+/g, " ");
    if (ALLOWED_FL_QUALIFIERS.has(lower)) continue;
    if (FL_ZIP_RX.test(segment) || FL_STATE_ZIP_RX.test(segment)) continue;
    return true;
  }
  return false;
}

function parseCoord(value) {
  if (value === null || value === undefined) return NaN;
  if (typeof value === "string" && !value.trim()) return NaN;
  return Number(value);
}

function hasRawCoord(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return typeof value === "number" && Number.isFinite(value);
}

export function isFiniteCoordPair(lat, lng) {
  const la = parseCoord(lat);
  const ln = parseCoord(lng);
  return Number.isFinite(la) && Number.isFinite(ln)
    && Math.abs(la) <= 90 && Math.abs(ln) <= 180
    && !(la === 0 && ln === 0);
}

export function isInFloridaCoverage(lat, lng) {
  if (!isFiniteCoordPair(lat, lng)) return false;
  const la = parseCoord(lat);
  const ln = parseCoord(lng);
  if (la < FLORIDA_BOUNDS.minLat || la > FLORIDA_BOUNDS.maxLat || ln < FLORIDA_BOUNDS.minLng || ln > FLORIDA_BOUNDS.maxLng) {
    return false;
  }
  return nearestCoveredCity(FLORIDA_COVERED_CITIES, la, ln, COVERAGE_MI) !== null;
}

/** Match an explicit city string/slug against owned Florida markets only. */
export function resolveFloridaCity(rawCity) {
  const text = String(rawCity || "").trim().slice(0, 80);
  if (!text) return null;
  if (hasExplicitNonFloridaQualifier(text)) return null;
  const head = text.split(",")[0].trim();
  if (!head || !isNamedCity(head)) return null;
  const normalized = normalizeCityText(head);
  const slugForm = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const hyphenSpaced = normalizeCityText(head.replace(/-/g, " "));
  return FLORIDA_CITY_LOOKUP.get(normalized)
    || FLORIDA_CITY_LOOKUP.get(slugForm)
    || FLORIDA_CITY_LOOKUP.get(hyphenSpaced)
    || null;
}

/**
 * Pairing law across ALL 45 FLORIDA_COVERED_CITIES (both LANDING_CITIES and
 * all 31 MARKET_CITIES, not only locationHonesty's 14-city CITY_ORIGINS).
 */
function floridaCoordsAgreeWithLabel(lat, lng, rawLoc) {
  const text = String(rawLoc || "").trim();
  if (!text) return true;
  if (hasExplicitNonFloridaQualifier(text)) return false;
  if (!centerAgreesWithLabel({ lat, lng }, text, PAIRING_MAX_MI)) return false;
  const known = resolveFloridaCity(text);
  if (known) {
    return railDistanceMi(lat, lng, known.lat, known.lng) <= PAIRING_MAX_MI;
  }
  return true;
}

/** Nearest covered Florida city within OWNED_CITY_LABEL_MI (30 mi), or null. */
export function honestFloridaCityForCoords(lat, lng) {
  if (!isInFloridaCoverage(lat, lng)) return null;
  const la = parseCoord(lat);
  const ln = parseCoord(lng);
  let best = null;
  let bestMi = Infinity;
  for (const city of Object.values(FLORIDA_COVERED_CITIES)) {
    const mi = railDistanceMi(la, ln, city.lat, city.lng);
    if (mi < bestMi) {
      bestMi = mi;
      best = city;
    }
  }
  return best && bestMi <= OWNED_CITY_LABEL_MI ? best : null;
}

/** Validate a stored wf_center record for /tonight (Florida + fresh + coherent). */
export function validateStoredTonightLocation(stored, now = Date.now()) {
  if (!stored || typeof stored !== "object") return { ok: false, reason: "missing" };
  if (!isFiniteCoordPair(stored.lat, stored.lng)) return { ok: false, reason: "invalid-coords" };
  const lat = parseCoord(stored.lat);
  const lng = parseCoord(stored.lng);
  if (!isInFloridaCoverage(lat, lng)) return { ok: false, reason: "out-of-coverage" };
  if (!storedPinFresh({ lat, lng, ts: stored.ts }, now, STORED_PIN_TTL_MS)) {
    return { ok: false, reason: "stale" };
  }
  const rawLoc = typeof stored.loc === "string" ? stored.loc.trim() : "";
  if (rawLoc && !floridaCoordsAgreeWithLabel(lat, lng, rawLoc)) {
    return { ok: false, reason: "inconsistent" };
  }
  const known = rawLoc ? resolveFloridaCity(rawLoc) : null;
  const nearest = honestFloridaCityForCoords(lat, lng);
  let city = "";
  let citySlug = null;
  if (known) {
    city = known.name;
    citySlug = known.slug;
  } else if (rawLoc && isNamedCity(rawLoc)) {
    city = cityLabel(rawLoc);
    citySlug = nearest ? nearest.slug : null;
  } else if (nearest) {
    city = nearest.name;
    citySlug = nearest.slug;
  }
  return { ok: true, lat, lng, city, citySlug };
}

function readyResult({ source, city, citySlug, lat, lng }) {
  return Object.freeze({
    ready: true,
    status: "ready",
    source,
    city: city || "",
    citySlug: citySlug || null,
    lat,
    lng,
    headingCity: city || "Florida",
    needsAsyncLookup: false,
    noticeKind: null,
  });
}

function unresolvedResult({ status, source, needsAsyncLookup, noticeKind }) {
  return Object.freeze({
    ready: false,
    status,
    source,
    city: "",
    citySlug: null,
    lat: NaN,
    lng: NaN,
    headingCity: "Florida",
    needsAsyncLookup,
    noticeKind,
  });
}

/**
 * Resolve one consistent location for /tonight.
 * Explicit known Florida city ALWAYS wins over mismatched URL coords,
 * conflicting saved localStorage, device fixes, and IP geolocation.
 */
export function resolveTonightLocation({
  urlCity = "",
  urlLat = NaN,
  urlLng = NaN,
  stored = null,
  device = null,
  ip = null,
  now = Date.now(),
} = {}) {
  const rawUrlCity = String(urlCity || "").trim().slice(0, 80);
  const storedCheck = validateStoredTonightLocation(stored, now);

  // 1. Explicit URL city (highest priority)
  if (rawUrlCity) {
    const known = resolveFloridaCity(rawUrlCity);
    if (known) {
      return readyResult({
        source: "url-city",
        city: known.name,
        citySlug: known.slug,
        lat: known.lat,
        lng: known.lng,
      });
    }
    // Real Florida town handed off from homepage (e.g. Riverview) validated by fresh same-city storage.
    if (storedCheck.ok && storedCheck.city && !hasExplicitNonFloridaQualifier(rawUrlCity) && sameCity(storedCheck.city, rawUrlCity)) {
      return readyResult({
        source: "url-city",
        city: storedCheck.city,
        citySlug: storedCheck.citySlug,
        lat: storedCheck.lat,
        lng: storedCheck.lng,
      });
    }
    return unresolvedResult({
      status: "unknown-city",
      source: "unknown-city",
      needsAsyncLookup: false,
      noticeKind: "unknown-city",
    });
  }

  // 2. Explicit URL coordinates without ?city=
  if (hasRawCoord(urlLat) || hasRawCoord(urlLng)) {
    if (isInFloridaCoverage(urlLat, urlLng)) {
      const lat = parseCoord(urlLat);
      const lng = parseCoord(urlLng);
      const nearest = honestFloridaCityForCoords(lat, lng);
      return readyResult({
        source: "url-coords",
        city: nearest ? nearest.name : "",
        citySlug: nearest ? nearest.slug : null,
        lat,
        lng,
      });
    }
    return unresolvedResult({
      status: "out-of-coverage",
      source: "out-of-coverage",
      needsAsyncLookup: false,
      noticeKind: "out-of-coverage",
    });
  }

  // 3a. Fresh, coherent, in-coverage saved Florida center
  if (storedCheck.ok) {
    return readyResult({
      source: "stored",
      city: storedCheck.city,
      citySlug: storedCheck.citySlug,
      lat: storedCheck.lat,
      lng: storedCheck.lng,
    });
  }

  // 3b. Granted or opt-in device fix
  if (device && typeof device === "object" && (hasRawCoord(device.lat) || hasRawCoord(device.lng))) {
    if (isInFloridaCoverage(device.lat, device.lng)) {
      const lat = parseCoord(device.lat);
      const lng = parseCoord(device.lng);
      const nearest = honestFloridaCityForCoords(lat, lng);
      return readyResult({
        source: "device",
        city: nearest ? nearest.name : "",
        citySlug: nearest ? nearest.slug : null,
        lat,
        lng,
      });
    }
    return unresolvedResult({
      status: "out-of-coverage",
      source: "out-of-coverage",
      needsAsyncLookup: false,
      noticeKind: "out-of-coverage",
    });
  }

  // 3c. Coarse Florida IP from /api/geo
  if (ip && typeof ip === "object" && isInFloridaCoverage(ip.lat, ip.lng)) {
    const lat = parseCoord(ip.lat);
    const lng = parseCoord(ip.lng);
    const rawIpLoc = typeof ip.loc === "string" ? ip.loc.trim() : "";
    const known = rawIpLoc ? resolveFloridaCity(rawIpLoc) : null;
    const nearest = honestFloridaCityForCoords(lat, lng);
    let city = "";
    let citySlug = null;
    if (known && floridaCoordsAgreeWithLabel(lat, lng, known.name)) {
      city = known.name;
      citySlug = known.slug;
    } else if (!known && rawIpLoc && isNamedCity(rawIpLoc) && floridaCoordsAgreeWithLabel(lat, lng, rawIpLoc)) {
      city = cityLabel(rawIpLoc);
      citySlug = nearest ? nearest.slug : null;
    } else if (nearest) {
      city = nearest.name;
      citySlug = nearest.slug;
    }
    return readyResult({
      source: "ip",
      city,
      citySlug,
      lat,
      lng,
    });
  }

  // 4. Unresolved — NO guessed Tampa Bay or Sarasota fallback.
  const noticeKind = storedCheck.reason === "out-of-coverage"
    ? "out-of-coverage"
    : storedCheck.reason === "stale"
      ? "stale-location"
      : null;

  return unresolvedResult({
    status: "needs-location",
    source: "none",
    needsAsyncLookup: true,
    noticeKind,
  });
}

export function sameTonightLocation(a, b) {
  if (!a || !b) return false;
  const sameLat = (Number.isNaN(a.lat) && Number.isNaN(b.lat)) || a.lat === b.lat;
  const sameLng = (Number.isNaN(a.lng) && Number.isNaN(b.lng)) || a.lng === b.lng;
  return a.ready === b.ready
    && a.status === b.status
    && a.source === b.source
    && a.city === b.city
    && a.citySlug === b.citySlug
    && a.noticeKind === b.noticeKind
    && sameLat
    && sameLng;
}

/**
 * Whether an active device-location override still applies for the current URL
 * params (e.g., after replaceState("/tonight?city=Tampa") keeps the browser URL
 * coordinate-free while retaining fresh deliberate GPS coordinates).
 *
 * Explicit URL coordinates or switching/navigating to a different or unknown
 * city invalidates the override immediately.
 */
export function deviceOverrideMatchesUrl(override, { urlCity = "", urlLat = null, urlLng = null } = {}) {
  if (!override || typeof override !== "object") return false;
  if (hasRawCoord(urlLat) || hasRawCoord(urlLng)) return false;
  const rawCity = String(urlCity || "").trim().slice(0, 80);
  if (!rawCity) return true;
  if (!override.ready || override.source !== "device" || !override.citySlug) return false;
  const known = resolveFloridaCity(rawCity);
  return Boolean(known && known.slug === override.citySlug);
}

/** Honest visible status copy distinguishing opted-in GPS from city-center picks. */
export function tonightLocationSourceCopy(loc) {
  if (!loc || !loc.ready) return "";
  if (loc.source === "device") {
    return loc.city
      ? `Using your current location near ${loc.city}`
      : "Using your current Florida location";
  }
  if (loc.source === "url-coords") {
    return loc.city
      ? `Showing picks around your chosen pin near ${loc.city}`
      : "Showing picks around your chosen Florida pin";
  }
  if (loc.source === "stored") {
    return loc.city
      ? `Using your saved ${loc.city} area`
      : "Using your saved Florida area";
  }
  if (loc.source === "ip") {
    return loc.city
      ? `Showing approximate picks around ${loc.city}`
      : "Showing approximate Florida picks";
  }
  return loc.city
    ? `Showing picks around ${loc.city} city center`
    : "Showing picks across Florida";
}

export function tonightLocationNotice(kind) {
  if (kind === "unknown-city") {
    return "We couldn’t match that city in Florida. Pick a Florida city below to see tonight’s picks.";
  }
  if (kind === "out-of-coverage") {
    return "Wayfind’s Night Out picks cover Florida cities. Pick a Florida city below to explore tonight’s spots.";
  }
  if (kind === "stale-location") {
    return "Your last saved location expired, so we didn’t assume you’re still there. Pick a Florida city below or tap Use my location.";
  }
  if (kind === "gps-denied") {
    return "Location is off on this device. Pick a Florida city above instead.";
  }
  if (kind === "gps-outside") {
    return "Your current location is outside our Florida Night Out coverage. Pick a Florida city above instead.";
  }
  return "";
}

/** Clean city-switch href for /tonight: sets city, strips stale lat/lng, keeps non-location params. */
export function buildTonightCityHref(currentSearch, city) {
  const params = new URLSearchParams(String(currentSearch || "").replace(/^\?/, ""));
  params.delete("lat");
  params.delete("lng");
  if (city && city.name) params.set("city", city.name);
  else params.delete("city");
  const qs = params.toString();
  return qs ? `/tonight?${qs}` : "/tonight";
}

/** Share URL for /tonight: canonical origin, never leaks conflicting or precise GPS coordinates. */
export function buildTonightShareUrl(currentHref, loc) {
  const canonical = canonicalShareUrl(currentHref || "/tonight");
  try {
    const u = new URL(canonical);
    u.pathname = "/tonight";
    u.searchParams.delete("lat");
    u.searchParams.delete("lng");
    const known = loc && loc.city ? resolveFloridaCity(loc.city) : null;
    if (known) u.searchParams.set("city", known.name);
    else u.searchParams.delete("city");
    return u.toString();
  } catch {
    return canonical;
  }
}

export function tonightPageTitle(rawCity) {
  const known = resolveFloridaCity(rawCity);
  return "Perfect for tonight" + (known ? " in " + known.name : "") + " | Wayfind";
}

export function tonightPageDescription(rawCity) {
  const known = resolveFloridaCity(rawCity);
  return known
    ? `Tonight’s highest-scoring spots around ${known.name}, ranked by the Wayfind Score.`
    : "Tonight’s highest-scoring spots across Florida cities, ranked by the Wayfind Score.";
}
