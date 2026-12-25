// lib/paidAi.js — the single fail-closed path to Anthropic's Messages API.
//
// Every provider attempt takes one atomic monthly ledger grant on the shared
// `anthropic_requests` row (or on a lane row that already has its own cap).
// A provider error, timeout, or non-2xx response gives that grant back through
// wf_spend_refund. A feature sku is a second ledger row for attribution: it is
// incremented with the same ceiling, so it cannot refuse earlier than the
// shared grant, unless that sku already has a lower cap. Santa's reserved row
// lowers this shared cap by the same amount. Missing configuration never turns
// into an unlimited request. A provider response that asks a caller to retry
// is a new attempt and therefore needs a new grant too.
import { gateMode, utcLedgerMonth } from "./spendGate.js";
import { santaClaudeSplit } from "./santaLane.js";

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const SKU = "anthropic_requests";
// Feature rows are attribution only. The pattern keeps a caller from charging
// some other budget (photos, viator) by passing it as a feature name.
const FEATURE_SKU = /^anthropic_[a-z0-9_]{1,48}$/;
// Bound input cost as well as request count. A one-million-byte prompt behind a
// request counter is still an avoidable spend amplifier.
const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_OUTPUT_TOKENS = 4096;
const REQUEST_TIMEOUT_MS = 20_000;

// Claude Haiku 5.5 (claude-haiku-5-5, released 2026-10-07) changed the request
// contract that every Haiku 4.5 call site was written against:
//   - temperature / top_p / top_k are rejected with HTTP 400;
//   - thinking is ADAPTIVE and ON by default (effort "medium"). Thinking tokens
//     bill as output AND count against max_tokens, so a 40 to 120 token budget
//     (image-score, buzz/why, lunch-images, Boo's lines) can be spent entirely
//     on thinking and come back as HTTP 200 with no text block at all.
// Wayfind's Haiku calls are short, grounded rewrites, so the cheap and fast
// shape is thinking disabled at effort "low" (valid on this model at effort
// high or below). Adapting here, at the single provider chokepoint, means a
// sampling param left in any caller, or an ATLAS_MODEL override, can never
// turn into a 400 or an empty answer. An explicit caller choice for `thinking`
// or `output_config` is respected and never overwritten.
const NO_SAMPLING_DEFAULT_LOW_EFFORT = new Set(["claude-haiku-5-5"]);
// Every Claude 5 generation model rejects non-default temperature / top_p /
// top_k with HTTP 400 too (Sonnet 5, 5.5, 5.6; Opus 5, 5.5, 5.6; Fable). Only
// the Haiku 5.5 set above also gets the thinking-off default: on Sonnet and
// Opus 5.5 / 5.6 thinking can't be turned off, so their thinking and effort
// stay exactly as the caller sent them.
const NO_SAMPLING_MODEL = /^claude-(sonnet|opus|fable|mythos)-5(-\d+)?$/;

/** Exported for scripts/check-haiku-5-5-compat.mjs. Returns a NEW body. */
export function adaptBodyForModel(body) {
  if (!body || typeof body !== "object") return body;
  const model = String(body.model || "").trim();
  const haiku55 = NO_SAMPLING_DEFAULT_LOW_EFFORT.has(model);
  if (!haiku55 && !NO_SAMPLING_MODEL.test(model)) return body;
  const out = { ...body };
  delete out.temperature; delete out.top_p; delete out.top_k;
  if (haiku55 && out.thinking === undefined && out.output_config === undefined) {
    out.thinking = { type: "disabled" };
    out.output_config = { effort: "low" };
  }
  return out;
}

function blocked(reason, status = 503) {
  return new Response(JSON.stringify({ error: "anthropic_request_blocked", reason }), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function monthlyCap() {
  // Santa's reserve is carved out of this cap when the account is large
  // enough to hold it. Small caps stay whole (see lib/santaLane.js).
  return santaClaudeSplit().shared;
}

function ledgerConfig() {
  const raw = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^http:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : (/^https:\/\//i.test(raw) ? raw : "https://" + raw)) : "";
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return url && key ? { url, key } : null;
}

function validRequest(init) {
  if (!init || typeof init !== "object" || String(init.method || "").toUpperCase() !== "POST") return "invalid_method";
  if (typeof init.body !== "string" || !init.body.length || new TextEncoder().encode(init.body).byteLength > MAX_REQUEST_BYTES) return "invalid_body_size";
  let body;
  try { body = JSON.parse(init.body); } catch { return "invalid_json"; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return "invalid_payload";
  if (typeof body.model !== "string" || !body.model.trim() || body.model.length > 160) return "invalid_model";
  if (!Number.isInteger(body.max_tokens) || body.max_tokens < 1 || body.max_tokens > MAX_OUTPUT_TOKENS) return "invalid_max_tokens";
  if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 50) return "invalid_messages";
  if (body.system !== undefined && typeof body.system !== "string" && !Array.isArray(body.system)) return "invalid_system";
  for (const message of body.messages) {
    if (!message || typeof message !== "object" || !["user", "assistant"].includes(message.role)) return "invalid_message_role";
    if (typeof message.content === "string") { if (!message.content.trim()) return "empty_message"; continue; }
    if (!Array.isArray(message.content) || !message.content.length || message.content.length > 100) return "invalid_message_content";
  }
  const headers = new Headers(init.headers || {});
  if (!/^application\/json\b/i.test(headers.get("content-type") || "")) return "invalid_content_type";
  if (!headers.get("x-api-key")?.trim() || !headers.get("anthropic-version")?.trim()) return "missing_provider_credentials";
  return null;
}

function ledgerHeaders(config) {
  return { "Content-Type": "application/json", apikey: config.key, Authorization: "Bearer " + config.key };
}

async function takeGrant(cap, sku = SKU) {
  const config = ledgerConfig();
  if (!config) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7_500);
  try {
    const response = await fetch(config.url + "/rest/v1/rpc/wf_spend_take", {
      method: "POST",
      headers: ledgerHeaders(config),
      body: JSON.stringify({ p_sku: sku, p_cap: cap }),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    return response.ok && (await response.json()) === true;
  } catch { return false; }
  finally { clearTimeout(timeout); }
}

async function refundGrant(sku) {
  const config = ledgerConfig();
  if (!config) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7_500);
  try {
    const response = await fetch(config.url + "/rest/v1/rpc/wf_spend_refund", {
      method: "POST",
      headers: ledgerHeaders(config),
      body: JSON.stringify({ p_sku: sku, p_n: 1 }),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    return response.ok && (await response.json()) === true;
  } catch { return false; }
  finally { clearTimeout(timeout); }
}

function parseFeature(value) {
  return typeof value === "string" && FEATURE_SKU.test(value) ? value : null;
}

function finiteCap(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Read the feature row so an existing lower cap is passed back to
// wf_spend_take unchanged. wf_spend_take writes p_cap onto the row, so a
// brand-new feature row is opened at the enforcement ceiling and cannot
// become a tighter gate. "skip" means attribution could not be read and must
// not block the request.
async function readFeatureCap(sku) {
  const config = ledgerConfig();
  if (!config) return { state: "skip" };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7_500);
  try {
    const month = utcLedgerMonth();
    const response = await fetch(
      config.url + "/rest/v1/wf_spend_ledger?month=eq." + month + "&sku=eq." + encodeURIComponent(sku) + "&select=cap",
      { headers: { apikey: config.key, Authorization: "Bearer " + config.key }, cache: "no-store", redirect: "error", signal: controller.signal },
    );
    if (!response.ok) return { state: "skip" };
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) return { state: "absent" };
    return { state: "row", cap: finiteCap(rows[0] && rows[0].cap) };
  } catch { return { state: "skip" }; }
  finally { clearTimeout(timeout); }
}

// "taken": the feature row incremented. "blocked": an existing lower cap is
// exhausted and the caller must stop. "skip": attribution did not record and
// the shared grant still stands.
async function attributeFeature(feature, enforcementCap) {
  const row = await readFeatureCap(feature);
  if (row.state === "skip") return "skip";
  const existing = row.state === "row" ? row.cap : null;
  const tighter = existing != null && existing < enforcementCap;
  const capArg = existing != null ? existing : enforcementCap;
  const ok = await takeGrant(capArg, feature);
  if (ok) return "taken";
  return tighter ? "blocked" : "skip";
}

async function settleFailure(enforcementSku, feature, featureTaken) {
  await refundGrant(enforcementSku);
  if (featureTaken) await refundGrant(feature);
}

function resolveCharge(lane) {
  if (lane === undefined) return { ok: true, sku: SKU, cap: monthlyCap(), timeoutMs: REQUEST_TIMEOUT_MS, feature: null };
  if (typeof lane === "string") {
    const feature = parseFeature(lane);
    if (!feature) return { ok: false, reason: "invalid_feature" };
    return { ok: true, sku: SKU, cap: monthlyCap(), timeoutMs: REQUEST_TIMEOUT_MS, feature };
  }
  if (!lane || typeof lane !== "object" || Array.isArray(lane)) return { ok: false, reason: "invalid_lane" };
  const featureOnly = lane.sku === undefined && lane.cap === undefined && lane.timeoutMs === undefined && lane.feature !== undefined;
  if (featureOnly) {
    const feature = parseFeature(lane.feature);
    if (!feature) return { ok: false, reason: "invalid_feature" };
    return { ok: true, sku: SKU, cap: monthlyCap(), timeoutMs: REQUEST_TIMEOUT_MS, feature };
  }
  const laneCap = Number(lane.cap);
  if (typeof lane.sku !== "string" || !/^[a-z0-9_]{1,64}$/.test(lane.sku) || !Number.isSafeInteger(laneCap) || laneCap < 1) {
    return { ok: false, reason: "invalid_lane" };
  }
  let timeoutMs = REQUEST_TIMEOUT_MS;
  if (lane.timeoutMs !== undefined) {
    const tm = Number(lane.timeoutMs);
    if (!Number.isInteger(tm) || tm < 1 || tm > 50_000) return { ok: false, reason: "invalid_lane" };
    timeoutMs = tm;
  }
  let feature = null;
  if (lane.feature !== undefined) {
    feature = parseFeature(lane.feature);
    if (!feature) return { ok: false, reason: "invalid_feature" };
    if (feature === lane.sku) feature = null;
  }
  return { ok: true, sku: lane.sku, cap: laneCap, timeoutMs, feature };
}

/**
 * Send one validated Anthropic Messages request after an atomic monthly grant.
 * Always resolves to a Fetch Response so existing call sites keep their normal
 * `.ok`, `.status`, `.json()` and `.text()` handling on failure paths.
 *
 * Optional `lane` ({ sku, cap }) charges a SEPARATE ledger row under its own
 * owner-set cap instead of the shared `anthropic_requests` row (used only by the
 * Atlas paid lane). A malformed lane fails closed; it never falls back to the
 * shared row. Omitted -> today's exact behaviour.
 *
 * A feature sku (`"anthropic_hooks"` or `{ feature: "anthropic_hooks" }`) still
 * takes the shared grant under ANTHROPIC_MONTHLY_REQUEST_CAP, then increments
 * that feature's ledger row for attribution. The feature take uses the shared
 * ceiling unless the row already has a lower cap.
 */
export async function paidAnthropicRequest(init, lane) {
  const invalid = validRequest(init);
  if (invalid) return blocked(invalid, 400);

  // Only the two documented enabled modes may reach the ledger. Unset, shut,
  // and typos all resolve to shut in the shared gate parser.
  if (gateMode() === "shut") return blocked("gate_shut");
  const charge = resolveCharge(lane);
  if (!charge.ok) return blocked(charge.reason);
  const { sku, timeoutMs, feature } = charge;
  const cap = charge.cap;
  if (!cap) return blocked("missing_or_invalid_ANTHROPIC_MONTHLY_REQUEST_CAP");
  if (!(await takeGrant(cap, sku))) return blocked("monthly_request_cap_reached_or_ledger_unavailable");

  let featureTaken = false;
  if (feature && feature !== sku) {
    const noted = await attributeFeature(feature, cap);
    if (noted === "blocked") {
      await refundGrant(sku);
      return blocked("monthly_request_cap_reached_or_ledger_unavailable");
    }
    featureTaken = noted === "taken";
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const inheritedSignal = init.signal;
  const abortInherited = () => controller.abort();
  if (inheritedSignal) {
    if (inheritedSignal.aborted) controller.abort();
    else inheritedSignal.addEventListener("abort", abortInherited, { once: true });
  }
  // validRequest() already proved init.body is a JSON object under the byte cap;
  // the adapted body only ever removes keys or adds two small ones. Any other
  // model's body is sent as the exact original string.
  const parsed = JSON.parse(init.body);
  const adapted = adaptBodyForModel(parsed);
  const body = adapted === parsed ? init.body : JSON.stringify(adapted);
  let response;
  try {
    response = await fetch(MESSAGES_URL, { ...init, body, signal: controller.signal, cache: "no-store", redirect: "error" });
  } catch {
    await settleFailure(sku, feature, featureTaken);
    return blocked("provider_unreachable");
  } finally {
    clearTimeout(timeout);
    inheritedSignal?.removeEventListener?.("abort", abortInherited);
  }
  if (!response.ok) await settleFailure(sku, feature, featureTaken);
  return response;
}
