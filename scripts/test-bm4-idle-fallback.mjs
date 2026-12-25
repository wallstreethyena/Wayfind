#!/usr/bin/env node
// scripts/test-bm4-idle-fallback.mjs — verifies why OFFSCREEN_IDLE_FALLBACK_MS=25000
// fired when IntersectionObserver already worked on /?app=1 and locks the real fix:
//   1. innerScrollportOf(el) resolves the nearest inner overflow scrollport (.wf-scrollarea)
//      so IntersectionObserver passes { root: scrollport, rootMargin: "450px 0px" } (making
//      450px pre-mounting actually work inside .wf-scrollarea instead of clipping to 0 margin),
//      while falling back to root=null on document-scrolled pages.
//   2. Once IntersectionObserver delivers entries (proving IO is alive in a real layout engine),
//      neither ChristmasIntentRails (including ChristmasTourRail) nor SeasonalMoviesRail arms
//      an unconditional 25s idle fallback timer that dumps ~9k DOM nodes / 12 long tasks on TTI.
//   3. Offscreen rails still mount reliably when scrolled into view (IO isIntersecting=true) OR
//      on real user input (pointerdown/keydown/wheel/touchstart), and silent no-op IO stubs still
//      fall back promptly (STAGE_MS / 60ms noopProbeTimer).
//
// Uses flushSync (NEVER React.act) and reads no ambient env so every check runs
// identically under default node and NODE_ENV=production.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as e } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { innerScrollportOf } from "../lib/stagedMount.js";
import { siteTodayStr } from "../lib/siteTime.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; return; }
  fail++;
  console.error("test-bm4-idle-fallback: FAIL — " + msg);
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

// ── 1. innerScrollportOf resolves .wf-scrollarea vs document scroll (EXECUTED) ──
await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
  const win = dom.window;
  win.getComputedStyle = (el) => ({
    overflowY: el.className === "wf-scrollarea" ? "auto" : "visible",
  });
  globalThis.getComputedStyle = win.getComputedStyle;

  const scrollarea = win.document.createElement("div");
  scrollarea.className = "wf-scrollarea";
  Object.defineProperty(scrollarea, "clientHeight", { value: 780, configurable: true });
  Object.defineProperty(scrollarea, "scrollHeight", { value: 4200, configurable: true });
  const child = win.document.createElement("section");
  scrollarea.appendChild(child);
  win.document.body.appendChild(scrollarea);

  ok(innerScrollportOf(child, win) === scrollarea,
    "innerScrollportOf resolves inner overflow-y scrollport (.wf-scrollarea)");

  const nonScrolling = win.document.createElement("div");
  Object.defineProperty(nonScrolling, "clientHeight", { value: 0, configurable: true });
  Object.defineProperty(nonScrolling, "scrollHeight", { value: 0, configurable: true });
  const docSection = win.document.createElement("section");
  nonScrolling.appendChild(docSection);
  win.document.body.appendChild(nonScrolling);

  ok(innerScrollportOf(docSection, win) === null,
    "innerScrollportOf returns null on document-scrolled pages or zero-height wrappers");
});

// ── 2. Active IO inside .wf-scrollarea: root=scrollarea, NO 25s idle timer, loads on scroll & input ──
await withDom("https://www.gowayfind.com/?app=1", async (dom) => {
  const win = dom.window;
  win.getComputedStyle = (el) => ({
    overflowY: el.className === "wf-scrollarea" ? "auto" : "visible",
  });
  globalThis.getComputedStyle = win.getComputedStyle;

  const scrollarea = win.document.createElement("div");
  scrollarea.className = "wf-scrollarea";
  Object.defineProperty(scrollarea, "clientHeight", { value: 780, configurable: true });
  Object.defineProperty(scrollarea, "scrollHeight", { value: 4200, configurable: true });
  const host = win.document.createElement("div");
  scrollarea.appendChild(host);
  win.document.body.appendChild(scrollarea);

  const observers = [];
  class MockIO {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; this.targets = []; observers.push(this); }
    observe(el) {
      this.targets.push(el);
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
  win.IntersectionObserver = MockIO;
  globalThis.IntersectionObserver = MockIO;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };

  const scheduledDelays = [];
  const origSetTimeout = globalThis.setTimeout;
  const origWinSetTimeout = win.setTimeout;
  globalThis.setTimeout = (fn, ms, ...args) => {
    scheduledDelays.push(Number(ms) || 0);
    return origSetTimeout(fn, ms, ...args);
  };
  win.setTimeout = globalThis.setTimeout;

  const prevFetch = globalThis.fetch;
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
    tours: [
      { id: "tour-1", href: "/api/commerce/go?t=1", title: "Bay Light Tour 1", image: null, city: "Tampa", distMi: 3, price: "$39", chip: "Boat", when: "Nightly", label: "See availability", code: "T1", via: "Viator" },
      { id: "tour-2", href: "/api/commerce/go?t=2", title: "Bay Light Tour 2", image: null, city: "Tampa", distMi: 4, price: "$49", chip: "Boat", when: "Nightly", label: "See availability", code: "T2", via: "Viator" },
    ],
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
    const root = createRoot(host);
    flushSync(() => root.render(e(ChristmasIntentRails, { active: true, center: { lat: 27.57, lng: -82.44 }, city: "Parrish" })));
    await sleep(450);

    const sectionObservers = observers.filter((obs) => obs.targets.some((t) => t.tagName === "SECTION"));
    ok(sectionObservers.length >= 9, `IntersectionObserver attached to offscreen rails & tours/movies (${sectionObservers.length} section observers)`);
    ok(sectionObservers.every((obs) => obs.opts?.root === scrollarea && obs.opts?.rootMargin === "450px 0px"),
      "Every offscreen section IO observes with root=.wf-scrollarea and rootMargin='450px 0px'");

    const idleFallbackTimers = scheduledDelays.filter((ms) => ms >= 15000 && ms <= 60000);
    ok(idleFallbackTimers.length === 0,
      `Active IO schedules zero 15s-60s idle fallback timers (got ${JSON.stringify(idleFallbackTimers)})`);

    ok(host.querySelectorAll('[data-rail="christmas-intent-lights"] article.wf-place-card').length > 0,
      "Above-fold Lights rail (order=0) mounts immediately");
    ok(host.querySelectorAll('[data-rail="christmas-intent-towns"] article.wf-place-card').length === 0
      && host.querySelectorAll('[data-rail="christmas-intent-tours"] article.wf-place-card').length === 0
      && movieFetches === 0,
      "Offscreen rails, offscreen tours, and SeasonalMoviesRail stay deferred while IO=false");

    // Scroll Towns + Tours into range via IO
    const townsSec = host.querySelector('section[aria-label="Rail towns"]');
    const toursSec = host.querySelector('section[aria-label="Christmas Light Tours"]');
    for (const obs of observers) {
      if (townsSec && obs.targets.includes(townsSec)) obs.trigger(townsSec, true);
      if (toursSec && obs.targets.includes(toursSec)) obs.trigger(toursSec, true);
    }
    await sleep(300);
    ok(host.querySelectorAll('[data-rail="christmas-intent-towns"] article.wf-place-card').length === 4,
      "Scrolling Towns rail into IO view mounts all 4 cards");
    ok(host.querySelectorAll('[data-rail="christmas-intent-tours"] article.wf-place-card').length === 2,
      "Scrolling Tours rail into IO view mounts both tour cards");
    ok(host.querySelectorAll('[data-rail="christmas-intent-treats"] article.wf-place-card').length === 0
      && movieFetches === 0,
      "Unscrolled rails (Treats, Movies) still wait rather than dumping all at once");

    // User interaction (wheel) warms remaining offscreen rails + SeasonalMoviesRail cleanly (past INPUT_HOLD_MS=1500 + STAGE_MS queue)
    flushSync(() => { win.dispatchEvent(new win.Event("wheel", { bubbles: true })); });
    for (let i = 0; i < 30 && host.querySelectorAll('[data-rail="christmas-intent-treats"] article.wf-place-card').length < 4; i++) {
      await sleep(100);
    }
    ok(host.querySelectorAll('[data-rail="christmas-intent-treats"] article.wf-place-card').length === 4,
      "User interaction mounts remaining offscreen rails cleanly");
    ok(movieFetches === 1, `User interaction triggers SeasonalMoviesRail fetch once (got ${movieFetches})`);

    flushSync(() => root.unmount());
  } finally {
    globalThis.setTimeout = origSetTimeout;
    win.setTimeout = origWinSetTimeout;
    globalThis.fetch = prevFetch;
  }
});

// ── 3. Silent no-op IO stub fallback still mounts promptly (EXECUTED) ──────────
await withDom("https://www.gowayfind.com/", async (dom) => {
  dom.window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.IntersectionObserver = dom.window.IntersectionObserver;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const prevFetch = globalThis.fetch;
  const today = siteTodayStr(new Date());
  const RAIL_IDS = ["lights", "towns", "theme", "boats", "parades", "movies", "shopping", "parties", "treats"];
  const xmasPayload = {
    today,
    rails: RAIL_IDS.map((id) => ({
      id, title: `Rail ${id}`, deck: `Deck ${id}`, total: 2,
      cards: [{ id: `${id}-0`, kind: "event", name: `${id} 0`, title: `${id} 0`, city: "Tampa", distMi: 2, image: null, when: "Tonight" }],
    })),
    tours: [],
  };
  let movieFetches = 0;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith("/api/movies/seasonal")) movieFetches++;
    const body = u.startsWith("/api/events/christmas") ? xmasPayload : { ctaLive: true, railTitle: "Movies", deck: "d", movies: [] };
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  try {
    const { default: ChristmasIntentRails } = await loadComponent(path.join(ROOT, "app/components/ChristmasIntentRails.js"), ROOT);
    const host = dom.window.document.getElementById("root");
    const root = createRoot(host);
    flushSync(() => root.render(e(ChristmasIntentRails, { active: true, center: { lat: 27.57, lng: -82.44 }, city: "Parrish" })));
    await sleep(1600);
    ok(host.querySelectorAll('[data-rail="christmas-intent-treats"] article.wf-place-card').length === 1 && movieFetches === 1,
      `Silent no-op IO stub still falls back promptly across rails & movies (movies=${movieFetches})`);
    flushSync(() => root.unmount());
  } finally {
    globalThis.fetch = prevFetch;
  }
});

// ── 4. Static regression check: no 25s idle fallback restored ─────────────────
{
  const railsSrc = read("app/components/ChristmasIntentRails.js");
  const moviesSrc = read("app/components/SeasonalMoviesRail.js");
  ok(!railsSrc.includes("OFFSCREEN_IDLE_FALLBACK_MS"),
    "ChristmasIntentRails removes OFFSCREEN_IDLE_FALLBACK_MS unconditional idle timer");
  ok(!/setTimeout\([^,]+,\s*25000\)/.test(moviesSrc),
    "SeasonalMoviesRail removes 25000ms unconditional idle fallback timer");
}

if (fail > 0) {
  console.error(`test-bm4-idle-fallback: FAILED (${fail} failed, ${pass} passed)`);
  process.exit(1);
}
console.log(`test-bm4-idle-fallback: OK — ${pass} assertions passed`);
