#!/usr/bin/env node
// scripts/test-santa-smart-picks.mjs — Santa reads plain asks like a person would (owner 2026-12-01: asked
// "Something to eat mear by that is quick bite" from Parrish and got an 18.1 mile seafood restaurant first, a brunch
// room with no hours and a sit-down Italian place: "the intelligent definitely is not intelligent").
//
// Root causes locked here:
//   1. the Wayfind Score (stored 0 to 100) was ranked raw, so open now (+2), distance and weather could never move a
//      pick; it is read out of 10 now (qualityOutOfTen)
//   2. "quick bite" had no meaning; it is a subject ranked on quick-service identity (lib/quickService.js)
//   3. "near by" / "mear by" was not read as near; typos are fixed and near walks out in 5, 10, 15 mile rings
//   4. an unknown-hours place could fill a slot an open place should have had; confirmed open always comes first
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readAsk, askedModifiers, normalizeAskText, rankRecommendations, recommendReply, qualityOutOfTen, isQuickPick, choosePicks, STATUS_LABEL } from "../lib/plannerRecommend.js";
import { nearFoodIdentity, nearFoodRow, nearFoodRows } from "../lib/plannerNearFood.js";
import { openStatusAt, sameDaySlots } from "../lib/plannerSameDay.js";
import { buildGroundedCandidatePool, normalizeGroundedCandidate } from "../lib/wayfindPlanner.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// ---- 1. reading the words --------------------------------------------------------------------------------
const GABE = "Something to eat mear by that is quick bite";
eq(normalizeAskText(GABE), "Something to eat nearby that is quick bite", "mear by is near by");
eq(readAsk(GABE), { kind: "picks", count: 3, countGiven: false, subject: "quick" }, "Gabe's ask is three quick bites");
eq(askedModifiers(GABE), { near: true, cheap: false, quick: true, late: false }, "and it is a near ask");
eq(readAsk("grab and go lunch").subject, "quick", "grab and go lunch is quick");
eq(readAsk("quik bite neer me").subject, "quick", "typos still find quick");
eq(readAsk("quick coffee near me").subject, "coffee", "quick coffee stays coffee");
eq(readAsk("coffee near me").subject, "coffee", "coffee near me is coffee");
eq(readAsk("resturants in Sarasota").subject, "food", "a misspelled restaurant is still food");
eq(readAsk("a diner near me").subject, "food", "a real word (diner) is never rewritten");
ok(askedModifiers("cheap eats Sarasota").cheap && readAsk("cheap eats Sarasota").subject === "food", "cheap eats is cheap food");
ok(askedModifiers("food open late near me").late, "open late is late");
for (const t of ["near me", "nearby", "near by", "close by", "closest", "nearest", "around here", "close to me", "walking distance"]) {
  ok(askedModifiers(`tacos ${t}`).near, `"${t}" is near`);
}
ok(!askedModifiers("tacos in Tampa").near, "a named city is not near");

// ---- 2. the score scale ----------------------------------------------------------------------------------
eq(qualityOutOfTen({ wfScore: 88 }), 8.8, "a 0 to 100 score reads out of 10");
eq(qualityOutOfTen({ wfScore: 8.8 }), 8.8, "an out-of-10 score stays");
eq(qualityOutOfTen({ rating: 4.5 }), 9, "a rating doubles");
eq(qualityOutOfTen({ wfScore: null }), 6, "no score is neutral");

// ---- 3. quick-service identity ---------------------------------------------------------------------------
const P = (o) => ({ itemType: "place", hoursVerifiedAt: "2026-11-20T00:00:00Z", hoursSource: "google", ...o });
ok(isQuickPick(P({ name: "P J's Sandwich Shop", primaryType: "restaurant", tags: ["restaurant"] })), "a sandwich shop name is quick");
ok(isQuickPick(P({ name: "Chipotle", primaryType: "fast_food_restaurant", tags: ["fast_food_restaurant"] })), "fast food is quick");
ok(isQuickPick(P({ name: "Daily Grind", type: "coffee shop", tags: ["coffee shop"] })), "a coffee shop is quick");
ok(!isQuickPick(P({ name: "Tide Tables Restaurant and Marina", primaryType: "seafood_restaurant", tags: ["seafood_restaurant", "meal_takeaway"] })), "a sit-down seafood room with takeout is not quick");
ok(!isQuickPick(P({ name: "Restaurant iDalia", primaryType: "italian_restaurant", tags: ["italian_restaurant"] })), "a sit-down Italian room is not quick");
ok(!isQuickPick(P({ name: "Tacos Steakhouse", primaryType: "steak_house", tags: ["steak_house"] })), "a steakhouse is never quick");
ok(!isQuickPick(P({ name: "Rocco's Tacos & Tequila Bar", primaryType: "mexican_restaurant", tags: ["mexican_restaurant", "bar"] })), "a tacos and tequila bar is table service, not a quick bite (live Dec 1)");
ok(isQuickPick(P({ name: "Taqueria El Sol", primaryType: "mexican_restaurant", tags: ["mexican_restaurant"] })), "a taqueria is still quick");
ok(isQuickPick(P({ name: "Poke Bar", primaryType: "restaurant", tags: ["restaurant"] })), "a poke bar is a counter, still quick");
ok(isQuickPick(P({ name: "Brew Bar Coffee", primaryType: "coffee_shop", tags: ["coffee_shop"] })), "a quick primary type outranks a bar in the name");

// ---- 4. the Parrish case, end to end through the ranker --------------------------------------------------
// Tuesday Dec 1 2026, 12:58 PM Eastern, 69 and rainy: the moment in the owner's screenshot.
const NOW = Date.parse("2026-12-01T17:58:00Z");
const PARRISH = { name: "Parrish", lat: 27.587, lng: -82.425 };
const week = (span) => ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => `${d}: ${span}`);
const at = (mi) => ({ lat: PARRISH.lat + mi / 69, lng: PARRISH.lng });
const tide = P({ id: "tide", name: "Tide Tables Restaurant and Marina", primaryType: "seafood_restaurant", type: "seafood_restaurant", tags: ["seafood_restaurant", "restaurant"], wfScore: 92, weekdayDescriptions: week("11:00 AM – 9:00 PM"), ...at(18.1) });
const granary = P({ id: "granary", name: "The Granary Breakfast & Lunch Restaurant", primaryType: "brunch_restaurant", type: "brunch_restaurant", tags: ["brunch_restaurant"], wfScore: 90, weekdayDescriptions: null, hoursVerifiedAt: null, ...at(7.7) });
const idalia = P({ id: "idalia", name: "Restaurant iDalia", primaryType: "italian_restaurant", type: "italian_restaurant", tags: ["italian_restaurant"], wfScore: 89, weekdayDescriptions: null, hoursVerifiedAt: null, ...at(0.9) });
const sub = P({ id: "sub", name: "Parrish Subs & Deli", primaryType: "sandwich_shop", type: "sandwich_shop", tags: ["sandwich_shop"], wfScore: 84, weekdayDescriptions: week("10:00 AM – 8:00 PM"), ...at(1.2) });
const taco = P({ id: "taco", name: "Taqueria El Sol", primaryType: "mexican_restaurant", type: "mexican_restaurant", tags: ["mexican_restaurant"], wfScore: 86, weekdayDescriptions: week("11:00 AM – 9:00 PM"), ...at(3.4) });
const cafe = P({ id: "cafe", name: "Morning Cup", primaryType: "coffee_shop", type: "coffee_shop", tags: ["coffee_shop"], wfScore: 80, weekdayDescriptions: week("6:00 AM – 3:00 PM"), ...at(2.0) });
const farQuick = P({ id: "far", name: "Lakeside Burgers Drive-In", primaryType: "fast_food_restaurant", type: "fast_food_restaurant", tags: ["fast_food_restaurant"], wfScore: 95, weekdayDescriptions: week("10:00 AM – 10:00 PM"), ...at(14) });
const unknownQuick = P({ id: "unk", name: "Corner Bagels", primaryType: "bagel_shop", type: "bagel_shop", tags: ["bagel_shop"], wfScore: 93, weekdayDescriptions: null, hoursVerifiedAt: null, ...at(0.5) });
const closedQuick = P({ id: "shut", name: "Night Owl Donuts", primaryType: "donut_shop", type: "donut_shop", tags: ["donut_shop"], wfScore: 90, weekdayDescriptions: week("9:00 PM – 6:00 AM"), ...at(0.4) });
const pool = [tide, granary, idalia, sub, taco, cafe, farQuick, unknownQuick, closedQuick];
const opts = { count: 3, subject: "quick", nowMs: NOW, localHour: 12.97, origin: PARRISH, weather: { wet: true, tempF: 69, words: "rainy" }, near: true };
const quick = rankRecommendations(pool, opts);
eq(quick.picks.map((p) => p.id), ["sub", "cafe", "taco"], "three close, quick, open places, closest-weighted: " + quick.picks.map((p) => p.name).join(", "));
ok(quick.picks.every((p) => p.status === "open"), "every pick is confirmed open");
ok(quick.picks.every((p) => p.distanceMi <= 5), "every pick is within 5 miles");
ok(!quick.picks.some((p) => ["tide", "granary", "idalia"].includes(p.id)), "none of the three sit-down rooms from the screenshot");
ok(quick.picks.every((p) => /^Quick service, about \d+(\.\d)? mi away\.$/.test(p.fitReason)), "each card says it is quick and how far: " + quick.picks[0].fitReason);
eq(quick.closedSkipped, 1, "the overnight donut shop is skipped, never offered");
const reply = recommendReply({ picks: quick.picks, count: 3, countGiven: false, subject: "quick", areaLabel: "Parrish", localHour: 12.97, dayIndex: 2, weather: { tempF: 69, words: "rainy", wet: true }, near: true });
ok(reply.startsWith("Here are 3 quick bites near Parrish that are open now."), "the reply names quick bites: " + reply);
ok(!/leaned indoors/.test(reply), "food is indoors anyway, so no rain line about leaning indoors: " + reply);
ok(/All within 4 mi\./.test(reply), "and says how close they all are: " + reply);
ok(!/[—–]/.test(reply), "no dashes");

// Unknown hours fill only after confirmed open places run out, even when the unknown one is closer.
const thin = rankRecommendations([sub, unknownQuick, farQuick], opts);
eq(thin.picks.map((p) => p.id), ["sub", "far", "unk"], "confirmed open (even 14 mi) before unknown hours (0.5 mi)");
eq(thin.picks[2].statusLabel, STATUS_LABEL.unknown, "and unknown hours are said plainly");
// Nothing beyond 15 miles for a near ask.
eq(rankRecommendations([tide], { ...opts, subject: "food" }).picks.length, 0, "an 18 mile room is never 'near by'");
// A plain food ask with no near word: the scale fix alone stops the far room winning on score.
const plain = rankRecommendations([tide, sub, taco], { count: 1, subject: "food", nowMs: NOW, localHour: 12.97, origin: PARRISH });
ok(plain.picks[0].id !== "tide", "the 18 mile room no longer wins on a raw 0 to 100 score: " + plain.picks[0].name);

// choosePicks rings, directly.
const rows = [{ status: "unknown", km: 1 }, { status: "open", km: 20 }, { status: "open", km: 5 }, { status: "open", km: 12 }];
eq(choosePicks(rows, 3, { close: true }).map((r) => r.km), [5, 12, 20], "rings: 5 mi open, 10 mi open, 15 mi open, then unknown");
eq(choosePicks(rows, 4, { close: false }).map((r) => r.km), [20, 5, 12, 1], "any ask: confirmed before unknown, in score order");

// Cheap: a known pricey place is out, unknown price stays.
const pricey = { ...taco, id: "pricey", name: "Bistro Gold", primaryType: "restaurant", type: "restaurant", tags: ["restaurant"], priceNum: 4 };
eq(rankRecommendations([pricey, sub], { count: 2, subject: "food", nowMs: NOW, localHour: 12.97, origin: PARRISH, cheap: true }).picks.map((p) => p.id), ["sub"], "cheap leaves out a $$$$ room");
// Live Dec 1, "cheap eats Sarasota" returned Columbia and Cooper's Hawk: a $$ sit-down room is not cheap.
{
  const sitDown2 = { ...taco, id: "columbia", name: "Columbia Restaurant", primaryType: "spanish_restaurant", type: "spanish_restaurant", tags: ["spanish_restaurant"], priceNum: 2 };
  const sitDownUnknown = { ...taco, id: "aji", name: "Aji Peruvian", primaryType: "peruvian_restaurant", type: "peruvian_restaurant", tags: ["peruvian_restaurant"], priceNum: null };
  const onePound = { ...taco, id: "dollar", name: "Mama Rosa Kitchen", primaryType: "restaurant", type: "restaurant", tags: ["restaurant"], priceNum: 1 };
  const counter2 = { ...sub, id: "counter", priceNum: 2 };
  const got = rankRecommendations([sitDown2, sitDownUnknown, onePound, counter2], { count: 3, subject: "food", nowMs: NOW, localHour: 12.97, origin: PARRISH, cheap: true }).picks.map((p) => p.id).sort();
  eq(got, ["counter", "dollar"], "cheap keeps $ places and counter service, never a $$ or unpriced sit-down room");
  eq(rankRecommendations([sitDown2, onePound], { count: 2, subject: "food", nowMs: NOW, localHour: 12.97, origin: PARRISH }).picks.length, 2, "without cheap the sit-down room is still a pick");
}

// ---- 5. Wayfind's own food rows near the visitor ---------------------------------------------------------
const id = nearFoodIdentity({ quick: true });
ok(id({ name: "Parrish Subs", primaryType: "sandwich_shop", types: ["sandwich_shop"], reviews: 120 }), "a quick row with reviews is admitted");
ok(!id({ name: "Parrish Subs", primaryType: "sandwich_shop", types: ["sandwich_shop"], reviews: 3 }), "too few reviews is refused");
ok(!id({ name: "Publix", primaryType: "supermarket", types: ["supermarket", "deli", "bakery"], reviews: 900 }), "a supermarket with a deli counter is not a quick bite");
eq(nearFoodRow({ id: "x", name: "X", priceLevel: 1 }).priceNum, 1, "price level becomes priceNum");
eq(nearFoodRow({ id: "x", name: "X" }).detailHref, "/p/x", "and links to its Wayfind page");
eq(await nearFoodRows({ lat: 1, lng: 2 }, { fetchPool: async () => { throw new Error("down"); } }), [], "a failed read adds nothing and never throws");
eq(await nearFoodRows({ lat: 1, lng: 2 }, { fetchPool: () => new Promise(() => {}), deadlineMs: 20 }), [], "a slow read is cut off");
eq((await nearFoodRows({ lat: 1, lng: 2 }, { fetchPool: async (lat, lng, o) => ({ places: [{ id: "a", name: "A", priceLevel: 2, radius: o.radiusMi }] }) }))[0].radius, 15, "the read is 15 miles");

// ---- 5b. the words above the picks match the picks (live Dec 1: "coffee shops matching Coffee that are open now" over an unknown-hours pick)
{
  const mixed = [{ status: "open", distanceMi: 5.5 }, { status: "open", distanceMi: 13.9 }, { status: "unknown", distanceMi: 0.8 }];
  const said = recommendReply({ picks: mixed, count: 3, subject: "coffee", areaLabel: "Lakewood Ranch", localHour: 16.85, dayIndex: 2, facets: ["coffee"], near: true });
  ok(!/matching Coffee/i.test(said), "a facet that repeats the subject is not said");
  ok(!/that are open now/.test(said) && /2 are open now\./.test(said), "only the open ones are called open");
  const allOpen = recommendReply({ picks: mixed.slice(0, 2), count: 2, subject: "coffee", areaLabel: "Lakewood Ranch", localHour: 16.85, dayIndex: 2, near: true });
  ok(/coffee shops near Lakewood Ranch that are open now\./.test(allOpen), "when every pick is open the reply says so once");
}

// ---- 5c. date night (live Dec 1: "3 fun spots near St. Petersburg matching Date night", led by a poke counter)
{
  const said = recommendReply({ picks: [{ status: "open" }, { status: "open" }], count: 2, subject: "fun", areaLabel: "St. Petersburg", localHour: 16.9, dayIndex: 2, facets: ["datenight"] });
  ok(/^Here are 2 date night spots near St\. Petersburg that are open now\./.test(said), said);
  const counter = { ...sub, id: "poke", name: "Pacific Counter", primaryType: "restaurant", tags: ["restaurant"], experienceProfile: { facets: ["datenight"], subcategory: "quickbites" } };
  const room = { ...taco, id: "room", name: "Original Flavor 1889", primaryType: "italian_restaurant", type: "italian_restaurant", tags: ["italian_restaurant"], experienceProfile: { facets: ["datenight"] } };
  const got = rankRecommendations([counter, room], { count: 2, subject: "fun", nowMs: NOW, localHour: 18, origin: PARRISH, facets: ["datenight"] }).picks.map((p) => p.id);
  ok(!got.includes("poke") && got.includes("room"), "a counter is not a date night, the sit-down room is: " + got.join(","));
  // A breakfast or lunch room is not a date night either (live Dec 1, 7 PM: "Flip Breakfast and Lunch Crêperie").
  const brunch = { ...room, id: "flip", name: "Flip Breakfast and Lunch Crêperie & Waffles Café", primaryType: "breakfast_restaurant", type: "breakfast_restaurant", tags: ["breakfast_restaurant"], weekdayDescriptions: week("8:00 AM – 3:00 PM") };
  const bistro = { ...room, id: "bistro", name: "Brunch and Dinner Bistro", primaryType: "american_restaurant", type: "american_restaurant", tags: ["american_restaurant"], weekdayDescriptions: week("11:00 AM – 9:00 PM") };
  const unverified = { ...bistro, id: "unverified", name: "Unverified Brunch and Dinner Bistro", hoursVerifiedAt: null };
  const dateNight = { count: 3, subject: "fun", nowMs: NOW, localHour: 12.97, origin: PARRISH, facets: ["datenight"] };
  const evening = rankRecommendations([brunch, bistro, unverified, room], dateNight).picks.map((p) => p.id).sort();
  eq(evening, ["bistro", "room"], "a brunch name with confirmed dinner hours qualifies, while Flip and the unverified bistro do not");
  const lateTonight = { date: "2026-12-01", earliestMinute: 21 * 60 + 15, tonight: true, timeZone: "America/New_York" };
  eq(rankRecommendations([bistro], { ...dateNight, dayWindow: lateTonight }).picks, [], "confirmed dinner hours do not satisfy an explicit tonight request after closing");
  // Nothing found reads "date night spots", never "date night spots ... matching Date night".
  const none = recommendReply({ picks: [], count: 3, subject: "fun", areaLabel: "St. Petersburg", facets: ["datenight"] });
  ok(/date night spots near St\. Petersburg/.test(none) && !/matching/.test(none), none);
}

// ---- 5c2. a "tonight" remembered from an earlier turn (live Dec 1: "date night St Pete" after a tonight plan came back
// empty). Only a typed "tonight" requires a verified slot; a remembered one puts verified evening slots first.
{
  const periods = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ open: { day: d, hour: 17, minute: 0 }, close: { day: d, hour: 21, minute: 0 } }));
  const verified = { id: "bm", name: "Brick & Mortar", itemType: "place", lat: 27.771, lng: -82.641, primaryType: "american_restaurant", type: "american_restaurant", tags: ["american_restaurant"], experienceProfile: { facets: ["datenight"] },
    ownedHours: { schema: 1, periods, timezone: "America/New_York", source: "google_places", verifiedAt: "2026-12-01T16:10:43.538Z", specialHours: null, specialHoursUncertainty: "holiday_hours_may_differ" } };
  const unlisted = { id: "ir", name: "Il Ritorno", itemType: "place", lat: 27.7713, lng: -82.6396, primaryType: "italian_restaurant", type: "italian_restaurant", tags: ["italian_restaurant"], experienceProfile: { facets: ["datenight"] } };
  const at = Date.parse("2026-12-01T19:00:00-05:00");
  const window = { date: "2026-12-01", earliestMinute: 19 * 60 + 15, tonight: true, timeZone: "America/New_York" };
  const stPete = { name: "St. Petersburg", lat: 27.7676, lng: -82.6403 };
  const typed = rankRecommendations([unlisted, verified], { count: 3, subject: "fun", nowMs: at, localHour: 19, origin: stPete, facets: ["datenight"], dayWindow: window }).picks.map((p) => p.id);
  eq(typed, ["bm"], "a typed tonight keeps only places with a verified slot");
  const kept = rankRecommendations([unlisted, verified], { count: 3, subject: "fun", nowMs: at, localHour: 19, origin: stPete, facets: ["datenight"], dayWindow: window, dayWindowStrict: false }).picks;
  eq(kept.map((p) => p.id), ["bm", "ir"], "a remembered tonight keeps the unlisted room, after the verified one");
  ok(kept[1].status === "unknown", "the unlisted room still says its hours are not listed");
  ok(kept[0].status === "open" && kept[0].statusLabel === "Open now", "a place already open says Open now, not a later slot: " + kept[0].statusLabel);
  const lateOpener = { ...verified, id: "late", name: "Late Room", ownedHours: { ...verified.ownedHours, periods: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ open: { day: d, hour: 20, minute: 0 }, close: { day: d, hour: 23, minute: 0 } })) } };
  const opensLater = rankRecommendations([lateOpener], { count: 1, subject: "fun", nowMs: at, localHour: 19, origin: stPete, facets: ["datenight"], dayWindow: window }).picks[0];
  ok(opensLater && opensLater.statusLabel === "Open at 8:00 PM tonight", "a place that opens later tonight shows its first open slot: " + (opensLater && opensLater.statusLabel));
  // Late at night (live Dec 2, 10:09 PM: "dinner tonight in Sarasota" was empty): when no place has verified hours left,
  // the unlisted rooms come back, still saying their hours are not listed, and the reply says to call ahead.
  const lateAt = Date.parse("2026-12-01T22:09:00-05:00");
  const lateWindow = { date: "2026-12-01", earliestMinute: 22 * 60 + 15, tonight: true, timeZone: "America/New_York" };
  const lateRanked = rankRecommendations([unlisted, verified], { count: 3, subject: "fun", nowMs: lateAt, localHour: 22.15, origin: stPete, facets: ["datenight"], dayWindow: lateWindow });
  eq(lateRanked.picks.map((p) => p.id), ["ir"], "late at night the unlisted room comes back and the closed verified one stays out");
  ok(lateRanked.hoursFallback === true && lateRanked.picks[0].status === "unknown" && lateRanked.picks[0].statusLabel === "Hours not listed, check before you go", "the fallback still says hours are not listed");
  const lateReply = recommendReply({ picks: lateRanked.picks, count: 3, subject: "fun", areaLabel: "St. Petersburg", facets: ["datenight"], hoursFallback: lateRanked.hoursFallback });
  ok(/list hours for the rest of tonight, so call ahead/.test(lateReply) && !/couldn't find/.test(lateReply) && !/Open now/.test(lateReply), lateReply);
  ok(rankRecommendations([unlisted, verified], { count: 3, subject: "fun", nowMs: at, localHour: 19, origin: stPete, facets: ["datenight"], dayWindow: window }).hoursFallback === false, "no fallback while a verified place is open");
  // A 24 hour place at 11:30 PM has no slot left before midnight, yet it is open: it stays a real "Open now" pick.
  const allDay = { ...verified, id: "diner", name: "All Night Diner", ownedHours: { ...verified.ownedHours, periods: [{ open: { day: 0, hour: 0, minute: 0 } }] } };
  const nearMidnight = Date.parse("2026-12-01T23:30:00-05:00");
  const midnightWindow = { date: "2026-12-01", earliestMinute: 23 * 60 + 45, tonight: true, timeZone: "America/New_York" };
  const diner = rankRecommendations([unlisted, allDay], { count: 3, subject: "fun", nowMs: nearMidnight, localHour: 23.5, origin: stPete, facets: ["datenight"], dayWindow: midnightWindow });
  eq(diner.picks.map((p) => [p.id, p.statusLabel]), [["diner", "Open now"]], "a place open all night is an Open now pick near midnight, and the unlisted room stays held back");
}

// ---- 5d. "tonight" (live Dec 1: "dinner tonight near Lakewood Ranch" found nothing). Nearly every verified hours row
// carries the blanket note "holiday hours may differ"; that note alone must not hide a place on an ordinary day, while
// the actual holiday still gives no slot.
{
  const periods = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ open: { day: d, hour: 11, minute: 0 }, close: { day: d, hour: 22, minute: 0 } }));
  const place = { id: "pc", name: "Pizza Corner", itemType: "place", lat: 27.4, lng: -82.4, businessStatus: "OPERATIONAL", timezone: "America/New_York",
    ownedHours: { schema: 1, periods, timezone: "America/New_York", source: "wayfind_editorial_hours", verifiedAt: "2026-11-13T15:00:00.000Z", specialHours: null, specialHoursUncertainty: "holiday_hours_may_differ" } };
  const tonight = (date) => sameDaySlots(place, { date, earliestMinute: 17 * 60, tonight: true, timeZone: "America/New_York" });
  eq(tonight("2026-12-01").slice(0, 2), ["5:00 PM", "5:15 PM"], "an ordinary December evening has slots despite the blanket holiday note");
  eq(tonight("2026-12-25"), [], "Christmas Day still has none: holiday hours are not guessed");
  const { parsePlannerCity } = await import("../lib/plannerParse.js");
  for (const city of ["Delray Beach", "Coral Gables"]) {
    eq(parsePlannerCity("What can we do tonight in " + city + "?")?.name, city, "Planner keeps the requested town " + city);
  }
  const monday = { date: "2026-12-14", earliestMinute: 600, strictFuture: true };
  const fresh = { ...place, ownedHours: { ...place.ownedHours, verifiedAt: "2026-12-10T15:00:00Z" } };
  const meals = sameDaySlots({ ...fresh, id: "ChIJozcU6OzW2IgRhKNQIQPSOyI" }, monday);
  ok(meals.includes("12:00 PM") && meals.includes("5:30 PM") && !meals.includes("3:30 PM"), "Bar service is not dining room service");
  eq(sameDaySlots({ ...fresh, id: "ChIJCVywTNa30YgRQ_PtDEaS7AU" }, monday), [], "Conflicting Monday hours cannot establish a breakfast stop");
  const sunday = { date: "2026-12-13", earliestMinute: 600 };
  const late = { ...fresh, primaryType: "restaurant", ownedHours: { ...fresh.ownedHours, periods: [{ open: { day: 0, hour: 0, minute: 0 } }] } };
  const beforeMidnight = { ...sunday, earliestMinute: 23 * 60 + 30, tonight: true };
  const nightSlots = override => sameDaySlots({ ...late, ownedHours: { ...late.ownedHours, ...override } }, beforeMidnight);
  eq(nightSlots({}), ["11:30 PM", "11:45 PM"], "24-hour restaurant permits a visit past midnight but never tomorrow's start");
  const adjacent = [0, 1].map(day => ({ open: { day, hour: 0, minute: 0 }, close: { day: day + 1, hour: 0, minute: 0 } }));
  eq(nightSlots({ periods: adjacent }), ["11:30 PM", "11:45 PM"], "Adjacent midnight shifts also represent continuous service");
  eq(nightSlots({ periods: adjacent.slice(0, 1) }), [], "A midnight close with no next shift blocks an overnight visit");
  eq(nightSlots({ specialHours: [{ date: "2026-12-14", closed: true }] }), [], "Midnight closure rules out a visit spilling into Monday");
  eq(nightSlots({ expiresAt: "2026-12-14T00:04:00-05:00" }), [], "Hours must remain fresh through the overnight visit");
  eq(nightSlots({ periods: [{ open: { day: 0, hour: 18, minute: 0 }, close: { day: 1, hour: 0, minute: 10 } }] }), ["11:30 PM"], "Only visits completed before the overnight closing time fit");
  const kitchen = { ...late, id: "ChIJ8Z4uFAof2YgRNQ3POV23gps", name: "Narbona" };
  const mealTimes = sameDaySlots(kitchen, monday);
  ok(mealTimes.includes("1:45 PM") && !mealTimes.includes("2:00 PM") && !mealTimes.includes("3:30 PM")
    && !mealTimes.includes("4:00 PM") && mealTimes.includes("4:15 PM"), "Boca Raton meal visits must fit around coffee service");
  eq(openStatusAt(kitchen, Date.parse("2026-12-14T15:30:00-05:00")), "unknown", "A coffee break does not confirm a meal");
  ok(sameDaySlots({ ...kitchen, id: "other-branch" }, monday).includes("3:30 PM"), "Do not apply the Boca gap to another branch");
  for (const [id, name, primaryType] of [
    ["ChIJEWL8Xny42YgRk5gpLxCPgB4", "Anhinga Clay Studios, Inc.", "educational_institution"],
    ["studio", "Harbor Pottery Studio", "store"],
    ["class", "Ceramics Class", "educational_institution"],
    ["ChIJF8vI3TDD5ogRw0hoMr-TCYQ", "Broken Spoke Saloon", "bar"],
  ]) {
    const venue = { ...late, id, name, primaryType };
    eq(sameDaySlots(venue, monday), [], name + " needs dated activity evidence");
    eq(sameDaySlots(venue, beforeMidnight), [], name + " cannot use generic late hours");
    eq(openStatusAt(venue, Date.parse("2026-12-14T16:30:00-05:00")), "unknown", name + " cannot claim an open session");
    const event = { ...venue, itemType: "event", startDate: monday.date, endDate: monday.date,
      startTime: "4:30 PM", ticketed: true, ticketAvailabilityByDate: { [monday.date]: { "16:30": "available" } } };
    eq(sameDaySlots(event, monday), ["4:30 PM"], name + " still accepts a confirmed dated session");
  }
  ok(sameDaySlots({ ...late, name: "Clay Art Gallery", primaryType: "art_gallery" }, monday).includes("4:30 PM"),
    "A gallery visit is not a pottery class");
  ok(sameDaySlots({ ...late, name: "Broken Spoke Saloon", id: "other", primaryType: "bar" }, beforeMidnight).includes("11:30 PM"),
    "Seasonal restriction is specific to the Ormond Beach address");
  // Dec 14 audit. Test with deliberately broad regular hours to ensure the
  // schedule restrictions hold even when the usual weekly listing disagrees.
  const tuesday = { date: "2026-12-15", earliestMinute: 0, strictFuture: true };
  const louies = { ...late, id: "ChIJgw7NBdu20YgRE_2RzLU1mh0", name: "Louie's Backyard" };
  const partyDay = sameDaySlots(louies, tuesday);
  ok(partyDay.includes("12:30 PM") && !partyDay.includes("2:30 PM") && !partyDay.includes("5:00 PM"),
    "Louie's Dec 15 closure keeps lunch and excludes visits extending past 3 pm");
  ok(sameDaySlots(louies, monday).includes("5:00 PM"), "One private party cannot remove regular dinners on other dates");
  eq(openStatusAt(louies, Date.parse("2026-12-15T17:00:00-05:00")), "unknown", "Party night does not report dinner open");
  for (const [id, name, window, excluded, fits] of [
    ["ChIJ-ycoc58n5IgRUUeUpEXnf18", "Cornerstone Cafe", tuesday, "3:30 PM", "2:30 PM"],
    ["ChIJbWnt7-A53YgRNj4v3rHzv80", "Rogue Coffee", monday, "5:00 PM", "4:30 PM"],
  ]) {
    const cafe = { ...late, id, name, primaryType: "coffee_shop" };
    const slots = sameDaySlots(cafe, window);
    ok(slots.includes(fits) && !slots.includes(excluded), name + " uses overlapping service only");
    ok(sameDaySlots({ ...cafe, id: "other" }, window).includes(excluded), name + " restriction stays local");
  }
  const nightGarden = { ...late, id: "ChIJvytMCoHJ2YgRuwMqrSNLgg8", name: "Fairchild's Night at the Garden Miami", primaryType: "tourist_attraction" };
  eq(sameDaySlots(nightGarden, tuesday), [], "Fairchild day hours cannot prove a NightGarden session");
  ok(sameDaySlots({ ...nightGarden, id: "garden", name: "Fairchild Tropical Botanic Garden" }, tuesday).includes("2:00 PM"),
    "The regular garden remains eligible");
  const lightShow = { ...nightGarden, itemType: "event", startDate: tuesday.date, endDate: tuesday.date, ticketed: true, startTime: "6:00 PM" };
  eq(sameDaySlots(lightShow, tuesday), [], "Unconfirmed NightGarden inventory is not enough");
  eq(sameDaySlots({ ...lightShow, ticketAvailabilityByDate: { [tuesday.date]: { "18:00": "available" } } }, tuesday),
    ["6:00 PM"], "Dated, ticketed NightGarden event remains eligible");
  for (const branch of [
    { ...late, id: "gallery", city: "Sarasota", name: "Kira Lee Art Gallery", primaryType: "art_gallery" },
    { ...late, id: "ChIJZbMITYmj6IgRo6-VG7gzDtQ", name: "Brewing Thoughts", primaryType: "coffee_shop" },
  ]) {
    eq(sameDaySlots(branch, tuesday), [], branch.name + " needs branch-specific evidence");
    eq(openStatusAt(branch, Date.parse("2026-12-15T10:00:00-05:00")), "unknown", branch.name + " stays unconfirmed");
    const verified = { ...branch, ownedHours: { ...branch.ownedHours, verifiedAt: "2026-12-14T16:00:00Z", source: "manual_verified" } };
    ok(sameDaySlots(verified, tuesday).includes("10:00 AM"), branch.name + " accepts newer verified branch hours");
  }
  const crepe = { ...late, id: "ChIJu9GIB14Rw4gRKqXGM50QgA4" };
  eq(sameDaySlots(crepe, monday), [], "Holmes Beach crêperie closes Monday");
  ok(sameDaySlots(crepe, sunday).includes("12:30 PM"), "Sunday lunch still fits the crêperie shift");
  const top = { ...late, id: "ChIJ2-LhlIyj6IgRQ8m7dbD2M2I" };
  const dinner = sameDaySlots(top, sunday);
  ok(dinner.includes("4:00 PM") && dinner.includes("9:15 PM") && !dinner.includes("9:30 PM") && !dinner.includes("10:15 PM"),
    "The TOP needs time for dinner before the limited bar menu starts at 10 pm");
  ok(openStatusAt(top, Date.parse("2026-12-14T03:15:00Z")) !== "open", "Late bar hours cannot confirm dinner");
  for (const id of ["ChIJvdiEJyfi2IgR6_uH8RDc-54", "ChIJ6z7GtMbZ2IgR6cX0X7pWpxw"]) {
    const park = { ...late, id, name: "Beach Park", primaryType: "park", lat: 26.4, lng: -80.07 };
    const visits = sameDaySlots(park, sunday);
    ok(visits.includes("12:00 PM") && !visits.includes("5:30 PM") && !visits.includes("10:00 PM"),
      "Beach park visits end by local sunset even if the pier stays open: " + id);
    ok(openStatusAt(park, Date.parse("2026-12-14T03:15:00Z")) !== "open", "Pier hours do not verify the beach after dark");
  }
  // Dec 13 production audit: open doors did not imply a departure, room, or visitor pass.
  for (const strictFuture of [false, true]) {
    const window = { date: strictFuture ? "2026-12-14" : "2026-12-13", earliestMinute: 17 * 60, strictFuture };
    for (const [name, primaryType] of [
      ["Key West Ghost and Mysteries Tour", "tourist_attraction"],
      ["Venture Outdoors", "hiking_area"],
      ["L W Med Spa Massage", "massage_spa"],
      ["Game Show Battle Rooms - Orlando (The Pointe)", "amusement_center"],
      ["Activate Orlando (Pointe Orlando)", "adventure_sports_center"],
      ["Cloak & Dagger Escape Rooms & Axe Throwing", "amusement_center"],
      ["Winston Family YMCA", "community_center"],
      ["Bay Office", "boat_tour_agency"],
    ]) eq(sameDaySlots({ ...place, name, primaryType }, window), [], name + " needs more than opening hours, " + window.date);
    const tour = { ...place, name: "Ghost Tour", itemType: "event", startDate: window.date, endDate: window.date,
      startTime: "7:00 PM", ticketed: true };
    eq(sameDaySlots(tour, window), [], "tour without confirmed ticket inventory is skipped");
    eq(sameDaySlots({ ...tour, ticketAvailabilityByDate: { [window.date]: { "19:00": "available" } } }, window),
      ["7:00 PM"], "the dated, available tour may be offered at its actual departure");
  }
  const split = [{ open: { day: 1, hour: 10, minute: 1 }, close: { day: 1, hour: 11, minute: 10 } },
    { open: { day: 1, hour: 17, minute: 2 }, close: { day: 1, hour: 21, minute: 0 } }];
  const dining = { ...place, primaryType: "restaurant", tags: ["event_venue"],
    ownedHours: { ...place.ownedHours, periods: split, expiresAt: "2026-12-14T22:46:00Z" } };
  eq(sameDaySlots(dining, { date: "2026-12-14", earliestMinute: 0 }),
    ["10:15 AM", "10:30 AM", "5:15 PM", "5:30 PM", "5:45 PM"],
    "split shifts respect visit duration, quarter-hour rounding and evidence expiry");

}

// ---- 5e. the slot reads as words (live Dec 1: "Listed for 7:15 PM on 2026-12-01")
{
  const src = readFileSync(new URL("../lib/plannerRecommend.js", import.meta.url), "utf8");
  ok(src.includes('`Open at ${verifiedSlot} ${dayWindow.tonight ? "tonight" : "today"}`') && !src.includes("Listed for ${verifiedSlot}"), "a verified slot reads \"Open at 7:15 PM tonight\", never a raw date");
}

// ---- 5d. a guide's title is never a place's description ---------------------------------------------------
// Live Dec 3: Santa listed Columbia Restaurant with "The 6 Best Restaurants on St. Armands Circle" as its reason,
// because a search card's `line` (the guide it appears in) was read as the place's take.
{
  const GUIDE = "The 6 Best Restaurants on St. Armands Circle";
  const card = { id: "col", name: "Columbia Restaurant", lat: 27.3, lng: -82.57, kind: "place", primaryType: "spanish_restaurant", line: GUIDE };
  eq(normalizeGroundedCandidate(card, "owned_search").take, null, "a search card's guide title is not a take");
  const aka = { id: "ev", name: "Short", lat: 27.3, lng: -82.57, kind: "event", event_name: "Long event title", line: "Long event title" };
  ok(normalizeGroundedCandidate(aka, "owned_search").take !== "Long event title", "a search card's other name is not a take either");
  eq(normalizeGroundedCandidate({ id: "map1", name: "Map spot", lat: 27.3, lng: -82.57, line: "Sunset deck over the bay." }, "owned").take, "Sunset deck over the bay.", "another source's line can still be a take");
  const WHY = "Florida's oldest restaurant, on St. Armands Circle since 1959.";
  const pool = buildGroundedCandidatePool([
    { sourceKind: "owned_search", items: [card] },
    { sourceKind: "atlas_places", items: [{ id: "col", name: "Columbia Restaurant", lat: 27.3, lng: -82.57, why_go: WHY, category: "Restaurant" }] },
  ], { destination: { name: "Sarasota", lat: 27.33, lng: -82.53 }, maxRadiusKm: 40 });
  eq(pool.find((c) => c.id === "col")?.take, WHY, "the place keeps Wayfind's own description when a later source has one");
  const noon = Date.parse("2026-12-03T17:00:00Z");
  const picked = rankRecommendations([{ ...normalizeGroundedCandidate(card, "owned_search"), regularOpeningHours: null }], { count: 3, subject: "dinner", nowMs: noon, localHour: 12, origin: { name: "Sarasota", lat: 27.33, lng: -82.53 }, when: { when: "today" } }).picks;
  ok(picked.every((p) => p.fitReason !== GUIDE && p.take !== GUIDE), "Santa never shows the guide title as the reason");
}

// ---- 6. wiring -------------------------------------------------------------------------------------------
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const route = strip(readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8"));
ok(/const requestText = normalizeAskText\(routed\.text \|\| message\)/.test(route), "the route reads the typo-fixed words");
ok(/const partMods = askedModifiers\(message\)/.test(route) && /near: askedModifiers\(whole\)\.near/.test(route) && /const near = mods\.near;/.test(route), "near comes from the shared near reader (the whole message for a many-part ask)");
ok(/rankRecommendations\(pool, \{[\s\S]{0,500}?near: near \|\| Boolean\(anchor\), cheap: mods\.cheap, late: mods\.late, craving, \.\.\.extra \}\)/.test(route) && /let rankedRaw = rankWith\(candidates\)/.test(route), "the ranker gets near, cheap and late");
ok(/const cheapFood = !similar && subject\.food && mods\.cheap;/.test(route) && /\(cheapFood \? \["cheap eats"\] : \[\]\)/.test(route) && /const closeFood = !similar && Boolean\(subject\.food\);/.test(route), "a cheap food ask searches cheap eats and reads Wayfind's priced food rows (every food ask reads them since 2026-12-12)");
ok(route.includes("closedSkipped: ranked.closedSkipped, hoursFallback: ranked.hoursFallback, craving })"), "the reply hears when only unlisted places were left");
ok(/const saidDayPart = \/\\b\(tonight\|today\)\\b\/i\.exec\(whole\)/.test(route) && /dayWindowStrict: Boolean\(saidDayPart\)/.test(route), "only a typed tonight makes verified hours a must");
ok(route.includes('qs.toString()), { includePlannerHours: true })'), "Santa's searches carry verified hours on place cards");
ok(/closeFood \? nearFoodRows\(anchor \|\| area, \{ quick: Boolean\(subject\.quick\) \}\)/.test(route), "a close food ask reads Wayfind's own nearby food rows");

console.log(`test-santa-smart-picks: ${count} assertions passed`);
