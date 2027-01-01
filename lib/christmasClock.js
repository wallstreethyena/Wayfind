// When Christmas ends on Wayfind: the ONE date. Its own tiny module so the home
// page can ask it without carrying the backdrop's drawings in its first load.
// The backdrop (lib/christmasBackdrop.js) re-exports all of this.
export const CHRISTMAS_BG_ENDS_AT = "2026-12-26T00:00:00-05:00";
export const CHRISTMAS_BG_ENDS_AT_MS = Date.parse(CHRISTMAS_BG_ENDS_AT);

if (!Number.isFinite(CHRISTMAS_BG_ENDS_AT_MS)) {
  throw new Error("CHRISTMAS_BG_ENDS_AT is not a valid timestamp: " + CHRISTMAS_BG_ENDS_AT);
}

export function christmasBackdropActive(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Number.isFinite(t) && t < CHRISTMAS_BG_ENDS_AT_MS;
}

/** The same end by Eastern calendar day ("YYYY-MM-DD"), for server HTML that links or names the season. */
export function christmasSeasonOver(today) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(today || "")) && today >= CHRISTMAS_BG_ENDS_AT.slice(0, 10);
}
