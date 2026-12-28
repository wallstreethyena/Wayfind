#!/usr/bin/env node
/**
 * test-event-detail-list-agreement (2026-12-26).
 *
 * A crawl found 7 /events/<city>/<slug>--tm_<id> pages that 404ed at request
 * time although the city list had just linked them, and every one answered 200
 * when re-requested alone. Root cause, by code path:
 *   1. The list (app/api/events/route.js) serves a cached feed row up to 30 days
 *      past `exp` (cget staleMs: 30 * DAY); the detail fallback
 *      (lib/eventResolve.js resolveCachedTicketmaster) demanded `exp > now`, so
 *      a row the list still linked had no page when Ticketmaster rate-limited.
 *   2. A transient miss (429/5xx/network + no cached copy) returned null and the
 *      page called notFound(): a permanent 404 for a "try again" condition.
 *   3. The cache check used the start date only; the list keeps a multi-day run
 *      until its last day (lastEventDay).
 * This test CALLS resolveEventById with a stubbed fetch that emulates the
 * PostgREST filters the resolver sends, a pinned clock and no real env.
 * Also locks that every /<category>/<city> link in the airport data is a page
 * its route actually serves (/things-to-do/st-augustine is withheld, 404 live).
 */
import { register } from "node:module";
// Extensionless relative imports in lib/landing.js (same hook check-trip-cross-links uses).
register("./lib/placeDataNodeHook.mjs", import.meta.url);

// Hermetic: clear every variable the resolver and lib/serverCache.js sbEnv() read, by name, then set fakes.
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
delete process.env.TICKETMASTER_API_KEY;
process.env.SUPABASE_URL = "https://cache.example";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
process.env.TICKETMASTER_API_KEY = "test-ticketmaster-key";

const NOW = Date.parse("2026-12-26T13:00:00Z");
const RealDate = Date;
class FakeDate extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
}
globalThis.Date = FakeDate;

let failures = 0;
const fail = (m) => { failures++; console.error("FAIL: " + m); };

const ev = (over = {}) => ({
  id: "tm_Z7r9jZ1A7-_vw", name: "Blue Man Group", date: "2026-12-30", time: "19:00:00", venue: "Dr. Phillips Center", city: "Orlando",
  segment: "Arts & Theatre", genre: "Theatre", image: null, price: null, url: "https://www.ticketmaster.com/event/Z7r9jZ1A7-_vw",
  ticketed: true, source: "Ticketmaster", status: "onsale", ...over,
});
// Rows as wf_places_cache stores them: key, exp, wrote_at, v.
let rows = [];
const parseOr = (expr) => expr.replace(/^\(|\)$/g, "").split(",").map((p) => { const m = /^(\w+)\.(gt|gte)\.(.+)$/.exec(p); return { col: m[1], op: m[2], val: Date.parse(m[3]) }; });
// Every request that reaches the cache host, in order, for the query-shape scenarios.
let cacheReqs = [];
// When true the broad k=like scan never answers (a timeout), as under the crawl.
let hangBroad = false;
// When set, the list feed (k=in.) read answers with this HTTP status (a statement timeout, 503).
let narrowStatus = 0;
const pgInList = (expr) => { const out = []; const re = /"((?:[^"\\]|\\.)*)"/g; let m; while ((m = re.exec(expr))) out.push(m[1].replace(/\\(.)/g, "$1")); return out; };
function postgrest(url) {
  const q = new URL(url).searchParams;
  const kf = String(q.get("k") || "");
  cacheReqs.push({ url: String(url), k: kf });
  if (hangBroad && kf.startsWith("like.")) return Promise.reject(Object.assign(new Error("deadline"), { name: "TimeoutError" }));
  if (narrowStatus && kf.startsWith("in.(")) return Promise.resolve(new Response('{"message":"canceling statement due to statement timeout"}', { status: narrowStatus, headers: { "content-type": "application/json" } }));
  const inKeys = kf.startsWith("in.(") ? new Set(pgInList(kf.slice(3))) : null;
  const want = JSON.parse(String(q.get("v") || "cs.[]").slice(3));
  const matches = (r) => {
    if (inKeys ? !inKeys.has(r.k) : !/^ev.*\|/.test(r.k)) return false;
    if (!r.v.some((e) => want.every((w) => e.id === w.id))) return false;
    const gt = q.get("exp");
    if (gt && !(Date.parse(r.exp) > Date.parse(gt.slice(3)))) return false;
    const or = q.get("or");
    if (or && !parseOr(or).some((c) => { const t = Date.parse(r[c.col]); return c.op === "gt" ? t > c.val : t >= c.val; })) return false;
    return true;
  };
  const limit = Number(q.get("limit") || 1e9);
  const out = rows.filter(matches).sort((a, b) => Date.parse(b.wrote_at) - Date.parse(a.wrote_at)).slice(0, limit).map(({ v, wrote_at }) => ({ v, wrote_at }));
  return new Response(JSON.stringify(out), { status: 200, headers: { "content-type": "application/json" } });
}
const tm = (status) => async (url) => String(url).startsWith("https://cache.example/") ? postgrest(url) : new Response("", { status });
// The resolver logs one compact line when the fallback runs; capture instead of printing.
const infoLines = [];
console.info = (line) => { infoLines.push(String(line)); };

const { resolveEventById } = await import("../lib/eventResolve.js");
const { eventsFeedKey, cityListFeedKeys, cityListFeedQuery, EVENTS_FEED_RULES } = await import("../lib/eventsFeedKey.js");
const { FALL_FEED_CACHE_VERSION } = await import("../lib/curatedFallFeed.js");
const { LANDING_CITIES } = await import("../lib/landingCities.js");
const run = async (id = "tm_Z7r9jZ1A7-_vw") => { try { return { value: await resolveEventById(id) }; } catch (error) { return { error }; } };

// 1. Provider rate-limits; the cached feed row is past `exp` but inside the 30-day stale window the list serves.
rows = [{ k: "ev2|v|rules|28.5|-81.4|60|orlando, fl|", exp: "2026-12-24T00:00:00Z", wrote_at: "2026-12-03T00:00:00Z", v: [ev()] }];
globalThis.fetch = tm(429);
let r = await run();
if (!r.value || r.value.id !== "tm_Z7r9jZ1A7-_vw") fail("429 from Ticketmaster + stale-but-listed feed row -> no page (the crawl's 404): " + (r.error ? r.error.name : JSON.stringify(r.value)));

// 2. Cached row older than the list's 30-day window: the list no longer serves it either, and a transient miss is NOT a 404.
rows = [{ k: "ev2|v", exp: "2026-10-01T00:00:00Z", wrote_at: "2026-09-10T00:00:00Z", v: [ev()] }];
r = await run();
if (r.value !== undefined || !r.error || r.error.name !== "EventSourceUnavailableError") fail("transient provider failure + no cached copy must throw EventSourceUnavailableError, not resolve to null/404: " + JSON.stringify(r));

// 3. Network failure behaves the same way.
globalThis.fetch = async (url) => { if (String(url).startsWith("https://cache.example/")) return postgrest(url); throw new Error("network down"); };
rows = [];
r = await run();
if (!r.error || r.error.name !== "EventSourceUnavailableError") fail("network failure + empty cache must be unavailable, not not-found");

// 4. A definitive provider 404 still wins over any cached row (provider-authority contract).
rows = [{ k: "ev2|v", exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-20T00:00:00Z", v: [ev()] }];
globalThis.fetch = tm(404);
r = await run();
if (r.error || r.value !== null) fail("definitive 404 must stay null (page notFound)");

// 5. A multi-day run whose start date passed stays resolvable until its last day, as on the list.
rows = [{ k: "ev2|v", exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-20T00:00:00Z", v: [ev({ date: "2026-12-20", endDate: "2026-12-28" })] }];
globalThis.fetch = tm(503);
r = await run();
if (!r.value) fail("multi-day row (endDate in the future) listed by the pipeline had no detail page");

// 6. A finished event is still rejected (control: the fix did not open the door to past events).
rows = [{ k: "ev2|v", exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-20T00:00:00Z", v: [ev({ date: "2026-12-20", endDate: "2026-12-22" })] }];
r = await run();
if (!r.error || r.error.name !== "EventSourceUnavailableError") fail("past event must not resolve from cache");

// ── Narrow list-feed lookup (2026-12-26): the broad k=like scan took 2.1 s and passed the 4 s deadline under a crawl ──
const TAMPA_KEY = "ev2|" + FALL_FEED_CACHE_VERSION + "|florida-v4-holiday-discovery-affiliates-20261106|27.9|-82.5|60|tampa, fl|";
const TAMPA_ID = "tm_Z7r9jZ1AA7ara";
const tampaRow = (over = {}) => ({ k: TAMPA_KEY, exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-25T00:00:00Z", v: [ev({ id: TAMPA_ID, city: "Tampa" })], ...over });

// 7a. THE EXACT MISS: Ticketmaster 429, the broad scan never answers, the list feed row is there.
rows = [tampaRow()];
cacheReqs = []; infoLines.length = 0; hangBroad = true;
globalThis.fetch = tm(429);
r = await run(TAMPA_ID);
if (!r.value || r.value.id !== TAMPA_ID) fail("7a: 429 + hung broad scan + row in the Tampa list feed must still resolve: " + (r.error ? r.error.name : JSON.stringify(r.value)));
hangBroad = false;

// 7b. The first cache request is the exact-key one, and its key list IS the list pages' key set.
const first = cacheReqs[0];
if (!first || !first.k.startsWith("in.(")) fail("7b: first cache request must be k=in.(...), got " + (first && first.k.slice(0, 40)));
else {
  const sent = pgInList(first.k.slice(3));
  const expected = cityListFeedKeys();
  if (JSON.stringify(sent) !== JSON.stringify(expected)) fail("7b: sent key list differs from cityListFeedKeys()");
  if (!sent.includes(TAMPA_KEY)) fail("7b: the literal stored Tampa key is not in the lookup: " + TAMPA_KEY);
  if (new Set(expected).size !== expected.length || expected.length !== Object.keys(LANDING_CITIES).length || expected.length < 20) fail("7b: key set control: " + expected.length + " keys for " + Object.keys(LANDING_CITIES).length + " cities");
  if (!/limit=1(&|$)/.test(first.url)) fail("7b: the narrow lookup must be limit=1");
}
if (cacheReqs.some((x) => x.k.startsWith("like."))) fail("7b: a row found in the list feed must not trigger the broad scan");
const logged = infoLines.map((l) => { try { return JSON.parse(l); } catch { return {}; } });
if (JSON.stringify(logged.map((j) => [j.tag, j.id, j.via, Number.isFinite(j.ms)])) !== JSON.stringify([["event_cache_fallback", TAMPA_ID, "list-feed", true]])) fail("7b: expected one event_cache_fallback list-feed log line, got " + JSON.stringify(infoLines));

// 7b2. An id that is in no list feed (home app feed row) falls through to the broad lookup, in that order.
rows = [{ k: "ev2|" + FALL_FEED_CACHE_VERSION + "|rules|28.5|-81.4|25||", exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-25T00:00:00Z", v: [ev({ id: "tm_homeonly" })] }];
cacheReqs = []; infoLines.length = 0;
r = await run("tm_homeonly");
if (!r.value || r.value.id !== "tm_homeonly") fail("7b2: an id outside the list feeds must still resolve through the broad lookup");
if (cacheReqs.length !== 2 || !cacheReqs[0].k.startsWith("in.(") || !cacheReqs[1].k.startsWith("like.")) fail("7b2: expected [in, like] cache requests, got " + JSON.stringify(cacheReqs.map((x) => x.k.slice(0, 8))));
if (infoLines.map((l) => JSON.parse(l).via).join() !== "broad") fail("7b2: expected exactly one via=broad log line, got " + JSON.stringify(infoLines));

// 7c. eventsFeedKey is byte-identical to the formula the route used inline before the extraction.
const oldInline = (lat, lng, radius, city, keyword) => "ev2|" + FALL_FEED_CACHE_VERSION + "|" + EVENTS_FEED_RULES + "|" + Number(lat).toFixed(1) + "|" + Number(lng).toFixed(1) + "|" + (radius || 25) + "|" + String(city || "").toLowerCase().slice(0, 80) + "|" + String(keyword || "").toLowerCase().slice(0, 80);
let cmp = 0;
for (const [lat, lng, radius, city, keyword] of [
  [27.95, -82.46, 60, "Tampa, FL", null], [28.54, -81.38, undefined, "", "Jazz"], [25.7617, -80.1918, 25, "Miami, FL", ""],
  [-33.87, 151.21, 100, "X".repeat(120), "K".repeat(120)], [27.5, -82.5, 1, undefined, undefined], ["27.95", "-82.46", "60", "Tampa, FL", null],
]) { cmp++; if (eventsFeedKey({ lat, lng, radius, city, keyword }) !== oldInline(lat, lng, radius, city, keyword)) fail("7c: eventsFeedKey differs from the old inline formula for " + JSON.stringify([lat, lng, radius, city, keyword])); }
if (cmp < 6) fail("7c: control count");
const tampaQ = cityListFeedQuery(LANDING_CITIES.tampa);
if (tampaQ.lat !== "27.95" || tampaQ.lng !== "-82.46" || tampaQ.radius !== 60 || tampaQ.city !== "Tampa, FL") fail("7c: cityListFeedQuery(tampa) = " + JSON.stringify(tampaQ));

// 7d. A past or called-off row in the list feed is NOT rescued by the broad scan (same eligibility rules as before).
cacheReqs = [];
for (const [label, over] of [["past", { date: "2026-12-20", endDate: "2026-12-22" }], ["called off", { status: "cancelled" }]]) {
  rows = [tampaRow({ v: [ev({ id: TAMPA_ID, city: "Tampa", ...over })] }), { k: "ev2|" + FALL_FEED_CACHE_VERSION + "|rules|28|-82|25||", exp: "2026-12-30T00:00:00Z", wrote_at: "2026-12-20T00:00:00Z", v: [ev({ id: TAMPA_ID, ...over })] }];
  cacheReqs = [];
  globalThis.fetch = tm(503);
  r = await run(TAMPA_ID);
  if (r.value !== undefined || !r.error || r.error.name !== "EventSourceUnavailableError") fail(`7d: ${label} event in the list feed must stay unavailable: ` + JSON.stringify(r));
  if (cacheReqs.some((x) => x.k.startsWith("like."))) fail(`7d: ${label} row must not trigger the broad scan`);
}

// 7g. The list feed read itself fails (PostgREST 500 statement timeout, 503): answer unavailable,
// log the status, and never fall through to the broad scan (it is the slow path that failed the crawl).
for (const status of [500, 503]) {
  rows = [tampaRow()];
  cacheReqs = []; infoLines.length = 0; narrowStatus = status;
  globalThis.fetch = tm(429);
  r = await run(TAMPA_ID);
  narrowStatus = 0;
  if (r.value !== undefined || !r.error || r.error.name !== "EventSourceUnavailableError") fail(`7g: list feed read ${status} must answer unavailable: ` + JSON.stringify(r));
  if (cacheReqs.some((x) => x.k.startsWith("like."))) fail(`7g: list feed read ${status} must not fall through to the broad scan`);
  if (!infoLines.some((l) => /"via":"error"/.test(l) && l.includes('"status":' + status))) fail(`7g: the fallback log must say via=error with status ${status}: ` + JSON.stringify(infoLines));
}

// 7e. A definitive Ticketmaster 404/410 stays null and never reads the cache.
rows = [tampaRow()];
for (const status of [404, 410]) {
  cacheReqs = [];
  globalThis.fetch = tm(status);
  r = await run(TAMPA_ID);
  if (r.error || r.value !== null) fail(`7e: definitive ${status} must stay null`);
  if (cacheReqs.length) fail(`7e: definitive ${status} must not read the cache`);
}

// 7f. Writer and reader cannot drift: the route builds the key and the page builds its URL from lib/eventsFeedKey.js.
import { readFileSync } from "node:fs";
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
const src = (p) => stripComments(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const routeSrc = src("app/api/events/route.js");
const pageSrc = src("app/events/[city]/[slug]/page.js");
const resolveSrc = src("lib/eventResolve.js");
if (!/evK\s*=\s*eventsFeedKey\(/.test(routeSrc)) fail("7f: app/api/events/route.js must build evK with eventsFeedKey(");
if (/"ev2\|"/.test(routeSrc)) fail("7f: the route still carries an inline ev2| key formula");
if (!/cityListFeedQuery\(\s*city\s*\)/.test(pageSrc)) fail("7f: fetchCityEvents must build its URL from cityListFeedQuery(");
// Probe control: the inline formula IS findable (it lives in the shared function); the page must hold none.
const inlineLat = (t) => (t.match(/city\.lat\.toFixed/g) || []).length;
if (inlineLat(src("lib/eventsFeedKey.js")) !== 1 || inlineLat(pageSrc) !== 0) fail("7f: the page carries its own lat/lng formatting instead of cityListFeedQuery");
if (!/cityListFeedKeys\(\)/.test(resolveSrc) || !/k:\s*`in\.\(/.test(resolveSrc)) fail("7f: resolveCachedTicketmaster must query the list feed keys with k=in.(");

// 7. Airport links: every /<category>/<city> href must be a page the route serves.
const { AIRPORTS } = await import("../lib/airports.js");
const { TOWN_HUBS } = await import("../lib/cultureHubs.js");
// The real param set app/<cat>/[city] serves (dynamicParams=false), landlocked beach towns excluded.
const { landingCityParams } = await import("../lib/landing.js");
let checked = 0;
for (const a of AIRPORTS) for (const l of a.towns) {
  const town = /^\/florida\/([a-z0-9-]+)$/.exec(l.href);
  if (town) { checked++; if (!Object.values(TOWN_HUBS).includes(town[1])) fail(`airport ${a.code} links ${l.href}, which app/florida/[town] does not serve (404)`); continue; }
  const m = /^\/(things-to-do|restaurants|nightlife|beaches)\/([a-z0-9-]+)$/.exec(l.href);
  if (!m) { fail(`airport ${a.code} link ${l.href} is not a category/city landing path this test can verify`); continue; }
  checked++;
  if (!landingCityParams(m[1]).some((p) => p.city === m[2])) fail(`airport ${a.code} links ${l.href}, which the route does not serve (404)`);
}
if (checked < 10) fail("airport link control: only " + checked + " links checked");
const jax = AIRPORTS.find((a) => a.code === "JAX");
if (jax.towns.some((l) => l.href === "/things-to-do/st-augustine")) fail("JAX still links withheld /things-to-do/st-augustine");

globalThis.Date = RealDate;
if (failures) { console.error(failures + " failure(s)"); process.exit(1); }
console.log(`event-detail-list-agreement: OK (6 resolver scenarios + 7a-7f narrow list-feed lookup, ${checked} airport links served)`);
