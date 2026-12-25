// lib/searchIntent.js — hand-curated search phrases.
//
// "things to do" can never match a place name. These phrases resolve to pages
// that already exist, scoped to the city the reader selected (or named). A
// selected city with no such page falls back to the nearest covered city that
// has one. The model is not involved: a known phrase never spends a request.

import { LANDING_CITIES } from "./landingCities.js";
import { parseMomentConstraints } from "./searchConstraints.js";
import { resolveSearchCity, nearest } from "./searchCity.js";

export { resolveSearchCity };

function pageCity(city) {
  if (city.landing) return { ...city, fallback: false };
  const landing = nearest(LANDING_CITIES, city.lat, city.lng);
  return { ...landing, fallback: true, selectedName: city.name, selectedSlug: city.slug };
}

function cityQuery(name) {
  return `?city=${encodeURIComponent(name)}`;
}

// Longer phrases first so "things to do with kids" does not collapse into "things to do".
const PHRASES = [
  { phrases: ["things to do with kids", "kids activities", "kid friendly", "with the kids", "with my kids", "family friendly things to do", "family friendly activities", "family friendly"], id: "family" },
  { phrases: ["things to do", "what to do", "stuff to do", "what should i do", "activities", "top tourist attractions", "tourist attractions", "attractions", "things to see"], id: "things-to-do" },
  { phrases: ["date night ideas", "date night", "romantic night", "romantic dinner", "anniversary dinner", "night out for two", "romantic", "anniversary"], id: "date-night" },
  { phrases: ["cheap eats", "cheap food", "budget eats", "inexpensive food", "on a budget", "cheap dinner"], id: "budget" },
  { phrases: ["rainy day ideas", "rainy day", "indoor activities", "indoor things to do", "things to do indoors"], id: "rainy" },
  { phrases: ["family fun", "family day", "for kids", "family", "kids"], id: "family" },
  { phrases: ["nightlife", "night life", "bars tonight", "night out"], id: "nightlife" },
  { phrases: ["brunch", "breakfast"], id: "brunch" },
  { phrases: ["dinner spots", "dinner"], id: "dinner" },
  { phrases: ["ice cream", "gelato", "desserts", "dessert"], id: "dessert" },
  { phrases: ["parks", "park", "outdoors", "trails", "nature"], id: "parks" },
  { phrases: ["beaches", "beach"], id: "beaches" },
  { phrases: ["halloween", "spooky", "haunted"], id: "halloween" },
  { phrases: ["christmas things to do", "christmas activities", "christmas events", "christmas lights", "holiday lights", "christmas"], id: "christmas" },
  { phrases: ["coupons", "coupon", "deals", "discounts"], id: "coupons" },
  { phrases: ["what's on", "whats on", "this weekend", "events"], id: "events" },
  { phrases: ["guides", "guide"], id: "guides" },
];

const PHRASE_INDEX = PHRASES
  .flatMap((row) => row.phrases.map((phrase) => ({ phrase, id: row.id })))
  .sort((a, b) => b.phrase.length - a.phrase.length);

function landingPath(cat, city) {
  const page = pageCity(city);
  const href = `/${cat}/${page.slug}`;
  const titleCity = page.name;
  const secondary = page.fallback
    ? `Page · nearest covered city to ${page.selectedName}`
    : `Page · ${page.name}, ${page.state}`;
  return { href, titleCity, secondary, pageSlug: page.slug, fallback: page.fallback === true };
}

function intentResult(id, city) {
  if (id === "things-to-do" || id === "rainy") {
    const page = landingPath("things-to-do", city);
    const rainy = id === "rainy";
    return {
      kind: "page",
      title: rainy ? `Rainy day in ${page.titleCity}` : `Things to do in ${page.titleCity}`,
      href: page.href,
      secondary: rainy ? `Page · indoor plans · ${page.secondary.replace(/^Page · /, "")}` : page.secondary,
      city_slug: page.pageSlug,
      fallback: page.fallback,
      lead: true,
    };
  }
  if (id === "date-night") {
    return { kind: "page", title: `Date night in ${city.name}`, href: `/date-night${cityQuery(city.name)}`, secondary: `Page · ${city.name}, ${city.state}`, city_slug: city.slug, lead: true };
  }
  if (id === "budget") {
    return { kind: "page", title: `Cheap eats in ${city.name}`, href: `/budget${cityQuery(city.name)}`, secondary: `Page · ${city.name}, ${city.state}`, city_slug: city.slug, lead: true };
  }
  if (id === "family") {
    return { kind: "page", title: `Family things to do in ${city.name}`, href: `/family${cityQuery(city.name)}`, secondary: `Page · ${city.name}, ${city.state}`, city_slug: city.slug, lead: true };
  }
  if (id === "nightlife") {
    const page = landingPath("nightlife", city);
    return { kind: "page", title: `Nightlife in ${page.titleCity}`, href: page.href, secondary: page.secondary, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "brunch") {
    const page = landingPath("restaurants", city);
    return { kind: "page", title: `Brunch in ${page.titleCity}`, href: page.href, secondary: `Page · breakfast and brunch · ${page.titleCity}`, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "dinner") {
    const page = landingPath("restaurants", city);
    return { kind: "page", title: `Dinner in ${page.titleCity}`, href: page.href, secondary: `Page · dinner restaurants · ${page.titleCity}`, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "dessert") {
    const page = landingPath("restaurants", city);
    return { kind: "page", title: `Desserts & ice cream in ${page.titleCity}`, href: page.href, secondary: `Page · desserts and ice cream · ${page.titleCity}`, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "parks") {
    const page = landingPath("things-to-do", city);
    return { kind: "page", title: `Parks & outdoors in ${page.titleCity}`, href: page.href, secondary: `Page · parks and outdoors · ${page.titleCity}`, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "beaches") {
    const page = landingPath("beaches", city);
    return { kind: "page", title: `Beaches in ${page.titleCity}`, href: page.href, secondary: page.secondary, city_slug: page.pageSlug, fallback: page.fallback, lead: true };
  }
  if (id === "halloween") {
    return { kind: "page", title: "Halloween in Florida", href: "/halloween-in-florida", secondary: `Page · Halloween${city ? ` · ${city.name}` : ""}`, city_slug: city && city.slug, lead: true };
  }
  if (id === "christmas") {
    return { kind: "page", title: "Christmas in Florida", href: "/christmas-in-florida", secondary: `Page · Christmas${city ? ` · ${city.name}` : ""}`, city_slug: city && city.slug, lead: true };
  }
  if (id === "coupons") {
    return { kind: "page", title: `Coupons in ${city.name}`, href: "/coupons", secondary: `Coupon · ${city.name}, ${city.state}`, city_slug: city.slug, lead: true };
  }
  if (id === "events") {
    const page = pageCity(city);
    return { kind: "page", title: `Events in ${page.name}`, href: `/events/${page.slug}/this-weekend`, secondary: page.fallback ? `Event · nearest covered city to ${page.selectedName}` : `Event · ${page.name}, ${page.state}`, city_slug: page.slug, fallback: page.fallback, lead: true };
  }
  if (id === "guides") {
    return { kind: "page", title: "Wayfind guides", href: "/guides", secondary: "Guide", lead: true };
  }
  return null;
}

/**
 * Exact phrase, leading modifier + phrase, or multi-constraint moment intent
 * after the city and edge filler words are peeled off.
 * Returns { recognized, phrase, result, constraints, ... }.
 */
export function resolveSearchIntent(query, { lat, lng } = {}) {
  const { city, text } = resolveSearchCity({ query, lat, lng });
  const moment = parseMomentConstraints(text);
  const exact = PHRASE_INDEX.find((row) => row.phrase === text);
  const peeled = exact ? null : peelModifiers(text);
  const hit = exact || (peeled && peeled.hit) || (moment.intentId ? { phrase: moment.phrase, id: moment.intentId } : null);
  if (!hit) return { recognized: false, phrase: null, id: null, text, city, result: null, free: false, constraints: moment.constraints };
  const free = !!(peeled && peeled.free) || !!moment.free;
  const result = intentResult(hit.id, city);
  return { recognized: !!result, phrase: hit.phrase, id: hit.id, text, city, result, free, constraints: moment.constraints };
}

// 2026-11-11, real visitors (PostHog search_outcome, 30 days): "free things to
// do in sarasota" (6 searches, 4 people), "free things to do in orlando" and
// "top tourist attractions in orlando" came back empty while "things to do in
// sarasota" had a page and cards. A leading modifier broke the exact phrase
// match. Peel ONLY these words, and only when what remains is a known phrase,
// so "free" never makes an arbitrary query recognized: "free things to do in
// gastonia" stays unrecognized because Gastonia is not a covered city and the
// remainder "things to do in gastonia" is not a phrase.
const QUALITY_MODIFIERS = new Set(["best", "top", "fun", "great", "cool"]);
// "free" changes what may be shown (searchCards / unifiedSearch keep only
// rows with evidence of being free), so it is accepted only where a free
// answer is meaningful.
const FREE_INTENTS = new Set(["things-to-do", "family", "events", "beaches"]);

function peelModifiers(text) {
  const parts = String(text || "").split(" ").filter(Boolean);
  let free = false;
  while (parts.length > 1) {
    const word = parts[0];
    if (word === "free") free = true;
    else if (!QUALITY_MODIFIERS.has(word)) break;
    parts.shift();
  }
  const rest = parts.join(" ");
  if (!rest || rest === text) return null;
  const hit = PHRASE_INDEX.find((row) => row.phrase === rest);
  if (!hit) return null;
  if (free && !FREE_INTENTS.has(hit.id)) return null;
  return { hit, free };
}

export const SEARCH_INTENT_PHRASES = Object.freeze(PHRASE_INDEX.map((row) => row.phrase));
