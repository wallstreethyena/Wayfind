// lib/trendingOpenNow.js — open-now gate for /trending-now.
//
// The homepage Trending Now poster already refuses a place servableNow can
// prove is wrong (published hours say closed, or a daylight-only type after
// sunset). The ranked page used to skip that check, then sort by rating, so a
// daytime place could lead at night. Hours are a filter only. They never add
// a score, a pin, or a paid boost. Ranking is never for sale.
import { servableNow } from "./daylight.js";
import { bucketForHour } from "./nowContext.js";

/**
 * Copy hours onto buzz picks by place_id. Town, name, and metro on the pick
 * are left as they arrived. A patch may carry those fields from inventory;
 * they are ignored so a coverage key can never replace the place's own town.
 */
export function attachBuzzHours(picks, patches) {
  const byId = new Map();
  for (const patch of Array.isArray(patches) ? patches : []) {
    if (patch && typeof patch.place_id === "string" && patch.place_id) byId.set(patch.place_id, patch);
  }
  return (Array.isArray(picks) ? picks : []).map((pick) => {
    if (!pick || typeof pick !== "object") return pick;
    const patch = byId.get(pick.place_id);
    if (!patch) return pick;
    const next = { ...pick };
    if (patch.oh && typeof patch.oh === "object" && !next.oh) next.oh = patch.oh;
    if (typeof patch.utcOffset === "number" && Number.isFinite(patch.utcOffset) && next.utcOffset == null) {
      next.utcOffset = patch.utcOffset;
    }
    const type = typeof patch.primaryType === "string" ? patch.primaryType.trim() : "";
    if (type && !next.primaryType && !next.primary_type) next.primaryType = type;
    return next;
  });
}

/**
 * Keep picks servableNow can defend. Proven closed is dropped, proven open
 * stays, unknown hours stay, daylight-only types drop after sunset. The
 * venue's own coordinates decide sunset; the reader's point is only the
 * fallback. `now` is the same instant the homepage passes in.
 */
export function filterBuzzOpenNow(picks, ctx) {
  const list = Array.isArray(picks) ? picks : [];
  const now = ctx && ctx.now != null ? ctx.now : Date.now();
  const fallbackLat = ctx && Number.isFinite(Number(ctx.lat)) ? Number(ctx.lat) : null;
  const fallbackLng = ctx && Number.isFinite(Number(ctx.lng)) ? Number(ctx.lng) : null;
  return list.filter((pick) => {
    if (!pick || typeof pick !== "object") return false;
    try {
      const primary = pick.primaryType || pick.primary_type || pick.category || "";
      const types = Array.isArray(pick.types) && pick.types.length ? pick.types : (primary ? [String(primary)] : []);
      const lat = Number.isFinite(Number(pick.lat)) ? Number(pick.lat) : fallbackLat;
      const lng = Number.isFinite(Number(pick.lng)) ? Number(pick.lng) : fallbackLng;
      return servableNow({ ...pick, primaryType: primary, types, lat, lng }, { lat, lng, now });
    } catch {
      return true;
    }
  });
}

/** Night keeps the hour order. Daytime stays on the rated default. */
export function trendingDefaultSort(hour) {
  return bucketForHour(hour) === "night" ? "hour" : "rated";
}

/**
 * Hour order is the array rankByHour already produced. Near and rated are
 * the visitor's manual choices. Anything else uses the rated key.
 */
export function orderTrendingRows(rows, sortBy, govKey) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  if (sortBy === "hour") return list;
  if (sortBy === "near") {
    list.sort((a, b) => (a.distance_mi ?? 1e12) - (b.distance_mi ?? 1e12));
    return list;
  }
  const key = typeof govKey === "function" ? govKey : () => 0;
  list.sort((a, b) => key(b) - key(a));
  return list;
}
