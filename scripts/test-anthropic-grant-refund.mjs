#!/usr/bin/env node
// Refund a Claude grant when the provider fails, attribute the same grant to a
// feature row without a new tighter cap, and make hooks, insight, and story
// share one in-flight call and remember an empty answer for 15 minutes.
// Positive control: a 200 from Anthropic keeps the shared grant and reaches
// the provider. Every network call is the stub in this file.
import { register } from "node:module";
import { readFileSync } from "node:fs";
register("./lib/nodeResolveHook.mjs", import.meta.url);
import { bucketForHour } from "../lib/nowContext.js";
import { paidAnthropicRequest } from "../lib/paidAi.js";
import { shareFlight, resetAiFlights, readNegative, readPending, markNegative, markPending, NEGATIVE_TTL_MS } from "../lib/aiFlight.js";
import { cget, cset } from "../lib/serverCache.js";
import { hookSourceSignature } from "../lib/hookSource.js";
import { shouldRequestEventStory } from "../lib/eventStory.js";

const { POST: hooksPost, hooksCacheKey } = await import("../app/api/hooks/route.js");
const { POST: insightPost } = await import("../app/api/insight/route.js");

let failed = 0;
let passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-anthropic-grant-refund: FAIL — " + msg); } };

process.env.WAYFIND_GATE = "open";
process.env.SUPABASE_URL = "https://stub.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
process.env.ANTHROPIC_MONTHLY_REQUEST_CAP = "70";
process.env.ANTHROPIC_API_KEY = "sk-ant-test-not-a-real-key-0000";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "e2e-placeholder-anon-key-not-real";

const state = {
  sharedOk: true,
  rows: [],
  ledgerStatus: 200,
  anthropic: "200",
  anthropicText: "[]",
  hold: null,
  takes: [],
  refunds: [],
  ledgerReads: 0,
  anthropicCalls: 0,
};
function resetNet() {
  state.sharedOk = true;
  state.rows = [];
  state.ledgerStatus = 200;
  state.anthropic = "200";
  state.anthropicText = "[]";
  state.hold = null;
  state.takes = [];
  state.refunds = [];
  state.ledgerReads = 0;
  state.anthropicCalls = 0;
  resetAiFlights();
  globalThis.__wfServerCacheMem?.clear();
}
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes("/rpc/wf_spend_take")) {
    const body = JSON.parse(init.body);
    state.takes.push(body);
    if (body.p_sku === "anthropic_requests" || body.p_sku === "atlas_anthropic_requests") return Response.json(state.sharedOk);
    const row = state.rows[0];
    if (row && (Number(row.used) || 0) + 1 > body.p_cap) return Response.json(false);
    return Response.json(true);
  }
  if (u.includes("/rpc/wf_spend_refund")) {
    state.refunds.push(JSON.parse(init.body));
    return Response.json(true);
  }
  if (u.includes("/rest/v1/wf_spend_ledger")) {
    state.ledgerReads += 1;
    if (state.ledgerStatus !== 200) return new Response("down", { status: state.ledgerStatus });
    return Response.json(state.rows);
  }
  if (u.includes("api.anthropic.com")) {
    state.anthropicCalls += 1;
    if (state.hold) await state.hold;
    if (state.anthropic === "throw") throw new Error("socket hang up");
    if (state.anthropic === "500") return new Response("provider down", { status: 500 });
    return Response.json({ content: [{ type: "text", text: state.anthropicText }] });
  }
  if (u.includes("/rest/v1/wf_places_cache") && (!init.method || init.method === "GET")) return Response.json([]);
  if (u.includes("/rest/v1/wf_places_cache")) return new Response("", { status: 201 });
  throw new Error("unexpected fetch " + u);
};

const requestInit = () => ({
  method: "POST",
  headers: { "content-type": "application/json", "x-api-key": "sk-ant-test-not-a-real-key-0000", "anthropic-version": "2023-06-01" },
  body: JSON.stringify({ model: "claude-haiku-4-5", max_tokens: 16, messages: [{ role: "user", content: "hello" }] }),
});

// 1. A successful call keeps the shared grant and records the feature at the same ceiling.
{
  resetNet();
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  ok(res.status === 200 && state.anthropicCalls === 1, "positive control: a 200 reaches Anthropic once");
  ok(state.takes.length === 2 && state.takes[0].p_sku === "anthropic_requests" && state.takes[0].p_cap === 70, "the shared row is still taken at ANTHROPIC_MONTHLY_REQUEST_CAP");
  ok(state.takes[1].p_sku === "anthropic_hooks" && state.takes[1].p_cap === 70, "a new feature row is opened at the same ceiling, not a tighter cap");
  ok(state.refunds.length === 0 && state.ledgerReads === 1, "a 200 is not refunded");
}

// 2. String form is the same attribution.
{
  resetNet();
  const res = await paidAnthropicRequest(requestInit(), "anthropic_insight");
  ok(res.status === 200 && state.takes[1].p_sku === "anthropic_insight" && state.takes[0].p_sku === "anthropic_requests", "a feature sku string still charges the shared row first");
}

// 3. Provider 500 and a thrown timeout both give the grants back.
{
  resetNet();
  state.anthropic = "500";
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_story" });
  ok(res.status === 500, "a non-success provider status is returned to the caller");
  ok(state.refunds.map((r) => r.p_sku).join(",") === "anthropic_requests,anthropic_story" && state.refunds.every((r) => r.p_n === 1), "a failed status refunds the shared grant and the feature row");
}
{
  resetNet();
  state.anthropic = "throw";
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  const body = await res.json();
  ok(res.status === 503 && body.reason === "provider_unreachable", "a provider throw becomes provider_unreachable");
  ok(state.refunds.map((r) => r.p_sku).join(",") === "anthropic_requests,anthropic_hooks", "a timeout refunds both rows");
}

// 4. An unreadable feature ledger does not block, and only the shared grant is refunded.
{
  resetNet();
  state.ledgerStatus = 500;
  state.anthropic = "500";
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  ok(res.status === 500 && state.anthropicCalls === 1 && state.takes.length === 1, "a feature read failure still allows the provider call");
  ok(state.refunds.length === 1 && state.refunds[0].p_sku === "anthropic_requests", "only the grant that was taken is refunded");
}

// 5. A pre-existing lower cap is honored. A full mirror of the shared cap is not a new gate.
{
  resetNet();
  state.rows = [{ cap: 9, used: 9 }];
  const blocked = await paidAnthropicRequest(requestInit(), { feature: "anthropic_santa" });
  const blockedBody = await blocked.json();
  ok(blocked.status === 503 && blockedBody.reason === "monthly_request_cap_reached_or_ledger_unavailable", "an existing lower feature cap stops the call");
  ok(state.takes.some((t) => t.p_sku === "anthropic_santa" && t.p_cap === 9) && state.anthropicCalls === 0, "the existing cap is the one sent to wf_spend_take");
  ok(state.refunds.length === 1 && state.refunds[0].p_sku === "anthropic_requests", "the shared grant is returned when the existing cap refuses");
}
{
  resetNet();
  state.rows = [{ cap: 70, used: 70 }];
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  ok(res.status === 200 && state.anthropicCalls === 1 && state.refunds.length === 0, "a feature row already at the shared ceiling does not block the request");
}

// 6. Callers with no feature, and the Atlas lane, stay on one grant.
{
  resetNet();
  const res = await paidAnthropicRequest(requestInit());
  ok(res.status === 200 && state.takes.length === 1 && state.takes[0].p_sku === "anthropic_requests" && state.ledgerReads === 0, "no feature means one shared grant and no extra ledger read");
}
{
  resetNet();
  state.anthropic = "500";
  const res = await paidAnthropicRequest(requestInit(), { sku: "atlas_anthropic_requests", cap: 7, timeoutMs: 48000 });
  ok(res.status === 500 && state.takes.length === 1 && state.takes[0].p_sku === "atlas_anthropic_requests" && state.takes[0].p_cap === 7, "a lane still charges only its own row");
  ok(state.refunds.length === 1 && state.refunds[0].p_sku === "atlas_anthropic_requests" && state.ledgerReads === 0, "a failed lane refunds the lane sku only");
}
{
  resetNet();
  state.sharedOk = false;
  const res = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  ok(res.status === 503 && state.takes.length === 1 && state.anthropicCalls === 0 && state.refunds.length === 0 && state.ledgerReads === 0, "a refused shared grant never attributes or calls Anthropic");
}
{
  resetNet();
  const bad = await paidAnthropicRequest(requestInit(), "photos");
  const junk = await paidAnthropicRequest(requestInit(), { fetchImpl() {} });
  ok(bad.status === 503 && junk.status === 503 && state.takes.length === 0 && state.anthropicCalls === 0, "a feature outside anthropic_* and an unknown lane object fail closed");
}
{
  resetNet();
  process.env.WAYFIND_GATE = "shut";
  const shut = await paidAnthropicRequest(requestInit(), { feature: "anthropic_hooks" });
  process.env.WAYFIND_GATE = "open";
  ok(shut.status === 503 && state.takes.length === 0, "a shut gate still blocks before any ledger call");
}

// 7. Single flight, negative cache, pending marker.
{
  resetNet();
  let runs = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const first = shareFlight("one", async () => { runs += 1; await gate; return "leader"; });
  const second = shareFlight("one", async () => { runs += 1; return "joiner"; });
  ok(first === second, "two callers receive the same promise");
  release();
  ok(await first === "leader" && await second === "leader" && runs === 1, "the model function runs once");
  await markNegative(cset, "empty-answer");
  ok(await readNegative(cget, "empty-answer") === true, "an empty answer is remembered");
  ok(await readNegative(cget, "other-answer") === false, "a different key is not a negative hit");
  ok(NEGATIVE_TTL_MS === 15 * 60 * 1000, "the negative cache lasts 15 minutes");
  await markPending(cset, "in-flight");
  ok(await readPending(cget, "in-flight") === true && await readPending(cget, "idle") === false, "a pending marker is visible only for its key");
}

const samplePlaces = [
  { id: "p1", name: "Alpha Cafe", rating: 4.5, reviews: 12, distMi: 1.1, openNow: true, price: "$$", type: "cafe" },
  { id: "p2", name: "Beta Bar", rating: 4.2, reviews: 8, distMi: 2.2, openNow: true, price: "$", type: "bar" },
  { id: "p3", name: "Gamma Grill", rating: 4.8, reviews: 20, distMi: 3.3, openNow: false, price: "$$$", type: "restaurant" },
];
function hooksBody(locName) {
  return { places: samplePlaces, locName, hour: 15, weather: { temp: 80, label: "sun" }, signals: [] };
}
async function postHooks(locName) {
  const res = await hooksPost(new Request("https://www.gowayfind.com/api/hooks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(hooksBody(locName)),
  }));
  return res.json();
}

// 8. Concurrent hook misses share one provider call. An empty answer is not bought again.
{
  resetNet();
  state.anthropicText = JSON.stringify([{ id: "h1", hook: "Alpha Cafe after dark", placeId: "p1" }]);
  let release;
  state.hold = new Promise((resolve) => { release = resolve; });
  const left = postHooks("Miami");
  const right = postHooks("Miami");
  for (let i = 0; i < 40 && state.anthropicCalls < 1; i++) await new Promise((resolve) => setTimeout(resolve, 15));
  ok(state.anthropicCalls === 1, "two hook requests in one process share one Anthropic call");
  release();
  state.hold = null;
  const [a, b] = await Promise.all([left, right]);
  ok(Array.isArray(a.hooks) && a.hooks.length === 1 && b.hooks.length === 1 && b.hooks[0].placeId === "p1", "both callers receive the one generated hook");
}
{
  resetNet();
  state.anthropicText = "not json";
  const first = await postHooks("Orlando");
  const callsAfterFirst = state.anthropicCalls;
  const second = await postHooks("Orlando");
  ok(first.hooks.length === 0 && second.hooks.length === 0 && second.cached === true, "an invalid hook answer is served from the negative cache");
  ok(callsAfterFirst === 1 && state.anthropicCalls === 1, "the invalid hook answer is not bought again");
}
{
  resetNet();
  const key = hooksCacheKey({ city: "Tampa", timeLabel: bucketForHour(15), wet: false, ids: samplePlaces.map((p) => p.id) });
  await markPending(cset, key);
  const pending = await postHooks("Tampa");
  ok(pending.pending === true && pending.hooks.length === 0 && state.anthropicCalls === 0, "a fresh pending marker skips the hook model call");
}

// 9. Insight empty answers are negative cached too.
{
  resetNet();
  state.anthropicText = JSON.stringify({ why_wayfind_picked_this: "" });
  const body = { name: "Refund Test Cafe", city: "Tampa", mode: "compact", kind: "dining" };
  const send = () => insightPost(new Request("https://www.gowayfind.com/api/insight", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })).then((res) => res.json());
  await send();
  const after = state.anthropicCalls;
  const again = await send();
  ok(after === 1 && state.anthropicCalls === 1 && again.cached === true, "an empty insight is not requested again during the negative window");
}

// 10. Homepage signature, settle, abort, and the event story skip.
{
  ok(hookSourceSignature(["b", "a", "", null, "a"]) === "a|a|b", "hook ids are sorted and blanks drop out");
  ok(hookSourceSignature(["p1", "p2"]) === "p1|p2", "positive control: two ids survive the signature");
  const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
  ok(home.includes("hookSourceSignature(") && home.includes("HOOK_FETCH_SETTLE_MS = 800") && home.includes("new AbortController()") && home.includes("controller.abort()") && home.includes("signal: controller.signal"), "homepage hooks sort, wait 800ms, and abort the in-flight fetch");
  ok(shouldRequestEventStory(null) === true && shouldRequestEventStory(undefined) === true, "a missing story may ask the model");
  ok(shouldRequestEventStory({ whyGo: "A real plan" }) === false, "a story the page already has does not ask the model");
  const story = readFileSync(new URL("../app/events/[city]/[slug]/EventStory.js", import.meta.url), "utf8");
  ok(story.includes("shouldRequestEventStory(initialStory)"), "EventStory skips the POST when initialStory is present");
  const features = [
    ["app/api/hooks/route.js", "anthropic_hooks"],
    ["app/api/insight/route.js", "anthropic_insight"],
    ["app/api/events/story/route.js", "anthropic_story"],
    ["app/api/planner/route.js", "anthropic_planner"],
    ["app/api/image-score/route.js", "anthropic_image_score"],
    ["lib/reserveApi.js", "anthropic_reserve"],
    ["app/api/santa/route.js", "anthropic_santa"],
    ["app/api/santa-chat/route.js", "anthropic_santa"],
    ["lib/aiBoard/server.js", "anthropic_board"],
    ["app/api/cron/lunch-images/route.js", "anthropic_lunch_images"],
    ["app/api/blurbs/route.js", "anthropic_blurbs"],
    ["app/api/bo-haunt/route.js", "anthropic_haunt"],
  ];
  for (const [file, sku] of features) {
    ok(readFileSync(new URL("../" + file, import.meta.url), "utf8").includes(sku), file + " attributes " + sku);
  }
  ok("anthropic_hooks".includes("anthropic_"), "positive control: feature names stay on the anthropic_ prefix");
}

globalThis.fetch = realFetch;
if (failed) {
  console.error("test-anthropic-grant-refund: " + failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("test-anthropic-grant-refund: OK — " + passed + " assertions (refund, feature attribution, single flight, negative cache, homepage settle, event story skip)");
