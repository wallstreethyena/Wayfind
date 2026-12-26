#!/usr/bin/env node
// scripts/test-home-mobile-speed-cls.mjs — locks mobile homepage LCP & CLS fixes
// across both "/" variants:
//   Variant A ("/" -> /start via InsiderTipsClient):
//     1. optimizeLocalPhotoSrc routes local static raster photos through /_next/image
//        (WebP/AVIF at card width) while leaving remote, /api/, /_next/ and .svg untouched.
//     2. SellTile card 0 renders loading="eager" + fetchPriority="high" with optimized src;
//        card 1 is eager + low; cards 2+ are lazy; below-the-fold Christmas TicketCards are lazy.
//     3. The #219 events primer in app/layout.js sits after #wf-main and skips pages carrying
//        [data-insider-preview] so /start never wastes mobile bandwidth on /api/events + hero image.
//     4. GoogleTags (gtag/js) and MetaPixel use strategy="lazyOnload" so third-party ad tags never
//        emit high-priority head preloads ahead of LCP; SentryClient defers via idle/timer.
//   Variant B ("/?app=1" full app):
//     5. BookTableNavEntry SSR-renders enabled by default (zero 67px post-hydration pop-in) and
//        still honors NEXT_PUBLIC_BOOKING_VISIBILITY_OFF="1".
//     6. DaypartRail dynamic imports for composed intent rails carry an 85dvh loading fallback, and
//        ChristmasIntentRails reserves 85dvh while loading, preserves mounted rails across center
//        updates (no 0.487x2 collapse CLS on geo resolve), and restricts eagerMedia to rail 0.
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import React, { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { optimizeLocalPhotoSrc } from "../lib/startImageUrl.js";
import { EVENT_IMAGE_PRIME_SOURCE } from "../lib/eventPrimeImage.js";
import { cityOriginsWire, PAIRING_MAX_MI } from "../lib/locationHonesty.js";
import { siteTodayStr } from "../lib/siteTime.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-home-mobile-speed-cls: FAIL — " + msg);
};

// ── 1. optimizeLocalPhotoSrc (EXECUTED) ──────────────────────────────────────
{
  const localJpg = "/place-photos/batch-2026-12a/christmas-town-2026/ev_1.jpg";
  ok(
    optimizeLocalPhotoSrc(localJpg) === "/_next/image?url=" + encodeURIComponent(localJpg) + "&w=640&q=75",
    "local JPG rewrites to /_next/image at w=640 q=75",
  );
  ok(
    optimizeLocalPhotoSrc("/cards/test.png", { width: 384, quality: 70 }) === "/_next/image?url=%2Fcards%2Ftest.png&w=384&q=70",
    "local PNG respects width and quality options",
  );
  ok(
    optimizeLocalPhotoSrc("/cards/test.webp?v=2") === "/_next/image?url=%2Fcards%2Ftest.webp%3Fv%3D2&w=640&q=75",
    "local WebP with query string rewrites cleanly",
  );
  for (const untouched of [
    "https://example.com/photo.jpg",
    "//cdn.example.com/photo.jpg",
    "/api/photo?place=ChIJabc&w=640",
    "/_next/image?url=%2Ffoo.jpg&w=640&q=75",
    "/brand/wayfind-official-white.svg",
    "",
  ]) {
    ok(optimizeLocalPhotoSrc(untouched) === untouched, `non-local or non-raster src passes through unchanged (${JSON.stringify(untouched)})`);
  }
}

// ── 2. InsiderTipsClient real SSR render (EXECUTED) ──────────────────────────
{
  const { default: InsiderTipsClient } = await loadComponent(
    path.join(ROOT, "app/preview/insider-tips/InsiderTipsClient.js"),
    ROOT,
  );
  const makeTile = (i) => ({
    id: "tile-" + i,
    title: "Holiday Lights " + i,
    city: "Tampa",
    when: "Dec 12",
    photo: `/place-photos/batch-2026-12a/show-${i}/ev_${i}.jpg`,
    href: "/florida-events/show-" + i,
    price: "$20",
    cta: { partner: "Official Tickets", kind: "official", href: "https://example.com/tickets-" + i },
  });
  const makeXmasRow = (i) => ({
    id: "xmas-" + i,
    slug: "xmas-" + i,
    name: "Christmas Show " + i,
    city: "Orlando",
    dates: "Dec 12",
    photos: [{ src: `/api/photo?place=ChIJtest${i}&w=640`, alt: "Show " + i, width: 640, height: 400 }],
    price: { label: "$25" },
    cta: { label: "Official tickets", href: "https://example.com/x-" + i, kind: "official", partner: "Official site" },
  });
  const html = renderToStaticMarkup(e(InsiderTipsClient, {
    initial: {
      intro: "Florida picks",
      metroLabel: "Florida",
      cards: [{ id: "c1", name: "Spot 1", town: "Sarasota", category: "food", href: "/places/spot-1", photo: "/place-photos/batch-2026-12a/s1/p1.jpg", line: "Go early." }],
    },
    quickPicks: ["Sarasota"],
    tipCount: 10,
    appLink: "/",
    sell: {
      window: ["2026-12-11", "2026-12-13"],
      weekend: [makeTile(0), makeTile(1), makeTile(2), makeTile(3)],
      christmas: [makeXmasRow(0), makeXmasRow(1)],
    },
  }));
  const doc = new JSDOM(html).window.document;
  const sellImgs = [...doc.querySelectorAll("img.it-tphoto")];
  ok(sellImgs.length === 4, `rendered 4 SellTile images (got ${sellImgs.length})`);
  ok(sellImgs[0].getAttribute("src").startsWith("/_next/image?url="), "SellTile #0 serves optimized /_next/image URL");
  ok(sellImgs[0].getAttribute("loading") === "eager", "SellTile #0 (LCP candidate) is loading=eager");
  ok((sellImgs[0].getAttribute("fetchpriority") || "").toLowerCase() === "high", "SellTile #0 (LCP candidate) carries fetchPriority=high");
  ok(sellImgs[1].getAttribute("loading") === "eager", "SellTile #1 (peeking card) is loading=eager");
  ok((sellImgs[1].getAttribute("fetchpriority") || "").toLowerCase() === "low", "SellTile #1 yields network priority to #0 (fetchPriority=low)");
  ok(sellImgs[2].getAttribute("loading") === "lazy" && sellImgs[3].getAttribute("loading") === "lazy", "SellTile #2+ stay loading=lazy");
  const xmasImgs = [...doc.querySelectorAll(".it-xmas img")];
  ok(xmasImgs.length === 2, `rendered 2 below-the-fold Christmas TicketCard images (got ${xmasImgs.length})`);
  ok(xmasImgs.every((img) => img.getAttribute("loading") === "lazy"), "every below-the-fold Christmas TicketCard image on /start is loading=lazy (never preloaded ahead of LCP)");
  const tipImg = doc.querySelector("img.it-photo");
  ok(!!tipImg && tipImg.getAttribute("src").startsWith("/_next/image?url=") && tipImg.getAttribute("loading") === "lazy", "TipCard photo is optimized and lazy-loaded");
  // No New Year's Eve row above it: no ticket card background preload either.
  ok(!/rel="preload"[^>]*card-bg-1100/.test(html), "no card background preload when the weekend row leads /start");
  ok(sellImgs.every((img) => /\s384w/.test(img.getAttribute("srcset") || "") && /\s1080w/.test(img.getAttribute("srcset") || "") && img.getAttribute("sizes") === "(max-width: 373px) 76vw, 284px"),
    "every SellTile ships a 384-1080w srcset sized to its min(76vw, 284px) tile");

  // Dec 20 to 31: New Year's Eve ticket cards lead /start, so the weekend row
  // sits below the fold (live phone lab Dec 25: its two eager 1200px tiles were
  // preloaded ahead of the first NYE card and LCP waited ~1.95 s for that
  // card's CSS background). Every weekend tile goes lazy + low, and the card
  // background (the LCP) is preloaded at high priority.
  const nyeHtml = renderToStaticMarkup(e(InsiderTipsClient, {
    initial: { intro: "Florida picks", metroLabel: "Florida", cards: [] },
    quickPicks: ["Sarasota"], tipCount: 10, appLink: "/",
    sell: {
      window: ["2026-12-26", "2026-12-28"],
      nye: [makeXmasRow(7), makeXmasRow(8)],
      weekend: [makeTile(0), makeTile(1), makeTile(2)],
      christmas: [],
    },
  }));
  const nyeDoc = new JSDOM(nyeHtml).window.document;
  const belowTiles = [...nyeDoc.querySelectorAll("img.it-tphoto")];
  ok(belowTiles.length === 3, `rendered 3 SellTile images under the NYE row (got ${belowTiles.length})`);
  ok(belowTiles.every((img) => img.getAttribute("loading") === "lazy" && (img.getAttribute("fetchpriority") || "").toLowerCase() === "low"),
    "with New Year's Eve tickets above it, every weekend tile is loading=lazy + fetchPriority=low (never preloaded ahead of LCP)");
  const bgPreload = [...nyeDoc.querySelectorAll('link[rel="preload"][as="image"]')].filter((l) => /card-bg-1100\.webp\?v=3 1\.5x/.test(l.getAttribute("imagesrcset") || ""));
  ok(bgPreload.length === 1 && (bgPreload[0].getAttribute("fetchpriority") || "").toLowerCase() === "high",
    `the first NYE card's CSS background is preloaded once at high priority (got ${bgPreload.length})`);
}

// ── 3. #219 events primer in app/layout.js (EXECUTED IN VM) ──────────────────
{
  const layout = read("app/layout.js");
  const mainAt = layout.indexOf('<main id="wf-main"');
  const primeAt = layout.indexOf("__wfEvPrime=");
  ok(mainAt > 0 && primeAt > mainAt, "app/layout.js places the #219 events primer after #wf-main so [data-insider-preview] exists when it runs");

  const startTok = '"(function(){try{if(document.querySelector(\'[data-insider-preview]\'))return;var primeable="';
  ok(layout.includes(startTok), "the #219 primer starts with the [data-insider-preview] early return");

  const runPrimer = (hasInsiderPreview) => {
    const calls = [];
    const win = {};
    const code = "(function(){try{if(document.querySelector('[data-insider-preview]'))return;var primeable="
      + EVENT_IMAGE_PRIME_SOURCE + ";var O=" + JSON.stringify(cityOriginsWire()) + ";var M=" + PAIRING_MAX_MI
      + ";function agrees(o){try{var h=String(o.loc||'').split(',')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(!h)return true;var p=O[h];if(!p)return true;var a=(p[0]-o.lat)*69,b=(p[1]-o.lng)*69*Math.cos(o.lat*Math.PI/180);return Math.sqrt(a*a+b*b)<=M}catch(e){return true}}var c=null;try{var r=localStorage.getItem('wf_center');if(r){var o=JSON.parse(r);if(o&&isFinite(o.lat)&&isFinite(o.lng)&&agrees(o))c={lat:o.lat,lng:o.lng,loc:o.loc||''}}}catch(e){}if(!c)c={lat:27.5689,lng:-82.4393,loc:'Parrish, FL'};if(location.pathname==='/')window.__wfEvPrime={lat:c.lat,lng:c.lng,p:fetch('/api/events?lat='+c.lat.toFixed(2)+'&lng='+c.lng.toFixed(2)+'&radius=25&city='+encodeURIComponent(c.loc||'')).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}}catch(e){}})();";
    vm.runInNewContext(code, {
      window: win,
      location: { pathname: "/" },
      document: { querySelector: (sel) => (hasInsiderPreview && sel === "[data-insider-preview]" ? {} : null) },
      localStorage: { getItem: () => null },
      fetch: (u) => { calls.push(u); return Promise.resolve({ ok: true, json: async () => ({ events: [] }) }); },
    });
    return { calls, primed: !!win.__wfEvPrime };
  };
  const onStart = runPrimer(true);
  const onFullApp = runPrimer(false);
  ok(onStart.calls.length === 0 && !onStart.primed, "/start rewritten to '/' skips the full-app /api/events primer (0 wasted fetches)");
  ok(onFullApp.calls.length === 1 && onFullApp.primed, "full-app '/' still primes /api/events pre-hydration (positive control)");
}

// ── 4. Third-party script deferral (GoogleTags, MetaPixel, SentryClient) ─────
{
  const gtags = strip(read("app/components/GoogleTags.js"));
  ok(/id="google-gtag-src"[\s\S]{0,80}strategy="lazyOnload"/.test(gtags), "GoogleTags loads external gtag.js with strategy=lazyOnload (no head preload ahead of LCP)");
  ok(/id="google-gtag-init"[^>]*strategy="afterInteractive"/.test(gtags), "GoogleTags keeps inline dataLayer queue stub as afterInteractive");
  const meta = strip(read("app/components/MetaPixel.js"));
  ok(/id="meta-pixel-init"[^>]*strategy="lazyOnload"/.test(meta), "MetaPixel uses strategy=lazyOnload so fbevents.js never competes with LCP");
  const sentry = strip(read("app/components/SentryClient.js"));
  ok(/requestIdleCallback/.test(sentry) && /setTimeout/.test(sentry), "SentryClient defers SDK chunk load via requestIdleCallback/setTimeout while inline buffer captures early errors");
}

// ── 5. No Book a table entry above the feed (owner 2026-12-10) ──────────────
// The entry this section used to SSR-check was removed from the top of the home page at the owner's request, so
// there is no 67px block to pop in at all. Booking is reached from Santa's chat and from a bookable place.
{
  const homeSrc = strip(read("app/home.js"));
  ok(/<nav className="wf-dests"/.test(homeSrc), "positive control: the destination nav is still in app/home.js");
  ok(!/BookTableNavEntry|data-book-table/.test(homeSrc), "no Book a table entry in the home nav or above the feed (nothing to shift the layout)");
}

// ── 6. Composed rail mobile height reserve + no geo-resolve collapse CLS ─────
{
  const daypart = strip(read("app/components/DaypartRail.js"));
  ok(/const ComposedRailFallback\s*=/.test(daypart) && /minHeight:\s*"85dvh"/.test(daypart), "DaypartRail defines an 85dvh ComposedRailFallback for lazy composed intent rails");
  ok(/ChristmasIntentRails\s*=\s*dynamic\([^\n]*loading:\s*ComposedRailFallback/.test(daypart), "ChristmasIntentRails dynamic import reserves 85dvh while its chunk loads");
  ok(/FallIntentRails\s*=\s*dynamic\([^\n]*loading:\s*ComposedRailFallback/.test(daypart), "FallIntentRails dynamic import reserves 85dvh while its chunk loads");

  const homeSrc = strip(read("app/home.js"));
  ok(/justifyContent:\s*"flex-end",\s*gap:\s*8,\s*flex:\s*1,\s*minWidth:\s*0/.test(homeSrc), "app/home.js pins the topbar right-side weather/sign-in wrapper box");

  // Mount the REAL ChristmasIntentRails in JSDOM and drive:
  //   (a) initial pending fetch -> 85dvh loading reserve
  //   (b) Parrish seed resolves -> 9 rails mounted, eagerMedia ONLY on rail 0 (first 2 cards)
  //   (c) geolocation center changes to Miami while fetch #2 is STILL PENDING -> 9 rails stay mounted (0 collapse!)
  //   (d) Miami resolves -> cards swap cleanly in place
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  const prevIO = globalThis.IntersectionObserver;
  const prevRAF = globalThis.requestAnimationFrame;
  const prevCAF = globalThis.cancelAnimationFrame;

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

  const RAIL_IDS = ["lights", "markets", "parades", "shows", "family", "winter", "adults", "churches", "free"];
  const liveToday = siteTodayStr(new Date());
  const makePayload = (cityTag) => ({
    today: liveToday,
    rails: RAIL_IDS.map((id) => ({
      id,
      title: id + " " + cityTag,
      deck: "deck",
      total: 4,
      cards: Array.from({ length: 4 }, (_, i) => ({
        id: `${cityTag}-${id}-${i}`,
        kind: "event",
        name: `${cityTag} ${id} ${i}`,
        title: `${cityTag} ${id} ${i}`,
        city: cityTag,
        distMi: 4 + i,
        image: `/place-photos/batch-2026-12a/${id}/ev_${i}.jpg`,
        when: "Tonight 6 PM",
      })),
    })),
    tours: [
      { id: "tour-1", code: "T1", title: "Boat Tour 1", city: cityTag, distMi: 5, image: "/place-photos/batch-2026-12a/t/t1.jpg", label: "See availability", href: "/api/commerce/go?offer=T1", via: "Viator" },
    ],
  });

  const resolvers = [];
  globalThis.fetch = (url) => {
    const u = String(url);
    if (u.startsWith("/api/events/christmas")) {
      return new Promise((resolve) => {
        resolvers.push((body) => resolve({
          ok: true, status: 200,
          headers: { get: () => "application/json" },
          json: async () => body,
          text: async () => JSON.stringify(body),
        }));
      });
    }
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" });
  };

  try {
    // Vercel runs prebuild with NODE_ENV=production where React.act() throws;
    // use flushSync + timer ticks so all 42 assertions execute in prod builds too.
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
    const { default: ChristmasIntentRails } = await loadComponent(
      path.join(ROOT, "app/components/ChristmasIntentRails.js"),
      ROOT,
    );
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);

    flushSync(() => {
      root.render(e(ChristmasIntentRails, { active: true, center: { lat: 27.57, lng: -82.44 }, city: "Parrish" }));
    });
    await tick(10);
    const loadingBox = rootEl.querySelector('[style*="85dvh"]');
    ok(!!loadingBox, "ChristmasIntentRails reserves 85dvh while its initial fetch is pending");
    ok(resolvers.length === 1, `initial Christmas fetch started (count=${resolvers.length})`);

    // Resolve Parrish seed
    resolvers.shift()(makePayload("Parrish"));
    for (let i = 0; i < 65; i++) await tick(25);

    const railsAfterSeed = [...rootEl.querySelectorAll("[data-rail^='christmas-intent-']")];
    ok(railsAfterSeed.length === 10, `9 intent rails + 1 tour rail mounted after seed (got ${railsAfterSeed.length})`);

    const eagerImgs = [...rootEl.querySelectorAll("img[loading='eager']")];
    ok(eagerImgs.length <= 2, `only top rail's first 2 cards use loading=eager (got ${eagerImgs.length}; prevents 30-image eager flood)`);
    const tourRail = rootEl.querySelector("[data-rail='christmas-intent-tours']");
    ok(!!tourRail && tourRail.querySelectorAll("img[loading='eager']").length === 0, "ChristmasTourRail loads all tour images lazily");

    // Simulate geolocation resolving to Miami: fetch #2 is PENDING — rails must NOT collapse!
    flushSync(() => {
      root.render(e(ChristmasIntentRails, { active: true, center: { lat: 25.76, lng: -80.19 }, city: "Miami" }));
    });
    await tick(10);
    ok(resolvers.length === 1, "center update triggered fresh /api/events/christmas fetch for Miami");
    const railsWhileRefetching = [...rootEl.querySelectorAll("[data-rail^='christmas-intent-']")];
    ok(
      railsWhileRefetching.length === 10 && !rootEl.querySelector('[aria-label="Ranking Florida Christmas plans"]'),
      `existing rails stay mounted while new location loads (got ${railsWhileRefetching.length} rails, no collapse back to loading skeleton)`,
    );

    // Resolve Miami response -> cards update in place
    resolvers.shift()(makePayload("Miami"));
    for (let i = 0; i < 15; i++) await tick(20);
    ok(rootEl.textContent.includes("Miami lights 0"), "once Miami resolves, cards swap atomically to Miami");

    flushSync(() => { root.unmount(); });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
    globalThis.IntersectionObserver = prevIO;
    globalThis.requestAnimationFrame = prevRAF;
    globalThis.cancelAnimationFrame = prevCAF;
  }
}

console.log(`test-home-mobile-speed-cls: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
