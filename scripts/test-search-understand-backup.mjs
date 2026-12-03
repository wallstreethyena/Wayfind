#!/usr/bin/env node
// scripts/test-search-understand-backup.mjs — the OpenAI backup for the search
// filter (lib/searchUnderstand.js, owner yes 2026-11-27).
//
// CALLS understandSearch with stub providers. Proves: OpenAI runs when Gemini
// could not answer (no key, cap, blocked, failed, or timeout); it spends through
// paidOpenAiRequest on its own capped lane with a 1.5s timer; its answer goes
// through the same allowlist parser (a model that names a place is refused);
// good answers, including a timeout backup, are cached the same way. A second
// timeout or failure leaves no filters, and search still returns the catalog.
// Hermetic: no network, no real keys.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  understandSearch, SEARCH_GEMINI_MODEL, SEARCH_OPENAI_SKU, SEARCH_OPENAI_MONTHLY_CAP, SEARCH_OPENAI_MODEL,
  UNDERSTAND_TIMEOUT_MS, OPENAI_BACKUP_TIMEOUT_MS,
} from "../lib/searchUnderstand.js";
import { searchLibrary } from "../lib/unifiedSearch.js";
import { execFileSync } from "node:child_process";

let n = 0;
const ok = (cond, msg) => { n++; assert.ok(cond, msg); };
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

const QUERY = "kid friendly museum rainy";
const CITY = { slug: "orlando" };
const baseEnv = { WAYFIND_SEARCH_UNDERSTAND: "on", SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" };

function harness({ env, gemini, openai }) {
  const calls = { gemini: 0, openai: 0, lane: null, body: null, geminiReq: null, cacheWrites: [] };
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("wf_search_understand_cache")) {
      if ((init.method || "GET") === "POST") { calls.cacheWrites.push(JSON.parse(init.body)); return json({}, 201); }
      return json([]);
    }
    throw new Error("unexpected fetch " + url);
  };
  const geminiRequestImpl = async (req) => { calls.gemini++; calls.geminiReq = req; return gemini(); };
  const openaiRequestImpl = async (req, lane) => { calls.openai++; calls.lane = lane; calls.body = req.body; calls.model = req.model; return openai(); };
  return { calls, run: () => understandSearch({ query: QUERY, city: CITY, requestCountry: "US", env: { ...baseEnv, ...env }, fetchImpl, geminiRequestImpl, openaiRequestImpl, nowMs: Date.parse("2026-11-27T12:00:00Z") }) };
}
const openaiSays = (content) => () => json({ choices: [{ message: { role: "assistant", content } }] });
const GOOD = JSON.stringify({ city: "orlando", category: "attractions", price: null, when: null, kid_friendly: true, keywords: ["museum", "kids", "rainy"] });
const geminiOk = () => json({ candidates: [{ content: { parts: [{ text: GOOD }] } }] });

// 1. No Gemini key → the OpenAI backup answers, on its own lane, cached.
{
  const h = harness({ env: { OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
  const r = await h.run();
  ok(r.reason === "ok_openai" && r.filters && r.filters.kid_friendly === true && r.filters.keywords.includes("museum"), `1a backup answered (${r.reason})`);
  ok(h.calls.gemini === 0 && h.calls.openai === 1, "1b Gemini without a key is not called; OpenAI once");
  ok(h.calls.lane && h.calls.lane.sku === SEARCH_OPENAI_SKU && h.calls.lane.cap === SEARCH_OPENAI_MONTHLY_CAP && SEARCH_OPENAI_MONTHLY_CAP <= 5000, "1c own capped lane");
  ok(h.calls.model === SEARCH_OPENAI_MODEL && /mini/.test(SEARCH_OPENAI_MODEL), "1d cheap model");
  ok(h.calls.body.max_tokens <= 200 && h.calls.body.temperature === 0 && h.calls.body.response_format.type === "json_object", "1e short, deterministic JSON request");
  const sent = h.calls.body.messages.map((m) => m.content).join("\n");
  ok(sent.includes("search_terms") && !sent.includes("kid friendly museum rainy"), "1f only the public terms are sent, not the raw query");
  ok(h.calls.cacheWrites.length === 1 && h.calls.cacheWrites[0].filters.kid_friendly === true, "1g the answer is cached");
}
// 2. Gemini answered → OpenAI never runs.
{
  const h = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
  const r = await h.run();
  ok(r.reason === "ok" && h.calls.openai === 0, "2 Gemini answer stands; no OpenAI spend");
  ok(h.calls.geminiReq && h.calls.geminiReq.model === SEARCH_GEMINI_MODEL && SEARCH_GEMINI_MODEL === "gemini-4-hydrogen", "2b search calls Hydrogen");
  ok(h.calls.geminiReq.body.generationConfig.thinkingConfig.thinkingLevel === "low" && !("thinkingBudget" in h.calls.geminiReq.body.generationConfig), "2c search asks for thinking level low");
}
// 3. Gemini at its cap → backup runs.
{
  const h = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: () => json({ error: "gemini_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" }, 503), openai: openaiSays(GOOD) });
  const r = await h.run();
  ok(r.reason === "ok_openai" && h.calls.openai === 1, "3 Gemini cap → backup");
}
// 4. A model that names a place or adds a key is refused, and nothing is cached.
{
  const h = harness({ env: { OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(JSON.stringify({ city: "orlando", category: "attractions", keywords: ["museum"], place: "Orlando Science Center" })) });
  const r = await h.run();
  ok(r.filters === null && h.calls.cacheWrites.length === 0, `4a extra key refused (${r.reason})`);
  const h2 = harness({ env: { OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(JSON.stringify({ city: "orlando", keywords: ["Orlando Science Center"] })) });
  const r2 = await h2.run();
  ok(r2.filters === null, "4b keyword outside the allowlist refused");
}
// 5. No OpenAI key either → no filter, normal search answers.
{
  const h = harness({ env: {}, gemini: geminiOk, openai: openaiSays(GOOD) });
  const r = await h.run();
  ok(r.filters === null && r.reason === "not_configured" && h.calls.openai === 0, "5 no keys → no spend, no filter");
}
// 6. Flag off or a non-US request → nothing runs.
{
  const h = harness({ env: { WAYFIND_SEARCH_UNDERSTAND: "off", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
  ok((await h.run()).reason === "flag_off" && h.calls.openai === 0, "6 flag off → no spend");
}
// 7. The real paidOpenAiRequest accepts the lane (not "invalid_lane") and still
// fails closed without a ledger. Run in a child with an explicit env, so the
// verdict never depends on the shell (check-guard-hermeticity).
{
  const child = `import { paidOpenAiRequest } from ${JSON.stringify(new URL("../lib/paidOpenAi.js", import.meta.url).href)};
const r = await paidOpenAiRequest({ model: ${JSON.stringify(SEARCH_OPENAI_MODEL)}, apiKey: "sk-test", body: { max_tokens: 120, messages: [{ role: "user", content: "x" }] } }, { sku: ${JSON.stringify(SEARCH_OPENAI_SKU)}, cap: ${SEARCH_OPENAI_MONTHLY_CAP}, timeoutMs: ${OPENAI_BACKUP_TIMEOUT_MS} });
console.log(JSON.stringify({ ok: r.ok, body: await r.json() }));`;
  const out = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", child], { env: { WAYFIND_GATE: "open" }, encoding: "utf8" }).trim().split("\n").pop());
  ok(!out.ok && out.body.reason === "monthly_request_cap_reached_or_ledger_unavailable", `7 lane accepted, fails closed without a ledger (${out.body.reason})`);
}
// 8. Wiring: the backup spends only through paidOpenAiRequest, never api.openai.com directly.
{
  const src = readFileSync(new URL("../lib/searchUnderstand.js", import.meta.url), "utf8").replace(/\/\/[^\n]*/g, "");
  ok(!/api\.openai\.com/.test(src) && /openaiRequestImpl = paidOpenAiRequest/.test(src), "8 spends only through paidOpenAiRequest");
  ok(/OPENAI_BACKUP_REASONS\s*=\s*new Set\(\["not_configured", "cap", "blocked", "failed", "timeout"\]\)/.test(src), "8b a Gemini timeout is a backup reason");
  ok(UNDERSTAND_TIMEOUT_MS === 3500 && /AbortSignal\.timeout\(UNDERSTAND_TIMEOUT_MS\)/.test(src), "8c Gemini waits 3500ms");
  ok(OPENAI_BACKUP_TIMEOUT_MS === 1500 && OPENAI_BACKUP_TIMEOUT_MS < UNDERSTAND_TIMEOUT_MS && /AbortSignal\.timeout\(OPENAI_BACKUP_TIMEOUT_MS\)/.test(src) && /timeoutMs: OPENAI_BACKUP_TIMEOUT_MS/.test(src), "8d the OpenAI backup keeps a tighter timer");
}

// AbortSignal.timeout is replaced only inside these cases, and only for the
// understand deadlines, so a timeout branch can be proven without sleeping.
function armTimeouts(abortAt) {
  const seen = [];
  const original = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => {
    seen.push(ms);
    const controller = new AbortController();
    if (abortAt.has(ms)) controller.abort(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
    return controller.signal;
  };
  return { seen, restore() { AbortSignal.timeout = original; } };
}

// 9. Gemini times out → OpenAI returns allowlisted filters and the cache row
// matches a Gemini answer for the same filters.
{
  const arm = armTimeouts(new Set([UNDERSTAND_TIMEOUT_MS]));
  try {
    const h = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
    const r = await h.run();
    ok(r.reason === "ok_openai" && r.filters && r.filters.kid_friendly === true && r.filters.keywords.includes("museum") && r.filters.city === "orlando", `9a timeout backup answered (${r.reason})`);
    ok(h.calls.gemini === 1 && h.calls.openai === 1, "9b Gemini once, then OpenAI once");
    ok(h.calls.geminiReq && h.calls.geminiReq.model === "gemini-4-hydrogen" && h.calls.geminiReq.body.generationConfig.thinkingConfig.thinkingLevel === "low", "9c Hydrogen and thinking level low are unchanged");
    ok(arm.seen[0] === 3500 && arm.seen[1] === 1500, `9d deadlines were 3500 then 1500 (saw ${arm.seen.join(",")})`);
    ok(h.calls.lane && h.calls.lane.timeoutMs === OPENAI_BACKUP_TIMEOUT_MS && h.calls.lane.cap === SEARCH_OPENAI_MONTHLY_CAP && h.calls.lane.sku === SEARCH_OPENAI_SKU, "9e backup lane cap and tight timeout");
    arm.restore();
    const direct = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
    const directResult = await direct.run();
    ok(directResult.reason === "ok" && h.calls.cacheWrites.length === 1 && direct.calls.cacheWrites.length === 1, "9f both answers were cached");
    ok(JSON.stringify(h.calls.cacheWrites[0]) === JSON.stringify(direct.calls.cacheWrites[0]), "9g a timeout backup writes the same cache row as Gemini");
    ok(h.calls.cacheWrites[0].cache_key.startsWith("public-v1|") && h.calls.cacheWrites[0].filters.category === "attractions" && typeof h.calls.cacheWrites[0].expires_at === "string", "9h cache row is the allowlisted filters");
  } finally {
    arm.restore();
  }
}
// 10. Gemini times out and OpenAI times out, throws, or returns a bad payload →
// no filters and nothing cached. An invalid Gemini payload still does not spend.
{
  const arm = armTimeouts(new Set([UNDERSTAND_TIMEOUT_MS, OPENAI_BACKUP_TIMEOUT_MS]));
  try {
    const h = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: openaiSays(GOOD) });
    const r = await h.run();
    ok(r.filters === null && r.reason === "timeout" && r.called === true && h.calls.openai === 1 && h.calls.cacheWrites.length === 0, `10a both timeouts fail closed (${r.reason})`);
  } finally {
    arm.restore();
  }
  const threw = armTimeouts(new Set([UNDERSTAND_TIMEOUT_MS]));
  try {
    const h = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: () => { throw new Error("openai down"); } });
    const r = await h.run();
    ok(r.filters === null && r.reason === "timeout" && h.calls.openai === 1 && h.calls.cacheWrites.length === 0, `10b OpenAI throw after a Gemini timeout fails closed (${r.reason})`);
    const bad = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: geminiOk, openai: () => json({ error: "down" }, 502) });
    const r2 = await bad.run();
    ok(r2.filters === null && r2.reason === "timeout" && bad.calls.cacheWrites.length === 0, `10c OpenAI HTTP failure after a Gemini timeout fails closed (${r2.reason})`);
  } finally {
    threw.restore();
  }
  const invalid = harness({ env: { GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" }, gemini: () => json({ candidates: [{ content: { parts: [{ text: "Visit a place." }] } }] }), openai: openaiSays(GOOD) });
  const refused = await invalid.run();
  ok(refused.filters === null && refused.reason === "invalid" && invalid.calls.openai === 0, "10d an invalid Gemini payload does not spend on OpenAI");
}
// 11. /api/search's library path still returns the normal catalog when both
// providers time out. Signals abort immediately; no provider request is sent.
{
  const arm = armTimeouts(new Set([UNDERSTAND_TIMEOUT_MS, OPENAI_BACKUP_TIMEOUT_MS]));
  const calls = [];
  const previousFetch = globalThis.fetch;
  const fetchImpl = async (url, init = {}) => {
    calls.push(`${init.method || "GET"} ${url}`);
    return json([]);
  };
  globalThis.fetch = fetchImpl;
  try {
    const library = await searchLibrary({
      query: "scalloping",
      lat: 27.3364,
      lng: -82.5307,
      requestCountry: "US",
      env: { ...baseEnv, GEMINI_API_KEY: "g", OPENAI_API_KEY: "sk-test" },
      fetchImpl,
      nowMs: Date.parse("2026-11-27T12:00:00Z"),
    });
    ok(library.meta.understand === "timeout" && library.meta.filters === null && library.meta.called === true, `11a both timeouts leave the filter unset (${library.meta.understand})`);
    ok(library.results.some((row) => row.href === "/guides/florida-scalloping-crystal-river-homosassa"), "11b the catalog guide still answers");
    ok(!calls.some((url) => url.includes("POST") && url.includes("wf_search_understand_cache")), "11c a double timeout does not cache filters");
    ok(!calls.some((url) => /generativelanguage|api\.openai\.com/.test(url)), "11d aborted deadlines do not start a provider request");
    ok(arm.seen.includes(3500) && arm.seen.includes(1500), `11e search armed both deadlines (${arm.seen.join(",")})`);
  } finally {
    globalThis.fetch = previousFetch;
    arm.restore();
  }
}

console.log(`test-search-understand-backup: OK — ${n} assertions (OpenAI backs up Gemini on no-key/cap/blocked/failed/timeout, Gemini waits ${UNDERSTAND_TIMEOUT_MS}ms, backup waits ${OPENAI_BACKUP_TIMEOUT_MS}ms on its own ${SEARCH_OPENAI_MONTHLY_CAP}/month lane on ${SEARCH_OPENAI_MODEL}, public terms only, allowlist parser refuses place names, timeout answers cache like Gemini, both timing out or failing still returns the catalog)`);
