// lib/photoAnswers.js — ONE per-page-session answer for "the photo of place X".
//
// Why this exists (2026-10-13 reconcile). A card, the larger viewer and the
// detail sheet each used to ask /api/photo on their own. The card only deduped
// requests that were IN FLIGHT, so a remount (scroll away and back, rail
// re-render, opening the detail sheet) asked again, and every uncached ask can
// BUY a Google Place Photo. This module is the single front door:
//
//   success          kept for the page session. Card, viewer and detail all reuse
//                    the SAME { src, source, credit } object, so the photo and its
//                    credit can never be paired with a different place's answer.
//   definitive miss  (200 with no photo / 404 / 4xx) kept; never retried.
//   transient error  (network throw, 5xx, 429) retried at most MAX_ATTEMPTS-1
//                    more times, never before RETRY_DELAY_MS has passed, never in
//                    a loop (a retry happens only when a caller asks, after the
//                    delay). After that the miss is final for the session.
//
// This client memo is memory only. The server retains acquired image bytes
// and matching credits until owner removal; it never caches an expiring URL.

import { isGooglePlaceId } from "./placePhoto.js";

export const MAX_ATTEMPTS = 2;          // first request + ONE delayed retry
export const RETRY_DELAY_MS = 20000;
// Google place ids only (the repo's one definition). Slugs, event ids and guide ids never reach the network.
const PLACE_ID_RX = { test: (id) => isGooglePlaceId(id) };

const state = new Map();                // key -> { photo } | { miss: true, attempts, last, final }
const inflight = new Map();             // key -> Promise
const MISS_KEY = "wf_photo_miss_v1";
const MISS_CAP = 80;

function hasSessionStore() {
  // Reading the global can itself throw where site data is blocked.
  try {
    return typeof sessionStorage !== "undefined"
      && (typeof window !== "undefined" || sessionStorage?.constructor?.name === "Object");
  } catch (e) {
    return false;
  }
}
function readRememberedMisses() {
  try {
    if (!hasSessionStore()) return [];
    const parsed = JSON.parse(sessionStorage.getItem(MISS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string" && PLACE_ID_RX.test(id)) : [];
  } catch { return []; }
}
function rememberedMiss(id) { return readRememberedMisses().includes(id); }
function rememberMiss(id) {
  try {
    if (!hasSessionStore() || !PLACE_ID_RX.test(id)) return;
    const next = readRememberedMisses().filter((x) => x !== id);
    next.push(id);
    sessionStorage.setItem(MISS_KEY, JSON.stringify(next.slice(-MISS_CAP)));
  } catch { /* private mode and node tests have no store */ }
}
function forgetMiss(id) {
  try {
    if (!hasSessionStore()) return;
    sessionStorage.setItem(MISS_KEY, JSON.stringify(readRememberedMisses().filter((x) => x !== id)));
  } catch { /* ignore */ }
}

export function resetPhotoAnswers() { state.clear(); inflight.clear(); }

/**
 * Drop this page's kept FREE-lane (nospend) answer for ONE place so the next
 * nospend ask goes back to the server. Used only by a card whose image failed
 * to load: the kept answer may point at a saved copy that was re-saved (new
 * version) or hit a storage blip. The spend-capable key is deliberately KEPT,
 * so no later card can turn an image error into a second photo purchase.
 */
export function forgetPlacePhoto(placeId) {
  const id = String(placeId || "");
  if (!PLACE_ID_RX.test(id)) return;
  const key = id + "|nospend";
  if (!inflight.has(key)) state.delete(key);
}
export function seedPlacePhoto(placeId, answer) {
  const id = String(placeId || "");
  if (!PLACE_ID_RX.test(id) || !answer || typeof answer.src !== "string" || !answer.src) return null;
  const n = normalizePhotoAnswer(id, answer);
  if (!n.photo) return null;
  for (const key of [id, id + "|nospend"]) {
    if (!state.get(key)?.photo) state.set(key, { photo: n.photo });
  }
  forgetMiss(id);
  return n.photo;
}
export function peekPlacePhoto(placeId, { nospend = false } = {}) {
  const id = String(placeId || "");
  if (!PLACE_ID_RX.test(id)) return null;
  const primary = state.get(nospend ? id + "|nospend" : id);
  if (primary) return primary.photo || null;
  const alt = state.get(nospend ? id : id + "|nospend")?.photo || null;
  return alt && (!nospend || alt.source !== "google" || alt.src?.startsWith("/api/photo/stored/")) ? alt : null;
}
export function photoAnswerStats() {
  let ok = 0, final = 0, pending = 0;
  for (const v of state.values()) { if (v.photo) ok++; else if (v.final) final++; else pending++; }
  return { ok, final, retryable: pending, inflight: inflight.size };
}

// Read-only scheduling information for mounted consumers. Definitive/remembered
// misses stay terminal; callers cannot reopen either request lane with this API.
export function photoAnswerStatus(placeId, { nospend = false, now = Date.now } = {}) {
  const id = String(placeId || "");
  const known = state.get(nospend ? id + "|nospend" : id);
  const transient = !rememberedMiss(id) && !!known?.transient;
  const reason = known?.reason || null;
  return {
    transient,
    httpTransient: transient && !!known?.httpTransient,
    retryable: transient && !known.final,
    retryAfterMs: transient ? Math.max(0, RETRY_DELAY_MS - (now() - known.last)) : null,
    removed: reason === "photo-removed",
    reason,
  };
}

/** Google Maps link for a place id — the fallback when the API omitted googleMapsUri. */
export function mapsLinkForPlace(id) {
  return PLACE_ID_RX.test(String(id || ""))
    ? "https://www.google.com/maps/search/?api=1&query=Google&query_place_id=" + encodeURIComponent(id)
    : null;
}

/**
 * Validate and normalise one /api/photo JSON answer for `placeId`.
 * Returns { photo } | { definitiveMiss: true }.
 * A Google photo is kept even when the API sent no author names (nothing to
 * attribute), but it is ALWAYS paired with an https Google Maps link: the one
 * the API sent, else the documented place-id URL for THIS place.
 */
export function normalizePhotoAnswer(placeId, j) {
  if (!j || typeof j.src !== "string" || j.source === "none"
      || !/^(https:\/\/|\/(?!\/))/.test(j.src)) return { definitiveMiss: true };
  if (j.source !== "google") {
    return { photo: { src: j.src, source: String(j.source || ""), credit: j.credit || null, placeId } };
  }
  const c = j.credit && typeof j.credit === "object" ? j.credit : {};
  const mapsUri = /^https:\/\//.test(c.mapsUri || "") ? c.mapsUri : mapsLinkForPlace(placeId);
  if (!mapsUri) return { definitiveMiss: true };
  const authors = Array.isArray(c.authors) ? c.authors.filter((a) => a && typeof a === "object") : [];
  return { photo: { src: j.src, source: "google", placeId, credit: { ...c, mapsUri, authors } } };
}

async function ask(url, fetchImpl, surface, pendingRetry = false) {
  let r;
  try { r = await fetchImpl(url, { cache: "no-store", headers: { "x-wayfind-photo-surface": surface } }); } catch { return { transient: true, httpTransient: true, reason: "network-error" }; }
  if (!r) return { transient: true, httpTransient: true, reason: "network-error" };
  if (!r.ok) return r.status >= 500 || r.status === 429 || r.status === 408
    ? { transient: true, httpTransient: true, reason: "http-" + r.status }
    : { definitiveMiss: true, reason: "http-" + r.status };
  let j;
  try { j = await r.json(); } catch { return { transient: true, httpTransient: true, reason: "parse-error" }; }
  if (!j?.src && r.headers?.get?.("x-wayfind-photo-result") === "storage-pending" && !pendingRetry) {
    // The first visitor may still be saving the shared copy. One bounded
    // automatic retry lets this mounted card receive it without a reload.
    await new Promise(resolve => setTimeout(resolve, 1000));
    return ask(url, fetchImpl, surface, true);
  }
  // A "no photo" JSON is final only when the server says the place truly has
  // none. A budget/quota/gate refusal looks the same in the body (src:null) but
  // is temporary, so it gets the bounded retry instead of a permanent miss.
  if (!j || typeof j.src !== "string") {
    const why = (r.headers && typeof r.headers.get === "function" ? r.headers.get("x-wayfind-photo-result") : "") || "";
    return FINAL_MISS_REASONS.has(why) ? { definitiveMiss: true, remember: true, reason: why } : { transient: true, reason: why || "unavailable" };
  }
  return j;
}
const FINAL_MISS_REASONS = new Set(["no-photo", "photo-removed", "negative-cached"]);

/**
 * The photo for `placeId`, asking the server at most once per success.
 * `surface` is "card" | "detail"; both return the same JSON shape.
 */
export function getPlacePhoto(placeId, { surface = "detail", nospend = false, queue = false, fetchImpl, now = Date.now } = {}) {
  const id = String(placeId || "");
  if (!PLACE_ID_RX.test(id)) return Promise.resolve(null);
  const key = nospend ? id + "|nospend" : id;
  if (rememberedMiss(id)) {
    state.set(key, { miss: true, attempts: MAX_ATTEMPTS, last: now(), final: true });
    return Promise.resolve(null);
  }
  const known = state.get(key);
  if (known?.photo) return Promise.resolve(known.photo);
  if (known && (known.final || now() - known.last < RETRY_DELAY_MS)) return Promise.resolve(null);
  if (inflight.has(key)) return inflight.get(key);
  const f = fetchImpl || (typeof fetch === "function" ? fetch : null);
  if (!f) return Promise.resolve(null);
  const q = new URLSearchParams({ place: id, s: surface === "card" ? "card" : "detail", fmt: "json", w: "1200" });
  if (nospend) q.set("nospend", "1");
  if (queue) q.set("queue", "1");
  const p = (async () => {
    try {
      const out = await ask("/api/photo?" + q, f, surface === "card" ? "card" : "detail");
      if (out.transient) {
        const attempts = (known?.attempts || 0) + 1;
        state.set(key, { miss: true, transient: true, httpTransient: !!out.httpTransient, reason: out.reason || null, attempts, last: now(), final: attempts >= MAX_ATTEMPTS });
        return null;
      }
      const n = out.definitiveMiss ? out : normalizePhotoAnswer(id, out);
      if (n.photo) { state.set(key, { photo: n.photo }); forgetMiss(id); return n.photo; }
      state.set(key, { miss: true, reason: out.reason || "no-photo", attempts: (known?.attempts || 0) + 1, last: now(), final: true });
      if (n.remember) rememberMiss(id);
      return null;
    } finally { inflight.delete(key); }
  })();
  inflight.set(key, p);
  return p;
}

getPlacePhoto.status = photoAnswerStatus;
