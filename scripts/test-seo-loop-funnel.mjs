#!/usr/bin/env node
// scripts/test-seo-loop-funnel.mjs — hermetic regression guard for the GoWayFind
// SEO /loop conversion-leak elimination & attribution health fixes:
//   1. Verified hotels opened via /?place= (empty locName, postalCity only)
//      resolve Check rates (/api/hotels/go) instead of falling to lodging_no_link;
//      sparse places with no maps URL fall back to Add to my trip (never href="#");
//      Detail.js places the action dock above the 7-day hours table for mobile 390x844
//      discoverability while keeping Feedback before dock and Game Plan right after.
//   2. app/home.js stops widening on fetchErrs > 0, never mutates searchRadius
//      on 0-result widens (eliminating the 2x places_none loop), surfaces retryable
//      err UX when swallowed fetch errors occur, and provides 44px recovery actions.
//   3. lib/placePage.js renders a flex-wrapped 44px action bar with Directions,
//      Save to trip (/?place=<id>&action=save), and Official site (when open & not
//      bookable), suppressing active trip invites on closed places.
//   4. /api/cron/affiliate-sales exposes missing_env + detailed pulse without
//      faking credentials, and /api/cron/travelpayouts-attribution distinguishes
//      reconciled booking counts from short-link provisioning counts in wf_job_pulse.
//
// Hermetic: zero live network calls, zero production writes.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

process.env.WF_SUPPRESS_ANALYTICS = "1";
const SB = "https://funnel-loop-fixture.supabase.co";
process.env.SUPABASE_URL = SB;
process.env.NEXT_PUBLIC_SUPABASE_URL = SB;
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service-key";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-anon-key";
process.env.CRON_SECRET = "fixture-cron-secret";
process.env.TRAVELPAYOUTS_TOKEN = "fixture-tp-token";
for (const k of ["CJ_API_TOKEN", "CJ_PERSONAL_ACCESS_TOKEN", "CJ_PUBLISHER_COMPANY_ID", "IMPACT_ACCOUNT_SID", "IMPACT_AUTH_TOKEN"]) {
  delete process.env[k];
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else {
    fail += 1;
    console.error("  FAIL: " + msg);
  }
};

// ── 1. Detail.js CTA resolution, verified-hotel lodging_no_link fix, and mobile dock order ──
{
  const { resolveDetailCta, primaryCtaGap, CTA_GAP_REASONS, DETAIL_CTA_TYPES } = await import("../lib/detailCta.js");
  const { placeCity } = await import("../lib/placeCity.js");

  // Production-verified hotels that hit lodging_no_link when opened via /?place= with empty locName
  const verifiedHotels = [
    {
      id: "ChIJx0AED5222YgRnR0KdP4FJ0I",
      name: "JW Marriott Marquis Miami",
      category: "hotels",
      primaryType: "hotel",
      types: ["hotel", "lodging", "point_of_interest"],
      postalCity: "Miami",
      lat: 25.7704,
      lng: -80.1892,
    },
    {
      id: "ChIJMdTE7yAf24gRwuFSZ2wo87w",
      name: "LaPlaya Beach & Golf Resort",
      category: "hotels",
      primaryType: "resort_hotel",
      types: ["resort_hotel", "hotel", "lodging", "point_of_interest"],
      locality: "Naples",
      lat: 26.2654,
      lng: -81.8256,
    },
  ];

  for (const h of verifiedHotels) {
    // Red-proof control: bare hotel with no address/city and empty locName triggers lodging_no_link
    const rawCta = resolveDetailCta({ detail: h, kind: "hotel", viaTours: {}, locName: "", offers: {}, openState: true });
    ok(primaryCtaGap({ detail: h, primaryCta: rawCta }) === CTA_GAP_REASONS.lodgingNoLink,
      `${h.name}: control confirms unhydrated postalCity + empty locName causes lodging_no_link`);

    // Exact hydration shipped in Detail.js: placeCity -> ctaCity -> ctaDetail + ctaLocName
    const ctaCity = placeCity(h) || "";
    const ctaDetail = { ...h, city: ctaCity };
    const fixedCta = resolveDetailCta({ detail: ctaDetail, kind: "hotel", viaTours: {}, locName: ctaCity, offers: {}, openState: true });
    ok(fixedCta.type === DETAIL_CTA_TYPES.rates && fixedCta.monetized === true && /^\/api\/hotels\/go\?/.test(fixedCta.href),
      `${h.name}: hydrated ctaDetail + ctaCity resolves Check rates via /api/hotels/go`);
    ok(primaryCtaGap({ detail: ctaDetail, primaryCta: fixedCta }) === null,
      `${h.name}: hydrated verified hotel produces zero lodging_no_link gap`);
  }

  // Real SSR render of DetailSheet via loadComponent
  const detailMod = await loadComponent(path.join(ROOT, "app/components/sheets/Detail.js"), ROOT);
  const DetailSheet = detailMod.default;
  const baseCtx = (detail, extra = {}) => ({
    detail,
    setDetail: () => {},
    detailExtra: null,
    setLightbox: () => {},
    reviewsOpen: false,
    setReviewsOpen: () => {},
    venueEvents: null,
    venueEventsLoading: false,
    venueEventsOpen: false,
    setVenueEventsOpen: () => {},
    videos: null,
    videosLoading: false,
    beachCond: null,
    beachCondLoading: false,
    insight: null,
    insightLoading: false,
    insightFull: null,
    insightFullLoading: false,
    showMore: false,
    viaTours: {},
    debugOn: false,
    placeComments: [],
    setPlaceComments: () => {},
    commentType: "Tip",
    setCommentType: () => {},
    placePosts: [],
    setPlacePosts: () => {},
    confirmDel: null,
    setConfirmDel: () => {},
    taInfo: {},
    insider: {},
    detailContext: null,
    myVotes: {},
    communityVotes: {},
    galleryRef: { current: null },
    noteRef: { current: null },
    scrollGallery: () => {},
    loadFullInsight: () => {},
    addReservation: () => {},
    handleVote: () => {},
    loadVenueEvents: () => {},
    placeShareUrl: () => "https://www.gowayfind.com/places/test",
    FeaturedTag: () => null,
    curatedNote: () => null,
    curatedFor: () => null,
    wayfindNotes: () => null,
    betterAlternatives: () => [],
    similarPlaces: () => [],
    relatedPicks: () => [],
    detailGuides: [],
    placeKind: (p) => (p && p.category === "hotels" ? "hotel" : "restaurant"),
    isBeach: () => false,
    suggested: [],
    places: [],
    offers: {},
    locName: "",
    blurbs: {},
    blurbLine: () => "",
    liked: {},
    disliked: {},
    user: null,
    authReady: true,
    sheetDragStart: () => {},
    sheetDragMove: () => {},
    sheetDragEnd: () => {},
    quickSaveFavorite: () => {},
    isSaved: () => false,
    toggleLike: () => {},
    toggleDislike: () => {},
    addShared: () => {},
    giveawayMark: () => {},
    logEvent: () => {},
    openExternal: () => {},
    openCuisine: () => {},
    openExperience: () => {},
    openDetail: () => {},
    setAuthOpen: () => {},
    ticketUrl: () => null,
    formatEventDate: () => ({}),
    shareLink: () => {},
    showToast: () => {},
    dedupePlaces: (a) => a || [],
    primaryCategory: (p) => (p && p.category === "hotels" ? "Hotels" : "Food"),
    experienceBadges: () => [],
    Critter: () => null,
    FallbackImg: () => null,
    liveOpen: () => true,
    weather: null,
    isSharedPlaceArrival: false,
    isOnTrip: () => false,
    addToItinerary: () => {},
    BUILD_ID: "test",
    ...extra,
  });

  // Render verified hotel with empty locName and postalCity only
  const hotelHtml = renderToStaticMarkup(createElement(DetailSheet, {
    ctx: baseCtx(verifiedHotels[0]),
  }));
  ok(hotelHtml.includes("/api/hotels/go?") && hotelHtml.includes("Check rates"),
    "DetailSheet renders tracked /api/hotels/go Check rates CTA for verified hotel opened with empty locName");
  ok(hotelHtml.includes("data-detail-directions") && hotelHtml.includes("data-add-to-trip"),
    "DetailSheet renders visible Directions and Add to my trip affordances on verified hotel");

  // Render place with full 7-day hours: action dock must appear BEFORE 7-day hours table
  const restaurantWithHours = {
    id: "ChIJrestaurantHours1234567890",
    name: "Bayfront Oyster House",
    category: "food",
    types: ["restaurant", "food"],
    postalCity: "Sarasota",
    address: "100 Bayfront Dr, Sarasota, FL 34236",
    lat: 27.3364,
    lng: -82.5307,
    rating: 4.6,
    reviews: 820,
    oh: {
      weekdayDescriptions: [
        "Monday: 11:00 AM – 10:00 PM",
        "Tuesday: 11:00 AM – 10:00 PM",
        "Wednesday: 11:00 AM – 10:00 PM",
        "Thursday: 11:00 AM – 10:00 PM",
        "Friday: 11:00 AM – 11:00 PM",
        "Saturday: 11:00 AM – 11:00 PM",
        "Sunday: 11:00 AM – 9:00 PM",
      ],
    },
  };
  const restHtml = renderToStaticMarkup(createElement(DetailSheet, {
    ctx: baseCtx(restaurantWithHours),
  }));
  const idxFb = restHtml.indexOf("data-detail-feedback");
  const idxDock = restHtml.indexOf("data-detail-secondary-actions");
  const idxHours = restHtml.indexOf("data-detail-hours");
  ok(idxFb > 0 && idxDock > idxFb, "DetailSheet keeps Feedback above action dock");
  ok(idxHours > idxDock, "DetailSheet places 7-day hours panel BELOW action dock so primary CTA + Save stay above the fold on 390x844 mobile");

  // Render sparse place with NO maps destination: must never emit dead href="#"
  const sparseNoMaps = {
    id: "sparse_local",
    name: "",
    category: "food",
    types: ["restaurant"],
  };
  const sparseHtml = renderToStaticMarkup(createElement(DetailSheet, {
    ctx: baseCtx(sparseNoMaps),
  }));
  ok(sparseHtml.includes('data-primary-plan-fallback="1"') && !sparseHtml.includes('href="#"'),
    "PrimaryActionButton falls back cleanly to Add to my trip button instead of dead href=\"#\" when maps URL is absent");

  // Detail.js websiteCandidate checks detail.website/websiteUri while preserving /api/outbound/verdict
  const detailSrc = readFileSync(path.join(ROOT, "app/components/sheets/Detail.js"), "utf8");
  ok(/detail && \(detail\.website \|\| detail\.websiteUri\)/.test(detailSrc) && detailSrc.includes('fetch("/api/outbound/verdict"'),
    "Detail.js websiteCandidate accepts detail.website/websiteUri and keeps /api/outbound/verdict safety gate");
}

// ── 2. app/home.js places_none storm prevention, double-fire guard, and recovery UX ──
{
  const homeSrc = readFileSync(path.join(ROOT, "app/home.js"), "utf8");
  const idxLadder = homeSrc.indexOf("for (const _m of RADIUS_LADDER_M)");
  const idxAfterLadder = homeSrc.indexOf('logEvent("places_none"', idxLadder);
  ok(idxLadder > 0 && idxAfterLadder > idxLadder, "located places_none adaptive radius block in app/home.js");
  const block = homeSrc.slice(idxLadder, idxAfterLadder + 2200);
  ok(/if \(_fetchErrs > 0 && \(!results \|\| results\.length === 0\)\) break;/.test(block),
    "adaptive radius ladder stops immediately on fetchErrs > 0 instead of hammering failing API 4x");
  ok(/if \(!cancelled && _usedM > _startM && results && results\.length > 0\)/.test(block),
    "setSearchRadius(_usedM) only runs when widening actually found places (prevents 2x places_none loop)");
  ok(/if \(\(!results \|\| results\.length === 0\) && _fetchErrs > 0 && !_gap\)\s*\{\s*setErr\(/.test(block),
    "swallowed fetch errors surface retryable err state instead of silent empty state");
  ok(/data-feed-recovery=\{err \? "retry" : "empty"\}/.test(homeSrc) && /data-feed-recovery="empty"/.test(homeSrc),
    "home browse & explore empty states render explicit recovery UX (Retry / Reset filters / Widen)");
}

// ── 3. lib/placePage.js mobile action bar, Save to trip, Directions, and Official site ──
{
  const placePageAbs = path.join(ROOT, "lib/placePage.js");
  const placePageSrc = readFileSync(placePageAbs, "utf8");
  const fixtures = {
    ChIJopenNonBookable: {
      id: "ChIJopenNonBookable",
      name: "Lummus Park",
      category: "Parks",
      address: "1130 Ocean Dr, Miami Beach, FL 33139",
      lat: 25.7806,
      lng: -80.1300,
      website: "https://www.miamibeachfl.gov/lummus-park",
      hours: [],
    },
    ChIJtempClosed: {
      id: "ChIJtempClosed",
      name: "Seasonal Pier Cafe",
      category: "Food",
      address: "1 Pier Way, Sarasota, FL 34236",
      lat: 27.336,
      lng: -82.545,
      website: "https://piercafe.example.com",
      businessStatus: "CLOSED_TEMPORARILY",
      hours: [],
    },
    ChIJpermClosed: {
      id: "ChIJpermClosed",
      name: "Old Closed Diner",
      category: "Food",
      businessStatus: "CLOSED_PERMANENTLY",
      hours: [],
    },
  };
  const placePageMod = await loadComponent(placePageAbs, ROOT, {
    sourceOverrides: new Map([[
      placePageAbs,
      placePageSrc
        .replace(/import\s*\{\s*notFound\s*\}\s*from\s*["']next\/navigation["'];?/, 'const notFound = () => { throw new Error("NOT_FOUND"); };')
        .replace(
          /import\s*\{\s*loadPlace,\s*placePagePartner,\s*placeCity,\s*isIndexable\s*\}\s*from\s*["']\.\/placeData["'];?/,
          `const __FIXTURES = ${JSON.stringify(fixtures)};
           const loadPlace = async (id) => __FIXTURES[id] || null;
           const placePagePartner = () => null;
           const placeCity = (p) => (p && p.address && p.address.includes("Miami Beach") ? "Miami Beach" : "Sarasota");
           const isIndexable = () => true;`,
        )
        .replace(/export\s*\{\s*placePageMetadata,\s*placesIndexMetadata,\s*loadPlace\s*\}\s*from\s*["']\.\/placeData["'];?/, ""),
    ]]),
  });

  const openHtml = renderToStaticMarkup(await placePageMod.PlacePage({ id: "ChIJopenNonBookable" }));
  ok(openHtml.includes("data-place-actions") && /display:flex;flex-wrap:wrap;gap:10px/.test(openHtml),
    "PlacePage renders flex-wrapped action bar with 10px gap");
  ok(openHtml.includes("data-place-directions") && openHtml.includes("Directions ↗"),
    "PlacePage renders accessible Directions link");
  ok(openHtml.includes("data-place-save") && openHtml.includes("/?place=ChIJopenNonBookable&amp;action=save"),
    "PlacePage wires Save to trip through the crawler-safe /?place=<id>&action=save deep link");
  ok(openHtml.includes("data-place-website") && openHtml.includes("Official site ↗"),
    "PlacePage surfaces Official site in the top action bar when open, non-bookable, and website exists");
  ok(openHtml.includes("min-height:44px"), "PlacePage action links enforce 44px minimum touch target");

  const tempHtml = renderToStaticMarkup(await placePageMod.PlacePage({ id: "ChIJtempClosed" }));
  ok(!tempHtml.includes("data-place-save") && !tempHtml.includes("data-place-website"),
    "PlacePage omits Save to trip and Official site action buttons when CLOSED_TEMPORARILY");

  const permHtml = renderToStaticMarkup(await placePageMod.PlacePage({ id: "ChIJpermClosed" }));
  ok(permHtml.includes("Permanently closed") && !permHtml.includes("data-place-save") && !permHtml.includes("data-place-directions"),
    "PlacePage emits zero trip/directions/save actions when CLOSED_PERMANENTLY");
}

// ── 4. Cron attribution observability: affiliate-sales + travelpayouts-attribution ──
{
  const { GET: affiliateSalesGET } = await import("../app/api/cron/affiliate-sales/route.js");
  const { GET: tpAttrGET } = await import("../app/api/cron/travelpayouts-attribution/route.js");
  const { tpProvisionCandidates } = await import("../lib/travelpayoutsProvisioning.js");

  const originalFetch = globalThis.fetch;
  try {
    // 4a. affiliate-sales with missing credentials reports exact missing_env & detailed pulse
    const affPulses = [];
    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (u.startsWith(SB + "/rest/v1/wf_job_pulse")) {
        affPulses.push(JSON.parse(init.body));
        return new Response(null, { status: 201 });
      }
      throw new Error("unexpected fetch in affiliate-sales fixture: " + u);
    };
    const affRes = await affiliateSalesGET(new Request("https://wayfind.test/api/cron/affiliate-sales", {
      headers: { authorization: "Bearer fixture-cron-secret" },
    }));
    const affBody = await affRes.json();
    ok(affRes.status === 200 && affBody.configured === false, "affiliate-sales stays truthful when unconfigured");
    ok(Array.isArray(affBody.missing_env)
      && affBody.missing_env.includes("CJ_PUBLISHER_COMPANY_ID")
      && affBody.missing_env.includes("IMPACT_ACCOUNT_SID")
      && affBody.missing_env.includes("IMPACT_AUTH_TOKEN"),
      "affiliate-sales exposes exact missing_env prerequisite list");
    ok(affBody.pulse && affBody.pulse.ok === true && affPulses.length === 1,
      "affiliate-sales returns detailed pulse outcome and records wf_job_pulse");

    // 4b. travelpayouts-attribution with 0 bookings + 1 provisioned link (reproduces 2026-12-08 pulse ambiguity)
    const candidates = tpProvisionCandidates();
    assert.ok(candidates.length >= 2, "registry has Travelpayouts provisioning candidates");
    const existingLinks = candidates.slice(1).map((c, i) => ({ ...c, enabled: true, short_url: `https://tp.st/exist_${i}` }));
    const missingCandidate = candidates[0];
    const tpPulses = [];
    globalThis.fetch = async (url, init = {}) => {
      const parsed = new URL(url);
      if (parsed.pathname === "/rest/v1/wf_tp_links" && (!init.method || init.method === "GET")) {
        return Response.json(existingLinks);
      }
      if (parsed.pathname === "/rest/v1/wf_tp_links" && init.method === "POST") {
        return new Response(null, { status: 201 });
      }
      if (parsed.hostname === "api.travelpayouts.com" && parsed.pathname === "/links/v1/create") {
        const reqBody = JSON.parse(init.body);
        return Response.json({
          code: "success",
          result: {
            marker: reqBody.marker,
            trs: reqBody.trs,
            shorten: true,
            links: reqBody.links.map((l) => ({
              url: l.url,
              code: "success",
              partner_url: "https://tiqets.tpx.lu/newlink1",
            })),
          },
        });
      }
      if (parsed.pathname === "/rest/v1/wf_tp_clicks") {
        return Response.json([{ clicked_at: "2026-12-01T00:00:00Z" }]);
      }
      if (parsed.hostname === "api.travelpayouts.com" && parsed.pathname === "/statistics/v1/execute_query") {
        const reqBody = JSON.parse(init.body);
        return Response.json({
          success: true,
          fields: reqBody.fields,
          offset: reqBody.offset,
          limit: reqBody.limit,
          total_rows: 0,
          results: [],
        });
      }
      if (parsed.pathname === "/rest/v1/wf_job_pulse") {
        tpPulses.push(JSON.parse(init.body));
        return new Response(null, { status: 201 });
      }
      throw new Error("unexpected fetch in travelpayouts fixture: " + url);
    };
    const tpRes = await tpAttrGET(new Request("https://wayfind.test/api/cron/travelpayouts-attribution", {
      headers: { authorization: "Bearer fixture-cron-secret" },
    }));
    const tpBody = await tpRes.json();
    ok(tpRes.status === 200 && tpBody.ok === true && tpBody.from === "2026-12-01T00:00:00.000Z",
      "travelpayouts-attribution returns ok + explicit earliest-click from date");
    ok(tpBody.provisioning.attempted === 1 && tpBody.provisioning.succeeded === 1 && tpBody.counts.received === 0,
      `fixture exercised 0 bookings + 1 provisioned link (${missingCandidate.offer_id})`);
    ok(tpPulses.length === 1 && /received=0, inserted=0, updated=0, stale=0, links=1\/1, from=2026-12-01/.test(tpPulses[0].note),
      `travelpayouts-attribution pulse note distinguishes 0 bookings from 1/1 link provisioning (got: ${tpPulses[0] && tpPulses[0].note})`);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

if (fail) {
  console.error(`test-seo-loop-funnel: FAIL — ${fail} failed, ${pass} passed`);
  process.exit(1);
}
console.log(`test-seo-loop-funnel: OK — ${pass} assertions (Detail CTA/hotel hydration + mobile dock order, places_none storm/recovery fix, PlacePage action bar, attribution cron observability)`);
