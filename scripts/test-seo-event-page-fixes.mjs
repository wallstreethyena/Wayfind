#!/usr/bin/env node
// scripts/test-seo-event-page-fixes.mjs: the SEO crawl of 2026-12-04 on
// /florida-events/[slug], one root cause per block, each asserted on the CALL
// of the real shared code (plus a control that the old behaviour still holds
// where it should):
//   1. schedule notes never print the verifier's bookkeeping ("start_time left
//      null") or a "coming soon" placeholder (lib/visitorScheduleNote.js);
//   2. a wf_events row verified AFTER the research read that found no dates
//      keeps its dates through the Christmas merge, so the page shows them and
//      emits Event JSON-LD; a research row with no dates still emits none;
//   3. a run with no published closing date gets no endDate (never the start
//      day reused), and a Christmas offer states no price the page hides;
//   4. no empty photo box: stays with no usable photo render no image box,
//      and a hero src no photo lane can serve is treated as absent.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { visitorScheduleNote } from "../lib/visitorScheduleNote.js";
import { mergeChristmasResearch, christmasDbDatedSinceResearch, CHRISTMAS_PUBLISHED_RESEARCH, CHRISTMAS_DB_RESEARCH_IDS } from "../lib/christmasResearch.js";
import { christmasEventPageRow, christmasLiveEventPageRow, christmasEndedResearchPageRow, christmasResearchEnded, christmasCheckedAt } from "../lib/christmasEventPage.js";
import { eventJsonLd, fetchCuratedEvents, fetchCuratedEventBySlug, currentEventRows } from "../lib/curatedEvents.js";
import { appleDirectionsUrl } from "../lib/placeWhere.js";
import { eventStaySchedule } from "../lib/eventStaySchedule.js";
import { eventDocumentTitle } from "../lib/eventSeoTitle.js";
import { eventCostSummary } from "../lib/eventVisitFacts.js";
import { ticketPrice } from "../lib/christmasTickets.js";
import { buildEventFaq } from "../lib/eventFaq.js";
import { eventSchemaParityProblems } from "../lib/eventFreshness.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { eventJsonLdDates } from "../lib/eventTime.js";
import { isUnservablePhotoSrc } from "../lib/cardPhotoRequest.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };
const LEAK = /\b(?:null|undefined)\b|\bNaN\b/;

// The original Naples listing went away. The same dates now appear on a
// Sarasota listing. Keep the Naples page without selling a trip to either city.
{
  const old = JSON.parse(read("scripts/festivals/verified/batch-046.json")).publish.find(row => row.slug === "naples-fine-art-show-2027");
  const replacement = { ...old, source_url: "https://example.org/confirmed-naples", official_event_url: "https://example.org/confirmed-naples" };
  const reader = row => ({
    from() { return this; }, select() { return this; }, eq() { return this; }, in() { return this; },
    order() { return this; }, abortSignal() { return this; }, retry() { return this; },
    maybeSingle: () => ({ data: row }), limit: () => ({ data: [row] }), range: () => ({ data: [row] }),
  });
  const db = reader(old);
  const pending = await fetchCuratedEventBySlug(old.slug, { db });
  ok(pending.slug === old.slug && pending.schedule_pending && pending.source_url === "https://hotworks.org/events-hot-works/" && pending.official_event_url === pending.source_url, "Naples retains its own URL and both source links use the organizer calendar");
  ok(!pending.start_date && !pending.end_date && !pending.is_free && !eventJsonLd(pending) && !/free|Apr/i.test(eventDocumentTitle(pending) + eventCostSummary(pending)), "the unconfirmed show makes no free claim and has no dated title or Event schema");
  ok(!appleDirectionsUrl(pending) && pending.venue_pending && !Object.keys(eventStaySchedule(pending, "2027-01-01")).length, "no map or stay dates from an unverified old venue");
  ok(!(await fetchCuratedEvents({ db })).length && !(await fetchCuratedEvents({ db, limit: 5 })).length && !currentEventRows([old], [old.slug]).length, "the old edition cannot lead an upcoming list");
  const restored = await fetchCuratedEventBySlug(old.slug, { db: reader(replacement) });
  ok(restored.source_url === replacement.source_url && restored.start_date === old.start_date && currentEventRows([replacement], [old.slug]).length === 1, "a verified replacement takes priority over the dated hold");
}

// 1. SCHEDULE NOTES ─────────────────────────────────────────────────────────
// The four crawl pages, word for word as wf_events holds them on 2026-12-04.
const NOTES = {
  "nada-miami-2026": ["Public hours: Tue Dec 1 4–7pm (VIP preview by invitation 10am–4pm); Wed–Fri Dec 2–4 11am–7pm; Sat Dec 5 11am–6pm. start_time left null because the first day opens to the public later than the VIP preview.",
    "Public hours: Tue Dec 1 4–7pm (VIP preview by invitation 10am–4pm); Wed–Fri Dec 2–4 11am–7pm; Sat Dec 5 11am–6pm."],
  "a-beautiful-noise-neil-diamond-musical-miami-2026": ["Performances: Tue Dec 1 & Wed Dec 2 7:30 PM; Thu Dec 3 7:30 PM; Fri Dec 4 8 PM; Sat Dec 5 2 PM & 8 PM; Sun Dec 6 1 PM & 7 PM. start_time left null because show times vary. Prices not printed.",
    "Performances: Tue Dec 1 & Wed Dec 2 7:30 PM; Thu Dec 3 7:30 PM; Fri Dec 4 8 PM; Sat Dec 5 2 PM & 8 PM; Sun Dec 6 1 PM & 7 PM."],
  "ballet-palm-beach-nutcracker-west-palm-beach-2026": ["Performances: Fri Dec 4 7 PM; Sat Dec 5 2 PM & 7 PM; Sun Dec 6 1 PM & 5 PM. start_time left null because show times vary. Prices not printed.",
    "Performances: Fri Dec 4 7 PM; Sat Dec 5 2 PM & 7 PM; Sun Dec 6 1 PM & 5 PM."],
  "luminosa-jungle-island-miami-2026": ["Hours per CVB listing: Sun–Thu 5:30–9:30 PM, Fri–Sat 5:30–10:30 PM. CVB lists tickets from $33.90 adult / $23.90 child incl. fees. Jungle Island's own site says \"Luminosa Returning November 25th!\" without a year; 2026 dates rest on the CVB listing (confidence medium). Ticket link left null until the official product page is confirmed.",
    "Hours: Sun–Thu 5:30–9:30 PM, Fri–Sat 5:30–10:30 PM. CVB lists tickets from $33.90 adult / $23.90 child incl. fees."],
  // The researcher's reading notes (2026-12-24 Gemini live audit, both pages
  // rank for "celebration holiday"): what was stored, which page was read,
  // what it did not print and how a source conflict was settled never print.
  "now-snowing-celebration-2026": ["Nightly Nov 28 to Dec 31, 2026 at Celebration Town Center, per the Town Center page (\"From November 28 through December 31, 2026\"). Visit Celebration lists each night 5:30 pm to 9:30 pm, free. Snowfall times for 2026 are not published, so none are stored. The Town Center details box also says through January 1, 2027; the shorter Dec 31 date is stored until that conflict is resolved.",
    "Nightly Nov 28 to Dec 31, 2026 at Celebration Town Center. Visit Celebration lists each night 5:30 pm to 9:30 pm, free."],
  "holiday-nights-celebration-sunset-walk-kissimmee-2026": ["Every night through Dec 25, 6-10 PM; tree lighting 6:30 PM. Santa, elves and toy soldiers Dec 17-25. Free admission and parking; Pearl Express train $8, trampoline $15. Season was already underway; the current page does not print the opening date, so start_date uses Dec 3, the earliest date printed (Santa appearances Dec 3-6).",
    "Every night through Dec 25, 6-10 PM; tree lighting 6:30 PM. Santa, elves and toy soldiers Dec 17-25. Free admission and parking; Pearl Express train $8, trampoline $15."],
  "orlando-international-fringe-theatre-festival-2027": ["Organizer's festival page says May 18–31; its contact page says May 18–30. Stored the festival page dates. 100% of ticket sales go to artists.",
    "100% of ticket sales go to artists."],
  "garden-of-lights-heathcote-fort-pierce-2026": ["Select nights only, 5:30–9 PM: Dec 4–6, 11–14, 18–20, 26–27, 2026. Closed Christmas Day. Children 6–17 $5, members $10 (adult price not captured from the page; check the garden site). Santa, food trucks and entertainment vary by night.",
    "Select nights only, 5:30–9 PM: Dec 4–6, 11–14, 18–20, 26–27, 2026. Closed Christmas Day. Children 6–17 $5, members $10. Santa, food trucks and entertainment vary by night."],
  // A month abbreviation ("Dec. 26") never splits a research sentence in half.
  "kwanzaa-cityplace-2026": ["Held on The Lawn at CityPlace. Venue page prints no year; the Palm Beaches CVB holiday release dates the CityPlace Kwanzaa dance and drums performance Dec. 26, 2026 (a Saturday). Admission not printed.",
    "Held on The Lawn at CityPlace."],
  "ice-cream-social-2026": ["Ice cream served until 9 PM. Admission price not printed; some items are for purchase. Year printed only in the city page footer.",
    "Ice cream served until 9 PM. Some items are for purchase."],
  "gasparilla-distance-classic-2027": ["Sat Feb 20: 15K and 5Ks; Sun Feb 21: half marathon and 8K (organizer registration page). Expo at Tampa Convention Center Fri Feb 19. Race start times not printed.",
    "Sat Feb 20: 15K and 5Ks; Sun Feb 21: half marathon and 8K. Expo at Tampa Convention Center Fri Feb 19."],
  "monster-energy-ama-supercross-tampa-2027": ["Doors open 12 p.m.; 6:30 p.m. is the listed start (opening ceremonies); main event 7 p.m. per the schedule. Ticket required for ages 2+.",
    "Doors open 12 p.m.; 6:30 p.m. is the listed start (opening ceremonies); main event 7 p.m. Ticket required for ages 2+."],
  // "Coming soon" empty states (the two crawl pages).
  "palm-beach-international-boat-show-2027": ["Hours: Wed 3/17 12-7 PM; Thu-Sat 10 AM-7 PM; Sun 10 AM-5 PM. Tickets \"coming soon\".",
    "Hours: Wed 3/17 12-7 PM; Thu-Sat 10 AM-7 PM; Sun 10 AM-5 PM."],
  "5th-avenue-south-christmas-walk-and-tree-lighting-2026": ["Fri Dec 4 and Sat Dec 5; tree lighting about 6 PM Fri; day long Christmas market details coming soon; restaurants serve dinners on the Avenue. Fri 5:00 PM to 10:00 PM; Sat 10:00 AM to 10:00 PM ET",
    "Fri Dec 4 and Sat Dec 5; tree lighting about 6 PM Fri; restaurants serve dinners on the Avenue. Fri 5:00 PM to 10:00 PM; Sat 10:00 AM to 10:00 PM ET"],
};
for (const [slug, [raw, want]] of Object.entries(NOTES)) {
  const got = visitorScheduleNote(raw);
  ok(got === want, `${slug}: visitor note keeps every visitor sentence word for word (got ${JSON.stringify(got)})`);
  ok(!LEAK.test(got) && !/_/.test(got) && !/coming soon/i.test(got), `${slug}: no null, field name or coming soon reaches the reader`);
}
// 2026-12-24 (owner "FIX IT"): the Christmas research file's own words, then the controls.
for (const [raw, want] of [
  ["Daily December cruises, one hour; departure times 6, 7:30, 8 and 9 PM (day by day availability not read). 6:00 PM, 7:30 PM, 8:00 PM, 9:00 PM departures", "Daily December cruises, one hour; departure times 6, 7:30, 8 and 9 PM. 6:00 PM, 7:30 PM, 8:00 PM, 9:00 PM departures"],
  ["Drop at midnight; page prints no start time or admission details. Page meta still says \"Celebrate 2026\" (stale line).", "Drop at midnight."],
  ["Nightly from Nov 27; end date not stated", "Nightly from Nov 27."],
  ["Reserve a current Santa session. Detailed daily timetable on event page is labeled 2024 and is not used for 2026; midnight-to-midnight calendar metadata is not an operating schedule.", "Reserve a current Santa session."],
  ["Daily hours and prices not confirmed; check before you go.", "Daily hours and prices not confirmed; check before you go."],
  ["First pitch time and prices are not announced yet.", "First pitch time and prices are not announced yet."],
]) ok(visitorScheduleNote(raw) === want, `research wording: ${JSON.stringify(visitorScheduleNote(raw))}`);
// Every note a live Christmas page can print, not a sample.
{
  const LEFT = /\bnot (?:read|stated|shown|fetched|captured|recorded)\b|\bstale\b|\bmetadata\b/i;
  const bad = CHRISTMAS_PUBLISHED_RESEARCH.map((r) => christmasEventPageRow(null, r.slug)).filter((r) => r && (LEFT.test(visitorScheduleNote(r.schedule_note)) || LEFT.test(r.christmas_price_line || "")));
  ok(CHRISTMAS_PUBLISHED_RESEARCH.length > 300 && bad.length === 0, `no research wording in any Christmas note or price line (${bad.map((r) => r.slug).join(", ")})`);
}
// "Last checked" is the newest check that confirmed the facts shown, and only that.
{
  const page = { last_checked: "2026-10-13", start_date: "2026-12-01", end_date: "2026-12-31", start_time: "18:00:00", price_kind: "paid", price_note: "Adults $37 plus tax, children $27" };
  const db = { last_verified_at: "2026-12-24T05:44:15+00:00", start_date: "2026-12-01", end_date: "2026-12-31", start_time: "18:00:00", price_min: "37" };
  const kept = (over, why) => ok(christmasCheckedAt(page, { ...db, ...over }) === "2026-10-13", `a live row that disagrees on ${why} never lends its date`);
  ok(christmasCheckedAt(page, db) === db.last_verified_at, "a live row that confirmed the same facts gives its newer date");
  kept({ end_date: "2026-12-30" }, "dates"); kept({ start_time: "17:30:00" }, "start time"); kept({ price_min: "30" }, "price"); kept({ is_free: true }, "free or paid");
  ok(christmasCheckedAt({ ...page, last_checked: "2026-12-25" }, db) === "2026-12-25", "an older live check never replaces a newer research check");
  ok(christmasCheckedAt(page, null) === "2026-10-13", "a research only page keeps its own honest date");
}
// A parenthetical that carries the bookkeeping goes; the sentence around it stays.
ok(visitorScheduleNote("Sun Nov 15; doors 6:30 PM (show time not printed, so start_time null). $46.70 / $50.50. All ages.") === "Sun Nov 15; doors 6:30 PM. $46.70 / $50.50. All ages.", "a bookkeeping parenthetical is cut, the facts around it kept");
// Only the clause that carries it goes.
ok(visitorScheduleNote("Sat Dec 19 at 7:30 PM; Sun Dec 20 at 3 PM. Start time left blank because it varies by day.") === "Sat Dec 19 at 7:30 PM; Sun Dec 20 at 3 PM.", "a left blank sentence is cut, the hours kept");
ok(visitorScheduleNote("Fourth Sunday monthly. Official: 9am to 2pm. This row is 2026-12-27.") === "Fourth Sunday monthly. Official: 9am to 2pm.", "a row note is cut");
ok(visitorScheduleNote("Daily 9 AM to 5 PM; left null.") === "Daily 9 AM to 5 PM.", "a bookkeeping clause after ; is cut");
ok(visitorScheduleNote("Daily 9 AM to 5 PM. Admission price not printed on the park page; left null.") === "Daily 9 AM to 5 PM.", "a note about what a page did not print is cut whole");
// The research placeholder word alone says nothing.
ok(visitorScheduleNote("2026 season confirmed, dates not announced yet. unannounced") === "2026 season confirmed, dates not announced yet.", "a bare unannounced placeholder is dropped");
// Controls: clean notes pass untouched, a name like Nan is never read as NaN, nothing in -> nothing out.
const clean = "Select nights; closed Thanksgiving and Christmas Day; timed entry 6-7:30 or 7:30-9 PM, open until 10 PM";
ok(visitorScheduleNote(clean) === clean, "control: a clean note is returned word for word");
ok(visitorScheduleNote("The gift store opens at 9 AM. Organizer page prints 7:00 PM on March 6, 2027.") === "The gift store opens at 9 AM. Organizer page prints 7:00 PM on March 6, 2027.", "control: a store and a stated organizer time are visitor facts, kept");
// Guard: research wording never survives, whatever the sentence around it.
const RESEARCH_LEAK = /\bstored\b|\bconflict\b|\bnot printed\b|\bdoes not print\b|\bpages? (?:read|fetched|checked)\b|\balready underway\b|\bwithout a year\b|\bper the [\w ]{0,30}(?:page|listing|release)\b/i;
for (const [slug, [raw]] of Object.entries(NOTES)) {
  const got = visitorScheduleNote(raw);
  ok(!RESEARCH_LEAK.test(got), `${slug}: no research note reaches the reader (got ${JSON.stringify(got)})`);
}
// The compare page prints the visitor note too, never the raw column.
const comparePage = read("app/compare/[slug]/page.js");
ok(/visitorScheduleNote\(row\.schedule_note\)/.test(comparePage) && !/\{row\.schedule_note\}/.test(comparePage),
  "the compare page renders visitorScheduleNote(row.schedule_note), never row.schedule_note raw");
ok(visitorScheduleNote("Nan's Bakery opens at 8 a.m. Free.") === "Nan's Bakery opens at 8 a.m. Free.", "control: Nan is a name, not NaN");
ok(visitorScheduleNote(null) === "" && visitorScheduleNote(undefined) === "" && visitorScheduleNote("") === "", "control: no note renders nothing, never the word null");
// The event page prints the visitor note, never the raw column.
const page = read("app/florida-events/[slug]/page.js");
ok(/const scheduleNote = visitorScheduleNote\(e\.schedule_note\)/.test(page) && /scheduleNote=\{scheduleNote \? <p style=\{S\.note\}>\{scheduleNote\}<\/p> : null\}/.test(page) && !/\{e\.schedule_note\}/.test(page),
  "the event page renders visitorScheduleNote(e.schedule_note), never e.schedule_note raw");

// 2. DATES VERIFIED AFTER THE RESEARCH READ ─────────────────────────────────
const V = "2026-12-04T11:41:53.807344+00:00";
const DATED = [
  // [wf_events row as live on 2026-12-04, expected page date line]
  [{ event_id: "miracle-on-orange-2026", slug: "miracle-on-orange-2026", event_name: "Miracle on Orange at The Courtesy", year: 2026, start_date: "2026-11-10", end_date: "2027-01-02", start_time: "16:00:00", end_time: "00:00:00", timezone: "America/New_York", event_status: "scheduled", venue: "The Courtesy", address: "1288 N Orange Ave, Winter Park, FL 32789", city: "Winter Park", state: "FL", lat: 28.587212, lng: -81.3627143, tags: ["christmas"], last_verified_at: V }, "Nov 10, 2026 to Jan 2, 2027"],
  [{ event_id: "winter-village-tampa-2026", slug: "winter-village-tampa-2026", event_name: "Winter Village at Curtis Hixon Park", year: 2026, start_date: "2026-11-20", end_date: "2027-01-03", event_status: "scheduled", venue: "Curtis Hixon Waterfront Park", address: "600 N Ashley Dr, Tampa, FL 33602", city: "Tampa", state: "FL", lat: 27.9489169, lng: -82.4616494, tags: ["christmas"], official_ticket_url: "https://wintervillagetampa.com/", official_event_url: "https://wintervillagetampa.com/", link_ok: true, last_verified_at: V }, "Nov 20, 2026 to Jan 3, 2027"],
  [{ event_id: "zoolights-jacksonville-zoo-2026", slug: "zoolights-jacksonville-zoo-2026", event_name: "ZOOLights at Jacksonville Zoo and Gardens", year: 2026, start_date: "2026-11-20", end_date: "2027-01-03", start_time: "18:00:00", end_time: "22:00:00", select_nights: true, event_status: "scheduled", venue: "Jacksonville Zoo and Gardens", address: "370 Zoo Pkwy, Jacksonville, FL 32218", city: "Jacksonville", state: "FL", lat: 30.4006869, lng: -81.6445503, tags: [], price_min: 30, is_free: false, official_ticket_url: "https://tickets.jacksonvillezoo.org/webstore/shop/viewitems.aspx?cg=events&c=zoolights", last_verified_at: V }, "Select nights, Nov 20, 2026 to Jan 3, 2027"],
  [{ event_id: "lights-4-hope-drive-thru-light-show-2026", slug: "lights-4-hope-drive-thru-light-show-2026", event_name: "Lights 4 Hope", year: 2026, start_date: "2026-11-27", end_date: "2026-12-27", start_time: "18:00:00", select_nights: true, event_status: "scheduled", venue: "Okeeheelee Park", city: "West Palm Beach", state: "FL", tags: [], last_verified_at: V }, "Select nights, Nov 27, 2026 to Dec 27, 2026"],
];
for (const [db, when] of DATED) {
  const row = christmasEventPageRow(db, db.slug);
  ok(row.christmas_research_id && row.season_undated === false, `${db.slug}: still merged with its research row, no longer undated`);
  ok(row.start_date === db.start_date && row.end_date === db.end_date && row.when_label === when, `${db.slug}: the page shows the verified dates (${row.when_label})`);
  const ld = row.season_undated || !row.start_date ? null : eventJsonLd(row, {});
  ok(ld && ld["@type"] === "Event" && ld.name === db.event_name && String(ld.startDate).startsWith(db.start_date) && (String(ld.endDate).startsWith(db.end_date) || (/^00:00/.test(String(db.end_time || "")) && ld.endDate === eventJsonLdDates(row).endDate))
    && ld.location?.name === db.venue && ld.location.address.addressLocality === db.city && (!db.address || ld.location.address.streetAddress === db.address)
    && ld.eventStatus === "https://schema.org/EventScheduled", `${db.slug}: Event JSON-LD carries name, the shown dates and the shown location`);
}
// Winter Village: the page's Cost line says "Price not announced" (research price),
// so the offer keeps its ticket link and states no price, even with a floor in the row.
{
  const village = { ...DATED[1][0], price_min: 17, is_free: false };
  const shown = christmasEventPageRow(village, village.slug);
  const ld = eventJsonLd(shown, {});
  ok(shown.christmas_price_line === "Price not announced" && ld.offers && ld.offers.url === village.official_ticket_url && !("price" in ld.offers),
    "a Christmas offer whose price the page does not show carries the ticket link but no price");
  // Dec 31: these pages said "Price not announced" while the organizer printed the price.
  const zoo = christmasEventPageRow(DATED[2][0], DATED[2][0].slug);
  ok(/^\$30 online or \$35 at the gate/.test(zoo.christmas_price_line), `ZOOLights shows the zoo's printed price (${zoo.christmas_price_line})`);
  const gardens = christmasEventPageRow({ event_id: "glowing-gardens-2026", slug: "glowing-gardens-2026", event_name: "Glowing Gardens", event_status: "scheduled", start_date: "2026-11-27", end_date: "2027-01-03", city: "Jacksonville", state: "FL", last_verified_at: V }, "glowing-gardens-2026");
  ok(/^\$22 adults ages 16 and up, \$15 children/.test(gardens.christmas_price_line) && gardens.start_date === "2026-11-27", `Glowing Gardens shows the arboretum's printed price (${gardens.christmas_price_line})`);
  const rates = eventJsonLd(gardens, {});
  const faq = JSON.stringify(buildEventFaq({ name: gardens.event_name, cost: gardens.christmas_price_line }));
  const summary = ticketPrice(gardens);
  ok(summary.tiered && summary.kind === "note" && summary.text === "General admission $22 adults, $15 children", "the Glowing Gardens card and decision line name the general prices instead of a bare floor");
  ok(gardens.christmas_price_line.includes("ages 4 to 15") && faq.includes("$19 per adult and $12 per child") && faq.includes("Ages 3 and under enter free"), "all ages and member prices appear in the cost FAQ");
  const tiers = [["General admission, ages 16 and up", "22"], ["General admission, ages 4 to 15", "15"], ["Arboretum member, ages 16 and up", "19"], ["Arboretum member, ages 4 to 15", "12"]];
  ok(rates.offers.length === tiers.length && tiers.every(([name, price]) => rates.offers.some(o => o.name === name && o.price === price && o.priceCurrency === "USD" && !o.availability)) && !rates.isAccessibleForFree, "four named paid offers match the age and membership conditions without claiming stock or free general admission");
  ok(!eventSchemaParityProblems(gardens, rates).length && !jsonLdProblems(rates, "glowing gardens").length, "named offers match the paid floor and schema rules");
  const wrongRates = { ...rates, offers: rates.offers.map((o, i) => i === 1 ? { ...o, price: "12", availability: "https://schema.org/InStock" } : o) };
  ok(eventSchemaParityProblems(gardens, wrongRates).length >= 2, "a conditional price assigned to the wrong group and an unsupported stock claim are both detected");
  const sold = { ...gardens, event_status: "sold_out" };
  ok(ticketPrice(sold).soldOut && eventJsonLd(sold).offers.every(o => o.availability === "https://schema.org/SoldOut"), "a verified sellout still takes precedence");
  ok(!eventJsonLd({ ...gardens, ticket_status: "lottery" }).offers, "tiered prices do not bypass the lottery gate");
  // The zoo's lantern festival reopens Jan 2: a verified row leads, the older postponed row does not.
  const lanterns = { event_id: "asian-lantern-festival-central-florida-zoo-2026", slug: "asian-lantern-festival-central-florida-zoo-2026", event_name: "Asian Lantern Festival", event_status: "scheduled", start_date: "2027-01-02", end_date: "2027-02-14", city: "Sanford", state: "FL", last_verified_at: "2026-12-31T15:50:00+00:00" };
  const open = christmasEventPageRow(lanterns, lanterns.slug);
  ok(open.start_date === "2027-01-02" && open.end_date === "2027-02-14" && !open.christmas_excluded, "the reopened lantern festival carries its new dates");
  // Control: a plain (non Christmas) row keeps its price in the offer.
  const plain = eventJsonLd({ event_id: "plain-x", slug: "plain-x", event_name: "Plain", event_status: "scheduled", start_date: "2026-12-12", city: "Tampa", state: "FL", price_min: 25, official_ticket_url: "https://example.org/tix" }, {});
  ok(plain.offers && plain.offers.price === "25", "control: a non Christmas row keeps its price floor");
}
// Controls: no newer verification, or no displayable status, keeps the research rule.
{
  const [db] = DATED[0];
  const stale = christmasEventPageRow({ ...db, last_verified_at: "2026-10-01T00:00:00Z" }, db.slug);
  ok(stale.season_undated === true && stale.start_date === null, "control: a row verified before the research read stays undated (no third party date)");
  const unverified = christmasEventPageRow({ ...db, last_verified_at: null }, db.slug);
  ok(unverified.season_undated === true && unverified.start_date === null, "control: a row with no verification stays undated");
  const research = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === CHRISTMAS_DB_RESEARCH_IDS[db.event_id] || r.event_id === db.event_id);
  ok(research && research.season_undated && christmasDbDatedSinceResearch(db, research) && !christmasDbDatedSinceResearch({ ...db, event_status: "unannounced" }, research)
    && !christmasDbDatedSinceResearch({ ...db, start_date: null }, research), "control: only a dated, displayable, freshly verified row overrides the undated research");
  const merged = mergeChristmasResearch([db]).filter((r) => r.event_id === db.event_id || r.christmas_research_id === research.event_id);
  ok(merged.length === 1, "the verified row still merges into ONE listing with its research twin");
}
// A research-only listing whose 2026 dates are not announced shows no date and gets no Event JSON-LD (Google needs a startDate).
for (const slug of ["apopka-tree-lighting-2026", "fernandina-downtown-lights-2026", "breakers-holidays-2026", "holidays-on-park-2026"]) {
  const row = christmasEventPageRow(null, slug);
  ok(row && row.season_undated === true && row.start_date === null, `${slug}: undated research listing (skipped: no startDate to publish)`);
}
// The Dec 16 recheck found official dates for these three, so they now publish a real start date.
// Light Up Sistrunk folded into its wf_events page on Dec 25 (duplicate sweep): the kept page carries the date.
const KEPT_PAGE = { "light-up-sistrunk-2026": { event_id: "light-up-sistrunk-fort-lauderdale-2026", slug: "light-up-sistrunk-fort-lauderdale-2026", event_name: "Light Up Sistrunk", city: "Fort Lauderdale", state: "FL", start_date: "2026-12-04", event_status: "scheduled" } };
for (const [slug, start] of [["bok-tower-holidays-2026", "2026-11-27"], ["utc-rink-2026", "2026-11-18"], ["light-up-sistrunk-2026", "2026-12-04"]]) {
  const kept = KEPT_PAGE[slug];
  const row = kept ? christmasEventPageRow(kept, kept.slug) : christmasEventPageRow(null, slug);
  ok(row && !row.season_undated && row.start_date === start, `${slug}: dated from its official page on the Dec 16 recheck (${start})`);
}
ok(/const ld = e\.season_undated \|\| !e\.start_date \? null : eventJsonLd\(e/.test(page), "the page still emits Event JSON-LD only with a real start date");

// Blue Acres sold out and closed (its own page, Dec 16): no closing day was given, so none is invented and the listing reads as ended.
{
  const row = christmasEventPageRow(null, "blue-acres-christmas-tree-farm-2026");
  ok(row && row.closing_unannounced === false && row.end_date === row.start_date && christmasResearchEnded(row, "2026-12-16"), "blue-acres-christmas-tree-farm-2026: closed for the year, so the listing reads as ended with no invented closing day");
}
// 3. OPEN ENDED RUNS GET NO endDate ─────────────────────────────────────────
for (const slug of ["santas-christmas-tree-forest-eustis-2026", "lickety-split-holiday-desserts-2026"]) {
  const row = christmasEventPageRow(null, slug);
  const ld = row && eventJsonLd(row, {});
  ok(row && row.closing_unannounced === true && !row.end_date && /closing date not announced/.test(row.when_label), `${slug}: the page says the closing date is not announced`);
  ok(ld && String(ld.startDate).startsWith(row.start_date) && !("endDate" in JSON.parse(JSON.stringify(ld))), `${slug}: Event JSON-LD keeps startDate and omits endDate (never the start day)`);
}
{
  const pensacola = christmasEventPageRow(null, "pensacola-downtown-first-city-lights-2026");
  const pensacolaLd = eventJsonLd(pensacola, {});
  ok(pensacola.closing_unannounced === false && pensacola.end_date === "2027-01-16"
    && pensacola.when_label === "Nov 5, 2026 to Jan 16, 2027", "Pensacola shows the tourism bureau’s confirmed First City Lights season");
  ok(pensacolaLd.startDate === "2026-11-05" && pensacolaLd.endDate === "2027-01-16",
    "Pensacola event JSON-LD uses the published display dates without inventing nightly clock times");
  const blue = eventJsonLd(christmasEventPageRow(null, "blue-acres-christmas-tree-farm-2026"), {});
  ok(blue.startDate === "2026-11-20T09:00:00-05:00", "the shown opening time stays on startDate only");
  // An open run note on a plain wf_events row counts too.
  const run = eventJsonLd({ event_id: "run-x", slug: "run-x", event_name: "Run", event_status: "scheduled", start_date: "2026-11-01", city: "Tampa", state: "FL", schedule_note: "Opens Nov 1; closing date not published." }, {});
  ok(run.startDate === "2026-11-01" && !("endDate" in JSON.parse(JSON.stringify(run))), "an open run note omits endDate");
  // Controls: a one day event with no end_date still ends that day; a dated range keeps its end.
  const oneDay = eventJsonLd({ event_id: "one-x", slug: "one-x", event_name: "Parade", event_status: "scheduled", start_date: "2026-12-12", start_time: "18:00:00", end_time: "20:00:00", timezone: "America/New_York", city: "Naples", state: "FL" }, {});
  ok(oneDay.endDate === "2026-12-12T20:00:00-05:00", "control: a one day event with no end_date ends that day");
  ok(eventJsonLdDates({ start_date: "2026-12-01", end_date: "2026-12-05" }, { openEnd: true }).endDate === "2026-12-05", "control: openEnd never drops a known end date");
  const ny = { timezone: "America/New_York" };
  const rollover = { ...ny, event_name: "New Year’s Eve countdown", slug: "countdown", event_status: "scheduled", city: "Cape Coral", state: "FL", start_date: "2026-12-31", end_date: "2027-01-01", start_time: "18:00", end_time: "00:00:00" };
  ok(eventJsonLd(rollover).endDate === "2027-01-01T00:00:00-05:00", "one countdown crosses midnight only once");
  ok(eventJsonLd({ ...rollover, event_name: "New Year’s Day and Eve" }).endDate === "2027-01-02T00:00:00-05:00", "a second event day retains its own midnight");
  ok(eventJsonLd({ ...rollover, end_time: "01:30" }).endDate === "2027-01-01T01:30:00-05:00", "an explicit late finish stays on Jan 1");
  ok(eventJsonLdDates({ ...ny, start_date: "2026-11-07", end_date: "2027-01-02", start_time: "17:00", end_time: "00:00" }).endDate === "2027-01-03T00:00:00-05:00", "a 00:00 close ends at midnight after the last day, not the start of it");
  ok(eventJsonLdDates({ ...ny, start_date: "2026-12-12", start_time: "20:00", end_time: "02:00" }).endDate === "2026-12-13T02:00:00-05:00", "a one night event past midnight ends the next morning");
  ok(eventJsonLdDates({ ...ny, start_date: "2026-12-12", start_time: "17:00", end_time: "21:00" }).endDate === "2026-12-12T21:00:00-05:00", "control: an evening event ends the same day");
  ok(eventJsonLdDates({ ...ny, start_date: "2026-12-12", end_date: "2026-12-14", start_time: "17:00", end_time: "21:00" }).endDate === "2026-12-14T21:00:00-05:00", "control: a multi day run ends on its last day");
}

// 4. NO EMPTY PHOTO BOX ─────────────────────────────────────────────────────
ok(isUnservablePhotoSrc("/api/photo?ref=places%2Fwfadd_snowcat_ridge_dade_city%2Fphotos%2Fwfplacediscovery&w=800"), "a proxy URL naming no Google place is unservable (Snowcat Ridge hero)");
ok(!isUnservablePhotoSrc("/api/photo?place=ChIJS2qQ6sw1w4gRUJfWmSdAvXE&w=640") && !isUnservablePhotoSrc("/api/photo?ref=places%2FChIJDahUeGJ654gRTbXyn3JDd0U%2Fphotos%2Fx&w=800")
  && !isUnservablePhotoSrc("/events/owned.jpg") && !isUnservablePhotoSrc(""), "control: a Google place photo, an owned file and no src are not called unservable");
ok(/\.then\(withServableHero\)/.test(page) && /isUnservablePhotoSrc\(row\.hero_image\) \? \{ \.\.\.row, hero_image: null \}/.test(page)
  && /\.filter\(\(photo\) => photo && !isUnservablePhotoSrc\(photo\.src\)\)/.test(page), "the event page drops unservable hero and rail srcs before the hero ladder");
ok(/isSnowcatTicketPage\(\{ event_id: e\.event_id, slug: params\.slug \}\) && !\/\^ChIJ\/\.test\(String\(e\.place_id \|\| ""\)\) \? \{ \.\.\.e, place_id: SNOWCAT_PLACE_ID \}/.test(page), "Snowcat Ridge's venue rung asks for the park's own Google place photo");

const Iconic = (await loadComponent(path.join(ROOT, "app/components/IconicPlaceCard.js"), ROOT)).default;
const EventStayCards = (await loadComponent(path.join(ROOT, "app/components/EventStayCards.js"), ROOT)).default;
const hotel = (id, name) => ({ id, name, rating: 4.4, reviews: 300, types: ["hotel", "lodging"], city: "Sarasota", lat: 27.37, lng: -82.31, detailHref: `/p/${id}`, blurb: "A practical stay near the venue.", mapsOnly: false });
const noPhoto = hotel("wfh-ker-downey-africa-27374", "Ker & Downey Africa");
{
  const fallback = renderToStaticMarkup(React.createElement(Iconic, { place: noPhoto, rank: 2, href: noPhoto.detailHref }));
  ok(fallback.includes("wf-place-photo-unavailable") && fallback.includes('data-photo-fallback="unavailable"') && !fallback.includes("Photo unavailable"), "control: by default a photo-less card keeps the labelled fallback");
  const hidden = renderToStaticMarkup(React.createElement(Iconic, { place: noPhoto, rank: 2, href: noPhoto.detailHref, hideMissingPhoto: true }));
  ok(!hidden.includes("wf-place-card-media") && !hidden.includes("Photo unavailable") && hidden.includes("is-no-media"), "hideMissingPhoto: no image box at all");
  ok(/class="wf-place-card-listno" aria-label="Rank 2">2</.test(hidden) && hidden.includes("Ker &amp; Downey Africa"), "hideMissingPhoto: the rank number and the card text stay");
  const withPhoto = renderToStaticMarkup(React.createElement(Iconic, { place: { ...noPhoto, id: "ChIJP-PvIANHw4gRdApbE3-oiWE", photo_url: "/events/owned-hotel.jpg" }, rank: 1, href: "/p/x", hideMissingPhoto: true }));
  ok(withPhoto.includes("wf-place-card-media") && !withPhoto.includes("is-no-media") && !withPhoto.includes("wf-place-card-listno"), "control: a card with a photo keeps its image box");
  const stays = renderToStaticMarkup(React.createElement(EventStayCards, { places: [noPhoto, hotel("wfh-wingate-hotel-27430", "Wingate Hotel")] }));
  ok((stays.match(/data-iconic-place-card/g) || []).length === 2 && !stays.includes("Photo unavailable") && !stays.includes("wf-place-photo-unavailable"), "event and guide stays (EventStayCards) render no Photo unavailable box");
}
const css = read("app/components/css.js");
ok(/\.wf-place-card\.is-no-media \.wf-place-card-layout\{grid-template-columns:minmax\(0,1fr\)\}/.test(css) && /\.wf-place-card-listno\{/.test(css), "the canonical stylesheet gives a no-media card the full width");

{
  // A stale October watchlist read never hides a row the sweep verified since.
  const row = (v) => ({ event_id: "deland-christmas-parade-2026", slug: "deland-christmas-parade-2026", start_date: "2026-12-05", event_status: "scheduled", last_verified_at: v });
  ok(!mergeChristmasResearch([row("2026-12-04T10:00:00+00")])[0].christmas_excluded, "a scheduled row verified after the watchlist read is listed");
  ok(mergeChristmasResearch([row("2026-10-01T10:00:00+00")])[0].christmas_excluded === true, "control: an older verification keeps the watchlist label");
  ok(mergeChristmasResearch([{ ...row("2026-12-04T10:00:00+00"), event_status: "postponed" }])[0].christmas_excluded === true, "control: a postponed row stays on the watchlist");
}
{
  // 5. A RESEARCH-ONLY LISTING PAST ITS LAST DAY (SEO engine 2026-12-12).
  // Christmas Lights in The Acres ended Dec 7 and its page still said "Your
  // next good plan" with Event markup marked scheduled. The page read now
  // misses it on the day after its last date, and the ended page serves it.
  // Fixed "today" values, never the wall clock.
  const { endedStatusWord, endedEventDescription } = await loadComponent(path.join(ROOT, "app/florida-events/[slug]/EndedEvent.js"), ROOT);
  const dayAfter = (d) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
  const renderable = CHRISTMAS_PUBLISHED_RESEARCH.filter((r) => r.start_date && !r.season_undated && !r.closing_unannounced && christmasEventPageRow(null, r.slug));
  const run = renderable.find((r) => r.slug === "plantation-baptist-christmas-lights-acres-2026") || renderable.find((r) => r.end_date && r.end_date !== r.start_date);
  ok(Boolean(run), "a dated research-only listing exists to test");
  const last = run.end_date || run.start_date;
  ok(christmasLiveEventPageRow(null, run.slug, last)?.slug === run.slug, "a research-only listing still renders live on its last day");
  ok(christmasLiveEventPageRow(null, run.slug, run.start_date)?.slug === run.slug, "and on its first day");
  ok(christmasLiveEventPageRow(null, run.slug, dayAfter(last)) === null, "the day after its last date the live read misses it");
  ok(christmasEndedResearchPageRow(run.slug, last) === null, "control: no ended page while it is still on");
  const ended = christmasEndedResearchPageRow(run.slug, dayAfter(last));
  ok(ended && ended.slug === run.slug && ended.event_status === "completed" && endedStatusWord(ended) === "Ended", "the ended page gets the row, marked completed");
  ok(ended.start_date === run.start_date && (ended.end_date || null) === (run.end_date || null) && ended.city === christmasEventPageRow(null, run.slug).city, "the ended row keeps its own dates and city, nothing invented");
  ok(endedEventDescription(ended).includes("has ended"), "its snippet says it has ended");
  ok(christmasResearchEnded({ start_date: "2026-11-04", closing_unannounced: true }, "2026-12-12") === false, "control: an open run with no closing date never counts as ended");
  ok(christmasResearchEnded({ start_date: "2026-11-04", season_undated: true }, "2026-12-12") === false, "control: an undated season row never counts as ended");
  ok(christmasResearchEnded({ start_date: null, christmas_watchlist: true }, "2026-12-12") === false, "control: a watchlist row (no confirmed date) never counts as ended");
  ok(christmasEndedResearchPageRow({ toString: () => "" }) === null && christmasEndedResearchPageRow("no-such-event-2026", "2027-01-01") === null, "control: an unknown slug has no ended page");
  ok(christmasResearchEnded({ start_date: "2026-12-05", end_date: "2026-12-05", event_status: "cancelled" }, "2026-12-06") && christmasEndedResearchPageRow(run.slug, dayAfter(last)).event_status === "completed", "a past called off row ends too; a scheduled one reads completed");
  const db = { event_id: "wf-db-row-2026", slug: "wf-db-row-2026", start_date: "2026-12-01", end_date: "2026-12-01", event_status: "scheduled" };
  ok(christmasLiveEventPageRow(db, db.slug, "2027-01-01")?.slug === db.slug, "control: a wf_events row is never dropped here (its own read decides)");
  const page = read("app/florida-events/[slug]/page.js");
  ok(!/christmasEventPageRow\(/.test(page) && (page.match(/christmasLiveEventPageRow\(row, /g) || []).length === 3, "the event page reads through christmasLiveEventPageRow everywhere it renders or redirects");
  ok((page.match(/christmasEndedResearchPageRow\((?:params\.slug|slug|moved)\)/g) || []).length === 3, "metadata, the ended page and the retired redirect all fall back to the ended research row");
}
console.log(`test-seo-event-page-fixes: OK — ${checks} assertions`);
