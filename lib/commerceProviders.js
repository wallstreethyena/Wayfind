// lib/commerceProviders.js — WHO we may redirect to, and how an offer id becomes
// a destination URL.
//
// This lives in lib/ rather than inside app/api/commerce/go/route.js for one
// concrete reason: a Next.js route module may only export the handler and a few
// known config keys, so anything exported for a guard to CALL would break the
// build. Keeping the decision logic here means scripts/check-commerce-redirect.mjs
// can invoke these functions against real inputs instead of grepping the route's
// source — CLAUDE.md, "assert on the CALL, not on the string".
//
// THE SECURITY PROPERTY THIS FILE HOLDS
// A destination is NEVER accepted from the request. `resolveOffer` looks an id up
// in our own table and takes the URL from that row, so there is no request that
// makes this emit an arbitrary host. `isAllowedHost` is the second gate, applied
// to data we already control, and it defends against a poisoned/edited row rather
// than a crafted URL. Both are needed: drop the first and it is an open redirect;
// drop the second and one bad row in wf_experiences becomes an outbound link to
// anywhere.

import { withViatorTracking } from "./affiliates.js";
import { isDeniedViatorSku, isViatorSearchOrHomeUrl } from "./viatorDenylist.js";
import { isHeldPartnerOffer, isQuarantinedPartnerOffer } from "./partnerOfferHolds.js";
import { clippDeepLink, hasCjPid, tnRawPathDeepLink, fandangoRawPathDeepLink } from "./deals.js";
import { movieDestinationById } from "./seasonalMovies.js";
import { clippOfferById } from "./clippOffers.js";
import { tpDeepLink } from "./travelpayouts.js";
import { gygCityDestination, gygTrackedUrl, tiqetsSearchDestination } from "./viatorRailFallback.js";
import { awinDeepLink, isAwinLive } from "./awin.js";
import { partnerOfferById, ticketnetworkDestination } from "./partnerOfferRegistry.js";
import { CITYPASS_MARKETS, cityPassOfferById, cityPassTrackedUrl } from "./cityPassOffers.js";
import { cjPartnerDeepLink, cjPartnerOfferById, vrboDatedSearchUrl } from "./cjPartners.js";
import { fareharborDestinationById, fareharborTrackedUrl } from "./fareharborOffers.js";

// The CJ redirect domains a tracked link legitimately lives on.
const CJ_REDIRECT_HOSTS = [/(^|\.)(?:anrdoezrs\.net|dpbolvw\.net|tkqlhce\.com|jdoqocy\.com|kqzyfj\.com|emjcd\.com|dotomi\.com|qksrv\.net)$/i];
const TP_REDIRECT_HOSTS = [/(^|\.)tp\.media$/i];

const curatedCjProvider = (key, hosts) => ({
  resolve: (offerId, deps = {}) => cjPartnerOfferById(offerId, key, { today: deps.today })?.destination || null,
  hosts,
  track: (url, ctx) => cjPartnerDeepLink(key, url, ctx?.subId || "place_pick"),
  trackHosts: CJ_REDIRECT_HOSTS,
  requireTracking: true,
});

// Travelpayouts SHORT-LINK hosts: tp.st (classic) and <brand>.tpx.lu (Drive). The
// attributed path in /api/commerce/go (travelpayoutsAttribution.js) redirects
// tiqets/klook/gocity to a wf_tp_links short_url + sub_id, so these are hosts the
// route itself emits. Same family lib/travelpayoutsProvisioning.validTpShortUrl
// accepts when a link is stored. Exact-shape regexes: no bare tpx.lu, no
// tpx.lu.evil.com, no deeper subdomains.
export const TP_SHORT_LINK_HOSTS = [/^(?:[a-z0-9-]+\.)?tp\.st$/i, /^[a-z0-9-]+\.tpx\.lu$/i];

const curatedTpProvider = (key, hosts) => ({
  resolve: (offerId) => partnerOfferById(offerId, key)?.destination || null,
  hosts,
  track: (url) => tpDeepLink(key, url),
  trackHosts: TP_REDIRECT_HOSTS,
  shortLinkHosts: TP_SHORT_LINK_HOSTS,
  requireTracking: true,
});

/**
 * Where a failed redirect lands. Our own site, always — never a partner guess.
 *
 * "/" and not "/things-to-do": app/things-to-do/ holds ONLY a [city] segment, so
 * the bare path has no page and the fallback would have 302'd a user who clicked
 * "book" straight into a 404. Caught by next build, missed by the first version of
 * check-commerce-redirect because it asserted the CONSTANT rather than whether the
 * path resolves to a real page — the same "assert on the call, not the string"
 * mistake the guard was written to prevent. The guard now checks the route exists.
 */
export const FALLBACK = "/";

/**
 * True only for an exact WeGoTrip PRODUCT page:
 *   /<city-slug>-d<digits>/<product-slug>-p<digits>/
 * A bare city page (e.g. wegotrip.com/miami-d4164138/, no product segment)
 * or the homepage is NOT a product and must never become a redirect
 * destination. This is the reason WeGoTrip was dark for so long: the OLD
 * generic Wayfind link resolved to exactly that kind of homepage. Every
 * PARTNER_OFFER_REGISTRY wegotrip row was hand-verified to end in a real
 * -p<digits> product segment (see the registry's own "soft-404 risk" note),
 * and this check is the runtime enforcement of that same rule — a poisoned
 * or edited registry row pointing at a bare city page fails resolve() rather
 * than redirecting a user to a page with no product on it.
 */
export function isWegotripProductUrl(rawUrl) {
  let u;
  try { u = new URL(String(rawUrl || "").trim()); } catch { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  if (!/(^|\.)wegotrip\.com$/i.test(u.hostname)) return false;
  return /^\/[^/]+-d\d+\/[^/]+-p\d+\/?$/.test(u.pathname);
}

/**
 * PURE function PROVIDERS.wegotrip.resolve is BUILT FROM, not a parallel
 * re-implementation of it. Lane F, 2026-09-16: before this existed, nothing in
 * the guard suite called `resolve()` with a registry-row-shaped object whose
 * `destination` was a non-product URL (every real registry row is already a
 * hand-verified product page), so deleting the `isWegotripProductUrl` gate
 * from inside `resolve` would have left check-commerce-redirect green — the
 * gate was only ever exercised indirectly, by calling `isWegotripProductUrl`
 * on its own, never by calling the code path `resolve` actually runs. Pulling
 * the gate out into its own exported function lets the guard call the EXACT
 * logic `resolve` depends on with a fabricated `{ destination }` row (a bare
 * city page, the homepage) and prove the refusal happens on that path, not
 * merely somewhere in the file.
 *
 * @param {{destination?: string|null}|null} row  a PARTNER_OFFER_REGISTRY-shaped
 *   row (or any object carrying `.destination`) — never a raw string, so a
 *   caller cannot accidentally pass an offer id here and get a false negative.
 * @returns {string|null} the destination, only if it is a real wegotrip.com
 *   PRODUCT url; null for a missing row, a missing destination, a bare city
 *   page, the homepage, or any non-wegotrip host.
 */
export function wegotripDestination(row) {
  const dest = (row && row.destination) || null;
  return dest && isWegotripProductUrl(dest) ? dest : null;
}

/**
 * Providers this route will redirect to, and the ONLY hosts each may reach.
 * A provider absent here is dark: its offers cannot be redirected at all.
 * Klook is enabled below only for exact curated products; there is no
 * provider-wide search or homepage escape hatch.
 *
 * WeGoTrip was deliberately absent for a long time: an OLD generic Wayfind
 * link resolved to a homepage, not a product. It is enabled below ONLY for
 * the 4 hand-verified registry rows, and `resolve` re-checks every
 * destination against isWegotripProductUrl() before it can ever reach
 * finishDest's host gate — a bare city page or the homepage refuses here,
 * not merely by convention in the registry comment.
 */
export const PROVIDERS = {
  viator: {
    table: "wf_experiences",
    idColumn: "product_code",
    urlColumn: "product_url",
    hosts: [/(^|\.)viator\.com$/i],
    // WRAPPED, not a bare reference, and that is load-bearing. `track` is now
    // called as track(url, ctx) so a provider can vary its CJ sub-id per
    // surface (see citypass below). withViatorTracking's SECOND parameter is
    // the PID — a bare `track: withViatorTracking` would have received the
    // context object as the partner id and stamped it into every Viator URL.
    // Wrapping pins the arity so no future caller argument can reach it.
    // ctx.campaign (built by viatorCampaign in the go route) is the ONLY
    // context field read; pid still comes from env inside withViatorTracking.
    track: (url, ctx) => withViatorTracking(url, undefined, { campaign: ctx && ctx.campaign }),
    // 2026-08-26 link-health audit: a row the nightly sweep has PROVEN dead
    // (link_ok=false) must not become a redirect — Viator answers a retired
    // product URL with its "similar experiences" search page, which is the
    // owner-reported "lands on search instead of the activity" failure wearing
    // a Book label. Null/never-checked still serves; only proven-dead refuses.
    deadColumn: "link_ok",
  },
  // Undercover Tourist via CJ. Added 2026-07-30 to get the partner URL OUT of the
  // DOM: the deals rail rendered `wf_deals.affiliate_url` straight into an
  // `<a href>`, so any crawler that renders JS saw a live anrdoezrs.net link — and
  // following it IS a CJ click. CJ reporting showed ~144 clicks/day, every day,
  // against ~50 human visitors, with zero sales. A sustained 0% conversion rate on
  // automated clicks is the pattern networks flag as click fraud, which is account
  // risk rather than noise.
  //
  // The stored URL is ALREADY the tracked deep link (the deals-health cron builds
  // and repairs it), so there is nothing to wrap. `track` is an identity function
  // that refuses a row which lost its PID; with requireTracking, a de-attributed
  // row errors instead of redirecting — the same rule the rest of this file holds.
  undercover_tourist: {
    table: "wf_deals",
    idColumn: "id",
    urlColumn: "affiliate_url",
    hosts: CJ_REDIRECT_HOSTS,
    track: (url) => (hasCjPid(url) ? url : null),
    requireTracking: true,
    // 2026-09-15 affiliate coverage audit: three of the four surfaces that
    // render a UT event ticket (the /florida-events page, guide CTAs, the
    // Events feed) build the CTA from the static registry with no live row in
    // hand, so render-time gating alone could send a click to a row the
    // deals-health cron has PROVEN dead. Same rule as viator above: only
    // link_ok === false refuses; null (unknown, UT blocks bot probes) serves.
    deadColumn: "link_ok",
  },
  // Clipp (Clipper Magazine / LocalFlavor via CJ) — local dining certificates.
  //
  // THREE WAYS THIS PROVIDER IS SHAPED DIFFERENTLY, EACH FOR A REASON:
  //
  // 1. `resolve` INSTEAD OF A TABLE. clipp.com is behind Akamai and 403s every
  //    non-browser fetcher — pages, robots.txt and sitemap.xml alike — so a real
  //    market page and a fabricated one are indistinguishable to anything
  //    automated. Membership in lib/clippOffers.js is therefore a hand-verified
  //    claim (each row carries the date, page title and offer count a human saw in
  //    a browser), not a row a cron can refresh. A table would imply we can
  //    re-verify these; we cannot.
  //
  // 2. `trackHosts`. Tracking here is a REDIRECT NETWORK, not a query-param
  //    append: the tracked URL lives on dpbolvw.net, a different host from the
  //    destination. `hosts` gates the destination we resolved; `trackHosts` gates
  //    the wrapper we hand the browser. Without the split, resolveOffer's
  //    "if wrapping changed the host, fall back to the row's URL" rule — correct
  //    for Viator, where tracking only adds params — would silently hand out the
  //    UNTRACKED clipp.com URL on every single click. That is the exact failure
  //    mode this lane exists to prevent: a link that works, converts, and pays
  //    nothing, while reading as success in every dashboard.
  //
  // 3. `requireTracking`. For this provider the raw-URL fallback is not a
  //    degraded success, it is a revenue leak, so it must error instead.
  clipp: {
    resolve: (offerId, deps = {}) => {
      const opts = deps && deps.now !== undefined ? { now: deps.now } : {};
      const m = clippOfferById(offerId, opts);
      return m ? m.dest : null;
    },
    hosts: [/(^|\.)clipp\.com$/i],
    track: (url) => clippDeepLink(url),
    trackHosts: [/(^|\.)dpbolvw\.net$/i],
    requireTracking: true,
  },
  // Curated Travelpayouts products. Unlike the old generic Klook/WeGoTrip
  // homepage links, every offer id resolves through the hand-verified registry
  // to one exact product/venue and is matched to a city + intent in
  // lib/intentPartnerPicks.js. The client never receives the destination.
  tiqets: {
    resolve: (offerId) => tiqetsSearchDestination(offerId) || partnerOfferById(offerId, "tiqets")?.destination || null,
    hosts: [/(^|\.)tiqets\.com$/i],
    track: (url) => tpDeepLink("tiqets", url),
    trackHosts: TP_REDIRECT_HOSTS,
    shortLinkHosts: TP_SHORT_LINK_HOSTS,
    requireTracking: true,
  },
  // Two kinds of offer id, never a caller URL:
  //   q-<city>   an empty Viator rail: GetYourGuide's own page for that city
  //              (only cities with a verified page, lib/viatorRailFallback.js)
  //   <registry> one exact, content-verified tour or ticket page from
  //              lib/partnerOfferRegistry.js (provider "getyourguide")
  // The publisher id stays in NEXT_PUBLIC_GYG_PID; without it resolve returns
  // null, and a search page or homepage is never a destination.
  getyourguide: {
    resolve: (offerId, deps = {}) => {
      const env = deps.env || process.env;
      const city = gygCityDestination(offerId, env);
      if (city) return city;
      const row = partnerOfferById(offerId, "getyourguide");
      return row ? gygTrackedUrl(row.destination, env) : null;
    },
    hosts: [/(^|\.)getyourguide\.com$/i],
    track: (url) => {
      try {
        const u = new URL(url);
        return u.searchParams.get("partner_id") ? u.toString() : null;
      } catch { return null; }
    },
    requireTracking: true,
  },
  // ── Awin ────────────────────────────────────────────────────────────────
  // ONE PROVIDER PER PROGRAMME, not a shared "awin" provider. `finishDest`
  // gates a destination against the PROVIDER's `hosts`; a shared provider would
  // need a union allowlist spanning every advertiser, so a single mis-tagged
  // offer row would resolve, pass the gate, and build a link paying the WRONG
  // advertiser's MID for a real sale. Per-programme providers make that fail
  // closed.
  //
  // `requireTracking` is doing real work here. awin1.com/cread.php redirects
  // correctly whether or not we are approved, so an untracked fallthrough would
  // send the user to the right page and silently earn nothing. Erroring is the
  // honest outcome; awinDeepLink already returns null for anything not approved.
  awin_samboat: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_samboat")?.destination || null,
    hosts: [/(^|\.)samboat\.com$/i],
    track: (url, ctx) => (isAwinLive("samboat") ? awinDeepLink("samboat", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_usghostadventures: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_usghostadventures")?.destination || null,
    hosts: [/(^|\.)usghostadventures\.com$/i],
    track: (url, ctx) => (isAwinLive("usghostadventures") ? awinDeepLink("usghostadventures", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_rentcars: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_rentcars")?.destination || null,
    hosts: [/(^|\.)rentcars\.com$/i],
    track: (url, ctx) => (isAwinLive("rentcars") ? awinDeepLink("rentcars", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_caesarsshows: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_caesarsshows")?.destination || null,
    hosts: [/(^|\.)caesars\.com$/i],
    track: (url, ctx) => (isAwinLive("caesarsshows") ? awinDeepLink("caesarsshows", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_adrenaline: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_adrenaline")?.destination || null,
    hosts: [/(^|\.)adrenaline365\.com$/i],
    track: (url, ctx) => (isAwinLive("adrenaline") ? awinDeepLink("adrenaline", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_gowithguide: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_gowithguide")?.destination || null,
    hosts: [/(^|\.)gowithguide\.com$/i],
    track: (url, ctx) => (isAwinLive("gowithguide") ? awinDeepLink("gowithguide", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_extranomical: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_extranomical")?.destination || null,
    hosts: [/(^|\.)extranomical\.com$/i],
    track: (url, ctx) => (isAwinLive("extranomical") ? awinDeepLink("extranomical", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  awin_gigsberg: {
    resolve: (offerId) => partnerOfferById(offerId, "awin_gigsberg")?.destination || null,
    hosts: [/(^|\.)gigsberg\.com$/i],
    track: (url, ctx) => (isAwinLive("gigsberg") ? awinDeepLink("gigsberg", url, (ctx && ctx.subId) || "place_pick") : null),
    trackHosts: [/(^|\.)awin1\.com$/i],
    requireTracking: true,
  },
  klook: curatedTpProvider("klook", [/(^|\.)klook\.com$/i]),
  // WeGoTrip — see isWegotripProductUrl() above and the header comment. NOT
  // curatedTpProvider: that helper trusts the registry row's `destination`
  // outright, and this provider needs one extra gate curatedTpProvider does
  // not have — `resolve` re-validates the destination is a real product page
  // before finishDest ever sees it, so a bare city page or the homepage
  // refuses at resolve() rather than merely failing to appear in the registry.
  wegotrip: {
    resolve: (offerId) => wegotripDestination(partnerOfferById(offerId, "wegotrip")),
    hosts: [/(^|\.)wegotrip\.com$/i],
    track: (url) => tpDeepLink("wegotrip", url),
    trackHosts: TP_REDIRECT_HOSTS,
    requireTracking: true,
  },
  // TicketNetwork moved OFF the Travelpayouts wrapper 2026-08-11: the TP
  // program ids were never pasted (the engine ships-dark), so every
  // ticketnetwork offer — including the live Van Wezel place hook — resolved to
  // tracking-failed and the pick rendered nothing. The CJ relationship is
  // ACTIVE (advertiser 2288710, verified in the CJ dashboard 2026-08-11) and
  // the SAME dlg raw-path form the UT/CityPASS links use forwards with real
  // attribution (302 -> cj.dotomi.com, verified live). subId carries the
  // surface, same as citypass.
  ticketnetwork: {
    resolve: (offerId, deps) => ticketnetworkDestination(offerId, deps && deps.today),
    hosts: [/(^|\.)ticketnetwork\.com$/i],
    track: (url, ctx) => tnRawPathDeepLink(url, (ctx && ctx.subId) || "place_pick"),
    trackHosts: CJ_REDIRECT_HOSTS,
    requireTracking: true,
  },
  // Fandango via CJ (added 2026-10-30): every seasonal movie card's Get
  // tickets deep-links to THAT movie's own Fandango page (offerId = the
  // registry movie id), wrapped in the same CJ dlg raw-path form as
  // TicketNetwork (302 -> cj.dotomi.com verified live). Replaces the old
  // generic Undercover Tourist chain-voucher hop, which landed every
  // movie on one voucher page instead of the film.
  fandango: {
    resolve: (offerId) => movieDestinationById(offerId),
    hosts: [/^(?:www\.)?fandango\.com$/i],
    track: (url, ctx) => fandangoRawPathDeepLink(url, (ctx && ctx.subId) || "movie"),
    trackHosts: CJ_REDIRECT_HOSTS,
    requireTracking: true,
  },
  gocity: curatedTpProvider("gocity", [/(^|\.)gocity\.com$/i]),
  // ── Travelpayouts Wave 2 (lit 2026-10-22, partner-picks step) ──────────
  // Each resolves ONLY through the hand-verified registry rows added with
  // these providers; there is no search/homepage escape hatch. BikesBooking
  // is deliberately ABSENT: its own sitemap (548 cities, checked 2026-10-22)
  // lists no Anna Maria Island / Sarasota / Tampa inventory, so no honest
  // local offer exists to resolve — see lib/placePartnerPicks.js.
  welcomepickups: curatedTpProvider("welcomepickups", [/(^|\.)welcomepickups\.com$/i]),
  kiwitaxi: curatedTpProvider("kiwitaxi", [/(^|\.)kiwitaxi\.com$/i]),
  radicalstorage: curatedTpProvider("radicalstorage", [/(^|\.)radicalstorage\.com$/i]),
  ticketsmarter: curatedCjProvider("ticketsmarter", [/^(?:www\.)?ticketsmarter\.com$/i]),
  epicpass: curatedCjProvider("epicpass", [/^(?:www\.)?epicpass\.com$/i]),
  // Vrbo: a dated tap (lib/cjPartners.vrboDatedSearchUrl) opens Vrbo's search
  // for the verified market and that night; anything else opens the market page.
  vrbo: {
    ...curatedCjProvider("vrbo", [/^(?:www\.)?vrbo\.com$/i]),
    resolve: (offerId, deps = {}) => {
      const row = cjPartnerOfferById(offerId, "vrbo", { today: deps.today });
      if (!row) return null;
      return (deps.stay && vrboDatedSearchUrl(offerId, deps.stay, deps.today)) || row.destination;
    },
  },
  // CityPASS is approved through CJ rather than Travelpayouts. Offer ids come
  // from the browser-verified CITYPASS_MARKETS registry, and the raw destination
  // is wrapped server-side so no untracked citypass.com link reaches the client.
  citypass: {
    resolve: (offerId) => cityPassOfferById(offerId)?.dest || null,
    hosts: [/(^|\.)citypass\.com$/i],
    // The CJ sub-id carries the SURFACE, not a constant. It was pinned to
    // "intent_partner", which was true while the intent rail was the only
    // caller — the coupons tab reached CityPASS through its own
    // cityPassTrackedUrl() call, i.e. a raw anrdoezrs.net href rendered
    // straight into crawlable DOM. Moving that click behind this redirect
    // (2026-08-02, audit F5) would otherwise have reported every coupon click
    // as an intent-rail click and merged two surfaces we need to compare.
    track: (url, ctx) => {
      const row = CITYPASS_MARKETS.find((m) => m.dest === url);
      return row ? cityPassTrackedUrl(row.offerId, (ctx && ctx.subId) || "intent_partner") : null;
    },
    trackHosts: CJ_REDIRECT_HOSTS,
    requireTracking: true,
  },
  // FareHarbor (FHDN). Ships DARK: fareharborTrackedUrl returns null until
  // FAREHARBOR_ASN is set, and requireTracking turns that null into
  // "tracking-failed" (a fail-soft to our own site) instead of an untracked
  // fareharbor.com link that would convert and pay nothing. Tracking only
  // appends query params, so there is no trackHosts: the tracked URL is checked
  // against `hosts` like the destination. ctx.clickId becomes asn-ref.
  fareharbor: {
    resolve: fareharborDestinationById,
    hosts: [/(^|\.)fareharbor\.com$/i],
    track: (url, ctx) => fareharborTrackedUrl(url, ctx),
    requireTracking: true,
  },
};

/**
 * The Supabase credentials this resolver reads with: the ANON key, not the
 * service role.
 *
 * THIS IS A CORRECTNESS FIX, NOT A PREFERENCE. The service-role key in this
 * project is still a legacy JWT, and lib/envAudit.js states the consequence
 * plainly: legacy keys were disabled 2026-07-16 and "401 on every call". A
 * resolver on that key would have returned `table-401` for every click, taken the
 * fail-soft path, and sent the user to the homepage — a dead money link whose only
 * trace is a provider_redirect_failed event. app/eat/[metro]/page.js already
 * carries the same note and already reads with anon for the same reason.
 *
 * Anon is also the CORRECT credential on the merits, not merely the working one:
 * this is a public read of an affiliate catalogue. `wf_experiences` carries policy
 * wf_experiences_anon_read — SELECT USING (true) — so anon reads every row, and a
 * redirect has no business holding write authority.
 */
export function readEnv() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !key) return null;
  return { url, key };
}

/**
 * Every host class /api/commerce/go can legitimately put in a Location header:
 * each provider's destination `hosts`, its tracking-network `trackHosts`, and its
 * `shortLinkHosts`. Derived from PROVIDERS so a monitor/guard can never keep a
 * second, hand-copied list (2026-10-14: the synthetic book-links check only knew
 * destination hosts and failed on a correct klook.tpx.lu attributed redirect).
 */
export function attributedRedirectHostRegexes() {
  return Object.values(PROVIDERS).flatMap((p) => [...(p.hosts || []), ...(p.trackHosts || []), ...(p.shortLinkHosts || [])]);
}

/** True when `hostname` is a partner/tracking host the route is allowed to emit. */
export function isAttributedRedirectHost(hostname) {
  const h = String(hostname || "");
  return attributedRedirectHostRegexes().some((rx) => rx.test(h));
}

/** True only for an http(s) URL whose hostname matches one of `hosts`. */
export function isAllowedHost(rawUrl, hosts) {
  if (!rawUrl || !Array.isArray(hosts) || !hosts.length) return false;
  let u;
  try { u = new URL(rawUrl); } catch { return false; }
  // javascript: and data: both parse as valid URLs — without this check a stored
  // "javascript:..." value would become a live link on our own domain.
  if (!/^https?:$/.test(u.protocol)) return false;
  return hosts.some((rx) => rx.test(u.hostname));
}

/**
 * Resolve an offer id to its destination URL, reading OUR table.
 *
 * `deps.subId` is an OPTIONAL per-surface tag handed to the provider's tracking
 * builder as ctx.subId. Only providers whose network supports a sub-id read it
 * (CityPASS/CJ today); everyone else ignores it. It never affects the
 * destination or the host allowlist — it can only change the attribution tag on
 * a link we were already going to emit.
 *
 * `deps.today` is an optional ET calendar day (YYYY-MM-DD). TicketNetwork uses
 * it to choose between a dated registry page and that row's fallback page;
 * exact-performance CJ offers refuse after their last valid day.
 * It is not a URL and it cannot name a host.
 *
 * @returns {Promise<{dest?:string, error?:string}>} never throws.
 */
export async function resolveOffer(provider, offerId, deps = {}) {
  const cfg = PROVIDERS[provider];
  const ctx = {
    subId: deps.subId ? String(deps.subId) : null,
    // Viator-only campaign tag; other providers ignore it.
    campaign: deps.campaign ? String(deps.campaign) : null,
    // Opaque click id for networks that carry one (FareHarbor asn-ref); others ignore it.
    clickId: deps.clickId ? String(deps.clickId) : null,
  };
  if (!cfg) return { error: "unknown-provider" };
  if (!offerId) return { error: "missing-offer" };
  // HOLD denylist is enforced HERE, not in a comment. A catalogue row for
  // 236862P2 / 22211P1 cannot become a Book redirect.
  if (provider === "viator" && isDeniedViatorSku(offerId)) return { error: "denied-sku" };
  // Same rule for every other provider: a held offer (lib/partnerOfferHolds.js)
  // is refused here too, so a cached page or an old shared link cannot send
  // anyone to a partner page that has nothing to sell.
  if (isHeldPartnerOffer(offerId)) return { error: "held-offer" };
  if (provider === "clipp") {
    clippOfferById(offerId, deps && deps.now !== undefined ? { now: deps.now } : {});
  }
  if (isQuarantinedPartnerOffer(offerId)) return { error: "offer-quarantined" };
  // A provider whose offers live in an in-repo registry rather than a table (see
  // PROVIDERS.clipp) resolves here and skips the fetch entirely. The host and
  // tracking checks below are shared — they are the part that must not be
  // duplicated per provider, because they are what makes the destination safe.
  if (typeof cfg.resolve === "function") {
    let raw;
    try { raw = await cfg.resolve(offerId, deps); } catch { return { error: "resolve-error" }; }
    if (!raw) return { error: "offer-not-found" };
    return finishDest(raw, cfg, ctx);
  }
  // Table-backed providers read with ANON, not the service role: that key is a
  // legacy JWT and legacy keys 401 on every call (lib/envAudit.js), so this path
  // would have failed for EVERY viator click and fail-softed the user to the
  // homepage. Clipp is unaffected — it resolves above without touching the DB.
  const env = deps.env || readEnv;
  const s = env();
  if (!s) return { error: "no-supabase-env" };
  const doFetch = deps.fetch || fetch;
  const cols = cfg.deadColumn ? `${cfg.idColumn},${cfg.urlColumn},${cfg.deadColumn}` : `${cfg.idColumn},${cfg.urlColumn}`;
  const url =
    `${s.url}/rest/v1/${cfg.table}?select=${cols}` +
    `&${cfg.idColumn}=eq.${encodeURIComponent(offerId)}&limit=1`;
  let rows;
  try {
    const r = await doFetch(url, {
      headers: { apikey: s.key, Authorization: `Bearer ${s.key}` },
      cache: "no-store",
    });
    if (!r.ok) return { error: `table-${r.status}` };
    rows = await r.json();
  } catch { return { error: "fetch-error" }; }
  if (!Array.isArray(rows) || !rows.length) return { error: "offer-not-found" };
  // A dead catalogue row fails CLOSED (to our own site, like every other error
  // here) rather than redirecting to a destination we know no longer exists.
  if (cfg.deadColumn && rows[0][cfg.deadColumn] === false) return { error: "offer-link-dead" };
  const raw = rows[0][cfg.urlColumn];
  if (!raw) return { error: "offer-has-no-url" };
  return finishDest(raw, cfg, ctx);
}

/**
 * Shared tail of resolveOffer: gate the resolved destination, apply tracking, gate
 * the tracked URL. Split out so a table-backed and a registry-backed provider
 * cannot drift on the checks that actually keep the redirect safe.
 */
function finishDest(raw, cfg, ctx) {
  // A search page or bare homepage is never a Book destination, even when
  // the catalogue row is otherwise well-formed.
  if (isViatorSearchOrHomeUrl(raw)) return { error: "search-is-not-book" };
  // Tracking is applied AFTER the allowlist check, so a wrapper can never be what
  // sneaks a disallowed host past it.
  if (!isAllowedHost(raw, cfg.hosts)) return { error: "host-not-allowed" };
  if (!cfg.track) return { dest: raw, sourceUrl: raw };
  const dest = cfg.track(raw, ctx);
  // Where tracking is a REDIRECT NETWORK the tracked URL is *supposed* to be on a
  // different host, so it is checked against trackHosts. Providers whose tracking
  // only appends params declare no trackHosts and are checked against `hosts`,
  // exactly as before.
  const okHosts = cfg.trackHosts || cfg.hosts;
  if (dest && isAllowedHost(dest, okHosts)) return { dest, sourceUrl: raw };
  // Wrapping failed or produced an unexpected host. For most providers the raw
  // verified URL is a fine degraded answer. For a provider marked
  // requireTracking, it is NOT: an untracked partner URL converts and pays
  // nothing, which is invisible in every dashboard, so fail loudly instead.
  if (cfg.requireTracking) return { error: "tracking-failed" };
  return { dest: raw, sourceUrl: raw };
}
