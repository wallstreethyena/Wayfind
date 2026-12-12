// lib/grandOpeningsSeo.js — server-only SEO metadata, structured data, and
// internal hub cross-links for /grand-openings and /grand-openings/[slug].
//
// Kept separate from lib/grandOpenings.js so client bundles (GrandOpeningRails)
// never import SEO/slug helpers. Every field is built strictly from verified
// fields on the opening entry (no invented dates, prices, or addresses).
import { fitSeoTitle } from "./seoTitleFit.js";
import {
  GRAND_OPENINGS_PATH,
  grandOpeningSchema,
  longDay,
  openedLong,
  openingHeadline,
  openingPath,
  openingState,
} from "./grandOpenings.js";
import { LANDING_CITIES } from "./landingCities.js";

export const GRAND_OPENINGS_HUB_TITLE = "Florida Grand Openings: Just Opened & Coming Soon";
export const GRAND_OPENINGS_HUB_DESCRIPTION =
  "New restaurants, stores and attractions just opened or coming soon in Tampa Bay, Sarasota, Bradenton, Orlando and Southwest Florida with dates.";

// Published evergreen city hubs outside LANDING_CITIES (mirrors test-valentines
// & test-seo-loop-q1-2027 without importing lib/evergreenCities.js directly).
const PUBLISHED_EVERGREEN_HUBS = Object.freeze({
  restaurants: new Set(["st-petersburg", "naples", "fort-myers", "jacksonville", "st-augustine"]),
  "things-to-do": new Set(["st-petersburg", "naples", "fort-myers", "jacksonville", "clearwater", "crystal-river", "gainesville"]),
});

const AREA_FALLBACK_CITY = Object.freeze({
  manatee: "bradenton",
  sarasota: "sarasota",
  tampa: "tampa",
  pinellas: "st-petersburg",
  orlando: "orlando",
  swfl: "naples",
});

const CITY_SLUG_OVERRIDES = Object.freeze({
  "st. pete": "st-petersburg",
  "st pete": "st-petersburg",
  "st. petersburg": "st-petersburg",
  "saint petersburg": "st-petersburg",
  "lakewood ranch": "lakewood-ranch",
  "fort myers": "fort-myers",
  "anna maria": "anna-maria-island",
  "anna maria island": "anna-maria-island",
  "siesta key": "siesta-key",
  "longboat key": "longboat-key",
  "heritage harbour": "bradenton",
  "university park": "sarasota",
  "winter park": "orlando",
  "kissimmee": "orlando",
  "wesley chapel": "tampa",
  "lutz": "tampa",
  "brandon": "tampa",
  "riverview": "tampa",
  "dunedin": "clearwater",
  "largo": "clearwater",
  "palm harbor": "clearwater",
  "bonita springs": "naples",
  "estero": "fort-myers",
  "cape coral": "fort-myers",
});

const CITY_DISPLAY = Object.freeze({
  "st-petersburg": "St. Petersburg",
  "lakewood-ranch": "Lakewood Ranch",
  "fort-myers": "Fort Myers",
  "anna-maria-island": "Anna Maria Island",
  "siesta-key": "Siesta Key",
  "longboat-key": "Longboat Key",
});

const STOPWORDS = new Set(["and", "or", "for", "with", "to", "in", "on", "of", "at", "by", "from", "the", "a", "an", "as", "into", "plus"]);

function cleanSentence(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

function fitDescription(text, max = 155) {
  const t = cleanSentence(text);
  if (!t) return "";
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (lastSentence >= 115) return cut.slice(0, lastSentence + 1).trim();
  const lastClause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "), cut.lastIndexOf(": "));
  if (lastClause >= 120) {
    const clause = cut.slice(0, lastClause).trim().replace(/[.,;:\-–—]+$/, "");
    if (clause.length >= 115) return clause + ".";
  }
  const candidate = t.slice(0, max - 1);
  let boundary = /\s/.test(t[max - 1]) ? candidate.length : candidate.lastIndexOf(" ");
  let base = boundary > 0 ? candidate.slice(0, boundary).trim() : candidate.trim();
  const words = base.split(" ");
  while (words.length > 4 && STOPWORDS.has(words[words.length - 1].toLowerCase().replace(/[.,;:!?]+$/, ""))) {
    words.pop();
  }
  base = words.join(" ").replace(/[.,;:\-–—]+$/, "");
  return base ? base + "…" : "";
}

/**
 * Search-ready <title> (<=60 chars, zero dashes) for /grand-openings/[slug].
 * Preserves visible H1 (openingHeadline) on the page.
 */
export function grandOpeningSearchTitle(entry, today) {
  const state = openingState(entry, today) || (entry.status === "open" ? "open" : "soon");
  const full = openingHeadline(entry, today);
  const verb = state === "soon" ? "Opening Soon" : "Now Open";
  return fitSeoTitle([
    full,
    `${entry.name}: ${verb} in ${entry.city}`,
    `${entry.name} (${entry.city}): ${verb}`,
    `${entry.name} in ${entry.city}`,
    entry.name,
  ], { budget: 50 });
}

/**
 * Search-ready <meta description> in 120..155 chars using only verified facts
 * on `entry` (what, city, opening day/target).
 */
export function grandOpeningMetaDescription(entry, today) {
  const what = cleanSentence(entry?.what || "");
  if (!what) return "";
  if (what.length >= 120 && what.length <= 155) return what;
  if (what.length > 155) return fitDescription(what, 155);

  const state = openingState(entry, today) || (entry.status === "open" ? "open" : "soon");
  const base = what.replace(/[.!?]+$/, "") + ".";
  const city = cleanSentence(entry.city);
  const whenPart = state === "soon"
    ? (entry.opensOn ? `Opening ${longDay(entry.opensOn)}` : entry.openingTarget ? `Opening ${entry.openingTarget}` : "Coming soon")
    : (openedLong(entry) ? `Opened ${openedLong(entry)}` : "Now open");
  const candidates = [
    `${base} ${whenPart} in ${city}, FL: opening story, location and details on Wayfind.`,
    `${base} ${whenPart} in ${city}, FL: opening dates and location on Wayfind.`,
    `${base} ${whenPart} in ${city}, FL. See the opening details on Wayfind.`,
    `${base} ${whenPart} in ${city}, FL on Wayfind.`,
    `${base} Opening details for ${city}, FL on Wayfind.`,
  ];
  const exact = candidates.find((c) => c.length >= 120 && c.length <= 155);
  if (exact) return exact;
  const under = candidates.find((c) => c.length <= 155);
  return under || fitDescription(candidates[0], 155);
}

/**
 * Structured schema.org PostalAddress built strictly from `entry.address` and
 * `entry.city` (never raw strings).
 */
export function grandOpeningPostalAddress(entry) {
  const raw = cleanSentence(entry?.address || "");
  const out = { "@type": "PostalAddress", addressRegion: "FL", addressCountry: "US" };
  if (raw) {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      out.streetAddress = parts[0];
    } else if (/^\d/.test(raw)) {
      out.streetAddress = raw;
    }
    const zipMatch = raw.match(/\b(\d{5}(?:-\d{4})?)\b/);
    if (zipMatch) out.postalCode = zipMatch[1];
  }
  if (entry?.city) out.addressLocality = entry.city;
  return out;
}

/**
 * BreadcrumbList for /grand-openings hub.
 */
export function grandOpeningsHubBreadcrumb(siteUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Grand Openings in Florida", item: siteUrl + GRAND_OPENINGS_PATH },
    ],
  };
}

/**
 * CollectionPage for /grand-openings hub (paired with grandOpeningsHubSchema ItemList).
 */
export function grandOpeningsHubCollection(siteUrl) {
  const url = siteUrl + GRAND_OPENINGS_PATH;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url,
    url,
    name: GRAND_OPENINGS_HUB_TITLE,
    description: GRAND_OPENINGS_HUB_DESCRIPTION,
    isPartOf: { "@type": "WebSite", name: "Wayfind", url: siteUrl },
  };
}

/**
 * Enhanced Article + BreadcrumbList schema graph for /grand-openings/[slug].
 * Preserves grandOpeningSchema() citation & fields while upgrading `about.address`
 * to structured PostalAddress and adding BreadcrumbList + licensed photo image.
 */
export function grandOpeningStorySchemas(entry, siteUrl, today) {
  const article = grandOpeningSchema(entry, siteUrl);
  const url = siteUrl + openingPath(entry.slug);
  const absImg = entry.photo && entry.photo.src
    ? (/^https?:/.test(entry.photo.src) ? entry.photo.src : siteUrl + entry.photo.src)
    : null;
  const enhancedArticle = {
    ...article,
    headline: openingHeadline(entry, today),
    description: grandOpeningMetaDescription(entry, today),
    ...(absImg ? { image: absImg } : {}),
    about: {
      ...article.about,
      address: grandOpeningPostalAddress(entry),
    },
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Grand Openings", item: siteUrl + GRAND_OPENINGS_PATH },
      { "@type": "ListItem", position: 3, name: entry.name, item: url },
    ],
  };
  return [enhancedArticle, breadcrumb];
}

function hasPublishedHub(cat, citySlug) {
  const c = LANDING_CITIES[citySlug];
  if (c && c.state === "FL") return true;
  return Boolean(PUBLISHED_EVERGREEN_HUBS[cat] && PUBLISHED_EVERGREEN_HUBS[cat].has(citySlug));
}

function displayCityName(slug) {
  if (CITY_DISPLAY[slug]) return CITY_DISPLAY[slug];
  if (LANDING_CITIES[slug]) return LANDING_CITIES[slug].name;
  return slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

/**
 * Verified published Wayfind city & planning hub links for an opening story page.
 * Never returns an unpublished or 404 route.
 */
export function grandOpeningCityHubLinks(entry) {
  const rawCity = String(entry?.city || "").trim().toLowerCase();
  const slug = CITY_SLUG_OVERRIDES[rawCity]
    || rawCity.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    || AREA_FALLBACK_CITY[entry?.area]
    || null;
  const resolved = slug && (hasPublishedHub("things-to-do", slug) || hasPublishedHub("restaurants", slug))
    ? slug
    : AREA_FALLBACK_CITY[entry?.area] || null;
  const links = [];
  if (resolved) {
    const label = displayCityName(resolved);
    if (hasPublishedHub("restaurants", resolved)) {
      links.push({ href: `/restaurants/${resolved}`, label: `Restaurants in ${label}` });
    }
    if (hasPublishedHub("things-to-do", resolved)) {
      links.push({ href: `/things-to-do/${resolved}`, label: `Things to do in ${label}` });
    }
  }
  links.push(
    { href: "/florida/this-weekend", label: "This weekend in Florida" },
    { href: "/guides", label: "Florida travel guides" },
  );
  return links;
}
