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
import { cardPhotoRequest } from "./cardPhotoRequest.js";
import { isRepresentativePlacePhotoUrl } from "./imageHostPolicy.js";
import { upgradePartnerImageUrl } from "./partnerImageUrl.js";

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
 * How a pin gets its picture, by the SAME rules the pick card's CardPhoto follows (2026-12-11: pins 2 and 3 of a live
 * answer were empty circles because the raw /api/photo?place= URL is not an image; the card asks the photo lane for
 * the answer and paints the src it returns). `lane` = ask the lane with `request` and paint the answer's own src;
 * `direct` = an ordinary image URL; `none` = a big numbered pin. A representative stand-in photo is never a pin photo.
 */
export function pinPhotoPlan(src) {
  if (typeof src !== "string" || !src.trim()) return { kind: "none" };
  const url = upgradePartnerImageUrl(src.trim());
  if (typeof url !== "string" || !url || isRepresentativePlacePhotoUrl(url)) return { kind: "none" };
  const request = cardPhotoRequest(url);
  if (request) return { kind: "lane", request };
  return { kind: "direct", src: url };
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

// ---- overlap ----
// Pins stay at their true coordinates. When two pins sit close together the only thing that moves is whether a miles
// label is drawn: a label is hidden when it would land on another pin or on a label already drawn (the miles still
// read out in the hidden text list). Pure screen space maths on the points the map projected; the lowest number wins.
export const PIN_SIZE = 38;
const LABEL_TOP = PIN_SIZE / 2 + 4; // label top, below the pin's centre
const LABEL_HEIGHT = 15;

/** The box a miles label occupies for a pin projected at (x, y): left, top, right, bottom in pixels. */
export function labelBox(point) {
  const w = 12 + String((point && point.label) || "").length * 6.2;
  return { left: point.x - w / 2, top: point.y + LABEL_TOP, right: point.x + w / 2, bottom: point.y + LABEL_TOP + LABEL_HEIGHT };
}

const boxHitsCircle = (b, cx, cy, r) => {
  const dx = Math.max(b.left - cx, 0, cx - b.right);
  const dy = Math.max(b.top - cy, 0, cy - b.bottom);
  return dx * dx + dy * dy < r * r;
};
const boxesHit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * `points` = [{ n, x, y, label }] (screen pixels, label may be empty). Returns the numbers whose label must be hidden.
 * Deterministic: labels are tried in pin order; one is hidden when its box touches another pin's circle or a label
 * already kept.
 */
export function hiddenLabelPins(points) {
  const list = (Array.isArray(points) ? points : []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  const kept = [];
  const hidden = [];
  [...list].sort((a, b) => a.n - b.n).forEach((p) => {
    if (!p.label) return;
    const box = labelBox(p);
    const onPin = list.some((q) => q !== p && boxHitsCircle(box, q.x, q.y, PIN_SIZE / 2));
    if (onPin || kept.some((k) => boxesHit(box, k))) hidden.push(p.n);
    else kept.push(box);
  });
  return hidden;
}
