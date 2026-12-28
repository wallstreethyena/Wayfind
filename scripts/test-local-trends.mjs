// Location-aware OpenAI trends. No network, no credentials, no production
// writes: the ledger, the cache, the session check, and the model are doubles.
//
// Proves: a searched city refetches, switching back to the current city
// refetches, keystrokes do not, a cache hit does not call OpenAI, an invented
// place is dropped, a place in another city is dropped, flag off and a full
// cap return empty, and cached empty results retain why they were empty.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  areaFromLocationState,
  areaSlugFromLabel,
  floridaAreaSlug,
  localTrendsCacheKey,
  replayTrendFetches,
  stepTrendFetch,
} from "../lib/localTrendsArea.js";
import { areaPlaceReads, trendCandidates } from "../lib/localTrendsMatch.js";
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
const COLUMBIA_SOURCE = "https://www.tampabay.com/food/columbia";
const OXFORD_SOURCE = "https://www.tampabay.com/food/oxford";

function searchPayload(text, annotations = [], retrieved = annotations.map((citation) => citation.url)) {
  return {
    status: "completed",
    output: [
      { type: "web_search_call", status: "completed", action: { type: "search", sources: retrieved.map((url) => ({ type: "url", url })) } },
      { type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text, annotations }] },
    ],
  };
}

function citedPayload(picks) {
  let text = "";
  const annotations = [];
  for (const { option, reason, url, title = "Fixture source" } of picks) {
    if (text) text += "\n";
    text += `- ${option} | ${reason}`;
    if (!url) continue;
    text += " ";
    const start_index = text.length;
    text += "[citation]";
    annotations.push({ type: "url_citation", url, title, start_index, end_index: text.length });
  }
  return searchPayload(text || "NONE", annotations);
}

const columbiaPick = () => citedPayload([{ option: 1, reason: "Local coverage says the dining room reopened this week", url: COLUMBIA_SOURCE }]);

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
      calls.push({ body: req.body, lane, model: req.model });
      const spec = extra.byModel && extra.byModel[req.model];
      const payload = (spec && spec.payload) || extra.payload || columbiaPick();
      const okFlag = spec ? spec.ok !== false : extra.ok !== false;
      const status = spec ? (spec.status || (okFlag ? 200 : 500)) : (extra.status || 200);
      const text = spec && spec.text != null ? spec.text : (extra.text != null ? extra.text : JSON.stringify(payload));
      return { ok: okFlag, status, json: async () => payload, text: async () => text };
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
  const places = [
    { place_id: "museum", name: "The John and Mable Ringling Museum of Art", city_slug: "sarasota" },
    { place_id: "gardens", name: "Marie Selby Botanical Gardens Downtown Sarasota", city_slug: "sarasota" },
  ];
  const link = "https://selby.org/lights-in-bloom/";
  const h = harness({ places, payload: citedPayload([
    { option: 1, reason: "Ringling Museum event", url: "https://www.vanwezel.org/events/?utm_source=openai", title: "Events | Van Wezel Performing Arts Hall" },
    { option: 2, reason: "Lights in Bloom", url: link },
  ]) });
  const first = await serveLocalTrends(request("sarasota"), h.deps);
  eq(first.body.places.map(p => [p.place_id, p.sources]), [["gardens", [link]]],
    "a numbered museum line cannot borrow another venue's calendar, while the official gardens site survives");
  const cached = await serveLocalTrends(request("sarasota"), h.deps);
  eq([cached.body.cached, cached.body.places, h.calls.length], [true, first.body.places, 1],
    "only supported picks enter the shared cache without a second search");
}
{
  clearLocalTrendsFlight();
  const url = "https://paper.example/events/42";
  const payload = citedPayload([{ option: 1, reason: "Local event", url, title: "What’s on at the Dali this weekend" }]);
  const annotations = payload.output[1].content[0].annotations;
  annotations.unshift({ ...annotations[0], title: "St. Pete art museum events", url: "https://paper.example/calendar?utm_campaign=dali#dali" });
  const h = harness({ places: [{ place_id: "dali", name: "The Dalí Museum", city_slug: "st-petersburg" }], payload });
  const out = await serveLocalTrends(request("st-petersburg"), h.deps);
  eq(out.body.places.map(p => p.sources), [[url]], "a citation title may identify the venue across accents, a tracking parameter or fragment cannot");
}
{
  clearLocalTrendsFlight();
  const h = harness({ payload: citedPayload([{ option: 1, reason: "Columbia event", url: OXFORD_SOURCE, title: "Tampa restaurant events" }]) });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.reason, out.body.places, h.calls.length], ["provider", [], 1],
    "a mismatched citation is an unsupported response, never a verified NONE or a retry");
}
for (const [city_slug, name, url, keep] of [
  ["tampa", "Busch Gardens Tampa Bay", "https://buschgardens.com/tampa/events/", true],
  ["lakewood-ranch", "Main Street At Lakewood Ranch", "https://lakewoodranch.com/event/lwr-main-street-market/", true],
  ["lakewood-ranch", "Main Street At Lakewood Ranch", "https://lakewoodranch.com/event/market/", false],
  ["tampa", "Oxford Exchange", "https://oxfordexchangeother.example/tampa/", false],
  ["tampa", "Columbia Restaurant", "https://calendar.example/%XY", false],
]) {
  clearLocalTrendsFlight();
  const h = harness({ places: [{ place_id: "one", name, city_slug }], payload: citedPayload([{ option: 1, reason: name, url }]) });
  const out = await serveLocalTrends(request(city_slug), h.deps);
  eq(out.body.places.length, keep ? 1 : 0, `venue identity for ${name} at ${url}`);
}
{
  clearLocalTrendsFlight();
  const h = harness();
  const first = await serveLocalTrends(request("tampa", "&user_id=user-1&email=person@example.com&lat=27.95&lng=-82.45"), h.deps);
  eq(first.body.places.map((p) => p.place_id), ["p-columbia"], "the topic keeps the Tampa place");
  ok(first.body.places[0].trending === true, "a matched place carries the trending signal");
  ok(!("commission" in first.body.places[0]) && !("sponsor" in first.body.places[0]) && !("price" in first.body.places[0]), "commercial fields are not copied onto the result");
  ok(!JSON.stringify(first.body).includes("person@example.com") && !JSON.stringify(first.body).includes("user-1"), "the response does not echo the session");
  const body = h.calls[0].body;
  ok(typeof body.input === "string" && body.input.includes("Tampa")
    && !/person@example\.com|user-1|27\.95|-82\.45/.test(body.input), "the input names the city and never the visitor or their coordinates");
  ok(/\b1[.)|:]\s*Columbia Restaurant\b/.test(body.input) && /\b2[.)|:]\s*Oxford Exchange\b/.test(body.input)
    && !body.input.includes("p-columbia"), "the provider sees only numbered, public same-city names");
  eq(h.calls[0].model, "gpt-6-luna", "the local lane uses the supported Responses model");
  eq(body.tools, [{
    type: "web_search", search_context_size: "low",
    user_location: { type: "approximate", city: "Tampa", region: "Florida", country: "US" },
  }], "search receives only the approximate public city and stays on low context");
  eq([body.max_output_tokens, body.max_tool_calls, body.tool_choice, body.store, body.reasoning?.effort], [2048, 1, "required", false, "low"],
    "the non-stored request requires a search, one tool call, and room for low reasoning plus a short answer");
  eq(body.include, ["web_search_call.action.sources"], "the response includes the provider search source list");
  eq(first.body.places[0].sources, [COLUMBIA_SOURCE], "the recommendation preserves its own bound provider citation");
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
    payload: citedPayload([{ option: 1, reason: "Local coverage reports a new event", url: "https://www.orlandoweekly.com/the-void" }]),
  }).deps);
  eq(back.body.places.map((p) => p.place_id), ["p-or"], "a different area is its own cache row");
}

{
  clearLocalTrendsFlight();
  const h = harness({ payload: searchPayload("NONE") });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.reason, out.body.places], ["no_match", []], "only an explicit NONE after a completed search is a successful empty result");
  const cached = await serveLocalTrends(request("tampa"), h.deps);
  eq([cached.body.reason, cached.body.cached, h.calls.length], ["no_match", true, 1],
    "an actual no-match stays accurate until the shared cache expires");
}

{
  clearLocalTrendsFlight();
  const h = harness({ places: [MIAMI] });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.reason, out.body.places, h.calls.length], ["no_places", [], 0],
    "a place in another city cannot enter the allowlist, even when the name matches");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    payload: citedPayload([
      { option: 2, reason: "Local coverage reports a new pop-up this week", url: OXFORD_SOURCE },
      { option: 1, reason: "Local coverage says the dining room reopened this week", url: COLUMBIA_SOURCE },
    ]),
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places.map((p) => [p.place_id, p.sources]), [["p-oxford", [OXFORD_SOURCE]], ["p-columbia", [COLUMBIA_SOURCE]]],
    "each selected place gets only its own line citation, in returned order");
}

{
  clearLocalTrendsFlight();
  const h = harness({
    payload: citedPayload([{ option: 1, reason: "Read https://example.test/model-written-link for local coverage", url: COLUMBIA_SOURCE }]),
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.places[0]?.topic, out.body.places[0]?.sources], [COLUMBIA.name, [COLUMBIA_SOURCE]],
    "a real provider annotation binds the pick while raw URLs in model text are ignored");
}

{
  clearLocalTrendsFlight();
  const payload = citedPayload([
    { option: 1, reason: "Local coverage says the dining room reopened this week", url: COLUMBIA_SOURCE },
    { option: 2, reason: "This line cannot use the preceding line’s citation" },
  ]);
  payload.output[0].action.sources.push({ type: "url", url: OXFORD_SOURCE });
  const h = harness({ payload });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.reason, out.body.places.map((row) => [row.place_id, row.sources])], ["ok", [["p-columbia", [COLUMBIA_SOURCE]]]],
    "the independently cited row survives, while another row cannot borrow its annotation or a URL from retrieved sources");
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

{
  clearLocalTrendsFlight();
  const h = harness({ env: { OPENAI_LOCAL_TRENDS_MODEL: "gpt-6.1-terra" } });
  await serveLocalTrends(request("tampa"), h.deps);
  eq(h.calls[0].model, "gpt-6.1-terra", "OPENAI_LOCAL_TRENDS_MODEL selects the Responses model");
  const bad = harness({ env: { OPENAI_LOCAL_TRENDS_MODEL: "not a model" } });
  await serveLocalTrends(request("tampa"), bad.deps);
  eq(bad.calls[0].model, "gpt-6-luna", "a malformed model override keeps the default");
}

{
  clearLocalTrendsFlight();
  const payload = columbiaPick();
  payload.output.push({ type: "reasoning", status: "completed" });
  const h = harness({ payload });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(out.body.places.map((p) => p.place_id), ["p-columbia"], "a trailing reasoning item does not hide a completed search");
}

{
  clearLocalTrendsFlight();
  const rejected = JSON.stringify({
    error: {
      message: "Tool 'web_search_preview' is not supported with gpt-6-luna. sk-testsecretvalue1234567890",
      type: "invalid_request_error",
    },
  });
  const h = harness({
    byModel: {
      "gpt-6-luna": { ok: false, status: 400, text: rejected },
      "gpt-6.1-terra": { ok: true },
    },
  });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq(h.calls.map((call) => call.model), ["gpt-6-luna", "gpt-6.1-terra"], "a model that rejects web search is tried once, then the fallback");
  eq(out.body.places.map((p) => p.place_id), ["p-columbia"], "the fallback model can still return places");
  ok(!("detail" in out.body), "the visitor response does not include the provider error");
  const detail = h.cache.rows.get("local-trends:v1:tampa").v.detail;
  ok(typeof detail === "string" && detail.includes("400") && detail.includes("not supported") && detail.includes("gpt-6.1-terra"),
    "the cache records the provider rejection and the fallback model");
  ok(!detail.includes("sk-testsecretvalue1234567890"), "the cached provider error redacts a key");
}

{
  clearLocalTrendsFlight();
  const h = harness({ ok: false, status: 400, text: JSON.stringify({ error: { message: "The server had an error", type: "server_error" } }) });
  const out = await serveLocalTrends(request("tampa"), h.deps);
  eq([out.body.reason, out.body.places, h.calls.length], ["provider", [], 1], "an ordinary provider error does not spend a second model");
  const detail = h.cache.rows.get("local-trends:v1:tampa").v.detail;
  ok(detail.includes("400") && detail.includes("The server had an error"), "the cache keeps the exact provider error");
}

for (const [label, response] of [
  ["HTTP failure", { ok: false, status: 503 }],
  ["truncated completion", { payload: { ...columbiaPick(), status: "incomplete", incomplete_details: { reason: "max_output_tokens" } } }],
  ["malformed completion", { payload: searchPayload("I cannot verify this") }],
  ["unknown candidate", { payload: citedPayload([{ option: 99, reason: "Unlisted venue has a new event", url: COLUMBIA_SOURCE }]) }],
  ["naked link", { payload: searchPayload(`- 1 | Read ${COLUMBIA_SOURCE}`, [], [COLUMBIA_SOURCE]) }],
  ["missing completed search", { payload: { ...searchPayload("NONE"), output: [searchPayload("NONE").output[1]] } }],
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
    return { ok: true, status: 200, json: async () => columbiaPick(), text: async () => "" };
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
  const candidates = trendCandidates([COLUMBIA, OXFORD], "tampa");
  ok(localTrendsPrompt("tampa", candidates).includes("NONE"), "the request offers an explicit no-evidence answer");
  ok(localTrendsPrompt("honolulu") == null, "there is no prompt for a non-Florida slug");
}

{
  const body = {
    input: "Search for public Tampa evidence.", max_output_tokens: 500, max_tool_calls: 1, tool_choice: "required", store: false,
    tools: [{ type: "web_search" }],
  };
  const request = { model: "gpt-6-luna", apiKey: "test-provider-key-not-real", body };
  const lane = { sku: "openai_local_trends", cap: 12 };
  const ledgerUrl = "https://ledger.example.test/rest/v1/rpc/wf_spend_take";
  const providerUrl = "https://api.openai.com/v1/responses";
  const wrapperUrl = new URL("../lib/paidOpenAi.js", import.meta.url).href;

  // The real wrapper reads environment configuration. Run each case with its
  // own explicit environment and transport instead of reading the caller's.
  const runWrapper = (gate, allowGrant) => {
    const source = `
      import { paidOpenAiWebSearch } from ${JSON.stringify(wrapperUrl)};
      const request = ${JSON.stringify(request)};
      const lane = ${JSON.stringify(lane)};
      const calls = [];
      globalThis.fetch = async (url, init) => {
        calls.push({ url: String(url), method: init?.method, body: JSON.parse(init?.body || "null") });
        if (url === ${JSON.stringify(ledgerUrl)}) return Response.json(${JSON.stringify(allowGrant)});
        if (url === ${JSON.stringify(providerUrl)}) return Response.json({ status: "completed" });
        throw new Error("Unexpected network request in paid web-search fixture");
      };
      const invalid = [];
      for (const override of [{ max_tool_calls: 2 }, { store: true }, { store: undefined }]) {
        const result = await paidOpenAiWebSearch({ ...request, body: { ...request.body, ...override } }, lane);
        invalid.push([result.status, (await result.json()).reason]);
      }
      const invalidCalls = calls.length;
      const result = await paidOpenAiWebSearch(request, lane);
      const payload = await result.json();
      process.stdout.write(JSON.stringify({ invalid, invalidCalls, status: result.status, providerStatus: payload.status, reason: payload.reason, calls }));
    `;
    return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "--eval", source], {
      env: {
        WAYFIND_GATE: gate,
        SUPABASE_URL: "https://ledger.example.test",
        SUPABASE_SERVICE_ROLE_KEY: "test-ledger-key-not-real",
        OPENAI_MONTHLY_REQUEST_CAP: "5000",
      },
      encoding: "utf8",
      timeout: 8000,
    }));
  };

  const expectedGrant = { url: ledgerUrl, method: "POST", body: { p_sku: lane.sku, p_cap: lane.cap } };
  const allowed = runWrapper("open", true);
  eq(allowed.invalid, Array.from({ length: 3 }, () => [400, "invalid_web_search_payload"]),
    "payloads allowing extra tool calls or storage are rejected");
  eq(allowed.invalidCalls, 0, "invalid payloads are rejected before reaching the ledger or provider");
  eq(allowed.status, 200, "the valid web search returns the provider response");
  eq(allowed.providerStatus, "completed", "the provider payload reaches the caller");
  eq(allowed.calls, [
    expectedGrant,
    { url: providerUrl, method: "POST", body: { ...body, model: request.model } },
  ], "one successful grant precedes exactly one Responses API POST");
  const shut = runWrapper("shut", true);
  eq([shut.reason, shut.calls], ["gate_shut", []], "a shut gate reaches neither the ledger nor the provider");
  const denied = runWrapper("open", false);
  eq([denied.reason, denied.calls], ["monthly_request_cap_reached_or_ledger_unavailable", [expectedGrant]],
    "a denied ledger grant never reaches the provider");
}

{
  const disagreement = { ...MIAMI, place_id: "p-split", city_slug: "tampa" };
  const duplicateName = { ...COLUMBIA, place_id: "p-duplicate", name: " Columbia Restaurant " };
  const closed = { ...OXFORD, place_id: "p-closed", name: "Closed Tampa Fixture", status: "CLOSED_PERMANENTLY" };
  eq(trendCandidates([COLUMBIA, MIAMI, disagreement, { ...COLUMBIA }, closed, OXFORD], "tampa"),
    [{ place_id: COLUMBIA.place_id, name: COLUMBIA.name }, { place_id: OXFORD.place_id, name: OXFORD.name }],
    "the allowlist keeps stable input order with distinct public names, and rejects cross-city or closed records");
  eq(trendCandidates([COLUMBIA, duplicateName, OXFORD], "tampa"),
    [{ place_id: OXFORD.place_id, name: OXFORD.name }], "an identical public label shared by different IDs is ambiguous and excluded");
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
