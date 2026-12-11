// Pure URL helpers for guide & holiday image delivery via Next.js's built-in
// /_next/image optimizer (WebP/AVIF at exact rendered width instead of raw
// 1280-1600px JPEGs/WebPs), plus Unsplash responsive sizing.
//
// OG metadata and canonical image URLs NEVER call these helpers — they keep raw
// absolute URLs (locked by scripts/check-og-absolute.mjs).

// Every width here is in Next 15's default imageSizes + deviceSizes
// ([16..384, 640, 750, 828, 1080, 1200, ...]) so /_next/image never returns 400.
export const NEXT_IMAGE_ALLOWED_WIDTHS = Object.freeze([384, 640, 750, 828, 1080, 1200]);

export const DEFAULT_GUIDE_PHOTO_SIZES = "(max-width: 760px) calc(100vw - 36px), 760px";

// Mobile 412px @ 1.75x DPR (rendered hero box 370px = 648 physical px):
// 365 * 1.75 = 638.75 <= 640 so mobile picks crisp 640w instead of oversized 750w,
// 2x Retina phones pick 750w, and desktop 980px picks 1080w/1200w.
export const GUIDE_HERO_SIZES = "(max-width: 640px) 365px, (max-width: 800px) calc(100vw - 40px), 980px";

// Next 15 default imageSizes includes 256 and 384 (145px wordmark @ 1.75x = 254px).
export const BRAND_MARK_WIDTHS = Object.freeze([256, 384]);

// Local static raster photos under public/ (/guides/..., /place-photos/...,
// /events/..., /cards/..., /christmas/...). Remote URLs, SVGs, GIFs, /api/*,
// and already-optimized /_next/* URLs do not match.
const LOCAL_RASTER_RE = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;
const OWN_ORIGIN_RE = /^https:\/\/(?:www\.)?gowayfind\.com(?=\/(?!\/))/i;

function normalizeLocalRaster(src) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s) return "";
  const stripped = s.replace(OWN_ORIGIN_RE, "");
  return stripped !== s && LOCAL_RASTER_RE.test(stripped) ? stripped : s;
}

export function isOptimizableLocalRaster(src) {
  const s = normalizeLocalRaster(src);
  return Boolean(s) && LOCAL_RASTER_RE.test(s);
}

export function snapAllowedWidth(width) {
  const n = Number(width);
  if (!Number.isFinite(n) || n <= 0) return 640;
  for (const w of NEXT_IMAGE_ALLOWED_WIDTHS) {
    if (w >= n) return w;
  }
  return NEXT_IMAGE_ALLOWED_WIDTHS[NEXT_IMAGE_ALLOWED_WIDTHS.length - 1];
}

export const DEFAULT_GUIDE_IMAGE_QUALITY = 55;

function clampQuality(quality) {
  const q = Number(quality);
  if (!Number.isFinite(q) || q <= 0) return DEFAULT_GUIDE_IMAGE_QUALITY;
  return Math.max(40, Math.min(100, Math.round(q)));
}

function isUnsplashPhotoUrl(src) {
  return typeof src === "string" && /^https:\/\/images\.unsplash\.com\/photo-/i.test(src.trim());
}

function optimizeUnsplashUrl(src, width, quality) {
  try {
    const u = new URL(src.trim());
    const origW = Number(u.searchParams.get("w"));
    const origH = Number(u.searchParams.get("h"));
    u.searchParams.set("auto", "format");
    u.searchParams.delete("fm");
    u.searchParams.set("q", String(quality));
    u.searchParams.set("w", String(width));
    if (Number.isFinite(origW) && origW > 0 && Number.isFinite(origH) && origH > 0) {
      u.searchParams.set("h", String(Math.max(1, Math.round((origH * width) / origW))));
    }
    return u.toString();
  } catch {
    return src;
  }
}

/**
 * Single optimized image URL for a guide photo.
 * - Local raster paths -> `/_next/image?url=...&w=<allowed>&q=<q>`
 * - Unsplash photo URLs -> responsive `auto=format&w=<w>&q=<q>` (WebP/AVIF)
 * - Everything else (other remote hosts, /api/photo, /_next/*, .svg) -> unchanged
 */
export function optimizeGuidePhotoUrl(src, { width = 640, quality = DEFAULT_GUIDE_IMAGE_QUALITY } = {}) {
  const s = normalizeLocalRaster(src);
  if (!s) return "";
  const w = snapAllowedWidth(width);
  const q = clampQuality(quality);
  if (LOCAL_RASTER_RE.test(s)) {
    return `/_next/image?url=${encodeURIComponent(s)}&w=${w}&q=${q}`;
  }
  if (isUnsplashPhotoUrl(s)) {
    return optimizeUnsplashUrl(s, w, q);
  }
  return s;
}

/**
 * Responsive `srcSet` string for GuidePhoto / <link rel="preload" as="image">.
 * Returns `undefined` when `src` cannot be safely resized (e.g. /api/photo, SVG,
 * or non-Unsplash external hosts) so callers fall back to raw `src`.
 */
export function guidePhotoSrcSet(src, { widths = NEXT_IMAGE_ALLOWED_WIDTHS, maxWidth = null, quality = DEFAULT_GUIDE_IMAGE_QUALITY } = {}) {
  const s = normalizeLocalRaster(src);
  if (!s || (!LOCAL_RASTER_RE.test(s) && !isUnsplashPhotoUrl(s))) return undefined;
  const q = clampQuality(quality);
  const cap = Number.isFinite(Number(maxWidth)) && Number(maxWidth) > 0 ? Math.round(Number(maxWidth)) : null;
  const list = [];
  for (const rawW of Array.isArray(widths) && widths.length ? widths : NEXT_IMAGE_ALLOWED_WIDTHS) {
    const w = snapAllowedWidth(rawW);
    if (list.includes(w)) continue;
    if (cap && w > cap && list.length > 0) continue;
    list.push(w);
  }
  if (!list.length) list.push(cap ? snapAllowedWidth(cap) : 640);
  return list.map((w) => `${optimizeGuidePhotoUrl(s, { width: w, quality: q })} ${w}w`).join(", ");
}

/**
 * Responsive srcSet for the 145px editorial BrandMark wordmark so mobile
 * fetches 256w (~5 KB) instead of the 400w (10.5 KB) asset.
 */
export function brandMarkSrcSet(src, { quality = 75 } = {}) {
  const s = normalizeLocalRaster(src);
  if (!s || !LOCAL_RASTER_RE.test(s)) return undefined;
  const q = clampQuality(quality);
  const enc = encodeURIComponent(s);
  return BRAND_MARK_WIDTHS.map((w) => `/_next/image?url=${enc}&w=${w}&q=${q} ${w}w`).join(", ");
}
