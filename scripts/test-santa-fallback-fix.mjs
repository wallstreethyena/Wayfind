#!/usr/bin/env node
// SANTA_FALLBACK_FIX: off keeps today's catalog discard. On, a normal question
// still calls the mocked model and the visitor gets that reply, with dashes
// repaired the way Santa's copy rule already repairs catalog text. A real
// failure (cap, 429, 529, network, or a reply that is still invalid after
// repair) still returns the catalog. No live provider call: fetch is stubbed.
import { santaFallbackFixEnabled, parseSantaReply, santaModel, santaReserveIntent, santaSmallTalk, SANTA_MODEL } from "../lib/santaChat.js";
import { parseSantaReply as parseFinderReply, santaQueries } from "../lib/santaFinder.js";
import { boSmallTalk } from "../lib/boHauntChat.js";
import { SANTA_ANTHROPIC_SKU } from "../lib/santaLane.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-santa-fallback-fix: FAIL — " + msg); } };

const DINNER = "where should I get dinner in Sarasota tonight";
const DASH = /[-–—]/;

ok(santaFallbackFixEnabled({}) === false, "an env with no flag is off");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: "" }) === false, "an empty flag is off");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: "off" }) === false, "off stays off");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: "0" }) === false, "0 stays off");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: "yes" }) === false, "only 1 or on turns the fix on");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: " on " }) === true, "on is trimmed and case insensitive");
ok(santaFallbackFixEnabled({ SANTA_FALLBACK_FIX: "1" }) === true, "1 turns the fix on");

// The dinner question is not stolen by small talk, a table intent, or an empty search.
ok(santaReserveIntent(DINNER, "2026-12-07") === null, "dinner tonight is not a table booking");
ok(santaSmallTalk(DINNER, 1) === null, "the Christmas chat does not treat the dinner question as small talk");
ok(boSmallTalk(DINNER, 0) === null, "the finder does not treat the dinner question as small talk");
const queries = santaQueries(DINNER);
ok(queries[0] === "dinner sarasota" && queries.includes("dinner") && queries.includes("sarasota"), "the finder searches dinner and Sarasota, not the whole sentence: " + queries.join(" | "));

const model = await santaModel();
const ids = (model.events || []).filter((row) => row.cta && row.cta.href).slice(0, 2).map((row) => row.id);
ok(ids.length === 2, "the catalog fixture has two real cards");

const dashed = "Ho ho! Sarasota dinner tonight — you pick. Tap a button below.";
const repaired = "Ho ho! Sarasota dinner tonight you pick. Tap a button below.";
const dashedJson = (extra = {}) => JSON.stringify({ reply: dashed, recommendedIds: ids, antic: "juggle", ...extra });

ok(parseSantaReply(dashedJson(), model, DINNER) === null, "flag off: an em dash still rejects the whole Christmas reply");
ok(parseSantaReply(dashedJson({ recommendedIds: [ids[0], "not-a-real-card"] }), model, DINNER) === null, "flag off: one unknown card id still rejects the whole reply");
const fixed = parseSantaReply(dashedJson(), model, DINNER, { fix: true });
ok(fixed && fixed.reply === repaired && !DASH.test(fixed.reply) && fixed.recommendedIds.join() === ids.join(), "flag on: the em dash becomes a space and the model's words and card ids are kept");
const ranged = parseSantaReply(JSON.stringify({ reply: "Ho ho! Doors 5-9, you pick. Tap below.", recommendedIds: ids, antic: "wave" }), model, DINNER, { fix: true });
ok(ranged && ranged.reply === "Ho ho! Doors 5 to 9, you pick. Tap below." && !DASH.test(ranged.reply), "flag on: a number range reads as to, the copy rule the catalog already uses");
const mixed = parseSantaReply(dashedJson({ recommendedIds: [ids[0], "not-a-real-card", ids[1]] }), model, DINNER, { fix: true });
ok(mixed && mixed.recommendedIds.join() === ids.join() && mixed.reply === repaired, "flag on: an unknown card id is dropped and the real ids stay");
ok(parseSantaReply(JSON.stringify({ reply: "Ho ho! It is sold out, tap below.", recommendedIds: ids, antic: "wave" }), model, DINNER, { fix: true }) === null, "flag on: a sold out claim is still rejected");
ok(parseSantaReply(JSON.stringify({ reply: "Ho ho! This is the best one, tap below.", recommendedIds: ids, antic: "wave" }), model, DINNER, { fix: true }) === null, "flag on: an unsupported best claim is still rejected");
ok(parseSantaReply(JSON.stringify({ reply: "Ho ho! Only $9999, tap below.", recommendedIds: ids, antic: "wave" }), model, DINNER, { fix: true }) === null, "flag on: an invented price is still rejected");
ok(parseSantaReply(JSON.stringify({ reply: dashed, recommendedIds: ["not-a-real-card"], antic: "wave" }), model, DINNER, { fix: true }) === null, "flag on: a reply with no real card id is still rejected");
ok(parseSantaReply(JSON.stringify({ reply: Array.from({ length: 33 }, () => "merry").join(" "), recommendedIds: ids, antic: "wave" }), model, DINNER, { fix: true }) === null, "flag on: a reply over 32 words is still rejected");

// The finder already repairs dashes and drops unknown ids. The flag does not have to change it.
const finderCands = [{ id: "c1", kind: "place", title: "Dinner in Sarasota", href: "/restaurants/sarasota", note: "" }];
const finderHit = parseFinderReply(JSON.stringify({ reply: dashed, recommendedIds: ["c1", "nope"], antic: "juggle" }), finderCands);
ok(finderHit && finderHit.reply === repaired && finderHit.recommendedIds.join() === "c1" && !DASH.test(finderHit.reply), "the finder already keeps the model's dashed reply and drops an unknown id");

function setEnv(over = {}) {
  process.env.WAYFIND_GATE = "open";
  process.env.SUPABASE_URL = "https://ledger.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test-not-real";
  process.env.ANTHROPIC_MONTHLY_REQUEST_CAP = "70000";
  delete process.env.ANTHROPIC_SANTA_MONTHLY_CAP;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MONTHLY_REQUEST_CAP;
  delete process.env.LLM_API_KEY;
  delete process.env.SANTA_OPENAI_FAILOVER;
  delete process.env.SANTA_FALLBACK_FIX;
  for (const [key, value] of Object.entries(over)) {
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
}

const mode = { claudeGrant: true, claudeStatus: 200, claudeText: "", claudeThrow: false };
const calls = [];
function installFetch() {
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ target, body: init && init.body ? String(init.body) : "" });
    if (target.includes("/rest/v1/rpc/wf_spend_take")) {
      return new Response(mode.claudeGrant ? "true" : "false", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.includes("/rest/v1/rpc/wf_spend_refund")) {
      return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (target.startsWith("https://api.anthropic.com/")) {
      if (mode.claudeThrow) throw new Error("network down");
      if (mode.claudeStatus !== 200) {
        return new Response(mode.claudeText || "{}", { status: mode.claudeStatus, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ content: [{ type: "text", text: mode.claudeText || "" }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
}
function resetMode(over = {}) {
  mode.claudeGrant = true;
  mode.claudeStatus = 200;
  mode.claudeText = "";
  mode.claudeThrow = false;
  Object.assign(mode, over);
  calls.length = 0;
}
function anthropicCalls() { return calls.filter((c) => c.target.startsWith("https://api.anthropic.com/")); }
function grants() { return calls.filter((c) => c.target.includes("wf_spend_take")).map((c) => JSON.parse(c.body)); }

setEnv();
installFetch();
const route = await import("../app/api/santa-chat/route.js");
let ip = 40;
async function post(message, extra = {}) {
  ip += 1;
  const res = await route.POST(new Request("https://www.gowayfind.com/api/santa-chat", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113." + ip },
    body: JSON.stringify({ message, turn: 1, page: { path: "/christmas-in-florida", title: "Christmas in Florida" }, ...extra }),
  }));
  return res.json();
}

resetMode({ claudeText: dashedJson() });
const off = await post(DINNER);
const offBody = anthropicCalls().length ? JSON.parse(anthropicCalls()[0].body) : null;
ok(off.source === "fallback" && off.provider === "catalog" && Array.isArray(off.cards) && off.cards.length > 0, "flag off: the dinner question still gets the catalog answer");
ok(anthropicCalls().length === 1 && grants().some((row) => row.p_sku === SANTA_ANTHROPIC_SKU) && offBody && offBody.model === SANTA_MODEL && offBody.messages[0].content.includes(DINNER), "flag off: Claude was still called on Santa's lane with Haiku and the visitor's question");
ok(!DASH.test(String(off.reply || "")), "flag off: the catalog line has no dash");

setEnv({ SANTA_FALLBACK_FIX: "1" });
resetMode({ claudeText: dashedJson() });
const on = await post("where should I get dinner in Sarasota tonight please");
ok(on.source === "claude" && on.provider === "claude" && on.reply === repaired && !DASH.test(on.reply) && on.recommendedIds.join() === ids.join(), "flag on: the dinner question returns the model's repaired reply (got " + on.source + " / " + on.reply + ")");
ok(anthropicCalls().length === 1 && !calls.some((c) => c.target.includes("api.openai.com")), "flag on: one Claude call and no OpenAI backup for a repairable reply");

async function stillCatalog(label, message, over) {
  resetMode(over);
  const body = await post(message);
  ok(body.source === "fallback" && body.provider === "catalog" && !calls.some((c) => c.target.includes("api.openai.com")), label + " (got " + body.source + "/" + body.provider + ")");
}

setEnv({ SANTA_FALLBACK_FIX: "on" });
await stillCatalog("flag on: a sold out reply still falls back to the catalog", "a parade in Miami this season", { claudeText: JSON.stringify({ reply: "Ho ho! It is sold out, tap below.", recommendedIds: ids, antic: "wave" }) });
await stillCatalog("flag on: a cap refusal still falls back to the catalog", "Christmas lights in Tampa for the family", { claudeGrant: false, claudeText: dashedJson() });
ok(anthropicCalls().length === 0 && grants().some((row) => row.p_sku === SANTA_ANTHROPIC_SKU), "flag on: the cap stops before the provider call");
await stillCatalog("flag on: HTTP 429 still falls back to the catalog", "a boat parade in Sarasota this season", { claudeStatus: 429, claudeText: JSON.stringify({ error: { type: "rate_limit_error" } }) });
await stillCatalog("flag on: HTTP 529 still falls back to the catalog", "a christmas market in Orlando for kids", { claudeStatus: 529, claudeText: JSON.stringify({ error: { type: "overloaded_error" } }) });
await stillCatalog("flag on: a network failure still falls back to the catalog", "nutcracker ballet in Miami this season", { claudeThrow: true });

setEnv();
delete process.env.SANTA_FALLBACK_FIX;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.WAYFIND_GATE;

if (failed) {
  console.error(`test-santa-fallback-fix: ${failed} failed`);
  process.exit(1);
}
console.log(`test-santa-fallback-fix: OK — ${passed} assertions (flag off keeps the catalog discard, flag on returns the repaired model reply, real failures still fall back)`);
