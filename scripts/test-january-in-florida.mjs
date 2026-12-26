#!/usr/bin/env node
// Locks /florida-events/january (lib/floridaMonthEvents.js, SEO engine 2026-12-23).
// Real data only: curated rows running at least one day of the coming January
// that pass the /florida-events trust gates, sorted by date (never by
// commission), each event's own ticket action, no invented price or free claim,
// noindex and no sitemap row while January is thin. Positive and negative
// controls on the model, plus the rendered listings markup.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  JANUARY_MIN_EVENTS, JANUARY_MIN_REGION_EVENTS, JANUARY_PATH, JANUARY_REGIONS, JANUARY_SURFACE,
  inJanuary, januaryContentUpdated, januaryDescription, januaryFaq, januaryKeyDates, januaryModel,
  januaryNextLinkFor, januaryQuickSummary, januaryRegionFor, januarySearchTitle, januaryTableRows, januaryTitle, januaryYear, mlkDay,
} from "../lib/floridaMonthEvents.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const NOW = new Date("2026-12-23T15:00:00Z");
const TODAY = "2026-12-23";
let seq = 0;
const row = (over = {}) => {
  seq++;
  return {
    event_id: "jan-test-" + seq, slug: "jan-test-" + seq, event_name: "Test Festival " + seq, event_status: "scheduled",
    start_date: "2027-01-16", end_date: "2027-01-17", start_time: null, city: "Tampa", county: "Hillsborough", state: "FL",
    venue: "Curtis Hixon Park", source_tier: 1, verification_confidence: "high", card_hook: "A weekend of music by the river.",
    is_free: null, price_min: null, official_event_url: "https://example.org/fest", official_ticket_url: null, link_ok: true,
    timezone: "America/New_York", last_verified_at: "2026-12-20T10:00:00Z",
    ...over,
  };
};

// Calendar facts the page states.
const dow = (d) => new Date(d + "T12:00:00Z").getUTCDay();
ok(januaryYear("2026-12-23") === 2027 && januaryYear("2027-01-15") === 2027 && januaryYear("2027-02-01") === 2028, "the page covers the coming January, this one while it runs");
ok(mlkDay(2027) === "2027-01-18" && dow(mlkDay(2027)) === 1, "MLK Day 2027 is Monday, January 18 (third Monday)");
ok(mlkDay(2028) === "2028-01-17" && dow(mlkDay(2028)) === 1 && mlkDay(2026) === "2026-01-19", "the third Monday rule holds in other years");
ok(dow("2027-01-01") === 5, "New Year's Day 2027 is a Friday");
assert.throws(() => januaryYear("Dec 23"), /Eastern calendar date/);
assert.throws(() => januaryModel([], "bad"), /Eastern calendar date/);
n += 2;

// The window.
ok(inJanuary(row({ start_date: "2027-01-01", end_date: null }), 2027), "a Jan 1 event is in January");
ok(inJanuary(row({ start_date: "2026-11-20", end_date: "2027-01-03" }), 2027), "a season that runs into January is in January");
ok(!inJanuary(row({ start_date: "2026-12-31", end_date: "2026-12-31" }), 2027), "New Year's Eve is not in January");
ok(!inJanuary(row({ start_date: "2027-02-01", end_date: "2027-02-02" }), 2027), "a February event is not in January");
ok(!inJanuary(row({ start_date: "", end_date: "2027-01-05" }), 2027), "a row with no start date is never placed");

// Areas: county first, then city, else none.
ok(januaryRegionFor({ county: "Hillsborough", city: "Somewhere" }) === "tampa-bay", "county decides the area");
ok(januaryRegionFor({ county: "Alachua County", city: "Gainesville" }) === "north-central", "a county written with 'County' still matches");
ok(januaryRegionFor({ county: null, city: "Sarasota" }) === "sarasota-bradenton", "the city list is the fallback");
ok(januaryRegionFor({ county: "Nowhere", city: "Nowhere" }) === null, "an unknown place gets no area (Elsewhere)");
const allCounties = JANUARY_REGIONS.flatMap((r) => r.counties);
ok(new Set(allCounties).size === allCounties.length, "no county sits in two areas");

// The model: trust gates, Florida only, dedupe, date order, ongoing badge.
const tampa = Array.from({ length: 4 }, (_, i) => row({ start_date: `2027-01-${String(20 - i).padStart(2, "0")}`, end_date: null }));
const rows = [
  ...tampa,
  row({ event_id: "free-one", start_date: "2027-01-16", end_date: null, is_free: true, city: "Orlando", county: "Orange" }),
  row({ event_id: "priced", start_date: "2027-01-17", end_date: null, price_min: 25, city: "Orlando", county: "Orange" }),
  row({ event_id: "orl-3", start_date: "2027-01-02", end_date: null, city: "Orlando", county: "Orange" }),
  row({ event_id: "nyd", event_name: "First Day Parade", start_date: "2027-01-01", end_date: null, city: "Ocala", county: "Marion" }),
  row({ event_id: "lights", event_name: "Holiday Lights", start_date: "2026-11-27", end_date: "2027-01-03", city: "Tampa", county: "Hillsborough" }),
  row({ event_id: "low-tier", source_tier: 5, verification_confidence: "low", start_date: "2027-01-10", end_date: null }),
  row({ event_id: "cancelled", event_status: "cancelled", start_date: "2027-01-10", end_date: null }),
  row({ event_id: "georgia", state: "GA", county: "Chatham", city: "Savannah", start_date: "2027-01-10", end_date: null }),
  row({ event_id: "nye", start_date: "2026-12-31", end_date: null }),
  row({ event_id: "feb", start_date: "2027-02-06", end_date: null }),
];
rows.push({ ...rows[0] });
const m = januaryModel(rows, TODAY, { now: NOW });
const ids = m.events.map((c) => c.id);
ok(m.year === 2027, "Dec 23 builds January 2027");
ok(!ids.includes("low-tier") && !ids.includes("cancelled"), "untrusted and cancelled rows never show");
ok(!ids.includes("georgia"), "a row outside Florida never shows");
ok(!ids.includes("nye") && !ids.includes("feb"), "rows outside January never show");
ok(new Set(ids).size === ids.length, "a duplicated row shows once");
ok(m.events.every((c, i, a) => i === 0 || a[i - 1].shown <= c.shown), "events sort by date, never by commission");
const lights = m.events.find((c) => c.id === "lights");
ok(lights && lights.ongoing && lights.shown === "2027-01-01" && lights.badge.top === "Jan 1" && lights.badge.bottom === "open", "a season that opened earlier shows Jan 1 and 'open'");
ok(m.starting.every((c) => !c.ongoing) && m.starting.length === m.events.length - 1, "starting counts only events that start in January");
ok(m.events.find((c) => c.id === "free-one").price === "Free" && m.events.find((c) => c.id === "priced").price === "From $25", "free and from-price come only from the row");
ok(m.events.filter((c) => !["free-one", "priced"].includes(c.id)).every((c) => c.price === null), "no price is invented");
ok(m.events.every((c) => c.detailHref === "/florida-events/" + encodeURIComponent(m.events.find((x) => x.id === c.id) && rows.find((r) => r.event_id === c.id).slug)), "every card links to its own event page");
const tb = m.regions.find((r) => r.id === "tampa-bay");
ok(tb.count === 5 && tb.cards.length === 5, "Tampa Bay holds its five listings");
const orl = m.regions.find((r) => r.id === "orlando");
ok(orl.count === 3, "an area with " + JANUARY_MIN_REGION_EVENTS + " listings gets its own section");
const nc = m.regions.find((r) => r.id === "north-central");
ok(nc.count === 0 && m.elsewhere.some((c) => c.id === "nyd"), "a one-listing area folds into Elsewhere in Florida");
ok(m.regions.every((r) => !r.hasPage && r.path === null), "no area subpage is linked (none exists)");
ok(!m.indexable, "a thin January is not indexable");

// Indexable threshold, positive control.
const many = Array.from({ length: JANUARY_MIN_EVENTS }, (_, i) => row({ start_date: `2027-01-${String((i % 28) + 1).padStart(2, "0")}`, end_date: null }));
const big = januaryModel(many, TODAY, { now: NOW });
ok(big.indexable && big.starting.length === JANUARY_MIN_EVENTS, JANUARY_MIN_EVENTS + " starting events make the page indexable");
ok(!januaryModel(many.slice(1), TODAY, { now: NOW }).indexable, "one fewer is not");

// Ticket buttons: only the event's own ticket action, never on a sold out row.
const tmUrl = "https://www.ticketmaster.com/event/abc";
const soldOut = januaryModel([row({ event_id: "so", ticket_status: "sold_out", official_ticket_url: tmUrl, start_date: "2027-01-12", end_date: null }), row({ event_id: "onsale", official_ticket_url: tmUrl, start_date: "2027-01-12", end_date: null })], TODAY, { now: NOW });
ok(soldOut.events.length === 2 && soldOut.events.find((c) => c.id === "so").ticket === null, "a sold out row shows with no ticket button");
ok(soldOut.events.find((c) => c.id === "onsale").ticket?.href.startsWith("/api/ticketmaster/go?"), "an on-sale row keeps its tracked ticket button (positive control)");

const mixed = januaryModel([row({ event_id: "late-tix", official_ticket_url: tmUrl, start_date: "2027-01-25", end_date: null }), row({ event_id: "early-free", is_free: true, start_date: "2027-01-05", end_date: null })], TODAY, { now: NOW });
ok(mixed.events.map((c) => c.id).join() === "early-free,late-tix", "a ticket button never moves an event ahead of an earlier one");

// Copy built only from the listings.
const summary = januaryQuickSummary(m);
ok(summary.includes(`${m.starting.length} Florida events that start in January 2027`) && summary.includes("1 of them free"), "the quick answer counts the listings");
const desc = januaryDescription(m);
ok(desc.length <= 155 && desc.includes(String(m.starting.length)) && !/festival|fair|gasparilla/i.test(desc), "the description fits and names nothing it cannot count");
ok(januaryTitle(2027) === "Florida Events in January 2027: Festivals and Things to Do" && januarySearchTitle(2027).length <= 60, "the title names the month and year and fits a phone");
const faq = januaryFaq(m);
const mlkQ = faq.find((f) => /Martin Luther King Jr\. Day 2027/.test(f.q));
ok(mlkQ && /Monday, January 18/.test(mlkQ.a) && /Saturday, January 16 to Monday, January 18/.test(mlkQ.a), "the MLK answer states the real long weekend");
ok(/4 Florida events starting that weekend/.test(mlkQ.a), "the MLK answer counts only events starting Jan 16 to 18");
const nydQ = faq.find((f) => /New Year's Day 2027/.test(f.q));
ok(nydQ && /a Friday/.test(nydQ.a) && /First Day Parade/.test(nydQ.a), "the New Year's Day answer names the Jan 1 listing");
ok(faq.some((f) => /still open/.test(f.q) && /Holiday Lights/.test(f.a)), "running seasons are named as still open");
ok(!januaryFaq(januaryModel([], TODAY, { now: NOW })).some((f) => /What events are happening/.test(f.q)), "no listings, no 'what events' answer");
const keys = januaryKeyDates(m);
ok(keys.some((k) => k.id === "new-years-day" && k.cards.some((c) => c.id === "nyd")) && keys.some((k) => k.id === "mlk-weekend"), "key dates list New Year's Day and MLK weekend");
ok(keys.some((k) => k.id === "still-open" && k.cards.some((c) => c.id === "lights")), "seasons still open in January get their own key date");
const picked = januaryKeyDates(januaryModel([row({ event_id: "top", editorial_score: "9.5", start_date: "2027-01-30", end_date: null }), row({ event_id: "plain", start_date: "2027-01-03", end_date: null })], TODAY, { now: NOW }));
ok(picked.some((k) => k.id === "top-picks" && k.cards.length === 1 && k.cards[0].id === "top"), "only rows with Wayfind's top editorial score are top picks");
ok(januaryKeyDates(januaryModel([], TODAY, { now: NOW })).length === 0, "a date with no listing is not shown");
const table = januaryTableRows(m);
ok(table.length === 2 && table.every((r) => r.href === "#nye-" + r.id), "the area table links to each section's anchor");
ok(januaryContentUpdated(m) === "2026-12-20T10:00:00Z" && januaryContentUpdated({ events: [] }) === null, "the sitemap date is the newest fact check, never invented");

// Wiring: the page, the sitemap and the links in.
const page = readFileSync(new URL("../app/florida-events/january/page.js", import.meta.url), "utf8");
ok(/export const dynamic\s*=\s*"force-dynamic"/.test(page) && /model\.indexable/.test(page) && /index: false/.test(page), "the page renders per request and is noindex while thin");
ok(/januaryFaqSchema\(/.test(page) && /"BreadcrumbList"/.test(page) && /"ItemList"/.test(page), "the page carries breadcrumb, FAQ and list markup");
ok(!/"@type":\s*"Event"/.test(page), "event markup stays on each event page");
const sm = readFileSync(new URL("../app/sitemap.js", import.meta.url), "utf8");
ok(/januaryModel\(eventRows/.test(sm) && /jan\.indexable/.test(sm) && /\.\.\.january,/.test(sm), "the sitemap lists the page only when indexable");
const hub = readFileSync(new URL("../app/florida-events/page.js", import.meta.url), "utf8");
ok(/href=\{JANUARY_PATH\}/.test(hub), "the Florida Events hub links the January page");
const seasonal = readFileSync(new URL("../lib/seasonalSearch.js", import.meta.url), "utf8");
ok(seasonal.includes(`href: "${JANUARY_PATH}"`), "the New Year's page links the January page");

// Rendered listings: every card, each ticket tagged with the January surface.
const withTicket = januaryModel([row({ event_id: "tix", official_ticket_url: "https://www.ticketmaster.com/event/abc", start_date: "2027-01-09", end_date: null }), ...tampa], TODAY, { now: NOW });
const root = fileURLToPath(new URL("../", import.meta.url));
const { default: Listings } = await loadComponent(fileURLToPath(new URL("../app/components/NewYearsEveListings.js", import.meta.url)), root);
const markup = renderToStaticMarkup(createElement(Listings, { model: m, regionLinks: false, surface: JANUARY_SURFACE, id: "jan-listings", note: false, heading: (r) => "January 2027 events in " + r.label }));
const { document } = new JSDOM(markup).window;
ok(document.querySelectorAll("[data-nye-card]").length === m.events.length, "every listing renders a card");
ok(document.querySelector("#nye-tampa-bay h2")?.textContent === "January 2027 events in Tampa Bay", "area sections carry the January heading");
ok(document.querySelector("#nye-elsewhere") !== null, "Elsewhere in Florida renders");
ok(document.querySelectorAll("img").length === 0, "no blank or placeholder photo tiles");
const tixCards = withTicket.events.filter((c) => c.ticket);
const markup2 = renderToStaticMarkup(createElement(Listings, { model: withTicket, regionLinks: false, surface: JANUARY_SURFACE, id: "jan-listings", note: false }));
const buys = [...new JSDOM(markup2).window.document.querySelectorAll("a[data-nye-ticket]")];
ok(buys.length === tixCards.length && buys.every((a) => a.dataset.commerceSurface === JANUARY_SURFACE), "ticket buttons render only for rows with a ticket action and carry the January surface");

// New Year bridge (SEO engine 2026-12-24): finished event pages point to this
// page from Jan 1 to Jan 31, at the reader's own area, once the NYE pointer
// turns off. Positive and negative controls, the wiring, and the real render.
{
  const many = Array.from({ length: JANUARY_MIN_EVENTS }, (_, i) => row({ start_date: `2027-01-${String((i % 28) + 2).padStart(2, "0")}`, end_date: null, city: "Orlando", county: "Orange" }));
  const big = januaryModel([...many, ...tampa], "2027-01-02", { now: new Date("2027-01-02T15:00:00Z") });
  ok(big.indexable, "fixture: a January with enough listings is indexable");
  const done = row({ event_id: "done-parade", event_status: "completed", start_date: "2026-12-05", end_date: "2026-12-05", city: "Clearwater", county: "Pinellas" });
  const tb = januaryNextLinkFor(done, big, "2027-01-02");
  ok(tb && tb.id === "tampa-bay" && tb.href === JANUARY_PATH + "#nye-tampa-bay" && /^January 2027 events in Tampa Bay/.test(tb.label), "a finished Clearwater page points to the Tampa Bay section on Jan 2");
  ok(!/\d/.test(tb.label.replace(String(big.year), "")), "the pointer label claims no count");
  const ocala = januaryNextLinkFor({ ...done, city: "Ocala", county: "Marion" }, big, "2027-01-02");
  ok(ocala && ocala.id === "florida" && ocala.href === JANUARY_PATH, "an area without its own section points to the whole page, never a missing anchor");
  ok(januaryNextLinkFor(done, big, "2026-12-28") === null, "control: no January pointer in December (the NYE pointer owns that slot)");
  ok(januaryNextLinkFor(done, big, "2027-02-01") === null, "control: no January pointer after Jan 31");
  ok(januaryNextLinkFor(done, big, "2028-01-02") === null, "control: no pointer when the model is for another January");
  ok(januaryNextLinkFor(done, { ...big, indexable: false }, "2027-01-02") === null, "control: no pointer to a thin (noindex) January page");
  ok(januaryNextLinkFor(done, null, "2027-01-02") === null && januaryNextLinkFor(null, big, "2027-01-02") === null && januaryNextLinkFor(done, big, "bad") === null, "control: missing model, row or date drops the link");
  const ep = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
  const endedFn = (ep.match(/async function endedEventPage[\s\S]*?\n}\n/) || [""])[0];
  ok(/nyeToday\.slice\(5, 7\) === "01"/.test(endedFn) && /januaryNextLinkFor\(ended, await januaryPageModel\(\{ today: nyeToday \}\), nyeToday\)/.test(endedFn)
    && /<EndedEvent [^>]*januaryNext=\{januaryNextLink\}/.test(endedFn), "the finished page computes the January pointer from the shared model in January and hands it to EndedEvent");
  const { default: EndedEvent } = await loadComponent(fileURLToPath(new URL("../app/florida-events/[slug]/EndedEvent.js", import.meta.url)), root);
  const ended = { ...done, slug: "done-parade", event_name: "Clearwater Holiday Parade", year: 2026 };
  const on = new JSDOM(renderToStaticMarkup(createElement(EndedEvent, { e: ended, upcoming: [], januaryNext: tb }))).window.document;
  const a = on.querySelector("a[data-wf-january-next]");
  ok(a && a.getAttribute("href") === tb.href && a.dataset.wfJanuaryNext === "tampa-bay" && a.textContent.startsWith("January 2027 events in Tampa Bay"), "EndedEvent renders the January pointer as a button to the area section");
  const off = new JSDOM(renderToStaticMarkup(createElement(EndedEvent, { e: ended, upcoming: [] }))).window.document;
  ok(off.querySelector("a[data-wf-january-next]") === null, "control: no pointer handed in, no button");
}

console.log(`test-january-in-florida: ${n} assertions OK`);
