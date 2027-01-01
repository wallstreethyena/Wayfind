#!/usr/bin/env node
// test-trending-proof — nothing is called trending without a dated rise, and
// nothing that is over, closed, far or wrongly filed gets a card (owner,
// 2026-12-31). Asserted by CALL on the admission rule, the collector, the read
// path and the audit, with that morning's bad cards as fixtures.
import { readFileSync } from "node:fs";
import { eventPastMoments, pastMoments } from "../lib/pastMoments.js";
import {
  TREND_RADIUS_MI, googleSignal, isOutsideReferrer, isRising, isSameName, proofLine, provenForMs, signalProblems, trendingProblems,
  visitCounts, visitSignal, wikiSignal, wikiWeeks, PROOF_SCREEN_MS, SHOW_RISE, VISIT_RISE,
} from "../lib/trendEvidence.js";
import { auditServed, eventForTrend, eventReader, eventsUnreadable, liveEvents, measureTrends, overTextIssues, refreshWiki, serveTrending, wikiPlaces, TREND_AUDIT_AREAS } from "../lib/trendEvidenceRun.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { FLORIDA_PULSE_2026_12_28_EVENTS } from "../lib/floridaPulse20261228.js";
import { floridaPulseOverlayLiveRow } from "../lib/floridaPulseOverlay.js";
import { selectPosterEvents } from "../lib/posterEvents.js";
import { TRENDING_RAIL_DEFS, trendingEventRail, trendingPlaceRail } from "../lib/trendingRails.js";
import { WAKE_GAP_MS, createProofSession, feedRowOf, liveProof, provenEventRow } from "../lib/trendProofClient.js";
import { SHOWS_REREAD_MS, currentShows, fetchFloridaShows, isActArticle, performersOf, showFromTicketmaster, showItems, wikiTitleFrom } from "../lib/trendShows.js";
import { growWikiNames, isNamedHere, isPlaceArticle, titlesFor } from "../lib/trendWikiNames.js";
import { needsParkCheck, openDaysFrom, parkOf, parkProblems, readParks, rideIsDown } from "../lib/parkCalendar.js";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const has = (list, r) => list.includes(r);

const now = new Date("2026-12-31T13:00:00Z"); // 8 AM in Florida, the morning of the report
const nowMs = now.getTime(), today = "2026-12-31", DAY = 86400000;
const parrish = { lat: 27.5859, lng: -82.4254 };
const fresh = { source: "wikipedia", growthPct: 62, observedAt: "2026-12-31T10:00:00Z" };

// ── today's bad cards ───────────────────────────────────────────────────────
const utc = {
  id: "wfc:utc", curatedSlug: "utc-holidays-2026", dest: "/florida-events/utc-holidays-2026", name: "Holidays at UTC", date: "2026-11-14", endDate: "2027-01-03",
  hook: "Nightly light shows, a real ice rink and Santa's Grand Arrival Parade on North Cattlemen Road.",
  tags: ["christmas", "trend-more", "wf-trending"], status: "scheduled", lat: 27.386, lng: -82.453, city: "Sarasota", state: "FL", venue: "Mall at University Town Center", segment: "Holiday", hasPhoto: true,
};
const yacht = {
  id: "wfc:yacht", curatedSlug: "yacht-starship-nye-cruise-2026", dest: "/florida-events/yacht-starship-nye-cruise-2026", name: "Yacht StarShip New Year's Eve Dinner Cruise", date: today, endDate: today,
  tags: ["nye", "cruise", "wf-trending", "trend-food"], status: "scheduled", lat: 27.943, lng: -82.447, city: "Tampa", state: "FL", venue: "Yacht StarShip", segment: "Holiday", hasPhoto: true,
};
const event = (row, signal) => ({ kind: "event", id: row.curatedSlug, signal, event: row });
ok(has(trendingProblems(event(utc, null), { center: parrish, now }), "no_signal"), "Holidays at UTC: a hand tag from November is not proof it is trending");
ok(has(trendingProblems(event(yacht, undefined), { now }), "no_signal"), "Yacht StarShip: a hand tag is not proof either");
ok(eventPastMoments(utc, today).hook.length > 0 && eventPastMoments(utc, today).name.length === 0, "the UTC line sells a parade that was on Nov 14; its name is fine");
ok(trendingEventRail(yacht) === "parties", "a New Year's cruise is never Food, whatever its tag says");
{
  const shelves = selectPosterEvents([utc, yacht], { mode: "trending", center: { lat: 27.8, lng: -82.45 }, now });
  ok(shelves.food.length === 0 && shelves.parties.some((e) => e.id === yacht.id), "the real shelf selector keeps the cruise off Food");
  const kissimmee = { ...utc, id: "wfc:k", name: "Kissimmee Festival of Lights & Tree Lighting", date: "2026-11-28", endDate: "2027-01-06" };
  const lit = selectPosterEvents([utc, kissimmee], { mode: "trending", center: parrish, now });
  ok(Object.values(lit).flat().map((e) => e.id).join() === utc.id, "a name that still sells the tree lighting gets no card; the honest one stays");
  ok(has(trendingProblems(event(kissimmee, fresh), { now }), "name_says_something_over"), "and it can never be called trending");
}
ok(TRENDING_RAIL_DEFS.every((r) => !/trending|eating this week|biggest crowds|talking about/i.test(r.title + " " + r.deck)), "the unproven shelves make no trending claim");

// ── text that is over ───────────────────────────────────────────────────────
const run = { start: "2026-11-14", end: "2027-01-03", today };
for (const text of ["Nov 14 to Jan 3 at the mall", "Open since Nov 14", "Nightly parade at 7", "Parade Jan 2 at noon", "Lights nightly through Jan 3", "Free market in Santa Rosa Beach", "Santa's SNOW! Adventure", "Parade of Trees"]) {
  ok(pastMoments(text, run).length === 0, `still true today: "${text}"`);
}
for (const text of ["Tree lighting and ice rink", "Opening night fireworks", "Photos with Santa", "Concert Dec 12", "Lights Dec 5 to Dec 23"]) {
  ok(pastMoments(text, run).length > 0, `already over: "${text}"`);
}
ok(pastMoments("New Year's Eve at UTC", { start: today, end: today, today }).length === 0
  && pastMoments("New Year's Eve at UTC", { start: today, end: "2027-01-01", today: "2027-01-01" }).length === 1, "New Year's Eve is on today and over tomorrow");
ok(pastMoments("Boat parade", { start: today, end: today, today }).length === 0, "a one day parade is not over on its own day");

// ── the measurements ────────────────────────────────────────────────────────
ok(isRising(11, 1, VISIT_RISE) && isRising(31, 12, VISIT_RISE) && isRising(9, 0, VISIT_RISE), "clear rises pass");
ok(!isRising(6, 2, VISIT_RISE) && !isRising(13, 12, VISIT_RISE) && !isRising(3, 1, VISIT_RISE) && !isRising(4, 0, VISIT_RISE), "ordinary wobble and tiny counts do not");
const visit = (device, daysAgo, over = {}) => ({ device_id: device, created_at: new Date(nowMs - daysAgo * DAY).toISOString(), path: "/florida-events/nye-fireworks", ref_domain: "www.google.com", ...over });
{
  const rows = [1, 2, 3, 4, 5, 6].map((n) => visit("d" + n, 2));
  rows.push(visit("d1", 1), visit("own", 1), visit("inside", 1, { ref_domain: "gowayfind.com" }), visit("blog", 1, { ref_domain: "blog.gowayfind.com" }), visit("old", 20), visit("w", 9), visit("x", 1, { path: "/guides/x" }));
  const c = visitCounts(rows, { nowMs, excluded: new Set(["own"]) }).get("nye-fireworks");
  ok(c.now === 6 && c.before === 1, `people are counted once, ours and our own links not at all (got ${c.now}/${c.before})`);
  ok(!isOutsideReferrer("gowayfind.com") && !isOutsideReferrer("notgoogle.com.evil.io") && isOutsideReferrer("l.instagram.com"), "only real search and social sites count");
  ok(visitSignal({ now: 9, before: 0 }, { nowMs, pageCreatedAt: new Date(nowMs - 30 * DAY).toISOString() })?.source === "visits", "a page with two weeks behind it can rise");
  ok(visitSignal({ now: 9, before: 0 }, { nowMs, pageCreatedAt: new Date(nowMs - 6 * DAY).toISOString() }) === null, "a page published this week has no last week, so 9 against 0 proves nothing");
}
const stamp = (i) => new Date(Date.UTC(2026, 11, 17) + i * DAY).toISOString().slice(0, 10).replace(/-/g, "") + "00";
const series = (a, b) => [...Array(14)].map((_, i) => ({ timestamp: stamp(i), views: i < 7 ? a : b }));
{
  const up = wikiSignal(wikiWeeks(series(200, 320)), { nowMs });
  ok(up?.growthPct === 60 && up.through === "2026-12-30", "a real week over week rise in article reads is a signal with its date");
  ok(wikiSignal(wikiWeeks(series(200, 230)), { nowMs }) === null, "15% is not a trend");
  ok(wikiSignal(wikiWeeks(series(5, 12)), { nowMs }) === null, "a handful of reads is not a trend");
  const spike = series(200, 200); spike[10].views = 2000;
  ok(wikiSignal(wikiWeeks(spike), { nowMs }) === null, "one spike day is not a week of rising interest");
  ok(wikiWeeks(series(200, 320).filter((_, i) => i !== 4)) === null, "a missing day is unknown, never a zero");
  // Tim Allen's own reads, Dec 16 to 29, 2026: up 47% on Christmas movies, and over by the 27th.
  const reads = (views) => wikiWeeks(views.map((v, i) => ({ timestamp: stamp(i - 1), views: v })));
  const over = reads([6218, 7415, 6690, 9754, 10569, 8565, 10044, 11658, 22892, 19391, 13425, 8544, 5997, 5124]);
  ok(isRising(over.now, over.before, SHOW_RISE) && over.nowTrim > over.beforeTrim * 1.15, "his week alone clears every other part of the rule");
  ok(wikiSignal(over, { nowMs, rule: SHOW_RISE }) === null && wikiSignal(over, { nowMs }) === null, "a rise whose last three days are back below last week is over");
  // Harry Potter and the Forbidden Journey, the same two weeks: up, and still up.
  ok(wikiSignal(reads([161, 162, 168, 173, 194, 193, 223, 213, 202, 342, 584, 624, 585, 585]), { nowMs })?.growthPct === 146, "a rise that is still going stays");
  const last = (v) => reads([300, 300, 300, 100, 200, 200, 200, 600, 600, 600, 600, v, 220, 220]);
  ok(wikiSignal(last(221), { nowMs })?.source === "wikipedia" && wikiSignal(last(220), { nowMs }) === null, "the newest three days are held against the same three a week earlier, and have to beat them by a tenth");
  const { late, lateBefore, ...older } = wikiWeeks(series(700, 1400));
  ok(wikiSignal(older, { nowMs })?.growthPct === 100 && wikiSignal(older, { nowMs, rule: SHOW_RISE }) === null, "counts stored before this rule stand for a place until they are read again, and never for a performer");
  const known = { pointAt: nowMs, readAt: nowMs - 3600000, lat: 27, lng: -82, about: "", article: "A" };
  const asked = [];
  const again = await refreshWiki({ articles: { A: { ...known, weeks: older }, B: { ...known, article: "B", weeks: wikiWeeks(series(700, 1400)) }, C: { ...known, article: "C", weeks: null } } }, ["A", "B", "C"],
    { nowMs, fetchImpl: async (url) => { asked.push(url.match(/user\/(\w+)\//)[1]); return { ok: true, status: 200, json: async () => ({ items: series(700, 1400) }) }; } });
  ok(asked.join() === "A" && again.doc.articles.A.weeks.late === 4200, "counts stored before this rule are read again on the next run, and no others");
  ok(wikiSignal(wikiWeeks(series(200, 320)), { nowMs: nowMs + 6 * DAY }) === null, "last week's numbers do not prove this week");
}
ok(isSameName("bok tower gardens", "Bok Tower Gardens") && !isSameName("florida state", "Florida State Fair") && !isSameName("new year's eve", "New Year's Eve at UTC") && !isSameName("tampa", "Tampa Riverwalk"),
  "a trending search must BE the name, not sit inside it");
ok(googleSignal("Bok Tower Gardens", [{ title: "bok tower gardens", pubDate: "Thu, 31 Dec 2026 02:00:00 -0800" }], { nowMs })?.source === "google_trends"
  && googleSignal("Bok Tower Gardens", [{ title: "bok tower gardens", pubDate: "Fri, 25 Oct 2026 02:00:00 -0800" }], { nowMs }) === null
  && googleSignal("Bok Tower Gardens", [{ title: "bok tower gardens" }], { nowMs }) === null, "a search trend must be dated and recent");
ok(has(signalProblems({ ...fresh, observedAt: "2026-12-28T10:00:00Z" }, nowMs), "old_signal") && has(signalProblems({ ...fresh, observedAt: null }, nowMs), "undated_signal")
  && has(signalProblems({ source: "hand_tag", observedAt: fresh.observedAt }, nowMs), "no_signal"), "old, undated and unknown signals all fail");
ok(proofLine(fresh) === "Wikipedia reads up 62% this week", "the card says exactly what was measured");
{
  // The visits count takes in Instagram, YouTube and AI links, so it may not be called searches.
  const social = visitCounts([1, 2, 3, 4, 5, 6].map((n) => visit("s" + n, 2, { ref_domain: "l.instagram.com" })), { nowMs }).get("nye-fireworks");
  const line = proofLine(visitSignal(social, { nowMs, pageCreatedAt: new Date(nowMs - 30 * DAY).toISOString() }));
  ok(social.now === 6 && line === "Visits to its Wayfind page are up this week" && !/search/i.test(line), `a rise made of social visits is called visits (got "${line}")`);
  ok(/search/i.test(proofLine({ source: "google_trends" })) && !/near|local|florida|search/i.test(proofLine(fresh)), "only Google's own list is called searches, and Wikipedia reading is never called local");
}

// ── admission ───────────────────────────────────────────────────────────────
const good = { ...utc, hook: "Light shows and an ice rink.", tags: [] };
const why = (over, extra = {}) => trendingProblems(event({ ...good, ...over }, extra.signal || fresh), { center: extra.center || parrish, now: extra.now || now });
ok(why({}).length === 0, `a proven, current, local event is admitted (got ${why({})})`);
ok(has(why({ status: "postponed" }), "not_on_sale_or_moved") && has(why({ status: "sold_out" }), "not_on_sale_or_moved"), "postponed or sold out is out");
ok(has(why({ endDate: "2026-12-30" }), "not_on_now_or_soon") && has(why({ date: "2027-02-20", endDate: null }), "not_on_now_or_soon"), "ended or weeks away is out");
ok(has(why({ occurrences: ["2026-12-20", "2027-02-20"] }), "not_on_now_or_soon"), "a run with no date soon is out");
ok(has(why({ hasPhoto: false }), "no_photo") && has(why({ lat: null }), "no_location"), "no photo or no location is out");
ok(has(why({}, { center: { lat: 28.5384, lng: -81.3789 } }), "too_far") && has(why({ state: "GA", lat: 32.08, lng: -81.09 }), "not_florida"), "Orlando does not get Sarasota's, and Georgia gets none");
const oneDay = { date: today, endDate: today, visitFacts: { start_date: today, end_date: today, start_time: "10:00", end_time: "14:00", timezone: "America/New_York" } };
{
  const party = { name: "Downtown Rooftop Party", date: today, endDate: "2027-01-01", time: "21:00", endTime: "01:00", timezone: "America/New_York", visitFacts: { start_date: today, end_date: "2027-01-01", start_time: "21:00", end_time: "01:00", timezone: "America/New_York" } };
  ok(why(party).length === 0 && why(party, { now: new Date("2027-01-01T05:30:00Z") }).length === 0, "a New Year's Eve party may trend that day and until it closes");
  const late = { ...fresh, observedAt: "2027-01-01T10:00:00Z" };
  ok(has(why(party, { now: new Date("2027-01-01T15:00:00Z"), signal: late }), "over"), "and never on New Year's morning");
}
ok(why(oneDay).length === 0 && has(why(oneDay, { now: new Date("2026-12-31T23:00:00Z") }), "over"), "a morning event is over that evening");
const allWeek = (open, close) => ({ periods: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: open, minute: 0 }, close: { day, hour: close, minute: 0 } })) });
const museum = { id: "ChIJmuseum", name: "The Museum", lat: 27.38, lng: -82.56, status: "OPERATIONAL", hasPhoto: true, oh: allWeek(7, 17), utcOffset: -300 };
const place = (over, at = now) => trendingProblems({ kind: "place", id: museum.id, signal: fresh, place: { ...museum, ...over } }, { center: parrish, now: at });
ok(place({}).length === 0 && has(place({}, new Date("2026-12-31T23:30:00Z")), "closed_now") && has(place({ status: "CLOSED_TEMPORARILY" }), "closed_for_good"), "a place has to be open right now");
{
  const forMs = (item, at) => provenForMs(item, { center: parrish, now: new Date(at) });
  const open = { kind: "place", id: museum.id, signal: fresh, place: museum };
  ok(forMs(open, now) === PROOF_SCREEN_MS && PROOF_SCREEN_MS === 30 * 60000, "an open page may repeat a claim for half an hour at most");
  // The museum shuts at 5 PM, which is 22:00 UTC.
  const late = forMs(open, "2026-12-31T21:48:00Z");
  ok(late > 0 && late <= 12 * 60000 && !has(place({}, new Date(Date.parse("2026-12-31T21:48:00Z") + late)), "closed_now"), `twelve minutes before closing it is good until closing (got ${late / 60000} min)`);
  ok(forMs(open, "2026-12-31T23:30:00Z") === 0 && forMs({ ...open, signal: null }, now) === 0, "closed or unproven is good for no time at all");
  const agedOut = { ...open, signal: { ...fresh, observedAt: new Date(nowMs - 48 * 3600000 + 10 * 60000).toISOString() } };
  ok(forMs(agedOut, now) === 10 * 60000, `a measurement ten minutes from too old is good for ten minutes (got ${forMs(agedOut, now) / 60000})`);
}

// ── a closed park is read about more, not less ──────────────────────────────
const parkRow = (id, name, lat, lng, primaryType) => ({ id, name, lat, lng, primaryType, city: "Orlando", state: "FL", hasPhoto: true, status: "OPERATIONAL" });
const blizzard = parkRow("p-blizzard", "Disney's Blizzard Beach Water Park", 28.352247, -81.5738988, "water_park");
const typhoon = parkRow("p-typhoon", "Disney's Typhoon Lagoon Water Park", 28.3663565, -81.5284507, "water_park");
const studios = parkRow("p-studios", "Universal Studios Florida", 28.4793754, -81.4685422, "tourist_attraction");
const gringotts = parkRow("p-gringotts", "Harry Potter and the Escape from Gringotts", 28.4797801, -81.4699913, "tourist_attraction");
const dec = (list) => ({ schedule: list.map((d) => ({ date: `2026-12-${String(d).padStart(2, "0")}`, type: "OPERATING" })) });
const all31 = Array.from({ length: 31 }, (_, i) => i + 1);
// The real calendars that morning: Blizzard Beach lost Dec 25 to 27, Typhoon Lagoon has no December at all.
const calendars = {
  "ead53ea5-22e5-4095-9a83-8c29300d7c63": dec([20, 21, 22, 23, 24, 28, 29, 30, 31]),
  "b070cbc5-feaa-4b87-a8c1-f94cca037a18": dec([]), "eb3f4560-2383-4a36-9152-6b3e5ed6bc57": dec(all31),
};
const parkFetch = (over = {}) => async (url) => {
  const [, id, what] = /entity\/([^/]+)\/(schedule|live)/.exec(String(url)) || [];
  if (!what) throw new Error("unexpected read " + url);
  if (what === "live") return { ok: true, json: async () => ({ liveData: [{ name: "Harry Potter and the Escape from Gringotts\u2122", status: over.ride || "CLOSED" }] }) };
  return calendars[id] && !over.down ? { ok: true, json: async () => calendars[id] } : { ok: false, status: 503 };
};
const parkRows = [blizzard, typhoon, studios, gringotts];
const readCal = (over) => readParks(parkRows, { today, nowMs, fetchImpl: parkFetch(over), userAgent: "test" });
const parkWhy = (checks, place) => trendingProblems({ kind: "place", signal: fresh, place, park: checks.get(place.id) }, { now });
const cal = await readCal({});
ok(parkWhy(cal.checks, blizzard).join() === "park_closed_this_week", "Blizzard Beach, closed most of the week its reads rose, is not trending");
ok(parkWhy(cal.checks, typhoon).join() === "park_closed_today", "Typhoon Lagoon, closed since September, is not trending");
ok(parkWhy(cal.checks, studios).length === 0 && parkWhy(cal.checks, gringotts).length === 0, `a park open all week, and a ride in it, still pass (got ${parkWhy(cal.checks, studios)} / ${parkWhy(cal.checks, gringotts)})`);
ok(parkWhy((await readCal({ ride: "REFURBISHMENT" })).checks, gringotts).join() === "ride_closed", "a ride down for refurbishment is not trending even in an open park");
ok(parkRows.every((p) => has(parkWhy(new Map(), p), "open_unconfirmed")) && (await readCal({ down: true })).checks.size === 0, "with no calendar a park is held, never assumed open");
ok(has(parkProblems(studios, { ...cal.checks.get("p-studios"), checkedAt: "2026-12-29T10:00:00Z" }, { today, nowMs }), "open_unconfirmed"), "an old calendar check confirms nothing");
ok(needsParkCheck(parkRow("x", "Rapids Water Park", 26.77, -80.1, "water_park")) && !parkOf({ name: "Gatorland", lat: 28.3556496, lng: -81.4022109 }) && !parkOf({ name: "Fun Spot America", lat: 28.4652343, lng: -81.4556616 }), "an uncovered water park needs proof it is open; Gatorland and Fun Spot are not inside someone else's park");
ok(openDaysFrom([{ schedule: [{ date: "2026-12-31", type: "EXTRA_HOURS" }] }]).length === 0 && !rideIsDown(null, "x"), "hotel guest hours alone are not an open day");
ok(trendingPlaceRail({ id: "m", name: "St. Armands Circle", primaryType: "shopping_mall", types: ["shopping_mall", "restaurant", "food"] }) === "more"
  && trendingPlaceRail({ id: "r", name: "Tide Tables", primaryType: "seafood_restaurant", types: ["seafood_restaurant", "bar", "restaurant"] }) === "food"
  && trendingPlaceRail({ id: "b", name: "Brewery", primaryType: "brewery", types: ["brewery", "restaurant"] }) === "parties", "a shopping center is not food, a restaurant with a bar is");

// ── collector, read path and audit, end to end ──────────────────────────────
const invRow = (id, over = {}) => ({
  place_id: id, name: "Bok Tower Gardens", lat: 27.387, lng: -82.46, category: "attractions", primary_type: "botanical_garden", google_types: ["botanical_garden", "tourist_attraction"],
  secondary_categories: [], cuisines: [], status: "OPERATIONAL", excluded: false, photo_ref: `places/${id}/photos/x`, signals: { rating: 4.8, reviews: 12000 }, ...over,
});
const db = {
  wf_place_popularity: [{ place_id: "ChIJrising", external_id: "Bok Tower Gardens" }, { place_id: "ChIJwrongtown", external_id: "Bayfront Park" }, { place_id: "ChIJflat", external_id: "Flat Museum" }],
  wf_inventory: [invRow("ChIJrising"), invRow("ChIJwrongtown", { name: "Bayfront Park", primary_type: "city_park" }), invRow("ChIJflat", { name: "Flat Museum", primary_type: "museum" })],
  events: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ ...visit("v" + n, 2), path: "/florida-events/rising-event" })),
  wf_events: [{ slug: "rising-event", created_at: "2026-10-13T00:00:00Z" }],
};
const wikiPoints = { "Bok Tower Gardens": [27.387, -82.46], "Bayfront Park": [25.775, -80.186], "Flat Museum": [27.387, -82.46] };
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => "" });
const fetchImpl = async (url) => {
  const u = String(url);
  const table = /\/rest\/v1\/([a-z_]+)/.exec(u)?.[1];
  if (table) return json(/offset=[1-9]/.test(u) ? [] : db[table] || []);
  if (u.includes("prop=coordinates")) return json({ query: { pages: Object.entries(wikiPoints).map(([title, [lat, lon]]) => ({ title, coordinates: [{ lat, lon, primary: true }] })) } });
  if (u.includes("/pageviews/")) return json({ items: u.includes("Flat_Museum") ? series(200, 205) : series(200, 320) });
  throw new Error("unexpected read " + u);
};
const rising = { ...good, id: "wfc:r", curatedSlug: "rising-event", dest: "/florida-events/rising-event", name: "Bayfront Light Nights", hook: utc.hook };
const env = { url: "https://db.example", key: "k" };
const deps = { fetchImpl, rpc: async () => [], google: async () => ({ ok: true, items: [] }) };
const { doc, wiki } = await measureTrends({ env, now, events: [rising, utc, yacht], deps });
ok(doc.items.map((i) => i.id).sort().join() === "ChIJrising,rising-event", `only the measured rises are stored (got ${doc.items.map((i) => i.id)}; ${JSON.stringify(doc.sources)})`);
ok(Object.values(doc.sources).every((s) => s.ok) && wiki.articles["Bok Tower Gardens"].weeks.now === 2240, "each source reports that it worked, and counts are kept for the next run");
ok(wikiPlaces([{ place_id: "ChIJwrongtown", external_id: "Bayfront Park" }], db.wf_inventory, wiki.articles).length === 0, "a Sarasota park never borrows the Miami park's article");
ok(doc.overText.some((i) => i.slug === utc.curatedSlug && i.where === "line"), "the stale UTC line is reported");
ok(overTextIssues([{ ...utc, name: "Kissimmee Festival of Lights & Tree Lighting" }], today)[0]?.where === "name", "a stale name is reported as a name");

const readPlaces = async (ids) => db.wf_inventory.filter((r) => ids.includes(r.place_id));
const readEvents = async (slugs) => [rising, utc].filter((e) => slugs.includes(e.curatedSlug));
const shown = await serveTrending(doc, { center: parrish, now, readPlaces, readEvents });
ok(shown.map((i) => i.id).join() === "rising-event,ChIJrising" && shown.every((i) => i.proof && i.measuredAt), "a Parrish visitor sees both, each with its proof and its date");
ok(shown[0].event.hook === "", "a line naming the finished parade is dropped before it is served");
ok(shown[1].place.trending === true && shown[1].place.trend_reason === shown[1].proof, "only a proven place pulses, and its reason is the proof");
ok((await serveTrending(doc, { center: { lat: 30.33, lng: -81.65 }, now, readPlaces, readEvents })).length === 0, "Jacksonville is not shown Sarasota's");
ok((await serveTrending(doc, { center: parrish, now: new Date(nowMs + 3 * DAY), readPlaces, readEvents })).length === 0, "if measuring stops, the claims stop with it");
ok((await serveTrending(null, { center: parrish, now, readPlaces, readEvents })).length === 0, "no measurement means no claim");
ok((await serveTrending(doc, { center: parrish, now, readEvents, readPlaces: async (ids) => (await readPlaces(ids)).map((r) => ({ ...r, status: "CLOSED_PERMANENTLY" })) })).map((i) => i.id).join() === "rising-event", "a place that closed since the last run is gone at once");
{
  const withEvent = async (row) => (await serveTrending(doc, { center: parrish, now, readPlaces, readEvents: async () => (row ? [row] : []) })).map((i) => i.id).join();
  ok(await withEvent(rising) === "rising-event,ChIJrising" && shown.every((i) => i.goodForMs > 0), "control: an unchanged event is served, with how long it stays good");
  ok(await withEvent(null) === "ChIJrising", "an event with no live record left (cancelled) is gone at once, and the place stays");
  ok(await withEvent({ ...rising, date: "2027-01-02", endDate: "2027-01-02" }) === "ChIJrising", "an event moved to a new date is gone at once, even when the new date is soon");
  ok(await withEvent({ ...rising, time: "20:30:00" }) === "ChIJrising", "an event moved to a new hour is gone until it is measured again");
  ok(await withEvent({ ...rising, status: "sold_out" }) === "ChIJrising", "an event that sold out since the last run is gone at once");
  ok((await serveTrending(doc, { center: parrish, now, readPlaces })).map((i) => i.id).join() === "ChIJrising", "with no way to check an event, no event is claimed");
}
{
  const holiday = eventForTrend({ event_id: "harbor-walk-of-lights-key-west-2026", slug: "harbor-walk-of-lights-key-west-2026", event_name: "Harbor Walk of Lights", tags: ["christmas"], event_status: "scheduled", start_date: "2026-11-27", end_date: "2027-01-04", city: "Key West", state: "FL", lat: 24.56, lng: -81.8, official_event_url: "https://example.org/h" });
  ok(holiday.image && holiday.visitFacts.photoAttr && holiday.photoAttrHref, "a holiday event's photo is served with its credit");
  // The reader itself, on catalog rows, through the same request the route sends.
  const row = (over = {}) => ({ event_id: "ev-1", slug: "rising-event", event_name: "Bayfront Light Nights", event_status: "scheduled", start_date: "2026-12-20", end_date: "2027-01-03", venue: "Bayfront", city: "Sarasota", state: "FL", lat: 27.387, lng: -82.46, hero_image: "/guides/x.jpg", official_event_url: "https://example.org/e", ...over });
  const asked = [];
  const reads = (rows, status = 200) => eventReader(env, { today, fetchImpl: async (url) => { asked.push(String(url)); return json(rows, status); } });
  const got = async (rows) => (await reads(rows)(["rising-event"])).map((e) => e.curatedSlug).join();
  ok(eventForTrend(row())?.curatedSlug === "rising-event" && await got([row()]) === "rising-event", "control: a scheduled record is read back as its card");
  ok(await got([row({ event_status: "canceled" })]) === "" && await got([row({ event_status: "postponed" })]) === "" && await got([]) === "", "cancelled, postponed and missing records are not");
  ok(await got([row({ ticket_status: "canceled" })]) === "" && await got([row({ ticket_status: "postponed" })]) === "", "nor is one the daily ticket sweep marked cancelled or postponed while its own status still says scheduled");
  ok(await got([row({ ticket_status: "on_sale" })]) === "rising-event", "control: an ordinary ticket status changes nothing");
  ok(asked.every((u) => !/event_id\.in/.test(decodeURIComponent(u))), "an ordinary slug is asked for once");
  const many = Array.from({ length: 130 }, (_, i) => `a-long-enough-event-name-for-a-real-page-${i}`);
  asked.length = 0;
  await reads([])(many);
  ok(asked.length === 3 && asked.every((u) => u.length < 7000), `many events are read in parts a server accepts (got ${asked.map((u) => u.length)})`);
  const stored = { items: [event(rising, fresh)] };
  ok(await eventsUnreadable(stored, reads([row()])) === false && await eventsUnreadable({ items: [] }, reads([], 500)) === false, "control: the job is content when visitors' read works, or when there is no event to read");
  ok(await eventsUnreadable(stored, reads([], 500)) === true && await eventsUnreadable(stored, reads([])) === true, "and reports it when that read fails or comes back empty");
  ok(await eventsUnreadable(stored, null) === true, "or when there is no public key to read with");
  const inCode = FLORIDA_PULSE_2026_12_28_EVENTS.find((e) => floridaPulseOverlayLiveRow(e.slug));
  ok(new Date() > new Date("2027-01-31") || (await reads([])([inCode.slug])).length === 1 && await eventsUnreadable({ items: [...stored.items, { kind: "event", id: inCode.slug }] }, reads([])) === true, "an event that ships in the code does not hide a dead table");
  // One rule for what is still on: the job may not store what visitors' read will refuse, or it would report itself broken all day.
  const listed = async (over) => (await liveEvents(today, { fetchEvents: async () => [row(over)] })).length;
  ok(await listed({}) === 1 && await listed({ ticket_status: "canceled" }) === 0 && await listed({ ticket_status: "postponed" }) === 0, "the job never stores an event the ticket sweep marked cancelled or postponed");
  asked.length = 0;
  await reads([])(["rising-event"]);
  ok(asked.every((u) => u.startsWith("https://db.example/rest/v1/wf_events?select=event_id,") && decodeURIComponent(u).includes('slug.in.("rising-event")') && !/event_status=/.test(u)), "it reads those slugs whatever their status, and nothing else");
  // The feed's copy of the card may have been loaded hours before the proof was checked.
  const served = { ...rising, date: "2027-01-05", endDate: "2027-01-05", hook: "" };
  ok(provenEventRow({ ...rising, date: "2027-01-03", endDate: "2027-01-03" }, served).date === "2027-01-05", "a moved event prints its new date, never the feed's old one");
  const feedCard = { ...rising, image: "/feed.jpg", url: "https://partner.example/t", ticketed: true, hook: "Santa's Grand Arrival Parade", visitFacts: { photoAttr: "Jo Lee" } };
  const record = { ...rising, url: "", hook: "", visitFacts: {} };
  ok(provenEventRow(feedCard, { ...record, venue: "New Hall" }).venue === "New Hall", "an event moved to another venue on the same night prints the new one");
  const kept = provenEventRow(feedCard, record);
  ok(kept.image === "/feed.jpg" && kept.visitFacts.photoAttr === "Jo Lee" && kept.url === feedCard.url && kept.ticketed === true && kept.hook === "" && provenEventRow(undefined, served) === served, "control: an unmoved one keeps the feed's photo, its credit and its ticket link, with the checked line");
  let threw = false;
  try { await reads([], 500)(["rising-event"]); } catch { threw = true; }
  ok(threw, "a failed read is an error, never an empty answer");
}

const clean = await auditServed(doc, { events: [rising], readPlaces, now });
ok(clean.checked > 0 && clean.violations.length === 0 && Object.keys(clean.byArea).length === TREND_AUDIT_AREAS.length, "the audit checks every area and passes a clean document");
const moved = await auditServed(doc, { events: [{ ...rising, status: "postponed" }], readPlaces, now });
ok(moved.violations.length === 0 && moved.checked > 0 && moved.checked < clean.checked, "an event postponed after it was stored is served to no area, and the rest still is");
const planted = { ...doc, items: [...doc.items, event(rising, fresh), event({ ...utc, curatedSlug: "gone" }, fresh)] };
const plantedSeen = await auditServed(planted, { events: [rising], readPlaces, now });
ok(plantedSeen.violations.length === 0 && plantedSeen.checked > clean.checked, "a stored card with no live row behind it is served to no area");
// The audit still has to be able to fail: with a serve step that lets anything through, it says so.
const letsAll = async (d) => d.items.map((i) => ({ ...i }));
const leaky = await auditServed(planted, { events: [{ ...rising, status: "postponed" }], readPlaces, now, serve: letsAll });
ok(leaky.violations.some((v) => v.id === "gone") && leaky.violations.some((v) => v.id === "rising-event" && has(v.reasons, "not_on_sale_or_moved")), "the audit catches a postponed event and a card with no live row if serving ever lets them through");

// ── ticketed shows, concerts and games (owner, 2026-12-31: "Add them") ───────
{
  const wikiUrl = (t) => "https://en.wikipedia.org/wiki/" + t;
  const act = (name, article) => ({ name, ...(article ? { externalLinks: { wiki: [{ url: wikiUrl(article) }] } } : {}) });
  const tm = (over = {}) => ({
    id: "G5v1", name: "Styx", url: "https://www.ticketmaster.com/event/G5v1", classifications: [{ segment: { name: "Music" }, genre: { name: "Rock" } }],
    images: [{ ratio: "16_9", width: 1024, url: "https://s1.ticketm.net/dam/a/1/x.jpg" }], dates: { status: { code: "onsale" }, start: { localDate: "2027-01-03", localTime: "20:00:00", dateTime: "2027-01-04T01:00:00Z" } },
    _embedded: { venues: [{ name: "Van Wezel", city: { name: "Sarasota" }, state: { stateCode: "FL" }, location: { latitude: "27.34", longitude: "-82.55" } }], attractions: [act("Styx", "Styx_(band)")] }, ...over,
  });
  const named = (name, ...attractions) => performersOf({ ...tm(), name, _embedded: { attractions } }).map((p) => p.article).join();
  ok(named("Styx", act("Styx", "Styx_(band)")) === "Styx (band)", "control: the performer's own linked article is the one read");
  ok(named("Styx", act("Styx")) === "", "no link from Ticketmaster means no article: the name is never looked up");
  ok(named("Styx", act("Styx", "Styx")) === "Styx" && !isActArticle({ article: "Styx", about: "River in Greek mythology" }, "Styx") && isActArticle({ article: "Styx (band)", about: "American rock band" }, "Styx"), "a link to the river, not the band, fails on what Wikipedia calls it");
  ok(!isActArticle({ article: "Kansas", lat: 38, about: "U.S. state" }, "Kansas") && !isActArticle({ article: "Chicago", lat: 41.8, about: "City with many bands" }, "Chicago") && !isActArticle({ article: "Styx (band)" }, "Styx"), "a place on the map, or an article with no line about it, is not an act");
  ok(!isActArticle({ article: "Jo Lee", about: "American singer (1951–2026)" }, "Jo Lee") && isActArticle({ article: "Jo Lee", about: "American singer (born 1951)" }, "Jo Lee"), "a singer who just died is read about more, and is never called trending");
  ok(!isActArticle({ article: "Queen", about: "British rock band" }, "Queen Machine"), "an article that forwards to another name is not theirs");
  for (const name of ["Candlelight: The Music of Styx", "A Tribute to Styx", "Styx Night", "Styx Dance Party", "Styx Parking", "Styx VIP Package", "Celebrating Styx", "Rock Legends", "Rumours of Styx", "Styx Mania", "Styx - Cover Band", "Styx: Drag Brunch", "Styx Laser Show", "Styx: A Rave", "Classic Albums Live: Styx", "The Styx Story", "Styx Gift Card", "Styx: Impersonator Show", "Styx: Singalong", "Styx: Sing-Along", "Styx: By Candle Light", "Styx: Rock Orchestra", "Styx: A String Quartet", "Styx: Eras DJ Set", "Styx: Silent Disco", "Styx | Bingo", "Styx - Dance Class", "Styx: Lookalike Show", "Styx: Hologram", "Styx: Homage", "Styx Live by The Rivers", "Styx - Bus Transportation", "Styx: As Played by The Rivers", "Styx: Tributo", "Styx: The Concert Movie", "Styx Live - Early Entry", "Styx - Premium Seating"]) ok(named(name, act("Styx", "Styx_(band)")) === "", `borrows the name, so gets no rise: "${name}"`);
  ok(named("Bruno", act("Bruno Mars", "Bruno_Mars")) === "" && named("Mercury Rising", act("Queen Tribute", "Queen_(band)")) === "", "the event, the performer and the article must all carry one name");
  for (const name of ["Styx", "STYX", "Styx: The Mission", "An Evening with Styx", "Styx with REO Speedwagon", "Styx & REO Speedwagon", "Styx w/ Heart", "Styx - Stadium Tour", "Styx Live", "2027 Styx"]) ok(named(name, act("Styx", "Styx_(band)")) !== "", `control: billed as the act itself: "${name}"`);
  const game = { ...tm(), name: "Orlando Magic vs. Los Angeles Lakers (Star Wars Night)", classifications: [{ segment: { name: "Sports" } }], _embedded: { ...tm()._embedded, attractions: [act("Orlando Magic", "Orlando_Magic"), act("Los Angeles Lakers", "Los_Angeles_Lakers")] } };
  ok(performersOf(game).length === 2 && performersOf({ ...game, name: "Preseason: Orlando Magic v. Miami Heat" }).length === 1 && performersOf({ ...game, name: "Los Angeles Lakers at Orlando Magic" }).length === 2, "a game with a theme night is still the game");
  const solo = { ...game, _embedded: { ...game._embedded, attractions: [act("Orlando Magic", "Orlando_Magic")] } };
  for (const name of ["Orlando Magic Parking", "Orlando Magic Watch Party", "Orlando Magic Fan Fest at Kia Center", "Orlando Magic Open Practice", "Orlando Magic Arena Tour", "Orlando Magic Season Tickets", "Orlando Magic vs. Miami Heat Watch Party", "Orlando Magic vs. Miami Heat Parking", "Lakers Alumni vs. Orlando Magic Alumni", "Miami Heat vs. Orlando Magic 5K Run", "Miami Heat vs. Orlando Magic Bus Trip", "Miami Heat vs. Orlando Magic Kids"]) ok(performersOf({ ...solo, name }).length === 0, `not a game: "${name}"`);
  for (const about of ["2003 Christmas comedy film", "1978 musical film directed by Randal Kleiser", "Australian animated television show", "American media franchise", "Hero in Greek mythology, shown in plays", "Capital city and stage of history", "American singer (died 2026)", "American singer (1951 – December 2026)", "American singer, 1951–2026", "German composer (1685–1750)", "American singer (1951 – 3 December 2026)", "American singer (1951\u22122026)", "American singer (b. 1951, d. 2026)", "American singer, 1951 to 2026", "Late American singer", "Fictional singer", "American comedy web series", "Musical instrument", "American singer (1951–killed in 2026)", "Defunct American rock band"]) ok(!isActArticle({ article: "Jo Lee", about }, "Jo Lee"), `not a live act: "${about}"`);
  for (const about of ["American comedian and film actor (born 1970)", "1974 musical based on the 1900 book The Wonderful Wizard of Oz", "Musical by Stephen Schwartz and Winnie Holzman", "National Basketball Association team in Orlando, Florida", "Live motorsport event tour and television show", "Clown stage show by Slava Polunin", "Disney ice rink show", "American rock band", "American exhibition basketball team"]) ok(isActArticle({ article: "Jo Lee", about }, "Jo Lee"), `control: a live act: "${about}"`);
  ok(named("Florida Gators Mens Basketball", act("Florida Gators Mens Basketball", "Florida_Gators_men%27s_basketball")) !== "" && isActArticle({ article: "Florida Gators men's basketball", about: "Team representing the University of Florida in basketball" }, "Florida Gators Mens Basketball"), "an apostrophe is not a different team");
  ok(wikiTitleFrom("https://en.wikipedia.org/wiki/Styx_(band)#Tours") === null && wikiTitleFrom("https://fr.wikipedia.org/wiki/Styx") === null && wikiTitleFrom("https://en.wikipedia.org.evil.io/wiki/Styx") === null && wikiTitleFrom("https://en.wikipedia.org/wiki/A%7CB") === null && wikiTitleFrom("https://en.wikipedia.org/wiki/File:X.jpg") === null && wikiTitleFrom("nope") === null, "only a plain English article address is read");

  const row = (over) => showFromTicketmaster(tm(over), { nowMs });
  ok(row()?.dest === "/events/sarasota/styx--tm_G5v1" && row().hasPhoto && row().status === "scheduled", "control: a show on sale becomes the feed's own card row, with our page behind it");
  const start = tm().dates.start;
  for (const [label, over] of Object.entries({
    cancelled: { dates: { ...tm().dates, status: { code: "cancelled" } } }, postponed: { dates: { ...tm().dates, status: { code: "postponed" } } }, "off sale": { dates: { ...tm().dates, status: { code: "offsale" } } },
    "date to be announced": { dates: { ...tm().dates, start: { ...start, dateTBA: true } } }, "already started": { dates: { ...tm().dates, start: { localDate: "2026-12-31", localTime: "07:00:00", dateTime: "2026-12-31T12:00:00Z" } } },
    "stock picture only": { images: [{ ratio: "16_9", width: 1024, url: "https://s1.ticketm.net/dam/c/1/x.jpg" }] }, "in Georgia": { _embedded: { ...tm()._embedded, venues: [{ ...tm()._embedded.venues[0], state: { stateCode: "GA" } }] } }, "a test listing": { test: true },
    "no map point": { _embedded: { ...tm()._embedded, venues: [{ ...tm()._embedded.venues[0], location: undefined }] } },
  })) ok(row(over) === null, `never a pick: ${label}`);

  // The list read: every page or nothing, through the ledger, no secret in an error.
  const pages = (n, status = 200) => async (url) => { calls.push(new URL(url)); return json({ _embedded: { events: [tm({ id: "E" + calls.length })] }, page: { totalPages: n } }, status); };
  let calls = [], granted = 0;
  const allow = async () => { granted++; return true; };
  const list = await fetchFloridaShows({ nowMs, fetchImpl: pages(2), allow, apiKey: "SECRET" });
  const edges = calls.filter((u) => u.searchParams.get("page") === "0").map((u) => [u.searchParams.get("startDateTime"), u.searchParams.get("endDateTime")]).sort();
  ok(calls.length === 8 && granted === 8 && list.events.length === 8 && calls.every((u) => u.searchParams.get("stateCode") === "FL") && edges.length === 4 && edges.every((e, i) => !i || e[0] === edges[i - 1][1]) && Date.parse(edges[3][1]) >= nowMs + 11 * DAY, "the window is read in four parts that meet, each request counted by the ledger");
  calls = [];
  await fetchFloridaShows({ nowMs, fetchImpl: pages(5), allow, apiKey: "SECRET" });
  ok(calls.length === 20, `twenty requests is the most one read may ever make (got ${calls.length})`);
  const failsWith = async (over) => { try { await fetchFloridaShows({ nowMs, fetchImpl: pages(1), allow, apiKey: "SECRET", ...over }); return ""; } catch (e) { return e.message; } };
  ok(await failsWith({ fetchImpl: pages(1, 500) }) === "ticketmaster 500" && await failsWith({ allow: async () => false }) === "ticketmaster budget" && await failsWith({ budgetMs: -1 }) === "ticketmaster slow" && await failsWith({ fetchImpl: pages(9) }) === "ticketmaster list too long" && await failsWith({ fetchImpl: async () => json({ page: { totalPages: 3 } }) }) === "ticketmaster page missing", "a cut short, failed, refused or slow read is a failure and never a short list");
  ok(!/SECRET/.test(await failsWith({ fetchImpl: async (u) => { throw new Error("fetch failed " + u); } })), "and the key never reaches a log");
  let reads = 0;
  const get = (prev, at, fails) => currentShows(prev, { nowMs: at, read: async () => { reads++; if (fails) throw new Error("ticketmaster 500"); return { ...list, at }; } });
  ok((await get(list, nowMs + SHOWS_REREAD_MS - 1)).list === list && reads === 0, "a list under two hours old is not asked for again");
  ok((await get(list, nowMs + SHOWS_REREAD_MS)).list.at > nowMs && reads === 1, "an older one is");
  ok((await get({ ...list, at: nowMs + 3600000 }, nowMs)).list.at === nowMs && (await get({ v: 1, at: nowMs }, nowMs)).list.events.length > 0, "a list dated ahead of the clock, or not a list, is read again");
  const kept = await get(list, nowMs + SHOWS_REREAD_MS, true);
  ok(kept.list === list && kept.error === "ticketmaster 500" && (await get(list, nowMs + 6 * 3600000, true)).list === null, "when that fails the old list serves until it is five hours old, and the job says it failed");

  // Which dates become picks.
  const at = (id, date, over = {}) => ({ ...row(), id: "tm_" + id, date, startsAt: date + "T23:00:00.000Z", ...over });
  const rise = (growthPct) => ({ source: "wikipedia", growthPct, through: "2026-12-30", observedAt: "2026-12-31T10:00:00Z" });
  const pick = (events, signalOf, over = {}) => showItems({ at: nowMs, events }, { now, signalOf, ...over });
  const run8 = [at("b", "2027-01-04"), at("a", "2027-01-03"), at("c", "2027-01-05", { venue: "Ruth Eckerd Hall" })];
  ok(pick(run8, () => rise(80)).map((i) => i.id).join() === "tm_a,tm_c", "an act gets its next date at each hall, not one card a night");
  ok(pick(run8, () => null).length === 0 && pick([at("z", "2027-02-20")], () => rise(80)).length === 0, "no rise or no date soon means no pick");
  const both = pick([at("g", "2027-01-03", { performers: performersOf(game) })], (p) => rise(p.name === "Los Angeles Lakers" ? 90 : 45))[0];
  ok(proofLine(both.signal) === "Wikipedia reads on Los Angeles Lakers up 90% this week" && both.event.performers === undefined, `the card names whose reads rose (got "${proofLine(both.signal)}")`);
  const ours = { ...rising, name: "Styx", date: "2027-01-03", venue: "Van Wezel Performing Arts Hall", city: "Sarasota" };
  ok(pick([at("a", "2027-01-03")], () => rise(80), { curated: [ours] }).map((i) => i.id).join() === "rising-event" && pick([at("a", "2027-01-03")], () => rise(80), { curated: [ours], taken: new Set(["rising-event"]) }).length === 0, "a show Wayfind has its own page for is that page, once");
  const week = { ...ours, date: "2026-12-29", endDate: "2027-01-10" };
  ok(pick([at("a", "2027-01-03")], () => rise(80), { curated: [week] }).map((i) => i.id).join() === "rising-event" && pick([at("a", "2027-01-03")], () => rise(80), { curated: [{ ...week, venue: "Kia Center" }] }).map((i) => i.id).join() === "tm_a", "any night of a run Wayfind has a page for is that page, at that hall only");

  // End to end: measured, served, then gone when it starts or when the list is old.
  const actReads = { "Styx (band)": [1000, 1600], "Flat Band": [1000, 1300], "Tiny Band": [30, 80] };
  const wikiFetch = async (url) => {
    const u = new URL(String(url));
    if (u.pathname.startsWith("/w/api.php") && /Styx|Flat Band|Tiny Band/.test(u.searchParams.get("titles"))) return json({ query: { pages: u.searchParams.get("titles").split("|").map((title) => ({ title, description: "American rock band" })) } });
    const read = Object.entries(actReads).find(([t]) => decodeURIComponent(u.pathname).includes(t.replace(/ /g, "_")));
    return read ? json({ items: series(...read[1]) }) : fetchImpl(url);
  };
  const shows = { v: 1, at: nowMs, events: [at("a", "2027-01-03"), at("f", "2027-01-03", { name: "Flat Band", venue: "Other Hall", performers: [{ name: "Flat Band", article: "Flat Band" }] }), at("t", "2027-01-03", { name: "Tiny Band", venue: "Third Hall", performers: [{ name: "Tiny Band", article: "Tiny Band" }] })] };
  const m = await measureTrends({ env, now, events: [rising], deps: { ...deps, fetchImpl: wikiFetch, shows: async () => ({ list: shows, error: null }) } });
  const later = await measureTrends({ env, now: new Date(nowMs + 13 * 3600000), prevWiki: m.wiki, events: [], deps: { ...deps, shows: async () => ({ list: { ...shows, at: nowMs + 13 * 3600000 }, error: null }), fetchImpl: async (url) => (String(url).includes("/w/api.php") && /Styx/.test(decodeURIComponent(url)) ? json({ query: { pages: [{ title: "Styx (band)", description: "American singer (1951–2026)" }] } }) : wikiFetch(url)) } });
  const same = await measureTrends({ env, now: new Date(nowMs + 13 * 3600000), prevWiki: m.wiki, events: [], deps: { ...deps, shows: async () => ({ list: { ...shows, at: nowMs + 13 * 3600000 }, error: null }), fetchImpl: wikiFetch } });
  ok(same.doc.items.some((i) => i.id === "tm_a"), "control: the show is still a pick that evening");
  ok(!later.doc.items.some((i) => i.id === "tm_a"), "what Wikipedia says an act is gets read again twice a day");
  const show = m.doc.items.find((i) => i.id === "tm_a");
  ok(show && proofLine(show.signal) === "Wikipedia reads on Styx up 60% this week" && !m.doc.items.some((i) => i.id === "tm_f" || i.id === "tm_t") && Object.values(m.doc.sources).every((s) => s.ok), `an act up 60% is stored and one up 30%, or hardly read at all, is not (${JSON.stringify(m.doc.sources)})`);
  const serveAt = async (ms, over = {}) => (await serveTrending(m.doc, { center: parrish, now: new Date(ms), readPlaces, readEvents, ...over })).map((i) => i.id);
  ok((await serveAt(nowMs)).includes("tm_a") && !(await serveTrending(m.doc, { center: { lat: 30.33, lng: -81.65 }, now, readPlaces, readEvents })).length, "it is served near Sarasota and not in Jacksonville");
  ok(!(await serveAt(nowMs + 6 * 3600000)).includes("tm_a"), "a list that could not be read for five hours can no longer say the show is on");
  const startsIn = (ms) => ({ kind: "event", id: "tm_a", signal: fresh, event: { ...show.event, date: today, startsAt: new Date(nowMs + ms).toISOString() } });
  ok(provenForMs(startsIn(10 * 60000), { center: parrish, now }) === 9 * 60000 && has(trendingProblems(startsIn(-1), { now }), "over"), "and it leaves an open page when the show starts");
  const audit = await auditServed(m.doc, { events: [rising], readPlaces, now });
  ok(audit.violations.length === 0 && audit.byArea.Sarasota > audit.byArea.Jacksonville, "the audit reads shows too");
  const oldShow = { ...m.doc, items: [{ ...show, event: { ...show.event, checkedAt: "2026-12-30T00:00:00Z" } }] };
  ok((await auditServed(oldShow, { events: [], readPlaces, now, serve: letsAll })).violations.some((v) => has(v.reasons, "on_sale_unconfirmed")), "and catches one nobody has confirmed lately");
  ok(await eventsUnreadable({ items: [show] }, async () => []) === false, "a list holding only shows does not make the job think our own events are unreadable");
  const news = { ...deps, google: async () => ({ ok: true, items: ["flat band", "flat band death", "flat band cancelled"].map((title) => ({ title, pubDate: "Thu, 31 Dec 2026 02:00:00 -0800" })) }), fetchImpl: wikiFetch, shows: async () => ({ list: shows, error: null }) };
  ok(!(await measureTrends({ env, now, events: [], deps: news })).doc.items.some((i) => i.id === "tm_f"), "a burst of searches for an act is as often bad news as a show, so it proves nothing here");
  const late = await measureTrends({ env, now, events: [rising], deadline: 0, deps: { ...deps, fetchImpl: wikiFetch, shows: async () => ({ list: shows, error: null }) } });
  ok(late.doc.sources.performers.partial === true && m.doc.sources.performers.partial === undefined, "acts nobody had time to look at are not called flat");
  // Wikipedia says "slow down" the moment the places are counted, and means everyone.
  let slowed = false;
  const slowFetch = async (url) => {
    const u = String(url);
    if (u.includes("/pageviews/") && !/Styx|Flat_Band|Tiny_Band/.test(decodeURIComponent(u))) slowed = true;
    return slowed && /wiki(p|m)edia\.org/.test(u) ? { ok: false, status: 429, json: async () => ({}) } : wikiFetch(url);
  };
  const cut = await measureTrends({ env, now, events: [rising], deps: { ...deps, fetchImpl: slowFetch, shows: async () => ({ list: shows, error: null }) } });
  ok(slowed && cut.doc.sources.performers.read === 3 && cut.doc.items.some((i) => i.id === "tm_a") && cut.wiki.performers.articles["Styx (band)"]?.weeks, `the acts are counted before the places can use up what Wikipedia allows (${JSON.stringify(cut.doc.sources)})`);
  const noList = await measureTrends({ env, now, events: [rising], deps: { ...deps, shows: async () => ({ list: null, error: "ticketmaster 500" }) } });
  ok(noList.doc.sources.shows.ok === false && noList.doc.items.length === doc.items.length, "with no ticket list the rest is measured as before, and the job reports it");
  // Two feed rows without our slug are not the same event.
  const feed = [{ id: "tm_other", date: "2027-01-03" }, { id: "tm_a", date: "2027-01-03" }, { id: "wfc:r", curatedSlug: "rising-event" }];
  ok(feedRowOf(feed, { id: "tm_a" })?.id === "tm_a" && feedRowOf(feed, { id: "tm_gone" }) === undefined && feedRowOf(feed, { id: "x", curatedSlug: "rising-event" })?.id === "wfc:r", "a show takes its own feed card, never the first one without a slug");
}

// ── more beaches, parks and museums, by exact article name ──────────────────
{
  const zoo = { article: "Jacksonville Zoo and Gardens", lat: null, about: "Zoo in Jacksonville, Florida, United States" };
  const zooRow = { name: "Jacksonville Zoo and Gardens", locality: "Jacksonville" };
  ok(isNamedHere(zoo, zooRow) && !isNamedHere(zoo, { ...zooRow, locality: "Tampa" }) && !isNamedHere(zoo, { ...zooRow, name: "Jacksonville Zoo" }) && !isNamedHere({ ...zoo, about: "Zoo in Jacksonville, Texas" }, zooRow) && !isNamedHere({ ...zoo, lat: 40, lng: -80 }, zooRow) && !isNamedHere({ ...zoo, about: "Neighborhood and park in Jacksonville, Florida" }, zooRow) && !isNamedHere({ ...zoo, about: "American band from Jacksonville, Florida" }, zooRow) && !isNamedHere({ ...zoo, about: "Reality series set in Jacksonville, Florida" }, zooRow) && !isNamedHere({ ...zoo, about: "Zoo in North Miami, Florida" }, { ...zooRow, locality: "Miami" }) && !isNamedHere({ ...zoo, about: "Former zoo in Jacksonville, Florida" }, zooRow),
    "an article with no map point is this place only with its exact name in its own Florida city");
  ok(wikiPlaces([{ place_id: "z", external_id: "Z" }], [{ place_id: "z", lat: 30.4, lng: -81.6, ...zooRow }], { Z: zoo }).length === 1, "so the Jacksonville zoo can be measured at last");
  ok(isPlaceArticle("Siesta Beach", "Siesta Key Beach") && isPlaceArticle("Fort De Soto Park", "Fort De Soto Park") && !isPlaceArticle("Fort Myers Beach, Florida", "Fort Myers Beach") && !isPlaceArticle("Sarasota, Florida", "Sarasota Jungle Gardens") && !isPlaceArticle("Central Park", "Riverside Park"), "a name that forwards to the town's article is not the place");
  ok(titlesFor("The Ringling Museum").join() === "The Ringling Museum,Ringling Museum" && titlesFor("A|B Park").length === 0 && titlesFor("Beach").length === 0, "only a whole, usable name is asked for");
  const inv = ["a", "b", "c"].map((id) => ({ place_id: id, name: id.toUpperCase() + " State Park" }));
  const readPage = async (after, n) => inv.filter((r) => r.place_id > after).slice(0, n);
  const asked = [];
  const lookup = async (titles) => { asked.push(...titles); return new Map(titles.filter((t) => !/^B/.test(t)).map((t) => [t, { title: t, lat: 28, lng: -82, about: "State park in Florida" }])); };
  const step = (prev, ms = nowMs, over = {}) => growWikiNames(prev, { nowMs: ms, readPage, lookup, perRun: 2, ...over });
  const one = await step(null), two = await step(one.state);
  ok(one.state.cursor === "b" && one.state.links.map((l) => l.place_id).join() === "a" && two.state.cursor === "" && two.state.links.map((l) => l.place_id).join() === "a,c", "places are looked up a page at a time and what was found is kept");
  asked.length = 0;
  ok((await step(two.state, nowMs + 6 * DAY)).looked === 0 && asked.length === 0 && (await step(two.state, nowMs + 8 * DAY)).looked === 2, "once every place is seen it rests for a week");
  ok((await step(null, nowMs, { known: new Set(["a"]) })).state.links.length === 0, "a place that already has its article is not asked about");
  ok((await step(null, nowMs, { lookup: async () => new Map([["A State Park", { title: "A State Park", lat: 28, about: "Town in Florida" }]]) })).state.links.length === 0 && (await step(null, nowMs, { lookup: async () => new Map([["A State Park", { title: "Ocala, Florida", lat: 28, about: "Seat of Marion County, Florida" }]]) })).state.links.length === 0, "an article about a town, by that name or another, is not the park");
  let stuck = null, tries = 0;
  while (!stuck?.cursor && tries < 20) { stuck = (await step({ ...stuck, links: [{ place_id: "a", external_id: "Kept" }] }, nowMs, { lookup: async () => { throw new Error("wikipedia 500"); } })).state; tries++; }
  ok(tries === 6 && stuck.cursor === "b" && stuck.links.length === 1, `a page that never answers is passed over after six tries, and loses nothing (got ${tries})`);
  // In the job: found, placed and measured, with the old links untouched.
  const zooInv = invRow("ChIJzoo", { name: "Jacksonville Zoo and Gardens", primary_type: "zoo", google_types: ["zoo"], locality: "Jacksonville", lat: 30.4, lng: -81.64 });
  const grown = async (url) => {
    const u = new URL(String(url));
    if (/wf_inventory/.test(u.pathname)) return json(u.searchParams.has("primary_type") ? [{ place_id: "ChIJzoo", name: zooInv.name }] : u.searchParams.get("place_id").includes("ChIJzoo") ? [zooInv] : db.wf_inventory);
    if (u.pathname === "/w/api.php" && u.searchParams.get("titles").includes("Zoo")) return json({ query: { pages: [{ title: zooInv.name, description: zoo.about }, ...(await (await fetchImpl("https://en.wikipedia.org/w/api.php?prop=coordinates")).json()).query.pages] } });
    return fetchImpl(url);
  };
  const g = await measureTrends({ env, now, events: [], deps: { ...deps, fetchImpl: grown } });
  ok(g.doc.items.map((i) => i.id).sort().join() === "ChIJrising,ChIJzoo" && g.wiki.names.links.length === 1 && g.doc.sources.wikipedia.ok, `the job finds the zoo by name and measures it (got ${g.doc.items.map((i) => i.id)}; ${JSON.stringify(g.doc.sources)})`);
  const broken = await measureTrends({ env, now, events: [], prevWiki: g.wiki, deps: { ...deps, fetchImpl: async (url) => (/primary_type=/.test(String(url)) ? json([], 500) : grown(url)) } });
  ok(broken.doc.items.length === 2 && broken.doc.sources.wikipedia.namesFailed === undefined, "a finished lookup is not repeated, and its links stay");
  const failed = await measureTrends({ env, now, events: [], deps: { ...deps, fetchImpl: async (url) => (/primary_type=/.test(String(url)) ? json([], 500) : fetchImpl(url)) } });
  ok(failed.doc.items.length === 1 && failed.doc.sources.wikipedia.ok && !!failed.doc.sources.wikipedia.namesFailed, "when that lookup fails, the places already linked are measured as before");
  const noRows = await measureTrends({ env, now, events: [], prevWiki: g.wiki, deps: { ...deps, fetchImpl: async (url) => (/place_id=in.*ChIJzoo/.test(decodeURIComponent(String(url))) ? json([], 500) : grown(url)) } });
  ok(noRows.doc.items.map((i) => i.id).join() === "ChIJrising" && noRows.doc.sources.wikipedia.partial === true, "nor does a failed read of the new places take the old ones down, and the list says it is not whole");
  // A park with a loose old link to a neighbour, now found under its own name.
  const park = invRow("ChIJpark", { name: "Alpha Nature Park", primary_type: "park", google_types: ["park", "tourist_attraction"] });
  const parkFetch2 = async (url) => {
    const u = new URL(String(url));
    if (/wf_place_popularity/.test(u.pathname)) return json(u.searchParams.get("offset") === "0" ? [...db.wf_place_popularity, { place_id: "ChIJpark", external_id: "Alpha Shipwreck" }] : []);
    if (/wf_inventory/.test(u.pathname)) return json(u.searchParams.has("primary_type") ? [{ place_id: "ChIJpark", name: park.name }, { place_id: "ChIJlib", name: "Alpha Library" }] : [...(u.searchParams.get("place_id").includes("ChIJrising") ? db.wf_inventory : []), ...(u.searchParams.get("place_id").includes("ChIJpark") ? [park] : []), ...(u.searchParams.get("place_id").includes("ChIJlib") ? [invRow("ChIJlib", { name: "Alpha Library", primary_type: "library" })] : [])]);
    if (u.pathname === "/w/api.php") return json({ query: { pages: [...["Alpha Nature Park", "Alpha Shipwreck", "Alpha Library"].map((title) => ({ title, coordinates: [{ lat: 27.387, lon: -82.46 }], description: "Site in Florida" })), ...(await (await fetchImpl(url)).json()).query.pages] } });
    return u.pathname.includes("Alpha_Nature") ? json({ items: series(200, 205) }) : fetchImpl(url);
  };
  const a = await measureTrends({ env, now, events: [], deps: { ...deps, fetchImpl: parkFetch2 } });
  ok(a.doc.items.map((i) => i.id).join() === "ChIJrising" && a.wiki.articles["Alpha Nature Park"]?.weeks, `a flat park never borrows its neighbour's rise through an old loose link (got ${a.doc.items.map((i) => i.id)})`);
  // Documents stored before this version hold no line about the article.
  const oldWiki = { v: 1, at: nowMs, articles: { [zooInv.name]: { pointAt: nowMs, lat: null, lng: null, article: zooInv.name } }, names: g.wiki.names };
  ok((await measureTrends({ env, now, events: [], prevWiki: oldWiki, deps: { ...deps, fetchImpl: grown } })).doc.items.some((i) => i.id === "ChIJzoo"), "an article stored by the last version is asked about once more");
  let clock = 0;
  const cut = await measureTrends({ env, now, events: [], prevWiki: { ...g.wiki, names: null }, deadline: Date.now() + 25, deps: { ...deps, fetchImpl: async (url) => { if (/primary_type=/.test(String(url))) { clock++; await new Promise((r) => setTimeout(r, 40)); } return grown(url); } } });
  ok(clock === 1 && cut.wiki.names.doneAt === 0 && cut.doc.sources.wikipedia.partial === true, "a lookup that ran out of time is not marked finished");
  const namesakes = async (url) => { const u = new URL(String(url)); return u.pathname === "/w/api.php" && u.searchParams.get("titles").includes("Zoo") ? json({ query: { pages: [{ title: zooInv.name, description: zoo.about, pageprops: { disambiguation: "" } }] } }) : grown(url); };
  ok((await measureTrends({ env, now, events: [], deps: { ...deps, fetchImpl: namesakes } })).wiki.names.links.length === 0, "a page that only lists namesakes is no article");
  const unread = await measureTrends({ env, now, events: [], prevWiki: { ...g.wiki, names: null }, deps: { ...deps, fetchImpl: async (url) => (new URL(String(url)).pathname === "/w/api.php" ? json({}, 500) : grown(url)) } });
  ok(unread.wiki.names.doneAt === 0 && unread.wiki.names.tries === 1, "nor is one that Wikipedia refused");
  const partAnswer = await measureTrends({ env, now, events: [], deps: { ...deps, fetchImpl: async (url) => { const r = await grown(url); return String(url).includes("/w/api.php") ? json({ ...(await r.json()), continue: { cocontinue: "x" } }) : r; } } });
  ok(partAnswer.wiki === null || Object.values(partAnswer.wiki.articles).every((x) => !x.pointAt), "half an answer from Wikipedia is not kept as \"no map point\"");
}

// ── the real routes, through the real cache ─────────────────────────────────
// Everything above passed on 2026-12-31 while the live panel showed nobody
// anything: both routes read cget()'s wrapper as if it were the document. So
// the routes themselves run here, against the cache they really use.
const realFetch = globalThis.fetch;
const { cset } = await import("../lib/serverCache.js");
const { TREND_DOC_KEY } = await import("../lib/trendEvidence.js");
const pulses = [];
const liveNow = new Date();
// An indoor place, so the answer is the same whatever hour the tests run.
const down = new Set();
let catalog = [];
const indoor = (row) => ({ ...row, name: "City Science Museum", primary_type: "museum", google_types: ["museum"] });
delete process.env.SUPABASE_URL;
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.example";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
process.env.CRON_SECRET = "s";
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (/\/rest\/v1\/wf_inventory/.test(u)) return down.has("places") ? json([], 500) : json(/offset=[1-9]/.test(u) ? [] : db.wf_inventory.map(indoor));
  if (/\/rest\/v1\/wf_events\?/.test(u)) return down.has("events") ? json([], 500) : json(catalog);
  if (/\/rest\/v1\/wf_job_pulse/.test(u)) { pulses.push(JSON.parse(init.body)); return json([]); }
  return json([]);
};
const liveDoc = { ...doc, at: liveNow.toISOString(), items: doc.items.filter((i) => i.kind === "place").map((i) => ({ ...i, signal: { ...i.signal, observedAt: liveNow.toISOString() } })) };
await cset(TREND_DOC_KEY, liveDoc, 3600000);
const { GET: proofGet } = await import("../app/api/trending-now/proof/route.js");
const answer = await (await proofGet(new Request("https://www.gowayfind.com/api/trending-now/proof?lat=27.5859&lng=-82.4254"))).json();
ok(answer.ok === true && answer.items.map((i) => i.id).join() === "ChIJrising" && answer.items[0].proof, `the read route serves the stored list (got ${JSON.stringify(answer).slice(0, 160)})`);

// NEXT_PHASE stands in for the event table, which reads as empty during a build.
process.env.SUPABASE_SERVICE_ROLE_KEY = "service";
process.env.NEXT_PHASE = "phase-production-build";
const { GET: cronGet } = await import("../app/api/cron/trend-evidence/route.js");
const runCron = () => cronGet(new Request("https://www.gowayfind.com/api/cron/trend-evidence", { headers: { authorization: "Bearer s" } })).then((r) => r.json());
const ran = await runCron();
const lastPulse = () => [].concat(pulses.at(-1))[0];
ok(ran.audit?.checked >= 1 && ran.audit.violations.length === 0, `the job really checks what visitors are served (got ${JSON.stringify(ran).slice(0, 200)})`);
ok(lastPulse()?.job === "trending-accuracy" && lastPulse().succeeded >= 1, "and says so in its pulse");
await cset(TREND_DOC_KEY, { v: liveDoc }, 3600000);
await runCron();
ok(lastPulse()?.job === "trending-accuracy" && lastPulse().succeeded === 0 && /BLIND/.test(lastPulse().note), "a list it cannot read is reported as a failure, never as nothing wrong");
{
  // job-watch mails a failure once per note, so a failing run's note may hold no number that moves.
  const evidence = () => pulses.flat().filter((p) => p.job === "trend-evidence").at(-1);
  await runCron();
  const first = evidence().note;
  await runCron();
  ok(evidence().attempted > evidence().succeeded && evidence().note === first && !/\bms=|ok=/.test(first), `a failing source writes the same note every run (got ${first})`);
  await cset(TREND_DOC_KEY, liveDoc, 3600000);
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  await runCron();
  ok(lastPulse().succeeded === 0 && /event records cannot be read/.test(lastPulse().note) && !/shown=/.test(lastPulse().note), `with no public key the job says visitors see nothing (got ${lastPulse().note})`);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
}
{
  // The route again, with an event in the stored list and its catalog record behind it.
  const day = (n) => siteTodayStr(new Date(liveNow.getTime() + n * DAY));
  const record = { event_id: "ev-1", slug: "rising-event", event_name: "Bayfront Light Nights", event_status: "scheduled", start_date: day(-9), end_date: day(9), venue: "Bayfront", city: "Sarasota", state: "FL", lat: 27.387, lng: -82.46, hero_image: "/guides/x.jpg", official_event_url: "https://example.org/e" };
  const signal = { source: "visits", observedAt: liveNow.toISOString() };
  await cset(TREND_DOC_KEY, { ...liveDoc, items: [...liveDoc.items, { kind: "event", id: "rising-event", signal, event: eventForTrend(record) }] }, 3600000);
  const ask = async () => { const r = await proofGet(new Request("https://www.gowayfind.com/api/trending-now/proof?lat=27.5859&lng=-82.4254")); const b = await r.json(); return { status: r.status, ids: b.items.map((i) => i.id).join(), complete: b.complete, body: b }; };
  catalog = [record];
  const both = await ask();
  ok(both.ids === "rising-event,ChIJrising" && both.complete === true && both.body.goodForMs === PROOF_SCREEN_MS && both.body.items.every((i) => i.goodForMs > 0), `control: the route serves a scheduled event with its place (got ${both.ids} ${both.complete})`);
  catalog = [{ ...record, event_status: "canceled" }];
  const cancelled = await ask();
  ok(cancelled.ids === "ChIJrising" && cancelled.complete === true, `an event cancelled after the list was stored is gone from the next answer (got ${cancelled.ids})`);
  catalog = [{ ...record, start_date: day(1), end_date: day(1) }];
  ok((await ask()).ids === "ChIJrising", "and so is one that was moved");
  catalog = [record]; down.add("events");
  const noEvents = await ask();
  ok(noEvents.ids === "ChIJrising" && noEvents.complete === false, "when event records cannot be read, events are left out and the answer says it is incomplete");
  down.add("places");
  const neither = await ask();
  ok(neither.status === 503 && neither.body.ok === false && neither.ids === "", "when nothing can be read the route fails, it does not say nothing is trending");
  down.clear();
  const { items: _none, ...rest } = liveDoc;
  await cset(TREND_DOC_KEY, { ...rest, items: [] }, 3600000);
  ok((await ask()).complete === true, "control: a list measured with every source working and nothing rising is a finding");
  await cset(TREND_DOC_KEY, { ...rest, items: [], sources: { ...rest.sources, wikipedia: { ok: false, error: "500" } } }, 3600000);
  const half = await ask();
  ok(half.body.ok === true && half.complete === false, "one measured while a source was down is not");
  await cset(TREND_DOC_KEY, { ...rest, items: [], sources: { ...rest.sources, performers: { ok: true, partial: true } } }, 3600000);
  ok((await ask()).complete === false, "nor is one that has not got through its list yet");
}
{
  // The job, asking Ticketmaster and Wikipedia for real through its own route and cache.
  const soonAt = new Date(liveNow.getTime() + 3 * DAY), stampLive = (i) => new Date(liveNow.getTime() - (14 - i) * DAY).toISOString().slice(0, 10).replace(/-/g, "") + "00";
  const listing = { id: "LIVE1", name: "Styx", url: "https://www.ticketmaster.com/event/LIVE1", classifications: [{ segment: { name: "Music" } }], images: [{ ratio: "16_9", width: 1024, url: "https://s1.ticketm.net/dam/a/1/x.jpg" }],
    dates: { status: { code: "onsale" }, start: { localDate: siteTodayStr(soonAt), localTime: "20:00:00", dateTime: soonAt.toISOString().slice(0, 19) + "Z" } },
    _embedded: { venues: [{ name: "Van Wezel", city: { name: "Sarasota" }, state: { stateCode: "FL" }, location: { latitude: "27.34", longitude: "-82.55" } }], attractions: [{ name: "Styx", externalLinks: { wiki: [{ url: "https://en.wikipedia.org/wiki/Styx_(band)" }] } }] } };
  const base = globalThis.fetch;
  let lists = 0, reads = 1.5;
  globalThis.fetch = async (url, init) => {
    const u = new URL(String(url));
    if (u.hostname === "app.ticketmaster.com") { lists++; return json({ _embedded: { events: [listing] }, page: { totalPages: 1 } }); }
    if (/rpc\/wf_spend_take/.test(u.pathname)) return json(true);
    if (u.pathname === "/w/api.php") return json({ query: { pages: [{ title: "Styx (band)", description: "American rock band" }] } });
    if (/pageviews/.test(u.pathname)) return json({ items: [...Array(14)].map((_, i) => ({ timestamp: stampLive(i), views: i < 7 ? 1000 : 1000 * reads })) });
    return base(url, init);
  };
  process.env.TICKETMASTER_API_KEY = "k";
  const first = await runCron(), asked = lists;
  const second = await runCron();
  ok(first.items.some((i) => i.id === "tm_LIVE1") && second.items.some((i) => i.id === "tm_LIVE1"), `the job stores a rising show (got ${JSON.stringify(first.sources)})`);
  ok(asked === 4 && lists === 4, `and half an hour later it uses the list it stored (got ${asked}, ${lists})`);
  const seen = await (await proofGet(new Request("https://www.gowayfind.com/api/trending-now/proof?lat=27.5859&lng=-82.4254"))).json();
  const card = seen.items.find((i) => i.id === "tm_LIVE1");
  ok(card?.proof === "Wikipedia reads on Styx up 50% this week" && card.event.url === listing.url && card.event.dest.startsWith("/events/sarasota/"), `a visitor near Sarasota gets it with its proof and its ticket link (got ${JSON.stringify(seen).slice(0, 200)})`);
  delete process.env.TICKETMASTER_API_KEY;
  globalThis.fetch = base;
}
globalThis.fetch = realFetch;

// ── an open page lets go of its proof ───────────────────────────────────────
// Before this, a page left open repeated its first answer for ever: the panel
// asked once per place and never looked at the clock again.
{
  const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  const MIN = 60000, HALF = 30 * MIN;
  const rig = (answers, { url = "/proof?a", start = 1e12 } = {}) => {
    // `at` is the device's clock, `tick` the page's own running clock.
    const r = { at: start, tick: 5000, timers: new Map(), id: 0, loads: [], seen: [] };
    r.clock = () => ({ at: r.at, tick: r.tick });
    r.setTimer = (fn, ms) => { r.timers.set(++r.id, { fn, at: r.tick + ms }); return r.id; };
    r.clearTimer = (id) => r.timers.delete(id);
    // Moves the clock, firing what is due in order, as a browser would.
    r.pass = async (ms) => { const end = r.tick + ms; const to = (t) => { r.at += t - r.tick; r.tick = t; }; for (;;) { const due = [...r.timers].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; r.timers.delete(due[0]); to(due[1].at); due[1].fn(); await settle(); } to(end); await settle(); };
    // A sleeping phone: time goes by, the page's running clock stands still and no timer runs.
    r.sleep = (ms) => { r.at += ms; };
    r.last = () => r.seen.at(-1);
    r.ids = () => (r.last()?.items || []).map((i) => i.id).join();
    r.session = createProofSession({ url, load: (u) => { r.loads.push(u); const a = answers[Math.min(r.loads.length, answers.length) - 1]; return typeof a === "function" ? a(r) : Promise.resolve(a); }, onChange: (a) => r.seen.push(a), clock: r.clock, setTimer: r.setTimer, clearTimer: r.clearTimer });
    return r;
  };
  const good = (items = [{ id: "a", goodForMs: HALF }, { id: "b", goodForMs: 10 * MIN }], over = {}) => ({ ok: true, complete: true, goodForMs: HALF, items, ...over });

  const open = rig([good()]);
  ok(open.last().settled === false && open.ids() === "", "before an answer there is no claim");
  await settle();
  ok(open.ids() === "a,b" && open.last().known === true, "control: a fresh answer is shown");
  await open.pass(9 * MIN);
  ok(open.ids() === "a,b", "control: and stays while it is good");
  await open.pass(MIN);
  ok(open.ids() === "a" && open.last().known === false, "the pick that closes in ten minutes leaves at ten minutes");
  await open.pass(20 * MIN);
  ok(open.ids() === "" && open.last().settled && open.last().known === false, "after half an hour nothing is called trending, and the page does not claim to know that nothing is");
  await open.pass(5 * 60 * MIN);
  ok(open.loads.length === 1 && open.timers.size === 0, "an open page never asks again on a timer");
  open.session.wake(); await settle();
  ok(open.loads.length === 2 && open.ids() === "a,b", "coming back to it asks once and shows the new answer");
  open.session.wake(); open.session.wake(); await settle();
  ok(open.loads.length === 2, "coming back while the answer is good asks nothing");

  const phone = rig([good(), () => Promise.reject(new Error("offline"))]);
  await settle();
  phone.sleep(2 * 60 * MIN);
  ok(liveProof(phone.last(), phone.clock()).items.length === 0, "a phone woken after two hours claims nothing even before its timer runs");
  phone.session.wake(); await settle();
  ok(phone.ids() === "" && phone.last().known === false && phone.loads.length === 2, "and still nothing when the new answer fails");
  phone.session.wake(); await settle();
  ok(phone.loads.length === 2, "a failing site is not asked again within a minute");
  phone.sleep(WAKE_GAP_MS); phone.session.wake(); await settle();
  ok(phone.loads.length === 3, "and is asked again after that");

  let answerSlow;
  const slow = rig([() => new Promise((res) => { answerSlow = res; })]);
  await settle(); slow.sleep(11 * MIN); answerSlow(good()); await settle();
  ok(slow.ids() === "a", "time spent waiting counts: a pick good for ten minutes is over after an eleven minute wait");

  for (const [why, a] of [["a refused answer", { ok: false, items: [] }], ["an answer with no end", { ok: true, complete: true, items: [{ id: "a" }] }], ["an item with no end", good([{ id: "a" }])], ["nonsense", null]]) {
    const bad = rig([a]); await settle();
    ok(bad.ids() === "" && bad.last().settled && bad.last().known === false, `${why} claims nothing`);
  }
  const empty = rig([good([])]); await settle();
  ok(empty.last().known === true && empty.ids() === "", "control: a complete empty answer is known to be empty");
  const partial = rig([good([], { complete: false })]); await settle();
  ok(partial.last().known === false, "an incomplete empty answer is not");
  await empty.pass(HALF);
  ok(empty.last().known === false, "and that knowledge runs out too");
  const back = rig([good()]); await settle(); back.at -= 60 * MIN;
  ok(liveProof(back.last(), back.clock()).items.length === 0, "a clock set back to before the question claims nothing");
  const synced = rig([good([null, { id: "a", goodForMs: HALF }])]); synced.at -= 5; await settle();
  ok(synced.ids() === "a", "a five millisecond clock correction does not throw a good answer away, and an empty entry is skipped");
  synced.at -= 5000;
  ok(liveProof(synced.last(), synced.clock()).items.length === 0, "a five second one is a changed clock");
  const nudged = rig([good()]); await settle();
  await nudged.pass(25 * MIN); nudged.at -= 24 * MIN;
  ok(nudged.ids() === "a", "control: still good at 25 minutes");
  await nudged.pass(5 * MIN);
  ok(nudged.ids() === "", "a clock set back by 24 minutes buys an old claim no extra time");

  let answerParrish;
  const parrishTab = rig([() => new Promise((res) => { answerParrish = res; })], { url: "/proof?parrish" });
  await settle();
  parrishTab.session.close(); // the visitor picks Miami
  const miami = rig([good([{ id: "m", goodForMs: HALF }])], { url: "/proof?miami" });
  const before = parrishTab.seen.length;
  answerParrish(good()); await settle();
  ok(parrishTab.seen.length === before && miami.ids() === "m" && miami.last().url === "/proof?miami", "Parrish's late answer never lands on Miami");
  const reopened = rig([good()], { url: "/proof?miami" });
  ok(reopened.ids() === "" && reopened.last().settled === false, "opening the same place again starts from nothing, not from the old proof");
  await miami.session.close(); await miami.pass(HALF);
  ok(miami.timers.size === 0 && miami.loads.length === 1, "a closed panel leaves no timer behind");
}

// ── wiring ──────────────────────────────────────────────────────────────────
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cron = read("app/api/cron/trend-evidence/route.js"), route = read("app/api/trending-now/proof/route.js"), rails = read("app/components/TrendingRails.js"), home = read("app/home.js");
ok(/recordPulse\("trending-accuracy"/.test(cron) && /auditServed\(shown,/.test(cron) && /doc\.items = doc\.items\.filter\(\(i\) => !bad\.has\(i\.id\)\)/.test(cron), "the hourly job checks what is live, removes what fails and reports it");
ok(JSON.parse(read("vercel.json")).crons.some((c) => c.path === "/api/cron/trend-evidence"), "the job is scheduled");
ok(read("middleware.js").includes('"/api/trending-now/proof"'), "the read route sits behind the same origin guard");
ok(!/SERVICE_ROLE|places\.googleapis|visits:/.test(route), "the read route names no service key, makes no Places call and exposes no visitor counts");
ok(/Trending now near/.test(rails) && /award=\{\{ tone: 1, icon: "📈", label: item\.proof, leads: true \}\}/.test(rails) && !/Coming up nearby|leadEvent|leadCard/.test(rails), "the panel's trending section is the proof list and nothing else");
ok(/provenCard: mode === "trending" \? \(row, proof, rank\)/.test(home) && /const award = proof \? /.test(home), "a proven event is the real event card with its proof on it");
ok(/when\.label \+ \(proof \? "\. Trending: " \+ proof : ""\)/.test(home), "a proven event gives its reason to a screen reader too");
// ".wf8 button{font:inherit}" beats a one-class rule, so the label printed at body size.
for (const file of ["app/components/css.js", "app/components/wfPlaceCard.css"]) {
  // The panel's reset also ate the round border and size of the ‹ › arrows.
  const arrow = /(?:^|\n)([^\n{]*\.wf-rail-nav-btn)\{([^}]*)\}/.exec(read(file));
  ok(arrow && arrow[1].trim() === ".wf-rail-nav-btns .wf-rail-nav-btn" && /width:32px;height:32px/.test(arrow[2]) && /border:1px solid/.test(arrow[2]), `the shelf arrows keep their look inside the panel (${file})`);
  ok(/(?:^|\n)button\.wf-place-card-category\.is-tappable\{[^}]*font-size:8\.5px;font-weight:850/.test(read(file)), `the tappable category label keeps its size inside the panel (${file})`);
}
ok(/\.wf8 \.wf8-mclose\{[^}]*font-size/.test(read("app/components/railMenuCss.js")), "Close keeps its own size inside the panel");
ok(/provenEventRow\(feedRowOf\(posterPool, row\), row\)/.test(home), "a proven event finds its own feed card by feedRowOf and nothing else");
ok(TREND_RADIUS_MI <= 30, "trending near you is local");

if (fail.length) { console.error("test-trending-proof: FAIL\n  " + fail.join("\n  ")); process.exit(1); }
console.log(`test-trending-proof: OK — ${pass} assertions (dated rise, over text, admission, collector, read path, audit) by CALL`);
