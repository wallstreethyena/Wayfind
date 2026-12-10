// Public place slugs stay stable even if a venue changes its display name.
// Full deterministic slug map is generated from in-repo durable Atlas + GUIDES
// + hermetic DB-only backfill seed by scripts/gen-place-slugs.mjs (pure JS,
// zero fs/env imports).
import { PLACE_SLUGS_RAW } from "./placeSlugs.generated.js";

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

// Emits all mapped ChIJ -> /places/{slug} permanent redirects into next.config.js
// (~1,092 entries, keeping total app redirects (~1,130) well below Vercel's 2,048 cap).
// Serving these at the edge guarantees a single clean Location header (<50ms 308)
// and avoids Next.js 15.5.29's ISR cold-MISS duplicate Location header behavior
// on permanentRedirect(); app/places/[id]/page.js still keeps permanentRedirect()
// as a runtime fallback.
export function placeRedirects() {
  return Array.from(slugsById.keys(), (id) => ({
    source: "/places/" + encodeURIComponent(id),
    destination: placePath(id),
    permanent: true,
  }));
}

export function allPlaceRedirects() {
  return placeRedirects();
}
