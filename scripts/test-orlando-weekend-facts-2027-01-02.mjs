#!/usr/bin/env node
// scripts/test-orlando-weekend-facts-2027-01-02.mjs — the Citrus Bowl listing for
// Sat Jan 2, 2027 (ethoscitrusbowl.com, its game day page and soonersports.com, read
// Jan 1, 2027): it names both teams, says stadium parking is sold out and where
// the free shuttle boards, and is ONE card in the feed, not two.
// Hermetic: zero network, the real correction and the real feed pipeline are run.
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";
import { visitorScheduleNote } from "../lib/visitorScheduleNote.js";
import { currentCuratedFeed } from "../lib/curatedEventsFeed.js";
import { processEvents } from "../lib/eventsPipeline.js";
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

if (fail.length) {
  console.error(`test-orlando-weekend-facts-2027-01-02: ${fail.length} failed, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ test-orlando-weekend-facts-2027-01-02: ${pass} checks (Citrus Bowl teams, parking, one card)`);
