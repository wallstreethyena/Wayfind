#!/usr/bin/env node
// scripts/test-new-years-parity.mjs — locks the Christmas page features carried
// onto /new-years-in-florida (owner 2026-12-01: "the new year page needs to look
// more like the christmas page in functionality"):
//   1. When to go tabs from each listing's own start time (never a guessed time)
//   2. Remind me facts only for listings with their own /florida-events page
//   3. Nearest first order that uses only exact pins
//   4. My New Year's plan: share link, vote key, vote route, middleware guard
//   5. The host (Santa) on the hub, its button and dock copy
//   6. Plan my day, the weekly email signup, promo slot and field vitals on the page
import { readFileSync } from "node:fs";
import { nyeDaypart, nyeDaypartCounts, withNyeRowExtras } from "../lib/newYearsEveExtras.js";
import { exactFloridaPin, nyeNearOrder } from "../lib/newYearsEveNear.js";
import { nyePlanItems, nyePlanKey } from "../lib/newYearsEvePlan.js";
import { christmasPlanKey } from "../lib/christmasPlan.js";
import { isNewYearsPath, santaDockOnPath, pickCharacter, santaSeasonOpen } from "../app/components/companionCharacter.js";

let n = 0;
function ok(cond, msg) {
  n++;
  if (!cond) { console.error("test-new-years-parity: FAIL — " + msg); process.exit(1); }
}
const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

// 1. Part of the day.
ok(nyeDaypart("09:30") === "day" && nyeDaypart("12:00") === "day" && nyeDaypart("16:59") === "day", "morning and afternoon starts are daytime");
ok(nyeDaypart("17:00") === "evening" && nyeDaypart("20:59") === "evening", "5 PM to 9 PM is evening");
ok(nyeDaypart("21:00") === "late" && nyeDaypart("23:30") === "late" && nyeDaypart("00:00") === "late" && nyeDaypart("01:00") === "late", "9 PM on and after midnight is the midnight countdown");
ok(nyeDaypart(null) === null && nyeDaypart("") === null && nyeDaypart("TBA") === null && nyeDaypart("25:00") === null, "an unknown or invalid time is never filed under a guessed part of the day");

// 2. Row extras, matched by id (never position).
const cards = [
  { id: "a", name: "Downtown Countdown", time: "16:30", date: "2026-12-31", city: "Fort Lauderdale", venue: "Downtown", detailHref: "/florida-events/downtown-countdown-fort-lauderdale-2026", slug: "downtown-countdown-fort-lauderdale-2026" },
  { id: "b", name: "Ticketed party", time: "21:00", city: "Tampa", venue: "Arena", detailHref: null },
  { id: "c", name: "No time yet", time: null, date: "2026-12-31", city: "Miami", detailHref: "/florida-events/no-time-yet-2026" },
  { id: "d", name: "Organizer page", time: "19:00", date: "2026-12-31", city: "Naples", detailHref: "https://example.org/nye" },
];
const rows = [{ id: "d" }, { id: "c" }, { id: "b" }, { id: "a" }, { id: "zz" }];
const out = withNyeRowExtras(rows, cards, { today: "2026-12-01" });
const by = Object.fromEntries(out.map((r) => [r.id, r]));
ok(by.a.time === "16:30" && by.a.daypart === "day" && by.b.daypart === "late" && by.d.daypart === "evening", "time and part of the day come from the matching listing");
ok(by.c.time === null && by.c.daypart === null && by.zz.time === null && by.zz.daypart === null, "a listing with no time, or no match, gets no part of the day");
ok(by.a.remind && by.a.remind.slug === "downtown-countdown-fort-lauderdale-2026" && by.a.remind.start_date === "2026-12-31" && by.a.remind.start_time === "16:30", "a listing with its own event page gets Remind me facts");
ok(!by.b.remind && !by.d.remind && !by.zz.remind, "ticket only and organizer only listings get no Remind me button");
const past = withNyeRowExtras(rows, cards, { today: "2027-01-02" });
ok(past.every((r) => !r.remind), "no reminder once the night has passed");
const counts = nyeDaypartCounts(out);
ok(counts.all === 5 && counts.day === 1 && counts.evening === 1 && counts.late === 1, "tab counts add up from the rows");

// 3. Nearest first.
const near = [
  { id: "t1", regionId: "tampa-bay", lat: 27.95, lng: -82.46 },
  { id: "m1", regionId: "miami", lat: 25.77, lng: -80.19 },
  { id: "t0", regionId: "tampa-bay", lat: null, lng: null },
  { id: "o1", regionId: "orlando", lat: 28.54, lng: -81.38 },
  { id: "x1", regionId: "tampa-bay", lat: 40.7, lng: -74.0 },
];
const fromStPete = nyeNearOrder(near, { lat: "27.77", lng: "-82.64" }).map((r) => r.id);
ok(fromStPete[0] === "t1" && fromStPete.indexOf("t0") < fromStPete.indexOf("o1") && fromStPete.indexOf("o1") < fromStPete.indexOf("m1"), "the visitor's area comes first, pinned before unpinned, then the rest by distance");
ok(!exactFloridaPin(near[4]) && !exactFloridaPin(near[2]) && exactFloridaPin(near[0]), "only a listing's own Florida pin counts; no pin is guessed");
ok(nyeNearOrder(near, null) === near && nyeNearOrder(near, { lat: "x", lng: 1 }) === near, "without a location the order is unchanged");

// 4. Plan, votes, guard.
ok(nyePlanKey(["b", "a"]) === nyePlanKey("a,b") && /^[a-f0-9]{16}$/.test(nyePlanKey("a,b")), "the plan key is stable and order free");
ok(nyePlanKey("a,b") !== christmasPlanKey("a,b"), "a New Year's plan never shares a tally with a Christmas plan");
ok(nyePlanItems(cards, "c,nope,a,a,<x>").map((c) => c.id).join(",") === "c,a", "unknown, duplicate and malformed ids are dropped; order kept");
ok(nyePlanItems(cards, Array.from({ length: 30 }, (_, i) => "a" + i).join(",")).length === 0, "a plan of unknown ids holds nothing");
const route = read("app/api/new-years/plan-votes/route.js");
ok(/nyePageModel\(/.test(route) && /nyePlanItems\(/.test(route) && /nyePlanKey\(/.test(route) && /!ids\.includes\(item\)/.test(route), "the vote route checks the plan and the item against the real listings");
const mw = read("middleware.js");
ok(/"\/api\/new-years\/plan-votes"/.test(mw) && /path === "\/api\/new-years\/plan-votes" \? PLAN_VOTES_RL/.test(mw), "the vote route is same origin guarded with its own per IP limit");
const plan = read("app/components/NewYearsPlan.js");
ok(/\/new-years-in-florida\?plan=/.test(plan) && /useSavedContentIds\("event"\)/.test(plan) && /\/api\/new-years\/plan-votes/.test(plan) && /json\.available === true/.test(plan), "the plan uses the heart saves, shares a ?plan= link and shows votes only when available");

// 5. Host.
ok(isNewYearsPath("/new-years-in-florida") && isNewYearsPath("/new-years-in-florida/tampa-bay/") && !isNewYearsPath("/new-years-in-florida-x"), "the New Year's path test is exact");
ok(santaDockOnPath("/new-years-in-florida") && santaDockOnPath("/new-years-in-florida/orlando") && !santaDockOnPath("/guides/florida-new-years-eve-2026"), "the host is on the hub and its area pages, not on other guides");
ok(pickCharacter("/new-years-in-florida", "2026-12-31") === "santa" && santaSeasonOpen("2026-12-31") && santaSeasonOpen("2027-01-01"), "Santa hosts the hub through Jan 1");
const ask = read("app/components/NewYearsAskSanta.js");
const hubSrc = read("app/new-years-in-florida/page.js");
ok(/wf:boo-open/.test(ask) && /santaHosts = santaSeasonOpen\(model\.today\) && pickCharacter\(NYE_HUB_PATH, model\.today\) === "santa"/.test(hubSrc) && /\{santaHosts \? <NewYearsAskSanta/.test(hubSrc), "the Ask Santa button opens the companion and renders only while his season is open");
const dock = read("app/components/SantaDock.js");
ok(/isNewYearsPath\(path\)\)\s*\{\s*return \{ kind: "ask", label: "Get 3 New Year's picks"/.test(dock) && /dest: "santa-finder"/.test(dock), "the dock asks the finder for New Year's picks on the hub");

// 6. Page and browse wiring.
const hub = read("app/new-years-in-florida/page.js");
for (const [rx, what] of [
  [/<NewYearsAskSanta[\s/>]/, "the Ask Santa button"],
  [/withNyeRowExtras\(/, "the row extras"],
  [/<NewsletterSignup source="new-years"/, "the weekly email signup"],
  [/<HolidayPromoSlot surface="new-years-in-florida"/, "the holiday promo slot"],
  [/href="\/plan-my-day"/, "the Plan my day link"],
  [/<FieldVitals\s*\/>/, "field vitals"],
]) ok(rx.test(hub), "the hub renders " + what);
const browse = read("app/components/NewYearsHolidayBrowse.js");
ok(/<NewYearsPlan rows=\{rows\}/.test(browse) && /aria-label="When to go"/.test(browse) && /useChristmasLocation\(/.test(browse) && /nyeNearOrder\(/.test(browse), "the browse shows the plan, the time tabs and nearest first");
ok(/for \(const key of URL_KEYS\) next\.delete\(key\)/.test(browse) && !/next\.set\("lat"/.test(browse), "only the filter keys are rewritten in the address and the visitor's location never is");

console.log(`test-new-years-parity: OK (${n} assertions)`);
