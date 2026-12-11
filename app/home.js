"use client";
import PlaceDistance, { usePlaceDistance } from "./components/PlaceDistance.js";
import { Component, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEdgeFade } from "./components/EdgeFade";
import { startLandingLocation } from "../lib/deviceLocationStore.js";
import { defaultLocationStorage, fixTakenAt, rememberLocationDenied, rememberLocationFix, requestLocationOnce } from "../lib/locationAskOnce.js";
import { CATEGORIES, SUBFILTERS, VIBES, DEFAULT_RADIUS_MI, DEFAULT_RADIUS_M, distMeters, geocodeCity, reverseGeocode, fetchPlaceDetail, fetchPlaceById, findPlace, searchNearbyPlaces, normalizeSearchPlace, wayfindScore } from "../lib/google";
import { fetchLivePhoto, detailGalleryPhotos, liveCreditFor } from "../lib/livePhoto";
import PhotoCredit from "./components/PhotoCredit";
import CardPhoto from "./components/CardPhoto";
import PortraitAwareImg from "./components/PortraitAwareImg";
import { cardPhotoRequest, isApiPhotoSrc, photoPlaceIdFromSrc } from "../lib/cardPhotoRequest.js";
import { rememberAuthReturn, consumeAuthReturn } from "../lib/authReturn.js";
import { normName, betterPlace, dedupePlaces, makePhysicalPlaceIdentity } from "../lib/placeDedupe";
import { comparatorFor, sortPlacesBy, nearestBranch } from "../lib/sortModes";
import { openBrowseHistory } from "../lib/browseHistory";
import { localCitySuggestions, createSearchAttempt } from "../lib/searchExperience.js";
import { RON_DUPRAT_TOP7, chefHookCard, chefPickPlaces } from "../lib/chefPicks";
import { fallCardClass, fallShareLine } from "../lib/fallSkin.js";
import { spookyOverFall } from "../lib/spookySkin.js";
import { siteTodayStr } from "../lib/siteTime";
import { rewardForEvent } from "../lib/heartRewards.js";
import useSavedPlaceCopy, { loadSavedPlaceCopies, matchesSavedSummaryLead, savedPlaceCopyId } from "./components/useSavedPlaceCopy.js";
import { useSiteToday } from "../lib/siteDayClock.js";
import { activeSeasonalMark } from "../lib/seasonalBrand";
import { lunchRevealCookieValue, lunchRevealCount, lunchRevealLimit } from "../lib/lunchReveal";
import { intentRadiusMi, intentScopeLabel } from "../lib/momentIntents";
import { MAP_DEFAULT_CATEGORY } from "../lib/mapExplorer";
import { nextPageOffset } from "../lib/inventoryPaging";
import { nearMeQuery, hasSearchCenter } from "../lib/nearMeQuery";
import { COVERED_CITIES } from "../lib/landingCities.js";
import { useLocalTrends } from "../lib/useLocalTrends.js";
// v8.41 — the ONE landing. Every control that swaps the feed under the reader
// takes them to the results through this, not through its own hand-rolled
// scroll. See lib/landOnResults.js for the three things a landing has to get
// right and the three that kept being missed.
import { landOnResults } from "../lib/lazyLandOnResults";
import { waterForBeaches, sampledShort } from "../lib/waterStations";
import { WATER_PLAIN, WATER_TONE, waterQualityKey } from "../lib/beachChip";
// PURE metro resolver for the cuisine sheet. lib/cuisine.js never fetches and
// never composes a query — check-cuisine-never-queried.mjs enforces both, and
// verifies that no QUERY BUILDER imports it. home.js is not one.
import { cuisineMetroFor } from "../lib/cuisine";
// v6.15: the ONE shared place classifier (labels + the junk gate now agree).
import { primaryCategory, catOfType } from "../lib/placeCategory";
import { deviceId } from "../lib/deviceId";
import { whenFeedbackOn } from "../lib/feedbackFlag.js";
import { FeedbackSlot } from "./components/FeedbackSlot.js";
import { analyticsSuppressionReason, captureOrQueue, safePagePath } from "../lib/browserAnalytics";
import { markIntroSeen } from "../lib/introGate";
import { isNative, nativeAppleCredential, nativeOAuthSignIn } from "../lib/native";
import { noteHighPointAndMaybeAsk } from "../lib/appRating";
import { wcRotation } from "../lib/wcRotations.js";
// v6.31: THE single source of truth for open/closed. Every surface reads status
// from here so one venue can never show two statuses at the same instant.
import { businessStatus, isOpenNow } from "../lib/businessStatus";
import { eventWhenLabel } from "../lib/eventTime";
// v7.06 — the editorial line, resolved through the ONE compressor every place
// surface shares. See lib/editorialHook.js for the law it enforces.
import { editorialLine } from "../lib/editorialHook";
import { topPickAward } from "../lib/topPickAward";
import { wayfindAwardFor } from "../lib/wayfindAwards.js";
import { AwardSticker, AwardBand, AwardListRank, awardWinnerClass } from "./components/AwardCardParts";
import { eventPlaceholder } from "../lib/eventPlaceholder.js";
import { eventPriceFact } from "../lib/eventPriceFact.js";
import { startSessionRecording, markShareOpen, checkShareReturn } from "../lib/shareMetrics";
import { priceWord } from "../lib/price";
import { mapInventoryRow } from "../lib/inventoryRowClient";
import { INV_LIST_SCHEMA } from "../lib/coordProvenance.js";
// v6.51 PERF: defers decorative hero-photo fetches off the critical path.
// v8: onIdle's last callers were the two decorative hero photo fetches, which
// were removed rather than deferred (lib/idleTask.js and its contract tests
// stay — it is the right tool the moment another decorative fetch appears).
// Google bridge. PostHog remains the source of truth — forwardToGoogle only
// MIRRORS an already-captured event to GA4/Ads and never captures to PostHog
// itself, so existing event names and history stay exactly as they are.
// One destination, one card: rides/shops inside a theme park render INSIDE the
// park's card instead of as peer rows. Ranking is untouched — presentation only.
import { consolidateDestinations } from "../lib/venueContainment";
import { forwardToGoogle } from "../lib/analytics";
import { forwardToMeta } from "../lib/metaPixel";
import { attributionParams } from "../lib/attribution";
// Primary metric: activated sessions. See lib/activation.js for why page depth
// is a diagnostic and not the target (Wayfind is SPA-like; ?place=, filters and
// map interactions never mint a second $pageview).
import { noteSessionProgress } from "../lib/activation";
import { noteExplodingSignup } from "../lib/explodingExperiment";
import { styleHtml } from "../lib/styleHtml.js";
// lib/authJourney is loaded on demand (a sign-in moment, never first paint): the
// homepage bundle sits 0.4KB under its 501KB ratchet and this code is not needed
// until someone signs in. See check-bundle.mjs.
const loadAuthJourney = () => import("../lib/authJourney");
// Experiment slice, so an in-app detail_open can be attributed back to the
// static entry page that assigned the visitor. Empty when never exposed.
import { experimentProps } from "../lib/experiment";
// Restored 2026-07-25: dropped from the design-release-01 rewrite (merge
// 46be253) along with UTDealsRail below — both existed and worked pre-redesign,
// the homepage rebuild just never re-imported them. See lib/cardAffiliate.js /
// app/components/AffiliateChip.js (unchanged) for the disclosure spec (§2).
import AffiliateChip, { AFFILIATE_AUDIT } from "./components/AffiliateChip";
import { cardAffiliateProvider } from "../lib/cardAffiliate";
// Tracked Viator link wrapper: routes every bookable card through /api/commerce/go
// so the server records the handoff and echoes the client click_id.
import ViatorCommerceLink from "./components/ViatorCommerceLink";
import HomeAffiliateActivityRail from "./components/HomeAffiliateActivityRail";
import { commerceHref } from "../lib/commerce";
import { partnerTicketLabel } from "../lib/partnerCopy";
import { themeParkIntent } from "../lib/themeParks";
// v4.86: every place search flows through the multi-source aggregator
// (Google + Foursquare, merged + deduped) — same signature, bigger pool.
import { searchPlaces } from "../lib/sources";
import { saveItem as saveMonetized, fetchSavedItems } from "../lib/savedItems";
// v7.08 — the one writer that knows a cache from a preference, and the sweep
// that reclaims the budget the caches had already taken. See lib/localStore.js.
import { setLocal, sweepLocal } from "../lib/localStore";
import { browsePosition, horizontalPositions, restoreBrowsePosition, trackHorizontalScrolls } from "../lib/restoreBrowsePosition";
import { placeRouteBackPlan } from "../lib/railReaction";
import { reconcileIdsSafe } from "../lib/syncReconcile";
import { STORE_CHANGE_EVENT, applyFavoritesChange, applyReactionChange, likeEventSuppressed } from "../lib/likeSignal";
import { mergeSinceSnapshot } from "../lib/syncReconcile";
// v4.94: the ONE junk filter — composites and any non-aggregator pool call it too.
import { placeAllowed, SUB_ALLOW } from "../lib/placeFilter";
import { parseCouponValue } from "../lib/couponValue";
import { publicCouponExpiry } from "../lib/couponDates.js";
import { currentSeason, seasonQueries, seasonalFit, SEASON_META } from "../lib/seasons";
import { COUPONS, couponForPlace, couponForPlaceName, normalizeOfferRow } from "../lib/coupons";
import * as Meals from "../lib/meals";
import * as Radius from "../lib/radius";
import { isTrueLodging } from "../lib/lodging";
import * as Fam from "../lib/family";
import { getSupabase } from "../lib/lazySupabase";
let supabase = null;
import { usePlaceProduct } from "../lib/placeProduct";
import { PlaceCardDetailAction } from "./components/PlaceCardDefaultAction.js";
import { bookablePlaceProductCode, placeProductCode } from "../lib/placeProductHref";
import { useCardTapIntent } from "./components/useCardTapIntent.js";
// v8: heroRefFromPlaces went with the date-night and hidden-gem hero photo
// effects — the rail uses owned artwork and the place cards carry their own
// photoRef, so nothing on this page live-picks a hero photo any more.
import { useBestPhoto } from "../lib/bestPhoto";
import nextDynamic from "next/dynamic";
// The community tools sit below the entire discovery feed. Keep their form
// state and submission code out of the first screen bundle.
// OPTIONAL CHROME NEVER TAKES THE SCREEN DOWN (2026-10-27). When one of these
// chunks fails to load, next/dynamic throws inside the tree and the root
// ErrorBoundary below replaced the ENTIRE home page with "That took a wrong
// turn" — for a footer. On 2026-10-24 the CommunityFooter chunk timed out on
// datacenter Chrome sessions (Azure IPs, 1920px, Chrome 141/142) and that
// paged the owner as "Build v8.63.0 is crashing for real users". So: retry the
// import once (a stale deploy or a slow link usually clears on the second
// try), then render nothing and record `chunk_load_failed` — a delivery
// problem, not a crash, and the Command Center counts it separately
// (lib/commandCenter/alerts.js, chunk_failures). The reload-once recovery in
// lib/chunkRecovery stays for the chunks the page cannot work without.
const optionalChunk = (load, name) => nextDynamic(() => load().catch(() => load()).catch((e) => {
  try { if (typeof window !== "undefined") captureOrQueue(window, "chunk_load_failed", { chunk: name, message: String((e && e.message) || "").slice(0, 200), build: BUILD_ID }); } catch (_) { /* best-effort */ }
  // The pre-React layer (lib/chunkRecovery) paints #wf-chunk-bar when its one
  // reload is spent and a chunk fails again. Measured on production 2026-10-27
  // with this chunk blocked: the page is fully usable without the footer, so a
  // persistent "didn't finish loading — Reload" bar is a prompt for nothing.
  // One prompt at a time, and none when nothing is broken.
  try { const bar = typeof document !== "undefined" && document.getElementById("wf-chunk-bar"); if (bar) bar.remove(); } catch (_) { /* best-effort */ }
  return { default: () => null };
}), { ssr: false });
const CommunityFooter = optionalChunk(() => import("./components/CommunityFooter"), "CommunityFooter");
const PoweredByStrip = optionalChunk(() => import("./components/PoweredByStrip"), "PoweredByStrip");
// v5.39 (July 2026 audit, Phase 7): the map bundle loads when the map
// screen (or sidebar map) first renders, not on first paint.
const MapView = nextDynamic(() => import("./components/MapView"), { ssr: false, loading: () => <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, color: "#CBD5E1", background: "#070C14", fontSize: 13, fontWeight: 700 }}><div aria-hidden="true" style={{ position: "relative", width: 126, height: 126, borderRadius: "50%", border: "1px solid rgba(249,115,22,.42)", boxShadow: "0 0 0 28px rgba(249,115,22,.08),0 0 0 56px rgba(249,115,22,.045)" }}><span style={{ position: "absolute", left: "50%", top: "50%", width: 15, height: 15, margin: "-7.5px", borderRadius: "50%", background: "#F97316", border: "3px solid #FFF7ED", boxShadow: "0 0 0 7px rgba(249,115,22,.18)" }} /></div><span>Setting the map…</span></div> });
// G1 (July 2026 decomposition): non-default screens ship in their own chunks.
// `screen` initializes to "suggested" and these render only on user action, so
// ssr:false cannot cause a hydration mismatch. Every chunk is prefetched at
// first idle (see the SCREEN_LOADERS effect in PageInner), so switching
// screens never waits on the network in practice.
const loadSurprise = () => import("./components/screens/Surprise");
const loadCoupons = () => import("./components/screens/Coupons");
const loadSaved = () => import("./components/screens/Saved");
const loadItinerary = () => import("./components/screens/Itinerary");
const loadShared = () => import("./components/screens/Shared");
const loadEventsScreen = () => import("./components/screens/Events");
// G2: the sheets (hookDetail/account/menu/auth) are also user-triggered only
// and never SSR'd — same ssr:false safety as the screens above.
const loadHookDetail = () => import("./components/sheets/HookDetail");
const loadAccount = () => import("./components/sheets/Account");
const loadMenu = () => import("./components/sheets/Menu");
const loadAuth = () => import("./components/sheets/Auth");
// G3: the place-detail sheet — `detail` starts null, so this is the same
// user-triggered-only, never-SSR'd pattern as every other extraction here.
const loadDetail = () => import("./components/sheets/Detail");
// v6.93 — the Social Media Find "bookshelf" sheet. `socialFind` starts null,
// same user-triggered-only, never-SSR'd pattern as every sheet above.
const loadSocialFind = () => import("./components/sheets/SocialFind");
// G4: `screen` always initializes to the literal "suggested" (never read
// from the URL synchronously — deep links flip it in a useEffect), and
// `introOpen` starts false, so map/experience/intro get the same safe
// ssr:false treatment as everything above.
const loadMap = () => import("./components/screens/Map");
const loadExperience = () => import("./components/screens/Experience");
const loadIntro = () => import("./components/sheets/Intro");
// v7.29 PERF: ThingsToDoList renders ONLY under `browseCat === "attractions"`,
// which is a category tap — it can never be on the first paint, so it has no
// business in the eager route chunk. Same ssr:false-is-safe argument as the
// screens above: the state that reveals it starts false and only a user action
// flips it, so there is no server render to mismatch. It joins SCREEN_LOADERS
// below, so the chunk is already warm by the time a tap needs it.
const loadThingsToDo = () => import("./components/ThingsToDoList");
const ThingsToDoList = nextDynamic(loadThingsToDo, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const UnifiedBrowseCommerceRail = nextDynamic(() => import("./components/UnifiedBrowseCommerceRail"), { ssr: false });
const TripConnections = nextDynamic(() => import("./components/TripConnections"), { ssr: false });
// Memory layer strip: loads after the page opens, so a flag that is off costs
// the homepage first load nothing (check-bundle headroom).
const LovedNearby = nextDynamic(() => import("./components/LovedNearby.js"), { ssr: false });
// 2026-10-01 — EAGER ON PURPOSE, and counted by check-bundle. Unlike
// ThingsToDoList above, this rail renders on the first paint whenever no
// category is picked (it holds the homepage's first place cards, ~860px down
// at 390px). It used to reach the initial chunk only by accident (lib/landing.js
// dragged it in; see check-landing-data-client-free). As next/dynamic it waited
// on a lazy chunk + then its own /api/theme-parks fetch: first card 4.2s vs
// 2.7s (median of 5, same Vercel preview infra, 390px).
import ThemeParkRail from "./components/ThemeParkRail";
import { nextCenter } from "../lib/centerIdentity";
import { warmChunksInSequence } from "../lib/chunkWarmup";
const loadTrips = () => import("../lib/trips");
// Warm-up ORDER matters now that chunks are fetched one at a time
// (lib/chunkWarmup.js): the place-detail sheet is the most common first tap
// (any place card), so it goes first; then the bottom-nav screens.
// The share intent sheet is fetched on the tap (lib/shareFlow.js); warming it
// second keeps a card's Share as instant as before without counting against
// the homepage's first-load JS.
const SCREEN_LOADERS = [loadDetail, loadShareIntentSheet, loadEventsScreen, loadMap, loadSaved, loadMenu, loadSurprise, loadItinerary, loadCoupons, loadHookDetail, loadThingsToDo, loadExperience, loadShared, loadTrips, loadAccount, loadAuth, loadIntro, loadSocialFind];
const SurpriseScreen = nextDynamic(loadSurprise, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const OneMoveSheet = nextDynamic(() => import("./components/OneMoveSheet"), { ssr: false, loading: () => null });
const CouponsScreen = nextDynamic(loadCoupons, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const SavedScreen = nextDynamic(loadSaved, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const ItineraryScreen = nextDynamic(loadItinerary, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const SharedScreen = nextDynamic(loadShared, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const SharedItineraryScreen = nextDynamic(() => import("./components/screens/SharedItinerary"), { ssr: false, loading: () => null });
const EventsScreen = nextDynamic(loadEventsScreen, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const MapScreen = nextDynamic(loadMap, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const ExperienceScreen = nextDynamic(loadExperience, { ssr: false, loading: () => <Loader label="Loading" pad="16px 2px" /> });
const HookDetailSheet = nextDynamic(loadHookDetail, { ssr: false, loading: () => null });
const AccountSheet = nextDynamic(loadAccount, { ssr: false, loading: () => null });
const MenuSheet = nextDynamic(loadMenu, { ssr: false, loading: () => null });
const AuthSheet = nextDynamic(loadAuth, { ssr: false, loading: () => null });
const DetailSheet = nextDynamic(loadDetail, { ssr: false, loading: () => null });
const IntroSheet = nextDynamic(loadIntro, { ssr: false, loading: () => null });
const SocialFindSheet = nextDynamic(loadSocialFind, { ssr: false, loading: () => null });
// v8.43 — THE PAID SPONSOR CARD. Behind next/dynamic on purpose: the geo gate
// in lib/sponsoredPlaces.js is false for all but a few square miles of the
// world, so the component must not sit in the home route's eager JS (that route
// runs ~498KB gz against check-bundle's 500KB budget). ssr:false is correct as
// well as cheap — the gate needs the reader's resolved location, which does not
// exist on the server, so there is nothing to render into the HTML.
const SponsoredPlaceCard = nextDynamic(() => import("./components/SponsoredPlaceCard"), { ssr: false, loading: () => null });
// v8.57 — the hotel card's "Check rates" button. Loaded the same lazy way as
// the other card-level extras above and NOT as a static import: BookingCTA
// pulls in the whole booking resolver + commerce stack, and the shared bundle
// sits at 492.7KB gz against a 498KB budget (scripts/check-bundle.mjs). Only
// lodging cards ever render it, so the browse feed should not carry its weight
// on first load. ssr:false is safe here: the button is an outbound commission
// link on a client-rendered card, nothing SEO reads it, and it must never be
// crawled as our own content.
const BookingCTA = nextDynamic(() => import("./components/BookingCTA"), { ssr: false, loading: () => null });
import { EMPTY_ITINERARY_FLAGS, nextItineraryFlags, readItineraryFlags } from "../lib/itineraryFlags";
import { readOneMoveEnabled } from "../lib/oneMoveFlags";
import { mintRecId, readOutcomeLoopEnabled } from "../lib/outcomeLoopFlags";
import * as Ranking from "../lib/ranking";
// v6.72: ViatorRail EXTRACTED to app/components/ViatorRail.js so the nine
// standalone intent pages can render the bookable rail too — it was a local
// function here, which is why block 2 of the composition existed only in the
// in-app sheets. logEvent/openExternal are passed as props at the call sites.
// 2026-10-23: loaded on demand. It renders only inside the Events and
// Experience screens, never on the first homepage view, and the homepage
// route sat 0.1KB under the 498KB ratchet locally (over it on Vercel).
const ViatorRail = nextDynamic(() => import("./components/ViatorRail"), { ssr: false, loading: () => null });
// v6.72 TIME AWARENESS — the ONE source. Before this, home.js alone held 21
// independent new Date().getHours() reads, several of which bucketed the day
// differently from each other on the same screen (11/15/21 for food,
// 11/17 for the picks header, 12/17 for the greeting, 15/4 for date night).
// All of them are gone; the hour, the bucket and the labels come from here.
import { nowContext, siteHourFloat, tzForPoint, bucketForHour, mealForHour, greetingForHour, BUCKET_PHRASE } from "../lib/nowContext";
import { hookSourceSignature } from "../lib/hookSource";
import { condCtxFromNow } from "../lib/ranking";
import * as Tags from "../lib/tags";
import { resolveMetro, CULTURE_TITLES } from "../lib/culture";
import * as Gems from "../lib/gems";
import * as Aff from "../lib/affiliates";
import { DISPLAY_CHIPS, rankExperiences } from "../lib/experiencesData";
import { safeUrl, openExternal as safeOpenExternal } from "../lib/links";
import { activeHoliday as _holActive, worldCup as _holWc, worldCupDaysToNext as _holWcDays, worldCupMatchToday as _holWcToday, themeFor as _holTheme, contentFor as _holContent } from "../lib/holidays";
const Hol = { activeHoliday: _holActive, worldCup: _holWc, worldCupDaysToNext: _holWcDays, worldCupMatchToday: _holWcToday, themeFor: _holTheme, contentFor: _holContent };
import { thanksgivingLocationResumeDecision } from "../lib/thanksgivingReturn.js";
import { locationPromoAllowed } from "../lib/promoLocation.js";
import * as Cats from "../lib/categories";
import * as Dining from "../lib/dining";
import { arrangeChips, mealKeyFromTags } from "../lib/cardChips";
import { cardExperienceFacet, eventDiscoveryChips, experienceDiscoveryHref, experienceDiscoveryNear } from "../lib/experienceDiscoveryHref";
import { isMuseumRetailPlace } from "../lib/experienceCatalog";
import { CURATED } from "../lib/curated";
import { INV_CAT_FOR_TILE, sameIdSet, tileAdmits } from "../lib/curatedLibrary";
import { orderExploreMenu, EXPLORE_TILES, EXPLORE_ORDER_DEFAULT } from "../lib/exploreMenu";
// July 2026 decomposition (G0): design tokens and stateless helpers live in the
// eager shared kit so extracted screens/sheets can import them without home.js.
import { C, SHEET_EASE, sheetBg, sheet, EMOJIS, GlowPin, Grabber, KB_CLICK, useDialogFocus, offerLabel, scoreLabel, WayfindScoreBadge, PlaceScoreChip, priceGlyphs, stars, moonPhase, weatherFromCode, hourIcon, Icon, NavIcon, imageDisplayState, BrandedImageFallback, TYPE, RADII, MOTION, TARGET, SHADOW } from "./components/kit";
import PlaceCardPhotoFallback from "./components/PlaceCardPhotoFallback.js";
import { sponsorRailNear, partnerCollectionById, hydratePartnerCollection } from "../lib/partnerCollections";
import { toDisplayScore, pickEligibleByScore, cardComplete, displayableAt, searchEditorialCard } from "../lib/score";
import { stampOwnerPick } from "../lib/ownerBump.js";
import { restampGoverned, attachOfficialScoreReceipt } from "../lib/lawfulOrder.js";
import { applyCuratorPicks, getCuratorPicks, useCuratorPicks, noteSessionOwner, beginCuratorToggle, noteOwnerReads } from "../lib/curatorPicks.js";
import { frontPageEvents, bestFirst } from "../lib/frontEvents";
import { settleLoad } from "../lib/loadState.js";
import { HOME_AFFILIATE_ACTIVITY_FETCH_LIMIT, HOME_AFFILIATE_ACTIVITY_RADIUS_MI, homeAffiliateActivities } from "../lib/homeAffiliateActivities";
// July 2026 decomposition (wave 1): the homepage's ~520 lines of server-
// rendered CSS live in their own shell file. They are still concatenated into
// the same single inline <style dangerouslySetInnerHTML> tag below, and
// app/components/css.js is registered in scripts/lib/shellSrc.mjs so every
// content guardrail still greps them.
import { WF_LAYOUT_CSS, WF_SEARCH_CSS, WF_PLACE_CARD_CSS, WF_TASTE_CSS, WF_RAIL_SECTION_CSS, WF_RAIL_COLLAPSED_CSS, WF_ASIDE_CSS } from "./components/css";
// v8 — the rail menu. lib/rails.js is metadata only (lib/railSelect.js holds
// the selection logic and never leaves the server), so importing it here costs
// the bundle the card copy and nothing else.
// Preserve server-rendered discovery content while shipping its large client
// renderer as a separate chunk from search and the application shell.
const DaypartRail = nextDynamic(() => import("./components/DaypartRail"));
import { useLivePosterTiles } from "./components/useLivePosterTiles";
import PlaceCardSkeleton from "./components/PlaceCardSkeleton";
import { PLACE_CARD_HEIGHT_PX } from "../lib/placeCardStandard.js";
import { WF_RAIL_MENU_CSS } from "./components/railMenuCss";
import { RAILS } from "../lib/rails";
// v8.3: the category tabs resolve their city segment through the SAME builder
// the rail tiles use, so neither can emit a bare segmented route.
import { railHref } from "../lib/dayparts";
// v6.46 — wave 2 of the same decomposition: ~200 lines of pure owner-written
// curation DATA (best-of / local-fave name lists, the hand-written place notes,
// the featured-boost table, the founder "note from Wayfind" blocks). Data only.
// Every predicate that reads it — wfNorm, faveTier, featuredBoost, curatedFor,
// wayfindNotes, curatedNote, inCuratedRegion — STAYS here on purpose, because
// scripts/check-geo-gated-boosts.mjs reads app/home.js directly and pins them.
// curatedData.js is registered in scripts/lib/shellSrc.mjs exactly like css.js,
// so the content guardrails still grep every curated name and note.
import { BEST_OF_NAMES, LOCAL_FAVE_EXTRA, WAYFIND_PHOTOS, WAYFIND_NOTES, WAYFIND_FEATURED, CURATED_NOTES } from "./components/curatedData";
// v7.02 (owner, 2026-08-08): the ONE card every homepage rail renders — the
// /best-of place card at rail width, not a second card shape. See RailCard.js.
import RailCard, { RailNav, RailDots } from "./components/RailCard";
import { useReserveEntry } from "../lib/reserveClient.js";
// Guide links sit below the discovery rails. Keep their rendering and location
// gate unchanged while loading their client code separately from the menu.
const LocalEdit = nextDynamic(() => import("./components/LocalEdit"), { loading: () => null });
const ThisWeekEvents = nextDynamic(() => import("./components/ThisWeekEvents"), { loading: () => null });
import { MARKETS, marketForLocation } from "../lib/destinations";
// v9 (2026-09-02, WO9 bundle fix) — from lib/creatorSignals.js, not
// lib/creatorVideos.js. Both remaining call sites (hasCreatorVideo() at the
// module scope below, and cardCreatorVideos feeding CreatorCardMark) only
// read .length/.creator/.platform, never .url — see lib/creatorSignals.js's
// header. regionsWithFinds/spotsByCity/libraryStats moved into
// app/components/sheets/SocialFind.js, the only place that read them.
import { creatorVideosFor } from "../lib/creatorSignals";
import CreatorCardMark from "./components/CreatorCardMark";
import { hasCreatorVideoAt, hasFeaturedCreatorVideoAt, displayedWfScore, creatorEvidenceTerm } from "../lib/creatorBoost";
import { FAR_MILES, FAR_PENALTY, TRENDING_BONUS } from "../lib/wayfindScore";
import { attachTrendSignals } from "../lib/trendSignal";
// THE ONE ARITHMETIC for ordering places (spec step 2). This file composed it
// six times in six subtly different expressions; the terms are still computed
// here — faveTier/featuredBoost/curatedFor stay put because
// check-geo-gated-boosts.mjs pins them to this file — but the addition itself
// now happens in exactly one place. check-ranking-integrity.mjs guard 8.
import { placeScore, byPlaceScore, UNRATED_MIDPACK, UNRATED_LAST } from "../lib/rankPlaces";
import CreatorAvatar from "./components/CreatorAvatar";
// THE TASTE MODEL (owner, 2026-07-22): per-user preference vector, consented
// re-rank (Phase 2), and the transparency panel (Phase 3). See lib/taste.js.
// v6.45 (owner, with screenshots: a taste chip that just read "2", and chips
// that read like raw database rows — `food`, `coffee shop`, `food store`).
// lib/taste.js already carried the fix; home.js simply never imported it.
// v6.56: the whole READ path — filter stored junk, label it, merge tokens that
// share a label — is now one exported helper, tasteChips(), because the
// Favorites entry row needs the same answer to count what has been learned.
// The view calls it and renders; it knows nothing about how the price
// dimension is stored or which Google tokens collapse together.
import { signalWeights as tasteSignals, applyLocalTaste, blendTaste as tasteBlend, localToVector as tasteLocalToVector, tasteChips, hasLearnedTaste, tasteNorm } from "../lib/taste";
import { canonicalShareUrl } from "../lib/site";
import { shareOut } from "../lib/shareOut.js";
import { openShareFlow, loadShareIntentSheet } from "../lib/shareFlow.js";
import { inShareChoice, experienceGroupId } from "../lib/shareContext.js";
// Keep the existing shell adapter callable from its legacy place callbacks.
// The common entry helper also uses this same menu. Its subsequent native
// choice has a fresh tap, so this adapter never spends native activation.
const askShareIntent = (o) => {
  // Delegation only: the options (onPlain + onInvite) pass through unchanged.
  import("./components/shareIntentSheet").then(({ askShareIntent: ask }) => ask(o), () => { try { o && o.onPlain && o.onPlain(); } catch (e) {} });
};
import { placeKinds } from "../lib/placeKinds";
import { isDateRoom } from "../lib/dateRoom.js";
import { createDetailOpenGate } from "../lib/detailOpenGate.js";
import { safeLocalStorage, safeSessionStorage } from "../lib/safeStorage.js";
import { createPlaceActionGate } from "../lib/placeActionOnce.js";
import { planDeepLinkAction, humanConfirmed, deepLinkEventProps, deepLinkPromptLabel } from "../lib/deepLinkAction.js";
import { isSeedCenter, cityLabel, landingSlugFromLoc, centerAgreesWithLabel, firstPaintRailOrigin, localityFromFormattedAddress, storedPinFresh, storedPlaceHeader } from "../lib/locationHonesty";
import { centerAfterGeoDecision, landingSearchFromSearch, validatedRecentLocations } from "../lib/searchDeepLink";
// booCoverage.js (the coverage law Boo uses) is loaded on demand: the homepage
// client sits within 1KB of its 501KB gz budget, and BooCompanion already pulls
// this module into its own chunk, so the feed shares it instead of inlining it.
const loadBooCoverage = () => import("./components/booCoverage.js");
import { ownedPlacePhotoSrc } from "../lib/placePhoto";
import { sanitizeRestoredPosition } from "../lib/restorePosition.js";
import { FEED_DEFERRAL_MAX_WAIT_MS, initialFeedReleased, isFeedDeferred, shouldReleaseFeed } from "../lib/feedDeferral.js";
import { placePathWithName } from "../lib/placeLinkName.js";

const BUILD = "beta";

// v6.34 — CITY-MODE tours verification (the Hanoi-rail fix): every city rail
// call declares mode=city, its region, and the market's VERIFIED Viator
// destination id (lib/destinations), so /api/viator/tours filters by
// destination instead of trusting freetext relevance — a Florida feed can
// never show Hanoi/Naxos tours again, and correct local products keep flowing.
function _viatorCityParams(cityQ, center) {
  let dest = "";
  let lat = null, lng = null;
  try {
    const mk = center ? marketForLocation(center.lat, center.lng) : null;
    const market = mk && MARKETS[mk.key];
    if (market) {
      if (market.viator && market.viator.id) dest = market.viator.id;
      lat = market.lat;
      lng = market.lng;
    } else if (center && typeof center.lat === "number" && typeof center.lng === "number") {
      lat = center.lat;
      lng = center.lng;
    }
  } catch (e) {}
  return "&mode=city&region=" + encodeURIComponent(cityQ || "")
    + (dest ? "&destId=" + encodeURIComponent(dest) : "")
    + (lat != null && lng != null ? "&lat=" + encodeURIComponent(lat) + "&lng=" + encodeURIComponent(lng) : "");
}
// v8.14: BUMP THIS WITH EVERY RELEASE. It sat at v6.71 through all of v7.x
// and v8.x because check-version.mjs only asserts VERSION == BUILD_ID, not
// that either moved — and the owner used the footer label to judge whether
// production was stale. A version label that never changes is disinformation.
const BUILD_ID = "v8.65.2";
// v6.27 killswitch: set NEXT_PUBLIC_SCORE_BADGE="off" in Vercel to restore the
// pre-badge card layout. Inlined at build time.
const SCORE_BADGE_OFF = process.env.NEXT_PUBLIC_SCORE_BADGE === "off";
// ─── Affiliate config ────────────────────────────────────────────────────────
// All affiliate ids/params live in lib/affiliates.js (Viator PID via env,
// Ticketmaster param as a const there). Nothing is secret; ids appear in
// public URLs. Fill them in after approval and links go live automatically.
// Pass a ticket/event URL through here so it gains affiliate tracking the moment a
// Ticketmaster param is set. The param itself lives in lib/affiliates.js
// (v5.54) so the server-rendered /events/[city]/[slug] page appends the
// identical value. Fails soft: returns the plain URL when not configured.
// v5.77: validate first. A malformed/empty ticket URL now yields null (the
// caller must HIDE the control) instead of rendering href="null" — the source
// of the "Safari can't open the page" bug. Only a real URL gets the affiliate
// param and reaches the DOM.
function ticketUrl(url, opts = {}) {
  const s = safeUrl(url);
  if (!s) return null;
  if (Aff.isTicketmasterFamily(s)) return Aff.ticketmasterGoUrl(s, { surface: opts.surface || "event_card", contentId: opts.contentId, offerId: opts.offerId });
  return s;
}
// A rendered go href is a partner click. Organizer URLs are not. Kept here so
// the homepage does not import a second ticket module.
function railClickContext(href, surface, offerId) {
  if (typeof href !== "string" || !/^\/api\/(?:commerce|ticketmaster|viator|hotels)\/go\?/.test(href)) return null;
  let provider = "commerce";
  try {
    const u = new URL(href, "https://gowayfind.com");
    if (u.pathname === "/api/ticketmaster/go") provider = "ticketmaster";
    else if (u.pathname === "/api/viator/go") provider = "viator";
    else if (u.pathname === "/api/hotels/go") provider = "stay22";
    else provider = u.searchParams.get("provider") || provider;
  } catch { return null; }
  const rail = Aff.viatorPlacementCode(surface);
  return { surface, ...(rail ? { rail } : {}), provider, offer_id: offerId, content_id: offerId };
}
const LOGO_PIN = { left: "58%", top: -4, size: 11 }; // nudge left/top/size from a screenshot if the dot sits off
function iconForPlace(p) {
  const h = ((((p && p.name) || "") + " " + (((p && p.types) || []).join(" "))).toLowerCase());
  const T = [["burger|white castle|shake shack|five guys|mcdonald|wendy|hamburger", "\uD83C\uDF54"], ["pizza", "\uD83C\uDF55"], ["taco|mexican|burrito", "\uD83C\uDF2E"], ["sushi|japanese|ramen", "\uD83C\uDF63"], ["chinese|noodle|wok", "\uD83E\uDD61"], ["italian|pasta", "\uD83C\uDF5D"], ["coffee|cafe|espresso", "\u2615"], ["bakery|donut|doughnut|pastry", "\uD83E\uDD50"], ["ice cream|gelato", "\uD83C\uDF66"], ["bbq|barbecue|smokehouse", "\uD83C\uDF56"], ["seafood|crab|lobster|oyster", "\uD83E\uDD9E"], ["steak|churrasc|brazilian", "\uD83E\uDD69"], ["breakfast|brunch|pancake|waffle", "\uD83E\uDD5E"], ["night_club|cocktail|lounge|pub|brewery|\\bbar\\b", "\uD83C\uDF78"], ["wine", "\uD83C\uDF77"], ["hotel|resort|lodging|\\binn\\b", "\uD83C\uDFE8"], ["beach", "\uD83C\uDFD6\uFE0F"], ["park|garden|trail", "\uD83C\uDF33"], ["museum|gallery", "\uD83C\uDFDB\uFE0F"], ["theater|theatre|cinema", "\uD83C\uDFAD"], ["mall|boutique|market|shopping|store", "\uD83D\uDECD\uFE0F"], ["aquarium", "\uD83D\uDC20"], ["zoo|wildlife", "\uD83E\uDD81"], ["golf", "\u26F3"]];
  for (const [rx, ic] of T) { try { if (new RegExp(rx).test(h)) return ic; } catch (e) {} }
  try { const c = Ranking.coarseCat(p); if (c === "Food") return "\uD83C\uDF7D\uFE0F"; if (c === "Nightlife") return "\uD83C\uDF78"; } catch (e) {}
  return "\uD83D\uDCCD";
}

// FINAL MENU (founder call, Jul 3). This component is the single source of
// truth for the category menu on home, map, and itinerary; any change here is
// site-wide by construction. Do not fork per-screen variants.
// The scroll fade only exists when the row genuinely overflows — a permanent
// gradient promises movement that may not be there, which is its own small lie.
function MapFpFade() {
  const [over, setOver] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current && ref.current.previousSibling;
    if (!el) return;
    const check = () => setOver(el.scrollWidth > el.clientWidth + 2);
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    if (ro) ro.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => { if (ro) ro.disconnect(); el.removeEventListener("scroll", check); };
  }, []);
  return <span ref={ref} className="wf-mapfp-fade" aria-hidden="true" style={{ display: over ? "block" : "none" }} />;
}

// Left/right arrows move between pills, per the tablist pattern. Attached as a
// ref callback so it works on both rows without either owning the listener.
function mapfpArrowKeys(node) {
  if (!node || node.__wfKeys) return;
  node.__wfKeys = true;
  node.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const tabs = [...node.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    // preventScroll (2026-08-12): this is the arrow-key handler for the MAP's
    // pill tablist — a horizontally scrolling row. Focusing the next pill
    // without it lets the engine scroll the viewport sideways to reveal it,
    // which is the mechanism behind the shifted-layout bug. The row still
    // scrolls the pill into view itself; what is suppressed is the browser
    // moving the PAGE to do it.
    if (next) next.focus({ preventScroll: true });
  });
}

// v7.17 (owner, 2026-08-12, relaying repeated user feedback): "users are saying
// they do not know [the six-icon row] is an actual menu — make anyone and
// everyone know those are a menu and that they can engage with the buttons and
// it will take them somewhere."
//
// WHAT IS *NOT* CHANGING, AND WHY. The obvious fix — give the tiles a fill, a
// border and a radius so they read as buttons — has already been tried and
// rejected on this exact row: v6.60 shipped it on the owner's "the menu needs
// to look more like buttons", and v6.62 reverted it on the owner's live
// screenshot ("remove the button feel because it does not look good"). Two
// guards also pin the current render (check-design requires the literal
// `on ? C.accent : "#FFFFFF"` idle lettering; check-ux bans the retired
// borderRadius:22 chip strip). So the tiles themselves are byte-identical.
//
// WHAT DOES THE WORK INSTEAD, in the order a first-time visitor meets it:
//   1. A LABEL. The row shipped with nothing above it naming it. "BROWSE" plus
//      "Tap a category to see it near you ›" says what it is and what happens
//      — the two things the feedback says are missing — in one 18px line.
//   2. A ONE-TIME COACH. Copy alone does not beat a row that looks inert, so
//      until the FIRST category tap on this device a soft orange sweep runs
//      across the row three times and the hint glows. It is not a tooltip and
//      it blocks nothing; it dies permanently on first tap (localStorage) and
//      honours prefers-reduced-motion (see .wf-catrow.is-coach in css.js).
//   3. A GROUP LABEL for assistive tech (role="group" + aria-label). Deliberately
//      NOT role="tablist": that contract requires role="tab" on every child and
//      would silently restyle three other screens' semantics — the compact map
//      branch below already owns the real tablist.
const CAT_COACH_KEY = "wf_cat_menu_tapped";

// v7.20 (owner, 2026-08-12, pointing at the Shortcuts row): "can we make it the
// same style as this as far as height and color."
//
// ONE RESTING CHIP STYLE, SHARED BY CONSTRUCTION. Both rows used to carry their
// own copy of these six values, which is exactly how two rows that are supposed
// to look identical drift apart one tweak at a time — this file has already done
// that twice (v6.62 "borrow its colour", v6.65 "matching the style means
// matching it, not quoting it"). Now there is nothing to keep in sync.
//
// The ACTIVE treatment is deliberately NOT in here: the Shortcuts chips have no
// selected state, so the orange inversion is the category row's own business.
const CHIP = {
  h: 40,
  radius: 11,
  bg: "#121A23",
  border: "1px solid rgba(203,213,225,.14)",
  text: "#C9D4DF",
  size: 13.5,
  weight: 700,
};

// v8.3 (owner, 2026-08-16): "when i click on the food tab the menu should
// change the page and we should go to the food menu not stay in the same place
// the amazon rail is on for the main page."
//
// THE AMAZON RAIL BELONGS TO THE HOMEPAGE; a category is a different place. So
// a tab that has a page NAVIGATES to it, as a real crawlable <a href>.
//
// FOUR OF SIX HAVE A PAGE. hotels and shopping have no route anywhere in the
// tree — no app/hotels/**, no app/shopping/**, no rewrite — so they keep the
// in-place filter they have always had rather than being pointed at a page that
// does not exist or, worse, at a bare segmented route (an indexable soft-404
// canonicalised to "/", which is exactly what check-rail-routes.mjs forbids).
// They are styled as filters, not links, so two behaviours read as deliberate.
// Tracked for real pages in the follow-up issue; hotels is booking affiliate
// traffic and wants one.
//
// `family` links to a real page that is robots:noindex by its own choice — a
// legitimate destination for a reader, just not an SEO one. Said out loud here
// so nobody later "fixes" it by pointing it somewhere indexable but wrong.
const CATEGORY_ROUTE = {
  food: "/restaurants",
  nightlife: "/nightlife",
  attractions: "/things-to-do",
  family: "/family",
  // hotels, shopping: intentionally absent — see above.
};

const WF_DESTINATIONS = [
  { id: "saved", icon: "saved", label: "Favorites", href: "/favorites" },
  { id: "events", icon: "events", label: "Events", href: "/events" },
  { id: "itinerary", icon: "itinerary", label: "Itinerary", href: "/itinerary" },
  { id: "coupons", icon: "coupons", label: "Coupons", href: "/coupons" },
  { id: "map", icon: "map", label: "Map", href: "/map" },
];

const WF_HEADER_DESTINATIONS = [
  ...WF_DESTINATIONS.slice(0, 2),
  { id: "group-vote", icon: "family", label: "Group Vote", href: "/group-plans", standalone: true },
  ...WF_DESTINATIONS.slice(2),
];

function CategoryMenu({ heading, activeCat, sub, onCat, onSub, trailing, tight, showSubs = true, subsExpanded = true, compact, panelCollapsed = false, onExpandPanel, allActive = false, onAll, nav, navRegion, navCitySlug, navOpenCat, onNavOpen, onNavSub }) {
  const subs = showSubs && activeCat ? (SUBFILTERS[activeCat] || []) : [];
  // Hooks run BEFORE the compact early-return below — a conditional hook here
  // would break the map screen the moment a sub-filter opened.
  const navTabsRef = useRef(null);
  useEdgeFade(navTabsRef);
  const catRowRef = useRef(null);
  useEdgeFade(catRowRef);
  const [coach, setCoach] = useState(false);
  useEffect(() => {
    let seen = true;
    try { seen = !!localStorage.getItem(CAT_COACH_KEY); } catch (e) {}
    if (!seen) setCoach(true);
  }, []);
  const tapCat = (id, label) => {
    setCoach(false);
    try { localStorage.setItem(CAT_COACH_KEY, "1"); } catch (e) {}
    onCat(id, label);
  };
  // COMPACT — the MAP variant only (work order 2026-08-06, ticket 2).
  //
  // A SEPARATE BRANCH, NOT A CHANGE TO THE SHARED ONE. CategoryMenu has four
  // call sites: the home feed, home's browse-in-place row, Itinerary and the
  // map. Restyling the component itself would silently reshape three screens the
  // work order never mentions, and two guards are pinned to the existing render
  // (check-design requires the literal "#FFFFFF" idle lettering, an owner call
  // from 2026-07-21; check-ux bans the old borderRadius:22 chip strip). The
  // shared path below is untouched, so both still hold.
  //
  // WHY INLINE PILLS. Stacked icon-over-label forces a tall row and squeezes
  // long names — "Activities" and "Shopping" had nowhere to go at 390px. Side by
  // side they fit on one line, which is what takes the panel under 150px.
  if (compact) {
    const open = !!(activeCat && subs.length > 1);
    const activeTile = Cats.CATEGORY_TILES.find((m) => m.id === activeCat);
    const activeSubObj = subs.find((sf) => sf.id === sub);
    const expandPanel = () => { try { onExpandPanel && onExpandPanel(); } catch (e) {} };
    return (
      <div className={`wf-mapfp${subsExpanded === false ? " is-subs-collapsed" : ""}`}>
        <style dangerouslySetInnerHTML={styleHtml(`
          .wf-mapfp{background:rgba(10,14,20,.82);-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%);border:1px solid rgba(255,255,255,.12);border-radius:15px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.28)}
          .wf-mapfp-row{position:relative;display:flex;align-items:center}
          .wf-mapfp-scroll{display:flex;gap:6px;overflow-x:auto;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:5px 8px;flex:1;min-width:0}
          .wf-mapfp-scroll::-webkit-scrollbar{display:none}
          /* Scroll affordance. pointer-events:none so it can never eat a tap on
             the pill underneath, and it is only rendered when the row actually
             overflows — a permanent fade would imply movement that is not there. */
          .wf-mapfp-fade{position:absolute;top:0;right:0;bottom:0;width:36px;pointer-events:none;background:linear-gradient(to right,rgba(10,14,20,0),rgba(10,14,20,.88))}
          /* 32px visual pill, 44px touch target — the extra comes from padding on
             a transparent wrapper, never from height, or the row grows again. */
          .wf-mapfp-tap{flex:none;scroll-snap-align:start;background:none;border:0;padding:6px 0;cursor:pointer;display:block}
          .wf-mapfp-pill{display:flex;align-items:center;gap:5px;height:32px;padding:0 11px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09);white-space:nowrap}
          .wf-mapfp-pill span{font-size:12.5px;font-weight:600;color:#FFFFFF;line-height:1}
          .wf-mapfp-tap[aria-selected="true"] .wf-mapfp-pill{background:${C.accent};border-color:${C.accent};box-shadow:0 0 0 3px rgba(249,115,22,.16),0 3px 10px rgba(249,115,22,.28)}
          .wf-mapfp-tap[aria-selected="true"] .wf-mapfp-pill span{color:#0B0F14;font-weight:800}
          .wf-mapfp-tap:focus-visible .wf-mapfp-pill{outline:2px solid ${C.accent};outline-offset:2px}
          /* 26px sub pill + 9px top/bottom = 44px touch target. Measured 40px at 390px
             with the shared 6px padding, which is under the floor. */
          .wf-mapfp-subs .wf-mapfp-tap{padding:9px 0}
          .wf-mapfp-divider{height:1px;background:rgba(255,255,255,.08);margin:0 9px}
          /* Height/opacity transition so the row slides rather than snaps. */
          .wf-mapfp-subs{overflow:hidden;max-height:0;opacity:0;transition:max-height .18s ease-out,opacity .18s ease-out}
          .wf-mapfp-subs.is-open{max-height:54px;opacity:1}
          .wf-mapfp.is-subs-collapsed .wf-mapfp-divider{display:none}
          .wf-mapfp.is-subs-collapsed .wf-mapfp-subs.is-open{max-height:0;opacity:0;pointer-events:none}
          .wf-mapfp-sub{display:flex;align-items:center;height:26px;padding:0 10px;border-radius:13px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font-size:12px;font-weight:600;color:#FFFFFF;white-space:nowrap;line-height:1}
          /* Subfilters are SECONDARY: a tint, never a solid fill, so they cannot
             compete with the active category pill directly above them. */
          .wf-mapfp-tap[aria-selected="true"] .wf-mapfp-sub{background:rgba(249,115,22,.16);border-color:rgba(249,115,22,.42);color:${C.accent};font-weight:800}
          @media (prefers-reduced-motion: reduce){ .wf-mapfp-subs{transition:none} }
        `)} />
        {panelCollapsed ? (
          <div className="wf-mapfp-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px" }}>
            <button type="button" onClick={expandPanel} style={{ background: "none", border: 0, padding: "4px 2px", color: "#FFFFFF", fontSize: 12.5, fontWeight: 800, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: C.accent, color: "#0B0F14", padding: "3px 10px", borderRadius: 12, fontSize: 12, fontWeight: 800 }}>
                {allActive ? "All" : (activeTile ? activeTile.label : "All")}
              </span>
              {!allActive && activeSubObj && activeSubObj.id !== "all" ? <span style={{ color: C.accent, fontSize: 11.5, fontWeight: 700 }}>· {activeSubObj.label}</span> : null}
            </button>
            <button type="button" className="wf-mapfp-tap" onClick={expandPanel} aria-expanded="false">
              <span className="wf-mapfp-pill"><span>{"Filters \u25BE"}</span></span>
            </button>
          </div>
        ) : (
        <>
        <div className="wf-mapfp-row">
          <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
            <div className="wf-mapfp-scroll" role="tablist" aria-label="Map categories" ref={mapfpArrowKeys}>
              {typeof onAll === "function" ? (
                <button key="__all" type="button" role="tab" data-wf-all-places aria-selected={allActive ? "true" : "false"} aria-pressed={allActive ? "true" : "false"} className="wf-mapfp-tap" onClick={onAll}>
                  <span className="wf-mapfp-pill">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={allActive ? "#0B0F14" : "#FFFFFF"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
                    <span>All</span>
                  </span>
                </button>
              ) : null}
              {Cats.CATEGORY_TILES.map((m) => { const on = !allActive && activeCat === m.id; return (
                <button key={m.id} role="tab" aria-selected={on ? "true" : "false"} className="wf-mapfp-tap"
                  onClick={() => tapCat(m.id, m.label)}>
                  <span className="wf-mapfp-pill">
                    <NavIcon name={m.id} color={on ? "#0B0F14" : "#FFFFFF"} size={15} strokeWidth={1.6} />
                    <span>{m.label}</span>
                  </span>
                </button>
              ); })}
            </div>
            <MapFpFade />
          </div>
          {trailing || null}
        </div>
        {/* MOUNTED ONLY WHEN A CATEGORY IS SELECTED. On landing the panel is one
            pill row — that is the ~100px the work order asks for. */}
        {open ? (
          <>
            <div className="wf-mapfp-divider" />
            <div className={"wf-mapfp-subs is-open"}>
              <div className="wf-mapfp-row">
                <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
                  <div className="wf-mapfp-scroll" role="tablist" aria-label="Sub-filters" ref={mapfpArrowKeys}>
                    {subs.map((sf) => { const son = sub === sf.id; return (
                      <button key={sf.id} role="tab" aria-selected={son ? "true" : "false"} className="wf-mapfp-tap"
                        onClick={() => onSub(sf.id)}>
                        <span className="wf-mapfp-sub">{sf.label}</span>
                      </button>
                    ); })}
                  </div>
                  <MapFpFade />
                </div>
              </div>
            </div>
          </>
        ) : null}
        </>
        )}
      </div>
    );
  }
  if (nav) {
    // v8.4 — OPTION (b), the sub-menu (owner, asked four times).
    //
    // Tapping a tab no longer jumps straight to a landing page. It opens that
    // category's sub-chips IN PLACE, and the reader chooses from there. The
    // intermediate step is the whole point of the ask.
    //
    // COPIED FROM /map, which never lost this row. There, subs FILTER the
    // visible pins rather than navigating, and that is the honest behaviour
    // here too: the landing routes (/restaurants/[city] etc.) accept no sub
    // parameter — verified, they read no searchParams — so a chip that
    // "navigated" to one would silently drop the filter the reader just chose.
    // That is the mismatched control AGENTS.md §12 bans. The chips apply the
    // same browseCat+sub the feed has always understood.
    //
    // THE TAB STAYS A REAL <a href>. Only a plain left click is intercepted —
    // the same pattern the rail tiles use (check-home-answer-first pins
    // href={href} + preventDefault on DaypartRail). So a crawler still follows
    // it, cmd/middle-click still opens the page in a tab, and the tray is what
    // a normal tap gets. Nothing that navigates is a div with a handler.
    const navSubs = navOpenCat ? (SUBFILTERS[navOpenCat] || []) : [];
    return (
      <>
      <div className="wf-navtabs" ref={navTabsRef} role="group" aria-label="Browse categories">
        {Cats.CATEGORY_TILES.map((m) => {
          const on = activeCat === m.id || navOpenCat === m.id;
          // railHref resolves the missing city segment through the SAME map the
          // rail tiles use, so a tab can never emit a bare /restaurants and can
          // never emit a slug outside LANDING_CITIES. cityFor() is never null,
          // so there is no "no city" branch to get wrong.
          const href = CATEGORY_ROUTE[m.id] && navCitySlug
            ? railHref({ href: CATEGORY_ROUTE[m.id] }, navRegion, navCitySlug)
            : null;
          const glyph = <NavIcon name={m.id} color={on ? "#FFFFFF" : "#8A96AE"} size={17} strokeWidth={1.7} />;
          if (href) {
            return (
              <a key={m.id} className={on ? "wf-navtab is-on" : "wf-navtab"} href={href}
                 aria-expanded={navOpenCat === m.id} aria-controls="wf-navsubs"
                 onClick={(e) => {
                   // Modified clicks and non-left buttons fall through to the
                   // href untouched — that is what keeps cmd/middle-click and
                   // "open in new tab" working.
                   if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                   e.preventDefault();
                   try { onNavOpen && onNavOpen(navOpenCat === m.id ? null : m.id, m.label); } catch (er) {}
                 }}>
                {glyph}<span>{m.label}</span>
              </a>
            );
          }
          // A FILTER, AND IT SAYS SO. Same row, same weight, but a pressed-state
          // control rather than a link: no pointer cursor, aria-pressed instead
          // of aria-current, and .is-filter carries the dotted underline. Two
          // tabs behaving differently has to read as deliberate, not broken.
          return (
            <button key={m.id} type="button" className={on ? "wf-navtab is-filter is-on" : "wf-navtab is-filter"}
                    aria-pressed={on} aria-expanded={navOpenCat === m.id} aria-controls="wf-navsubs"
                    title={m.label + " — filters this page"}
                    onClick={() => { try { onNavOpen && onNavOpen(navOpenCat === m.id ? null : m.id, m.label); } catch (er) {} }}>
              {glyph}<span>{m.label}</span>
            </button>
          );
        })}
      </div>
      {/* The tray. Same shape as /map's .wf-mapfp-subs: a max-height/opacity
          transition rather than a mount, so it slides instead of popping, and
          it carries the reduced-motion escape hatch. */}
      <div id="wf-navsubs" className={navSubs.length > 1 ? "wf-navsubs is-open" : "wf-navsubs"}>
        <div className="wf-navsubs-row" role="group" aria-label={(navOpenCat || "") + " filters"}>
          {navSubs.map((sf, si) => {
            const son = sub === sf.id && activeCat === navOpenCat;
            return (
              <button key={sf.id} type="button" className={son ? "wf-navsub is-on" : "wf-navsub"}
                      aria-pressed={son} style={{ animationDelay: (si * 26) + "ms" }}
                      onClick={() => { try { onNavSub && onNavSub(navOpenCat, sf.id, sf.label); } catch (er) {} }}>
                {sf.label}
              </button>
            );
          })}
          {/* The full page is still one tap away, and it is a real link — the
              tray filters, this navigates, and the two are visibly different. */}
          {navOpenCat && CATEGORY_ROUTE[navOpenCat] && railHref({ href: CATEGORY_ROUTE[navOpenCat] }, navRegion, navCitySlug) ? (
            <a className="wf-navsub wf-navsub-all" href={railHref({ href: CATEGORY_ROUTE[navOpenCat] }, navRegion, navCitySlug)}>
              {"See every " + ((Cats.CATEGORY_TILES.find((t) => t.id === navOpenCat) || {}).label || "").toLowerCase() + " \u2192"}
            </a>
          ) : null}
        </div>
      </div>
      </>
    );
  }
  return (
    <div style={{ marginBottom: tight ? 7 : 10, background: "transparent", border: "none", borderRadius: 0, padding: heading ? "10px 2px 10px" : (tight ? "2px 2px 2px" : "4px 2px 8px") }}>
      {heading && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "2px 4px 10px" }}>
          <GlowPin size={22} />
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.4px", lineHeight: 1.1, color: C.text }}>{heading}</div>
        </div>
      )}
      {/* v7.17 — the row's NAME and its promise. Rendered only when the caller
          did not already supply a heading, so the explore/itinerary variants
          never get two titles stacked. Two jobs, deliberately split: the
          eyebrow says WHAT this is, the hint says WHAT HAPPENS when you touch
          it. `coach` only recolours the hint — the animation lives in css.js so
          prefers-reduced-motion can switch it off. */}
      {!heading && (
        <div className="wf-catlead" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, padding: "0 4px 7px" }}>
          <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "1.15px", color: "#FB923C" }}>BROWSE</span>
          <span className={coach ? "wf-catlead-hint is-coach" : "wf-catlead-hint"} style={{ fontSize: 11.5, fontWeight: 700, color: coach ? "#FB923C" : "#8C97A8", whiteSpace: "nowrap" }}>Tap a category to see it near you ›</span>
        </div>
      )}
      <div className={coach ? "wf-catwrap is-coach" : "wf-catwrap"} style={{ position: "relative" }}>
      {/* wf-catrow / wf-cattile (2026-08-07) exist ONLY so the wide-desktop
          tier in css.js can reach this row. There is no mobile rule for either
          class — at phone width the inline styles below are the whole story and
          are byte-identical to what shipped before. On a 1060px column six
          `flex:1` tiles become 170px wide with a 31px glyph adrift in the
          middle of each, which is what made the row read as decoration rather
          than as a control; the desktop rule caps the row and adds the hover
          affordance a pointer expects. Deliberately NOT a bordered chip —
          check-ux.mjs bans that shape for category strips and it is banned for
          good reason. */}
      {/* v6.60 tried a subtle resting-state fill + rounded corners here (owner
          ask: "the menu needs to look more like buttons"), reverted in v6.62
          (owner, live screenshot: "remove the button feel because it does
          not look good"). Back to the original transparent/flat tiles — the
          v6.90 halo + underline below remain the only idle/active affordance. */}
      {/* v7.18 (owner, 2026-08-12, THIRD time on this row): "the menu still does
          not look like it can be clicked, it looks static… people don't know
          those are buttons, I need it fixed."

          v7.17 shipped the two WEAKEST affordance signals — a label and a
          one-time sweep. Text gets skipped and motion is gone after a second.
          A control reads as pressable when it has a bounded SURFACE, depth, or
          a familiar convention; six white line-icons on flat black had none of
          the three, which is the visual grammar of a legend, not a control.

          The owner was shown four options built at real phone width against the
          real background (pills / raised tiles / a pulsing glow behind the row /
          this) and chose the SEGMENTED BAR: one grouped, raised control with
          hairline dividers — the iOS segmented-control convention, which is the
          "familiar convention" leg of the affordance test and the one thing the
          previous three attempts never supplied.

          This does NOT reopen v6.62 ("remove the button feel because it does not
          look good"). v6.60's rejected shape was SIX separate button-looking
          tiles; here the surface belongs to the ROW and the tiles stay flat
          inside it, so nothing reads as six pills switched on at once. The idle
          lettering is still the literal "#FFFFFF" check-design pins, and this is
          not the bordered borderRadius:22 chip strip check-ux bans.

          The pulsing-glow idea was built and shown too. It draws the eye to a
          REGION, not to six buttons, permanent motion on the first screen reads
          as an alert, and reduced-motion users would see nothing — so the glow
          stays where it earns its keep: on the tile you actually press. */}
      <div className="wf-catrow" ref={catRowRef} role="group" aria-label="Browse categories" style={{ display: "flex", gap: 7, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x proximity", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", padding: "2px 0 6px" }}>
        {/* v6.90 — owner review of the category row asked for "anything you can
            do" to make it feel less flat. Two additive, guard-safe touches:
            (a) a soft circular halo behind the active icon (background only,
            radius 50%, no border — deliberately NOT the retired chip-bubble
            shape check-ux.mjs bans, which was a bordered borderRadius:22
            rounded-rect around the whole tile) and (b) a thin active-tile
            underline, the same idiom already used one row down for the
            sub-filter chips (line ~261), so the selected state reads
            consistently top-to-bottom. Idle icon/label color stays the
            literal "#FFFFFF" check-design.mjs asserts (owner call
            2026-07-21) — untouched. */}
        {Cats.CATEGORY_TILES.map((m) => { const on = activeCat === m.id; return (
          <button key={m.id} className={on ? "wf-cattile is-on" : "wf-cattile"} onClick={() => tapCat(m.id, m.label)} aria-current={on ? "page" : undefined} style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "center", gap: 7, height: CHIP.h, padding: "0 14px", borderRadius: CHIP.radius, background: on ? C.accent : CHIP.bg, border: on ? `1px solid ${C.accent}` : CHIP.border, boxShadow: on ? "0 0 0 4px rgba(249,115,22,.15), 0 7px 18px rgba(249,115,22,.30)" : "none", cursor: "pointer", whiteSpace: "nowrap", scrollSnapAlign: "start", WebkitTapHighlightColor: "transparent", transition: `background ${MOTION.base} ${MOTION.ease}, border-color ${MOTION.base} ${MOTION.ease}, box-shadow ${MOTION.base} ${MOTION.ease}, transform .12s ${MOTION.ease}` }}>
            <NavIcon name={m.id} color={on ? "#0B0F14" : CHIP.text} size={17} strokeWidth={1.7} />
            <span style={{ fontSize: CHIP.size, fontWeight: on ? 850 : CHIP.weight, color: on ? "#0B0F14" : CHIP.text, lineHeight: 1, letterSpacing: "0.05px" }}>{m.label}</span>
            {/* v7.18 — the v6.90 underline is GONE, not lost. Inside a segment
                that is already tinted and ringed, a third active marker under
                the label was one signal too many; the halo + the segment fill
                carry the state now. */}
          </button>
        ); })}
        {trailing || null}
      </div>
      </div>
      {/* v7.20 (owner, same message): "i want an animation for the submenu to
          drop down from it." It used to only grow its max-height, which reads as
          the page reflowing rather than as a menu opening. Now the tray SLIDES
          down from under the pill row and fades in, and the sub-chips stagger in
          behind it (26ms apart) so the eye is led across instead of the whole row
          popping. Motion lives in css.js (.wf-subwrap / .wf-subchip) because a
          keyframe and a prefers-reduced-motion escape hatch cannot be expressed
          as a style object — and this one MUST have that hatch: it is the first
          thing that moves after a deliberate tap. */}
      <div className={(activeCat && subs.length > 1) ? "wf-subwrap is-open" : "wf-subwrap"}>
        <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 12, paddingTop: 12, display: "flex", gap: 6, flexWrap: "nowrap", overflowX: "auto", overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", paddingBottom: 2 }}>
          {subs.map((sf, si) => { const son = sub === sf.id; return (
            <button key={sf.id} className="wf-subchip" onClick={() => { onSub(sf.id); }} style={{ animationDelay: (si * 26) + "ms", flexShrink: 0, padding: "8px 11px 10px", border: "none", background: "transparent", color: son ? C.accent : "#A9B4C7", fontSize: 12.5, fontWeight: son ? 800 : 600, letterSpacing: "0.1px", cursor: "pointer", whiteSpace: "nowrap", position: "relative" }}>
              {sf.label}
              {son ? <span style={{ position: "absolute", left: 11, right: 11, bottom: 4, height: 2.5, borderRadius: 2, background: C.accent }} /> : null}
            </button>
          ); })}
        </div>
      </div>
    </div>
  );
}
// Curator Boost: the owner-pick chip label in ONE place — final copy is a one-line rename.
function FeaturedTag({ p }) {
  // Takes the PLACE — Detail.js passes p={detail}; featuredBoost geo-gates on
  // its coords. (It was reverted to a {name} prop while Detail kept passing p —
  // the tag silently never rendered.)
  if (!(featuredBoost(p) > 0)) return null;
  return <span style={{ display: "inline-flex", alignItems: "center", fontSize: 10, fontWeight: 800, letterSpacing: "0.5px", textTransform: "uppercase", color: "#E8B84B", background: "rgba(232,184,75,.12)", border: "1px solid rgba(232,184,75,.45)", borderRadius: 999, padding: "3px 9px" }}>🏅 Featured</span>;
}
// v6.61 (owner build order #7): coverage. Wayfind is live around three FL
// metros; more than 75 mi from all of them we NEVER show another city's data —
// we say so honestly and capture interest so coverage grows where users are.
const WF_COVERAGE_METROS = [{ lat: 27.4, lng: -82.55 }, { lat: 27.85, lng: -82.6 }, { lat: 28.54, lng: -81.38 }];
function milesBetween(a, b) {
  const R = 3958.8, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function outOfCoverage(center) {
  if (!center || !isFinite(center.lat)) return false; // unknown location -> let the normal feed try
  return WF_COVERAGE_METROS.every((m) => milesBetween(center, m) > 75);
}
function CoverageWaitlist({ center, locName, C, supabase }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | saving | done | err
  const city = (locName ? locName.split(",")[0] : "your area") || "your area";
  const submit = async (e) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { setState("err"); return; }
    setState("saving");
    try {
      if (supabase) { const { error } = await supabase.from("wf_waitlist").insert({ email: v, city, lat: center ? center.lat : null, lng: center ? center.lng : null }); if (error) throw error; }
      setState("done");
    } catch (er) { setState("err"); }
  };
  return (
    <div style={{ textAlign: "center", padding: "40px 22px 60px", maxWidth: 460, margin: "0 auto" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>🧭</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: C.text, marginBottom: 8 }}>Wayfind isn&apos;t live in {city} yet</div>
      <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.55, margin: "0 0 18px" }}>We&apos;re built for the Gulf Coast and Orlando right now, and expanding. We won&apos;t show you another city&apos;s picks pretending they&apos;re yours — that&apos;s not how Wayfind works. Leave your email and we&apos;ll tell you the day {city} goes live.</p>
      {state === "done" ? (
        <div style={{ fontSize: 14.5, fontWeight: 700, color: C.green }}>You&apos;re on the list. We&apos;ll be in touch when {city} is live. ✓</div>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", gap: 8, maxWidth: 380, margin: "0 auto" }}>
          <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); if (state === "err") setState("idle"); }} placeholder="you@email.com" aria-label="Email" style={{ flex: 1, minHeight: 44, borderRadius: 11, border: `1px solid ${state === "err" ? "#B33A2B" : C.border}`, background: C.card, color: C.text, fontSize: 15, padding: "0 14px" }} />
          <button type="submit" disabled={state === "saving"} style={{ minHeight: 44, padding: "0 18px", borderRadius: 11, border: "none", background: C.accent, color: "#0D1117", fontSize: 14, fontWeight: 800, cursor: "pointer", opacity: state === "saving" ? 0.6 : 1 }}>{state === "saving" ? "…" : "Notify me"}</button>
        </form>
      )}
      {state === "err" ? <div style={{ fontSize: 12.5, color: "#E06A5A", marginTop: 8 }}>Enter a valid email and we&apos;ll add you.</div> : null}
    </div>
  );
}


function listShareUrl(key, title, n, loc, hk) {
  const q = ["t=" + encodeURIComponent(String(title || "").slice(0, 60))];
  if (hk) q.push("hk=" + encodeURIComponent(hk));
  if (n) q.push("n=" + n);
  if (loc) q.push("loc=" + encodeURIComponent(String(loc).split(",")[0].slice(0, 30)));
  return originUrl("/l/" + encodeURIComponent(key) + "?" + q.join("&"));
}
async function likesAuthHeaders(sb) {
  try {
    if (!sb || !sb.auth || typeof sb.auth.getSession !== "function") return {};
    const { data } = await sb.auth.getSession();
    const tok = data && data.session && data.session.access_token;
    return tok ? { Authorization: "Bearer " + tok } : {};
  } catch {
    return {};
  }
}
// Server-derived: /api/signals/likes sets sessionOwner when THIS signed-in
// session is the founder. Never an email or UUID on the client. Once true,
// toggleLike can stamp the god bump in the same click (card + open sheet)
// instead of waiting for the like write + fresh refetch.
let likesSessionOwner = false;
// Stable identity (module `supabase`), so useCuratorPicks does not re-run.
const curatorHeaders = () => likesAuthHeaders(supabase);
async function fetchMemberSignals(sb, list, opts) {
  try {
    const ids = (list || []).map((p) => p && p.id).filter(Boolean).slice(0, 50);
    if (!ids.length) return null;
    // v5.05: two community signals in one pass — member takes (comments) and
    // the like aggregate. Likes are counted server-side (/api/signals/likes,
    // service key) because RLS correctly hides other users' like rows from
    // the browser. The COUNT is never rendered anywhere; it only feeds the
    // ranking nudge in Ranking.memberDelta, per product direction.
    // The session JWT (if any) is sent so the server can match the founder
    // email as a second door. The client does not decide ownerPick.
    const fresh = opts && opts.fresh === true;
    const likesUrl = "/api/signals/likes?ids=" + encodeURIComponent(ids.join(",")) + (fresh ? "&fresh=1" : "");
    const likesHeaders = await likesAuthHeaders(sb);
    const [cRes, lRes] = await Promise.all([
      sb ? sb.from("comments").select("place_id,user_id,type").in("place_id", ids).then((r) => r.data, () => null) : Promise.resolve(null),
      fetch(likesUrl, { headers: likesHeaders }).then((r) => (r.ok ? r.json() : null), () => null),
    ]);
    const out = {};
    if (Array.isArray(cRes) && cRes.length) {
      const m = {};
      for (const r of cRes) {
        const k = r.place_id; if (!m[k]) m[k] = { seen: {}, warnSeen: {} };
        m[k].seen[r.user_id] = 1; if (r.type === "Warning") m[k].warnSeen[r.user_id] = 1;
      }
      for (const k in m) out[k] = { authors: Object.keys(m[k].seen).length, warnAuthors: Object.keys(m[k].warnSeen).length };
    }
    if (lRes && lRes.sessionOwner === true) likesSessionOwner = true;
    else if (lRes && lRes.sessionOwner === false) likesSessionOwner = false;
    noteSessionOwner(likesSessionOwner);
    const lc = lRes && lRes.counts ? lRes.counts : null;
    const lo = lRes && lRes.owner ? lRes.owner : null; // Curator Boost: which places the owner picked (display-only chip; the weight is already in the count)
    // This read is the newest answer for exactly these ids: the curator store
    // takes it (lib/curatorPicks.js noteOwnerReads), so withMemberSignal and the
    // curation effects read ONE verdict and can never flip-flop between two.
    if (lc) noteOwnerReads(ids, lo || {});
    if (lc) for (const k in lc) { if (!out[k]) out[k] = { authors: 0, warnAuthors: 0 }; out[k].likes = lc[k]; if (lo && lo[k]) out[k].ownerPick = true; }
    return Object.keys(out).length ? out : null;
  } catch (e) { return null; }
}
function withMemberSignal(list, sig) {
  if (!sig) return list;
  // B14: only nudge a REAL base score. Coercing a null base via (p.wfScore || 0)
  // turned member likes into a tiny positive (~0.6-1.2 on the 0-100 scale) -> a red
  // "0.1/10" badge that also defeated the wfScore==null "Score pending" self-heal.
  // A null base stays null (Score pending self-heals from rating or shows pending).
  // v8.90 — THE GOD BUMP LANDS HERE, and here ONLY. Size is banded from
  // the pre-bump shown score (≤8.0 → +1.5, 8.1–9.0 → +0.6, >9.0 → +0.2).
  // The spoken bump is that band only — do not also stack memberDelta's
  // like-weight nudge (~+0.12) on an owner pick.
  //
  // This function is the single choke point where the server's like
  // aggregate meets a place object — every ranked surface routes through
  // /api/signals/likes -> aggregateLikeSignals -> here, and the rail passes THIS
  // function down as `applyMemberSignal`. /p/{id} must run the same function
  // after fetchPlaceById so the sheet is not stuck on the raw score.
  //
  // `g.ownerPick` is SERVER-derived. The client never hardcodes an email or
  // UUID. Null base stays null (B14 / no fake bump).
  return (list || []).map((p) => {
    const g = p && sig[p.id];
    if (!g) return p;
    const d = Ranking.memberDelta(g);
    const base = p._wfScoreRaw != null ? p._wfScoreRaw : p.wfScore;
    const nudged = base != null ? +((base + d).toFixed(2)) : base;
    // The curator store's verdict beats this read's `ownerPick`: the likes
    // route caches per id-set for 60s, so a read issued after the owner's tap
    // can still say "not picked" (lib/curatorPicks.js).
    const cp = getCuratorPicks();
    const pick = cp.known(p.id) ? cp.has(p.id) : g.ownerPick === true;
    const forDisplay = pick ? base : nudged;
    // restampGoverned against the ORIGINAL row: the nudge moved wfScore before
    // stampOwnerPick saw it, so only this outer compare can see that move.
    return restampGoverned(p, stampOwnerPick({ ...p, wfScore: forDisplay, _members: { ...g, ownerPick: pick } }, pick));
  });
}
// The detail-open overlay copies the like-derived fields onto a row that may
// already carry a memoised sort key; restamp so the rank follows the chip.
function withSignalFields(row, next) {
  return restampGoverned(row, { ...row, wfScore: next.wfScore, _members: next._members, _wfScoreRaw: next._wfScoreRaw });
}
// Photo recovery can also return live hours. Those affect ranking, unlike the
// image itself. Compare values so an equivalent hours response is not a refresh.
function sameHealedHours(a, b) {
  return a.openNow === b.openNow && a.utcOffset === b.utcOffset
    && a.hoursAsOf === b.hoursAsOf && JSON.stringify(a.oh) === JSON.stringify(b.oh);
}
function mergeBrowseEnrichment(rows, source, patch) {
  let changed = false;
  const next = rows.map((row) => {
    if (!row || row.id !== source.id || row.lat !== source.lat || row.lng !== source.lng
      || !sameHealedHours(row, source) || sameHealedHours(row, patch)
      || (Number.isFinite(row.hoursAsOf) && Number.isFinite(patch.hoursAsOf) && patch.hoursAsOf < row.hoursAsOf)) return row;
    changed = true;
    // Merge only the recovery fields into the CURRENT row: a concurrent like,
    // score update or distance correction must survive the delayed response.
    const image = !row.photo || row.photo === source.photo || row.photo === patch.photo ? patch : row;
    const enriched = { ...row, photo: image.photo, photos: image.photos, photoAttr: image.photoAttr,
      oh: patch.oh, openNow: patch.openNow, utcOffset: patch.utcOffset, hoursAsOf: patch.hoursAsOf };
    // byTopRated uses this private fingerprint to refresh its cached score
    // when a later trend signal arrives. A spread alone drops the descriptor.
    const fingerprint = Object.getOwnPropertyDescriptor(row, "__gsInputs");
    if (fingerprint) Object.defineProperty(enriched, "__gsInputs", fingerprint);
    return enriched;
  });
  return changed ? next : rows;
}
// v4.95: the old mapsRouteUrl (Google-Maps directions to ALL places at once)
// is gone by product direction — a list's map icon opens Wayfind's own map.
// Per-place turn-by-turn stays on each place's explicit Directions button.

const DEFAULT_CENTER = { lat: 27.5689, lng: -82.4393, name: "Parrish, FL" };
// DEFAULT_CENTER is an unresolved seed, not a visitor location. center starts
// null until GPS, manual search, or /api/geo adopts a real point. Do not claim
// "near you" / "you" unless locName is a real city. Keep the literal here so
// test-events-prime can lockstep primer coords against home.js.
//
// /api/rails may start at first paint from this seed (or wf_center /
// __wfEvPrime) via firstPaintRailOrigin — that is a fetch origin, not a
// visitor city. locResolved / locName still own "your" city.

/** Already-inlined hints for the first /api/rails request. Not a city claim. */
function readInlineRailHints() {
  if (typeof window === "undefined") return { prime: null, stored: null };
  let prime = null;
  let stored = null;
  try {
    const p = window.__wfEvPrime;
    if (p && Number.isFinite(+p.lat) && Number.isFinite(+p.lng)) prime = { lat: +p.lat, lng: +p.lng };
  } catch (e) {}
  try {
    const raw = localStorage.getItem("wf_center");
    stored = raw ? JSON.parse(raw) : null;
  } catch (e) {}
  return { prime, stored };
}
const FEATURED_AREAS = [];

// Intent: Wayfind asks WHY you are going out, then reshapes every pick around it.
const INTENTS = [
  { id: "eat", icon: "🍽️", label: "Hungry", plans: [{ cat: "food", kw: "" }, { cat: "food", kw: "popular restaurants" }, { cat: "food", kw: "local favorite" }] },
  { id: "celebrate", icon: "🎉", label: "Celebrate", plans: [{ cat: "food", kw: "upscale restaurant" }, { cat: "nightlife", kw: "cocktail bar" }, { cat: "nightlife", kw: "rooftop bar" }] },
  { id: "date", icon: "❤️", label: "Date Night", plans: [{ cat: "food", kw: "romantic restaurant" }, { cat: "nightlife", kw: "cocktail bar" }, { cat: "food", kw: "waterfront" }, { cat: "food", kw: "dessert" }] },
  { id: "family", icon: "👨‍👩‍👧", label: "Family Time", plans: [{ cat: "attractions", kw: "family friendly" }, { cat: "food", kw: "family restaurant" }, { cat: "attractions", kw: "park" }] },
  { id: "kids", icon: "👶", label: "With Kids", plans: [{ cat: "attractions", kw: "things to do with kids" }, { cat: "attractions", kw: "playground park" }, { cat: "food", kw: "ice cream" }] },
  { id: "relax", icon: "🌅", label: "Relax", plans: [{ cat: "beach", kw: "" }, { cat: "attractions", kw: "park" }, { cat: "food", kw: "coffee" }] },
  { id: "night", icon: "🎵", label: "Night Out", plans: [{ cat: "nightlife", kw: "bar" }, { cat: "nightlife", kw: "night club" }, { cat: "nightlife", kw: "live music" }] },
  { id: "work", icon: "💻", label: "Work Friendly", plans: [{ cat: "food", kw: "coffee shop wifi" }, { cat: "food", kw: "cafe" }] },
  { id: "visit", icon: "✈️", label: "Visiting Town", plans: [{ cat: "attractions", kw: "top attractions" }, { cat: "attractions", kw: "things to do" }, { cat: "attractions", kw: "landmark" }] },
];

// One line of live context for the header, shaped by weather, time and the week.
function dynamicSubline(weather) {
  // v6.72: one hour source (venue-local ET). Was the device clock.
  const _n = nowContext({ weather });
  const h = _n.hour;
  const day = _n.dayOfWeek;
  const weekend = day === 5 || day === 6 || day === 0;
  if (weather && weather.wet) return "Rain around today, leaning toward great indoor spots";
  if (weather && weather.rain != null && weather.rain >= 50) return "Showers likely, here are solid indoor options";
  if (h >= 21) return "Open late and worth the trip tonight";
  if (h >= 17) return "Where to land for dinner and drinks tonight";
  if (weekend && h < 12) return "Weekend favorites to start your day";
  if (weekend) return "Weekend favorites near you";
  if (h < 11) return "A good way to start your morning";
  if (h < 15) return "Lunch and midday picks near you";
  return "Today's top picks near you";
}

// Lowercased description + review text per place id, filled in when we prefetch
// the top results. Lets the badge engine read evidence like "on the waterfront
// with live music" that is not in the structured attribute flags. Only the
// prefetched top results have an entry; everything else falls back to name plus
// Google attributes. Nothing here is invented.
const HINTS = {};
const OFFERS = {};

// Signal engine — captures like/dislike/open/save per place, drives personalised ranking.
// All data stays on-device (localStorage) until the user opts in by signing up.
function loadSignals() {
  try { return JSON.parse(localStorage.getItem("wf_signals") || "[]"); } catch { return []; }
}
function saveSignals(sigs) {
  try { setLocal("wf_signals", JSON.stringify(sigs.slice(0, 1000))); } catch {}
}
// Per-category and per-badge affinity weights. Half-life = 5 days.
function computeAffinities(sigs) {
  const catW = {}; const badgeW = {};
  const HL = 5 * 24 * 3600 * 1000;
  const now = Date.now();
  const W = { like: 1.5, save: 2.0, open: 0.2, dislike: -1.3 };
  for (const s of sigs) {
    const w = (W[s.action] || 0) * Math.pow(0.5, (now - s.ts) / HL);
    if (s.cat) catW[s.cat] = (catW[s.cat] || 0) + w;
    for (const b of (s.badges || [])) badgeW[b] = (badgeW[b] || 0) + w;
  }
  return { catW, badgeW };
}
// Blend Wayfind Score with personal affinity AND distance to re-rank the feed.
// Nearby places rank above equally-scored distant ones.
function applyAffinity(places, affinities) {
  const { catW, badgeW, tagW } = affinities;
  const maxC = Math.max(...Object.values(catW).map(Math.abs), 0.01);
  const maxB = Math.max(...Object.values(badgeW).map(Math.abs), 0.01);
  // 2026-08-07 root-cause fix: the durable TAG dims (google_types/tags — the
  // dimensions that distinguish a coffee shop from a pizzeria WITHIN a
  // category) were learned, displayed as "things learned", and never applied.
  // With a concentrated vector, the category fold alone normalizes to a
  // near-uniform boost across a same-category feed — the owner toggled
  // personalization and correctly observed that nothing moved. Tags are the
  // signal that actually reorders; fold them in, bounded to ±10 so no tag
  // pile-up can outshout the Score by more than the existing clamp.
  const maxT = Math.max(...Object.values(tagW || {}).map(Math.abs), 0.01);
  return places.map((p) => {
    const pc = (primaryCategory(p) || "").toLowerCase();
    let boost = ((catW[pc] || 0) / maxC) * 14;
    for (const b of experienceBadges(p, null, 6).map((x) => x.key)) {
      boost += ((badgeW[b] || 0) / maxB) * 9;
    }
    if (tagW) {
      // tasteNorm, NOT toLowerCase: vector keys were written through
      // lib/taste's norm() ("mexican_restaurant" → "mexican restaurant"), so
      // a reader with a different normalizer matches nothing — the same
      // dead-dimension bug this fold exists to fix, one layer down.
      const ptags = []
        .concat(Array.isArray(p.tags) ? p.tags : [])
        .concat(Array.isArray(p.google_types) ? p.google_types : [])
        .concat(Array.isArray(p.types) ? p.types : [])
        .map((t) => tasteNorm(t)).filter(Boolean);
      let tsum = 0;
      for (const t of new Set(ptags)) tsum += (tagW[t] || 0);
      boost += Math.max(-10, Math.min((tsum / maxT) * 10, 10));
    }
    boost = Math.max(-20, Math.min(boost, 30));
    // THE GOVERNING LAW (owner, 2026-08-07 — lib/wayfindScore.js): distance
    // costs a flat FAR_PENALTY past FAR_MILES, IN the displayed score, and the
    // ordering uses the same term. The v4.24 hidden per-mile model (1.3/mi
    // past 4, cap 30) is retired — it reordered against the number on the
    // chip, which is the exact defect the law exists to end.
    const _d = p.distMi || 0;
    const distPenalty = _d > FAR_MILES ? FAR_PENALTY : 0;
    return { ...p, _ps: placeScore({ quality: p.wfScore, unratedBase: UNRATED_MIDPACK, contextBoost: boost, distancePenalty: distPenalty, faveTier: faveTier(p), featured: featuredBoost(p), curated: !!curatedFor(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 }) };
  }).sort((a, b) => b._ps - a._ps);
}

// v4.54 PROTECTED (check-canon.mjs): the one true domain. Every share link
// is minted on the canonical domain no matter which host the app is running
// on, so stale *.vercel.app deployment URLs can never propagate through
// shares again.
const CANON_ORIGIN = "https://www.gowayfind.com";
// v6.72 — THE iMESSAGE "localhost" BUG, root cause.
//
// This used to ALLOWLIST the hosts it would canonicalise: *.vercel.app and
// gowayfind.com got CANON_ORIGIN, and everything else fell through to
// `window.location.origin + path`. "Everything else" includes localhost, so a
// share taken from a dev server produced http://localhost:3000/p/... and that
// link reached a real iMessage thread, where nobody could open it.
//
// The allowlist was backwards. A shared link must ALWAYS be canonical — there
// is no host on which handing out the current origin is correct, because the
// recipient is by definition not on it. Inverted to a single unconditional
// call, so a new preview host or a new dev port cannot reintroduce this.
function originUrl(path) {
  return canonicalShareUrl(CANON_ORIGIN + path);
}

// A stable, anonymous, per-device id (no personal data — just a random string)
// used to attribute pooled engagement events and measure return visits. Created
// once and kept in localStorage. Returns null if storage is unavailable.
// Durable, first-party, anonymous device id — moved to lib/deviceId.js
// (2026-08-01) so surfaces outside this file (IntentPageClient.js,
// TrendingNowClient.js) can record the SAME device id instead of either
// re-implementing this privacy-sensitive opt-out logic or having no device
// id at all. Behavior is unchanged; only the definition moved.

// Module-level event logger (no user attribution — device id only). Used by
// leaf components like PlaceCard that sit outside the main component scope.
// Injected-telemetry default. Named, not an inline arrow: one copy instead of
// four, and no parenthesis inside a signature that guards match on.
const NOLOG = () => {};
function skipOwnerOrBotAnalytics(user) {
  if (typeof window === "undefined") return false;
  try {
    if (likeEventSuppressed(user)) return true;
    return !!(window.__WF_ANALYTICS_SUPPRESSED || analyticsSuppressionReason({
      storage: window.localStorage, user,
      userAgent: window.navigator.userAgent, webdriver: window.navigator.webdriver,
    }));
  } catch { return false; }
}
function logEventAnon(action, place, extra) {
  try {
    if (!supabase || skipOwnerOrBotAnalytics()) return;
    try { whenFeedbackOn((m) => { m.noteFeedbackEngagement(action, m.engagementFields(place, extra)); }); } catch (e) {}
    supabase.from("events").insert({
      action,
      place_id: (place && place.id) || null,
      place_name: (place && place.name) || null,
      device_id: deviceId(),
      user_id: null,
      meta: extra || null,
    }).then(() => {}, () => {});
  } catch (e) {}
}

// Share a link via the OS share sheet, falling back to copy. Passing url as a
// distinct field (not buried in text) is what lets iMessage/Facebook unfurl a
// rich preview card instead of showing the raw link as plain text.
// v5.09 — hero-card A/B instrumentation. Impressions fire once per card per
// page load (render is re-entrant; the Set makes this idempotent), taps fire
// from the open handler. Both carry the exact hook variant so PostHog can
// promote winning copy and retire losers.
const _heroSeen = new Set();
function heroImpression(card, variant, text) {
  const k = card + ":" + variant;
  if (_heroSeen.has(k)) return;
  _heroSeen.add(k);
  try { if (typeof window !== "undefined") captureOrQueue(window, "hero_impression", { card, variant, text }); } catch (e) {}
}
function heroTap(card, variant) {
  try { if (typeof window !== "undefined") captureOrQueue(window, "hero_tap", { card, variant }); } catch (e) {}
}
function _sharePath(nm) { try { if (typeof window !== "undefined") captureOrQueue(window, "share_path", { path: nm }); } catch (e) {} }
// v4.80 — reliable external open for partner links (Viator, Stay22). From an
// installed home-screen PWA, plain target="_blank" + rel="noreferrer" anchors
// can open a browser view that never navigates (long-standing iOS standalone
// bug): the browser appears but the product page doesn't. window.open is the
// dependable path there; when it's blocked/nulled we fall back to a direct
// navigation so the tap ALWAYS lands on the destination.
// v5.09 — THE coupon redeemability rule, born from a real trust failure: a
// user drove to Dinosaur World on a Wayfind "Save $2" card and the till had
// nothing to honor. The offers table held transcriptions of PRINTED tourist
// flyers ("coupon must be presented at admission") whose URL was just the
// venue homepage — the app literally could not deliver the discount it
// advertised. Rule: a deal may only show if the app can DELIVER redemption —
// a code to present, or a URL that is itself the claimable deal. A
// flyer-transcribed offer with no code is not redeemable in-app and never
// renders, on the Coupons tab or on place cards.
function offerRedeemable(o) {
  if (!o) return false;
  if (o.code) return true;
  const txt = String((o.description || "") + " " + (o.details || ""));
  const flyer = /print|flyer|present (the )?coupon|must present|presented at/i.test(txt);
  return !!o.url && !flyer;
}
// v5.77: the single validated opener now lives in lib/links.js (validate ->
// new tab, never same-tab, no-op on an invalid URL). Kept the v5.01 global rule:
// partner/affiliate pages NEVER replace the app. Delegates so every window.open
// path in the app goes through one validated function.
function openExternal(url) { return safeOpenExternal(url); }
// Returns true only when visible share UI opened. No path silently copies,
// opens Messages underneath another sheet, or claims a message was delivered.
function shareLink(title, url, onCopied, text, onShared, extra) {
  let credited = false;
  const credit = () => {
    if (credited) return;
    credited = true;
    try { onShared?.(); } catch {}
  };
  const start = inShareChoice() ? shareOut : openShareFlow;
  const how = start({ title, url, text, ...(extra && typeof extra === "object" ? extra : null) }, () => {
    try { onCopied?.(); } catch {}
    _sharePath("copied");
    credit();
  }, { onComposerChosen: () => {
    _sharePath("composer_chosen");
    credit();
  }, onShared: () => {
    _sharePath("native_ok");
    credit();
    if (isNative()) { try { noteHighPointAndMaybeAsk(); } catch {} }
  } });
  _sharePath(how);
  return how !== "failed";
}
// Short random code for shareable list links (no ambiguous chars).
function randCode() {
  const a = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 7; i++) out += a[Math.floor(Math.random() * a.length)];
  return out;
}

const LINE_TTL = 21 * 24 * 3600 * 1000; // refresh after 3 weeks; server keeps the prior copy as fallback
// v6.75: ONE knob that invalidates both client caches below. Bump it whenever a
// bug UPSTREAM of them made their contents wrong, because a 30-day per-device
// cache means "fixed in production" and "fixed for a given user" are different
// dates — up to a month apart.
//
// Epoch 2 exists because of #466. fetchPlaceDetail asked the Maps SDK for
// "websiteUri" instead of "websiteURI"; fetchFields validates the whole array up
// front, so reviews and hours were never fetched for ANY place. Both caches were
// then filled from that nothing:
//   wf_lines    — /api/blurbs was handed an empty reviewText, so the line was
//                 written without the reviews it is supposed to be grounded in
//   wf_insights — /api/insight took its no-reviews branch, so the flattened
//                 one-sentence "Why Wayfind picked this" got persisted as fact
// #466 stopped CACHING new failures. It could not evict what was already on
// disk, and a fresh browser profile hides the whole problem — which is exactly
// why verification looked clean while real users would have stayed degraded.
//
// The pre-epoch blobs are deliberately left in place rather than deleted: they
// are never read again, and eviction code that runs on every visit is more risk
// than the few hundred KB it reclaims.
// Epoch 3 (v6.87): /api/blurbs now returns a validated { card_line_1,
// card_line_2 } object per place instead of a bare string (the CARD_SUMMARY
// contract, lib/editorialValidator.js). A stale epoch-2 string in a
// returning visitor's browser is harmless (blurbLine/aiSummary both treat a
// string as "not the new shape" and degrade to hiding the block), but there
// is no reason to keep serving pre-contract lines for up to LINE_TTL when a
// fresh validated summary is one request away — bump per the established
// pattern above.
//
// Epoch 4 (v6.9x, editorial-quality audit 2026-08-01): /api/insight's
// DETAIL_EDITORIAL contract actually shipped — compact collapsed from 10
// loose fields down to { why_wayfind_picked_this }, full collapsed from 8
// down to { what_to_order, pairs_well, caveat }. A stale epoch-3 blob in a
// returning visitor's browser reads its old field names (`.why`, `.mustTry`,
// `.pairing`, ...) as undefined against the new field names Detail.js now
// reads (`.why_wayfind_picked_this`, `.what_to_order`, ...) — harmless (the
// block just renders empty until a fresh generation lands), but same
// reasoning as epoch 3: no reason to sit on months-old field-name mismatches
// for up to LINE_TTL when a validated rewrite is one request away.
const CACHE_EPOCH = 6;
const LINES_KEY = "wf_lines_v" + CACHE_EPOCH;
const INSIGHTS_KEY = "wf_insights_v" + CACHE_EPOCH;
function allCachedLines() {
  try { return JSON.parse(localStorage.getItem(LINES_KEY) || "{}"); } catch { return {}; }
}
function getCachedLine(id) {
  try {
    const e = allCachedLines()[id];
    if (e && Date.now() - e.t < LINE_TTL) return e.v;
  } catch {}
  return null;
}
function setCachedLines(map) {
  try {
    const c = allCachedLines();
    const now = Date.now();
    Object.keys(map || {}).forEach((id) => { if (map[id]) c[id] = { v: map[id], t: now }; });
    localStorage.setItem(LINES_KEY, JSON.stringify(c));
  } catch {}
}
function getCachedInsight(id) {
  try {
    const e = JSON.parse(localStorage.getItem(INSIGHTS_KEY) || "{}")[id];
    if (e && Date.now() - e.t < LINE_TTL) return e.v;
  } catch {}
  return null;
}
function setCachedInsight(id, data) {
  try {
    const c = JSON.parse(localStorage.getItem(INSIGHTS_KEY) || "{}");
    c[id] = { v: data, t: Date.now() };
    localStorage.setItem(INSIGHTS_KEY, JSON.stringify(c));
  } catch {}
}

// Turn the 0 to 100 score into a 9.0 style number plus a plain-language tier.
// Global dedupe: one shared layer every feed runs before rendering, so the same
// place never shows twice and two branches of one brand (e.g. Oak & Stone) never
// sit back to back in a curated feed. Exact place_id duplicates always collapse.
// When collapseBrand is true (general recommendation feeds) same-name brands
// collapse to their single best branch; brand searches pass false and keep all.
// normName/betterPlace/dedupePlaces moved to lib/placeDedupe.js (2026-09-23) so
// the surface-parity diagnostic can call the REAL brand-collapse rule instead
// of restating it \u2014 imported back in unchanged, zero behavior change here.

// v5.5: build a share URL whose landing page (/p/[id]) renders a branded Wayfind
// preview card in iMessage and social, then bounces the visitor into the app.
function placeShareUrl(p, loc, hook) {
  if (!p || !p.id) return originUrl("/");
  const q = [];
  const add = (k, v) => { if (v != null && v !== "") q.push(k + "=" + encodeURIComponent(String(v).slice(0, 80))); };
  add("t", p.name || "");
  add("loc", loc ? String(loc).split(",")[0] : "");
  if (p.rating != null) add("r", p.rating);
  if (p.reviews != null) add("rev", p.reviews);
  // A shared preview cannot know its reader's device location.
  if (hook) add("hk", hook);
  add("cat", primaryCategory(p) || "");
  const sl = scoreLabel(p.wfScore);
  if (sl && sl.s != null) add("sc", sl.s);
  return originUrl("/p/" + encodeURIComponent(p.id) + (q.length ? "?" + q.join("&") : ""));
}
// v6.72: the local 12/17 split is DELETED — greetingForHour is the shared one.
function greetingText() {
  return greetingForHour(siteHourFloat());
}

// A recommendation-style header above the cards, shaped by category and time of
// day, so the list reads as picks for right now rather than a directory count.
function picksHeader(cat) {
  // v6.72: was a private 11/17 split. BUCKET_PHRASE is the shared vocabulary.
  const part = BUCKET_PHRASE[bucketForHour(siteHourFloat())];
  if (cat === "nightlife") return "Where to go tonight";
  if (cat === "attractions") return "Best things to do nearby";
  if (cat === "hotels") return "Top places to stay";
  if (cat === "shopping") return "Best shopping nearby";
  return `Top picks ${part}`;
}

// v6.87 — CARD_SUMMARY entries from /api/blurbs are now a validated
// { card_line_1, card_line_2 } object, not a single string (see
// lib/editorialValidator.js). A few surfaces outside PlaceCard still want a
// single "why" sentence (a hero card's "Why:" line, the share-link hook
// param) — this is the one place that collapses the object down, so those
// call sites never have to know the shape changed. Tolerates a lingering
// legacy string too, defensively, in case a stale client cache is replayed.
function blurbLine(entry) {
  if (!entry) return "";
  if (typeof entry === "string") return entry;
  return entry.card_line_1 || "";
}

// Curated experiences. Each one is a real search plus an honest filter. Badges
// on cards map straight into these, so a badge means the same thing everywhere.
// v6.22: curated local favorites for the Sarasota-Manatee launch market, drawn from
// regional best-of lists (Sarasota Magazine, SRQ Magazine) and established local dining
// guides. Names only, matched against places Google already returns. Nothing is fabricated:
// if a spot closes, Google stops returning it and it silently drops out. Two tiers —
// BEST_OF = editorially recognized (shown as the "Best of Sarasota" surface); the wider
// LOCAL_FAVE set feeds the existing "Local favorites" experience and a small ranking lift.
const wfNorm = (s) => (s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const BEST_OF_SET = new Set(BEST_OF_NAMES.map(wfNorm));
const LOCAL_FAVE_SET = new Set([...BEST_OF_NAMES, ...LOCAL_FAVE_EXTRA].map(wfNorm));
const LOCAL_FAVE_KEYS = [...LOCAL_FAVE_SET];
const _faveCache = new Map();
// The metros Wayfind actually has first-party curated data for: the Sarasota /
// Tampa Gulf-Coast cluster + Orlando (gems). Name-keyed picks / best-of / gems
// apply ONLY to a place physically in one of these — a same-named place anywhere
// else (a Denver "Chart House", a Greenville "Columbia Restaurant") must never
// inherit a Florida badge, boost, or blurb. Fail-CLOSED: unknown coords => out.
const FIRST_PARTY_ANCHORS = [
  { lat: 27.336, lng: -82.531 }, // Sarasota
  { lat: 27.498, lng: -82.575 }, // Bradenton / Anna Maria
  { lat: 27.767, lng: -82.640 }, // St. Petersburg
  { lat: 27.947, lng: -82.459 }, // Tampa / Ybor
  { lat: 28.538, lng: -81.379 }, // Orlando (gems)
];
const FIRST_PARTY_RADIUS_MI = 55;
function inCuratedRegion(p) {
  if (!p || typeof p.lat !== "number" || typeof p.lng !== "number") return false;
  for (const a of FIRST_PARTY_ANCHORS) {
    const dLat = p.lat - a.lat, dLng = (p.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180);
    if (Math.sqrt(dLat * dLat + dLng * dLng) * 69 <= FIRST_PARTY_RADIUS_MI) return true;
  }
  return false;
}
// faveTier takes the PLACE (needs coords to geo-gate). Raw name→tier is cached by
// name; the region gate is applied per-place and NOT cached (a name is tier-2 in
// Sarasota and tier-0 everywhere else). The old startsWith fuzzy branch is DROPPED
// — it was the main false-positive source (generic names like "Columbia
// Restaurant" / "Pier 22" colliding with unrelated venues nationwide).
function faveTier(p) {
  const name = typeof p === "string" ? p : p && p.name;
  const n = wfNorm(name);
  if (!n) return 0;
  if (p && typeof p === "object" && !inCuratedRegion(p)) return 0; // geo gate (per-place, uncached)
  let tier = _faveCache.get(n);
  if (tier == null) { tier = BEST_OF_SET.has(n) ? 2 : LOCAL_FAVE_SET.has(n) ? 1 : 0; _faveCache.set(n, tier); }
  return tier;
}
const isLocalFave = (p) => faveTier(p) >= 1;
const isBestOf = (p) => faveTier(p) === 2;

function wayfindNotes(name) {
  const n = String(name || "").toLowerCase().trim();
  if (!n) return null;
  for (const k in WAYFIND_NOTES) { if (n.startsWith(k) || (n.length >= 8 && k.startsWith(n))) return WAYFIND_NOTES[k]; }
  // Family fallback: any Disney/Universal-branded entity (name variants,
  // water parks, Disney Springs, hotels) inherits the resort-level schedule
  // note, so the fireworks answer is never a needle hunt across variants.
  if (n.indexOf("disney") >= 0) return WAYFIND_NOTES["walt disney world"];
  if (n.indexOf("universal") >= 0) return WAYFIND_NOTES["universal orlando resort"];
  return null;
}
// OWNER CURATION LIVES IN lib/memberSignals.js, NOT HERE.
//
// A `communityBoost()` used to sit at this spot, reading a `place_signals`
// relation for "the place_ids the owner account has liked" and adding +4. That
// relation has never existed: it is absent from every commit in this repo's
// history AND from the live database (checked information_schema, 2026-08-06),
// so the client read 404'd on every page load, the error path set loaded=true
// so it never retried, and the boost has been exactly 0 for every place since
// the day it was written. Deleting it is behaviour-preserving BY CONSTRUCTION.
//
// It is not being restored, because the signal it described is already
// implemented and working somewhere else. lib/memberSignals.js is explicit that
// it is "the ONE place the community like signal is aggregated into a ranking
// input... so the owner's editorial weight and the anonymous-device floor are
// applied in exactly one choke point (no parallel matchers — the standing
// lesson)": /api/signals/likes -> aggregateLikeSignals() -> Ranking.memberDelta,
// where an owner like already counts as weight 50. Creating `place_signals` to
// feed this second path would have applied the same signal TWICE, and would
// have required exposing which account is the owner's to the anon client — the
// one thing that file says must never happen ("ownerId + weight are SERVER env
// only and are NEVER derived from any client input").
//
// So the fix for a dead read was to delete the dead reader, not to build the
// table it wanted. Locked by scripts/check-owner-curation-one-path.mjs.
const _wfNorm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const CURATED_BY_NAME = new Map(CURATED.map((c) => [_wfNorm(c.name), c]));
const curatedFor = (p) => (p && inCuratedRegion(p) ? CURATED_BY_NAME.get(_wfNorm(p.name)) : undefined);
// v4.83: curated picks stay injectable out to 45 mi even though lists open at
// the 17-mi default — the owner's promise is that tagged picks always compete,
// and every card labels its distance so nothing is hidden.
const CURATED_REACH_MI = 45;
// v4.85 — adaptive radius. A fixed 17-mile ring starves sparse markets like
// Parrish, where the good places sit 18-24 miles out: lists went empty and
// sheets showed "Not enough data" while real places existed a few miles past
// the ring. Every surface still STARTS at 17, but auto-widens 30 → 45 → 60
// until at least ADAPT_MIN usable places exist, then stops. Distance is
// always labeled per card; manual radius choices always win over auto.
const RADIUS_LADDER_M = [27359, 48280, 72420, 96560]; // 17 → 30 → 45 → 60 mi
const ADAPT_MIN = 8;
// v5.99 CREATOR-VIDEO BOOST (single dial-back point). A place with a REAL creator
// video ranks substantially higher AND shows a visible "Creator video" badge so the
// boost is never silent (an unlabeled boost would break the "no paid placement,
// ranked on real reviews" promise). creatorVideosFor() already excludes STAGED
// (url:"") entries, so only a genuinely-renderable video earns the boost + badge —
// same predicate for both, so boosted <=> badged. Displayed wfScore is UNTOUCHED
// (this only moves the hidden sort). Applied on the main ranked browse/search feed;
// to remove or retune the feature, edit lib/creatorBoost.js.
//
// v6.97 (owner) — the boost is BOUNDED RELATIVE TO QUALITY: capped at 15% of
// the place's own wayfindScore, with reel reach spreading it across that
// envelope. A floor-quality place therefore gets a small share of a small
// number and can no longer outrank an excellent one, while reach still tells a
// 650-like post apart from an 11,900-like one. All of it lives in
// lib/creatorBoost.js; this file passes the flat law term (CREATOR_VIDEO_BONUS).
//
// The flat 45-point constant that stood on this line is DELETED. It had been
// dead since v6.96 — nothing read it — and its comment claimed it set a ceiling
// that it did not set. A ranking spec was later written off that dead constant,
// and an agent asked the owner to re-decide a question the code had already
// answered. check-creator-video-boost.mjs now asserts it stays gone.
// The BADGE, deliberately not the same predicate as the boost. A place below
// the quality floor keeps its creator video and its badge — we are not hiding
// her work — it simply is not moved up a list headed "best near you". The
// no-silent-boost invariant still holds in the direction that matters: every
// boosted place has a video, so every boosted place is labeled.
function hasCreatorVideo(p) { try { return creatorVideosFor(p).length > 0; } catch (e) { return false; } }
// featuredBoost takes the PLACE (needs coords to geo-gate). WAYFIND_FEATURED +
// gems are first-party FL data; a same-named place outside the curated region
// never inherits the boost. The startsWith fuzzy branch is DROPPED (false
// positives). Bare-string callers (none remain) simply skip the gate.
function featuredBoost(p) {
  const name = typeof p === "string" ? p : p && p.name;
  const n = wfNorm(name);
  if (!n) return 0;
  if (p && typeof p === "object" && !inCuratedRegion(p)) return 0; // geo gate
  if (WAYFIND_FEATURED[n] != null) return WAYFIND_FEATURED[n];
  const _g = Gems.gemFor(name); if (_g) return (_g.boost != null ? _g.boost : 2); // gems nudge, never override earned rank
  return 0;
}
// On-device taste profile: every meaningful interaction with a place bumps its
// type; the map Top 10 reweights toward what this user actually engages with.
// Local-only (per user, per device); capped so taste tailors, never hijacks.
function tasteBump(place) {
  try { const k = String((place && place.type) || "").slice(0, 30); if (!k) return; const t = JSON.parse(localStorage.getItem("wf_taste_v1") || "{}"); t[k] = Math.min(99, (t[k] || 0) + 1); setLocal("wf_taste_v1", JSON.stringify(t)); } catch (e) {}
}

// v6.44: hard category gate for intent-specific meal searches. Radius changes
// may expand geography, but never intent. The old sparse-market fallback returned
// the entire Food list when fewer than five meal matches remained; that is how a
// widened Breakfast search became generic fast food. Honest scarcity is better
// than unrelated results, so this gate never falls back to the ungated pool.
function mealGate(list, subId) {
  if (!subId || subId === "all") return list;
  return (list || []).filter((p) => placeAllowed("food", subId, p));
}

function curatedNote(p) {
  if (!p || !p.name) return null;
  const note = CURATED_NOTES[wfNorm(p.name)];
  if (!note) return null;
  if (note.match && p.lat != null && p.lng != null) {
    const dLat = p.lat - note.match.lat, dLng = p.lng - note.match.lng;
    const approxMi = Math.sqrt(dLat * dLat + dLng * dLng) * 69;
    if (approxMi > (note.match.radiusMi || 3)) return null;
  }
  return note;
}

// v4.78 — Hidden Gems must be discoveries, never chains. Name-based because
// Google types can't tell an indie diner from a franchise.
const GEM_CHAIN_RX = /mcdonald|burger king|taco bell|wendy'?s|kfc\b|subway\b|dunkin|starbucks|chick.?fil.?a|chipotle|panera|five guys|domino'?s|pizza hut|papa john|little caesar|olive garden|applebee|chili'?s|outback|ihop\b|denny'?s|cracker barrel|red lobster|texas roadhouse|buffalo wild wings|hooters|dairy queen|sonic drive|arby'?s|popeyes|jersey mike|jimmy john|firehouse subs|panda express|walmart|target\b|publix|costco/i;

const EXPERIENCES = {
  // v4.78 — the four intent vibes. Each fires several location-based searches
  // in parallel (multi-query loader below), merges + dedupes, then ranks with
  // the standard engine. Curated places tagged with a vibe always pass its
  // filter (curated-aware filter in the experience-loading effect).
  // v5.25 — Outside is a mood tile and MUST include real beaches: 30-mi start
  // radius (the Gulf beaches sit 15-25 mi from inland towns like Parrish and
  // were dying at the 17-mi edge), a dedicated public-beach query, and a
  // water-venue boost so beaches rank at the top when the weather is genuinely
  // beach weather (and still stay present when it isn't).
  outdoors: { icon: "🌳", label: "Great Outdoors", title: "The Great Outdoors", heroImage: "/cards/outdoors-hero-leviguzman.jpg", mood: true, radius: 48280, lead: "Beaches, parks, trails, gardens, farms, food-truck parks, markets, festivals and waterfront near you.", queries: [{ cat: "beach", keyword: "" }, { cat: "beach", keyword: "public beach" }, { cat: "attractions", keyword: "parks" }, { cat: "attractions", keyword: "botanical garden" }, { cat: "attractions", keyword: "nature trails preserve" }, { cat: "attractions", keyword: "farm u-pick orchard" }, { cat: "food", keyword: "food truck park food trucks" }, { cat: "shopping", keyword: "farmers market" }, { cat: "attractions", keyword: "outdoor festival community event" }, { cat: "attractions", keyword: "national monument landmark" }, { cat: "attractions", keyword: "waterfront boardwalk pier" }], boost: (p, w) => { const v = Ranking.venueLean(p); if (!v.water) return 0; const felt = w ? (w.feels != null ? w.feels : w.temp) : null; const good = w && !w.wet && !(w.rain != null && w.rain >= 55) && !/storm|rain|shower/i.test(w.label || "") && felt != null && felt >= 62 && felt <= 98; return good ? 22 : 8; }, filter: (p) => { const v = Ranking.venueLean(p); if (v.water || v.lean === "outdoor") return true; return /food.?truck|farmers.?market|u.?pick|\bfarm\b|festival|fairground|monument|landmark|boardwalk|\bpier\b/i.test((p.name || "") + " " + (p.types || []).join(" ")); } },
  // v6.52 (owner): "vineyard and apple picking in the fall" — a dedicated
  // seasonal experience, named after whatever season it actually is right
  // now (see lib/seasons.js). queries/filter/boost all live there so the fit
  // logic is pure and unit-tested; label/title/lead here are the fallback
  // used if this entry is ever opened outside the dynamic hero (openExpSheet
  // special-cases "seasonal" to compute the live season name at open time).
  seasonal: { icon: "🍂", label: "Seasonal Picks", title: "Seasonal Picks Near You", mood: true, lead: "What actually fits the season you're in right now — pumpkin patches and vineyards in fall, holiday lights in winter, beaches and water parks in summer.", queries: () => seasonQueries(currentSeason()), boost: (p) => seasonalFit(p, currentSeason()), filter: (p) => (p.rating || 0) >= 4.0 },
  hiddengems: { icon: "💎", label: "Hidden Gems", title: "Hidden Gems Near You", mood: true, lead: "The spots locals keep to themselves — hidden restaurants, secret beaches, speakeasies and one-off finds.", viator: true, viatorMode: "gems", queries: [{ cat: "food", keyword: "hidden gem restaurant" }, { cat: "beach", keyword: "secret hidden" }, { cat: "nightlife", keyword: "speakeasy" }, { cat: "food", keyword: "unique cafe" }, { cat: "attractions", keyword: "off the beaten path" }, { cat: "attractions", keyword: "instagrammable unique spot" }, { cat: "attractions", keyword: "unique experience" }], filter: (p) => p.rating >= 4.6 && (p.reviews || 0) >= 50 && (p.reviews || 0) <= 3000 && !GEM_CHAIN_RX.test(p.name || "") },
  bucketlist: { icon: "✨", label: "Bucket List", title: "Bucket List", lead: "Memory-for-life experiences: theme parks, iconic local traditions, one-of-a-kind adventures and top attractions.", radius: 110000 /* worth-the-drive class: intentionally wider than the 17-mi default */, viator: true, queries: [{ cat: "attractions", keyword: "amusement theme park" }, { cat: "attractions", keyword: "" }, { cat: "attractions", keyword: "iconic landmark tradition" }, { cat: "attractions", keyword: "once in a lifetime adventure" }, { cat: "attractions", keyword: "unique activity tour" }], filter: (p) => p.rating >= 4.5 && (p.reviews || 0) >= 100 },
  familyfun: { icon: "👨‍👩‍👧", label: "Family Fun", title: "Family Fun", mood: true, lead: "Kid-approved and pet-friendly: attractions, splash pads, playgrounds, museums, shows, zoos and aquariums.", queries: [{ cat: "attractions", keyword: "family" }, { cat: "attractions", keyword: "kids activities" }, { cat: "attractions", keyword: "splash pad playground park" }, { cat: "attractions", keyword: "children's museum" }, { cat: "attractions", keyword: "zoo aquarium" }, { cat: "attractions", keyword: "library kids events story time" }, { cat: "attractions", keyword: "kids theater family show movie" }, { cat: "attractions", keyword: "pet friendly dog park" }], filter: (p) => { const t = (p.types || []).join(" "); if (/night_club|casino|liquor_store|\bbar\b/.test(t)) return false; return (p.rating || 0) >= 4.2; } },
  // v4.80 — Fun with Friends. queries is a FUNCTION so the mix follows the
  // time of day: daytime leans beach and active group fun, evenings lean
  // bars, clubs, karaoke and live music. cat/keyword are the single-query
  // fallback used by the moment-builder sheet path.
  friends: { icon: "🎉", label: "Fun with Friends", title: "Fun With Friends", lead: "The group's night (or day) out: beaches, bars, karaoke, clubs, live music and big fun activities.", cat: "attractions", keyword: "fun things to do", viator: true, queries: (c) => { const night = (c && c.timeBucket ? c.timeBucket : bucketForHour(siteHourFloat())) === "night"; return night
    ? [{ cat: "nightlife", keyword: "" }, { cat: "nightlife", keyword: "karaoke" }, { cat: "nightlife", keyword: "night club dance" }, { cat: "attractions", keyword: "live music concert venue" }, { cat: "nightlife", keyword: "comedy club" }, { cat: "attractions", keyword: "bowling arcade games group fun" }, { cat: "food", keyword: "brewery beer garden" }]
    : [{ cat: "beach", keyword: "" }, { cat: "attractions", keyword: "fun group activities adventure" }, { cat: "attractions", keyword: "mini golf go-kart bowling arcade" }, { cat: "food", keyword: "food truck park brewery beer garden" }, { cat: "nightlife", keyword: "karaoke bar" }, { cat: "attractions", keyword: "live music venue" }]; },
    filter: (p) => (p.rating || 0) >= 4.2 },
  // v5.22 — "Right place, right moment" mood vibes. mood:true marks them for
  // the Perfect-right-now LLM reasoning layer; filtering stays 100% in the
  // structured engine (junk gate, quality floor, open-now, distance).
  datenight: { icon: "🌹", label: "Date Night", title: "Date Night", mood: true, lead: "Romantic, intimate, made for two: candlelit dinners, wine bars, sunset views and after-dark charm.", viator: true, queries: (c) => { const eve = (c && c.timeBucket ? c.timeBucket : bucketForHour(siteHourFloat())) === "night"; return eve
    ? [{ cat: "food", keyword: "romantic dinner intimate" }, { cat: "nightlife", keyword: "wine bar cocktail lounge" }, { cat: "food", keyword: "waterfront dinner sunset views" }, { cat: "food", keyword: "date night restaurant" }, { cat: "food", keyword: "rooftop restaurant sunset view" }]
    : [{ cat: "food", keyword: "romantic cafe brunch" }, { cat: "food", keyword: "garden patio restaurant" }, { cat: "food", keyword: "wine tasting winery" }, { cat: "food", keyword: "romantic restaurant" }]; },
    // v8.82 (owner, 2026-08-28, on this sheet leading with the SUNSHINE SKYWAY
    // BRIDGE: "a bridge for date night is ridiculous"). The filter used to be
    // `rating >= 4.3 && !fast_food` — a QUALITY bar with no identity in it at
    // all, which is why a 4.8-rated bridge passed. Two of the queries above
    // were asking `attractions` for a "scenic sunset spot" and a "botanical
    // garden", so the sheet was not merely admitting the bridge, it was going
    // out to find it. Both now ask `food` for a room with the same view.
    // The gate is lib/dateRoom.js — the ONE date-night identity, the same rule
    // the datenight RAIL selects on. The rating floor stays on top of it.
    filter: (p) => (p.rating || 0) >= 4.3 && isDateRoom(p) },
  nightout: { icon: "🍸", label: "Night Out", title: "Night Out", mood: true, lead: "Bars, live music, dance floors and late kitchens — where tonight actually happens.", queries: [{ cat: "nightlife", keyword: "" }, { cat: "nightlife", keyword: "live music" }, { cat: "nightlife", keyword: "craft cocktail bar" }, { cat: "nightlife", keyword: "dance club" }, { cat: "food", keyword: "late night eats" }], filter: (p) => (p.rating || 0) >= 4.2 },
  eatnow: { icon: "🍽️", label: "Where to Eat", title: "Where to Eat Right Now", mood: true, lead: "The best food for this exact hour, ranked honestly — no ads, no paid placement.", queries: (c) => { const _n = c && c.timeBucket ? c : nowContext({}); const h = _n.hour; const wknd = _n.isWeekend;
    if (h < 11) return wknd ? [{ cat: "food", keyword: "brunch" }, { cat: "food", keyword: "breakfast" }, { cat: "food", keyword: "bakery coffee" }] : [{ cat: "food", keyword: "breakfast" }, { cat: "food", keyword: "bakery coffee" }, { cat: "food", keyword: "brunch" }];
    if (h < 15) return [{ cat: "food", keyword: "lunch" }, { cat: "food", keyword: "" }, { cat: "food", keyword: "quick casual eats" }];
    if (h < 21) return [{ cat: "food", keyword: "dinner" }, { cat: "food", keyword: "" }, { cat: "food", keyword: "seafood steak" }];
    return [{ cat: "food", keyword: "late night food" }, { cat: "nightlife", keyword: "kitchen open late bar food" }, { cat: "food", keyword: "" }]; },
    filter: (p) => (p.rating || 0) >= 4.2 },
  cozyindoor: { icon: "🌧️", label: "Cozy Indoor", title: "Cozy Indoor Day", mood: true, lead: "Rain-proof plans: museums, cafés, aquariums, arcades and indoor fun.", queries: [{ cat: "attractions", keyword: "museum" }, { cat: "food", keyword: "cozy cafe coffee" }, { cat: "attractions", keyword: "aquarium" }, { cat: "attractions", keyword: "bowling arcade indoor fun" }, { cat: "attractions", keyword: "art gallery" }, { cat: "shopping", keyword: "indoor shopping mall" }], filter: (p) => { const t = (p.types || []).join(" "); if (/beach|natural_feature|trail|marina|pier|campground/.test(t) && !/museum|aquarium|gallery|bowling|arcade|mall|cafe|movie/.test(t)) return false; return (p.rating || 0) >= 4.2; } },
  brunch: { icon: "🥞", label: "Brunch", title: "Weekend Brunch", mood: true, lead: "Weekend-morning worthy: brunch plates, pastries and patio coffee.", queries: [{ cat: "food", keyword: "brunch" }, { cat: "food", keyword: "breakfast" }, { cat: "food", keyword: "bakery pastries coffee" }], filter: (p) => (p.rating || 0) >= 4.3 },
  gem:       { icon: "💎", label: "Hidden gem",      title: "Hidden Gems",      cat: "food",      lead: "The quietly excellent places most people walk right past.", filter: (p) => p.rating >= 4.6 && p.reviews >= 40 && p.reviews <= 600 },
  value:     { icon: "💰", label: "Great value",     title: "Great Value",      cat: "food",      keyword: "affordable cheap eats", lead: "Genuinely good food that does not cost a fortune.", filter: (p) => p.rating >= 4.2 && (p.priceNum == null || p.priceNum <= 2) },
  localfav:  { icon: "⭐", label: "Crowd favorite",  title: "Top Rated Near You",  cat: "food",      lead: "Highly rated nearby spots with strong review volume, ranked by the Wayfind Score.", filter: (p) => p.rating >= 4.6 && p.reviews >= 800 },
  featured:  { icon: "🏅", label: "Featured",       title: "Featured picks",   cat: "food",      lead: "Spots we are highlighting near you.", filter: (p) => featuredBoost(p) > 0 },
  bestof:    { icon: "🏆", label: "Best of Sarasota", title: "Best of Sarasota", cat: "food", lead: "The local institutions people here name among the best, now in Wayfind.", filter: (p) => isBestOf(p) },
  waterfront:{ icon: "🌊", label: "Waterfront",      title: "On the Water",     cat: "food",      keyword: "waterfront", lead: "Tables with the water in view." },
  rooftop:   { icon: "🌆", label: "Rooftop",         title: "Rooftop Spots",    cat: "nightlife", keyword: "rooftop", lead: "Drinks and a view from up top." },
  romantic:  { icon: "💕", label: "Romantic",        title: "Date Night",       cat: "food",      keyword: "romantic restaurant", lead: "Low light, good wine, and a table for two." },
  livemusic: { icon: "🎵", label: "Live music",      title: "Live Music",       cat: "nightlife", keyword: "live music", lead: "Where the night comes with a soundtrack." },
  outdoor:   { icon: "🌳", label: "Outdoor",         title: "Outdoor Dining",   cat: "food",      keyword: "outdoor seating patio", lead: "Patios, courtyards, and tables in the open air." },
  groups:    { icon: "🎉", label: "Great for groups", title: "Great for Groups", cat: "food",     lead: "Room for the whole crew without the side-eye.", filter: (p) => (p.labels || []).includes("Good for groups") },
  dog:       { icon: "🐶", label: "Dog friendly",    title: "Dog Friendly",     cat: "food",      lead: "Bring the dog. Everyone is welcome here.", filter: (p) => (p.labels || []).includes("Dog friendly") },
  family:    { icon: "👨‍👩‍👧", label: "Best for families", title: "Best for Families", cat: "attractions", keyword: "family theme park attractions things to do kids", lead: "Theme parks, animal encounters, and the fun stuff, easy with kids and good for the grownups too." },
  instagram: { icon: "📸", label: "Instagrammable",   title: "Most Photogenic",   cat: "attractions", keyword: "scenic photo spots views", lead: "The spots worth stopping for the picture." },
  cocktails: { icon: "🍸", label: "Cocktails",       title: "Cocktail Bars",    cat: "nightlife", keyword: "cocktails", lead: "Proper drinks, made with care." },
  wine:      { icon: "🍷", label: "Wine",            title: "Wine Spots",       cat: "nightlife", keyword: "wine bar", lead: "A good list and a quiet pour." },
  beer:      { icon: "🍺", label: "Great beer",      title: "Beer & Breweries", cat: "nightlife", keyword: "brewery craft beer", lead: "Cold taps and a proper pour." },
  sports:    { icon: "📺", label: "Sports",          title: "Sports Bars",      cat: "nightlife", keyword: "sports bar", lead: "Big screens, cold beer, game on." },
  coffee:    { icon: "☕", label: "Coffee",          title: "Coffee Shops",     cat: "food",      keyword: "coffee shop", lead: "Where the day starts and the laptops open." },
  breakfast: { icon: "🍳", label: "Breakfast & brunch", title: "Breakfast & Brunch", cat: "food",   keyword: "breakfast brunch", lead: "The most important meal, done right." },
  lunch:     { icon: "🥪", label: "Lunch",           title: "Lunch Spots",      cat: "food",      keyword: "lunch", lead: "Midday plates worth leaving your desk for." },
  dinner:    { icon: "🍽️", label: "Dinner",          title: "Dinner Spots",     cat: "food",      keyword: "dinner", lead: "Where the evening meal is the main event." },
  quickbites:{ icon: "🥡", label: "Quick bite",      title: "Quick Bites",      cat: "food",      keyword: "quick casual eats", lead: "Fast, good, and easy on the clock." },
  pizza:     { icon: "🍕", label: "Pizza",           title: "Best Pizza",       cat: "food",      keyword: "pizza", lead: "Slices and pies worth the napkins." },
  sushi:     { icon: "🍣", label: "Sushi",           title: "Best Sushi",       cat: "food",      keyword: "sushi", lead: "Fresh fish and a steady hand." },
  steak:     { icon: "🥩", label: "Steakhouse",      title: "Steakhouses",      cat: "food",      keyword: "steakhouse", lead: "For when only a great steak will do." },
  seafood:   { icon: "🦐", label: "Seafood",         title: "Best Seafood",     cat: "food",      keyword: "seafood", lead: "Straight from the water to the table." },
  burgers:   { icon: "🍔", label: "Burgers",         title: "Best Burgers",     cat: "food",      keyword: "burgers", lead: "The honest, messy, great American burger." },
  mexican:   { icon: "🌮", label: "Mexican",         title: "Mexican",          cat: "food",      keyword: "mexican", lead: "Tacos, salsa, and everything around them." },
  italian:   { icon: "🍝", label: "Italian",         title: "Italian",          cat: "food",      keyword: "italian", lead: "Pasta, red sauce, and a little romance." },
  dessert:   { icon: "🍰", label: "Bakery & sweets", title: "Bakery & Sweets",  cat: "food",      keyword: "bakery dessert", lead: "Warm bread, pastries, cakes, and the good stuff." },
  museum:    { icon: "🏛️", label: "Museum",          title: "Museums & Galleries", cat: "attractions", keyword: "museum gallery", lead: "Indoor culture worth setting time aside for." },
  nature:    { icon: "🌿", label: "Nature & trails",  title: "Nature & Trails",  cat: "attractions", keyword: "nature preserve park trails", lead: "Open air, trails, and room to breathe." },
  entertainment: { icon: "🎢", label: "Attractions & fun", title: "Attractions & Things to Do",  cat: "attractions", keyword: "attractions things to do", lead: "The theme parks, tours, and can't-miss stops for a full day out." },
  stays:     { icon: "🏨", label: "Hotels & stays",  title: "Hotels & Stays",   cat: "attractions", keyword: "hotels resorts lodging", lead: "Places to stay, from resorts to easy overnight picks." },
  shows:     { icon: "🎭", label: "Shows & tickets", title: "Shows & Live Events", cat: "attractions", keyword: "shows theater dinner show live", lead: "Dinner shows, theater, and live entertainment worth booking." },
  budget:    { icon: "🪙", label: "On a budget",     title: "Great on a Budget", cat: "attractions", keyword: "free cheap affordable things to do", lead: "Big fun that goes easy on the wallet." },
};

// ── PROTECTED: revenue hero cards (locked by scripts/check-cards.mjs) ──────
// Rules that must never regress:
//  (1) Copy is location-neutral: the city is passed in, never hardcoded.
//  (2) All five cards open the themed Best-of style sheet, never the legacy
//      experience screen.
//  (3) Their lists fetch their own wide-radius results (attractions/hotels an
//      hour out must appear), independent of the food-heavy local pool.
let CITY_NOW = "";
function cityFixM(s) { return String(s || "").replace(/Best of Sarasota/g, "Best of " + CITY_NOW); }
// 2026-08-04 (owner decision) — the welcome/mood gate's auto-show timing.
//
// The gate used to pop 3.2s after landing. Measured over the days after it
// shipped, intro_dismissed/intro_shown (people who exited it on PURPOSE — cta/
// skip/close/backdrop/escape — rather than abandoning the tab) fell 78% → 73%
// → 37% → 14% day over day as paid traffic ramped, and site-wide bounce went
// 22% → 55%. A full-screen modal 3.2s after landing is the leading
// explanation. Commit 6cb95ec took paid/campaign traffic out of the auto-show;
// this is the other half — for everyone else the gate stops being an
// onboarding interruption and becomes a re-engagement prompt for people who
// already chose to stay.
//
// Two minutes of VISIBLE time, not wall-clock: a visitor who opens the tab,
// switches apps for three minutes and comes back must NOT be greeted by a
// modal over content they never got to read. That is strictly worse than 3.2s,
// because by then they were actually interested.
//
// Known and intended consequence: of 727 real visitor sessions in the trailing
// 14 days, 84 lasted past 1 minute and 35 past 5 minutes — the median ends
// under 15 seconds. So ~88–90% of visitors will never see this overlay. That
// is the outcome the owner asked for after seeing those numbers. Do not lower
// the threshold, and do not add an earlier second trigger to compensate.
// v4.60 PROTECTED (check-ux.mjs): the first-time "moment builder". Each chip
// maps to a REAL engine capability — no promise the ranking cannot keep.
const MOMENT_CHIPS = [
  { id: "family", icon: "\u{1F46A}", label: "I'm with my family" },
  { id: "date", icon: "\u{1F495}", label: "I'm on a date" },
  { id: "friends", icon: "\u{1F389}", label: "I'm with friends" },
  { id: "twohrs", icon: "\u23F1\uFE0F", label: "I only have 2 hours" },
  { id: "outside", icon: "\u2600\uFE0F", label: "I want to be outside" },
  { id: "locals", icon: "\u{1F48E}", label: "I want something locals know" },
  { id: "drive", icon: "\u{1F697}", label: "Up to 1 hour away" },
  { id: "fifty", icon: "\u{1F4B5}", label: "Under $50" },
  { id: "visitors", icon: "\u{1F9F3}", label: "I'm showing visitors around" },
  { id: "rainy", icon: "\u{1F327}\uFE0F", label: "It's raining (or too hot)" },
  { id: "surprise", icon: "\u{1F3B2}", label: "Surprise me" },
];

// v4.75: chips render in priority groups so the eye knows where to start.
// v4.79: "Time & budget" removed from the intro by product direction — the
// popup must not fill a phone screen. The twohrs/fifty/drive chips stay in
// MOMENT_CHIPS: composeMoment and feelingToMoment still use them ("I have
// $50", "I only have 2 hours" typed as searches keep working).
const MOMENT_GROUPS = [
  { label: "Who's going", ids: ["family", "date", "friends", "visitors"] },
  { label: "The vibe", ids: ["outside", "locals", "rainy", "surprise"] },
];
// v4.70 — feelings are queries. "I'm bored" and "somewhere relaxing" must
// work as searches; each maps to Moment chips so the whole filter engine
// (radius, price, open-now, indoor) does the heavy lifting.
function feelingToMoment(q) {
  const x = " " + String(q || "").toLowerCase().trim() + " ";
  if (/(^|\s)(i'?m\s+)?bored|nothing to do/.test(x)) return ["surprise"];
  if (/relax|unwind|chill(?!i)|need a break|peaceful|quiet time/.test(x)) return ["outside"];
  if (/kids? .*(crazy|driving me)|with (my |the )?kids|family (day|time|fun)/.test(x)) return ["family"];
  if (/on a date|date night|romantic (spot|dinner|place|night)/.test(x)) return ["date"];
  if (/i('| ha)?ve?( got)? \$\d{1,3}\b|i('| ha)?ve?( got)? \d{1,3} (bucks|dollars)\b|\$\d{1,3} (budget|to spend)|cheap (date|night|fun)/.test(x)) return ["fifty"];
  if (/i('| ha)?ve?( got| only have)? (\d+ ?(min|minutes|hours?|hrs?)|an hour)|(90|60|120) min/.test(x)) return ["twohrs"];
  if (/rain(y|ing)?|too hot|indoor (day|stuff|ideas)/.test(x)) return ["rainy"];
  if (/unforgettable|blow (my|our) mind|something (amazing|special|memorable)/.test(x)) return ["surprise"];
  if (/never heard of|somewhere new|locals (know|go|only)/.test(x)) return ["locals"];
  if (/showing (someone|visitors|friends) around|visitors? in town|tourist for a day/.test(x)) return ["visitors"];
  return null;
}
function composeMoment(sel, city) {
  const has = (k) => sel.includes(k);
  if (has("surprise")) return { surprise: true };
  const base = has("family") ? "family" : has("date") ? "romantic" : has("friends") ? "friends" : has("visitors") ? "entertainment" : has("locals") ? "gem" : has("outside") ? "nature" : has("fifty") ? "budget" : "entertainment";
  const spec = { base };
  // v4.80: friends = fun, steered by the time of day. Days lean beach/active,
  // evenings lean bars, karaoke, clubs and live music.
  if (base === "friends") { spec.extraKeyword = bucketForHour(siteHourFloat()) === "night" ? "bars karaoke live music" : "fun group activities"; }
  if (has("twohrs")) { spec.radiusOverride = 24000; spec.openNowOnly = true; }
  if (has("drive")) spec.radiusOverride = 110000;
  if (has("fifty")) spec.priceMax = 2;
  if (has("outside") && base !== "nature") spec.extraKeyword = "outdoor";
  if (has("rainy")) { spec.indoorOnly = true; if (base === "entertainment") spec.extraKeyword = ((spec.extraKeyword || "") + " indoor").trim(); }
  const names = { family: "Family day", romantic: "Date night", friends: "Fun with friends", bestof: "Best of", gem: "Local gems", nature: "Time outside", budget: "Big fun, small budget", entertainment: "Things to do" };
  spec.title = (has("visitors") || base === "bestof") ? ("Best of " + city) : (names[base] + " near " + city);
  spec.body = ["Your curated list is ready \u2014 ranked for right now", has("twohrs") ? "open now, close by" : null, has("drive") ? "worth the drive" : null, has("fifty") ? "easy on the wallet" : null, has("rainy") ? "indoor picks" : null].filter(Boolean).join(" \u00b7 ");
  return spec;
}
const REVENUE_EXP_KEYS = ["family", "entertainment", "stays", "shows", "budget"];
function revenueExpMeta(key, city) {
  const M = {
    family:        { accent: C.green,  hook: "The days out the kids will not stop talking about.", hl: "kids", sub: "Best family picks near " + city, cta: "See family picks \u2192" },
    entertainment: { accent: C.purple, hook: "The can't-miss stops that make the trip.", hl: "can't-miss", sub: "Attractions and things to do near " + city, cta: "See attractions \u2192" },
    stays:         { accent: C.blue,   hook: "Where to stay near everything you came for.", hl: "stay", sub: "Compare rates near " + city + ", book in a tap", cta: "Find a stay \u2192" },
    shows:         { accent: C.pink,   hook: "Live shows worth planning the night around.", hl: "shows", sub: "Live entertainment near " + city, cta: "See shows \u2192" },
    budget:        { accent: C.gold,   hook: "Big fun that goes easy on the wallet.", hl: "wallet", sub: "Free and cheap favorites near " + city, cta: "See budget picks \u2192" },
  };
  return M[key] || null;
}

// Run a place through the FULL badge engine, not just the badge a user tapped.
// Every qualifying badge is found from real Google data (rating, review volume,
// price, the place name, and Google attribute flags), sorted by how defining it
// is, and capped. selectedKey, when set, is always shown first so a curated page
// never hides the reason a place is on it. Nothing is fabricated.
function experienceBadges(p, selectedKey, max, audit) {
  const lim = max || 3;
  const L = p.labels || [];
  const nm = (p.name || "").toLowerCase();
  const q = new Set();
  const hint = (HINTS[p.id] || "").toLowerCase();
  const said = (arr) => arr.some((w) => nm.includes(w) || hint.includes(w));
  // v5.75 (accuracy): an override can hard-disable the waterfront badge for an
  // inland place whose name/reviews merely mention water words.
  const _ovB = Ranking.overrideFor ? Ranking.overrideFor(p) : null;
  const _noWater = !!(_ovB && _ovB.noWater);

  // Reputation, computed from rating and review volume and price.
  if (p.rating >= 4.6 && p.reviews >= 800) q.add("localfav");
  if (p.rating >= 4.5 && p.reviews >= 2500) q.add("localfav");
  // v6.22: curated local favorites also earn the badge, matched by name (see faveTier). Editorially recognized ones get "bestof".
  if (isLocalFave(p)) q.add("localfav");
  if (isBestOf(p)) q.add("bestof");
  if (p.rating >= 4.4 && p.reviews >= 15 && p.reviews < 800) q.add("gem");
  if (p.rating >= 4.2 && p.priceNum != null && p.priceNum <= 2) q.add("value");

  // Setting, read from the place name and (for prefetched places) its
  // description and reviews. Honest text evidence, never invented.
  // v5.75 (accuracy): " pier" (matched "pierogies") and bare "fish house" dropped;
  // gated on the override so an inland place can't earn a water badge from a
  // stray review mention.
  if (!_noWater && said(["waterfront", "riverfront", "riverwalk", "on the river", "bayfront", "beachfront", "lakefront", "wharf", "dockside", "boathouse", "on the bay", "on the water"])) q.add("waterfront");
  if (Tags.hasRooftopName(p.name)) q.add("rooftop");
  if (said(["romantic", "date night", "intimate", "candlelit", "special occasion"])) q.add("romantic");
  if (said(["instagram", "instagrammable", "photo spot", "photogenic", "aesthetic", "scenic", "great views", "amazing views", "beautiful views", "stunning views", "picturesque", "mural"])) q.add("instagram");

  // Attractions: zoos, aquariums, parks and theme parks are honestly family
  // and outdoor places even when Google sets no restaurant-style attribute.
  const types = Tags.placeIdentityTypes(p.types || [], p.primaryType || p.primary_type);
  const ts = types.join(" ").toLowerCase();
  const tokens = types.map((x) => String(x).toLowerCase());
  if (["zoo", "aquarium", "amusement_park", "water_park", "theme_park"].some((x) => ts.includes(x))) q.add("family");
  if (tokens.some((x) => ["zoo", "national_park", "state_park", "botanical_garden", "campground", "beach", "park", "city_park", "garden", "rv_park", "hiking_area"].includes(x))) q.add("outdoor");
  // v6.8: type-true tags so museums, preserves, landmarks and scenic spots stop defaulting to "local favorite".
  if (["museum", "art_gallery"].some((x) => ts.includes(x)) || said(["museum", "gallery"])) q.add("museum");
  if (tokens.some((x) => ["national_park", "state_park", "natural_feature", "botanical_garden", "campground", "hiking_area", "park", "city_park", "garden"].includes(x)) || said(["preserve", "nature trail", "trailhead"])) q.add("nature");
  if (["amusement_park", "theme_park", "water_park", "bowling_alley", "movie_theater", "aquarium", "zoo"].some((x) => ts.includes(x))) q.add("entertainment");
  if (said(["skyway", "overlook", "lookout", "lighthouse", "observation deck"]) || ts.includes("natural_feature")) q.add("instagram");

  // Live music and family: real attribute flags OR the text clearly says so.
  if (L.includes("Live music") || said(["live music", "live band", "live bands"])) q.add("livemusic");
  if (L.includes("Kid friendly") || L.includes("Kids menu") || said(["family friendly", "families", "great for kids", "good for kids", "kid friendly"])) q.add("family");
  if (L.includes("Cocktails")) q.add("cocktails");
  if (L.includes("Wine")) q.add("wine");
  if (L.includes("Beer")) q.add("beer");
  if (L.includes("Good for sports")) q.add("sports");
  if (L.includes("Coffee")) q.add("coffee");
  if (L.includes("Breakfast")) q.add("breakfast");
  if (L.includes("Brunch")) q.add("breakfast");
  // 2026-10-06: inventory rows carry sub-filter tags (lib/placeTaxonomy.js); the meal ones are
  // real evidence (the row was classified into that meal list). lib/tags.js ALLOW gates them to
  // dining identities, so a state park can never wear "Quick bite".
  { const _tg = Array.isArray(p.tags) ? p.tags : []; for (const _m of ["breakfast", "lunch", "dinner", "quickbites", "dessert"]) if (_tg.includes(_m)) q.add(_m); }
  if (L.includes("Outdoor seating")) q.add("outdoor");
  if (L.includes("Good for groups")) q.add("groups");
  if (L.includes("Dog friendly")) q.add("dog");

  // Cuisine, read from the place's actual cuisine identity (its *_restaurant
  // Google type via Dining.cuisineLabel) or its literal name. Noisy secondary
  // tokens like "cafe"/"bakery" on a full restaurant no longer mint Coffee or
  // Bakery badges; those require it to BE the identity or be name-evident.
  const cz = (Dining.cuisineLabel(p) || "").toLowerCase();
  const CUIS = [["pizza", "pizza"], ["sushi", "sushi"], ["steak", "steak"], ["seafood", "seafood"], ["hamburger", "burgers"], ["burger", "burgers"], ["mexican", "mexican"], ["taco", "mexican"], ["italian", "italian"]];
  for (const [needle, key] of CUIS) { if (cz.includes(needle) || nm.includes(needle)) q.add(key); }
  if (tokens.includes("bakery") && !cz || cz.includes("bakery") || cz.includes("dessert") || /bakery|dessert|donut|doughnut|ice cream|gelato|patisserie|pastry/.test(nm)) q.add("dessert");
  if (tokens.includes("coffee_shop") || (tokens.includes("cafe") && !cz) || cz.includes("coffee") || cz.includes("cafe") || /coffee|café|cafe\b|espresso|roaster/.test(nm)) q.add("coffee");
  if (tokens.some((x) => x.includes("brew")) || /brewery|brewing|brewpub|brew pub|taproom/.test(nm)) q.add("beer");

  const order = ["bestof", "museum", "nature", "entertainment", "waterfront", "instagram", "rooftop", "romantic", "livemusic", "outdoor", "pizza", "sushi", "steak", "seafood", "burgers", "mexican", "italian", "dessert", "cocktails", "wine", "beer", "sports", "coffee", "breakfast", "lunch", "dinner", "quickbites", "family", "groups", "dog", "gem", "value", "localfav"];
  let keys = order.filter((k) => q.has(k) && EXPERIENCES[k]);
  // v2.0 trust gate: category compatibility on top of the evidence gates. A tag
  // must pass BOTH to show. Audit (when passed) records the decision trail.
  const identity = Tags.resolveIdentity(types, !!p._event);
  const gate = Tags.filterAllowed(identity, keys);
  if (audit) { audit.identity = identity; audit.candidates = keys.slice(); audit.blocked = gate.blocked; audit.shown = gate.shown.slice(); }
  keys = gate.shown;
  // v8.82 — PROMOTE A TAG THE PLACE EARNED. NEVER MINT ONE.
  // This used to unshift `selectedKey` unconditionally, which walked straight
  // past BOTH gates above — the evidence set `q` and Tags.filterAllowed, the
  // trust layer that exists for precisely this. So every card in an open
  // experience sheet wore that sheet's badge whether or not it qualified, and
  // the owner's screenshot is the result: a bridge with a "🌹 Date Night" chip
  // on it. A chip is a claim about the PLACE; restating which sheet you are
  // looking at is not evidence, and it is the one place on a card where an
  // unearned tag reads as a verdict.
  if (selectedKey && EXPERIENCES[selectedKey] && keys.indexOf(selectedKey) !== -1) {
    keys = keys.filter((k) => k !== selectedKey);
    keys.unshift(selectedKey);
  }
  return keys.slice(0, lim).map((k) => ({ key: k, icon: EXPERIENCES[k].icon, label: EXPERIENCES[k].label }));
}

// The main Wayfind section a place belongs to, read from its Google types.
// v6.15: catOfType + primaryCategory now live in lib/placeCategory.js
// (imported above) so the labels and the junk gate share ONE source of truth.


// Top 5 ranking medals: 1 gold, 2 silver, 3 to 5 bronze.
// How much to trust the rating, based purely on how many people rated it.
// No invented numbers: it just reads the real review count.
function confidenceOf(reviews) {
  const n = reviews || 0;
  if (n >= 500) return { label: "High confidence", color: "#22C55E" };
  if (n >= 100) return { label: "Medium confidence", color: "#FBBF24" };
  if (n >= 1) return { label: "Low confidence", color: "#94A3B8" };
  return null;
}

// Shows a real photo, or a clean branded placeholder if the photo is missing or
// fails to load. Never a broken image icon. onClick only fires on a real photo.
// Premium redesign, Phase 3: the shared image chain — skeleton while loading,
// the image once it decodes, branded artwork if the src is missing or fails.
// Never a blank rectangle or a broken-image glyph. The state decision lives
// in kit.js imageDisplayState() so it's unit-tested independent of the DOM.
//
// The house media column is `.wf-place-card-layout > .wf-place-card-media`.
// This helper fills that column — pass `wf-place-card-photo`, never a 96×96
// inline size (that was Image-1 compact chrome). Leave dimensions to css.js.
function FallbackImg({ src, fallbackSrc, alt, style, className, icon, category, placeFallback, photoCredit, onClick, fit = "cover", defer = false, portraitFit = false }) {
  // An unrelated fallback update must not hide an already decoded primary.
  // Keep outcomes attached to the URL that actually emitted the event.
  const [outcomes, setOutcomes] = useState(() => new Map());
  const imgRef = useRef(null);
  // Detail-rail slides past the open photo and its peek pass defer. Hold the
  // slide's box (so the counter and the swipe still include it) and attach
  // the image src only once that box nears the scroller.
  const [armed, setArmed] = useState(!defer);
  const holdRef = useRef(null);
  useEffect(() => {
    if (!defer || armed) return undefined;
    const el = holdRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setArmed(true); return undefined; }
    // The rail is a horizontal scroller. An 80% root margin only reached the
    // open photo and its peek, so every later slide stayed an empty box.
    const root = el.parentElement;
    let observer = null;
    const arm = () => { setArmed(true); };
    const near = () => {
      if (!root) return true;
      const view = root.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      if (box.width <= 0 && box.height <= 0) return false;
      const buffer = Math.max(view.width, root.scrollWidth, 1);
      return box.right >= view.left - buffer && box.left <= view.right + buffer;
    };
    const onScroll = () => { if (near()) done(); };
    const done = () => {
      if (observer) observer.disconnect();
      if (root) root.removeEventListener("scroll", onScroll);
      arm();
    };
    if (near()) { arm(); return undefined; }
    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) || near()) done();
    }, { root: root || null, rootMargin: "0px 100% 0px 100%", threshold: 0 });
    observer.observe(el);
    if (root) root.addEventListener("scroll", onScroll, { passive: true });
    const frame = requestAnimationFrame(() => { if (near()) done(); });
    return () => {
      cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
      if (root) root.removeEventListener("scroll", onScroll);
    };
  }, [defer, armed, src]);
  const activeSrc = (!src || outcomes.get(src) === "error") && fallbackSrc && fallbackSrc !== src ? fallbackSrc : src;
  const outcome = outcomes.get(activeSrc);
  const state = imageDisplayState({ src: activeSrc, errored: outcome === "error", loaded: outcome === "loaded" });
  const markOutcome = (url, value) => setOutcomes((previous) => {
    if (previous.get(url) === value) return previous;
    const next = new Map(previous);
    next.set(url, value);
    return next;
  });
  useEffect(() => {
    const el = imgRef.current;
    if (!el || state !== "skeleton") return;
    let disposed = false;
    let timer = null;
    let wasVisible = false;
    const settleCompleted = () => {
      if (!el.complete) return false;
      markOutcome(activeSrc, el.naturalWidth > 0 ? "loaded" : "error");
      return true;
    };
    // Cached / prerendered images can finish before React hears their event.
    if (settleCompleted()) return;
    const clearDeadline = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    const setVisible = (visible) => {
      if (disposed || visible === wasVisible) return;
      wasVisible = visible;
      clearDeadline();
      if (!visible) return;
      // Wake a native lazy request stalled inside a newly revealed menu.
      // Only this visible image is promoted; offscreen cards stay lazy.
      el.loading = "eager";
      timer = setTimeout(() => {
        timer = null;
        if (!disposed && !settleCompleted()) markOutcome(activeSrc, "error");
      }, 15000);
    };
    // Lazy images have no deadline until visible; hide the skeleton if a
    // visible request never delivers either load or error.
    let observer = null;
    const checkVisible = () => {
      const rect = el.getBoundingClientRect();
      setVisible(rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth);
    };
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        const entry = entries.find((item) => item.target === el);
        if (entry) setVisible(entry.isIntersecting && entry.intersectionRatio > 0);
      });
      observer.observe(el);
    } else {
      checkVisible();
      window.addEventListener("scroll", checkVisible, true);
      window.addEventListener("resize", checkVisible);
    }
    return () => {
      disposed = true;
      clearDeadline();
      if (observer) observer.disconnect();
      else {
        window.removeEventListener("scroll", checkVisible, true);
        window.removeEventListener("resize", checkVisible);
      }
    };
  }, [activeSrc, state]);
  if (defer && !armed) return <div ref={holdRef} data-detail-photo-deferred="" style={style} />;
  if (cardPhotoRequest(activeSrc)) return <div className={className} style={{ ...style, position: "relative", overflow: "hidden" }}><CardPhoto src={activeSrc} alt={alt || ""} fallbackIcon={icon} fallbackCategory={category} placeholder={placeFallback} onClick={onClick} compact={typeof style?.width === "number" && style.width < 120} style={{ width: "100%", height: "100%", objectFit: fit, display: "block" }} /></div>;
  if (state === "fallback") return placeFallback || <BrandedImageFallback className={className} style={style} name={alt} icon={icon} category={category} />;
  return (
    <div className={className} style={{ ...style, position: "relative", overflow: "hidden" }}>
      {state === "skeleton" && <div className="wf-skeleton" style={{ position: "absolute", inset: 0 }} aria-hidden="true" />}
      {portraitFit
        ? <PortraitAwareImg key={activeSrc} imgRef={imgRef} decoding="async" src={activeSrc} alt={alt || ""} loading="lazy" draggable={false} onLoad={() => markOutcome(activeSrc, "loaded")} onError={() => markOutcome(activeSrc, "error")} onClick={onClick} style={{ width: "100%", height: "100%", objectFit: fit, display: "block", opacity: state === "image" ? 1 : 0, transition: "opacity 180ms ease" }} />
        : <img key={activeSrc} ref={imgRef} decoding="async" src={activeSrc} alt={alt || ""} loading="lazy" draggable={false} onLoad={() => markOutcome(activeSrc, "loaded")} onError={() => markOutcome(activeSrc, "error")} onClick={onClick} style={{ width: "100%", height: "100%", objectFit: fit, display: "block", opacity: state === "image" ? 1 : 0, transition: "opacity 180ms ease" }} />}
      {photoCredit && activeSrc === src && state === "image" && <PhotoCredit credit={photoCredit} onPhoto />}
    </div>
  );
}

// v3.9: a home-grid tile backed by a generated image (public/tiles/*.png). If the image
// is missing or fails to load it falls back to the original icon and label tile, so the
// grid never breaks even before the images are uploaded. `overlay` lets the location and
// weather tiles paint live text (city, current conditions) over an intentionally blank frame.
function ImgTile({ src, onClick, overlay, fallback }) {
  const [err, setErr] = useState(false);
  return (
    <button onClick={onClick} style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", minHeight: 82, borderRadius: 14, overflow: "hidden", border: err ? `1px solid ${C.border}` : "none", background: C.card, cursor: "pointer", padding: 0, display: "block" }}>
      {!err && <img src={src} alt="" draggable={false} onError={() => setErr(true)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      {!err && overlay}
      {err && <div style={{ width: "100%", height: "100%", minHeight: 82, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5, padding: "12px 6px" }}>{fallback}</div>}
    </button>
  );
}

// v4.0: clean home-grid tile in the Pick-a-category style — a thin colored frame, a faint
// matching wash, and the app font. No images, no glow. `icon` takes an emoji or a node (the
// weather tile passes a small <img>); `labelColor` overrides the label color when needed.
function CleanTile({ onClick, color, icon, label, sub, labelColor }) {
  return (
    <button onClick={onClick} style={{ position: "relative", width: "100%", minHeight: 76, borderRadius: 14, cursor: "pointer", padding: "8px 6px", textAlign: "center", border: `1.5px solid ${color}`, background: `linear-gradient(150deg, ${color}26, ${color}0D 72%), ${C.card}`, boxShadow: "0 2px 10px rgba(0,0,0,.28)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
      <span style={{ fontSize: 27, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 29 }}>{icon}</span>
      <span style={{ fontSize: 12.5, fontWeight: 800, color: labelColor || color }}>{label}</span>
      {sub && <span style={{ fontSize: 9.5, fontWeight: 700, color: C.muted, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", padding: "0 2px" }}>{sub}</span>}
    </button>
  );
}

// v4.0: shared sheet header so every app-tile sheet opens with the same hero treatment —
// a colored icon badge that matches its tile, a large title, and a muted subtitle.
function RadiusSlider({ mi, onChange, where, max = 30 }) {
  const pct = Math.round(((mi - 1) / (max - 1)) * 100);
  return (
    <div style={{ padding: "11px 14px 12px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14 }}>
      <style dangerouslySetInnerHTML={styleHtml(`.wf-radius{-webkit-appearance:none;appearance:none;width:100%;height:26px;background:transparent;outline:none;margin:4px 0 2px;cursor:pointer}
.wf-radius::-webkit-slider-runnable-track{height:7px;border-radius:999px;background:linear-gradient(90deg,#FB923C 0%,#F97316 var(--wfp),#2D3748 var(--wfp))}
.wf-radius::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 32% 30%,#FFD9B3,#F97316 68%);border:2.5px solid #fff;box-shadow:0 0 0 5px rgba(249,115,22,.22),0 3px 10px rgba(0,0,0,.5);cursor:pointer;margin-top:-10px}
.wf-radius::-moz-range-track{height:7px;border-radius:999px;background:linear-gradient(90deg,#FB923C 0%,#F97316 var(--wfp),#2D3748 var(--wfp))}
.wf-radius::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 32% 30%,#FFD9B3,#F97316 68%);border:2.5px solid #fff;box-shadow:0 0 0 5px rgba(249,115,22,.22),0 3px 10px rgba(0,0,0,.5);cursor:pointer}`)} />
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>Within <span style={{ color: C.accent, fontSize: 17 }}>{mi} mi</span></div>
        <div style={{ fontSize: 11.5, color: C.muted }}>of {where}</div>
      </div>
      <input type="range" min={1} max={max} step={1} value={mi} onChange={(e) => onChange(Number(e.target.value))} className="wf-radius" style={{ "--wfp": pct + "%" }} aria-label="Search distance in miles" />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: C.muted, fontWeight: 700 }}>
        {[1, Math.round(max / 4), Math.round(max / 2), Math.round((3 * max) / 4), max].map((t, i) => <span key={i}>{t} mi</span>)}
      </div>
    </div>
  );
}
// v4.25 — Sort & distance dropdown. Lives next to Back in every category
// browse and on the explore list. One control, discoverable, premium.
// v4.27 — Culture, distributed. A one-line area insight at the top of each
// category browse, expanding to the facts, a local phrase, and the rookie
// mistake for that context. Replaces the standalone culture card.
// v4.78 — grounding for town-note named businesses (the Rack City Ribz fix).
// A researched note once presented a closed food truck 15 miles away in
// another town as a local staple. Any TOWN_NOTES item carrying `place` is now
// resolved against live Google data before it renders: it must be found, the
// name must match, it must be OPERATIONAL, and it must sit within ~10 miles
// (~25 with farOk, for items whose story frames the drive honestly).
// Fail-closed: an unverified named business is hidden, never shown as fact.
// Verdicts cache on-device for 7 days so this costs one findPlace per name.
const AreaInsight = nextDynamic(() => import("./components/AreaInsight"), { ssr: false, loading: () => null });

function SortControl({ sortBy, onSort, mi, onMi, where, dealsAvailable, dealsOnly, onDeals, menuAtRowStart = false }) {
  const [openMenu, setOpenMenu] = useState(false);
  const OPTIONS = [["near", "Closest first"], ["rated", "Top rated"], ["price", "Price: low to high"]]; // v4.83: "Best experiences" removed — it duplicated Top rated in practice; "near" is the default everywhere
  const current = (OPTIONS.find(([k]) => k === sortBy) || OPTIONS[0])[1];
  return (
    <div style={{ position: menuAtRowStart ? "static" : "relative", display: "inline-block" }}>
      <div onClick={(e) => { e.stopPropagation(); setOpenMenu((o) => !o); }} role="button" tabIndex={0} onKeyDown={KB_CLICK} style={{ display: "inline-flex", alignItems: "center", gap: 7, background: C.card, border: `1px solid ${openMenu ? C.accent : C.border}`, borderRadius: 999, color: C.light, fontWeight: 800, fontSize: 13, cursor: "pointer", padding: "8px 14px" }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M6 12h12M10 18h4" /></svg>
        <span>{sortBy === "near" && mi ? `Within ${mi} mi` : current}</span>
        <span style={{ fontSize: 9, color: C.muted, transform: openMenu ? "rotate(180deg)" : "none", transition: "transform .2s" }}>{"\u25BC"}</span>
      </div>
      {openMenu && (
        <>
          <div onClick={() => setOpenMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 39 }} />
          <div style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, zIndex: 40, width: 292, background: "#161B22", border: `1px solid ${C.border}`, borderRadius: 16, boxShadow: "0 16px 44px rgba(0,0,0,.55)", padding: 10 }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "1px", color: C.muted, textTransform: "uppercase", padding: "4px 8px 6px" }}>Sort by</div>
            {OPTIONS.map(([k, lb]) => (
              <div key={k} onClick={() => { onSort(k); }} role="button" tabIndex={0} onKeyDown={KB_CLICK} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px", borderRadius: 10, cursor: "pointer", background: sortBy === k ? "rgba(249,115,22,.12)" : "transparent" }}>
                <span style={{ width: 17, height: 17, borderRadius: "50%", border: `2px solid ${sortBy === k ? C.accent : C.border}`, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{sortBy === k ? <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.accent }} /> : null}</span>
                <span style={{ fontSize: 13.5, fontWeight: sortBy === k ? 800 : 600, color: sortBy === k ? C.text : C.light }}>{lb}</span>
              </div>
            ))}
            {dealsAvailable ? (
              <div onClick={() => onDeals && onDeals(!dealsOnly)} role="button" tabIndex={0} onKeyDown={KB_CLICK} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px", borderRadius: 10, cursor: "pointer" }}>
                <span style={{ width: 17, height: 17, borderRadius: 5, border: `2px solid ${dealsOnly ? C.accent : C.border}`, background: dealsOnly ? C.accent : "transparent", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#0D1117", fontSize: 11, fontWeight: 900 }}>{dealsOnly ? "\u2713" : ""}</span>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: C.light }}>Deals only</span>
              </div>
            ) : null}
            <div style={{ height: 1, background: C.border, margin: "8px 2px 10px" }} />
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "1px", color: C.muted, textTransform: "uppercase", padding: "0 8px 7px" }}>Search distance</div>
            <RadiusSlider mi={mi} max={60} onChange={onMi} where={where} />
            <div style={{ fontSize: 10.5, color: C.muted, padding: "7px 8px 2px", lineHeight: 1.4 }}>Widening past your current area pulls in fresh results automatically.</div>
          </div>
        </>
      )}
    </div>
  );
}

// v4.4: flat line nav icons in the Wayfind language — no emoji, no red heart. Each takes
// the active or inactive color so the bar stays on-brand and consistent at any state.
// NavIcon (category + nav line-icon set) now lives in components/kit.js so
// every surface shares one icon language — imported at the top of this file.

// v5.61 (audit P0): the sign-in wall shown when a signed-out visitor lands on
// a personal screen (Favorites / Itinerary). The screen content never renders
// behind it; the auth dialog auto-opens. Reuses the one auth source of truth
// (setAuthOpen) — no second auth system.
const AUTH_SCREENS = new Set(["saved", "itinerary"]);
function AuthWall({ label, onSignIn, detail, onBuildTrip }) {
  return (
    <div style={{ textAlign: "center", padding: "56px 24px", color: C.muted }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}><NavIcon name="saved" color={C.accent} size={40} /></div>
      <strong style={{ display: "block", color: C.text, fontSize: 17 }}>Sign in to view {label}</strong>
      <p style={{ fontSize: 13.5, color: C.muted, maxWidth: 320, margin: "8px auto 18px", lineHeight: 1.55 }}>{detail || "Sign in to save places, create lists, and plan trips. Your saves sync across all your devices."}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
        <button onClick={onSignIn} style={{ minHeight: 44, padding: "11px 22px", borderRadius: 12, background: C.accent, border: "none", color: "#0D1117", fontSize: 14.5, fontWeight: 800, cursor: "pointer" }}>Sign in</button>
        {onBuildTrip && (
          <button type="button" data-wf-authwall-build-trip="1" onClick={onBuildTrip} style={{ minHeight: 44, padding: "11px 18px", borderRadius: 12, background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.45)", color: C.accent, fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
            ✨ Build a trip with Wayfind
          </button>
        )}
      </div>
    </div>
  );
}

// Shared loading indicator. Keep it neutral: a loading state is structure, not
// a second brand impression competing with the header wordmark.
function Loader({ label, size, pad, sub }) {
  const blockSize = size || 26;
  return (
    <div role="status" aria-busy="true" style={{ display: "flex", alignItems: "center", gap: 10, padding: pad || "10px 2px", color: C.muted, fontSize: 13 }}>
      <div className="wf-sk" aria-hidden="true" style={{ width: blockSize, height: blockSize, borderRadius: 7, flex: "0 0 auto" }} />
      {(label || sub) && (
        <span>
          {label}
          {/* v5.32 (audit #2): intelligence is trustworthy when the user can
              see the inputs — the sub-line states the factors being applied. */}
          {sub && <span style={{ display: "block", fontSize: 11, color: C.muted, opacity: 0.85, marginTop: 2 }}>{sub}</span>}
        </span>
      )}
    </div>
  );
}



function Tag({ label, color, dim }) {
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 8,
      color: dim ? C.light : color,
      background: dim ? "transparent" : `${color}22`,
      border: dim ? `1px solid ${C.border}` : "none",
      textTransform: "capitalize", whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

// City-folder icon for the trip planner. Two-letter state code for now; this is
// the single swap point where an SVG state silhouette drops in later.
function StateBadge({ code, size }) {
  const sz = size || 48;
  const has = code && code.length === 2;
  return (
    <div style={{ width: sz, height: sz, borderRadius: sz > 34 ? 12 : 8, background: C.adim, border: `1px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {has
        ? <span style={{ fontSize: Math.round(sz * 0.36), fontWeight: 800, letterSpacing: "0.5px", color: C.accent }}>{code}</span>
        : <span style={{ fontSize: Math.round(sz * 0.42) }}>📍</span>}
    </div>
  );
}

// v6.65: PRICE_WORD used to be a local map here — {3:"Pricey", 4:"High-end"} —
// while lib/taste.js held a SECOND one saying {3:"Expensive", 4:"Very
// expensive"} for the same input. Two maps for one fact, allowed to drift, is
// all the $$$$/Moderate contradiction from the 07-09 audit ever was. The word
// now comes from lib/price, which is the only place a qualitative label may be
// derived. check-one-price-source.mjs fails the build if a second map appears.
const PRICE_WORD = { 1: priceWord(1), 2: priceWord(2), 3: priceWord(3), 4: priceWord(4) };
function PriceMeter({ level, word }) {
  if (level == null) return null;
  if (level === 0) return <span style={{ fontSize: 12, color: C.green, fontWeight: 700 }}>Free</span>;
  // v5.61 (audit P0): render the ACTUAL number of "$" (level 1-4), not a
  // fixed 4-glyph meter with the tier hidden in color — a black-box reviewer
  // (and a colorblind user) read the old meter as "$$$$" on every card,
  // including ones labeled "Inexpensive"/"Moderate".
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1, color: C.green }} aria-label={PRICE_WORD[level]}>{priceGlyphs(level)}</span>
      {word && <span style={{ fontSize: 12, color: C.light }}>{PRICE_WORD[level]}</span>}
    </span>
  );
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatEventDate(dateStr, timeStr) {
  const out = { mo: "", day: "", wd: "", time: "" };
  if (dateStr) {
    const p = dateStr.split("-");
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (!isNaN(d)) { out.mo = MO[d.getMonth()]; out.day = d.getDate(); out.wd = WD[d.getDay()]; }
  }
  if (timeStr) {
    const t = timeStr.split(":");
    let hr = Number(t[0]); const ap = hr >= 12 ? "PM" : "AM"; hr = hr % 12 || 12;
    out.time = `${hr}:${t[1]} ${ap}`;
  }
  return out;
}

// Compass label from degrees (direction the wind/waves come FROM).
function isBeach(p) {
  if (!p) return false;
  // v6.57: wf_things_to_do rows (ThingsToDoList) carry a verified `category`
  // straight from the ranking engine — trust it directly, no name-sniffing
  // needed (and no types[]/name is even guaranteed on that minimal object).
  if (p.category === "beach") return true;
  // v5.75 (accuracy): an override { noWater:true } stops an inland place named
  // "Beach ___" (e.g. "Beach Bum Burgers") from getting a surf/wind conditions
  // panel. A real beach TYPE still qualifies regardless of name.
  const _ov = Ranking.overrideFor ? Ranking.overrideFor(p) : null;
  const t = (((p.types || []).join(" ")) + " " + (p.type || "")).toLowerCase();
  if (t.includes("beach")) return true;
  if (_ov && _ov.noWater) return false;
  // A food/bar/shop named "Beach ___" is not a beach; require it not be a dining
  // or retail venue before trusting the name alone.
  const isVenue = /restaurant|food|cafe|coffee|bar|pub|brewery|store|shop|mall|market|bakery|deli/.test(t);
  const n = (p.name || "").toLowerCase();
  return !isVenue && n.includes("beach");
}
// v6.57: beach conditions for the detail sheet — wind/waves/water-temp + red
// tide from the shared server proxy (lib/marine.js's getBeachLiteConditions,
// the SAME endpoint the Best Beaches page's BeachLiveChips uses — one call
// instead of two raw client-side Open-Meteo hits, and it adds water temp +
// red tide for free), plus water quality (wf_beach_water) and a popularity
// read (wf_place_popularity_scored), both keyed by place_id alone so they
// still work when lat/lng aren't available (e.g. opened from ThingsToDoList,
// whose wf_things_to_do rows carry no coordinates). Every source fails soft.
async function loadBeachConditions(p) {
  const out = { wind: null, windDir: null, waveHeight: null, waterTemp: null, redTide: null, water: null, popularityPct: null };
  if (p && p.lat != null && p.lng != null) {
    try {
      const r = await fetch(`/api/beach/conditions?mode=lite&lat=${p.lat}&lng=${p.lng}`);
      const j = r.ok ? await r.json() : null;
      if (j && !j.none) {
        out.wind = j.windMph != null ? j.windMph : null;
        out.windDir = j.windDir || null; // already a compass label, e.g. "NE"
        out.waveHeight = j.waveHeightFt != null ? j.waveHeightFt : null; // already feet
        out.waterTemp = j.waterTempF != null ? j.waterTempF : null;
        out.redTide = j.redTide || null;
      }
    } catch {}
  }
  try {
    if (supabase && p && p.id) {
      const { data } = await supabase.from("wf_beach_water").select("result,advisory,sampled_at").eq("beach_place_id", p.id).limit(1);
      if (data && data[0]) out.water = data[0];
    }
  } catch {}
  try {
    if (supabase && p && p.id) {
      const { data } = await supabase.from("wf_place_popularity_scored").select("tier2_popularity").eq("place_id", p.id).limit(1);
      if (data && data[0]) out.popularityPct = data[0].tier2_popularity;
    }
  } catch {}
  return out;
}

// Ticketmaster segment and genre to a chip icon, short label, and accent color.
// iconName (v5.55 redesign) is the line-icon key for chrome (badges/section
// heads); the emoji stays as `icon` for the EventArt tile fallback, which is
// large decorative content, not chrome.
// v6.23 — comedy is frequently filed by providers under the "Arts & Theatre"
// segment with a non-"Comedy" genre, so it leaked into Theater. Detect it by
// genre OR an unambiguous stand-up NAME signal (comedian / stand-up / improv /
// "comedy club|night|tour"…) — deliberately NOT a bare "comedy" so a play like
// "The Comedy of Errors" stays Theater.
const COMEDY_NAME_RX = /\b(comedian|stand[- ]?up|improv|comedy (club|night|show|tour|jam|hour|festival|special|series)|live comedy|night of comedy|open mic|laugh(s| ?fest| ?factory))\b/i;
function eventSegmentMeta(seg, genre, name) {
  const s = (seg || "").toLowerCase();
  const g = (genre || "").toLowerCase();
  if (g.includes("comedy") || (name && COMEDY_NAME_RX.test(name))) return { icon: "😂", iconName: "smile", short: "Comedy", color: "#FBBF24" };
  if (s.includes("business")) return { icon: "💼", iconName: "ticket", short: "Business", color: "#A78BFA" };
  if (s.includes("music")) return { icon: "🎵", iconName: "music", short: "Concert", color: "#F472B6" };
  if (s.includes("sport")) return { icon: "⚾", iconName: "trophy", short: "Sports", color: "#38BDF8" };
  if (s.includes("arts") || s.includes("theatre") || s.includes("theater")) return { icon: "🎭", iconName: "masks", short: "Theater", color: "#FF8A3D" };
  if (s.includes("film")) return { icon: "🎬", iconName: "film", short: "Film", color: "#FBBF24" };
  if (s.includes("family")) return { icon: "👨‍👩‍👧", iconName: "users", short: "Family", color: "#22C55E" };
  if (!s || s.includes("misc") || s.includes("undefined") || s.includes("other")) return { icon: "🎪", iconName: "ticket", short: "Other", color: "#94A3B8" };
  return { icon: "🎪", iconName: "ticket", short: seg || "Other", color: "#94A3B8" };
}

// v6.14 — the Events tab's fixed buckets (owner direction): the marquee
// ticketed categories keep their names; everything else local/civic collapses
// into "Community" (library programs, markets, chair yoga, family days, film,
// etc.). Built on eventSegmentMeta so a non-ticketed civic event with no
// segment still lands in Community rather than a lonely one-off chip.
const EVENT_BUCKETS = [
  { key: "concerts", short: "Concerts", icon: "🎵", iconName: "music", color: "#F472B6" },
  { key: "comedy", short: "Comedy", icon: "😂", iconName: "smile", color: "#FBBF24" },
  { key: "theater", short: "Theater", icon: "🎭", iconName: "masks", color: "#FF8A3D" },
  { key: "sports", short: "Sports", icon: "⚾", iconName: "trophy", color: "#38BDF8" },
  { key: "community", short: "Community", icon: "🏘️", iconName: "users", color: "#22C55E" },
];
function eventBucket(e) {
  const seg = eventSegmentMeta(e && e.segment, e && e.genre, e && e.name).short;
  if (seg === "Business") return "business"; // v6.21 — a business's own calendar feed
  if (seg === "Comedy") return "comedy";
  if (seg === "Concert") return "concerts";
  if (seg === "Sports") return "sports";
  if (seg === "Theater") return "theater";
  return "community"; // Film, Family, Market, Other + every non-ticketed civic source
}

// v5.4: pick the moon image for the current phase; a clouded moon for overcast nights.
function moonImgName(date, cloudy) {
  if (cloudy) return "moon-cloud";
  const map = { "New moon": "moon-new", "Waxing crescent": "moon-waxing-crescent", "First quarter": "moon-first-quarter", "Waxing gibbous": "moon-waxing-gibbous", "Full moon": "moon-full", "Waning gibbous": "moon-waning-gibbous", "Last quarter": "moon-last-quarter", "Waning crescent": "moon-waning-crescent" };
  return map[moonPhase(date).name] || "moon-full";
}
// An honest heads-up derived only from the real numbers already fetched. Not an
// official alert; just a sensible tip when a condition crosses a threshold.
function uvLabel(uv) {
  if (uv == null) return "";
  if (uv >= 11) return "extreme";
  if (uv >= 8) return "very high";
  if (uv >= 6) return "high";
  if (uv >= 3) return "moderate";
  return "low";
}
function isNightNow(w) {
  if (!w) return false;
  const now = Date.now();
  return !!((w.sunsetMs && now > w.sunsetMs) || (w.sunriseMs && now < w.sunriseMs));
}
// v5.01 — severe-weather class for Florida reality: hurricane-force wind gets
// the cyclone, storm conditions with tropical-storm-force wind get the
// tornado/funnel warning icon. Derived from the live numbers, not guesses.
function severeIcon(w) {
  if (!w || w.wind == null) return null;
  if (w.wind >= 74) return "🌀";
  if (w.wind >= 58 && (w.img === "storm" || (w.rain != null && w.rain >= 60))) return "🌪️";
  return null;
}
// v5.01 — THE one truth rule for the CURRENT weather icon, every surface:
// the icon must match the sky right now. Severe wind overrides everything;
// night + clear/partly shows the real moon phase (never a sun after sunset);
// otherwise the condition icon. Header, hourly "Now" tile, and any future
// surface must call this — rendering weather.icon raw is a bug.
function wxIconNow(w) {
  try {
    if (!w) return "🌡️";
    const sev = severeIcon(w);
    if (sev) return sev;
    if (isNightNow(w)) { const im = w.img || ""; if (im === "sunny" || im === "partly") return moonPhase(new Date()).emoji; }
    return w.icon;
  } catch (e) { return (w && w.icon) || "🌡️"; }
}
function weatherAdvisory(w) {
  if (!w) return null;
  if (isNightNow(w)) {
    if (w.rain != null && w.rain >= 40) return { icon: "🌧️", text: "Storms possible tonight. Check radar before a drive, and lean toward covered spots." };
    if (w.feels != null && w.feels >= 88) return { icon: "🥵", text: "Warm, muggy night. Outdoor patios will feel hotter than the number suggests." };
    if (w.wind != null && w.wind >= 20) return { icon: "💨", text: "Breezy after dark. Rooftops and the water will feel gusty." };
    if (w.lo != null && w.lo <= 45) return { icon: "🧥", text: "Cooling off tonight. Grab a layer if you are heading out." };
    return null;
  }
  if (w.rain != null && w.rain >= 60) return { icon: "🌧️", text: "Showers likely today. Worth keeping an indoor backup in mind." };
  if (w.wind != null && w.wind >= 25) return { icon: "💨", text: "Breezy out there. Patios and the beach may be gusty." };
  if (w.uv != null && w.uv >= 8) return { icon: "🧴", text: "Very high UV today. Sunscreen if you'll be out a while." };
  if (w.hi != null && w.hi >= 95) return { icon: "🥵", text: "Hot one today. Hydrate and lean toward shade." };
  if (w.lo != null && w.lo <= 40) return { icon: "🧥", text: "Cool later on. Bring a layer if you're out tonight." };
  return null;
}
function wayfindWeatherTake(w) {
  if (!w) return null;
  const night = isNightNow(w);
  const stormy = (w.rain != null && w.rain >= 40) || w.wet;
  const muggy = (w.feels != null && w.feels >= 88) || (w.dew != null && w.dew >= 70);
  const windy = w.wind != null && w.wind >= 20;
  const hot = w.temp != null && w.temp >= 90;
  const cold = w.temp != null && w.temp <= 50;
  const good = [], avoid = [];
  if (stormy) { good.push("indoor dining", "covered patios", "short drives"); avoid.push("uncovered seating", "long walks", "the beach"); }
  else if (muggy || hot) { good.push("air-conditioned spots", "indoor dining", night ? "late patios" : "early or shaded seating"); avoid.push(night ? "stuffy rooms" : "midday sun", "long walks"); }
  else if (windy) { good.push("sheltered indoor spots", "covered patios"); avoid.push("rooftops", "the open beach"); }
  else if (cold) { good.push("cozy indoor spots", "heated patios"); avoid.push("long stretches outside"); }
  else { good.push("outdoor patios", night ? "rooftop bars" : "a walk", night ? "evening strolls" : "the beach"); }
  return { good: good.slice(0, 3), avoid: avoid.slice(0, 3), night };
}
// v4.8: one-line plain-language "why this, now" for a hero pick. Soft, honest claims only.
function whyNow(p) {
  if (!p) return "";
  let q = "A solid pick";
  if (p.rating != null && p.rating >= 4.6) q = "A local favorite";
  else if (p.rating != null && p.rating >= 4.3) q = "Highly rated";
  let prox = "";
  if (p.distMi != null) prox = p.distMi <= 1 ? " right by you" : p.distMi <= 6 ? " close to you" : " worth the short drive";
  return q + prox + ".";
}
function whatToWear(p, weather) {
  if (!p) return null;
  const t = ((p.type || "") + " " + (Array.isArray(p.types) ? p.types.join(" ") : "")).toLowerCase();
  const pn = p.priceNum;
  let dress;
  if (/beach|park|trail|outdoor|zoo|garden|hik/.test(t)) dress = "Casual and comfortable, with shoes you can walk in.";
  else if (pn === 4 || pn === 3) dress = "An upscale spot — smart casual to dressy fits the room.";
  else if (/bar|pub|brewery|club|night/.test(t)) dress = "Relaxed and casual fits the vibe.";
  else if (pn === 2) dress = "Smart casual is a safe call.";
  else dress = "Casual is fine here.";
  let wx = null;
  if (weather && weather.temp != null) {
    const temp = weather.temp;
    if (weather.wet) wx = `It's ${temp}° and ${(weather.label || "wet").toLowerCase()} out, so bring a layer or umbrella.`;
    else if (temp >= 88) wx = `It's hot at ${temp}°, so keep it light and breathable and bring water.`;
    else if (temp <= 55) wx = `It's chilly at ${temp}°, so layer up.`;
    else wx = `Comfortable ${temp}° out right now.`;
  }
  return { dress, wx };
}

// Category-aware version of the dress card. Keeps "what to wear" only where weather
// or vibe actually matters (beach, outdoor, nightlife). For food it returns a useful
// data-true line from price and meal type instead, since dress advice reads gimmicky
// for a restaurant. Granular Google attributes (groups, cuisine) are not in our data,
// so this stays honest rather than inventing "good for groups, burgers".
function placeVibe(p, weather) {
  if (!p) return null;
  const cat = primaryCategory(p);
  if (cat === "beach" || cat === "attractions" || cat === "nightlife") {
    const w = whatToWear(p, weather);
    return w ? { icon: "👕", title: "What to wear", body: w.dress + (w.wx ? " " + w.wx : "") } : null;
  }
  if (cat === "food") {
    const t = ((p.type || "") + " " + (Array.isArray(p.types) ? p.types.join(" ") : "")).toLowerCase();
    const pn = p.priceNum;
    let lead = "";
    if (/breakfast|brunch/.test(t)) lead = "Good for breakfast and brunch.";
    else if (/coffee|cafe/.test(t)) lead = "An easy spot for coffee and a casual sit.";
    else if (/bakery/.test(t)) lead = "A bakery, good for a quick grab or a treat.";
    else if (/ice_cream|dessert|gelato|frozen_yogurt/.test(t)) lead = "A dessert stop.";
    else if (/fast_food|meal_takeaway/.test(t)) lead = "Quick and casual.";
    else if (pn === 4) lead = "An upscale spot for a special-occasion meal.";
    else if (pn === 3) lead = "A nicer sit-down meal.";
    else if (pn === 2) lead = "An easy meal out.";
    else if (pn === 1) lead = "Casual and budget-friendly.";
    else if (p.rating != null && p.rating >= 4.5) lead = "A consistently well-loved local spot.";
    let extra = "";
    if (/breakfast|brunch|coffee|cafe|bakery|ice_cream|dessert/.test(t)) {
      if (pn === 4) extra = " On the upscale side.";
      else if (pn === 1) extra = " Easy on the wallet.";
    }
    const body = (lead + extra).trim();
    return body ? { icon: "🍽️", title: "Good to know", body } : null;
  }
  return null;
}

// Straight-line miles between two coords. Used to recompute distance from the
// user's real location when a place is opened from a flow that searched around a
// different point (e.g. an event venue searched near the event, not near you).
function miBetween(aLat, aLng, bLat, bLng) {
  if (aLat == null || aLng == null || bLat == null || bLng == null) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// Recompute open/closed from the stored hours at render time, so the badge is
// honest about *now* and not the moment we fetched. Falls back to the fetched
// snapshot when periods are unavailable, so it can never be worse than before.
// v6.31: liveOpen is now a thin alias over the shared businessStatus module —
// the SAME computation the map, detail sheet and every card use. It returns the
// live tri-state (true = open, false = closed, null = hours unavailable),
// computed from the venue's own hours + timezone, never a stale snapshot.
function liveOpen(p) {
  return isOpenNow(p);
}
function todayHours(extra) {
  const hrs = extra && Array.isArray(extra.hours) ? extra.hours : null;
  if (!hrs) return null;
  const wd = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date().getDay()];
  const line = hrs.find((h) => typeof h === "string" && h.indexOf(wd) === 0);
  if (!line) return null;
  const after = line.slice(line.indexOf(":") + 1).trim();
  return after || null;
}

// ─── Event tiles: control the frame ──────────────────────────────────────────
// Provider art is always the first choice. Branded category art is a fallback
// only when the upstream record has no image or the image cannot be loaded.
function eventUseImage(e) {
  if (!e || typeof e.image !== "string") return false;
  const image = e.image.trim();
  return image.length > 0 && (/^https?:\/\//i.test(image) || image.startsWith("/"));
}
// CTA matched to the event, not a blanket "Get tickets" on free community events.
function eventCTA(e) {
  const url = e && e.url ? String(e.url) : "";
  if (!url) return { show: false, label: "" };
  const u = url.toLowerCase();
  const src = (e.source || "").toLowerCase();
  const ticketHost = /ticketmaster|eventbrite|seatgeek|axs\.com|stubhub|ticketweb|etix|dice\.fm|tickets\./.test(u);
  // An affiliate-sold event names its merchant (lib/eventTicketDeals.js via
  // curatedToFeedEvent.ticketVia) so the reader knows where the tap lands.
  if (e.ticketVia) return { show: true, label: partnerTicketLabel(e.ticketVia, { product: e.ticketProduct, card: true }) };
  if (e.ticketed === true || ticketHost) return { show: true, label: "Get tickets ↗" };
  if (e.ticketed === false) return { show: true, label: "View details ↗" };
  if (src.includes("google") || u.includes("google.")) return { show: true, label: "View on Google ↗" };
  return { show: true, label: "View details ↗" };
}
// Trim trailing ", City, ST" / ", ST" noise so venues read cleanly on one line.
function cleanVenueName(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.replace(/,\s*[A-Za-z .'-]+,\s*[A-Z]{2}(\s+\d{5})?$/, "");
  s = s.replace(/,\s*[A-Z]{2}(\s+\d{5})?$/, "");
  return s.trim();
}
function normEvtKey(e) {
  const n = (e && e.name ? e.name : "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const v = (e && e.venue ? e.venue : "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return n + "|" + v;
}
// Collapse recurring events (same title + venue) into one card. When a single
// date is selected we keep them separate BY SHOWTIME — otherwise two distinct
// showtimes of one show at one venue on that day (e.g. Hamilton 2pm + 8pm) would
// collapse to one card and the later showing would vanish (B12). Without a date
// selected we merge across days and surface the day list.
function dedupeEvents(list, mergeDates) {
  const groups = new Map();
  (list || []).forEach((e) => {
    if (!e) return;
    const k = mergeDates ? normEvtKey(e) : normEvtKey(e) + "|" + (e.date || "") + "|" + (e.time || "");
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  });
  const out = [];
  groups.forEach((arr) => {
    const sorted = arr.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const rep = { ...sorted[0] };
    rep._dates = [...new Set(sorted.map((x) => x.date).filter(Boolean))];
    rep._days = [...new Set(sorted.map((x) => formatEventDate(x.date, x.time).wd).filter(Boolean))];
    out.push(rep);
  });
  out.sort((a, b) => ((a._dates && a._dates[0]) || a.date || "").localeCompare((b._dates && b._dates[0]) || b.date || ""));
  return out;
}
function recurrenceLabel(e) {
  const dates = (e && e._dates) || (e && e.date ? [e.date] : []);
  const days = (e && e._days) || [];
  if (!dates || dates.length <= 1) return null;
  if (days.length === 1) return days[0] + " · " + dates.length + " dates";
  if (days.length === 2) return days[0] + " & " + days[1];
  if (days.length === 3) return days.join(", ");
  return dates.length + " dates";
}
// Image area: real art only when trusted, otherwise a branded category tile.
// Richer category for the tile + badge. Ticketmaster segments are trusted as-is;
// generic "Event"/"Other" records get a category inferred from the title so the
// branded tile is on-theme (food, outdoors, nightlife) instead of all identical.
function eventCategory(e) {
  const seg = eventSegmentMeta(e && e.segment, e && e.genre, e && e.name);
  if (seg.short && seg.short !== "Other" && seg.short !== "Event") return seg;
  const t = ((e && e.name) || "").toLowerCase();
  const has = (re) => re.test(t);
  if (has(/\b(wine|beer|brewery|cocktail|happy hour|pub|tap ?room|tasting|spirits|nightlife|club|dj|martini)\b/)) return { icon: "🍷", iconName: "glass", short: "Nightlife", color: "#F472B6" };
  if (has(/\b(food|truck|taste|culinary|bbq|brunch|dinner|chef|eats|dining|feast|pizza|seafood)\b/)) return { icon: "🍔", iconName: "utensils", short: "Food", color: "#F97316" };
  if (has(/\b(trail|park|hike|outdoor|cleanup|clean-up|workday|garden|nature|beach|kayak|paddle|fishing)\b/)) return { icon: "🌳", iconName: "leaf", short: "Outdoors", color: "#22C55E" };
  if (has(/\b(market|farmers|craft|vendor|flea|bazaar|artisan|swap)\b/)) return { icon: "🛒", iconName: "cart", short: "Market", color: "#2DD4BF" };
  if (has(/\b(kids|family|children|child|story ?time|teen)\b/)) return { icon: "👪", iconName: "users", short: "Family", color: "#22C55E" };
  if (has(/\b(art|gallery|exhibit|paint|sculpt|museum|pottery)\b/)) return { icon: "🎨", iconName: "palette", short: "Arts", color: "#FF8A3D" };
  if (has(/\b(music|concert|live|band|jazz|acoustic|symphony|karaoke|open mic)\b/)) return { icon: "🎵", iconName: "music", short: "Live", color: "#F472B6" };
  if (has(/\b(run|race|5k|10k|marathon|sport|tournament|yoga|fitness|cycling|golf)\b/)) return { icon: "🏃", iconName: "activity", short: "Active", color: "#38BDF8" };
  return seg;
}
function EventHeroBg({ image: imageProp, acc, venue, near }) {
  // A Google venue photo (/api/photo) is never a bare <img> (404 without a credit surface): it goes
  // straight to the credited lane below, by the place id the URL already names.
  const proxyId = photoPlaceIdFromSrc(imageProp);
  const image = isApiPhotoSrc(imageProp) ? null : imageProp;
  // v2.4: an event with no usable image borrows its venue's own Google photo
  // (one findPlace call per unique venue, cached 7 days on-device). The clean
  // gradient is the last resort, not the default.
  const [bad, setBad] = useState(false);
  const [alt, setAlt] = useState(null); // null = not tried, "" = tried and none, url = venue photo
  const [altBy, setAltBy] = useState(null); // credit object for the live venue photo
  useEffect(() => {
    if (image && !bad) return;
    if ((!venue && !proxyId) || alt !== null) return;
    let off = false;
    // No on-device photo cache any more: the credited photo comes from the live
    // JSON endpoint (memoized per page session in lib/livePhoto), never stored.
    // Budget guardrail: at most 12 venue-photo lookups per device per day. Past
    // the cap we cache "none" and fall back to the gradient instead of spending.
    // The per-device 12/day lookup budget applies to every venue-photo buy, proxy id or not.
    try {
      const bk = "wf_evimg_budget_" + new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
      const n = parseInt(localStorage.getItem(bk) || "0", 10) || 0;
      if (n >= 12) { setAlt(""); return; }
      localStorage.setItem(bk, String(n + 1));
    } catch (e) {}
    (async () => {
      let url = "", credit = null;
      try {
        const pl = proxyId ? { id: proxyId } : await findPlace(venue, near);
        const live = pl && pl.id ? await fetchLivePhoto(pl.id) : null;
        if (live) { url = live.src; credit = liveCreditFor({ _live: live }, live.src); }
      } catch (e) {}
      try { logEventAnon("venue_photo_lookup", null, { venue: String(venue || "").slice(0, 60), hit: !!url }); } catch (e) {}
      if (!off) { setAlt(url); setAltBy(credit); }
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image, bad, venue, proxyId]);
  const usingAlt = !(image && !bad) && !!alt;
  const src = image && !bad ? image : (alt || "");
  if (src) {
    return (<>
      <img src={src} alt="" fetchPriority="high" decoding="async" draggable={false} onError={() => { if (image && !bad) setBad(true); else setAlt(""); }} onLoad={(ev) => { try { if (image && !bad) { const w = ev.target && ev.target.naturalWidth; if (w && w < 640) setBad(true); } } catch (e) {} }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      {usingAlt && altBy && <PhotoCredit onPhoto credit={altBy} />}
    </>);
  }
  return <div style={{ position: "absolute", inset: 0, background: `linear-gradient(135deg, ${acc}55 0%, #0D1117 100%)` }} />;
}

function Logo({ size = 26 }) {
  return (
    <svg width={size} height={Math.round((size * 124) / 96)} viewBox="0 0 96 124" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: "block" }}>
      <defs>
        <filter id="wfglow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#F97316" floodOpacity="0.5" />
        </filter>
      </defs>
      <g filter="url(#wfglow)">
        <path d="M48 5 C26 5 9 22 9 44 C9 70 48 118 48 118 C48 118 87 70 87 44 C87 22 70 5 48 5 Z" fill="#0D1117" stroke="#F97316" strokeWidth="2.5" />
        <rect x="31" y="32" width="34" height="18" rx="3" fill="#F97316" />
        <rect x="41" y="26" width="14" height="7" rx="2" fill="#F97316" />
        <rect x="36.5" y="37.5" width="7" height="8" rx="1.5" fill="#0D1117" />
        <rect x="52.5" y="37.5" width="7" height="8" rx="1.5" fill="#0D1117" />
        <rect x="34" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
        <rect x="45" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
        <rect x="56" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
      </g>
    </svg>
  );
}

function Critter({ size = 26 }) {
  return (
    <svg width={size} height={Math.round((size * 38) / 40)} viewBox="28 22 40 38" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: "block" }}>
      <rect x="31" y="32" width="34" height="18" rx="3" fill="#F97316" />
      <rect x="41" y="26" width="14" height="7" rx="2" fill="#F97316" />
      <rect x="36.5" y="37.5" width="7" height="8" rx="1.5" fill="#0D1117" />
      <rect x="52.5" y="37.5" width="7" height="8" rx="1.5" fill="#0D1117" />
      <rect x="34" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
      <rect x="45" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
      <rect x="56" y="50" width="6" height="6" rx="1.5" fill="#F97316" />
    </svg>
  );
}

class MapErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hit: false }; }
  static getDerivedStateFromError() { return { hit: true }; }
  componentDidCatch() {}
  render() { return this.state.hit ? null : this.props.children; }
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hit: false, err: "" }; }
  static getDerivedStateFromError(e) { return { hit: true, err: String((e && e.message) || e || "").slice(0, 160) }; }
  // Same two things app/components/RecoveryScreen.js does: hand a chunk
  // failure to the layout's reload-once rule (lib/chunkRecovery, through
  // window.__wfChunkRecover) and tag the event `chunk`, so the Command Center
  // can tell "a script did not arrive" from "we shipped a crash" (2026-10-27:
  // this boundary sent untagged events, so chunk timeouts paged as crashes).
  componentDidCatch(error) {
    try {
      if (typeof window === "undefined") return;
      let chunk = false;
      try { if (typeof window.__wfChunkRecover === "function") chunk = !!window.__wfChunkRecover(error); } catch (e) { /* best-effort */ }
      captureOrQueue(window, "app_error", { message: String(error && error.message || "").slice(0, 200), stack: String((error && error.stack) || "").split("\n").slice(0, 3).join(" | "), build: BUILD_ID, chunk });
    } catch (e) { /* best-effort */ }
  }
  render() {
    if (this.state.hit) {
      return (
        <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, background: C.bg, color: C.text, padding: 24, textAlign: "center" }}>
          <div style={{ animation: "wfbob 1.1s ease-in-out infinite", display: "flex" }}><Critter size={48} /></div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>That took a wrong turn</div>
          <div style={{ fontSize: 13.5, color: C.light, maxWidth: 280, lineHeight: 1.5 }}>Something hiccuped. Tap below to get back on track.</div>
          <button onClick={() => { this.setState({ hit: false }); try { window.location.reload(); } catch (e) {} }} style={{ marginTop: 4, padding: "11px 20px", background: C.accent, border: "none", borderRadius: 12, color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Reload Wayfind</button>
          {this.state.err ? <div style={{ fontSize: 10, color: C.muted, maxWidth: 300, lineHeight: 1.45, wordBreak: "break-word" }}>{BUILD_ID} · {this.state.err}</div> : null}
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Hook content engine ─────────────────────────────────────────────────────
// Generates provocative, data-driven hook cards from real place data.
// Every hook references an actual place — nothing is invented.
// Ordering for "top of <city>" lists. Prominence (quality x how many people
// actually showed up), NOT the displayed Wayfind Score — ranking Orlando by the
// displayed score alone puts escape rooms and a day spa above Magic Kingdom.
// See prominenceScore() in lib/google.js. Falls back to wfScore when a source
// has not supplied prominence.
const promOf = (p) => (p && p.wfProm != null ? p.wfProm : (p && p.wfScore != null ? p.wfScore : 0));

function generateHooks(places, locName) {
  if (!places || places.length < 4) return [];
  const city = (locName || "your area").split(",")[0];
  // v6.72: was a private 11/15/21 meal split. mealForHour is the shared one.
  const hour = siteHourFloat();
  const mealLabel = mealForHour(hour);
  const hooks = [];
  const byScore = [...places].sort((a, b) => promOf(b) - promOf(a));

  // LOCAL SOURCE — only places ≤15 miles. Used for city-specific hooks so "most
  // talked about in Parrish" can't pull Saint Pete (30 miles away).
  const LOCAL_MILES = 15;
  const local = places.filter((p) => p.distMi == null || p.distMi <= LOCAL_MILES);
  const localByScore = [...local].sort((a, b) => promOf(b) - promOf(a));

  // #1 — absolute best (local first, fall back to all)
  const best = localByScore[0] || byScore[0];
  if (best) hooks.push({
    id: "best", accent: "#FBBF24", emoji: "⭐", label: "#1 right now", highlightWord: "highest-rated",
    hook: `The highest-rated spot near you right now`,
    detail: `${best.name}${best.rating ? ` · ★${best.rating}` : ""}${best.reviews ? ` · ${best.reviews.toLocaleString()} reviews` : ""}`,
    cta: "See why →", action: { type: "detail", place: best },
  });

  // Hidden gem — high rating, low review count (local only — can't be a gem if it's far)
  const gems = local.filter((p) => p.rating >= 4.6 && p.reviews >= 40 && p.reviews < 350)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (gems[0]) hooks.push({
    id: "gem", accent: "#FF8A3D", emoji: "💎", label: "Hidden gem", highlightWord: "haven't found",
    hook: `The best ${mealLabel} spot in ${city} most people haven't found`,
    detail: `${gems[0].name} · ★${gems[0].rating} · only ${gems[0].reviews} reviews`,
    cta: "Show me →", action: { type: "detail", place: gems[0] },
  });

  // Skip this — low rated with enough reviews to trust. Local only.
  const duds = local.filter((p) => p.rating && p.rating < 3.9 && p.reviews && p.reviews >= 80)
    .sort((a, b) => (a.rating || 5) - (b.rating || 5));
  if (duds.length >= 1) hooks.push({
    id: "skip", accent: "#EF4444", emoji: "🚫", label: "Skip this", highlightWord: "waste",
    hook: `Don't waste your money here in ${city}`,
    detail: duds.slice(0, 2).map((p) => `${p.name} ★${p.rating}`).join("  ·  "),
    cta: "See who →", action: { type: "detail", place: duds[0] },
  });

  // Worth the drive — INTENTIONALLY uses far places (>14 miles). This is the only
  // hook type that should reference distant spots.
  const farBest = places.filter((p) => p.distMi != null && p.distMi > 14 && p.rating >= 4.5)
    .sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
  if (farBest[0]) hooks.push({
    id: "drive", accent: "#38BDF8", emoji: "🚗", label: "Worth the drive?", highlightWord: "drive",
    hook: "Worth the trip?",
    detail: `${farBest[0].name} · ★${farBest[0].rating}`,
    cta: "Decide →", action: { type: "detail", place: farBest[0] },
  });

  // Best value — cheap and good. Local only.
  const vals = local.filter((p) => p.rating >= 4.3 && p.priceNum != null && p.priceNum <= 1)
    .sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
  if (vals[0]) hooks.push({
    id: "value", accent: "#22C55E", emoji: "💰", label: "Best value", highlightWord: "won't break the bank",
    hook: `${vals[0].name} — top-rated ${mealLabel} that won't break the bank`,
    detail: `${vals[0].name} · ★${vals[0].rating} · ${vals[0].price || "$"}`,
    cta: "Show me →", action: { type: "experience", key: "value" },
  });

  // Open right now — local only (not "open right now 25 miles away")
  const openGreat = local.filter((p) => p.openNow === true && p.rating >= 4.4)
    .sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
  if (openGreat[0]) hooks.push({
    id: "open", accent: "#22C55E", emoji: "🟢", label: "Open right now", highlightWord: "worth the trip",
    hook: `Open right now and actually worth the trip`,
    detail: `${openGreat[0].name} · ★${openGreat[0].rating}`,
    cta: "Let's go →", action: { type: "detail", place: openGreat[0] },
  });

  // Most talked about — LOCAL ONLY. "Most talked about in Parrish" must be in Parrish.
  const talked = [...local].sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
  if (talked[0] && talked[0].reviews >= 100) hooks.push({
    id: "popular", accent: "#F472B6", emoji: "🔥", label: "Most talked about", highlightWord: "overrated",
    hook: `What's the most overrated spot in ${city}?`,
    detail: `${talked[0].name} · ${talked[0].reviews?.toLocaleString()} people weighed in · ★${talked[0].rating}`,
    cta: "Judge it →", action: { type: "detail", place: talked[0] },
  });

  // Local itinerary — local only for the food + nightlife chain
  const foodTop = localByScore.find((p) => (primaryCategory(p) || "") === "Food");
  const nightTop = localByScore.find((p) => (primaryCategory(p) || "") === "Nightlife");
  if (foodTop && nightTop) hooks.push({
    id: "itinerary", accent: "#F97316", emoji: "🗺️", label: "Tonight's plan", highlightWord: "decided",
    hook: `${foodTop.name} → ${nightTop.name}. Tonight, decided.`,
    detail: `${foodTop.name} for dinner → ${nightTop.name} for drinks`,
    cta: "See both →", action: { type: "detail", place: foodTop },
  });

  // Wayfind Picks — the flagship branded entry into the curated picks sheet.
  if (byScore.length >= 5) hooks.push({
    id: "top5", accent: "#F97316", emoji: "🧭", label: `Wayfind Picks · ${city}`, highlightWord: "#1",
    hook: `We ranked all of ${city}. Here's who's #1.`,
    detail: byScore.slice(0, 3).map((p) => p.name).join("  ·  "),
    theme: "best", placeId: byScore[0].id,
    themeTitle: `Wayfind Picks · Top 10 in ${city}`,
    themeBody: `The ten highest-scoring spots near you, ranked by the Wayfind Score, which weights each rating by how many people stand behind it. No ads, no paid placement, just what consistently earns it. Anything past 10 miles is flagged so you can weigh the drive.`,
    cta: "See the top 10 →", action: { type: "explore" },
  });

  // Late night bonus
  if (hour >= 21 || hour < 3) {
    const late = places.filter((p) => p.openNow === true).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
    if (late[0]) hooks.push({
      id: "latenight", accent: "#FF8A3D", emoji: "🌙", label: "Still open",
      hook: `Still open and still worth it tonight`,
      detail: `${late[0].name} · ★${late[0].rating}`,
      cta: "Head there →", action: { type: "detail", place: late[0] },
    });
  }

  // Shuffle so the order varies on each session
  for (let i = hooks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [hooks[i], hooks[j]] = [hooks[j], hooks[i]];
  }
  return hooks.slice(0, 8);
}

// ─── HooksBanner component ────────────────────────────────────────────────────
// Horizontal snap-scroll strip of AI-generated provocative hook cards.
// Each card has a like button. Tapping the card opens a themed detail sheet.
// Renders the hook text with one key word highlighted in the tile's accent color.
// This is what makes "What's the most overrated spot?" pop — "overrated" glows.
function renderHookText(text, highlightWord, color) {
  if (!highlightWord || !text) return <span>{text}</span>;
  const lw = highlightWord.toLowerCase();
  const ti = text.toLowerCase().indexOf(lw);
  if (ti === -1) return <span>{text}</span>;
  return (
    <>
      <span>{text.slice(0, ti)}</span>
      <span style={{ color, fontStyle: "italic" }}>{text.slice(ti, ti + highlightWord.length)}</span>
      <span>{text.slice(ti + highlightWord.length)}</span>
    </>
  );
}

// ─── HooksBanner component — magazine photo-card style ────────────────────────
// Each tile is a full photo background with dark overlay + bold editorial
// typography. The hook's accent word glows in the tile's color. Matches the
// visual style of premium discovery apps.
// The first screen must never look empty. Before v6.43 the "Happening near you"
// rail was gated on `suggested !== null` — a CLIENT-SIDE Google Places search —
// so on a throttled phone the whole area rendered NOTHING for ~6 seconds while
// the user stared at a blank feed. The rail no longer waits on Places: it shows
// this skeleton the moment the page paints, swaps to real events when they
// arrive, and Places results fill in independently afterwards.
//
// Geometry is reserved from the SAME constants the live rail uses (EV_HERO_H /
// EV_RAIL_MIN_H), so the skeleton -> events swap changes no layout and adds no
// CLS. The heading is real text, not a grey box, so the section announces what
// is coming instead of looking broken.
// v6.59: the orientation card is now a CONTROL. It promised "Wayfind ranks the
// local places worth your time" and then opened nothing — it was a plain
// <article> with no handler, the only card in the rail that did not go
// anywhere. onOpen routes it to /nearby, which is that promise made good: the
// general ranked list, no category filter.
//
// role/tabIndex/onKeyDown match the other interactive cards so the keyboard path
// is identical (test-card-a11y asserts the keyboard route to open a place).
// v8: HERO_ART_SIZES went with DiscoveryHeroCard. The rail tile carries its own
// sizes (lib/rails.js RAIL_ART_SIZES), mirroring --wf8-tw the same way this
// mirrored the hero width. The /brand/opt/hero-* derivatives are still used by
// the guides, culture and intent pages as their neutral hero.



// v6.94 — the Social Media Find hero slide, CONSOLIDATED (owner: "the social
// hero card [should be] the second hero card in the order... my problem
// right now... it defaults to one user"). Before this, videoHeroPlaces
// rendered ONE LocalPlanHeroCard PER matching place — in a metro where one
// creator (cindy.selects) has most of the curated spots, that meant several
// near-identical cards in a row, which read as "it's always the same
// person" even though the underlying library has 4 creators. This is now a
// single bespoke card (custom, not LocalPlanHeroCard — same pattern as the
// date-night/family slides below, which are also bespoke divs, not that
// shared component) at slide #2, carrying the real creator-pill overlay the
// owner asked to reuse from the sheet's own card design, and it always opens
// the location-organized browse view (setSocialFind({browse:true})) instead
// of one specific video — see lib/creatorVideos.js's spotsByCity().
// v6.95 (owner, with a photo): decorative background for the "not near you
// yet" state (the SocialFindHeroCard that carried it was removed in v8 — see
// this one asset doesn't carry the never-fabricate rule the FEATURED
// PLACE's own photo does. Licensed stock (Unsplash, Vitaly Gariev),
// supplied by the owner; see public/cards/README.md's naming convention.
const SOCIAL_FIND_TEASER_PHOTO = "/cards/social-find-teaser-vitaly-gariev-unsplash.jpg";


// v7.02 — THE EVENT CARD IS NOW THE PLACE CARD (owner, 2026-08-08, with a
// screenshot of the /best-of card: "this image is where the money is at...
// apply everything else towards that style... I want that image leveraged as
// the style for every card that we offer"). It renders through
// components/RailCard.js, which IS the .wf-place-card contract — rank chip,
// eyebrow, badge box, award band, chips, action row — so there is no second
// card language on this page to drift.
//
// WHAT AN EVENT HONESTLY CARRIES, AND WHAT IT DOES NOT.
//  • No Wayfind Score. Events are not rated places and one must never be
//    invented for them, so the badge box holds the WHEN badge instead — the
//    fact a reader actually acts on, in the same geometry.
//  • The award band is the URGENCY band, and only when it is TRUE: gold for
//    something starting today, silver tomorrow, bronze this weekend, nothing
//    at all after that. It is derived from eventWhenLabel (the one clock),
//    never from a claim about how good the event is — the app has no evidence
//    for that and does not pretend to.
//  • The chips are the event's real segment/genre plus a free-admission chip
//    only when the source says ticketed === false. Tapping one opens the
//    Events tab already filtered to that category, so a chip is a route, not
//    decoration.
//  • Save writes a real row (wf_saved_items, item_type "event") that shows up
//    on the Saved tab; Share is the existing share sheet; the thumbs feed
//    lib-local event preferences and a dislike genuinely removes the card.
//    Nothing here is a button that does nothing.
// Ticketmaster's `genre` is the specific read under the broad `segment` —
// "Baseball" under Sports, "Hip-Hop/Rap" under Music. It is the closest thing
// an event has to the place card's experience tags, and it is real provider
// data rather than something derived here. What it is NOT allowed to do is
// print noise: the feed carries "Miscellaneous" on 6 of 40 rows and the
// community sources pack several comma-separated programme names into one
// field. So: first clause only, junk values dropped, anything that just
// restates the segment dropped, and nothing truncated — a genre cut mid-word
// reads as a bug, so an over-long one is omitted instead.
const GENRE_JUNK = /^(miscellaneous|other|undefined|unknown|various|general)$/i;
function eventGenreLabel(e, seg) {
  const raw = String((e && e.genre) || "").split(",")[0].trim();
  if (!raw || raw.length > 22) return "";
  if (GENRE_JUNK.test(raw)) return "";
  if (seg && raw.toLowerCase() === String(seg.short || "").toLowerCase()) return "";
  return raw;
}

function EventRailCard({ event, rank, relativeLabel, saved, liked, disliked, onSave, onLike, onDislike, onCopied, onCategory, onLog = NOLOG, ticketSurface = "home_events" }) {
  if (!event || !event.dest) return null;
  const f = formatEventDate(event.date, event.time);
  const seg = eventSegmentMeta(event.segment, event.genre, event.name);
  const bucket = eventBucket(event);
  const internal = event.destKind === "internal";
  const href = internal ? event.dest : ticketUrl(event.dest, { surface: ticketSurface, contentId: event.id, offerId: event.id });
  const venue = cleanVenueName(event.venue) || event.city || "Nearby";
  // v6.99 (P1 speed): rail cards render the right-sized thumb the API now
  // ships (smallest 16:9 ≥ 320px); the 1024px pick stays hero-only.
  // 2026-10-08 (owner): no stock photo stands in for an event; a missing or
  // broken image shows the designed category tile (lib/eventPlaceholder.js).
  const railImage = eventUseImage(event) ? (event.thumb || event.image) : "";
  const placeholder = eventPlaceholder(bucket, event);
  const cta = eventCTA(event);
  const tix = internal && event.url ? ticketUrl(event.url, { surface: ticketSurface, contentId: event.id, offerId: event.id }) : null;
  const actionHref = tix || href;
  const ticketClick = railClickContext(actionHref, ticketSurface, event.id);
  // The badge: relative when the event is close enough that "Tonight" is more
  // useful than a date, otherwise the real date. Tone is read off the same
  // label — no separate clock, no second definition of "soon".
  const rel = relativeLabel || "";
  const relLower = rel.toLowerCase();
  const tone = /tonight|today|this morning|this afternoon/.test(relLower) ? "now" : relLower === "tomorrow" ? "soon" : "later";
  const when = {
    tone,
    label: rel ? rel.toUpperCase() : (f.wd || f.mo),
    value: f.time || (rel ? "" : f.mo + " " + f.day),
  };
  const awardTone = tone === "now" ? 1 : tone === "soon" ? 2 : relLower === "this weekend" ? 3 : null;
  const award = awardTone ? { tone: awardTone, icon: "🎟️", label: "Happening " + relLower } : null;
  const repeats = recurrenceLabel(event);
  // 2026-10-08 (owner): "not ticketed" is not evidence of free. The price line
  // is the shared card rule (lib/eventPriceFact.js), same words as the Events tab.
  const priceFact = eventPriceFact(event);
  // The Free chip only for plain free admission (not "· paid activities").
  const isFree = priceFact === "Free admission";
  const facts = [venue, priceFact, repeats].filter(Boolean);
  // The chips are ATTRIBUTES, never a second copy of the eyebrow. The first
  // pass shipped the segment in both places, so every card read "— THEATER ›"
  // above "🎭 Theater ›" — the same repeat-the-list's-own-name filler v6.88
  // deleted from the place card, reintroduced by hand. The eyebrow keeps the
  // segment; the chip carries the genre, which is the more specific thing the
  // provider actually told us (measured live on the Parrish feed: Baseball,
  // Hip-Hop/Rap, Alternative, Metal, Motorsports/Racing, Farmers market,
  // Heritage railroad). eventGenreChip() drops the junk values rather than
  // printing them.
  // …but a card with NO chip is worse than one that echoes its eyebrow. Seen
  // live on production right after the de-duplication shipped: Kevin Nealon
  // carries segment "Arts & Theatre" and genre "" from Ticketmaster, so the
  // chip row rendered empty and the card had a visible hole between the gold
  // band and the ticket CTA. About one event in five is in that state (2 of 40
  // with a blank genre, 6 more with "Miscellaneous"). So the segment is the
  // FALLBACK, not the default: the chip prefers the specific genre, and only
  // when the provider gave us nothing more specific does it fall back to the
  // category — which is then the most precise true thing we can say about the
  // event, not filler.
  const genre = eventGenreLabel(event, seg);
  const chips = [
    { key: genre ? "genre" : "segment", icon: seg.icon, label: genre || seg.short, onClick: onCategory ? () => onCategory(bucket) : null },
    isFree ? { key: "free", icon: "🆓", label: "Free admission" } : null,
  ].filter(Boolean).slice(0, 2);
  const shareEvent = () => {
    try { onLog("share", null, { id: event.id, kind: "event_card" }); } catch (e) {}
    // The venue's place id (when the event has one) lets Group Vote start on it.
    shareLink(event.name + " — Wayfind", href, onCopied, event.name + " at " + venue + ". Found on Wayfind.", null, { placeId: event.place_id || event.placeId || "" });
  };
  return (
    <RailCard
      photo={railImage}
      visitFacts={event.visitFacts || null}
      planningHref={internal ? event.dest : null}
      placeholder={placeholder}
      title={event.name}
      eyebrow={seg.short}
      onEyebrow={onCategory ? () => onCategory(bucket) : null}
      rank={rank}
      when={when}
      facts={facts}
      award={award}
      chips={chips}
      ariaLabel={event.name + " — " + when.label}
      href={href}
      external={!internal}
      onOpen={() => {
        try { onLog("event_open", null, { id: event.id, kind: event.destKind, src: "foryou_rail" }); } catch (e) {}
        if (typeof window === "undefined") return;
        if (internal) window.location.assign(href);
        else window.open(href, "_blank", "noopener");
      }}
      cta={{
        label: cta.show ? cta.label : "See event ↗",
        href: actionHref,
        external: !internal || !!tix,
        sponsored: !!event.ticketVia || !!ticketClick,
        disclose: !!ticketClick,
        commerce: ticketClick,
        onClick: () => { try { onLog("ticket", null, { src: "rail_card", id: event.id }); } catch (e) {} },
      }}
      saved={saved}
      liked={liked}
      disliked={disliked}
      onSave={onSave}
      onLike={onLike}
      onDislike={onDislike}
      onShare={shareEvent}
      actionItem={{ id: event.id, type: "event", title: event.name, image: railImage || null, url: href, provider: event.source || null }}
    />
  );
}

// v6.72 — converted from kit's app-chrome palette to the collection card
// language (design-system rollout §3a, owner directive 2026-07-31): every
// tile here navigates into a collection surface (RankedExperiencePage /
// CollectionHero), so the tile is the front door of a room it previously did
// not resemble — flat grey kit.C.card boxes next to the darker, subtler
// collection pages they open.
//
// Palette-only swap: first pass also pulled in RankedRow's full 17px/750 type
// scale and its trailing chevron, matching a single-column list row. In this
// 2-column grid that wrapped 5 of 8 labels to two lines and read crammed
// (owner review, live 390px screenshot, 2026-08-02) — a chevron eats ~24px of
// an already-narrow ~150px column, and RankedRow's larger type was sized for
// a full-width row, not a half-width tile. Reverted to the original 13px/700
// sizing (which never wrapped) and dropped the chevron: in a grid every tile
// is already an obviously tappable card, unlike a single-column list row
// where the chevron signals "this row goes somewhere." Only the palette
// moved. All eight handlers, the eatMetro fallback branch, the
// wf-discovery-grid / wf-discovery-link class hooks, and the 42px min height
// are unchanged.
//
// v6.60 (owner, live desktop screenshot review): converted the 2-column grid
// to a horizontal rail — same 8 tiles, same handlers, same card look (border,
// radius, background all unchanged), just laid out like the removed HeroRail /
// CreatorFinds instead of wrapping into rows. Position is UNCHANGED — this
// stays below BestNearby/CreatorFinds, per the v6.58 measured-bounce-rate
// decision a few hundred lines down (259 sessions, 84% bounce when taxonomy
// led the page); only the shape of this one component moved, not its place
// in the feed. The old wide-desktop rule in css.js that stripped the border
// and drew alternating list dividers (`.wf-discovery-grid{gap:0!important;
// border-top:...}` / `.wf-discovery-link{border:0!important;...nth-child...}`)
// existed only to make a 2-column grid readable at 800px+; a horizontal rail
// doesn't need it, so that rule is gone and every tile keeps its card border
// at every width, phone through wide desktop.
function DiscoveryMenu({ locName, onBest, onGems, onFamily, onMood, onTonight, onDrive, onBudget, onSurprise, eatMetro, onEat }) {
  return (
    <div style={{ marginBottom: 12 }}>
      {/* v7.17 (owner, 2026-08-12): "give it a more appropriate name for the
          list — make it like a one-word hook that is engaging, explains what it
          is, and sells the reason why the user should go into it."

          The rail shipped NAMELESS. Eight unlabelled pills sitting directly
          under the six-category icon row read as a second, redundant taxonomy
          strip — the same shape, one row down — rather than as eight
          hand-built lists that each answer a different question. A name is the
          cheapest thing that tells them apart.

          "Shortcuts" is the mechanism, stated plainly: a fast path PAST the
          feed, not another way to filter it. The subline carries the payoff
          ("ready-made") because a one-word title cannot sell on its own.

          COPY AND A HEADING ONLY. The eight tiles, all nine handlers, the
          eatMetro fallback branch, the wf-discovery-grid/wf-discovery-link
          class hooks and the v6.65 mood-pill styling are byte-identical, and
          the render site in the feed ({!browseCat && discoveryMenu}) is
          untouched — that literal, and its single-call-site count, is what
          check-home-answer-first pins. */}
      <div style={{ padding: "0 4px 8px" }}>
        <div style={{ fontSize: 15.5, fontWeight: 800, letterSpacing: "-.2px", lineHeight: 1.15, color: C.text }}>Shortcuts</div>
        <div style={{ marginTop: 3, fontSize: 12, fontWeight: 600, lineHeight: 1.4, color: "#8C97A8" }}>Tap one and skip straight to a ready-made list near you.</div>
      </div>
      <div className="wf-discovery-grid" style={{ display: "flex", gap: 9, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x proximity", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", paddingBottom: 4 }}>
      {/* v7.18 (owner, 2026-08-12): "on the name of these buttons we have not
          updated them — I need a witty, clever ONE WORD to describe what the
          user will get."

          Every old label named the MECHANISM ("Pick your mood", "What are you
          feeling?", "Big fun, small budget"). Eight of those, all sentence
          length, in a horizontal scroller is a wall of text you skim past — and
          two of them ("Pick your mood" / "What are you feeling?") were close
          enough to read as the same chip twice. One word each names the PAYOFF,
          fits ~6 chips on screen at 390px instead of 3, and makes the rail
          scannable in one pass. Owner picked this set from three.

          THE FOURTH ELEMENT IS THE ARIA LABEL, not decoration. A one-word
          visible label is thin for a screen reader ("Top" — top what?), so each
          chip carries the full descriptive phrase as aria-label, including the
          resolved city on the first one. That is also why `locName` is still a
          prop: the personalisation moved from the visible label to the
          accessible name, it was not dropped.

          TELEMETRY IS DELIBERATELY UNCHANGED. logEvent still sends the ORIGINAL
          `tile` strings so the existing discovery_tile funnels keep their
          history across this rename; the new visible word rides along as
          `chip`. Renaming the event key to match the UI would have silently
          split every dashboard at this commit. */}
      {[
        ["sparkles", "Top", onBest, "Best of " + (locName ? locName.split(",")[0] : "your area")],
        ["gem", "Hidden", onGems, "Hidden gems near you"],
        // v6.70 — the cuisine chooser replaces "Family favorites" here, per spec.
        // It falls back to Family favorites when no cuisine sheet serves this
        // location: the sheet exists only for the three metros with real food
        // inventory (Tampa 296, Manatee-Sarasota 261, Orlando 243; every other
        // metro is at exactly 40, which is a seed). Routing a Miami user to
        // Orlando's chip list would show them counts for restaurants 200 miles
        // away — the same category of lie as widening a radius to pad a list.
        eatMetro ? ["utensils", "Cravings", onEat, "Pick your mood — food by craving"] : ["users", "Family", onFamily, "Family favorites near you"],
        // "What are you feeling?" lives here now instead of auto-opening over the
        // page. Date night is not lost: it is already a hero card on this very
        // screen (datenight_hero_open), so the menu slot was doubling up while
        // the mood sheet had no home but an interruption.
        ["sparkles", "Mood", onMood, "What are you feeling? Pick a mood"],
        ["ticket", "Tonight", onTonight, "Perfect for tonight"],
        ["car", "Drive", onDrive, "Worth the drive"],
        ["wallet", "Bargains", onBudget, "Big fun, small budget"],
        ["dice", "Lunch in My City", onSurprise, "Reveal one standout lunch near you"],
  // v6.65 (owner, 2026-08-08: "i asked for image one menu to be
  // combined with image 2 — i want it to be the same style as image 2").
  // Image 2 is BestNearby's mood row ("Right now / Date night / Family /
  // Hidden gems"), so these tiles now use that row's EXACT pill
  // treatment: same #121A23 fill, same hairline border, same radius,
  // same 700 weight, sized to their own label instead of a fixed 176px
  // card.
  //
  // THE ICON CHIP IS GONE, deliberately. v6.62 read "incorporate this
  // rail with the mood rail" as "borrow its colour", and put a warm
  // gradient chip behind each glyph. That was the wrong read — the mood
  // pills carry no icon at all, and a chip is exactly the "button feel"
  // the owner rejected on the category row the same day. Matching the
  // style means matching it, not quoting it.
  //
  // The gradient stays reserved for SELECTED state on the mood row,
  // which is the one thing that must not become ambient: eight tiles
  // wearing the active treatment would read as eight things switched on.
      ].map(([ic, lbl, go, full]) => (
        <button className="wf-discovery-link" key={lbl} onClick={go} aria-label={full || lbl} title={full || lbl} style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", minHeight: CHIP.h, padding: "0 16px", borderRadius: CHIP.radius, background: CHIP.bg, border: CHIP.border, color: CHIP.text, fontSize: CHIP.size, fontWeight: CHIP.weight, whiteSpace: "nowrap", cursor: "pointer", scrollSnapAlign: "start" }}>
          {lbl}
        </button>
      ))}
      </div>
    </div>
  );
}

function HooksBanner({ hooks, likedIds, totalLiked, onOpen, onLike, allPlaces, isDesktop }) {
  if (!hooks || hooks.length === 0) return null;
  const shown = hooks.slice(0, 5); // show the spread of hooks, stacked full-width on mobile
  const liked = likedIds || new Set();
  // Build a place lookup so each tile can show its place's real photo
  const placeMap = {};
  (allPlaces || []).forEach((p) => { if (p && p.id) placeMap[p.id] = p; });

  return (
    <div style={{ margin: "0 -12px 14px", paddingLeft: 12 }}>
      {totalLiked > 0 && (
        <div style={{ fontSize: 12, fontWeight: 700, color: C.accent, marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
          <span>❤️</span>
          <span>{totalLiked} tip{totalLiked === 1 ? "" : "s"} saved</span>
        </div>
      )}
      <div className="wf-hooks" style={{ gap: 12, paddingBottom: 4, WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
        {shown.map((h) => {
          const isLiked = liked.has(h.id);
          const acc = h.accent || C.accent;
          const place = placeMap[h.placeId];
          const photo = place && place.photo;
          return (
            <div
              key={h.id}
              className="wf-hook-card"
              onClick={() => onOpen && onOpen(h)}
              style={{
                flexShrink: 0,
                scrollSnapAlign: "start", borderRadius: 18,
                overflow: "hidden", position: "relative", cursor: "pointer",
                boxShadow: isLiked ? `0 0 0 2.5px ${acc}, 0 8px 28px rgba(0,0,0,.5)` : "0 4px 20px rgba(0,0,0,.4)",
              }}
            >
              {/* Background: place photo or rich gradient fallback */}
              {photo
                ? <CardPhoto src={photo} alt="" decoding="async" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }} />
                : <div style={{ position: "absolute", inset: 0, background: `linear-gradient(135deg, ${acc}50 0%, #0D1117 100%)` }} />
              }
              {/* Cinematic dark overlay — lighter at top, very dark at bottom */}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.18) 0%, rgba(0,0,0,.55) 45%, rgba(0,0,0,.88) 100%)" }} />
              {/* Subtle accent glow in the corner */}
              <div style={{ position: "absolute", bottom: 0, right: 0, width: 120, height: 120, background: `radial-gradient(circle at bottom right, ${acc}30 0%, transparent 65%)`, pointerEvents: "none" }} />

              {/* ── Top row: badge label + like button ── */}
              <div style={{ position: "absolute", top: 12, left: 12, right: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "rgba(0,0,0,.6)", border: `1px solid ${acc}70`, borderRadius: 999, padding: "4px 10px", backdropFilter: "blur(4px)" }}>
                  <span style={{ fontSize: 11 }}>{h.emoji}</span>
                  <span style={{ fontSize: 9, fontWeight: 800, color: acc, textTransform: "uppercase", letterSpacing: "0.8px" }}>{h.label}</span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); onLike && onLike(h.id); }}
                  style={{ width: 30, height: 30, borderRadius: "50%", background: isLiked ? acc : "rgba(0,0,0,.55)", border: `1.5px solid ${isLiked ? acc : "rgba(255,255,255,.35)"}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", color: "#fff" }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill={isLiked ? "#fff" : "none"} stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20 C12 20 4 14.6 4 9.2 C4 6.4 6.1 4.3 8.6 4.3 C10.3 4.3 11.5 5.4 12 6.5 C12.5 5.4 13.7 4.3 15.4 4.3 C17.9 4.3 20 6.4 20 9.2 C20 14.6 12 20 12 20 Z" /></svg>
                </button>
              </div>

              {/* ── Bottom: hook text + detail + CTA ── */}
              <div onClick={() => onOpen && onOpen(h)} role="button" tabIndex={0} onKeyDown={KB_CLICK} aria-label={`Open ${h.name || h.title || "place"}`} style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "10px 12px 13px" }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: "#fff", lineHeight: 1.25, marginBottom: 7, textShadow: "0 1px 6px rgba(0,0,0,.7)", letterSpacing: "-0.2px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {renderHookText(h.hook, h.highlightWord, acc)}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,.6)", lineHeight: 1.3, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {h.detail}
                  </div>
                  <div style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 800, color: "#fff", background: acc, borderRadius: 999, padding: "5px 12px" }}>
                    {h.cta || "See more →"}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div style={{ flexShrink: 0, width: 4 }} />
      </div>
    </div>
  );
}

// Compute the list of real places a hook represents (same logic the detail
// sheet uses), so a card's heart can save the full list to Favorites.
// ─── AI copy hygiene + relevance ─────────────────────────────────────────────
// AI-written hooks and blurbs sometimes return markdown (the prompt asks for
// "bold" sentences). Strip it so no raw **text** ever reaches the UI.
function stripMd(s) {
  if (typeof s !== "string" || !s) return s;
  return s
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
function stripMdMap(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const out = {};
  for (const k in obj) {
    const v = obj[k];
    // v6.87: a CARD_SUMMARY entry is { card_line_1, card_line_2 }, not a bare
    // string — strip markdown from each line rather than skipping the whole
    // (now-object) value, which is what a plain stripMd(v) would silently do.
    out[k] = v && typeof v === "object"
      ? { ...v, card_line_1: stripMd(v.card_line_1), card_line_2: stripMd(v.card_line_2) }
      : stripMd(v);
  }
  return out;
}
// Strip markdown from every text field of an AI hook. (CTA + color systematizing
// is intentionally handled separately.)
function normalizeHook(h) {
  if (!h) return h;
  return { ...h, hook: stripMd(h.hook), detail: stripMd(h.detail), themeTitle: stripMd(h.themeTitle), themeBody: stripMd(h.themeBody), highlightWord: stripMd(h.highlightWord) };
}
// Picks actually related to a debated place: same dessert/food subtype first,
// then same category, then fill. Keeps an ice-cream debate from listing museums.
// v4.9: honest "could be a better fit" — same-category places that beat the one
// being viewed on a concrete axis (open, rating, distance, price, proof). Returns
// [{ p, reasons }]; empty when nothing genuinely beats the current pick.
function betterAlternatives(current, pool, n) {
  if (!current) return [];
  const cat = primaryCategory(current);
  const curR = current.rating != null ? current.rating : 0;
  const curD = current.distMi;
  const curRev = current.reviews != null ? current.reviews : 0;
  const curP = current.priceNum;
  const curOpen = current.openNow;
  const seen = new Set([current.id]);
  const out = [];
  (pool || []).forEach((p) => {
    if (!p || !p.id || seen.has(p.id)) return;
    if (cat && primaryCategory(p) !== cat) return;
    seen.add(p.id);
    const reasons = [];
    let edge = 0;
    if (p.openNow === true && curOpen === false) { reasons.push("open now"); edge += 4; }
    if (p.rating != null && p.rating >= curR + 0.2 && (p.reviews || 0) >= 25) { reasons.push("rated higher at " + p.rating + "★"); edge += 3; }
    if (curD != null && p.distMi != null && p.distMi <= curD - 2) { reasons.push("closer to the search area"); edge += 3; }
    if (curP != null && p.priceNum != null && p.priceNum < curP && (p.rating || 0) >= curR - 0.2) { reasons.push("more affordable"); edge += 1; }
    if ((p.reviews || 0) >= curRev * 2 && (p.reviews || 0) >= 300 && (p.rating || 0) >= curR - 0.1) { reasons.push("more reviewed, " + p.reviews.toLocaleString()); edge += 1; }
    if (reasons.length) {
      let kf = "";
      try { const dk = experienceBadges(p, null, 3).map((b) => b.key).filter((k) => !["localfav", "gem", "value", "bestof"].includes(k)); if (dk.length) { const lab = EXPERIENCES[dk[0]] && EXPERIENCES[dk[0]].label ? EXPERIENCES[dk[0]].label.toLowerCase() : ""; if (lab) kf = "known for " + lab; } } catch (e) {}
      out.push({ p, reasons: reasons.slice(0, 2), knownFor: kf, edge: edge + ((p.wfScore || 0) / 1000) });
    }
  });
  out.sort((a, b) => b.edge - a.edge);
  return out.slice(0, n || 3);
}
// v6.25: "More like this" — rank loaded places by how much they share the
// subject's experience: same broad category, overlapping experience tags,
// matching cuisine, similar price and venue feel. A traits-based proxy for
// "same vibe" using data already on hand (no extra API calls). The deep,
// review-reading, search-everywhere version is a separate grounded pipeline.
function similarPlaces(pool, seed, n, badgesOf) {
  if (!seed) return [];
  const sBadges = badgesOf ? badgesOf(seed) : new Set();
  const sCat = primaryCategory(seed);
  const sCuisine = Dining.cuisineLabel(seed);
  const sPrice = seed.priceNum;
  let sLean = null; try { sLean = Ranking.venueLean(seed); } catch (e) {}
  const scored = [];
  // v4.15: tours, parks, and spas never cross-match. primaryCategory buckets
  // all of "Activities" together, which is how a park ended up as "more like"
  // a tiki cruise. Identity is the finer, trustworthy signal.
  const sId = Tags.resolveIdentity(Tags.placeIdentityTypes(seed.types || [], seed.primaryType || seed.primary_type));
  for (const c of (pool || [])) {
    if (!c || c.id === seed.id) continue;
    if (primaryCategory(c) !== sCat) continue;
    if (sId === "museum" && isMuseumRetailPlace(c)) continue;
    const cId = Tags.resolveIdentity(Tags.placeIdentityTypes(c.types || [], c.primaryType || c.primary_type));
    if (sId !== cId && (sId === "tour" || cId === "tour" || sId === "park" || cId === "park" || sId === "spa" || cId === "spa")) continue;
    const cBadges = badgesOf ? badgesOf(c) : new Set();
    let shared = 0; sBadges.forEach((k) => { if (cBadges.has(k)) shared++; });
    const cCuisine = Dining.cuisineLabel(c);
    const cuisineMatch = !!(sCuisine && cCuisine === sCuisine);
    if (shared === 0 && !cuisineMatch) continue;
    let score = shared * 3;
    if (cuisineMatch) score += 2.5;
    if (sPrice != null && c.priceNum != null && Math.abs(c.priceNum - sPrice) <= 1) score += 1;
    let cLean = null; try { cLean = Ranking.venueLean(c); } catch (e) {}
    if (sLean && cLean === sLean) score += 1;
    score += Math.min(1.5, (c.wfScore || 0) / 100);
    scored.push({ p: c, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const identity = makePhysicalPlaceIdentity(seed);
  return scored.filter(({ p }) => identity.keep(p)).slice(0, n).map(({ p }) => p);
}

// v4.15 — Culture card: what this destination is known for. Editorial content
// from lib/culture.js; "do" items link out through the affiliate experience
// search when a partner PID exists. Collapsed by default, expands in place.
function relatedPicks(allSrc, subject, n) {
  if (!subject) return [];
  const subCat = primaryCategory(subject) || "";
  const subName = ("" + (subject.name || "")).toLowerCase();
  const subType = ("" + (subject.type || "")).toLowerCase();
  const DESSERT = /ice ?cream|gelato|dessert|frozen yogurt|froyo|creamery|custard|donut|doughnut|bakery|cupcake|candy|chocolate|sweets/;
  const isDessert = DESSERT.test(subName) || DESSERT.test(subType);
  const pool = (allSrc || []).filter((p) => p && p.id && p.id !== subject.id);
  let tier1 = [];
  if (isDessert) tier1 = pool.filter((p) => DESSERT.test(("" + (p.name || "")).toLowerCase()) || DESSERT.test(("" + (p.type || "")).toLowerCase()));
  const t1 = new Set(tier1.map((p) => p.id));
  const sameCat = subCat ? pool.filter((p) => (primaryCategory(p) || "") === subCat && !t1.has(p.id)) : [];
  tier1.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  sameCat.sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
  let result = [subject, ...tier1, ...sameCat];
  if (result.length < n) {
    const have = new Set(result.map((p) => p.id));
    const fill = [...pool].sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).filter((p) => !have.has(p.id));
    result = [...result, ...fill];
  }
  return result.slice(0, n);
}

function placesForHook(hook, allSrc) {
  const theme = (hook && hook.theme) || "best";
  const primaryId = hook && hook.placeId;
  const byScore = [...allSrc].sort((a, b) => promOf(b) - promOf(a));
  let out = [];
  if (theme === "top5" || theme === "best") out = (hook && hook._ctx) ? Ranking.rankByConditions(allSrc, hook._ctx).slice(0, 10) : byScore.slice(0, 10);
  else if (theme === "gem") {
    out = allSrc.filter((p) => p.rating >= 4.4 && p.reviews >= 15 && p.reviews < 450).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 5);
    const pri = allSrc.find((x) => x.id === primaryId);
    if (pri && !out.find((p) => p.id === pri.id)) out = [pri, ...out].slice(0, 5);
  } else if (theme === "skip") out = allSrc.filter((p) => p.rating && p.rating < 3.9 && p.reviews >= 50).sort((a, b) => (a.rating || 5) - (b.rating || 5)).slice(0, 4);
  else if (theme === "value") out = allSrc.filter((p) => p.rating >= 4.2 && (p.priceNum === 1 || p.priceNum === 0)).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 5);
  else if (theme === "open") out = allSrc.filter((p) => p.openNow === true).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 5);
  else if (theme === "popular" || theme === "overrated") { const pri = allSrc.find((x) => x.id === primaryId); out = pri ? relatedPicks(allSrc, pri, 5) : [...allSrc].sort((a, b) => (b.reviews || 0) - (a.reviews || 0)).slice(0, 5); }
  else if (theme === "drive") out = allSrc.filter((p) => p.distMi != null && p.distMi > 12 && p.rating >= 4.4).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 3);
  else if (theme === "itinerary") {
    const food = allSrc.filter((p) => (primaryCategory(p) || "") === "Food").sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 2);
    const night = allSrc.filter((p) => (primaryCategory(p) || "") === "Nightlife").sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 2);
    out = [...food, ...night];
  } else if (theme === "latenight") out = allSrc.filter((p) => p.openNow === true).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 5);
  else if (EXPERIENCES[theme]) {
    const e = EXPERIENCES[theme];
    const m = (p) => { if (e.filter) { try { return !!e.filter(p); } catch (er) { return false; } } try { return experienceBadges(p, null, 99).some((b) => b.key === theme); } catch (er) { return false; } };
    out = allSrc.filter(m).sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0)).slice(0, 8);
    const pri = allSrc.find((x) => x.id === primaryId);
    if (pri && !out.find((p) => p.id === pri.id)) out = [pri, ...out].slice(0, 8);
  }
  else {
    const pri = allSrc.find((x) => x.id === primaryId);
    out = pri ? [pri, ...byScore.filter((p) => p.id !== pri.id).slice(0, 4)] : byScore.slice(0, 5);
  }
  // v5.8: strictly nearest first within every hook list, so the closest spots lead.
  // Places with no known distance fall to the end. The theme still chooses the set
  // (Top 5 stays the top 5, gems stay gems); this only changes the order.
  out = out.slice().sort((a, b) => ((a && a.distMi != null) ? a.distMi : Infinity) - ((b && b.distMi != null) ? b.distMi : Infinity));
  // v5.7 trust fix: the card headlines one specific place (hook.placeId). Always keep
  // that exact place at the front of the opened list, so tapping a card never lands on
  // a list that is missing the very spot it was recommending.
  if (primaryId) {
    const pri = allSrc.find((x) => x.id === primaryId);
    if (pri) out = [pri, ...out.filter((p) => p && p.id !== pri.id)];
  }
  return out;
}

// ─── Single full-width editorial hook card, for weaving into the feed ─────────
// v6.5: short, punchy, data-true one-liner for a hook card subtitle. Each signal
// bucket holds several lines, and one is chosen deterministically from the place id
// so the same place always reads the same, but two similar places never repeat.
function wittyLine(p) {
  if (!p) return "";
  const r = p.rating, n = p.reviews || 0, d = p.distMi, pr = p.priceNum;
  let seed = 0; const s = String(p.id || p.name || "");
  for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
  const pick = (arr) => arr[seed % arr.length];
  if (r != null && r >= 4.7 && n >= 500) return pick([
    "A near perfect score, earned the hard way", "Thousands rave, and they are not wrong",
    "The kind of rating that is no accident", "Sets the bar the others chase",
  ]);
  if (r != null && r >= 4.6 && n >= 150) return pick([
    "Quietly excellent, loudly loved", "Punches above its review count",
    "A local secret not staying secret", "Rated like a place twice its size",
  ]);
  if (r != null && r >= 4.4 && n > 0 && n < 150) return pick([
    "A small gem before everyone finds it", "Under the radar, over delivers",
    "Few reviews, all of them glowing", "The kind of find you brag about",
  ]);
  if (pr != null && pr <= 1 && r != null && r >= 4.2) return pick([
    "Great taste, gentle on the wallet", "Cheap to walk in, hard to forget",
    "Proof that good is not pricey",
  ]);
  if (pr != null && pr >= 3 && r != null && r >= 4.4) return pick([
    "Worth the splurge, by the reviews", "A treat yourself kind of night",
    "Pricey, and they still come back",
  ]);
  if (n >= 3000) return pick([
    "The one the whole town has tried", "Everybody has a story about this place",
    "Famous for a reason, clearly",
  ]);
  if (d != null && d <= 2) return pick([
    "Practically around the corner", "Close enough to walk off dinner", "Right in your backyard",
  ]);
  if (d != null && d > 10 && r != null && r >= 4.4) return pick([
    "Far enough to feel like a trip", "The drive is part of the reward", "Worth pointing the car at",
  ]);
  if (r != null && r >= 4.2) return pick([
    "Solid pick, no asterisks", "Consistently gets it right", "A safe bet that still surprises",
  ]);
  return pick([
    "Worth a closer look", "Might be your next regular", "One to keep on the list",
  ]);
}
// v6.6: a calm, specific, COMPLETE one-liner for a place card. No city names (so it
// can never contradict the active search), no hype, always reflects open/closed,
// kept short enough to fit one line without truncation. Lightly varied by place id.
function calmReason(p) {
  if (!p) return "";
  const r = p.rating, n = p.reviews || 0, d = p.distMi, open = liveOpen(p);
  let seed = 0; const s = String(p.id || p.name || "");
  for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
  const pick = (arr) => arr[seed % arr.length];
  let lead;
  if (r != null && r >= 4.6 && n >= 300) lead = pick(["Highly rated, thousands of reviews", "Top rated, loved by thousands"]);
  else if (r != null && r >= 4.5 && n >= 100) lead = pick(["Highly rated with strong reviews", "Consistently rated, well reviewed"]);
  else if (r != null && r >= 4.4 && n > 0 && n < 100) lead = pick(["A quiet, well rated find", "An under the radar favorite"]);
  else if (r != null && r >= 4.2) lead = pick(["A solid, well rated pick", "A dependable nearby pick"]);
  else if (n >= 1500) lead = pick(["A popular local spot", "A well known local spot"]);
  else lead = pick(["Worth a closer look", "One to consider nearby"]);
  if (open === true) return lead + ", open now";
  if (open === false && p.nextOpen && p.nextOpen.today && p.nextOpen.label) return lead + ", " + p.nextOpen.label.replace(/^Opens/i, "opens");
  if (open === false) return lead + ", closed now";
  if (d != null && d > 10) return lead + ", worth the drive";
  return lead;
}
// v6.8: read what KIND of place this is from its Google types and name. Used by the
// reason engine so a museum, a preserve, a bridge and a restaurant each read differently.
function placeKind(p) {
  // v5.75 (accuracy): a manual override pins the kind and can hard-disable the
  // name-based "waterfront" read (lib/placeOverrides.js).
  const _ov = Ranking.overrideFor ? Ranking.overrideFor(p) : null;
  if (_ov && _ov.kind) return _ov.kind;
  const ts = ((p.types || []).join(" ") + " " + (p.type || "")).toLowerCase();
  const nm = (p.name || "").toLowerCase();
  const has = (arr) => arr.some((k) => ts.includes(k));
  const named = (arr) => arr.some((k) => nm.includes(k));
  if (has(["museum", "art_gallery"]) || named(["museum", " gallery"])) return "museum";
  if (has(["aquarium", "zoo"]) || named(["aquarium", "zoo"])) return "wildlife";
  if (has(["amusement_park", "theme_park", "water_park", "bowling_alley", "movie_theater"]) || named(["arcade"])) return "entertainment";
  if (named(["skyway", "overlook", "lookout", "lighthouse", "observation"])) return "scenic";
  if (has(["beach"])) return "beach";
  if (has(["national_park", "state_park", "_park", "natural_feature", "botanical_garden", "campground"]) || (p.types || []).includes("park") || named(["preserve", "trailhead"])) return "nature";
  if (has(["historical_landmark", "historical"]) || named(["memorial", "fort ", "historic "])) return "landmark";
  // v5.75 (accuracy): dining venues are classified by TYPE before any name-based
  // "waterfront" read, so a restaurant/bar/cafe is NEVER asserted to have a water
  // view just because its NAME contains bay/pier/marina/river (the "Oar & Iron" /
  // "Pieroguys Pierogies" class). A genuinely waterfront dining spot is pinned via
  // lib/placeOverrides.js { kind: "waterfront" }.
  if (has(["night_club", "bar", "pub", "brewery"])) return "bar";
  if (has(["cafe", "coffee_shop", "bakery"]) || named(["coffee", "cafe", "espresso", "roasters"])) return "cafe";
  if (has(["restaurant", "food", "meal_"])) return "restaurant";
  if (has(["lodging", "hotel", "resort"])) return "hotel";
  if (has(["store", "shopping_mall", "market"])) return "shopping";
  // Water-word NAME only classifies a place we could not otherwise type — a
  // generic attraction actually named for the water it sits on — and never when
  // an override says noWater. " pier" was dropped (matched "pierogies").
  if (!(_ov && _ov.noWater) && named(["waterfront", "riverfront", "bayfront", "riverwalk", "marina", " wharf", "on the river", "on the bay"])) return "waterfront";
  // v6.44 (owner: "I'm sure someone offers that escape room affiliation — let's
  // make sure we're doing the work for the user and getting us paid").
  // An escape room / mini-golf / karting / axe-throwing / laser-tag venue
  // carries Google types `tourist_attraction, point_of_interest, establishment`
  // (sometimes `amusement_center`) and matched NO branch above, so it fell
  // through to "generic". "generic" closes THREE independent gates at once —
  // the sheet's Viator fetch effect, BOOKABLE_KINDS in components/BookingCTA,
  // and the sheet's tours list — so a 26,000-review, 10.0-scored attraction
  // showed no bookable inventory at all, while Aff.isTicketyPlace() said yes
  // the whole time. That asymmetry was the bug.
  //
  // This branch is deliberately LAST: every museum / park / beach / landmark /
  // restaurant / bar / hotel / shopping / waterfront read above still wins, so
  // it can only reclassify what was already about to be discarded as generic.
  // It returns "entertainment" rather than a new kind on purpose — that kind is
  // already the bookable one for exactly this inventory, so the four coupled
  // gate lists stay byte-identical and test-sheet-booking.mjs stays green.
  if (has(["tourist_attraction", "amusement_center"]) || named(["escape room", "escape game", "mini golf", "miniature golf", "go kart", "go-kart", "karting", "axe throw", "trampoline", "laser tag", "topgolf", "top golf", "indoor skydiv"])) return "entertainment";
  return "generic";
}
// The global "why this pick" engine. Specific, varied and honest: it weighs the place
// kind, its standing on the list (rank, and what it edges out the next pick on), and the
// live context (weather, time of day). Deterministic per place so it never flickers.
function pickReason(p, ctx) {
  if (!p) return "";
  ctx = ctx || {};
  const w = ctx.weather, compact = !!ctx.compact;
  const rk = ctx.rank || 0;
  const wet = !!(w && (w.wet || (w.rain != null && w.rain >= 50)));
  const nice = !!(w && !wet && w.temp != null && w.temp >= 60 && w.temp <= 92);
  let kind = placeKind(p);
  const r = p.rating, n = p.reviews || 0;
  let seed = 0; const sid = String(p.id || p.name || "");
  for (let i = 0; i < sid.length; i++) seed = (seed * 31 + sid.charCodeAt(i)) >>> 0;
  const vary = (arr) => arr[(seed + rk) % arr.length];
  // Best-for verdict + a real "skip if", per kind. Repeat-prone kinds carry
  // variants, and the pick is seeded by place + rank, so two same-kind cards
  // on one list never read identically.
  const V = {
    museum:        [["a culture stop when you have an hour or two", "you want quick or outdoorsy"]],
    wildlife:      [["a few hours with kids, rain or shine", "you want nightlife or a fast bite"]],
    entertainment: [["groups or a rainy-day activity", "you want food, drinks, or a quiet local spot"], ["burning real energy with a crew", "you want low-key or cheap"]],
    scenic:        [["a view, a photo, or a sunset", "you need a meal or an indoor plan"], ["the photo stop of the day", "you are racing the clock"]],
    beach:         [["a beach day when the weather holds", "you want indoors or a quick stop"]],
    nature:        [["fresh air and a walk", "the weather is bad or you are short on time"], ["stretching your legs outdoors", "you need shade or AC today"], ["an easy outdoor reset", "you want food or nightlife instead"]],
    landmark:      [["a bit of history on the way", "you want to sit and eat"]],
    waterfront:    [["a relaxed meal with a water view", "you want quick or budget"], ["water-view dining at a slower pace", "you are grabbing and going"]],
    bar:           [["a night of drinks with some energy", "you want daytime or food first"], ["drinks-first plans", "you are hungry more than thirsty"]],
    cafe:          [["coffee and a slow sit", "you want a full meal or a night out"]],
    restaurant:    [["a well-rated sit-down", "you want quiet or upscale"], ["a proper meal worth the stop", "you want fast or cheap"], ["the food-first pick here", "you want a scene more than a kitchen"]],
    hotel:         [["a comfortable base near everything", "you are not staying over"]],
    shopping:      [["a browse when you have time", "you want a quick in and out"]],
    generic:       [["a dependable stop close by", "you came out for something specific"], ["a quick nearby stop locals rate well", "you already have your heart set elsewhere"]],
  };
  // v4.40: a place shown inside a food list (breakfast/lunch/dinner) must never be
  // described with bar/nightlife copy just because Google also tags it "bar".
  // Restaurants with full bars (PIER 22, Sofra) were getting "a night of drinks"
  // on a lunch card, which reads as broken. In a food context, bar -> restaurant.
  if (ctx.foodContext && kind === "bar") kind = "restaurant";
  const _isPark = /theme_park|amusement/.test((((p && p.types) || []).join(" ") + " " + ((p && p.name) || "")).toLowerCase());
  const PK = [["a full-day park plan with the crew", "you only have a couple of hours"], ["the marquee day out around here", "you want cheap, quick, or quiet"], ["thrill rides and full-scale spectacle", "you want a slow, quiet day"], ["the big-ticket day that anchors a trip", "you are watching the budget"]];
  const pair = (kind === "entertainment" && _isPark) ? vary(PK) : vary(V[kind] || V.generic); const good = pair[0], skip = pair[1];
  if (compact) return "Best for " + good + ".";
  const sig = [];
  if (r != null && r >= 4.6 && n >= 500) sig.push(vary([r + "★ across " + n.toLocaleString() + " reviews", n.toLocaleString() + " reviews deep", r + "★ and " + n.toLocaleString() + " people agree"]));
  else if (r != null && r >= 4.5) sig.push(vary([r + "★ rated", "locals rate it " + r + "★", r + "★ and consistent"]));
  else if (r != null) sig.push(r + "★");
  if (p.openNow === true) sig.push("open now");
  if (kind === "entertainment" || (p.labels || []).includes("Good for groups")) sig.push("group-friendly");
  const sigStr = sig.length ? sig.slice(0, 3).join(", ") : "close by and worth a look";
  const _cap = good.charAt(0).toUpperCase() + good.slice(1);
  const _fmt = (seed + rk * 7) % 3;
  let line = _fmt === 1 ? (_cap + " — " + sigStr + ". Pass if " + skip + ".") : _fmt === 2 ? ("Go for " + good + " (" + sigStr + "). Skip it if " + skip + ".") : ("Best for " + good + ": " + sigStr + ". Skip it if " + skip + ".");
  if (wet && ["nature", "beach", "scenic", "waterfront"].includes(kind)) line = vary(["Weather is iffy for this today. ", "Rain could get in the way today. ", "Check the sky before this one. "]) + line;
  else if (nice && ["nature", "beach", "scenic", "waterfront"].includes(kind)) line = line.replace("Skip it if", "Good weather to go — skip it if");
  return line;
}
function whyFirst(p, list) {
  if (!p || !Array.isArray(list) || list.length < 2) return "";
  const others = list.filter((x) => x && x.id !== p.id);
  const maxR = Math.max(0, ...others.map((x) => x.rating || 0));
  const maxN = Math.max(0, ...others.map((x) => x.reviews || 0));
  const topRated = p.rating && p.rating >= maxR;
  const topReviewed = p.reviews && p.reviews >= maxN;
  let lead;
  if (topRated && topReviewed) lead = "the safest crowd-pleaser here";
  else if (topReviewed) lead = "the most-proven pick here";
  else if (topRated) lead = "the highest rated of the bunch";
  else lead = "the strongest all-round pick here";
  const sig = [];
  if ((p.reviews || 0) >= 500) sig.push("the deepest review base on this list");
  else if (p.rating != null) sig.push(p.rating + "★");
  let out = "Ranked #1 — " + lead;
  if (sig.length) out += ": " + sig.slice(0, 3).join(", ");
  out += ".";
  const kind = placeKind(p);
  const caveat = { entertainment: "food, drinks, or a quiet local spot", restaurant: "quiet or upscale", bar: "daytime or food first", cafe: "a full meal or a night out", waterfront: "quick or budget", nature: "an indoor plan", beach: "an indoor plan", scenic: "a meal or indoor plan", museum: "quick or outdoorsy", shopping: "a fast in and out", hotel: "a day-trip spot", wildlife: "nightlife or a fast bite" }[kind];
  if (caveat) out += " Not the move if you want " + caveat + ".";
  return out;
}
// One distinct, engaging, place-specific headline per experience theme, so no
// two hero cards ever read alike. Claims stay true: the rating is real and the
// angle matches what the theme means. Returns a unique hook, subtitle, CTA, and
// the word to highlight in the theme color.
function themedHook(key, p) {
  const n = (p && p.name) || "This spot";
  const r = (p && p.rating != null) ? p.rating : null;
  const rs = r != null ? r + "★" : "";
  switch (key) {
    case "bestof": return { hook: n + " is one of the local institutions people here name among the best.", sub: "A Best of Sarasota pick", cta: "See the Best of Sarasota →", hl: "the best" };
    case "localfav": return { hook: r != null ? n + " is a " + rs + " local favorite people keep coming back to." : n + " is a local favorite people keep coming back to.", sub: "A spot the neighborhood claims as its own", cta: "See local favorites →", hl: r != null ? rs : "favorite" };
    case "gem": return { hook: r != null ? n + " is the " + rs + " gem most people walk right past." : n + " is the gem most people walk right past.", sub: "Quietly excellent, not yet crowded", cta: "See hidden gems →", hl: "gem" };
    case "value": return { hook: r != null ? n + " is " + rs + " and still won't break the bank." : n + " won't break the bank.", sub: "Genuinely good, genuinely affordable", cta: "See great value →", hl: r != null ? rs : "bank" };
    case "waterfront": return { hook: n + " puts you at a table with the water in view.", sub: "Worth it for the seat by the water", cta: "See waterfront spots →", hl: "water" };
    case "livemusic": return { hook: n + " gives the night a live soundtrack.", sub: "Where the music plays", cta: "See live music →", hl: "live" };
    case "family": return { hook: n + " keeps the kids happy and the grownups too.", sub: "Easy with the whole crew", cta: "See family spots →", hl: "kids" };
    case "romantic": return { hook: n + " sets the table for date night.", sub: "Low light, good wine, a table for two", cta: "See date night spots →", hl: "date night" };
    case "breakfast": return { hook: r != null ? n + " is the " + rs + " reason to wake up early." : n + " is the reason to wake up early.", sub: "Breakfast and brunch done right", cta: "See breakfast spots →", hl: r != null ? rs : "early" };
    case "coffee": return { hook: r != null ? n + " pours a " + rs + " cup worth the stop." : n + " pours a cup worth the stop.", sub: "Where the morning starts", cta: "See cafes →", hl: r != null ? rs : "cup" };
    case "instagram": return { hook: n + " is the shot worth stopping for.", sub: "Bring the camera", cta: "See photo spots →", hl: "shot" };
    case "rooftop": return { hook: n + " takes the night up to the roof.", sub: "Drinks with a view from up top", cta: "See rooftop spots →", hl: "roof" };
    case "outdoor": return { hook: n + " gives you a table in the open air.", sub: "Patios and courtyards worth sitting out for", cta: "See outdoor spots →", hl: "open air" };
    case "beer": return { hook: n + " pours a proper cold one.", sub: "Cold taps and a good pour", cta: "See breweries →", hl: "cold" };
    case "cocktails": return { hook: n + " makes a drink with real care.", sub: "Proper cocktails, made right", cta: "See cocktail bars →", hl: "drink" };
    default: return { hook: r != null ? n + " is a " + rs + " spot worth your time." : n + " is worth your time.", sub: r != null ? rs + " and nearby" : "Worth a look", cta: "See the list →", hl: r != null ? rs : "" };
  }
}

function HookSolo({ h, place, liked, onOpen, onLike, onShare, collage, hideLike, hideShare, extra }) {
  const userDistance = usePlaceDistance(place);
  if (!h) return null;
  const acc = h.accent || C.accent;
  const photo = place && ((place.photos && place.photos[0]) || place.photo);
  const tiles = (collage || []).filter(Boolean).slice(0, 4);
  const _gseed = String(h.id || h.label || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const _glow = [{ p: { bottom: 0, right: 0 }, at: "bottom right" }, { p: { top: 0, left: 0 }, at: "top left" }, { p: { top: 0, right: 0 }, at: "top right" }, { p: { bottom: 0, left: 0 }, at: "bottom left" }][_gseed % 4];
  return (
    <div onClick={() => onOpen && onOpen(h)} role="button" tabIndex={0} onKeyDown={KB_CLICK} aria-label={`Open ${h.name || h.title || "place"}`} style={{ position: "relative", height: 163, borderRadius: 18, overflow: "hidden", marginBottom: 14, cursor: "pointer", boxShadow: liked ? `0 0 0 2.5px ${acc}, 0 8px 28px rgba(0,0,0,.5)` : "0 4px 20px rgba(0,0,0,.4)" }}>
      {h.brand
        ? <div style={{ position: "absolute", inset: 0, background: `linear-gradient(140deg, ${acc} 0%, ${acc}A6 34%, #0D1117 100%)` }}><svg width="190" height="190" viewBox="0 0 24 24" fill="#fff" style={{ position: "absolute", right: -26, bottom: -32, opacity: 0.12 }}><path fillRule="evenodd" clipRule="evenodd" d="M12 2C7.58 2 4 5.58 4 10c0 5.25 6.94 11.4 7.24 11.66a1.15 1.15 0 0 0 1.52 0C13.06 21.4 20 15.25 20 10c0-4.42-3.58-8-8-8Zm0 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" /></svg></div>
        : tiles.length >= 2
        ? <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", gap: 1.5 }}>{tiles.map((src, i) => <div key={i} style={{ position: "relative", minWidth: 0, minHeight: 0, overflow: "hidden" }}><CardPhoto src={src} alt="" compact decoding="async" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }} /></div>)}</div>
        : photo
        ? <CardPhoto src={photo} alt="" decoding="async" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }} />
        : <div style={{ position: "absolute", inset: 0, background: `linear-gradient(135deg, ${acc}50 0%, #0D1117 100%)` }} />}
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, transparent 12%, ${acc}26 100%), linear-gradient(180deg, rgba(13,17,23,.32) 0%, rgba(13,17,23,.7) 38%, rgba(13,17,23,.93) 66%, #0D1117 100%)` }} />
      <div style={{ position: "absolute", ..._glow.p, width: 140, height: 140, background: `radial-gradient(circle at ${_glow.at}, ${acc}26 0%, transparent 65%)`, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 12, left: 12, right: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "rgba(0,0,0,.55)", border: `1px solid ${acc}66`, borderRadius: 999, padding: "4px 10px", backdropFilter: "blur(4px)" }}>
            <span style={{ fontSize: 11 }}>{h.emoji}</span>
            <span style={{ fontSize: 9, fontWeight: 800, color: acc, textTransform: "uppercase", letterSpacing: "0.8px" }}>{h.label}</span>
          </div>
          {userDistance != null && (
            <div style={{ display: "inline-flex", alignItems: "center", background: "rgba(0,0,0,.55)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 999, padding: "4px 9px", backdropFilter: "blur(4px)" }}>
              <span style={{ fontSize: 9.5, fontWeight: 800, color: "rgba(255,255,255,.85)" }}>{userDistance.toFixed(1)} mi</span>
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {!hideShare && (
          <button onClick={(e) => { e.stopPropagation(); onShare && onShare(h, place); }} aria-label="Share" style={{ width: 27, height: 27, borderRadius: "50%", background: "rgba(0,0,0,.32)", border: "1px solid rgba(255,255,255,.22)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", color: "rgba(255,255,255,.85)" }}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7" /></svg></button>
          )}
          {!hideLike && (
          <button onClick={(e) => { e.stopPropagation(); onLike && onLike(h.id); }} aria-label="Save" style={{ width: 27, height: 27, borderRadius: "50%", background: liked ? acc : "rgba(0,0,0,.32)", border: `1px solid ${liked ? acc : "rgba(255,255,255,.22)"}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", color: "#fff" }}><svg width="14" height="14" viewBox="0 0 24 24" fill={liked ? "#fff" : "none"} stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20 C12 20 4 14.6 4 9.2 C4 6.4 6.1 4.3 8.6 4.3 C10.3 4.3 11.5 5.4 12 6.5 C12.5 5.4 13.7 4.3 15.4 4.3 C17.9 4.3 20 6.4 20 9.2 C20 14.6 12 20 12 20 Z" /></svg></button>
          )}
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "10px 13px 12px" }}>
        <div style={{ fontSize: 17.5, fontWeight: 800, color: "#fff", lineHeight: 1.16, marginBottom: 3, letterSpacing: "-0.3px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{renderHookText(h.hook, h.highlightWord, acc)}</div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,.9)", lineHeight: 1.3, marginBottom: 9, display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{h.subtitle || wittyLine(place) || h.detail}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", fontSize: 12.5, fontWeight: 800, color: "#fff", background: acc, borderRadius: 999, padding: "7px 15px" }}>{h.cta || "See more →"}</span>
          {h.metaLine && <span style={{ display: "inline-flex", alignItems: "center", fontSize: 11, fontWeight: 800, color: "#fff", background: "rgba(0,0,0,.5)", border: "1px solid rgba(255,255,255,.28)", borderRadius: 999, padding: "5px 11px", backdropFilter: "blur(4px)" }}>{h.metaLine}</span>}
        </div>
      </div>
      {extra ? <div style={{ position: "relative", marginTop: 11 }}>{extra}</div> : null}
    </div>
  );
}

// ─── Worth the Drive? widget ─────────────────────────────────────────────────
// Interactive voting widget — shows on detail sheets for far-away places or
// when the user came from a "Worth the drive?" hook. Captures yes/no, then
// reveals the live community tally.

// 2026-09-23 — pulled out of the inv=1 fetch's inline `.map()` so the "Wayfind
// 5 more spots" continuation fetch (below, inside PageInner) maps a later
// server page IDENTICALLY to the first one, rather than carrying a second,
// driftable copy of the same row->card shape. Pure; a row already in the
// app's own shape (has `name`, no `displayName`) passes through unchanged.

// 2026-09-23 (fix round, item 1) — THE ONE "Wayfind 5 more spots" control
// definition. It used to render only inside the Food/category list
// (exploreList); the main category browse surface (the browseCat view.map
// block below) printed "That's all N spots" even when the server said
// hasMore, which rows 401+ made false. Extracted here so BOTH surfaces render
// the SAME component — one definition, two mount points — instead of a second
// copy of the button drifting from the first. scripts/check-food-list-
// continuation.mjs's "exactly one definition" assertion is written against
// this declaration.
function MoreSpotsButton({ onClick }) {
  return (
    <div style={{ padding: "2px 2px 10px" }}>
      <div style={{ height: 1, background: C.border, margin: "0 0 12px" }} />
      <button onClick={onClick} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 50, borderRadius: 14, border: "none", background: "linear-gradient(180deg, #FB923C 0%, #F97316 52%, #EA580C 100%)", color: "#fff", fontSize: 14.5, fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 14px rgba(249,115,22,.4)" }}>
        Wayfind 5 more spots
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block" }}><path d="M5 12h13M13 6l6 6-6 6" /></svg>
      </button>
      <div style={{ textAlign: "center", fontSize: 11.5, color: C.muted, marginTop: 9 }}>More spots worth your time nearby</div>
    </div>
  );
}

function PageInner({ initialEvents = null, localEditGuides = null, thisWeekEvents = null, thisWeekGuide = null, railMenu = null, initialPlaceId = null, initialPlaceAction = null, heading = null, cityLinks = null, newsletterSlot = null, groupVoteEnabled = false }) {
  const [supabaseReady, setSupabaseReady] = useState(false);
  // PERF 2026-09-08: Supabase is not part of the homepage eager graph. Load it
  // after hydration, then rerun only effects whose dependency lists were
  // mechanically amended below because their callbacks actually read it.
  useEffect(() => {
    let active = true;
    let retryTimer = null;
    const loadSupabase = () => {
      getSupabase().then((client) => {
        if (!active) return;
        supabase = client;
        if (client) setSupabaseReady(true);
      }).catch(() => {
        if (active) retryTimer = setTimeout(loadSupabase, 1200);
      });
    };
    loadSupabase();
    return () => { active = false; if (retryTimer) clearTimeout(retryTimer); };
  }, []);
  const [screen, setScreen] = useState("suggested");
  const [cat, setCat] = useState(MAP_DEFAULT_CATEGORY);
  const [wxOpen, setWxOpen] = useState(false); // header weather forecast wheel
  // v8.2 — the lab's Shortcuts panel (body.scopen .scpanel). The shortcut row
  // is the SAME <DiscoveryMenu> that used to sit in the feed; the nav item
  // just decides whether it is on screen.
  const [navShortcuts, setNavShortcuts] = useState(false);
  const destsRef = useRef(null);
  useEdgeFade(destsRef);
  // The search scope. It selects the BROWSE CATEGORY the page is showing —
  // the same state the six tabs beside it write — so the control does exactly
  // what the tabs do, in the compact shape a phone can hold. It is not given a
  // second, invented meaning: submitSearch takes a query string and nothing
  // else, and a dropdown that claimed to narrow a search it cannot reach would
  // be the mismatched control AGENTS.md §12 bans.
  const [scopeOpen, setScopeOpen] = useState(false);
  // v8.14 — the location control's recency list (see the wf_recent_locs
  // writer beside wf_center). Hydrated once from storage; the writer keeps it
  // current afterwards.
  const [recentLocs, setRecentLocs] = useState([]);
  const recentLocsRef = useRef([]);
  useEffect(() => {
    // v8.46 — hydrate through the pairing law and REWRITE what survives, so a
    // corrupt row already on a reader's device (the owner had one) disappears
    // on their next load instead of waiting for a tap that would re-break the
    // page. Rows we hold no city pin for pass untouched — this law only
    // discards pairs it can actually prove wrong.
    try {
      const raw = localStorage.getItem("wf_recent_locs");
      if (raw) {
        const all = JSON.parse(raw) || [];
        const clean = validatedRecentLocations(all);
        recentLocsRef.current = clean;
        setRecentLocs(clean);
        if (clean.length !== (Array.isArray(all) ? all.length : 0)) localStorage.setItem("wf_recent_locs", JSON.stringify(clean));
      }
    } catch (e) {}
  }, []);
  // v8.4 — which nav tab has its sub-chip tray open. Separate from
  // browseCat on purpose: opening a tray is not yet a filter, and closing
  // one must not clear a filter the reader already applied.
  const [navOpenCat, setNavOpenCat] = useState(null);
  const GIVEAWAY = { start: new Date(2026, 6, 3), end: new Date(2026, 9, 31, 23, 59, 59) };
  const [gwPop, setGwPop] = useState(false); // v4.28: giveaway is a timed popup, not a feed card
  // v5.37 prompt coordinator (July 2026 audit, Phase 5). One interruptive
  // surface per SESSION, full stop. dialogOpenRef mirrors every overlay's
  // state (kept in sync by an effect further down, after those states are
  // declared); wf_interrupted is the session-wide claim; wf_value_seen is
  // set once the visitor has actually gotten something out of Wayfind
  // (results rendered or a place opened) — the giveaway never fires before
  // it, and never in the same session as onboarding.
  const dialogOpenRef = useRef(false);
  // v8.14 / v8.28: when /p/{id} was entered from a same-origin surface
  // (rail, homepage, guide, intent), the first detail-close Back leaves the
  // place route entirely instead of trapping the reader on /p/{id} with the
  // sheet gone. placeActionHomeRef is the leftover ?action=like share with
  // no same-origin previous page — close replaces onto "/".
  const placeRouteReturnRef = useRef(false);
  const placeActionHomeRef = useRef(false);
  const detailReturnEntryRef = useRef(null);
  const claimInterrupt = (kind) => {
    try {
      if (dialogOpenRef.current) return false;
      if (sessionStorage.getItem("wf_interrupted")) return false;
      sessionStorage.setItem("wf_interrupted", kind);
      return true;
    } catch (e) { return true; }
  };
  useEffect(() => {
    try {
      if (!(giveawayLive() || giveawaySoon())) return;
      const st = JSON.parse(localStorage.getItem("wf_gw_pop") || "{}");
      const now = Date.now();
      if (st.entered) return;                                  // entered: never again
      if (st.dismissedAt && now - st.dismissedAt < 3 * 864e5) return; // dismissed: 3-day snooze
      if (st.shownAt && now - st.shownAt < 864e5) return;      // at most once a day
      let t;
      const fire = (attempt) => {
        try {
          // Session already used its one interruption: give up quietly.
          if (sessionStorage.getItem("wf_interrupted")) return;
          // No value delivered yet, or another dialog is up: queue a retry.
          // Either signal counts here — this is deliberately the SAME set of
          // sessions this prompt reached before wf_value_seen was narrowed to
          // "opened a place" on 2026-08-04. The intro gate reads the strict
          // signal; the giveaway keeps the loose one it was written against.
          if ((!sessionStorage.getItem("wf_value_seen") && !sessionStorage.getItem("wf_results_seen")) || dialogOpenRef.current) {
            if (attempt < 8) t = setTimeout(() => fire(attempt + 1), 20000);
            return;
          }
          sessionStorage.setItem("wf_interrupted", "giveaway");
        } catch (e) {}
        setGwPop(true);
        try { localStorage.setItem("wf_gw_pop", JSON.stringify({ ...st, shownAt: Date.now() })); logEvent("giveaway_pop"); } catch (e) {}
      };
      t = setTimeout(() => fire(0), 30000);
      return () => clearTimeout(t);
    } catch (e) {}
  }, []);
  const gwPopClose = (why) => {
    setGwPop(false);
    try { const st = JSON.parse(localStorage.getItem("wf_gw_pop") || "{}"); if (why === "entered") st.entered = true; else st.dismissedAt = Date.now(); localStorage.setItem("wf_gw_pop", JSON.stringify(st)); } catch (e) {}
  };
  const giveawayLive = () => { const n = Date.now(); return n >= GIVEAWAY.start.getTime() && n <= GIVEAWAY.end.getTime(); };
  const giveawaySoon = () => { const n = Date.now(); return n < GIVEAWAY.start.getTime() && n >= GIVEAWAY.start.getTime() - 21 * 864e5; };
  const [gwCount, setGwCount] = useState(0);
  const [gwOpen, setGwOpen] = useState(false);
  // v7.08 — RECLAIM THE STORAGE BUDGET, FIRST THING. Measured on the owner's
  // phone on production: 5,242,875 characters against a 5,242,880 quota, so
  // every localStorage.setItem in this app — 54 of them, all wrapped in a
  // silent catch — was throwing QuotaExceededError. Favorites, likes, the
  // chosen location, the collapsed rails: written, refused, gone on the next
  // navigation, with nothing on screen to say so.
  //
  // Bounding the caches at their write sites fixes the phones of tomorrow. It
  // does nothing for the ones already full, because on a full store there are
  // no successful writes to bound. So the sweep runs on arrival, drops dead
  // schema epochs and over-cap per-location caches, and shrinks the query
  // cache to its budget instead of deleting it — the searches Google has
  // already been paid for are worth keeping. Cache only; nothing the reader
  // owns is ever a candidate. lib/localStore.js holds the declared list.
  useEffect(() => { try { sweepLocal(); } catch (e) {} }, []);
  useEffect(() => { try { const g = JSON.parse(localStorage.getItem("wf_gw26") || "[]"); if (Array.isArray(g)) setGwCount(g.length); } catch (e) {} }, []);
  const giveawayMark = (itemId) => { try { if (!giveawayLive() || !itemId) return; const g = JSON.parse(localStorage.getItem("wf_gw26") || "[]"); if (g.indexOf(itemId) === -1 && g.length < 10) { g.push(itemId); setLocal("wf_gw26", JSON.stringify(g)); setGwCount(g.length); if (g.length >= 3) { try { const st = JSON.parse(localStorage.getItem("wf_gw_pop") || "{}"); st.entered = true; localStorage.setItem("wf_gw_pop", JSON.stringify(st)); } catch (er) {} } } } catch (e) {} };
  const [mapFocus, setMapFocus] = useState(null); // drawer row -> fly the map to this pin
  const [mapSearchOpen, setMapSearchOpen] = useState(false); // map keeps a magnifier; tap slides the field down
  const mapCameraRef = useRef(null);
  const [mapSearch, setMapSearch] = useState(null);
  const [mapCatRev, setMapCatRev] = useState(0);
  const [mapUrlLens, setMapUrlLens] = useState(null);
  const [mapUrlPlaceId, setMapUrlPlaceId] = useState(null);
  const pendingColdMapUrlRef = useRef(null);
  useEffect(() => { if (mapSearchOpen) setTimeout(() => { try { searchInputRef.current?.focus({ preventScroll: true }); } catch (e) {} }, 20); }, [mapSearchOpen]);
  const [a2hs, setA2hs] = useState(false); // add-to-home-screen nudge (2nd visit, dismissible, never in standalone)
  const [isStandalone, setIsStandalone] = useState(false); // home-screen (PWA) mode: Google OAuth redirect cannot return here, so lead with email
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  useEffect(() => { try {
    const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone;
    setIsStandalone(!!standalone);
    if (standalone) return;
    const n = (parseInt(localStorage.getItem("wf_visits") || "0", 10) || 0) + 1;
    localStorage.setItem("wf_visits", String(n));
    // v5.37: rate-limited — a non-blocking banner, at most once every 3 days.
    const lastShown = parseInt(localStorage.getItem("wf_a2hs_last") || "0", 10) || 0;
    if (n >= 2 && !localStorage.getItem("wf_a2hs_dismissed") && Date.now() - lastShown > 3 * 864e5) { setA2hs(true); try { localStorage.setItem("wf_a2hs_last", String(Date.now())); logEvent("a2hs_shown"); } catch (e) {} }
  } catch (e) {} }, []);
  useEffect(() => { const h = (e) => { e.preventDefault(); setDeferredPrompt(e); }; window.addEventListener("beforeinstallprompt", h); return () => window.removeEventListener("beforeinstallprompt", h); }, []);
  const _expLinked = useRef(false);
  // 2026-09-16: the deep-link effect below runs once; these are refreshed every
  // render (see the assignment right after openCurated) so it never calls a
  // first-render closure with a null center.
  const deepLinkRef = useRef({ openCurated: () => {}, openHoliday: () => {}, openExperience: () => {} });
  useEffect(() => { try {
    if (_expLinked.current) return; _expLinked.current = true;
    const sp = new URLSearchParams(window.location.search);
    const k = sp.get("exp");
    // v5.7x: every retired ?exp= key from the old 13-tile menu still resolves
    // — the six-tile consolidation removed rows, never destinations.
    // 2026-09-16 — THE STALE CLOSURE. This effect runs once, on mount, and
    // used to call the openCurated / openHoliday of that FIRST render — whose
    // `center` is null forever, whatever the app's real center became a few
    // ms later. searchNearbyPlaces(q, null) resolves [] without a request, so
    // /?exp=cur-today opened "0 curated picks / Not enough data" with zero
    // /api/places/search calls, on every build, in every browser — the blank
    // page in the owner's 2026-09-15 screenshot. Verified live after #1333.
    // The ref below always holds the CURRENT render's functions.
    if (k) { setTimeout(() => { try {
      const live = deepLinkRef.current;
      if (k.indexOf("hol-") === 0) { live.openHoliday(k.slice(4)); }
      else if (k.indexOf("cur-") === 0) { live.openCurated(k.slice(4)); }
      else if (k === "gem") { live.openCurated("today", { lens: "gems" }); }
      else if (k === "entertainment" || k === "shows" || k === "experiences" || k === "bestof") { live.openCurated("today"); }
      else if (k === "stays") { live.openCurated("stays"); }
      else if (k === "events") { setScreen("events"); }
      else { live.openExperience(k); }
    } catch (e) {} }, 400); sp.delete("exp"); const qs = sp.toString(); window.history.replaceState({}, "", window.location.pathname + (qs ? "?" + qs : "")); }
  } catch (e) {} }, []);
  // v8.23 — A SHARED RAIL CARD LANDS HERE. /r/<rail> unfurls with the card's
  // own artwork and then hands the reader to /?rail=<id> (app/r/[rail]/page.js
  // + app/ShareRedirect.js, the same shape /l/[key] already uses). The rail
  // opens its own drop, and the reader's geolocation re-ranks every card in it
  // through the path that already exists — DaypartRail's center effect ->
  // /api/rails?lat&lng. That is the whole of "see the items based on their
  // current location": no second location stack, no duplicated homepage.
  //
  // Validated against RAILS before it is trusted: ?rail= is attacker-writable
  // and an unknown id must open nothing rather than put the menu in a state no
  // tile corresponds to.
  const [initialRail, setInitialRail] = useState(null);
  const _railLinked = useRef(false);
  useEffect(() => { try {
    if (_railLinked.current) return; _railLinked.current = true;
    const sp = new URLSearchParams(window.location.search);
    const k = sp.get("rail");
    if (!k || !RAILS.some((r) => r.id === k)) return;
    setInitialRail(k);
    try { logEvent("share_open", null, { kind: "rail", rail_id: k }); } catch (e) {}
    sp.delete("rail");
    const qs = sp.toString();
    window.history.replaceState({}, "", window.location.pathname + (qs ? "?" + qs : ""));
  } catch (e) {} }, []);
  const [moodPick, setMoodPick] = useState(null);   // last category tapped, drives the orange highlight
  const [browseCat, setBrowseCat] = useState(null); // v6.22: category tapped in the mood menu browses IN PLACE on the home feed. No navigation, the feed updates under the weather and the sub-menu slides down.
  const [sub, setSub] = useState("all");
  const [vibe, setVibe] = useState("all");
  const [sortBy, setSortBy] = useState("rated"); // v4.97: quality-first default — a 0-review shop at 1.5 mi must never outrank a 4.8★ preserve
  const [searchRadius, setSearchRadius] = useState(DEFAULT_RADIUS_M); // meters — v4.83: 17-mile app-wide default
  const coverageGapLoggedRef = useRef(new Set()); // one coverage_gap event per area cell + category per tab
  const [feedGap, setFeedGap] = useState(null); // booCoverage gap for the CURRENT feed center (null = covered/unknown), set with the places it explains
  const autoRadiusRef = useRef(true); // v4.85: true while the radius is app-chosen; a manual slider touch flips it off and auto-widen stands down
  const [visibleCount, setVisibleCount] = useState(5); // explore list shows 5, then "Wayfind 5 more spots"
  const [radiusSheet, setRadiusSheet] = useState(false);
  const [pendingRadius, setPendingRadius] = useState(24140);
  const [radiusOpen, setRadiusOpen] = useState(false);
  const [sliderMi, setSliderMi] = useState(DEFAULT_RADIUS_MI); // v4.83: the "Within X mi" control opens at 17
  const [showRadiusWheel, setShowRadiusWheel] = useState(false);
  const [showNearbyExp, setShowNearbyExp] = useState(false); // v3.7 Phase 2: ✨ Nearby experiences dropdown in the sort row
  const [sortOpen, setSortOpen] = useState(false);
  const [heroNonce, setHeroNonce] = useState(0); // taps on "show another angle" cycle the hero pick
  const [pickOpen, setPickOpen] = useState(false); // Pick-for-me panel expanded
  const [menuSheet, setMenuSheet] = useState(null); // which app-tile sheet is open: menu|explore|experiences|weather|null
  const [homeRolling, setHomeRolling] = useState(false); // dice animating in the panel
  const [homeDiceFace, setHomeDiceFace] = useState("🎲");
  const [rollHistory, setRollHistory] = useState([]); // session-only history of dice rolls
  const [lunchAttemptsUsed, setLunchAttemptsUsed] = useState(0);
  const [center, setCenter] = useState(null);
  const [deviceLoc, setDeviceLoc] = useState(null);
  const [savedRecentLocation, setSavedRecentLocation] = useState(null);
  const manualRef = useRef(false);
  const requestedCurrentLocationRef = useRef(false);
  const startupLocationFallbackRef = useRef(null);
  // v9.0 — WHEN the GPS fix in deviceLoc was taken. recenterToMe() shortcuts
  // to deviceLoc instead of asking the device again, which is right for a fix
  // taken seconds ago and wrong for a tab that has been open since this
  // morning in another town: "Use my current location" must mean NOW. Only a
  // real GPS fix stamps this; the IP fallback never does (it is locApprox and
  // already excluded from the shortcut).
  const deviceLocAtRef = useRef(0);
  const GPS_FIX_FRESH_MS = 120000;
  const [locName, setLocName] = useState("");
  const [locResolved, setLocResolved] = useState(false);
  // The source can change without changing the selected point or its name.
  const usingSavedRecent = Boolean(savedRecentLocation && !manualRef.current
    && center?.lat === savedRecentLocation.lat && center?.lng === savedRecentLocation.lng
    && locName === savedRecentLocation.loc);
  // v8.46 — the committed center, readable from async callbacks. The geo
  // effect's IP fallback fires 2.5s after mount from inside a closure that
  // captured `center` at mount, so it could not ask "where are we NOW?"
  // without a functional updater — which is why it ended up deciding the
  // center and the label under two different conditions. One ref, one
  // decision, both halves of the location moved together.
  const centerRef = useRef(null);
  useEffect(() => { centerRef.current = center; }, [center]);
  // A1: persist the app's resolved location, including whether it came from
  // a manual search, so remounts do not snap back to device GPS.
  useEffect(() => {
    // v8.46 — THE PAIRING LAW AT THE WRITER, which is where the corrupt record
    // is actually manufactured. This effect fires whenever EITHER half changes
    // and persists whatever the two happen to hold — so any of the paths that
    // move one half without the other (ipFallback's two different guards,
    // recenterToMe's awaited reverse-geocode, clearSearchedLocation) writes the
    // mismatch to disk, where it outlives the session that made it. That is how
    // { lat: 35.26, lng: -81.13, loc: "Parrish, FL" } — a North Carolina pin
    // under a Florida name — ended up on the owner's browser and emptied every
    // rail on his homepage. Guarding only the READ side would let this keep
    // re-minting it every session. A pair that contradicts itself is not a
    // location and does not get stored; the last good record stays untouched
    // until a coherent one replaces it.
    try {
      if (center && !usingSavedRecent && isFinite(center.lat) && isFinite(center.lng) && locName && centerAgreesWithLabel(center, locName)) {
        setLocal("wf_center", JSON.stringify({ lat: center.lat, lng: center.lng, loc: locName, manual: !!manualRef.current, ts: Date.now() }));
        // Boo (app/components/BooCompanion.js) re-reads coverage from this record.
        try { window.dispatchEvent(new Event("wf:center")); } catch (e) {}
      }
    } catch (e) {}
    // v8.14 (owner: the search bar's left slot "should show the previous
    // location"). Every NAMED center the reader has actually used joins a
    // small recency list the location control serves back. Deduped by city
    // label so "Parrish, FL" appears once however many exact points it had;
    // capped at 6 (current + 5 previous shown).
    try {
      // v8.46 — same law, same reason. The scope menu's "Recent" list SETS the
      // center from these rows (setCenter({lat:r.lat,lng:r.lng}); setLocName(r.loc)),
      // so an incoherent row here is a corrupt pin one tap away, forever. The
      // owner's list held `{"lat":35.2619678,"lng":-81.126481,"loc":"Parrish, FL"}`
      // for exactly this reason.
      if (manualRef.current && center && isFinite(center.lat) && isFinite(center.lng) && locName && centerAgreesWithLabel(center, locName)) {
        const raw = localStorage.getItem("wf_recent_locs");
        const prev = raw ? JSON.parse(raw) : [];
        const next = [{ lat: +center.lat.toFixed(3), lng: +center.lng.toFixed(3), loc: locName, ts: Date.now() },
          ...(Array.isArray(prev) ? prev : []).filter((r) => r && r.loc && r.loc.split(",")[0] !== locName.split(",")[0])].slice(0, 6);
        localStorage.setItem("wf_recent_locs", JSON.stringify(next));
        setRecentLocs(next);
      }
    } catch (e) {}
  }, [center, locName, usingSavedRecent]);
  // PROTECTED (check-cards.mjs): every card label follows the user's location.
  const cityNow = cityLabel(locName);
  CITY_NOW = cityNow;
  const cityFix = cityFixM;
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searchFeedback, setSearchFeedback] = useState("");
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchRecovery, setSearchRecovery] = useState(false);
  const [searchMissing, setSearchMissing] = useState(false);
  const [searchRecoveryNear, setSearchRecoveryNear] = useState("");
  const searchRetryOptionsRef = useRef(null);
  const [cityTransition, setCityTransition] = useState(null);
  useEffect(() => {
    if (!cityTransition) return;
    const timer = setTimeout(() => setCityTransition(null), 5000);
    return () => clearTimeout(timer);
  }, [cityTransition]);
  const [sugIdx, setSugIdx] = useState(-1); // v5.63 (audit P4): keyboard-highlighted suggestion, -1 = none
  const [places, setPlaces] = useState([]);
  // 2026-09-23 — SERVER PAGING for the inv=1 category list. The route now
  // reports the TRUE eligible count and whether more exists past this page
  // (lib/inventoryServe.js's exhaustive read); this ref remembers that answer
  // for the CURRENT cat/sub/center so the "Wayfind 5 more spots" control can
  // ask for the next page once every already-loaded row has been revealed,
  // instead of the list quietly ending at 400. A ref, not state: it changes on
  // its own schedule (inside the fetch effect / the continuation fetch) and
  // must never itself trigger a render — reading it during render is safe
  // because every write that matters is followed by a setPlaces/setVisibleCount
  // that already re-renders.
  const invMoreRef = useRef({ hasMore: false, offset: 0, cat: null, sub: null, m: null, centerKey: null });
  const invMoreLoadingRef = useRef(false);
  // 2026-09-23 (fix round, item 3) — set true the instant loadMoreInventory
  // actually appends a fetched page onto `places`, cleared by the very next
  // run of the setVisibleCount(5) reset effect below. Appending changes the
  // `places` ARRAY REFERENCE, which is that effect's own dependency — without
  // this flag, every successful "Wayfind 5 more spots" continuation collapsed
  // the just-grown list straight back down to 5 cards.
  const invAppendingRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [detail, setDetail] = useState(null);
  const detailOpenRequestRef = useRef(0);
  // INP: on a direct /p/{id} landing the home feed subtree is not rendered
  // while the place sheet is open (lib/feedDeferral.js). One-way flag: it only
  // ever flips to true, so the feed is never re-deferred. Initial value reads
  // only the initialPlaceId prop, so server and client first render agree.
  const [feedReleased, setFeedReleased] = useState(() => initialFeedReleased(initialPlaceId));
  const feedDetailWasOpenRef = useRef(false);
  const feedDeferred = isFeedDeferred(initialPlaceId, feedReleased);
  // One detail_open per closed->open transition: openDetail can be called twice
  // for one opening (deep-link effect re-runs on supabaseReady). Reset on close.
  const detailOpenGateRef = useRef(null);
  if (!detailOpenGateRef.current) detailOpenGateRef.current = createDetailOpenGate();
  // One replay of a /p/{id}?action=save|like|dislike deep link, however many times the deep-link effect runs (lib/placeActionOnce.js).
  const placeActionGateRef = useRef(null);
  if (!placeActionGateRef.current) placeActionGateRef.current = createPlaceActionGate();
  // A ?action= link is a PROPOSAL, never a write (lib/deepLinkAction.js). It
  // becomes a one-tap prompt; only a trusted click on that prompt changes state.
  const [linkActionPrompt, setLinkActionPrompt] = useState(null);
  useEffect(() => { if (!detail) { detailOpenRequestRef.current++; detailOpenGateRef.current.close(); } }, [detail]);
  useEffect(() => {
    // The app changes screens inside one route. Sync after the DOM surface
    // marker changes, so the next timer tick cannot charge the old screen.
    try { window.__WF_PAGE_TRACKER?.sync(); } catch {}
  }, [screen, !!detail]);
  // v6.93 — Social Media Find sheet: { place, video } for a specific find, or
  // { place: null } to open in "not in your region yet" recommendation mode
  // (see socialFindRegions above / SocialFind.js).
  const [socialFind, setSocialFind] = useState(null);
  const [detailExtra, setDetailExtra] = useState(null);
  const [offers, setOffers] = useState({});
  const [dealsOnly, setDealsOnly] = useState(false);
  // v6.43: `lightbox` stays the photo URL (every call site passes a src), but
  // the viewer now pages. lbDrag is the live swipe offset in px; lbTouch holds
  // the in-flight gesture so a horizontal swipe can be told from a vertical
  // scroll before we commit to either.
  const [lightbox, setLightbox] = useState(null);
  const [lbDrag, setLbDrag] = useState(0);
  const lbTouch = useRef(null);
  const lastLightboxIndex = useRef(-1);
  // Touch devices synthesise a click after a swipe. Without this the viewer
  // would close on every attempt to flip a photo.
  const lbSwipeAt = useRef(0);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [venueEvents, setVenueEvents] = useState(null);
  const [venueEventsLoading, setVenueEventsLoading] = useState(false);
  const [venueEventsOpen, setVenueEventsOpen] = useState(false);
  const [videos, setVideos] = useState(null);
  const [videosLoading, setVideosLoading] = useState(false);
  const [sharedList, setSharedList] = useState(null);
  const [sharedItinerary, setSharedItinerary] = useState(null);
  // Trip planner: destinations keyed by city+state. Own store, persisted
  // separately from lists. See lib/trips.js for the model.
  const [trips, setTrips] = useState({});
  // Current trips for decisions made in async continuations (a stale closure re-counted trip_create).
  const tripsRef = useRef(trips);
  tripsRef.current = trips;
  const [itineraryFlags, setItineraryFlags] = useState(EMPTY_ITINERARY_FLAGS);
  const [activeTrip, setActiveTrip] = useState(null);   // open trip key, or null for the index
  const [tripNoteEdit, setTripNoteEdit] = useState(null); // place id whose note is being edited
  const [tripMoveFor, setTripMoveFor] = useState(null);   // place id being moved to another trip
  const [events, setEvents] = useState(null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsUnavailable, setEventsUnavailable] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [eventCat, setEventCat] = useState("auto"); // v6.20: Events opens on real events (best-paying populated category); Tours rail is permanently pinned on top, not a tab
  const [eventsTours, setEventsTours] = useState(null);
  const [eventDate, setEventDate] = useState("all");
  const [mapMode, setMapMode] = useState("places");
  const [mapBrowse, setMapBrowse] = useState(true); // Map opens on Food; category browsing is immediate and avoids six parallel searches.
  const [mapPool, setMapPool] = useState([]); // neutral map: all-category pool (cached searches)
  const [mapListOverride, setMapListOverride] = useState(null); // v4.95: a list's map icon pins THAT list on the in-app map (never a Google-Maps directions-to-all handoff)
  const [mapListSession, setMapListSession] = useState(0); // A Thanksgiving handoff resets an already-mounted map's local area/search filters.
  const [thanksgivingLocationReturn, setThanksgivingLocationReturn] = useState(null);
  // COMPASS REMOVED (owner, 2026-08-06) — control, state, refs, the
  // deviceorientation handler registered with capture:true, and the
  // screen-change cleanup effect that called stopCompass(). Removing the button
  // alone would have left the listener registered on every Map visit.
  // scripts/check-map-controls.mjs fails if any of it returns.
  // v6.99 — owner ask: an explicit 3D option alongside the default flat
  // "bright" basemap. Off by default: pitch/rotation is a real interaction
  // mode change, not something to default everyone into.
  const [map3D, setMap3D] = useState(false);
  // v6.100 (owner: "you ar epissing e off" + a live screenshot of
  // "The map could not load right now" on the just-shipped Bright style) --
  // MapFallback used to be a dead end: once the watchdog gave up there was
  // no way back to a working map short of a full page reload. Bumping this
  // remounts <MapView> from scratch (fresh MapLibre instance, fresh
  // container, fresh watchdog window) so a real transient failure -- a slow
  // cell connection, a background-tab stall -- recovers with one tap.
  const [mapRetryKey, setMapRetryKey] = useState(0);
  // Owner ask (2026-08-03): the Map tab should open defaulted to Activities
  // the first time it is visited in a session. Guard lives here (not in
  // MapScreen) so it survives MapScreen's own mount/unmount as the user
  // switches screens -- it should fire once per session, not once per visit.
  const mapDefaultAppliedRef = useRef(false);
  // 2026-09-23: true once the reader explicitly picks a category or chip this
  // session, so the Map tab's first-open Activities default never overrides a
  // real choice (see lib/mapExplorer.shouldApplyMapDefault).
  const categoryChosenRef = useRef(false);

  const [mapDate, setMapDate] = useState("all");
  const [mapPreview, setMapPreview] = useState(null);
  const [mapDrawer, setMapDrawer] = useState(false);
  const [eventPreview, setEventPreview] = useState(null);
  const [weather, setWeather] = useState(null);
  const [weatherRevision, setWeatherRevision] = useState(0);
  const weatherRequestedAt = useRef(0);
  const refreshTrendingWeather = useCallback(() => {
    // The open poster can refresh the existing reading without polling on
    // every view or starting another request while the current one runs.
    const now = Date.now();
    if (document.hidden || !weatherRequestedAt.current || now - weatherRequestedAt.current < 20 * 60_000) return;
    weatherRequestedAt.current = now;
    setWeatherRevision((revision) => revision + 1);
  }, []);
  // v6.55 perf: the Suggested builder must NOT re-run (3 Google searches +
  // blurbs) every time the weather object resolves. It reads wetness from
  // this ref and only rebuilds when the wet/dry VERDICT actually flips.
  const wetRef = useRef(false);
  const [wetTick, setWetTick] = useState(0); // hidden-gems hero photo
  // A ranked window into the same owned affiliate catalogue used by Activities.
  // A center move clears the previous city's rail; refresh failures keep an
  // already-visible rail stable instead of collapsing the feed.
  const [homeAffiliateItems, setHomeAffiliateItems] = useState([]);
  const homeAffiliateCenter = useRef(null);
  // v6.53 (owner): closing a detail you arrived at from another Wayfind page
  // (/best-beaches, /date-night, city pages…) returns you THERE, not to the
  // homepage. ShareRedirect records the origin; this watcher fires on every
  // close path (X, backdrop, swipe) — the global fix for the lost-user trap.
  const _prevDetailRef = useRef(null);
  useEffect(() => {
    const had = _prevDetailRef.current;
    _prevDetailRef.current = detail;
    if (had && !detail) {
      try {
        const back = sessionStorage.getItem("wf_return_to");
        if (back) { sessionStorage.removeItem("wf_return_to"); window.location.assign(back); }
      } catch (e) {}
    }
  }, [detail]);
  const [suggested, setSuggested] = useState(null);

  // v6.97 — ONE creator-finds list, read by BOTH the ranked-list section and the
  // "Finds from local creators" row, so the two can never disagree about which
  // creator pick matters. Previously an IIFE inlined in the JSX: recomputed on
  // every render and handed to a section that is switched off.
  //
  // v9 (2026-09-02, WO9) — REMOVED. `videoPlaces` was computed here but never
  // read: grep found no JSX consumer anywhere (the "Finds from local
  // creators" row this comment describes, once a BestNearby creatorSlot prop,
  // was removed by v8's hero-deck cleanup, and this computation was simply
  // never cleaned up alongside it). Confirmed dead before deleting — see
  // scripts/check-bundle.mjs's history for why shipping unread compute here
  // matters: it was also a live creatorVideosFor() call on every homepage
  // render for a value nothing used.
  const [gateStatus, setGateStatus] = useState(null);
  const [gateBump, setGateBump] = useState(0); // bump to re-check coverage after an unlock completes
  const [railsCoverage, setRailsCoverage] = useState(null);
  // v8.43 — the PAID, GEO-GATED sponsor card (lib/sponsoredPlaces.js). Null for
  // every reader outside a sponsor's bought radius, which is nearly all of them.
  const [sponsoredPick, setSponsoredPick] = useState(null);
  // v8.69 — the paid card that rides inside a RAIL'S DROP rather than the home
  // column (owner, 2026-08-26). Same registry, same gate, different surface:
  // an entry carrying `rail` is excluded from sponsoredPlaceNear() and served
  // only here, so the two products cannot serve each other's inventory.
  const [railSponsorCard, setRailSponsorCard] = useState(null);
  // The registry is dynamic-imported HERE, after a real location resolves,
  // rather than statically at the top of this file: the home route is at ~498KB
  // gz against check-bundle's 500KB budget, and a reader in Sarasota should pay
  // nothing for an advertiser in North Carolina. hydrate adds distance and the
  // LIVE Wayfind Score — the card itself computes no numbers of its own.
  useEffect(() => {
    let dead = false;
    if (!locResolved || !center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) { setSponsoredPick(null); setRailSponsorCard(null); return; }
    (async () => {
      try {
        const mod = await import("../lib/sponsoredPlaces");
        const today = siteTodayStr();
        const s = mod.sponsoredPlaceNear(center.lat, center.lng, today);
        if (!dead) setSponsoredPick(s ? mod.hydrateSponsoredPlace(s, center, today) : null);
        // ONE dynamic import serves both surfaces. The rail card resolves off
        // the SAME reader point, and its when-label is computed from the site
        // clock (venue-local, DST-aware) rather than the browser's — a market
        // that runs 7pm–1am must not read "Tonight" to a reader whose device
        // has already rolled past midnight in another zone.
        const rc = mod.sponsoredRailCardForReader(center.lat, center.lng, center, today, today);
        if (!dead) setRailSponsorCard(rc);
      } catch (e) { if (!dead) { setSponsoredPick(null); setRailSponsorCard(null); } }
    })();
    return () => { dead = true; };
    // Keyed on the COORDINATES, not the center object — center is rebuilt on
    // most renders, and depending on the object identity would re-run this
    // effect (and re-fire the impression) in a loop.
  }, [locResolved, center && center.lat, center && center.lng]);
  const [homeTodo, setHomeTodo] = useState(null);
  const [suggestedLoading, setSuggestedLoading] = useState(false);
  const [intent, setIntent] = useState(null);
  // v6.43 LCP: seeded from the SERVER (app/page.js) so the rail's hero image
  // is in the initial HTML and the preload scanner can start it immediately,
  // instead of the URL being unknown until a client fetch resolves ~11s in.
  // null => no server events (fail-soft) => skeleton, exactly as before.
  const [foryouEvents, setForyouEvents] = useState(initialEvents);
  const [foryouEventsFailed, setForyouEventsFailed] = useState(false);
  const [libraryEvents, setLibraryEvents] = useState([]); // curated civic/library events for the local-community hero card
  const [shareCopied, setShareCopied] = useState(false);
  const [beachCond, setBeachCond] = useState(null);
  const [beachCondLoading, setBeachCondLoading] = useState(false);
  const [beachSignals, setBeachSignals] = useState({}); // v6.57: batched water-quality + popularity, keyed by place_id — see effect near `restView`
  const recentRef = useRef([]);
  const [blurbs, setBlurbs] = useState({});
  const [quickFilter, setQuickFilter] = useState(null);
  const [whyOpen, setWhyOpen] = useState(false);
  const [activeBadge, setActiveBadge] = useState(null);
  const [expPlaces, setExpPlaces] = useState(null);
  const [expLoading, setExpLoading] = useState(false);
  const [expTours, setExpTours] = useState(null); // v4.84: Viator products for viator-flagged vibes (top-rated or hidden gems)
  const [browseTours, setBrowseTours] = useState(null); // v4.84: Viator products on the Things to do browse
  const [expSort, setExpSort] = useState("rated");
  const [expMi, setExpMi] = useState(DEFAULT_RADIUS_MI); // v4.94: opens at the 17-mi app default like every other list; the adaptive effect below bumps it honestly when the vibe pulled from farther
  const [rolling, setRolling] = useState(false);
  const [diceFace, setDiceFace] = useState("🎲");
  const [diceChoose, setDiceChoose] = useState(false);
  const [surprisePick, setSurprisePick] = useState(null);
  // v6.72: the "why this one" line for Surprise Me. Same /api/moment/picks
  // reasoning every list surface uses, asked for ONE result instead of a
  // ranked set. Null until it answers, and null on any failure — the block is
  // absent rather than showing a pick with no reason.
  const [surpriseWhy, setSurpriseWhy] = useState(null);
  const [surprisePool, setSurprisePool] = useState([]);
  const [surpriseLoading, setSurpriseLoading] = useState(false);
  const [oneMoveOpen, setOneMoveOpen] = useState(false);
  const diceRouteRef = useRef(false);
  const [toast, setToast] = useState("");
  const [toastAction, setToastAction] = useState(null);
  const toastTimer = useRef(null);
  function showToast(msg, action) {
    setToast(msg);
    setToastAction(action && action.label && typeof action.run === "function" ? action : null);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { setToast(""); setToastAction(null); }, action ? 4500 : 1800);
  }
  const videoCache = useRef({});
  const [insight, setInsight] = useState(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightFull, setInsightFull] = useState(null);
  const [insightFullLoading, setInsightFullLoading] = useState(false);
  const [showMore, setShowMore] = useState(true);
  useEffect(() => { if (detail && !detail._event) { try { loadFullInsight(detail, detailExtra); } catch (e) {} try { loadVideos(detail); } catch (e) {} } }, [detail && detail.id]);
  const [themesOpen, setThemesOpen] = useState(false);
  const [lists, setLists] = useState({ favorites: { id: "favorites", name: "Favorites", emoji: "❤️", places: [] } });
  const listsRef = useRef(lists);
  listsRef.current = lists;
  const [activeList, setActiveList] = useState(null);
  const [saveTarget, setSaveTarget] = useState(null);
  const [newListOpen, setNewListOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("⭐");
  useEffect(() => {
    try {
      const raw = localStorage.getItem("wf_center");
      const c = raw ? JSON.parse(raw) : null;
      // v9.0.1 — storedPinFresh REQUIRES a timestamp. `!c.ts ||` trusted a
      // record with no `ts` forever (location-integrity audit, 2026-09-08).
      if (c && c.manual && storedPinFresh(c)) {
        // v8.46 — THE PAIRING LAW, ENFORCED AT THE DOOR. This is the record
        // that broke the owner's homepage (2026-08-23), read off his browser:
        //   { lat: 35.2619678, lng: -81.126481, loc: "Parrish, FL", manual: true }
        // — a pin outside Gastonia, NC carrying the name of a Florida town 570
        // miles away. Restored as-is it made every rail uncovered under a
        // "Parrish" heading. A stored pair whose halves contradict each other
        // is not a location: drop it, delete it, and let GPS//api/geo answer.
        // Both halves go or neither does — restoring the LABEL alone would
        // just rebuild the same lie on the next center that lands.
        if (!centerAgreesWithLabel({ lat: c.lat, lng: c.lng }, c.loc)) {
          try { localStorage.removeItem("wf_center"); } catch (e2) {}
          try { logEvent("location_pair_corrupt", null, { loc: String(c.loc || ""), lat: +Number(c.lat).toFixed(3), lng: +Number(c.lng).toFixed(3) }); } catch (e2) {}
          return;
        }
        manualRef.current = true;
        setCenter({ lat: c.lat, lng: c.lng });
        setLocResolved(true);
        if (c.loc) setLocName(c.loc);
      }
    } catch (e) {}
  }, []);
  // Hook state — declared before hookCards memo to avoid temporal dead zone.
  const [aiHooks, setAiHooks] = useState(null);
  const [hookLikes, setHookLikes] = useState(() => new Set());
  const [cuisineSheet, setCuisineSheet] = useState(null);
  const openHoliday = async (h) => {
    const hol = typeof h === "string" ? { key: h } : h;
    if (!hol) return;
    if (hol.key === "thanksgiving") {
      // Open immediately; the lazy sheet validates these raw shared controls
      // before making any request, using this holiday's year as its fallback.
      const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
      const fallbackYear = hol.year || hol.date?.getFullYear() || new Date().getFullYear();
      setHookDetail({ id: "hol-thanksgiving", key: "hol-thanksgiving", theme: "hol-thanksgiving", hol: "thanksgiving", holidayYear: params.get("holidayYear") || fallbackYear, holidayDate: params.get("holidayDate"), holidayMi: params.get("holidayMi"), holidayFallbackYear: fallbackYear });
      try { logEvent("holiday_open", null, { key: hol.key }); } catch (e) {}
      return;
    }
    try {
      const { runOpenHoliday } = await import("../lib/holidayIntelClient");
      const searchQuery = (q) => searchNearbyPlaces(q, center).then((l) => (l || []).filter((p) => placeAllowed(null, null, p)));
      const rankWithBoost = (p, boost) => placeScore({ quality: p.wfScore, unratedBase: UNRATED_MIDPACK, contextBoost: boost, featured: featuredBoost(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 });
      await runOpenHoliday(h, { center, locName, supabase, logEvent, searchQuery, dedupePlaces, rankWithBoost, fetchMemberSignals, withMemberSignal, showToast, setHookDetail });
    } catch (e) { showToast("Could not load holiday picks"); }
  };

  // Neighborhood partner collection (lib/partnerCollections.js). Unlike a
  // holiday, the places are baked and owner-asserted, so this needs no nearby
  // search and no discovery gate — it hydrates the curated list (distance from
  // the reader + the LIVE Wayfind Score) and opens the same detail sheet.
  const openPartnerCollection = async (coll) => {
    if (!coll) return;
    try { logEvent("partner_open", null, { partner: coll.id }); } catch (e) {}
    // The heavy place data (baked photo refs) is lazy-imported here so it never
    // enters the eager home bundle (check-bundle's 500KB budget). The sheet is
    // itself lazy, so one more dynamic import on open costs nothing extra.
    let places = [];
    try { const mod = await import("../lib/partnerCollectionsData"); places = mod.partnerPlacesFor(coll.id); } catch (e) { return; }
    const hd = hydratePartnerCollection(coll, places, center);
    if (!hd || !hd.places || !hd.places.length) return;
    setHookDetail(hd);
  };
  // v5.7x (home-menu consolidation): six tiles, one action model. Every
  // CURATED entry carries a `rank` comparator \u2014 food/nightlife/experiences/
  // shopping keep the original wfScore sort explicit (DEFAULT_RANK, byte-
  // identical behavior); stays ranks by rating (tie-break reviews); bestof
  // ranks by rating*log(reviews) ("institutions" \u2014 high rating AND high
  // review volume). bestof's "Hidden gems" lens (toggled inside the opened
  // sheet) inverts that to GEMS_RANK \u2014 high rating, LOW review volume.
  // presetSort:"curated" tells the opened sheet (hkSort effect) to keep this
  // exact order instead of re-running its own generic "rated" formula.
  const DEFAULT_RANK = (a, b) => (b.wfScore || 0) - (a.wfScore || 0);
  const bestOfScore = (p) => (p.rating || 0) * Math.log((p.reviews || 0) + Math.E);
  const gemsScore = (p) => (p.rating || 0) / Math.log((p.reviews || 0) + Math.E);
  const GEMS_RANK = (a, b) => gemsScore(b) - gemsScore(a);
  const CURATED = {
    // v5.84 (B-spec consolidation): "Today's Best" — the ONE "Best things to do
    // today" destination that Experiences + Best-of fold into. Attractions, tours,
    // shows, and top-rated local spots, ranked by fit; the broken Sarasota-only
    // isBestOf gate is dropped so it works in any market (Parrish included).
    // Supports the "Hidden gems" lens (opts.lens==="gems") from the retired
    // Best-of tile. Phase 2 adds live events + Parrish curation.
    today: { title: "Best things to do today", emoji: "⭐", lead: "The strongest things to do around you right now: attractions, tours, shows, and the local spots worth your time. Attraction pages include bookable tours.", heroImage: "/cards/best-things-market-hero.jpg", slots: [{ label: "Top experiences", n: 4, q: "top attractions tours and things to do" }, { label: "Theme parks", n: 2, q: "theme parks" }, { label: "Shows & theater", n: 2, q: "shows theater live entertainment" }, { label: "Local favorites", n: 2, q: "top rated attractions and local favorites" }], rank: DEFAULT_RANK },
    food: { title: "Top 10 Food near you", emoji: "\uD83C\uDF7D\uFE0F", lead: "The 10 best food spots near you right now \u2014 ranked by what actually matters: flavor, local buzz, reviews, distance, atmosphere, value, and whether it fits the moment. No random list. No tourist traps. Just the places most worth your next bite.", presetMi: 15, slots: [{ label: "Top 10", n: 10, q: "best restaurants" }], rank: DEFAULT_RANK },
    // v5.7x: entertainment + shows fold into experiences — the shows/theater
    // query joins the slot mix, nothing about the destination is deleted.
    experiences: { title: "Top 10 Experiences", emoji: "\uD83C\uDFA2", lead: "The strongest experiences around you right now \u2014 parks, attractions, tours, and shows \u2014 ranked by fit. Attraction pages include bookable tours.", slots: [{ label: "Theme parks", n: 2, q: "theme parks" }, { label: "Movies", n: 1, q: "movie theaters" }, { label: "Shows & theater", n: 2, q: "shows theater dinner show live entertainment" }, { label: "Top experiences", n: 5, q: "top attractions tours and things to do" }], rank: DEFAULT_RANK },
    nightlife: { title: "Top 10 Nightlife", emoji: "\uD83C\uDF78", lead: "Your best moves after dark \u2014 ranked by vibe, crowd, reviews, distance, value, and whether it's actually worth your night. From drinks-first bars to live music, lounges, and late-night bites, Wayfind cuts through the noise so you don't waste the evening.", presetMi: 15, slots: [{ label: "Bars & lounges", n: 5, q: "best bars and lounges" }, { label: "Live music", n: 3, q: "live music venues" }, { label: "Late-night eats", n: 2, q: "late night food" }], rank: DEFAULT_RANK },
    shopping: { title: "Top 10 Shopping", emoji: "\uD83D\uDECD\uFE0F", lead: "Where locals and visitors actually spend: the malls, outlets, and boutiques that rate best near you, ranked by the Wayfind Score.", slots: [{ label: "Shopping", n: 10, q: "best shopping malls outlets and boutiques" }], rank: DEFAULT_RANK },
    stays: { title: "Hotels & Stays", emoji: "\uD83C\uDFE8", lead: "Places to stay near you, ranked by rating \u2014 resorts, boutique hotels, and easy overnights.", slots: [{ label: "Hotels & stays", n: 10, q: "best hotels resorts lodging" }], rank: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0), presetSort: "curated" },
    bestof: { title: "Best of " + cityNow, emoji: "\uD83C\uDFC6", lead: "The local institutions people here name among the best \u2014 ranked by rating and how many people agree.", slots: [{ label: "Institutions", n: 10, q: "top rated restaurants attractions and shops" }], rank: (a, b) => bestOfScore(b) - bestOfScore(a), presetSort: "curated" },
  };
  // v5.84 (B-spec): the Family/Budget filter chips were removed from the home
  // menu (they were the two non-working controls). No visible chip row replaces
  // them; the filter logic can return behind a future, fully-functional Filters
  // sheet if wanted. (The legacy family/budget EXPERIENCE tiles are separate and
  // untouched — see EXPERIENCES / REVENUE_EXP_KEYS, guarded by check-cards.)
  // 2026-09-16: a curated ask that arrived before `center` existed (deep link,
  // retired-tile alias, "best of {town}" search). Replayed once by the effect
  // right after openCurated; never opens an empty sheet in the meantime.
  const _pendingCurated = useRef(null);
  const openCurated = async (kind, opts = {}) => {
    // 2026-08-26 — the kind === "delivery" branch (the "Order In" tile ->
    // /order-in) is gone with Uber Eats (owner directive; the tile itself was
    // removed from lib/exploreMenu.js and the page deleted).
    const c = CURATED[kind]; if (!c) return;
    // 2026-09-16 — NO CENTER, NO SHEET. The ?exp=cur-today deep link (and the
    // retired-tile aliases, and the "best of {town}" search path) fires 400ms
    // after mount, before `center` exists. searchNearbyPlaces() with no center
    // resolves [] without a request, the feed pool is still empty, and the
    // sheet opened as a permanent "0 curated picks / Not enough data" — no
    // loading state, no retry, nothing for #1327's library fallback to even
    // answer. Verified live on production after #1333: zero /api/places/search
    // requests on that path. Park the ask; the effect below re-runs it the
    // moment center lands.
    if (!center) { _pendingCurated.current = { kind, opts }; return; }
    const lens = (kind === "bestof" || kind === "today") ? (opts && opts.lens === "gems" ? "gems" : "institutions") : null;
    try { logEvent("curated_open", null, { kind }); } catch (e) {}
    // v5.89: curate the tile from the ALREADY-LOADED feed pool FIRST — the same
    // places already on screen — instead of firing fresh Google searches, which
    // return nothing while the Places quota is exhausted (429). Only fall through
    // to a live search when the pool is too thin for this category.
    const _CAT_FOR = { food: "Food", nightlife: "Nightlife", shopping: "Shopping", stays: "Hotels", today: "Activities", experiences: "Activities" };
    // 2026-09-15 — THE LIBRARY THE TILE NEVER ASKED FOR. Each slot search below
    // used to go out with no category, so when the server could not buy a fresh
    // Google answer (free text_pro budget spent on the 15th, gate shut, 429) it
    // had no way to serve wf_inventory and returned []. "Best things to do
    // today" rendered "Not enough data" while 40 owned attractions sat within
    // 25 miles. This is the wf_inventory category each tile stands in for; the
    // server reads it ONLY on the no-Google path (see /api/places/search
    // gateBlocked / serveFromInventory), never in the paid request or its
    // cache key. bestof spans three libraries and keeps its live-only path.
    const _INV_CAT = INV_CAT_FOR_TILE;
    const _poolPicks = (() => {
      try {
        const pool = dedupePlaces([...(suggested || []), ...(places || []), ...(homeTodo || [])].filter(Boolean), true);
        const wantCat = _CAT_FOR[kind];
        const inCat = (p) => { if (kind === "bestof") return true; const cc = Ranking.coarseCat(p) || primaryCategory(p); return cc === wantCat; };
        const picks = pool.filter((p) => p && p.id && p.lat != null && inCat(p) && tileAdmits(kind, p)); // 2026-09-16: today/experiences ask "what to go and DO" — lib/outing.js answers, unchanged
        if (!picks.length) return [];
        const condCtx = condCtxFromNow(nowContext({ weather }));
        const boostBase = (p) => placeScore({ quality: p.wfScore, unratedBase: UNRATED_MIDPACK, zeroIsUnrated: false, featured: featuredBoost(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 }); // B13: merit base = wfScore + boosts applied ONCE and uniformly. NOT p._ps, which already bakes in these same boosts (+ affinity/distance/curated) -> using it here double-counted featured/community/video AND compared personalized _ps items against raw-wfScore items in one comparator.
        const ranked = lens === "gems" ? picks.slice().sort(GEMS_RANK) : Ranking.rankByConditions(picks, condCtx, boostBase);
        return ranked.slice(0, 10);
      } catch (e) { return []; }
    })();
    const _openFromPool = () => setHookDetail({ id: "cur-" + kind, key: "cur-" + kind, theme: "cur-" + kind, title: c.title, themeTitle: c.title, label: c.title, take: c.lead, themeBody: c.lead, heroImage: c.heroImage || null, emoji: c.emoji, places: _poolPicks, sections: null, presetMi: 60, presetSort: "curated", lens });
    if (_poolPicks.length >= 3) { _openFromPool(); return; }
    // v6.11 — "Stay Tonight" reads Wayfind's OWNED hotel library FIRST: scored,
    // lodging-only, no 55+ noise, no Google. Renders through the same thin-market
    // presentation. Only falls through to the live search below when we have no
    // owned coverage for this location (e.g. outside the seeded metro).
    if (kind === "stays" && center) {
      try {
        const hr = await fetch(`/api/hotels?lat=${center.lat}&lng=${center.lng}&limit=40`);
        const hj = await hr.json();
        if (hj && Array.isArray(hj.hotels) && hj.hotels.length) {
          const owned = hj.hotels;
          const town = locName ? locName.split(",")[0].trim() : "";
          const thin = Radius.strongWithin(owned, 10) < 10;
          let title2 = c.title, body2 = c.lead, places2 = owned, sections2 = null;
          if (thin) {
            const bk = Radius.bucketize(owned, town);
            places2 = bk.places;
            sections2 = bk.sections.length > 1 ? bk.sections : null;
            title2 = c.title.replace(" near you", town ? " near " + town : " near you");
            body2 = (town ? town + " is a smaller market, so this ranks the best within honest driving distance — every pick is labeled by how far it really is. " : "") + c.lead;
          }
          const _fitMi = (() => { const _t = Math.min(10, places2.length); for (const mi of [DEFAULT_RADIUS_MI, 30, 45, 60]) { if (places2.filter((p) => p.distMi == null || p.distMi <= mi).length >= _t) return mi; } return 60; })();
          setBlurbs((prev) => { const m = { ...prev }; owned.forEach((h) => { if (h.blurb) m[h.id] = h.blurb; }); return m; });
          setHookDetail({ id: "cur-" + kind, key: "cur-" + kind, theme: "cur-" + kind, title: title2, themeTitle: title2, label: title2, take: body2, themeBody: body2, heroImage: c.heroImage || null, emoji: c.emoji, places: places2, sections: sections2, presetMi: thin ? _fitMi : c.presetMi, presetSort: c.presetSort, lens });
          return;
        }
      } catch (e) {}
    }
    try {
      const results = await Promise.all(c.slots.map((sl) => searchNearbyPlaces(sl.q, center, DEFAULT_RADIUS_MI, _INV_CAT[kind]).then((l) => (l || []).filter((p) => placeAllowed(null, null, p))).then((l) => l.filter((p) => tileAdmits(kind, p))).catch(() => []))); // v4.94: Top-10 pools route through the shared filter; 2026-09-15: carry the library category so a no-Google day serves owned inventory
      const used = new Set(); const out = []; const sections = [];
      const CHAIN_RX = /papa john|domino'?s|pizza hut|mcdonald|burger king|taco bell|wendy'?s|little caesar|kfc\b|dunkin|subway\b|checkers\b|hungry howie/i;
      // v4.61 PROTECTED (check-meals.mjs): a slot label is a promise. Every
      // candidate must pass meal-period eligibility (hours-proven when hours
      // exist), and short slots backfill from the union of eligible places.
      // v5.7x: stays and bestof skip meal-period eligibility entirely — a
      // hotel or a beloved institution is never a "breakfast slot" promise —
      // and they are never filtered or ranked by open-status.
      const skipMeals = kind === "stays" || kind === "bestof" || kind === "today";
      const mealOk = (label, pp) => skipMeals || Meals.mealEligible(label, pp);
      const rankFn = lens === "gems" ? GEMS_RANK : (c.rank || DEFAULT_RANK);
      const unionAll = dedupePlaces([].concat(...results.map((r) => r || [])), true);
      // 2026-09-15 — ONE LIBRARY LIST, NO SLOT HEADERS. On the no-Google path the
      // server answers every slot query from the same owned category, so all
      // four "today" slots come back as the SAME ten rows. Dealing those rows
      // out under "Theme parks" / "Shows & theater" would print a label over
      // places that never matched it (v4.61: a slot label is a promise). When
      // every slot returned the identical id set, render one merit-ranked list
      // with no section headers instead. Live Google results differ per slot
      // and take the labeled path below exactly as before.
      const oneLibraryList = sameIdSet(results);
      if (oneLibraryList) {
        const totalN = c.slots.reduce((s, sl) => s + (sl.n || 0), 0);
        const merged = unionAll.filter((pp) => pp && pp.id && !(kind === "nightlife" && CHAIN_RX.test(pp.name || ""))).sort(rankFn).slice(0, totalN);
        merged.forEach((pp) => used.add(pp.id));
        out.push(...merged);
      }
      if (!oneLibraryList) c.slots.forEach((sl, ix) => {
        const pool = dedupePlaces(results[ix] || [], true).filter((pp) => pp && pp.id && !used.has(pp.id) && !(kind === "nightlife" && CHAIN_RX.test(pp.name || "")) && mealOk(sl.label, pp));
        pool.sort(rankFn);
        let take = pool.slice(0, sl.n);
        if (take.length < sl.n) {
          const extra = unionAll.filter((pp) => pp && pp.id && !used.has(pp.id) && !take.some((x) => x.id === pp.id) && !(kind === "nightlife" && CHAIN_RX.test(pp.name || "")) && mealOk(sl.label, pp)).sort(rankFn);
          take = [...take, ...extra.slice(0, sl.n - take.length)];
        }
        take.forEach((pp) => used.add(pp.id));
        if (take.length) sections.push({ label: sl.label, count: take.length });
        out.push(...take);
      });
      // v5.89: a tile must ALWAYS render a state, never a silent toast that looks
      // like "nothing happened". Open the sheet with the pool picks, or (when the
      // pool is empty too) an honest empty state — HookDetail renders "not enough
      // data for this filter right now" for an empty list.
      if (!out.length) { _openFromPool(); return; }
      // v4.64: honest small-market handling. If fewer than 10 strong picks
      // sit within 10 miles, this is a "best near {town}" list — group it by
      // real driving distance instead of pretending town limits filled it.
      const town = locName ? locName.split(",")[0].trim() : "";
      const thin = Radius.strongWithin(out, 10) < 10;
      let title2 = c.title, body2 = c.lead, places2 = out, sections2 = sections.length > 1 ? sections : null;
      if (thin && kind !== "experiences" && kind !== "today") {
        const bk = Radius.bucketize(out, town);
        places2 = bk.places;
        sections2 = bk.sections.length > 1 ? bk.sections : sections2;
        title2 = c.title.replace(" near you", town ? " near " + town : " near you");
        body2 = (town ? town + " is a smaller market, so this ranks the best within honest driving distance \u2014 every pick is labeled by how far it really is. " : "") + c.lead;
      }
      // v4.85: a thin market opens at the SMALLEST radius that actually shows the
      // list (17 → 30 → 45 → 60) instead of jumping straight to 60.
      const _fitMi = (() => { const _t = Math.min(10, places2.length); for (const mi of [DEFAULT_RADIUS_MI, 30, 45, 60]) { if (places2.filter((p) => p.distMi == null || p.distMi <= mi).length >= _t) return mi; } return 60; })();
      setHookDetail({ id: "cur-" + kind, key: "cur-" + kind, theme: "cur-" + kind, title: title2, themeTitle: title2, label: title2, take: body2, themeBody: body2, heroImage: c.heroImage || null, emoji: c.emoji, places: places2, sections: sections2, presetMi: thin ? _fitMi : c.presetMi, presetSort: c.presetSort, lens });
    } catch (e) { showToast("Could not load that list"); }
  };
  // 2026-09-16: replay the one parked curated ask the moment center exists.
  useEffect(() => {
    if (!center || !_pendingCurated.current) return;
    const p = _pendingCurated.current; _pendingCurated.current = null;
    try { openCurated(p.kind, p.opts); } catch (e) {}
  }, [center]); // eslint-disable-line react-hooks/exhaustive-deps
  // 2026-09-16: the deep-link effect (mount-once) reads these through the ref
  // so it always gets THIS render's closures, never the first render's.
  deepLinkRef.current = { openCurated, openHoliday, openExperience };
  // v5.84 (B-spec): the per-tile live-digest pipeline (tileData + /api/home/tiles
  // + lib/homeTiles computeTileSubline) was removed. It produced the unverifiable
  // sublines the spec forbids ("17 open right now", "4.9 stars", "6,109 reviews").
  // The menu now uses fixed benefit copy from lib/exploreMenu.js — no live claims,
  // nothing to fetch.
  // The one dynamic bit — the 3:33 PM local reorder — is computed in THIS
  // post-mount effect, never in the render body: new Date() during render would
  // diverge between server SSR and client hydration across the cutoff (the exact
  // mismatch the retired pipeline was structured to avoid). First paint renders
  // EXPLORE_ORDER_DEFAULT; this swaps in the time-of-day order client-side. A
  // nearby place's utcOffsetMinutes refines "local" (no location IANA tz exists).
  const [menuOrder, setMenuOrder] = useState(EXPLORE_ORDER_DEFAULT);
  useEffect(() => {
    try {
      const p = (suggested || []).find((x) => x && typeof x.utcOffsetMinutes === "number");
      setMenuOrder(orderExploreMenu(new Date(), p ? p.utcOffsetMinutes : null));
    } catch (e) {}
  }, [suggested]);
  const pickBrowse = (id) => { const nv = browseCat === id ? null : id; if (!nv) { closeBrowse(); return; } captureBrowseReturn(); setMoodPick(nv); setBrowseCat(nv); if (nv) { setCat(nv); setSub("all"); setVibe("all"); } };
  const openCuisine = (label, fromPlace) => {
    if (!label) return;
    setCuisineSheet({ label });
  };
  // Ranked at RENDER from the curated pools, not frozen at open: a like made
  // while the sheet is open re-ranks it, and a newly picked place can enter
  // the top 10 because the cut happens after the bump.
  const cuisineList = (label) => Ranking.rankByConditions(intentPool().filter((p) => Dining.cuisineOf(p) === label), condCtxFromNow(nowContext({ weather }))).slice(0, 10);
  // v2.1: intent entries. Each opens an existing surface or a ranked quick list
  // built from data already loaded. No new fetching, no new card systems.
  const intentCtx = () => condCtxFromNow(nowContext({ weather }));
  const intentPool = () => dedupePlaces([...(suggested || []), ...(places || []), ...(homeTodo || [])].filter(Boolean), true);
  const [top10Open, setTop10Open] = useState(false);
  const [food10Open, setFood10Open] = useState(false);
  const [debugOn, setDebugOn] = useState(false);
  const noteRef = useRef(null);
  const [placeComments, setPlaceComments] = useState({});
  const [commentType, setCommentType] = useState("Tip");
  const [placePosts, setPlacePosts] = useState([]);
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    let live = true;
    setPlacePosts([]); setConfirmDel(false);
    if (!supabase || !detail || detail._event || !detail.id) return;
    (async () => { try {
      const { data } = await supabase.from("comments").select("id,place_id,user_id,author,type,body,photos,created_at").eq("place_id", detail.id).order("created_at", { ascending: false }).limit(20);
      if (live && Array.isArray(data)) setPlacePosts(data);
    } catch (e) {} })();
    return () => { live = false; };
  }, [detail && detail.id, supabaseReady]);
  const [hookDetail, setHookDetail] = useState(null);
  // CURATION: every pool a surface ranks or slices carries the owner's pick
  // (lib/curatorPicks.js) — on arrival and whenever the pick set changes. A
  // tap anywhere re-scores the card here; the feed, Experience, the sheets
  // and the map then re-rank from their own active sort on the next render.
  // applyCuratorPicks returns the same array when nothing changed, so these
  // settle in one pass.
  const curator = useCuratorPicks(curatorHeaders);
  useEffect(() => { setPlaces((cur) => applyCuratorPicks(cur, curator)); }, [curator, places]);
  useEffect(() => { setExpPlaces((cur) => (Array.isArray(cur) ? applyCuratorPicks(cur, curator) : cur)); }, [curator, expPlaces]);
  useEffect(() => { setSuggested((cur) => (Array.isArray(cur) ? applyCuratorPicks(cur, curator) : cur)); }, [curator, suggested]);
  useEffect(() => { setHomeTodo((cur) => (Array.isArray(cur) ? applyCuratorPicks(cur, curator) : cur)); }, [curator, homeTodo]);
  useEffect(() => { setDetail((cur) => { if (!cur) return cur; const n = applyCuratorPicks([cur], curator); return n[0] === cur ? cur : n[0]; }); }, [curator, detail]);
  useEffect(() => { setHookDetail((cur) => { if (!cur || !Array.isArray(cur.places)) return cur; const n = applyCuratorPicks(cur.places, curator); return n === cur.places ? cur : { ...cur, places: n }; }); }, [curator, hookDetail]);
  const [viaTours, setViaTours] = useState({});
  // Sheet-local filter: the browse-style SortControl inside every themed list.
  const [hkSort, setHkSort] = useState("rated");
  const [hkMi, setHkMi] = useState(DEFAULT_RADIUS_MI);
  const [hkDeals, setHkDeals] = useState(false);
  // Place-suggestion flow (v6.53, owner: "the user tell the app a place they
  // want to be added to a particular experience... it has to be stored and
  // ...we identify the report places and if it is indeed a place we should
  // place in the list"). A user proposes a REAL Google place for the themed
  // list they're currently looking at; it's stored pending review — never
  // auto-added (see submitPlaceSuggestion + supabase/place-suggestions.sql).
  // Local UI state only, deliberately separate from the main search box's
  // query/suggestions so the two surfaces never clobber each other.
  const [sugOpen, setSugOpen] = useState(false);
  const [sugQuery, setSugQuery] = useState("");
  const [sugSuggestions, setSugSuggestions] = useState([]);
  const [sugPicked, setSugPicked] = useState(null);
  const [sugNote, setSugNote] = useState("");
  const [sugBusy, setSugBusy] = useState(false);
  const [sugDone, setSugDone] = useState(false);
  // v6.12: the sheet opens sorted by a REAL option — presetSort "curated" (Stay
  // Tonight etc.) isn't one of the control's three values, so it fell through
  // unsorted AND mislabeled the pill as "Closest first". Coerce any non-option
  // preset to "rated" so the list is actually ordered and the pill matches.
  useEffect(() => { const _ps = hookDetail && hookDetail.presetSort; setHkSort(["near", "rated", "price"].includes(_ps) ? _ps : "rated"); setHkMi((hookDetail && hookDetail.presetMi) || DEFAULT_RADIUS_MI); setHkDeals(false); setSugOpen(false); setSugQuery(""); setSugSuggestions([]); setSugPicked(null); setSugNote(""); setSugBusy(false); setSugDone(false); }, [hookDetail && hookDetail.id]);
  // v4.85: never show "Not enough data" at 17 mi when the sheet's wide fetch
  // already found real places a few miles farther — bump the sheet radius up
  // the ladder until enough places are visible. Manual slider changes win
  // (this only reacts when the sheet's places arrive, not on user input).
  useEffect(() => {
    const pl = hookDetail && hookDetail.places;
    if (!pl || !pl.length) return;
    const _within = (mi) => pl.filter((p) => p.distMi == null || p.distMi <= mi).length;
    setHkMi((cur) => {
      const _t = Math.min(ADAPT_MIN, pl.length);
      if (cur >= 60 || _within(cur) >= _t) return cur;
      for (const mi of [30, 45, 60]) { if (mi > cur && _within(mi) >= _t) return mi; }
      return 60;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hookDetail && hookDetail.id, hookDetail && hookDetail.places && hookDetail.places.length]);
  // Hook cards — computed from real data, refreshes when the place list changes.
  const hookCards = useMemo(() => {
    // v8.50 — the chef-curated card (lib/chefPicks.js) is PINNED into the
    // first three cards on both branches, per owner directive. chefHookCard()
    // is null until the chef's complete verbatim list exists, so this inserts
    // nothing until the data does — the strip can never advertise a list that
    // cannot open. Position 1 (second card) keeps the live #1-right-now hook
    // first while staying inside the top three.
    const _chef = chefHookCard(RON_DUPRAT_TOP7);
    const _withChef = (arr) => {
      if (!_chef) return arr;
      const out = (arr || []).filter((h) => h && h.id !== _chef.id);
      out.splice(Math.min(1, out.length), 0, _chef);
      return out;
    };
    // AI hooks take priority — they use real place data for truly provocative copy.
    // Fall back to static templates while AI response is loading or if it fails.
    if (aiHooks && aiHooks.length > 0) return _withChef(aiHooks);
    const src = (suggested && suggested.length > 0 ? suggested : places).filter(Boolean);
    return _withChef(generateHooks(src, locName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiHooks, suggested && suggested.length, places && places.length, locName]);
  function handleHookAction(h) {
    if (!h || !h.action) return;
    const { type, place, key } = h.action;
    if (type === "detail" && place) openDetail(place);
    else if (type === "experience" && key) openExperience(key);
    // v8.50 — chef picks sheet. Owner directive 2026-08-25 (supersedes the
    // original keep-his-order spec): the SEVEN PLACES are the chef's verbatim
    // — nothing enters that he did not name — but they display ranked by the
    // Wayfind Score (no presetSort "curated"); his own rank rides along as
    // _chefRank so cards can still say "Ron's #3". Continent-wide presetMi:
    // the list spans states, distance is context, never a filter.
    else if (type === "chefpicks" && key === RON_DUPRAT_TOP7.key) {
      try { logEvent("chef_picks_open", null, { chef: RON_DUPRAT_TOP7.key }); } catch (e) {}
      setHookDetail({ id: "chef-" + key, key: "chef-" + key, theme: "chef-" + key,
        title: RON_DUPRAT_TOP7.title, themeTitle: RON_DUPRAT_TOP7.title, label: RON_DUPRAT_TOP7.eyebrow,
        take: RON_DUPRAT_TOP7.sub, themeBody: RON_DUPRAT_TOP7.sub,
        heroImage: RON_DUPRAT_TOP7.heroImage, emoji: "👨‍🍳",
        places: chefPickPlaces(RON_DUPRAT_TOP7), sections: null, presetMi: 5000 });
    }
    else if (type === "explore") setScreen("explore");
  }
  const debounceRef = useRef(null);
  const suggestionRequestRef = useRef(0);
  const mainSearchAbortRef = useRef(null);
  const searchInputRef = useRef(null);
  function chooseThanksgivingLocation(options) {
    setThanksgivingLocationReturn({ options, origin: center, expiresAt: Date.now() + 60000, awaitCurrent: false });
    setHookDetail(null);
    setDetail(null);
    setScreen("suggested");
    setScopeOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }));
  }
  useEffect(() => {
    const decision = thanksgivingLocationResumeDecision(thanksgivingLocationReturn, { center, locResolved, scopeOpen, screen, detailOpen: !!hookDetail || !!detail });
    if (decision === "resume") {
      const options = thanksgivingLocationReturn.options;
      setThanksgivingLocationReturn(null);
      setScopeOpen(false);
      setHookDetail({ id: "hol-thanksgiving", key: "hol-thanksgiving", theme: "hol-thanksgiving", hol: "thanksgiving", holidayYear: options.year, holidayDate: options.date, holidayMi: options.mi, holidaySort: options.sort });
    } else if (decision === "cancel") setThanksgivingLocationReturn(null);
  }, [thanksgivingLocationReturn, center, locResolved, scopeOpen, screen, hookDetail, detail]);
  useEffect(() => {
    if (!thanksgivingLocationReturn) return;
    const timer = setTimeout(() => setThanksgivingLocationReturn(null), Math.max(0, thanksgivingLocationReturn.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [thanksgivingLocationReturn]);
  const mainSearchAttemptRef = useRef(null);
  useEffect(() => () => {
    suggestionRequestRef.current++;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    mainSearchAbortRef.current?.abort();
    mainSearchAttemptRef.current?.finish("superseded", { reason: "page_closed" });
  }, []);
  const sugDebounceRef = useRef(null);
  const sugTokenRef = useRef(null);
  const insightCache = useRef({});
  const scrollRef = useRef(null);
  // v8.11.1 HOTFIX — v8.11 attached this ref and scrolled to it, but never
  // DECLARED it, so the first submenu pick threw "browseAnchorRef is not
  // defined" and took the whole page down (owner screenshot, live). tsc with
  // --noResolve does not see undeclared identifiers and no guard executes
  // home.js — the browser was the first thing to run this line. The anchor
  // marks where the browse results start (jump-to-results, v8.11).
  const browseAnchorRef = useRef(null);
  // v8.41 — WHILE THIS IS SET, A DELIBERATE LANDING OWNS THE SCROLL.
  //
  // Two mechanisms both steer this shell on a filter change and they were
  // steering to different places: the reset effect below zeroes the scroller on
  // every [cat, sub, vibe, ...] change (so a filter never strands you mid-list),
  // and the nav's jump-to-results takes you DOWN to the browse block. v8.11
  // shipped the second without telling the first, so the two raced — and the
  // reset, being an effect rather than a frame callback, usually won. Holding
  // the live landing's cancel function here is what lets the reset stand down
  // for exactly as long as a landing is in flight, and not one moment longer.
  const landingRef = useRef(null);
  const cancelLanding = () => {
    const l = landingRef.current;
    landingRef.current = null;
    if (l && l.cancel) { try { l.cancel(); } catch (e) {} }
  };
  // THE LANDING THE NAV OWES THE READER. `force` because a tap on a category
  // must always visibly answer — "nothing happened" is the entire complaint
  // this exists to close.
  //
  // The `live` flag is not ceremony: landOnResults calls onDone for a landing
  // that could not start at all, and it may do so SYNCHRONOUSLY. Assigning the
  // handle unconditionally would then leave a flag set for a landing that is
  // already over, and the scroll reset below would stay stood down forever.
  //
  // `reveal` + the probe are what make "take me to the place cards" literally
  // true rather than nearly true. MEASURED at 390x844 on a production build:
  // landing the block at the top puts the first Stays card at 354px of a 590px
  // scrollport, but the first FOOD card at 599px — one pixel under the fold,
  // because Food's block carries the local read AND the bookable rail above its
  // cards. The probe is the first REAL card (skeletons carry -sk and are
  // deliberately excluded — landing on a grey placeholder is landing on nothing),
  // and when it cannot fit the landing aligns its bottom to the fold instead,
  // which still leaves the bookable rail directly above it on screen.
  const firstBrowseCard = () => {
    const root = browseAnchorRef.current;
    try { return root ? root.querySelector(".wf-place-card:not(.wf-place-card-sk)") : null; }
    catch (e) { return null; }
  };
  const landOnBrowse = () => {
    cancelLanding();
    const l = { cancel: null, live: true };
    try {
      l.cancel = landOnResults(() => browseAnchorRef.current, {
        force: true,
        reveal: true,
        probe: firstBrowseCard,
        // Longer than the rail's 4s because these cards come from a live Places
        // search, not from an already-loaded drop: measured cold, they arrive
        // 1-2s after the tap and, when the API throttles, later than 4s. The
        // ceiling is a backstop, not a schedule — the landing ends the moment
        // the card is on screen, and any wheel/touch/keypress ends it sooner.
        ceiling: 6000,
        onDone: () => { l.live = false; if (landingRef.current === l) landingRef.current = null; },
      });
    } catch (e) { l.live = false; }
    if (l.live) landingRef.current = l;
  };
  useEffect(() => cancelLanding, []);
  // v8.41 — ONE ENTRY POINT for "show me this category, on the feed, now".
  //
  // Every menu that can pick a category from somewhere other than the feed used
  // to hand-roll this, and each copy got a different piece wrong: the nav tabs
  // popped the screen but never landed; Itinerary's category row popped to a
  // screen name that DOES NOT EXIST (`"home"` — the feed is `"suggested"`), so
  // it left the reader on a blank scroller; the giveaway prompt's "Find a place
  // to share" swapped the feed under a reader who was looking somewhere else
  // entirely. One function, so a new caller cannot reinvent any of those.
  //
  // NON-TOGGLING on purpose: `pickBrowse` clears the category when it is tapped
  // twice, which is right for a tab that must be able to close itself and wrong
  // for a call that means "take me to food" — from off the feed that would land
  // the reader on a browse block that is not there.
  const openBrowse = (id) => {
    if (!id) return;
    captureBrowseReturn();
    if (screen !== "suggested") {
      setScreen("suggested");
      try { if (SCREEN_PATH[screen]) window.history.pushState({ wf: "screen" }, "", "/"); } catch (e) {}
    }
    categoryChosenRef.current = true;
    if (browseCat !== id) { setMoodPick(id); setBrowseCat(id); setCat(id); setSub("all"); setVibe("all"); }
    landOnBrowse();
  };
  const scrollRestore = useRef(null); // v6.08 (PR-C): { key, top } captured when a place opens, restored on back
  const sheetDragRef = useRef({});
  const insightFullCache = useRef({});
  const detailCache = useRef({});
  // Engagement signals — stored in localStorage, used to personalise the feed.
  const [signals, setSignals] = useState([]);
  const [liked, setLiked] = useState({});
  const likedRef = useRef(liked);
  likedRef.current = liked;
  useEffect(() => {
    if (!supabase) return;
    const onVis = () => { try { if (document.visibilityState === "visible") supabase.auth.getSession(); } catch (e) {} };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [supabaseReady]);
  useEffect(() => {
    try {
      if (!detail || detail._wfPhotosAdded || !detail.name) return;
      const _k = String(detail.name).toLowerCase();
      let own = null;
      for (const key in WAYFIND_PHOTOS) { if (_k.includes(key)) { own = WAYFIND_PHOTOS[key]; break; } }
      if (!own || !own.length) return;
      setDetail((d) => (d && d.id === detail.id ? { ...d, _wfPhotosAdded: true, photos: [...own, ...((d.photos || []).filter((x) => own.indexOf(x) === -1))], photoAttrs: [...own.map(() => "Wayfind"), ...(d.photoAttrs || [])] } : d));
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);
  const [disliked, setDisliked] = useState({});
  const dislikedRef = useRef(disliked);
  dislikedRef.current = disliked;
  const [likedItems, setLikedItems] = useState({});
  // v5.07 Coupons: saved coupons live on-device (wf_coupons) AND, when signed
  // in, in the cloud "Coupons" folder (saved_places) so they survive devices.
  // Dashboard-loaded offers rows merge with the code-shipped COUPONS list.
  const [savedCoupons, setSavedCoupons] = useState({});
  const [walletOpen, setWalletOpen] = useState(false); // v5.08: saved coupons stack like Apple Wallet — collapsed pile, tap to fan out
  const [couponHandoff, setCouponHandoff] = useState(null);
  const couponWalletHydrated = useRef(false);
  const [cpnOffers, setCpnOffers] = useState([]);
  // "idle" until the dashboard-offers fetch starts; the Coupons screen only claims
  // "loading" or "unavailable" when this says so (it never guesses).
  const [cpnOffersStatus, setCpnOffersStatus] = useState("idle");
  const _cpnLoadedRef = useRef(false);
  useEffect(() => {
    if (screen !== "coupons" || !supabase || _cpnLoadedRef.current) return;
    _cpnLoadedRef.current = true;
    // v6.55: same single-flight scan as loadOffers (fetchOffersOnce already
    // returns normalizeOfferRow-mapped, redeemable rows — the v6.17 shape).
    setCpnOffersStatus("loading");
    fetchOffersOnce().then((rows) => { setCpnOffers(rows || []); setCpnOffersStatus("ready"); }, () => { setCpnOffersStatus("failed"); });
  }, [screen, supabaseReady]);
  function clipCoupon(c) {
    if (!c || !c.id) return;
    const entry = { c, ts: Date.now() };
    setSavedCoupons((prev) => {
      const next = { ...(prev || {}), [c.id]: entry };
      try { setLocal("wf_coupons", JSON.stringify(next)); } catch (e) {}
      return next;
    });
    svFolderUpsert("Coupons", { id: "coupon:" + c.id, name: (c.business ? c.business + " — " : "") + c.title, address: c.details || "", types: ["coupon"], rating: null, reviews: 0, lat: null, lng: null, _coupon: c });
    try { logEvent("coupon_save", null, { id: c.id }); } catch (e) {}
    showToast(user ? "✓ Saved to Clipped" : "✓ Saved on this device — sign in to sync");
  }
  function toggleSaveCoupon(c) {
    if (!c || !c.id) return;
    if (!savedCoupons[c.id]) { clipCoupon(c); return; }
    setSavedCoupons((prev) => {
      const next = { ...(prev || {}) };
      delete next[c.id];
      try { setLocal("wf_coupons", JSON.stringify(next)); } catch (e) {}
      return next;
    });
    svFolderDelete("Coupons", "coupon:" + c.id);
    showToast("Removed from Clipped");
  }
  function copyCouponCode(code) {
    const done = () => showToast("Code copied — show it at checkout");
    try { navigator.clipboard.writeText(code).then(done, () => { try { const ta = document.createElement("textarea"); ta.value = code; ta.style.position = "fixed"; ta.style.left = "-9999px"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); done(); } catch (e) {} }); } catch (e) {}
  }
  // ── v7.02: EVENT CARD ACTIONS ───────────────────────────────────────────
  // The events rail now renders the place card, which carries Save / thumbs /
  // Share. Those controls have to DO something on an event or they are worse
  // than absent, and an event is not a place — routing it into `liked` /
  // saved_places would push a non-place id into the member-like aggregate that
  // feeds Ranking.memberDelta and quietly corrupt place ranking.
  //
  // So: Save writes the existing wf_saved_items row (item_type "event" — the
  // same table the Saved tab already reads for experiences and deals, no
  // migration needed, and signed-out taps go through requireAuth, which is the
  // conversion this surface is best placed to earn). The thumbs are on-device
  // preferences under their own key, and a dislike REMOVES the card from the
  // rail — the visible consequence that makes the control honest.
  const [savedEvents, setSavedEvents] = useState({});
  const [eventSignals, setEventSignals] = useState({ liked: {}, disliked: {} });
  function toggleEventSignal(ev, kind) {
    if (!ev || !ev.id) return;
    const other = kind === "liked" ? "disliked" : "liked";
    setEventSignals((prev) => {
      const on = prev[kind][ev.id] === true;
      const next = {
        liked: { ...prev.liked },
        disliked: { ...prev.disliked },
      };
      if (on) delete next[kind][ev.id];
      else { next[kind][ev.id] = true; delete next[other][ev.id]; }
      try { setLocal("wf_event_signals", JSON.stringify(next)); } catch (e) {}
      if (!on) { try { logEvent(kind === "liked" ? "event_like" : "event_dislike", null, { id: ev.id, bucket: eventBucket(ev) }); } catch (e) {} }
      return next;
    });
    if (kind === "disliked" && eventSignals.disliked[ev.id] !== true) showToast("Got it — fewer events like this");
  }
  async function saveEventItem(ev) {
    if (!ev || !ev.id) return;
    if (savedEvents[ev.id]) return; // one-way from the card; the Saved tab owns removal
    if (!requireAuth("Sign in to save this event and find it later on any device.")) return;
    const internal = ev.destKind === "internal";
    const okv = await saveMonetized(user.id, {
      item_type: "event",
      item_id: ev.id,
      item_title: ev.name || "",
      item_image: (eventUseImage(ev) ? (ev.thumb || ev.image) : "") || null,
      item_url: internal ? originUrl(ev.dest) : ticketUrl(ev.dest),
      provider: ev.source || null,
    });
    if (okv) {
      setSavedEvents((prev) => ({ ...prev, [ev.id]: true }));
      try { logEvent("event_save", null, { id: ev.id, bucket: eventBucket(ev) }); } catch (e) {}
    }
    showToast(okv ? "Saved — it's on your Saved tab" : "Could not save — try again");
  }
  const [dislikedItems, setDislikedItems] = useState({});
  const [sharedItems, setSharedItems] = useState({});
  const [sysFolder, setSysFolder] = useState(null);
  const [listMenu, setListMenu] = useState(null);
  const [renamingList, setRenamingList] = useState(null);
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupDone, setSignupDone] = useState(false);
  // Auth state (Supabase). Null user = signed out / no backend configured.
  const [user, setUser] = useState(null);
  // v5.49: true once the initial session check has resolved one way or the
  // other. Session restore is async (a Promise even when a cached session
  // exists), so a returning signed-in user's very first tap on a favorite
  // control could otherwise land in the window before `user` is populated
  // and get wrongly told to sign in. requireAuth() below waits on this.
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpenRaw] = useState(false);
  // Every open/close of the sign-in sheet goes through this one wrapper so the
  // journey events (auth_opened / auth_dismissed) cannot be missed by a call
  // site. src names the door ("header", "save_offer", "require_auth", ...).
  // "success" and "recovery" closes are not dismissals.
  const authOpenRef = useRef(false);
  const userRef = useRef(null);
  const logEventRef = useRef(null);
  function setAuthOpen(v, src) {
    try {
      if (v && !authOpenRef.current) logEvent("auth_opened", null, { src: src || "other" });
      else if (!v && authOpenRef.current && src !== "success" && src !== "recovery" && !userRef.current) logEvent("auth_dismissed", null, { mode: authMode });
    } catch (e) {}
    authOpenRef.current = !!v;
    setAuthOpenRaw(v);
  }
  const [authEmail, setAuthEmail] = useState("");
  const [authSending, setAuthSending] = useState(false);
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState("signin"); // signin | signup
  userRef.current = user;
  logEventRef.current = logEvent;
  // Trending Now uses the same local trends request for the city on screen.
  const localTrends = useLocalTrends({
    signedIn: !!user,
    manual: manualRef.current || usingSavedRecent,
    locName,
    near: searchRecoveryNear,
    center,
    deviceLoc,
    getAuthHeaders: () => likesAuthHeaders(supabase),
  });
  // v4.57: Reservations folder. Outbound booking taps auto-log a stub the
  // user can complete with a confirmation number when they return. Affiliate
  // partners never send booking data back, so this is the honest capture.
  const [locApprox, setLocApprox] = useState(false);
  const [feedRetry, setFeedRetry] = useState(0);
  // ?q= arrivals carry two optional companions from guide pages (see
  // app/guides/[slug]/page.js appUrl): intent=place ("this query names a
  // specific POI — open its detail, do not treat it as a city") and near=
  // ("resolve it against the guide's region, not the visitor's location").
  // Owned search does not need a map center. Waiting on center dropped every
  // deep link when GPS was denied and /api/geo refused an out-of-Florida IP,
  // so the box stayed empty and the Christmas poster stayed open.
  // "?intent=place" is the old MODE flag. Any other intent value is the search.
  useEffect(() => {
    try { if (window.location.pathname === "/map") return; } catch (e) {}
    let pending = null;
    try { pending = landingSearchFromSearch(window.location.search); } catch (e) { pending = null; }
    if (!pending) return;
    if (!pending.catalog) {
      try { window.history.replaceState({}, "", window.location.pathname); } catch (e) {}
    }
    submitSearch(pending.q, pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The landing URL's query string, captured during the FIRST RENDER — before
  // any effect can rewrite it.
  //
  // Found in browser verification 2026-08-04: the auto-show gate below used to
  // read window.location.search inside its own effect, and by then the query
  // could already be gone. The ?q effect above clears the query string on
  // mount, before later effects run. Result if this capture waited: a
  // deep-link visitor got the mood gate anyway, because the effect saw a bare
  // "/" and concluded there was no deep link. Same exposure for the
  // paid/campaign check, whose utm params are read from the same string.
  // Render runs before every effect, so capturing here is what makes "the
  // landing URL" mean the URL the visitor actually landed on.
  const [introOpen, setIntroOpen] = useState(false);
  // How this open happened, read by IntroSheet's intro_shown: "timer" (the
  // 2-minute visible-time gate), "param" (?intro=1) or "manual" (Find my
  // vibe). visible_ms proves the gate works and shows how far past 120s it
  // drifted waiting out retries; attempt shows which retry landed.
  const introTriggerRef = useRef({ trigger: "manual", visible_ms: null, attempt: 0 });
  const [introSel, setIntroSel] = useState([]);
  const [locBannerGone, setLocBannerGone] = useState(false);
  // v5.39: the approximate-location notice is a fixed toast (no layout
  // shift) and dismisses itself after 8 seconds.
  useEffect(() => { if (!locApprox || locBannerGone) return; const t = setTimeout(() => setLocBannerGone(true), 8000); return () => clearTimeout(t); }, [locApprox, locBannerGone]);
  const [reservations, setReservations] = useState([]);
  useEffect(() => { try { setReservations(JSON.parse(localStorage.getItem("wf_reservations") || "[]")); } catch (e) {} }, []);
  // v6.34: reservations persist via a functional setState + a dedicated
  // effect keyed on [reservations] (same pattern as `lists`/"wayfind_lists"
  // above) so two mutations in the same render tick (e.g. two booking CTAs
  // tapped quickly) both apply instead of the second clobbering the first
  // from a stale closure. The hydrated-ref guard skips the initial mount run
  // so the load effect above always wins the race.
  const reservationsHydrated = useRef(false);
  useEffect(() => {
    if (!reservationsHydrated.current) { reservationsHydrated.current = true; return; }
    try { setLocal("wf_reservations", JSON.stringify(reservations)); } catch (e) {}
  }, [reservations]);
  function persistRes(fn) { setReservations((prev) => fn(prev)); }
  function addReservation(kind, place, partner, url) {
    try {
      const entry = { id: "r" + Date.now() + Math.floor(Math.random() * 999), name: (place && place.name) || "Booking", placeId: place && place.id, kind, partner, at: new Date().toISOString(), url: url || "", conf: "" };
      persistRes((prev) => [entry, ...prev].slice(0, 50));
      try { logEvent("reservation_add", place, { kind, partner }); } catch (e) {}
    } catch (e) {}
  }
  function saveResConf(id, conf) { persistRes((prev) => prev.map((r) => r.id === id ? { ...r, conf: String(conf || "").slice(0, 60) } : r)); }
  function removeRes(id) {
    // Read the outgoing row for the event BEFORE the functional update; `gone`
    // is named to avoid shadowing the `r` in the filter callback below.
    const gone = reservations.find((x) => x.id === id);
    try { if (gone) logEvent("reservation_remove", null, { id, place_id: gone.placeId, kind: gone.kind, partner: gone.partner }); } catch (e) {}
    persistRes((prev) => prev.filter((r) => r.id !== id));
  }
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false); // account menu popover
  // THE TASTE LOOP — Phase 2/3 (owner). Consent-gated personalization + control.
  const [personalize, setPersonalize] = useState(null); // 'on' | 'off' | null(unasked)
  const [tasteOpen, setTasteOpen] = useState(false);
  const [tasteVer, setTasteVer] = useState(0);           // bump to reload the vector
  const tasteVecRef = useRef({});                        // durable per-user vector
  const [tasteVecState, setTasteVecState] = useState({}); // rendered copy (panel)
  // v6.56: the home-feed preference editor is gone (owner), and with it the
  // five pieces of UI state it owned — tasteEditOpen / tasteDirection /
  // tasteDetailsOpen / tasteSaving / tasteResetConfirm. The sheet that
  // survives reads the vector and forgets from it; it holds no draft state.

  // The preference choice is remembered; the durable vector loads per
  // user/device (not per action — the session signals give instant feel; this
  // is the slow layer). Anonymous visitors keep the vector on this device;
  // signing in adds the existing private cloud sync.
  useEffect(() => { try { const c = localStorage.getItem("wf_personalize"); if (c === "on" || c === "off") setPersonalize(c); } catch (e) {} }, []);
  useEffect(() => {
    let dead = false;
    (async () => {
      let vec = {};
      try {
        if (supabase && user) {
          const { data } = await supabase.from("wf_taste").select("dimension,value,weight,updated_at");
          vec = tasteBlend((data || []).map((r) => ({ dimension: r.dimension, value: r.value, weight: r.weight, updated_at: new Date(r.updated_at).getTime() })), Date.now());
        } else {
          vec = tasteLocalToVector(JSON.parse(localStorage.getItem("wf_taste_local") || "null"), Date.now());
        }
      } catch (e) {}
      if (!dead) { tasteVecRef.current = vec; setTasteVecState(vec); }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, tasteVer, supabaseReady]);
  function setConsent(v) { setPersonalize(v); try { setLocal("wf_personalize", v); } catch (e) {} if (v === "on") setTasteVer((n) => n + 1); }
  // v6.55: `val` may now be a single raw value OR an array of raw values —
  // the taste panel merges multiple raw Google tags onto one clean chip (see
  // the chip-merge loop below), so "forget" on a merged chip must erase every
  // raw value that fed it, not just one, or the chip would silently reappear.
  async function forgetTasteItem(dim, val) {
    const vals = Array.isArray(val) ? val : [val];
    try {
      if (supabase && user) { await supabase.from("wf_taste").delete().eq("dimension", dim).in("value", vals); }
      else { const l = JSON.parse(localStorage.getItem("wf_taste_local") || "null") || {}; for (const v of vals) delete l[dim + "|" + v]; setLocal("wf_taste_local", JSON.stringify(l)); }
    } catch (e) {}
    setTasteVer((n) => n + 1);
  }
  async function resetTaste() {
    try {
      if (supabase && user) { await supabase.rpc("wf_taste_wipe"); }
      localStorage.removeItem("wf_taste_local");
    } catch (e) {}
    setConsent("off"); setTasteVer((n) => n + 1);
  }
  // v6.50 (owner, with screenshot: "the export data that is weird"): the raw
  // JSON download was a feature nobody asked for and read as an unexplained,
  // slightly alarming control in a two-button row. Erasure — letting someone
  // wipe their own taste vector — still ships via resetTaste()/wf_taste_wipe
  // below; a portability download is a separate ask and can come back
  // deliberately if the owner wants it, not as a default. (v6.55: this panel
  // no longer makes any data-sale promise in casual copy — see
  // app/privacy/page.js for the actual, legally-worded disclosure of the
  // company's right to sell or share data in the future; this UI just states
  // what the panel does.)

  // Restore session on load and listen for sign-in / sign-out.
  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    let active = true;
    let retryTimer = null;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data && data.session && data.session.user) setUser(data.session.user);
      if (active) setAuthReady(true);
      // BELT FOR THE LOAD-TIME RACE (2026-08-07, owner: "I refreshed and got
      // logged out"). getSession() can resolve null on a fresh load while a
      // valid token sits in storage — the SDK's storage read can lose a race
      // (navigator.locks contention when guides ↔ app navigations overlap
      // tabs). The resume self-heal below never fires for a same-tab reload
      // (no visibilitychange, no focus), so a lost race stayed lost until the
      // next backgrounding. One delayed re-read closes that window; a user who
      // is GENUINELY signed out just gets a second null and nothing changes.
      if (active && !(data && data.session && data.session.user)) {
        retryTimer = setTimeout(() => {
          if (!active) return;
          supabase.auth.getSession().then(({ data: d2, error: d2Err }) => {
            if (!active) return;
            if (d2 && d2.session && d2.session.user) {
              setUser(d2.session.user);
            } else if (!d2Err) {
              import("../lib/itinerarySync.js").then((m) => {
                if (!active) return;
                const isolated = m.ensureSignedOutTripIsolation(safeLocalStorage(), { authReady: true });
                if (isolated !== null) {
                  setTrips(isolated);
                  setActiveTrip(null);
                }
              }).catch(() => {});
            }
          }).catch(() => {});
        }, 1200);
      }
      try { if (typeof window !== "undefined" && (window.location.search.indexOf("code=") >= 0 || window.location.search.indexOf("error") >= 0 || window.location.hash.indexOf("access_token") >= 0)) window.history.replaceState({}, "", window.location.pathname); } catch (e) {}
    }).catch(() => { if (active) setAuthReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // v4.56 PROTECTED (check-auth.mjs): a reset-password email link lands the
      // user here with a recovery session. Open the set-new-password sheet.
      if (_event === "PASSWORD_RECOVERY") { try { setRecoveryOpen(true); setAuthOpen(false, "recovery"); } catch (e) {} }
      // ONLY AN EXPLICIT SIGN-OUT SIGNS THE UI OUT (owner-reported, 2026-08-07:
      // "I keep getting logged out while browsing"). This line used to hand
      // setUser a null whenever the event carried no session — which treats
      // EVERY null-session auth event as a logout. The SDK fires null sessions
      // routinely when nothing has ended: INITIAL_SESSION before storage
      // resolves on a fresh page load (guides ↔ app are full navigations, so
      // every crossing rolled these dice), and transient states when iOS
      // backgrounds the tab and token refresh races the resume. Measured in
      // PostHog over 14 days: 23 null INITIAL_SESSIONs against only 7 real
      // sign-outs — three of every four "logouts" the UI showed were fiction,
      // with a valid session sitting in localStorage the whole time. Server
      // auth logs agree: the owner's Google logins SUCCEEDED (02:29Z, 12:20Z)
      // while the UI dropped him moments later. A session that has a user
      // always applies; the ONLY event allowed to clear one is SIGNED_OUT.
      if (session && session.user) setUser(session.user);
      else if (_event === "SIGNED_OUT") setUser(null);
      // Group Vote sign-in resume: go back to the stored /group-plans path (same tab, validated).
      try { if (session && session.user && (_event === "SIGNED_IN" || _event === "INITIAL_SESSION")) { const _ret = consumeAuthReturn(window.sessionStorage); if (_ret) window.location.assign(_ret); } } catch (e) {}
      // Reserve concierge sign-in resume: a full page OAuth redirect forgets the restaurant, so reopen it (sessionStorage intent, 30 min).
      try { if (session && session.user && (_event === "SIGNED_IN" || _event === "INITIAL_SESSION") && window.sessionStorage.getItem("wf_reserve_pending_v1")) import("../lib/reserveOpen.js").then((m) => m.resumeReserveIntent()).catch(() => {}); } catch (e) {}
      try { if (session && session.user && typeof window !== "undefined" && window.__WF_NOTE_AUTH_USER) window.__WF_NOTE_AUTH_USER(session.user); } catch (e) {}
      try { if (typeof window !== "undefined") captureOrQueue(window, "auth_event", { event: _event, hasSession: !!(session && session.user) }); } catch (e) {}
      // THE ONLY place signup_completed / login_completed are emitted (lib/authJourney.js).
      // Web Google OAuth is a full-page redirect, so no click handler survives to
      // log it; the auth state change is the one moment every method passes through.
      // logEventRef: this closure is created once, logEvent must be the latest render's.
      try {
        if (typeof window !== "undefined") {
          loadAuthJourney().then((aj) => {
            const _done = aj.runAuthTransition({ event: _event, session, now: Date.now(), local: safeLocalStorage(), sess: safeSessionStorage(), log: (n, pl, ex) => { if (logEventRef.current) logEventRef.current(n, pl, ex); } });
            if (_done && _done.indexOf("signup") === 0) { try { noteExplodingSignup((...a) => logEventRef.current && logEventRef.current(...a)); } catch (e) {} }
          }).catch(() => {});
        }
      } catch (e) {}
      try { if (session && session.user && typeof window !== "undefined" && window.posthog) window.posthog.identify(session.user.id); } catch (e) {}
      try { const _k = "wf_authlog"; const _a = JSON.parse(localStorage.getItem(_k) || "[]"); _a.push({ t: new Date().toISOString().slice(5, 19), e: _event, s: !!(session && session.user) }); localStorage.setItem(_k, JSON.stringify(_a.slice(-12))); } catch (e) {}
    });
    // SELF-HEAL ON RESUME. iOS suspends timers in background tabs, so the
    // SDK's auto-refresh can miss its window and the first taps after a
    // resume run on a stale token. Re-reading getSession() on visibility
    // makes the SDK refresh if needed and re-syncs the UI's user — restored
    // session or genuine expiry — instead of leaving whatever the last flap
    // wrote.
    const revalidate = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        if (data && data.session && data.session.user) setUser(data.session.user);
      }).catch(() => {});
    };
    window.addEventListener("visibilitychange", revalidate);
    window.addEventListener("focus", revalidate);
    return () => { active = false; if (retryTimer) clearTimeout(retryTimer); window.removeEventListener("visibilitychange", revalidate); window.removeEventListener("focus", revalidate); if (sub && sub.subscription) sub.subscription.unsubscribe(); };
  }, [supabaseReady]);

  // v5.49: the single sign-in gate for every favorite-like persistence action
  // (save, like, dislike, hook-save, share-to-list, coupon-save, custom
  // lists, itinerary/trip membership). Every write function that can create
  // local, localStorage, or Supabase favorite state calls this FIRST and
  // bails out (before any state mutation) if it returns false — this is the
  // one source of truth for "must be signed in", reusing the existing
  // user/setAuthOpen convention already used by the community-comment flow
  // rather than a second auth mechanism. While the initial session check is
  // still in flight (authReady false), we neither block nor allow — a
  // returning signed-in user's very first tap must not be wrongly told to
  // sign in just because the session hasn't resolved yet.
  // The sign-in gate STAYS (a signed-out tap on like/save opens this) — but every
  // prompt leads with the VALUE of a free account, not the wall. Concise, witty,
  // benefit-first (owner rule, 2026-07-17): the message tells the user what they
  // GAIN by signing up in that exact context, so the wall reads as an offer.
  function requireAuth(msg) {
    if (user) return true;
    if (!authReady) return false;
    setAuthOpen(true, "require_auth");
    showToast(msg || "Sign up free — save your spots and sync them to every device.");
    return false;
  }

  // THE SAVE MOMENT IS THE SIGNUP MOMENT (2026-08-07). Measured: 30 days,
  // 929 external visitors, zero signups — the passive header "Sign in" button
  // converts nobody, and the low-friction anonymous save paths (card heart,
  // detail thumb) never mention an account at all. This offers the account
  // ONCE per device, AFTER the first anonymous save/like has already
  // succeeded — the save is never blocked (that low friction is intentional
  // and stays), the offer just rides the one moment the visitor has expressed
  // durable intent. Benefit-first copy per the owner rule of 2026-07-17.
  function offerAccountAfterSave(src) {
    try {
      if (user || !authReady) return;
      if (localStorage.getItem("wf_signup_offered")) return;
      localStorage.setItem("wf_signup_offered", String(Date.now()));
      // Let the save's own confirmation toast land first; then the offer.
      setTimeout(() => {
        try { logEvent("signup_offer_shown", null, { src }); } catch (e) {}
        setAuthOpen(true, "save_offer");
        showToast("Saved on this device — sign up free and it follows you to every device.");
      }, 1200);
    } catch (e) {}
  }

  // Save a monetized non-place card (Viator experience / UT deal) to
  // wf_saved_items (Saved tab reads it). Signed-in only — prompts otherwise.
  async function saveMonetizedItem(item) {
    if (!requireAuth("Sign in to save this and find it later on any device.")) return;
    const okv = await saveMonetized(user.id, item);
    showToast(okv ? "Saved to your list" : "Could not save — try again");
  }

  // v5.61 (audit P0): landing on a personal screen (Favorites/Itinerary) while
  // signed out — via nav tap, deep link (?go=favorites), or restore — pops the
  // sign-in dialog unless the visitor has a locally saved guest trip in
  // Itinerary (`hasLocalGuestTrip`), which stays usable on-device with a calm
  // voluntary sign-in action.
  const hasLocalGuestTrip = !user && Boolean(
    (activeTrip && trips && trips[activeTrip] && Array.isArray(trips[activeTrip].items) && trips[activeTrip].items.length > 0) ||
    Object.values(trips || {}).some((t) => t && Array.isArray(t.items) && t.items.length > 0)
  );
  useEffect(() => {
    if (authReady && !user && AUTH_SCREENS.has(screen) && !(screen === "itinerary" && hasLocalGuestTrip)) setAuthOpen(true, "screen_gate");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, authReady, user, hasLocalGuestTrip]);

  // One-tap social sign-in. No email, no rate limits. Needs the provider enabled
  // in Supabase. Redirects out to Google/Apple and back to the app.
  async function signInWithProvider(provider) {
    if (!supabase) return;
    try { logEvent("auth_method_clicked", null, { method: provider, mode: authMode }); } catch (e) {}
    try { (await loadAuthJourney()).markAuthAttempt(window.sessionStorage, provider); } catch (e) {}
    try {
      if (provider === "apple" && isNative()) {
        const credential = await nativeAppleCredential();
        if (!credential) throw new Error("Native Apple sign-in is unavailable");
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: "apple",
          token: credential.token,
          nonce: credential.nonce,
        });
        if (error) { showToast(`Sign-in error: ${error.message}`); return; }

        // Apple supplies a name only on the first authorization. Preserve it
        // immediately so it is not lost on every later sign-in.
        const profile = credential.profile;
        const givenName = profile && profile.givenName;
        const familyName = profile && profile.familyName;
        if (givenName || familyName) {
          const fullName = [givenName, familyName].filter(Boolean).join(" ");
          await supabase.auth.updateUser({ data: { full_name: fullName, given_name: givenName || null, family_name: familyName || null } });
        }
        if (data && data.session) {
          showToast("Signed in with Apple");
          setAuthOpen(false, "success");
        }
        return;
      }
      if (provider === "google" && isNative()) {
        const session = await nativeOAuthSignIn(supabase, "google");
        if (session) {
          showToast("Signed in with Google");
          setAuthOpen(false, "success");
        }
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: typeof window !== "undefined" ? (/\.vercel\.app$/i.test(window.location.hostname || "") ? CANON_ORIGIN : window.location.origin) : undefined } });
      if (error) showToast(`Sign-in error: ${error.message}`);
    } catch (e) {
      if (e && (e.code === "APPLE_SIGN_IN_CANCELLED" || /cancel/i.test(e.message || ""))) return;
      showToast(e && e.message ? `Sign-in error: ${e.message}` : "Could not sign in");
    }
  }
  // Email + password uses Supabase's standard signup and confirmation-email flow.
  function fixEmailTypos(raw) {
    let e = String(raw || "").trim().toLowerCase();
    if (!e || e.indexOf("@") < 0) return null;
    const before = e;
    e = e.replace(/\.con$/, ".com").replace(/\.cmo$/, ".com").replace(/\.ocm$/, ".com").replace(/\.comm$/, ".com");
    e = e.replace(/@gmial\./, "@gmail.").replace(/@gamil\./, "@gmail.").replace(/@gnail\./, "@gmail.").replace(/@hotmial\./, "@hotmail.").replace(/@iclod\./, "@icloud.").replace(/@icoud\./, "@icloud.").replace(/@yahooo\./, "@yahoo.");
    return e !== before ? e : null;
  }
  async function resendSignupConfirmation(email) {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: CANON_ORIGIN },
    });
    return error;
  }

  async function passwordAuth() {
    if (!supabase || !authEmail || !authPassword) return;
    const fixed = fixEmailTypos(authEmail);
    if (fixed) { setAuthEmail(fixed); showToast("Fixed a typo in your email \u2014 check it and tap again."); return; }
    setAuthSending(true);
    try { logEvent("auth_method_clicked", null, { method: "password", mode: authMode }); } catch (e) {}
    try { (await loadAuthJourney()).markAuthAttempt(window.sessionStorage, "password"); } catch (e) {}
    // Intent, not conversion. signup_started is analytics-only in GA4 and is
    // deliberately NOT an Ads conversion — submitting a form is not an account.
    if (authMode === "signup") { try { logEvent("signup_started"); } catch (e) {} }
    try {
      const email = authEmail.trim();
      const creds = { email, password: authPassword };
      const res = authMode === "signup"
        ? await supabase.auth.signUp({ ...creds, options: { emailRedirectTo: CANON_ORIGIN } })
        : await supabase.auth.signInWithPassword(creds);

      if (res.error) {
        // A password alone must never confirm an email. Ask Supabase to send a
        // fresh ownership-proof link, then leave the account unsigned-in.
        if (authMode !== "signup" && /not confirmed/i.test(res.error.message || "")) {
          const resendError = await resendSignupConfirmation(email);
          showToast(resendError
            ? "Please confirm your email, then try signing in again."
            : "Please confirm your email. We sent a fresh confirmation link.");
        } else {
          showToast(`Sign-in error: ${res.error.message}`);
        }
      }
      // A session is the proof that Supabase completed the authentication flow.
      // Only then is a signup counted as a completed conversion.
      else if (res.data && res.data.session) {
        // signup_completed / login_completed fire from onAuthStateChange, once, for every method.
        showToast("Signed in");
        setAuthOpen(false, "success");
        setAuthEmail("");
        setAuthPassword("");
      }
      // With email confirmation enabled, signUp deliberately returns a user but
      // no session. The original confirmation email is already sent; resend one
      // for an existing unconfirmed account without revealing whether it exists.
      else if (authMode === "signup") {
        if (res.data && res.data.user && Array.isArray(res.data.user.identities) && res.data.user.identities.length === 0) {
          await resendSignupConfirmation(email);
        }
        showToast(isStandalone
          ? "Check your email to confirm your account, then come back and sign in. The link opens Safari \u2014 that is normal."
          : "Check your email to confirm your account, then sign in.");
      }
      else {
        showToast("Sign-in did not create a session. Please try again.");
      }
    } catch (e) { showToast(e && e.message ? `Sign-in error: ${e.message}` : "Could not sign in"); }
    setAuthSending(false);
  }

  // v4.56 PROTECTED (check-auth.mjs): "Forgot password" sends the Supabase
  // recovery email pointed at the canonical domain.
  async function sendPasswordReset() {
    if (!supabase) return;
    const em = (authEmail || "").trim();
    if (!em || em.indexOf("@") < 0) { showToast("Type your email above first, then tap Forgot password."); return; }
    setResetSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(em, { redirectTo: CANON_ORIGIN });
      if (error) showToast("Could not send reset email: " + error.message);
      else showToast("Reset email sent to " + em + ". Open the link, then set a new password here.");
    } catch (e) { showToast("Could not send reset email"); }
    setResetSending(false);
  }
  async function saveNewPassword() {
    if (!supabase || !newPw) return;
    if (newPw.length < 8) { showToast("Use at least 8 characters."); return; }
    if (newPw !== newPw2) { showToast("Passwords do not match."); return; }
    setPwSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) showToast("Could not update password: " + error.message);
      else { showToast("Password updated. You are signed in."); setRecoveryOpen(false); setNewPw(""); setNewPw2(""); }
    } catch (e) { showToast("Could not update password"); }
    setPwSaving(false);
  }

  async function signOutUser() {
    if (!supabase) return;
    try { await supabase.auth.signOut(); } catch {}
    try {
      const { ensureSignedOutTripIsolation } = await import("../lib/itinerarySync.js");
      const isolated = ensureSignedOutTripIsolation(localStorage, { authReady: true });
      if (isolated !== null) {
        setTrips(isolated);
        setActiveTrip(null);
      }
    } catch {}
    setUser(null);
    showToast("Signed out");
  }
  // In-app account deletion (Apple guideline 5.1.1(v)). The actual server
  // call + local storage cleanup lives in lib/accountDelete.js, imported
  // lazily here so it never sits in the bundle for the near-total majority
  // of sessions that never delete an account. Returns { ok, error? } so the
  // confirm panel in Account.js can show its own inline error without
  // duplicating this function's logic.
  async function deleteAccountUser() {
    if (!supabase || !user) return { ok: false, error: "You are not signed in." };
    try {
      const { deleteAccount } = await import("../lib/accountDelete.js");
      const result = await deleteAccount({ supabase, user, deviceId: deviceId() });
      if (result && result.ok) {
        setUser(null);
        // Deleted accounts must not keep contributing to the identified
        // person's PostHog history from this device — reset() drops the
        // identified distinct id and starts a fresh anonymous one, same as a
        // sign-out on a shared device would want, but mandatory here since
        // the identity itself no longer exists server side.
        try { if (typeof window !== "undefined" && window.posthog) window.posthog.reset(); } catch (e) {}
        // Mirror what the sign-in sync effect (above) sets FROM the same
        // local storage keys lib/accountDelete.js just cleared \u2014 those keys
        // are gone, so the in-memory state that mirrors them has to be reset
        // too, or the UI would keep showing a deleted account's favorites
        // until the next full reload.
        try {
          setLiked({});
          setDisliked({});
          setLikedItems({});
          setDislikedItems({});
          setSharedItems({});
          setLists({ favorites: { id: "favorites", name: "Favorites", emoji: "\u2764\ufe0f", places: [] } });
          setTrips({});
        } catch (e) {}
        setAccountOpen(false);
        showToast("Your account was deleted");
        return { ok: true };
      }
      const message = (result && result.error) || "Could not delete your account. Please try again.";
      showToast(message);
      return { ok: false, error: message };
    } catch (e) {
      const message = "Could not delete your account. Please try again.";
      showToast(message);
      return { ok: false, error: message };
    }
  }
  async function wfShowDiag() {
    try {
      let msg = "URL params: " + (window.location.search || window.location.hash || "clean");
      try { const { data: _d } = await supabase.auth.getSession(); msg = "Session: " + (_d && _d.session ? "ACTIVE, token until " + new Date(_d.session.expires_at * 1000).toTimeString().slice(0, 8) : "NONE") + "\n" + msg; } catch (e) { msg = "Session: NONE (no client)\n" + msg; }
      msg += "\n\nAuth log (old\u2192new):\n" + (JSON.parse(localStorage.getItem("wf_authlog") || "[]").map((r) => r.t + "  " + r.e + (r.s ? " \u2713" : " \u2717")).join("\n") || "(empty)");
      try { if (window.__wfPushToken) msg += "\nPush token: set"; } catch (e) {}
      alert("Wayfind " + BUILD_ID + "\n" + msg);
    } catch (e) {}
  }

  // When a user signs in, push local favorites/likes up and pull theirs down,
  // so saves persist to their account and sync across devices.
  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;
    (async () => {
      try {
        // F1: reconcile favorites against a BASE snapshot (the id-set at last
        // sync) so a favorite removed on ANOTHER device is not resurrected by
        // this device's push-up. Fetch remote first, then 3-way merge — see
        // lib/syncReconcile.reconcileIds. (likes/disliked/shared below still use
        // the legacy union push-up; same reconciler applies as a follow-up.)
        const favPlaces = (lists.favorites && lists.favorites.places) || [];
        const { data: saved } = await supabase.from("saved_places").select("place").eq("user_id", user.id).eq("list_name", "Favorites");
        if (!cancelled && saved) {
          const remotePlaces = saved.map((r) => r.place).filter((p) => p && p.id);
          let favBase = []; try { favBase = JSON.parse(localStorage.getItem("wf_fav_base") || "[]"); } catch {}
          const rec = reconcileIdsSafe(favBase, favPlaces.map((p) => p.id), remotePlaces.map((p) => p.id));
          if (rec.deleteRemote.length) { try { await supabase.from("saved_places").delete().eq("user_id", user.id).eq("list_name", "Favorites").in("place_id", rec.deleteRemote); } catch {} }
          const pushSet = new Set(rec.pushUp);
          const toPush = favPlaces.filter((p) => pushSet.has(p.id));
          if (toPush.length) { try { await supabase.from("saved_places").upsert(toPush.map((p) => ({ user_id: user.id, place_id: p.id, place: p, list_name: "Favorites" })), { onConflict: "user_id,place_id,list_name", ignoreDuplicates: true }); } catch {} }
          const pool = {}; [...remotePlaces, ...favPlaces].forEach((p) => { if (p && p.id) pool[p.id] = p; });
          try { setLocal("wf_fav_base", JSON.stringify(rec.keep)); } catch {}
          // In-flight merge: a favorite toggled during the awaits above is in
          // prev but not in the snapshot (favPlaces) — keep it; one removed during
          // them is in the snapshot but not prev — drop it. Base stays rec.keep so
          // the next sync reconciles anything the race left on the server.
          setLists((prev) => {
            const fav = prev.favorites || { id: "favorites", name: "Favorites", emoji: "❤️", places: [] };
            const curPlaces = (fav.places || []).filter((p) => p && p.id);
            const curById = {}; curPlaces.forEach((p) => { curById[p.id] = p; });
            const ids = mergeSinceSnapshot(favPlaces.map((p) => p.id), rec.keep, curPlaces.map((p) => p.id));
            return { ...prev, favorites: { ...fav, places: ids.map((id) => curById[id] || pool[id]).filter(Boolean) } };
          });
        }
        // F1 (extended): likes / disliked / shared reconcile against a BASE snapshot
        // exactly like favorites, so a removal on another device is not resurrected by
        // this device's push-up (the old union-pull + unconditional re-push below did
        // exactly that). Each is an id-keyed item store {place,ts}; reconcileIds runs
        // the 3-way merge (lib/syncReconcile). rowPlace(r) -> the place object.
        const reconcileColl = async ({ table, listName, storeKey, baseKey, setItems, setBool, boolKey, rows, rowPlace }) => {
          if (cancelled || !rows) return;
          let local = {}; try { local = JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch {}
          const remote = {}; rows.forEach((r) => { const p = rowPlace(r); if (p && p.id) remote[p.id] = p; });
          let base = []; try { base = JSON.parse(localStorage.getItem(baseKey) || "[]"); } catch {}
          const rec = reconcileIdsSafe(base, Object.keys(local), Object.keys(remote));
          if (rec.deleteRemote.length) {
            try { let q = supabase.from(table).delete().eq("user_id", user.id).in("place_id", rec.deleteRemote); if (listName) q = q.eq("list_name", listName); await q; } catch {}
          }
          const toPush = rec.pushUp.map((id) => local[id] && local[id].place).filter((p) => p && p.id);
          if (toPush.length) {
            try { await supabase.from(table).upsert(toPush.map((p) => (listName ? { user_id: user.id, place_id: p.id, place: p, list_name: listName } : { user_id: user.id, place_id: p.id, place: p })), { onConflict: listName ? "user_id,place_id,list_name" : "user_id,place_id", ignoreDuplicates: true }); } catch {}
          }
          // In-flight merge: re-read the store AFTER the awaits so a toggle made
          // during them survives (added) or stays gone (removed).
          let cur = {}; try { cur = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch {}
          const mergedIds = mergeSinceSnapshot(Object.keys(local), rec.keep, Object.keys(cur));
          const next = {};
          mergedIds.forEach((id, i) => { const entry = cur[id] || local[id] || (remote[id] ? { place: remote[id], ts: Date.now() - i } : null); if (entry) next[id] = entry; });
          try { setLocal(storeKey, JSON.stringify(next)); setLocal(baseKey, JSON.stringify(rec.keep)); } catch {}
          if (!cancelled) {
            if (setItems) setItems(next);
            if (setBool) {
              const boolMap = Object.fromEntries(mergedIds.map((id) => [id, true]));
              setBool(boolMap);
              if (boolKey) { try { setLocal(boolKey, JSON.stringify(boolMap)); } catch {} }
            }
          }
        };
        const { data: likeRows } = await supabase.from("likes").select("place_id, place").eq("user_id", user.id);
        await reconcileColl({ table: "likes", listName: null, storeKey: "wf_liked_items", baseKey: "wf_liked_base", setItems: setLikedItems, setBool: setLiked, boolKey: "wf_liked", rows: likeRows, rowPlace: (r) => (r.place && r.place.id ? r.place : (r.place_id ? { id: r.place_id } : null)) });
        const { data: disRows } = await supabase.from("saved_places").select("place").eq("user_id", user.id).eq("list_name", "Disliked");
        await reconcileColl({ table: "saved_places", listName: "Disliked", storeKey: "wf_disliked_items", baseKey: "wf_disliked_base", setItems: setDislikedItems, setBool: setDisliked, boolKey: "wf_disliked", rows: disRows, rowPlace: (r) => r.place });
        const { data: shrRows } = await supabase.from("saved_places").select("place").eq("user_id", user.id).eq("list_name", "Shared");
        await reconcileColl({ table: "saved_places", listName: "Shared", storeKey: "wf_shared_items", baseKey: "wf_shared_base", setItems: setSharedItems, setBool: null, rows: shrRows, rowPlace: (r) => r.place });
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [user, supabaseReady]);

  // "Worth the Drive?" feature
  const [detailContext, setDetailContext] = useState(null); // theme that opened the detail ("drive", "gem", etc.)
  const [myVotes, setMyVotes] = useState({});
  // v5.35: the loader's "Friday evening" moment phrase — post-mount only,
  // so the (possibly hour-stale) ISR HTML and the client can't disagree.
  const [bootMoment, setBootMoment] = useState(null);
  useEffect(() => { try { const _n = nowContext({}); setBootMoment(`${_n.dayName} ${_n.timeBucket === "night" ? "evening" : _n.timeBucket}`); } catch (e) {} }, []);
  // v5.33 hydration fix: every localStorage-backed state above used to be
  // read in its useState initializer — the server rendered the empty
  // fallback, a returning visitor's first client render produced real data,
  // and React hydration failed (minified errors 418/423/425 → full client
  // re-render of the root). All of them now start at the same deterministic
  // fallback on both sides and load from storage after mount, in one place.
  useEffect(() => {
    try { setHookLikes(new Set(JSON.parse(localStorage.getItem("wf_hook_likes") || "[]"))); } catch {}
    try { if (localStorage.getItem("wf_debug") === "1" || /[?&]debug=1/.test(window.location.search)) setDebugOn(true); } catch {}
    try { const c = JSON.parse(localStorage.getItem("wf_place_comments") || "{}"); const legacy = JSON.parse(localStorage.getItem("wf_place_notes") || "{}"); for (const k in legacy) { if (legacy[k] && !c[k]) c[k] = { type: "Tip", text: legacy[k] }; } for (const k in c) { const t = c[k] && c[k].type; if (t === "Insider tip") c[k].type = "Tip"; else if (t === "Recommendation") c[k].type = "Review"; } setPlaceComments(c); } catch {}
    try { setSignals(loadSignals()); } catch {}
    try { setLiked(JSON.parse(localStorage.getItem("wf_liked") || "{}")); } catch {}
    try { setDisliked(JSON.parse(localStorage.getItem("wf_disliked") || "{}")); } catch {}
    try { setLikedItems(JSON.parse(localStorage.getItem("wf_liked_items") || "{}")); } catch {}
    try { setSavedCoupons(JSON.parse(localStorage.getItem("wf_coupons") || "{}")); } catch {}
    couponWalletHydrated.current = true;
    // v7.02: on-device event thumbs (see toggleEventSignal). Shape-checked on
    // read so a hand-edited or half-written key cannot crash the first paint.
    try { const es = JSON.parse(localStorage.getItem("wf_event_signals") || "{}"); setEventSignals({ liked: (es && es.liked) || {}, disliked: (es && es.disliked) || {} }); } catch {}
    try { setDislikedItems(JSON.parse(localStorage.getItem("wf_disliked_items") || "{}")); } catch {}
    try { setSharedItems(JSON.parse(localStorage.getItem("wf_shared_items") || "{}")); } catch {}
    try { setSignupDone(!!localStorage.getItem("wf_signed_up")); } catch {}
    try { setMyVotes(JSON.parse(localStorage.getItem("wf_drive_votes") || "{}")); } catch {}
  }, []);
  // v7.02: the events rail's Save state is the SERVER's, not a local guess —
  // a heart that resets on reload teaches the reader the save did not take.
  // Declared here (not beside the state) because it reads `user`, which is
  // declared further down; a dependency array referencing it earlier is a TDZ
  // crash at render, not a lint nit.
  useEffect(() => {
    let dead = false;
    if (!user) { setSavedEvents({}); return; }
    fetchSavedItems(user.id).then((rows) => {
      if (dead) return;
      const next = {};
      (rows || []).forEach((r) => { if (r && r.item_type === "event" && r.item_id) next[r.item_id] = true; });
      setSavedEvents(next);
    }, () => {});
    return () => { dead = true; };
  }, [user]);

  // A public intent route can clip a coupon before this app shell mounts.
  // Once an account session is available, mirror the local wallet into the
  // private Coupons folder so every saved deal follows the member to their
  // other devices. Upsert makes this safe to repeat after future clips.
  useEffect(() => {
    if (!couponWalletHydrated.current || !supabase || !user) return;
    Object.values(savedCoupons || {}).forEach((entry) => {
      const c = entry && entry.c;
      if (!c || !c.id) return;
      svFolderUpsert("Coupons", { id: "coupon:" + c.id, name: (c.business ? c.business + " — " : "") + c.title, address: c.details || "", types: ["coupon"], rating: null, reviews: 0, lat: null, lng: null, _coupon: c });
    });
  }, [user, savedCoupons, supabaseReady]);
  const [communityVotes, setCommunityVotes] = useState({});
  const [searchMode, setSearchMode] = useState(false);
  const [searchFeed, setSearchFeed] = useState(null);
  const [searchFeedQuery, setSearchFeedQuery] = useState("");
  const [searchLabel, setSearchLabel] = useState("");
  const galleryRef = useRef(null);
  function scrollGallery(dir) {
    const el = galleryRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" }); // one full-width photo per tap (owner 2026-11-18)
  }

  // ── Full-screen photo viewer paging (v6.43) ────────────────────────────────
  // Owner report: "when you click on the picture and it gets bigger you cannot
  // flip pictures — the only way is to go back to the small one and slide."
  // The viewer only ever knew one URL, so there was nothing to page through.
  // It now derives the same list the sheet gallery shows and moves within it
  // by swipe, arrow key, or the on-screen arrows.
  const lightboxPhotos = detailGalleryPhotos(detail);
  const lightboxIndex = lightbox ? lightboxPhotos.indexOf(lightbox) : -1;
  // Wraps, so the last photo's "next" is the first — a dead-end arrow on a
  // full-screen viewer reads as broken.
  function goLightbox(dir) {
    const n = lightboxPhotos.length;
    if (n < 2 || lightboxIndex < 0) return;
    setLbDrag(0);
    setLightbox(lightboxPhotos[(lightboxIndex + dir + n) % n]);
  }
  // Keep the small gallery on whatever photo the viewer was left on, so
  // closing does not teleport the user back to where they started.
  useEffect(() => {
    if (lightbox) return;
    const i = lastLightboxIndex.current;
    lastLightboxIndex.current = -1;
    if (i <= 0) return;
    const el = galleryRef.current;
    // Slides are 100%-wide flex items with a 6px gap (see sheets/Detail.js).
    if (el) el.scrollTo({ left: i * (el.clientWidth + 6), behavior: "auto" });
  }, [lightbox]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lightboxIndex >= 0) lastLightboxIndex.current = lightboxIndex; }, [lightboxIndex]);
  // Arrow keys page; Escape is handled with the rest of the dialog stack below.
  useEffect(() => {
    if (!lightbox || lightboxPhotos.length < 2) return undefined;
    const onKey = (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); goLightbox(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); goLightbox(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, lightboxIndex, lightboxPhotos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Preload the neighbours so a swipe lands on a painted image, not a flash.
  useEffect(() => {
    if (!lightbox || lightboxIndex < 0 || typeof window === "undefined") return;
    const n = lightboxPhotos.length;
    if (n < 2) return;
    for (const d of [1, -1]) {
      const src = lightboxPhotos[(lightboxIndex + d + n) % n];
      if (src) { const img = new window.Image(); img.src = src; }
    }
  }, [lightbox, lightboxIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pinch to zoom (owner 2026-11-18): two fingers, or a page already zoomed in,
  // belong to the browser's zoom, never to photo paging.
  const lightboxZoomed = () => typeof window !== "undefined" && !!window.visualViewport && window.visualViewport.scale > 1.01;
  function lightboxTouchStart(e) {
    const t = e.touches && e.touches[0];
    if (!t) return;
    if (e.touches.length > 1 || lightboxZoomed()) { lbTouch.current = null; setLbDrag(0); return; }
    lbTouch.current = { x: t.clientX, y: t.clientY, axis: null };
  }
  function lightboxTouchMove(e) {
    const g = lbTouch.current;
    const t = e.touches && e.touches[0];
    if (!g || !t) return;
    if (e.touches.length > 1) { lbTouch.current = null; setLbDrag(0); return; }
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    // Lock the axis once past the noise floor so a diagonal drag does not
    // fight the close gesture.
    if (!g.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (g.axis !== "x") return;
    g.moved = true;
    // The gesture's own record of how far it travelled. `lbDrag` is the VISUAL
    // offset only: it is React state, so a flick whose touchmove and touchend
    // land in the same task (a fast swipe, or a synthetic one) reaches touchend
    // before React has committed it, and the swipe silently does nothing. The
    // ref is written synchronously, so the decision below is never racy.
    g.dx = dx;
    if (lightboxPhotos.length > 1) setLbDrag(dx);
  }
  function lightboxTouchEnd() {
    const g = lbTouch.current;
    lbTouch.current = null;
    const dx = g ? (g.dx || 0) : 0;
    setLbDrag(0);
    if (!g || g.axis !== "x") return;
    if (g.moved) lbSwipeAt.current = Date.now();
    // ~18% of the viewport, floored at 40px — the same feel as the sheet drag.
    const threshold = Math.max(40, (typeof window !== "undefined" ? window.innerWidth : 390) * 0.18);
    if (dx <= -threshold) goLightbox(1);
    else if (dx >= threshold) goLightbox(-1);
  }
  // Only a real tap closes: a click within 500ms of a swipe is the browser's
  // synthesised one, not intent.
  function closeLightbox() {
    if (Date.now() - lbSwipeAt.current < 500) return;
    setLightbox(null);
  }

  // Detect viewport so desktop gets a wider, side-by-side layout.
  // 2026-09-28 perf: store the BOOLEAN, not the pixel width. setVw(innerWidth)
  // re-rendered this whole ~7.7k-line component on every resize event (every
  // pixel of a desktop drag); a boolean only changes when the breakpoint is
  // crossed, and React bails out on an identical primitive.
  const [vw, setVw] = useState(0);
  useEffect(() => {
    const onR = () => setVw(window.innerWidth >= 900 ? 900 : 1);
    onR();
    window.addEventListener("resize", onR, { passive: true });
    return () => window.removeEventListener("resize", onR);
  }, []);
  const isDesktop = vw >= 900;

  function openClassicSurprise() {
    setOneMoveOpen(false);
    setSurprisePick(null);
    setScreen("surprise");
    try { window.scrollTo(0, 0); } catch {}
  }
  function openSurprise() {
    let oneMove = false;
    try {
      oneMove = readOneMoveEnabled({
        posthog: typeof window !== "undefined" ? window.posthog : null,
        search: typeof window !== "undefined" ? window.location.search : "",
        hostname: typeof window !== "undefined" ? window.location.hostname : "",
      });
    } catch (e) {}
    if (oneMove) {
      setOneMoveOpen(true);
      return;
    }
    openClassicSurprise();
  }
  function noteSearchImpressions(cards) {
    try {
      if (!cards || !cards.length || typeof window === "undefined") return {};
      if (!readOutcomeLoopEnabled({ posthog: window.posthog, search: window.location.search, hostname: window.location.hostname })) return {};
      const recId = mintRecId();
      const items = [];
      for (let i = 0; i < cards.length && items.length < 12; i++) {
        const card = cards[i];
        if (!card) continue;
        const itemId = card.kind === "event" ? (card.event_id || card.id) : card.id;
        if (!itemId) continue;
        try { card._recId = recId; } catch (e) {}
        items.push({ item_type: card.kind === "event" ? "event" : "place", item_id: String(itemId), rank: items.length + 1 });
      }
      if (!items.length) return {};
      import("../lib/outcomeLoopClient.js").then((m) => {
        try { m.sendImpressions({ surface: "search", recId, context: { source: "search" }, items }, { enabled: true }); } catch (e) {}
      }).catch(() => {});
      return { rec_id: recId };
    } catch (e) { return {}; }
  }
  function pickSurprise(pool) {
    if (!pool || !pool.length) return null;
    const open = pool.filter((p) => p.openNow === true);
    const src = (open.length >= 3 ? open : pool).slice(0, 8);
    return src[Math.floor(Math.random() * src.length)];
  }
  function rerollSurprise() {
    const pool = (surprisePool || []).filter(Boolean);
    if (!pool.length) { showToast("Nothing to roll here yet"); return; }
    setRolling(true);
    const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const iv = setInterval(() => setDiceFace(faces[Math.floor(Math.random() * 6)]), 85);
    setTimeout(() => {
      clearInterval(iv);
      setRolling(false);
      setDiceFace("🎲");
      setSurprisePick(pool[Math.floor(Math.random() * pool.length)]);
    }, 800);
  }

  // The pool the dice rolls from depends on where the user is: their favorites,
  // their For You feed, a badge page, or the current list of nearby spots.
  function rollDicePool() {
    if (screen === "saved") {
      if (activeList && lists[activeList]) return lists[activeList].places;
      return Object.values(lists).flatMap((l) => l.places || []);
    }
    if (screen === "suggested") return suggested || [];
    if (screen === "experience") return expPlaces || [];
    return view;
  }
  function animateRollThenPick(rawPool) {
    const pool = (rawPool || []).filter(Boolean);
    if (!pool.length) { showToast("Nothing to roll here yet"); setRolling(false); return; }
    setRolling(true);
    const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const iv = setInterval(() => setDiceFace(faces[Math.floor(Math.random() * 6)]), 85);
    setTimeout(() => {
      clearInterval(iv);
      setRolling(false);
      setDiceFace("🎲");
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) { diceRouteRef.current = true; setSurprisePool(pool); setSurprisePick(pick); setScreen("surprise"); try { window.scrollTo(0, 0); } catch {} }
    }, 1000);
  }
  function rollDice() { try { logEvent("dice", null); } catch (e) {} setDiceChoose(true); }
  useEffect(() => {
    try { setLunchAttemptsUsed(lunchRevealCount(document.cookie, siteTodayStr())); } catch { setLunchAttemptsUsed(0); }
  }, [menuSheet, user]);

  // The endpoint is intentionally owned-inventory-only and already ranked by
  // Wayfind. It also fails closed on missing menu editorial, because every
  // revealed postcard promises a specific must-try order.
  async function rollLunchPick() {
    if (homeRolling) return;
    if (!center) { showToast("Finding your location first"); return; }
    if (!authReady) { showToast("Checking your lunch picks…"); return; }
    const day = siteTodayStr();
    const used = (() => { try { return lunchRevealCount(document.cookie, day); } catch { return lunchAttemptsUsed; } })();
    const limit = lunchRevealLimit(!!user);
    if (used >= limit) {
      showToast(user ? "You've used both lunch picks for today" : "Sign in for one more lunch pick today");
      return;
    }
    setHomeRolling(true);
    const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const iv = setInterval(() => setHomeDiceFace(faces[Math.floor(Math.random() * 6)]), 90);
    const started = Date.now();
    let reveal = null;
    const revealController = new AbortController();
    const revealTimer = setTimeout(() => revealController.abort(new Error("lunch reveal deadline")), 10000);
    try {
      const authHeaders = await likesAuthHeaders(supabase);
      const response = await fetch("/api/lunch-break", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeaders },
        body: JSON.stringify({
          lat: center.lat,
          lng: center.lng,
          deviceId: deviceId(),
          excludeIds: rollHistory.map((p) => p?.id).filter(Boolean).slice(0, 2),
        }),
        signal: revealController.signal,
      });
      const data = await response.json().catch(() => null);
      reveal = { ok: response.ok, status: response.status, data };
    } catch (e) {
      reveal = { ok: false, status: 0, data: { error: "Lunch reveals are taking too long. Please try again." } };
    } finally {
      clearTimeout(revealTimer);
    }
    const remaining = Math.max(0, 900 - (Date.now() - started));
    setTimeout(() => {
      clearInterval(iv);
      setHomeDiceFace("🎲");
      setHomeRolling(false);
      const allowance = reveal?.data?.allowance;
      if (Number.isInteger(allowance?.used)) {
        try { document.cookie = lunchRevealCookieValue(day, allowance.used, window.location.protocol === "https:"); } catch {}
        setLunchAttemptsUsed(allowance.used);
      }
      if (reveal?.status === 429) {
        showToast(user ? "You've used both lunch picks for today" : "Sign in for one more lunch pick today");
        return;
      }
      const pick = reveal?.ok ? reveal.data?.place : null;
      if (!pick) { showToast(reveal?.data?.error || "Lunch reveals are temporarily unavailable"); return; }
      setRollHistory((h) => [pick, ...h.filter((x) => x && x.id !== pick.id)].slice(0, 8));
      try { logEvent("lunch_city_reveal", pick, { attempt: allowance?.used || used + 1, signed_in: !!user, enforced: "server" }); } catch (e) {}
    }, remaining);
  }
  async function rollFor(spec) {
    setDiceChoose(false);
    if (!spec || spec.any || !center) { animateRollThenPick(rollDicePool()); return; }
    setRolling(true);
    const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const iv = setInterval(() => setDiceFace(faces[Math.floor(Math.random() * 6)]), 85);
    let res = [];
    try { res = await searchPlaces(spec.cat, "all", { lat: center.lat, lng: center.lng }, 32000, "all", spec.kw || ""); } catch {}
    // v6.44: a dice bucket may declare what actually belongs in it. This is a
    // HARD filter on purpose — falling back to the unfiltered pool when nothing
    // matches is what produced "Parks & outdoors -> escape room". If a bucket
    // genuinely has nothing nearby, the honest answer is the "nothing found"
    // toast below, not a confidently wrong pick.
    let pool = (res || []).filter(Boolean);
    if (typeof spec.filter === "function") { try { pool = pool.filter(spec.filter); } catch (e) {} }
    pool = pool.sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
    const availToday = pool.filter((p) => p.openNow !== false || (p.nextOpen && p.nextOpen.today));
    res = (availToday.length >= 3 ? availToday : pool).slice(0, 12);
    setTimeout(() => {
      clearInterval(iv);
      setRolling(false);
      setDiceFace("🎲");
      if (res.length) { const pick = res[Math.floor(Math.random() * res.length)]; diceRouteRef.current = true; setSurprisePool(res); setSurprisePick(pick); setScreen("surprise"); try { window.scrollTo(0, 0); } catch {} }
      else showToast("Nothing in that mood near you right now \u2014 roll again");
    }, 900);
  }

  // PROTECTED (check-cards.mjs): revenue keys open the themed Best-of style
  // sheet — never the legacy experience screen.
  function openExpSheet(key) {
    const e = EXPERIENCES[key]; if (!e) return;
    const m = revenueExpMeta(key, cityNow) || {};
    const heroImageOverride = arguments.length > 1 ? arguments[1] : null;
    const heroImage = key === "gem"
      ? "/cards/hidden-gems-adobestock-321810820.jpeg"
      : key === "family"
        ? "/cards/family-favorites-pool-hero.jpg"
      : key === "budget"
        ? "/cards/big-fun-budget-city-hero.jpg"
      : key === "romantic"
        ? "/cards/date-night-dining-hero.jpg"
      : key === "entertainment"
        ? "/cards/trending-near-you-adobestock-434128766.jpeg"
        : null;
    // v6.52: Seasonal Picks names itself after whatever season it actually is
    // right now \u2014 computed at open time (never a stale hardcoded season) so
    // "Fall Picks" only ever shows in fall. v6.55: uses SEASON_META's real
    // photo when the current season has one (summer, so far); seasons without
    // one still fall back to the sheet's existing accent-colored gradient
    // header, same as outdoors/datenight/etc.
    const seasonNow = key === "seasonal" ? currentSeason() : null;
    const sm = seasonNow ? SEASON_META[seasonNow] : null;
    const cityShort = locName ? String(locName).split(",")[0] : "your area";
    setHookDetail({
      id: "exp-" + key, theme: key, fetchKey: key, accent: m.accent || C.accent,
      emoji: sm ? sm.emoji : e.icon,
      label: sm ? sm.label + " Picks" : cityFix(e.label),
      highlightWord: m.hl || "",
      hook: sm ? "The best of " + cityShort + " for " + sm.label.toLowerCase() + " " + sm.emoji : (m.hook || e.lead || e.title),
      subtitle: m.sub || "",
      cta: m.cta || "Explore \u2192",
      themeTitle: sm ? sm.label + " Picks Near You" : cityFix(e.title),
      themeBody: e.lead,
      heroImage: heroImageOverride || heroImage || (sm && sm.heroImage) || null,
      places: null,
    });
    try { window.scrollTo(0, 0); } catch {}
  }
  // v6.55 (owner): "everyone loves a puppy!" — place Seasonal Picks where the
  // user sees it right away (the very first slide, ahead of even the
  // orientation card) AND repeat it as the last slide, a closing reminder —
  // "engage with them technically twice." One implementation, reused at both
  // ends of both hero rails, so the two placements can never drift apart.
  // srcTag ("top" | "end") only distinguishes the two spots in analytics.
  // v6.57, two changes here:
  //  COPY — the subtitle read "What actually fits summer right now", which
  //    describes the MECHANISM rather than the list. It states the filter now.
  //    No hardcoded count or temperature: list length is dynamic per location
  //    and the weather is live, so a literal "16 places" or "94°" would be a
  //    number we cannot keep.
  //  DESTINATION — routes to the /seasonal LIST PAGE (IntentPageClient, the
  //    /family and /date-night template) instead of openExpSheet's
  //    hero-card-plus-one-detail-card sheet, so Seasonal Picks is the same kind
  //    of object as every other list surface. This was the ONLY caller of the
  //    old seasonal sheet path, so that path is retired rather than bypassed.
  //    scripts/test-seasonal-picks.mjs was re-pointed (not deleted) to lock the
  //    new destination, on owner instruction: "Find the component /date-night
  //    uses. Point the Summer Picks page at it."
  //    NOTE: do not name the old sheet call literally in these comments — the
  //    guard asserts that string is absent from this file, and a comment
  //    mentioning it is indistinguishable from a live call to a text search.
  // Both placements (top and end, per v6.55) route through this one helper, so
  // they cannot drift apart.
  // v6.58 — ONE destination helper for every list surface.
  //
  // Before this, the quick-link tiles and the hero cards opened openExpSheet:
  // eyebrow, headline, "N curated picks", a Top-rated dropdown, then big
  // stacked photo cards. IntentPageClient (/date-night, /family, /seasonal,
  // /hidden-gems) is the list template. Both existed, so the SAME content had
  // two looks — Date night was reachable as a sheet from its tile AND as a page
  // at /date-night, which is the duplication in miniature.
  //
  // Every tile now routes here, and the city rides along so the page can name
  // it (the pages read ?city=).
  function goIntent(path) {
    try {
      const q = locName ? "?city=" + encodeURIComponent(locName.split(",")[0]) : "";
      window.location.assign(path + q);
    } catch (e) {}
  }
  function openMoment(sel) {
    markIntroSeen(); // durable, once per device — see lib/introGate.js
    setIntroOpen(false);
    try { logEvent("intro_build", null, { chips: sel.join(",") }); } catch (e) {}
    const spec = composeMoment(sel, cityNow);
    if (spec.surprise) { setMenuSheet("pick"); return; }
    const e = EXPERIENCES[spec.base] || EXPERIENCES.entertainment;
    setHookDetail({ id: "moment-" + Date.now(), theme: spec.base, fetchKey: spec.base, radiusOverride: spec.radiusOverride, priceMax: spec.priceMax, openNowOnly: spec.openNowOnly, extraKeyword: spec.extraKeyword, accent: C.accent, emoji: e.icon, label: spec.title, highlightWord: "", hook: spec.title, subtitle: spec.body || "", cta: "", themeTitle: spec.title, themeBody: spec.body || e.lead, places: null });
    try { window.scrollTo(0, 0); } catch (e2) {}
  }
  function openExperience(key) {
    if (!EXPERIENCES[key]) return;
    if (REVENUE_EXP_KEYS.includes(key)) { openExpSheet(key); return; }
    setActiveBadge(key);
    setExpPlaces(null);
    setExpSort("rated");
    // Moment fix (MOMENT_PICKS_DIAGNOSIS.md, Phase 1): open a moment view at
    // the INTENT's real scope, not the app-wide 17mi default that hid the
    // museums/cafés a mood day is made of. The effect still fetches wide; this
    // is the visible-list radius, so the same intent shows the same places
    // whether it's opened from a chip, the mood modal, or a deep link.
    setExpMi(intentRadiusMi(key));
    setScreen("experience");
    try { window.scrollTo(0, 0); } catch {}
  }

  function openSuggested() {
    setIntent(null);
    setCat("food");
    setSub("all");
    setVibe("all");
    setQuery("");
    setEventCat("auto");
    setEventDate("all");
    setBrowseCat(null);
    setMoodPick(null);
    setScreen("suggested");
    try { window.scrollTo(0, 0); } catch {}
  }

  // Tapping an event venue opens that venue as a real Wayfind place, so its AI
  // tips (arrival, parking, what to know) come from the venue's own reviews.
  async function openVenue(e) {
    const q = [e.venue, e.city].filter(Boolean).join(" ");
    if (!q) return;
    showToast("Loading venue…");
    const ctr = (e.lat != null && e.lng != null) ? { lat: e.lat, lng: e.lng } : center;
    try {
      const v = await findPlace(q, ctr);
      if (v) {
        if (v.lat != null && v.lng != null && center && center.lat != null) {
          const d = miBetween(center.lat, center.lng, v.lat, v.lng);
          if (d != null) v.distMi = d;
        }
        v._event = { name: e.name || "Event", date: e.date || "", time: e.time || "", url: e.url || "" };
        openDetail(v);
      } else showToast("Could not find this venue");
    } catch { showToast("Could not load venue details"); }
  }

  // Swipe a bottom sheet down (from its top) to close it, shared across every pop-up
  // sheet. Engages only when the sheet is scrolled to the top and the pull is clearly
  // downward, so normal scrolling and any horizontal content keep working; each sheet
  // passes its own close action. Tapping a Close button still works too.
  function sheetDragStart(e, onClose) {
    const el = e.currentTarget;
    const t = e.touches[0];
    sheetDragRef.current = { el, onClose, y0: t.clientY, x0: t.clientX, atTop: el.scrollTop <= 0, active: true, decided: false, dragging: false, dy: 0 };
    el.style.transition = "none";
  }
  function sheetDragMove(e) {
    const d = sheetDragRef.current;
    if (!d || !d.active || !d.el) return;
    const dy = e.touches[0].clientY - d.y0;
    const dx = e.touches[0].clientX - d.x0;
    if (!d.decided) {
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
      d.decided = true;
      d.dragging = d.atTop && dy > 0 && Math.abs(dy) > Math.abs(dx);
      if (!d.dragging) { d.active = false; return; }
    }
    if (d.dragging && dy > 0) { d.dy = dy; d.el.style.transform = "translateY(" + dy + "px)"; }
  }
  function sheetDragEnd() {
    const d = sheetDragRef.current;
    const el = d && d.el;
    if (!el) { sheetDragRef.current = {}; return; }
    el.style.transition = SHEET_EASE;
    if (d.dragging && d.dy > 90) {
      el.style.transform = "translateY(110%)";
      const oc = d.onClose;
      setTimeout(() => { try { oc && oc(); } catch (er) {} }, 340);
    } else {
      el.style.transform = "translateY(0px)";
    }
    sheetDragRef.current = {};
  }

  const openGemPlace = async (g) => {
    try {
      showToast("Opening " + g.name + "\u2026");
      const pl = await findPlace(g.name + " " + (g.area || "Orlando") + " FL", center);
      if (pl && pl.id) openDetail(pl); else showToast("Couldn't find " + g.name + " right now");
    } catch (e) { showToast("Couldn't open " + g.name + " right now"); }
  };
  // Unique finds: curated gems Google's prominence ranking buries. Renders from
  // static data (zero passive Google calls); tapping a gem runs one cached
  // findPlace and opens the detail sheet.
  // v4.85 — VIATOR LOCATION FIX: every entry in Gems.GEMS is an Orlando-market
  // venue. This rail used to render for EVERY user, so a Parrish user could
  // tap into an Orlando detail sheet whose Viator links were Orlando products
  // ("Explore Orlando"). It now renders only inside the Orlando metro.
  const renderUniqueFinds = () => {
    if (resolveMetro(locName) !== "orlando") return null;
    return (
    <div style={{ margin: "14px 0 4px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: C.light }}>Unique finds near you</div>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: C.muted, letterSpacing: ".5px", textTransform: "uppercase" }}>curated</div>
      </div>
      <div style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 6, WebkitOverflowScrolling: "touch" }}>
        {Gems.GEMS.map((g) => (
          <div key={g.key} onClick={() => openGemPlace(g)} role="button" tabIndex={0} onKeyDown={KB_CLICK} style={{ minWidth: 218, maxWidth: 218, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 13px", cursor: "pointer", flexShrink: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: C.light, lineHeight: 1.2 }}>{g.name}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
              {g.award ? <span style={{ fontSize: 9.5, fontWeight: 800, color: "#E8B84B", border: "1px solid rgba(232,184,75,.5)", borderRadius: 999, padding: "2px 8px", letterSpacing: ".4px" }}>{g.award.label}</span> : null}
              <span style={{ fontSize: 10.5, fontWeight: 600, color: C.muted }}>{g.area}</span>
            </div>
            <div style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.45, marginTop: 7, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{g.note}</div>
          </div>
        ))}
      </div>
    </div>
    );
  };

  // World Cup hero card. topSlot=true renders only on match days (fixed
  // knockout calendar); topSlot=false renders mid-feed on off days.
  const renderWorldCupCard = (topSlot) => { const _w = Hol.worldCup(new Date()); if (!_w) return null;
    // Same law as the holiday card, same module — "Where to watch near {loc}"
    // is the same promise and needs the same evidence. See lib/promoLocation.js.
    if (!locationPromoAllowed({ coverage: railsCoverage })) return null; if (Hol.worldCupDaysToNext(new Date()) > 2) return null; if (!!topSlot !== Hol.worldCupMatchToday(new Date())) return null; const _wc = Hol.themeFor(_w.key); const _wct = Hol.contentFor(_w.key, _w.name); return (
                      <div className="wf-hol-cv" style={{ borderRadius: 18, padding: "18px 16px 16px", marginBottom: 12, background: _wc.grad, border: `1px solid ${_wc.border}`, boxShadow: "0 10px 28px rgba(0,0,0,.42)", position: "relative", overflow: "hidden" }}>
                      <button type="button" className="wf-holiday-open" onClick={() => openHoliday(_w)} aria-label={_wct.headline(locName)} style={{ position: "absolute", inset: 0, zIndex: 1, opacity: 0, border: 0, padding: 0, cursor: "pointer", background: "transparent" }} />
                      <style dangerouslySetInnerHTML={styleHtml("@keyframes wcJuggle{0%{transform:translateY(0) rotate(0deg);animation-timing-function:cubic-bezier(.17,.84,.44,1)}45%{transform:translateY(-26px) rotate(180deg);animation-timing-function:cubic-bezier(.55,0,.85,.36)}90%{transform:translateY(0) rotate(360deg)}100%{transform:translateY(0) rotate(360deg)}}@keyframes wcBob{0%,86%,100%{transform:translateY(0)}93%{transform:translateY(2px)}}@keyframes wcGlow{0%,100%{opacity:.5}50%{opacity:1}}")} />
                      <span style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, rgba(255,255,255,.03) 0px, rgba(255,255,255,.03) 26px, transparent 26px, transparent 52px)", pointerEvents: "none" }} />
                      <span aria-hidden="true" style={{ position: "absolute", right: 12, bottom: 6, width: 64, height: 116, pointerEvents: "none", opacity: .97 }}><span style={{ position: "absolute", left: 35, bottom: 72, fontSize: 15, animation: "wcJuggle 1.5s infinite" }}>⚽</span><picture><source type="image/avif" srcSet="/opt/wf-player-142.avif" /><source type="image/webp" srcSet="/opt/wf-player-142.webp" /><img src="/wf-player.png" alt="" draggable={false} loading="lazy" decoding="async" style={{ position: "absolute", left: 32, bottom: 0, height: 74, width: "auto", animation: "wcBob 1.5s infinite", filter: "drop-shadow(0 3px 8px rgba(0,0,0,.5))" }} /></picture></span>
                      
                      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, background: _wc.stripe, animation: "wcGlow 2.8s ease-in-out infinite" }} />
                      <button onClick={(e) => { e.stopPropagation(); const _rot = Math.floor(Math.random() * 10); const _wr = wcRotation(_rot); const _url = listShareUrl("worldcup", _wr.title, 0, locName, "worldcup") + "&rot=" + _rot; shareLink(_wr.title, _url, () => showToast("Link copied"), _wr.title + " — " + _wr.desc + "\nWorld Cup watch spots on Wayfind:", () => { try { logEvent("share", null, { kind: "list", theme: "hol-worldcup", rot: _rot }); } catch (er) {} }); }} aria-label="Share" title="Share" style={{ position: "absolute", top: 10, right: 10, width: 34, height: 34, borderRadius: "50%", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.3)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", zIndex: 2 }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7" /></svg></button>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 24, filter: "drop-shadow(0 0 8px rgba(232,184,75,.6))" }}>{_w.emoji}</span>
                      <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "1px", color: _wc.text, textTransform: "uppercase" }}>{_wct.tag}</span>
                      </div>
                      <div style={{ fontSize: 21, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15, letterSpacing: "-0.3px" }}>{_wct.headline(locName)}</div>
                      <div style={{ fontSize: 12.5, color: _wc.text, marginTop: 5, lineHeight: 1.4 }}>{_wct.sub}</div>
                      <div style={{ display: "inline-flex", alignItems: "center", marginTop: 12, padding: "8px 16px", borderRadius: 999, background: _wc.accent, color: "#0D1117", fontSize: 12.5, fontWeight: 800 }}>See the watch parties ›</div>
                      <div style={{ display: "flex", gap: 18, marginTop: 12, flexWrap: "wrap", paddingRight: 56 }}>
                      <a href="https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ position: "relative", zIndex: 2, fontSize: 11.5, fontWeight: 700, color: _wc.text, textDecoration: "underline" }}>Schedule and tickets ↗</a>
                      <a href="https://watchwc.com" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ position: "relative", zIndex: 2, fontSize: 11.5, fontWeight: 700, color: _wc.text, textDecoration: "underline" }}>Find tonight's game ↗</a>
                      </div>
                      </div>
                      ); };

  function shareApp() {
    const url = CANON_ORIGIN;
    shareLink("Wayfind", url, () => { setShareCopied(true); setTimeout(() => setShareCopied(false), 1800); }, "Find great things to do near you with Wayfind", () => { try { logEvent("share", null, { kind: "app" }); } catch (e) {} });
  }
  function pickCat(id) { categoryChosenRef.current = true; setCat(id); setSub("all"); setVibe("all"); setQuickFilter(null); setSearchMode(false); setSearchLabel(""); setScreen("explore"); }
  // Reset the scroll container to the top whenever the list the user is looking
  // at changes — category, sub-filter, vibe, sort, intent, distance, or screen.
  // Without this, changing a filter leaves you stranded mid-list looking at
  // different content.
  // v8.41: ...UNLESS a deliberate landing is in flight. The nav's jump-to-results
  // is triggered by the very setters this effect watches, so an unconditional
  // zero here is the thing that cancelled it — see landingRef above. Stranding
  // is still impossible: a landing always ends (settled, abandoned to the reader,
  // or the 4s ceiling) and every path that does not land still resets.
  useEffect(() => { try { if (scrollRef.current && !landingRef.current && !posRestore.current) scrollRef.current.scrollTo({ top: 0 }); } catch (e) {} setMapPreview(null); setEventPreview(null); setMapDrawer(false); }, [cat, sub, vibe, intent, searchRadius, screen, activeBadge]);
  // v6.08 (PR-C): when a place detail closes (back), restore the list scroll
  // position captured on open. The list stays mounted behind the sheet so its
  // items already exist; a double rAF waits for the close re-render. Keyed by
  // the list identity so switching lists never cross-restores.
  useEffect(() => {
    if (detail != null) return;
    const key = screen + "|" + cat + "|" + sub + "|" + vibe;
    const s = scrollRestore.current;
    if (!s || !scrollRef.current || s.key !== key) return;
    scrollRestore.current = null;
    return restoreBrowsePosition(scrollRef.current, s);
  }, [detail]);
  // ══ v8.23.4 — DO NOT LOSE THE READER'S PLACE ═══════════════════════════
  //
  // Owner, 2026-08-19: "let's say the user click and goes to google maps, when
  // they go back they go back to the start of the page and they have to go
  // through the taxonomy all over again... there is nothing more annoying than
  // losing your place in the site."
  //
  // THE MECHANISM THAT WAS SUPPOSED TO STOP THIS WAS HALF-BUILT. v6.08 captured
  // the list scroll on detail-open into BOTH an in-memory ref and
  // sessionStorage("wf_sc_<key>") — and only the ref was ever read back. A ref
  // dies with the page. So the one path it protected was closing the detail
  // sheet in-session; the moment the reader actually LEFT — Google Maps, a
  // booking hop, any outbound tap — the surviving copy sat unread in
  // sessionStorage and they came back to the top of a default tab.
  //
  // Scroll alone was never the whole loss either. The taxonomy IS the position:
  // Night out > Speakeasy scrolled halfway down is four taps to rebuild, and
  // none of screen/cat/browseCat/sub/vibe survived a reload.
  //
  // WHY sessionStorage AND NOT localStorage: this is "where I was a moment
  // ago", not a preference. It must not resurrect a three-day-old tab state on
  // a fresh visit, and the 30-minute ceiling below is a second belt on that.
  const posRestore = useRef(null);
  const cancelPositionRestore = useRef(null);
  const posRead = useRef(false);
  const browseReturn = useRef(null);
  const activeEntryKey = useRef(null);
  const positionWriter = useRef(null);
  const writingPosition = useRef(false);
  function captureBrowseReturn() {
    if (!browseCat && scrollRef.current) browseReturn.current = browsePosition(scrollRef.current);
  }
  const [restoreVersion, setRestoreVersion] = useState(0);
  function positionEntryKey() {
    const h = window.history;
    let key = h.state?.__wfPositionKey;
    if (!key) {
      key = Date.now().toString(36) + Math.random().toString(36).slice(2);
      h.replaceState({ ...h.state, __wfPositionKey: key }, "");
    }
    activeEntryKey.current = key;
    return key;
  }
  function readPosition() {
    const key = positionEntryKey();
    // A local of the same name on purpose: reading the storage global throws
    // where site data is blocked, and no storage means no saved position.
    const sessionStorage = safeSessionStorage();
    if (!sessionStorage) return null;
    const entryRaw = sessionStorage.getItem("wf_pos_entry_" + key);
    const genericRaw = entryRaw ? null
      : (["/", "/v8"].includes(window.location.pathname) && !window.location.search ? sessionStorage.getItem("wf_pos") : null);
    const p = JSON.parse(entryRaw || genericRaw || "null");
    if (!p || !p.ts || Date.now() - p.ts > 30 * 60000) {
      sessionStorage.removeItem("wf_pos");
      return null;
    }
    // THE MAP DEAD-END (reproduced on prod 2026-10-30, deterministic in a
    // fresh tab): open /map, then go to gowayfind.com — you land back on /map,
    // with the HOMEPAGE <title> still set. `wf_pos` is the GENERIC snapshot,
    // not tied to a history entry, and it carried `screen: "map"`, so a fresh
    // visit to "/" reopened the map and the address-bar sync effect rewrote
    // the URL to /map. The map is the one screen that hides the global header
    // (0 elements match a[href="/"]) and whose category chips and "Browse
    // list" all keep you on it, so the only way out was a bottom-nav tab and
    // then the logo. For 30 minutes, typing the site's own address could not
    // reach the homepage.
    //
    // A generic restore is for the FEED's scroll position. It must not reopen
    // a standalone screen; entry-keyed restores (a real Back navigation) are
    // untouched and still return exactly where the user was.
    return sanitizeRestoredPosition(p, !!genericRaw, SCREEN_PATH);
  }
  function applyPosition(p) {
    if (!p) return false;
    // Prepare storage before setters can remount a poster.
    try {
      if (p.poster) sessionStorage.setItem("wf_poster_position", JSON.stringify(p.poster));
      else sessionStorage.removeItem("wf_poster_position");
    } catch {}
    posRestore.current = p;
    browseReturn.current = p.browseReturn || null;
    if (p.screen) setScreen(p.screen);
    if (p.cat) setCat(p.cat);
    if (p.browseCat !== undefined) setBrowseCat(p.browseCat);
    if (p.sub) setSub(p.sub);
    if (p.vibe) setVibe(p.vibe);
    if (p.center && Number.isFinite(p.center.lat) && Number.isFinite(p.center.lng)) {
      manualRef.current = true;
      setCenter((prev) => prev?.lat === p.center.lat && prev?.lng === p.center.lng ? prev : p.center);
      setLocName(p.locName || ""); setLocResolved(true);
    }
    if (p.searchMode && Array.isArray(p.searchPlaces)) setPlaces(p.searchPlaces);
    for (const [key, setter] of Object.entries({ query: setQuery, intent: setIntent, sortBy: setSortBy,
      searchRadius: setSearchRadius, quickFilter: setQuickFilter, searchMode: setSearchMode,
      searchLabel: setSearchLabel, visibleCount: setVisibleCount, activeBadge: setActiveBadge,
      moodPick: setMoodPick, eventCat: setEventCat, eventDate: setEventDate })) {
      if (p[key] !== undefined) setter(p[key]);
    }
    window.dispatchEvent(new CustomEvent("wf:restore-browse", { detail: p }));
    setRestoreVersion((v) => v + 1);
    return true;
  }
  useEffect(() => {
    if (posRead.current || initialPlaceId) return;
    posRead.current = true;
    try { applyPosition(readPosition()); } catch {}
  }, []);
  useEffect(() => {
    const r = posRestore.current;
    if (!r || !scrollRef.current) return undefined;
    cancelPositionRestore.current?.();
    const cancel = restoreBrowsePosition(scrollRef.current, r, () => {
      if (posRestore.current === r) posRestore.current = null;
    });
    cancelPositionRestore.current = cancel;
    return () => {
      cancel();
      if (cancelPositionRestore.current === cancel) cancelPositionRestore.current = null;
    };
  }, [screen, cat, browseCat, sub, vibe, restoreVersion]);
  // The writer. On every taxonomy change, on a throttled scroll, and — the one
  // that actually saves the Google Maps round trip — on pagehide, which fires
  // when the browser is leaving THIS document, including for an outbound link.
  // ONE scroller is recorded, because there is only one. v8.23.4 also stored a
  // `win: window.scrollY` alongside it "in case the feed moves back to the
  // window" — but in this shell window.scrollY is permanently 0 (the feed lives
  // in div.wf-scrollarea, see v8.26), so that field saved 0 forever and its
  // restore branch never once ran. A fallback that cannot fire is not
  // resilience, it is a comment that lies. scripts/check-shell-scroll.mjs now
  // fails the build on any new window.scroll* in the shell.
  const posStateRef = useRef(null);
  posStateRef.current = { center, locName, query, intent, sortBy, searchRadius, quickFilter,
    searchLabel, visibleCount, activeBadge, moodPick, eventCat, eventDate, places };
  useEffect(() => (scrollRef.current ? trackHorizontalScrolls(scrollRef.current) : undefined), []);
  useEffect(() => {
    if (initialPlaceId) return undefined;
    const write = (entryOverride, preSnap) => {
      if (writingPosition.current || posRestore.current || !scrollRef.current) return;
      writingPosition.current = true;
      try {
        const { places, ...rest } = posStateRef.current;
        const p = { screen, cat, browseCat, sub, vibe, searchMode, ...rest,
          ...(preSnap || browsePosition(scrollRef.current)),
          horizontal: preSnap?.horizontal || horizontalPositions(scrollRef.current),
          searchPlaces: searchMode ? places : undefined, browseReturn: browseReturn.current,
          poster: JSON.parse(sessionStorage.getItem("wf_poster_position") || "null"), ts: Date.now() };
        sessionStorage.setItem("wf_pos", JSON.stringify(p));
        sessionStorage.setItem("wf_pos_entry_" + (typeof entryOverride === "string" ? entryOverride : positionEntryKey()), JSON.stringify(p));
      } catch {} finally { writingPosition.current = false; }
    };
    positionWriter.current = write;
    const frame = requestAnimationFrame(() => write());
    let timer;
    const onScroll = () => { clearTimeout(timer); timer = setTimeout(() => write(), 150); };
    const capture = (ev) => {
      const t = ev && ev.target;
      if (t && typeof t.closest === "function" && (t.closest(".wf-navtabs,.wf-dests") || !t.closest("a[href],.wf-place-card-open,.wf-holiday-open"))) return;
      if (!scrollRef.current) { write(); return; }
      const snap = browsePosition(scrollRef.current);
      if (!browseCat) browseReturn.current = snap;
      write(undefined, snap);
    };
    document.addEventListener("click", capture, true);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("pagehide", write);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(timer);
      document.removeEventListener("click", capture, true);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("pagehide", write);
    };
  }, [screen, cat, browseCat, sub, vibe, searchMode, restoreVersion]);
  function closeBrowse() {
    posRestore.current = browseReturn.current || { top: 0, horizontal: [] };
    setBrowseCat(null); setMoodPick(null); setSub("all");
    setRestoreVersion((v) => v + 1);
  }

  // Reset the explore list back to 5 whenever a new result set loads or search mode flips.
  // 2026-09-23 (fix round, item 3) — NOT while a "Wayfind 5 more spots"
  // continuation just appended a page: loadMoreInventory's setPlaces(prev =>
  // [...prev, ...add]) changes this SAME `places` array reference, retriggering
  // this effect and collapsing the just-grown list straight back down to 5 —
  // the visible symptom being "tap more spots, see 5 again". invAppendingRef
  // is set (inside loadMoreInventory's own setPlaces updater) only when an
  // append genuinely happened; consumed once, here, so every OTHER places
  // change (a real category/location/search switch) still resets normally.
  useEffect(() => {
    if (invAppendingRef.current) { invAppendingRef.current = false; return; }
    if (!posRestore.current) setVisibleCount(5);
  }, [places, searchMode]);
  function pickSub(id) { categoryChosenRef.current = true; setSub(id); setVibe("all"); try { logEvent("filter_changed", null, { cat, sub: id }); } catch (e) {} }

  // Signal functions — record engagement, drive personalised ranking, trigger sign-up.
  function recordSignal(p, action) {
    const pc = (primaryCategory(p) || "").toLowerCase();
    const badges = experienceBadges(p, null, 6).map((b) => b.key);
    const sig = { id: p.id, cat: pc, badges, rating: p.rating || null, action, ts: Date.now() };
    const next = [sig, ...signals.filter((s) => !(s.id === p.id && s.action === action))].slice(0, 1000);
    setSignals(next);
    saveSignals(next);
    recordTaste(action, p);
  }
  // THE TASTE MODEL (owner, 2026-07-22) — explicit reactions learn locally.
  // Projects an explicit signal into a decayed, PER-USER preference vector.
  // Explicit like/dislike/save/share updates the first-party local vector;
  // signed-in users ALSO persist to wf_taste (RLS binds it to their own uid —
  // never pooled, never another user's). 'open' is local-only (mild + high
  // volume); the strong verbs persist. Never touches the Wayfind Score.
  function recordTaste(action, p) {
    try {
      const cat = (primaryCategory(p) || p.category || "").toLowerCase();
      const place = { category: cat, priceNum: p.priceNum != null ? p.priceNum : null, tags: [].concat(p.tags || [], p.google_types || [], p.types || []) };
      const sig = tasteSignals(action, place);
      if (!sig.length) return;
      const now = Date.now();
      // A passive open remains anonymous-neutral. A deliberate reaction is the
      // visitor asking Wayfind to remember a preference, so it works before
      // sign-in and turns personalization on unless they previously turned it
      // off. The Saved screen exposes manage/turn-off/reset on the same device.
      if (user || action !== "open") {
        try {
          const cur = JSON.parse(localStorage.getItem("wf_taste_local") || "null");
          const nextLocal = applyLocalTaste(cur, sig, now);
          setLocal("wf_taste_local", JSON.stringify(nextLocal));
          const localVec = tasteLocalToVector(nextLocal, now);
          const merged = { ...(tasteVecRef.current || {}) };
          for (const [dim, values] of Object.entries(localVec || {})) merged[dim] = { ...(merged[dim] || {}), ...values };
          tasteVecRef.current = merged;
          setTasteVecState(merged);
          if (action !== "open" && personalize == null) setConsent("on");
        } catch (e) {}
      }
      if (action !== "open" && supabase && user) { try { supabase.rpc("wf_taste_bump", { p_signals: sig }).then(() => {}, () => {}); } catch (e) {} }
    } catch (e) {}
  }
  // Pooled, anonymous engagement log. One fire-and-forget row per action into a
  // shared Supabase "events" table — this is the proprietary signal Google can't
  // give us (what locals actually like, save, and share). Never throws, never
  // blocks the UI, and only writes when a backend is configured.
  // PostHog init moved to app/components/PostHogProvider.js (v5.50),
  // mounted in the root layout so every route gets it, not just this one.
  // v5.39 field Core Web Vitals -> PostHog (July 2026 audit, Phase 7). The
  // hourly /api/cron/cwv job stores LAB metrics (PageSpeed API); this is the
  // missing FIELD half — real visits, tagged by route, device, location
  // permission outcome, and signed-in state (read from window.__WF_CTX so
  // the values are current at metric time, not frozen in this closure).
  useEffect(() => {
    if (typeof window === "undefined" || window._wfVitals) return;
    window._wfVitals = true;
    // Identify the page lifecycle and exact shipped code without changing the
    // existing event population, sampling, consent or measurement history.
    const vitalsPageRoute = safePagePath(window.location.pathname);
    const vitalsPageStartedAt = Number.isFinite(window.performance?.timeOrigin)
      ? new Date(window.performance.timeOrigin).toISOString() : null;
    import("web-vitals/attribution").then(({ onLCP, onCLS, onINP, onTTFB, onFCP }) => {
      // The ATTRIBUTION build. Same metrics, same event name, same base
      // properties as before (the command-center panel keeps reading them) —
      // plus the debug fields that say WHICH element/shift is responsible, so a
      // bad p75 is actionable instead of just a number.
      // ONLY primitives cross this boundary: `attribution` also carries DOM
      // nodes and PerformanceEntry objects (lcpEntry, largestShiftEntry,
      // navigationEntry, entries[]) which must never be handed to
      // posthog.capture — they serialize to junk or blow the payload.
      const num = (v) => Math.round(Number(v) || 0);
      const str = (v, n) => (v == null ? null : String(v).slice(0, n));
      const send = (m) => {
        try {
          const ctx = window.__WF_CTX || {};
          const a = m.attribution || {};
          const props = { metric: m.name, value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value), rating: m.rating, route: window.location.pathname, device: window.innerWidth < 768 ? "mobile" : "desktop", loc_permission: ctx.locPermission || "unknown", signed_in: !!ctx.signedIn, build: BUILD_ID,
            release: process.env.NEXT_PUBLIC_WF_BUILD || null, metric_id: str(m.id, 100),
            page_route: vitalsPageRoute, page_started_at: vitalsPageStartedAt };
          if (m.name === "LCP") {
            // the four sub-parts sum to LCP — they say whether to fix the server,
            // the discovery of the image, its download, or the render that follows.
            props.lcp_target = str(a.target, 300);
            props.lcp_url = str(a.url, 300);
            props.lcp_ttfb = num(a.timeToFirstByte);
            props.lcp_resource_load_delay = num(a.resourceLoadDelay);
            props.lcp_resource_load_duration = num(a.resourceLoadDuration);
            props.lcp_element_render_delay = num(a.elementRenderDelay);
          } else if (m.name === "CLS") {
            props.cls_target = str(a.largestShiftTarget, 300);
            props.cls_largest_shift = num((a.largestShiftValue || 0) * 1000);
            props.cls_shift_time = num(a.largestShiftTime);
            props.cls_load_state = str(a.loadState, 40);
          } else if (m.name === "INP") {
            props.inp_target = str(a.interactionTarget, 300);
            props.inp_type = str(a.interactionType, 40);
            props.inp_input_delay = num(a.inputDelay);
            props.inp_processing = num(a.processingDuration);
            props.inp_presentation = num(a.presentationDelay);
            props.inp_load_state = str(a.loadState, 40);
          }
          // Pre-ready queue: FCP/TTFB (and a fast LCP) resolve before the
          // idle-booted SDK exists; a raw capture here dropped them.
          captureOrQueue(window, "web_vitals", props);
        } catch (e) {}
      };
      [onLCP, onCLS, onINP, onTTFB, onFCP].forEach((f) => { try { f(send); } catch (e) {} });
    }).catch(() => {});
  }, []);
  useEffect(() => { try { window.__WF_CTX = { signedIn: !!user, locPermission: deviceLoc ? "granted" : locApprox ? "ip-fallback" : "pending" }; } catch (e) {} }, [user, deviceLoc, locApprox]);
  // Screen views: this app switches screens via state, not URLs, so PostHog
  // page autocapture misses them. Wait for the lazy first-party writer and
  // emit to every sink once; firing on mount and replaying at readiness would
  // repair Supabase by double-counting the same view in PostHog and Google.
  useEffect(() => {
    if (!supabaseReady) return;
    try { whenFeedbackOn((m) => { const sessionStorage = safeSessionStorage(); if (sessionStorage) m.noteScreenView(sessionStorage, screen); }); } catch (e) {}
    try { logEvent("screen_view", null, { screen }); } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, supabaseReady]);
  function logEvent(action, place, extra) {
    try { if (place && place.type) tasteBump(place); } catch (e) {}
    // Heart rewards (lib/heartRewards.js): before the owner/bot analytics skip, so everyone sees them.
    rewardForEvent(action, place, extra);
    if (skipOwnerOrBotAnalytics(user)) return;
    try { whenFeedbackOn((m) => { m.noteFeedbackEngagement(action, m.engagementFields(place, extra)); }); } catch (e) {}
    const _exp = (() => { try { return experimentProps(); } catch (e) { return {}; } })();
    // Pre-ready queue, not raw window.posthog: a share-link landing logs
    // share_open and detail_open in the first ~2s, before the idle-booted SDK
    // exists — those were silently dropped (Supabase had them, PostHog never).
    try { if (typeof window !== "undefined") captureOrQueue(window, action, Object.assign({ place_id: (place && place.id) || (extra && extra.place_id) || null, place_name: (place && place.name) || null }, extra || {}, _exp)); } catch (e0) {}
    // Mirror to GA4 / Google Ads. One product action => one PostHog event (above)
    // and at most one Google event (here); forwardToGoogle dedupes and decides
    // on its own whether the action is worth an Ads conversion at all.
    try {
      forwardToGoogle(action, Object.assign({
        place_id: (place && place.id) || (extra && extra.place_id) || null,
        place_name: (place && place.name) || null,
      }, extra || {}, attributionParams(), _exp));
    } catch (e1) {}
    // Mirror to the Meta pixel (Lead / ViewContent / AddToWishlist /
    // CompleteRegistration); forwardToMeta maps, dedupes and skips the rest.
    try {
      forwardToMeta(action, Object.assign({
        place_id: (place && place.id) || (extra && extra.place_id) || null,
        place_name: (place && place.name) || null,
      }, extra || {}, _exp));
    } catch (e1b) {}
    // Session-scoped milestones — the PRIMARY metric (activated sessions).
    // Fires at most one first_intent and one session_activated per session.
    // Strictly additive: no existing event name, payload, or history changes.
    try { noteSessionProgress(action, Object.assign({}, extra || {}, attributionParams(), _exp)); } catch (e2) {}
    try {
      if (!supabase) return false;
      const row = {
        action,
        place_id: (place && place.id) || (extra && extra.place_id) || null,
        place_name: (place && place.name) || null,
        device_id: deviceId(),
        user_id: user ? user.id : null,
        meta: extra || null,
      };
      return supabase.from("events").insert(row).then(({ error }) => !error, () => false);
    } catch (e) { return false; }
  }
  // Auto folders (Liked / Disliked / Shared). Saved on the server for signed-in users via saved_places reserved names; likes also use the existing likes table.
  function svFolderUpsert(listName, p) {
    if (supabase && user && p && p.id) supabase.from("saved_places").upsert({ user_id: user.id, place_id: p.id, place: p, list_name: listName }, { onConflict: "user_id,place_id,list_name" }).then(() => {}, () => {});
  }
  function svFolderDelete(listName, id) {
    if (supabase && user && id) supabase.from("saved_places").delete().eq("user_id", user.id).eq("place_id", id).eq("list_name", listName).then(() => {}, () => {});
  }
  function addShared(p) {
    if (!p || !p.id) return;
    try { recordSignal(p, "share"); } catch (e) {}
    const next = { ...sharedItems, [p.id]: { place: p, ts: Date.now() } };
    setSharedItems(next);
    try { setLocal("wf_shared_items", JSON.stringify(next)); } catch {}
    svFolderUpsert("Shared", p);
  }
  // THE OWNER'S LIKE — ONE STORE, EVERY SURFACE (lib/curatorPicks.js).
  // A tap is sequenced per place; the store shows the optimistic pick only
  // when the server already told this session it is the owner, re-reads the
  // verdict FRESH (fresh=1, both route caches skipped) once the write settles,
  // and ignores any answer that belongs to an older tap. Every list below then
  // re-applies the pick through stampOwnerPick (curation effect), and each
  // surface re-ranks from its own active sort. The client cannot mint: the
  // verdict is the server's owner map.
  // GLOBAL LIKE RULE 2c (docs/proposals/global-like-rule.md): a failed
  // signed-in save rolls the thumbs back to exactly how they were and says
  // so — never a silent failure. `prior` = the four maps before the tap.
  function watchLikeWrite(writePromise, prior) {
    if (!writePromise) return;
    Promise.resolve(writePromise).then((res) => {
      if (!res || !res.error) return;
      setLiked(prior.liked); setDisliked(prior.disliked);
      setLikedItems(prior.likedItems); setDislikedItems(prior.dislikedItems);
      try { setLocal("wf_liked", JSON.stringify(prior.liked)); setLocal("wf_disliked", JSON.stringify(prior.disliked)); setLocal("wf_liked_items", JSON.stringify(prior.likedItems)); setLocal("wf_disliked_items", JSON.stringify(prior.dislikedItems)); } catch {}
      showToast("Couldn't save that — check your connection and try again.");
    }, () => {});
  }
  function refreshOwnerPick(placeId, writePromise, on, prior) {
    if (!placeId || !writePromise) return;
    // Optimistic pick in THIS turn; the reconcile path loads on first tap.
    const seq = beginCuratorToggle(placeId, on);
    import("../lib/curatorPicksWrite.js").then((m) => m.trackCuratorWrite(placeId, on, writePromise, curatorHeaders, prior, seq), () => {});
  }
  function toggleLike(e, p, extra) {
    e.stopPropagation();
    const wasLiked = !!liked[p.id];
    const nowLiked = !wasLiked;
    const nextLiked = { ...liked }; const nextDis = { ...disliked };
    const nextLikedItems = { ...likedItems }; const nextDisItems = { ...dislikedItems };
    if (wasLiked) { delete nextLiked[p.id]; delete nextLikedItems[p.id]; }
    else {
      nextLiked[p.id] = true; delete nextDis[p.id];
      nextLikedItems[p.id] = { place: p, ts: Date.now() }; delete nextDisItems[p.id];
      recordSignal(p, "like");
      logEvent("like", p, extra);
    }
    // Toggle-off fires the SAME PostHog event name with on:false (GLOBAL
    // LIKE RULE: every like/unlike/dislike/undislike is measured; no second
    // event name is invented). place=null keeps the taste bump out of it.
    if (wasLiked) { try { logEvent("like", null, { place_id: p.id, on: false }); } catch {} }
    setLiked(nextLiked); setDisliked(nextDis);
    setLikedItems(nextLikedItems); setDislikedItems(nextDisItems);
    try { setLocal("wf_liked", JSON.stringify(nextLiked)); setLocal("wf_disliked", JSON.stringify(nextDis)); setLocal("wf_liked_items", JSON.stringify(nextLikedItems)); setLocal("wf_disliked_items", JSON.stringify(nextDisItems)); } catch {}
    // The store stamps the optimistic pick in the same turn for a session the
    // server marked as the owner, then reconciles after the write settles.
    if (supabase && user) {
      const priorMaps = { liked, disliked, likedItems, dislikedItems };
      if (wasLiked) {
        const w = supabase.from("likes").delete().eq("user_id", user.id).eq("place_id", p.id);
        refreshOwnerPick(p.id, w, false, true);
        watchLikeWrite(w, priorMaps);
      } else {
        const w = supabase.from("likes").upsert({ user_id: user.id, place_id: p.id, place: p }, { onConflict: "user_id,place_id" });
        refreshOwnerPick(p.id, w, true, false);
        watchLikeWrite(w, priorMaps);
        svFolderDelete("Disliked", p.id);
      }
    }
    if (!wasLiked) { showToast("Added to your taste"); offerAccountAfterSave("like"); }
  }
  function toggleDislike(e, p, extra) {
    e.stopPropagation();
    const wasDis = !!disliked[p.id];
    const nextLiked = { ...liked }; const nextDis = { ...disliked };
    const nextLikedItems = { ...likedItems }; const nextDisItems = { ...dislikedItems };
    if (wasDis) { delete nextDis[p.id]; delete nextDisItems[p.id]; svFolderDelete("Disliked", p.id); }
    else {
      nextDis[p.id] = true; delete nextLiked[p.id];
      nextDisItems[p.id] = { place: p, ts: Date.now() }; delete nextLikedItems[p.id];
      recordSignal(p, "dislike"); logEvent("dislike", p, extra);
      svFolderUpsert("Disliked", p);
      if (supabase && user) { const w = supabase.from("likes").delete().eq("user_id", user.id).eq("place_id", p.id); refreshOwnerPick(p.id, w, false, !!liked[p.id]); watchLikeWrite(w, { liked, disliked, likedItems, dislikedItems }); }
    }
    setLiked(nextLiked); setDisliked(nextDis);
    setLikedItems(nextLikedItems); setDislikedItems(nextDisItems);
    try { setLocal("wf_liked", JSON.stringify(nextLiked)); setLocal("wf_disliked", JSON.stringify(nextDis)); setLocal("wf_liked_items", JSON.stringify(nextLikedItems)); setLocal("wf_disliked_items", JSON.stringify(nextDisItems)); } catch {}
    if (wasDis) { try { logEvent("dislike", null, { place_id: p.id, on: false }); } catch {} }
    if (!wasDis) showToast("Got it — fewer places like this");
  }
  function toggleHookLike(hookId) {
    if (!requireAuth("Sign up free — your spots, saved and synced to every device.")) return;
    const next = new Set(hookLikes);
    if (next.has(hookId)) next.delete(hookId);
    else next.add(hookId);
    setHookLikes(next);
    try { setLocal("wf_hook_likes", JSON.stringify([...next])); } catch {}
  }
  function openHook(h) {
    // If no place ID or we have a themed body, open the detail sheet.
    // Otherwise fall through to the existing action handler.
    if (h && (h.placeId || h.themeBody)) { setHookDetail(h); }
    else handleHookAction(h);
  }

  // v5.22 — Insider intel per place: cache-first server content (generated
  // once per place per month). Fetched only when a detail sheet opens; any
  // failure and the card simply doesn't render.
  const [insider, setInsider] = useState({});
  useEffect(() => {
    if (!detail || !detail.id || detail._event || insider[detail.id]) return;
    let cancelled = false;
    const _c = (() => { try { const parts = String(detail.address || "").split(",").map((x) => x.trim()); return parts.length >= 3 ? parts[1] : ""; } catch { return ""; } })();
    fetch("/api/insider?id=" + encodeURIComponent(detail.id) + "&name=" + encodeURIComponent(detail.name || "") + "&city=" + encodeURIComponent(_c) + "&type=" + encodeURIComponent(detail.type || "") + (detail.rating != null ? "&rating=" + detail.rating : "") + "&reviews=" + (detail.reviews || 0) + (detail.price ? "&price=" + encodeURIComponent(detail.price) : ""))
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { if (!cancelled) setInsider((m) => ({ ...m, [detail.id]: d && (d.tip || d.special) ? d : { none: true } })); })
      .catch(() => { if (!cancelled) setInsider((m) => ({ ...m, [detail.id]: { none: true } })); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id]);

  // v5.10: Tripadvisor enrichment — a second independent trust signal on the
  // detail sheet (rating + review count + link out). Server route caches 10
  // days per place, so repeat opens cost no API quota. Fail-soft: no key or
  // no match and the strip simply doesn't render.
  const [taInfo, setTaInfo] = useState({});
  useEffect(() => {
    if (!detail || !detail.id || detail._event || taInfo[detail.id]) return;
    let cancelled = false;
    const _ll = detail.lat != null ? "&lat=" + detail.lat.toFixed(4) + "&lng=" + detail.lng.toFixed(4) : "";
    const _city = (() => { try { const parts = String(detail.address || "").split(",").map((x) => x.trim()); return parts.length >= 3 ? parts[1] : ""; } catch { return ""; } })();
    fetch("/api/ta/place?q=" + encodeURIComponent(detail.name || "") + _ll + (_city ? "&city=" + encodeURIComponent(_city) : ""))
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { if (!cancelled) setTaInfo((m) => ({ ...m, [detail.id]: d && d.rating != null ? d : { none: true } })); })
      .catch(() => { if (!cancelled) setTaInfo((m) => ({ ...m, [detail.id]: { none: true } })); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id]);

  // v5.22 — "Perfect right now": for mood vibes only, once the structured
  // engine has produced the gated, ranked, open-now candidates, ask the
  // server route (cache-first Haiku) to pick 3-5 for THIS moment with one
  // grounded why-line each. Strictly additive and fail-soft: any error or
  // slowness and the normal list stands alone — the page never waits.
  const [momentPicks, setMomentPicks] = useState(null);
  useEffect(() => {
    const exp = EXPERIENCES[activeBadge];
    if (screen !== "experience" || !exp || !exp.mood || !Array.isArray(expPlaces) || expPlaces.length < 3) { setMomentPicks(null); return; }
    let cancelled = false;
    const _nw = nowContext({ weather }); const _h = _nw.hour; const _d = _nw.dayOfWeek;
    const tb = ["sun","mon","tue","wed","thu","fri","sat"][_d] + "-" + (_h < 6 ? "latenight" : _h < 11 ? "morning" : _h < 15 ? "midday" : _h < 18 ? "afternoon" : _h < 22 ? "evening" : "night");
    const wx = weather ? ((weather.img || "na") + "-" + (weather.temp != null ? Math.round(weather.temp / 5) * 5 : "na")) : "na";
    const cands = expPlaces.filter((p) => p && p.openNow !== false).slice(0, 12).map((p) => ({ id: p.id, name: p.name, type: p.type || "", rating: p.rating, reviews: p.reviews, distMi: p.distMi, openNow: p.openNow !== false, price: p.price || "" }));
    if (cands.length < 3) { setMomentPicks(null); return; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    fetch("/api/moment/picks", { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: activeBadge, tb, wx, city: locName ? locName.split(",")[0] : "", candidates: cands }) })
      .then((r) => {
        // Moment fix (Phase 2): a 400 is a CONTRACT error (id drift / malformed
        // request), not "no results" — log it so the bug is visible, and hide
        // the additive card without dressing an error as an empty. A real
        // no-match comes back 200 with a reason envelope.
        if (r.status === 400) { r.json().then((e) => { try { logEvent("moment_picks_contract_error", null, { intent: activeBadge, error: e && e.error }); } catch (er) {} }).catch(() => {}); return { picks: [], _contractError: true }; }
        return r.ok ? r.json() : { picks: [] };
      })
      .then((d) => { if (!cancelled) setMomentPicks(Array.isArray(d.picks) && d.picks.length ? { badge: activeBadge, picks: d.picks } : null); })
      .catch(() => { if (!cancelled) setMomentPicks(null); })
      .finally(() => clearTimeout(timer));
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeBadge, expPlaces]);

  // v4.51: real Viator tour listings on attraction detail pages. Uses the
  // place's own city (from its address) so an Orlando attraction viewed from
  // Parrish still searches "Gatorland Orlando".
  useEffect(() => {
    if (!detail || !detail.id || detail._event) return;
    const kinds = ["museum", "wildlife", "entertainment", "scenic", "beach", "nature", "landmark", "waterfront"];
    if (!kinds.includes(placeKind(detail))) return;
    if (viaTours[detail.id]) return;
    const placeCity = (() => { try { const parts = String(detail.address || "").split(",").map((x) => x.trim()); return parts.length >= 3 ? parts[1] : ""; } catch { return ""; } })() || (locName ? locName.split(",")[0] : "");
    const q = detail.name + (placeCity ? " " + placeCity : "");
    let cancelled = false;
    setViaTours((m) => ({ ...m, [detail.id]: { loading: true, items: [] } }));
    fetch("/api/viator/tours?q=" + encodeURIComponent(q) + "&name=" + encodeURIComponent(detail.name) + "&kind=" + encodeURIComponent(placeKind(detail) || "") + "&placeId=" + encodeURIComponent(detail.id) + "&count=3&region=" + encodeURIComponent((() => { try { const _m = resolveMetro(locName); return [placeCity, _m && CULTURE_TITLES[_m] ? CULTURE_TITLES[_m] : ""].filter(Boolean).join(","); } catch { return placeCity || ""; } })()))
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setViaTours((m) => ({ ...m, [detail.id]: { loading: false, items: (d && d.items) || [] } })); })
      .catch(() => { if (!cancelled) setViaTours((m) => ({ ...m, [detail.id]: { loading: false, items: [] } })); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id]);

  // Load community votes for a place when its detail opens (drive widget)
  useEffect(() => {
    if (!detail || !detail.id) return;
    if (detail.distMi == null || detail.distMi < 20) { if (detailContext !== "drive") return; }
    fetch(`/api/vote?placeId=${encodeURIComponent(detail.id)}`)
      .then((r) => r.json())
      .then((data) => setCommunityVotes((prev) => ({ ...prev, [detail.id]: data })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);

  async function handleVote(place, vote) {
    if (!place || !place.id || myVotes[place.id]) return;
    const next = { ...myVotes, [place.id]: vote };
    setMyVotes(next);
    try { setLocal("wf_drive_votes", JSON.stringify(next)); } catch {}
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ placeId: place.id, vote, placeName: place.name, distMi: place.distMi }),
      });
      const data = await res.json();
      if (data && !data.error) setCommunityVotes((prev) => ({ ...prev, [place.id]: data }));
    } catch {}
  }

  async function submitSignup() {
    const email = signupEmail.trim();
    if (!email || signupDone) return;
    try { await fetch("/api/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, likes: Object.keys(liked).length, signals: signals.length }) }); } catch {}
    setSignupDone(true);
    try { setLocal("wf_signed_up", "1"); } catch {}
  }

  // Open a place: pull deep data (cached), then run the AI grounded in it.
  async function openDetail(p, context) {
    const detailRequest = ++detailOpenRequestRef.current;
    try { sessionStorage.setItem("wf_value_seen", "1"); } catch (e) {} // v5.37: opening a place = value delivered
    // v4.86: a Foursquare-sourced place upgrades to its Google twin on open
    // when one exists (reviews, hours, photos come along); otherwise it
    // renders honestly from the Foursquare data it arrived with.
    if (p && !p._ownedSearchOnly && typeof p.id === "string" && /^(fsq|osm|ridb):/.test(p.id)) {
      try {
        const up = await findPlace(p.name, { lat: p.lat, lng: p.lng });
        if (up && up.id && up.lat != null) {
          const dLat = up.lat - p.lat, dLng = up.lng - p.lng;
          if (Math.sqrt(dLat * dLat + dLng * dLng) * 69 <= 0.25) p = { ...up, distMi: p.distMi != null ? p.distMi : up.distMi, sources: p.sources };
        }
      } catch (e) {}
    }
    if (detailRequest !== detailOpenRequestRef.current) return;
    try { if (detailOpenGateRef.current.shouldEmit(p && p.id)) { const _aud = {}; experienceBadges(p, null, 99, _aud); logEvent("detail_open", p, { identity: _aud.identity || null, blocked: (_aud.blocked || []).length, ctx: typeof context === "string" ? context : null, ...(p?._searchId ? { search_id: p._searchId } : {}), ...(p && p._recId ? { rec_id: p._recId } : {}) }); } } catch (e) {}
    // v6.08 (PR-C): remember where we were in the list so back returns here, not to the top.
    try { if (scrollRef.current) { const _k = screen + "|" + cat + "|" + sub + "|" + vibe; scrollRestore.current = { key: _k, ...browsePosition(scrollRef.current) }; } } catch (e) {}
    setDetail(p);
    setDetail(attachOfficialScoreReceipt({ ...p }, locName));
    // /p/{id} and any card that skipped withMemberSignal still show the raw
    // score until this overlay lands. Same function as the list path.
    fetchMemberSignals(supabase, [p]).then((sig) => {
      if (!sig) return;
      const next = withMemberSignal([p], sig)[0];
      if (!next || next.id !== p.id) return;
      setDetail((cur) => (cur && cur.id === p.id ? attachOfficialScoreReceipt(withSignalFields(cur, next), locName) : cur));
      const patch = (cur) => (cur || []).map((pl) => (pl && pl.id === p.id ? withSignalFields(pl, next) : pl));
      setPlaces(patch);
      setExpPlaces(patch);
    }).catch(() => {});
    setDetailContext(context || null);
    recordSignal(p, "open"); // implicit engagement signal
    try { if (OFFERS[p.id]) logEvent("offer_impression", p, { offer_id: OFFERS[p.id].id }); } catch (e) {}
    try { recentRef.current = [p.id, ...recentRef.current.filter((x) => x !== p.id)].slice(0, 20); } catch {}
    setReviewsOpen(false);
    setHoursOpen(false);
    setVenueEvents(null);
    setVenueEventsOpen(false);
    setVenueEventsLoading(false);
    setWhyOpen(false);
    setShowMore(false);
    setThemesOpen(false);
    setVideos(videoCache.current[p.id] || null);
    setInsightFull(insightFullCache.current[p.id] || getCachedInsight(p.id + "::full") || null);
    setInsightFullLoading(false);
    setDetailExtra(detailCache.current[p.id] || null);
    setInsightLoading(true);
    let extra = detailCache.current[p.id];
    if (extra === undefined) {
      setDetailExtra(null);
      // Free search must remain free through opening its result. Reuse known
      // detail data, but a cache miss never starts paid enrichment here.
      extra = p._ownedSearchOnly
        ? { ok: false, editorial: null, reviews: [], hours: null, phone: null, website: null, _resolved: true, reason: "not_in_library" }
        : await fetchPlaceDetail(p.id);
      // v6.31: never cache a bare null — that leaves the sheet stuck on
      // "Loading hours…" forever (null reads as "still fetching"). A resolved
      // sentinel settles the sheet into "Hours not listed" (or the search-time
      // weekday text) instead of spinning. fetchPlaceDetail now always returns a
      // resolved shape, so this line is defensive only.
      if (!extra) extra = { ok: false, editorial: null, reviews: [], hours: null, phone: null, website: null, _resolved: true };
      // v6.74: cache the ANSWER, never the FAILURE. Storing the failure sentinel
      // froze one transient error for the whole session — every reopen read the
      // cache, so a place kept saying "Hours unavailable" long after the cause
      // had passed. An unsuccessful fetch stays uncached so the next open really
      // retries.
      if (extra.ok) detailCache.current[p.id] = extra;
    }
    if (detailRequest !== detailOpenRequestRef.current) return;
    setDetailExtra(extra);
    if (extra && extra.ok) {
      const { mergeHealedPlacePhotos } = await import("../lib/detailHero");
      if (detailRequest !== detailOpenRequestRef.current) return;
      setDetail((cur) => {
        if (!cur || cur.id !== p.id) return cur;
        return mergeHealedPlacePhotos(cur, extra);
      });
    }
    if (extra) { const rt = Array.isArray(extra.reviews) ? extra.reviews.slice(0, 4).map((r) => (r.text || "").slice(0, 300)).filter(Boolean) : []; HINTS[p.id] = ((extra.editorial || "") + " " + rt.join(" ")).toLowerCase(); }
    loadInsight(p, extra);
  }
  // Pull real upcoming ticketed events at or near a place from Ticketmaster.
  // This is the honest way to answer "when is the live music here": actual show
  // dates and times, never an invented weekly schedule. Empty is a valid answer.
  async function loadVenueEvents(p) {
    if (!p || p.lat == null || p.lng == null) { setVenueEvents([]); return; }
    setVenueEventsLoading(true);
    setVenueEvents(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lat: p.lat, lng: p.lng, radius: 2 }),
      });
      const data = await res.json();
      let list = (data && Array.isArray(data.events) ? data.events : []).filter((e) => e && e.dest);
      const nm = (p.name || "").toLowerCase();
      const matches = list.filter((e) => {
        const v = (e.venue || "").toLowerCase();
        return v && (v.includes(nm) || nm.includes(v));
      });
      // Phase 2 (EVENTS_PIPELINE_DIAGNOSIS.md): the card says "at this
      // venue" -- the old fallback padded it with ALL nearby events when
      // the venue-name match came up empty, which is a wrong claim. No
      // match now means the honest empty state.
      setVenueEvents(matches.slice(0, 8));
    } catch {
      setVenueEvents([]);
    } finally {
      setVenueEventsLoading(false);
    }
  }
  async function loadVideos(p) {
    if (videoCache.current[p.id]) { setVideos(videoCache.current[p.id]); setVideosLoading(false); return; }
    setVideos(null);
    setVideosLoading(true);
    try {
      const res = await fetch("/api/youtube", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: p.name, city: locName, category: cat }),
      });
      const data = await res.json();
      const vids = data && Array.isArray(data.videos) ? data.videos : [];
      videoCache.current[p.id] = vids;
      setVideos(vids);
    } catch {
      setVideos([]);
    } finally {
      setVideosLoading(false);
    }
  }
  async function loadEvents() {
    if (!center) return;
    setEventsLoading(true);
    setEventsError(false);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lat: center.lat, lng: center.lng, city: locName, radius: Math.max(Math.round((searchRadius || DEFAULT_RADIUS_M) / 1609.34), 60) }), // v4.87: events get a generous 60-mi floor — people drive for events; a manual wider radius still wins
      });
      const data = await res.json();
      setEventsUnavailable(!!data.unavailable);
      setEventsError(!!data.error);
      try { if (process.env.NODE_ENV !== "production" && data && data.counts) console.log("[wayfind events]", data.counts, "total", (data.events || []).length); } catch (e) {}
      // Phase 1/2 contract (EVENTS_PIPELINE_DIAGNOSIS.md): only events with a
      // resolved destination enter client state, so every count downstream is
      // computed on exactly the list the cards render from.
      const evs = (data && Array.isArray(data.events) ? data.events : []).filter((e) => e && e.dest);
      setEvents(evs);
      if (!data.unavailable && !data.error && evs.length === 0) logEvent("events_none", null, { loc: locName || "", lat: center.lat, lng: center.lng });
    } catch {
      setEventsError(true);
      setEvents([]);
    } finally {
      setEventsLoading(false);
    }
  }
  // v6.55 single-flight: ONE offers scan feeds every caller for 10 minutes.
  // loadBlurbs has six call sites (feed, suggested ×2, experiences, hooks ×2)
  // and each used to run its own full offers table scan — same table, same
  // rows, per load. A failed scan clears the slot so the next call retries.
  const offersOnce = useRef({ at: 0, p: null });
  function fetchOffersOnce() {
    const now = Date.now();
    if (offersOnce.current.p && now - offersOnce.current.at < 10 * 60 * 1000) return offersOnce.current.p;
    const p = (async () => {
      const { data: _rawOffers } = await supabase.from("offers").select("*");
      // v6.17: offers.sql columns (coupon_code/affiliate_url/offer_title/...) are
      // normalized ONCE to the app shape - dashboard rows could never render
      // before this. v5.09 rule unchanged: undeliverable deals never reach a card.
      return (_rawOffers || []).map(normalizeOfferRow).filter(Boolean).filter(offerRedeemable);
    })();
    offersOnce.current = { at: now, p };
    p.catch(() => { if (offersOnce.current.p === p) offersOnce.current = { at: 0, p: null }; });
    return p;
  }
  async function loadOffers(list) {
    try {
      if (!supabase || !Array.isArray(list) || !list.length) return;
      const data = await fetchOffersOnce();
      if (!data || !data.length) return;
      const norm = (x) => (x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const map = {};
      list.forEach((p) => {
        if (!p) return;
        const off = data.find((o) => (o.google_place_id && o.google_place_id === p.id) || (o.normalized_business_name && o.normalized_business_name === norm(p.name)));
        if (off) { map[p.id] = off; OFFERS[p.id] = off; }
      });
      if (Object.keys(map).length) setOffers((prev) => ({ ...prev, ...map }));
    } catch (e) {}
  }
  const knownForAsked = useRef(new Map());
  async function fetchKnownFor(places) {
    const batch = places.filter((p) => p?.id && knownForAsked.current.get(p.id) !== savedPlaceCopyId(p)).slice(0, 40);
    if (!batch.length) return;
    batch.forEach((p) => knownForAsked.current.set(p.id, savedPlaceCopyId(p)));
    const saved = await loadSavedPlaceCopies(batch);
    const lines = {}, summaries = {};
    for (const p of batch) {
      const id = p.id;
      const copy = saved[id];
      if (copy === undefined && knownForAsked.current.get(id) === savedPlaceCopyId(p)) knownForAsked.current.delete(id);
      if (copy?.line) lines[id] = copy.line;
      else if (copy?.summary) summaries[id] = copy.summary;
    }
    if (!Object.keys(lines).length && !Object.keys(summaries).length) return;
    const cleaned = stripMdMap(summaries);
    setBlurbs((prev) => {
      const next = { ...prev, ...lines };
      for (const id of Object.keys(cleaned)) if (!next[id]) next[id] = cleaned[id];
      return next;
    });
    try { setCachedLines({ ...summaries, ...lines }); } catch (e) {}
  }
  async function loadBlurbs(list) {
    loadOffers(list);
    if (!Array.isArray(list) || !list.length) { setBlurbs({}); return; }
    // 1. Seed instantly from the 30-day on-device line cache. These cost nothing:
    //    no Google call, no AI call. Repeat searches of the same area are free.
    const seeded = {};
    list.forEach((p) => { const c = getCachedLine(p.id); if (c) seeded[p.id] = c; });
    // 2026-10-06 (richer cards): an inventory row already CARRIES its researched
    // description (mapInventoryRow -> _invEditorial), so seed it synchronously, no
    // round trip. It beats a cached GENERATED summary (object) but never a cached
    // researched string; the verified/card hooks below overwrite it (same map, merged
    // after). The 24-char floor is the route's own "a fragment is not a line".
    list.forEach((p) => { const e = p && p._invEditorial; if (e && e.length >= 24 && (!seeded[p.id] || typeof seeded[p.id] === "object")) seeded[p.id] = e; });
    // MERGE, never replace — six sections share this map, and a late caller
    // used to wipe every other section's lines mid-screen.
    setBlurbs((prev) => ({ ...prev, ...seeded }));
    // The shared reader batches researched copy and cached summaries by place.
    return fetchKnownFor(list);
  }
  async function loadInsight(p, extra) {
    const detailRequest = detailOpenRequestRef.current;
    if (insightCache.current[p.id]) { setInsight(insightCache.current[p.id]); setInsightLoading(false); return; }
    const cached = getCachedInsight(p.id);
    if (cached) { insightCache.current[p.id] = cached; setInsight(cached); setInsightLoading(false); return; }
    if (p._ownedSearchOnly) { setInsight({ unavailable: true, reason: "not_in_library" }); setInsightLoading(false); return; }
    setInsight(null);
    setInsightLoading(true);
    try {
      const res = await fetch("/api/insight", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: p.name, type: p.type, city: locName,
          rating: p.rating, reviewCount: p.reviews, price: p.price, openNow: p.openNow,
          category: cat, sub, mode: "compact", kind: (p._event ? "event" : (["Food", "Nightlife"].includes(primaryCategory(p) || "") ? "dining" : "attraction")),
          editorial: extra ? extra.editorial : null,
          reviews: extra && extra.reviews ? extra.reviews.map((r) => r.text).slice(0, 5) : [],
          attributes: p.labels || [],
        }),
      });
      const data = await res.json();
      // v6.74: an insight computed from a FAILED detail fetch is not a fact
      // about the place — it is the shape of our own outage. /api/insight takes
      // its no-reviews branch on an empty `reviews`, and that verdict was being
      // persisted for THIRTY DAYS, so one broken fetch flattened "Why Wayfind
      // picked this" to a single descriptive sentence long after the fetch was
      // fixed. Render it (better than an empty block), but never memoise it and
      // never persist it — the next open re-asks with real reviews.
      const detailFailed = !!(extra && extra.ok === false);
      if (!detailFailed) insightCache.current[p.id] = data;
      if (data && !data.error && !data.unavailable && !detailFailed) setCachedInsight(p.id, data);
      if (detailRequest === detailOpenRequestRef.current) setInsight(data);
    } catch {
      if (detailRequest === detailOpenRequestRef.current) setInsight({ error: true });
    } finally {
      if (detailRequest === detailOpenRequestRef.current) setInsightLoading(false);
    }
  }
  // The heavier insight (themes, more tips, must-try). Only ever runs when the
  // user expands a place, so most opens never pay for it. Cached 30 days.
  async function loadFullInsight(p, extra) {
    if (!p) return;
    const detailRequest = detailOpenRequestRef.current;
    if (insightFullCache.current[p.id]) { setInsightFull(insightFullCache.current[p.id]); return; }
    const cached = getCachedInsight(p.id + "::full");
    if (cached) { insightFullCache.current[p.id] = cached; setInsightFull(cached); return; }
    if (p._ownedSearchOnly) { setInsightFull({ unavailable: true, reason: "not_in_library" }); setInsightFullLoading(false); return; }
    setInsightFullLoading(true);
    try {
      const res = await fetch("/api/insight", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: p.name, type: p.type, city: locName,
          rating: p.rating, reviewCount: p.reviews, price: p.price, openNow: p.openNow,
          category: cat, sub, mode: "full", kind: (p._event ? "event" : (["Food", "Nightlife"].includes(primaryCategory(p) || "") ? "dining" : "attraction")),
          editorial: extra ? extra.editorial : null,
          reviews: extra && extra.reviews ? extra.reviews.map((r) => r.text).slice(0, 5) : [],
          attributes: p.labels || [],
        }),
      });
      const data = await res.json();
      // Same rule as loadInsight: do not turn our own failed fetch into a
      // 30-day cached verdict about the place.
      const detailFailedFull = !!(extra && extra.ok === false);
      if (!detailFailedFull) insightFullCache.current[p.id] = data;
      if (data && !data.error && !data.unavailable && !detailFailedFull) setCachedInsight(p.id + "::full", data);
      if (detailRequest === detailOpenRequestRef.current) setInsightFull(data);
    } catch {
      if (detailRequest === detailOpenRequestRef.current) setInsightFull({ error: true });
    } finally {
      if (detailRequest === detailOpenRequestRef.current) setInsightFullLoading(false);
    }
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem("wayfind_lists");
      if (raw) { const saved = JSON.parse(raw); const _m = { favorites: { id: "favorites", name: "Favorites", emoji: "❤️", places: [] }, ...saved }; if (_m.custom && !((_m.custom.places || []).length)) delete _m.custom; setLists(_m); }
    } catch {}
  }, []);

  // Handle shared deep links: a single place or a shared list.
  useEffect(() => {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch { return; }
    // v8.14 / v8.28: /p/{id} Back must restore the previous Wayfind surface
    // (rail / homepage / guide / intent), not trap the reader on the place
    // route after the sheet closes. placeRouteBackPlan is the callable
    // contract — same-origin referrer leaves the route; a leftover
    // ?action=like share with nowhere to go closes onto "/".
    const backPlan = placeRouteBackPlan({
      pathname: window.location.pathname,
      search: window.location.search,
      referrer: typeof document !== "undefined" ? document.referrer : "",
      origin: window.location.origin,
    });
    placeRouteReturnRef.current = backPlan.leavePlaceRoute;
    placeActionHomeRef.current = backPlan.replaceHomeOnClose;
    const listStr = params.get("list");
    const pathId = (window.location.pathname.match(/^\/p\/([^/]+)/) || [])[1];
    const placeId = params.get("place") || initialPlaceId || (pathId ? decodeURIComponent(pathId) : null);
    const requestedAction = params.get("action") || initialPlaceAction;
    const placeAction = ["save", "like", "dislike"].includes(requestedAction) ? requestedAction : null;
    // automated (webdriver / crawler UA) -> no prompt, no write, no save event;
    // anyone else -> a one-tap confirmation. Never auto-applied (owner rule:
    // a GET, link preview or crawler visit must never change saved state).
    const linkPlan = planDeepLinkAction({ action: placeAction, userAgent: navigator.userAgent, webdriver: navigator.webdriver });
    // Strip ?place= and ?action=like|dislike|save. Like is a signal, not a
    // page — leaving action=like in the address bar re-opens the sheet as
    // the only UI on refresh. Never collapse /p/{id} to "/" here; Back does
    // that via placeRouteBackPlan when it should.
    if (((params.get("place") && params.get("go") !== "map" && window.location.pathname !== "/map")) || backPlan.stripAction || placeAction) {
      try {
        const _sp = new URLSearchParams(window.location.search);
        _sp.delete("place");
        _sp.delete("action");
        const _qs = _sp.toString();
        window.history.replaceState({}, "", window.location.pathname + (_qs ? "?" + _qs : ""));
      } catch (e) {}
    }
    if (listStr) {
      import("../lib/itineraryShare.js").then((m) => {
        if (listStr.indexOf("wftrip1.") === 0) {
          const trip = m.decodeItineraryShare(listStr);
          if (trip && trip.items && trip.items.length) {
            setSharedItinerary(trip);
            setSharedList(null);
            setScreen("shared");
            logEvent("share_open", null, { kind: "itinerary", n: trip.items.length });
            markShareOpen();
          }
          return;
        }
        const pl = m.decodeList(listStr);
        if (pl && pl.length) { setSharedList(pl); setSharedItinerary(null); setScreen("shared"); logEvent("share_open", null, { kind: "list", n: pl.length }); markShareOpen(); }
      }).catch(() => {});
    } else if (placeId) {
      // The effect re-runs on supabaseReady: share_open is one landing, claimed once like the action.
      if (placeActionGateRef.current.claim(placeId, "share_open")) {
        logEvent("share_open", null, { kind: "place", place_id: placeId, ...(placeAction ? deepLinkEventProps(linkPlan.trafficClass, placeAction) : null) });
        markShareOpen();
      }
      (async () => {
        const p = await fetchPlaceById(placeId);
        if (p) {
          let opened = p;
          try {
            const sig = await fetchMemberSignals(supabase, [p]);
            if (sig) opened = withMemberSignal([p], sig)[0] || p;
          } catch (e) {}
          if (placeAction && placeActionGateRef.current.claim(opened.id, placeAction)) {
            // ONE proposal per landing (the gate spans the supabaseReady re-run).
            // Nothing is written here: applyLinkAction runs only from
            // confirmLinkAction, on a trusted tap of the prompt.
            if (linkPlan.prompt) setLinkActionPrompt({ place: opened, action: placeAction });
          }
          openDetail(opened);
          // The address bar keeps the place's name (lib/placeLinkName.js), so a
          // link shared from the browser or copied previews with the name.
          try {
            const named = placePathWithName(window.location.pathname, window.location.search, opened);
            if (named) window.history.replaceState(window.history.state, "", named + (window.location.hash || ""));
          } catch (e) {}
        } else {
          // No sheet will ever open over the feed: release it (INP deferral).
          if (shouldReleaseFeed({ placeOpenSettled: true })) setFeedReleased(true);
        }
      })().catch((e) => {
        setFeedReleased(true);
        throw e; // same unhandled-rejection visibility as before this wrapper
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabaseReady]);

  // INP: release the deferred feed once the visitor leaves the place sheet or
  // changes screen. Runs only while deferred; never re-defers.
  useEffect(() => {
    if (feedReleased) return;
    if (detail) feedDetailWasOpenRef.current = true;
    if (shouldReleaseFeed({ detailOpen: !!detail, detailWasOpen: feedDetailWasOpenRef.current, screen })) setFeedReleased(true);
    if (detail) return;
    // Fail-safe: a sheet that never opens must not leave an empty page.
    const feedFailSafe = setTimeout(() => setFeedReleased(true), FEED_DEFERRAL_MAX_WAIT_MS);
    return () => clearTimeout(feedFailSafe);
  }, [detail, screen, feedReleased]);

  // Part 4 measurement: count one "session" per tab (share_rate denominator) and
  // fire "share_return" if a shared-card visitor is back within 7 days. Wait for
  // the lazy Supabase client: running this only on mount used to mark wf_sess
  // before logEvent had a client, suppressing every retry and reporting zero
  // sessions beside real active devices. A rejected insert gets two bounded
  // retries; markSessionStart writes the duplicate guard only after success.
  useEffect(() => {
    if (!supabaseReady) return;
    const stopSessionRecording = startSessionRecording(true, logEvent);
    try { checkShareReturn(logEvent); } catch (e) {}
    return stopSessionRecording;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabaseReady]);
  // A card with no wired handler saves/likes through lib/cardActions, which
  // writes the same keys this shell persists wholesale. It announces each write
  // as a DELTA; fold it into state with functional updaters so it composes with
  // anything already queued, instead of the next persist erasing it. (A storage
  // re-read here would drop a queued-but-uncommitted home save the same way.)
  // Locked by scripts/test-card-store-coherence.mjs.
  useEffect(() => {
    const onStoreChange = (ev) => {
      const d = ev && ev.detail;
      if (!d || !d.id) return;
      if (d.kind === "save") setLists((prev) => applyFavoritesChange(prev, d));
      else if (d.kind === "like" || d.kind === "dislike") {
        setLiked((prev) => applyReactionChange("liked", prev, d));
        setDisliked((prev) => applyReactionChange("disliked", prev, d));
        setLikedItems((prev) => applyReactionChange("likedItems", prev, d));
        setDislikedItems((prev) => applyReactionChange("dislikedItems", prev, d));
      }
    };
    try { window.addEventListener(STORE_CHANGE_EVENT, onStoreChange); } catch (e) {}
    return () => { try { window.removeEventListener(STORE_CHANGE_EVENT, onStoreChange); } catch (e) {} };
  }, []);
  const listsHydrated = useRef(false);
  useEffect(() => {
    // Skip the first run so default empty lists never overwrite real saved data
    // before the load effect above has hydrated from localStorage.
    if (!listsHydrated.current) { listsHydrated.current = true; return; }
    try { setLocal("wayfind_lists", JSON.stringify(lists)); } catch {}
  }, [lists]);

  // Trip planner store: load once on mount, then persist on every change.
  // Cloud sync is a second writer behind itinerary_v2 + itinerary_sync. With
  // the flags off this stays the browser store it has always been.
  useEffect(() => {
    let owned = false;
    try {
      owned = !!localStorage.getItem("wayfind_trips_owner");
      if (!owned) {
        const raw = localStorage.getItem("wayfind_trips");
        if (raw) setTrips(JSON.parse(raw) || {});
      }
    } catch {}
    if (owned) return undefined;
    let cancel = false;
    import("../lib/trips.js").then((m) => {
      if (cancel) return;
      try {
        const store = safeLocalStorage();
        if (!store || store.getItem("wayfind_trips_owner")) return;
        const merged = m.readMergedTripStores(store);
        if (merged && Object.keys(merged).length) setTrips(merged);
      } catch {}
    }).catch(() => {});
    return () => { cancel = true; };
  }, []);
  const tripsHydrated = useRef(false);
  useEffect(() => {
    if (!tripsHydrated.current) { tripsHydrated.current = true; return; }
    try { setLocal("wayfind_trips", JSON.stringify(trips)); } catch {}
  }, [trips]);
  useEffect(() => {
    const onPlannerCommit = (e) => {
      const d = (e && e.detail) || {};
      if (d.nextTrips && typeof d.nextTrips === "object") setTrips(d.nextTrips);
      if (d.tripKey !== undefined) setActiveTrip(d.tripKey);
      if (d.openItinerary) setScreen("itinerary");
      if (d.toast) showToast(d.toast);
    };
    window.addEventListener("wf:planner-commit", onPlannerCommit);
    return () => window.removeEventListener("wf:planner-commit", onPlannerCommit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      window.__wfPlannerContext = {
        screen,
        activePlace: detail || null,
        activeTrip: activeTrip && trips && trips[activeTrip] ? trips[activeTrip] : null,
      };
      window.dispatchEvent(new Event("wf:planner-context"));
    } catch {}
  }, [screen, detail, activeTrip, trips]);
  useEffect(() => {
    const sess = safeSessionStorage();
    if (!sess) return;
    try {
      const city = locName && !/^this map area$/i.test(locName) ? String(locName).split(",")[0].trim().slice(0, 40) : "";
      const date = typeof eventDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate : "";
      const q = String(query || "").trim().slice(0, 80);
      sess.setItem("wf_planner_browse_v1", JSON.stringify({
        city,
        date,
        query: q,
        screen: screen || "",
        path: window.location.pathname,
        at: Date.now(),
      }));
    } catch {}
  }, [locName, eventDate, query, screen]);
  useEffect(() => {
    let stop = false;
    const read = () => { if (!stop) { try { const next = readItineraryFlags(window.posthog); setItineraryFlags((prev) => nextItineraryFlags(prev, next)); } catch (e) {} } };
    read();
    let unsub = null;
    try { if (window.posthog && typeof window.posthog.onFeatureFlags === "function") unsub = window.posthog.onFeatureFlags(read); } catch (e) {}
    const timer = setInterval(read, 1000);
    const done = setTimeout(() => clearInterval(timer), 20000);
    return () => { stop = true; clearInterval(timer); clearTimeout(done); if (typeof unsub === "function") { try { unsub(); } catch (e) {} } };
  }, []);
  const itinerarySyncReady = useRef(false);
  const itinerarySyncKeys = useRef([]);
  const itinerarySkipPush = useRef(false);
  useEffect(() => {
    itinerarySyncReady.current = false;
    itinerarySyncKeys.current = [];
    if (user && user.id) {
      try {
        const owner = localStorage.getItem("wayfind_trips_owner");
        if (!owner || owner === String(user.id)) {
          const raw = localStorage.getItem("wayfind_trips");
          if (raw) setTrips(JSON.parse(raw) || {});
          const userId = String(user.id);
          import("../lib/trips.js").then((m) => {
            try {
              const store = safeLocalStorage();
              if (!store) return;
              const ownerNow = store.getItem("wayfind_trips_owner");
              if (ownerNow && ownerNow !== userId) return;
              const merged = m.readMergedTripStores(store);
              if (merged && Object.keys(merged).length) setTrips(merged);
            } catch {}
          }).catch(() => {});
        }
      } catch {}
    }
  }, [user && user.id]);
  useEffect(() => {
    if (!itineraryFlags.sync || !user || !supabase) return undefined;
    let cancelled = false;
    import("../lib/itinerarySync.js").then((m) => m.syncOwnerTrips({
      supabase, userId: user.id, storage: safeLocalStorage(), isCancelled: () => cancelled,
      setTrips, syncReadyRef: itinerarySyncReady, syncKeysRef: itinerarySyncKeys, skipPushRef: itinerarySkipPush, logEvent,
    })).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user && user.id, itineraryFlags.sync, !!supabase]);
  useEffect(() => {
    if (!itineraryFlags.sync || !user || !supabase || !itinerarySyncReady.current) return undefined;
    if (itinerarySkipPush.current) { itinerarySkipPush.current = false; return undefined; }
    const snapshot = trips;
    const prev = itinerarySyncKeys.current;
    const handle = setTimeout(() => {
      import("../lib/itinerarySync.js").then((syncMod) => syncMod.pushTrips(supabase, user.id, snapshot, prev)).then((ok) => {
        if (ok) itinerarySyncKeys.current = Object.keys(snapshot || {});
      }).catch(() => {});
    }, 700);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips, itineraryFlags.sync, user && user.id, !!supabase]);

  useEffect(() => {
    let gotGPS = false;
    let cancelled = false;
    let fallbackSource = null;
    let ipLookup = null;
    const canFallback = () => !cancelled && !gotGPS && !manualRef.current
      && !requestedCurrentLocationRef.current && isSeedCenter(centerRef.current);
    const restoreSavedRecent = (recentLocation) => {
      // A recent search is a named fallback, never a new manual search or GPS fix.
      setSavedRecentLocation(recentLocation);
      setLocName(recentLocation.loc);
      setLocApprox(false);
    };
    const ipFallback = async () => {
      if (fallbackSource || !canFallback()) return;
      const recentLocation = recentLocsRef.current[0];
      let adopted;
      if (recentLocation) {
        adopted = centerAfterGeoDecision({ current: centerRef.current, recentLocation });
      } else {
        try {
          // A deferred fallback can reuse an IP response that arrived while
          // the reader's explicit Current location request was pending.
          ipLookup ||= fetch("/api/geo", { cache: "no-store" }).then((response) => response.json());
          const d = await ipLookup;
          if (fallbackSource || !canFallback()) return;
          // A refused IP lookup can seed search without supplying a visitor city.
          adopted = centerAfterGeoDecision({
            ok: !!(d && d.ok),
            lat: d && d.lat,
            lng: d && d.lng,
            name: d && d.name,
            current: centerRef.current,
          });
        } catch { return; }
      }
      if (!adopted) return;
      fallbackSource = recentLocation ? "recent" : "ip";
      if (recentLocation) {
        restoreSavedRecent(recentLocation);
      } else {
        if (adopted.device) setDeviceLoc((prev) => prev || adopted.center);
        setLocApprox(true);
      }
      setLocResolved(true);
      setCenter((prev) => nextCenter(prev, adopted.center));
    };
    startupLocationFallbackRef.current = ipFallback;
    // Give GPS a head start; if it hasn't answered in 2.5s, use IP so the page
    // isn't stuck empty. GPS, if it later resolves, still wins via the handler.
    const ipTimer = setTimeout(ipFallback, 2500);
    let cancelLocation;
    if (navigator.geolocation) {
      // Ask once, then remember (owner 2026-12-07: "it keeps asking me this
      // question all the time, I already answered yes"). iPhone Safari forgets a
      // site's Allow on every page load, so the landing request goes through
      // requestLocationOnce: a recent answer is reused and Safari's box stays
      // closed. A reused fix keeps the time it was really taken, so a tap on
      // Current location still reads the phone fresh.
      cancelLocation = startLandingLocation(navigator, initialPlaceId, () => requestLocationOnce(navigator,
        async (pos) => {
          if (cancelled || requestedCurrentLocationRef.current) return;
          gotGPS = true;
          clearTimeout(ipTimer);
          try { setLocApprox(false); } catch (e) {}
          const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setDeviceLoc(c);
          deviceLocAtRef.current = fixTakenAt(pos);
          if (manualRef.current) return;
          // STABILITY (owner 2026-08-07: "every refresh I get something different,
          // it switches back and forth"). Desktop geolocation is IP/Wi-Fi based and
          // returns a slightly different point on each load; this handler used to
          // setCenter() UNCONDITIONALLY, so the whole nearby list re-ranked around a
          // new spot every refresh. Auto-geo now only SEEDS a first-ever visit: a
          // returning device (a saved wf_center) keeps that center as the stable
          // anchor, and the locate button recenters explicitly (it clears wf_center
          // first, so it is not affected by this guard).
          let savedOk = false;
          try {
            const raw = localStorage.getItem("wf_center");
            const saved = raw ? JSON.parse(raw) : null;
            // v9.0.1 — same rule as the manual hydration: no timestamp, no trust.
            savedOk = storedPinFresh(saved);
            if (raw && !savedOk) localStorage.removeItem("wf_center");
            // v8.17 (owner: "make sure we get the user exact location as soon
            // as they land on the page") RECONCILED with the 2026-08-07
            // stability rule ("every refresh I get something different"). The
            // wobble that rule killed was desktop IP-geo scatter — a few
            // hundred meters per refresh. A fresh HIGH-ACCURACY fix more than
            // ~2 miles from the saved anchor is not scatter, it is the user
            // having MOVED, and pinning them to yesterday's anchor answers
            // the wrong town. Within 2 miles the saved anchor still wins, so
            // refresh stability is untouched.
            if (savedOk && fallbackSource !== "recent") {
              const dLat = (saved.lat - c.lat) * 69;
              const dLng = (saved.lng - c.lng) * 69 * Math.cos((c.lat * Math.PI) / 180);
              const movedMi = Math.sqrt(dLat * dLat + dLng * dLng);
              if (movedMi <= 2) {
                setCenter((prev) => nextCenter(prev, { lat: saved.lat, lng: saved.lng }));
                setLocResolved(true);
                if (saved.loc) setLocName((prev) => prev || saved.loc);
                return;
              }
              try { localStorage.removeItem("wf_center"); } catch (e2) {}
            }
          } catch (e) {}
          const name = await reverseGeocode(c.lat, c.lng).catch(() => "");
          // The reverse geocode takes ~1s. A city the reader picked while it
          // was in flight wins: the fix above was checked against manualRef
          // BEFORE the await, so re-check it after (a late GPS answer used to
          // load Tampa's feed over a just-picked St. Petersburg).
          if (cancelled || requestedCurrentLocationRef.current) {
            gotGPS = false;
            return;
          }
          if (manualRef.current) return;
          setSavedRecentLocation(null);
          setCenter((prev) => nextCenter(prev, c));
          setLocResolved(true);
          setLocName(name);
        },
        () => { ipFallback(); },
        // v8.17 — the landing fix is the EXACT one (owner: "the exact
        // pinpoint from the maps function"): high accuracy, same grade
        // recenterToMe() runs. The 8s timeout and IP fallback are unchanged,
        // so a denied prompt or slow GPS still resolves the page.
        { enableHighAccuracy: true, timeout: 8000 }
      ));
    } else {
      ipFallback();
    }
    return () => {
      cancelled = true;
      startupLocationFallbackRef.current = null;
      cancelLocation?.();
      clearTimeout(ipTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = nearMeQuery({ cat, sub, vibe, center, radiusM: searchRadius || DEFAULT_RADIUS_M });
    if (!q || searchMode) return;
    let cancelled = false;
    // Debounce: rapid category/filter switching fires searches that still bill even
    // when abandoned. Wait 300ms so only the final selection actually searches.
    const _debTimer = setTimeout(() => {
    (async () => {
      setLoading(true);
      setErr("");
      try {
        // v6.24: widen the local feed. When browsing a whole category (sub "all"), fan out across
        // every subcategory query and merge, so the feed surfaces far more of what actually exists
        // locally instead of a single 20-result page. Costs one Google call per subcategory; results
        // are deduped here and again by name in the view.
        const ctr = { lat: q.lat, lng: q.lng };
        // Cost fix: at most TWO Google searches per screen (was 6+). Browsing a whole
        // category runs the broad search plus ONE context-relevant subfilter (meal by
        // time of day for food, first subfilter otherwise) and merges. Any specific
        // subfilter tap is a single search. ~67% fewer searches per load.
        // v6.39 — the "All is thinner than a sub" fix, universal — now with the
        // union rows NORMALIZED into the app's card shape. (v6.38 pushed the
        // Google-shaped inventory rows straight into app-shaped lists, so
        // Family/All showed nameless, photoless, Score-less cards.) Hotels use
        // the richer owned-hotel endpoint; every other category pulls rows from
        // wf_inventory via the free inv=1 serve, then maps name/photo/wfScore/
        // distance BEFORE the rows ever meet a PlaceCard.
        const _invAll = async (m, offset = 0) => {
          try {
            if (cat === "hotels") {
              const hr = await fetch(`/api/hotels?lat=${center.lat}&lng=${center.lng}&limit=40`);
              const hj = await hr.json();
              // The hotels endpoint has no offset/paging contract of its own;
              // a stale hasMore from a prior category must not survive the tab
              // switch (loadMoreInventory also guards on cat/sub, but belt +
              // suspenders costs one line).
              // 2026-09-23 (fix round, item 6b) — this effect's own `cancelled`
              // flag guards the write: a category/location change already
              // re-runs this effect and can flip `cancelled` true WHILE this
              // fetch is still in flight (hotels has no abort of its own), and
              // a write that lands after that point would overwrite the NEW
              // effect's fresh invMoreRef meta with this stale one's.
              if (!cancelled) invMoreRef.current = { hasMore: false, offset: 0, cat, sub, m, centerKey: `${center.lat},${center.lng}` };
              return Array.isArray(hj.hotels) ? hj.hotels : [];
            }
            // v8.49 — SEND THE CHIP. Without `sub` this asks for the whole
            // category and gets the top 40 BY SCORE, then the chip filter runs
            // on the client — so a narrow chip competes against every
            // restaurant in the metro for those 40 slots and loses. Measured
            // near Parrish: 0 of the top 50 food rows are cafés, which is
            // exactly why Food > Cafés rendered "Nothing here right now" while
            // 111 admissible cafés sat in inventory 17 miles away.
            const r = await fetch(`/api/places/search?q=inventory&lat=${center.lat.toFixed(4)}&lng=${center.lng.toFixed(4)}&radius=${m}&n=400&cat=${encodeURIComponent(cat)}&inv=1${sub && sub !== "all" ? `&sub=${encodeURIComponent(sub)}` : ""}&schema=${INV_LIST_SCHEMA}${offset ? `&offset=${offset}` : ""}`);
            // 2026-09-23 (fix round, item 5) — a FAILED read (the route now
            // answers 503 + no-store rather than a cacheable {places:[]}) must
            // count as a failure, not a quiet "nothing here". Before this, a
            // non-2xx response's body was still `{places:[]}`-shaped and read
            // exactly like a real empty category.
            if (!r.ok) {
              _fetchErrs++;
              if (!cancelled) invMoreRef.current = { hasMore: false, offset, cat, sub, m, centerKey: `${center.lat},${center.lng}` };
              return [];
            }
            const j = await r.json();
            const raw = Array.isArray(j.places) ? j.places : [];
            // 2026-09-23 — SERVER PAGING. Remember whether the route says more
            // exists past this page, for THIS exact cat/sub/center, so the
            // "Wayfind 5 more spots" control can ask for the next page once
            // every already-loaded row has been revealed, instead of the list
            // quietly ending at 400. See loadMoreInventory below.
            // 2026-09-23 (fix round, item 6b) — guarded by `cancelled` for the
            // same reason as the hotels branch above: this write must never
            // land after a category/location change has already moved on.
            if (!cancelled) {
              invMoreRef.current = {
                hasMore: !!j.hasMore, offset: nextPageOffset(j, offset, raw.length),
                cat, sub, m, centerKey: `${center.lat},${center.lng}`,
              };
            }
            return raw.map((x) => mapInventoryRow(x, center)).filter((p) => p && p.name);
          } catch (e) { _fetchErrs++; return []; }
        };

        // v6.43 no-result diagnosis: every Google/inventory call below swallows
        // its own failure into an empty array, so an API error (quota, key
        // restriction, network) has been INDISTINGUISHABLE from "there is
        // genuinely nothing here". That ambiguity is why the places_none data
        // could not tell a coverage gap from an outage. Count the swallowed
        // failures so the event can say which one it was.
        let _fetchErrs = 0;
        const _subs = (SUBFILTERS[cat] || []).filter((x) => x && x.id && x.id !== "all");
        const _fetchAt = async (m) => {
          if (sub === "all" && _subs.length) {
            let _second;
            if (cat === "food") {
              // THE VENUE'S CLOCK, not Eastern. v7.27 moved every nowContext()
              // caller onto the searched place's timezone and missed this one,
              // which is the main category path: a Seattle reader at 18:30 PT
              // reads hour 21.5 ET, mealForHour returns late-night, and the
              // second query becomes "dessert" instead of "dinner".
              const _m = mealForHour(siteHourFloat(new Date(), tzForPoint(ctr && ctr.lat, ctr && ctr.lng)));
              const _w = _m === "late-night" ? "dessert" : _m; _second = (_subs.find((x) => x.id === _w) || _subs[0]).id; }
            // v6.15: Shopping "All" pairs the broad query with the markets/flea
            // query so real destinations like Red Barn Flea Market are fetched.
            else if (cat === "shopping") { _second = (_subs.find((x) => x.id === "markets") || _subs[0]).id; }
            else { _second = _subs[0].id; }
            const _b = await Promise.all([searchPlaces(cat, "all", ctr, m, vibe).catch(() => { _fetchErrs++; return []; }), searchPlaces(cat, _second, ctr, m, vibe).catch(() => { _fetchErrs++; return []; }), _invAll(m)]); // v6.38: owned inventory joins the union — "All" is a superset everywhere
            const _seen = new Set(); const _out = [];
            _b.forEach((arr) => (arr || []).forEach((pp) => { if (pp && pp.id && !_seen.has(pp.id)) { _seen.add(pp.id); _out.push(pp); } }));
            // v6.15: the markets query also pulls farm/grocery markets — re-gate
            // the merged pool at "all" so those (a Food identity) stay OUT of the
            // Shopping "All" list; they remain available under the Markets tab.
            if (cat === "shopping") return _out.filter((pp) => placeAllowed("shopping", "all", pp));
            return _out;
          }
          // v8.50 — identity chips read owned inventory. searchPlaces is
          // Google Text Search, max 20; that cap is why Cafés printed 1 card.
          if (sub && sub !== "all" && SUB_ALLOW[`${cat}:${sub}`]) {
            const inv = await _invAll(m);
            if (inv.length) return inv;
          }
          return await searchPlaces(cat, sub, ctr, m, vibe);
        };
        // v4.85 adaptive radius: start at the current radius (17-mi default)
        // and auto-widen 30 → 45 → 60 while the category has fewer than 8
        // places. Auto-widen only moves the STARTING point — once the user
        // touches the slider, their choice is law.
        const _startM = q.radiusM;
        // 2026-11-02 (owner: "fix it", on the Command Center no-result alert).
        // Measured: 112 of 114 places_none events in 15 days came from centers
        // OUTSIDE coverage (out of state and abroad). Free mode serves only
        // places Wayfind owns, so widening there is four guaranteed-empty
        // rounds of API calls. Same coverage law Boo uses (booCoverage.js ->
        // lib/railCoverage.js), so the feed and the companion always agree.
        // A failed chunk load must never block browsing: no gap info simply
        // means the normal widen + empty state, exactly as before.
        // Loaded in PARALLEL with the first fetch, so a covered reader waits on
        // nothing new. Button text is resolved here, so the render needs no module.
        const _gapP = loadBooCoverage().then((bc) => {
          const g = bc.coverageGap({ lat: q.lat, lng: q.lng, loc: locName || "" });
          return g ? { ...g, options: g.options.map((o, i) => ({ ...o, text: bc.coverageButtonText(o, i === 0) })) } : null;
        }, () => null);
        let results = await _fetchAt(_startM);
        const _gap = await _gapP;
        let _usedM = _startM;
        if (!_gap && (autoRadiusRef.current || _startM <= DEFAULT_RADIUS_M)) {
          for (const _m of RADIUS_LADDER_M) {
            // v8.62 — break on what the feed can SHOW at the radius actually
            // in use, not on the raw fetch. The serve's gate is radius*1.15
            // on a server radius that snaps UP the cost ladder, so rows
            // arrive from beyond the display cut (`distMi <= sliderMi`) and
            // a raw `.length` declares a thin shelf full. Live: Beaches near
            // Parrish fetched 32, displayed 1, never widened. displayableAt
            // (lib/score.js) is the view's own admission rule.
            if (displayableAt(results, _usedM) >= ADAPT_MIN) break;
            if (_fetchErrs > 0 && (!results || results.length === 0)) break;
            if (_m <= _usedM) continue;
            results = await _fetchAt(_m); _usedM = _m;
          }
        }
        if (!cancelled && _usedM > _startM && results && results.length > 0) { autoRadiusRef.current = true; setSliderMi(Math.round(_usedM / 1609.34)); setSearchRadius(_usedM); }
        if (!cancelled) { setFeedGap(_gap); setPlaces(results); loadBlurbs(results); try { logEvent("result_count_shown", null, { count: (results || []).length, cat, sub }); } catch (e) {}
          // An empty feed OUTSIDE coverage is a coverage gap, not a broken
          // search: the reader now gets the Florida city options (render
          // below) instead of a dead end. Logged once per area + category as
          // its own event so the Command Center no-result alert measures
          // search health and the coverage demand stays visible separately.
          const _gapKey = _gap ? `${_gap.cell}|${cat}|${sub || "all"}` : "";
          if ((!results || results.length === 0) && _gap) { if (!coverageGapLoggedRef.current.has(_gapKey)) { coverageGapLoggedRef.current.add(_gapKey); try { logEvent("coverage_gap", null, { cat, sub: sub || "all", loc: locName || "", lat: +Number(center.lat).toFixed(1), lng: +Number(center.lng).toFixed(1), nearest: _gap.near.slug, fetchErrs: _fetchErrs }); } catch (e) {} } }
          else if (!results || results.length === 0) logEvent("places_none", null, {
            loc: locName || "", cat, lat: center.lat, lng: center.lng,
            // v6.43 no-result diagnosis. The original payload was {loc,cat,lat,lng},
            // which could not answer the two questions that decide the fix:
            //   "did the search already widen and STILL find nothing?"  -> radiusMi/widened
            //   "was it empty, or did the API just fail quietly?"        -> fetchErrs
            // Without these, a coverage gap and an outage look identical.
            sub: sub || "all",
            radiusMi: Math.round(_usedM / 1609.34),      // radius actually searched, AFTER auto-widening
            startRadiusMi: Math.round(_startM / 1609.34),
            widened: _usedM > _startM,                   // did the 17->30->45->60 ladder run?
            fetchErrs: _fetchErrs,                       // >0 means calls FAILED, not "nothing here"
            vibe: vibe || null,
            // locName drives the display string; when it is empty the reverse
            // geocode had not resolved. 46% of no-result events carry an empty
            // loc, so whether that correlates with fetch failures matters.
            locState: locName ? "resolved" : "pending",
          });
          if ((!results || results.length === 0) && _fetchErrs > 0 && !_gap) {
            setErr("We couldn't load spots right now. Try again in a moment.");
          }
          fetchMemberSignals(supabase, results).then((sig) => { if (!cancelled && sig) setPlaces((cur) => withMemberSignal(cur, sig)); }); }
      } catch (e) {
        if (!cancelled) { setErr("We couldn't load spots right now. Try again in a moment."); setPlaces([]); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    }, 300);
    return () => { cancelled = true; clearTimeout(_debTimer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, sub, vibe, center, searchRadius, searchMode, feedRetry, supabaseReady]);

  // Load events when on the Events screen or when the location changes.
  useEffect(() => {
    if (screen !== "events" || !center) return;
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center]);

  // Build a curated experience: wider 30 mile search, real filter, ranked by score.
  const _expRunRef = useRef(null);
  useEffect(() => {
    if (screen !== "experience" || !activeBadge || !center) return;
    const exp = EXPERIENCES[activeBadge];
    if (!exp) return;
    // v4.98: an endless "Curating the best spots" is banned, as a rule.
    // Four guarantees: (1) the FIRST round that returns anything paints
    // immediately and kills the spinner — wider rounds refine the list in
    // place instead of holding the whole page hostage; (2) a 12s watchdog
    // force-clears the spinner no matter what a source does — the honest
    // empty state is allowed, an infinite spinner is not; (3) a short
    // debounce coalesces rapid re-triggers; (4) when the startup location
    // merely REFINES (IP city fix → GPS fix in the same neighborhood,
    // < 3 km apart) the in-flight run is ADOPTED, not thrown away — the
    // cancel-and-refetch on that flip is what doubled every vibe load.
    const _prev = _expRunRef.current;
    if (_prev && !_prev.done && _prev.badge === activeBadge && _prev.center && distMeters(_prev.center, center) < 3000) { _prev.tok.dead = false; return; }
    const _tok = { dead: false };
    const _rec = { badge: activeBadge, center: { lat: center.lat, lng: center.lng }, tok: _tok, done: false };
    _expRunRef.current = _rec;
    setExpLoading(true);
    const _watch = setTimeout(() => { if (!_tok.dead) setExpLoading(false); }, 12000);
    const _deb = setTimeout(() => {
    if (_tok.dead) { _rec.done = true; return; }
    (async () => {
      try {
        // v4.85 adaptive: every vibe STARTS at the 17-mile default (or its
        // purpose-built wider radius, e.g. Bucket List) and auto-widens
        // while fewer than 8 places pass the vibe's filter. Sparse markets
        // like Parrish fill honestly instead of showing "0 curated picks" —
        // every card labels its true distance.
        const _vibePass = (p) => { const c = curatedFor(p); if (c && Array.isArray(c.intents) && c.intents.includes(activeBadge)) return true; return exp.filter ? exp.filter(p) : true; };
        // v4.81: curated picks get the same +15 lift here that applyAffinity
        // gives them, so they rank near the top instead of mid-list.
        // v5.25: vibes can carry their own context boost (exp.boost) — e.g.
        // Outside lifts real water venues, hardest when it's beach weather.
        const _ctxBoost = (p) => { try { return exp.boost ? exp.boost(p, weather) : 0; } catch (e) { return 0; } };
        const sortFit = (arr) => arr.slice().sort(byPlaceScore((p) => ({ quality: p.wfScore, unratedBase: UNRATED_LAST, featured: featuredBoost(p), curated: !!curatedFor(p), contextBoost: _ctxBoost(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 })));
        const _paint = (pool) => { if (_tok.dead || !pool.length) return; const passed = pool.filter(_vibePass); const quick = sortFit(passed.length >= 5 ? passed : pool).slice(0, 40); if (quick.length) { setExpPlaces(quick); setExpLoading(false); } };
        const _startM = exp.radius || DEFAULT_RADIUS_M;
        let radius = _startM;
        let raw = [];
        // v4.97 speed: a multi-query vibe refetching 30→45→60 was up to four
        // sequential rounds (~9s spinners). One jump: default, then max.
        for (const _m of [_startM, ...(_startM < 96560 ? [96560] : [])]) {
          radius = _m;
          const _qs = typeof exp.queries === "function" ? exp.queries() : exp.queries; // v4.80: time-aware query sets
          if (_qs && _qs.length) {
            const _b = await Promise.all(_qs.map((qd) => searchPlaces(qd.cat || "attractions", "all", { lat: center.lat, lng: center.lng }, radius, "all", qd.keyword || "").catch(() => [])));
            raw = dedupePlaces(_b.flat().filter(Boolean), true);
          } else {
            raw = await searchPlaces(exp.cat || "food", "all", { lat: center.lat, lng: center.lng }, radius, "all", exp.keyword || "");
          }
          _paint(raw);
          if (raw.filter(_vibePass).length >= ADAPT_MIN) break;
        }
        // v4.81: guaranteed curated presence. Google's text search centered on a
        // small town (Parrish) routinely skips first-party picks 15–25 mi out,
        // so tagged curated places are resolved by name (findPlace is cached)
        // and injected when the search missed them — kept only if they resolve,
        // are OPERATIONAL, and sit inside this vibe's radius of the user.
        try {
          const _tagged = CURATED.filter((c) => Array.isArray(c.intents) && c.intents.includes(activeBadge));
          if (_tagged.length) {
            const _have = new Set(raw.map((p) => _wfNorm(p.name)));
            const _missing = _tagged.filter((c) => !_have.has(_wfNorm(c.name))).slice(0, 14);
            if (_missing.length) {
              const _res = await Promise.all(_missing.map((c) => findPlace(c.name + " " + (c.area || ""), { lat: center.lat, lng: center.lng }).catch(() => null)));
              const _radMi = Math.max(radius / 1609.34, CURATED_REACH_MI); // first-party picks keep their reach past the 17-mi default; cards show distance honestly
              const _inject = _res.filter(Boolean).filter((p) => (!p.status || p.status === "OPERATIONAL") && (p.distMi == null || p.distMi <= _radMi) && !_have.has(_wfNorm(p.name)));
              if (_inject.length) raw = dedupePlaces([...raw, ..._inject], true);
            }
          }
        } catch (e) {}
        // 2026-08-08: decorate this vibe's pool with the unified trend signal
        // BEFORE the final ranking, so sortFit's trend term and the card's 🔥
        // disclosure read the same flag. The progressive _paint above ran
        // without flags — consistently unflagged — and this final ranking
        // replaces it. Fails soft.
        try { await attachTrendSignals(raw, { events: (foryouEvents && foryouEvents.length ? foryouEvents : events) || [] }); } catch (e) {}
        let results;
        if (exp.filter) {
          const passed = raw.filter(_vibePass);
          // Never show an embarrassingly thin curated list. If a hard filter leaves
          // fewer than 5, backfill with the best unfiltered nearby picks so the
          // page always feels full, filtered picks still ranked first.
          if (passed.length >= 5) {
            results = sortFit(passed);
          } else {
            const passedIds = new Set(passed.map((p) => p.id));
            const backfill = sortFit(raw.filter((p) => !passedIds.has(p.id)));
            results = [...sortFit(passed), ...backfill];
          }
        } else {
          results = sortFit(raw);
        }
        results = results.slice(0, 40); // v4.81: more options per vibe
        // TEMP (MOMENT_PICKS_DIAGNOSIS.md, Phase 0): one inert telemetry line
        // per experience open so the exact divergence is measurable on the
        // owner's device — fetched vs kept, the radius actually searched, and
        // the client clamp (expMi) that hides fetched-but-distant results.
        try { logEvent("moment_open_diag", null, { intent: activeBadge, fetched: raw.length, kept: results.length, radiusMi: Math.round(radius / 1609.34), clampMi: expMi, within17: results.filter((p) => p.distMi != null && p.distMi <= 17).length }); } catch (e) {}
        if (!_tok.dead) { setExpPlaces(results); loadBlurbs(results); fetchMemberSignals(supabase, results).then((sig) => { if (!_tok.dead && sig) setExpPlaces((cur) => withMemberSignal(cur, sig)); }); }
        // v4.89: photo fix for the vibe rows — resolve real photos for the
        // top photoless multi-source entries (cached lookups), then repaint.
        try {
          const _missing = results.filter((p) => p && !p.photo && /^(fsq|osm|ridb|nps):/.test(String(p.id || ""))).slice(0, 10);
          if (_missing.length) Promise.all(_missing.map(async (p) => { try { const g = await findPlace(p.name, { lat: p.lat, lng: p.lng }); if (g && g.photo && (_wfNorm(g.name).includes(_wfNorm(p.name)) || _wfNorm(p.name).includes(_wfNorm(g.name)))) { p.photo = g.photo; p.photos = g.photos || []; if (g.oh) { p.oh = g.oh; p.openNow = g.openNow; p.utcOffset = g.utcOffset; if (g.hoursAsOf != null) p.hoursAsOf = g.hoursAsOf; /* v6.34: stamp travels with the bundle */ } } } catch (e) {} })).then(() => { if (!_tok.dead) setExpPlaces((cur) => (Array.isArray(cur) ? [...cur] : cur)); });
        } catch (e) {}
      } catch {
        if (!_tok.dead) setExpPlaces([]);
      } finally {
        _rec.done = true;
        clearTimeout(_watch);
        if (!_tok.dead) setExpLoading(false);
      }
    })();
    }, 250);
    // Cleanup only marks the token dead — timers stay armed so a follow-up
    // adoption (location refined < 3 km) can revive the very same run.
    return () => { _tok.dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeBadge, center, supabaseReady]);

  // v4.84 Viator as a real activity source. The freetext endpoint is queried
  // with the resolved METRO name (small towns like Parrish are not Viator
  // destinations — freetext on them returns keyword noise from other cities),
  // pulling a 20-product pool that gets ranked client-side per vibe:
  //   top  — most popular, rating desc with review-count tiebreak (Bucket List)
  //   gems — high rating (4.7+) but LOW review count (≤300): under-the-radar
  //          experiences locals book but tourists miss (Hidden Gems)
  useEffect(() => {
    if (screen !== "experience" || !(EXPERIENCES[activeBadge] && EXPERIENCES[activeBadge].viator)) { setExpTours(null); return; }
    let cancelled = false;
    (async () => {
      try {
        const _m = resolveMetro(locName);
        const cityQ = (_m && CULTURE_TITLES[_m]) || (locName ? locName.split(",")[0] : "");
        if (!cityQ) return;
        const r = await fetch("/api/viator/tours?q=" + encodeURIComponent(cityQ) + "&count=20" + _viatorCityParams(cityQ, center));
        const d = await r.json();
        const mode = EXPERIENCES[activeBadge].viatorMode || "top";
        const pool = (d && Array.isArray(d.items) ? d.items : []);
        const items = rankExperiences(mode === "gems"
          ? pool.filter((t) => t.rating != null && t.rating >= 4.7 && (t.reviews || 0) > 0 && (t.reviews || 0) <= 300)
          : pool.filter((t) => t.rating != null && t.rating >= 4.5)).slice(0, 8);
        if (!cancelled) setExpTours(items);
      } catch (e) { if (!cancelled) setExpTours([]); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeBadge, locName]);

  // v4.94: the experience "Within X mi" pill mirrors the sheets — if the vibe
  // pulled from farther than the 17-mi default (adaptive radius), bump the
  // visible cap up the ladder so results aren't hidden behind a stale label.
  useEffect(() => {
    const pl = expPlaces;
    if (!pl || !pl.length) return;
    const _within = (mi) => pl.filter((p) => p.distMi == null || p.distMi <= mi).length;
    setExpMi((cur) => {
      const _t = Math.min(ADAPT_MIN, pl.length);
      if (cur >= 60 || _within(cur) >= _t) return cur;
      for (const mi of [30, 45, 60]) { if (mi > cur && _within(mi) >= _t) return mi; }
      return 60;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBadge, expPlaces && expPlaces.length]);

  // v4.84: bookable activities on the Things to do browse too — Viator is a
  // source, not just a booking-link decorator. v6.34 (owner ask): the Family
  // browse gets the same rail.
  const browseTourKey = [browseCat, locName, center?.lat, center?.lng].join("|");
  useEffect(() => {
    // Only All owns this broad city prefetch. A narrower submenu must let the
    // rail issue its one chip-specific fallback when the cache is empty;
    // treating the broad parent lane as owned there would suppress that call.
    if ((browseCat !== "attractions" && browseCat !== "family") || (sub && sub !== "all") || !center) { setBrowseTours(null); return; }
    let cancelled = false;
    (async () => {
      try {
        const _m = resolveMetro(locName);
        const cityQ = (_m && CULTURE_TITLES[_m]) || (locName ? locName.split(",")[0] : "");
        if (!cityQ) return;
        const r = await fetch("/api/viator/tours?q=" + encodeURIComponent(cityQ) + "&count=20" + _viatorCityParams(cityQ, center));
        const d = await r.json();
        const items = rankExperiences((d && Array.isArray(d.items) ? d.items : [])
          .filter((t) => t.rating != null && t.rating >= 4.5));
        if (!cancelled) setBrowseTours({ key: browseTourKey, items });
      } catch (e) { if (!cancelled) setBrowseTours(null); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browseCat, sub, locName, center && center.lat, center && center.lng]);

  // v6.14 — bookable Viator experiences for the Events tab's "Tours" chip
  // (the tab's default view). City-based, same verified-product source as
  // the rest of the app; fail-soft to an empty list so the tab never breaks.
  useEffect(() => {
    if (screen !== "events") return;
    let cancelled = false;
    // Watchdog: the Tours view must never spin forever. If no city has resolved
    // (reverse-geocode down) and nothing has loaded within 9s, fall to the
    // graceful "no tours — see events near me" state instead of an endless
    // loader. In practice the real fetch lands in ~1-2s and this is a no-op.
    const _watch = setTimeout(() => { if (!cancelled) setEventsTours((cur) => (cur == null ? [] : cur)); }, 9000);
    (async () => {
      try {
        const _m = resolveMetro(locName);
        const cityQ = (_m && CULTURE_TITLES[_m]) || (locName ? locName.split(",")[0] : "");
        // No city resolved yet (reverse-geocode still in flight): stay in the
        // loading state and let this effect re-fire when locName lands — never
        // flash "no tours" before we've even asked. Deps include locName.
        if (!cityQ) return;
        // v6.44 (owner): the FULL verified local inventory — no 12-item slice,
        // no 4.3 floor. Order is the visible Wayfind Score, highest to lowest.
        // Selling-fast remains an honest badge/filter but never outranks a
        // stronger recommendation; price and commission never enter the sort.
        const r = await fetch("/api/viator/tours?q=" + encodeURIComponent(cityQ) + "&count=60" + _viatorCityParams(cityQ, center));
        const d = await r.json();
        const items = rankExperiences(d && Array.isArray(d.items) ? d.items : []);
        if (!cancelled) setEventsTours(items);
      } catch (e) { if (!cancelled) setEventsTours([]); }
    })();
    return () => { cancelled = true; clearTimeout(_watch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, locName]);

  // v4.62: real nearby teasers under the intro CTA — proof before the ask.
  const introTeasers = useMemo(() => {
    if (!introOpen) return [];
    try {
      const pool = dedupePlaces([...(suggested || []), ...(places || []), ...(homeTodo || [])].filter(Boolean), true).filter((p) => p && p.id && p.name);
      if (!pool.length) return [];
      const out = []; const used = new Set();
      const add = (p, line) => { if (p && !used.has(p.id)) { used.add(p.id); out.push({ p, line }); } };
      add(pool.filter((p) => (p.rating || 0) >= 4.6 && (p.reviews || 0) >= 40 && (p.reviews || 0) <= 600).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0], "Locals keep this one quiet");
      add(pool.filter((p) => (p.reviews || 0) >= 200).sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0))[0], "The safest great call near you");
      add(pool.filter((p) => p.openNow === true).sort((a, b) => (a.distMi ?? 1e9) - (b.distMi ?? 1e9))[0], "Open right now, minutes away");
      add(pool.filter((p) => (p.reviews || 0) >= 60).sort((a, b) => (a.distMi ?? 1e9) - (b.distMi ?? 1e9))[0], "Worth knowing this close");
      return out.slice(0, 4);
    } catch (e) { return []; }
  }, [introOpen, suggested, places, homeTodo]);

  // THE WELCOME SHEET NO LONGER AUTO-OPENS (2026-08-06, owner decision).
  //
  // "What are you feeling?" was an interruption: it opened on a timer over a
  // page the visitor had not asked to leave. Measured over 14 days, owner
  // excluded, 36 of 58 dismissals were the X and only 15 were the CTA — most
  // people closed it rather than used it. A previous pass had already found the
  // same thing for paid traffic (dismissal quality fell 78% -> 14% as paid
  // volume ramped) and exempted paid and deep-link visits; this removes the
  // timer for everyone rather than keeping a gate that only some visitors miss.
  //
  // The sheet itself is kept and is GOOD — it moved to the discovery menu, where
  // it is a thing you choose instead of a thing that happens to you. The whole
  // auto-show gate is gone with it: the visible-time accumulator, the retry/
  // stand-down ladder, the interrupt claim and the ?intro=1 QA door. The
  // invariant is now simply that the intro opens ONLY from a user gesture,
  // which check-intro-gate asserts directly.
  // v5.37: mirror of "some dialog is open" for the prompt coordinator —
  // while ANY of these is up, no timed prompt may fire.
  useEffect(() => {
    dialogOpenRef.current = !!(introOpen || gwPop || gwOpen || authOpen || accountOpen || recoveryOpen);
  }, [introOpen, gwPop, gwOpen, authOpen, accountOpen, recoveryOpen]);
  // v5.37 dialog semantics: focus management for every modal overlay.
  // G4 fix: introOpen/accountOpen/authOpen/recoveryOpen's dialogs now live in
  // next/dynamic({ssr:false}) sheet components — useDialogFocus's ref would be
  // null on the tick this effect first ran (the chunk hadn't mounted its DOM
  // yet), so those four now own useDialogFocus internally instead. Only the
  // still-inline giveaway dialogs keep their refs/hook calls here.
  const gwPopDlgRef = useRef(null);
  const gwRulesDlgRef = useRef(null);
  // v5.37: Escape closes the topmost user-invoked sheet too (the six main
  // dialogs above trap their own Escape; this chain covers the rest, in
  // z-order: lightbox 1000 > cuisine 95 > the zIndex-900 sheet family).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (lightbox) return setLightbox(null);
      if (cuisineSheet) return setCuisineSheet(null);
      if (diceChoose) return setDiceChoose(false);
      if (hookDetail) return setHookDetail(null);
      if (newListOpen) return setNewListOpen(false);
      if (renamingList) return setRenamingList(null);
      if (listMenu) return setListMenu(null);
      if (saveTarget) return setSaveTarget(null);
      if (radiusSheet) return setRadiusSheet(false);
      if (menuSheet) return setMenuSheet(null);
      if (wxOpen) return setWxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, cuisineSheet, diceChoose, hookDetail, newListOpen, renamingList, listMenu, saveTarget, radiusSheet, menuSheet, wxOpen]);
  useDialogFocus(gwPop, gwPopDlgRef, () => gwPopClose("esc"));
  useDialogFocus(gwOpen, gwRulesDlgRef, () => setGwOpen(false));
  // v5.37: results actually rendered for this visitor. The giveaway waits for
  // this signal (see the coordinator by gwPop above).
  //
  // 2026-08-04 (owner decision) — this used to write wf_value_seen, and that
  // made wf_value_seen mean two very different things: "the feed painted" and
  // "the visitor opened a place". The feed paints on essentially every
  // successful homepage load within a few seconds, so the passive meaning
  // always won. When the intro gate started standing down on wf_value_seen,
  // that would have suppressed the overlay on 100% of visits rather than the
  // intended ~88–90% — a feature that ships dead.
  //
  // So the two signals are now separate keys. wf_value_seen means ONE thing:
  // the visitor opened a place (home.js, openDetail). wf_results_seen is the
  // weaker "results painted" signal, which is all the giveaway ever needed —
  // it is kept as a separate key precisely so the giveaway's reach does NOT
  // change as a side effect of an intro-gate decision.
  useEffect(() => {
    if (suggested && suggested.length) { try { sessionStorage.setItem("wf_results_seen", "1"); } catch (e) {} }
  }, [suggested]);

  // v4.58: build number leaves the visible UI (launch polish) but stays
  // machine-readable for deploy verification and diagnostics.
  useEffect(() => { try { window.__WF_BUILD = BUILD_ID; document.documentElement.setAttribute("data-wf-build", BUILD_ID); } catch (e) {} }, []);

  // v5.78 (B1): every standalone screen keeps the address bar in lockstep, not
  // just /events — so refresh, Back/Forward, and sharing restore the view
  // instead of stripping to "/". SCREEN_PATH maps an internal screen name to its
  // public path (note "saved" -> "/favorites"); PATH_SCREEN is the reverse.
  const SCREEN_PATH = { events: "/events", map: "/map", coupons: "/coupons", saved: "/favorites", itinerary: "/itinerary" };
  const PATH_SCREEN = { "/events": "events", "/map": "map", "/coupons": "coupons", "/favorites": "saved", "/itinerary": "itinerary" };

  // v4.55: /events, /map, /favorites, /itinerary routes hand off here.
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const go = sp.get("go") || (window.location.pathname === "/map" ? "map" : null);
      if (!go) return;
      // Group Vote sign-in resume: /favorites?return=/group-plans/... (validated in lib/authReturn.js).
      if (go === "saved") rememberAuthReturn(window.sessionStorage, sp.get("return"));
      const valid = { events: "events", map: "map", saved: "saved", favorites: "saved", itinerary: "itinerary", coupons: "coupons" };
      if (go === "lunch") setMenuSheet("pick");
      if (go === "map") {
        const mcity = (sp.get("city") || "").trim().slice(0, 64);
        const mq = (sp.get("q") || "").trim().slice(0, 120);
        if ((mcity || mq) && typeof pendingColdMapUrlRef !== "undefined" && pendingColdMapUrlRef) {
          pendingColdMapUrlRef.current = { city: mcity || "", q: mq || "" };
        }
      }
      if (valid[go]) setScreen(valid[go]);
      // Coupon strips clip the exact deal before navigating here. Open the
      // wallet immediately so the user lands on what they just saved instead
      // of having to search the full inventory for it again.
      if (go === "coupons" && sp.get("view") === "clipped") setWalletOpen(true);
      if (go === "coupons" && sp.get("view") === "clipped" && sp.get("focus")) {
        const handoff = { id: sp.get("focus"), saved: sp.get("saved") === "1" };
        setCouponHandoff(handoff);
        if (handoff.saved) showToast("✓ Saved to Clipped");
      }
      if (go === "events") {
        // v5.54 (events pipeline, Phase 3): restore filter state from the
        // shared URL, then put /events back in the address bar instead of
        // stripping to "/" — the Events view and the URL must agree so the
        // state survives refresh and sharing.
        const d = sp.get("date") || "";
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) setEventDate(d);
        const c = (sp.get("cat") || "").slice(0, 24);
        if (c) setEventCat(c);
        const keep = new URLSearchParams();
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) keep.set("date", d);
        if (c) keep.set("cat", c);
        window.history.replaceState({ wf: "screen" }, "", "/events" + (keep.toString() ? "?" + keep.toString() : ""));
        return;
      }
      if (go === "map") {
        const mcity = (sp.get("city") || "").trim().slice(0, 64);
        const mc = (sp.get("cat") || "").trim().slice(0, 24);
        const ms = (sp.get("sub") || "").trim().slice(0, 32);
        const ml = (sp.get("lens") || "").trim().slice(0, 24);
        const mp = (sp.get("place") || "").trim().slice(0, 120);
        const mq = (sp.get("q") || "").trim().slice(0, 120);
        if (["food", "nightlife", "attractions", "beach", "hotels", "shopping"].includes(mc)) {
          categoryChosenRef.current = true;
          mapDefaultAppliedRef.current = true;
          setCat(mc);
        }
        if (ms) setSub(ms);
        if (ml) setMapUrlLens(ml);
        if (mp) setMapUrlPlaceId(mp);
        const keep = new URLSearchParams();
        if (mcity) keep.set("city", mcity);
        if (mc) keep.set("cat", mc);
        if (ms) keep.set("sub", ms);
        if (ml) keep.set("lens", ml);
        if (mp) keep.set("place", mp);
        if (mq) keep.set("q", mq);
        window.history.replaceState({ wf: "screen" }, "", "/map" + (keep.toString() ? "?" + keep.toString() : ""));
        if (mcity || mq) {
          (async () => {
            let g = null;
            try {
              if (mcity) {
                g = await geocodeCity(mcity).catch(() => null);
                if (!g) {
                  const slug = mcity.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                  const cov = COVERED_CITIES[slug] || COVERED_CITIES[mcity.toLowerCase().trim()];
                  if (cov) {
                    g = { name: `${cov.name}, ${cov.state}, USA`, lat: cov.lat, lng: cov.lng, isArea: true };
                  }
                }
                if (g) {
                  manualRef.current = true;
                  setCenter(g);
                  setLocResolved(true);
                  setLocName(g.name.split(",").slice(0, 2).join(",").trim());
                  setMapFocus({ lat: g.lat, lng: g.lng, ts: Date.now() });
                }
              }
              if (mq) {
                await submitSearch(mq, { keepMapScreen: true, mapSearchCenter: g });
              }
            } finally {
              if (typeof pendingColdMapUrlRef !== "undefined" && pendingColdMapUrlRef) {
                pendingColdMapUrlRef.current = null;
              }
            }
          })();
        }
        return;
      }
      // A date plan arrives as /itinerary?city=&date=&plan=1. Keep the city and
      // the dates in the address bar (events and map already keep theirs) and
      // open the planner once when the visitor asked to build the day.
      if (go === "itinerary") {
        const search = window.location.search;
        import("../lib/itineraryHandoff.js").then((m) => {
          try {
            const arrival = m.itineraryArrivalDetail(search);
            window.history.replaceState({ wf: "screen" }, "", arrival.href);
            if (arrival.detail) {
              window.__wfPendingPlannerOpen = arrival.detail;
              window.dispatchEvent(new CustomEvent("wf:planner-open", { detail: arrival.detail }));
            }
          } catch (err) {}
        }).catch(() => {});
        return;
      }
      // v5.78 (B1): the other standalone screens restore their OWN path (was:
      // stripped to "/", which lost the view on refresh/share).
      const scr = valid[go];
      if (scr && SCREEN_PATH[scr]) {
        window.history.replaceState({ wf: "screen" }, "", SCREEN_PATH[scr]);
        return;
      }
      const u = new URL(window.location.href); u.searchParams.delete("go");
      window.history.replaceState({}, "", u.pathname + (u.search || "") + (u.hash || ""));
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v5.54 (events pipeline, Phase 3): the Events view and the address bar
  // stay in lockstep — /events (+ date/cat filter params) while the screen
  // is open, back to "/" when it closes — so refresh, Back/Forward, and
  // sharing all restore exactly what was on screen.
  const prevScreenRef = useRef(null);
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      const prev = prevScreenRef.current;
      prevScreenRef.current = screen;
      if (SCREEN_PATH[screen]) {
        // On a standalone screen -> put (and keep) its path in the address bar.
        // events additionally carries its date/cat filter as query params.
        let target = SCREEN_PATH[screen];
        if (screen === "events") {
          const sp = new URLSearchParams();
          if (eventDate !== "all") sp.set("date", eventDate);
          if (eventCat !== "auto") sp.set("cat", eventCat);
          if (sp.toString()) target += "?" + sp.toString();
        } else if (screen === "itinerary") {
          // Keep city and date on /itinerary. The landing cleaner lives in
          // itineraryHandoff.js and is loaded only for ?go=itinerary.
          if (window.location.pathname === "/itinerary" && window.location.search) target += window.location.search;
        } else if (screen === "map") {
          const curSp = new URLSearchParams(window.location.search);
          const safeSp = new URLSearchParams();
          const coldHydrating = !!pendingColdMapUrlRef.current || prev !== "map";
          const coldCity = pendingColdMapUrlRef.current?.city;
          const cleanCity = (coldCity && !/^this map area$/i.test(coldCity))
            ? coldCity
            : ((locName && !/^this map area$/i.test(locName)) ? locName.split(",")[0].trim() : (curSp.get("city") || ""));
          if (cleanCity && /^[A-Za-z0-9 .,\x27-]{2,64}$/.test(cleanCity)) safeSp.set("city", cleanCity);
          const c = coldHydrating
            ? (cat && cat !== "all" && cat !== "attractions" ? cat : curSp.get("cat"))
            : (cat && cat !== "all" && cat !== "attractions" ? cat : null);
          if (c && ["food", "nightlife", "attractions", "beach", "hotels", "shopping"].includes(c)) safeSp.set("cat", c);
          const s = coldHydrating
            ? (sub && sub !== "all" ? sub : curSp.get("sub"))
            : (sub && sub !== "all" ? sub : null);
          if (s && /^[a-z0-9_-]{2,32}$/.test(s)) safeSp.set("sub", s);
          const l = mapUrlLens || (coldHydrating ? curSp.get("lens") : null);
          if (l) safeSp.set("lens", l);
          const p = mapUrlPlaceId || (coldHydrating ? curSp.get("place") : null);
          if (p && /^[A-Za-z0-9_:-]{6,180}$/.test(p)) safeSp.set("place", p);
          if (mapSearch && mapSearch.query) {
            safeSp.set("q", String(mapSearch.query).trim().slice(0, 120));
          } else if (pendingColdMapUrlRef.current?.q) {
            safeSp.set("q", String(pendingColdMapUrlRef.current.q).trim().slice(0, 120));
          }
          if (safeSp.toString()) target += "?" + safeSp.toString();
        }
        const cur = window.location.pathname + window.location.search;
        if (cur === target) return;
        // A new screen pushes a history entry; refining the same screen's filter
        // replaces in place (no dead Back step).
        if (window.location.pathname !== SCREEN_PATH[screen]) window.history.pushState({ wf: "screen" }, "", target);
        else window.history.replaceState({ ...window.history.state, wf: "screen" }, "", target);
      } else if (prev && SCREEN_PATH[prev] && PATH_SCREEN[window.location.pathname]) {
        // Left a standalone screen for the feed/detail -> restore "/".
        window.history.pushState({ wf: "screen" }, "", "/");
      }
    } catch (e) {}
    try {
      const titles = {
        events: "Events near you · Wayfind",
        coupons: "Local coupons & deals · Wayfind",
        map: "Map · Wayfind",
      };
      document.title = titles[screen] || "Things to Do in Florida | AI Local Decision Engine";
    } catch (e) {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, eventDate, eventCat, mapSearch, locName, cat, sub, mapUrlLens, mapUrlPlaceId]);

  // Back/Forward traverse the entries the effect above creates. The detail
  // sheet has its own popstate contract ({wf:"detail"} entries) — this
  // handler only reconciles the SCREEN with the pathname, which is a no-op
  // while a detail entry pops (pathname unchanged).
  useEffect(() => {
    const onPop = () => {
      try {
        // Closing a detail sheet reveals the still-mounted screen. Its live
        // filters and search center are newer than a saved history snapshot.
        // Only bypass restoration for the exact entry beneath that sheet;
        // real screen traversal must still restore its destination position.
        if (detailReturnEntryRef.current && window.history.state?.__wfPositionKey === detailReturnEntryRef.current) {
          activeEntryKey.current = detailReturnEntryRef.current;
          return;
        }
        const p = window.location.pathname;
        if (activeEntryKey.current) positionWriter.current?.(activeEntryKey.current);
        const key = window.history.state?.__wfPositionKey;
        activeEntryKey.current = key;
        if (key) {
          const saved = JSON.parse(sessionStorage.getItem("wf_pos_entry_" + key) || "null");
          if (saved && Date.now() - saved.ts <= 30 * 60000 && applyPosition(saved)) return;
        }
        const scr = PATH_SCREEN[p];
        if (scr === "events") {
          const sp = new URLSearchParams(window.location.search);
          const d = sp.get("date") || "";
          setEventDate(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "all");
          setEventCat((sp.get("cat") || "auto").slice(0, 24));
          setScreen("events");
        } else if (scr) {
          setScreen(scr); // Back/Forward onto /map, /coupons, /favorites, /itinerary
        } else if (p === "/" && prevScreenRef.current && SCREEN_PATH[prevScreenRef.current]) {
          setScreen("suggested"); // popped back to the feed from any standalone screen
        }
      } catch (e) {}
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PROTECTED (check-cards.mjs): themed-sheet lists for revenue cards fetch
  // their own wide-radius results and never depend on the local food pool.
  useEffect(() => {
    const hd = hookDetail;
    if (!hd || !hd.fetchKey || hd.places || !center) return;
    const exp = EXPERIENCES[hd.fetchKey];
    if (!exp) return;
    let cancelled = false;
    (async () => {
      try {
        // v6.11 — "Stay Tonight" reads Wayfind's OWNED lodging-only list FIRST,
        // ranked by distance from the user: only real bookable hotels (no 55+/
        // residential leak, stripped at ingest), and thin markets like Parrish
        // borrow the nearest real hotels (Ellenton/Bradenton) instead of showing
        // "0 / not enough data". Booking is monetized by the existing Stay22 CTA.
        // Falls through to the legacy live search only if the owned list is empty.
        if ((hd.fetchKey || hd.theme) === "stays") {
          try {
            const cityQ = locName ? String(locName).split(",")[0].trim() : "";
            const hr = await fetch(`/api/hotels?lat=${center.lat}&lng=${center.lng}&city=${encodeURIComponent(cityQ)}&limit=40`);
            const hj = await hr.json();
            if (hj && Array.isArray(hj.hotels) && hj.hotels.length) {
              const hotels = hj.hotels.slice(0, 20);
              if (!cancelled) {
                setHookDetail((cur) => (cur && cur.id === hd.id && !cur.places) ? { ...cur, places: hotels } : cur);
                // Owned hotels carry Wayfind copy — seed blurbs directly, no
                // generator/Google call needed for these.
                setBlurbs((prev) => { const m = { ...prev }; hotels.forEach((h) => { if (h.blurb) m[h.id] = h.blurb; }); return m; });
                try { loadOffers(hotels); } catch (e) {}
              }
              return;
            }
          } catch (e) {}
        }
        const _rad = hd.radiusOverride || 110000;
        const _kw = ((exp.keyword || "") + (hd.extraKeyword ? " " + hd.extraKeyword : "")).trim();
        // v6.52 (Seasonal Picks): a sheet's experience MAY declare `queries` —
        // the same {cat,keyword}[] (or time/season-aware function) shape the
        // legacy moment screen already supports for `outdoors`, `datenight`,
        // etc. — instead of one blended cat+keyword string. Absent for every
        // pre-existing key, so this changes nothing for them.
        const _qs = typeof exp.queries === "function" ? exp.queries() : exp.queries;
        let raw;
        if (_qs && _qs.length) {
          const _b = await Promise.all(_qs.map((qd) => searchPlaces(qd.cat || exp.cat || "attractions", "all", { lat: center.lat, lng: center.lng }, _rad, "all", ((qd.keyword || "") + (hd.extraKeyword ? " " + hd.extraKeyword : "")).trim()).catch(() => [])));
          raw = dedupePlaces(_b.flat().filter(Boolean), true);
        } else {
          raw = await searchPlaces(exp.cat || "attractions", "all", { lat: center.lat, lng: center.lng }, _rad, "all", _kw);
        }
        // v6.52: an experience MAY also declare a bounded context boost — same
        // exp.boost(place) shape the legacy moment screen honors via
        // _ctxBoost (e.g. outdoors' weather boost). Absent for every
        // pre-existing key, so `_ctxBoost` is 0 and sortFit is unchanged for
        // them; Seasonal Picks is the first sheet-path experience to use it.
        const _ctxBoost = (p) => { try { return exp.boost ? exp.boost(p) : 0; } catch (e) { return 0; } };
        const sortFit = (arr) => arr.slice().sort(byPlaceScore((p) => ({ quality: p.wfScore, unratedBase: UNRATED_LAST, featured: featuredBoost(p), contextBoost: _ctxBoost(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 })));
        // 2026-08-08: same decoration as the vibe screen above — the signal
        // attaches before sortFit runs so rank and disclosure agree.
        try { await attachTrendSignals(raw, { events: (foryouEvents && foryouEvents.length ? foryouEvents : events) || [] }); } catch (e) {}
        let results;
        if (exp.filter) {
          const passed = raw.filter(exp.filter);
          if (passed.length >= 5) results = sortFit(passed);
          else { const ids = new Set(passed.map((p) => p.id)); results = [...sortFit(passed), ...sortFit(raw.filter((p) => !ids.has(p.id)))]; }
        } else results = sortFit(raw);
        if (hd.priceMax != null) results = results.filter((p) => { const pl = p.price_level ?? p.priceLevel; return pl == null || pl <= hd.priceMax; });
        if (hd.openNowOnly) results = results.filter((p) => p.openNow !== false);
        if (hd.indoorOnly) results = results.filter((p) => { try { return Ranking.venueLean(p).lean === "indoor"; } catch (e) { return true; } });
        if ((hd.fetchKey || hd.theme) === "stays") results = results.filter(isTrueLodging);
        results = results.slice(0, 20);
        if (!cancelled) { setHookDetail((cur) => (cur && cur.id === hd.id && !cur.places) ? { ...cur, places: results } : cur); loadBlurbs(results); }
      } catch (e) {
        if (!cancelled) setHookDetail((cur) => (cur && cur.id === hd.id && !cur.places) ? { ...cur, places: [] } : cur);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hookDetail && hookDetail.id, hookDetail && hookDetail.fetchKey, hookDetail && hookDetail.places ? 1 : 0, center, locName]);

  // Surprise Me: an honest curator. Picks one standout for right now using the
  // signals we actually have: time of day, open status, distance, review quality.
  useEffect(() => {
    if (screen !== "surprise" || !center) return;
    if (diceRouteRef.current) { diceRouteRef.current = false; setSurpriseLoading(false); return; }
    let cancelled = false;
    (async () => {
      setSurpriseLoading(true);
      const h = siteHourFloat();
      let scat = "food";
      let skeyword = "";
      if (h < 11) skeyword = "breakfast";
      else if (h >= 21) scat = "nightlife";
      else if (h >= 17) skeyword = "dinner";
      try {
        const results = await searchPlaces(scat, "all", { lat: center.lat, lng: center.lng }, DEFAULT_RADIUS_M, "all", skeyword);
        if (!cancelled) {
          const pick = pickSurprise(results);
          setSurprisePool(results);
          setSurprisePick(pick);
          loadBlurbs(results.slice(0, 6));
          // The reason THIS place, right now. The route needs >=3 candidates to
          // reason over, so it gets the pool and we keep only the line for the
          // pick we actually show. Fail-soft and non-blocking: the screen never
          // waits on the model, and a miss just leaves the block absent.
          setSurpriseWhy(null);
          if (pick && results.length >= 3) {
            (async () => {
              try {
                const _n = nowContext({ lat: center.lat, lng: center.lng, city: locName, weather });
                const r = await fetch("/api/moment/picks", {
                  method: "POST", headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    intent: scat === "nightlife" ? "nightout" : "eatnow",
                    city: (locName || "").split(",")[0],
                    wx: _n.weather.known ? ((_n.weather.condition || (_n.weather.isWet ? "wet" : "clear")) + "-" + Math.round(_n.weather.tempF ?? 0)) : "",
                    tb: _n.dayName.slice(0, 3).toLowerCase() + "-" + _n.timeBucket,
                    candidates: results.slice(0, 12).map((x) => ({ id: x.id, name: x.name, rating: x.rating, reviews: x.reviews, distMi: x.distMi })),
                  }),
                });
                const j = r.ok ? await r.json() : null;
                const mine = j && Array.isArray(j.picks) ? j.picks.find((x) => x && x.id === pick.id) : null;
                if (!cancelled && mine && mine.why) setSurpriseWhy(mine.why);
              } catch (e) {}
            })();
          }
        }
      } catch {
        if (!cancelled) { setSurprisePool([]); setSurprisePick(null); setSurpriseWhy(null); }
      } finally {
        if (!cancelled) setSurpriseLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center]);

  // Outcome loop: the pick is already on screen. The beacon does not block it.
  useEffect(() => {
    if (screen !== "surprise" || !surprisePick || !surprisePick.id) return undefined;
    let recId = "";
    try {
      if (!readOutcomeLoopEnabled({ posthog: window.posthog, search: window.location.search, hostname: window.location.hostname })) return undefined;
      recId = mintRecId();
      surprisePick._recId = recId;
    } catch (e) { return undefined; }
    const itemId = surprisePick.id;
    import("../lib/outcomeLoopClient.js").then((m) => {
      try {
        m.sendImpressions({
          surface: "surprise",
          recId,
          context: { source: "surprise" },
          items: [{ item_type: "place", item_id: itemId, rank: 1 }],
        }, { enabled: true });
      } catch (e) {}
    }).catch(() => {});
    return undefined;
  }, [screen, surprisePick]);



  // v6.92 (owner, 2026-08-02): "i want to feature all of the cards that has a
  // link to an influencer video inside of the trending near you" — a
  // dedicated hero-rail slide for EVERY nearby place with a real, verified
  // creator video (any platform/creator, not just Cindy/TikTok), separate
  // from (and never replacing) the real-popularity buzzPick slide above. Not
  // a day-rotated single winner — every qualifying place gets its own card,
  // swipeable in the SAME rail the Trending slide already lives in, so
  // nothing new is added to the page outside that rail. Sourced from the
  // already-loaded nearby pool (creatorVideosFor() needs name/city, which the
  // wf_buzz_picks RPC rows don't carry).
  //
  // v9 (2026-09-02, WO9 bundle fix) — videoHeroPlaces, socialFindRegions,
  // socialFindByCity and socialFindStats MOVED into
  // app/components/sheets/SocialFind.js, which is the ONLY place any of them
  // are read (confirmed: grep found no other consumer — the v8 hero-deck
  // removal took the last eager renderer of any of this with it, same
  // deadness as the videoPlaces removal above). All four called
  // lib/creatorVideos.js functions that need the FULL curated registry
  // (video urls included, for the sheet's link-outs) — computing them here,
  // on every homepage render, forced that whole ~56KB-gz file into the eager
  // "/" bundle for a sheet that opens on a tap and was already
  // next/dynamic(ssr:false). Same functions, same inputs (screen/center/
  // suggested/places/locName, all already flow through ctx), same output —
  // only WHEN they run changed: now inside the sheet, only when it mounts.



  // The homepage affiliate activity rail is a compact ranked window, not a
  // random singleton. The endpoint ranks the owned catalogue; the pure client
  // gate re-ranks defensively, removes duplicate/dead identities and keeps the
  // top 30. Requesting 60 leaves enough headroom for that validation.
  useEffect(() => {
    if (screen !== "suggested" || !center) return;
    let cancelled = false;
    const key = String(center.lat) + "," + String(center.lng);
    if (homeAffiliateCenter.current !== key) {
      homeAffiliateCenter.current = key;
      setHomeAffiliateItems([]);
    }
    (async () => {
      try {
        const q = new URLSearchParams({
          lat: String(center.lat), lng: String(center.lng),
          mi: String(HOME_AFFILIATE_ACTIVITY_RADIUS_MI), cat: "all",
          limit: String(HOME_AFFILIATE_ACTIVITY_FETCH_LIMIT), page: "0",
        });
        const r = await fetch("/api/experiences?" + q.toString());
        const j = r.ok ? await r.json() : null;
        const next = homeAffiliateActivities(j?.items);
        if (!cancelled && next.length) setHomeAffiliateItems(next);
      } catch (e) { /* keep whatever is already on screen — see the note above */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center]);

  // Live local weather from the free, keyless Open-Meteo API. Drives the
  // greeting chip and nudges the Suggested feed. Fails soft to no weather.
  useEffect(() => {
    if (!center) return;
    let cancelled = false;
    weatherRequestedAt.current = Date.now();
    (async () => {
      try {
        const r = await fetch(`/api/weather?lat=${center.lat}&lng=${center.lng}`);
        const d = await r.json();
        let cur = d && d.current ? d.current : null;
        if (!cur && d && d.hourly && d.hourly.time && d.hourly.time.length) { const _h = d.hourly; cur = { temperature_2m: _h.temperature_2m && _h.temperature_2m[0], apparent_temperature: _h.apparent_temperature && _h.apparent_temperature[0], weather_code: _h.weather_code && _h.weather_code[0], relative_humidity_2m: null, wind_speed_10m: null, dew_point_2m: null }; }
        const day = d && d.daily ? d.daily : null;
        if (cur && !cancelled) {
          const w = weatherFromCode(cur.weather_code);
          let sunset = null, sunsetMs = null, sunriseMs = null, updated = null;
          try { if (day && day.sunset && day.sunset[0]) { const sd = new Date(day.sunset[0]); sunset = sd.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); sunsetMs = sd.getTime(); } } catch {}
          try { if (day && day.sunrise && day.sunrise[0]) sunriseMs = new Date(day.sunrise[0]).getTime(); } catch {}
          try { updated = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch {}
          setWeather({
            originLat: Number(center.lat),
            originLng: Number(center.lng),
            observedAt: Number.isFinite(d?.current?.temperature_2m) && Number.isInteger(d.current.weather_code)
              ? Date.now() : null,
            temp: Math.round(cur.temperature_2m),
            feels: cur.apparent_temperature != null ? Math.round(cur.apparent_temperature) : null,
            humidity: cur.relative_humidity_2m != null ? Math.round(cur.relative_humidity_2m) : null,
            wind: cur.wind_speed_10m != null ? Math.round(cur.wind_speed_10m) : null,
            dew: cur.dew_point_2m != null ? Math.round(cur.dew_point_2m) : null,
            hi: day && day.temperature_2m_max ? Math.round(day.temperature_2m_max[0]) : null,
            lo: day && day.temperature_2m_min ? Math.round(day.temperature_2m_min[0]) : null,
            rain: day && day.precipitation_probability_max ? day.precipitation_probability_max[0] : null,
            uv: day && day.uv_index_max ? Math.round(day.uv_index_max[0]) : null,
            sunset, sunsetMs, sunriseMs, updated,
            icon: w.icon, img: w.img, label: w.label, warm: w.warm, wet: w.wet,
            // v6.97: the raw Open-Meteo code rides along so nowContext's
            // WET_CODES/SEVERE_CODES read the LIVE condition (storm warning,
            // active rain) instead of only the daily rain%% — the wet/code
            // drop meant a storm could rank beaches with "clear" copy.
            code: cur.weather_code != null ? Number(cur.weather_code) : null,
            hourly: (() => {
              try {
                const h = d.hourly; if (!h || !h.time) return [];
                const now = Date.now(); const out = [];
                for (let i = 0; i < h.time.length; i++) {
                  const t = new Date(h.time[i]).getTime();
                  if (t < now - 3600000) continue;
                  out.push({ ms: t, feels: h.apparent_temperature != null ? Math.round(h.apparent_temperature[i]) : Math.round(h.temperature_2m[i]), code: h.weather_code[i], day: h.is_day ? !!h.is_day[i] : true });
                }
                return out.filter((_, i) => i % 3 === 0).slice(0, 7);
              } catch (e) { return []; }
            })(),
          });
          // Only a wet/dry VERDICT flip rebuilds the Suggested feed (see wetRef).
          if (!cancelled && !!w.wet !== wetRef.current) { wetRef.current = !!w.wet; setWetTick((t) => t + 1); }
        }
      } catch { if (!cancelled) setWeather(null); }
    })();
    return () => { cancelled = true; };
  }, [center, weatherRevision]);

  // Suggested for Me: one intelligent feed that blends categories using the
  // signals we honestly have now: time of day, today's weather, and what you
  // have saved. It gets smarter as more signals come online.
  useEffect(() => {
    if (screen !== "suggested" || !center) return;
    let cancelled = false;
    (async () => {
      setSuggestedLoading(true);
      try {
        const h = siteHourFloat();
        const wet = wetRef.current; // ref, not state — resolving weather must not double-bill the feed
        // Serve a recent cached feed for this area + time so we do not re-bill
        // Google every time the user returns to Home or nudges a filter.
        const bucket = h < 11 ? "m" : h < 16 ? "l" : h < 21 ? "d" : "n";
        const ckey = `wf_sug_${center.lat.toFixed(3)}_${center.lng.toFixed(3)}_${bucket}_${intent || "none"}_${wet ? "wet" : "dry"}`;
        try {
          const raw = localStorage.getItem(ckey);
          if (raw) {
            const obj = JSON.parse(raw);
            if (obj && obj.ts && Date.now() - obj.ts < 45 * 60 * 1000 && Array.isArray(obj.places) && obj.places.length) {
              if (!cancelled) { setSuggested(obj.places); loadBlurbs(obj.places.slice(0, 8)); }
              return;
            }
          }
        } catch {}
        let plans;
        const intentDef = intent ? INTENTS.find((x) => x.id === intent) : null;
        if (intentDef) plans = intentDef.plans.slice();
        else if (h < 11) plans = [
          { cat: "food", kw: "breakfast" },
          { cat: "food", kw: "coffee" },
          { cat: "attractions", kw: "park" },
          { cat: "attractions", kw: "things to do" },
        ];
        else if (h < 16) plans = [
          { cat: "food", kw: "lunch" },
          { cat: "food", kw: "" },
          { cat: "attractions", kw: "things to do" },
          { cat: "attractions", kw: "park" },
          { cat: "nightlife", kw: "brewery" },
          { cat: "shopping", kw: "" },
        ];
        else if (h < 21) plans = [
          { cat: "food", kw: "dinner" },
          { cat: "food", kw: "" },
          { cat: "nightlife", kw: "cocktail bar" },
          { cat: "nightlife", kw: "rooftop bar" },
          { cat: "attractions", kw: "live music" },
          { cat: "attractions", kw: "things to do" },
        ];
        else plans = [
          { cat: "food", kw: "late night" },
          { cat: "nightlife", kw: "night club" },
          { cat: "nightlife", kw: "bar" },
          { cat: "nightlife", kw: "rooftop bar" },
          { cat: "food", kw: "" },
        ];
        if (wet) plans = plans.filter((p) => { const k = p.kw || ""; return !(k.includes("park") || k.includes("rooftop") || k.includes("outdoor")); });
        plans = plans.slice(0, 3); // cap parallel Google searches per load to control cost
        const results = await Promise.all(plans.map((pl) =>
          searchPlaces(pl.cat, "all", { lat: center.lat, lng: center.lng }, 32000, "all", pl.kw).catch(() => [])
        ));
        const seen = new Set();
        const buckets = [];
        results.forEach((res) => {
          const arr = (res || []).slice().sort((a, b) => (b.wfScore || 0) - (a.wfScore || 0));
          const picked = [];
          for (const rr of arr) { if (rr && rr.id && !seen.has(rr.id)) { seen.add(rr.id); picked.push(rr); if (picked.length >= 6) break; } }
          if (picked.length) buckets.push(picked);
        });
        let merged = [];
        let ri = 0;
        while (merged.length < 30) {
          let added = false;
          for (const b of buckets) { if (b[ri]) { merged.push(b[ri]); added = true; } }
          if (!added) break;
          ri++;
        }
        merged = merged.slice(0, 24);
        try { localStorage.setItem(ckey, JSON.stringify({ ts: Date.now(), places: merged })); } catch {}
        if (!cancelled) { setSuggested(merged); loadBlurbs(merged.slice(0, 8)); }
      } catch {
        if (!cancelled) setSuggested([]);
      } finally {
        if (!cancelled) setSuggestedLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center, wetTick, intent]);

  // v1.1: fetch a small "things to do" set for the home area so the Top 10 things
  // to do card shows real attractions, not the food feed. Cached ~24h per area,
  // so it costs roughly one Google search per area per day.
  useEffect(() => {
    if (screen !== "suggested" || !center) return;
    let cancelled = false;
    (async () => {
      try {
        const ckey = `wf_todo_${center.lat.toFixed(3)}_${center.lng.toFixed(3)}`;
        try {
          const raw = localStorage.getItem(ckey);
          if (raw) {
            const obj = JSON.parse(raw);
            if (obj && obj.ts && Date.now() - obj.ts < 24 * 60 * 60 * 1000 && Array.isArray(obj.places)) {
              if (!cancelled) setHomeTodo(obj.places);
              return;
            }
          }
        } catch {}
        let res = [];
        try { res = await searchPlaces("attractions", "all", { lat: center.lat, lng: center.lng }, 32000, "all"); } catch {}
        const arr = Array.isArray(res) ? res : [];
        try { localStorage.setItem(ckey, JSON.stringify({ ts: Date.now(), places: arr })); } catch {}
        if (!cancelled) setHomeTodo(arr);
      } catch {
        if (!cancelled) setHomeTodo([]);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center]);

  // v1.3: make the browser/Safari back button (and swipe-back) close the detail
  // sheet instead of leaving the app. Push one history entry when it opens; all
  // close paths call history.back(), which fires popstate and closes it cleanly.
  useEffect(() => {
    if (!detail) return;
    // Same path is kept (including /p/{id}). Back closes the overlay; the
    // address bar does not collapse to "/".
    detailReturnEntryRef.current = positionEntryKey();
    window.history.pushState({ wf: "detail" }, "");
    const onPop = () => {
      setDetail(null);
      // v8.14 / v8.28: first close leaves /p/{id} when the reader came from
      // a same-origin surface (rail, homepage, guide). Consumed once.
      if (placeRouteReturnRef.current) {
        placeRouteReturnRef.current = false;
        try { window.history.back(); } catch (e) {}
      } else if (placeActionHomeRef.current) {
        placeActionHomeRef.current = false;
        try { window.history.replaceState({}, "", "/"); } catch (e) {}
      }
    };
    window.addEventListener("popstate", onPop);
    return () => {
      detailReturnEntryRef.current = null;
      window.removeEventListener("popstate", onPop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!detail]);

  // 2026-09-28 (owner: "the navigation of it is kind of weird"): the phone's
  // Back button closes an open category instead of leaving Wayfind.
  // The tab row's pressed tab + sub-tray (navOpenCat) is separate state from
  // the open category. Every close path — in-app ‹ Back, the Home tab, the
  // phone's Back — must release it too, or the tab stays highlighted and the
  // next tap on it reads as "deselect": tapping Food after Back did nothing
  // (verified in a real browser, 2026-09-28).
  useEffect(() => { if (!browseCat) setNavOpenCat(null); }, [browseCat]);
  const browseOpenRef = useRef(false);
  browseOpenRef.current = !!browseCat;
  // lib/browseHistory.js holds the three rules (one entry per visit; Back
  // under a detail sheet keeps the category; in-app close steps over our
  // entry) and is exercised against a simulated history stack by
  // scripts/test-browse-back.mjs.
  useEffect(() => {
    if (!browseCat) return undefined;
    return openBrowseHistory(window, { isOpen: () => browseOpenRef.current, close: () => closeBrowse() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!browseCat]);

  // v6.93 — same back-button/swipe-back close behavior for the Social Media
  // Find sheet as the detail sheet above.
  useEffect(() => {
    if (!socialFind) return;
    window.history.pushState({ wf: "socialFind" }, "");
    const onPop = () => setSocialFind(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!socialFind]);

  // v1.3: load the grounded dish/tip insight as soon as a place opens (once its
  // reviews are in), so "What to order" shows up top, not only after expanding.
  useEffect(() => {
    if (detail && !detail._event && detailExtra) { try { loadFullInsight(detail, detailExtra); } catch (e) {} }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail && detail.id, detailExtra]);

  // When the searched location changes, drop the AI hooks built for the previous
  // place so the home cards never keep recommending where you used to be. They
  // fall back to fresh generateHooks() until new AI hooks load for the new spot.
  useEffect(() => {
    setAiHooks(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center && center.lat, center && center.lng]);

  // Signature of the place set the hooks are grounded on. Changes whenever the
  // actual places change (a new location search), even if the count is the same,
  // so the AI hook fetch re-runs for the new spot instead of keeping stale cards.
  const hookSrcSig = hookSourceSignature(((suggested && suggested.length > 0 ? suggested : places) || []).filter(Boolean).slice(0, 20).map((p) => p && p.id));

  // Fetch AI-generated hooks once the place list has settled. A streaming
  // result set used to refire this on every new id. The signature is sorted,
  // the fetch waits 800ms, and a newer list aborts the request in flight.
  useEffect(() => {
    const src = (suggested && suggested.length > 0 ? suggested : places).filter(Boolean);
    if (src.length < 3) return undefined;
    const _tb = bucketForHour(siteHourFloat()).charAt(0);
    const _hkey = "wf_hooks_v1_" + _tb + "_" + hookSrcSig;
    try { const raw = localStorage.getItem(_hkey); if (raw) { const o = JSON.parse(raw); if (o && o.t && Date.now() - o.t < 3 * 3600 * 1000 && Array.isArray(o.v) && o.v.length) { setAiHooks(o.v); return undefined; } } } catch (e) {}
    const HOOK_FETCH_SETTLE_MS = 800;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      (async () => {
        try {
          const res = await fetch("/api/hooks", {
            method: "POST",
            signal: controller.signal,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              places: src.slice(0, 20).map((p) => ({ id: p.id, name: p.name, rating: p.rating, reviews: p.reviews, distMi: p.distMi, openNow: p.openNow, price: p.price, type: p.type })),
              locName, hour: siteHourFloat(),
              weather: weather ? { temp: weather.temp, label: weather.label } : null,
              signals: signals.slice(0, 50),
            }),
          });
          const data = await res.json();
          if (!controller.signal.aborted && data.hooks && data.hooks.length > 0) { const _nh = data.hooks.map(normalizeHook); setAiHooks(_nh); try { localStorage.setItem(_hkey, JSON.stringify({ t: Date.now(), v: _nh })); } catch (e) {} }
        } catch { /* abort or network: keep the static hooks */ }
      })();
    }, HOOK_FETCH_SETTLE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hookSrcSig]);

  // Lightweight events strip for the For You screen. Fail-soft: any error just
  // hides the strip and never blocks the picks.
  useEffect(() => {
    if (screen !== "suggested" || !center) return;
    setForyouEventsFailed(false);
    setForyouEvents(null);
    // #219 primer consume: an inline script in app/layout.js starts this exact
    // fetch BEFORE hydration, using the SAME wf_center -> DEFAULT_CENTER
    // resolution this client uses — so on the common path the response is
    // already in flight ~2-3s before this effect can even run. VALUE-matched to
    // the live center and one-shot: any mismatch (URL center, geolocation moved,
    // a city switch) falls through to a normal fetch. The primer is only ever a
    // head start, never wrong content — which is what the reverted #218 seed
    // got wrong (it painted DEFAULT_CENTER events, then swapped).
    const _prime = (typeof window !== "undefined" && window.__wfEvPrime) || null;
    if (_prime) { try { delete window.__wfEvPrime; } catch (e) {} }
    const _primeOk = !!(_prime && _prime.p && Math.abs(_prime.lat - center.lat) < 5e-4 && Math.abs(_prime.lng - center.lng) < 5e-4);
    let cancelled = false;
    (async () => {
      try {
        const settled = await settleLoad(async () => _primeOk
          ? await _prime.p
          : await fetch("/api/events?lat=" + center.lat.toFixed(2) + "&lng=" + center.lng.toFixed(2) + "&radius=25&city=" + encodeURIComponent(locName || "")).then((r) => (r.ok ? r.json() : null))); // GET = CDN-cacheable (2dp — the server cache key's own granularity)
        const data = settled.ok ? settled.data : null;
        if (!Array.isArray(data?.events)) { if (!cancelled) { setForyouEvents([]); setForyouEventsFailed(true); } return; }
        const evs = ((data && data.events) || []).filter((e) => e && e.dest);
        if (!cancelled) {
          // v6.42 (owner, PERMANENT): the front page NEVER shows civic/community
          // programs — ticketed categories only (lib/frontEvents; locked by
          // scripts/test-front-events.mjs). They still live on the Events tab
          // under "Local events". Keep the full pool for intent-specific rails.
          setForyouEvents(frontPageEvents(evs, eventBucket).usable);
          setLibraryEvents(evs.filter((e) => e.civic).slice(0, 6));
        }
      } catch { if (!cancelled) { setForyouEvents([]); setForyouEventsFailed(true); setLibraryEvents([]); } }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center]);

  // When the opened place is a beach, pull live wind + wave conditions (plus
  // water quality/red tide/popularity — see loadBeachConditions). Gated only
  // on isBeach, not on lat/lng: the DB-keyed signals (water quality,
  // popularity) still work by place_id alone when coordinates aren't present.
  useEffect(() => {
    if (!detail || !isBeach(detail)) { setBeachCond(null); setBeachCondLoading(false); return; }
    let cancelled = false;
    setBeachCond(null);
    setBeachCondLoading(true);
    (async () => {
      const c = await loadBeachConditions(detail);
      if (!cancelled) { setBeachCond(c); setBeachCondLoading(false); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, supabaseReady]);

  function cancelMainSearch() {
    const request = ++suggestionRequestRef.current;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    mainSearchAbortRef.current?.abort();
    mainSearchAttemptRef.current?.finish("superseded", { reason: "new_query" });
    mainSearchAttemptRef.current = null;
    setSearchBusy(false);
    return request;
  }

  function onQueryChange(v) {
    cancelMainSearch();
    setSearchFeedback("");
    setSearchRecovery(false);
    setSearchMissing(false);
    setSearchRecoveryNear("");
    setCityTransition(null);
    setQuery(v);
    // INP 2026-10-27: the typed text paints first (setQuery above); the suggestion
    // list is derived work, so it renders as a transition and never blocks a keystroke.
    startTransition(() => { setSuggestions(localCitySuggestions(v)); });
    if (!v || v.trim().length < 2) return;
    debounceRef.current = setTimeout(() => fetchSuggestions(v.trim()), 250);
  }

  function clearCatalogSearchUrl() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("facet") && !url.searchParams.has("similar")) return;
    for (const name of ["q", "near", "facet", "similar"]) url.searchParams.delete(name);
    window.history.replaceState(window.history.state, "", url);
  }

  function clearSearch() {
    clearCatalogSearchUrl();
    onQueryChange("");
    setSugIdx(-1);
    setScopeOpen(false);
    setMapSearch(null);
    searchInputRef.current?.focus({ preventScroll: true });
  }

  // Main search reads only the existing Wayfind library. This deadline and
  // generation check apply to both typing and submission, with no paid retry.
  async function mainSearchJson(url) {
    mainSearchAbortRef.current?.abort();
    const controller = new AbortController();
    mainSearchAbortRef.current = controller;
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("search_unavailable");
      return await response.json();
    } finally {
      clearTimeout(timer);
      if (mainSearchAbortRef.current === controller) mainSearchAbortRef.current = null;
    }
  }

  function isSafeSearchHref(href) {
    return typeof href === "string" && href.charAt(0) === "/" && href.charAt(1) !== "/" && !href.includes("\\") && href.length <= 240;
  }

  async function ownedSearch(q, searchCenter, catalog, near) {
    const params = new URLSearchParams({ q });
    if (catalog) {
      for (const facet of catalog.facets || []) params.append("facet", facet);
      if (catalog.similar) params.set("similar", catalog.similar);
      if (near) params.set("near", near);
    }
    if (searchCenter && Number.isFinite(searchCenter.lat) && Number.isFinite(searchCenter.lng)) {
      params.set("lat", String(searchCenter.lat));
      params.set("lng", String(searchCenter.lng));
    }
    const data = await mainSearchJson("/api/search?" + params.toString());
    if (!data || !["ok", "empty", "unavailable"].includes(data.status) || !Array.isArray(data.places)) throw new Error("invalid_search_response");
    const places = data.places.map((row) => {
      const place = normalizeSearchPlace(row);
      if (!place) return null;
      const distance = Number.isFinite(place._searchDistanceMi) ? `${place._searchDistanceMi.toFixed(1)} mi from search area` : "Place in Wayfind";
      return { kind: "place", placeId: place.id, text: place.name, secondary: place.address || distance, place, exactMatch: row.exactMatch === true };
    }).filter(Boolean);
    const library = (Array.isArray(data.results) ? data.results : []).map((row) => {
      if (!row || !isSafeSearchHref(row.href) || !["event", "guide", "page", "coupon"].includes(row.kind)) return null;
      const text = String(row.title || "").trim();
      if (!text) return null;
      return { kind: row.kind, text, secondary: String(row.secondary || row.kind), href: row.href, lead: row.lead === true };
    }).filter(Boolean);
    const matches = [...library.filter((row) => row.lead), ...places, ...library.filter((row) => !row.lead)].slice(0, 8);
    const cards = (Array.isArray(data.cards) ? data.cards : []).map((row) => {
      if (!row || !row.id || typeof row.name !== "string" || !row.name.trim()) return null;
      const lat = row.lat == null || row.lat === "" ? null : Number(row.lat);
      const lng = row.lng == null || row.lng === "" ? null : Number(row.lng);
      const hasPoint = Number.isFinite(lat) && Number.isFinite(lng);
      const rating = Number(row.rating);
      const reviews = Number(row.reviews);
      const card = {
        id: String(row.id),
        name: row.name.trim(),
        lat: hasPoint ? lat : null,
        lng: hasPoint ? lng : null,
        rating: Number.isFinite(rating) && rating > 0 ? rating : null,
        reviews: Number.isFinite(reviews) && reviews > 0 ? reviews : 0,
        types: Array.isArray(row.types) ? row.types : [],
        primaryType: row.primaryType || null,
        tags: Array.isArray(row.tags) ? row.tags : [],
        distMi: Number.isFinite(Number(row.distMi)) ? Number(row.distMi) : null,
        address: typeof row.address === "string" ? row.address : "",
        href: isSafeSearchHref(row.href) ? row.href : null,
        kind: row.kind || "place",
        line: typeof row.line === "string" ? row.line : "",
        ...(row.experienceProfile ? { experienceProfile: row.experienceProfile } : {}),
        ...(row.photo ? { photo: row.photo } : {}),
        ...(row.kind === "guide" && row.photoAttr ? { photoAttr: row.photoAttr, photoAttrHref: row.photoAttrHref } : {}),
        ...(typeof data.city === "string" ? { _experienceMarket: data.city } : {}),
      };
      for (const k of [
        "event_id", "event_name", "place_id", "slug", "event_status", "start_date", "end_date", "start_time", "end_time",
        "timezone", "schedule_note", "venue_name", "seasonal", "_ownedHoursSource", "hoursState",
      ]) {
        if (typeof row[k] === "string" && row[k]) card[k] = row[k];
      }
      for (const k of ["overnight", "select_nights", "season_undated", "closing_unannounced", "approx", "is_free", "hoursVerified", "openNow"]) {
        if (typeof row[k] === "boolean") card[k] = row[k];
      }
      for (const k of ["occurrence_dates", "closed_dates", "canceled_dates"]) {
        if (Array.isArray(row[k]) && row[k].length) card[k] = row[k];
      }
      for (const k of ["recurring_schedule", "visit_schedule", "ownedHours", "oh", "regularOpeningHours"]) {
        if (row[k] && typeof row[k] === "object") card[k] = row[k];
      }
      if (row.utcOffset != null && row.utcOffset !== "" && Number.isFinite(Number(row.utcOffset))) card.utcOffset = Number(row.utcOffset);
      if ((typeof row.hoursAsOf === "number" && Number.isFinite(row.hoursAsOf)) || (typeof row.hoursAsOf === "string" && row.hoursAsOf)) card.hoursAsOf = row.hoursAsOf;
      if (searchEditorialCard(card)) return card;
      return hasPoint && cardComplete(card) ? card : null;
    }).filter(Boolean);
    if (data.status === "ok" && !matches.length && !cards.length) throw new Error("invalid_search_response");
    return { ...data, matches, cards };
  }

  function searchFailureMessage(result) {
    if (result?.reason === "unsupported_location") return "We’re not in that city yet. Try another, or take a look in Maps.";
    if (result?.status === "empty") return "Not on our curated list. Yet. Know something we should? Recommend it.";
    return "Search hit a snag. Give it another go, or try Maps.";
  }

  async function fetchSuggestions(q) {
    const request = ++suggestionRequestRef.current;
    const cities = localCitySuggestions(q);
    if (request !== suggestionRequestRef.current) return;
    // Cities stay in the dropdown so a reader can pick Parrish or Sarasota.
    // Place, event, and guide hits render as cards on the page from submitSearch.
    // INP 2026-10-27: debounced suggestion result lands as a transition so it
    // cannot interrupt typing.
    startTransition(() => { setSuggestions(cities.slice(0, 8)); });
    setSugIdx(-1);
    setSearchFeedback("");
    setSearchRecovery(false);
    setSearchMissing(false);
    setSearchBusy(false);
  }

  // A photo entry is either { name: "places/.../photos/..." } from the guarded
  // proxy (built into a URL through OUR OWN /api/photo route).
  function photoUrlFor(ph) {
    if (!ph) return null;
    if (ph.name) return "/api/photo?ref=" + encodeURIComponent(ph.name) + "&g=2&w=640";
    return ph._directUri || null;
  }

  // Fetches full Place Details for a suggestion through the guarded server
  // proxy. It normalizes to { id, location:{lat,lng}, displayName,
  // formattedAddress, types, rating, userRatingCount, photos:[{name}], priceLevel,
  // regularOpeningHours:{openNow}, businessStatus }.
  async function resolvePlaceDetails(placeId, kind, sessionToken) {
    const r = await fetch("/api/places/details", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ placeId, kind, sessionToken }),
    });
    if (!r.ok) throw new Error("details upstream " + r.status);
    const data = await r.json();
    if (!data.place) throw new Error("no place");
    return data.place;
  }

  function closeSearchLayers() {
    detailOpenRequestRef.current++;
    setDetail(null);
    setHookDetail(null);
    setMenuSheet(null);
  }

  function goToSearchCity(g, attempt) {
    manualRef.current = true;
    setCenter(g);
    setLocResolved(true);
    const name = g.name.split(",").slice(0, 2).join(",").trim();
    setLocName(name);
    setMapFocus({ lat: g.lat, lng: g.lng, ts: Date.now() });
    setMapSearch(null);
    setMapSearchOpen(false);
    setSearchMode(false);
    setSearchLabel("");
    setSearchFeed(null);
    setSearchFeedQuery("");
    setQuery("");
    setSuggestions([]);
    setSearchFeedback("");
    setSearchRecovery(false);
    setSearchMissing(false);
    closeSearchLayers();
    setScopeOpen(false);
    if (screen !== "map") setScreen("suggested");
    setCityTransition({ id: attempt.id, text: "Now exploring " + name });
    attempt.finish("city_changed", { status: "ok", count: 1, city: name, result_source: "owned-city" });
  }

  function openSearchPlace(place, attempt, context = "search", nearGeo = null) {
    if (!place || !place.id || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)) throw new Error("invalid_search_place");
    if (screen !== "map") {
      manualRef.current = true;
      setCenter({ lat: place.lat, lng: place.lng });
      setLocResolved(true);
      const placeCity = localityFromFormattedAddress(place.address);
      if (placeCity) setLocName(placeCity);
      else if (nearGeo && centerAgreesWithLabel(place, nearGeo.name)) setLocName(nearGeo.name.split(",").slice(0, 2).join(",").trim());
      else if (!centerAgreesWithLabel(place, locName)) setLocName("");
      setSearchMode(true);
    } else {
      setMapFocus({ lat: place.lat, lng: place.lng, ts: Date.now() });
      setMapPreview(place);
      setMapSearchOpen(false);
    }
    setQuery("");
    setSuggestions([]);
    setSearchFeedback("");
    setSearchRecovery(false);
    setSearchMissing(false);
    setCityTransition(null);
    setHookDetail(null);
    openDetail({ ...place, _searchId: attempt.id, _ownedSearchOnly: true }, context);
    attempt.finish("place_opened", { status: "ok", count: 1, place_id: place.id, result_source: context === "theme_park_search" ? "owned-theme-parks" : "owned-inventory" });
  }

  function pickSuggestion(item) {
    cancelMainSearch();
    const attempt = item._searchAttempt || createSearchAttempt(logEvent, query || item.text, { source: "suggestion" });
    mainSearchAttemptRef.current = attempt;
    setSugIdx(-1);
    try {
      if (item.kind === "area" && item.city) goToSearchCity(item.city, attempt);
      else if (item.kind === "place" && item.place) openSearchPlace(item.place, attempt, item.context || "search");
      else if ((item.kind === "event" || item.kind === "guide" || item.kind === "page" || item.kind === "coupon") && isSafeSearchHref(item.href)) {
        setQuery("");
        setSuggestions([]);
        setSearchFeedback("");
        setSearchRecovery(false);
        setSearchMissing(false);
        setSearchMode(false);
        attempt.finish("page_opened", { status: "ok", count: 1, kind: item.kind, result_source: "owned-library" });
        window.location.assign(item.href);
      }
      else throw new Error("invalid_search_selection");
    } catch {
      setSearchFeedback("Could not open that result. Please search again.");
      setSearchRecovery(true);
      attempt.finish("unavailable", { status: "unavailable", reason: "invalid_selection", count: 0 });
    } finally {
      setSearchBusy(false);
    }
  }

  // v7.17 — "Search this area" from the Map tab: re-anchor the discovery
  // engine at the panned-to coordinates. Same contract as jumpToArea: manual
  // flag so a GPS fix doesn't silently yank the center back, and the label is
  // honestly generic — we hold no reverse-geocoded name for arbitrary
  // coordinates and will not invent one (follow-up: reverse geocode is a
  // metered-spend decision).
  function searchMapArea(c) {
    if (!c || !isFinite(c.lat) || !isFinite(c.lng)) return;
    manualRef.current = true;
    setMapSearch(null);
    setCenter({ lat: c.lat, lng: c.lng });
    setLocResolved(true);
    setLocName("this map area");
    try { logEvent("map_search_area", null, {}); } catch (e) {}
  }

  // Coupons screen manual area pick (a covered metro's own center). Same contract
  // as searchMapArea/jumpToArea: manual flag so GPS never silently yanks it back,
  // label set with the coordinates so the wf_center writer persists a coherent,
  // timestamped pair (storedPinFresh rule).
  function pickCouponCenter(c) {
    if (!c || !isFinite(c.lat) || !isFinite(c.lng)) return;
    manualRef.current = true;
    setCenter({ lat: c.lat, lng: c.lng });
    setLocResolved(true);
    setLocName(String(c.label || ""));
    try { logEvent("coupons_area_pick", null, { area: String(c.label || "") }); } catch (e) {}
  }

  function jumpToArea(a) {
    manualRef.current = true;
    setSearchMode(false);
    setCenter({ lat: a.lat, lng: a.lng, name: a.name });
    setLocResolved(true);
    setLocName(a.name);
    setSearchRadius(a.radius || 24140);
    setQuery("");
    setSuggestions([]);
    try { if (scrollRef.current) scrollRef.current.scrollTo({ top: 0 }); } catch (e) {}
  }

  // 2026-11-02 (owner: "fix it", Command Center no-result alert). An empty
  // browse OUTSIDE coverage used to print "try another category / widen your
  // search / a bigger city nearby", promises nothing could keep: free mode
  // serves only owned Florida places, so 40 visitors in 15 days hit a dead end
  // (112 of 114 places_none). Offer Boo's own Florida city options instead
  // (booCoverage.js: one coverage law, one copy source). Shared by BOTH empty
  // states (the in-place home browse and the explore list). Nothing moves until
  // the reader taps; a tap is jumpToArea (manual pick, GPS never yanks it back).
  function renderCoverageGap() {
    const gap = feedGap;
    if (!gap) return null;
    return (
      <div data-coverage-gap="1" style={{ textAlign: "center", padding: "36px 20px 44px", color: C.muted, maxWidth: 460, margin: "0 auto" }}>
        <div style={{ display: "inline-flex", marginBottom: 10 }}><Critter size={46} /></div>
        <strong style={{ display: "block", color: C.light, fontSize: 17 }}>Wayfind hasn&apos;t reached {gap.area || "your area"} yet</strong>
        <span style={{ display: "block", fontSize: 13.5, lineHeight: 1.5, margin: "6px 0 18px" }}>Right now we cover Florida. Planning a trip? Pick a city to see what&apos;s good there.</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {gap.options.map((o, i) => (
            <button key={o.slug} type="button"
              onClick={() => { try { logEvent("coverage_city_jump", null, { city: o.slug, from_cell: gap.cell, cat }); } catch (e) {} jumpToArea({ name: o.label, lat: o.lat, lng: o.lng }); }}
              style={{ minHeight: 44, padding: "10px 16px", borderRadius: 999, border: i === 0 ? "none" : `1px solid ${C.border}`, background: i === 0 ? C.accent : C.card, color: i === 0 ? "#fff" : C.text, fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
              {o.text}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Boo's "Explore <city>" buttons for visitors outside coverage. Same contract
  // as jumpToArea (manual pick, GPS never yanks it back); the event is
  // same-page only, and the payload is checked before it moves anything.
  const jumpToAreaRef = useRef(jumpToArea);
  jumpToAreaRef.current = jumpToArea;
  useEffect(() => {
    const on = (e) => {
      const d = e && e.detail;
      if (!d || typeof d.name !== "string" || !d.name || d.name.length > 80) return;
      const lat = Number(d.lat), lng = Number(d.lng);
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
      d.handled = true;
      jumpToAreaRef.current({ name: d.name, lat, lng });
      setSearchFeedback("");
      setSearchRecovery(false);
      setSearchMissing(false);
      setScreen("suggested");
      try { logEvent("boo_city_jump", null, { city: d.name }); } catch (e2) {}
    };
    window.addEventListener("wf:jump-city", on);
    return () => window.removeEventListener("wf:jump-city", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearSearchedLocation() {
    requestedCurrentLocationRef.current = true;
    manualRef.current = false; try { localStorage.removeItem("wf_center"); } catch (e) {}
    // v8.46 — BOTH HALVES OR NEITHER. `setLocName("")` was unconditional while
    // the recenter was guarded on having a device fix, so with no fix yet the
    // ranking stayed pinned to the city the reader had searched while the
    // chrome went blank — the app quietly claiming no location while serving
    // one. Clearing the label is only honest once the coordinates have actually
    // left that city.
    if (deviceLoc && isFinite(deviceLoc.lat)) {
      setCenter({ lat: deviceLoc.lat, lng: deviceLoc.lng });
      setSavedRecentLocation(null);
      setLocResolved(true);
      setLocName("");
    } else {
      // No fix to fall back to: ask for one. recenterToMe clears wf_center,
      // resolves the name and the point together, and is the same path the
      // header's "Current location" runs.
      try { recenterToMe(); } catch (e) {}
    }
  }

  // v6.97 (owner: "a near me button to reset my location would be nice, I
  // got stuck looking around and had no idea where I was") — this file
  // already had clearSearchedLocation() above: it resets a manual city
  // search back toward GPS, but it was never wired to any button, never
  // told the MAP to actually fly the camera anywhere (so the map view would
  // stay wherever the user had panned), and left the location name blank
  // instead of naming where "near me" now points. Finishing it into a real
  // one-tap recenter: clears the manual override, re-fetches a fresh GPS fix
  // if one isn't already held (same call/pattern as the initial-mount
  // request below), snaps both the search center AND the map camera there,
  // and names it via the same reverse geocode every other center-set uses.
  async function recenterToMe() {
    const request = {};
    requestedCurrentLocationRef.current = request;
    manualRef.current = false;
    try { localStorage.removeItem("wf_center"); } catch (e) {}
    const stillRequested = () => requestedCurrentLocationRef.current === request && !manualRef.current;
    const resumeStartupLocation = () => {
      if (!stillRequested() || (locResolved && locName)) return;
      requestedCurrentLocationRef.current = false;
      startupLocationFallbackRef.current?.();
    };
    // v8.14 (owner, 2026-08-18: "I need the current location to be precise —
    // leverage the map function so it shows exactly what is around the user").
    // An IP-derived deviceLoc (locApprox) can sit MILES from the reader —
    // shortcutting to it here made "current location" precise-looking and
    // wrong. Approximate fixes no longer shortcut: they fall through to a
    // fresh enableHighAccuracy GPS fix, the same precision the map pin runs
    // on. A real GPS deviceLoc still shortcuts — it IS the precise answer.
    // v9.0 — the shortcut is for a FRESH fix only. A deviceLoc taken when the
    // tab was opened hours ago, somewhere else, is not the reader's current
    // location, and this button is the one control on the page that promises
    // exactly that. Older than GPS_FIX_FRESH_MS falls through to the fresh
    // enableHighAccuracy request below, same as an approximate fix does.
    const fixFresh = deviceLocAtRef.current > 0 && Date.now() - deviceLocAtRef.current < GPS_FIX_FRESH_MS;
    if (!locApprox && fixFresh && deviceLoc && isFinite(deviceLoc.lat)) {
      // v8.46 — NAME FIRST, THEN COMMIT. This used to move the center, the map
      // and locResolved immediately and only then `await` the reverse geocode
      // inside a catch-all try — so a throw, or simply a slow answer, left the
      // ranking at the new point while the chrome still named the OLD city, and
      // the writer effect persisted that pair to wf_center. Resolving the name
      // before anything commits makes the two halves land in one render, which
      // is the same order the mount GPS handler already uses.
      const name = await reverseGeocode(deviceLoc.lat, deviceLoc.lng).catch(() => "");
      // recenterToMe cleared manualRef on entry; set again means the reader
      // picked a city during the geocode, and that pick wins.
      if (manualRef.current) return;
      if (requestedCurrentLocationRef.current !== request) return;
      setSavedRecentLocation(null);
      setCenter({ lat: +deviceLoc.lat.toFixed(3), lng: +deviceLoc.lng.toFixed(3) });
      setLocResolved(true);
      setMapFocus({ lat: deviceLoc.lat, lng: deviceLoc.lng, ts: Date.now() });
      // No name is honest (locationHonesty prints no city rather than "you");
      // a STALE name is a lie, so the old label never survives a move.
      setLocName(name || "");
      try { logEvent("recenter_to_me", null, { hadFix: true }); } catch (e) {}
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resumeStartupLocation();
      if (screen === "map") try { showToast("Location unavailable — exploring map area"); } catch (e) {}
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        // A tapped request always reads the phone; its answer is remembered so
        // the next page load does not ask again.
        rememberLocationFix(defaultLocationStorage(), pos.coords, Date.now());
        if (requestedCurrentLocationRef.current !== request) return;
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setDeviceLoc(c);
        deviceLocAtRef.current = Date.now();
        setLocApprox(false);
        // v8.46 — name first, then commit (see the note above). Same defect,
        // same fix: the label and the coordinates are one fact and land in one
        // render, so a failed or slow geocode can never strand the old city's
        // name on a new city's pin.
        const name = await reverseGeocode(c.lat, c.lng).catch(() => "");
        if (manualRef.current) return;
        if (requestedCurrentLocationRef.current !== request) return;
        setSavedRecentLocation(null);
        setCenter(c);
        setLocResolved(true);
        setMapFocus({ ...c, ts: Date.now() });
        setLocName(name || "");
        try { logEvent("recenter_to_me", null, { hadFix: false }); } catch (e) {}
      },
      (err) => {
        if (err && err.code === 1) rememberLocationDenied(defaultLocationStorage(), Date.now());
        if (!stillRequested()) return;
        resumeStartupLocation();
        if (screen === "map") try { showToast("Location is off — exploring map area"); } catch (e) {}
        try { logEvent("recenter_to_me_denied", null, {}); } catch (e) {}
      },
      // v8.14 — map-grade precision (see the note above): a fresh
      // high-accuracy fix, never a cached coarse one.
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  // Coverage gate: ask the server whether this location is live / unlock / alert.
  // One RPC; the result drives whether the feed or the CityGate door renders.
  useEffect(() => {
    if (screen !== "suggested" || !center || !supabase) { setGateStatus(null); return; }
    let dead = false;
    supabase.rpc("wf_gate_status", { p_lat: center.lat, p_lng: center.lng, p_user_id: (user && user.id) || null })
      .then(({ data }) => { if (!dead) setGateStatus(typeof data === "string" ? data : null); }, () => { if (!dead) setGateStatus(null); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center, user, gateBump, supabaseReady]);

  // Auto-fill coverage for ANY uncovered location (owner: works for the user's
  // searched OR default location — no tap, signed in or not). When the gate says
  // this place isn't covered, kick /api/city/unlock ONCE per location cell; it
  // pulls Google + Viator server-side, then we re-check so the door gives way to
  // real content and a real "Things to do" rail. Cost is bounded server-side
  // (per-city 90-day dedup + global hourly cap + same-origin guard).
  const autoUnlockRef = useRef(new Set());
  useEffect(() => {
    if (screen !== "suggested" || !center) return;
    if (gateStatus !== "unlock" && gateStatus !== "alert") return;
    const cell = center.lat.toFixed(2) + "," + center.lng.toFixed(2);
    if (autoUnlockRef.current.has(cell)) return; // one attempt per location per session
    autoUnlockRef.current.add(cell);
    let dead = false;
    (async () => {
      try {
        const r = await fetch("/api/city/unlock", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ lat: center.lat, lng: center.lng, city: locName || "" }),
        });
        const j = r.ok ? await r.json() : null;
        if (!dead && j && (j.status === "live" || j.added > 0 || j.experiences > 0)) setGateBump((x) => x + 1);
      } catch (e) {}
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, center, gateStatus]);


  async function submitSearch(qOverride, opts) {
    const q = (typeof qOverride === "string" ? qOverride : query).trim();
    const options = opts && typeof opts === "object" ? opts : {};
    const submittedRequest = cancelMainSearch();
    const catalog = options.catalog;
    if (!catalog) clearCatalogSearchUrl();
    searchRetryOptionsRef.current = options;
    const attempt = createSearchAttempt(logEvent, q, { source: catalog ? "experience_catalog" : options.placeIntent ? "guide" : "search_box" });
    mainSearchAttemptRef.current = attempt;
    setQuery(q);
    setSearchFeedback("");
    setSearchRecovery(false);
    setSearchMissing(false);
    const guideNear = (options.placeIntent || catalog) && typeof options.near === "string" ? options.near.trim().slice(0, 160) : "";
    setSearchRecoveryNear(guideNear);
    setCityTransition(null);
    setSuggestions([]);
    setSugIdx(-1);
    setSearchBusy(true);
    const current = () => submittedRequest === suggestionRequestRef.current;
    const onMapScreen = Boolean(options && (options.keepMapScreen === true || screen === "map"));
    const userPickedLocation = manualRef.current;
    const mapCamCenter = onMapScreen && typeof mapCameraRef === "object" && mapCameraRef && mapCameraRef.current && mapCameraRef.current.center;
    const searchCenter = (userPickedLocation && center)
      ? ((options && options.mapSearchCenter) || mapCamCenter || { lat: center.lat, lng: center.lng })
      : (options && options.mapSearchCenter)
      ? options.mapSearchCenter
      : mapCamCenter ? { lat: mapCamCenter.lat, lng: mapCamCenter.lng }
      : deviceLoc ? { lat: deviceLoc.lat, lng: deviceLoc.lng }
      : center ? { lat: center.lat, lng: center.lng } : null;
    const collapse = (x) => [x, x.replace(/(.)\1{2,}/g, "$1$1"), x.replace(/(.)\1{1,}/g, "$1")];
    const geoTry = async (name) => { for (const v of collapse(name)) { const g = await geocodeCity(v); if (g) return g; } return null; };
    const goTo = (g) => goToSearchCity(g, attempt);
    try {
      if (!q) {
        setSearchFeedback("Type a place, city, or street address to search.");
        attempt.finish("empty", { status: "empty", count: 0, reason: "empty_query" });
        return;
      }
      if (catalog) {
        const result = await ownedSearch(q, searchCenter, catalog, guideNear);
        if (!current()) return;
        if (result.cards.length) {
          closeSearchLayers();
          setSearchFeed(result.cards);
          setSearchFeedQuery(catalog.similar ? `More like ${q}` : q);
          setScreen("suggested");
          attempt.finish("results_shown", { status: "ok", count: result.cards.length, result_source: result.source, ...noteSearchImpressions(result.cards) });
        } else {
          setSearchFeed(null);
          const empty = result.status === "empty";
          setSearchFeedback(empty ? "No matching experiences in this area yet." : searchFailureMessage(result));
          setSearchRecovery(!empty);
          setSearchMissing(false);
          attempt.finish(empty ? "empty" : "unavailable", { status: result.status, count: 0, reason: result.reason || "no_experience_matches", result_source: result.source });
        }
        return;
      }
      const nearGeo = guideNear ? await geoTry(guideNear) : null;
      if (!current()) return;
      if (guideNear && !nearGeo) {
        setSearchFeedback(searchFailureMessage({ reason: "unsupported_location" }));
        setSearchRecovery(true);
        attempt.finish("unavailable", { status: "unavailable", count: 0, reason: "unsupported_location", result_source: "owned-inventory" });
        return;
      }
      // Ordinary city searches recenter immediately. An explicit place link may
      // name an independently verified area sheet, such as Siesta Key.
      const area = await geoTry(q);
      if (!current()) return;
      if (area && area.isArea && !options.placeIntent) { goTo(area); return; }
      const ql = q.toLowerCase();
      const parkIntent = themeParkIntent(q);
      if (!options.placeIntent && !parkIntent) {
        const nearbyTrimmed = ql
          .replace(/^(?:best|good|great|top|find|show(?:\s+me)?)\s+/i, "")
          .replace(/\s+(?:near\s+me|near\s+by|nearby|around\s+(?:me|here)|close\s+by|in\s+the\s+area|here)$/i, "")
          .trim();
        const leadTrimmed = ql.replace(/^(?:best|good|great|top|find|show(?:\s+me)?)\s+/i, "").trim();
        const hasEventOrTemporalMod = /\b(?:christmas|holiday|tonight|today|tomorrow|weekend|open\s+now|free|events?|festivals?|lights?|santa|concerts?|shows?|tickets?|parades?|markets?)\b/i.test(leadTrimmed);
        const matchMapCategory = (phrase) => (
          /^(?:restaurants?|restaurantes?|food|places?\s+to\s+eat|dining|eats?)$/.test(phrase) ? { cat: "food", sub: "all" }
          : /^(?:breakfast|brunch|breakfast\s+spots?|brunch\s+spots?)$/.test(phrase) ? { cat: "food", sub: "breakfast" }
          : /^(?:coffee|cafes?|cafés?|coffee\s+shops?)$/.test(phrase) ? { cat: "food", sub: "cafes" }
          : /^(?:lunch|lunch\s+spots?)$/.test(phrase) ? { cat: "food", sub: "lunch" }
          : /^(?:dinner|dinner\s+spots?)$/.test(phrase) ? { cat: "food", sub: "dinner" }
          : /^(?:desserts?|ice\s+cream|gelato|bakeries|bakery)$/.test(phrase) ? { cat: "food", sub: "dessert" }
          : /^(?:quick\s+bites?)$/.test(phrase) ? { cat: "food", sub: "quickbites" }
          : /^(?:delivery)$/.test(phrase) ? { cat: "food", sub: "delivery" }
          : /^(?:bars?|nightlife|night\s+out|drinks?|cocktails?)$/.test(phrase) ? { cat: "nightlife", sub: "all" }
          : /^(?:live\s+music)$/.test(phrase) ? { cat: "nightlife", sub: "music" }
          : /^(?:things?\s+to\s+do|activities|attractions?)$/.test(phrase) ? { cat: "attractions", sub: "all" }
          : /^(?:parks?|outdoors?|trails?|nature)$/.test(phrase) ? { cat: "attractions", sub: "outdoors" }
          : /^(?:beaches?)$/.test(phrase) ? { cat: "attractions", sub: "beaches" }
          : /^(?:museums?)$/.test(phrase) ? { cat: "attractions", sub: "museums" }
          : /^(?:spas?)$/.test(phrase) ? { cat: "attractions", sub: "spa" }
          : /^(?:family|kids|family\s+fun)$/.test(phrase) ? { cat: "family", sub: "all" }
          : /^(?:hotels?|stays?|places?\s+to\s+stay|resorts?)$/.test(phrase) ? { cat: "hotels", sub: "all" }
          : /^(?:shopping|shops?|malls?|outlets?)$/.test(phrase) ? { cat: "shopping", sub: "all" }
          : null
        );
        const mapCategoryHit = onMapScreen && !hasEventOrTemporalMod ? matchMapCategory(nearbyTrimmed) : null;
        const category = mapCategoryHit
          ? mapCategoryHit.cat
          : (!hasEventOrTemporalMod && /^(restaurants?|restaurantes?|food)$/.test(nearbyTrimmed) ? "food"
            : !hasEventOrTemporalMod && /^(hotels?|stays?)$/.test(nearbyTrimmed) ? "hotels"
            : null);
        if (category) {
          closeSearchLayers();
          setQuery("");
          if (onMapScreen) {
            if (typeof categoryChosenRef === "object" && categoryChosenRef) categoryChosenRef.current = true;
            setMapSearch(null);
            setMapSearchOpen(false);
            setMapBrowse(true);
            setCat(category);
            setSub(mapCategoryHit ? mapCategoryHit.sub : "all");
            setVibe("all");
            setMapCatRev((n) => (n || 0) + 1);
          } else {
            pickCat(category);
          }
          attempt.finish("category_opened", { status: "opened", category });
          return;
        }
        if (onMapScreen && !hasEventOrTemporalMod) {
          const words = leadTrimmed.split(/\s+/).filter(Boolean);
          if (words.length >= 2) {
            for (let len = Math.min(3, words.length - 1); len >= 1; len--) {
              const catHit = matchMapCategory(words.slice(0, len).join(" "));
              if (!catHit) continue;
              const cityPart = words.slice(len).join(" ").replace(/^(?:in|near|around)\s+/i, "").trim();
              if (!cityPart || cityPart.length < 3 || /^(?:in|near|around|me|here|by)$/i.test(cityPart)) continue;
              const cityGeo = await geoTry(cityPart);
              if (!current()) return;
              if (cityGeo && cityGeo.isArea) {
                goTo(cityGeo);
                setScreen("map");
                if (typeof categoryChosenRef === "object" && categoryChosenRef) categoryChosenRef.current = true;
                setMapSearch(null);
                setMapSearchOpen(false);
                setMapBrowse(true);
                setCat(catHit.cat);
                setSub(catHit.sub);
                setVibe("all");
                setMapCatRev((n) => (n || 0) + 1);
                return;
              }
            }
          }
        }
        // A recognized search phrase ("date night", "brunch") renders cards.
        // The experience poster and the mood shortcut stay for everything else.
        const { resolveSearchIntent } = await import("../lib/searchIntent.js");
        if (!current()) return;
        const recognizedSearch = resolveSearchIntent(q, {}).recognized === true;
        const expHit = Object.keys(EXPERIENCES).find((k) => {
          const e = EXPERIENCES[k];
          const lab = (e.label || "").toLowerCase();
          return k === ql || lab === ql || (e.keyword && e.keyword.toLowerCase() === ql);
        });
        if (expHit && !recognizedSearch) {
          closeSearchLayers();
          setQuery("");
          openExperience(expHit);
          attempt.finish("exploration_opened", { status: "opened", experience: expHit });
          return;
        }
        // Only explicit mood language is a shortcut. Venue names such as
        // Rainforest Cafe must not be swallowed by the old /rain/ substring.
        const moodQuery = recognizedSearch ? false : (/^(?:i(?:['’]m| am| have|['’]ve)|with (?:my |the )?kids|on a date|showing (?:someone|visitors|friends) around)\b/.test(ql)
          || /^(?:bored|nothing to do|relax|unwind|chill|need a break|peaceful|quiet time|family day|family time|family fun|rain|rainy|raining|too hot|indoor day|indoor ideas|unforgettable|somewhere new|locals only|visitors in town|tourist for a day)$/.test(ql));
        const feel = moodQuery ? feelingToMoment(ql) : null;
        if (feel) {
          closeSearchLayers();
          setQuery("");
          openMoment(feel);
          attempt.finish("exploration_opened", { status: "opened", experience: feel.join(",") });
          return;
        }
      }
      const bo = q.match(/^\s*(?:the\s+)?best\s+of\s+(.{2,40})$/i);
      if (bo && !options.placeIntent) {
        const g = await geoTry(bo[1].trim());
        if (!current()) return;
        if (g) {
          goTo(g);
          setTimeout(() => { if (current()) openCurated("today"); }, 60);
          return;
        }
      }
      let parkUnavailable = false;
      if (parkIntent) {
        try {
          const parkMode = /orlando/i.test(q) && parkIntent.kind === "broad" ? "orlando" : "flagship";
          const body = await mainSearchJson(`/api/theme-parks?mode=${parkMode}&q=${encodeURIComponent(q)}`);
          if (!current()) return;
          const parkRows = Array.isArray(body?.items) ? body.items.filter((p) => p?.id && Number.isFinite(p.lat) && Number.isFinite(p.lng)) : [];
          if (parkRows.length) {
            if (parkIntent.kind === "exact" && parkRows.length === 1) {
              openSearchPlace(parkRows[0], attempt, "theme_park_search");
            } else if (parkIntent.kind === "exact") {
              setSuggestions(parkRows.map((place) => ({ kind: "place", placeId: place.id, text: place.name, secondary: place.address || "Theme park", place, context: "theme_park_search", _searchAttempt: attempt })));
              setSearchFeedback("Choose the place you meant below.");
              attempt.finish("choices_shown", { status: "ok", count: parkRows.length, result_source: "owned-theme-parks" });
            } else {
              const title = parkIntent.kind === "operator"
                ? `${parkIntent.operator === "disney" ? "Disney" : "Universal"} parks`
                : /orlando/i.test(q) ? "Orlando's Biggest Parks" : "Florida's Biggest Parks";
              closeSearchLayers();
              setQuery("");
              setSearchMode(true);
              setHookDetail({ id: "theme-parks-" + attempt.id, theme: "search", title, themeTitle: title, label: title, themeBody: "Verified park cards with one current ticket path, ranked by Wayfind Score.", emoji: "🎢", accent: C.accent, places: parkRows.map((place) => ({ ...place, _searchId: attempt.id, _ownedSearchOnly: true })), sections: null });
              attempt.finish("results_shown", { status: "ok", count: parkRows.length, result_source: "owned-theme-parks" });
            }
            return;
          }
          parkUnavailable = !!body?.unavailable || !!body?.error;
        } catch {
          if (!current()) return;
          parkUnavailable = true;
        }
      }
      if (!current()) return;
      const result = await ownedSearch(q, nearGeo || searchCenter);
      if (!current()) return;
      const exact = result.matches.filter((item) => item.kind === "place" && item.exactMatch);
      const explicitPlaces = options.placeIntent ? result.matches.filter((item) => item.kind === "place") : null;
      const singleExact = result.status === "ok" && (explicitPlaces || result.matches).length === 1 && exact.length === 1;
      if (area && area.isArea && !exact.length && (result.status !== "unavailable" || result.reason === "place-query-required")) {
        goTo(area); return;
      }
      if (result.cards && result.cards.length && !singleExact && !(explicitPlaces && exact.length)) {
        closeSearchLayers();
        setSearchFeed(result.cards);
        setSearchFeedQuery(q);
        setSuggestions([]);
        setSearchFeedback("");
        setSearchRecovery(false);
        setSearchMissing(false);
        if (onMapScreen) {
          setScreen("map");
          setMapSearch({ query: q, center: nearGeo || searchCenter, cards: result.cards, constraints: result.constraints || null, ts: Date.now() });
          setMapSearchOpen(false);
        } else {
          setScreen("suggested");
        }
        attempt.finish("results_shown", { status: "ok", count: result.cards.length, result_source: "owned-library", ...noteSearchImpressions(result.cards) });
        return;
      }
      // Exact identity, not merely one fuzzy result, grants automatic opening.
      if (singleExact) {
        if (onMapScreen && exact[0].place && Number.isFinite(exact[0].place.lat) && Number.isFinite(exact[0].place.lng)) {
          closeSearchLayers();
          setScreen("map");
          setMapSearch({
            query: q,
            center: nearGeo || searchCenter,
            cards: result.cards && result.cards.length ? result.cards : [exact[0].place],
            constraints: result.constraints || null,
            ts: Date.now(),
          });
          setMapPreview(exact[0].place);
          setMapSearchOpen(false);
          attempt.finish("results_shown", { status: "ok", count: 1, result_source: "owned-library" });
          return;
        }
        openSearchPlace(exact[0].place, attempt, options.placeIntent ? "guide_place_search" : "search", nearGeo);
        if (options.placeIntent) logEvent("guide_place_open", exact[0].place, { q: attempt.meta.q, search_id: attempt.id });
        return;
      }
      const choices = (explicitPlaces && exact.length
        ? [...explicitPlaces, ...localCitySuggestions(q)]
        : [...localCitySuggestions(q), ...result.matches.filter((item) => item.kind === "place" || (!options.placeIntent && isSafeSearchHref(item.href)))]).slice(0, 8);
      if (choices.length) {
        if (onMapScreen && !(typeof mapSearchOpen !== "undefined" && mapSearchOpen)) {
          setScreen("map");
          setMapSearch({ query: q, center: nearGeo || searchCenter, cards: [], constraints: result.constraints || null, ts: Date.now() });
          setMapSearchOpen(false);
          attempt.finish("empty", { status: "empty", count: 0, reason: result.reason || "not_in_library", result_source: "owned-inventory" });
          return;
        }
        setSuggestions(choices.map((item) => ({ ...item, _searchAttempt: attempt })));
        setSearchFeedback("Choose the place or city you meant below.");
        attempt.finish("choices_shown", { status: "ok", count: choices.length, result_source: "owned-library" });
        return;
      }
      const outcome = result.status === "unavailable" || parkUnavailable ? "unavailable" : "empty";
      setSearchMissing(outcome === "empty");
      setSearchFeedback(searchFailureMessage(outcome === "unavailable" ? { ...result, status: "unavailable" } : result));
      setSearchRecovery(true);
      if (onMapScreen) {
        setScreen("map");
        setMapSearch({ query: q, center: nearGeo || searchCenter, cards: [], constraints: result.constraints || null, ts: Date.now() });
        setMapSearchOpen(false);
      }
      attempt.finish(outcome, { status: outcome, count: 0, reason: parkUnavailable ? "source_unavailable" : (result.reason || "not_in_library"), result_source: "owned-inventory" });
    } catch {
      if (!current()) return;
      setSearchFeedback(searchFailureMessage(null));
      setSearchRecovery(true);
      attempt.finish("unavailable", { status: "unavailable", count: 0, reason: "request_failed", result_source: "owned-inventory" });
    } finally {
      if (current()) setSearchBusy(false);
    }
  }

  function saveToList(listId) {
    if (!requireAuth("Sign up free — your spots, saved and synced to every device.")) return;
    if (!saveTarget) return;
    const target = saveTarget;
    const existing = lists[listId];
    const wasAdd = existing && !existing.places.some((p) => p.id === target.id);
    setLists((prev) => {
      const l = prev[listId];
      if (!l) return prev;
      const has = l.places.some((p) => p.id === target.id);
      return { ...prev, [listId]: { ...l, places: has ? l.places.filter((p) => p.id !== target.id) : [...l.places, target] } };
    });
    if (wasAdd) {
      loadTrips().then((m) => m.filePlaceIntoTrips({ p: target, trips, setTrips, autoOrder: itineraryFlags.autoOrder, src: "list_save", logEvent })).catch(() => {});
    }
    setSaveTarget(null);
  }
  // v8.4 — ADD TO ITINERARY, as its own verb.
  //
  // quickSaveFavorite already auto-files a saved place into its city trip, but
  // that is a side effect of favouriting: there was no way to put a place on a
  // plan WITHOUT favouriting it, and no state anywhere showing it was already
  // on one. This is the explicit action, and it deliberately does not touch
  // lists.favorites — the trip is an independent, curated plan, which is the
  // same reason unsaving does not remove a stop.
  function isOnTrip(p) {
    if (!p || !p.id) return false;
    for (const k in trips) {
      const items = trips[k] && trips[k].items;
      if (items && items.some((it) => it.id === p.id)) return true;
    }
    return false;
  }
  function addToItinerary(p, src = "card_itinerary") {
    if (!p || !p.id) return;
    if (isOnTrip(p)) { showToast("Already on your itinerary"); return; }
    loadTrips().then((m) => m.filePlaceIntoTrips({ p, trips, setTrips, autoOrder: itineraryFlags.autoOrder, src, isCardItinerary: true, logEvent, showToast })).catch(() => {});
  }

  // One-tap save straight to Favorites from a card heart.
  function quickSaveFavorite(p, extra) {
    if (!p) return;
    const fav = lists.favorites || { id: "favorites", name: "Favorites", emoji: "❤️", places: [] };
    const has = fav.places.some((x) => x.id === p.id);
    setLists((prev) => {
      const f = prev.favorites || { id: "favorites", name: "Favorites", emoji: "❤️", places: [] };
      const h = f.places.some((x) => x.id === p.id);
      if (!h) { try { recordSignal(p, "save"); } catch (e) {} }
      return { ...prev, favorites: { ...f, places: h ? f.places.filter((x) => x.id !== p.id) : [...f.places, p] } };
    });
    showToast(has ? "Removed from Favorites" : "❤️ Saved to Favorites");
    if (!has) { logEvent("save", p, extra); offerAccountAfterSave("favorite"); }
    // Auto-file into the city trip on save only. Unsaving from Favorites must
    // not remove it from a trip: the trip is an independent, curated plan.
    if (!has) {
      loadTrips().then((m) => m.filePlaceIntoTrips({ p, trips: tripsRef.current, setTrips, autoOrder: itineraryFlags.autoOrder, src: "quick_save", logEvent })).catch(() => {});
    }
    if (supabase && user) {
      if (has) {
        supabase.from("saved_places").delete().eq("user_id", user.id).eq("place_id", p.id).eq("list_name", "Favorites").then(() => {}, () => {});
      } else {
        supabase.from("saved_places").upsert({ user_id: user.id, place_id: p.id, place: p, list_name: "Favorites" }, { onConflict: "user_id,place_id,list_name" }).then(() => {}, () => {});
      }
    }
  }
  // Save a whole curated hook list as its own list under Favorites.
  function saveHookList(hook, places) {
    if (!requireAuth("Sign up free to save this somewhere you'll actually find it later.")) return;
    if (!hook || !places || !places.length) return;
    const key = "hook_" + hook.id;
    const existed = !!lists[key];
    setLists((prev) => {
      if (prev[key]) { const next = { ...prev }; delete next[key]; return next; }
      return { ...prev, [key]: { id: key, name: hook.themeTitle || hook.hook || "Saved list", emoji: hook.emoji || "✨", places: places.map((x) => x) } };
    });
    showToast(existed ? "Removed from your lists" : "❤️ Saved to your lists");
  }

  // Place-suggestion flow (v6.53) — lets a user propose a real place for the
  // themed list they're currently viewing. Deliberately mirrors
  // fetchSuggestions/resolvePlaceDetails (same guarded /api/places/* proxy —
  // "Google Places API is the only source of identifiers" stays true here
  // too) but with its OWN state, so opening this mini-search never disturbs
  // the main search box if both happen to be mounted. Never writes the
  // suggestion into any list itself — it only POSTs to /api/place-suggestions
  // for the owner to review (see supabase/place-suggestions.sql +
  // scripts/review-place-suggestions.mjs).
  async function sugFetchSuggestions(q) {
    if (typeof sugTokenRef.current !== "string") {
      sugTokenRef.current = (typeof crypto !== "undefined" && crypto.randomUUID)
        ? crypto.randomUUID()
        : (Math.random().toString(36).slice(2) + Date.now().toString(36));
    }
    try {
      const r = await fetch("/api/places/autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: q, sessionToken: sugTokenRef.current, ...(center ? { lat: center.lat, lng: center.lng } : {}) }),
      });
      if (!r.ok) { setSugSuggestions([]); return; }
      const data = await r.json();
      // Only real establishments belong in a themed list — an "area" result
      // (a city/neighborhood) from the same endpoint is filtered out here.
      setSugSuggestions((data.suggestions || []).filter((s) => s && s.kind !== "area").slice(0, 6));
    } catch { setSugSuggestions([]); }
  }
  function onSugQueryChange(v) {
    setSugQuery(v);
    setSugPicked(null);
    if (sugDebounceRef.current) clearTimeout(sugDebounceRef.current);
    if (!v || v.trim().length < 3) { setSugSuggestions([]); return; }
    sugDebounceRef.current = setTimeout(() => sugFetchSuggestions(v.trim()), 250);
  }
  async function pickSugSuggestion(item) {
    setSugSuggestions([]);
    setSugBusy(true);
    const sessionToken = sugTokenRef.current;
    sugTokenRef.current = null;
    try {
      const place = await resolvePlaceDetails(item.placeId, "place", sessionToken);
      const loc = place.location || {};
      const name = ((place.displayName && (place.displayName.text || place.displayName)) || item.text || "").toString();
      setSugPicked({
        id: place.id,
        name,
        address: place.formattedAddress || "",
        lat: typeof loc.lat === "number" ? loc.lat : loc.latitude,
        lng: typeof loc.lng === "number" ? loc.lng : loc.longitude,
      });
      setSugQuery(name);
    } catch {
      showToast("Could not load that place — try again");
    } finally {
      setSugBusy(false);
    }
  }
  async function submitPlaceSuggestion() {
    if (!sugPicked || !hookDetail || sugBusy) return;
    setSugBusy(true);
    try {
      const r = await fetch("/api/place-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId: sugPicked.id,
          placeName: sugPicked.name,
          lat: sugPicked.lat,
          lng: sugPicked.lng,
          experienceKey: hookDetail.id,
          note: sugNote.trim().slice(0, 280),
          city: locName || cityNow || null,
          deviceId: deviceId(),
        }),
      });
      if (!r.ok) throw new Error("submit failed");
      const data = await r.json().catch(() => ({}));
      if (data && data.ok === false) throw new Error(data.error || "submit failed");
      setSugDone(true);
      setSugOpen(false);
      setSugQuery(""); setSugPicked(null); setSugNote(""); setSugSuggestions([]);
      showToast("Thanks — we'll take a look 🙌");
      try { logEvent("place_suggest", null, { exp: hookDetail.id }); } catch (e) {}
    } catch {
      showToast("Couldn't send that — try again in a bit");
    } finally {
      setSugBusy(false);
    }
  }

  // Heart on a recommendation card: like it AND save the full list to Favorites.
  function onHookHeart(hookId) {
    if (!requireAuth("Sign up free — your spots, saved and synced to every device.")) return;
    toggleHookLike(hookId);
    const h = (hookCards || []).find((x) => x.id === hookId);
    if (!h) return;
    const allSrc = [...(suggested || []), ...places].filter(Boolean);
    const pls = placesForHook(h, allSrc);
    if (pls.length) saveHookList(h, pls);
  }
  const isSaved = (id) => Object.values(lists).some((l) => l.places.some((p) => p.id === id));
  // Same questions against the CURRENT state, for async continuations (deep-link replay).
  const isSavedNow = (id) => Object.values(listsRef.current || {}).some((l) => l && Array.isArray(l.places) && l.places.some((p) => p.id === id));
  const isLikedNow = (id) => !!(likedRef.current && likedRef.current[id]);
  const isDislikedNow = (id) => !!(dislikedRef.current && dislikedRef.current[id]);
  // Links SET a state; they never toggle it off. State is read from refs: the
  // prompt can be tapped long after the render whose closure opened it.
  function applyLinkAction(place, action, extra) {
    if (!place || !place.id) return;
    if (action === "save") { if (!isSavedNow(place.id)) quickSaveFavorite(place, extra); }
    else if (action === "like") { if (!isLikedNow(place.id)) toggleLike({ stopPropagation() {} }, place, extra); }
    else if (action === "dislike") { if (!isDislikedNow(place.id)) toggleDislike({ stopPropagation() {} }, place, extra); }
  }
  function confirmLinkAction(e) {
    const pending = linkActionPrompt;
    setLinkActionPrompt(null);
    if (!pending) return;
    if (!humanConfirmed(e, { userAgent: navigator.userAgent, webdriver: navigator.webdriver })) return;
    applyLinkAction(pending.place, pending.action, deepLinkEventProps("human", pending.action));
  }

  function createList() {
    if (!requireAuth("Sign up free to build a list and open it from any device.")) return;
    const name = newName.trim();
    if (!name) return;
    const id = "list_" + Date.now();
    setLists((prev) => ({ ...prev, [id]: { id, name, emoji: newEmoji, places: [] } }));
    setNewName(""); setNewEmoji("⭐"); setNewListOpen(false);
  }
  function deleteList(id) {
    if (!requireAuth("Sign up free to keep your lists tidy — on every device.")) return;
    if (id === "favorites") return;
    setLists((prev) => { const next = { ...prev }; delete next[id]; return next; });
    setActiveList(null);
  }
  function renameList() {
    if (!requireAuth("Sign up free to keep your lists tidy — on every device.")) return;
    const name = newName.trim();
    if (!name || !renamingList) return;
    setLists((prev) => prev[renamingList] ? { ...prev, [renamingList]: { ...prev[renamingList], name } } : prev);
    setNewName(""); setRenamingList(null);
  }
  function openRename(id) {
    setListMenu(null); setRenamingList(id); setNewName((lists[id] && lists[id].name) || "");
  }
  // v4.7: share the current conditions as a clean text summary plus a link home.
  // A weather-specific preview card is the next step; the text already carries the read.
  function shareWeather() {
    if (!weather) return;
    const place = locName ? locName.split(",")[0] : "your area";
    const when = isNightNow(weather) ? "Tonight" : "Right now";
    const t = wayfindWeatherTake(weather);
    const cond = (weather.label || "").toLowerCase();
    let txt = `${when} in ${place}: ${weather.temp}°`;
    if (cond) txt += `, ${cond}`;
    if (weather.feels != null) txt += `, feels ${weather.feels}°`;
    txt += ".";
    if (t && t.good && t.good.length) txt += ` Good for ${t.good.join(", ")}.`;
    txt += " via Wayfind";
    const takeStr = (t && t.good && t.good.length) ? ("Good for " + t.good.join(", ")) : "";
    let wurl = "/w?loc=" + encodeURIComponent(place);
    if (weather.temp != null) wurl += "&temp=" + encodeURIComponent(weather.temp);
    if (weather.label) wurl += "&cond=" + encodeURIComponent(weather.label);
    if (takeStr) wurl += "&take=" + encodeURIComponent(takeStr.slice(0, 110));
    shareLink(`${when} in ${place}`, originUrl(wurl), () => showToast("Copied"), txt);
  }
  // Build a shareable link. With Supabase we store the list and share a short
  // code, so the URL is clean and unfurls into a rich preview. Without it we
  // fall back to the long self-contained link.
  async function buildListShareUrl(places, title) {
    const shareMod = await import("../lib/itineraryShare.js");
    const payload = shareMod.encodeList(places);
    const n = (places || []).length;
    const names = (places || []).map((p) => p && p.name).filter(Boolean);
    const sub = names.slice(0, 2).join(", ") + (names.length > 2 ? " and " + (names.length - 2) + " more" : "");
    const q = `t=${encodeURIComponent(title || "")}&loc=${encodeURIComponent(locName || "")}&n=${n}&sub=${encodeURIComponent(sub)}`;
    if (supabase && payload) {
      try {
        const code = randCode();
        const { error } = await supabase.from("shared_lists").insert({ code, payload, title: title || "", loc: locName || "", n });
        if (!error) return originUrl(`/s/${code}?${q}`);
      } catch {}
    }
    if (payload) return originUrl(`/s/${payload}?${q}`);
    return originUrl("/");
  }
  async function shareItinerary(trip) {
    if (!itineraryFlags.share || !trip || !trip.items || !trip.items.length) return;
    let payload = "";
    try {
      const { encodeItineraryShare } = await import("../lib/itineraryShare.js");
      payload = encodeItineraryShare(trip);
    } catch (e) {}
    if (!payload) { showToast("Couldn't share that trip"); return; }
    // Snapshots live in the link itself. shared_lists has no owner column,
    // so it cannot safely support private itinerary cleanup or revocation.
    const title = (trip.city || "Trip") + (trip.state ? ", " + trip.state : "");
    const q = "t=" + encodeURIComponent(title + " itinerary") + "&n=" + trip.items.length;
    const url = originUrl("/s/" + encodeURIComponent(payload) + "?" + q);
    shareLink("Wayfind trip: " + title, url, () => showToast("Private link copied"), title + "\nPrivate link — anyone with it can view this trip.", () => {
      try { logEvent("itinerary_shared", null, { key: trip.key, n: trip.items.length, visibility: "private" }); } catch (e) {}
    });
  }
  async function shareList(places, title) {
    if (!places || !places.length) return;
    const url = await buildListShareUrl(places, title);
    shareLink(`Wayfind list: ${title}`, url, () => showToast("Link copied"), `${title}. Help me wayfind it`, () => { try { logEvent("share", null, { kind: "list", n: places.length, title: title || "" }); } catch (e) {} giveawayMark("list:" + (title || "list")); });
  }
  // v6.23 — share ONE coupon. The recipient's text carries a per-coupon image
  // (who it's for, how much, when it expires) generated from the same encoded
  // data the /c landing page and /api/og/coupon image both read.
  function couponShareUrl(c, expires) {
    try {
      const json = JSON.stringify({
        b: c.business || "", t: c.title || "", x: expires, c: c.code || "", a: c.area || "", id: c.id || "",
        expiryKind: expires && c.expiryKind === "seller" ? "seller" : undefined,
      });
      const b64 = btoa(unescape(encodeURIComponent(json))).split("+").join("-").split("/").join("_").split("=").join("");
      return originUrl("/c?d=" + b64);
    } catch { return originUrl("/coupons"); }
  }
  function shareCoupon(c) {
    if (!c) return;
    const expires = String(publicCouponExpiry(c) || "").slice(0, 10);
    const url = couponShareUrl(c, expires);
    // v6.99 (owner): the share text SELLS — value first, in one line, same
    // numbers as the card (shared parser, lib/couponValue.js).
    const v = parseCouponValue(c.title);
    const seller = v
      ? "🎟️ " + (c.business ? c.business + ": " : "") + "get " + v.getLabel + (v.what ? " of " + v.what : "") + " for " + v.payLabel + " — " + v.pct + "% off"
      : "🎟️ " + (c.business ? c.business + ": " : "") + (c.title || "A Wayfind deal");
    const lines = [seller];
    if (c.code) lines.push("Code: " + c.code);
    if (expires) lines.push("Valid through " + expires);
    lines.push("Grab it on Wayfind:");
    const fallback = () => shareLink((c.business ? c.business + " — " : "") + (c.title || "Wayfind coupon"), url, () => showToast("Link copied"), lines.join("\n"), () => { try { logEvent("coupon_share", null, { id: c.id }); } catch (e) {} });
    // Text first. The URL keeps the existing deal OG preview; fetching a PNG
    // before sharing would spend the original tap’s transient activation.
    fallback();
  }


  const subs = SUBFILTERS[cat] || [];
  const vibes = VIBES[cat] || [];
  // One source of truth: the experience nav is generated from the badge
  // registry itself, so every badge that can appear on a card is also tappable
  // here. A lead order surfaces the most useful first; the rest follow.
  // A short, curated row of the most useful experiences. Every other badge stays
  // reachable through the "See all" chip, so the registry is still one source of
  // truth without flooding the home row.
  const HOME_CHIPS = ["gem", "family", "entertainment", "stays", "shows", "value", "budget", "instagram", "outdoor", "bestof"].filter((k) => EXPERIENCES[k]);
  // Detail sheets, search typing and save feedback update this parent too.
  // Re-ranking its unchanged inventory synchronously on every such update
  // blocks the tap. Reuse the browse result until an actual ranking input
  // changes; keep time-sensitive meal/weather rules fresh on the next render.
  // A recovery begun in another search must not update this browse inventory.
  const browseEnrichmentScope = [cat, sub, vibe, center?.lat, center?.lng, searchMode].join("|");
  const browseEnrichmentScopeRef = useRef(browseEnrichmentScope);
  browseEnrichmentScopeRef.current = browseEnrichmentScope;
  const onBrowsePlaceEnriched = (source, patch) => {
    setPlaces((current) => browseEnrichmentScopeRef.current === browseEnrichmentScope
      ? mergeBrowseEnrichment(current, source, patch) : current);
  };
  // The async trend decorator mutates existing rows. Its completion is a real
  // ranking input even when the places array and current minute are unchanged.
  const [trendTick, setTrendTick] = useState(0);
  const browseMinute = Math.floor(Date.now() / 60000);
  const view = useMemo(() => {
    const _viewCtx = condCtxFromNow(nowContext({ weather }));
    const _mealPool = cat === "food" ? mealGate(places, sub) : places;
    // v4.25: every sort mode is real on the browse feed, the distance limit
    // applies to all of them, and the near-first rule survives ranking.
    const _distFiltered = [..._mealPool].filter((p) => sliderMi >= 60 || p.distMi == null || p.distMi <= sliderMi);
    // 2026-09-28 (owner: "0.7 miles, then 15 miles, then 0.9 miles"): dedupe
    // BEFORE ordering. Brand collapse writes the surviving branch into the first
    // branch's slot, so sorting first let a far flagship inherit a near branch's
    // position. The explicit sort is now the last ordering step, and "Closest
    // first" keeps a chain's NEAREST branch. Locked by test-sort-modes.
    const _dedupedPool = dedupePlaces(dealsOnly ? _distFiltered.filter((p) => offers[p.id]) : _distFiltered, !searchMode, sortBy === "near" ? nearestBranch : betterPlace);
    let viewBase;
    if (comparatorFor(sortBy)) {
      // near: distance ascending · rated: v6.42 shared Top-rated comparator
      // (displayed Wayfind Score, locked by test-top-rated) · price: low → high.
      viewBase = sortPlacesBy(_dedupedPool, sortBy);
    } else {
      viewBase = Ranking.rankByConditions(_dedupedPool, _viewCtx, (p) => placeScore({ quality: p.wfScore, unratedBase: UNRATED_LAST, faveTier: faveTier(p), featured: featuredBoost(p), evidence: creatorEvidenceTerm(p), trend: p.trending ? TRENDING_BONUS : 0 }));
      // Near-first rule: with 5+ options inside 12 miles, nothing past 20 may outrank them.
      const _nc = viewBase.filter((p) => p && p.distMi != null && p.distMi <= 12).length;
      if (_nc >= 5) viewBase = [...viewBase.filter((p) => !(p.distMi != null && p.distMi > 20)), ...viewBase.filter((p) => p.distMi != null && p.distMi > 20)];
    }
    // v8.48 — THE COUNT AND THE CARDS MUST BE THE SAME LIST (live incident,
    // 2026-08-25, owner: "all of the menus are showing empty when we have sooo
    // many place cards"). PlaceCard has refused rows with no rating signal since
    // v6.39 (`if (!cardComplete(p)) return null`), but this list was never gated
    // on the same rule — so a pool of unrenderable rows produced a feed that
    // counted 21 spots, rendered none, and printed "That's all 21 spots" under
    // the blank. FREE MODE made that pool the common case (its Pro field mask
    // omits the Enterprise-billed rating/userRatingCount), which is why the
    // symptom was site-wide and looked like a total outage rather than thin data.
    //
    // Gating HERE, at the one place the browse pool is finalised, makes the
    // failure honest on every surface that reads `view`: the result count, the
    // "That's all N" line, the beach-conditions rows and the map all describe the
    // cards actually on screen, and an empty pool now falls into the real
    // "Nothing here right now" branch with a widen/relax action instead of
    // rendering a silent void. A data regression can still lose places; it can no
    // longer look like a broken page.
    const view = viewBase.filter(cardComplete);
    return view;
  }, [places, cat, sub, sliderMi, dealsOnly, offers, searchMode, sortBy, weather, browseMinute, trendTick]);
  // 2026-10-06 (richer cards): ask /api/known-for for the cards the user can actually
  // SEE first. loadBlurbs only ever requested the first 40 ids of the UNSORTED fetch
  // order, so the top-ranked rows often got no why line. Keyed on the sorted ids.
  const _viewTopIds = view.slice(0, 40).map((p) => [p.id, savedPlaceCopyId(p)].join(":")).join(",");
  useEffect(() => { if (_viewTopIds) fetchKnownFor(view.slice(0, 40)); }, [_viewTopIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // Consolidate the FULL ranked pool before selecting the hero. Doing this
  // after removing the hero stranded its children as peer recommendations:
  // SeaWorld could become the hero while Bayside Stadium survived below as if
  // it were an independently visitable destination. The parent keeps its
  // original rank and carries its in-park highlights into both card and detail.
  const consolidatedView = useMemo(() => {
    try { return consolidateDestinations(view).places; }
    catch (e) { return view; }
  }, [view]);
  // Explore now opens on a single standout, just like the home screen. Prefer a
  // place you can actually go to now; the rest of the ranked list follows below.
  // The hero sits directly under the sort control, so under an explicit sort
  // it is simply row 1 — picking "the first open one" put a 15 mi card above
  // a 0.4 mi one. Open-now still wins exact ties (lib/sortModes.js).
  const exHero = (!loading && consolidatedView.length > 0) ? (comparatorFor(sortBy) ? consolidatedView[0] : (consolidatedView.find((p) => liveOpen(p) === true) || consolidatedView[0])) : null;
  const exHeroSl = exHero ? scoreLabel(exHero.wfScore) : null;
  const restView = exHero ? consolidatedView.filter((p) => p && p.id !== exHero.id) : consolidatedView;

  // 2026-09-23 — can the "Wayfind 5 more spots" control ask the SERVER for
  // another page? Only when the last inv=1 read's meta still matches this
  // exact cat/sub/center (a category/location change already re-ran the
  // fetch effect above and overwrote invMoreRef with fresh — or cleared —
  // meta, so a stale "yes" from a different query can never leak through).
  const invMoreCanContinue = !!(invMoreRef.current && invMoreRef.current.hasMore
    && invMoreRef.current.cat === cat && invMoreRef.current.sub === sub
    && invMoreRef.current.centerKey === (center ? `${center.lat},${center.lng}` : null));
  // The SAME control's server continuation. Once every already-loaded row is
  // revealed (restView.length <= visibleCount) and the route said hasMore,
  // this fetches the next page instead of the list quietly ending at 400 —
  // same URL shape, same mapInventoryRow normalization, same dedupe-by-id;
  // appended places then run through the SAME view/restView pipeline above
  // (ranking, dedupePlaces, cardComplete) as the first page. No new UI
  // element: this only changes what the existing button's onClick does once
  // it runs out of already-loaded rows to reveal.
  const loadMoreInventory = async () => {
    const meta = invMoreRef.current;
    const centerKey = center ? `${center.lat},${center.lng}` : null;
    if (invMoreLoadingRef.current || !meta || !meta.hasMore || meta.cat !== cat || meta.sub !== sub || meta.centerKey !== centerKey) {
      setVisibleCount((c) => c + 5);
      return;
    }
    invMoreLoadingRef.current = true;
    try {
      const r = await fetch(`/api/places/search?q=inventory&lat=${center.lat.toFixed(4)}&lng=${center.lng.toFixed(4)}&radius=${meta.m}&n=400&cat=${encodeURIComponent(cat)}&inv=1${sub && sub !== "all" ? `&sub=${encodeURIComponent(sub)}` : ""}&schema=${INV_LIST_SCHEMA}&offset=${meta.offset}`);
      // 2026-09-23 (fix round, item 5) — a FAILED continuation page (the route
      // now answers 503 + no-store) must not be read as "the next page is
      // empty" — leave hasMore/offset untouched so another tap retries it.
      if (!r.ok) return;
      const j = await r.json();
      // 2026-09-23 (fix round, item 6a) — RE-CHECK AFTER THE AWAIT. The guard
      // above only proves the query matched when this fetch STARTED; a
      // category/location change mid-flight re-runs the fetch effect, which
      // overwrites invMoreRef.current with a DIFFERENT query's meta (see
      // _invAll, above). Writing THIS page's rows into `places` under a now-
      // different cat/sub/center would silently mix two queries' results —
      // the stale-async race the audit flagged — so drop it instead.
      const liveMeta = invMoreRef.current;
      const stillCurrent = liveMeta && liveMeta.cat === meta.cat && liveMeta.sub === meta.sub && liveMeta.centerKey === meta.centerKey && liveMeta.m === meta.m;
      if (!stillCurrent) return;
      const raw = Array.isArray(j.places) ? j.places : [];
      const mapped = raw.map((x) => mapInventoryRow(x, center)).filter((p) => p && p.name);
      invMoreRef.current = { ...liveMeta, hasMore: !!j.hasMore, offset: nextPageOffset(j, meta.offset, raw.length) };
      setPlaces((prev) => {
        const seen = new Set((prev || []).map((p) => p && p.id));
        const add = mapped.filter((p) => p && p.id && !seen.has(p.id));
        if (!add.length) return prev;
        // 2026-09-23 (fix round, item 3) — tell the setVisibleCount(5) reset
        // effect that THIS `places` change is an append, not a new result set,
        // so it does not collapse the list it was just asked to grow.
        invAppendingRef.current = true;
        return [...prev, ...add];
      });
    } catch (e) {
      // best-effort — leave hasMore as-is so another tap can retry the page
    } finally {
      invMoreLoadingRef.current = false;
      setVisibleCount((c) => c + 5);
    }
  };

  // 2026-08-08: THE UNIFIED TREND SIGNAL on the home pool (lib/trendSignal.js
  // — real foot traffic + major-event proximity, never a paid input).
  // attachTrendSignals MUTATES the place objects in `places`, so every list
  // derived from them on the next render (applyAffinity's copies, viewBase,
  // the sheets' pools) reads the same flag: the placeScore `trend` term ranks
  // it, displayedWfScore shows it (shown == sorted), and the card renders the
  // 🔥 reason. The tick only forces that re-render once decoration lands;
  // everything fails soft to "nothing trends".
  // Same IDs can have new row objects after hours/member enrichment. Decorate
  // those current objects, and cancel the completion of any abandoned pool.
  const _trendEvents = foryouEvents && foryouEvents.length ? foryouEvents : events;
  useEffect(() => {
    const pool = (places || []).slice(0, 150).filter((p) => p && p.id);
    if (!pool.length) return;
    let dead = false;
    (async () => {
      try {
        await attachTrendSignals(pool, { events: _trendEvents || [] });
        if (!dead) setTrendTick((t) => t + 1);
      } catch (e) {}
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, _trendEvents]);

  // v6.57: one batched read of water quality + popularity for every beach
  // card currently on screen, instead of a fetch per card. Both signals are
  // DB-backed (wf_beach_water / wf_place_popularity_scored) and safely
  // batchable via .in(); live wind/wave/red-tide stay in the detail sheet
  // only (those are single-point upstream APIs with no batch mode).
  // v8.19 (owner, fifth report): the water read is GEO-based now. The old
  // .in(place_id) join only lit the ~32 exact sampled ids while the same
  // physical beach exists under many Google place_ids — which is why "the
  // water quality" kept not appearing however fresh the samples were. The
  // wf_beach_water_geo view carries station coordinates; each on-screen
  // beach card takes its exact row when one exists, else the nearest
  // sampled station within 1.5mi (lib/waterStations.js — never a guess,
  // never a neighbor town's reading).
  const _beachRows = view.filter((p) => p && p.id && isBeach(p)).slice(0, 80);
  const _beachIds = Array.from(new Set(_beachRows.map((p) => p.id)));
  useEffect(() => {
    if (!_beachIds.length || !supabase) return;
    let dead = false;
    (async () => {
      try {
        const lats = _beachRows.map((p) => Number(p.lat)).filter(Number.isFinite);
        const lngs = _beachRows.map((p) => Number(p.lng)).filter(Number.isFinite);
        const pad = 0.05; // ~3.5mi — covers NEAR_STATION_MI with margin
        const wqQ = lats.length
          ? supabase.from("wf_beach_water_geo").select("beach_place_id,result,advisory,sampled_at,lat,lng")
              .gte("lat", Math.min(...lats) - pad).lte("lat", Math.max(...lats) + pad)
              .gte("lng", Math.min(...lngs) - pad).lte("lng", Math.max(...lngs) + pad)
          : supabase.from("wf_beach_water").select("beach_place_id,result,advisory,sampled_at").in("beach_place_id", _beachIds);
        const [{ data: wq }, { data: pop }] = await Promise.all([
          wqQ,
          supabase.from("wf_place_popularity_scored").select("place_id,tier2_popularity").in("place_id", _beachIds),
        ]);
        if (dead) return;
        const next = {};
        const matched = waterForBeaches(_beachRows, wq || []);
        Object.keys(matched).forEach((id) => { next[id] = { ...(next[id] || {}), water: matched[id] }; });
        (pop || []).forEach((r) => { next[r.place_id] = { ...(next[r.place_id] || {}), popularityPct: r.tier2_popularity }; });
        setBeachSignals((prev) => ({ ...prev, ...next }));
      } catch (e) {}
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_beachIds.join(","), supabaseReady]);


  const exploreList = (
    <>
      {/* v3.7 Phase 2: "Good evening" header (greeting, weather, Pick for me, Experiences button, experience pills) hidden per request. The ranked list below is computed from the same place data, unaffected. Experiences moved to the ✨ Nearby control in the sort row. */}
      <div style={{ padding: "10px 2px 6px" }}>
        {loading ? <Loader label="Finding the best spots" pad="0" /> : (
          <>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.text, letterSpacing: "-0.3px" }}>{searchLabel || picksHeader(cat)}</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
              <div style={{ fontSize: 12.5, color: C.muted }}>
                {view.length} result{view.length === 1 ? "" : "s"} ·{" "}
                <span style={{ color: C.accent, fontWeight: 700 }}>
                  {sortBy === "near" ? "nearest first" : sortBy === "rated" ? "Wayfind Score, best to worst" : "ranked by fit"}
                </span>
              </div>
              {searchLabel && (
                <button onClick={() => { setSearchMode(false); setSearchLabel(""); setSortBy("near"); }} style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, background: C.card, border: `1px solid ${C.border}`, borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>Clear ×</button>
              )}
            </div>
          </>
        )}
      </div>
      {!loading && (
        <div style={{ padding: "0 2px 10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 4 }}>
            {browseCat !== "attractions" && <SortControl sortBy={sortBy} onSort={(k) => setSortBy(k)} mi={sliderMi} onMi={(m) => { autoRadiusRef.current = false; setSliderMi(m); const mm = Math.round(m * 1609.34); if (mm > (searchRadius || 0)) setSearchRadius(mm); }} where={locName ? locName.split(",")[0] : ""} dealsAvailable={Object.keys(offers).length > 0} dealsOnly={dealsOnly} onDeals={setDealsOnly} />}
          </div>
        </div>
      )}
      {exHero && (
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.7, textTransform: "uppercase", color: C.accent, margin: "2px 2px 8px" }}>Best move right now</div>
      )}
      {exHero && (() => {
        const open = liveOpen(exHero);
        const badgeIcon = open === true ? "✨" : "📍";
        const badgeText = open === true ? "Open now · top pick" : "Top pick nearby";
        return (
          <div style={{ marginBottom: 16, border: `1.5px solid ${C.accent}`, borderRadius: 18, overflow: "hidden", background: `linear-gradient(160deg, rgba(255,150,70,.10) 0%, ${C.card} 60%)`, boxShadow: "0 6px 24px rgba(0,0,0,.35)" }}>
            <div onClick={() => openDetail(exHero)} role="button" tabIndex={0} onKeyDown={KB_CLICK} aria-label={`Open ${exHero.name || "featured place"}`} style={{ cursor: "pointer" }}>
              <div style={{ position: "relative" }}>
                <FallbackImg src={exHero.photo} icon="📍" style={{ width: "100%", height: 185, objectFit: "cover", display: "block" }} />
                <div style={{ position: "absolute", top: 12, left: 12, display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(0,0,0,.62)", border: `1px solid ${C.accent}80`, borderRadius: 999, padding: "5px 11px", backdropFilter: "blur(4px)" }}>
                  <span style={{ fontSize: 12 }}>{badgeIcon}</span>
                  <span style={{ fontSize: 10, fontWeight: 800, color: C.accent, textTransform: "uppercase", letterSpacing: "0.7px" }}>{badgeText}</span>
                </div>
              </div>
              <div style={{ padding: 16 }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: C.text, lineHeight: 1.2 }}>{exHero.name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  {exHeroSl && <span style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{exHeroSl.word}</span>}
                  {exHeroSl && <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted }}>{exHeroSl.s}/10</span>}
                  <PlaceScoreChip p={exHero} size={13} />
                  {exHero.reviews != null && <span style={{ fontSize: 12, color: C.muted }}>· {exHero.reviews.toLocaleString()} reviews</span>}
                  {open === true && <span style={{ fontSize: 12, fontWeight: 700, color: C.green }}>· Open now</span>}
                  {open === false && <span style={{ fontSize: 12, fontWeight: 700, color: exHero.nextOpen && exHero.nextOpen.today ? C.gold : C.red }}>· {exHero.nextOpen && exHero.nextOpen.today ? exHero.nextOpen.label : "Closed"}</span>}
                  <PlaceDistance place={exHero} prefix="· " style={{ fontSize: 12, color: C.muted }} />
                </div>
                {blurbLine(blurbs[exHero.id]) && <div style={{ fontSize: 13.5, color: C.light, lineHeight: 1.5, marginTop: 10 }}><span style={{ color: C.accent, fontWeight: 800 }}>Why: </span>{blurbLine(blurbs[exHero.id])}</div>}
              </div>
            </div>
          </div>
        );
      })()}
      {err && <div style={{ color: C.red, fontSize: 13, padding: "4px 2px 12px" }}>{err} <span onClick={() => setFeedRetry((t) => t + 1)} style={{ color: C.accent, fontWeight: 800, cursor: "pointer", marginLeft: 6 }}>Retry ↻</span></div>}
      {!loading && !err && view.length === 0 && (() => {
        // Outside coverage: the shared Florida city options (renderCoverageGap).
        if (feedGap) return renderCoverageGap();
        const hasFilters = (sub && sub !== "all") || (vibe && vibe !== "all") || dealsOnly;
        return (
          <div data-feed-recovery="empty" style={{ textAlign: "center", padding: "48px 24px", color: C.muted }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><NavIcon name={cat} color={C.muted} size={38} /></div>
            <strong style={{ display: "block", color: C.light }}>Nothing here yet</strong>
            <span style={{ fontSize: 13 }}>We're adding great spots near you. Try another category, or search a bigger city nearby for the full list.</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 14 }}>
              {hasFilters && <button type="button" onClick={() => { setSub("all"); setVibe("all"); setDealsOnly(false); }} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: "none", background: C.accent, color: "#0D1117", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>Reset filters</button>}
              {sliderMi < 60 && <button type="button" onClick={() => { autoRadiusRef.current = false; setSliderMi(60); setSearchRadius(Math.round(60 * 1609.34)); }} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>Widen to 60 mi</button>}
              <button type="button" onClick={() => setFeedRetry((t) => t + 1)} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>Try again</button>
            </div>
          </div>
        );
      })()}
      <div className="wf-place-card-list">
      {restView.slice(0, 3).map((p, i) => (
        <PlaceCard key={p.id} p={p} onPlaceEnriched={onBrowsePlaceEnriched} rank={i + 1} saved={isSaved(p.id)} liked={!!liked[p.id]} disliked={!!disliked[p.id]} onDetail={() => openDetail(p)} onSave={() => quickSaveFavorite(p)} onLike={(e) => toggleLike(e, p)} onDislike={(e) => toggleDislike(e, p)} onShareCard={(pl) => { try { addShared(pl); giveawayMark(pl.id); } catch (e) {} }} line={blurbs[p.id]} onBadge={openExperience} onCuisineTap={openCuisine} beachSignal={beachSignals[p.id]} city={cityNow} />
      ))}
      </div>
      {restView.length > 3 && hookCards.length > 0 && (
        <HooksBanner hooks={hookCards} likedIds={hookLikes} totalLiked={hookLikes.size} onOpen={openHook} onLike={onHookHeart} allPlaces={[...(suggested || []), ...places].filter(Boolean)} isDesktop={isDesktop} />
      )}
      {renderWorldCupCard(false)}
      {renderUniqueFinds()}
      {homeRolling && (
        <>
          <style dangerouslySetInnerHTML={styleHtml("@keyframes wfDiceSpin{0%{transform:rotate(0deg) scale(1)}50%{transform:rotate(180deg) scale(1.14)}100%{transform:rotate(360deg) scale(1)}}")} />
          <div style={{ position: "fixed", bottom: "calc(84px + env(safe-area-inset-bottom))", right: 16, zIndex: 60, pointerEvents: "none", width: 62, height: 62, borderRadius: 16, background: "linear-gradient(135deg, #7C3AED, #4C1D95)", boxShadow: "0 10px 30px rgba(124,58,237,.55)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, animation: "wfDiceSpin .7s linear infinite" }}>{homeDiceFace}</div>
        </>
      )}
      <div className="wf-place-card-list">
      {restView.slice(3, visibleCount).map((p, i) => (
        <PlaceCard key={p.id} p={p} onPlaceEnriched={onBrowsePlaceEnriched} rank={i + 4} saved={isSaved(p.id)} liked={!!liked[p.id]} disliked={!!disliked[p.id]} onDetail={() => openDetail(p)} onSave={() => quickSaveFavorite(p)} onLike={(e) => toggleLike(e, p)} onDislike={(e) => toggleDislike(e, p)} onShareCard={(pl) => { try { addShared(pl); giveawayMark(pl.id); } catch (e) {} }} line={blurbs[p.id]} onBadge={openExperience} onCuisineTap={openCuisine} beachSignal={beachSignals[p.id]} city={cityNow} />
      ))}
      </div>
      {!loading && (restView.length > visibleCount || invMoreCanContinue) && (
        <MoreSpotsButton onClick={() => { if (restView.length > visibleCount) setVisibleCount((c) => c + 5); else loadMoreInventory(); }} />
      )}
    </>
  );

  // G1: warm every extracted screen chunk so the first tap on the dice, Saved,
  // Itinerary, Coupons, or Events rarely waits on the network. 2026-11-13: one
  // chunk at a time, after the first screen's data burst, never all 17 in the
  // same idle slice as the feed's own fetches (lib/chunkWarmup.js has the
  // measurement; scripts/test-chunk-warmup.mjs locks it).
  useEffect(() => warmChunksInSequence(SCREEN_LOADERS), []);

  // G1: the one ctx bag handed to the extracted screens. Every hook stays in
  // PageInner — screens are render-only and read state/callbacks/module
  // helpers from here. Add members as later phases extract more surfaces.
  const ctx = {
    // shared navigation + card actions
    setScreen, openDetail, openExperience, openCuisine, openVenue, quickSaveFavorite, isSaved, liked, disliked, toggleLike, toggleDislike, addShared, giveawayMark, blurbs, blurbLine, logEvent, requireAuth,
    // module-scope components + helpers the screens render with
    PlaceCard, CategoryMenu, StateBadge, Loader, FallbackImg, AreaInsight, experienceBadges, cityFixM, liveOpen, iconForPlace, openExternal,
    // surprise
    surprisePick, surprisePool, surpriseLoading, setSurprisePick, rerollSurprise, surpriseWhy,
    // coupons
    cpnOffers, cpnOffersStatus, locResolved, pickCouponCenter, recenterToMe, savedCoupons, clipCoupon, toggleSaveCoupon, copyCouponCode, shareCoupon, walletOpen, setWalletOpen, couponHandoff,
    // saved
    activeList, setActiveList, sysFolder, setSysFolder, setNewListOpen, user, setAuthOpen, signOutUser, deleteAccountUser, lists, setListMenu, likedItems, dislikedItems, sharedItems, shareList, deleteList, rollDice,
    // personalization (v6.56): the taste consent + entry point live at the
    // bottom of Favorites, not on the home feed — and only for signed-in
    // users, which is why nothing here needs the auth primitives: the
    // Favorites render site already walls the whole screen.
    personalize, setConsent, setTasteOpen, tasteVecState,
    // itinerary
    activeTrip, setActiveTrip, trips, setTrips, tripNoteEdit, setTripNoteEdit, tripMoveFor, setTripMoveFor, sub, openBrowse, reservations, removeRes, saveResConf,
    itineraryFlags, shareTrip: shareItinerary, sharedItinerary, setSharedItinerary,
    // shared list
    sharedList, setSharedList,
    // events
    events, eventCat, setEventCat, eventDate, setEventDate, locName, center, submitSearch, eventsLoading, eventsUnavailable, eventsError, loadEvents, eventSegmentMeta, dedupeEvents, formatEventDate, eventCategory, recurrenceLabel, cleanVenueName, eventCTA, ticketUrl, eventUseImage,
    eventsTours, eventBucket, EVENT_BUCKETS, // v6.14 Events redesign: Tours chip + Community bucket
    // sheets (G2): drag-to-dismiss handlers shared by every sheet
    sheetDragStart, sheetDragMove, sheetDragEnd,
    // hookDetail sheet
    hookDetail, setHookDetail, hookLikes, suggested, places, offers, isDesktop, hkSort, setHkSort, hkMi, setHkMi, hkDeals, setHkDeals, weather, cityNow, dedupePlaces, placesForHook, pickReason, isNightNow, toggleHookLike, saveHookList, setMapListOverride, setMapListSession, setScopeOpen, chooseThanksgivingLocation, listShareUrl, shareLink, showToast, buildListShareUrl, whyFirst, Critter, SortControl, openCurated,
    // place-suggestion flow (v6.53) — user-submitted places, stored pending review
    sugOpen, setSugOpen, sugQuery, setSugQuery, onSugQueryChange, sugSuggestions, setSugSuggestions, sugPicked, setSugPicked, sugNote, setSugNote, sugBusy, sugDone, pickSugSuggestion, submitPlaceSuggestion,
    // account sheet
    accountOpen, setAccountOpen, wfShowDiag, BUILD_ID,
    // menu sheet (6 sub-states incl. weather)
    menuSheet, setMenuSheet, pickCat, openSurprise, libraryEvents, primaryCategory, foryouEvents, whyNow, searchRadius, setPendingRadius, setRadiusSheet, rollLunchPick, homeRolling, homeDiceFace, rollHistory, lunchAttemptsUsed, INTENTS, intent, setIntent, moonImgName, weatherAdvisory, wayfindWeatherTake, uvLabel, shareWeather,
    // auth + password-recovery sheets
    authOpen, authMode, setAuthMode, isStandalone, signInWithProvider, authEmail, setAuthEmail, authPassword, setAuthPassword, passwordAuth, authSending, resetSending, sendPasswordReset, recoveryOpen, setRecoveryOpen, newPw, setNewPw, newPw2, setNewPw2, pwSaving, saveNewPassword, authReady,
    // detail sheet (G3)
    detail, setDetail, detailExtra, setLightbox, reviewsOpen, setReviewsOpen, hoursOpen, setHoursOpen, venueEvents, venueEventsLoading, venueEventsOpen, setVenueEventsOpen, videos, videosLoading, beachCond, beachCondLoading, insight, insightLoading, insightFull, insightFullLoading, showMore, viaTours, debugOn, placeComments, setPlaceComments, commentType, setCommentType, placePosts, setPlacePosts, confirmDel, setConfirmDel, taInfo, insider, detailContext, myVotes, communityVotes, galleryRef, noteRef, scrollGallery, loadFullInsight, addReservation, handleVote, loadVenueEvents, placeShareUrl, FeaturedTag, curatedNote, curatedFor, wayfindNotes, betterAlternatives, similarPlaces, relatedPicks, detailGuides: railMenu && Array.isArray(railMenu.guides) ? railMenu.guides : null, placeKind, isBeach, beachSignals, isSharedPlaceArrival: !!initialPlaceId, isOnTrip, addToItinerary,
    // social find sheet (v6.93) — the "bookshelf" of curated creator-video
    // places: the place+video the user tapped in from, every other nearby
    // find (for the "more near you" strip), and the region-availability list
    // for the "not here yet" recommendation mode.
    //
    // v9 (2026-09-02, WO9) — videoHeroPlaces/socialFindRegions/
    // socialFindByCity/socialFindStats no longer precomputed here; the sheet
    // derives them itself from `screen` (added below) plus center/suggested/
    // places/locName/dedupePlaces, all already passed through ctx elsewhere.
    socialFind, setSocialFind, screen,
    // map screen (G4)
    mapMode, setMapMode, mapBrowse, setMapBrowse, mapPool, mapListOverride, searchMode, map3D, setMap3D, mapRetryKey, setMapRetryKey, mapDefaultAppliedRef, categoryChosenRef, cat, setCat, setSub, setVibe, sortBy, deviceLoc, locApprox, mapCameraRef, mapSearch, setMapSearch, mapCatRev, mapUrlLens, setMapUrlLens, mapUrlPlaceId, setMapUrlPlaceId, searchMapArea, mapFocus, setMapFocus, setMapSearchOpen, mapDate, setMapDate, mapPreview, setMapPreview, mapDrawer, setMapDrawer, eventPreview, setEventPreview, view, featuredBoost, MapView, Hol,
    // experience badge screen (G4)
    activeBadge, setActiveBadge, EXPERIENCES, expPlaces, expMi, setExpMi, expSort, setExpSort, expTours, expLoading, momentPicks, setBrowseCat, ViatorRail, intentScopeLabel,
    // intro overlay (G4) — the 3.2s auto-show timer stays in PageInner, flips introOpen
    introOpen, setIntroOpen, introSel, setIntroSel, introTriggerRef,
  };

  // v8.2 — ONE destination handler for BOTH nav bars. The bottom bar owned this
  // body inline; the top row needs the identical behaviour, and two copies of
  // "reset every open sheet, then switch screen, then scroll to top" is how one
  // of them ends up forgetting a setter and leaving a stale list open behind
  // the new screen.
  const goDestination = (id, active) => {
    // v8.41 — a destination is a DIFFERENT PLACE, so any landing still settling
    // on the feed's results has been overruled and must let go of the scroll
    // (this function does its own scroll-to-top two lines down). Without this
    // the two would both be steering for the rest of the landing's ceiling.
    cancelLanding();
    if (id === "home" && active) { setBrowseCat(null); setMoodPick(null); setSub("all"); }
    setActiveList(null); setSysFolder(null); setListMenu(null); setRenamingList(null);
    setActiveTrip(null); setTripNoteEdit(null); setTripMoveFor(null); setMapListOverride(null);
    setNavShortcuts(false);
    if (id === "home") { openSuggested(); } else { setScreen(id); }
    try { if (scrollRef.current) scrollRef.current.scrollTo({ top: 0 }); window.scrollTo(0, 0); } catch (e) {}
  };

  // The wordmark is a deliberate fresh-home action. Back/Forward restores a
  // reader's place; tapping the brand returns to the top-level poster shelf.
  // Keep those contracts separate so position memory never turns the logo into
  // a no-op at the footer or reopens a poster the reader meant to leave.
  const returnHomeTop = () => {
    cancelLanding();
    cancelPositionRestore.current?.();
    cancelPositionRestore.current = null;
    posRestore.current = null;
    browseReturn.current = null;
    setActiveList(null); setSysFolder(null); setListMenu(null); setRenamingList(null);
    setActiveTrip(null); setTripNoteEdit(null); setTripMoveFor(null); setMapListOverride(null);
    setNavShortcuts(false);
    try {
      sessionStorage.removeItem("wf_poster_position");
      const entryKey = positionEntryKey();
      const saved = JSON.parse(sessionStorage.getItem("wf_pos_entry_" + entryKey) || sessionStorage.getItem("wf_pos") || "null");
      if (saved && typeof saved === "object") {
        const home = { ...saved, screen: "suggested", cat: "food", browseCat: null, browseReturn: null, sub: "all", vibe: "all", top: 0, anchor: null, horizontal: [], poster: null, ts: Date.now() };
        sessionStorage.setItem("wf_pos", JSON.stringify(home));
        sessionStorage.setItem("wf_pos_entry_" + entryKey, JSON.stringify(home));
      }
    } catch {}
    try { window.dispatchEvent(new Event("wf:home")); } catch {}
    openSuggested();
    try { if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, left: 0, behavior: "auto" }); } catch {}
  };

  // v8.2 — THE RAIL BAND, as one named expression, because it no longer renders
  // inside .wf-col-main and a band that spans the page should not be indented
  // three levels into a column it has left. Every prop is unchanged and every
  // prop is still server data — test-first-screen reads exactly this block to
  // prove it.
  // v8.87 — THE EVENTS RAIL WAS BUILT, RANKED, MONETIZED, AND RENDERED FOR
  // NOBODY. Owner, 2026-08-28, by voice: "we don't even have an events, uh,
  // rail. Like, we gotta develop an events rail. for, like, concerts and
  // tickets."
  //
  // He was right about the surface and wrong only about the cause. Every part
  // of it exists and has for a year: the nine-provider feed
  // (app/api/events/route.js), the owner's own best-first ranking
  // (lib/frontEvents.js bestFirst — "I want to display the best events"),
  // EventRailCard with its save / like / dislike / share / category wiring, and
  // EV_RAIL_MIN_H reserving its exact measured height so the skeleton swap
  // moves nothing. What did not exist was a single JSX reference. `const
  // eventsRailSlot = …` was computed inside the `screen === "suggested"` IIFE
  // and then dropped on the floor — grep found the identifier exactly twice in
  // 12k lines: the declaration, and a comment claiming it renders "as section
  // nine of BestNearby". It renders in no section at all.
  //
  // THIS IS THE §"REACHABILITY IS TRANSITIVE" TRAP IN CLAUDE.md, in its purest
  // form: the code is present, correct, imported, type-checked, bundled and
  // dead. `next build` cannot see it — an expression that is never rendered is
  // legal JavaScript — and no guard asked whether the value was USED.
  //
  // So it moves OUT to the component body, where the consumer is, and is handed
  // to <DaypartRail> as the events tile's drop. That also answers the second
  // half of the owner's message: v8.86 made `events` LEAD the afternoon, and a
  // tile that leads a band must open something. Until now it navigated away to
  // the events screen; now it opens concerts and tickets in place, and the
  // navigation survives as the "See every event" button inside the drop.
  //
  // scripts/check-events-rail-renders.mjs fails the build if it goes dark
  // again — it asserts the value reaches JSX, not merely that it is declared.
  // v7.06 — THE EVENTS RAIL, built ONCE and handed to the menu (owner,
  // 2026-08-09: "i also want to add events into this list"). Same
  // pipeline it has always run — dedupeEvents, the owner's
  // frontPageEvents chain, the disliked filter — and the same
  // EventRailCard. It renders as section nine of BestNearby instead of
  // as a separate heading below the promo deck.
  //
  // The RESERVE travels with it: EV_RAIL_MIN_H is the floor here now,
  // and the loading state renders the same box, so the skeleton -> live
  // swap inside the menu moves nothing.
  // A THUNK, not a node. The rail is behind a tap, so building 24
  // EventRailCards on every render of a 12k-line component would be work done
  // for a drop that is closed — and it is what would make `eventsSlot` a
  // CONTENT prop under scripts/test-first-screen.mjs's rule rather than a
  // callable read only inside the drop, alongside memberSignalsFor and
  // applyMemberSignal. Nothing here is allocated until the events tile opens.
  // Specialty selectors travel with the lazy poster that needs them. Keeping
  // this dependency out of home's eager imports protects first-load JS.
  const eventsRailSlot = (mode = "events", selectPosterEvents = null) => {
    if (foryouEvents === null) {
      if (["night-out", "date-night", "summer-sports", "today-entertainment", "trending"].includes(mode)) return { pending: true, byRail: {} };
      return (
        <div className="wf-rail wf-rail-events" aria-hidden="true" role="status" aria-busy="true" style={{ minHeight: EV_RAIL_MIN_H, overflow: "hidden" }}>
          <PlaceCardSkeleton count={2} as="div" />
        </div>
      );
    }
    const evs = dedupeEvents(foryouEvents || [], true);
    const usable = evs.filter((e) => e && e.dest);
    const fp = frontPageEvents(usable, eventBucket);
    // v6.69 (owner: "I want to display the best events"). bestFirst
    // ranks by stature then imminence; RAIL_CHAIN's category order is
    // still what the events TAB runs. See lib/frontEvents.js.
    const shown = bestFirst(fp.usable, eventBucket, fp.featured).filter((e) => eventSignals.disliked[e.id] !== true).slice(0, 24);
    const renderEventCard = (e, rank, ticketSurface = "home_events") => (
      <EventRailCard onLog={logEvent}
        key={e.id}
        event={e}
        rank={rank}
        ticketSurface={ticketSurface}
        relativeLabel={eventWhenLabel(e)}
        saved={!!savedEvents[e.id]}
        liked={eventSignals.liked[e.id] === true}
        disliked={eventSignals.disliked[e.id] === true}
        onSave={() => saveEventItem(e)}
        onLike={() => toggleEventSignal(e, "liked")}
        onDislike={() => toggleEventSignal(e, "disliked")}
        onCategory={(bucket) => { try { logEvent("event_category_open", null, { bucket, src: "rail_chip" }); } catch (er) {} setEventCat(bucket === "community" ? "local" : bucket); setScreen("events"); }}
        onCopied={() => showToast("Event link copied")}
      />
    );
    const posterSurface = (modeName, railId) => {
      if (modeName === "night-out") return "night_out_" + railId;
      if (modeName === "date-night") return "date_night_" + railId;
      if (modeName === "summer-sports") return "summer_" + railId;
      if (modeName === "today-entertainment") return "today_" + railId;
      if (modeName === "trending") return "trending_" + railId;
      return "home_events_" + railId;
    };
    if (["night-out", "date-night", "summer-sports", "today-entertainment", "trending"].includes(mode)) {
      const rows = typeof selectPosterEvents === "function" ? selectPosterEvents(fp.usable.filter((event) => eventSignals.disliked[event.id] !== true), { mode, center, bucketOf: eventBucket }) : {};
      const posterPool = fp.usable.filter((event) => eventSignals.disliked[event.id] !== true);
      return {
        pending: false,
        failed: foryouEventsFailed,
        byRail: Object.fromEntries(Object.entries(rows).map(([id, events]) => [
          id, events.map((event, index) => renderEventCard(event, index + 1, posterSurface(mode, id))),
        ])),
        // Trending's "Coming up nearby" lead renders as the SAME event card
        // (photo, dates, ticket button) instead of a line of text (owner,
        // 2026-11-27). Looked up by the curated slug; null when this feed
        // does not hold the event, and the caller then links to its page.
        leadCard: mode === "trending" ? (slug) => {
          const event = slug ? posterPool.find((row) => row && row.curatedSlug === slug && row.dest) : null;
          return event ? { id: event.id, node: renderEventCard(event, 1, posterSurface(mode, "lead")) } : null;
        } : undefined,
      };
    }
    if (!shown.length) return null;
    // v8.93 (owner, 2026-08-30): "events itself may need to have multiple rails
    // — also start with concert, then theater, than comedy, then sports."
    //
    // ONE rail of 24 mixed rows made the reader do the sorting: a symphony, a
    // roller derby and an open mic in the same horizontal scroll, with nothing
    // saying which was which until they read each card. These are not degrees
    // of one thing, they are four different evenings, so they get four rails
    // in HIS order — which is also descending by how far ahead people plan.
    //
    // EVERYTHING STILL SHOWS. The four named buckets come first, in order;
    // whatever falls outside them (community, family, film, markets, a
    // business calendar) keeps its own rail at the end rather than being
    // dropped, because a civic event nobody bucketed is still on tonight. An
    // empty bucket renders nothing at all — the empty-rail law.
    const EVENT_RAIL_ORDER = [
      { key: "concerts", title: "Concerts & live music" },
      { key: "theater", title: "Theater & the arts" },
      { key: "comedy", title: "Comedy" },
      { key: "sports", title: "Sports" },
    ];
    const named = new Set(EVENT_RAIL_ORDER.map((r) => r.key));
    const groups = EVENT_RAIL_ORDER
      .map((r) => ({ ...r, rows: shown.filter((e) => eventBucket(e) === r.key) }))
      .concat([{ key: "more", title: "Also happening", rows: shown.filter((e) => !named.has(eventBucket(e))) }])
      .filter((g) => g.rows.length);
    const eventRail = (g) => (
      <div key={g.key} style={{ marginBottom: 6 }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, color: "#E7EDF6", margin: "10px 0 4px" }}>{g.title}</div>
        <RailNav railId={"events-" + g.key} count={g.rows.length} unit={g.title.toLowerCase() + " near you"} />
        <div className={"wf-rail wf-rail-events"} data-rail={"events-" + g.key} tabIndex={0} role="region" aria-label={g.title} style={{ minHeight: EV_RAIL_MIN_H }}>
          {g.rows.map((e, i) => renderEventCard(e, i + 1, "home_events_" + g.key))}
        </div>
        {g.rows.length > 1 ? <RailDots railId={"events-" + g.key} count={g.rows.length} /> : null}
      </div>
    );
    return (
      <>
        {/* v7.09 (owner, 2026-08-09) is still in force: "on the last menu the
            Happening near you should be named Events near you." The four
            bucket rails below are a subdivision of that section, not a
            replacement for it, so the section keeps his name and the total —
            and each rail then says which evening it is. */}
        <h3 className="wf-events-railhd" style={{ margin: "2px 0 10px", fontSize: 15, fontWeight: 800, color: "#9AA7C0" }}>
          Events near you <span style={{ fontWeight: 600, opacity: 0.75 }}>· {shown.length}</span>
        </h3>
        {groups.map((g) => eventRail(g))}
        <button type="button" className="wf-railsec-more" onClick={() => { try { logEvent("events_see_all", null, { src: "menu_rail", shown: shown.length, rails: groups.map((g) => g.key).join(",") }); } catch (er) {} setScreen("events"); }}>
          {"See every event \u2192"}
        </button>
      </>
    );
  };

  // First-paint rails origin. `center` stays null until GPS / manual / geo
  // — that is still the visitor location. DaypartRail only needs a POINT so
  // /api/rails can start before locResolved (owner iPhone, 2026-08-29: rails
  // was 200 in 0.44s while the client sat on LOAD_PENDING). When a real
  // center arrives, firstPaintRailOrigin returns it and the rail refetches.
  const inlineRail = readInlineRailHints();
  const railCenter = {
    ...firstPaintRailOrigin({ resolved: center, locResolved, prime: inlineRail.prime, stored: inlineRail.stored }),
    // A denied GPS and refused IP lookup can adopt the seed to start search.
    // Keep serving that bootstrap path without giving its pin a local brief.
    hasLocalOrigin: Boolean(locResolved && center && (
      !isSeedCenter(center) || manualRef.current || (deviceLoc?.lat === center.lat && deviceLoc?.lng === center.lng)
      || usingSavedRecent
    )),
  };
  const railWeather = weather?.originLat === railCenter.lat && weather?.originLng === railCenter.lng
    ? weather : null;

  // Live event poster tiles (Sporting Events, Concerts). They ride the
  // ordinary poster rail below at the same size as every other poster, and
  // read ONLY the canonical active location that the location selector
  // drives -- no separate location state, no independent geolocation.
  const livePosterTiles = useLivePosterTiles({ center: railCenter || center, city: locName });

  const suggestedView = useMemo(() => {
    const list = suggested || [];
    const affinities = computeAffinities(signals);
    // Phase 2: fold the DURABLE per-user taste vector into the category
    // weights so preference persists across sessions, not just this one.
    const _vec = tasteVecRef.current || tasteVecState || {};
    if (_vec.category) for (const [k, v] of Object.entries(_vec.category)) affinities.catW[k] = (affinities.catW[k] || 0) + v * 0.4;
    affinities.tagW = { ..._vec.tag };
    const activeSignals = signals.filter((s) => s.action === "like" || s.action === "dislike");
    const hasTaste = hasLearnedTaste(_vec, activeSignals.length);
    const personalized = personalize === "on" && hasTaste;
    const displayList = dedupePlaces(personalized ? applyAffinity(list, affinities) : list, true);
    return { personalized, displayList };
  }, [suggested, signals, personalize, tasteVecState]);

  const railMenuBand = railMenu ? (
    <div className="wf-fullbleed">
      <DaypartRail
        rails={RAILS}
        livePosters={livePosterTiles}
        places={railMenu.places}
        thin={railMenu.thin}
        guides={railMenu.guides}
        region={railMenu.region}
        citySlug={railMenu.citySlug}
        cityLabel={railMenu.cityLabel}
        lat={railMenu.lat}
        lng={railMenu.lng}
        initialDaypart={railMenu.daypart}
        center={railCenter}
        trendingContext={{ localTrends, weather: railWeather, refreshWeather: refreshTrendingWeather, isSignedIn: !!user }}
        // v8.46 — the drop names the reader's own town in its honest-empty
        // copy, and can hand them the one-tap GPS fix. `recenterToMe` is also
        // the SELF-HEAL for a stored pin whose label and coordinates disagree:
        // it clears wf_center and re-asks the device.
        locName={locName}
        onRecenter={recenterToMe}
        onBrowseCreators={() => setSocialFind({ library: true })}
        // Coconut Grove sponsor tile — geo-gated (sponsorRailNear returns null
        // outside the 20mi gate), pinned to the front of the amazon rail, opens
        // the curated partner sheet on tap. Only when location has resolved.
        sponsor={locResolved && center ? sponsorRailNear(center.lat, center.lng) : null}
        // v8.69 — the PAID place card at the front of its own rail's drop.
        // Resolved in the sponsor effect above (geo gate + flight window +
        // live Wayfind Score), null for every reader outside the bought radius.
        sponsorCard={railSponsorCard}
        onOpenPartner={(pid) => { const c = partnerCollectionById(pid); if (c) openPartnerCollection(c); }}
        onCoverage={setRailsCoverage}
        // Night Out requests the dated inventory as ten exclusive buckets;
        // Date Night still requests the complete legacy event surface.
        eventsSlot={eventsRailSlot}
        isSaved={isSaved}
        isOnTrip={isOnTrip}
        onSave={(e, p) => { try { quickSaveFavorite(p); } catch (er) {} }}
        onItinerary={(e, p) => { try { addToItinerary(p); } catch (er) {} }}
        liked={liked}
        disliked={disliked}
        // v8.17 — a rail card opens the detail SHEET in place instead of a
        // full /p/{id} navigation, so Back closes the sheet and the reader
        // lands exactly where they were: rail still open, scroll intact.
        // (The owner's "everything is gone when I go back" bug.)
        onOpenPlace={(p) => { try { openDetail(p, "rail_menu"); } catch (er) {} }}
        initialRail={initialRail}
        // v8.23 — the rail card's share goes through THE share function, not a
        // second one. shareLink() already solves the ordering that makes this
        // work on iOS (the native sheet must be the first activation-consuming
        // call in the tap — v4.07), prefers the Capacitor sheet inside the app
        // shell, and falls back to the clipboard everywhere else.
        //
        // It returns TRUE when a sheet opened. Deliberately NO onCopied toast
        // here: the card shows "Link copied" on itself, which is both more
        // located and stops the two toasts this had in its first draft.
        // v8.28 — every action the card can render is wired here. Without a
        // handler IconicPlaceCard falls back to <a href="/p/<id>?action=like">,
        // which is why liking from the rail opened the detail page instead of
        // registering the like (owner, 2026-08-20). scripts/check-card-actions.mjs
        // now fails the build if any card surface leaves one dangling.
        // v8.29.6 — ONE onLike here, not two. The merge of PR #888 and this
        // branch left <DaypartRail> carrying onLike and onDislike twice; JSX
        // takes the last silently, so a duplicate is how a working handler is
        // replaced without a diff that looks wrong. `liked`/`disliked` (the
        // maps) and isLiked/isDisliked (the predicates) both stay — the rail
        // reads whichever it was given, and the two thumb surfaces inside it
        // ask in different shapes.
        isLiked={(id) => !!liked[id]}
        isDisliked={(id) => !!disliked[id]}
        onLike={(e, p) => { try { toggleLike(e, p); } catch (er) {} }}
        onDislike={(e, p) => { try { toggleDislike(e, p); } catch (er) {} }}
        memberSignalsFor={(list) => fetchMemberSignals(supabase, list)}
        applyMemberSignal={withMemberSignal}
        // v8.30.1 — THE PLACE CARD'S SHARE, which was never wired (owner,
        // 2026-08-22, screenshot: "the share button on the amazon rail place
        // cards are not working"). `onShareRail` directly below is the TILE's
        // share and has worked since v8.23; the CARD's share prop was simply
        // never passed, so IconicPlaceCard's `if (onShare)` was false and every
        // Share button in every rail drop was a live-looking no-op. On iOS the
        // second, harder tap then produced the text-selection callout over the
        // word "Share" instead of a sheet.
        //
        // Same shareLink() as everywhere else: it owns the iOS ordering (the
        // native sheet must be the first activation-consuming call in the tap
        // — v4.07), prefers the Capacitor sheet inside the app shell, and falls
        // back to the clipboard. The rail hands over the reader's real city and
        // the card's sourced hook, so this link unfurls with both instead of
        // the bare "restaurant · 4.6★" the share audit measured (S2).
        onShare={(p, ctx) => {
          if (!p || !p.id) return;
          try { logEvent("share", p, { kind: "rail_place_card" }); } catch (er) {}
          try {
            shareLink(
              p.name,
              placeShareUrl(p, (ctx && ctx.city) || "", (ctx && ctx.hook) || ""),
              () => showToast("Link copied"),
              fallShareLine("Check out " + p.name + " on Wayfind", p.id, siteTodayStr()),
              () => { try { giveawayMark(p.id); addShared(p); } catch (er) {} },
              { placeId: p.id, city: (ctx && ctx.city) || "" },
            );
          } catch (er) {}
        }}
        onShareRail={(intent) => {
          try { return shareLink(intent.title, intent.url, null, intent.text); }
          catch (e) { return false; }
        }}
      />
    </div>
  ) : null;

  // Which cuisine sheet serves this location, if any. Null outside ~75mi of
  // Orlando / Tampa / Sarasota, and null is the right answer there. Hoisted
  // with discoveryMenu, which is its only reader.
  const eatMetro = center ? cuisineMetroFor(center.lat, center.lng) : null;

  // v8.2 — DECLARED HERE so the header can render it. The Shortcuts row
  // moved into the nav (public/lab/menu.html: body.scopen .scpanel), and the
  // header is built well above the feed. Same component, same handlers, still
  // exactly one render site — see check-home-answer-first, which counts them.
  const discoveryMenu = (
    <DiscoveryMenu
      locName={locName}
      onBest={() => { try { logEvent("discovery_tile", null, { tile: "Best of " + (locName ? locName.split(",")[0] : "your area"), chip: "Top" }); } catch (e) {} goIntent("/best-of"); }}
      onGems={() => { try { logEvent("discovery_tile", null, { tile: "Hidden gems", chip: "Hidden" }); } catch (e) {} goIntent("/hidden-gems"); }}
      onFamily={() => { try { logEvent("discovery_tile", null, { tile: "Family favorites", chip: "Family" }); } catch (e) {} goIntent("/family"); }}
      eatMetro={eatMetro}
      onEat={() => { try { logEvent("discovery_tile", null, { tile: "Pick your mood", chip: "Cravings", metro: eatMetro }); } catch (e) {} goIntent("/eat/" + eatMetro); }}
      onMood={() => { try { logEvent("discovery_tile", null, { tile: "What are you feeling?", chip: "Mood" }); } catch (e) {} setIntroSel([]); introTriggerRef.current = { trigger: "menu", visible_ms: null, attempt: 0 }; setIntroOpen(true); try { logEvent("intro_reopen", null, { src: "discovery_menu" }); } catch (e) {} }}
      onTonight={() => { try { logEvent("discovery_tile", null, { tile: "Perfect for tonight", chip: "Tonight" }); } catch (e) {} goIntent("/tonight"); }}
      onDrive={() => { try { logEvent("discovery_tile", null, { tile: "Worth the drive", chip: "Drive" }); } catch (e) {} goIntent("/worth-the-drive"); }}
      onBudget={() => { try { logEvent("discovery_tile", null, { tile: "Big fun, small budget", chip: "Bargains" }); } catch (e) {} goIntent("/budget"); }}
      onSurprise={() => { try { logEvent("discovery_tile", null, { tile: "Surprise me", chip: "Lunch in My City", experience: "lunch_in_my_city" }); } catch (e) {} setMenuSheet("pick"); }}
    />
  );

  const activitiesParkRail = browseCat === "attractions" && (!sub || sub === "all" || sub === "themeparks") &&
    <ThemeParkRail mode={resolveMetro(locName) === "orlando" ? "orlando" : "flagship"} onOpenPlace={(place) => openDetail(place, "theme_park_activities")} isSaved={isSaved} isOnTrip={isOnTrip} liked={liked} disliked={disliked} onSave={(event, place) => quickSaveFavorite(place)} onItinerary={(event, place) => addToItinerary(place)} onLike={(event, place) => toggleLike(event, place)} onDislike={(event, place) => toggleDislike(event, place)} onShare={(place) => shareLink(place.name + " — found on Wayfind", originUrl("/p/" + encodeURIComponent(place.id)), () => showToast("Link copied"))} />;

  return (
    <div className="wf-xmas-canvas" style={shell}>
    <div className="wf-shell" style={{ ...wrap, maxWidth: undefined }} data-wf-own-theme={screen === "map" ? "map" : undefined}>
      <style dangerouslySetInnerHTML={styleHtml(`@keyframes wfpulse{0%,100%{transform:scale(.8);opacity:.45}50%{transform:scale(1.08);opacity:1}}@keyframes wfdot{0%,80%,100%{opacity:.25}40%{opacity:1}}@keyframes wfbob{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.06)}}${WF_LAYOUT_CSS}${WF_SEARCH_CSS}${WF_PLACE_CARD_CSS}${WF_TASTE_CSS}${WF_RAIL_SECTION_CSS}${WF_RAIL_COLLAPSED_CSS}${WF_ASIDE_CSS}${WF_RAIL_MENU_CSS}`)} />
      {/* Header */}
      <div className="wf-topbar" style={{ background: "#040810", borderBottom: `1px solid ${C.border}`, padding: screen === "map" ? "8px 12px" : "12px 14px", paddingTop: screen === "map" ? "max(8px, env(safe-area-inset-top))" : "max(12px, env(safe-area-inset-top))", flexShrink: 0, position: "relative", zIndex: 20 }}>
        {screen !== "map" && (
        <div className="wf-topbar-row" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
            {/* The owner-supplied original artwork renders as one complete image.
                The logo remains the home control after Home leaves the menu. */}
            <button type="button" className={`wf-wordmark${activeSeasonalMark() ? " is-seasonal" : ""}`} aria-label="Wayfind home" onClick={returnHomeTop} style={{ padding: 0, border: 0, background: "transparent", color: "inherit", font: "inherit" }}>
              <span className="wf-wordmark-text" aria-hidden="true" />
              <span className="wf-wordmark-pin" aria-hidden="true" />
            </button>
            {/* The location used to sit HERE, and could not fit. Measured on
                production at 390px: the row is 362px, the wordmark sprite is a
                fixed 154px, and the weather (71px) and Sign in (86px) are both
                flex-shrink:0 — so `· Parrish, FL` was allotted 23px of the 72px
                it needs and rendered as a bare ellipsis. Still clipped at 430px
                (63/72). It is not a tuning problem: trimming the weather label
                AND shrinking the brand 20% still only reached 69px, and
                "Parrish, FL" is a SHORT name — "St. Petersburg, FL" needs 118px.
                A variable-length city cannot share this row, so it gets its own
                (see below) where any name fits. Locked by check-home-location. */}

          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, flex: 1, minWidth: 0 }}>
            {weather && (weather.feels != null || weather.temp != null) && (
              <button className="wf-weather-button" onClick={() => setWxOpen((v) => !v)} aria-label="Weather forecast" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, background: "transparent", border: "none", color: C.text, cursor: "pointer", padding: "2px 4px" }}>
                <span style={{ fontSize: 18 }}>{wxIconNow(weather)}</span>
                <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.05 }}>
                  <span style={{ fontSize: 15, fontWeight: 800 }}>{weather.feels != null ? weather.feels : weather.temp}°</span>
                  {weather.label ? <span style={{ fontSize: 8.5, fontWeight: 600, color: C.muted }}>{weather.label}</span> : null}
                </span>
                <span style={{ fontSize: 9, color: C.muted, transform: wxOpen ? "rotate(180deg)" : "none", transition: "transform .25s ease", marginLeft: 1 }}>▼</span>
              </button>
            )}
            {supabase && (user ? (
              <button onClick={() => setAccountOpen(true)} aria-label="Account" title={user.email || "Signed in"} style={{ flexShrink: 0, width: 40, height: 40, borderRadius: "50%", border: `1px solid ${C.border}`, background: C.card, color: C.accent, fontSize: 14, fontWeight: 800, cursor: "pointer", textTransform: "uppercase" }}>{(user.email || "?").slice(0, 1)}</button>
            ) : (
              <button className="wf-signin-button" onClick={() => setAuthOpen(true, "header")} aria-label="Sign in" title="Sign in" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card, color: C.light, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" /></svg>Sign in</button>
            ))}
          </div>
        </div>
        )}
        {/* WHERE "near you" IS. Its own full-width line, so a long city name
            ("St. Petersburg, FL") fits exactly as well as a short one — the
            failure the top row could not be tuned out of. Owner's report that
            motivated the Near-me button was "I got stuck looking around and had
            no idea where I was"; that button shipped while the label naming the
            place stayed invisible on every phone. Not interactive on purpose:
            search and Near-me are both one row below, and a status line should
            not become a fourth sub-44px tap target. The approximate-location
            caveat already has its own banner and is not duplicated here. */}
        {/* v8.17 (owner: "we no longer need to have it displayed here — make
            sure it is displayed at the search bar drop down"). The location
            line under the wordmark is GONE: the search row's scope control
            (v8.14) already names the ranked-around place on every non-map
            screen and owns switching it. One location display, one control.
            check-home-location is re-pointed at the scope control. */}
        {/* v8.2 ROW A — THE SIX CATEGORIES, IN THE HEADER (public/lab/menu.html
            lines 43–114, the `.tabs` strip). They used to be the BROWSE block in
            the feed; the lab has no BROWSE block, it has tabs. Same component,
            same CATEGORY_TILES, same pickBrowse — see the `nav` branch in
            CategoryMenu.

            THE LAB PUTS THE CITY ON THIS ROW AND WE DO NOT, deliberately. The
            lab is a 1512px mock; check-home-location pins the location to its
            own full-width line off a 390px production measurement — the top row
            has 362px, of which a fixed sprite and two flex-shrink:0 controls
            take all but 23px, and "St. Petersburg, FL" needs 118px. So row A is
            two lines on a phone and reads as one band on a desk. */}
        {screen !== "map" && (
          <CategoryMenu nav activeCat={browseCat} sub={sub}
            navRegion={landingSlugFromLoc(locName) === "orlando" ? "orlando" : (landingSlugFromLoc(locName) ? "fl" : undefined)}
            navCitySlug={landingSlugFromLoc(locName) || null}
            navOpenCat={navOpenCat}
            onNavOpen={(id, label) => {
              setNavOpenCat(id);
              // v8.22 (owner: "when I click the submenu from another screen it
              // does not take me to the place cards"). The tabs render on
              // every non-map screen, but the browse feed only exists on
              // "suggested" — picking a category from Coupons/Events/Saved
              // set the state and left the reader staring at the old screen.
              // Pop back to the feed (and restore "/" in history so Back
              // still returns to the standalone screen).
              //
              // Same near-me search the map starts on category tap. Opening the
              // tray used to leave browseCat/cat untouched, so Shopping → All
              // on home showed empty organic while the map listed 15 places.
              //
              // v8.41 — both of those, and the landing below, are now openBrowse.
              // v8.41 (owner, 2026-08-23, screenshot of the homepage with Stays
              // underlined and the amazon rail still filling the screen: "when i
              // click on stays the page does not go to the area where the place
              // cards are displayed ... this is something that was happening in
              // other areas of the menu").
              //
              // v8.11 gave the SUB-CHIPS a jump-to-results and never gave the
              // TABS one, so the first half of the reader's journey — the tap
              // that actually chooses the category — answered with a tray of
              // chips and a page that had not moved. The tab row lives in the
              // header, OUTSIDE the scrolling box, so landing on the results
              // keeps the tabs and the open tray on screen the whole time: the
              // reader lands on their places with the controls still under
              // their thumb.
              //
              // Only when a category is OPENED. Closing the tray (id === null)
              // leaves the feed exactly as it is, so there is nothing to land on
              // and moving the page would be a lie about what just happened.
              // INP 2026-10-27: setNavOpenCat above is the cheap state that paints
              // the tapped tab; the feed swap behind openBrowse is the expensive
              // render, so it runs as a transition and cannot hold up that paint.
              startTransition(() => { openBrowse(id); });
              try { logEvent("intent_chip", null, { intent: label, layer: 1, src: "nav_open", opened: !!id }); } catch (e) {}
            }}
            onNavSub={(catId, subId, subLabel) => {
              // v8.22 — same screen-pop as onNavOpen above: a sub-filter tap
              // from Coupons/Events/Saved must land the reader on the place
              // cards it just filtered, not leave them on the old screen.
              // INP 2026-10-27: the whole sub-filter state change re-renders the
              // feed, so it runs as one transition (same updates, same batch,
              // just interruptible) and the tap paints without waiting on it.
              startTransition(() => {
              if (screen !== "suggested") {
                setScreen("suggested");
                try { if (SCREEN_PATH[screen]) window.history.pushState({ wf: "screen" }, "", "/"); } catch (e) {}
              }
              // THE CHOICE THAT ACTS. Same two setters the feed has always
              // used, so a place filtered here is the same list the browse
              // view produced before the tabs moved into the nav.
              categoryChosenRef.current = true;
              if (browseCat !== catId) pickBrowse(catId);
              setSub(subId);
              });
              // v8.10 (owner, 2026-08-18: "the submenu also goes away — i want
              // the submenu to remain open"). The tray STAYS: the pick
              // highlights in place (aria-pressed) and the reader can hop
              // between sub-filters without reopening the row. Escape-hatch
              // unchanged — tapping the category tab again closes it.
              try { logEvent("intent_chip", null, { intent: subLabel, layer: 2, src: "nav_sub", cat: catId }); } catch (e) {}
              // v8.11 (owner, 2026-08-18: "make the page jump to the area of
              // the menu when the menu and submenu are selected"). Land on
              // where the FILTERED RESULTS start, not on the top of the page —
              // top:0 parked the reader on the header band with the answer
              // below the fold.
              //
              // v8.41 — THIS WAS MEASURED AND VERIFIED DEAD IN PRODUCTION, not
              // suspected. Instrumenting Element.prototype.scrollTo on
              // gowayfind.com and tapping a sub-chip logged exactly ONE call,
              // `scrollTo({top:0})` — the reset effect — and nothing else. Two
              // reasons, both fixed by routing through the one landing:
              //   (a) the reset effect fires on the same `sub` change and, being
              //       an effect rather than a frame callback, ran AFTER this and
              //       cancelled the smooth scroll it had just started;
              //   (b) it measured the anchor in a SINGLE frame, before the
              //       blocks above it unmounted and before the picks arrived, so
              //       even when it survived it aimed at a stale offset.
              landOnBrowse();
            }} />
        )}
        {wxOpen && weather && Array.isArray(weather.hourly) && weather.hourly.length > 0 && (
          <div style={{ marginTop: -6, marginBottom: 12, background: `linear-gradient(160deg, ${C.adim} 0%, ${C.panel} 62%)`, border: "none", borderRadius: "0 0 18px 18px", padding: "12px 8px 14px", boxShadow: "0 12px 26px rgba(0,0,0,.4)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px 10px" }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: C.accent, letterSpacing: "0.5px", textTransform: "uppercase" }}>Next 18 hours</span>
              <span style={{ fontSize: 11, color: C.muted }}>Feels-like · every 3h</span>
            </div>
            <div style={{ display: "flex", gap: 4, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", padding: "0 6px" }}>
              {weather.hourly.map((h, idx) => {
                // v5.01: the "Now" tile must reflect the sky RIGHT NOW — the
                // hourly block's is_day flag describes when the block STARTED
                // (a sun was showing at 9:45pm because the block began at 8pm).
                const hi = idx === 0 ? { icon: wxIconNow({ ...weather, icon: weatherFromCode(h.code).icon, img: weatherFromCode(h.code).img }), label: weatherFromCode(h.code).label } : hourIcon(h.code, h.day, h.ms);
                const dt = new Date(h.ms);
                const tl = idx === 0 ? "Now" : dt.toLocaleTimeString([], { hour: "numeric" }).replace(" ", "");
                return (
                  <div key={h.ms} style={{ scrollSnapAlign: "center", flexShrink: 0, width: 64, textAlign: "center", padding: "8px 4px", borderRadius: 12, background: idx === 0 ? C.adim : "transparent", border: `1px solid ${idx === 0 ? C.accent : "transparent"}` }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: idx === 0 ? C.accent : C.muted, marginBottom: 5 }}>{tl}</div>
                    <div style={{ fontSize: 23, lineHeight: 1, marginBottom: 5 }}>{hi.icon}</div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{h.feels}°</div>
                    <div style={{ fontSize: 8.5, fontWeight: 600, color: C.muted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{weatherFromCode(h.code).label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {/* map search moved onto the map as a floating control (see map overlay) */}
        {/* v8.17 — scopeOpen joins is-suggesting below: the location menu
            rendered UNDER the tab row's text (the "Use current location /
            Shortcuts" overlap the owner screenshotted) because only the
            suggestions dropdown raised the search row's stacking context.
            Same mechanism, both dropdowns. */}
        {(screen !== "map" || mapSearchOpen) && (
        <div className={"wf-search-row has-scope" + (suggestions.length || scopeOpen ? " is-suggesting" : "")} aria-busy={searchBusy} style={{ display: "flex", gap: 0, position: "relative", zIndex: suggestions.length || scopeOpen ? 40 : undefined }}>
          {/* v8.14 — THE LOCATION CONTROL (owner, 2026-08-18: "instead of
              those categories there, which is weird, I want that place to show
              the previous location and to house the current-location feature
              … I need the current location to be precise — leverage the map
              function so it shows exactly what is around the user").
              The category dropdown that stood here duplicated the six tabs
              directly above it (it wrote the same browseCat state) — the tabs
              remain the ONE category control. This slot now owns WHERE:
              · the button names the place the feed is currently ranked around
              · "Use current location" runs the SAME precise recenter the map's
                crosshair runs (recenterToMe — high-accuracy GPS, never an
                IP-approximate shortcut; see its v8.14 note)
              · below it, the reader's previous locations (wf_recent_locs),
                one tap to re-rank the whole feed around any of them —
                best-to-worst ordering is the global score rule, unchanged.
              Styling reuses .wf-scope / .wf-scope-menu wholesale: same slot,
              same premium chrome, different — and now honest — job.
              v8.19 — rendered on EVERY screen, map included: the crosshair
              is gone (owner), so this control is the one recenter. */}
          {(
            <div className="wf-scope-wrap">
              <button type="button" className="wf-scope" aria-haspopup="listbox" aria-expanded={scopeOpen} onClick={() => setScopeOpen((v) => !v)} title="Location — ranked around this point" aria-label={"Location: " + (cityNow || "not set") + ". Open to use your precise current location or a previous one."}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.6-5.4-6.6-10.2A6.6 6.6 0 0 1 12 4.2a6.6 6.6 0 0 1 6.6 6.6C18.6 15.6 12 21 12 21Z" /><circle cx="12" cy="10.8" r="2.3" /></svg>
                <span className="wf-scope-city">{cityNow || "Location"}</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {scopeOpen && (
                <ul className="wf-scope-menu" role="listbox" aria-label="Choose the location to rank around">
                  {/* v8.19 (owner: "I don't like the color of the Use current
                      location, and I also don't like the little symbol …
                      make it one line, simplify, make it nice and premium").
                      One line, two words, a real navigation glyph instead of
                      the ◎ dingbat, white — and the menu surface itself got
                      the premium treatment (blur, entrance animation, a
                      RECENT group label) in .wf-scope-menu. */}
                  <li className="wf-scope-cur" role="option" aria-selected={false}
                      onMouseDown={(e) => { e.preventDefault(); setThanksgivingLocationReturn((pending) => pending ? { ...pending, awaitCurrent: true } : pending); setScopeOpen(false); recenterToMe(); }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4Z" /></svg>
                    Current location
                  </li>
                  {recentLocs.some((r) => r && r.loc && isFinite(r.lat) && isFinite(r.lng) && (!locName || r.loc.split(",")[0] !== locName.split(",")[0])) && (
                    <li className="wf-scope-label" role="presentation" aria-hidden="true">Recent</li>
                  )}
                  {recentLocs.filter((r) => r && r.loc && isFinite(r.lat) && isFinite(r.lng) && (!locName || r.loc.split(",")[0] !== locName.split(",")[0])).slice(0, 5).map((r) => (
                    <li key={r.loc + r.ts} role="option" aria-selected={false}
                        onMouseDown={(e) => {
                          e.preventDefault(); setScopeOpen(false);
                          // A previous location is a MANUAL pick: it must
                          // survive the next auto-geo pass exactly like a
                          // searched pin does.
                          manualRef.current = true;
                          setCenter({ lat: r.lat, lng: r.lng });
                          setLocName(r.loc);
                          setLocResolved(true);
                          setMapFocus({ lat: r.lat, lng: r.lng, ts: Date.now() });
                        }}>
                      {r.loc.split(",")[0]}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="wf-search-field">
            <span className="wf-search-icon" style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", opacity: 0.9, display: "inline-flex", zIndex: 1 }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.2 4.2" /></svg></span>
            {/* v5.63 (audit P4): a real combobox — the input owns the listbox
                (aria-controls), announces its expanded state and the active
                option (aria-activedescendant), and supports full keyboard
                navigation (Down/Up move the highlight, Enter selects it,
                Escape closes without selecting). */}
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => { onQueryChange(e.target.value); setSugIdx(-1); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && suggestions.length) { e.preventDefault(); setSugIdx((i) => (i + 1) % suggestions.length); }
                else if (e.key === "ArrowUp" && suggestions.length) { e.preventDefault(); setSugIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1)); }
                else if (e.key === "Escape") { if (suggestions.length || searchBusy) { e.preventDefault(); cancelMainSearch(); setSuggestions([]); setSugIdx(-1); setSearchFeedback(""); } }
                else if (e.key === "Enter") {
                  // v6.60 (owner, 2026-07-25): Enter used to auto-pick
                  // suggestions[0] whenever the dropdown was open, even though
                  // the user had highlighted NOTHING (sugIdx === -1). Typing a
                  // city and hitting Enter therefore fired whatever Google
                  // happened to rank first -- an airport, a beach, a random
                  // business -- so the same keystroke did something different
                  // every time and often left the feed on the old city. Enter
                  // now only takes a suggestion the user actually arrowed onto;
                  // otherwise it runs a real search. Locked by
                  // scripts/test-city-search.mjs.
                  e.preventDefault();
                  if (sugIdx >= 0 && suggestions[sugIdx]) pickSuggestion(suggestions[sugIdx]);
                  else submitSearch();
                }
              }}
              onBlur={(e) => { if (e.relatedTarget?.closest(".wf-search-row")) return; setTimeout(() => { setSuggestions([]); setSugIdx(-1); }, 150); if (screen === "map") setTimeout(() => setMapSearchOpen(false), 220); }}
              role="combobox" aria-expanded={suggestions.length > 0} aria-controls="wf-suggestions" aria-autocomplete="list"
              aria-activedescendant={sugIdx >= 0 ? `wf-sug-${sugIdx}` : undefined}
              aria-label="Search a place or city" placeholder="Search a place or city"
              className="wf-search-input" style={{ width: "100%", boxSizing: "border-box", height: 48, padding: "0 46px 0 38px", background: C.card, border: `1.5px solid ${C.border}`, borderRight: "none", borderRadius: "14px 0 0 14px", color: C.text, fontSize: 16, outline: "none" }}
            />
            {!!query && <button type="button" className="wf-search-clear" aria-label="Clear search" title="Clear search" onMouseDown={(e) => e.preventDefault()} onClick={clearSearch}>×</button>}
            {suggestions.length > 0 && (
              <ul id="wf-suggestions" role="listbox" aria-label="Search suggestions" style={{ listStyle: "none", margin: 0, padding: 0, position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, background: C.panel, border: `1px solid ${C.border}`, borderRadius: 12, maxHeight: "min(55vh, 360px)", overflowY: "auto", boxShadow: "0 10px 30px rgba(0,0,0,.5)", zIndex: 80 }}>
                {suggestions.map((s, i) => (
                  <li
                    key={i}
                    id={`wf-sug-${i}`}
                    role="option"
                    aria-selected={i === sugIdx}
                    onMouseEnter={() => setSugIdx(i)}
                    onMouseDown={(e) => { e.preventDefault(); pickSuggestion(s); }}
                    style={{ padding: "11px 14px", fontSize: 14, color: C.text, background: i === sugIdx ? C.adim : "transparent", borderBottom: i < suggestions.length - 1 ? `1px solid ${C.border}` : "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <span style={{ color: s.kind === "place" ? C.accent : C.muted, fontSize: 16 }}>{s.kind === "place" ? iconForPlace({ name: s.text, types: s.types || [] }) : "📍"}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.text}</div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2, lineHeight: 1.4 }}>{s.kind === "place" ? s.secondary : (s.secondary || "Explore this city")}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {/* Live region: announce the highlighted suggestion to screen readers. */}
            <div aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{sugIdx >= 0 && suggestions[sugIdx] ? `${suggestions[sugIdx].text}, ${sugIdx + 1} of ${suggestions.length}` : ""}</div>
          </div>
          <button type="button" className="wf-search-submit" onMouseDown={(e) => e.preventDefault()} onClick={submitSearch} aria-label="Search" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", width: 54, height: 48, background: C.accent, border: "none", borderRadius: "0 14px 14px 0", color: "#0D1117", fontSize: 22, fontWeight: 800, cursor: "pointer" }}>{searchBusy ? <span className="wf-search-spinner" aria-hidden="true" /> : "→"}</button>
          {/* v5.7x: "Take a chance" moved off the home-menu list and onto an
              icon button beside search — same visual weight as the sparkle
              "Find my vibe" button in the header. */}
          {/* Owner (2026-07-21, final call): the sparkle (Find my vibe) lives
              beside search; the dice experiment is retired. */}
          {/* v6.97 (owner: "a near me button to reset my location... I got
              stuck looking around and had no idea where I was") — one-tap
              recenter back to the device's real GPS location, same row as
              search since that is where the owner asked for it (it also
              shows on the map's own floating search row when opened, via
              the shared `screen !== "map" || mapSearchOpen` gate above). */}
          {/* v8.19 (owner, on a screenshot of the crosshair beside the search
              arrow: "get rid of this icon … we already put the location
              inside of the search field"). The crosshair is GONE on every
              screen. v8.17 had kept it on the map because the scope control
              was hidden there; the scope control now renders on the map's
              floating search row too, so "Current location" is the one
              recenter everywhere and nothing is orphaned. */}
          {/* The once-ever flag gates the AUTO-show only. This button opens the
              sheet on demand, forever, and must never consult introSeen(). */}
        </div>
        )}
        {searchBusy && <div className="wf-search-feedback wf-search-loading" role="status" aria-live="polite"><span>Searching Wayfind<span className="wf-search-dots" aria-hidden="true"><i /><i /><i /></span></span><span className="wf-search-track" aria-hidden="true"><span /></span></div>}
        {searchFeedback && !searchBusy && <div className="wf-search-feedback" role="status" aria-live="polite">{searchFeedback}</div>}
        {searchRecovery && query.trim() && !searchBusy && <div className="wf-search-recovery">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => submitSearch(query, searchRetryOptionsRef.current)}>Try again</button>
          <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([query.trim(), searchRecoveryNear].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer">Open in Maps ↗</a>
        </div>}
        {searchMissing && searchRecovery && query.trim() && !searchBusy && <div style={{ marginTop: 10 }}>
          <CommunityFooter key={query + searchRecoveryNear} compact recommendation initialPlace={[query.trim(), searchRecoveryNear].filter(Boolean).join(", ")} path="/search" loc={locName || ""} build={BUILD_ID} userId={user?.id || null} />
        </div>}
        {cityTransition && <div key={cityTransition.id} className="wf-city-transition" role="status" aria-live="polite"><span aria-hidden="true">✓</span> {cityTransition.text}</div>}
        {/* Personal destinations lead; Feedback ends the scrollable menu.
            Shortcuts stays anchored at the right edge on every viewport. */}
        {screen !== "map" && (
          <div className="wf-dest-row" style={suggestions.length ? { pointerEvents: "none" } : undefined}>
            <nav className="wf-dests" ref={destsRef} data-group-vote={groupVoteEnabled ? "" : undefined} {...(suggestions.length ? { className: "wf-dests is-covered" } : null)} aria-label="Destinations">
              {(groupVoteEnabled ? WF_HEADER_DESTINATIONS : WF_DESTINATIONS).map((d) => {
                const active = d.id === screen;
                return (
                  <a key={d.id} className={"wf-dest" + (active ? " is-on" : "")} href={d.href} aria-current={active ? "page" : undefined}
                     onClick={d.standalone ? undefined : (e) => { e.preventDefault(); goDestination(d.id, active); }}>
                    <NavIcon name={d.icon} color="currentColor" size={17} strokeWidth={1.8} />
                    <span>{d.label}</span>
                  </a>
                );
              })}
              <CommunityFooter key={screen} compact navigation path={screen === "suggested" ? "/" : "/" + screen} loc={locName || ""} build={BUILD_ID} userId={user?.id || null} />
            </nav>
            <button type="button" className={"wf-dest wf-dest-opener" + (navShortcuts ? " is-on" : "")}
                    aria-expanded={navShortcuts} aria-controls="wf-scpanel"
                    onClick={() => setNavShortcuts((v) => !v)}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <span>Shortcuts</span>
            </button>
          </div>
        )}
        {/* The shortcut row, as a panel (public/lab/menu.html: body.scopen
            .scpanel). This is the SAME <DiscoveryMenu> that used to sit in the
            feed under a "Shortcuts" heading — it did not get rebuilt up here,
            it got a door instead of a permanent seat. */}
        {screen !== "map" && navShortcuts && (
          <div className="wf-scpanel" id="wf-scpanel">{discoveryMenu}</div>
        )}
        {/* v6.56 (owner): personalization no longer appears in the home feed.
            The consent prompt, the "taste active" expander and the "turn it
            back on" nudge all lived here and all interrupted the same scroll —
            the one moment a visitor is deciding where to go. The whole surface
            now sits at the BOTTOM of Favorites, behind sign-in, where someone
            has already opted into having a profile at all. See Saved.js. */}
        {screen === "suggested" && FEATURED_AREAS.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 9, overflowX: "auto", overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch" }}>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, flexShrink: 0 }}>Explore other areas:</span>
          {FEATURED_AREAS.map((a) => (
            <button key={a.name} onClick={() => jumpToArea(a)} style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card, color: C.light, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
              <span>📍</span>{a.short}
            </button>
          ))}
        </div>
        )}
      </div>

      {/* v5.08 GLOBAL RULE (user direction): the old chip-bubble category
          strip is gone FOREVER, everywhere. Every category surface uses the
          one modern menu — CategoryMenu (icon-on-top tiles, iOS style), with
          the sub-row sliding down only after a primary category is chosen.
          Surprise Me rides as a trailing tile. Coupons is its own tab and
          carries no category menu at all. */}
      {screen === "explore" && (
        <div style={{ padding: "2px 12px 0", background: C.panel, flexShrink: 0 }}>
          <CategoryMenu activeCat={cat} sub={sub} onCat={(id) => { pickCat(id); }} onSub={(v) => pickSub(v)} trailing={
            <button onClick={openSurprise} aria-label="Surprise Me" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "9px 3px 7px", borderRadius: 0, background: "transparent", border: "none", cursor: "pointer", flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 24, lineHeight: "26px" }}>🎁</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: C.purple, textAlign: "center", lineHeight: 1.15 }}>Surprise</span>
            </button>
          } />
        </div>
      )}

      {/* Body */}
      {/* v6.61 (owner, live desktop screenshot review): the footer disclosure
          ("Wayfind may earn a commission...") was sitting partly BEHIND the
          floating bottom nav on desktop. The 96px bottom padding here was
          sized for the mobile nav (flush to the screen edge, ~66px tall); the
          desktop nav is a floating pill offset 18px off the bottom AND taller
          (72px min-height items + 9px top/bottom padding on the bar itself,
          ~90px), so 96px of clearance ran out ~12-20px short. wf-scrollarea
          gets a desktop-only padding-bottom bump in css.js rather than
          raising the flat mobile value, which would add dead space on phones
          that don't need it. */}
      <div ref={scrollRef} className="wf-scrollarea" data-analytics-page={screen} data-analytics-overlay={detail ? "place" : undefined} style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overscrollBehavior: "contain", overflowX: "hidden", overflowY: screen === "map" ? "hidden" : "auto", padding: screen === "map" ? 0 : "7px 12px calc(28px + env(safe-area-inset-bottom))" }}>
        <>
            {screen === "explore" && <div className="wf-explore">{exploreList}</div>}
            <MapErrorBoundary>{screen === "map" && <MapScreen key={mapListSession} ctx={ctx} />}</MapErrorBoundary>
          </>

        {/* v6.56 (owner, screenshot + "remove the item on image 2 ... put the
            personalization under the favorites ... not in their face at the
            main page that is too much and it messes with the flow").
            Everything that used to live here — the consent ask, the "Picked
            for you" status strip, and the "personalization is off" strip —
            moved to the bottom of Favorites (app/components/screens/Saved.js).
            The home feed is now the feed. Personalization is a SETTING about
            the feed, and a setting interrupting the thing it configures, on
            every single load, is exactly the clutter this removes.
            The honesty rule is unchanged, only relocated: whenever the feed is
            re-ranked by taste the app still says so in plain language and puts
            the off switch one tap away — see the Personalization row in
            SavedScreen, locked by scripts/test-taste.mjs. */}
        {/* Coverage door: alert (signed OUT) → sign-in / notify; unlock (signed
            IN) → unlock-this-city. It re-fetches on sign-in (user is in the gate
            effect deps) so the alert card swaps to the unlock card immediately —
            no lingering. */}
        {/* v8.11 (owner, 2026-08-18, on a screenshot of the collapsed card:
            "get rid of this"). The CityGate door — "COMING TO YOUR AREA" /
            unlock / waitlist — no longer renders on the homepage, and the
            'alert' wall below it is gone with it: EVERYONE gets the feed, in
            or out of coverage, signed in or not, because the live-search feed
            works anywhere. The component, the wf_gate_status effect and the
            unlock RPC are intact (app/components/CityGate.js) for a future
            deliberate placement; it simply has no render site on "/" — the
            same treatment HomeAside and BestNearby received. */}
        {screen === "suggested" && (() => {
          // INP: direct /p/{id} landing: skip the whole feed subtree until released.
          if (feedDeferred) return <div data-wf-feed-deferred="1" aria-hidden="true" style={{ minHeight: "70vh" }} />;
          if (searchFeed && searchFeed.length) {
            return (
              <div className="wf-cols">
                <div className="wf-col-main">
                  <div style={{ padding: "10px 2px 6px" }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: C.text, letterSpacing: "-0.3px" }}>{searchFeedQuery}</div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
                      <div style={{ fontSize: 12.5, color: C.muted }}>{searchFeed.length} result{searchFeed.length === 1 ? "" : "s"} · <span style={{ color: C.accent, fontWeight: 700 }}>ranked by fit</span></div>
                      <button type="button" onClick={() => { clearCatalogSearchUrl(); setSearchFeed(null); setSearchFeedQuery(""); }} style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, background: C.card, border: `1px solid ${C.border}`, borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>Clear ×</button>
                    </div>
                  </div>
                  <div className="wf-place-card-list" data-search-feed="1">
                    {searchFeed.map((p, i) => p.kind === "event" && p.event_id && isSafeSearchHref(p.href) ? (
                      <RailCard key={p.id}
                        title={p.event_name || p.name} photo={p.photo} href={p.href} visitFacts={p}
                        facts={[p.address].filter(Boolean)}
                        chips={eventDiscoveryChips([
                          { key: "schedule", icon: "🗓️", label: "See schedule" },
                          ...(p.experienceProfile?.facets.includes("free") ? [{ key: "price", icon: "🎟️", label: "Free" }] : []),
                          ...(p.experienceProfile?.facets.includes("family") ? [{ key: "family", icon: "👪", label: "Family" }] : []),
                        ], { ...p, detailHref: p.href, city: p._experienceMarket || p.address })}
                        actionItem={{ id: `wfc:${p.event_id}`, placeId: p.place_id || "", type: "event", title: p.event_name || p.name, url: p.href }}
                      />
                    ) : (
                      <PlaceCard key={p.id} p={p} rank={i + 1} saved={isSaved(p.id)} liked={!!liked[p.id]} disliked={!!disliked[p.id]} onDetail={() => { if (p.href && isSafeSearchHref(p.href)) { window.location.assign(p.href); return; } openDetail(p); }} onSave={() => quickSaveFavorite(p)} onLike={(e) => toggleLike(e, p)} onDislike={(e) => toggleDislike(e, p)} onShareCard={(pl) => { try { addShared(pl); giveawayMark(pl.id); } catch (e) {} }} line={p.line || blurbs[p.id]} onBadge={openExperience} onCuisineTap={openCuisine} beachSignal={beachSignals[p.id]} city={cityNow} />
                    ))}
                  </div>
                </div>
              </div>
            );
          }
          const { personalized, displayList } = suggestedView;
          const likeCount = Object.keys(liked).length;
          const h = siteHourFloat();
          const part = BUCKET_PHRASE[bucketForHour(h)];
          const _ml = mealForHour(h);
          const moment = _ml.charAt(0).toUpperCase() + _ml.slice(1);
          const intentDef = intent ? INTENTS.find((x) => x.id === intent) : null;
          const reasons = [];
          reasons.push("the time of day");
          if (weather) reasons.push("today's weather");
          if (Object.values(lists).some((l) => (l.places || []).length)) reasons.push("places you have saved");
          // THE LAW ↔ PERSONALIZATION SEAM, disclosed (2026-08-07). The
          // governing law is "shown == sorted"; personalization is the ONE
          // owner-approved exemption ("it never changes a place's Score —
          // only the order you see them in", the Favorites toggle's own copy).
          // An exemption the reader can't see is indistinguishable from the
          // hidden-term defect the law retired, so when the taste re-rank is
          // ACTIVE the feed says so in its reasons line — and because this
          // string is gated on the same `personalized` flag that gates
          // applyAffinity, the toggle now has visible feedback: flip it and
          // this reason appears/disappears with the reorder itself.
          if (personalized) reasons.push("your taste (on — Favorites ▸ Personalization)");
          // ── HERO PICK ──────────────────────────────────────────────────────
          // One standout to greet you. The feed is already tuned to time of day
          // and today's weather upstream, so the hero draws from that tuned list
          // and respects the active intent chip. Which angle greets you
          // alternates by time bucket — the top-ranked pick in some buckets, a
          // strong but less-obvious gem in others — so morning and afternoon
          // never open on the same card. It is deterministic within a bucket, so
          // it does not reshuffle on you; tapping "another angle" cycles between
          // the two without refetching anything.
          const heroBucket = h < 11 ? 0 : h < 15 ? 1 : h < 17 ? 2 : h < 22 ? 3 : 4;
          // Trust fix (v4.2): the hero must be somewhere you can actually go right now.
          // Prefer places confirmed open; if none are confirmed open, fall back to
          // unknown-status places; only if neither exists do we surface a closed place,
          // and the badge below drops the "start here" promise in that case.
          const heroOpenNow = displayList.filter((p) => p && p.openNow === true);
          const heroUnknown = displayList.filter((p) => p && p.openNow == null);
          const heroBase = heroOpenNow.length ? heroOpenNow : (heroUnknown.length ? heroUnknown : displayList.filter(Boolean));
          const heroTop = heroBase.length ? heroBase[0] : null;
          // A true hidden gem is high quality but LOW review volume. A place with
          // thousands of reviews is not a gem, so bound by review count before labeling.
          const heroGemTrue = heroBase.length >= 3
            ? heroBase.slice(2, 8).filter((p) => p && (p.rating || 0) >= 4.5 && (p.reviews || 0) > 0 && (p.reviews || 0) < 800).reduce((b, p) => (!b || (p.rating || 0) > (b.rating || 0) ? p : b), null)
            : null;
          // Fallback alternative for the rotation when there is no true gem: next strongest pick (not labeled a gem).
          const heroGem = heroGemTrue || (heroBase.length >= 3 ? heroBase[2] : null);
          let heroOrder = (heroBucket % 2 === 0) ? [heroTop, heroGem] : [heroGem, heroTop];
          heroOrder = heroOrder.filter((p, i, a) => p && a.findIndex((x) => x && x.id === p.id) === i);
          const heroPick = heroOrder.length ? heroOrder[heroNonce % heroOrder.length] : null;
          const heroSl = heroPick ? scoreLabel(heroPick.wfScore) : null;
          const heroHook = heroPick ? hookCards.find((hk) => hk && hk.placeId === heroPick.id) : null;
          const sectionHooks = hookCards.filter((hk) => hk && hk.id !== "top5" && (!heroHook || hk.id !== heroHook.id)).slice(0, 5);
          const sectionHookIds = new Set(sectionHooks.map((hk) => hk.id));
          // v8.87 — `picksHook` DELETED, computed and never rendered. It was a
          // fallback twin of the `top5` hook card built ~7,000 lines up (the
          // Wayfind Picks entry into the top-10 sheet, id "top5", theme "best"),
          // written so the entry "works whether or not AI hooks are present" —
          // and then never referenced, so it worked in neither case. The live
          // door is real and reachable: hookCards emits top5 whenever the feed
          // has five scored places, and `sectionHooks` one line above filters it
          // out precisely because the HERO already carries it. No surface is
          // lost by removing this; the same sweep that found the dead events
          // rail found this, and scripts/check-events-rail-renders.mjs keeps
          // both classes from coming back.
          const heroReason = heroPick ? ((heroHook && heroHook.hook) ? heroHook.hook : blurbLine(blurbs[heroPick.id])) : "";
          const heroIsGem = !!(heroPick && heroGemTrue && heroPick.id === heroGemTrue.id && (!heroTop || heroGemTrue.id !== heroTop.id));
          // Honest hero badge: only say "start here" when the place is genuinely open now.
          // If it opens later today, set that expectation instead of implying it is ready.
          // If status is unknown or it is closed, fall back to a neutral "top pick" label.
          const heroOpenConfirmed = !!(heroPick && heroPick.openNow === true);
          const heroOpensLater = !!(heroPick && heroPick.openNow === false && heroPick.nextOpen && heroPick.nextOpen.today);
          let heroBadgeIcon = heroIsGem ? "💎" : "📍";
          let heroBadgeText = heroIsGem ? "Hidden gem nearby" : "Top pick nearby";
          if (heroOpenConfirmed) { heroBadgeIcon = heroIsGem ? "💎" : "✨"; heroBadgeText = heroIsGem ? "Hidden gem · open now" : "Open now"; }
          else if (heroOpensLater) { heroBadgeIcon = "⏳"; heroBadgeText = "Worth the wait · " + heroPick.nextOpen.label; }
          // v4.6: tighter, more confident reason line. Drops the rating parenthetical and the
          // distance (both already shown above) and sharpens the weather and time fragments.
          const whyPick = h < 11 ? "morning" : h < 15 ? "lunch" : h < 17 ? "afternoon" : h < 22 ? "evening" : "late-night";
          const heroWhy = [];
          if (heroPick) {
            if (heroOpenConfirmed) heroWhy.push("open now");
            if (heroPick.rating != null && heroPick.rating >= 4.5) heroWhy.push("loved locally");
            else if (heroSl && heroSl.word) heroWhy.push(heroSl.word.toLowerCase() + " rated");
            if (weather && weather.temp != null && weather.temp >= 58 && weather.temp <= 92 && !(weather.label && /rain|storm|snow|sleet/i.test(weather.label))) heroWhy.push("great weather match");
            heroWhy.push("strong " + whyPick + " pick");
            // 2026-08-08: disclosure for the trending component — if the hero's
            // number carries the bump, the why-line says so, first.
            if (heroPick.trending && heroPick.trend_reason) heroWhy.unshift("🔥 " + heroPick.trend_reason);
          }
          // 2026-09-28: the unused feedList*/homeFeed chain that sat here re-sorted
          // the whole pool on every render and was never rendered (dead since v8).
          return (
            <>
            {/* v8.2 — THE BAND RUNS EDGE TO EDGE (owner, 2026-08-15; lab:
                .railsec / .hero / .menusec are all full-bleed while .wrap caps
                the CONTENT inside them at 1720px).

                It moved OUT of .wf-col-main, which caps at the feed measure —
                that cap is what clipped the rail mid-card and made a 15-card
                deck read as a broken row. The rail already had .wf8-in doing
                exactly the lab's job, so nothing inside it changed: it just
                stopped being nested in a column narrower than itself.

                Still the FIRST thing in the feed, so the rail leads the page
                exactly as it did in v8 — see check-home-answer-first. */}
            {heading}
            {railMenuBand}
            <div className="wf-cols">
              <div className="wf-col-main">
              {/* v8.43 — THE PAID SPONSOR CARD, first in the column.
                  Wayfind's first direct advertiser bought this slot, and a
                  bought slot that nobody scrolls to is worth nothing to them or
                  to us — so it leads the column rather than being buried where
                  house inventory usually goes.

                  IT IS SAFE THERE FOR ONE REASON: `sponsoredPick` is non-null
                  ONLY inside the advertiser's own bought radius
                  (lib/sponsoredPlaces.js, 15mi for Rio Body Wax Gastonia,
                  pinned by scripts/check-sponsored-places.mjs). Every other
                  reader on the planet renders nothing here and the rail band
                  above is still the first thing they see, so
                  check-home-answer-first's invariant is untouched.

                  The disclosure is inside the card, twice, and the Wayfind
                  Score it shows is recomputed by the same formula as every
                  unpaid card. Money buys the position, never the number. */}
              {!browseCat && sponsoredPick ? (
                <SponsoredPlaceCard pick={sponsoredPick} onLog={(a, p, extra) => { try { logEvent(a, p, extra); } catch (e) {} }}
                  saved={sponsoredPick.placeId ? isSaved(sponsoredPick.placeId) : undefined}
                  liked={sponsoredPick.placeId ? !!liked[sponsoredPick.placeId] : undefined}
                  disliked={sponsoredPick.placeId ? !!disliked[sponsoredPick.placeId] : undefined}
                  onSave={(p) => quickSaveFavorite(p)}
                  onLike={(e, p) => toggleLike(e || { stopPropagation() {} }, p)}
                  onDislike={(e, p) => toggleDislike(e || { stopPropagation() {} }, p)}
                  onShare={(p) => {
                    if (!p || !p.id) return;
                    try { logEvent("share", p, { kind: "sponsored_place_card" }); } catch (er) {}
                    try { shareLink(p.name, placeShareUrl(p, "", ""), () => showToast("Link copied"), fallShareLine("Check out " + p.name + " on Wayfind", p.id, siteTodayStr()), () => { try { giveawayMark(p.id); addShared(p); } catch (er) {} }, { placeId: p.id }); } catch (er) {}
                  }} />
              ) : null}
              {/* Memory layer. Renders nothing and reads nothing while memory_layer_v1 is off. */}
              <LovedNearby center={center} catalog={displayList} signedIn={!!user} />
              {/* v6.62 (2026-08-08, owner: "add this to the top of the page"),
                  REVERSES v6.97's "MOVED BELOW THE ANSWER" call below. The six
                  categories are back to being the first thing on the page,
                  same as before 2026-08-06. Flagged the tradeoff to the owner
                  before moving it — the ranked list (BestNearby) below is
                  UNCHANGED and still leads over the events rail, hero card and
                  discovery grid (that ordering has real PostHog bounce-rate
                  data behind it and the owner chose to keep it); only the
                  categories' position relative to BestNearby/CreatorFinds
                  changed, on a direct, explicit instruction. See the v6.97
                  comment a few lines down for the superseded reasoning.
                  Position asserted by scripts/check-home-answer-first.mjs
                  (iCats < iBestNearby < iFinds). */}
              {/* v8 (2026-08-15) — THE RAIL MENU LEADS. It replaces the promo
                  hero deck that used to sit inside the events section and
                  consolidates its eight cards into fifteen.

                  It is NAVIGATION, in the same class as the six category tiles
                  below it and the discovery rail under those — not a competing
                  answer, which is what the v6.58 measurement behind
                  "<BestNearby> leads every CONTENT surface" was about. The
                  difference from the deck it replaces: picking a card drops
                  eight real ranked place cards right here, so a visitor gets an
                  answer in one tap instead of a page load — and every tile is a
                  real <a href>, so a crawler finally sees the fifteen pages
                  this homepage has always been about. The old cards navigated
                  with window.location.assign() inside onClick, which is why
                  view-source contained no link to /best-beaches, /hidden-gems,
                  /date-night, /family or /trending-now at all.

                  railMenu is server-ranked at regeneration (app/page.js ->
                  lib/railsData.js railMenuData). Renders nothing when the
                  server had no data, so this can never be a blank band. */}

              {/* v6.65 (owner, 2026-08-08: "the menu did not go to the top like
                  i asked you to"). THE DISCOVERY RAIL NOW LEADS TOO.

                  This is the menu the owner meant. v6.62 moved the six-category
                  icon row to the top, which was the answer to an earlier
                  clarifying question; the eight-tile discovery rail (Best of
                  your area, Hidden gems, Pick your mood, Perfect for tonight,
                  Worth the drive, Big fun small budget, Surprise me) stayed at
                  the BOTTOM of the feed — it was rendering at character offset
                  ~1736 of the page text while the category row sat at ~104. Asked
                  twice for "the menu at the top", the honest reading is both.

                  ONE RENDER SITE NOW, not three. It used to render inside three
                  mutually exclusive branches (events-loading, events-empty, and
                  the events-present block), which is why it could only ever
                  appear below the events rail. Hoisting it here and deleting the
                  three conditional copies means it renders exactly once, in the
                  same place, whatever the events state — no duplicate, and no
                  "it moved because there were no events today".

                  THE RANKED LIST IS UNCHANGED and still leads over events, the
                  hero rail and everything else (v6.58's measured decision). What
                  moved above it is navigation — two rows of controls a reader
                  can skip past in one flick — not another surface competing for
                  the answer. Position asserted by check-home-answer-first.mjs. */}

              {/* Home feed reorder (owner 2026-07-17): events above the fold, then Explore near you, then everything else. Pure layout move — no ranking/data change. */}
              {/* LOADING: events not back yet. Reserves the rail's exact
                  geometry so the swap below is shift-free. Deliberately NOT
                  gated on `suggested` — the first screen must never be blank
                  while a Places search runs. */}
              {/* v6.58 (2026-08-06, owner): THE RANKED LIST LEADS THE FEED.
              
                  #624 opened this card by default; it was still rendered LAST, under the
                  events rail, the hero carousel and the discovery grid, so a visitor who
                  never scrolled still never saw it. Opening a thing nobody reaches only
                  makes the thing nobody reaches look better.
              
                  MEASURED (PostHog, 14 days to 2026-08-05): 259 single-page sessions
                  landed on "/", MEDIAN duration 10 seconds, 130 of them over inside those
                  10 seconds. "/" bounced 84% of 373 visitors in 30 days, while everyone
                  who got past the first screen went on to 9.5 pages. So the ordering
                  below is the product decision, not a style one: ANSWER FIRST, controls
                  after. Events, the hero rail and the discovery grid all still render,
                  immediately underneath, unchanged.
              
                  It also MOVED OUT of the events-present branch it was nested in, so the
                  ranked list now renders when there are no events nearby too — the case
                  where a visitor most needs something to look at.
              
                  Position asserted by scripts/check-home-answer-first.mjs. */}
              {/* v8.8 (owner, 2026-08-18, screenshots): "the menus here should all be
                  moved to the amazon rail cards categories … the menus should only
                  show when the cards is clicked."

                  <BestNearby> — the Top-40 accordion, the eight section shells, the
                  CreatorFinds shelf and the events slot — NO LONGER RENDERS ON "/".
                  The component is intact (other surfaces and its tests still use
                  it); it simply has no render site on the homepage, the same
                  treatment <HomeAside> got in v8.4 directly below.

                  WHAT REPLACES IT: nothing needed to. The daypart rail above IS the
                  menu now — every one of its fifteen tiles opens the same ranked
                  place cards in one tap (server-ranked, exact-origin distances since
                  v8.7), and every category the accordion duplicated is a tile:
                  best -> The Best Around You, eat -> Actually Worth Eating,
                  break -> The 30-Minute Break, gems, locals (creator-sourced),
                  tonight, drive, events. The accordion was a SECOND, stacked copy of
                  that menu — the duplication the owner has been photographing since
                  v8.2 ("the accordion menu must leave the top of the feed").

                  THE v6.58 ANSWER-FIRST MEASUREMENT (84% bounce when the answer hid
                  behind a tap, below the fold) is not overruled — it is re-housed:
                  the rail band is the first screen, its tiles are real <a href>
                  links, and the drop lands the ranked answer under the band without
                  a navigation. scripts/check-home-answer-first.mjs was re-pointed at
                  that invariant the day this render site was removed. */}
              {/* v8.4 (owner, 2026-08-16): the weather card ("RIGHT NOW NEAR
                  YOU") and "DEALS NEAR YOU" come off the homepage — MOBILE AND
                  DESKTOP, not one breakpoint.

                  <HomeAside> is NOT deleted. The component, its copy and its
                  dealTiers wiring are intact in app/components/HomeAside.js;
                  it simply has no render site on "/" any more. Deals remains
                  reachable from the nav's Coupons tab, which is its own screen
                  and owns the vetted card, the proximate disclosure and the
                  attribution (lib/commerce.js rule 2) — so no affiliate
                  inventory is orphaned by this, only un-merchandised on "/".

                  Nothing is gated on viewport here: there is no render at all,
                  at any width, so the banned `isDesktop && <Aside/>` pattern
                  (test-layout-shift §5, the 0.4938 CLS incident) is not just
                  avoided but unreachable. */}
              {/* v7.05 — the creator row MOVED INSIDE the menu (owner, 2026-08-09:
                  "we would pretty much be adding to the existing menu we have and just
                  reorganizing"). It is section 5 of eight, so it is now passed to
                  <BestNearby> as `creatorSlot` rather than rendered as a ninth
                  standalone heading below it. Nothing about the row itself changed —
                  same component, same videoPlaces array, same handlers; `bare` only
                  tells it the accordion above already carries its heading.

                  v6.97 (kept, still true): the list is computed ONCE, into
                  `videoPlaces`, and BOTH readers take that same array, so they can
                  never disagree about what a creator has filmed near you. */}
              {/* v6.97 — MOVED BELOW THE ANSWER (approved mockup: "the six
                  categories still exist, untouched. They stop being the first thing a
                  stranger has to solve"). SUPERSEDED in v6.62 — the owner asked for the
                  category row back at the top of the page (see the comment at the top
                  of wf-col-main, where <CategoryMenu> now renders). Left this comment in
                  place as the historical record of why it was here for ~2 days. */}

              {/* v8 (2026-08-15) — THE HERO PROMO DECK IS GONE. Its eight cards
                  (discovery, social find, beach, hidden gems, date night,
                  family, buzz, seasonal) are eight of the fifteen in
                  <DaypartRail> at the top of this column now.

                  WHY THE WHOLE THREE-STATE SECTION WENT WITH IT: those three
                  branches existed ONLY to house the deck and reserve its
                  248px. The real events rail is `eventsRailSlot` — section
                  nine of BestNearby, with its own EV_RAIL_MIN_H reserve — and
                  is untouched. Keeping a 284px reserve for a deck that no
                  longer renders would have been a NEW layout shift in the
                  opposite direction, which is the same defect
                  scripts/test-first-screen.mjs was written for.

                  AND THE ZERO-EVENTS FALLBACK IS GONE TOO (owner, 2026-09-09).
                  It used to live here: a card reading "Nothing strong tonight
                  nearby" over three intent chips (Date night / Rainy day /
                  Hidden gems). The owner asked for it off the main page, and
                  nothing is lost by it — Date night and Hidden gems are two of
                  the fifteen cards in <DaypartRail> at the top of this column,
                  and "it's raining (or too hot)" is a vibe chip in the picker
                  (VIBES, `rainy`, which sets spec.indoorOnly). So the reader
                  with an empty night still has those doors; what they no longer
                  get is a card announcing the emptiness above them.

                  scripts/test-first-screen.mjs asserted this block's presence
                  for two releases and now asserts its ABSENCE, so it cannot
                  drift back in unnoticed. `openRainy` went with it — that card
                  was its only caller, and lib/categories.js's
                  `{ id: "rainy", act: { type: "sheet", sheet: "rainy" } }` is
                  not wired to anything (no reader of `act.sheet` exists), so
                  keeping the helper would have left a function nothing could
                  reach.

                  Every legacy *_hero_open event still fires from the rail
                  (lib/dayparts.js LEGACY_HERO_EVENT) for one release, so no
                  dashboard flatlines at cutover. */}
                      {!browseCat && <HomeAffiliateActivityRail
                        items={homeAffiliateItems}
                        stagedCards
                        contentId={cityNow}
                        onLog={(action, place, extra) => { try { logEvent(action, place, extra); } catch (e) {} }}
                      />}
                      {!browseCat && <ThemeParkRail
                        mode="flagship"
                        stagedCards
                        onOpenPlace={(place) => openDetail(place, "theme_park_rail")}
                        isSaved={isSaved}
                        isOnTrip={isOnTrip}
                        liked={liked}
                        disliked={disliked}
                        onSave={(event, place) => { try { quickSaveFavorite(place); } catch (error) {} }}
                        onItinerary={(event, place) => { try { addToItinerary(place); } catch (error) {} }}
                        onLike={(event, place) => { try { toggleLike(event, place); } catch (error) {} }}
                        onDislike={(event, place) => { try { toggleDislike(event, place); } catch (error) {} }}
                        onShare={(place) => shareLink(place.name + " — found on Wayfind", originUrl("/p/" + encodeURIComponent(place.id)), () => showToast("Link copied"), null, () => { try { addShared(place); giveawayMark(place.id); } catch (error) {} })}
                      />}
              {/* v6.97 — THE MISSING BRIDGE (owner's own note on the mockup). The
                  guides pull real traffic from Google every month and every reader
                  dead-ends there, because nothing on the home screen has ever linked
                  to one. Renders only where a guide genuinely covers the reader's
                  area — see LOCAL_EDIT_RADIUS_MI — so "local" stays a fact. */}
              {!browseCat && <ThisWeekEvents events={thisWeekEvents} guide={thisWeekGuide} />}
              {!browseCat && <LocalEdit center={locResolved ? center : null} guides={localEditGuides} onLog={(a, p, extra) => { try { logEvent(a, p, extra); } catch (e) {} }} />}
              {/* Weekly email signup: server-rendered markup from app/page.js (no client code). */}
              {!browseCat && cityLinks}
              {!browseCat && newsletterSlot}
              {a2hs && (
                <div style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 10, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "10px 12px" }}>
                  <img src="/icon-192.png" alt="" width={34} height={34} style={{ borderRadius: 8 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text }}>Put Wayfind on your home screen</div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>{deferredPrompt ? "One tap to tonight's plan — opens like an app." : "Tap Share, then Add to Home Screen."}</div>
                  </div>
                  {deferredPrompt && <button onClick={() => { try { deferredPrompt.prompt(); logEvent("a2hs_install"); } catch (e) {} setA2hs(false); }} style={{ flexShrink: 0, padding: "8px 14px", background: C.accent, border: "none", borderRadius: 10, color: "#0D1117", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>Install</button>}
                  <button onClick={() => { setA2hs(false); try { localStorage.setItem("wf_a2hs_dismissed", "1"); logEvent("a2hs_dismiss"); } catch (e) {} }} aria-label="Dismiss" style={{ flexShrink: 0, width: 30, height: 30, background: "transparent", border: "none", color: C.muted, fontSize: 16, cursor: "pointer" }}>✕</button>
                </div>
              )}
              {/* v6.22: when a category is being browsed from the mood menu, the feed under the weather becomes that category's ranked places. No navigation, the same PlaceCard used everywhere else. */}
              {/* v8.41 — scrollMarginTop is the landing's breathing room, and it
                  lives HERE rather than as a "-10" inside the scroll call: the
                  same reason .wf8-menusec carries one (check-shell-scroll pins
                  it). An offset that describes a layout belongs to the layout,
                  or it goes stale the moment the layout changes. */}
              {browseCat && (
                <div ref={browseAnchorRef} style={{ marginBottom: 16, scrollMarginTop: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
                    <div onClick={closeBrowse} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: C.card, border: `1px solid ${C.border}`, borderRadius: 999, color: C.accent, fontWeight: 800, fontSize: 14, cursor: "pointer", padding: "8px 15px" }}>‹ Back</div>
                    {browseCat !== "attractions" && <SortControl sortBy={sortBy} onSort={(k) => setSortBy(k)} mi={sliderMi} onMi={(m) => { autoRadiusRef.current = false; setSliderMi(m); const mm = Math.round(m * 1609.34); if (mm > (searchRadius || 0)) setSearchRadius(mm); }} where={locName ? locName.split(",")[0] : ""} dealsAvailable={Object.keys(offers).length > 0} dealsOnly={dealsOnly} onDeals={setDealsOnly} />}
                  </div>
                  {(() => { const _cm = resolveMetro(locName); return _cm ? <AreaInsight onLog={logEvent} metro={_cm} cat={browseCat} town={locName ? locName.split(",")[0] : null} center={center} onFind={(q) => submitSearch(q, { miles: 45 })} /> : null; })()}
                  {/* v6.47 (owner via Cowork spec): the attractions browse is ONE ranked
                      list (wf_things_to_do) — the stacked Viator rail + Bookable
                      Experiences chips are gone from this page; tours interleave and
                      earn their rank. Family keeps its bookable rail. */}
                  {browseCat === "family" && <ThemeParkRail mode="family" familyContext={{ lat: center?.lat, lng: center?.lng, radiusMi: sliderMi, ready: !!center }} onOpenPlace={(place) => openDetail(place, "theme_park_family")} isSaved={isSaved} isOnTrip={isOnTrip} liked={liked} disliked={disliked} onSave={(event, place) => quickSaveFavorite(place)} onItinerary={(event, place) => addToItinerary(place)} onLike={(event, place) => toggleLike(event, place)} onDislike={(event, place) => toggleDislike(event, place)} onShare={(place) => shareLink(place.name + " — found on Wayfind", originUrl("/p/" + encodeURIComponent(place.id)), () => showToast("Link copied"))} />}
                  {sub === "themeparks" && activitiesParkRail}
                  {browseCat === "family" && center && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="family" sub={sub} initialExperiences={!sub || sub === "all" ? (browseTours?.key === browseTourKey ? browseTours.items : null) : undefined} categories={["attractions"]} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "attractions" && center && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="attractions" sub={sub} initialExperiences={!sub || sub === "all" ? (browseTours?.key === browseTourKey ? browseTours.items : null) : undefined} categories={["attractions", "more"]} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "hotels" && center && view.length > 0 && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="hotels" sub={sub} categories={["stays"]} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "hotels" && center && view.length > 0 && <TripConnections center={center} mode="attractions" onOpenPlace={openDetail} />}
                  {/* 2026-08-04 (owner: "I want every single Viator deeplink option showing up
                      on my sheets... if it's for food give me food tours... I want this done
                      everywhere") wired Food to the derived `food` concept in
                      lib/experienceConcepts.js via lib/browseCommerceMap. 2026-09-07 REVERSED
                      that for Food specifically (owner, live repro at Tampa: a wine-tasting
                      tour and a Riverwalk walking food tour rendered ABOVE the restaurant
                      results under Dinner) — see lib/browseCommerceMap.js NO_TOUR_COMMERCE for
                      the measured evidence and exactly where the line sits. The component below
                      still mounts (so a future genuinely restaurant-specific offer has
                      somewhere to render), but `plan.noExperiences` inside it now hard-stops
                      both the table read and the live-search fallback for every Food sub-chip —
                      this is a category-level rule, not a per-daypart patch, so Breakfast,
                      Cafés, Lunch and Quick bites are covered by the same line, not a second
                      copy of it. Nightlife/Shopping/Beach are unaffected: only Food declares
                      NO_TOUR_COMMERCE. Ranking is unchanged for every category that still
                      sells experiences: rankExperiences, highest score first. */}
                  {browseCat === "food" && center && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="food" sub={sub} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "nightlife" && center && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="nightlife" sub={sub} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "shopping" && center && view.length > 0 && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="shopping" sub={sub} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {browseCat === "beach" && center && <UnifiedBrowseCommerceRail places={view} key={[browseCat, sub, center.lat, center.lng].join(":")} cat="beach" sub={sub} onSave={saveMonetizedItem} lat={center.lat} lng={center.lng} city={locName ? locName.split(",")[0] : ""} region={locName && locName.split(",").length > 1 ? locName.split(",").pop().trim() : ""} onLog={logEvent} />}
                  {/* The two NATIONAL categories. They had no render path at all, so both
                      rows sat dark since 2026-07-22 despite being live attributed CJ links —
                      built, working, and earning nothing for want of a mount. Placed beside
                      the local rail whose trip-planning moment they belong to: a car rental
                      next to hotels, a movie ticket next to things to do. Both are
                      scope='national', so geoFilterDeals keeps them for every user and
                      orderDealsByScope holds them below the local inventory. */}
                  {browseCat === "attractions" && (sub === "all" || !sub) && <ThingsToDoList center={center} city={cityNow} weather={weather} onOpenPlace={(p) => openDetail(p, "ttd")} onLog={(a, p, extra) => { try { logEvent(a, p, extra); } catch (e) {} }} blurbs={blurbs} loadBlurbs={loadBlurbs} onSave={(p) => { try { quickSaveFavorite(p); } catch (e) {} }} liked={liked} disliked={disliked} onLike={(e, p) => { try { toggleLike(e, p); } catch (er) {} }} onDislike={(e, p) => { try { toggleDislike(e, p); } catch (er) {} }} onShare={(r) => { try { const offer = r.product_code || r.code; const path = offer ? commerceHref({ provider: "viator", offerId: offer, surface: "ttd_share", contentId: cityNow }) : Aff.experienceGoUrl(r.title, cityNow, "attractions", r.id, { surface: "ttd_share", contentId: cityNow }); const u = r.kind === "experience" && path ? originUrl(path) : originUrl("/p/" + encodeURIComponent(r.id)); const subject = r.kind === "experience" ? { groupId: experienceGroupId(String(offer || r.id || "")) } : { placeId: r.place_id || r.id }; shareLink(r.title + " — found on Wayfind", u, () => showToast("Link copied"), null, null, subject); } catch (e) {} }} />}
                  {(!sub || sub === "all") && activitiesParkRail}
                  {/* v6.43 (sparse-category honesty): while the query lands, show card-shaped
                      skeletons so the feed visibly COMPLETES instead of a spinner over a
                      list that silently shrinks (Family 60->13 mid-render read as frozen). */}
                  {loading ? (
                    <div className="wf-place-card-list" style={{ marginTop: 2 }} aria-busy="true" aria-label="Finding the best spots">
                      <PlaceCardSkeleton count={5} as="div" />
                    </div>
                  ) : view.length === 0 && feedGap ? (
                    renderCoverageGap()
                  ) : view.length === 0 ? (
                    <div data-feed-recovery={err ? "retry" : "empty"} style={{ textAlign: "center", padding: "40px 24px", color: C.muted }}>
                      <div style={{ display: "inline-flex", animation: "wfbob 1.4s ease-in-out infinite", marginBottom: 10 }}><Critter size={46} /></div>
                      <strong style={{ display: "block", color: C.light }}>{err ? "Couldn't load nearby spots" : hasSearchCenter(center) ? "Nothing here right now" : "Choose a location"}</strong>
                      <span style={{ fontSize: 13 }}>{err ? err : hasSearchCenter(center) ? "Try another category — or widen your search; the best spots are often a few miles out." : "Search a city above or use the Location button."}</span>
                      {(err || hasSearchCenter(center)) && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 14 }}>
                          {!err && ((sub && sub !== "all") || (vibe && vibe !== "all") || dealsOnly) && (
                            <button type="button" onClick={() => { setSub("all"); setVibe("all"); setDealsOnly(false); }} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: "none", background: C.accent, color: "#0D1117", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>Reset filters</button>
                          )}
                          {!err && sliderMi < 60 && (
                            <button type="button" onClick={() => { autoRadiusRef.current = false; setSliderMi(60); setSearchRadius(Math.round(60 * 1609.34)); }} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>Widen to 60 mi</button>
                          )}
                          <button type="button" onClick={() => setFeedRetry((t) => t + 1)} style={{ minHeight: 44, padding: "0 18px", borderRadius: 999, border: err ? "none" : `1px solid ${C.border}`, background: err ? C.accent : C.card, color: err ? "#0D1117" : C.text, fontSize: 13.5, fontWeight: err ? 800 : 700, cursor: "pointer" }}>Try again</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="wf-place-card-list">
                      {view.map((p, i) => (
                        <PlaceCard key={p.id} p={p} onPlaceEnriched={onBrowsePlaceEnriched} rank={i + 1} saved={isSaved(p.id)} liked={!!liked[p.id]} disliked={!!disliked[p.id]} onDetail={() => openDetail(p)} onSave={() => quickSaveFavorite(p)} onLike={(e) => toggleLike(e, p)} onDislike={(e) => toggleDislike(e, p)} onShareCard={(pl) => { try { addShared(pl); giveawayMark(pl.id); } catch (e) {} }} line={blurbs[p.id]} onBadge={openExperience} onCuisineTap={openCuisine} beachSignal={beachSignals[p.id]} city={cityNow} />
                      ))}
                      </div>
                      {/* 2026-09-23 (fix round, item 1) — a capped first page is only
                          "all of them" when the route agrees there is no more. This
                          main browse surface used to print "That's all N spots" even
                          when invMoreCanContinue was true (rows 401+ unreachable),
                          making the line false. Render the SAME MoreSpotsButton (see
                          its one definition above PageInner) here too when the
                          server says there is a next page, and only claim
                          completeness once there truly is none — no design change,
                          same button, same end-of-feed copy either way. */}
                      {invMoreCanContinue ? (
                        <MoreSpotsButton onClick={loadMoreInventory} />
                      ) : (() => {
                        const _lbl = ((Cats.CATEGORY_TILES.find((t) => t.id === browseCat) || {}).label || "").toLowerCase();
                        const _city = locName ? locName.split(",")[0] : "this area";
                        const _canRelax = sub && sub !== "all";
                        const _mi = Math.min(Math.round((sliderMi || DEFAULT_RADIUS_MI) + 15), 75);
                        const _widen = () => { autoRadiusRef.current = false; setSliderMi(_mi); setSearchRadius(Math.round(_mi * 1609.34)); };
                        const _relax = () => setSub("all");
                        const _act = _canRelax ? _relax : _widen;
                        return (
                          <div style={{ textAlign: "center", padding: "16px 16px 6px", color: C.muted, fontSize: 13, lineHeight: 1.5 }}>
                            <div>That's all {view.length} {_lbl ? _lbl + " " : ""}{view.length === 1 ? "spot" : "spots"} near {_city}{locApprox ? " (approximate location)" : ""}.</div>
                            {view.length < 8 && (
                              <div role="button" tabIndex={0} onClick={_act} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); _act(); } }}
                                style={{ display: "inline-block", marginTop: 8, color: C.accent, fontWeight: 800, cursor: "pointer" }}>
                                {_canRelax ? "Show all " + (_lbl || "spots") + " nearby" : "See more great spots — " + _mi + " mi out ↗"}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}
              {/* The former hero cards are retired; location and seasonal promotions remain. */}
              {!browseCat && (suggested && suggested.length > 0) && (() => {
                // The former hero/dice cards are retired. Their badge scans,
                // seven theme sorts, condition ranking and hook storage writes
                // produced no rendered card, yet ran behind every detail update.
                // The live promos below only need the original photo eligibility:
                // merge the same pools, retaining the first row for each ID.
                const seenPool = new Set();
                const hasPromoPhoto = [displayList, suggested, places].some((pool) =>
                  (pool || []).some((p) => {
                    if (!p || !p.id || seenPool.has(p.id)) return false;
                    seenPool.add(p.id);
                    return !!p.photo;
                  }));
                return (
                  <div style={{ marginBottom: 16 }}>
                    {locApprox && !locBannerGone && (
                      <div role="status" aria-label="Approximate location" style={{ display: "flex", justifyContent: "center", margin: "0 0 10px" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, maxWidth: "100%", background: "rgba(27,36,52,.78)", border: `1px solid ${C.border}`, borderRadius: 999, padding: "6px 9px 6px 11px" }}>
                          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: "50%", background: C.accent, flexShrink: 0 }} />
                          <span style={{ minWidth: 0, color: C.light, fontSize: 10.5, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Using {locName ? locName.split(",")[0] + " area" : "an approximate area"}</span>
                          <button onClick={() => { try { const el = document.querySelector('input[placeholder="Search a place or city"]'); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center", inline: "nearest" }); } } catch (e) {} }} style={{ background: "transparent", border: "none", color: C.accent, fontSize: 10.5, fontWeight: 850, cursor: "pointer", padding: 0 }}>Change</button>
                          <button onClick={() => setLocBannerGone(true)} aria-label="Dismiss approximate location notice" style={{ background: "transparent", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", padding: "0 2px", lineHeight: 1 }}>×</button>
                        </div>
                      </div>
                    )}
                    {hasPromoPhoto && (<>
                      {/* "Best move right now" section removed (owner 2026-07-17). The giveaway / World Cup / holiday promo cards below are separate features and stay. */}
                      {gwPop && (giveawayLive() || giveawaySoon()) && (() => {
                        /* v8.56.17 — owner-supplied giveaway card (2026-09-15): photo
                           hero, gold-rimmed dark card, two-step "Share 3 → You're
                           entered" strip, one full-width CTA. The entry mechanics,
                           snooze/once-a-day rules and analytics events are unchanged. */
                        const gwGold = "linear-gradient(180deg, #FFD27A 0%, #F2A93B 100%)";
                        const gwDone = gwCount >= 3;
                        const gwShared = Math.min(gwCount, 3);
                        const gwArrow = (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>);
                        let gwCta;
                        if (!giveawayLive()) gwCta = { label: "Opens July 4", disabled: true };
                        else if (!user) gwCta = { label: gwCount > 0 ? "Sign in to lock your entry" : "Sign in to enter", go: () => { gwPopClose("cta"); setAuthOpen(true, "giveaway"); try { logEvent("giveaway_pop_signin"); } catch (e) {} } };
                        else if (gwDone) gwCta = { label: "Keep exploring", go: () => gwPopClose("entered") };
                        else gwCta = { label: gwShared > 0 ? "Share " + (3 - gwShared) + " more to enter" : "Find a place to share", go: () => { gwPopClose("browse"); openBrowse("food"); try { logEvent("giveaway_pop_browse"); } catch (e) {} } };
                        return (
                        <div onClick={() => gwPopClose("x")} style={{ position: "fixed", inset: 0, zIndex: 88, background: "rgba(0,0,0,.66)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
                          <div ref={gwPopDlgRef} role="dialog" aria-modal="true" aria-labelledby="wf-gw-title" tabIndex={-1} onClick={(e) => e.stopPropagation()} style={{ outline: "none", width: "100%", maxWidth: 400, maxHeight: "calc(100dvh - 36px)", overflowY: "auto", borderRadius: 26, background: "#141414", border: "2px solid #E9A53F", boxShadow: "0 24px 60px rgba(0,0,0,.6)", position: "relative" }}>
                            <div style={{ position: "relative", aspectRatio: "980 / 550", background: "#1f2a22" }}>
                              <img src="/brand/giveaway-hilton-orlando-hero.jpg" alt="Resort pool and palm trees at Hilton Orlando" width={980} height={550} decoding="async" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
                              <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: "46%", background: "linear-gradient(180deg, rgba(20,20,20,0) 0%, rgba(20,20,20,.72) 58%, #141414 100%)" }} />
                              <button onClick={() => gwPopClose("x")} aria-label="Close giveaway" style={{ position: "absolute", top: 10, right: 10, width: 44, height: 44, borderRadius: "50%", background: "rgba(14,14,14,.88)", border: "2px solid #E9A53F", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14" /><path d="M19 5L5 19" /></svg>
                              </button>
                            </div>
                            <div style={{ position: "relative", marginTop: -30, padding: "0 20px 18px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "2.6px", color: "#F2B24A", textTransform: "uppercase", whiteSpace: "nowrap" }}>Wayfind giveaway</span>
                                <span aria-hidden="true" style={{ flex: "0 1 70px", height: 1.5, background: "#E9A53F", opacity: 0.85 }} />
                              </div>
                              <h2 id="wf-gw-title" style={{ margin: "8px 0 0", fontSize: "clamp(24px, 7.4vw, 29px)", fontWeight: 850, color: "#FFFFFF", lineHeight: 1.08, letterSpacing: "-0.6px" }}>
                                Win a 3-night stay<br />at <span style={{ background: gwGold, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" }}>Hilton Orlando</span>
                              </h2>
                              <p style={{ margin: "8px 0 0", fontSize: 14, color: "#EDEDED", lineHeight: 1.4 }}>Share any 3 places or lists on Wayfind by Oct 31 to enter.</p>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 14, padding: "12px clamp(10px, 3vw, 14px)", borderRadius: 14, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.03)" }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F2B24A" style={{ flexShrink: 0 }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 11v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8" /></svg>
                                  <span style={{ fontSize: "clamp(12px, 3.5vw, 15px)", fontWeight: 800, color: "#fff", whiteSpace: "nowrap" }}>{user && gwShared > 0 && !gwDone ? gwShared + " of 3" : "Share 3"}</span>
                                </span>
                                <span aria-hidden="true" style={{ color: "#F2B24A", display: "flex", flexShrink: 0 }}>{gwArrow}</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10" fill={gwDone ? "#F2B24A" : "none"} stroke="#F2B24A" strokeWidth="1.8" /><path d="M7.8 12.3l2.8 2.8 5.6-5.8" fill="none" stroke={gwDone ? "#141414" : "#F2B24A"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                  <span style={{ fontSize: "clamp(12px, 3.5vw, 15px)", fontWeight: 800, color: gwDone ? "#F2B24A" : "#fff", whiteSpace: "nowrap" }}>You're entered</span>
                                </span>
                              </div>
                              <button onClick={gwCta.go} disabled={!!gwCta.disabled} style={{ marginTop: 12, width: "100%", minHeight: 52, padding: "12px 16px", borderRadius: 14, background: gwGold, border: "none", color: "#16110A", fontSize: 17, fontWeight: 850, cursor: gwCta.disabled ? "default" : "pointer", opacity: gwCta.disabled ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 6px 18px rgba(242,169,59,.28)" }}>
                                {gwCta.label}{!gwCta.disabled && gwArrow}
                              </button>
                              <div style={{ textAlign: "center", marginTop: 12 }}>
                                <button onClick={() => { setGwOpen(true); try { logEvent("giveaway_pop_rules"); } catch (e) {} }} style={{ padding: "6px 8px", background: "transparent", border: "none", color: "#F2B24A", fontSize: 14, fontWeight: 700, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>How it works</button>
                              </div>
                            </div>
                          </div>
                        </div>
                        );
                      })()}
                      {gwOpen && (
                        <div onClick={() => setGwOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end" }}>
                          <div ref={gwRulesDlgRef} role="dialog" aria-modal="true" aria-label="Giveaway official rules" tabIndex={-1} onClick={(e) => e.stopPropagation()} style={{ outline: "none", background: C.panel, borderRadius: "18px 18px 0 0", width: "100%", maxHeight: "82vh", overflowY: "auto", padding: "18px 18px calc(20px + env(safe-area-inset-bottom))" }}>
                            <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 10 }}>Wayfind Annual Giveaway · Official Rules (2026)</div>
                            {["No purchase necessary. Free to enter.", "How to enter: create a free Wayfind account, then share any 3 different places or lists from the app between July 3 and October 31, 2026 (11:59 pm ET). Entries are counted on our server per account.", "Winner: one entrant selected at random on or about November 1, 2026, and notified via account email. Odds depend on the number of eligible entries.", "Prize: a 3-night stay at Hilton Orlando, provided by the sponsor. Approximate retail value $600 to $900. Dates subject to availability; no cash substitute. Taxes are the winner's responsibility.", "Eligibility: legal US residents 18 or older. Void where prohibited.", "Sponsor: Wayfind. This promotion is not sponsored, endorsed, or administered by Hilton or by Apple.", "Share progress shown on this device may differ from the server count if you share from multiple devices; the server count decides."].map((t, i) => (
                              <div key={i} style={{ fontSize: 12.5, color: C.light, lineHeight: 1.6, marginBottom: 9 }}>{t}</div>
                            ))}
                            <button onClick={() => setGwOpen(false)} style={{ marginTop: 6, padding: "10px 18px", borderRadius: 12, background: C.accent, border: "none", color: "#0D1117", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>Got it</button>
                          </div>
                        </div>
                      )}
                      {renderWorldCupCard(true)}
                      {/* The Coconut Grove sponsor now lives in the amazon rail
                          (DaypartRail sponsor tile), not here — see sponsorRail
                          + onOpenPartner below. */}
                      {(() => { const _h = Hol.activeHoliday(new Date()); if (!_h) return null;
                        /* v8.57 — A PROMO MAY NOT PROMISE A TOWN IT HAS NOTHING IN.
                           Hol.activeHoliday() is pure date math: true for every visitor
                           on earth for the 28 days before every federal holiday. It says
                           nothing about whether THIS centre has a single qualifying place.
                           Owner session 2026-09-04, centre = Hoffman, NJ (zero inventory):
                           every rail rendered its honest empty state and this card still
                           read "The best of Labor Day weekend in Hoffman, NJ / Top picks
                           for the holiday, near you". openHoliday() already knew — it bails
                           with "Nothing found ... nearby yet" — but only AFTER the promise
                           and the tap. The check now runs before the paint, from the one
                           definition in lib/promoLocation.js. */
                        if (!locationPromoAllowed({ coverage: railsCoverage })) return null;
                        const _c = Hol.themeFor(_h.key); const _ct = Hol.contentFor(_h.key, _h.name); return (
                        <div className="wf-hol-cv" style={{ borderRadius: 18, padding: "18px 16px 16px", marginBottom: 12, background: _c.grad, border: `1px solid ${_c.border}`, boxShadow: "0 10px 28px rgba(0,0,0,.42)", position: "relative", overflow: "hidden" }}>
                          <button type="button" className="wf-holiday-open" onClick={() => openHoliday(_h)} aria-label={_ct.headline(locName)} style={{ position: "absolute", inset: 0, zIndex: 1, opacity: 0, border: 0, padding: 0, cursor: "pointer", background: "transparent" }} />
                          <style dangerouslySetInnerHTML={styleHtml("@keyframes wfBurst{0%{transform:scale(.15);opacity:.95}70%{opacity:.4}100%{transform:scale(1);opacity:0}}@keyframes wfGlow{0%,100%{opacity:.55}50%{opacity:1}}@keyframes wfTwinkle{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}@keyframes wfSweep{0%{transform:translateX(-140%) skewX(-18deg)}100%{transform:translateX(240%) skewX(-18deg)}}")} />
                          <span style={{ position: "absolute", top: -18, right: 26, width: 120, height: 120, borderRadius: "50%", border: "2px solid #FFD166", opacity: 0, animation: "wfBurst 2.4s ease-out infinite", pointerEvents: "none" }} />
                          <span style={{ position: "absolute", top: 14, right: 96, width: 76, height: 76, borderRadius: "50%", border: "2px solid #FF6B6B", opacity: 0, animation: "wfBurst 2.4s ease-out .8s infinite", pointerEvents: "none" }} />
                          <span style={{ position: "absolute", top: -6, right: 150, width: 54, height: 54, borderRadius: "50%", border: "1.5px solid #7EA6FF", opacity: 0, animation: "wfBurst 2.4s ease-out 1.5s infinite", pointerEvents: "none" }} />
                          {[[18, 52, 4, "#FFD166", "2s", "0s"], [8, 122, 3, "#FFFFFF", "2.6s", ".5s"], [34, 88, 3, "#FF9EA0", "2.2s", "1s"], [5, 188, 4, "#FFD166", "2.4s", "1.4s"], [27, 152, 3, "#FFFFFF", "1.9s", ".8s"]].map(([t, r, sz, c, d, dl], _i) => (
                            <span key={_i} style={{ position: "absolute", top: t, right: r, width: sz, height: sz, borderRadius: "50%", background: c, boxShadow: `0 0 6px ${c}`, animation: `wfTwinkle ${d} ease-in-out ${dl} infinite`, pointerEvents: "none" }} />
                          ))}
                          <span style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "46%", background: "linear-gradient(105deg, transparent 0%, rgba(255,255,255,.09) 44%, rgba(255,255,255,.16) 50%, rgba(255,255,255,.09) 56%, transparent 100%)", animation: "wfSweep 5.6s ease-in-out infinite", pointerEvents: "none" }} />
                          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, background: _c.stripe, animation: "wfGlow 2.6s ease-in-out infinite" }} />
                          <button onClick={(e) => { e.stopPropagation(); const _t = _ct.headline(locName); shareLink(_t, listShareUrl("hol-" + _h.key, _t, 0, locName, _h.key), () => showToast("Link copied"), "Check this out on Wayfind: " + _t, () => { try { logEvent("share", null, { kind: "list", theme: "hol-" + _h.key }); } catch (er) {} giveawayMark("list:hol-" + _h.key); }); }} aria-label="Share" title="Share" style={{ position: "absolute", top: 10, right: 10, width: 34, height: 34, borderRadius: "50%", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.3)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", zIndex: 2 }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7" /></svg></button>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                            <span style={{ fontSize: 24, filter: "drop-shadow(0 0 8px rgba(255,209,102,.6))" }}>{_h.emoji}</span>
                            <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "1px", color: _c.text, textTransform: "uppercase" }}>Holiday special · {_ct.tag}</span>
                          </div>
                          <div style={{ fontSize: 21, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15, letterSpacing: "-0.3px" }}>{_ct.headline(locName)}</div>
                          <div style={{ fontSize: 12.5, color: _c.text, marginTop: 5, lineHeight: 1.4 }}>{_ct.sub}</div>
                          <div style={{ display: "inline-flex", alignItems: "center", marginTop: 12, padding: "8px 16px", borderRadius: 999, background: _c.accent, color: "#0D1117", fontSize: 12.5, fontWeight: 800 }}>See the picks ›</div>
                        </div>
                      ); })()}
                      
                      {/* The retired hero body stays absent; live promos retain their existing eligibility. */}
                    </>)}
                    {/* v5.66: the "More ways to explore" image cards + the Take-a-chance card are now folded into the single iOS-style list menu above — destinations + analytics preserved, no photos. */}
                  </div>
                );
              })()}
              {/* v3.7: mobile inline "You are exploring" card removed — it duplicated the 📍 This area tile sheet. Data is unchanged; it now loads only when the tile is opened. */}
              {/* v4.1: standalone "Happening at the library" card removed from home — this content now lives in the Community tile sheet (menuSheet === "community"). libraryEvents state and fetch are unchanged. */}
              {/* v5.35 / Move 3: inline ranked feed ("Finding the best options for" / "ranked by real reviews, not ads") was removed from home; DaypartRail renders its own PlaceCardSkeletons, so no 62vh ghost loader sits above CommunityFooter when !browseCat. */}
              {/* Wayfind Picks list removed from home: the ranked list now lives behind the Wayfind Picks hero card above, which opens the curated top 10 sheet. */}
              {/* Roll the Dice now renders as the last hook card inside the "Worth a look" section above, matching the editorial cards. */}
              {/* Inline ranked feed removed from home: browsing the full ranked list now happens inside the Wayfind Picks sheet, the Nearby tile, search, and categories. */}
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.border}`, textAlign: "center" }}>
              <div style={{ height: 24 }} />
                {/* Community strip — Instagram, the creator call, and in-app
                    feedback (to the DB, never email). Placed HERE, the one
                    below-content area a phone user reaches on "/" (the layout
                    footer is veiled here), and NOT in the side nav — owner's ask.
                    Pinned by scripts/check-community-footer.mjs. */}
                <CommunityFooter path="/" loc={locName || ""} build={BUILD_ID} userId={(user && user.id) || null} />
                <div style={{ height: 18 }} />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginBottom: 7 }}>
                  <a href="/privacy" style={{ fontSize: 12, fontWeight: 700, color: C.muted, textDecoration: "none" }}>Privacy</a>
                  <span style={{ color: C.border }}>·</span>
                  <a href="/terms" style={{ fontSize: 12, fontWeight: 700, color: C.muted, textDecoration: "none" }}>Terms</a>
                </div>
                <div style={{ fontSize: 13, color: "#E6EDF3", lineHeight: 1.45, maxWidth: 420, margin: "0 auto" }}>Some links on this page are affiliate links. We may earn a commission if you book through them. It never changes our rankings.</div>
                <PoweredByStrip compact />
                <div onClick={() => { try { window.__wfv = (window.__wfv || 0) + 1; clearTimeout(window.__wfvT); window.__wfvT = setTimeout(() => { window.__wfv = 0; }, 2200); if (window.__wfv >= 5) { window.__wfv = 0; wfShowDiag(); } } catch (e) {} }} style={{ fontSize: 11, color: C.muted, opacity: 0.6, marginTop: 12, textAlign: "center", cursor: "pointer" }}>Wayfind · {BUILD_ID}</div>
              </div>
              <div style={{ height: 20 }} />
              </div>
            </div>
            </>
          );
        })()}

        {screen === "surprise" && <SurpriseScreen ctx={ctx} />}
        {oneMoveOpen && (
          <OneMoveSheet
            mode="sheet"
            entry="surprise"
            center={center}
            city={typeof locName === "string" ? locName : ""}
            clear={!!(weather && weather.wet === false)}
            onClose={() => setOneMoveOpen(false)}
            onClassic={openClassicSurprise}
          />
        )}

        {screen === "experience" && activeBadge && EXPERIENCES[activeBadge] && <ExperienceScreen ctx={ctx} />}

        {screen === "coupons" && <CouponsScreen ctx={ctx} />}
        {/* Favorites is the on-device control center for explicit reactions.
            It stays usable before sign-in; the screen offers sign-in only as
            optional cloud sync. Itinerary remains account-backed. */}
        {screen === "saved" && <SavedScreen ctx={ctx} />}
        {screen === "itinerary" && (authReady && !user && !hasLocalGuestTrip ? <AuthWall label="your Itinerary" onSignIn={() => setAuthOpen(true, "auth_wall")} onBuildTrip={() => { setAuthOpen(false); try { const detail = { surface: "itinerary_auth_wall" }; window.__wfPendingPlannerOpen = detail; window.dispatchEvent(new CustomEvent("wf:planner-open", { detail })); } catch {} }} detail={itineraryFlags.sync ? "Sign in to plan trips. Your trips sync across your devices." : "Sign in to plan trips and build itineraries."} /> : <ItineraryScreen ctx={ctx} />)}

        {screen === "shared" && sharedList && <SharedScreen ctx={ctx} />}
        {screen === "shared" && sharedItinerary && !sharedList && <SharedItineraryScreen ctx={ctx} />}
        {screen === "events" && <EventsScreen ctx={ctx} />}
      </div>

      {/* Roll the dice */}
      <style dangerouslySetInnerHTML={styleHtml("@keyframes wfroll{0%{transform:rotate(0deg) scale(1)}50%{transform:rotate(180deg) scale(1.25)}100%{transform:rotate(360deg) scale(1)}}")} />
      {rolling && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(13,17,23,.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
          <div style={{ fontSize: 92, lineHeight: 1, animation: "wfroll 0.5s linear infinite" }}>{diceFace}</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>Finding your spot…</div>
          <div style={{ fontSize: 12.5, color: C.light }}>Letting the dice decide</div>
        </div>
      )}
      {radiusSheet && (
        <div style={sheetBg} onClick={() => setRadiusSheet(false)}>
          <div style={{ ...sheet, padding: "6px 16px calc(20px + env(safe-area-inset-bottom))", overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => setRadiusSheet(false))} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div style={{ textAlign: "center", marginTop: 4 }}>
              <div style={{ fontSize: 30 }}>📍</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.text, marginTop: 4 }}>How far should we look?</div>
              <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.4 }}>Search distance from {locName || center.name || "you"}.</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 18 }}>
              {[{ mi: 3, v: 4828 }, { mi: 5, v: 8047 }, { mi: 10, v: 16093 }, { mi: 15, v: 24140 }, { mi: 25, v: 40234 }, { mi: 30, v: 48280 }].map((r) => {
                const on = pendingRadius === r.v;
                return (
                  <button key={r.v} onClick={() => setPendingRadius(r.v)} style={{ padding: "16px 8px", borderRadius: 14, border: `1.5px solid ${on ? C.accent : C.border}`, background: on ? C.adim : C.card, color: on ? C.accent : C.light, fontSize: 18, fontWeight: 800, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                    <span>{r.mi}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: on ? C.accent : C.muted }}>miles</span>
                  </button>
                );
              })}
            </div>
            <button onClick={() => { setSearchRadius(pendingRadius); setRadiusSheet(false); }} style={{ width: "100%", marginTop: 18, height: 52, borderRadius: 14, border: "none", background: "linear-gradient(180deg, #FB923C 0%, #F97316 52%, #EA580C 100%)", color: "#fff", fontSize: 15.5, fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 14px rgba(249,115,22,.4)" }}>Search this area</button>
            <div style={{ textAlign: "center", fontSize: 11.5, color: C.muted, marginTop: 10 }}>We only search again when you tap the button, to save data.</div>
          </div>
        </div>
      )}
      {diceChoose && !rolling && (
        <div onClick={() => setDiceChoose(false)} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(13,17,23,.85)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={(ev) => ev.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => setDiceChoose(false))} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd} style={{ width: "100%", maxWidth: 480, maxHeight: "82vh", overflowY: "auto", overscrollBehaviorY: "contain", transition: SHEET_EASE, background: C.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20, border: `1px solid ${C.border}`, padding: "6px 16px calc(22px + env(safe-area-inset-bottom))" }}>
            <Grabber />
            <div style={{ fontSize: 18, fontWeight: 800, color: C.text, marginBottom: 3 }}>🎲 Pick for me</div>
            <div style={{ fontSize: 13, color: C.light, marginBottom: 14, lineHeight: 1.5 }}>Pick what you are in the mood for and the dice lands you on a top rated spot near you that is open now.</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
              {[
                { label: "🍽️ Food", cat: "food", kw: "" },
                { label: "☕ Coffee", cat: "food", kw: "coffee" },
                { label: "🍰 Dessert", cat: "food", kw: "dessert" },
                { label: "🍸 Bars & drinks", cat: "nightlife", kw: "bar" },
                { label: "🍺 Breweries", cat: "nightlife", kw: "brewery" },
                { label: "🌃 Nightlife", cat: "nightlife", kw: "night club" },
                { label: "🎵 Live music", cat: "nightlife", kw: "live music" },
                { label: "🌊 Waterfront", cat: "food", kw: "waterfront" },
                { label: "💕 Date night", cat: "food", kw: "romantic restaurant" },
                { label: "🎯 Activities", cat: "attractions", kw: "things to do" },
                // v6.44 (owner: "parks continue to show with a bug"). The keyword was
                // the bare string "park", which Google's text search happily satisfies
                // with theme parks, trampoline parks, arcades and any prominent
                // tourist_attraction nearby — and rollFor applied NO filter, it just
                // sorted the raw result by wfScore. The single highest-scoring
                // "attraction" in Orlando is an escape room with 26k reviews, so
                // "Parks & outdoors" reliably rolled an indoor escape room.
                // Fixed on both halves: a keyword that describes actual green space,
                // and a predicate that rollFor now enforces (see rollFor).
                { label: "🌳 Parks & outdoors", cat: "attractions", kw: "park botanical garden nature preserve trail", filter: (p) => {
                  const t = ((p.types || []).join(" ") + " " + (p.name || "")).toLowerCase();
                  // Indoor/ticketed venues first — several of them literally contain
                  // the substring "park" (amusement_park, water_park, trampoline park).
                  if (/amusement|theme_?park|water_?park|trampoline|escape|bowling|arcade|movie|cinema|casino|shopping_mall|parking|night_club|\bgym\b|museum|aquarium|\bzoo\b|axe|karting|go.?kart|mini.?golf/.test(t)) return false;
                  return /\bpark\b|botanical|garden|nature|preserve|\btrail|greenway|boardwalk|\bpier\b|campground|natural_feature|scenic|lake|springs?\b/.test(t);
                } },
                { label: "👨‍👩‍👧 Family", cat: "attractions", kw: "family friendly" },
                { label: "🛍️ Shopping", cat: "shopping", kw: "" },
                { label: "🎲 Anything", any: true },
              ].map((d) => (
                <button key={d.label} onClick={() => rollFor(d)} style={{ flex: d.any ? "1 1 100%" : "1 1 calc(50% - 5px)", padding: "13px 10px", borderRadius: 14, border: `1px solid ${d.any ? C.accent : C.border}`, background: d.any ? C.adim : C.card, color: d.any ? C.accent : C.text, fontSize: 14, fontWeight: d.any ? 800 : 700, cursor: "pointer" }}>{d.label}</button>
              ))}
            </div>
            <button onClick={() => setDiceChoose(false)} style={{ width: "100%", marginTop: 12, padding: "11px 0", borderRadius: 12, border: "none", background: "transparent", color: C.muted, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
          </div>
        </div>
      )}

      {/* v8.3 — EXACTLY ONE NAV PER SCREEN. NEVER TWO. NEVER ZERO.
          (owner, 2026-08-16, both halves of the same rule.)

          FIRST HALF: "there is also two menus one on the bottom and one of them
          top remove the one from the bottom and just keep it on the top… that is
          duplication we are only keeping one which is the one underneath the
          search bar." Every screen that renders the top nav had the same six
          WF_DESTINATIONS twice on one phone screen. Gone.

          SECOND HALF, and it is why this is a CONDITION and not a deletion:
          "look at this page — how would we go back if we no longer have the
          bottom menu here?" /map is a full-bleed immersive surface. All four top
          rows are gated `screen !== "map"` (the map owns the viewport and has
          its own floating chrome), so deleting the bar outright left that one
          screen with NO way out at all. Swept every screen in the shell —
          coupons, events, experience, explore, itinerary, saved, shared,
          suggested, surprise all render the top nav; map is the only one that
          renders none, and this is the only exception.

          NOT a viewport condition — `screen` is content state, so this is not
          the isDesktop-drives-geometry pattern test-layout-shift §5 bans.

          Locked by scripts/check-one-nav-per-screen.mjs, which fails the build
          if any screen renders zero navigation affordances or two. Nothing
          checked that before, which is exactly how the stranding shipped. */}
      {screen === "map" && (
      <nav className="wf-bottom-nav" aria-label="Primary navigation" style={{ position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 480, margin: "0 auto", zIndex: 20, background: C.panel, borderTop: `1px solid ${C.border}`, display: "flex", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {WF_DESTINATIONS.map((d) => {
          const active = d.id === screen;
          return (
          <a className={`wf-bottom-nav-item${active ? " is-active" : ""}`} key={d.id} href={d.href} aria-label={d.label} aria-current={active ? "page" : undefined} onClick={(e) => { e.preventDefault(); goDestination(d.id, active); }} style={{ flex: 1, padding: "9px 6px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "transparent", border: "none", borderRadius: 0, cursor: "pointer", textDecoration: "none" }}>
            <span className="wf-bottom-nav-icon"><NavIcon name={d.icon} color={active ? C.accent : C.muted} size={25} strokeWidth={active ? 2.3 : 2} /></span>
            <span className="wf-bottom-nav-label" style={{ fontSize: 11.2, fontWeight: active ? 800 : 600, color: active ? C.accent : C.muted }}>{d.label}</span>
          </a>
          );
        })}
      </nav>
      )}

      {/* Detail sheet */}
      {detail && <DetailSheet ctx={ctx} />}
      {socialFind && <SocialFindSheet ctx={ctx} />}


      {/* Hook editorial page — full-screen themed experience, not a sheet */}
      {cuisineSheet && (() => {
        const cs = cuisineSheet; const list = cs.list || cuisineList(cs.label);
        return (
          <div onClick={() => setCuisineSheet(null)} style={{ position: "fixed", inset: 0, zIndex: 95, background: "rgba(0,0,0,.62)", backdropFilter: "blur(3px)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: "#0D1117", width: "100%", maxWidth: 640, maxHeight: "82vh", overflowY: "auto", borderRadius: "20px 20px 0 0", border: `1px solid ${C.border}`, padding: "16px 16px 28px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4, gap: 10 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{cs.title || ("Top " + cs.label + " near you")}</div>
                <button onClick={() => setCuisineSheet(null)} aria-label="Close" style={{ background: "transparent", border: "none", color: C.muted, fontSize: 24, cursor: "pointer", lineHeight: 1, flexShrink: 0 }}>×</button>
              </div>
              <div style={{ fontSize: 12.5, color: C.muted, marginBottom: 12 }}>{list.length > 0 ? (cs.sub || ("The best " + cs.label.toLowerCase() + " spots loaded nearby, ranked by quality, distance and time.")) : (cs.title ? "Nothing loaded for this yet. Give the area a moment to finish loading, then try again." : "No " + cs.label.toLowerCase() + " spots loaded nearby yet. Try searching this cuisine.")}</div>
              {list.map((p, i) => (
                <div key={p.id} onClick={() => { setCuisineSheet(null); openDetail(p); }} role="button" tabIndex={0} onKeyDown={KB_CLICK} aria-label={`Open ${p.name}`} style={{ display: "flex", alignItems: "center", gap: 11, padding: "9px 0", borderBottom: i < list.length - 1 ? `1px solid ${C.border}` : "none", cursor: "pointer" }}>
                  <div style={{ width: 22, textAlign: "center", fontSize: 13.5, fontWeight: 800, color: i < 3 ? C.accent : C.muted, flexShrink: 0 }}>{i + 1}</div>
                  <FallbackImg src={p.photo} icon={iconForPlace(p)} style={{ width: 46, height: 46, borderRadius: 10, objectFit: "cover", flexShrink: 0, display: "block" }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 2, fontSize: 11.5 }}>
                      <PlaceScoreChip p={p} size={12} />
                      {(() => { const c = Dining.costForTwo(p); return c.listed ? <span style={{ color: C.green, fontWeight: 700 }}>{c.tier || "$$"}</span> : (p.price ? <span style={{ color: C.green, fontWeight: 700 }}>{p.price}</span> : null); })()}
                      {(() => { const lo = liveOpen(p); return lo === true ? <span style={{ color: C.green, fontWeight: 700 }}>Open</span> : lo === false ? <span style={{ color: C.red, fontWeight: 700 }}>Closed</span> : null; })()}
                      <PlaceDistance place={p} style={{ color: C.muted }} />
                    </div>
                  </div>
                  <span style={{ color: C.muted, fontSize: 16, flexShrink: 0 }}>›</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
      {hookDetail && <HookDetailSheet ctx={ctx} />}

      {linkActionPrompt && linkActionPrompt.place ? (
        <div role="dialog" aria-label={deepLinkPromptLabel(linkActionPrompt.action, linkActionPrompt.place.name)} data-deep-link-prompt={linkActionPrompt.action} style={{ position: "fixed", bottom: 132, left: "50%", transform: "translateX(-50%)", zIndex: 1100, background: C.text, color: C.bg, fontSize: 13, fontWeight: 700, padding: "10px 18px", borderRadius: 999, boxShadow: "0 8px 24px rgba(0,0,0,.4)", display: "flex", alignItems: "center", gap: 12, maxWidth: "calc(100vw - 32px)" }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{deepLinkPromptLabel(linkActionPrompt.action, linkActionPrompt.place.name)}</span>
          <button type="button" data-deep-link-confirm onClick={confirmLinkAction} style={{ background: "transparent", border: "none", color: C.accent, fontWeight: 800, fontSize: 13, cursor: "pointer", padding: 0 }}>{linkActionPrompt.action === "save" ? "Save" : "Yes"}</button>
          <button type="button" aria-label="Dismiss" onClick={() => setLinkActionPrompt(null)} style={{ background: "transparent", border: "none", color: C.bg, opacity: 0.7, fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0 }}>Not now</button>
        </div>
      ) : null}

      {/* Copied toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 84, left: "50%", transform: "translateX(-50%)", zIndex: 1100, background: C.text, color: C.bg, fontSize: 13, fontWeight: 700, padding: "10px 18px", borderRadius: 999, boxShadow: "0 8px 24px rgba(0,0,0,.4)", display: "flex", alignItems: "center", gap: 10 }}>
          <span>{toast}</span>
          {toastAction ? <button type="button" onClick={() => { const run = toastAction.run; setToast(""); setToastAction(null); try { run(); } catch (e) {} }} style={{ background: "transparent", border: "none", color: C.accent, fontWeight: 800, fontSize: 13, cursor: "pointer", padding: 0 }}>Undo</button> : null}
        </div>
      )}

      {/* Full-screen photo viewer — pages through the whole gallery (v6.43) */}
      {lightbox && (() => {
        const total = lightboxPhotos.length;
        const canPage = total > 1 && lightboxIndex >= 0;
        const arrow = (side) => ({
          position: "absolute", top: "50%", transform: "translateY(-50%)",
          [side]: "max(8px, env(safe-area-inset-" + side + "))",
          width: 48, height: 48, borderRadius: "50%",
          border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.55)",
          color: "#fff", fontSize: 26, lineHeight: 1, cursor: "pointer", zIndex: 2,
          display: "grid", placeItems: "center", padding: 0,
        });
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detail && detail.name ? "Photos of " + detail.name : "Photo viewer"}
            onClick={closeLightbox}
            onTouchStart={lightboxTouchStart}
            onTouchMove={lightboxTouchMove}
            onTouchEnd={lightboxTouchEnd}
            onTouchCancel={lightboxTouchEnd}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.92)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 12, touchAction: "pan-y pinch-zoom", overflow: "hidden" }}
          >
            <img
              src={lightbox}
              alt={detail && detail.name ? "Photo of " + detail.name : "Full-size photo"}
              onClick={closeLightbox}
              draggable={false}
              style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 8, transform: lbDrag ? "translateX(" + lbDrag + "px)" : undefined, transition: lbDrag ? "none" : "transform .18s ease-out", willChange: canPage ? "transform" : undefined }}
            />
            <button onClick={() => setLightbox(null)} aria-label="Close" style={{ position: "absolute", top: "max(16px, calc(env(safe-area-inset-top) + 10px))", right: 16, width: 44, height: 44, borderRadius: "50%", border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 20, cursor: "pointer", zIndex: 2 }}>✕</button>
            {canPage && (
              <>
                <button onClick={(e) => { e.stopPropagation(); goLightbox(-1); }} aria-label="Previous photo" style={arrow("left")}>‹</button>
                <button onClick={(e) => { e.stopPropagation(); goLightbox(1); }} aria-label="Next photo" style={arrow("right")}>›</button>
              </>
            )}
            <div style={{ position: "absolute", bottom: "max(20px, calc(env(safe-area-inset-bottom) + 12px))", left: 0, right: 0, textAlign: "center", pointerEvents: "none" }}>
              {(() => {
                // #1188 — SOURCE-AWARE, not hardcoded. The old version said
                // "· via Google" for every photo whose per-photo author string
                // was empty — correct for an actual Google photo with no named
                // author, but ALSO exactly the shape a NON-Google single-photo
                // source leaves behind: app/api/outdoors/route.js sets a
                // place-level detail.photoAttr ("NPS", "Recreation.gov") but
                // never a per-photo detail.photoAttrs[] entry, so those cards'
                // lightbox falsely credited Google. A free Wikimedia photo
                // (lib/freePhoto.js) would leave the identical shape. The tell
                // is the ARRAY itself, not one entry in it: Google's own
                // normalize (lib/google.js) always populates photoAttrs with
                // one slot per photo (even a "" slot for an unnamed Google
                // author); a source that never populated the array at all is
                // never Google, so this only claims Google when there is
                // actual per-photo evidence for it.
                // Kept as the literal `detail.photoAttrs[lightboxIndex]` shape
                // (test-lightbox-paging.mjs asserts on exactly this text) —
                // the per-photo lookup that keeps a paging viewer's credit on
                // the photo actually on screen.
                // Google/permitted/licensed credit comes ONLY from the live JSON for the image on screen.
                const liveCredit = liveCreditFor(detail, lightbox);
                if (liveCredit) return <div style={{ marginBottom: 3 }}><PhotoCredit credit={liveCredit} style={{ color: "rgba(255,255,255,.85)" }} /></div>;
                const oi = detail && Array.isArray(detail.photos) ? detail.photos.indexOf(lightbox) : -1;
                const by = oi >= 0 && Array.isArray(detail.photoAttrs) ? (detail.photoAttrs[oi] || "") : "";
                const singleSourceAttr = detail && Array.isArray(detail.photoAttrs) && detail.photoAttrs.length === 0 ? (detail.photoAttr || "") : "";
                const label = by === "Wayfind" ? "Photo: Wayfind" : singleSourceAttr ? "Photo: " + singleSourceAttr : "";
                return label ? <div style={{ color: "rgba(255,255,255,.85)", fontSize: 11.5, fontWeight: 600, marginBottom: 3 }}>{label}</div> : null;
              })()}
              {canPage && <div aria-live="polite" style={{ color: "rgba(255,255,255,.92)", fontSize: 12.5, fontWeight: 700, marginBottom: 3 }}>{lightboxIndex + 1} / {total}</div>}
              <div style={{ color: "rgba(255,255,255,.6)", fontSize: 12 }}>{canPage ? "Swipe to browse · tap to close" : "Tap anywhere to close"}</div>
            </div>
          </div>
        );
      })()}

      {/* Account menu — opens from the header avatar so a tap no longer signs you out by accident */}
      {accountOpen && user && <AccountSheet ctx={ctx} />}
      {tasteOpen && (() => {
        // FILTER ON READ, LABEL, MERGE — all three live in tasteChips()
        // (lib/taste.js), not here. See that function for why each one exists;
        // the short version is that the view must never render a raw taxonomy
        // token, must never show two chips that mean the same thing, and must
        // never trust that what is already in storage was written under the
        // current rules. v6.56 moved the loop out of this closure so the
        // Favorites entry row can count exactly what this panel will show.
        const top = tasteChips(tasteVecState || {}).slice(0, 24);
        return (
          <div role="dialog" aria-label="Your taste" onClick={() => setTasteOpen(false)} style={{ ...sheetBg }}>
            <div className="wf-taste-sheet" onClick={(e) => e.stopPropagation()} style={{ ...sheet, maxWidth: 480, maxHeight: "82vh", padding: "6px 18px calc(22px + env(safe-area-inset-bottom))", overscrollBehaviorY: "contain", transition: SHEET_EASE }}>
              <Grabber />
              <div className="wf-taste-body">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                    <span className="wf-taste-mark" aria-hidden="true">✦</span>
                    <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-.015em", color: C.text }}>Your taste</div>
                  </div>
                  <button onClick={() => setTasteOpen(false)} aria-label="Close" style={{ flexShrink: 0, minWidth: 40, minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", border: "none", color: C.muted, fontSize: 20, cursor: "pointer" }}>✕</button>
                </div>
                <p style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.5, margin: "0 0 14px" }}>Everything Wayfind has learned from what you like, save, and share. Remove anything, or clear it all.</p>
                {top.length ? (
                  <div className="wf-taste-cloud">
                    {top.map((c) => (
                      /* The chip SHOWS tasteLabel but every action still carries
                         the RAW stored value(s) in c.vals — forgetting by the
                         label alone would quietly delete nothing. A merged chip
                         (e.g. "American") can carry more than one raw value
                         (american_restaurant + californian_restaurant), and
                         forgetTasteItem deletes all of them together. */
                      <span key={c.dim + "|" + c.label} className={"wf-taste-chip" + (c.w >= 0 ? "" : " is-neg")}>
                        {c.w >= 0 ? null : <span className="wf-taste-chip-neg">not</span>}
                        {c.label}
                        <button onClick={() => forgetTasteItem(c.dim, c.vals)} aria-label={"Forget " + c.label} className="wf-taste-x">✕</button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 13, color: C.muted }}>Nothing learned yet. Like, save, and share a few places and your taste shows up here.</p>
                )}
                <div style={{ display: "flex", gap: 9, marginTop: 20 }}>
                  {/* v6.56: "turn it off" and "erase it" were the SAME button
                      until now — resetTaste() sets consent to off AND wipes the
                      vector. The Favorites row promises a person can stop the
                      re-ranking, and a promise whose only implementation also
                      deletes everything they taught the app is a lie by
                      omission. Two buttons, two verbs, both honest. */}
                  <button onClick={() => { setConsent("off"); setTasteOpen(false); try { logEvent("taste_consent", null, { v: "off", from: "sheet" }); } catch (e) {} }} className="wf-taste-btn is-quiet">Turn off</button>
                  <button onClick={() => { resetTaste(); setTasteOpen(false); }} className="wf-taste-btn is-danger">Reset</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* App-tile sheets: opened from the home navigation grid */}
      {menuSheet && <MenuSheet ctx={ctx} />}

      {/* Save-to-list sheet */}
      {authOpen && <AuthSheet ctx={ctx} />}
      {introOpen && <IntroSheet ctx={ctx} />}
      {recoveryOpen && <AuthSheet ctx={ctx} />}
      {saveTarget && (
        <div style={sheetBg} onClick={() => setSaveTarget(null)}>
          <div style={{ ...sheet, padding: "6px 16px 32px", overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => setSaveTarget(null))} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div style={{ width: 36, height: 4, background: C.border, borderRadius: 2, margin: "0 auto 16px" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: C.text }}>Add to favorites</div>
              <button onClick={() => { setSaveTarget(null); setNewListOpen(true); }} style={{ background: "none", border: `1px solid ${C.accent}`, color: C.accent, fontSize: 12, fontWeight: 700, padding: "6px 12px", borderRadius: 18, cursor: "pointer" }}>+ New list</button>
            </div>
            {Object.values(lists).map((l) => (
              <div key={l.id} onClick={() => saveToList(l.id)} role="button" tabIndex={0} onKeyDown={KB_CLICK} aria-label={`Save to ${l.name || "list"}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: 13, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, marginBottom: 8, cursor: "pointer" }}>
                <span style={{ fontSize: 26 }}>{l.emoji}</span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{l.name}</div>
                  <div style={{ fontSize: 13, color: C.muted }}>{l.places.length} places{l.places.some((p) => p.id === saveTarget.id) ? " · Added ✓" : ""}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create-list sheet */}
      {listMenu && lists[listMenu] && (
        <div style={sheetBg} onClick={() => setListMenu(null)}>
          <div style={{ ...sheet, padding: "6px 16px 28px", overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => setListMenu(null))} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div style={{ width: 36, height: 4, background: C.border, borderRadius: 2, margin: "0 auto 16px" }} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 22 }}>{lists[listMenu].emoji}</span>
              <span style={{ fontSize: 17, fontWeight: 700, color: C.text }}>{lists[listMenu].name}</span>
            </div>
            {[{ label: "Open", run: () => { const id = listMenu; setListMenu(null); setActiveList(id); } }, { label: "Share", run: () => { const l = lists[listMenu]; setListMenu(null); shareList(l.places, l.name); } }, { label: "Rename", run: () => { if (!requireAuth("Sign up free to keep your lists tidy — on every device.")) return; openRename(listMenu); } }].map((a) => (
              <button key={a.label} onClick={a.run} style={{ width: "100%", textAlign: "left", padding: "14px 14px", marginBottom: 8, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, color: C.text, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>{a.label}</button>
            ))}
            {listMenu !== "favorites" && (
              <button onClick={() => { const id = listMenu; setListMenu(null); deleteList(id); }} style={{ width: "100%", textAlign: "left", padding: "14px 14px", background: C.card, border: `1px solid ${C.red}55`, borderRadius: 12, color: C.red, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Delete list</button>
            )}
          </div>
        </div>
      )}
      {renamingList && (
        <div style={sheetBg} onClick={() => { setRenamingList(null); setNewName(""); }}>
          <div style={{ ...sheet, padding: "6px 16px 32px", overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => { setRenamingList(null); setNewName(""); })} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div style={{ width: 36, height: 4, background: C.border, borderRadius: 2, margin: "0 auto 16px" }} />
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14, color: C.text }}>Rename list</div>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && renameList()} placeholder="List name" style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px", background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 12, color: C.text, fontSize: 16, outline: "none", marginBottom: 16 }} />
            <button onClick={renameList} disabled={!newName.trim()} style={{ width: "100%", padding: 14, background: newName.trim() ? C.accent : C.card, border: "none", borderRadius: 12, color: newName.trim() ? "#fff" : C.muted, fontSize: 15, fontWeight: 700, cursor: newName.trim() ? "pointer" : "default" }}>Save</button>
          </div>
        </div>
      )}
      {newListOpen && (
        <div style={sheetBg} onClick={() => setNewListOpen(false)}>
          <div style={{ ...sheet, padding: "6px 16px 32px", overscrollBehaviorY: "contain", transition: SHEET_EASE }} onClick={(e) => e.stopPropagation()} onTouchStart={(e) => sheetDragStart(e, () => setNewListOpen(false))} onTouchMove={sheetDragMove} onTouchEnd={sheetDragEnd}>
            <Grabber />
            <div style={{ width: 36, height: 4, background: C.border, borderRadius: 2, margin: "0 auto 16px" }} />
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14, color: C.text }}>New list</div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createList()}
              placeholder="List name (e.g. Date Night)"
              style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px", background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 12, color: C.text, fontSize: 16, outline: "none", marginBottom: 16 }}
            />
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 10 }}>Pick an icon</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 8, marginBottom: 20 }}>
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => setNewEmoji(e)} style={{ fontSize: 22, padding: "8px 0", borderRadius: 10, cursor: "pointer", background: newEmoji === e ? C.adim : C.card, border: `1.5px solid ${newEmoji === e ? C.accent : C.border}` }}>{e}</button>
              ))}
            </div>
            <button onClick={createList} disabled={!newName.trim()} style={{ width: "100%", padding: 14, background: newName.trim() ? C.accent : C.card, border: "none", borderRadius: 12, color: newName.trim() ? "#fff" : C.muted, fontSize: 15, fontWeight: 700, cursor: newName.trim() ? "pointer" : "default" }}>Create list</button>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

function SwipeRow({ children, onDelete }) {
  const REVEAL = 84;
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const sx = useRef(0); const sy = useRef(0); const base = useRef(0); const horiz = useRef(false);
  function start(e) { const t = e.touches[0]; sx.current = t.clientX; sy.current = t.clientY; horiz.current = false; setDrag(true); }
  function move(e) {
    const t = e.touches[0]; const mx = t.clientX - sx.current; const my = t.clientY - sy.current;
    if (!horiz.current) { if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) horiz.current = true; else return; }
    let nd = base.current + mx; if (nd > 0) nd = 0; if (nd < -(REVEAL + 40)) nd = -(REVEAL + 40); setDx(nd);
  }
  function end() { setDrag(false); const open = dx < -REVEAL / 2; const nd = open ? -REVEAL : 0; base.current = nd; setDx(nd); }
  return (
    <div style={{ position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "flex-end" }}>
        <div onClick={(e) => { e.stopPropagation(); onDelete(); }} style={{ width: REVEAL, background: C.red, color: "#fff", fontWeight: 800, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>Delete</div>
      </div>
      <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} style={{ transform: `translateX(${dx}px)`, transition: drag ? "none" : "transform .2s ease", background: C.bg, position: "relative", touchAction: "pan-y" }}>
        {children}
      </div>
    </div>
  );
}
// v4.84 — the shared bookable-activities rail (Viator products). Used on the
// viator-flagged vibes and the Things to do browse. Links carry partner
// attribution from the API; taps go through openExternal (PWA-safe).
// v6.44 (Experiences v3): the table-backed, categorised Viator rail for Things
// to Do. Reads cached wf_experiences through the same-origin-guarded
// /api/experiences — a DB read, so the distance rungs reach 90/120mi with NO
// per-mile Google Places cost (unlike the place-search radius, which stays 60mi
// to protect against the Places bill). Ships DARK (renders null) until the
// migration + cron populate the table. Every card href goes through our own
// /api/viator/go via lib/affiliates.viatorProductGoUrl (2026-09-10 — it used to
// be viatorDirectUrl, i.e. a live partner href in crawlable DOM), and the
// section carries the FTC commission
// disclosure proximate to the earning cards — test-experiences-v3 locks both.
// Default 30mi = the user's home market only (honest "near you"); the rungs
// widen EXPLICITLY (60→90→120 reaches Orlando from Sarasota). Every card also
// names its market (t.city) so a widened, multi-market view never shows a
// far-away tour with no location cue — the same honesty bar as the browse feed.
const EXP_MI_RUNGS = [30, 60, 90, 120];
function ExperienceCategoryRail({ metro, lat, lng, logEvent }) {
  const [cat, setCat] = useState("all");
  const [mi, setMi] = useState(30);
  const [st, setSt] = useState({ items: [], chipCounts: {}, hasMore: false, dark: null });
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const pageRef = useRef(0);
  const log = (a, x) => { try { logEvent && logEvent(a, null, x); } catch (e) {} };
  const qstr = (p) => {
    const q = new URLSearchParams();
    if (metro) q.set("metro", metro);
    if (typeof lat === "number" && typeof lng === "number") { q.set("lat", String(lat)); q.set("lng", String(lng)); q.set("mi", String(mi)); }
    q.set("cat", cat); q.set("limit", "12"); q.set("page", String(p));
    return q.toString();
  };

  useEffect(() => {
    let dead = false; setBusy(true); pageRef.current = 0;
    fetch("/api/experiences?" + qstr(0)).then((r) => (r.ok ? r.json() : null), () => null).then((res) => {
      if (dead) return;
      if (!res || res.dark) { setSt({ items: [], chipCounts: {}, hasMore: false, dark: true }); setBusy(false); return; }
      setSt({ items: res.items || [], chipCounts: res.chipCounts || {}, hasMore: !!res.hasMore, dark: false }); setBusy(false);
    });
    return () => { dead = true; };
  }, [cat, mi, metro, lat, lng]);

  const loadMore = () => {
    if (more) return; setMore(true);
    const next = pageRef.current + 1;
    fetch("/api/experiences?" + qstr(next)).then((r) => (r.ok ? r.json() : null), () => null).then((res) => {
      pageRef.current = next; setMore(false);
      if (res && !res.dark) setSt((s) => ({ ...s, items: [...s.items, ...(res.items || [])], hasMore: !!res.hasMore }));
    });
    log("exp_load_more", { cat, mi });
  };

  if (st.dark) return null; // ships dark until the table is populated

  const chips = DISPLAY_CHIPS.filter((c) => c.key === "all" || (st.chipCounts[c.key] || 0) > 0);
  return (
    <div style={{ margin: "4px 0 18px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: ".4px" }}>Bookable experiences</span>
        <span style={{ fontSize: 9.5, color: C.muted }}>via Viator</span>
      </div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 6, marginBottom: 4 }}>
        {chips.map((c) => {
          const on = c.key === cat;
          return (
            <button key={c.key} onClick={() => { setCat(c.key); log("exp_chip", { cat: c.key }); }} style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "center", gap: 5, padding: "7px 13px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 700, border: `1px solid ${on ? C.accent : C.border}`, background: on ? C.adim : C.card, color: on ? C.accent : C.text }}>
              <span aria-hidden="true">{c.icon}</span>{c.label}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center" }}>
        <span style={{ fontSize: 11, color: C.muted }}>Within</span>
        {EXP_MI_RUNGS.map((m) => (
          <button key={m} onClick={() => setMi(m)} style={{ padding: "4px 10px", borderRadius: 999, cursor: "pointer", fontSize: 11.5, fontWeight: 700, border: `1px solid ${mi === m ? C.accent : C.border}`, background: mi === m ? C.adim : "transparent", color: mi === m ? C.accent : C.muted }}>{m} mi</button>
        ))}
      </div>
      {busy && !st.items.length ? (
        <div aria-busy="true" style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain" }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="wf-sk" style={{ flex: "0 0 200px", height: 150, borderRadius: 12 }} aria-hidden="true" />
          ))}
        </div>
      ) : st.items.length === 0 ? (
        <div style={{ fontSize: 12.5, color: C.muted, padding: "8px 2px" }}>Nothing bookable in this one yet — we&apos;d rather show none than pad it with another category&apos;s tours.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 10 }}>
          {st.items.map((t) => {
            // 2026-09-10 (affiliate deep-link audit, owner P0): was
            // Aff.viatorDirectUrl(t.url) — a raw monetized partner href in the
            // DOM. Routed through our own redirect for the same reasons as the
            // culture rail above. Null still means UNATTRIBUTABLE, so the row
            // suppression immediately below is unchanged.
            const href = Aff.viatorProductGoUrl(t.url, t.city, cat, "exp_rail");
            // v6.79 (AGENTS.md §6b): null means UNATTRIBUTABLE, so suppress the row entirely. Rendering <a> with href={null} would be a dead link that looks clickable — worse than the untracked one it replaced.
            if (!href) return null;
            return (
              <a key={t.code} href={href} target="_blank" rel="noreferrer" onClick={(e) => { e.preventDefault(); const _live = (e.currentTarget && e.currentTarget.href) || href; log("tickets_out", { kind: "exp_rail", cat, code: t.code }); openExternal(_live); }} style={{ position: "relative", background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", textDecoration: "none" }}>
                {t.sellingOut ? <span style={{ position: "absolute", top: 7, left: 7, zIndex: 2, fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 999, background: "rgba(13,17,23,.82)", color: "#FF8A3D", backdropFilter: "blur(4px)" }}>🔥 Selling out</span> : null}
                {t.image ? <img src={t.image} alt="" loading="lazy" style={{ width: "100%", height: 96, objectFit: "cover", display: "block" }} /> : <div style={{ width: "100%", height: 96, background: C.adim }} />}
                <div style={{ padding: "8px 10px" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 750, color: C.text, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{t.title}</div>
                  {t.city ? <div style={{ fontSize: 10.5, fontWeight: 700, color: C.light, marginTop: 4 }}>{t.city}</div> : null}
                  {/* THE ONE SCORE (owner): Viator cards wear the Wayfind Score
                      exactly like place cards — green /10, then the honest meta. */}
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 3, flexWrap: "wrap" }}>
                    {t.rating > 0 && t.reviews > 0 ? <PlaceScoreChip p={{ rating: t.rating, reviews: t.reviews }} size={12} /> : <span style={{ fontSize: 10.5, fontWeight: 700, color: C.muted }}>New</span>}
                    <span style={{ fontSize: 11, color: C.muted }}>{t.fromPrice ? `from $${t.fromPrice}` : ""}{t.duration ? ` · ${t.duration}` : ""}</span>
                  </div>
                </div>
            </a>
          );
          })}
        </div>
      )}
      {st.hasMore ? (
        <button onClick={loadMore} disabled={more} style={{ width: "100%", marginTop: 10, padding: "11px 0", borderRadius: 12, border: `1px solid ${C.accent}`, background: C.adim, color: C.accent, fontSize: 13.5, fontWeight: 800, cursor: more ? "default" : "pointer", opacity: more ? 0.6 : 1 }}>{more ? "Loading…" : "Show more experiences"}</button>
      ) : null}
    </div>
  );
}


// v6.56 (owner): the PERMANENT bookable-experiences rail on Things to do —
// "All" shows top trending; each sub-menu shows experiences themed to it
// (lib/experiencesData catalog keys). Every href is affiliate-wrapped via
// viatorProductGoUrl — our own /api/viator/go, which re-applies the ONE
// tracking builder server-side. Fails soft to no rail.
// 2026-08-02 — the chip -> inventory decision moved OUT of this file into
// lib/browseCommerceMap.js, so a guard can import and CALL it instead of
// regexing a literal out of a 9,500-line client component. See that file for
// why one catalogue key per chip was never enough. The three behaviours that
// matter here:
//   - a chip with no table inventory (spa) returns catalogParam === null and we
//     skip the table read entirely rather than sending an empty cat= that the
//     route's `|| "all"` default would silently widen back to everything;
//   - a chip may name SEVERAL catalogues ("Outdoors" = nature+adventure+kayaking);
//   - the live-search fallback uses the chip's own human query text, never a
//     catalogue key, so an empty market searches "Sarasota family attractions
//     and theme parks" instead of the literal "Sarasota theme".

// One commerce rail per browse surface. It combines verified Viator inventory
// and network deals before rendering, so provider boundaries never become
// separate visual sections. Cards without real artwork fail closed.



// Undercover Tourist discount-ticket / theme-park-hotel deal rail (CJ, PID
// 101643573 — see lib/deals.js). Shipped v6.66, geo-gated v6.76, then silently
// dropped from the homepage during the design-release-01 rewrite (merge
// 46be253, 2026-07-24) — the backend (lib/dealsData.js, /api/deals) was never
// touched and is still live; only this component + its two render call sites
// were lost. Restored 2026-07-25, card chrome matched 1:1 to what is now
// UnifiedBrowseCommerceRail (BookableExpRail, the sibling Viator rail this
// originally matched, was deleted 2026-08-02 — it had zero mount sites and
// check-unified-commerce-rail already forbade mounting it) — same 200px card, same
// <img> height 86 object-fit cover, same title clamp, same disclosure footer —
// the two rails should read as one visual system, not two different eras of UI.
function UTDealsRail({ category, onSave, lat, lng, onLog = NOLOG }) {
  const [rails, setRails] = useState(null);
  useEffect(() => {
    let dead = false;
    setRails(null);
    // Pass the user's location so /api/deals geo-gates — a far-away region's deals
    // (Orlando hotels in South Carolina) are filtered out and the rail hides.
    const geo = (Number.isFinite(lat) && Number.isFinite(lng)) ? "&lat=" + lat.toFixed(3) + "&lng=" + lng.toFixed(3) : "";
    fetch("/api/deals?category=" + encodeURIComponent(category) + geo).then((r) => (r.ok ? r.json() : null), () => null).then((res) => {
      if (dead) return;
      setRails(res && !res.dark && Array.isArray(res.rails) ? res.rails : []);
    });
    return () => { dead = true; };
  }, [category, lat, lng]);
  if (rails === null || !rails.length) return null; // no skeleton flash
  const cta = category === "stays" ? "View hotels ↗" : "Get tickets ↗";
  return (
    <>
      {rails.map((rail) => (
        <div key={rail.subcategory} style={{ margin: "2px 0 14px" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: ".4px" }}>{rail.label}</span>
            <span style={{ fontSize: 9.5, color: C.muted }}>Wayfind pick · Undercover Tourist</span>
          </div>
          <div style={{ display: "flex", gap: 10, overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 4 }}>
            {rail.items.map((d) => (
              <a key={d.id} href={d.href} target="_blank" rel="sponsored nofollow noopener" onClick={(e) => { e.preventDefault(); const _live = (e.currentTarget && e.currentTarget.href) || d.href; try { onLog("tickets_out", null, { kind: "ut_deal_rail", category, provider: d.provider, id: d.id }); } catch (er) {} openExternal(_live); }} style={{ flex: "0 0 210px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", textDecoration: "none", position: "relative" }}>
                <div style={{ position: "relative", overflow: "hidden", width: "100%", height: 96, background: d.image ? `center/cover no-repeat url(${d.image})` : (d.gradient || "linear-gradient(135deg,#1b2735,#2c3e50)"), display: "flex", alignItems: "flex-start", justifyContent: "flex-end", padding: 7 }}>
                  {/* A Google venue photo is a credited <img> (CardPhoto -> credited lane), never a CSS background-image of /api/photo. */}
                  {!d.image && d.photoRef ? <CardPhoto inLink src={`/api/photo?ref=${encodeURIComponent(d.photoRef)}&g=2&w=600`} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                  {d.badge ? <span style={{ position: "relative", zIndex: 9, fontSize: 9.5, fontWeight: 800, color: "#0D1117", background: "rgba(255,255,255,.92)", borderRadius: 999, padding: "2px 8px" }}>{d.badge}</span> : null}
                </div>
                <div style={{ padding: "8px 10px" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 750, color: C.text, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{d.title}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
                    {/* v8.22 — same rule as the browse rail: a place-matched
                        deal shows the Wayfind score its rank already uses. */}
                    {d.quality10 != null && Number(d.quality10) > 0 ? <PlaceScoreChip p={{ governed_score: Math.round(Number(d.quality10) * 10) }} size={11} /> : null}
                    {d.discount ? <span style={{ fontSize: 11, fontWeight: 800, color: "#7DD3A8" }}>{d.discount}</span> : null}
                    <span style={{ display: "inline-flex", alignItems: "center", background: C.accent, color: "#0D1117", borderRadius: 999, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>{cta}</span>
                  </div>
                  <div style={{ marginTop: 6, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <AffiliateChip provider={d.provider} label={d.providerLabel} />
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button aria-label={"Save " + d.title} onClick={(e) => { e.preventDefault(); e.stopPropagation(); try { onSave && onSave({ item_type: "deal", item_id: d.id, item_title: d.title, item_image: d.image || (d.photoRef ? "/api/photo?ref=" + encodeURIComponent(d.photoRef) + "&g=2&w=240" : null), item_url: d.href, provider: d.provider }); } catch (er) {} }} style={{ display: "inline-flex", alignItems: "center", border: `1px solid ${C.border}`, background: "transparent", borderRadius: 999, color: C.light, fontSize: 12, fontWeight: 700, padding: "3px 9px", cursor: "pointer" }}>♡</button>
                      <button aria-label={"Share " + d.title} onClick={(e) => { e.preventDefault(); e.stopPropagation(); try { shareLink(d.title, d.href, null, "Discount tickets on Wayfind"); } catch (er) {} }} style={{ display: "inline-flex", alignItems: "center", border: `1px solid ${C.border}`, background: "transparent", borderRadius: 999, color: C.light, fontSize: 12, fontWeight: 700, padding: "3px 9px", cursor: "pointer" }}>↗</button>
                    </div>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

// v6.42 (owner): bookable Activities cards carry the PAID booking link at card
// level — the same verified /api/viator/go gate the Detail sheet uses (exact
// product with attribution, or the tracked pid search; every click attributed).
// Kinds MUST stay identical to the Detail sheet's tour gate; scripts/
// test-card-booking.mjs enforces the match so the surfaces never drift.
// The place card can't confirm a VERIFIED Viator product at build time (no per-card
// precompute), so it must NOT show a verified-sounding "Tickets & tours" — that's the
// booking-integrity over-promise. It renders a button only for a verified product.
// (gated on Aff.isTicketyPlace so it only appears on ticketed venues, never free
// parks/beaches). The /go route still upgrades to the exact product at click time when
// one clears the geo-gated resolver; otherwise it's an honest Viator search.
function PlaceCard({ p, rank, saved, liked, disliked, onDetail, onSave, onLike, onDislike, onShareCard, line, onBadge, selectedBadge, onCuisineTap, beachSignal, city, onPlaceEnriched, savedStopDetails, savedStopNote }) {
  const savedCopy = useSavedPlaceCopy(p);
  const siteDay = useSiteToday(); // re-renders at midnight Eastern so the season skin flips without a reload
  // v6.86: vision-scored, people-free card photo — must run BEFORE the
  // cardComplete early return below (rules of hooks: this hook must run on
  // every render, even for a card that ultimately renders nothing).
  const cardPhoto = useBestPhoto(p && p.photo, p && p.photos);
  // 2026-09-28 (owner: "a lot of the places don't have pictures"): a Google-id
  // row with no photo ref — or whose ref dies — gets the SAME place-scoped
  // ladder landing cards already use (lib/placePhoto.cardImageSrc):
  // /api/photo?place=<id> tries the permanent vault / Commons lane and the
  // same-place cache before any metered spend, and 404s to the monogram when
  // nothing exists. Never another place's photo. Locked by
  // scripts/test-card-photo-fallback.mjs.
  const cardPlaceSrc = ownedPlacePhotoSrc(p && p.id);
  const cardPrimarySrc = cardPhoto || (p && p.photo) || cardPlaceSrc;
  // v8.49.1 (owner, 2026-08-25, Family → Kids at Parrish): Kids Empire and
  // Intense Escape both painted the same beach-sunset stock scene. That was
  // rung 3 of the photo ladder — /api/market-photo keyed on category+city —
  // so every photoless Activities card in one town reused one Pexels image.
  // House cards now use the venue's own photo or the branded monogram.
  // Never another place's photo. The Coupons market-level cards still use
  // the stock rung; they are not a venue card.
  // v4.89 — photo fix. Non-Google (Foursquare) entries often arrive without a
  // photo reference, so cards fell back to the logo. When a card renders
  // photoless, resolve its Google twin once (findPlace is cached ~8 days) and
  // attach the real photo. The logo is now the last resort, not the norm.
  const [, _photoBump] = useState(0);
  useEffect(() => {
    if (!p || p.photo || !/^(fsq|osm|ridb|nps):/.test(String(p.id || "")) || p._noPhoto) return;
    let c = false;
    const source = { ...p };
    findPlace(p.name, { lat: p.lat, lng: p.lng }).then((g) => {
      const ok = g && g.photo && (_wfNorm(g.name).includes(_wfNorm(p.name)) || _wfNorm(p.name).includes(_wfNorm(g.name)));
      if (c) return;
      if (ok) {
        const patch = { photo: g.photo, photos: g.photos || [], photoAttr: g.photoAttr || "" };
        // Photos do not affect ranking and keep their existing local update.
        if (!p.photo || p.photo === source.photo) Object.assign(p, patch);
        if (g.oh) {
          const hours = { oh: g.oh, openNow: g.openNow, utcOffset: g.utcOffset,
            hoursAsOf: g.hoursAsOf != null ? g.hoursAsOf : source.hoursAsOf };
          if (onPlaceEnriched) {
            if (!sameHealedHours(source, hours)) onPlaceEnriched(source, { ...patch, ...hours });
          } else Object.assign(p, hours); // Other card surfaces retain their own update path.
        }
        _photoBump((x) => x + 1);
      }
      else p._noPhoto = true; // remember the miss so we never refetch
    }).catch(() => {});
    return () => { c = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p && p.id, p && p.lat, p && p.lng]);
  const cardProduct = usePlaceProduct(p && p.id);
  // Reservation entry (lib/reserveCapability.js): restaurants and bars only; a verified Viator product keeps the card's one money action.
  const reserveEntry = useReserveEntry(p);
  const hotelAction = Aff.hotelGoUrl(p, city);
  const verifiedProductCode = bookablePlaceProductCode(p, cardProduct);
  const ReserveSlot = reserveEntry && !isTrueLodging(p) && !verifiedProductCode ? reserveEntry.Slot : null;
  const tapIntent = useCardTapIntent();
  // THE GATE COMES LAST. Every hook above runs on every render; `cardComplete`
  // reads p.photo, which the heal effect above writes, so this gate genuinely
  // flips mid-life. A hook below it would change React's hook count on that
  // render and unmount the feed (2026-08-21; scripts/check-hook-order.mjs).
  if (!cardComplete(p) && !searchEditorialCard(p)) return null; // v6.39 GLOBAL guardrail: an incomplete place renders NOTHING. A guide or event page may render with the score hidden (scripts/test-card-gate.mjs)
  // v5.99 / v6.96: the "Creator video" badge is shown whenever a place HAS a
  // renderable creator video. Until v6.96 that was the same set as "got the
  // boost"; a quality floor now makes the boosted set a subset. The invariant
  // this line exists to protect is one-directional and still holds: a boosted
  // place is always labeled, so the ranking thumb is never silent.
  // v7.15 (owner, 2026-08-11: "i told you i don't like the bubbles either"):
  // the decorative experience-tag bubbles are GONE from every place card.
  // experienceBadges stays the engine behind ?exp= collections, "known for"
  // lines, similarity and telemetry — it just never renders as chip pills
  // anymore. The two chips that remain are RANKING DISCLOSURES (creator
  // video +0.2, featured), which the score law requires to stay visible.
  // v8.17 (owner, 2026-08-19: "the experience pills have also been removed …
  // i want the iconic place card everywhere the way we had it"). This
  // completes the v8.5 reversal ("bring that everywhere"): the restore only
  // reached IconicPlaceCard — the BROWSE feed's canonical card (this one)
  // stayed on the v7.15 no-bubbles state, so the two cards drifted apart and
  // the owner saw pill-less cards under Breakfast/Cafés. Same engine, same
  // evidence discipline, capped at 3; the two ranking DISCLOSURES stay first.
  // check-collection-look §8 now asserts this render too.
  // 2026-10-06 (richer cards): cap 4, deterministic, highest value first (lib/cardChips.js):
  // disclosures, cuisine, meal, other earned tags, value, reputation. Price is in the meta row.
  const _engine = experienceBadges(p, selectedBadge, 99);
  const _pcatEarly = primaryCategory(p);
  const _chipCuisine = (_pcatEarly === "Food" || _pcatEarly === "Nightlife") ? Dining.cuisineOf(p) : null;
  const _chipKeys = _engine.map((b) => b.key);
  const chipNear = p._experienceMarket || experienceDiscoveryNear(p) || city;
  const badges = arrangeChips({
    disclosures: [...(hasCreatorVideo(p) ? ["creatorvideo"] : []), ...(featuredBoost(p) > 0 ? ["featured"] : [])],
    cuisine: _chipCuisine,
    meal: mealKeyFromTags(p.tags, (k) => Tags.filterAllowed(Tags.resolveIdentity(p.types || [], !!p._event), [k]).shown.length > 0),
    engineKeys: _chipKeys,
    selectedKey: selectedBadge,
  }).map((c) => c.kind === "cuisine" ? { key: "cuisine", icon: "🍴", label: _chipCuisine }
    // Owner, 2026-10-29: a cindy.selects video carries its own score term, so
    // the disclosure names it (she is Wayfind's own creator series).
    : c.key === "creatorvideo" ? { key: "creatorvideo", icon: "👤", label: hasFeaturedCreatorVideoAt(p) ? "Cindy Selects pick" : "Creator pick" }
    : c.key === "featured" ? { key: "featured", icon: "🏅", label: "Featured" }
    : { key: c.key, icon: EXPERIENCES[c.key].icon, label: EXPERIENCES[c.key].label });
  // The chip discloses the ranking signal. CreatorCardMark uses the same
  // curated credit, adding a play cue only for an eligible in-app video.
  let cardCreatorVideos = [];
  try { cardCreatorVideos = creatorVideosFor(p) || []; } catch (e) { cardCreatorVideos = []; }
  const pcat = primaryCategory(p);
  // v6.87 (owner): the rank-summary sentence ("Our #1 pick — 4.8★ · 1.4k
  // reviews, and it holds up.") is GONE — rating, reviews, rank, price,
  // status and distance already render elsewhere on this card, and
  // restating them here was the generic filler this rule exists to kill.
  // Priority is now: a hand-written Wayfind hook (lib/curated.js, ~75
  // places, real and substantive) beats a validated Anthropic CARD_SUMMARY
  // (lib/editorialValidator.js already rejected anything generic, a
  // fragment, or card-data-repeating before this ever reached the client).
  // If NEITHER exists, this slot renders NOTHING — no rankReason, no
  // templateBlurb. Good evidence shows sharp copy; weak evidence shows
  // nothing, rather than another line every place of this type could wear.
  const curatedHook = ((curatedFor(p) || {}).hook) || "";
  // v7.06 — THE DEFECT THIS FIXES. /api/known-for returns a plain STRING per
  // place (lib/knownFor.knownForMap). loadBlurbs merges those strings into
  // `blurbs`, and every PlaceCard call site passes `line={blurbs[p.id]}`. But
  // the ONLY branch that read `line` required `typeof line === "object"`, so
  // every researched wf_editorial hook — 668 rows, the same table the Top 40
  // rail has rendered from since #687 — was fetched, cached, and then silently
  // dropped at render. Only curatedHook (~75 hand-written places in
  // lib/curated.js) ever reached the slot. PlaceCard is also the map place card
  // and the share card (both receive it through ctx), so one dropped branch
  // cost the editorial line on three surfaces at once.
  //
  // Scoped to the STRING shape on purpose: an OBJECT `line` is a validated
  // two-line CARD_SUMMARY and keeps its existing two-line render below.
  // Compressing it to one line here would be a regression, not a fix.
  //
  // Precedence: hand-written Wayfind hook > researched wf_editorial hook >
  // validated CARD_SUMMARY. Same order the ranked rows use — researched copy
  // beats generated copy, and both lose to a human. When none exists the slot
  // renders NOTHING, which is the law.
  const suppliedHook = typeof line === "string" && !matchesSavedSummaryLead(line, p.name, savedCopy?.summary) ? editorialLine(line, p.name) : "";
  const knownForHook = !curatedHook && (savedCopy?.line || suppliedHook);
  const summary = line?.card_line_1 && line.card_line_2 ? line : savedCopy?.summary;
  const aiSummary = !curatedHook && !knownForHook ? summary : null;
  const offer = OFFERS[p.id];
  // v6.27 GLOBAL RULE: the Wayfind Score (Bayesian, 0–10) is THE headline number
  // on every card. Invalid/missing wfScore -> null -> no badge (never a fake 0);
  // killswitch restores the old layout.
  // v6.40: a rated card ALWAYS carries the Wayfind Score badge. Rows that
  // arrived from ANY source (inventory serve, skeleton index, imports) without
  // a precomputed wfScore get it here from the same formula the ranking uses.
  // A place with no rating never reaches this line. A guide or event page
  // may: it has no rating, so this stays null and the badge stays hidden.
  if (p.wfScore == null && Number(p.rating) > 0) p.wfScore = wayfindScore(Number(p.rating), Number(p.reviews != null ? p.reviews : p.userRatingCount) || 0);
  // v7.00 — creator evidence is now VISIBLE on the card, not just in the sort.
  // displayedWfScore() inherits the 4.2*/30-review floor and the 15% cap and
  // clamps at 100; see the comment at its declaration for why the clamp is the
  // whole fix rather than a nicety.
  const dispScore = SCORE_BADGE_OFF ? null : toDisplayScore(displayedWfScore(p));
  const cardCuisine = Dining.cuisineOf(p);
  const cardShowsCuisine = (pcat === "Food" || pcat === "Nightlife") && cardCuisine;
  const cardPrimaryLabel = cardShowsCuisine ? cardCuisine : pcat;
  const cardCuisineCanTap = !!(cardShowsCuisine && onCuisineTap);
  const cardRank = Number(rank);
  const isCuratorPick = !!(p._members && p._members.ownerPick);
  // v6.48: hoisted out of the meta row so the medallion on the thumbnail and any
  // future consumer read ONE predicate. The gate is unchanged from the pill it
  // replaces — editorially curated AND either unscored or scoring high enough to
  // deserve the seal, so a curated-but-weak place never wears it.
  // The `!isCuratorPick` term is load-bearing and predates the medallion. It
  // used to live on the meta-row chip this medallion replaced (v6.48), and it
  // enforces one rule: an OWNER pick suppresses the generic editorial pick, so
  // a card that is both never wears two "this is a pick" badges. Dropping it
  // when the chip moved would have shipped the owl seal (bottom-left) and the
  // medallion (top-left) on the same card — different corners, so it would not
  // have looked broken, just duplicated. test-curator-boost asserts this.
  const isWayfindPick = !!(!isCuratorPick && curatedFor(p) && (dispScore == null || pickEligibleByScore(dispScore)));
  // One credential slot, never a second curator badge. An owner like promotes
  // this existing award to the quieter curator treatment; the rank number and
  // Wayfind Score already communicate placement elsewhere on the card.
  // Owner 2026-08-25: TOP {CATEGORY} PICK + rank, never BEST … PICK, never
  // a gold trophy. Category is the section (Food / Activities), not cuisine
  // — cuisine stays a chip. lib/topPickAward.js is the only composer.
  // An EARNED, dated Wayfind award (lib/wayfindAwards.js) takes the one
  // credential slot first; the live rank chip only fills it otherwise.
  const cardAward = wayfindAwardFor(p) || (isCuratorPick
    ? { rank: cardRank, label: "Wayfind curator's pick", curator: true }
    : topPickAward({ category: pcat, rank: cardRank }));
  return (
    <>
    <div data-wf-position-key={"place-" + p.id} className={`wf-place-card${fallCardClass(p && p.id, siteDay)}${spookyOverFall(p, siteDay)}${awardWinnerClass(cardAward)}${liked ? " is-liked" : ""}${disliked ? " is-disliked" : ""}${isCuratorPick ? " is-curator-pick" : ""}${!(curatedHook || knownForHook || aiSummary || savedCopy?.fact) ? " is-no-take" : ""}${ReserveSlot || verifiedProductCode || hotelAction ? " has-cta" : ""}`} style={{ position: "relative" }}>
      <button type="button" className="wf-place-card-open" onPointerDown={tapIntent.onPointerDown} onPointerMove={tapIntent.onPointerMove} onPointerUp={tapIntent.onPointerUp} onPointerCancel={tapIntent.onPointerCancel} onClick={(event) => { if (tapIntent.shouldOpen()) onDetail?.(event); }} aria-label={`Open ${p.name}`} style={{ position: "absolute", inset: 0, zIndex: 0, width: "100%", height: "100%", opacity: 0, border: 0, padding: 0, cursor: "pointer", background: "transparent" }} />
      {/* v8.62 (owner, 2026-08-26, live): "top right hand corner of the card,
          not in front of the image." The score badge is a direct child of the
          CARD, anchored to its top-right corner by the shared
          .wf-place-card-score rule in css.js — it never rides the photo
          (#965/#958 superseded) and never crowds the title row (v6.34
          superseded). Rank stays on the photo. The ✦ PICK seal (v8.17)
          stays gone; check-pick-medallion.mjs still bans it. */}
      {dispScore != null && <div className="wf-place-card-score"><WayfindScoreBadge score={dispScore} /></div>}
      <div className="wf-place-card-layout" style={{ position: "relative", zIndex: 1, pointerEvents: "none" }}>
        <div className="wf-place-card-media">
          <FallbackImg src={cardPrimarySrc} fallbackSrc={cardPlaceSrc && cardPlaceSrc !== cardPrimarySrc ? cardPlaceSrc : undefined}
            photoCredit={p.kind === "guide" && p.photoAttr && cardPrimarySrc === p.photo ? { name: p.photoAttr, uri: p.photoAttrHref } : undefined}
            placeFallback={<PlaceCardPhotoFallback name={p.name} />} />
          {rank ? <span className="wf-place-card-rank" aria-label={"Rank " + rank}>{rank}</span> : null}
          <AwardSticker award={cardAward} />
        </div>
        <div className="wf-place-card-content" style={{ position: "relative" }}>
          <div className="wf-place-card-title-row">
            <div className="wf-place-card-heading">
              {pcat && (cardCuisineCanTap
                ? <button type="button" className="wf-place-card-category is-tappable" style={{ pointerEvents: "auto" }} onClick={(e) => { e.stopPropagation(); onCuisineTap(cardCuisine, p); }}>{pcat} ›</button>
                : <span className="wf-place-card-category">{pcat || cardPrimaryLabel}</span>
              )}
              <AwardListRank award={cardAward} rank={rank} />
              <div className="wf-place-card-name">{p.name}</div>
              {(() => { const where = storedPlaceHeader(p); return where ? <div className="wf-place-card-where">{where}</div> : null; })()}
            </div>
          </div>
          <div className="wf-place-card-meta">
            {offer && <span style={{ fontSize: 11, fontWeight: 800, color: "#0D1117", background: C.accent, borderRadius: 999, padding: "2px 8px" }}>{offerLabel(offer)}</span>}
            {!offer && (() => { const cpn = couponForPlace(p); /* Identity-first, location-safe deal lookup shared with every other place-card renderer. */ return cpn ? <span className="wf-place-card-deal" title={cpn.title}>🏷️ Deal</span> : null; })()}
            {/* v6.48: the "★ Wayfind Pick" chip that used to sit HERE is now the
                34px champagne medallion over the thumbnail (see the
                isWayfindPick block at the top of this card). v6.56 had already
                restyled it from an orange rectangle to a champagne pill, but the
                real defect was positional, not cosmetic: sharing this flex-wrap
                row with reviews, price, open/closed and distance meant it
                wrapped to its own line on any narrow card. Off the row, it
                cannot wrap. */}
            {/* v6.30 GLOBAL RULE: the Wayfind Score badge (top-right) is the ONE
                score on the card. The raw Google star is removed — it competed
                with the Bayesian score and confused the ranking. The review
                COUNT stays as trust context (it's what the score is built on),
                and shows the star only when we have no Wayfind Score to show. */}
            {dispScore == null && p.rating && <span style={{ display: "inline-flex", alignItems: "center", gap: 3, background: p.rating >= 4.5 ? C.green : p.rating >= 4.0 ? "#3F8F4E" : C.card, color: p.rating >= 4.0 ? "#0D1117" : C.light, fontWeight: 800, fontSize: 14, padding: "2px 8px", borderRadius: 8 }}>★ {p.rating}</span>}
            {p.reviews > 0 && (() => { const cf = confidenceOf(p.reviews); return (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: C.muted }}>
                {cf && <span style={{ width: 7, height: 7, borderRadius: "50%", background: cf.color, flexShrink: 0 }} />}
                {p.reviews.toLocaleString()} reviews
              </span>
            ); })()}
            {p.priceNum != null ? <PriceMeter level={p.priceNum} word /> : (p.price && <span style={{ fontSize: 13, color: C.green, fontWeight: 700 }}>{p.price}</span>)}
            {(() => { const lo = liveOpen(p); /* v4.67: hours-computed, never stale cache */ return lo != null ? <span style={{ fontSize: 11, fontWeight: 600, color: lo ? C.green : C.red }}>{lo ? "Open" : "Closed"}</span> : null; })()}
            <PlaceDistance place={p} prefix="· " style={{ fontSize: 12, color: C.muted }} />
          </div>
          {/* v6.57: beach signals — a "Trending" flame from the popularity cron
              (wf_place_popularity_scored) and a water-quality read
              (wf_beach_water), both batched once per screen (see the
              `beachSignals` effect near `restView`) rather than per card. */}
          {((p.trending && p.trend_reason) || (isBeach(p) && beachSignal && beachSignal.water)) && (
            <div className="wf-place-card-signals">
              {/* 2026-08-08: the 🔥 is the UNIFIED trend signal (lib/trendSignal.js)
                  and the mandatory disclosure for the +0.6 trending component the
                  chip's displayedWfScore now carries. All categories, one meaning
                  (the old beach-only popularity flame folded into it). */}
              {p.trending && p.trend_reason && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 800, color: "#FB923C", background: "rgba(251,146,60,.12)", border: "1px solid rgba(251,146,60,.4)", borderRadius: 999, padding: "3px 9px" }} title={"Trending — " + p.trend_reason}>🔥 {p.trend_reason}</span>
              )}
              {isBeach(p) && beachSignal && beachSignal.water && (() => {
                // v8.19 — plain language + the sample date (owner: "I need
                // the water quality to be accurate … tell the first-time
                // user what it means"). One vocabulary, lib/beachChip.js
                // WATER_PLAIN, everywhere water renders.
                const w = beachSignal.water;
                const key = waterQualityKey(w);
                if (!key) return null;
                const when = sampledShort(w.sampled_at);
                return <span style={{ fontSize: 11, fontWeight: 700, color: WATER_TONE[key] }} title={when ? `FL Healthy Beaches sample, ${when}` : undefined}>🌊 {WATER_PLAIN[key]}{when ? ` · ${when}` : ""}</span>;
              })()}
            </div>
          )}
          {cardAward && cardAward.wayfindAward && <AwardBand award={cardAward} />}
          {cardAward && !cardAward.wayfindAward && (
            <div className={`wf-place-card-award${cardAward.wayfindAward ? " is-wayfind-award" : cardAward.curator ? " is-curator" : ` is-rank-${cardAward.rank}`}`} aria-label={cardAward.wayfindAward ? cardAward.ariaLabel : cardAward.curator ? "Personally selected by Wayfind's curator" : `Wayfind ranked this the number ${cardAward.rank} ${pcat || "local"} option`}>
              <span className="wf-place-card-award-icon" aria-hidden="true">{cardAward.curator ? "✦" : cardAward.icon}</span>
              <span>{cardAward.label}</span>
            </div>
          )}
          {/* 2026-10-08 (owner: "the cut off food card chip"). This lane wears up to
              4 chips (lib/cardChips.js), ordered highest value first. On a narrow
              card the 4th landed half off the edge of the swipe strip. wf-chip-fit
              (css.js) wraps the lane and crops it to ONE row, so a chip that does
              not fit drops out WHOLE and the lowest value chip is the one that
              goes. Scoped to this card only: IconicPlaceCard keeps its swipe lane
              because its LAST pill is the partner ticket link. */}
          <div className="wf-place-card-highlights wf-chip-fit">
            {badges.map((b) => {
              const facet = cardExperienceFacet(b.key, b.label);
              const href = facet && experienceDiscoveryHref({ facet, near: chipNear });
              if (href) {
                return <a key={b.key} href={href} data-experience-chip style={{ pointerEvents: "auto" }} aria-label={`Find more ${b.label} experiences`}>{b.icon} {cityFixM(b.label)} ›</a>;
              }
              return <button key={b.key} type="button" onClick={(e) => {
                e.stopPropagation();
                // v8.17 (owner: "i clicked on the creator video and nothing
                // happened"). ROOT CAUSE: openExperience() no-ops on any key
                // absent from EXPERIENCES, and "creatorvideo" is a score
                // DISCLOSURE, not an experience — so the tap died silently.
                // The chip opens place details, including any available posts.
                if (b.key === "creatorvideo") { if (onDetail) onDetail(); return; }
                if (b.key === "cuisine") { if (onCuisineTap) onCuisineTap(b.label, p); return; }
                if (onBadge) onBadge(b.key);
              }} style={{ pointerEvents: "auto", cursor: "pointer" }}>{b.icon} {cityFixM(b.label)} ›</button>;
            })}
            {Array.isArray(p._children) && p._children.length ? <span>+{p._children.length} inside</span> : null}
            {(() => { const _prov = cardAffiliateProvider(p); return (_prov || AFFILIATE_AUDIT) ? <AffiliateChip provider={_prov} /> : null; })()}
          </div>
          {(curatedHook || knownForHook) ? (
            <div className="wf-place-card-take">{curatedHook || knownForHook}</div>
          ) : aiSummary ? (
            <div className="wf-place-card-take">
              <div>{aiSummary.card_line_1}</div>
              <div style={{ marginTop: 2 }}>{aiSummary.card_line_2}</div>
            </div>
          ) : savedCopy?.fact ? <div className="wf-place-card-take is-known-for" data-place-fact>{savedCopy.fact}</div> : null}
          {/* v6.90 — owner: "the button on the main menu look off, the share
              button is way off to the side... can we make sure these cards
              are the same everywhere, I like image 1 [the sheet cards]."
              Root cause: css.js's .wf-place-card-share{margin-left:auto}
              right-aligns Share in a plain flex row, but IconicPlaceCard.js's
              sheet cards already cancel that via a second class,
              wf-sheet-card-actions (a 4-column grid — see css.js), which is
              exactly the tight layout the owner is pointing at. Adding the
              same class here makes every PlaceCard use that one layout
              instead of two different ones. This row can render a 5th item
              (Book on Viator) that the sheet cards never do; css.js adds a
              :has(.wf-place-card-book) 5-column variant so that case stays
              consistent too, rather than breaking under the 4-column grid. */}
          {/* v8.34 — the creator credit sits directly above the bottom
              interactive band (CTA + actions), matching IconicPlaceCard and
              RailCard so all three renderers share one locked slot order. */}
          <CreatorCardMark videos={cardCreatorVideos} />
          {/* v8.57 (owner, 2026-09-22: "make sure our hotel place card are wire
              to the affiliate so we can generate revenue"). Rendered inside the
              shared .wf-place-card-cta slot ABOVE .wf-place-card-actions (same
              position as EventStayCards and ReserveSlot) so it never gets
              clipped below the fixed 268px card edge. */}
          {savedStopDetails?.length > 0 && <div className="wf-saved-stop-details">{savedStopDetails.join(" · ")}</div>}
          {savedStopNote}
          {isTrueLodging(p) ? (
            <div className="wf-place-card-cta" style={{ pointerEvents: "auto" }} onClick={(e) => e.stopPropagation()}>
              {hotelAction ? <BookingCTA variant="primary" detail={p} kind="hotels" label="Check rates" city={city} locName={city} /> : null}
            </div>
          ) : null}
          {!isTrueLodging(p) && ReserveSlot ? <ReserveSlot place={p} surface="browse_card" lane={reserveEntry.lane} /> : null}
          {!hotelAction && !ReserveSlot && !verifiedProductCode ? (
            <PlaceCardDetailAction place={p} onOpen={onDetail} />
          ) : null}
          <div className="wf-place-card-actions wf-sheet-card-actions" style={{ pointerEvents: "auto" }}>
            {cardProduct && cardProduct.url && placeProductCode(cardProduct.url) && (
              !hotelAction && verifiedProductCode &&
              <ViatorCommerceLink
                className="wf-place-card-book"
                // Partner deep-link audit (2026-11-25): t={p} carried no product
                // code, so this verified "Book" fell to ViatorCommerceLink's
                // search mode (intent=search on the place name). The verified
                // product URL + its own code now take the exact ?product= path.
                t={{ ...p, code: placeProductCode(cardProduct.url) }}
                exactProductUrl={cardProduct.url}
                city={city}
                surface="place_card"
                contentId={p.id}
                rank={rank}
                onClick={(e) => { e.stopPropagation(); try { logEventAnon("tickets_out", p, { src: "place_card" }); } catch (er) {} }}
              >{/* v8.23 (owner, on Robinson Preserve: "not sure why robinson
                  preserve has a book it with viator link"). The product behind
                  this button IS verified (wf_place_products rn=1) — but on a
                  free-entry place, "Book on Viator" read like an admission
                  fee. The label now names WHAT the verified product books,
                  derived from the product's own title — never invented; falls
                  back to the generic label when the title names no activity. */}
              {spookyOverFall(p, siteDay) ? <span className="wf-spooky-ghost" aria-hidden="true">{"\u{1F47B}"}</span> : null}{(() => {
                // Spooky cards: the ghost REPLACES the leading activity emoji (never two icons).
                const spookyBook = !!spookyOverFall(p, siteDay);
                const lab = (l) => (spookyBook ? l.replace(/^\S+\s/, "") : l);
                const t = String((cardProduct && cardProduct.title) || "");
                if (/jet ?ski|waverunner/i.test(t)) return lab("🌊 Book a jet ski tour ↗");
                if (/kayak/i.test(t)) return lab("🛶 Book a kayak tour ↗");
                if (/paddle/i.test(t)) return lab("🏄 Book a paddle tour ↗");
                if (/cruise|boat/i.test(t)) return lab("🚤 Book a cruise ↗");
                if (/tour|safari|walk/i.test(t)) return lab("🎟️ Book a tour ↗");
                return "Book on Viator ↗";
              })()}</ViatorCommerceLink>
            )}
            {/* 2026-09-23 — the icon used to be a literal "♡"/"♥" character.
                That codepoint sits outside every common UI sans font, so the
                browser silently substituted a fallback font for just that
                glyph — a font-cache-race width flake against this row's
                fixed-width grid track (scripts/check-place-card-standard.mjs,
                see the HeartIcon comment in IconicPlaceCard.js for the full
                story). An <svg> has no glyph to substitute; same drawing as
                IconicPlaceCard's HeartIcon and RailCard's/ThingsToDoList's
                HeartGlyph, so it is one drawing across the app, not four
                that almost match. */}
            <button className={`wf-place-card-save${saved ? " is-active" : ""}`} onClick={(e) => { e.stopPropagation(); onSave(); }}><svg className="wf-save-heart" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M12 20.2c-.3 0-.6-.1-.8-.3-1.6-1.3-7.7-6.5-7.7-11 0-3 2.3-5.2 5.1-5.2 1.5 0 2.9.7 3.4 1.8.5-1.1 1.9-1.8 3.4-1.8 2.8 0 5.1 2.2 5.1 5.2 0 4.5-6.1 9.7-7.7 11-.2.2-.5.3-.8.3Z" /></svg>{saved ? "Saved" : "Save"}</button>
            {onLike && (
              <button className={`wf-place-card-like${liked ? " is-active" : ""}`} onClick={onLike} aria-label={liked ? "Remove like" : "Like this place"} aria-pressed={liked} title={liked ? "Remove like" : "Like this place"}><svg viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 10v10H4V10h4Z" /><path d="M8 18h8.5a2 2 0 0 0 1.9-1.4l1.3-4a2 2 0 0 0-1.9-2.6H14l.6-3.1A2.4 2.4 0 0 0 12.2 4L8 10v8Z" /></svg></button>
            )}
            {onDislike && (
              <button className={`wf-place-card-dislike${disliked ? " is-active" : ""}`} onClick={onDislike} aria-label={disliked ? "Remove dislike" : "Not for me"} aria-pressed={disliked} title={disliked ? "Remove dislike" : "Not for me"}><svg viewBox="0 0 24 24" fill={disliked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 4v10H4V4h4Z" /><path d="M8 6h8.5a2 2 0 0 1 1.9 1.4l1.3 4a2 2 0 0 1-1.9 2.6H14l.6 3.1a2.4 2.4 0 0 1-2.4 2.9L8 14V6Z" /></svg></button>
            )}
            <button className="wf-place-card-share" onClick={(e) => { e.stopPropagation(); logEventAnon("share", p, { kind: "place_card" }); try { onShareCard && onShareCard(p); } catch (er) {} askShareIntent({ name: p.name, city: "", id: p.id, kind: placeKinds(p), onInvite: (u, t) => shareLink("A question for you", u, null, t, () => { try { logEventAnon("share", p, { kind: "invite", from: "place_card" }); } catch (er) {} }), onPlain: () => shareLink(p.name, placeShareUrl(p, "", ""), () => { try { if (typeof window !== "undefined") { const _t = document.createElement("div"); _t.textContent = "Link copied"; _t.style.cssText = "position:fixed;left:50%;bottom:88px;transform:translateX(-50%);background:#161B22;color:#fff;padding:10px 18px;border-radius:999px;font-size:13px;font-weight:700;z-index:99999;border:1px solid #30363D;box-shadow:0 6px 24px rgba(0,0,0,.5)"; document.body.appendChild(_t); setTimeout(() => { try { document.body.removeChild(_t); } catch(e){} }, 1600); } } catch (e) {} }, fallShareLine("Check out " + p.name + " on Wayfind", p.id, siteTodayStr())) }); }}>↗ Share</button>
          </div>
        </div>
      </div>
    </div>
    <FeedbackSlot itemId={p.id} name={p.name} kind={p._event ? "event" : "place"} eventEnd={p._event && (p._event.end || p._event.eventEnd) || null} />
    </>
  );
}

const wstat = { flexShrink: 0, whiteSpace: "nowrap", fontSize: 12, fontWeight: 700, color: C.light, background: "rgba(13,17,23,.5)", border: "1px solid rgba(249,115,22,.3)", borderRadius: 999, padding: "5px 11px" };
// The events rail reserves its real geometry BEFORE the data lands, so the
// skeleton and the loaded rail occupy identical space and the swap cannot shift
// anything. Both the skeleton and the live rail read these same constants —
// that is the whole point; do not hardcode either number twice.
const EV_HERO_H = 248; // Owner visual refinement: restore a taller, more cinematic hero while preserving the shared loading/live geometry.   // the featured hero <a> height
const EV_RAIL_MIN_H = PLACE_CARD_HEIGHT_PX; // Loading and loaded cards share the global geometry contract.
// ALL THREE rail states (loading / empty / populated) reserve this same floor.
// Measured 2026-07-21: without it, a sparse market where events resolve to []
// collapsed the ~312px skeleton into a ~130px empty state and yanked the feed
// 200px upward — one 0.1281 shift, worse than the entire desktop CLS budget.
// Reserving on the LOADING state alone is not enough; the state it swaps INTO
// has to agree, or the reservation just relocates the shift.
// v6.43 THE IDLE JUMP, part 3 — the "Make a day of it" bookable card.
// Its title is clamped to two lines, so a one-line pick rendered a card one
// line SHORTER than a two-line pick. The hourly refresh swaps that title
// underneath a reader who is not touching anything, so every swap between a
// short and a long title moved the whole feed below it. Reserving both lines
// makes the card's height identical for every possible pick — the content can
// change, the box cannot. Derived, not hardcoded, so editing the type below
// cannot silently un-reserve it.
// WF_LAYOUT_CSS lives in app/components/css.js (July 2026 decomposition).
// Re-declaring it here renders the shell stylesheet — and the wordmark — twice.

// WF_SEARCH_CSS lives in app/components/css.js (July 2026 decomposition).

// WF_PLACE_CARD_CSS lives in app/components/css.js (July 2026 decomposition).

const shell = { background: C.bg, height: "100dvh", minHeight: "100dvh", display: "flex", justifyContent: "center" };
const wrap = { background: C.bg, color: C.text, height: "100dvh", width: "100%", maxWidth: 480, fontFamily: "var(--wf-sans)", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", touchAction: "pan-y", overscrollBehavior: "none" };

export default function Page({ initialEvents = null, localEditGuides = null, thisWeekEvents = null, thisWeekGuide = null, railMenu = null, initialPlaceId = null, initialPlaceAction = null, heading = null, cityLinks = null, newsletterSlot = null, groupVoteEnabled = false }) {
  return (
    <ErrorBoundary>
      <PageInner initialEvents={initialEvents} localEditGuides={localEditGuides} thisWeekEvents={thisWeekEvents} thisWeekGuide={thisWeekGuide} railMenu={railMenu} initialPlaceId={initialPlaceId} initialPlaceAction={initialPlaceAction} heading={heading} cityLinks={cityLinks} newsletterSlot={newsletterSlot} groupVoteEnabled={groupVoteEnabled} />
    </ErrorBoundary>
  );
}
