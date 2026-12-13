#!/usr/bin/env node
// scripts/test-seo-loop-lcp-report.mjs — Hermetic unit & render guard for:
//   1. Non-caching mobile LCP optimizations across SEO templates:
//      PlaceDetailPhotoHeader, EventPlacePhoto, EventWhere/EventStays CSS dedupe,
//      EditorialStandard & events/[city]/[slug] SVG wordmark, compare/[slug] &
//      compare hub responsive srcSet/preload, landingPage parallel SSR +
//      IntentPartnerPick priorityFirst, and CreatorAvatar lazy/low priority.
//   2. Weekly SEO Striking-Distance & Conversion Health Report
//      (lib/seoWeeklyReport.js + scripts/seo-weekly-striking-distance.mjs):
//      CWV mobile/desktop p50/p75 math, internal-user/device/bot exclusions,
//      outbound clicks vs confirmed bookings separation, Christmas seasonal
//      normalization flags (siteTime ET), GSC striking-distance 4–15 filtering,
//      unconfigured integration honesty, and manifest registration.
//
// Zero network calls, zero ambient process.env reads, zero caching changes.

import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React, { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  CWV_TARGETS,
  INTERNAL_EXCLUSION_POLICY,
  STRIKING_DISTANCE_DEFAULTS,
  classifyTemplate,
  seasonalNormalizationContext,
  summarizeCwvRuns,
  summarizePrimaryCtaNullEvents,
  summarizePartnerClickAudit,
  summarizeConfirmedBookings,
  selectStrikingDistanceRows,
  buildWeeklySeoReport,
  formatWeeklySeoReportMarkdown,
} from "../lib/seoWeeklyReport.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass++;
  else fail.push(msg);
};

// ── 1. PlaceDetailPhotoHeader: eager/high/sync + responsive srcSet on slide 0,
//       lazy/low/async on offscreen slides 1+, preload for own-origin hero ────
{
  const mod = await loadComponent(path.join(ROOT, "app/components/PlaceDetailPhotoHeader.js"), ROOT);
  const Header = mod.default;
  const placeId = "ChIJLummusParkTest000001";
  const ownOrigin = `https://www.gowayfind.com/place-photos/batch-2026-11/${placeId}/hero.jpg`;
  const storedSlide = `/api/photo/stored/${placeId}?v=${"ab".repeat(32)}`;

  const multiHtml = renderToStaticMarkup(h(Header, {
    placeId,
    name: "Lummus Park",
    photos: [ownOrigin, storedSlide],
  }));

  ok(multiHtml.includes('rel="preload"') && multiHtml.includes('as="image"') && multiHtml.includes("/_next/image?url=%2Fplace-photos%2F"),
    "PlaceDetailPhotoHeader emits responsive /_next/image <link rel=preload> for own-origin hero");
  const imgs = [...multiHtml.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  ok(imgs.length === 2, `PlaceDetailPhotoHeader multi-photo renders 2 <img> tags (got ${imgs.length})`);
  ok(
    imgs[0].includes('loading="eager"') &&
    imgs[0].includes('decoding="sync"') &&
    /fetchpriority="high"/i.test(imgs[0]) &&
    imgs[0].includes('width="1200"') &&
    imgs[0].includes('height="800"') &&
    imgs[0].includes("srcSet=") || imgs[0].includes("srcset="),
    "PlaceDetailPhotoHeader slide 0 uses eager/sync/high + dimensions + responsive srcSet",
  );
  ok(
    imgs[1].includes('loading="lazy"') &&
    imgs[1].includes('decoding="async"') &&
    !/fetchpriority=/i.test(imgs[1]) &&
    !/srcset=/i.test(imgs[1]),
    "PlaceDetailPhotoHeader slide 1+ uses lazy/async with no fetchpriority and does not rewrite /api/photo/stored into /_next/image",
  );

  // Single owned local photo branch
  const singleHtml = renderToStaticMarkup(h(Header, {
    placeId,
    name: "Lake Eola Park",
    initialPhoto: { placeId, subjectName: "Lake Eola Park", source: "wayfind", credit: null, src: "/brand/card-lake-eola-kayaking.jpg" },
  }));
  ok(singleHtml.includes('loading="eager"') && singleHtml.includes('decoding="sync"') && /fetchpriority="high"/i.test(singleHtml) && /\/_next\/image\?url=%2Fbrand%2Fcard-lake-eola-kayaking\.jpg/.test(singleHtml),
    "PlaceDetailPhotoHeader single-photo hero gets eager/sync/high + responsive /_next/image srcSet");
}

// ── 2. EventPlacePhoto: priority hero gets preload + srcSet + eager/high/sync,
//       non-priority gets lazy/low/async, /api/photo stays unrendered ─────────
{
  const mod = await loadComponent(path.join(ROOT, "app/components/EventPlacePhoto.js"), ROOT);
  const EventPlacePhoto = mod.default;

  const heroHtml = renderToStaticMarkup(h(EventPlacePhoto, {
    src: "/place-photos/batch-2026-11h/utc-holidays-2026/hero.jpg",
    name: "Holidays at UTC",
    priority: true,
    hero: true,
  }));
  ok(heroHtml.includes('rel="preload"') && heroHtml.includes("/_next/image?url=%2Fplace-photos%2F") && /fetchpriority="high"/i.test(heroHtml),
    "EventPlacePhoto priority local hero emits responsive /_next/image preload");
  ok(heroHtml.includes('loading="eager"') && heroHtml.includes('decoding="sync"') && /srcset="\/_next\/image/i.test(heroHtml),
    "EventPlacePhoto priority hero renders eager/sync/high with responsive /_next/image srcSet");

  const slideHtml = renderToStaticMarkup(h(EventPlacePhoto, {
    src: "/place-photos/batch-2026-11h/utc-holidays-2026/slide2.jpg",
    name: "Holidays at UTC",
    priority: false,
  }));
  ok(!slideHtml.includes('rel="preload"') && slideHtml.includes('loading="lazy"') && slideHtml.includes('decoding="async"') && /fetchpriority="low"/i.test(slideHtml),
    "EventPlacePhoto non-priority slide uses lazy/async/low with no preload link");

  const apiHtml = renderToStaticMarkup(h(EventPlacePhoto, {
    src: "/api/photo?place=ChIJTest001&w=640",
    name: "Venue",
    priority: true,
  }));
  ok(!/<img/i.test(apiHtml) && !apiHtml.includes("/_next/image"),
    "EventPlacePhoto negative control: /api/photo never renders raw <img> or /_next/image");
}

// ── 3. Compare pages & hub: responsive /_next/image srcSet + preload ─────────
{
  process.env.NEXT_PHASE = "phase-production-build";
  try {
    const cmpMod = await loadComponent(path.join(ROOT, "app/compare/[slug]/page.js"), ROOT);
    const cmpHtml = renderToStaticMarkup(await cmpMod.default({ params: { slug: "siesta-key-vs-anna-maria-island" } }));
    ok(cmpHtml.includes('rel="preload"') && cmpHtml.includes('as="image"') && cmpHtml.includes("/_next/image?url="),
      "compare/[slug] emits responsive /_next/image hero preload");
    const cmpImgs = [...cmpHtml.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
    ok(cmpImgs.length >= 4, `compare/[slug] renders hero + side images (got ${cmpImgs.length})`);
    ok(cmpImgs[0].includes('loading="eager"') && cmpImgs[0].includes('decoding="sync"') && /fetchpriority="high"/i.test(cmpImgs[0]) && /srcset=/i.test(cmpImgs[0]),
      "compare/[slug] hero 0 uses eager/sync/high + responsive srcSet");
    ok(cmpImgs[1].includes('loading="eager"') && cmpImgs[1].includes('decoding="async"') && /fetchpriority="low"/i.test(cmpImgs[1]) && /srcset=/i.test(cmpImgs[1]),
      "compare/[slug] hero 1 uses eager/async/low + responsive srcSet (avoids 440KB raw preload contention)");
    ok(cmpImgs[2].includes('loading="lazy"') && cmpImgs[2].includes('decoding="async"') && /fetchpriority="low"/i.test(cmpImgs[2]) && /srcset=/i.test(cmpImgs[2]),
      "compare/[slug] below-the-fold side cards use lazy/async/low + responsive srcSet");

    const hubMod = await loadComponent(path.join(ROOT, "app/compare/page.js"), ROOT);
    const hubHtml = renderToStaticMarkup(hubMod.default());
    const hubImgs = [...hubHtml.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
    ok(hubImgs.length >= 4 && hubImgs[0].includes('loading="eager"') && hubImgs[0].includes('decoding="sync"') && /fetchpriority="high"/i.test(hubImgs[0]) && /srcset=/i.test(hubImgs[0]),
      "compare hub card 0 image 0 uses eager/sync/high + responsive srcSet");
    ok(hubImgs[2].includes('loading="lazy"') && /fetchpriority="low"/i.test(hubImgs[2]) && /srcset=/i.test(hubImgs[2]),
      "compare hub below-the-fold cards stay lazy/low + responsive srcSet");
  } finally {
    delete process.env.NEXT_PHASE;
  }
}

// ── 4. EventWhere/EventStays CSS dedupe, SVG wordmark, CreatorAvatar, Landing ─
{
  const eventWhereSrc = read("app/components/EventWhere.js");
  const eventStaysSrc = read("app/components/EventStays.js");
  ok(/<EventStays[^>]*skipPlaceCardCss\b/.test(eventWhereSrc),
    "EventWhere passes skipPlaceCardCss to EventStays so WF_PLACE_CARD_CSS is not duplicated");
  ok(/skipPlaceCardCss\s*=\s*false/.test(eventStaysSrc) && /skipPlaceCardCss\s*\?\s*""\s*:\s*`\$\{WF_PLACE_CARD_CSS\}`/.test(eventStaysSrc),
    "EventStays skips duplicate ~68KB WF_PLACE_CARD_CSS when hosted inside EventWhere");

  const edStdSrc = read("app/components/EditorialStandard.js");
  ok(edStdSrc.includes("/brand/wayfind-official-white.svg") && /fetchpriority="low"/i.test(edStdSrc),
    "EditorialStandard uses lightweight SVG wordmark with fetchpriority=low");

  const evRouteSrc = read("app/events/[city]/[slug]/page.js");
  ok(evRouteSrc.includes("/brand/wayfind-official-white.svg") && evRouteSrc.includes("optimizeLocalPhotoSrc") && evRouteSrc.includes("eagerMedia={idx === 0}"),
    "events/[city]/[slug] uses SVG wordmark, sized card photos, and eagerMedia on first event card");

  const avatarMod = await loadComponent(path.join(ROOT, "app/components/CreatorAvatar.js"), ROOT);
  const avatarHtml = renderToStaticMarkup(h(avatarMod.default, { handle: "katelynintampa", platform: "instagram", size: 28, color: "#F97316" }));
  ok(avatarHtml.includes('loading="lazy"') && avatarHtml.includes('decoding="async"') && /fetchpriority="low"/i.test(avatarHtml) && avatarHtml.includes('width="28"'),
    "CreatorAvatar renders lazy/async/low with explicit dimensions so React never auto-preloads it in <head>");

  const landingSrc = read("lib/landingPage.js");
  ok(landingSrc.includes("Promise.all([") && landingSrc.includes("priorityFirst") && landingSrc.includes('rel="preconnect" href="https://media-cdn.tripadvisor.com"'),
    "lib/landingPage.js parallelizes independent SSR reads, preconnects TripAdvisor, and passes priorityFirst to IntentPartnerPick");

  const ippSrc = read("app/components/IntentPartnerPick.js");
  ok(ippSrc.includes("priorityFirst = false") && ippSrc.includes('loading={priorityFirst && index < 2 ? "eager" : "lazy"}') && ippSrc.includes('fetchPriority={priorityFirst && index === 0 ? "high" : index >= 2 ? "low" : undefined}'),
    "IntentPartnerPick gives above-the-fold city landing cards eager/high/sync while keeping non-priority surfaces lazy");
}

// ── 5. Weekly SEO Report pure logic: CWV, exclusions, bookings, seasonal, GSC ─
{
  const now = new Date("2026-12-11T01:00:00Z"); // 2026-12-10 8 PM ET

  // Seasonal normalization checks (siteTime ET, never UTC)
  const dec10 = seasonalNormalizationContext(new Date("2026-12-11T01:00:00Z")); // Dec 10 20:00 ET
  ok(dec10.today === "2026-12-10" && dec10.phase === "christmas_peak_surge" && dec10.flagged === true && dec10.q1FocusYear === 2027,
    "seasonalNormalizationContext anchors to ET (Dec 11 01:00Z = Dec 10 ET) and flags Christmas peak surge");
  const jan05 = seasonalNormalizationContext(new Date("2027-01-05T15:00:00Z"));
  ok(jan05.phase === "post_christmas_normalization" && jan05.flagged === true && jan05.q1FocusYear === 2027,
    "seasonalNormalizationContext flags Jan 5 as post-Christmas normalization");
  const mar15 = seasonalNormalizationContext(new Date("2027-03-15T15:00:00Z"));
  ok(mar15.phase === "evergreen_baseline" && mar15.flagged === false,
    "seasonalNormalizationContext marks March as evergreen baseline (flagged=false)");

  // Template classification
  ok(
    classifyTemplate("https://www.gowayfind.com/things-to-do/sarasota") === "city_landing" &&
    classifyTemplate("/places/lummus-park-miami-beach") === "place_page" &&
    classifyTemplate("/compare/siesta-key-vs-anna-maria-island") === "compare" &&
    classifyTemplate("/florida-events/utc-holidays-2026") === "florida_event" &&
    classifyTemplate("/guides/orlando-in-the-rain") === "guide",
    "classifyTemplate maps all core SEO routes accurately",
  );

  // CWV aggregation (mobile + desktop separation)
  const cwvFixtures = [
    { url: "https://www.gowayfind.com/things-to-do/sarasota", strategy: "mobile", lcp_ms: 4351, tbt_ms: 206, cls: 0, ttfb_ms: 38, perf_score: 72, run_at: "2026-12-10T03:00:00Z" },
    { url: "https://www.gowayfind.com/guides/orlando-in-the-rain", strategy: "mobile", lcp_ms: 3451, tbt_ms: 171, cls: 0, ttfb_ms: 32, perf_score: 84, run_at: "2026-12-10T23:00:00Z" },
    { url: "https://www.gowayfind.com/guides/orlando-in-the-rain", strategy: "mobile", lcp_ms: 9100, tbt_ms: 500, cls: 0, ttfb_ms: 40, perf_score: 50, run_at: "2026-12-01T23:00:00Z" },
    { url: "https://www.gowayfind.com/restaurants/sarasota", strategy: "mobile", lcp_ms: 1085, tbt_ms: 228, cls: 0.003, ttfb_ms: 36, perf_score: 87, run_at: "2026-12-10T02:00:00Z" },
    { url: "https://www.gowayfind.com/", strategy: "mobile", lcp_ms: 1576, tbt_ms: 119.5, cls: 0, ttfb_ms: 11, perf_score: 99, run_at: "2026-12-11T00:00:00Z" },
  ];
  const cwv = summarizeCwvRuns(cwvFixtures, { now, windowDays: 7 });
  ok(cwv.mobile.latestPerUrl.samples === 4, "summarizeCwvRuns deduplicates to latest run per URL (4 unique URLs)");
  ok(cwv.worstMobileUrls.length === 2 && cwv.worstMobileUrls[0].path === "/things-to-do/sarasota" && cwv.worstMobileUrls[0].overByMs === 1851,
    "worstMobileUrls sorts >2500ms URLs descending and computes exact over-target delta");
  const cityBucket = cwv.byTemplate.find((t) => t.template === "city_landing");
  ok(cityBucket && cityBucket.lcpP50 === 2718 && cityBucket.lcpP75 === 3534.5,
    "small-bucket percentile uses linear interpolation (n=2 [1085, 4351] -> p50=2718ms, p75=3534.5ms)");
  ok(cwv.passingMobileUrls.length === 2 && cwv.mobile.latestPerUrl.lcp.passP75 === false && cwv.mobile.latestPerUrl.cls.passP75 === true,
    "CWV thresholds evaluate LCP > 2500ms as fail and CLS <= 0.10 as pass");
  ok(cwv.desktop.totalRows === 0 && cwv.desktop.latestPerUrl.lcp.p75 === null && /No desktop rows/i.test(cwv.desktop.note),
    "missing desktop rows stay null with explicit honesty note (never fabricated)");

  // Desktop present positive control
  const cwvWithDesk = summarizeCwvRuns([
    ...cwvFixtures,
    { url: "https://www.gowayfind.com/things-to-do/sarasota", strategy: "desktop", lcp_ms: 1200, inp_ms: 85, cls: 0.01, ttfb_ms: 25, perf_score: 97, run_at: "2026-12-10T03:00:00Z" },
  ], { now, windowDays: 7 });
  ok(cwvWithDesk.desktop.latestPerUrl.lcp.p75 === 1200 && cwvWithDesk.desktop.latestPerUrl.lcp.passP75 === true && cwvWithDesk.desktop.latestPerUrl.inp.p75 === 85 && cwvWithDesk.desktop.latestPerUrl.inp.passP75 === true,
    "desktop CWV metrics compute accurately when desktop runs exist");

  // Internal user & device exclusions (wf_internal_browser_v1, wf_cc_excluded_users, wf_cc_excluded_devices)
  const policyText = JSON.stringify(INTERNAL_EXCLUSION_POLICY);
  ok(
    policyText.includes("wf_internal_browser_v1") &&
    policyText.includes("wf_cc_excluded_users()") &&
    policyText.includes("wf_cc_excluded_devices()"),
    "INTERNAL_EXCLUSION_POLICY references canonical internal browser mark and Command Center exclusion RPCs",
  );
  const ctaRows = [
    { user_id: "uid-internal-1", device_id: "dev-1", meta: { surface: "detail", gap_reason: "dining_no_route" } },
    { user_id: null, device_id: "dev-internal-linked", meta: { surface: "detail", gap_reason: "dining_no_route" } },
    { user_id: null, device_id: "dev-real-1", meta: { surface: "detail", gap_reason: "dining_no_route" } },
    { user_id: null, device_id: "dev-real-2", meta: { surface: "detail", gap_reason: "lodging_booking_unverified" } },
    { user_id: null, device_id: "dev-real-3", meta: { surface: "guide" } },
    { user_id: null, device_id: "dev-real-4", meta: {} },
  ];
  const ctaSummary = summarizePrimaryCtaNullEvents(ctaRows, {
    excludedUsers: new Set(["uid-internal-1"]),
    excludedDevices: new Set(["dev-internal-linked"]),
  });
  ok(
    ctaSummary.excludedInternal === 2 &&
    ctaSummary.cleanTotal === 4 &&
    ctaSummary.detailSurfaceCount === 2 &&
    ctaSummary.guideSurfaceCount === 1 &&
    ctaSummary.legacyUnknownSurfaceCount === 1 &&
    !JSON.stringify(ctaSummary).includes("uid-internal-1") &&
    !JSON.stringify(ctaSummary).includes("dev-internal-linked"),
    "summarizePrimaryCtaNullEvents excludes internal users & devices, splits surfaces, and retains zero IDs",
  );

  // Bot click filtering & strict outbound click vs confirmed booking separation
  const clickAudit = summarizePartnerClickAudit([
    { provider: "viator", counted: true, not_counted_reason: null },
    { provider: "viator", counted: true, not_counted_reason: null },
    { provider: "viator", counted: false, not_counted_reason: "burst" },
    { provider: "ticketmaster", counted: false, not_counted_reason: "repeat" },
  ]);
  ok(clickAudit.countedHuman === 2 && clickAudit.filteredTotal === 2 && clickAudit.filteredPct === 50,
    "summarizePartnerClickAudit cleanly separates human taps from filtered bot/burst/repeat taps");

  const bookings = summarizeConfirmedBookings({
    affiliateSales: [
      { provider: "viator", event_at: "2026-10-28T01:26:01Z", sale_amount_usd: 170, commission_usd: 13.6, matched_to_click: false },
    ],
    viatorBookings: [
      { status: "amended", attribution_status: "unmatched_no_token", transaction_at: "2026-11-14T04:42:48Z" },
    ],
    tpConversions: [],
    now,
    windowDays: 7,
  });
  ok(bookings.windowTotal === 0 && bookings.last30dTotal === 1 && bookings.allTimeTotal === 2 && bookings.affiliateSales.totalCommissionUsd === 13.6,
    "summarizeConfirmedBookings reports 0 bookings in 7d window strictly from provider ledgers (never clicks)");

  const mixed = summarizePartnerClickAudit([
    { counted: true, has_visitor: true }, { counted: true, has_visitor: false },
    { counted: true }, { counted: false, has_visitor: true },
  ]);
  ok(mixed.attached === 1 && mixed.unattached === 1 && mixed.unknown === 1,
    "only counted redirects enter the three visitor buckets");
  const row = { network: "viator", order_ref: "order-A", event_at: now.toISOString() };
  const ledger = summarizeConfirmedBookings({ now, affiliateSales: [row, row],
    viatorBookings: [{ booking_ref: "order-A", original_booking_at: row.event_at },
      { booking_ref: "order-B", status: "amended", transaction_at: row.event_at }] });
  ok(ledger.orders?.total === 1 && ledger.orders?.window === 1 && ledger.orders?.amendments === 1 &&
    !JSON.stringify(ledger).includes("order-A"), "one order across ledgers, no credit for an orphan amendment, no order IDs in report");

  // GSC striking-distance queue filtering (4–15, impressions >= 200)
  const gscQueue = selectStrikingDistanceRows([
    { query: "gasparilla parade 2027", page: "https://www.gowayfind.com/guides/tampa-gasparilla-parades-2027", position: 6.2, impressions: 1200, clicks: 30, ctr: 0.025 },
    { query: "christmas lights sarasota", page: "https://www.gowayfind.com/christmas-in-florida", position: 4.5, impressions: 2400, clicks: 96, ctr: 0.04 },
    { query: "already top 3", page: "https://www.gowayfind.com/restaurants/sarasota", position: 2.1, impressions: 5000, clicks: 800, ctr: 0.16 },
    { query: "too deep page 2", page: "https://www.gowayfind.com/beaches/sarasota", position: 16.4, impressions: 900, clicks: 5, ctr: 0.005 },
    { query: "low impression noise", page: "https://www.gowayfind.com/compare/siesta-key-vs-anna-maria-island", position: 8.0, impressions: 199, clicks: 4, ctr: 0.02 },
  ]);
  ok(gscQueue.length === 2 && gscQueue.every((r) => r.position >= STRIKING_DISTANCE_DEFAULTS.minPosition && r.position <= STRIKING_DISTANCE_DEFAULTS.maxPosition && r.impressions >= STRIKING_DISTANCE_DEFAULTS.minImpressions),
    "selectStrikingDistanceRows strictly keeps positions 4–15 with impressions >= 200");
  ok(gscQueue.find((r) => r.query === "christmas lights sarasota")?.seasonalChristmas === true && gscQueue.find((r) => r.query === "gasparilla parade 2027")?.seasonalChristmas === false,
    "selectStrikingDistanceRows tags seasonal Christmas queries apart from evergreen/Q1 opportunities");

  // Full report + markdown formatting (unconfigured GSC/PostHog honesty)
  const report = buildWeeklySeoReport({
    now,
    windowDays: 7,
    cwvRuns: cwvFixtures,
    kpis7d: { sessions: 4102, active_devices: 4154, detail_opens: 2318, saves: 0, directions: 2, shares: 1, no_result_searches: 0, out_clicks: 145 },
    kpis30d: { sessions: 17775, active_devices: 17110, detail_opens: 12654, saves: 2, directions: 16, shares: 1, no_result_searches: 1253, out_clicks: 515 },
    primaryCtaNull7d: ctaSummary,
    primaryCtaNull30d: ctaSummary,
    partnerClickAudit7d: [
      { provider: "viator", counted: true, not_counted_reason: null },
      { provider: "viator", counted: false, not_counted_reason: "burst" },
    ],
    affiliateSales: [{ provider: "viator", event_at: "2026-10-28T01:26:01Z", sale_amount_usd: 170, commission_usd: 13.6, matched_to_click: false }],
    viatorBookings: [{ status: "amended", attribution_status: "unmatched_no_token", transaction_at: "2026-11-14T04:42:48Z" }],
    tpConversions: [],
    gsc: { configured: false, rows: [], error: null },
    posthog: { configured: false, fieldCwv: null, error: null },
  });
  const md = formatWeeklySeoReportMarkdown(report);
  ok(
    md.includes("2026-12-10 (ET)") &&
    md.includes("SEASONAL NORMALIZATION ACTIVE") &&
    md.includes("Outbound Partner Clicks") &&
    md.includes("Provider-Confirmed Bookings") &&
    md.includes("Unconfigured") &&
    md.includes("GSC_SERVICE_ACCOUNT_JSON") &&
    md.includes("POSTHOG_PERSONAL_API_KEY") &&
    md.includes("/things-to-do/sarasota"),
    "formatWeeklySeoReportMarkdown emits seasonal banner, CWV table, separated clicks vs bookings, and honest unconfigured notes",
  );
  ok(report.funnel.last7d.outboundClicks === 145 && report.funnel.confirmedBookings.windowTotal === 0,
    "outbound clicks (145) are strictly separated from confirmed bookings (0)");
  ok(CWV_TARGETS.lcpMs === 2500 && CWV_TARGETS.inpMs === 200 && CWV_TARGETS.cls === 0.1,
    "CWV_TARGETS pins LCP <= 2500ms, INP <= 200ms, CLS <= 0.10");
}

// ── 6. CLI hygiene & guard manifest wiring ───────────────────────────────────
{
  const cliPath = path.join(ROOT, "scripts/seo-weekly-striking-distance.mjs");
  ok(existsSync(cliPath), "scripts/seo-weekly-striking-distance.mjs exists");
  const cliSrc = read("scripts/seo-weekly-striking-distance.mjs");
  ok(cliSrc.includes("siteTodayStr") && !/\.toISOString\(\)\.slice\(\s*0\s*,\s*10\s*\)/.test(cliSrc),
    "CLI uses lib/siteTime.js instead of raw UTC .toISOString().slice(0, 10)");
  ok(cliSrc.includes("wf_cc_excluded_users") && cliSrc.includes("wf_cc_excluded_devices") && cliSrc.includes("wf_internal_browser_v1"),
    "CLI documents wf_internal_browser_v1 and applies internal exclusions from Supabase RPCs");
  const manifestSrc = read("scripts/check-guard-manifest.mjs");
  ok(manifestSrc.includes('"seo-weekly-striking-distance.mjs"'),
    "CLI is registered in EXCLUDED in scripts/check-guard-manifest.mjs");
  const guardsTxt = read("scripts/guards.txt");
  ok(!guardsTxt.includes("seo-weekly-striking-distance.mjs") && guardsTxt.includes("scripts/test-seo-loop-lcp-report.mjs"),
    "CLI is NOT in guards.txt while hermetic test-seo-loop-lcp-report.mjs IS registered in guards.txt");
}

if (fail.length) {
  console.error(`test-seo-loop-lcp-report: FAIL (${pass} passed, ${fail.length} failed)`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-seo-loop-lcp-report: OK — ${pass} assertions passed`);
