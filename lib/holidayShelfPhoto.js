// Holiday event cards whose only picture is /api/photo wait on a client JSON
// lookup, then paint PhotoFallbackTile's diagonal shimmer until that lookup
// returns. The venue row often already holds the photo. This picks those
// owned files so the card can render an <img> immediately.
import { isPlaceOwnedPhotoUrl, ownedSignalPhotos } from "./placePhoto.js";

export function isProxyPhotoSrc(src) {
  const s = String(src || "");
  return s.startsWith("/api/photo") || /googleapis\.com|googleusercontent\.com/i.test(s);
}

// A file we host. A third party page (an organizer hotlink) is not used here:
// it is not cached on our CDN and it is not a verified vault copy.
export function isHostedShelfPhoto(src) {
  const s = String(src || "").trim();
  if (!s || isProxyPhotoSrc(s) || !isPlaceOwnedPhotoUrl(s)) return false;
  if (s.startsWith("/")) return true;
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    if ((host === "gowayfind.com" || host === "www.gowayfind.com") && u.pathname.startsWith("/place-photos/")) return true;
    if (host.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/place-photos/")) return true;
  } catch {
    return false;
  }
  return false;
}

function creditFor(gallery, src) {
  const list = Array.isArray(gallery) ? gallery : [];
  const hit = list.find((entry) => entry && (entry.url === src || entry.vault_url === src || entry.src === src)) || null;
  const text = String(hit?.attribution_text || hit?.credit || "").replace(/\s+/g, " ").trim();
  const href = String(hit?.attribution_url || "").trim();
  return {
    credit: text ? (/^photo\b/i.test(text) ? text : "Photo by " + text) : "",
    creditHref: /^https:\/\//.test(href) ? href : null,
    width: Number(hit?.width) > 0 ? Number(hit.width) : 1280,
    height: Number(hit?.height) > 0 ? Number(hit.height) : 853,
    license: typeof hit?.license === "string" ? hit.license : "",
  };
}

// Cover first, then the rest of the venue's hosted photos for the swipe rail.
// The Google /api/photo fallback is not in this list. photo_url is unchanged.
export function venueShelfPhotos(inventory, label = "") {
  if (!inventory || typeof inventory !== "object") return [];
  const signals = inventory.signals && typeof inventory.signals === "object" ? inventory.signals : {};
  const urls = [];
  const push = (url) => {
    const src = String(url || "").trim();
    if (!isHostedShelfPhoto(src) || urls.includes(src)) return;
    urls.push(src);
  };
  for (const url of ownedSignalPhotos(inventory)) push(url);
  push(inventory.photo_url);
  push(signals.photo_url);
  const name = String(label || "").trim() || "the venue";
  return urls.slice(0, 8).map((src) => {
    const meta = creditFor(signals.photo_gallery, src);
    return {
      src,
      width: meta.width,
      height: meta.height,
      alt: "Photo of " + name,
      context: "venue",
      credit: meta.credit,
      creditHref: meta.creditHref,
      ...(meta.license ? { license: meta.license } : {}),
      source: "venue",
    };
  });
}
