#!/usr/bin/env node
// scripts/test-perf-sdk-defer.mjs — locks site-wide JS/TBT/TTI & Best Practices
// SDK deferral across SentryClient, GoogleTags, MetaPixel, and next.config.js:
//   1. SentryClient never imports @sentry/nextjs during initial paint/idle when
//      no error has occurred; boots immediately on pre-hydration buffered errors
//      or live error/unhandledrejection; yields into requestIdleCallback on first
//      interaction or a >=12s post-TTI fallback; narrows dynamic import to
//      { init, captureException } and next.config.js strips Replay/Feedback/Tracing.
//   2. GoogleTags keeps the inline dataLayer/gtag queue stub & attribution capture
//      immediate while deferring remote googletagmanager.com/gtag/js until paid-ad
//      click params, first user interaction, navigation, or >=6.5s post-load timer.
//   3. MetaPixel keeps the window.fbq queue stub immediate and lossless on
//      gowayfind.com while deferring remote fbevents.js until paid-ad click params,
//      first interaction, navigation, or >=6.5s post-load timer, handing off cleanly
//      without double-init or re-injection.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
import React, { createElement as e } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import * as sentryShared from "../lib/sentryShared.js";
import * as metaPixel from "../lib/metaPixel.js";
import * as analytics from "../lib/analytics.js";
import { STORAGE_KEY } from "../lib/attribution.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const req = createRequire(import.meta.url);

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-perf-sdk-defer: FAIL — " + msg);
};

// ── 1. SentryClient runtime deferral & lossless error capture (EXECUTED) ────
{
  const rawSource = read("app/components/SentryClient.js");
  const prepareSentrySource = () => {
    let src = rawSource;
    for (const [needle, replacement] of [
      ['import { useEffect } from "react";', ""],
      ['import("@sentry/nextjs")', "loadSdk()"],
      ['import("../../lib/sentryShared.js")', "loadShared()"],
      ["export default function SentryClient()", "function SentryClient()"],
    ]) {
      ok(src.split(needle).length === 2, `SentryClient substitution anchor unique: ${needle}`);
      src = src.replace(needle, replacement);
    }
    return src;
  };
  const compiledSentry = prepareSentrySource();

  async function runSentryHarness({ initialQueue = [] } = {}) {
    const listeners = new Map();
    const timers = [];
    const idleCallbacks = [];
    const captures = [];
    let loadSdkCalls = 0;
    let initCalls = 0;
    let nextTimerId = 1;
    let nextIdleId = 1;
    let cleanup = null;

    const add = (ev, fn, opts) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push({ fn, opts });
    };
    const remove = (ev, fn) => {
      const list = listeners.get(ev);
      if (!list) return;
      listeners.set(ev, list.filter((x) => x.fn !== fn));
    };
    const dispatch = (ev, payload) => {
      for (const entry of [...(listeners.get(ev) || [])]) {
        if (entry.opts && entry.opts.once) remove(ev, entry.fn);
        entry.fn(payload);
      }
    };

    const win = {
      __wfSentryQueue: initialQueue.slice(),
      __wfSentryReady: 0,
      addEventListener: add,
      removeEventListener: remove,
      requestIdleCallback: (cb, opts) => {
        const id = nextIdleId++;
        idleCallbacks.push({ id, cb, opts, cancelled: false });
        return id;
      },
      cancelIdleCallback: (id) => {
        const item = idleCallbacks.find((x) => x.id === id);
        if (item) item.cancelled = true;
      },
    };

    const sandbox = {
      window: win,
      Error,
      Date,
      Array,
      Promise,
      process: { env: { NEXT_PUBLIC_SENTRY_DSN: "https://example@o1.ingest.us.sentry.io/1", NEXT_PUBLIC_VERCEL_ENV: "production" } },
      useEffect: (fn) => { cleanup = fn(); },
      setTimeout: (fn, ms) => {
        const id = nextTimerId++;
        timers.push({ id, fn, ms, cleared: false });
        return id;
      },
      clearTimeout: (id) => {
        const t = timers.find((x) => x.id === id);
        if (t) t.cleared = true;
      },
      loadShared: async () => sentryShared,
      loadSdk: async () => {
        loadSdkCalls++;
        return {
          init: () => { initCalls++; },
          captureException: (err, ctx) => { captures.push({ err, ctx }); },
        };
      },
    };

    vm.runInNewContext(compiledSentry + "\nSentryClient();", sandbox);
    const flush = async () => { for (let i = 0; i < 6; i++) await new Promise(setImmediate); };
    await flush();
    return {
      win, listeners, timers, idleCallbacks, captures, dispatch, flush,
      cleanup: () => { if (typeof cleanup === "function") cleanup(); },
      get loadSdkCalls() { return loadSdkCalls; },
      get initCalls() { return initCalls; },
    };
  }

  // (a) Healthy initial load: zero early SDK import, zero mount requestIdleCallback
  const healthy = await runSentryHarness({ initialQueue: [] });
  ok(healthy.loadSdkCalls === 0 && healthy.initCalls === 0, "SentryClient does NOT load @sentry/nextjs on a healthy initial mount");
  ok(healthy.idleCallbacks.length === 0, "SentryClient does NOT schedule an eager initial requestIdleCallback during paint/TTI");
  for (const ev of ["error", "unhandledrejection", "pointerdown", "keydown", "scroll", "touchstart"]) {
    ok((healthy.listeners.get(ev) || []).length === 1, `SentryClient registers ${ev} listener on healthy mount`);
  }
  for (const ev of ["pointerdown", "keydown", "scroll", "touchstart"]) {
    const opts = healthy.listeners.get(ev)[0].opts || {};
    ok(opts.once === true && opts.passive === true, `SentryClient ${ev} listener is once + passive`);
  }
  ok(healthy.timers.length === 1 && healthy.timers[0].ms >= 12000, `SentryClient quiet fallback timer is >= 12000ms (got ${healthy.timers[0]?.ms})`);

  // (b) First interaction yields into requestIdleCallback (INP-clean) and boots once
  healthy.dispatch("pointerdown", {});
  ok(healthy.loadSdkCalls === 0, "first interaction yields Sentry boot into requestIdleCallback instead of blocking the tap frame");
  ok(healthy.idleCallbacks.length === 1 && !healthy.idleCallbacks[0].cancelled, "first interaction schedules idle boot");
  ok(healthy.timers[0].cleared === true, "first interaction cancels the quiet fallback timer");
  healthy.idleCallbacks[0].cb();
  await healthy.flush();
  ok(healthy.loadSdkCalls === 1 && healthy.initCalls === 1 && healthy.win.__wfSentryReady === 1, "idle callback boots Sentry once and marks __wfSentryReady");

  // (c) Pre-hydration buffered error -> immediate boot + replay
  const earlyErr = new Error("pre-hydration crash");
  const preBuffered = await runSentryHarness({ initialQueue: [{ error: earlyErr, message: earlyErr.message, filename: "https://www.gowayfind.com/_next/static/chunks/app.js", lineno: 7 }] });
  ok(preBuffered.loadSdkCalls === 1 && preBuffered.initCalls === 1, "non-empty __wfSentryQueue boots Sentry immediately on mount");
  ok(preBuffered.captures.length === 1 && preBuffered.captures[0].err === earlyErr, "pre-hydration error is replayed losslessly");
  ok(preBuffered.win.__wfSentryQueue.length === 0 && preBuffered.win.__wfSentryReady === 1, "queue drained and shim stood down");

  // (d) Live error on healthy page -> immediate boot (0ms delay, no idle wait)
  const liveErr = await runSentryHarness({ initialQueue: [] });
  liveErr.win.__wfSentryQueue.push({ error: new Error("live boom"), message: "live boom" });
  liveErr.dispatch("error", {});
  await liveErr.flush();
  ok(liveErr.loadSdkCalls === 1 && liveErr.initCalls === 1 && liveErr.captures.length === 1, "live window error triggers immediate Sentry boot and captures the error");
  liveErr.dispatch("unhandledrejection", {});
  liveErr.dispatch("scroll", {});
  await liveErr.flush();
  ok(liveErr.initCalls === 1, "subsequent triggers never initialize Sentry twice (single-flight)");

  // (e) Live unhandledrejection on healthy page -> immediate boot
  const liveRej = await runSentryHarness({ initialQueue: [] });
  liveRej.win.__wfSentryQueue.push({ reason: new Error("async rejection"), unhandledrejection: 1 });
  liveRej.dispatch("unhandledrejection", {});
  await liveRej.flush();
  ok(liveRej.loadSdkCalls === 1 && liveRej.initCalls === 1 && liveRej.captures.length === 1, "live unhandledrejection triggers immediate Sentry boot");

  // (f) Quiet fallback timer -> boots Sentry gently via idle callback
  const fallback = await runSentryHarness({ initialQueue: [] });
  fallback.timers[0].fn();
  ok(fallback.idleCallbacks.length === 1, "quiet fallback timer hands off to requestIdleCallback");
  fallback.idleCallbacks[0].cb();
  await fallback.flush();
  ok(fallback.loadSdkCalls === 1 && fallback.initCalls === 1, "quiet fallback timer completes Sentry init");
}

// ── 2. next.config.js Sentry treeshake & browser Replay/Feedback strip ──────
{
  const nc = read("next.config.js");
  for (const flag of [
    "removeDebugLogging: true",
    "removeTracing: true",
    "excludeReplayIframe: true",
    "excludeReplayShadowDOM: true",
    "excludeReplayCompressionWorker: true",
  ]) {
    ok(nc.includes(flag), `next.config.js enables Sentry webpack treeshake flag: ${flag}`);
  }
  const nextCfg = req(path.join(ROOT, "next.config.js"));
  ok(typeof nextCfg.webpack === "function", "next.config.js exposes webpack hook");

  class FakeDefinePlugin {
    constructor(defs) { this.definitions = defs; }
  }
  const baseBuildCtx = {
    dir: ROOT,
    dev: false,
    buildId: "test-build",
    config: { pageExtensions: ["js", "jsx", "ts", "tsx"] },
    webpack: { DefinePlugin: FakeDefinePlugin },
  };
  const browserCfg = nextCfg.webpack(
    { plugins: [], module: { rules: [] }, resolve: { alias: {} }, entry: async () => ({}) },
    { ...baseBuildCtx, isServer: false, nextRuntime: undefined },
  );
  ok(browserCfg.resolve.alias["@sentry/replay"] === false, "browser webpack config stubs @sentry/replay to false");
  ok(browserCfg.resolve.alias["@sentry/replay-canvas"] === false, "browser webpack config stubs @sentry/replay-canvas to false");
  ok(browserCfg.resolve.alias["@sentry/feedback"] === false, "browser webpack config stubs @sentry/feedback to false");

  const mergedDefs = Object.assign(
    {},
    ...(browserCfg.plugins || []).filter((p) => p instanceof FakeDefinePlugin).map((p) => p.definitions || {}),
  );
  ok(mergedDefs.__SENTRY_DEBUG__ === false, "withSentryConfig emits __SENTRY_DEBUG__=false");
  ok(mergedDefs.__SENTRY_TRACING__ === false, "withSentryConfig emits __SENTRY_TRACING__=false");
  ok(mergedDefs.__RRWEB_EXCLUDE_IFRAME__ === true, "withSentryConfig emits __RRWEB_EXCLUDE_IFRAME__=true");
  ok(mergedDefs.__RRWEB_EXCLUDE_SHADOW_DOM__ === true, "withSentryConfig emits __RRWEB_EXCLUDE_SHADOW_DOM__=true");
  ok(mergedDefs.__SENTRY_EXCLUDE_REPLAY_WORKER__ === true, "withSentryConfig emits __SENTRY_EXCLUDE_REPLAY_WORKER__=true");

  const serverCfg = nextCfg.webpack(
    { plugins: [], module: { rules: [] }, resolve: { alias: {} }, entry: async () => ({}) },
    { ...baseBuildCtx, isServer: true, nextRuntime: "nodejs" },
  );
  ok(!("@sentry/replay" in (serverCfg.resolve?.alias || {})), "server webpack config does NOT stub @sentry/replay");
}

// ── 3 & 4. GoogleTags & MetaPixel real JSDOM mount tests (EXECUTED) ─────────
// Load the real components with observable next/script and next/navigation shims
// via loadComponent's sourceOverrides (never writes to repo files).
function patchNextImports(relPath) {
  const src = read(relPath);
  return src
    .replace(
      'import Script from "next/script";',
      'const Script = ({ id, strategy, src, children }) => React.createElement("script", { "data-next-script": id || "", "data-strategy": strategy || "", "data-src": src || "" }, typeof children === "string" ? children : null);',
    )
    .replace(
      'import { usePathname } from "next/navigation";',
      'const usePathname = () => globalThis.__wfTestPathname || "/";',
    );
}

const gtagsAbs = path.join(ROOT, "app/components/GoogleTags.js");
const metaAbs = path.join(ROOT, "app/components/MetaPixel.js");
const overrides = new Map([
  [gtagsAbs, patchNextImports("app/components/GoogleTags.js")],
  [metaAbs, patchNextImports("app/components/MetaPixel.js")],
]);

const { default: GoogleTags } = await loadComponent(gtagsAbs, ROOT, { sourceOverrides: overrides });
const { default: MetaPixel } = await loadComponent(metaAbs, ROOT, { sourceOverrides: overrides });

const savedGlobals = Object.fromEntries(
  ["window", "document", "navigator", "localStorage", "location", "setTimeout", "clearTimeout", "__wfTestPathname"].map((k) => [k, globalThis[k]]),
);
const setG = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });

const origSetTimeout = globalThis.setTimeout;
const origClearTimeout = globalThis.clearTimeout;
const tick = () => new Promise((r) => origSetTimeout(r, 10));

async function mountInDom(Component, { url = "https://www.gowayfind.com/", pathname = "/", ua = "Mozilla/5.0 (iPhone) Safari/605", readyState = "complete" } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url });
  const timers = [];
  let nextTid = 10000;
  const mem = new Map();
  const ls = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  Object.defineProperty(dom.window, "localStorage", { value: ls, configurable: true });
  Object.defineProperty(dom.window.document, "readyState", { value: readyState, configurable: true });

  setG("window", dom.window);
  setG("document", dom.window.document);
  setG("location", dom.window.location);
  setG("localStorage", ls);
  setG("navigator", { userAgent: ua });
  setG("__wfTestPathname", pathname);
  setG("setTimeout", (fn, ms = 0, ...args) => {
    // Let React's internal 0ms scheduler ticks run normally; intercept deferral timers (>= 1000ms).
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
  return {
    dom, rootEl, timers, mem,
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

try {
  // ── 3. GoogleTags executed tests ──────────────────────────────────────────
  // (a) Organic landing: inline dataLayer queue stub immediate, remote gtag/js deferred
  {
    const m = await mountInDom(GoogleTags, { url: "https://www.gowayfind.com/guides/anna-maria-island-day-trip", pathname: "/guides/anna-maria-island-day-trip" });
    ok(!!m.rootEl.querySelector('script[data-next-script="google-gtag-init"]'), "GoogleTags mounts inline dataLayer/gtag queue stub immediately on organic load");
    ok(!m.rootEl.querySelector('script[data-next-script="google-gtag-src"]'), "GoogleTags defers remote googletagmanager.com/gtag/js during initial organic load");
    ok(m.timers.length === 1 && m.timers[0].ms >= 6500, `GoogleTags arms post-load quiet fallback timer >= 6500ms (got ${m.timers[0]?.ms})`);

    // Interaction triggers remote gtag/js immediately
    await m.fire("pointerdown");
    const srcEl = m.rootEl.querySelector('script[data-next-script="google-gtag-src"]');
    ok(!!srcEl && srcEl.getAttribute("data-strategy") === "lazyOnload" && srcEl.getAttribute("data-src").includes("https://www.googletagmanager.com/gtag/js?id="),
      "first pointerdown immediately mounts remote google-gtag-src with strategy=lazyOnload");
    ok(m.timers[0].cleared === true, "interaction clears the pending fallback timer");
    m.unmount();
  }

  // (b) Organic landing + quiet post-load fallback timer (no interaction)
  {
    const m = await mountInDom(GoogleTags, { url: "https://www.gowayfind.com/", pathname: "/", readyState: "loading" });
    ok(m.timers.length === 0, "GoogleTags waits for window load before starting the post-load fallback timer");
    await m.fire("load");
    ok(m.timers.length === 1 && m.timers[0].ms >= 6500, "window load starts the >=6500ms fallback timer");
    ok(!m.rootEl.querySelector('script[data-next-script="google-gtag-src"]'), "remote gtag/js stays deferred right after window load");
    await m.runTimer(m.timers[0]);
    ok(!!m.rootEl.querySelector('script[data-next-script="google-gtag-src"]'), "post-load fallback timer mounts remote gtag/js");
    m.unmount();
  }

  // (c) Paid ad click landings (?gclid=, ?fbclid=, ?utm_medium=cpc) load immediately
  for (const [label, qs] of [
    ["gclid", "?gclid=TEST_CLICK_123"],
    ["gbraid", "?gbraid=GB_123"],
    ["wbraid", "?wbraid=WB_123"],
    ["fbclid", "?fbclid=FB_123"],
    ["utm_medium=cpc", "?utm_source=google&utm_medium=cpc"],
  ]) {
    const m = await mountInDom(GoogleTags, { url: "https://www.gowayfind.com/" + qs, pathname: "/" });
    ok(!!m.rootEl.querySelector('script[data-next-script="google-gtag-src"]'), `GoogleTags loads remote gtag/js immediately on paid ${label} landing`);
    if (label === "gclid") {
      ok((m.mem.get(STORAGE_KEY) || "").includes("TEST_CLICK_123"), "GoogleTags still captures gclid attribution immediately");
    }
    m.unmount();
  }

  // (d) Native shell and group-plan privacy gates stay sealed
  for (const [label, opts] of [
    ["native shell", { url: "https://www.gowayfind.com/?gclid=NATIVE_BLOCK", pathname: "/", ua: "Mozilla/5.0 (iPhone) WayfindNative/1.0" }],
    ["group plan", { url: "https://www.gowayfind.com/group-plans/abc?gclid=GP_BLOCK", pathname: "/group-plans/abc" }],
  ]) {
    const m = await mountInDom(GoogleTags, opts);
    await m.fire("pointerdown");
    ok(m.rootEl.querySelectorAll("script").length === 0, `GoogleTags renders zero scripts in ${label}`);
    m.unmount();
  }

  // ── 4. MetaPixel executed tests ───────────────────────────────────────────
  // (a) Organic gowayfind.com landing: stub immediate & lossless, fbevents.js deferred
  {
    const m = await mountInDom(MetaPixel, { url: "https://www.gowayfind.com/", pathname: "/" });
    ok(!m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]'), "MetaPixel defers remote fbevents.js script during initial organic load");
    ok(typeof m.dom.window.fbq === "function" && m.dom.window.fbq._wfStub === 1, "MetaPixel installs lossless window.fbq queue stub immediately on gowayfind.com");
    ok(m.timers.length === 1 && m.timers[0].ms >= 6500, `MetaPixel arms post-load quiet fallback timer >= 6500ms (got ${m.timers[0]?.ms})`);

    // Forward an event BEFORE fbevents.js loads — must queue losslessly behind init + PageView
    analytics._resetDedupe();
    const fwd = metaPixel.forwardToMeta("detail_open", { place_id: "place-42" }, { fbq: m.dom.window.fbq, now: 5_000_000 });
    ok(fwd.meta === true && fwd.name === "ViewContent", "forwardToMeta queues ViewContent into early fbq stub before fbevents.js loads");
    const queuedBefore = Array.from(m.dom.window.fbq.queue, (a) => Array.from(a));
    ok(queuedBefore.length === 3 && queuedBefore[0][0] === "init" && queuedBefore[1][0] === "track" && queuedBefore[1][1] === "PageView" && queuedBefore[2][1] === "ViewContent",
      `early fbq queue preserves exact order [init, PageView, ViewContent] (got ${JSON.stringify(queuedBefore)})`);

    // First interaction mounts <Script id="meta-pixel-init"> -> execute snippet against SAME window!
    await m.fire("pointerdown");
    const scriptEl = m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]');
    ok(!!scriptEl && scriptEl.getAttribute("data-strategy") === "lazyOnload", "first pointerdown mounts meta-pixel-init with strategy=lazyOnload");

    const appended = [];
    const docProxy = {
      createElement: () => ({}),
      head: { appendChild: (node) => { appended.push(node); return node; } },
      documentElement: { appendChild: (node) => { appended.push(node); return node; } },
    };
    const globals = { window: m.dom.window, document: docProxy, location: { hostname: "www.gowayfind.com" } };
    Object.defineProperty(globals, "fbq", { get: () => m.dom.window.fbq });
    const ctx = vm.createContext(globals);
    vm.runInContext(scriptEl.textContent, ctx, { timeout: 2000 });
    // Run a second time to verify idempotence after _wfStub clears
    vm.runInContext(scriptEl.textContent, ctx, { timeout: 2000 });
    ok(appended.length === 1 && appended[0].src === "https://connect.facebook.net/en_US/fbevents.js" && appended[0].async === true,
      "handoff snippet injects fbevents.js exactly once even when early stub was already present");
    const queuedAfter = Array.from(m.dom.window.fbq.queue, (a) => Array.from(a));
    ok(queuedAfter.length === 3, `handoff preserves all 3 queued calls without duplicating init or PageView (got ${queuedAfter.length})`);
    m.unmount();
  }

  // (b) Paid click landing (?fbclid=) loads remote meta-pixel-init immediately
  {
    const m = await mountInDom(MetaPixel, { url: "https://www.gowayfind.com/?fbclid=IwAR_TEST_99", pathname: "/" });
    ok(!!m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]'), "MetaPixel mounts meta-pixel-init immediately on paid fbclid landing");
    m.unmount();
  }

  // (c) Organic landing + post-load quiet fallback timer (no interaction)
  {
    const m = await mountInDom(MetaPixel, { url: "https://www.gowayfind.com/guides/florida-christmas-boat-parades-2026", pathname: "/guides/florida-christmas-boat-parades-2026", readyState: "loading" });
    ok(m.timers.length === 0, "MetaPixel waits for window load before starting post-load fallback timer");
    await m.fire("load");
    ok(m.timers.length === 1 && m.timers[0].ms >= 6500, "window load arms MetaPixel >=6500ms fallback timer");
    ok(!m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]'), "meta-pixel-init remains deferred right after window load");
    await m.runTimer(m.timers[0]);
    ok(!!m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]'), "post-load fallback timer mounts meta-pixel-init");
    m.unmount();
  }

  // (d) Non-production host, native shell, and group-plan stay completely dark
  for (const [label, opts] of [
    ["preview host", { url: "https://wayfind-preview.vercel.app/?fbclid=PREVIEW", pathname: "/" }],
    ["native shell", { url: "https://www.gowayfind.com/?fbclid=NATIVE", pathname: "/", ua: "Mozilla/5.0 (iPhone) WayfindNative/1.0" }],
    ["group plan", { url: "https://www.gowayfind.com/group-plans/xyz?fbclid=GP", pathname: "/group-plans/xyz" }],
  ]) {
    const m = await mountInDom(MetaPixel, opts);
    await m.fire("pointerdown");
    ok(!m.dom.window.fbq, `MetaPixel never creates window.fbq stub on ${label}`);
    ok(!m.rootEl.querySelector('script[data-next-script="meta-pixel-init"]'), `MetaPixel never mounts meta-pixel-init on ${label}`);
    m.unmount();
  }
} finally {
  for (const [k, v] of Object.entries(savedGlobals)) {
    if (v === undefined) delete globalThis[k];
    else setG(k, v);
  }
}

console.log(`test-perf-sdk-defer: ${fail ? "FAIL" : "OK"} — ${pass} assertions passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
