// Optimize local static raster photos and Supabase Storage render URLs through
// Next's image optimizer (WebP/AVIF at card width instead of raw 1280x853 JPEGs)
// or right-sized Supabase image transforms. Remote non-vault URLs, SVGs, /api/
// routes and already-optimized /_next/ URLs pass through unchanged.
const LOCAL_RASTER_RE = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;

// Default Next.js deviceSizes + imageSizes (next.config.js uses defaults).
// Requests outside this set return HTTP 400 from /_next/image.
export const NEXT_IMAGE_WIDTHS = Object.freeze([16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);

// Card photos fill a tall cover-crop slot (96x268 CSS px) or a full-width
// 4:3 insider-tip photo. On a 3x phone those slots need about 800-1200
// device pixels. 384/480 left every card soft. 1200 is a Next image width
// and matches the 1280px vault originals.
export const CARD_PHOTO_WIDTH = 1200;
export const CARD_PHOTO_QUALITY = 75;
export const CARD_PHOTO_SRCSET_WIDTHS = Object.freeze([828, 1080, 1200]);

export function snapNextImageWidth(width) {
  const n = Number(width);
  if (!Number.isFinite(n) || n <= 0) return 640;
  for (const allowed of NEXT_IMAGE_WIDTHS) {
    if (allowed >= n) return allowed;
  }
  return 1080;
}

// Wayfind's own photos sometimes arrive as absolute https://www.gowayfind.com/... URLs (vault photos on
// /christmas-in-florida). They are the same files under public/, but the local-path test above misses them,
// so they shipped raw (a 276 KB, 1280px photo in a 300px card; Lighthouse mobile 2026-12-10). Only our own
// https origin is stripped, and only for a raster path; every other URL comes back unchanged.
const OWN_ORIGIN_RE = /^https:\/\/(?:www\.)?gowayfind\.com(?=\/(?!\/))/i;

export function sameOriginPhotoPath(src) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s) return s;
  const path = s.replace(OWN_ORIGIN_RE, "");
  return path !== s && LOCAL_RASTER_RE.test(path) ? path : s;
}

export function optimizeLocalPhotoSrc(src, { width = 640, quality = 75 } = {}) {
  const s = sameOriginPhotoPath(src);
  if (!s || !LOCAL_RASTER_RE.test(s)) return s;
  const w = Number.isFinite(Number(width)) && Number(width) > 0 ? Math.round(Number(width)) : 640;
  const q = Number.isFinite(Number(quality)) && Number(quality) > 0 ? Math.min(100, Math.round(Number(quality))) : 75;
  return `/_next/image?url=${encodeURIComponent(s)}&w=${w}&q=${q}`;
}

// Our own Supabase place-photo originals (the vault object, not a live Google
// URL). The holiday shelf was pointing cards at these full JPEGs after a
// client /api/photo JSON round trip. /_next/image resizes and caches them.
const SUPABASE_PLACE_PHOTO_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/place-photos\/[A-Za-z0-9._~/-]+$/i;

export function optimizeCardPhotoSrc(src, { width = CARD_PHOTO_WIDTH, quality = CARD_PHOTO_QUALITY } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s) return s;
  const w = snapNextImageWidth(width);
  const q = Number.isFinite(Number(quality)) && Number(quality) > 0 ? Math.min(100, Math.round(Number(quality))) : 60;
  const local = optimizeLocalPhotoSrc(s, { width: w, quality: q });
  if (local !== s && local !== sameOriginPhotoPath(s)) return local;
  if (!SUPABASE_PLACE_PHOTO_RE.test(s)) return s;
  return `/_next/image?url=${encodeURIComponent(s)}&w=${w}&q=${q}`;
}

export function optimizeSupabasePhotoSrc(src, { width = CARD_PHOTO_WIDTH, quality = CARD_PHOTO_QUALITY } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s || !/^https:\/\//i.test(s)) return s;
  let u;
  try { u = new URL(s); } catch { return s; }
  if (!u.hostname.toLowerCase().endsWith(".supabase.co")) return s;
  if (!u.pathname.startsWith("/storage/v1/render/image/public/")) return s;
  const w = Number.isFinite(Number(width)) && Number(width) > 0 ? Math.max(160, Math.min(1280, Math.round(Number(width)))) : 480;
  const q = Number.isFinite(Number(quality)) && Number(quality) > 0 ? Math.max(40, Math.min(90, Math.round(Number(quality)))) : 65;
  u.searchParams.set("width", String(w));
  if (!u.searchParams.get("resize")) u.searchParams.set("resize", "contain");
  u.searchParams.set("quality", String(q));
  return u.toString();
}

export function optimizeStartPhotoSrc(src, { width = CARD_PHOTO_WIDTH, quality = CARD_PHOTO_QUALITY } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s) return s;
  if (LOCAL_RASTER_RE.test(s)) {
    return optimizeLocalPhotoSrc(s, { width: snapNextImageWidth(width), quality });
  }
  return optimizeSupabasePhotoSrc(s, { width, quality });
}

export function responsiveStartPhotoSrcSet(src, widths = CARD_PHOTO_SRCSET_WIDTHS, { quality = CARD_PHOTO_QUALITY } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s || !Array.isArray(widths) || !widths.length) return undefined;
  if (LOCAL_RASTER_RE.test(s)) {
    const uniq = [...new Set(widths.map(snapNextImageWidth))].sort((a, b) => a - b);
    return uniq.map((w) => `${optimizeLocalPhotoSrc(s, { width: w, quality })} ${w}w`).join(", ");
  }
  const probe = optimizeSupabasePhotoSrc(s, { width: widths[0], quality });
  if (probe !== s || s.includes("/storage/v1/render/image/public/")) {
    let u;
    try { u = new URL(s); } catch { return undefined; }
    if (u.protocol === "https:" && u.hostname.toLowerCase().endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/render/image/public/")) {
      const uniq = [...new Set(widths.map((w) => Math.max(160, Math.min(1280, Math.round(Number(w) || 480)))))].sort((a, b) => a - b);
      return uniq.map((w) => `${optimizeSupabasePhotoSrc(s, { width: w, quality })} ${w}w`).join(", ");
    }
  }
  return undefined;
}
