// Location-aware OpenAI trends. No network, no credentials, no production
// writes: the ledger, the cache, the session check, and the model are doubles.
//
// Proves: a searched city refetches, switching back to the current city
// refetches, keystrokes do not, a cache hit does not call OpenAI, an invented
// place is dropped, a place in another city is dropped, flag off and a full
// cap return empty, and cached empty results retain why they were empty.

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
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

function citedPayload(topics) {
  return {
    choices: [{
      finish_reason: "stop",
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
      rows.set(key, { v: value, exp: Date.now() + ttl, ttl });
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
      calls.push({
        content: req.body.messages.map((m) => m.content).join("\n"),
        lane, model: req.model, tokens: req.body.max_completion_tokens, search: req.body.web_search_options,
      });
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
  eq(h.calls[0].model, "gpt-5-search-api", "the local lane calls the supported Chat Completions search model");
  eq(h.calls[0].search, {
    search_context_size: "low",
    user_location: { type: "approximate", approximate: { city: "Tampa", region: "Florida", country: "US" } },
  }, "search receives only the approximate public city and stays on low context");
  eq(h.calls[0].tokens, 500, "the request retains its completion token cap");
  eq(h.calls[0].lane.sku, "openai_local_trends", "the call takes the local-trends ledger lane");
  eq(h.calls[0].lane.cap, 1500, "the lane cap defaults to 1,500");
  const stored = h.cache.rows.get("local-trends:v1:tampa").v;
  eq(h.cache.rows.get("local-trends:v1:tampa").ttl, EIGHT_HOURS, "a successful lookup keeps the area cache open for eight hours");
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
  const cached = await serveLocalTrends(request("tampa"), h.deps);
  eq([cached.body.reason, cached.body.cached, h.calls.length], ["no_match", true, 1],
    "an actual no-match stays accurate until the shared cache expires");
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
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ topics: [{ topic: "Columbia Restaurant", sources: ["https://evil.example/columbia"] }] }), annotations: [] } }],
    },
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places, [], "a topic with no cited source is dropped");
  eq(out.body.reason, "no_match", "a valid completion with no usable citation is a successful empty result");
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
}

for (const [label, response] of [
  ["HTTP failure", { ok: false, status: 503 }],
  ["truncated completion", { payload: { choices: [{ ...citedPayload([]).choices[0], finish_reason: "length" }] } }],
  ["malformed completion", { payload: { choices: [{ finish_reason: "stop", message: { content: '{"topics":' } }] } }],
]) {
  clearLocalTrendsFlight();
  const failed = harness(response);
  const firstFail = await serveLocalTrends(request("tampa"), failed.deps);
  eq([firstFail.body.reason, firstFail.body.cached, firstFail.body.places], ["provider", false, []],
    `${label} is distinguishable from a successful empty lookup`);
  const secondFail = await serveLocalTrends(request("tampa"), failed.deps);
  eq([secondFail.body.reason, secondFail.body.cached, secondFail.body.places], ["provider", true, []],
    `a cached ${label} stays unavailable`);
  eq([failed.calls.length, failed.cache.rows.get("local-trends:v1:tampa").ttl], [1, EIGHT_HOURS],
    `a cached ${label} waits eight hours instead of retriggering paid work`);
}

{
  clearLocalTrendsFlight();
  const h = harness();
  const key = localTrendsCacheKey("tampa");
  await h.cache.cacheSet(key, { area: "tampa", places: [] }, EIGHT_HOURS);
  const originalExpiry = h.cache.rows.get(key).exp;
  const legacy = await serveLocalTrends(request("tampa"), h.deps);
  eq([legacy.body.reason, legacy.body.cached, legacy.body.places, h.calls.length], ["cache_unverified", true, [], 0],
    "a legacy empty cache is uncertainty and does not trigger a refresh");
  eq(h.cache.rows.get(key).exp, originalExpiry, "reading an unverified legacy cache never extends its window");
  h.cache.rows.get(key).exp = Date.now() - 1;
  const refreshed = await serveLocalTrends(request("tampa"), h.deps);
  eq([refreshed.body.reason, refreshed.body.cached, h.calls.length], ["ok", false, 1],
    "an expired legacy cache permits one normal refresh");
}

{
  clearLocalTrendsFlight();
  const h = harness();
  const match = { place_id: COLUMBIA.place_id, name: COLUMBIA.name, topic: COLUMBIA.name,
    sources: ["https://www.tampabay.com/food/columbia"], trending: true, signal: "openai" };
  await h.cache.cacheSet(localTrendsCacheKey("tampa"), { area: "tampa", places: [match] }, EIGHT_HOURS);
  const legacy = await serveLocalTrends(request("tampa"), h.deps);
  eq([legacy.body.reason, legacy.body.cached, legacy.body.places, h.calls.length], ["ok", true, [match], 0],
    "a legacy cache with sourced matches can still be read without a refresh");
}

for (const [label, documents, inventory, reason] of [
  ["both reads failed", null, null, "places_unavailable"],
  ["one read failed with no usable rows", [null, {}], null, "places_unavailable"],
  ["both reads succeeded with no rows", [], [], "no_places"],
]) {
  clearLocalTrendsFlight();
  const h = harness();
  h.deps.places = null;
  h.deps.sb = { url: "https://inventory.test", key: "test-key-not-real" };
  h.deps.fetchImpl = async (url) => {
    const rows = url.includes("wf_search_documents") ? documents : inventory;
    return { ok: rows !== null, json: async () => rows };
  };
  const first = await serveLocalTrends(request("tampa"), h.deps);
  const second = await serveLocalTrends(request("tampa"), h.deps);
  eq([first.body.reason, first.body.places, second.body.reason, second.body.cached, h.calls.length],
    [reason, [], reason, true, 0], `${label} keeps its accurate status and never calls the model`);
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
  const h = harness();
  const key = localTrendsCacheKey("tampa");
  const ordering = [];
  let noteWriteStarted;
  const writeStarted = new Promise((resolve) => { noteWriteStarted = resolve; });
  let finishWrite;
  const allowWrite = new Promise((resolve) => { finishWrite = resolve; });
  h.deps.cacheSet = async (cacheKey, value, ttl) => {
    if (cacheKey === key) {
      noteWriteStarted();
      await allowWrite;
    }
    await h.cache.cacheSet(cacheKey, value, ttl);
    if (cacheKey === key) ordering.push("result stored");
  };
  h.deps.cacheDel = async (cacheKey) => {
    await h.cache.cacheDel(cacheKey);
    if (cacheKey === key + ":lock") ordering.push("lock released");
  };
  const result = serveLocalTrends(request("tampa"), h.deps);
  await writeStarted;
  finishWrite();
  await result;
  eq(ordering, ["result stored", "lock released"], "other server instances keep seeing the lock until the shared cache is written");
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
  eq(localTrendsCostEstimate(1).searchUsd, 0.01, "the published web-search fee is $10 per thousand calls");
  eq(estimate.searchUsd, 15, "the web-search fee estimate scales to the unchanged monthly call cap");
  eq([estimate.tokenUsd, estimate.totalUsd], [null, null], "unverified token and all-in prices stay unspecified");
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
