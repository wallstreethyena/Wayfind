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
//   4. NO ADS. Every link is a gowayfind.com page, never a partner or
//      affiliate link, and commission never touches an order.
//   5. NEVER GUESS. An unknown fact is left out. A sold out, cancelled or
//      postponed event is never offered as something to do.
// Locked by scripts/test-claude-connector.mjs.
import { COVERED_CITIES, cityNameForms, normalizeCityText } from "./landingCities.js";
import { SITE_URL } from "./site.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";
import { windowRange } from "./eventsList.js";
import { isEligible, isFloridaEvent, distanceMi, dateRangeLabel } from "./curatedEvents.js";
import { eventDatesLabel, occurrenceDatesFor } from "./eventOccurrences.js";
import { eventCostSummary, eventHoursOnDay, eventIsOpenRun, eventRestrictions, eventSessionsOnDay, EVENT_OPEN_RUN_DAYS } from "./eventVisitFacts.js";
import { withVerifiedEventFacts } from "./eventOverviewCopy.js";
import { withTampaPassFacts } from "./eventPageImage.js";
import { visitorScheduleNote } from "./visitorScheduleNote.js";
import { noSaleKind } from "./ticketAvailability.js";
import { assessedScore } from "./eventAssessment.js";
import { toDisplayScore } from "./score.js";
import { hasCleanPlaceSlug, placePath } from "./placePaths.js";

export const DEFAULT_LIMIT = 8;
export const MAX_LIMIT = 20;
export const MAX_WINDOW_DAYS = 92;
export const EVENT_RADIUS_MI = 25;
const DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RX = /^[a-z0-9][a-z0-9-]{0,159}$/;
const PLACE_ID_RX = /^[A-Za-z0-9_-]{6,160}$/;
const TRACK = "utm_source=claude&utm_medium=connector";

/** A mistake the caller can fix. Its message is shown to the assistant as is. */
export class ToolInputError extends Error {}

const FL_CITIES = Object.entries(COVERED_CITIES).filter(([, c]) => c.state === "FL");
export const CITY_NAMES = FL_CITIES.map(([, c]) => c.name).sort();
const CITY_BY_FORM = new Map(FL_CITIES.flatMap(([slug, c]) => cityNameForms(slug).map((form) => [form, { slug, ...c }])));

const page = (path) => `${SITE_URL}${path}?${TRACK}`;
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

/** The first day in the window this event can run, or null when it does not. */
export function firstDayInWindow(event, { start, end }) {
  const from = event.start_date;
  if (!DAY_RX.test(String(from || ""))) return null;
  const until = event.end_date || (eventIsOpenRun(event) ? addDays(from, EVENT_OPEN_RUN_DAYS) : from);
  const days = occurrenceDatesFor(event);
  for (let day = start > from ? start : from; day <= end && day <= until; day = addDays(day, 1)) {
    if (days && !days.includes(day)) continue;
    const sessions = eventSessionsOnDay(event, day);
    if (Array.isArray(sessions) && !sessions.length) continue; // known to be dark that day
    return day;
  }
  return null;
}

/**
 * True only when we KNOW the event runs that day: its opening day, a listed
 * date, or a stored schedule. A long run ("Dec 2 to Jan 3, Tue to Sat") covers
 * days it is dark, Christmas Day above all, so any other day is not promised.
 */
export function dayConfirmed(e, day) {
  if (!day) return false;
  if (day === e.start_date) return true;
  const days = occurrenceDatesFor(e);
  if (days) return days.includes(day);
  const sessions = eventSessionsOnDay(e, day);
  return Array.isArray(sessions) && sessions.length > 0;
}
const UNCONFIRMED = "Runs during these dates, but Wayfind has not confirmed the exact days. Check the event page before going.";
/** The same verified fact layers the event page prints. */
const withFacts = (e) => withVerifiedEventFacts(withTampaPassFacts(e));

const isFreeEvent = (e) => eventCostSummary(e).startsWith("Free admission");
const eventHref = (e) => page(`/florida-events/${encodeURIComponent(e.slug)}`);

function eventCard(e, day, mi) {
  return known({
    event_id: e.slug,
    name: clean(e.event_name),
    dates: eventDatesLabel(e, dateRangeLabel(e)),
    next_date_in_range: dayConfirmed(e, day) ? day : null,
    hours_that_day: dayConfirmed(e, day) ? eventHoursOnDay(e, day) : null,
    day_not_confirmed: dayConfirmed(e, day) ? null : UNCONFIRMED,
    schedule: dayConfirmed(e, day) ? null : cut(visitorScheduleNote(e.schedule_note), 260),
    venue: clean(e.venue),
    city: clean(e.city),
    miles_from_city: mi == null ? null : Math.round(mi * 10) / 10,
    cost: eventCostSummary(e),
    why_go: cut(e.card_hook, 220),
    url: eventHref(e),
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
    const day = firstDayInWindow(e, window);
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
    events: hits.slice(0, limit).map(({ e, day, mi }) => eventCard(e, day, mi)),
    note: hits.length ? null : "No verified events match. Try more days, a nearby city, or no keyword.",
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
  const possible = status ? null : firstDayInWindow(e, { start: today, end: addDays(today, 365) });
  const next = dayConfirmed(e, possible) ? possible : null;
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
    cost: eventCostSummary(e),
    entry_rules: eventRestrictions(e).slice(0, 6).map((r) => cut(r, 200)),
    about: cut(e.editorial_summary || e.card_hook, 700),
    why_go: cut(e.why_go, 500),
    skip_if: cut(e.skip_if, 300),
    insider_tip: cut(e.insider_tip, 400),
    parking_tip: cut(e.parking_tip, 400),
    how_long: cut(e.duration_recommendation, 160),
    last_checked: DAY_RX.test(String(e.last_verified_at || "").slice(0, 10)) ? String(e.last_verified_at).slice(0, 10) : null,
    url: eventHref(e),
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

async function findPlaces(args, deps) {
  const cityText = text(args, "city", 80, { required: true });
  const city = resolveCity(cityText);
  if (!city) throw new ToolInputError(`Wayfind does not rank places for "${cityText}" yet. Use one of: ${CITY_NAMES.join(", ")}.`);
  const slug = Object.hasOwn(PLACE_CATEGORIES, String(args.category)) ? PLACE_CATEGORIES[args.category] : null;
  if (!slug) throw new ToolInputError(`"category" must be one of: ${Object.keys(PLACE_CATEGORIES).join(", ")}.`);
  const limit = limitOf(args);
  const words = normalizeCityText(text(args, "keyword", 60)).split(" ").filter(Boolean);
  // The keyword narrows the whole pool BEFORE ranking. Filtering the finished
  // top 15 said "no seafood in St. Petersburg".
  const rows = (await deps.readPlaces(slug, city.slug, words.length ? (p) => placeMatches(p, words) : null)) || [];
  return known({
    city: `${city.name}, FL`,
    category: args.category,
    ranking: "Ordered by the Wayfind Score, our own editorial opinion out of 10. Nobody can pay to be listed or moved up.",
    places: rows.filter((p) => p && PLACE_ID_RX.test(String(p.id || "")) && p.name).slice(0, limit).map((p) => known({
      place_id: p.id,
      name: clean(p.name),
      wayfind_score: toDisplayScore(p.governed_score),
      miles_from_center: Number.isFinite(p.distMi) ? Math.round(p.distMi * 10) / 10 : null,
      url: placeHref(p.id),
    })),
    note: rows.length ? null : "Nothing Wayfind ranks here matches. Try another category or no keyword.",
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

const READ_ONLY = Object.freeze({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
const LIMIT_SCHEMA = { type: "integer", minimum: 1, maximum: MAX_LIMIT, description: `How many to return. Default ${DEFAULT_LIMIT}.` };
const schema = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });

const TOOLS = [
  {
    name: "find_events", title: "Find Florida events", run: findEvents,
    description: "Lists verified upcoming events in Florida (festivals, holiday lights, markets, concerts, shows, family events) for a city and dates, with cost and a link. Use when someone asks what is happening or what to do in a Florida city on a day, weekend or date range. Sold out, cancelled and past events are left out.",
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
    description: "Returns the full details Wayfind holds for one Florida event: dates, hours, venue, cost, entry rules, parking and tips. Use with an event_id from find_events.",
    inputSchema: schema({ event_id: { type: "string", maxLength: 160, description: "The event_id from find_events." } }, ["event_id"]),
  },
  {
    name: "find_places", title: "Find top places in a Florida city", run: findPlaces,
    description: "Lists Wayfind's top ranked places in one Florida city for one category, with the Wayfind Score and a link. Use when someone asks for restaurants, beaches, nightlife or attractions in a Florida city.",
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
];

export const TOOL_LIST = TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, ...READ_ONLY } }));
export const hasTool = (name) => TOOLS.some((t) => t.name === name);

/** Run one tool. Throws ToolInputError for a fixable mistake, anything else for an outage. */
export async function runTool(name, args, deps, now = new Date()) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`unknown tool ${name}`);
  const input = args == null ? {} : args;
  const extra = Object.keys(input).filter((k) => !Object.hasOwn(tool.inputSchema.properties, k));
  if (extra.length) throw new ToolInputError(`Unknown input: ${extra.slice(0, 5).map((k) => `"${k.slice(0, 40)}"`).join(", ")}. Allowed: ${Object.keys(tool.inputSchema.properties).join(", ")}.`);
  return tool.run(input, deps, now);
}
