#!/usr/bin/env node
/**
 * test-event-yearround-picks — year round partner tours keep "Things to book
 * nearby" filled on event pages after the Christmas season (owner 2026-12-22).
 *
 * Every approved partner deal behind the event page shelf is a Christmas
 * show, so from Jan 1 most event pages would have nothing bookable. The shelf
 * now FILLS with Viator tours from wf_experiences (lib/eventYearRoundPicks.js).
 *
 * Locks, by CALLING the real builders:
 *   1. a good catalogue row becomes a listing: Florida destination, our own
 *      /api/commerce/go by product code, a Viator photo, card copy with no
 *      dashes, the city as "<city> area";
 *   2. negative controls: a destination outside Florida, low stars, few
 *      reviews, no price, a dead link, a foreign photo host, a denylisted
 *      code, a Disney product, and a holiday lights product after the season;
 *      a holiday product inside the season qualifies (positive control);
 *   3. a January Sarasota event gets 3 tours, one per kind of trip, nearest
 *      destination first, never across Tampa Bay, each with this section's
 *      click surface and page tag and an honest "about N mi" line;
 *   4. dated tickets and Christmas light tours come FIRST: on a Tampa parade
 *      in season the light tours lead and a year round tour only fills;
 *   5. a town far from every destination (Bonita Springs) gets nothing;
 *   6. ended pages fill to their limit with tours after the dated options;
 *   7. the read is ISR safe: a revalidating fetch, never "no-store", and any
 *      failure or a missing env gives [] without throwing;
 *   8. wiring: the event page source passes the tours to both builders.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  yearRoundTourListing, yearRoundTourListings, yearRoundTitle, readYearRoundTourRows, YEAR_ROUND_TOUR_ID_PREFIX,
  YEAR_ROUND_DESTINATIONS, YEAR_ROUND_NOT_FLORIDA_IDS,
} from "../lib/eventYearRoundPicks.js";
import { eventNearbyPicks, endedEventStillOn, EVENT_NEARBY_SURFACE } from "../lib/eventNearbyPicks.js";
import { CHRISTMAS_TOUR_SNAPSHOT, christmasTourListing, christmasTourRow, CHRISTMAS_TOUR_ID_PREFIX } from "../lib/christmasTours.js";
import { CHRISTMAS_DASH_RX } from "../lib/christmasCardCopy.js";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const IMG = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/0a/b3/71/f6.jpg";
const row = (o) => ({
  product_code: "108117P1", provider: "viator", dest_id: "25738", title: "Sarasota Guided Mangrove Tunnel Kayak Tour",
  image: IMG, rating: 5, reviews: 2833, from_price: 59, duration_min: 120, categories: ["kayaking"], link_ok: true, ...o,
});
const JAN = "2027-01-09";

// 1. a good row
const good = yearRoundTourListing(row(), { today: JAN });
ok(good && good.kind === "yrtour" && good.id === YEAR_ROUND_TOUR_ID_PREFIX + "108117P1", "a good row becomes a year round listing");
ok(good && good.city === "Sarasota" && Math.abs(good.lat - 27.3364) < 0.01, "the listing sits at its destination's city centre");
ok(good && good.tourRow.cta.href.startsWith("/api/commerce/go?") && good.tourRow.cta.href.includes("offer=108117P1") && good.tourRow.cta.href.includes("provider=viator"), "books through our own commerce route by product code");
ok(good && !/viator\.com/i.test(JSON.stringify(good.tourRow.cta)), "no partner URL reaches the card");
ok(good && good.tourRow.photos[0].src.startsWith("https://media-cdn.tripadvisor.com/") && /Viator/.test(good.tourRow.photos[0].credit), "a real Viator photo with its credit");
ok(good && good.tourRow.city === "Sarasota area" && good.tourRow.price.text === "$59", "card city says area and the real price");
ok(good && /2 hrs tour/.test(good.tourRow.when) && /5\.0 ★ from 2,833 reviews on Viator/.test(good.tourRow.when), "duration and rating from the row");
ok(yearRoundTitle("Kayak Tour - Shell Key Preserve") === "Kayak Tour: Shell Key Preserve", "spaced dash becomes a colon");
ok(yearRoundTitle("2-3 Hour Airboat Ride") === "2 to 3 Hour Airboat Ride", "number ranges read with 'to'");
const dashed = yearRoundTourListing(row({ title: "Mangrove Tunnel – Manatee Kayak Eco-Tour" }), { today: JAN });
ok(dashed && !CHRISTMAS_DASH_RX.test(dashed.name) && /Eco-Tour/.test(dashed.name), "no dash in card copy, hyphenated words kept");

// 2. negative controls and a positive holiday control
ok(!yearRoundTourListing(row({ dest_id: "828" }), { today: JAN }), "Dubai never qualifies");
ok(!yearRoundTourListing(row({ dest_id: "277" }), { today: JAN }), "'Georgia' (not Florida) never qualifies");
// Live 2026-12-24: Viator 23571 (filed "Merritt Island") is the Andaman
// Islands and Delhi, 22368 ("Winter Park") is Park City, Utah and 22370
// ("Lake Buena Vista") is Buena Vista, Colorado. A row keeps its wrong
// Florida city label and still never qualifies, and the read never asks.
for (const [id, city, title] of [
  ["23571", "Merritt Island", "Experience Andamans: 6 Days Andaman Tour Package with Havelock and Neil"],
  ["22368", "Winter Park", "Guided Urban Art and Historical E-Bike Tour in Park City"],
  ["22370", "Lake Buena Vista", "Half Day Browns Canyon Rafting Adventure"],
]) {
  ok(YEAR_ROUND_NOT_FLORIDA_IDS.includes(id) && !(id in YEAR_ROUND_DESTINATIONS), `${id} ("${city}") is not a Florida destination`);
  ok(!yearRoundTourListing(row({ dest_id: id, city, title }), { today: JAN }), `${id} ("${city}") never qualifies: ${title}`);
}
ok(!yearRoundTourListing(row({ rating: 4.4 }), { today: JAN }), "under 4.5 stars never qualifies");
ok(!yearRoundTourListing(row({ reviews: 49 }), { today: JAN }), "under 50 reviews never qualifies");
ok(!yearRoundTourListing(row({ from_price: 0 }), { today: JAN }), "no price never qualifies");
ok(!yearRoundTourListing(row({ link_ok: false }), { today: JAN }), "a dead link never qualifies");
ok(!yearRoundTourListing(row({ image: "https://example.com/x.jpg" }), { today: JAN }), "a foreign photo host never qualifies");
ok(!yearRoundTourListing(row({ image: null }), { today: JAN }), "no photo never qualifies");
ok(!yearRoundTourListing(row({ product_code: "236862P2" }), { today: JAN }), "a denylisted code never qualifies");
ok(!yearRoundTourListing(row({ title: "Disney Springs Food Walk" }), { today: JAN }), "a Disney product never qualifies");
ok(!yearRoundTourListing(row({ title: "Best Sarasota Kayak Tour" }), { today: JAN }), "puffery never reaches a card");
ok(!yearRoundTourListing(row({ title: "Christmas Lights Golf Cart Tour" }), { today: JAN }), "a holiday lights product never shows in January");
ok(!!yearRoundTourListing(row({ title: "Christmas Lights Golf Cart Tour" }), { today: "2026-12-10" }), "positive control: a holiday product shows in season");
ok(yearRoundTourListings([row(), row()], { today: JAN }).length === 1, "one listing per product code");
ok(yearRoundTourListing(row({ categories: ["private", "adventure"] }), { today: JAN }).tourRow.chip === "Outdoor tour", "Viator's 'private' bucket never labels a group tour private");
ok(yearRoundTourListing(row({ categories: ["private", "adventure"], flags: ["PRIVATE_TOUR"] }), { today: JAN }).tourRow.chip === "Private tour", "positive control: a PRIVATE_TOUR product says Private tour");
ok(yearRoundTourListing(row({ categories: ["private"] }), { today: JAN }).tourRow.chip === "Tour", "only 'private' and no flag reads plain Tour");

// 3. a January Sarasota event
const catalogue = yearRoundTourListings([
  row(),
  row({ product_code: "68831P1", title: "Sarasota Mangrove Tunnel Guided Kayak Adventure", reviews: 1334, categories: ["kayaking"] }),
  row({ product_code: "136885P1", title: "Siesta Key Electric Bike Sunset Tour", reviews: 1111, categories: ["private", "adventure"] }),
  row({ product_code: "120329P1", title: "City Sightseeing Trolley Tour of Sarasota", reviews: 1034, categories: ["historical"] }),
  row({ product_code: "11111P1", dest_id: "5403", title: "St Pete Dolphin Cruise", reviews: 5000, categories: ["water"] }),
  row({ product_code: "22222P1", dest_id: "666", title: "Tampa Riverwalk Kayak", reviews: 4000, categories: ["water"] }),
  row({ product_code: "33333P1", dest_id: "22457", title: "Clearwater Dolphin Cruise", reviews: 900, categories: ["water"] }),
  row({ product_code: "44444P1", dest_id: "666", title: "Tampa Historic Golf Cart Tour", reviews: 700, categories: ["historical"] }),
], { today: JAN });
const SARASOTA_EVENT = { id: "x-sar", city: "Sarasota", start_date: JAN, end_date: JAN };
const sar = eventNearbyPicks([], { event: SARASOTA_EVENT, at: { lat: 27.3364, lng: -82.5307 }, today: JAN, yearRound: catalogue, max: 3 });
const sarFull = eventNearbyPicks([], { event: SARASOTA_EVENT, at: { lat: 27.3364, lng: -82.5307 }, today: JAN, yearRound: catalogue });
ok(sarFull.length === 4 && JSON.stringify(sarFull.slice(0, 3).map((p) => p.id)) === JSON.stringify(sar.map((p) => p.id)), "the full shelf (owner 2026-12-23) adds a second kayak tour only after one of each kind");
ok(sar.length === 3, "a January Sarasota event gets 3 tours (got " + sar.length + ")");
ok(sar.every((p) => p.id.startsWith(YEAR_ROUND_TOUR_ID_PREFIX)), "the fill is year round tours");
ok(sar.every((p) => /Sarasota|Siesta/.test(p.name)), "never a tour across Tampa Bay: " + sar.map((p) => p.name).join(" | "));
ok(sar[0] && sar[0].name === "Sarasota Guided Mangrove Tunnel Kayak Tour", "most reviewed nearest tour first");
ok(sar.filter((p) => /Kayak/.test(p.name)).length === 1, "one kayak tour while other kinds of trip are near");
ok(sar.every((p) => { const q = new URLSearchParams(p.cta.href.split("?")[1]); return q.get("surface") === EVENT_NEARBY_SURFACE && q.get("page") === "event-nearby"; }), "each tap counts as event_nearby_picks from event-nearby");
ok(sar.every((p) => p.city === "Sarasota area"), "at the centre the line is just the area, no made up distance");
const brad = eventNearbyPicks([], { event: { id: "x-brad", city: "Bradenton", start_date: JAN }, at: { lat: 27.4989, lng: -82.5748 }, today: JAN, yearRound: catalogue });
ok(brad.length >= 1 && brad.every((p) => /^Sarasota area · about \d+ mi away$/.test(p.city)), "a nearby town says 'about N mi away': " + brad.map((p) => p.city).join(" | "));
const clw = eventNearbyPicks([], { event: { id: "x-clw", city: "Clearwater", start_date: JAN }, at: { lat: 27.9659, lng: -82.8001 }, today: JAN, yearRound: catalogue });
ok(clw[0] && /Clearwater/.test(clw[0].name), "the nearest destination comes first: " + clw.map((p) => p.name).join(" | "));
ok(eventNearbyPicks([], { event: SARASOTA_EVENT, at: { lat: 27.3364, lng: -82.5307 }, today: JAN }).length === 0, "no year round tours, no fill (old behaviour kept)");

// 4. dated picks first
const tampaTours = CHRISTMAS_TOUR_SNAPSHOT.filter((t) => t.place === "Tampa")
  .map((t) => christmasTourListing(t, christmasTourRow(t))).filter(Boolean);
const DEC = "2026-12-12";
const tampaCatalogue = yearRoundTourListings([
  row({ product_code: "22222P1", dest_id: "666", title: "Tampa Riverwalk Kayak", reviews: 4000, categories: ["water"] }),
], { today: DEC });
const tampa = eventNearbyPicks(tampaTours, { event: { id: "x-tpa", city: "Tampa", start_date: DEC, end_date: DEC }, at: { lat: 27.9506, lng: -82.4572 }, today: DEC, yearRound: tampaCatalogue });
ok(tampa.length === 3, "Tampa parade still gets 3 picks (got " + tampa.length + ")");
ok(tampa.slice(0, 2).every((p) => String(p.id).startsWith(CHRISTMAS_TOUR_ID_PREFIX)), "the Christmas light tours lead");
ok(tampa[2] && String(tampa[2].id).startsWith(YEAR_ROUND_TOUR_ID_PREFIX), "a year round tour only fills the last slot");

// 5. far from everything
ok(eventNearbyPicks([], { event: { id: "x-bon", city: "Bonita Springs", start_date: JAN }, at: { lat: 26.3398, lng: -81.7787 }, today: JAN, yearRound: catalogue }).length === 0, "Bonita Springs is too far from every destination");

// 6. ended pages fill
const ended = endedEventStillOn({ listings: [], rows: [], event: { id: "x-end", city: "Sarasota" }, at: { lat: 27.3364, lng: -82.5307 }, today: JAN, max: 4, yearRound: catalogue });
ok(ended.length === 4 && ended.every((p) => p.id.startsWith(YEAR_ROUND_TOUR_ID_PREFIX)), "an ended page fills to its limit with tours (got " + ended.length + ")");
ok(endedEventStillOn({ listings: [], rows: [], event: { id: "x-end" }, at: { lat: 27.3364, lng: -82.5307 }, today: JAN, max: 4 }).length === 0, "no tours, no fill on ended pages");

// 7. ISR safe read
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
let seenUrl = "", seenOpts = null;
const got = await readYearRoundTourRows({ env, fetch: async (u, o) => { seenUrl = u; seenOpts = o; return { ok: true, json: async () => [row()] }; } });
ok(Array.isArray(got) && got.length === 1, "the read returns the rows");
ok(seenOpts && seenOpts.next && seenOpts.next.revalidate === 3600 && seenOpts.cache !== "no-store", "the read revalidates hourly and is never no-store (ISR safe)");
ok(/link_ok=is\.true/.test(seenUrl) && /provider=eq\.viator/.test(seenUrl) && /dest_id=in\./.test(seenUrl), "the read asks only for live Viator rows in the Florida destinations");
{
  const ids = decodeURIComponent((seenUrl.match(/dest_id=in\.\(([^)]*)\)/) || [])[1] || "").split(",");
  ok(ids.length > 0 && YEAR_ROUND_NOT_FLORIDA_IDS.every((id) => !ids.includes(id)), "the read never asks for the three non Florida ids");
}
ok((await readYearRoundTourRows({ env, fetch: async () => { throw new Error("down"); } })).length === 0, "a failed read gives [] and never throws");
ok((await readYearRoundTourRows({ env, fetch: async () => ({ ok: false }) })).length === 0, "a refused read gives []");
let called = false;
ok((await readYearRoundTourRows({ env: {}, fetch: async () => { called = true; return { ok: true, json: async () => [] }; } })).length === 0 && !called, "no env, no request");

// 8. wiring
const src = readFileSync(REPO + "lib/eventNearbyPicks.js", "utf8");
ok(/readYearRoundTourListings/.test(src) && /yearRound: source\.yearRound/.test(src), "event pages pass the tours to the shelf");
ok(/yearRound: source && Array\.isArray\(source\.yearRound\)/.test(src), "ended and more-to-do pages pass the tours too");
const mod = readFileSync(REPO + "lib/eventYearRoundPicks.js", "utf8");
ok(!/no-store/.test(mod.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "the module has no no-store fetch");

if (fail.length) {
  console.error("test-event-yearround-picks: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-yearround-picks: OK (" + pass + " checks; Sarasota in January: " + sar.map((p) => p.name).join(", ") + ")");
