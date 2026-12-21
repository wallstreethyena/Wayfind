#!/usr/bin/env node
// scripts/test-seo-20261207-isr-perf.mjs — locks:
//   1. P0-2 (SEO audit 2026-12-07): city landing pages (/restaurants/[city],
//      /things-to-do/[city], /beaches/[city], /nightlife/[city]) render their
//      ranked shortlist synchronously inside <main> (no <Suspense fallback=
//      "Loading the ranked shortlist."> streaming blindspot) and mount FieldVitals.
//   2. Req 6 (Real Mobile & Desktop Core Web Vitals p75 targets):
//      LCP <= 2.5s (2500ms), INP <= 200ms, CLS <= 0.1 enforced separately for
//      mobile vs. desktop across lib/fieldVitals.js, ops/performance-budgets.json,
//      PostHogProvider sitewide fallback, and Command Center alerts/queries.
//
// Zero network, zero ambient process.env reads, zero caching changes.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { LANDING_CITIES } from "../lib/landingCities.js";
import {
  CWV_DEVICES,
  CWV_GOOD_THRESHOLDS,
  CWV_MOBILE_BREAKPOINT_PX,
  cwvDeviceClass,
  cwvMeetsTarget,
  cwvTargetFor,
  evaluateCwvP75ByDevice,
  startFieldVitals,
  vitalsProps,
} from "../lib/fieldVitals.js";
import { computeAlerts } from "../lib/commandCenter/alerts.js";
import { LANDING_RAIL_SSR_SEED_LIMIT, ssrPartnerInventory, ssrTourStripItems } from "../lib/landingRails.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const fail = [];
let pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const SB = "https://sb.seo-20261207-isr-perf.invalid";
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE", "INSIDER_ENABLED",
]) delete process.env[k];
process.env.WAYFIND_GATE = "shut";
process.env.SUPABASE_URL = SB;
process.env.SUPABASE_SERVICE_ROLE_KEY = "guard-service-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = SB;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "guard-anon-key";
process.env.VERCEL_ENV = "production";

globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

const landing = await loadComponent(path.join(ROOT, "lib/landing.js"), ROOT);
const page = await loadComponent(path.join(ROOT, "lib/landingPage.js"), ROOT);

const MI_PER_DEG_LAT = 3958.8 * Math.PI / 180;
const TYPES = {
  restaurants: { types: ["restaurant", "food", "point_of_interest"], primaryType: "restaurant", category: "food" },
  "things-to-do": { types: ["museum", "tourist_attraction", "point_of_interest"], primaryType: "museum", category: "attractions" },
  beaches: { types: ["beach", "natural_feature", "point_of_interest"], primaryType: "beach", category: "beach" },
  nightlife: { types: ["cocktail_bar", "bar", "point_of_interest"], primaryType: "cocktail_bar", category: "nightlife" },
};
let seq = 0;
function makeRows(catSlug, city, count) {
  return Array.from({ length: count }, (_, i) => {
    const id = ("ChIJSync" + String(seq++).padStart(5, "0") + "P" + String(i).padStart(3, "0")).padEnd(27, "z");
    const label = catSlug === "beaches" ? `Sarasota Beach ${i + 1}` : `Sync ${catSlug} Spot ${i + 1}`;
    return {
      place_id: id,
      id,
      name: label,
      rating: 4.5 + (i % 4) / 10,
      userRatingCount: 600 + i * 50,
      formattedAddress: `${100 + i} Bayfront Dr, ${city.name}, FL`,
      businessStatus: "OPERATIONAL",
      location: { latitude: city.lat + (i * 0.25) / MI_PER_DEG_LAT, longitude: city.lng },
      photoRef: null,
      ...TYPES[catSlug],
    };
  });
}

// ── 1. P0-2: Core LANDING_CITIES render synchronously inside <main> ─────────
const SARASOTA = LANDING_CITIES.sarasota;
for (const catSlug of ["restaurants", "things-to-do", "beaches", "nightlife"]) {
  const inventoryRows = makeRows(catSlug, SARASOTA, 5);
  const res = page.LandingRoute({ catSlug, citySlug: "sarasota", rankOpts: { inventoryRows } });
  ok(res && typeof res.then === "function",
    `LandingRoute(${catSlug}, sarasota) returns a Promise (direct async LandingPage), not a <Suspense> element`);
  const el = await res;
  const html = renderToStaticMarkup(el);
  ok(html.startsWith("<main"), `${catSlug}/sarasota renders <main> synchronously at root`);
  ok(/<h1[^>]*>[^<]+ in Sarasota, FL<\/h1>/.test(html) && !/<h1[^>]*>[^<]*\bbest\b/i.test(html), `${catSlug}/sarasota emits its <h1> inside <main>`);
  ok(html.includes('id="wayfind-shortlist"'), `${catSlug}/sarasota renders #wayfind-shortlist synchronously`);
  ok(/class="[^"]*\bwf-place-card-list\b[^"]*"/.test(html), `${catSlug}/sarasota renders the ranked card list inside <main>`);
  ok(!/<style\b/i.test(html), `${catSlug}/sarasota emits zero inline <style> tags (WF_PLACE_CARD_CSS is externalized)`);
  ok(inventoryRows.every((r) => html.includes(r.name)), `${catSlug}/sarasota includes all ${inventoryRows.length} ranked venues in initial HTML`);
  ok(!html.includes("Loading the ranked shortlist"), `${catSlug}/sarasota has no "Loading the ranked shortlist" fallback`);
  ok(!/<!--\$\?-->|<template id="B:/.test(html), `${catSlug}/sarasota emits no Suspense streaming boundary`);
}

// ── 2. P0-2: Evergreen city parity + 404 negative control ───────────────────
{
  const NAPLES = landing.landingPair("restaurants", "naples").city;
  const inventoryRows = makeRows("restaurants", NAPLES, 9);
  const res = page.LandingRoute({
    catSlug: "restaurants",
    citySlug: "naples",
    rankOpts: { inventoryRows, photoReadyIds: async (ids) => new Set(ids) },
  });
  ok(res && typeof res.then === "function", "evergreen LandingRoute(restaurants, naples) returns a Promise");
  const html = renderToStaticMarkup(await res);
  ok(html.includes("Restaurants in and near Naples, FL") && /class="[^"]*\bwf-place-card-list\b[^"]*"/.test(html),
    "evergreen restaurants/naples renders heading and ranked list synchronously");
  ok(!html.includes("Loading the ranked shortlist"), "evergreen restaurants/naples has no Suspense fallback copy");
}
{
  let err = null;
  try {
    await page.LandingRoute({ catSlug: "restaurants", citySlug: "not-a-real-city" });
  } catch (e) {
    err = e;
  }
  ok(!!err && /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/.test(String(err.digest || err.message)),
    "negative control: LandingRoute rejects unknown city with Next.js notFound()");
}

// ── 3. Req 6: Published p75 "good" targets & mobile vs desktop tagging ──────
{
  ok(CWV_GOOD_THRESHOLDS.LCP === 2500 && CWV_GOOD_THRESHOLDS.INP === 200 && CWV_GOOD_THRESHOLDS.CLS === 0.1,
    "CWV_GOOD_THRESHOLDS pins LCP <= 2500ms, INP <= 200ms, CLS <= 0.1");
  ok(CWV_MOBILE_BREAKPOINT_PX === 768 && CWV_DEVICES.includes("mobile") && CWV_DEVICES.includes("desktop"),
    "mobile/desktop split uses the 768px breakpoint and tracks both device classes");
  ok(cwvDeviceClass({ innerWidth: 390 }) === "mobile" && cwvDeviceClass({ innerWidth: 767 }) === "mobile",
    "phone viewports (<768px) classify as mobile");
  ok(cwvDeviceClass({ innerWidth: 768 }) === "desktop" && cwvDeviceClass({ innerWidth: 1440 }) === "desktop",
    "desktop viewports (>=768px) classify as desktop");
  ok(cwvTargetFor("LCP") === 2500 && cwvTargetFor("INP") === 200 && cwvTargetFor("CLS") === 0.1 && cwvTargetFor("TTFB") === null,
    "cwvTargetFor maps LCP/INP/CLS to published targets and non-CWV metrics to null");

  // Exact boundary checks (inclusive <= passes; strictly greater fails).
  ok(cwvMeetsTarget("LCP", 2500) === true && cwvMeetsTarget("LCP", 2501) === false, "LCP target boundary: 2500ms passes, 2501ms fails");
  ok(cwvMeetsTarget("INP", 200) === true && cwvMeetsTarget("INP", 201) === false, "INP target boundary: 200ms passes, 201ms fails");
  ok(cwvMeetsTarget("CLS", 0.1) === true && cwvMeetsTarget("CLS", 0.101) === false, "CLS target boundary: 0.1 passes, 0.101 fails");
  ok(cwvMeetsTarget("TTFB", 800) === null, "non-CWV metrics return null meets_cwv_target");

  // Execute vitalsProps & startFieldVitals on BOTH mobile and desktop windows.
  for (const [label, width] of [["mobile", 390], ["desktop", 1440]]) {
    const captured = [];
    const win = {
      innerWidth: width,
      location: { pathname: "/restaurants/sarasota" },
      performance: { timeOrigin: 1796601600000 },
      posthog: { capture: (ev, props) => captured.push([ev, props]) },
      navigator: { userAgent: label === "mobile" ? "Mozilla/5.0 (iPhone)" : "Mozilla/5.0 (Macintosh)" },
      localStorage: { getItem: () => null },
    };
    const emit = (name, value, rating) => (cb) => cb({ name, value, rating, id: `${label}-${name}`, attribution: {} });
    const started = startFieldVitals(win, {
      release: "test-sha",
      load: async () => ({
        onLCP: emit("LCP", label === "mobile" ? 2400 : 2650, label === "mobile" ? "good" : "needs-improvement"),
        onINP: emit("INP", label === "mobile" ? 215 : 140, label === "mobile" ? "needs-improvement" : "good"),
        onCLS: emit("CLS", 0.08, "good"),
        onTTFB: emit("TTFB", 180, "good"),
        onFCP: emit("FCP", 950, "good"),
      }),
    });
    ok(started === true && startFieldVitals(win) === false, `${label}: startFieldVitals runs once per page load (_wfVitals idempotency)`);
    await new Promise((r) => setTimeout(r, 0));
    ok(captured.length === 5 && captured.every(([ev, p]) => ev === "web_vitals" && p.device === label),
      `${label}: emits 5 web_vitals events all tagged device="${label}"`);
    ok(captured.every(([, p]) => Object.values(p).every((v) => v === null || ["string", "number", "boolean"].includes(typeof v))),
      `${label}: every web_vitals payload property is a primitive or null`);
    const lcp = captured.find(([, p]) => p.metric === "LCP")[1];
    const inp = captured.find(([, p]) => p.metric === "INP")[1];
    const cls = captured.find(([, p]) => p.metric === "CLS")[1];
    ok(lcp.cwv_target === 2500 && lcp.meets_cwv_target === (label === "mobile"),
      `${label}: LCP carries cwv_target=2500 and accurate meets_cwv_target (${lcp.meets_cwv_target})`);
    ok(inp.cwv_target === 200 && inp.meets_cwv_target === (label === "desktop"),
      `${label}: INP carries cwv_target=200 and accurate meets_cwv_target (${inp.meets_cwv_target})`);
    ok(cls.cwv_target === 0.1 && cls.meets_cwv_target === true && cls.value === 80,
      `${label}: CLS carries cwv_target=0.1, meets_cwv_target=true, and thousandths value=80`);
  }

  // Separate mobile vs desktop p75 evaluation: neither device masks the other.
  const allGood = evaluateCwvP75ByDevice([
    { metric: "LCP", device: "mobile", p75: 2500, samples: 40 },
    { metric: "INP", device: "mobile", p75: 200, samples: 40 },
    { metric: "CLS", device: "mobile", p75: 0.1, samples: 40 },
    { metric: "LCP", device: "desktop", p75: 1900, samples: 35 },
    { metric: "INP", device: "desktop", p75: 110, samples: 35 },
    { metric: "CLS", device: "desktop", p75: 0.04, samples: 35 },
  ]);
  ok(allGood.ok === true && allGood.failures.length === 0
    && allGood.byDevice.mobile.LCP.pass && allGood.byDevice.desktop.INP.pass,
    "evaluateCwvP75ByDevice passes when both mobile and desktop p75 meet LCP<=2.5s, INP<=200ms, CLS<=0.1");

  const mobileFailOnly = evaluateCwvP75ByDevice([
    { metric: "LCP", device: "mobile", p75: 2750, samples: 50 },
    { metric: "LCP", device: "desktop", p75: 1500, samples: 50 },
    { metric: "INP", device: "mobile", p75: 220, samples: 50 },
    { metric: "CLS", device: "desktop", p75: 0.12, samples: 50 },
  ]);
  ok(mobileFailOnly.ok === false && mobileFailOnly.failures.length === 3
    && mobileFailOnly.failures.some((f) => f.device === "mobile" && f.metric === "LCP")
    && mobileFailOnly.failures.some((f) => f.device === "mobile" && f.metric === "INP")
    && mobileFailOnly.failures.some((f) => f.device === "desktop" && f.metric === "CLS"),
    "evaluateCwvP75ByDevice reports mobile and desktop p75 breaches independently");

  // Command Center computeAlerts agrees on mobile & desktop thresholds.
  const alerts = computeAlerts({
    fractionOfDay: 0.5,
    dailyHistory: [],
    webVitalsField: [
      { metric: "LCP", device: "mobile", p75: 2501, samples: 25 },
      { metric: "LCP", device: "desktop", p75: 2500, samples: 25 },
      { metric: "INP", device: "desktop", p75: 201, samples: 25 },
      { metric: "CLS", device: "mobile", p75: 0.11, samples: 25 },
    ],
  });
  ok(alerts.some((a) => a.id === "cwv_LCP_mobile") && !alerts.some((a) => a.id === "cwv_LCP_desktop")
    && alerts.some((a) => a.id === "cwv_INP_desktop") && alerts.some((a) => a.id === "cwv_CLS_mobile"),
    "Command Center computeAlerts fires per-device alerts at LCP>2500ms, INP>200ms, CLS>0.1");

  // Cross-file parity: ops/performance-budgets.json matches published p75 targets.
  const budgets = JSON.parse(readFileSync(path.join(ROOT, "ops/performance-budgets.json"), "utf8"));
  ok(budgets.fieldP75?.largestContentfulPaintMs === 2500
    && budgets.fieldP75?.interactionToNextPaintMs === 200
    && budgets.fieldP75?.cumulativeLayoutShift === 0.1,
    "ops/performance-budgets.json pins fieldP75 to 2500ms / 200ms / 0.1");

  // Positive control for vitalsProps on desktop route directly.
  const deskProp = vitalsProps({ name: "LCP", value: 1850, rating: "good", id: "d1", attribution: { target: "h1" } }, { win: { innerWidth: 1280, location: { pathname: "/places/lummus-park-miami-beach" } }, route: "/places/lummus-park-miami-beach" });
  ok(deskProp.device === "desktop" && deskProp.cwv_target === 2500 && deskProp.meets_cwv_target === true && deskProp.lcp_target === "h1",
    "vitalsProps attaches desktop device class, cwv_target, meets_cwv_target, and LCP target");
}

// ── 4. Source contracts (comment-stripped, with positive controls) ──────────
{
  const landingPageCode = strip(readFileSync(path.join(ROOT, "lib/landingPage.js"), "utf8"));
  ok(/export function LandingRoute\(/.test(landingPageCode) && /return LandingPage\(/.test(landingPageCode),
    "positive control: lib/landingPage.js exports LandingRoute delegating directly to LandingPage()");
  ok(!/\bSuspense\b/.test(landingPageCode), "lib/landingPage.js does not import or render Suspense");
  ok(!/Loading the ranked shortlist/.test(landingPageCode), "lib/landingPage.js contains no Suspense loading placeholder copy");
  ok(/import FieldVitals from "\.\.\/app\/components\/FieldVitals\.js"/.test(landingPageCode) && /<FieldVitals\s*\/>/.test(landingPageCode),
    "lib/landingPage.js mounts <FieldVitals /> so all 77 city landing pages report real-user CWV");
  ok(!/\bWF_PLACE_CARD_CSS\b/.test(landingPageCode) && !/<style\b/.test(landingPageCode),
    "lib/landingPage.js no longer imports or inlines WF_PLACE_CARD_CSS into a <style> tag");
  ok(/import\s+["']\.\.\/app\/components\/wfPlaceCard\.css["']/.test(landingPageCode)
    && /import\s+["']\.\.\/app\/components\/cityLanding\.css["']/.test(landingPageCode),
    "lib/landingPage.js imports external static stylesheets wfPlaceCard.css and cityLanding.css");

  const { WF_PLACE_CARD_CSS } = await loadComponent(path.join(ROOT, "app/components/css.js"), ROOT);
  const staticCardCss = readFileSync(path.join(ROOT, "app/components/wfPlaceCard.css"), "utf8");
  ok(staticCardCss.trim() === String(WF_PLACE_CARD_CSS || "").trim() && staticCardCss.length > 50000,
    "app/components/wfPlaceCard.css stays byte-for-byte identical to WF_PLACE_CARD_CSS in app/components/css.js");

  const layoutCode = strip(readFileSync(path.join(ROOT, "app/layout.js"), "utf8"));
  ok(!/wfPlaceCard\.css|cityLanding\.css/.test(layoutCode),
    "app/layout.js does not import city landing CSS (keeps '/' lean)");

  // SSR rail seeds stay compact: strip raw partner URLs/chips and cap partner seed at LANDING_RAIL_SSR_SEED_LIMIT.
  const manyTours = Array.from({ length: 24 }, (_, i) => ({
    code: `25738P${i + 1}`,
    provider: "viator",
    title: `Sarasota Kayak Adventure ${i + 1}`,
    url: `https://www.viator.com/tours/Sarasota/Kayak-${i + 1}/d25738-25738P${i + 1}?mcid=42383&pid=P00320881`,
    image: `https://media.example.test/${i + 1}.jpg`,
    rating: 4.8,
    reviews: 300 - i,
    fromPrice: 55 + i,
    duration: "2h",
    categories: ["kayaking"],
    chips: [{ key: "kayaking", icon: "🛶", label: "Kayaking" }],
    sellingOut: false,
    city: "Sarasota",
  }));
  const partnerSeed = await ssrPartnerInventory({
    city: "Sarasota",
    intent: "best-of",
    serve: async () => ({ dark: false, items: manyTours }),
  });
  ok(Array.isArray(partnerSeed) && partnerSeed.length === LANDING_RAIL_SSR_SEED_LIMIT
    && partnerSeed.every((row) => !("url" in row) && !("chips" in row) && !("sellingOut" in row)),
    `ssrPartnerInventory caps SSR seed to ${LANDING_RAIL_SSR_SEED_LIMIT} rows and strips raw url/chips bloat`);
  const tourSeed = await ssrTourStripItems({
    lat: 27.3364,
    lng: -82.5307,
    serve: async () => ({ dark: false, items: manyTours }),
  });
  ok(Array.isArray(tourSeed) && tourSeed.length === 12
    && tourSeed.every((row) => !("url" in row) && !("chips" in row) && row._pidVerified === true),
    "ssrTourStripItems strips raw partner url/chips bloat and marks verified pid rows");

  for (const cat of ["restaurants", "things-to-do", "beaches", "nightlife"]) {
    const routeSrc = strip(readFileSync(path.join(ROOT, `app/${cat}/[city]/page.js`), "utf8"));
    ok(/LandingRoute\(/.test(routeSrc), `app/${cat}/[city]/page.js still routes through LandingRoute`);
  }

  const providerCode = strip(readFileSync(path.join(ROOT, "app/components/PostHogProvider.js"), "utf8"));
  ok(/import\("\.\.\/\.\.\/lib\/fieldVitals\.js"\)/.test(providerCode) && /startFieldVitals\(window/.test(providerCode),
    "PostHogProvider lazily starts startFieldVitals sitewide for pages without a route-level vitals mount");

  const phSource = strip(readFileSync(path.join(ROOT, "lib/commandCenter/sources/posthog.js"), "utf8"));
  ok(/GROUP BY metric, device/.test(phSource) && /quantile\(0\.75\)/.test(phSource),
    "PostHog CWV query computes p75 grouped separately by metric and device");

  const panelRoute = strip(readFileSync(path.join(ROOT, "app/api/command-center/[panel]/route.js"), "utf8"));
  ok(/thresholds:\s*\{\s*LCP:\s*2500,\s*INP:\s*200,\s*CLS:\s*0\.1\s*\}/.test(panelRoute),
    "Command Center health API exposes exact { LCP: 2500, INP: 200, CLS: 0.1 } thresholds");
}

if (fail.length) {
  console.error(`test-seo-20261207-isr-perf: FAIL — ${fail.length} failure(s), ${pass} passed`);
  for (const m of fail) console.error("  ✗ " + m);
  process.exit(1);
}
console.log(`test-seo-20261207-isr-perf: OK — ${pass} assertions (P0-2 synchronous city landing HTML + Req 6 mobile/desktop p75 CWV targets LCP<=2.5s INP<=200ms CLS<=0.1)`);
