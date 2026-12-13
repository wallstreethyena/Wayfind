// lib/areaFill.js - which towns the owner-approved area fill covers and how it
// turns Google Text Search results into new wf_inventory rows.
//
// Owner decision 2026-12-12 ("lets fill these"): the thin and almost empty
// Florida towns measured 2026-12-11 (fewer than 25 rated restaurants within
// 17 mi) get a one-off Text Search pass so they can later become covered
// markets. Text Search Enterprise has 1,000 free requests a month and Wayfind
// used none of them in December 2026, so this run is inside the free line.
// Pure functions only; the route does the I/O.
export const FILL_TOWNS = Object.freeze([
  { slug: "key-largo", name: "Key Largo", lat: 25.0865, lng: -80.4473 },
  { slug: "islamorada", name: "Islamorada", lat: 24.9243, lng: -80.6278 },
  { slug: "marathon", name: "Marathon", lat: 24.7136, lng: -81.0903 },
  { slug: "navarre", name: "Navarre", lat: 30.4016, lng: -86.8636 },
  { slug: "titusville", name: "Titusville", lat: 28.6122, lng: -80.8076 },
  { slug: "crystal-river", name: "Crystal River", lat: 28.9025, lng: -82.5926 },
  { slug: "palm-coast", name: "Palm Coast", lat: 29.5845, lng: -81.2079 },
  { slug: "apalachicola", name: "Apalachicola", lat: 29.7258, lng: -84.9832 },
  { slug: "arcadia", name: "Arcadia", lat: 27.2159, lng: -81.8584 },
  { slug: "lake-city", name: "Lake City", lat: 30.1897, lng: -82.6393 },
  { slug: "okeechobee", name: "Okeechobee", lat: 27.2439, lng: -80.8298 },
  { slug: "cedar-key", name: "Cedar Key", lat: 29.1386, lng: -83.0351 },
]);

// One Text Search request each (20 results max). Query -> app category.
export const FILL_QUERIES = Object.freeze([
  { q: "best restaurants", cat: "food" },
  { q: "breakfast and brunch", cat: "food" },
  { q: "seafood restaurants", cat: "food" },
  { q: "coffee shops and cafes", cat: "food" },
  { q: "bars and breweries", cat: "nightlife" },
  { q: "things to do and attractions", cat: "attractions" },
  { q: "parks beaches and nature", cat: "attractions" },
  { q: "top rated hotels", cat: "hotels" },
]);

export const FILL_RADIUS_MI = 20;
export const FILL_FIELD_MASK = [
  "places.id", "places.displayName", "places.location", "places.rating", "places.userRatingCount",
  "places.types", "places.businessStatus", "places.photos",
].join(",");
const SERVICE_TYPE = /gas_station|^atm$|parking|storage|car_repair|car_wash|electrician|plumber|lawyer|insurance_agency|finance|real_estate_agency|moving_company|post_office|hospital|doctor|dentist|pharmacy|church|school|local_government_office/;

export function milesBetween(aLat, aLng, bLat, bLng) {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

export function fillRequestBody(town, query) {
  return {
    textQuery: `${query.q} in ${town.name}, FL`,
    maxResultCount: 20,
    locationBias: { circle: { center: { latitude: town.lat, longitude: town.lng }, radius: 25000 } },
  };
}

/**
 * Google places -> new inventory candidates for one town. Keeps only operational,
 * named, located places inside FILL_RADIUS_MI that are not a service business and
 * are not already in wf_inventory (`existing` is a Set of place ids). Never
 * invents a rating: a place without one keeps null.
 */
export function fillCandidates(town, results, existing = new Set()) {
  const out = new Map();
  for (const { places, cat } of Array.isArray(results) ? results : []) {
    for (const p of Array.isArray(places) ? places : []) {
      if (!p || typeof p.id !== "string" || out.has(p.id) || existing.has(p.id)) continue;
      if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
      const name = p.displayName && typeof p.displayName.text === "string" ? p.displayName.text.trim() : "";
      const loc = p.location;
      if (!name || !loc || typeof loc.latitude !== "number" || typeof loc.longitude !== "number") continue;
      if (milesBetween(town.lat, town.lng, loc.latitude, loc.longitude) > FILL_RADIUS_MI) continue;
      const types = Array.isArray(p.types) ? p.types : [];
      if (types.some((t) => SERVICE_TYPE.test(t))) continue;
      out.set(p.id, {
        p_place_id: p.id,
        p_name: name.slice(0, 200),
        p_metro: town.slug,
        p_category: cat,
        p_primary_type: types[0] || null,
        p_lat: loc.latitude,
        p_lng: loc.longitude,
        p_rating: typeof p.rating === "number" && p.rating > 0 && p.rating <= 5 ? p.rating : null,
        p_reviews: Number.isInteger(p.userRatingCount) && p.userRatingCount >= 0 ? p.userRatingCount : 0,
        p_google_types: types,
        p_source: "area_fill",
        hasPhoto: Array.isArray(p.photos) && p.photos.length > 0,
      });
    }
  }
  return [...out.values()];
}
