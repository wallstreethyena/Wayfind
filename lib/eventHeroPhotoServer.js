// lib/eventHeroPhotoServer.js — the event page's main photo, decided on the
// server when its src names a Google place (/api/photo?ref=places/<id>/.. or
// ?place=<id>).
//
// 2026-12-29 (PostHog web_vitals, phones): such a hero was sent as a quiet
// "Loading photo" tile. The phone then had to download and run the page code,
// ask /api/photo?..&fmt=json, and only after that answer start loading the
// picture. The slower quarter of phone visits waited 2.7 to 4.4 seconds before
// the photo even started loading in December, and 12 seconds in the last week
// of the month, while pages with their own photo started in well under a second.
//
// This asks the SAME two free rungs the JSON route answers first, in the same
// order (lib/placePhotoServe.js resolvePlacePhoto): Wayfind's own photo of the
// place, then the saved copy of its Google photo with the credit that must be
// shown with it. It can never buy a photo: googleSurface is false, so the
// resolver stops before any Google request, and probe is true. A miss, a slow
// answer or an error returns null and the page keeps the browser lookup it had
// before, so nothing a visitor sees can get worse.
//
// The event pages are static (ISR, hourly). The photo store and inventory reads
// use cache:"no-store", which turns a static page into a 500 ("Page changed from
// static to dynamic at runtime", seen on the first preview of this change). So the
// read runs inside unstable_cache, the same hourly pattern as
// lib/curatedEventsCache.js: one stored answer per place for an hour, the page's
// own refresh time. A slow first read still fills the cache for the next render.
import { isApiPhotoSrc, photoPlaceIdFromSrc } from "./cardPhotoRequest.js";

export const EVENT_HERO_SERVER_PHOTO_TIMEOUT_MS = 1500;
export const EVENT_HERO_SERVER_PHOTO_REVALIDATE_S = 3600;
const STORED_DIRECT_RX = /^\/api\/photo\/stored\/([A-Za-z0-9_-]+)\?v=[a-f0-9]{64}$/;
const LOCAL_RX = /^\/(?!\/|api\/)[^\s"'<>]+$/;
const HTTPS_RX = /^https:\/\/[^\s"'<>]+$/i;

const https = (value) => (typeof value === "string" && /^https:\/\//.test(value) ? value : null);

// The resolver's answer in the exact JSON shape /api/photo?fmt=json returns
// (app/api/photo/route.js), so the browser's shared photo memo
// (lib/photoAnswers.js seedPlacePhoto) holds the same object a card would get.
export function heroAnswerFromResult(placeId, result) {
  if (!result || result.type !== "redirect" || typeof result.location !== "string") return null;
  const src = result.location;
  if (isApiPhotoSrc(src)) {
    // The only proxy form allowed in server HTML: a saved copy of THIS place,
    // pinned to its content hash.
    const m = STORED_DIRECT_RX.exec(src);
    if (!m || m[1] !== placeId) return null;
  } else if (!LOCAL_RX.test(src) && !HTTPS_RX.test(src)) {
    return null;
  }
  const c = result.credit && typeof result.credit === "object" ? result.credit : {};
  if (result.reason === "google-stored" || result.reason === "google") {
    if (!STORED_DIRECT_RX.test(src)) return null; // a live Google URL is never put in a page
    const authors = Array.isArray(c.authors) ? c.authors.filter((a) => a && typeof a === "object") : [];
    const mapsUri = https(c.mapsUri);
    if (!mapsUri) return null; // a Google photo is shown only with its Maps credit
    return { src, source: "google", placeId, credit: { name: typeof c.name === "string" ? c.name : "", uri: https(c.uri), mapsUri, authors } };
  }
  if (c.name && c.uri && c.license) {
    return { src, source: String(result.photoSource || "permitted"), placeId, credit: { name: String(c.name), uri: https(c.uri), license: String(c.license) } };
  }
  return { src, source: "wayfind", placeId, credit: null };
}

const RESOLVE_INPUT = (placeId) => ({
  place: placeId,
  w: 1200,
  retainGoogle: true,
  storedSurface: true,
  googleSurface: false,
  probe: true,
  gateShut: false,
  serverKey: "",
});

let cachedRead = null;
async function defaultRead(placeId) {
  if (!cachedRead) {
    const [{ unstable_cache }, { resolvePlacePhoto }] = await Promise.all([import("next/cache"), import("./placePhotoServe.js")]);
    cachedRead = unstable_cache(
      async (id) => heroAnswerFromResult(id, await resolvePlacePhoto(RESOLVE_INPUT(id), {})),
      ["event-hero-server-photo-v1"],
      { revalidate: EVENT_HERO_SERVER_PHOTO_REVALIDATE_S, tags: ["event-hero-server-photo"] },
    );
  }
  return cachedRead(placeId);
}

/**
 * The photo the browser would be given for this hero src, or null.
 * `deps.resolve` replaces resolvePlacePhoto in tests (no cache then).
 */
export async function loadEventHeroPhoto(src, deps = {}) {
  if (typeof src !== "string" || !src || STORED_DIRECT_RX.test(src)) return null;
  const placeId = photoPlaceIdFromSrc(src);
  if (!placeId) return null;
  const timeoutMs = Number.isFinite(deps.timeoutMs) ? deps.timeoutMs : EVENT_HERO_SERVER_PHOTO_TIMEOUT_MS;
  let timer = null;
  try {
    const ask = deps.resolve
      ? Promise.resolve(deps.resolve(RESOLVE_INPUT(placeId), {})).then((result) => heroAnswerFromResult(placeId, result))
      : defaultRead(placeId);
    // A late or failed cache fill must never reject unobserved.
    ask.catch(() => {});
    const late = new Promise((resolveLate) => { timer = setTimeout(() => resolveLate(null), timeoutMs); });
    const answer = await Promise.race([ask, late]);
    // Re-check the cached copy (it crossed a serialization boundary).
    return answer && typeof answer.src === "string" ? heroAnswerFromResult(placeId, {
      type: "redirect", location: answer.src,
      reason: answer.source === "google" ? "google-stored" : "inventory",
      photoSource: answer.source, credit: answer.credit,
    }) : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
