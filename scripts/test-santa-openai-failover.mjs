#!/usr/bin/env node
// Santa stays on Claude. OpenAI runs only when Claude's ledger refuses, Anthropic
// returns 429 or 529/overloaded, or the connection fails. A reply Claude wrote
// that fails validation does not call OpenAI. The kill switch and a used-up
// OpenAI cap both return the catalog answer.
import { readFileSync } from "node:fs";
import {
  santaOpenAiFailoverEnabled, santaOpenAiLane, santaClaudeFailoverReason, resolveSantaModel,
  SANTA_OPENAI_SKU, SANTA_OPENAI_DEFAULT_CAP, SANTA_OPENAI_MODEL,
} from "../lib/santaOpenAi.js";
import { santaModel, santaPrompt, parseSantaReply, SANTA_MAX_TOKENS } from "../lib/santaChat.js";
import { santaPrompt as finderPrompt, parseSantaReply as parseFinder } from "../lib/santaFinder.js";
import { OPENAI_DEFAULT_MODEL } from "../lib/paidOpenAi.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-santa-openai-failover: FAIL — " + msg); } };

ok(SANTA_OPENAI_MODEL === OPENAI_DEFAULT_MODEL && OPENAI_DEFAULT_MODEL === "gpt-4o-mini", "the backup uses the shared small OpenAI model");
ok(santaOpenAiFailoverEnabled({ OPENAI_API_KEY: "sk-test-not-real" }) === true, "failover is on when a key is present and the switch is unset");
ok(santaOpenAiFailoverEnabled({ OPENAI_API_KEY: "sk-test-not-real", SANTA_OPENAI_FAILOVER: "on" }) === true, "an explicit on leaves the backup on");
ok(santaOpenAiFailoverEnabled({ OPENAI_API_KEY: "sk-test-not-real", SANTA_OPENAI_FAILOVER: " off " }) === false, "SANTA_OPENAI_FAILOVER=off disables the backup");
ok(santaOpenAiFailoverEnabled({ SANTA_OPENAI_FAILOVER: "on" }) === false, "a missing OpenAI key keeps the backup off");
ok(santaOpenAiFailoverEnabled({ OPENAI_API_KEY: "[SENSITIVE]" }) === false, "a placeholder key is not a key");

const lane = santaOpenAiLane({ OPENAI_MONTHLY_REQUEST_CAP: "70000" });
ok(lane && lane.sku === SANTA_OPENAI_SKU && lane.cap === SANTA_OPENAI_DEFAULT_CAP, "the default Santa OpenAI ceiling is 20,000 on its own row");
ok(santaOpenAiLane({ OPENAI_MONTHLY_REQUEST_CAP: "70000", OPENAI_SANTA_CHAT_MONTHLY_CAP: "40" }).cap === 40, "OPENAI_SANTA_CHAT_MONTHLY_CAP overrides the ceiling");
ok(santaOpenAiLane({ OPENAI_MONTHLY_REQUEST_CAP: "70000", OPENAI_SANTA_CHAT_MONTHLY_CAP: "nope" }).cap === SANTA_OPENAI_DEFAULT_CAP, "a bad override keeps the default ceiling");
ok(santaOpenAiLane({ OPENAI_MONTHLY_REQUEST_CAP: "100" }).cap === 100, "the lane never exceeds OPENAI_MONTHLY_REQUEST_CAP");
ok(santaOpenAiLane({ OPENAI_MONTHLY_REQUEST_CAP: "" }) === null, "a missing account cap fails closed");

const capBody = JSON.stringify({ error: "anthropic_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" });
ok(santaClaudeFailoverReason(503, capBody) === "cap", "a ledger cap refusal fails over");
ok(santaClaudeFailoverReason(503, JSON.stringify({ reason: "missing_or_invalid_ANTHROPIC_MONTHLY_REQUEST_CAP" })) === "cap", "a missing Claude cap fails over");
ok(santaClaudeFailoverReason(429, "{\"error\":{\"type\":\"rate_limit_error\"}}") === "rate_limit", "HTTP 429 fails over");
ok(santaClaudeFailoverReason(529, "{\"error\":{\"type\":\"overloaded_error\"}}") === "overloaded", "HTTP 529 fails over");
ok(santaClaudeFailoverReason(500, "overloaded_error") === "overloaded", "an overloaded_error body fails over");
ok(santaClaudeFailoverReason(503, JSON.stringify({ reason: "provider_unreachable" })) === "network", "a timeout or dropped connection fails over");
ok(santaClaudeFailoverReason(503, JSON.stringify({ reason: "gate_shut" })) === null, "a shut gate does not fail over");
ok(santaClaudeFailoverReason(400, "Your credit balance is too low") === null, "a billing refusal does not fail over");
ok(santaClaudeFailoverReason(200, "{\"reply\":\"Ho ho\"}") === null, "a Claude answer is not a failover");

const chatSrc = readFileSync("app/api/santa-chat/route.js", "utf8");
const findSrc = readFileSync("app/api/santa/route.js", "utf8");
ok(chatSrc.includes("paidAnthropicRequest(") && findSrc.includes("paidAnthropicRequest("), "both routes still call Claude");
ok(chatSrc.includes("resolveSantaModel(") && findSrc.includes("resolveSantaModel("), "both routes share the failover helper");
ok(chatSrc.includes("santaAnthropicLane()") && findSrc.includes("santaAnthropicLane()"), "Claude still spends Santa's reserved lane");

function setEnv(over = {}) {
  process.env.WAYFIND_GATE = "open";
  process.env.SUPABASE_URL = "https://ledger.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test-not-real";
  process.env.ANTHROPIC_MONTHLY_REQUEST_CAP = "70000";
  process.env.OPENAI_API_KEY = "sk-openai-test-not-real";
  process.env.OPENAI_MONTHLY_REQUEST_CAP = "70000";
  delete process.env.OPENAI_SANTA_CHAT_MONTHLY_CAP;
  delete process.env.SANTA_OPENAI_FAILOVER;
  delete process.env.ANTHROPIC_SANTA_MONTHLY_CAP;
  delete process.env.LLM_API_KEY;
  for (const [key, value] of Object.entries(over)) {
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
}

const mode = { claudeGrant: true, openaiGrant: true, claudeStatus: 200, claudeText: "", openaiText: "", claudeThrow: false, accountUsed: null };
const calls = [];
function installFetch() {
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    const body = init && init.body ? String(init.body) : "";
    calls.push({ target, body });
    if (target.includes("/rest/v1/rpc/wf_spend_take")) {
      const parsed = JSON.parse(body);
      const granted = parsed.p_sku === SANTA_OPENAI_SKU ? mode.openaiGrant : mode.claudeGrant;
      return new Response(granted ? "true" : "false", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.includes("/rest/v1/wf_spend_ledger")) {
      const used = mode.accountUsed == null ? [] : [{ used: mode.accountUsed }];
      return new Response(JSON.stringify(used), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.startsWith("https://api.anthropic.com/")) {
      if (mode.claudeThrow) throw new Error("network down");
      if (mode.claudeStatus !== 200) {
        return new Response(mode.claudeText || "{}", { status: mode.claudeStatus, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ content: [{ type: "text", text: mode.claudeText || "" }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.startsWith("https://api.openai.com/")) {
      return new Response(JSON.stringify({ choices: [{ message: { content: mode.openaiText || "" } }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
}

function resetMode(over = {}) {
  mode.claudeGrant = true;
  mode.openaiGrant = true;
  mode.claudeStatus = 200;
  mode.claudeText = "";
  mode.openaiText = "";
  mode.claudeThrow = false;
  mode.accountUsed = null;
  Object.assign(mode, over);
  calls.length = 0;
}

setEnv();
installFetch();
const model = await santaModel();
const ids = (model.events || []).filter((row) => row.cta && row.cta.href).slice(0, 2).map((row) => row.id);
const goodText = JSON.stringify({ reply: "Ho ho ho! Two merry picks, you choose. Tap a button below.", recommendedIds: ids, antic: "juggle" });
ok(ids.length === 2 && parseSantaReply(goodText, model, "lights") && !/[-–—]/.test(JSON.parse(goodText).reply), "the fixture reply passes Santa's own parser");

const route = await import("../app/api/santa-chat/route.js");
let ip = 20;
const logs = [];
const origInfo = console.info;
console.info = (...args) => { logs.push(args.map(String).join(" ")); };
async function post(message, extra = {}) {
  ip += 1;
  const res = await route.POST(new Request("https://www.gowayfind.com/api/santa-chat", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113." + ip },
    body: JSON.stringify({ message, turn: 1, ...extra }),
  }));
  return res.json();
}
function openaiCalls() { return calls.filter((c) => c.target.includes("https://api.openai.com/")); }
function grant(sku) { return calls.filter((c) => c.target.includes("wf_spend_take")).map((c) => JSON.parse(c.body)).filter((row) => row.p_sku === sku); }

const capMessage = "Christmas lights in Tampa for the family";
const capPrompt = santaPrompt(model, capMessage, { page: null, turn: 1 });
resetMode({ claudeGrant: false, openaiText: goodText });
const cap = await post(capMessage);
const capGrant = grant(SANTA_OPENAI_SKU);
const capBodySent = capGrant.length && openaiCalls().length ? JSON.parse(openaiCalls()[0].body) : null;
ok(cap.provider === "openai_failover" && cap.source === "openai_failover" && Array.isArray(cap.cards) && cap.cards.length === 2, "a used-up Claude cap answers from OpenAI (got " + cap.provider + ")");
ok(cap.recommendedIds.join() === ids.join() && !/[-–—]/.test(String(cap.reply || "")), "the OpenAI reply keeps the catalog ids and has no dash");
ok(grant("anthropic_santa").length === 1 && grant("anthropic_santa")[0].p_cap === 22000, "Claude was asked on Santa's lane before the backup");
ok(capGrant.length === 1 && capGrant[0].p_cap === SANTA_OPENAI_DEFAULT_CAP, "OpenAI spends openai_santa_chat at the 20,000 ceiling");
ok(capBodySent && capBodySent.model === "gpt-4o-mini" && capBodySent.max_tokens === SANTA_MAX_TOKENS && capBodySent.messages[0].content === capPrompt.system && capBodySent.messages[1].content === capPrompt.user, "OpenAI gets the same system prompt, catalog and output limit");
ok(calls.some((c) => c.target.includes("wf_places_cache") && c.body.includes("openai_failover")), "the OpenAI answer is written to the durable cache");
ok(logs.some((line) => line.includes("openai_failover")) && !logs.some((line) => line.includes(capMessage)), "the trace names the provider and not the visitor's words");
const beforeRepeat = calls.length;
const repeat = await post(capMessage);
ok(repeat.cached === true && repeat.provider === "openai_failover" && calls.length === beforeRepeat, "a repeat is served from cache and does not call OpenAI again");

resetMode({ claudeStatus: 429, claudeText: JSON.stringify({ error: { type: "rate_limit_error", message: "slow down" } }), openaiText: goodText });
const limited = await post("a boat parade in Sarasota this season");
ok(limited.provider === "openai_failover" && openaiCalls().length === 1, "HTTP 429 fails over to OpenAI");

resetMode({ claudeStatus: 529, claudeText: JSON.stringify({ error: { type: "overloaded_error", message: "Overloaded" } }), openaiText: goodText });
const overloaded = await post("a christmas market in Orlando for kids");
ok(overloaded.provider === "openai_failover" && openaiCalls().length === 1, "HTTP 529 fails over to OpenAI");

resetMode({ claudeThrow: true, openaiText: goodText });
const dropped = await post("nutcracker ballet in Miami this season");
ok(dropped.provider === "openai_failover" && openaiCalls().length === 1, "a network error fails over to OpenAI");

resetMode({ claudeStatus: 200, claudeText: JSON.stringify({ reply: "Ho ho — tap below.", recommendedIds: ids, antic: "wave" }), openaiText: goodText });
const rejected = await post("theme park lights in Jacksonville");
ok(rejected.provider === "catalog" && rejected.source === "fallback" && Array.isArray(rejected.cards) && rejected.cards.length > 0 && openaiCalls().length === 0, "a Claude reply that fails validation does not call OpenAI");

resetMode({ claudeGrant: false, openaiText: goodText });
setEnv({ SANTA_OPENAI_FAILOVER: "off" });
const switched = await post("free christmas lights in Naples");
ok(switched.provider === "catalog" && switched.source === "fallback" && openaiCalls().length === 0 && grant(SANTA_OPENAI_SKU).length === 0, "the kill switch returns the catalog and does not spend OpenAI");

setEnv();
resetMode({ claudeGrant: false, openaiGrant: false, openaiText: goodText });
const openaiCapped = await post("dinner and drinks in Fort Myers");
ok(openaiCapped.provider === "catalog" && openaiCapped.source === "fallback" && grant(SANTA_OPENAI_SKU).length === 1 && openaiCalls().length === 0, "a used-up OpenAI cap returns the catalog");

resetMode({ claudeGrant: false, accountUsed: 70000, openaiText: goodText });
const accountFull = await post("a concert in Clearwater for families");
ok(accountFull.provider === "catalog" && grant(SANTA_OPENAI_SKU).length === 0 && openaiCalls().length === 0, "a used-up OPENAI_MONTHLY_REQUEST_CAP does not take a Santa OpenAI grant");

setEnv({ OPENAI_SANTA_CHAT_MONTHLY_CAP: "40" });
resetMode({ claudeGrant: false, openaiText: goodText });
const customCap = await post("kids lights in Lakeland");
ok(grant(SANTA_OPENAI_SKU)[0] && grant(SANTA_OPENAI_SKU)[0].p_cap === 40 && customCap.provider === "openai_failover", "the route sends the overridden OpenAI ceiling");

setEnv({ WAYFIND_GATE: "shut" });
resetMode({ openaiText: goodText });
const shut = await post("a parade in Pensacola tonight");
ok(shut.provider === "catalog" && openaiCalls().length === 0 && grant(SANTA_OPENAI_SKU).length === 0, "a shut gate does not call OpenAI");

setEnv();
resetMode({ claudeStatus: 200, claudeText: goodText, openaiText: goodText });
const primary = await post("a market in Bradenton for families");
ok(primary.provider === "claude" && primary.source === "claude" && openaiCalls().length === 0 && calls.some((c) => c.target.startsWith("https://api.anthropic.com/")), "a valid Claude reply stays on Claude and does not call OpenAI");

const cands = [
  { id: "c1", kind: "page", title: "Brunch in Sarasota", note: "Page", href: "/restaurants/sarasota" },
  { id: "c2", kind: "place", title: "Bayfront Park", note: "1 mi away", href: "/p/ChIJplace1" },
];
const findMessage = "brunch in sarasota";
const findParts = finderPrompt(cands, findMessage, { turn: 1 });
const findGood = JSON.stringify({ reply: "Ho ho, brunch or the park. Tap a pick below.", recommendedIds: ["c1", "c2"], antic: "juggle" });
resetMode({ openaiText: findGood });
const findRejected = await resolveSantaModel({
  surface: "find",
  prompt: findParts,
  callClaude: async () => new Response(JSON.stringify({ content: [{ type: "text", text: "{\"reply\":\"Totally sold out, sorry.\",\"recommendedIds\":[\"c1\"]}" }] }), { status: 200, headers: { "content-type": "application/json" } }),
  parse: (text) => parseFinder(text, cands),
});
ok(findRejected.provider === "catalog" && findRejected.value === null && openaiCalls().length === 0, "the finder parser rejects a bad Claude reply without calling OpenAI");
resetMode({ openaiText: findGood });
const findLimited = await resolveSantaModel({
  surface: "find",
  prompt: findParts,
  callClaude: async () => new Response(JSON.stringify({ error: { type: "rate_limit_error" } }), { status: 429, headers: { "content-type": "application/json" } }),
  parse: (text) => parseFinder(text, cands),
});
const findSent = openaiCalls().length ? JSON.parse(openaiCalls()[0].body) : null;
ok(findLimited.provider === "openai_failover" && findLimited.value && findLimited.value.recommendedIds.join() === "c1,c2", "the finder fails a 429 over to OpenAI and keeps the candidate ids");
ok(findParts.model === "claude-haiku-5-5" && findSent && findSent.messages[0].content === findParts.system && findSent.max_tokens === findParts.maxTokens, "the finder backup uses Claude's prompt and Claude's output limit");

console.info = origInfo;
for (const key of ["WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_MONTHLY_REQUEST_CAP", "OPENAI_API_KEY", "OPENAI_MONTHLY_REQUEST_CAP", "OPENAI_SANTA_CHAT_MONTHLY_CAP", "SANTA_OPENAI_FAILOVER"]) delete process.env[key];

if (failed) { console.error(`test-santa-openai-failover: ${failed} failed`); process.exit(1); }
console.log(`test-santa-openai-failover: OK — ${passed} assertions (Claude primary, OpenAI only on cap, 429, 529 and network)`);
