// scripts/test-trending-time.mjs — locks the hour-aware trending ranking: a
// late-night list leans to things you can do now (dining/nightlife) over
// daytime-only spots (museums/beaches), the descriptors stay HONEST (never a
// claimed "open now"), and TrendingNowClient applies it.
import { readFileSync } from "fs";
import { timeScore, timeFit, rankByHour } from "../lib/trendingTime.js";
import { siteHourFloat, utcOffsetMinutesForTz } from "../lib/nowContext.js";
import { wayfindScore } from "../lib/wayfindScore.js";
import { computeTrendSignal } from "../lib/trendSignal.js";
import {
  attachBuzzHours, filterBuzzOpenNow, trendingDefaultSort, orderTrendingRows,
} from "../lib/trendingOpenNow.js";

let n = 0, failn = 0;
const ok = (c, m) => { n++; if (!c) { failn++; console.error("FAIL:", m); } };
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

// ── timeScore: night vs day ──
ok(timeScore("cocktail bar", 22) > timeScore("art museum", 22), "at 10pm a bar outranks a museum");
ok(timeScore("seafood restaurant", 20) > 1, "dinner spot boosted at 8pm");
ok(timeScore("beach park", 22) < 0.6, "an outdoor beach is damped at 10pm");
ok(timeScore("art museum", 11) > 1, "a museum is boosted midday");
ok(timeScore("nightclub", 11) < 0.6, "a nightclub is damped at 11am");
ok(timeScore("something unclassifiable", 11) === 1, "an unknown category stays neutral (never buried)");
ok(timeScore("brewery", 1) > 1, "nightlife window wraps past midnight (1am still active)");

// ── timeFit: honest, never a live open/closed claim ──
ok(timeFit("cocktail bar", 22) === "good right now", "in-window → 'good right now'");
ok(/^best at /.test(timeFit("art museum", 23)), "out-of-window → an honest 'best at …' hint");
ok(timeFit("unclassifiable", 11) === "", "unknown category → no hint");
for (const h of [0, 6, 12, 18, 23]) for (const c of ["bar", "museum", "beach", "restaurant"]) {
  ok(!/open now|is open|closed/i.test(timeFit(c, h)), `timeFit never claims a place is open/closed (${c}@${h})`);
}

// ── rankByHour: time-appropriate beats raw popularity, drive penalty applies ──
const picks = [
  { place_id: "m", name: "Museum", category: "art museum", popularity: 0.95, distance_mi: 2 },
  { place_id: "b", name: "Bar", category: "cocktail bar", popularity: 0.6, distance_mi: 2 },
];
const nightRanked = rankByHour(picks, 22);
ok(nightRanked[0].place_id === "b", "at 10pm the bar ranks above the more-popular museum");
const dayRanked = rankByHour(picks, 11);
ok(dayRanked[0].place_id === "m", "at 11am the museum ranks first");
ok(rankByHour(null, 12).length === 0 && rankByHour([], 12).length === 0, "empty input → empty (no crash)");
const far = rankByHour([{ place_id: "x", category: "z", popularity: 0.5, distance_mi: 40 }, { place_id: "y", category: "z", popularity: 0.5, distance_mi: 2 }], 12);
ok(far[0].place_id === "y", "the closer pick wins when popularity ties (drive penalty)");

// ── wired into the page ──
const c = read("app/components/TrendingNowClient.js");
ok(/from "\.\.\/\.\.\/lib\/trendingTime"/.test(c), "TrendingNowClient imports the time logic");
// v6.72: the second half asserted the literal `new Date().getHours()`. The
// invariant is "hour IS the current local hour", not which spelling produced
// it — and once the hour moved to its single source (lib/nowContext, which is
// venue-local ET rather than the visitor's device clock) the old string was
// absent while the behaviour was strictly more correct. Accept either source;
// `rankByHour(picks, hour)` is the half that encodes the real requirement.
ok(/rankByHour\(picks, hour\)/.test(c) && /(?:new Date\(\)\.getHours\(\)|nowContext\([\s\S]{0,120}?\)\.hour|siteHourFloat\(\))/.test(c),
  "it ranks the picks by the current local hour");
ok(/timeFit: timeFit\(p\.category, hour\)/.test(c) && /r\.timeFit/.test(c), "each row carries + renders its time-fit");

// v6.97 — rankByHour's no-arg fallback is the shared venue-local hour
// (siteHourFloat), never 0/midnight: the old fallback buried every daytime
// category at noon for any caller that omitted the hour. The default cannot
// be behaviour-pinned without freezing the clock, so this is a stated-weaker
// STRUCTURAL check on the fallback expression itself.
{
  const lib = read("lib/trendingTime.js");
  ok(/Number\.isFinite\(hour\) \? hour : siteHourFloat\(\)/.test(lib),
    "rankByHour fallback must be siteHourFloat(), not 0 — STRUCTURAL check (default path not clock-freezable)");
  ok(!/Number\.isFinite\(hour\) \? hour : 0/.test(lib), "the midnight fallback must not return");
}

// ── real hours are a filter, never a score ──────────────────────────────────
// Sunday 7 Dec 2026 02:00 UTC is Sunday 9:00 PM in America/New_York (EST, UTC−5).
// A clock that reads the UTC day sees Monday and would keep a Monday-only room
// while dropping a room that is actually open on Sunday night.
const SUNDAY_9PM_ET = Date.parse("2026-12-07T02:00:00.000Z");
const sundayLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23",
}).format(new Date(SUNDAY_9PM_ET));
ok(sundayLabel.startsWith("Sun") && siteHourFloat(new Date(SUNDAY_9PM_ET), "America/New_York") === 21,
  "the fixture is Sunday 9 PM in America/New_York (got " + sundayLabel + ")");
ok(utcOffsetMinutesForTz("America/New_York", SUNDAY_9PM_ET) === -300,
  "that instant is Eastern Standard Time, offset −300 minutes");

const period = (day, openH, closeH, closeDay = day) => ({
  open: { day, hour: openH, minute: 0 },
  close: { day: closeDay, hour: closeH, minute: 0 },
});
const sarasota = { lat: 27.34, lng: -82.53 };
const sundayNight = { ...sarasota, now: SUNDAY_9PM_ET };
const closedMuseum = {
  place_id: "closed-museum", name: "Day Museum", category: "museum",
  popularity: 0.99, rating: 4.9, reviews: 5000, distance_mi: 1,
  oh: { periods: [period(0, 10, 17)] }, utcOffset: -300,
};
const mondayOnly = {
  place_id: "monday-hall", name: "Monday Hall", category: "restaurant",
  popularity: 0.9, rating: 4.8, reviews: 800, distance_mi: 1,
  oh: { periods: [period(1, 0, 23)] }, utcOffset: -300,
};
const sundayBar = {
  place_id: "sunday-bar", name: "Sunday Bar", category: "cocktail bar",
  popularity: 0.7, rating: 4.2, reviews: 80, distance_mi: 5,
  oh: { periods: [period(0, 18, 23)] }, utcOffset: -300,
};
const unknownRoom = {
  place_id: "unknown-room", name: "Mystery Room", category: "restaurant",
  popularity: 0.4, rating: 4.6, reviews: 120, distance_mi: 3, ...sarasota,
};
const darkBeach = {
  place_id: "dark-beach", name: "Siesta Beach", category: "beach",
  popularity: 0.95, rating: 4.8, reviews: 2000, distance_mi: 4, ...sarasota,
};
const darkPark = { ...darkBeach, place_id: "dark-park", name: "City Park", category: "park" };
const darkGarden = { ...darkBeach, place_id: "dark-garden", name: "City Garden", category: "garden" };
const litBeach = {
  ...darkBeach, place_id: "lit-beach", name: "Lit Beach",
  oh: { periods: [period(0, 6, 23)] }, utcOffset: -300,
};
const dayMuseum = {
  place_id: "day-museum", name: "Art Museum", category: "art museum",
  popularity: 0.4, rating: 4.9, reviews: 5000, distance_mi: 2, ...sarasota,
};

const kept = filterBuzzOpenNow(
  [closedMuseum, mondayOnly, sundayBar, unknownRoom, darkBeach, darkPark, darkGarden, litBeach, dayMuseum],
  sundayNight,
);
const keptIds = kept.map((p) => p.place_id);
ok(!keptIds.includes("closed-museum"), "a place whose hours say closed is dropped");
ok(!keptIds.includes("monday-hall"), "Sunday 9 PM Eastern drops a Monday-only room (the UTC day is already Monday)");
ok(keptIds.includes("sunday-bar"), "a place open late Sunday night is kept");
ok(keptIds.includes("unknown-room"), "unknown hours stay (the filter never invents a closing time)");
ok(!keptIds.includes("dark-beach") && !keptIds.includes("dark-park") && !keptIds.includes("dark-garden"),
  "a beach, park, or garden with no hours is dropped after sunset");
ok(keptIds.includes("lit-beach"), "published hours that say open keep a beach after sunset");
ok(keptIds.includes("day-museum"), "a daytime place with no hours is kept, then the night order has to deal with it");
ok(kept.every((p) => p.governed_score == null && p.wfScore == null && p.trend_score == null),
  "the hours filter adds no score, pin, or trend bump");

const coarseBeach = attachBuzzHours(
  [{ place_id: "coarse", name: "The Sand", category: "attractions", city: "Sarasota", locality: "Sarasota", metro: "sarasota", ...sarasota }],
  [{ place_id: "coarse", primaryType: "beach", locality: "Tampa", metro: "tampa", city: "Tampa", name: "Wrong" }],
);
ok(coarseBeach[0].city === "Sarasota" && coarseBeach[0].locality === "Sarasota" && coarseBeach[0].metro === "sarasota" && coarseBeach[0].name === "The Sand",
  "attaching hours never replaces the place's own town with another city");
ok(filterBuzzOpenNow(coarseBeach, sundayNight).length === 0,
  "inventory primary type beach still drops after sunset when the buzz category is only attractions");

const rankedNight = rankByHour(kept, 21);
ok(rankedNight[0].place_id === "sunday-bar", "at 9 PM the open late bar leads the hour order");
ok(wayfindScore(dayMuseum.rating, dayMuseum.reviews) > wayfindScore(sundayBar.rating, sundayBar.reviews),
  "fixture: the daytime museum outscores the bar, so a rated sort would put it back on top");
ok(trendingDefaultSort(21) === "hour" && trendingDefaultSort(siteHourFloat(new Date(SUNDAY_9PM_ET), "America/New_York")) === "hour",
  "at night, including Sunday 9 PM Eastern, the default sort is the hour order");
ok(trendingDefaultSort(11) === "rated" && trendingDefaultSort(17.4) === "rated",
  "daytime keeps the rated default");
const hourShown = orderTrendingRows(rankedNight, trendingDefaultSort(21), (r) => wayfindScore(r.rating, r.reviews) ?? -Infinity);
ok(hourShown[0].place_id === "sunday-bar" && hourShown !== rankedNight, "the night default shows the hour order and does not mutate it");
const ratedShown = orderTrendingRows(rankedNight, "rated", (r) => wayfindScore(r.rating, r.reviews) ?? -Infinity);
ok(ratedShown[0].place_id === "day-museum", "the visitor can still sort by rating");
const nearShown = orderTrendingRows(rankedNight, "near", (r) => wayfindScore(r.rating, r.reviews) ?? -Infinity);
ok(nearShown[0].place_id === "day-museum", "the visitor can still sort by distance");

const bare = { place_id: "score-row", rating: 4.8, reviews: 200 };
const scoredBefore = wayfindScore(bare.rating, bare.reviews);
const signalBefore = computeTrendSignal({ popularity: 0.5 });
const withHours = attachBuzzHours([bare], [{ place_id: "score-row", oh: closedMuseum.oh, utcOffset: -300 }]);
ok(wayfindScore(withHours[0].rating, withHours[0].reviews) === scoredBefore, "hours do not change the Wayfind Score");
ok(computeTrendSignal({ popularity: 0.5, oh: closedMuseum.oh, utcOffset: -300 }).trendScore === signalBefore.trendScore,
  "hours do not change the trend signal");
{
  const openSrc = read("lib/trendingOpenNow.js");
  const code = openSrc.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  ok(/servableNow\(/.test(code), "the filter calls servableNow");
  ok(!/wayfindScore\s*\(/.test(code) && !/trendSignal/.test(code), "the hours module does not touch the score or the trend signal");
}

console.log(`test-trending-time: ${n - failn}/${n} passed`);
if (failn) process.exit(1);
