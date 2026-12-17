// lib/startAreaHandoff.js — which "Where are you headed?" answers on the visitor
// homepage (app/start, app/preview/insider-tips) leave the Florida tips and
// open the full app already switched to that area. PURE (no React, no DOM).
//
// Owner 2026-12-16 (voice): searching an area on the homepage used to switch
// the homepage to that area's place cards, "but Greenville is not working,
// even though I wanted to unlock that." The tips box only knows Florida
// metros, so Greenville fell back to statewide Florida tips. The app already
// has Greenville's own posters and cards (app/home.js, isGreenvilleCenter), so
// the box hands the reader there instead of answering with Florida.
//
// The handoff is the same thing the app's own city switch persists: a manual
// wf_center pin with a fresh timestamp and a label that agrees with it
// (lib/locationHonesty centerAgreesWithLabel), plus the app-choice cookie so
// "/" serves the app (lib/homeRouting.js). Nothing here calls a provider.
import { GREENVILLE_CENTER, isGreenvilleArea } from "./greenvilleEntry.js";
import { HOME_APP_COOKIE, HOME_APP_COOKIE_MAX_AGE } from "./homeRouting.js";

export const START_AREA_HANDOFF_HREF = "/";

/**
 * @param {string} query what the visitor typed in the homepage box
 * @param {number} [now] clock for the pin's timestamp
 * @returns {null | { area: string, href: string, center: { lat: number, lng: number, loc: string, manual: true, ts: number }, cookie: string }}
 */
export function startAreaHandoff(query, now = Date.now()) {
  const text = String(query || "").trim().slice(0, 80);
  if (!text || !isGreenvilleArea(text)) return null;
  return {
    area: "Greenville, SC",
    href: START_AREA_HANDOFF_HREF,
    center: { lat: GREENVILLE_CENTER.lat, lng: GREENVILLE_CENTER.lng, loc: "Greenville, SC", manual: true, ts: now },
    cookie: HOME_APP_COOKIE + "=1; path=/; max-age=" + HOME_APP_COOKIE_MAX_AGE + "; samesite=lax",
  };
}
