#!/usr/bin/env node
// scripts/test-planner-recommend.mjs — the site AI answers exactly what was asked (owner 2026-11-28: "I ask for
// recommendations for one recommendation. It gives me three. It builds an itinerary for me without me even
// asking"; "It should know what the user location is"; "Make sure the AI knows the weather, and knows the time of
// the day, and knows that the business is open or closed").
//
// Pure functions are called directly; route and chat wiring is checked on source.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readAsk, askedCount, askedWhen, asksToEditPlan, dayPart, rankRecommendations, recommendReply, DEFAULT_PICKS, STATUS_LABEL, shownScoreOutOfTen, asksForMore, followUpPrompts } from "../lib/plannerRecommend.js";
import { displayedWfScore } from "../lib/creatorBoost.js";
import { toDisplayScore } from "../lib/score.js";
import { buildGroundedCandidatePool } from "../lib/wayfindPlanner.js";
import { openStatusAt } from "../lib/plannerSameDay.js";
import { parseCurrentWeather, currentWeatherUrl } from "../lib/plannerWeather.js";
import { resolveSearchArea, AREA_STALE_MS } from "../lib/santaArea.js";
import { parsePlannerRequest } from "../lib/plannerParse.js";
import { similarExperienceReference } from "../lib/plannerAsk.js";
import { confirmedLiveMusicShows, liveMusicRestaurant, requestedLiveMusicDates, showMatchesPlace } from "../lib/plannerLiveMusic.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// ---- 1. what was asked -----------------------------------------------------------------------------------
eq(readAsk("give me one restaurant"), { kind: "picks", count: 1, countGiven: true, subject: "food" }, "one restaurant is one pick");
eq(readAsk("best brunch?"), { kind: "picks", count: DEFAULT_PICKS, countGiven: false, subject: "brunch" }, "no count: three brunch options");
eq(readAsk("plan my Saturday"), { kind: "plan" }, "plan my Saturday is a plan");
eq(readAsk("3 bars in St Pete"), { kind: "picks", count: 3, countGiven: true, subject: "bars" }, "3 bars is three bar picks");
eq(readAsk("one place for dinner").count, 1, "one place for dinner is one pick");
eq(readAsk("somewhere fun right now"), { kind: "picks", count: 3, countGiven: false, subject: "fun" }, "somewhere fun is a few fun picks, not a plan");
eq(readAsk("recommend a bar").count, 1, "recommend a bar is one");
eq(readAsk("top 5 beaches near Sarasota").count, 5, "top 5 is five");
eq(readAsk("a couple of coffee shops").count, 2, "a couple is two");
eq(readAsk("things to do in Orlando").kind, "picks", "things to do is picks");
eq(readAsk("build me a weekend in Tampa").kind, "plan", "build me a weekend is a plan");
eq(readAsk("make me an itinerary for Orlando").kind, "plan", "itinerary is a plan");
eq(readAsk("anything", { plannerIntent: true }).kind, "plan", "the planner reader's plan wins");
eq(readAsk("hi santa").kind, "other", "a greeting is not a pick request");
eq(readAsk("what is wayfind?").kind, "other", "a question about Wayfind is not a pick request");
eq(askedCount("dinner for 4 at 7"), null, "a party size is not a pick count");
eq(askedCount("2 restaurants for 6 people"), 2, "the pick count beats the party size");
eq(askedCount("brunch under $30"), null, "money is not a count");
eq(askedCount("12 bars"), 10, "counts are capped at 10");
eq(readAsk("two free family-friendly events this weekend", { plannerIntent: true, catalogIntent: true }), { kind: "picks", count: 2, countGiven: true, subject: "events" }, "an event lookup keeps its count despite a weekend range");
eq(readAsk("two adults, Nov 20 to 23, we love Christmas lights and great food", { plannerIntent: true, catalogIntent: true }).kind, "plan", "an itinerary brief remains a plan even with a catalog vibe");
eq(readAsk("more like this").kind, "picks", "a contextual similarity request is a lookup");
eq(similarExperienceReference("show me two places like the Morse Museum in Winter Park"), "the Morse Museum", "similarity separates the named experience from the geographic qualifier");
eq(readAsk("Give me two restaurants with live music in Tampa tomorrow").subject, "food", "live music modifies a restaurant request");
eq(readAsk("Give me two museums featuring live music in Tampa tomorrow").subject, "museums", "live music modifies a museum request");
eq(readAsk("Show me parks that host live music").subject, "parks", "live music modifies a park request");
eq(readAsk("Give me two live music spots near Tampa tomorrow").subject, "live_music", "standalone live music still looks for venues");
eq(readAsk("Find activities with live music").subject, "live_music", "a qualifier can still refine a generic activity request");
eq(readAsk("Find a restaurant with counter service near Tampa").subject, "quick", "the counter-service request keeps its stricter quick-service filter");

// ---- 2. time ---------------------------------------------------------------------------------------------
eq(dayPart(8), "morning", "8 AM is morning"); eq(dayPart(13), "midday", "1 PM is midday"); eq(dayPart(19), "evening", "7 PM is evening"); eq(dayPart(1), "late", "1 AM is late");
eq(askedWhen("bars tonight", 14), { when: "tonight", hour: 19 }, "tonight asked at 2 PM checks hours at 7 PM");
eq(askedWhen("bars tonight", 21).when, "now", "tonight asked at 9 PM is now");
eq(askedWhen("brunch tomorrow", 10).when, "later", "tomorrow is later");

// A dated music request uses the local calendar and a verified occurrence.
const musicToday = "2026-12-13";
const musicMonday = "2026-12-14";
eq(requestedLiveMusicDates("restaurants with live music in Tampa tomorrow", musicToday), [musicMonday], "Tampa tomorrow is its own calendar day");
eq(requestedLiveMusicDates("restaurants with live music next Friday", musicToday), ["2026-12-25"], "next weekday follows the shared planner calendar rule");
eq(requestedLiveMusicDates("find live music the day after tomorrow", musicToday), ["2026-12-15"], "a two-day offset never degrades to tomorrow");
eq(requestedLiveMusicDates("live music in Tampa on Christmas Eve", musicToday), ["2026-12-24"], "Christmas Eve is a date");
eq(requestedLiveMusicDates("live music in Tampa on Easter", musicToday), null, "an unresolved named date requires clarification");
eq(requestedLiveMusicDates("Tampa New Year’s Eve live music", musicToday), ["2026-12-31"], "New Year's Eve is a date without a preposition too");
eq(requestedLiveMusicDates("restaurants with live music in Tampa", musicToday), [], "an undated request still searches the catalog");
eq(readAsk("find live music at restaurants in Tampa tonight").subject, "food", "the music must occur at the requested kind of venue");
const musicEvent = {
  event_id: "live-venue-2026", event_name: "Acoustic concert", venue: "The Grill", address: "100 Main St, Tampa, FL",
  city: "Tampa", timezone: "America/New_York", category: "music", card_hook: "Official event",
  start_date: musicMonday, end_date: musicMonday, start_time: "19:00", end_time: "21:00",
  event_status: "scheduled", source_tier: 1, verification_confidence: "high", official_event_url: "https://grill.test.example/music",
};
const musicEvidence = (row, now = "2026-12-13T20:00:00Z", message = "live music") => confirmedLiveMusicShows([row], {
  dates: [musicMonday], now: new Date(now), message,
});
const [grillShow] = musicEvidence(musicEvent);
eq(grillShow?.evidence.time, "7pm", "show start comes from its official timed session");
eq(musicEvidence({ ...musicEvent, event_status: "sold_out" }), [], "a sold-out show never yields a visit recommendation");
eq(musicEvidence({ ...musicEvent, link_ok: false }), [], "a failed source link cannot confirm the show");
eq(musicEvidence({ ...musicEvent, occurrence_dates: ["2026-12-15"], visit_schedule: { weekday_hours: { 1: [["19:00", "21:00"]] } } }),
  [], "dated exceptions beat general weekday schedules");
eq(musicEvidence(musicEvent, "2026-12-15T01:00:00Z", "live music right now").length, 1, "a current show still counts before it ends in local time");
eq(musicEvidence(musicEvent, "2026-12-15T02:30:00Z", "live music right now"), [], "a finished show cannot satisfy today");
ok(showMatchesPlace(grillShow, { id: "physical-venue", name: "The Grill", address: "100 Main St", city: "Tampa" })
  && !showMatchesPlace(grillShow, { id: "other-venue", name: "The Grill", address: "102 Main St", city: "Tampa" }), "unlinked listings have to match the named venue and street address");
ok(!showMatchesPlace({ row: { ...musicEvent, place_id: "physical-venue" } }, {
  id: "another-branch", name: "The Grill", address: "100 Main St", city: "Tampa",
}), "a linked show never moves to a differently identified venue");
const dining = { itemType: "place", experienceProfile: { category: "food", identity: "dining" } };
ok(liveMusicRestaurant({ ...dining, primaryType: "steak_house" })
  && liveMusicRestaurant({ ...dining, primaryType: "bistro" })
  && !liveMusicRestaurant({ ...dining, primaryType: "american_restaurant", name: "Harbor Food Hall" }),
  "full-service types qualify and mixed food halls do not");

// ---- 3. open or closed, from verified hours only ---------------------------------------------------------
const NOW = Date.parse("2026-11-28T18:15:00Z"); // Saturday 1:15 PM Eastern
const week = (span) => ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => `${d}: ${span}`);
const place = (o) => ({ itemType: "place", lat: 27.4, lng: -82.45, hoursVerifiedAt: "2026-11-20T00:00:00Z", hoursSource: "google", ...o });
const lunch = place({ id: "a", name: "Noon Grill", type: "restaurant", tags: ["restaurant"], wfScore: 8.8, weekdayDescriptions: week("11:00 AM – 10:00 PM") });
const nightBar = place({ id: "b", name: "Late Bar", type: "bar", tags: ["bar"], wfScore: 9.4, weekdayDescriptions: week("5:00 PM – 2:00 AM") });
const noHours = place({ id: "c", name: "Mystery Kitchen", type: "restaurant", tags: ["restaurant"], wfScore: 9.0, weekdayDescriptions: null });
const beach = place({ id: "d", name: "Sunny Beach Park", type: "park", tags: ["beach", "park"], wfScore: 9.6, weekdayDescriptions: week("Open 24 hours") });
const museum = place({ id: "e", name: "Art Museum", type: "museum", tags: ["museum"], wfScore: 8.5, weekdayDescriptions: week("10:00 AM – 5:00 PM") });
eq(openStatusAt(lunch, NOW), "open", "a lunch place is open at 1:15 PM");
eq(openStatusAt(nightBar, NOW), "closed", "a 5 PM bar is closed at 1:15 PM");
eq(openStatusAt(nightBar, Date.parse("2026-11-29T00:30:00Z")), "open", "and open at 7:30 PM");
eq(openStatusAt(noHours, NOW), "unknown", "no hours is unknown, never open");
eq(openStatusAt({ ...lunch, hoursVerifiedAt: null }, NOW), "unknown", "unverified hours are unknown");
eq(openStatusAt({ ...lunch, businessStatus: "CLOSED_PERMANENTLY" }, NOW), "closed", "a closed business is closed");
// Wayfind's own verified hours with a "holiday hours may differ" note: an ordinary Saturday is still answered, a
// holiday eve is only "usual" (never open), a listed holiday closure is closed (live 2026-11-28: every pick read "Hours not listed").
const day7 = (d) => ({ open: { day: d, hour: 7, minute: 0 }, close: { day: d, hour: 14, minute: 30 } });
const owned = { schema: 1, periods: [0, 1, 2, 3, 4, 5, 6].map(day7), timezone: "America/New_York", source: "wayfind_editorial_hours", verifiedAt: "2026-11-13T15:00:00.000Z", expiresAt: null, specialHours: [{ date: "2026-11-26", closed: true }, { date: "2026-12-25", closed: true }], specialHoursUncertainty: "holiday_hours_may_differ" };
const breakfast = { id: "b1", name: "Breakfast Spot", itemType: "place", businessStatus: "OPERATIONAL", ownedHours: owned };
eq(openStatusAt(breakfast, Date.parse("2026-11-28T14:00:00Z")), "open", "owned hours with a holiday note: open Saturday 9 AM");
eq(openStatusAt(breakfast, Date.parse("2026-11-28T20:06:00Z")), "closed", "and closed Saturday 3:06 PM, after 2:30");
eq(openStatusAt(breakfast, Date.parse("2026-11-26T15:00:00Z")), "closed", "closed on the listed Thanksgiving closure");
eq(openStatusAt(breakfast, Date.parse("2026-12-24T15:00:00Z")), "usual", "a holiday eve with no listed hours is only \"usual\", never open");
eq(openStatusAt({ ...breakfast, ownedHours: { ...owned, verifiedAt: null } }, Date.parse("2026-11-28T14:00:00Z")), "unknown", "owned hours with no verified date are unknown");

// ---- 4. exactly the count, never closed now, weather and time aware ---------------------------------------
const origin = { lat: 27.4, lng: -82.45 };
const one = rankRecommendations([nightBar, lunch, noHours], { count: 1, subject: "food", nowMs: NOW, localHour: 13.25, origin });
eq(one.picks.length, 1, "one asked, one given");
eq(one.picks[0].name, "Noon Grill", "an open place beats one with unknown hours");
eq(one.picks[0].statusLabel, STATUS_LABEL.open, "it says Open now");
const bars = rankRecommendations([nightBar, lunch], { count: 3, subject: "bars", nowMs: NOW, localHour: 13.25, origin });
eq(bars.picks.length, 0, "a bar closed at 1 PM is never offered for now");
eq(bars.closedSkipped, 1, "and it is counted as skipped");
const tonight = rankRecommendations([nightBar], { count: 1, subject: "bars", nowMs: NOW, localHour: 13.25, origin, when: askedWhen("one bar tonight", 13.25) });
eq(tonight.picks.map((p) => p.status), ["open"], "asked for tonight, the bar is checked at 7 PM and is open");
const unknownOnly = rankRecommendations([noHours], { count: 1, subject: "food", nowMs: NOW, localHour: 13.25, origin });
eq(unknownOnly.picks[0].statusLabel, STATUS_LABEL.unknown, "unknown hours are said plainly, never guessed");
const dry = rankRecommendations([beach, museum], { count: 1, subject: "fun", nowMs: NOW, localHour: 13.25, origin, weather: { wet: false } });
const wet = rankRecommendations([beach, museum], { count: 1, subject: "fun", nowMs: NOW, localHour: 13.25, origin, weather: { wet: true } });
eq(dry.picks[0].name, "Sunny Beach Park", "dry: the top rated beach park");
eq(wet.picks[0].name, "Art Museum", "rain: indoor wins");
const indoorOnly = rankRecommendations([beach, museum], { count: 2, subject: "fun", nowMs: NOW, localHour: 13.25, origin, indoors: true });
eq(indoorOnly.picks.map(p => p.name), ["Art Museum"], "explicit indoor preference holds even on a dry day");
ok(indoorOnly.picks[0].fitReason.includes("indoor preference"), "the card explains the actual preference match");
const otherDate = { ...museum, itemType: "event", startDate: "2026-12-01", endDate: "2026-12-01" };
eq(rankRecommendations([otherDate], { targetDate: "2026-12-02", when: { when: "later" } }).picks.length, 0,
  "a future-day recommendation excludes an event that already ended");
const far = place({ ...lunch, id: "f", name: "Far Grill", lat: 28.54, lng: -81.38 });
eq(rankRecommendations([far], { count: 1, subject: "food", nowMs: NOW, localHour: 13.25, origin }).picks.length, 0, "a place two hours away is not near you");
const five = rankRecommendations(Array.from({ length: 8 }, (_, i) => place({ ...lunch, id: "g" + i, name: "Grill " + i })), { count: 5, subject: "food", nowMs: NOW, localHour: 13.25, origin });
eq(five.picks.length, 5, "five asked, five given");
const coastal = place({ ...lunch, id: "h", name: "Harbor Grill", experienceProfile: { kind: "place", category: "food", subcategory: "dinner", facets: ["waterfront", "rooftop"] } });
const rooftopOnly = place({ ...lunch, id: "j", name: "Skyline Grill", wfScore: 10, experienceProfile: { kind: "place", category: "food", subcategory: "dinner", facets: ["rooftop"] } });
const catalogOptions = { count: 1, subject: "food", nowMs: NOW, localHour: 13.25, origin };
eq(rankRecommendations([rooftopOnly, coastal], { ...catalogOptions, facets: ["rooftop", "waterfront"] }).picks.map((pick) => pick.id), ["h"], "a higher-scored venue missing one required vibe cannot slip in");
eq(rankRecommendations([coastal, rooftopOnly], { ...catalogOptions, similar: true }).picks.map((pick) => pick.id), ["h"], "geographically valid similar picks keep catalog affinity order");
const event = { id: "event:free-event", itemType: "event", name: "Family Market", lat: origin.lat, lng: origin.lng, startDate: "2026-11-29", experienceProfile: { kind: "event", category: "family", subcategory: "all", facets: ["family", "free"] } };
const eventOptions = { ...catalogOptions, subject: "events", facets: ["family", "free"], when: { when: "later" }, dates: ["2026-11-29"] };
eq(rankRecommendations([event], eventOptions).picks.map((pick) => pick.status), ["later"], "an event on the requested future date is not described as today");
eq(rankRecommendations([{ ...event, startDate: "2026-11-30" }], eventOptions).picks, [], "an event outside the requested dates is left out");

// ---- 5. the reply ----------------------------------------------------------------------------------------
const r1 = recommendReply({ picks: one.picks, count: 1, countGiven: true, subject: "food", areaLabel: "Lakewood Ranch", localHour: 13.25, dayIndex: 6, weather: { tempF: 73, words: "overcast", wet: false } });
ok(r1.startsWith("Here's one restaurant near Lakewood Ranch that's open now."), "one pick reads as one: " + r1);
ok(/It's Saturday 1:15 PM, 73° and overcast\./.test(r1), "it knows the day, time and weather: " + r1);
const r3 = recommendReply({ picks: unknownOnly.picks, count: 1, countGiven: true, subject: "food", areaLabel: "Tampa", localHour: 13.25, dayIndex: 6, weather: null });
ok(/hours aren't listed/i.test(r3), "unknown hours are called out");
const rWet = recommendReply({ picks: wet.picks, count: 1, countGiven: false, subject: "fun", areaLabel: "Tampa", localHour: 13.25, dayIndex: 6, weather: { tempF: 70, words: "rainy", wet: true } });
ok(/leaned indoors/.test(rWet), "rain is named as the reason");
const rNone = recommendReply({ picks: [], count: 3, countGiven: true, subject: "bars", areaLabel: "Tampa", localHour: 13.25, dayIndex: 6, closedSkipped: 2 });
ok(/couldn't find bars near Tampa open right now/.test(rNone) && /closed at this hour/.test(rNone), "an empty answer is honest: " + rNone);
const rShort = recommendReply({ picks: one.picks, count: 3, countGiven: true, subject: "food", areaLabel: "Tampa", localHour: 13.25, dayIndex: 6 });
ok(/You asked for 3/.test(rShort), "fewer than asked is said out loud");
ok(![r1, r3, rWet, rNone, rShort].some((t) => /[—–]/.test(t)), "replies have no dashes");

// ---- 6. weather now --------------------------------------------------------------------------------------
ok(/current=temperature_2m,precipitation,weather_code/.test(currentWeatherUrl({ lat: 27.4, lng: -82.4 })), "current conditions are read for the point");
eq(currentWeatherUrl(null), null, "no point, no weather call");
eq(parseCurrentWeather({ current: { temperature_2m: 72.6, weather_code: 3, precipitation: 0 }, daily: { precipitation_probability_max: [10] } }), { tempF: 73, words: "overcast", wet: false, rainPct: 10 }, "73 and overcast");
eq(parseCurrentWeather({ current: { temperature_2m: 70, weather_code: 63, precipitation: 1.2 } }).wet, true, "rain is wet");
eq(parseCurrentWeather({}), null, "no reading, no weather");

// ---- 7. the city the visitor picked ----------------------------------------------------------------------
const T = Date.parse("2026-11-28T18:00:00Z");
const pickedOld = resolveSearchArea({ text: "one place for dinner", storedPoint: { lat: 27.42, lng: -82.4, loc: "Lakewood Ranch, FL", manual: true, ts: T - AREA_STALE_MS * 3 }, nowMs: T });
eq([pickedOld.source, pickedOld.label], ["stored_location", "Lakewood Ranch, FL"], "a city picked weeks ago is still the visitor's city");
const autoOld = resolveSearchArea({ text: "one place for dinner", storedPoint: { lat: 27.42, lng: -82.4, loc: "Lakewood Ranch, FL", ts: T - AREA_STALE_MS * 3 }, nowMs: T });
eq(autoOld.source, "unknown", "an automatic point still goes stale");

// ---- 7b. "plan my Saturday" is that one Saturday, not a three day trip ----------------------------------
eq(parsePlannerRequest("plan my Saturday", { todayYmd: "2026-11-28", contextCity: "Lakewood Ranch, FL" }).dates.days, ["2026-11-28"], "plan my Saturday is one day");
eq(parsePlannerRequest("plan my Sunday in Tampa", { todayYmd: "2026-11-28" }).dates.days, ["2026-11-29"], "plan my Sunday is that Sunday");
eq(parsePlannerRequest("plan a weekend in Tampa", { todayYmd: "2026-11-28" }).dates.days.length, 2, "a weekend is still two days");

// ---- 8. wiring -------------------------------------------------------------------------------------------
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const route = strip(readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8"));
ok(route.indexOf("return okJson(await voiced(recommendPicks(") > 0 && route.indexOf("return okJson(await voiced(recommendPicks(") < route.indexOf('mode: "reserve"'), "the server answers a pick request before any plan or reserve path");
ok(/mode: "recommend"/.test(route) && /planPrompt:/.test(route), "picks come back as picks with an optional plan prompt, never a proposed plan");
ok(/\.map\(\(c\) => withVerifiedHours\(c, nowMs\)\)/.test(route) && /resolveOwnedHoursSnapshot\(candidate\.id/.test(route), "every pick candidate gets Wayfind's verified hours when its search result had none");
ok(/fetchCurrentWeather\(area\)/.test(route) && /siteHourFloat\(now, timeZone\)/.test(route) && /siteDayOfWeek\(now, timeZone\)/.test(route), "the server reads weather, local time and weekday on every pick request");
ok(/body\?\.homeCity/.test(route) && /\|\| homeCity;/.test(route), "the picked city is the fallback for every request, plans included");
const sheet = strip(readFileSync(new URL("../app/components/WayfindPlannerSheet.js", import.meta.url), "utf8"));
ok(/homeCity: spot\?\.loc \|\| null/.test(sheet) && /const spot = currentSpot\(\);/.test(sheet), "the chat sends where they are");
ok(/const findTablesRequest = routed\.kind === "find_food" && readAsk\(routed\.text \|\| text\)\.kind !== "picks"/.test(sheet)
  && /if \(!ticketRequest && \(routed\.kind === "reserve" \|\| findTablesRequest\)\) \{[\s\S]{0,350}routeToReserve\(/.test(sheet),
"a restaurant pick request goes to the server while an explicit reservation still reaches the concierge");
const askSrc = readFileSync(new URL("../lib/plannerAsk.js", import.meta.url), "utf8");
ok(!/^\s*import\s/m.test(askSrc), "the ask reader imports nothing, so the browser can load it without server code");
ok(/from "\.\.\/\.\.\/lib\/plannerAsk\.js"/.test(sheet) && !/lib\/plannerRecommend/.test(sheet), "the chat sheet loads only the browser safe ask reader, never the server ranking");
ok(/role === "recs"/.test(sheet) && /onPlan=\{\(prompt\) => submitPlannerPrompt\(prompt\)\}/.test(sheet), "picks render with an optional plan button");
const recs = readFileSync(new URL("../app/components/PlannerRecs.js", import.meta.url), "utf8");
ok(/Turn this into a plan/.test(recs) && /Check tables/.test(recs) && /useReserveEntry\(pick\)/.test(recs), "the picks offer a plan and a table, as buttons");
ok(!/from "\.\/kit"/.test(recs), "the picks card stays out of the homepage card code, so the homepage download does not grow");

// ---- 9. an open plan is edited only when asked (live check 2026-11-28: "give me one restaurant" swapped a stop) ----
for (const t of ["give me one restaurant", "best brunch?", "3 bars in St Pete", "one place for dinner", "somewhere fun right now"]) {
  ok(!asksToEditPlan(t), `"${t}" asks for places, so an open plan stays as it is`);
}
for (const t of ["add a restaurant for dinner", "swap the park for a beach", "put a coffee stop before the park", "add one more bar to my plan", "a lunch spot instead of the bakery", "Update draft with fake spot", "edit it with a better dinner spot"]) {
  ok(asksToEditPlan(t), `"${t}" changes the open plan`);
}

// ---- 8b. a pick card carries the place's photo and its Wayfind Score (owner 2026-12-08: chat cards had neither) ----
{
  const base = { id: "ChIJscoreTestPlace0001", name: "Score Test Cafe", itemType: "place", city: "Venice", wfScore: 92 };
  eq(shownScoreOutOfTen(base, 3), toDisplayScore(displayedWfScore({ ...base, distMi: 3 * 0.621371 }, "Venice")), "the chat badge is the site's own displayed score, not a second formula");
  eq(shownScoreOutOfTen(base, 3), 9.2, "a stored 92 shows as 9.2");
  eq(shownScoreOutOfTen({ ...base, governedScore: 88 }, 3), 8.8, "a stamped governed score wins, as on the site's chip");
  eq(shownScoreOutOfTen({ ...base, wfScore: null }, 3), null, "an unrated place has no badge, never a made up number");
  eq(shownScoreOutOfTen({ ...base, wfScore: 0 }, 3), null, "a zero score is no score");
  eq(shownScoreOutOfTen({ ...base, itemType: "event" }, 3), null, "an event has no Wayfind Score badge");
  ok(shownScoreOutOfTen(base, 40) < shownScoreOutOfTen(base, 3), "the far away deduction applies in chat as it does on a ranked card");
  const cand = (extra) => ({ ...base, tags: ["restaurant"], type: "Restaurant", lat: 27.1, lng: -82.45, ...extra });
  const ranked = rankRecommendations([
    cand({ photo: "/api/photo?ref=places/ChIJscoreTestPlace0001/photos/abc" }),
    cand({ id: "ChIJscoreTestPlace0002", name: "No Photo Diner", photo: null, wfScore: null, rating: null }),
  ], { count: 2, subject: "food", nowMs: Date.parse("2026-11-28T18:15:00Z"), localHour: 13.25, origin: { lat: 27.1, lng: -82.45, name: "Venice" } });
  const withPhoto = ranked.picks.find((p) => p.id === "ChIJscoreTestPlace0001");
  const bare = ranked.picks.find((p) => p.id === "ChIJscoreTestPlace0002");
  ok(withPhoto && withPhoto.photo === "/api/photo?ref=places/ChIJscoreTestPlace0001/photos/abc" && withPhoto.score === 9.2, "a pick carries its own photo and score: " + JSON.stringify(withPhoto && { photo: withPhoto.photo, score: withPhoto.score }));
  ok(bare && bare.photo === null && bare.score === null, "a pick with no photo and no rating carries null for both, never a stand in");
  const norm = buildGroundedCandidatePool([{ sourceKind: "owned_search", items: [{ id: "ChIJscoreTestPlace0003", name: "Governed Grill", lat: 27.1, lng: -82.45, rating: 4.6, reviews: 900, governed_score: 91, creator_video: true }] }], { destination: { lat: 27.1, lng: -82.45 }, maxRadiusKm: 40 })[0];
  ok(norm && norm.governedScore === 91 && norm.creatorVideo === true, "the grounded pool keeps what the score chip reads");
  const recsSrc = readFileSync(new URL("../app/components/PlannerRecs.js", import.meta.url), "utf8");
  ok(/<RecPhoto pick=\{p\}[^/]*\/>/.test(recsSrc) && /<RecScore score=\{p\.score\} compact=\{!front\} \/>/.test(recsSrc), "the pick card draws the photo and the score badge");
  ok(/<RecPhoto pick=\{p\}[^>]*\/>[\s\S]*?<RecScore score=/.test(recsSrc) && !/data-wf-rec-photo[^>]*>[\s\S]{0,400}<RecScore/.test(recsSrc), "the score badge sits in the card text, never on the photo");
  ok(/"&nospend=1"/.test(recsSrc), "a place without a search photo only asks for a photo Wayfind already holds, so the chat never buys one");
  // ---- 8c. the picks are ONE deck of same-size cards you swipe (owner 2026-12-09) ----
  ok(/gridArea: "1 \/ 1"/.test(recsSrc), "every card of a deck shares one grid cell, so they are all stretched to exactly the same size");
  ok(!/setGone/.test(recsSrc) && /: <PhotoFallbackTile name=\{pick\.name\} category=\{category\} \/>/.test(recsSrc), "a card with no photo keeps its photo block with the site's no photo tile, so it is never a shorter card");
  ok(/WebkitLineClamp: 2/.test(recsSrc) && /minHeight: "2\.5em"/.test(recsSrc), "a name takes two lines at most and always reserves two");
  ok(/Math\.abs\(dx\) < SWIPE_PX/.test(recsSrc) && /e\.key === "ArrowRight"/.test(recsSrc) && /onClick=\{slot === "left" \|\| slot === "right" \? \(\) => setFront\(i\) : undefined\}/.test(recsSrc), "a swipe, the arrow keys or a tap on a waiting card turns the deck");
  ok(/inert=\{front \? undefined : "true"\}/.test(recsSrc), "only the front card's links and buttons can be pressed (the site's React reads an empty inert as false, so it carries a real value)");
  ok(/prefers-reduced-motion: reduce/.test(recsSrc), "the deck does not animate for people who asked for less motion");
}


// ---- 8d. Santa keeps the chat going: "more like these" and other vibes under every answer (owner 2026-12-11) ----
{
  for (const t of ["Show me 3 more dinner spots in Venice", "what else is there", "any other options?", "show me more", "something else please", "different ones", "more dinner ideas?", "more kid friendly places", "more restaurants please", "more things to do", "more tacos"]) ok(asksForMore(t), "a more ask is read as more: " + t);
  for (const t of ["3 dinner spots in Venice", "coffee near me", "Date night spots in Sarasota", "a place with more than one patio", "more than two places to eat", "dinner spots with more vegetarian options", "more info on places to eat", "what are the more popular restaurants in Sarasota", "does it cost more for dinner", "bars with more beer choices", "Fun things to do in Venice"]) ok(!asksForMore(t), "an ordinary ask is not a more ask: " + t);
  const ups = followUpPrompts({ subject: "dinner", focus: "dinner spots", areaName: "Venice", count: 3 });
  eq(ups.length, 6, "six buttons, two rows of three");
  eq(ups[0], { id: "more", label: "More like these", text: "Show me 3 more dinner spots in Venice" }, "the first button asks for more of the same in the same city");
  ok(!ups.some((u) => u.id === "dinner"), "the vibe just answered is not offered again");
  eq(followUpPrompts({ subject: "bars", focus: "bars", areaName: "Sarasota" }).some((u) => u.id === "drinks"), false, "a drinks answer does not offer drinks");
  eq(followUpPrompts({ subject: "dinner", focus: "dinner spots", areaName: "" }), [], "no known area means no buttons, never a tap that asks which city");
  for (const u of [...ups, ...followUpPrompts({ subject: "fun", focus: "things to do", areaName: "Sarasota", count: 5 })]) {
    const ask = readAsk(u.text);
    ok(ask && ask.kind === "picks", "every button is a sentence the planner reads as a request for picks: " + u.text);
    ok(!/[\u2013\u2014]| - /.test(u.label + u.text) && !/\$/.test(u.text), "no dashes and no prices in a button: " + u.text);
    ok(/ in (Venice|Sarasota)$/.test(u.text), "every button names the same area: " + u.text);
  }
  ok(asksForMore(ups[0].text) && readAsk(ups[0].text).subject === "dinner" && readAsk(ups[0].text).count === 3, "More like these is read as 3 more of the same subject");
  eq(readAsk(followUpPrompts({ subject: "fun", focus: "things to do", areaName: "Sarasota", count: 5 })[0].text).count, 3, "more asks for three at most");
  const cand = (id, name) => ({ id, name, itemType: "place", city: "Venice", tags: ["restaurant"], type: "Restaurant", lat: 27.1, lng: -82.45, wfScore: 90 });
  const pool = [cand("m1", "First Grill"), cand("m2", "Second Bistro"), cand("m3", "Third Kitchen"), cand("m4", "Fourth Tavern")];
  const opts = { count: 3, subject: "dinner", nowMs: Date.parse("2026-11-28T23:15:00Z"), localHour: 18.25, origin: { lat: 27.1, lng: -82.45, name: "Venice" } };
  const firstIds = rankRecommendations(pool, opts).picks.map((p) => p.id);
  const moreIds = rankRecommendations(pool, { ...opts, exclude: firstIds }).picks.map((p) => p.id);
  ok(firstIds.length === 3 && moreIds.length === 1 && !firstIds.includes(moreIds[0]), "more never hands back a pick already on screen: " + JSON.stringify({ firstIds, moreIds }));
  eq(rankRecommendations(pool, { ...opts, exclude: null }).picks.map((p) => p.id), firstIds, "an ordinary ask leaves nothing out");
  const routeRaw = readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8");
  ok(/exclude: asksForMore\(whole\) \? shown : null/.test(routeRaw), "the route leaves shown picks out only when the visitor asked for more");
  ok(/followUps: ranked\.picks\.length && !similar && !anchor \? followUpPrompts\(/.test(routeRaw), "an answer with picks carries Santa's follow ups");
  const sheetRaw = readFileSync(new URL("../app/components/WayfindPlannerSheet.js", import.meta.url), "utf8");
  ok(/shown: messagesRef\.current\.filter\(/.test(sheetRaw), "the chat tells the server which picks are already on screen");
  ok(/last\.role !== "recs"/.test(sheetRaw) && /busyNow \|\| !last/.test(sheetRaw) && /<PlannerVibeChips items=\{last\.followUps\}/.test(sheetRaw), "the follow ups show only under the newest picks and never while Santa is busy");
}

const routeSrc = strip(readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8"));
ok(/ask\.kind === "picks" && \(!\(activeTrip \|\| hasDraftForAsk\) \|\| !asksToEditPlan\(message\)\)/.test(routeSrc), "the route sends plain asks to picks even while a plan is open");
ok(/data\.mode === "recommend"[\s\S]{0,400}role: "recs"/.test(sheet) && !/data\.mode === "recommend"[^\n]*setProposedPlan/.test(sheet), "a picks reply leaves the open plan on screen");

console.log(`test-planner-recommend: ${count} assertions passed`);
