#!/usr/bin/env node
// scripts/test-location-ask-once.mjs — Wayfind asks for the phone's location
// once, then remembers the answer (owner 2026-12-07: "it keeps asking me this
// question all the time, I already answered yes... every page I was opening
// was asking me"). iPhone Safari forgets a site's Allow on every page load and
// its Permissions API keeps saying "prompt", so these tests model exactly
// that browser: permission "prompt" forever, a new page per load.
//
// Executes the real lib/locationAskOnce.js and lib/deviceLocationStore.js and
// counts the calls that would open Safari's box. No network, no paid API.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  LOCATION_DENIED_MS, LOCATION_LIVE_REUSE_MS, LOCATION_MEMORY_KEY, LOCATION_REMEMBER_MS,
  fixTakenAt, planAutoLocation, readLocationMemory, rememberLocationDenied, rememberLocationFix,
  requestLocationOnce, resetLocationPageGrantForTests,
} from "../lib/locationAskOnce.js";
import { createDeviceLocationStore } from "../lib/deviceLocationStore.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); }, map };
}
// One phone. `prompts` counts every call that would show Safari's box.
function phone({ permission = "prompt" } = {}) {
  const prompts = [];
  const browser = {
    permissions: { query: async () => ({ state: permission }) },
    geolocation: { getCurrentPosition: (success, error, options) => { prompts.push({ success, error, options }); } },
  };
  return { browser, prompts };
}
const T0 = 1_800_000_000_000;
const HOME = { latitude: 27.587, longitude: -82.425 };

// 1. The pure plan.
{
  const fix = { lat: 27.587, lng: -82.425, at: T0 };
  ok(planAutoLocation({ permission: "prompt", memory: { fix: null, deniedAt: 0 }, now: T0 }).action === "ask", "a first visit asks");
  ok(planAutoLocation({ permission: "prompt", memory: { fix, deniedAt: 0 }, now: T0 + 60_000 }).action === "reuse", "a recent Allow is reused");
  ok(planAutoLocation({ permission: "prompt", memory: { fix, deniedAt: 0 }, now: T0 + LOCATION_REMEMBER_MS }).action === "ask", "an old Allow asks once more");
  ok(planAutoLocation({ permission: "prompt", memory: { fix: null, deniedAt: T0 }, now: T0 + 60_000 }).action === "skip", "a recent Don't Allow is not asked again");
  ok(planAutoLocation({ permission: "prompt", memory: { fix: null, deniedAt: T0 }, now: T0 + LOCATION_DENIED_MS }).action === "ask", "an old Don't Allow may be asked once more");
  ok(planAutoLocation({ permission: "granted", memory: { fix, deniedAt: 0 }, now: T0 + 60_000 }).action === "ask", "a saved browser permission reads a fresh fix (no box appears)");
  ok(planAutoLocation({ permission: "denied", memory: { fix, deniedAt: 0 }, now: T0 + 60_000 }).action === "skip", "a blocked browser permission is never asked");
  ok(planAutoLocation({ permission: "prompt", memory: { fix: { ...fix, at: T0 + 3_600_000 }, deniedAt: 0 }, now: T0 }).action === "ask", "a fix stamped in the future is not trusted");
  ok(LOCATION_LIVE_REUSE_MS < LOCATION_REMEMBER_MS, "a remembered fix stops standing in for a live one before it stops answering page loads");
}

// 2. The owner's report: answer Allow once, then open page after page.
{
  resetLocationPageGrantForTests();
  const storage = memoryStorage();
  let clock = T0;
  const now = () => clock;
  const { browser, prompts } = phone();
  const got = [];
  requestLocationOnce(browser, (pos) => got.push(pos), () => got.push("error"), { timeout: 8000 }, { storage, now });
  await tick();
  ok(prompts.length === 1 && prompts[0].options.timeout === 8000, "the first page load asks the phone once, with the caller's options");
  prompts[0].success({ coords: HOME, timestamp: clock });
  ok(got.length === 1 && got[0].coords.latitude === HOME.latitude && !got[0].remembered, "the real fix is delivered");
  ok(readLocationMemory(storage).fix?.lat === HOME.latitude, "the Allow is remembered on the device");
  for (let page = 2; page <= 8; page += 1) {
    resetLocationPageGrantForTests(); // a new page load: Safari forgot the Allow
    clock += 5 * 60_000;
    requestLocationOnce(browser, (pos) => got.push(pos), () => got.push("error"), { timeout: 8000 }, { storage, now });
    await tick();
  }
  ok(prompts.length === 1, "seven more page loads open Safari's box zero more times");
  ok(got.length === 8 && got.slice(1).every((pos) => pos.remembered === true && pos.coords.latitude === HOME.latitude && pos.coords.longitude === HOME.longitude && pos.timestamp === T0),
    "each later page gets the remembered location, stamped with the time it was really taken");
  resetLocationPageGrantForTests();
  clock = T0 + LOCATION_REMEMBER_MS + 1;
  requestLocationOnce(browser, (pos) => got.push(pos), () => {}, {}, { storage, now });
  await tick();
  ok(prompts.length === 2, "once the memory is old, the next page load asks once more");
}

// 3. Don't Allow is respected too.
{
  resetLocationPageGrantForTests();
  const storage = memoryStorage();
  let clock = T0;
  const now = () => clock;
  const { browser, prompts } = phone();
  const errors = [];
  requestLocationOnce(browser, () => errors.push("fix"), (err) => errors.push(err), {}, { storage, now });
  await tick();
  prompts[0].error({ code: 1 });
  clock += 60_000;
  requestLocationOnce(browser, () => errors.push("fix"), (err) => errors.push(err), {}, { storage, now });
  await tick();
  ok(prompts.length === 1 && errors.length === 2 && errors[1].code === 1 && errors[1].remembered === true,
    "after Don't Allow the next page load does not ask, and the caller still gets its fallback");
  rememberLocationFix(storage, HOME, clock);
  ok(readLocationMemory(storage).deniedAt === 0, "a later Allow (a tapped Current location) clears the remembered no");
  rememberLocationDenied(storage, clock);
  ok(readLocationMemory(storage).fix === null, "a later Don't Allow drops the remembered location");
  // A timeout or no signal is not an answer.
  const s2 = memoryStorage();
  const p2 = phone();
  resetLocationPageGrantForTests();
  requestLocationOnce(p2.browser, () => {}, () => {}, {}, { storage: s2, now });
  await tick();
  p2.prompts[0].error({ code: 3 });
  ok(readLocationMemory(s2).deniedAt === 0, "a GPS timeout is never remembered as Don't Allow");
}

// 4. Browsers that save the permission keep reading a fresh fix; broken storage fails open.
{
  resetLocationPageGrantForTests();
  const storage = memoryStorage();
  rememberLocationFix(storage, HOME, T0);
  resetLocationPageGrantForTests();
  const granted = phone({ permission: "granted" });
  requestLocationOnce(granted.browser, () => {}, () => {}, {}, { storage, now: () => T0 + 1000 });
  await tick();
  ok(granted.prompts.length === 1, "a saved permission still reads the phone fresh");
  storage.map.set(LOCATION_MEMORY_KEY, "{not json");
  ok(readLocationMemory(storage).fix === null && readLocationMemory(null).fix === null, "corrupt or missing storage reads as no memory");
  const throwing = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  rememberLocationFix(throwing, HOME, T0);
  ok(readLocationMemory(throwing).fix === null, "storage that throws never breaks the page");
  let failed = null;
  requestLocationOnce({}, () => {}, (err) => { failed = err; }, {});
  ok(failed && failed.code === 2, "a phone without location support reports unavailable, never denied");
}

// 5. The distance store (cards' "x miles from you") follows the same memory.
{
  function storeEnv({ storage, clockStart }) {
    let clock = clockStart;
    const watches = [];
    const env = {
      now: () => clock, storage,
      setTimeout: () => 0, clearTimeout: () => {},
      navigator: {
        permissions: { query: async () => ({ state: "prompt", addEventListener() {}, removeEventListener() {} }) },
        geolocation: { watchPosition: (success, error) => { watches.push({ success, error }); return watches.length; }, clearWatch() {} },
      },
      document: { visibilityState: "visible", location: { pathname: "/" }, addEventListener() {}, removeEventListener() {} },
    };
    return { env, watches, advance: (ms) => { clock += ms; }, at: () => clock };
  }
  resetLocationPageGrantForTests();
  const storage = memoryStorage();
  const first = storeEnv({ storage, clockStart: T0 });
  const s1 = createDeviceLocationStore(first.env);
  const off1 = s1.subscribe(() => {});
  await tick();
  ok(first.watches.length === 1, "the first page with distances asks once");
  first.watches[0].success({ coords: HOME, timestamp: first.at() });
  ok(s1.getSnapshot()?.lat === HOME.latitude && readLocationMemory(storage).fix?.lat === HOME.latitude, "its fix is published and remembered");
  off1();

  resetLocationPageGrantForTests();
  const second = storeEnv({ storage, clockStart: T0 + 10 * 60_000 });
  const s2 = createDeviceLocationStore(second.env);
  const off2 = s2.subscribe(() => {});
  await tick();
  ok(second.watches.length === 0 && s2.getSnapshot()?.lat === HOME.latitude, "the next page reuses the recent fix and never opens the box");
  off2();

  resetLocationPageGrantForTests();
  const later = storeEnv({ storage, clockStart: T0 + LOCATION_LIVE_REUSE_MS + 60_000 });
  const s3 = createDeviceLocationStore(later.env);
  const off3 = s3.subscribe(() => {});
  await tick();
  ok(later.watches.length === 0 && s3.getSnapshot() === null, "an older remembered fix still keeps the box closed but is not shown as a live distance");
  off3();

  resetLocationPageGrantForTests();
  const deniedStorage = memoryStorage();
  const d1 = storeEnv({ storage: deniedStorage, clockStart: T0 });
  const sd = createDeviceLocationStore(d1.env);
  const offd = sd.subscribe(() => {});
  await tick();
  d1.watches[0].error({ code: 1 });
  offd();
  const d2 = storeEnv({ storage: deniedStorage, clockStart: T0 + 60_000 });
  const sd2 = createDeviceLocationStore(d2.env);
  const offd2 = sd2.subscribe(() => {});
  await tick();
  ok(d2.watches.length === 0, "after Don't Allow the next page's distance store stays quiet");
  offd2();
}

// 6. Wiring: the home landing request goes through the ask once helper.
{
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const home = strip(readFileSync(path.join(REPO, "app/home.js"), "utf8"));
  ok(/startLandingLocation\(navigator, initialPlaceId, \(\) => requestLocationOnce\(navigator,/.test(home),
    "the home page's own landing request is requestLocationOnce");
  ok(!/startLandingLocation\([^)]*\(\) => navigator\.geolocation\.getCurrentPosition/.test(home),
    "the home page landing never calls the phone directly again");
  ok(/deviceLocAtRef\.current = fixTakenAt\(pos\);/.test(home) && fixTakenAt({ remembered: true, timestamp: T0 }, T0 + 5) === T0 && fixTakenAt({ timestamp: T0 }, T0 + 5) === T0 + 5,
    "a reused fix keeps the time it was really taken, so Current location still reads the phone fresh");
  ok(/import \{[^}]*\brequestLocationOnce\b[^}]*\} from "\.\.\/lib\/locationAskOnce\.js"/.test(home), "home imports the helper");
}

console.log(`test-location-ask-once: OK — ${n} assertions (Allow once, 7 more page loads, 0 more prompts)`);
