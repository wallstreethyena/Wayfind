#!/usr/bin/env node
/**
 * test-place-nearby-tours — "Tours near here" on /places pages (benchmark
 * finding 2026-12-24: Orlando, Miami Beach and other place pages showed no
 * tour to book while their city pages sold Viator tours).
 *
 * Locks, by CALLING lib/placeNearbyTours.js and RENDERING the real section:
 *   1. an Orlando tour spot (Central Florida Eco Tours) and a Miami Beach park
 *      (Lummus Park) get local year round Viator tours with the place tours
 *      click surface, through our own /go route; a Tampa place keeps Tampa
 *      tours; a Naples place gets none (no local inventory, never a Sarasota
 *      or Miami tour sold as nearby);
 *   2. a restaurant, a hotel, a closed place and a place with no map point get
 *      none; a tour already on the tickets shelf is not shown twice;
 *   3. a tour that starts in another town ("from Fort Lauderdale" filed under
 *      Miami) never qualifies, while a marina start ("from Virginia Key") does;
 *   4. at most PLACE_TOURS_MAX, one per kind of trip first, never by price;
 *   5. the loader reads the shared event nearby source (no read of its own),
 *      and no list means no section;
 *   6. the section renders its heading, intro, one card per tour and a unique
 *      heading id beside the tickets section; lib/placePage.js wires it.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const read = (p) => readFileSync(REPO + p, "utf8");

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placetours.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "place-tours-anon-key-not-real-0123456789";
for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];
const calls = [];
globalThis.fetch = async (input) => {
  calls.push(typeof input === "string" ? input : (input && input.url) || String(input));
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};

const { placeNearbyTours, loadPlaceNearbyTours, placeToursIntro, PLACE_TOURS_SURFACE, PLACE_TOURS_HEADING, PLACE_TOURS_MAX } = await import(REPO + "lib/placeNearbyTours.js");
const { yearRoundTourListings, startsInOtherTown, YEAR_ROUND_DESTINATIONS } = await import(REPO + "lib/eventYearRoundPicks.js");
const { PLACE_NEARBY_SURFACE } = await import(REPO + "lib/placeNearbyTickets.js");
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
const { default: EventNearbyPicks } = await loadComponent(REPO + "app/components/EventNearbyPicks.js", REPO);

const TODAY = "2026-12-24";
const IMG = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/0a/b3/71/f6.jpg";
const tour = (code, dest, title, o = {}) => ({
  product_code: code, provider: "viator", dest_id: dest, title, image: IMG, rating: 4.8, reviews: 500,
  from_price: 80, duration_min: 120, categories: ["kayaking"], link_ok: true, ...o,
});
// Real catalogue titles (wf_experiences, 2026-12-24).
const rows = [
  tour("3170P32", "663", "Kennedy Space Center with Transport from Orlando and Kissimmee", { categories: ["historical"], reviews: 4000 }),
  tour("3170P36", "663", "Central Florida Everglades Airboat Tour from Orlando with Pickup", { categories: ["airboat"], reviews: 3000 }),
  tour("100001P1", "663", "Orlando Kayak Tour Number One", { categories: ["kayaking"], reviews: 900 }),
  tour("100001P2", "663", "Orlando Kayak Tour Number Two", { categories: ["kayaking"], reviews: 800 }),
  tour("21428P2", "662", "Everglades Small-Group Tour from Miami with Transportation", { categories: ["airboat"], reviews: 2827 }),
  tour("5865P8", "662", "Everglades Airboat Tour from Fort Lauderdale with transportation", { categories: ["airboat"], reviews: 6000 }),
  tour("243840P4", "662", "Manatee Season Guided Paddle Tour from Virginia Key", { categories: ["kayaking"], reviews: 69 }),
  tour("200001P1", "666", "Tampa Riverwalk Kayak Tour", { categories: ["kayaking"], reviews: 300 }),
  tour("108117P1", "25738", "Sarasota Guided Mangrove Tunnel Kayak Tour", { reviews: 2833 }),
];
const yearRound = yearRoundTourListings(rows, { today: TODAY });

const ecoTours = { name: "Central Florida Eco Tours", lat: 28.5762066, lng: -81.4684738, businessStatus: "OPERATIONAL", category: "Attractions", types: ["tourist_attraction"] };
const lummus = { name: "Lummus Park", lat: 25.7811, lng: -80.1300, businessStatus: "OPERATIONAL", category: "Park", types: ["park"] };
const aquarium = { name: "The Florida Aquarium", lat: 27.9440, lng: -82.4451, businessStatus: "OPERATIONAL", category: "Attractions", types: ["aquarium", "tourist_attraction"], address: "701 Channelside Dr, Tampa, FL 33602" };
const naples = { name: "All Water Excursions Marina", lat: 26.1420, lng: -81.7948, businessStatus: "OPERATIONAL", category: "Tours", types: ["tourist_attraction"] };

// 1.
const eco = placeNearbyTours(ecoTours, { today: TODAY, city: "Orlando", yearRound });
ok(eco.length >= 1 && eco.length <= PLACE_TOURS_MAX, "the Orlando tour spot gets Orlando tours (got " + eco.length + ")");
ok(eco.every((t) => /^\/api\/commerce\/go\?/.test(t.cta.href) && t.cta.href.includes("surface=" + PLACE_TOURS_SURFACE) && t.cta.href.includes("provider=viator")), "every tour books through our own /go route with the place tours surface");
ok(eco.every((t) => /Orlando area/.test(t.city)), "Orlando tours say Orlando area");
const ecoNames = eco.map((t) => t.name);
ok(!(ecoNames.includes("Orlando Kayak Tour Number One") && ecoNames.includes("Orlando Kayak Tour Number Two")), "one kayak tour, not two, while other kinds of trip are near");

const mia = placeNearbyTours(lummus, { today: TODAY, city: "Miami Beach", yearRound });
const miaNames = mia.map((t) => t.name);
ok(mia.length >= 1, "Lummus Park in Miami Beach gets Miami tours");
ok(!miaNames.some((n) => /Fort Lauderdale/.test(n)), "a tour from Fort Lauderdale is never sold as a Miami tour");
ok(miaNames.some((n) => /Virginia Key/.test(n)), "a tour from a Miami marina (Virginia Key) stays");

const tpa = placeNearbyTours(aquarium, { today: TODAY, city: "Tampa", yearRound });
ok(tpa.some((t) => t.name === "Tampa Riverwalk Kayak Tour"), "a Tampa place keeps its Tampa tour");
ok(!tpa.some((t) => /Orlando|Miami|Sarasota/.test(t.city)), "a Tampa place never shows Orlando, Miami or Sarasota tours");

ok(placeNearbyTours(naples, { today: TODAY, city: "Naples", yearRound }).length === 0, "Naples gets no tour: no local inventory, never a far one");

// 2.
ok(placeNearbyTours({ ...lummus, name: "Joe's Stone Crab", category: "Restaurant", types: ["restaurant", "food"] }, { today: TODAY, city: "Miami Beach", yearRound }).length === 0, "a restaurant gets no tours");
ok(placeNearbyTours({ ...lummus, name: "The Setai", category: "Hotel", types: ["lodging", "hotel"] }, { today: TODAY, city: "Miami Beach", yearRound }).length === 0, "a hotel gets no tours");
ok(placeNearbyTours({ ...lummus, businessStatus: "CLOSED_TEMPORARILY" }, { today: TODAY, yearRound }).length === 0, "a closed place gets no tours");
ok(placeNearbyTours({ name: "No Pin" }, { today: TODAY, yearRound }).length === 0, "a place with no map point gets none");
const firstEco = eco[0] && eco[0].name;
ok(!placeNearbyTours(ecoTours, { today: TODAY, city: "Orlando", yearRound, exclude: [firstEco] }).some((t) => t.name === firstEco), "a tour already on the tickets shelf is not shown twice");

// 3.
ok(startsInOtherTown("Everglades Airboat Tour from Fort Lauderdale with transportation", YEAR_ROUND_DESTINATIONS["662"]), "Fort Lauderdale start is another town for Miami");
ok(!startsInOtherTown("Kennedy Space Center with Transport from Orlando and Kissimmee", YEAR_ROUND_DESTINATIONS["663"]), "an Orlando start is Orlando");
ok(!startsInOtherTown("Three Hour Shelling Cruise to Shell Key Preserve from John's Pass", YEAR_ROUND_DESTINATIONS["5403"]), "a marina start is not a town");
ok(!yearRound.some((l) => /Fort Lauderdale/.test(l.name)), "the catalogue reader drops the Fort Lauderdale tour filed under Miami");

// 5.
const noRead = await loadPlaceNearbyTours(ecoTours, TODAY, { city: "Orlando", readRows: async () => null });
ok(noRead.length === 0, "no event list means no section");
calls.length = 0;
const loaded = await loadPlaceNearbyTours(ecoTours, TODAY, {
  city: "Orlando",
  readRows: async () => [],
  readDeals: async () => ({ ok: true, deals: new Map() }),
  browse: async () => ({ listings: [], rows: [] }),
  readYearRound: async () => yearRound,
  now: Date.now(),
});
ok(loaded.length >= 1 && loaded.every((t) => t.cta.href.includes("surface=" + PLACE_TOURS_SURFACE)), "the loader returns tours from the shared source");
ok(calls.length === 0, "the loader makes no read of its own (" + calls.join(", ") + ")");

// 6.
const html = renderToStaticMarkup(createElement(EventNearbyPicks, {
  picks: eco, eventName: ecoTours.name, placement: "place_page_tours", heading: PLACE_TOURS_HEADING,
  surface: PLACE_TOURS_SURFACE, intro: placeToursIntro({ name: ecoTours.name, city: "Orlando" }),
}));
ok(html.includes(PLACE_TOURS_HEADING) && html.includes("Top reviewed tours near Central Florida Eco Tours"), "the section shows its heading and intro");
ok((html.match(/class="xm-card/g) || []).length === eco.length, "one card per tour");
ok(html.includes('id="wf-nearby-picks-h-' + PLACE_TOURS_SURFACE + '"'), "the tours heading id is its own");
const ticketsHtml = renderToStaticMarkup(createElement(EventNearbyPicks, { picks: eco, heading: "x", surface: PLACE_NEARBY_SURFACE, intro: "y" }));
ok(!ticketsHtml.includes('id="wf-nearby-picks-h-' + PLACE_TOURS_SURFACE + '"'), "the tickets section keeps a different heading id");
const page = read("lib/placePage.js");
ok(page.includes("<PlaceNearbyTours picks={nearbyTours}") && page.includes("placeNearbyToursFor(p, placeCityName, nearbyTickets.map("), "lib/placePage.js renders the tours after the tickets shelf, skipping its names");
ok(!/from\s+["']next\/cache["']/.test(read("lib/placeNearbyTours.js")), "the loader stays free of next/cache");

if (fail.length) {
  for (const f of fail) console.error("  FAIL " + f);
  console.error("test-place-nearby-tours: " + fail.length + " FAILED, " + pass + " passed");
  process.exit(1);
}
console.log("test-place-nearby-tours: " + pass + " passed (Orlando: " + ecoNames.join(" | ") + "; Miami Beach: " + miaNames.join(" | ") + ")");
