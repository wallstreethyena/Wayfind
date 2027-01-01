// lib/photoSurfaces.js — THE CANONICAL LIST OF EVERY PLACE-PHOTO SURFACE.
//
// WHY THIS EXISTS (2026-09-17). A one-off audit fixed 2,959 of 4,448 visible
// rail places with a script that hit production /api/photo once per missing
// place — but that audit only ever crawled /api/rails (22 LANDING_CITIES x 4
// dayparts) and app/api/theme-parks was never in its list. "Florida's Biggest
// Parks" — EPCOT included — sat blank the whole time, on a surface nobody was
// looking at. A photo-coverage tool that only knows about the surfaces its
// author remembered is exactly as blind as the thing it replaced.
//
// This file is the single place that answers "what can put a place's photo on
// screen, and how do I ask it for its places". scripts/check-photo-surface-registry.mjs
// (a GUARD) fails the build the day a new photo-rendering file ships without an
// entry here — the EPCOT hole becomes structurally impossible to repeat, not
// merely something a future audit might remember to re-check.
// scripts/photo-coverage-crawl.mjs (a network TOOL, not a guard) and
// app/api/cron/photo-warm/route.js (the self-healing cron) both walk this same
// list — one script, one truth, instead of three copies of "which surfaces
// exist" quietly drifting apart the way the rails-only audit did.
//
// SHAPE. Each entry:
//   id          stable slug, used as a key in crawl/warm output — never a UI label.
//   label       human label for reports.
//   components  file(s) (repo-relative) that render this surface's photo. This
//               is what scripts/check-photo-surface-registry.mjs cross-checks:
//               every app/ file it detects as photo-rendering must appear in
//               SOME surface's `components`, or in that guard's own EXEMPT list.
//   perCity     true when the surface is keyed by a LANDING_CITIES-shaped point
//               (lat/lng or a city/metro/town slug) and should be crawled once
//               per city. false for a statewide/mode-keyed or context-keyed
//               surface (theme parks' modes, a single index page, a per-item
//               detail page addressed by id/slug rather than by city).
//   endpoints   [] for a surface with nothing safe or practical to crawl (see
//               each entry's own comment for why) — that is a deliberate,
//               documented answer, not an oversight. Otherwise an array of
//               { path, params(city) => plain object of query params,
//                 extract(json) => [{placeId, photoRef, photo, name}] }.
//               `path` is a fixed string for a JSON API. For a page that has no
//               JSON API and must be crawled as rendered HTML (an SSR/ISR page
//               whose card markup already contains the exact /api/photo URL a
//               browser would request), `path` is instead a FUNCTION `(city) =>
//               string` returning the page path to fetch, and `params` returns
//               {} — extractPlaces() below already dispatches on the response
//               body's type (object -> structural walk, string -> HTML regex
//               scan), so the same `extract` default works for both shapes.
//               This is a deliberate, minimal extension of "path is a string,
//               params carries the per-city part" — most endpoints here are
//               plain query-param APIs where that split is exact; a handful of
//               organic pages have no JSON twin, and crawling their RENDERED
//               HTML is both the only option and exactly what a real reader's
//               browser does, so it costs nothing beyond an ordinary page view
//               (unlike hitting a metered search endpoint with novel params).
//   static      for a curated/hardcoded list with no per-city concept: a
//               function () => [{placeId, photoRef, photo, name}] reading the
//               module's own data directly. Present only when `endpoints` is [].
//
// CRAWL SAFETY. /api/deals, /api/experiences and /api/partner/menu-offers are
// same-origin-guarded by middleware.js/lib/apiGuard.js (anti-scraping, not a
// cost gate — see that file's own comments). isSameOrigin() explicitly allows
// a Referer/Origin fallback for clients that predate Sec-Fetch-Site, so
// scripts/photo-coverage-crawl.mjs and the warm cron both send
// `Referer: <baseUrl>/` when calling those three paths. This is not a bypass
// of anything — it is the same allowance the guard's own header documents for
// "older clients", used honestly by a same-origin operational tool. No
// endpoint here is a METERED provider proxy (/api/places/search and friends,
// the $735-incident surfaces) — those are deliberately never crawled with
// novel parameters; see "NO CRAWLABLE ENDPOINT" surfaces below for how their
// card-rendering files are still covered.
import { LANDING_CITIES } from "./landingCities.js";
import { BEACH_METROS } from "./beaches.js";
import { TOWN_HUBS } from "./cultureHubs.js";
import { GUIDES } from "./guides.js";
import { THEME_PARK_MODES } from "./themeParks.js";
import { FAMILY_DAY_RAILS } from "./familyDayTaxonomy.js";
import { hasPlacePhotoRef, isGooglePlaceId, placeIdFromPhotoRef } from "./placePhoto.js";
import { allCreators, CREATOR_PAGE_MIN_SPOTS } from "./creatorVideos.js";

// The creator pages that exist (same rule as lib/creatorPages.js pagedCreators(),
// which carries JSX and so cannot be imported by the plain-node guards).
function creatorPageSlugs() {
  return allCreators().creators.filter((c) => c.count >= CREATOR_PAGE_MIN_SPOTS && /^[A-Za-z0-9._-]{1,40}$/.test(c.handle)).map((c) => c.handle);
}
// lib/trending.js city slugs (that file carries JSX too).
const TRENDING_KEYS = { bradenton: 1, "fort-lauderdale": 1 };

// ── shared helpers ──────────────────────────────────────────────────────────

function cityParams(city) {
  return { lat: String(city.lat), lng: String(city.lng) };
}

const PLACE_ID_KEYS = ["placeId", "place_id", "id"];
const PHOTO_REF_KEYS = ["photoRef", "photo_ref"];
const PHOTO_URL_KEYS = ["photo", "photoUrl", "photo_url", "image", "_directUri"];

function firstString(obj, keys) {
  for (const k of keys) if (obj && typeof obj[k] === "string" && obj[k]) return obj[k];
  return null;
}

// PLACE, NOT SECTION (2026-09-17, measured on production). The first live
// runs counted rail SECTION HEADERS as place cards ({id:"upscale",
// name:"Upscale Birthday Dinner", places:[...]}): 1,590 of 11,675 extracted
// "cards" had no photo field only because they were not places at all, and
// the self-healing cron reported them as unsourceable. A place card is an
// object that is named AND either carries a real Google place id or carries
// one of the photo fields a card actually renders.
function looksLikePlace(node) {
  if (!node || typeof node !== "object" || Array.isArray(node)) return false;
  const named = typeof node.name === "string" && node.name || typeof node.title === "string" && node.title;
  if (!named) return false;
  const id = firstString(node, PLACE_ID_KEYS);
  if (id && isGooglePlaceId(id)) return true;
  return !!(firstString(node, PHOTO_REF_KEYS) || rawPhotosRef(node) || firstString(node, PHOTO_URL_KEYS));
}

function rawPhotosRef(node) {
  // Un-slimmed Google Places API shape ({photos:[{name:"places/.../photos/..."}]}) —
  // lib/todaysBest.js's pickFromGoogle and app/api/places/search/route.js both
  // hand this shape to callers before it is ever flattened to `photoRef`.
  const p0 = Array.isArray(node.photos) && node.photos[0];
  return p0 && typeof p0.name === "string" ? p0.name : null;
}

/**
 * Pure fallback walker: recursively finds place-shaped objects anywhere in a
 * JSON tree (an array, or an object keyed by rail id, or a wrapped
 * `{data:{places:{...}}}` envelope — every shape every endpoint below actually
 * returns) OR, when handed a string, scans it as RENDERED HTML for the exact
 * `/api/photo?ref=`/`?place=` URL a card already put in its `<img src>`. One
 * function, so every endpoint's default `extract` can just be `extractPlaces`.
 */
export function extractPlaces(json, { maxDepth = 10 } = {}) {
  if (typeof json === "string") return extractPlacesFromHtml(json);
  const out = [];
  const seen = new Set();
  const push = (placeId, photoRef, photo, name) => {
    const key = placeId || photoRef || photo;
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ placeId: placeId || null, photoRef: photoRef || null, photo: photo || null, name: name || null });
  };
  function visit(node, depth) {
    if (!node || typeof node !== "object" || depth > maxDepth) return;
    if (Array.isArray(node)) { for (const item of node) visit(item, depth + 1); return; }
    if (looksLikePlace(node)) {
      const placeId = firstString(node, PLACE_ID_KEYS);
      const photoRef = firstString(node, PHOTO_REF_KEYS) || rawPhotosRef(node);
      const photo = firstString(node, PHOTO_URL_KEYS);
      push(placeId, photoRef, photo, node.name || node.title || null);
    }
    for (const key of Object.keys(node)) {
      if (key === "photos") continue; // consumed by rawPhotosRef above, never place-shaped itself
      visit(node[key], depth + 1);
    }
  }
  visit(json, 0);
  return out;
}

// A backslash also ends the value: in a React Server Components payload the
// same URL appears JSON-escaped ("...ref=places%2F...\u0026w=640"), and the
// first version captured the "\u0026w=640" tail into the place id (35 false
// "unsourceable" cards on /florida-events, 2026-09-17).
const HTML_PHOTO_RX = /\/api\/photo\?(?:[^"'&\s\\]*&)*(ref|place)=([^"'&\s)\\]+)/g;

/** Every hotel card, photo or not, in the registry's place shape. */
export function hotelCardsForAudit(list) {
  return (Array.isArray(list) ? list : []).filter((h) => h && typeof h.name === "string" && h.name).map((h) => {
    const gid = [h.googlePlaceId, h.id].find((v) => v && isGooglePlaceId(String(v)));
    return {
      name: h.name,
      placeId: gid ? String(gid) : null,
      photoRef: null,
      photo: typeof h.photo === "string" && h.photo ? h.photo : null,
      cardKey: "hotel:" + String(h.sourceId || h.id || h.name),
    };
  });
}

/** Regex-scan rendered HTML for the exact card photo URLs it already emitted. */
export function extractPlacesFromHtml(html) {
  const out = [];
  const seen = new Set();
  const src = String(html || "");
  let m;
  HTML_PHOTO_RX.lastIndex = 0;
  while ((m = HTML_PHOTO_RX.exec(src))) {
    const kind = m[1];
    let value = m[2];
    try { value = decodeURIComponent(value); } catch { /* keep raw */ }
    if (!value || seen.has(kind + ":" + value)) continue;
    seen.add(kind + ":" + value);
    if (kind === "ref") out.push({ placeId: placeIdFromPhotoRef(value) || null, photoRef: value, photo: null, name: null });
    else out.push({ placeId: value, photoRef: null, photo: null, name: null });
  }
  return out;
}

/**
 * The exact URL a card would request for this place (or the direct owned URL
 * a card sometimes uses instead) — the SAME three-rung ladder
 * IconicPlaceCard.js / RailCard.js's own `photoUrl()` apply, so a probe of
 * this URL is a probe of what a reader actually sees, never a synthetic stand-in.
 */
export function photoRequestFor(place, w = 640) {
  if (!place) return null;
  const width = Number(w) || 640;
  if (typeof place.photo === "string" && place.photo) return place.photo;
  if (hasPlacePhotoRef(place.photoRef)) return "/api/photo?ref=" + encodeURIComponent(place.photoRef) + "&w=" + width;
  if (place.placeId && isGooglePlaceId(String(place.placeId))) {
    return "/api/photo?place=" + encodeURIComponent(place.placeId) + "&w=" + width;
  }
  return null;
}

// Headers that satisfy lib/apiGuard.js's isSameOrigin() Referer/Origin
// fallback for the three anti-scraping-guarded routes this registry crawls
// (see the file header). Never a bypass of an auth check — no route this
// registry names asks for a secret.
export function sameOriginHeaders(baseUrl) {
  return { referer: baseUrl.replace(/\/+$/, "") + "/", origin: baseUrl.replace(/\/+$/, "") };
}

/**
 * The `city` argument every `perCity: true` surface's `params`/`path`
 * functions expect: LANDING_CITIES' own {name,state,lat,lng} plus the slug
 * (the object key) merged in — the one shape both scripts/photo-coverage-crawl.mjs
 * and app/api/cron/photo-warm/route.js hand in, so a surface never has to
 * know whether it is being crawled or warmed.
 */
export function landingCityList() {
  return Object.entries(LANDING_CITIES).map(([slug, city]) => ({ slug, ...city }));
}

const beachMetroSlugs = Object.keys(BEACH_METROS);
const townHubSlugs = [...new Set(Object.values(TOWN_HUBS))];
// A handful of the highest-traffic guides, not all ~40+ — this registry exists
// to CATCH missed surfaces, not to become a second full sitemap crawl. Capped
// so scripts/photo-coverage-crawl.mjs's runtime stays bounded the same way
// PROBE_CAP bounds scripts/photo-monitor.mjs.
const sampledGuideSlugs = Object.keys(GUIDES).slice(0, 8);
const familyDayDefaultRail = (FAMILY_DAY_RAILS[0] && FAMILY_DAY_RAILS[0].id) || "beach";

function jsonExtract(json) { return extractPlaces(json); }

// ── PHOTO_SURFACES ───────────────────────────────────────────────────────

export const PHOTO_SURFACES = [
  // ── the homepage rail menu — /api/rails, the ONE surface the prior one-off
  // audit did crawl (22 LANDING_CITIES x 4 dayparts). BreakfastRails,
  // WorthEatingRails, SummerIntentRails and FamilyDayPage's homepage band are
  // client-composed slices of this SAME /api/rails payload
  // (app/components/DaypartRail.js: "A COMPOSER FED BY /api/rails HAS NO
  // ANSWER UNTIL /api/rails DOES") — crawling /api/rails once already reaches
  // every place those composers can show, so they are listed here rather than
  // given a second, redundant endpoint.
  {
    id: "home-rails-menu",
    label: "Homepage rail menu (daypart bands)",
    perCity: true,
    components: [
      "app/home.js",
      "app/components/DaypartRail.js",
      "app/components/RailCard.js",
      "app/components/GuideDiscoveryCard.js",
      "app/components/IconicPlaceCard.js",
      "app/components/CardPhoto.js",
      "app/components/CardPhotoSlides.js",
      "app/components/PlaceCardPhotoFallback.js",
      "app/components/BestNearby.js",
      "app/components/BreakfastRails.js",
      "app/components/WorthEatingRails.js",
      "app/components/SummerIntentRails.js",
      "app/components/HooksBanner.js",
      "app/components/sheets/CuisineSheet.js",
    ],
    endpoints: [
      {
        path: "/api/rails",
        params: (city) => ({ ...cityParams(city), city: city.slug, band: "afternoon", v: "2" }),
        extract: (json) => extractPlaces(json && json.data),
      },
    ],
  },
  {
    id: "greenville-home-curated",
    label: "Greenville homepage curated cards",
    perCity: false,
    components: ["app/components/GreenvilleHomePicks.js"],
    // Cards only use the bundled category fallback. There are no photo
    // references or native place IDs to crawl on this surface.
    endpoints: [],
  },
  {
    id: "birthday-rail",
    label: "Birthday rail",
    perCity: true,
    components: ["app/components/BirthdayRails.js", "app/api/birthday/route.js"],
    endpoints: [{ path: "/api/birthday", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "date-night-rail",
    label: "Date Night (homepage band + /date-night intent page)",
    perCity: true,
    components: [
      "app/components/DateNightRails.js",
      "app/components/DateNightIntentPage.js",
      "app/api/date-night/route.js",
    ],
    endpoints: [{ path: "/api/date-night", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "lunch-break-rail",
    label: "Lunch Break rail",
    perCity: true,
    components: ["app/components/LunchBreakRails.js", "app/api/lunch-break/route.js"],
    endpoints: [{ path: "/api/lunch-break", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "night-out-rail",
    label: "Night Out rail",
    perCity: true,
    components: ["app/components/NightOutRails.js", "app/components/NightTourProductCards.js"],
    endpoints: [{ path: "/api/night-out", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "family-day",
    label: "Family Day planner",
    perCity: true,
    components: ["app/components/FamilyDayPage.js"],
    endpoints: [
      {
        path: "/api/family-day",
        params: (city) => ({ ...cityParams(city), radiusMi: "25", rail: familyDayDefaultRail }),
        extract: jsonExtract,
      },
    ],
  },
  {
    id: "today-discovery",
    label: "Today / Best / Hidden Gems poster",
    perCity: true,
    components: ["app/components/TodayDiscoveryRails.js"],
    endpoints: [{ path: "/api/today-discovery", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "fall-intent",
    label: "Fall / Augtober rail",
    perCity: true,
    components: ["app/components/FallIntentRails.js", "app/api/events/fall/route.js"],
    endpoints: [{ path: "/api/events/fall", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "christmas-intent",
    label: "Christmas in Florida rail",
    perCity: true,
    components: ["app/components/ChristmasIntentRails.js", "app/api/events/christmas/route.js"],
    endpoints: [{ path: "/api/events/christmas", params: cityParams, extract: jsonExtract }],
  },
  {
    // Christmas v4 (2026-10-13): the statewide browse on /christmas-in-florida
    // shows the same cards (venue photos through CardPhoto, else the tile).
    id: "christmas-browse",
    label: "Christmas in Florida statewide browse",
    perCity: true,
    components: ["app/components/ChristmasBrowse.js", "app/components/ChristmasWeekendRow.js", "app/components/ChristmasPlan.js", "app/api/christmas/browse/route.js"],
    endpoints: [{ path: "/api/christmas/browse", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "summer-picks",
    label: "Summer Picks page",
    perCity: true,
    components: ["app/components/SummerPicksRails.js", "app/summer-picks/client.js"],
    endpoints: [{ path: "/api/summer/places", params: cityParams, extract: jsonExtract }],
  },
  {
    id: "extra-miles",
    label: "Worth the Extra Miles tail",
    perCity: true,
    components: ["app/components/ExtraMilesTail.js"],
    endpoints: [{ path: "/api/extra-miles", params: cityParams, extract: (json) => extractPlaces(json && json.cards) }],
  },
  // Hotel cards (v8.56.32, 2026-09-17). Stay Tonight (/api/hotels, rendered
  // by app/home.js) and Stay Near the Action (/api/trip-connections
  // mode=stays, rendered by DestinationStays via EventStayCards). Every hotel
  // card is counted, including owned rows with no Google place id and no
  // photo: those resolve to the branded fallback by design (lib/hotelImage.js
  // never guesses by name) and must show up as unsourceable, not vanish.
  {
    id: "hotel-stays",
    label: "Hotel cards (Stay Tonight, Stay Near the Action)",
    perCity: true,
    components: ["app/components/DestinationStays.js"],
    endpoints: [
      { path: "/api/hotels", params: (city) => ({ ...cityParams(city), limit: "40" }), extract: (json) => hotelCardsForAudit(json && json.hotels) },
      { path: "/api/trip-connections", params: (city) => ({ mode: "stays", ...cityParams(city) }), extract: (json) => hotelCardsForAudit(json && json.places) },
    ],
  },
  // Statewide, not per-city — /api/theme-parks is keyed by MODE
  // (flagship/family/orlando), never by lat/lng. This is the exact surface
  // the rails-only audit missed (EPCOT, under "flagship" / "Florida's
  // Biggest Parks"). Crawled once per mode instead of once per city.
  {
    id: "theme-parks",
    label: "Theme park rail (Florida's Biggest Parks)",
    perCity: false,
    components: ["app/components/ThemeParkRail.js"],
    endpoints: Object.keys(THEME_PARK_MODES).map((mode) => ({
      path: "/api/theme-parks",
      params: () => ({ mode }),
      extract: (json) => extractPlaces(json && json.items),
    })),
  },
  // Same-origin-guarded (anti-scraping, see file header) — crawled with the
  // Referer/Origin fallback isSameOrigin() documents for pre-Sec-Fetch-Site
  // clients.
  {
    id: "deals-rail",
    label: "Bookable/affiliate deals rail (UnifiedBrowseCommerceRail)",
    perCity: true,
    components: ["app/components/UnifiedBrowseCommerceRail.js"],
    endpoints: [
      {
        path: "/api/deals",
        params: (city) => ({ category: "food", lat: String(city.lat), lng: String(city.lng) }),
        extract: (json) => extractPlaces(json && json.rails),
      },
    ],
  },
  {
    id: "experiences-rail",
    label: "Viator/experiences bookable rail",
    perCity: true,
    components: [
      "app/components/UnifiedBrowseCommerceRail.js",
      "app/components/HomeAffiliateActivityRail.js",
      "app/components/ViatorRail.js",
      "app/components/IntentPartnerPick.js",
    ],
    endpoints: [
      {
        path: "/api/experiences",
        params: (city) => ({ ...cityParams(city), cat: "all" }),
        extract: (json) => extractPlaces(json && json.items),
      },
    ],
  },
  {
    id: "partner-menu-offers",
    label: "Menu-partner (Lane B) rail",
    perCity: true,
    components: ["app/components/UnifiedBrowseCommerceRail.js", "app/components/sheets/Menu.js"],
    endpoints: [
      {
        path: "/api/partner/menu-offers",
        params: (city) => ({ cat: "attractions", sub: "all", ...cityParams(city) }),
        extract: (json) => extractPlaces(json && json.items),
      },
    ],
  },
  // ── SSR/ISR organic pages with no JSON twin: crawled as rendered HTML (see
  // the file header on why that is safe and sufficient — it is exactly what a
  // reader's browser already does, unlike calling a metered search endpoint
  // with a novel query).
  {
    id: "landing-category-pages",
    label: "Organic city landing pages (things-to-do/restaurants/nightlife/beaches/eat/culture)",
    perCity: true,
    components: ["app/components/ThingsToDoList.js", "app/components/ExperienceBlocks.js", "app/culture/[metro]/page.js"],
    endpoints: ["things-to-do", "restaurants", "nightlife", "beaches", "eat", "culture"].map((cat) => ({
      path: (city) => `/${cat}/${city.slug}`,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  // Guest stay guide (2026-12-16): the page a vacation rental QR card opens.
  // Place cards come from the same landing inventory; the hero is a credited
  // repo file (lib/guestStay.js). Crawled as rendered HTML, like the above.
  {
    id: "guest-stay-guide",
    label: "Guest stay guide pages (/stay/[area])",
    perCity: false,
    components: ["app/stay/[area]/page.js"],
    endpoints: ["anna-maria-island", "siesta-key", "longboat-key", "sarasota", "bradenton", "venice"].map((area) => ({
      path: () => `/stay/${area}`,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  // AI engine (2026-11-27): Wayfind itineraries and community guides. Both
  // lists and their detail pages render place photos through the same
  // railPhotoSrc path; the /itineraries hub links every template, so crawling
  // the two hubs reaches every card.
  {
    id: "community-trips",
    label: "Itineraries and community trip guides",
    perCity: false,
    components: ["app/components/CommunityTripList.js", "app/components/CommunityTripPage.js"],
    endpoints: ["/itineraries", "/community"].map((p) => ({
      path: () => p,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  {
    id: "best-beaches",
    label: "Best Beaches metro pages",
    perCity: false,
    components: ["app/best-beaches/[metro]/page.js"],
    endpoints: beachMetroSlugs.map((metro) => ({
      path: () => `/best-beaches/${metro}`,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  {
    id: "eat-cuisine-pages",
    label: "Eat metro x cuisine pages",
    perCity: true,
    components: ["app/eat/[metro]/[cuisine]/parts.js"],
    endpoints: [],
    // No independent crawl: this reuses the exact same wf_inventory-backed
    // ranking and card renderer as `landing-category-pages`' /eat/:city entry
    // (a cuisine filter over the same pool). Registered here so the guard has
    // a home for this file without duplicating a second HTML crawl over
    // every (metro, cuisine) pair.
  },
  {
    id: "grand-openings",
    label: "Grand Openings hub, cards and story pages",
    perCity: false,
    components: ["app/grand-openings/OpeningCard.js", "app/grand-openings/[slug]/page.js"],
    endpoints: [],
    // Static list in lib/grandOpeningsData.js. A hosted file is optimized at
    // card width. A matched place with no hosted file uses CardPhoto on that
    // place's /api/photo ladder, the same one the home overlay uses, so the
    // Google credit stays with the photo. No per city crawl: the list is not
    // an inventory endpoint.
  },
  {
    id: "insider-tips-preview",
    label: "Insider tips homepage mockup (noindex owner preview)",
    perCity: false,
    components: ["app/preview/insider-tips/InsiderTipsClient.js"],
    endpoints: [],
    // No crawl: a noindex preview that exists only on its review branch. Its
    // cards are built only from places with an ACTIVE, licensed photo in
    // Wayfind's own vault (lib/insiderTipsPreview.js), never /api/photo, and a
    // photo that fails to load drops its card (onError). Give it a crawl
    // endpoint if it ships as the real homepage.
  },
  {
    id: "florida-towns",
    label: "Florida town hub pages",
    perCity: false,
    components: ["app/florida/[town]/page.js"],
    endpoints: townHubSlugs.map((town) => ({
      path: () => `/florida/${town}`,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  {
    id: "paid-landing",
    label: "Paid ad landing pages (/go/:city)",
    perCity: true,
    components: ["app/components/PaidLanding.js", "app/components/ExploreBridge.js"],
    endpoints: [{ path: (city) => `/go/${city.slug}`, params: () => ({}), extract: jsonExtract }],
  },
  {
    id: "guides-blog",
    label: "Guide (blog) place embeds",
    perCity: false,
    components: [
      "app/components/GuidePlaceCard.js",
      "app/components/EditorialStandard.js",
      "app/guides/[slug]/page.js",
      "app/guides/florida-fall-festivals-2026/page.js",
      "app/guides/pintos-farm-miami-2026/page.js",
      "app/components/GuideMapExplorer.js",
    ],
    endpoints: [
      ...sampledGuideSlugs.map((slug) => ({
        path: () => `/guides/${slug}`,
        params: () => ({}),
        extract: jsonExtract,
      })),
      {
        path: () => "/guides/florida-fall-festivals-2026",
        params: () => ({}),
        extract: jsonExtract,
      },
      {
        path: () => "/guides/pintos-farm-miami-2026",
        params: () => ({}),
        extract: jsonExtract,
      },
    ],
  },
  {
    id: "florida-events-index",
    label: "Florida Events index",
    perCity: false,
    // app/events/page.js (2026-11-03) renders the same curated rows through the same
    // image ladder (hero_image, else eventVenueImageSrc), so the same endpoint covers it.
    // The homepage "This week in Florida" strip (2026-11-03) renders the same hub card photos (CardPhoto).
    components: ["app/florida-events/page.js", "app/events/page.js", "app/components/ThisWeekEvents.js"],
    endpoints: [{ path: () => "/florida-events", params: () => ({}), extract: jsonExtract }],
  },
  {
    id: "new-years-eve",
    label: "Florida New Year's Eve events and tickets",
    perCity: false,
    components: [
      "app/new-years-in-florida/page.js",
      "app/components/NewYearsEveRails.js",
      "app/components/NewYearsHolidayBrowse.js",
      "app/components/NewYearsPlan.js",
      "app/components/ChristmasTicketCard.js",
    ],
    endpoints: [{ path: () => "/new-years-in-florida", params: () => ({}), extract: jsonExtract }],
  },
  // ── curated/hardcoded, no per-city concept, and no place-identity photo
  // data to crawl (see below for why each one still needs no crawlable
  // endpoint to be a complete, honest answer).
  {
    id: "coupons-sheet",
    label: "Coupons / deals sheet venue thumbnails",
    perCity: false,
    components: ["app/components/screens/Coupons.js"],
    endpoints: [],
    // lib/coupons.js's COUPONS carry a merchant `match` name list, not a
    // place id or photoRef — the venue photo is resolved by joining `match`
    // against wf_inventory INSIDE the client component at render time
    // (screens/Coupons.js's own comment: "the row's own verified photoRef").
    // There is no static list of {placeId, photoRef} to read here and no JSON
    // endpoint that returns the resolved rows either — crawling it would mean
    // reimplementing that client-side matching in this script. Left
    // uncrawled; still registered so the guard has a home for the file.
    static: () => [],
  },
  // ── NO CRAWLABLE ENDPOINT. Every file below renders a place photo but is
  // driven by per-search-query, per-event, per-place-id or map-viewport
  // context rather than a LANDING_CITIES-shaped point or a small enumerable
  // list — there is no honest, bounded "crawl every instance of this" for a
  // script running outside the browser. Two things keep this from being a
  // second EPCOT-shaped blind spot: (1) every one of these renders through
  // IconicPlaceCard.js or RailCard.js, both of which the crawled surfaces
  // above already probe by the SAME `photoUrl()`/`cardImageSrc()` ladder, so
  // the photo RESOLUTION path is exercised even though these specific
  // call sites are not independently walked; (2) the guard below still
  // requires every one of these files to be named here, so a new leaf
  // component cannot go missing from the registry the way theme-parks did.
  {
    id: "discovery-and-detail-surfaces",
    label: "Search/discovery-driven cards (map, trending, creators, intent pages, trip connections)",
    perCity: false,
    components: [
      "app/components/CreatorFinds.js",
      "app/components/CreatorPicksRails.js",
      "app/components/ExplodingNearby.js",
      "app/components/IntentPageClient.js",
      "app/components/IntentRail.js",
      "app/components/NearbyAlerts.js",
      "app/components/screens/Map.js",
      "app/components/SponsoredPlaceCard.js",
      "app/components/TrendingNowClient.js",
      "app/components/TrendingRails.js",
      "app/components/TripConnections.js",
      "app/components/TodaysBest.js",
    ],
    endpoints: [],
  },
  {
    id: "private-group-plans",
    label: "Private group-plan place options",
    perCity: false,
    components: ["app/group-plans/GroupPlaceOptions.js", "app/group-plans/GroupOrganizer.js", "app/group-plans/GroupPlanClient.js", "app/group-plans/GroupVoteDeck.js"],
    endpoints: [],
    // GroupPlanClient's quick-create swipe rail shows the place's own credited
    // photo (findFreePhoto, with its credit line) or a Viator/partner image
    // when the row carries one, else the shared card photo for that same place
    // id. SafeImg sends /api/photo through the credited card lane. A bare img
    // of that URL is a 404 for a stored Google photo, which is why the letter
    // tile used to show while the place page had a picture. A real miss still
    // keeps the letter tile.
    // Private authenticated/capability views cannot be crawled anonymously.
    // Cards use the site's shared photo answer (/api/photo via IconicPlaceCard's
    // normal photoUrl -> CardPhoto -> getPlacePhoto) under every existing spend gate;
    // groupPhotoFilter binds each image to its own place id. test-group-plan-ui
    // exercises the canonical card, the id binding and the credit gate.
  },
  {
    id: "itinerary-and-trip-planner",
    label: "Itinerary workspace trip cards",
    perCity: false,
    components: ["app/components/screens/Itinerary.js", "app/trips/[id]/LiveTripClient.js", "app/components/PlannerRecs.js", "app/components/PlannerPicksMap.js", "lib/plannerPicksMap.js"],
    endpoints: [],
    // The chat's pick cards (PlannerRecs, owner 2026-12-08: photo and Wayfind Score on every pick) draw the place's own
    // photo through CardPhoto: the photo search returned, else a nospend read of that same place id; a place with
    // no usable photo shows the site's no photo tile in the same block, so every card of the deck is one size. The map above
    // the picks (PlannerPicksMap, planned in lib/plannerPicksMap.js) paints the SAME photo on each round pin through that
    // card photo lane (fetchCardPhoto, nospend), a pin whose photo is missing or fails shows its big number. A chat answer is personal to its question and cannot be crawled per city.
    // Personal/guest trip state cannot be crawled anonymously per city. (The
    // planner chat's proposal is a text bubble since 2026-11-13, no photos.) Thumbnails resolve through railPhotoSrc() ->
    // SafeImg -> CardPhoto (nospend credited photoAnswers lane) or PhotoFallbackTile,
    // and open-trip stops render through the canonical PlaceCard registered above.
    // Live Trips (/trips/<id>, private signed-in) render stop and search
    // thumbnails through the same railPhotoSrc() -> SafeImg path.
  },
  {
    id: "event-detail-pages",
    label: "Event detail pages (venue maps, nearby/stay cards)",
    perCity: false,
    components: [
      "app/components/EventNearbyCards.js",
      "app/components/EventPlaceRail.js",
      "app/components/EventStayCards.js",
      // Same hotel cards as a full page, addressed by a point (2026-12-22).
      "app/components/HotelResults.js",
      "app/components/EventVenueMap.js",
      "app/components/PosterEventCard.js",
      "app/components/screens/Events.js",
      "app/florida-events/[slug]/page.js",
      // Strawberry Festival 2027 headline lineup (2026-12-27): one hosted,
      // freely licensed Commons photo per act from lib/floridaFieldArticles.js
      // with its credit, or PhotoFallbackTile. No metered photo call.
      "app/components/FloridaFieldArticle.js",
      // Still happening near you (owner rule 2026-12-16): ended, called off
      // and sold out event pages show live options near them; a database
      // event's stored hero_image is used only when a photo lane can serve
      // it (isUnservablePhotoSrc), otherwise the option is left out.
      "lib/eventNearbyPicks.js",
      // More near here tonight (owner 2026-12-23): under When and Where, up to
      // three picks for the event's night. Event picks use the same stored
      // hero_image rule as Still happening near you; place picks use the
      // event's own outing places through CardPhoto (credited lane).
      "app/components/EventTonightNearby.js",
      "lib/eventTonightNearby.js",
      "app/events/[city]/[slug]/EventPlan.js",
      "app/events/[city]/[slug]/page.js",
      // Weekend itineraries (2026-12-04): dinner picks render through EventPlaceRail
      // -> IconicPlaceCard, addressed by itinerary slug like the event details.
      "app/florida/weekend/WeekendDinnerRail.js",
      // Weekend hub and itinerary photo slot: place photos via CardPhoto inLink.
      "app/florida/weekend/WeekendPhoto.js",
      // weekendPhotoUsesLane: which weekend photo srcs need that credited lane.
      "lib/weekendItineraries.js",
      // Weekend itinerary event cards resolve their photo through the event
      // page's own ladder (weekendEventPhoto: detail gallery, photo set, stored
      // hero_image, venue), so they render the same photo as /florida-events.
      "lib/weekendItineraryRead.js",
    ],
    endpoints: [],
    // Addressed by a curated slug or (city, live event slug), not city alone.
    // The Florida detail renders the exact venue photo with visible source
    // credit, through EventPlacePhoto. Like the live detail, it must remain
    // registered even though this list cannot enumerate every event slug.
    // There is no LANDING_CITIES-shaped enumeration of "every event slug"
    // available
    // to this registry without itself crawling app/api/events first. Tracked
    // as a follow-up rather than guessed at here.
  },
  // ── 2026-10-14 "photo never blank" registry additions. Each of these paints an
  // image slot the guard could not see before: the Detail sheet's 'More like' /
  // 'Worth comparing nearby' / 'Where to go next' rows (railPhotoSrc ->
  // FallbackImg -> CardPhoto) were in NO entry, so blank rows there were
  // invisible to scripts/check-photo-surface-registry.mjs. Every slot below ends
  // in a loaded <img> or the shared app/components/PhotoFallbackTile.js
  // (scripts/test-image-health.mjs proves the contract by executing it).
  {
    id: "detail-sheet-and-rails",
    label: "Place detail sheet (hero, gallery, 'More like' / 'Worth comparing nearby' / 'Where to go next' rows) and in-app pick screens",
    perCity: false,
    components: ["app/components/sheets/Detail.js", "app/components/PlaceDetailPhotoHeader.js", "app/components/sheets/HookDetail.js", "app/components/sheets/ThanksgivingDetail.js", "app/components/screens/Surprise.js"],
    endpoints: [],
    // Addressed by place id at open time (a tap), not by city; the rows resolve
    // through railPhotoSrc() -> the shared, spend-gated photoAnswers lane, the
    // same ladder every crawled card uses. Own-place photo or the shared tile,
    // never another venue's photo.
    // Thanksgiving is also opened by a reader's tap: its date/origin search can
    // call Viator, so photo crawlers must not synthesize planner requests. Event
    // and current product images use the same shared RailCard photo ladder.
  },
  {
    id: "editorial-and-intent-heroes",
    label: "Hero art on collection, editorial landing, intent and ranked-list pages",
    perCity: false,
    components: [
      "app/components/CollectionHero.js",
      "app/components/EditorialLandingHero.js",
      "app/components/PremiumIntentHero.js",
      "app/components/RankedExperiencePage.js",
    ],
    endpoints: [],
    // Hero art chosen by the page (owned or partner image), not a per-city
    // crawl target. Rendered through SafeImg: one swap to the shared tile.
  },
  {
    id: "experience-and-tour-thumbs",
    label: "Tour / experience / booking thumbnails",
    perCity: false,
    components: [
      "app/components/FoodTourRail.js",
      "app/components/TourStrip.js",
      "app/components/BookingCTA.js",
      "app/components/NewYearsBookNight.js",
    ],
    endpoints: [],
    // Viator-style product images arrive with the product, not with a place id.
  },
  {
    id: "creator-social-and-video",
    label: "Social Find sheet and creator video posters",
    perCity: false,
    components: ["app/components/sheets/SocialFind.js", "app/components/VideoFacade.js", "app/components/CreatorPlaceCover.js", "app/components/CheckedCreatorPost.js"],
    // 2026-11-18: creator video tiles with no owned cover show the place's STORED
    // credited photo (CreatorPlaceCover, nospend). Crawling the rendered creator and
    // trending pages lets the warm pass store the missing copies, so those tiles fill in.
    endpoints: [...creatorPageSlugs().map((h) => `/creators/${encodeURIComponent(h)}`), ...Object.keys(TRENDING_KEYS).map((c) => `/trending/${c}`)].map((path) => ({
      path: () => path,
      params: () => ({}),
      extract: jsonExtract,
    })),
  },
  {
    id: "sponsor-pages",
    label: "Sponsor landing pages (advertiser hero + thumbs)",
    perCity: false,
    components: ["lib/sponsorPage.js"],
    endpoints: [],
  },
  {
    id: "sarasota-halloween-crown",
    label: "Sarasota Halloween Crown fan-vote cards",
    perCity: false,
    components: ["app/sarasota-halloween-crown/CrownCards.js"],
    endpoints: [],
    // Three fixed contenders, equal cards, no ranking. Photos go through
    // RailCard → CardPhoto, which upgrades the place-id URL to the credited
    // s=card lane. Not a seasonal nav hub.
    static: () => [
      { placeId: "ChIJaVDYNb5Bw4gRbV2ffQ-VTfQ", name: "Haunted Sarasota Ghost Tour" },
      { placeId: "ChIJew4bcA9Aw4gR3bU-SA7qAgU", name: "Ghostbusters in Concert at Van Wezel" },
      { placeId: "ChIJ62qtuiVBw4gRFdwvl9Z4X_Y", name: "Halos & Horns at Perspective Rooftop" },
    ],
  },
  {
    id: "halloween-haunts",
    label: "Halloween haunt cards (/halloween-in-florida)",
    perCity: false,
    components: ["app/components/BoHalloweenHaunt.js", "lib/halloweenHauntPhotos.js"],
    endpoints: [],
    // Each card shows its own venue's photo (the owner's event photo or the
    // venue's partner photo, resolved server side in lib/halloweenHauntVault.js
    // hauntPhoto) through GuidePhoto, which ends in a single-attempt fallback.
    // A haunt with no mapped photo paints a dark placeholder with Boo art and
    // never another venue's picture. Nothing here calls /api/photo. The swipeable
    // strip (up to 14) appends exact-venue Google photos read from the FREE stored
    // lane (lib/halloweenHauntPhotos.js -> readStoredGooglePhoto, same-photo author
    // credit rendered under the headline) plus vaulted official site photos. A place
    // shared by two haunt cards shows only the photos tagged for that card and skips
    // the shared Google photo. No ledger grant, no Google call.
  },
  {
    id: "shared-image-components",
    label: "Shared image primitives (event photo, guide photo, licensed photo)",
    perCity: false,
    components: ["app/components/EventHeroPhotoContext.js", "app/components/EventPlacePhoto.js", "app/components/GuidePhoto.js", "app/components/LicensedPhoto.js", "app/components/PhotoBackdrop.js", "app/components/PhotoLightbox.js", "app/components/PortraitAwareImg.js", "app/components/SafeImg.js", "lib/eventHeroPhotoServer.js"],
    endpoints: [],
    // The primitives themselves; the surfaces that mount them are registered above.
    // lib/eventHeroPhotoServer.js (2026-12-29) is the event hero's server read: the
    // same free rungs the JSON route answers first (own photo, then the saved Google
    // copy with its credit), googleSurface false + probe true, so no Google call and
    // no grant; a miss keeps EventPlacePhoto's browser lookup.
  },
  {
    id: "one-move",
    label: "One Move decision card",
    perCity: false,
    components: ["app/components/OneMoveSheet.js"],
    endpoints: [],
    // No crawl. The card is client only and stays off unless the one_move flag
    // is exactly true. Its photo is the URL an existing place search, this week
    // event card, or curated experience card already resolved. This screen does
    // not build a photo request and does not call the metered photo proxy.
  },
];

// Image-rendering files that are deliberately NOT photo surfaces: each paints brand /
// static / generated art (never a place, guide, event or collection photo), so a blank
// slot cannot mislead a user about a venue. One reason per file; the registry guard
// (scripts/check-photo-surface-registry.mjs) refuses an entry that no longer exists or
// that starts importing CardPhoto / cardPhotoRequest / railPhotoSrc / FallbackImg / SafeImg.
export const NON_PHOTO_IMAGE_FILES = {
  "app/airports/page.js": "Florida airports hub (/airports): one hero photo per airport card, a licensed Unsplash photo of the city that airport serves (lib/airports.js, hotlinked from images.unsplash.com, photographer credited bottom right, declared width/height/alt, never shown as a venue); no place photo and no Google photo.",
  "app/airports/[slug]/page.js": "Florida airport page (/airports/<slug>): its only image is the hero, a licensed Unsplash photo of the city the airport serves (lib/airports.js, hotlinked from images.unsplash.com, photographer credited bottom right, declared width/height/alt); no place photo and no Google photo.",
  "app/cruise-ports/page.js": "Florida cruise ports hub (/cruise-ports): one hero photo per port card, a licensed Unsplash photo of the port's city or waterfront (lib/cruisePorts.js, hotlinked from images.unsplash.com, photographer credited bottom right, declared width/height/alt, never shown as a venue); no place photo and no Google photo.",
  "app/cruise-ports/[slug]/page.js": "Florida cruise port page (/cruise-ports/<slug>): its only image is the hero, a licensed Unsplash photo of the port's city or waterfront (lib/cruisePorts.js, hotlinked from images.unsplash.com, photographer credited bottom right, declared width/height/alt); no place photo and no Google photo.",
  "app/bell-estates/BellEstatesClient.js": "the private Bell Estates resident portal (/bell-estates, not a Wayfind surface): the association's own logo (public/bell-estates/logo.png, declared width/height/alt) and photos residents upload to the members only wall, read through short lived signed URLs from the private be-wall bucket and drawn only when the URL exists; no place photo and no Google photo.",
  "app/components/WayfindWordmark.js": "Official Wayfind logo only. The SVG is bundled under public/brand and is never a venue photo.",
  "app/components/IllustratedParkMap.js": "owner-supplied illustrated park maps (lib/parkMaps2026.js) as map canvases for the Disney and Universal holiday guides, not photography; declared intrinsic width/height/alt, data-guide-map-canvas, visible onError fallback, numbered shared map pins, OpenStreetMap credit. Food photography stays in native attributed creator embeds.",
  "app/components/WayfindPlannerSheet.js": "the planner chat (iMessage style text thread since 2026-11-13): its only image is the October host's Boo pose art (static /boo/poses asset, decorative alt); the trip proposal is a text bubble, no place photo.",
  "app/components/BadgeCopyBox.js": "owner tool on /badge/[id]: its only image is the Top Rated badge SVG (/api/badge/[id], always 200 with a plain badge fallback); no place photo.",
  "app/components/PickedBadgeClient.js": "badge generator on /picked-by-wayfind: its only image is the Picked by Wayfind badge SVG (/api/picked-by-wayfind, always 200); no place photo.",
  "app/components/EmbedBuilderClient.js": "embed generator tool on /embed: its only images are self-contained data and event stat card SVGs (/api/embed/stat-card, always 200 with a safe fallback); no place photo.",
  "lib/newsletter.js": "the weekly email's HTML template (sent by Resend, and shown at /email/weekly/<region>): the owner's white Wayfind logo from the brand vault, licensed Unsplash hero and section photos (EMAIL_PHOTOS, photographer credited, never shown as a specific venue), an event's own photo only when lib/newsletterServer.eventEmailPhoto finds an open licence with source or a Wayfind owned file, its real venue's open licensed vault photo when it has none of its own (eventVenueEmailPhoto), and a place's own open licensed photo from the vault (placeEmailPhoto, wide card crop, author and licence credited); a pick with no such photo is left out of the email, never a placeholder; the Christmas lights strip is a Wayfind made animated GIF (public/email/christmas-lights.gif); Google and unlicensed organizer photos never reach an email.",
  "lib/eventAlerts.js": "the event alert and alert confirmation emails' HTML template (sent by Resend from lib/eventAlertsServer.js): the owner's white Wayfind logo from the brand vault, the event's own photo only through lib/newsletterServer.eventEmailPhoto (open licence with source, or Wayfind owned) or its real venue's open licensed vault photo (eventVenueEmailPhoto), and otherwise the season's licensed Unsplash hero (EMAIL_PHOTOS, photographer credited, never shown as the venue), so an alert is never blank; the Christmas lights strip is the Wayfind made GIF; Google, Ticketmaster and unlicensed organizer photos never reach an email.",
  "lib/topRatedBadge.js": "renders nothing on Wayfind: builds the <img> embed snippet a business pastes on its own site, pointing at the always-200 badge SVG; no place photo.",
  "lib/pickedByWayfind.js": "renders nothing on Wayfind: builds the <img> embed snippet a business pastes on its own site, pointing at the always-200 Picked by Wayfind badge SVG; no place photo.",
  "lib/trustEmbed.js": "renders nothing on Wayfind: builds the <figure><img> embed snippets journalists and organizers paste on their own sites, pointing at the always-200 /api/embed/stat-card SVG; no place photo.",
  "app/api/og/card.jsx": "ImageResponse (OG/share-card generation) route: renders to a PNG for crawlers, no on-page slot; its poster/hero inputs are resolved and validated upstream by the share-card pipeline.",
  "app/command-center/ui.js": "owner-only admin console: the only image is the Wayfind wordmark (static brand asset, decorative alt).",
  "app/components/CreatorAvatar.js": "a creator's avatar, not a place photo; it already has its own terminating onError -> initials fallback (state flag, no loop).",
  "app/components/MapCategoryPin.js": "map/legend pin art from mapPinUrl() (static generated SVG per category family); no photo.",
  "lib/guideVisualMonitor.js": "renders nothing: a pure PARSER that reads `<img` tags out of fetched live guide/blog HTML so the scheduled visual-coverage monitor can check them (scripts/guide-visual-monitor.mjs).",
  "app/components/sheets/Intro.js": "welcome sheet: bundled static artwork (INTRO_VISUAL in public/) plus the wordmark, both Wayfind-owned and shipped with the build; the sheet sits on its own dark background.",
  "app/florida-events/error.js": "error boundary page: the Wayfind wordmark only.",
  "app/group-plans/GroupFrame.js": "Group Vote page frame: the Wayfind wordmark only (seasonal mark via activeSeasonalMark); place photos render through GroupPlaceOptions/GroupOrganizer, registered under private-group-plans.",
  "app/go/florida/page.js": "paid landing page: the Wayfind wordmark only (offer photos go through GuidePhoto in ExperienceCatalog).",
  "app/florida/this-weekend/page.js": "This Weekend in Florida page: its only raw <img> is the Wayfind wordmark (static brand asset); every pick photo goes through GuidePhoto (single-attempt onError -> fallback tile) and a pick without an owned or open licensed photo is never shown.",
  "app/latest/page.js": "Instagram bio link landing: its only raw <img> is the Wayfind wordmark (static brand asset); the event photo goes through GuidePhoto (single-attempt onError -> fallback).",
  "app/movies/[slug]/page.js": "Wayfind movie page: the images are self-hosted official one-sheet posters from the seasonal movies registry (public/movies, shipped with the build, never a place photo and never hotlinked) plus the wordmark; a movie without art renders a designed tile, not an empty slot.",
  "app/components/MetaPixel.js": "the Meta pixel's <noscript> 1x1 tracking beacon (facebook.com/tr), display:none, never a photo and never a slot a visitor sees.",
  "app/components/PoweredByStrip.js": "footer strip: static bundled partner and technology brand logos in public/brand/powered-by, never a place photo.",
  "app/components/BooCompanion.js": "Boo the mascot: bundled pose illustrations in public/boo/poses (owned, versioned with the build), never a place photo; each <img> has a terminating onError -> inline SVG ghost fallback (state flag, no loop).",
  "lib/creatorPages.js": "curated creator page: static portraits shipped in public/cards-v8 (owned, versioned with the build).",
  "app/florida-2026-wrapped/page.js": "Florida 2026 Wrapped (/florida-2026-wrapped): five ticket cards with fixed, licensed, credited photos of each place from lib/floridaWrapped2026.js, or the tour's own Viator photo credited to Viator, plus the cover of the Wayfind Reel (self-hosted, its photo credit printed on it); never a Google place photo and never /api/photo. scripts/test-florida-wrapped-2026.mjs checks every self-hosted file exists and carries credit and licence.",
  "app/compare/page.js": "Florida comparison hub: fixed, licensed photos chosen per matchup in lib/comparePages.js (self-hosted files from the reviewed photo manifests, plus one Unsplash photo), each credited; never a Google place photo and never /api/photo. scripts/test-compare-pages.mjs checks every self-hosted file exists and every photo carries credit and licence.",
  "app/compare/[slug]/page.js": "Florida comparison page: the same fixed, licensed, credited photos from lib/comparePages.js, credit shown under each photo; never a Google place photo and never /api/photo. scripts/test-compare-pages.mjs checks every self-hosted file exists and every photo carries credit and licence.",
};

export default PHOTO_SURFACES;
