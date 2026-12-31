#!/usr/bin/env node
// December 23, 2026 Florida Trends pulse: verified additions, no duplicate
// inventory, and ended December rails stay off upcoming lists.
import assert from "node:assert/strict";
import { isEligible } from "../lib/curatedEvents.js";
import {
  ENDED_DEC_2026_RAIL_SLUGS,
  FLORIDA_PULSE_2026_12_23_EVENTS,
  floridaPulseEndedRow,
  floridaPulseLiveRow,
  jannusLiveUpcomingShows,
  mergeFloridaPulseEvents,
} from "../lib/floridaPulse20261223.js";
import { CHRISTMAS_LOCAL_PLACES_2026 } from "../lib/christmasLocalPlaces2026.js";
import { NYE_ADDITIONAL_2026 } from "../lib/newYearsEvePicks2026.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

const NOW = new Date("2026-12-23T16:00:00-05:00");
const TODAY = "2026-12-23";

ok(FLORIDA_PULSE_2026_12_23_EVENTS.length === 4, "the pulse overlay holds the four missing verified events");
for (const event of FLORIDA_PULSE_2026_12_23_EVENTS) {
  ok(event.city && event.address && /\d/.test(event.address), event.slug + " has a real town and street address");
  ok(event.card_hook && event.card_hook.includes(","), event.slug + " has a two beat hook");
  ok(event.lat != null && event.lng != null, event.slug + " has a map point");
  ok(isEligible(event, { now: NOW }), event.slug + " is eligible on December 23");
}

const jackson = floridaPulseLiveRow("jacksons-bistro-nye-2027", TODAY);
ok(jackson?.official_ticket_url?.includes("eventbrite.com/e/jacksons-nye-2027"), "Jackson's NYE carries the Eventbrite ticket deep link");
ok(jackson.start_time === "21:00:00" && jackson.address.includes("601 S Harbour Island"), "Jackson's NYE keeps the organizer 9 PM start and Harbour Island address");

const yacht = floridaPulseLiveRow("yacht-starship-nye-cruise-2026", TODAY);
ok(yacht?.start_time === "21:30:00", "Yacht StarShip uses the official 9:30 PM cruise time, not 10:30 PM");
ok(yacht.address.includes("603 Channelside"), "Yacht StarShip keeps the Channelside address");
// A 21+ New Year's Eve cruise showed Santa with a child, because it borrowed the Santa brunch gallery.
const yachtPhotos = christmasStaticPhotos("yacht-starship-nye-cruise-2026");
const santaPhotos = new Set(christmasStaticPhotos("yacht-starship-tampa-santa-brunch-cruise-2026").map((p) => p.src.split("/").pop()));
ok(yachtPhotos.map((p) => p.src.split("/").pop()).join() === "xmas_109e67bee9020628.jpg,xmas_330669a511984074.jpg", "Yacht StarShip NYE shows the yacht itself, at night first");
ok(santaPhotos.has("xmas_227a89e4fe17836a.jpg") && !yachtPhotos.some((p) => p.src.includes("santa-brunch")), "the NYE cruise never borrows the Santa brunch gallery");
ok(yachtPhotos.every((p) => /Yacht StarShip/.test(p.credit || "") && p.alt && p.license), "each yacht photo keeps its credit, licence and description");

const honeydrops = floridaPulseLiveRow("california-honeydrops-jannus-live-2027", TODAY);
ok(honeydrops?.start_date === "2027-01-06" && honeydrops.venue === "Jannus Live", "Jan 6 Honeydrops is listed at Jannus Live");
ok(christmasStaticPhotos("california-honeydrops-jannus-live-2027").length > 0, "Honeydrops reuses hosted Jannus Live vault photos");

const tigertail = floridaPulseLiveRow("tigertail-asian-film-festival-2027", TODAY);
ok(tigertail?.start_date === "2027-02-18" && tigertail.end_date === "2027-02-20", "Tigertail runs February 18 to 20, 2027");
ok(tigertail.official_ticket_url === "https://www.ttaff.org/tickets", "Tigertail ticket link is the organizer ticket page");

const merged = mergeFloridaPulseEvents([{ event_id: "florida-manatee-festival-2027", slug: "florida-manatee-festival-2027" }]);
ok(merged.some((row) => row.slug === "jacksons-bistro-nye-2027"), "overlay adds Jackson's when the catalog lacks it");
ok(merged.filter((row) => row.slug === "florida-manatee-festival-2027").length === 1, "an existing catalog slug is not duplicated");
ok(!FLORIDA_PULSE_2026_12_23_EVENTS.some((row) => /manatee-festival|light-up-bsp|buccaneers|rams/.test(row.slug)),
  "already live Manatee Festival, Light Up BSP and Bucs vs Rams are not added again");

const nyeIds = new Set(NYE_ADDITIONAL_2026.map((row) => row.id));
ok(nyeIds.has("jacksons-bistro-nye-2027") && nyeIds.has("yacht-starship-nye-cruise-2026"), "both Tampa NYE nights are on the New Year's picks");
ok(NYE_ADDITIONAL_2026.find((row) => row.id === "yacht-starship-nye-cruise-2026")?.time === "21:30", "the NYE pick keeps 9:30 PM");

const cedar = CHRISTMAS_LOCAL_PLACES_2026.find((row) => row.id === "cedar-hollow-neighborhood-christmas-lights-2026");
ok(cedar?.city === "Sarasota" && cedar.address.includes("Bunyan Street") && cedar.end_date === "2026-12-31",
  "Cedar Hollow is a Sarasota Christmas listing through December 31");
ok(cedar.price === "Free" && cedar.times.includes("5:30 PM"), "Cedar Hollow keeps the published free admission and 5:30 PM start");
ok(!CHRISTMAS_LOCAL_PLACES_2026.some((row) => /lake-park-estates|ariana-village/.test(row.id)),
  "Lake Park Estates and Ariana Village are not added in this pulse");

const shows = jannusLiveUpcomingShows({ id: "ChIJ67uD6ZzhwogRmfsFSLl5R8I" }, TODAY);
ok(shows.some((show) => show.date === "2027-01-06" && show.href.includes("california-honeydrops")),
  "the Jannus Live place page lists the January 6 show");
ok(shows.some((show) => show.href.includes("/events/saint-petersburg/the-string-cheese-incident")),
  "Jannus Live also links the live /events page for January 17");
ok(jannusLiveUpcomingShows({ id: "ChIJ-not-jannus" }, TODAY).length === 0, "other place pages do not get the Jannus show list");

for (const slug of ENDED_DEC_2026_RAIL_SLUGS) {
  const ended = {
    event_id: slug, slug, event_name: slug, city: "Tampa", state: "FL",
    start_date: "2026-12-12", end_date: "2026-12-20", event_status: "scheduled",
    source_tier: 1, verification_confidence: "high", card_hook: "Ended night.",
  };
  ok(!isEligible(ended, { now: NOW }), slug + " is off upcoming rails on December 23");
}
ok(floridaPulseEndedRow("jacksons-bistro-nye-2027", "2027-01-02")?.event_status === "completed",
  "after the night ends, the permanent Jackson's URL can serve the ended page");
ok(floridaPulseLiveRow("jacksons-bistro-nye-2027", "2027-01-02") == null,
  "an ended pulse event leaves the live upcoming read");

console.log("test-florida-pulse-20261223: OK — " + n + " checks");
