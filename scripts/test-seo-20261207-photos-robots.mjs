#!/usr/bin/env node
// Regression lock (2026-12-07 SEO audit P0-3, P0-4 SSR hero photo, P1-5 CWV):
//   1. app/robots.js allows /api/photo/stored/ (zero-cost cached photos) while
//      keeping /api/photo (the metered Google Places proxy) disallowed, verified
//      through Next.js's real resolveRobots() serializer + RFC 9309 matching.
//   2. Stored photo CDN keeps 1-year Vercel edge caching with place-tag purge
//      and preserves browser "Cache-Control: private, no-store" (compliance
//      locked for instant owner takedown).
//   3. app/components/PlaceDetailPhotoHeader.js renders a single valid owned or
//      exact-place /api/photo/stored/ hero <img> IMMEDIATELY in SSR HTML with
//      fetchPriority="high" and zero "Loading photo…" placeholder, while
//      refusing wrong-place, live-proxy, representative, and stock URLs.
//   4. app/api/cron/cwv/route.js monitors core SEO templates within the first
//      24 hourly rotation slots.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { parseRobots, robotsAllows } from "./ci-monitor.mjs";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { storedPhotoCdnHeaders, STORED_PHOTO_CDN_MAX_AGE } from "../lib/storedPhotoCdn.js";
import { isGooglePlaceId, isPlaceOwnedPhotoUrl } from "../lib/placePhoto.js";
import { isRepresentativePlacePhotoUrl } from "../lib/imageHostPolicy.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../lib/placeDetailPhotoStandard.js";
import { GUIDES } from "../lib/guides.js";
import { CULTURE } from "../lib/cultureCorpus.js";
import { SITE_URL } from "../lib/site.js";

const require = createRequire(import.meta.url);
const { resolveRobots } = require("next/dist/build/webpack/loaders/metadata/resolve-route-data.js");

const REPO = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(REPO + p, "utf8");

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

// ── 1. robots.txt: allow /api/photo/stored/, keep /api/photo disallowed ─────
{
  const robots = (await loadComponent(REPO + "app/robots.js", REPO)).default;
  const cfg = robots();
  const txt = resolveRobots(cfg);
  const parsed = parseRobots(txt);
  const storedSample = "/api/photo/stored/ChIJAAAAAAAAAAAAAAAAAAAA?v=" + "a".repeat(64);

  ok(Array.isArray(cfg.rules.allow) && cfg.rules.allow.includes("/") && cfg.rules.allow.includes("/api/photo/stored/"),
    "app/robots.js declares allow: ['/', '/api/photo/stored/']");
  ok(txt.includes("Allow: /\n") && txt.includes("Allow: /api/photo/stored/\n"),
    "Next.js resolveRobots() renders both Allow: / and Allow: /api/photo/stored/");
  ok(txt.includes("Disallow: /api/photo\n"),
    "Next.js resolveRobots() still renders Disallow: /api/photo");
  ok(robotsAllows(parsed, storedSample, "Googlebot") === true,
    "Googlebot is allowed to crawl /api/photo/stored/<id>?v=<sha256>");
  ok(robotsAllows(parsed, storedSample, "*") === true,
    "wildcard user-agent is allowed to crawl /api/photo/stored/<id>?v=<sha256>");
  ok(robotsAllows(parsed, "/api/photo?place=ChIJAAAAAAAAAAAAAAAAAAAA&w=640", "Googlebot") === false,
    "Googlebot stays blocked from metered /api/photo?place=");
  ok(robotsAllows(parsed, "/api/photo?ref=places/ChIJx/photos/abc", "*") === false,
    "wildcard stays blocked from metered /api/photo?ref=");
  ok(robotsAllows(parsed, "/api/photo", "*") === false,
    "wildcard stays blocked from bare /api/photo");
  ok(robotsAllows(parsed, "/api/commerce/go?offer=x", "Googlebot") === false,
    "affiliate /api/commerce/go stays disallowed");
  ok(robotsAllows(parsed, "/command-center", "*") === false,
    "/command-center stays disallowed");
  ok(robotsAllows(parsed, "/places/lummus-park-miami-beach", "Googlebot") === true,
    "public place pages remain crawlable");
}

// ── 2. Stored photo CDN + browser compliance header lock ────────────────────
{
  const ID = "ChIJ4YnZnsFYvKoRgBwQzH1Xpks";
  const cdn = storedPhotoCdnHeaders(ID);
  ok(cdn["Vercel-CDN-Cache-Control"] === `public, max-age=${STORED_PHOTO_CDN_MAX_AGE}` && STORED_PHOTO_CDN_MAX_AGE === 31536000,
    "stored photos stay cached 1 year on Vercel CDN");
  ok(cdn["Vercel-Cache-Tag"] === `google-photo-${ID}` && !("Cache-Control" in cdn),
    "stored photo CDN helper tags by exact place and never overrides browser Cache-Control");
  const route = read("app/api/photo/stored/[id]/route.js");
  ok(/"Cache-Control": "private, no-store"/.test(route),
    "stored photo route preserves compliance-locked browser Cache-Control: private, no-store for instant takedown");
}

// ── 3. PlaceDetailPhotoHeader SSR hero image (single & multi photo) ─────────
{
  const A = "ChIJAAAAAAAAAAAAAAAAAAAA";
  const B = "ChIJBBBBBBBBBBBBBBBBBBBB";
  const HASH = "ab".repeat(32);
  const storedA = `/api/photo/stored/${A}?v=${HASH}`;
  const storedB = `/api/photo/stored/${B}?v=${HASH}`;

  const shipped = await loadComponent(REPO + "app/components/PlaceDetailPhotoHeader.js", REPO);
  const Header = shipped.default;
  const ssr = (props) => renderToStaticMarkup(createElement(Header, props));

  // A. Single stored Google photo (exact loadPlace() object shape)
  const htmlStoredObj = ssr({
    placeId: A,
    name: "Lummus Park",
    photos: [{ src: storedA, credit: "Photo by Jane Doe on Google Maps", creditHref: "" }],
  });
  ok(htmlStoredObj.includes("<img") && htmlStoredObj.includes(storedA),
    "single stored Google photo object renders <img> immediately in SSR HTML");
  ok(/fetchpriority="high"/i.test(htmlStoredObj),
    "single stored Google photo hero carries fetchPriority='high' in SSR HTML");
  ok(!htmlStoredObj.includes("Loading photo") && !htmlStoredObj.includes("data-place-detail-photo-pending"),
    "single stored Google photo renders zero 'Loading photo…' placeholder in SSR HTML");
  ok(htmlStoredObj.includes("<h1") && htmlStoredObj.includes("Lummus Park"),
    "single stored Google photo preserves the place headline");

  // B. Single bare stored Google photo string
  const htmlStoredStr = ssr({ placeId: A, name: "Siesta Beach", photos: [storedA] });
  ok(htmlStoredStr.includes("<img") && htmlStoredStr.includes(storedA) && /fetchpriority="high"/i.test(htmlStoredStr),
    "single bare stored Google photo string renders prioritized <img> in SSR HTML");
  ok(!htmlStoredStr.includes("Loading photo") && !htmlStoredStr.includes("data-place-detail-photo-pending"),
    "single bare stored string has zero pending placeholder in SSR HTML");

  // C. Single owned local or vault photo
  const htmlOwnedLocal = ssr({ placeId: A, name: "Ringling Museum", photos: ["/place-photos/batch-2026-10/ringling.jpg"] });
  ok(htmlOwnedLocal.includes("<img") && htmlOwnedLocal.includes("/place-photos/batch-2026-10/ringling.jpg") && /fetchpriority="high"/i.test(htmlOwnedLocal),
    "single owned same-origin photo renders prioritized <img> in SSR HTML");
  ok(!htmlOwnedLocal.includes("Loading photo"),
    "single owned photo renders zero 'Loading photo…' placeholder in SSR HTML");

  const htmlOwnedHttps = ssr({ placeId: A, name: "Venue Hero", photos: [{ src: "https://cdn.wayfind.test/hero.jpg", credit: "Visit Sarasota" }] });
  ok(htmlOwnedHttps.includes("<img") && htmlOwnedHttps.includes("https://cdn.wayfind.test/hero.jpg") && /fetchpriority="high"/i.test(htmlOwnedHttps),
    "single owned https photo object renders prioritized <img> in SSR HTML");

  // D. Mixed array with 1 valid photo + invalid entries (proxy / representative)
  const htmlMixed = ssr({
    placeId: A,
    name: "Mixed Place",
    photos: [`/api/photo?place=${A}`, storedA, "/place-photos/representative/food.webp"],
  });
  ok(htmlMixed.includes(storedA) && !htmlMixed.includes("/api/photo?place=") && !htmlMixed.includes("representative/food.webp"),
    "mixed array with 1 valid photo renders only the valid photo and drops proxy/representative entries");
  ok(!htmlMixed.includes("Loading photo") && !htmlMixed.includes("data-place-detail-photo-rail"),
    "mixed array filtering down to 1 valid photo renders as single hero without pending placeholder or rail");

  // E. Negative controls: unsafe or wrong-place photos MUST NOT SSR an <img>
  const unsafeCases = [
    ["wrong-place stored photo", [storedB]],
    ["metered live proxy", [`/api/photo?place=${A}&w=640`]],
    ["representative illustration", ["/place-photos/representative/food.webp"]],
    ["Pexels stock photo", ["https://images.pexels.com/photos/123/sarasota.jpg"]],
    ["unversioned stored path", [`/api/photo/stored/${A}?v=short`]],
  ];
  for (const [label, photos] of unsafeCases) {
    const out = ssr({ placeId: A, name: "Unsafe Control", photos });
    ok(!out.includes("<img") && out.includes("data-place-detail-photo-pending"),
      `negative control (${label}) never renders an SSR <img>`);
  }

  // F. Multi-photo rail: first image prioritized, second not, zero pending placeholder
  const htmlMulti = ssr({
    placeId: A,
    name: "Multi Place",
    photos: [storedA, "https://cdn.wayfind.test/second.jpg"],
  });
  ok(htmlMulti.includes("data-place-detail-photo-rail") && !htmlMulti.includes("Loading photo"),
    "multi-photo rail renders rail with zero 'Loading photo…'");
  const imgTags = htmlMulti.match(/<img\b[^>]*>/gi) || [];
  ok(imgTags.length === 2 && /fetchpriority="high"/i.test(imgTags[0]) && !/fetchpriority=/i.test(imgTags[1]),
    "multi-photo rail prioritizes only the first hero image");

  // G. Client lifecycle for 1 server photo: zero redundant fetch, truthful credit, viewer, error collapse
  const strip = (s) => s.replace(/^import[^;]+;\n/gm, "").replace(/^export \{[^;]+;\n/gm, "").replace(/export default /g, "").replace(/export (?=(?:async )?function)/g, "");
  const compile = (s) => ts.transpileModule(s, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 } }).outputText;
  const FakeReact = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }), Fragment: "fragment" };
  const walk = (n) => !n || typeof n !== "object" ? [] : Array.isArray(n) ? n.flatMap(walk) : [n, ...(n.children || []).flatMap(walk)];
  let fetchCalls = 0;
  function mount(props) {
    const hooks = [];
    let cursor = 0, pending = [], dirty = false, tree = null;
    const useState = (init) => { const i = cursor++; if (!(i in hooks)) hooks[i] = init; return [hooks[i], (next) => { hooks[i] = typeof next === "function" ? next(hooks[i]) : next; dirty = true; }]; };
    const useRef = (init) => { const i = cursor++; return hooks[i] ||= { current: init }; };
    const useEffect = (fn, deps) => { const i = cursor++, old = hooks[i]; if (!old || deps.some((v, j) => !Object.is(v, old.deps[j]))) pending.push(() => { old?.cleanup?.(); hooks[i] = { deps, cleanup: fn() }; }); };
    const ctx = {
      React: FakeReact, useState, useEffect, useRef,
      getPlacePhoto: async () => { fetchCalls++; return null; },
      isGooglePlaceId, isPlaceOwnedPhotoUrl, isRepresentativePlacePhotoUrl, PLACE_DETAIL_PHOTO_STANDARD,
      PhotoCredit: "credit", PortraitAwareImg: "img", createPortal: (x) => x, PhotoLightbox: "lightbox",
      RailCount: "railcount", RailDots: "raildots", scrollRailTo: () => {}, track: () => {},
      useRailIndex: () => ({ count: 0, index: 0 }),
    };
    const Comp = new Function(...Object.keys(ctx), compile(strip(read("app/components/PlaceDetailPhotoHeader.js"))) + ";return PlaceDetailPhotoHeader;")(...Object.values(ctx));
    const render = () => {
      let guard = 0;
      do {
        if (++guard >= 12) throw new Error("header state failed to settle");
        cursor = 0; pending = []; dirty = false; tree = Comp(props);
        pending.forEach((fn) => fn());
      } while (dirty);
    };
    render();
    return { render, nodes: () => walk(tree), unmount: () => hooks.forEach((h) => h?.cleanup?.()) };
  }

  const h = mount({
    placeId: A,
    name: "Lummus Park",
    photos: [{ src: storedA, credit: "Photo by Jane Doe on Google Maps", creditHref: "" }],
  });
  const imgNode = () => h.nodes().find((n) => n.type === "img");
  const creditNode = () => h.nodes().find((n) => n.type === "credit");
  const mediaNode = () => h.nodes().find((n) => "data-place-detail-photo-media" in n.props);

  ok(fetchCalls === 0, "single server photo makes zero redundant /api/photo requests");
  ok(imgNode()?.props.src === storedA && imgNode()?.props.fetchPriority === "high",
    "single server photo mounts immediate high-priority <img> on client");
  ok(creditNode() === undefined, "credit waits until image decodes");
  imgNode().props.onLoad();
  h.render();
  ok(creditNode()?.props.credit?.source === "google" && creditNode()?.props.credit?.name === "Jane Doe",
    "decoded stored Google photo displays normalized author name with google source");
  ok(/^https:\/\/www\.google\.com\/maps\//.test(creditNode()?.props.credit?.mapsUri || ""),
    "decoded stored Google photo carries https Google Maps link");
  const zoomBtn = h.nodes().find((n) => n.type === "button" && n.props["aria-label"] === "View full photo of Lummus Park");
  zoomBtn.props.onClick();
  h.render();
  const viewer = h.nodes().find((n) => typeof n.type === "function" && n.type.name === "FullPhoto");
  ok(viewer?.props.photo?.src === storedA && viewer?.props.photo?.credit?.name === "Jane Doe",
    "tapping single server hero opens FullPhoto viewer with matching src and credit");
  imgNode().props.onError();
  h.render();
  ok(mediaNode() === undefined && creditNode() === undefined && h.nodes().some((n) => n.type === "h1"),
    "decode error on single server photo collapses media frame and keeps headline");
  h.unmount();
}

// ── 4. CWV cron monitors key SEO templates within the daily 24-hour window ──
{
  const cwvSrc = read("app/api/cron/cwv/route.js");
  const fnMatch = cwvSrc.match(/function pageList\(\)\s*\{[\s\S]*?\n\}/);
  ok(!!fnMatch, "app/api/cron/cwv/route.js declares pageList()");
  const pageList = fnMatch
    ? new Function("SITE_URL", "GUIDES", "CULTURE", fnMatch[0] + ";return pageList();")(SITE_URL, GUIDES, CULTURE)
    : [];
  const requiredTemplates = [
    "/",
    "/guides",
    "/restaurants/sarasota",
    "/things-to-do/sarasota",
    "/christmas-in-florida",
    "/florida-events",
    "/places/lummus-park-miami-beach",
  ];
  for (const path of requiredTemplates) {
    const full = SITE_URL + path;
    const idx = pageList.indexOf(full);
    ok(idx >= 0 && idx < 24,
      `CWV pageList() includes ${path} within the 24-hour getUTCHours() rotation (index ${idx})`);
  }
  ok(pageList.some((u) => u.startsWith(SITE_URL + "/guides/")) && pageList.some((u) => u.startsWith(SITE_URL + "/culture/")),
    "CWV pageList() retains guide and culture URLs");
}

if (fail.length) {
  console.error(`test-seo-20261207-photos-robots: FAIL (${fail.length} failed, ${pass} passed)`);
  for (const m of fail) console.error("  - " + m);
  process.exit(1);
}
console.log(`test-seo-20261207-photos-robots: OK — ${pass} assertions (robots allowlist via resolveRobots+RFC9309, stored CDN+takedown lock, PlaceDetailPhotoHeader single-photo SSR+lifecycle, CWV SEO template rotation)`);
