// lib/eventYearRoundPicks.js: SERVER ONLY. Year round partner tours that fill
// the "Things to book nearby" shelf on event pages (owner 2026-12-22, "Any
// more opportunities to do this globally?", answered: keep 3 picks on event
// pages after Christmas from year round partner offers).
//
// Why: the shelf reads the Christmas page's ticket rows and its light tours.
// Every approved partner deal behind those rows is a Christmas show, so from
// Jan 1 most event pages would show nothing bookable at all.
//
// The source is wf_experiences: Viator products the nightly link sweep keeps
// honest (link_ok true), the same catalogue the place sheet's "Viator options
// nearby" list and the guide picks already sell. A tour qualifies only when:
//   1. its Viator destination is one of the Florida destinations below (each
//      with a known city centre; the catalogue holds no start point per
//      product, so distance is measured to that centre and the card says
//      "area" and "about", never a made up street distance);
//   2. it has a real price, a Viator photo, 4.5 stars or more on 50 reviews
//      or more, and a code the Viator denylist does not refuse;
//   3. its title is not a Disney product (collection ban) and, outside the
//      Christmas tour season, not a holiday lights product;
//   4. its card copy passes the same no dash, no "best" check as the
//      Christmas tour cards.
// The cards book through /api/commerce/go by opaque product code: no partner
// URL reaches the page, and the go route re-reads the row and fails closed if
// the sweep later proves the product dead.
//
// They only FILL a shelf: a dated ticket or a Christmas light tour near the
// event always comes first (lib/eventNearbyPicks.js). Among tours the order is
// nearest destination, then review count, one per kind of trip, never by
// partner or commission. Locked by scripts/test-event-yearround-picks.mjs.
import { commerceHref } from "./commerce.js";
import { isDeniedViatorSku } from "./viatorDenylist.js";
import { CHRISTMAS_DASH_RX } from "./christmasCardCopy.js";
import { tourDuration } from "./halloweenTours.js";
import { isViatorImageUrl, viatorPhotoMeta } from "./viatorImageUrl.js";
import { christmasCityCentre } from "./christmasPool.js";

export const YEAR_ROUND_TOUR_ID_PREFIX = "viator-yr-";
export const YEAR_ROUND_TOUR_CTA = "Book Tour ↗";
export const YEAR_ROUND_TOUR_VIA = "Tour tickets at Viator";
export const YEAR_ROUND_MIN_RATING = 4.5;
export const YEAR_ROUND_MIN_REVIEWS = 50;
export const YEAR_ROUND_READ_LIMIT = 800;

// Viator destination id -> the city centre the destination is named for.
// Florida only: the catalogue also holds Dubai, Las Vegas and others, and
// "Georgia" (277), "Panama City" (276) and "San Jose" (793) are not the
// Florida places a reader would assume. Three ids the Aug 19 import filed
// under Florida towns are NOT Florida on Viator, so they stay out
// (live 2026-12-24: Andaman packages and a Taj Mahal tour read "Merritt
// Island area, about 11 mi away" on the KSC drone show page):
//   23571 "Merritt Island"   = Andaman Islands and Delhi, India
//   22368 "Winter Park"      = Park City, Utah
//   22370 "Lake Buena Vista" = Buena Vista, Colorado (Browns Canyon rafting)
// Viator destination ids that are NOT the Florida town their catalogue rows
// were labelled with; never read, whatever the city column says.
export const YEAR_ROUND_NOT_FLORIDA_IDS = Object.freeze(["23571", "22368", "22370"]);

export const YEAR_ROUND_DESTINATIONS = Object.freeze({
  "663": Object.freeze({ city: "Orlando", lat: 28.5384, lng: -81.3789 }),
  "5403": Object.freeze({ city: "St. Petersburg", lat: 27.7709, lng: -82.6362 }),
  "22457": Object.freeze({ city: "Clearwater", lat: 27.9659, lng: -82.8001 }),
  "666": Object.freeze({ city: "Tampa", lat: 27.9506, lng: -82.4572 }),
  "25738": Object.freeze({ city: "Sarasota", lat: 27.3364, lng: -82.5307 }),
  "662": Object.freeze({ city: "Miami", lat: 25.7617, lng: -80.1918 }),
  "661": Object.freeze({ city: "Key West", lat: 24.5551, lng: -81.7800 }),
  "22318": Object.freeze({ city: "Crystal River", lat: 28.9025, lng: -82.5926 }),
  "823": Object.freeze({ city: "St. Augustine", lat: 29.8921, lng: -81.3110 }),
  "25319": Object.freeze({ city: "Cocoa Beach", lat: 28.3200, lng: -80.6076 }),
  "4373": Object.freeze({ city: "Jacksonville", lat: 30.3322, lng: -81.6557 }),
});

const CODE_RX = /^\d+P\d+$/;
const DISNEY_RX = /disney|mickey|magic kingdom|epcot/i;
const HOLIDAY_RX = /christmas|holiday light|nights of lights|santa|xmas/i;
const PUFFERY_RX = /\bbest\b|#1/i;
// Christmas tour season, as lib/eventNearbyPicks.js EVENT_NEARBY_TOUR_SEASON.
const HOLIDAY_SEASON = Object.freeze({ from: "11-15", to: "12-31" });

function inHolidaySeason(today) {
  const md = String(today || "").slice(5, 10);
  return md >= HOLIDAY_SEASON.from && md <= HOLIDAY_SEASON.to;
}

// A tour that starts in another town (live 2026-12-24: "Everglades Airboat
// Tour from Fort Lauderdale with transportation" is filed under Miami, and
// would read "Miami area" on a Miami Beach page). When the title says it
// leaves "from" a known Florida town whose centre is more than this far from
// the destination centre, the card would name the wrong place, so it is left
// out. A marina or a neighborhood ("from John's Pass", "from Virginia Key")
// is not a known town and keeps the tour.
export const YEAR_ROUND_OTHER_TOWN_MI = 20;
const FROM_RX = /\bfrom\s+([A-Z][A-Za-z.']*(?:\s+[A-Z][A-Za-z.']*){0,3})/g;

function milesApart(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** True when the title leaves from a known Florida town far from `dest`. Pure. */
export function startsInOtherTown(title, dest) {
  if (!dest || !Number.isFinite(dest.lat) || !Number.isFinite(dest.lng)) return false;
  for (const m of String(title || "").matchAll(FROM_RX)) {
    const words = m[1].split(/\s+/);
    // Longest known town first: "Fort Lauderdale" before "Fort".
    for (let n = words.length; n >= 1; n -= 1) {
      const centre = christmasCityCentre(words.slice(0, n).join(" "));
      if (!centre) continue;
      if (milesApart(dest, centre) > YEAR_ROUND_OTHER_TOWN_MI) return true;
      break;
    }
  }
  return false;
}

/** Viator's title as card copy with no dashes: "Tour - Place" reads "Tour: Place". */
export function yearRoundTitle(title) {
  let t = String(title || "").replace(/\s+/g, " ").trim();
  t = t.replace(/(\d)\s*[-\u2013\u2014]\s*(\d)/g, "$1 to $2");
  t = t.replace(/\s+[-\u2013\u2014]+\s+/g, ": ").replace(/[\u2013\u2014]/g, " ");
  t = t.replace(/:\s*:/g, ":").replace(/\s+/g, " ").trim();
  return t.slice(0, 120);
}

function ratingText(rating, reviews) {
  const r = Number(rating), n = Number(reviews);
  if (!(r > 0) || !(n > 0)) return "";
  return r.toFixed(1) + " ★ from " + n.toLocaleString("en-US") + (n === 1 ? " review" : " reviews") + " on Viator";
}

const CHIP_BY_CATEGORY = Object.freeze({
  kayaking: "Kayak tour", airboat: "Airboat tour", water: "On the water", snorkeling: "Snorkel trip",
  fishing: "Fishing trip", historical: "Sightseeing tour", nature: "Nature tour", food: "Food tour",
  adventure: "Outdoor tour", private: "Private tour", nightlife: "Night out",
});

/**
 * One listing for a wf_experiences row, or null when it does not qualify.
 * Pure. `today` decides whether a holiday lights product may show.
 */
export function yearRoundTourListing(r, { today = "" } = {}) {
  if (!r || r.provider && r.provider !== "viator" || r.link_ok !== true) return null;
  const code = String(r.product_code || "");
  if (!CODE_RX.test(code) || isDeniedViatorSku(code)) return null;
  const market = YEAR_ROUND_DESTINATIONS[String(r.dest_id || "")];
  if (!market) return null;
  // The operator starts this Rainbow Springs tour at KP Hole in Dunnellon.
  // https://getupandgokayaking.com/locations/rainbow-springs/kp-hole-park-tour/
  // Wayfind place ChIJ4f0HIfVk6IgRu-uGLwLFFv8. Use the launch for both
  // locality checks and distance, including on ended event pages.
  const dest = code === "169791P1"
    ? { city: "Dunnellon", lat: 29.0867379, lng: -82.4294672 }
    : market;
  const price = Number(r.from_price);
  const rating = Number(r.rating);
  const reviews = Number(r.reviews);
  if (!(price > 0) || !(rating >= YEAR_ROUND_MIN_RATING) || !(reviews >= YEAR_ROUND_MIN_REVIEWS)) return null;
  const rawTitle = String(r.title || "");
  if (DISNEY_RX.test(rawTitle)) return null;
  if (HOLIDAY_RX.test(rawTitle) && !inHolidaySeason(today)) return null;
  if (startsInOtherTown(rawTitle, dest)) return null;
  if (!isViatorImageUrl(r.image)) return null;
  const name = yearRoundTitle(rawTitle);
  if (!name) return null;
  const image = viatorPhotoMeta(r.image);
  if (!image || !image.src) return null;
  const href = commerceHref({ provider: "viator", offerId: code, surface: "event_nearby_picks", contentId: "yr-tour-" + code, page: "event-nearby" });
  if (!href) return null;
  // "private" is Viator's search bucket, not a promise that the tour is
  // private (live 2026-12-22: a group e-bike tour and a group manatee swim
  // read "Private tour"). The chip names the trip; "Private tour" only when
  // the product itself carries Viator's PRIVATE_TOUR flag.
  const cats = Array.isArray(r.categories) ? r.categories.map((c) => String(c || "").toLowerCase()).filter(Boolean) : [];
  const flags = Array.isArray(r.flags) ? r.flags.map((f) => String(f || "").toUpperCase()) : [];
  const kind = flags.includes("PRIVATE_TOUR") ? "private" : (cats.find((c) => c !== "private") || "tour");
  const chip = CHIP_BY_CATEGORY[kind] || "Tour";
  const duration = tourDuration(Number(r.duration_min) || 0);
  const row = {
    id: YEAR_ROUND_TOUR_ID_PREFIX + code,
    chip,
    name,
    photos: [{ src: image.src, width: image.width, height: image.height, alt: "Photo of " + name, credit: "Photo from Viator", creditHref: null }],
    when: [duration ? duration + " tour" : "", ratingText(rating, reviews)].filter(Boolean).join(" · ") || "Dates on Viator",
    city: dest.city + " area",
    price: { kind: "from", amount: price, text: "$" + Math.round(price) },
    cta: { kind: "affiliate", href, label: YEAR_ROUND_TOUR_CTA, via: YEAR_ROUND_TOUR_VIA, provider: "viator" },
    eventHref: null,
    rating,
    reviews,
  };
  const text = [row.chip, row.name, row.when, row.city, row.price.text, row.cta.label, row.cta.via, row.photos[0].alt].join(" ");
  if (CHRISTMAS_DASH_RX.test(text) || PUFFERY_RX.test(text)) return null;
  return {
    id: row.id,
    kind: "yrtour",
    name,
    city: dest.city,
    lat: dest.lat,
    lng: dest.lng,
    tripKind: kind,
    reviews,
    tourRow: row,
  };
}

/** Every qualifying listing, one per product code. Pure. */
export function yearRoundTourListings(rows, { today = "" } = {}) {
  const seen = new Set();
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const l = yearRoundTourListing(r, { today });
    if (!l || seen.has(l.id)) continue;
    seen.add(l.id);
    out.push(l);
  }
  return out;
}

function anonEnv(env) {
  const url = String(env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!/^https:\/\//.test(url) || !key) return null;
  return { url, key };
}

/**
 * The catalogue rows, through a revalidating fetch (ISR safe: never
 * cache "no-store", see the 2026-12-11 incident in lib/eventNearbyPicks.js).
 * [] when the read cannot run; never throws.
 */
export async function readYearRoundTourRows(deps = {}) {
  const env = anonEnv(deps.env || process.env);
  if (!env) return [];
  const doFetch = deps.fetch || fetch;
  const dests = Object.keys(YEAR_ROUND_DESTINATIONS).join(",");
  const url = env.url + "/rest/v1/wf_experiences?select=product_code,provider,dest_id,title,image,rating,reviews,from_price,duration_min,categories,flags,link_ok"
    + "&provider=eq.viator&link_ok=is.true&dest_id=in.(" + encodeURIComponent(dests) + ")"
    + "&rating=gte." + YEAR_ROUND_MIN_RATING + "&reviews=gte." + YEAR_ROUND_MIN_REVIEWS + "&from_price=gt.0&image=not.is.null"
    + "&order=reviews.desc&limit=" + YEAR_ROUND_READ_LIMIT;
  try {
    const res = await doFetch(url, {
      headers: { apikey: env.key, Authorization: "Bearer " + env.key },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res || !res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** The listings an event page reads: [] on any failure. */
export async function readYearRoundTourListings(today, deps = {}) {
  try {
    return yearRoundTourListings(await readYearRoundTourRows(deps), { today });
  } catch {
    return [];
  }
}
