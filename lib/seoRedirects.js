// lib/seoRedirects.js — permanent (301) SEO consolidation redirects (2026-12-07).
//
// Pure, standalone module (no React, no Next server APIs, no I/O) so both
// next.config.js (edge redirects) and app/sitemap.js + app/llms.txt/route.js
// (excluding redirected URLs from crawl/AI feeds) share ONE source of truth.

/**
 * Landlocked inland Florida cities that must not publish a /beaches/[city]
 * landing page. Visitors and crawlers are routed to the regional
 * /best-beaches/[metro] hub instead.
 */
export const LANDLOCKED_BEACH_CITIES = Object.freeze(
  new Set(["orlando", "parrish", "ellenton", "lakewood-ranch", "gainesville"])
);

/**
 * Permanent consolidation redirects eliminating landlocked beach pages,
 * duplicate city/town overview guides, and year-stamped -2026 seasonal guides
 * that cannibalize permanent year-free evergreen hubs.
 */
export const SEO_CONSOLIDATION_REDIRECTS = Object.freeze([
  // The program was renamed. Both slugs resolved to the same library ID,
  // room and Jan 5 start. Retain the old shared address as a single hop.
  Object.freeze({
    source: "/events/nearby/national-alliance-on-mental-illness-nami-art-therapy--lib_LibCal1483418083062",
    destination: "/events/nearby/national-alliance-on-mental-illness-nami-mindful-meet-ups-cr--lib_LibCal1483418083062",
    permanent: true,
  }),
  // 1. Landlocked /beaches/[city] -> regional /best-beaches/[metro]
  Object.freeze({ source: "/beaches/orlando", destination: "/best-beaches/orlando", permanent: true }),
  Object.freeze({ source: "/beaches/parrish", destination: "/best-beaches/manatee-sarasota", permanent: true }),
  Object.freeze({ source: "/beaches/ellenton", destination: "/best-beaches/manatee-sarasota", permanent: true }),
  Object.freeze({ source: "/beaches/lakewood-ranch", destination: "/best-beaches/manatee-sarasota", permanent: true }),

  // 2. Duplicate city/town overview guides -> canonical /things-to-do/[city]
  Object.freeze({ source: "/guides/things-to-do-in-sarasota-florida", destination: "/things-to-do/sarasota", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-bradenton-florida", destination: "/things-to-do/bradenton", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-ellenton-florida", destination: "/things-to-do/ellenton", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-palmetto-florida", destination: "/things-to-do/palmetto", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-lakewood-ranch-florida", destination: "/things-to-do/lakewood-ranch", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-cortez-florida", destination: "/things-to-do/cortez", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-longboat-key-florida", destination: "/things-to-do/longboat-key", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-venice-florida", destination: "/things-to-do/venice", permanent: true }),
  Object.freeze({ source: "/guides/things-to-do-in-miami-florida", destination: "/things-to-do/miami", permanent: true }),

  // 3. Year-stamped -2026 holiday guides -> permanent year-free seasonal hubs
  Object.freeze({ source: "/guides/florida-christmas-boat-parades-2026", destination: "/christmas-in-florida/boat-parades", permanent: true }),
  Object.freeze({ source: "/guides/florida-nutcracker-and-holiday-shows-2026", destination: "/christmas-in-florida/nutcracker", permanent: true }),
  Object.freeze({ source: "/guides/florida-snow-and-ice-2026", destination: "/christmas-in-florida/snow", permanent: true }),
  Object.freeze({ source: "/guides/florida-christmas-markets-and-towns-2026", destination: "/christmas-in-florida/christmas-markets", permanent: true }),
  Object.freeze({ source: "/guides/florida-santa-and-christmas-trains-2026", destination: "/christmas-in-florida/christmas-trains", permanent: true }),
  Object.freeze({ source: "/guides/free-christmas-lights-florida-2026", destination: "/christmas-in-florida/free", permanent: true }),
  Object.freeze({ source: "/guides/florida-holiday-nights-out-2026", destination: "/christmas-in-florida/light-shows", permanent: true }),
  Object.freeze({ source: "/guides/florida-new-years-eve-2026", destination: "/new-years-in-florida", permanent: true }),

  // 4. Retired place slugs -> the place's current slug
  // 2026-12-17: the Pop's Sunset Grill card moved from Google's "Driftage LLC"
  // company pin to the restaurant listing (the Best Seafood 2026 winner).
  Object.freeze({ source: "/places/driftage-nokomis", destination: "/places/pops-sunset-grill-nokomis", permanent: true }),
]);

const REDIRECT_BY_SOURCE = new Map(
  SEO_CONSOLIDATION_REDIRECTS.map((r) => [r.source, r.destination])
);

export const SEO_REDIRECT_SOURCES = Object.freeze(new Set(REDIRECT_BY_SOURCE.keys()));

/** Next.js redirects() array for next.config.js. */
export function seoConsolidationRedirects() {
  return SEO_CONSOLIDATION_REDIRECTS.map((r) => ({ ...r }));
}

function normalizePath(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  try {
    if (/^https?:\/\//i.test(raw)) return new URL(raw).pathname.replace(/\/+$/, "") || "/";
  } catch {
    return "";
  }
  const withoutHash = raw.split("#")[0].split("?")[0];
  return withoutHash.length > 1 ? withoutHash.replace(/\/+$/, "") : withoutHash;
}

/** True when `pathOrUrl` is permanently consolidated via seoConsolidationRedirects(). */
export function isSeoRedirectedPath(pathOrUrl) {
  return REDIRECT_BY_SOURCE.has(normalizePath(pathOrUrl));
}

/** Canonical destination path for a redirected source, or null. */
export function seoRedirectDestination(pathOrUrl) {
  return REDIRECT_BY_SOURCE.get(normalizePath(pathOrUrl)) || null;
}
