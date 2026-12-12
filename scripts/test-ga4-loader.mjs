#!/usr/bin/env node
/**
 * scripts/test-ga4-loader.mjs — Hermetic RENDER guard for the GA4 loader
 * (app/components/GoogleTags.js + lib/analytics.js + app/layout.js).
 *
 * Compiles and executes the REAL GoogleTags component and lib/analytics.js
 * across isolated env configurations via loadComponent() + renderToStaticMarkup()
 * + JSDOM createRoot/flushSync (no React.act(), safe under NODE_ENV=production):
 *   (a) Absent GA4 ID: renders nothing (0 <script> tags) when both GA4 and Ads
 *       IDs are absent/disabled; emits zero GA4 gtag('config', 'G-...') calls
 *       and zero GA4 page_view events when only Ads ID is active.
 *   (b) Env-driven & validated: uses NEXT_PUBLIC_GA4_MEASUREMENT_ID verbatim
 *       across two distinct env values, rejects malformed IDs, and ships zero
 *       hardcoded G- measurement IDs in source.
 *   (c) After-interactive / non-blocking: inline stub uses strategy="afterInteractive",
 *       remote gtag/js is deferred past initial organic paint until interaction /
 *       route change / post-load fallback timer and uses strategy="lazyOnload"
 *       (never strategy="beforeInteractive"). Native & /group-plans stay silent.
 *
 * Red-proved by mutating app/components/GoogleTags.js and lib/analytics.js
 * directly (never the assertions).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");

let pass = 0;
const fails = [];
const ok = (cond, msg) => {
  if (cond) pass++;
  else fails.push(msg);
};

const e = React.createElement;
const gtagsAbs = path.join(ROOT, "app/components/GoogleTags.js");
const analyticsAbs = path.join(ROOT, "lib/analytics.js");

function patchNextImports(relPath) {
  return read(relPath)
    .replace(
      'import Script from "next/script";',
      'const Script = ({ id, strategy, src, children }) => React.createElement("script", { "data-next-script": id || "", "data-strategy": strategy || "", "data-src": src || "" }, typeof children === "string" ? children : null);',
    )
    .replace(
      'import { usePathname } from "next/navigation";',
      'const usePathname = () => globalThis.__wfTestPathname || "/";',
    );
}

// Each call compiles a fresh copy of GoogleTags.js AND lib/analytics.js into a
// new temp directory so lib/analytics.js re-reads its static env bindings
// without reading ambient shell env in this guard (hermetic by construction).
async function loadWithEnv({ ga4, ads } = {}) {
  if (ga4 === undefined) delete process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
  else process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = ga4;

  if (ads === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
  else process.env.NEXT_PUBLIC_GOOGLE_ADS_ID = ads;

  const overrides = new Map([[gtagsAbs, patchNextImports("app/components/GoogleTags.js")]]);
  let graphMap = null;
  const gtagsMod = await loadComponent(gtagsAbs, ROOT, {
    sourceOverrides: overrides,
    onGraph: (m) => { graphMap = m; },
  });
  const compiledAnalytics = graphMap && graphMap.get(analyticsAbs);
  const analyticsMod = compiledAnalytics ? await import(compiledAnalytics) : null;
  return { GoogleTags: gtagsMod.default, analytics: analyticsMod };
}

const savedGlobals = Object.fromEntries(
  ["window", "document", "navigator", "localStorage", "location", "setTimeout", "clearTimeout", "__wfTestPathname"]
    .map((k) => [k, globalThis[k]]),
);
const setG = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const origSetTimeout = globalThis.setTimeout;
const origClearTimeout = globalThis.clearTimeout;
const tick = () => new Promise((r) => origSetTimeout(r, 10));

async function mountInDom(Component, {
  url = "https://www.gowayfind.com/",
  pathname = "/",
  ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  webdriver = false,
  internalMark = false,
  readyState = "complete",
  execInit = false,
  installSpyGtag = false,
} = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url,
    runScripts: "outside-only",
  });
  const timers = [];
  let nextTid = 20000;
  const mem = new Map();
  if (internalMark) mem.set("wf_internal_browser_v1", "1");
  const ls = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  Object.defineProperty(dom.window, "localStorage", { value: ls, configurable: true });
  Object.defineProperty(dom.window.document, "readyState", { value: readyState, configurable: true });
  const gtagSpy = [];
  if (installSpyGtag) {
    dom.window.gtag = (...args) => { gtagSpy.push(args); };
  }

  setG("window", dom.window);
  setG("document", dom.window.document);
  setG("location", dom.window.location);
  setG("localStorage", ls);
  setG("navigator", { userAgent: ua, webdriver });
  setG("__wfTestPathname", pathname);
  setG("setTimeout", (fn, ms = 0, ...args) => {
    if (Number(ms) < 1000) return origSetTimeout(fn, ms, ...args);
    const id = nextTid++;
    timers.push({ id, fn: () => fn(...args), ms: Number(ms), cleared: false });
    return id;
  });
  setG("clearTimeout", (id) => {
    const t = timers.find((x) => x.id === id);
    if (t) { t.cleared = true; return; }
    origClearTimeout(id);
  });

  const rootEl = dom.window.document.getElementById("root");
  const root = createRoot(rootEl);
  flushSync(() => { root.render(e(Component)); });
  await tick();

  if (execInit) {
    const initEl = rootEl.querySelector('script[data-next-script="google-gtag-init"]');
    if (initEl && initEl.textContent) dom.window.eval(initEl.textContent);
  }

  const strategies = () =>
    [...rootEl.querySelectorAll("script[data-next-script]")].map((s) => ({
      id: s.getAttribute("data-next-script"),
      strategy: s.getAttribute("data-strategy"),
      src: s.getAttribute("data-src"),
      body: s.textContent || "",
    }));

  return {
    dom, rootEl, timers, strategies, gtagSpy,
    rerender: async (nextPath) => {
      if (nextPath !== undefined) setG("__wfTestPathname", nextPath);
      flushSync(() => { root.render(e(Component)); });
      await tick();
    },
    fire: async (evName) => {
      flushSync(() => { dom.window.dispatchEvent(new dom.window.Event(evName)); });
      await tick();
    },
    runTimer: async (t) => {
      flushSync(() => { t.fn(); });
      await tick();
    },
    unmount: () => { flushSync(() => { root.unmount(); }); },
  };
}

const dataLayerCalls = (dom) =>
  Array.isArray(dom.window.dataLayer) ? dom.window.dataLayer.map((args) => Array.from(args)) : [];

try {
  // ── (a) Absent GA4 ID: renders nothing when both absent; zero GA4 config when only Ads active ──
  {
    const { GoogleTags, analytics } = await loadWithEnv({ ga4: undefined, ads: "off" });
    ok(analytics.ga4Id() === null && analytics.adsId() === null,
      "when GA4 is unset and Ads is disabled, both ga4Id() and adsId() resolve to null");

    setG("__wfTestPathname", "/");
    const ssrHtml = renderToStaticMarkup(e(GoogleTags));
    ok(ssrHtml === "", `SSR renders nothing when GA4 and Ads are both absent (got ${JSON.stringify(ssrHtml)})`);

    const m = await mountInDom(GoogleTags, { url: "https://www.gowayfind.com/?gclid=TEST_NONE", pathname: "/" });
    ok(m.rootEl.querySelectorAll("script").length === 0,
      "client mount renders 0 scripts when GA4 and Ads are both absent (even on ?gclid=)");
    ok(m.timers.length === 0, "arms 0 fallback timers when GA4 and Ads are both absent");
    await m.fire("pointerdown");
    await m.rerender("/places/ChIJ-absent-test");
    ok(m.rootEl.querySelectorAll("script").length === 0,
      "remains completely empty after pointerdown and route change when GA4 and Ads are absent");
    m.unmount();
  }

  {
    const { GoogleTags, analytics } = await loadWithEnv({ ga4: undefined, ads: undefined });
    ok(analytics.ga4Id() === null && /^AW-\d{6,15}$/.test(analytics.adsId() || ""),
      "when only GA4 env is absent, ga4Id() is null while default Ads ID remains active");

    const m = await mountInDom(GoogleTags, { pathname: "/", execInit: true });
    const init = m.strategies().find((s) => s.id === "google-gtag-init");
    ok(!!init, "renders google-gtag-init when Ads ID is active without GA4");
    ok(!/gtag\('config',\s*'G-/.test(init.body) && !/\bG-[A-Z0-9]{6,15}\b/.test(init.body),
      "emits zero GA4 gtag('config', 'G-...') lines when NEXT_PUBLIC_GA4_MEASUREMENT_ID is absent");
    const callsBefore = dataLayerCalls(m.dom);
    ok(callsBefore.some((c) => c[0] === "config" && /^AW-/.test(c[1]) && c[2]?.send_page_view === false),
      "executes Ads config with send_page_view:false when GA4 is absent");
    ok(!callsBefore.some((c) => c[0] === "config" && /^G-/.test(String(c[1]))),
      "dataLayer contains zero G- config calls when NEXT_PUBLIC_GA4_MEASUREMENT_ID is absent");

    await m.fire("pointerdown");
    const remote = m.strategies().find((s) => s.id === "google-gtag-src");
    ok(!!remote && remote.src === `https://www.googletagmanager.com/gtag/js?id=${analytics.adsId()}`,
      "remote gtag/js uses only the Ads ID when GA4 ID is absent");

    await m.rerender("/places/ChIJ-no-ga4");
    const pvCalls = dataLayerCalls(m.dom).filter((c) => c[0] === "event" && c[1] === "page_view");
    ok(pvCalls.length === 0, "route change emits 0 GA4 page_view events when GA4 ID is absent");
    m.unmount();
  }

  // ── (b) Env-driven (two distinct IDs), malformed ID rejection, zero hardcoded G- ID ──
  const ENV_ID_1 = "G-ALPHA12345";
  const ENV_ID_2 = "G-BETA987654";

  {
    const { GoogleTags, analytics } = await loadWithEnv({ ga4: ENV_ID_1, ads: "off" });
    ok(analytics.ga4Id() === ENV_ID_1, "ga4Id() returns the exact NEXT_PUBLIC_GA4_MEASUREMENT_ID env value (#1)");

    setG("__wfTestPathname", "/");
    const ssrHtml = renderToStaticMarkup(e(GoogleTags));
    ok(ssrHtml.includes(`gtag(&#x27;config&#x27;, &#x27;${ENV_ID_1}&#x27;);`) || ssrHtml.includes(`gtag('config', '${ENV_ID_1}');`),
      "SSR output configures GA4 with exact env ID #1");
    ok(!ssrHtml.includes("google-gtag-src"),
      "SSR output does not eagerly inject remote googletagmanager.com/gtag/js");
    ok(!ssrHtml.includes('data-strategy="beforeInteractive"'),
      "SSR output never uses strategy=beforeInteractive");

    // Organic mount with readyState="loading" -> waits for window load before arming timer
    const m = await mountInDom(GoogleTags, {
      url: "https://www.gowayfind.com/",
      pathname: "/",
      readyState: "loading",
      execInit: true,
    });
    const init = m.strategies().find((s) => s.id === "google-gtag-init");
    ok(!!init && init.strategy === "afterInteractive" && init.strategy !== "beforeInteractive",
      "inline google-gtag-init uses strategy=afterInteractive (never beforeInteractive)");
    ok(init.body.includes(`gtag('config', '${ENV_ID_1}');`) && !init.body.includes("AW-"),
      "GA4-only env configures exact GA4 env ID #1 without fabricating an Ads config");
    ok(!m.strategies().some((s) => s.id === "google-gtag-src"),
      "remote gtag/js is deferred past initial organic paint");
    ok(m.timers.length === 0, "waits for window load event before arming post-load deferral timer");

    const initialCalls = dataLayerCalls(m.dom);
    ok(initialCalls.some((c) => c[0] === "config" && c[1] === ENV_ID_1),
      "executed init script queues gtag('config', ENV_ID_1) into window.dataLayer");
    ok(!initialCalls.some((c) => c[0] === "event" && c[1] === "page_view"),
      "initial mount does not fire a duplicate manual page_view (gtag config owns the first hit)");

    // Window load arms quiet fallback timer; timer fires -> lazyOnload remote script
    await m.fire("load");
    ok(m.timers.length === 1 && m.timers[0].ms >= 6500,
      `arms quiet post-load deferral timer >= 6500ms after load (got ${m.timers[0]?.ms})`);
    if (m.timers[0]) await m.runTimer(m.timers[0]);
    const remote = m.strategies().find((s) => s.id === "google-gtag-src");
    ok(!!remote && remote.strategy === "lazyOnload" && remote.strategy !== "beforeInteractive",
      "remote google-gtag-src loads with strategy=lazyOnload (never beforeInteractive)");
    ok(!!remote && remote.src === `https://www.googletagmanager.com/gtag/js?id=${ENV_ID_1}`,
      "GA4-only remote gtag/js src uses exact NEXT_PUBLIC_GA4_MEASUREMENT_ID env value");

    // Client-side navigation sends exactly 1 GA4 page_view to ENV_ID_1
    analytics._resetDedupe();
    await m.rerender("/places/ChIJ-env-one");
    const navPv = dataLayerCalls(m.dom).filter((c) => c[0] === "event" && c[1] === "page_view");
    ok(navPv.length === 1 && navPv[0][2]?.page_path === "/places/ChIJ-env-one" && navPv[0][2]?.send_to === ENV_ID_1,
      "App Router client navigation emits exactly 1 GA4 page_view targeting env ID #1");
    m.unmount();

    // Paid-click fast path still loads after interactive (lazyOnload, never beforeInteractive)
    const mp = await mountInDom(GoogleTags, { url: "https://www.gowayfind.com/?gclid=GA4_PAID_1", pathname: "/" });
    const paidScripts = mp.strategies();
    ok(paidScripts.some((s) => s.id === "google-gtag-src" && s.strategy === "lazyOnload"),
      "paid-click fast path injects remote gtag/js with strategy=lazyOnload");
    ok(paidScripts.every((s) => s.strategy !== "beforeInteractive"),
      "no rendered Script on paid-click landing uses strategy=beforeInteractive");
    mp.unmount();

    // Privacy & native boundaries hold even when GA4 env is active
    const mn = await mountInDom(GoogleTags, { pathname: "/", ua: "Mozilla/5.0 WayfindNative/1.0" });
    ok(mn.rootEl.querySelectorAll("script").length === 0,
      "native iOS shell renders 0 scripts even when NEXT_PUBLIC_GA4_MEASUREMENT_ID is set");
    mn.unmount();

    const mg = await mountInDom(GoogleTags, {
      url: "https://www.gowayfind.com/group-plans/private-token",
      pathname: "/group-plans/private-token",
    });
    ok(mg.rootEl.querySelectorAll("script").length === 0,
      "/group-plans/* renders 0 scripts even when NEXT_PUBLIC_GA4_MEASUREMENT_ID is set");
    mg.unmount();
  }

  // Second distinct env ID proves config is env-driven, never hardcoded
  {
    const { GoogleTags, analytics } = await loadWithEnv({ ga4: ENV_ID_2, ads: undefined });
    ok(analytics.ga4Id() === ENV_ID_2, "ga4Id() reflects a second distinct NEXT_PUBLIC_GA4_MEASUREMENT_ID env value (#2)");

    const m = await mountInDom(GoogleTags, { pathname: "/", execInit: true });
    const init = m.strategies().find((s) => s.id === "google-gtag-init");
    ok(!!init && init.body.includes(`gtag('config', '${ENV_ID_2}');`) && !init.body.includes(ENV_ID_1),
      "loader emits env ID #2 verbatim and does not retain or hardcode env ID #1");
    ok(init.body.includes(`gtag('config', '${analytics.adsId()}', { send_page_view: false });`),
      "when both Ads and GA4 env are present, both configs render with send_page_view:false on Ads only");

    // First user interaction unlocks remote gtag/js with lazyOnload
    ok(!m.strategies().some((s) => s.id === "google-gtag-src"),
      "remote gtag/js stays deferred before user interaction when both Ads + GA4 are active");
    await m.fire("pointerdown");
    const remote = m.strategies().find((s) => s.id === "google-gtag-src");
    ok(!!remote && remote.strategy === "lazyOnload" && remote.strategy !== "beforeInteractive",
      "pointerdown triggers remote gtag/js with strategy=lazyOnload");

    analytics._resetDedupe();
    await m.rerender("/guides/siesta-key-guide");
    const navPv = dataLayerCalls(m.dom).filter((c) => c[0] === "event" && c[1] === "page_view");
    ok(navPv.length === 1 && navPv[0][2]?.send_to === ENV_ID_2 && navPv[0][2]?.page_path === "/guides/siesta-key-guide",
      "client navigation forwards page_view to env ID #2");
    m.unmount();

    // ── (d) analyticsSuppressionReason suppression: internal browser mark, webdriver, and bot UA ──
    const MOBILE_CHROME_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";

    // (d1) Internal browser mark (wf_internal_browser_v1 = "1") with non-bot Chrome UA & webdriver=false
    analytics._resetDedupe();
    const mi = await mountInDom(GoogleTags, {
      url: "https://www.gowayfind.com/",
      pathname: "/",
      ua: MOBILE_CHROME_UA,
      webdriver: false,
      internalMark: true,
      readyState: "loading",
      installSpyGtag: true,
    });
    ok(mi.rootEl.querySelectorAll("script").length === 0,
      "internal browser mark suppresses all <Script> tags on organic load");
    ok(mi.timers.length === 0,
      "internal browser mark arms 0 deferral timers");
    await mi.fire("load");
    await mi.fire("pointerdown");
    await mi.rerender("/places/ChIJ-internal-browser-nav");
    ok(mi.rootEl.querySelectorAll("script").length === 0,
      "internal browser mark keeps 0 <Script> tags after load, pointerdown, and route change");
    ok(mi.timers.length === 0,
      "internal browser mark still has 0 timers after load event");
    ok(mi.gtagSpy.length === 0,
      "internal browser mark emits 0 window.gtag calls (including trackPageView on route change)");
    mi.unmount();

    // (d2) Internal browser mark on paid-click landing (?gclid=) still emits 0 scripts & 0 gtag calls
    analytics._resetDedupe();
    const mip = await mountInDom(GoogleTags, {
      url: "https://www.gowayfind.com/?gclid=INTERNAL_PAID_BLOCK",
      pathname: "/",
      ua: MOBILE_CHROME_UA,
      webdriver: false,
      internalMark: true,
      installSpyGtag: true,
    });
    await mip.fire("pointerdown");
    await mip.rerender("/places/ChIJ-internal-paid-nav");
    ok(mip.rootEl.querySelectorAll("script").length === 0 && mip.timers.length === 0 && mip.gtagSpy.length === 0,
      "internal browser mark suppresses <Script> tags, timers, and gtag calls even on paid ?gclid= landing");
    mip.unmount();

    // (d3) Automated browser (navigator.webdriver=true) and synthetic monitor UA suppressed even without internal mark
    for (const [label, opts] of [
      ["webdriver=true", { ua: MOBILE_CHROME_UA, webdriver: true }],
      ["synthetic monitor UA", { ua: "Mozilla/5.0 WayfindSyntheticMonitor/1.0", webdriver: false }],
    ]) {
      analytics._resetDedupe();
      const mb = await mountInDom(GoogleTags, {
        url: "https://www.gowayfind.com/?gclid=SUPPRESS_TEST",
        pathname: "/",
        internalMark: false,
        installSpyGtag: true,
        ...opts,
      });
      await mb.fire("pointerdown");
      await mb.rerender("/places/ChIJ-bot-nav");
      ok(mb.rootEl.querySelectorAll("script").length === 0 && mb.timers.length === 0 && mb.gtagSpy.length === 0,
        `${label} renders 0 <Script> tags, 0 timers, and 0 gtag calls`);
      mb.unmount();
    }

    // (d4) Positive control: same realistic mobile Chrome UA with webdriver=false and NO internal mark fires normally
    analytics._resetDedupe();
    const mc = await mountInDom(GoogleTags, {
      url: "https://www.gowayfind.com/",
      pathname: "/",
      ua: MOBILE_CHROME_UA,
      webdriver: false,
      internalMark: false,
      execInit: true,
    });
    const ctrlInit = mc.strategies().find((s) => s.id === "google-gtag-init");
    ok(!!ctrlInit && ctrlInit.strategy === "afterInteractive" && ctrlInit.body.includes(`gtag('config', '${ENV_ID_2}');`),
      "control without internal mark mounts afterInteractive init configuring GA4 normally");
    ok(!mc.strategies().some((s) => s.id === "google-gtag-src") && mc.timers.length === 1 && mc.timers[0].ms >= 6500,
      "control without internal mark defers remote gtag/js and arms fallback timer");
    await mc.fire("pointerdown");
    ok(mc.strategies().some((s) => s.id === "google-gtag-src" && s.strategy === "lazyOnload"),
      "control without internal mark unlocks lazyOnload remote gtag/js on pointerdown");
    await mc.rerender("/places/ChIJ-normal-visitor");
    const ctrlPv = dataLayerCalls(mc.dom).filter((c) => c[0] === "event" && c[1] === "page_view");
    ok(ctrlPv.length === 1 && ctrlPv[0][2]?.send_to === ENV_ID_2 && ctrlPv[0][2]?.page_path === "/places/ChIJ-normal-visitor",
      "control without internal mark sends 1 GA4 page_view on client navigation");
    mc.unmount();
  }

  // ── (e) CSP headers() CALL-based check for GA4 apex + stats.g.doubleclick.net hosts ──
  {
    const req = createRequire(import.meta.url);
    const rawCfg = req(path.join(ROOT, "next.config.js"));
    const cfg = typeof rawCfg === "function" ? rawCfg("phase-production-build", { defaultConfig: {} }) : rawCfg;
    const headerRules = await cfg.headers();
    const cspHeader = (headerRules || [])
      .flatMap((r) => (Array.isArray(r.headers) ? r.headers : []))
      .find((h) => h && h.key === "Content-Security-Policy-Report-Only");
    ok(!!cspHeader && typeof cspHeader.value === "string" && cspHeader.value.length > 0,
      "next.config.js headers() returns Content-Security-Policy-Report-Only");
    const directiveTokens = (name) => {
      const part = String(cspHeader?.value || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith(name + " "));
      return new Set(part ? part.slice(name.length + 1).trim().split(/\s+/) : []);
    };
    const connectSrc = directiveTokens("connect-src");
    const imgSrc = directiveTokens("img-src");
    ok(!new Set(["https://*.analytics.google.com"]).has("https://analytics.google.com"),
      "positive control: wildcard *.analytics.google.com does not satisfy exact apex analytics.google.com check");
    for (const host of [
      "https://www.googletagmanager.com",
      "https://www.google-analytics.com",
      "https://*.google-analytics.com",
      "https://analytics.google.com",
      "https://*.analytics.google.com",
      "https://stats.g.doubleclick.net",
    ]) {
      ok(connectSrc.has(host), `CSP connect-src from nextConfig.headers() includes ${host}`);
    }
    for (const host of [
      "https://www.googletagmanager.com",
      "https://www.google-analytics.com",
      "https://*.google-analytics.com",
      "https://analytics.google.com",
      "https://stats.g.doubleclick.net",
    ]) {
      ok(imgSrc.has(host), `CSP img-src from nextConfig.headers() includes ${host}`);
    }
  }

  // Malformed NEXT_PUBLIC_GA4_MEASUREMENT_ID values are rejected (loader renders nothing when Ads disabled)
  const RENDER_MALFORMED_IDS = ["", "G-bad!", "UA-123456-1"];
  for (const bad of RENDER_MALFORMED_IDS) {
    const { GoogleTags, analytics } = await loadWithEnv({ ga4: bad, ads: "off" });
    ok(analytics.isValidGa4Id(bad) === false && analytics.ga4Id() === null,
      `rejects malformed GA4 ID ${JSON.stringify(bad)} via env`);
    setG("__wfTestPathname", "/");
    const html = renderToStaticMarkup(e(GoogleTags));
    ok(html === "", `renders nothing for malformed GA4 ID ${JSON.stringify(bad)} (got ${JSON.stringify(html)})`);
  }
  {
    const { analytics } = await loadWithEnv({ ga4: ENV_ID_1, ads: "off" });
    for (const bad of ["   ", "G-123", "g-lowercase12", "G-TOOLONG123456789012", "placeholder"]) {
      ok(analytics.isValidGa4Id(bad) === false, `isValidGa4Id() rejects malformed ID ${JSON.stringify(bad)}`);
    }
    ok(analytics.isValidGa4Id("G-VALID12345") === true,
      "positive control: valid 10-char GA4 measurement ID passes isValidGa4Id()");
  }

  // Zero hardcoded G- measurement IDs in source (with positive control on detector)
  const HARDCODED_GA4_RX = /\bG-[A-Z0-9]{6,15}\b/;
  ok(HARDCODED_GA4_RX.test("gtag('config', 'G-EXAMPLE123')"),
    "positive control: hardcoded GA4 ID detector catches a literal G- measurement ID");
  for (const rel of ["app/components/GoogleTags.js", "lib/analytics.js", "app/layout.js"]) {
    const code = stripComments(read(rel));
    ok(!HARDCODED_GA4_RX.test(code), `${rel} contains no hardcoded G- measurement ID literal`);
  }
  ok(/<GoogleTags\s*\/>/.test(stripComments(read("app/layout.js"))),
    "app/layout.js mounts <GoogleTags /> site-wide");
} finally {
  delete process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
  delete process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
  for (const [k, v] of Object.entries(savedGlobals)) setG(k, v);
}

if (fails.length) {
  console.error(`test-ga4-loader: FAIL (${fails.length} failed, ${pass} passed):`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-ga4-loader: OK — ${pass} assertions passed`);
