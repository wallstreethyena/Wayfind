import SeasonalSearchNav from "../../components/SeasonalSearchNav";
import { placePath } from "../../../lib/placePaths.js";
import ReturnToWayfind from "../../components/ReturnToWayfind";
import GuideVisitPlan, { guideVisitPlan, visitPlanItems } from "../../components/GuideVisitPlan";
import { haversineMiles } from "../../../lib/mapLocationTruth.js";
import { seasonalHubsForGuide } from "../../../lib/seasonalSearch";
// v4.16 — Server-rendered SEO guide pages. No "use client": these render to
// HTML at build time so search engines index the full content. Each pick can
// carry a Viator experience link (bookQuery) or a Booking.com rate link
// (hotel), both clearly disclosed. Pages cross-link into the app and back to
// the guide index for the middleman internal-link structure.
import { notFound } from "next/navigation";
import { GUIDES } from "../../../lib/guides";
import { DEDICATED_GUIDE_ROUTES } from "../../../lib/guideDedicatedRoutes";
import { isGuidePast, currentGuides, guideEndsOn, endedLabel } from "../../../lib/guideLifecycle";
import { guideAwaitingPhotos, guidePickAwaitingPhoto } from "../../../lib/guidePhotoGate";
import { SITE_URL } from "../../../lib/site";
import { experienceSearchUrl, viatorProductGoUrl } from "../../../lib/affiliates";
import { productCtaLabel } from "../../../lib/guideProductResolve";
import { cachedGuideProduct } from "../../../lib/guideProductResolveCache";
// ONE primary CTA per guide, resolved through THE predicate in
// lib/bookingResolve — the same one the app's Detail sheet uses. The per-pick
// experienceGoUrl()/hotelSearchUrl() calls this file used to make were a PARALLEL
// resolution path: two ways to turn a place into a booking href, which is how an
// earning link once rendered with no FTC disclosure.
import { bookingTargets } from "../../../lib/bookingResolve";
import { guidePrimaryCta, guideContinue, guideIntent, paintGuideCta, ctaProofScope, guideVacationRentalCta } from "../../../lib/guideCta";
import { guidePickTicket } from "../../../lib/guidePickTicket";
import { withPageParam } from "../../../lib/commerce";
import GuideConversion from "./GuideConversion";
import GuideDayAction from "../../components/GuideDayAction";
import { guideDayAction, guideEventOfferEnded, scopedGuideBodyCta, visibleQuickChoices } from "../../../lib/guideActionPlan.js";
import { noSaleEvents, unavailableDestination } from "../../../lib/ticketAvailability.js";
import GuideStays from "../../components/GuideStays";
import GuideMentionText, { splitMentions, claimHeading, prelinkVisitPlan } from "../../components/GuideMentionText";
import { GUIDE_PLACE_MENTIONS } from "../../../lib/guidePlaceMentions.js";
import { tripCrossLinksFor } from "../../../lib/tripCrossLinks.js";
import { GuideFacts, GuideReadingNav, guidePickImage, guidePickFigureImage, GUIDE_EDITORIAL_CSS } from "./GuideEditorial";
import { GuidePickWhere, guidePickWhere } from "./GuidePickWhere";
// Verified, credited pick photos (data/guide-pick-photos/<slug>.json via
// scripts/build-guide-pick-photos.mjs's generated lib/guidePickPhotoManifest.js).
// Imported HERE, not inside GuideEditorial.js: that file is transpiled and
// vm-executed directly by scripts/check-guide-visual-standard.mjs (a require()
// bound to scripts/'s own location, not GuideEditorial.js's), so an import
// there resolves against the wrong directory and crashes that guard. This
// file is never transpiled that way, so it carries the fallback instead — see
// the pick loop below for the one call site.
import { guidePickPhoto, guidePhotoForPlace, placePhotoReuseAllowed } from "../../../lib/guidePickPhotos";
import { guideContextPhoto } from "../../../lib/guideContextPhotos.js";
import { findFreePhoto } from "../../../lib/freePhoto";
import { findSamePlaceCachedPhoto } from "../../../lib/photoCacheRecovery.js";
import { guideAppHandoffHref, guidePlacePath } from "../../../lib/guideHandoff";
import { declaredGuideRailPlaceIds, guidePlaceRailConfig, resolveGuidePlaceRail } from "../../../lib/guidePlaceRails";
import { loadOwnerPickIds } from "../../../lib/curatorPicksServer.js";
import GuideDealCards from "./GuideDealCards";
// v8.23 — the share control every guide was missing, and the resolver that
// finally connects 39 guides to a 69-row deal registry they were never wired
// to. See lib/guideDeals.js for why that gap existed.
import ShareButton from "../../components/ShareButton";
import { guideDealIds, guideDealCommerce } from "../../../lib/guideDeals";
import { guideCommerceChrome } from "../../../lib/guideEditorialMode";
import NewsletterSignup from "../../components/NewsletterSignup";
import { regionForCity } from "../../../lib/newsletter";
import ChristmasSeasonLinks from "../../components/ChristmasSeasonLinks";
import GuidePickDecision from "./GuidePickDecision";
import { inlineBookConfig } from "../../../lib/guideInlineBook";
import GuidePickOffer from "./GuidePickOffer";
import GuideBundle from "./GuideBundle";
import { guideBundleItems } from "../../../lib/guideBundle";
import PlaceDealOffer from "../../components/PlaceDealOffer";
import { placeDealFor, GUIDE_PICK_DEAL_SURFACE } from "../../../lib/placeDeal";
import { guidePickOffers, replacesCityStrip } from "../../../lib/guidePickOffers";
import { orlandoExactTiqetsEntry } from "../../../lib/orlandoGuideTickets";
import { COUPONS, couponIsLive, couponEndsLabel } from "../../../lib/coupons";
// Venue-local US Eastern, DST-aware. NEVER new Date().toISOString() — that is UTC
// and expires a coupon roughly four hours early.
import { siteTodayStr } from "../../../lib/siteTime";
// v6.73 THE DECISION ENGINE ON AN INDEXABLE PAGE. Computed SERVER-SIDE during
// ISR, which is the entire point: Wayfind's one defensible property is that its
// answer changes with the hour and the weather, and until now that engine ran
// only on /tonight, /date-night and seven siblings — all `noindex, nofollow`.
// The moat was invisible to search and absent from the pages search can see.
import { nowContext } from "../../../lib/nowContext";
import { guidePicksForNow, guideNowHeadline, guideNowExplainer, guideWeather, indoorSiblingFor, indoorFromInventory, regionCity, regionCoords } from "../../../lib/guideNow";
import { CATEGORY_SECTION, existingTypeSignals } from "../../../lib/placeCategory";
import { wayfindScore } from "../../../lib/wayfindScore";
import { styleHtml } from "../../../lib/styleHtml.js";

/**
 * Rating + review count for a place from OUR OWN inventory.
 *
 * Returns the social object on a hit, `null` when the lookup ran and the place
 * genuinely is not in inventory, and `false` when the lookup FAILED. Those three
 * must stay distinguishable — collapsing a failure into "not found" is how a
 * degraded lookup hides behind a page that merely looks sparse.
 *
 * Reads via REST rather than a client library so this stays server-safe.
 */
async function inventorySocial(placeName) {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  const name = String(placeName || "").trim();
  // 2026-08-08 root cause of the "[guide] social proof" log spam the owner
  // screenshotted: the land-script worktrees run `next build` WITHOUT
  // .env.local, so every guide prerender took this path and the caller
  // logged it as a FAILURE. A missing key is a configuration state (envAudit
  // doctrine: absent = feature off), not a degraded lookup — return a
  // distinct sentinel so the caller can log it quietly, once, and keep the
  // loud console.error for lookups that fail WITH keys present.
  //
  // 2026-09-06 (v8.99): this bailed on isSsgBuild() alone, which is a BUILD
  // PHASE, not a credentials state — a wf_inventory read is a free Supabase
  // REST call (this file's own budget comment two lines up), never a metered
  // Google Places request, so there was never a cost reason to skip it when
  // .env.local IS present. Every production `next build` on Vercel carries
  // real Supabase env, so this ran "unconfigured" on every deploy and baked
  // out guide pages with zero place cards until the first 900s revalidation
  // caught up — proven: 0 real `.wf-place-card` elements in the prerendered
  // HTML for things-to-do-sarasota with credentials present, non-zero after
  // removing this line. The condition this guard now stands for is exactly
  // what the log-spam fix actually needed: missing credentials, checked
  // directly below, the same test the land-script worktrees still trip.
  if (!url || !anon) return "unconfigured";
  if (!name) return false;
  // The CTA's `place` can be a merchant string with qualifiers ("Gecko's Grill &
  // Pub — all locations"); match on the leading segment before punctuation.
  const stem = name.split(/[—,(]/)[0].trim().slice(0, 40);
  if (!stem) return false;
  try {
    const r = await guideFetch(
      `${url}/rest/v1/wf_inventory?select=name,signals&status=eq.OPERATIONAL&name=ilike.${encodeURIComponent("%" + stem + "%")}&limit=5`,
      { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }
    );
    if (!r.ok) return false;
    const rows = await r.json();
    if (!Array.isArray(rows)) return false;
    for (const row of rows) {
      const rating = Number(row && row.signals && row.signals.rating);
      const reviews = Number(row && row.signals && row.signals.reviews);
      // Same floor the rankedFor path uses: below 15 reviews a rating is noise,
      // and showing it as proof would be worse than showing nothing.
      if (rating > 0 && reviews >= 15) return { rating, reviews, name: row.name };
    }
    return null;
  } catch (e) {
    return false;
  }
}
// v8.4 (owner: "in the blog we should have our iconic place cards, everyone
// needs to have those with images"). Resolves a guide pick's NAME to a real
// wf_inventory row so the card can carry the PLACE'S OWN photo, score and
// review count.
//
// NO placeId EXISTS TO USE. Measured: 0 of 214 picks across all guides carry
// one, so name matching is the only route, and it is the same ilike stem match
// inventorySocial() above already relies on — widened, not reinvented.
//
// RETURNS null WHEN IT CANNOT CONFIRM A MATCH, and the caller then renders the
// original text block. That is the whole discipline here: a generic image over
// a named place is the trust bug from the audit, so a pick we cannot resolve
// gets no card rather than a stock photo. Same >=15 review floor as the social
// path — below that a rating is noise.
async function inventoryPlaceByStem(stem, near, exactNames = null) {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  // 2026-09-06 (v8.99) — was `if (isSsgBuild()) return null`, the same
  // phase-not-credentials bail as inventorySocial() above (see its comment).
  // wf_inventory is a free Supabase read; the guard this line now enforces is
  // "no URL/key", which the very next line already checked for.
  if (!url || !anon || !stem) return null;
  // v8.29.8 — THE APOSTROPHE (owner: "another blog that does not have the place
  // cards", screenshot of Gecko's Grill & Pub rendering as a bare button).
  // Google writes venue names with a CURLY apostrophe and our editors type a
  // STRAIGHT one. The inventory holds 107 names with U+2019 and 638 with U+0027,
  // and `ilike '%Gecko's Grill%'` cannot match "Gecko’s Grill & Pub" — so a
  // restaurant that is in the inventory SIX times, with 3,078 reviews, resolved
  // to nothing on every guide that named it.
  //
  // `_` is LIKE's single-character wildcard, so one pattern matches both forms
  // without a second round trip. It widens the net by exactly one character;
  // the >=15-review floor and the 80-mile geo gate below are what keep that
  // safe, and both are untouched.
  // Explicit editorial aliases are identities, not stems. Query them as whole
  // names so a five-row substring page cannot be filled by resorts, tours or
  // similarly named places before the intended venue is considered. The
  // normalize check below remains the final identity proof.
  const wildcard = exactNames ? "" : "%";
  const pattern = wildcard + String(stem).replace(/['\u2018\u2019\u02BC\u00B4`]/g, "_") + wildcard;
  try {
    const r = await guideFetch(
      `${url}/rest/v1/wf_inventory?select=place_id,name,lat,lng,category,primary_type,google_types,signals,photo_ref,editorial&status=eq.OPERATIONAL&name=ilike.${encodeURIComponent(pattern)}&limit=5`,
      { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }
    );
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows)) return null;
    for (const row of rows) {
      if (isNotPublicPlace(row && row.place_id)) continue;
      // Editorial aliases require a whole-name match, never a hotel containing a beach name.
      const normalize = (name) => String(name || "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
      if (exactNames && !exactNames.some((name) => normalize(name) === normalize(row.name))) continue;
      const rating = Number(row && row.signals && row.signals.rating);
      const reviews = Number(row && row.signals && row.signals.reviews);
      if (!(rating > 0 && reviews >= 15)) continue;
      // GEO GATE (v8.14). Name-only ilike is how the Columbia trap happens —
      // "Columbia" matches Sarasota AND Celebration, and a guide caches its
      // resolution for an hour, so a wrong-city card is served to everyone.
      // When the guide's region has known coordinates, a match farther than
      // ~80mi (beyond any day-trip radius a guide would write about) is
      // rejected rather than rendered. No coords for the region → no gate,
      // same as before.
      if (near && Number.isFinite(Number(row.lat)) && Number.isFinite(Number(row.lng))) {
        const dLat = (Number(row.lat) - near.lat) * 69;
        const dLng = (Number(row.lng) - near.lng) * 69 * Math.cos((near.lat * Math.PI) / 180);
        if (Math.sqrt(dLat * dLat + dLng * dLng) > 80) continue;
      }
      return {
        id: row.place_id,
        name: row.name,
        rating,
        reviews,
        lat: row.lat,
        lng: row.lng,
        photoRef: row.photo_ref || null,
        types: existingTypeSignals(row),
        category: row.category || null,
        cardCategory: CATEGORY_SECTION[String(row.category || "").toLowerCase()] || null,
        primary_type: row.primary_type || null,
      };
    }
    return null;
  } catch (e) { return null; }
}

// v8.14 (owner: "i want every single blog to have our iconic place card
// whenever we are recommending a place"). A pick's `name` is an editorial
// TITLE ("The mangrove shoreline trail"), so resolving on it alone left whole
// guides card-less — De Soto rendered zero cards while recommending three
// real, in-inventory places. The pick's `appQuery` is the actual place name
// (it exists precisely to name the POI for the app handoff), so it is the
// stronger candidate. Candidates run in order, most-specific first; the
// appQuery is progressively shortened from the right (min 2 words, ≥6 chars)
// because authors suffix regions ("Bean Point Beach Anna Maria") that the
// inventory row's name does not contain. First confirmed match wins; nothing
// resolving still means no card — never a stock photo under a named place.
async function inventoryPlace(pick, near) {
  // Fail closed on identity. appQuery is a search handoff, not proof of a
  // venue. Without a reviewed Place ID or whole-name alias contract, keep the
  // editorial pick and Open in Wayfind action but render NO place card.
  if (!guidePickMayResolvePlaceCard(pick)) return null;
  if (isNotPublicPlace(pick)) return null;
  // v8.17 — a pick that CARRIES a placeId (the Gulf Coast guides embed real
  // ids) resolves on it directly: exact, no ilike ambiguity, no geo gate
  // needed (the id IS the identity). The name path below stays the fallback
  // for the older guides. Same >=15-review floor via the shared row shaper.
  //
  // 2026-09-06 (v8.99) — dropped the `&& !isSsgBuild()` half of this
  // condition. Same class of bug as inventorySocial()/inventoryPlaceByStem()
  // above: a free wf_inventory read gated on build phase instead of the
  // `url && anon` credential check two lines below, which already covers the
  // land-script worktrees this was written to protect.
  if (pick.placeId) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
    const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
    if (url && anon) {
      try {
        const r = await guideFetch(
          `${url}/rest/v1/wf_inventory?select=place_id,name,lat,lng,category,primary_type,google_types,signals,photo_ref,editorial&status=eq.OPERATIONAL&place_id=eq.${encodeURIComponent(pick.placeId)}&limit=1`,
          { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }
        );
        if (r.ok) {
          const rows = await r.json();
          const row = Array.isArray(rows) && rows[0];
          if (row && !isNotPublicPlace(row.place_id)) {
            const rating = Number(row.signals && row.signals.rating);
            const reviews = Number(row.signals && row.signals.reviews);
            if (rating > 0 && reviews >= 15) {
              return {
                id: row.place_id, name: row.name, rating, reviews,
                lat: row.lat, lng: row.lng, photoRef: row.photo_ref || null,
                types: existingTypeSignals(row),
                category: row.category || null,
                cardCategory: CATEGORY_SECTION[String(row.category || "").toLowerCase()] || null,
                primary_type: row.primary_type || null,
              };
            }
          }
        }
      } catch (e) {}
    }
    return null;
  }
  // A verified place ID is the strongest identity and always runs first.
  // Whole-name aliases are the safe fallback for older inventory snapshots
  // where that ID has not landed yet.
  if (Array.isArray(pick.exactNames) && pick.exactNames.length) {
    for (const name of pick.exactNames) {
      const hit = await inventoryPlaceByStem(name, near, pick.exactNames);
      if (hit) return hit;
    }
    return null;
  }
  const seen = new Set();
  const candidates = [];
  const push = (s) => {
    const v = String(s || "").trim().slice(0, 60);
    if (v && v.length >= 6 && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); candidates.push(v); }
  };
  // v8.29.3 (owner: "no place card for the legacy trail?" — and, twice before
  // that, "every blog should have the place cards"). THE SHORTENING ONLY EVER
  // TRIMMED FROM THE RIGHT. v8.14 added it because authors SUFFIX regions
  // ("Bean Point Beach Anna Maria"); they also PREFIX articles and verbs. The
  // things-to-do-sarasota pick is `name: "Ride the Legacy Trail"`,
  // `appQuery: "The Legacy Trail"`, and the inventory row is named
  // "Legacy Trail" — so `%The Legacy Trail%` missed, `%The Legacy%` missed,
  // and a place that is IN the inventory with 257 reviews and a photo rendered
  // as a bare "Open in Wayfind" button.
  //
  // Every contiguous word window now, longest first, leftmost first — so the
  // most specific stem still wins and a leading "The"/"Ride the" costs nothing.
  // Capped at 8 so a pathological title cannot fan out into a request storm;
  // the >=15-review floor and the 80-mile geo gate below are untouched, and
  // they are what keeps a wider net from catching the wrong place.
  const windows = (raw) => {
    const words = String(raw || "").split(/[—,(]/)[0].trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    if (words.length === 1) return [words[0]];
    const out = [];
    for (let n = words.length; n >= 2; n--) {
      for (let i = 0; i + n <= words.length; i++) out.push(words.slice(i, i + n).join(" "));
    }
    return out;
  };
  for (const stem of windows(pick.appQuery)) push(stem);
  for (const stem of windows(pick.name)) push(stem);
  candidates.length = Math.min(candidates.length, 8);
  for (const stem of candidates) {
    const hit = await inventoryPlaceByStem(stem, near);
    if (hit) return hit;
  }
  return null;
}

async function inventoryPlacesByExactIds(placeIds) {
  const ids = [...new Set((placeIds || []).map((id) => String(id || "").trim()).filter((id) => id && !isNotPublicPlace(id)))];
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!ids.length || !url || !anon) return [];
  try {
    const filter = ids.map((id) => encodeURIComponent(id)).join(",");
    const r = await guideFetch(
      `${url}/rest/v1/wf_inventory?select=place_id,name,lat,lng,category,primary_type,google_types,signals,photo_ref,editorial,status&status=eq.OPERATIONAL&place_id=in.(${filter})&limit=${ids.length}`,
      { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } }
    );
    if (!r.ok) return [];
    const rows = await r.json();
    return Array.isArray(rows) ? rows.filter((row) => !isNotPublicPlace(row && row.place_id)) : [];
  } catch (e) {
    return [];
  }
}

// One cached inventory read for the guide's live recommendation modules.
// This deliberately avoids rankedFor(): its runtime cache uses `no-store`,
// which makes a statically generated guide switch rendering modes only when
// weather or a sparse CTA activates a fallback (Next's static-to-dynamic
// production error). Inventory already contains the score/photo/editorial
// fields these modules need and costs no Places request.
async function inventoryPlacesForRegion(region, limit = 80) {
  const center = regionCoords(region);
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  // 2026-09-06 (v8.99) — was `if (isSsgBuild()) return []`. Both call sites
  // below (the weather-fallback indoor rail and the region->landing bridge)
  // keep their own `!isSsgBuild()` gate for a DIFFERENT, still-valid reason —
  // baking a build-time weather read into a static page — so removing the
  // bail here does not add a build-time call from either of them. This
  // function's own condition is now what it always should have been: no
  // Supabase credentials, checked directly below.
  if (!center || !url || !anon) return [];
  const pad = 0.75;
  const query = `lat=gte.${(center.lat - pad).toFixed(4)}&lat=lte.${(center.lat + pad).toFixed(4)}&lng=gte.${(center.lng - pad).toFixed(4)}&lng=lte.${(center.lng + pad).toFixed(4)}`;
  try {
    const response = await guideFetch(
      `${url}/rest/v1/wf_inventory?select=place_id,name,lat,lng,category,primary_type,google_types,signals,photo_ref,editorial&status=eq.OPERATIONAL&${query}&limit=${Math.max(1, Math.min(120, limit))}`,
      { headers: { apikey: anon, Authorization: "Bearer " + anon }, next: { revalidate: 3600 } },
    );
    if (!response.ok) return [];
    const rows = await response.json();
    return (Array.isArray(rows) ? rows : []).map((row) => {
      const rating = Number(row && row.signals && row.signals.rating);
      const reviews = Number(row && row.signals && row.signals.reviews);
      const score = wayfindScore(rating, reviews);
      if (!row || !row.place_id || isNotPublicPlace(row.place_id) || !row.name || score == null) return null;
      return {
        id: row.place_id, name: row.name, rating, reviews,
        lat: row.lat, lng: row.lng, photoRef: row.photo_ref || null,
        types: existingTypeSignals(row), category: row.category || null,
        cardCategory: CATEGORY_SECTION[String(row.category || "").toLowerCase()] || null,
        primary_type: row.primary_type || null,
        editorial: row.editorial || null, governed_score: score, wfScore: score,
      };
    }).filter(Boolean).sort((a, b) => (b.governed_score - a.governed_score) || (b.reviews - a.reviews));
  } catch (e) { return []; }
}

import { isNotPublicPlace } from "../../../lib/notPublicPlaces.js";
import { guidePlaceFigureImage } from "../../../lib/guidePlaceFigureImage.js";
import { unstable_cache } from "next/cache.js";

// Editorial figure lookup reads wf_place_photo / the stored-photo RPC with
// cache:"no-store" (freshness for the visitor photo paths that share those
// modules). Inside a guide render that no-store read bails the whole route
// out of ISR — the big city guides served private/no-cache while every
// other guide prerendered (2026-11-19 audit). Wrap the RESULT in a Data
// Cache boundary on the guide route's own 900s cadence, the same pattern
// lib/guideProductResolveCache.js uses for the spend-gated product read.
// The underlying modules keep their no-store default everywhere else.
const cachedGuideFigureImage = unstable_cache(
  async (place) => guidePlaceFigureImage(place, { findFreePhoto, findSamePlaceCachedPhoto }),
  ["guide-place-figure-image-v1"],
  { revalidate: 3600 },
);
import { guidePickFacts } from "../../../lib/guidePickFacts.js";
import { withAttributableSpotPhotos } from "../../../lib/guideSpotPhotos.js";
const cachedGuideMapSpotPhotos = unstable_cache(
  async (spots) => withAttributableSpotPhotos(spots, { findFreePhoto }),
  ["guide-map-spot-photos-v1"],
  { revalidate: 3600 },
);
import GuideMapExplorer from "../../components/GuideMapExplorer";
import { guidePickMayResolvePlaceCard, resolveGuidePickPlaceId } from "../../../lib/guidePlaceIdentity.js";
// Separate interactive map discovery still uses the shared place-card CSS.
import { WF_PLACE_CARD_CSS } from "../../components/css";
import { GUIDE_STANDARD_CSS } from "../../../lib/guideStandardCss.js";
import DiscoveryPaths from "../../components/DiscoveryPaths";
import EditorialStandard, { EditorialHeroMedia, EditorialHeroCredit } from "../../components/EditorialStandard.js";
import GuideFigure from "../../components/GuideFigureWithFallback.js";
import GuideNeutralFigure from "../../components/GuideNeutralFigure.js";
import { guideFinalRung, guideUsesNeutralFallback } from "../../../lib/guideNeutralFallback.js";
import { guideHero } from "../../../lib/guideHero";
import { HERO_CARD_DESIGN_V } from "../../../lib/heroCard.js";
// The floating pill stays (it catches people who DO read to the end). This adds
// the above-the-fold handoff under a 50/50 experiment — measured dwell on these
// pages is 0-25s, so almost nobody reaches the pill. Control renders nothing.
import ExploreBridge from "../../components/ExploreBridgeGate";
import IntentPartnerPick from "../../components/IntentPartnerPick";
import { guideRailIntent } from "../../../lib/railPlacement";
import { LANDING_CITIES, evergreenLinksForTown } from "../../../lib/landing";
import { isSsgBuild, guideFetch } from "../../../lib/landingInventory";
import { FieldGuideArticle } from "../../components/FieldGuideArticle";
import { ssrPartnerInventory } from "../../../lib/landingRails";
import { guideArticleImage, guideContextLinks, guideQuickChoices } from "../../../lib/guideSeo";
import { seoRedirectDestination } from "../../../lib/seoRedirects.js";
import { fetchGuideEventLinks, guideEventLinkConfig } from "../../../lib/guideEventLinks.js";
// Event guides reuse the ONE event "where" block (map, route, numbered nearby
// picks) that /florida-events/[slug] renders, fed by the same curated row and
// the same cached pairings, so a guide can never draw a second map rule.
import EventWhere from "../../components/EventWhere";
import { fetchCuratedEventBySlug, eventWebsiteUrl } from "../../../lib/curatedEvents";
import { cachedEventPairings } from "../../../lib/eventPairingsCache";
import { pairingHref } from "../../../lib/eventPairings";
import { addressLine, appleDirectionsUrl } from "../../../lib/placeWhere";
import { guideEditorialFacts, guideEditorialWhere, NEARBY_EMPTY, NEARBY_ON_MAP } from "../../../lib/editorialStandard.js";

// 15 minutes. Long enough that the weather fetch is nearly free, short enough
// that "97° right now" is never a lie. A guide whose live block is stale is
// worse than one with no live block.
export const revalidate = 3600;

export function generateStaticParams() {
  // Dedicated guide folders own their URL; prerendering them here would
  // overwrite that route's output (see lib/guideDedicatedRoutes.js).
  return Object.keys(GUIDES)
    .filter((slug) => !DEDICATED_GUIDE_ROUTES.has(slug))
    .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  params = await params;
  const g = GUIDES[params.slug];
  if (!g) return { title: "Guide not found" };
  const url = `${SITE_URL}/guides/${params.slug}`;
  // THE SHARE-CARD RULE (owner, 2026-07-22; amended v9, 2026-09-23). The
  // owner's OWN Facebook preview of THIS page (sarasota-restaurants) showed a
  // tiny, left-aligned PORTRAIT thumbnail next to the bare domain — og:image
  // used to point straight at the reviewed guide asset (a raw 1067x1600
  // webp), with no card, no crop and no brand around it. /api/og/hero
  // resolves that same reviewed image SERVER-SIDE, crops it to its own
  // reviewed focal point, and lays the Wayfind mark, a kicker and this
  // guide's real title over a legibility scrim — falling back to the
  // typographic card (this guide's OWN title, never the generic homepage
  // line) when no reviewed image exists yet. See
  // docs/share-card-standard.md rule 9.
  const art = guideHero(params.slug);
  // Audit (2026-09-23): the design suffix (HERO_CARD_DESIGN_V) rides along
  // with the reviewed-photo date so a hero-plate change (not just a new
  // photo) also busts every already-CDN-cached immutable URL — see the
  // route's own cache-selection comment in app/api/og/hero/route.js.
  const heroV = art && art.kind !== "unavailable" && art.reviewedAt
    ? "&v=" + encodeURIComponent(art.reviewedAt + "." + HERO_CARD_DESIGN_V) : "";
  const heroUrl = `${SITE_URL}/api/og/hero?kind=guide&id=${encodeURIComponent(params.slug)}&t=${encodeURIComponent(g.shareTitle || g.title)}&cat=Guide&loc=${encodeURIComponent(g.region || "")}${heroV}`;
  const indexable = !isGuidePast(g) && !guideAwaitingPhotos(params.slug, g);
  return {
    title: `${g.seoTitle || g.title} | Wayfind`,
    description: g.description,
    keywords: g.relatedKeywords || (g.keyword ? [g.keyword] : undefined),
    alternates: { canonical: url },
    robots: { index: indexable, follow: true, googleBot: { index: indexable, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: { title: g.seoTitle || g.title, description: g.description, url, siteName: "Wayfind", type: "article", images: [{ url: heroUrl, width: 1200, height: 630, type: "image/jpeg", alt: `${g.title} on Wayfind` }] },
    twitter: { card: "summary_large_image", title: g.seoTitle || g.title, description: g.description, images: [heroUrl] },
  };
}

const S = {
  page: { maxWidth: 1080, margin: "0 auto", padding: "0 18px 72px", background: "#040810", color: "#F1F5F9", fontFamily: "var(--wf-sans)", lineHeight: 1.6 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#F97316" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 8px", fontWeight: 800, color: "#FFFFFF" },
  meta: { fontSize: 13, color: "#94A3B8", marginBottom: 18 },
  p: { fontSize: 16, color: "#CBD5E1", margin: "0 0 18px" },
  h2: { fontSize: 21, fontWeight: 800, color: "#FFFFFF", margin: "26px 0 6px" },
  tip: { fontSize: 14, color: "#8ED6C4", margin: "6px 0 0" },
  facts: { display: "flex", flexWrap: "wrap", gap: "6px 18px", margin: "10px 0 2px", padding: "10px 14px", background: "#0B1220", border: "1px solid #22304A", borderRadius: 12 },
  factLabel: { fontSize: 11, fontWeight: 800, letterSpacing: "1.2px", textTransform: "uppercase", color: "#F97316", marginRight: 6 },
  factValue: { fontSize: 14, fontWeight: 700, color: "#F1F5F9" },
  btn: { display: "inline-block", marginTop: 10, padding: "9px 16px", borderRadius: 999, background: "#F97316", color: "#0D1117", fontWeight: 800, fontSize: 14, textDecoration: "none" },
  btnGhost: { display: "inline-block", marginTop: 10, marginLeft: 8, padding: "9px 16px", borderRadius: 999, border: "1.5px solid #F97316", color: "#F97316", fontWeight: 800, fontSize: 14, textDecoration: "none" },
  disclosure: { fontSize: 12, color: "#94A3B8", margin: "22px 0", padding: "10px 14px", background: "#161B22", borderRadius: 10 },
  faqQ: { fontSize: 16, fontWeight: 800, color: "#FFFFFF", margin: "14px 0 4px" },
  faqA: { fontSize: 15, color: "#CBD5E1", margin: 0 },
  footerLink: { color: "#F97316", textDecoration: "none", fontWeight: 700 },
  pick: { margin: "0 0 16px", padding: "22px", borderRadius: 20, background: "linear-gradient(145deg,#101C2B,#0A1421)", border: "1px solid #2D3748", boxShadow: "0 18px 45px rgba(0,0,0,.2)" },
};

// Google's Rich Results Test flags a bare YYYY-MM-DD Article date as
// "missing a timezone". Guides are written in Florida, so a date-only value
// becomes 8am Eastern with the DST-correct offset for that day.
function ldDateTime(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  let off = "-05:00";
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
      .formatToParts(new Date(d + "T12:00:00Z")).find((x) => x.type === "timeZoneName");
    const m = part && /GMT([+-])(\d{1,2})/.exec(part.value);
    if (m) off = m[1] + m[2].padStart(2, "0") + ":00";
  } catch {}
  return d + "T08:00:00" + off;
}

export default async function GuidePage({ params }) {
  params = await params;
  const g = GUIDES[params.slug];
  // v5.75 (SEO): return a real 404 for unknown guide slugs instead of a
  // 200-status "not found" body — otherwise Google indexes infinite junk URLs.
  if (!g) notFound();
  if (g.fieldArticle) return <FieldGuideArticle slug={params.slug} guide={g} />;
  // Verified venue mentions (lib/guidePlaceMentions.js): the first mention of each
  // venue in guide prose links to its place card. ONE `used` set per render, shared
  // by every prose string below, so a venue links once per page.
  const mentions = GUIDE_PLACE_MENTIONS[params.slug] || [];
  const mentionUsed = new Set();
  // Links are decided NOW, in the order the page builds its tree (= reading order),
  // never at render time: the server renderer may defer a subtree, which would let a
  // later block claim a venue first.
  const mentioned = (text) => <GuideMentionText text={text} segments={splitMentions(text, mentions, mentionUsed)} />;
  // A pick or visit plan stop HEADING whose text is exactly a verified venue name links once per
  // page too, claimed from the same used-set, in the same reading order as the prose around it.
  const claimed = (name) => claimHeading(name, mentions, mentionUsed);
  const tripLinks = tripCrossLinksFor("/guides/" + params.slug);
  const visitPlan = guideVisitPlan(params.slug);
  // Picks with no registered photo stay in the record and off the page
  // (owner, 2026-11-23). They must not render "Photo unavailable".
  const shippingPicks = (Array.isArray(g.picks) ? g.picks : [])
    .map((pick, index) => ({ pick, index }))
    .filter(({ pick }) => !guidePickAwaitingPhoto(params.slug, pick, g));
  const chrome = guideCommerceChrome(g);
  // PLACE-INTENT DEEP LINK. A guide's "Open in Wayfind" names a SPECIFIC
  // place, but a bare "/?q=" ran the app's area-first search: "Airboat the
  // Everglades headwaters" geocoded to Everglades City, recentered the app 100
  // miles from the guide's region, and showed a generic food rail (measured
  // 2026-08-07: 389 guide entry sessions, 0 detail opens). `intent=place`
  // tells home.js to resolve the query as a POI near the guide's own region
  // and open its detail sheet; `near` pins the search to the region so the
  // reader's physical location (or a POI word that doubles as a town name)
  // cannot hijack the handoff.
  const appUrl = (name, pick) => guideAppHandoffHref(name, g, pick);

  // ── the ONE primary CTA, resolved once, server-side ─────────────────────
  // ALREADY HAPPENED (owner, 2026-09-23). A guide past its `endsOn` stays live
  // at its URL as an archive, but it must not sell tickets to a night that is
  // over, and its next steps must point at guides that are still current.
  const past = isGuidePast(g);
  // SOLD OUT (owner rule 2026-11-04, enforced live 2026-11-19): the picks and the
  // primary button below were built from a fixed list, so check the live status
  // before offering a ticket. Mickey's party sold out while this guide still sold it.
  // revalidate matches this page's own 900s ISR so the read never shortens it;
  // /api/commerce/go re-checks every click within five minutes regardless.
  const unavailable = await noSaleEvents({ revalidate: 900 });
  const unavailableFor = (id) => (id ? unavailable.get(String(id)) || null : null);
  let primaryCta = guidePrimaryCta(past || guideEventOfferEnded(params.slug, g.eventTicket) || unavailableFor(g.eventTicket) ? { ...g, eventTicket: undefined } : g);
  const vacationRental = past ? null : guideVacationRentalCta(params.slug);
  const liveGuides = currentGuides(GUIDES);
  const continueTo = guideContinue(g, params.slug, liveGuides);
  const contextLinks = guideContextLinks(params.slug, liveGuides);
  // Hub guides list every real Wayfind event page of their kind (lib/guideEventLinks.js).
  const eventLinkCfg = past ? null : guideEventLinkConfig(params.slug);
  const eventLinks = eventLinkCfg ? await fetchGuideEventLinks(params.slug, { today: siteTodayStr() }) : [];
  const quickChoices = visibleQuickChoices(guideQuickChoices(params.slug), shippingPicks);
  const articleImage = guideArticleImage(guideHero(params.slug));

  // ── UPGRADE A bookQuery PICK INTO A PRODUCT, at render time ──────────────
  // Search-as-Book is not Book. guidePrimaryCta no longer paints a search dest
  // as a Book / Tickets / Viator CTA (the Crystal River leak: bookQuery became
  // /api/viator/go?q=…&intent=search and landed on searchResults). The ceiling
  // still exists: if resolveVerified finds a geo-confirmed product, paint that
  // exact hop. Fail-closed otherwise — hide the CTA. Do not invent a SKU.
  //
  // The upgrade must not run over an already-exact CTA (re-resolving can only
  // downgrade it) and must not overwrite a live deal.
  if (!isSsgBuild() && guideIntent(g) === "tour" && !(primaryCta && primaryCta.exact) && !(primaryCta && primaryCta.kind === "deal")) {
    const pick = (g.picks || []).find((p) => p && (p.bookQuery || p.viatorUrl));
    const region = g.region || "Orlando";
    const hit = pick ? await cachedGuideProduct(pick, region).catch(() => null) : null;
    // The href goes through OUR redirect, never a bare partner URL — the route
    // re-validates the destination host before it can become a Location.
    const href = hit ? viatorProductGoUrl(hit.url, region, "guide", "guide") : null;
    if (href) {
      primaryCta = {
        kind: "tour",
        href,
        exact: true,
        sponsored: true,
        monetized: true,
        deal: null,
        place: pick.name,
        productTitle: hit.title || pick.name,
        label: productCtaLabel(hit.title, pick.name),
      };
    }
  }
  primaryCta = paintGuideCta(primaryCta);
  // The earning link opens with rel="noreferrer", so the redirect cannot read
  // the page from a Referer: name it in the href for the Viator campaign tag.
  if (primaryCta && primaryCta.href) primaryCta = { ...primaryCta, href: withPageParam(primaryCta.href, "g-" + params.slug) };
  const dayAction = guideDayAction({ slug: params.slug, guide: g, shippingPicks, primary: primaryCta, noSale: unavailableFor(g.eventTicket) });
  primaryCta = scopedGuideBodyCta(primaryCta, shippingPicks, params.slug);

  // LIVE DEAL CARDS. A guide opts in by listing REGISTRY IDS — it cannot supply
  // an offer, a price or a URL of its own, so an unregistered deal has no route
  // onto the page and an expired one is dropped here by couponIsLive rather than
  // rendered as a dead link. Guides that declare nothing are untouched.
  // Weather for the guide's REGION, fetched during ISR. Fails soft: on any
  // error nowContext reports weather.known === false and the block renders
  // nothing at all, leaving the guide exactly as it is today.
  const wx = await guideWeather(g.region);
  const nowCtx = nowContext({ city: g.region, weather: wx });
  // Resolved once per render, in parallel — each is an independent ilike and
  // they all share the 1h revalidate, so this costs one round of cached reads.
  const regionSlugForGeo = String(g.region || "Orlando").toLowerCase().replace(/\s+/g, "-");
  const regionCoords = LANDING_CITIES[regionSlugForGeo]
    ? { lat: LANDING_CITIES[regionSlugForGeo].lat, lng: LANDING_CITIES[regionSlugForGeo].lng }
    : null;
  const pickPlaces = await Promise.all((g.picks || []).map((p) => inventoryPlace(p, regionCoords)));
  const railConfig = guidePlaceRailConfig(g.placeRail || params.slug);
  const [railInventory, ownerPickIds] = await Promise.all([
    railConfig ? inventoryPlacesByExactIds(declaredGuideRailPlaceIds(railConfig)) : [],
    railConfig ? loadOwnerPickIds().catch(() => null) : null,
  ]);
  const placeRail = resolveGuidePlaceRail(railConfig, railInventory, ownerPickIds);
  // Event map: only for a guide that names a curated event slug. A failed read
  // or a missing/undisplayable row renders no map (the article still stands),
  // and the pairings keep their own "unavailable" contract.
  let eventMap = null;
  if (g.eventMap) {
    try {
      const ev = await fetchCuratedEventBySlug(g.eventMap);
      if (ev) {
        const pr = await cachedEventPairings(ev);
        eventMap = {
          venue: ev.venue || ev.event_name,
          address: addressLine(ev),
          directionsHref: appleDirectionsUrl(ev),
          website: eventWebsiteUrl(ev) || null,
          lat: ev.lat == null || ev.lat === "" ? NaN : Number(ev.lat),
          lng: ev.lng == null || ev.lng === "" ? NaN : Number(ev.lng),
          picks: (pr.places || []).map((p) => ({ ...p, href: pairingHref(p) })),
        };
      }
    } catch (err) {
      console.error("[guide-event-map] unavailable", params.slug, g.eventMap, err && err.message);
    }
  }
  if (placeRail.omitted && placeRail.omitted.length) {
    console.error("[guide-place-rail] omitted declared placeIds", params.slug, placeRail.omitted);
  }
  // DEDUPE (v8.14): two picks in one guide can legitimately resolve to the
  // same place (De Soto's trail + living-history picks are both the memorial).
  // The first pick keeps its resolved venue photo; later duplicates retain
  // their own curated images, prose and place links without repeating it.
  // Explicit pick.placeId always takes precedence; conflicting IDs fail closed.
  const pickPlaceIds = g.picks.map((p, idx) => {
    const resolved = resolveGuidePickPlaceId(p, pickPlaces[idx]);
    if (!resolved && pickPlaces[idx]) pickPlaces[idx] = null;
    return resolved;
  });
  {
    const rendered = new Set();
    for (let i = 0; i < pickPlaceIds.length; i++) {
      const pid = pickPlaceIds[i];
      if (!pid) continue;
      if (rendered.has(pid)) {
        pickPlaces[i] = null;
        pickPlaceIds[i] = null;
      } else {
        rendered.add(pid);
      }
    }
  }
  // Curated media needs no lookup. Resolve the remaining venues once using
  // only existing free media; no request here can buy a Google photograph.
  const curatedPickImages = g.picks.map((pick) => guidePickFigureImage(params.slug, pick) || guidePickPhoto(params.slug, pick.name));
  const fallbackPickImages = [];
  const editorialImages = new Map();
  // A guide that opted into the neutral fallback never reaches for a place photo
  // it holds only through Google: no approved exact photo means the neutral tile.
  const neutralGuide = guideUsesNeutralFallback(g);
  const neutralPickFigures = [];
  const missingPickPhotos = (neutralGuide ? [] : g.picks)
    .map((p, idx) => (!curatedPickImages[idx] && pickPlaceIds[idx]) ? (pickPlaces[idx] || { id: pickPlaceIds[idx], name: p.name }) : null)
    .filter(Boolean);
  await Promise.all([...new Map([...missingPickPhotos, ...placeRail.places].filter(Boolean).map((place) => [place.id, place])).values()].map(async (place) => {
    editorialImages.set(place.id, await cachedGuideFigureImage(place));
  }));
  // Reuse an already licensed photo of this exact place before asking the
  // browser for another answer. The hero and other picks keep their own images.
  {
    const usedSrc = new Set();
    const rememberMedia = (im) => {
      if (!im) return;
      if (typeof im === "string") { usedSrc.add(im); return; }
      if (im.src) usedSrc.add(im.src);
      const ref = im.creditHref || im.source;
      if (ref && ref !== "https://pintofarm.com") usedSrc.add(ref);
    };
    for (const im of curatedPickImages) rememberMedia(im);
    for (const im of editorialImages.values()) rememberMedia(im);
    rememberMedia(guideHero(params.slug));
    g.picks.forEach((pick, i) => {
      if (curatedPickImages[i] || editorialImages.get(pickPlaceIds[i])) return;
      // declinePlacePhotoReuse keeps a year round venue photograph off a
      // recommendation it does not show. The neutral tile stays.
      const reused = placePhotoReuseAllowed(pick) ? guidePhotoForPlace(pickPlaceIds[i], { avoidSrc: usedSrc }) : null;
      if (reused) { curatedPickImages[i] = reused; rememberMedia(reused); }
    });
    // Owner, 2026-10-15: photographs for every guide recommendation. Only
    // after the exact place's licensed media is exhausted do we illustrate
    // its topic, visibly labelled and credited under the shared figure.
    g.picks.forEach((pick, i) => {
      if (!curatedPickImages[i] && !editorialImages.get(pickPlaceIds[i])) {
        const rung = guideFinalRung(params.slug, pick, g, { usedSrc });
        if (rung.kind === "neutral") { neutralPickFigures[i] = rung.media; return; }
        curatedPickImages[i] = rung.media;
        fallbackPickImages[i] = rung.media;
      }
    });
    g.picks.forEach((pick, i) => {
      // A neutral guide never swaps a failed exact photo for a context photo.
      if (!fallbackPickImages[i] && !neutralGuide) {
        fallbackPickImages[i] = guideContextPhoto(params.slug, pick, g, { usedSrc: new Set(usedSrc) });
      }
    });
    for (const place of placeRail.places) {
      if (!editorialImages.get(place.id)) editorialImages.set(place.id, guideContextPhoto(params.slug, place, g, { usedSrc }));
    }
  }
  // Map-explorer cards cannot show Google's required photo credit, so each
  // spot gets its licensed photo (with its credit) or none (2026-09-30).
  const mapExplorerSpots = g.mapExplorer && Array.isArray(g.mapExplorer.spots) && g.mapExplorer.spots.length >= 3
    ? await cachedGuideMapSpotPhotos(g.mapExplorer.spots)
    : null;
  // The named business's own verified deal (Clipp certificate or venue offer)
  // under the pick that names it — owner ask 2026-11-19. Keyed by the pick's
  // RESOLVED, deduped Place ID only (never its name), so a chain pick can never
  // carry another branch's certificate. A deal already shown in the guide's
  // "Live right now" block is not repeated under the pick (dealCards below).
  const pickDealFor = (placeId, idx) => placeDealFor(placeId, {
    surface: GUIDE_PICK_DEAL_SURFACE,
    contentId: params.slug + ":" + (idx == null ? placeId : "pick-" + (idx + 1)),
  });
  // Editorial briefs carry no deals (chrome.liveDeals false), same as the block.
  const pickDeals = g.picks.map((_, i) => (chrome.liveDeals ? pickDealFor(pickPlaceIds[i], i) : null));
  const nowResult = guidePicksForNow(g.picks, nowCtx);
  const nowHeadline = guideNowHeadline(nowCtx, g.region, nowResult);
  const nowExplainer = guideNowExplainer(nowResult, (g.picks || []).length);
  // When conditions beat this guide, hand off to a sibling that can answer
  // rather than leaving the visitor at a dead end.
  const sibling = (nowResult.mode === "plain" && nowCtx.weather.known && !nowCtx.outdoorOK)
    ? indoorSiblingFor(params.slug, GUIDES) : null;
  // DECLARED HERE, ASSIGNED LATER. The assignment must come after
  // inventorySocial (check-guide-deal-cards: rankedFor cannot answer during
  // `next build`), but that position turned out to be a nested block — so
  // declaring it there put it out of scope at the return and every guide threw
  // `ReferenceError: liveIndoor is not defined` during static generation.
  // check:jsx and all 247 guards passed: none of them EXECUTE the component.
  // Same #486 class. Split declaration from assignment so both rules hold.
  let liveIndoor = [];

  const today = siteTodayStr();
  const nav = g.faqNavigation;
  const faqJump = g.faq?.length && nav && (!nav.through || today <= nav.through) ? nav : null;
  // The canonical guide URL, built server-side from SITE_URL — the same string
  // generateMetadata canonicalises to, so what gets shared and what gets
  // indexed can never disagree.
  const shareUrl = SITE_URL + "/guides/" + params.slug;
  const INTENT_CATEGORY = { eatnow: "dining", datenight: "dining", nightout: "drinks", familyfun: "games" };
  // v8.23 — WAS `Array.isArray(g.dealCards) ? g.dealCards : []`, which meant a
  // guide showed local offers only if a human had typed their ids into
  // lib/guides.js. Two guides out of thirty-nine ever got that treatment, so
  // thirty-seven pages rendered no deals over a registry that had twenty-one
  // live rows in the Bradenton market alone (owner: "we definitely have an
  // opportunity to add clipp coupons in an article like this").
  //
  // guideDealIds() returns a hand-declared list VERBATIM when one exists, and
  // otherwise resolves the guide's own market and intent against the registry.
  // Everything downstream is unchanged — same rows, same live filter, same
  // tracked hrefs — so this widens what is eligible without loosening one rule
  // about what may render.
  const dealCards = guideDealIds(g, today)
    .map((id) => COUPONS.find((c) => c && c.id === id))
    .filter((c) => c && couponIsLive(c, today))
    .map((c) => ({
      id: c.id,
      business: c.business,
      title: c.title,
      details: c.details,
      area: c.area,
      badge: c.badge || null,
      cta: c.cta || null,
      image: c.image || null,
      category: INTENT_CATEGORY[(c.intents || [])[0]] || "dining",
      // Registry-declared href. A row carrying `commerce` already points at
      // /api/commerce/go, the tracked redirect; the only change made is its
      // surface label. guideDealCommerce re-surfaces ONLY our own /api/commerce/go redirect
      // (surface=guide_deals, not the Coupons tab's "coupons") and returns null
      // for every other url, which then passes through untouched.
      url: (guideDealCommerce(c.url) || {}).href || c.url,
      commerce: (guideDealCommerce(c.url) || {}).ctx || null,
      external: !String(c.url || "").startsWith("/"),
      ends: couponEndsLabel(c) || null,
    }));
  // One deal, one place on the page: a deal in the "Live right now" block or
  // already under a pick is not printed again further down.
  const dealCardIds = new Set(chrome.liveDeals ? dealCards.map((d) => d.id) : []);
  const railDeals = new Map();
  if (chrome.liveDeals) {
    const shown = new Set([...dealCardIds, ...pickDeals.filter(Boolean).map((d) => d.id)]);
    for (const place of (placeRail && placeRail.places) || []) {
      const d = place && place.id ? pickDealFor(place.id, null) : null;
      if (d && !shown.has(d.id)) { railDeals.set(place.id, d); shown.add(d.id); }
    }
  }

  // Social proof adjacent to the CTA — review count + rating, ONLY where the data
  // actually exists. rankedFor() is the same ranked local inventory the landing
  // pages use, so these are real Google counts, never a placeholder.
  //
  // THREE OUTCOMES, KEPT DISTINCT. My first version wrapped this in one try/catch
  // that set social = null on every path, and I wrote a comment arguing that was
  // acceptable because the render looks the same either way. It is not
  // acceptable, and it is the specific thing §3 of the directive forbids: a
  // caught failure must stay distinguishable from a legitimate empty. Rendering
  // identically is fine; REPORTING identically is how a broken lookup hides for
  // five days behind a page that looks merely sparse.
  //   "ok"           matched a place with enough reviews to stand behind
  //   "no-match"     the lookup ran and this place genuinely is not in inventory
  //   "unavailable"  the lookup FAILED — a real error, logged, and carried into
  //                  the impression event so the miss is countable
  let social = null;
  let socialStatus = "no-match";
  // OUR OWN INVENTORY FIRST. rankedFor() reaches Google Places, which is not
  // available during `next build` — so on every statically generated guide it
  // returned null and social proof was silently absent on all of them. That is
  // the [guide] social proof: rankedFor returned null log, and it is an
  // environment mismatch rather than a lookup bug: the page asks a live API for
  // a number we already store. wf_inventory holds the same Google rating and
  // review count, needs no key at build time and no quota, so it is tried first
  // and rankedFor stays as the fallback. Failure is still reported as
  // "unavailable" rather than folded into "no-match".
  // Proof scope (lib/guideCta.ctaProofScope): a place rating may sit under the
  // CTA only when the CTA's destination IS that place. A tour product sold
  // under a place name gets no borrowed rating ("not-applicable").
  if (primaryCta && primaryCta.place && ctaProofScope(primaryCta) !== "place") {
    socialStatus = "not-applicable";
  } else if (primaryCta && primaryCta.place) {
    const hit = await inventorySocial(primaryCta.place);
    if (hit === "unconfigured") {
      socialStatus = "unavailable";
      // Expected in env-less builds (land-script worktrees); not an error.
      console.log(`[guide] social proof: inventory source unconfigured (no Supabase env) — expected outside prod builds (${params.slug})`);
    } else if (hit === false) {
      socialStatus = "unavailable";
      console.error(`[guide] social proof: inventory lookup failed for "${primaryCta.place}" (${params.slug})`);
    } else if (hit) {
      social = hit;
      socialStatus = "ok";
    }
  }
  // TIER 3 — the live product, deliberately placed AFTER the social-proof
  // section above. When neither this guide nor a sibling can answer
  // the conditions, fall back to real ranked inventory for the region rather
  // than leaving the visitor at a dead end. This is what makes the fix scale:
  // no editorial work per guide, and it covers Bradenton, whose three guides
  // are 0/3 indoor and therefore have no sibling to offer.
  if (!isSsgBuild() && nowResult.mode === "plain" && nowCtx.weather.known && !nowCtx.outdoorOK && !sibling) {
    try {
      const citySlug = regionCity(g.region);
      if (citySlug) {
        const ranked = await inventoryPlacesForRegion(g.region, 80);
        liveIndoor = indoorFromInventory(ranked, 4);
      }
    } catch (e) { liveIndoor = []; }
  }
  // v4.18: FAQ structured data — makes these guides eligible for expanded
  // FAQ rich results in search, which lifts click-through beyond position.
  const guideUrl = SITE_URL + "/guides/" + params.slug;
  // One entry per destination: two picks at the same place (a guide naming a
  // place twice) listed one /places/ URL twice (2026-11-27 audit).
  const pickLinks = [];
  const pickUrls = new Set();
  shippingPicks.forEach(({ pick }, i) => {
    const url = pick.placeId ? SITE_URL + placePath(pick.placeId) : pick.eventSlug ? SITE_URL + "/florida-events/" + encodeURIComponent(pick.eventSlug) : guideUrl + "#pick-" + (i + 1);
    if (pickUrls.has(url)) return;
    pickUrls.add(url);
    pickLinks.push({ name: pick.name, url });
  });
  const itemListLd = pickLinks.length >= 3 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: g.title,
    numberOfItems: pickLinks.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: pickLinks.map(({ name, url }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      url,
    })),
  } : null;
  const faqLd = g.faq && g.faq.length ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  } : null;
  // Region -> landing city (all four guide regions exist as landing slugs).
  // The bridge reuses the same cached inventory-only read as the live indoor
  // fallback, so it cannot trigger Places spend or a static-to-dynamic switch.
  const bridgeSlug = String(g.region || "Orlando").toLowerCase().replace(/\s+/g, "-");
  const bridgeCity = LANDING_CITIES[bridgeSlug] || null;
  // What this guide sells under, derived from what it IS — the same
  // guideIntent() classification the primary CTA uses. null for hotel guides.
  const railIntent = guideRailIntent(guideIntent(g));
  // FIRST-PAINT SEED for the "Bookable highlights" rail (2026-10-01). The rail
  // is a client component that used to render NOTHING until its mount fetch
  // returned, then pop ~208px in ABOVE "Right now" and pick 1 — measured in
  // production at 390px as a 0.25 layout shift on the Sarasota guide, landing
  // while the reader was already at pick 1. The same owned-table seed the city
  // landing pages use (lib/landingRails.js, #1562: wf_experiences only, Next
  // data cache, 4s deadline, no Viator/Places call) server-renders the rail at
  // its final size. The client refresh still runs and wins, and a refresh that
  // fails or comes back empty keeps the seed, so it can no longer insert or
  // collapse under the reader. Guides whose city has no owned cache, or a seed
  // read that fails, get `undefined` = exactly the previous client-only path.
  // Focused-offer guides (lib/guidePickOffers.js) replace the 30-tile city
  // strip with verified offers under the picks they book.
  const railSeed = chrome.bookableHighlights && railIntent && bridgeCity && !replacesCityStrip(params.slug)
    ? await ssrPartnerInventory({ city: bridgeCity.name, intent: railIntent })
    : undefined;
  let bridgePicks = [];
  if (bridgeCity && !isSsgBuild()) {
    try {
      const ranked = await inventoryPlacesForRegion(g.region, 80);
      bridgePicks = ranked.filter((p) => {
        const milesFromCity = haversineMiles(bridgeCity, p);
        return milesFromCity != null && milesFromCity <= 12;
      }).slice(0, 3).map((p) => ({
        id: p.id, name: p.name, rating: p.rating, reviews: p.reviews,
        distMi: p.distMi, openNow: p.openNow, photoRef: p.photoRef || null,
        // Inventory editorial is sourced; absence stays empty.
        reason: p.editorial || null,
      }));
    } catch (e) { bridgePicks = []; }
  }

  const art = guideHero(params.slug);
  const standardWhere = eventMap || guideEditorialWhere(g, params.slug, pickPlaces);
  return (
    <>
      <style dangerouslySetInnerHTML={styleHtml(`
        /* RIGHT NOW block — server-rendered, so it is in the indexed HTML. */
        .wf-guide-now{margin:26px 0 8px;padding:18px 20px;border-radius:14px;background:rgba(249,115,22,.07);border:1px solid rgba(249,115,22,.30)}
        .wf-guide-now-head{font-size:13px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:#FDBA74;margin-bottom:6px}
        .wf-guide-now-why{margin:0;font-size:16px;line-height:1.5;color:#F1F5F9}
        .wf-guide-now-list{margin:12px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:6px}
        .wf-guide-now-list a{color:#F1F5F9;font-weight:650}
        .wf-guide-now-handoff{background:rgba(56,189,248,.07);border-color:rgba(56,189,248,.30)}
        .wf-guide-now-handoff a{color:#7DD3FC;font-weight:750}
        .wf-guide-now-live{background:rgba(94,232,180,.07);border-color:rgba(94,232,180,.30)}
        .wf-guide-now-live .wf-guide-now-head{color:#5EE8B4}
        .wf-guide-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
        .wf-guide-actions a{border-radius:4px!important}
        .wf-guide-quick,.wf-guide-related{margin:18px 0 22px;padding:16px;border:1px solid #263548;border-radius:14px;background:#0b121d}
        .wf-guide-answer{margin:0 0 16px;padding:14px 16px;border-radius:12px;background:rgba(249,115,22,.08);border:1px solid rgba(249,115,22,.35);color:#f1f5f9}
        .wf-guide-answer strong{display:block;margin-bottom:6px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#fdba74}
        .wf-guide-answer p{margin:0;font-size:15px;line-height:1.55;color:#f1f5f9}
        .wf-guide-qtable-section{margin:18px 0 24px}
        .wf-guide-qtable-section h2{margin:0 0 10px;font:700 20px/1.3 var(--wf-display),Georgia,serif;color:#fff}
        .wf-guide-qtable{width:100%;min-width:520px;border-collapse:collapse;background:#0e1520;border:1px solid #29313c;border-radius:12px;overflow:hidden;font-size:14px;line-height:1.45}
        .wf-guide-qtable th,.wf-guide-qtable td{padding:10px 12px;text-align:left;border-bottom:1px solid #202c39;vertical-align:top}
        .wf-guide-qtable thead th{background:#131d2c;color:#fdba74;font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
        .wf-guide-qtable tbody th{color:#fff;font-weight:700}
        .wf-guide-qtable tbody td{color:#d2dae4}
        .wf-guide-qtable tbody tr:last-child th,.wf-guide-qtable tbody tr:last-child td{border-bottom:none}
        .wf-guide-quick h2,.wf-guide-related h2{margin:0 0 10px;font-size:15px;color:#f1f5f9}
        .wf-guide-quick>div,.wf-guide-related>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
        .wf-guide-quick a,.wf-guide-related a{display:flex;flex-direction:column;gap:2px;min-height:44px;padding:10px 11px;border:1px solid #2d4058;border-radius:10px;color:#e7edf5;text-decoration:none;background:#101a28}
        .wf-guide-quick a:hover,.wf-guide-related a:hover{border-color:#f97316}
        .wf-guide-quick a:focus-visible,.wf-guide-related a:focus-visible{outline:3px solid #fb923c;outline-offset:2px}
        .wf-guide-quick span{font-size:11px;color:#94a3b8}
        .wf-guide-quick strong{font-size:13px;line-height:1.35}
        .wf-guide-related>div{grid-template-columns:repeat(2,minmax(0,1fr))}
        .wf-guide-related a{font-size:13px;line-height:1.4;justify-content:center}
        .wf-guide-events-lede{margin:0 0 10px;font-size:13px;line-height:1.45;color:#a8b3c2}
        .wf-guide-events a{justify-content:flex-start}
        .wf-guide-events a span{font-size:11px;color:#94a3b8}
        .wf-guide-events a strong{font-size:13px;line-height:1.3}
        .wf-guide-events-all{margin:10px 0 0}
        .wf-guide-events-all a{justify-content:center;font-weight:700;color:#fdba74;border-color:#f97316}
        @media(max-width:760px){.wf-guide-related.wf-guide-events>div{grid-template-columns:repeat(2,minmax(0,1fr))}.wf-guide-events a{padding:8px 9px}}
        @media(max-width:760px){
          .wf-guide-quick>div,.wf-guide-related>div{grid-template-columns:1fr}
          .wf-guide-actions a{margin:7px 0 0!important;padding:8px 13px!important;font-size:12.5px!important}
          /* v8.14: at phone width the pick grid's number gutter (35px column
             + 11px gap) squeezes the iconic card until the Share button clips.
             The slot is NOT a direct grid child (it lives inside the text
             column's div), so it breaks out with a negative margin equal to
             the gutter; the text above keeps its indent. */
          .wf-guide-card-slot{margin-left:-46px!important}
        }
        ${GUIDE_STANDARD_CSS}
        ${GUIDE_EDITORIAL_CSS}
      `)} />
      {faqLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} /> : null}
      {itemListLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, ...((g.published || g.updated) ? { datePublished: ldDateTime(g.published || g.updated) } : {}), ...(g.updated ? { dateModified: ldDateTime(g.updated) } : {}), ...(articleImage ? { image: articleImage } : {}), author: { "@type": "Person", name: "Gabriel Pereira", url: SITE_URL + "/about" }, publisher: { "@type": "Organization", name: "WAYFIND LLC", logo: { "@type": "ImageObject", url: SITE_URL + "/icon-512.png" } }, mainEntityOfPage: SITE_URL + "/guides/" + params.slug }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "Guides", item: SITE_URL + "/guides" }, { "@type": "ListItem", position: 3, name: g.title, item: SITE_URL + "/guides/" + params.slug }] }) }} />
      {/* ALREADY HAPPENED goes ABOVE the hero: the hero's own dek still reads
          like a plan ("lands on Saturday..."), so on a phone the reader must
          learn it is over before the first scroll (visual review, 2026-09-30). */}
      {past ? <aside aria-label="Past guide" data-guide-past style={{ maxWidth: 860, margin: "0 auto 22px", padding: "16px 18px", border: "1px solid #594332", borderRadius: 12, color: "#D6C8BA", fontSize: 15 }}>
        <strong style={{ color: "#F4DECB" }}>This already happened{guideEndsOn(g) ? <> · ended {endedLabel(guideEndsOn(g))}</> : null}</strong>
        <p style={{ margin: "6px 0 0" }}>This guide is kept as an archive, so its dates, prices and schedules may no longer apply. For what is on now, <a href="/florida-events" style={{ color: "#FDBA74" }}>see upcoming Florida events</a>. <a href="/guides/past" style={{ color: "#FDBA74" }}>More past guides</a>.</p>
      </aside> : null}
      <EditorialStandard
        homeLink={<ReturnToWayfind style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, background: "#161B22", border: "1px solid #21262D", color: "#FF8A3D", fontSize: 13.5, fontWeight: 800, textDecoration: "none" }} />}
        backHref="/guides"
        backLabel="All guides"
        heroSrc={art && art.src ? art.src : ""}
        title={g.title}
        facts={guideEditorialFacts(g)}
        media={<EditorialHeroMedia image={art} />}
        credit={<EditorialHeroCredit image={art} />}
        note="We may earn a commission when you book through partner links. It never changes our rankings."
        primaryAction={dayAction ? <GuideDayAction action={dayAction} slug={params.slug} region={g.region} /> : null}
        quickChoices={chrome.chooseQuickly && quickChoices.length ? (
            <section className="wf-guide-quick" aria-labelledby="guide-quick-title" style={{ margin: 0 }}>
              <h2 id="guide-quick-title">Choose quickly</h2>
              <div>{quickChoices.map((choice) => (
                <a key={choice.href} href={choice.href}><span>{choice.need}</span><strong>{choice.label}</strong></a>
              ))}</div>
            </section>
          ) : null}
        jumpHref={faqJump ? "#" + faqJump.id : "#guide"}
        jumpLabel={faqJump?.label || (params.slug === "fall-events-orlando-2026" ? "Explore the events" : "Explore the guide")}
        introduction={(g.dek || g.description) ? mentioned(g.dek || g.description) : null}
        actions={<ShareButton
          url={shareUrl}
          title={g.title}
          text={g.title}
          tone="dark"
          event="guide_share"
          meta={{ slug: params.slug, region: g.region || null, placement: "hero" }}
        />}
        story={<>
          {g.quickSummary ? (
            <section className="wf-guide-answer" data-q1-answer-box="" aria-label="Quick answer">
              <strong>Quick answer</strong>
              <p>{mentioned(g.quickSummary)}</p>
            </section>
          ) : null}
          {g.teaser && !visitPlan ? (
            <p className="wf-guide-teaser" style={{ margin: "0 0 14px", fontSize: 16.5, lineHeight: 1.5, color: "#FBBF24", fontWeight: 650 }}>
              {mentioned(g.teaser)}
            </p>
          ) : null}
          {visitPlan ? (
            <p className="wf-guide-intro" style={S.p} data-editorial-summary=""><GuideMentionText text={visitPlan.intro} segments={splitMentions(visitPlan.intro, mentions, mentionUsed)} /></p>
          ) : (
            // scripts/guide-seo-audit-lib.mjs pins the plain `<p className="wf-guide-intro" ...>{g.intro}</p>`, so a guide with no verified mentions keeps that exact element.
            mentions.length
              ? <p className="wf-guide-intro" style={S.p} data-editorial-summary=""><GuideMentionText text={g.intro} segments={splitMentions(g.intro, mentions, mentionUsed)} /></p>
              : <p className="wf-guide-intro" style={S.p} data-editorial-summary="">{g.intro}</p>
          )}
          <GuideVisitPlan plan={visitPlan} {...prelinkVisitPlan(visitPlanItems(visitPlan), claimed, mentioned)} />
          {g.companionGuide ? (
            <p style={S.p}>
              For an active indoor plan, see our picks for <a href={g.companionGuide.href} style={S.footerLink}>{g.companionGuide.label}</a>.
            </p>
          ) : null}
          {params.slug === "things-to-do-orlando-not-theme-parks" ? (
            <p style={S.p}>
              Follow the <a href="https://blog.gowayfind.com/orlando-day-itinerary-without-theme-parks" style={S.footerLink}>seven-stop Orlando itinerary</a> for a full day downtown and in Winter Park. If it rains, take the kids to <a href="/guides/orlando-in-the-rain#pick-6" style={S.footerLink}>Orlando Science Center</a>. Set aside a separate day for <a href="#pick-7" style={S.footerLink}>Kennedy Space Center</a>.
            </p>
          ) : null}

        </>}
        where={<><style dangerouslySetInnerHTML={styleHtml(`${WF_PLACE_CARD_CSS}`)} /><EventWhere {...standardWhere} skipPlaceCardCss /></>}
        afterWhere={<section data-editorial-nearby="" aria-label="Before and after">
          <h2>Before and after</h2>
          <p>{eventMap && eventMap.picks && eventMap.picks.length ? NEARBY_ON_MAP : NEARBY_EMPTY}</p>
        </section>}
      >
      <div className="wf-guide-editorial">
      <article id="guide" className="wf-guide-article">
      <SeasonalSearchNav hubs={seasonalHubsForGuide(params.slug)} />
      <div style={S.meta}>By <a href="/about" style={{ color: "#CBD5E1", textDecoration: "none", fontWeight: 700 }}>Gabriel Pereira</a> · {g.published ? <>Published {g.published} · </> : null}Updated {g.updated}</div>
      <GuideFacts facts={g.facts} />
      {g.quickTable && Array.isArray(g.quickTable.columns) && Array.isArray(g.quickTable.rows) && g.quickTable.rows.length ? (
        <section className="wf-guide-qtable-section" aria-labelledby="q1-quick-facts-table">
          <h2 id="q1-quick-facts-table">{g.quickTable.caption}</h2>
          <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
            <table className="wf-guide-qtable" data-q1-table="">
              <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>{g.quickTable.caption}</caption>
              <thead>
                <tr>{g.quickTable.columns.map((col) => <th key={col} scope="col">{col}</th>)}</tr>
              </thead>
              <tbody>
                {g.quickTable.rows.map((row, idx) => (
                  <tr key={row[0] || idx}>
                    {row.map((cell, cIdx) => cIdx === 0 ? <th key={cIdx} scope="row">{cell}</th> : <td key={cIdx}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <GuideReadingNav guide={{ ...g, picks: shippingPicks.map(({ pick }) => pick) }} />
      {chrome.exploreBridge ? <ExploreBridge city={bridgeCity} picks={bridgePicks} entryPage={"/guides/" + params.slug} pageType="guide" /> : null}
      {/* AUDIT F2 (2026-08-02) — guides took ~276 of the 685 visitors across
          the top 25 pages (40%, and a floor, since that list truncates at 25)
          and carried no bookable rail at all. The curated partner inventory
          and the theme-park deals rail mounted only on the intent pages, which
          take single digits each. /guides/things-to-do-orlando-not-theme-parks
          is the site's SECOND most-visited page at 63 visitors, over a market
          holding 193 link-checked Viator products and 10 theme-park deals.

          The intent is derived from what the guide IS, through the same
          guideIntent() classification the primary CTA already uses, mapped in
          lib/railPlacement.js — so a restaurant guide sells food/wine evening
          experiences, and a hotel guide sells nothing here at all because it
          already monetizes through Stay22 on its own links and a second rail
          would compete with the page's converting path.

          Sits BELOW the intro and ABOVE the picks: the guide's own editorial
          earns the reader first. These never enter the guide's ranking, and
          the component carries its own commission disclosure. */}
      {chrome.bookableHighlights && railIntent && bridgeCity && !replacesCityStrip(params.slug) ? (
        <IntentPartnerPick
          city={bridgeCity.name}
          intent={railIntent}
          inventory={[]}
          initialInventory={railSeed}
          lat={bridgeCity.lat}
          lng={bridgeCity.lng}
        />
      ) : null}
      {params.slug === "things-to-do-orlando-not-theme-parks" ? (
        <GuidePickOffer entry={orlandoExactTiqetsEntry()} slug={params.slug} />
      ) : null}
      {/* Make it a full day: 2 to 3 bookable options high on the page (lib/guideBundle.js).
          Same tickets, offers and deals the picks loop and deal block use; editorial guides render nothing. */}
      {chrome.bookableHighlights ? (
        <GuideBundle
          slug={params.slug}
          items={guideBundleItems({
            slug: params.slug,
            picks: shippingPicks.map(({ pick, index }) => ({
              key: index,
              name: pick.name,
              pickId: pick.id,
              ticket: unavailableFor(pick.eventSlug) ? null : guidePickTicket(pick.ticket),
              offerEntry: guidePickOffers(params.slug, pick),
            })),
            deals: chrome.liveDeals ? dealCards : [],
          })}
        />
      ) : null}
      {/* v6.71 — the per-pick link wall is GONE. Each pick used to carry
          "Check tours & tickets" + "Check rates" + "Open in Wayfind"; measured
          dwell here is 0-25s and bounce ~50%, so almost nobody reached the end
          and those who did faced a wall of competing choices (Hick's law). The
          monetized links are consolidated into ONE primary CTA below. "Open in
          Wayfind" STAYS as the non-monetized navigation affordance.
          This deliberately removes live monetized surface area — the bet is
          instrumented in GuideConversion so it is falsifiable within a week. */}
      {/* ── RIGHT NOW ─────────────────────────────────────────────────────
          Server-rendered, so it is in the HTML Google indexes — a page whose
          ranked block genuinely differs by hour and weather, which a static
          listicle cannot fake and a competitor cannot scrape once and cache.
          Renders NOTHING when we have no weather or nothing true to say. */}
      {chrome.liveNow && nowHeadline && nowExplainer ? (
        <section className="wf-guide-now" aria-label="These conditions">
          <div className="wf-guide-now-head">{nowHeadline}</div>
          <p className="wf-guide-now-why">{nowExplainer}</p>
          {nowResult.mode === "gated" && nowResult.kept.length ? (
            <ol className="wf-guide-now-list">
              {nowResult.kept.slice(0, 5).map((pk, i) => (
                <li key={i}><a href={appUrl(pk.appQuery || pk.name, pk)}>{pk.name}</a></li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}
      {/* TIER 3 — live inventory. The guide has no answer and no sibling; the
          PRODUCT does. Real ranked places, classified by venueLean on Google
          TYPES (reliable, unlike prose), so this scales to every guide and
          every future city with no editorial work. */}
      {chrome.liveNow && liveIndoor.length ? (
        <section className="wf-guide-now wf-guide-now-live" aria-label="Open in these conditions">
          <div className="wf-guide-now-head">Better for these conditions</div>
          <p className="wf-guide-now-why">
            {nowCtx.reason.charAt(0).toUpperCase() + nowCtx.reason.slice(1)} — and this guide is mostly outdoors.
            {" "}These are indoor and highly rated near {g.region}.
          </p>
          <ol className="wf-guide-now-list">
            {liveIndoor.map((p, i) => (
              <li key={i}><a href={appUrl(p.name, { placeId: p.id, near: g.region, city: g.region })}>{p.name}</a>{p.rating ? <span> — {p.rating}★</span> : null}</li>
            ))}
          </ol>
        </section>
      ) : null}
      {/* THE HANDOFF. This guide cannot answer today's conditions — say so, and
          point at the sibling that can. Strictly more useful than a generic
          "Open in Wayfind", and it is chosen from the indoor data, not a
          hardcoded pairing. Absent when no sibling qualifies. */}
      {chrome.liveNow && sibling ? (
        <section className="wf-guide-now wf-guide-now-handoff" aria-label="Better for these conditions">
          <p className="wf-guide-now-why">
            {nowCtx.reason.charAt(0).toUpperCase() + nowCtx.reason.slice(1)} — and most of this guide is outdoors.
            {" "}<a href={"/guides/" + sibling.slug}>{sibling.title}</a> has {sibling.indoor} picks that work in these conditions.
          </p>
        </section>
      ) : null}
      {/* MAP EXPLORER (2026-09-22) — config-driven opt-in, generalized from
          the Florida Fall Guide's bespoke map+house-card-rail+filters UI
          (sol/fall-guide-house-cards-map, #1413). Any guide whose data
          (lib/guides.js) sets `mapExplorer: {spots:[...]}` with >=3 mappable
          places gets the shared Apple Map + RailCard rail + category filters
          with NO bespoke per-guide component — GuideMapExplorer itself
          no-ops below 3 spots, so this is safe to render unconditionally. */}
      {mapExplorerSpots ? (
        <GuideMapExplorer
          spots={mapExplorerSpots}
          filters={g.mapExplorer.filters || null}
          kicker={g.mapExplorer.kicker}
          heading={g.mapExplorer.heading}
          description={g.mapExplorer.description}
          proof={g.mapExplorer.proof}
          note={g.mapExplorer.note}
          accent={g.mapExplorer.accent}
          railIdPrefix={params.slug}
        />
      ) : null}
      {dayAction?.href === "#guide-plan-options" ? <div id="guide-plan-options" style={{ scrollMarginTop: 16 }} /> : null}
      {shippingPicks.map(({ pick, index: i }, visibleIndex) => {
        const arrival = visitPlan?.stops.find((stop) => stop.officialEntrance && stop.name === pick.name);
        const resolved = pickPlaces[i];
        const noSale = unavailableFor(pick.eventSlug);
        const ticket = noSale ? null : guidePickTicket(pick.ticket);
        const relatedGuide = pick.relatedGuide;
        // Decided now, in reading order, before this pick's blurb and tip claim anything.
        const headingHref = pick.placeId ? null : claimed(pick.name);
        // One editorial photograph per recommendation. Curated images win;
        // otherwise use the same venue-owned source as discovery cards.
        const pickImage = curatedPickImages[i] || editorialImages.get(pickPlaceIds[i]);
        return (
          <section key={i} id={"pick-" + (visibleIndex + 1)} className="wf-guide-pick">
            <div className="wf-guide-number">{String(visibleIndex + 1).padStart(2, "0")}</div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "1.4px", textTransform: "uppercase", color: "#F97316" }}>{pick.eyebrow || (i === 0 ? "The essential" : "The local edit")}</div>
              <h2 style={{ ...S.h2, marginTop: 5, fontFamily: "var(--wf-display)", fontSize: 28 }}>{pick.placeId ? <a href={guidePlacePath(pick.placeId)} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 4 }}>{pick.name}</a> : (headingHref ? <a href={headingHref} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 4 }}>{pick.name}</a> : pick.name)}</h2>
              <GuidePickWhere where={arrival ? { address: arrival.address, mapsUrl: arrival.source } : guidePickWhere(pick, params.slug)} />
              {neutralPickFigures[i] ? <GuideNeutralFigure name={pick.name} className="wf-guide-pick-figure" /> : null}
              {pickImage ? (
                <GuideFigure role="pick" image={pickImage} fallbackImage={fallbackPickImages[i]} className="wf-guide-pick-figure" />
              ) : null}
              {/* scripts/test-guide-editorial-photos.mjs pins the plain `<p style={S.p}>{pick.blurb}</p>` that follows the photo, so a guide with no verified mentions keeps that exact element. */}
              {mentions.length ? <p style={S.p}>{mentioned(pick.blurb)}</p> : <p style={S.p}>{pick.blurb}</p>}
              {relatedGuide?.label && liveGuides[relatedGuide.slug] ? (
                <p style={S.p}><a href={seoRedirectDestination("/guides/" + relatedGuide.slug) || ("/guides/" + encodeURIComponent(relatedGuide.slug))} style={S.footerLink}>{relatedGuide.label}</a></p>
              ) : null}
              {(() => {
                const facts = guidePickFacts(pick, g);
                return facts.length ? (
                  <dl className="wf-guide-pick-facts" style={S.facts} aria-label={"Planning facts for " + pick.name}>
                    {facts.map((f) => (
                      <div key={f.label} style={{ display: "flex", alignItems: "baseline" }}>
                        <dt style={S.factLabel}>{f.label}</dt>
                        <dd style={{ margin: 0 }}><span style={S.factValue}>{f.value}</span></dd>
                      </div>
                    ))}
                  </dl>
                ) : null;
              })()}
              {pick.tip ? (
                <p className="wf-guide-tip" style={S.tip}>
                  Insider note — {mentioned(pick.tip)}
                  {pick.tipLink ? <>{" "}<a href={pick.tipLink.href} style={S.footerLink}>{pick.tipLink.label}</a></> : null}
                </p>
              ) : null}
              {/* guide-inline-book-v1 (lib/guideInlineBook.js): client-only
                  treatment; the server HTML and the control arm are unchanged. */}
              {inlineBookConfig(params.slug, i) && !replacesCityStrip(params.slug) ? <GuidePickDecision slug={params.slug} pickIndex={i} /> : null}
              {/* Focused offers attach by the pick's stable id, never its number. */}
              <GuidePickOffer entry={guidePickOffers(params.slug, pick)} slug={params.slug} />
              {pickDeals[i] && !dealCardIds.has(pickDeals[i].id) ? <PlaceDealOffer deal={pickDeals[i]} /> : null}
              <div className="wf-guide-actions">
                {pick.placeId ? <a href={guidePlacePath(pick.placeId)} style={{ ...S.btnGhost, marginLeft: 0 }}>Open place</a> : null}
                {(pick.appQuery !== null) ? <a href={appUrl(pick.appQuery || pick.name, pick)} style={{ ...S.btnGhost, marginLeft: 0 }}>Explore this place</a> : null}
                {noSale ? <a href={unavailableDestination(noSale)} style={{ ...S.btnGhost, marginLeft: 0 }} data-wf-unavailable={noSale.kind}>{noSale.kind === "sold_out" ? "Sold out: see dates and alternatives" : "Not on sale: see details"}</a> : pick.eventSlug ? <a href={"/florida-events/" + encodeURIComponent(pick.eventSlug)} style={{ ...S.btnGhost, marginLeft: 0 }}>Dates, tickets &amp; verdict</a> : null}
                {ticket ? (
                  <a
                    href={ticket.href}
                    style={{ ...S.btnGhost, marginLeft: 0 }}
                    {...(ticket.affiliate
                      ? { rel: "sponsored noreferrer" }
                      : { target: "_blank", rel: "noopener noreferrer" })}
                  >
                    {ticket.label}
                  </a>
                ) : null}
              </div>
            </div>
            {placeRail.insertAfterPick === pick.name && placeRail.places.length ? (
              <div className="wf-guide-place-rail" style={{ gridColumn: "1 / -1" }}>
                <div className="wf-guide-place-rail-head">
                  <p className="wf-guide-place-rail-kicker" id="guide-place-rail-title">{placeRail.title}</p>
                  {placeRail.subtitle ? <p className="wf-guide-place-rail-sub">{placeRail.subtitle}</p> : null}
                  {placeRail.secondary ? <p className="wf-guide-place-rail-secondary"><a href={placeRail.secondaryHref || "/"}>{placeRail.secondary}</a></p> : null}
                </div>
                {placeRail.markets.map((market) => (
                  <div key={market.id}>
                    <p className="wf-guide-place-rail-market">{market.label}</p>
                    <ol className="wf-guide-photo-list">
                      {market.places.map((place) => (
                        <li key={place.id}>
                          <h3><a href={guidePlacePath(place.id)}>{place.name}</a></h3>
                          <GuidePickWhere where={guidePickWhere({ name: place.name, placeId: place.id }, params.slug)} />
                          <GuideFigure role="pick" image={editorialImages.get(place.id)} />
                          {railDeals.get(place.id) ? <PlaceDealOffer deal={railDeals.get(place.id)} /> : null}
                          <a className="wf-guide-photo-link" href={guidePlacePath(place.id)}>Explore {place.name}</a>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
      {chrome.liveDeals && dealCards.length ? (
        <GuideDealCards slug={params.slug} region={g.region || "Orlando"} deals={dealCards} />
      ) : null}
      {/* 2026-11-25 (owner): the busiest guides point to the Christmas hub and
          its overview pages while the season runs; Christmas guides already do. */}
      {g.cluster !== "christmas-florida-2026" && !seasonalHubsForGuide(params.slug).some((h) => h.slug === "christmas-in-florida")
        ? <ChristmasSeasonLinks place={g.region || ""} /> : null}
      {g.faq && g.faq.length ? (
        <section className="wf-guide-faq" id={g.faqNavigation?.id}>
          <h2 style={S.h2}>{g.faqNavigation?.heading || "Good to know"}</h2>
          {g.faq.map((f) => (
            <div key={f.q}>
              <p style={S.faqQ}>{f.q}</p>
              <p style={S.faqA}>{mentioned(f.a)}</p>
              {f.link && (!f.link.through || today <= f.link.through) ? <p><a href={f.link.href} style={S.footerLink}>{f.link.label}</a></p> : null}
            </div>
          ))}
        </section>
      ) : null}
      <GuideStays slug={params.slug} />
      {eventLinks.length || eventLinkCfg?.seeAll ? (
        <section className="wf-guide-related wf-guide-events" aria-labelledby="guide-events-title" data-wf-guide-event-links={eventLinks.length}>
          <h2 id="guide-events-title">{eventLinkCfg.heading}</h2>
          {eventLinkCfg.lede ? <p className="wf-guide-events-lede">{eventLinkCfg.lede}</p> : null}
          {eventLinks.length ? <div>{eventLinks.map((ev) => <a key={ev.slug} href={ev.href}><span>{[ev.when, ev.city].filter(Boolean).join(" · ")}{ev.soldOut ? " · Sold out" : ""}</span><strong>{ev.name}</strong></a>)}</div> : null}
          {eventLinkCfg.seeAll ? <p className="wf-guide-events-all"><a href={eventLinkCfg.seeAll.href} data-wf-guide-topic-link>{eventLinkCfg.seeAll.label}</a></p> : null}
        </section>
      ) : null}
      {tripLinks.length ? (
        <aside className="wf-guide-related wf-guide-trip" aria-labelledby="guide-trip-title">
          <h2 id="guide-trip-title">Plan the rest of the trip</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {tripLinks.map((l) => (
              <li key={l.to} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <a href={l.to} style={{ display: "flex", alignItems: "center", minHeight: 44, padding: 0, border: 0, background: "none", color: "#fbbf24", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>{l.anchor}</a>
                <span style={{ fontSize: 13, lineHeight: 1.4, color: "#94a3b8" }}>{l.reason}</span>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
      {Array.isArray(g.q1CrossLinks) && g.q1CrossLinks.length ? (
        <aside className="wf-guide-related" data-q1-cross-links="" aria-labelledby="q1-cross-links-title">
          <h2 id="q1-cross-links-title">Plan more Florida winter and spring trips</h2>
          <div>{g.q1CrossLinks.map((link) => <a key={link.href} href={link.href}><strong>{link.label}</strong></a>)}</div>
        </aside>
      ) : null}
      {contextLinks.length ? (
        <aside className="wf-guide-related" aria-labelledby="guide-related-title">
          <h2 id="guide-related-title">Compare another plan</h2>
          <div>{contextLinks.map((link) => <a key={link.slug} href={link.href || `/guides/${link.slug}`}>{link.note ? <span>{link.note}</span> : null}<strong>{link.title}</strong></a>)}</div>
        </aside>
      ) : null}
      {/* ONE monetized CTA + ONE continue card + the save prompt. The old
          four-link "More Wayfind guides" list was itself a choice wall; the
          continue card inside GuideConversion replaces it with a single
          same-region next step. */}
      <GuideConversion
        slug={params.slug}
        region={g.region || "Orlando"}
        cta={primaryCta}
        fallbackNote={faqJump ? faqJump.fallbackNote || "The event links above have the current schedule and registration details for each celebration." : undefined}
        primaryPromoted={dayAction?.promoted === true}
        next={chrome.keepExploring ? continueTo : null}
        social={social}
        socialStatus={socialStatus}
        vacationRental={vacationRental}
      />
      {/* Email capture (2026-08-07): guides are ~46% of external entries with a
          2.2% D+1 return — an owned channel is the only realistic comeback
          path for a trip planner reading weeks ahead. Sits after the
          conversion block so the monetized CTA keeps first position. */}
      {/* citySlug MUST be a real LANDING_CITIES key. bridgeSlug is just the
          guide's region lowercased, and plenty of regions are not landing
          cities — "Crystal River" produced /things-to-do/crystal-river, which
          answers 200 with a "Not found" body: a soft-404, the exact shape
          scripts/check-rail-routes.mjs exists to forbid. Passing null omits
          segmented hrefs rather than inventing Sarasota. */}
      {/* The ranked lists for this guide's town, when it is an evergreen landing
          town (Naples, St. Petersburg, St. Augustine guides). Published pairs
          only — evergreenLinksForTown() goes through landingPair(). */}
      {chrome.keepExploring && evergreenLinksForTown(g.region).length ? (
        <nav aria-label={`Ranked lists for ${g.region}`} style={{ margin: "22px 0 4px" }}>
          <h2 style={{ fontSize: 19, fontWeight: 800, margin: "0 0 8px", color: "#F8FAFC" }}>Ranked lists for {g.region}</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: "8px 18px" }}>
            {evergreenLinksForTown(g.region).map((l) => (
              <li key={l.href}><a href={l.href} style={{ color: "#F97316", fontWeight: 700, textDecoration: "none" }}>{l.label}</a></li>
            ))}
          </ul>
        </nav>
      ) : null}
      {chrome.keepExploring ? (
      <DiscoveryPaths
        region={g.region === "Orlando" ? "orlando" : "fl"}
        citySlug={bridgeCity ? bridgeSlug : null}
        cityLabel={bridgeCity ? bridgeCity.name : ""}
      />
      ) : null}
      {/* v8.23 — THE SECOND SHARE, and the one that will do the work. The hero
          control catches a reader who already knew they wanted to send this;
          this one catches the far larger group who only know it after reading.
          It sits AFTER GuideConversion so the monetized CTA keeps first
          position — the rule the email capture below already follows. */}
      <section style={{ margin: "26px 0 4px", padding: "18px 20px", borderRadius: 16, background: "#0E1520", border: "1px solid #1F2A3A" }}>
        <p style={{ margin: "0 0 12px", fontSize: 15.5, lineHeight: 1.5, color: "#CBD5E1" }}>
          Know someone planning this too? Send them the guide.
        </p>
        <ShareButton
          url={shareUrl}
          title={g.title}
          text={g.title}
          label="Share this guide"
          tone="solid"
          event="guide_share"
          meta={{ slug: params.slug, region: g.region || null, placement: "article_end" }}
        />
      </section>
      {/* The weekly email (owner 2026-12-04): one list for the whole site.
          The old guide-only capture fed a separate table nobody mailed weekly
          (1 signup since August). The area preselects when the guide's
          region maps to one; statewide guides let the reader pick. */}
      <NewsletterSignup source="guide" region={regionForCity(String(g.region || "").trim().toLowerCase().replace(/\s+/g, "-"))} back={`/guides/${params.slug}`} style={{ padding: 0, margin: "26px 0 0", maxWidth: "none" }} />
      </article>
      </div>
    </EditorialStandard>
    </>
  );
}
