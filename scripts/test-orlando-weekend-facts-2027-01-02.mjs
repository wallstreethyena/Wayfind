#!/usr/bin/env node
// scripts/test-orlando-weekend-facts-2027-01-02.mjs — the Citrus Bowl listing for
// Sat Jan 2, 2027 (ethoscitrusbowl.com, its game day page and soonersports.com, read
// Jan 1, 2027): it names both teams, says stadium parking is sold out and where
// the free shuttle boards, and is ONE card in the feed, not two.
// Also: Volcano Bay's own card says the park is shut and sells no ticket until it reopens
// (universalorlando.com), and a walk sold in 15 minute arrival slots (Dazzling Nights,
// dazzlingorlando.com/faq: "Every 15 minutes from 5:30 to 9:00 p.m.") is one card a night.
// Hermetic: zero network, the real correction and the real feed pipeline are run.
import { readFileSync } from "node:fs";
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";
import { visitorScheduleNote } from "../lib/visitorScheduleNote.js";
import { currentCuratedFeed } from "../lib/curatedEventsFeed.js";
import { processEvents } from "../lib/eventsPipeline.js";
import { foldTimedEntrySlots, spreadAcrossDays } from "../lib/eventsList.js";
import { noticeForParkItself, sellablePartnerPick } from "../lib/parkNotices.js";
import { placePartnerPick } from "../lib/placePartnerPicks.js";
import { parkNotice } from "../lib/placeAbout.js";
import { buildGamePlan, buildGamePlanVerdict } from "../lib/gamePlan.js";
import { resolveDetailCta } from "../lib/detailCta.js";
import { attractionTicketOffer } from "../lib/attractionTickets.js";
import { eventTicketmasterExactUrl } from "../lib/eventTicketmasterExact.js";

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

// The stored wf_events row, read Jan 1, 2027.
const stored = {
  event_id: "citrus-bowl-orlando-2027", slug: "citrus-bowl-orlando-2027", event_name: "Citrus Bowl", short_title: "Citrus Bowl",
  start_date: "2027-01-02", end_date: "2027-01-02", start_time: "12:00:00", venue: "Camping World Stadium", city: "Orlando", state: "FL",
  schedule_note: "Organizer prints \"Saturday, Jan. 2 at Noon ET\" without a year; Jan 2 falls on a Saturday in 2027. Teams set after bowl selections.",
  county: "Orange", lat: 28.5390398, lng: -81.4027504, category: "sports", subcategory: "college-football", event_status: "scheduled",
  card_hook: "One of college football's oldest bowl games pairs top Big Ten and SEC teams at Camping World Stadium.",
  source_url: "https://floridacitrussports.com/event/citrus-bowl/", source_tier: 1, verification_confidence: "medium", last_verified_at: "2026-12-26", link_ok: true, link_verdict: "alive",
  parking_tip: null, insider_tip: null, ticket_status: "on_sale", official_event_url: "https://www.citrusbowlorlando.com/",
};
const bowl = withVerifiedEventCorrections(stored);

ok(/Oklahoma/.test(bowl.event_name) && /Wisconsin/.test(bowl.event_name), "the title names both teams");
const note = visitorScheduleNote(bowl.schedule_note);
ok(note === bowl.schedule_note, "the whole schedule note reaches the visitor");
ok(/gates at 10 AM/.test(note) && /kickoff is at noon/.test(note), "gates and kickoff are given");
ok(/Teams set after/.test(visitorScheduleNote(stored.schedule_note)), "control: the stored note really did print 'Teams set after bowl selections'");
ok(!/Teams set after/.test(note), "the old 'teams set after' line is gone");
ok(/parking is sold out/i.test(bowl.parking_tip) && /free City of Orlando shuttle/.test(bowl.parking_tip), "sold out stadium parking and the free shuttle are both said");
ok(/Board at Central Blvd and Hughey Ave/.test(bowl.parking_tip), "the shuttle's downtown stop is named");
const fits = (text, max) => typeof text === "string" && text.length > 0 && text.length <= max;
ok(fits(bowl.parking_tip, 400) && fits(bowl.insider_tip, 400) && fits(bowl.schedule_note, 260), "no line is cut short in the Claude connector");
for (const key of ["slug", "event_id", "start_date", "end_date", "start_time", "venue", "ticket_status"]) ok(bowl[key] === stored[key], `${key} is unchanged`);
ok(/oklahoma-vs-wisconsin.*01-02-2027/.test(String(eventTicketmasterExactUrl(bowl.event_id, "2027-01-02") || "")), "the ticket button still opens this exact game");
ok(withVerifiedEventCorrections({ ...stored, start_date: "2028-01-01" }).event_name === "Citrus Bowl", "next year's game never inherits these teams");

// One game, one card. The cached feed is re-run through the same pipeline at serve time.
const NOW = new Date("2027-01-02T12:00:00Z");
const card = (row) => currentCuratedFeed([row], { lat: 28.54, lng: -81.38, now: NOW }).filter((e) => e.id === "wfc:" + stored.slug);
const provider = { id: "tm_17FOv0G61k-rUyx", source: "Ticketmaster", name: "Ethos Citrus Bowl: Oklahoma vs. Wisconsin", venue: "Camping World Stadium", city: "Orlando", state: "FL",
  date: "2027-01-02", time: "12:00", lat: 28.539, lng: -81.4028, url: "https://www.ticketmaster.com/ethos-citrus-bowl/event/220064A1A17B6E62" };
const neighbor = { ...provider, id: "tm_other", name: "Monster Jam", time: "19:00" };
const feed = (row) => processEvents([{ provider: "Cached providers", configured: true, events: [...card(row), { ...provider }, { ...neighbor }] }],
  { lat: 28.54, lng: -81.38, radius: 60, city: "Orlando, FL", now: NOW }).events;
const fixed = feed(bowl);
ok(feed(stored).filter((e) => /Citrus Bowl/.test(e.name)).length === 2, "control: the stored name really did leave two cards");
ok(fixed.filter((e) => /Citrus Bowl/.test(e.name)).length === 1 && fixed.some((e) => e.id === "wfc:citrus-bowl-orlando-2027"), "one Citrus Bowl card, the Wayfind page with parking");
ok(fixed.some((e) => e.name === "Monster Jam"), "a different event at the same stadium that day keeps its card");

// ── Volcano Bay: shut Oct 26, 2026, "planned reopening on or before April 1, 2027". ──
const SHUT = "2027-01-02", OPEN = "2027-04-01";
const bay = { id: "ChIJWdHR8wJ_54gRNNot6lDLYvk", name: "Universal Volcano Bay", lat: 28.4619885, lng: -81.4724528, types: ["water_park", "amusement_park", "tourist_attraction"], category: "attractions" };
ok(/closed for maintenance/.test(parkNotice(bay, SHUT) || "") && /April 1, 2027/.test(parkNotice(bay, SHUT) || ""), "the park's own card says it is shut and when it is set to reopen");
ok(/may change/.test(parkNotice(bay, SHUT) || ""), "the reopening date is given as Universal gives it, subject to change");
ok(placePartnerPick(bay)?.provider === "klook", "control: the registry still holds the park's ticket");
ok(sellablePartnerPick(bay, undefined, SHUT) === null, "no ticket is sold for a shut park");
ok(sellablePartnerPick(bay, undefined, OPEN)?.provider === "klook" && parkNotice(bay, OPEN) === null, "on April 1 the line goes and the ticket comes back");
{
  // A sunny 1 PM with weekly hours that say open: the pill may not say go.
  const pill = (iso) => buildGamePlanVerdict({ detail: bay, weather: { tempF: 78, code: 0 }, openState: true, nowMs: Date.parse(iso) })?.text || "";
  ok(/closed now/.test(pill("2027-01-02T18:00:00Z")), "the timing pill says closed while the park is shut");
  ok(/go now/i.test(pill("2027-04-02T17:00:00Z")), "control: the same pill says go once the park is open");
}
for (const name of ["Volcano Bay", "Universal's Volcano Bay", "Universal Orlando Volcano Bay"]) ok(noticeForParkItself({ name }, SHUT), `${name} is the same park`);
for (const name of ["Universal Islands of Adventure", "Universal Epic Universe", "Universal Studios Florida"]) {
  ok(noticeForParkItself({ name }, SHUT) === null && sellablePartnerPick({ name }, undefined, SHUT), `${name} is open and keeps its ticket`);
}
ok(noticeForParkItself({ name: "Volcano Bay Nights", _event: {} }, SHUT) === null && noticeForParkItself({ name: "Volcano Bay Grill" }, SHUT) === null, "an event or another place with the words in its name is not the park");
{
  // The sheet's button on a real clock inside the closure, then after it.
  const RealDate = Date;
  const at = (iso) => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return RealDate.parse(iso); } }; };
  const cta = () => resolveDetailCta({ detail: bay, kind: "attraction", viaTours: {}, locName: "Orlando, FL", offers: {}, openState: null, websiteHref: "https://universalorlando.com/" });
  try {
    at("2027-01-02T17:00:00Z");
    const shut = cta();
    ok(shut.type === "website" && shut.monetized === false && shut.href === "https://universalorlando.com/", "while shut the main button opens the park's own site, never a ticket");
    ok(attractionTicketOffer(bay) === null, "the home rail sells no ticket either");
    const sells = () => JSON.stringify(buildGamePlan({ detail: bay, primaryCta: cta(), websiteHref: "https://universalorlando.com/" })?.rows || []);
    ok(!/klook|tickets available/i.test(sells()), "the Cost & tickets row further down the card sells no ticket either");
    at("2027-04-02T17:00:00Z");
    ok(/Verified tickets available via Klook/.test(sells()), "control: that row is the live one, and it returns once the park is open");
    ok(cta().type === "tickets" && cta().provider === "klook" && attractionTicketOffer(bay)?.provider === "klook", "after the reopening date the ticket button is back by itself");
  } finally { globalThis.Date = RealDate; }
}

// ── A timed entry is one card a night; separate performances all stay. ──
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
const DAYS = ["2027-01-01", "2027-01-02", "2027-01-03"];
const slots = DAYS.flatMap((date) => Array.from({ length: 15 }, (_, i) => ({ id: `tm_${date}_${i}`, name: "Dazzling Nights® Orlando", venue: "Harry P. Leu Gardens", date, time: clock(17 * 60 + 30 + i * 15) })));
const cirque = [["2027-01-02", "17:30:00"], ["2027-01-02", "20:00:00"], ["2027-01-03", "13:30:00"], ["2027-01-03", "16:00:00"]].map(([date, time], i) => ({ id: "c" + i, name: "Cirque du Soleil: Drawn to Life", venue: "Walt Disney World", date, time }));
const others = Array.from({ length: 30 }, (_, i) => ({ id: "o" + i, name: "Show " + i, venue: "Hall " + i, date: DAYS[i % 3], time: "19:00:00" }));
const NOON = new Date("2027-01-01T17:00:00Z");
const all = [...slots, ...cirque, ...others];
const folded = foldTimedEntrySlots(all, NOON);
const dazzling = (rows) => rows.filter((e) => /Dazzling/.test(e.name));
ok(dazzling(folded).length === 3 && dazzling(folded).every((e) => e.time === "17:30:00"), "three nights of 15 slots are three cards, each from the first entry");
ok(cirque.every((e) => folded.includes(e)), "two Cirque performances a day both stay");
ok(others.every((e) => spreadAcrossDays(foldTimedEntrySlots(all, NOON), 60).includes(e)) && !others.every((e) => spreadAcrossDays(all, 60).includes(e)), "real events the repeats had pushed off the page are back (control: they were cut)");
ok(dazzling(foldTimedEntrySlots(slots, new Date("2027-01-02T00:20:00Z")))[0].time === "19:30:00", "at 7:20 PM tonight's card is the 7:30 entry, never one that has started");
const two = slots.slice(0, 2), sold = slots.slice(0, 4).map((e, i) => (i ? e : { ...e, windowAvailability: "sold_out" }));
ok(/spreadAcrossDays\(filterByWindow\(foldTimedEntrySlots\(res\.events, now\)/.test(readFileSync(new URL("../app/events/[city]/[slug]/page.js", import.meta.url), "utf8")), "the city list page folds the slots before it caps the list");
ok(foldTimedEntrySlots(two, NOON).length === 2, "two listings are never treated as a timed entry");
ok(foldTimedEntrySlots(sold, NOON)[0].time === "17:45:00", "a sold out slot is not the one that stays");
ok(foldTimedEntrySlots(slots.slice(0, 4).map((e, i) => ({ ...e, venue: "V" + i })), NOON).length === 4, "the same name at different venues is different events");

if (fail.length) {
  console.error(`test-orlando-weekend-facts-2027-01-02: ${fail.length} failed, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ test-orlando-weekend-facts-2027-01-02: ${pass} checks (Citrus Bowl teams, parking, one card; Volcano Bay shut; timed entry one card a night)`);
