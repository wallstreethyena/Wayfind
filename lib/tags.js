// v2.0 trust layer: one primary identity per place, and a category
// compatibility map that hard-gates which badges may show. This sits ON TOP of
// the evidence gates in experienceBadges (v1.9): a tag must pass BOTH evidence
// and compatibility. Pure module, no dependencies, unit-tested by fixtures.

const T = (types) => (types || []).map((x) => String(x).toLowerCase());
const PARK_PRIMARY_TYPES = new Set(["park", "city_park", "state_park", "national_park"]);
const AMUSEMENT_TYPES = new Set(["amusement_park", "theme_park", "water_park"]);

// Splash pads and playgrounds can give a city park secondary amusement
// types. The park's own primary type identifies the place.
export function placeIdentityTypes(types, primaryType) {
  const primary = String(primaryType || "").toLowerCase();
  if (!PARK_PRIMARY_TYPES.has(primary)) return types;
  return [...new Set([primary, ...types.filter((type) => !AMUSEMENT_TYPES.has(String(type).toLowerCase()))])];
}

// One clear primary identity. Precedence matters: explicit strong identities
// (hotel, theme park, museum, park) win over generic tourist_attraction, and a
// restaurant with a tourist_attraction tag stays dining (T-Rex Cafe).
export function resolveIdentity(types, isEvent) {
  if (isEvent) return "event";
  const t = T(types);
  const has = (...k) => k.some((x) => t.includes(x));
  const hasPart = (s) => t.some((x) => x.includes(s));
  if (has("lodging", "hotel", "motel", "resort_hotel", "bed_and_breakfast", "guest_house")) return "hotel";
  if (has("amusement_park", "theme_park", "water_park")) return "themePark";
  if (has("zoo", "aquarium")) return "attraction";
  if (has("museum", "art_gallery")) return "museum";
  if (has("park", "city_park", "national_park", "state_park", "botanical_garden", "hiking_area", "campground", "natural_feature", "garden", "beach", "rv_park")) return "park";
  if (hasPart("_restaurant") || has("restaurant", "meal_takeaway", "meal_delivery", "food_court", "deli", "diner")) return "dining";
  if (has("cafe", "coffee_shop", "bakery", "ice_cream_shop", "tea_house", "juice_shop", "donut_shop", "dessert_shop")) return "dining";
  if (has("bar", "night_club", "pub", "wine_bar", "brewery", "brewpub", "cocktail_bar")) return "dining";
  // v4.15: tours and experiences are their own identity. A tiki cruise and a
  // city park both used to land in "attraction", which let parks surface as
  // "more like this" for tours. Checked before tourist_attraction because tour
  // operators usually carry both types.
  if (has("tour_agency", "travel_agency", "tour_operator", "boat_tour_agency")) return "tour";
  if (has("spa", "massage", "wellness_center", "sauna", "yoga_studio")) return "spa";
  if (has("tourist_attraction", "bowling_alley", "movie_theater", "casino", "performing_arts_theater", "stadium", "arena", "event_venue", "concert_hall")) return "attraction";
  if (has("shopping_mall", "market", "department_store", "store", "shopping_center") || hasPart("_store")) return "shopping";
  return "unknown";
}

// Which badge keys are compatible with each identity. Anything not listed is
// blocked for that identity regardless of evidence.
export const ALLOW = {
  // v8.24 — "datenight" joins dining only: the tag's evidence (restaurant
  // identity + price/room, IconicPlaceCard.experienceTags) already restricts
  // it to dining rooms; the identity gate here is the second lock.
  dining: ["gem", "value", "localfav", "bestof", "waterfront", "rooftop", "romantic", "datenight", "livemusic", "outdoor", "groups", "dog", "family", "instagram", "cocktails", "wine", "beer", "sports", "coffee", "breakfast", "lunch", "dinner", "quickbites", "pizza", "sushi", "steak", "seafood", "burgers", "mexican", "italian", "dessert", "entertainment"],
  themePark: ["family", "entertainment", "instagram", "waterfront", "localfav", "bestof"],
  attraction: ["family", "entertainment", "instagram", "outdoor", "waterfront", "gem", "value", "localfav", "bestof", "livemusic"],
  museum: ["museum", "family", "instagram", "gem", "value", "localfav", "bestof"],
  park: ["nature", "outdoor", "family", "instagram", "dog", "waterfront", "gem", "localfav", "bestof"],
  tour: ["family", "entertainment", "instagram", "outdoor", "waterfront", "gem", "value", "localfav", "bestof"],
  spa: ["romantic", "gem", "value", "localfav", "bestof", "instagram"],
  hotel: ["waterfront", "rooftop", "romantic", "instagram", "family", "gem", "value", "localfav", "bestof"],
  shopping: ["family", "instagram", "entertainment", "gem", "value", "localfav", "bestof"],
  event: ["livemusic", "family", "instagram"],
  unknown: ["gem", "value", "localfav", "bestof", "instagram", "waterfront"],
};

// Gate a candidate key list by identity. Returns what shows and what was
// blocked, each block with its deterministic reason (debug audit uses this).
export function filterAllowed(identity, keys) {
  const allow = new Set(ALLOW[identity] || ALLOW.unknown);
  const shown = [];
  const blocked = [];
  for (const k of keys || []) {
    if (allow.has(k)) shown.push(k);
    else blocked.push({ key: k, reason: "not compatible with " + identity });
  }
  return { shown, blocked };
}

// True park-admission cue: only actual theme/amusement/water parks. A
// restaurant at Disney Springs (dining), the Springs itself (attraction with
// shopping types), or a free municipal splash pad / city park tagged with both
// "park" and "water_park" never triggers it.
export function requiresParkAdmission(types) {
  const t = T(types);
  if (t.includes("amusement_park") || t.includes("theme_park")) return true;
  if (t.includes("water_park") && !t.includes("park") && !t.includes("city_park") && !t.includes("playground")) return true;
  return false;
}

// Venue-appropriate label for the review-grounded highlights section.
export function sectionLabel(identity) {
  if (identity === "dining") return "What to order";
  if (identity === "park") return "What to see";
  if (identity === "event") return "Know before you go";
  return "Don't miss";
}

// Venue-name evidence only: a skyline is a view or brand, not a rooftop.
export function hasRooftopName(name) {
  return /\b(rooftop|roof top|roof deck|sky bar|skybar)\b/i.test(String(name || ""));
}
