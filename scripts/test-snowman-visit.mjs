#!/usr/bin/env node
// Locks the Wayfind snowman (owner 2026-12-22: "can you add the snow man
// animation here on wayfind also?"): app/components/SnowmanVisit.js, its loader
// and lib/snowmanSeason.js.
//
// What must stay true:
//   1. Season: Dec 1 through Jan 1, ET, gone at 2027-01-02 00:00 ET, and it
//      outlives the Christmas backdrop (he waves people through New Year's).
//   2. He never stands on anything people read or tap: the spot probe rejects
//      links, buttons, photos, words, the Santa dock and dialogs, and accepts a
//      plain empty block (positive control).
//   3. Decorative only: aria-hidden, pointer-events:none, no text, no image file.
//   4. Reduced motion: no snowman (loader, component and CSS all check).
//   5. Mounted on both forms of the home page (app/page.js and app/start, plus
//      its twin /this-weekend) and the Christmas pages, loaded lazily
//      (next/dynamic, ssr:false) so the homepage first-load budget is untouched.
//   6. One character at a time: the elves wait while he is out and he waits
//      while an elf is out.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { snowmanSeasonActive, SNOWMAN_ENDS_AT_MS, SNOWMAN_STARTS_AT_MS } from "../lib/snowmanSeason.js";
import { CHRISTMAS_BG_ENDS_AT_MS } from "../lib/christmasBackdrop.js";

const root = fileURLToPath(new URL("..", import.meta.url));
let failures = 0;
let checks = 0;
const ok = (cond, msg) => { checks += 1; if (!cond) { failures += 1; console.error("FAIL: " + msg); } };
const code = (rel) => readFileSync(path.join(root, rel), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/(^|[^:\\])\/\/.*$/gm, "$1");

// 1. Season boundaries.
ok(!snowmanSeasonActive(new Date("2026-11-30T23:59:59-05:00")), "off on Nov 30 ET");
ok(snowmanSeasonActive(new Date("2026-12-01T00:00:00-05:00")), "on at Dec 1 00:00 ET");
ok(snowmanSeasonActive(new Date("2026-12-22T17:00:00-05:00")), "on Dec 22");
ok(snowmanSeasonActive(new Date("2027-01-01T23:59:59-05:00")), "on through New Year's Day ET");
ok(!snowmanSeasonActive(new Date("2027-01-02T00:00:00-05:00")), "off at 2027-01-02 00:00 ET");
ok(!snowmanSeasonActive("not a date"), "an invalid date is off");
ok(SNOWMAN_STARTS_AT_MS < SNOWMAN_ENDS_AT_MS, "start before end");
ok(SNOWMAN_ENDS_AT_MS > CHRISTMAS_BG_ENDS_AT_MS, "snowman stays past the Christmas backdrop");

// 2. The spot probe (the real exported functions).
const mod = await loadComponent(path.join(root, "app/components/SnowmanVisit.js"), root);
const { pointBlocked, spotIsClear, spotRect, snowmanSize, BLOCK_SELECTOR, SnowmanArt } = mod;
const sel = BLOCK_SELECTOR.split(",");
const fakeEl = ({ match = null, text = "" } = {}) => ({
  closest: (s) => (match && s.split(",").includes(match) ? {} : null),
  childNodes: text ? [{ nodeType: 3, textContent: text }] : [{ nodeType: 1, textContent: "" }],
});
for (const must of ["a", "button", "input", "video", "h2", "p", "[role=dialog]", "[data-boo-clear]", "[data-xm-elf]", ".wf-sd"]) {
  ok(sel.includes(must), "BLOCK_SELECTOR covers " + must);
}
ok(pointBlocked(fakeEl({ match: "button" })) === true, "a button under the spot blocks it");
ok(pointBlocked(fakeEl({ match: "a" })) === true, "a link under the spot blocks it");
ok(pointBlocked(fakeEl({ match: ".wf-sd" })) === true, "the Santa dock blocks it");
ok(pointBlocked(fakeEl({ text: "$49" })) === true, "bare words (a price) block it");
ok(pointBlocked(fakeEl({ match: "img" })) === false, "the plain edge of a photo is allowed");
ok(pointBlocked(fakeEl({ match: "img", text: "Photo from Viator" })) === true, "a photo credit (words) blocks it");
ok(pointBlocked(fakeEl()) === false, "positive control: an empty block does not");
ok(pointBlocked(fakeEl({ text: "   " })) === false, "whitespace is not words");
ok(pointBlocked(null) === false, "nothing under the point is clear");
for (const [vw, vh] of [[390, 844], [1440, 900]]) {
  for (const side of ["left", "right"]) {
    const r = spotRect("corner", side, vw, vh);
    ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= vw && r.y + r.h <= vh, `corner ${side} fits ${vw}x${vh}`);
    const s = spotRect("side", side, vw, vh, 200);
    ok(s.x >= 0 && s.x + s.w <= vw && s.w < snowmanSize(vw).w, `side ${side} fits ${vw}x${vh}`);
    ok(s.w <= Math.ceil(snowmanSize(vw).w * 0.5), `side ${side} peek stays slim enough for a phone gutter at ${vw}`);
  }
}
const rect = spotRect("corner", "left", 390, 844);
ok(spotIsClear(rect, () => fakeEl(), 390, 844) === true, "positive control: a clear corner is accepted");
let hits = 0;
ok(spotIsClear(rect, () => (++hits === 17 ? fakeEl({ match: "a" }) : fakeEl()), 390, 844) === false, "one ticket link anywhere in the spot rejects it");
ok(spotIsClear({ x: -4, y: 0, w: 80, h: 100 }, () => fakeEl(), 390, 844) === false, "a spot off screen is rejected");

// 3. The art: decorative, self contained.
const svg = renderToStaticMarkup(createElement(SnowmanArt));
ok(/^<svg[^>]*aria-hidden="true"/.test(svg), "art is aria-hidden");
ok(!/<text|<image|href=/.test(svg), "art has no text and no image file");
ok(/wf-sm-drift/.test(svg) && /wf-sm-hat/.test(svg) && /wf-sm-arm-r/.test(svg), "art carries the drift, hat and waving arm");
ok(/#F7841F/i.test(svg), "Wayfind orange scarf");

// 4 + 3. Component source.
const comp = code("app/components/SnowmanVisit.js");
ok(/\.wf-sm\{[^}]*pointer-events:none/.test(comp), "snowman box is pointer-events:none");
ok(/prefers-reduced-motion:reduce\)\{\.wf-sm\{display:none\}/.test(comp), "CSS hides him for reduced motion");
ok(/matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return undefined/.test(comp), "component skips him for reduced motion");
ok(/data-wf-snowman=/.test(comp) && /aria-hidden="true" data-wf-snowman/.test(comp), "visit box is aria-hidden and marked data-wf-snowman");
ok(/"scroll", "wheel", "touchstart", "pointerdown", "keydown"/.test(comp), "he ducks away on scroll, tap or key");
ok(/\.wf-sm\.is-side \.wf-sm-arm-l,\.wf-sm\.is-side \.wf-sm-arm-r\{display:none\}/.test(comp), "side peek tucks both arms away, so only the probed strip shows");
ok(/\[data-xm-elf\]/.test(comp.replace(/BLOCK_SELECTOR[\s\S]*?\]\.join/, "")), "he waits while an elf is out");

// 5. Loader and mounts.
const loader = code("app/components/SnowmanVisitLoader.js");
ok(/dynamic\(\(\) => import\("\.\/SnowmanVisit\.js"\), \{ ssr: false \}\)/.test(loader), "loaded with next/dynamic, ssr:false");
ok(/snowmanSeasonActive\(\)/.test(loader), "loader checks the season in the browser");
ok(/matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return undefined/.test(loader), "loader skips reduced motion");
ok(/<SnowmanVisitLoader\s*\/>/.test(code("app/page.js")), "mounted on the home page");
ok(/<SnowmanVisitLoader\s*\/>/.test(code("app/components/ChristmasTickets.js")), "mounted on the Christmas pages");
ok(/<SnowmanVisitLoader\s*\/>/.test(code("app/start/page.js")), "mounted on the homepage new visitors see (app/start)");
ok(/<SnowmanVisitLoader\s*\/>/.test(code("app/this-weekend/page.js")), "mounted on /this-weekend");

// 6. Elves wait for him.
ok(/querySelector\("\[role=dialog\],\[data-wf-snowman\]"\)\) return later/.test(code("app/components/ChristmasElves.js")), "elves wait while the snowman is out");

if (failures) {
  console.error(`test-snowman-visit: ${failures} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`test-snowman-visit: OK (${checks} checks: season, spot probe with positive and negative controls, art, reduced motion, mounts)`);
