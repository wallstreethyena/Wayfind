// Booking agent model lane. OpenAI is the model. Claude is only the fallback
// when OpenAI is off or capped and Claude still has monthly budget.
// A live OpenAI error does not spend Claude. Availability, prices and partner
// terms are never invented here: this module only returns model text or a
// reason. Ranking is not an input and not an output.
//
// BOOKING_AGENT_MODEL_UPGRADE is server-only (never NEXT_PUBLIC). Unset, or
// any value other than the exact string "1", keeps gpt-4o-mini. "1" asks
// gpt-6-luna first. A cap, 429, 5xx, timeout, or a parse or validation
// failure tries gpt-4o-mini once. The caller still sends Claude only after
// that second attempt is capped and Claude has budget.
//
// The browser run (lib/bookingAgent/run.js, the cron, the reserve/agent
// routes) does not call a model. A reserve-chat turn and a concierge table
// turn each make one model call, or two when the upgrade flag is on and the
// first attempt falls back. The lane meter is one wf_spend_take per attempt.

import { paidOpenAiRequest, extractOpenAiText, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";

export const BOOKING_AGENT_SKU = "openai_booking_agent";
export const BOOKING_AGENT_CAP_ENV = "OPENAI_BOOKING_AGENT_MONTHLY_CAP";
export const BOOKING_AGENT_DEFAULT_CAP = 2000;
export const ANTHROPIC_REQUEST_SKU = "anthropic_requests";

/** Server-only. Exact "1" turns the upgrade on. Anything else is today's model. */
export const BOOKING_AGENT_UPGRADE_FLAG = "BOOKING_AGENT_MODEL_UPGRADE";
export const BOOKING_AGENT_CURRENT_MODEL = OPENAI_DEFAULT_MODEL;
export const BOOKING_AGENT_UPGRADE_MODEL = "gpt-6-luna";

// Standard rates, USD per 1M tokens, read 2026-12-07.
// gpt-4o-mini and gpt-6-luna: https://developers.openai.com/api/docs/pricing
// gpt-6-luna capabilities: https://developers.openai.com/api/docs/models/gpt-6-luna
// Luna is cheaper than gpt-4o-mini on both sides, so one ledger request still
// bounds the lane. A model that cost more per call would need more than one
// unit; this path refuses to send that model rather than undercharge.
export const BOOKING_AGENT_MODEL_PRICES = Object.freeze({
  "gpt-4o-mini": Object.freeze({ input: 0.15, output: 0.6 }),
  "gpt-6-luna": Object.freeze({ input: 0.1, output: 0.5 }),
});

// Worst case the code already slices: system 8,000 chars, 12 messages of 500
// chars (the chat and concierge handlers reject a longer thread), 300 output
// tokens. Four characters per token is the same bound lib/aiEngine.js uses.
export const BOOKING_AGENT_SYSTEM_CHARS = 8000;
export const BOOKING_AGENT_MESSAGE_CHARS = 500;
export const BOOKING_AGENT_MAX_MESSAGES = 12;
export const BOOKING_AGENT_MAX_OUTPUT_TOKENS = 300;
const CHARS_PER_TOKEN = 4;

/** True only when the upgrade flag is exactly "1". PURE. */
export function bookingAgentUpgradeEnabled(env = process.env) {
  return String((env && env[BOOKING_AGENT_UPGRADE_FLAG]) || "") === "1";
}

/** The model a new turn will ask for. Flag off is gpt-4o-mini. PURE. */
export function bookingAgentModel(env = process.env) {
  return bookingAgentUpgradeEnabled(env) ? BOOKING_AGENT_UPGRADE_MODEL : BOOKING_AGENT_CURRENT_MODEL;
}

/** Upper bound on tokens one booking turn can send or receive. PURE. */
export function bookingAgentWorstCaseTokens() {
  const inputChars = BOOKING_AGENT_SYSTEM_CHARS + BOOKING_AGENT_MAX_MESSAGES * BOOKING_AGENT_MESSAGE_CHARS;
  return {
    input: Math.ceil(inputChars / CHARS_PER_TOKEN),
    output: BOOKING_AGENT_MAX_OUTPUT_TOKENS,
  };
}

function pricedCallUsd(model, prices) {
  const price = prices && prices[model];
  if (!price || !Number.isFinite(price.input) || !Number.isFinite(price.output)) return null;
  const tokens = bookingAgentWorstCaseTokens();
  return (tokens.input * price.input + tokens.output * price.output) / 1_000_000;
}

/** Worst-case USD for one call at the published list price. Null if unpriced. PURE. */
export function bookingAgentCallUsd(model = BOOKING_AGENT_CURRENT_MODEL) {
  return pricedCallUsd(model, BOOKING_AGENT_MODEL_PRICES);
}

/**
 * Worst-case USD for `calls` requests. The default call count is the lane cap.
 * Null if the model is unpriced or the count is not a positive integer. PURE.
 */
export function bookingAgentMonthlyUsd(model = BOOKING_AGENT_CURRENT_MODEL, calls = BOOKING_AGENT_DEFAULT_CAP) {
  const one = bookingAgentCallUsd(model);
  if (one == null || !Number.isInteger(calls) || calls < 1) return null;
  return one * calls;
}

/**
 * Ledger units for one call. 1 when the model does not cost more than
 * gpt-4o-mini at the same token ceiling. More than 1 when it does, so a
 * request cap keeps today's dollar ceiling. Null when the model has no price
 * (fail closed: do not send it). PURE.
 */
export function bookingAgentChargeUnits(model, prices = BOOKING_AGENT_MODEL_PRICES) {
  const current = pricedCallUsd(BOOKING_AGENT_CURRENT_MODEL, prices);
  const next = pricedCallUsd(model, prices);
  if (current == null || next == null || !(current > 0)) return null;
  return Math.max(1, Math.ceil((next / current) - 1e-9));
}

/** Monthly request cap for this lane. A positive integer override wins; anything else is the default. PURE. */
export function bookingAgentCap(env = process.env) {
  const raw = String((env && env[BOOKING_AGENT_CAP_ENV]) || "").trim();
  if (/^[1-9]\d{0,6}$/.test(raw)) return Number(raw);
  return BOOKING_AGENT_DEFAULT_CAP;
}

/** Account-wide OpenAI cap from the passed env. Null when missing or invalid. PURE. */
export function openAiAccountCap(env = process.env) {
  const raw = String((env && env.OPENAI_MONTHLY_REQUEST_CAP) || "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const cap = Number(raw);
  return Number.isSafeInteger(cap) ? cap : null;
}

/** Claude's shared monthly cap from the passed env. Null when missing or invalid. PURE. */
export function anthropicMonthlyCap(env = process.env) {
  const raw = String((env && env.ANTHROPIC_MONTHLY_REQUEST_CAP) || "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const cap = Number(raw);
  return Number.isSafeInteger(cap) ? cap : null;
}

async function usedCount(deps, sku) {
  const readUsed = deps.readUsed || readLedgerUsed;
  try {
    const used = await readUsed(sku);
    return used == null ? null : Number(used);
  } catch {
    return null;
  }
}

/** True only when the shared Claude ledger is readable and still under its cap. */
export async function claudeHasBudget(deps = {}, env = deps.env || process.env) {
  const cap = anthropicMonthlyCap(env);
  if (!cap) return false;
  const used = await usedCount(deps, ANTHROPIC_REQUEST_SKU);
  if (used == null || !Number.isFinite(used)) return false;
  return used < cap;
}

/**
 * null when OpenAI may be called. Otherwise "off", "capped" or "breaker".
 * Callers that never wired paidOpenAiRequest are not "off": they keep today's Claude path.
 */
async function openaiBlock(deps, env) {
  const key = typeof deps.openaiKey === "function" ? deps.openaiKey() : "";
  if (!key) return "off";
  try {
    if (typeof deps.breakerOpen === "function" && await deps.breakerOpen("openai")) return "breaker";
  } catch {
    return "breaker";
  }
  const accountCap = typeof deps.accountCap === "number" ? deps.accountCap : openAiAccountCap(env);
  if (!accountCap) return "off";
  const accountUsed = await usedCount(deps, OPENAI_SKU);
  if (accountUsed != null && accountUsed >= accountCap) return "capped";
  const laneCap = bookingAgentCap(env);
  const laneUsed = await usedCount(deps, BOOKING_AGENT_SKU);
  if (laneUsed != null && laneUsed >= laneCap) return "capped";
  return null;
}

/**
 * Which model may run. When OpenAI is not wired, the answer is Claude and the
 * existing paidAnthropicRequest gate still enforces its own cap.
 * @returns {Promise<{provider:"openai"|"claude"|"none", reason:string}>}
 */
export async function selectBookingProvider(deps = {}) {
  const env = deps.env || process.env;
  if (typeof deps.paidOpenAiRequest !== "function") {
    return { provider: "claude", reason: "openai_not_wired" };
  }
  const block = await openaiBlock(deps, env);
  if (!block) return { provider: "openai", reason: "openai_ready" };
  if (!(await claudeHasBudget(deps, env))) return { provider: "none", reason: block };
  return { provider: "claude", reason: block };
}

function blockedReason(text) {
  try {
    const body = JSON.parse(text || "");
    if (body && (body.error === "openai_request_blocked" || body.error === "anthropic_request_blocked")) {
      return String(body.reason || "");
    }
  } catch { /* provider text, not our gate */ }
  return "";
}

function bookingMessages(system, messages) {
  return [
    { role: "system", content: String(system || "").slice(0, BOOKING_AGENT_SYSTEM_CHARS) },
    ...(Array.isArray(messages) ? messages : []).map((m) => ({
      role: m && m.role === "assistant" ? "assistant" : "user",
      content: String(m && m.content || "").trim().slice(0, BOOKING_AGENT_MESSAGE_CHARS),
    })),
  ].filter((m) => m.content);
}

// gpt-6-luna chat completions accept function calling only with reasoning
// effort none, and they reject temperature unless effort is none. Effort none
// also keeps the 300 token reply from being spent on hidden reasoning tokens.
// gpt-4o-mini keeps the exact body it has today.
function requestBody(model, rows, maxTokens) {
  const body = {
    temperature: 0,
    response_format: { type: "json_object" },
    messages: rows,
  };
  if (model === BOOKING_AGENT_UPGRADE_MODEL) {
    body.max_completion_tokens = maxTokens;
    body.reasoning_effort = "none";
    return body;
  }
  body.max_tokens = maxTokens;
  return body;
}

function jsonObjectText(text) {
  const raw = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return false;
  try {
    const value = JSON.parse(raw.slice(start, end + 1));
    return Boolean(value && typeof value === "object" && !Array.isArray(value));
  } catch {
    return false;
  }
}

function outputAccepted(text, validateOutput) {
  if (!jsonObjectText(text)) return false;
  if (typeof validateOutput !== "function") return true;
  try { return validateOutput(text) === true; } catch { return false; }
}

function publish(out) {
  return { ok: out.ok, capped: out.capped, text: out.text, formReason: out.formReason };
}

function shouldFallback(out, validateOutput) {
  if (out.capped) return true;
  if (out.reason === "provider_unreachable") return true;
  if (/^invalid_/.test(out.reason || "")) return true;
  if (out.formReason === "unparseable" || out.formReason === "provider_error") return true;
  if (!out.reason && (out.status === 429 || (out.status >= 500 && out.status <= 599))) return true;
  if (out.ok && !outputAccepted(out.text, validateOutput)) return true;
  return false;
}

async function attemptBookingOpenAi({ model, system, messages, maxTokens, deps, env }) {
  const request = deps.paidOpenAiRequest || paidOpenAiRequest;
  const key = typeof deps.openaiKey === "function" ? deps.openaiKey() : "";
  const rows = bookingMessages(system, messages);
  let res;
  try {
    res = await request({
      model,
      apiKey: key,
      body: requestBody(model, rows, maxTokens),
    }, { sku: BOOKING_AGENT_SKU, cap: bookingAgentCap(env), timeoutMs: 15000 });
  } catch {
    return { ok: false, capped: false, text: "", formReason: "provider_error", reason: "", status: 0, kind: null, detail: "" };
  }
  if (!res || !res.ok) {
    let text = "";
    try { text = await res.text(); } catch { text = ""; }
    const reason = blockedReason(text);
    const status = res ? res.status : 0;
    if (/cap_reached|ledger_unavailable/.test(reason)) return { ok: false, capped: true, text: "", formReason: "ai_cap_reached", reason, status, kind: null, detail: text };
    if (reason === "gate_shut") return { ok: false, capped: false, text: "", formReason: "ai_gate_shut", reason, status, kind: null, detail: text };
    if (reason) return { ok: false, capped: false, text: "", formReason: "ai_blocked", reason, status, kind: null, detail: text };
    const kind = typeof deps.classifyProviderFailure === "function" ? deps.classifyProviderFailure(status, text) : null;
    if (kind) return { ok: false, capped: false, text: "", formReason: kind === "billing" ? "ai_billing" : "ai_quota", reason: "", status, kind, detail: text };
    return { ok: false, capped: false, text: "", formReason: "ai_unavailable", reason: "", status, kind: null, detail: text };
  }
  let data = null;
  try { data = await res.json(); } catch {
    return { ok: false, capped: false, text: "", formReason: "unparseable", reason: "", status: res.status, kind: null, detail: "" };
  }
  const text = extractOpenAiText(data);
  if (!text) return { ok: false, capped: false, text: "", formReason: "unparseable", reason: "", status: res.status, kind: null, detail: "" };
  return { ok: true, capped: false, text, formReason: null, reason: "", status: res.status, kind: null, detail: "" };
}

async function settle(out, deps) {
  if (out.kind && typeof deps.tripBreaker === "function") {
    try { await deps.tripBreaker("openai", out.kind, out.detail || ""); } catch { /* fail soft */ }
  }
  return publish(out);
}

/**
 * One OpenAI booking turn on sku openai_booking_agent.
 * Resolves { ok, text, capped, formReason }. Never throws.
 * Flag off sends gpt-4o-mini once. Flag on sends gpt-6-luna, then gpt-4o-mini
 * if that attempt is capped, rate-limited, a server error, a timeout, or
 * unusable JSON. The breaker trips only for the attempt we actually return.
 */
export async function sendBookingOpenAi({ system, messages, maxTokens = BOOKING_AGENT_MAX_OUTPUT_TOKENS, deps = {}, env = deps.env || process.env, validateOutput } = {}) {
  const upgrade = bookingAgentUpgradeEnabled(env) && bookingAgentChargeUnits(BOOKING_AGENT_UPGRADE_MODEL, deps.modelPrices) === 1;
  const primary = upgrade ? BOOKING_AGENT_UPGRADE_MODEL : BOOKING_AGENT_CURRENT_MODEL;
  const first = await attemptBookingOpenAi({ model: primary, system, messages, maxTokens, deps, env });
  if (!upgrade || !shouldFallback(first, validateOutput)) return settle(first, deps);
  const second = await attemptBookingOpenAi({ model: BOOKING_AGENT_CURRENT_MODEL, system, messages, maxTokens, deps, env });
  return settle(second, deps);
}
