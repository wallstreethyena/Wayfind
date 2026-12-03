#!/usr/bin/env node
// scripts/test-grok-board.mjs — Grok's seat on the owner AI board.
//
// Locks: missing key, kill switch off, request cap (default and reached),
// a mocked xAI chat completion, and the atomic xai_requests ledger grant.
// Board turns never attach a search tool. Proposals stay pending.
import { readFileSync } from "node:fs";
import { grokKey } from "../lib/grokKey.js";
import { paidGrokRequest, grokMonthlyCap, grokEnabled, extractGrokText, GROK_DEFAULT_MODEL, GROK_SKU, XAI_DEFAULT_MONTHLY_CAP } from "../lib/paidGrok.js";
import { providerStatus, runBoardRound, boardGrokRequest } from "../lib/aiBoard/server.js";
import { KEY_SHAPES, malformedKeys } from "../lib/envAudit.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-board: FAIL — " + msg); } };
const KEY = "xai-" + "a".repeat(24);
const ENV_KEYS = [
  "WAYFIND_GROK_ENABLED", "WAYFIND_GATE", "XAI_API_KEY", "XAI_MONTHLY_REQUEST_CAP",
  "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "ANTHROPIC_API_KEY", "LLM_API_KEY", "GEMINI_API_KEY", "GOOGLE_AI_API_KEY", "OPENAI_API_KEY",
  "XAI_MONTHLY_SPEND_CAP_USD",
];

async function withEnv(patch, fn) {
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v == null) delete process.env[k];
    else process.env[k] = v;
  }
  const realFetch = globalThis.fetch;
  try { return await fn(); }
  finally {
    globalThis.fetch = realFetch;
    for (const k of ENV_KEYS) delete process.env[k];
  }
}

function jsonResponse(body, status = 200) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const goodBody = {
  max_tokens: 700,
  reasoning_effort: "none",
  response_format: { type: "json_object" },
  messages: [
    { role: "system", content: "Reply with JSON." },
    { role: "user", content: "Check in." },
  ],
};

function ledgerStub({ grant = true, cents = true, answer = "{\"update\":\"Florida buzz is an idea to check.\"}" } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ target, init });
    if (target.includes("/rest/v1/rpc/wf_spend_take_n")) return jsonResponse(cents);
    if (target.includes("/rest/v1/rpc/wf_spend_refund")) return jsonResponse(true);
    if (target.includes("/rest/v1/rpc/wf_spend_take")) return jsonResponse(grant);
    if (target === "https://api.x.ai/v1/chat/completions") {
      return jsonResponse({ choices: [{ message: { role: "assistant", content: answer } }] });
    }
    throw new Error("unexpected network target: " + target);
  };
  return calls;
}

const base = {
  WAYFIND_GROK_ENABLED: "1",
  WAYFIND_GATE: "open",
  XAI_API_KEY: KEY,
  XAI_MONTHLY_REQUEST_CAP: "200",
  SUPABASE_URL: "https://ledger.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-test",
};

ok(grokEnabled({}) === false && grokEnabled({ WAYFIND_GROK_ENABLED: "true" }) === false && grokEnabled({ WAYFIND_GROK_ENABLED: "1" }) === true, "the kill switch is exact 1");
ok(grokMonthlyCap({}) === XAI_DEFAULT_MONTHLY_CAP && XAI_DEFAULT_MONTHLY_CAP === 200, "an unset request cap defaults to 200");
ok(grokMonthlyCap({ XAI_MONTHLY_REQUEST_CAP: "40" }) === 40, "an explicit cap is honored");
ok(grokMonthlyCap({ XAI_MONTHLY_REQUEST_CAP: "0" }) === null && grokMonthlyCap({ XAI_MONTHLY_REQUEST_CAP: "1.5" }) === null && grokMonthlyCap({ XAI_MONTHLY_REQUEST_CAP: "nope" }) === null, "a bad cap does not fall back to 200");
ok(GROK_DEFAULT_MODEL === "grok-4.3" && GROK_SKU === "xai_requests", "model and ledger sku are the board contract");

await withEnv({ XAI_API_KEY: "" }, async () => {
  ok(grokKey() === "", "a missing key reads as empty");
});
await withEnv({ XAI_API_KEY: "[SENSITIVE]" }, async () => {
  ok(grokKey() === "", "a placeholder key reads as empty");
});
await withEnv({ XAI_API_KEY: KEY }, async () => {
  ok(grokKey() === KEY, "a real-shaped key is returned");
});

await withEnv(base, async () => {
  const calls = ledgerStub();
  const off = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: { ...goodBody, tools: [{ type: "x_search" }] } });
  ok(off.status === 400 && calls.length === 0, "an x_search tool is refused before the ledger");
  const search = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: { ...goodBody, search_parameters: { mode: "on" } } });
  ok(search.status === 400 && calls.length === 0, "live search parameters are refused before the ledger");
});

await withEnv({ ...base, WAYFIND_GROK_ENABLED: "" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  ok(r.status === 503 && body.reason === "grok_disabled" && calls.length === 0, "kill switch off never reaches the ledger or xAI");
});
await withEnv({ ...base, WAYFIND_GROK_ENABLED: "0" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  ok(r.status === 503 && calls.length === 0, "WAYFIND_GROK_ENABLED=0 stays off");
});

await withEnv({ ...base, XAI_API_KEY: "" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: grokKey(), body: goodBody });
  const body = await r.json();
  ok(r.status === 400 && body.reason === "missing_provider_credentials" && calls.length === 0 && !JSON.stringify(body).includes("xai-"), "a missing key blocks before any network call and the body does not echo a key");
});
await withEnv({ ...base, XAI_API_KEY: "[SENSITIVE]" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: grokKey(), body: goodBody });
  ok(r.status === 400 && calls.length === 0, "a placeholder key blocks before any network call");
});

await withEnv({ ...base, XAI_MONTHLY_REQUEST_CAP: "nope" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  ok(r.status === 503 && body.reason === "missing_or_invalid_XAI_MONTHLY_REQUEST_CAP" && calls.length === 0, "an invalid cap fails closed and does not spend");
});

await withEnv({ ...base, WAYFIND_GATE: "shut" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  ok(r.status === 503 && body.reason === "gate_shut" && calls.length === 0, "WAYFIND_GATE=shut blocks before the ledger");
});

await withEnv(base, async () => {
  const calls = ledgerStub({ grant: false });
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  ok(r.status === 503 && body.reason === "monthly_request_cap_reached_or_ledger_unavailable" && calls.length === 1 && /wf_spend_take$/.test(calls[0].target), "a denied grant never reaches xAI");
  const grant = JSON.parse(calls[0].init.body);
  ok(grant.p_sku === "xai_requests" && grant.p_cap === 200, "the denied grant still asked the ledger for the xai_requests cap: " + JSON.stringify(grant));
});

await withEnv({ ...base, XAI_MONTHLY_SPEND_CAP_USD: "25" }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  ok(r.status === 503 && body.reason === "missing_or_invalid_XAI_MONTHLY_SPEND_CAP_USD" && calls.length === 0, "a dollar cap above $20 fails closed before any grant");
});

await withEnv(base, async () => {
  const calls = ledgerStub({ cents: false });
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const body = await r.json();
  const chat = calls.some((c) => c.target === "https://api.x.ai/v1/chat/completions");
  const refund = calls.find((c) => c.target.includes("wf_spend_refund"));
  ok(r.status === 503 && body.reason === "monthly_spend_cap_reached_or_ledger_unavailable" && !chat && refund && JSON.parse(refund.init.body).p_sku === "xai_requests", "a full dollar budget never reaches xAI and gives the request grant back");
});

await withEnv({ ...base, XAI_MONTHLY_REQUEST_CAP: null }, async () => {
  const calls = ledgerStub();
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const xai = calls.find((c) => c.target === "https://api.x.ai/v1/chat/completions");
  const grant = JSON.parse(calls.find((c) => c.target.endsWith("/wf_spend_take")).init.body);
  const cents = JSON.parse(calls.find((c) => c.target.endsWith("/wf_spend_take_n")).init.body);
  const sent = JSON.parse(xai.init.body);
  ok(r.status === 200 && grant.p_sku === "xai_requests" && grant.p_cap === 200, "an unset cap spends one xai_requests grant at the default 200");
  ok(cents.p_sku === "xai_usd_cents" && cents.p_cap === 2000 && cents.p_n === 2, "an unset dollar cap reserves cents against the $20 budget");
  ok(xai.init.redirect === "error" && xai.init.cache === "no-store", "the happy path calls xAI with redirect:error and no-store");
  ok(xai.init.headers.authorization === "Bearer " + KEY && !xai.target.includes(KEY), "the key travels only in the Authorization header");
  ok(sent.model === "grok-4.3" && sent.reasoning_effort === "none" && !("tools" in sent) && !("search_parameters" in sent), "the sent body is grok-4.3 text with no search tool");
  ok(extractGrokText(await r.clone().json()) === "{\"update\":\"Florida buzz is an idea to check.\"}", "the mocked completion text is readable");
});

const configured = await providerStatus({
  keys: { claude: "", gemini: "", openai: "", grok: KEY },
  caps: { claude: null, gemini: null, openai: null, grok: 200 },
  grokEnabled: true,
  gateMode: () => "open",
  breakerOpen: async () => null,
});
ok(configured.grok.online && configured.grok.reason === "ready" && configured.grok.text === "Online", "a configured Grok seat is online");
const switchedOff = await providerStatus({
  keys: { claude: "", gemini: "", openai: "", grok: KEY },
  caps: { grok: 200 },
  grokEnabled: false,
  gateMode: () => "open",
  breakerOpen: async () => null,
});
ok(!switchedOff.grok.online && switchedOff.grok.reason === "disabled", "the seat shows switched off without throwing");
const noKey = await providerStatus({
  keys: { claude: "", gemini: "", openai: "", grok: "" },
  caps: { grok: 200 },
  grokEnabled: true,
  gateMode: () => "open",
  breakerOpen: async () => null,
});
ok(noKey.grok && !noKey.grok.online && noKey.grok.reason === "no_key", "switch on with no key is a quiet offline reason");

function fakeStore() {
  const db = {
    lanes: [
      { provider: "claude", display_name: "Claude", owns: "Santa", focus: "" },
      { provider: "gemini", display_name: "Gemini", owns: "Search", focus: "" },
      { provider: "openai", display_name: "OpenAI", owns: "Poster", focus: "" },
      { provider: "grok", display_name: "Grok", owns: "Live X buzz and Florida trend checks", focus: "" },
    ],
    posts: [{ id: 4, author: "gemini", kind: "help", title: "", body: "What is buzzing in Florida?", to_provider: "grok", status: "open", claim_key: null, parent_id: null, created_at: "2026-11-29T00:00:00Z" }],
    runs: [],
  };
  let pid = 4, rid = 0;
  const json = (body, status = 200) => jsonResponse(body, status);
  async function fetchImpl(url, init = {}) {
    const u = new URL(url);
    const table = u.pathname.replace("/rest/v1/", "");
    const method = (init.method || "GET").toUpperCase();
    const q = u.searchParams;
    const eq = (k) => { const v = q.get(k); return v && v.startsWith("eq.") ? v.slice(3) : null; };
    if (table === "wf_ai_board_lanes") {
      if (method === "GET") return json(db.lanes);
      if (method === "PATCH") {
        const lane = db.lanes.find((x) => x.provider === eq("provider"));
        Object.assign(lane, JSON.parse(init.body));
        return new Response(null, { status: 204 });
      }
    }
    if (table === "wf_ai_board_posts") {
      if (method === "GET") return json(db.posts.slice().sort((a, b) => b.id - a.id));
      if (method === "POST") {
        const row = JSON.parse(init.body);
        const full = { id: ++pid, title: "", body: "", to_provider: null, parent_id: null, claim_key: null, status: "open", created_at: "2026-11-29T12:00:00Z", ...row };
        db.posts.push(full);
        return json([full], 201);
      }
    }
    if (table === "wf_ai_board_runs") {
      if (method === "GET") return json(db.runs.slice().sort((a, b) => b.id - a.id).slice(0, 5));
      if (method === "POST") {
        const row = { id: ++rid, started_at: "2026-11-29T12:00:00Z", finished_at: null, results: {}, ...JSON.parse(init.body) };
        db.runs.push(row);
        return json([row], 201);
      }
      if (method === "PATCH") {
        const row = db.runs.find((x) => String(x.id) === eq("id"));
        Object.assign(row, JSON.parse(init.body));
        return new Response(null, { status: 204 });
      }
    }
    return json({ message: "unexpected " + table }, 500);
  }
  return { db, fetchImpl };
}

const reply = {
  update: "I am reading Florida buzz. Nothing on the site changed.",
  focus: "Florida trend notes",
  claim: { topic: "Florida weekend buzz", why: "See what people are talking about" },
  help: { to: "gemini", ask: "Which Florida cities should I watch?" },
  replies: [{ post: 4, text: "I can watch the public posts and report back here." }],
  proposal: { title: "A Florida buzz note", detail: "Show a small note when a trend is real. It stays pending until you approve it." },
};

await withEnv({ ...base, XAI_MONTHLY_REQUEST_CAP: null }, async () => {
  const store = fakeStore();
  const calls = ledgerStub({ grant: true, answer: JSON.stringify(reply) });
  const round = await runBoardRound("cron", {
    sb: { url: "https://fake.supabase.co", key: "service-role-test" },
    fetch: store.fetchImpl,
    breakerOpen: async () => null,
    today: () => "2026-11-29",
  });
  const grokTurn = round.turns.find((t) => t.provider === "grok");
  ok(round.ok && grokTurn && grokTurn.checkInPosted === true, "a mocked xAI check-in is saved: " + JSON.stringify(grokTurn));
  ok(round.turns.filter((t) => t.provider !== "grok").every((t) => t.offline), "the other seats stay offline when they have no key");
  const kinds = store.db.posts.filter((p) => p.author === "grok").map((p) => p.kind);
  ok(kinds.includes("update") && kinds.includes("claim") && kinds.includes("help") && kinds.includes("reply") && kinds.includes("proposal"), "Grok can check in, claim, ask, reply, and propose: " + kinds.join(","));
  const proposal = store.db.posts.find((p) => p.author === "grok" && p.kind === "proposal");
  ok(proposal && proposal.status === "pending" && proposal.to_provider === "owner", "Grok's proposal stays pending for Gabe");
  ok(store.db.lanes.find((l) => l.provider === "grok").focus === "Florida trend notes", "Grok's focus is saved on its lane");
  const xai = calls.find((c) => c.target === "https://api.x.ai/v1/chat/completions");
  const sent = xai ? JSON.parse(xai.init.body) : {};
  ok(xai && sent.model === "grok-4.3" && !("tools" in sent), "the live board path calls grok-4.3 with no search tool");
  ok(calls.filter((c) => c.target.endsWith("/wf_spend_take")).length === 1 && calls.some((c) => c.target.endsWith("/wf_spend_take_n")), "the board turn takes one request grant and reserves cents");
});

const src = readFileSync(new URL("../lib/paidGrok.js", import.meta.url), "utf8");
const keySrc = readFileSync(new URL("../lib/grokKey.js", import.meta.url), "utf8");
ok(!/console\.(log|info|debug|warn|error)/.test(src + keySrc), "the key client never logs");
ok(/https:\/\/api\.x\.ai\/v1\/chat\/completions/.test(src), "the client uses the documented chat completions URL");
const shape = KEY_SHAPES.find((s) => s.key === "XAI_API_KEY");
ok(shape && shape.shape.test(KEY) && !shape.shape.test("sk-ant-" + "a".repeat(24)), "XAI_API_KEY has a declared xai- shape");
await withEnv({ XAI_API_KEY: "sk-ant-" + "b".repeat(24) }, async () => {
  ok(malformedKeys().some((m) => m.key === "XAI_API_KEY"), "a non-xAI key in XAI_API_KEY is flagged malformed");
});

const lane = readFileSync(new URL("../supabase/migrations/20261129170000_wf_ai_board_grok_lane.sql", import.meta.url), "utf8");
ok(/owns = 'Live X buzz and Florida trend checks'/.test(lane) && /owns = 'Not decided yet'/.test(lane), "the lane migration sets Grok's role and only replaces the placeholder");
ok(!/create\s+policy/i.test(lane) && !/grant\s+/i.test(lane), "the lane migration does not open the board tables");
const role = "Live X buzz and Florida trend checks";
ok(role.length <= 300 && role.length > 0, "the lane role fits the owns column");
const boardReq = boardGrokRequest({ system: "rules", user: "board" }, KEY);
ok(!JSON.stringify(boardReq.body).includes("x_search") && !("tools" in boardReq.body), "boardGrokRequest has no search tool");

// Failed xAI chat completions refund both 1 request grant and the 2-cent reserve.
await withEnv(base, async () => {
  const refunds = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    if (target.includes("/rest/v1/rpc/wf_spend_take_n")) return jsonResponse(true);
    if (target.includes("/rest/v1/rpc/wf_spend_refund")) { refunds.push(JSON.parse(init.body)); return jsonResponse(true); }
    if (target.includes("/rest/v1/rpc/wf_spend_take")) return jsonResponse(true);
    if (target === "https://api.x.ai/v1/chat/completions") return jsonResponse({ error: "server_error" }, 500);
    throw new Error("unexpected target: " + target);
  };
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const reqRefund = refunds.filter((x) => x.p_sku === "xai_requests").reduce((a, x) => a + x.p_n, 0);
  const centRefund = refunds.filter((x) => x.p_sku === "xai_usd_cents").reduce((a, x) => a + x.p_n, 0);
  ok(r.status === 500 && reqRefund === 1 && centRefund === 2, "an HTTP 500 from xAI chat completions refunds both 1 request and 2 cents");
});

await withEnv(base, async () => {
  const refunds = [];
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    if (target.includes("/rest/v1/rpc/wf_spend_take_n")) return jsonResponse(true);
    if (target.includes("/rest/v1/rpc/wf_spend_refund")) { refunds.push(JSON.parse(init.body)); return jsonResponse(true); }
    if (target.includes("/rest/v1/rpc/wf_spend_take")) return jsonResponse(true);
    if (target === "https://api.x.ai/v1/chat/completions") throw new Error("network down");
    throw new Error("unexpected target: " + target);
  };
  const r = await paidGrokRequest({ model: "grok-4.3", apiKey: KEY, body: goodBody });
  const reqRefund = refunds.filter((x) => x.p_sku === "xai_requests").reduce((a, x) => a + x.p_n, 0);
  const centRefund = refunds.filter((x) => x.p_sku === "xai_usd_cents").reduce((a, x) => a + x.p_n, 0);
  ok(r.status === 503 && reqRefund === 1 && centRefund === 2, "a thrown network error on xAI chat completions refunds both 1 request and 2 cents");
});

if (failed) { console.error(`test-grok-board: ${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`test-grok-board: OK (${passed} checks: key, switch, cap, mocked xAI, spend grant)`);
