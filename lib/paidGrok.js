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
export const GROK_CENTS_SKU = "xai_usd_cents";
export const GROK_DEFAULT_MODEL = "grok-4.3";
export const XAI_DEFAULT_MONTHLY_CAP = 200;
export const XAI_DEFAULT_SPEND_CAP_USD = 20;
export const XAI_SPEND_CAP_MAX_USD = 20;
export const GROK_BOARD_RESERVE_CENTS = 2;
export const GROK_SEARCH_RESERVE_CENTS = 25;
export const GROK_SEARCH_MAX_TOOL_CALLS = 1;
// x_search is about $5 per 1,000 posts. One Florida search may ask for and
// keep this many. A larger billed batch is trimmed to this many and kept.
export const GROK_SEARCH_MAX_POSTS = 30;
// One extra try after a provider 5xx or a timeout, inside the same run.
export const GROK_SEARCH_RETRY_MS = 3_000;
const TICKS_PER_USD = 10_000_000_000;
const XAI_RESPONSES_URL = "https://api.x.ai/v1/responses";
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

/**
 * Monthly dollar ceiling in cents. Unset uses $20. A value above $20, zero,
 * or not a dollar amount fails closed. This is the hard Grok budget for the
 * board and the Florida rail together.
 */
export function grokSpendCapCents(env = process.env) {
  const raw = env["XAI_MONTHLY_SPEND_CAP_USD"];
  let usd = XAI_DEFAULT_SPEND_CAP_USD;
  if (raw != null && String(raw).trim() !== "") {
    const s = String(raw).trim();
    if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(s)) return null;
    usd = Number(s);
  }
  if (!Number.isFinite(usd) || usd <= 0 || usd > XAI_SPEND_CAP_MAX_USD) return null;
  const cents = Math.round(usd * 100);
  return Number.isSafeInteger(cents) && cents >= 1 ? cents : null;
}

/** Cents billed on one xAI response. `cost_in_usd_ticks` is 1 USD = 10^10 ticks. */
export function centsFromUsage(usage) {
  const ticks = usage && usage.cost_in_usd_ticks;
  if (typeof ticks !== "number" || !Number.isFinite(ticks) || ticks < 0) return null;
  return Math.max(1, Math.ceil((ticks / TICKS_PER_USD) * 100));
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

async function ledgerPost(path, body, inheritedSignal) {
  const config = ledgerConfig();
  if (!config) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7_500);
  try {
    const response = await fetch(config.url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: config.key, Authorization: "Bearer " + config.key },
      body: JSON.stringify(body),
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

async function takeGrant(cap, sku = GROK_SKU, inheritedSignal) {
  return ledgerPost("/rest/v1/rpc/wf_spend_take", { p_sku: sku, p_cap: cap }, inheritedSignal);
}

async function takeCents(cents, capCents, inheritedSignal) {
  return ledgerPost("/rest/v1/rpc/wf_spend_take_n", { p_sku: GROK_CENTS_SKU, p_cap: capCents, p_n: cents }, inheritedSignal);
}

async function refundSku(sku, n, inheritedSignal) {
  let left = n;
  while (left > 0) {
    const chunk = Math.min(10, left);
    const ok = await ledgerPost("/rest/v1/rpc/wf_spend_refund", { p_sku: sku, p_n: chunk }, inheritedSignal);
    if (!ok) return false;
    left -= chunk;
  }
  return true;
}

async function reconcileCents(response, reserved, capCents, signal) {
  let actual = null;
  try {
    const data = await response.clone().json();
    actual = centsFromUsage(data && data.usage);
  } catch { actual = null; }
  if (actual == null) return;
  if (actual > reserved) await takeCents(actual - reserved, capCents, signal);
  else if (actual < reserved) await refundSku(GROK_CENTS_SKU, reserved - actual, signal);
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
  const capCents = grokSpendCapCents();
  if (!capCents) return blocked("missing_or_invalid_XAI_MONTHLY_SPEND_CAP_USD");
  const reserve = GROK_BOARD_RESERVE_CENTS;
  if (req.signal?.aborted) return blocked("provider_unreachable");
  if (!(await takeGrant(cap, sku, req.signal))) return blocked("monthly_request_cap_reached_or_ledger_unavailable");
  if (!(await takeCents(reserve, capCents, req.signal))) {
    await refundSku(sku, 1, req.signal);
    return blocked("monthly_spend_cap_reached_or_ledger_unavailable");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const signal = req.signal ? AbortSignal.any([controller.signal, req.signal]) : controller.signal;

  try {
    const response = await fetch(XAI_API_URL, {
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
    if (!response.ok) {
      await refundSku(sku, 1);
      await refundSku(GROK_CENTS_SKU, reserve);
      return response;
    }
    await reconcileCents(response, reserve, capCents, req.signal);
    return response;
  } catch {
    await refundSku(sku, 1);
    await refundSku(GROK_CENTS_SKU, reserve);
    return blocked("provider_unreachable");
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * One Florida lookup. X search only, one tool call, no web search,
 * no image or video understanding. The prompt asks for at most
 * GROK_SEARCH_MAX_POSTS. The x_search tool has no max-results field.
 * search_parameters.max_search_results belongs to the older search mode,
 * which can also search the web, so this body does not send it.
 * The dollar ledger is reserved before the call.
 */
export function grokSearchBody(prompt, today) {
  return {
    model: GROK_DEFAULT_MODEL,
    max_output_tokens: 1200,
    max_tool_calls: GROK_SEARCH_MAX_TOOL_CALLS,
    reasoning: { effort: "none" },
    tools: [{
      type: "x_search",
      enable_image_understanding: false,
      enable_video_understanding: false,
      from_date: prompt.fromDate,
      to_date: today,
    }],
    input: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
  };
}

/**
 * Keep the first `max` post URLs in Grok's listed order (matches, then
 * unseen, then alerts). There is no separate relevance score on these rows.
 * Rows stay; only post URLs past the cap are dropped. A paid batch is never
 * discarded just because it is larger than the cap.
 */
export function keepWithinPostCap(report, max = GROK_SEARCH_MAX_POSTS) {
  const cap = Number.isInteger(max) && max >= 1 ? max : GROK_SEARCH_MAX_POSTS;
  const src = report && typeof report === "object" && !Array.isArray(report) ? report : {};
  let left = cap;
  let kept = 0;
  const trimRows = (rows) => rows.map((row) => {
    if (!row || typeof row !== "object" || !Array.isArray(row.posts)) return row;
    const posts = [];
    for (const url of row.posts) {
      if (left <= 0) break;
      if (typeof url !== "string" || !url) continue;
      posts.push(url);
      left -= 1;
      kept += 1;
    }
    return { ...row, posts };
  });
  const next = { ...src };
  for (const key of ["matches", "unseen", "alerts"]) {
    if (Array.isArray(src[key])) next[key] = trimRows(src[key]);
  }
  return { report: next, kept };
}

function retryDelayMs(req) {
  const asked = req && req.retryDelayMs;
  if (Number.isInteger(asked) && asked >= 0 && asked <= 10_000) return asked;
  return GROK_SEARCH_RETRY_MS;
}

function waitMs(ms, signal) {
  if (!ms || ms < 1) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(finish, ms);
    function finish() {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", finish);
      resolve();
    }
    if (signal) {
      if (signal.aborted) return finish();
      signal.addEventListener("abort", finish, { once: true });
    }
  });
}

/** Provider 5xx and our timeout wrapper may be tried once more. Our own blocks may not. */
async function xaiSearchShouldRetry(response) {
  if (!response || response.ok) return false;
  const status = Number(response.status);
  if (status < 500 || status > 599) return false;
  let body = null;
  try { body = await response.clone().json(); } catch { body = null; }
  if (body && body.error === "grok_request_blocked" && body.reason !== "provider_unreachable") return false;
  return true;
}

async function paidGrokXSearchAttempt(req) {
  if (!grokEnabled()) return blocked("grok_disabled");
  if (!req || typeof req !== "object") return blocked("invalid_request", 400);
  const apiKey = credential(req.apiKey) || "";
  const body = req.body;
  if (!apiKey) return blocked("missing_provider_credentials", 400);
  if (!body || body.model !== GROK_DEFAULT_MODEL || body.max_tool_calls !== GROK_SEARCH_MAX_TOOL_CALLS) return blocked("invalid_payload", 400);
  if (!Array.isArray(body.tools) || body.tools.length !== 1 || body.tools[0].type !== "x_search") return blocked("search_tools_disabled", 400);
  if (body.tools[0].enable_image_understanding !== false || body.tools[0].enable_video_understanding !== false) return blocked("search_tools_disabled", 400);
  if (JSON.stringify(body).includes("web_search")) return blocked("search_tools_disabled", 400);
  if (gateMode() === "shut") return blocked("gate_shut");
  const cap = grokMonthlyCap();
  const capCents = grokSpendCapCents();
  if (!cap) return blocked("missing_or_invalid_XAI_MONTHLY_REQUEST_CAP");
  if (!capCents) return blocked("missing_or_invalid_XAI_MONTHLY_SPEND_CAP_USD");
  if (!(await takeGrant(cap, GROK_SKU, req.signal))) return blocked("monthly_request_cap_reached_or_ledger_unavailable");
  if (!(await takeCents(GROK_SEARCH_RESERVE_CENTS, capCents, req.signal))) {
    await refundSku(GROK_SKU, 1, req.signal);
    return blocked("monthly_spend_cap_reached_or_ledger_unavailable");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const signal = req.signal ? AbortSignal.any([controller.signal, req.signal]) : controller.signal;
  try {
    const response = await fetch(XAI_RESPONSES_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      await refundSku(GROK_SKU, 1);
      await refundSku(GROK_CENTS_SKU, GROK_SEARCH_RESERVE_CENTS);
      return response;
    }
    await reconcileCents(response, GROK_SEARCH_RESERVE_CENTS, capCents, req.signal);
    return response;
  } catch {
    await refundSku(GROK_SKU, 1);
    await refundSku(GROK_CENTS_SKU, GROK_SEARCH_RESERVE_CENTS);
    return blocked("provider_unreachable");
  } finally {
    clearTimeout(timeout);
  }
}

export async function paidGrokXSearch(req) {
  const first = await paidGrokXSearchAttempt(req);
  if (req?.signal?.aborted) return first;
  if (!(await xaiSearchShouldRetry(first))) return first;
  await waitMs(retryDelayMs(req), req?.signal);
  if (req?.signal?.aborted) return first;
  return paidGrokXSearchAttempt(req);
}

/** Text from a Responses API payload. */
export function extractGrokResponseText(data) {
  if (!data || typeof data !== "object") return "";
  if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  const out = Array.isArray(data.output) ? data.output : [];
  const bits = [];
  for (const item of out) {
    if (!item || item.type === "reasoning") continue;
    if (typeof item.text === "string") bits.push(item.text);
    const content = Array.isArray(item.content) ? item.content : [];
    for (const part of content) {
      if (part && typeof part.text === "string") bits.push(part.text);
    }
  }
  return bits.join("").trim();
}

/** Extract assistant message text from an xAI chat completions payload. */
export function extractGrokText(data) {
  const msg = data && Array.isArray(data.choices) && data.choices[0] && data.choices[0].message;
  return typeof (msg && msg.content) === "string" ? msg.content.trim() : "";
}
