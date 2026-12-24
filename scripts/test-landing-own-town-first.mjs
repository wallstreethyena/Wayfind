#!/usr/bin/env node
// scripts/test-landing-own-town-first.mjs — HERMETIC guard: a city page lists
// its own town first (lib/landingTown.js, lib/landing.js rankLandingPool).
//
// 2026-12-24 (Grok, #ai-agent-handoffs): /things-to-do/sarasota opened on
// "#1 Kids Empire Bradenton" (wf_inventory ChIJA7aoMgAXw4gRdvEXDPTzHKg,
// locality "South Bradenton", Manatee County), above the Ringling, Bayfront
// Park and Ca' d'Zan. The landing pool is a 17-mile box, so a neighboring
// town's perfect score could lead another city's page.
//
// Asserted by CALLING the real ranker with fixture rows (no network, no DB):
//   1. Sarasota: the Bradenton place is ranked, but after every Sarasota place,
//      and a CONTROL (same row, Sarasota locality) proves it would have led.
//   2. Unincorporated places ("Fruitville", "South Sarasota") stay in the
//      city's list: only a covered town named on the record demotes.
//   3. A small town is never emptied: every place survives, only the order moves.
//   4. otherTownOf edge cases (island towns, Kona, water names, okina).
//   5. The page renders the outOfTown places in their own "Nearby" list.
//
// Red-proof (run by hand 2026-12-24): making otherTownOf return null puts
// Kids Empire Bradenton back at #1 and sections 1 and 5 fail.

import { join, dirname } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { otherTownOf, townText } from "../lib/landingTown.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const SARASOTA = { name: "Sarasota", state: "FL", lat: 27.3364, lng: -82.5307 };
const ELLENTON = { name: "Ellenton", state: "FL", lat: 27.5217, lng: -82.5273 };
const mk = (id, name, rating, reviews, locality, lat, lng, extra = {}) => ({
  place_id: id, id, name, rating, userRatingCount: reviews, locality,
  types: ["tourist_attraction", "museum", "point_of_interest"], primaryType: "museum",
  location: { latitude: lat, longitude: lng }, businessStatus: "OPERATIONAL", ...extra,
});
const KIDS_EMPIRE = "ChIJA7aoMgAXw4gRdvEXDPTzHKg";
const bradenton = mk(KIDS_EMPIRE, "Kids Empire Bradenton", 5.0, 3200, "South Bradenton", 27.4608, -82.5685,
  { types: ["amusement_center", "tourist_attraction", "point_of_interest"], primaryType: "amusement_center" });
const sarasotaRows = [
  mk("fx-ringling", "The John and Mable Ringling Museum of Art", 4.8, 9000, "Sarasota", 27.3815, -82.5606),
  mk("fx-bayfront", "Bayfront Park", 4.8, 6000, "Sarasota", 27.3310, -82.5450, { types: ["park", "tourist_attraction"], primaryType: "park" }),
  mk("fx-cadzan", "Ca' d'Zan", 4.8, 3000, "Sarasota", 27.3840, -82.5640),
  mk("fx-evasive", "Evasive Escape Rooms", 4.9, 900, "Fruitville", 27.3371, -82.4699,
    { types: ["amusement_center", "tourist_attraction"], primaryType: "amusement_center" }),
  mk("fx-siesta-ws", "Siesta Key Watersports", 4.9, 1100, "South Sarasota", 27.2771, -82.5303,
    { types: ["tourist_attraction", "point_of_interest"], primaryType: "tourist_attraction" }),
  mk("fx-mote", "Mote Marine Laboratory", 4.6, 12000, "Sarasota", 27.3328, -82.5776, { types: ["aquarium", "tourist_attraction"], primaryType: "aquarium" }),
];

const landing = await loadComponent(join(ROOT, "lib/landing.js"), ROOT);
const run = async (cat, city, slug, rows) => (await landing.rankedForCenter(cat, { ...city }, { inventoryRows: rows }, slug)) || [];

// ── 1. Sarasota: Bradenton's place never leads, and is still listed ──
const list = await run("things-to-do", SARASOTA, "sarasota", [bradenton, ...sarasotaRows]);
const control = await run("things-to-do", SARASOTA, "sarasota", [{ ...bradenton, place_id: "fx-ctl", id: "fx-ctl", name: "Kids Empire", locality: "Sarasota" }, ...sarasotaRows]);
ok(control[0] && control[0].id === "fx-ctl", `CONTROL: the same row in Sarasota leads the list (got ${control[0] && control[0].name})`);
ok(list.length === sarasotaRows.length + 1, `every place is still listed (got ${list.length} of ${sarasotaRows.length + 1})`);
ok(list[0] && !list[0].outOfTown && list[0].id !== KIDS_EMPIRE, `/things-to-do/sarasota is led by a Sarasota place (got ${list[0] && list[0].name})`);
const kIdx = list.findIndex((p) => p.id === KIDS_EMPIRE);
ok(kIdx === list.length - 1, `Kids Empire Bradenton ranks after every Sarasota place (index ${kIdx} of ${list.length})`);
ok(list[kIdx] && list[kIdx].outOfTown === "Bradenton", `it is marked as Bradenton's (got ${list[kIdx] && list[kIdx].outOfTown})`);
const firstOut = list.findIndex((p) => p.outOfTown);
ok(firstOut === -1 || list.slice(firstOut).every((p) => p.outOfTown), "no city place sits below an out-of-town place");

// ── 2. Unincorporated / CDP places are the city's own ──
for (const id of ["fx-evasive", "fx-siesta-ws"]) {
  const p = list.find((r) => r.id === id);
  ok(p && !p.outOfTown, `${p && p.name} (${p && p.locality}) stays in Sarasota's own list`);
}

// ── 3. A small town is never emptied ──
const ellentonRows = [
  mk("fx-e1", "Bradenton Riverwalk", 4.7, 4000, "Bradenton", 27.4990, -82.5740, { types: ["park", "tourist_attraction"], primaryType: "park" }),
  mk("fx-e2", "Palmetto Historical Park", 4.7, 600, "Palmetto", 27.5210, -82.5720),
  mk("fx-e3", "Ellenton Premium Outlets Carousel", 4.5, 300, "Ellenton", 27.5200, -82.5280,
    { types: ["amusement_center", "tourist_attraction"], primaryType: "amusement_center" }),
  mk("fx-e4", "Gamble Plantation", 4.6, 1500, "Ellenton", 27.5220, -82.5270),
  mk("fx-e5", "Manatee Village Historical Park", 4.7, 900, "Bradenton", 27.4950, -82.5560),
];
const eList = await run("things-to-do", ELLENTON, "ellenton", ellentonRows);
ok(eList.length === ellentonRows.length, `Ellenton keeps all ${ellentonRows.length} places (got ${eList.length})`);
ok(eList.slice(0, 2).every((p) => p.locality === "Ellenton"), `Ellenton's own two places lead (got ${eList.slice(0, 2).map((p) => p.name).join(", ")})`);

// ── 4. otherTownOf edge cases ──
const AMI = { name: "Anna Maria Island" }, BRADENTON = { name: "Bradenton" }, KONA = { name: "Kailua-Kona" };
ok(otherTownOf({ locality: "Bradenton Beach" }, AMI) === null, "Bradenton Beach is on Anna Maria Island");
ok(otherTownOf({ locality: "Holmes Beach" }, AMI) === null, "Holmes Beach is on Anna Maria Island");
ok(otherTownOf({ locality: "Bradenton Beach" }, BRADENTON) === "Anna Maria Island", "on the Bradenton page, Bradenton Beach reads as the island, not Bradenton");
ok(otherTownOf({ locality: "Kailua" }, KONA) === null, "Kona's Census place 'Kailua' is Kona's own");
ok(otherTownOf({ name: "Tampa Bay Watch", locality: null }, SARASOTA) === null, "a water name ('Tampa Bay') is not a town");
ok(otherTownOf({ locality: "Miami Beach" }, { name: "Miami" }) === "Miami Beach", "Miami Beach is its own town on the Miami page");
ok(otherTownOf({ locality: "Kapaʻa" }, { name: "Lihue" }) === "Kapaa", "okina spellings match the covered town");
ok(otherTownOf({ name: "Kids Empire Bradenton", locality: "Sarasota" }, SARASOTA) === null, "a Sarasota record keeps a Bradenton-named place in Sarasota");
ok(otherTownOf({ name: "Some Museum", locality: "Fruitville" }, SARASOTA) === null, "an unknown Census place never demotes");
ok(otherTownOf({ postalCity: "Sarasota", locality: "South Bradenton" }, SARASOTA) === null, "a verified Sarasota mailing city wins");
ok(townText("Saint Augustine") === townText("St. Augustine"), "Saint and St. read the same");

// ── 5. The page draws out-of-town places in their own list ──
const page = readFileSync(join(ROOT, "lib/landingPage.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/const ownGroups = topLevel\.filter\(\(g\) => !\(g\.place && g\.place\.outOfTown\)\)/.test(page), "LandingPage splits the city's own places from outOfTown ones");
ok(/\{firstGroups\.map\(\(g, i\) => renderSlot\(g, i\)\)\}/.test(page), "the ranked list renders the city's own places first");
ok(/Nearby, outside \$\{city\.name\}/.test(page) && /nearbyGroups\.map\(\(g, i\) => renderSlot\(g, firstGroups\.length \+ i\)\)/.test(page), "out-of-town places render after, under 'Nearby, outside <city>', numbered on");

if (fail.length) {
  console.error(`✗ test-landing-own-town-first: ${fail.length} failure(s)\n  - ` + fail.join("\n  - "));
  process.exit(1);
}
console.log(`✓ test-landing-own-town-first: ${pass} checks (Sarasota fixture, small town, ${11} town edge cases, page split)`);
