#!/usr/bin/env node
// Santa keeps a Claude budget the other features cannot spend, repeat answers
// are stored in the shared cache, and a used-up cap still returns the catalog.
import { readFileSync } from "node:fs";
import {
  santaClaudeSplit, santaAnthropicLane, readSantaReply, writeSantaReply,
  SANTA_ANTHROPIC_SKU, SANTA_ANTHROPIC_DEFAULT_CAP, SANTA_CHAT_CACHE,
} from "../lib/santaLane.js";
import { paidAnthropicRequest } from "../lib/paidAi.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-santa-lane: FAIL — " + msg); } };

const big = santaClaudeSplit({ ANTHROPIC_MONTHLY_REQUEST_CAP: "70000" });
ok(big.santa === SANTA_ANTHROPIC_DEFAULT_CAP && big.shared === 70000 - SANTA_ANTHROPIC_DEFAULT_CAP, "a 70,000 account reserves 22,000 for Santa and leaves the rest shared");
ok(big.santa + big.shared === big.account, "the two rows add up to the account cap");

const small = santaClaudeSplit({ ANTHROPIC_MONTHLY_REQUEST_CAP: "2000" });
ok(small.santa === null && small.shared === 2000, "a cap too small to reserve stays on the shared row, unchanged");
ok(santaAnthropicLane({ ANTHROPIC_MONTHLY_REQUEST_CAP: "2000" }) === undefined, "no Santa lane is passed when the account cannot hold one");

const custom = santaClaudeSplit({ ANTHROPIC_MONTHLY_REQUEST_CAP: "70000", ANTHROPIC_SANTA_MONTHLY_CAP: "5000" });
ok(custom.santa === 5000 && custom.shared === 65000, "ANTHROPIC_SANTA_MONTHLY_CAP overrides the reserve");
const bad = santaClaudeSplit({ ANTHROPIC_MONTHLY_REQUEST_CAP: "70000", ANTHROPIC_SANTA_MONTHLY_CAP: "nope" });
ok(bad.malformed === true && bad.santa === null && bad.shared === 70000, "a typo does not invent a lane and does not shrink everyone else");
ok(santaClaudeSplit({ ANTHROPIC_MONTHLY_REQUEST_CAP: "" }).shared === null, "a missing account cap still fails closed");

const lane = santaAnthropicLane({ ANTHROPIC_MONTHLY_REQUEST_CAP: "70000" });
ok(lane && lane.sku === SANTA_ANTHROPIC_SKU && lane.cap === SANTA_ANTHROPIC_DEFAULT_CAP, "the lane names Santa's own ledger row");

const store = new Map();
const saved = { reply: "Ho ho ho! Lights in Tampa.", recommendedIds: ["lights-1"] };
await writeSantaReply(SANTA_CHAT_CACHE, "catalog:lights", saved, 1000, {
  cset: async (key, value) => { store.set(key, value); },
});
const hit = await readSantaReply(SANTA_CHAT_CACHE, "catalog:lights", {
  cget: async (key) => (store.has(key) ? { v: store.get(key) } : null),
});
ok(hit && hit.reply === saved.reply && hit.recommendedIds[0] === "lights-1", "a repeat answer is read back from the durable cache");
ok(store.has(SANTA_CHAT_CACHE + "|catalog:lights"), "the cache key is namespaced");
ok(await readSantaReply(SANTA_CHAT_CACHE, "missing", { cget: async () => null }) === null, "a miss is a miss");

function installFetch(granted) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ target, body: init.body });
    if (target.includes("/rest/v1/rpc/wf_spend_take")) {
      return new Response(granted ? "true" : "false", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.startsWith("https://api.anthropic.com/")) {
      return new Response('{"content":[{"type":"text","text":"ok"}]}', { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  return calls;
}

function setFixture(cap) {
  process.env.WAYFIND_GATE = "open";
  process.env.SUPABASE_URL = "https://ledger.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test-not-real";
  process.env.ANTHROPIC_MONTHLY_REQUEST_CAP = cap;
  delete process.env.ANTHROPIC_SANTA_MONTHLY_CAP;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MONTHLY_REQUEST_CAP;
  delete process.env.OPENAI_SANTA_CHAT_MONTHLY_CAP;
  delete process.env.SANTA_OPENAI_FAILOVER;
}
function clearFixture() {
  delete process.env.WAYFIND_GATE;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_MONTHLY_REQUEST_CAP;
  delete process.env.ANTHROPIC_SANTA_MONTHLY_CAP;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MONTHLY_REQUEST_CAP;
  delete process.env.OPENAI_SANTA_CHAT_MONTHLY_CAP;
  delete process.env.SANTA_OPENAI_FAILOVER;
}

setFixture("70000");
let calls = installFetch(false);
const denied = await paidAnthropicRequest({
  method: "POST",
  headers: { "x-api-key": "sk-ant-test-not-real", "anthropic-version": "2023-06-01", "content-type": "application/json" },
  body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 40, messages: [{ role: "user", content: "hi" }] }),
});
ok(denied.status === 503 && calls.length === 1 && calls[0].target.includes("wf_spend_take") && JSON.parse(calls[0].body).p_sku === "anthropic_requests" && JSON.parse(calls[0].body).p_cap === 48000, "shared callers stop at the cap that remains after Santa's reserve");

setFixture("70000");
calls = installFetch(true);
const santaCall = await paidAnthropicRequest({
  method: "POST",
  headers: { "x-api-key": "sk-ant-test-not-real", "anthropic-version": "2023-06-01", "content-type": "application/json" },
  body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 40, messages: [{ role: "user", content: "hi" }] }),
}, santaAnthropicLane());
const grant = calls.find((c) => c.target.includes("wf_spend_take"));
ok(santaCall.status === 200 && grant && JSON.parse(grant.body).p_sku === SANTA_ANTHROPIC_SKU && JSON.parse(grant.body).p_cap === SANTA_ANTHROPIC_DEFAULT_CAP, "Santa spends its own row, not the shared one");
ok(calls.some((c) => c.target.startsWith("https://api.anthropic.com/")), "a granted Santa call still reaches Claude");

setFixture("2000");
calls = installFetch(true);
await paidAnthropicRequest({
  method: "POST",
  headers: { "x-api-key": "sk-ant-test-not-real", "anthropic-version": "2023-06-01", "content-type": "application/json" },
  body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 40, messages: [{ role: "user", content: "hi" }] }),
});
ok(JSON.parse(calls[0].body).p_sku === "anthropic_requests" && JSON.parse(calls[0].body).p_cap === 2000, "existing small caps are unchanged");

const chatSrc = readFileSync("app/api/santa-chat/route.js", "utf8");
const findSrc = readFileSync("app/api/santa/route.js", "utf8");
ok(chatSrc.includes("santaAnthropicLane()") && findSrc.includes("santaAnthropicLane()"), "both Santa routes spend on the reserved lane");
ok(chatSrc.includes("readSantaReply(") && chatSrc.includes("writeSantaReply(") && findSrc.includes("readSantaReply(") && findSrc.includes("writeSantaReply("), "both Santa routes read and write the durable cache");

setFixture("70000");
calls = installFetch(false);
const route = await import("../app/api/santa-chat/route.js");
const res = await route.POST(new Request("https://www.gowayfind.com/api/santa-chat", {
  method: "POST",
  headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
  body: JSON.stringify({ message: "Where can I see Christmas lights in Tampa", turn: 1 }),
}));
const body = await res.json();
const takes = calls.filter((c) => c.target.includes("wf_spend_take")).map((c) => JSON.parse(c.body));
ok(body.source === "fallback" && Array.isArray(body.cards), "a used-up Santa cap still returns catalog cards (got " + body.source + ")");
ok(!/[-–—]/.test(String(body.reply || "")), "the cap fallback has no dash");
ok(takes.length === 1 && takes[0].p_sku === SANTA_ANTHROPIC_SKU && !calls.some((c) => c.target.includes("api.anthropic.com")), "the cap stops before Claude and the grant asked for is Santa's");

clearFixture();

if (failed) { console.error(`test-santa-lane: ${failed} failed`); process.exit(1); }
console.log(`test-santa-lane: OK — ${passed} assertions (reserved lane, durable cache, cap fallback)`);
