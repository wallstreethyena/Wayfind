#!/usr/bin/env node
// Related picks on /florida-events detail pages.
// Locks: ended events stay out, same-city upcoming events stay in, a matching
// city guide appears only when GUIDES has it, places come from existing
// pairings, and both event templates render the section.
import { readFileSync } from "node:fs";
import { eventRelatedPicks, relatedUpcomingEvents, matchingGuideForEvent, relatedPlacePicks } from "../lib/eventRelatedPicks.js";

const fail = [];
let pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

const today = "2026-12-23";
const event = { event_id: "selby-nye-gala-2026", slug: "selby-nye-gala-2026", city: "Sarasota", lat: 27.32751, lng: -82.53972 };
const rows = [
  { event_id: "selby-nye-gala-2026", slug: "selby-nye-gala-2026", event_name: "Gala", city: "Sarasota", start_date: "2026-12-31", end_date: "2026-12-31", event_status: "scheduled", lat: 27.32751, lng: -82.53972 },
  { event_id: "ended-sarasota", slug: "ended-sarasota", event_name: "Ended Show", city: "Sarasota", start_date: "2026-12-01", end_date: "2026-12-02", event_status: "scheduled", lat: 27.33, lng: -82.54 },
  { event_id: "live-sarasota", slug: "live-sarasota", event_name: "Live Sarasota Show", city: "Sarasota", start_date: "2026-12-26", end_date: "2026-12-26", event_status: "scheduled", lat: 27.34, lng: -82.53 },
  { event_id: "live-miami", slug: "live-miami", event_name: "Miami Show", city: "Miami", start_date: "2026-12-26", end_date: "2026-12-26", event_status: "scheduled", lat: 25.76, lng: -80.19 },
  { event_id: "cancelled-sarasota", slug: "cancelled-sarasota", event_name: "Cancelled Show", city: "Sarasota", start_date: "2026-12-28", end_date: "2026-12-28", event_status: "cancelled", lat: 27.33, lng: -82.54 },
];

const upcoming = relatedUpcomingEvents(rows, event, today);
ok(upcoming.some((r) => r.id === "live-sarasota"), "a live Sarasota event is a related pick");
ok(!upcoming.some((r) => r.id === "ended-sarasota"), "an ended event is never a related pick");
ok(!upcoming.some((r) => r.id === "live-miami"), "a Miami event is not related to a Sarasota page");
ok(!upcoming.some((r) => r.id === "cancelled-sarasota"), "a cancelled event is never a related pick");
ok(!upcoming.some((r) => r.id === "selby-nye-gala-2026"), "the page's own event is not repeated");

const guide = matchingGuideForEvent(event, today);
// The Sarasota city guide was consolidated into /things-to-do/sarasota; the card links the FINAL address, not the 308 hop.
ok(guide?.href === "/things-to-do/sarasota", `Sarasota events link the city guide at its final address (got ${guide?.href})`);
ok(matchingGuideForEvent({ city: "Nowhereville" }, today) == null, "a city with no guide gets no guide link");

const places = relatedPlacePicks([
  { id: "ChIJ-one", name: "The Ringling", city: "Sarasota", cat: "things-to-do" },
  { id: "ChIJ-one", name: "The Ringling again", city: "Sarasota" },
  { name: "No id" },
]);
ok(places.length === 1 && places[0].href.startsWith("/p/ChIJ-one"), "places use the existing /p/ href and drop repeats");

const packed = eventRelatedPicks({ event, rows, pairings: [{ id: "ChIJ-one", name: "The Ringling", city: "Sarasota" }], today });
ok(packed && packed.events.length && packed.guide && packed.places.length, "the packed section carries events, guide and places");
ok(eventRelatedPicks({ event: { city: "" }, rows: [], pairings: [], today }) == null, "an empty section is omitted");

// A page whose own map point is missing (lat/lng null) shows no distance, never
// "5761 mi away" from 0,0 (the Wonderland Circus page, Dec 26, 2026).
const withPoint = eventRelatedPicks({ event, rows, pairings: [], today });
ok(withPoint.cards.some((c) => /mi away/.test(c.city || "")), "positive control: a page with a map point shows nearby distances");
const noPoint = eventRelatedPicks({ event: { ...event, lat: null, lng: null }, rows, pairings: [], today });
ok(noPoint && noPoint.cards.length && noPoint.cards.every((c) => !/mi away/.test(c.city || "")), "a page with no map point shows no distance on its nearby cards");
const zeroPoint = eventRelatedPicks({ event: { ...event, lat: 0, lng: 0 }, rows, pairings: [], today });
ok(zeroPoint && zeroPoint.cards.every((c) => !/\d{3,} mi away/.test(c.city || "")), "a 0,0 point is treated as missing, never thousands of miles");

const live = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
const ended = readFileSync(new URL("../app/florida-events/[slug]/EndedEvent.js", import.meta.url), "utf8");
ok(/<EventRelatedPicks[\s>]/.test(live), "the live florida-events template renders Related picks");
ok(/<EventRelatedPicks[\s>]/.test(ended), "the ended florida-events template renders Related picks");

if (fail.length) {
  console.error("test-event-related-picks: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-event-related-picks: OK - ${pass} assertions; ended events stay out, city guide and places stay honest`);
