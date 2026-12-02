// Public place slugs stay stable even if a venue changes its display name.
const idsBySlug = new Map([
  ["lummus-park-miami-beach", "ChIJ--RbNpK02YgRuBwrQraWUZQ"],
]);
const slugsById = new Map(Array.from(idsBySlug, ([slug, id]) => [id, slug]));

export function placeSegment(id) {
  return slugsById.get(id) ?? id;
}

export function placeIdForSegment(segment) {
  return idsBySlug.get(segment) ?? segment;
}

export function placePath(id) {
  return "/places/" + encodeURIComponent(placeSegment(id));
}

export function placeRedirects() {
  return Array.from(slugsById.keys(), (id) => ({
    source: "/places/" + encodeURIComponent(id),
    destination: placePath(id),
    permanent: true,
  }));
}
