// lib/connectorTools.js: SERVER-ONLY. What the public Wayfind connector
// (POST /api/mcp, protocol in lib/connectorProtocol.js) can answer inside an AI
// assistant such as Claude.
//
// RULES (owner mission 2026-12-23; Anthropic Software Directory Policy):
//   1. READ ONLY. No tool writes, books, buys or signs anyone in.
//   2. FREE, OWNED DATA ONLY: wf_events, wf_inventory, Wayfind's own editorial.
//      Every reader here is inventory-only or cached; none may call a metered
//      provider, because anyone on the internet can call this endpoint.
//   3. NO GOOGLE CONTENT leaves here: no star rating, review count, photo,
//      address, phone or hours of a place. A place answer is its name, area,
//      the Wayfind Score, our own words and a link to its Wayfind page.
//   4. NO ADS, AND ORDER IS NEVER FOR SALE. Results are ranked first (date,
//      our own score, distance), and only then is a booking link attached,
//      from Wayfind's OWN tracked routes (/api/<partner>/go, /hotels-nearby,
//      the event's own ticket action): the same buttons the site shows, so a
//      booking is credited (owner, 2026-12-23: "same tracked partner ticket
//      and hotel links"). A link is never a reason to list, drop or move
//      anything, and every answer that carries one says Wayfind may earn a
//      commission. No sponsored or paid listing exists to show.
//   5. NEVER GUESS. An unknown fact is left out. A sold out, cancelled or
//      postponed event is never offered as something to do.
//   6. NO PAID MODEL. Nothing here calls an AI model. The one tool that would
//      (plan_my_trip) is OFF unless WAYFIND_CONNECTOR_PLANNER=on, is not listed
//      while off, and has a daily cap (docs/connector/README.md).
// Locked by scripts/test-claude-connector.mjs.
import { COVERED_CITIES, LANDING_CITIES, cityNameForms, normalizeCityText } from "./landingCities.js";
import { isNaturalSpring } from "./searchVibes.js";
import { placeAllowed } from "./placeFilter.js";
import { SITE_URL } from "./site.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";
import { windowRange } from "./eventsList.js";
import { overnightNightOf, overnightStillRunning } from "./overnightRun.js";
import { isEligible, isFloridaEvent, distanceMi, dateRangeLabel, eventDetailTicketAction } from "./curatedEvents.js";
import { stayOptions } from "./stayNearby.js";
import { placeProductHref, bookablePlaceProductCode } from "./placeProductHref.js";
import { PLAN_DAY_VIBES, PLAN_DAY_WHEN } from "./planMyDay.js";
import { eventDatesLabel, occurrenceDatesFor } from "./eventOccurrences.js";
import { eventCostSummary, eventHoursOnDay, eventIsOpenRun, eventRestrictions, eventSessionsOnDay, EVENT_OPEN_RUN_DAYS } from "./eventVisitFacts.js";
import { withVerifiedEventFacts } from "./eventOverviewCopy.js";
import { christmasEventPageRow } from "./christmasEventPage.js";
import { CHRISTMAS_PRICE_UNKNOWN_TEXT } from "./christmasCardCopy.js";
import { withTampaPassFacts } from "./eventPageImage.js";
import { visitorScheduleNote } from "./visitorScheduleNote.js";
import { noteConfirmsDay, noteRulesOutDay } from "./connectorNoteDays.js";
import { noSaleKind } from "./ticketAvailability.js";
import { assessedScore } from "./eventAssessment.js";
import { toDisplayScore } from "./score.js";
import { hasCleanPlaceSlug, placePath } from "./placePaths.js";
import { AsyncLocalStorage } from "node:async_hooks";

export const DEFAULT_LIMIT = 8;
export const MAX_LIMIT = 20;
export const MAX_WINDOW_DAYS = 92;
export const EVENT_RADIUS_MI = 25;
const DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RX = /^[a-z0-9][a-z0-9-]{0,159}$/;
const PLACE_ID_RX = /^[A-Za-z0-9_-]{6,160}$/;
// WHICH ASSISTANT ASKED (owner direction 2026-12-24: "one connector per
// assistant, each tagged with its own source"). Every link an answer carries
// is tagged with the assistant that asked, so a visit or a sale from ChatGPT
// is never counted as Claude's. Only these names are ever written into a link;
// a caller we cannot name is "assistant", never a guess. Who the caller is
// comes from lib/connectorProtocol.js connectorAssistant().
export const CONNECTOR_ASSISTANTS = Object.freeze(["claude", "chatgpt", "grok", "gemini"]);
export const UNKNOWN_ASSISTANT = "assistant";
export const cleanAssistant = (value) => {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  return CONNECTOR_ASSISTANTS.includes(v) ? v : UNKNOWN_ASSISTANT;
};
// One request, one caller: runTool() sets it for everything that request builds.
const caller = new AsyncLocalStorage();
const assistantNow = () => cleanAssistant(caller.getStore());
const track = () => `utm_source=${assistantNow()}&utm_medium=connector`;
// The analytics surface every booking link from the connector carries, so a
// sale it starts is told apart from one the site started, per assistant
// ("claude_connector", "chatgpt_connector", ...). Underscores only: Stay22
// splits campaign values on "-".
export const bookSurface = () => `${assistantNow()}_connector`;
export const COMMISSION_NOTE = "Booking links go through Wayfind, which may earn a commission. That never changes which results are listed or their order.";
export const PLACE_VIBES = Object.freeze(["family", "outdoor", "beach", "food", "nightlife", "date_night", "springs"]);

/** A mistake the caller can fix. Its message is shown to the assistant as is. */
export class ToolInputError extends Error {}

const FL_CITIES = Object.entries(COVERED_CITIES).filter(([, c]) => c.state === "FL");
export const CITY_NAMES = FL_CITIES.map(([, c]) => c.name).sort();
const CITY_BY_FORM = new Map(FL_CITIES.flatMap(([slug, c]) => cityNameForms(slug).map((form) => [form, { slug, ...c }])));

const page = (path) => `${SITE_URL}${path}?${track()}`;
// A booking link as the site builds it: our own route (made absolute) or a
// partner's https link that our own ticket action already chose. Anything else
// is dropped, never repaired.
export function bookingUrl(href) {
  const h = String(href || "").trim();
  if (/^\/(?:api\/[a-z0-9_/-]+\/go|hotels-nearby)\?[^\s"'<>\\]*$/i.test(h)) return SITE_URL + h;
  if (/^https:\/\/[a-z0-9.-]+\/[^\s"'<>\\]*$/i.test(h) && h.length <= 2000) return h;
  return null;
}
const sellerName = (provider) => {
  const p = String(provider || "").toLowerCase();
  return { ticketmaster: "Ticketmaster", viator: "Viator", fever: "Fever", stubhub: "StubHub", seatgeek: "SeatGeek", tiqets: "Tiqets", getyourguide: "GetYourGuide", klook: "Klook", undercover_tourist: "Undercover Tourist", citypass: "CityPASS", gocity: "Go City" }[p] || null;
};
const clean = (value) => String(value == null ? "" : value).replace(/\s+/g, " ").trim();
const cut = (value, max) => { const t = clean(value); return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`; };
/** Drop empty values, so a field we do not hold is absent instead of null. */
const known = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length)));

export function resolveCity(value) {
  const form = normalizeCityText(value).replace(/ (?:fl|florida)$/, "").trim();
  return form ? CITY_BY_FORM.get(form) || null : null;
}

function text(args, key, max, { required = false } = {}) {
  const raw = args[key];
  if (raw == null || raw === "") {
    if (required) throw new ToolInputError(`"${key}" is required.`);
    return "";
  }
  if (typeof raw !== "string") throw new ToolInputError(`"${key}" must be text.`);
  const value = clean(raw);
  if (value.length > max) throw new ToolInputError(`"${key}" must be ${max} characters or fewer.`);
  if (required && !value) throw new ToolInputError(`"${key}" is required.`);
  return value;
}

function limitOf(args) {
  if (args.limit == null) return DEFAULT_LIMIT;
  if (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > MAX_LIMIT) throw new ToolInputError(`"limit" must be a whole number from 1 to ${MAX_LIMIT}.`);
  return args.limit;
}

const utc = (day) => new Date(`${day}T00:00:00Z`);
const addDays = (day, n) => { const d = utc(day); d.setUTCDate(d.getUTCDate() + n); return utcCalendarDateKey(d); };
function dayOf(args, key) {
  const value = text(args, key, 10);
  if (!value) return "";
  if (!DAY_RX.test(value) || !Number.isFinite(utc(value).getTime()) || utcCalendarDateKey(utc(value)) !== value) throw new ToolInputError(`"${key}" must be a real date written YYYY-MM-DD.`);
  return value;
}

/** The days asked about, in Florida time. Never starts before today. */
export function eventWindow(args, now = new Date()) {
  const today = siteTodayStr(now);
  let start = dayOf(args, "start_date");
  let end = dayOf(args, "end_date");
  if (start || end) {
    if (args.when) throw new ToolInputError('Use either "when" or "start_date" and "end_date", not both.');
    start = start || today;
    end = end || start;
  } else {
    const when = args.when == null ? "next_7_days" : args.when;
    if (when === "today") { start = today; end = today; }
    else if (when === "tomorrow") { start = addDays(today, 1); end = start; }
    else if (when === "this_weekend") ({ start, end } = windowRange("this-weekend", now));
    else if (when === "next_7_days") { start = today; end = addDays(today, 6); }
    else if (when === "next_30_days") { start = today; end = addDays(today, 29); }
    else throw new ToolInputError('"when" must be today, tomorrow, this_weekend, next_7_days or next_30_days.');
  }
  if (end < start) throw new ToolInputError('"end_date" must not be before "start_date".');
  if (end < today) throw new ToolInputError(`Those dates have passed. Today in Florida is ${today}.`);
  if (start < today) start = today;
  if (end > addDays(start, MAX_WINDOW_DAYS - 1)) throw new ToolInputError(`Ask about ${MAX_WINDOW_DAYS} days or fewer at a time.`);
  return { start, end };
}

/** The first day in the window this event can run, or null when it does not (dark, closed or outside its run). */
export function firstDayInWindow(event, { start, end }) {
  const from = event.start_date;
  if (!DAY_RX.test(String(from || ""))) return null;
  // One night stored as two dates (Dec 31 to Jan 1) runs on the day it starts only.
  const until = overnightNightOf(event) || event.end_date || (eventIsOpenRun(event) ? addDays(from, EVENT_OPEN_RUN_DAYS) : from);
  const days = occurrenceDatesFor(event);
  for (let day = start > from ? start : from; day <= end && day <= until; day = addDays(day, 1)) {
    if (days && !days.includes(day)) continue;
    const sessions = eventSessionsOnDay(event, day);
    if (Array.isArray(sessions) && !sessions.length) continue; // known to be dark that day
    // A day the event's own written schedule closes ("Closed Dec 24, 25, 31 and
    // Jan 1") is dark too, unless a structured date or session list says otherwise.
    if (!days && !Array.isArray(sessions) && noteRulesOutDay(event, day)) continue;
    return day;
  }
  return null;
}

/**
 * True only when we KNOW the event runs that day: its opening day, a listed
 * date, a stored schedule, or its own written schedule naming that date or
 * weekday plainly (lib/connectorNoteDays.js, 2026-12-26: "Sat Dec 26 ... 2 PM
 * and 7 PM" and "Saturdays only" were answered as unconfirmed on that Saturday).
 * A long run ("Dec 2 to Jan 3, Tue to Sat; not every date is a performance")
 * covers days it is dark, Christmas Day above all, so a hedged note, a holiday
 * read from a cadence, or a day the note rules out is never promised.
 */
export function dayConfirmed(e, day) {
  if (!day) return false;
  if (day === e.start_date) return true;
  const days = occurrenceDatesFor(e);
  if (days) return days.includes(day);
  const sessions = eventSessionsOnDay(e, day);
  if (Array.isArray(sessions)) return sessions.length > 0;
  return noteConfirmsDay(e, day);
}

/**
 * The first day in the window we can promise, from `from` on, or null. A
 * "Saturdays only" market asked about Thursday to Sunday answers Saturday,
 * not an unconfirmed Thursday.
 */
export function firstConfirmedDayInWindow(e, from, { end }) {
  for (let day = from; day && day <= end; day = addDays(day, 1)) {
    const possible = firstDayInWindow(e, { start: day, end: day });
    if (possible && dayConfirmed(e, possible)) return possible;
  }
  return null;
}
const UNCONFIRMED = "Runs during these dates, but Wayfind has not confirmed the exact days. Check the event page before going.";
/** The same verified fact layers the event page prints. */
const withFacts = (e) => withVerifiedEventFacts(withTampaPassFacts(e));

/**
 * The cost line the event's own Wayfind page prints (`publicCost` in
 * app/florida-events/[slug]/page.js): the page's Christmas layer
 * (lib/christmasEventPage.js) first, so its verified research price line wins,
 * and only then eventCostSummary. 2026-12-30, real data (Tampa, Dec 31): the
 * connector said "Check admission" for the Victorian Christmas Stroll, whose
 * page says "Adults $20; seniors 65+ $18; ...", and for Holiday Lights in the
 * Gardens, whose page says "no tickets; $10 suggested donation per person over
 * 12". A page line that names no price ("Price not announced", "Ticketed")
 * never replaces a price we already hold, so "Check admission" shows only when
 * neither has one. A bare "Free" reads "Free admission" (lib/eventPriceFact.js),
 * or the fuller free wording we hold ("Free admission · paid activities").
 * Never a new fact: every word comes from what the page or the row holds.
 */
const NO_PRICE_PAGE_LINES = new Set([CHRISTMAS_PRICE_UNKNOWN_TEXT, "Ticketed"]);
export function eventPageCost(e) {
  let row = null;
  try { row = christmasEventPageRow(e, e.slug); } catch { row = null; }
  const shown = row ? withFacts(row) : e;
  const line = clean(shown && shown.christmas_price_line);
  // No Christmas line: the page prints eventCostSummary over its own row (which
  // carries the visit facts the page layer adds). A Christmas listing whose line
  // names no price keeps the price the row already holds.
  const held = eventCostSummary(line ? e : shown);
  if (!line || NO_PRICE_PAGE_LINES.has(line)) return held;
  if (/^free\.?$/i.test(line)) return held.startsWith("Free admission") ? held : "Free admission";
  return line;
}
const isFreeEvent = (e) => eventPageCost(e).startsWith("Free admission");
const eventHref = (e) => page(`/florida-events/${encodeURIComponent(e.slug)}`);

/** The event's own ticket button, the same one its Wayfind page shows, or null. */
export function eventTickets(e, today) {
  let action = null;
  try { action = eventDetailTicketAction(e, { surface: bookSurface(), today }); } catch { action = null; }
  const url = action && bookingUrl(action.href);
  if (!url) return null;
  const label = clean(String(action.label || "Get tickets").replace(/\s*↗\s*$/, "")).slice(0, 40) || "Get tickets";
  return known({ label, seller: sellerName(action.provider) || (action.kind === "organizer" ? "Official ticket page" : null), url });
}

/** Hotels (our own hotel cards for that night) and Vrbo homes where we cover the area. */
export function stayLinks({ lat, lng, address, near, start, end, today, content, nights = null }) {
  let o = null;
  try {
    o = stayOptions({ lat, lng, address, near, start, end, today, surface: `${bookSurface()}_stay`, homesSurface: `${bookSurface()}_homes`, content });
  } catch { o = null; }
  if (!o) return null;
  // A stay the person asked for (check in and out) replaces the one night an
  // event page prefills. Only the two date parameters change.
  const dated = (href) => {
    if (!nights || !href) return href;
    try {
      const u = new URL(href, SITE_URL);
      if (!u.searchParams.has("checkin") && u.pathname !== "/hotels-nearby" && u.pathname !== "/api/commerce/go") return href;
      u.searchParams.set("checkin", nights.checkin);
      u.searchParams.set("checkout", nights.checkout);
      return u.pathname + u.search;
    } catch { return href; }
  };
  const hotels = o.hotels && bookingUrl(dated(o.hotels.href));
  const homes = o.homes && bookingUrl(dated(o.homes.href));
  if (!hotels && !homes) return null;
  const shownNights = nights || (o.hotels && o.hotels.dates);
  return known({
    nights: shownNights ? `${shownNights.checkin} to ${shownNights.checkout}` : null,
    hotels_url: hotels,
    vacation_homes_url: homes,
    vacation_homes_area: homes && o.homes.market ? clean(o.homes.market) : null,
  });
}

function eventCard(e, day, mi, today) {
  const sure = dayConfirmed(e, day);
  const hours = sure ? eventHoursOnDay(e, day) : null;
  return known({
    event_id: e.slug,
    name: clean(e.event_name),
    dates: eventDatesLabel(e, dateRangeLabel(e)),
    next_date_in_range: sure ? day : null,
    hours_that_day: hours,
    day_not_confirmed: sure ? null : UNCONFIRMED,
    // The written schedule stays whenever we hold no hours for that day: it
    // carries the show times ("Sat Dec 26 ... at 2 PM and 7 PM").
    schedule: hours ? null : cut(visitorScheduleNote(e.schedule_note), 260),
    venue: clean(e.venue),
    city: clean(e.city),
    miles_from_city: mi == null ? null : Math.round(mi * 10) / 10,
    cost: eventPageCost(e),
    why_go: cut(e.card_hook, 220),
    url: eventHref(e),
    tickets: eventTickets(e, today),
  });
}

async function findEvents(args, deps, now) {
  const window = eventWindow(args, now);
  const limit = limitOf(args);
  const cityText = text(args, "city", 80);
  const words = normalizeCityText(text(args, "keyword", 80)).split(" ").filter(Boolean);
  if (args.free_only != null && typeof args.free_only !== "boolean") throw new ToolInputError('"free_only" must be true or false.');
  const rows = (await deps.readEvents()).filter((e) => e && SLUG_RX.test(String(e.slug || "")) && isEligible(e, { now }) && isFloridaEvent(e) && !noSaleKind(e)).map(withFacts);
  const city = cityText ? resolveCity(cityText) : null;
  const cityForm = normalizeCityText(cityText).replace(/ (?:fl|florida)$/, "").trim();
  const statewide = !cityText || cityForm === "florida" || cityForm === "fl";
  const inNamedCity = (e) => normalizeCityText(e.city) === cityForm;
  if (!statewide && !city && !rows.some(inNamedCity)) {
    throw new ToolInputError(`Wayfind has no events for "${cityText}". Leave "city" out for all of Florida, or use one of: ${CITY_NAMES.join(", ")}.`);
  }
  const hits = [];
  for (const e of rows) {
    const mi = city && Number.isFinite(e.lat) && Number.isFinite(e.lng) ? distanceMi(city, e) : null;
    if (!statewide && !(city ? (inNamedCity(e) || normalizeCityText(e.city) === normalizeCityText(city.name) || (mi != null && mi <= EVENT_RADIUS_MI)) : inNamedCity(e))) continue;
    if (args.free_only === true && !isFreeEvent(e)) continue;
    if (words.length) {
      const hay = normalizeCityText([e.event_name, e.short_title, e.venue, e.category, e.subcategory, ...(Array.isArray(e.tags) ? e.tags : []), ...(Array.isArray(e.audience) ? e.audience : []), e.card_hook].filter(Boolean).join(" ").replace(/[_-]/g, " "));
      if (!words.every((w) => hay.includes(w))) continue;
    }
    // "What is on today", asked after midnight, still finds the party that has not closed.
    // A question about Jan 1 as a date, the weekend or the days ahead never does.
    const running = args.when === "today" && overnightStillRunning(e, now);
    const first = running ? overnightNightOf(e) : firstDayInWindow(e, window);
    const day = first && !dayConfirmed(e, first) ? firstConfirmedDayInWindow(e, addDays(first, 1), window) || first : first;
    if (day) hits.push({ e, day, mi, sure: dayConfirmed(e, day) });
  }
  // Soonest first, a confirmed day before an unconfirmed one, then our own
  // editorial score, then nearest. Never commission.
  hits.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)
    || Number(b.sure) - Number(a.sure)
    || assessedScore(b.e) - assessedScore(a.e)
    || (a.mi ?? 999) - (b.mi ?? 999) || String(a.e.slug).localeCompare(String(b.e.slug)));
  return known({
    area: statewide ? "Florida" : city ? `${city.name}, FL and up to ${EVENT_RADIUS_MI} miles around` : `${cityText}, FL`,
    start_date: window.start,
    end_date: window.end,
    total_matches: hits.length,
    events: hits.slice(0, limit).map(({ e, day, mi }) => eventCard(e, day, mi, siteTodayStr(now))),
    note: hits.length ? null : "No verified events match. Try more days, a nearby city, or no keyword.",
    booking_note: hits.length ? COMMISSION_NOTE : null,
    more: page("/florida-events"),
  });
}

async function getEvent(args, deps, now) {
  const slug = text(args, "event_id", 160, { required: true });
  if (!SLUG_RX.test(slug)) throw new ToolInputError('"event_id" must be an event_id returned by find_events.');
  const row = (await deps.readEvents()).find((item) => item && item.slug === slug && isFloridaEvent(item));
  const e = row && withFacts(row);
  if (!e || !isEligible(e, { now })) throw new ToolInputError(`Wayfind has no upcoming event with the id "${slug}". Use find_events to get a current one.`);
  const status = noSaleKind(e);
  const today = siteTodayStr(now);
  const horizon = { start: today, end: addDays(today, 365) };
  const possible = status ? null : firstDayInWindow(e, horizon);
  // A party still going after midnight answers with the night it belongs to.
  const next = !status && overnightStillRunning(e, now) ? overnightNightOf(e)
    : possible && (dayConfirmed(e, possible) ? possible : firstConfirmedDayInWindow(e, addDays(possible, 1), horizon));
  return known({
    event_id: e.slug,
    name: clean(e.event_name),
    status: status ? status.replace("_", " ") : "scheduled",
    dates: eventDatesLabel(e, dateRangeLabel(e)),
    next_date: next,
    hours_that_day: next ? eventHoursOnDay(e, next) : null,
    day_not_confirmed: possible && !next ? UNCONFIRMED : null,
    schedule: cut(visitorScheduleNote(e.schedule_note), 500),
    venue: clean(e.venue),
    address: clean(e.address),
    city: clean(e.city),
    cost: eventPageCost(e),
    entry_rules: eventRestrictions(e).slice(0, 6).map((r) => cut(r, 200)),
    about: cut(e.editorial_summary || e.card_hook, 700),
    why_go: cut(e.why_go, 500),
    skip_if: cut(e.skip_if, 300),
    insider_tip: cut(e.insider_tip, 400),
    parking_tip: cut(e.parking_tip, 400),
    how_long: cut(e.duration_recommendation, 160),
    last_checked: DAY_RX.test(String(e.last_verified_at || "").slice(0, 10)) ? String(e.last_verified_at).slice(0, 10) : null,
    url: eventHref(e),
    tickets: status ? null : eventTickets(e, today),
    stay_nearby: status ? null : stayLinks({ lat: Number(e.lat), lng: Number(e.lng), address: e.address, near: e.venue, start: e.start_date, end: e.end_date, today, content: e.slug }),
    booking_note: status ? null : COMMISSION_NOTE,
  });
}

export const PLACE_CATEGORIES = Object.freeze({ things_to_do: "things-to-do", restaurants: "restaurants", beaches: "beaches", nightlife: "nightlife" });

export function placeHref(id) {
  return page(hasCleanPlaceSlug(id) ? placePath(id) : `/p/${encodeURIComponent(id)}`);
}

/** Every keyword must be in the place's name or its kind ("seafood", "museum"). */
export function placeMatches(p, words) {
  const hay = normalizeCityText(`${p.name} ${placeTypes(p)}`);
  return words.every((w) => hay.includes(w) || (w.length > 3 && w.endsWith("s") && hay.includes(w.slice(0, -1))));
}

function placeTypes(p) {
  return [p.primaryType, ...(Array.isArray(p.types) ? p.types : []), ...(Array.isArray(p.cuisines) ? p.cuisines : [])].filter(Boolean).join(" ").replace(/_/g, " ");
}

function vibeCategory(vibe) {
  if (vibe === "beach") return "beaches";
  if (vibe === "food" || vibe === "date_night") return "restaurants";
  if (vibe === "nightlife") return "nightlife";
  return "things-to-do";
}

export function placeFitsVibe(place, vibe) {
  if (!vibe) return true;
  if (vibe === "springs") return isNaturalSpring(place);
  if (vibe === "family") return placeAllowed("family", null, { name: place.name, types: place.types || place.google_types, primaryType: place.primaryType, primaryCategory: place.primaryCategory });
  if (vibe === "outdoor") return /\b(park|trail|preserve|garden|beach|nature|wildlife|refuge|spring)\b/i.test(`${place.name} ${placeTypes(place)}`);
  if (vibe === "beach" || vibe === "food" || vibe === "nightlife" || vibe === "date_night") return true;
  return false;
}

function cityGuideHref(citySlug, category) {
  if (!LANDING_CITIES[citySlug]) return null;
  const path = category === "restaurants" ? `/restaurants/${citySlug}`
    : category === "beaches" ? `/beaches/${citySlug}`
    : category === "nightlife" ? `/nightlife/${citySlug}`
    : `/things-to-do/${citySlug}`;
  return page(path);
}

async function findPlaces(args, deps, { defaultCategory = null } = {}) {
  const cityText = text(args, "city", 80, { required: true });
  const city = resolveCity(cityText);
  if (!city) throw new ToolInputError(`Wayfind does not rank places for "${cityText}" yet. Use one of: ${CITY_NAMES.join(", ")}.`);
  const vibe = args.vibe == null || args.vibe === "" ? "" : String(args.vibe);
  if (vibe && !PLACE_VIBES.includes(vibe)) throw new ToolInputError(`"vibe" must be one of: ${PLACE_VIBES.join(", ")}.`);
  const categoryKey = args.category == null || args.category === "" ? (vibe ? Object.keys(PLACE_CATEGORIES).find((k) => PLACE_CATEGORIES[k] === vibeCategory(vibe)) : defaultCategory) : String(args.category);
  const slug = Object.hasOwn(PLACE_CATEGORIES, String(categoryKey)) ? PLACE_CATEGORIES[categoryKey] : null;
  if (!slug) throw new ToolInputError(`"category" must be one of: ${Object.keys(PLACE_CATEGORIES).join(", ")}.`);
  const limit = limitOf(args);
  const words = normalizeCityText(text(args, "keyword", 60)).split(" ").filter(Boolean);
  const keep = (p) => (!words.length || placeMatches(p, words)) && placeFitsVibe(p, vibe);
  // The keyword and vibe narrow the whole pool BEFORE ranking. Filtering the
  // finished top 15 said "no seafood in St. Petersburg".
  const rows = (await deps.readPlaces(slug, city.slug, keep)) || [];
  const shown = rows.filter((p) => p && PLACE_ID_RX.test(String(p.id || "")) && p.name).slice(0, limit);
  // Ranked first, then the ONE verified tour or ticket product a place card
  // carries (wf_place_products). A place without one simply has no link.
  const products = shown.length && deps.readProducts ? await deps.readProducts(shown.map((p) => p.id)).catch(() => ({})) : {};
  const bookFor = (p) => {
    const product = products && products[p.id];
    // The place cards' own gate: a beach, park or other free place is never
    // bookable, whatever product row it carries (CLAUDE.md booking integrity).
    const url = product && bookablePlaceProductCode(p, product) ? bookingUrl(placeProductHref(product, { city: city.name, surface: bookSurface(), contentId: p.id })) : null;
    return url ? { label: "Book tickets or a tour", seller: sellerName(product.provider || "viator"), url } : null;
  };
  const places = shown.map((p) => known({
    place_id: p.id,
    name: clean(p.name),
    wayfind_score: toDisplayScore(p.governed_score),
    miles_from_center: Number.isFinite(p.distMi) ? Math.round(p.distMi * 10) / 10 : null,
    url: placeHref(p.id),
    book: bookFor(p),
  }));
  return known({
    city: `${city.name}, FL`,
    category: categoryKey,
    vibe: vibe || null,
    ranking: "Ordered by the Wayfind Score, our own editorial opinion out of 10. Nobody can pay to be listed or moved up.",
    places,
    more: cityGuideHref(city.slug, slug),
    note: rows.length ? null : "Nothing Wayfind ranks here matches. Try another category, vibe or no keyword.",
    booking_note: places.some((p) => p.book) ? COMMISSION_NOTE : null,
  });
}

async function findThingsToDo(args, deps, now) {
  const date = dayOf(args, "date");
  const places = await findPlaces({ ...args, category: args.category || undefined }, deps, { defaultCategory: "things_to_do" });
  if (!date) return places;
  const events = await findEvents({ city: args.city, start_date: date, end_date: date, limit: args.limit }, deps, now);
  return known({
    ...places,
    date,
    events: events.events,
    events_note: events.note,
  });
}

async function getPlace(args, deps) {
  const id = text(args, "place_id", 160, { required: true });
  if (!PLACE_ID_RX.test(id)) throw new ToolInputError('"place_id" must be a place_id returned by find_places.');
  const p = await deps.readPlace(id);
  if (!p || !p.name) throw new ToolInputError("Wayfind has no page for that place_id. Use find_places to get a current one.");
  const closed = p.status === "CLOSED_PERMANENTLY" ? "permanently closed" : p.status === "CLOSED_TEMPORARILY" ? "temporarily closed" : null;
  return known({
    place_id: id,
    name: clean(p.name),
    city: clean(p.city),
    status: closed,
    why_go: closed ? null : cut(p.why, 700),
    known_for: closed ? null : cut(p.knownFor, 300),
    local_tip: closed ? null : cut(p.localTip, 400),
    best_time: closed ? null : cut(p.bestTime, 300),
    note: closed ? null : "Hours, address and photos are on the Wayfind page.",
    url: placeHref(id),
  });
}


async function findStays(args, deps, now) {
  const cityText = text(args, "city", 80, { required: true });
  const city = resolveCity(cityText);
  if (!city) throw new ToolInputError(`Wayfind does not cover "${cityText}" yet. Use one of: ${CITY_NAMES.join(", ")}.`);
  const today = siteTodayStr(now);
  const checkin = dayOf(args, "check_in");
  const checkout = dayOf(args, "check_out");
  if (checkout && !checkin) throw new ToolInputError('Give "check_in" with "check_out".');
  if (checkin && checkin < today) throw new ToolInputError(`That check-in date has passed. Today in Florida is ${today}.`);
  const out = checkin ? (checkout || addDays(checkin, 1)) : null;
  if (checkin && out <= checkin) throw new ToolInputError('"check_out" must be after "check_in".');
  if (checkin && out > addDays(checkin, 30)) throw new ToolInputError("Ask about 30 nights or fewer.");
  const links = stayLinks({ lat: city.lat, lng: city.lng, near: city.name, start: checkin || null, end: checkin || null, today, content: city.slug, nights: checkin ? { checkin, checkout: out } : null });
  if (!links) throw new ToolInputError(`Wayfind has no stay options for ${city.name} yet.`);
  return known({
    city: `${city.name}, FL`,
    ...links,
    how_it_works: "hotels_url opens Wayfind's hotel cards for that area and night, each with a link to that exact hotel. vacation_homes_url opens Vrbo homes for the area, when Wayfind covers it.",
    booking_note: COMMISSION_NOTE,
  });
}

async function findGuides(args, deps) {
  const words = normalizeCityText(text(args, "keyword", 80)).split(" ").filter(Boolean);
  const cityText = text(args, "city", 80);
  const city = cityText ? resolveCity(cityText) : null;
  const cityForms = city ? cityNameForms(city.slug) : cityText ? [normalizeCityText(cityText).replace(/ (?:fl|florida)$/, "").trim()] : [];
  const limit = limitOf(args);
  const rows = (await deps.readGuides()) || [];
  const hits = [];
  for (const g of rows) {
    if (!g || !g.title || !g.path) continue;
    const titleText = normalizeCityText(g.title);
    const hay = normalizeCityText(`${g.title} ${g.description || ""} ${g.area || ""} ${g.keyword || ""}`).replace(/[_-]/g, " ");
    if (cityForms.length && !cityForms.some((f) => hay.includes(f))) continue;
    if (words.length && !words.every((w) => hay.includes(w) || (w.length > 3 && w.endsWith("s") && hay.includes(w.slice(0, -1))))) continue;
    hits.push({ g, inTitle: words.filter((w) => titleText.includes(w)).length });
  }
  // A keyword in the title first; otherwise the order Wayfind lists them in.
  hits.sort((a, b) => b.inTitle - a.inTitle);
  return known({
    total_matches: hits.length,
    guides: hits.slice(0, limit).map(({ g }) => known({ title: clean(g.title), about: cut(g.description, 260), area: clean(g.area), url: page(g.path) })),
    note: hits.length ? null : "No Wayfind guide matches. Try fewer words, or use find_events and find_places.",
    more: page("/guides"),
  });
}

export const PLANNER_ENV = "WAYFIND_CONNECTOR_PLANNER";
export const PLANNER_CAP_ENV = "WAYFIND_CONNECTOR_PLANNER_DAILY_CAP";
export const PLANNER_DEFAULT_DAILY_CAP = 50;
/** The trip planner calls a paid model, so it is OFF unless this is exactly "on". */
export const plannerEnabled = (env = process.env) => String((env || {})[PLANNER_ENV] || "").trim() === "on";
export function plannerDailyCap(env = process.env) {
  const raw = String((env || {})[PLANNER_CAP_ENV] ?? "").trim();
  if (!/^\d+$/.test(raw)) return PLANNER_DEFAULT_DAILY_CAP;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 5000 ? n : PLANNER_DEFAULT_DAILY_CAP;
}

async function planMyTrip(args, deps, now) {
  if (!plannerEnabled(deps.env)) throw new ToolInputError("The trip planner is not available.");
  const cityText = text(args, "city", 80, { required: true });
  const city = resolveCity(cityText);
  if (!city) throw new ToolInputError(`Wayfind does not plan days in "${cityText}" yet. Use one of: ${CITY_NAMES.join(", ")}.`);
  const when = args.when == null ? "today" : args.when;
  if (!PLAN_DAY_WHEN.some((w) => w.id === when)) throw new ToolInputError(`"when" must be one of: ${PLAN_DAY_WHEN.map((w) => w.id).join(", ")}.`);
  const style = args.style == null ? "easy" : args.style;
  if (!PLAN_DAY_VIBES.some((v) => v.id === style)) throw new ToolInputError(`"style" must be one of: ${PLAN_DAY_VIBES.map((v) => v.id).join(", ")}.`);
  if (!deps.plannerAllowed || !(await deps.plannerAllowed(plannerDailyCap(deps.env), siteTodayStr(now)))) {
    throw new ToolInputError("Wayfind's trip planner has reached today's limit. Use find_events and find_places instead, or try again tomorrow.");
  }
  const out = await deps.planTrip({ area: city.slug, when, vibe: style });
  const it = out && out.ok && out.itinerary;
  if (!it || !Array.isArray(it.days)) throw new ToolInputError(cut((out && out.message) || "Wayfind could not build a plan for that. Try another style or a nearby city.", 200));
  const link = (href) => (typeof href === "string" && /^\/[A-Za-z0-9]/.test(href) && !href.startsWith("/api/") ? page(href) : null);
  return known({
    title: cut(it.title, 120),
    city: clean(it.city),
    days: it.days.map((d) => ({
      date: d.date,
      stops: (d.stops || []).map((st) => known({
        time: clean(st.fixedTime || st.slot),
        name: clean(st.name),
        kind: st.kind,
        why: cut(st.why, 240),
        hours_note: st.hoursNote ? clean(st.hoursNote) : null,
        url: link(st.href),
        book: st.ticket && bookingUrl(st.ticket.href) ? { label: clean(st.ticket.label).slice(0, 40) || "Book", url: bookingUrl(st.ticket.href) } : null,
      })),
    })),
    booking_note: COMMISSION_NOTE,
  });
}

const READ_ONLY = Object.freeze({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
const LIMIT_SCHEMA = { type: "integer", minimum: 1, maximum: MAX_LIMIT, description: `How many to return. Default ${DEFAULT_LIMIT}.` };
const schema = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });

const TOOLS = [
  {
    name: "find_events", title: "Find Florida events", run: findEvents,
    description: "Lists verified upcoming events in Florida (festivals, holiday lights, markets, concerts, shows, family events) for a city and dates, with cost, a Wayfind link and, when one exists, the event's ticket link. Use when someone asks what is happening or what to do in a Florida city on a day, weekend or date range. Sold out, cancelled and past events are left out.",
    inputSchema: schema({
      city: { type: "string", maxLength: 80, description: "Florida city, for example Sarasota or Tampa. Leave out for the whole state." },
      when: { type: "string", enum: ["today", "tomorrow", "this_weekend", "next_7_days", "next_30_days"], description: "Time frame in Florida time. Default next_7_days. Do not combine with start_date or end_date." },
      start_date: { type: "string", description: "First day, YYYY-MM-DD." },
      end_date: { type: "string", description: "Last day, YYYY-MM-DD. Defaults to start_date." },
      free_only: { type: "boolean", description: "Only events with free admission." },
      keyword: { type: "string", maxLength: 80, description: "Words the event must match, for example lights, market or kids." },
      limit: LIMIT_SCHEMA,
    }),
  },
  {
    name: "get_event_details", title: "Get event details", run: getEvent,
    description: "Returns the full details Wayfind holds for one Florida event: dates, hours, venue, cost, entry rules, parking, tips, its ticket link and hotels nearby for that night. Use with an event_id from find_events.",
    inputSchema: schema({ event_id: { type: "string", maxLength: 160, description: "The event_id from find_events." } }, ["event_id"]),
  },
  {
    name: "find_things_to_do", title: "Find things to do in a Florida city", run: findThingsToDo,
    description: "Lists Wayfind ranked places in one Florida city or area, with optional date, category or vibe, plus events on that date when a date is given. Each result links to its Wayfind page.",
    inputSchema: schema({
      city: { type: "string", maxLength: 80, description: "Florida city or area, for example Orlando or St. Petersburg." },
      date: { type: "string", description: "Optional day, YYYY-MM-DD. When set, events on that day are included." },
      category: { type: "string", enum: Object.keys(PLACE_CATEGORIES), description: "Optional kind of place. Default things_to_do." },
      vibe: { type: "string", enum: [...PLACE_VIBES], description: "Optional vibe: family, outdoor, beach, food, nightlife, date_night or springs." },
      keyword: { type: "string", maxLength: 60, description: "Narrow the list by name or type, for example museum." },
      limit: LIMIT_SCHEMA,
    }, ["city"]),
  },
  {
    name: "find_places", title: "Find top places in a Florida city", run: (args, deps) => findPlaces(args, deps),
    description: "Lists Wayfind's top ranked places in one Florida city for one category, with the Wayfind Score, a link and, for attractions with a verified tour or ticket, a booking link. Use when someone asks for restaurants, beaches, nightlife, attractions or things to do in a Florida city.",
    inputSchema: schema({
      city: { type: "string", maxLength: 80, description: "Florida city, for example Orlando or St. Petersburg." },
      category: { type: "string", enum: Object.keys(PLACE_CATEGORIES), description: "The kind of place." },
      keyword: { type: "string", maxLength: 60, description: "Narrow the list by name or type, for example seafood or museum." },
      limit: LIMIT_SCHEMA,
    }, ["city", "category"]),
  },
  {
    name: "get_place_details", title: "Get place details", run: getPlace,
    description: "Returns Wayfind's own notes on one place: why go, what it is known for, a local tip and when to visit, if Wayfind has them, plus its page link. Use with a place_id from find_places.",
    inputSchema: schema({ place_id: { type: "string", maxLength: 160, description: "The place_id from find_places." } }, ["place_id"]),
  },
  {
    name: "find_stays", title: "Find places to stay in a Florida city", run: findStays,
    description: "Returns links to hotels and, where Wayfind covers the area, vacation homes in one Florida city, for the nights given. Use when someone asks where to stay or for a hotel or rental in a Florida city.",
    inputSchema: schema({
      city: { type: "string", maxLength: 80, description: "Florida city, for example Sarasota or Orlando." },
      check_in: { type: "string", description: "First night, YYYY-MM-DD. Leave out to browse without dates." },
      check_out: { type: "string", description: "Day of departure, YYYY-MM-DD. Defaults to one night." },
    }, ["city"]),
  },
  {
    name: "find_guides", title: "Find Wayfind's Florida guides", run: findGuides,
    description: "Lists Wayfind's written Florida guides and holiday pages (for example manatees in Crystal River, Christmas lights, New Year's Eve, beaches, theme parks) that match a topic or city, with a short summary and link. Use when someone wants local advice, a planning guide or background on a Florida place or season.",
    inputSchema: schema({
      keyword: { type: "string", maxLength: 80, description: "Topic words, for example manatees, christmas lights or springs." },
      city: { type: "string", maxLength: 80, description: "Florida city or area, for example Tampa or Crystal River." },
      limit: LIMIT_SCHEMA,
    }),
  },
];

// Built and tested, but OFF: it calls a paid model, so it is listed and runs only
// when WAYFIND_CONNECTOR_PLANNER=on (owner, 2026-12-23: "without the planner
// first ... make it so that whenever we want to add the planner, it will be easy").
const PLANNER_TOOL = {
  name: "plan_my_trip", title: "Plan a day in a Florida city", run: planMyTrip,
  description: "Builds a one-day plan in a Florida city from Wayfind's own places and events, in order, with a link and, where one exists, a booking link for each stop. Use when someone asks Wayfind to plan their day.",
  inputSchema: schema({
    city: { type: "string", maxLength: 80, description: "Florida city, for example Sarasota or Orlando." },
    when: { type: "string", enum: PLAN_DAY_WHEN.map((w) => w.id), description: "Which day. Default today." },
    style: { type: "string", enum: PLAN_DAY_VIBES.map((v) => v.id), description: "Kind of day. Default easy (a bit of everything)." },
  }, ["city"]),
};

const listed = ({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, ...READ_ONLY } });
/** The tools every client sees. */
export const TOOL_LIST = TOOLS.map(listed);
/** The tools live right now: the list above, plus the planner only when it is switched on. */
const activeTools = (env = process.env) => (plannerEnabled(env) ? [...TOOLS, PLANNER_TOOL] : TOOLS);
export const listTools = (env = process.env) => activeTools(env).map(listed);
export const hasTool = (name, env = process.env) => activeTools(env).some((t) => t.name === name);

/** Run one tool. Throws ToolInputError for a fixable mistake, anything else for an outage. */
export async function runTool(name, args, deps, now = new Date()) {
  const tool = activeTools(deps && deps.env).find((t) => t.name === name);
  if (!tool) throw new Error(`unknown tool ${name}`);
  const input = args == null ? {} : args;
  const extra = Object.keys(input).filter((k) => !Object.hasOwn(tool.inputSchema.properties, k));
  if (extra.length) throw new ToolInputError(`Unknown input: ${extra.slice(0, 5).map((k) => `"${k.slice(0, 40)}"`).join(", ")}. Allowed: ${Object.keys(tool.inputSchema.properties).join(", ")}.`);
  return caller.run(cleanAssistant(deps && deps.assistant), () => tool.run(input, deps, now));
}
