// Trending Now rails (owner, 2026-11-05: "organize it into rails — one rail
// for food, one for festivals, one for parties, one for shows and events and
// one for everything else that is trending").
//
// The homepage TRENDING NOW poster opens five shelves. Each shelf mixes the
// two kinds of trend Wayfind can evidence:
//
//   • dated happenings this week (wf_events + the live event feed), with any
//     row the Tuesday/Thursday trend scout tagged `wf-trending` ranked first;
//   • places from the trending rail pool (lib/railSelect.js: the owner's
//     curated trends, real spike flags, creator video), sorted onto a shelf
//     by what the place IS.
//
// The scout steers a row onto a shelf with a `trend-<rail>` tag (for example
// `trend-festivals`). Without a tag the row is classified here, so a shelf
// never depends on the scout having run. Nothing is padded: an empty shelf
// is not rendered (TrendingRails.js).
import { byWayfindScore } from "./railRank.js";
import { railDistanceMi } from "./railCoverage.js";
import { isOperational } from "./businessStatus.js";
// No import from posterEvents.js: posterEvents imports THIS module, so the
// show test below is self-contained (same segment words posterEventBucket reads).
function isShowEvent(event) {
  const segment = String(event?.segment || "").toLowerCase();
  const genre = String(event?.genre || "").toLowerCase();
  if (genre.includes("comedy") || /\b(comedian|stand[- ]?up|improv|comedy|open mic)\b/i.test(String(event?.name || ""))) return true;
  return /music|concert|sport|arts|theatre|theater/.test(segment);
}

export const TRENDING_RAIL_DEFS = Object.freeze([
  Object.freeze({ id: "food", title: "Trending Food", deck: "What Florida is eating this week." }),
  Object.freeze({ id: "festivals", title: "Trending Festivals", deck: "The festivals drawing the biggest crowds." }),
  Object.freeze({ id: "parties", title: "Trending Parties and Nightlife", deck: "Where the night is happening." }),
  Object.freeze({ id: "shows", title: "Trending Shows and Events", deck: "Concerts, comedy, theater and games worth tickets." }),
  Object.freeze({ id: "more", title: "Everything Else Trending", deck: "Everything else people are talking about." }),
]);
export const TRENDING_RAIL_IDS = Object.freeze(TRENDING_RAIL_DEFS.map((r) => r.id));
const RAIL_SET = new Set(TRENDING_RAIL_IDS);

/** Tag the scout writes on a wf_events row it verified as trending this week. */
export const TREND_TAG = "wf-trending";
export const TREND_RAIL_TAG_PREFIX = "trend-";
/** How far ahead a dated happening counts as "trending now" (days). */
export const TRENDING_EVENT_WINDOW_DAYS = 10;
/** Demand floor for a happening without a scout tag (eventPopularitySignal's
 * 0-100 scale: PredictHQ rank, or Wayfind popularity_score 7/10 and up). */
export const TRENDING_EVENT_MIN_SIGNAL = 70;

/** The shelf a scout tag pins a row to, or null. */
export function trendRailFromTags(tags) {
  for (const raw of Array.isArray(tags) ? tags : []) {
    const tag = String(raw || "").trim().toLowerCase();
    if (!tag.startsWith(TREND_RAIL_TAG_PREFIX)) continue;
    const id = tag.slice(TREND_RAIL_TAG_PREFIX.length);
    if (RAIL_SET.has(id)) return id;
  }
  return null;
}

export function isScoutTrending(tags) {
  return (Array.isArray(tags) ? tags : []).some((t) => String(t || "").trim().toLowerCase() === TREND_TAG);
}

// Big rooms are demand evidence on their own (owner, 2026-11-06: "find
// more"). A show or game booked into Florida's arenas, stadiums,
// amphitheaters and flagship halls is what people are buying tickets for
// this week, even when the ticketing feed carries no popularity score.
// Upsell listings at those venues (suites, parking, packages, cafe tours)
// are not the event itself and never count.
export const MARQUEE_VENUE_RE = /\b(arena|stadium|amphitheat(?:er|re)|benchmark international|amalie|kia center|kaseya center|raymond james|everbank|camping world|inter\.?co stadium|hard rock live|hard rock stadium|seminole hard rock|straz|dr\.? phillips|arsht|kravis|ruth eckerd|van wezel|mahaffey|fillmore|jannus live|house of blues|ritz ybor|florida theatre|steinmetz)\b/i;
const MARQUEE_SEGMENT_RE = /music|sport|arts|theat/i;
const NOT_THE_EVENT_RE = /\b(suites?|luxury|parking|package|vip upgrade|ride and dine|backstage & burgers|tours?\s+package|single match suite)\b|hard rock cafe/i;

/** True for a music, sports or theater event at a marquee Florida venue. */
export function isMarqueeEvent(event) {
  if (!event) return false;
  const venue = String(event.venue || "");
  const name = String(event.name || "");
  if (!MARQUEE_VENUE_RE.test(venue) || NOT_THE_EVENT_RE.test(name) || NOT_THE_EVENT_RE.test(venue)) return false;
  return MARQUEE_SEGMENT_RE.test(String(event.segment || ""));
}

const FESTIVAL_RE = /\b(fest|festival|festivals|fiesta|faire?|carnival|jamboree|expo|jubilee)\b/i;
const PARTY_RE = /\b(party|parties|nightlife|dj|rave|bash|soir[eé]e|gala|crawl|night market|block party|silent disco|dance night|glow|karaoke|daylife|dayclub|club night)\b/i;
// A "toddler rave" or kids' dance party is a family show, never nightlife.
const KIDS_RE = /\b(toddler|kids?|children|family|baby)\b/i;
const FOOD_RE = /\b(food|wine|beer|brew|brewery|taste|tasting|chef|dinner|brunch|bbq|barbecue|seafood|oyster|taco|burger|pizza|cocktail|spirits|sip)\b/i;

/** The shelf a dated happening belongs on. */
export function trendingEventRail(event) {
  if (!event) return "more";
  const pinned = event.trendRail && RAIL_SET.has(event.trendRail) ? event.trendRail : trendRailFromTags(event.tags);
  if (pinned) return pinned;
  const name = String(event.name || "");
  const segment = String(event.segment || "").toLowerCase();
  const genre = String(event.genre || "").toLowerCase();
  if (segment === "festival" || FESTIVAL_RE.test(name)) return "festivals";
  if ((PARTY_RE.test(name) || /nightlife|party/.test(genre)) && !KIDS_RE.test(name)) return "parties";
  if (segment === "food" || FOOD_RE.test(name)) return "food";
  if (isShowEvent(event)) return "shows";
  return "more";
}

const PARTY_TYPES = ["night_club", "bar", "pub", "brewery", "winery", "lounge", "cocktail", "wine_bar", "beer_garden", "karaoke", "dance_hall", "sports_bar", "nightlife"];
const FOOD_TYPES = ["restaurant", "cafe", "coffee", "bakery", "dessert", "ice_cream", "food", "meal", "diner", "pizza", "steak", "seafood", "brunch", "breakfast", "donut", "taco", "sushi", "bbq", "barbecue", "deli", "juice", "tea", "food_court", "food_truck"];
const SHOW_TYPES = ["performing_arts", "theater", "theatre", "concert", "amphitheater", "stadium", "arena", "comedy", "movie_theater", "cinema", "event_venue", "live_music", "music_venue", "opera", "symphony"];

function placeTypeText(place) {
  const types = Array.isArray(place?.types) ? place.types : [];
  return [place?.primaryType, place?.primary_type, place?.category, place?.primaryCategory, ...types]
    .filter(Boolean).map((t) => String(t).toLowerCase()).join(" ");
}

/** The shelf a trending place belongs on (places never claim "festivals"). */
export function trendingPlaceRail(place) {
  if (!place) return "more";
  const pinned = place.trendRail && RAIL_SET.has(place.trendRail) ? place.trendRail : trendRailFromTags(place.tags);
  if (pinned) return pinned;
  const text = placeTypeText(place);
  const has = (list) => list.some((t) => text.includes(t));
  // Order matters: a brewery restaurant reads as nightlife, a dinner theater as a show.
  if (has(PARTY_TYPES)) return "parties";
  if (has(SHOW_TYPES)) return "shows";
  if (has(FOOD_TYPES)) return "food";
  return "more";
}

/**
 * Local X matches for one town. Callers pass sameTown, railReady, and
 * citationUrl so this module stays free of the server address catalog.
 * Fewer than `min` matches returns nothing. Order is the cache order.
 * This does not sort or read a Wayfind Score.
 */
export function localBuzzShelf(items, town, rules = {}) {
  const sameTown = rules.sameTown;
  const railReady = rules.railReady;
  const citationUrl = rules.citationUrl;
  const min = Number.isInteger(rules.min) ? rules.min : 3;
  if (typeof sameTown !== "function" || typeof railReady !== "function" || typeof citationUrl !== "function") return [];
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || !item.placeId || seen.has(item.placeId)) continue;
    const posts = [];
    for (const value of Array.isArray(item.citations) ? item.citations : []) {
      const url = citationUrl(value);
      if (url && !posts.includes(url)) posts.push(url);
    }
    if (!posts.length) continue;
    const record = {
      placeId: item.placeId,
      name: item.name,
      locality: item.town,
      postal_city: item.town,
      city: item.town,
      town: item.town,
      photo: item.photo,
      address: item.address,
      mapsUrl: item.mapsUrl,
      href: item.href,
      operational: item.operational !== false,
      excluded: item.excluded === true,
    };
    if (!sameTown(town, record) || !railReady(record)) continue;
    seen.add(item.placeId);
    out.push({
      ...item,
      town: item.town,
      address: item.address,
      mapsUrl: item.mapsUrl,
      citations: posts,
    });
  }
  return out.length >= min ? out : [];
}

/** Split a place list onto the five shelves, keeping the incoming (ranked) order. */
export function splitTrendingPlaces(places) {
  const out = Object.fromEntries(TRENDING_RAIL_IDS.map((id) => [id, []]));
  const seen = new Set();
  for (const place of Array.isArray(places) ? places : []) {
    if (!place || !place.id || seen.has(place.id)) continue;
    seen.add(place.id);
    out[trendingPlaceRail(place)].push(place);
  }
  // The rail rank law (scripts/check-rail-rank-law.mjs): score DESC, then
  // reviews, distance, id — the one shared comparator, never a local copy.
  for (const id of TRENDING_RAIL_IDS) out[id].sort(byWayfindScore);
  return out;
}

// A small, separate shelf when verified trending inventory is empty.
// Re-measure from the current device/city origin; never reuse another city’s
// distance, fill with a statewide pick, or treat a missing coordinate as zero.
export function nearbyTrendingAlternatives(rows, center) {
  const { lat, lng } = center || {};
  const point = (y, x) => Number.isFinite(y) && Number.isFinite(x)
    && Math.abs(y) <= 90 && Math.abs(x) <= 180 && (y !== 0 || x !== 0);
  if (!point(lat, lng)) return [];
  const seen = new Set();
  const candidates = [];
  for (const p of Array.isArray(rows) ? rows : []) {
    if (!p?.id || typeof p.name !== "string" || !p.name.trim() || seen.has(p.id)
        || p.excluded === true || !isOperational(p) || !point(p.lat, p.lng)) continue;
    const distMi = railDistanceMi(lat, lng, p.lat, p.lng);
    if (!Number.isFinite(distMi) || distMi > 15) continue;
    seen.add(p.id);
    candidates.push({ ...p, distMi });
  }
  return candidates.sort(byWayfindScore).slice(0, 6);
}

/** True when a dated happening starts or is still running inside the window. */
export function inTrendingWindow(event, todayStr, days = TRENDING_EVENT_WINDOW_DAYS) {
  const start = String(event?.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(String(todayStr || ""))) return false;
  const end = String(event?.endDate || start).slice(0, 10);
  // Pure calendar arithmetic on the Eastern date the caller passed in
  // (siteTodayStr); no clock is read here, so no UTC day can leak in.
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n) => String(n).padStart(2, "0");
  const limit = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  return end >= todayStr && start <= limit;
}

/** Pick copy from a current, local intelligence packet. Shelf membership and ranking stay independent. */
export function localTrendingIntelligence(packet, { today, radiusMi }) {
  const whyByPlaceId = new Map();
  let leadEvent = null;
  if (packet?.ok !== true || packet.stale !== false || packet.today !== today || !Array.isArray(packet.trendingPicks)) {
    return { leadEvent, whyByPlaceId, available: false };
  }

  for (const item of packet.trendingPicks) {
    if (item?.scope !== "local" || !Number.isFinite(item.distMi) || item.distMi < 0 || item.distMi > radiusMi) continue;
    if (item.kind === "place" && item.sourcesCount > 0 && typeof item.placeId === "string" && item.placeId) {
      const why = typeof item.why === "string" ? item.why.trim() : "";
      if (!why || whyByPlaceId.has(item.placeId)) continue;
      whyByPlaceId.set(item.placeId, why);
    }
    if (!leadEvent && item.kind === "event" && (item.isTrendingTagged || item.isHolidayMatch)
      && typeof item.name === "string" && item.name.trim() && typeof item.facts === "string" && item.facts.trim()
      && inTrendingWindow({ date: item.startDate, endDate: item.endDate }, today)) {
      // The intelligence feed also carries scheduled editorial events that do
      // not have a published detail page. This is a plain-text lead, not a CTA.
      const grounded = item.aiGrounded === true && typeof item.why === "string" ? item.why.trim() : "";
      // The published curated slug lets the shelf render the lead as the real
      // event card (owner, 2026-11-27: a plain-text lead read as nothing to
      // tap). Only a slug-shaped value is carried; href is derived, never
      // copied from the packet.
      const slug = typeof item.slug === "string" && /^[a-z0-9][a-z0-9-]{0,140}$/.test(item.slug) ? item.slug : null;
      const href = slug && item.href === "/florida-events/" + slug ? item.href : null;
      leadEvent = { name: item.name.trim(), why: grounded || item.facts.trim(), slug, href };
    }
  }
  return { leadEvent, whyByPlaceId, available: true };
}
