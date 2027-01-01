// lib/floridaMonthEvents.js: "Florida events in January" (/florida-events/january).
//
// SEO engine 2026-12-23 (owner, voice call: "help me get people to come to my
// site for free"). Search Console Nov 26 to Dec 22: almost every query near the
// first page is a December parade or light show that ends this week, and the
// New Year's pages already carry their links and recrawls. The next wave of
// searches is January ("things to do in Florida in January", "Florida events
// January 2027", "<city> events January"), and Wayfind holds about 220 verified
// Florida events that start in January 2027 with no page that gathers them.
//
// Real data only, the same rules as the Valentine's and New Year's pages:
// - Rows are curated wf_events that pass the /florida-events trust gates
//   (isEligible + isFloridaEvent) and run at least one day of the month.
// - Dates, times and prices come from the row. Nothing is invented, nothing is
//   called sold out, and a ticket button is the event's own ticket action
//   (eventDetailTicketAction), so a sold out or past event gets none.
// - Options, not orders: events sort by date, never by commission.
// - Area comes from the row's county (the field the event team fills on every
//   row), then from the spring break city lists, else "Elsewhere in Florida".
//
// The URL keeps no year: it shows the coming January (this January while it
// runs), so the page keeps its rank from one year to the next.
import { dateRangeLabel, eventDetailTicketAction, eventJsonLd, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { eventDatesLabel, occurrenceDatesFor } from "./eventOccurrences.js";
import { reviewedStayDates } from "./eventStayCalendars.js";
import { eventTicketmasterExactDates } from "./eventTicketmasterExact.js";
import { SPRING_BREAK_REGIONS } from "./springBreak.js";
import { assessedScore, isAssessed } from "./eventAssessment.js";
import { fitSeoTitle } from "./seoTitleFit.js";
import { compactDayRule, compactRuleAllows } from "./scheduleNoteDays.js";
import { overnightNightOf } from "./overnightRun.js";
import { CHRISTMAS_RESEARCH_UPDATES_2026 } from "./christmasResearchUpdates2026.js";

export const JANUARY_PATH = "/florida-events/january";
export const JANUARY_SURFACE = "january_hub";
export const JANUARY_PAGE_KEY = "florida-events-january";
// Below this many real listings the page is not offered to search engines
// (noindex, no sitemap row), so a thin January a year out is never indexed.
export const JANUARY_MIN_EVENTS = 25;
// An area gets its own jump link and section only with this many listings;
// smaller ones fold into "Elsewhere in Florida".
export const JANUARY_MIN_REGION_EVENTS = 3;
// Wayfind's assessed editorial score marks a top pick at this level or above.
export const JANUARY_TOP_PICK_SCORE = 8;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const monthDay = (d) => `${M[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const longDay = (d) => `${MONTH_LONG[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const weekday = (d) => WEEKDAY[new Date(d + "T12:00:00Z").getUTCDay()];
const pad = (n) => String(n).padStart(2, "0");

/** The January the page covers: this one while it runs, else the next one. */
export function januaryYear(today) {
  const day = String(today || "");
  if (!ISO_DAY.test(day)) throw new Error("januaryYear requires an Eastern calendar date");
  const y = Number(day.slice(0, 4));
  return day.slice(5, 7) === "01" ? y : y + 1;
}

/** Martin Luther King Jr. Day: the third Monday of January. */
export function mlkDay(year) {
  const first = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const firstMonday = 1 + ((8 - first) % 7);
  return `${year}-01-${pad(firstMonday + 14)}`;
}

// Pure calendar arithmetic on a YYYY-MM-DD string (no clock, no time zone).
const addDays = (d, n) => {
  const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)) + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

// Areas in the order people search them. Counties are Florida's own names as
// the event rows carry them.
export const JANUARY_REGIONS = Object.freeze([
  { id: "orlando", label: "Orlando and Central Florida", counties: ["Orange", "Osceola", "Seminole", "Lake", "Polk", "Sumter"] },
  { id: "tampa-bay", label: "Tampa Bay", counties: ["Hillsborough", "Pinellas", "Pasco", "Hernando"] },
  { id: "miami", label: "Miami and Fort Lauderdale", counties: ["Miami-Dade", "Broward"] },
  { id: "palm-beach", label: "Palm Beach and the Treasure Coast", counties: ["Palm Beach", "St. Lucie", "Martin", "Indian River", "Okeechobee"] },
  { id: "sarasota-bradenton", label: "Sarasota and Bradenton", counties: ["Sarasota", "Manatee"] },
  { id: "southwest", label: "Fort Myers and Naples", counties: ["Lee", "Collier", "Charlotte", "Hendry", "Glades"] },
  { id: "jacksonville", label: "Jacksonville and St. Augustine", counties: ["Duval", "St. Johns", "Nassau", "Clay"] },
  { id: "space-coast-daytona", label: "Daytona Beach and the Space Coast", counties: ["Volusia", "Brevard", "Flagler"] },
  { id: "north-central", label: "Gainesville and Ocala", counties: ["Alachua", "Marion", "Citrus", "Levy", "Columbia", "Putnam", "Suwannee", "Union", "Bradford", "Gilchrist"] },
  { id: "panhandle", label: "Tallahassee and the Panhandle", counties: ["Leon", "Gadsden", "Wakulla", "Jefferson", "Escambia", "Santa Rosa", "Okaloosa", "Walton", "Bay", "Gulf", "Franklin", "Jackson", "Washington", "Holmes", "Calhoun", "Liberty"] },
  { id: "keys", label: "Florida Keys", counties: ["Monroe"] },
].map((r) => Object.freeze({ ...r, counties: Object.freeze(r.counties) })));

const norm = (s) => String(s || "").toLowerCase().replace(/\./g, "").replace(/\s+county$/, "").replace(/\s+/g, " ").trim();
const COUNTY_TO_REGION = new Map(JANUARY_REGIONS.flatMap((r) => r.counties.map((c) => [norm(c), r.id])));
// Spring break's city lists use the same area ids for most areas.
const SPRING_TO_JANUARY = { keys: "keys" };
const CITY_TO_REGION = new Map(SPRING_BREAK_REGIONS.flatMap((r) => r.cities.map((c) => [norm(c), SPRING_TO_JANUARY[r.id] || r.id])));

/** The area id for a row: county first, then city, else null. */
export function januaryRegionFor(row) {
  const byCounty = COUNTY_TO_REGION.get(norm(row?.county));
  if (byCounty) return byCounty;
  const byCity = CITY_TO_REGION.get(norm(row?.city));
  return byCity && JANUARY_REGIONS.some((r) => r.id === byCity) ? byCity : null;
}

// Verified occurrence dates for a row (own occurrence_dates, verified
// registries, non-empty reviewed stay calendars, or complete multi-date exact
// Ticketmaster schedules). Returns null when the row has no restrictive day
// list (continuous daily runs, undated seasons, NYE midnight spillover).
function verifiedDatesFor(row) {
  if (!row) return null;
  const start = ISO_DAY.test(String(row.start_date || "")) ? row.start_date : null;
  const end = ISO_DAY.test(String(row.end_date || "")) ? row.end_date : null;
  const bound = (list) => {
    if (!Array.isArray(list) || !list.length) return null;
    const valid = [...new Set(list.map((d) => String(d || "").slice(0, 10)).filter((d) => ISO_DAY.test(d)))].sort();
    if (!valid.length) return null;
    if (!start && !end) return valid;
    const inside = valid.filter((d) => (!start || d >= start) && (!end || d <= end));
    return inside.length ? inside : null;
  };
  const occ = bound(occurrenceDatesFor(row));
  if (occ) return occ;
  const cal = bound(reviewedStayDates(row));
  if (cal) return cal;
  const tm = bound(eventTicketmasterExactDates(row.event_id || row.slug));
  const tmEnd = end || start;
  if (tm && tm.length >= 2 && (row.select_nights === true || ((!start || tm[0] === start) && (!tmEnd || tm[tm.length - 1] === tmEnd)))) {
    return tm;
  }
  return null;
}

// Verified days inside January `year` (possibly empty when the event's verified
// dates fall entirely outside January), or null when no verified day list applies.
function januaryDatesFor(row, year) {
  const verified = verifiedDatesFor(row);
  if (!verified) return null;
  const from = `${year}-01-01`;
  const to = `${year}-01-31`;
  return verified.filter((d) => d >= from && d <= to);
}

function isNyeMidnightSpillover(row, year) {
  return String(row?.start_date || "") === `${year - 1}-12-31` && String(row?.end_date || "") === `${year}-01-01`;
}

function ticketmasterHrefDate(href) {
  if (!href) return null;
  let target = String(href);
  try {
    const u = new URL(target, "https://www.gowayfind.com");
    if (u.pathname !== "/api/ticketmaster/go") return null;
    target = u.searchParams.get("url") || "";
  } catch { return null; }
  const m = /-(\d{2})-(\d{2})-(\d{4})\/event\/[A-Za-z0-9_-]+/i.exec(target);
  if (!m) return null;
  const iso = `${m[3]}-${m[1]}-${m[2]}`;
  return ISO_DAY.test(iso) ? iso : null;
}

// A January card must never send a visitor to a December Ticketmaster show ID:
// advance the ticket floor to Jan 1 (or today once January is underway) and
// bound exact TM selection to January (preserving Dec 31 -> Jan 1 NYE spillover).
function januaryTicketAction(row, year, today) {
  const janStart = `${year}-01-01`;
  const janEnd = `${year}-01-31`;
  const nyeSpillover = isNyeMidnightSpillover(row, year);
  const ticketToday = today > janStart ? today : janStart;
  const ticket = eventDetailTicketAction(row, {
    surface: JANUARY_SURFACE,
    today: ticketToday,
    ticketUntil: nyeSpillover ? null : janEnd,
  });
  if (!ticket) return null;
  if (!nyeSpillover) {
    const tmDate = ticketmasterHrefDate(ticket.href);
    if (tmDate && (tmDate < janStart || tmDate > janEnd)) return null;
  }
  return ticket;
}

/**
 * True when the row runs at least one day of January `year`. A New Year's Eve party that
 * ends after midnight is Dec 31's night (lib/overnightRun.js), not a January event: this
 * page once told readers it was "Jan 1 open". A row with New Year's Day hours of its own stays.
 */
export function inJanuary(row, year) {
  const start = String(row?.start_date || "");
  const end = String(row?.end_date || row?.start_date || "");
  if (!ISO_DAY.test(start) || overnightNightOf(row)) return false;
  const janDays = januaryDatesFor(row, year);
  if (janDays) return janDays.length > 0;
  return start <= `${year}-01-31` && end >= `${year}-01-01`;
}

function priceLabel(row) {
  if (row.is_free === true) return "Free";
  if (row.admission_summary && row.admission_tiers?.length) return row.admission_summary;
  const min = row.price_min == null ? null : Number(row.price_min);
  if (Number.isFinite(min) && min > 0) return "From $" + (Number.isInteger(min) ? min : min.toFixed(2));
  return null;
}

// The January days the row's own schedule note allows, when it rules out
// Jan 1 and no verified day list applies. "No show Jan 1" (Wonderland Circus,
// 2026-12-26) and "Closed New Year's Day" used to show "Jan 1 / open" because
// this page read only verified lists and the start/end envelope. Uses the
// shared note reader (lib/scheduleNoteDays.js); a note that states no days
// ("select nights") or allows Jan 1 changes nothing here.
function noteJanuaryDays(row, year) {
  const from = `${year}-01-01`;
  const rule = compactDayRule(row);
  if (!rule || rule.k === "r" || compactRuleAllows(rule, from, row.start_date)) return null;
  const last = row.end_date && row.end_date < `${year}-01-31` ? row.end_date : `${year}-01-31`;
  const days = [];
  for (let d = 2; d <= 31; d++) {
    const iso = `${year}-01-${String(d).padStart(2, "0")}`;
    if (iso > last) break;
    if (compactRuleAllows(rule, iso, row.start_date)) days.push(iso);
  }
  return days.length ? days : null;
}

function eventCard(row, year, today) {
  // This hub reads the catalog before the holiday detail merge. The member
  // child's rate is not a general price here or in the linked Event markup.
  if (row.slug === "glowing-gardens-2026" && row.start_date === "2026-11-27" && row.end_date === "2027-01-03" && row.is_free !== true) {
    row = { ...row, ...CHRISTMAS_RESEARCH_UPDATES_2026[row.slug].visitFacts };
  }
  const from = `${year}-01-01`;
  const verifiedJan = januaryDatesFor(row, year);
  const ongoing = row.start_date < from;
  const janDays = verifiedJan || (ongoing ? noteJanuaryDays(row, year) : null);
  // A continuous/daily season (or verified run open Jan 1, or NYE midnight
  // spillover) keeps "Jan 1 / open"; a verified run whose first January date
  // is later in the month shows that real date instead of "Jan 1 open".
  const shown = janDays ? janDays[0] : (ongoing ? from : row.start_date);
  const end = row.end_date && row.end_date !== row.start_date ? row.end_date : null;
  const lastJan = janDays ? janDays[janDays.length - 1] : null;
  const badge = ongoing && (!janDays || shown === from)
    ? { top: monthDay(from), bottom: "open" }
    : ongoing && janDays
      ? { top: monthDay(shown), bottom: lastJan > shown ? "to " + monthDay(lastJan) : String(year) }
      : { top: monthDay(shown), bottom: end ? "to " + monthDay(end) : String(year) };
  const ticket = januaryTicketAction(row, year, today);
  return {
    key: "wf:" + row.event_id,
    source: "curated",
    id: row.event_id,
    name: row.event_name,
    city: row.city,
    venue: row.venue || null,
    region: januaryRegionFor(row),
    start: row.start_date,
    end: row.end_date || row.start_date,
    shown,
    ongoing,
    // Wayfind's own editorial and popularity scores: used only to choose which
    // names a sentence mentions, never to order the listings.
    // Read through lib/eventAssessment.js: an unassessed row ranks at the neutral prior.
    pick: assessedScore(row, "editorial_score"),
    pop: assessedScore(row, "popularity_score"),
    topPick: isAssessed(row, "editorial_score") && assessedScore(row, "editorial_score") >= JANUARY_TOP_PICK_SCORE,
    updated: typeof row.last_verified_at === "string" ? row.last_verified_at : null,
    badge,
    when: eventDatesLabel(row, dateRangeLabel(row)),
    price: priceLabel(row),
    hook: row.card_hook || null,
    fireworks: false,
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null,
    officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow", seller: null } : null,
    centralTime: false,
    jsonLd: eventJsonLd(row),
  };
}

const byDate = (a, b) => a.shown.localeCompare(b.shown) || a.start.localeCompare(b.start) || a.name.localeCompare(b.name);

/**
 * The January model. `rows` is the curated list /florida-events reads.
 * Throws without a valid Eastern date (a page must never guess its month).
 */
export function januaryModel(rows, today, { now = new Date() } = {}) {
  const year = januaryYear(today);
  const seen = new Set();
  const events = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && inJanuary(row, year) && isEligible(row, { now }) && isFloridaEvent(row))
    .filter((row) => (seen.has(row.event_id) ? false : (seen.add(row.event_id), true)))
    .map((row) => eventCard(row, year, today))
    .sort(byDate);
  const counts = new Map();
  for (const c of events) if (c.region) counts.set(c.region, (counts.get(c.region) || 0) + 1);
  const shownRegion = (id) => id && (counts.get(id) || 0) >= JANUARY_MIN_REGION_EVENTS;
  const regions = JANUARY_REGIONS.map((region) => {
    const cards = events.filter((c) => c.region === region.id);
    return { ...region, place: region.label, path: null, hasPage: false, cards, count: shownRegion(region.id) ? cards.length : 0 };
  });
  const elsewhere = events.filter((c) => !shownRegion(c.region));
  const starting = events.filter((c) => !c.ongoing);
  return {
    today, year, events, starting, regions, elsewhere,
    indexable: starting.length >= JANUARY_MIN_EVENTS,
  };
}

/** The newest fact check (last_verified_at) among the listed rows (ISO string), for the sitemap date; null when none carry one. */
export function januaryContentUpdated(model) {
  const dates = (model?.events || []).map((c) => c.updated).filter((d) => typeof d === "string" && !Number.isNaN(Date.parse(d)));
  return dates.length ? dates.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null;
}

const list = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
// Names with their own commas, colons, dashes or brackets would garble a sentence.
const sentenceSafe = (c) => !/[,:;()\u2012-\u2015]/.test(c.name);
// Which names a sentence mentions: Wayfind's own scores first, then date.
// The listings themselves stay in date order.
const notable = (cards) => [...cards].sort((a, b) => (b.pick + b.pop) - (a.pick + a.pop) || a.shown.localeCompare(b.shown));

const startsBetween = (cards, from, to) => cards.filter((c) => !c.ongoing && c.start >= from && c.start <= to);

/** Key January dates and what Wayfind lists on them (only dates with listings). */
export function januaryKeyDates(model) {
  const y = model.year;
  const mlk = mlkDay(y);
  const out = [];
  const top = notable(model.starting.filter((c) => c.topPick));
  if (top.length) out.push({ id: "top-picks", label: "Wayfind's top picks", cards: top });
  const running = notable(model.events.filter((c) => c.ongoing));
  if (running.length) out.push({ id: "still-open", label: "Still open from the holidays", cards: running });
  const nyd = notable(model.starting.filter((c) => c.shown === `${y}-01-01`));
  if (nyd.length) out.push({ id: "new-years-day", label: `New Year's Day, ${weekday(`${y}-01-01`)}, January 1`, cards: nyd });
  const mlkWeekend = notable(startsBetween(model.events, addDays(mlk, -2), mlk));
  if (mlkWeekend.length) out.push({ id: "mlk-weekend", label: `Martin Luther King Jr. weekend, ${longDay(addDays(mlk, -2))} to ${longDay(mlk)}`, cards: mlkWeekend });
  return out;
}

/** One plain sentence built only from the listings. */
export function januaryQuickSummary(model) {
  const y = model.year;
  const free = model.starting.filter((c) => c.price === "Free").length;
  const areas = model.regions.filter((r) => r.count > 0).length;
  const tickets = model.events.filter((c) => c.ticket).length;
  const parts = [`Wayfind lists ${model.starting.length} Florida events that start in January ${y}${free ? `, ${free} of them free` : ""}, across ${areas} parts of the state.`];
  const running = model.events.length - model.starting.length;
  if (running > 0) parts.push(`${running} more that opened earlier keep running into January.`);
  if (tickets) parts.push(`${tickets} have a ticket button on Wayfind.`);
  return parts.join(" ");
}

/** Rows for the "by area" table: area, events, free, first date. */
export function januaryTableRows(model) {
  return model.regions.filter((r) => r.count > 0).map((r) => {
    const starting = r.cards.filter((c) => !c.ongoing);
    const first = starting[0] || r.cards[0];
    return {
      id: r.id, label: r.label, href: "#nye-" + r.id,
      events: r.cards.length,
      free: r.cards.filter((c) => c.price === "Free").length,
      first: first ? `${monthDay(first.shown)}: ${first.name}` : "",
    };
  });
}

// Questions people search, answered only with dates and listings Wayfind holds.
export function januaryFaq(model) {
  const y = model.year;
  const named = (cards, n = 4) => list(notable(cards).filter(sentenceSafe).slice(0, n).map((c) => `${c.name} (${c.city}, ${monthDay(c.shown)})`));
  const faq = [];
  if (model.starting.length) {
    faq.push({ q: `What events are happening in Florida in January ${y}?`, a: `Wayfind has ${model.starting.length} verified Florida events starting in January ${y}, including ${named(model.starting)}. Every date was checked against the organizer's own site; pick your area above for times, places and tickets.` });
  }
  const free = model.starting.filter((c) => c.price === "Free");
  if (free.length >= 2) faq.push({ q: `What free events are there in Florida in January ${y}?`, a: `${free.length} of the January ${y} events Wayfind lists are free to attend, such as ${named(free)}. Parking and food are usually extra, so check each event page.` });
  const mlk = mlkDay(y);
  const mlkWeekend = startsBetween(model.events, addDays(mlk, -2), mlk);
  faq.push({ q: `When is Martin Luther King Jr. Day ${y}?`, a: `Martin Luther King Jr. Day ${y} is Monday, ${longDay(mlk)}, so the long weekend runs ${weekday(addDays(mlk, -2))}, ${longDay(addDays(mlk, -2))} to Monday, ${longDay(mlk)}.${mlkWeekend.length ? ` Wayfind lists ${mlkWeekend.length} Florida events starting that weekend, including ${named(mlkWeekend, 3)}.` : ""}` });
  const nyd = model.starting.filter((c) => c.shown === `${y}-01-01`);
  if (nyd.length) faq.push({ q: `What is happening in Florida on New Year's Day ${y}?`, a: `New Year's Day ${y} is a ${weekday(`${y}-01-01`)}. Wayfind lists ${nyd.length} Florida ${nyd.length === 1 ? "event" : "events"} on January 1, including ${named(nyd, 3)}. Many shops and restaurants keep holiday hours that day, so check before you go.` });
  const running = model.events.filter((c) => c.ongoing);
  if (running.length) faq.push({ q: `Which holiday events are still open in Florida in January ${y}?`, a: `${running.length} events that opened before January keep running into it, such as ${named(running, 3)}. Each listing shows its last day.` });
  return faq;
}

export function januaryFaqSchema(faq) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}

/** The heading, and the <title> that fits a phone. */
export function januaryTitle(year) {
  return `Florida Events in January ${year}: Festivals and Things to Do`;
}
export function januarySearchTitle(year) {
  return fitSeoTitle([januaryTitle(year), `Florida Events in January ${year}: Things to Do`, `Florida Events in January ${year}`], { budget: 50 });
}

/** The meta description, from the model's own counts (under 155 characters). */
export function januaryDescription(model) {
  const y = model.year;
  const free = model.starting.filter((c) => c.price === "Free").length;
  const base = model.starting.length
    ? `${model.starting.length} verified Florida events in January ${y}${free ? ` (${free} free)` : ""}, by area, with dates, times, prices and ticket links checked by Wayfind.`
    : `Florida events in January ${y} by area, with dates checked against each organizer's own site.`;
  return base.length <= 155 ? base : base.slice(0, 152).replace(/\s+\S*$/, "") + "...";
}

/**
 * January pointer for FINISHED event pages (SEO engine 2026-12-24, the New
 * Year bridge). Through Dec 31 a finished page points to its New Year's Eve
 * region page (lib/newYearsEve.nyeNextLinkFor), which turns off on Jan 1 by
 * design; hundreds of free search visits a week still land on finished
 * Christmas and New Year's pages in early January. From Jan 1 to Jan 31 they
 * point to this page instead, at the reader's own area when it has a section.
 * Real data only: no link while the page is thin (noindex), outside January,
 * or without a valid Eastern date; the label carries no invented count.
 */
export function januaryNextLinkFor(row, model, today) {
  if (!row || typeof row !== "object") return null;
  if (!model || !Array.isArray(model.regions) || !model.indexable) return null;
  const day = String(today || "");
  if (!ISO_DAY.test(day) || day.slice(5, 7) !== "01" || Number(day.slice(0, 4)) !== model.year) return null;
  const id = januaryRegionFor(row);
  const area = id ? model.regions.find((r) => r.id === id && r.count > 0) : null;
  if (area) {
    return { id: area.id, href: `${JANUARY_PATH}#nye-${area.id}`, label: `January ${model.year} events in ${area.label}: festivals, shows and tickets` };
  }
  return { id: "florida", href: JANUARY_PATH, label: `Florida events in January ${model.year}: festivals and things to do, area by area` };
}
