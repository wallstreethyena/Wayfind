// lib/serverCache.js — ONE shared server-side cache (v5.90 cache hardening).
//
// Every user's search feeds ONE Supabase-backed pool that all users benefit from,
// so the site stays live when Google Places 429s, Foursquare limits, or SerpApi
// hits its cap. Used by /api/places/search, /api/fsq/search, and /api/events —
// the identical pattern, one table (wf_places_cache), warm-lambda memory in front.
//
// Row: { k, v, exp, wrote_at }. `exp` = freshness deadline; `wrote_at` = when it
// was written, so the stale-serve fallback can enforce an AGE cap (Google's ToS
// forbids caching place content > 30 days). Writes are service-role only (RLS).
//
// Policy (accuracy first, staleness only as degradation):
//   - Prefer a FRESH row (exp in the future) or a live fetch, always.
//   - Serve a STALE (expired) row ONLY on an upstream error/limit, and ONLY if it
//     is within the caller's staleMs age cap. Callers flag it stale:true and
//     should de-emphasize volatile fields (hours/price) rather than assert them.

import { logEnvAuditOnce } from "./envAudit.js";
import { evaluateProductionWrite } from "./productionWriteFirewall.js";

const MEM = globalThis.__wfServerCacheMem || (globalThis.__wfServerCacheMem = new Map());
export const DAY = 86400000;

// v6.35 — REFRESH-AHEAD (keep every card hot, never let a user hit day 31).
// A fresh entry becomes "due for refresh" well BEFORE its 30-day expiry, at a
// per-key JITTERED age in [20d, 27d). Serving surfaces `due` so the read path
// can trigger a background re-fetch that resets the clock — so entries in
// practice never reach 30 days, and because the trigger age is spread per key
// there is no synchronized day-30 expiry stampede (no quota spike). Pure +
// deterministic (hash of the key), so it is unit-tested and needs no clock.
export const REFRESH_MIN_MS = 20 * DAY;
export const REFRESH_MAX_MS = 27 * DAY; // safely under the 30-day ToS/fresh cap
export function refreshAgeFor(k) {
  // FNV-1a over the key → a stable bucket in [MIN, MAX). Same key → same age.
  let h = 2166136261;
  const s = String(k);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  const span = REFRESH_MAX_MS - REFRESH_MIN_MS;
  return REFRESH_MIN_MS + (Math.abs(h | 0) % span);
}
// Due for a background refresh: only a FRESH entry (exp still in the future)
// that has aged past its jittered threshold. Expired/stale entries are NOT
// "due" — they take the normal live-fetch/inventory path, not a hot-swap.
export function refreshDue(k, wrote, exp, now = Date.now()) {
  if (wrote == null || !(exp > now)) return false;
  return (now - wrote) >= refreshAgeFor(k);
}

export function sbEnv() {
  // Normalize http:// -> https:// (a 301 turns a POST write into a silent GET).
  const raw = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^http:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : (/^https:\/\//i.test(raw) ? raw : "https://" + raw)) : "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}
export function cacheConfigured() { return !!sbEnv(); }

let _lastWrite = null;
export function lastWrite() { return _lastWrite; }
export function memSize() { return MEM.size; }

// Read. opts.staleMs: when set, a row PAST its fresh exp is still returned if it
// was written within staleMs (the age cap). Returns { v, stale } or null.
export async function cget(k, opts = {}) {
  logEnvAuditOnce(); // request-time env audit (once/process); broad server coverage alongside aiKey()
  const now = Date.now();
  const staleMs = opts.staleMs || 0;
  const check = (exp, wrote) => {
    if (exp > now) return { ok: true, stale: false };
    if (staleMs && wrote != null && (now - wrote) <= staleMs) return { ok: true, stale: true };
    return { ok: false };
  };
  const m = MEM.get(k);
  // wroteKnown: the write time is RECORDED (cset, or a row with wrote_at), not
  // the legacy exp-10d approximation. A caller that dates content by it
  // (lib/placeDetails.getPlaceDetailsDated) must only trust a recorded one.
  if (m) { const c = check(m.exp, m.wrote); if (c.ok) return { v: m.v, stale: c.stale, ageMs: m.wrote != null ? now - m.wrote : null, wroteKnown: m.wroteKnown === true, due: refreshDue(k, m.wrote, m.exp, now) }; }
  const s = sbEnv();
  if (!s) return null;
  try {
    // select=* (NOT an explicit wrote_at) so this READ keeps working before the
    // cache-hardening migration adds the column — otherwise PostgREST 400s on the
    // unknown column, cget returns null, and existing cached lists go unreadable
    // on a cold lambda during a 429 storm (the exact blankout this exists to stop).
    const r = await fetch(`${s.url}/rest/v1/wf_places_cache?k=eq.${encodeURIComponent(k)}&select=*`, {
      headers: { apikey: s.key, Authorization: `Bearer ${s.key}` }, cache: "no-store",
    });
    if (!r.ok) return null;
    const row = (await r.json())[0];
    if (!row) return null;
    const exp = new Date(row.exp).getTime();
    // Legacy rows predate wrote_at: approximate the write time from exp so the
    // age cap still applies conservatively (assume a 10-day fresh TTL).
    const wrote = row.wrote_at ? new Date(row.wrote_at).getTime() : (exp - 10 * DAY);
    const c = check(exp, wrote);
    if (!c.ok) return null;
    MEM.set(k, { v: row.v, exp, wrote, wroteKnown: !!row.wrote_at });
    return { v: row.v, stale: c.stale, ageMs: wrote != null ? now - wrote : null, wroteKnown: !!row.wrote_at, due: refreshDue(k, wrote, exp, now) };
  } catch { return null; }
}

// Write with a fresh TTL (ms). Records wrote_at=now so the stale age cap works.
export async function cset(k, v, ttlMs, { signal } = {}) {
  const now = Date.now();
  const exp = now + (ttlMs || 10 * DAY);
  MEM.set(k, { v, exp, wrote: now, wroteKnown: true });
  const s = sbEnv();
  if (!s) { _lastWrite = { at: now, ok: false, why: "no supabase env" }; return; }
  const url = `${s.url}/rest/v1/wf_places_cache`;
  if (globalThis.fetch && globalThis.fetch.__wfFirewallWrapped === true) {
    const fw = evaluateProductionWrite({
      surface: "server_cache_cset",
      table: "wf_places_cache",
      method: "POST",
      targetUrl: url,
    });
    if (!fw.allowed) {
      _lastWrite = { at: now, ok: false, why: `firewall:${fw.reason}` };
      return;
    }
  }
  const headers = { apikey: s.key, Authorization: `Bearer ${s.key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" };
  try {
    let r = await fetch(url, { method: "POST", headers, signal, body: JSON.stringify({ k, v, exp: new Date(exp).toISOString(), wrote_at: new Date(now).toISOString() }) });
    if (!r.ok) {
      // Pre-migration the table has no wrote_at column, so the write 400s. Retry
      // WITHOUT wrote_at so the SHARED write still lands (reads then approximate
      // wrote_at from exp). Once the migration runs, the first write succeeds.
      r = await fetch(url, { method: "POST", headers, signal, body: JSON.stringify({ k, v, exp: new Date(exp).toISOString() }) });
    }
    const txt = await r.text();
    _lastWrite = { at: now, ok: r.ok, status: r.status, detail: r.ok ? undefined : txt.slice(0, 300) };
  } catch (e) { _lastWrite = { at: now, ok: false, why: String((e && e.message) || e).slice(0, 300) }; }
}

// Evict one row (2026-09-15). The photo lane proved a cached Google photo URI
// dead (403 from the host itself); a row that is known-wrong must not be
// served to the next reader for the rest of its 30-day clock. Removes the
// in-memory copy first so this lambda stops serving it immediately, then the
// shared row. Best-effort like cset: a failed delete is reported through
// lastWrite(), never thrown into a request path.
export async function cdel(k) {
  const now = Date.now();
  MEM.delete(k);
  const s = sbEnv();
  if (!s) { _lastWrite = { at: now, ok: false, why: "no supabase env" }; return false; }
  const delUrl = `${s.url}/rest/v1/wf_places_cache?k=eq.${encodeURIComponent(k)}`;
  if (globalThis.fetch && globalThis.fetch.__wfFirewallWrapped === true) {
    const fw = evaluateProductionWrite({
      surface: "server_cache_cdel",
      table: "wf_places_cache",
      method: "DELETE",
      targetUrl: delUrl,
    });
    if (!fw.allowed) {
      _lastWrite = { at: now, ok: false, why: `firewall:${fw.reason}`, op: "delete" };
      return false;
    }
  }
  try {
    const r = await fetch(delUrl, {
      method: "DELETE",
      headers: { apikey: s.key, Authorization: `Bearer ${s.key}` },
    });
    _lastWrite = { at: now, ok: r.ok, status: r.status, op: "delete" };
    return r.ok;
  } catch (e) {
    _lastWrite = { at: now, ok: false, why: String((e && e.message) || e).slice(0, 300), op: "delete" };
    return false;
  }
}

// Permanent place-ID index. Google's ToS lets us keep Place IDs INDEFINITELY, so
// this table has no expiry. Stores the ID + our derived signals (category,
// ranking) plus a MINIMAL skeleton (name/lat/lng) so feeds/tiles can show known
// places when detail caches are cold and re-hydrate details cheaply by ID.
// NOTE: name/lat/lng are the minimal skeleton the owner has chosen to retain for
// reliability; if strict Google ToS is required these should be refreshed <=30d.
export async function upsertPlaceIds(rows) {
  const s = sbEnv();
  if (!s || !Array.isArray(rows) || !rows.length) return;
  const targetUrl = `${s.url}/rest/v1/wf_place_ids`;
  if (globalThis.fetch && globalThis.fetch.__wfFirewallWrapped === true) {
    const fw = evaluateProductionWrite({
      surface: "server_cache_place_ids",
      table: "wf_place_ids",
      method: "POST",
      targetUrl,
    });
    if (!fw.allowed) return;
  }
  const now = new Date(Date.now()).toISOString();
  const payload = rows.filter((r) => r && r.id && typeof r.id === "string").slice(0, 60).map((r) => ({
    place_id: r.id.slice(0, 200),
    name: r.name ? String(r.name).slice(0, 200) : null,
    lat: typeof r.lat === "number" ? r.lat : null,
    lng: typeof r.lng === "number" ? r.lng : null,
    category: r.category ? String(r.category).slice(0, 40) : null,
    signals: r.signals && typeof r.signals === "object" ? r.signals : null,
    seen_at: now,
  }));
  if (!payload.length) return;
  try {
    await fetch(targetUrl, {
      method: "POST",
      headers: { apikey: s.key, Authorization: `Bearer ${s.key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(payload),
    });
  } catch (e) {}
}

// ── BATCH READ (v7.21) ────────────────────────────────────────────────────
// WHY: /api/image-score used to be one HTTP request per photo, each doing one
// cget → one PostgREST round-trip. A category tap asked for 85 verdicts, so the
// browser made 85 requests (client-capped 3 at a time ≈ 29 waves) and the server
// made 85 single-row queries — 13.3 seconds to look up values that were ALREADY
// cached. The verdicts were never the slow part; the per-item round-trip was.
//
// cgetMany answers N keys with at most ONE PostgREST query: the warm-lambda MEM
// map serves what it can, and everything still missing goes out in a single
// `k=in.(...)` filter. Same freshness/stale semantics as cget, key for key —
// this is cget's checks applied to a set, not a laxer second policy.
//
// Returns a Map of key -> { v, stale } for HITS ONLY. A missing key means "not
// cached", exactly like cget returning null.
export async function cgetMany(keys, opts = {}) {
  const out = new Map();
  const list = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === "string" && k))];
  if (!list.length) return out;
  logEnvAuditOnce();
  const now = Date.now();
  const staleMs = opts.staleMs || 0;
  const check = (exp, wrote) => {
    if (exp > now) return { ok: true, stale: false };
    if (staleMs && wrote != null && (now - wrote) <= staleMs) return { ok: true, stale: true };
    return { ok: false };
  };
  const missing = [];
  for (const k of list) {
    const m = MEM.get(k);
    if (m) { const c = check(m.exp, m.wrote); if (c.ok) { out.set(k, { v: m.v, stale: c.stale }); continue; } }
    missing.push(k);
  }
  if (!missing.length) return out;
  const s = sbEnv();
  if (!s) return out;
  // PostgREST `in.(...)` needs each value quoted — our keys contain "|" and "/".
  const inList = missing.map((k) => '"' + String(k).replace(/"/g, '""') + '"').join(",");
  try {
    // Live API callers keep the fresh no-store read. Landing pages pass
    // next.revalidate so this summary lookup does not force the route dynamic.
    const cacheInit = opts.fetchInit && typeof opts.fetchInit === "object"
      ? opts.fetchInit
      : { cache: "no-store" };
    const r = await fetch(`${s.url}/rest/v1/wf_places_cache?k=in.(${encodeURIComponent(inList)})&select=*`, {
      headers: { apikey: s.key, Authorization: `Bearer ${s.key}` }, ...cacheInit, ...(opts.signal ? { signal: opts.signal } : {}),
    });
    if (!r.ok) return out;
    for (const row of await r.json()) {
      if (!row || !row.k) continue;
      const exp = new Date(row.exp).getTime();
      const wrote = row.wrote_at ? new Date(row.wrote_at).getTime() : (exp - 10 * DAY);
      const c = check(exp, wrote);
      if (!c.ok) continue;
      MEM.set(row.k, { v: row.v, exp, wrote, wroteKnown: !!row.wrote_at });
      out.set(row.k, { v: row.v, stale: c.stale });
    }
  } catch { /* fall through — misses just look uncached */ }
  return out;
}
