// lib/stayCities.js — "Where to stay" city picks for statewide pages
// (owner, 2026-12-16: a stay pick wherever people plan a trip, hotels and
// Vrbo homes side by side). Statewide holiday pages (Christmas, New Year's)
// cover all of Florida, so they offer the main trip bases as options, not one
// order: each city gets a Stay22 hotel area link and, where a verified market
// covers it, Vrbo homes (lib/stayNearby.stayOptions). City centers only; no
// venue is implied.
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import { stayCityPhoto } from "./stayCityPhotos.js";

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
 * `why` swaps a base's one line for the page's season ({ [baseId]: line }).
 * Each pick carries the reviewed photo of its city, or null (lib/stayCityPhotos.js).
 * @returns {{ id: string, name: string, why: string, photo: object | null, hotels: {href: string}, homes: {href: string, market: string} | null }[]}
 */
export function cityStayPicks({ surface, start = null, today, bases = STAY_CITY_BASES, why = null } = {}) {
  const homesSurface = homesSurfaceFor(surface);
  const out = [];
  for (const c of bases) {
    const opts = stayOptions({ surface, homesSurface, content: c.id, lat: c.lat, lng: c.lng, address: `${c.name}, FL`, city: c.name, start, ...(today ? { today } : {}) });
    if (!opts) continue;
    const line = why && Object.hasOwn(why, c.id) && why[c.id] ? why[c.id] : c.why;
    out.push({ id: c.id, name: c.name, why: line, photo: stayCityPhoto(c.id), hotels: opts.hotels, homes: opts.homes });
  }
  return out;
}

// Valentine's weekend lines for the statewide bases (owner 2026-12-24: the box
// should fit Valentine's). Each names real, year-round romantic things in that
// city, never a dated event or a claim we have not checked.
export const VALENTINES_STAY_WHY = Object.freeze({
  orlando: "Lake Eola at night, resort spas and Disney Springs dinners",
  tampa: "Riverwalk dinners, Bayshore sunsets and Ybor City nights",
  "st-petersburg": "Sunsets at the St. Pete Pier and waterfront dinners",
  sarasota: "Siesta Key sunsets and dinner on St. Armands Circle",
  miami: "Rooftop dinners, Biscayne Bay cruises and South Beach",
  "fort-lauderdale": "Las Olas dinners, canal cruises and the beach",
});

// 2026-12-22 (owner, on the hotel and Vrbo picks: "Can we do that in more
// places?"). Christmas region pages (/christmas-in-florida/<region>) offer the
// region's own trip bases instead of the statewide list; every other Christmas
// topic page (parades, boat parades, free, snow...) covers all of Florida and
// keeps STAY_CITY_BASES. Town centers only, no venue implied. Vrbo appears for
// a base whenever lib/vrboMarkets.js covers it, so new markets show up here
// without a change.
const base = (id, name, lat, lng, why) => Object.freeze({ id, name, lat, lng, why });
export const CHRISTMAS_REGION_STAY_BASES = Object.freeze({
  "tampa-bay": Object.freeze([
    base("tampa", "Tampa", 27.9506, -82.4572, "Downtown, the Riverwalk and Ybor City"),
    base("st-petersburg", "St. Petersburg", 27.7676, -82.6403, "Downtown waterfront and the beaches"),
    base("clearwater-beach", "Clearwater Beach", 27.9775, -82.8271, "On the sand, close to the Pier 60 events"),
  ]),
  orlando: Object.freeze([
    base("orlando", "Orlando", 28.5384, -81.3789, "Theme parks and big light shows"),
    base("kissimmee", "Kissimmee", 28.292, -81.4076, "Close to Disney with lots of vacation homes"),
    base("winter-garden", "Winter Garden", 28.5653, -81.5862, "A small downtown on the west side of Orlando"),
  ]),
  "sarasota-bradenton": Object.freeze([
    base("sarasota", "Sarasota", 27.3364, -82.5307, "Bayfront, Siesta Key and St. Armands"),
    base("bradenton", "Bradenton", 27.4989, -82.5748, "Riverwalk and quick drives to Anna Maria"),
    base("siesta-key", "Siesta Key", 27.2678, -82.5459, "Beach stays a short drive from Sarasota"),
  ]),
  "fort-myers-naples": Object.freeze([
    base("fort-myers", "Fort Myers", 26.6406, -81.8723, "Downtown river district and the beaches"),
    base("naples", "Naples", 26.142, -81.7948, "Fifth Avenue and Third Street South"),
    base("sanibel", "Sanibel Island", 26.4434, -82.1115, "Island stays near the causeway"),
  ]),
  "miami-fort-lauderdale-keys": Object.freeze([
    base("miami", "Miami", 25.7617, -80.1918, "Bayfront parties and South Beach"),
    base("fort-lauderdale", "Fort Lauderdale", 26.1224, -80.1373, "Las Olas and the beach"),
    base("key-west", "Key West", 24.5551, -81.78, "The end of the road in the Keys"),
  ]),
  "palm-beach-treasure-coast": Object.freeze([
    base("west-palm-beach", "West Palm Beach", 26.7153, -80.0534, "Clematis Street and the waterfront"),
    base("boca-raton", "Boca Raton", 26.3683, -80.1289, "Mizner Park and the beaches"),
    base("stuart", "Stuart", 27.1975, -80.2528, "A small downtown on the Treasure Coast"),
  ]),
  "jacksonville-st-augustine": Object.freeze([
    base("st-augustine", "St. Augustine", 29.9012, -81.3124, "The old city and Nights of Lights"),
    base("jacksonville", "Jacksonville", 30.3322, -81.6557, "Downtown and the beaches"),
    base("amelia-island", "Amelia Island", 30.6697, -81.4626, "Fernandina Beach and the island"),
  ]),
  "daytona-space-coast": Object.freeze([
    base("daytona-beach", "Daytona Beach", 29.2108, -81.0228, "The beach and the boardwalk"),
    base("cocoa-beach", "Cocoa Beach", 28.32, -80.6076, "Beach stays near the Space Coast"),
    base("melbourne", "Melbourne", 28.0836, -80.6081, "Downtown and the beaches"),
  ]),
  "north-florida": Object.freeze([
    base("tallahassee", "Tallahassee", 30.4383, -84.2807, "The capital city"),
    base("gainesville", "Gainesville", 29.6516, -82.3248, "Downtown and the springs nearby"),
    base("ocala", "Ocala", 29.1872, -82.1401, "Horse country and the springs"),
  ]),
  panhandle: Object.freeze([
    base("pensacola", "Pensacola", 30.4213, -87.2169, "Downtown and Pensacola Beach"),
    base("destin", "Destin", 30.3935, -86.4958, "The harbor and the beaches"),
    base("panama-city-beach", "Panama City Beach", 30.1766, -85.8055, "Beach stays on the Gulf"),
  ]),
});

/** Trip bases for a Christmas topic page: the region's own towns, else all of Florida. */
export function christmasTopicStayBases(slug) {
  return Object.hasOwn(CHRISTMAS_REGION_STAY_BASES, String(slug || "")) ? CHRISTMAS_REGION_STAY_BASES[slug] : STAY_CITY_BASES;
}
