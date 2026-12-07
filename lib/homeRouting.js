// lib/homeRouting.js — which homepage a request for "/" gets. PURE (no Next).
//
// Owner 2026-12-07 ("All 5 approved", item 3: the insider tips homepage goes
// live). The selling homepage (app/start, built from the insider tips mockup:
// this weekend's bookable picks with prices and ticket buttons, the weekly
// email, insider tips, Christmas tickets) is what a visitor ARRIVING at
// gowayfind.com sees: Google, Instagram, an ad, a typed address.
//
// The full interactive app (app/page.js + app/home.js: map, search, rails,
// sign in) is NOT removed. It stays at "/" for everyone already inside it, so
// nothing a current reader relies on breaks:
//   - a query with app state ("/?q=", "/?code=" sign-in returns, "/?near=", share
//     links, debug) gets the app; campaign tags alone keep the selling homepage;
//   - a click from another gowayfind.com page (the logo, Back to a page that
//     was itself the app, the "Explore the full map" button) carries a
//     same-origin Referer (next.config Referrer-Policy is
//     strict-origin-when-cross-origin), so it gets the app;
//   - Next client navigation and prefetch (RSC requests) get the app;
//   - a reader who chose the app ("Explore the full map" sets HOME_APP_COOKIE)
//     keeps getting it for 30 days, even from a home screen icon.
// Everyone else is rewritten (same URL, no redirect) to /start.
export const HOME_START_PATH = "/start";
export const HOME_APP_COOKIE = "wf_app";
export const HOME_APP_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const OWN_HOSTS = /^(?:www\.)?gowayfind\.com$|\.vercel\.app$|^localhost$|^127\.0\.0\.1$/i;

const ATTRIBUTION_KEYS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "utm_id", "utm_source_platform", "utm_creative_format", "utm_marketing_tactic",
  "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "ttclid",
]);

function hasAppQuery(search) {
  if (!search || search === "?") return false;
  const keys = [...new URLSearchParams(search).keys()];
  return keys.length === 0 || keys.some((key) => !ATTRIBUTION_KEYS.has(key.toLowerCase()));
}

function hostOf(url) {
  try { return new URL(String(url)).hostname; } catch { return ""; }
}

/**
 * @param {{ pathname: string, search?: string, referer?: string|null, host?: string|null,
 *           rsc?: boolean, prefetch?: boolean, appCookie?: string|null, method?: string }} r
 * @returns {"start"|"app"}
 */
export function homeFor(r) {
  if (!r || r.pathname !== "/") return "app";
  if (r.method && r.method !== "GET" && r.method !== "HEAD") return "app";
  if (hasAppQuery(r.search)) return "app";
  if (r.rsc || r.prefetch) return "app";
  if (r.appCookie === "1") return "app";
  const from = hostOf(r.referer || "");
  if (from && (OWN_HOSTS.test(from) || (r.host && from.toLowerCase() === String(r.host).toLowerCase().split(":")[0]))) return "app";
  return "start";
}
