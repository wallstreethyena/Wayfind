// The URL on the guide hero <img> is the URL the browser preloads.
// Reviewed originals run up to about 580KB. On a phone the photo sits below
// the headline (GUIDE_MOBILE_STYLES in EditorialStandard.js), so a high
// priority fetch of the original competes with the CSS that headline needs.
// scripts/build-guide-hero-lcp.mjs writes a 1200px WebP when that is smaller
// and records it here. The reviewed file stays the source of truth.
import { GUIDE_HERO_LCP } from "./guideHeroLcpManifest.js";

export const GUIDE_HERO_LCP_WIDTH = 1200;
// A derivative above this still crowds a slow phone. The builder lowers
// quality until it fits, and the guard refuses anything larger.
export const GUIDE_HERO_LCP_MAX_BYTES = 160 * 1024;

export function guideHeroLcpPath(src) {
  if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//") || src.includes("..")) return null;
  let hash = 2166136261;
  for (let i = 0; i < src.length; i++) hash = Math.imul(hash ^ src.charCodeAt(i), 16777619);
  const stem = src
    .replace(/^\//, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 72);
  if (!stem) return null;
  return `/guides/lcp/${stem}-${(hash >>> 0).toString(36)}.webp`;
}

// The bytes the <img> should name. Unknown or already-small heroes stay on
// their reviewed URL so a missing derivative can never blank the photo.
export function guideHeroDisplaySrc(src) {
  const hit = src && GUIDE_HERO_LCP[src];
  return hit && typeof hit.src === "string" && hit.src.startsWith("/guides/lcp/") ? hit.src : src;
}
