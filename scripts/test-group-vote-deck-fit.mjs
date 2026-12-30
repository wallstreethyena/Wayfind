// Group Vote start page: the stacked deck must sit in the middle of the page and
// show its tucked cards, on a phone and on a desktop browser.
//
// Owner report 2026-12-12: on a desktop browser the deck sat far off to one side
// with the AI box running off the screen, and on a phone the tucked cards did not
// appear. Cause: `.gq` is a grid with one automatic column, and the "Pick the
// spots" rail (a horizontal scroller with fixed-width cards) made that column as
// wide as ALL its cards put together. Everything else in the column, the deck
// included, was then laid out in that too-wide column: centred in it, so off to
// the side (desktop) or off the screen (phone).
//
// This renders the real GroupQuickCreate (the page's own component, with a full
// rail of twelve spots), the real LineupDeck and GroupDeckHero, with the real page
// styles, in Chromium, and measures where things land. A hand-built copy of the
// rail did NOT reproduce the bug, so the markup here is the component's own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { launchChromium } from "./lib/synthetic/chromium.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const requireBrowser = process.argv.includes("--require-browser");
// --shot=<prefix> saves screenshots for a human to look at; it never changes the verdict.
const SHOT = (process.argv.find((x) => x.startsWith("--shot=")) || "").slice(7);
let n = 0;
const ok = (cond, msg) => { n++; assert.ok(cond, msg); };

const frameSrc = readFileSync(path.join(ROOT, "app/group-plans/GroupFrame.js"), "utf8");
const clientSrc = readFileSync(path.join(ROOT, "app/group-plans/GroupPlanClient.js"), "utf8");
// The wrappers this test rebuilds must be the ones the page really uses.
ok(/<div className="gp-shell">[\s\S]{0,200}<div className="gp-main">/.test(frameSrc), "page shell is .gp-shell > .gp-main");
ok(/return <div className="gq">\s*\{orderedPicks\.length>0&&!checkingSeed&&<section className="gq-section"[^>]*>\s*<LineupDeck /.test(clientSrc), "the deck is a .gq-section inside .gq");
ok(/<div className="gq-rail" ref=\{rail\} role="list">/.test(clientSrc) && /className="gq-slot"><QuickCard /.test(clientSrc), "the spots rail is .gq-rail of .gq-slot cards inside .gq");
ok(/<section className="gd-ai gq-advisor" aria-label="Wayfind AI picks">/.test(clientSrc) && /className="gq-feedback" role="status"/.test(clientSrc), "the AI request is a .gd-ai box inside .gq and its result is a status");

const { GROUP_PLAN_CSS } = await loadComponent(path.join(ROOT, "app/group-plans/GroupFrame.js"), ROOT);
const { GROUP_DECK_CSS, LineupDeck, GroupDeckHero } = await loadComponent(path.join(ROOT, "app/group-plans/GroupVoteDeck.js"), ROOT);
const { GroupQuickCreate } = await loadComponent(path.join(ROOT, "app/group-plans/GroupPlanClient.js"), ROOT);
const { WF_PLACE_CARD_CSS } = await loadComponent(path.join(ROOT, "app/components/css.js"), ROOT);

const PHOTO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#2a9d8f"/></svg>');
const items = [
  { id: "vx_seed", kind: "experience", name: "St. Petersburg Jungle Prada Site History Tour", city: "St. Petersburg", score: 97, photo: PHOTO, photoAttr: "Photo: Viator" },
  { id: "vx_two", kind: "experience", name: "Clear Kayak Tour of Shell Key Preserve and Tampa Bay Area", city: "St. Petersburg", score: 100, photo: PHOTO, photoAttr: "Photo: Viator" },
  { id: "vx_three", kind: "experience", name: "Small Group Kayak Tour of the Shell Key Preserve", city: "St. Petersburg", score: 96, photo: PHOTO, photoAttr: "Photo: Viator" },
];
const why = { vx_two: "Small group kayak through the preserve, three hours." };
const e = React.createElement;
// The page's own markup: the seed, eight places and three tours, as production returns.
const NAMES = items.map((i) => i.name);
const pool = Array.from({ length: 12 }, (_, i) => (i < 3 ? items[i] : { id: "vx_more_" + i, kind: "experience", name: NAMES[i % 3] + " " + i, city: "St. Petersburg", score: 90 + (i % 9), photo: PHOTO, photoAttr: "Photo: Viator" }));
const quick = renderToStaticMarkup(e(GroupQuickCreate, { placeId: "vx_seed", placeName: items[0].name, session: null, initialPool: pool, demo: true }));
const DECK_SECTION = /(<section class="gq-section" aria-label="Your group&#x27;s choices">)[\s\S]*?(<\/section>)/;
ok(DECK_SECTION.test(quick) && (quick.match(/class="gq-slot"/g) || []).length === 12 && /class="gq-rail"/.test(quick), "the real component rendered its deck section and a 12 card rail");
const AI = renderToStaticMarkup(e("div", { className: "gd-ai", role: "status" }, e("span", { className: "gd-ai-mark" }, "✦"), e("div", null, e("strong", null, "Wayfind AI picks"), "A history tour paired with two Shell Key kayak options gives the group a mix of land and water to choose from.")));
const pageHtml = (css, deckItems) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#05080d}${WF_PLACE_CARD_CSS}${css}</style></head><body><div class="gp-shell"><div class="gp-main">` +
  renderToStaticMarkup(e(GroupDeckHero, { line1: "Your pick.", line2: "Their vote.", sub: "St. Petersburg Jungle Prada Site History Tour is in. Add a few similar spots and a time, then send one link." })) +
  // the same component output, with the deck showing these picks and the AI note the page adds after it
  quick.replace(DECK_SECTION, (m, open, close) => open + renderToStaticMarkup(e(LineupDeck, { items: deckItems, placeId: "vx_seed", why })) + close + AI) +
  "</div></div></body></html>";

const { GroupTextInvite } = await loadComponent(path.join(ROOT, "app/group-plans/GroupTextInvite.js"), ROOT);
ok(/<div className="gq-send-stack">\s*<GroupTextInvite [^>]*\/>\s*<button type="button" className="gp-button" onClick=[\s\S]{0,300}>Send another way<\/button>/.test(clientSrc), "the ready screen is .gq-send-stack holding the text button and Send another way");
const readyHtml = (css) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#05080d}${css}</style></head><body><div class="gp-shell"><div class="gp-main"><section class="gq-ready"><div class="gq-send-stack">` +
  renderToStaticMarkup(e(GroupTextInvite, { body: "Vote here: https://www.gowayfind.com/group-plans/x", single: false, onNotice: () => {} })) +
  `<button type="button" class="gp-button">Send another way</button></div></section></div></div></body></html>`;

const browser = await launchChromium({ requireBrowser, label: "test-group-vote-deck-fit" });
if (!browser) { console.log("test-group-vote-deck-fit: SKIP — no browser here; layout NOT verified"); process.exit(0); }

const measure = async (page) => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, mid: r.left + r.width / 2 }; };
  const q = (s) => document.querySelector(s);
  const main = box(q(".gp-main")), cards = [...document.querySelectorAll(".gd-card")];
  const bySlot = (s) => cards.find((c) => c.getAttribute("data-slot") === s);
  const front = bySlot("front"), left = bySlot("left"), right = bySlot("right");
  const seen = (el, x, y) => { const h = document.elementFromPoint(x, y); return !!h && el.contains(h); };
  const fr = front.getBoundingClientRect(), lr = left && left.getBoundingClientRect(), rr = right && right.getBoundingClientRect();
  return { vw: innerWidth, docW: document.documentElement.scrollWidth, main, gq: box(q(".gq-section")), hero: box(q(".gd-hero")), deck: box(q(".gd-deck")), ai: box(q(".gd-ai")), rail: { ...box(q(".gq-rail")), scrollW: q(".gq-rail").scrollWidth, clientW: q(".gq-rail").clientWidth },
    time: box(q(".gq-time input") || q(".gq-time")), front: box(front), left: left ? box(left) : null, right: right ? box(right) : null,
    leftPeek: lr ? fr.left - lr.left : null, rightPeek: rr ? rr.right - fr.right : null,
    // sampled well inside the peeking strip: the card is tilted, so its box corners are empty
    leftSeen: lr ? seen(left, lr.left + (fr.left - lr.left) * 0.6, lr.top + lr.height / 2) : null, rightSeen: rr ? seen(right, rr.right - (rr.right - fr.right) * 0.6, rr.top + rr.height / 2) : null,
    frontSeen: seen(front, fr.left + fr.width / 2, fr.top + fr.height / 2),
    frontClipped: (() => { const b = front.querySelector(".gd-body"); return b.scrollHeight > b.clientHeight + 1; })(),
    hint: (() => { const h = q(".gd-hint"); return h ? box(h) : null; })() };
});

try {
  // Red-proof first, on the real mutation: without the column rule the layout is the reported bug.
  const FIX = /\.gq\{display:grid;grid-template-columns:minmax\(0,1fr\);/;
  ok(FIX.test(GROUP_PLAN_CSS), "the .gq column is minmax(0,1fr), so a wide rail cannot widen the page column");
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.setContent(pageHtml(GROUP_PLAN_CSS.replace("grid-template-columns:minmax(0,1fr);", "").replace(".gq-section{min-width:0}", "") + GROUP_DECK_CSS, items));
    const bad = await measure(page);
    ok(bad.gq.width > bad.main.width + 100 && Math.abs(bad.front.mid - bad.main.mid) > 50, `${width}: red-proof — without the column rule the sections are ${Math.round(bad.gq.width)}px wide in a ${Math.round(bad.main.width)}px page and the deck is ${Math.round(bad.front.mid - bad.main.mid)}px off centre`);
    if (width < 700) ok(bad.right.right > bad.vw + 20, `${width}: red-proof — and the right tucked card runs ${Math.round(bad.right.right - bad.vw)}px off the phone screen`);
    await page.close();
  }

  for (const width of [320, 390, 430, 768, 1024, 1440, 1920]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = []; page.on("pageerror", (err) => errors.push(err.message));
    await page.setContent(pageHtml(GROUP_PLAN_CSS + GROUP_DECK_CSS, items));
    await page.waitForFunction(() => [...document.querySelectorAll(".gd-card img")].every((i) => i.complete && i.naturalWidth > 0));
    const g = await measure(page);
    ok(g.docW <= g.vw + 1, `${width}: the page is not wider than the screen (${g.docW} in ${g.vw})`);
    ok(Math.abs(g.gq.width - g.main.width) <= 1 && g.ai.right <= g.main.right + 1 && g.time.right <= g.main.right + 1 && g.hero.right <= g.main.right + 1, `${width}: every section, the AI box and the time field stay inside the page column (${Math.round(g.gq.width)} of ${Math.round(g.main.width)})`);
    ok(g.rail.scrollW > g.rail.clientW + 100 && g.rail.right <= g.vw + 1, `${width}: the spots rail scrolls inside itself instead of widening the page (${g.rail.scrollW} in ${g.rail.clientW})`);
    ok(Math.abs(g.front.mid - g.main.mid) <= 1 && Math.abs(g.deck.mid - g.main.mid) <= 1, `${width}: the deck sits in the middle of the page (front card ${Math.round(g.front.mid - g.main.mid)}px off centre)`);
    ok(g.frontSeen && !g.frontClipped && g.front.left >= 0 && g.front.right <= g.vw, `${width}: the front card is fully on screen with its words showing`);
    ok(g.left && g.right && g.left.left >= -1 && g.right.right <= g.vw + 1, `${width}: both tucked cards are on the screen (left ${Math.round(g.left.left)}, right ${Math.round(g.right.right)} of ${g.vw})`);
    ok(g.leftPeek >= 28 && g.rightPeek >= 28 && g.leftSeen && g.rightSeen, `${width}: each tucked card shows a real edge beside the front card (left ${Math.round(g.leftPeek)}px, right ${Math.round(g.rightPeek)}px)`);
    ok(Math.abs(g.leftPeek - g.rightPeek) <= 2, `${width}: the two tucked cards peek out evenly`);
    ok(g.hint && g.hint.top >= g.deck.bottom - 12, `${width}: the swipe hint sits under the deck`);
    if (width >= 1024) ok(g.front.width >= 320 && g.front.height >= 360, `${width}: on a desktop browser the deck is a comfortable size (${Math.round(g.front.width)}x${Math.round(g.front.height)})`);
    else ok(g.front.width >= 180, `${width}: on a phone the front card is a readable size (${Math.round(g.front.width)}px)`);
    // Owner report 2026-12-12: "the card on the horizontal rail does not scroll". Move it for real.
    const moved = await page.evaluate(() => { const r = document.querySelector(".gq-rail"); r.scrollLeft = 400; return r.scrollLeft; });
    ok(moved >= 300, `${width}: the spots rail really slides sideways to show more cards (moved ${moved}px)`);
    await page.evaluate(() => { document.querySelector(".gq-rail").scrollLeft = 0; });
    if (SHOT) await page.screenshot({ path: `${SHOT}-${width}.png` });

    // One pick only (the page's first moment, before suggestions arrive): a single centred card.
    await page.setContent(pageHtml(GROUP_PLAN_CSS + GROUP_DECK_CSS, items.slice(0, 1)));
    const one = await page.evaluate(() => { const c = document.querySelectorAll(".gd-card"), r = c[0].getBoundingClientRect(), m = document.querySelector(".gp-main").getBoundingClientRect(); return { count: c.length, off: r.left + r.width / 2 - (m.left + m.width / 2), hint: !!document.querySelector(".gd-hint") }; });
    ok(one.count === 1 && Math.abs(one.off) <= 1 && !one.hint, `${width}: a single pick is one centred card with no swipe hint`);
    // The "your vote is ready" screen. Owner report 2026-12-12 ("this looks horrible"): the text
    // icon had no size, so it grew into one giant orange blob; and "More ways to share" lost him.
    await page.setContent(readyHtml(GROUP_PLAN_CSS + GROUP_DECK_CSS));
    const r = await page.evaluate(() => { const b = (el) => { const x = el.getBoundingClientRect(); return { w: x.width, h: x.height, right: x.right }; };
      const send = document.querySelector(".gq-send-stack a.gp-button.primary"), icon = send.querySelector("svg"), other = document.querySelector(".gq-send-stack button.gp-button");
      return { send: b(send), icon: b(icon), other: b(other), otherText: other.textContent, sendText: send.textContent, docW: document.documentElement.scrollWidth, vw: innerWidth }; });
    ok(r.icon.w <= 24 && r.icon.h <= 24 && r.icon.w >= 16, `${width}: the text icon is icon sized (${Math.round(r.icon.w)}x${Math.round(r.icon.h)})`);
    ok(r.send.h >= 44 && r.send.h <= 72 && r.other.h >= 44 && r.other.h <= 72, `${width}: both send buttons are normal button height (${Math.round(r.send.h)} and ${Math.round(r.other.h)})`);
    ok(r.sendText === "Text the group" && r.otherText === "Send another way", `${width}: the buttons say "Text the group" and "Send another way"`);
    ok(r.docW <= r.vw + 1, `${width}: the ready screen is not wider than the screen`);
    if (SHOT) await page.screenshot({ path: `${SHOT}-ready-${width}.png` });
    ok(errors.length === 0, `${width}: no page errors: ${errors.join(", ")}`);
    await page.close();
  }
} finally { await browser.close(); }
console.log(`test-group-vote-deck-fit: OK — ${n} assertions at 320/390/430/768/1024/1440/1920px (deck centred, tucked cards on screen, rail slides, nothing wider than the page, ready screen buttons normal size; red-proved against the too-wide column)`);
