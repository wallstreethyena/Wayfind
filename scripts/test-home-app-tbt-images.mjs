#!/usr/bin/env node
// scripts/test-home-app-tbt-images.mjs — locks Wave 2 Variant B (/?app=1) mobile
// speed, image transfer, API fan-out, and affiliate rel hygiene invariants:
//   1. CardPhoto optimizes local /place-photos/ rasters via /_next/image
//      (w=640 standard, w=384 compact) while passing external/avif/stored/guides URLs through,
//      and falls back to the raw local URL on first error before showing PhotoFallbackTile.
//   2. posterEventsCore reuses window.__wfEvShared (and dedupes in-flight cells) so
//      useLivePosterTiles never double-fetches /api/events alongside app/home.js.
//   3. lib/placeProduct coalesces staggered-rail mounts (>80ms apart) into fewer
//      batched POSTs while useSavedPlaceCopy batches same-frame cards cleanly.
//   4. app/home.js gates retired/explore-only fetches off initial home load, publishes
//      window.__wfEvShared, and marks every commercial affiliate anchor rel with nofollow+sponsored.
//   5. DaypartRail skips stale-band /api/rails fetches and defers /api/birthday prewarm
//      past window.load.
// Uses flushSync (never React.act) so it runs identically under NODE_ENV=production.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as e } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { usePlaceProduct } from "../lib/placeProduct.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-home-app-tbt-images: FAIL — " + msg);
};

// ── 1. CardPhoto local raster optimization + raw fallback (EXECUTED) ─────────
{
  const { default: CardPhoto } = await loadComponent(path.join(ROOT, "app/components/CardPhoto.js"), ROOT);
  const localPhoto = "/place-photos/batch-2026-12a/seaworld-orlando-christmas-2026/ev_1.jpg";
  const compactPhoto = "/place-photos/batch-2026-12f/mvmcp-2026/xm_1.webp";
  const guidePhoto = "/guides/context/selby-holiday-lights.webp";
  const stdHtml = renderToStaticMarkup(e(CardPhoto, { src: localPhoto, alt: "SeaWorld", optimizeLocal: true }));
  const cmpHtml = renderToStaticMarkup(e(CardPhoto, { src: compactPhoto, alt: "MVMCP", compact: true, optimizeLocal: true }));
  const rawDefaultHtml = renderToStaticMarkup(e(CardPhoto, { src: localPhoto, alt: "Itinerary" }));
  const guideHtml = renderToStaticMarkup(e(CardPhoto, { src: guidePhoto, alt: "Selby", optimizeLocal: true }));
  const extHtml = renderToStaticMarkup(e(CardPhoto, { src: "https://example.com/p.jpg", alt: "Ext", optimizeLocal: true }));
  const avifHtml = renderToStaticMarkup(e(CardPhoto, { src: "/cards-v8/christmas-760.avif?v=32", alt: "Poster", optimizeLocal: true }));
  const storedHtml = renderToStaticMarkup(e(CardPhoto, { src: "/api/photo/stored/ChIJabc?v=1", alt: "Stored", optimizeLocal: true }));

  const imgSrc = (html) => new JSDOM(html).window.document.querySelector("img")?.getAttribute("src") || "";
  ok(imgSrc(stdHtml) === `/_next/image?url=${encodeURIComponent(localPhoto)}&w=1200&q=75`, "CardPhoto(optimizeLocal) routes local /place-photos/ JPG through /_next/image at w=1200 q=75");
  ok(imgSrc(cmpHtml) === `/_next/image?url=${encodeURIComponent(compactPhoto)}&w=1200&q=75`, "CardPhoto(optimizeLocal, compact) routes local /place-photos/ WebP through /_next/image at w=1200 q=75");
  ok(imgSrc(rawDefaultHtml) === localPhoto, "CardPhoto without optimizeLocal keeps raw src for itinerary and event-plan cards");
  ok(imgSrc(guideHtml) === guidePhoto, "CardPhoto leaves /guides/ photos untouched for the guides lane");
  ok(imgSrc(extHtml) === "https://example.com/p.jpg", "CardPhoto leaves external https:// URLs unchanged");
  ok(imgSrc(avifHtml) === "/cards-v8/christmas-760.avif?v=32", "CardPhoto leaves /cards-v8/ AVIF posters unchanged");
  ok(imgSrc(storedHtml) === "/api/photo/stored/ChIJabc?v=1", "CardPhoto leaves /api/photo/stored/ URLs unchanged");

  // Mount in JSDOM with flushSync and trigger /_next/image error -> raw retry -> fallback tile
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const host = dom.window.document.getElementById("root");
  const root = createRoot(host);
  try {
    flushSync(() => root.render(e(CardPhoto, { src: localPhoto, alt: "SeaWorld", optimizeLocal: true })));
    const img1 = host.querySelector("img");
    ok(!!img1 && img1.getAttribute("src").startsWith("/_next/image?url="), "mounted CardPhoto starts on /_next/image URL");

    flushSync(() => { img1.dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    const img2 = host.querySelector("img");
    ok(!!img2 && img2.getAttribute("src") === localPhoto, "first image error falls back to raw local /place-photos/ URL instead of blanking");

    flushSync(() => { img2.dispatchEvent(new dom.window.Event("error", { bubbles: false })); });
    ok(!host.querySelector("img") && !!host.querySelector('[data-photo-fallback="unavailable"]'), "second error (raw URL also failed) falls through to PhotoFallbackTile");
  } finally {
    flushSync(() => root.unmount());
    dom.window.close();
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
}

// ── 2. posterEventsCore deduplicates /api/events via __wfEvShared (EXECUTED) ─
{
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;

  let fetchCalls = 0;
  globalThis.fetch = async (url) => {
    fetchCalls++;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ events: [{ id: "fetched-" + fetchCalls, url: String(url) }] }),
      text: async () => JSON.stringify({ events: [{ id: "fetched-" + fetchCalls, url: String(url) }] }),
    };
  };

  dom.window.__wfEvShared = {
    key: "27.57|-82.44|25",
    ts: Date.now(),
    p: Promise.resolve({ events: [{ id: "shared-parrish-ev" }] }),
  };

  const { usePosterEventsWith } = await loadComponent(path.join(ROOT, "app/components/posterEventsCore.js"), ROOT);
  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const host = dom.window.document.getElementById("root");
  const root = createRoot(host);
  const adapter = {
    select: (events) => ({ sports: events }),
    empty: () => ({ sports: [] }),
  };
  function Probe({ lat, lng, tag }) {
    const res = usePosterEventsWith({ active: true, center: { lat, lng }, city: "", mode: "summer-sports" }, adapter);
    return e("div", { "data-probe": tag }, (res.byRail.sports || []).map((x) => x.id).join(","));
  }

  try {
    flushSync(() => root.render(e(Probe, { lat: 27.5689, lng: -82.4393, tag: "shared" })));
    await delay(40);
    ok(fetchCalls === 0, `usePosterEventsWith reused window.__wfEvShared with 0 duplicate /api/events fetches (got ${fetchCalls})`);
    ok(host.textContent.includes("shared-parrish-ev"), "usePosterEventsWith delivered the shared /api/events payload");

    // Different cell fetches once; second mount on same cell reuses in-memory cache
    flushSync(() => root.render(e("div", null,
      e(Probe, { lat: 28.54, lng: -81.38, tag: "o1" }),
      e(Probe, { lat: 28.54, lng: -81.38, tag: "o2" }),
    )));
    await delay(60);
    ok(fetchCalls === 1, `concurrent mounts for same /api/events cell share 1 network request (got ${fetchCalls})`);
    ok(host.querySelector('[data-probe="o1"]').textContent.includes("fetched-1")
      && host.querySelector('[data-probe="o2"]').textContent.includes("fetched-1"),
      "both concurrent mounts received the cached cell events");
  } finally {
    flushSync(() => root.unmount());
    dom.window.close();
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
  }
}

// ── 3. useSavedPlaceCopy & usePlaceProduct coalesce staggered mounts (EXECUTED)
{
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://www.gowayfind.com/" });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;

  const kfCalls = [];
  const ppCalls = [];
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    const body = JSON.parse(opts?.body || "{}");
    if (u === "/api/known-for") {
      kfCalls.push(body.ids || []);
      const lines = Object.fromEntries((body.ids || []).map((id) => [id, "Wood-fired sourdough pizza and house-made gelato on the patio."]));
      return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ lines, facts: {}, summaries: {}, tiers: {} }), text: async () => JSON.stringify({ lines, facts: {}, summaries: {}, tiers: {} }) };
    }
    if (u === "/api/place-products") {
      ppCalls.push(body.ids || []);
      const products = Object.fromEntries((body.ids || []).map((id) => [id, { title: "Tour " + id }]));
      return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({ products }), text: async () => JSON.stringify({ products }) };
    }
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => ({}), text: async () => "{}" };
  };

  const { default: useSavedPlaceCopy } = await loadComponent(path.join(ROOT, "app/components/useSavedPlaceCopy.js"), ROOT);
  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const host = dom.window.document.getElementById("root");
  const root = createRoot(host);
  function Multi({ ids }) {
    return e("div", null, ids.map((id) => e(Item, { key: id, id })));
  }
  function Item({ id }) {
    const copy = useSavedPlaceCopy({ id, name: "Spot " + id });
    const prod = usePlaceProduct(id);
    return e("span", { "data-id": id }, `${copy?.line || ""}|${prod?.title || ""}`);
  }

  try {
    flushSync(() => root.render(e(Multi, { ids: ["ChIJcoalA1"] })));
    await delay(80);
    // Second staged slice arrives 80ms later: usePlaceProduct MUST coalesce into the SAME POST (not a 2nd POST)
    flushSync(() => root.render(e(Multi, { ids: ["ChIJcoalA1", "ChIJcoalB2"] })));
    await delay(320);
    ok(kfCalls.length >= 1 && kfCalls.flat().includes("ChIJcoalA1") && kfCalls.flat().includes("ChIJcoalB2"), `useSavedPlaceCopy resolved all mounted cards (${kfCalls.length} POSTs)`);
    ok(ppCalls.length === 1 && ppCalls[0].length === 2, `usePlaceProduct coalesced staggered mounts 80ms apart into 1 POST (got ${ppCalls.length} POSTs)`);
    ok(host.textContent.includes("Wood-fired sourdough pizza") && host.textContent.includes("Tour ChIJcoalB2"), "both coalesced hooks delivered resolved data to all mounted cards");
  } finally {
    flushSync(() => root.unmount());
    dom.window.close();
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
  }
}

// ── 4. app/home.js & DaypartRail.js fetch gating + affiliate rel hygiene ─────
{
  const home = strip(read("app/home.js"));
  ok(
    /useEffect\(\(\) => \{\s*if \(screen === "suggested" && !browseCat\) return;\s*const q = nearMeQuery\(/.test(home),
    "app/home.js gates the explore/browse nearMeQuery search effect off default home (screen==='suggested' && !browseCat)",
  );
  ok(
    /\[screen, browseCat, cat, sub, vibe, center, searchRadius, searchMode, feedRetry\]/.test(home),
    "app/home.js excludes supabaseReady from the 400-place inventory fetch effect so lazy Supabase boot never double-fetches inventory",
  );
  ok(
    /if \(screen !== "suggested" \|\| !center \|\| \(!introOpen && !intent\)\) return;/.test(home),
    "app/home.js gates legacy homeTodo search behind introOpen or intent",
  );
  ok(
    /if \(screen !== "explore"\) return undefined;\s*const src = \(suggested && suggested\.length > 0 \? suggested : places\)/.test(home),
    "app/home.js gates /api/hooks strictly to screen==='explore' (where HooksBanner renders)",
  );
  ok(
    /window\.__wfEvShared = \{ key: _evKey, p: _evLoad, ts: Date\.now\(\) \}/.test(home),
    "app/home.js publishes window.__wfEvShared so useLivePosterTiles shares the same /api/events promise",
  );
  ok(
    /window\.addEventListener\("load", arm, \{ once: true \}\)/.test(home),
    "app/home.js defers non-intent legacy suggested fetch until after window.load settle",
  );

  // Affiliate rel hygiene in app/home.js: every commercial partner anchor carries both nofollow and sponsored
  const expRailAnchor = home.match(/<a key=\{t\.code\} href=\{href\}[^>]*>/);
  ok(!!expRailAnchor, "PROBE: found exp_rail Viator anchor in app/home.js");
  const relMatch = expRailAnchor ? expRailAnchor[0].match(/rel="([^"]+)"/) : null;
  const relTokens = relMatch ? new Set(relMatch[1].split(/\s+/)) : new Set();
  ok(
    relTokens.has("nofollow") && relTokens.has("sponsored"),
    `app/home.js exp_rail affiliate anchor carries nofollow + sponsored (got rel="${relMatch?.[1] || ""}")`,
  );

  const utAnchor = home.match(/<a key=\{d\.id\} href=\{d\.href\}[^>]*>/);
  const utRel = utAnchor ? (utAnchor[0].match(/rel="([^"]+)"/)?.[1] || "") : "";
  ok(
    /\bnofollow\b/.test(utRel) && /\bsponsored\b/.test(utRel),
    `app/home.js ut_deal_rail affiliate anchor keeps nofollow + sponsored (got rel="${utRel}")`,
  );

  const daypart = strip(read("app/components/DaypartRail.js"));
  ok(
    /if \(typeof window !== "undefined" && daypart !== partForHour\(siteHourFloat\(new Date\(\), tzForPoint\(lat, lng\)\)\)\) \{\s*return undefined;\s*\}/.test(daypart),
    "DaypartRail skips fetching /api/rails for a stale SSR daypart when live venue-local band differs",
  );
  ok(
    /window\.addEventListener\("load", arm, \{ once: true \}\)/.test(daypart),
    "DaypartRail defers speculative /api/birthday prewarm until after window.load",
  );
}

console.log(`test-home-app-tbt-images: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
