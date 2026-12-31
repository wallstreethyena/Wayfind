#!/usr/bin/env node
// test-trending-open-page — the real Trending Now panel, mounted, on a page that
// stays open (reviewer, 2026-12-31). lib/trendProofClient.js is proved on a fake
// clock in test-trending-proof.mjs; this proves the panel is really wired to it:
//   - a pick leaves the screen when its proof runs out, with nobody touching it;
//   - a phone coming back after two hours does not show the old picks;
//   - a new city never shows the last city's picks, even when its answer is late;
//   - a shelf that events join starts at its first pick, not at its third;
//   - the reason a pick is trending is read out once, and is not saved with the place;
//   - a failed answer is never told as "nothing is trending".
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
const { siteTodayStr } = await import("../lib/siteTime.js");
const TrendingRails = (await loadComponent(path.join(ROOT, "app/components/TrendingRails.js"), ROOT)).default;

const HALF = 30 * 60000, REASON = "Wikipedia reads up 32% this week";
const place = (id, name, goodForMs = HALF) => ({
  kind: "place", id, proof: REASON, source: "wikipedia", measuredAt: new Date().toISOString(), goodForMs,
  place: { id, name, primaryType: "museum", types: ["museum"], reviews: 1200, governed_score: 91, lat: 27.4, lng: -82.5, trending: true, trend_reason: REASON },
});
const event = (id, name) => ({ kind: "event", id, proof: "Visits to its Wayfind page are up this week", goodForMs: HALF, event: { id, name } });
const answer = (items, over = {}) => ({ ok: true, complete: true, goodForMs: HALF, items, ...over });
const ordinary = { id: "o1", name: "Ordinary Restaurant", primaryType: "restaurant", types: ["restaurant"], wfScore: 90, lat: 27.59, lng: -82.42 };

let onProof = () => answer([]);
const asked = [];
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("/api/trending-now/proof")) { asked.push(u); return new Response(JSON.stringify(await onProof(u)), { status: 200 }); }
  // A healthy, empty regional packet, so an empty panel cannot blame that source.
  if (u.includes("/api/intelligence/florida")) return new Response(JSON.stringify({ ok: true, stale: false, today: siteTodayStr(), trendingPicks: [] }), { status: 200 });
  return new Response("{}", { status: 404 });
};
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const root = createRoot(document.querySelector("main"));
const PARRISH = { lat: 27.5859, lng: -82.4254 }, MIAMI = { lat: 25.7617, lng: -80.1918 };
const NONE = "Nothing nearby is proven trending right now.", EMPTY = "Nothing verified is trending near you yet.";
/** What is on the screen now. */
const look = () => {
  const shelf = document.querySelector("[data-trending-proven]");
  const rail = document.querySelector('[data-rail="trending-proven"]');
  return { shelf, rail, cards: rail ? [...rail.children] : [], text: shelf?.textContent || "", page: document.body.textContent };
};
const show = (props) => { flushSync(() => root.render(h(TrendingRails, { active: true, center: PARRISH, city: "Parrish", ...props }))); return look(); };
const until = async (test, what) => { for (let i = 0; i < 300; i++) { const seen = look(); if (test(seen)) return seen; await wait(20); } assert.fail("never happened: " + what); };

try {
  // ── a pick runs out in front of the visitor ─────────────────────────────
  onProof = () => answer([place("p1", "City Science Museum"), place("p2", "Harbor Museum", 3000)]);
  const saved = [];
  const props = { places: [ordinary], onSave: (_e, p) => saved.push(p) };
  const blank = show(props);
  ok(!blank.shelf && !blank.page.includes(NONE), "before an answer nothing is called trending, and nothing is called untrending");
  const first = await until((s) => s.shelf, "the first answer on screen");
  ok(first.text.includes("City Science Museum") && first.text.includes("Harbor Museum") && first.text.includes(REASON), "control: both picks show, with the reason");
  const label = (first.cards[0].matches("[aria-label]") ? first.cards[0] : first.cards[0].querySelector("[aria-label^='Open']")).getAttribute("aria-label");
  ok(label.split(REASON).length === 2, `the reason is read out once (got "${label}")`);
  const saveButton = [...first.cards[0].querySelectorAll("button")].find((b) => /save/i.test((b.getAttribute("aria-label") || "") + b.textContent));
  flushSync(() => saveButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  const copy = saved[0];
  ok(copy?.id === "p1" && !("trending" in copy) && !("trend_reason" in copy), "a saved copy of the place does not carry the claim away with it");
  const later = await until((s) => !s.text.includes("Harbor Museum"), "the pick that ran out leaving the screen");
  ok(later.text.includes("City Science Museum") && asked.length === 1, "only the pick that ran out leaves, and nothing was asked again");

  // ── back after two hours, with the site not answering ───────────────────
  onProof = () => { throw new Error("offline"); };
  skew = 2 * 3600000;
  document.dispatchEvent(new window.Event("visibilitychange"));
  await until((s) => !s.shelf && asked.length === 2, "the old picks leaving a page that was reopened");
  await wait(60);
  const old = look();
  ok(!old.shelf && old.page.includes("Ordinary Restaurant") && !old.page.includes(NONE), "two hours later the old picks are gone, ordinary places stay, and the page does not say it knows nothing is trending");
  show({ active: false });
  show({});
  const bare = await until((s) => /Check back soon/.test(s.page), "the empty panel's one line");
  ok(!bare.page.includes(EMPTY), "an empty panel with a failed answer does not say it either");
  onProof = () => answer([]);
  show({ active: false });
  show(props);
  const honest = await until((s) => s.page.includes(NONE), "the finding that nothing is trending");
  ok(!honest.shelf && honest.page.includes("Ordinary Restaurant"), "control: a complete empty answer does say so, and no shelf is filled up");
  show({ active: false });
  show({});
  const honestBare = await until((s) => s.page.includes(EMPTY), "the empty panel's finding");
  ok(!honestBare.shelf, "control: and so does an empty panel");

  // ── a new city, while the old one's answer is still on its way ──────────
  let late;
  onProof = (u) => (u.includes("lat=27.5859") ? new Promise((r) => { late = r; }) : answer([place("m1", "Miami Museum")]));
  show({ active: false });
  const again = show({});
  await until(() => late, "the Parrish question");
  ok(!again.shelf, "a reopened panel does not start from its old picks");
  show({ center: MIAMI, city: "Miami" });
  await until((s) => s.shelf, "the Miami answer");
  late(answer([place("p1", "City Science Museum")]));
  await wait(60);
  const miami = look();
  ok(miami.text.includes("Miami Museum") && !miami.text.includes("City Science"), "Parrish's late answer never lands on Miami");

  // ── events join in front ────────────────────────────────────────────────
  onProof = () => answer([event("e1", "Harbor Lights"), place("p1", "City Science Museum")]);
  const surface = (pending) => () => (pending ? { pending: true } : {
    pending: false, byRail: {},
    provenCard: (row, proof) => ({ id: row.id, node: h("article", { key: row.id }, row.name + " " + proof) }),
  });
  show({ active: false });
  const events = onProof;
  onProof = () => answer([event("e1", "Harbor Lights")]);
  show({ places: [ordinary], eventsSlot: surface(true) });
  await until(() => asked.length > 0 && look().page.includes("Ordinary Restaurant"), "ordinary places while events load");
  await wait(80);
  ok(!look().page.includes(NONE), "a trending event still loading is not told as nothing trending");
  const arrived = show({ places: [ordinary], eventsSlot: surface(false) });
  ok(arrived.text.includes("Harbor Lights"), "control: it was there all along");
  onProof = events;
  show({ active: false });
  show({ eventsSlot: surface(true) });
  const early = await until((s) => s.shelf, "the place pick while events load");
  ok(early.cards.length === 1 && early.text.includes("City Science"), "control: the place pick shows at once");
  early.rail.scrollLeft = 380; // where a browser leaves it once a card is put in front
  const joined = show({ eventsSlot: surface(false) });
  ok(joined.cards.length === 2 && joined.cards[0].textContent.includes("Harbor Lights"), "the event joins as the first pick");
  ok(joined.rail !== early.rail && joined.rail.scrollLeft === 0, "and the visitor starts at it");
  const redrawn = show({ eventsSlot: surface(false) });
  ok(redrawn.rail === joined.rail, "control: an ordinary redraw does not restart the shelf");
} finally {
  flushSync(() => root.unmount());
  Date.now = realNow;
}
console.log(`test-trending-open-page: OK — ${n} assertions on the mounted panel`);
process.exit(0);
