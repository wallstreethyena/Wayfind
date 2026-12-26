// lib/floridaWeekend.js — the pure rules behind /florida/this-weekend, the one
// permanent "This Weekend in Florida" page (owner, 2026-12-04: "Build it this
// weekend in Florida page").
//
// ONE ADDRESS, EVERY WEEK. The URL never carries a year or a date, so every
// link and every ranking signal it earns keeps building on the same page. The
// weekend it shows is lib/eventsList.windowRange("this-weekend"): Monday to
// Thursday it is the coming Friday to Sunday, Friday to Sunday it is the
// current one. The data is recomputed on every cache refresh, and the Thursday
// cron (/api/cron/florida-weekend) rebuilds it and tells Bing the morning the
// weekend's lineup is final.
//
// NOTHING IS INVENTED. Every pick is a verified wf_events row, chosen by the
// SAME picker the city weekend pages and the Thursday email use
// (lib/regionalWeekend.js through lib/newsletterServer.regionEventPicks), with
// the email's photo rule: a pick shows only with a photo Wayfind has the right
// to use (owned or open licensed, credited), never a borrowed one. Prices,
// hours and dates are the row's own facts. A city with nothing verified on
// this weekend simply does not appear (no filler). Options, not orders
// (owner, 2026-10-24): up to five labelled picks per city.
//
// Ticket buttons are approved partners only (registry deals through
// /api/commerce/go, Ticketmaster through /api/ticketmaster/go). A sold out
// pick shows the SOLD OUT stamp and no buy button (owner rule 2026-11-20).
import { noDashes } from "./newsletter.js";

export const FLORIDA_WEEKEND_PATH = "/florida/this-weekend";
export const FLORIDA_WEEKEND_SURFACE = "florida_weekend";
export const FLORIDA_WEEKEND_CACHE_TAG = "florida-weekend";

// Display order: the three biggest searches first (owner brief: "starting
// with Orlando, Tampa and Miami"), then the rest of the state roughly by
// population. Every key is a lib/regionalWeekend.js region.
export const FLORIDA_WEEKEND_REGIONS = Object.freeze([
  "orlando", "tampa", "miami",
  "sarasota", "fort-lauderdale", "west-palm-beach", "jacksonville", "fort-myers",
  "st-augustine", "melbourne", "daytona-beach", "lakeland", "port-st-lucie",
  "the-villages", "gainesville", "ocala", "tallahassee", "pensacola", "destin",
  "panama-city-beach", "key-west",
]);

export const MAX_PICKS_PER_CITY = 5;
export const MAX_FREE_EVENTS = 12;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ymdParts(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ""));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return { y: Number(m[1]), mo: Number(m[2]) - 1, day: Number(m[3]), dow: d.getUTCDay() };
}

/** "Sat, Dec 6" */
export function shortDay(ymd) {
  const p = ymdParts(ymd);
  return p ? `${SHORT_DAYS[p.dow]}, ${MONTHS[p.mo]} ${p.day}` : "";
}

/** "Friday, Dec 5" */
export function longDay(ymd) {
  const p = ymdParts(ymd);
  return p ? `${DAYS[p.dow]}, ${MONTHS[p.mo]} ${p.day}` : "";
}

/** "Dec 5 to 7", "Nov 28 to Dec 1" (no dashes in public copy). */
export function weekendRangeLabel({ start, end } = {}) {
  const a = ymdParts(start), b = ymdParts(end);
  if (!a || !b) return "";
  if (start === end) return `${MONTHS[a.mo]} ${a.day}`;
  return a.mo === b.mo ? `${MONTHS[a.mo]} ${a.day} to ${b.day}` : `${MONTHS[a.mo]} ${a.day} to ${MONTHS[b.mo]} ${b.day}`;
}

/** The year the weekend starts in (titles carry it; the URL never does). */
export function weekendYear({ start } = {}) {
  const p = ymdParts(start);
  return p ? p.y : null;
}

/**
 * Assemble the page model from per city picks and the free list.
 *   cities: [{ key, name, cities, eventsHref, guide, picks: [...regionEventPicks rows], stays }]
 * A cancelled or postponed pick is dropped (it should never be a plan); a
 * pick without a photo is dropped (premium rule, and the picker already
 * guarantees one). Cities left with nothing are dropped.
 */
export function floridaWeekendModel({ range, cities = [], free = [], today = "" } = {}) {
  const shownCities = [];
  const seen = new Set();
  for (const c of cities) {
    if (!c || !FLORIDA_WEEKEND_REGIONS.includes(c.key)) continue;
    const picks = (Array.isArray(c.picks) ? c.picks : []).filter((p) => p && p.detailsHref && p.photo && p.photo.src
      && p.noSale !== "cancelled" && p.noSale !== "postponed"
      && (!p.day || !today || p.day >= today)
      && (!p.endDate || !today || p.endDate >= today)
      && !seen.has(p.seriesKey || p.detailsHref)).slice(0, MAX_PICKS_PER_CITY);
    if (!picks.length) continue;
    for (const p of picks) seen.add(p.seriesKey || p.detailsHref);
    // A sold out pick stays (with its stamp) but never leads a city: the first
    // card a visitor sees should be one they can still go to.
    const ordered = [...picks.filter((p) => !p.noSale), ...picks.filter((p) => p.noSale)];
    shownCities.push({ ...c, picks: ordered.map((p) => ({ ...p, ticket: p.noSale ? null : p.ticket || null })) });
  }
  shownCities.sort((a, b) => FLORIDA_WEEKEND_REGIONS.indexOf(a.key) - FLORIDA_WEEKEND_REGIONS.indexOf(b.key));
  const freeShown = [];
  for (const f of Array.isArray(free) ? free : []) {
    if (!f || !f.href || seen.has(f.seriesKey || f.href)) continue;
    if (today && f.day && f.day < today) continue;
    if (today && f.endDate && f.endDate < today) continue;
    seen.add(f.seriesKey || f.href);
    freeShown.push(f);
    if (freeShown.length >= MAX_FREE_EVENTS) break;
  }
  const pickCount = shownCities.reduce((n, c) => n + c.picks.length, 0);
  return { range, rangeLabel: weekendRangeLabel(range), year: weekendYear(range), cities: shownCities, free: freeShown, pickCount };
}

/** Title under about 60 characters including brand, with the dates searchers look for. */
export function floridaWeekendTitle(model) {
  const label = model && model.rangeLabel;
  if (!label) return "Things to Do in Florida This Weekend";
  const full = `Things to Do in Florida This Weekend, ${label}`;
  return full.length <= 50 ? full : `Florida This Weekend, ${label}`;
}

export function floridaWeekendDescription(model) {
  const names = (model?.cities || []).slice(0, 3).map((c) => c.name).join(", ");
  const when = model?.rangeLabel ? ` (${model.rangeLabel})` : "";
  const where = names ? ` in ${names} and more` : "";
  const full = noDashes(`Top things to do in Florida this weekend${when}${where}: verified events, free picks and tickets. Updated Thursdays.`);
  if (full.length <= 155) return full;
  return noDashes(`Top things to do in Florida this weekend${when}: verified picks by city, free events and tickets. Updated every Thursday.`).slice(0, 155);
}

function joinNames(names) {
  const list = names.filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/**
 * The FAQ, written from this weekend's real rows only. Each answer is plain
 * text so the same words feed the visible list and the FAQPage schema.
 */
export function floridaWeekendFaq(model) {
  const out = [];
  const when = model?.rangeLabel ? `this weekend (${model.rangeLabel})` : "this weekend";
  const top = (model?.cities || []).slice(0, 4).map((c) => `${(c.picks.find((p) => !p.noSale) || c.picks[0]).name} in ${c.name}`);
  if (top.length) {
    out.push({
      q: "What is there to do in Florida this weekend?",
      a: `Some of the top picks ${when} are ${joinNames(top)}. Every city section on this page lists a few options with the day, hours, price and a ticket button when a partner sells tickets.`,
    });
  }
  const free = (model?.free || []).slice(0, 4).map((f) => `${f.name} in ${f.city}`);
  if (free.length) {
    out.push({
      q: "Are there free things to do in Florida this weekend?",
      a: `Yes. Free events ${when} include ${joinNames(free)}. Free admission can still mean paid parking or paid activities, so check the event page before you go.`,
    });
  }
  const cities = (model?.cities || []).map((c) => c.name);
  if (cities.length) {
    out.push({
      q: "Which Florida cities have the most going on this weekend?",
      a: `This weekend Wayfind has verified picks in ${joinNames(cities.slice(0, 6))}${cities.length > 6 ? " and more" : ""}. Each city links to its full weekend list.`,
    });
  }
  out.push({
    q: "How often is this page updated?",
    a: "Every Thursday morning for the coming weekend, and again whenever an event's details change. Past events never stay on the page.",
  });
  out.push({
    q: "How does Wayfind choose these events?",
    a: "Every event is checked against the organizer's own site for its dates, hours, price and address. Picks are ranked by Wayfind, never by who pays, and ticket links go to approved partners or the organizer.",
  });
  return out.map(({ q, a }) => ({ q: noDashes(q), a: noDashes(a) }));
}

/**
 * Structured data that matches what the page shows: an ItemList of the picks
 * (each item links to its own event page, which carries the Event schema),
 * the FAQ, and the breadcrumb trail.
 */
export function floridaWeekendJsonLd(model, { siteUrl, faq = floridaWeekendFaq(model), modified = null } = {}) {
  const pageUrl = `${siteUrl}${FLORIDA_WEEKEND_PATH}`;
  const items = (model?.cities || []).flatMap((c) => c.picks.map((p) => ({ name: p.name, url: `${siteUrl}${p.detailsHref}` })));
  const graph = [{
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: floridaWeekendTitle(model),
    url: pageUrl,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: it.url })),
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Florida Events", item: `${siteUrl}/florida-events` },
      { "@type": "ListItem", position: 3, name: "This Weekend in Florida", item: pageUrl },
    ],
  }];
  if (faq.length) {
    graph.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    });
  }
  if (modified) {
    graph.push({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: floridaWeekendTitle(model),
      url: pageUrl,
      dateModified: modified,
    });
  }
  return graph;
}
