#!/usr/bin/env node
/**
 * scripts/test-route-js-budget-wave2.mjs — Locks Wave 2B route JS bundle splits:
 *   1. Static import-graph walls (recursive walker with positive controls) proving
 *      heavy client dependencies cannot creep back into first-load bundles for
 *      /layout, /christmas-in-florida, /guides/[slug], and /florida-events/[slug].
 *   2. Executed SSR & JSDOM component proofs (flushSync only — zero React.act(),
 *      safe under NODE_ENV=production) covering SeasonalEditorialPage, isNativeQuick,
 *      EventSignIn, EventLogVisit, GuidePickOffer, GuidePickDecision, CreatorAppleMap,
 *      EventPlaceRail / RailControls, RemindMe / eventReminderCore, WayfindPlannerLoader,
 *      and SSR-preserving next/dynamic CreatorAppleMap + synchronous RailCard in GuideMapExplorer.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

let passed = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) passed += 1;
  else failures.push(msg);
}

// ── Recursive static import graph walker (ignores dynamic `import(...)`) ─────
const STATIC_IMPORT_RX = /\b(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;

function resolveLocal(fromAbs, spec) {
  if (!spec.startsWith(".")) return null;
  const base = path.resolve(path.dirname(fromAbs), spec);
  for (const cand of [base, base + ".js", base + ".mjs", path.join(base, "index.js")]) {
    if (existsSync(cand) && !cand.endsWith(".css") && !cand.endsWith(".json")) return cand;
  }
  return null;
}

function collectStaticReachable(entryRel) {
  const startAbs = path.join(ROOT, entryRel);
  const visitedFiles = new Set();
  const barePackages = new Set();
  const queue = [startAbs];
  while (queue.length) {
    const cur = queue.pop();
    if (visitedFiles.has(cur) || !existsSync(cur)) continue;
    visitedFiles.add(cur);
    const src = stripComments(readFileSync(cur, "utf8"));
    let m;
    STATIC_IMPORT_RX.lastIndex = 0;
    while ((m = STATIC_IMPORT_RX.exec(src)) !== null) {
      const spec = m[1];
      if (!spec.startsWith(".")) {
        barePackages.add(spec);
        continue;
      }
      const next = resolveLocal(cur, spec);
      if (next && !visitedFiles.has(next)) queue.push(next);
    }
  }
  const relFiles = new Set([...visitedFiles].map((f) => path.relative(ROOT, f).split(path.sep).join("/")));
  return { relFiles, barePackages };
}

function assertWall(entryRel, forbiddenFiles, forbiddenPkgs = [], label = entryRel) {
  const { relFiles, barePackages } = collectStaticReachable(entryRel);
  for (const f of forbiddenFiles) {
    ok(!relFiles.has(f), `${label} must NOT statically reach ${f}`);
  }
  for (const pkg of forbiddenPkgs) {
    ok(!barePackages.has(pkg), `${label} must NOT statically import package ${pkg}`);
  }
}

// ── 0. Positive controls on the static graph walker ──────────────────────────
{
  const couponsGraph = collectStaticReachable("lib/coupons.js");
  ok(couponsGraph.relFiles.has("lib/clippOffers.js"), "positive control: static walker detects lib/coupons.js -> lib/clippOffers.js");
  const reminderGraph = collectStaticReachable("lib/eventReminder.js");
  ok(reminderGraph.relFiles.has("lib/eventReminderCore.js"), "positive control: static walker detects lib/eventReminder.js -> lib/eventReminderCore.js");
  const supabaseGraph = collectStaticReachable("lib/supabase.js");
  ok(supabaseGraph.barePackages.has("@supabase/supabase-js"), "positive control: static walker detects lib/supabase.js -> @supabase/supabase-js");
}

// ── 1. Static import-graph walls across all Wave 2B boundaries ───────────────
assertWall(
  "app/components/SeasonalEditorialPage.js",
  [
    "app/components/EventWhere.js",
    "app/components/EventNearbyCards.js",
    "app/components/EventStayCards.js",
    "app/components/IconicPlaceCard.js",
    "app/components/RailCard.js",
    "lib/coupons.js",
    "lib/clippOffers.js",
  ],
  ["@supabase/supabase-js"],
  "SeasonalEditorialPage.js (/christmas-in-florida & seasonal hubs)",
);

for (const authComp of ["app/components/EventSignIn.js", "app/components/EventLogVisit.js"]) {
  assertWall(authComp, ["lib/supabase.js"], ["@supabase/supabase-js"], `${authComp} (/florida-events/[slug])`);
}

for (const nativeCaller of [
  "app/components/NativeShellInit.js",
  "app/components/NativeOfflineOverlay.js",
  "app/components/GoogleTags.js",
  "app/components/MetaPixel.js",
  "app/components/PostHogProvider.js",
  "lib/attribution.js",
  "lib/preserveRedirectParams.js",
]) {
  assertWall(nativeCaller, ["lib/native.js"], ["@capacitor/core"], `${nativeCaller} (/layout & attribution)`);
}
assertWall("lib/native.js", [], ["@capacitor/core"], "lib/native.js (lazy Capacitor bridge)");

assertWall(
  "app/components/WayfindPlannerLoader.js",
  ["lib/plannerProactive.js", "lib/landingCities.js", "lib/organizeTrips.js"],
  ["@capacitor/core", "@supabase/supabase-js"],
  "WayfindPlannerLoader.js (/layout)",
);

assertWall(
  "app/guides/[slug]/GuidePickOffer.js",
  ["lib/guidePickOffers.js", "lib/guideCta.js", "lib/coupons.js", "lib/clippOffers.js", "lib/eventTicketDeals.js"],
  [],
  "GuidePickOffer.js (/guides/[slug])",
);

assertWall(
  "app/guides/[slug]/GuidePickDecision.js",
  ["lib/guideInlineBook.js", "lib/intentPartnerPicks.js", "lib/partnerOfferRegistry.js"],
  [],
  "GuidePickDecision.js (/guides/[slug])",
);

assertWall(
  "app/components/CreatorAppleMap.js",
  ["lib/appleMapsRuntime.js", "lib/appleParking.js", "lib/appleEventRouting.js", "lib/creatorAppleMap.js", "lib/mapPinStandard.js"],
  [],
  "CreatorAppleMap.js (/guides/[slug])",
);

assertWall(
  "app/components/IntentPartnerPick.js",
  ["lib/coupons.js", "lib/clippOffers.js", "lib/dealSheet.js", "lib/orderInFeatured.js", "lib/couponWallet.js"],
  [],
  "IntentPartnerPick.js (/guides/[slug] & landings)",
);

assertWall(
  "app/components/EventPlaceRail.js",
  [
    "app/components/RailCard.js",
    "app/components/RemindMe.js",
    "lib/eventReminder.js",
    "lib/coupons.js",
    "lib/creatorSignals.js",
  ],
  [],
  "EventPlaceRail.js (RailControls split)",
);

assertWall(
  "app/components/GuideMapExplorer.js",
  [
    "app/components/CreatorAppleMap.js",
    "lib/creatorAppleMap.js",
    "lib/appleMapsRuntime.js",
    "lib/appleParking.js",
  ],
  [],
  "GuideMapExplorer.js (dynamic CreatorAppleMap wall)",
);

assertWall(
  "app/components/RemindMe.js",
  ["lib/eventReminder.js"],
  [],
  "RemindMe.js (/florida-events/[slug] & /)",
);

// ── 2. SSR-preserving next/dynamic boundary & synchronous RailCard ───────────
{
  const explorerSrc = stripComments(read("app/components/GuideMapExplorer.js"));
  ok(
    /const CreatorAppleMap = dynamic\(\s*\(\)\s*=>\s*import\(\s*["']\.\/CreatorAppleMap["']\s*\)\s*\)/.test(explorerSrc)
      && /import RailCard from ["']\.\/RailCard["']/.test(explorerSrc),
    "GuideMapExplorer uses default ssr:true next/dynamic for CreatorAppleMap and keeps RailCard synchronous for SSR/JSDOM guide cards",
  );
  const { default: GuideMapExplorer } = await loadComponent(path.join(ROOT, "app/components/GuideMapExplorer.js"), ROOT);
  const gmeHtml = renderToStaticMarkup(React.createElement(GuideMapExplorer, {
    spots: [
      { id: "spot-1", name: "Spot One", href: "#spot-1", groups: ["a"] },
      { id: "spot-2", name: "Spot Two", href: "#spot-2", groups: ["a"] },
      { id: "spot-3", name: "Spot Three", href: "#spot-3", groups: ["a"] },
    ],
    renderMap: () => React.createElement("div", { "data-test-map": "1" }),
  }));
  ok(
    gmeHtml.includes('href="#spot-1"') && gmeHtml.includes("Spot One"),
    "GuideMapExplorer synchronously emits RailCard entry links in SSR markup",
  );
}

// ── 3. Executed SSR check: SeasonalEditorialPage zero-JS where card ──────────
{
  const { default: SeasonalEditorialPage } = await loadComponent(path.join(ROOT, "app/components/SeasonalEditorialPage.js"), ROOT);
  const html = renderToStaticMarkup(React.createElement(SeasonalEditorialPage, {
    title: "Christmas in Florida",
    summary: "Holiday light shows and boat parades across Florida.",
    region: "Florida",
    facts: { when: "November to January", cost: "Varies", audience: "Families" },
    jumpHref: "#plan",
    jumpLabel: "Choose your plan",
  }, React.createElement("div", { id: "plan" }, "Plan content")));
  ok(html.includes('id="event-location"') && html.includes('data-event-section="Map &amp; directions"'), "SeasonalEditorialPage renders standard #event-location landmark");
  ok(html.includes("Where it is") && html.includes('<h2 class="wfw-name">Florida</h2>'), "SeasonalEditorialPage renders Where it is heading and region");
  ok(!html.includes(".wf-place-card{"), "SeasonalEditorialPage does not emit unused 70KB WF_PLACE_CARD_CSS");
  ok(html.length < 30000, `SeasonalEditorialPage static HTML stays lean without 70KB place-card CSS (${html.length} bytes)`);
}

// ── 4. Executed parity check: isNativeQuick vs lib/native.js ─────────────────
{
  const quick = await import("../lib/isNativeQuick.js");
  const full = await import("../lib/native.js");
  const origWin = Object.getOwnPropertyDescriptor(globalThis, "window");
  const origNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const setEnv = (win, ua) => {
    Object.defineProperty(globalThis, "window", { value: win, configurable: true, writable: true });
    Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua }, configurable: true, writable: true });
  };
  try {
    setEnv({}, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605");
    ok(quick.isNative() === false && full.isNative() === false, "web Safari UA: both isNative implementations return false");
    setEnv({}, "Mozilla/5.0 (iPhone) WayfindNative/1.0");
    ok(quick.isNative() === true && full.isNative() === true, "WayfindNative UA: both isNative implementations return true");
    setEnv({ webkit: { messageHandlers: { bridge: {} } } }, "Mozilla/5.0");
    ok(quick.isNative() === true && full.isNative() === true, "iOS WKWebView bridge: both isNative implementations return true");
    setEnv({ androidBridge: {} }, "Mozilla/5.0");
    ok(quick.isNative() === true && full.isNative() === true, "Android bridge: both isNative implementations return true");
    setEnv({ Capacitor: { isNativePlatform: () => true } }, "Mozilla/5.0");
    ok(quick.isNative() === true && full.isNative() === true, "window.Capacitor.isNativePlatform(): both return true");
  } finally {
    if (origWin) Object.defineProperty(globalThis, "window", origWin); else delete globalThis.window;
    if (origNav) Object.defineProperty(globalThis, "navigator", origNav); else delete globalThis.navigator;
  }
}

// ── 5. Executed parity & SSR checks: split lib modules ───────────────────────
{
  const ctaSplit = await import("../lib/guidePickOfferCta.js");
  const offersFull = await import("../lib/guidePickOffers.js");
  ok(ctaSplit.PICK_OFFER_CTA === "Check dates and price" && offersFull.PICK_OFFER_CTA === ctaSplit.PICK_OFFER_CTA, "PICK_OFFER_CTA matches across guidePickOfferCta and guidePickOffers");
  const { default: GuidePickOffer } = await loadComponent(path.join(ROOT, "app/guides/[slug]/GuidePickOffer.js"), ROOT);
  const entry = offersFull.guidePickOffers("things-to-do-sarasota", { id: "lido-mangrove-tunnels" });
  const offerHtml = renderToStaticMarkup(React.createElement(GuidePickOffer, { entry, slug: "things-to-do-sarasota" }));
  ok(offerHtml.includes("Check dates and price") && offerHtml.includes("108117P1"), "GuidePickOffer renders verified offer and CTA with decoupled constant");

  const inlineSplit = await import("../lib/guideInlineBookConfig.js");
  const inlineFull = await import("../lib/guideInlineBook.js");
  ok(inlineSplit.GUIDE_INLINE_BOOK_KEY === inlineFull.GUIDE_INLINE_BOOK_KEY, "GUIDE_INLINE_BOOK_KEY parity between config and full module");
  ok(
    inlineSplit.inlineBookConfig("things-to-do-orlando-not-theme-parks", 0)?.book?.match === "airboat"
      && inlineSplit.inlineBookVariant("user-42") === inlineFull.inlineBookVariant("user-42"),
    "inlineBookConfig & inlineBookVariant parity",
  );
  const { default: GuidePickDecision } = await loadComponent(path.join(ROOT, "app/guides/[slug]/GuidePickDecision.js"), ROOT);
  const decHtml = renderToStaticMarkup(React.createElement(GuidePickDecision, { slug: "things-to-do-orlando-not-theme-parks", pickIndex: 0 }));
  ok(decHtml.includes('data-guide-exp-sentinel="1"') && !decHtml.includes("<a "), "GuidePickDecision SSR renders sentinel only");

  const remCore = await import("../lib/eventReminderCore.js");
  const remFull = await import("../lib/eventReminder.js");
  const sampleFacts = { slug: "tampa-test", name: "Test Show", start_date: "2026-12-20", end_date: "2026-12-20", start_time: "19:00", tz: "America/New_York" };
  ok(
    JSON.stringify(remCore.reminderNights(sampleFacts, "2026-12-10")) === JSON.stringify(remFull.reminderNights(sampleFacts, "2026-12-10")),
    "reminderNights parity between eventReminderCore and eventReminder",
  );
  const nowMs = Date.parse("2026-12-10T15:00:00Z");
  ok(
    JSON.stringify(remCore.reminderOptions(sampleFacts, "2026-12-20", nowMs)) === JSON.stringify(remFull.reminderOptions(sampleFacts, "2026-12-20", nowMs)),
    "reminderOptions parity between eventReminderCore and eventReminder",
  );
  const { default: RemindMe } = await loadComponent(path.join(ROOT, "app/components/RemindMe.js"), ROOT);
  const remHtml = renderToStaticMarkup(React.createElement(RemindMe, { facts: sampleFacts, variant: "page", now: nowMs }));
  ok(remHtml.includes("Remind me") && remHtml.includes('aria-haspopup="dialog"'), "RemindMe renders accessible reminder button via eventReminderCore");
}

// ── 6. Executed SSR check: EventPlaceRail via RailControls ───────────────────
{
  const { default: EventPlaceRail } = await loadComponent(path.join(ROOT, "app/components/EventPlaceRail.js"), ROOT);
  const railHtml = renderToStaticMarkup(React.createElement(
    EventPlaceRail,
    { title: "Nearby places", description: "Top picks.", label: "Nearby", count: 4 },
    React.createElement("li", { key: "1" }, "A"),
    React.createElement("li", { key: "2" }, "B"),
    React.createElement("li", { key: "3" }, "C"),
    React.createElement("li", { key: "4" }, "D"),
  ));
  ok(railHtml.includes("wf-rail-nav") && railHtml.includes("<b>1</b> of <b>4</b>"), "EventPlaceRail renders RailNav position counter from RailControls");
  ok(railHtml.includes('aria-label="Previous places"') && railHtml.includes('aria-label="Next places"'), "EventPlaceRail renders paging buttons from RailControls");
  ok(railHtml.includes("data-rail-dots="), "EventPlaceRail renders RailDots from RailControls");
}

// ── 7. Executed JSDOM checks (flushSync only — production-safe, no React.act) ─
{
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: "https://www.gowayfind.com/florida-events/test-event",
  });
  const origWin = Object.getOwnPropertyDescriptor(globalThis, "window");
  const origDoc = Object.getOwnPropertyDescriptor(globalThis, "document");
  const origIO = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver");
  const origBC = Object.getOwnPropertyDescriptor(globalThis, "BroadcastChannel");
  const origSetInterval = globalThis.setInterval;
  const appendedScripts = [];
  const openedChannels = new Set();
  const openedIntervals = new Set();
  if (typeof globalThis.BroadcastChannel === "function") {
    const NativeBC = globalThis.BroadcastChannel;
    Object.defineProperty(globalThis, "BroadcastChannel", {
      value: class TrackedBroadcastChannel extends NativeBC {
        constructor(...args) {
          super(...args);
          openedChannels.add(this);
        }
      },
      configurable: true,
      writable: true,
    });
  }
  globalThis.setInterval = (...args) => {
    const id = origSetInterval(...args);
    openedIntervals.add(id);
    if (id && typeof id.unref === "function") id.unref();
    return id;
  };
  Object.defineProperty(globalThis, "window", { value: dom.window, configurable: true, writable: true });
  Object.defineProperty(globalThis, "document", { value: dom.window.document, configurable: true, writable: true });

  let ioCb = null;
  Object.defineProperty(globalThis, "IntersectionObserver", {
    value: class {
      constructor(cb) { ioCb = cb; }
      observe() {}
      disconnect() {}
    },
    configurable: true,
    writable: true,
  });

  const origAppend = dom.window.document.head.appendChild.bind(dom.window.document.head);
  const appendedNodes = [];
  dom.window.document.head.appendChild = (node) => {
    if (node && node.tagName === "SCRIPT") {
      appendedScripts.push(node.src || "");
      appendedNodes.push(node);
    }
    return origAppend(node);
  };

  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const { loadAppleMapKit, resetAppleMapKitLoaderForTests } = await import("../lib/appleMapsLoader.js");

    // 7a. appleMapsLoader rejects placeholder tokens without injecting a script
    resetAppleMapKitLoaderForTests();
    let rejected = false;
    try { await loadAppleMapKit("placeholder"); } catch { rejected = true; }
    ok(rejected && appendedScripts.length === 0, "appleMapsLoader refuses placeholder token without injecting MapKit script");

    // 7b. CreatorAppleMap defers until intersect, then injects MapKit synchronously
    resetAppleMapKitLoaderForTests();
    process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN = "wf-wave2b-synthetic-test-token";
    const { default: CreatorAppleMap } = await loadComponent(path.join(ROOT, "app/components/CreatorAppleMap.js"), ROOT);
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);
    flushSync(() => {
      root.render(React.createElement(CreatorAppleMap, {
        places: [{ id: "p1", name: "Spot", lat: 27.9, lng: -82.4 }],
        deferUntilVisible: true,
      }));
    });
    ok(appendedScripts.length === 0, "CreatorAppleMap does not inject MapKit script while offscreen");
    flushSync(() => { ioCb([{ isIntersecting: true }]); });
    ok(appendedScripts.some((s) => s.includes("cdn.apple-mapkit.com/mk/6/mapkit.core.js")), "CreatorAppleMap injects MapKit script synchronously on viewport entry via appleMapsLoader");
    // Settle the injected script so loadAppleMapKit's 15s watchdog clears cleanly before teardown.
    for (const s of appendedNodes) s.dispatchEvent(new dom.window.Event("error"));
    flushSync(() => { root.unmount(); });

    // 7c. EventSignIn renders signed-out pill cleanly with lazy Supabase
    const { default: EventSignIn } = await loadComponent(path.join(ROOT, "app/components/EventSignIn.js"), ROOT);
    const root2 = createRoot(rootEl);
    flushSync(() => {
      root2.render(React.createElement(EventSignIn, { returnPath: "/florida-events/test-event" }));
    });
    const signInAnchor = rootEl.querySelector("a.wf-signin-button");
    ok(!!signInAnchor && /Sign in/.test(signInAnchor.textContent || "") && (signInAnchor.getAttribute("href") || "").includes("return=%2Fflorida-events%2Ftest-event"), "EventSignIn mounts cleanly with lazy Supabase and preserves return link");
    flushSync(() => { root2.unmount(); });

    // 7d. EventLogVisit mounts cleanly without eager Supabase import
    const { default: EventLogVisit } = await loadComponent(path.join(ROOT, "app/components/EventLogVisit.js"), ROOT);
    const root3 = createRoot(rootEl);
    flushSync(() => {
      root3.render(React.createElement(EventLogVisit, { eventId: "ev-1", eventName: "Test Event" }));
    });
    ok(rootEl.innerHTML === "", "EventLogVisit stays non-blocking before lazy auth check resolves");
    flushSync(() => { root3.unmount(); });
  } finally {
    // Close any BroadcastChannel handles and unref/clear any auto-refresh intervals
    // opened by lazy Supabase GoTrueClient instances when NEXT_PUBLIC_SUPABASE_URL is set,
    // so neither pass nor failure paths can hang Node.
    for (const id of openedIntervals) clearInterval(id);
    for (const ch of openedChannels) { try { ch.close(); } catch {} }
    globalThis.setInterval = origSetInterval;
    if (origBC) Object.defineProperty(globalThis, "BroadcastChannel", origBC); else delete globalThis.BroadcastChannel;
    delete process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN;
    if (origWin) Object.defineProperty(globalThis, "window", origWin); else delete globalThis.window;
    if (origDoc) Object.defineProperty(globalThis, "document", origDoc); else delete globalThis.document;
    if (origIO) Object.defineProperty(globalThis, "IntersectionObserver", origIO); else delete globalThis.IntersectionObserver;
    dom.window.close();
  }
}

if (failures.length) {
  console.error(`test-route-js-budget-wave2: FAIL — ${failures.length} of ${passed + failures.length} assertions failed`);
  for (const f of failures) console.error("  FAIL:", f);
  process.exit(1);
}

assert.ok(passed >= 65, `expected at least 65 assertions, got ${passed}`);
console.log(`test-route-js-budget-wave2: OK — ${passed} assertions passed (static import-graph walls across /layout, /christmas-in-florida, /guides/[slug], /florida-events/[slug]; SSR + JSDOM production-safe execution verified)`);
// Only reached when failures.length === 0 and passed >= 65; GoTrueClient handles are also
// explicitly closed in section 7's finally block above.
if (failures.length === 0) process.exit(0);
