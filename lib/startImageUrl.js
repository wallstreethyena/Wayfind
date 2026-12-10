// Optimize local static raster photos on /start through Next's image optimizer
// (WebP/AVIF at card width instead of raw 1280x853 JPEGs). Remote URLs, SVGs,
// /api/ routes and already-optimized /_next/ URLs pass through unchanged.
const LOCAL_RASTER_RE = /^\/(?!\/|_next\/|api\/)[^?#]+\.(?:jpe?g|png|webp)(?:[?#].*)?$/i;

export function optimizeLocalPhotoSrc(src, { width = 640, quality = 75 } = {}) {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s || !LOCAL_RASTER_RE.test(s)) return s;
  const w = Number.isFinite(Number(width)) && Number(width) > 0 ? Math.round(Number(width)) : 640;
  const q = Number.isFinite(Number(quality)) && Number(quality) > 0 ? Math.min(100, Math.round(Number(quality))) : 75;
  return `/_next/image?url=${encodeURIComponent(s)}&w=${w}&q=${q}`;
}
