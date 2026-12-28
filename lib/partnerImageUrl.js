// Upgrade partner CDN thumbnails so wide Wayfind cards do not stretch a tiny
// square. Tripadvisor and Viator store the same photo at many splice sizes;
// attractions-splice-spp-400x400 is a 400 by 400 square, and the CDN's largest
// working landscape splice is 720 by 480 (3:2, the same aspect as a Wayfind
// card). dynamic-media-cdn URLs that already point at the original photo can
// ask for width 1280 and get the original when that is smaller.
//
// Pure and client safe. Unknown hosts pass through unchanged.

const SPLICE_RX = /^(https:\/\/(?:media-cdn\.tripadvisor\.com|media\.tacdn\.com)\/media\/attractions-splice-spp-)(\d+)x(\d+)(\/.*)$/i;
const DYNAMIC_HOST_RX = /^(?:dynamic-media-cdn\.tripadvisor\.com)$/i;
const PHOTO_O_RX = /\/media\/photo-[osw]\//i;
export const PARTNER_SPLICE_SIZE = "720x480";
export const PARTNER_DYNAMIC_WIDTH = 1280;

const OPTIMIZABLE_PARTNER_HOST_RE = /^(?:(?:dynamic-)?media-cdn\.tripadvisor\.com|media\.tacdn\.com)$/i;
const NEXT_IMAGE_WIDTHS = [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];

function snapWidth(width) {
  const n = Number(width);
  if (!Number.isFinite(n) || n <= 0) return 1200;
  for (const w of NEXT_IMAGE_WIDTHS) if (w >= n) return w;
  return 1080;
}

/**
 * Route configured remote partner/vault card thumbnails through Next's /_next/image
 * resizer (AVIF/WebP at card width instead of raw 130KB+ TripAdvisor JPEGs or
 * 640px Supabase renditions). Matches images.remotePatterns in next.config.js.
 */
export function optimizePartnerThumbSrc(src, { width = 1200, quality = 75 } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s || !/^https:\/\//i.test(s)) return src;
  let u;
  try { u = new URL(s); } catch { return src; }
  const host = u.hostname.toLowerCase();
  const isSupabaseRender = host.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/render/image/public/");
  if (!OPTIMIZABLE_PARTNER_HOST_RE.test(host) && !isSupabaseRender) return src;
  const w = snapWidth(width);
  const q = Number.isFinite(Number(quality)) && Number(quality) > 0 ? Math.min(100, Math.round(Number(quality))) : 70;
  return `/_next/image?url=${encodeURIComponent(s)}&w=${w}&q=${q}`;
}

export function upgradePartnerImageUrl(src) {
  const value = typeof src === "string" ? src.trim() : "";
  if (!value) return src;
  const splice = value.match(SPLICE_RX);
  if (splice) {
    const width = Number(splice[2]);
    const height = Number(splice[3]);
    if (width >= 720 && height >= 480 && width !== height) return value;
    return splice[1] + PARTNER_SPLICE_SIZE + splice[4];
  }
  try {
    const url = new URL(value);
    if (!DYNAMIC_HOST_RX.test(url.hostname) || !PHOTO_O_RX.test(url.pathname)) return value;
    const width = Number(url.searchParams.get("w") || 0);
    const height = Number(url.searchParams.get("h") || 0);
    const square = width > 0 && height > 0 && width === height;
    if ((width > 0 && width < PARTNER_DYNAMIC_WIDTH) || square) {
      url.searchParams.set("w", String(PARTNER_DYNAMIC_WIDTH));
      url.searchParams.delete("h");
      if (!url.searchParams.get("s")) url.searchParams.set("s", "1");
      return url.toString();
    }
  } catch { /* keep the original URL */ }
  return value;
}
