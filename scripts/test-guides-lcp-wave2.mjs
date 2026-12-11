#!/usr/bin/env node
// scripts/test-guides-lcp-wave2.mjs — locks Wave 2D Guide Pages LCP delay,
// right-sized mobile hero/brandmark delivery, ISR cache stability, and
// offscreen containment across /guides/[slug] and /guides/florida-fall-festivals-2026:
//   1. GUIDE_HERO_SIZES caps <=640px viewports at 365px (365 * 1.75 DPR = 638.75
//      <= 640w, eliminating 750w oversize warnings on 412px mobile while keeping
//      750w on 2x Retina and 1080w/1200w on desktop), and DEFAULT_GUIDE_IMAGE_QUALITY
//      is 55 in byte-for-byte parity with GuidePhoto.js.
//   2. BrandMark in EditorialStandard wraps its <img> in <picture> with a
//      responsive 256w/384w <source sizes="145px"> (stopping React 19 from
//      preloading the wordmark ahead of the hero LCP image in <head> and
//      eliminating the 400x112 -> 254x71 image-delivery warning across all guides).
//   3. EditorialStandard emits early <link rel="preconnect" href="https://images.unsplash.com">
//      when heroSrc is Unsplash, and EditorialHeroMedia wires GUIDE_HERO_SIZES on
//      both <link rel="preload"> and <img>.
//   4. app/guides/florida-fall-festivals-2026/page.js exports revalidate >= 900
//      and wraps BOTH guidePlaceFigureImage and withAttributableSpotPhotos in
//      unstable_cache so googlePhotoStore's cache:"no-store" never forces
//      private/no-store 1.24s per-request SSR.
//   5. app/guides/[slug]/page.js exports revalidate >= 3600 (reducing cold ISR
//      revalidations across the 17 daily CWV guide slugs) and wraps
//      withAttributableSpotPhotos in unstable_cache.
//   6. lib/guideStandardCss.js and app/guides/florida-fall-festivals-2026/page.module.css
//      apply content-visibility: auto to offscreen sections/cards.
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  DEFAULT_GUIDE_IMAGE_QUALITY,
  GUIDE_HERO_SIZES,
  BRAND_MARK_WIDTHS,
  brandMarkSrcSet,
  guidePhotoSrcSet,
  optimizeGuidePhotoUrl,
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
  console.error("test-guides-lcp-wave2: FAIL — " + msg);
};

// ── 1. Right-sized mobile hero sizes, q=55 parity, and BrandMark srcSet ──────
{
  ok(DEFAULT_GUIDE_IMAGE_QUALITY === 55, `DEFAULT_GUIDE_IMAGE_QUALITY must be 55 (got ${DEFAULT_GUIDE_IMAGE_QUALITY})`);
  ok(GUIDE_HERO_SIZES.includes("(max-width: 640px) 365px") && GUIDE_HERO_SIZES.includes("980px"),
    `GUIDE_HERO_SIZES must pin mobile <=640px to 365px (640w @ 1.75x DPR) and desktop to 980px (got ${GUIDE_HERO_SIZES})`);
  ok(JSON.stringify(BRAND_MARK_WIDTHS) === JSON.stringify([256, 384]),
    `BRAND_MARK_WIDTHS must be [256, 384] (Next 15 allowed imageSizes for 145px wordmark)`);

  const wm = "/brand/opt/wordmark-original-v3-400.webp";
  const wmSet = brandMarkSrcSet(wm);
  ok(
    wmSet === `/_next/image?url=${encodeURIComponent(wm)}&w=256&q=75 256w, /_next/image?url=${encodeURIComponent(wm)}&w=384&q=75 384w`,
    "brandMarkSrcSet emits exact Next 15 256w and 384w candidates for local wordmark",
  );
  for (const skip of ["/brand/logo.svg", "/api/photo?id=1", "https://example.com/logo.png", ""]) {
    ok(brandMarkSrcSet(skip) === undefined, `brandMarkSrcSet leaves non-optimizable URL untouched (${JSON.stringify(skip)})`);
  }

  const heroPath = "/guides/lcp/guides-verified-winter-park-canal-landscape-hero-z7obit.webp";
  const heroUrl = optimizeGuidePhotoUrl(heroPath, { width: 640 });
  ok(heroUrl === `/_next/image?url=${encodeURIComponent(heroPath)}&w=640&q=55`,
    "optimizeGuidePhotoUrl defaults to q=55 for mobile hero delivery");

  const { default: GuidePhoto } = await loadComponent(path.join(ROOT, "app/components/GuidePhoto.js"), ROOT);
  const photoHtml = renderToStaticMarkup(e(GuidePhoto, { src: heroPath, alt: "Winter Park", width: 1200, height: 800, loading: "eager" }));
  const photoImg = new JSDOM(photoHtml).window.document.querySelector("img");
  ok(!!photoImg && photoImg.getAttribute("srcset") === guidePhotoSrcSet(heroPath, { maxWidth: 1200 }),
    "GuidePhoto inline srcSet matches lib/guideImageUrl.js at q=55 byte-for-byte");

  // Absolute own-origin https://www.gowayfind.com/<local-raster> URLs normalize to local /_next/image;
  // look-alike hosts, http://, and /api/ stay untouched.
  const absOwn = "https://www.gowayfind.com/place-photos/batch-2026-11o/regatta-of-lights-2026/ev_1.jpg";
  const absHtml = renderToStaticMarkup(e(GuidePhoto, { src: absOwn, alt: "Regatta", width: 1280, height: 853, loading: "lazy" }));
  const absImg = new JSDOM(absHtml).window.document.querySelector("img");
  ok(!!absImg && absImg.getAttribute("srcset") === guidePhotoSrcSet(absOwn, { maxWidth: 1280 }) && (absImg.getAttribute("srcset") || "").includes("/_next/image?url=%2Fplace-photos%2F"),
    "GuidePhoto and lib/guideImageUrl optimize absolute own-origin https://www.gowayfind.com rasters");
  for (const unsafe of [
    "https://www.gowayfind.com.evil.example/place-photos/a.jpg",
    "http://www.gowayfind.com/place-photos/a.jpg",
    "https://www.gowayfind.com/api/photo?place=ChIJ123",
    "https://www.gowayfind.com//evil.example/a.jpg",
  ]) {
    ok(guidePhotoSrcSet(unsafe) === undefined, `unsafe own-origin look-alike stays untouched (${unsafe})`);
  }
}

// ── 2. EditorialStandard BrandMark <picture> + hero sizes + early preconnect ─
{
  const { default: EditorialStandard, EditorialHeroMedia } = await loadComponent(path.join(ROOT, "app/components/EditorialStandard.js"), ROOT);
  const unsplashHero = "https://images.unsplash.com/photo-1537991458814-f9f068c1fd52?auto=format&fit=crop&fm=jpg&q=82&w=1600&h=1067";

  const pageHtml = renderToStaticMarkup(e(EditorialStandard, {
    title: "Florida Fall Festivals 2026",
    heroSrc: unsplashHero,
    facts: [
      { label: "When", value: "October 2026" },
      { label: "Where", value: "Statewide, FL" },
      { label: "Cost", value: "Varies" },
      { label: "Who it is for", value: "Families and weekend planners" },
    ],
    introduction: "Every October weekend across Florida.",
    media: e(EditorialHeroMedia, {
      image: { src: unsplashHero, alt: "Pumpkins", width: 1600, height: 1067, credit: "Unsplash" },
    }),
    where: e("section", { id: "event-location" }, "Florida"),
  }));
  const doc = new JSDOM(pageHtml).window.document;

  const brandPicture = doc.querySelector(".wf-event-brand picture");
  const brandSource = brandPicture?.querySelector("source");
  const brandImg = brandPicture?.querySelector("img");
  ok(!!brandPicture, "BrandMark wraps its logo <img> in <picture> so React 19 never auto-preloads the logo ahead of the hero LCP");
  ok(!!brandSource && brandSource.getAttribute("sizes") === "145px" && (brandSource.getAttribute("srcset") || "").includes("&w=256&q=75 256w"),
    "BrandMark <source> delivers responsive 256w/384w candidates sized to 145px");
  ok(!!brandImg && brandImg.getAttribute("width") === "145" && (brandImg.getAttribute("fetchpriority") || "").toLowerCase() === "low" && brandImg.getAttribute("decoding") === "async",
    "BrandMark <img> preserves 145px display width, decoding=async, and fetchpriority=low");

  const heroPreload = doc.querySelector('link[rel="preload"][as="image"]');
  const heroImg = doc.querySelector("[data-editorial-hero] img");
  ok(!!heroPreload && heroPreload.getAttribute("imagesizes") === GUIDE_HERO_SIZES,
    "EditorialHeroMedia preload carries right-sized GUIDE_HERO_SIZES");
  ok(!!heroImg && heroImg.getAttribute("sizes") === GUIDE_HERO_SIZES && (heroImg.getAttribute("srcset") || "").includes("q=55&w=640"),
    "EditorialHeroMedia <img> uses GUIDE_HERO_SIZES and q=55 responsive candidates");

  const preconnects = doc.querySelectorAll('link[rel="preconnect"][href="https://images.unsplash.com"]');
  ok(preconnects.length === 1,
    `EditorialStandard + EditorialHeroMedia emits exactly 1 Unsplash <link rel=preconnect> (no duplicate; got ${preconnects.length})`);

  // Local hero must NOT emit an unused Unsplash preconnect.
  const localHero = "/guides/verified/nature-anna-maria-coquina-beach.webp";
  const localHtml = renderToStaticMarkup(e(EditorialStandard, {
    title: "Anna Maria Island Day Trip",
    heroSrc: localHero,
    facts: [
      { label: "When", value: "Year-round" },
      { label: "Where", value: "Anna Maria Island, FL" },
      { label: "Cost", value: "Free beach access" },
      { label: "Who it is for", value: "Beach day-trippers" },
    ],
    introduction: "White sand and Gulf water.",
    media: e(EditorialHeroMedia, {
      image: { src: localHero, alt: "Coquina Beach", width: 1600, height: 900, credit: "RayRR" },
    }),
    where: e("section", { id: "event-location" }, "Anna Maria"),
  }));
  ok(!localHtml.includes('href="https://images.unsplash.com"'),
    "EditorialStandard does not emit unused Unsplash preconnect for local hero photos");
  const localDoc = new JSDOM(localHtml).window.document;
  const localImg = localDoc.querySelector("[data-editorial-hero] img");
  ok(!!localImg && localImg.getAttribute("src") === guideHeroDisplaySrc(localHero) && (localImg.getAttribute("srcset") || "").includes("&w=640&q=55 640w"),
    "local EditorialHeroMedia renders derivative src with 640w q=55 candidate");
}

// ── 3. ISR caching & unstable_cache boundaries (prevent private/no-store SSR) ─
{
  const fallPage = strip(read("app/guides/florida-fall-festivals-2026/page.js"));
  const fallReval = fallPage.match(/export const revalidate\s*=\s*(\d+)/);
  ok(!!fallReval && Number(fallReval[1]) >= 900,
    "app/guides/florida-fall-festivals-2026/page.js exports revalidate >= 900 so it serves from Vercel ISR instead of per-request SSR");
  ok(/import\s*\{[^}]*\bunstable_cache\b[^}]*\}\s*from\s*["']next\/cache(?:\.js)?["']/.test(fallPage),
    "florida-fall-festivals-2026 imports unstable_cache from next/cache");
  ok(/unstable_cache\([\s\S]{0,240}guidePlaceFigureImage\(/.test(fallPage),
    "florida-fall-festivals-2026 wraps guidePlaceFigureImage inside unstable_cache");
  ok(/unstable_cache\([\s\S]{0,240}withAttributableSpotPhotos\(/.test(fallPage),
    "florida-fall-festivals-2026 wraps withAttributableSpotPhotos inside unstable_cache");
  ok(!/await\s+guidePlaceFigureImage\(/.test(fallPage) && !/await\s+withAttributableSpotPhotos\(/.test(fallPage),
    "florida-fall-festivals-2026 has zero uncached direct calls to guidePlaceFigureImage or withAttributableSpotPhotos");

  const slugPage = strip(read("app/guides/[slug]/page.js"));
  const slugReval = slugPage.match(/export const revalidate\s*=\s*(\d+)/);
  ok(!!slugReval && Number(slugReval[1]) >= 3600,
    "app/guides/[slug]/page.js exports revalidate >= 3600 so the 17 daily CWV guides stay warm on edge CDN");
  ok(/unstable_cache\([\s\S]{0,240}withAttributableSpotPhotos\(/.test(slugPage) && !/await\s+withAttributableSpotPhotos\(/.test(slugPage),
    "app/guides/[slug]/page.js wraps withAttributableSpotPhotos inside unstable_cache (no uncached map spot photo reads)");
}

// ── 4. Offscreen content-visibility containment on bespoke & shell guides ────
{
  const stdCss = read("lib/guideStandardCss.js");
  ok(/\.wf-guide-article\s+\.wf-guide-pick:nth-of-type\(n\+2\)\{[^}]*content-visibility:auto[^}]*contain-intrinsic-size:/.test(stdCss),
    "lib/guideStandardCss.js applies content-visibility:auto to offscreen .wf-guide-pick sections");

  const fallCss = read("app/guides/florida-fall-festivals-2026/page.module.css");
  ok(/\.weekendCard,\s*\n?\.bucketCard\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/.test(fallCss),
    "app/guides/florida-fall-festivals-2026/page.module.css applies content-visibility:auto to offscreen weekend/bucket cards");
}

console.log(`test-guides-lcp-wave2: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
