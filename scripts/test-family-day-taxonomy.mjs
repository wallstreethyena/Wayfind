import assert from "node:assert/strict";
import { mock } from "node:test";
import { FAMILY_DAY_RAILS, canonicalFamilyRailId, familyRailMatches, familyWeatherSafe, matchesFamilyFilters } from "../lib/familyDayTaxonomy.js";

// Exercise the reviewed evidence window without depending on the wall clock.
// Inside the current audit window of lib/familyDayEvidence.js (2026-12-23 batch: 12-23 to 2027-01-22);
// moves with each re-audit, like test-family-day-data's REF_MS.
mock.method(Date, "now", () => Date.parse("2027-01-05T12:00:00Z"));

assert.deepEqual(FAMILY_DAY_RAILS.map((rail) => rail.id), [
  "beach", "attractions", "water", "animals", "outdoors",
  "indoor", "active", "culture", "food",
]);
assert.equal(FAMILY_DAY_RAILS.find((rail) => rail.id === "indoor")?.title, "Museums, Indoor Play & Discovery");
assert.equal(canonicalFamilyRailId("space"), "indoor", "the former space endpoint remains an alias for the merged rail");
assert.ok(FAMILY_DAY_RAILS.every((rail) => rail.cats.every((cat) => ["beach", "attractions", "food", "shopping"].includes(cat))),
  "cats are physical wf_inventory categories");

const p = (name, primaryType, types = [], extra = {}) => ({ name, primaryType, types, ...extra });
assert.equal(familyRailMatches(p("Siesta Beach", "beach"), "beach"), true);
assert.equal(familyRailMatches(p("Theme Park", "amusement_park"), "attractions"), true);
assert.equal(familyRailMatches(p("The Florida Aquarium", "aquarium"), "animals"), true);
assert.equal(familyRailMatches(p("City Museum", "museum"), "indoor"), true);
assert.equal(familyRailMatches(p("Kennedy Space Center", "museum"), "indoor"), true,
  "the merged rail retains narrow space identity");
assert.equal(familyRailMatches(p("Florida Air Museum", "museum"), "indoor"), true,
  "the merged discovery rail retains a narrowly named aviation museum");
assert.equal(familyRailMatches(p("Kennedy Space Center", "museum"), "space"), true,
  "the legacy rail id resolves to the same merged inventory");
assert.equal(familyRailMatches(p("Beach House Grill", "restaurant", ["beach"]), "beach"), false,
  "a specific restaurant primary vetoes an incidental beach type and name");
assert.equal(familyRailMatches(p("Museum Hotel", "hotel", ["museum"]), "indoor"), false,
  "a hotel cannot enter through an incidental museum type");
assert.equal(familyRailMatches(p("Neighborhood Restaurant", "family_restaurant"), "food"), false,
  "ordinary restaurant dining is not automatically an outing");
assert.equal(familyRailMatches(p("Local Food Hall", "food_court"), "food"), true);
assert.equal(familyRailMatches(p("Saturday Market", "farmers_market"), "food"), true);
assert.equal(familyRailMatches(p("Sweet Stop", "ice_cream_shop"), "food"), true);
assert.equal(familyRailMatches(p("Sky Zone Trampoline Park", "amusement_park"), "active"), true,
  "a strongly named active venue specializes a broad amusement primary");
assert.equal(familyRailMatches(p("The Great Escape Room", "amusement_center", ["amusement_park"]), "active"), true,
  "an escape room is active play rather than a major attraction");
assert.equal(familyRailMatches(p("The Great Escape Room", "amusement_center", ["amusement_park"]), "attractions"), false);
assert.equal(familyRailMatches(p("The Bishop Museum of Science and Nature", "museum"), "indoor"), true,
  "museum-of-science wording enters the merged discovery rail");
assert.equal(familyRailMatches(p("Science Center Cafe", "restaurant", ["science_museum"]), "indoor"), false,
  "a discovery phrase and incidental type cannot override a specific restaurant identity");
assert.equal(familyRailMatches(p("Unconditional Surrender", "tourist_attraction", ["tourist_attraction", "park"]), "outdoors"), false,
  "an incidental park secondary type cannot turn a statue into an outdoors destination");
for (const adult of [
  p("Haulover Nude Beach", "beach"),
  p("Lake Baldwin Dog Park", "dog_park", ["park"]),
  p("Pass A Grille Dog Beach", "beach"),
  p("Fort De Soto Boat Ramp", "park", ["dog_park", "park"]),
  p("Axe Habits - Axe Throwing", "amusement_center"),
  p("Bananas' Axe Cabana", "amusement_center"),
]) assert.equal(FAMILY_DAY_RAILS.some((rail) => familyRailMatches(adult, rail.id)), false,
  `${adult.name} needs positive exact-ID family evidence`);

const wonderWorks = { id: "ChIJRdxzRk1-54gRJvqlZQbtpE4", name: "WonderWorks Orlando", primaryType: "tourist_attraction" };
assert.equal(familyRailMatches(wonderWorks, "attractions"), true);
assert.equal(familyRailMatches(wonderWorks, "indoor"), true, "verified exact-ID evidence may add a second rail");
assert.equal(matchesFamilyFilters(wonderWorks, { ages: "kid", weather: "indoor", cost: "ticketed" }), true,
  "verified all-ages evidence admits a specific requested age");
assert.equal(matchesFamilyFilters(wonderWorks, { logistics: ["parking", "height"] }), true);
// 2026-10-27 re-audit: WonderWorks' page states parking and height rules but not a stroller policy,
// so the stroller claim was withdrawn and a selected stroller filter must now fail (unknown, not false).
assert.equal(matchesFamilyFilters(wonderWorks, { logistics: "stroller" }), false, "an unstated stroller fact is unknown and fails the filter");
assert.equal(matchesFamilyFilters(wonderWorks, { logistics: "changing" }), false,
  "unknown evidence fails a selected filter");
assert.equal(matchesFamilyFilters(wonderWorks, { duration: "quick" }), false);
assert.equal(matchesFamilyFilters({ id: "unknown" }, {}), true, "no filters need no planning evidence");
assert.equal(matchesFamilyFilters({ id: "unknown" }, { ages: "kid" }), false,
  "a venue type or name never invents an age fact");
assert.equal(familyWeatherSafe(p("Indoor Play", "indoor_playground")), true);
assert.equal(familyWeatherSafe(p("Art Museum", "art_museum")), true);
assert.equal(familyWeatherSafe(p("The Bishop Museum of Science and Nature", "museum")), true,
  "explicit museum-of-science identity is safe during automatic indoor suppression");
assert.equal(familyWeatherSafe(p("Open Air Museum", "museum")), false, "a generic museum primary stays weather-unknown");
assert.equal(familyWeatherSafe(p("Aquarium", "aquarium")), false, "a non-indoor primary needs reviewed indoor evidence");

console.log("test-family-day-taxonomy: OK");
