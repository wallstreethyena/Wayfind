#!/usr/bin/env node
// scripts/test-bm3-tbt.mjs — locks Wayfind Benchmark #3 /?app=1 TBT, styleLayout,
// mount-scroll, and remaining partner/vault image optimizations:
//   1. lib/landOnResults.js: steers an inner scrollport (.wf-scrollarea) directly
//      via scrollTo() without calling Element.scrollIntoView() on inner containers
//      (prevents synthetic document/window scroll jumps booting GA4/Meta early),
//      while falling back to scrollIntoView() when no inner scrollport exists.
//   2. lib/stagedMount.js: keeps CARD_FIRST <= 4 and CARD_CHUNK <= 12 so initial
//      and incremental rail slices stay lean on 4x-throttled mobile CPUs.
//   3. ChristmasIntentRails & SeasonalMoviesRail: defer offscreen below-fold
//      sections (order >= 1 & seasonal movies) behind IntersectionObserver
//      (rootMargin 450px) until scrolled near, user input, or post-TTI fallback,
//      while preserving immediate/staged mounting when IO is absent/stubbed.
//   4. Partner/vault thumbnail delivery (next.config.js, lib/partnerImageUrl.js,
//      CardPhoto, RailCard, IconicPlaceCard): optimizes TripAdvisor & Supabase
//      render URLs through /_next/image (w=384 q=70) with raw upgraded fallback,
//      replaces RailNav per-child getComputedStyle with .wf-rail-guide-slot, and
//      keeps experimental.inlineCss disabled.
//   5. Post-TTI passive fallback spacing in app/home.js (belowFoldReady &
//      non-intent Suggested search) and ChristmasSiteBackdrop (SNOW_DEFER_MS).
//
// Uses flushSync (NEVER React.act) and reads no ambient env so every check runs
// identically under default node and NODE_ENV=production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { createElement as e } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { landOnResults } from "../lib/landOnResults.js";
import { CARD_FIRST, CARD_CHUNK, useStagedCards } from "../lib/stagedMount.js";
import { optimizePartnerThumbSrc, upgradePartnerImageUrl } from "../lib/partnerImageUrl.js";
import { siteTodayStr } from "../lib/siteTime.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const req = createRequire(import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-bm3-tbt: FAIL — " + msg);
};

function withDom(url, fn) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id='root'></div></body></html>", { url });
  const keys = [
    "window", "document", "navigator", "HTMLElement", "HTMLCanvasElement",
    "Element", "Node", "Event", "CustomEvent", "MutationObserver", "ResizeObserver",
    "IntersectionObserver", "requestAnimationFrame", "cancelAnimationFrame",
    "getComputedStyle", "localStorage", "sessionStorage",
  ];
  const saved = new Map();
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(globalThis, k)) {
      saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
    }
  }
  const setGlobal = (k, v) => {
    try { Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v }); } catch {}
  };
  for (const k of keys) {
    if (k === "window") setGlobal(k, dom.window);
    else if (dom.window[k] !== undefined) setGlobal(k, dom.window[k]);
  }
  const cleanup = () => {
    for (const k of keys) {
      if (saved.has(k)) {
        try { Object.defineProperty(globalThis, k, saved.get(k)); } catch {}
      } else {
        try { delete globalThis[k]; } catch {}
      }
    }
    dom.window.close();
  };
  try {
    const out = fn(dom);
    if (out && typeof out.then === "function") return out.finally(cleanup);
    cleanup();
    return out;
  } catch (err) {
    cleanup();
    throw err;
  }
}

// ── 1. landOnResults inner scrollport steering (EXECUTED) ─────────────────────
await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
  const win = dom.window;
  let rafId = 0;
  win.requestAnimationFrame = (cb) => { const id = ++rafId; cb(); return id; };
  win.cancelAnimationFrame = () => {};
  win.matchMedia = () => ({ matches: false });
  win.getComputedStyle = (el) => ({
    overflowY: el.className === "wf-scrollarea" ? "auto" : "visible",
    scrollMarginTop: "12px",
    scrollMarginBottom: "0px",
  });
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.cancelAnimationFrame = win.cancelAnimationFrame;
  globalThis.getComputedStyle = win.getComputedStyle;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };

  const scrollport = win.document.createElement("div");
  scrollport.className = "wf-scrollarea";
  Object.defineProperty(scrollport, "scrollHeight", { value: 2400 });
  Object.defineProperty(scrollport, "clientHeight", { value: 600 });
  scrollport.scrollTop = 0;
  scrollport.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600 });

  const scrollToCalls = [];
  scrollport.scrollTo = (opts) => {
    scrollToCalls.push(opts);
    if (opts && typeof opts.top === "number") scrollport.scrollTop = opts.top;
  };

  let innerIntoViewCalls = 0;
  const target = win.document.createElement("section");
  target.getBoundingClientRect = () => ({ top: 695, bottom: 1300, height: 605 });
  target.scrollIntoView = () => { innerIntoViewCalls++; };
  scrollport.appendChild(target);
  win.document.body.appendChild(scrollport);

  const cancelA = landOnResults(() => target, { force: true });
  ok(scrollToCalls.length === 1 && scrollToCalls[0].top === 583,
    `landOnResults steers inner .wf-scrollarea directly via scrollTo (expected top=583, got ${JSON.stringify(scrollToCalls)})`);
  ok(innerIntoViewCalls === 0,
    "landOnResults does NOT call scrollIntoView() when an inner scrollport owns scroll (prevents document scrollY jump)");
  cancelA();

  // Positive control: without an inner scrollport, falls back to Element.scrollIntoView
  let standaloneIntoView = null;
  const standalone = win.document.createElement("section");
  standalone.getBoundingClientRect = () => ({ top: 900, bottom: 1400, height: 500 });
  standalone.scrollIntoView = (arg) => { standaloneIntoView = arg; };
  win.document.body.appendChild(standalone);
  const cancelB = landOnResults(() => standalone, { force: true });
  ok(standaloneIntoView && standaloneIntoView.inline === "nearest",
    `landOnResults falls back to scrollIntoView({ inline: "nearest" }) when no inner scrollport exists (got ${JSON.stringify(standaloneIntoView)})`);
  cancelB();
});

// ── 2. stagedMount slice bounds (EXECUTED) ────────────────────────────────────
{
  ok(CARD_FIRST >= 1 && CARD_FIRST <= 4, `CARD_FIRST stays compact (<=4, got ${CARD_FIRST})`);
  ok(CARD_CHUNK >= 2 && CARD_CHUNK <= 12, `CARD_CHUNK stays lean (<=12, got ${CARD_CHUNK})`);
  await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
    function Probe({ total }) {
      return e("span", { "data-shown": String(useStagedCards(total, true)) });
    }
    const host = dom.window.document.getElementById("root");
    const root = createRoot(host);
    flushSync(() => root.render(e(Probe, { total: 25 })));
    ok(host.firstChild.getAttribute("data-shown") === String(CARD_FIRST),
      `useStagedCards starts at CARD_FIRST=${CARD_FIRST} cards`);
    flushSync(() => root.unmount());
  });
}

// ── 3. ChristmasIntentRails & SeasonalMoviesRail offscreen IO deferral ───────
await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
  const prevFetch = globalThis.fetch;
  const observers = [];
  class MockIO {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; this.targets = []; observers.push(this); }
    observe(el) {
      this.targets.push(el);
      // Emit initial offscreen measurement on next tick just like Chromium
      Promise.resolve().then(() => {
        if (this.targets.includes(el)) {
          this.cb([{ target: el, isIntersecting: false, intersectionRatio: 0 }]);
        }
      });
    }
    unobserve(el) { this.targets = this.targets.filter((t) => t !== el); }
    disconnect() { this.targets = []; }
    trigger(el, isIntersecting = true) {
      this.cb([{ target: el, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }]);
    }
  }
  dom.window.IntersectionObserver = MockIO;
  globalThis.IntersectionObserver = MockIO;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };

  const today = siteTodayStr(new Date());
  const RAIL_IDS = ["lights", "towns", "theme", "boats", "parades", "movies", "shopping", "parties", "treats"];
  const xmasPayload = {
    today,
    rails: RAIL_IDS.map((id) => ({
      id,
      title: `Rail ${id}`,
      deck: `Deck ${id}`,
      total: 4,
      cards: Array.from({ length: 4 }, (_, i) => ({
        id: `${id}-${i}`, kind: "event", name: `${id} ${i}`, title: `${id} ${i}`, city: "Tampa", distMi: 4, image: null, when: "Tonight",
      })),
    })),
    tours: [],
  };
  const moviePayload = {
    ctaLive: true,
    railTitle: "Movies in Theaters",
    deck: "Holiday picks",
    movies: [
      { id: "m1", title: "Holiday Movie 1", status: "now_playing", rating: "PG", runtimeMin: 95, vibes: ["Cozy"], art: { src: "/movies/ebenezer-2026-400.webp" }, why: "Fun", ticket: { href: "/api/commerce/go?m=1", merchant: "Fandango", provider: "cj", offerId: "o1" } },
    ],
  };

  let movieFetches = 0;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith("/api/movies/seasonal")) movieFetches++;
    const body = u.startsWith("/api/events/christmas") ? xmasPayload : u.startsWith("/api/movies/seasonal") ? moviePayload : {};
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => body, text: async () => JSON.stringify(body) };
  };

  try {
    const { default: ChristmasIntentRails } = await loadComponent(path.join(ROOT, "app/components/ChristmasIntentRails.js"), ROOT);
    const host = dom.window.document.getElementById("root");
    const root = createRoot(host);
    flushSync(() => root.render(e(ChristmasIntentRails, { active: true, center: { lat: 27.57, lng: -82.44 }, city: "Parrish" })));
    await sleep(500);

    const lightsCards = host.querySelectorAll('[data-rail="christmas-intent-lights"] article.wf-place-card').length;
    const townsCards = host.querySelectorAll('[data-rail="christmas-intent-towns"] article.wf-place-card').length;
    const treatsCards = host.querySelectorAll('[data-rail="christmas-intent-treats"] article.wf-place-card').length;
    ok(lightsCards > 0, `Above-fold lights rail mounts immediately (${lightsCards} cards)`);
    ok(townsCards === 0 && treatsCards === 0,
      `Below-fold Christmas rails stay deferred while offscreen IO=false (towns=${townsCards}, treats=${treatsCards})`);
    ok(movieFetches === 0,
      `SeasonalMoviesRail defers /api/movies/seasonal while offscreen IO=false (fetches=${movieFetches})`);

    // Scroll intersection reveals an offscreen rail AND triggers SeasonalMoviesRail fetch
    const townsSec = host.querySelector('section[aria-label="Rail towns"]');
    const moviesSec = host.querySelector('section[aria-label="Movies in theaters"]');
    for (const obs of observers) {
      if (townsSec && obs.targets.includes(townsSec)) obs.trigger(townsSec, true);
      if (moviesSec && obs.targets.includes(moviesSec)) obs.trigger(moviesSec, true);
    }
    await sleep(250);
    const townsCardsAfter = host.querySelectorAll('[data-rail="christmas-intent-towns"] article.wf-place-card').length;
    ok(townsCardsAfter === 4, `Scrolling towns rail into view mounts all 4 cards promptly (got ${townsCardsAfter})`);
    ok(movieFetches === 1, `Scrolling movies rail into view fetches /api/movies/seasonal once (got ${movieFetches})`);

    flushSync(() => root.unmount());
  } finally {
    globalThis.fetch = prevFetch;
  }
});

// ── 4. Partner & Supabase thumbnail /_next/image optimization (EXECUTED) ──────
{
  const nextConfig = req("../next.config.js");
  ok(!nextConfig?.experimental?.inlineCss, "next.config.js keeps experimental.inlineCss OFF");
  const hosts = (nextConfig?.images?.remotePatterns || []).map((r) => r.hostname);
  for (const h of ["dynamic-media-cdn.tripadvisor.com", "media-cdn.tripadvisor.com", "media.tacdn.com", "*.supabase.co"]) {
    ok(hosts.includes(h), `next.config.js images.remotePatterns includes ${h}`);
  }

  const taDyn = "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/2f/3a/60/ae/caption.jpg?w=720&h=480&s=1";
  const supaRender = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJabc/p.jpg?width=640&resize=contain&quality=75";
  ok(optimizePartnerThumbSrc(taDyn, { width: 384, quality: 70 }) === `/_next/image?url=${encodeURIComponent(taDyn)}&w=384&q=70`,
    "optimizePartnerThumbSrc routes TripAdvisor dynamic CDN through /_next/image w=384 q=70");
  ok(optimizePartnerThumbSrc(supaRender, { width: 384, quality: 70 }) === `/_next/image?url=${encodeURIComponent(supaRender)}&w=384&q=70`,
    "optimizePartnerThumbSrc routes Supabase Storage render URL through /_next/image w=384 q=70");
  ok(optimizePartnerThumbSrc("https://example.com/a.jpg") === "https://example.com/a.jpg",
    "optimizePartnerThumbSrc passes non-allowlisted external URLs through untouched");

  await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
    const { default: CardPhoto } = await loadComponent(path.join(ROOT, "app/components/CardPhoto.js"), ROOT);
    const taSmall = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-400x400/13/f0/5a/8a.jpg";
    const expectedUpgraded = upgradePartnerImageUrl(taSmall);
    const host = dom.window.document.getElementById("root");
    const root = createRoot(host);
    flushSync(() => root.render(e(CardPhoto, { src: taSmall, alt: "Kayak tour", optimizePartner: true })));
    const img1 = host.querySelector("img");
    ok(img1 && img1.getAttribute("src") === `/_next/image?url=${encodeURIComponent(expectedUpgraded)}&w=1200&q=75`,
      `CardPhoto(optimizePartner) serves upgraded TripAdvisor thumb via /_next/image w=1200 (got ${img1?.getAttribute("src")})`);

    flushSync(() => { img1.dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    const img2 = host.querySelector("img");
    ok(img2 && img2.getAttribute("src") === expectedUpgraded,
      `CardPhoto(optimizePartner) falls back to upgraded raw TripAdvisor URL on optimizer error (got ${img2?.getAttribute("src")})`);

    flushSync(() => root.unmount());
  });

  const railCardSrc = read("app/components/RailCard.js");
  ok(railCardSrc.includes('k.classList?.contains?.("wf-rail-guide-slot")') && !railCardSrc.includes('getComputedStyle(k).display === "contents"'),
    "RailCard RailNav replaces per-card getComputedStyle with .wf-rail-guide-slot class check");
  ok(railCardSrc.includes("optimizePartner = false") && railCardSrc.includes("optimizePartner={optimizePartner}"), "RailCard forwards opt-in optimizePartner to CardPhoto");
  ok(read("app/components/ChristmasIntentRails.js").includes("optimizePartner") && read("app/components/HomeAffiliateActivityRail.js").includes("optimizePartner"),
    "Homepage TourRailCard and HomeAffiliateActivityRail enable optimizePartner");
  ok(read("app/components/IconicPlaceCard.js").includes('optimizePartner={surface === "theme_park_rail"}'),
    "IconicPlaceCard enables optimizePartner on homepage theme_park_rail");
}

// ── 5. Passive fallback timer separation past TTI window ──────────────────────
{
  const backdropSrc = read("app/components/ChristmasSiteBackdrop.js");
  const snowDelay = Number((/const SNOW_DEFER_MS = (\d+)/.exec(backdropSrc) || [])[1] || 0);
  ok(snowDelay >= 15000, `ChristmasSiteBackdrop SNOW_DEFER_MS >= 15000ms (got ${snowDelay})`);

  const homeSrc = read("app/home.js");
  ok(/timerId = setTimeout\(ready,\s*(\d+)\)/.test(homeSrc) && Number(homeSrc.match(/timerId = setTimeout\(ready,\s*(\d+)\)/)[1]) >= 15000,
    "app/home.js spaces belowFoldReady passive timer >= 15000ms");
  ok(/idleTimer = setTimeout\(\(\) => \{ void run\(\); \},\s*(\d+)\)/.test(homeSrc) && Number(homeSrc.match(/idleTimer = setTimeout\(\(\) => \{ void run\(\); \},\s*(\d+)\)/)[1]) >= 15000,
    "app/home.js spaces non-intent Suggested search passive timer >= 15000ms");
}

if (fail > 0) {
  console.error(`test-bm3-tbt: FAILED (${fail} failed, ${pass} passed)`);
  process.exit(1);
}
console.log(`test-bm3-tbt: OK — ${pass} assertions passed`);
