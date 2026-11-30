// lib/paidGrok.js — the single fail-closed path to xAI's Chat Completions API.
//
// Mirrors lib/paidOpenAi.js so Grok can never spend unmetered:
//   1. WAYFIND_GROK_ENABLED must be the exact string "1". Unset, "true", "0"
//      and anything else block before the ledger and the network.
//   2. Every attempt validates payload shape, model name, output token cap,
//      byte cap, and credentials BEFORE touching the ledger or network.
//   3. Search tools are refused. Board turns are plain text. x_search and
//      web search bill separately (x_search is $5 per 1,000 posts) and are
//      not part of this chat path.
//   4. WAYFIND_GATE=shut (or unset/typo) blocks before ledger or network.
//   5. XAI_MONTHLY_REQUEST_CAP defaults to 200 when unset. A present but
//      invalid value fails closed (it does not fall back to 200).
//   6. Every attempt takes one atomic monthly ledger grant via Supabase
//      wf_spend_take (SKU: xai_requests, or an explicit validated lane).
//   7. Uses redirect:"error", cache:"no-store", and a strict request timeout.
//
// Endpoint and model, verified against docs.x.ai on 2026-11-29:
//   POST https://api.x.ai/v1/chat/completions
//   model grok-4.3 (cheapest published text model: $1.25 / $2.50 per 1M
//   input / output tokens under 200k prompt tokens).
//   https://docs.x.ai/docs/models
//   https://docs.x.ai/developers/models/grok-4.3
import { gateMode } from "./spendGate.js";
import { credential } from "./envPlaceholder.js";

const XAI_API_URL = "https://api.x.ai/v1/chat/completions";
export const GROK_SKU = "xai_requests";
export const GROK_DEFAULT_MODEL = "grok-4.3";
export const XAI_DEFAULT_MONTHLY_CAP = 200;
const MODEL_RX = /^grok-4([.-][a-z0-9]+)*$/;
const VALID_ROLES = new Set(["system", "user", "assistant"]);
const REASONING = new Set(["none", "low", "medium", "high", "xhigh"]);
const ALLOWED_BODY_KEYS = new Set(["messages", "max_tokens", "max_completion_tokens", "response_format", "reasoning_effort", "temperature"]);
const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_OUTPUT_TOKENS = 4096;
const REQUEST_TIMEOUT_MS = 20_000;

function blocked(reason, status = 503) {
  return new Response(JSON.stringify({ error: "grok_request_blocked", reason }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/** Exact "1" turns Grok on. Anything else, including unset, stays off. */
export function grokEnabled(env = process.env) {
  return String(env["WAYFIND_GROK_ENABLED"] || "").trim() === "1";
}

/**
 * Monthly request ceiling. Unset uses 200. A non-empty value that is not a
 * positive integer is invalid (null) and must not spend.
 */
export function grokMonthlyCap(env = process.env) {
  const raw = env["XAI_MONTHLY_REQUEST_CAP"];
  if (raw == null || String(raw).trim() === "") return XAI_DEFAULT_MONTHLY_CAP;
  const s = String(raw).trim();
  if (!/^[1-9]\d*$/.test(s)) return null;
  const cap = Number(s);
  return Number.isSafeInteger(cap) ? cap : null;
}

function ledgerConfig() {
  const raw = String(process.env["SUPABASE_URL"] || process.env["NEXT_PUBLIC_SUPABASE_URL"] || "")
    .trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^http:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : (/^https:\/\//i.test(raw) ? raw : "https://" + raw)) : "";
  const key = String(process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
  return url && key ? { url, key } : null;
}

function validPayload(model, bodyObj, apiKey) {
  if (typeof apiKey !== "string" || !apiKey.trim()) return "missing_provider_credentials";
  if (typeof model !== "string" || !MODEL_RX.test(model.trim()) || model.length > 100) return "invalid_model";
  if (!bodyObj || typeof bodyObj !== "object" || Array.isArray(bodyObj)) return "invalid_payload";
  for (const key of Object.keys(bodyObj)) {
    if (!ALLOWED_BODY_KEYS.has(key) || /search|tool/i.test(key)) return "search_tools_disabled";
  }
  if (!Array.isArray(bodyObj.messages) || !bodyObj.messages.length || bodyObj.messages.length > 20) return "invalid_messages";
  for (const msg of bodyObj.messages) {
    if (!msg || typeof msg !== "object" || !VALID_ROLES.has(msg.role) || typeof msg.content !== "string" || !msg.content.trim()) {
      return "invalid_message_item";
    }
    if ("tool_calls" in msg || "function_call" in msg) return "search_tools_disabled";
  }
  const maxOut = bodyObj.max_completion_tokens ?? bodyObj.max_tokens;
  if (!Number.isInteger(maxOut) || maxOut < 1 || maxOut > MAX_OUTPUT_TOKENS) return "invalid_max_tokens";
  if (bodyObj.reasoning_effort !== undefined && !REASONING.has(bodyObj.reasoning_effort)) return "invalid_reasoning_effort";
  if (bodyObj.response_format !== undefined) {
    const rf = bodyObj.response_format;
    if (!rf || typeof rf !== "object" || Array.isArray(rf) || rf.type !== "json_object" || Object.keys(rf).length !== 1) {
      return "invalid_response_format";
    }
  }
  if (bodyObj.temperature !== undefined) {
    const t = bodyObj.temperature;
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > 2) return "invalid_temperature";
  }
  const serialized = JSON.stringify({ ...bodyObj, model });
  if (new TextEncoder().encode(serialized).byteLength > MAX_REQUEST_BYTES) return "invalid_body_size";
  return null;
}

async function takeGrant(cap, sku = GROK_SKU, inheritedSignal) {
  const config = ledgerConfig();
  if (!config) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7_500);
  try {
    const response = await fetch(config.url + "/rest/v1/rpc/wf_spend_take", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: config.key, Authorization: "Bearer " + config.key },
      body: JSON.stringify({ p_sku: sku, p_cap: cap }),
      cache: "no-store",
      redirect: "error",
      signal: inheritedSignal ? AbortSignal.any([controller.signal, inheritedSignal]) : controller.signal,
    });
    return response.ok && (await response.json()) === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Send one validated xAI chat completions request after an atomic monthly
 * ledger grant. Always resolves to a Fetch Response.
 *
 * @param {{ model?: string, apiKey: string, body: object, signal?: AbortSignal }} req
 * @param {{ sku: string, cap: number, timeoutMs?: number }} [lane]
 */
export async function paidGrokRequest(req, lane) {
  if (!grokEnabled()) return blocked("grok_disabled");
  if (!req || typeof req !== "object") return blocked("invalid_request", 400);
  const model = String(req.model || (req.body && req.body.model) || GROK_DEFAULT_MODEL).trim();
  const apiKey = credential(req.apiKey) || "";
  const invalid = validPayload(model, req.body, apiKey);
  if (invalid) return blocked(invalid, 400);

  if (gateMode() === "shut") return blocked("gate_shut");

  let cap = null;
  let sku = GROK_SKU;
  let timeoutMs = REQUEST_TIMEOUT_MS;
  if (lane !== undefined) {
    const laneCap = Number(lane && lane.cap);
    if (!lane || typeof lane.sku !== "string" || !/^[a-z0-9_]{1,64}$/.test(lane.sku) || !Number.isSafeInteger(laneCap) || laneCap < 1) {
      return blocked("invalid_lane");
    }
    sku = lane.sku;
    cap = laneCap;
    if (lane.timeoutMs !== undefined) {
      const tm = Number(lane.timeoutMs);
      if (!Number.isInteger(tm) || tm < 1 || tm > 50_000) return blocked("invalid_lane");
      timeoutMs = tm;
    }
  } else {
    cap = grokMonthlyCap();
  }

  if (!cap) return blocked("missing_or_invalid_XAI_MONTHLY_REQUEST_CAP");
  if (req.signal?.aborted) return blocked("provider_unreachable");
  if (!(await takeGrant(cap, sku, req.signal))) return blocked("monthly_request_cap_reached_or_ledger_unavailable");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const signal = req.signal ? AbortSignal.any([controller.signal, req.signal]) : controller.signal;

  try {
    return await fetch(XAI_API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ ...req.body, model }),
      signal,
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    return blocked("provider_unreachable");
  } finally {
    clearTimeout(timeout);
  }
}

/** Extract assistant message text from an xAI chat completions payload. */
export function extractGrokText(data) {
  const msg = data && Array.isArray(data.choices) && data.choices[0] && data.choices[0].message;
  return typeof (msg && msg.content) === "string" ? msg.content.trim() : "";
}
