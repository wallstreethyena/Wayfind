// lib/santaLane.js — Santa's reserved Claude budget and durable reply cache.
//
// November 2026 used 66,292 of 70,000 Claude requests, and Santa chat alone
// was 20,477 of them. Santa now has its own ledger row (anthropic_santa) so
// blurbs, hooks, and the other shared callers cannot spend it. The shared
// row is lowered by the same amount, so the two rows together still stop at
// ANTHROPIC_MONTHLY_REQUEST_CAP. A cap smaller than the reserve (tests, a
// tiny account) is left whole and Santa stays on the shared row.
//
// Repeat answers are stored in the shared server cache (wf_places_cache),
// which survives a new server. The in-route memory cache remains the first
// look. A shut gate still returns Santa's catalog answer. A full cap, a
// rate limit, an overload, or a network error tries the OpenAI backup
// first (lib/santaOpenAi.js) and returns the catalog answer when that
// backup cannot. A reply Claude wrote that fails validation does not.

import { cget, cset } from "./serverCache.js";

export const SANTA_ANTHROPIC_SKU = "anthropic_santa";
// Just above November's 20,477 Santa messages, inside the 70,000 account cap.
export const SANTA_ANTHROPIC_DEFAULT_CAP = 22000;
export const SANTA_CHAT_CACHE = "santa-chat1";
export const SANTA_FIND_CACHE = "santa-find1";
export const SANTA_REPLY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SANTA_FIND_TTL_MS = 24 * 60 * 60 * 1000;

function parseCap(raw) {
  const s = String(raw || "").trim();
  if (!/^[1-9]\d*$/.test(s)) return null;
  const cap = Number(s);
  return Number.isSafeInteger(cap) ? cap : null;
}

let malformedWarned = false;

/**
 * How this month's Claude cap is split. `shared` is what every non-lane
 * caller passes to wf_spend_take. `santa` is null when Santa cannot have
 * a separate row (no account cap, a cap too small to reserve, or a typo
 * in ANTHROPIC_SANTA_MONTHLY_CAP).
 */
export function santaClaudeSplit(env = process.env) {
  const account = parseCap(env && env.ANTHROPIC_MONTHLY_REQUEST_CAP);
  if (!account) return { account: null, shared: null, santa: null, malformed: false };
  const raw = String((env && env.ANTHROPIC_SANTA_MONTHLY_CAP) ?? "").trim();
  let want = SANTA_ANTHROPIC_DEFAULT_CAP;
  let malformed = false;
  if (raw) {
    const parsed = parseCap(raw);
    if (!parsed) malformed = true;
    else want = parsed;
  }
  if (malformed && !malformedWarned) {
    malformedWarned = true;
    console.error("[santa] ANTHROPIC_SANTA_MONTHLY_CAP is malformed; Santa stays on the shared Claude cap");
  }
  if (malformed || want >= account) return { account, shared: account, santa: null, malformed };
  return { account, shared: account - want, santa: want, malformed: false };
}

/** Lane for paidAnthropicRequest, or undefined to use the shared row. */
export function santaAnthropicLane(env = process.env) {
  const split = santaClaudeSplit(env);
  if (!split.santa) return undefined;
  return { sku: SANTA_ANTHROPIC_SKU, cap: split.santa };
}

export async function readSantaReply(namespace, key, deps = {}) {
  const get = deps.cget || cget;
  try {
    const row = await get(namespace + "|" + key);
    if (row && row.v && typeof row.v === "object" && !Array.isArray(row.v)) return row.v;
  } catch { /* a missed cache still answers */ }
  return null;
}

export async function writeSantaReply(namespace, key, value, ttlMs, deps = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const set = deps.cset || cset;
  try { await set(namespace + "|" + key, value, ttlMs); } catch { /* the visitor already has the answer */ }
}
