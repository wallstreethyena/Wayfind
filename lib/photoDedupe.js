// One key per picture so a card rail or detail rail never shows the same photo twice.
// Two copies match when their normalized URLs match or when both carry the same
// stored perceptual hash (signals gallery entries may hold a `phash` field).
// Variant sizes of the same file also match: /api/photo width params, Tripadvisor
// splice sizes, Wikimedia thumb widths, and dynamic CDN query sizes.
export function normalizePhotoUrl(src) {
  let s = String(src || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s, "https://www.gowayfind.com");
    let path = decodeURIComponent(u.pathname).replace(/\/+/g, "/").replace(/\/$/, "");
    // /_next/image?url=... wraps the real source
    if (path === "/_next/image" && u.searchParams.get("url")) return normalizePhotoUrl(u.searchParams.get("url"));
    // Supabase render/sign endpoints point at the same object as /object/public
    path = path.replace("/storage/v1/render/image/public/", "/storage/v1/object/public/").replace("/storage/v1/object/sign/", "/storage/v1/object/public/");
    // Wikimedia thumbs of the same file (any pixel width, including svg.png wrappers)
    path = path.replace(/^\/wikipedia\/commons\/thumb\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)\/[^/]+$/i, "/wikipedia/commons/$1/$2/$3");
    // Tripadvisor / Viator splice size is not a different picture
    path = path.replace(/\/attractions-splice-spp-\d+x\d+(?=\/)/i, "/attractions-splice-spp");
    const host = u.host.toLowerCase().replace(/^www\./, "");
    if (path === "/api/photo") {
      const place = u.searchParams.get("place");
      if (place) return "place:" + place + ":" + (u.searchParams.get("g") || "0");
      const ref = String(u.searchParams.get("ref") || "");
      const m = ref.match(/^places\/([^/]+)\/photos\/(.+)$/);
      if (m) return "place:" + m[1] + ":" + (m[2] === "wfplacediscovery" ? "0" : m[2]);
      if (ref) return "ref:" + ref;
    }
    return (host + path).toLowerCase();
  } catch {
    return s.split("?")[0].split("#")[0].toLowerCase();
  }
}

export function photoIdentityKey(src) {
  return normalizePhotoUrl(src);
}

export function photoHashKey(entry) {
  const h = entry && typeof entry === "object" ? String(entry.phash || entry.hash || "").trim().toLowerCase() : "";
  return /^[0-9a-f]{16}$/.test(h) ? "h:" + h : "";
}

export function photoSrcOf(item, getSrc) {
  if (typeof getSrc === "function") {
    const raw = getSrc(item);
    if (raw) return raw;
  }
  if (!item) return "";
  if (typeof item === "string") return item;
  if (item.src || item.url || item.image || item.thumb) return item.src || item.url || item.image || item.thumb || "";
  if (Array.isArray(item.photos) && item.photos[0]) {
    const first = item.photos[0];
    return typeof first === "string" ? first : (first && (first.src || first.url)) || "";
  }
  return "";
}

const WEAK_PHOTO_RX = /(?:^|[\/._-])(?:placeholder|video[-_]?placeholder|video[-_]?thumb|screenshot|screen[-_]?shot|spacer|blank|pixel|1x1)(?:[\/._-]|$)/i;

/** Obvious non photographs that should never fill a card or gallery slot. */
export function isWeakPhotoUrl(src) {
  const value = String(src || "").trim();
  if (!value) return false;
  try {
    const path = decodeURIComponent(new URL(value, "https://www.gowayfind.com").pathname);
    return WEAK_PHOTO_RX.test(path);
  } catch {
    return WEAK_PHOTO_RX.test(value);
  }
}

function clearedPhotoItem(item) {
  if (!item || typeof item === "string") return typeof item === "string" ? "" : item;
  const next = { ...item };
  if ("image" in item) next.image = null;
  if ("thumb" in item) next.thumb = null;
  if ("src" in item) next.src = null;
  if ("imageIsVenue" in item) next.imageIsVenue = false;
  if ("photoAttr" in item) next.photoAttr = null;
  if ("photoAttrHref" in item) next.photoAttrHref = null;
  if (Array.isArray(item.photos)) next.photos = [];
  return next;
}

function altPhotoFromGallery(item, shown) {
  const photos = Array.isArray(item && item.photos) ? item.photos : [];
  for (const photo of photos) {
    const src = typeof photo === "string" ? photo : (photo && (photo.src || photo.url)) || "";
    const key = photoIdentityKey(src);
    if (!key || shown.has(key) || isWeakPhotoUrl(src)) continue;
    const imageIsVenue = !!(photo && typeof photo === "object" && photo.context === "venue");
    const credit = photo && typeof photo === "object" ? photo.credit : null;
    const creditHref = photo && typeof photo === "object" ? (photo.creditHref || photo.href) : null;
    return {
      ...item,
      image: src,
      thumb: src,
      imageIsVenue,
      ...(credit ? { photoAttr: String(credit).replace(/^Photo by /i, "") } : {}),
      ...(creditHref ? { photoAttrHref: creditHref } : {}),
      photos: [photo, ...photos.filter((p) => p !== photo)],
    };
  }
  return null;
}

/**
 * Keeps every card, but a later card may not show a picture an earlier card
 * already shows. If that later card has a different gallery shot, that shot
 * becomes the cover. Otherwise the photo is cleared (empty beats a repeat).
 */
export function clearRepeatedRailPhotos(items, getSrc) {
  const shown = new Set();
  return (Array.isArray(items) ? items : []).map((item) => {
    if (!item) return item;
    const src = photoSrcOf(item, getSrc);
    const key = photoIdentityKey(src);
    if (!key) return item;
    if (!shown.has(key) && !isWeakPhotoUrl(src)) {
      shown.add(key);
      return item;
    }
    const rotated = altPhotoFromGallery(item, shown);
    if (rotated) {
      shown.add(photoIdentityKey(rotated.image));
      return rotated;
    }
    return clearedPhotoItem(item);
  });
}

/** Keeps the first copy of each picture. `getSrc` reads the URL from an item. */
export function dedupePhotos(items, getSrc = (p) => (p && (p.src || p.url)) || "") {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item) continue;
    const src = typeof item === "string" ? item : getSrc(item);
    if (isWeakPhotoUrl(src)) continue;
    const keys = [normalizePhotoUrl(src), photoHashKey(item)].filter(Boolean);
    if (!keys.length || keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    out.push(item);
  }
  return out;
}
