#!/usr/bin/env node
// scripts/test-guides-speed-cls.mjs — locks Benchmark #3 Guide Pages speed,
// responsive image delivery, LCP discovery, zero-CLS geometry, CSS deduplication,
// and below-the-fold Apple Maps deferral:
//   1. lib/guideImageUrl.js routes local static raster images through /_next/image
//      at Next 15 allowed widths, optimizes Unsplash URLs to WebP/AVIF responsive
//      widths, and leaves /api/*, /_next/*, .svg, and other external URLs intact.
//   2. GuidePhoto emits responsive srcSet matching lib/guideImageUrl.js while
//      preserving raw src, applies fetchPriority high/low by loading mode, and
//      recovers cleanly onto raw src when /_next/image fails (before falling back).
//   3. EditorialHeroMedia emits <link rel="preload" as="image"> with matching
//      imageSrcSet/imageSizes/fetchPriority="high", Unsplash preconnect when
//      needed, plus explicit width/height.
//   4. GuideFigure sets lazy/low-priority/async with responsive srcSet on non-hero photos.
//   5. ChristmasTickets TopPicks rank 1 gets eager/high/sync + responsive srcSet;
//      ChristmasTicketCard mounts only slide 0 initially (preventing horizontal
//      multi-slide JPEG floods on /christmas-in-florida/boat-parades), adds default
//      16:9 width/height, and mounts slides 1+ on interaction.
//   6. Duplicate ~70KB WF_PLACE_CARD_CSS blocks are removed from GuideStays and
//      skipped on guide-hosted EventWhere, and emitted once after the hero.
//   7. GuideMapExplorer defers below-the-fold CreatorAppleMap until near viewport
//      (preventing 3.5s MapKit TBT on /guides/florida-fall-festivals-2026) and keeps
//      rail cards lazy (eagerMedia={false}).
//   8. Offscreen guide sections use content-visibility: auto containment, OG
//      metadata keeps raw absolute URLs, and StatewideHolidayHeader locks the
//      mobile hero action row geometry so html.wf-santa-docked causes 0.00 CLS.
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  NEXT_IMAGE_ALLOWED_WIDTHS,
  DEFAULT_GUIDE_PHOTO_SIZES,
  DEFAULT_GUIDE_IMAGE_QUALITY,
  isOptimizableLocalRaster,
  snapAllowedWidth,
  optimizeGuidePhotoUrl,
  guidePhotoSrcSet,
} from "../lib/guideImageUrl.js";
import { guideHeroDisplaySrc } from "../lib/guideHeroLcp.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-guides-speed-cls: FAIL — " + msg);
};

// ── 1. lib/guideImageUrl.js (EXECUTED) ───────────────────────────────────────
{
  const boatJpg = "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_b254533254793439.jpg";
  const heroWebp = "/guides/lcp/guides-verified-nature-anna-maria-coquina-beach-teqth7.webp";
  const eventJpg = "/events/christmas-gallery/winterfest-boat-parade-fort-lauderdale-2026/xmas_006bd9c9426d3fd2.jpg";
  const unsplash = "https://images.unsplash.com/photo-1537991458814-f9f068c1fd52?auto=format&fit=crop&fm=jpg&q=82&w=1600&h=1067";

  ok(isOptimizableLocalRaster(boatJpg) && isOptimizableLocalRaster(heroWebp) && isOptimizableLocalRaster(eventJpg),
    "local /place-photos, /guides, and /events rasters are optimizable");
  ok(snapAllowedWidth(400) === 640 && snapAllowedWidth(384) === 384 && snapAllowedWidth(900) === 1080 && snapAllowedWidth(2400) === 1200,
    "snapAllowedWidth snaps to Next 15 allowed image widths");
  ok(
    optimizeGuidePhotoUrl(boatJpg, { width: 640 }) === `/_next/image?url=${encodeURIComponent(boatJpg)}&w=640&q=${DEFAULT_GUIDE_IMAGE_QUALITY}`,
    "optimizeGuidePhotoUrl rewrites local boat parade JPEG to /_next/image at mobile-tuned quality",
  );

  const boatSet = guidePhotoSrcSet(boatJpg, { maxWidth: 1280 });
  ok(typeof boatSet === "string" && NEXT_IMAGE_ALLOWED_WIDTHS.every((w) => boatSet.includes(`&w=${w}&q=${DEFAULT_GUIDE_IMAGE_QUALITY} ${w}w`)),
    "guidePhotoSrcSet emits all Next 15 allowed widths up to intrinsic maxWidth");

  const smallSet = guidePhotoSrcSet(boatJpg, { maxWidth: 640 });
  ok(smallSet.includes("384w") && smallSet.includes("640w") && !smallSet.includes("750w") && !smallSet.includes("1200w"),
    "guidePhotoSrcSet caps responsive widths at maxWidth so small photos are never upscaled");

  const unsplashUrl = optimizeGuidePhotoUrl(unsplash, { width: 640 });
  ok(unsplashUrl.includes("auto=format") && !unsplashUrl.includes("fm=jpg") && unsplashUrl.includes("w=640") && unsplashUrl.includes("h=427") && unsplashUrl.includes(`q=${DEFAULT_GUIDE_IMAGE_QUALITY}`),
    "Unsplash URLs drop forced fm=jpg, preserve aspect ratio height, and serve responsive format/quality");
  const unsplashSet = guidePhotoSrcSet(unsplash, { maxWidth: 1600 });
  ok(typeof unsplashSet === "string" && unsplashSet.includes("w=640") && unsplashSet.includes("w=828") && unsplashSet.includes("w=1200"),
    "Unsplash URLs generate a responsive srcSet");

  for (const untouched of [
    "/api/photo?place=ChIJabc&w=640",
    "/_next/image?url=%2Ffoo.jpg&w=640&q=75",
    "/brand/wayfind.svg",
    "https://media-cdn.tripadvisor.com/media/photo.jpg",
    "//cdn.example.com/a.jpg",
    "",
  ]) {
    ok(optimizeGuidePhotoUrl(untouched) === untouched && guidePhotoSrcSet(untouched) === undefined,
      `non-optimizable URL passes through untouched without srcSet (${JSON.stringify(untouched)})`);
  }
}

// ── 2. GuidePhoto SSR parity + JSDOM /_next/image fallback (EXECUTED) ────────
{
  const { default: GuidePhoto } = await loadComponent(path.join(ROOT, "app/components/GuidePhoto.js"), ROOT);
  const boatJpg = "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_b254533254793439.jpg";
  const unsplash = "https://images.unsplash.com/photo-1537991458814-f9f068c1fd52?auto=format&fit=crop&fm=jpg&q=82&w=1600&h=1067";

  const lazyHtml = renderToStaticMarkup(e(GuidePhoto, { src: boatJpg, alt: "Boat parade", width: 1280, height: 853, loading: "lazy" }));
  const lazyDoc = new JSDOM(lazyHtml).window.document;
  const lazyImg = lazyDoc.querySelector("img");
  ok(!!lazyImg && lazyImg.getAttribute("src") === boatJpg, "GuidePhoto keeps raw src attribute for guard & fallback parity");
  ok(lazyImg.getAttribute("srcset") === guidePhotoSrcSet(boatJpg, { maxWidth: 1280 }),
    "GuidePhoto srcSet matches lib/guideImageUrl.guidePhotoSrcSet byte-for-byte");
  ok(lazyImg.getAttribute("sizes") === DEFAULT_GUIDE_PHOTO_SIZES, "GuidePhoto supplies safe default sizes when omitted");
  ok((lazyImg.getAttribute("fetchpriority") || "").toLowerCase() === "low", "lazy GuidePhoto defaults to fetchpriority=low");

  const eagerHtml = renderToStaticMarkup(e(GuidePhoto, { src: unsplash, alt: "Pumpkins", width: 1600, height: 1067, loading: "eager" }));
  const eagerImg = new JSDOM(eagerHtml).window.document.querySelector("img");
  ok(!!eagerImg && eagerImg.getAttribute("srcset") === guidePhotoSrcSet(unsplash, { maxWidth: 1600 }),
    "GuidePhoto optimizes Unsplash URLs in exact parity with lib/guideImageUrl.js");
  ok((eagerImg.getAttribute("fetchpriority") || "").toLowerCase() === "high", "eager GuidePhoto defaults to fetchpriority=high");

  const apiHtml = renderToStaticMarkup(e(GuidePhoto, { src: "/api/photo?place=ChIJ123&w=640", alt: "Venue", width: 640, height: 360, loading: "lazy" }));
  const apiImg = new JSDOM(apiHtml).window.document.querySelector("img");
  ok(!!apiImg && !apiImg.getAttribute("srcset"), "GuidePhoto never adds /_next/image srcSet to /api/photo URLs");

  // Runtime fallback proof using flushSync (safe under NODE_ENV=production!).
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/guides/test" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);

    flushSync(() => {
      root.render(e(GuidePhoto, { src: boatJpg, alt: "Boat", width: 1280, height: 853, loading: "lazy" }));
    });
    const img = rootEl.querySelector("img");
    ok(!!img && Boolean(img.getAttribute("srcset")), "mounted GuidePhoto renders img with /_next/image srcset");

    // First error (/ _next/image fails): strips srcset and falls back to raw local file!
    flushSync(() => {
      img.dispatchEvent(new dom.window.Event("error"));
    });
    const afterFirstErr = rootEl.querySelector("img");
    ok(!!afterFirstErr && !afterFirstErr.getAttribute("srcset") && afterFirstErr.getAttribute("src") === boatJpg,
      "first error strips srcset and falls back cleanly to raw static src instead of blanking");

    // Second error (raw static file also fails): degrades to neutral fallback tile, no loop!
    if (afterFirstErr) {
      flushSync(() => {
        afterFirstErr.dispatchEvent(new dom.window.Event("error"));
      });
    }
    ok(!rootEl.querySelector("img") && !!rootEl.querySelector("[data-guide-photo-fallback]"),
      "second error degrades cleanly to data-guide-photo-fallback");

    flushSync(() => { root.unmount(); });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
}

// ── 3. EditorialHeroMedia preload + explicit dimensions (EXECUTED) ───────────
{
  const { EditorialHeroMedia } = await loadComponent(path.join(ROOT, "app/components/EditorialStandard.js"), ROOT);
  const rawHero = "/guides/verified/nature-anna-maria-coquina-beach.webp";
  const displaySrc = guideHeroDisplaySrc(rawHero);
  const html = renderToStaticMarkup(e(EditorialHeroMedia, {
    image: { src: rawHero, alt: "Coquina Beach", credit: "RayRR", source: "https://commons.wikimedia.org/wiki/File:X.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" },
  }));
  const doc = new JSDOM(html).window.document;
  const link = doc.querySelector('link[rel="preload"][as="image"]');
  const img = doc.querySelector("img");
  ok(!!link && link.getAttribute("imagesrcset") === guidePhotoSrcSet(displaySrc, { maxWidth: 1200 }),
    "EditorialHeroMedia emits <link rel=preload as=image> with exact hero imageSrcSet");
  ok(!!link && link.getAttribute("imagesizes") === "(max-width: 800px) calc(100vw - 40px), 980px" && (link.getAttribute("fetchpriority") || "").toLowerCase() === "high",
    "EditorialHeroMedia preload link carries matching imageSizes and fetchPriority=high");
  ok(!!img && img.getAttribute("src") === displaySrc && img.getAttribute("srcset") === link.getAttribute("imagesrcset"),
    "EditorialHeroMedia <img> uses guideHeroDisplaySrc and identical responsive srcSet");
  ok(img.getAttribute("width") === "1200" && img.getAttribute("height") === "800",
    "EditorialHeroMedia supplies explicit default 3:2 width/height when media omits dimensions (prevents CLS)");
  ok(img.getAttribute("loading") === "eager" && img.getAttribute("decoding") === "sync" && (img.getAttribute("fetchpriority") || "").toLowerCase() === "high",
    "EditorialHeroMedia hero image is eager, sync, and fetchpriority=high");

  const unsplashHeroHtml = renderToStaticMarkup(e(EditorialHeroMedia, {
    image: { src: "https://images.unsplash.com/photo-1537991458814-f9f068c1fd52?auto=format&fit=crop&fm=jpg&q=82&w=1600&h=1067", alt: "Pumpkins", width: 1600, height: 1067, credit: "Unsplash" },
  }));
  const unsplashHeroDoc = new JSDOM(unsplashHeroHtml).window.document;
  ok(!!unsplashHeroDoc.querySelector('link[rel="preconnect"][href="https://images.unsplash.com"]'),
    "EditorialHeroMedia emits <link rel=preconnect> for Unsplash hero LCP photos");
}

// ── 4. GuideFigure below-fold lazy/low/srcSet contract (EXECUTED) ────────────
{
  const { default: GuideFigure } = await loadComponent(path.join(ROOT, "app/components/GuideFigure.js"), ROOT);
  const html = renderToStaticMarkup(e(GuideFigure, {
    role: "pick",
    image: { src: "/guides/picks/anna-maria-island-day-trip/anna-maria-island-historical-museum.webp", alt: "Museum", width: 1200, height: 800, credit: "Local" },
  }));
  const img = new JSDOM(html).window.document.querySelector("img");
  ok(!!img && img.getAttribute("loading") === "lazy" && (img.getAttribute("fetchpriority") || "").toLowerCase() === "low" && img.getAttribute("decoding") === "async",
    "GuideFigure pick renders lazy, fetchpriority=low, decoding=async");
  ok(img.getAttribute("width") === "1200" && img.getAttribute("height") === "800" && Boolean(img.getAttribute("srcset")),
    "GuideFigure pick renders explicit dimensions and responsive /_next/image srcSet");
}

// ── 5. ChristmasTickets TopPicks LCP + ChristmasTicketCard lazy slides ───────
{
  const { TopPicks } = await loadComponent(path.join(ROOT, "app/components/ChristmasTickets.js"), ROOT);
  const { TicketCard } = await loadComponent(path.join(ROOT, "app/components/ChristmasTicketCard.js"), ROOT);
  const mkPick = (id, src) => ({
    id,
    name: "Parade " + id,
    city: "Fort Lauderdale",
    when: "Dec 12",
    photos: [{ src, alt: "Parade " + id }],
    cta: { kind: "organizer", label: "Get tickets", href: "https://example.com/" + id, via: "Official" },
  });
  const topHtml = renderToStaticMarkup(e(TopPicks, {
    picks: [
      mkPick("p1", "/events/christmas-gallery/winterfest-boat-parade-fort-lauderdale-2026/xmas_006bd9c9426d3fd2.jpg"),
      mkPick("p2", "/place-photos/batch-2026-11i/king-fisher-christmas-light-canal-cruise-2026/xmas_b88174ef565d416e.jpg"),
    ],
  }));
  const topImgs = [...new JSDOM(topHtml).window.document.querySelectorAll("img")];
  ok(topImgs.length === 2, `TopPicks rendered 2 pick images (got ${topImgs.length})`);
  ok(topImgs[0].getAttribute("loading") === "eager" && (topImgs[0].getAttribute("fetchpriority") || "").toLowerCase() === "high" && topImgs[0].getAttribute("decoding") === "sync",
    "TopPicks rank #1 LCP image is eager, fetchpriority=high, decoding=sync");
  ok(topImgs[0].getAttribute("width") === "640" && topImgs[0].getAttribute("height") === "360" && Boolean(topImgs[0].getAttribute("srcset")),
    "TopPicks rank #1 carries explicit 16:9 fallback dimensions and responsive /_next/image srcSet");
  ok(topImgs[1].getAttribute("loading") === "lazy" && (topImgs[1].getAttribute("fetchpriority") || "").toLowerCase() === "low",
    "TopPicks rank #2+ stay lazy + fetchpriority=low");

  // Multi-slide TicketCard: SSR renders all 4 slide shells + 4 dots, but ONLY 1 <img> until interaction!
  const multiRow = {
    id: "boat-1",
    name: "Regatta of Lights",
    chip: "Boat parade",
    city: "St. Augustine",
    when: "Dec 12",
    photos: [
      { src: "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_1.jpg", alt: "Slide 1" },
      { src: "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_2.jpg", alt: "Slide 2" },
      { src: "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_3.jpg", alt: "Slide 3" },
      { src: "/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_4.jpg", alt: "Slide 4" },
    ],
    price: { kind: "free", text: "Free" },
    eventHref: "/florida-events/regatta-of-lights-2026",
  };
  const cardHtml = renderToStaticMarkup(e(TicketCard, { row: multiRow, chrome: { eventPage: "Full event page" } }));
  const cardDoc = new JSDOM(cardHtml).window.document;
  ok(cardDoc.querySelectorAll(".xm-slide").length === 4 && cardDoc.querySelectorAll(".xm-dots i").length === 4,
    "TicketCard preserves all 4 slide tracks and 4 dot indicators in SSR HTML");
  const initialImgs = [...cardDoc.querySelectorAll(".xm-slide img")];
  ok(initialImgs.length === 1 && initialImgs[0].getAttribute("src") === multiRow.photos[0].src,
    `TicketCard mounts only slide 0 initially to prevent horizontal multi-slide JPEG flood (got ${initialImgs.length})`);
  ok(initialImgs[0].getAttribute("width") === "640" && initialImgs[0].getAttribute("height") === "360" && Boolean(initialImgs[0].getAttribute("srcset")),
    "TicketCard slide 0 has explicit 16:9 width/height and /_next/image srcSet");

  // JSDOM interaction proof: touching/scrolling the strip mounts slides 1..3 immediately!
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/christmas-in-florida/boat-parades" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);
    flushSync(() => {
      root.render(e(TicketCard, { row: multiRow, chrome: { eventPage: "Full event page" } }));
    });
    ok(rootEl.querySelectorAll(".xm-slide img").length === 1, "mounted TicketCard starts with 1 slide img");
    const stripEl = rootEl.querySelector(".xm-strip");
    flushSync(() => {
      stripEl.dispatchEvent(new dom.window.Event("pointerdown", { bubbles: true }));
    });
    ok(rootEl.querySelectorAll(".xm-slide img").length === 4, "pointerdown on .xm-strip mounts remaining 3 slide images on demand");
    flushSync(() => { root.unmount(); });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
}

// ── 6. Zero duplicate WF_PLACE_CARD_CSS & hero-first CSS order ───────────────
{
  const { default: EventWhere } = await loadComponent(path.join(ROOT, "app/components/EventWhere.js"), ROOT);
  const whereProps = { venue: "Coquina Beach", address: "Anna Maria, FL", directionsHref: "https://maps.apple.com/?q=Coquina" };
  const withCss = renderToStaticMarkup(e(EventWhere, whereProps));
  const skippedCss = renderToStaticMarkup(e(EventWhere, { ...whereProps, skipPlaceCardCss: true }));
  ok(withCss.includes(".wf-place-card{") && !skippedCss.includes(".wf-place-card{") && skippedCss.includes(".wfw-card{"),
    "EventWhere keeps WF_PLACE_CARD_CSS by default and omits it when skipPlaceCardCss=true");

  const staysSrc = strip(read("app/components/GuideStays.js"));
  ok(!/WF_PLACE_CARD_CSS/.test(staysSrc), "GuideStays does not duplicate ~70KB WF_PLACE_CARD_CSS already emitted by app/guides/[slug]/page.js");

  const slugPage = strip(read("app/guides/[slug]/page.js"));
  const editorialIdx = slugPage.indexOf("<EditorialStandard");
  const cardCssIdx = slugPage.indexOf("${WF_PLACE_CARD_CSS}");
  ok(editorialIdx > 0 && cardCssIdx > editorialIdx && /<EventWhere[^>]*skipPlaceCardCss/.test(slugPage),
    "app/guides/[slug]/page.js emits WF_PLACE_CARD_CSS once after EditorialStandard starts and skips duplicate CSS in EventWhere");

  const shellSrc = strip(read("app/components/GuideStandardShell.js"));
  ok(/<EventWhere[^>]*skipPlaceCardCss/.test(shellSrc) && !/GUIDE_STANDARD_CSS \+ WF_PLACE_CARD_CSS/.test(shellSrc),
    "GuideStandardShell emits WF_PLACE_CARD_CSS once inside where (after hero) and skips duplicate CSS in EventWhere");
}

// ── 7. Below-the-fold CreatorAppleMap deferral (EXECUTED in JSDOM) ───────────
{
  const explorerSrc = strip(read("app/components/GuideMapExplorer.js"));
  ok(/<CreatorAppleMap\b[^>]*deferUntilVisible/.test(explorerSrc), "GuideMapExplorer defers below-the-fold CreatorAppleMap until near viewport");
  ok(/eagerMedia=\{false\}/.test(explorerSrc) && !/eagerMedia=\{index < 2\}/.test(explorerSrc),
    "GuideMapExplorer rail cards stay lazy (never compete with hero LCP)");

  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/guides/florida-fall-festivals-2026" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevIO = globalThis.IntersectionObserver;
  const prevScripts = [];
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  // Non-secret synthetic test token so appleMapsTokenUsable() proceeds to script injection on intersect.
  process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN = "wf-synthetic-test-token-for-jsdom";
  let ioCallback = null;
  let observed = 0;
  globalThis.IntersectionObserver = class {
    constructor(cb) { ioCallback = cb; }
    observe() { observed++; }
    disconnect() {}
  };
  const origAppend = dom.window.document.head.appendChild.bind(dom.window.document.head);
  dom.window.document.head.appendChild = (node) => {
    if (node?.tagName === "SCRIPT") prevScripts.push(node.src || "");
    return origAppend(node);
  };
  try {
    const { createRoot } = await import("react-dom/client");
    const { flushSync } = await import("react-dom");
    const { default: CreatorAppleMap } = await loadComponent(path.join(ROOT, "app/components/CreatorAppleMap.js"), ROOT);
    const rootEl = dom.window.document.getElementById("root");
    const root = createRoot(rootEl);
    flushSync(() => {
      root.render(e(CreatorAppleMap, { places: [{ id: "p1", name: "Spot", lat: 27.9, lng: -82.4 }], deferUntilVisible: true }));
    });
    ok(observed === 1 && prevScripts.length === 0, "deferred CreatorAppleMap observes container and does NOT inject Apple MapKit script while offscreen");
    flushSync(() => {
      ioCallback([{ isIntersecting: true }]);
    });
    ok(prevScripts.some((s) => s.includes("apple-mapkit")), "deferred CreatorAppleMap loads Apple MapKit once container enters viewport margin");
    flushSync(() => { root.unmount(); });
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.IntersectionObserver = prevIO;
    delete process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN;
  }
}

// ── 8. Offscreen content-visibility containment + OG raw-URL preservation ────
{
  const hubCss = read("app/guides/guides.module.css");
  ok(/\.section:nth-of-type\(n\+2\)\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/.test(hubCss),
    "app/guides/guides.module.css applies content-visibility:auto to offscreen region sections");

  const edSrc = read("app/guides/[slug]/GuideEditorial.js");
  ok(/\.wf-guide-pick:nth-of-type\(n\+3\)\{[^}]*content-visibility:auto[^}]*contain-intrinsic-size:/.test(edSrc),
    "app/guides/[slug]/GuideEditorial.js applies content-visibility:auto to offscreen pick sections");

  const slugSrc = strip(read("app/guides/[slug]/page.js"));
  const metaStart = slugSrc.indexOf("export async function generateMetadata");
  const metaEnd = slugSrc.indexOf("const S = {", metaStart);
  const metaBlock = slugSrc.slice(metaStart, metaEnd);
  ok(metaBlock.includes("/api/og/hero") && !metaBlock.includes("_next/image") && !metaBlock.includes("optimizeGuidePhotoUrl"),
    "guide generateMetadata keeps raw absolute OG URLs (never /_next/image)");

  // Zero-CLS mobile holiday hero row: when SantaDock adds html.wf-santa-docked
  // and hides [data-santa-ask], col 1 (auto quick-links) and col 2 (1fr right-
  // aligned actions, fixed 44px height) keep identical geometry -> 0.00 CLS.
  const holidayHeaderSrc = strip(read("app/components/StatewideHolidayHeader.js"));
  ok(/@media\(max-width:600px\)\{\.xm-hero:has\(>\.wf-holiday-quick-links\)\{display:grid;grid-template-columns:auto minmax\(0,1fr\)/.test(holidayHeaderSrc),
    "StatewideHolidayHeader pins mobile quick-links column to auto and actions column to minmax(0,1fr) so hiding Ask Santa causes 0 horizontal shift");
  ok(/\.xm-hero:has\(>\.wf-holiday-quick-links\)>\.xm-hero-actions\{[^}]*justify-content:flex-end[^}]*min-height:44px/.test(holidayHeaderSrc)
    && /\.xm-hero:has\(>\.wf-holiday-quick-links\)>\.xm-hero-actions \.xm-ask\{[^}]*height:44px[^}]*white-space:nowrap/.test(holidayHeaderSrc),
    "StatewideHolidayHeader right-aligns mobile actions and keeps .xm-ask single-line 44px so hiding it on hydration causes 0 vertical CLS");
}

console.log(`test-guides-speed-cls: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
