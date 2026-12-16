// lib/stayCities.js — "Where to stay" city picks for statewide pages
// (owner, 2026-12-16: a stay pick wherever people plan a trip, hotels and
// Vrbo homes side by side). Statewide holiday pages (Christmas, New Year's)
// cover all of Florida, so they offer the main trip bases as options, not one
// order: each city gets a Stay22 hotel area link and, where a verified market
// covers it, Vrbo homes (lib/stayNearby.stayOptions). City centers only; no
// venue is implied.
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";

export const STAY_CITY_BASES = Object.freeze([
  Object.freeze({ id: "orlando", name: "Orlando", lat: 28.5384, lng: -81.3789, why: "Theme parks and big light shows" }),
  Object.freeze({ id: "tampa", name: "Tampa", lat: 27.9506, lng: -82.4572, why: "Riverwalk, Busch Gardens and downtown" }),
  Object.freeze({ id: "st-petersburg", name: "St. Petersburg", lat: 27.7676, lng: -82.6403, why: "Downtown waterfront and the beaches" }),
  Object.freeze({ id: "sarasota", name: "Sarasota", lat: 27.3364, lng: -82.5307, why: "Bayfront, Siesta Key and St. Armands" }),
  Object.freeze({ id: "miami", name: "Miami", lat: 25.7617, lng: -80.1918, why: "Bayfront parties and South Beach" }),
  Object.freeze({ id: "fort-lauderdale", name: "Fort Lauderdale", lat: 26.1224, lng: -80.1373, why: "Las Olas and the beach" }),
]);

/**
 * One stay option set per city base. `start` (YYYY-MM-DD) prefills one night
 * when the page is about one date (New Year's Eve); omit it for a season.
 * `bases` lets a page offer its own trip bases (spring break: the beach towns).
 * @returns {{ id: string, name: string, why: string, hotels: {href: string}, homes: {href: string, market: string} | null }[]}
 */
export function cityStayPicks({ surface, start = null, today, bases = STAY_CITY_BASES } = {}) {
  const homesSurface = homesSurfaceFor(surface);
  const out = [];
  for (const c of bases) {
    const opts = stayOptions({ surface, homesSurface, content: c.id, lat: c.lat, lng: c.lng, address: `${c.name}, FL`, city: c.name, start, ...(today ? { today } : {}) });
    if (!opts) continue;
    out.push({ id: c.id, name: c.name, why: c.why, hotels: opts.hotels, homes: opts.homes });
  }
  return out;
}
