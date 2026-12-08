// lib/visitorLocation.js — one order for where the visitor is.
//
// A shared link, a search result, or a first visit often has no ?lat/?lng and
// nothing in localStorage. Pages that stopped there rendered an empty list.
// Every location-based surface uses this order:
//   1. explicit link params (?lat/?lng, or ?city / ?near when we know that city)
//   2. the saved homepage center (wf_center, via readStoredCenter)
//   3. the browser's current location, only when the caller already has it
//      or asks; this module never prompts by itself
//   4. the coarse Florida IP location from /api/geo (Vercel x-vercel-ip-*)
//   5. a labeled Tampa Bay default
//
// The result is the visitor's ranking origin. It is never written onto a
// place's own town. Places keep the city on the place.
// analyticsArea() returns the area name only. Do not put these coordinates
// in analytics.
//
// /trending-now (app/components/TrendingNowClient.js) is left for the hours
// filter work. Wire it with useVisitorLocation() and read lat, lng, and
// visitorAreaLabel() from the result. The buzz fetch already runs once lat
// is finite, so the default fills a social link that has no pin.

import { COVERED_CITIES } from "./landingCities.js";
import { cityLabel, isNamedCity, nearestOwnedCityName, originForCity } from "./locationHonesty.js";
import { fetchIpCenter } from "./intentLocationFallback.js";

const TAMPA = COVERED_CITIES.tampa;

export const VISITOR_DEFAULT_NOTICE = "Showing Tampa Bay. This is the default area until a location is chosen.";

export const TAMPA_BAY_DEFAULT = Object.freeze({
  lat: TAMPA.lat,
  lng: TAMPA.lng,
  loc: "Tampa Bay",
  source: "default",
  approximate: true,
});

function num(value) {
  if (value == null) return NaN;
  const text = String(value).trim();
  if (!text) return NaN;
  return Number(text);
}

function readParam(search, key) {
  if (!search) return "";
  if (typeof search.get === "function") return search.get(key) || "";
  if (typeof search === "string") return new URLSearchParams(search.replace(/^\?/, "")).get(key) || "";
  if (Object.prototype.hasOwnProperty.call(search, key) && search[key] != null) return String(search[key]);
  return "";
}

function finitePoint(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    && !(lat === 0 && lng === 0);
}

/**
 * Explicit link params, or null. Coordinates win. A named ?city or ?near with
 * a known Florida origin is used when the link has no coordinates.
 */
export function linkPointFromSearch(search) {
  const lat = num(readParam(search, "lat"));
  const lng = num(readParam(search, "lng"));
  const named = String(readParam(search, "city") || readParam(search, "near") || "").trim().slice(0, 80);
  const loc = isNamedCity(named) ? named : "";
  if (finitePoint(lat, lng)) return { lat, lng, loc, source: "url" };
  if (loc) {
    const origin = originForCity(loc);
    if (origin && finitePoint(origin.lat, origin.lng)) {
      return { lat: origin.lat, lng: origin.lng, loc, source: "url" };
    }
  }
  return null;
}

function adopt(point, source) {
  if (!point || typeof point !== "object") return null;
  const lat = num(point.lat);
  const lng = num(point.lng);
  if (!finitePoint(lat, lng)) return null;
  const raw = typeof point.loc === "string" ? point.loc : (typeof point.name === "string" ? point.name : "");
  return {
    lat,
    lng,
    loc: isNamedCity(raw) ? raw.trim() : "",
    source,
    approximate: source === "ip" || source === "default",
  };
}

/**
 * The first usable rung. Always returns a point. The last rung is the labeled
 * Tampa Bay default, never a blank.
 */
export function resolveVisitorLocation({ link = null, stored = null, device = null, ip = null } = {}) {
  return adopt(link, "url")
    || adopt(stored, "stored")
    || adopt(device, "device")
    || adopt(ip, "ip")
    || TAMPA_BAY_DEFAULT;
}

/**
 * Same order, and the IP rung is loaded only when the earlier rungs are empty.
 * fetchImpl is for tests. The browser hook passes a device point it already has.
 */
export async function resolveVisitorLocationAsync({ link = null, stored = null, device = null, ip = null, fetchImpl, signal } = {}) {
  const early = resolveVisitorLocation({ link, stored, device });
  if (early.source !== "default") return early;
  const found = ip || await fetchIpCenter({ fetchImpl, signal });
  return resolveVisitorLocation({ ip: found });
}

/** Area name for headings. The default stays "Tampa Bay", not a guessed town. */
export function visitorAreaLabel(point) {
  if (!point || point.source === "default") return "Tampa Bay";
  if (isNamedCity(point.loc)) return cityLabel(point.loc);
  return nearestOwnedCityName(Number(point.lat), Number(point.lng)) || "";
}

/** Analytics payload. Area name only, never coordinates. */
export function analyticsArea(point) {
  return { area: visitorAreaLabel(point) || "Tampa Bay" };
}

/**
 * Browser position. ask "granted" uses a fix only when permission is already
 * granted, so a page never prompts and never waits on a dialog. ask "prompt"
 * may ask, and it gives up on timeout so the caller can keep the default.
 * ask false resolves null. geolocation and permissions are injected for tests.
 */
export function requestDevicePoint({ geolocation, permissions, ask = "granted", timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    if (!ask || !geolocation || typeof geolocation.getCurrentPosition !== "function") {
      done(null);
      return;
    }
    const fix = () => {
      try {
        geolocation.getCurrentPosition(
          (position) => {
            const lat = num(position && position.coords && position.coords.latitude);
            const lng = num(position && position.coords && position.coords.longitude);
            done(finitePoint(lat, lng) ? { lat, lng, loc: "" } : null);
          },
          () => done(null),
          { enableHighAccuracy: false, timeout: Math.max(500, timeoutMs - 250), maximumAge: 300000 },
        );
      } catch (error) {
        done(null);
      }
    };
    if (ask === "prompt") {
      fix();
      return;
    }
    if (!permissions || typeof permissions.query !== "function") {
      done(null);
      return;
    }
    try {
      Promise.resolve(permissions.query({ name: "geolocation" })).then((status) => {
        if (status && status.state === "granted") fix();
        else done(null);
      }).catch(() => done(null));
    } catch (error) {
      done(null);
    }
  });
}
