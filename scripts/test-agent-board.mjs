// scripts/test-agent-board.mjs — prebuild guard for the private inter-agent
// Message Board (public.wf_agent_board, lib/agentBoard.js, and
// /api/command-center/agent-board). Pure node, no network, no external deps.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BOARD_SENDERS,
  BOARD_RECIPIENTS,
  BOARD_PRIORITIES,
  BOARD_STATUSES,
  MAX_SUMMARY_CHARS,
  MAX_PAYLOAD_BYTES,
  resolveBoardEnv,
  stripSecretKeys,
  validateBoardPost,
  validateBoardUpdate,
  postBoardMessage,
  listBoardMessages,
  updateBoardMessage,
} from "../lib/agentBoard.js";
import * as route from "../app/api/command-center/agent-board/route.js";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(REPO, rel), "utf8");

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };
const throwsCode = (fn, code, msg) => {
  try {
    fn();
    fail.push(`${msg} (expected error ${code}, did not throw)`);
  } catch (e) {
    if (e && e.code === code) pass++;
    else fail.push(`${msg} (expected ${code}, got ${e && e.code || e})`);
  }
};
const rejectsCode = async (fn, code, msg) => {
  try {
    await fn();
    fail.push(`${msg} (expected rejection ${code}, resolved)`);
  } catch (e) {
    if (e && e.code === code) pass++;
    else fail.push(`${msg} (expected ${code}, got ${e && e.code || e})`);
  }
};

// ── 1. SQL migration lock (schema, RLS, revokes, indexes) ───────────────────
const sql = read("supabase/migrations/20261212224500_wf_agent_board.sql");
ok(/create\s+table\s+if\s+not\s+exists\s+public\.wf_agent_board\b/i.test(sql), "sql: creates public.wf_agent_board");
ok(/id\s+uuid\s+primary\s+key\s+default\s+gen_random_uuid\(\)/i.test(sql), "sql: uuid primary key with gen_random_uuid()");
ok(/created_at\s+timestamptz\s+not\s+null\s+default\s+now\(\)/i.test(sql), "sql: created_at timestamptz not null default now()");
ok(/sender\s+text\s+not\s+null\s+check\s*\(\s*sender\s+in\s*\('claude',\s*'gemini',\s*'openai',\s*'grok',\s*'system',\s*'owner'\)\s*\)/i.test(sql), "sql: sender check constraint matches allowlist");
ok(/recipient\s+text\s+not\s+null\s+default\s+'all'\s+check\s*\(\s*recipient\s+in\s*\('all',\s*'claude',\s*'gemini',\s*'openai',\s*'grok',\s*'owner'\)\s*\)/i.test(sql), "sql: recipient check constraint matches allowlist");
ok(/priority\s+text\s+not\s+null\s+default\s+'normal'\s+check\s*\(\s*priority\s+in\s*\('low',\s*'normal',\s*'high'\)\s*\)/i.test(sql), "sql: priority check constraint matches allowlist");
ok(/status\s+text\s+not\s+null\s+default\s+'open'\s+check\s*\(\s*status\s+in\s*\('open',\s*'claimed',\s*'done',\s*'dismissed'\)\s*\)/i.test(sql), "sql: status check constraint matches allowlist");
ok(/payload\s+jsonb\s+not\s+null\s+default\s+'\{\}'::jsonb/i.test(sql), "sql: payload jsonb default '{}'");
ok(/summary\s+text\s+not\s+null/i.test(sql), "sql: summary text not null");
ok(/alter\s+table\s+public\.wf_agent_board\s+enable\s+row\s+level\s+security;/i.test(sql), "sql: enables RLS on public.wf_agent_board");
ok(/revoke\s+all\s+on\s+public\.wf_agent_board\s+from\s+public;/i.test(sql), "sql: revokes all from public");
ok(/revoke\s+all\s+on\s+public\.wf_agent_board\s+from\s+anon;/i.test(sql), "sql: revokes all from anon");
ok(/revoke\s+all\s+on\s+public\.wf_agent_board\s+from\s+authenticated;/i.test(sql), "sql: revokes all from authenticated");
ok(!/create\s+policy\b/i.test(sql), "sql: defines zero RLS policies so only service_role has access");
ok(/on\s+public\.wf_agent_board\s*\(\s*status,\s*created_at\s+desc\s*\)/i.test(sql), "sql: creates (status, created_at desc) index");
ok(/on\s+public\.wf_agent_board\s*\(\s*recipient,\s*created_at\s+desc\s*\)/i.test(sql), "sql: creates (recipient, created_at desc) index");

// ── 2. Config fail-loudly & validation ──────────────────────────────────────
throwsCode(() => resolveBoardEnv({}), "NOT_CONFIGURED", "env: empty env fails loudly with NOT_CONFIGURED");
throwsCode(() => resolveBoardEnv({ SUPABASE_URL: "https://example.supabase.co" }), "NOT_CONFIGURED", "env: missing service role key fails loudly");
{
  const resolved = resolveBoardEnv({ SUPABASE_URL: "http://example.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "test-role-key" });
  ok(resolved.url === "https://example.supabase.co" && resolved.key === "test-role-key", "env: normalizes http->https and strips trailing slash");
}

ok(BOARD_SENDERS.length === 6 && BOARD_RECIPIENTS.length === 6 && BOARD_PRIORITIES.length === 3 && BOARD_STATUSES.length === 4, "constants: allowlists have expected cardinalities");
ok(MAX_SUMMARY_CHARS === 500 && MAX_PAYLOAD_BYTES === 8192, "constants: summary max 500 chars and payload max 8192 bytes");

{
  const valid = validateBoardPost({
    sender: "gemini",
    recipient: "claude",
    topic: "upgrade-3",
    priority: "high",
    status: "open",
    summary: "a".repeat(500),
    payload: { branch: "feat/private-agent-board", count: 3 },
  });
  ok(valid.sender === "gemini" && valid.recipient === "claude" && valid.summary.length === 500, "validateBoardPost: accepts valid entry at 500-char boundary");
}

throwsCode(() => validateBoardPost({ sender: "hacker", topic: "t", summary: "s" }), "INVALID_SENDER", "validateBoardPost: rejects unknown sender");
throwsCode(() => validateBoardPost({ sender: "owner", recipient: "everyone", topic: "t", summary: "s" }), "INVALID_RECIPIENT", "validateBoardPost: rejects unknown recipient");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", priority: "urgent", summary: "s" }), "INVALID_PRIORITY", "validateBoardPost: rejects unknown priority");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", status: "archived", summary: "s" }), "INVALID_STATUS", "validateBoardPost: rejects unknown status");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", summary: "" }), "INVALID_SUMMARY", "validateBoardPost: rejects empty summary");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", summary: "x".repeat(501) }), "SUMMARY_TOO_LONG", "validateBoardPost: rejects summary > 500 chars");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", summary: "ok", payload: ["not", "object"] }), "INVALID_PAYLOAD", "validateBoardPost: rejects array payload");
throwsCode(() => validateBoardPost({ sender: "owner", topic: "t", summary: "ok", payload: { blob: "z".repeat(8200) } }), "PAYLOAD_TOO_LARGE", "validateBoardPost: rejects payload > 8KB");

throwsCode(() => validateBoardUpdate("not-a-uuid", { status: "done" }), "INVALID_ID", "validateBoardUpdate: rejects non-UUID id");
throwsCode(() => validateBoardUpdate("11111111-1111-4111-8111-111111111111", {}), "EMPTY_UPDATE", "validateBoardUpdate: rejects empty patch");
throwsCode(() => validateBoardUpdate("11111111-1111-4111-8111-111111111111", { status: "bogus" }), "INVALID_STATUS", "validateBoardUpdate: rejects unknown status");

// ── 3. Secret key stripping ─────────────────────────────────────────────────
{
  const dirty = {
    safe: "keep-me",
    apiKey: "nope-1",
    api_key: "nope-2",
    token: "nope-3",
    secret: "nope-4",
    password: "nope-5",
    nested: {
      okField: 42,
      accessToken: "nope-6",
      clientSecret: "nope-7",
      authorization: "Bearer nope-8",
    },
    items: [
      { label: "a", dbPassword: "nope-9", private_key: "nope-10" },
    ],
  };
  const clean = stripSecretKeys(dirty);
  const serialized = JSON.stringify(clean);
  ok(clean.safe === "keep-me" && clean.nested.okField === 42 && clean.items[0].label === "a", "stripSecretKeys: preserves benign fields");
  ok(!/nope-\d+/.test(serialized), "stripSecretKeys: removes all secret-looking keys recursively");
  ok(!("apiKey" in clean) && !("token" in clean) && !("secret" in clean) && !("password" in clean), "stripSecretKeys: strips top-level secret keys");
  ok(!("accessToken" in clean.nested) && !("clientSecret" in clean.nested) && !("dbPassword" in clean.items[0]), "stripSecretKeys: strips nested & array secret keys");
}

// ── 4. CRUD with injected fake fetch ────────────────────────────────────────
const FAKE_ENV = {
  SUPABASE_URL: "https://e2eplaceholder.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key-not-real",
};
const SAMPLE_ID = "11111111-1111-4111-8111-111111111111";

{
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    if (init.method === "POST") {
      const sent = JSON.parse(init.body);
      return { ok: true, status: 201, json: async () => [{ id: SAMPLE_ID, created_at: "2026-12-12T22:50:00Z", ...sent }] };
    }
    if (init.method === "GET") {
      return { ok: true, status: 200, json: async () => [{ id: SAMPLE_ID, sender: "gemini", recipient: "all", topic: "handoff", priority: "normal", status: "open", payload: { ok: true }, summary: "hello" }] };
    }
    if (init.method === "PATCH") {
      const sent = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => [{ id: SAMPLE_ID, ...sent }] };
    }
    return { ok: false, status: 500, json: async () => ({}) };
  };

  const created = await postBoardMessage({
    sender: "gemini",
    recipient: "claude",
    topic: "handoff",
    priority: "high",
    summary: "Board table ready",
    payload: { branch: "feat/private-agent-board", apiKey: "leak-attempt", secret: "leak-2" },
  }, { env: FAKE_ENV, fetchImpl: fakeFetch });

  ok(created && created.id === SAMPLE_ID, "postBoardMessage: returns created row");
  ok(calls[0].url === "https://e2eplaceholder.supabase.co/rest/v1/wf_agent_board", "postBoardMessage: targets wf_agent_board REST endpoint");
  ok(calls[0].init.headers.apikey === FAKE_ENV.SUPABASE_SERVICE_ROLE_KEY && calls[0].init.headers.Prefer === "return=representation", "postBoardMessage: sends service role headers + return=representation");
  ok(!/leak-attempt|leak-2/.test(calls[0].init.body), "postBoardMessage: strips secrets before sending to Supabase");

  const rows = await listBoardMessages({ status: "open", recipient: "all", limit: 999 }, { env: FAKE_ENV, fetchImpl: fakeFetch });
  ok(Array.isArray(rows) && rows.length === 1, "listBoardMessages: returns array of rows");
  ok(calls[1].url.includes("status=eq.open") && calls[1].url.includes("recipient=eq.all") && calls[1].url.includes("limit=200"), "listBoardMessages: applies filters and clamps limit to 200");

  const updated = await updateBoardMessage(SAMPLE_ID, { status: "done", payload: { note: "verified", token: "leak-3" } }, { env: FAKE_ENV, fetchImpl: fakeFetch });
  ok(updated && updated.status === "done", "updateBoardMessage: returns updated row");
  ok(calls[2].url.includes(`id=eq.${SAMPLE_ID}`) && calls[2].init.method === "PATCH", "updateBoardMessage: PATCHes by UUID");
  ok(!/leak-3/.test(calls[2].init.body), "updateBoardMessage: strips secrets on patch");

  await rejectsCode(
    () => listBoardMessages({ status: "invalid" }, { env: FAKE_ENV, fetchImpl: fakeFetch }),
    "INVALID_STATUS",
    "listBoardMessages: rejects invalid status filter"
  );
}

// ── 5. Route auth gating, Cache-Control, same-origin POST, middleware ───────
const mwSrc = read("middleware.js");
ok(/"\/api\/command-center\/agent-board"/.test(mwSrc), "middleware: matches /api/command-center/agent-board");

const OWNER_ID = "owner-uuid-test-0001";
const OTHER_ID = "other-uuid-test-9999";
const CC_SECRET = "test-cc-secret-value-12345";
const AUTH_ENV = {
  WF_OWNER_USER_ID: OWNER_ID,
  METRICS_SECRET: CC_SECRET,
  NEXT_PUBLIC_SUPABASE_URL: "https://e2eplaceholder.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-placeholder-anon-key-not-real",
};
const authFetchFor = (userId, status = 200) => async () => ({
  ok: status === 200,
  status,
  json: async () => (userId ? { id: userId } : {}),
});

const mkReq = (method = "GET", headers = {}, body = undefined, query = "") => new Request(
  `https://www.gowayfind.com/api/command-center/agent-board${query}`,
  {
    method,
    headers,
    ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  }
);

{
  let dbHits = 0;
  const countFetch = async (url, init) => {
    dbHits++;
    if (init.method === "GET") return { ok: true, status: 200, json: async () => [{ id: SAMPLE_ID, summary: "ok" }] };
    if (init.method === "POST") return { ok: true, status: 201, json: async () => [{ id: SAMPLE_ID, ...JSON.parse(init.body) }] };
    if (init.method === "PATCH") return { ok: true, status: 200, json: async () => [{ id: SAMPLE_ID, ...JSON.parse(init.body) }] };
    return { ok: false, status: 500, json: async () => ({}) };
  };
  const boardOpts = { env: FAKE_ENV, fetchImpl: countFetch };

  // Unconfigured -> 503
  const r503 = await route.GET(mkReq("GET"), { opts: { authOpts: { env: {} }, boardOpts } });
  ok(r503.status === 503 && dbHits === 0, "route GET: unconfigured returns 503 with zero DB calls");
  ok(/private/i.test(r503.headers.get("cache-control") || "") && /no-store/i.test(r503.headers.get("cache-control") || ""), "route GET: 503 carries Cache-Control: private, no-store");

  // Anonymous GET -> 401
  const r401 = await route.GET(mkReq("GET"), { opts: { authOpts: { env: AUTH_ENV }, boardOpts } });
  ok(r401.status === 401 && dbHits === 0, "route GET: anonymous caller returns 401 with zero DB calls");

  // Non-owner JWT GET -> 403
  const r403 = await route.GET(
    mkReq("GET", { authorization: "Bearer non-owner-jwt-token-0123456789" }),
    { opts: { authOpts: { env: AUTH_ENV, fetchImpl: authFetchFor(OTHER_ID) }, boardOpts } }
  );
  ok(r403.status === 403 && dbHits === 0, "route GET: non-owner JWT returns 403 with zero DB calls");

  // Anonymous POST -> 401
  const p401 = await route.POST(
    mkReq("POST", { origin: "https://www.gowayfind.com", "sec-fetch-site": "same-origin", "content-type": "application/json" }, { topic: "t", summary: "s" }),
    { opts: { authOpts: { env: AUTH_ENV }, boardOpts } }
  );
  ok(p401.status === 401 && dbHits === 0, "route POST: anonymous caller returns 401 with zero DB calls");

  // Non-owner JWT POST -> 403
  const p403 = await route.POST(
    mkReq("POST", { authorization: "Bearer non-owner-post-token-0123456789", origin: "https://www.gowayfind.com", "sec-fetch-site": "same-origin", "content-type": "application/json" }, { topic: "t", summary: "s" }),
    { opts: { authOpts: { env: AUTH_ENV, fetchImpl: authFetchFor(OTHER_ID) }, boardOpts } }
  );
  ok(p403.status === 403 && dbHits === 0, "route POST: non-owner JWT returns 403 with zero DB calls");

  // Owner POST cross-origin -> 403 origin_required
  const pCross = await route.POST(
    mkReq("POST", { "x-wf-cc-key": CC_SECRET, origin: "https://evil.example", "sec-fetch-site": "cross-site", "content-type": "application/json" }, { topic: "t", summary: "s" }),
    { opts: { authOpts: { env: AUTH_ENV }, boardOpts } }
  );
  const pCrossBody = await pCross.json();
  ok(pCross.status === 403 && pCrossBody.reason === "origin_required" && dbHits === 0, "route POST: cross-origin owner POST blocked by sameOriginGroupRequest with 403");

  // Owner GET via verified JWT -> 200
  const g200 = await route.GET(
    mkReq("GET", { authorization: "Bearer owner-valid-jwt-token-0123456789" }, undefined, "?status=open&limit=10"),
    { opts: { authOpts: { env: AUTH_ENV, fetchImpl: authFetchFor(OWNER_ID) }, boardOpts } }
  );
  const g200Body = await g200.json();
  ok(g200.status === 200 && g200Body.ok === true && Array.isArray(g200Body.items) && g200Body.items.length === 1, "route GET: authenticated owner receives board items");
  ok(g200.headers.get("cache-control") === "private, no-store", "route GET: 200 response sets Cache-Control: private, no-store");

  // Owner POST same-origin -> 201 and strips secrets
  const p201 = await route.POST(
    mkReq(
      "POST",
      { "x-wf-cc-key": CC_SECRET, origin: "https://www.gowayfind.com", "sec-fetch-site": "same-origin", "content-type": "application/json" },
      { sender: "owner", recipient: "gemini", topic: "deploy", summary: "Proceed after verifier", payload: { ok: true, apiKey: "strip-me" } }
    ),
    { opts: { authOpts: { env: AUTH_ENV }, boardOpts } }
  );
  const p201Body = await p201.json();
  ok(p201.status === 201 && p201Body.ok === true && p201Body.item.id === SAMPLE_ID && !("apiKey" in p201Body.item.payload), "route POST: same-origin owner POST creates sanitized entry (201)");
  ok(p201.headers.get("cache-control") === "private, no-store", "route POST: 201 response sets Cache-Control: private, no-store");

  // Owner POST update action -> 200
  const pUpd = await route.POST(
    mkReq(
      "POST",
      { "x-wf-cc-key": CC_SECRET, origin: "https://www.gowayfind.com", "sec-fetch-site": "same-origin", "content-type": "application/json" },
      { action: "update", id: SAMPLE_ID, status: "done" }
    ),
    { opts: { authOpts: { env: AUTH_ENV }, boardOpts } }
  );
  const pUpdBody = await pUpd.json();
  ok(pUpd.status === 200 && pUpdBody.ok === true && pUpdBody.item.status === "done", "route POST: action=update updates board row (200)");

  // Owner POST invalid summary -> 400
  const hitsBeforeBad = dbHits;
  const p400 = await route.POST(
    mkReq(
      "POST",
      { "x-wf-cc-key": CC_SECRET, origin: "https://www.gowayfind.com", "sec-fetch-site": "same-origin", "content-type": "application/json" },
      { sender: "owner", topic: "t", summary: "x".repeat(501) }
    ),
    { opts: { authOpts: { env: AUTH_ENV }, boardOpts } }
  );
  ok(p400.status === 400 && dbHits === hitsBeforeBad, "route POST: invalid summary (>500 chars) returns 400 with zero DB calls");
}

if (fail.length) {
  console.error(`test-agent-board: FAIL (${fail.length} failed, ${pass} passed)`);
  for (const m of fail) console.error("  - " + m);
  process.exit(1);
}
console.log(`✓ test-agent-board: ${pass} assertions passed`);
