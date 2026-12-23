// lib/placeStay.js — "Where to stay near <place>" on Florida place pages.
//
// 2026-12-22 (owner, on the hotel and Vrbo picks: "Can we do that in more
// places?"). Someone reading about a beach, park, museum or attraction is
// often planning a trip there, so the page offers hotels around the spot
// (Stay22 area link) and, where a verified Vrbo market covers it, whole homes,
// through lib/stayNearby.stayOptions like every other stay box. No box for a
// place that is itself a hotel, a restaurant or bar (a meal is not a trip),
// a closed place, a place outside Florida, or one with no map point.
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import { isFoodPlace, isNightlifePlace, isStayPlace } from "./chipIdentity.js";
import { isTrueLodging } from "./lodging.js";

export const PLACE_STAY_SURFACE = "place_page_stay";
export const PLACE_STAY_HOMES_SURFACE = homesSurfaceFor(PLACE_STAY_SURFACE);

const FLORIDA_ADDRESS = /,\s*(?:FL|Florida)\b/;
const OTHER_STATE_ADDRESS = /,\s*(?!FL\b)[A-Z]{2}\s+\d{5}\b/;

// Many place pages carry no street address (an inventory row with only a
// point, 2026-12-22: Lummus Park), so a point inside Florida's outline box
// counts too. An address that names another state still rules a place out.
function inFlorida(p, lat, lng) {
  const address = String(p.address || "");
  if (FLORIDA_ADDRESS.test(address)) return true;
  if (OTHER_STATE_ADDRESS.test(address)) return false;
  return lat >= 24.3 && lat <= 31.1 && lng >= -87.7 && lng <= -79.8;
}

/**
 * @param {object} p place (lib/placeData.loadPlace shape)
 * @param {{ id?: string, city?: string | null }} [opts]
 * @returns {{ hotels: { href: string }, homes: { href: string, market: string } | null } | null}
 */
export function placeStayOptions(p, { id = "", city = null } = {}) {
  if (!p || typeof p !== "object") return null;
  const lat = Number(p.lat), lng = Number(p.lng);
  if (p.lat == null || p.lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (/^CLOSED/.test(String(p.businessStatus || ""))) return null;
  if (!inFlorida(p, lat, lng)) return null;
  if (isTrueLodging(p) || isStayPlace(p)) return null;
  if (isFoodPlace(p) || isNightlifePlace(p)) return null;
  const content = String(id || "").replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 120);
  return stayOptions({
    surface: PLACE_STAY_SURFACE,
    homesSurface: PLACE_STAY_HOMES_SURFACE,
    content,
    lat,
    lng,
    address: String(p.address || ""),
    near: String(p.name || ""),
    city: city || "",
  });
}
