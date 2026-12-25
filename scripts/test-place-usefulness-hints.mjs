#!/usr/bin/env node
// Guard: "Know before you go" on /places/[id] never repeats the "Why go"
// sentence under Parking or Weather & setting, and never mistakes a place's
// own name or the noun "park" for a parking or weather fact.
//
// Found 2026-12-25 by the SEO engine on live pages: Bahama Breeze (position 13
// for a 301k/month name) printed its description three times because
// "Breeze" matched the weather hints; Lummus Park, Typhoon Lagoon, Bee Ridge
// Park and Matheson Hammock printed description sentences as "Parking" because
// "park" (water park, rec park) and "lot" matched the parking hints.
// Duplicate, wrong labeled text on hundreds of indexable place pages.
//
// Negative cases (the bugs) and positive controls (real parking and setting
// facts still show) both run. Exits non zero on any failure.
import { placeUsefulnessSummary, assessPlaceUsefulness, withoutPlaceName } from "../lib/placeUsefulness.js";

let failed = 0;
let passed = 0;
function ok(cond, msg) {
  if (cond) { passed++; return; }
  failed++;
  console.error("FAIL:", msg);
}
const item = (summary, key) => summary.items.find((i) => i.key === key) || null;
const PINS = "Nearby parking pins and directions are in the map below.";

// 1. A place name that contains a weather word (the live Bahama Breeze row).
const bahamaDesc = "Bahama Breeze is a Caribbean Restaurant & Grill where guests can order online, check the menu and make reservations. The site also highlights happy hour, live music and group dining for larger gatherings at the table.";
const bahama = placeUsefulnessSummary({ id: "ChIJj3zU7iJ83YgR_qBIm4DpNUY", name: "Bahama Breeze", description: bahamaDesc, priceBand: "$$ · Moderate", lat: 28.34627, lng: -81.61403 });
ok(item(bahama, "whyAndWho") && item(bahama, "whyAndWho").text.startsWith("Bahama Breeze is a Caribbean"), "Bahama Breeze keeps its Why go line");
ok(item(bahama, "weatherNote") === null, `Bahama Breeze gets no Weather & setting row from its own name (got ${JSON.stringify(item(bahama, "weatherNote"))})`);
ok(item(bahama, "parking") && item(bahama, "parking").text === PINS, "Bahama Breeze parking row is the map pins line");
ok(assessPlaceUsefulness({ name: "Bahama Breeze", description: bahamaDesc }).checks.weatherNote === false, "assessment does not count the place name as a weather fact");

// 2. "park" as a noun is not parking (live Lummus Park and Typhoon Lagoon copy).
const lummus = placeUsefulnessSummary({ name: "Lummus Park", description: "Go for a beachfront park between the Atlantic Ocean and Ocean Drive, with a playground and public restrooms. Use the paved paths for walking or biking along the beachfront park.", lat: 25.78, lng: -80.13 });
ok(item(lummus, "parking") && item(lummus, "parking").text === PINS, `Lummus Park parking row is not a description sentence (got ${JSON.stringify(item(lummus, "parking"))})`);
const typhoon = placeUsefulnessSummary({ name: "Disney's Typhoon Lagoon Water Park", description: "Go for Miss Adventure Falls and Crush 'n' Gusher, try the surf pool, then slow down on Castaway Creek at this water park." });
ok(item(typhoon, "parking") === null, "water park copy with no coordinates yields no Parking row");
const lots = placeUsefulnessSummary({ name: "Taco Spot", description: "A small taco counter. There are a lot of salsas to try." });
ok(item(lots, "parking") === null, "\"a lot of\" is not a parking fact");

// 2b. "park" followed by a preposition is still a noun without a verb context
// (live Bee Ridge Park copy after the first fix).
const beeRidge = placeUsefulnessSummary({ name: "Bee Ridge Park", description: "Families with kids and rec league players. A well-equipped community park for an actual activity, with lighted softball and sand volleyball. There is a park in the middle of the neighborhood.", lat: 27.3, lng: -82.5 });
ok(item(beeRidge, "parking") && item(beeRidge, "parking").text === PINS, `"community park for an activity" is not parking (got ${JSON.stringify(item(beeRidge, "parking"))})`);
const street = placeUsefulnessSummary({ name: "Corner Bistro", description: "A small French bistro. You can park on the street after 6 PM." });
ok(item(street, "parking") && /park on the street/.test(item(street, "parking").text), "\"you can park on the street\" still counts as parking");
const free = placeUsefulnessSummary({ name: "Pier Grill", description: "A grill on the pier. Guests park for free in the marina lot." });
ok(item(free, "parking") && /park for free/.test(item(free, "parking").text), "\"park for free\" still counts as parking");

// 3. Never the same sentence twice, even when truncation differs.
const matheson = placeUsefulnessSummary({ name: "Matheson Hammock Park and Marina", description: "Matheson Hammock Park was acquired in 1931 and named for Miami-Dade pioneer W.J. Matheson, with parking near the atoll pool." });
const mw = item(matheson, "whyAndWho");
const mp = item(matheson, "parking");
ok(!(mw && mp && mp.text.slice(0, 40) === mw.text.slice(0, 40)), "Parking never repeats the Why go sentence");

// 4. Positive controls: real parking and setting facts still show.
const museum = placeUsefulnessSummary({ name: "Bay Art Museum", description: "A waterfront art museum with rotating shows.", parkingNote: "Park in the free lot behind the museum; it fills by noon on weekends." });
ok(item(museum, "parking") && /free lot behind the museum/.test(item(museum, "parking").text), "a real parking note still shows");
const garage = placeUsefulnessSummary({ name: "Downtown Grill", description: "A downtown grill with a rooftop bar. Street parking is tight, so use the city garage on Main St." });
ok(item(garage, "parking") && /garage/.test(item(garage, "parking").text), "a parking sentence in the description still shows");
const aquarium = placeUsefulnessSummary({ name: "Sarasota Bay Aquarium", description: "Waterfront marine museum with shaded indoor aquarium galleries and outdoor bay views." });
ok(item(aquarium, "weatherNote") && item(aquarium, "weatherNote").text === "Includes both indoor and outdoor areas.", "indoor and outdoor setting still becomes a setting line");
const rain = placeUsefulnessSummary({ name: "Sea Breeze Cafe", description: "A beach cafe with ocean views.", watchOut: "The patio closes when it rains, so call ahead on stormy days." });
ok(item(rain, "weatherNote") && /patio closes/.test(item(rain, "weatherNote").text), "a real weather note still shows when the name also has a weather word");

// 5. Names with regex characters never throw.
let threw = false;
try { withoutPlaceName("Dave & Buster's (Orlando) has indoor games.", "Dave & Buster's (Orlando)"); placeUsefulnessSummary({ name: "C++ [Bar] *Lounge*?", description: "An indoor lounge." }); } catch { threw = true; }
ok(!threw, "place names with regex characters are escaped");
ok(withoutPlaceName("Heat Nightclub is loud.", "Heat Nightclub").trim() === "is loud.", "withoutPlaceName removes the name");

console.log(`test-place-usefulness-hints: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
