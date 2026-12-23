// lib/locationAskOnce.js — ask for the phone's location once, then remember the answer.
//
// Owner, 2026-12-07: "it keeps asking me this question all the time, I already
// answered yes... every page I was opening was asking me". iPhone Safari does
// not keep a website's "Allow" between page loads, and its Permissions API
// keeps answering "prompt", so every page that asked for the location on its
// own showed Safari's box again. Wayfind now keeps the answer itself:
//
//   - the browser says the permission is saved ("granted"): read a fresh fix,
//     no box appears;
//   - the visitor allowed it a little while ago: reuse that fix, do not ask;
//   - the visitor said no a little while ago: do not ask again on our own;
//   - otherwise (first visit, or the memory is old): ask once.
//
// This only governs requests Wayfind makes ON ITS OWN when a page loads. A
// button the visitor taps ("Current location", "Center on me") always asks the
// phone for a fresh fix. The memory stays on the device and is never sent.

export const LOCATION_MEMORY_KEY = "wf_geo_memory_v1";
// A remembered "Allow" answers page loads for this long, then we ask once more. It was four hours: a visitor who drove
// 40 miles in that time still saw the town they left (owner 2026-12-23, near Venice, shown Parrish). Browsers that keep
// the permission always read the phone fresh and never show the box.
export const LOCATION_REMEMBER_MS = 45 * 60 * 1000;
// A remembered "Don't Allow" silences our own requests for this long.
export const LOCATION_DENIED_MS = 24 * 60 * 60 * 1000;
// A remembered fix may stand in for a live one ("x miles from you") this long.
export const LOCATION_LIVE_REUSE_MS = 30 * 60 * 1000;

// Safari keeps "Allow" for the life of the loaded page, so after one success a
// second request on the same page never shows the box.
let grantedOnThisPage = false;
export function locationGrantedOnThisPage() { return grantedOnThisPage; }
export function resetLocationPageGrantForTests() { grantedOnThisPage = false; }

function validPoint(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

export function defaultLocationStorage() {
  try { return typeof window !== "undefined" && window.localStorage ? window.localStorage : null; } catch { return null; }
}

export function readLocationMemory(storage) {
  const empty = { fix: null, deniedAt: 0 };
  if (!storage || typeof storage.getItem !== "function") return empty;
  try {
    const raw = JSON.parse(storage.getItem(LOCATION_MEMORY_KEY) || "null");
    if (!raw || typeof raw !== "object") return empty;
    const f = raw.fix;
    const fix = f && validPoint(f.lat, f.lng) && Number.isFinite(f.at) && f.at > 0 ? { lat: f.lat, lng: f.lng, at: f.at } : null;
    const deniedAt = Number.isFinite(raw.deniedAt) && raw.deniedAt > 0 ? raw.deniedAt : 0;
    return { fix, deniedAt };
  } catch { return empty; }
}

function writeLocationMemory(storage, memory) {
  if (!storage || typeof storage.setItem !== "function") return;
  try { storage.setItem(LOCATION_MEMORY_KEY, JSON.stringify(memory)); } catch { /* private mode or full: just ask again next time */ }
}

export function rememberLocationFix(storage, coords, at) {
  const lat = Number(coords && (coords.latitude ?? coords.lat));
  const lng = Number(coords && (coords.longitude ?? coords.lng));
  if (!validPoint(lat, lng) || !Number.isFinite(at)) return;
  grantedOnThisPage = true;
  writeLocationMemory(storage, { fix: { lat, lng, at }, deniedAt: 0 });
}

export function rememberLocationDenied(storage, at) {
  grantedOnThisPage = false;
  if (!Number.isFinite(at)) return;
  writeLocationMemory(storage, { fix: null, deniedAt: at });
}

// Pure decision. `permission` is the Permissions API state when the browser has one.
export function planAutoLocation({ permission, memory, now, pageGranted = false } = {}) {
  const m = memory || { fix: null, deniedAt: 0 };
  if (permission === "denied") return { action: "skip" };
  if (permission === "granted" || pageGranted) return { action: "ask" };
  const age = (at) => now - at;
  if (m.fix && age(m.fix.at) >= -1000 && age(m.fix.at) < LOCATION_REMEMBER_MS) return { action: "reuse", fix: m.fix };
  if (m.deniedAt && age(m.deniedAt) >= -1000 && age(m.deniedAt) < LOCATION_DENIED_MS) return { action: "skip" };
  return { action: "ask" };
}

// When a delivered fix was really taken: now for a live read, the remembered
// time for a reused one. Callers that judge freshness ("is this fix seconds
// old?") must stamp with this, never with the time of delivery.
export function fixTakenAt(pos, now = Date.now()) {
  return pos && pos.remembered && Number.isFinite(pos.timestamp) ? pos.timestamp : now;
}

// Drop in for navigator.geolocation.getCurrentPosition on a page load path.
// A reused answer calls `success` with `remembered: true` and the time the fix
// was really taken; a remembered "no" calls `error` with code 1.
export function requestLocationOnce(browser, success, error, options, { storage = defaultLocationStorage(), now = Date.now, force = false } = {}) {
  let cancelled = false;
  const ok = (pos) => { if (!cancelled) success(pos); };
  const fail = (err) => { if (!cancelled && typeof error === "function") error(err); };
  const ask = () => {
    try {
      browser.geolocation.getCurrentPosition((pos) => {
        rememberLocationFix(storage, pos && pos.coords, now());
        ok(pos);
      }, (err) => {
        if (err && err.code === 1) rememberLocationDenied(storage, now());
        fail(err);
      }, options);
    } catch (e) { fail({ code: 2, message: String((e && e.message) || e) }); }
  };
  const decide = (permission) => {
    if (cancelled) return;
    const plan = planAutoLocation({ permission, memory: readLocationMemory(storage), now: now(), pageGranted: grantedOnThisPage });
    if (plan.action === "reuse") ok({ coords: { latitude: plan.fix.lat, longitude: plan.fix.lng }, timestamp: plan.fix.at, remembered: true });
    else if (plan.action === "skip") fail({ code: 1, remembered: true });
    else ask();
  };
  if (!browser || !browser.geolocation) { fail({ code: 2 }); return () => { cancelled = true; }; }
  // The visitor just asked about their own location: read the phone now, whatever was remembered.
  if (force) { ask(); return () => { cancelled = true; }; }
  try {
    const query = browser.permissions && typeof browser.permissions.query === "function"
      ? browser.permissions.query({ name: "geolocation" }) : null;
    Promise.resolve(query).then((status) => decide(status && status.state), () => decide(undefined));
  } catch { decide(undefined); }
  return () => { cancelled = true; };
}
