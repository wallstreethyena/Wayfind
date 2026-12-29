// Ticketmaster Discovery serves two kinds of image URL:
//   /dam/a/  event-specific art
//   /dam/c/  generic classification fallback (a football, a theatre mask, …)
//
// The live-poster path already refuses /dam/c/ (lib/livePosterCandidate.js).
// City event cards did not: fromTicketmaster picked the smallest 16:9 URL
// with no check, so 59 live cards on 42 city pages showed 12 generic
// fallbacks (audit 2026-12-27). A card with no real photo shows the designed
// no-photo tile (lib/eventPlaceholder.js), never a category stock picture.
//
// Pure module: no fetch, no env. The poster helper is the one /dam/c/ test.

import { isPlaceholderTmUrl } from "./livePosterCandidate.js";

export { isPlaceholderTmUrl };

export function usableTicketmasterImages(images) {
  return (Array.isArray(images) ? images : []).filter((image) => (
    image && typeof image.url === "string" && image.url && !isPlaceholderTmUrl(image.url)
  ));
}

// Same size rules as app/api/events/route.js fromTicketmaster: smallest 16:9
// that still covers the hero slot, smallest 16:9 that covers the card thumb.
// /dam/c/ rows never enter the pick, so an event whose only art is the
// classification fallback leaves image/thumb null and the card paints the tile.
export function pickTicketmasterFeedImages(images) {
  const usable = usableTicketmasterImages(images);
  let image = null;
  let thumb = null;
  if (usable.length) {
    const HERO_MIN_W = 1024;
    const wide = usable.filter((i) => i.ratio === "16_9").sort((a, b) => (a.width || 0) - (b.width || 0));
    image = (wide.find((i) => (i.width || 0) >= HERO_MIN_W) || wide[wide.length - 1] || usable[0]).url;
    const THUMB_MIN_W = 320;
    thumb = (wide.find((i) => (i.width || 0) >= THUMB_MIN_W) || wide[0] || null)?.url || image;
  }
  const imageVariants = [];
  if (usable.length) {
    const KEEP_RATIOS = new Set(["16_9", "3_2", "4_3"]);
    const byUrl = new Map();
    for (const i of usable) {
      if (!i || !i.url || !KEEP_RATIOS.has(i.ratio)) continue;
      if (!byUrl.has(i.url)) byUrl.set(i.url, { url: i.url, ratio: i.ratio, width: i.width || 0, height: i.height || 0 });
    }
    imageVariants.push(...Array.from(byUrl.values()).slice(0, 8));
  }
  return { image, thumb: thumb || image, imageVariants };
}

// Detail resolve historically preferred the widest 16:9. Keep that order;
// only drop /dam/c/ so a real /dam/a/ photo still wins when both exist.
export function pickTicketmasterDetailImage(images) {
  const usable = usableTicketmasterImages(images);
  if (!usable.length) return null;
  const wide = usable.filter((i) => i.ratio === "16_9").sort((a, b) => (b.width || 0) - (a.width || 0));
  return (wide[0] || usable[0]).url;
}

// Cached feeds keep Ticketmaster rows for up to 21 days (30 stale). Strip
// /dam/c/ on the way out so a payload written before this rule still paints
// the tile, without waiting for the cache to expire.
export function stripPlaceholderTicketmasterImages(event) {
  if (!event || typeof event !== "object") return event;
  const imageBad = isPlaceholderTmUrl(event.image);
  const thumbBad = isPlaceholderTmUrl(event.thumb);
  const variants = Array.isArray(event.imageVariants)
    ? event.imageVariants.filter((variant) => variant && !isPlaceholderTmUrl(variant.url))
    : event.imageVariants;
  const variantsChanged = Array.isArray(event.imageVariants) && variants.length !== event.imageVariants.length;
  if (!imageBad && !thumbBad && !variantsChanged) return event;
  const image = imageBad ? null : (event.image || null);
  const thumb = thumbBad ? image : (event.thumb || image);
  return { ...event, image, thumb, imageVariants: variants };
}
