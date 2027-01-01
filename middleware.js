import { NextResponse } from "next/server";
import { homeFor, HOME_START_PATH, HOME_APP_COOKIE } from "./lib/homeRouting";
import { guardPaidRoute, isOperatorDiagnostic, APPLE_BUDGET_RL, PLAN_VOTES_RL, NEWSLETTER_RL, REENGAGE_EMAIL_RL, EVENT_ALERTS_RL, RECS_RL, REENGAGE_PUSH_RL, REENGAGE_SIGNAL_RL } from "./lib/apiGuard";

// Cost-leak fix (the $735 Google Places incident): these routes are public,
// unauthenticated proxies to METERED third-party APIs — Google Places
// (/api/places/search), Foursquare (/api/fsq/search), and Anthropic
// (/api/list/generate, /api/moment/picks, /api/insight, /api/blurbs,
// /api/hooks, /api/events/story). A scraper iterating novel params bills real money on every
// cache miss. This middleware runs BEFORE the route and applies one guard
// (same-origin + best-effort per-IP rate limit — see lib/apiGuard.js) so only
// legitimate same-origin browser calls reach the paid upstream. It never blocks
// a real user; the hard backstop remains the owner's provider quota caps.
//
// B2 (historical): the /api/eats/* routes this note described were removed
// 2026-08-26 with Uber Eats (owner directive; see lib/affiliates.js).
// Viator (2026-07-17 audit): /api/viator/tours is a same-origin XHR (app/home.js)
// that hits the metered Viator Partner API AND writes Supabase via service-role
// (persistOffer) — same amplification shape, so full guard. /api/viator/go is a
// GET 302 the browser navigates to (culture "Book this experience" links, card
// CTAs), so rate-limit only. Neither has a server-side
// (SSR) caller — home.js fetches /tours client-side, and /go is only ever a link
// the browser follows — so guarding them cannot break an SSR page.
//
// DELIBERATELY EXCLUDED: /api/events — it has a legitimate server-side (SSR)
// caller (app/events/[city]/[slug]/page.js) with no browser headers; gating it
// needs an internal-secret exemption (tracked follow-up), so it stays open here
// rather than risk breaking the event detail pages.
export const config = {
  matcher: [
    // The homepage (owner 2026-12-07, lib/homeRouting.js): arriving visitors
    // get the selling homepage (/start) at the same URL; readers already in
    // the app keep the app. A rewrite only, never a block or a redirect.
    // Direct external requests to /start are permanently redirected to "/"
    // before middleware via next.config.js redirects() so the internal rewrite
    // never loops.
    "/",
    // Free owned-library search: protect database reads from cross-site scraping.
    "/api/search",
    // Event page re-anchor (2026-10-22): the nearby picks and stays around the
    // point Apple verified for a provider venue. A free owned-inventory read from
    // a same-origin XHR (app/components/EventNearbyReanchor.js), no metered
    // upstream; same-origin + per-IP rate limit, exactly like /api/search.
    "/api/events/venue-nearby",
    // Plan my night (flag plan_my_night_v1, off unless preview query or
    // PLAN_MY_NIGHT_V1=1): a same-origin GET of owned places and curated events.
    // No metered upstream. The route itself 404s while the flag is off.
    "/api/plan-my-night",
    // Homepage "This week in Florida" fallback (2026-11-27): a same-origin GET
    // from app/components/ThisWeekEvents.js when the cached HTML had no events.
    // One cached Supabase read, no metered upstream; it can also mark "/" for
    // regeneration, so same-origin + per-IP rate limit keeps that bounded.
    "/api/events/this-week",
    // Opt-in nearby picks (2026-11-27): a same-origin POST of a rounded point,
    // free owned-inventory reads only (lib/nearbyPicksServe.js). Same-origin +
    // per-IP rate limit, like /api/events/venue-nearby.
    "/api/nearby-picks",
    // In-app feedback and recommendations write to the existing review inbox.
    "/api/feedback",
    // Community takes (2026-12-16, App Store guideline 1.2): posting goes through
    // the content filter, and reports hide a post and reach the team inbox. Each
    // route checks its own input (posting verifies the session); this adds
    // same-origin + per-IP limits.
    "/api/reviews/post",
    "/api/reviews/report",
    // Outcome loop impressions (2026-12-07): a same-origin beacon. The route
    // no-ops when the table is not there yet. This keeps the write off other sites.
    "/api/recs",
    // Memory layer (2026-12-07): a signed-in member reads only their own
    // recommendation outcomes. The route checks the session. Same-origin plus
    // the per-IP limit. Coordinates are not part of this request.
    "/api/memory/loved",
    // Log your visit / rewards read (2026-11-25): signed in members only, the
    // route verifies the session itself; this adds same-origin + per-IP limits.
    "/api/trip-log",
    // Live Trips (2026-11-27): signed-in members only, each route verifies the
    // session and membership itself; this adds same-origin + per-IP limits.
    "/api/trips/live",
    "/api/trips/live/:path*",
    // AI engine (2026-11-27): publish/unpublish community guides (an OpenAI
    // call per publish, capped per member), leaderboard name changes (OpenAI
    // moderation) and web push subscribe. Each route verifies the session
    // itself; this adds same-origin + per-IP limits.
    "/api/community-guides",
    "/api/leaderboard",
    "/api/push/web",
    // Private group ballots use their own capability/owner authorization too.
    "/api/group-plans/:path*",
    // Friend votes on a shared Christmas plan (anonymous voter token, service role write): same-origin + per-IP rate limit.
    "/api/christmas/plan-votes",
    // Same for a shared New Year's Eve plan (same table, same limit).
    "/api/new-years/plan-votes",
    // Weekly email signup (2026-11-27): a plain same-origin form post that
    // stores one address (sends nothing). Same-origin + a tight per-IP limit.
    "/api/newsletter/subscribe",
    // "Get alerts" on event pages (2026-12-04): a plain same-origin form post that
    // stores one address and may send ONE confirmation. Same-origin + its own
    // per-IP limit. The unsubscribe route stays OUT (mail apps one-click cross site).
    "/api/event-alerts/subscribe",
    // Re-engagement (PR 1): "email me this plan" sends one email through Resend,
    // so it gets the full same-origin guard plus the tight per-IP limit below.
    // The unsubscribe route is rate limit ONLY (RATE_LIMIT_ONLY_ROUTES): a mail
    // app's one click POST is cross-site by design and must not be blocked.
    "/api/reengage/email",
    "/api/reengage/unsubscribe",
    // "Open my plan" in the itinerary email: a GET-302 from a mail app, rate limit only.
    "/api/reengage/open",
    // The page's own same-origin POST that confirms a contact after that click:
    // full same-origin guard plus the per-IP limit.
    "/api/reengage/confirm",
    // Re-engagement push (PR 2): the page's own same-origin POSTs, one saving a push
    // subscription and one reporting a fact (a plan built, a hub page seen, a return
    // visit). Full same-origin guard plus a per-route per-IP limit each.
    "/api/reengage/push",
    "/api/reengage/signal",
    "/api/places/search",
    // Free Apple Maps pins: same-origin POST that reserves units against the
    // one daily Apple service-call ceiling (lib/applePlaceIds.js). Not a cost
    // gate (Apple's allowance is free); an abuse gate so a script cannot burn
    // the day's allowance and blank everyone's pins.
    "/api/maps/apple-budget",
    // List-to-map: a same-origin POST fanning a list's ids out into owned
    // inventory + stored Apple Place ID reads. DB-only; an anti-scraping gate.
    "/api/places/map/list",
    // Search box autocomplete + suggestion-detail proxies (2026-07-25 audit):
    // these used to be direct client->Google calls via the Maps JS library —
    // the one metered Places surface that bypassed this guard entirely. See
    // each route's header for the full story.
    "/api/places/autocomplete",
    "/api/places/details",
    "/api/fsq/search",
    "/api/list/generate",
    "/api/moment/picks",
    "/api/insight",
    "/api/blurbs",
    // Event detail editorial upgrade: provider-resolved evidence enters a
    // metered Anthropic call. Full same-origin + per-IP protection applies.
    "/api/events/story",
    // OpenAI copy features (2026-11-27, lib/openAiCopy.js): the itinerary
    // builder and the review quick take are metered model proxies.
    // Full same-origin + per-IP protection, like the other model routes.
    "/api/plan-my-day",
    "/api/reviews/summary",
    // Area trends (lib/localTrends.js): metered OpenAI search, same-origin only.
    // Off unless WAYFIND_LOCAL_TRENDS=on. Founder approval before that switch.
    "/api/trends/local",
    "/api/local/report",
    // Buzz hero (v6.56): metered Anthropic proxy for the trending why-line.
    "/api/buzz/why",
    // Vision card-photo scoring: metered Anthropic proxy — same-origin guarded.
    "/api/image-score",
    // Insider copy can call Anthropic on a cache miss when the feature is
    // enabled. Keep it behind the same browser-origin friction and burst cap
    // as every other model-backed customer route.
    "/api/insider",
    // Metered proxies that shipped OPEN (audit 2026-07-23): YouTube Data API
    // (100 quota units/call — quota-DoS) and TripAdvisor Terra (metered + a
    // service-role census under ?probe). Both are same-origin XHRs → full guard.
    "/api/youtube",
    "/api/ta/place",
    // Google Places media proxy (metered on cache-miss). Loaded via <img> incl.
    // cross-origin OG/share-preview crawlers, so it's rate-limit-only (below) —
    // a same-origin 403 would break shared-link images. Still needs a matcher
    // entry to get the per-IP rate limit (the actual cost guard).
    "/api/photo",
    // Verified booking products: /api/place-products is a same-origin POST (the
    // place-card booking gate, usePlaceProduct in app/home.js) reading
    // wf_place_products via the service role. ANTI-SCRAPING — keeps the verified
    // affiliate product catalog from being harvested off-origin.
    "/api/place-products",
    // 2026-09-02: /api/outbound/verdict fetches a THIRD-PARTY page on request
    // (the detail sheet's website-button content check). Same-origin POST +
    // per-IP rate limit so nobody uses Wayfind as a fetch proxy. Not a cost
    // gate — no metered upstream — an abuse gate.
    "/api/outbound/verdict",
    "/api/hooks",
    // Bo's Halloween ticket chat: a same-origin POST into the shared Anthropic
    // gate (lib/paidAi.js). Full same-origin + per-IP guard, like the other
    // model routes. A missing key returns the grounded fallback and spends nothing.
    "/api/bo-haunt",
    // October chatbot alias. Same handler as /api/bo-haunt, same guard.
    "/api/wayfind-haunt",
    // Santa's Christmas ticket chat: same gate as Bo (shared Anthropic gate in
    // lib/paidAi.js), full same-origin + per-IP guard.
    "/api/santa-chat",
    // Christmas ticket chat alias. Same handler as /api/santa-chat, same guard.
    "/api/wayfind-chat",
    // Finder brain alias of /api/santa. Same paid gate as the other chatbot routes.
    "/api/wayfind",
    // Insider-tips homepage mockup (2026-11-27, noindex preview): one capped Gemini
    // lane per question; same-origin + per-IP limit like the other AI routes.
    "/api/preview/insider-tips",
    // Reserve a table chat: same shared Anthropic gate as Santa (lib/paidAi.js),
    // full same-origin + per-IP guard. Signed in users only (the route verifies).
    "/api/reserve-chat",
    // Reserve concierge: same paid Anthropic proxy treatment as reserve-chat (shared gate, full same-origin + per-IP guard).
    "/api/reserve/concierge",
    // Reserve a table: unmetered, so per-IP rate limit only (RATE_LIMIT_ONLY_ROUTES below).
    // The POSTs (book, cancel, proposal, manage) also demand a same-origin JSON request inside
    // the route. slots is a public read with no sign in; manage is the restaurant dashboard,
    // opened from a private link, and its GET never changes anything.
    "/api/reserve/slots",
    "/api/reserve/book",
    "/api/reserve/cancel",
    "/api/reserve/proposal",
    "/api/reserve/manage",
    // Reserve v2: booking path, find a table, saved profile and history (each also checks sign in / the exact
    // Origin itself), and the OpenTable handoff GET-302 /api/reserve/go (a navigation: never same-origin blocked).
    "/api/reserve/path",
    "/api/reserve/find",
    "/api/reserve/profile",
    "/api/reserve/history",
    "/api/reserve/go",
    // Phone request Confirm. Rate limit only; the route checks Origin on POST.
    // The provider status callback stays off this list and checks its own signature.
    "/api/reserve/phone",
    // Supervised booking agent. Unmetered JSON, same treatment as book and cancel:
    // per-IP rate limit here, exact Origin check inside the route. Dark unless three switches are on.
    "/api/reserve/agent/start",
    "/api/reserve/agent/status",
    "/api/reserve/agent/cancel",
    "/api/reserve/agent/code",
    "/api/reserve/browser",
    "/api/viator/tours",
    // Explicit Thanksgiving browser search can call the existing Viator API.
    // Full origin and burst protection applies before any catalog/provider read.
    "/api/holidays/thanksgiving",
    // Intent-sheet curated enrichment: exact product artwork and commercial
    // metadata come from the metered Viator Partner API on cache misses.
    // Browser-only same-origin XHR, so apply the full request guard.
    "/api/viator/curated",
    "/api/viator/go",
    // Curator Boost: /api/signals/likes is a same-origin XHR (fetchMemberSignals
    // in app/home.js) that reads likes/events via the service role. No SSR caller,
    // so full same-origin guard — stops cross-site scraping of the aggregate.
    "/api/signals/likes",
    // Experiences v3: /api/experiences is a same-origin XHR (the Things-to-Do
    // rail in app/home.js) reading cached wf_experiences via the service role.
    // This is ANTI-SCRAPING, not a cost gate (no metered upstream — it's a
    // Supabase read); full same-origin guard keeps the affiliate catalog from
    // being harvested off our origin.
    "/api/experiences",
    "/api/florida-experiences",
    // UT deal rails: /api/deals is a same-origin XHR (the UTDealsRail in
    // app/home.js) reading wf_deals_ranked via the service role. ANTI-SCRAPING,
    // not a cost gate — keeps the affiliate deal catalog from being harvested.
    "/api/deals",
    // Lane B menu-partner rail: /api/partner/menu-offers is a same-origin XHR
    // (UnifiedBrowseCommerceRail in app/components/UnifiedBrowseCommerceRail.js)
    // reading the static, hand-verified MENU_PARTNER_OFFERS registry (no
    // metered upstream, no DB write — a read-only wf_inventory join at most).
    // ANTI-SCRAPING, same rule as /api/deals and /api/experiences right above:
    // this keeps the curated partner catalogue from being harvested off-origin.
    "/api/partner/menu-offers",
    // City unlock: /api/city/unlock is a same-origin POST that queues an
    // uncovered city for population (writes wf_city_requests). Same-origin
    // guarded so the demand/pull queue can't be poked cross-origin.
    "/api/city/unlock",
    // Place suggestions (v6.53): /api/place-suggestions is a same-origin POST
    // that writes wf_place_suggestions via the service role — the "suggest a
    // place for this list" flow in HookDetail.js. ANTI-SPAM, not a cost gate
    // (no metered upstream, just a Supabase insert) — same-origin + the per-IP
    // rate limit stop a script from queuing junk rows cross-origin; the
    // per-device daily cap in the route itself is the second layer.
    "/api/place-suggestions",
    // Beach Intelligence (§0): /api/beach/conditions is a same-origin XHR that
    // assembles keyless marine + UV + NWS-alert + tide data. ANTI-SCRAPING, not a
    // cost gate — every upstream is free — but the assembled view is ours.
    "/api/beach/conditions",
    "/api/beach/planning",
    // Live Picks v2: /api/events/demand is a same-origin XHR reading aggregated
    // first-party demand (event_open / tickets_out) from public.events via the
    // service role. ANTI-SCRAPING, not a cost gate — no metered upstream, it is
    // a Supabase read. Full same-origin guard keeps our own demand signal, the
    // one popularity number we actually own, from being harvested off-origin.
    "/api/events/demand",
    // Exploding Near You reads a commercially licensed, service-role-only
    // snapshot and returns a narrow controlled view. Browser-only same-origin
    // access keeps that derived catalogue from becoming a public bulk-export
    // endpoint while the ordinary homepage request continues unchanged.
    "/api/trends/nearby",
    // Florida Trending & Holiday Intelligence read endpoint (Gemini-monitored
    // cache + deterministic fallback). Same-origin + per-IP rate limit.
    "/api/intelligence/florida",
    // Commerce & partner redirect routes: GET-302 navigations that every schema-approved
    // money link resolves through. Matched to get the per-IP rate limit without the
    // same-origin block (NAV_302_ROUTES below).
    "/api/commerce/go",
    "/api/hotels/go",
    "/api/ticketmaster/go",
    "/api/fever/go",
    "/api/stubhub/go",
    // Event reminder (.ics download): a free GET that reads one owned event row.
    // No paid upstream, so this is the per-IP rate limit only (it is a
    // navigation the browser follows to download the invite, so it joins
    // NAV_302_ROUTES below, never the same-origin block).
    "/api/events/reminder",
    // Save to calendar (.ics download, owner standard 2026-12-04): the same
    // shape as the reminder. One owned row read, or one provider by-id read the
    // event page already makes. Navigation, so rate limit only (NAV_302_ROUTES).
    "/api/events/calendar",
    // Social Media Find creator avatar proxy (v6.93): each cache-miss makes a
    // real outbound fetch to TikTok's profile page + CDN — not dollar-metered
    // like Google Places, but a script hammering random handles could get our
    // server IP rate-limited or blocked by TikTok, breaking the feature for
    // everyone. Loaded via <img>, same shape as /api/photo, so it joins
    // IMAGE_ROUTES below (rate-limit only, never same-origin blocked).
    "/api/creator-avatar",
    // Server reverse-geocode proxy (v6.99): metered Google Geocoding upstream
    // behind a shared 30-day cell cache. Same-origin + per-IP rate limit —
    // it is an XHR from our own pages, never a navigation or an <img>.
    "/api/geocode",
    // Meta OutboundTicketClick relay (lib/metaCapi.js): same-origin POST that
    // forwards one custom event to Graph when a token is configured. Dormant
    // (204) otherwise. Full same-origin guard + per-IP rate limit.
    "/api/meta/capi",
    // Direct sponsor inquiry POST (same-origin + per-IP rate limit) and
    // server-witnessed sponsor outbound GET 302 (navigation rate-limit only).
    "/api/partner/inquire",
    "/api/partner/outbound",
    // AI team board (owner order 2026-11-25: "not accessible to scrapers hackers
    // anybody from the outside"). Owner-only route: requireOwner() inside is the
    // authority; this adds the same-origin block + per-IP rate limit in front so
    // an off-site script is refused before any owner check or database read.
    "/api/command-center/ai-board",
    // Editorial Index fact-check queue (2026-12-10): owner-only, same lock.
    "/api/command-center/editorial-index",
    // Private inter-agent Message Board (2026-12-12): owner-only, same lock.
    "/api/command-center/agent-board",
    // Trending page hours: a same-origin POST of place ids already on the page.
    // One anon read of stored inventory hours. No Google call.
    "/api/trending-now/hours",
    // What is really trending near a point: a read of the stored measurements.
    "/api/trending-now/proof",
    // Just opened place ids: one read of inventory names. No Google call.
    "/api/openings/places",
    // Buzzing now reads a cache. Same-origin plus the rate limit. It never calls xAI.
    "/api/buzzing",
    "/api/buzzing/near",
  ],
};

// GET-302 navigations the browser follows in a new tab: a same-origin 403 would
// break a legitimate click-through (some browsers strip both Sec-Fetch-Site and
// Referer on a fresh nav), so these get the per-IP rate limit WITHOUT the
// same-origin block. All other matched routes get the full guard.
// /api/commerce/go added 2026-07-30. #477 matched it above and its comment states
// "It is a NAVIGATION, so it is rateLimitOnly below" — but the path was never
// added to THIS Set, so it was getting the full same-origin guard. apiGuard.js:76
// then 403s any request lacking Sec-Fetch-Site AND Referer, which is exactly what
// a top-level click-through navigation can look like. Every schema-approved money
// link resolves through this route, so the comment described the intent and the
// code did the opposite. check-clipp-deals.mjs asserts membership in this Set, not
// merely that the path appears somewhere in this file.
const NAV_302_ROUTES = new Set(["/api/viator/go", "/api/commerce/go", "/api/hotels/go", "/api/ticketmaster/go", "/api/fever/go", "/api/stubhub/go", "/api/events/reminder", "/api/events/calendar", "/api/partner/outbound"]);
// Image proxies loaded via <img> — including cross-origin OG/share-preview
// crawlers (Facebook, Twitter, iMessage). A same-origin 403 would break every
// shared-link image, so keep the per-IP rate limit (the real cost guard) but
// skip the same-origin block.
const IMAGE_ROUTES = new Set(["/api/photo", "/api/creator-avatar"]);
// Unmetered routes for Reserve a table (book, cancel, proposal, manage, slots): per-IP rate limit, no middleware
// same-origin block (the routes check the exact Origin themselves; a restaurant
// opening an emailed link may arrive with stripped browser headers).
const RATE_LIMIT_ONLY_ROUTES = new Set(["/api/reserve/slots", "/api/reserve/book", "/api/reserve/cancel", "/api/reserve/proposal", "/api/reserve/manage", "/api/reserve/path", "/api/reserve/find", "/api/reserve/profile", "/api/reserve/history", "/api/reserve/go", "/api/reserve/agent/start", "/api/reserve/agent/status", "/api/reserve/agent/cancel", "/api/reserve/agent/code", "/api/reserve/phone", "/api/reserve/browser", "/api/reengage/unsubscribe", "/api/reengage/open"]);

export function middleware(req) {
  const path = req.nextUrl && req.nextUrl.pathname;
  if (path === "/") {
    const h = req.headers;
    const which = homeFor({
      pathname: path,
      search: req.nextUrl.search,
      method: req.method,
      referer: h.get("referer"),
      host: h.get("host"),
      rsc: !!h.get("rsc"),
      prefetch: !!(h.get("next-router-prefetch") || h.get("purpose") === "prefetch"),
      appCookie: req.cookies && req.cookies.get(HOME_APP_COOKIE) ? req.cookies.get(HOME_APP_COOKIE).value : null,
    });
    if (which !== "start") return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = HOME_START_PATH;
    url.searchParams.set("_wf_home", "1");
    return NextResponse.rewrite(url);
  }
  // Operator diagnostics join the EXISTING rateLimitOnly population — the same
  // mechanism NAV_302_ROUTES and IMAGE_ROUTES use for legitimate callers that
  // cannot carry browser-origin headers. This recognises the request SHAPE
  // (lib/apiGuard.isOperatorDiagnostic), never the credential: middleware must
  // not validate CRON_SECRET or the auth contract would live in two layers and
  // drift. The route's own Bearer check stays the only authority on 401 vs
  // success, and the per-IP limiter still applies. See apiGuard.js for the
  // measured 403-before-401 failure this repairs.
  const rateLimitOnly = NAV_302_ROUTES.has(path) || IMAGE_ROUTES.has(path) || RATE_LIMIT_ONLY_ROUTES.has(path)
    || isOperatorDiagnostic(path, req.nextUrl && req.nextUrl.searchParams);
  // Apple pin budget: its own 10/min per-IP window (lib/apiGuard.APPLE_BUDGET_RL).
  const routeLimit = path === "/api/maps/apple-budget" ? APPLE_BUDGET_RL
    : path === "/api/christmas/plan-votes" ? PLAN_VOTES_RL
    : path === "/api/new-years/plan-votes" ? PLAN_VOTES_RL
    : path === "/api/newsletter/subscribe" ? NEWSLETTER_RL
    : path === "/api/event-alerts/subscribe" ? EVENT_ALERTS_RL
    : path === "/api/reengage/email" ? REENGAGE_EMAIL_RL
    : path === "/api/reengage/push" ? REENGAGE_PUSH_RL
    : path === "/api/reengage/signal" ? REENGAGE_SIGNAL_RL
    : path === "/api/recs" ? RECS_RL : undefined;
  return guardPaidRoute(req, { rateLimitOnly, routeLimit }) || NextResponse.next();
}
