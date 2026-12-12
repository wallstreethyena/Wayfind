#!/usr/bin/env node
import { FALL_GAP_FILL_2026_10_07 } from "../lib/fallGapFill20261007.js";
import { FALL_FOOD_GAP_2026_10_08 } from "../lib/fallFoodGap20261008.js";
import { FALL_TAMPA_PICKS_2026_10_08 } from "../lib/fallTampaPicks20261008.js";
import { FALL_LIVE_AREA_2026_10_19 } from "../lib/fallLiveArea20261019.js";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  FALL_INTENT_RAIL_DEFS, FALL_MIN_RESULTS, FALL_NEAR_MI, FALL_RAIL_RADIUS_MI, fallEventRail, fallPhase,
  fallRailOrder, composeFallIntentRails, nextFallOccurrence, hasUpcomingFallOccurrence,
  thanksgivingDay,
} from "../lib/fallIntentRails.js";
import { FALL_FEATURED_FESTIVALS_2026, FALL_FEATURED_FESTIVAL_IDS } from "../lib/fallFeaturedFestivals2026.js";
import { mergeFallDiscoveryRows } from "../lib/fallEventImage.js";
import { eventOutboundUrl } from "../lib/curatedEvents.js";
import { FALL_OFFERING_SOURCES, FALL_PLACE_IDS, FALL_PLACE_RAIL } from "../lib/fallPool.js";
import { fallCardClass } from "../lib/fallSkin.js";
import { hasStoredPlacePhoto } from "../lib/placePhoto.js";
import { FALL_DISCOVERIES_2026, FALL_DISCOVERY_RAIL, FALL_SEASONAL_PLACE_IDS } from "../lib/fallDiscoveries2026.js";
import { GULF_COAST_FALL_2026_ROWS } from "../lib/gulfCoastFall2026.js";
import { railScrollNeedsMore, windowRailAnswer } from "../lib/railResponse.js";
import { FALL_PHOTO_PLACE_IDS, FALL_PHOTO_SPOTS } from "../lib/fallPhotoSpots.js";
import { FALL_PHOTO_DESTINATIONS_2026, fallPhotoEvidence } from "../lib/fallPhotoDestinations2026.js";
import { FALL_COLLECTION_POSTER, fallEventCardImageSrc } from "../lib/fallEventImage.js";
import { FALL_EVENT_VENUE_PLACE_IDS } from "../lib/fallEventImage.js";
import { DISPLAYABLE_STATUS } from "../lib/curatedEvents.js";
import { railRenderState, RAIL_RENDER_STATE } from "../lib/railVisibility.js";
import { checkFallPaging } from "./lib/fall-paging-regression.mjs";
const gapFill20261007Ids = new Set(FALL_GAP_FILL_2026_10_07.map((row) => row.event_id));
const foodGap20261008Ids = new Set(FALL_FOOD_GAP_2026_10_08.map((row) => row.event_id));

let pass = 0;
const failures = [];
const ok = (condition, message) => { if (condition) pass++; else failures.push(message); };
const now = new Date("2026-09-01T16:00:00Z");
const event = (over = {}) => ({
  kind: "event", id: "fixture", event_id: "fixture", event_name: "Fixture", title: "Fixture",
  event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "Verified seasonal reason.",
  city: "Tampa", state: "FL", lat: 27.95, lng: -82.46, start_date: "2026-09-01", end_date: "2026-10-31",
  category: "seasonal", subcategory: "", tags: ["fall"], audience: [], editorial_score: 7,
  uniqueness_score: 7, popularity_score: 7, last_verified_at: "2026-08-25T00:00:00Z", ...over,
});

// Eleven since the owner added the Thanksgiving rail to the fall poster (2026-11-16).
const expected = ["food", "farms", "theme-parks", "haunts", "family", "oktoberfest", "date-night", "festivals", "photos", "day-trips", "thanksgiving"];
const publication = JSON.parse(readFileSync(new URL("./fixtures/fall-sarasota-publication-2026-09-10.json", import.meta.url), "utf8"));
const publicationIds = new Set([...publication.rows, ...publication.patches].map((row) => row.event_id));
const publishedRows = [
  ...publication.rows,
  ...publication.patches.map((patch) => ({ event_id: patch.event_id, ...patch.set })),
];
const publishedById = new Map(publishedRows.map((row) => [row.event_id, row]));
const selectedCurated = publication.selected.filter((row) => row.action !== "KEEP PROVIDER");
ok(publication.rows.length === 4 && publication.patches.length === 25 && publication.provider_records.length === 1, "Sarasota publication reconciles four additions, 25 corrections and one retained provider");
ok(publicationIds.size === 29 && new Set(publication.selected.map((row) => row.event_id)).size === 30, "the 30 selections have unique canonical identities");
ok(!publicationIds.has(publication.provider_records[0].event_id), "the Vampire Circus provider event is not duplicated in curated storage");
ok(selectedCurated.every((row) => fallEventRail(publishedById.get(row.event_id)) === (FALL_FEATURED_FESTIVAL_IDS.has(row.event_id) ? "festivals" : row.primary_rail)), "every curated publication executes into its reviewed primary taxonomy rail");
ok(publication.rows.every((row) => row.event_status === "scheduled" && row.source_tier === 1 && row.verification_confidence === "high"), "every added event passes the canonical trust threshold");
ok(publication.patches.every((row) => !Object.keys(row.set).some((field) => ["slug", "event_id", "link_ok", "link_verdict", "link_checked_at", "link_final_url"].includes(field))), "corrections preserve canonical identity and independently maintained link health");
ok(publication.rail_photo_holds.every((id) => publishedById.get(id)?.hero_image === null && fallEventCardImageSrc(publishedById.get(id)) === null), "unproven photos stay off rails without borrowing a nearby place identity");
const photoReady = publishedRows.filter((row) => row.hero_image);
ok(photoReady.length === 24 && photoReady.every((row) => {
  const proof = publication.venue_proof.find((place) => place.place_id === row.place_id);
  return proof?.has_photo && proof.status === "OPERATIONAL" && !proof.excluded
    && FALL_EVENT_VENUE_PLACE_IDS[row.event_id] === row.place_id
    && row.hero_image === `/api/photo?place=${row.place_id}&w=${proof.live_photo_width}`;
}), "every one of the 24 photo-ready cards has the exact operational owned venue and its own image URL");
const composedPublication = composeFallIntentRails(photoReady, [], { lat: 27.3364, lng: -82.5307, today: "2026-09-10", now: new Date("2026-09-10T16:00:00Z") });
const renderedPublication = composedPublication.rails.flatMap((rail) => rail.cards
  .filter((row) => rail.id === fallEventRail(row)).map((row) => row.event_id || row.id));
ok(renderedPublication.slice().sort().join("|") === photoReady.map((row) => row.event_id).sort().join("|"), "Sarasota keeps all 24 photo-ready curated selections in their original primary shelves, without filling from held candidates");
const runaway = publishedById.get("runaway-pumpkin-5k-family-fest-2026");
const nearbyRunaway = (lat, lng) => composeFallIntentRails([runaway], [], { lat, lng, today: "2026-09-10", now: new Date("2026-09-10T16:00:00Z") }).rails.flatMap((rail) => rail.cards);
ok(nearbyRunaway(27.3364, -82.5307).length === 0 && nearbyRunaway(27.04, -82.217).length === 1, "Runaway remains outside Sarasota's 27-mile family cap but eligible from North Port when its photo is resolved");
ok(publishedById.get("sarasota-medieval-fair-2026").end_date === "2026-12-06", "the full Medieval Fair series retains its verified December closing date");
ok(publishedById.get("wellen-park-spooktacular-2026").end_time === "19:00:00" && publishedById.get("wellen-park-spooktacular-2026").is_free === null, "Wellen follows the organizer's 7pm close without inventing free admission");
ok(fallEventRail(publishedById.get("freedom-factory-halloween-destruction-2026")) === "festivals", "loud Halloween demolition racing remains a festival rather than a gentle family Halloween recommendation");
const oldGulfSeed = new URL("./seed-gulf-coast-fall-2026.mjs", import.meta.url).pathname;
const legacyDry = spawnSync(process.execPath, [oldGulfSeed, "--dry"], { encoding: "utf8" });
ok(legacyDry.status === 0 && /INSERT gallaghers-pumpkins-2026/.test(legacyDry.stdout)
  && ![...publicationIds].some((id) => new RegExp(`(?:INSERT|PATCH)\\s+${id}(?:\\s|:)`).test(legacyDry.stdout)), "the executable older Gulf seed retains unrelated rows and cannot replay any superseded Sarasota record");
const staleOnly = spawnSync(process.execPath, [oldGulfSeed, "--dry", "--only=utc-night-market-tailgate-2026-09-17"], { encoding: "utf8" });
ok(staleOnly.status !== 0 && /Superseded/.test(staleOnly.stderr), "an explicit stale UTC seed request fails before any database write");
const sarasotaAudit = JSON.parse(readFileSync(new URL("./fixtures/fall-sarasota-audit-2026-09-08.json", import.meta.url), "utf8"));
ok(FALL_INTENT_RAIL_DEFS.length === 11, "the collection has exactly eleven rails");
ok(FALL_INTENT_RAIL_DEFS.map((rail) => rail.id).join("|") === expected.join("|"), "the eleven approved base intents are present in order");
ok(new Set(FALL_INTENT_RAIL_DEFS.map((rail) => rail.title)).size === 11, "every rail title is unique");
ok(Object.keys(FALL_RAIL_RADIUS_MI).sort().join("|") === expected.slice().sort().join("|"), "every intent has an explicit radius law");
ok(FALL_NEAR_MI === 27, "the nearby ring ends at 27 miles");
ok(FALL_MIN_RESULTS === 8, "eight remains the target depth, never a reason to violate the radius");
ok(["food", "family", "date-night"].every((id) => FALL_RAIL_RADIUS_MI[id] === 27), "food, family and spooky date night stay local at 27 miles");
ok(["haunts", "oktoberfest", "festivals", "photos"].every((id) => FALL_RAIL_RADIUS_MI[id] === 45) && FALL_RAIL_RADIUS_MI.farms === 60, "seasonal destinations widen only to 45 miles; farms reach 60 (2026-10-29, far band sorts last)");
ok(FALL_RAIL_RADIUS_MI["theme-parks"] === 150 && FALL_RAIL_RADIUS_MI["day-trips"] === 60, "the owner-approved 150-mile exception applies only to Halloween theme parks; day trips stay at 60 miles");

ok(fallPhase("2026-09-01") === "early", "September opens in the early fall phase");
ok(fallPhase("2026-09-30") === "opening", "late September promotes farms and Oktoberfest");
ok(fallPhase("2026-10-15") === "halloween", "mid-October promotes fright and date-night intent");
ok(fallPhase("2026-10-28") === "lastMinute", "Halloween week promotes family and tonight-ready choices");
ok(fallPhase("2026-11-10") === "november", "November promotes festivals and day trips");
for (const date of ["2026-09-01", "2026-09-30", "2026-10-15", "2026-10-28", "2026-11-10"]) {
  const order = fallRailOrder(date);
  ok(order.length === 11 && new Set(order).size === 11, `${date} returns all eleven intents exactly once`);
}
ok(fallRailOrder("2026-09-01")[0] === "food", "early fall leads with seasonal food");
ok(fallRailOrder("2026-09-30")[0] === "farms", "patch season leads with farms");
ok(fallRailOrder("2026-10-15")[0] === "haunts", "mid-October leads with haunts");
ok(fallRailOrder("2026-10-28")[0] === "family", "Halloween week leads with practical family intent");
ok(fallRailOrder("2026-11-10")[0] === "thanksgiving" && fallRailOrder("2026-11-10")[1] === "festivals", "November before Thanksgiving leads with Thanksgiving, then outdoor festivals");
ok(fallRailOrder("2026-11-29")[0] === "thanksgiving" && fallRailOrder("2026-11-30")[0] === "festivals" && fallRailOrder("2026-11-30").at(-1) === "thanksgiving", "after Thanksgiving Sunday the Thanksgiving rail drops to the end and festivals lead again");
ok(fallRailOrder("2026-10-15")[0] === "haunts" && fallRailOrder("2026-10-15").at(-1) === "thanksgiving", "before November Thanksgiving waits at the end");
ok(thanksgivingDay("2026-01-01") === "2026-11-26" && thanksgivingDay("2027-06-01") === "2027-11-25" && thanksgivingDay("2025-11-01") === "2025-11-27", "Thanksgiving is the fourth Thursday of November");
ok(fallEventRail(event({ event_name: "Turkey Trot 5K", tags: ["thanksgiving", "running"] })) === "thanksgiving" && fallEventRail(event({ event_name: "Thanksgiving Dinner at Toro Toro", tags: ["fall", "date-night"] })) === "thanksgiving", "a Thanksgiving-tagged or Thanksgiving-named row is a Thanksgiving card first");

ok(fallEventRail(event({ event_name: "Hunsader Pumpkin Festival", tags: ["fall", "pumpkins", "farm"], audience: ["families"] })) === "farms", "a real pumpkin farm enters the farm rail");
ok(fallEventRail(event({ event_name: "Raprager October Haunted Nights", subcategory: "haunted-maze", tags: ["fall", "halloween", "scary", "haunt", "haunted-maze", "haunted-hayride", "farm"], audience: ["adults", "teens", "families"] })) === "haunts", "a scary farm haunt is a haunt, not swallowed by the generic farm rule");
ok(fallEventRail(event({ event_name: "Generic Fall Concert", category: "music", subcategory: "concert", tags: ["fall"] })) == null, "fall alone cannot seasonalize an ordinary concert");
ok(fallEventRail(event({ event_name: "Halloween Horror Nights", category: "halloween", subcategory: "haunted-house", tags: ["halloween", "theme-park", "scary"] })) === "theme-parks", "HHN is a theme-park decision, not duplicated as a local haunt");
ok(fallEventRail(event({ event_name: "Halloween Hangar Bar", subcategory: "themed-bar", tags: ["fall", "halloween", "theme-park", "nightlife"], audience: ["adults"] })) === "date-night", "a theme-park district tag cannot turn an adults-only Halloween bar into a park event");
ok(fallEventRail(event({ event_name: "Ordinary Hotel Bar", subcategory: "bar", tags: ["fall"], audience: ["adults"] })) == null, "adult audience plus a bar is not enough without a themed seasonal offering");
ok(fallEventRail(event({ event_name: "EPCOT Food & Wine", category: "festival", subcategory: "food-festival", tags: ["fall", "theme-park", "food"] })) === "festivals", "a theme-park fall festival without Halloween programming stays out of Halloween Theme Parks");
ok(fallEventRail(event({ event_name: "Scream-A-Geddon Horror Park", category: "halloween", subcategory: "haunted-house", tags: ["fall", "halloween", "scary"] })) === "haunts", "a non-park scare attraction enters haunts");
ok(fallEventRail(event({ event_name: "Boo at the Bay", tags: ["halloween", "trick-or-treat"], audience: ["families", "kids"] })) === "family", "safe trick-or-treat programming enters family");
ok(fallEventRail(event({ event_name: "Scary Family Fixture", tags: ["halloween", "scary"], audience: ["families"] })) === "haunts", "a scary signal vetoes family placement");
ok(fallEventRail(event({ event_name: "Lake Nona Oktoberfest", category: "food", subcategory: "Oktoberfest / beer festival", tags: ["festival", "food", "family"] })) === "oktoberfest", "an explicit Oktoberfest still reaches its rail when provider tags omit fall");
ok(fallEventRail(event({ event_name: "Jock Lindsey Halloween Hangar Bar", subcategory: "themed-bar", tags: ["halloween", "nightlife", "date-night"], audience: ["adults", "couples"] })) === "date-night", "a verified couples themed bar enters spooky date night");
ok(fallEventRail(event({ event_name: "Generic Cocktail Bar", category: "nightlife", tags: [], audience: ["couples"] })) == null, "a normal cocktail bar is not seasonal");
ok(fallEventRail(event({ event_name: "Pensacola Fall Food Truck Fest", category: "food", subcategory: "food-truck-festival", tags: ["festival", "food", "family"] })) === "festivals", "a named Fall festival still reaches outdoor festivals when provider tags omit fall");
ok(fallEventRail(event({ event_name: "Crystal Classic", category: "arts", subcategory: "festival", tags: ["fall", "art"], audience: ["photographers"] })) === "photos", "explicit photographer fit promotes a visual event to photo spots");
ok(fallEventRail(event({ event_name: "North Florida Scenic Drive", tags: ["fall", "scenic", "road-trip"] })) === "day-trips", "a seasonal scenic drive enters day trips");
ok(fallEventRail(event({ event_name: "Audience Missing", tags: ["halloween"], audience: [] })) == null, "missing audience does not guess family or couples");

const duplicateSeries = [
  event({ id: "farm-a", event_id: "farm-a", event_series_id: "farm-series", event_name: "Farm Weekend One", title: "Farm Weekend One", tags: ["fall", "farm", "pumpkins"], editorial_score: 9 }),
  event({ id: "farm-b", event_id: "farm-b", event_series_id: "farm-series", event_name: "Farm Weekend Two", title: "Farm Weekend Two", tags: ["fall", "farm", "pumpkins"], editorial_score: 7 }),
];
const composed = composeFallIntentRails(duplicateSeries, [
  { kind: "place", id: "food-near", name: "Near Fall Cafe", lat: 27.96, lng: -82.46, fallRail: "food", wfScore: 9.4 },
  { kind: "place", id: "food-far", name: "Far Fall Cafe", lat: 25.76, lng: -80.19, fallRail: "food", wfScore: 9.9 },
], { lat: 27.95, lng: -82.46, today: "2026-09-01", now });
ok(composed.rails.length === 11, "composition always returns all eleven rails, including honest empties");
ok(composed.rails.find((rail) => rail.id === "farms").cards.length === 1, "one event series appears once");
ok(composed.rails.find((rail) => rail.id === "food").cards.map((card) => card.id).join("|") === "food-near", "a thin local food rail stays local instead of padding with statewide inventory");
ok(composed.rails.find((rail) => rail.id === "food").fallbackUsed === false, "there is no statewide fallback tier");
ok(composed.rails.flatMap((rail) => rail.cards).length === new Set(composed.rails.flatMap((rail) => rail.cards.map((card) => card.id))).size, "no card appears in more than one rail");

const distanceLaw = composeFallIntentRails([], [
  { kind: "place", id: "farm-wide", name: "Wide Ring Farm", lat: 29.00, lng: -82.46, fallRail: "farms", wfScore: 9.9 },
  { kind: "place", id: "farm-near", name: "Nearby Farm", lat: 28.20, lng: -82.46, fallRail: "farms", wfScore: 7.0 },
  { kind: "place", id: "farm-unknown", name: "Unknown Farm", fallRail: "farms", wfScore: 10 },
], { lat: 27.95, lng: -82.46, today: "2026-09-01", now });
const farmCards = distanceLaw.rails.find((rail) => rail.id === "farms").cards;
ok(farmCards.map((card) => card.id).join("|") === "farm-near", "a farm beyond its 60-mile rail radius (2026-10-29 widened from 45) is rejected");
ok(!farmCards.some((card) => card.id === "farm-unknown"), "unknown distance is rejected rather than guessed nearby");

const hauntRadiusLaw = composeFallIntentRails([
  event({ id: "haunt-near", event_id: "haunt-near", event_name: "Nearby Haunted House", title: "Nearby Haunted House", lat: 27.95, lng: -82.00, start_date: "2026-10-01", end_date: "2026-10-31", tags: ["fall", "halloween", "scary", "haunted-house"] }),
  event({ id: "haunt-far", event_id: "haunt-far", event_name: "Too Far Haunted House", title: "Too Far Haunted House", lat: 27.95, lng: -81.70, start_date: "2026-10-01", end_date: "2026-10-31", tags: ["fall", "halloween", "scary", "haunted-house"] }),
], [], { lat: 27.95, lng: -82.46, today: "2026-10-01", now });
const hauntRadiusCards = hauntRadiusLaw.rails.find((rail) => rail.id === "haunts").cards;
ok(hauntRadiusCards.some((card) => card.id === "haunt-near") && !hauntRadiusCards.some((card) => card.id === "haunt-far"),
  "haunts stay local: an in-radius scare is admitted and an over-45-mile scare is rejected");

// Reproduce the owner's Bradenton screenshot: Orlando was cut off at 60 mi.
// Real park coordinates also cover Sarasota; boundary controls protect the
// hard cap and prove the exception does not leak into another seasonal rail.
const park = (id, title, lat, lng) => event({ id, event_id: id, event_name: title, title, lat, lng, tags: ["fall", "halloween", "theme-park"] });
const orlandoParks = [
  park("park-universal", "Halloween Horror Nights", 28.4749, -81.4664),
  park("park-magic-kingdom", "Mickey's Not-So-Scary Halloween Party", 28.4177, -81.5812),
  park("park-seaworld", "SeaWorld Spooktacular", 28.4110418, -81.4612275),
];
for (const origin of [{ city: "Bradenton", lat: 27.4989, lng: -82.5748 }, { city: "Sarasota", lat: 27.3364, lng: -82.5307 }]) {
  const answer = composeFallIntentRails(orlandoParks, [], { ...origin, today: "2026-09-10", now });
  const cards = answer.rails.find((rail) => rail.id === "theme-parks").cards;
  ok(cards.length === 3 && cards.every((card) => card.distMi > 60 && card.distMi <= 150), `${origin.city} can see three distinct verified Orlando Halloween park trips beyond the old 60-mile cap`);
}
const capOrigin = { lat: 27.4989, lng: -82.5748, today: "2026-09-10", now };
const capPlaces = [
  { id: "park-inside", name: "Inside Halloween Park", lat: 29.66, lng: -82.5748, fallRail: "theme-parks" },
  { id: "park-outside", name: "Outside Halloween Park", lat: 29.69, lng: -82.5748, fallRail: "theme-parks" },
  // Thanksgiving is statewide by design (owner: "the best thanksgiving experiences in Florida"), asserted below.
  ...expected.filter((id) => id !== "theme-parks" && id !== "thanksgiving").map((id) => ({ id: `${id}-orlando`, name: `${id} Orlando`, lat: 28.4749, lng: -81.4664, fallRail: id })),
];
const capAnswer = composeFallIntentRails([], capPlaces, capOrigin);
ok(capAnswer.rails.flatMap((rail) => rail.cards.map((card) => card.id)).join("|") === "park-inside", "a park just inside 150 miles qualifies; a park beyond 150 miles and every other distant seasonal intent remain excluded");
{
  const tg = composeFallIntentRails([], [
    { id: "tg-orlando", name: "Orlando Thanksgiving", lat: 28.4749, lng: -81.4664, fallRail: "thanksgiving" },
    { id: "tg-keys", name: "Key West Thanksgiving", lat: 24.5551, lng: -81.78, fallRail: "thanksgiving" },
    { id: "tg-newyork", name: "New York Thanksgiving", lat: 40.7128, lng: -74.006, fallRail: "thanksgiving" },
  ], capOrigin).rails.find((rail) => rail.id === "thanksgiving").cards.map((card) => card.id);
  ok(tg.join("|") === "tg-orlando|tg-keys", "the Thanksgiving rail is statewide and nearest first, and still stops at the 650 mile line: " + tg.join("|"));
}

ok(Object.keys(FALL_PLACE_IDS).sort().join("|") === Object.keys(FALL_PLACE_RAIL).sort().join("|"), "every vetted fall place has exactly one primary intent assignment");
ok(Object.values(FALL_PLACE_RAIL).every((rail) => expected.includes(rail)), "every fall place assignment targets an approved rail");
const solId = "ChIJ9ZpMS-7jwogRWChZqTQG66g";
const fallPlaceIds = Object.keys(FALL_PLACE_IDS);
ok(fallPlaceIds.includes(solId) && FALL_PLACE_RAIL[solId] === "food",
  "Sōl St Pete's documented pumpkin curry appears once, under Fall Drinks & Seasonal Bites");
// v8.86 (2026-09-23, WS4 second-pass re-verification): Sōl's `verified` date
// advanced from 2026-09-10 to 2026-09-23 — a real re-check, not a typo — see
// lib/fallPool.js's FALL_OFFERING_SOURCES entry and this file's own header
// comment for what changed. The invariant this assertion protects (the
// SOURCE URL and the named dish) is unchanged; only the expected re-check
// date needed to follow the data forward.
ok(FALL_OFFERING_SOURCES[solId]?.source === "https://solstpete.com/st-petersburg-warehouse-arts-district-sol-st-pete-bistro-food-menu"
  && FALL_OFFERING_SOURCES[solId]?.verified === "2026-09-23"
  && /Golden Pumpkin Curry Di Mare/.test(FALL_OFFERING_SOURCES[solId]?.offering || ""),
  "Sōl's fall eligibility is pinned to its official current menu and named dish");
ok(fallCardClass(solId, "2026-09-10") === " wf-fall-card", "Sōl wears the fall card during the annual fall window");
// v8.86 (2026-09-23, WS4 second-pass re-verification): ATRIA and Buddy Brew
// were re-checked live against their Toast ordering platforms this pass and
// their `verified` dates advanced to 2026-09-23; Joy Coffee was NOT
// re-checked this pass and keeps its 2026-09-10 date. Per-id expected dates
// (not one shared literal) so the assertion follows each venue's own real
// re-check history rather than forcing all three to share one.
// v8.88 (2026-09-23, independent PR #1495 audit fix round, same day): ATRIA
// Cafe REMOVED from the pool entirely — a re-fetch of its live Toast menu
// (the "2026-09-23 manual WebFetch" verification behind the date above was
// never actually recorded) found a complete overhaul to a sourdough-pizza
// program with zero fall vocabulary (lib/fallPool.js's v8.88 comment,
// docs/audits/fall-discovery/2026-09-23.md). Joy Coffee's own re-fetch this
// same round found its menu's "Unavailable" markers are Alpine.js template
// boilerplate present on every catalog item (not per-item stock), each
// pumpkin item priced and wired for order — kept, `verified` now advances to
// 2026-09-23 too. Down to two exact local venues.
const localMenus = [
  { id: "ChIJ1U_vFp0Xw4gRGKl6mJGJ9UI", name: "Joy Coffee", lat: 27.4597729, lng: -82.5757174, verifiedOn: "2026-09-23" },
  { id: "ChIJY5LPSxJAw4gRMhj-bOy9MKU", name: "Buddy Brew Coffee", lat: 27.3364, lng: -82.544416, verifiedOn: "2026-09-23" },
];
ok(localMenus.every(({ id, verifiedOn }) => FALL_PLACE_IDS[id] && FALL_PLACE_RAIL[id] === "food"
  && FALL_OFFERING_SOURCES[id]?.verified === verifiedOn
  && /pumpkin/i.test(FALL_OFFERING_SOURCES[id]?.offering || "")
  && fallCardClass(id, "2026-09-10") === " wf-fall-card"), "two exact local venues have named pumpkin menu proof, one food assignment and seasonal styling");
for (const origin of [{ lat: 27.4989, lng: -82.5748 }, { lat: 27.3364, lng: -82.5307 }]) {
  const answer = composeFallIntentRails([], localMenus.map((p) => ({ ...p, fallRail: FALL_PLACE_RAIL[p.id] })), { ...origin, today: "2026-09-10", now });
  ok(answer.rails.find((rail) => rail.id === "food").cards.length === 2, "both verified menu additions qualify from the Gulf Coast without widening food beyond 27 miles");
}
ok(!FALL_PLACE_IDS["ChIJHRtA_2MXw4gR8krgF386Zso"], "First Watch Bradenton is excluded because the official fall menu announcement excludes the Tampa Bay area");
ok(FALL_PHOTO_PLACE_IDS.length >= 6, "the photo rail has a useful researched Gulf Coast starting set");
ok(Object.values(FALL_PHOTO_SPOTS).every((spot) => spot.shotLocation && spot.visualProof && spot.fallReason && spot.bestTime && spot.accessNote && /^https:\/\//.test(spot.sourceUrl)), "every photo spot carries the exact shot, visible asset, fall reason, timing, access and proof source");

// The owner's statewide photo shortlist is an additional exact-identity
// intent. It must not widen the farm, park or old scenic-place shelves.
const photoToday = "2026-10-21";
const currentLocalFarmEvent = (event_id) => !FALL_FEATURED_FESTIVAL_IDS.has(event_id)
  && (!FALL_DISCOVERY_RAIL[event_id] || FALL_DISCOVERY_RAIL[event_id] === "farms")
  && fallPhotoEvidence({ event_id }, photoToday);
const selectedFarm = FALL_PHOTO_DESTINATIONS_2026.find((row) => /farm|pumpkin/i.test(row.name)
  && row.eventIds?.some(currentLocalFarmEvent));
const selectedPark = FALL_PHOTO_DESTINATIONS_2026.find((row) => /park|preserve|garden/i.test(row.name)
  && row.placeIds?.some((place_id) => fallPhotoEvidence({ place_id }, photoToday)));
ok(!!selectedFarm && !!selectedPark, "the statewide shortlist has a current exact farm event and scenic park identity");
if (selectedFarm && selectedPark) {
  const eventId = selectedFarm.eventIds.find(currentLocalFarmEvent);
  const parkId = selectedPark.placeIds.find((place_id) => fallPhotoEvidence({ place_id }, photoToday));
  const farmPlaceId = selectedFarm.placeIds?.[0] || "exact-farm-venue-fixture";
  const farm = event({ id: eventId, event_id: eventId, place_id: farmPlaceId,
    event_name: selectedFarm.name, title: selectedFarm.name, distMi: 300,
    tags: ["fall", "farm", "pumpkins"], start_date: "2026-10-01", end_date: "2026-11-30",
    occurrence_dates: ["2026-10-23", "2026-10-24"], wfScore: 82,
    hero_image: "https://example.com/exact-farm-owned.jpg" });
  const scenicPark = { kind: "place", id: parkId, place_id: parkId, name: selectedPark.name,
    fallRail: "day-trips", distMi: 300, wfScore: 91, image: "https://example.com/exact-park-owned.jpg" };
  const sourceBefore = JSON.stringify([farm, scenicPark]);
  const photoContext = { lat: 27.95, lng: -82.46, today: photoToday, now: new Date(`${photoToday}T16:00:00Z`) };
  const farAnswer = composeFallIntentRails([farm], [scenicPark], photoContext);
  const photoCards = farAnswer.rails.find((rail) => rail.id === "photos").cards;
  ok(photoCards.some((card) => card.id === eventId) && photoCards.some((card) => card.id === parkId),
    "an exact selected farm and park both enter Photos from 300 miles away");
  ok(!farAnswer.rails.find((rail) => rail.id === fallEventRail(farm)).cards.some((card) => card.id === eventId)
    && !farAnswer.rails.find((rail) => rail.id === "day-trips").cards.some((card) => card.id === parkId),
    "statewide photo admission does not widen either original shelf");
  const nearAnswer = composeFallIntentRails([{ ...farm, distMi: 5 }], [{ ...scenicPark, distMi: 5 }], photoContext);
  ok(nearAnswer.rails.find((rail) => rail.id === fallEventRail(farm)).cards.some((card) => card.id === eventId)
    && nearAnswer.rails.find((rail) => rail.id === "day-trips").cards.some((card) => card.id === parkId),
    "selected photo destinations retain their original shelf where its radius permits");
  const photoFarm = photoCards.find((card) => card.id === eventId);
  ok(photoFarm?.wfScore === farm.wfScore && photoFarm?.editorial_score === farm.editorial_score
    && photoFarm?.hero_image === farm.hero_image && photoFarm?.occurrence_dates === farm.occurrence_dates,
    "photo projection preserves ratings, owned image, identity and exact event calendar");
  ok(photoFarm?.take === selectedFarm.visualProof && photoFarm?.shotLocation === selectedFarm.shotLocation,
    "only the photo projection receives the exact camera position and visible-subject evidence");
  const primaryFarm = nearAnswer.rails.find((rail) => rail.id === fallEventRail(farm)).cards.find((card) => card.id === eventId);
  ok(primaryFarm?.shotLocation === farm.shotLocation && primaryFarm?.card_hook === farm.card_hook
    && JSON.stringify([farm, scenicPark]) === sourceBefore, "projection leaves primary cards and source rows untouched");
  const sameVenue = composeFallIntentRails([farm], [{ ...scenicPark, id: farmPlaceId, place_id: farmPlaceId,
    name: `${selectedFarm.name} venue`, fallRail: "photos", distMi: 5,
    seasonalStart: "2026-10-01", seasonalThrough: "2026-11-30" }], photoContext)
    .rails.find((rail) => rail.id === "photos").cards;
  ok(sameVenue.length === 1 && sameVenue[0].kind === "event" && sameVenue[0].id === eventId
    && sameVenue[0].occurrence_dates === farm.occurrence_dates, "a dated event wins over its generic venue once in Photos and retains its calendar");
  const exhausted = composeFallIntentRails([{ ...farm, occurrence_dates: ["2026-10-20"] },
    { ...farm, id: "expired-envelope", event_id: eventId, end_date: "2026-10-20" }], [], photoContext);
  ok(exhausted.rails.find((rail) => rail.id === "photos").cards.length === 0,
    "expired exact occurrences and expired date envelopes cannot enter the statewide photo shelf");
  const afterPhotoSeason = new Date(`${selectedPark.endsOn || selectedPark.reviewThrough || "2026-11-26"}T12:00:00Z`);
  afterPhotoSeason.setUTCDate(afterPhotoSeason.getUTCDate() + 1);
  const endedPhotoAnswer = composeFallIntentRails([], [scenicPark], {
    ...photoContext, today: afterPhotoSeason.toISOString().slice(0, 10), now: afterPhotoSeason,
  });
  ok(endedPhotoAnswer.rails.find((rail) => rail.id === "photos").cards.length === 0,
    "a permanent park stops its statewide photo projection when the verified seasonal evidence expires");
  const genericFar = composeFallIntentRails([event({ id: "generic-far-farm", event_id: "generic-far-farm",
    event_name: "Unselected Pumpkin Farm", tags: ["fall", "farm", "pumpkins"], distMi: 300 })],
  [{ id: "generic-far-park", name: "Unselected Scenic Park", fallRail: "photos", distMi: 300 }], photoContext);
  ok(genericFar.rails.every((rail) => rail.cards.length === 0), "unlisted distant farms and generic scenic parks gain no statewide photo permission");
}

const discoveryIds = FALL_DISCOVERIES_2026.map((row) => row.event_id);
ok(FALL_DISCOVERIES_2026.length === 33 && new Set(discoveryIds).size === 33, "all 33 Fall in Florida discoveries exist exactly once");
ok(discoveryIds.every((id) => id in FALL_DISCOVERY_RAIL), "every new discovery has one explicit primary intent");
// 2026-09-03: the registry also pins the Sarasota-side rows seeded by
// scripts/seed-fall-sarasota-2026.mjs or the reviewed Gulf Coast package —
// every pinned id belongs to canonical source data and every pin targets an
// approved rail.
// 2026-09-07: and the Instagram-batch rows seeded by
// scripts/seed-fall-instagram-finds-sep06.mjs. Reading the seed FILES rather
// than the database is the point of this assertion — a pin whose row exists
// only in somebody's Supabase session is a rail entry nobody can review, and a
// pin left behind after its row is deleted is a rail entry pointing at nothing.
const seedSources = ["seed-fall-sarasota-2026.mjs", "seed-fall-instagram-finds-sep06.mjs"]
  .map((name) => readFileSync(new URL("../scripts/" + name, import.meta.url), "utf8"));
// JSON seed files reviewed in git are canonical source for a pin too (each has its own
// seed script and lock test). Only some of their rows are pinned, so they are kept
// out of seededIds, whose rows must ALL be pinned.
const seededJsonIds = ["fall-2026-gap-fill-2026-10-06.json"]
  .flatMap((name) => JSON.parse(readFileSync(new URL("../data/" + name, import.meta.url), "utf8")).map((row) => row.event_id));
const seededJsonIdSet = new Set(seededJsonIds);
// 2026-10-08 Tampa pass: the checked-in Tampa registry, plus the reviewed
// local-calendar batch whose published Halloween rows (Eli Brown at The Ritz,
// Rock the Bay on Yacht StarShip) are pinned by event_id.
const tampaPassIds = new Set([
  ...FALL_TAMPA_PICKS_2026_10_08.map((row) => row.event_id),
  ...FALL_LIVE_AREA_2026_10_19.map((row) => row.event_id),
  ...JSON.parse(readFileSync(new URL("../scripts/local-calendars/verified/batch-039.json", import.meta.url), "utf8")).publish.map((row) => row.event_id),
]);
const seededIds = new Set(seedSources.flatMap((src) => [...src.matchAll(/event_id: "([a-z0-9-]+-2026)"/g)].map((m) => m[1])));
const gulfCoastIds = new Set(GULF_COAST_FALL_2026_ROWS.map((row) => row.event_id));
const gulfById = new Map(GULF_COAST_FALL_2026_ROWS.map((row) => [row.event_id, row]));
const auditSelected = Array.isArray(sarasotaAudit.selected) ? sarasotaAudit.selected : [];
const auditDisposition = sarasotaAudit.source_dispositions || {};
const auditSelectedIds = auditSelected.map((row) => row.id);
const dispositionGroups = [
  auditDisposition.selected || [],
  (auditDisposition.canonical_alias_to_selected || []).map((row) => row.source_id),
  (auditDisposition.already_represented || []).map((row) => row.source_id),
  auditDisposition.verified_pending_identity || [],
  auditDisposition.verified_taxonomy_mismatch || [],
  auditDisposition.out_of_scope || [],
  auditDisposition.hold || [],
  auditDisposition.reject || [],
  auditDisposition.place_menu || [],
];
const dispositionIds = dispositionGroups.flat();
const nonPublishDispositionIds = [
  ...(auditDisposition.verified_pending_identity || []),
  ...(auditDisposition.verified_taxonomy_mismatch || []),
  ...(auditDisposition.out_of_scope || []),
  ...(auditDisposition.hold || []),
  ...(auditDisposition.reject || []),
  ...(auditDisposition.place_menu || []),
];
ok(auditSelected.length === 8 && new Set(auditSelectedIds).size === auditSelectedIds.length, "the Sarasota audit has exactly eight unique publish selections");
ok(Array.isArray(sarasotaAudit.master_ids) && sarasotaAudit.master_ids.length === 75 && new Set(sarasotaAudit.master_ids).size === 75, "the fixture carries all 75 distinct master source IDs exactly once");
ok(dispositionIds.length === 75 && new Set(dispositionIds).size === 75, "every master source ID has exactly one disposition with no overlap");
ok(dispositionIds.every((id) => sarasotaAudit.master_ids.includes(id)) && sarasotaAudit.master_ids.every((id) => dispositionIds.includes(id)), "the source-disposition union reconciles exactly to the 75-ID master list");
ok(auditSelectedIds.every((id) => !nonPublishDispositionIds.includes(id)), "no held, rejected, pending, out-of-scope, or place-menu candidate is selected for publication");
ok((auditDisposition.already_represented || []).every((row) => (row.canonical_event_id || row.canonical_slug) || (row.canonical_provider && row.provider_event_id && /^https:\/\/www\.gowayfind\.com\//.test(row.live_url))), "every already-represented source records either a canonical event identity or a provider-backed live Wayfind route");
ok(auditSelected.every((audit) => {
  const row = gulfById.get(audit.id);
  return row
    && FALL_DISCOVERY_RAIL[audit.id] === (publication.selected.find((row) => row.event_id === audit.id)?.primary_rail || audit.rail)
    && FALL_EVENT_VENUE_PLACE_IDS[audit.id] === audit.place_id
    && row.place_id === audit.place_id
    && audit.source_urls.some((url) => [row.source_url, row.official_event_url, row.official_ticket_url].includes(url));
}), "every selected Sarasota event has one audited rail, its owned venue identity, and a checked source URL");
ok(nonPublishDispositionIds.every((id) => !gulfById.has(id)), "held, rejected, pending, out-of-scope, and place-menu audit candidates are absent from the publish registry");
const ghostbusters = gulfById.get("ghostbusters-in-concert-van-wezel-2026");
ok(ghostbusters && FALL_DISCOVERY_RAIL[ghostbusters.event_id] === "date-night" && !ghostbusters.audience.includes("families") && !ghostbusters.audience.includes("kids"), "Ghostbusters stays a date-night concert, never a family Halloween card");
ok(!gulfById.has("3-daughters-fall-bouquet-workshop-2026-09-09") && !("3-daughters-fall-bouquet-workshop-2026-09-09" in FALL_DISCOVERY_RAIL), "3 Daughters' non-spooky floral workshop stays out of every Fall intent rail");
const sarasotaSelected = composeFallIntentRails(
  GULF_COAST_FALL_2026_ROWS.filter((row) => auditSelectedIds.includes(row.event_id)),
  [],
  { lat: 27.3364, lng: -82.5307, today: "2026-09-08", now: new Date("2026-09-08T12:00:00Z") },
);
const sarasotaSelectedByRail = Object.fromEntries(sarasotaSelected.rails.map((rail) => [rail.id, rail.cards.map((card) => card.event_id || card.id).sort()]));
ok(sarasotaSelectedByRail["date-night"].join("|") === "ghostbusters-in-concert-van-wezel-2026", "Sarasota composition places only the spooky Ghostbusters concert in date night");
ok(sarasotaSelectedByRail.family.join("|") === "trick-or-treat-on-the-lake-benderson-2026|venice-night-market-halloween-2026", "Sarasota composition places Benderson trick-or-treat and the verified Venice Halloween market in family");
ok(sarasotaSelectedByRail.festivals.join("|") === [
  "night-of-wonder-ringling-2026",
  "sun-fiesta-venice-2026",
  "uf-ifas-edfest-plant-sale-2026",
  "utc-night-market-tailgate-2026-09-17",
  "wellen-park-wine-festival-2026",
].sort().join("|"), "Sarasota composition returns the exact five remaining audited outdoor-night and festival cards");
ok(sarasotaSelected.rails.flatMap((rail) => rail.cards).map((card) => card.event_id || card.id).sort().join("|") === auditSelectedIds.slice().sort().join("|"), "Sarasota composition renders every selected audit card exactly once");
ok(Object.keys(FALL_DISCOVERY_RAIL).every((id) => FALL_FEATURED_FESTIVAL_IDS.has(id) || discoveryIds.includes(id) || seededIds.has(id) || seededJsonIdSet.has(id) || gulfCoastIds.has(id) || publicationIds.has(id) || gapFill20261007Ids.has(id) || foodGap20261008Ids.has(id) || tampaPassIds.has(id)), "every explicit rail pin names canonical discovery source data");
ok([...gulfCoastIds].every((id) => id in FALL_DISCOVERY_RAIL), "every reviewed Gulf Coast event has one explicit primary intent");
ok([...seededIds].filter((id) => !(id in FALL_DISCOVERY_RAIL)).length === 0 && seededIds.size >= 22, `every seeded row (${seededIds.size}) is pinned to one shelf`);
ok(Object.values(FALL_DISCOVERY_RAIL).every((rail) => expected.includes(rail)), "every explicit pin targets an approved rail");
ok(FALL_DISCOVERIES_2026.every((row) => fallEventRail(row) === FALL_DISCOVERY_RAIL[row.event_id]), "every new discovery resolves to its approved rail");
ok(FALL_DISCOVERIES_2026.every((row) => Number.isFinite(row.lat) && Number.isFinite(row.lng)), "every new discovery has verified coordinates for distance gating");
ok(FALL_DISCOVERIES_2026.every((row) => /^https:\/\//.test(row.source_url) && /^https:\/\//.test(row.official_event_url)), "every new discovery has evidence and a working destination URL");
ok(FALL_DISCOVERIES_2026.every((row) => row.fun_fact && row.fun_fact.length <= 130), "every new discovery carries one concise factual fun fact");
ok(FALL_DISCOVERIES_2026.every((row) => {
  // Approved seasonal copy (2026-10-20) for Dead Coconut Club is 142 characters.
  // Every other discovery stays on the original concise caps.
  const longCopy = row.event_id === "dead-coconut-club-harvest-citywalk-2026";
  return row.card_hook.length <= (longCopy ? 142 : 70) && row.editorial_summary.length <= (longCopy ? 142 : 130);
}), "every new card keeps its hook and value concise");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "farms").length === 8, "the eight farm festivals live in Pumpkin Patches and Fall Farms");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "food").length === 4, "Rosallie, Perfect Press, Haraz House and Palace Fall Harvest live in seasonal food");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "date-night").length === 8, "Mangoni, Nueva, You Do the Dishes, Dead Coconut Club, both All Fired Up studios, Sirens of Helena and Faena live in spooky date night");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "haunts").length === 3, "Horrorland, House of Horror and Nightmare Village live in haunts");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "family").length === 6, "six Miami-side family Halloween programs live in Halloween With the Kids");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "oktoberfest").length === 2, "Oktoberfest Miami and Weekend at BerryHaus live in Oktoberfest");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "festivals").length === 1, "Deerfield Beach Fall Festival lives in outdoor festivals");
ok(FALL_DISCOVERIES_2026.filter((row) => FALL_DISCOVERY_RAIL[row.event_id] === "theme-parks").length === 1, "Zoo Miami Monster Masquerade lives in Halloween Theme Parks");
ok(FALL_DISCOVERIES_2026.filter((row) => row.verification_confidence === "high").length === 21, "eight original first-party rows plus thirteen Miami official-organizer programs carry high confidence (Faena dropped to medium 2026-09-07: its only official page is the 2025 edition)");
// Lane D hold (2026-09-07) — a row whose only source is a PRIOR year's page
// must not be shown as a confirmed 2026 event. `unannounced` sits outside
// DISPLAYABLE_STATUS, so the rail's isTrusted gate hides it. Both halves are
// asserted: the registry state AND the gate's verdict on that exact row.
{
  const faena = FALL_DISCOVERIES_2026.find((row) => row.event_id === "halloween-at-faena-miami-beach-2026");
  ok(faena && faena.event_status === "unannounced", "Halloween at Faena is held as unannounced until a dated 2026 page exists (official page reads 'Friday, October 31', which is 2025)");
  ok(faena && !DISPLAYABLE_STATUS.has(faena.event_status), "…and that status is outside DISPLAYABLE_STATUS, so no rail can show it as a 2026 date");
  const scheduledTwin = { ...faena, event_status: "scheduled" };
  ok(DISPLAYABLE_STATUS.has(scheduledTwin.event_status), "CONTROL: the same row flipped back to scheduled would be displayable again — the hold is the status, nothing else");
}
ok(FALL_SEASONAL_PLACE_IDS.size === 10, "the ten permanent-business discoveries are explicitly modeled as seasonal places");
ok(FALL_DISCOVERIES_2026.filter((row) => !FALL_SEASONAL_PLACE_IDS.has(row.event_id)).length === 23, "dated farm and Miami programs remain events; Palace stays an event because it is press-verified with no owned place_id");
const miamiPackIds = [
  "the-berry-farm-harvest-festival-2026", "bedners-fall-festival-2026",
  "the-horrorland-jungle-island-2026", "house-of-horror-carnival-2026",
  "nightmare-village-xtreme-action-park-2026", "oktoberfest-miami-german-american-social-club-2026",
  "weekend-at-berryhaus-2026", "not-so-scary-halloween-bash-miami-childrens-museum-2026",
  "zoo-boo-zoo-miami-2026", "boo-bash-pompano-beach-2026",
  "bonnet-house-halloween-fest-2026", "boo-in-bloom-fruit-spice-park-2026",
  "roars-smores-snores-spooktacular-campout-zoo-miami-2026", "deerfield-beach-fall-festival-2026",
  "zoo-miami-monster-masquerade-2026", "halloween-at-faena-miami-beach-2026",
  "palace-miami-beach-fall-harvest-menu-2026",
];
ok(miamiPackIds.length === 17 && miamiPackIds.every((id) => discoveryIds.includes(id)), "the Miami Fall 2026 pack is all seventeen named event_ids");
ok(miamiPackIds.every((id) => FALL_DISCOVERIES_2026.find((row) => row.event_id === id)?.place_id == null), "Miami pack rows keep place_id null until an owned Places id exists");
ok(!discoveryIds.includes("american-german-club-lake-worth-2026"), "American German Club of Lake Worth is skipped on purpose");
ok(FALL_DISCOVERIES_2026.every((row) => !/\/cards-v8\/augtober-/i.test(String(row.hero_image || ""))), "no place or event wears the Fall collection poster as if it were a real photo");
const photoOwner = "ChIJTzoiienhwogRbPa3GpuvBQU";
const ownedPhotoRef = `places/${photoOwner}/photos/fall-owned-photo`;
const fallOwnedImage = fallEventCardImageSrc(
  { place_id: photoOwner, hero_image: FALL_COLLECTION_POSTER },
  640,
  { place_id: photoOwner, photo_ref: ownedPhotoRef },
);
ok(fallOwnedImage.includes(encodeURIComponent(ownedPhotoRef)) && !/augtober-760/.test(fallOwnedImage), "the old scarecrow poster is rejected and replaced by that venue's owned Google photo ref");
ok(fallEventCardImageSrc({ place_id: photoOwner, hero_image: "https://images.example.com/real-event.jpg" }) === "https://images.example.com/real-event.jpg", "a real event-specific hero remains eligible for a dated event");
const fallWindow = windowRailAnswer({ rails: [{ id: "food", cards: Array.from({ length: 20 }, (_, id) => ({ id })) }] });
ok(fallWindow.rails[0].cards.length === 20 && fallWindow.rails[0].total === 20 && !fallWindow.hasMore, "Fall ships every card with the honest full count (owner 2026-10-29: no first window)");
ok(railScrollNeedsMore({ scrollLeft: 620, clientWidth: 300, scrollWidth: 1000 }) === true, "a swipe near the rail end requests the remaining ranked cards");
ok(railScrollNeedsMore({ scrollLeft: 100, clientWidth: 300, scrollWidth: 1000 }) === false, "an early swipe does not fetch the full catalogue");

const route = readFileSync(new URL("../app/api/events/fall/route.js", import.meta.url), "utf8");
const daypart = readFileSync(new URL("../app/components/DaypartRail.js", import.meta.url), "utf8");
const component = readFileSync(new URL("../app/components/FallIntentRails.js", import.meta.url), "utf8");
const card = readFileSync(new URL("../app/components/RailCard.js", import.meta.url), "utf8");
ok(Number((route.match(/fall-intents:v(\d+):/) || [])[1]) >= 32 && route.includes("fastCachedRail"), "the API invalidates pre-release inventory with shared FastCache v32 or newer");
const imageProofId = "ChIJB-QyVtEXw4gRk5F8bn3YV28";
ok(hasStoredPlacePhoto({ place_id: imageProofId, signals: { photo_url: "https://cdn.example.test/owned.jpg" } }),
  "an owned signals.photo_url is stored image proof");
ok(!hasStoredPlacePhoto({ place_id: imageProofId, signals: { photo_url: "https://images.pexels.com/not-owned.jpg" } })
  && !hasStoredPlacePhoto({ place_id: imageProofId, signals: { photo_url: "not a URL" } }),
  "stock and malformed signals.photo_url values are not stored image proof");
ok(!/const hasImageProof =/.test(route)
  && /const image = fallEventCardImageSrc\(e, 640, inventory\)/.test(route)
  && /filter\(\(p\) => hasStoredPlacePhoto\(p\)\)/.test(route)
  && /cardImageSrc\(\{ place_id: p\.place_id, photo_ref: p\.photo_ref, photo_url: p\.photo_url, signals: p\.signals \}/.test(route),
  "Fall events use the shared image ladder directly while permanent places still require validated stored proof");
ok(/hasStoredPlacePhoto/.test(route) && !/filter\(\(p\) => !!p\.photo_ref \|\| !!p\.signals\?\.photo_url/.test(route),
  "a truthy stock or malformed signals.photo_url cannot admit a fall place card");
// A curated, business-approved photo (lib/curatedOwnedPlacePhotos.js) is
// merged onto the row BEFORE hasStoredPlacePhoto runs, so it both (a) counts
// as stored image proof and (b) wins cardImageSrc's rung 1 over any Google
// photo_ref the row also carries — the guarantee that a curated fall place
// card never triggers a paid Google Places Photo call.
ok(/import \{ CURATED_OWNED_PLACE_PHOTOS \} from "\.\.\/\.\.\/\.\.\/\.\.\/lib\/curatedOwnedPlacePhotos\.js"/.test(route)
  && /CURATED_OWNED_PLACE_PHOTOS\[p\.place_id\][\s\S]{0,80}photo_url: CURATED_OWNED_PLACE_PHOTOS\[p\.place_id\]\.url/.test(route),
  "a curated owned photo is merged onto the inventory row before the stored-photo filter runs");
ok(/FALL_PLACE_IDS\[p\.place_id\] \|\| \(typeof p\.signals\?\.rating/.test(route)
  && /rating: typeof p\.signals\?\.rating === "number" \? p\.signals\.rating : null/.test(route)
  && /wfScore: typeof p\.signals\?\.rating === "number"/.test(route),
  "a vetted fall place may ship without an invented rating or Wayfind Score");
// 2026-09-03 — the partner URL never reaches the DOM. The route's ticket is
// built by eventTicketCta (an /api/commerce/go href), and the raw affiliate_url
// column is read only to GATE (active/link_ok/PID), never to render.
ok(/eventTicketCta\(e\.event_id/.test(route) && !/href:\s*deal\.affiliate_url/.test(route), "the fall ticket CTA is the commerce redirect, not the raw CJ link");
ok(/schedule:\s*fallScheduleChip\(e\)/.test(route) && /const detailHref = !FALL_FEATURED_FESTIVAL_IDS\.has\(e\.event_id\) && e\.slug && pageSlugs\.has\(e\.slug\) \? "\/florida-events\/"/.test(route) && /\n\s*detailHref,/.test(route), "every fall event card ships its schedule chip and its own confirmed event page");
ok(/key:\s*"schedule"/.test(component) && /card\.schedule\?\.label/.test(component), "the schedule chip is the first chip on an event card");
ok(/href=\{eventBodyHref\}/.test(component) && /card\.detailHref/.test(component), "the card body opens the event page when the row has one");ok(/FALL_DISCOVERIES_2026/.test(route) && /eventRows/.test(route), "publish-ready fall discoveries are served even when their database seed lags");
ok(/take: FALL_PLACE_IDS\[p\.place_id\] \|\| FALL_PHOTO_SPOTS\[p\.place_id\]\?\.visualProof \|\| p\.editorial/.test(route), "verified seasonal or visual evidence wins over a generic inventory summary");
ok(!/searchText|places\.googleapis|nearbySearch/.test(route), "the fall API makes no paid Google place call");
ok(/Promise\.all\(\[/.test(route), "independent Supabase reads start in parallel");
ok(/FALL_DB_DEADLINE_MS = 3500/.test(route) && /abortSignal\(signal\)/.test(route), "Fall inventory reads settle before the reader-facing skeleton deadline");
ok(/placeResult\.error \? \[\]/.test(route) && /sourceFailures/.test(route), "a slow optional place/deal read cannot erase the publish-ready fall answer");
ok(/FALL_PLACE_RAIL/.test(route) && /composeFallIntentRails/.test(route), "the API composes owned events and vetted places through one taxonomy");
ok(/FALL_SEASONAL_PLACE_IDS/.test(route) && /const seasonalPlaces =/.test(route) && /discoveryId: row\.event_id/.test(route), "permanent-business discoveries are served as Google-place cards, not events");
ok(/seasonalStart: row\.start_date \|\| null/.test(route)
  && /seasonalThrough: row\.end_date \|\| null/.test(route)
  && /occurrence_dates: Array\.isArray\(row\.occurrence_dates\)/.test(route)
  && /seasonalStart: FALL_OFFERING_SOURCES\[p\.place_id\]\?\.starts \|\| null/.test(route)
  && /seasonalThrough: FALL_OFFERING_SOURCES\[p\.place_id\]\?\.until \|\| FALL_OFFERING_SOURCES\[p\.place_id\]\?\.ends \|\| null/.test(route),
  "seasonal place cards preserve published source windows so chronological ordering survives both event-to-place and permanent-place paths");
ok(/FALL_COLLECTION_POSTER/.test(route) && /fallEventCardImageSrc/.test(route), "old cached scarecrow hero values are rejected at serve time, not merely removed from new source rows");
ok(/FALL_PHOTO_PLACE_IDS/.test(route) && /FALL_PHOTO_SPOTS/.test(route), "the photo rail reads the researched registry rather than trusting an Instagrammable label");
ok(/FallIntentRails = dynamic/.test(daypart), "the ten-rail component is lazy and absent from first paint");
ok(/selRail\.id === "augtober"/.test(daypart) && /<FallIntentRails/.test(daypart), "the Augtober poster opens the specialized collection");
ok(/selRail\.id === "augtober" \|\| selRail\.id === "halloween" \|\| selRail\.id === "tonight"/.test(daypart), "generic place fallback is suppressed for Augtober, Halloween and Night Out");
ok(!/fallEvents\.map|wf8-falltile/.test(daypart), "the old mixed inline fall strip is retired rather than duplicated");
ok(/const expectedRailCount = collection === "halloween" \? 9 : 11/.test(component) && /result\.rails\.length !== expectedRailCount/.test(component), "the client fails closed on an incomplete rail contract");
ok(/FALL_LOAD_TIMEOUT_MS = 10000/.test(component) && /fetchRailJson/.test(component), "the collection cannot leave a first-time reader on an endless skeleton");
ok(/\}, \[key, retry\]\);/.test(component) && !/\[key, city, retry, onTrack\]/.test(component), "parent telemetry re-renders cannot abort the rail request and strand its duplicate guard");
// WO11 (2026-09-02): the whole-blob "Load every verified fall option" button
// (a scroll-triggered `full=1` refetch of every rail at once) is gone. Every
// rail pages independently, ten at a time, through usePagedRail — the same
// contract night-out/date-night/today-discovery/birthday speak.
ok(/function FallRailSection\(/.test(component) && /usePagedRail\(/.test(component),
  "Fall's rails page independently through the shared usePagedRail hook");
const pagingChecks = await checkFallPaging();
ok(pagingChecks > 0, `Fall executes ${pagingChecks} real loaded-ten, visible-expiry and fresh-date paging controls`);
ok(!/Load every verified fall option/.test(component) && !/setFull/.test(component) && !/railScrollNeedsMore/.test(component),
  "the old whole-blob scroll-triggered full=1 loader is fully removed from Fall, not merely unreachable");
ok(/if \(failure\) return failure.kind === "developer" \? <RailDevError \/> : <RailMascotBusy rail="fall"/.test(component), "a failed service is not misreported as an empty location");
ok(/railRenderState/.test(component)
  && railRenderState([]) === RAIL_RENDER_STATE.HIDDEN
  && railRenderState([], { loading: true }) === RAIL_RENDER_STATE.LOADING
  && railRenderState([], { error: true }) === RAIL_RENDER_STATE.ERROR,
"thin rails hide only after a healthy zero; loading and service failure stay visibly distinct");
ok(/actionItem=\{isEvent \? \{[\s\S]{0,220}type: "event"/.test(component), "dated events receive live isolated content actions instead of dead place reactions");
ok(/sponsored: true/.test(component) && (/commerce_cta_clicked/.test(component) || (/commerce:\s*\{/.test(component) && /emitCommerce\("commerce_cta_clicked"/.test(card))), "affiliate tickets are disclosed and measured");
ok(/cta\.sponsored \? "sponsored nofollow noopener"/.test(card), "the shared card emits sponsored rel on paid outbound links");

// Owner request: the five screenshot festivals appear once in the festival
// rail, including from a distant Florida origin; other rails stay local.
const featured = FALL_FEATURED_FESTIVALS_2026;
const featuredById = new Map(featured.map((row) => [row.event_id, row]));
const festivalAnswer = (today, lat = 27.5875, lng = -82.4251) => composeFallIntentRails(featured, [], { lat, lng, today, now: new Date(today + "T16:00:00Z") });
for (const origin of [[27.5875, -82.4251], [25.7617, -80.1918]]) {
  const answer = festivalAnswer("2026-09-25", ...origin);
  const cards = answer.rails.find((rail) => rail.id === "festivals").cards;
  ok(cards.length === 5 && new Set(cards.map((card) => card.event_id)).size === 5,
    `all five festivals appear exactly once from ${origin.join(",")}`);
  ok(answer.rails.filter((rail) => rail.id !== "festivals" && rail.id !== "photos")
    .every((rail) => !rail.cards.some((card) => FALL_FEATURED_FESTIVAL_IDS.has(card.event_id)))
    && answer.rails.find((rail) => rail.id === "photos").cards
      .every((card) => !FALL_FEATURED_FESTIVAL_IDS.has(card.event_id) || !!fallPhotoEvidence(card, "2026-09-25")),
    "featured festivals stay out of farms and family; only exact photo evidence permits their additional photo intent");
  const dates = cards.map((card) => nextFallOccurrence(card, "2026-09-25"));
  ok(dates.join("|") === ["2026-10-03", "2026-10-03", "2026-10-10", "2026-10-17", "2026-10-17"].join("|"),
    "the actual festival cards order by next attendance day");
  ok(answer.rails.map((rail) => rail.id).join("|") === fallRailOrder("2026-09-25").join("|"), "date ordering preserves seasonal rail section order");
}
ok(featured.length === 5 && featured.every((row) => !["editorial_score", "uniqueness_score", "popularity_score", "wfScore"].some((key) => key in row)), "the five new source records do not invent quality scores");
ok(featured.every((row) => row.occurrence_dates.length > 0 && row.occurrence_dates.every((date) => [0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay()))), "all advertised festival dates are actual weekend days in 2026");
ok(nextFallOccurrence(featuredById.get("dakin-harvest-festival-2026"), "2026-10-12") === "2026-10-17", "a weekday between Dakin weekends advances to the next open Saturday");
ok(nextFallOccurrence(featuredById.get("hunsader-pumpkin-2026"), "2026-10-10") === "2026-10-17", "Hunsader skips the rain-canceled October 10–11 weekend");
ok(nextFallOccurrence(featuredById.get("fruitville-grove-pumpkin-2026"), "2026-10-26") === "2026-10-31", "Fruitville advances past closed weekdays");
ok(nextFallOccurrence(featuredById.get("keel-farms-harvest-days-2026"), "2026-10-26") === "2026-10-31", "Keel includes the final October Saturday");
ok(festivalAnswer("2026-10-26").rails.find((rail) => rail.id === "festivals").cards.length === 2,
  "Dakin, Hunsader and Pumpkin Patch Express retire after their final Sunday");
ok(festivalAnswer("2026-11-02").rails.every((rail) => !rail.cards.length), "all five expire after their last listed attendance day");
ok(nextFallOccurrence(event({ select_nights: true }), "2026-09-25") === null,
  "unknown select-night schedules never claim today");
ok(nextFallOccurrence(event({ start_date: "2026-09-01", end_date: null }), "2026-09-25") === null,
  "a past start without a closing date does not invent a fresh occurrence");
ok(!hasUpcomingFallOccurrence({ occurrence_dates: ["2026-10-10"], end_date: "2026-10-25" }, "2026-10-12"),
  "an exhausted explicit calendar cannot linger because of a wider envelope");
const chronology = composeFallIntentRails([
  event({ id: "later-high-score", event_id: "later-high-score", event_name: "Later Festival", title: "Later Festival", category: "festival", start_date: "2026-10-20", end_date: "2026-10-20", editorial_score: 10 }),
  event({ id: "sooner-low-score", event_id: "sooner-low-score", event_name: "Sooner Festival", title: "Sooner Festival", category: "festival", start_date: "2026-10-01", end_date: "2026-10-01", editorial_score: 1 }),
  event({ id: "unknown-calendar", event_id: "unknown-calendar", event_name: "Unknown Festival", title: "Unknown Festival", category: "festival", select_nights: true, editorial_score: 10 }),
], [], { lat: 27.95, lng: -82.46, today: "2026-09-25", now });
ok(chronology.rails.find((rail) => rail.id === "festivals").cards.map((card) => card.id).join("|") === "sooner-low-score|later-high-score|unknown-calendar",
  "date wins over editorial score and confirmed dates precede uncertain schedules");
const seasonalPlaceChronology = composeFallIntentRails([], [
  // The production API serializes an absent explicit calendar as [].
  // That must NOT erase a real seasonalStart/seasonalThrough envelope.
  { id: "seasonal-later", name: "Later Fall Drink", fallRail: "food", lat: 27.95, lng: -82.46, wfScore: 99, occurrence_dates: [], seasonalStart: "2026-10-20", seasonalThrough: "2026-11-01" },
  { id: "seasonal-sooner", name: "Sooner Fall Drink", fallRail: "food", lat: 27.95, lng: -82.46, wfScore: 10, occurrence_dates: [], seasonalStart: "2026-10-01", seasonalThrough: "2026-11-01" },
  { id: "seasonal-undated", name: "Undated Verified Fall Drink", fallRail: "food", lat: 27.95, lng: -82.46, wfScore: 100, occurrence_dates: [] },
], { lat: 27.95, lng: -82.46, today: "2026-09-25", now });
ok(seasonalPlaceChronology.rails.find((rail) => rail.id === "food").cards.map((card) => card.id).join("|") === "seasonal-sooner|seasonal-later|seasonal-undated",
  "seasonal place cards obey next-date ordering; verified cards with no published date come after dated cards");
ok(nextFallOccurrence({ kind: "place", seasonalStart: "2026-10-01", seasonalThrough: "2026-10-31" }, "2026-09-25") === "2026-10-01",
  "seasonal place dates participate in chronology without pretending the business itself is an event");
ok(nextFallOccurrence({ kind: "place", occurrence_dates: [], seasonalStart: "2026-10-01", seasonalThrough: "2026-10-31" }, "2026-09-25") === "2026-10-01",
  "an empty serialized occurrence_dates array falls back to the real seasonal window instead of erasing it");
ok(hasUpcomingFallOccurrence({ occurrence_dates: [], start_date: "2026-10-01", end_date: "2026-10-31" }, "2026-09-25") === true,
  "an empty explicit calendar keeps a valid envelope eligible");
ok(nextFallOccurrence({ kind: "place", seasonalStart: "2026-09-01", seasonalThrough: null }, "2026-09-25") === null,
  "an open-ended seasonal place never fabricates today as an event date");
ok(fallEventRail(event({ event_id: "seasonal-drink-probe", event_name: "Pumpkin Latte Drop", category: "food", tags: ["fall", "seasonal-drinks"] })) === "food",
  "seasonal drink events route to Fall Drinks & Seasonal Bites instead of a generic festival rail");
const expandedFoodIds = [
  "ChIJ3xa3znR_54gRR3bePMYdOfg",
  "ChIJ-ZFB15jtwogRpEcx2izoHr8",
  "ChIJJWzJr9232YgR6jjHElv8mjc",
  "ChIJsRAN-H5Bw4gRl0sAl0587IY",
  "ChIJYVbXKAC32YgRUVddTqA46Kg",
  "ChIJEUd8H-Nj54gRq59RRWIA6mI",
];
ok(expandedFoodIds.every((id) => FALL_PLACE_RAIL[id] === "food" && FALL_PLACE_IDS[id] && /^2026-09-2[56]$/.test(FALL_OFFERING_SOURCES[id]?.verified || "")),
  "the current food expansion is evidence-backed, assigned to food, and verified Sep 25-26");
const unfeaturedFar = composeFallIntentRails([event({ event_id: "unfeatured-festival", id: "unfeatured-festival", category: "festival" })], [], { lat: 25.7617, lng: -80.1918, today: "2026-09-25", now });
ok(unfeaturedFar.rails.every((rail) => !rail.cards.length), "the statewide exception cannot expand unrelated local events");
ok(featuredById.get("fruitville-grove-pumpkin-2026").is_free === false && featuredById.get("fruitville-grove-pumpkin-2026").address.startsWith("7410"), "Fruitville retains corrected paid admission and address");
const staleTicketFeatured = mergeFallDiscoveryRows([{ ...featured[0], official_ticket_url: "https://example.com/old-tickets" }], [featured[0]])[0];
ok(eventOutboundUrl(staleTicketFeatured) === featured[0].official_event_url, "featured organizer information overrides an older database ticket link");
const deadFeatured = mergeFallDiscoveryRows([{ ...featured[0], link_ok: false }], [featured[0]])[0];
ok(!eventOutboundUrl(deadFeatured) && deadFeatured.link_ok === false, "a featured source update cannot erase dead-link health");
ok(fallEventCardImageSrc(featuredById.get("hunsader-pumpkin-2026")) === "/guides/verified/hunsader-farms-goats.webp"
  && fallEventCardImageSrc({ ...featuredById.get("hunsader-pumpkin-2026"), hero_image: "https://example.com/unproven.jpg" }) === null,
  "Hunsader image hold resolves only for the exact licensed venue photograph");
ok(/FALL_FEATURED_FESTIVALS_2026/.test(route) && /hasUpcomingFallOccurrence\(e, today\)/.test(route), "the production API merges all five and filters exhausted schedules");
ok(/officialOnly = FALL_FEATURED_FESTIVAL_IDS\.has\(e\.event_id\) && !!eventOutboundUrl\(e\)/.test(route)
  && /card\.officialOnly \|\| !openEventVenue/.test(component)
  && /card\.detailHref \|\| card\.officialOnly \? undefined/.test(component),
  "featured cards open verified organizer information; a dead official link keeps venue fallback");
ok(/photoAttr=\{card\.photoAttr \|\|/.test(component) && /photoAttrHref=\{card\.photoAttrHref \|\|/.test(component),
  "event photos use the shared card's visible attribution controls");

if (failures.length) {
  console.error("test-fall-intent-rails: FAIL");
  for (const failure of failures) console.error("  ✗ " + failure);
  process.exit(1);
}
console.log(`test-fall-intent-rails: OK — ${pass} assertions`);
