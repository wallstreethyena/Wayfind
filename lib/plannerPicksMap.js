// lib/plannerPicksMap.js: the pure rules behind the chat's map of picks and its vibe buttons (owner 2026-12-09:
// two ideas taken from a competitor app, pattern only). No network, no DOM. The components only draw what this decides.
//
//   Map    one pin per pick with verified coordinates, numbered by the pick's place in the answer, drawn only when
//          at least two picks can be pinned. A distance shows ONLY when the visitor's location is already stored
//          and still fresh; it is a straight line in miles, never drive minutes (Wayfind has no routing data).
//   Vibes  a short fixed list of tap to ask buttons. Each one sends a sentence the planner already answers (checked
//          against the planner's own readers in scripts/test-planner-picks-map.mjs), through the normal send path.
import { AREA_STALE_MS, milesBetween } from "./santaArea.js";
import { isGooglePlaceId } from "./placePhoto.js";

export const MIN_PINS = 2;

const validCoord = (lat, lng) =>
  typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)
  && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

// The same photo rule the pick card uses: the photo the answer carried, else only a photo Wayfind already holds
// (nospend), never a purchase. None means a numbered pin.
export function pinPhotoSrc(p) {
  if (p && typeof p.photo === "string" && p.photo.trim()) return p.photo.trim();
  const id = p && typeof p.id === "string" ? p.id : "";
  return isGooglePlaceId(id) ? "/api/photo?place=" + encodeURIComponent(id) + "&nospend=1" : null;
}

/**
 * The pins for one answer. `n` is the pick's position among the drawn pick cards (the cards that have an id and a
 * name, in order), so a pick without coordinates still keeps its number and the pins match the card order.
 * Returns [] unless at least MIN_PINS picks have coordinates: no map, no empty box.
 */
export function pinnablePicks(picks) {
  const list = Array.isArray(picks) ? picks.filter((p) => p && p.id && p.name) : [];
  const pins = [];
  list.forEach((p, i) => {
    if (!validCoord(p.lat, p.lng)) return;
    // Same door as the card: its page link, else its own outbound link (ticket picks), else not tappable.
    const page = typeof p.href === "string" && p.href ? p.href : null;
    const out = !page && p.cta && typeof p.cta.href === "string" && p.cta.href ? p.cta : null;
    pins.push({
      n: i + 1, id: String(p.id), name: String(p.name), lat: p.lat, lng: p.lng,
      href: page || (out ? out.href : null),
      external: Boolean(out), rel: out ? (out.rel || "noopener noreferrer") : null,
      photo: pinPhotoSrc(p),
    });
  });
  return pins.length >= MIN_PINS ? pins : [];
}

/**
 * The visitor's point, only when the sheet already holds one: a stored location (wf_center) that is not a city they
 * picked by hand (that is a city, not where they are) and is no older than the app's own freshness window.
 */
export function visitorPoint(stored, nowMs) {
  if (!stored || stored.manual === true) return null;
  if (!validCoord(stored.lat, stored.lng)) return null;
  const ts = Number(stored.ts);
  if (!Number.isFinite(ts) || !Number.isFinite(nowMs) || nowMs - ts < 0 || nowMs - ts > AREA_STALE_MS) return null;
  return { lat: stored.lat, lng: stored.lng };
}

/** "4.2 mi" for a straight line from the visitor to the pin; null when no visitor point is known. */
export function distanceLabel(visitor, pin) {
  if (!visitor || !pin || !validCoord(visitor.lat, visitor.lng) || !validCoord(pin.lat, pin.lng)) return null;
  const mi = milesBetween(visitor, pin);
  if (!Number.isFinite(mi)) return null;
  if (mi < 0.05) return "<0.1 mi";
  return (mi >= 100 ? String(Math.round(mi)) : (Math.round(mi * 10) / 10).toFixed(1)) + " mi";
}

/** Pins plus their labels, in one list the map and its text alternative both read. */
export function pinsWithDistance(picks, visitor) {
  return pinnablePicks(picks).map((pin) => ({ ...pin, distance: distanceLabel(visitor, pin) }));
}

/** The text a screen reader gets for a pin, also the hidden list's line. */
export function pinSpeech(pin) {
  return `${pin.n}. ${pin.name}${pin.distance ? ", " + pin.distance + " away" : ""}`;
}

// Vibe buttons. `label` is what the button says; `text` is the sentence it sends, written the way a visitor would
// type it so the planner's own readers treat it as a request for picks. Six, two rows of three on a 390px phone.
// Skipped on purpose: "Surprise me" (the planner cannot choose a surprise truthfully, it answers a plain "fun" ask).
// No prices, no dashes in either field.
export const PLANNER_VIBES = Object.freeze([
  Object.freeze({ id: "cozy", label: "Indoors", text: "Cozy indoor things to do" }),
  Object.freeze({ id: "date", label: "Date night", text: "Date night spots" }),
  Object.freeze({ id: "kids", label: "With kids", text: "Things to do with kids" }),
  Object.freeze({ id: "outdoors", label: "Outdoors", text: "Outdoor things to do" }),
  Object.freeze({ id: "rainy", label: "Rainy day", text: "Things to do on a rainy day" }),
  Object.freeze({ id: "music", label: "Live music", text: "Live music spots" }),
]);

/** Vibes show until the visitor has sent anything. `hasVisitorMessage` is the sheet's own thread check. */
export function shouldShowVibes({ hasVisitorMessage, busy }) {
  return !hasVisitorMessage && !busy;
}
