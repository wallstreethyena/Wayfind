// lib/placeKinds.js — lightweight multi-identity place classifier shared by
// place cards, share buttons, and lib/dateInvite.js.
//
// Extracted from lib/dateInvite.js so pages that only classify a place at
// share time (home, guides, events, intent pages, detail sheet) do not pull
// the full 37 KB date-invite payload/copy module into their first-load JS.
// Safari <16.4 safe: zero regex lookbehinds.

const cut = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

const KIND_RULES = [
  ["bite",    /\b(caf[eé]s?|coffee|espresso|bakery|bakeries|bagels?|donuts?|doughnuts?|deli|breakfast|brunch|diner|creamery|ice cream|gelato|juice|smoothie|taqueria|pizzeria|sandwich(es)?|sweets)\b/i],
  ["tonight", /\b(bars?|pubs?|tavern|lounge|cocktails?|brewery|brewing|taproom|speakeasy|nightclub|night club|distillery|beer|wine)\b/i],
  ["dinner",  /\b(restaurants?|steak ?house|grill(e|house)?|kitchen|bistro|trattoria|osteria|ristorante|sushi|seafood|chophouse|supper|dining)\b/i],
  ["hidden",  /\b(museums?|galler(y|ies)|gardens?|parks?|preserve|trails?|zoo|aquarium|theat(er|re)|observatory|historic|springs?|island|sanctuary|lighthouse)\b/i],
];

const TYPE_RULES = [
  ["bite",    /\b(cafe|coffee_shop|bakery|breakfast_restaurant|brunch_restaurant|ice_cream_shop|sandwich_shop|donut_shop|juice_shop|fast_food|meal_takeaway)\b/i],
  ["tonight", /\b(bar|night_club|brewery|liquor_store|wine_bar|pub)\b/i],
  ["dinner",  /\b(restaurant|fine_dining|steak_house|seafood_restaurant|italian_restaurant|sushi_restaurant|meal_delivery)\b/i],
  ["hidden",  /\b(museum|art_gallery|park|tourist_attraction|zoo|aquarium|garden|hiking_area|beach|national_park)\b/i],
];

/** EVERY identity a place has, most specific first. Empty when we cannot tell. */
export function kindsForPlace(place) {
  const p = place || {};
  const name = cut(typeof p === "string" ? p : (p.name || p.title || ""), 80);
  const out = [];
  // NAME FIRST. A place called "Keke's Breakfast Cafe" is a breakfast place
  // whatever Google's type array says, and half the callers have no type array.
  for (const [id, rx] of KIND_RULES) if (rx.test(name) && out.indexOf(id) < 0) out.push(id);
  if (out.length) return out.slice(0, 3);
  const types = []
    .concat(Array.isArray(p.types) ? p.types : [])
    .concat([p.type, p.primaryType, p.primary_type, p.category, p.primaryCategory])
    .filter(Boolean).join(" ");
  if (types) for (const [id, rx] of TYPE_RULES) if (rx.test(types) && out.indexOf(id) < 0) out.push(id);
  return out.slice(0, 3);
}

/** EVERY identity, in the comma-separated shape the invite payload expects. */
export function placeKinds(place) {
  return kindsForPlace(place).join(",");
}
