// lib/reserveArea.js: reads the city and the cuisine out of a typed table request, for the Book a table chat.
//
// Why (2026-12-10 audit): "Italian in Sarasota tonight around 7 for two" was searched as a restaurant NAME.
// The name search has no location, so it listed every place with "Italian" in its name, statewide (Kissimmee,
// Lake Buena Vista, Altamonte Springs, The Villages). A cuisine with a city is a browse near that city, and a
// name with a city ("Marina Jack in Sarasota") is that name, looked up near that city.
//
// Pure, no network. Cities come from the covered-city table that search and the feed already use, so a city
// is matched by its whole name or a known alias ("st pete"), never by a guess.
import { COVERED_CITIES, cityNameForms, normalizeCityText } from "./landingCities.js";

// The cuisine words the inventory files restaurants under (lib/cuisine.js ALL_CUISINES, the values stored in
// wf_inventory.cuisines), plus the plain words people type for them. A phrase counts as a cuisine only when
// nothing but these words and filler is left. scripts/test-reserve-area.mjs checks every value is a real cuisine.
export const RESERVE_CUISINE_WORDS = Object.freeze({
  italian: "italian", mexican: "mexican", cuban: "cuban", seafood: "seafood", steak: "steakhouse",
  steakhouse: "steakhouse", steakhouses: "steakhouse", sushi: "sushi", japanese: "japanese", thai: "thai",
  chinese: "chinese", indian: "indian", greek: "greek", french: "french", spanish: "spanish", pizza: "pizza",
  bbq: "barbecue", barbecue: "barbecue", mediterranean: "mediterranean", vegan: "vegan", vegetarian: "vegetarian",
  burger: "burgers", burgers: "burgers", american: "american", korean: "korean", vietnamese: "vietnamese",
  caribbean: "caribbean", peruvian: "peruvian", lebanese: "lebanese", turkish: "turkish", ramen: "ramen",
  jamaican: "jamaican", colombian: "colombian", brazilian: "brazilian", argentine: "argentine",
});
const CUISINE_WORDS = RESERVE_CUISINE_WORDS;
const FILLER = new Set([
  "a", "an", "the", "some", "good", "nice", "great", "best", "food", "restaurant", "restaurants", "place", "places",
  "spot", "spots", "dinner", "lunch", "joint", "house", "cuisine", "table", "for", "me", "us", "somewhere",
]);
const AREA_LEAD = /\b(?:in|near|around|by|at)\s+(?:downtown\s+)?$/i;

// Every whole-name form of every covered city, longest first so "west palm beach" wins over "palm beach".
const FORMS = Object.keys(COVERED_CITIES)
  .flatMap((slug) => cityNameForms(slug).map((form) => ({ form, slug })))
  .sort((a, b) => b.form.length - a.form.length);

/**
 * The covered city a request names after "in", "near", "around", "by" or "at": { slug, name, lat, lng } or null.
 * "Italian in Sarasota tonight" → Sarasota. A city word inside a restaurant name ("Tampa Bay Brewing") is not
 * an area, because nothing says "in" before it.
 */
export function reserveAreaFromText(text) {
  const t = ` ${normalizeCityText(text).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ")} `;
  for (const { form, slug } of FORMS) {
    const at = t.indexOf(` ${form} `);
    if (at < 0) continue;
    const before = t.slice(0, at + 1);
    if (!AREA_LEAD.test(before.trimEnd() + " ")) continue;
    const city = COVERED_CITIES[slug];
    return { slug, name: city.name, lat: city.lat, lng: city.lng, form };
  }
  return null;
}

/** A restaurant phrase with its trailing "in <city>" (and "in <city>, FL") taken off. */
export function stripReserveArea(phrase, area) {
  const s = String(phrase || "").trim();
  if (!s || !area) return s;
  // Token by token, so "Bern's in St. Petersburg" keeps its apostrophe: only the area tail is dropped.
  const tokens = s.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  const key = (tok) => normalizeCityText(tok).replace(/[^a-z0-9]/g, "");
  const formTokens = area.form.split(" ");
  for (let i = 0; i < tokens.length; i += 1) {
    if (!/^(?:in|near|around|by|at)$/i.test(key(tokens[i]))) continue;
    let j = i + 1;
    if (key(tokens[j] || "") === "downtown") j += 1;
    if (formTokens.every((f, k) => key(tokens[j + k] || "") === f)) return tokens.slice(0, i).join(" ").trim();
  }
  return s;
}

/** The cuisine a phrase asks for when the phrase is only a cuisine ("italian", "Italian food", "a sushi place"). */
export function reserveCuisineOnly(phrase) {
  const words = String(phrase || "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  let cuisine = null;
  for (const w of words) {
    if (FILLER.has(w)) continue;
    const c = CUISINE_WORDS[w];
    if (!c || (cuisine && cuisine !== c)) return null;
    cuisine = c;
  }
  return cuisine;
}
