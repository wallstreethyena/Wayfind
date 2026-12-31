#!/usr/bin/env node
// test-trending-proof — nothing is called trending without a dated rise, and
// nothing that is over, closed, far or wrongly filed gets a card (owner,
// 2026-12-31). Asserted by CALL on the admission rule, the collector, the read
// path and the audit, with that morning's bad cards as fixtures.
import { readFileSync } from "node:fs";
import { eventPastMoments, pastMoments } from "../lib/pastMoments.js";
import {
  TREND_RADIUS_MI, googleSignal, isOutsideReferrer, isRising, isSameName, proofLine, signalProblems, trendingProblems,
  visitCounts, visitSignal, wikiSignal, wikiWeeks, VISIT_RISE,
} from "../lib/trendEvidence.js";
import { auditServed, measureTrends, overTextIssues, serveTrending, wikiPlaces, TREND_AUDIT_AREAS } from "../lib/trendEvidenceRun.js";
import { selectPosterEvents } from "../lib/posterEvents.js";
import { TRENDING_RAIL_DEFS, trendingEventRail } from "../lib/trendingRails.js";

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
ok(why(oneDay).length === 0 && has(why(oneDay, { now: new Date("2026-12-31T23:00:00Z") }), "over"), "a morning event is over that evening");
const allWeek = (open, close) => ({ periods: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: open, minute: 0 }, close: { day, hour: close, minute: 0 } })) });
const museum = { id: "ChIJmuseum", name: "The Museum", lat: 27.38, lng: -82.56, status: "OPERATIONAL", hasPhoto: true, oh: allWeek(7, 17), utcOffset: -300 };
const place = (over, at = now) => trendingProblems({ kind: "place", id: museum.id, signal: fresh, place: { ...museum, ...over } }, { center: parrish, now: at });
ok(place({}).length === 0 && has(place({}, new Date("2026-12-31T23:30:00Z")), "closed_now") && has(place({ status: "CLOSED_TEMPORARILY" }), "closed_for_good"), "a place has to be open right now");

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
const shown = await serveTrending(doc, { center: parrish, now, readPlaces });
ok(shown.map((i) => i.id).join() === "rising-event,ChIJrising" && shown.every((i) => i.proof && i.measuredAt), "a Parrish visitor sees both, each with its proof and its date");
ok(shown[0].event.hook === "", "a line naming the finished parade is dropped before it is served");
ok(shown[1].place.trending === true && shown[1].place.trend_reason === shown[1].proof, "only a proven place pulses, and its reason is the proof");
ok((await serveTrending(doc, { center: { lat: 30.33, lng: -81.65 }, now, readPlaces })).length === 0, "Jacksonville is not shown Sarasota's");
ok((await serveTrending(doc, { center: parrish, now: new Date(nowMs + 3 * DAY), readPlaces })).length === 0, "if measuring stops, the claims stop with it");
ok((await serveTrending(null, { center: parrish, now, readPlaces })).length === 0, "no measurement means no claim");
ok((await serveTrending(doc, { center: parrish, now, readPlaces: async (ids) => (await readPlaces(ids)).map((r) => ({ ...r, status: "CLOSED_PERMANENTLY" })) })).map((i) => i.id).join() === "rising-event", "a place that closed since the last run is gone at once");

const clean = await auditServed(doc, { events: [rising], readPlaces, now });
ok(clean.checked > 0 && clean.violations.length === 0 && Object.keys(clean.byArea).length === TREND_AUDIT_AREAS.length, "the audit checks every area and passes a clean document");
const moved = await auditServed(doc, { events: [{ ...rising, status: "postponed" }], readPlaces, now });
ok(moved.violations.some((v) => v.id === "rising-event" && has(v.reasons, "not_on_sale_or_moved")), "the audit catches an event that was postponed after it was stored");
const planted = { ...doc, items: [...doc.items, event(rising, fresh), event({ ...utc, curatedSlug: "gone" }, fresh)] };
ok((await auditServed(planted, { events: [rising], readPlaces, now })).violations.some((v) => v.id === "gone"), "the audit catches a card with no live row behind it");

// ── wiring ──────────────────────────────────────────────────────────────────
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cron = read("app/api/cron/trend-evidence/route.js"), route = read("app/api/trending-now/proof/route.js"), rails = read("app/components/TrendingRails.js"), home = read("app/home.js");
ok(/recordPulse\("trending-accuracy"/.test(cron) && /auditServed\(shown,/.test(cron) && /doc\.items = doc\.items\.filter\(\(i\) => !bad\.has\(i\.id\)\)/.test(cron), "the hourly job checks what is live, removes what fails and reports it");
ok(JSON.parse(read("vercel.json")).crons.some((c) => c.path === "/api/cron/trend-evidence"), "the job is scheduled");
ok(read("middleware.js").includes('"/api/trending-now/proof"'), "the read route sits behind the same origin guard");
ok(!/SERVICE_ROLE|places\.googleapis|visits:/.test(route), "the read route names no service key, makes no Places call and exposes no visitor counts");
ok(/Trending now near/.test(rails) && /award=\{\{ tone: 1, icon: "📈", label: item\.proof \}\}/.test(rails) && !/Coming up nearby|leadEvent|leadCard/.test(rails), "the panel's trending section is the proof list and nothing else");
ok(/provenCard: mode === "trending" \? \(row, proof, rank\)/.test(home) && /const award = proof \? /.test(home), "a proven event is the real event card with its proof on it");
ok(TREND_RADIUS_MI <= 30, "trending near you is local");

if (fail.length) { console.error("test-trending-proof: FAIL\n  " + fail.join("\n  ")); process.exit(1); }
console.log(`test-trending-proof: OK — ${pass} assertions (dated rise, over text, admission, collector, read path, audit) by CALL`);
