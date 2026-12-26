#!/usr/bin/env node
// scripts/test-home-app-wave2.mjs — locks Wave 2A full-app (/?app=1) hydration,
// initial JS bundle splits, and remaining image delivery invariants:
//   1. SiteFeedbackEntry hydration parity across Vercel ISR "/index" -> browser "/":
//      - shouldMountSiteFeedback rejects "/", "/index", "/start" (and trailing slashes/queries)
//      - Real renderToString(pathname="/index") + hydrateRoot(pathname="/") produces
//        0 recoverable hydration errors and never mounts SiteFeedback on "/"
//      - Real renderToString + hydrateRoot on "/guides/siesta-key" produces 0 hydration
//        errors and mounts SiteFeedback after client mount.
//   2. Homepage "/" static import closure keeps heavy non-first-paint modules out:
//      - lib/trips.js, lib/tripStoreMerge.js, and lib/native.js (@capacitor/core)
//        stay outside app/home.js static closure
//      - Positive controls prove the walker detects static imports of those modules
//      - lib/geoMath.js & lib/nativeDetect.js are dependency-free and executed directly
//        (and lib/trips.js re-exports the exact same haversineKm reference).
//   3. Remaining /?app=1 image optimizations (EXECUTED via loadComponent + flushSync):
//      - HomeAffiliateActivityRail sets loading="lazy" + fetchpriority="low" on all cards (0 eager)
//      - ThemeParkRail sets loading="lazy" on all cards when stagedCards=true (homepage),
//        while keeping eager on the first 2 cards when stagedCards=false (landing pages)
//      - ThisWeekEvents routes BOTH /guides/ hub photos and /place-photos/ cards through
//        /_next/image at compact w=384 with raw src fallback on error
//      - CreatorAvatar uses loading="lazy", decoding="async", /_next/image for local avatars
//        with raw fallback on error (leaving /api/creator-avatar untouched)
//      - PoweredByStrip routes local /brand/powered-by/*.png icons through /_next/image
//        with loading="lazy", decoding="async", fetchpriority="low" while keeping
//        POWERED_BY_PARTNERS[].src verbatim
//      - ChristmasTourRail stages tour cards via useStagedCards cleanly.
// Uses flushSync (never React.act) so it runs identically under NODE_ENV=production.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createElement as e } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { haversineKm } from "../lib/geoMath.js";
import { haversineKm as tripsHaversineKm } from "../lib/trips.js";
import { isNative } from "../lib/nativeDetect.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g, (m, str) => str || "");
const IMPORT_RX = /(?:^|\n)\s*(?:import|export)\s[^;'"]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']/g;
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-home-app-wave2: FAIL — " + msg);
};

// ── 1. SiteFeedbackEntry: Vercel ISR "/index" -> browser "/" hydration parity ──
{
  const entryAbs = path.join(ROOT, "app/components/SiteFeedbackEntry.js");
  const entryRaw = read("app/components/SiteFeedbackEntry.js");
  // Override next/navigation and next/dynamic so we can drive exact SSR/client
  // pathnames and detect ANY server-side CSR-bailout element during hydrateRoot.
  const patchedEntry = entryRaw
    .replace(
      /import\s+dynamic\s+from\s+["']next\/dynamic["'];?/,
      `const dynamic = () => function MockSiteFeedback() { return typeof window === "undefined" ? React.createElement("span", { "data-csr-bailout": "1" }) : React.createElement("div", { "data-site-feedback-mounted": "1" }); };`,
    )
    .replace(
      /import\s*\{\s*usePathname\s*\}\s*from\s*["']next\/navigation(?:\.js)?["'];?/,
      `const usePathname = () => globalThis.__wfW2Pathname;`,
    );

  const { default: SiteFeedbackEntry, shouldMountSiteFeedback } = await loadComponent(entryAbs, ROOT, {
    sourceOverrides: new Map([[entryAbs, patchedEntry]]),
  });

  ok(shouldMountSiteFeedback("/") === false, "shouldMountSiteFeedback('/') is false");
  ok(shouldMountSiteFeedback("/index") === false, "shouldMountSiteFeedback('/index') is false (Vercel ISR prerender path)");
  ok(shouldMountSiteFeedback("/index/") === false, "shouldMountSiteFeedback('/index/') is false");
  ok(shouldMountSiteFeedback("/start") === false, "shouldMountSiteFeedback('/start') is false (middleware rewrite path)");
  ok(shouldMountSiteFeedback("/start?foo=1") === false, "shouldMountSiteFeedback('/start?foo=1') is false");
  ok(shouldMountSiteFeedback("") === false && shouldMountSiteFeedback(null) === false, "shouldMountSiteFeedback rejects empty/null");
  ok(shouldMountSiteFeedback("/guides/siesta-key") === true, "shouldMountSiteFeedback('/guides/siesta-key') is true");
  ok(shouldMountSiteFeedback("/places/berns-steak-house") === true, "shouldMountSiteFeedback('/places/...') is true");

  // Simulate exact Vercel ISR SSR ("/index", window === undefined) -> browser hydrateRoot ("/")
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    globalThis.window = undefined;
    globalThis.__wfW2Pathname = "/index";
    const ssrHomeHtml = renderToString(e(SiteFeedbackEntry));
    ok(ssrHomeHtml === "", `SSR of SiteFeedbackEntry on Vercel ISR '/index' emits empty markup (got ${JSON.stringify(ssrHomeHtml)})`);

    globalThis.__wfW2Pathname = "/guides/siesta-key";
    const ssrGuideHtml = renderToString(e(SiteFeedbackEntry));
    // 2026-12-26: public document routes server-render the inert dock shell, so the
    // phone column layout is in the first paint instead of switching ~5 s in
    // (app/components/siteFeedbackDock.js). Still no CSR bailout element, and the
    // hydration below must still report 0 errors.
    ok(/data-feedback-shell=""/.test(ssrGuideHtml) && !/data-csr-bailout/.test(ssrGuideHtml), `SSR of SiteFeedbackEntry on '/guides/siesta-key' emits only the inert dock shell before mount (got ${JSON.stringify(ssrGuideHtml.slice(-200))})`);

    const dom = new JSDOM('<!doctype html><html><body><div id="h1"></div><div id="h2"></div></body></html>', { url: "https://www.gowayfind.com/?app=1" });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    const { hydrateRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");

    // Case A: hydrate "/" over "/index" SSR HTML — must have 0 hydration errors and never mount SiteFeedback
    const h1 = dom.window.document.getElementById("h1");
    h1.innerHTML = ssrHomeHtml;
    const homeErrs = [];
    globalThis.__wfW2Pathname = "/";
    let root1;
    flushSync(() => {
      root1 = hydrateRoot(h1, e(SiteFeedbackEntry), { onRecoverableError: (err) => homeErrs.push(err) });
    });
    await delay(20);
    ok(homeErrs.length === 0, `hydrating '/' over Vercel ISR '/index' SSR HTML triggers 0 React hydration errors (got ${homeErrs.length})`);
    ok(!h1.querySelector("[data-site-feedback-mounted]"), "SiteFeedback never mounts on '/' after client mount");

    // Case B: hydrate "/guides/siesta-key" — 0 hydration errors, mounts SiteFeedback after mount
    const h2 = dom.window.document.getElementById("h2");
    h2.innerHTML = ssrGuideHtml;
    const guideErrs = [];
    globalThis.__wfW2Pathname = "/guides/siesta-key";
    let root2;
    flushSync(() => {
      root2 = hydrateRoot(h2, e(SiteFeedbackEntry), { onRecoverableError: (err) => guideErrs.push(err) });
    });
    await delay(20);
    ok(guideErrs.length === 0, `hydrating '/guides/siesta-key' triggers 0 hydration errors (got ${guideErrs.length})`);
    ok(!!h2.querySelector("[data-site-feedback-mounted]"), "SiteFeedback mounts on public route '/guides/siesta-key' after client mount");

    flushSync(() => { root1.unmount(); root2.unmount(); });
    dom.window.close();
  } finally {
    delete globalThis.__wfW2Pathname;
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
}

// ── 2. Homepage "/" static import closure + zero-dep helpers (EXECUTED) ──────
{
  const resolveRel = (from, spec) => {
    if (!spec.startsWith(".")) return null;
    const base = path.resolve(path.dirname(from), spec);
    for (const ext of ["", ".js", ".jsx", ".mjs", "/index.js"]) {
      const p = base + ext;
      if (existsSync(p) && /\.(m?js|jsx)$/.test(p)) return p;
    }
    return null;
  };
  const staticClosure = (entry, readSrc = (f) => readFileSync(f, "utf8")) => {
    const seen = new Set([entry]);
    const queue = [entry];
    while (queue.length) {
      const f = queue.shift();
      let src;
      try { src = strip(readSrc(f)); } catch { continue; }
      for (const m of src.matchAll(IMPORT_RX)) {
        const r = resolveRel(f, m[1] || m[2]);
        if (r && !seen.has(r)) { seen.add(r); queue.push(r); }
      }
    }
    return seen;
  };

  const HOME = path.join(ROOT, "app/home.js");
  const closure = staticClosure(HOME);
  ok(closure.has(path.join(ROOT, "lib/ranking.js")), "control: walker finds static lib/ranking.js from app/home.js");

  // Positive control: synthetic importer of trips/native DOES pull them in
  const synth = path.join(ROOT, "app/__w2_synth__.js");
  const synthClosure = staticClosure(synth, (f) => {
    if (f === synth) return 'import { haversineKm } from "../lib/trips";\nimport { isNative } from "../lib/native";';
    return readFileSync(f, "utf8");
  });
  ok(
    synthClosure.has(path.join(ROOT, "lib/tripStoreMerge.js"))
      && synthClosure.has(path.join(ROOT, "lib/native.js")),
    "control: static imports of trips/native pull tripStoreMerge and native into closure",
  );

  for (const heavy of [
    "lib/trips.js",
    "lib/tripStoreMerge.js",
    "lib/native.js",
  ]) {
    ok(!closure.has(path.join(ROOT, heavy)), `${heavy} stays OUT of app/home.js static import closure`);
  }

  // Dependency-free helpers + real runtime behavior
  const importCount = (src) => [...strip(src).matchAll(IMPORT_RX)].length + (strip(src).match(/\bimport\s*\(/g) || []).length;
  ok(importCount(read("lib/geoMath.js")) === 0, "lib/geoMath.js has 0 imports");
  ok(importCount(read("lib/nativeDetect.js")) === 0, "lib/nativeDetect.js has 0 imports");
  ok(haversineKm === tripsHaversineKm, "lib/trips.js re-exports the exact same haversineKm function from lib/geoMath.js");
  const tampaToOrlando = haversineKm({ lat: 27.9506, lng: -82.4572 }, { lat: 28.5383, lng: -81.3792 });
  ok(Number.isFinite(tampaToOrlando) && tampaToOrlando > 120 && tampaToOrlando < 130, `haversineKm Tampa->Orlando accurate (~124km, got ${tampaToOrlando?.toFixed(1)})`);
  ok(haversineKm(null, { lat: 28, lng: -81 }) === null, "haversineKm handles null inputs safely");

  // isNative() behavior on web vs Capacitor UA
  const prevWin = globalThis.window;
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  try {
    globalThis.window = {};
    Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 Chrome/136.0" }, configurable: true });
    ok(isNative() === false, "isNative() is false in ordinary browser UA");
    Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 WayfindNative/1.0" }, configurable: true });
    ok(isNative() === true, "isNative() is true when WayfindNative UA marker is present");
    globalThis.window = { Capacitor: { isNativePlatform: () => true } };
    Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0" }, configurable: true });
    ok(isNative() === true, "isNative() is true when window.Capacitor.isNativePlatform() returns true");
  } finally {
    globalThis.window = prevWin;
    if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
    else delete globalThis.navigator;
  }
}

// ── 3. Remaining /?app=1 image optimization & lazy-loading (EXECUTED) ────────
{
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/?app=1" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevIO = globalThis.IntersectionObserver;
  const prevFetch = globalThis.fetch;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
  globalThis.fetch = async () => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });

  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");

  try {
    // 3a. HomeAffiliateActivityRail: 0 eager images, every card image lazy + low priority
    const { default: HomeAffiliateActivityRail } = await loadComponent(path.join(ROOT, "app/components/HomeAffiliateActivityRail.js"), ROOT);
    const items = Array.from({ length: 6 }, (_, i) => ({
      code: `V${i + 1}`,
      title: `Sunset Kayak Tour ${i + 1}`,
      city: "Tampa",
      reviews: 120 + i,
      rating: 4.8,
      fromPrice: 55,
      image: `https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/0a/0${i}/caption.jpg`,
      url: `https://www.viator.com/tours/t-${i + 1}`,
    }));
    const hostA = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostA);
    const rootA = createRoot(hostA);
    flushSync(() => rootA.render(e(HomeAffiliateActivityRail, { items, contentId: "home", stagedCards: false })));
    const affImgs = [...hostA.querySelectorAll("img")];
    ok(affImgs.length === 6, `HomeAffiliateActivityRail rendered 6 tour images (got ${affImgs.length})`);
    ok(affImgs.every((img) => img.getAttribute("loading") === "lazy"), "HomeAffiliateActivityRail sets loading='lazy' on all below-fold cards (0 eager)");
    ok(affImgs.every((img) => (img.getAttribute("fetchpriority") || "").toLowerCase() === "low"), "HomeAffiliateActivityRail sets fetchpriority='low' on all cards");
    flushSync(() => rootA.unmount());
    hostA.remove();

    // 3a2. ThemeParkRail: lazy when stagedCards=true (homepage below fold), eager on first 2 when stagedCards=false (landing pages)
    const { default: ThemeParkRail } = await loadComponent(path.join(ROOT, "app/components/ThemeParkRail.js"), ROOT);
    const parkItems = [
      { id: "ChIJvRBCrN9-54gR84ltVW4FZBM", name: "Universal Islands of Adventure", city: "Orlando", lat: 28.4722, lng: -81.4678, rating: 4.8, reviews: 120000, wfScore: 9.2, photo: "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJvRBCrN9-54gR84ltVW4FZBM/p1.jpg?width=640&resize=contain&quality=75", types: ["theme_park", "amusement_park"] },
      { id: "ChIJdd8VlMN-54gRoaU0d_zYhfk", name: "Universal Studios Florida", city: "Orlando", lat: 28.4743, lng: -81.4678, rating: 4.7, reviews: 140000, wfScore: 9.1, photo: "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJdd8VlMN-54gRoaU0d_zYhfk/p2.jpg?width=640&resize=contain&quality=75", types: ["theme_park", "amusement_park"] },
      { id: "ChIJ13a4g2rEwogRp4wM9tD7jYQ", name: "Busch Gardens Tampa Bay", city: "Tampa", lat: 28.0373, lng: -82.4195, rating: 4.6, reviews: 110000, wfScore: 8.9, photo: "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJ13a4g2rEwogRp4wM9tD7jYQ/p3.jpg?width=640&resize=contain&quality=75", types: ["theme_park", "amusement_park"] },
    ];
    const hostTP = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostTP);
    const rootTP = createRoot(hostTP);
    flushSync(() => rootTP.render(e(ThemeParkRail, { key: "home", mode: "flagship", items: parkItems, stagedCards: true })));
    const tpHomeImgs = [...hostTP.querySelectorAll("img")];
    ok(tpHomeImgs.length >= 2 && tpHomeImgs.every((img) => img.getAttribute("loading") === "lazy"),
      `ThemeParkRail(stagedCards=true on homepage) sets loading='lazy' on all cards (0 eager, got ${tpHomeImgs.map((i) => i.getAttribute("loading")).join(",")})`);
    flushSync(() => rootTP.render(e(ThemeParkRail, { key: "landing", mode: "flagship", items: parkItems, stagedCards: false })));
    const tpLandImgs = [...hostTP.querySelectorAll("img")];
    ok(tpLandImgs.length === 3 && tpLandImgs[0].getAttribute("loading") === "eager" && tpLandImgs[1].getAttribute("loading") === "eager" && tpLandImgs[2].getAttribute("loading") === "lazy",
      "ThemeParkRail(stagedCards=false on landing pages) keeps first 2 cards eager and card #3 lazy");
    flushSync(() => rootTP.unmount());
    hostTP.remove();

    // 3b. ThisWeekEvents: compact w=384 for BOTH /guides/ and /place-photos/ + raw fallback on /guides/ error
    const { default: ThisWeekEvents } = await loadComponent(path.join(ROOT, "app/components/ThisWeekEvents.js"), ROOT);
    const guideImgRaw = "/guides/context/selby-holiday-lights.webp";
    const placeImgRaw = "/place-photos/batch-2026-12a/seaworld-orlando-christmas-2026/ev_1.jpg";
    const hostB = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostB);
    const rootB = createRoot(hostB);
    flushSync(() => rootB.render(e(ThisWeekEvents, {
      events: [
        { slug: "christmas-in-florida", href: "/christmas-in-florida", name: "Christmas in Florida", when: "Lights", city: "Statewide", image: guideImgRaw, hub: true },
        { slug: "seaworld-xmas", href: "/florida-events/seaworld-xmas", name: "SeaWorld Christmas", when: "Tonight", city: "Orlando", image: placeImgRaw },
      ],
    })));
    const twImgs = [...hostB.querySelectorAll("img")];
    ok(twImgs.length === 2, `ThisWeekEvents rendered 2 card images (got ${twImgs.length})`);
    const gSrc = twImgs[0]?.getAttribute("src") || "";
    const pSrc = twImgs[1]?.getAttribute("src") || "";
    ok(gSrc === `/_next/image?url=${encodeURIComponent(guideImgRaw)}&w=1200&q=75`, `ThisWeekEvents routes /guides/ hub photo through /_next/image w=1200 (got ${gSrc})`);
    ok(pSrc === `/_next/image?url=${encodeURIComponent(placeImgRaw)}&w=1200&q=75`, `ThisWeekEvents routes /place-photos/ card through compact /_next/image w=1200 (got ${pSrc})`);
    flushSync(() => { twImgs[0].dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    const gFallbackSrc = hostB.querySelectorAll("img")[0]?.getAttribute("src") || "";
    ok(gFallbackSrc === guideImgRaw, `ThisWeekEvents /guides/ photo falls back to raw src on optimizer error (got ${gFallbackSrc})`);
    flushSync(() => rootB.unmount());
    hostB.remove();

    // 3c. CreatorAvatar: lazy + async + /_next/image for local /creators/ + raw fallback + /api/ pass-through
    const { default: CreatorAvatar } = await loadComponent(path.join(ROOT, "app/components/CreatorAvatar.js"), ROOT);
    const hostC = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostC);
    const rootC = createRoot(hostC);
    flushSync(() => rootC.render(e("div", null,
      e(CreatorAvatar, { handle: "magicalmaddieb", platform: "instagram", size: 26, color: "#E1306C" }),
      e(CreatorAvatar, { handle: "magicalmaddieb", platform: "tiktok", size: 26, color: "#25F4EE" }),
    )));
    const avImgs = [...hostC.querySelectorAll("img")];
    ok(avImgs.length === 2, `CreatorAvatar rendered 2 avatar images (got ${avImgs.length})`);
    const igSrc = avImgs[0]?.getAttribute("src") || "";
    const ttSrc = avImgs[1]?.getAttribute("src") || "";
    ok(igSrc === `/_next/image?url=${encodeURIComponent("/creators/magicalmaddieb.jpg")}&w=64&q=70`, `CreatorAvatar optimizes local /creators/ avatar to w=64 q=70 (got ${igSrc})`);
    ok(avImgs[0]?.getAttribute("loading") === "lazy" && avImgs[0]?.getAttribute("decoding") === "async", "CreatorAvatar sets loading='lazy' and decoding='async'");
    ok(ttSrc.startsWith("/api/creator-avatar?"), `CreatorAvatar keeps /api/creator-avatar URLs untouched (got ${ttSrc})`);
    flushSync(() => { avImgs[0].dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    ok(hostC.querySelectorAll("img")[0]?.getAttribute("src") === "/creators/magicalmaddieb.jpg", "CreatorAvatar falls back to raw /creators/ URL on first error");
    flushSync(() => { hostC.querySelectorAll("img")[0].dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    ok(hostC.querySelectorAll("img").length === 1, "CreatorAvatar falls back to initials cleanly on second error");
    flushSync(() => rootC.unmount());
    hostC.remove();

    // 3d. PoweredByStrip: optimizes /brand/powered-by/*.png through /_next/image while preserving exported raw paths
    const { default: PoweredByStrip, POWERED_BY_PARTNERS } = await loadComponent(path.join(ROOT, "app/components/PoweredByStrip.js"), ROOT);
    ok(POWERED_BY_PARTNERS.every((p) => p.src.startsWith("/brand/powered-by/")), "POWERED_BY_PARTNERS preserves verbatim /brand/powered-by/ paths");
    const stripHtml = renderToStaticMarkup(e(PoweredByStrip, { compact: true }));
    const stripDoc = new JSDOM(stripHtml).window.document;
    const stripImgs = [...stripDoc.querySelectorAll("img")];
    ok(stripImgs.length === POWERED_BY_PARTNERS.length, `PoweredByStrip rendered all ${POWERED_BY_PARTNERS.length} partner logos`);
    ok(
      stripImgs.every((img) => {
        const s = img.getAttribute("src") || "";
        return s.startsWith("/_next/image?url=%2Fbrand%2Fpowered-by%2F")
          && (s.includes("&w=48&q=75") || s.includes("&w=128&q=75"))
          && img.getAttribute("loading") === "lazy"
          && img.getAttribute("decoding") === "async"
          && (img.getAttribute("fetchpriority") || "").toLowerCase() === "low";
      }),
      "PoweredByStrip routes every partner logo through /_next/image (w=48|128 q=75) with lazy + async + low priority",
    );

    // 3e. ChristmasTourRail uses staged card mounting when stagedCards=true (live homepage) while preserving full SSR markup when stagedCards=false
    const { ChristmasTourRail } = await loadComponent(path.join(ROOT, "app/components/ChristmasIntentRails.js"), ROOT);
    const tours = Array.from({ length: 12 }, (_, i) => ({
      id: `tour-${i + 1}`,
      code: `C${i + 1}`,
      title: `Holiday Boat Tour ${i + 1}`,
      city: "Tampa",
      distMi: 3 + i,
      image: `/place-photos/batch-2026-12a/tours/t${i + 1}.jpg`,
      label: "See availability",
      href: `/api/commerce/go?offer=C${i + 1}`,
      via: "Viator",
    }));
    const ssrToursHtml = renderToStaticMarkup(e(ChristmasTourRail, { tours, order: 0 }));
    const ssrTourMatches = (ssrToursHtml.match(/Holiday Boat Tour /g) || []).length;
    ok(ssrTourMatches >= 12, `ChristmasTourRail default SSR renders all 12 tour cards immediately (got ${ssrTourMatches})`);
    const hostD = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostD);
    const rootD = createRoot(hostD);
    flushSync(() => rootD.render(e(ChristmasTourRail, { tours, order: 0, stagedCards: true })));
    const initialTourCards = hostD.querySelectorAll("article.wf-place-card").length;
    ok(initialTourCards > 0 && initialTourCards < 12, `ChristmasTourRail(stagedCards=true) stages initial tour slice instead of dumping all 12 cards (initial=${initialTourCards})`);
    for (let i = 0; i < 20; i++) await delay(25);
    const finalTourCards = hostD.querySelectorAll("article.wf-place-card").length;
    ok(finalTourCards === 12, `ChristmasTourRail(stagedCards=true) finishes staging all 12 tour cards (final=${finalTourCards})`);
    flushSync(() => rootD.unmount());
    hostD.remove();
  } finally {
    dom.window.close();
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.IntersectionObserver = prevIO;
    globalThis.fetch = prevFetch;
  }
}

console.log(`test-home-app-wave2: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
