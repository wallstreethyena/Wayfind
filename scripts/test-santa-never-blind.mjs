#!/usr/bin/env node
// scripts/test-santa-never-blind.mjs: Santa always has real places to offer, and never promises unconfirmed hours.
//
// Live 2026-12-24: "plan my Saturday" and "dinner tonight" found nothing in any city. Three causes, each called here:
//   1. a bundled `new URL(..., import.meta.url)` path hid Wayfind's own 500 places on the live site;
//   2. Google hours were refused at 21 days though they may be used for 30 and renew once a month;
//   3. a holiday turned every place "unknown", and "Christmas Day" was not read as a date.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { firstPartyCall, getFirstPartyAtlasPlaces } from "../lib/plannerLocalInventory.js";
import { openStatusAt, plannerHoliday, sameDaySlots } from "../lib/plannerSameDay.js";
import { rankRecommendations, readAsk, STATUS_LABEL } from "../lib/plannerRecommend.js";
import { allergyNote, askedCraving, askedSubject, isRefusedPlace, isWrongKind, normalizeAskText, splitRefused, standingRefusals, statedAllergy, withoutRefused } from "../lib/plannerAsk.js";
import { outingForAsk, startsFreshPlan, updatePlannerOuting } from "../lib/plannerOuting.js";
import { parsePlannerDates, parsePlannerPreferences, townKmFrom } from "../lib/plannerParse.js";
import { normalizeGroundedCandidate } from "../lib/wayfindPlanner.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// 1. The file opens the way the live server opens it, and ships with the route.
const BUNDLED_READ = /readFileSync\(\s*new URL\(/;
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(BUNDLED_READ.test('readFileSync(new URL("../data/x.json", import.meta.url), "utf8")'), "control: the probe sees the broken form");
ok(getFirstPartyAtlasPlaces().length > 400, `Wayfind's own places load (${getFirstPartyAtlasPlaces().length})`);
const config = readFileSync("next.config.js", "utf8");
const traced = (route) => config.split("\n").find((line) => line.trim().startsWith(`"${route}":`)) || "";
for (const [file, route] of [["lib/plannerLocalInventory.js", "/api/planner"], ["lib/hoursFreshnessQueue.js", "/api/cron/inventory-refresh"]]) {
  const src = code(readFileSync(file, "utf8"));
  ok(!BUNDLED_READ.test(src) && !/import\.meta\.url/.test(src), `${file} never reads through a bundled URL`);
  const files = [...src.matchAll(/"(data\/[^"]+\.json)"/g)].map((m) => m[1]);
  ok(files.length > 0 && files.every((f) => traced(route).includes(`./${f}`)), `${route} ships every file ${file} reads`);
}
// Known readers: searchCards tries the working folder first; partnerRevenueEngine is outside the chat (see LESSONS 2026-12-24).
const stillBundled = readdirSync("lib").filter((f) => f.endsWith(".js") && /import\.meta\.url/.test(code(readFileSync(`lib/${f}`, "utf8"))) && /readFileSync/.test(code(readFileSync(`lib/${f}`, "utf8"))));
ok(stillBundled.every((f) => ["partnerRevenueEngine.js", "searchCards.js"].includes(f)), "no new lib file reads data through a bundled URL: " + stillBundled.join(", "));

// 2. Google hours hold until their 30 day expiry.
const week = (open, close) => [0, 1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: open, minute: 0 }, close: { day, hour: close, minute: 0 } }));
const SAT = "2026-12-26";
const google = (daysOld) => {
  const verified = Date.parse(`${SAT}T17:00:00Z`) - daysOld * 86400000;
  return { schema: 1, periods: week(11, 22), timezone: "America/New_York", source: "google_places", verifiedAt: new Date(verified).toISOString(), expiresAt: new Date(verified + 30 * 86400000).toISOString() };
};
const place = (id, extra = {}) => normalizeGroundedCandidate({ id, name: `Place ${id}`, lat: 27.33, lng: -82.53, rating: 4.6, reviews: 300, city: "Sarasota", businessStatus: "OPERATIONAL", primaryType: "restaurant", category: "restaurant", ...extra }, "owned_search");
const slotsFor = (hours, window = {}) => sameDaySlots({ ...place("g"), ownedHours: hours }, { date: SAT, earliestMinute: 17 * 60, timeZone: "America/New_York", ...window });
ok(slotsFor(google(5)).length > 0, "fresh Google hours plan");
ok(slotsFor(google(25)).length > 0, "25 day old Google hours still plan (the live bug)");
eq(slotsFor(google(31)), [], "expired Google hours never plan");

// 3. Holidays: offered on usual hours, always marked, never open, never when listed closed.
const own = (extra = {}) => ({ schema: 1, periods: week(11, 22), timezone: "America/New_York", source: "wayfind_editorial_hours", verifiedAt: "2026-12-01T15:00:00Z", ...extra });
const XMAS = "2026-12-25", dinner = Date.parse("2026-12-25T23:00:00Z");
eq([plannerHoliday(XMAS), plannerHoliday("2026-12-31"), plannerHoliday(SAT)], ["Christmas Day", "New Year's Eve", null], "holidays by date");
eq(slotsFor(own(), { date: XMAS }), [], "a holiday with no listed hours is never confirmed");
ok(slotsFor(own(), { date: XMAS, usualHours: true }).length > 0, "its ordinary week is there when asked for as usual hours");
const closedXmas = own({ specialHours: [{ date: XMAS, closed: true }] });
eq(slotsFor(closedXmas, { date: XMAS, usualHours: true }), [], "a listed holiday closure is never offered");
eq([openStatusAt({ ...place("a"), ownedHours: own() }, dinner), openStatusAt({ ...place("a"), ownedHours: closedXmas }, dinner)], ["usual", "closed"], "usual is not open, closed is closed");
const area = { name: "Sarasota", lat: 27.3364, lng: -82.5307 };
const rank = (rows, extra = {}) => rankRecommendations(rows, { count: 3, subject: "dinner", nowMs: Date.parse("2026-12-24T22:00:00Z"), localHour: 17, origin: area, when: { when: "later" }, targetDate: XMAS, ...extra }).picks;
const xmasPicks = rank([{ ...place("open"), ownedHours: own() }, { ...place("shut"), ownedHours: closedXmas }]);
eq(xmasPicks.map((p) => [p.id, p.statusLabel]), [["open", STATUS_LABEL.usual]], "Christmas dinner: the usual hours place, marked; the closed one left out");
const lunchOnly = { ...place("cafe"), ownedHours: own({ periods: week(7, 15) }) };
eq(rank([lunchOnly, { ...place("open"), ownedHours: own() }], { targetDate: SAT }).map((p) => [p.id, p.statusLabel]), [["open", "Open Saturday"]], "a room that closes at 3 is not a dinner pick, and a known day says so");
const tonight = rank([{ ...place("open"), ownedHours: own() }], { when: { when: "tonight", hour: 19 }, targetDate: null, dayWindow: { date: "2026-12-24", earliestMinute: 17 * 60 + 10, tonight: true, timeZone: "America/New_York" } });
eq(tonight.map((p) => p.statusLabel), [STATUS_LABEL.usual], "Christmas Eve tonight: offered, never as open");

// Every kind of place gets its own words on a holiday (Skynet, 2026-12-24: all of these read "Usual hours, call first").
const special = own({ specialHours: [{ date: XMAS, periods: [{ open: { day: 5, hour: 12, minute: 0 }, close: { day: 5, hour: 21, minute: 0 } }] }] });
const mixed = rank([{ ...place("weekly"), ownedHours: own() }, { ...place("special"), ownedHours: special }, place("hourless"), { ...place("shut"), ownedHours: closedXmas }]);
eq(Object.fromEntries(mixed.map((p) => [p.id, p.statusLabel])), { special: "Open Christmas Day", weekly: STATUS_LABEL.usual, hourless: STATUS_LABEL.later }, "confirmed holiday hours, ordinary week and no hours each say what is true");
eq(mixed[0].id, "special", "the place that confirmed its holiday hours comes first");
const concert = normalizeGroundedCandidate({ id: "event:carols", event_id: "carols", name: "Carols concert dinner restaurant", itemType: "event", start_date: XMAS, end_date: XMAS, start_time: "7:00 PM", city: "Sarasota", lat: 27.33, lng: -82.53, category: "restaurant" }, "curated_events");
eq(rank([concert], { subject: "fun" }).map((p) => [p.id, p.statusLabel]), [["event:carols", STATUS_LABEL.later]], "a dated event never reads as usual hours");

// "Call first" comes with a number, and only one Wayfind holds.
const withPhone = getFirstPartyAtlasPlaces().find((row) => row.phone);
ok(/^tel:\+1\d{10}$/.test(firstPartyCall(withPhone.id).href) && /^\(\d{3}\) \d{3}-\d{4}$/.test(firstPartyCall(withPhone.id).label), "a held number is dialable");
eq([firstPartyCall("ChIJ_not_ours"), firstPartyCall(null)], [null, null], "no number is made up");

// 4. The words people type this week.
const days = (t) => parsePlannerDates(t, "2026-12-24").days;
eq([days("what is open on Christmas Day"), days("anything open on christmas?"), days("dinner new year’s eve"), days("brunch on new years day")], [["2026-12-25"], ["2026-12-25"], ["2026-12-31"], ["2027-01-01"]], "holiday names are dates");
eq(days("open for christmas lights"), [], "Christmas lights name a theme, not a day");
eq(["what is open tomorrow for dinner", "anything open on christmas?", "plan a day with places open late", "I am open to ideas for a trip"].map((t) => readAsk(t, { plannerIntent: true }).kind), ["picks", "picks", "plan", "plan"], "what is open wants places; a plan still wants a plan");

// 5. A place with a town and no map point is judged by its town.
ok(townKmFrom("Sarasota", { lat: 27.0998, lng: -82.4543 }) > 16 && townKmFrom("Nowhere", area) === null, "town distance");
const noPoint = { lat: null, lng: null };
eq(rank([{ ...place("far", noPoint), city: "Tampa", ownedHours: own() }, { ...place("near", noPoint), ownedHours: own() }], { targetDate: SAT }).map((p) => [p.id, p.distanceMi]), [["near", null]], "a Tampa place without a point is not a Sarasota pick, and no distance is made up");

// 6. "Not X" never reads as X, and an allergy is never ignored (hard message run 2026-12-24).
const heard = (t) => [askedSubject(t)?.key || null, askedCraving(t)?.key || null, splitRefused(t).refused.map((k) => k.key)];
eq(heard("something fun but not the beach"), ["fun", null, ["beach"]], "not the beach");
eq(heard("anything to do tonight thats not a bar"), ["fun", null, ["bars"]], "not a bar");
eq(heard("not seafood, something else for dinner"), ["dinner", null, ["seafood"]], "not seafood rules out seafood, not every restaurant");
eq(heard("actually forget food, what can the kids do inside on saturday"), ["fun", null, ["food"]], "forget food");
eq(["why not dinner", "dont forget dessert", "a restaurant not far from the beach", "no reservations, just lunch"].map((t) => splitRefused(t).refused.length), [0, 0, 0, 0], "controls: these are asks, not refusals");
eq([askedSubject("beach day")?.key, askedCraving("seafood tonight")?.key], ["beach", "seafood"], "controls: a plain ask still reads");
eq(parsePlannerPreferences("forget food, something indoors").interests, ["indoors"], "a refused kind is not an interest");
const seafood = splitRefused("not seafood").refused;
eq([{ name: "Dry Dock", primaryType: "seafood_restaurant" }, { name: "Trattoria", primaryType: "italian_restaurant" }].map((c) => isRefusedPlace(c, seafood)), [true, false], "only the refused kind is left out");
const ours = (name) => getFirstPartyAtlasPlaces().find((row) => row.name.startsWith(name) && row.city === "Sarasota");
ok(isRefusedPlace(ours("Captain Brian"), splitRefused("shellfish allergy").refused), "a grouper house that never says seafood in its name is still left out");
eq([isWrongKind(ours("Best Buy"), "fun"), isWrongKind(ours("Publix"), "breakfast"), isWrongKind(ours("Arcade Monsters"), "dinner"), isWrongKind(ours("Livingston"), "fun"), isWrongKind(ours("Boca"), "dinner"), isWrongKind(ours("Macy"), "fun", "somewhere to shop")], [true, true, true, false, false, false], "shops, groceries and arcades answer the asks they fit");
eq([isWrongKind({ name: "Loaded Cannon Distillery", category: "attractions" }, "fun", "what can the kids do"), isWrongKind({ name: "Loaded Cannon Distillery", category: "attractions" }, "fun", "date night")], [true, false], "no distillery for kids");
eq(isRefusedPlace({ name: "Any Diner", primaryType: "restaurant" }, splitRefused("not brunch").refused), false, "a refused meal does not empty the food list");
eq(["my wife is allergic to shellfish", "peanut allergy, thai food", "allergic to nuts and dairy", "gluten free pizza", "no food allergies", "I am not allergic to fish", "free things to do"].map(statedAllergy), ["shellfish", "peanuts", "nuts and dairy", "gluten", null, null, null], "allergies read, denials and controls not");
eq(splitRefused("shrimp allergy, dinner").refused.map((k) => k.key), ["seafood"], "a shellfish allergy never leads to a seafood house");
ok(/can't check a kitchen for shellfish/.test(allergyNote("shellfish")) && allergyNote(null) === "", "Santa says what he cannot check");
eq([days(normalizeAskText("breakfast tmrw")), days(normalizeAskText("dinner tonite"))], [["2026-12-25"], ["2026-12-24"]], "phone spellings of tomorrow and tonight");

// 7. The live run of 2026-12-25: five answers that only broke in a real thread.
eq(withoutRefused({ kind: "picks", subject: "bars" }, ["beaches", "family"], splitRefused("not a bar, and not the beach").refused), { ask: { kind: "picks", subject: "fun" }, facets: ["family"] }, "words from the model never search for what was refused");
const held = (...turns) => standingRefusals(turns).map((k) => k.key);
eq([held("not the beach", "plan my saturday"), held("not the beach", "ok a beach day sunday"), held("forget food, something fun", "plan my saturday"), held("forget food")], [["beach"], [], [], ["food"]], "a refusal holds until they ask for it again");
eq(withoutRefused({ kind: "picks", subject: "fun" }, ["category:nightlife", "beach"], splitRefused("not a bar").refused).facets, ["beach"], "bars take night out filters with them");
const beachy = updatePlannerOuting(null, "beach day in Sarasota", { today: "2026-12-25" });
eq([beachy.preferences.interests, updatePlannerOuting(beachy, "something fun but not the beach", { today: "2026-12-25" }).preferences.interests], [["beach"], []], "a refused kind leaves the memory of the outing");
ok(isRefusedPlace({ name: "Utamaro", primaryType: "sushi_restaurant" }, splitRefused("shellfish allergy").refused), "no sushi bar for a shellfish allergy");
eq(["where can we eat saturday night", "coffee tonight", "where can we eat"].map((t) => isWrongKind({ name: "Hashtag", primaryType: "coffee_shop" }, "food", t)), [true, false, false], "a coffee counter is not an evening meal, unless they asked for coffee");
const saturday = { city: "Sarasota", startDate: "2026-12-26", endDate: "2026-12-26" };
eq(["whats open tonight for dinner", "dinner on sunday", "dinner ideas"].map((t) => outingForAsk(saturday, t, "2026-12-25").startDate), ["2026-12-25", "2026-12-27", "2026-12-26"], "a day in the message wins over the open plan's day");
eq(["plan my day on sunday in Venice", "plan my sunday", "plan my saturday", "add dinner to my plan on sunday", "make it cheaper", "ok make that a plan with something before dinner"].map((t) => startsFreshPlan(t, saturday, "2026-12-25")), [true, true, false, false, false, false], "another town or day is another plan; edits stay edits");

ok(!/\(\?<[=!]/.test(code(readFileSync("lib/plannerAsk.js", "utf8"))), "no lookbehind in a file the browser loads: older iPhones cannot parse it");

console.log(`test-santa-never-blind: OK (${count} assertions)`);
