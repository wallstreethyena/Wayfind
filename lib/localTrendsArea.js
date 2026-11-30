// lib/localTrendsArea.js — which Florida area a visitor is asking about.
//
// The homepage already keeps two locations (app/home.js PageInner):
//   current  — device GPS, then the map center, saved as wf_center
//   searched — a city the visitor picked (manualRef) or a guide near= label
// lib/searchDeepLink.js reads near= from /?q= links. lib/searchShareUrl.js
// documents that near= is a city label, never the sender's coordinates.
// lib/landingCities.js COVERED_CITIES is the city and market slug table.
// lib/railCoverage.js nearestCoveredCity snaps a point to that table.
//
// Trends are keyed by that slug only. This file never accepts a user id, an
// email, a phone number, or a coordinate as part of the key. A coordinate is
// used only to choose the slug, then dropped. Client-safe: no server imports.

import { COVERED_CITIES, cityNameForms, normalizeCityText } from "./landingCities.js";
import { COVERAGE_MI, nearestCoveredCity } from "./railCoverage.js";

export const LOCAL_TRENDS_DEBOUNCE_MS = 700;
export const LOCAL_TRENDS_TTL_MS = 8 * 60 * 60 * 1000;
export const LOCAL_TRENDS_SKU = "openai_local_trends";
export const LOCAL_TRENDS_DEFAULT_CAP = 1500;

const FLORIDA_CITIES = Object.freeze(Object.fromEntries(
  Object.entries(COVERED_CITIES).filter(([, city]) => city && city.state === "FL"),
));

/** A covered Florida city or market slug, or null. Hawaii and anything else are refused. */
export function floridaAreaSlug(raw) {
  const slug = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,48}$/.test(slug)) return null;
  const city = FLORIDA_CITIES[slug];
  return city ? slug : null;
}

/** Exact city, market, or alias ("st pete", "Orlando, FL"). Prefixes do not match, so typing does not resolve. */
export function areaSlugFromLabel(label) {
  const text = normalizeCityText(String(label || "").split(",")[0]);
  if (!text) return null;
  let best = null;
  for (const slug of Object.keys(FLORIDA_CITIES)) {
    const forms = cityNameForms(slug);
    const hit = forms.some((name) => name === text || `${name} fl` === text || `${name} florida` === text);
    if (!hit) continue;
    const len = forms[0] ? forms[0].length : 0;
    if (!best || len > best.len) best = { slug, len };
  }
  return best ? best.slug : null;
}

function finitePoint(point) {
  if (!point || typeof point !== "object") return null;
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

/** Nearest covered Florida city to a point, or null when nothing is close. The point is not returned. */
export function areaSlugFromPoint(lat, lng) {
  const slug = nearestCoveredCity(FLORIDA_CITIES, lat, lng, COVERAGE_MI);
  return floridaAreaSlug(slug);
}

/**
 * The area whose cached trends should show.
 * manual (the location picker) or searched:true uses the city label / near=.
 * Otherwise the device point, then the map center, then a current city label.
 * A searched label that is not a Florida city does not fall through to the pin:
 * the pin may be a different city, and a trend must not be credited to it.
 */
export function areaFromLocationState(state = {}) {
  const searched = state.manual === true || state.searched === true;
  if (searched) {
    const slug = areaSlugFromLabel(state.locName || "") || areaSlugFromLabel(state.near || "");
    return { area: slug, source: slug ? "searched" : null };
  }
  const point = finitePoint(state.deviceLoc) || finitePoint(state.center);
  if (point) {
    const slug = areaSlugFromPoint(point.lat, point.lng);
    if (slug) return { area: slug, source: "current" };
  }
  const slug = areaSlugFromLabel(state.locName || "");
  return { area: slug, source: slug ? "current" : null };
}

/**
 * Cache key for one area. Only the slug is read. An object (user id, email,
 * phone, coordinates) cannot become a key.
 */
export function localTrendsCacheKey(area) {
  const slug = floridaAreaSlug(typeof area === "string" ? area : "");
  return slug ? `local-trends:v1:${slug}` : null;
}

/**
 * One location observation. Fires the previous area when its debounce elapsed,
 * then arms the new area. Same area does not re-arm. No area clears the timer.
 */
export function stepTrendFetch(state, location, now, debounceMs = LOCAL_TRENDS_DEBOUNCE_MS) {
  const prev = state || { settled: null, pending: null, due: null };
  let settled = prev.settled;
  let pending = prev.pending;
  let due = prev.due;
  let fire = null;
  if (due != null && now >= due && pending && pending !== settled) {
    fire = pending;
    settled = pending;
    due = null;
  }
  const signedIn = !!(location && location.signedIn);
  const area = signedIn ? areaFromLocationState(location || {}).area : null;
  if (!area) return { settled: null, pending: null, due: null, area: null, fire };
  if (area !== settled && area !== pending) {
    pending = area;
    due = now + debounceMs;
  }
  return { settled, pending, due, area, fire };
}

/** Fire a pending area whose debounce has elapsed, without reading a new location. */
export function flushTrendFetch(state, now) {
  if (!state || state.due == null || now < state.due || !state.pending || state.pending === state.settled) {
    return { ...(state || { settled: null, pending: null, due: null, area: null }), fire: null };
  }
  return { settled: state.pending, pending: state.pending, due: null, area: state.pending, fire: state.pending };
}

/** Areas that would be fetched for a timed series of location states. */
export function replayTrendFetches(events, debounceMs = LOCAL_TRENDS_DEBOUNCE_MS) {
  let state = { settled: null, pending: null, due: null };
  const fires = [];
  const sorted = [...(events || [])].sort((a, b) => a.t - b.t);
  for (const ev of sorted) {
    state = stepTrendFetch(state, ev, ev.t, debounceMs);
    if (state.fire) fires.push(state.fire);
  }
  if (state.due != null) {
    const flushed = flushTrendFetch(state, state.due);
    if (flushed.fire) fires.push(flushed.fire);
  }
  return fires;
}
