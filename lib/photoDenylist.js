// lib/photoDenylist.js — SERVER-ONLY. The one reviewed list of place photos
// that must never be served (data/photo-denylist.json), and the helpers every
// central place photo read point uses to drop them.
//
// Owner rule (2026-12-24): a place card shows a real, rights cleared photo of
// that exact place, or the designed no-photo tile. Never a stock photo, a
// photo of another business or town, a flyer or ad banner, a generic category
// picture, or the same photo on two different businesses. The 2026-12-24
// photo audit found 340 such rows on place cards. The photos live in the
// database (wf_inventory signals), so the fix is a read-time filter: a denied
// photo is dropped where a place row is read, and the card falls back to its
// next real photo, the place's own live photo, or the designed tile.
//
// Matching is by path only: origin, query and fragment are ignored, so the
// same file served from another host or with a cache-busting query is still
// caught. An entry with "places" applies only to those place ids (a shared
// remote file); every other path already carries its place id.
//
// Never import this from a "use client" module: the list stays on the server.
// Locked by scripts/check-photo-denylist.mjs.
import DENYLIST from "../data/photo-denylist.json" with { type: "json" };

const ENTRIES = DENYLIST && DENYLIST.photos && typeof DENYLIST.photos === "object" ? DENYLIST.photos : {};
const DENIED = new Map(Object.entries(ENTRIES));
// The audit recorded only the start of a few stored file names (a place
// folder plus the first characters of the hashed name): those entries carry
// "prefix" and match any file in that folder whose name starts with them.
const PREFIXES = [...DENIED].filter(([, e]) => e && e.prefix === true).map(([p, e]) => [p, e]);

/** "/place-photos/a/b.jpg" from "https://host/place-photos/a/b.jpg?v=1#x". */
export function photoDenylistPath(src) {
  let s = String(src == null ? "" : src).trim();
  if (!s) return "";
  s = s.replace(/^https?:\/\/[^/?#]+/i, "");
  if (s.startsWith("//")) s = s.replace(/^\/\/[^/?#]+/, "");
  const cut = s.search(/[?#]/);
  if (cut >= 0) s = s.slice(0, cut);
  return s;
}

/** True when this photo is on the reviewed denylist for this place. */
export function isDeniedPhoto(src, placeId = "") {
  const path = photoDenylistPath(src);
  if (!path) return false;
  let entry = DENIED.get(path);
  if (!entry) {
    const hit = PREFIXES.find(([p]) => path.startsWith(p));
    entry = hit ? hit[1] : null;
  }
  if (!entry) return false;
  if (Array.isArray(entry.places) && entry.places.length) return entry.places.includes(String(placeId || ""));
  return true;
}

/** The reviewed reason a photo is denied, or null. */
export function deniedPhotoReason(src, placeId = "") {
  if (!isDeniedPhoto(src, placeId)) return null;
  const path = photoDenylistPath(src);
  const entry = DENIED.get(path) || (PREFIXES.find(([p]) => path.startsWith(p)) || [])[1];
  return String(entry && entry.why || "");
}

export function deniedPhotoCount() { return DENIED.size; }

function itemUrl(item) {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return "";
  return item.url || item.vault_url || item.src || item._directUri || item.photo_url || item.photoUrl || "";
}

/** A list without its denied photos (strings or { url | src | ... } objects). Same array when nothing is denied. */
export function withoutDeniedPhotoList(list, placeId = "") {
  if (!Array.isArray(list) || !list.length || !DENIED.size) return list;
  const kept = list.filter((item) => !isDeniedPhoto(itemUrl(item), placeId));
  return kept.length === list.length ? list : kept;
}

const URL_KEYS = ["photo_url", "photoUrl", "photo", "cover_url", "coverUrl"];
const LIST_KEYS = ["photos", "photo_gallery", "christmas_photo_gallery", "haunt_photo_gallery", "owned_photos"];

/** A signals object without denied photos. Same object when nothing is denied. */
export function withoutDeniedSignals(signals, placeId = "") {
  if (!signals || typeof signals !== "object" || !DENIED.size) return signals;
  let out = null;
  for (const key of URL_KEYS) {
    if (typeof signals[key] === "string" && isDeniedPhoto(signals[key], placeId)) {
      out = out || { ...signals };
      delete out[key];
    }
  }
  for (const key of LIST_KEYS) {
    const list = signals[key];
    const kept = withoutDeniedPhotoList(list, placeId);
    if (kept !== list) {
      out = out || { ...signals };
      out[key] = kept;
    }
  }
  return out || signals;
}

/**
 * A wf_inventory row (or an already mapped place) without denied photos:
 * signals, top level photo_url / photoUrl, and owned photo lists. Same object
 * when nothing is denied, so a clean row costs nothing. `placeIdHint` names
 * the place when the row was read without its place_id column.
 */
export function withoutDeniedPhotos(row, placeIdHint = "") {
  if (!row || typeof row !== "object" || !DENIED.size) return row;
  const placeId = String(row.place_id || row.id || placeIdHint || "");
  let out = null;
  const signals = withoutDeniedSignals(row.signals, placeId);
  if (signals !== row.signals) { out = { ...row }; out.signals = signals; }
  for (const key of URL_KEYS) {
    if (typeof row[key] === "string" && isDeniedPhoto(row[key], placeId)) {
      out = out || { ...row };
      delete out[key];
    }
  }
  for (const key of ["photos", "photo_gallery", "owned_photos", "photoGallery"]) {
    const list = row[key];
    const kept = withoutDeniedPhotoList(list, placeId);
    if (kept !== list) { out = out || { ...row }; out[key] = kept; }
  }
  return out || row;
}
