// lib/detailHero.js — whether the place-detail sheet may paint a photo-led hero.
//
// A photo hero exists ONLY when we have a real place photo
// (photos[] or a real photo / photoRef that is not the branded-pin fallback).
// Pending acquisition reserves the media frame; genuine misses stay compact.
// Stock imagery
// is scene-setting, never a photo of that named business. This module is pure
// so scripts/test-detail-hero.mjs can import it without loading JSX.

import { hasPlacePhotoRef } from "./placePhoto.js";

const STOCK_RX = /(?:^|[\/.])(?:www\.)?(?:images\.)?pexels\.com\b|\/api\/market-photo(?:\?|$)/i;
const PHOTO_PROXY_RX = /\/api\/photo\?[^#]*\bref=([^&]+)/;
const PLACE_PHOTO_PROXY_RX = /\/api\/photo\?[^#]*\bplace=([A-Za-z0-9_-]+)(?:&|$)/;

function decodeRef(raw) {
  try { return decodeURIComponent(String(raw || "")); } catch { return String(raw || ""); }
}

function isStockPhotoSrc(src) {
  return STOCK_RX.test(String(src || ""));
}

function isRealPhotoSrc(src) {
  if (src == null) return false;
  if (typeof src === "object") {
    if (hasPlacePhotoRef(src.name || src.photo_ref || src.photoRef)) return true;
    return isRealPhotoSrc(src._directUri || src.photo_url || src.photoUrl || src.url || src.src || src.uri);
  }
  const s = String(src).trim();
  if (!s) return false;
  if (isStockPhotoSrc(s)) return false;
  if (hasPlacePhotoRef(s)) return true;
  if (s.includes("/api/photo")) {
    const proxy = s.match(PHOTO_PROXY_RX);
    if (proxy && hasPlacePhotoRef(decodeRef(proxy[1]))) return true;
    // Owned-inventory deep links cannot carry Google's photo resource name.
    // They use the guarded proxy's exact place-id lookup instead. This is
    // still a real photo of the named place, not a shared stock fallback.
    return PLACE_PHOTO_PROXY_RX.test(s);
  }
  if (/^https?:\/\//i.test(s)) return true;
  if (s.startsWith("/") && !s.startsWith("/api/photo")) return true;
  return false;
}

function proxyFromRef(ref) {
  return hasPlacePhotoRef(ref) ? ("/api/photo?ref=" + encodeURIComponent(ref) + "&g=2&w=1200") : null;
}

function srcFromValue(src) {
  if (src == null) return null;
  if (typeof src === "object") {
    const ref = src.name || src.photo_ref || src.photoRef;
    if (hasPlacePhotoRef(ref)) return proxyFromRef(ref);
    return srcFromValue(src._directUri || src.photo_url || src.photoUrl || src.url || src.src || src.uri);
  }
  const s = String(src).trim();
  if (!s || !isRealPhotoSrc(s)) return null;
  if (hasPlacePhotoRef(s)) return proxyFromRef(s);
  return s;
}

export function hasRealPlacePhoto(detail) {
  if (!detail || typeof detail !== "object") return false;
  const photos = detail.photos;
  if (Array.isArray(photos) && photos.some(isRealPhotoSrc)) return true;
  if (isRealPhotoSrc(detail.photo)) return true;
  if (hasPlacePhotoRef(detail.photoRef) || hasPlacePhotoRef(detail.photo_ref)) return true;
  return false;
}

// Explicit 4-state presentation contract shared across Detail.js and
// PlaceDetailPhotoHeader.js:
//   pending               — bounded acquisition in flight (96px compact strip)
//   decoded               — verified same-place photo mounted (full 16:9 cover)
//   terminal-unavailable  — lookup settled / failed with no photo (clean compact
//                           headline, zero blank 96px void, zero credit)
//   removed               — owner/takedown removed photo (clean compact
//                           headline, zero blank 96px void, zero credit)
export const DETAIL_HERO_STATES = Object.freeze({
  PENDING: "pending",
  DECODED: "decoded",
  TERMINAL_UNAVAILABLE: "terminal-unavailable",
  REMOVED: "removed",
});

export function detailHeroState({ hasGallery = false, pending = false, reason = null } = {}) {
  if (hasGallery) return DETAIL_HERO_STATES.DECODED;
  if (pending) return DETAIL_HERO_STATES.PENDING;
  if (reason === "photo-removed" || reason === "removed") return DETAIL_HERO_STATES.REMOVED;
  return DETAIL_HERO_STATES.TERMINAL_UNAVAILABLE;
}

// Reserve the compact 96px loading strip ONLY while pending. A decoded photo
// takes the full 16:9 cover frame; terminal-unavailable and removed collapse
// cleanly into the compact headline without leaving an empty 96px void.
export function detailHeroLayout(previous, placeId, hasGallery, pending = false, reason = null) {
  const state = detailHeroState({ hasGallery: !!hasGallery, pending: !!pending, reason });
  const expanded = state === DETAIL_HERO_STATES.DECODED || state === DETAIL_HERO_STATES.PENDING;
  const compact = state === DETAIL_HERO_STATES.PENDING;
  const samePlace = previous && previous.placeId === placeId;
  if (samePlace && previous.expanded === expanded && previous.compact === compact && previous.state === state) return previous;
  return { placeId, expanded, compact, state };
}

// First real src the Detail hero may paint. photoRef-only rows become a
// /api/photo proxy URL — never a blank src that would fall through to the pin.
export function realPlacePhotoSrc(detail) {
  if (!detail) return null;
  if (Array.isArray(detail.photos)) {
    for (const p of detail.photos) {
      const src = srcFromValue(p);
      if (src) return src;
    }
  }
  const fromPhoto = srcFromValue(detail.photo);
  if (fromPhoto) return fromPhoto;
  return proxyFromRef(detail.photoRef || detail.photo_ref);
}

function photoIdentity(src) {
  const flat = srcFromValue(src);
  if (flat) return flat;
  return typeof src === "string" ? src.trim() : "";
}

// Attach photos Places actually returned. Never invent a photo_ref. Fail-closed
// when the extra payload is a failure or has nothing real to donate.
// A card that already has its cover still grows into the full gallery: the
// cover stays first and newly resolved photos append, deduped.
export function mergeHealedPlacePhotos(current, extra) {
  if (!current || !extra || extra.ok === false) return current;
  const incomingPhotos = Array.isArray(extra.photos) ? extra.photos.filter(isRealPhotoSrc) : [];
  const incomingRef = hasPlacePhotoRef(extra.photoRef)
    ? extra.photoRef
    : (hasPlacePhotoRef(extra.photo_ref) ? extra.photo_ref : null);
  const incomingPhoto = isRealPhotoSrc(extra.photo) ? extra.photo : (incomingPhotos[0] || null);
  if (!incomingPhotos.length && !incomingPhoto && !incomingRef) return current;
  if (hasRealPlacePhoto(current)) {
    const next = { ...current };
    let changed = false;
    if (incomingRef && !current.photoRef && !current.photo_ref) {
      next.photoRef = incomingRef;
      changed = true;
    }
    if (incomingPhotos.length) {
      const lead = [];
      if (isRealPhotoSrc(current.photo)) lead.push(current.photo);
      if (Array.isArray(current.photos)) {
        for (const src of current.photos) if (isRealPhotoSrc(src)) lead.push(src);
      }
      const merged = [];
      const seen = new Set();
      for (const src of [...lead, ...incomingPhotos]) {
        const key = photoIdentity(src);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(key);
      }
      const before = Array.isArray(current.photos)
        ? current.photos.map(photoIdentity).filter(Boolean).join("\n")
        : "";
      if (merged.join("\n") !== before) {
        next.photos = merged;
        changed = true;
      }
    }
    return changed ? next : current;
  }
  const next = { ...current };
  if (incomingPhotos.length) next.photos = incomingPhotos.map(photoIdentity).filter(Boolean);
  if (incomingPhoto) next.photo = photoIdentity(incomingPhoto) || incomingPhoto;
  if (incomingRef) next.photoRef = incomingRef;
  return next;
}
