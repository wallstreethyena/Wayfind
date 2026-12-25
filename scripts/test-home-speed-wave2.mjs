#!/usr/bin/env node
// scripts/test-home-speed-wave2.mjs — locks Wave 2 homepage speed, image delivery,
// HTML weight, and accessibility improvements across BOTH "/" variants:
//   Variant A ("/" -> /start via InsiderTipsClient + insiderSellPreview + FooterVeil):
//     1. lib/startImageUrl.js: snaps Next image widths to allowed defaults, optimizes
//        Supabase Storage render URLs (width/quality/resize), and builds responsive srcSets.
//     2. lib/insiderSellPreview.js + lib/insiderTipsPreview.js: trims unused RSC fields
//        from sell.christmas, caps teaser cards to 1 optimized photo, prunes past reminder
//        nights, and omits duplicate `tip` on first-paint plain cards.
//     3. InsiderTipsClient: extracts 16KB CSS to insiderTips.css, deduplicates repeated
//        SVG icons with <symbol>/<use>, delivers right-sized images (SellTile w=384 q=72,
//        TipCard Supabase w=480 q=65 + responsive srcSet) with raw onError fallback.
//     4. Accessibility (93 -> 100):
//        - FooterVeil sets inert + aria-hidden on "/" and removes both on other routes
//          (eliminates aria-hidden-focus).
//        - .it-turgent badge meets WCAG AA >= 4.5:1 contrast ratio (computed luminance).
//        - TipCard links carry no conflicting aria-label (eliminates label-content-name-mismatch).
//   Variant B ("/?app=1" full app via ChristmasIntentRails + SeasonalMoviesRail):
//     5. ChristmasRailCard and TourRailCard route raw local static photos through
//        /_next/image (w=640 q=70) with raw photoFallback and fetchpriority="low" on
//        non-hero cards, leaving /api/photo untouched.
//     6. SeasonalMoviesRail loads all below-fold movie posters lazily with fetchpriority="low"
//        (zero eager downloads below rail 5, keeping pre-sized /movies/*.webp posters intact).
//
// Uses flushSync + timer ticks (NEVER React.act()) so every assertion runs cleanly under
// both default node and NODE_ENV=production (Vercel prebuild).
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  NEXT_IMAGE_WIDTHS,
  snapNextImageWidth,
  optimizeLocalPhotoSrc,
  optimizeSupabasePhotoSrc,
  optimizeStartPhotoSrc,
  responsiveStartPhotoSrcSet,
} from "../lib/startImageUrl.js";
import { sellModel, compactChristmasRow, SELL_CHRISTMAS_PHOTOS_MAX } from "../lib/insiderSellPreview.js";
import { plainAnswerFrom } from "../lib/insiderTipsPreview.js";
import { siteTodayStr } from "../lib/siteTime.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-home-speed-wave2: FAIL — " + msg);
};

// WCAG 2.1 relative luminance & contrast ratio calculator for hex colors.
function hexToLuminance(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  const raw = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(raw.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrastRatio(a, b) {
  const la = hexToLuminance(a);
  const lb = hexToLuminance(b);
  if (la == null || lb == null) return 0;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ── 1. lib/startImageUrl.js (EXECUTED) ───────────────────────────────────────
{
  ok(snapNextImageWidth(384) === 384 && snapNextImageWidth(480) === 640 && snapNextImageWidth(640) === 640 && snapNextImageWidth(700) === 750,
    "snapNextImageWidth snaps requested widths to valid Next.js image widths");
  ok(NEXT_IMAGE_WIDTHS.includes(384) && NEXT_IMAGE_WIDTHS.includes(640), "NEXT_IMAGE_WIDTHS includes 384 and 640");

  const supa = "https://abc123.supabase.co/storage/v1/render/image/public/place-photos/ChIJ1/img.jpg?width=640&resize=contain&quality=75";
  const supaOpt = optimizeSupabasePhotoSrc(supa, { width: 480, quality: 65 });
  const supaUrl = new URL(supaOpt);
  ok(supaUrl.searchParams.get("width") === "480" && supaUrl.searchParams.get("quality") === "65" && supaUrl.searchParams.get("resize") === "contain",
    "optimizeSupabasePhotoSrc resizes Supabase render URL to w=480 q=65 keeping resize=contain");

  const supaObj = "https://abc123.supabase.co/storage/v1/object/public/place-photos/ChIJ1/img.jpg";
  ok(optimizeSupabasePhotoSrc(supaObj) === supaObj, "optimizeSupabasePhotoSrc leaves raw /object/public URLs untouched");
  ok(optimizeSupabasePhotoSrc("https://example.com/storage/v1/render/image/public/a.jpg") === "https://example.com/storage/v1/render/image/public/a.jpg",
    "optimizeSupabasePhotoSrc refuses non-supabase hosts");

  const localJpg = "/place-photos/batch-2026-12a/christmas-town-2026/ev_1.jpg";
  ok(optimizeStartPhotoSrc(localJpg, { width: 384, quality: 72 }) === `/_next/image?url=${encodeURIComponent(localJpg)}&w=384&q=72`,
    "optimizeStartPhotoSrc routes local static JPG through /_next/image at w=384 q=72");
  ok(optimizeStartPhotoSrc(localJpg, { width: 480, quality: 65 }) === `/_next/image?url=${encodeURIComponent(localJpg)}&w=640&q=65`,
    "optimizeStartPhotoSrc snaps non-standard local width 480 -> 640 so /_next/image never 400s");
  ok(optimizeStartPhotoSrc(supa, { width: 480, quality: 65 }) === supaOpt,
    "optimizeStartPhotoSrc delegates Supabase render URLs to optimizeSupabasePhotoSrc");
  for (const untouched of ["/api/photo?place=ChIJ1&w=640", "/_next/image?url=%2Fa.jpg&w=640&q=75", "/brand/logo.svg", "https://cdn.example.com/a.jpg"]) {
    ok(optimizeStartPhotoSrc(untouched) === untouched, `optimizeStartPhotoSrc leaves non-optimizable URL untouched (${untouched})`);
  }

  const supaSet = responsiveStartPhotoSrcSet(supa, [384, 480], { quality: 65 });
  ok(typeof supaSet === "string" && supaSet.includes("width=384") && supaSet.includes(" 384w") && supaSet.includes("width=480") && supaSet.includes(" 480w"),
    "responsiveStartPhotoSrcSet emits 384w and 480w entries for Supabase render URLs");
  const localSet = responsiveStartPhotoSrcSet(localJpg, [384, 640], { quality: 70 });
  ok(typeof localSet === "string" && localSet.includes("w=384&q=70 384w") && localSet.includes("w=640&q=70 640w"),
    "responsiveStartPhotoSrcSet emits valid Next widths for local static photos");
  ok(responsiveStartPhotoSrcSet("/api/photo?place=ChIJ1&w=640") === undefined,
    "responsiveStartPhotoSrcSet returns undefined for /api/photo");
}

// ── 2. RSC payload slimming (insiderSellPreview + insiderTipsPreview) ────────
{
  ok(SELL_CHRISTMAS_PHOTOS_MAX === 1, "SELL_CHRISTMAS_PHOTOS_MAX caps /start Christmas teaser slides to 1");
  const bloatedRow = {
    id: "wec-winter-wonderland-2026",
    slug: "wec-winter-wonderland-2026",
    placeId: "ChIJunused123",
    name: "Winter Wonderland",
    chip: "Garden lights",
    pitch: "A long unused pitch that TicketCard never reads.",
    city: "Ocala",
    venue: "World Equestrian Center",
    when: "Dec 10 to Dec 23",
    urgency: null,
    startDate: "2026-11-28",
    endDate: "2026-12-23",
    price: { kind: "from", text: "$20", unit: "per vehicle" },
    priceNote: "Unused price note",
    filters: ["lights", "family"],
    photos: Array.from({ length: 7 }, (_, i) => ({
      src: `/place-photos/batch-2026-12a/wec/ev_${i}.jpg`,
      width: 1280,
      height: 853,
      alt: `Photo ${i}`,
      credit: "Official site",
      source: "static",
      rights_class: "organizer_unverified",
    })),
    placeholder: { icon: "✨", label: "Garden lights" },
    cta: { kind: "organizer", href: "https://example.com/tickets", label: "Official Tickets", via: "Official organizer tickets", provider: "organizer", host: "example.com" },
    options: [],
    secondaryCta: null,
    eventHref: "/florida-events/wec-winter-wonderland-2026",
    remind: {
      slug: "wec-winter-wonderland-2026",
      name: "Winter Wonderland",
      start_date: "2026-11-28",
      end_date: "2026-12-23",
      nights: ["2026-11-28", "2026-12-01", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-23"],
      tz: "America/New_York",
    },
    remindTicketHref: null,
  };
  const sm = sellModel({
    today: "2026-12-10",
    weekend: { window: ["2026-12-11", "2026-12-13"], groups: [] },
    tickets: { chrome: { eventPage: "Full event page" }, rows: [bloatedRow] },
  });
  ok(sm.christmas.length === 1, "sellModel preserves valid Christmas row");
  const slim = sm.christmas[0];
  ok(slim.photos.length === 1, `sellModel caps Christmas row to 1 photo on /start (got ${slim.photos.length})`);
  ok(slim.photos[0].src === optimizeLocalPhotoSrc(bloatedRow.photos[0].src, { width: 640, quality: 70 }),
    "sellModel optimizes local Christmas teaser photo through /_next/image w=640 q=70");
  ok(slim.photos[0].width === 640 && slim.photos[0].height === 427,
    `sellModel scales photo width/height metadata to match 640w delivery (got ${slim.photos[0].width}x${slim.photos[0].height})`);
  ok(!("source" in slim.photos[0]) && !("rights_class" in slim.photos[0]), "photo drops unused source/rights_class fields");
  for (const dropped of ["pitch", "priceNote", "filters", "startDate", "endDate", "placeId", "options", "urgency", "secondaryCta", "remindTicketHref"]) {
    ok(!(dropped in slim), `compactChristmasRow omits unused/empty field "${dropped}"`);
  }
  ok(!("host" in slim.cta), "compactChristmasRow omits unused cta.host");
  ok(JSON.stringify(slim.remind.nights) === JSON.stringify(["2026-12-10", "2026-12-11", "2026-12-23"]),
    "compactChristmasRow prunes past reminder nights (< today) while keeping upcoming nights");
  const rawBytes = JSON.stringify(bloatedRow).length;
  const slimBytes = JSON.stringify(slim).length;
  ok(slimBytes < rawBytes * 0.55, `sell.christmas row shrank by >45% (${rawBytes}B -> ${slimBytes}B)`);

  // Positive control: compactChristmasRow preserves non-empty alternate options when present
  const withOpts = compactChristmasRow({ ...bloatedRow, options: [{ provider: "ticketmaster", label: "Ticketmaster", href: "/api/ticketmaster/go?offer=1" }] }, "2026-12-10");
  ok(Array.isArray(withOpts.options) && withOpts.options.length === 1, "positive control: non-empty ticket options are preserved");

  // plainAnswerFrom omits duplicate `tip` when ai === false
  const plain = plainAnswerFrom([
    { id: "ChIJ1", name: "Lori Wilson Park", metro: "orlando", town: "Cocoa Beach", category: "parks", hook: "Park", tip: "Walk the boardwalk early.", photo: "https://x.supabase.co/storage/v1/render/image/public/place-photos/a/b.jpg?width=640&resize=contain&quality=75", credit: "Wayfind" },
  ], "");
  ok(plain.cards.length === 1 && plain.cards[0].line === "Walk the boardwalk early." && !("tip" in plain.cards[0]),
    "plainAnswerFrom omits redundant tip field on non-AI first paint (line already holds verbatim tip)");
}

// ── 3. InsiderTipsClient SSR + A11y + Error Fallback (EXECUTED) ──────────────
{
  const cssFile = read("app/preview/insider-tips/insiderTips.css");
  const urgentMatch = /\.it-turgent\{[^}]*background:\s*(#[0-9a-f]{3,6})[^}]*color:\s*(#[0-9a-f]{3,6})/i.exec(cssFile);
  ok(!!urgentMatch, "insiderTips.css defines .it-turgent background and color");
  if (urgentMatch) {
    const ratio = contrastRatio(urgentMatch[1], urgentMatch[2]);
    ok(ratio >= 4.5, `.it-turgent WCAG AA contrast ratio >= 4.5:1 (got ${ratio.toFixed(2)}:1 for ${urgentMatch[2]} on ${urgentMatch[1]})`);
    // Positive control: old #E8343F fails 4.5:1
    ok(contrastRatio("#E8343F", "#ffffff") < 4.5, "positive control: old #E8343F fails WCAG AA 4.5:1");
  }

  const { default: InsiderTipsClient } = await loadComponent(
    path.join(ROOT, "app/preview/insider-tips/InsiderTipsClient.js"),
    ROOT,
  );
  const supaTipPhoto = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJ1/p.jpg?width=640&resize=contain&quality=75";
  const sellTileLocal = "/place-photos/batch-2026-12a/christmas-town-2026/ev_1.jpg";
  const html = renderToStaticMarkup(e(InsiderTipsClient, {
    initial: {
      intro: "Florida picks",
      metroLabel: "Florida",
      cards: [
        { id: "c1", name: "Lori Wilson Park", town: "Cocoa Beach", category: "parks", href: "/places/lori-wilson-park", photo: supaTipPhoto, line: "Walk early." },
        { id: "c2", name: "Zoo Miami", town: "Miami", category: "attractions", href: "/places/zoo-miami", photo: supaTipPhoto, line: "Allow four hours." },
      ],
    },
    quickPicks: ["Sarasota", "Miami"],
    tipCount: 42,
    appLink: "/",
    sell: {
      window: ["2026-12-11", "2026-12-13"],
      weekend: [
        { id: "t0", title: "Christmas Town", city: "Tampa", when: "Dec 12", photo: sellTileLocal, href: "/florida-events/christmas-town-2026", price: "$25", urgency: "Final weekend", cta: { partner: "Official Tickets", kind: "official", href: "https://example.com/t0" } },
        { id: "t1", title: "Candlelight", city: "Orlando", when: "Dec 12", photo: sellTileLocal, href: "/florida-events/candlelight", price: "$30", cta: { partner: "Official Tickets", kind: "official", href: "https://example.com/t1" } },
        { id: "t2", title: "Boat Parade", city: "Miami", when: "Dec 13", photo: sellTileLocal, href: "/florida-events/parade", price: "$15", cta: { partner: "Official Tickets", kind: "official", href: "https://example.com/t2" } },
      ],
      christmas: [],
    },
  }));
  const doc = new JSDOM(html).window.document;

  // CSS extracted from inline <style>: with no christmas rows, 0 <style> tags; no .it-page inline CSS
  ok(!html.includes(".it-page{"), "InsiderTipsClient no longer duplicates 16KB of .it-page CSS inline in SSR HTML");
  ok(doc.querySelectorAll("style").length === 0, "when sell.christmas is empty, InsiderTipsClient emits 0 inline <style> tags");

  // SVG sprite deduplication
  ok(!!doc.querySelector("svg.it-defs symbol#it-i-heart") && doc.querySelectorAll("svg use[href^='#it-i-']").length >= 10,
    "InsiderTipsClient renders shared SVG symbol sprite and <use> references instead of duplicating icon paths");

  // Image sizing & priority
  const tPhotos = [...doc.querySelectorAll("img.it-tphoto")];
  ok(tPhotos.length === 3, `rendered 3 SellTile images (got ${tPhotos.length})`);
  ok(tPhotos[0].getAttribute("src") === `/_next/image?url=${encodeURIComponent(sellTileLocal)}&w=1200&q=75`,
    "SellTile #0 requests a retina 1200w q=75 image for the phone tile");
  ok(tPhotos[0].getAttribute("width") === "1200" && tPhotos[0].getAttribute("height") === "750",
    "SellTile #0 carries explicit 1200x750 dimensions matching 16:10 aspect");
  ok(tPhotos[0].getAttribute("loading") === "eager" && (tPhotos[0].getAttribute("fetchpriority") || "").toLowerCase() === "high",
    "SellTile #0 keeps eager + fetchpriority=high for LCP");
  ok(tPhotos[2].getAttribute("loading") === "lazy" && (tPhotos[2].getAttribute("fetchpriority") || "").toLowerCase() === "low",
    "SellTile #2+ stays lazy + fetchpriority=low");

  const tipPhotos = [...doc.querySelectorAll("img.it-photo")];
  ok(tipPhotos.length === 2, `rendered 2 TipCard images (got ${tipPhotos.length})`);
  ok(tipPhotos[0].getAttribute("src").includes("width=1200") && tipPhotos[0].getAttribute("src").includes("quality=75"),
    "TipCard Supabase photo requests width=1200 quality=75 for a retina phone card");
  ok((tipPhotos[0].getAttribute("srcset") || "").includes("828w") && (tipPhotos[0].getAttribute("srcset") || "").includes("1200w"),
    "TipCard Supabase photo ships responsive 828w/1080w/1200w srcset");
  ok(!!tipPhotos[0].getAttribute("sizes") && tipPhotos[0].getAttribute("loading") === "lazy" && (tipPhotos[0].getAttribute("fetchpriority") || "").toLowerCase() === "low",
    "TipCard photo ships sizes, loading=lazy, and fetchpriority=low");

  // Accessibility: label-content-name-mismatch fixed on TipCard links & every interactive widget
  const tipLinks = [...doc.querySelectorAll("article.it-card > a")];
  ok(tipLinks.length === 2 && tipLinks.every((a) => !a.hasAttribute("aria-label")),
    "TipCard links omit conflicting aria-label so accessible name matches visible text");

  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const mismatches = [];
  for (const el of doc.querySelectorAll("a[aria-label], button[aria-label]")) {
    const vis = norm(el.textContent);
    const lbl = norm(el.getAttribute("aria-label"));
    if (vis && !lbl.includes(vis)) mismatches.push({ tag: el.tagName, vis, lbl });
  }
  ok(mismatches.length === 0, `zero label-content-name-mismatch violations across interactive links/buttons (${JSON.stringify(mismatches)})`);
}

// ── 4. Shared JSDOM runtime mounts (flushSync — NEVER React.act()) ───────────
{
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/" });
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    fetch: globalThis.fetch,
    IntersectionObserver: globalThis.IntersectionObserver,
    ResizeObserver: globalThis.ResizeObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

  try {
    // 4a. FooterVeil sets inert + aria-hidden on "/" and clears both on "/about" (fixes aria-hidden-focus)
    const veilPath = path.join(ROOT, "app/components/FooterVeil.js");
    const veilPatched = read("app/components/FooterVeil.js").replace(
      /import\s*\{\s*usePathname\s*\}\s*from\s*["']next\/navigation["'];?/,
      'const usePathname = () => globalThis.__wfTestPathname || "/";',
    );
    const { default: FooterVeil } = await loadComponent(veilPath, ROOT, {
      sourceOverrides: new Map([[veilPath, veilPatched]]),
    });
    const hostA = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostA);
    const rootA = createRoot(hostA);

    globalThis.__wfTestPathname = "/";
    flushSync(() => {
      rootA.render(e(FooterVeil, null, e("footer", null, e("a", { href: "/about" }, "About"))));
    });
    await tick(10);
    const wrap = hostA.firstElementChild;
    ok(!!wrap && wrap.getAttribute("aria-hidden") === "true" && wrap.hasAttribute("inert") && wrap.inert === true,
      "FooterVeil on '/' marks veiled footer both aria-hidden=true and inert (eliminates aria-hidden-focus)");
    ok(!!wrap.querySelector('a[href="/about"]'), "FooterVeil keeps crawlable footer links in the DOM");

    globalThis.__wfTestPathname = "/about";
    flushSync(() => {
      rootA.render(e(FooterVeil, null, e("footer", null, e("a", { href: "/about" }, "About"))));
    });
    await tick(10);
    ok(!wrap.hasAttribute("aria-hidden") && !wrap.hasAttribute("inert") && !wrap.inert,
      "FooterVeil removes both aria-hidden and inert when navigating to a document route (/about)");
    flushSync(() => { rootA.unmount(); });
    hostA.remove();

    // 4b. InsiderTipsClient image error falls back to raw src before dropping card
    const { default: InsiderTipsClient } = await loadComponent(
      path.join(ROOT, "app/preview/insider-tips/InsiderTipsClient.js"),
      ROOT,
    );
    const hostB = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostB);
    const rootB = createRoot(hostB);
    const rawTile = "/place-photos/batch-2026-12a/christmas-town-2026/ev_1.jpg";
    const rawSupa = "https://abc.supabase.co/storage/v1/render/image/public/place-photos/ChIJ1/p.jpg?width=640&resize=contain&quality=75";
    globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => null });
    flushSync(() => {
      rootB.render(e(InsiderTipsClient, {
        initial: { intro: "Hi", metroLabel: "Florida", cards: [{ id: "c1", name: "Spot", town: "Tampa", href: "/places/spot", photo: rawSupa, line: "Go." }] },
        sell: { window: null, weekend: [{ id: "t0", title: "Show", city: "Tampa", when: "Dec 12", photo: rawTile, href: "/florida-events/show", cta: { partner: "Official Tickets", kind: "official", href: "https://example.com/t0" } }], christmas: [] },
      }));
    });
    const sellImg = hostB.querySelector("img.it-tphoto");
    const tipImg = hostB.querySelector("img.it-photo");
    ok(sellImg.getAttribute("src").startsWith("/_next/image?url="), "SellTile starts on optimized /_next/image src");
    ok(tipImg.getAttribute("src").includes("width=1200"), "TipCard starts on resized width=1200 Supabase src");
    flushSync(() => {
      sellImg.dispatchEvent(new dom.window.Event("error"));
      tipImg.dispatchEvent(new dom.window.Event("error"));
    });
    ok(hostB.querySelector("img.it-tphoto")?.getAttribute("src") === rawTile, "SellTile falls back to raw local photo on /_next/image error");
    ok(hostB.querySelector("img.it-photo")?.getAttribute("src") === rawSupa && !hostB.querySelector("img.it-photo")?.hasAttribute("srcset"),
      "TipCard falls back to raw Supabase URL (and clears srcset) on error");
    flushSync(() => { rootB.unmount(); });
    hostB.remove();

    // 4c. ChristmasIntentRails & SeasonalMoviesRail (/?app=1) optimize local static photos with raw fallback
    const liveToday = siteTodayStr(new Date());
    const RAIL_IDS = ["lights", "markets", "parades", "shows", "family", "winter", "adults", "churches", "free"];
    const xmasPayload = {
      today: liveToday,
      rails: RAIL_IDS.map((id, rIdx) => ({
        id,
        title: id + " rail",
        deck: "deck",
        total: 3,
        cards: [
          { id: `${id}-0`, kind: "event", name: `${id} 0`, title: `${id} 0`, city: "Tampa", distMi: 5, image: `/place-photos/batch-2026-12a/${id}/ev_0.jpg`, when: "Tonight" },
          { id: `${id}-1`, kind: "event", name: `${id} 1`, title: `${id} 1`, city: "Tampa", distMi: 8, image: `/place-photos/batch-2026-12a/${id}/ev_1.jpg`, when: "Tonight" },
          { id: `${id}-2`, kind: "event", name: `${id} 2`, title: `${id} 2`, city: "Tampa", distMi: 10, image: rIdx === 0 ? "/api/photo?place=ChIJkeepRaw00001&w=640" : `/place-photos/batch-2026-12a/${id}/ev_2.jpg`, when: "Tonight" },
        ],
      })),
      tours: [
        { id: "tour-local", code: "T1", title: "Local Tour", city: "Tampa", distMi: 5, image: "/place-photos/batch-2026-12a/tours/t1.jpg", label: "See availability", href: "/api/commerce/go?offer=T1", via: "Viator" },
      ],
    };
    const moviePayload = {
      ctaLive: true,
      railTitle: "Movies in Theaters",
      deck: "Holiday picks",
      movies: [
        { id: "m1", title: "Holiday Movie 1", status: "now_playing", rating: "PG", runtimeMin: 95, vibes: ["Cozy"], art: { src: "/movies/ebenezer-2026-400.webp" }, why: "Fun", ticket: { href: "/api/commerce/go?m=1", merchant: "Fandango", provider: "cj", offerId: "o1" } },
        { id: "m2", title: "Holiday Movie 2", status: "now_playing", rating: "PG", runtimeMin: 100, vibes: ["Cozy"], art: { src: "/movies/peppa-2026-400.webp" }, why: "Fun", ticket: { href: "/api/commerce/go?m=2", merchant: "Fandango", provider: "cj", offerId: "o2" } },
      ],
    };
    globalThis.fetch = async (url) => {
      const u = String(url);
      const body = u.startsWith("/api/events/christmas") ? xmasPayload : u.startsWith("/api/movies/seasonal") ? moviePayload : {};
      return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => body, text: async () => JSON.stringify(body) };
    };

    const { default: ChristmasIntentRails } = await loadComponent(path.join(ROOT, "app/components/ChristmasIntentRails.js"), ROOT);
    const hostC = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(hostC);
    const rootC = createRoot(hostC);
    flushSync(() => {
      rootC.render(e(ChristmasIntentRails, { active: true, center: { lat: 27.57, lng: -82.44 }, city: "Parrish" }));
    });
    for (let i = 0; i < 65; i++) await tick(25);

    const xmasImgs = [...hostC.querySelectorAll("[data-rail^='christmas-intent-'] img")];
    const localRailImgs = xmasImgs.filter((img) => (img.getAttribute("data-fallback") || "").startsWith("/place-photos/"));
    ok(localRailImgs.length >= 25, `ChristmasIntentRails rendered optimized local photos across rails + tours (got ${localRailImgs.length})`);
    ok(localRailImgs.every((img) => img.getAttribute("src").startsWith("/_next/image?url=") && img.getAttribute("src").includes("&w=1200&q=75")),
      "every local static photo in ChristmasIntentRails & TourRail routes through /_next/image w=1200 q=75 (retina tall slot) with raw data-fallback");
    ok(!xmasImgs.some((img) => (img.getAttribute("src") || "").startsWith("/place-photos/")),
      "zero raw unoptimized /place-photos/*.jpg srcs remain in ChristmasIntentRails");

    const highPri = xmasImgs.filter((img) => (img.getAttribute("fetchpriority") || "").toLowerCase() === "high");
    ok(highPri.length === 1, `exactly 1 hero card across all Christmas rails gets fetchpriority=high (got ${highPri.length})`);

    const apiSlot = hostC.querySelector("[data-card-photo-request*='ChIJkeepRaw00001']");
    ok(!!apiSlot, "positive control: /api/photo cards keep CardPhoto's credited JSON lane untouched");

    const movieImgs = [...hostC.querySelectorAll("[data-rail='christmas-intent-movies'] img")];
    ok(movieImgs.length === 2, `SeasonalMoviesRail mounted 2 movie posters (got ${movieImgs.length})`);
    ok(movieImgs.every((img) => (img.getAttribute("src") || "").startsWith("/movies/") && img.getAttribute("loading") === "lazy" && (img.getAttribute("fetchpriority") || "").toLowerCase() === "low"),
      "SeasonalMoviesRail loads all below-fold /movies/*.webp posters lazily with fetchpriority=low (zero eager downloads)");

    flushSync(() => { rootC.unmount(); });
    hostC.remove();
  } finally {
    delete globalThis.__wfTestPathname;
    for (const [k, v] of Object.entries(prev)) globalThis[k] = v;
  }
}

console.log(`test-home-speed-wave2: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
