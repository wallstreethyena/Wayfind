// LocalBusiness JSON-LD for /places/[id], kept free of JSX and I/O so a guard
// can CALL it. See lib/placePage.js.

// lib/placeCity.js is PURE and import-free on purpose — importing it keeps this
// module loadable under plain node, which
// scripts/check-no-third-party-rating-schema.mjs and scripts/check-place-city.mjs
// depend on. Never import lib/placeData.js here: it pulls in react/Next.
import { structuredAddressCity, placeCity } from "./placeCity.js";
import { schemaOpeningHours } from "./openingHoursSchema.js";

function addressParts(address) {
  return typeof address === "string" ? address.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

// The street line: everything before the structured city segment.
// "1223 Boulevard of the Arts, Sarasota, FL 34236, USA" -> "1223 Boulevard of
// the Arts". A comma-free address (Atlas street-only rows: "6100 N LOCKWOOD
// RIDGE RD") is itself the street line. Null when no street can be told apart.
function streetOf(address, structuredCity) {
  const parts = addressParts(address);
  if (!parts.length) return null;
  if (!structuredCity) return parts.length === 1 ? parts[0] : null;
  const at = parts.indexOf(structuredCity);
  if (at <= 0) return null;
  return parts.slice(0, at).join(", ") || null;
}

// The US state the address itself names ("FL 34236" -> "FL", "Florida" -> "FL").
function regionOf(address) {
  for (const seg of addressParts(address)) {
    const m = seg.match(/^([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/);
    if (m) return m[1];
    if (/^florida(?:\s+\d{5}(?:-\d{4})?)?$/i.test(seg)) return "FL";
  }
  return null;
}

function postalOf(address) {
  if (typeof address !== "string") return null;
  const m = address.match(/\b(\d{5}(?:-\d{4})?)\s*(?:,\s*(?:USA|United States))?\s*$/i);
  return m ? m[1] : null;
}

/**
 * schema.org PostalAddress for a merged place, or undefined.
 *
 * Claims only what is held: streetAddress / addressLocality / addressRegion /
 * postalCode each appear only when the data carries them, and addressCountry
 * only on US evidence the address itself carries (a state segment, a ZIP or a
 * trailing "USA") — wf_inventory has non-US rows. addressLocality is the SAME
 * value the page <title> uses (lib/placeCity.js placeCity): the postal city
 * where held, never a state ("Florida"), county, ZIP or coverage slug.
 */
export function placePostalAddress(p) {
  if (!p) return undefined;
  const addr = typeof p.address === "string" ? p.address.trim() : "";
  const city = placeCity(p);
  const street = streetOf(addr, structuredAddressCity(addr));
  const region = regionOf(addr);
  const postal = postalOf(addr);
  const out = { "@type": "PostalAddress" };
  if (street) out.streetAddress = street;
  if (city) out.addressLocality = city;
  if (region) out.addressRegion = region;
  if (postal) out.postalCode = postal;
  if (!out.streetAddress && !out.addressLocality) return undefined;
  if (region || postal || /,\s*(?:USA|United States)\s*$/i.test(addr)) out.addressCountry = "US";
  return out;
}

const DEFAULT_ORIGIN = "https://www.gowayfind.com";
const STORED_PHOTO_PATH_RX = /^\/api\/photo\/stored\/[A-Za-z0-9_-]+(?:\?v=[a-f0-9]+)?$/;
const DISALLOWED_IMAGE_RX = /\/place-photos\/representative\/|\/wf-photo-fallback\.svg(?:\?|$)|\/api\/(?:market|stock)-photo(?:\?|$)|(?:^|[/.])(?:www\.|images\.)?pexels\.com\b|(?:^|\.)googleapis\.com$/i;

const CAFE_TYPES = new Set(["cafe", "coffee_shop", "bakery", "tea_house", "cat_cafe", "dog_cafe", "donut_shop", "bagel_shop", "dessert_shop", "patisserie"]);
const BAR_TYPES = new Set(["bar", "pub", "brewery", "winery", "cocktail_bar", "wine_bar", "night_club", "sports_bar", "distillery", "bar_and_grill", "gastropub"]);
const RESTAURANT_TYPES = new Set(["restaurant", "steak_house", "diner", "bistro", "sandwich_shop", "ice_cream_shop", "food_court", "fast_food_restaurant", "buffet_restaurant", "cafeteria"]);
const HOTEL_TYPES = new Set(["hotel", "resort_hotel", "motel", "bed_and_breakfast", "inn", "lodging", "extended_stay_hotel", "guest_house", "cottage", "campground"]);
const MUSEUM_TYPES = new Set(["museum", "art_gallery", "history_museum", "science_museum", "childrens_museum"]);
const PARK_TYPES = new Set(["park", "state_park", "national_park", "dog_park", "botanical_garden", "nature_preserve", "garden", "hiking_area", "wildlife_refuge", "wildlife_park", "picnic_ground"]);
const ATTRACTION_TYPES = new Set([
  "tourist_attraction", "amusement_park", "water_park", "zoo", "aquarium", "performing_arts_theater",
  "historical_landmark", "cultural_landmark", "marina", "bowling_alley", "movie_theater", "concert_hall",
  "stadium", "arena", "visitor_center", "observation_deck", "ferris_wheel", "miniature_golf_course",
]);

function normText(s) {
  return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function schemaTypeFromGoogleType(rawType) {
  const t = normText(rawType);
  if (!t) return null;
  if (t === "beach") return "Beach";
  if (MUSEUM_TYPES.has(t)) return "Museum";
  if (PARK_TYPES.has(t)) return "Park";
  if (HOTEL_TYPES.has(t)) return "Hotel";
  if (CAFE_TYPES.has(t)) return "CafeOrCoffeeShop";
  if (BAR_TYPES.has(t)) return "BarOrPub";
  if (RESTAURANT_TYPES.has(t) || t.endsWith("_restaurant")) return "Restaurant";
  if (ATTRACTION_TYPES.has(t)) return "TouristAttraction";
  return null;
}

/**
 * Resolve the most specific valid schema.org subtype from place metadata
 * (`primaryType`, `types`, `category`, plus safe within-category name
 * disambiguation). Falls back to "LocalBusiness" whenever no category or
 * Google place type is supplied.
 */
export function placeSchemaType(p) {
  if (!p || typeof p !== "object") return "LocalBusiness";
  const primary = schemaTypeFromGoogleType(p.primaryType || p.primary_type);
  if (primary) return primary;

  const types = Array.isArray(p.types) ? p.types : (Array.isArray(p.google_types) ? p.google_types : []);
  for (const t of types) {
    const matched = schemaTypeFromGoogleType(t);
    if (matched) return matched;
  }

  const cat = normText(p.category);
  if (!cat) return "LocalBusiness";
  const name = normText(p.name);

  if (cat === "beach" || cat === "beaches") return "Beach";
  if (cat === "hotel" || cat === "hotels" || cat === "lodging") return "Hotel";
  if (cat === "nightlife" || cat === "bar" || cat === "bars") return "BarOrPub";
  if (cat === "cafe" || cat === "cafes" || cat === "coffee") return "CafeOrCoffeeShop";
  if (cat === "museum" || cat === "museums") return "Museum";
  if (cat === "park" || cat === "parks") return "Park";

  if (cat === "food" || cat === "restaurant" || cat === "restaurants" || cat === "dining") {
    if (/\b(?:cafe|coffee|espresso|roasters?|bakery|bakehouse|bake shop|tea house|patisserie|donuts?)\b/.test(name)
      && !/\b(?:restaurant|grill|steak|bistro|taco|seafood|oyster|fish|sushi|pizza|bbq|smokehouse)\b/.test(name)) {
      return "CafeOrCoffeeShop";
    }
    if (/\b(?:pub|tavern|brewery|brewing|winery|distillery|cocktail|tiki bar|tap ?room|saloon|lounge)\b/.test(name)
      && !/\b(?:restaurant|grill|kitchen|fish|oyster|steak|bistro)\b/.test(name)) {
      return "BarOrPub";
    }
    return "Restaurant";
  }

  if (cat === "attractions" || cat === "activities" || cat === "things-to-do" || cat === "outdoors" || cat === "nature" || cat === "arts") {
    if (/\bmuseum\b/.test(name)) return "Museum";
    if (/\bbeach\b/.test(name) && !/\b(?:resort|hotel|grill|cafe|bar|marina|museum|park)\b/.test(name)) return "Beach";
    if (/\b(?:state park|national park|national memorial|park|preserve|sanctuary|botanical garden|gardens|slough|springs|trail|fields|causeway)\b/.test(name)
      && !/\b(?:water park|theme park|trampoline park|adventure park|ballpark|safari park|amusement park|icon park|holiday park|busch gardens|zoo|aquarium|seaworld|legoland)\b/.test(name)) {
      return "Park";
    }
    return "TouristAttraction";
  }

  return "LocalBusiness";
}

function unwrapSchemaPhoto(item) {
  if (typeof item === "string") return item.trim();
  if (!item || typeof item !== "object") return "";
  const raw = item.src || item.url || item._directUri || item.photo_url || item.photoUrl;
  return typeof raw === "string" ? raw.trim() : "";
}

function toAbsoluteSchemaImage(raw, origin) {
  const s = String(raw || "").trim();
  if (!s || DISALLOWED_IMAGE_RX.test(s)) return null;
  if (STORED_PHOTO_PATH_RX.test(s)) return origin + s;
  if (s.startsWith("/api/photo")) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return origin + s;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return null;
    if (DISALLOWED_IMAGE_RX.test(u.href) || DISALLOWED_IMAGE_RX.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/**
 * First valid absolute owned or /api/photo/stored/ image URL for JSON-LD, or
 * undefined when the place carries no verified photo.
 */
export function placeSchemaImage(p, url) {
  if (!p || typeof p !== "object") return undefined;
  let origin = DEFAULT_ORIGIN;
  try {
    const u = new URL(String(url || DEFAULT_ORIGIN));
    if (u.protocol === "https:" && u.origin) origin = u.origin;
  } catch { /* keep DEFAULT_ORIGIN */ }

  const candidates = [];
  if (Array.isArray(p.photos)) {
    for (const item of p.photos) candidates.push(unwrapSchemaPhoto(item));
  }
  candidates.push(unwrapSchemaPhoto(p.image), unwrapSchemaPhoto(p.photoUrl), unwrapSchemaPhoto(p.photo_url));
  for (const c of candidates) {
    const abs = toAbsoluteSchemaImage(c, origin);
    if (abs) return abs;
  }
  return undefined;
}

const NON_OFFICIAL_HOSTS = /(?:^|\.)(?:gowayfind\.com|google\.com|goo\.gl|facebook\.com|instagram\.com|yelp\.com|tripadvisor\.com)$/i;

function safeOfficialWebsite(raw) {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return undefined;
    if (NON_OFFICIAL_HOSTS.test(u.hostname)) return undefined;
    return u.href;
  } catch {
    return undefined;
  }
}

/**
 * The place JSON-LD for a merged place. Pure (no I/O) so
 * scripts/check-no-third-party-rating-schema.mjs can CALL it with a rated
 * fixture and prove no aggregateRating comes back.
 */
export function placeLocalBusinessLd(p, url) {
  const telephone = typeof p.phone === "string" && p.phone.trim() ? p.phone.trim() : undefined;
  const sameAs = safeOfficialWebsite(p.website);
  return { "@context": "https://schema.org", "@type": placeSchemaType(p), "@id": url, name: p.name, url,
    image: placeSchemaImage(p, url),
    // A real PostalAddress, never the raw address string (placePostalAddress).
    address: placePostalAddress(p),
    geo: p.lat != null ? { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng } : undefined,
    // No aggregateRating: the stars are Google's, not ratings Wayfind users
    // left here. Google's review-snippet policy asks for first-party ratings,
    // so they stay VISIBLE on the page (attributed) but out of the schema.
    // scripts/check-no-third-party-rating-schema.mjs keeps it that way.
    priceRange: p.price || undefined,
    ...(p.isFree === true ? { isAccessibleForFree: true } : {}),
    ...(telephone ? { telephone } : {}),
    ...(sameAs ? { sameAs } : {}),
    // v6.55 SEO: the hours the page already renders, in the schema too.
    // Converted to schema.org's "Mo 09:00-17:00" form; lines it cannot parse
    // are dropped rather than published invalid (lib/openingHoursSchema.js).
    openingHours: schemaOpeningHours(p.hours),
    description: p.description || undefined };
}
