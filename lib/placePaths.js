// Public place slugs stay stable even if a venue changes its display name.
// Full deterministic slug map is generated from in-repo durable Atlas + GUIDES
// data by scripts/gen-place-slugs.mjs (pure JS, zero fs/env imports).
import { PLACE_SLUGS_RAW } from "./placeSlugs.generated.js";

// Pinned edge redirects emitted by next.config.js (kept small and bounded so
// Vercel's route-table limit is never approached; all other ChIJ -> slug
// permanent 308 redirects are handled scalably in app/places/[id]/page.js).
const EDGE_REDIRECT_IDS = Object.freeze([
  "ChIJ--RbNpK02YgRuBwrQraWUZQ",
]);

const idsBySlug = new Map();
const slugsById = new Map();
for (const line of String(PLACE_SLUGS_RAW || "").split("\n")) {
  if (!line) continue;
  const sep = line.indexOf("|");
  if (sep <= 0) continue;
  const slug = line.slice(0, sep);
  const id = line.slice(sep + 1);
  if (!slug || !id || idsBySlug.has(slug) || slugsById.has(id)) continue;
  idsBySlug.set(slug, id);
  slugsById.set(id, slug);
}

export function placeSegment(id) {
  return slugsById.get(id) ?? id;
}

export function placeIdForSegment(segment) {
  return idsBySlug.get(segment) ?? segment;
}

export function placePath(id) {
  return "/places/" + encodeURIComponent(placeSegment(id));
}

export function hasCleanPlaceSlug(id) {
  return slugsById.has(id);
}

export function placeSlugCount() {
  return slugsById.size;
}

export function placeRedirects() {
  return EDGE_REDIRECT_IDS.filter((id) => slugsById.has(id)).map((id) => ({
    source: "/places/" + encodeURIComponent(id),
    destination: placePath(id),
    permanent: true,
  }));
}

export function allPlaceRedirects() {
  return Array.from(slugsById.keys(), (id) => ({
    source: "/places/" + encodeURIComponent(id),
    destination: placePath(id),
    permanent: true,
  }));
}
