// lib/livePhoto.js — client helper for the credited-surface photo.
//
// The detail sheet / event hero / lightbox ask lib/photoAnswers.js for the
// photo, which is the SAME per-page answer the cards use: if a card already
// bought this place's photo, the detail sheet reuses that exact photo and
// credit with no second request. Memory only (never localStorage).

import { getPlacePhoto, photoAnswerStatus, MAX_ATTEMPTS } from "./photoAnswers.js";
import { ownedGalleryUrls } from "./placePhoto.js";
import { normalizePhotoUrl } from "./photoDedupe.js";
import { peekSavedCredits, savedCreditFor } from "./savedPhotoCreditBook.js";

const PLACE_ID_RX = /^[A-Za-z0-9_-]{16,}$/;

export function isLivePlaceId(id) {
  return PLACE_ID_RX.test(String(id || ""));
}

export function fetchLivePhoto(placeId, fetchImpl) {
  const id = String(placeId || "");
  if (!isLivePlaceId(id)) return Promise.resolve(null);
  return getPlacePhoto(id, { surface: "detail", fetchImpl });
}

// Detail has to acquire an answer before it can mount an image. A transient
// JSON failure therefore cannot rely on CardPhoto's image-error recovery.
// Keep the initial shared request, then use only the shared, bounded free lane.
export function acquireDetailPhoto(placeId, onAnswer, { fetchImpl, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let cancelled = false, timer = null, freeAttempts = 0;
  const finish = (photo, meta) => {
    if (cancelled) return;
    const valid = photo && photo.placeId === placeId && typeof photo.src === "string" && photo.src.trim() ? photo : null;
    const removed = !valid && !!meta?.removed;
    onAnswer(valid, {
      state: valid ? "decoded" : (removed ? "removed" : "terminal-unavailable"),
      removed,
      reason: valid ? null : (meta?.reason || null),
    });
  };
  const recover = () => {
    timer = null;
    if (cancelled) return;
    freeAttempts++;
    getPlacePhoto(placeId, { surface: "detail", nospend: true, fetchImpl, now }).then((photo) => {
      if (cancelled) return;
      if (photo && photo.placeId === placeId) { finish(photo); return; }
      const status = photoAnswerStatus(placeId, { nospend: true, now });
      if (freeAttempts < MAX_ATTEMPTS && status.retryable) schedule(status.retryAfterMs);
      else finish(null, status);
    }).catch(() => {
      if (!cancelled) finish(null, { removed: false, reason: "error" });
    });
  };
  const schedule = (delay) => { timer = setTimer(recover, Math.max(1, delay)); };
  fetchLivePhoto(placeId, fetchImpl).then((photo) => {
    if (cancelled) return;
    if (photo && photo.placeId === placeId) { finish(photo); return; }
    const status = photoAnswerStatus(placeId, { now });
    // Exhausting the spend-capable lane (for example in a card before this
    // sheet opens) still permits bounded free checks, never another purchase.
    if (status.transient) schedule(status.retryAfterMs);
    else finish(null, status);
  }).catch(() => {
    if (!cancelled) finish(null, { removed: false, reason: "error" });
  });
  // Shared requests may still serve another mounted surface. Cancel this
  // consumer's timer and updates without aborting another surface's answer.
  return () => { cancelled = true; if (timer !== null) clearTimer(timer); };
}

// The photos the detail gallery/lightbox show: the card hero, then every
// owned photo (string URL or `{ _directUri }`), then the live photo. A saved
// photo that is on file with no credit is never shown (owner rule 2026-12-10).
export function detailGalleryPhotos(detail) {
  if (!detail || typeof detail !== "object") return [];
  const owned = ownedGalleryUrls(detail);
  const liveId = !detail._event ? (detail.placeId || detail.id) : null;
  const liveAllowed = !!(detail._live && (!detail._live.placeId || !liveId || detail._live.placeId === liveId));
  const saved = peekSavedCredits(liveId);
  const live = liveAllowed && typeof detail._live.src === "string" ? detail._live.src.trim() : "";
  const seen = new Set();
  const out = [];
  const add = (url) => {
    const key = normalizePhotoUrl(url);
    if (!url || !key || seen.has(key) || savedCreditFor(saved, url) === null) return;
    seen.add(key);
    out.push(url);
  };
  owned.forEach(add);
  add(live);
  return out;
}

// Credit for the image currently shown, or null (Wayfind-owned / unknown). The
// live answer covers only the exact picture it came with. Every other photo on
// the card is a saved one, and its credit is read by the photo itself from the
// place's saved credits (Detail loads them with useSavedCredits).
export function liveCreditFor(detail, src) {
  const l = detail && detail._live;
  const liveId = detail && !detail._event ? (detail.placeId || detail.id) : null;
  if (l && l.src && l.src === src && l.credit && l.source !== "wayfind" && !(l.placeId && liveId && l.placeId !== liveId)) {
    return { source: l.source, ...l.credit };
  }
  return savedCreditFor(peekSavedCredits(liveId), src) || null;
}
