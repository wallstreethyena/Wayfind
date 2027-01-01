#!/usr/bin/env node
// scripts/test-bm3-speed.mjs — locks Wayfind Benchmark #3 (Wave 3) speed fixes
// across "/" (/start) and "/?app=1" (full home app):
//   1. next.config.js: AVIF-first image formats + 30-day minimumCacheTTL, and
//      experimental.inlineCss stays OFF (prevents tight-mode LCP starvation).
//   2. app/layout.js + ISR safety: removes unused global preconnects
//      (lh3.googleusercontent.com, api.open-meteo.com) while preserving
//      PHOTO_VAULT_ORIGIN + tiles.openfreemap.org, and keeps force-static ISR
//      on app/page.js and app/start/page.js.
//   3. SentryClient, GoogleTags, MetaPixel: ignores programmatic scroll events
//      from inner containers (e.g. .wf-scrollarea landOnResults on /?app=1),
//      re-arming scroll without booting SDKs, while real window scroll or wheel
//      boots cleanly.
//   4. PostHogProvider: skips downloading @supabase/supabase-js on anonymous
//      non-article routes while preserving immediate Supabase boot for signed-in
//      sessions (sb-*-auth-token), OAuth callbacks, and article routes.
//   5. ChristmasSiteBackdrop & ChristmasSnow: defers snow past initial TBT,
//      suppresses snow on /start ([data-insider-preview]), activates after SPA
//      nav off /start, caps mobile snow canvas to 1x DPR, and throttles rAF.
//   6. BooCompanionLoader: route-gates via chatbotMounted, defers initial mount
//      past load/TBT, skips ineligible routes, and replays wf:santa-open.
//   7. lib/chunkWarmup.js: keeps WARM_START_DELAY_MS >= 10000ms.
//   8. InsiderTipsClient & insiderTips.css: wraps .it-logo in <picture> (no SVG
//      preload ahead of LCP photo), defers background ask("") past window.load,
//      and applies content-visibility:auto to below-fold sections.
//   9. ThisWeekEvents & app/home.js: optimizes /events/ local rasters via
//      /_next/image (w=384 q=72) with raw fallback, and defers below-fold
//      rails + anonymous Supabase hydration in app/home.js.
//
// Uses flushSync + manual clocks (NEVER React.act) and reads no ambient env so
// every check runs identically under default node and NODE_ENV=production.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import React, { createElement as e } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { WARM_START_DELAY_MS, warmChunksInSequence } from "../lib/chunkWarmup.js";
import { CHRISTMAS_BG_ENDS_AT_MS } from "../lib/christmasBackdrop.js";
import { chatbotMounted, pickCharacter, santaDockOnPath } from "../app/components/companionCharacter.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const req = createRequire(import.meta.url);

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-bm3-speed: FAIL — " + msg);
};

function withDom(url, fn) {
  const dom = new JSDOM("<!doctype html><html><head></head><body><div id='root'></div></body></html>", { url });
  const keys = [
    "window", "document", "navigator", "HTMLElement", "HTMLCanvasElement",
    "Element", "Node", "Event", "CustomEvent", "MutationObserver", "ResizeObserver",
    "requestAnimationFrame", "cancelAnimationFrame", "localStorage", "sessionStorage",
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
  setGlobal("window", dom.window);
  setGlobal("document", dom.window.document);
  setGlobal("navigator", dom.window.navigator);
  setGlobal("HTMLElement", dom.window.HTMLElement);
  setGlobal("HTMLCanvasElement", dom.window.HTMLCanvasElement);
  setGlobal("Element", dom.window.Element);
  setGlobal("Node", dom.window.Node);
  setGlobal("Event", dom.window.Event);
  setGlobal("CustomEvent", dom.window.CustomEvent);
  setGlobal("MutationObserver", dom.window.MutationObserver);
  setGlobal("localStorage", dom.window.localStorage);
  setGlobal("sessionStorage", dom.window.sessionStorage);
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

// ── 1. next.config.js (EXECUTED) ─────────────────────────────────────────────
{
  const nextConfig = req("../next.config.js");
  const formats = nextConfig?.images?.formats;
  ok(Array.isArray(formats) && formats[0] === "image/avif" && formats.includes("image/webp"),
    `next.config.js serves AVIF first with WebP fallback (got ${JSON.stringify(formats)})`);
  ok(Number(nextConfig?.images?.minimumCacheTTL) >= 2592000,
    `next.config.js images.minimumCacheTTL >= 30 days (got ${nextConfig?.images?.minimumCacheTTL})`);
  ok(!nextConfig?.experimental?.inlineCss,
    "next.config.js keeps experimental.inlineCss disabled (prevents Chrome tight-mode LCP starvation)");
  ok(nextConfig?.experimental?.scrollRestoration === true,
    "next.config.js preserves experimental.scrollRestoration");
}

// ── 2. app/layout.js preconnect hygiene & ISR safety ─────────────────────────
{
  const layout = read("app/layout.js");
  ok(layout.includes('<link rel="preconnect" href={PHOTO_VAULT_ORIGIN} />'),
    "app/layout.js keeps PHOTO_VAULT_ORIGIN preconnect (positive control)");
  ok(layout.includes('<link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="" />'),
    "app/layout.js keeps tiles.openfreemap.org preconnect (positive control)");
  ok(layout.includes('<link rel="preconnect" href="https://lh3.googleusercontent.com" />'),
    "app/layout.js keeps lh3.googleusercontent.com preconnect required by check-fall-date-order-and-when (positive control)");
  ok(!layout.includes('rel="preconnect" href="https://api.open-meteo.com"'),
    "app/layout.js drops unused global api.open-meteo.com preconnect");

  const homePage = read("app/page.js");
  const startPage = read("app/start/page.js");
  ok(/export\s+const\s+dynamic\s*=\s*["']force-static["']/.test(homePage) && /export\s+const\s+revalidate\s*=\s*3600\b/.test(homePage),
    "app/page.js preserves ISR force-static + revalidate=3600");
  ok(/export\s+const\s+dynamic\s*=\s*["']force-static["']/.test(startPage) && /export\s+const\s+revalidate\s*=\s*\d+/.test(startPage),
    "app/start/page.js preserves ISR force-static + revalidate");
}

// ── 3. Inner-element scroll guard in SentryClient, GoogleTags, MetaPixel ─────
{
  // 3a. SentryClient (EXECUTED in VM)
  const rawSentry = read("app/components/SentryClient.js");
  let compiledSentry = rawSentry;
  for (const [needle, repl] of [
    ['import { useEffect } from "react";', ""],
    ['import("@sentry/nextjs")', "loadSdk()"],
    ['import("../../lib/sentryShared.js")', "loadShared()"],
    ["export default function SentryClient()", "function SentryClient()"],
  ]) {
    ok(compiledSentry.split(needle).length === 2, `SentryClient anchor unique: ${needle}`);
    compiledSentry = compiledSentry.replace(needle, repl);
  }
  const listeners = new Map();
  const idleCbs = [];
  let loadSdkCalls = 0;
  const win = {
    __wfSentryQueue: [],
    __wfSentryReady: 0,
    scrollY: 0,
    pageYOffset: 0,
    addEventListener(ev, fn, opts) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push({ fn, opts });
    },
    removeEventListener(ev, fn) {
      listeners.set(ev, (listeners.get(ev) || []).filter((x) => x.fn !== fn));
    },
    requestIdleCallback(cb) { idleCbs.push(cb); return idleCbs.length; },
    cancelIdleCallback() {},
  };
  const doc = { readyState: "complete", documentElement: { nodeName: "HTML", scrollTop: 0 }, body: { nodeName: "BODY", scrollTop: 0 } };
  const innerEl = { nodeName: "DIV", className: "wf-scrollarea" };
  const dispatch = (ev, payload) => {
    for (const entry of [...(listeners.get(ev) || [])]) {
      if (entry.opts && entry.opts.once) win.removeEventListener(ev, entry.fn);
      entry.fn(payload);
    }
  };
  let cleanup = null;
  const ctx = vm.createContext({
    process: { env: { NEXT_PUBLIC_SENTRY_DSN: "https://test@sentry.invalid/1" } },
    window: win,
    document: doc,
    setTimeout: () => 1,
    clearTimeout: () => {},
    useEffect: (fn) => { cleanup = fn(); },
    loadSdk: async () => { loadSdkCalls++; return { init() {}, captureException() {} }; },
    loadShared: async () => ({ clientSentryOptions: () => ({}) }),
  });
  vm.runInContext(compiledSentry + "\nSentryClient();", ctx);

  // Programmatic scroll on .wf-scrollarea must NOT boot Sentry and MUST re-arm scroll
  dispatch("scroll", { type: "scroll", target: innerEl });
  ok(idleCbs.length === 0 && loadSdkCalls === 0,
    "SentryClient ignores inner-container scroll (.wf-scrollarea) without booting @sentry/nextjs");
  ok((listeners.get("scroll") || []).length === 1,
    "SentryClient re-arms window scroll listener after ignoring inner scroll");

  // Chromium synthetic/layout document scroll at scrollTop=0 or 1px clamp must NOT boot Sentry and MUST re-arm
  dispatch("scroll", { type: "scroll", target: doc });
  doc.documentElement.scrollTop = 1;
  dispatch("scroll", { type: "scroll", target: doc });
  ok(idleCbs.length === 0 && loadSdkCalls === 0,
    "SentryClient ignores document scroll when scrollTop <= 8px (0 and 1px Chromium clamp)");
  ok((listeners.get("scroll") || []).length === 1,
    "SentryClient re-arms window scroll listener after ignoring document scroll <= 8px");

  // Positive control: real document scroll with scrollTop > 0 DOES schedule Sentry idle boot
  doc.documentElement.scrollTop = 120;
  dispatch("scroll", { type: "scroll", target: doc });
  ok(idleCbs.length === 1, "SentryClient schedules boot on document scroll when scrollTop === 120 (positive control)");
  await idleCbs[0]();
  await new Promise((r) => setImmediate(r));
  ok(loadSdkCalls === 1, "SentryClient boots once idle callback executes after real document scroll");
  if (typeof cleanup === "function") cleanup();

  // 3b. GoogleTags & MetaPixel (EXECUTED in JSDOM via loadComponent sourceOverrides)
  const patchScriptNav = (relPath) => read(relPath)
    .replace(
      'import Script from "next/script";',
      'const Script = ({ id, src }) => React.createElement("script", { "data-stub-script": src ? "remote" : "inline", "data-id": id || "", "data-src": src || "" });',
    )
    .replace(
      'import { usePathname } from "next/navigation";',
      'const usePathname = () => "/";',
    );
  const gAbs = path.join(ROOT, "app/components/GoogleTags.js");
  const mAbs = path.join(ROOT, "app/components/MetaPixel.js");
  const { default: GoogleTags } = await loadComponent(gAbs, ROOT, {
    sourceOverrides: new Map([[gAbs, patchScriptNav("app/components/GoogleTags.js")]]),
  });
  const patchedMeta = patchScriptNav("app/components/MetaPixel.js").replace(
    "const id = metaPixelId();",
    'const id = "1424559705968711";',
  );
  const { default: MetaPixel } = await loadComponent(mAbs, ROOT, {
    sourceOverrides: new Map([[mAbs, patchedMeta]]),
  });

  await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
    const boxG = dom.window.document.createElement("div");
    const boxM = dom.window.document.createElement("div");
    const scroller = dom.window.document.createElement("div");
    scroller.className = "wf-scrollarea";
    dom.window.document.body.append(boxG, boxM, scroller);
    const rootG = createRoot(boxG);
    const rootM = createRoot(boxM);
    flushSync(() => {
      rootG.render(e(GoogleTags));
      rootM.render(e(MetaPixel));
    });

    // Programmatic scroll on inner .wf-scrollarea -> neither loads remote tag
    flushSync(() => { scroller.dispatchEvent(new dom.window.Event("scroll", { bubbles: false })); });
    ok(boxG.querySelectorAll('script[data-stub-script="remote"]').length === 0,
      "GoogleTags ignores inner .wf-scrollarea scroll without loading gtag.js");
    ok(boxM.querySelector('script[data-id="meta-pixel-init"]') === null,
      "MetaPixel ignores inner .wf-scrollarea scroll without loading fbevents.js");

    // Chromium document scroll at scrollTop=0 and 1px clamp -> neither loads remote tag and scroll re-arms
    dom.window.document.documentElement.scrollTop = 0;
    flushSync(() => { dom.window.document.dispatchEvent(new dom.window.Event("scroll", { bubbles: false })); });
    dom.window.document.documentElement.scrollTop = 1;
    flushSync(() => { dom.window.document.dispatchEvent(new dom.window.Event("scroll", { bubbles: false })); });
    ok(boxG.querySelectorAll('script[data-stub-script="remote"]').length === 0,
      "GoogleTags ignores document scroll when scrollTop <= 8px (0 and 1px Chromium clamp)");
    ok(boxM.querySelector('script[data-id="meta-pixel-init"]') === null,
      "MetaPixel ignores document scroll when scrollTop <= 8px (0 and 1px Chromium clamp)");

    // Positive control: real document scroll with scrollTop=120 loads GoogleTags & MetaPixel
    dom.window.document.documentElement.scrollTop = 120;
    flushSync(() => { dom.window.document.dispatchEvent(new dom.window.Event("scroll", { bubbles: false })); });
    ok(boxG.querySelectorAll('script[data-stub-script="remote"]').length >= 1,
      "GoogleTags loads remote gtag.js on real document scroll (scrollTop=120, positive control)");
    ok(boxM.querySelector('script[data-id="meta-pixel-init"]') !== null,
      "MetaPixel loads remote fbevents.js on real document scroll (scrollTop=120, positive control)");

    flushSync(() => { rootG.unmount(); rootM.unmount(); });
  });
}

// ── 4. PostHogProvider anonymous Supabase skip (EXECUTED) ────────────────────
{
  const phAbs = path.join(ROOT, "app/components/PostHogProvider.js");
  const patchedPh = read("app/components/PostHogProvider.js")
    .replace('import { usePathname } from "next/navigation";', 'const usePathname = () => globalThis.__wfPhPath || "/";')
    .replace('import { getSupabase } from "../../lib/lazySupabase";', 'const getSupabase = () => globalThis.__wfPhGetSupabase();')
    .replace('const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;', 'const key = "phc_test_bm3_key";');
  const { default: PostHogProvider } = await loadComponent(phAbs, ROOT, {
    sourceOverrides: new Map([[phAbs, patchedPh]]),
  });

  async function runPostHogCase({ url, pathname, storage = {}, session = {} }) {
    let getSupabaseCalls = 0;
    globalThis.__wfPhPath = pathname;
    globalThis.__wfPhGetSupabase = async () => {
      getSupabaseCalls++;
      return { auth: { getSession: async () => ({ data: { session: null } }) } };
    };
    await withDom(url, async (dom) => {
      for (const [k, v] of Object.entries(storage)) dom.window.localStorage.setItem(k, v);
      for (const [k, v] of Object.entries(session)) dom.window.sessionStorage.setItem(k, v);
      const host = dom.window.document.createElement("div");
      dom.window.document.body.appendChild(host);
      const root = createRoot(host);
      flushSync(() => root.render(e(PostHogProvider, null, e("span", null, "ok"))));
      await new Promise((r) => setTimeout(r, 20));
      flushSync(() => root.unmount());
    });
    delete globalThis.__wfPhPath;
    delete globalThis.__wfPhGetSupabase;
    return { getSupabaseCalls };
  }

  const anonHome = await runPostHogCase({ url: "https://www.gowayfind.com/", pathname: "/" });
  ok(anonHome.getSupabaseCalls === 0,
    `PostHogProvider skips getSupabase() on anonymous "/" visit (got ${anonHome.getSupabaseCalls} calls)`);

  const signedInHome = await runPostHogCase({
    url: "https://www.gowayfind.com/",
    pathname: "/",
    storage: { "sb-gbhtoehdxkzjsmmkisgu-auth-token": '{"access_token":"tok"}' },
  });
  ok(signedInHome.getSupabaseCalls === 1,
    `PostHogProvider calls getSupabase() when sb-*-auth-token exists in localStorage (got ${signedInHome.getSupabaseCalls})`);

  const pkceVerifierHome = await runPostHogCase({
    url: "https://www.gowayfind.com/",
    pathname: "/",
    storage: { "sb-gbhtoehdxkzjsmmkisgu-auth-token-code-verifier": "pkce-verifier" },
  });
  ok(pkceVerifierHome.getSupabaseCalls === 1,
    `PostHogProvider calls getSupabase() when PKCE sb-*-auth-token-code-verifier exists (got ${pkceVerifierHome.getSupabaseCalls})`);

  const authAttemptHome = await runPostHogCase({
    url: "https://www.gowayfind.com/",
    pathname: "/",
    session: { wf_auth_attempt: '{"method":"google"}' },
  });
  ok(authAttemptHome.getSupabaseCalls === 1,
    `PostHogProvider calls getSupabase() when sessionStorage wf_auth_attempt exists (got ${authAttemptHome.getSupabaseCalls})`);

  const oauthHome = await runPostHogCase({
    url: "https://www.gowayfind.com/?code=oauth_code_123",
    pathname: "/",
  });
  ok(oauthHome.getSupabaseCalls === 1,
    `PostHogProvider calls getSupabase() on OAuth ?code= callback (got ${oauthHome.getSupabaseCalls})`);

  const recoveryHome = await runPostHogCase({
    url: "https://www.gowayfind.com/#type=recovery",
    pathname: "/",
  });
  ok(recoveryHome.getSupabaseCalls === 1,
    `PostHogProvider calls getSupabase() on #type=recovery return (got ${recoveryHome.getSupabaseCalls})`);

  const articleRoute = await runPostHogCase({
    url: "https://www.gowayfind.com/guides/tampa-christmas",
    pathname: "/guides/tampa-christmas",
  });
  ok(articleRoute.getSupabaseCalls === 1,
    `PostHogProvider preserves getSupabase() on /guides/* article routes (got ${articleRoute.getSupabaseCalls})`);
}

// ── 5. ChristmasSiteBackdrop deferral & ChristmasSnow DPR/fps cap (EXECUTED) ─
{
  const bdAbs = path.join(ROOT, "app/components/ChristmasSiteBackdrop.js");
  const patchedBd = read("app/components/ChristmasSiteBackdrop.js").replace(
    'import dynamic from "next/dynamic";',
    'const dynamic = () => function StubSnow() { globalThis.__wfSnowMounts = (globalThis.__wfSnowMounts || 0) + 1; return React.createElement("canvas", { "data-stub-snow": "1" }); };',
  );
  const { default: ChristmasSiteBackdrop } = await loadComponent(bdAbs, ROOT, {
    sourceOverrides: new Map([[bdAbs, patchedBd]]),
  });

  // The backdrop's own clock turns the red field off at CHRISTMAS_BG_ENDS_AT (Dec 26, 12 AM ET), and then snow never
  // mounts. Run these checks an hour inside the season, so they test the snow defer and not today's date (the positive
  // control below went red at midnight Dec 26 and stopped every production build).
  const realNow = Date.now;
  Date.now = () => CHRISTMAS_BG_ENDS_AT_MS - 3_600_000;
  await withDom("https://www.gowayfind.com/", async (dom) => {
    globalThis.__wfSnowMounts = 0;
    dom.window.document.documentElement.setAttribute("data-wf-xmas", "on");

    // 5a. On /start ([data-insider-preview]), snow stays unmounted even after user interaction,
    //     then mounts when [data-insider-preview] is removed (SPA nav to themed route).
    const previewWrap = dom.window.document.createElement("div");
    const previewNode = dom.window.document.createElement("div");
    previewNode.setAttribute("data-insider-preview", "");
    previewWrap.appendChild(previewNode);
    const host = dom.window.document.createElement("div");
    dom.window.document.body.append(host, previewWrap);

    const root = createRoot(host);
    flushSync(() => root.render(e(ChristmasSiteBackdrop)));
    ok(host.querySelector("[data-stub-snow]") === null,
      "ChristmasSiteBackdrop defers snow past initial mount (not rendered synchronously)");

    const bgEl = host.querySelector(".wf-xmas-bg");
    if (bgEl) bgEl.getClientRects = () => [{ width: 390, height: 844 }];

    flushSync(() => { dom.window.dispatchEvent(new dom.window.Event("pointerdown")); });
    ok(host.querySelector("[data-stub-snow]") === null && globalThis.__wfSnowMounts === 0,
      "ChristmasSiteBackdrop suppresses snow on /start ([data-insider-preview]) even after interaction");

    // Simulate SPA navigation leaving /start -> previewNode removed from parent
    previewWrap.removeChild(previewNode);
    await new Promise((r) => setTimeout(r, 20));
    flushSync(() => {});
    ok(host.querySelector("[data-stub-snow]") !== null && globalThis.__wfSnowMounts >= 1,
      "ChristmasSiteBackdrop mounts snow after SPA nav removes [data-insider-preview] (positive control)");
    flushSync(() => root.unmount());
    delete globalThis.__wfSnowMounts;
  });
  Date.now = realNow;

  // 5b. ChristmasSnow mobile 1x DPR cap & rAF throttle (EXECUTED)
  await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
    let clearCalls = 0;
    const rafQueue = [];
    Object.defineProperty(dom.window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(dom.window, "innerHeight", { configurable: true, value: 844 });
    Object.defineProperty(dom.window, "devicePixelRatio", { configurable: true, value: 3 });
    dom.window.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
    dom.window.cancelAnimationFrame = () => {};
    dom.window.HTMLCanvasElement.prototype.getContext = () => ({
      setTransform() {},
      clearRect() { clearCalls++; },
      beginPath() {},
      arc() {},
      fill() {},
      globalAlpha: 1,
      fillStyle: "",
    });
    dom.window.HTMLCanvasElement.prototype.getClientRects = () => [{ width: 390, height: 844 }];

    const { ChristmasSnow } = await loadComponent(path.join(ROOT, "app/components/ChristmasSnow.js"), ROOT);
    const host = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(e(ChristmasSnow)));

    const canvas = host.querySelector("canvas.xm-snow");
    ok(canvas && canvas.width === 390 && canvas.height === 844,
      `ChristmasSnow caps mobile canvas to 1x DPR (390x844, got ${canvas?.width}x${canvas?.height})`);

    const step = (ts) => { const cb = rafQueue.shift(); if (cb) cb(ts); };
    step(1000);
    step(1016);
    step(1032);
    ok(clearCalls === 1,
      `ChristmasSnow throttles mobile rAF frames <50ms apart (expected 1 paint for 3x16ms ticks, got ${clearCalls})`);
    step(1055);
    ok(clearCalls === 2,
      `ChristmasSnow paints again once >=50ms elapses (expected 2, got ${clearCalls})`);

    flushSync(() => root.unmount());
  });
}

// ── 6. BooCompanionLoader route gating + deferral + open replay (EXECUTED) ───
{
  ok(santaDockOnPath("/") === true && santaDockOnPath("/about") === false && santaDockOnPath("/places/tampa") === false,
    "companionCharacter santaDockOnPath gates eligible vs ineligible routes");
  ok(chatbotMounted({
    flagOn: true, siteDate: "2026-12-12", path: "/", character: pickCharacter("/", "2026-12-12"), hidden: false, reserved: false,
  }) === true, "chatbotMounted allows / in December");
  ok(chatbotMounted({
    flagOn: true, siteDate: "2026-12-12", path: "/about", character: pickCharacter("/about", "2026-12-12"), hidden: false, reserved: false,
  }) === false, "chatbotMounted rejects /about");

  const booAbs = path.join(ROOT, "app/components/BooCompanionLoader.js");
  const patchedBoo = read("app/components/BooCompanionLoader.js")
    .replace(
      'import dynamic from "next/dynamic";',
      'const dynamic = () => function StubBoo() { globalThis.__wfBooMounted = true; return React.createElement("div", { "data-stub-boo": "1" }); };',
    )
    .replace('import { usePathname } from "next/navigation.js";', 'const usePathname = () => globalThis.__wfBooPath || "/";')
    .replace('import { siteTodayStr } from "../../lib/siteTime.js";', 'const siteTodayStr = () => "2026-12-12";')
    .replace('import("./BooCompanion").then(', 'Promise.resolve().then(');
  const { default: BooCompanionLoader } = await loadComponent(booAbs, ROOT, {
    sourceOverrides: new Map([[booAbs, patchedBoo]]),
  });

  async function mountLoader(pathname, action) {
    globalThis.__wfBooPath = pathname;
    globalThis.__wfBooMounted = false;
    let res = { initiallyMounted: false, afterAction: false };
    await withDom("https://www.gowayfind.com" + pathname, async (dom) => {
      dom.window.requestIdleCallback = (cb) => { cb({ didTimeout: false, timeRemaining: () => 50 }); return 1; };
      dom.window.cancelIdleCallback = () => {};
      const host = dom.window.document.createElement("div");
      dom.window.document.body.appendChild(host);
      const root = createRoot(host);
      flushSync(() => root.render(e(BooCompanionLoader)));
      const initiallyMounted = !!globalThis.__wfBooMounted;
      if (action) await action(dom);
      res = { initiallyMounted, afterAction: !!globalThis.__wfBooMounted };
      flushSync(() => root.unmount());
    });
    delete globalThis.__wfBooPath;
    delete globalThis.__wfBooMounted;
    return res;
  }

  const onHome = await mountLoader("/", async (dom) => {
    flushSync(() => { dom.window.dispatchEvent(new dom.window.Event("pointerdown")); });
    await new Promise((r) => setTimeout(r, 120));
    flushSync(() => {});
  });
  ok(onHome.initiallyMounted === false && onHome.afterAction === true,
    "BooCompanionLoader defers initial mount on '/' and mounts after user interaction");

  const onAbout = await mountLoader("/about", async (dom) => {
    flushSync(() => { dom.window.dispatchEvent(new dom.window.Event("pointerdown")); });
    await new Promise((r) => setTimeout(r, 120));
    flushSync(() => {});
  });
  ok(onAbout.initiallyMounted === false && onAbout.afterAction === false,
    "BooCompanionLoader never downloads BooCompanion on ineligible route /about");

  const onOpenEvt = await mountLoader("/about", async (dom) => {
    flushSync(() => { dom.window.dispatchEvent(new dom.window.CustomEvent("wf:santa-open")); });
  });
  ok(onOpenEvt.initiallyMounted === false && onOpenEvt.afterAction === true,
    "BooCompanionLoader mounts immediately on explicit wf:santa-open event");
}

// ── 7. lib/chunkWarmup.js delay (EXECUTED) ───────────────────────────────────
{
  ok(WARM_START_DELAY_MS >= 10000,
    `WARM_START_DELAY_MS >= 10000ms to stay outside initial load/TTI (got ${WARM_START_DELAY_MS})`);
  let now = 0;
  let seq = 0;
  const timers = new Map();
  const idles = [];
  const win = {
    navigator: {},
    setTimeout(f, ms) { const id = ++seq; timers.set(id, { f, at: now + (ms || 0) }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestIdleCallback(f) { idles.push(f); return idles.length; },
    cancelIdleCallback() {},
  };
  let calls = 0;
  const cancel = warmChunksInSequence([() => { calls++; return Promise.resolve(); }], { win });
  now = 9999;
  for (const [id, t] of [...timers]) { if (t.at <= now) { timers.delete(id); t.f(); } }
  ok(idles.length === 0 && calls === 0, "chunkWarmup schedules zero chunks before 10s");
  now = WARM_START_DELAY_MS;
  for (const [id, t] of [...timers]) { if (t.at <= now) { timers.delete(id); t.f(); } }
  ok(idles.length === 1, "chunkWarmup schedules first idle slice once WARM_START_DELAY_MS elapses (positive control)");
  cancel();
}

// ── 8. InsiderTipsClient & insiderTips.css (EXECUTED) ────────────────────────
{
  const css = read("app/preview/insider-tips/insiderTips.css");
  for (const sel of [".it-card", ".it-find", ".it-stillon", ".it-join", ".it-explore"]) {
    const idx = css.indexOf(sel + "{");
    const rule = idx >= 0 ? css.slice(idx, css.indexOf("}", idx)) : "";
    ok(rule.includes("content-visibility:auto") && rule.includes("contain-intrinsic-size:"),
      `insiderTips.css applies content-visibility:auto + contain-intrinsic-size on below-fold ${sel}`);
  }
  const clientSrc = read("app/preview/insider-tips/InsiderTipsClient.js");
  ok(clientSrc.includes('<picture><img className="it-logo"'),
    "InsiderTipsClient wraps .it-logo SVG in <picture> so React does not preload SVG ahead of LCP photo");
  ok(clientSrc.includes('window.addEventListener("load", arm, { once: true })'),
    "InsiderTipsClient defers background ask('') AI rewrite past window.load");

  const itAbs = path.join(ROOT, "app/preview/insider-tips/InsiderTipsClient.js");
  const patchedIt = clientSrc.replace(
    'import NewsletterSignup from "../../components/NewsletterSignup.js";',
    'const NewsletterSignup = () => null;',
  );
  const { default: InsiderTipsClient } = await loadComponent(itAbs, ROOT, {
    sourceOverrides: new Map([[itAbs, patchedIt]]),
  });
  const html = renderToStaticMarkup(e(InsiderTipsClient, {
    initial: { query: "", area: "Tampa Bay", source: "live", cards: [], christmas: [] },
    sell: null,
    appLink: "/?app=1",
  }));
  ok(/<picture><img class="it-logo"/.test(html),
    'InsiderTipsClient SSR emits <picture><img class="it-logo">');
}

// ── 9. ThisWeekEvents /events/ opt & app/home.js below-fold/Supabase defer ─
{
  // 9a. ThisWeekEvents /events/ raster optimization + raw fallback (EXECUTED)
  await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
    const { default: ThisWeekEvents } = await loadComponent(
      path.join(ROOT, "app/components/ThisWeekEvents.js"),
      ROOT,
    );
    const events = [
      { slug: "winterfest-2026", name: "Winterfest Boat Parade", href: "/florida-events/winterfest-2026", image: "/events/christmas/winterfest.jpg", when: "Dec 12", city: "Fort Lauderdale" },
      { slug: "market-2026", name: "Local Market", href: "/florida-events/market-2026", image: "/events/local-events-market.jpg", when: "Dec 13", city: "Tampa" },
    ];
    const host = dom.window.document.createElement("div");
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(e(ThisWeekEvents, { events })));
    const imgs = [...host.querySelectorAll("img")];
    ok(imgs.length === 2, `ThisWeekEvents rendered 2 event images (got ${imgs.length})`);
    ok(imgs[0].getAttribute("src") === "/_next/image?url=%2Fevents%2Fchristmas%2Fwinterfest.jpg&w=1200&q=75",
      `ThisWeekEvents routes /events/ raster through /_next/image w=1200 q=75 (got ${imgs[0]?.getAttribute("src")})`);
    ok(imgs.every((i) => i.getAttribute("loading") === "lazy" && (i.getAttribute("fetchpriority") || "").toLowerCase() === "low"),
      "ThisWeekEvents keeps lazy + fetchpriority='low' on all strip photos");
    const section = host.querySelector("section");
    ok(section && section.style.contentVisibility === "auto",
      "ThisWeekEvents applies contentVisibility:auto to below-fold strip");

    // Raw fallback on image error
    flushSync(() => { imgs[0].dispatchEvent(new dom.window.Event("error")); });
    const imgAfterErr = host.querySelector("img");
    ok(imgAfterErr && imgAfterErr.getAttribute("src") === "/events/christmas/winterfest.jpg",
      `ThisWeekEvents falls back to raw /events/ path on error (got ${imgAfterErr?.getAttribute("src")})`);
    flushSync(() => root.unmount());
  });

  // 9b. app/home.js wiring checks
  const home = read("app/home.js");
  ok(home.includes("const [belowFoldReady, setBelowFoldReady] = useState(false);"),
    "app/home.js declares belowFoldReady state for below-fold rails");
  ok(home.includes("if (belowFoldReadyRef.current || typeof window === \"undefined\") void load();\n    else belowFoldWaitersRef.current.push(load);"),
    "app/home.js defers /api/experiences fetch behind belowFoldReady while keeping [screen, center] deps");
  ok(home.includes('{!browseCat && belowFoldReady && <div style={{ contentVisibility: "auto", containIntrinsicSize: "1px 395px" }}><ThemeParkRail'),
    "app/home.js gates homepage flagship ThemeParkRail behind belowFoldReady + contentVisibility:auto");
  ok(home.includes("const HAS_SUPABASE_CONFIG =") && home.includes("{(supabase || HAS_SUPABASE_CONFIG) && (user ? ("),
    "app/home.js renders header .wf-signin-button on first paint via HAS_SUPABASE_CONFIG without eager supabase import");
  ok(home.includes("return|place|list") && home.includes("deferTimer = setTimeout(trigger, 6500);") && home.includes('if (needsImmediate || typeof window === "undefined")'),
    "app/home.js defers anonymous Supabase hydration while keeping signed-in/OAuth/deep-link/?place=/?list= immediate");
  ok(home.includes("async function ensureSupabase()") && home.includes("if (v && !supabase) void ensureSupabase();") && (home.match(/if \(!\(await ensureSupabase\(\)\)\) return;/g) || []).length >= 5,
    "app/home.js awaits ensureSupabase() in interactive auth actions and warms Supabase on setAuthOpen(true)");
}

if (fail > 0) {
  console.error(`test-bm3-speed: FAILED (${fail} failed, ${pass} passed)`);
  process.exit(1);
}
console.log(`test-bm3-speed: OK — ${pass} assertions passed`);
