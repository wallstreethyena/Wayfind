#!/usr/bin/env node
// BOOKING_AGENT_MODEL_UPGRADE is server-only and off unless the value is exactly
// "1". Off keeps gpt-4o-mini and today's request body. On asks gpt-6-luna once,
// then gpt-4o-mini on a cap, 429, 5xx, timeout, parse failure or validation
// failure. The ledger still takes one openai_booking_agent grant per attempt.
// A model that would cost more than gpt-4o-mini at the same token ceiling is
// not sent. No live provider call.
process.env.WF_SUPPRESS_ANALYTICS = "1";
import { readFileSync } from "node:fs";
import { createReserveHandlers } from "../lib/reserveApi.js";
import {
  BOOKING_AGENT_CURRENT_MODEL, BOOKING_AGENT_DEFAULT_CAP, BOOKING_AGENT_SKU, BOOKING_AGENT_UPGRADE_FLAG,
  BOOKING_AGENT_UPGRADE_MODEL, bookingAgentCallUsd, bookingAgentChargeUnits, bookingAgentModel,
  bookingAgentMonthlyUsd, bookingAgentUpgradeEnabled, bookingAgentWorstCaseTokens, sendBookingOpenAi,
} from "../lib/bookingAgentModel.js";
import { OPENAI_DEFAULT_MODEL } from "../lib/paidOpenAi.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { passed++; if (!cond) { failed++; console.error("test-booking-agent-model-upgrade: FAIL - " + msg); } };
const code = (file) => readFileSync(file, "utf8");
const cents = (n) => Math.round(n * 100);

const envOff = { OPENAI_MONTHLY_REQUEST_CAP: "5000", OPENAI_BOOKING_AGENT_MONTHLY_CAP: "2000" };
const envOn = { ...envOff, [BOOKING_AGENT_UPGRADE_FLAG]: "1" };
const chatJson = JSON.stringify({ reply: "What day works?", draft: { partySize: 4, date: null, time: null, note: null } });
const miniJson = JSON.stringify({ reply: "Which day?", draft: { partySize: null, date: null, time: null, note: null } });

ok(BOOKING_AGENT_CURRENT_MODEL === OPENAI_DEFAULT_MODEL && OPENAI_DEFAULT_MODEL === "gpt-4o-mini", "today's booking model is gpt-4o-mini");
ok(BOOKING_AGENT_UPGRADE_MODEL === "gpt-6-luna", "the upgrade model is gpt-6-luna");
ok(BOOKING_AGENT_UPGRADE_FLAG === "BOOKING_AGENT_MODEL_UPGRADE" && !BOOKING_AGENT_UPGRADE_FLAG.startsWith("NEXT_PUBLIC_"), "the flag is server-only");
for (const value of ["", "0", "on", "true", "yes", "2"]) {
  ok(bookingAgentUpgradeEnabled({ [BOOKING_AGENT_UPGRADE_FLAG]: value }) === false, "flag value " + JSON.stringify(value) + " stays off");
}
ok(bookingAgentUpgradeEnabled(envOn) === true && bookingAgentModel(envOn) === "gpt-6-luna", "exact 1 selects gpt-6-luna");
ok(bookingAgentModel(envOff) === "gpt-4o-mini", "flag off selects gpt-4o-mini");

const tokens = bookingAgentWorstCaseTokens();
ok(tokens.input === 3500 && tokens.output === 300, "the cost bound is 3,500 input tokens and 300 output tokens");
const miniUsd = bookingAgentMonthlyUsd("gpt-4o-mini");
const lunaUsd = bookingAgentMonthlyUsd("gpt-6-luna");
ok(cents(miniUsd) === 141 && cents(lunaUsd) === 100, "2,000 calls cost $1.41 on gpt-4o-mini and $1.00 on gpt-6-luna: " + miniUsd + " / " + lunaUsd);
ok(lunaUsd <= miniUsd && bookingAgentMonthlyUsd("gpt-6-luna", BOOKING_AGENT_DEFAULT_CAP) === lunaUsd, "luna at the lane cap stays inside today's dollar ceiling");
ok(bookingAgentCallUsd("gpt-6-luna") < bookingAgentCallUsd("gpt-4o-mini"), "one luna call costs less than one gpt-4o-mini call");
ok(bookingAgentChargeUnits("gpt-6-luna") === 1 && bookingAgentChargeUnits("gpt-4o-mini") === 1, "both priced models take one ledger request");
ok(bookingAgentChargeUnits("not-a-model") === null, "an unpriced model is not chargeable");
const pricey = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-6-luna": { input: 2, output: 10 },
};
ok(bookingAgentChargeUnits("gpt-6-luna", pricey) > 1, "a model priced above gpt-4o-mini would take more than one ledger unit");
ok(bookingAgentMonthlyUsd("nope") === null && bookingAgentMonthlyUsd("gpt-4o-mini", 0) === null, "a missing price or a zero call count does not invent a bill");

function answer(content, status = 200) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status, headers: { "content-type": "application/json" } });
}
function blocked(reason, status = 503) {
  return new Response(JSON.stringify({ error: "openai_request_blocked", reason }), { status, headers: { "content-type": "application/json" } });
}

async function send(env, responses, extra = {}) {
  const calls = [];
  const trips = [];
  const queue = responses.slice();
  const result = await sendBookingOpenAi({
    system: "Reply with JSON.",
    messages: [{ role: "user", content: "table for 2 tomorrow" }],
    env,
    validateOutput: extra.validateOutput,
    deps: {
      openaiKey: () => "sk-test",
      modelPrices: extra.modelPrices,
      classifyProviderFailure: extra.classifyProviderFailure,
      tripBreaker: async (...args) => { trips.push(args); },
      paidOpenAiRequest: async (req, lane) => {
        calls.push({ req, lane });
        const next = queue.shift();
        if (!next) throw new Error("unexpected extra model call");
        return typeof next === "function" ? next() : next;
      },
    },
  });
  return { result, calls, trips };
}

function laneOk(call) {
  return call && call.lane.sku === BOOKING_AGENT_SKU && call.lane.cap === 2000;
}
function miniBody(call) {
  const body = call.req.body;
  return call.req.model === "gpt-4o-mini"
    && body.max_tokens === 300
    && body.max_completion_tokens === undefined
    && body.reasoning_effort === undefined
    && body.temperature === 0
    && body.response_format && body.response_format.type === "json_object";
}
function lunaBody(call) {
  const body = call.req.body;
  return call.req.model === "gpt-6-luna"
    && body.max_completion_tokens === 300
    && body.max_tokens === undefined
    && body.reasoning_effort === "none"
    && body.temperature === 0
    && body.response_format && body.response_format.type === "json_object";
}

{
  const bag = await send(envOff, [answer(chatJson)]);
  ok(bag.calls.length === 1 && miniBody(bag.calls[0]) && laneOk(bag.calls[0]), "flag off sends one gpt-4o-mini request on the booking lane");
  ok(bag.result.ok === true && bag.result.text === chatJson && bag.trips.length === 0, "flag off returns that text");
}
{
  const bag = await send(envOff, [answer('{"nope":true}')], { validateOutput: () => false });
  ok(bag.calls.length === 1 && bag.result.ok === true && bag.result.text === '{"nope":true}', "flag off does not apply the upgrade validator");
}
{
  const bag = await send(envOn, [answer(chatJson)]);
  ok(bag.calls.length === 1 && lunaBody(bag.calls[0]) && laneOk(bag.calls[0]), "flag on sends one gpt-6-luna request on the same lane and cap");
  ok(bag.result.ok === true && bag.result.text === chatJson, "a good luna answer is returned");
}
{
  const bag = await send(envOn, [answer(miniJson)], { modelPrices: pricey });
  ok(bag.calls.length === 1 && miniBody(bag.calls[0]) && bag.result.text === miniJson, "a price above today's ceiling is not sent; gpt-4o-mini runs instead");
}
{
  const bag = await send(envOn, [answer(miniJson)], { modelPrices: { "gpt-4o-mini": { input: 0.15, output: 0.6 } } });
  ok(bag.calls.length === 1 && bag.calls[0].req.model === "gpt-4o-mini", "an unpriced upgrade model fails closed onto gpt-4o-mini");
}

const classes = [
  ["cap", blocked("monthly_request_cap_reached_or_ledger_unavailable")],
  ["429", new Response("slow down", { status: 429 })],
  ["5xx", new Response("upstream", { status: 500 })],
  ["timeout", blocked("provider_unreachable")],
  ["parse", new Response("not json", { status: 200, headers: { "content-type": "application/json" } })],
  ["validation", answer('{"nope":true}')],
];
for (const [name, first] of classes) {
  const bag = await send(envOn, [first, answer(miniJson)], { validateOutput: (text) => text === miniJson || text === chatJson });
  ok(bag.calls.length === 2 && lunaBody(bag.calls[0]) && miniBody(bag.calls[1]) && laneOk(bag.calls[0]) && laneOk(bag.calls[1]), name + " falls back to one gpt-4o-mini grant");
  ok(bag.result.ok === true && bag.result.capped === false && bag.result.text === miniJson && bag.trips.length === 0, name + " returns the fallback text and does not trip the breaker");
}
{
  const bag = await send(envOn, [
    blocked("monthly_request_cap_reached_or_ledger_unavailable"),
    blocked("ledger_unavailable"),
  ]);
  ok(bag.calls.length === 2 && bag.result.ok === false && bag.result.capped === true && bag.result.text === "", "a denied grant on both models stays capped and returns no text");
}
{
  const bag = await send(envOn, [new Response("Your credit balance is too low", { status: 400 })], {
    classifyProviderFailure: (status, text) => (status === 400 && /credit balance/i.test(text) ? "billing" : null),
  });
  ok(bag.calls.length === 1 && bag.calls[0].req.model === "gpt-6-luna" && bag.result.formReason === "ai_billing" && bag.trips.length === 1 && bag.trips[0][1] === "billing", "a billing failure does not fall back and trips the breaker once");
}
{
  const bag = await send(envOn, [blocked("gate_shut")]);
  ok(bag.calls.length === 1 && bag.result.formReason === "ai_gate_shut" && bag.result.capped === false, "a shut gate does not fall back and does not look like a cap");
}

const ORIGIN = "https://www.gowayfind.com";
const PLACE = "ChIJreservetestplace0001";
const baseEnv = {
  VERCEL_ENV: "production",
  OPENAI_MONTHLY_REQUEST_CAP: "5000",
  OPENAI_BOOKING_AGENT_MONTHLY_CAP: "2000",
  ANTHROPIC_MONTHLY_REQUEST_CAP: "70000",
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "svc",
};
const partner = { place_id: PLACE, name: "Test Bistro", active: true, stage: "live", max_party: 12, timezone: "America/New_York", lead_minutes: 60, window_days: 60, booking_mode: "instant" };
function handlers({ env, openai, claude }) {
  const openaiCalls = [];
  const claudeCalls = [];
  const h = createReserveHandlers({
    env, now: () => Date.parse("2026-11-11T15:00:00Z"),
    repository: {
      async getPartner(id) { return id === PLACE ? partner : null; },
      async getInventoryPlace() { return { place_id: PLACE, name: "Test Bistro" }; },
      async readBookingProfile() { return null; },
      async slots() { return ["18:45", "19:00"]; },
      async verifiedTicket() { return null; },
      async searchRestaurants() { return []; },
      async listVisiblePartners() { return [partner]; },
      async getPlatformLink() { return null; },
    },
    verifyUser: async () => ({ id: "11111111-1111-4111-8111-111111111111", hasVerifiedEmail: true }),
    fetchImpl: () => { throw new Error("network is not allowed"); },
    afterResponse: () => {},
    aiKey: () => "claude-key",
    openaiKey: () => "sk-test",
    model: "claude-haiku-5-5",
    breakerOpen: async () => null,
    tripBreaker: async () => {},
    classifyProviderFailure: () => null,
    readUsed: async () => 0,
    paidOpenAiRequest: async (req, lane) => { openaiCalls.push({ req, lane }); return openai(openaiCalls.length); },
    paidAnthropicRequest: async (init) => { claudeCalls.push(init); return claude(init); },
  });
  return { h, openaiCalls, claudeCalls };
}
const post = (path, body) => new Request(ORIGIN + path, {
  method: "POST",
  headers: { origin: ORIGIN, "content-type": "application/json", authorization: "Bearer " + "x".repeat(30) },
  body: JSON.stringify(body),
});
{
  const bag = handlers({
    env: { ...baseEnv, BOOKING_AGENT_MODEL_UPGRADE: "1" },
    openai: (n) => n === 1 ? answer('{"nope":true}') : answer(chatJson),
    claude: () => { throw new Error("validation fallback must not spend Claude"); },
  });
  const res = await bag.h.chat(post("/api/reserve-chat", { placeId: PLACE, messages: [{ role: "user", content: "table for 4 tomorrow at 7" }] }));
  const body = JSON.parse(await res.text());
  ok(res.status === 200 && body.ok === true && body.fallback === undefined && bag.openaiCalls.length === 2 && bag.claudeCalls.length === 0, "chat validation failure retries gpt-4o-mini and does not call Claude: " + JSON.stringify(body));
  ok(bag.openaiCalls[0].req.model === "gpt-6-luna" && bag.openaiCalls[1].req.model === "gpt-4o-mini", "the chat fallback chain is luna then gpt-4o-mini");
}
{
  const bag = handlers({
    env: { ...baseEnv, BOOKING_AGENT_MODEL_UPGRADE: "1" },
    openai: () => blocked("monthly_request_cap_reached_or_ledger_unavailable"),
    claude: () => new Response(JSON.stringify({ content: [{ text: chatJson }] }), { status: 200, headers: { "content-type": "application/json" } }),
  });
  const res = await bag.h.chat(post("/api/reserve-chat", { placeId: PLACE, messages: [{ role: "user", content: "table for 4 tomorrow at 7" }] }));
  const body = JSON.parse(await res.text());
  ok(body.fallback === undefined && bag.openaiCalls.length === 2 && bag.claudeCalls.length === 1, "after luna and gpt-4o-mini are both capped, Claude still runs: " + JSON.stringify(body));
}

const modelSrc = code("lib/bookingAgentModel.js");
ok(!modelSrc.includes("NEXT_PUBLIC_BOOKING_AGENT_MODEL_UPGRADE"), "the module never reads a public upgrade flag");
ok(code("lib/bookingAgent/run.js").includes("no model in the loop") && !/paidOpenAi|bookingAgentModel|anthropic/.test(code("lib/bookingAgent/run.js")), "a browser run makes zero model calls");
ok(!/paidOpenAi|bookingAgentModel/.test(code("app/api/cron/booking-agent/route.js") + code("services/booking-agent/worker.js")), "the cron and the worker do not call the model");
ok(code(".env.local.example").includes("BOOKING_AGENT_MODEL_UPGRADE=") && !code(".env.local.example").includes("NEXT_PUBLIC_BOOKING_AGENT_MODEL_UPGRADE"), "the example documents the server flag only");
ok(/BOOKING_AGENT_MODEL_UPGRADE/.test(code("lib/envAudit.js")), "the flag is classified in the env audit");

if (failed) { console.error(`test-booking-agent-model-upgrade: ${failed} failed`); process.exit(1); }
console.log(`test-booking-agent-model-upgrade: OK - ${passed} assertions (flag, fallback, ledger price)`);
