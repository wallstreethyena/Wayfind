// Only live, mounted card images use this request. No disk or browser storage.
// The answer itself is shared with the viewer and the detail sheet through
// lib/photoAnswers.js, so one place is bought at most once per page session.
import { getPlacePhoto } from "./photoAnswers.js";
import { isGooglePlaceId } from "./placePhoto.js";

/** True for any Wayfind photo-proxy URL, whether or not it names a usable place. */
export function isApiPhotoSrc(src) {
  return typeof src === "string" && (src === "/api/photo" || src.startsWith("/api/photo?") || src.startsWith("/api/photo/stored/"));
}

/** The Google place id a /api/photo URL names (via ?ref=places/<id>/photos/.. or ?place=), else null. */
export function photoPlaceIdFromSrc(src) {
  if (typeof src !== "string") return null;
  const stored = /^\/api\/photo\/stored\/([A-Za-z0-9_-]+)(?:[?#]|$)/.exec(src);
  if (stored) return isGooglePlaceId(stored[1]) ? stored[1] : null;
  if (!src.startsWith("/api/photo?")) return null;
  const u = new URL(src, "https://www.gowayfind.com");
  const ref = u.searchParams.get("ref") || "";
  const id = /^places\/([A-Za-z0-9_-]+)\/photos\//.exec(ref)?.[1] || u.searchParams.get("place");
  return isGooglePlaceId(id) ? id : null;
}

// The exact stored-photo form EventPlacePhoto paints directly (one image, hash pinned).
const STORED_DIRECT_RX = /^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/;

/**
 * True for a photo-proxy URL no lane can ever turn into a picture: not the
 * hash pinned stored form, and naming no Google place to ask the credited
 * lane about (e.g. ?ref=places/wfadd_.../photos/...). EventPlacePhoto paints
 * the "Photo not available" tile for exactly these on the server, so a page
 * treats such a src as absent and lets its next real rung paint instead
 * (SEO crawl 2026-12-04, Snowcat Ridge hero).
 */
export function isUnservablePhotoSrc(src) {
  if (!isApiPhotoSrc(src)) return false;
  return !STORED_DIRECT_RX.test(src) && !photoPlaceIdFromSrc(src);
}

export function cardPhotoRequest(src) {
  const id = photoPlaceIdFromSrc(src);
  if (!id) return null;
  const u = new URL(src, "https://www.gowayfind.com");
  const q = new URLSearchParams({ place: id, s: "card", fmt: "json", w: "1200" });
  if (src.startsWith("/api/photo/stored/") || u.searchParams.get("nospend") === "1") q.set("nospend", "1");
  // Just opened cards ask for a repair-queue row when the vault has nothing.
  // A normal card does not send this, so its request is unchanged.
  if (u.searchParams.get("queue") === "1") q.set("queue", "1");
  return "/api/photo?" + q;
}

/** Resolve a request built by cardPhotoRequest(); the answer carries its own placeId and credit. */
export function fetchCardPhoto(url, fetchImpl) {
  if (typeof url !== "string") return Promise.resolve(null);
  const q = new URL(url, "https://www.gowayfind.com").searchParams;
  return getPlacePhoto(q.get("place"), {
    surface: "card",
    nospend: q.get("nospend") === "1",
    queue: q.get("queue") === "1",
    fetchImpl,
  });
}

/**
 * Photo source for a compact rail row ("More like", "Worth comparing nearby",
 * "Where to go next"). Wayfind-owned / licensed photo first. A place with no
 * stored photo still has its own place id, so it asks the credited card lane for
 * THAT place's photo (shared, memoized, spend-gated). Never another venue's photo.
 */
export function railPhotoSrc(place) {
  if (!place || typeof place !== "object") return null;
  if (typeof place.photo === "string" && place.photo.trim()) return place.photo;
  const id = typeof place.id === "string" ? place.id : "";
  return isGooglePlaceId(id) ? "/api/photo?place=" + encodeURIComponent(id) : null;
}

const DIRECT_CARD_PHOTO = /^(https:\/\/|\/)/;

/**
 * A photo the row already carries: place photo, Viator/partner `image`, or
 * `image_url`. Only https and same-site paths. Anything else is not a picture.
 */
export function explicitCardPhoto(item) {
  if (!item || typeof item !== "object") return null;
  for (const key of ["photo", "image", "image_url", "imageUrl"]) {
    const value = typeof item[key] === "string" ? item[key].trim() : "";
    if (DIRECT_CARD_PHOTO.test(value)) return value;
  }
  return null;
}

/**
 * What a card should paint. The row's own photo or partner image first.
 * A place with neither still asks for its own shared card photo. A tour
 * never borrows a place photo.
 */
export function cardDisplayPhoto(item) {
  const own = explicitCardPhoto(item);
  if (own) return own;
  if (item && item.kind === "experience") return null;
  const id = item && (typeof item.id === "string" ? item.id : typeof item.place_id === "string" ? item.place_id : "");
  return railPhotoSrc({ id }) || null;
}
