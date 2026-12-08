// lib/trendingVisitorLocation.js — where /trending-now ranks from.
//
// Kept small on purpose. A sitewide location helper is landing in another PR.
// Swap the calls in TrendingNowClient for that helper when it arrives. This
// file does not write a place's town: the result is only the visitor's area.
//
// Order, strongest first:
//   1. lat/lng on the link
//   2. the saved homepage center
//   3. the browser's current location
//   4. the Florida IP point from /api/geo
//   5. a labeled Tampa Bay default
import { COVERED_CITIES } from "./landingCities.js";
import { readStoredCenter } from "./intentLocationFallback.js";

const TAMPA = COVERED_CITIES.tampa;

export const TRENDING_DEFAULT_LOCATION = Object.freeze({
  lat: TAMPA.lat,
  lng: TAMPA.lng,
  city: "Tampa Bay",
  source: "default",
});

function finitePoint(lat, lng) {
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
  return { lat: la, lng: ln };
}

function cityLabel(value, fallback) {
  const city = String(value || "").split(",")[0].trim().slice(0, 40);
  return city || fallback;
}

/** Link params, or null. Does not read storage. */
export function locationFromLink(params) {
  if (!params || typeof params.get !== "function") return null;
  const point = finitePoint(params.get("lat"), params.get("lng"));
  if (!point) return null;
  return { ...point, city: cityLabel(params.get("city"), "your area"), source: "link" };
}

/** Saved wf_center through the shared reader, or null. */
export function locationFromStored(storage) {
  const saved = readStoredCenter(storage);
  if (!saved) return null;
  return { lat: saved.lat, lng: saved.lng, city: cityLabel(saved.loc, "your area"), source: "saved" };
}

export function trendingDefaultLocation() {
  return { lat: TRENDING_DEFAULT_LOCATION.lat, lng: TRENDING_DEFAULT_LOCATION.lng, city: "Tampa Bay", source: "default" };
}

/**
 * Pick one area. `browser` is a {lat, lng} fix. `ip` is the fetchIpCenter
 * shape. Neither is copied onto a place. A missing browser or IP falls through.
 */
export function pickTrendingLocation({ link, saved, browser, ip } = {}) {
  if (link && link.source === "link" && finitePoint(link.lat, link.lng)) return link;
  if (saved && saved.source === "saved" && finitePoint(saved.lat, saved.lng)) return saved;
  const fix = finitePoint(browser && browser.lat, browser && browser.lng);
  if (fix) return { ...fix, city: "Near you", source: "browser" };
  const coarse = finitePoint(ip && ip.lat, ip && ip.lng);
  if (coarse) return { ...coarse, city: cityLabel(ip.loc, "Near you"), source: "ip" };
  return trendingDefaultLocation();
}
