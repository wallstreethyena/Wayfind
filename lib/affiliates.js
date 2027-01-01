// Affiliate ticketing links. Env-gated builders (Viator, GYG, CJ) return null
// until their partner ID exists in env, so those UI paths render nothing and
// light up when the ID lands. Ticketmaster/Impact below is the exception: it
// carries confirmed live ID defaults in code (overridable by env).
// Viator link format verified against partner docs: any viator.com URL +
// ?pid=P########&mcid=42383&medium=link (API product URLs keep medium=api).
// GetYourGuide: REMOVED 2026-10-22 — the direct GYG branch could never fire.
// VIATOR below is the pinned constant WAYFIND_VIATOR_PID (always set), so
// every `if (VIATOR) … if (GYG)` chain returned Viator first and the GYG
// return was dead code carrying a live-looking NEXT_PUBLIC_GYG_PID read.
// No dead path ships: Viator is the only search partner here.
// v6.80 — read through credential(), not `|| ""`. `vercel env pull` writes the
// literal "[SENSITIVE]" for every var flagged Sensitive in the dashboard (all
// three of these are), so a sourced .env.production.local used to set
// NEXT_PUBLIC_VIATOR_PID="[SENSITIVE]" and every Viator URL went out carrying
// ?pid=%5BSENSITIVE%5D — a WORKING, UNATTRIBUTED link, which is the vrboUrl leak
// with a configured var in front of it. credential() maps a placeholder to "",
// so the existing `if (VIATOR)` fail-closed paths below handle junk config the
// same way they already handle missing config. See lib/envPlaceholder.js.
import { credential } from "./envPlaceholder.js";
import { railPlacementCode } from "./railCampaign.js";
import { WAYFIND_VIATOR_PID } from "./viatorPid.js";
import { isTrueLodging } from "./lodging.js";
import { isHotelBookingVerified, exactHotelLinkId } from "./hotelBookingVerification.js";
import { isBeachName } from "./beachName.js";
import { vrboMarketOfferId } from "./vrboMarkets.js";
// 2026-10-19: pinned to Wayfind's own Viator account (lib/viatorPid.js). The
// env var is no longer read for Viator; nothing can send clicks to another pid.
const VIATOR = WAYFIND_VIATOR_PID;
const CJPID = credential(process.env.NEXT_PUBLIC_CJ_PID); // CJ publisher ID (Booking.com advertiser)

// v5.40 (July 2026 audit, Phase 8): every outbound affiliate URL is built
// exactly once through new URL() + URLSearchParams.set(), so pid/mcid/medium
// can never appear twice or with conflicting values — string concatenation
// used to double them when a source URL already carried tracking.
// VIATOR ATTRIBUTION (2026-10-18, revenue brief; Viator partner docs
// partnerresources.viator.com/travel-commerce/affiliate/attribution/ and
// .../affiliate/links-tool/ read the same day). Four parts: pid, mcid, medium
// and an OPTIONAL campaign.
//
//   medium: "link" for links we build, "api" for product URLs the Partner API
//     returned. The docs warn that "removing or changing parameters" can cause
//     inaccurate reporting or lost commission, so an API URL that already says
//     medium=api KEEPS it. Before this change every API productUrl was
//     rewritten to medium=link, a changed tracking parameter of exactly the
//     kind the docs say can cause inaccurate reporting.
//     Any other medium (absent, or a stale banner/widget value on a copied
//     URL) becomes "link": every non-API URL we emit is a link we built.
//   campaign: alphanumerics and dashes only. We ADD it (never change an
//     existing one). For API product URLs the docs prefer the request-time
//     campaign-value parameter, but the catalogue is a cached harvest
//     (wf_experiences) and per-click API calls are not allowed, so we append
//     it at redirect time. That residual risk is stated in the release report.
//
// The campaign encodes WHERE the click came from: wf-<page>-<placement>-<offer>.
// No click token, no PII, no acquisition source (utm/gclid stay in PostHog on
// the click event). Bookings join back to clicks by page + placement + offer +
// time window, never per click. Returns null rather than a malformed value.
const PLACEMENT_CODE = {
  intent_partner_rail: "rail", guide: "cta", guide_pick: "pick", guide_bundle: "bundle", iconic_place_card: "card",
  place_page: "place", detail_primary: "detail", tour_strip: "strip",
};
function slugPart(v, max) {
  return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/g, "");
}
export function viatorPlacementCode(surface) {
  const s = String(surface || "").toLowerCase();
  if (PLACEMENT_CODE[s]) return PLACEMENT_CODE[s];
  // A named poster rail keeps its own campaign segment (wf-home-nightout-…)
  // instead of collapsing into "home" or a 12 character truncation.
  const rail = railPlacementCode(s);
  if (rail) return rail;
  if (s.startsWith("home")) return "home";
  return slugPart(s, 12) || "other";
}
// Where the click came from, before viatorPageKey reduces it. Explicit page
// param wins (guide CTAs are rel="noreferrer", so they name the slug in the
// href). A same-host Referer path is next, and only the commerce route may
// pass one — /api/viator/go keeps its campaign a pure function of the URL
// (it was CDN-cached per URL until 2026-10-29) and must not read Referer.
// Place and detail clicks are also rel="noreferrer" and often carry no page
// param; their surface is already on the URL, so the page falls back to
// "place" instead of "na". Never a place id, never a query string.
export function viatorPageHint({ page, refererPath, surface } = {}) {
  const explicit = String(page || "").trim();
  if (explicit) return explicit.slice(0, 120);
  const ref = String(refererPath || "").trim();
  if (ref.startsWith("/")) return ref.slice(0, 200);
  const s = String(surface || "");
  if (s === "place_page" || s === "detail_primary" || s.startsWith("detail_")) return "place";
  if (s === "guide" || s === "guide_pick") return "guide";
  return "";
}
// A page key from a Wayfind path or an explicit page param: /guides/<slug> ->
// "g-<slug>", /places/<id> -> "place", /go/<x> -> "go-<x>", anything else ->
// first path segment. Bounded so the whole tag stays well under 100 chars.
export function viatorPageKey(pathOrKey) {
  const raw = String(pathOrKey || "").trim();
  if (!raw) return "na";
  if (!raw.startsWith("/")) return slugPart(raw, 56) || "na";
  const seg = raw.split(/[?#]/)[0].split("/").filter(Boolean);
  if (!seg.length) return "home";
  if (seg[0] === "guides" && seg[1]) return slugPart("g-" + seg[1], 56) || "na";
  if (seg[0] === "places") return "place";
  if (seg[0] === "go" && seg[1]) return slugPart("go-" + seg[1], 56) || "na";
  return slugPart(seg[0], 56) || "na";
}
export function viatorCampaign({ page, surface, offerId } = {}) {
  const parts = ["wf", viatorPageKey(page), viatorPlacementCode(surface), slugPart(offerId, 24) || "na"];
  const tag = parts.join("-").slice(0, 100).replace(/-+$/g, "");
  return /^[a-z0-9-]{1,100}$/.test(tag) ? tag : null;
}

export function withViatorTracking(rawUrl, pid = VIATOR, opts = {}) {
  if (!rawUrl) return rawUrl;
  // v6.80: an EXPLICIT pid must clear the same bar as the env-read default —
  // lib/viatorServer.js passes one (`withViatorTracking(hit.productUrl, PID)`)
  // from its own process.env read, so hardening only the module-scope const
  // would have left the SSR product links stamping "[SENSITIVE]".
  // 2026-10-19: ALWAYS Wayfind's pid. A caller-supplied pid (or one already on
  // a stored catalog / API URL) is overwritten, never trusted.
  void pid;
  const id = WAYFIND_VIATOR_PID;
  try {
    const u = new URL(rawUrl);
    u.searchParams.set("pid", id);
    u.searchParams.set("mcid", "42383");
    // Preserve medium=api on a URL the Partner API returned; every other
    // value (missing, stale banner/widget from a copied URL, junk) is a link
    // WE built and becomes "link". We serve no widgets or banners.
    const existing = (u.searchParams.get("medium") || "").toLowerCase();
    if (existing !== "api") u.searchParams.set("medium", "link");
    // Campaign: add a valid one, never overwrite a campaign already present.
    const campaign = opts && typeof opts.campaign === "string" && /^[A-Za-z0-9-]{1,100}$/.test(opts.campaign) ? opts.campaign : null;
    if (campaign && !u.searchParams.get("campaign")) u.searchParams.set("campaign", campaign);
    return u.toString();
  } catch {
    return rawUrl;
  }
}

// Pull the city out of a Google formatted address ("1 Main St, Sarasota, FL 34236, USA").
// v4.14: replaces the hardcoded " Orlando" suffix that corrupted searches outside Orlando.
function cityFrom(address) {
  try {
    const parts = String(address || "").split(",").map((x) => x.trim());
    return parts.length >= 3 ? parts[1] : "";
  } catch { return ""; }
}

// Ticket-able place types only: attractions, parks-with-gates, museums, zoos.
// Restaurants, bars, and neighborhood green parks stay excluded.
const TICKETY = /tourist_attraction|amusement|theme_park|water_park|aquarium|zoo|museum/;

// THE 37% LEAK (measured against wf_inventory, 2026-09-04: 2,263 places passed
// isTicketyPlace and would render a Book CTA; 829 of them were free public
// land). `tourist_attraction` is the Google type that leaks. It does not mean
// "you buy a ticket", it means "tourists go here" — and Google hangs it on
// Shamrock Park, Indian Mound Park, Deer Prairie Creek Preserve, Osprey
// Junction Trailhead, Sarasota National Cemetery and Epiphany Cathedral alike.
// A Book button on a trailhead is a broken promise on the card AND a wasted
// Viator resolution on every one of them.
//
// v6.53 already knew the shape of this and fixed one instance of it (beaches).
// These are the same bug, one type family over.
//
// SOLD_TYPES WIN. A place can carry both: Universal Studios is
// [amusement_park, park], Myakka Canopy Walkway is [observation_deck,
// hiking_area, park], USF Botanical Gardens is [botanical_garden, hiking_area].
// A type that means "someone sells admission to this" beats a type that only
// says "there is ground here", so the sold list is checked FIRST. Measured on
// the same pass: that override keeps Universal, Gatorland, the canopy walkway,
// the botanical gardens and every trampoline park.
//
// NAME MATCHING WAS TRIED AND REJECTED BY MEASUREMENT. A name rule looked
// attractive (~8% more) and was wrong on the ones that matter: it killed Sky
// Zone Trampoline Park, Urban Air, Xtreme Action Park, Hollywild Animal
// Preserve (a zoo) and Hatcher Garden and Woodland Preserve (a botanical
// garden). Types are evidence; names are vibes.
const SOLD_TYPES = new Set([
  "amusement_park", "theme_park", "water_park", "amusement_center", "adventure_sports_center",
  "aquarium", "zoo", "wildlife_park", "wildlife_refuge",
  "museum", "art_museum", "history_museum", "childrens_museum", "planetarium",
  "botanical_garden", "observation_deck", "ferris_wheel",
  "opera_house", "performing_arts_theater", "cultural_landmark",
]);

// Ground, worship, and civic buildings. Nobody sells admission to these.
const FREE_LAND_TYPES = new Set([
  "park", "city_park", "national_park", "state_park", "dog_park", "hiking_area",
  "campground", "rv_park", "natural_feature", "nature_preserve",
  "cemetery", "place_of_worship", "church", "mosque", "synagogue", "hindu_temple",
  "library", "school", "primary_school", "secondary_school", "preschool",
  "city_hall", "local_government_office", "post_office", "fire_station", "police",
]);

const typeList = (place) => ((place && place.types) || []).map((t) => String(t).toLowerCase());

/**
 * The v6.53 hard rule, on its own so a VERIFIED product can be judged against
 * it separately from the type gate. A beach or a natural feature is never
 * bookable inventory, full stop — that was an owner call with a screenshot
 * behind it and it is not reopened here.
 */
export function isNeverBookable(place) {
  const types = typeList(place).join(" ");
  // A bare beach NAME ("Siesta Beach") counts even when the caller passed no types
  // (guide/name-only shapes). A tour that merely ends in a beach name does not.
  if (place && isBeachName(place.name)) return true;
  return /\bbeach\b/.test(types) || /natural_feature/.test(types) || !!(place && place.category === "beach");
}

export function ticketsUrl(place) {
  if (!place || !place.name) return null;
  // v8.56.6: was `TICKETY.test(types)` raw, which is not the same gate every
  // other surface uses — a beach reached this and got a Viator search link
  // while the card CTA refused one. One predicate now, so they cannot drift.
  if (!isTicketyPlace(place)) return null;
  const city = cityFrom(place.address);
  const q = encodeURIComponent(place.name + (city ? " " + city : ""));
  // VIATOR is the pinned WAYFIND_VIATOR_PID (always set): this always returns
  // the tracked Viator search. The GetYourGuide fallback that used to sit
  // here was unreachable for the same reason and is removed (2026-10-22).
  if (VIATOR) return withViatorTracking("https://www.viator.com/searchResults/all?text=" + q);
  return null;
}

// The place-TYPE half of the tickets gate (TICKETY only), independent of whether
// an affiliate PID is configured. The place-card "Tickets & tours" CTA gates on
// THIS so it renders on genuinely ticketed venues (museums / zoos / aquariums /
// theme + water parks / attractions) and NEVER on free parks, beaches, scenic
// overlooks or waterfronts -- matching the Detail sheet's ticketsUrl() gate --
// while clicks still route through the verified /api/viator/go resolver.
export function isTicketyPlace(place) {
  const list = typeList(place);
  const types = list.join(" ");
  // v6.53 (owner report): beaches carry tourist_attraction in their Google
  // types, which leaked Viator CTAs onto free sand. A beach-typed or
  // beach-categorized place is NEVER bookable inventory, full stop.
  if (isNeverBookable(place)) return false;
  // A type that means someone sells admission beats a type that only means
  // there is ground here. Checked first, deliberately (see SOLD_TYPES above).
  if (list.some((t) => SOLD_TYPES.has(t))) return true;
  if (list.some((t) => FREE_LAND_TYPES.has(t))) return false;
  return TICKETY.test(types);
}

// Booking.com rate links through CJ. Lodging types only; ships dark until
// NEXT_PUBLIC_CJ_PID exists. CJ deep-link format: the destination URL rides
// after /dlg/sid/{sid}/ with its own query string intact. Verify the first
// click appears in CJ reporting; if the advertiser requires encoded
// destinations we flip encodeURIComponent on in one line.
// v4.15: affiliate search link for a named experience ("luau", "airboat tour")
// used by the culture cards. Viator only (the GetYourGuide fallback was
// unreachable behind the pinned Viator pid and is removed, 2026-10-22);
// null on an empty query so the UI ships dark.
export function experienceSearchUrl(query, city) {
  const q = encodeURIComponent(String(query || "") + (city ? " " + city : ""));
  if (!q) return null;
  if (VIATOR) return withViatorTracking("https://www.viator.com/searchResults/all?text=" + q);
  return null;
}

// v4.16: hotel rate search link by name (guide pages have no place object).
// v4.23: route a Book click through our exact-product resolver. The API
// route 302s to the precise Viator product (affiliate-attributed) and falls
// back to a tracked search if resolution fails, so behavior never regresses.
// v5.52 (BOOKING_INTEGRITY_DIAGNOSIS.md, Phase 1-3): kind/placeId are
// optional — callers with a real place object (Detail.js) pass them so the
// server-side resolver can score category match and track fan-out per
// place; callers with only a free-text query (guides, culture cards) omit
// them and the resolver degrades gracefully (neutral category, per-query
// pseudo placeId), same as before this change.
export function experienceGoUrl(query, city, kind, placeId, opts = {}) {
  if (!query) return null;
  let u = "/api/viator/go?q=" + encodeURIComponent(String(query)) + (city ? "&city=" + encodeURIComponent(String(city)) : "");
  if (kind) u += "&kind=" + encodeURIComponent(String(kind));
  if (placeId) u += "&placeId=" + encodeURIComponent(String(placeId));
  if (opts && opts.surface) u += "&surface=" + encodeURIComponent(String(opts.surface));
  if (opts && opts.contentId) u += "&content=" + encodeURIComponent(String(opts.contentId));
  if (opts && opts.page) u += "&page=" + encodeURIComponent(String(opts.page).slice(0, 120));
  // Honest Search Viator — never a Book paint. The go route only lands on
  // searchResults when intent=search. Book / product resolution fail-closed
  // to our own site instead of dressing a search page as a product.
  u += "&intent=search";
  return u;
}

// v4.19: verified direct Viator link (product or attraction page) with partner
// tracking. Fixes "Book" buttons landing on generic search results.
// v6.80 — THE APEX DOMAIN IS OURS TOO. This matched www.viator.com ONLY, so a
// perfectly good https://viator.com/... product URL returned null. That was
// survivable while every call site read `viatorDirectUrl(x) || x`; 823ebf7
// closed those seven `|| raw` fallbacks (correctly — they were the unattributed
// leak), which turned "attribution quietly skipped" into "the CTA does not
// render at all". Caught by test-detail-cta-ladder, whose fixture uses the apex
// form; lib/commerce's own redirect allowlist already treats the apex as valid
// Viator inventory (check-commerce-redirect: "the apex domain is allowed"), so
// this was the outlier, not the fixture.
// STILL EXACT-HOST: `(?:www\.)?viator\.com` and nothing else — a prefix match
// would hand our pid to viator.com.attacker.net.
export function viatorDirectUrl(url) {
  if (!url || !/^https:\/\/(?:www\.)?viator\.com\//.test(url)) return null;
  return VIATOR ? withViatorTracking(url) : url;
}

// 2026-07-31: the INTERNAL form of viatorDirectUrl. /culture/[metro] rendered
// viatorDirectUrl() straight into an <a href>, so a live monetized link sat in
// the DOM and every click bypassed /api/viator/go — no provider_redirect_started,
// no server record, and a partner URL that any JS-rendering crawler "clicks".
//
// Same destination, same attribution (the route re-applies withViatorTracking),
// but the handoff is ours. The exact product URL travels as ?product= and is
// re-validated server-side against the viator.com host before it can become a
// Location — the page is not trusted to have supplied a safe destination.
export function viatorProductGoUrl(productUrl, city, kind, surface, page) {
  // Apex and www are both ours (same rule as viatorDirectUrl). Normalize to
  // www so /api/viator/go's isValidViatorProduct (exact www host) accepts it.
  if (!productUrl || !/^https:\/\/(?:www\.)?viator\.com\//.test(productUrl)) return null;
  const product = String(productUrl).replace(/^https:\/\/viator\.com\//i, "https://www.viator.com/");
  if (!/^https:\/\/www\.viator\.com\//.test(product)) return null;
  let u = "/api/viator/go?product=" + encodeURIComponent(product);
  if (city) u += "&city=" + encodeURIComponent(String(city));
  if (kind) u += "&kind=" + encodeURIComponent(String(kind));
  if (surface) u += "&surface=" + encodeURIComponent(String(surface));
  if (page) u += "&page=" + encodeURIComponent(String(page).slice(0, 120));
  return u;
}

// REMOVED 2026-07-30 — hotelSearchUrl(). It returned a bare
// booking.com/searchresults.html?ss=... with NO affiliate parameter and no env
// var that could add one: unattributable BY CONSTRUCTION, not by misconfiguration.
// It had zero callers; its only remaining mentions are comments describing it as
// a removed parallel path. Deleted rather than left callable, because dead code
// that returns a free-traffic partner link is a loaded gun pointed at whoever
// next wires "hotel search on guides". Do not re-add it — if guides need hotel
// search, route it through hotelUrl()/Stay22, which is attributable.

// v6.62 (Ticketmaster CORRECTION): Ticketmaster does NOT monetize via an appended
// query param -- it runs through the Impact affiliate network, which monetizes via a
// REDIRECT tracking link on Impact's own domain (ticketmaster.evyy.net). The old
// query-param-append approach (v5.54/#294) never attributed a single click and is
// retired. Confirmed live-generated link shape (WayfindLLC account, 2026-07-21):
//   https://ticketmaster.evyy.net/c/7475855/264167/4272?u=<ENCODED_DESTINATION_URL>
// where the path is /c/{SID}/{CAMPAIGN}/{AD} and `u` carries the URL-encoded final
// Ticketmaster destination. SID 7475855 is the Impact Media Partner ID (WayfindLLC) --
// NOT secret; it rides in every link. Campaign/ad default to the confirmed live values
// and are overridable per surface via env. US Ticketmaster brand is approved.
const TM_IMPACT_SID = (process.env.NEXT_PUBLIC_IMPACT_SID || "7475855").trim();
const TM_IMPACT_CAMPAIGN = (process.env.NEXT_PUBLIC_TM_IMPACT_CAMPAIGN || "264167").trim();
const TM_IMPACT_AD = (process.env.NEXT_PUBLIC_TM_IMPACT_AD || "4272").trim();
const TM_IMPACT_DESTPARAM = (process.env.NEXT_PUBLIC_TM_IMPACT_DESTPARAM || "u").trim(); // Impact deep-link param; confirmed "u"
const TM_IMPACT_HOST = "ticketmaster.evyy.net";
// v5.97: the Impact/Ticketmaster link is Ticketmaster-FAMILY specific (Ticketmaster,
// Live Nation, TicketWeb all run the same TM/Impact affiliate program). Wrapping a
// NON-TM ticket URL (SeatGeek, Eventbrite, AXS, DICE, StubHub...) in the TM Impact
// redirect would not attribute the click AND would hand a competitor's destination to
// Ticketmaster's tracker, so we guard on the host: TM-family gets the redirect, every
// other provider is a clean pass-through.
// 2026-11-04: the TLD part is an explicit list. The old `\.[a-z]{2,}(\.[a-z]{2,})?` tail also
// matched ticketmaster.evyy.net (our own Impact host, so a pre-wrapped link was wrapped a
// second time) and ticketmaster.<anything>.com (an open redirect through /api/ticketmaster/go).
const TM_FAMILY = /(?:^|\.)(?:ticketmaster|livenation|ticketweb)\.(?:com|ca|co\.uk|ie|com\.au|co\.nz|com\.mx|de|es|fr|nl|be|at|ch|dk|no|se|fi|pl|cz|it|ae|co\.za|sg|us)$/i;
export function isTicketmasterFamily(url) {
  try { return TM_FAMILY.test(new URL(url).hostname); } catch { return false; }
}
// Build the Impact redirect link that wraps a Ticketmaster destination URL. subId (a
// short surface tag like "home_pulse" / "event_<id>" / "ranking") flows to Impact's
// subId1 for per-surface reporting. Dormant-safe: if any ID is unset it returns the raw
// destination rather than an unattributed-but-broken redirect.
export function tmImpactLink(destUrl, subId) {
  if (!destUrl || !TM_IMPACT_SID || !TM_IMPACT_CAMPAIGN || !TM_IMPACT_AD) return destUrl || null;
  try {
    const q = new URLSearchParams();
    q.set(TM_IMPACT_DESTPARAM, destUrl);
    if (subId) q.set("subId1", String(subId).slice(0, 40));
    return `https://${TM_IMPACT_HOST}/c/${TM_IMPACT_SID}/${TM_IMPACT_CAMPAIGN}/${TM_IMPACT_AD}?` + q.toString();
  } catch { return destUrl; }
}
// Fever (feverup.com) runs through the same Impact media partner account (owner,
// 2026-12-18: "Yes, switch them"). Link shape read from Impact's own link generator
// for Fever (program 16345, ad 1943759) on 2026-12-18:
//   https://fever.pxf.io/c/7475855/1943759/16345?u=<ENCODED_FEVERUP_DESTINATION>
// i.e. /c/{SID}/{AD}/{PROGRAM}. Stored data keeps the canonical feverup.com URL; only
// the outbound href is wrapped, here, so schema markup, link health probes and dedupe
// keep reading the real destination.
const FEVER_IMPACT_SID = TM_IMPACT_SID;
const FEVER_IMPACT_AD = (process.env.NEXT_PUBLIC_FEVER_IMPACT_AD || "1943759").trim();
const FEVER_IMPACT_PROGRAM = (process.env.NEXT_PUBLIC_FEVER_IMPACT_PROGRAM || "16345").trim();
const FEVER_IMPACT_HOST = "fever.pxf.io";
// Host guard: feverup.com and its subdomains only (never feverup.com.evil.com or
// notfeverup.com), over http(s).
export function isFeverUrl(url) {
  try {
    const u = new URL(String(url || ""));
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    return h === "feverup.com" || h.endsWith(".feverup.com");
  } catch { return false; }
}
// Our own Fever Impact link (already wrapped): never wrapped a second time.
export function isFeverImpactLink(url) {
  try {
    const u = new URL(String(url || ""));
    return u.protocol === "https:" && u.hostname.toLowerCase() === FEVER_IMPACT_HOST && /^\/c\/\d+\/\d+\/\d+\/?$/.test(u.pathname);
  } catch { return false; }
}
// The feverup.com page a Fever Impact link or /api/fever/go hop leads to, or the
// input unchanged. For places that need the real destination (schema.org offers,
// identity checks, merchant names).
export function feverGoDestination(url) {
  try {
    const u = new URL(String(url || ""), "https://www.gowayfind.com");
    if (u.pathname !== "/api/fever/go") return null;
    const dest = u.searchParams.get("url");
    return dest && isFeverUrl(dest) ? dest : null;
  } catch { return null; }
}
export function unwrapFeverImpactLink(url) {
  const fromGo = feverGoDestination(url);
  if (fromGo) return fromGo;
  if (!isFeverImpactLink(url)) return url;
  try {
    const dest = new URL(String(url)).searchParams.get("u");
    return dest && isFeverUrl(dest) ? dest : url;
  } catch { return url; }
}
// Build the Impact redirect for a feverup.com destination. subId (a short surface tag)
// goes to subId1. Dormant-safe like tmImpactLink: an unset id returns the destination.
export function feverImpactLink(destUrl, subId) {
  if (!destUrl || !FEVER_IMPACT_SID || !FEVER_IMPACT_AD || !FEVER_IMPACT_PROGRAM) return destUrl || null;
  try {
    const q = new URLSearchParams();
    q.set("u", destUrl);
    if (subId) q.set("subId1", String(subId).slice(0, 40));
    return `https://${FEVER_IMPACT_HOST}/c/${FEVER_IMPACT_SID}/${FEVER_IMPACT_AD}/${FEVER_IMPACT_PROGRAM}?` + q.toString();
  } catch { return destUrl; }
}
// Every outbound Fever click goes through Impact. Any other host, and a link that is
// already our Fever Impact link, passes through unchanged.
export function feverOutUrl(url, subId) {
  if (!url || !isFeverUrl(url)) return url;
  return feverImpactLink(url, subId) || url;
}
// Visitor-facing Fever href. The Impact URL is applied on the server by
// /api/fever/go, after the click row is stored, so the partner link can carry
// the same opaque token the ledger records. Non-Fever URLs pass through.
export function feverGoUrl(url, opts = {}) {
  if (!url) return null;
  const dest = isFeverUrl(url) ? url : (isFeverImpactLink(url) ? unwrapFeverImpactLink(url) : null);
  if (!dest || !isFeverUrl(dest)) return null;
  const q = new URLSearchParams({ url: String(dest) });
  if (opts.surface) q.set("surface", String(opts.surface).slice(0, 60));
  if (opts.contentId) q.set("content", String(opts.contentId));
  if (opts.offerId) q.set("offer", String(opts.offerId));
  if (opts.page) q.set("page", String(opts.page).slice(0, 160));
  return "/api/fever/go?" + q.toString();
}
export function feverOutboundHref(url, opts = {}) {
  if (!url) return url;
  const surface = typeof opts === "string" ? opts : opts.surface;
  const go = feverGoUrl(url, typeof opts === "string" ? { surface } : opts);
  return go || url;
}

// Route every outbound Ticketmaster click through the Impact redirect, and every Fever
// click through Fever's Impact link. Other providers pass through untouched. subId is
// optional; when omitted the link still attributes.
export function ticketOutUrl(url, subId) {
  if (!url) return url;
  if (isFeverUrl(url) || isFeverImpactLink(url)) return feverOutboundHref(url, { surface: subId });
  if (!isTicketmasterFamily(url)) return url;
  return tmImpactLink(url, subId) || url;
}

// Server redirect path for Ticketmaster-family event links. The UI never renders
// the raw ticketmaster.com URL; it links here, and this route validates the
// destination, applies Impact tracking server-side, and emits
// provider_redirect_started.
export function ticketmasterGoUrl(url, opts = {}) {
  if (!url) return null;
  const q = new URLSearchParams({ url: String(url) });
  if (opts.surface) q.set("surface", String(opts.surface));
  if (opts.contentId) q.set("content", String(opts.contentId));
  if (opts.offerId) q.set("offer", String(opts.offerId));
  if (opts.page) q.set("page", String(opts.page).slice(0, 160));
  if (opts.rank !== undefined && opts.rank !== null && String(opts.rank).trim() !== "") {
    q.set("rank", String(opts.rank));
  }
  return "/api/ticketmaster/go?" + q.toString();
}

const HOTELY = /lodging|hotel|motel|resort|bed_and_breakfast|guest_house/;
const HOTEL_SURFACE_RX = /^[a-z0-9_]{3,60}$/;
const HOTEL_ISO_DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
// Shared earning hotel path. The server owns Stay22 attribution and destination.
export function hotelGoUrl(place, location, opts = {}) {
  if (!place?.name?.trim() || !isTrueLodging(place)) return null;
  // 2026-09-23 fail-closed gate (lib/hotelBookingVerification.js). An audit of
  // all 394 served hotels found only 40 whose Stay22 handoff actually lands on
  // the property named on the card; 79 landed on a different business and 250
  // on a generic area list. isTrueLodging proves the card IS a hotel, never
  // that the outbound link reaches THAT hotel, so it cannot be the gate on its
  // own. No verification record means no link — absence of evidence fails.
  if (!isHotelBookingVerified(place)) return null;
  const exactId = exactHotelLinkId(place);
  const address = String(place.address || place.city || location || "").trim();
  // An exact hotel page needs no address; the older name search does.
  if (!address && !exactId) return null;
  const rawSurface = typeof opts?.surface === "string" ? opts.surface.trim().toLowerCase() : "";
  const surface = HOTEL_SURFACE_RX.test(rawSurface) ? rawSurface : "hotel_booking";
  const q = new URLSearchParams({ name: place.name, ...(address ? { address } : {}), surface });
  // The card's own id when the server can resolve it, else its Google place id.
  const contentId = isHotelBookingVerified({ id: place.id }) ? place.id : exactId || place.id;
  if (contentId) q.set("content", contentId);
  // 2026-09-22: forward coordinates only when BOTH are finite numbers, so
  // /api/hotels/go's normalizedHotelLocation (lib/hotelRedirect.js) can anchor
  // the outbound Booking.com search on this exact property instead of a
  // generic results page. One missing/bad value here still means no lat/lng
  // reaches the route — normalizedHotelLocation fails the pair closed either way.
  const lat = Number(place.lat);
  const lng = Number(place.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    q.set("lat", String(lat));
    q.set("lng", String(lng));
  }
  const checkin = typeof opts?.checkin === "string" ? opts.checkin.trim() : "";
  const checkout = typeof opts?.checkout === "string" ? opts.checkout.trim() : "";
  if (HOTEL_ISO_DAY_RX.test(checkin) && HOTEL_ISO_DAY_RX.test(checkout) && checkout > checkin) {
    q.set("checkin", checkin);
    q.set("checkout", checkout);
  }
  return "/api/hotels/go?" + q.toString();
}

// v4.44: Stay22 LinkSwap owns hotels. We emit a PLAIN Booking.com search link and
// Stay22's site-wide script rewrites it into the highest-paying hotel commission
// (Booking, Expedia, Hotels.com...) automatically. No CJ wrapper = no duplicate
// attribution. Stay22 optimizes which provider pays most, per booking.
export function hotelUrl(place) {
  if (!place || !place.name) return null;
  const types = ((place.types || []).join(" ")).toLowerCase();
  if (!HOTELY.test(types)) return null;
  // v4.66: lodging-typed outdoor operations (canoe outposts, campgrounds)
  // must not get a Booking.com rates button.
  const nm = place.name;
  if (/campground|rv_park/.test(types) && !/hotel|resort|inn\b|suites|motel|lodge\b/i.test(nm)) return null;
  if (/canoe|kayak|paddle|outpost|outfitter|campground|camp\b|rv park|marina|airboat/i.test(nm) && !/hotel|resort|inn\b|suites|motel|lodge\b/i.test(nm)) return null;
  const city = cityFrom(place.address);
  return "https://www.booking.com/searchresults.html?ss=" + encodeURIComponent(place.name + (city ? " " + city : ""));
}

// ── REMOVED 2026-08-26 — UBER EATS, PERMANENTLY (owner directive, this date:
// "remove the uber eats permanently because it is not working. i want uber
// eats deleted"). uberEatsUrl() and uberEatsGoUrl() are gone, with the
// /api/eats/go and /api/eats/check routes, the /order-in page, and every
// delivery/pickup CTA that fed them. The affiliate application never landed,
// so with no template every click was an UNTRACKED handoff — free traffic to
// Uber out of a high-intent category (the vrboUrl/hotelSearchUrl class of
// leak, live in production and confirmed by this date's audit: /api/eats/go
// 302'd straight to a bare ubereats.com search). Do not re-add an Uber Eats
// path: if delivery affiliation ever lands, it must arrive as a NEW provider
// behind /api/commerce/go with requireTracking, never as a template-wrapped
// client link. Restaurants and cafés fall to the Maps "See menu" CTA, which
// is honest and free.

// ── v6.37: VRBO vacation rentals (Expedia Group affiliate) ──────────────────
// Whole-home market browsing beside the hotel's own rates action. Only our
// earning route reaches the client; CJ wraps a verified server-side market.
// `surface` is the CJ sid (guide vs detail). Omitted stays the detail-sheet
// tag so an existing caller cannot lose attribution.
export function vrboUrl(locNameOrCity, surface) {
  const offerId = vrboMarketOfferId(locNameOrCity);
  if (!offerId) return null;
  const tag = String(surface || "").replace(/[^\w.:-]/g, "").slice(0, 40) || "detail_vacation_rentals";
  return "/api/commerce/go?provider=vrbo&offer=" + encodeURIComponent(offerId) + "&surface=" + encodeURIComponent(tag);
}
