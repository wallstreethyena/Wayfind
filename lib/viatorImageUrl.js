// lib/viatorImageUrl.js — PURE, zero imports. One place to pick and upgrade
// Viator / Tripadvisor photo URLs so cards never paint a 400 by 400 thumbnail
// stretched across a wide rail.
//
// Tripadvisor's attractions-splice-spp-400x400 path 301s to a square 400 pixel
// crop. The same asset is available as a 3:2 landscape at 720 by 480 through
// attractions-splice-spp-720x480 (verified HTTP 200, then a 301 to
// dynamic-media-cdn with w=720). A splice path for 1200 by 800 returns 404.
// When a URL is already on dynamic-media-cdn with w/h query params, we can
// request 1200 by 800 directly (verified HTTP 200 on the Christmas light tours;
// a smaller original simply comes back at its native size).

export const VIATOR_LANDSCAPE_WIDTH = 720;
export const VIATOR_LANDSCAPE_HEIGHT = 480;
export const VIATOR_SHARP_WIDTH = 1200;
export const VIATOR_SHARP_HEIGHT = 800;

const SPLICE_SIZE_RX = /attractions-splice-spp-\d+x\d+/i;
const SMALL_SPLICE_RX = /attractions-splice-spp-(?:72x72|102x102|118x118|135x90|180x120|360x240|400x400|480x320|554x400|672x448)\b/i;
const DYNAMIC_HOST_RX = /dynamic-media-cdn\.tripadvisor\.com/i;
const VIATOR_HOST_RX = /(?:media-cdn|dynamic-media-cdn)\.tripadvisor\.com|media\.tacdn\.com|cache-graphicslib\.viator\.com/i;

export function isViatorImageUrl(url) {
  return VIATOR_HOST_RX.test(String(url || ""));
}

/** Rewrite a cached or snapshot Viator URL to the sharpest landscape we can request without a network hop. */
export function upgradeViatorImageUrl(url) {
  const src = String(url || "").trim();
  if (!src || !isViatorImageUrl(src)) return src;
  // Already on the dynamic CDN with an explicit size: ask for 1200 by 800.
  if (DYNAMIC_HOST_RX.test(src) && /[?&]w=\d+/i.test(src)) {
    let out = src.replace(/([?&]w=)\d+/i, "$1" + VIATOR_SHARP_WIDTH);
    if (/[?&]h=\d+/i.test(out)) out = out.replace(/([?&]h=)\d+/i, "$1" + VIATOR_SHARP_HEIGHT);
    else out += (out.includes("?") ? "&" : "?") + "h=" + VIATOR_SHARP_HEIGHT;
    return out;
  }
  // Splice paths: 720 by 480 is the largest size that 301s reliably. Leave an
  // already large splice path alone.
  if (SMALL_SPLICE_RX.test(src) || /attractions-splice-spp-400x400/i.test(src)) {
    return src.replace(SPLICE_SIZE_RX, "attractions-splice-spp-" + VIATOR_LANDSCAPE_WIDTH + "x" + VIATOR_LANDSCAPE_HEIGHT);
  }
  return src;
}

/** Width and height to pin on a card photo after upgradeViatorImageUrl. */
export function viatorPhotoSize(url) {
  const src = String(url || "");
  if (DYNAMIC_HOST_RX.test(src) && new RegExp("[?&]w=" + VIATOR_SHARP_WIDTH + "\\b", "i").test(src)) {
    return { width: VIATOR_SHARP_WIDTH, height: VIATOR_SHARP_HEIGHT };
  }
  return { width: VIATOR_LANDSCAPE_WIDTH, height: VIATOR_LANDSCAPE_HEIGHT };
}

export function viatorPhotoMeta(url) {
  const src = upgradeViatorImageUrl(url);
  return { src, ...viatorPhotoSize(src) };
}

/** Pick the crispest landscape variant from a Viator product images array, then upgrade the URL. */
export function pickViatorImageVariant(imagesOrVariants) {
  let variants = [];
  const input = Array.isArray(imagesOrVariants) ? imagesOrVariants : [];
  if (input.some((x) => x && Array.isArray(x.variants))) {
    variants = input.flatMap((image) => Array.isArray(image?.variants) ? image.variants : []);
    const direct = input.find((image) => image && typeof image.url === "string" && image.url);
    if (direct) variants = variants.concat([{ url: direct.url, width: Number(direct.width) || 0 }]);
  } else {
    variants = input;
  }
  const list = variants.filter((v) => v && typeof v.url === "string" && v.url);
  if (!list.length) return null;
  const scored = list.map((v) => ({ url: v.url, width: Number(v.width) || 0 }));
  const preferred = scored.filter((v) => v.width >= VIATOR_SHARP_WIDTH).sort((a, b) => b.width - a.width)[0]
    || scored.filter((v) => v.width >= VIATOR_LANDSCAPE_WIDTH).sort((a, b) => b.width - a.width)[0]
    || scored.slice().sort((a, b) => b.width - a.width)[0];
  return preferred ? upgradeViatorImageUrl(preferred.url) : null;
}

export const VIATOR_IMAGE_PREFIX_720 = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/";
