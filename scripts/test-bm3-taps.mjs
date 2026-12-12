#!/usr/bin/env node
/**
 * scripts/test-bm3-taps.mjs — Hermetic regression lock for Benchmark #3
 * Pillar 4 (Taps & Sales — Outbound Conversion & Attribution):
 *   1. Clipp (12% CJ dining) durable per-click wf_ token attribution in
 *      lib/affiliateClickAttribution.js + /api/commerce/go + CJ sales join.
 *   2. /api/viator/go same-host Referer page fallback & experienceGoUrl /
 *      viatorProductGoUrl page forwarding (eliminating campaign=wf-na-...).
 *   3. Synchronous wf_ad_ctx cookie flush inside lib/commerce.js emitCommerce
 *      so fast paid taps preserve gclid & visitor_context_hash before leaving.
 *   4. Canonical pageKeyFromPath + automatic page stamping in planPartnerClick
 *      for unowned /api/(commerce|viator|ticketmaster)/go links.
 *   5. Card-body raw-URL bypass elimination (ViatorRail, ThanksgivingDetail),
 *      synchronous cta.commerce on seasonal rails (Christmas/Fall/Movies),
 *      repeat-tap click_id replacement (ViatorCommerceLink, FoodTourRail,
 *      TourStrip, RailCard), and TourStrip click/impression instrumentation.
 *   6. Singleton-safe CommerceClickBeacon mounted in EventNearbyPicks,
 *      TourStrip, and FoodTourRail (single document click listener across
 *      multiple mounted beacons, zero double-counting).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

// Hermetic fixture env (WRITE and DELETE only; never read ambient env).
const SB_FIXTURE = "https://bm3-taps-fixture.supabase.invalid";
process.env.WF_SUPPRESS_ANALYTICS = "1";
process.env.SUPABASE_URL = SB_FIXTURE;
process.env.NEXT_PUBLIC_SUPABASE_URL = SB_FIXTURE;
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-bm3-service-key";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-bm3-anon-key";
delete process.env.REDIRECT_SINGLE_OFFER_GATE;
delete process.env.REDIRECT_BURST_GATE;
delete process.env.REDIRECT_ZERO_PROOF_GATE;
delete process.env.REDIRECT_PROOF_MISMATCH_GATE;

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

const strip = (s) =>
  String(s || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:"'`])\/\/[^\n]*/gm, "$1 ");

const realFetch = globalThis.fetch;

const affAttr = await import("../lib/affiliateClickAttribution.js");
const affSales = await import("../lib/affiliateSales.js");
const { CJ_PID } = await import("../lib/deals.js");
const { experienceGoUrl, viatorProductGoUrl } = await import("../lib/affiliates.js");
const { pageKeyFromPath, emitCommerce } = await import("../lib/commerce.js");
const { readAdClickContextFromCookieHeader } = await import("../lib/adClickCookie.js");
const viatorAttr = await import("../lib/viatorAttribution.js");
const { planPartnerClick } = await import("../lib/partnerClick.js");
const rtc = await import("../lib/redirectTrafficClass.js");
const commerceRoute = await import("../app/api/commerce/go/route.js");
const viatorRoute = await import("../app/api/viator/go/route.js");

const MOBILE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1";

/* ── 1. Clipp CJ durable click attribution & sales join ─────────────────── */
{
  ok(
    affAttr.CJ_CLICK_PROVIDERS.has("clipp") && affAttr.CJ_ATTRIBUTED_PROVIDERS.has("clipp"),
    "clipp is registered in CJ_CLICK_PROVIDERS and CJ_ATTRIBUTED_PROVIDERS",
  );

  affAttr.__resetRecentHandoffs();
  rtc.__resetMemorySingleOfferStore();
  const saved = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(`${SB_FIXTURE}/rest/v1/wf_affiliate_clicks`) && init.method === "POST") {
      saved.push(JSON.parse(init.body));
      return new Response(null, { status: 201 });
    }
    if (u.startsWith(SB_FIXTURE)) {
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch in clipp test: " + u);
  };

  const res = await commerceRoute.GET(
    new Request(
      "https://www.gowayfind.com/api/commerce/go?provider=clipp&offer=clipp-fl-orlando&surface=coupons_tab&page=coupons&click_id=wf-clipp-tap-1",
      { headers: { "user-agent": MOBILE_SAFARI, "x-forwarded-for": "198.51.100.81" } },
    ),
  );
  const loc = new URL(res.headers.get("location") || "https://invalid.test");
  const row = saved[0];
  ok(
    res.status === 302 &&
      saved.length === 1 &&
      row &&
      row.network === "cj" &&
      row.provider === "clipp" &&
      row.offer_id === "clipp-fl-orlando" &&
      row.page === "coupons" &&
      row.surface === "coupons_tab" &&
      row.client_click_id === "wf-clipp-tap-1" &&
      affAttr.isClickToken(row.click_token),
    `Clipp human tap writes durable wf_affiliate_clicks row (got ${JSON.stringify(row)})`,
  );
  ok(
    loc.hostname === "www.dpbolvw.net" &&
      loc.pathname.includes(CJ_PID) &&
      loc.searchParams.get("sid") === row?.click_token &&
      loc.searchParams.get("url") === "https://www.clipp.com/states/fl/cities/orlando",
    `Clipp redirect stamps exact stored wf_ token into CJ sid while preserving PID & destination (loc=${loc.toString()})`,
  );

  // CJ sales normalization joins the stored Clipp token cleanly.
  const norm = affSales.normalizeCjRecord({
    commissionId: "99123456",
    actionStatus: "new",
    actionTrackerName: "Online Sale",
    advertiserName: "Clipp",
    postingDate: "2026-12-11T12:00:00Z",
    eventDate: "2026-12-11T11:30:00Z",
    original: true,
    pubCommissionAmountUsd: "4.80",
    saleAmountUsd: "40.00",
    shopperId: row?.click_token,
  });
  ok(
    norm && norm.provider === "clipp" && norm.click_token === row?.click_token && norm.commission_usd === 4.8,
    `normalizeCjRecord joins Clipp CJ sale on click_token (got ${JSON.stringify(norm)})`,
  );

  // Store outage falls back to classic CJ tracked URL without emitting an unstored sid.
  affAttr.__resetRecentHandoffs();
  globalThis.fetch = async (url, init = {}) => {
    if (String(url).startsWith(`${SB_FIXTURE}/rest/v1/wf_affiliate_clicks`) && init.method === "POST") {
      return new Response("down", { status: 503 });
    }
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const failRes = await commerceRoute.GET(
    new Request("https://www.gowayfind.com/api/commerce/go?provider=clipp&offer=clipp-fl-sarasota&surface=coupons_tab", {
      headers: { "user-agent": MOBILE_SAFARI, "x-forwarded-for": "198.51.100.82" },
    }),
  );
  const failLoc = new URL(failRes.headers.get("location") || "https://invalid.test");
  ok(
    failRes.status === 302 &&
      failLoc.hostname === "www.dpbolvw.net" &&
      failLoc.pathname.includes(CJ_PID) &&
      !failLoc.searchParams.has("sid"),
    `Clipp store failure keeps classic CJ tracked link without unstored sid (loc=${failLoc.toString()})`,
  );

  // Crawler negative control: zero writes, never reaches CJ.
  const botSaved = [];
  globalThis.fetch = async (url, init = {}) => {
    if (String(url).includes("wf_affiliate_clicks")) botSaved.push(init.body);
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const botRes = await commerceRoute.GET(
    new Request("https://www.gowayfind.com/api/commerce/go?provider=clipp&offer=clipp-fl-orlando", {
      headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
    }),
  );
  ok(
    botSaved.length === 0 && !String(botRes.headers.get("location") || "").includes("dpbolvw"),
    "crawler Clipp request writes zero click rows and never redirects to CJ",
  );
}

/* ── 2. /api/viator/go same-host Referer page fallback + builder page param ─ */
{
  const expHref = experienceGoUrl("Ybor City evening tours", "Tampa Bay", "culture", "p1", {
    surface: "culture",
    page: "culture-tampa",
  });
  const expQ = new URLSearchParams(String(expHref || "").split("?")[1] || "");
  ok(
    String(expHref).startsWith("/api/viator/go?") && expQ.get("page") === "culture-tampa" && expQ.get("intent") === "search",
    `experienceGoUrl forwards page param while preserving intent=search (got ${expHref})`,
  );

  const prodHref = viatorProductGoUrl(
    "https://www.viator.com/tours/Tampa/Ybor/d666-123P1",
    "Tampa",
    "culture",
    "detail_tour_list",
    "place",
  );
  const prodQ = new URLSearchParams(String(prodHref || "").split("?")[1] || "");
  ok(
    String(prodHref).startsWith("/api/viator/go?") && prodQ.get("page") === "place",
    `viatorProductGoUrl forwards optional page param (got ${prodHref})`,
  );

  viatorAttr.__resetViatorRecentHandoffs();
  rtc.__resetMemorySingleOfferStore();
  delete process.env.WF_SUPPRESS_ANALYTICS;
  process.env.WF_VIATOR_ATTRIBUTION_TEST = "1";
  const vSaved = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(`${SB_FIXTURE}/rest/v1/wf_viator_clicks`)) {
      if ((init.method || "GET") === "POST") {
        vSaved.push(JSON.parse(init.body));
        return new Response(null, { status: 201 });
      }
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch in viator/go test: " + u);
  };

  // Same-host Referer fills page_key & campaign (no more wf-na-culture-...).
  const refRes = await viatorRoute.GET(
    new Request(
      "https://www.gowayfind.com/api/viator/go?q=Ybor+City+evening+tours&city=Tampa+Bay&kind=culture&surface=culture&intent=search&click_id=wf-ref-tap-1",
      {
        headers: {
          "user-agent": MOBILE_SAFARI,
          referer: "https://www.gowayfind.com/culture/tampa?utm_source=google",
          "x-forwarded-for": "198.51.100.83",
          cookie: "wf_device=d_bm3_ref_1",
        },
      },
    ),
  );
  const refLoc = new URL(refRes.headers.get("location") || "https://invalid.test");
  const refCamp = refLoc.searchParams.get("campaign") || "";
  ok(
    refRes.status === 302 &&
      refCamp.startsWith("wf-culture-culture-") &&
      !refCamp.startsWith("wf-na-") &&
      vSaved.length === 1 &&
      vSaved[0].page_key === "/culture/tampa" &&
      viatorAttr.extractViatorClickToken(refCamp) === vSaved[0].click_token,
    `/api/viator/go uses same-host Referer path when ?page= is omitted (campaign=${refCamp}, page_key=${vSaved[0]?.page_key})`,
  );

  // Foreign Referer negative control: ignored.
  const evilRes = await viatorRoute.GET(
    new Request(
      "https://www.gowayfind.com/api/viator/go?q=Ybor+City+evening+tours&city=Tampa+Bay&kind=culture&surface=culture&intent=search&click_id=wf-ref-tap-2",
      {
        headers: {
          "user-agent": MOBILE_SAFARI,
          referer: "https://evil.example/culture/tampa",
          "x-forwarded-for": "198.51.100.84",
          cookie: "wf_device=d_bm3_ref_2",
        },
      },
    ),
  );
  const evilCamp = new URL(evilRes.headers.get("location") || "https://invalid.test").searchParams.get("campaign") || "";
  ok(
    evilRes.status === 302 && vSaved.length === 2 && vSaved[1].page_key === null && !evilCamp.includes("evil"),
    `/api/viator/go ignores foreign Referer hosts (campaign=${evilCamp}, page_key=${vSaved[1]?.page_key})`,
  );

  // Explicit ?page= still wins over same-host Referer.
  const expRes = await viatorRoute.GET(
    new Request(
      "https://www.gowayfind.com/api/viator/go?q=Ybor+City+evening+tours&city=Tampa+Bay&kind=culture&surface=culture&page=eat-tampa&intent=search&click_id=wf-ref-tap-3",
      {
        headers: {
          "user-agent": MOBILE_SAFARI,
          referer: "https://www.gowayfind.com/culture/tampa",
          "x-forwarded-for": "198.51.100.85",
          cookie: "wf_device=d_bm3_ref_3",
        },
      },
    ),
  );
  const expCamp = new URL(expRes.headers.get("location") || "https://invalid.test").searchParams.get("campaign") || "";
  ok(
    expRes.status === 302 && expCamp.startsWith("wf-eat-tampa-culture-") && vSaved[2]?.page_key === "eat-tampa",
    `/api/viator/go preserves explicit ?page= over Referer (campaign=${expCamp})`,
  );

  delete process.env.WF_VIATOR_ATTRIBUTION_TEST;
  process.env.WF_SUPPRESS_ANALYTICS = "1";
}

/* ── 3. Synchronous wf_ad_ctx cookie sync on owned commerce_cta_clicked ─── */
{
  const prevWin = globalThis.window;
  const cookies = [];
  const memStore = new Map();
  const fakeStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
  };
  const fakeDoc = {
    get cookie() {
      return cookies.join("; ");
    },
    set cookie(v) {
      const pair = String(v).split(";")[0];
      const name = pair.split("=")[0].trim();
      const idx = cookies.findIndex((c) => c.split("=")[0].trim() === name);
      if (idx >= 0) cookies[idx] = pair;
      else cookies.push(pair);
    },
  };
  globalThis.window = {
    location: {
      protocol: "https:",
      hostname: "www.gowayfind.com",
      pathname: "/things-to-do/sarasota",
      search: "?gclid=EAIaIQobChMI_bm3_fast_tap&utm_source=google&utm_medium=cpc",
    },
    navigator: { userAgent: MOBILE_SAFARI, webdriver: false },
    localStorage: fakeStorage,
    sessionStorage: fakeStorage,
    document: fakeDoc,
  };
  try {
    emitCommerce("commerce_cta_clicked", {
      surface: "tour_strip",
      provider: "viator",
      offer_id: "108117P1",
      click_id: "wf-fast-ad-tap-1",
    });
    const ctx = readAdClickContextFromCookieHeader(fakeDoc.cookie);
    const vHash = viatorAttr.computeVisitorContextHash({ adContext: ctx, distinctId: null });
    ok(
      ctx && ctx.gclid === "EAIaIQobChMI_bm3_fast_tap" && Boolean(ctx.vid) && Boolean(vHash),
      `emitCommerce(commerce_cta_clicked) flushes wf_ad_ctx with gclid + vid + visitor_context_hash (ctx=${JSON.stringify(ctx)})`,
    );
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
}

/* ── 4. pageKeyFromPath + automatic page stamping in planPartnerClick ───── */
{
  ok(pageKeyFromPath("/") === "home", "pageKeyFromPath('/') -> home");
  ok(pageKeyFromPath("/guides/things-to-do-sarasota") === "g-things-to-do-sarasota", "pageKeyFromPath('/guides/...') -> g-slug");
  ok(pageKeyFromPath("/go/florida") === "go-florida", "pageKeyFromPath('/go/florida') -> go-florida");
  ok(pageKeyFromPath("/things-to-do/sarasota") === "things-to-do-sarasota", "pageKeyFromPath preserves city landing slug");
  ok(pageKeyFromPath("/places/ChIJ123456") === "place", "pageKeyFromPath collapses /places/ IDs to 'place'");
  ok(pageKeyFromPath("/p/ChIJ123456") === "place", "pageKeyFromPath collapses /p/ IDs to 'place'");
  ok(pageKeyFromPath("/christmas-in-florida?utm=1#top") === "christmas-in-florida", "pageKeyFromPath strips query & hash");
  ok(pageKeyFromPath("https://evil.example/foo") === "", "pageKeyFromPath refuses non-path strings");
  ok(
    pageKeyFromPath("/group-plans/secret-session") === "" &&
      pageKeyFromPath("/account/settings") === "" &&
      pageKeyFromPath("/l/private-list") === "" &&
      pageKeyFromPath("/command-center") === "",
    "pageKeyFromPath refuses private/account/group/list/admin paths so session IDs never leak into partner campaigns",
  );

  const mint = () => "wf-bm3-plan-1234";
  const goPlan = planPartnerClick({
    href: "/api/commerce/go?provider=viator&offer=108117P1&surface=go_hub",
    owned: false,
    locationHost: "www.gowayfind.com",
    fallbackSurface: "go_hub",
    pagePath: "/go/florida",
    mint,
  });
  const goQ = new URLSearchParams(String(goPlan?.rewriteHref || "").split("?")[1] || "");
  ok(
    goQ.get("click_id") === "wf-bm3-plan-1234" && goQ.get("page") === "go-florida",
    `planPartnerClick stamps click_id AND page=go-florida when absent (got ${goPlan?.rewriteHref})`,
  );

  // Explicit page param is never overwritten.
  const explicitPlan = planPartnerClick({
    href: "/api/commerce/go?provider=viator&offer=108117P1&surface=event_nearby_picks&page=event-nearby",
    owned: false,
    locationHost: "www.gowayfind.com",
    pagePath: "/florida-events/tampa-boat-parade",
    mint,
  });
  const explicitQ = new URLSearchParams(String(explicitPlan?.rewriteHref || "").split("?")[1] || "");
  ok(
    explicitQ.get("page") === "event-nearby",
    `planPartnerClick preserves explicit ?page= param (got ${explicitPlan?.rewriteHref})`,
  );

  // Ticketmaster keeps full pathname in ?page=.
  const tmPlan = planPartnerClick({
    href: "/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z99") + "&surface=nye_hub",
    owned: false,
    locationHost: "www.gowayfind.com",
    pagePath: "/new-years-in-florida/orlando",
    mint,
  });
  const tmQ = new URLSearchParams(String(tmPlan?.rewriteHref || "").split("?")[1] || "");
  ok(
    tmQ.get("page") === "/new-years-in-florida/orlando" && tmQ.get("click_id") === "wf-bm3-plan-1234",
    `planPartnerClick stamps Ticketmaster pathname page + click_id (got ${tmPlan?.rewriteHref})`,
  );

  // Stay22 /api/hotels/go stamps click_id without injecting unused page param.
  const hotelPlan = planPartnerClick({
    href: "/api/hotels/go?mode=area&address=Orlando,+FL&surface=guide_stay_nearby",
    owned: false,
    locationHost: "www.gowayfind.com",
    pagePath: "/guides/best-hotels-near-magic-kingdom",
    mint,
  });
  const hotelQ = new URLSearchParams(String(hotelPlan?.rewriteHref || "").split("?")[1] || "");
  ok(
    hotelQ.get("click_id") === "wf-bm3-plan-1234" && !hotelQ.has("page"),
    `planPartnerClick stamps click_id on /api/hotels/go without unused page param (got ${hotelPlan?.rewriteHref})`,
  );
}

/* ── 5. Card-body bypass fixes, synchronous seasonal CTAs, repeat click_id ── */
{
  const viatorRailSrc = strip(readFileSync(path.join(REPO, "app/components/ViatorRail.js"), "utf8"));
  ok(
    !/href=\{t\.url\}/.test(viatorRailSrc) && !/href=\{href\}\s+external/.test(viatorRailSrc) && /onOpen=\{\(e\)/.test(viatorRailSrc),
    "ViatorRail never passes raw t.url or external href bypass to RailCard; body taps delegate via onOpen to tracked anchor",
  );

  const tgSrc = strip(readFileSync(path.join(REPO, "app/components/sheets/ThanksgivingDetail.js"), "utf8"));
  const expCardBlock = tgSrc.slice(tgSrc.indexOf("function HolidayExperienceCard"), tgSrc.indexOf("export default function ThanksgivingDetail"));
  ok(
    !/href=\{href\}\s+external/.test(expCardBlock) && /onOpen=\{\(e\)/.test(expCardBlock),
    "ThanksgivingDetail HolidayExperienceCard delegates body taps via onOpen to ViatorCommerceLink instead of external href bypass",
  );

  for (const rel of [
    "app/components/ChristmasIntentRails.js",
    "app/components/FallIntentRails.js",
    "app/components/SeasonalMoviesRail.js",
  ]) {
    const src = strip(readFileSync(path.join(REPO, rel), "utf8"));
    ok(!/import\(["']\.\.\/\.\.\/lib\/commerce/.test(src), `${rel} has zero async import("../../lib/commerce") inside onClick`);
    ok(/\bcommerce:\s*\{/.test(src), `${rel} passes synchronous cta.commerce so RailCard stamps click_id before navigation`);
  }

  // Render ChristmasTourRail and confirm RailCard marks data-commerce-owner="RailCard"
  const xmasRails = await loadComponent(path.join(REPO, "app/components/ChristmasIntentRails.js"), REPO);
  const tourHtml = renderToStaticMarkup(
    createElement(xmasRails.ChristmasTourRail, {
      tours: [
        {
          id: "xmas-tour-1",
          code: "5395P15",
          title: "St. Augustine Holiday Light Tour",
          city: "St. Augustine",
          price: "$49",
          label: "Book Tour ↗",
          via: "Viator",
          href: "/api/commerce/go?provider=viator&offer=5395P15&surface=christmas_tile_tours&page=home-christmas",
        },
      ],
    }),
  );
  ok(
    tourHtml.includes('data-commerce-owner="RailCard"'),
    "ChristmasTourRail renders data-commerce-owner=\"RailCard\" via synchronous cta.commerce",
  );

  // Render ViatorCommerceLink with page prop on both commerce & search modes
  const { default: ViatorCommerceLink } = await loadComponent(path.join(REPO, "app/components/ViatorCommerceLink.js"), REPO);
  const vclCommerceHtml = renderToStaticMarkup(
    createElement(ViatorCommerceLink, {
      t: { code: "108117P1", title: "Kayak Tour" },
      surface: "viator_rail",
      contentId: "sarasota",
      page: "things-to-do-sarasota",
    }, "Book"),
  ).replace(/&amp;/g, "&");
  ok(
    vclCommerceHtml.includes("page=things-to-do-sarasota") && vclCommerceHtml.includes("/api/commerce/go?"),
    `ViatorCommerceLink forwards page param in commerce mode (got ${vclCommerceHtml})`,
  );

  const vclSearchHtml = renderToStaticMarkup(
    createElement(ViatorCommerceLink, {
      placeId: "ChIJ_test",
      q: "Ringling Museum",
      city: "Sarasota",
      surface: "place_card",
      page: "g-sarasota",
    }, "Book"),
  ).replace(/&amp;/g, "&");
  ok(
    vclSearchHtml.includes("page=g-sarasota") && vclSearchHtml.includes("/api/viator/go?"),
    `ViatorCommerceLink forwards page param in search mode (got ${vclSearchHtml})`,
  );

  // Repeat-tap safety: ViatorCommerceLink, FoodTourRail, TourStrip, and RailCard use URLSearchParams.set("click_id", ...)
  for (const rel of [
    "app/components/ViatorCommerceLink.js",
    "app/components/FoodTourRail.js",
    "app/components/TourStrip.js",
    "app/components/RailCard.js",
  ]) {
    const src = strip(readFileSync(path.join(REPO, rel), "utf8"));
    ok(
      /searchParams\.set\(\s*["']click_id["']/.test(src) && !/\+\s*["']click_id=/.test(src),
      `${rel} replaces click_id via URLSearchParams.set() instead of duplicating &click_id= on repeat taps`,
    );
  }

  // Render FoodTourRail: includes page=eat-<metro>
  const { default: FoodTourRail } = await loadComponent(path.join(REPO, "app/components/FoodTourRail.js"), REPO);
  const foodHtml = renderToStaticMarkup(
    createElement(FoodTourRail, {
      metro: "manatee-sarasota",
      offers: [
        { code: "108117P1", title: "Downtown Sarasota Food Tour", rating: 4.8, reviews: 210, fromPrice: 79, image: "https://media.viator.com/1.jpg" },
      ],
    }),
  ).replace(/&amp;/g, "&");
  ok(
    foodHtml.includes("page=eat-manatee-sarasota") && foodHtml.includes('data-commerce-owner="FoodTourRail"'),
    `FoodTourRail stamps page=eat-manatee-sarasota and data-commerce-owner (got ${foodHtml.slice(0, 300)})`,
  );

  // Render TourStrip: instrumented with owned click markers, social proof review counts, duration, feed price CTA, and zero raw partner URLs.
  const { default: TourStrip } = await loadComponent(path.join(REPO, "app/components/TourStrip.js"), REPO);
  const tsHtml = renderToStaticMarkup(
    createElement(TourStrip, {
      lat: 27.33,
      lng: -82.53,
      title: "Book an experience in Sarasota",
      initialItems: [
        { code: "25738P1", title: "Mangrove Tunnel Kayak Tour", image: "https://media.viator.com/1.jpg", rating: 4.9, reviews: 512, fromPrice: 65, duration: "2h", _pidVerified: true },
        { code: "25738P2", title: "Sunset Sailing Cruise", image: "https://media.viator.com/2.jpg", rating: 4.8, reviews: 340, fromPrice: 89, duration: "2.5h", _pidVerified: true },
      ],
    }),
  ).replace(/&amp;/g, "&");
  ok(
    tsHtml.includes('data-commerce-owner="TourStrip"') &&
      tsHtml.includes('data-offer="25738P1"') &&
      tsHtml.includes('data-rank="1"') &&
      tsHtml.includes("/api/commerce/go?") &&
      tsHtml.includes("(512)") &&
      tsHtml.includes("2h") &&
      tsHtml.includes("Book from $65 ↗") &&
      !/href="[^"]*viator\.com/i.test(tsHtml),
    "TourStrip renders owned click markers, /api/commerce/go hrefs, review counts, duration, feed price CTA, and zero raw partner URLs",
  );
}

/* ── 6. Singleton-safe CommerceClickBeacon + EventNearbyPicks/TourStrip/FoodTourRail ─ */
{
  for (const rel of [
    "app/components/EventNearbyPicks.js",
    "app/components/TourStrip.js",
    "app/components/FoodTourRail.js",
  ]) {
    const src = strip(readFileSync(path.join(REPO, rel), "utf8"));
    ok(/<CommerceClickBeacon\s+surface=/.test(src), `${rel} mounts singleton-safe CommerceClickBeacon`);
  }

  // Real mount test: two simultaneous <CommerceClickBeacon> instances attach ONLY ONE click listener.
  const beaconMod = await loadComponent(path.join(REPO, "app/components/CommerceClickBeacon.js"), REPO);
  const Beacon = beaconMod.default;
  const activeBeaconCount = beaconMod.activeBeaconCount;
  ok(typeof activeBeaconCount === "function", "CommerceClickBeacon exports activeBeaconCount for singleton verification");

  const listeners = [];
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  class MiniNode {
    constructor(nodeType, nodeName, ownerDocument) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      if (nodeType === 1) {
        this.tagName = nodeName;
        this.localName = nodeName.toLowerCase();
      }
      this.ownerDocument = ownerDocument;
      this.childNodes = [];
      this.parentNode = null;
      this.namespaceURI = "http://www.w3.org/1999/xhtml";
    }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; }
    appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.childNodes.push(n); return n; }
    insertBefore(n, b) { if (!b) return this.appendChild(n); if (n.parentNode) n.parentNode.removeChild(n); const i = this.childNodes.indexOf(b); this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); n.parentNode = this; return n; }
    removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; }
    addEventListener() {}
    removeEventListener() {}
  }
  const fakeDocument = new MiniNode(9, "#document", null);
  fakeDocument.ownerDocument = fakeDocument;
  fakeDocument.createElement = (tag) => new MiniNode(1, String(tag).toUpperCase(), fakeDocument);
  fakeDocument.createTextNode = (t) => new MiniNode(3, String(t), fakeDocument);
  fakeDocument.body = fakeDocument.createElement("body");
  fakeDocument.activeElement = null;
  fakeDocument.addEventListener = (type, fn, cap) => {
    if (type === "click") listeners.push({ fn, cap });
  };
  fakeDocument.removeEventListener = (type, fn, cap) => {
    const idx = listeners.findIndex((x) => x.fn === fn && x.cap === cap);
    if (idx >= 0) listeners.splice(idx, 1);
  };
  const container = fakeDocument.createElement("div");
  fakeDocument.body.appendChild(container);
  class FakeIFrame {}
  const fakeWin = {
    document: fakeDocument,
    location: { hostname: "www.gowayfind.com", pathname: "/events/tampa/parade" },
    navigator: { userAgent: MOBILE_SAFARI },
    HTMLIFrameElement: FakeIFrame,
    Node: MiniNode,
    Element: MiniNode,
    HTMLElement: MiniNode,
  };
  fakeDocument.defaultView = fakeWin;

  globalThis.document = fakeDocument;
  globalThis.window = fakeWin;

  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const root = createRoot(container);
    flushSync(() => {
      root.render(
        createElement(
          "div",
          null,
          createElement(Beacon, { surface: "florida_event_page" }),
          createElement(Beacon, { surface: "event_nearby_picks" }),
        ),
      );
    });
    await new Promise((r) => setTimeout(r, 20));
    ok(
      activeBeaconCount() === 2 && listeners.length === 1,
      `two mounted CommerceClickBeacons share exactly 1 document click listener (active=${activeBeaconCount()}, listeners=${listeners.length})`,
    );
    flushSync(() => {
      root.unmount();
    });
    await new Promise((r) => setTimeout(r, 20));
    ok(
      activeBeaconCount() === 0 && listeners.length === 0,
      `unmounting all beacons cleans up the shared listener (active=${activeBeaconCount()}, listeners=${listeners.length})`,
    );
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
}

globalThis.fetch = realFetch;

if (fail.length) {
  console.error(`test-bm3-taps: FAIL (${fail.length} failed, ${pass} passed)`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(
  `test-bm3-taps: OK — ${pass} assertions (Clipp CJ click attribution + sales join, /api/viator/go same-host Referer page attribution, synchronous wf_ad_ctx flush on owned CTAs, pageKeyFromPath + beacon page stamping, card-body bypass & seasonal sync fixes, repeat click_id replacement, TourStrip instrumentation, singleton CommerceClickBeacon)`,
);
