// lib/apiGuard.js — same-origin gate + best-effort per-IP rate limit for the PAID
// API routes. This is the code half of the cost-leak fix (the $735 Google Places
// incident): every paid proxy (/api/places/search, /api/fsq/search, and the
// Anthropic routes) was a public, unauthenticated endpoint any scraper could
// iterate with novel params to bill real money. Two independent layers, each
// designed to NEVER block a legitimate user:
//
//   1) SAME-ORIGIN GATE (stateless, reliable). Modern browsers send
//      `Sec-Fetch-Site: same-origin` on every same-origin fetch and curl/scrapers
//      do not — so we allow same-origin/same-site and reject the rest, with a
//      Referer/Origin fallback for older clients that predate Sec-Fetch-Site. An
//      optional `x-wf-internal` secret lets our OWN server-to-server (SSR) calls
//      through.
//   2) BEST-EFFORT PER-IP RATE LIMIT (in-memory, per-lambda). A soft cap on burst
//      abuse from one IP — NOT a hard guarantee (serverless lambdas are many and
//      cold-start often). The real hard backstop remains the owner's Google/
//      Anthropic daily QUOTA CAPS in the provider consoles.
//
// Returns the Web-standard Response so it's runtime-agnostic and unit-testable
// (scripts/test-api-guard.mjs) without importing next/server.

const SITE = /^https?:\/\/(www\.)?gowayfind\.com(?:[:/]|$)/i;

const hget = (h, k) =>
  (h && typeof h.get === "function" ? h.get(k) : h ? h[k] : null) || "";

// True for a legitimate same-origin browser fetch; false for curl/scraper/cross-site.
export function isSameOrigin(headers) {
  const sfs = String(hget(headers, "sec-fetch-site")).toLowerCase();
  if (sfs) return sfs === "same-origin" || sfs === "same-site"; // modern browsers: reliable
  // Older clients omit Sec-Fetch-Site — a same-origin GET still sends Referer, a
  // same-origin POST sends Origin. Trust those; reject when there is no signal at all.
  const ref = hget(headers, "referer") || hget(headers, "origin");
  return ref ? SITE.test(ref) : false;
}

// True only for a request a PAGE originated and a Google photo purchase may follow
// (app/api/photo/route.js). Every legitimate purchase is a JS fetch() from
// lib/photoAnswers.js, which modern browsers tag `Sec-Fetch-Site: same-origin`.
// Older Safari omits that header, so lib/photoAnswers.js also sends
// `x-wayfind-photo-surface`; it only counts when Sec-Fetch-Site is ABSENT, so a
// cross-site request can never launder itself with the custom header. Referer is
// deliberately NOT accepted here (curl can set it; the header form can too, but
// neither is a spend credential: this only removes casual scripted spend, the
// 10,000 cap stays the hard stop).
export function creditedRequest(headers) {
  const sfs = String(hget(headers, "sec-fetch-site")).toLowerCase();
  if (sfs) return sfs === "same-origin" || sfs === "same-site";
  return !!hget(headers, "x-wayfind-photo-surface");
}

// ── OPERATOR DIAGNOSTICS: the request SHAPE, never the credential ────────────
//
// 2026-09-06. Two routes ship a diagnostic that authenticates a NON-BROWSER
// operator with a Bearer CRON_SECRET, and both were unreachable: middleware
// matched the path, guardPaidRoute demanded browser-origin evidence, and
// curl (which sends no Sec-Fetch-Site, Referer or Origin) was denied 403
// "forbidden" BEFORE the route's own auth ever ran. The token was never read.
//
// Measured on production the same day:
//   curl -H "Authorization: Bearer …" …/api/fsq/search?probe=1  -> 403 forbidden
//   the identical request from a same-origin page context        -> 401 unauthorized
// The second proves the only obstacle was this layer, not the credential.
//
//   /api/fsq/search      matched, not rateLimitOnly -> operator probe UNREACHABLE
//   /api/ta/place        matched, not rateLimitOnly -> operator probe UNREACHABLE
//   /api/sources/compare not matched                -> reachable, which is why
//                                                      nobody noticed
//
// THE FIX RECOGNISES THE SHAPE, NOT THE SECRET. Middleware must not validate
// CRON_SECRET: that would duplicate the authentication contract across two
// layers, and two copies of an auth rule drift. So the exact diagnostic
// request shape joins the EXISTING rateLimitOnly population — the same
// mechanism NAV_302_ROUTES and IMAGE_ROUTES already use for legitimate callers
// that cannot carry browser-origin headers. The same-origin block is skipped;
// the per-IP rate limit is KEPT; and the route's own Bearer check remains the
// only authority on 401 vs success.
//
// Consequences, each asserted in scripts/test-api-guard.mjs:
//   curl with no/wrong token  -> reaches the route -> 401 unauthorized (not 403)
//   curl with a valid token   -> reaches the diagnostic
//   ordinary /api/fsq/search?q=… from curl or cross-site -> still 403
//   a diagnostic burst from one IP -> still 429
//
// Both diagnostics are FIXED and BOUNDED — neither accepts a caller-supplied
// query, radius or limit — so an unauthenticated caller reaching them can only
// be told 401. `x-wf-internal` is deliberately untouched: that is the
// server-to-server role, a different thing from an operator at a terminal.
export const OPERATOR_DIAGNOSTICS = Object.freeze({
  "/api/fsq/search": "1",  // ?probe=1 — Foursquare provider health
  "/api/ta/place": "2",    // ?probe=2 — Tripadvisor contribution census
});

/**
 * Is this the EXACT operator-diagnostic shape for its path?
 * Exact match on the probe value, so /api/fsq/search?probe=2 (not a thing) and
 * every ordinary search request keep the full same-origin guard.
 * @param {string} path
 * @param {URLSearchParams|{get:(k:string)=>string|null}} searchParams
 */
export function isOperatorDiagnostic(path, searchParams) {
  const want = OPERATOR_DIAGNOSTICS[String(path || "")];
  if (!want) return false;
  const got = searchParams && typeof searchParams.get === "function" ? searchParams.get("probe") : null;
  return String(got) === want;
}

// ── best-effort per-IP sliding window ────────────────────────────────────────
const HITS = new Map();
export const RL_LIMIT = 120; // generous: a real browsing session fires far fewer
export const RL_WINDOW_MS = 60_000;
const RL_MAX_KEYS = 8000; // memory cap for the counter map

export function rateLimitHit(ip, now) {
  if (!ip) return false; // unknown IP → don't rate-limit (the origin gate still applies)
  const t = typeof now === "number" ? now : Date.now();
  const arr = (HITS.get(ip) || []).filter((x) => t - x < RL_WINDOW_MS);
  arr.push(t);
  HITS.set(ip, arr);
  if (HITS.size > RL_MAX_KEYS) HITS.clear(); // crude flush; correctness over precision
  return arr.length > RL_LIMIT;
}

// A tighter, separate per-IP window for one route (opts.routeLimit). Used by
// /api/maps/apple-budget: each call can reserve Apple units against one daily
// ceiling, so the general 120/min would let one IP drain the day in minutes.
const ROUTE_HITS = new Map();
export const APPLE_BUDGET_RL = Object.freeze({ key: "apple-budget", limit: 10 });
// Christmas plan votes: voter tokens are free to mint, so votes get their own
// tight per-IP window (20/min) on top of the general limit.
export const PLAN_VOTES_RL = Object.freeze({ key: "plan-votes", limit: 20 });
// Weekly email signup: a person signs up once; 5 a minute per IP is generous.
export const NEWSLETTER_RL = Object.freeze({ key: "newsletter", limit: 5 });
// "Email me this plan" (re-engagement): its OWN bucket, same 5/min shape, so a
// newsletter signup and a plan email from one IP never spend each other's budget.
export const REENGAGE_EMAIL_RL = Object.freeze({ key: "reengage-email", limit: 5 });
// "Get alerts" on event pages (2026-12-04): its own bucket. A reader turns on a
// few events in a row; 8 a minute per IP is generous and stops a form flood.
export const EVENT_ALERTS_RL = Object.freeze({ key: "event-alerts", limit: 8 });
// Outcome loop impressions: one batched beacon per shown set. 30 a minute
// per IP is generous for a person and stops a script filling the table.
export const RECS_RL = Object.freeze({ key: "recs", limit: 30 });
// Re-engagement push (PR 2): saving a subscription is one tap a visitor makes once, so
// 5 a minute per IP; the signal route is called by the page a few times a visit, so 30.
// Each has its own bucket, so neither spends the other's budget or the email budget.
export const REENGAGE_PUSH_RL = Object.freeze({ key: "reengage-push", limit: 5 });
export const REENGAGE_SIGNAL_RL = Object.freeze({ key: "reengage-signal", limit: 30 });

export function routeRateLimitHit(key, ip, limit, now) {
  if (!ip || !key || !(limit > 0)) return false;
  const t = typeof now === "number" ? now : Date.now();
  const k = `${key}|${ip}`;
  const arr = (ROUTE_HITS.get(k) || []).filter((x) => t - x < RL_WINDOW_MS);
  arr.push(t);
  ROUTE_HITS.set(k, arr);
  if (ROUTE_HITS.size > RL_MAX_KEYS) ROUTE_HITS.clear();
  return arr.length > limit;
}

function clientIp(headers) {
  const xff = hget(headers, "x-forwarded-for");
  return (xff.split(",")[0] || hget(headers, "x-real-ip") || "").trim();
}

/**
 * Guard a PAID API route. Returns a Response to short-circuit, or null to proceed.
 * @param {Request} req
 * @param {object} [opts]  { internalSecret?: string } — if set and it matches the
 *   `x-wf-internal` header, the request bypasses both layers (our own SSR calls).
 *   { rateLimitOnly?: boolean } — skip the same-origin BLOCK, keep the per-IP rate
 *   limit. For GET-302 navigations (e.g. /api/viator/go): a same-origin 403 would break a
 *   legitimate click-through in browsers that strip both Sec-Fetch-Site AND Referer,
 *   so we cap burst abuse without risking the user's redirect.
 */
export function guardPaidRoute(req, opts = {}) {
  const h = req && req.headers;
  const deny = (status, error) =>
    new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json" } });
  if (opts.internalSecret) {
    const tok = hget(h, "x-wf-internal");
    if (tok && tok === opts.internalSecret) return null; // trusted internal caller
  }
  if (!opts.rateLimitOnly && !isSameOrigin(h)) return deny(403, "forbidden");
  if (rateLimitHit(clientIp(h))) return deny(429, "rate limited");
  const rl = opts.routeLimit;
  if (rl && routeRateLimitHit(rl.key, clientIp(h), rl.limit)) return deny(429, "rate limited");
  return null;
}
