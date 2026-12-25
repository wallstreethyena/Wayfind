// lib/itineraryBuilderServer.js — SERVER ONLY. Builds the interactive
// itinerary for /plan-my-day from Wayfind's own inventory (owner, 2026-11-27).
//
// One data model: the stops come out of the existing grounded planner
// (lib/wayfindPlanner.js: buildGroundedCandidatePool -> buildDeterministicPlan
// -> enrichPlanDays), the same proposedPlan shape the Santa trip planner uses,
// flattened here into a small client shape. Nothing here can create a stop
// that is not a real Wayfind place or event:
//   - candidates come only from Wayfind's owned search, the Christmas browse
//     (with its server built partner ticket buttons) and curated events;
//   - a place the visitor names is used only when Wayfind already has it and
//     its name matches (lib/planMyDay.js nameMatches); otherwise it is listed
//     back as "not on Wayfind yet", never guessed;
//   - a ticket button is published only for Wayfind's own partner routes
//     (/api/<partner>/go?…), so affiliate tracking stays exactly as the cards
//     already do it. Everything else opens the stop's Wayfind page.
import {
  buildGroundedCandidatePool, plannerInventoryQueries, buildDeterministicPlan, enrichPlanDays,
  isEntityInDestinationMetro, normalizeGroundedCandidate,
} from "./wayfindPlanner.js";
import { canScheduleOnDate } from "./plannerGeo.js";
import { fetchCuratedEvents } from "./curatedEvents.js";
import { siteTodayStr } from "./siteTime.js";
import { nameMatches, withGrokBuzzCatalog } from "./planMyDay.js";
import { buzzCatalogForCity } from "./grokBuzzCatalog.js";
import { travelEstimate, legDirectionsUrl } from "./travelEstimate.js";
import { requiresParkAdmission } from "./tags.js";
import { themeParkForPlace } from "./themeParks.js";
import { scheduledPerformancesForDate } from "./scheduledPerformances.js";
import { eventSessionsOnDay } from "./eventVisitFacts.js";
import { parseClockMinutes } from "./plannerActions.js";
import { planDayRequestedTiming, hasSingleExactTicketSession } from "./planDayRequestedTime.js";
import { businessStatus, isOperational } from "./businessStatus.js";
import { evaluateOwnedHoursStatus, floridaTimezoneForCoords, parseWeekdayDescriptionsToPeriods, utcOffsetMinutesForTimezone } from "./ownedHours.js";
import { noSaleKind } from "./ticketAvailability.js";
import { markBookableCandidates, attachPlanBooking, fetchPlaceProducts } from "./plannerBookActions.js";

// The analytics surface every /plan-my-day book button carries.
export const PLAN_DAY_BOOK_SURFACE = "plan_my_day";
import { formatStopDate } from "./tripDays.js";
import { isChainBrand } from "./orderInFeatured.js";
import { cityNameForms, normalizeCityText } from "./landingCities.js";

export const PARTNER_GO_RX = /^\/api\/[a-z0-9/_-]+\/go\?[^\s"'<>]*$/i;
const INTERNAL_HREF_RX = /^\/(?:p|places|florida-events|events)\/[A-Za-z0-9%._~:/-]+$/;
export const MAX_STOPS_PER_DAY = 5;

// The route handlers are injected by the caller (app/api/plan-my-day/route.js
// passes /api/search's and /api/christmas/browse's GET), so this lib never
// imports app code and stays testable with fakes.
async function ownedSearch(deps, q, origin, includePlannerHours = false) {
  const siteSearch = deps && deps.siteSearch;
  if (typeof siteSearch !== "function") return [];
  const qs = new URLSearchParams({ q });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    qs.set("lat", String(origin.lat));
    qs.set("lng", String(origin.lng));
  }
  try {
    const res = await siteSearch(new Request("https://wayfind.internal/api/search?" + qs.toString()), { includePlannerHours });
    const data = await res.json();
    return [...(Array.isArray(data && data.cards) ? data.cards : []), ...(Array.isArray(data && data.places) ? data.places : [])];
  } catch {
    return [];
  }
}

// Christmas cards carry their partner ticket button on ticketRow.cta; expose it
// to the planner's normalizer as the candidate's ticket.
// Christmas cards also carry their rail (popup-bars, parties…) in camelCase;
// pass it through as christmas_rail so the planner's tags see it. An event card
// whose name is only its venue ("Tropicana Field") is shown by its own title.
export function withPartnerTicket(card) {
  if (!card || typeof card !== "object") return card;
  let out = card;
  if (card.christmasRail && !card.christmas_rail) out = { ...out, christmas_rail: String(card.christmasRail) };
  // An adults-only Christmas card ("audience": "adults-only") says so in its tags.
  if (typeof card.audience === "string" && /adult/i.test(card.audience)) out = { ...out, tags: [...(Array.isArray(card.tags) ? card.tags : []), "adults only"] };
  const title = typeof card.title === "string" ? card.title.trim() : "";
  if (card.kind === "event" && title && card.venue && card.name === card.venue && title !== card.venue) out = { ...out, name: title };
  const cta = card.ticketRow && card.ticketRow.cta;
  if (cta && typeof cta.href === "string" && PARTNER_GO_RX.test(cta.href)) {
    out = { ...out, ticketUrl: cta.href, ticketLabel: String(cta.label || "Get Tickets").slice(0, 40) };
  }
  return out;
}

// A trip with kids never gets a bar, club or adults night as a stop. Judged
// from the candidate's own category, primary type and tags.
const ADULT_TAGS = new Set(["night_club", "bar", "pub", "irish_pub", "cocktail_bar", "wine_bar", "sports_bar", "lounge", "hookah_bar", "liquor_store", "casino", "adult_entertainment_club", "popup-bars", "parties"]);
// A tour or venue whose own name says pub or crawl ("Paddle Pub Tampa", typed
// tour_agency) is still a drinking outing.
const ADULT_NAME_RX = /\b(pubs?|pub crawl|bar crawl|brewpub|tavern|saloon|speakeasy|cocktail bar|wine bar|night ?club|hookah|strip club)\b/i;
export function isAdultOnlyCandidate(c) {
  if (!c || typeof c !== "object") return false;
  if (String(c.category || "").toLowerCase() === "nightlife") return true;
  if (ADULT_NAME_RX.test(String(c.name || ""))) return true;
  const primary = String(c.primaryType || c.type || "").toLowerCase();
  if (ADULT_TAGS.has(primary)) return true;
  const tags = Array.isArray(c.tags) ? c.tags : [];
  return tags.some((t) => t === "popup-bars" || t === "parties" || t === "21+" || t === "adults only");
}
export function wantsKidFriendly(parsed) {
  const p = (parsed && parsed.preferences) || {};
  return p.partyType === "family" || (Number(p.kids) || 0) > 0;
}

const DRINKING_TYPE = /^(?:bars?|night_?club|dance_club|pub|irish_pub|brewery|brewpub|taproom|tavern|speakeasy|beer_garden|cocktail_lounge|(?:sports|wine|cocktail|lounge|karaoke|piano|hookah)_bar|bar_and_grill|nightlife|popup_bars)$/;
const NONALCOHOLIC_BAR = /\b(?:coffee|espresso|tea|juice|smoothie|salad|sushi|oyster|raw|dessert|ice cream|chocolate|sand) bars?\b/i;

function isBarOrNightlife(c) {
  if (ADULT_NAME_RX.test(c.name) || /\b(?:brewery|taproom|beer garden|brewpub)\b/i.test(c.name)) return true;
  if (NONALCOHOLIC_BAR.test(c.name)) return false;
  const primary = String(c.primaryType || c.type || "").toLowerCase().replace(/[ -]/g, "_");
  const category = String(c.category || "").toLowerCase().replace(/[ -]/g, "_");
  if (DRINKING_TYPE.test(primary) || DRINKING_TYPE.test(category) || /\bbar$|\bbar (?:and|&) grill\b/i.test(c.name)) return true;
  // A secondary generic "bar" on a restaurant often just means it serves drinks.
  return (c.tags || []).some((tag) => tag === "popup-bars" || (tag !== "bar" && DRINKING_TYPE.test(tag.replace(/[ -]/g, "_"))));
}

function isThemePark(c) {
  const types = (c.tags || []).map((t) => t.replace(/[ -]/g, "_"));
  if (requiresParkAdmission(types) || types.includes("theme_parks") || /\b(?:theme|amusement) park\b/i.test(c.name)) return true;
  // The flagship rail also lists the space center, which is a visitor complex.
  const park = themeParkForPlace(c);
  return Boolean(park && park.key !== "kennedy");
}

function fitsPreferences(c, parsed) {
  const avoid = parsed?.preferences?.avoid || [];
  return !(wantsKidFriendly(parsed) && isAdultOnlyCandidate(c))
    && !(avoid.includes("bars") && isBarOrNightlife(c))
    && !(avoid.includes("theme_parks") && isThemePark(c));
}

async function christmasCards(deps, destination) {
  const christmasBrowseGet = deps && deps.christmasBrowseGet;
  if (typeof christmasBrowseGet !== "function") return [];
  try {
    const qs = new URLSearchParams();
    if (destination && destination.name) qs.set("q", destination.name);
    const res = await christmasBrowseGet(new Request("https://wayfind.internal/api/christmas/browse?" + qs.toString()), { itinerary: true });
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data && data.cards) ? data.cards : []).map(withPartnerTicket);
  } catch {
    return [];
  }
}

export function wantsChristmas(parsed) {
  const ints = (parsed && parsed.preferences && parsed.preferences.interests) || [];
  return ints.includes("christmas") || ints.includes("lights");
}
export function isChristmasEvent(c) {
  return Boolean(c && c.itemType === "event" && c.sourceKind === "christmas");
}

const SHOW_TERM = "(?:live (?:shows?|performances?|music)|stage plays?|show(?:ing)?s?|performances?|theat(?:er|re)|concerts?|ballet|musicals?|orchestra|symphony|opera)";
const SHOW_MENTION = new RegExp("\\b" + SHOW_TERM + "\\b", "i");
const DECLINED_SHOWS = new RegExp("\\b(?:no|without|skip|avoid|not interested in|(?:do not|don['’]t) want)\\s+(?:any\\s+)?" + SHOW_TERM
  + "(?:\\s*(?:,\\s*(?:(?:and|or)\\s+)?|\\b(?:and|or)\\b)\\s*" + SHOW_TERM + ")*\\b", "gi");
const CLOCK = "((?:[01]?\\d|2[0-3])(?::[0-5]\\d)?(?:\\s*[ap]\\.?m\\.?)?)";
const SHOW_AT = new RegExp("\\b" + SHOW_TERM + "(?: (?:that|this) evening)? (?:at|(?:start(?:s|ing)?|begin(?:s|ning)?) at) " + CLOCK + "(?=\\W|$)", "i");
const TIMED_SHOW = new RegExp("\\b" + CLOCK + " (?:evening )?" + SHOW_TERM + "\\b", "i");

function requestedCurtainMinute(raw) {
  const match = SHOW_AT.exec(raw) || TIMED_SHOW.exec(raw);
  if (!match || /(?:\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+|\d[-/])$/i.test(raw.slice(0, match.index))) return null;
  const time = match[1].trim().replace(/\./g, "");
  if (!time) return null;
  if (/[ap]m$/i.test(time)) return parseClockMinutes(time);
  const [hour, minute = 0] = time.split(":").map(Number);
  // In this dinner-before-show flow, an unqualified "8" or "7:30" is evening.
  return (hour + (hour > 0 && hour < 12 && !/^0\d/.test(time) ? 12 : 0)) * 60 + minute;
}

export function wantsDatedDinnerAndShow(parsed) {
  const interests = parsed?.preferences?.interests || [];
  const raw = parsed?.raw || "";
  const eveningMeal = interests.includes("dinner") || (interests.includes("food") && /\b(?:evening|tonight|night)\b/i.test(raw));
  const described = raw.replace(/\bshow (?:me|us)\b/gi, "").replace(DECLINED_SHOWS, "");
  const liveShow = SHOW_MENTION.test(described);
  if (parsed?.dates?.days?.length !== 1 || !eveningMeal || !liveShow) return false;
  // "Dinner after the show" and light displays have different scheduling needs.
  return !/\b(?:dinner|supper) after\b|\b(?:lights?|fireworks?|car|boat) shows?\b/i.test(raw);
}

async function gatherInventory(parsed, deps) {
  const today = siteTodayStr();
  const destination = parsed.destination;
  const origin = destination ? { lat: destination.lat, lng: destination.lng } : null;
  const ints = new Set((parsed.preferences && parsed.preferences.interests) || []);
  const inSeason = today.slice(5) >= "10-15" || today.slice(5) <= "01-05";
  const isFlorida = !destination || destination.state === "FL";
  const dinnerAndShow = wantsDatedDinnerAndShow(parsed);
  const queries = dinnerAndShow ? ["dinner " + destination.name] : plannerInventoryQueries(parsed);
  const [lists, xmas, curated] = await Promise.all([
    Promise.all(queries.map((q) => ownedSearch(deps, q, origin, dinnerAndShow))),
    isFlorida && (inSeason || ints.has("christmas") || ints.has("lights")) ? christmasCards(deps, destination) : Promise.resolve([]),
    isFlorida && deps.curated !== false ? (deps.fetchCuratedEvents || fetchCuratedEvents)({ signal: AbortSignal.timeout(2500), upcomingFrom: today }).catch(() => []) : Promise.resolve([]),
  ]);
  const buzz = Array.isArray(deps.grokBuzz)
    ? deps.grokBuzz
    : (destination && destination.name ? await buzzCatalogForCity(destination.name).catch(() => []) : []);
  const groups = withGrokBuzzCatalog([
    { sourceKind: "christmas", items: xmas },
    ...lists.map((items) => ({ sourceKind: "owned_search", items })),
    { sourceKind: "curated_events", items: curated },
  ], buzz);
  const inventory = buildGroundedCandidatePool(groups, { destination, maxRadiusKm: 58, today });
  if (dinnerAndShow) {
    const byId = new Map(inventory.map((c) => [c.id, c]));
    for (const { items } of groups) {
      for (const row of items) {
        const c = byId.get(row?.id || (row?.event_id && "event:" + row.event_id));
        if (c?.itemType === "event" && typeof row.venue === "string") c.venue = row.venue;
      }
    }
    const date = parsed.dates.days[0];
    const performances = (deps.scheduledPerformancesForDate || scheduledPerformancesForDate)(destination.name, date);
    for (const row of performances) {
      if (row.date !== date || row.city !== destination.name) continue;
      let c = byId.get(row.id) || inventory.find((item) => item.detailHref === row.href);
      if (!c) {
        c = normalizeGroundedCandidate({ ...row, kind: "event", start_date: date, end_date: date }, "scheduled_performance");
        if (!c || !isEntityInDestinationMetro(c, destination, 58)) continue;
        inventory.push(c);
      }
      c.performance = row;
      c.venue = row.venue;
    }
  }
  return inventory;
}

/** Gather the grounded candidate pool for a parsed request. */
export async function gatherCandidates(parsed, deps = {}) {
  return (await gatherInventory(parsed, deps)).filter((c) => fitsPreferences(c, parsed));
}

/** Find each named place in the pool, or in Wayfind's own search near the city. */
export async function resolveNamedStops(names, pool, destination, deps = {}, parsed = null) {
  const matched = [];
  const unmatched = [];
  const excluded = [];
  const byId = new Map(pool.map((c) => [c.id, c]));
  const origin = destination ? { lat: destination.lat, lng: destination.lng } : null;
  for (const name of names || []) {
    const local = pool.filter((c) => nameMatches(name, c.name));
    let hit = local.find((c) => fitsPreferences(c, parsed));
    let conflict = !hit && local.length > 0;
    if (!hit && !conflict) {
      const found = await ownedSearch(deps, name, origin, wantsDatedDinnerAndShow(parsed));
      for (const raw of found) {
        const cand = normalizeGroundedCandidate(raw, "owned_search");
        if (!cand || !nameMatches(name, cand.name) || !isEntityInDestinationMetro(cand, destination, 58)) continue;
        const known = byId.get(cand.id);
        if (!fitsPreferences(cand, parsed) || (known && !fitsPreferences(known, parsed))) {
          conflict = true;
          continue;
        }
        hit = known || cand;
        if (!known) { pool.push(cand); byId.set(cand.id, cand); }
        break;
      }
    }
    if (hit && !matched.some((m) => m.id === hit.id)) matched.push(hit);
    else if (!hit && conflict) excluded.push(name);
    else if (!hit) unmatched.push(name);
  }
  return { matched, unmatched, excluded };
}

function quality(c) {
  return c.wfScore || (c.rating ? c.rating * 18 : 50);
}

// Raw Google type tokens ("peruvian_restaurant") read as plain words on the
// card ("Peruvian restaurant"); generic tokens that say nothing are dropped.
const GENERIC_TYPES = new Set(["point_of_interest", "establishment", "premise", "food", "store", "tourist_attraction"]);
/** "peruvian_restaurant" -> "Peruvian restaurant"; null for generic or empty. PURE. */
export function stopTypeLabel(raw) {
  if (typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!key || GENERIC_TYPES.has(key)) return null;
  const words = key.replace(/_+/g, " ").trim();
  return words ? (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 50) : null;
}

// The shared planner's slot fillers ("…for dinner", "Easy morning start…")
// can land on a stop at another hour once the day is ordered by time, so on a
// card they read wrong. The stop's own Wayfind line, or a plain one, replaces them.
const PLANNER_SLOT_LINES = new Set([
  "Easy morning start in the same neighborhood cluster.",
  "Grouped nearby so you are not driving across town for dinner.",
  "Nearby stop in the same area.",
]);
function stopWhy(s, c) {
  const why = s && s.why ? String(s.why).trim() : "";
  if (why && !PLANNER_SLOT_LINES.has(why)) return why.slice(0, 200);
  if (c && c.take) return String(c.take).slice(0, 200);
  return why ? "Close to your other stops." : null;
}

/** The client shape of one stop. PURE. */
export function clientStop(s, catalogMap) {
  const c = catalogMap.get(String(s.id)) || s;
  const href = typeof c.detailHref === "string" && INTERNAL_HREF_RX.test(c.detailHref) ? c.detailHref : null;
  const ticketHref = typeof c.ticketUrl === "string" && PARTNER_GO_RX.test(c.ticketUrl) ? c.ticketUrl : null;
  const lat = Number(c.lat), lng = Number(c.lng);
  return {
    id: String(c.id),
    name: String(c.name || "").slice(0, 100),
    kind: c.itemType === "event" ? "event" : "place",
    type: stopTypeLabel(c.type),
    city: c.city ? String(c.city).slice(0, 50) : null,
    lat: Number.isFinite(lat) ? Number(lat.toFixed(5)) : null,
    lng: Number.isFinite(lng) ? Number(lng.toFixed(5)) : null,
    photo: typeof c.photo === "string" && (c.photo.startsWith("/") || c.photo.startsWith("https://")) ? c.photo : null,
    href,
    ticket: ticketHref ? { href: ticketHref, label: String(c.ticketLabel || "Get Tickets").replace(/\s*↗\s*$/, "").slice(0, 40) } : null,
    price: c.price || null,
    fixedTime: c.itemType === "event" && c.startTime ? String(c.startTime).slice(0, 12) : null,
    slot: s.slotLabel || null,
    why: stopWhy(s, c),
    hoursNote: s.confidence && s.confidence.level && s.confidence.level !== "confirmed" ? "Check hours before you go" : null,
  };
}

/** Travel lines between consecutive stops (labeled estimates + a real route link). PURE. */
export function withTravel(stops) {
  return stops.map((s, i) => {
    const next = stops[i + 1];
    if (!next) return { ...s, travelToNext: null };
    const est = travelEstimate(s, next);
    return { ...s, travelToNext: est ? { ...est, directions: legDirectionsUrl(s, next) } : null };
  });
}

function clockLabel(minutes) {
  const hour = Math.floor(minutes / 60);
  return (hour % 12 || 12) + ":" + String(minutes % 60).padStart(2, "0") + (hour < 12 ? " AM" : " PM");
}

function curtainTimes(c, date) {
  if (c.itemType !== "event" || !/^\/(?:florida-events|events)\/[\w%/-]+$/.test(c.performance?.href || c.detailHref || "")) return [];
  if (![c.performance?.category, ...c.tags].some((t) => /^(?:theat(?:er|re)|musical|ballet|opera|concert|concerts|live[-_ ]music|symphony|comedy|performing[-_ ]arts)$/i.test(t))) return [];
  if (!canScheduleOnDate(c, date).allowed || noSaleKind({ event_status: c.eventStatus, ticket_status: c.ticketStatus })) return [];
  const schedule = c.visitSchedule || c.recurringSchedule;
  const sessions = eventSessionsOnDay({ start_date: c.startDate, end_date: c.endDate, occurrence_dates: c.occurrenceDates,
    event_status: c.eventStatus, visit_schedule: schedule, closed_dates: c.closedDates, exception_dates: c.exceptionDates, canceled_dates: c.canceledDates }, date);
  if (Array.isArray(sessions) && !sessions.length) return [];
  // A verified date's curtain list can replace a season listing's placeholder
  // time. A broad event date range alone cannot prove any curtain.
  const oneNight = c.startDate === date && (!c.endDate || c.endDate === date);
  const clocks = c.performance?.startTimes || (Array.isArray(sessions) ? sessions.map((s) => s?.[0]) : oneNight ? [c.startTime] : []);
  const availability = c.ticketAvailabilityByDate?.[date];
  if (availability === false || noSaleKind({ ticket_status: availability })) return [];
  return clocks.filter((t) => typeof t === "string" && /^(?:\d{1,2}:\d{2}(?::\d{2})?|\d{1,2}(?::\d{2})?\s*[ap]m)$/i.test(t)).map((t) => parseClockMinutes(t.replace(/^(\d{1,2}:\d{2}):\d{2}$/, "$1")))
    .filter((minute) => {
      if (minute == null || minute < 18 * 60) return false;
      const key = String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
      return availability?.[key] !== false && !noSaleKind({ ticket_status: availability?.[key] });
    });
}

function restaurantType(c) {
  if (c.itemType !== "place") return null;
  if (/^(?:breakfast_restaurant|brunch_restaurant|coffee_shop|cafe|juice_shop|bakery|dessert_shop|ice_cream_shop)$/i.test(c.primaryType || "")) return null;
  const types = [c.primaryType, ...c.tags];
  return types.find((t) => t && /^(?:(?:[\w-]+_)*restaurant|diner|bistro|steak_house|steakhouse|pizzeria)$/i.test(t)) || null;
}

function dinnerHours(c, date, minute, zone) {
  const noon = Date.parse(date + "T12:00:00Z");
  const offset = utcOffsetMinutesForTimezone(zone, noon);
  const at = Date.parse(date + "T00:00:00Z") + (minute - offset) * 60_000;
  if (c.ownedHours) {
    const status = evaluateOwnedHoursStatus({ ...c.ownedHours, timezone: zone, utcOffsetMinutes: offset }, at);
    if (status.confidence !== "confirmed") return "unknown";
    return status.open && !(status.nextTransition?.inMinutes < 60) ? "open" : "closed";
  }
  const hours = c.regularOpeningHours?.periods?.length ? c.regularOpeningHours : parseWeekdayDescriptionsToPeriods(c.weekdayDescriptions);
  if (!hours?.periods?.length) return "unknown";
  const status = businessStatus({ oh: hours, specialHours: c.specialHours, utcOffset: offset }, at);
  return status.open && !(status.nextTransition?.inMinutes < 60) ? "open" : "closed";
}

function dinnerOption(c, show, curtain, date, timing = null) {
  const type = restaurantType(c);
  if (!type || !isOperational(c.businessStatus) || !canScheduleOnDate(c, date).allowed || !INTERNAL_HREF_RX.test(c.detailHref || "")) return null;
  if (![c.lat, c.lng, show.lat, show.lng].every(Number.isFinite)) return null;
  const travel = travelEstimate(c, show);
  if (!travel || travel.minutes > 45) return null;
  const last = Math.floor((curtain - 60 - travel.minutes - 20) / 15) * 15;
  const preferred = Math.floor((curtain - 135) / 15) * 15;
  const slots = [];
  for (let minute = Math.max(16 * 60, preferred - 45); minute <= last; minute += 15) slots.push(minute);
  slots.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
  const zone = show.performance?.timezone || show.timeZone || c.ownedHours?.timezone || floridaTimezoneForCoords(c.lat, c.lng);
  let unconfirmed = null;
  const requestedSlots=timing?new Set(timing.slots(c,date,60).map(parseClockMinutes)):null;
  for (const minute of slots) {
    if(requestedSlots&&!requestedSlots.has(minute))continue;
    const status = dinnerHours(c, date, minute, zone);
    const option = { c, type, minute, confirmed: status === "open", travel: travel.minutes };
    if (status === "open") return option;
    if (!timing && status === "unknown" && !unconfirmed) unconfirmed = option;
  }
  return unconfirmed;
}

function dinnerAndShowPlan(parsed, pool, matched, unmatched, excluded, timing = null) {
  const city = parsed.destination.name;
  const date = parsed.dates.days[0];
  const forms = new Set([normalizeCityText(city), ...cityNameForms(parsed.destination.slug)]);
  // /api/search cards put the owned locality in address. Require its own
  // city or a whole address component; proximity alone includes nearby towns.
  const local = pool.filter((c) => String(c.city || c.address || "").split(",").some((part) => forms.has(normalizeCityText(part)))
    && (!c.venue || fitsPreferences({ ...c, name: c.venue }, parsed)));
  const namedEvents = matched.filter((c) => c.itemType === "event");
  const namedDining = matched.filter(restaurantType);
  const requested = requestedCurtainMinute(parsed.raw || "");
  const shows = local.filter((c) => !namedEvents.length || namedEvents.includes(c))
    .flatMap((show) => {
      const requestedSlots=timing?new Set(timing.slots(show,date).map(parseClockMinutes)):null;
      return curtainTimes(show, date).filter(curtain => (requested == null || curtain === requested) &&
        (!requestedSlots || requestedSlots.has(curtain))).map(curtain => ({show,curtain}));
    });
  shows.sort((a, b) => Number(Boolean(b.show.performance)) - Number(Boolean(a.show.performance)) || a.curtain - b.curtain);
  const localDining = local.filter((c) => restaurantType(c) && (!namedDining.length || namedDining.includes(c)));
  for (const { show, curtain } of shows) {
    const options = localDining.map((c) => dinnerOption(c, show, curtain, date, timing)).filter(Boolean);
    const wantsLocal = /\blocal\b/i.test(parsed.raw || "");
    const available = wantsLocal ? options.filter(({ c }) => !isChainBrand(c.name)) : options;
    available.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || a.travel - b.travel || quality(b.c) - quality(a.c));
    const dinner = available[0];
    if (!dinner) continue;
    const meal = clientStop({ ...dinner.c, city, type: dinner.type, slotLabel: clockLabel(dinner.minute), why: dinner.c.take || "Dinner before the performance." }, new Map());
    meal.suggestedBeforeStopId = show.id;
    if (!dinner.confirmed) meal.hoursNote = "Check dinner hours before you go";
    const performance = clientStop({ ...show, type: show.performance?.category || show.category || show.type, startTime: clockLabel(curtain),
      city, detailHref: show.performance?.href || show.detailHref, why: show.venue ? "Performance at " + show.venue + "." : show.take }, new Map());
    performance.venue = show.venue || null;
    if(timing){
      performance.slot=clockLabel(curtain);
      if(!hasSingleExactTicketSession(show,date,performance.slot))performance.ticket=null;
    }
    return { ok: true, unmatched, excluded, pool: [], itinerary: { v: 1, title: city + " Dinner and a Show", city, state: parsed.destination.state,
      startDate: date, endDate: date, days: [{ date, label: formatStopDate(date), stops: withTravel([meal, performance]) }] } };
  }
  return { ok: false, reason: timing ? "time_window_unverified" : shows.length ? "no_dinner" : "no_timed_show", unmatched, excluded };
}

/**
 * Build the itinerary. Returns { ok, itinerary, pool, unmatched } or { ok:false, reason }.
 * `pool` is the list the visitor can add stops from (real candidates not already planned).
 */
export async function buildItinerary(parsed, { mustInclude = [], deps = {} } = {}) {
  if (parsed.requestedVisitWindow?.invalid) return { ok:false, reason:"invalid_time_window" };
  const timing=planDayRequestedTiming(parsed);
  const atSomeTime=(candidate,date)=>!timing || timing.slots(candidate,date).length>0;
  const inventory = await gatherInventory(parsed, deps);
  const { matched, unmatched, excluded } = await resolveNamedStops(mustInclude, inventory, parsed.destination, deps, parsed);
  const pool = inventory.filter((c) => fitsPreferences(c, parsed));
  if (wantsDatedDinnerAndShow(parsed) && matched.filter(restaurantType).length <= 1
      && matched.filter((c) => c.itemType === "event").length <= 1 && matched.every((c) => c.itemType === "event" || restaurantType(c))) {
    return dinnerAndShowPlan(parsed, pool, matched, unmatched, excluded, timing);
  }
  if (!pool.length) return { ok: false, reason: "no_candidates", unmatched, excluded };
  // Bookable stops first (owner 2026-12-16): mark which candidates carry a
  // real tracked book or ticket button before the plan is picked.
  const fetchProducts = deps.fetchPlaceProducts || fetchPlaceProducts;
  const knownProducts = await markBookableCandidates(pool, { surface: PLAN_DAY_BOOK_SURFACE, rank: quality }, { fetchPlaceProducts: fetchProducts });
  const plan = buildDeterministicPlan(parsed, pool, { seedPlace: matched[0] || null, timing });
  if (!plan || !Array.isArray(plan.days) || !plan.days.length) return { ok: false, reason: timing ? "time_window_unverified" : "no_plan", unmatched, excluded };
  const catalogMap = new Map(pool.map((c) => [String(c.id), c]));

  // Every other named place the visitor asked for goes into the day with the
  // most room on which Wayfind's data allows it.
  let rawDays = plan.days.map((d) => ({ date: d.date, areaSummary: d.areaSummary, stops: d.stops.map((s) => ({ id: s.id, why: s.why })) }));
  let changed = false;
  for (const m of matched.slice(1)) {
    if (rawDays.some((d) => d.stops.some((s) => String(s.id) === String(m.id)))) continue;
    const day = rawDays
      .filter((d) => d.stops.length < MAX_STOPS_PER_DAY && (!d.date || canScheduleOnDate(m, d.date).allowed) && atSomeTime(m, d.date))
      .sort((a, b) => a.stops.length - b.stops.length)[0];
    if (day) { day.stops.push({ id: m.id, why: m.take || "On your list." }); changed = true; }
    else unmatched.push(m.name + " (no open day in this plan)");
  }
  // Christmas or lights in the request: each dated day gets one real Christmas
  // event that runs that day when the planner left none.
  if (wantsChristmas(parsed)) {
    const planned = new Set(rawDays.flatMap((d) => d.stops.map((s) => String(s.id))));
    const named = new Set(matched.map((m) => String(m.id)));
    for (const day of rawDays) {
      if (!day.date || day.stops.some((s) => isChristmasEvent(catalogMap.get(String(s.id))))) continue;
      const pick = pool
        .filter((c) => isChristmasEvent(c) && !planned.has(String(c.id)) && canScheduleOnDate(c, day.date).allowed && atSomeTime(c, day.date))
        .sort((a, b) => quality(b) - quality(a))[0];
      if (!pick) continue;
      const stop = { id: pick.id, why: pick.take || "A Christmas night that runs this day." };
      if (day.stops.length < MAX_STOPS_PER_DAY) day.stops.push(stop);
      else {
        let at = -1;
        for (let i = day.stops.length - 1; i >= 0; i--) {
          const c = catalogMap.get(String(day.stops[i].id));
          if (!named.has(String(day.stops[i].id)) && !(c && c.itemType === "event")) { at = i; break; }
        }
        if (at < 0) continue;
        day.stops[at] = stop;
      }
      planned.add(String(pick.id));
      changed = true;
    }
  }
  const proposedDays = changed ? enrichPlanDays(rawDays, catalogMap, { timing, dinnerFirst: Boolean(timing&&wantsDatedDinnerAndShow(parsed)) }).days : plan.days;
  const days = !timing ? proposedDays : proposedDays.map(day => ({
    ...day,
    stops: day.stops.filter(stop => {
      const candidate = catalogMap.get(String(stop.id));
      const minute = parseClockMinutes(stop.slotLabel);
      const checked = minute !== null && timing.slots(candidate, day.date).some(label => parseClockMinutes(label) === minute);
      if (!checked && candidate) excluded.push(candidate.name + " (time not confirmed within your window)");
      return checked;
    }),
  }));
  if (timing && !days.some(day => day.stops.length)) return { ok:false, reason:"time_window_unverified", unmatched, excluded };
  const used = new Set(days.flatMap((d) => d.stops.map((s) => String(s.id))));
  const baseDays = days.map((d) => ({
    date: d.date,
    label: d.label || d.date,
    stops: withTravel(d.stops.map(s => {
      const stop = clientStop(s, catalogMap);
      return timing && stop.kind === "event" ? { ...stop, fixedTime:s.slotLabel } : stop;
    })),
  }));
  // Book buttons (owner 2026-12-16): every button comes from Wayfind's own
  // tracked partner routes (lib/plannerBookActions.js), never from the model.
  const placeIds = baseDays.flatMap((d) => d.stops).filter((s) => s.kind === "place").map((s) => s.id);
  const missing = placeIds.filter((id) => !(id in knownProducts));
  const products = { ...knownProducts, ...(missing.length ? await fetchProducts(missing) : {}) };
  const booked = attachPlanBooking({ days: baseDays, city: plan.city, state: plan.state }, (id) => catalogMap.get(id) || null, { surface: PLAN_DAY_BOOK_SURFACE, products });
  const outDays = booked.days.map((d) => ({
    ...d,
    stops: d.stops.map(({ book, ...s }) => {
      // A time-specific stop must not inherit a generic series/other-session
      // ticket. Keep its own event detail link instead of substituting tickets.
      if (timing && s.kind === "event" && !hasSingleExactTicketSession(catalogMap.get(String(s.id)), d.date, s.slot))
        return { ...s, ticket:null };
      return book ? { ...s, ticket: { href: book.href, label: book.label } } : s;
    }),
  }));
  const addPool = pool
    .filter((c) => !used.has(String(c.id)) && (!timing || parsed.dates.days.some(date=>atSomeTime(c,date))))
    .sort((a, b) => quality(b) - quality(a))
    .slice(0, 16)
    .map((c) => clientStop({ id: c.id }, catalogMap));
  return {
    ok: true,
    itinerary: {
      v: 1,
      title: plan.title,
      city: plan.city,
      state: plan.state,
      startDate: plan.startDate,
      endDate: plan.endDate,
      days: outDays,
      tripBook: booked.tripBook,
    },
    pool: addPool,
    unmatched,
    excluded,
  };
}
