// Location-aware OpenAI trends. No network, no credentials, no production
// writes: the ledger, the cache, the session check, and the model are doubles.
//
// Proves: a searched city refetches, switching back to the current city
// refetches, keystrokes do not, a cache hit does not call OpenAI, an invented
// place is dropped, a place in another city is dropped, flag off and a full
// cap return empty, and the cache key is the area slug alone.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  areaFromLocationState,
  areaSlugFromLabel,
  floridaAreaSlug,
  localTrendsCacheKey,
  replayTrendFetches,
  stepTrendFetch,
} from "../lib/localTrendsArea.js";
import { areaPlaceReads, matchTopicsToPlaces } from "../lib/localTrendsMatch.js";
import {
  clearLocalTrendsFlight,
  localTrendsCostEstimate,
  localTrendsMonthlyCap,
  localTrendsPrompt,
  serveLocalTrends,
} from "../lib/localTrends.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };

const TAMPA = { lat: 27.9506, lng: -82.4572 };
const ORLANDO = { lat: 28.5384, lng: -81.3789 };
const COLUMBIA = { place_id: "p-columbia", name: "Columbia Restaurant", city_slug: "tampa", locality: "Tampa", status: "OPERATIONAL", sponsor: true, commission: 40, price: "$$$" };
const OXFORD = { place_id: "p-oxford", name: "Oxford Exchange", city_slug: "tampa", locality: "Tampa", status: "OPERATIONAL", commission: 1 };
const MIAMI = { place_id: "p-miami", name: "Columbia Restaurant", city_slug: "miami", locality: "Miami", status: "OPERATIONAL" };

function citedPayload(topics) {
  return {
    choices: [{
      message: {
        content: JSON.stringify({ topics }),
        annotations: topics.flatMap((topic) => (topic.sources || []).map((url) => ({ type: "url_citation", url_citation: { url } }))),
      },
    }],
  };
}

function memoryCache() {
  const rows = new Map();
  return {
    rows,
    async cacheGet(key) {
      const row = rows.get(key);
      if (!row || row.exp <= Date.now()) return null;
      return { v: row.v, stale: false };
    },
    async cacheSet(key, value, ttl) {
      rows.set(key, { v: value, exp: Date.now() + ttl });
    },
    async cacheDel(key) { rows.delete(key); },
  };
}

function harness(extra = {}) {
  const cache = memoryCache();
  const calls = [];
  const deps = {
    env: {
      WAYFIND_LOCAL_TRENDS: "on",
      WAYFIND_GATE: "open",
      OPENAI_MONTHLY_REQUEST_CAP: "5000",
      ...(extra.env || {}),
    },
    verifySession: extra.verifySession || (async () => ({ id: "user-1", email: "person@example.com", phone: "8135550100" })),
    readLedgerUsed: extra.readLedgerUsed || (async () => 0),
    breakerOpen: async () => null,
    tripBreaker: async () => {},
    apiKey: "test-key-not-real",
    places: extra.places || [COLUMBIA, OXFORD, MIAMI],
    cacheGet: cache.cacheGet,
    cacheSet: cache.cacheSet,
    cacheDel: cache.cacheDel,
    grokBuzzItems: extra.grokBuzzItems || [],
    request: async (req, lane) => {
      calls.push({ content: req.body.messages.map((m) => m.content).join("\n"), lane, model: req.model });
      const payload = extra.payload || citedPayload([{ topic: "Columbia Restaurant", sources: ["https://www.tampabay.com/food/columbia"] }]);
      return { ok: extra.ok !== false, status: extra.status || 200, json: async () => payload, text: async () => JSON.stringify(payload) };
    },
  };
  return { cache, calls, deps };
}

function request(area, extra = "") {
  return {
    url: `https://wayfind.test/api/trends/local?area=${encodeURIComponent(area)}${extra}`,
    headers: { get: () => "Bearer test-token-not-a-real-session" },
  };
}

const openEnv = { signedIn: true };

// ── area identity ──────────────────────────────────────────────────────────
eq(areaSlugFromLabel("Orlando, FL"), "orlando", "a searched city label is the Orlando slug");
eq(areaSlugFromLabel("St. Pete"), "st-petersburg", "a market alias resolves to its slug");
eq(areaSlugFromLabel("Orl"), null, "a keystroke prefix is not a city");
eq(floridaAreaSlug("honolulu"), null, "a non-Florida market is not a trend area");
eq(areaFromLocationState({ ...openEnv, manual: false, deviceLoc: TAMPA }).area, "tampa", "the device point resolves to Tampa, not a neighboring market");
eq(areaFromLocationState({ ...openEnv, manual: true, locName: "Orlando, FL", deviceLoc: TAMPA }), { area: "orlando", source: "searched" }, "a picked city wins over the device point");
eq(areaFromLocationState({ ...openEnv, manual: true, locName: "", near: "Miami, FL", deviceLoc: TAMPA }).area, "miami", "near= is the searched market when the picker has not written a label yet");
eq(areaFromLocationState({ ...openEnv, manual: false, near: "Orlando, FL", deviceLoc: TAMPA }).area, "tampa", "a stale near= does not override the current location");
eq(areaFromLocationState({ ...openEnv, manual: true, locName: "this map area", deviceLoc: TAMPA }).area, null, "a vague map label does not fall through to the pin's city");

const typed = [
  { t: 0, signedIn: true, manual: false, deviceLoc: TAMPA },
  { t: 800, signedIn: true, manual: false, deviceLoc: TAMPA },
  { t: 900, signedIn: true, manual: true, locName: "O", deviceLoc: TAMPA },
  { t: 950, signedIn: true, manual: true, locName: "Or", deviceLoc: TAMPA },
  { t: 1100, signedIn: true, manual: true, locName: "Orlando, FL", deviceLoc: TAMPA },
  { t: 1200, signedIn: true, manual: true, locName: "Orlando, FL", deviceLoc: TAMPA },
  { t: 2000, signedIn: true, manual: true, locName: "Orlando, FL", deviceLoc: TAMPA },
  { t: 2100, signedIn: true, manual: false, deviceLoc: TAMPA },
  { t: 3000, signedIn: true, manual: false, deviceLoc: TAMPA },
];
eq(replayTrendFetches(typed), ["tampa", "orlando", "tampa"], "current area, then the searched city, then current again; keystrokes do not fetch");

const rapid = [
  { t: 0, signedIn: true, manual: false, deviceLoc: TAMPA },
  { t: 200, signedIn: true, manual: true, locName: "Orlando, FL", deviceLoc: TAMPA },
  { t: 400, signedIn: true, manual: true, locName: "Miami, FL", deviceLoc: TAMPA },
];
eq(replayTrendFetches(rapid), ["miami"], "a city change inside the debounce keeps only the latest area");
eq(replayTrendFetches([
  { t: 0, signedIn: true, manual: true, locName: "Parrish" },
  { t: 800, signedIn: true, manual: true, locName: "Orlando" },
  { t: 900, signedIn: true, manual: true, locName: "Parrish" },
]), ["parrish"], "returning to a settled city cancels the abandoned pending request");
const overdue = stepTrendFetch({ settled: null, pending: "orlando", due: 700 },
  { signedIn: true, manual: true, locName: "Parrish" }, 850);
eq({ fire: overdue.fire, pending: overdue.pending }, { fire: null, pending: "parrish" },
  "a delayed timer cannot fetch a city after the active location changed");
eq(replayTrendFetches([{ t: 0, signedIn: false, manual: false, deviceLoc: TAMPA }]), [], "signed out does not fetch");

// ── cache key ──────────────────────────────────────────────────────────────
eq(localTrendsCacheKey("tampa"), "local-trends:v1:tampa", "the cache key is the area slug");
eq(localTrendsCacheKey({ area: "tampa", userId: "user-1", email: "person@example.com" }), null, "an object cannot become a cache key");
ok(!String(localTrendsCacheKey("Tampa")).includes("@") && !String(localTrendsCacheKey("Tampa")).includes("user"), "the slug key has no account identifier");
ok(!/[-+]?\d{1,3}\.\d+/.test(localTrendsCacheKey("tampa")), "the cache key has no coordinate");

const reads = areaPlaceReads("tampa");
ok(reads.documents.includes("city_slug=eq.tampa") && reads.documents.includes("wf_search_documents"), "place matches can come from the search index for that city");
ok(reads.inventory.includes("wf_inventory") && reads.inventory.includes("locality.eq.%22Tampa%22"), "place matches can come from inventory in that city");
ok(areaPlaceReads("st-petersburg").inventory.includes("%22St.%20Petersburg%22"), "a multi-word city is quoted so the filter does not split on the dot");
ok(!/price|sponsor|commission|affiliate|email|phone|user_id/i.test(reads.documents + reads.inventory), "the place read has no commercial column and no visitor field");

// ── server: match, cache, caps ─────────────────────────────────────────────
{
  clearLocalTrendsFlight();
  const h = harness();
  const first = await serveLocalTrends(request("tampa", "&user_id=user-1&email=person@example.com&lat=27.95&lng=-82.45"), h.deps);
  eq(first.body.places.map((p) => p.place_id), ["p-columbia"], "the topic keeps the Tampa place");
  ok(first.body.places[0].trending === true, "a matched place carries the trending signal");
  ok(!("commission" in first.body.places[0]) && !("sponsor" in first.body.places[0]) && !("price" in first.body.places[0]), "commercial fields are not copied onto the result");
  ok(!JSON.stringify(first.body).includes("person@example.com") && !JSON.stringify(first.body).includes("user-1"), "the response does not echo the session");
  ok(!h.calls[0].content.includes("person@example.com") && !h.calls[0].content.includes("user-1") && h.calls[0].content.includes("Tampa"), "the prompt names the city and not the visitor");
  eq(h.calls[0].model, "gpt-4o-mini-search-preview", "the call uses the search model already in the engine");
  eq(h.calls[0].lane.sku, "openai_local_trends", "the call takes the local-trends ledger lane");
  eq(h.calls[0].lane.cap, 1500, "the lane cap defaults to 1,500");
  const stored = h.cache.rows.get("local-trends:v1:tampa").v;
  ok(!JSON.stringify(stored).includes("person@example.com") && !JSON.stringify(stored).includes("27.95"), "the cached row has no visitor and no coordinate");
  const second = await serveLocalTrends(request("tampa"), h.deps);
  eq(second.body.cached, true, "the second visitor for the same area is a cache hit");
  eq(h.calls.length, 1, "a cache hit does not call OpenAI");
  const back = await serveLocalTrends(request("orlando"), harness({
    places: [{ place_id: "p-or", name: "The Void", city_slug: "orlando", locality: "Orlando", status: "OPERATIONAL" }],
    payload: citedPayload([{ topic: "The Void", sources: ["https://www.orlandoweekly.com/the-void"] }]),
  }).deps);
  eq(back.body.places.map((p) => p.place_id), ["p-or"], "a different area is its own cache row");
}

{
  clearLocalTrendsFlight();
  const h = harness({ payload: citedPayload([{ topic: "Made Up Bistro", sources: ["https://www.tampabay.com/invented"] }]) });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places, [], "an invented place that Wayfind does not have is dropped");
  eq(out.body.reason, "no_match", "a drop is an empty result, not an error page");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    places: [MIAMI],
    payload: citedPayload([{ topic: "Columbia Restaurant", sources: ["https://www.miamiherald.com/columbia"] }]),
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places, [], "a place in another city is dropped even when the name matches");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    payload: citedPayload([
      { topic: "Oxford Exchange", sources: ["https://www.tampabay.com/oxford"] },
      { topic: "Columbia Restaurant", sources: ["https://www.tampabay.com/columbia"] },
    ]),
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places.map((p) => p.place_id), ["p-oxford", "p-columbia"], "order follows the cited topics, not a commercial field");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    payload: {
      choices: [{ message: { content: JSON.stringify({ topics: [{ topic: "Columbia Restaurant", sources: ["https://evil.example/columbia"] }] }), annotations: [] } }],
    },
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places, [], "a topic with no cited source is dropped");
}

{
  clearLocalTrendsFlight();
  const off = harness({ env: { WAYFIND_LOCAL_TRENDS: "" } });
  const out = await serveLocalTrends(request("tampa"), off.deps);
  eq(out.body.places, [], "flag off returns an empty list");
  eq(out.body.reason, "flag_off", "flag off names why it is empty");
  eq(off.calls.length, 0, "flag off does not call OpenAI");
  eq(off.cache.rows.size, 0, "flag off does not write the cache");
}

{
  clearLocalTrendsFlight();
  const missing = harness({ env: { OPENAI_MONTHLY_REQUEST_CAP: "" } });
  const out = await serveLocalTrends(request("tampa"), missing.deps);
  eq(out.body.places, [], "a missing account cap returns empty");
  eq(missing.calls.length, 0, "a missing account cap does not call OpenAI");
  const full = harness({ readLedgerUsed: async () => 5000 });
  const capped = await serveLocalTrends(request("tampa"), full.deps);
  eq(capped.body.reason, "account_cap", "a full account cap returns empty");
  eq(full.calls.length, 0, "a full account cap does not call OpenAI");
  const shut = harness({ env: { WAYFIND_GATE: "shut" } });
  const gated = await serveLocalTrends(request("tampa"), shut.deps);
  eq(gated.body.reason, "gate_shut", "a shut gate returns empty");
  eq(shut.calls.length, 0, "a shut gate does not call OpenAI");
  const laneFull = harness({ readLedgerUsed: async (sku) => (sku === "openai_local_trends" ? 1500 : 0) });
  const lane = await serveLocalTrends(request("tampa"), laneFull.deps);
  eq(lane.body.reason, "lane_cap", "the local-trends lane cap returns empty");
  eq(laneFull.calls.length, 0, "a full lane cap does not call OpenAI");
  const lowered = harness({ env: { OPENAI_LOCAL_TRENDS_MONTHLY_CAP: "12" } });
  await serveLocalTrends(request("tampa"), lowered.deps);
  eq(lowered.calls[0].lane.cap, 12, "OPENAI_LOCAL_TRENDS_MONTHLY_CAP overrides the lane cap");
  eq(localTrendsMonthlyCap({ OPENAI_LOCAL_TRENDS_MONTHLY_CAP: "nope" }), 1500, "a bad cap override keeps the hard default");
  clearLocalTrendsFlight();
  const failed = harness({ ok: false, status: 503 });
  const firstFail = await serveLocalTrends(request("tampa"), failed.deps);
  eq(firstFail.body.reason, "provider", "a model error returns empty");
  const secondFail = await serveLocalTrends(request("tampa"), failed.deps);
  eq(secondFail.body.places, [], "a cached failure stays empty");
  eq(failed.calls.length, 1, "a failed refresh is not retried inside the window");
}

{
  clearLocalTrendsFlight();
  let calls = 0;
  const cache = memoryCache();
  const deps = harness().deps;
  deps.cacheGet = cache.cacheGet;
  deps.cacheSet = cache.cacheSet;
  deps.cacheDel = cache.cacheDel;
  deps.request = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 30));
    return { ok: true, status: 200, json: async () => citedPayload([{ topic: "Columbia Restaurant", sources: ["https://www.tampabay.com/columbia"] }]), text: async () => "" };
  };
  const [a, b] = await Promise.all([serveLocalTrends(request("tampa"), deps), serveLocalTrends(request("tampa"), deps)]);
  eq(calls, 1, "two visitors at once share one OpenAI refresh");
  eq(a.body.places.length, 1, "the first waiter still receives the places");
  eq(b.body.places.length, 1, "the second waiter receives the same places");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    grokBuzzItems: [
      { placeId: "p-oxford", town: "Tampa", note: "busy tonight", citations: ["https://x.com/wayfind/status/1"] },
      { placeId: "p-miami", town: "Miami", note: "packed", citations: ["https://x.com/wayfind/status/2"] },
      { placeId: "p-columbia", town: "Tampa", note: "no post", citations: [] },
    ],
  });
  let sawGrokTable = false;
  h.deps.fetchImpl = async (url) => { if (String(url).includes("wf_grok_buzz")) sawGrokTable = true; throw new Error("no live read"); };
  const out = await serveLocalTrends(request("tampa"), h.deps);
  const ids = out.body.places.map((p) => p.place_id);
  ok(ids.includes("p-oxford") && !ids.includes("p-miami"), "a cached X row is kept only when its town is this area");
  ok(!ids.includes("p-columbia") || out.body.places.find((p) => p.place_id === "p-columbia").signal !== "grok_buzz_cache", "an X row without a post is not added by the Grok seam");
  ok(sawGrokTable === false, "this build does not read wf_grok_buzz; a later change can pass cached rows in");
}

{
  const estimate = localTrendsCostEstimate();
  eq(estimate.label, "estimate", "the monthly cost is labeled as an estimate");
  eq(estimate.calls, 1500, "the estimate uses the default monthly cap");
  eq(estimate.sku, "openai_local_trends", "the estimate names the lane");
  ok(estimate.totalUsd > 37 && estimate.totalUsd < 39, `the estimate is about $38 at the cap (got ${estimate.totalUsd})`);
  ok(localTrendsPrompt("tampa").includes("Do not invent a place"), "the prompt forbids invented places");
  ok(localTrendsPrompt("honolulu") == null, "there is no prompt for a non-Florida slug");
}

{
  const disagree = matchTopicsToPlaces(
    [{ topic: "Columbia Restaurant", sources: ["https://www.tampabay.com/columbia"] }],
    [{ place_id: "p-split", name: "Columbia Restaurant", city_slug: "tampa", locality: "Miami", status: "OPERATIONAL" }],
    "tampa",
  );
  eq(disagree, [], "a Tampa slug with a Miami locality is not treated as Tampa");
}

{
  const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
  const hook = readFileSync(new URL("../lib/useLocalTrends.js", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  ok(/useLocalTrends\(\{[\s\S]*signedIn: !!user[\s\S]*manual: manualRef\.current[\s\S]*locName[\s\S]*near: searchRecoveryNear[\s\S]*deviceLoc/.test(home), "the home shell wires the hook to sign-in and location state");
  ok(!/<[A-Za-z]/.test(hook.replace(/^\s*import .*$/gm, "")), "the hook renders no element");
  ok(hook.includes('"/api/trends/local?area="') && hook.includes("stepTrendFetch"), "the hook debounces through the shared location stepper and calls the area API");
  const route = readFileSync(new URL("../app/api/trends/local/route.js", import.meta.url), "utf8");
  const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
  ok(route.includes("serveLocalTrends"), "the route is the thin door to the server");
  ok(mw.includes('"/api/trends/local"'), "the metered route is in the middleware matcher");
}

console.log(`test-local-trends: PASS — ${n} assertions`);
