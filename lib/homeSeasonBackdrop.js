// The home page's seasonal background clock (owner 2026-12-29, voice call):
// "make sure that we got that [fireworks] background in there with the
// animations and the firework, make it look super cool for the New Year's",
// "the fireworks is going to last until January 1st and then goes away", then
// "I want the background to switch to the Valentine's page".
//
// Two windows, back to back, then nothing:
//   nye         2026-12-26 00:00 ET up to 2027-01-02 00:00 ET (through Jan 1)
//   valentines  2027-01-02 00:00 ET up to 2027-02-15 00:00 ET (through Feb 14)
// The New Year's window starts at the exact instant the red Christmas backdrop
// ends (lib/christmasBackdrop.js CHRISTMAS_BG_ENDS_AT), so the home page is
// never double themed. scripts/test-home-season-backdrop.mjs locks that.
//
// The check runs in the browser after the page loads
// (app/components/HomeSeasonBackdropLoader.js), so cached HTML can never show
// the wrong season and there is no server output to go stale. A tab left open
// switches on the boundary instant without a reload.
//
// December, January and February are EST (UTC-5). These constants are the only
// dates; homeSeasonAt() is the only comparison. Next season: move them by a
// year. Tiny on purpose: the loader that imports this ships on the homepage.

export const HOME_NYE_STARTS_AT = "2026-12-26T00:00:00-05:00";
export const HOME_NYE_ENDS_AT = "2027-01-02T00:00:00-05:00";
export const HOME_VALENTINES_STARTS_AT = HOME_NYE_ENDS_AT;
export const HOME_VALENTINES_ENDS_AT = "2027-02-15T00:00:00-05:00";

export const HOME_SEASONS = Object.freeze([
  Object.freeze({ id: "nye", startMs: Date.parse(HOME_NYE_STARTS_AT), endMs: Date.parse(HOME_NYE_ENDS_AT) }),
  Object.freeze({ id: "valentines", startMs: Date.parse(HOME_VALENTINES_STARTS_AT), endMs: Date.parse(HOME_VALENTINES_ENDS_AT) }),
]);

for (const s of HOME_SEASONS) {
  if (!Number.isFinite(s.startMs) || !Number.isFinite(s.endMs) || s.startMs >= s.endMs) {
    throw new Error("home season window is invalid: " + s.id);
  }
}

const ms = (now) => (now instanceof Date ? now.getTime() : typeof now === "number" ? now : new Date(now).getTime());

/** "nye", "valentines" or null for the instant `now` (Date, ms or string). */
export function homeSeasonAt(now = Date.now()) {
  const t = ms(now);
  if (!Number.isFinite(t)) return null;
  for (const s of HOME_SEASONS) if (t >= s.startMs && t < s.endMs) return s.id;
  return null;
}

/** The next instant after `now` where homeSeasonAt() changes, or null when none is left. */
export function nextHomeSeasonChangeMs(now = Date.now()) {
  const t = ms(now);
  if (!Number.isFinite(t)) return null;
  let next = null;
  for (const s of HOME_SEASONS) {
    for (const edge of [s.startMs, s.endMs]) if (edge > t && (next === null || edge < next)) next = edge;
  }
  return next;
}
