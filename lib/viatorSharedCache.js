// lib/viatorSharedCache.js — one durable, cross-lambda memo for Viator Partner
// API answers, read BEFORE the monthly spend ledger is touched.
//
// WHY (2026-11-09 scraper investigation): every Viator caller already had a
// warm-instance Map, but Vercel runs many short-lived lambdas, so a cold
// instance re-bought the same answer. Two callers (lib/viatorServer.js for the
// culture SSR pages, app/api/viator/curated liveCard) also took a ledger grant
// BEFORE a `next: { revalidate }` fetch, so a Data Cache hit still burned one
// of the 1,000 monthly grants. Crawlers, page-speed robots and headless
// scrapers re-rendering pages made that churn visible: the November cap was
// gone 4 days into the month (2026-11-05 02:31 UTC), October's in 32 hours.
//
// Contract:
//   - A real answer (a product, a card, a verified item list, or an honest
//     "Viator returned nothing that verifies") is stored in wf_places_cache via
//     lib/serverCache.js for `ttlMs`.
//   - A NON-answer (spend denied, gate shut, no key, upstream error, timeout)
//     is NEVER stored: the next reader after the ledger resets must be able to
//     buy a fresh answer. The loader signals that by returning `undefined`.
//   - Shared reads are bounded (SHARED_READ_TIMEOUT_MS) and fail open to the
//     loader, so a slow Supabase can never blank a rail.
import { cget, cset } from "./serverCache.js";

export const SHARED_READ_TIMEOUT_MS = 400;
export const VIATOR_SHARED_PREFIX = "viator-shared|v1|";
export const DAY_MS = 24 * 3600 * 1000;

/**
 * @template T
 * @param {string} key                 caller-scoped key (prefixed here)
 * @param {number|((value: T) => number)} ttlMs  lifetime of a stored answer
 * @param {() => Promise<T|undefined>} loader  returns undefined for a non-answer
 * @param {{ get?: Function, set?: Function, timeoutMs?: number }} [deps] test-only
 * @returns {Promise<{ value: T|undefined, source: "shared"|"loader" }>}
 */
/** Bounded shared read. Returns { answer } on a fresh hit, else null. */
export async function readViatorShared(key, deps = {}) {
  const get = deps.get || cget;
  const timeoutMs = Number.isFinite(deps.timeoutMs) ? deps.timeoutMs : SHARED_READ_TIMEOUT_MS;
  try {
    const hit = await Promise.race([
      get(VIATOR_SHARED_PREFIX + String(key || "")),
      new Promise((r) => setTimeout(() => r(null), timeoutMs)),
    ]);
    if (hit && !hit.stale && hit.v && typeof hit.v === "object" && Object.hasOwn(hit.v, "answer")) {
      return { answer: hit.v.answer };
    }
  } catch { /* fail open */ }
  return null;
}

/** Best-effort shared write of a REAL answer. Never call it for a non-answer. */
export async function writeViatorShared(key, answer, ttlMs, deps = {}) {
  if (answer === undefined) return;
  const set = deps.set || cset;
  try { await set(VIATOR_SHARED_PREFIX + String(key || ""), { answer }, ttlMs); } catch { /* best effort */ }
}

/**
 * @template T
 * @param {string} key                 caller-scoped key (prefixed here)
 * @param {number|((value: T) => number)} ttlMs  lifetime of a stored answer
 * @param {() => Promise<T|undefined>} loader  returns undefined for a non-answer
 * @param {{ get?: Function, set?: Function, timeoutMs?: number }} [deps] test-only
 * @returns {Promise<{ value: T|undefined, source: "shared"|"loader" }>}
 */
export async function viatorShared(key, ttlMs, loader, deps = {}) {
  const hit = await readViatorShared(key, deps);
  if (hit) return { value: hit.answer, source: "shared" };
  const value = await loader();
  if (value !== undefined) await writeViatorShared(key, value, typeof ttlMs === "function" ? ttlMs(value) : ttlMs, deps);
  return { value, source: "loader" };
}
