// v6.11 — "Stay Tonight" hotel source = Wayfind's OWNED, lodging-only inventory.
//
// WHY THIS (and why NOT a live API): the old path was a live Google/Foursquare
// search filtered by isTrueLodging — which went EMPTY in thin markets (Parrish:
// "0 / not enough data") AND leaked residential noise (55+ communities, mobile-home
// parks) because isTrueLodging has no rule against them. The intended fix was a live
// hotel API (Travelpayouts/Hotellook), but Travelpayouts RETIRED its affiliate
// hotel-search data API (every engine.hotellook.com endpoint now 404s; the current
// docs list only Flights/tours/eSIM — no Hotels API). So the durable answer is to
// OWN the list: 744 lodging-only properties sourced from FSQ OS (Apache-2.0),
// residential/55+/mobile-home/closed stripped at ingest (lib/ownedHotels.json).
// Ranked by DISTANCE from the user so thin markets borrow the nearest real hotels
// (Parrish -> Ellenton/Bradenton on I-75). Booking is monetized by the app's
// existing Stay22 link path (app/components/BookingCTA.js, Aff.hotelUrl) — no new
// key needed. Live nightly prices can layer on later if a hotel API becomes viable.

import OWNED from "./ownedHotels.json";
import { hotelCardImageSrc } from "./hotelImage.js";
import { isExcludedOwnedHotel } from "./ownedHotelExclusions.js";
import { atlasEditorialById } from "./rankingWhy.js";
import { knownForLine } from "./knownFor.js";

const GENERIC_HOTEL_TEMPLATE_WHY = new Set([
  "A dependable name brand hotel with the everyday comforts that make a trip easy.",
  "A laid back beach stay made for slow, sunny Gulf Coast vacation days.",
  "A budget friendly place to crash so you can spend more on the trip itself.",
  "An upscale stay when the hotel itself is part of the occasion.",
  "A boutique hotel with local character instead of a cookie cutter room.",
  "A small riverside inn for travelers who want a quieter, personal stay.",
]);

// Quality guard: ~10% of the ingested list is not a bookable hotel — bare street
// addresses used as a name ("2903 Avenue B, Anna Maria Island"), or vacation-rental
// listings ("Angel's Vacation Rentals", "…by RedAwning"). Those aren't lodging you
// "book a room" at, and a street address as a place name with a "Check rates" button
// is an honesty/quality defect. Drop them from what we serve (data untouched).
function isJunkHotel(h) {
  const n = ((h && h.name) || "").trim();
  if (!n) return true;
  if (/^\d+\s+[A-Za-z]/.test(n)) return true; // name is a bare street address
  if (/\bvacation rental|\brentals\b|\bby owner\b|redawning/i.test(n)) return true;
  // 2026-09-23, before the app launch: rows that are not a place you can book
  // a room at — a restaurant, a spa, a travel agency, a condo association, a
  // campground, an amenity ("Pool at ...", "Hyatt Pool"), an email address in
  // a name column. Each one is named with its evidence in
  // lib/ownedHotelExclusions.js; they were being served as hotel cards WITH a
  // "Check rates" button, which is a promise we cannot keep.
  return isExcludedOwnedHotel(h);
}
// Served set = the ingested list minus the non-hotel noise above.
const SERVED = OWNED.filter((h) => !isJunkHotel(h));

// Always "configured" — the owned list is bundled, no external key required.
export function hotelsConfigured() { return Array.isArray(SERVED) && SERVED.length > 0; }

const R = 6371; // km
function haversineKm(la1, lo1, la2, lo2) {
  const p1 = (la1 * Math.PI) / 180, p2 = (la2 * Math.PI) / 180;
  const dp = ((la2 - la1) * Math.PI) / 180, dl = ((lo2 - lo1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Map an owned record -> Wayfind's place shape (what the cards + Stay22 CTA read).
// No rating/price yet (FSQ doesn't carry them) — honest: distance-ranked "easy
// places to land," monetized via the existing Stay22 booking link by name+location.
function toPlace(h, distKm) {
  const atlasRow = h.gpid ? atlasEditorialById(h.gpid) : null;
  const atlasLine = atlasRow ? knownForLine(atlasRow) : null;
  const rawWhy = h.whyGo && !GENERIC_HOTEL_TEMPLATE_WHY.has(String(h.whyGo).trim()) ? h.whyGo : null;
  const effectiveWhy = atlasLine || rawWhy || null;
  return {
    id: "wfh-" + (h.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) + "-" + Math.round(h.lat * 1000),
    name: h.name,
    lat: h.lat, lng: h.lng,
    category: "hotels",
    types: ["lodging", "hotel"],
    source: "owned",
    // Enriched from the Google hotels we already had in wf_inventory (name+geo
    // match). place_id is ToS-legal to persist; the rating rode along with it.
    rating: h.rating != null ? h.rating : null,
    reviews: h.reviews || 0,
    googlePlaceId: h.gpid || null,
    price: null, priceNum: null,
    address: h.address || (h.city ? h.city + ", FL" : null),
    distMi: distKm != null ? Math.round(distKm * 0.621371 * 10) / 10 : null,
    // v6.12: real card photo, built from the Google photo resource name we already
    // stored in wf_inventory (same URL construction as lib/google restToPlace). No
    // new Google SEARCH call — only the browser's <img> fetches the photo. Hotels
    // without a stored ref keep the branded/pin fallback.
    // v6.18: same-origin 30-day cached proxy (/api/photo) instead of a direct
    // referrer-restricted googleapis URL with a key in the <img> src.
    // v8.56.31: the shared hotel resolver (lib/hotelImage.js) — exact
    // property identity, terms-gated partner image, owned copy, then the
    // same-property Google path (ref, else ?place=), else the branded fallback.
    photo: hotelCardImageSrc({ googlePlaceId: h.gpid, photo_ref: h.photo_ref, photo_url: h.photo_url, name: h.name }),
    photos: [],
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.name),
    // Wayfind-OWNED card content (lib/ownedHotels.json) so the card renders
    // without Google: our Wayfind Score, our category + copy. wfScore drives the
    // "/10" badge; blurb feeds the list/detail copy in place of a generated one.
    // wfScore is on the app-wide 0–100 contract (toDisplayScore divides by 10 for the
    // /10 badge). ownedHotels.json carries the owner's curated editorial score on a
    // 0–10 scale today, so ×10 (rating fallback 0–5 → ×20). Storing 0–10 here rendered
    // every owned hotel as ~0.9/10 in the red band — the "glass-box" one-score-everywhere
    // promise requires the same 0–100 scale as lib/google.js wayfindScore().
    // SCALE-TOLERANT on purpose: if the source data is ever regenerated to 0–100, a
    // value already >10 passes through unchanged, so this can never double-scale.
    wfScore: h.wfScore != null ? Math.round(h.wfScore <= 10 ? h.wfScore * 10 : h.wfScore)
             : (h.rating != null ? Math.round(h.rating * 20) : null),
    stayType: h.stayType || null,
    vibe: h.vibe || null,
    whyGo: effectiveWhy,
    knownFor: h.knownFor || null,
    // 2026-09-23 (owner): `lane`, `bookingMove` and `insiderMove` are curator
    // notes ("refresh the direct site before putting this in a top slot").
    // Nothing renders them, and they no longer ride along on the public
    // place object or its API payload.
    blurb: effectiveWhy,
    owned: true,
  };
}

// PUBLIC — owned hotels nearest to (lat,lng), closest first. Falls back to a city
// text match when coords are absent. Empty only if the bundle is somehow missing.
export async function searchHotels({ lat, lng, city, limit = 20, exhaustive = false } = {}) {
  if (!hotelsConfigured()) return [];
  const n = Math.min(Math.max(limit, 1), 50);
  // Coverage guard: the owned list is the manatee-sarasota metro ONLY. Serve it
  // only to users within ~28mi; farther users get [] so the caller falls back to
  // the legacy live search (so Tampa/Orlando never see Sarasota hotels).
  const MAX_KM = 45;
  if (typeof lat === "number" && typeof lng === "number" && isFinite(lat) && isFinite(lng)) {
    // Take a nearby candidate pool by distance, then rank by rating within it so
    // "Stay Tonight" surfaces the best-reviewed hotels you can actually reach
    // tonight (rated first, then the rest by distance). Google-matched hotels
    // carry a rating; unmatched real hotels fall in below, still bookable.
    const near = SERVED
      .map((h) => ({ h, d: haversineKm(lat, lng, h.lat, h.lng) }))
      .filter((x) => x.d <= MAX_KM)
      .sort((a, b) => a.d - b.d);
    if (!near.length) return []; // outside owned coverage -> caller falls back to live search
    const pool = exhaustive ? near : near.slice(0, Math.max(n * 3, 40));
    pool.sort((a, b) => {
      const ra = a.h.rating != null ? a.h.rating : -1, rb = b.h.rating != null ? b.h.rating : -1;
      if (rb !== ra) return rb - ra;
      if ((b.h.reviews || 0) !== (a.h.reviews || 0)) return (b.h.reviews || 0) - (a.h.reviews || 0);
      return a.d - b.d;
    });
    return (exhaustive ? pool : pool.slice(0, n)).map(({ h, d }) => toPlace(h, d));
  }
  if (city) {
    const c = String(city).toLowerCase().trim();
    return SERVED.filter((h) => (h.city || "").toLowerCase() === c).slice(0, n).map((h) => toPlace(h, null));
  }
  return SERVED.slice(0, n).map((h) => toPlace(h, null));
}
