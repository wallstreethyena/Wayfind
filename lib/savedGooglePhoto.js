// lib/savedGooglePhoto.js: is this picture a Google Maps visitor photo that was
// downloaded and saved as a Wayfind file? Such a file is never served.
//
// THE PROBLEM (photo audit, 2026-12-24). Batches on Dec 4 to Dec 14 2026 copied
// Google Maps listing photos into public/place-photos and pointed cards at the
// copies: 1,737 place covers (wf_inventory signals.photos[0] is a
// /place-photos/<batch>/<place_id>/gm_<hash>.jpg file, its photo_gallery entry
// says source "google_maps_photo") plus Christmas, New Year's, event and
// Greenville cards whose static gallery entry is credited "via Google Maps" or
// links to a google.com/maps page. Google's Maps terms do not let us keep that
// content, so a saved copy is not a photo we may show, credited or not.
//
// THE RULE. Every reader that decides "this card may show this stored file"
// asks this module first. A saved Google Maps photo is treated like no photo:
// the card falls to its next rung (another licensed photo of the same place, a
// free licensed photo from wf_place_photo) or to its designed tile. The paid
// live Google lane is NOT opened for these places (lib/placePhotoServe.js),
// so this change adds no Google spend. Nothing here deletes or rewrites data:
// the rows and files stay where they are, they are just never rendered.
//
// Pure and dependency free: imported by server readers and client cards.

const SOURCE = "google_maps_photo";

// A file saved from Google Maps by the Dec 2026 batches: /place-photos/<batch>/<id>/gm_<hex>.<ext>,
// relative or on gowayfind.com. Measured 2026-12-24: every one of the 6,915
// gm_ gallery files in wf_inventory carries source google_maps_photo, and no
// other source uses the gm_ prefix.
const SAVED_GM_PATH_RX = /^\/place-photos\/[\w.-]+\/[\w.-]+\/gm_[0-9a-f]{6,}\.(?:jpe?g|png|webp|avif)$/i;
const OWN_HOST_RX = /^(?:www\.)?gowayfind\.com$/i;

// "Photo: Jane via Google Maps", "a Google Maps visitor", "Google Maps".
const GOOGLE_MAPS_CREDIT_RX = /\bgoogle\s+maps\b/i;

function pathOf(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s.split(/[?#]/)[0];
  let u;
  try { u = new URL(s); } catch { return ""; }
  return OWN_HOST_RX.test(u.hostname) ? u.pathname : "";
}

/** A Google Maps listing page (google.com/maps..., maps.google.com, goo.gl/maps). */
export function isGoogleMapsPageUrl(value) {
  const s = String(value || "").trim();
  if (!s) return false;
  let u;
  try { u = new URL(s); } catch { return false; }
  const host = u.hostname.toLowerCase();
  if (/^maps\.google\.[a-z.]+$/.test(host)) return true;
  if (/^(?:www\.)?google\.[a-z.]+$/.test(host) && /^\/maps(?:\/|$)/.test(u.pathname)) return true;
  if (host === "maps.app.goo.gl" || (host === "goo.gl" && u.pathname.startsWith("/maps"))) return true;
  return false;
}

/** true for a stored URL whose file is a saved Google Maps photo (gm_ file). */
export function isSavedGoogleMapsPhotoUrl(value) {
  return SAVED_GM_PATH_RX.test(pathOf(value));
}

function photoUrlOf(item) {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return "";
  return item.url || item.src || item.vault_url || item._directUri || item.photo_url || item.photoUrl || "";
}

/**
 * true when a photo (URL string, inventory photo_gallery entry, or static
 * gallery entry { src, credit, href }) is a Google Maps photo saved as a file.
 * A Google-hosted live URL is not "saved" and is answered elsewhere.
 */
export function isSavedGoogleMapsPhoto(item) {
  if (isSavedGoogleMapsPhotoUrl(photoUrlOf(item))) return true;
  if (!item || typeof item !== "object") return false;
  if (String(item.source || "").trim().toLowerCase() === SOURCE) return true;
  const credit = [item.credit, item.attribution_text, item.attribution, item.author_credit]
    .filter((v) => typeof v === "string").join(" ");
  if (GOOGLE_MAPS_CREDIT_RX.test(credit)) return true;
  for (const href of [item.href, item.creditHref, item.attribution_url, item.source_ref]) {
    if (isGoogleMapsPageUrl(href)) return true;
  }
  return false;
}

/** The same list without saved Google Maps photos. Never mutates. */
export function withoutSavedGoogleMapsPhotos(list) {
  return Array.isArray(list) ? list.filter((p) => !isSavedGoogleMapsPhoto(p)) : [];
}

/** true when the inventory row carries at least one saved Google Maps photo. */
export function rowHasSavedGoogleMapsPhoto(row) {
  if (!row || typeof row !== "object") return false;
  const s = row.signals && typeof row.signals === "object" ? row.signals : {};
  const singles = [row.photo_url, row.photoUrl, s.photo_url, s.photoUrl, s.photo];
  if (singles.some((v) => typeof v === "string" && isSavedGoogleMapsPhotoUrl(v))) return true;
  for (const list of [s.photos, s.photo_gallery, s.owned_photos, row.photos, row.photo_gallery, row.owned_photos]) {
    if (Array.isArray(list) && list.some(isSavedGoogleMapsPhoto)) return true;
  }
  return false;
}
