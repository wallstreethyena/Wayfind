#!/usr/bin/env node
// Related picks on /florida-events detail pages.
// Locks: ended events stay out, same-city upcoming events stay in, a matching
// city guide appears only when GUIDES has it, places come from existing
// pairings, and both event templates render the section.
import { readFileSync } from "node:fs";
import { eventRelatedPicks, relatedUpcomingEvents, matchingGuideForEvent, relatedPlacePicks, relatedCardPhoto, relatedEventCards } from "../lib/eventRelatedPicks.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";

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
const lights = {
  event_id: "selby-lights-in-bloom-2026", slug: "selby-gardens-lights-in-bloom-2026",
  event_name: "Lights in Bloom", city: "Sarasota", start_date: "2026-12-05", end_date: "2027-01-02",
  event_status: "scheduled", lat: 27.3364, lng: -82.5307,
};
ok(!relatedUpcomingEvents([lights], { ...event, start_date: "2026-12-31" }, today).some((r) => r.id === lights.event_id),
  "Lights in Bloom is closed on Dec 31, so a Dec 31 page does not list it as coming up");
ok(relatedUpcomingEvents([lights], { ...event, start_date: "2026-12-30" }, today).some((r) => r.id === lights.event_id),
  "Lights in Bloom stays a related pick on Dec 30");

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

// "Coming up near" cards fall back to the event's own hosted gallery (the
// photos its own page shows) before the blank tile (Dover page, Dec 26, 2026:
// Winter Village Tampa, Victorian Christmas Stroll and Christmas at Dinosaur
// World showed the tile though their own pages had credited photos).
for (const slug of ["winter-village-tampa-2026", "victorian-christmas-stroll-henry-b-plant-museum-2026", "christmas-at-dinosaur-world-2026"]) {
  ok(christmasStaticPhotos(slug).length > 0, `positive control: ${slug} has hosted photos on its own page`);
  const ph = relatedCardPhoto({ slug, event_id: slug, hero_image: null }, "Event");
  ok(ph && ph.src === christmasStaticPhotos(slug)[0].src, `${slug}: the card shows its own page's first photo`);
  ok(ph && typeof ph.credit === "string" && ph.credit.trim().length > 0, `${slug}: the card photo carries its own credit`);
}
ok(relatedCardPhoto({ slug: "snowcat-ridge-alpine-snow-park-2026", event_id: "snowcat-ridge-alpine-snow-park-2026", hero_image: null }, "Snowcat Ridge") === null,
  "an event with no hosted photo keeps the designed tile (Snowcat Ridge), never a stand in");
ok(relatedCardPhoto({ slug: "no-such-event-xyz", event_id: "no-such-event-xyz", hero_image: "/api/photo?place=ChIJabc" }, "X") === null,
  "a proxy /api/ photo and no gallery give the tile");
const rowFirst = relatedCardPhoto({ slug: "winter-village-tampa-2026", event_id: "winter-village-tampa-2026", hero_image: "/events/own-row.jpg", photoAttr: "Photo by Row Author" }, "WV");
ok(rowFirst && rowFirst.src === "/events/own-row.jpg" && rowFirst.credit === "Row Author", "the row's own stored photo still leads, with its credit");
const wvRows = [...rows, { event_id: "winter-village-tampa-2026", slug: "winter-village-tampa-2026", event_name: "Winter Village Tampa", city: "Sarasota", start_date: "2026-12-26", end_date: "2027-01-04", event_status: "scheduled", lat: 27.34, lng: -82.53 }];
const wvCard = relatedEventCards(wvRows, event, today).find((c) => c.slug === "winter-village-tampa-2026");
ok(wvCard && wvCard.photos.length === 1 && wvCard.photos[0].credit, "the rail card for an event with hosted photos is a photo card with a credit");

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
