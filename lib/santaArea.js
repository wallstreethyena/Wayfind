// Where Santa looks for a table (owner 2026-11-14). One answer, from the strongest signal the visitor gave:
//   1. a city typed in this message ("in St. Pete", "Orlando")            -> that city, always
//   2. the place the visitor selected (seed place with coordinates)        -> around that place
//   3. the stored, consented location (wf_center), when fresh (a city the visitor picked never goes stale) and it
//      does not contradict the page city
//   4. the city of the page they are on (or the trip/context city)         -> that city
//   5. nothing reliable                                                     -> ask for the city; never "nearby"
// The server enforces the same constraint (lib/reserveFind.js: no area -> needsArea, radius filter on coordinates),
// so a missing or wrong label can never turn into a whole-state list.
import { parsePlannerCity } from "./plannerParse.js";
import { COVERED_CITIES } from "./landingCities.js";

export const AREA_STALE_MS = 7 * 24 * 60 * 60 * 1000; // an older stored location is not "where you are"
export const AREA_CONFLICT_MILES = 75; // same as nearestMetro's reach

const finite = (v) => typeof v === "number" && Number.isFinite(v);
const point = (lat, lng) => (finite(lat) && finite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null);

// A town the visitor picked by hand holds the chat this long. After that the phone's own location wins.
export const PICK_HOLD_MS = 12 * 60 * 60 * 1000;
export const DEVICE_FRESH_MS = 30 * 60 * 1000;
const TOWN_MILES = 20;
const townOf = (loc) => String(loc || "").replace(/,\s*[A-Z]{2}$/, "").trim().toLowerCase();

/** The covered town closest to a point ("Venice, FL"), or null when none is within reach. PURE. */
export function nearestTown(at, { exclude = null, maxMiles = TOWN_MILES } = {}) {
  let best = null, bestMi = maxMiles;
  for (const c of Object.values(COVERED_CITIES)) {
    if (exclude && townOf(c.name) === townOf(exclude)) continue;
    const mi = milesBetween(at, { lat: Number(c.lat), lng: Number(c.lng) });
    if (mi <= bestMi) { best = c; bestMi = mi; }
  }
  return best ? `${best.name}, ${best.state || "FL"}` : null;
}

/** The message is about where the visitor is right now, so the phone is asked fresh. PURE. */
const OWN_LOCATION_RX = /\b(?:my|the|your)?\s*(?:current|actual|real|exact)\s+location\b|\bmy\s+location\b|\bwhere\s+(?:am\s+i|i\s*(?:am|['’]?m))\b|\b(?:i\s*(?:am|['’]?m)|we\s*(?:are|['’]?re))\s+(?:not|no\s+longer|nowhere)\s+(?:in|near|at|around|by)\b|\b(?:wrong|different)\s+(?:location|city|town|place)\b|\bnear\s+me\b|\baround\s+me\b|\bwhere\s+i['’]?m\s+at\b/i;
export function asksOwnLocation(text) {
  return OWN_LOCATION_RX.test(String(text || ""));
}

/**
 * Where the visitor is, for the whole chat (owner 2026-12-23: driving near Venice, the chat still said Parrish, because
 * it only ever read the last saved town). PURE. In order: a town they picked by hand in the last 12 hours, the phone's
 * own location, then the saved spot. "I'm not in Parrish" or "near me" (`preferDevice`) puts the phone first, and a town
 * they ruled out is never used again in the chat.
 * @returns {{lat:number,lng:number,loc:string|null,ts:number,manual:boolean,from:"picked"|"phone"|"saved"}|null}
 */
export function visitorSpot({ stored = null, device = null, ruledOut = null, preferDevice = false, nowMs } = {}) {
  const savedPt = stored ? point(Number(stored.lat), Number(stored.lng)) : null;
  const saved = savedPt && !(ruledOut && townOf(stored.loc) === townOf(ruledOut))
    ? { ...savedPt, loc: typeof stored.loc === "string" && stored.loc.trim() ? stored.loc.trim() : null, ts: Number(stored.ts), manual: stored.manual === true } : null;
  const devPt = device ? point(Number(device.lat), Number(device.lng)) : null;
  const age = devPt ? nowMs - Number(device.at) : NaN;
  const phone = devPt && age >= -1000 && age <= DEVICE_FRESH_MS
    ? { ...devPt, loc: nearestTown(devPt, { exclude: ruledOut }), ts: nowMs, manual: false, from: "phone" } : null;
  const pickAge = saved ? nowMs - saved.ts : NaN;
  if (saved && saved.manual && saved.loc && !preferDevice && pickAge >= 0 && pickAge <= PICK_HOLD_MS) return { ...saved, from: "picked" };
  if (phone) return phone;
  return saved ? { ...saved, from: saved.manual ? "picked" : "saved" } : null;
}

export function milesBetween(a, b) {
  if (!a || !b) return Infinity;
  const r = (x) => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

function cityPoint(c) {
  if (!c) return null;
  const direct = point(Number(c.lat), Number(c.lng));
  if (direct) return direct;
  const known = c.slug && COVERED_CITIES[c.slug];
  return known ? point(Number(known.lat), Number(known.lng)) : null;
}

/**
 * @param {object} o
 * @param {string} [o.text]          the visitor's message
 * @param {{id?:string,name?:string,lat?:number,lng?:number}} [o.selectedPlace]
 * @param {{lat:number,lng:number,loc?:string,ts?:number}} [o.storedPoint]  wf_center as stored
 * @param {{slug?:string,name?:string,lat?:number,lng?:number}} [o.pageCity]  city of the page or trip
 * @param {number} o.nowMs
 * @returns {{lat:number,lng:number,label:string,source:string}|{source:"unknown",label:null,reason:string}}
 */
export function resolveSearchArea({ text = "", selectedPlace = null, storedPoint = null, pageCity = null, nowMs } = {}) {
  const typed = parsePlannerCity(text);
  const typedPt = cityPoint(typed);
  if (typed && typedPt) return { ...typedPt, label: typed.neighborhood || typed.name, source: "message_city" };

  const placePt = selectedPlace ? point(Number(selectedPlace.lat), Number(selectedPlace.lng)) : null;
  if (placePt) return { ...placePt, label: selectedPlace.name ? "near " + selectedPlace.name : "near this place", source: "selected_place" };

  const pagePt = cityPoint(pageCity);
  const stored = storedPoint ? point(Number(storedPoint.lat), Number(storedPoint.lng)) : null;
  const ts = storedPoint && finite(Number(storedPoint.ts)) ? Number(storedPoint.ts) : null;
  // A city the visitor PICKED on the site (manual, with its name) stays their city until they change it (owner
  // 2026-11-28: "It should know what the user location is"); only an automatic point goes stale after a week.
  const picked = Boolean(stored && storedPoint.manual === true && typeof storedPoint.loc === "string" && storedPoint.loc.trim() && ts !== null && finite(nowMs) && nowMs - ts >= 0);
  const fresh = stored && ts !== null && finite(nowMs) && nowMs - ts >= 0 && (picked || nowMs - ts <= AREA_STALE_MS);
  if (fresh && !(pagePt && milesBetween(stored, pagePt) > AREA_CONFLICT_MILES)) {
    const loc = typeof storedPoint.loc === "string" && storedPoint.loc.trim() ? storedPoint.loc.trim().slice(0, 60) : null;
    return { ...stored, label: loc || "near you", source: "stored_location" };
  }
  if (pagePt) return { ...pagePt, label: pageCity.name || "this city", source: "page_city" };
  return { source: "unknown", label: null, reason: stored ? (fresh ? "conflict" : "stale_location") : "no_location" };
}

const placeTown = (loc) => String(loc || "").split(",")[0].trim();

/** An answer that lands after the visitor picked another place says which town it is about. `about` is the town it used. */
export function lateAnswer(reply, { askedAt = null, now = null, about = null } = {}) {
  const town = placeTown(about || askedAt);
  if (typeof reply !== "string" || !askedAt || !now || askedAt === now || !town || reply.includes(town)) return reply;
  return `For ${town}: ${reply}`;
}

/** Said once when the chat is reopened after the location changed, so older answers are not read as being about the new one. */
export function movedNote({ last = null, now = null, told = null } = {}) {
  return last && now && (now !== last || told) && now !== told ? `You're set to ${placeTown(now)} now, so that's where I'll look next.` : null;
}
