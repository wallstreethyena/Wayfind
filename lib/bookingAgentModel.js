// Booking agent model lane. OpenAI is the model. Claude is only the fallback
// when OpenAI is off or capped and Claude still has monthly budget.
// A live OpenAI error does not spend Claude. Availability, prices and partner
// terms are never invented here: this module only returns model text or a
// reason. Ranking is not an input and not an output.

import { paidOpenAiRequest, extractOpenAiText, OPENAI_SKU, OPENAI_DEFAULT_MODEL } from "./paidOpenAi.js";
import { readLedgerUsed } from "./spendGate.js";

export const BOOKING_AGENT_SKU = "openai_booking_agent";
export const BOOKING_AGENT_CAP_ENV = "OPENAI_BOOKING_AGENT_MONTHLY_CAP";
export const BOOKING_AGENT_DEFAULT_CAP = 2000;
export const ANTHROPIC_REQUEST_SKU = "anthropic_requests";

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

/**
 * One OpenAI booking turn on sku openai_booking_agent.
 * Resolves { ok, text, capped, formReason }. Never throws.
 */
export async function sendBookingOpenAi({ system, messages, maxTokens = 300, deps = {}, env = deps.env || process.env } = {}) {
  const request = deps.paidOpenAiRequest || paidOpenAiRequest;
  const key = typeof deps.openaiKey === "function" ? deps.openaiKey() : "";
  const rows = [
    { role: "system", content: String(system || "").slice(0, 8000) },
    ...(Array.isArray(messages) ? messages : []).map((m) => ({
      role: m && m.role === "assistant" ? "assistant" : "user",
      content: String(m && m.content || "").trim().slice(0, 500),
    })),
  ].filter((m) => m.content);
  let res;
  try {
    res = await request({
      model: OPENAI_DEFAULT_MODEL,
      apiKey: key,
      body: {
        max_tokens: maxTokens,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: rows,
      },
    }, { sku: BOOKING_AGENT_SKU, cap: bookingAgentCap(env), timeoutMs: 15000 });
  } catch {
    return { ok: false, capped: false, text: "", formReason: "provider_error" };
  }
  if (!res || !res.ok) {
    let text = "";
    try { text = await res.text(); } catch { text = ""; }
    const reason = blockedReason(text);
    if (/cap_reached|ledger_unavailable/.test(reason)) return { ok: false, capped: true, text: "", formReason: "ai_cap_reached", reason };
    if (reason === "gate_shut") return { ok: false, capped: false, text: "", formReason: "ai_gate_shut", reason };
    if (reason) return { ok: false, capped: false, text: "", formReason: "ai_blocked", reason };
    const kind = typeof deps.classifyProviderFailure === "function" ? deps.classifyProviderFailure(res ? res.status : 0, text) : null;
    if (kind && typeof deps.tripBreaker === "function") {
      try { await deps.tripBreaker("openai", kind, text); } catch { /* fail soft */ }
      return { ok: false, capped: false, text: "", formReason: kind === "billing" ? "ai_billing" : "ai_quota" };
    }
    return { ok: false, capped: false, text: "", formReason: "ai_unavailable" };
  }
  let data = null;
  try { data = await res.json(); } catch { return { ok: false, capped: false, text: "", formReason: "unparseable" }; }
  const text = extractOpenAiText(data);
  if (!text) return { ok: false, capped: false, text: "", formReason: "unparseable" };
  return { ok: true, capped: false, text, formReason: null };
}
