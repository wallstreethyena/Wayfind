// lib/inventoryAreaCache.js — SERVER-ONLY. Remember wf_inventory area reads ACROSS requests.
// (lib/inventoryReadCache.js is the separate per-request memo; this is the
// cross-request layer its header warns about, made safe by the list version.)
//
// WHY (2026-12-03, Supabase egress over quota): the same area read was sent
// hundreds of times a day ("attractions around Tampa Bay" 775 times on Dec 2),
// 5,000 to 11,000 area reads an hour, each a fresh copy of every row. Owner
// decision: remember each area read for up to six hours, and throw everything
// away the moment a place list could look different.
//
// HOW
//  - Key: the exact URL plus the Range / Prefer headers, so a different page,
//    box or category is a different entry. Only successful 200/206 answers are
//    kept; errors and malformed bodies always go back to the caller untouched.
//  - The body is kept as TEXT and a NEW Response is built for every caller, so
//    callers that mutate parsed rows can never change what the next caller gets.
//  - Freshness: public.wf_inventory_list_version() moves when a place is added,
//    deleted, renamed, moved, re-categorised, closed, excluded, or its photo or
//    write-up changes (migration 20261204000000). Each server instance reads it
//    at most once a minute. A new number empties the cache. Rating and review
//    count refreshes do not move it; those show within six hours.
//  - Fail safe: if the version cannot be read (migration not applied yet,
//    timeout, error), the cache is bypassed and every read goes to Supabase
//    exactly as before. Unknown freshness never serves remembered data.
//  - Memory is capped (64 MB per instance); oldest entries go first.
//  - Off unless running as Vercel production at request time (never in CI,
//    builds, guards or previews). WAYFIND_INVENTORY_READ_CACHE=off is the kill
//    switch; =on forces it on (local proof only).
import { fetchDeadline } from "./fetchDeadline.js";

export const INVENTORY_READ_TTL_MS = 6 * 60 * 60 * 1000;
export const INVENTORY_VERSION_CHECK_MS = 60 * 1000;
export const INVENTORY_READ_MAX_BYTES = 64 * 1024 * 1024;
const VERSION_DEADLINE_MS = 800;

const state = { entries: new Map(), inflight: new Map(), bytes: 0, version: null, versionAt: 0, versionInflight: null };
export const inventoryReadStats = { hits: 0, misses: 0, bypass: 0, flushes: 0 };

export function inventoryReadCacheEnabled(env = process.env) {
  const flag = String(env.WAYFIND_INVENTORY_READ_CACHE || "").toLowerCase();
  if (flag === "off") return false;
  if (flag === "on") return true;
  return env.VERCEL_ENV === "production" && !env.CI;
}

export function resetInventoryReadCache() {
  state.entries.clear(); state.inflight.clear(); state.bytes = 0; state.version = null; state.versionAt = 0; state.versionInflight = null;
  for (const k of Object.keys(inventoryReadStats)) inventoryReadStats[k] = 0;
}

// Returns the current list version, or null when it cannot be known.
async function listVersion(sb, deps) {
  const now = deps.now();
  if (state.version != null && now - state.versionAt < INVENTORY_VERSION_CHECK_MS) return state.version;
  if (!state.versionInflight) {
    state.versionInflight = (async () => {
      try {
        const res = await deps.fetch(`${sb.url}/rest/v1/rpc/wf_inventory_list_version`, {
          method: "POST",
          // The version RPC is granted to service_role only. Some readers use
          // the public key for their area reads, so the version is always read
          // with the server's service key when one is configured (Dec 9: 1,209
          // of 1,223 version reads were refused as 401 with the caller's key).
          headers: { apikey: deps.serviceKey || sb.key, Authorization: `Bearer ${deps.serviceKey || sb.key}`, "content-type": "application/json" },
          body: "{}",
          // A no-store version check runs on every production landing inventory
          // read and opts /restaurants/[city] into dynamic rendering. The
          // in-memory check already refreshes at most once a minute.
          next: { revalidate: 60 },
        }, VERSION_DEADLINE_MS);
        if (!res?.ok) return null;
        const v = await res.json();
        return (typeof v === "number" || (typeof v === "string" && /^\d+$/.test(v))) ? String(v) : null;
      } catch { return null; }
    })().finally(() => { state.versionInflight = null; });
  }
  const v = await state.versionInflight;
  if (v == null) { state.version = null; state.versionAt = 0; return null; }
  if (state.version != null && v !== state.version) {
    state.entries.clear(); state.bytes = 0; inventoryReadStats.flushes++;
  }
  state.version = v; state.versionAt = deps.now();
  return v;
}

function keyOf(url, init) {
  const h = init?.headers || {};
  const get = (n) => h[n] ?? h[n.toLowerCase()] ?? "";
  return `${url}\u0000${get("Range")}\u0000${get("Range-Unit")}\u0000${get("Prefer")}`;
}

function toResponse(e) {
  const headers = { "content-type": "application/json", "x-wayfind-inventory-cache": "hit" };
  if (e.contentRange) headers["content-range"] = e.contentRange;
  return new Response(e.body, { status: e.status, headers });
}

function store(key, entry) {
  const size = entry.body.length * 2 + key.length * 2;
  if (size > INVENTORY_READ_MAX_BYTES / 4) return; // one giant answer may not evict everything else
  const old = state.entries.get(key);
  if (old) { state.bytes -= old.size; state.entries.delete(key); }
  entry.size = size;
  state.entries.set(key, entry); state.bytes += size;
  for (const [k, v] of state.entries) {
    if (state.bytes <= INVENTORY_READ_MAX_BYTES) break;
    state.entries.delete(k); state.bytes -= v.size;
  }
}

/**
 * Drop-in for fetchDeadline(url, init, deadlineMs) on wf_inventory GET reads.
 * `sb` is { url, key } for the version check.
 */
export async function cachedInventoryRead(sb, url, init, deadlineMs, deps = {}) {
  const d = {
    fetch: deps.fetch || fetchDeadline,
    now: deps.now || Date.now,
    enabled: deps.enabled ?? inventoryReadCacheEnabled(),
    serviceKey: deps.serviceKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? null,
  };
  const method = String(init?.method || "GET").toUpperCase();
  if (!d.enabled || method !== "GET" || !sb?.url || !sb?.key || !String(url).includes("/rest/v1/wf_inventory?")) {
    inventoryReadStats.bypass++;
    return d.fetch(url, init, deadlineMs);
  }
  const version = await listVersion(sb, d);
  if (version == null) { inventoryReadStats.bypass++; return d.fetch(url, init, deadlineMs); }
  const key = keyOf(url, init);
  const hit = state.entries.get(key);
  if (hit && hit.version === version && d.now() - hit.at < INVENTORY_READ_TTL_MS) {
    state.entries.delete(key); state.entries.set(key, hit); // most recently used last
    inventoryReadStats.hits++;
    return toResponse(hit);
  }
  // Identical reads that arrive together (a cold instance answering a burst)
  // share ONE Supabase request instead of each missing on its own.
  const flightKey = `${version}\u0000${key}`;
  const shared = state.inflight.get(flightKey);
  if (shared) {
    inventoryReadStats.hits++;
    const e = await shared;
    return e ? toResponse(e) : d.fetch(url, init, deadlineMs);
  }
  inventoryReadStats.misses++;
  let settle;
  state.inflight.set(flightKey, new Promise((r) => { settle = r; }));
  try {
    const res = await d.fetch(url, init, deadlineMs);
    // Waiters on a failed read make their own request, exactly as before.
    if (!res || (res.status !== 200 && res.status !== 206)) { settle(null); return res; }
    const body = await res.text();
    let ok = false;
    try { ok = Array.isArray(JSON.parse(body)); } catch { ok = false; }
    const entry = { body, status: res.status, contentRange: res.headers?.get?.("content-range") || null, version, at: d.now() };
    if (ok) store(key, entry);
    settle(ok ? entry : null);
    return new Response(body, { status: res.status, headers: { "content-type": "application/json", ...(entry.contentRange ? { "content-range": entry.contentRange } : {}) } });
  } catch (e) {
    settle(null);
    throw e;
  } finally {
    state.inflight.delete(flightKey);
  }
}
