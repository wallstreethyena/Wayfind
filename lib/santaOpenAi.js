// lib/santaOpenAi.js — OpenAI backup for Santa when Claude cannot answer.
//
// Claude stays the primary model (claude-haiku-5-5, through lib/paidAi.js and
// Santa's anthropic_santa lane). This module runs only after that call fails
// for a reason a second model can actually cover:
//   cap        ledger refusal, the shared Claude cap, or Santa's own reserve
//   rate_limit HTTP 429
//   overloaded HTTP 529 or overloaded_error
//   network    timeout or a dropped connection (provider_unreachable)
// A reply Claude did return that fails Santa's validators is not one of
// these. The visitor gets the catalog answer, and OpenAI is not called.
//
// The backup uses the same system prompt, the same catalog (or the same
// finder candidates), and the same max_tokens. The caller runs the same
// parser it uses for Claude (santaReplyProblems, dash rules, card ids).
// If OpenAI is off, capped, or its text fails that parser, the caller
// returns today's catalog answer.
//
// Kill switch: SANTA_OPENAI_FAILOVER. Unset means ON when OPENAI_API_KEY is
// a real key. Set it to off to disable. No other value turns it on, and a
// missing key keeps it off.
//
// Lane: wf_spend_take sku openai_santa_chat. Default ceiling 20,000 a month,
// overridable by OPENAI_SANTA_CHAT_MONTHLY_CAP (a positive integer; anything
// else keeps the default). The grant is never larger than
// OPENAI_MONTHLY_REQUEST_CAP, and a missing or used-up account cap fails
// closed before the grant. The model is OPENAI_DEFAULT_MODEL (gpt-4o-mini).
//
// Not lib/openAiCopy.js: that helper slices the system prompt at 6,000
// characters and applies the editorial copy filter. Santa's prompt is the
// whole catalog contract, and the only validators are Santa's.
//
// Cost (estimate, the rates already used in lib/openAiCopy.js: $0.15 / 1M
// input tokens, $0.60 / 1M output tokens on gpt-4o-mini). A measured
// Christmas chat prompt is about 2,300 input tokens and at most 280 output
// tokens, about $0.0005 a request. 20,000 such requests are about $10. The
// finder prompt is smaller. The backup spends only when Claude did not
// answer, and a cached repeat spends nothing.

import { credential } from "./envPlaceholder.js";
import { openaiKey } from "./openaiKey.js";
import { paidOpenAiRequest, extractOpenAiText, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";
import { breakerOpen, tripBreaker, classifyProviderFailure } from "./providerHealth.js";

export const SANTA_OPENAI_SKU = "openai_santa_chat";
export const SANTA_OPENAI_DEFAULT_CAP = 20000;
export const SANTA_OPENAI_MODEL = OPENAI_DEFAULT_MODEL;
export const SANTA_OPENAI_FAILOVER_REASONS = new Set(["cap", "rate_limit", "overloaded", "network"]);

function parseCap(raw) {
  const s = String(raw ?? "").trim();
  if (!/^[1-9]\d*$/.test(s)) return null;
  const cap = Number(s);
  return Number.isSafeInteger(cap) ? cap : null;
}

/** True when the backup may run. `off` disables it. A missing key disables it. */
export function santaOpenAiFailoverEnabled(env = process.env) {
  const flag = String((env && env.SANTA_OPENAI_FAILOVER) ?? "").trim().toLowerCase();
  if (flag === "off") return false;
  return Boolean(credential(env && env.OPENAI_API_KEY));
}

/**
 * The lane passed to paidOpenAiRequest, or null when the account cap is
 * missing or not a positive integer (fail closed). The cap is the smaller
 * of the account cap and Santa's own ceiling.
 */
export function santaOpenAiLane(env = process.env) {
  const account = parseCap(env && env.OPENAI_MONTHLY_REQUEST_CAP);
  if (!account) return null;
  const raw = String((env && env.OPENAI_SANTA_CHAT_MONTHLY_CAP) ?? "").trim();
  let want = SANTA_OPENAI_DEFAULT_CAP;
  if (raw) {
    const parsed = parseCap(raw);
    if (parsed) want = parsed;
  }
  const cap = Math.min(account, want);
  if (!cap) return null;
  return { sku: SANTA_OPENAI_SKU, cap };
}

/**
 * Why Claude's response should fail over, or null when it should not.
 * `status` and `bodyText` are the paidAnthropicRequest response.
 */
export function santaClaudeFailoverReason(status, bodyText) {
  const statusNum = Number(status) || 0;
  let reason = "";
  let errType = "";
  try {
    const parsed = JSON.parse(String(bodyText || ""));
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.reason === "string") reason = parsed.reason;
      const err = parsed.error;
      if (err && typeof err === "object" && typeof err.type === "string") errType = err.type;
    }
  } catch { /* a non JSON body is classified from the status alone */ }
  const blob = String(bodyText || "");
  if (reason === "monthly_request_cap_reached_or_ledger_unavailable" || reason === "missing_or_invalid_ANTHROPIC_MONTHLY_REQUEST_CAP") return "cap";
  if (statusNum === 429) return "rate_limit";
  if (statusNum === 529 || errType === "overloaded_error" || blob.includes("overloaded_error")) return "overloaded";
  if (reason === "provider_unreachable") return "network";
  return null;
}

/** Provider stamped on a cached Santa answer. Missing means Claude (the rows #2948 writes). */
export function santaCachedAnswer(cached) {
  const provider = cached && cached.provider === "openai_failover" ? "openai_failover" : "claude";
  return { provider, source: provider === "openai_failover" ? "openai_failover" : "claude" };
}

/** One PII-free line. `reason` is a short code, never the visitor's words. */
export function traceSantaAnswer(surface, provider, detail) {
  const row = { santa: "answer", surface: String(surface || "chat"), provider: String(provider || "catalog") };
  if (detail && detail.reason) row.reason = String(detail.reason).slice(0, 48);
  if (detail && detail.cached) row.cached = true;
  try { console.info("[santa] " + JSON.stringify(row)); } catch { /* a log never blocks the answer */ }
}

function anthropicText(data) {
  const blocks = data && Array.isArray(data.content) ? data.content : [];
  return blocks.filter((block) => block && typeof block.text === "string" && (!block.type || block.type === "text")).map((block) => block.text).join("");
}

async function accountCapOpen() {
  const account = parseCap(process.env.OPENAI_MONTHLY_REQUEST_CAP);
  if (!account) return false;
  try {
    const used = await readLedgerUsed(OPENAI_SKU);
    // Unreadable shared row: the lane grant below fails closed on its own.
    if (used == null) return true;
    return Number(used) < account;
  } catch {
    return false;
  }
}

/**
 * Call Claude, then OpenAI only for SANTA_OPENAI_FAILOVER_REASONS.
 * `parse` is the caller's existing validator. A null parse of Claude's text
 * does not call OpenAI. Returns { provider, value }. value is null when the
 * caller should serve its catalog answer.
 */
export async function resolveSantaModel({ callClaude, prompt, parse, surface = "chat" } = {}) {
  if (typeof callClaude !== "function" || typeof parse !== "function" || !prompt || typeof prompt.system !== "string" || typeof prompt.user !== "string") {
    traceSantaAnswer(surface, "catalog", { reason: "bad_call" });
    return { provider: "catalog", value: null };
  }
  let res;
  try {
    res = await callClaude();
  } catch {
    return finishBackup(prompt, parse, surface, "network");
  }
  if (!res || !res.ok) {
    let errText = "";
    try { errText = await res.text(); } catch { errText = ""; }
    const kind = classifyProviderFailure(res ? res.status : 0, errText);
    if (kind) {
      try { await tripBreaker("anthropic", kind, errText); } catch { /* fail soft */ }
    }
    const reason = santaClaudeFailoverReason(res ? res.status : 0, errText);
    if (reason && SANTA_OPENAI_FAILOVER_REASONS.has(reason)) return finishBackup(prompt, parse, surface, reason);
    traceSantaAnswer(surface, "catalog", { reason: "claude_http" });
    return { provider: "catalog", value: null };
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!data) {
    traceSantaAnswer(surface, "catalog", { reason: "claude_body" });
    return { provider: "catalog", value: null };
  }
  let value = null;
  try { value = parse(anthropicText(data)); } catch { value = null; }
  if (!value) {
    traceSantaAnswer(surface, "catalog", { reason: "claude_invalid" });
    return { provider: "catalog", value: null };
  }
  traceSantaAnswer(surface, "claude");
  return { provider: "claude", value };
}

async function askSantaOpenAi(prompt) {
  if (!santaOpenAiFailoverEnabled()) return { ok: false, reason: "off" };
  const key = openaiKey();
  if (!key) return { ok: false, reason: "off" };
  try {
    if (await breakerOpen("openai")) return { ok: false, reason: "breaker" };
  } catch {
    return { ok: false, reason: "breaker" };
  }
  const lane = santaOpenAiLane();
  if (!lane) return { ok: false, reason: "account_cap" };
  if (!(await accountCapOpen())) return { ok: false, reason: "account_cap" };
  let response;
  try {
    response = await paidOpenAiRequest({
      model: SANTA_OPENAI_MODEL,
      apiKey: key,
      body: {
        max_tokens: prompt.maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
      },
    }, { sku: lane.sku, cap: lane.cap });
  } catch {
    return { ok: false, reason: "network" };
  }
  if (!response || !response.ok) {
    let detail = "";
    try { detail = await response.text(); } catch { detail = ""; }
    if (!detail.includes("openai_request_blocked")) {
      const kind = classifyProviderFailure(response ? response.status : 0, detail);
      if (kind) {
        try { await tripBreaker("openai", kind, "santa " + (response ? response.status : 0)); } catch { /* fail soft */ }
      }
    }
    let blockedReason = "";
    try { blockedReason = String(JSON.parse(detail).reason || ""); } catch { blockedReason = ""; }
    if (blockedReason === "monthly_request_cap_reached_or_ledger_unavailable") return { ok: false, reason: "capped" };
    if (blockedReason === "missing_or_invalid_OPENAI_MONTHLY_REQUEST_CAP") return { ok: false, reason: "account_cap" };
    return { ok: false, reason: "failed" };
  }
  let payload;
  try { payload = await response.json(); } catch { return { ok: false, reason: "bad_body" }; }
  const text = extractOpenAiText(payload);
  return text ? { ok: true, text } : { ok: false, reason: "empty" };
}

async function finishBackup(prompt, parse, surface, claudeReason) {
  const backup = await askSantaOpenAi(prompt);
  if (!backup.ok) {
    traceSantaAnswer(surface, "catalog", { reason: claudeReason + ":" + backup.reason });
    return { provider: "catalog", value: null };
  }
  let value = null;
  try { value = parse(backup.text); } catch { value = null; }
  if (!value) {
    traceSantaAnswer(surface, "catalog", { reason: "openai_invalid" });
    return { provider: "catalog", value: null };
  }
  traceSantaAnswer(surface, "openai_failover", { reason: claudeReason });
  return { provider: "openai_failover", value };
}
