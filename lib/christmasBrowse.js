// lib/christmasBrowse.js: SERVER ONLY. The statewide Christmas browse
// (/christmas-in-florida and /api/christmas/browse), lead packet v4 2026-10-13.
//
// Reads the SAME merged data as the home rails (wf_events + the research data,
// lib/christmasResearch.js), so a listing is never on one surface and missing
// from the other. Hidden local rails hide nothing here: every published,
// current listing is in the unfiltered browse exactly once.
//
// Filters: region, category, date (this weekend, next 7 days, Nov / Dec / Jan,
// a specific date), price (free / paid / not announced), audience, a "Dates
// not announced" toggle (undated season listings are never inside a date
// filter) and a name or city search. Sort: concerts, theater and ballet within a
// week of their next performance lead (christmasShowPinDate). Then the default
// for every category (owner 2026-11-11, "ranked by the best highest rated
// trending option near the user"): with a location, rings of 20 miles nearest
// first and the best rated, then the most trending, leading inside each ring
// (owner 2026-11-03); without one, best rated then trending statewide.
// sort=tickets is the opt in "Tickets first" order: tickets, popularity, date, region.
import { eventPopularitySignal } from "./eventPopularity.js";
import { isTrusted, eventOrganizerTicketUrl } from "./curatedEvents.js";
import { eventTicketDeal } from "./eventTicketDeals.js";
import { christmasTicketmasterUrl } from "./christmasTicketmaster.js";
import { secondaryEventTicketAction } from "./secondaryEventTickets.js";
import { isTicketmasterFamily } from "./affiliates.js";
import { siteTodayStr } from "./siteTime.js";
import { ticketsUnavailable } from "./ticketAvailability.js";
import { distanceMi } from "./curatedEvents.js";
import { christmasEventRail, CHRISTMAS_INTENT_RAIL_DEFS, CHRISTMAS_SEASON_END } from "./christmasIntentRails.js";
import { mergeChristmasResearch, CHRISTMAS_RESEARCH_CANONICAL, CHRISTMAS_WATCHLIST_2026 } from "./christmasResearch.js";
import { enrichChristmasEvent } from "./christmasPool.js";
import { christmasEventCard } from "./christmasCards.js";
import { fallEventLive } from "./fallPool.js";
import { hasUpcomingFallOccurrence } from "./fallIntentRails.js";
import { CHRISTMAS_DAY_TRIP_MI } from "./christmasCardCopy.js";
import { christmasCopy } from "./christmasCardCopy.js";
import { seasonalHospitalityIds, seasonalHospitalityPlaces, reconcileSeasonalHospitalityEvents } from "./seasonalHospitality.js";
import { SEASONAL_HOSPITALITY_2026 } from "./seasonalHospitalityCatalog2026.js";
import { brandKey } from "./placeDedupe.js";
import { placeCardDetailHref } from "./placeCardRoute.js";
import { supabaseLive } from "./supabase.js";
import { christmasTourListings } from "./christmasTours.js";
import { compactDayRule, compactRuleAllows } from "./scheduleNoteDays.js";
import { eventStaySchedule } from "./eventStaySchedule.js";
import { withCardRights } from "./photoRights.js";
import {
  computeChristmasTemporalCounts,
  evaluateChristmasTemporalStatus,
  matchesChristmasTemporalMode,
} from "./christmasTemporalModes.js";

export const CHRISTMAS_BROWSE_PAGE_SIZE = 24;

export const CHRISTMAS_REGIONS = Object.freeze([
  "Panhandle", "North Florida & Big Bend", "First Coast", "Central Florida", "Daytona & Space Coast",
  "Tampa Bay", "Suncoast", "Southwest Florida", "Treasure Coast & Palm Beaches", "South Florida & Keys",
]);

// Filter key -> label, and which research categories or rails it covers.
export const CHRISTMAS_BROWSE_CATEGORIES = Object.freeze([
  { id: "lights", label: "Light displays", categories: ["lights", "neighborhood-lights"], rails: ["lights"] },
  { id: "gardens", label: "Gardens", categories: ["gardens"] },
  { id: "drive-thru", label: "Drive thru lights", categories: ["drive-thru"] },
  { id: "parades", label: "Parades", categories: ["parade"], rails: ["parades"] },
  { id: "boat-parades", label: "Boat parades", categories: ["boat-parade"], rails: ["boat-parades"] },
  { id: "markets", label: "Markets and festivals", categories: ["market", "festival", "village", "downtown"], rails: ["towns-markets"] },
  { id: "tree-lightings", label: "Tree lightings", categories: ["tree-lighting"] },
  { id: "santa", label: "Santa", categories: ["santa"] },
  { id: "trains", label: "Trains", categories: ["train"] },
  { id: "cruises", label: "Cruises", categories: ["cruise"] },
  { id: "shows", label: "Concerts, ballet and theater", categories: ["concert", "ballet", "theater"], rails: ["shows-outings"] },
  { id: "historic-homes", label: "Historic homes and museums", categories: ["historic-home", "museum"] },
  { id: "theme-parks", label: "Theme parks", categories: ["theme-park"], rails: ["theme-parks"] },
  { id: "dining", label: "Dining and brunch", categories: ["dining"], rails: ["seasonal-food"] },
  { id: "popup-bars", label: "Bars and themed dining", categories: ["popup-bar", "themed-dining"], rails: ["popup-bars"] },
  { id: "parties", label: "Parties and nightlife", categories: ["party", "nightlife"], rails: ["parties"] },
  { id: "snow-ice", label: "Snow and ice", categories: ["snow-ice"] },
]);
const CATEGORY_BY_ID = new Map(CHRISTMAS_BROWSE_CATEGORIES.map((c) => [c.id, c]));

// The pill menu on /christmas-in-florida (owner direction 2026-11-01: one menu
// for everything). A pill is a short label over one or more browse categories
// (or the family audience). `category` in the URL and API accepts a category id
// OR a pill id, so ?category=lights lands on the Light shows pill. A pill is
// offered only when at least one listing matches it (christmasBrowsePills).
export const CHRISTMAS_BROWSE_PILLS = Object.freeze([
  { id: "lights", label: "Light shows", categories: ["lights", "gardens", "drive-thru"] },
  { id: "theme-parks", label: "Theme parks", categories: ["theme-parks"] },
  { id: "parades", label: "Parades and boats", categories: ["parades", "boat-parades"] },
  { id: "shows", label: "Shows and ballet", categories: ["shows"] },
  { id: "markets", label: "Markets and Santa", categories: ["markets", "tree-lightings", "santa"] },
  { id: "popup-bars", label: "Pop up bars & dining", categories: ["popup-bars", "dining"] },
  { id: "parties", label: "Parties", categories: ["parties"] },
  { id: "family", label: "Family friendly", audience: "family" },
].map((pill) => Object.freeze(pill)));
const PILL_BY_ID = new Map(CHRISTMAS_BROWSE_PILLS.map((p) => [p.id, p]));
// The category definitions a `category` query value stands for.
function categoryDefsFor(id) {
  if (!id) return [];
  const pill = PILL_BY_ID.get(id);
  if (pill && pill.categories) return pill.categories.map((c) => CATEGORY_BY_ID.get(c)).filter(Boolean);
  return CATEGORY_BY_ID.has(id) ? [CATEGORY_BY_ID.get(id)] : [];
}
const matchesDefs = (card, defs) => defs.some((cat) => (cat.categories || []).some((c) => (card.browse_categories || []).includes(c)) || (cat.rails || []).includes(card.christmasRail));
export function christmasBrowsePills(listings) {
  const cards = Array.isArray(listings) ? listings : [];
  return CHRISTMAS_BROWSE_PILLS.filter((pill) => cards.some((card) => (pill.audience ? card.audience === pill.audience : matchesDefs(card, categoryDefsFor(pill.id)))))
    .map(({ id, label }) => ({ id, label }));
}

export const CHRISTMAS_BROWSE_DATES = Object.freeze([
  { id: "tonight", label: "Open tonight" },
  { id: "weekend", label: "This weekend" },
  { id: "opening-soon", label: "Opening soon" },
  { id: "next7", label: "Next 7 days" },
  { id: "nov", label: "November" },
  { id: "dec", label: "December" },
  { id: "jan", label: "January" },
]);
export const CHRISTMAS_BROWSE_PRICES = Object.freeze([{ id: "free", label: "Free" }, { id: "paid", label: "Paid" }, { id: "unannounced", label: "Price not announced" }]);
export const CHRISTMAS_BROWSE_AUDIENCES = Object.freeze([{ id: "family", label: "Family" }, { id: "all-ages", label: "All ages" }, { id: "adults-only", label: "Adults only" }]);

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
function addDays(d, n) {
  const [y, m, day] = d.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, day + n));
  return t.getUTCFullYear() + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") + "-" + String(t.getUTCDate()).padStart(2, "0");
}
const weekday = (d) => { const [y, m, day] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, day)).getUTCDay(); };

// [from, to] for a date filter id, relative to the Eastern date `today`.
export function christmasDateWindow(id, today, specific = "") {
  if (DATE_RX.test(specific)) return [specific, specific];
  if (id === "weekend") {
    const wd = weekday(today);
    const fri = wd === 0 ? addDays(today, -2) : wd === 6 ? addDays(today, -1) : addDays(today, 5 - wd);
    const from = fri < today ? today : fri;
    return [from, addDays(fri, 2)];
  }
  if (id === "next7") return [today, addDays(today, 6)];
  if (id === "nov") return ["2026-11-01", "2026-11-30"];
  if (id === "dec") return ["2026-12-01", "2026-12-31"];
  if (id === "jan") return ["2027-01-01", "2027-01-31"];
  return null;
}

function inWindow(card, [from, to], requireServiceDate = false) {
  if (card.season_undated) return false;
  if (Array.isArray(card.occurrence_dates) && card.occurrence_dates.length) return card.occurrence_dates.some((d) => d >= from && d <= to);
  // A seasonal envelope is not a service calendar. Select-night venues may
  // close on holidays or weekdays inside the run, so only explicit dates can
  // qualify them for a particular day, next week or this weekend.
  if (requireServiceDate && card.hospitalityEvidence && card.select_nights) return false;
  if (!card.start_date) return false;
  const end = card.end_date || (card.closing_unannounced ? CHRISTMAS_SEASON_END : card.start_date);
  if (!(card.start_date <= to && end >= from)) return false;
  if (!requireServiceDate || !card.dayRule) return true;
  const lo = from > card.start_date ? from : card.start_date, hi = end < to ? end : to;
  for (let d = lo; d <= hi; d = addDays(d, 1)) if (compactRuleAllows(card.dayRule, d, card.start_date)) return true;
  return false;
}

// Region for a row the research does not cover: the research region of the
// same city, else the nearest research listing's region.
// A few research rows carry an older region name (SEO audit 2026-12-04: 19
// listings fell into "More of Florida" and out of every region filter). They
// fold into the canonical region the browse and the region pages use.
const REGION_ALIASES = Object.freeze({
  "South Florida": "South Florida & Keys", "Florida Keys": "South Florida & Keys", Keys: "South Florida & Keys",
  "Palm Beaches": "Treasure Coast & Palm Beaches", "Treasure Coast": "Treasure Coast & Palm Beaches",
  "Northeast Florida": "First Coast", "North Florida": "North Florida & Big Bend", "Big Bend": "North Florida & Big Bend",
  "Space Coast": "Daytona & Space Coast", Daytona: "Daytona & Space Coast", "Southwest": "Southwest Florida",
});
export function canonicalChristmasRegion(region) {
  const r = String(region || "").trim();
  if (!r) return "";
  return CHRISTMAS_REGIONS.includes(r) ? r : (REGION_ALIASES[r] || r);
}
export function christmasRegionFor(card) { return regionFor(card || {}); }
function regionFor(card) {
  if (card.region) return canonicalChristmasRegion(card.region);
  const city = String(card.city || "").toLowerCase();
  const same = CHRISTMAS_RESEARCH_CANONICAL.find((row) => String(row.city || "").toLowerCase() === city && row.region);
  if (same) return canonicalChristmasRegion(same.region);
  let best = null, bestMi = Infinity;
  for (const row of CHRISTMAS_RESEARCH_CANONICAL) {
    if (!Number.isFinite(row.lat) || !Number.isFinite(card.lat)) continue;
    const mi = distanceMi({ lat: row.lat, lng: row.lng }, { lat: Number(card.lat), lng: Number(card.lng) });
    if (Number.isFinite(mi) && mi < bestMi) { bestMi = mi; best = row.region; }
  }
  return best ? canonicalChristmasRegion(best) : best;
}

const RAIL_CATEGORY = Object.freeze({ lights: "lights", "towns-markets": "market", "theme-parks": "theme-park", "boat-parades": "boat-parade", parades: "parade", "shows-outings": "concert", "popup-bars": "popup-bar", "seasonal-food": "dining", parties: "party" });
function priceKind(card) {
  if (card.price_kind) return card.price_kind;
  return card.is_free === true ? "free" : card.is_free === false ? "paid" : "unannounced";
}
function audienceOf(card) {
  if (card.audience) return card.audience;
  return Number(card.minimum_age) >= 18 ? "adults-only" : "all-ages";
}

function isCurrent(e, today) {
  if (e.season_undated === true) return today <= CHRISTMAS_SEASON_END;
  if (e.closing_unannounced === true && !e.end_date) return today <= CHRISTMAS_SEASON_END;
  return fallEventLive(e, today) && hasUpcomingFallOccurrence(e, today);
}

// Every published, current Christmas listing as a browse card. Pure.
export function christmasBrowseListings(databaseRows, today, inventory = [], catalog = SEASONAL_HOSPITALITY_2026) {
  const seen = new Set();
  // The wf_events slugs: those rows have their own event page, so their cards
  // link to it (live fix 2026-10-14: 103 merged cards linked off site because
  // the browse built its cards without these, unlike the rails route).
  const pageSlugs = new Set((databaseRows || []).map((row) => row?.slug).filter(Boolean));
  const out = [];
  for (const row of mergeChristmasResearch(databaseRows || [])) {
    if (!isTrusted(row)) continue;
    const rail = christmasEventRail(row);
    if (!rail || !isCurrent(row, today)) continue;
    const e = enrichChristmasEvent(row, new Map());
    if (seen.has(e.event_id)) continue;
    seen.add(e.event_id);
    const card = christmasEventCard(e, { today, pageSlugs });
    // When a listing's Santa visits end before its light show closes (e.g., WEC
    // Santa through Dec 23 while lights run Dec 26-27), drop the "santa" tag
    // after santa_end_date so Santa guides and filters never list a finished visit.
    const santaEnded = Boolean(e.santa_end_date && DATE_RX.test(String(today || "")) && String(today) > String(e.santa_end_date));
    const ownCategories = (Array.isArray(e.christmas_categories) ? e.christmas_categories : []).filter((c) => !(santaEnded && c === "santa"));
    const categories = [...new Set([...ownCategories, RAIL_CATEGORY[rail]].filter(Boolean))];
    // The note's day rule (lib/scheduleNoteDays.js): "select nights", weekday cadences and
    // stated closed dates decide a specific day, this weekend and next 7 days, never the envelope.
    const hasDates = Array.isArray(card.occurrence_dates) && card.occurrence_dates.length;
    const visitDates = !hasDates && card.detailHref ? eventStaySchedule(e, today).eligibleDates : null;
    const dayRule = hasDates ? null : visitDates ? { k: "l", days: visitDates } : compactDayRule(row);
    const baseEventCard = {
      ...card,
      ...(e.start_time ? { start_time: e.start_time } : {}),
      ...(e.santa_end_date ? { santa_end_date: e.santa_end_date } : {}),
      dayRule, visitDates,
      region: regionFor(card),
      browse_categories: categories,
      own_categories: ownCategories,
      price_kind: priceKind(card),
      audience: audienceOf(card),
    };
    const temporalStatus = evaluateChristmasTemporalStatus(baseEventCard, today);
    out.push({
      ...baseEventCard,
      temporalStatus,
      temporalState: temporalStatus.state,
      temporalBadge: temporalStatus.temporalBadge,
      confirmedOpenTonight: temporalStatus.confirmedOpenTonight,
      hoursUnverified: temporalStatus.hoursUnverified,
    });
  }
  // The same takeover keeps its event identity; a separate party at a
  // restaurant does not erase its seasonal menu. Match exactly as the poster.
  const reconciled = reconcileSeasonalHospitalityEvents(out, seasonalHospitalityPlaces(inventory, "christmas", today, catalog));
  out.splice(0, out.length, ...reconciled.events);
  for (const place of reconciled.places) {
    if (seen.has(place.id)) continue;
    seen.add(place.id);
    const dates = place.occurrence_dates || [];
    const card = {
      ...place,
      start_date: place.seasonalStart, end_date: place.seasonalThrough,
      season_undated: !place.seasonalStart && !place.seasonalThrough && !dates.length,
      closing_unannounced: !!place.seasonalStart && !place.seasonalThrough && !dates.length,
      seasonalWhen: christmasCopy(place.seasonalWhen),
      hook: christmasCopy(place.take),
      detailHref: placeCardDetailHref(place.place_id),
      browse_categories: [RAIL_CATEGORY[place.christmasRail]].filter(Boolean),
      price_kind: "unannounced", audience: "unannounced",
      region: regionFor(place),
    };
    const temporalStatus = evaluateChristmasTemporalStatus(card, today);
    out.push({
      ...card,
      temporalStatus,
      temporalState: temporalStatus.state,
      temporalBadge: temporalStatus.temporalBadge,
      confirmedOpenTonight: temporalStatus.confirmedOpenTonight,
      hoursUnverified: temporalStatus.hoursUnverified,
    });
  }
  return out.map(withCardRights);
}

export function parseChristmasBrowseQuery(params) {
  const get = (k) => String((typeof params?.get === "function" ? params.get(k) : params?.[k]) || "").trim();
  const lat = Number.parseFloat(get("lat")), lng = Number.parseFloat(get("lng"));
  const rawWhen = get("when").toLowerCase();
  return {
    region: CHRISTMAS_REGIONS.includes(get("region")) ? get("region") : "",
    category: CATEGORY_BY_ID.has(get("category")) || PILL_BY_ID.has(get("category")) ? get("category") : "",
    when: rawWhen === "all" ? "" : CHRISTMAS_BROWSE_DATES.some((d) => d.id === rawWhen) ? rawWhen : "",
    date: DATE_RX.test(get("date")) ? get("date") : "",
    price: CHRISTMAS_BROWSE_PRICES.some((p) => p.id === get("price")) ? get("price") : "",
    audience: CHRISTMAS_BROWSE_AUDIENCES.some((a) => a.id === get("audience")) ? get("audience") : "",
    undated: get("undated") === "1",
    q: get("q").slice(0, 60),
    lat: Number.isFinite(lat) && lat > 24 && lat < 31.2 ? lat : null,
    lng: Number.isFinite(lng) && lng > -88 && lng < -79.5 ? lng : null,
    page: Math.max(1, Math.min(100, Number.parseInt(get("page"), 10) || 1)),
    sort: get("sort") === "tickets" ? "tickets" : "",
  };
}

const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export function filterChristmasBrowse(listings, query, today) {
  const isStrictTemporalMode = !query.date && (query.when === "tonight" || query.when === "opening-soon");
  const window = !isStrictTemporalMode && (query.date || query.when) ? christmasDateWindow(query.when, today, query.date) : null;
  const requireServiceDate = !!query.date || query.when === "weekend" || query.when === "next7";
  const pill = query.category ? PILL_BY_ID.get(query.category) : null;
  const catDefs = categoryDefsFor(query.category);
  const q = norm(query.q);
  return listings.filter((card) => {
    if (query.region && card.region !== query.region) return false;
    if (pill && pill.audience && card.audience !== pill.audience) return false;
    if (query.category === "santa" && card.santa_end_date && DATE_RX.test(String(today || "")) && String(today) > String(card.santa_end_date)) return false;
    if (query.category && !(pill && pill.audience) && !matchesDefs(card, catDefs)) return false;
    if (query.undated && !card.season_undated) return false;
    if (isStrictTemporalMode && !matchesChristmasTemporalMode(card, query.when, today)) return false;
    if (window && !inWindow(card, window, requireServiceDate)) return false;
    if (query.price && card.price_kind !== query.price) return false;
    if (query.audience && card.audience !== query.audience) return false;
    if (q && !norm([card.name, card.title, card.city, card.venue].join(" ")).includes(q)) return false;
    return true;
  });
}

const firstDate = (card, today) => {
  // A Viator light tour (lib/christmasTours.js) books for nights Viator shows,
  // starting now: it sorts with what is bookable today, never with a made up date.
  if (card.kind === "tour") return today;
  if (card.season_undated || !card.start_date) return "9999-12-31";
  const nights = (card.occurrence_dates || []).filter((d) => d >= today);
  if (nights.length) return nights[0];
  return card.start_date > today ? card.start_date : today;
};

// 0 = an event with a real partner ticket Wayfind earns on, 1 = everything else.
// Owner 2026-11-20 & 2026-11-23: partner deals, Viator tours, AND Ticketmaster/
// Live Nation shows all lead the default order. Never a sold out or off sale
// event: those cannot be bought (owner rule 2026-11-04). The list says so in
// its sort note ("Book online first"), so paid order never poses as earned
// ranking (owner mission 2026-11-01). Inside the tier the usual order runs.
export function paidTier(card, today = siteTodayStr()) {
  if (!card || ticketsUnavailable(card)) return 1;
  if (card.kind === "tour") return card.tourRow ? 0 : 1;
  if (card.kind === "place" || !card.id) return 1;
  if (eventTicketDeal(card.id)) return 0;
  const org = eventOrganizerTicketUrl(card);
  if (org && isTicketmasterFamily(org)) return 0;
  // A Ticketmaster night leads only while it is still ahead. The browse day
  // can be a frozen test date (2026-11-03). Judging the night against that
  // date alone keeps a show whose last performance has already happened
  // (Dave Koz at Ruth Eckerd, 2026-12-04) in the paid group, ahead of a
  // ticket that is still for sale. Use the later of the browse day and the
  // real Eastern day, so a past night never outranks a current partner ticket.
  const earnOn = String(today || "") > siteTodayStr() ? String(today) : siteTodayStr();
  if (christmasTicketmasterUrl(card.id, earnOn) || (card.christmas_research_id && christmasTicketmasterUrl(card.christmas_research_id, earnOn))) {
    // A show whose primary button stays Official Tickets to keep a reviewed
    // secondary TicketSmarter link does not lead paidTier as a primary affiliate.
    if (org && secondaryEventTicketAction(card, { today: earnOn, primaryAction: { kind: "organizer", href: org } })) return 1;
    return 0;
  }
  return 1;
}

function ticketTier(card, today = siteTodayStr()) {
  if (card && card.kind === "tour") return card.tourRow ? 0 : 1;
  if (!card || card.kind === "place" || !card.id) return 1;
  return eventOrganizerTicketUrl(card) || eventTicketDeal(card.id) || christmasTicketmasterUrl(card.id, today) || (card.christmas_research_id && christmasTicketmasterUrl(card.christmas_research_id, today)) ? 0 : 1;
}

// Distance rings for the located sort: 0 to 20 miles, 20 to 40, and so on.
export const CHRISTMAS_NEAR_BAND_MI = 20;
export function distanceBand(distMi) {
  return distMi == null || !Number.isFinite(distMi) ? Infinity : Math.floor(distMi / CHRISTMAS_NEAR_BAND_MI);
}
// Wayfind score (0 to 100) when a card has one, else the Google rating scaled
// to the same range, else 0 (an event with no rating sits under rated places
// in its ring, never above them).
export function ratingRank(card) {
  const wf = Number(card && card.wfScore);
  if (Number.isFinite(wf) && wf > 0) return wf;
  const g = Number(card && card.rating);
  return Number.isFinite(g) && g > 0 ? g * 20 : 0;
}

// Owner 2026-11-10: every Christmas concert, theater and ballet listing jumps
// to the top of the list starting one week before its next performance, and
// stays there until that performance has passed. Driven only by the date
// (today runs on Eastern time), so it rolls forward every day on its own. A
// date rule, never a partner, price or commission preference.
export const CHRISTMAS_SHOW_PIN_DAYS = 7;
// A show is a stage listing: on the shows rail with a stage category or a
// stage word in its title, or anywhere with a stage category as its main
// (first) category. A light display or market that lists "concert" because it
// has live music is not a show. Researched categories vary ("theatre",
// "dinner theatre", "family show"), so they are matched by word.
const SHOW_CATEGORY_RX = /(theat|concert|ballet|opera|musical|symphony|orchestra|choir|chorale|\bshow\b)/i;
const SHOW_TITLE_RX = /\b(concert|symphony|orchestra|philharmonic|pops|nutcracker|ballet|christmas carol|musical|theat(?:er|re)|on stage|choir|chorale|cirque|opera|messiah)\b/i;
export function isChristmasShow(card) {
  if (!card || card.kind === "place" || card.kind === "tour") return false;
  const own = Array.isArray(card.own_categories) ? card.own_categories
    // Cards built outside christmasBrowseListings: the rail's default "concert" is not the listing's own.
    : (card.browse_categories || []).filter((c) => !(c === "concert" && card.christmasRail === "shows-outings"));
  if (own.length && SHOW_CATEGORY_RX.test(String(own[0]))) return true;
  if (card.christmasRail !== "shows-outings") return false;
  return own.some((c) => SHOW_CATEGORY_RX.test(String(c))) || SHOW_TITLE_RX.test(String(card.title || card.name || ""));
}
// The next performance date a show is pinned for, or null when it is not
// within the window (undated, ended, or more than a week out).
export function christmasShowPinDate(card, today) {
  if (!isChristmasShow(card) || card.season_undated || !card.start_date) return null;
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates.filter((d) => DATE_RX.test(d)) : [];
  let next;
  if (nights.length) {
    next = nights.filter((d) => d >= today).sort()[0];
  } else {
    const end = card.end_date || card.start_date;
    if (end < today) return null;
    next = card.start_date > today ? card.start_date : today;
  }
  return next && next <= addDays(today, CHRISTMAS_SHOW_PIN_DAYS) ? next : null;
}

// Trending: the sourced popularity signal (eventPopularitySignal), 0 to 100,
// or -1 when unknown. Never an invented number and never a partner preference.
export function trendingRank(card) {
  const p = eventPopularitySignal(card);
  return p && Number.isFinite(p.value) ? p.value : -1;
}

export function sortChristmasBrowse(cards, query, today) {
  const ticketsFirst = query.sort === "tickets";
  const located = !ticketsFirst && query.lat != null && query.lng != null;
  const withMiles = cards.map((card) => {
    const mi = located && Number.isFinite(Number(card.lat)) && card.lat != null ? distanceMi(card, { lat: query.lat, lng: query.lng }) : null;
    const distMi = Number.isFinite(mi) ? Math.round(mi * 10) / 10 : null;
    return { ...card, distMi, distanceNote: distMi == null ? null : distMi > CHRISTMAS_DAY_TRIP_MI ? "Day trip" : null };
  });
  const regionRank = (r) => { const i = CHRISTMAS_REGIONS.indexOf(r); return i < 0 ? 99 : i; };
  const pinOf = new Map(withMiles.map((card) => [card, christmasShowPinDate(card, today)]));
  // The weekend rail passes rank "rated": rating and distance only, never a
  // partner ticket ahead of a better rated or nearer choice. The browse list
  // keeps paid-first (owner 2026-11-20).
  const planner = query.rank === "planner";
  const paidFirst = !planner && query.rank !== "rated";
  // The itinerary offers checkout after choosing a stop. A link cannot break a tie.
  const linkRank = planner ? () => 0 : (card) => ticketTier(card, today);
  return withMiles.sort((a, b) => {
    if (paidFirst) {
      // Partner tickets Wayfind earns on lead (owner 2026-11-20, see paidTier).
      const apd = paidTier(a, today), bpd = paidTier(b, today);
      if (apd !== bpd) return apd - bpd;
    }
    if (located) {
      // Owner 2026-11-03: "the highest rated closest to the user first". Keep
      // 20-mile distance rings AHEAD of the 7-day show pin so an Orlando show
      // 198 miles away never overrides local monetized options in Miami or Tampa.
      const ab = distanceBand(a.distMi), bb = distanceBand(b.distMi);
      if (ab !== bb) return ab - bb;
      const ar = ratingRank(a), br = ratingRank(b);
      if (ar !== br) return br - ar;
      const apin = pinOf.get(a), bpin = pinOf.get(b);
      if (!!apin !== !!bpin) return apin ? -1 : 1;
      if (apin && bpin && apin !== bpin) return apin.localeCompare(bpin);
      const atr = trendingRank(a), btr = trendingRank(b);
      if (atr !== btr) return btr - atr;
      const am = a.distMi == null ? Infinity : a.distMi, bm = b.distMi == null ? Infinity : b.distMi;
      const at = linkRank(a), bt = linkRank(b);
      if (at !== bt) return at - bt;
      if (am !== bm) return am - bm;
    } else {
      // Unlocated statewide: shows within a week of their next performance lead, soonest first.
      const apin = pinOf.get(a), bpin = pinOf.get(b);
      if (!!apin !== !!bpin) return apin ? -1 : 1;
      if (apin && bpin && apin !== bpin) return apin.localeCompare(bpin);
    }
    if (!ticketsFirst && !located) {
      // No location yet: the best rated, then the most trending, statewide.
      const ar = ratingRank(a), br = ratingRank(b);
      if (ar !== br) return br - ar;
      const atr = trendingRank(a), btr = trendingRank(b);
      if (atr !== btr) return btr - atr;
    }
    // Tickets first (opt in), and the tie break for everything else: events with a real way in
    // (the organizer's ticket page or a partner ticket) come first. A tier only,
    // never a partner or price preference: within a tier the order is the date.
    const at = linkRank(a), bt = linkRank(b);
    if (at !== bt) return at - bt;
    // Use the existing sourced popularity signals; unknown demand falls back
    // to date, never to an invented score or a partner preference.
    const ap = eventPopularitySignal(a), bp = eventPopularitySignal(b);
    if (!!ap !== !!bp) return ap ? -1 : 1;
    if (ap && bp && ap.value !== bp.value) return bp.value - ap.value;
    const ad = firstDate(a, today), bd = firstDate(b, today);
    if (ad !== bd) return ad.localeCompare(bd);
    const rr = regionRank(a.region) - regionRank(b.region);
    if (rr) return rr;
    return String(a.title).localeCompare(String(b.title));
  });
}

// The slim card the browse sends to the browser (no server only fields).
export function christmasBrowseCardJson(card) {
  const keep = ["id", "kind", "title", "name", "city", "venue", "region", "lat", "lng", "start_date", "end_date", "when", "schedule", "select_nights", "occurrence_dates", "season_undated",
    "timed_entry", "overnight", "closing_unannounced", "price_label", "price_kind", "is_free", "audience", "audience_label", "detailHref", "visitDate", "url", "hook", "image", "placeholder", "imageIsVenue", "christmasRail",
    "photo_rights_class", "approxLocation", "distMi", "distanceNote", "place_id", "browse_categories", "ticket", "slug", "photos",
    // A licensed photo's credit travels with it (CC BY-SA attribution, live
    // 2026-10-14: browse cards showed the Wikimedia photos with no credit).
    "photoAttr", "photoAttrHref", "rating", "reviews", "wfScore", "category", "primaryType", "types", "take", "seasonalWhen", "sourceUrl", "hospitalityEvidence",
    "temporalState", "temporalBadge", "confirmedOpenTonight", "hoursUnverified"];
  return Object.fromEntries(keep.filter((k) => card[k] !== undefined).map((k) => [k, card[k]]));
}

// The directory (christmasBrowseListings) keeps every location so a city
// search can still name the farther branch. The page the reader sees keeps
// one place card per brand: the closer branch when a location is known,
// otherwise the higher Wayfind score (then reviews).
export function collapseBrowseBrands(cards, located) {
  const at = new Map();
  const out = [];
  for (const card of cards) {
    if (!card || card.kind !== "place") { out.push(card); continue; }
    const key = brandKey(card);
    if (!key) { out.push(card); continue; }
    if (!at.has(key)) { at.set(key, out.length); out.push(card); continue; }
    if (located) continue;
    const i = at.get(key);
    const current = out[i];
    const score = (Number(card.wfScore) || 0) - (Number(current.wfScore) || 0);
    const reviews = (Number(card.reviews) || 0) - (Number(current.reviews) || 0);
    if (score > 0 || (score === 0 && reviews > 0)) out[i] = card;
  }
  return out;
}

// Keep every listing searchable while preventing identical partner park tickets
// (e.g., 3 Universal cards sharing UT offer 66 or 2 WDW cards sharing offer 5)
// from crowding out unique tours and shows on page 1.
export function spreadDuplicateOffers(cards, today, located = false) {
  const seenOffers = new Set();
  const offerKeyOf = (card) => {
    const deal = card && card.kind !== "tour" && card.id ? eventTicketDeal(card.id) : null;
    return deal ? `${deal.provider}:${deal.offerId}` : null;
  };
  if (!located) {
    const primaryPaid = [];
    const dupPaid = [];
    const rest = [];
    for (const card of cards) {
      if (paidTier(card, today) !== 0) {
        rest.push(card);
        continue;
      }
      const key = offerKeyOf(card);
      if (key && seenOffers.has(key)) dupPaid.push(card);
      else {
        if (key) seenOffers.add(key);
        primaryPaid.push(card);
      }
    }
    return [...primaryPaid, ...dupPaid, ...rest];
  }
  // Located mode: spread duplicate offers strictly inside each (paidTier=0,
  // distanceBand, ratingRank) bucket so 20-mile ring and rating order stay intact.
  const out = [];
  let i = 0;
  while (i < cards.length) {
    const c = cards[i];
    if (paidTier(c, today) !== 0) {
      out.push(c);
      i += 1;
      continue;
    }
    const band = distanceBand(c.distMi);
    const rate = ratingRank(c);
    const primary = [];
    const dups = [];
    while (i < cards.length && paidTier(cards[i], today) === 0 && distanceBand(cards[i].distMi) === band && ratingRank(cards[i]) === rate) {
      const item = cards[i];
      const key = offerKeyOf(item);
      if (key && seenOffers.has(key)) dups.push(item);
      else {
        if (key) seenOffers.add(key);
        primary.push(item);
      }
      i += 1;
    }
    out.push(...primary, ...dups);
  }
  return out;
}

export function christmasBrowsePage(listings, query, today) {
  const located = query.sort !== "tickets" && query.lat != null && query.lng != null;
  const dedupedAll = collapseBrowseBrands(Array.isArray(listings) ? listings : [], located);
  const sorted = collapseBrowseBrands(sortChristmasBrowse(filterChristmasBrowse(listings, query, today), query, today), located);
  const filtered = query.rank === "planner" ? sorted : spreadDuplicateOffers(sorted, today, located);
  const size = CHRISTMAS_BROWSE_PAGE_SIZE;
  const start = (query.page - 1) * size;
  return {
    total: filtered.length,
    page: query.page,
    pageSize: size,
    hasMore: start + size < filtered.length,
    temporalMode: query.when || "all",
    temporalCounts: computeChristmasTemporalCounts(dedupedAll, today),
    cards: filtered.slice(start, start + size).map((card) => {
      // Send only the validated day, never the full review calendar.
      if (query.date && card.visitDates?.includes(query.date)) card = { ...card, visitDate: query.date };
      if (card.temporalState && card.temporalBadge !== undefined) return christmasBrowseCardJson(card);
      const st = evaluateChristmasTemporalStatus(card, today);
      return christmasBrowseCardJson({
        ...card,
        temporalState: st.state,
        temporalBadge: st.temporalBadge,
        confirmedOpenTonight: st.confirmedOpenTonight,
        hoursUnverified: st.hoursUnverified,
      });
    }),
  };
}

export function christmasBrowseFacets() {
  return {
    regions: CHRISTMAS_REGIONS,
    categories: CHRISTMAS_BROWSE_CATEGORIES.map(({ id, label }) => ({ id, label })),
    dates: CHRISTMAS_BROWSE_DATES, prices: CHRISTMAS_BROWSE_PRICES, audiences: CHRISTMAS_BROWSE_AUDIENCES,
    rails: CHRISTMAS_INTENT_RAIL_DEFS.map(({ id, title }) => ({ id, title })),
  };
}

export function christmasWatchlist() {
  return CHRISTMAS_WATCHLIST_2026.map((row) => ({ ...row }));
}

// ── One cache for the page and the API (Fable audit, 2026-10-13) ─────────────
// /christmas-in-florida is dynamic (filters come from the URL), so both it and
// /api/christmas/browse read through this: the merged listings are memoized
// per Eastern day for 10 minutes, and each normalized filter set's page for 10
// minutes (bounded). A failed wf_events read is never cached.
export const CHRISTMAS_BROWSE_TTL_MS = 10 * 60 * 1000;
const LISTINGS_MEMO = { day: "", at: 0, listings: null };
const PAGE_MEMO = new Map();
// Refreshes in flight, by reader. After a deploy one cold instance refreshes the
// hub and every topic page at once; they pass the same reader, so they wait on
// one refresh instead of each running all the reads (Sentry WAYFIND-2A, 2026-12-26).
// A failed refresh is dropped, never kept.
const LISTINGS_INFLIGHT = new Map();
export function christmasBrowseQueryKey(query) {
  const q = query || {};
  return JSON.stringify(["region", "category", "when", "date", "price", "audience", "undated", "q", "lat", "lng", "page", "rank"].map((k) => [k, q[k] ?? ""]));
}
const HOSPITALITY_PLACE_COLUMNS = "place_id,name,lat,lng,metro,category,primary_type,google_types,signals,editorial,photo_ref,status,excluded";
export async function fetchChristmasHospitalityInventory(ids) {
  if (!ids.length) return [];
  if (!supabaseLive) throw new Error("Christmas hospitality inventory unavailable: Supabase is not configured");
  const result = await supabaseLive.from("wf_inventory").select(HOSPITALITY_PLACE_COLUMNS)
    .in("place_id", ids).abortSignal(AbortSignal.timeout(8000));
  if (result.error) throw new Error("Christmas hospitality inventory unavailable: " + String(result.error.message || result.error));
  if (!Array.isArray(result.data)) throw new Error("Christmas hospitality inventory returned no data array");
  return result.data;
}
// The Viator light tours join the one list as listings (lib/christmasTours.js).
// Region comes from the same research lookup as every other card. Pure.
export function withChristmasTourListings(listings, tours) {
  const out = Array.isArray(listings) ? listings.slice() : [];
  const seen = new Set(out.map((c) => c && c.id));
  for (const tour of Array.isArray(tours) ? tours : []) {
    if (!tour || tour.kind !== "tour" || !tour.tourRow || seen.has(tour.id)) continue;
    seen.add(tour.id);
    out.push({ ...tour, region: regionFor(tour) });
  }
  return out;
}

export async function christmasBrowseCached(query, today, fetchRows, { now = Date.now(), fetchPlaces = fetchChristmasHospitalityInventory, catalog = SEASONAL_HOSPITALITY_2026, fetchTours = christmasTourListings } = {}) {
  if (!LISTINGS_MEMO.listings || LISTINGS_MEMO.day !== today || now - LISTINGS_MEMO.at > CHRISTMAS_BROWSE_TTL_MS) {
    // Publish the cache only after both owned reads succeed. A partial event
    // response must not hide the hospitality catalog for another ten minutes.
    // The tour read never throws (snapshot fallback), so it cannot fail the cache.
    const running = LISTINGS_INFLIGHT.get(fetchRows);
    if (running && running.today === today) await running.work;
    else {
      const work = (async () => {
        const [rows, inventory, tours] = await Promise.all([
          fetchRows(), fetchPlaces(seasonalHospitalityIds("christmas", today, catalog)),
          Promise.resolve().then(() => fetchTours()).catch(() => []),
        ]);
        if (!Array.isArray(inventory)) throw new Error("Christmas hospitality inventory returned no data array");
        const listings = withChristmasTourListings(christmasBrowseListings(rows, today, inventory, catalog), tours);
        LISTINGS_MEMO.day = today; LISTINGS_MEMO.at = now; LISTINGS_MEMO.listings = listings;
        PAGE_MEMO.clear();
      })();
      const entry = { today, work };
      LISTINGS_INFLIGHT.set(fetchRows, entry);
      try { await work; } finally { if (LISTINGS_INFLIGHT.get(fetchRows) === entry) LISTINGS_INFLIGHT.delete(fetchRows); }
    }
  }
  const key = today + "|" + christmasBrowseQueryKey(query);
  const held = PAGE_MEMO.get(key);
  if (held && now - held.at <= CHRISTMAS_BROWSE_TTL_MS) return { ...held.value, cached: true };
  const value = { listings: LISTINGS_MEMO.listings, page: christmasBrowsePage(LISTINGS_MEMO.listings, query, today) };
  if (PAGE_MEMO.size >= 200) PAGE_MEMO.delete(PAGE_MEMO.keys().next().value);
  PAGE_MEMO.set(key, { at: now, value });
  return value;
}
