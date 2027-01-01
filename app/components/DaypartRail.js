"use client";

// app/components/DaypartRail.js — the rail menu.
//
// WHAT IT REPLACES: the hero swipe rail (app/home.js HeroRail, eight cards
// reachable only by swiping) plus the category tile row. Both navigated with
// window.location.assign() inside onClick, which means a crawler reading the
// homepage found NO links to /best-beaches, /hidden-gems, /date-night, /family
// or /trending-now at all. Every tile here is a real <a href>, so the homepage
// finally links to the pages it has always been about.
//
// THE TWO RULES THIS COMPONENT ENFORCES
//
// 1. The hour decides what LEADS, never what EXISTS. Every registered rail renders in
//    every daypart; an off-peak one is parked on the right, one swipe away.
//    Hiding a card the visitor came for is worse than showing it late.
//    (lib/dayparts.js orderFor)
//
// 2. Every rail owns exactly ONE axis. If a rail's axis-true pool is too thin
//    to fill, it renders an honest line and its route link — never someone
//    else's places wearing its name. (lib/railsData.js MIN_CARDS)
//
// HYDRATION: the server cannot know the visitor's clock, so it renders the
// daypart the CITY is in at regeneration and the browser corrects it in an
// effect after mount. First client render matches the server byte for byte;
// the reorder is an ordinary state update, not a mismatch.
//
// THE CLOCK: siteHourFloat(now, tzForPoint(lat,lng)) from lib/nowContext.js —
// never new Date().getHours(). Venue-local, not device-local: a reader in
// Seattle at 6pm PT looking at Orlando is looking at a 9pm ET city, and the
// rail must lead with tonight, not the afternoon. scripts/check-one-clock.mjs
// enforces this; scripts/test-dayparts.mjs proves the four bands never
// contradict nowContext's three.
import { useRaysWorldSeriesPoster } from "./useRaysWorldSeriesPoster.js";
import { isRaysLivePoster } from "../../lib/raysWorldSeriesPoster.js";
import { openShareFlow } from "../../lib/shareFlow.js";
import { browsePosition, restoreBrowsePosition } from "../../lib/restoreBrowsePosition";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { guideForPlaceRail } from "../../lib/guideDiscovery.js";
import { GuideDiscoveryContext } from "./GuideDiscoveryContext";
import { applyCuratorPicks, useCuratorPicks } from "../../lib/curatorPicks.js";
import { settleRescored, rescoredIds } from "../../lib/lawfulOrder.js";
import dynamic from "next/dynamic";

// LAZY, and not for tidiness — for the homepage's JS budget, which this change
// blew through on Vercel (500.0KB gz against a 500KB gate,
// scripts/check-bundle.mjs). IconicPlaceCard brings businessStatus, ranking,
// score, google, price, commerce, placePartnerPicks, dining, placeOverrides and
// tags with it. These stay dynamic() chunks. A cold visit now mounts the
// featured drop immediately, so that one chunk is requested on load. It is
// still not in the eager homepage graph. The crawlable link remains the
// tile's own href.
const GuideDiscoveryCard = dynamic(() => import("./GuideDiscoveryCard"), { ssr: false });
const IconicPlaceCard = dynamic(() => import("./IconicPlaceCard"), {
  ssr: false,
  loading: () => <PlaceCardSkeleton count={1} />,
});
// Lane E (2026-09-07) — "Worth the Extra Miles", the long-distance tail
// UNDER the Worth the Drive drop. Its own chunk, its own route
// (/api/extra-miles), its own selector (lib/extraMiles.js): it never reads
// `shown.places.drive` and buildDrivePool never reads it, so the 12–27 mile
// cards above it are byte-identical with or without it. Renders nothing
// until it has a real answer, and nothing at all when the reader is outside
// its 30–180 mile band of every governed park.
const ExtraMilesTail = dynamic(() => import("./ExtraMilesTail"), { ssr: false, loading: () => null });
// v8.12 — the owner's top-20 trends, back on the page (owner, 2026-08-18:
// "the exploding trends do not have the 20 top trending items"). Mounted
// INSIDE the trending drop only — behind a click, so it stays off the
// homepage's critical path (same ssr:false budget rule as the card above).
// Data: Google walk first (loadProvidedTrendList), then /api/trends/nearby
// as the owner-list floor when the walk 502/503s or finds nothing. The
// nearby route fail-softs missing config to that same in-repo list.
const TrendingRails = dynamic(() => import("./TrendingRails"), { ssr: false });
// v8.92 — same lazy contract as the trend list above it: the Date Night intent
// rails render only inside their own open drop, so none of this reaches the
// homepage's critical path (scripts/check-bundle.mjs, and the reason
// IconicPlaceCard is lazy here at all).
const ComposedRailFallback = () => (
  <div className="wf8-composed-loading" style={{ minHeight: "85dvh" }} role="status" aria-busy="true" aria-label="Loading picks">
    <div className="wf-rail wf-rail-exploding" aria-hidden="true">
      <PlaceCardSkeleton count={3} as="div" />
    </div>
  </div>
);
const DateNightRails = dynamic(() => import("./DateNightRails"), { ssr: false });
// Birthday uses the same lazy multi-rail contract: the seven evidence-gated
// rails are absent from the homepage bundle until its postcard is opened.
const BirthdayRails = dynamic(() => import("./BirthdayRails"), { ssr: false, loading: ComposedRailFallback });
// Family Day uses the same in-place poster drop as Date Night and Birthday.
// Its ten rails stay out of the first-load bundle and mount only after a tap.
const FamilyDayPage = dynamic(() => import("./FamilyDayPage"), { ssr: false, loading: ComposedRailFallback });
const BreakfastRails = dynamic(() => import("./BreakfastRails"), { ssr: false });
const WorthEatingRails = dynamic(() => import("./WorthEatingRails"), { ssr: false });
const LunchBreakRails = dynamic(() => import("./LunchBreakRails"), { ssr: false });
const TodayDiscoveryRails = dynamic(() => import("./TodayDiscoveryRails"), { ssr: false, loading: ComposedRailFallback });
const FallIntentRails = dynamic(() => import("./FallIntentRails"), { ssr: false, loading: ComposedRailFallback });
const ChristmasIntentRails = dynamic(() => import("./ChristmasIntentRails"), { ssr: false, loading: ComposedRailFallback });
const GreenvilleHomePicks = dynamic(() => import("./GreenvilleHomePicks.js"), { ssr: false, loading: ComposedRailFallback });
// Grand Openings (owner 2026-12-10): the same lazy in-place drop as Christmas.
const GrandOpeningRails = dynamic(() => import("./GrandOpeningRails"), { ssr: false, loading: ComposedRailFallback });
const SummerIntentRails = dynamic(() => import("./SummerIntentRails"), { ssr: false, loading: ComposedRailFallback });
const NightOutRails = dynamic(() => import("./NightOutRails"), { ssr: false, loading: ComposedRailFallback });
const CreatorPicksRails = dynamic(() => import("./CreatorPicksRails"), { ssr: false });
// Warm only the poster the reader points to or focuses. Keep all other lazy
// chunks off the critical path and leave public inventory reads to the opener.
const POSTER_MODULES = {
  trending: () => import("./TrendingRails"),
  datenight: () => import("./DateNightRails"),
  birthday: () => import("./BirthdayRails"),
  breakfast: () => import("./BreakfastRails"),
  eat: () => import("./WorthEatingRails"),
  break: () => import("./LunchBreakRails"),
  today: () => import("./TodayDiscoveryRails"),
  augtober: () => import("./FallIntentRails"),
  halloween: () => import("./FallIntentRails"),
  christmas: () => import("./ChristmasIntentRails"),
  season: () => import("./SummerIntentRails"),
  tonight: () => import("./NightOutRails"),
};
function preparePoster(id) {
  const load = POSTER_MODULES[id];
  if (load) load().catch(() => {});
}

import { DAYPARTS, partForHour, orderFor, christmasLeads, newYearLeads, railHref, dateNightIntentHref, LEGACY_HERO_EVENT } from "../../lib/dayparts.js";
import { landingSkipsDefaultPoster } from "../../lib/searchDeepLink.js";
import { HOME_SHELF_ATTR } from "../../lib/homeLanding.js";
import { siteHourFloat, tzForPoint } from "../../lib/nowContext.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { useNewYearsPosterYear, useSiteToday } from "../../lib/siteDayClock.js";
import { railOnPosterTrack } from "../../lib/posterSeasons.js";
import { firstDropPosterId, posterDropLive } from "../../lib/posterSeasons.js";
import { railArt, railArtSrcSet, railArtFallback, railTint, RAIL_ART_SIZES, railArtSize } from "../../lib/rails.js";
// Chef and Augtober open the same pop-down shell as every other rail. Their
// answers stay lazy: Chef's testimony is static; FallIntentRails fetches the
// owned, cached ten-rail collection only after the Augtober poster is opened.
import { RON_DUPRAT_TOP7, chefPickPlaces } from "../../lib/chefPicks.js";
import { servableRows, isNowRail } from "../../lib/daylight.js";
// `cityLabel` is aliased because this component already takes a prop by that
// name. The import is the LAW (never "you", never "your area"); the prop is a
// string the caller handed down.
import KeyWestOpeningPick from "./KeyWestOpeningPick";
import { emptyRailLive, liveFromRailsResponse, mergeRailPage, isFailedRailsResponse, cityLabel as honestCityLabel } from "../../lib/locationHonesty.js";
// Paging and Lunch Break need this only after a poster opens. Keep the reuse
// machinery outside the homepage's eager graph and its fixed bundle budget.
const fetchJsonWithDeadline = (url, options = {}) => {
  let expired = false;
  return settleLoad(async () => {
    const { fetchPosterJson } = await import("../../lib/posterJson.js");
    if (expired) throw new Error("poster module deadline");
    return fetchPosterJson(url, options);
  }, { timeoutMs: options.timeoutMs || RAILS_LOAD_TIMEOUT_MS }).then((result) => {
    expired = true;
    if (!result.ok) throw new Error(result.reason || "poster request failed");
    return result.data;
  });
};
import { observePosterPerformance } from "../../lib/posterPerformance.js";
import { railScrollNeedsMore, railUsesSharedPaging, railHasNextPage, railPageScope, isCurrentRailPageScope, settleRailPageStateForScope, SHARED_POOL_COMPOSER_RAILS } from "../../lib/railResponse.js";
import { posterImgIsReady, bindPosterArtReady, posterImgInTile } from "../../lib/posterArtReady.js";
// v8.46 — THE GREY BOX, AGAIN. lib/loadState.js was written on 2026-08-12 for
// the owner's screenshot of THIS RAIL ("What Should We Do Today?" expanded over
// an empty grey box) and BestNearby/TodaysBest were moved onto it. This
// component never was, so it kept the defect the module exists to kill: the
// skeleton was the final `else` of the render chain, reached whenever
// `shown.places[id]` was empty — which is ALSO what a still-in-flight fetch, a
// failed fetch, and a genuinely uncovered location all look like. Three
// different facts, one indistinguishable grey box, no way out of it.
import { settleLoad, LOAD_PENDING, LOAD_FAILED, LOAD_TIMEOUT_MS, isPending, isFailed } from "../../lib/loadState.js";
// v8.99 — city resolution, EXACT, before any coordinate gets snapped. See the
// "WHY THE CITY IS RESOLVED HERE" comment beside resolveCitySlug() below.
// lib/landingCities.js and lib/railCoverage.js are both plain data/math with
// zero imports — safe in this "use client" file, unlike lib/landing.js
// (server-only: React components and DB access at module scope) which the
// route this component calls actually reads its city table from.
import { COVERED_CITIES } from "../../lib/landingCities.js";
import { nearestCoveredCity, COVERAGE_MI } from "../../lib/railCoverage.js";

// Reader-facing rails are inventory-only now. Ten seconds is the visible
// browser deadline; it sits outside the server's 9s compute budget and still
// keeps the late-response lane below, so recovery never requires a refresh.
export const RAILS_LOAD_TIMEOUT_MS = 10000;
// How long a reader may look at a silent skeleton before it explains itself.
// Well inside RAILS_LOAD_TIMEOUT_MS — the point is to speak DURING the wait,
// not to shorten it — and past the p50 of a warm response (measured 2026-08-27
// on production from a cold cache cell: request out at 1.8s, answered at 5.3s,
// cards on screen at 6.4s), so a normal load never shows it at all.
export const RAIL_VOICE_MS = 6000;

// ── THE PHOTO WINDOW (v8.76) ────────────────────────────────────────────────
//
// MEASURED on production 2026-08-27, iPhone 14 viewport, ONE tap on "Actually
// Worth Eating":
//
//     189 place cards rendered
//     189 <img loading="eager">
//     189 downloaded and decoded
//     257.4 MB of decoded bitmap
//
// iOS Safari kills a content process that crosses its memory limit and shows
// "A problem repeatedly occurred" — which is the owner's screenshot, taken one
// minute after his screenshot of this rail loading. Not a slow rail. The tab
// dying.
//
// THIS WAS SELF-INFLICTED, and by the same hand on the same day. v8.70 (#985)
// fixed a real bug — `loading="lazy"` never fires inside .wf8-pcrail, so lazy
// there means NEVER, and the drop was a wall of blank grey boxes — by opting
// every card in the drop out of lazy. The guard written for it asserts the drop
// opts out and that nothing else does. It never asked HOW MANY CARDS THE DROP
// HOLDS, because the owner deliberately removed every card ceiling
// (scripts/check-no-card-cap.mjs enforces that there is no MAX, twice).
//
// Both rules are right. "No card cap" is the owner's product decision. "Eager
// in this container" is a measured browser fact. TOGETHER they multiply into a
// quarter of a gigabyte of bitmap, and nothing in 436 guards was looking at the
// product.
//
// So the ceiling goes on the PHOTOS, never on the cards. Every place the reader
// earned is still in the rail, still ranked, still scrollable, still counted.
// What is bounded is how many of them hold a decoded image at once: a window
// that follows the scroll. Outside it a card renders its monogram — a designed
// state this card already has — and the photo returns from the HTTP cache the
// moment the window reaches it again.
//
// ~3.4 cards are visible at a time (--wf8-pcvis). The window is wider than
// that on both sides so a normal swipe never outruns it, and at 20 cards the
// worst case is about 27MB of bitmap instead of 257MB.
export const PHOTO_WINDOW_BACK = 6;
export const PHOTO_WINDOW_AHEAD = 10;

// ── THE DROP MOUNTS IN CHUNKS (v8.77) ───────────────────────────────────────
//
// MEASURED on production 2026-08-27, iPhone 14 viewport at 4x CPU throttle
// (roughly a mid-range phone under load), ONE tap on a rail:
//
//     8 long tasks · 959 ms of blocked main thread · worst single task 275 ms
//
// A "long task" is >50ms where the main thread cannot respond to anything. For
// nearly a full second after the tap the page is frozen: no scroll, no tap, no
// paint. That is the owner's report — "it's, like, super glitchy, the site
// jitters, it takes a long time to load everything."
//
// The cause is not the network and not the images. It is 189 IconicPlaceCards
// — each with its own hooks, action wiring and score badge — being constructed,
// laid out and painted inside a SINGLE synchronous render.
//
// The answer is not fewer cards. The owner removed every card ceiling twice and
// check-no-card-cap.mjs holds him to it, and he is right: the list is the
// product. The answer is to stop doing all the work in one task. The first
// chunk covers well past the first screen (~3.4 cards visible) so the reader
// sees a full rail immediately; the rest arrive on idle frames, before any
// thumb can reach them. Nothing is dropped — check-drop-photo-window.mjs
// asserts the count provably converges on the full list.
export const DROP_FIRST_CHUNK = 12;
export const DROP_CHUNK = 6;
export const DROP_SCROLL_QUIET_MS = 160;

// ── AND THE PHOTO WINDOW MOVES IN STEPS ─────────────────────────────────────
//
// MEASURED the same way, six thumb swipes across the open rail:
//
//     10 long tasks · 1046 ms blocked · worst 155 ms
//
// The window's bounds are card indices, so they changed on almost every scroll
// tick, and each change re-renders this component — every mounted card with it.
// Bailing out on unchanged bounds (which it already did) does nothing when the
// bounds genuinely change 40 times in a swipe.
//
// Quantising to a step is the cheap half of the fix: the window still follows
// the reader, it just snaps to multiples of DROP_CHUNK_STEP instead of to every
// card, so a full swipe changes it once or twice rather than forty times. The
// window is deliberately far wider than the step, so snapping can never leave a
// visible card outside it.
export const PHOTO_WINDOW_STEP = 8;
// v8.23 — the share intent (url, title, message body) is resolved in one pure
// module so the tile never builds a link string of its own, and so a share
// created on a dev server or a preview deploy still carries the production host
// (lib/site.js canonicalShareUrl — the "it previewed as localhost" bug).
import { railShareIntent, railSharePath } from "../../lib/railShare.js";
// v8.41 — the ONE landing, shared with the nav tabs in app/home.js. See the
// effect below and lib/landOnResults.js for why it stopped being local code.
import { landOnResults } from "../../lib/lazyLandOnResults.js";
// v8.10 (owner, 2026-08-18: "there is no explanation of what the place is").
// The ONE editorial resolver every place surface uses (#687 pattern) — known-for
// research first, pool-cached blurb second, both fail-soft, no model in the
// render path — and the ONE compressor. The drop's cards were the only place
// cards on the site rendering without their editorial line.
import useEditorialHooks from "./useEditorialHooks";
import { toHookLine } from "../../lib/editorialHook";
import { formatBeachChipBits, waterQualityKey, WATER_TONE, WATER_PLAIN_LONG } from "../../lib/beachChip.js";
import PlaceCardSkeleton from "./PlaceCardSkeleton";
import { captureOrQueue } from "../../lib/browserAnalytics";

// Same drawing as the share control everywhere else in the app (app/home.js
// HookSolo, IconicPlaceCard) so a share is one glyph in this product rather
// than three that almost match.
const ShareGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7" />
  </svg>
);

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "l" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);

function logEvent(name, props) {
  try { if (typeof window !== "undefined") captureOrQueue(window, name, props || {}); } catch (e) {}
}

// Rendered from the SAME float hour the band is chosen from, so the chip can
// never show a time that disagrees with the ordering beside it.

/** Left/right arrow enablement for a scroller, recomputed on scroll + resize. */
function useScrollEnds(ref, deps) {
  const [ends, setEnds] = useState({ atStart: true, atEnd: true });
  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth - 2;
    const atStart = el.scrollLeft <= 2;
    const atEnd = el.scrollLeft >= max;
    // v8.27 — BAIL OUT WHEN NOTHING CHANGED. This runs on every `scroll` event
    // of a rail the reader is dragging. It used to hand setEnds a FRESH OBJECT
    // each time, so the state identity always differed, React never bailed, and
    // dragging a rail re-rendered this whole component — tile track, open drop,
    // every place card, the beach-conditions effect and the editorial-hook
    // effect — at roughly 60fps for the length of the gesture. That is the
    // "jumpy and glitchy" the owner reported (2026-08-20). These are two
    // booleans: return the SAME object when they are unchanged and React stops.
    setEnds((prev) => (prev.atStart === atStart && prev.atEnd === atEnd ? prev : { atStart, atEnd }));
  }, [ref]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    sync();
    const raf = requestAnimationFrame(sync);
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync, ...(deps || [])]);
  return [ends, sync];
}

export default function DaypartRail({
  rails = [],
  localMarket = null,
  places = {},
  guides = [],
  thin = [],
  region = "fl",
  citySlug = "",
  cityLabel = "",
  lat = null,
  lng = null,
  initialDaypart = "afternoon",
  // A POINT to rank from. app/home.js passes firstPaintRailOrigin() at first
  // paint (wf_center / __wfEvPrime / DEFAULT_CENTER) so /api/rails starts
  // before locResolved. That point is not a visitor city — locName stays
  // empty until GPS / manual / /api/geo. When a real center arrives the
  // effect below refetches. Unresolved seed is still NOT "your" city.
  center = null,
  // v8.69 — THE PAID CARD INSIDE A RAIL'S DROP (owner, 2026-08-26). Already
  // geo-gated, flight-checked and hydrated by app/home.js through
  // lib/sponsoredPlaces.sponsoredRailCardNear(), so this component makes no
  // eligibility decision of its own — it places the card and renders the
  // disclosure. Null for every reader outside a sponsor's bought radius, which
  // is nearly all of them, and null on /v8 which has no location machinery.
  //
  // Distinct from `sponsor` above, which is a rail TILE (the poster in the
  // track). This is a CARD in the list behind one.
  sponsorCard = null,
  onCoverage = null,
  // v8.46 — the label the CHROME is showing the reader. The drop needs it for
  // one job only: to name the town in the honest "we're not live here yet"
  // copy. It is never used to rank anything — `center` does that — so a label
  // that disagrees with the coordinates can mislead nobody here.
  locName = "",
  // v8.46 — the way out of an uncovered/unlocated drop: home.js's recenterToMe,
  // the same one-tap GPS fix the header runs. Nullable (/v8 has no location
  // machinery); without it the drop still explains itself, it just cannot
  // offer the fix.
  onRecenter = null,
  // Opens the existing all-creators library sheet. It lives outside the
  // result-state branches below so an unlocated or uncovered reader can still
  // reach every reviewed native post.
  onBrowseCreators = null,
  // The dated, best-first, ticket-bearing inventory. Night Out requests its
  // ten-way subdivision with eventsSlot("night-out"); Date Night calls the
  // no-argument legacy surface below. Keeping the cards in home.js preserves
  // their real save / like / dislike / share state without copying it here.
  //
  // A CALLABLE, for two reasons that point the same way. It is not evaluated
  // until the events drop is actually open, so a closed drop costs nothing —
  // and that is also what keeps it on the right side of
  // scripts/test-first-screen.mjs, whose rule is that a rail prop is allowed
  // to be client-derived only when it is read inside the drop and appears
  // nowhere in the rail's own markup (the same terms memberSignalsFor and
  // applyMemberSignal are on that list under). A pre-built NODE would have
  // been content, allocated on every render of a 12k-line component for a
  // surface behind a tap.
  //
  // A callable rather than DATA because EventRailCard and its nine handlers
  // live in home.js beside the state they mutate; threading them through here
  // would be a second copy of that surface, which is how the date-night claim
  // ended up being three different rules (v8.82).
  //
  // Nullable for /v8, which has no live event feed.
  eventsSlot = null,
  trendingContext = null,
  // v8.4 — SAVE AND ITINERARY. This surface had NEITHER, and it is the one the
  // owner looks at most: the homepage rail drop. All four come from app/home.js
  // so the state is the SAME store every other surface reads — a place saved
  // here shows as saved in Favorites, and one added to a trip shows on the
  // Itinerary screen. Nullable: the /v8 preview route mounts this component
  // without them and must keep working.
  isSaved = null,
  isOnTrip = null,
  onSave = null,
  onItinerary = null,
  // v8.28 — LIKE/DISLIKE STAY ON THE RAIL, AND THEY REGISTER. The drop used to
  // omit these entirely, so IconicPlaceCard fell back to
  // <a href="/p/{id}?action=like"> and every thumb left the open rail. Same
  // store as onSave: app/home.js toggleLike / toggleDislike.
  onLike = null,
  onDislike = null,
  onShare = null,
  // v8.29.6 — BOTH SHAPES, because the two fixes that met here chose
  // differently and both callers exist. `liked` / `disliked` are the maps
  // main's PR #888 passes; `isLiked` / `isDisliked` are the predicates v8.28
  // passes, the same shape as isSaved / isOnTrip above. test-first-screen
  // requires every rail prop to be server data or a callable, and a MAP of
  // client state would break that rule if the rail rendered from it — it does
  // not: both are read only inside the drop, which emits no HTML until a card
  // is picked and is itself a next/dynamic ssr:false import.
  liked = null,
  disliked = null,
  isLiked = null,
  isDisliked = null,
  // The curator gold ("god bump") is driven by place._members.ownerPick, which
  // lib/memberSignals.js sets for the OWNER's like (ownerId is server env only
  // and is never derived on the client — that is deliberate). app/home.js
  // applies this to every pool it owns and it was NEVER applied to the rail
  // pool, so the mark could not appear on these cards even after a like landed.
  // The parent hands down ITS fetcher and ITS decorator rather than this file
  // re-deriving either: one signal source, one aggregation.
  memberSignalsFor = null,
  applyMemberSignal = null,
  // v8.17 (owner, live screenshot: "when i go on a card detail and then try
  // to go back everything is gone from the main page"). ROOT CAUSE: a rail
  // card's only open path was its /p/{id} href — a FULL NAVIGATION off the
  // homepage, so the open rail, scroll position and feed state were destroyed
  // and Back reloaded the page cold. app/home.js now passes openDetail here;
  // the card opens the detail SHEET in place (href stays as the crawlable
  // fallback), exactly like every other in-app card. Nullable for the /v8
  // preview route, which keeps the navigation behavior.
  onOpenPlace = null,
  // A sponsor/partner rail (e.g. Coconut Grove) hands its collection id up to
  // home.js, which opens the curated partner sheet — the tile never navigates.
  // `sponsor` is the synthetic rail object itself (already geo-gated by home.js,
  // or null); `onOpenPartner` is the callback its tile fires.
  sponsor: sponsorCandidate = null,
  // Synthetic live-event poster tiles (Sporting Events, Concerts), already
  // built and image-fitted by the caller, or an empty array. See
  // app/components/useLivePosterTiles.js.
  livePosters = [],
  onOpenPartner = null,
  // v8.23 — SHARE. The tile hands an intent up rather than opening a sheet
  // itself, because app/home.js already owns the hard part: on iOS a clipboard
  // write consumes the tap's transient user activation, so the native sheet has
  // to be the FIRST activation-consuming call in the handler (shareLink, v4.07).
  // A second implementation here would be a second thing to get wrong.
  //
  // The handler returns TRUE when a native sheet actually opened. False means
  // the link was only copied — and that is exactly when this card has to say so
  // itself, because on a desktop nothing else visibly happens.
  onShareRail = null,
  // v8.23 — a shared card lands as /?rail=<id> (see app/r/[rail]/page.js) and
  // opens its own drop. That is what makes the share honest: the recipient sees
  // THIS rail's picks, and the center effect above re-ranks every one of them
  // from their own location the moment geolocation resolves.
  initialRail = null,
}) {
  const sponsor = localMarket ? null : sponsorCandidate;
  const siteDay = useSiteToday(); // re-renders at midnight Eastern
  const newYear = useNewYearsPosterYear();
  const raysPoster = useRaysWorldSeriesPoster(siteDay);
  const [daypart, setDaypart] = useState(initialDaypart);
  // THE RAIL FOLLOWS THE READER. Server props are the flagship metro's ranking
  // — a real answer at first paint, and the WRONG one the moment we know the
  // visitor is somewhere else, or that /api/rails failed. covered:false and
  // thrown fetches must empty the flagship, never keep Sarasota as "your" city.
  const [live, setLive] = useState(null);
  // v8.46 — WHAT THE EMPTINESS MEANS. `live` alone cannot say: emptyRailLive()
  // is byte-identical for "the fetch is in flight", "the fetch failed" and
  // "Wayfind does not cover this town", and the render chain used to treat all
  // three as "still ranking" and show a skeleton with no way out. This is the
  // missing fact, tracked explicitly and settled by lib/loadState.js:
  //   null          — nothing has been asked yet; the server props are the answer
  //   LOAD_PENDING  — a /api/rails request is genuinely in flight (skeleton OK)
  //   LOAD_FAILED   — it failed or timed out (12s) — say so, offer a retry
  //   "uncovered"   — it answered covered:false — say so, offer the way in
  //   "live"        — real ranked places for this reader's point
  const [railLoad, setRailLoad] = useState(null);
  // ── A SKELETON MUST NOT BE MUTE (v8.75) ─────────────────────────────────
  //
  // THE OWNER'S REPORT, with a screenshot of this exact drop: "I literally
  // just try to refresh to see if anything would come up. It just looked like
  // it was doing something. But, again, it show with no results."
  //
  // REPRODUCED, 2026-08-27, iPhone 14 viewport against production with
  // /api/rails held open: the drop renders three grey placeholder cards and
  // NOTHING ELSE — no sentence, no link, no way out — for the FULL
  // RAILS_LOAD_TIMEOUT_MS. His two screenshots are the same moment at
  // different times: the grey box before the deadline, and "we couldn't reach
  // the ranking service" after it.
  //
  // The old 30s budget more than doubled the time a reader could sit in front
  // of a silent grey box. Refreshing restarted the clock, which is the loop
  // the owner was stuck in. The inventory-only path now has a 10s deadline.
  //
  // So: after RAIL_VOICE_MS the skeleton acquires a voice and an exit. Not a
  // failure — nothing has failed, and claiming otherwise would be the
  // slow-is-not-failed bug coming back — just the truth about what is
  // happening and one real thing to press. The reader is never stranded.
  const [railSlow, setRailSlow] = useState(false);
  // Which slice of the open drop may hold a decoded photo. Reset whenever the
  // reader opens a different rail, because the list underneath changed.
  const [pcWin, setPcWin] = useState({ lo: 0, hi: PHOTO_WINDOW_BACK + PHOTO_WINDOW_AHEAD });
  // How many of the open drop's cards are MOUNTED. Grows on idle frames until
  // it reaches the full list — never a ceiling, only a schedule.
  const [mounted, setMounted] = useState(DROP_FIRST_CHUNK);
  // Defer client-only inline origin href interpolation until after hydration so
  // SSR HTML and the initial client render agree (prevents React error #418 on /).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  // Mounting is background work, not scroll work. Safari has no
  // requestIdleCallback, so the old 32ms timeout assembled dozens of complex
  // cards while the reader's finger was moving. One state transition marks a
  // whole gesture; the work resumes only after the page and rail are quiet.
  const [pcScrolling, setPcScrolling] = useState(false);
  const pcScrollTimerRef = useRef(null);
  // Stable photoless twins, so a card leaving the window does not get a NEW
  // object every render and re-render the whole drop. WeakMap keyed on the row
  // itself: a new payload brings new rows and the old twins are collectable.
  const noPhotoRef = useRef(null);
  if (noPhotoRef.current === null) noPhotoRef.current = new WeakMap();
  // Same row, no photo. Memoized on the row object so a card leaving the
  // window is handed the SAME twin every render — a fresh object here would
  // re-render the whole drop on every scroll tick.
  const photoless = (row) => {
    const m = noPhotoRef.current;
    let twin = m.get(row);
    if (!twin) { twin = { ...row, photo: null, photoRef: null, photo_ref: null }; m.set(row, twin); }
    return twin;
  };
  // A failed load must be RE-CLAIMABLE (lib/loadState.js canClaim). Bumping
  // this re-runs the center effect with identical coordinates, which is what
  // makes the "Try again" button a real button and not decoration.
  const [retryNonce, setRetryNonce] = useState(0);
  // The `sponsor ? [sponsor, ...rails]` shape below is pinned verbatim by
  // check-partner-collections.mjs, so it stays exactly as written; the live
  // event tiles layer in FRONT of it rather than rewriting it.
  const railById = useMemo(() => {
    const withSponsor = [...(raysPoster ? [raysPoster] : []), ...(sponsor ? [sponsor, ...rails] : rails)];
    return new Map([...(livePosters || []), ...withSponsor].map((r) => [r.id, r]));
  }, [livePosters, sponsor, rails, raysPoster]);
  const order = useMemo(() => {
    const base = orderFor(daypart, rails.map((r) => r.id), siteDay);
    const withSponsor = [...(raysPoster ? [raysPoster.id] : []), ...(sponsor ? [sponsor.id, ...base] : base)];
    // Keep the Christmas lead and its Dec 12–25 New Year's neighbor
    // together when sponsored or campaign posters are present.
    if (christmasLeads(siteDay)) {
      const c = withSponsor.indexOf('christmas');
      if (c > 0) {
        const count = withSponsor[c + 1] === 'newyear' ? 2 : 1;
        withSponsor.unshift(...withSponsor.splice(c, count));
      }
    } else if (newYearLeads(siteDay)) {
      const nye = withSponsor.indexOf("newyear");
      if (nye > 0) withSponsor.unshift(...withSponsor.splice(nye, 1));
    }
    // Live sports follows Trending Now. Keep the fourth-slot fallback
    // for poster lineups that omit Trending.
    const live = (livePosters || []).map((r) => r.id);
    if (!live.length) return withSponsor;
    const trendingIndex = withSponsor.indexOf("trending");
    const AT = trendingIndex === -1 ? 3 : trendingIndex + 1;
    return [...withSponsor.slice(0, AT), ...live, ...withSponsor.slice(AT)];
  }, [daypart, rails, sponsor, livePosters, siteDay, raysPoster]);
  const visiblePosterIds = useMemo(() => order.filter((id) => {
    const r = railById.get(id);
    return railOnPosterTrack(r, siteDay) && (id !== "newyear" || newYear != null) && !(raysPoster && isRaysLivePoster(r));
  }), [order, railById, siteDay, raysPoster, newYear]);
  const featuredPosterId = firstDropPosterId(visiblePosterIds, (id) => railById.get(id));
  const initialPosterId = initialRail && railById.has(initialRail) && posterDropLive(initialRail, siteDay) ? initialRail : null;
  const openingPosterId = localMarket ? (christmasLeads(siteDay) ? "christmas" : "today") : initialPosterId || featuredPosterId;
  const [selected, setSelected] = useState(openingPosterId);
  const selectionPinned = useRef(Boolean(localMarket || initialPosterId));
  const loggedDefault = useRef(null);
  const defaultLanding = useRef(Boolean(localMarket) || (!selectionPinned.current && Boolean(featuredPosterId)));
  const resumePoster = useRef(false);
  const posterReturn = useRef(null);
  // True once the visitor chose or used the open poster (owner, 2026-11-16: the
  // automatic seasonal poster is for a first visit only). An untouched default
  // poster is never saved, so a quick return to / lands on the shelf.
  const posterEngaged = useRef(false);
  const cancelPosterRestore = useRef(null);
  // Retiring a seasonal collection also closes its collection in an already-open tab.
  // Shared links and Back restore follow the same annual window below.
  useLayoutEffect(() => {
    if (posterDropLive(selected, siteDay)) return;
    selectionPinned.current = true;
    defaultLanding.current = false;
    posterEngaged.current = false;
    resumePoster.current = false;
    setSelected(null);
    try { sessionStorage.removeItem("wf_poster_position"); } catch {}
    cancelPosterRestore.current?.();
  }, [selected, siteDay]);
  useLayoutEffect(() => {
    // A /?q= or /?intent= landing owns the page. The seasonal poster (Christmas
    // from Nov through Christmas Day) must not open over an empty search box.
    try {
      if (localMarket || !landingSkipsDefaultPoster(window.location.search)) return;
    } catch { return; }
    selectionPinned.current = true;
    defaultLanding.current = false;
    setSelected(null);
  }, []);
  // A returning visit lands on the poster shelf (owner, 2026-11-16). The head script marked <html> before paint
  // (lib/homeLanding.js); close the statically rendered poster and drop the mark in the same frame, so the visitor
  // never sees it open. A pinned rail (/?rail, a poster page) is never overridden.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute(HOME_SHELF_ATTR)) return;
    root.removeAttribute(HOME_SHELF_ATTR);
    if (selectionPinned.current) return;
    selectionPinned.current = true;
    defaultLanding.current = false;
    setSelected(null);
  }, []);
  useEffect(() => {
    try { if (landingSkipsDefaultPoster(window.location.search)) return; } catch { /* keep the saved poster */ }
    if (localMarket || initialRail || !["/", "/v8"].includes(window.location.pathname)) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem("wf_poster_position") || "null");
      if (saved && Date.now() - saved.ts < 30 * 60000 && railById.has(saved.id) && posterDropLive(saved.id, siteDay)) {
        selectionPinned.current = true;
        defaultLanding.current = false;
        resumePoster.current = true;
        posterEngaged.current = true;
        posterReturn.current = saved.returnPosition || null;
        setSelected(saved.id);
      } else {
        sessionStorage.removeItem("wf_poster_position");
      }
    } catch { try { sessionStorage.removeItem("wf_poster_position"); } catch {} }
  }, []);
  useEffect(() => () => cancelPosterRestore.current?.(), []);
  const [railPageState, setRailPageState] = useState({});
  const railPageInFlight = useRef(new Set());
  // A page response may outlive a city, daypart, or selected-poster change.
  // Keep the latest scope outside the request closure so its late answer is
  // rejected rather than appended to a different reader's ranked answer.
  const railPageScopeRef = useRef("");
  const trackRef = useRef(null);
  const pcRef = useRef(null);
  const menuRef = useRef(null);
  const posterOpenedAt = useRef(null);
  // v8.46 — THE SERVER PROPS ARE AN ANSWER AGAIN. dd783d8 ("leftover Sarasota
  // after Tampa") replaced `{ places, thin, … }` with `{ places: {}, thin: [] }`
  // to stop a Tampa reader inheriting the flagship's places. It over-corrected:
  // `places` and `thin` became DEAD PROPS, so before the first live payload
  // every rail was empty AND `thin` was empty — which is exactly the state that
  // fell through to the terminal skeleton. It also broke /v8 outright, which
  // passes real per-city places and never passes `center`, so `live` there is
  // permanently the honest empty.
  //
  // Reinstated safely, because the shape it feared no longer exists: the ISR
  // homepage asks railMenuData(null) (app/page.js), which by design returns
  // places:{} and every list rail in `thin` — an honest empty, not a flagship.
  // A caller that DOES pass places (/v8) is passing its own city's, and the
  // center effect still replaces them the instant the reader is somewhere else.
  const shown = live || { places: places || {}, railTotals: {}, railHasMore: {}, thin: thin || [], region: region || null, citySlug: citySlug || null, cityLabel: cityLabel || "" };
  const thinSet = useMemo(() => new Set(shown.thin), [shown.thin]);
  // v8.93.2 — A PLACEHOLDER IS NOT A MEASUREMENT (owner, 2026-08-30, two
  // screenshots two minutes apart: Tonight's Move reading "Nothing near
  // Parrish clears this bar right now" while /api/rails was returning
  // covered:true, thin:[] and FORTY places for that exact cell).
  //
  // ROOT CAUSE. app/page.js prerenders the homepage with railMenuData(null) —
  // no reader location — and that path ships
  // `thin: RAILS.filter(r => r.list).map(r => r.id)`: EVERY rail marked thin,
  // meaning "we have nothing yet". On the client `live` starts null and
  // `railLoad` starts null (not LOAD_PENDING), so `shown` falls back to those
  // server props, isPending(null) is false so the skeleton branch is skipped,
  // and thinSet.has(id) is true — and the drop states a VERDICT ABOUT HIS TOWN
  // built out of our own absence of data, before we have asked anything.
  //
  // This is v8.73's lesson one layer earlier. That fix made a pipeline CRASH
  // stop reading as scarcity; this one makes the state BEFORE the pipeline
  // stop reading as scarcity too. "Nothing clears this bar" is the strongest
  // claim this product makes about a place — it is the sentence that says our
  // silence is the town's fault — so it may only be said about a payload we
  // actually received and ranked for THIS reader.
  //
  // `answered` is exactly that and nothing more: a live payload exists. The
  // SSR thin list keeps its other job (it is still what the honest-empty
  // copy reads once a real answer confirms it), it just cannot speak before
  // one arrives.
  const answered = live != null;
  useEffect(() => {
    if (!["/", "/v8"].includes(window.location.pathname)) return undefined;
    const save = (event) => {
      try {
        if (event?.type === "click" && menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) posterEngaged.current = true;
        if (selected && posterEngaged.current) sessionStorage.setItem("wf_poster_position", JSON.stringify({ id: selected, returnPosition: posterReturn.current, ts: Date.now() }));
        else sessionStorage.removeItem("wf_poster_position");
      } catch {}
    };
    const restore = (event) => {
      const saved = event.detail?.poster;
      selectionPinned.current = true;
      defaultLanding.current = false;
      resumePoster.current = true;
      posterEngaged.current = !!saved;
      posterReturn.current = saved?.returnPosition || null;
      setSelected(saved && railById.has(saved.id) && posterDropLive(saved.id, siteDay) ? saved.id : null);
    };
    const frame = requestAnimationFrame(save);
    window.addEventListener("pagehide", save);
    document.addEventListener("click", save, true);
    window.addEventListener("wf:restore-browse", restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("click", save, true);
      window.removeEventListener("wf:restore-browse", restore);
    };
  }, [selected, railById, siteDay]);
  // NOTE on `artStale`: a rail can be renamed in code while the reader keeps
  // seeing the old claim, because the headline on these tiles is PIXELS.
  // `trending` still reads "EXPLODING TRENDS NEAR YOU" in the artwork, and the
  // Exploding Trends accordion is dark (removed 2026-08-16). The stale tile is
  // hidden — do not remount the accordion; do not advertise a dark surface.
  // A SPONSOR tile (a geo-gated neighborhood partner, e.g. Coconut Grove) is
  // injected here as a SYNTHETIC rail — home.js passes it already gated by the
  // reader's location, or null. It is NOT added to lib/rails.js RAILS, so the
  // canonical 15-rail identity/route/rotation guards are untouched; it just
  // rides the same tile markup and pins to the FRONT ("Top Sponsor").
  // LIVE EVENT POSTERS ride the same synthetic-rail mechanism as `sponsor`
  // (never added to lib/rails.js RAILS, so the canonical rail identity, route
  // and rotation guards stay untouched) and pin to the FRONT of the track,
  // ahead of the sponsor tile. Owner direction 2026-09-17: the Sporting Events
  // and Concerts posters are posters IN this rail, at the same size as every
  // other poster.
  const allRails = useMemo(() => {
    const withSponsor = [...(raysPoster ? [raysPoster] : []), ...(sponsor ? [sponsor, ...rails] : rails)];
    return [...(livePosters || []), ...withSponsor];
  }, [livePosters, sponsor, rails, raysPoster]);
  const band = DAYPARTS[daypart] || DAYPARTS.afternoon;
  useEffect(() => {
    if (selectionPinned.current || !featuredPosterId) return;
    const rail = railById.get(featuredPosterId);
    if (!rail) return;
    setSelected((cur) => (cur === featuredPosterId ? cur : featuredPosterId));
    if (loggedDefault.current === featuredPosterId) return;
    loggedDefault.current = featuredPosterId;
    if (posterOpenedAt.current == null) {
      posterOpenedAt.current = typeof performance !== "undefined" ? performance.now() : null;
    }
    logEvent("rail_open", {
      rail_id: featuredPosterId,
      rail_title: rail.title,
      daypart,
      region: shown.region,
      city: shown.citySlug,
      position: order.indexOf(featuredPosterId) + 1,
      src: "default",
      has_places: Number(shown.railTotals?.[featuredPosterId]) || (shown.places[featuredPosterId] || []).length,
      header_city: honestCityLabel(locName) || null,
    });
  }, [featuredPosterId, railById, daypart, order]);

  // Re-rank when the reader is meaningfully somewhere else. The threshold is
  // generous on purpose: a few miles is the same market and refetching on every
  // GPS jitter would spend a request to return an identical list.
  // The point the current `live` payload was ranked for. `null` until the first
  // fetch, which is how "we have never had an answer for this reader" stays
  // distinguishable from "we have one and it is for right here".
  // ~0.7mi. One definition, read by the move test and by the request URL, so a
  // reader can never be judged "moved" at a precision the CDN key does not share.
  //
  // WHY THIS IS STILL 0.01° AND NOT COARSER (measured 2026-09-06, cold-rail-
  // cache investigation). /api/rails cold-cell latency is real and repeatedly
  // measured (this file's own comments below, plus three project docs on
  // 2026-08-27 and 2026-08-30): 4-9s typical, one production request observed
  // past 30s. The obvious fix is a coarser client snap — fewer distinct CDN
  // keys per metro means a cell is more likely to already be warm — and that
  // was the working hypothesis going in, with 0.05° (~3.4mi, comfortably under
  // the tightest reader-origin gate in the product, `break`'s 8mi in
  // lib/railSelect.js) proposed as the replacement.
  //
  // IT DOES NOT HOLD UP. Compared against real production /api/rails
  // responses — exact coordinate vs. the same point snapped, `&city=` pinned
  // so the comparison is pure re-ranking, not a city change — across Sarasota,
  // Parrish, Tampa, Orlando, Venice and Bradenton, 12 sample points each:
  //
  //     grid    rails touched      card-slot diffs     order diffs
  //     0.01°   0 / 180 (0%)       0 / 3,586 (0%)       0      <- today, unchanged
  //     0.02°   51 / 180 (28%)     175 / 3,596 (4.9%)   228
  //     0.05°   101 / 180 (56%)    452 / 3,608 (12.5%)  484
  //
  // Today's grid is invisible — 0/180 rails differed from the unsnapped
  // answer across every sample. Doubling it to 0.02° already changes what a
  // reader sees on the majority of sample locations, well before reaching the
  // originally proposed 0.05°. The mechanism is not a slow continuous drift:
  // lib/railSelect.js's pickNearThenWiden() is an ALL-OR-NOTHING cliff (enough
  // candidates within `nearMi` and the widened set never runs at all), and
  // lib/wayfindScore.js's FAR_MILES=17 score term is a second cliff — a
  // reader's snapped origin moving by as little as a mile can flip a
  // borderline place across either one and swap a rail's membership between
  // "everything within a few miles" and "the widened list reaching 25+ miles
  // away". This is a property of the ranking, not of exactly how coarse the
  // snap is: it costs some visible drift long before it buys the ~25x
  // CDN-key reduction the wider grid was chosen for.
  //
  // A SEPARATE, MORE SERIOUS DEFECT the same measurement surfaced: nearestCity
  // (app/api/rails/route.js) picks among the covered cities by raw distance, and
  // several of those towns sit far closer together than the ~13km "break"
  // gate this change was originally scoped against — Palmetto and Bradenton
  // are 1.56 MILES apart. A 0.05° snap (max positional error ~2.3mi) can move
  // a reader standing in one of those towns across the boundary into the
  // OTHER town's whole answer — not a re-ranked card, a different city label,
  // different curated board, different everything. Measured directly: a
  // realistic point near Sarasota snapped straight into Siesta Key's payload.
  // That is exactly the claim lib/locationHonesty.js and this file's own
  // comments elsewhere exist to prevent ("Sarasota-as-you" for a Parrish
  // reader), and it gets WORSE, not better, the coarser the shared grid gets.
  //
  // THE FIX SHIPPED INSTEAD (resolveCitySlug, below) closes that second
  // defect for good — city selection now runs on the reader's EXACT point,
  // never on a coordinate that is about to be rounded for cache-key reasons —
  // and this comment is the reason the numeric grid itself stays put rather
  // than widening on the strength of the original arithmetic alone.
  // scripts/check-rails-geo-grid.mjs pins both halves of this: the grid
  // constant, and that every /api/rails request carries an exact `city=`.
  const snapPre = (v) => Math.round(v * 100) / 100;
  // WHY THE CITY IS RESOLVED HERE, EXACTLY, BEFORE THE SNAP ABOVE. This is the
  // identical call app/api/rails/route.js makes server-side —
  // nearestCoveredCity(COVERED_CITIES, lat, lng, COVERAGE_MI) — run here on
  // `center`'s real value, before `snapPre` rounds it for the request URL. The
  // route already prefers an explicit `&city=` over its own nearestCity(la,
  // ln) (`asked = sp.get("city"); slug = COVERED_CITIES[asked] ? asked :
  // nearestCity(la, ln)`), so sending it is enough: city selection stops being
  // sensitive to the snap grid at all, at any width, forever — closing the
  // Palmetto/Bradenton-class defect above without touching the ranking
  // precision the rest of this file depends on. A point outside every city's
  // COVERAGE_MI resolves to `null` and is simply not sent, so the server's own
  // out-of-coverage fallback (nearestCity(la, ln) on the snapped point, honest
  // `covered:false` past that) is untouched.
  const resolveCitySlug = useCallback((la, ln) => nearestCoveredCity(COVERED_CITIES, la, ln, COVERAGE_MI), []);
  const lastPointRef = useRef(null);
  useEffect(() => {
    if (localMarket) return undefined;
    if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) {
      // A CALLER THAT ALREADY NAMED THE CITY. /v8?city=orlando ranks on the
      // server for a city IT chose and hands the result down in `places` plus
      // that city's own point in lat/lng. There is no reader location to wait
      // for and none is claimed — the page's own <h1> says which city this is —
      // so the server props are the answer, not a placeholder. The ISR homepage
      // is untouched by this: railMenuData(null) returns lat/lng null, so it
      // still falls through to the honest empty below and can never present a
      // flagship metro as the visitor's town.
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setLive(null);
        setRailLoad("live");
        return undefined;
      }
      // No point from either side. Geolocation is probably still resolving
      // (8s GPS timeout, then the /api/geo fallback), so this IS pending — but
      // pending with a DEADLINE, on the same clock loadState uses. A reader who
      // blocked location, or whose fix never lands, gets a sentence and a
      // button instead of the grey box that could previously sit there for the
      // life of the tab.
      setLive(emptyRailLive());
      setRailLoad(LOAD_PENDING);
      const settleUnlocated = setTimeout(() => setRailLoad("unlocated"), LOAD_TIMEOUT_MS);
      return () => clearTimeout(settleUnlocated);
    }
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const R = 3958.8, r = (d) => (d * Math.PI) / 180;
      const s2 = Math.sin(r(center.lat - lat) / 2) ** 2
        + Math.cos(r(lat)) * Math.cos(r(center.lat)) * Math.sin(r(center.lng - lng) / 2) ** 2;
      // v8.7 (owner, 2026-08-18: "leverage the exact user location … show
      // everything that is the best near the user"). Was 20 miles — inside the
      // same metro the rail kept the city-hall ranking while the map measured
      // from the reader, and a Parrish reader saw Sarasota-centre miles on
      // every card. 1.5mi still absorbs GPS jitter; a real move re-asks.
      //
      // v8.30 — THE BAND IS PART OF THE ANSWER NOW, so it joins the point in
      // this test. The today card holds the owner's handpicked board for the
      // CURRENT band only, and a reader who has not moved an inch still needs a
      // new payload the moment the clock crosses into the next one — otherwise
      // the morning board sits there all evening. Standing still inside the
      // band the server already rendered is still free.
      if (R * 2 * Math.asin(Math.sqrt(s2)) < 1.5 && daypart === initialDaypart) {
        // The reader is standing where the server already ranked, in the band
        // it ranked for: the server props ARE the live answer. `live = null`
        // now means exactly that, because `shown` falls back to those props.
        setLive(null);
        setRailLoad("live");
        return undefined;
      }
    }
    if (typeof window !== "undefined" && daypart !== partForHour(siteHourFloat(new Date(), tzForPoint(lat, lng)))) {
      return undefined;
    }
    let cancelled = false;
    // ── WIPE ON A MOVE, NOT ON A RETRY ────────────────────────────────────
    // This used to blank every rail before EVERY fetch. Combined with a cold
    // request measured at 25s, that is 25 seconds of empty rails for a reader
    // who was already looking at correct ones — and if the request then missed
    // its deadline, the blank stayed and got a failure message on top.
    //
    // The honesty rule this wipe exists for is about LOCATION, not freshness:
    // places ranked for somewhere else must never sit under "near you". So the
    // wipe follows the point. A reader who moved gets the blank immediately,
    // because what is on screen is now about the wrong town. A reader who
    // pressed Try again, or whose clock crossed a daypart edge, is standing
    // exactly where those cards were ranked — keeping them is the honest
    // answer, and blanking them was only ever an accident of ordering.
    const pointKey = `${snapPre(center.lat)},${snapPre(center.lng)}`;
    const moved = lastPointRef.current !== null && lastPointRef.current !== pointKey;
    if (moved || lastPointRef.current === null) setLive((prev) => (moved ? emptyRailLive() : prev));
    lastPointRef.current = pointKey;
    setRailLoad(LOAD_PENDING);
    // Snapped to ~0.7mi so the CDN sees a countable set of URLs per metro, not
    // one per GPS fix. The server re-measures every distance from this point.
    const snap = snapPre;
    // Resolved from the UNSNAPPED center, on purpose — see resolveCitySlug's
    // own comment above. `null` (out of coverage) sends no override at all.
    const citySlug = resolveCitySlug(center.lat, center.lng);
    // v8.46 — SETTLED, ALWAYS. Through lib/loadState.js, the module written for
    // this exact grey box: the 12s timer is armed BEFORE the request, so a
    // black-holed connection, a sleeping device and a promise nothing ever
    // resolves all reach LOAD_FAILED instead of leaving the skeleton up. The
    // old chain had a .catch for rejections and nothing at all for a fetch that
    // simply never settles — the one failure mode that looks like slowness.
    // ── SLOW IS NOT FAILED (v8.73) ────────────────────────────────────────
    //
    // MEASURED on production for a Bradenton reader, 2026-08-27:
    //     warm CDN hit          0.45 – 0.68 s
    //     cold origin recompute 6.7 – 7.9 s, one observed at 40s+
    //     server-side rebuild   7.4 s typical, 25.4 s genuinely cold
    //     payload               580 – 740 KB over LTE
    //
    // The old path could fall through to live Google searches and routinely
    // exceeded 12s. Rail pool reads are now inventory-only, and the compact
    // compute budget lets the browser settle at 10s without waiting for the
    // platform's 30s kill. Existing cards are still never wiped on a retry.
    //
    // The deadline still exists — a black-holed connection must not leave a
    // skeleton up forever, which is what lib/loadState.js was written for. What
    // changed is what happens at each end of it:
    //
    //   • the response is applied WHENEVER it lands, even after the deadline.
    //     `settleLoad` resolving does not cancel the fetch, so a 25s answer
    //     still fills the rails instead of being discarded.
    //   • the deadline expiring no longer wipes what is already rendered.
    //     Nothing is ever taken away from the reader to show them an error.
    //   • a NON-OK HTTP response is distinguished from a transport failure.
    //     `r2.json()` on a Vercel 504 HTML page threw and was reported as
    //     "couldn't reach", which sent every future reader of this code
    //     hunting a network problem that was really a slow origin.
    let landed = false;
    const apply = (j) => {
      if (cancelled || landed) return;
      landed = true;
      // A FAILED RANKING IS AN OUTAGE, NOT A COVERAGE FACT (v9.0). The route
      // now says `failed: true` when the inventory build blew its deadline or
      // threw. Before this, that answer arrived as covered:true with empty
      // rails and the reader's own city label, and this function adopted it
      // as a successful ranking — every composer then printed "No nearby
      // place clearly qualifies" about a town Supabase had simply not
      // answered for (owner's phone, Cortez, 2026-09-07 09:19). Same rule as
      // the deadline branch below: keep whatever good payload is already on
      // screen, land on LOAD_FAILED, offer Try again.
      if (isFailedRailsResponse(j)) {
        setLive((prev) => (prev == null ? emptyRailLive() : prev));
        setRailLoad(LOAD_FAILED);
        try { onCoverage && onCoverage("error"); } catch (e) {}
        return;
      }
      const covered = !!(j && j.covered === true && j.data);
      setLive(liveFromRailsResponse(j));
      setRailLoad(covered ? "live" : "uncovered");
      try { onCoverage && onCoverage(covered ? "covered" : "uncovered"); } catch (e) {}
    };
    const inflight = fetch(`/api/rails?lat=${encodeURIComponent(snap(center.lat))}&lng=${encodeURIComponent(snap(center.lng))}&band=${encodeURIComponent(daypart)}&v=2${citySlug ? `&city=${encodeURIComponent(citySlug)}` : ""}`)
      .then((r2) => (r2.ok ? r2.json() : Promise.reject(new Error("http " + r2.status))));
    // The late lane: whatever the deadline decides, a real answer still wins.
    inflight.then(apply, () => {});
    settleLoad(() => inflight, { timeoutMs: RAILS_LOAD_TIMEOUT_MS }).then((res) => {
      if (cancelled || landed) return;
      if (!res.ok) {
        // THE FLAGSHIP STILL GETS EMPTIED — but only when there is a flagship
        // to empty. `shown = live || {places}` falls back to the SERVER props,
        // which on a city route are the flagship metro's own places. So a
        // reader whose very first rails request fails must get
        // emptyRailLive(), or Sarasota's list sits under "near you" in a town
        // that is not Sarasota. That is the honesty rule
        // check-location-fail-open.mjs was written for and it is untouched.
        //
        // What changed is the OTHER case: when `live` already holds a payload
        // ranked for this exact point, keeping it is both honest and correct,
        // and wiping it is what turned one slow response into every rail going
        // empty at once.
        setLive((prev) => (prev == null ? emptyRailLive() : prev));
        setRailLoad(LOAD_FAILED);
        try { onCoverage && onCoverage(res.reason === "timeout" ? "slow" : "error"); } catch (e) {}
        return;
      }
      apply(res.data);
    });
    return () => { cancelled = true; };
  }, [center && center.lat, center && center.lng, lat, lng, daypart, initialDaypart, retryNonce, resolveCitySlug, localMarket]);

  // Birthday is the only heavy composed poster that was still completely
  // cold until the tap. Warm its exact two-decimal cell during browser idle,
  // after the homepage rails have had first priority. This uses owned
  // inventory only (zero Google requests) and the URL is byte-identical to
  // BirthdayRails, so the later tap gets the browser/CDN/runtime-cache answer.
  useEffect(() => {
    if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) return undefined;
    if (localMarket) return undefined;
    const cell = `${center.lat.toFixed(2)}|${center.lng.toFixed(2)}`;
    const storageKey = `wf_birthday_warm:${cell}`;
    try { if (sessionStorage.getItem(storageKey)) return undefined; } catch (_) {}
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      try { sessionStorage.setItem(storageKey, "1"); } catch (_) {}
      const q = new URLSearchParams({ lat: center.lat.toFixed(2), lng: center.lng.toFixed(2), v: "2" });
      fetch("/api/birthday?" + q.toString()).catch(() => {
        // A failed warm-up is allowed to try again on the next page view.
        try { sessionStorage.removeItem(storageKey); } catch (_) {}
      });
    };
    let timer = null;
    const arm = () => {
      if (cancelled) return;
      timer = setTimeout(run, 3000);
    };
    if (typeof document !== "undefined" && document.readyState === "complete") arm();
    else if (typeof window !== "undefined") window.addEventListener("load", arm, { once: true });
    else arm();
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      if (typeof window !== "undefined") window.removeEventListener("load", arm);
    };
  }, [center && center.lat, center && center.lng, localMarket]);

  // Armed off railLoad alone, on purpose. Re-running the load effect sets
  // LOAD_PENDING again, but React bails out on an identical value, so this
  // does not re-render and the timer is NOT re-armed — the voice appears a
  // fixed interval after the wait BEGAN, not after the most recent retry.
  // That is what makes it honest about how long the reader has been waiting.
  useEffect(() => {
    if (!isPending(railLoad)) { setRailSlow(false); return undefined; }
    const t = setTimeout(() => setRailSlow(true), RAIL_VOICE_MS);
    return () => clearTimeout(t);
  }, [railLoad]);

  // The live hour, after mount, from the ONE clock — read in the timezone of
  // the coordinates being ranked. Re-checkedevery minute so a rail left open across
  // a band edge reorders instead of going stale.
  useEffect(() => {
    const tz = tzForPoint(lat, lng);
    const tick = () => {
      const h = siteHourFloat(new Date(), tz);
      setDaypart(partForHour(h));
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [lat, lng]);

  // v8.1 (owner, 2026-08-16: "dont write nothign on top of the card just use
  // the card information"). There is no text overlay any more. Every card's
  // headline, sub and CTA are IN the artwork — the owner drew them there — so
  // rendering them again in HTML on top produced the doubled copy in his
  // screenshot ("Beach Day / The beach, decided" stamped over "WE FOUND THE
  // BEST BEACHES"). The tile is the picture. Its accessible name comes from
  // aria-label and the <img> alt, so nothing is lost to a screen reader.
  const [trackEnds, syncTrack] = useScrollEnds(trackRef, [order.length]);
  const [pcEnds, syncPc] = useScrollEnds(pcRef, [selected, selected ? (shown.places[selected] || []).length : 0]);


  const open = useCallback((id, src) => {
    const requested = railById.get(id);
    if (!requested) return;
    const targetId = requested.retiredInto || id;
    const rail = railById.get(targetId);
    if (!rail || !posterDropLive(targetId, siteDay)) return;
    selectionPinned.current = true;
    defaultLanding.current = false;
    posterEngaged.current = true;
    cancelPosterRestore.current?.();
    const root = document.querySelector(".wf-scrollarea");
    if (!selected && root) posterReturn.current = browsePosition(root);
    resumePoster.current = false;
    posterOpenedAt.current = typeof performance !== "undefined" ? performance.now() : null;
    setSelected(targetId);
    logEvent("rail_open", {
      rail_id: targetId, rail_title: rail.title, daypart, region: shown.region, city: shown.citySlug,
      position: order.indexOf(targetId) + 1, src: src || "rail",
      redirected_from: targetId === id ? undefined : id,
      has_places: Number(shown.railTotals?.[targetId]) || (shown.places[targetId] || []).length,
      // v9.0.1 — the header's city beside the rail's slug, so a disagreement
      // between what the chrome names and what the ranking was pooled for is
      // visible in analytics instead of only on a screenshot (2026-09-07:
      // "near Cortez" could not be checked against the header after the fact).
      header_city: honestCityLabel(locName) || null,
    });
    // The hero cards these replace fire eight named events that live dashboards
    // depend on. Keep emitting them for one release so nothing flatlines at
    // cutover; delete LEGACY_HERO_EVENT once the new series has history.
    const legacy = LEGACY_HERO_EVENT[targetId];
    if (legacy) logEvent(legacy, { src: "rail", rail_id: targetId });
  }, [railById, daypart, shown, order, locName, selected, siteDay]);

  const close = useCallback(() => {
    selectionPinned.current = true;
    defaultLanding.current = false;
    posterEngaged.current = false;
    resumePoster.current = false;
    setSelected(null);
    try { sessionStorage.removeItem("wf_poster_position"); } catch {}
    cancelPosterRestore.current?.();
    const root = document.querySelector(".wf-scrollarea");
    if (root) cancelPosterRestore.current = restoreBrowsePosition(root, posterReturn.current || { top: 0 });
  }, []);

  // The app wordmark means "fresh home", distinct from browser Back. Back may
  // restore this open poster; the logo must collapse it and show the poster
  // shelf at the top. A window event keeps that shell action independent of
  // this component's private selected state.
  useEffect(() => {
    const returnHome = () => {
      selectionPinned.current = true;
      defaultLanding.current = false;
      posterEngaged.current = false;
      resumePoster.current = false;
      setSelected(null);
      cancelPosterRestore.current?.();
      cancelPosterRestore.current = null;
      try { sessionStorage.removeItem("wf_poster_position"); } catch {}
    };
    window.addEventListener("wf:home", returnHome);
    return () => window.removeEventListener("wf:home", returnHome);
  }, []);

  useEffect(() => {
    if (!selected || !menuRef.current || posterOpenedAt.current == null) return undefined;
    const startedAt = posterOpenedAt.current;
    posterOpenedAt.current = null;
    return observePosterPerformance(menuRef.current, {
      startedAt,
      report: (timing) => logEvent("poster_visible_timing", {
        rail_id: selected, city: shown.citySlug, daypart, ...timing,
      }),
    });
    // A new location cancels the old observation. It is not a new poster tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, center && center.lat, center && center.lng, daypart]);


  // Which tile is currently saying "Link copied". One at a time, cleared on a
  // timer that matches the wf8Said animation — a toast that outlives its own
  // fade is a toast that looks stuck.
  const [artReady, setArtReady] = useState({});
  const markArtReady = useCallback((id) => {
    if (!id) return;
    setArtReady((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);
  const posterUnbind = useRef(new Map());
  const bindTilePoster = useCallback((id) => (img) => {
    const prev = posterUnbind.current.get(id);
    if (prev) { prev(); posterUnbind.current.delete(id); }
    if (!img || !id) return;
    posterUnbind.current.set(id, bindPosterArtReady(img, () => markArtReady(id)));
  }, [markArtReady]);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const mark = () => {
      track.querySelectorAll(".wf8-tile").forEach((tile) => {
        const id = tile.getAttribute("data-id");
        if (!id) return;
        const img = posterImgInTile(tile);
        if (img && (posterImgIsReady(img) || img.complete)) markArtReady(id);
      });
    };
    mark();
    const raf = requestAnimationFrame(mark);
    return () => cancelAnimationFrame(raf);
  }, [order, markArtReady]);
  const [said, setSaid] = useState(null);
  useEffect(() => {
    if (!said) return undefined;
    const t = setTimeout(() => setSaid(null), 2400);
    return () => clearTimeout(t);
  }, [said]);

  const share = useCallback((r) => {
    if (!r) return;
    const intent = r.shareIntent || railShareIntent(r.id);
    if (!intent) return;
    logEvent("rail_share", {
      rail_id: r.id, rail_title: r.title, daypart,
      region: shown.region, city: shown.citySlug,
      open: selected === r.id, src: "rail_tile",
    });
    let opened = false;
    try { opened = onShareRail ? onShareRail(intent) === true : false; } catch {}
    if (opened) return;
    // /v8 has no shell handler: reuse the same visible text-first menu.
    // Paint copied feedback only after the user chooses Copy and it succeeds.
    openShareFlow({ title: intent.title || r.title, text: intent.text, url: intent.url }, () => setSaid(r.id));
  }, [onShareRail, daypart, shown, selected]);

  // v8.92 — goDateNightIntent() DELETED. Its only two callers were the two
  // navigations removed above, so keeping it would leave exactly the shape
  // check-events-rail-renders.mjs exists to catch: a value computed for nobody.
  // dateNightIntentHref still builds the tile's href, which is the part that
  // was always right.

  const openedShared = useRef(false);
  useEffect(() => {
    if (localMarket || openedShared.current) return;
    if (!initialRail || !railById.has(initialRail)) return;
    openedShared.current = true;
    // v8.92 — a shared ?rail=datenight card opens the DROP, exactly like every
    // other shared rail card. The intent page is still one tap away (the tile's
    // own href) and is still what a crawler and a pasted /date-night link get.
    open(initialRail, "share_link");
  }, [initialRail, railById, open, localMarket]);

  // v8.92 — the effect that navigated away the moment the Date Night drop
  // opened is GONE. It was the belt to tileClick's braces: even a keyboard
  // activation or a ?rail= deep link that reached `open("datenight")` was
  // bounced to another page before a single card painted.

  // Take the reader TO the picks. Owner, repeatedly.
  //
  // v8.26 ROOT CAUSE: the homepage does NOT scroll the document. app/home.js
  // renders the feed inside <div className="wf-scrollarea" overflowY:"auto">,
  // so THAT div is the scrolling box; window.scrollY is always 0 here and
  // window.scrollTo() is a no-op.
  //
  // v8.27.2 — WHY v8.26 STILL DID NOT FIRE IN PRODUCTION. The drop's picks
  // arrive from /api/rails AFTER it opens, so at the moment of the landing the
  // page has not grown and scrollIntoView has almost no runway. v8.26
  // re-checked exactly ONCE, on a 620ms timer, still earlier than the cards,
  // then never looked again. It was verified against a build with placeholder
  // Supabase credentials, where the drop stayed empty and therefore never grew
  // — the one environment in which this bug cannot appear.
  //
  // So the landing is a SETTLEMENT, not a moment: a ResizeObserver re-lands on
  // every height change and stops the instant the picks are on screen, on any
  // touch of the reader's own, or at a hard 4s ceiling. Our own scrolling never
  // resizes the drop, so this cannot feed itself.
  //
  // v8.41 — THE SETTLEMENT NOW LIVES IN lib/landOnResults.js, unchanged in
  // behaviour and no longer unique to this component. The nav tabs had the same
  // job and their own, weaker copy of it (one rAF, no observer, no abort), which
  // is why the owner reported the identical "nothing happened" a second time
  // from a different control. One implementation is the fix; this call site is
  // deliberately left with its full history above it, because the history is
  // what stops the next author rewriting a fourth version.
  //
  // `force` is OFF here on purpose: a drop that already sits in view should be
  // left where the reader put it. The nav passes it, because a tab tap must
  // always visibly answer.
  useEffect(() => {
    if (!selected || resumePoster.current || typeof window === "undefined") return undefined;
    if (!menuRef.current) return undefined;
    const force = defaultLanding.current;
    defaultLanding.current = false;
    const cancel = landOnResults(() => menuRef.current, { probe: () => pcRef.current, force });
    if (pcRef.current) pcRef.current.scrollLeft = 0;
    syncPc();
    return cancel;
  }, [selected, syncPc, localMarket]);

  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, close]);

  const tileClick = (e, id) => {
    // ONE lookup, read by three branches below (opensPage, partner, drop).
    const _r = railById.get(id);
    // v8.92 — DATE NIGHT OPENS ITS DROP, like every other tile on this rail.
    //
    // #1033 put a navigate-away branch here and set the anchor's onClick to
    // undefined so the drop could not bind. Its stated reason was real — the
    // Parrish drop was an empty "nothing nearby has the room" bar with Shake
    // Station leading FOOD — but that was a POOL problem, and #1033 had already
    // fixed it properly in lib/dateNightIntent.js. Navigating away was the
    // second fix for a bug the first fix had killed, and it cost the owner the
    // interaction he designed: "the date night card should just open … it
    // should look exactly like the Exploding Trends and have individual rails."
    //
    // The drop now mounts <DateNightRails>, which is that same intent engine.
    // The href stays on the anchor, so cmd-click, middle-click, a crawler and a
    // shared card all still reach /date-night — only the plain left click came
    // home.
    // Let the browser do its thing for a new tab / new window / middle click —
    // a real link must keep behaving like one. A button (no city, no href)
    // only opens the drop.
    if (e.currentTarget && e.currentTarget.tagName === "A") {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      // v8.94 — A RAIL WHOSE ANSWER IS A PAGE NAVIGATES TO IT.
      //
      // Returning BEFORE preventDefault is the whole mechanism: the tile is
      // already a real <a href>, so letting the browser have the click is the
      // navigation. Nothing here builds a URL, and nothing calls router.push,
      // so the destination a reader reaches is provably the same one a crawler
      // follows and a shared card opens — there is no second copy to drift.
      //
      // It is a per-rail opt-in (lib/rails.js `opensPage`), not a heuristic on
      // href: every tile on this rail has an href, and the other fourteen must
      // keep opening their drop in place. See the cindy entry for why exactly
      // one rail qualifies today.
      if (_r && _r.opensPage) return;
      e.preventDefault();
    }
    // A sponsor/partner tile opens the curated partner sheet instead of the
    // in-rail drop — the whole tile is the ad; the payoff is the featured list.
    if (_r && _r.partner && onOpenPartner) { onOpenPartner(_r.partner); return; }
    if (selected === id) close(); else open(id, "rail");
  };

  const scrollBy = (ref, dir) => {
    const el = ref.current;
    if (!el) return;
    const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tiles = el.querySelectorAll ? el.querySelectorAll(":scope > .wf8-tile") : [];
    const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    let targetLeft;
    if (tiles.length > 0) {
      const baseLeft = tiles[0].offsetLeft;
      const origins = Array.from(tiles, (t) => t.offsetLeft - baseLeft);
      const gap = typeof getComputedStyle === "function" ? (parseFloat(getComputedStyle(el).columnGap || getComputedStyle(el).gap) || 14) : 14;
      const stride = origins.length > 1 ? origins[1] - origins[0] : tiles[0].offsetWidth + gap;
      const perPage = stride > 0 ? Math.max(1, Math.floor((el.clientWidth - 24) / stride)) : 1;
      const cur = el.scrollLeft;
      if (dir > 0) {
        let nextIdx = origins.findIndex((x) => x > cur + 4);
        if (nextIdx < 0) nextIdx = origins.length - 1;
        const destIdx = Math.min(origins.length - 1, nextIdx + perPage - 1);
        targetLeft = Math.min(maxLeft, origins[destIdx]);
      } else {
        let prevIdx = -1;
        for (let i = origins.length - 1; i >= 0; i--) {
          if (origins[i] < cur - 4) { prevIdx = i; break; }
        }
        if (prevIdx < 0) prevIdx = 0;
        const destIdx = Math.max(0, prevIdx - (perPage - 1));
        targetLeft = Math.max(0, origins[destIdx]);
      }
    } else {
      targetLeft = Math.max(0, Math.min(maxLeft, el.scrollLeft + dir * (el.clientWidth - 70)));
    }
    if (reduced) {
      el.scrollLeft = targetLeft;
    } else {
      try { el.scrollTo({ left: targetLeft, behavior: "smooth" }); } catch (e) { el.scrollLeft = targetLeft; }
    }
  };

  // v8.92 — DATE NIGHT OWNS THIS DROP AGAIN (owner, 2026-08-30: "the date night
  // card should just open … it should look exactly like the Exploding Trends
  // and have individual rails").
  //
  // #1033 wrote the line below as `selected !== "datenight"` because at that
  // moment a selected Date Night tile really WAS a navigation in flight, and
  // binding selRail would have painted the generic FOOD pool under a page that
  // was already leaving. Both halves of that premise are gone: nothing
  // navigates, and <DateNightRails> renders the qualified intent above the
  // pool. What kept the wrong list off this drop was never this condition — it
  // was #1033's pool fix, and that is still here.
  const selRail = selected && posterDropLive(selected, siteDay) ? railById.get(selected) : null;
  // …and when a rail brings its OWN answer, the shared pool below must not
  // speak for it AT ALL — neither its empty copy nor its cards.
  //
  // v8.93 (owner, 2026-08-30, on a screenshot of the open Date Night drop):
  // "the date night card still has the old rail that you can see in this
  // image, we should replace it with shopping and the events."
  //
  // The "old rail" is this pool. v8.92 kept it deliberately, reasoning that
  // trending shows ExplodingNearby ABOVE its ranked cards so Date Night could
  // too. That reasoning was wrong here and his screenshot is why: the pool is
  // the generic FOOD rail for the reader's location, so under a qualified
  // date-night journey it served C & K Smokehouse BBQ and Bubba's — real
  // places, ranked correctly, and nobody's date night. Trending's pool works
  // because "the best places near you, period" is a true caption for it; there
  // is no true caption for a BBQ joint under "Date Night".
  //
  // Shopping is now a rail inside the composer (lib/dateNightIntent) and the
  // dated events ride below, so the beats he wanted the pool to cover are
  // covered by things that actually qualify.
  // Date Night owns a composed journey. Events owns the dated event feed.
  // Neither may fall through to the generic place pool: doing so made the
  // Events drop begin with real happenings and end with buildings where an
  // event might happen on some other date.
  const railOwnsItsOwnAnswer = !!(selRail && (selRail.id === "season" || selRail.id === "datenight" || selRail.id === "birthday" || selRail.id === "family" || selRail.id === "breakfast" || selRail.id === "break" || selRail.id === "eat" || selRail.id === "today" || selRail.id === "augtober" || selRail.id === "halloween" || selRail.id === "tonight" || selRail.id === "locals" || selRail.id === "christmas" || selRail.id === "openings" || selRail.id === "trending"));
  // A COMPOSER FED BY /api/rails HAS NO ANSWER UNTIL /api/rails DOES (v9.0).
  // Breakfast and Actually Worth Eating do not fetch anything of their own:
  // they split `shown.places` into identity rails. So while the rails request
  // is pending, failed, unlocated or uncovered, their input is an empty array
  // — and an empty array rendered through BreakfastRails reads "No nearby
  // place clearly qualifies for this rail yet", which is a claim about the
  // town, not about the request. That sentence sat on the owner's phone over
  // a Cortez cell whose API answer carried 12 breakfast places (2026-09-07).
  //
  // So these two wait. Until railLoad is "live" they render NOTHING of their
  // own and the shared load chain below speaks for them — skeleton while
  // pending, "couldn't reach the ranking service · Try again" on failure, the
  // location sentence when there is no pin. The other composers (birthday,
  // date night, today, fall, summer, trending, night out, lunch break) own a
  // fetch and a load state of their own and are untouched.
  // scripts/test-rails-failed-is-not-covered.mjs pins the set and the gate.
  const RAILS_FED_COMPOSERS = SHARED_POOL_COMPOSER_RAILS;
  const composerWaiting = !!(selRail && RAILS_FED_COMPOSERS.includes(selRail.id) && railLoad !== "live");
  // v8.22 (owner: "when the amazon rail card is selected make sure it becomes
  // the main focus on the screen"). The pulsing glow marks the card; this
  // brings it there — the open tile centers itself in the track, so the
  // selection is never a half-cropped card at the viewport edge (his
  // screenshot). scroll-snap is proximity, so a programmatic center sticks.
  useEffect(() => {
    if (!selected || resumePoster.current) return;
    const track = trackRef.current;
    if (!track) return;
    const tile = track.querySelector(".wf8-tile.is-sel");
    if (!tile) return;
    const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = Math.max(0, tile.offsetLeft - (track.clientWidth - tile.clientWidth) / 2);
    if (reduced) {
      track.scrollLeft = left;
    } else {
      try { track.scrollTo({ left, behavior: "smooth" }); } catch (e) { track.scrollLeft = left; }
    }
  }, [selected]);
  // v8.27 — STABLE IDENTITY. A fresh [] on every render made every consumer
  // that depends on this list think the list had changed: useEditorialHooks
  // re-ran its resolve pass and the beach-conditions effect (deps
  // [selected, selPlaces]) re-entered its fetch-guard loop on every render —
  // including the ~60 renders per second a rail drag used to produce. Memoised,
  // the drop's places change when the drop or the data changes, and not once
  // more.
  const _selRawAll = useMemo(() => (selected ? (shown.places[selected] || []) : []), [selected, shown]);
  // v8.82 — THE CLOCK THE RAILS NEVER HAD (owner, 2026-08-28: the date night
  // and tonight cards "are horrible for night time, nothing is an actual
  // recommendation I would follow").
  //
  // WHY THIS FILTER IS ON THE CLIENT AND NOT IN SELECTION. /api/rails is CDN
  // cached for an hour and keyed on lat/lng/band, so a response computed at
  // 6pm — before sunset — is still being served at 8pm. A daylight verdict
  // baked server-side would therefore be stale for up to an hour on exactly
  // the boundary it exists to catch. The reader's browser is the only place
  // that knows what time it actually is, which is the same reason `oh` travels
  // as structured hours and businessStatus() resolves them here rather than a
  // frozen openNow boolean being shipped from the server.
  //
  // The server list stays a SUPERSET and nothing about selection changes; this
  // removes only what can be proven wrong for this minute. lib/daylight.js
  // owns the rule and the rail set — see NOW_RAILS there for why `beach` and
  // `drive` are deliberately NOT filtered (you read those to plan tomorrow).
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (!isNowRail(selected)) return undefined;
    const tick = () => setNowTick(Date.now());
    const trending = selected === "trending";
    if (trending) tick();
    // Trending uses this clock for local hours and weather freshness. Other
    // now rails only need to catch daylight boundaries.
    const t = setInterval(tick, trending ? 60_000 : 600_000);
    return () => clearInterval(t);
  }, [selected]);
  const _selRaw = useMemo(() => {
    const at = center && Number.isFinite(center.lat) ? center : (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null);
    if (!at) return _selRawAll;
    return servableRows(selected, _selRawAll, { lat: at.lat, lng: at.lng, now: nowTick });
  }, [selected, _selRawAll, center, lat, lng, nowTick]);
  // v8.28 — the curator's pick can only mark a card that carries _members, and
  // that aggregate is server-side by design. Fetched per open drop, fail-soft:
  // no signals, no mark, never a guess and never a blocked render.
  const [memberSig, setMemberSig] = useState(null);
  useEffect(() => {
    if (!memberSignalsFor || !_selRaw.length) { setMemberSig(null); return undefined; }
    let dead = false;
    Promise.resolve()
      .then(() => memberSignalsFor(_selRaw))
      .then((sig) => { if (!dead) setMemberSig(sig || null); })
      .catch(() => { if (!dead) setMemberSig(null); });
    return () => { dead = true; };
  }, [memberSignalsFor, _selRaw]);
  // The owner's curator pick (lib/curatorPicks.js) applies on top of the
  // member signal, including a like made AFTER this drop opened, and only the
  // cards whose shown score moved are settled into the rank they now earn —
  // the server's order of every other card is kept.
  const curator = useCuratorPicks();
  const selPlaces = useMemo(() => {
    const signed = memberSig && applyMemberSignal ? applyMemberSignal(_selRaw, memberSig) : _selRaw;
    const curated = applyCuratorPicks(signed, curator);
    return curated === _selRaw ? _selRaw : settleRescored(curated, rescoredIds(_selRaw, curated));
  }, [applyMemberSignal, memberSig, _selRaw, curator]);
  // Chef is static testimony in HIS order (the shape IconicPlaceCard reads;
  // `photo` self-heals once refs are harvested). Augtober now owns its complete
  // answer in FallIntentRails, behind the same lazy boundary as Birthday,
  // Breakfast and Today's Best Options.
  const chefPlaces = useMemo(() => chefPickPlaces(RON_DUPRAT_TOP7).map((e) => ({
    id: e.id, name: e.name, city: e.area, lat: e.lat, lng: e.lng,
    rating: e.rating, reviews: e.reviews, types: [], hook: e.hook, _chefRank: e._chefRank,
  })), []);
  const dropList = useMemo(() => {
    const base = selected === "chef" ? chefPlaces
      : selected === "christmas" || selected === "openings" ? []
      : selected === "augtober" || selected === "halloween" || selected === "season" ? []
      : selPlaces;
    // v8.69 (owner, 2026-08-26: "create a place card for them in our rail lists
    // — place them on the night is calling and add a sponsored feature on it").
    // THE PAID CARD RIDES AT THE FRONT OF ITS OWN RAIL AND NOWHERE ELSE.
    //
    // `sponsorCard` is already gated and hydrated by the caller
    // (lib/sponsoredPlaces.sponsoredRailCardNear — geo + flight window), so
    // this is placement only: no filtering decision lives here, which is what
    // keeps the gate a single door rather than a rule two files half-know.
    //
    // The dedupe is not defensive noise. Möbius is a real Sarasota venue that
    // can also rank into this rail organically, and a reader seeing the same
    // place twice — once paid, once earned — reads as the ranking being for
    // sale, which is the one thing this registry exists to prevent.
    // …AND IT NEVER STANDS ALONE. A rail with nothing earned to show ships an
    // HONEST EMPTY ("we only publish a list once we've actually ranked the
    // places in it") — that copy is a promise, and prepending an ad to an empty
    // list would replace the promise with a drop containing nothing BUT an ad.
    // Caught live at 390px: the drop rendered exactly one card and it was the
    // paid one. It is also worthless to the advertiser, who bought a slot at
    // the top of a list of real recommendations, not a page of their own.
    if (sponsorCard && selected === sponsorCard.rail && sponsorCard.place && base.length > 0) {
      const dupe = new Set([sponsorCard.place.id, sponsorCard.place.placeId].filter(Boolean));
      return [sponsorCard.place, ...base.filter((p) => p && !dupe.has(p.id))];
    }
    return base;
  }, [selected, chefPlaces, selPlaces, sponsorCard]);

  const guideInsertScope = `${selected || ""}|${center?.lat ?? lat}|${center?.lng ?? lng}|${daypart}`;
  const [guidePlacement, setGuidePlacement] = useState(null);
  const guideInsert = useMemo(() => guideForPlaceRail(guides, dropList, selected,
    guidePlacement?.scope === guideInsertScope ? guidePlacement.selection : null),
  [guides, dropList, selected, guidePlacement, guideInsertScope]);
  useEffect(() => {
    if (guidePlacement?.scope !== guideInsertScope || guidePlacement?.selection?.guide.slug !== guideInsert?.guide.slug ||
      guidePlacement?.selection?.organicSlot !== guideInsert?.organicSlot) {
      setGuidePlacement({ scope: guideInsertScope, selection: guideInsert });
    }
  }, [guideInsertScope, guideInsert, guidePlacement]);

  const selectedLoaded = selected && Array.isArray(shown.places?.[selected]) ? shown.places[selected].length : 0;
  const selectedTotal = selected
    ? Math.max(selectedLoaded, Number(shown.railTotals?.[selected]) || 0)
    : 0;
  // A composer can own how its cards are displayed while the shared rail owns
  // where additional ranked source rows come from. Conflating those axes was
  // the 12-card ceiling: breakfast/eat had server hasMore=true but were
  // excluded here solely because they render their own subrails.
  const selectedUsesSharedPaging = !!(selected && railUsesSharedPaging(selected, railOwnsItsOwnAnswer));
  const selectedHasMore = !!(selectedUsesSharedPaging && railHasNextPage(
    selectedLoaded,
    selectedTotal,
    shown.railHasMore?.[selected],
  ));
  const selectedPageScope = selected && center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
    ? railPageScope(selected, `${snapPre(center.lat)},${snapPre(center.lng)}`, daypart, resolveCitySlug(center.lat, center.lng))
    : "";
  railPageScopeRef.current = selectedPageScope;
  const loadSelectedRailPage = useCallback(() => {
    const requestScope = selectedPageScope;
    if (!selectedHasMore || !selected || !requestScope || !center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) return;
    const offset = selectedLoaded;
    const claim = `${requestScope}:${offset}`;
    if (railPageInFlight.current.has(claim)) return;
    railPageInFlight.current.add(claim);
    setRailPageState((state) => settleRailPageStateForScope(state, railPageScopeRef.current, requestScope, "loading"));
    // city= resolved from the unsnapped center — same reason as the main
    // fetch above: a page request must land on the same city its first
    // response did, never on whichever town the snapped lat/lng round to.
    const citySlug = resolveCitySlug(center.lat, center.lng);
    const q = new URLSearchParams({
      lat: String(snapPre(center.lat)),
      lng: String(snapPre(center.lng)),
      band: daypart,
      v: "2",
      rail: selected,
      offset: String(offset),
      limit: "24",
      ...(citySlug ? { city: citySlug } : {}),
    });
    fetchJsonWithDeadline("/api/rails?" + q.toString(), { timeoutMs: RAILS_LOAD_TIMEOUT_MS })
      .then((payload) => {
        if (!isCurrentRailPageScope(railPageScopeRef.current, requestScope)) {
          setRailPageState((state) => settleRailPageStateForScope(state, railPageScopeRef.current, requestScope, "idle"));
          return;
        }
        setLive((previous) => mergeRailPage(previous, payload, selected));
        setRailPageState((state) => settleRailPageStateForScope(state, railPageScopeRef.current, requestScope, "idle"));
      })
      .catch(() => {
        setRailPageState((state) => settleRailPageStateForScope(state, railPageScopeRef.current, requestScope, "failed"));
      })
      .finally(() => railPageInFlight.current.delete(claim));
  }, [selectedHasMore, selected, selectedLoaded, selectedPageScope, center && center.lat, center && center.lng, daypart, resolveCitySlug]);

  // The first shared response is deliberately small. Reaching the last two
  // visible cards requests only the next ordered page for this rail; sibling
  // rails are neither downloaded nor replaced if this request fails.
  useEffect(() => {
    const el = pcRef.current;
    if (!el || !selectedHasMore) return undefined;
    const onScroll = () => {
      if (railScrollNeedsMore(el, Math.max(180, el.clientWidth * 0.75))) loadSelectedRailPage();
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [selected, selectedHasMore, selectedLoaded, loadSelectedRailPage]);

  // Lunch is a format answer over the FOOD inventory, not merely the legacy
  // `break` selector. The latter is intentionally narrow (quick-service within
  // eight miles) and can fail its minimum-card floor as one empty array even
  // while the same response carries dozens of useful meal cards under `eat`.
  // Union the owned meal pools, keep the lunch radius, and let
  // composeLunchBreakRails apply the seven mutually-exclusive identities.
  const lunchBreakPlaces = useMemo(() => {
    const rows = ["break", "eat", "breakfast"].flatMap((railId) => shown.places[railId] || []);
    const seen = new Set();
    return rows.filter((place) => {
      if (!place?.id || seen.has(place.id)) return false;
      if (Number.isFinite(place.distMi) && place.distMi > 8) return false;
      seen.add(place.id);
      return true;
    });
  }, [shown]);
  // Night Out is an intent collection, not the legacy `tonight` selector.
  // Search every owned rail pool, dedupe by place id, and let the strict
  // composer admit only evidence-backed nightlife identities within 27 miles.
  //
  // The dedicated Night Out endpoint owns the complete food, nightlife and
  // attractions inventory. This client pool is only its fail-soft fallback,
  // which avoids issuing a second inventory request for the same open drop.
  const nightOutPlaces = useMemo(() => {
    const seen = new Set();
    return Object.values(shown.places || {}).flatMap((rows) => Array.isArray(rows) ? rows : []).filter((place) => {
      if (!place?.id || seen.has(place.id)) return false;
      seen.add(place.id);
      return true;
    });
  }, [shown]);
  const [lunchBreakLive, setLunchBreakLive] = useState(null);
  useEffect(() => {
    if (selected !== "break" || !center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) return undefined;
    let cancelled = false;
    const q = new URLSearchParams({ lat: center.lat.toFixed(2), lng: center.lng.toFixed(2) });
    fetchJsonWithDeadline("/api/lunch-break?" + q.toString())
      .then((body) => { if (!cancelled && Array.isArray(body?.places) && body.places.length) setLunchBreakLive(body.places); }, () => {});
    return () => { cancelled = true; };
  }, [selected, center && center.lat, center && center.lng]);

  // The window follows the horizontal scroll of the open drop.
  //
  // It returns the SAME object when the bounds have not moved, for the reason
  // useScrollEnds documents at length: this runs on every scroll event of a
  // rail the reader is dragging, and handing React a fresh object each time
  // re-rendered the entire component at ~60fps for the length of the gesture
  // (the "jumpy and glitchy" report of 2026-08-20). Two integers — bail out.
  useEffect(() => {
    const el = pcRef.current;
    if (!el || !selected) return undefined;
    const sync = () => {
      // childElementCount, NOT dropList.length: while the drop is still
      // mounting in chunks those differ, and dividing the rendered width by the
      // FULL list length would place the reader dozens of cards to the left of
      // where they actually are.
      const n = el.childElementCount;
      if (!n) return;
      const w = el.scrollWidth / n;
      if (!(w > 0)) return;
      const first = Math.floor(el.scrollLeft / w);
      const last = Math.ceil((el.scrollLeft + el.clientWidth) / w);
      // Snapped to a step so a swipe moves the window once, not once per card.
      const q = (v) => Math.floor(v / PHOTO_WINDOW_STEP) * PHOTO_WINDOW_STEP;
      const lo = Math.max(0, q(first - PHOTO_WINDOW_BACK));
      const hi = q(last + PHOTO_WINDOW_AHEAD) + PHOTO_WINDOW_STEP;
      setPcWin((prev) => (prev.lo === lo && prev.hi === hi ? prev : { lo, hi }));
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => { el.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
  }, [selected, dropList.length]);

  // Reset the schedule when the reader opens a different rail.
  useEffect(() => { setMounted(DROP_FIRST_CHUNK); }, [selected]);

  useEffect(() => {
    if (!selected || typeof window === "undefined") return undefined;
    const scrollArea = document.querySelector(".wf-scrollarea");
    const rail = pcRef.current;
    const onScroll = () => {
      setPcScrolling(true);
      if (pcScrollTimerRef.current) clearTimeout(pcScrollTimerRef.current);
      pcScrollTimerRef.current = setTimeout(() => {
        pcScrollTimerRef.current = null;
        setPcScrolling(false);
      }, DROP_SCROLL_QUIET_MS);
    };
    const targets = [window, scrollArea, rail].filter(Boolean);
    targets.forEach((target) => target.addEventListener("scroll", onScroll, { passive: true }));
    return () => {
      targets.forEach((target) => target.removeEventListener("scroll", onScroll));
      if (pcScrollTimerRef.current) clearTimeout(pcScrollTimerRef.current);
      pcScrollTimerRef.current = null;
    };
  }, [selected]);

  // …then extend it on idle frames until the WHOLE list is mounted. This is a
  // schedule, never a ceiling: the loop only stops when `mounted` has reached
  // dropList.length. requestIdleCallback where it exists (not Safari), a short
  // timeout where it does not — either way the work lands between frames
  // instead of inside the tap.
  useEffect(() => {
    const total = dropList.length;
    if (!selected || pcScrolling || mounted >= total) return undefined;
    const ric = typeof window !== "undefined" && window.requestIdleCallback
      ? (fn) => window.requestIdleCallback(fn, { timeout: 600 })
      : (fn) => setTimeout(fn, DROP_SCROLL_QUIET_MS);
    const cancel = typeof window !== "undefined" && window.cancelIdleCallback
      ? window.cancelIdleCallback : clearTimeout;
    const id = ric(() => setMounted((m) => Math.min(total, m + DROP_CHUNK)));
    return () => { try { cancel(id); } catch (e) {} };
  }, [selected, pcScrolling, mounted, dropList.length]);
  // Resolves ONLY the open drop's places (empty list while closed, so the
  // closed menu costs zero requests). Fail-soft: no hook, no line, no loss.
  const hooks = useEditorialHooks(selPlaces);
  // v8.10 (owner, 2026-08-18: "the beach cards have no water conditions and
  // water temperature"). Lite marine conditions per beach card, fetched only
  // while the BEACH drop is open, per place, from the same
  // /api/beach/conditions?mode=lite the hero's beach card uses (open-meteo,
  // CDN-cached 900s). Fail-soft everywhere: no data, no chip — never a guess.
  // redTide rides the lite payload but is deliberately NOT rendered here; its
  // severity vocabulary belongs to the full beach card, not a one-line chip.
  const [beachCond, setBeachCond] = useState({});
  // v8.19 (owner, on a Coquina Beach card in the BEST drop with no water
  // line: "we don't have the water quality on the beach cards"). The fetch
  // was gated to the beach RAIL, but a beach card rides best/family/today
  // too — the card's identity, not the rail's id, decides. Type evidence
  // only ("beach" in Google types), so a Beach House restaurant never
  // fetches surf.
  const isBeachRow = (p) => Array.isArray(p && p.types) && p.types.some((t) => String(t).toLowerCase() === "beach");
  useEffect(() => {
    if (!selected || !selPlaces.some(isBeachRow)) return undefined;
    let cancelled = false;
    for (const p of selPlaces) {
      if (!isBeachRow(p)) continue;
      if (!p || !p.id || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue;
      if (beachCond[p.id] !== undefined) continue;
      fetch(`/api/beach/conditions?mode=lite&lat=${p.lat}&lng=${p.lng}&place_id=${encodeURIComponent(p.id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => {
          if (cancelled) return;
          const usable = c && !c.none && c.show !== false;
          setBeachCond((m) => ({ ...m, [p.id]: usable ? c : null }));
        })
        .catch(() => { if (!cancelled) setBeachCond((m) => ({ ...m, [p.id]: null })); });
    }
    return () => { cancelled = true; };
    // beachCond is read for the already-fetched check only; adding it would
    // refire the effect on every arrival for nothing new to fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, selPlaces]);
  const beachChip = (p) => {
    // v8.19 — any drop, any rail: a beach card carries its water line
    // wherever it appears (the fetch above is gated the same way).
    if (!isBeachRow(p)) return null;
    // The server ships the cached water verdict so the primary decision is
    // visible immediately; the lite request progressively adds temp and wind.
    const c = beachCond[p.id] || (p.water ? { water: p.water } : null);
    if (!c) return null;
    // v8.22 (owner, on one long chip cut at the card edge: "make it shorter
    // or make it into multiple pills"). SEPARATE SHORT PILLS now: the
    // quality verdict (three words, severity-toned), then temp, then wind —
    // each its own lane child, so nothing long enough to crop exists. The
    // fragment's spans land as direct children of .wf-place-card-highlights
    // and inherit the swipe-lane rules. Quality replaces waves when a
    // wf_beach_water row exists; no row → omit quality AND waves.
    const bits = formatBeachChipBits(c, c.water);
    if (!bits.length) return null;
    const key = waterQualityKey(c.water);
    const tone = WATER_TONE[key] || "#7DD3FC";
    return (
      <>
        {bits.map((b, i) => (
          <span key={b} style={{ color: i === 0 && key ? tone : "#7DD3FC", fontWeight: 700 }}
            title={i === 0 && key ? WATER_PLAIN_LONG[key] + (c.water && c.water.sampled_at ? " · FL Healthy Beaches sample " + c.water.sampled_at : "") : undefined}>
            {i === 0 ? "🌊 " : ""}{b}
          </span>
        ))}
      </>
    );
  };
  const resolvedCityLabel = honestCityLabel(locName)
    ? (honestCityLabel(locName) || (live && live.cityLabel) || shown.cityLabel || locName)
    : ((Number.isFinite(lat) && Number.isFinite(lng)) ? ((live && live.cityLabel) || shown.cityLabel || cityLabel || "") : "");
  const near = resolvedCityLabel ? ` near ${resolvedCityLabel}` : "";
  // The town to NAME in an honest-empty sentence. The reader's own label first
  // (it is what the chrome is already showing them, so the copy matches the
  // page), then whatever the payload named, then nothing — and never "you".
  const dropCity = honestCityLabel(locName) || (resolvedCityLabel ? honestCityLabel(resolvedCityLabel) : "") || "";
  const selArtBase = selRail && !selRail.livePosterSrc ? railArt(selRail, shown.region) : "";
  const selThumb = selRail ? (selRail.livePosterSrc || (selArtBase ? railArtFallback(selArtBase) : "")) : "";

  return (
    <GuideDiscoveryContext.Provider value={guides}>
    <div className={`wf8 is-${daypart}${selected && posterDropLive(selected, siteDay) ? " is-open" : ""}`} data-daypart={daypart}>
      <section className="wf8-railsec" aria-label="What to do right now">
        <div className="wf8-in">
          <KeyWestOpeningPick locName={locName} resolved={center?.hasLocalOrigin} live={live} />
          <div className="wf8-railwrap">
            <div className="wf8-track" data-wf-scroll-key="poster-track" ref={trackRef}>
              {visiblePosterIds.map((id, i) => {
                const r = railById.get(id);
                if (!r) return null;
                if (r.artStale || r.retiredInto) return null;
                const base = id === "newyear" && newYear === 2027 ? "newyear-2027" : railArt(r, shown.region);
                const railDest = railHref(r, shown.region, shown.citySlug);
                // These four posters own qualified in-place answers, while
                // their registry hrefs are broad category fallbacks. A normal
                // tap is intercepted below and opens the composer either way;
                // the real href is for modified clicks, open-in-new-tab,
                // crawlers and no-JS readers. Send those paths through the
                // existing rail doorway so "Best Breakfast Picks" cannot
                // become every restaurant, and Birthday / Creators Pick cannot
                // become every thing to do. /r/<id> returns to /?rail=<id>,
                // where this same drop re-ranks from the new reader's location.
                const intentDoorway = !localMarket && ["breakfast", "break", "birthday", "locals"].includes(id)
                  ? railSharePath(id)
                  : null;
                const href = intentDoorway || (localMarket ? null : id === "datenight" || id === "season" || id === "family"
                  ? dateNightIntentHref({
                    href: railDest || (id === "family" ? "/family" : id === "season" ? "/summer-picks" : "/date-night"),
                    cityLabel: hydrated ? (resolvedCityLabel || cityLabel) : cityLabel,
                    lat: (hydrated && center && Number.isFinite(center.lat) ? center.lat : lat),
                    lng: (hydrated && center && Number.isFinite(center.lng) ? center.lng : lng),
                  })
                  : railDest);
                const eager = i === 0;
                const tileClass = `wf8-tile${selected === id ? " is-sel" : ""}${artReady[id] ? " is-art-ready" : ""}${id === raysPoster?.id ? " wf8-rays" : ""}`;
                const artBox = railArtSize(id);
                // A LIVE EVENT TILE carries a remote, per-reader poster image
                // (a Ticketmaster event photo cropped to this exact box by
                // lib/posterImageFit.js) instead of one of the local
                // public/cards-v8 art files. It is otherwise an ordinary tile:
                // same .wf8-tile box, same reserved artBox, same track, same
                // snap point, same selection behaviour. Owner direction
                // 2026-09-17: these belong IN the poster rail at the same size
                // as every other poster, not in a separate row above it.
                const art = r.livePosterSrc ? (
                    <img
                      className="wf8-tim"
                      src={r.livePosterSrc}
                      alt={r.title}
                      width={artBox.width}
                      height={artBox.height}
                      decoding="async"
                      loading={eager ? "eager" : "lazy"}
                      fetchPriority={eager ? "high" : "low"}
                      ref={bindTilePoster(id)}
                      onLoad={() => markArtReady(id)}
                      onError={() => markArtReady(id)}
                    />
                ) : (
                    <>
                    {i === 0 && <link rel="preload" as="image" type="image/avif" imageSrcSet={railArtSrcSet(base, "avif")} imageSizes={RAIL_ART_SIZES} fetchPriority="high" />}
                    <picture>
                      <source type="image/avif" srcSet={railArtSrcSet(base, "avif")} sizes={RAIL_ART_SIZES} />
                      <source type="image/webp" srcSet={railArtSrcSet(base, "webp")} sizes={RAIL_ART_SIZES} />
                      <img
                        className="wf8-tim"
                        src={railArtFallback(base)}
                        alt={r.title}
                        width={artBox.width}
                        height={artBox.height}
                        decoding="async"
                        loading={eager ? "eager" : "lazy"}
                        fetchPriority={eager ? "high" : "low"}
                        ref={bindTilePoster(id)}
                        onLoad={() => markArtReady(id)}
                        onError={() => markArtReady(id)}
                      />
                    </picture>
                    </>
                );
                const label = `${r.title} — ${r.short}`;
                // THE TILE IS THE BOX; THE LINK INSIDE IT IS THE DESTINATION.
                // Split in v8.23 because the share control is a real <button>,
                // and a <button> inside an <a> is a nested interactive — the
                // contract test-card-a11y.mjs and check-collection-look.mjs
                // both pin elsewhere in this codebase.
                //
                // .wf8-tile keeps EVERYTHING the rest of the system measures it
                // by: the reserved box (test-first-screen reads the width/height
                // rule out of railMenuCss), data-id, .is-sel, the snap point,
                // and — the one that would have failed silently — its
                // offsetLeft, which the centering effect below arithmetics on.
                // Had the link become the flex item, offsetLeft would be 0 and
                // every selected card would centre on the track's left edge.
                return (
                  <div
                    key={id}
                    className={tileClass}
                    data-id={id}
                    onPointerEnter={() => preparePoster(id)}
                    onPointerDown={() => preparePoster(id)}
                    onFocus={() => preparePoster(id)}
                    style={{ background: railTint(id) }}
                  >
                    {/* Poster tiles already ship <img class="wf8-tim"> — Tonight's
                        Move JPG is in the SSR document. A PlaceCardSkeleton on
                        top of that image is the iPhone "stuck skeleton" look
                        (2026-08-29). Keep is-art-ready for CSS; do not cover
                        present art with grey cards. */}
                    {href
                      ? <a className="wf8-tlink" href={href} aria-label={label} data-wf-date-night-intent={id === "datenight" ? "1" : undefined} onClick={function (e) { tileClick(e, id); }}>{art}</a>
                      : <button type="button" className="wf8-tlink" aria-label={label} onClick={(e) => tileClick(e, id)}>{art}</button>}
                    {/* A sponsor tile is a paid unit, not a shareable list —
                        it has no route to share, so it shows no share control. */}
                    {r.sponsor || localMarket ? null : (
                      <button
                        type="button"
                        className="wf8-tshare"
                        aria-label={`Share ${r.title}`}
                        title={`Share ${r.title}`}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); share(r); }}
                      ><ShareGlyph /></button>
                    )}
                    {said === id ? <span className="wf8-tsaid" role="status">Link copied</span> : null}
                  </div>
                );
              })}
            </div>
            <button type="button" className="wf8-nav l" aria-label="Scroll left" disabled={trackEnds.atStart}
              onClick={() => { scrollBy(trackRef, -1); syncTrack(); }}><Chevron dir="l" /></button>
            <button type="button" className="wf8-nav r" aria-label="Scroll right" disabled={trackEnds.atEnd}
              onClick={() => { scrollBy(trackRef, 1); syncTrack(); }}><Chevron dir="r" /></button>
          </div>
        </div>
      </section>

      <section className={"wf8-menusec" + (railOwnsItsOwnAnswer ? " is-composed" : "")} ref={menuRef} aria-label={selRail ? `${selRail.title} — picks` : "Picks"} aria-hidden={!selRail}>
        <div className="wf8-in">
          <div className="wf8-mbar">
            <p className="wf8-mhd">{selThumb ? <picture aria-hidden="true">
              {selArtBase && <source type="image/avif" srcSet={railArtSrcSet(selArtBase, "avif")} sizes={RAIL_ART_SIZES} />}
              {selArtBase && <source type="image/webp" srcSet={railArtSrcSet(selArtBase, "webp")} sizes={RAIL_ART_SIZES} />}
              <img className="wf8-mthumb" src={selThumb} alt="" width="24" height="24" loading="lazy" decoding="async" />
            </picture> : null}<span>Showing <b>{selRail ? selRail.title : ""}</b>{selRail && !selRail.guides && selRail.id !== "chef" && selRail.id !== "augtober" && selRail.id !== "halloween" && selRail.id !== "christmas" && selRail.id !== "openings" ? near : ""}{selRail && !railOwnsItsOwnAnswer && selectedTotal ? ` · ${selectedTotal} options` : ""}</span></p>
            <button type="button" className="wf8-mclose" onClick={close}>✕ Close</button>
          </div>


          {/* v8.12 — the owner's ranked trends (32 as of v8.25) lead the TRENDING drop, each one
              matched to verified local places (daypart-gated inside the
              component). The ranked place cards below stay: trends answer
              "what's the thing", the cards answer "the best places, period". */}
          {/* Night Out owns the retired Events inventory and the nightlife
              venue inventory together. Its ten rails are mutually exclusive;
              a dated event leads its shelf and an ordinary venue can never
              stand in for a scheduled happening. */}
          {localMarket ? (selRail && <GreenvilleHomePicks poster={selRail.id} />) : <>
          {selRail && selRail.id === "tonight" ? (
            <NightOutRails
              active
              places={nightOutPlaces}
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              eventsSlot={eventsSlot}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}
          {/* v8.92 — DATE NIGHT'S INTENT RAILS, IN THE DROP (owner, 2026-08-30:
              "when the user clicks on it, it should look exactly like the
              Exploding Trends and have individual rails").

              Same position, same contract and the same lazy mount as
              <ExplodingNearby> below — nothing is fetched until the tile is
              opened. The rails themselves are #1033's engine, unchanged:
              Dinner, Dessert, Speakeasies, Live Music, Clubs, Things To Do
              Together, and Beach XOR Museums, inside DATE_NIGHT_WIDEN_MI, with
              empty rails hidden and beach failing closed to museums when the
              weather is unknown. Only where it renders changed.

              The place cards below it stay: the rails answer "what is the
              journey", the cards answer "the best rooms near you, period". */}
          {selRail && selRail.id === "datenight" ? (
            <DateNightRails
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              eventsSlot={eventsSlot}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              isOnTrip={isOnTrip || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onItinerary={onItinerary || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {/* Birthday is one postcard opening seven location-aware rails. The
              old broad birthday pool stays suppressed below: these qualified
              rails are the answer, not an introduction to a generic list. */}
          {selRail && selRail.id === "birthday" ? (
            <BirthdayRails
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {/* Family Day is ten location-aware rails inside this postcard's
              homepage drop. The standalone route remains for sharing and
              modified clicks, while a normal tap stays in the home shell. */}
          {selRail && selRail.id === "family" ? (
            <FamilyDayPage
              embedded
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel || cityLabel || ""}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "breakfast" && !composerWaiting ? (
            <BreakfastRails
              places={dropList}
              city={resolvedCityLabel}
              hasMore={selectedHasMore}
              loadingMore={railPageState[selectedPageScope] === "loading"}
              onLoadMore={loadSelectedRailPage}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "break" ? (
            <LunchBreakRails
              places={lunchBreakLive || lunchBreakPlaces}
              city={resolvedCityLabel}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "eat" && !composerWaiting ? (
            <WorthEatingRails
              places={dropList}
              city={resolvedCityLabel}
              hasMore={selectedHasMore}
              loadingMore={railPageState[selectedPageScope] === "loading"}
              onLoadMore={loadSelectedRailPage}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "today" ? (
            <TodayDiscoveryRails
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              eventsSlot={eventsSlot}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "locals" ? (
            <CreatorPicksRails
              places={dropList}
              city={resolvedCityLabel}
              pageScope={selectedPageScope}
              hasMore={selectedHasMore}
              loadingMore={railPageState[selectedPageScope] === "loading"}
              loadFailed={railPageState[selectedPageScope] === "failed"}
              onLoadMore={loadSelectedRailPage}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && (selRail.id === "augtober" || selRail.id === "halloween") ? (
            <FallIntentRails
              key={selRail.id}
              collection={selRail.id === "halloween" ? "halloween" : "fall"}
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "christmas" ? (
            <ChristmasIntentRails
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}

          {selRail && selRail.id === "openings" ? (
            <GrandOpeningRails center={center || { lat, lng }} city={resolvedCityLabel} />
          ) : null}

          {selRail && selRail.id === "season" ? (
            <SummerIntentRails
              active
              center={center || (Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null)}
              city={resolvedCityLabel}
              eventsSlot={eventsSlot}
              onTrack={(name, props) => logEvent(name, props)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
            />
          ) : null}

          {/* TRENDING NOW (owner, 2026-11-05): the poster opens five shelves —
              Food, Festivals, Parties, Shows and Events, Everything Else —
              mixing this week's happenings with the trending place pool.
              Replaces the retired "Trending Near You" drop. */}
          {selRail && selRail.id === "trending" ? (
            <TrendingRails
              active
              center={center?.hasLocalOrigin ? center : null}
              places={dropList}
              nearbyPlaces={nightOutPlaces}
              placesPending={isPending(railLoad)}
              placesFailed={isFailed(railLoad)}
              hasMore={selectedHasMore}
              loadingMore={railPageState[selectedPageScope] === "loading"}
              onLoadMore={loadSelectedRailPage}
              eventsSlot={eventsSlot}
              city={dropCity}
              buzzTown={center?.hasLocalOrigin ? honestCityLabel(locName) : ""}
              localTrends={trendingContext?.localTrends}
              isSignedIn={trendingContext?.isSignedIn}
              weather={trendingContext?.weather}
              refreshWeather={trendingContext?.refreshWeather}
              now={Math.max(nowTick, trendingContext?.weather?.observedAt ?? 0)}
              onOpenPlace={(p) => { if (!p || !p.id) return; if (onOpenPlace) { onOpenPlace(p); return; } if (typeof window !== "undefined") window.location.assign("/p/" + encodeURIComponent(p.id)); }}
              isSaved={isSaved || undefined}
              liked={liked || undefined}
              disliked={disliked || undefined}
              isLiked={isLiked || undefined}
              isDisliked={isDisliked || undefined}
              onSave={onSave || undefined}
              onLike={onLike || undefined}
              onDislike={onDislike || undefined}
              onShare={onShare || undefined}
            />
          ) : null}
          {selRail && selRail.guides ? (
            <ul className="wf8-grail" aria-label="Local guides">
              {guides.map((g) => (
                <li key={g.slug}>
                  <GuideDiscoveryCard guide={g}
                    onOpen={() => logEvent("guide_open", { slug: g.slug, region: g.region, src: "rail_library" })} />
                </li>
              ))}
              <li>
                <a className="wf8-gcard" style={{ "--wf8-i": guides.length }} href="/guides">
                  <div className="wf8-gtop">All guides</div>
                  <h4 className="wf8-gtit">Every Wayfind guide, in one place</h4>
                  <p className="wf8-gtea">{guides.length} guides, each written after someone actually went.</p>
                  <div className="wf8-gread">Open the library →</div>
                </a>
              </li>
            </ul>
          ) : selRail && !railOwnsItsOwnAnswer && dropList.length ? (
            <div className="wf8-pcwrap">
              <ul className="wf8-pcrail" data-wf-scroll-key={"poster-" + selected} ref={pcRef}>
                {dropList.slice(0, mounted).map((p, i) => {
                  // v8.69 — the paid card is index 0 of its own rail and is the
                  // ONLY card here that is not a ranked result. Two consequences,
                  // both deliberate:
                  //
                  //   • IT WEARS NO RANK AND NO "TOP … PICK" BAND. It is first
                  //     because it was bought. A "1" chip would assert a ranking
                  //     Wayfind did not perform, on the one card where the reader
                  //     has the least reason to trust us — and lib/topPickAward
                  //     would then compose a merchandising claim out of a
                  //     purchase. `rank={null}` drops both (the chip is falsy-
                  //     guarded; topPickAward returns null off 1–3).
                  //   • THE EARNED CARDS KEEP THEIR REAL NUMBERS. Ranks count
                  //     from the first ORGANIC card, so the genuine #1 of this
                  //     rail is still labelled #1 rather than demoted to #2 by
                  //     an ad sitting above it.
                  // THE PHOTO IS WINDOWED, THE CARD IS NOT (v8.76). Every place
                  // the reader earned stays in this list — the owner removed
                  // every card ceiling twice and check-no-card-cap.mjs holds him
                  // to it. What is bounded is how many cards hold a DECODED
                  // BITMAP at once. Measured before this: 189 eager images,
                  // 257.4 MB, iOS Safari killing the tab. Outside the window the
                  // card falls back to the monogram it already has a design for,
                  // and the photo returns from the HTTP cache when the window
                  // reaches it again.
                  //
                  // Eager stays the only option INSIDE the window: v8.70
                  // measured that the intersection heuristic never resolves in
                  // .wf8-pcrail, so lazy there means NEVER rather than later.
                  // The window IS the loading mechanism.
                  const visualIndex = i + (guideInsert && i >= guideInsert.before ? 1 : 0);
                  const inWin = visualIndex >= pcWin.lo && visualIndex <= pcWin.hi;
                  const isPaid = !!(sponsorCard && p && p.id === sponsorCard.place.id && selected === sponsorCard.rail);
                  // v8.88 — THE PAID CARD GETS ITS LIKE, DISLIKE AND SAVE BACK
                  // (owner, 2026-08-29): "you should actually be able to like
                  // it … I don't know why you didn't put the like dislike and
                  // share the way that we have in every single card."
                  //
                  // v8.69 hid them for a real reason and the reason was HALF
                  // right: the row's `id` is a SPONSOR id, so a save written
                  // under it would be a key nothing else in the app can ever
                  // read back — a favourite that never appears in Favorites.
                  // What that argument missed is that the same registry row
                  // also carries a VERIFIED GOOGLE PLACE ID (Möbius:
                  // ChIJe5-RQ0Y_w4gRb7cZQa2GDkc, resolved through Places v1 at
                  // entry), and hydrateSponsoredRailPlace has been passing it
                  // through as `placeId` the whole time. So the store key
                  // existed; nothing asked for it.
                  //
                  // `actionId` is that key. Every write AND every read-back
                  // uses it, together — a like written under one id and read
                  // under another is a button that un-presses itself, which is
                  // worse than no button. The card's IDENTITY is untouched:
                  // `key`, `href` and the dedupe still use the sponsor id, so
                  // the tap still lands on the event page the placement bought
                  // and never on a /p/ detail nobody paid for.
                  //
                  // A sponsor with no place id (a pop-up, a market with no
                  // Google listing) keeps the read-only row, which is what
                  // cardActionsReadOnly was written for.
                  // Every reaction prop below takes `actionPlace`, never the
                  // card row, and never IconicPlaceCard's own `pl` callback
                  // argument — that hands back the PLACE it rendered, which
                  // still carries the sponsor id, so threading it through
                  // would reintroduce exactly the split this fixes.
                  //
                  // cardActionsReadOnly survives as a CONDITION rather than a
                  // deletion: a sponsor with no Google listing (a pop-up, a
                  // market) genuinely has nowhere to write, and the v8.69
                  // dead-affordance argument still holds for it unchanged.
                  const paidHasStoreKey = !!(isPaid && p && p.placeId);
                  const actionId = paidHasStoreKey ? p.placeId : (p && p.id);
                  // The stored twin sheds the two fields that are only true
                  // while this is an AD. `_sponsored` would let some later
                  // surface paint a sponsor chip on a place the reader saved
                  // for themselves — a disclosure error pointing the wrong way,
                  // labelling as bought something that no longer is. `whenFact`
                  // is "Tonight · 7pm–1am", which is a fact about this evening
                  // and a lie in every Favorites list that outlives it.
                  const actionPlace = paidHasStoreKey
                    ? (() => { const { _sponsored, whenFact, ...rest } = p; return { ...rest, id: p.placeId }; })()
                    : p;
                  const organicRank = isPaid ? null : (sponsorCard && selected === sponsorCard.rail ? i : i + 1);
                  // THE MEMO KEY (v8.79). IconicPlaceCard only memoises when a
                  // caller hands one over, and it compares NOTHING ELSE — so
                  // every value that can change what this card DRAWS has to be
                  // in here, or the card freezes showing a stale one.
                  //
                  // Composed rather than shallow-compared because the call site
                  // below builds six fresh closures and a fresh badge ELEMENT
                  // per card per render; identity comparison can never hit on
                  // any of them. scripts/check-card-memo.mjs asserts that every
                  // prop this call site passes is either represented here or is
                  // a function whose behaviour is fully determined by these.
                  //
                  // beachCond[p.id] is in it because the water chip arrives
                  // LATE from its own fetch, on a card whose row never changes —
                  // exactly the shape a memo turns into a permanent blank.
                  // shown.cityLabel is in it because onShare puts it in the
                  // unfurl, and a share carrying the wrong town is worse than
                  // no share.
                  const memoKey = [
                    p.id, inWin ? 1 : 0, organicRank == null ? "-" : organicRank,
                    isPaid ? 1 : 0,
                    (isSaved ? isSaved(actionId) : false) ? 1 : 0,
                    (isLiked ? !!isLiked(actionId) : liked ? !!liked[actionId] : false) ? 1 : 0,
                    (isDisliked ? !!isDisliked(actionId) : disliked ? !!disliked[actionId] : false) ? 1 : 0,
                    (isOnTrip ? isOnTrip(actionPlace) : false) ? 1 : 0,
                    beachCond[p.id] ? (beachCond[p.id].sig || JSON.stringify(beachCond[p.id]).length) : "-",
                    hooks[p.id] ? 1 : 0,
                    // v8.89 — the TIER, not just the presence. The line and its
                    // treatment arrive together from one resolve pass, but a
                    // card can be re-tiered without the text changing (a fleet
                    // hook getting verified promotes an inventory line to
                    // Wayfind's), and the accent bar is the visible difference.
                    (hooks.tiers && hooks.tiers[p.id]) || "-",
                    shown.cityLabel || "",
                  ].join("|");
                  return (
                  <Fragment key={p.id}>
                  {guideInsert && i === guideInsert.before ? <li className="wf8-guide-insert">
                    <GuideDiscoveryCard guide={guideInsert.guide} matched={guideInsert.matched}
                      onOpen={(g) => logEvent("guide_open", { slug: g.slug, region: g.region, src: "place_rail", rail: selected })} />
                  </li> : null}
                  <IconicPlaceCard
                    key={p.id}
                    memoKey={memoKey}
                    place={inWin ? p : photoless(p)}
                    rank={organicRank}
                    // The paid card opens the destination the placement bought —
                    // our own event page, which carries the dates, the parking,
                    // the consent-cleared photos and the advertiser's own link.
                    // A real href, so it is crawlable and shareable like every
                    // other card here.
                    href={isPaid ? sponsorCard.href : `/p/${encodeURIComponent(p.id)}`}
                    // ...and it must NOT be intercepted into the in-app place
                    // sheet: `p.id` is a sponsor id, not a Google place id, so
                    // onOpenPlace would open a detail for a place that does not
                    // exist in inventory.
                    onOpen={!isPaid && onOpenPlace ? (pl) => onOpenPlace(pl) : undefined}
                    // Place-card editorial is the sourced why-go / known-for
                    // only (useEditorialHooks → Atlas / wf_editorial). Occasion
                    // fields (summerWhy, birthdayWhy) stay off the card —
                    // they are page/rail copy, not a place hook. No sourced
                    // why → empty slot, never a deal or registry promo.
                    editorial={(isPaid || selected === "chef" || selected === "augtober") ? (p.hook || null) : (toHookLine(hooks[p.id], p.name) || null)}
                    // v8.89 — a paid card's line and a curated drop's line are
                    // OURS (the registry's railTake, Ron Duprat's own list, the
                    // fall pool's card_hook), so they keep the accent bar. The
                    // resolver's tier decides for everything else.
                    editorialTier={(isPaid || selected === "chef" || selected === "augtober")
                      ? "wayfind"
                      : ((hooks.tiers && hooks.tiers[p.id]) || "wayfind")}
                    // THE DISCLOSURE IS PART OF THE CARD, NOT A SETTING.
                    // IconicPlaceCard renders `badge` FIRST in the chip lane,
                    // ahead of the decorative tag pills, precisely so a
                    // disclosure cannot be clipped by the one-row clamp (see the
                    // v8.17 note at that call site). That is what makes this the
                    // right slot for it rather than a nicer-looking one further
                    // down the card.
                    //
                    // The DISCLOSURE IS THE ONLY THING IN THIS LANE for a paid
                    // card. The nights ride in the meta row instead
                    // (place.whenFact): measured at 390px the lane holds 275px
                    // of content in a 226px box, so a second chip is partly
                    // masked — and "which nights is this actually open" is the
                    // one fact a reader on an HOURS rail must not have to
                    // scroll a clipped lane to find.
                    badge={isPaid ? <span className="wf-sponsor-chip">{sponsorCard.label}</span> : beachChip(p)}
                    saved={isSaved ? isSaved(actionId) : false}
                    // v8.29.6 — ONE set of these, reading whichever shape the
                    // parent gave. The merge of two independent fixes left the
                    // element carrying `liked` and `onLike` twice; in JSX the
                    // last wins silently, which is exactly how a working
                    // handler gets replaced by a broken one without a diff
                    // that looks wrong.
                    liked={isLiked ? !!isLiked(actionId) : liked ? !!liked[actionId] : false}
                    disliked={isDisliked ? !!isDisliked(actionId) : disliked ? !!disliked[actionId] : false}
                    inTrip={isOnTrip ? isOnTrip(actionPlace) : false}
                    // All four take `actionPlace` (see its declaration above).
                    onSave={onSave ? (e) => onSave(e, actionPlace) : null}
                    onItinerary={onItinerary ? (e) => onItinerary(e, actionPlace) : null}
                    onLike={onLike ? (e) => onLike(e, actionPlace) : null}
                    onDislike={onDislike ? (e) => onDislike(e, actionPlace) : null}
                    // v8.30.1 — THE SHAPE. IconicPlaceCard calls onShare(place),
                    // like every other render site in the app; this adapter read
                    // (e, pl), so once the prop was finally wired the handler
                    // would have received the PLACE as its event. It also hands
                    // over the two things that make the unfurl worth tapping and
                    // that only this component knows: the reader's real city and
                    // the card's sourced hook (the share audit's S2 — a card
                    // share was shipping with neither).
                    onShare={onShare ? (pl) => onShare(pl || p, {
                      city: resolvedCityLabel,
                      hook: isPaid ? (p.hook || "") : (toHookLine(hooks[p.id], p.name) || ""),
                    }) : null}
                    // v8.88 — read-only ONLY when there is nowhere to write.
                    cardActionsReadOnly={isPaid && !paidHasStoreKey}
                    surface={isPaid ? "rail_sponsored_card" : "place_card"}
                    // v8.70 — EVERY card in this drop loads its photo eagerly,
                    // because in THIS container lazy never fires: measured on
                    // production, eight in-view cards, the rail scrolled 2294px,
                    // zero images loaded — and one de-lazied by hand loaded the
                    // same url in 7ms. Lazy here does not mean "later", it means
                    // "never", which is why this is not a perf regression: the
                    // alternative is a drop of blank grey boxes.
                    //
                    // It costs nothing at first paint either. The drop renders
                    // only after a tap, so LCP is long settled; and the ones
                    // past the first screen carry fetchPriority "low" so the
                    // cards the reader is actually looking at win the queue.
                    eagerMedia={inWin}
                    mediaPriority={i < 4 ? "high" : "low"}
                  />
                  </Fragment>
                  );
                })}
              </ul>
              <button type="button" className="wf8-pnav l" aria-label="Previous places" disabled={pcEnds.atStart}
                onClick={() => { scrollBy(pcRef, -1); syncPc(); }}><Chevron dir="l" /></button>
              <button type="button" className="wf8-pnav r" aria-label="More places" disabled={pcEnds.atEnd && !selectedHasMore}
                onClick={() => { if (pcEnds.atEnd && selectedHasMore) loadSelectedRailPage(); else { scrollBy(pcRef, 1); syncPc(); } }}><Chevron dir="r" /></button>
              {railPageState[selectedPageScope] === "loading" ? <span className="wf8-page-state" role="status">Loading more places…</span> : null}
              {railPageState[selectedPageScope] === "failed" && selectedHasMore ? (
                <button type="button" className="wf8-thinbtn wf8-page-retry" onClick={loadSelectedRailPage}>
                  More places didn&apos;t load · Try again
                </button>
              ) : null}
            </div>
          ) : selRail && (!railOwnsItsOwnAnswer || composerWaiting) && selRail.id !== "trending" && isPending(railLoad) ? (
            /* v8.46 — THE ONLY PLACE A SKELETON MAY RENDER. It is gated on an
               explicit in-flight flag that lib/loadState.js guarantees will be
               overwritten within 12s, by data or by LOAD_FAILED. It is no
               longer the final `else`, so "empty" can never be mistaken for
               "still ranking". scripts/check-no-terminal-loading.mjs fails the
               build if a skeleton ever becomes the last branch again. */
            <div className="wf8-pcwrap">
              <ul className="wf8-pcrail" role="status" aria-busy="true" aria-label="Ranking places">
                <PlaceCardSkeleton count={3} />
              </ul>
              {railSlow ? (
                <div className="wf8-slowsay">
                  <p>{`Still ranking places${near} — we only show a list once we've actually ranked it.`}</p>
                  {/* THE ELSE-BRANCH IS A BUTTON, NEVER null (v8.75.1).
                      Verified on production the day this shipped: the voice
                      rendered and the link did NOT, because railHref returns
                      null without a citySlug — and during a pending load there
                      IS no citySlug yet. So the first version of this shipped
                      the exact thing its own guard calls a dead end: a
                      sentence with nothing to press. The guard passed because
                      it asserted the link was in the SOURCE, not that anything
                      rendered — the identifier-appears-but-plays-no-role false
                      green CLAUDE.md documents, walked into while writing a
                      guard against dead ends.

                      railHref stays exactly as it is: "never invent a city" is
                      the right rule and a rail page for a town we have not
                      established is not a real destination. The fix is on this
                      side — when there is no honest link, offer the control the
                      reader was already reaching for. He refreshed the whole
                      page; this re-runs the load without re-downloading the
                      app, which is strictly the better version of what he did
                      by hand. */}
                  {railHref(selRail, shown.region, shown.citySlug) ? (
                    <a href={railHref(selRail, shown.region, shown.citySlug)}>{selRail.cta} →</a>
                  ) : (
                    <button type="button" className="wf8-thinbtn" onClick={() => { setRetryNonce((n) => n + 1); try { logEvent("rail_retry", { rail_id: selRail.id, from: "slow" }); } catch (e) {} }}>
                      Try again
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : selRail && (!railOwnsItsOwnAnswer || composerWaiting) && selRail.id !== "trending" && answered && thinSet.has(selRail.id) ? (
            <div className="wf8-thin">
              <p>
                {`Nothing${near} clears this bar right now — ${selRail.emptyWhy || "nothing nearby clears the bar"}. Padding it with places that don't belong would make the rail worthless.`}
              </p>
              {railHref(selRail, shown.region, shown.citySlug) ? (
                <a href={railHref(selRail, shown.region, shown.citySlug)}>{selRail.cta} →</a>
              ) : null}
            </div>
          ) : selRail && (!railOwnsItsOwnAnswer || composerWaiting) && (selRail.id !== "trending" || !isPending(railLoad)) ? (
            /* THE HONEST TERMINAL STATE. Whatever else went wrong, the reader
               gets a sentence that is true, and at least one thing to press.
               Never a grey box. */
            <div className="wf8-thin">
              {/* TrendingRails owns status copy; keep this wrapper’s retry/location controls. */}
              {selRail.id !== "trending" ? <p>
                {isFailed(railLoad)
                  ? `We couldn't reach the ranking service just now, so we won't show you a list we haven't ranked.`
                  : railLoad === "unlocated"
                    ? `We need a location before we can rank anything${dropCity ? ` — the pin we're holding says ${dropCity}` : ""}.`
                    /* v8.93.2 — THE UNASKED STATE GETS ITS OWN SENTENCE, and it
                       is the reason `answered` exists. With no live payload the
                       two sentences either side of this are both claims we have
                       not earned: "nothing clears this bar" blames the town for
                       our silence, and "Wayfind isn't live here yet" blames the
                       coverage. Neither is true when the honest answer is that
                       we have not asked yet — which is the state the owner
                       photographed at 5:33 and again at 5:35 while the API was
                       returning forty places for his cell. */
                    : !answered
                      ? `We haven't ranked${near} yet — this list arrives as soon as we have your spot.`
                      : `Wayfind isn't live in ${dropCity || "your area"} yet — we only publish a list once we've actually ranked the places in it.`}
              </p> : null}
              <div className="wf8-thinact">
                {isFailed(railLoad) ? (
                  <button type="button" className="wf8-thinbtn" onClick={() => { setRetryNonce((n) => n + 1); try { logEvent("rail_retry", { rail_id: selRail.id }); } catch (e) {} }}>
                    Try again
                  </button>
                ) : onRecenter ? (
                  /* The self-heal. The defect that produced this screen on the
                     owner's own browser was a stored pin in North Carolina
                     wearing a Florida city's name; one tap on a real GPS fix
                     fixes it, and it is the same recenter the header runs. */
                  <button type="button" className="wf8-thinbtn" onClick={() => { try { onRecenter(); } catch (e) {} try { logEvent("rail_recenter", { rail_id: selRail.id }); } catch (e) {} }}>
                    Use my current location
                  </button>
                ) : null}
                {railHref(selRail, shown.region, shown.citySlug) ? (
                  <a href={railHref(selRail, shown.region, shown.citySlug)}>{selRail.cta} →</a>
                ) : null}
              </div>
            </div>
          ) : null}
          {selected === "locals" && onBrowseCreators ? (
            <button type="button" className="wf8-thinbtn" onClick={onBrowseCreators} style={{ marginTop: 14 }}>
              Browse all creator finds
            </button>
          ) : null}
          {/* Lane E — the tail is OUTSIDE the ternary above on purpose: it is
              not one of the drive rail's states (results / pending / thin /
              failed). It is a second, separate thing that appears after
              whatever the 12–27 mile rail decided, and it decides for itself. */}
          {selected === "drive" && center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
            ? <ExtraMilesTail lat={center.lat} lng={center.lng} />
            : null}
          </>}
        </div>
      </section>
    </div>
    </GuideDiscoveryContext.Provider>
  );
}
