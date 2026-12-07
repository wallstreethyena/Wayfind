// Server writer for outcome-loop impressions. public.wf_recommendations only.
//
// The PostHog flag outcome_loop is already live at 10%. Until Gabriel applies
// the migration, the table does not exist. A missing table, a missing service
// key, a firewall block, or any Supabase error is a silent no-op: HTTP 204,
// no throw, no retry, and no PostHog capture. After the first missing-table
// answer, this process skips the network for a few minutes so a cold lambda
// does not pay that round trip on every impression.
//
// Callers must not await this on a page's critical path. The browser posts
// with sendBeacon / fetch keepalive and ignores the response.

import { evaluateProductionWrite } from "./productionWriteFirewall.js";
import {
  captureHardeningOn,
  scrubPii,
  idempotencyKey,
  withBoundedRetry,
  isTransientError,
  resetCaptureGuardState,
} from "./captureGuard.js";

export const REC_ID_RX = /^rec_[0-9a-f]{32}$/;
const SURFACE_RX = /^[a-z][a-z0-9_]{1,31}$/;
const TOKEN_RX = /^[A-Za-z0-9_.:/-]{1,160}$/;
const SHORT_RX = /^[a-z0-9_]{2,40}$/;
const DEVICE_RX = /^[A-Za-z0-9_.:-]{1,80}$/;
const DISTINCT_RX = /^[A-Za-z0-9_.:-]{1,200}$/;
const VARIANT_RX = /^[A-Za-z0-9_.:-]{1,40}$/;
const MAX_BATCH = 20;
const MISSING_TTL_MS = 10 * 60 * 1000;
const INSERT_TIMEOUT_MS = 800;

let missingUntil = 0;
let missingLogged = false;
const HITS = new Map();
const SEEN_KEYS = new Set();

export function resetRecommendationLogState() {
  missingUntil = 0;
  missingLogged = false;
  HITS.clear();
  SEEN_KEYS.clear();
  resetCaptureGuardState();
}

export function recommendationsPaused(now = Date.now()) {
  return missingUntil > now;
}

function cleanUrl(raw) {
  const s = String(raw || "").trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  if (!s) return "";
  if (/^http:\/\//i.test(s)) return s.replace(/^http:\/\//i, "https://");
  return /^https:\/\//i.test(s) ? s : "https://" + s;
}

export function recommendationEnv(env = process.env) {
  const url = cleanUrl(env && (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL));
  const key = String(env && env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(url) || key.length < 20) return null;
  return { url, key };
}

function limited(ip, now) {
  if (!ip) return false;
  const t = typeof now === "number" ? now : Date.now();
  const arr = (HITS.get(ip) || []).filter((x) => t - x < 60000);
  if (arr.length >= 30) { HITS.set(ip, arr); return true; }
  arr.push(t);
  HITS.set(ip, arr);
  if (HITS.size > 4000) HITS.clear();
  return false;
}

function clientIp(req) {
  try {
    const xff = req && req.headers && req.headers.get("x-forwarded-for");
    return String(xff || "").split(",")[0].trim().slice(0, 64);
  } catch (e) {
    return "";
  }
}

function nullableToken(value, rx) {
  if (value == null || value === "") return null;
  const s = String(value).trim();
  if (!s || s.indexOf("@") >= 0 || /\d{7,}/.test(s)) return null;
  return rx.test(s) ? s : null;
}

const CONTEXT_KEYS = new Set(["source", "route", "provider", "cached", "intent", "city", "when", "hour_bucket", "session_id"]);

function cleanContext(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const key of CONTEXT_KEYS) {
    if (!(key in raw)) continue;
    const value = raw[key];
    if (key === "cached") {
      if (value === true || value === false) out.cached = value;
      continue;
    }
    if (typeof value === "number" && Number.isFinite(value)) continue;
    const s = String(value == null ? "" : value).trim();
    if (!s || s.length > 40 || s.indexOf("@") >= 0) continue;
    if (key === "provider" && !/^(claude|openai_failover|catalog)$/.test(s)) continue;
    if (key === "when" && !/^(now|tonight|weekend)$/.test(s)) continue;
    if (key === "hour_bucket" && !/^(morning|afternoon|evening|night)$/.test(s)) continue;
    if (key === "city" && !/^[A-Za-z][A-Za-z .'-]{0,39}$/.test(s)) continue;
    if (key !== "city" && !/^[A-Za-z0-9_.:-]{1,40}$/.test(s)) continue;
    out[key] = s;
  }
  return out;
}

export function rowFromEvent(event) {
  if (!event || typeof event !== "object") return null;
  const recId = String(event.rec_id || "");
  const surface = String(event.surface || "");
  const itemType = String(event.item_type || "");
  const itemId = String(event.item_id || "").trim();
  if (!REC_ID_RX.test(recId) || !SURFACE_RX.test(surface)) return null;
  if (!/^[a-z][a-z0-9_]{1,23}$/.test(itemType) || !TOKEN_RX.test(itemId)) return null;
  let rank = null;
  if (event.rank != null && event.rank !== "") {
    const n = Number(event.rank);
    if (!Number.isInteger(n) || n < 1 || n > 50) return null;
    rank = n;
  }
  let partner = event.cta_partner == null || event.cta_partner === "" ? null : String(event.cta_partner).trim().toLowerCase();
  if (partner && !SHORT_RX.test(partner)) partner = null;
  const variant = nullableToken(event.flag_variant, VARIANT_RX);
  return {
    rec_id: recId,
    surface,
    distinct_id: nullableToken(event.distinct_id, DISTINCT_RX),
    device_id: nullableToken(event.device_id, DEVICE_RX),
    item_type: itemType,
    item_id: itemId,
    rank,
    context: cleanContext(event.context),
    cta_partner: partner,
    flag_variant: variant,
  };
}

export function rowsFromBody(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.events)) return { error: "bad_body" };
  if (body.events.length > MAX_BATCH) return { error: "too_many" };
  const rows = [];
  for (const event of body.events) {
    const row = rowFromEvent(event);
    if (row) rows.push(row);
  }
  if (!rows.length) return { error: "no_rows" };
  return { rows };
}

function missingTable(status, text) {
  const s = String(text || "");
  return status === 404 || /PGRST205|42P01|does not exist|schema cache/i.test(s);
}

export async function insertRecommendations(rows, deps = {}) {
  const now = typeof deps.now === "number" ? deps.now : Date.now();
  if (missingUntil > now) return { stored: 0, missing: true };
  const cfg = recommendationEnv(deps.env || process.env);
  if (!cfg) return { stored: 0, skipped: "unconfigured" };
  const target = cfg.url + "/rest/v1/wf_recommendations";
  const fw = evaluateProductionWrite({
    surface: "outcome_loop_impression",
    table: "wf_recommendations",
    method: "POST",
    targetUrl: target,
    payload: { surface: rows[0] && rows[0].surface },
    req: deps.req || null,
    hasExplicitTestDouble: Boolean(deps.fetch),
    env: deps.env || process.env,
  });
  if (!fw.allowed) return { stored: 0, skipped: "firewall" };
  const doFetch = deps.fetch || globalThis.fetch;
  let res;
  try {
    res = await doFetch(target, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        authorization: "Bearer " + cfg.key,
        "content-type": "application/json",
        prefer: "return=minimal",
      },
      body: JSON.stringify(rows),
      cache: "no-store",
      signal: deps.signal || AbortSignal.timeout(INSERT_TIMEOUT_MS),
    });
  } catch (e) {
    return { stored: 0, skipped: "network" };
  }
  if (res && res.ok) return { stored: rows.length };
  // These branches run only for a hardened row that already carries
  // idempotency_key. Flag-off inserts omit that field, so they keep the
  // previous storage classification.
  const hardenedRow = rows.some((row) => row && typeof row.idempotency_key === "string" && row.idempotency_key);
  if (hardenedRow && res && res.status === 409) return { stored: rows.length, duplicate: true };
  if (hardenedRow && res && (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504)) {
    return { stored: 0, skipped: "network", transient: true };
  }
  let text = "";
  try { text = await res.text(); } catch (e) { text = ""; }
  if (missingTable(res && res.status, text)) {
    if (hardenedRow && /idempotency_key/i.test(text)) return { stored: 0, skipped: "storage" };
    missingUntil = now + MISSING_TTL_MS;
    if (!missingLogged) {
      missingLogged = true;
      console.error("[recs] wf_recommendations is not available; impressions are paused");
    }
    return { stored: 0, missing: true };
  }
  return { stored: 0, skipped: "storage" };
}

export function rateLimited(req, now) {
  return limited(clientIp(req) || "anon", now);
}

// Hardened writer. Flag off delegates to insertRecommendations with the same
// arguments, so the stored row is unchanged. Flag on scrubs ids, stamps an
// idempotency key, and retries only a transient storage failure.
export async function logRecommendation(rows, deps = {}) {
  const env = deps.env || process.env;
  if (!captureHardeningOn(env)) return insertRecommendations(rows, deps);
  try {
    const list = Array.isArray(rows) ? rows : [];
    const prepared = [];
    for (const row of list) {
      const clean = scrubPii(row);
      if (!clean || typeof clean.item_id !== "string" || !clean.item_id) continue;
      const key = idempotencyKey({
        rec_id: clean.rec_id,
        item_type: clean.item_type,
        item_id: clean.item_id,
        surface: clean.surface,
      });
      prepared.push({ ...clean, idempotency_key: key });
    }
    if (!prepared.length) return { stored: 0, skipped: "no_rows" };
    const fresh = [];
    for (const row of prepared) {
      if (SEEN_KEYS.has(row.idempotency_key)) continue;
      fresh.push(row);
    }
    if (!fresh.length) return { stored: prepared.length, duplicate: true };
    const result = await withBoundedRetry(
      () => insertRecommendations(fresh, deps),
      {
        isTransient: (value, error) => {
          if (error) return isTransientError(error);
          return !!(value && (value.skipped === "network" || value.transient === true));
        },
        random: deps.random,
        sleep: deps.sleep,
      },
    );
    if (result && result.stored) {
      for (const row of fresh) SEEN_KEYS.add(row.idempotency_key);
      if (SEEN_KEYS.size > 4000) SEEN_KEYS.clear();
    }
    return result || { stored: 0, skipped: "storage" };
  } catch (e) {
    return { stored: 0, skipped: "storage" };
  }
}
