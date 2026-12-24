#!/usr/bin/env node
// scripts/test-landing-own-town-first.mjs — HERMETIC guard for the owner's
// out-of-town deduction on city pages (lib/landingTown.js, lib/landing.js
// rankLandingPool).
//
// 2026-12-24 (Grok, #ai-agent-handoffs): /things-to-do/sarasota opened on
// "#1 Kids Empire Bradenton" (wf_inventory ChIJA7aoMgAXw4gRdvEXDPTzHKg,
// locality "South Bradenton"). Owner rule the same day ("higher score first",
// "Globally"): every city page keeps ONE list, highest score first, and a
// place in another town loses a step past 8 miles, 0.2 from 10, 0.3 from 15, 0.4 past 25,
// inside the shown score.
//
// Asserted by CALLING the real ranker with fixture rows (no network, no DB).
// Each place's own score comes from a CONTROL run where every row is in
// Sarasota, so the deduction is measured, never assumed:
//   1. The tiers, on the stored 0-100 scale (shown /10), with the governed
//      law's flat 0.2 past 17 miles counted toward the tier, never on top.
//   2. In-town places keep exactly their score; nothing is dropped.
//   3. One list, highest first, and the chip is the sort key (shown == sorted).
//   4. Ranking the same rows twice never deducts twice.
//   5. Kids Empire Bradenton is read as Bradenton's and loses the near-town
//      setting; it can lead Sarasota only by outscoring every Sarasota place.
//   6. Town edge cases (island towns, Kona, water names, okina, CDPs).
//
// Red-proof (run by hand 2026-12-24 in CI): making otherTownOf return null
// fails sections 1 and 5.

import { join, dirname } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { otherTownOf, townText, outOfTownMinus, outOfTownExtraMinus, OUT_OF_TOWN_NEAR_MINUS, OUT_OF_TOWN_8MI_MINUS } from "../lib/landingTown.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const SARASOTA = { name: "Sarasota", state: "FL", lat: 27.3364, lng: -82.5307 };
const north = (mi) => SARASOTA.lat + mi / 69.05; // straight north of the centre point
const mk = (id, name, rating, reviews, locality, mi, extra = {}) => ({
  place_id: id, id, name, rating, userRatingCount: reviews, locality,
  types: ["tourist_attraction", "museum", "point_of_interest"], primaryType: "museum",
  location: { latitude: north(mi), longitude: SARASOTA.lng }, businessStatus: "OPERATIONAL", ...extra,
});

const landing = await loadComponent(join(ROOT, "lib/landing.js"), ROOT);
const run = async (rows) => (await landing.rankedForCenter("things-to-do", { ...SARASOTA }, { inventoryRows: rows }, "sarasota")) || [];
const byId = (list) => Object.fromEntries(list.map((p) => [p.id, p]));

// ── 1-3. Tiers, in-town untouched, one list highest first ──
const rows = [
  mk("fx-in-2", "Ringling Fixture", 4.8, 9000, "Sarasota", 2),
  mk("fx-in-20", "Far Sarasota Fixture", 4.8, 9000, "Fruitville", 20),
  mk("fx-out-5", "Bradenton Five", 4.8, 9000, "South Bradenton", 5),
  mk("fx-out-9", "Bradenton Nine", 4.8, 9000, "South Bradenton", 9),
  mk("fx-out-12", "Bradenton Twelve", 4.8, 9000, "Bradenton", 12),
  mk("fx-out-16", "Bradenton Sixteen", 4.8, 9000, "Bradenton", 16),
  mk("fx-out-20", "Venice Twenty", 4.8, 9000, "Venice", 20),
  mk("fx-out-30", "Venice Thirty", 4.8, 9000, "Venice", 30),
];
const control = byId(await run(rows.map((r) => ({ ...r, locality: "Sarasota" }))));
const list = await run(rows);
const got = byId(list);
ok(list.length === rows.length, `every place is still listed (got ${list.length} of ${rows.length})`);
ok(Object.keys(control).length === rows.length, `fixture sanity: control lists all ${rows.length}`);
const minusOf = (id) => control[id] && got[id] ? control[id].governed_score - got[id].governed_score : NaN;
const expect = [
  ["fx-in-2", 0, "an in-town place keeps its score"],
  ["fx-in-20", 0, "an in-town place 20 mi out keeps the law's own 0.2 and nothing more"],
  ["fx-out-5", OUT_OF_TOWN_NEAR_MINUS, "another town within 8 mi loses the near-town setting"],
  ["fx-out-9", Math.max(OUT_OF_TOWN_8MI_MINUS, OUT_OF_TOWN_NEAR_MINUS), "another town past 8 mi loses the 8-mile setting"],
  ["fx-out-12", 2, "another town from 10 mi loses 0.2"],
  ["fx-out-16", 3, "another town from 15 mi loses 0.3"],
  ["fx-out-20", 1, "another town at 20 mi: 0.3 in all, the law's 0.2 past 17 counted toward it"],
  ["fx-out-30", 2, "another town past 25 mi: 0.4 in all, the law's 0.2 counted toward it"],
];
for (const [id, want, msg] of expect) ok(minusOf(id) === want, `${msg} (deducted ${minusOf(id)} on the 0-100 scale, expected ${want})`);
ok(got["fx-out-12"] && got["fx-out-12"].outOfTown === "Bradenton", "the Bradenton place is marked as Bradenton's");
ok(got["fx-out-20"] && got["fx-out-20"].outOfTown === "Venice", "the Venice place is marked as Venice's");
ok(got["fx-in-20"] && !got["fx-in-20"].outOfTown, "a Fruitville (unincorporated) place is Sarasota's own");
ok(list.every((p, i) => i === 0 || !(p.governed_score > list[i - 1].governed_score)), "one list, highest score first: no card outscores the card above it");
ok(list[0] && list[0].id === "fx-in-2", `the best-scored Sarasota place leads (got ${list[0] && list[0].name})`);

// The tier function itself.
ok(outOfTownMinus(8) === OUT_OF_TOWN_NEAR_MINUS && outOfTownMinus(8.01) === Math.max(OUT_OF_TOWN_8MI_MINUS, OUT_OF_TOWN_NEAR_MINUS) && outOfTownMinus(9.9) === Math.max(OUT_OF_TOWN_8MI_MINUS, OUT_OF_TOWN_NEAR_MINUS), "the 8-mile tier starts past 8 miles");
ok(OUT_OF_TOWN_8MI_MINUS >= 1, "the 8-mile tier is at least the smallest step a shown score can carry (0.1)");
ok(outOfTownMinus(10) === 2 && outOfTownMinus(14.9) === 2, "0.2 from 10 miles");
ok(outOfTownExtraMinus(20) === 1 && outOfTownExtraMinus(30) === 2 && outOfTownExtraMinus(12) === 2, "the law's 0.2 past 17 miles counts toward the tier, never on top");
ok(outOfTownMinus(15) === 3 && outOfTownMinus(25) === 3, "0.3 from 15 miles, through 25");
ok(outOfTownMinus(25.01) === 4 && outOfTownMinus(80) === 4, "0.4 past 25 miles");

// ── 4. Never deducted twice ──
const again = byId(await landing.rankedForCenter("things-to-do", { ...SARASOTA }, { inventoryRows: rows }, "sarasota"));
ok(rows.every((r) => again[r.id] && got[r.id] && again[r.id].governed_score === got[r.id].governed_score), "a second ranking gives the same scores");

// ── 5. Sarasota with the real Kids Empire Bradenton record ──
const KIDS_EMPIRE = "ChIJA7aoMgAXw4gRdvEXDPTzHKg";
const kids = { ...mk(KIDS_EMPIRE, "Kids Empire Bradenton", 5.0, 3200, "South Bradenton", 0, { types: ["amusement_center", "tourist_attraction"], primaryType: "amusement_center" }), location: { latitude: 27.4608329, longitude: -82.5684608 } };
const sarasotaRows = [
  mk("fx-ringling", "The John and Mable Ringling Museum of Art", 4.8, 9000, "Sarasota", 3),
  mk("fx-bayfront", "Bayfront Park", 4.8, 6000, "Sarasota", 0.3, { types: ["park", "tourist_attraction"], primaryType: "park" }),
  mk("fx-siesta-ws", "Siesta Key Watersports", 4.9, 1100, "South Sarasota", 4, { types: ["tourist_attraction"], primaryType: "tourist_attraction" }),
  mk("fx-mote", "Mote Marine Laboratory", 4.6, 12000, "Sarasota", 1, { types: ["aquarium", "tourist_attraction"], primaryType: "aquarium" }),
  mk("fx-evasive", "Evasive Escape Rooms", 4.9, 900, "Fruitville", 1, { types: ["amusement_center", "tourist_attraction"], primaryType: "amusement_center" }),
];
const sControl = byId(await run([{ ...kids, locality: "Sarasota" }, ...sarasotaRows]));
const sList = await run([kids, ...sarasotaRows]);
const k = sList.find((p) => p.id === KIDS_EMPIRE);
ok(k && k.outOfTown === "Bradenton", `Kids Empire Bradenton is read as Bradenton's (got ${k && k.outOfTown})`);
ok(k && sControl[KIDS_EMPIRE] && sControl[KIDS_EMPIRE].governed_score - k.governed_score === outOfTownExtraMinus(k.distMi), "it loses exactly the owner's deduction for its distance");
const bestHome = Math.max(...sList.filter((p) => !p.outOfTown).map((p) => p.governed_score));
ok(sList[0] && (!sList[0].outOfTown || sList[0].governed_score > bestHome), `/things-to-do/sarasota is led by a Sarasota place unless another town outscores every one after the deduction (led by ${sList[0] && sList[0].name})`);
for (const id of ["fx-evasive", "fx-siesta-ws"]) ok(sList.find((p) => p.id === id && !p.outOfTown), `${id} (Census place) stays Sarasota's own`);

// ── 6. Town edge cases ──
const AMI = { name: "Anna Maria Island" }, BRADENTON = { name: "Bradenton" }, KONA = { name: "Kailua-Kona" };
ok(otherTownOf({ locality: "Bradenton Beach" }, AMI) === null, "Bradenton Beach is on Anna Maria Island");
ok(otherTownOf({ locality: "Holmes Beach" }, AMI) === null, "Holmes Beach is on Anna Maria Island");
ok(otherTownOf({ locality: "Bradenton Beach" }, BRADENTON) === "Anna Maria Island", "on the Bradenton page, Bradenton Beach reads as the island, not Bradenton");
ok(otherTownOf({ locality: "Kailua" }, KONA) === null, "Kona's Census place 'Kailua' is Kona's own");
ok(otherTownOf({ name: "Tampa Bay Watch", locality: null }, SARASOTA) === null, "a water name ('Tampa Bay') is not a town");
ok(otherTownOf({ locality: "Miami Beach" }, { name: "Miami" }) === "Miami Beach", "Miami Beach is its own town on the Miami page");
ok(otherTownOf({ locality: "Kapaʻa" }, { name: "Lihue" }) === "Kapaa", "okina spellings match the covered town");
ok(otherTownOf({ name: "Kids Empire Bradenton", locality: "Sarasota" }, SARASOTA) === null, "a Sarasota record keeps a Bradenton-named place in Sarasota");
ok(otherTownOf({ name: "Some Museum", locality: "Fruitville" }, SARASOTA) === null, "an unknown Census place never counts as another town");
ok(otherTownOf({ postalCity: "Sarasota", locality: "South Bradenton" }, SARASOTA) === null, "a verified Sarasota mailing city wins");
ok(townText("Saint Augustine") === townText("St. Augustine"), "Saint and St. read the same");

// ── 7. The page says where an out-of-town card is ──
const page = readFileSync(join(ROOT, "lib/landingPage.js"), "utf8");
ok(/!p\.address && p\.outOfTown \? <p className="wf-cl-addr" data-landing-town="">In \{p\.outOfTown\}<\/p>/.test(page), "an out-of-town card says which town it is in");
ok(/faqLead\.outOfTown \? ` \(in \$\{faqLead\.outOfTown\}\)`/.test(page), "the FAQ never calls another town's place the best in the city without naming its town");

if (fail.length) {
  console.error(`✗ test-landing-own-town-first: ${fail.length} failure(s)\n  - ` + fail.join("\n  - "));
  process.exit(1);
}
console.log(`✓ test-landing-own-town-first: ${pass} checks (owner tiers 0.2/0.3/0.4 measured against a control run, shown == sorted, Sarasota fixture, town edge cases)`);
