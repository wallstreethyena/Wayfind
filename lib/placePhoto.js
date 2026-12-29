// Pure identity gate for filling a missing place-card image from the existing
// cached Google text-search route. A text-search result may only donate a photo
// when it is the same Place ID, or when both the exact normalized name and a
// tight geographic check agree. A prettier card is never worth a wrong venue.

import { isFreeSourceHotlink, isRepresentativePlacePhotoUrl } from "./imageHostPolicy.js";
import { optimizeLocalPhotoSrc } from "./startImageUrl.js";
import { isSavedGoogleMapsPhotoUrl } from "./savedGooglePhoto.js";
import { eventGridVenuePlaceId, eventGridVenueHosted } from "./eventGridVenuePhoto.js";
const REF_RX = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const finite = (n) => typeof n === "number" && Number.isFinite(n);

function rowId(row) { return row && (row.id || row.place_id) ? String(row.id || row.place_id) : ""; }
function rowName(row) { return row && (row.name || (row.displayName && row.displayName.text)) || ""; }
function rowPoint(row) {
  const loc = row && row.location || {};
  const lat = row && finite(row.lat) ? row.lat : loc.latitude;
  const lng = row && finite(row.lng) ? row.lng : loc.longitude;
  return finite(lat) && finite(lng) ? { lat, lng } : null;
}
function photoRef(row) {
  const ref = row && (row.photo_ref || (Array.isArray(row.photos) && row.photos[0] && row.photos[0].name));
  return REF_RX.test(String(ref || "")) ? String(ref) : null;
}
function distanceMi(a, b) {
  if (!a || !b) return Infinity;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function selectPlacePhotoRef(rows, target, maxNameFallbackMi = 2) {
  const list = Array.isArray(rows) ? rows.filter((r) => photoRef(r)) : [];
  const id = rowId(target);
  if (id) {
    const exact = list.find((r) => rowId(r) === id);
    if (exact) return photoRef(exact);
  }
  const name = norm(target && (target.name || target.title));
  const point = rowPoint(target);
  if (!name || !point) return null;
  const byName = list
    .filter((r) => norm(rowName(r)) === name)
    .map((r) => ({ row: r, distance: distanceMi(point, rowPoint(r)) }))
    .filter((x) => x.distance <= maxNameFallbackMi)
    .sort((a, b) => a.distance - b.distance)[0];
  return byName ? photoRef(byName.row) : null;
}

export function hasPlacePhotoRef(value) { return REF_RX.test(String(value || "")); }

export function placeIdFromPhotoRef(ref) {
  if (!REF_RX.test(String(ref || ""))) return "";
  return String(ref).split("/")[1] || "";
}

/** True only when the Google photo resource name is THIS place's. */
export function photoRefOwnedByPlace(ref, placeId) {
  const id = String(placeId || "");
  const from = placeIdFromPhotoRef(ref);
  return !!id && !!from && from === id;
}

const STOCK_PHOTO_RX = /(?:^|[\/.])(?:www\.)?(?:images\.)?pexels\.com\b|\/api\/market-photo(?:\?|$)|\/api\/stock-photo(?:\?|$)|\/wf-photo-fallback\.svg(?:\?|$)/i;

// Live /nightlife/parrish (main 095d32b9, owner browser 2026-08-29):
// these Pexels files ARE other venues' signs, not "real pictures" of the card.
export const FORBIDDEN_LANDING_STOCK = {
  "16408140": "Pangea Alchemy Lab wore Shamrock City Pub Est. 2008 oval sign",
  "12103056": "Jaxx Wing Co. wore PHO THIN 17 storefront",
  "14698219": "Parrish nightlife hero was Brettos bar in Athens",
  "2599246": "Oscura wore a generic neon BAR sign",
};

export function isForbiddenLandingStock(src) {
  const s = String(src || "");
  if (!s) return false;
  if (/pexels\.com/i.test(s) || /\/api\/(?:market|stock)-photo/i.test(s)) return true;
  return Object.keys(FORBIDDEN_LANDING_STOCK).some((id) => s.includes(id));
}

/** Category chrome only — never a named bar in another city, never Pexels. */
export const LANDING_HERO_SRC = {
  "things-to-do": "/brand/orlando-roller-coaster-portrait.jpg",
  restaurants: "/cards/date-night-dining-hero.jpg",
  nightlife: "/cards/tonight-alfonso-scarpa-unsplash.jpg",
  beaches: "/cards/beach-adobestock-216195684.jpeg",
};

export function landingHeroSrc(catSlug) {
  const src = LANDING_HERO_SRC[catSlug] || "";
  return isLandingHeroImageAllowed(src) ? src : "";
}

/** Smaller same-frame file for the things-to-do LCP image. Empty when none exists. */
export function landingHeroLcpWebp(catSlug) {
  return catSlug === "things-to-do" ? "/brand/opt/orlando-roller-800.webp" : "";
}

/** JPEG fallback for the LCP image. Same 2:3 frame, 800px wide. */
export function landingHeroLcpSrc(catSlug) {
  if (catSlug === "things-to-do") return "/brand/opt/orlando-roller-800.jpg";
  return landingHeroSrc(catSlug);
}

export function isLandingHeroImageAllowed(src) {
  const s = String(src || "").trim();
  if (!s) return false;
  if (isForbiddenLandingStock(s)) return false;
  return /^\/(?:cards|brand)\//.test(s);
}

/** A cached same-origin Google photo the card already shows. Not a live /api/photo?place= lookup. */
export function isStoredPlacePhotoUrl(value) {
  return /^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/.test(String(value || "").trim());
}

/** Stored Atlas / inventory / owned-upload URL. Never a shared pool. */
export function isPlaceOwnedPhotoUrl(value) {
  const s = String(value || "").trim();
  if (!s || isRepresentativePlacePhotoUrl(s)) return false;
  if (STOCK_PHOTO_RX.test(s) || isForbiddenLandingStock(s)) return false;
  if (s.startsWith("/api/photo")) return false;
  // A Google Maps visitor photo saved as a file (gm_) is never ours to show
  // (lib/savedGooglePhoto.js): the card falls to its next rung or its tile.
  if (isSavedGoogleMapsPhotoUrl(s)) return false;
  if (s.startsWith("/") && !s.startsWith("//")) return true;
  let u;
  try { u = new URL(s); } catch { return false; }
  if (u.protocol !== "https:") return false;
  if (STOCK_PHOTO_RX.test(u.href) || STOCK_PHOTO_RX.test(u.hostname)) return false;
  if (/(?:^|\.)googleapis\.com$/i.test(u.hostname)) return false;
  // A Commons URL on a place row is a hotlink; the vault copy is served via
  // the place's ref / ?place= path instead (lib/imageHostPolicy.js).
  if (isFreeSourceHotlink(s)) return false;
  return true;
}

function ownedRefOf(place) {
  if (!place) return "";
  const id = place.id || place.place_id || "";
  const candidates = [
    place.photoRef,
    place.photo_ref,
    Array.isArray(place.photos) && place.photos[0] && (place.photos[0].name || place.photos[0].ref),
  ];
  for (const c of candidates) {
    if (photoRefOwnedByPlace(c, id)) return String(c);
  }
  return "";
}

function signalsOf(place) {
  return place && place.signals && typeof place.signals === "object" ? place.signals : {};
}

function unwrapPhoto(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  const direct = value._directUri || value.photo_url || value.photoUrl || value.url || value.src;
  return typeof direct === "string" ? direct.trim() : "";
}

function explicitPhotoState(place) {
  const signals = signalsOf(place);
  const fields = [place.photo_url, place.photoUrl, signals.photo_url, signals.photoUrl];
  let set = false;
  for (const field of fields) {
    if (typeof field !== "string" || !field.trim()) continue;
    set = true;
    if (isPlaceOwnedPhotoUrl(field)) return { owned: String(field).trim(), set: true };
  }
  return { owned: "", set };
}

function firstGalleryUrl(place) {
  const signals = signalsOf(place);
  const lists = [signals.photos, place.photos, signals.photo_gallery, place.photo_gallery, place.photoGallery, signals.owned_photos, place.owned_photos];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = unwrapPhoto(item);
      if (isPlaceOwnedPhotoUrl(url)) return url;
    }
  }
  return "";
}

// Explicit photo_url / signals.photo_url wins, including a seasonal cover.
// signals.photos[0] (and the other owned galleries) is used only when no
// photo_url field is set. A set-but-illegal URL (Pexels) does not unlock
// the gallery — the caller falls through to the place's own ref / id.
function ownedUrlOf(place) {
  if (!place) return "";
  const explicit = explicitPhotoState(place);
  if (explicit.owned) return explicit.owned;
  if (explicit.set) return "";
  return firstGalleryUrl(place);
}

/** Owned stored photos for a card click.
 * Inventory rows keep the files on signals.photos / photo_gallery. After
 * invRowToPlace those same files live on owned_photos / photo_gallery, while
 * `photos` becomes Google ref objects. Readers must accept every owned list
 * or landing cards silently drop verified covers (Dalí, St. Pete Pier). */
export function ownedSignalPhotos(row) {
  if (!row || typeof row !== "object") return [];
  const signals = signalsOf(row);
  const lists = [
    signals.photos, row.photos,
    signals.photo_gallery, row.photo_gallery, row.photoGallery,
    signals.owned_photos, row.owned_photos,
  ];
  const out = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = unwrapPhoto(item);
      if (!isPlaceOwnedPhotoUrl(url) || out.includes(url)) continue;
      out.push(url);
    }
  }
  return out;
}

/**
 * Owned photos for a detail gallery. The card hero leads, then every owned
 * URL from photos / photo_gallery / owned_photos. String URLs and
 * `{ _directUri }` objects both count. Proxy and stock URLs are dropped.
 */
export function ownedGalleryUrls(detail) {
  if (!detail || typeof detail !== "object") return [];
  const signals = signalsOf(detail);
  const out = [];
  const add = (value) => {
    const url = unwrapPhoto(value);
    if ((!isPlaceOwnedPhotoUrl(url) && !isStoredPlacePhotoUrl(url)) || out.includes(url)) return;
    out.push(url);
  };
  add(detail.image);
  add(detail.photo);
  add(detail.photo_url);
  add(detail.photoUrl);
  add(signals.photo_url);
  add(signals.photoUrl);
  const lists = [detail.photos, signals.photos, detail.photo_gallery, detail.photoGallery, signals.photo_gallery, detail.owned_photos, signals.owned_photos];
  for (const list of lists) {
    if (Array.isArray(list)) list.forEach(add);
  }
  return out;
}

/** True only when the row carries validated, same-place stored image proof. */
export function hasStoredPlacePhoto(place) {
  return !!(ownedUrlOf(place) || ownedRefOf(place));
}

/**
 * Landing list card <img src>. A card may only show a photo that belongs to
 * THAT place (inventory / Atlas / owned upload / owned Google photo_ref).
 * Empty string = placeholder. Never another venue, never a category pool.
 */
// `{ noSpend: true }` (evergreen landing towns, lib/evergreenCities.js): every
// /api/photo URL carries `nospend=1`, which the route treats exactly like a
// monitor probe — cache / inventory / same-place / free-licensed only, never a
// ledger grant, never a Google fetch. A place with an id but no stored photo
// still gets the no-spend place rung, so a free or cached photo can show; a
// miss 404s and the card paints its own monogram.
export function landingCardPhotoSrc(place, opts) {
  if (!place) return "";
  const noSpend = !!(opts && opts.noSpend);
  const url = ownedUrlOf(place);
  if (url) return url;
  const ref = ownedRefOf(place);
  if (ref) return "/api/photo?ref=" + encodeURIComponent(ref) + "&g=2&w=1200" + (noSpend ? NO_SPEND_QS : "");
  if (noSpend) return ownedPlacePhotoSrc(place.id || place.place_id, 1200, true);
  return "";
}

/** Query suffix app/api/photo/route.js reads as "never spend" (same as the probe header). */
export const NO_SPEND_QS = "&nospend=1";

/**
 * THE ONE IMAGE LADDER FOR A CARD (v8.95).
 *
 * Owner law, v8.13.3: "I don't want any of the place cards not to have an
 * image." Two rails were shipping blank on 2026-08-30 and neither was a
 * rendering bug — both were a SOURCE that simply never put an image on the
 * row, in a codebase where every renderer politely draws nothing when the
 * field is absent:
 *
 *   chef      the seven picks carried no photo at all. lib/chefPicks said
 *             "`photo` self-heals once refs are harvested"; the harvest never
 *             ran, and could not have — those places are not in wf_inventory.
 *   augtober  hero_image is a stored column a one-shot script filled on
 *             2026-08-26. Every event row added after that date was born
 *             blank, with its venue's photo_ref sitting one join away.
 *
 * So the ladder lives here, as a function, and the guard EXECUTES it:
 *   1. an owned photo URL on the row      (inventory / Atlas / owned upload)
 *   2. an owned Google photo ref on the row
 *   3. the place's own id, resolved by /api/photo against wf_inventory
 *   4. "" — and only then may a renderer fall back to branded art
 *
 * Rung 3 is what makes a blank card impossible for anything with an id:
 * /api/photo?place= answers from cache or inventory BEFORE the spend gate, so
 * it costs nothing, and it redirects to the branded fallback rather than a
 * hole when a place genuinely has no photo. Ownership is never widened —
 * every rung is that place's own picture, never a neighbour's, never a pool.
 */
// A GOOGLE place id, not any 10-character string. The distinction is load
// bearing, and check-house-card caught it the first time this shipped:
// `IconicPlaceCard` is also rendered for house rows keyed by internal slugs
// ("kids-empire", "intense-escape"), and a loose test turned those into
// <img src="/api/photo?place=kids-empire">, which resolves to nothing and
// replaced the BRANDED MONOGRAM — the per-place mark that is the correct,
// distinct answer for a place with genuinely no photo — with a shared 302.
// "Every card has an image" was never a licence to draw a hole with an <img>
// around it.
//
// Measured against the real library: all 12,996 wf_inventory place ids are
// 15-27 chars and every one carries an uppercase letter (Google ids are
// mixed-case base64url); an internal slug is lowercase words and hyphens and
// can never satisfy both. So a slug falls to rung 4 and keeps its monogram.
const GOOGLE_PLACE_ID_RX = /^(?=.*[A-Z])[A-Za-z0-9_-]{15,}$/;
export function isGooglePlaceId(value) { return GOOGLE_PLACE_ID_RX.test(String(value || "").trim()); }

export function ownedPlacePhotoSrc(placeId, w = 1200, noSpend = false) {
  const id = String(placeId || "").trim();
  if (!isGooglePlaceId(id)) return "";
  return "/api/photo?place=" + encodeURIComponent(id) + "&g=2&w=" + (Number(w) || 1200) + (noSpend ? NO_SPEND_QS : "");
}

/** The ladder, applied to any card-shaped row. Empty only when it has no id. */
export function cardImageSrc(row, w = 1200) {
  if (!row) return "";
  const explicit = ownedUrlOf(row);
  if (explicit) return explicit;
  const ref = ownedRefOf(row);
  if (ref) return "/api/photo?ref=" + encodeURIComponent(ref) + "&g=2&w=" + (Number(w) || 1200);
  return ownedPlacePhotoSrc(row.place_id || row.placeId || row.id, w);
}

// Shelf cards ask the image optimizer for a small rendition. The first two
// visible cards on a shelf load it immediately; the rest stay lazy. A missing
// photo string is not the end of the ladder: the place's own ref, then its
// own place id, still get a chance. photo_url is never written here.
export const SHELF_PHOTO_WIDTH = 1200;
export const SHELF_PHOTO_QUALITY = 75;

function firstOwnSrc(row, keys) {
  if (!row) return "";
  for (const key of keys) {
    const value = row[key];
    if (typeof value !== "string") continue;
    const src = value.trim();
    if (src && !isForbiddenLandingStock(src)) return src;
  }
  return "";
}

function shelfSized(src, w) {
  if (!src) return "";
  return optimizeLocalPhotoSrc(src, { width: w, quality: SHELF_PHOTO_QUALITY }) || src;
}

/** Place shelf image: a photo already on the row, else the shared card ladder. */
export function shelfCardPhoto(place, w = SHELF_PHOTO_WIDTH) {
  if (!place) return "";
  const width = Number(w) || SHELF_PHOTO_WIDTH;
  const direct = firstOwnSrc(place, ["photo", "photoUrl", "photo_url"]);
  if (direct) return shelfSized(direct, width);
  return shelfSized(cardImageSrc(place, width), width);
}

/**
 * Event or listing shelf image. A hosted or proxy picture already on the card
 * wins. When that is empty, the venue's own place id still asks the photo
 * ladder. A card with no picture and no Google place id stays empty.
 */
export function listingCardPhoto(card, w = SHELF_PHOTO_WIDTH) {
  if (!card) return "";
  const width = Number(w) || SHELF_PHOTO_WIDTH;
  const direct = firstOwnSrc(card, ["thumb", "image", "photo", "photoUrl", "photo_url"]);
  if (direct) return shelfSized(direct, width);
  const hosted = eventGridVenueHosted(card);
  if (hosted && hosted.src) return shelfSized(hosted.src, width);
  const id = card.place_id || card.placeId || (card.visitFacts && card.visitFacts.place_id) || eventGridVenuePlaceId(card);
  return ownedPlacePhotoSrc(id, width);
}

/** Guard: an <img src> is legal for this card's place id (empty is legal). */
export function isLandingCardImageAllowed(src, placeId) {
  const s = String(src || "").trim();
  if (!s) return true;
  if (isForbiddenLandingStock(s)) return false;
  if (STOCK_PHOTO_RX.test(s)) return s.includes("wf-photo-fallback.svg");
  const m = /[?&]ref=([^&]+)/.exec(s);
  if (m && /\/api\/photo(?:\?|$)/.test(s)) {
    let ref = m[1];
    try { ref = decodeURIComponent(ref); } catch { /* keep raw */ }
    return photoRefOwnedByPlace(ref, placeId);
  }
  // ?place= MODE (v8.95). /api/photo resolves the id against wf_inventory
  // itself, so the bytes it returns can only ever be THIS place's — the same
  // guarantee photoRefOwnedByPlace gives for ?ref=, enforced one layer down
  // instead of in the URL. It is legal for exactly one card: the one whose
  // place id it names. Before this branch existed the checker fell through to
  // isPlaceOwnedPhotoUrl, which rejects every /api/photo URL, so rung 3 of the
  // ladder read as illegal on a card that was in fact showing its own photo.
  const pm = /[?&]place=([^&]+)/.exec(s);
  if (pm && /\/api\/photo(?:\?|$)/.test(s)) {
    let pid = pm[1];
    try { pid = decodeURIComponent(pid); } catch { /* keep raw */ }
    return !!placeId && pid === String(placeId);
  }
  return isPlaceOwnedPhotoUrl(s);
}
