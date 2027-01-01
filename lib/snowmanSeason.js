// The snowman's season (owner 2026-12-22: "can you add the snow man animation
// here on wayfind also?"). The snowman visits the home page and the Christmas
// pages from Dec 1, and is gone at 2027-01-01 00:00 ET (owner, that morning:
// "remove the christmas themed things globally ... christmas is over").
//
// It is a winter character, not a Christmas one, so it outlives the red
// Christmas backdrop (lib/christmasBackdrop.js ends Dec 26) through Dec 31. The check runs in the browser after load
// (app/components/SnowmanVisitLoader.js), so cached HTML never keeps it past
// the end instant and there is no server output to go stale.
//
// December and January are EST (UTC-5). These two constants are the only dates;
// snowmanSeasonActive() is the only comparison. Next season: move both by a year.

export const SNOWMAN_STARTS_AT = "2026-12-01T00:00:00-05:00";
export const SNOWMAN_ENDS_AT = "2027-01-01T00:00:00-05:00";
export const SNOWMAN_STARTS_AT_MS = Date.parse(SNOWMAN_STARTS_AT);
export const SNOWMAN_ENDS_AT_MS = Date.parse(SNOWMAN_ENDS_AT);

if (!Number.isFinite(SNOWMAN_STARTS_AT_MS) || !Number.isFinite(SNOWMAN_ENDS_AT_MS) || SNOWMAN_STARTS_AT_MS >= SNOWMAN_ENDS_AT_MS) {
  throw new Error("snowman season constants are invalid: " + SNOWMAN_STARTS_AT + " to " + SNOWMAN_ENDS_AT);
}

export function snowmanSeasonActive(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Number.isFinite(t) && t >= SNOWMAN_STARTS_AT_MS && t < SNOWMAN_ENDS_AT_MS;
}
