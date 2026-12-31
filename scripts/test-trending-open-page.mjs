#!/usr/bin/env node
// test-trending-open-page — the real Trending Now panel, mounted, on a page that
// stays open (reviewer, 2026-12-31). lib/trendProofClient.js is proved on a fake
// clock in test-trending-proof.mjs; this proves the panel is really wired to it:
//   - a pick leaves the screen when its proof runs out, with nobody touching it;
//   - a phone coming back after two hours does not show the old picks;
//   - a new city never shows the last city's picks, even when its answer is late;
//   - a shelf that events join starts at its first pick, not at its third;
//   - the reason a pick is trending is read out once, not twice.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };

const dom = new JSDOM("<!doctype html><html><body><main></main></body></html>", { url: "https://example.test/", pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
for (const k of ["requestAnimationFrame", "cancelAnimationFrame"]) globalThis[k] = window[k].bind(window);
for (const k of ["HTMLElement", "Element", "Node", "localStorage", "sessionStorage"]) if (!(k in globalThis)) globalThis[k] = window[k];
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const { createElement: h } = await import("react");
const { flushSync } = await import("react-dom");
const { createRoot } = await import("react-dom/client");
const { loadComponent } = await import("./lib/jsxLoad.mjs");
const TrendingRails = (await loadComponent(path.join(ROOT, "app/components/TrendingRails.js"), ROOT)).default;

const HALF = 30 * 60000, REASON = "Wikipedia reads up 32% this week";
const place = (id, name, goodForMs = HALF) => ({
  kind: "place", id, proof: REASON, source: "wikipedia", measuredAt: new Date().toISOString(), goodForMs,
  place: { id, name, primaryType: "museum", types: ["museum"], reviews: 1200, governed_score: 91, lat: 27.4, lng: -82.5, trending: true, trend_reason: REASON },
});
const event = (id, name) => ({ kind: "event", id, proof: "Visits to its Wayfind page are up this week", goodForMs: HALF, event: { id, name } });
const answer = (items, over = {}) => ({ ok: true, complete: true, goodForMs: HALF, items, ...over });

let onProof = () => answer([]);
const asked = [];
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("/api/trending-now/proof")) { asked.push(u); return new Response(JSON.stringify(await onProof(u)), { status: 200 }); }
  return new Response("{}", { status: 404 });
};
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (test, what) => { for (let i = 0; i < 100; i++) { if (test()) return; await wait(20); } assert.fail("never happened: " + what); };

const root = createRoot(document.querySelector("main"));
const PARRISH = { lat: 27.5859, lng: -82.4254 }, MIAMI = { lat: 25.7617, lng: -80.1918 };
const show = (props) => flushSync(() => root.render(h(TrendingRails, { active: true, center: PARRISH, city: "Parrish", ...props })));
const shelf = () => document.querySelector("[data-trending-proven]");
const text = () => shelf()?.textContent || "";
const cards = () => [...document.querySelectorAll('[data-rail="trending-proven"] > *')];

try {
  // ── a pick runs out in front of the visitor ─────────────────────────────
  onProof = () => answer([place("p1", "City Science Museum"), place("p2", "Harbor Museum", 1200)]);
  show({});
  ok(!shelf(), "nothing is called trending before an answer");
  await until(() => shelf(), "the first answer on screen");
  ok(/City Science Museum/.test(text()) && /Harbor Museum/.test(text()) && text().includes(REASON), "control: both picks show, with the reason");
  const label = cards()[0].getAttribute("aria-label") || cards()[0].querySelector("[aria-label^='Open']")?.getAttribute("aria-label") || "";
  ok(label.split(REASON).length === 2, `the reason is read out once (got "${label}")`);
  await until(() => !/Harbor Museum/.test(text()), "the pick that ran out leaving the screen");
  ok(/City Science Museum/.test(text()) && asked.length === 1, "only the pick that ran out leaves, and nothing was asked again");

  // ── back after two hours, with the site not answering ───────────────────
  onProof = () => { throw new Error("offline"); };
  skew = 2 * 3600000;
  window.document.dispatchEvent(new window.Event("visibilitychange"));
  await until(() => !shelf(), "the old picks leaving a page that was reopened");
  await wait(60);
  ok(!shelf() && asked.length === 2, "two hours later the old picks are gone and a failed answer brings none back");
  ok(!/Nothing nearby is proven trending/.test(document.body.textContent), "and the page does not claim to know that nothing is trending");

  // ── a new city, while the old one's answer is still on its way ──────────
  let late;
  onProof = (u) => (u.includes("lat=27.5859") ? new Promise((r) => { late = r; }) : answer([place("m1", "Miami Museum")]));
  show({ active: false });
  show({});
  await until(() => late, "the Parrish question");
  ok(!shelf(), "a reopened panel does not start from its old picks");
  show({ center: MIAMI, city: "Miami" });
  await until(() => shelf(), "the Miami answer");
  late(answer([place("p1", "City Science Museum")]));
  await wait(60);
  ok(/Miami Museum/.test(text()) && !/City Science/.test(text()), "Parrish's late answer never lands on Miami");

  // ── events join in front ────────────────────────────────────────────────
  onProof = () => answer([event("e1", "Harbor Lights"), place("p1", "City Science Museum")]);
  const surface = (pending) => () => (pending ? { pending: true } : {
    pending: false, byRail: {},
    provenCard: (row, proof) => ({ id: row.id, node: h("article", { key: row.id }, row.name + " " + proof) }),
  });
  show({ active: false });
  show({ eventsSlot: surface(true) });
  await until(() => shelf(), "the place pick while events load");
  ok(cards().length === 1 && /City Science/.test(text()), "control: the place pick shows at once");
  const early = document.querySelector('[data-rail="trending-proven"]');
  early.scrollLeft = 380; // where a browser leaves it once a card is put in front
  show({ eventsSlot: surface(false) });
  const rail = document.querySelector('[data-rail="trending-proven"]');
  ok(cards().length === 2 && /Harbor Lights/.test(cards()[0].textContent), "the event joins as the first pick");
  ok(rail !== early && rail.scrollLeft === 0, "and the visitor starts at it");
  show({ eventsSlot: surface(false) });
  ok(document.querySelector('[data-rail="trending-proven"]') === rail, "control: an ordinary redraw does not restart the shelf");
} finally {
  flushSync(() => root.unmount());
  Date.now = realNow;
}
console.log(`test-trending-open-page: OK — ${n} assertions on the mounted panel`);
process.exit(0);
