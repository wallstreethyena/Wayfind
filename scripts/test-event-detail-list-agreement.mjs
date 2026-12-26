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
function postgrest(url) {
  const q = new URL(url).searchParams;
  const want = JSON.parse(String(q.get("v") || "cs.[]").slice(3));
  const matches = (r) => {
    if (!/^ev.*\|/.test(r.k)) return false;
    if (!r.v.some((e) => want.every((w) => e.id === w.id))) return false;
    const gt = q.get("exp");
    if (gt && !(Date.parse(r.exp) > Date.parse(gt.slice(3)))) return false;
    const or = q.get("or");
    if (or && !parseOr(or).some((c) => { const t = Date.parse(r[c.col]); return c.op === "gt" ? t > c.val : t >= c.val; })) return false;
    return true;
  };
  return new Response(JSON.stringify(rows.filter(matches).map(({ v, wrote_at }) => ({ v, wrote_at }))), { status: 200, headers: { "content-type": "application/json" } });
}
const tm = (status) => async (url) => String(url).startsWith("https://cache.example/") ? postgrest(url) : new Response("", { status });

const { resolveEventById } = await import("../lib/eventResolve.js");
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

// 7. Airport links: every /<category>/<city> href must be a page the route serves.
const { AIRPORTS } = await import("../lib/airports.js");
const { LANDING_CITIES } = await import("../lib/landingCities.js");
const { TOWN_HUBS } = await import("../lib/cultureHubs.js");
const { evergreenSlugsFor } = await import("../lib/evergreenCities.js");
// Same set as lib/landing.js landingCityParams(cat), which app/<cat>/[city] serves with dynamicParams=false.
const landingCityParams = (cat) => [...Object.keys(LANDING_CITIES), ...evergreenSlugsFor(cat)].map((city) => ({ city }));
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
console.log(`event-detail-list-agreement: OK (6 resolver scenarios, ${checked} airport links served)`);
