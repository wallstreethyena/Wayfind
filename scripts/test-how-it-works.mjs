// scripts/test-how-it-works.mjs: locks /how-it-works (owner ask 2026-12-23,
// a premium 3D page explaining how Wayfind works).
//
// 1. The map tells the truth: only live Florida rows become dots, closed or
//    excluded rows become the red "removed" dots and nothing else, nothing
//    outside Florida's box is drawn, and the wire format round-trips.
// 2. The day-plan route only uses real cells of the right kinds, and draws
//    nothing when the data cannot fill all three stops.
// 3. The picture layer stays light: no three.js anywhere on the page (the
//    cinematic redesign, owner note 2026-12-26), the night map reached only
//    through a dynamic import(), and every scene's words gated on the scene.
// 4. The page is reachable (footer, trust block, sitemap) and its words stand
//    on their own without the 3D layer.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildHiwPayload,
  decodeHiwPayload,
  pickPlanStops,
  pillarHeight,
  projectLngLat,
  hiwLightColor,
  HIW_CATEGORIES,
  HIW_FOCUS,
} from "../lib/howItWorksMap.js";
import { floridaRings, FLORIDA_RINGS } from "../lib/floridaOutline3d.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fails.push(msg); };
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ── 1. Payload ───────────────────────────────────────────────────────────────
const rows = [
  { lat: 27.95, lng: -82.46, category: "food", status: "OPERATIONAL", excluded: false, score: 91 },
  { lat: 27.9501, lng: -82.4601, category: "attractions", status: "OPERATIONAL", excluded: false, score: 95 },
  { lat: 27.9502, lng: -82.4602, category: "food", status: "OPERATIONAL", excluded: false, score: null },
  { lat: 25.76, lng: -80.19, category: "nightlife", status: "OPERATIONAL", excluded: true, score: 99 },
  { lat: 26.12, lng: -80.14, category: "beach", status: "CLOSED_PERMANENTLY", excluded: false, score: 98 },
  { lat: 40.7, lng: -74.0, category: "food", status: "OPERATIONAL", excluded: false, score: 99 },
  { lat: null, lng: -82.0, category: "food", status: "OPERATIONAL", excluded: false, score: 90 },
];
const payload = buildHiwPayload(rows);
ok(payload.total === 3, `only live Florida rows count (got ${payload.total})`);
ok(payload.removedCount === 2, `closed and excluded rows are the removed set (got ${payload.removedCount})`);
ok(payload.cells.length === 5, `three Tampa rows share one cell (got ${payload.cells.length / 5} cells)`);
const [, , n, cat, score] = payload.cells;
ok(n === 3 && cat === 0 && score === 95, `a cell keeps its count, main kind and best score (got n=${n} cat=${cat} score=${score})`);
ok(payload.removed.length === 4, "two removed cells (one per closed or excluded row here)");
const json = JSON.parse(JSON.stringify(payload));
const decoded = decodeHiwPayload(json);
ok(decoded && decoded.cells.length === 1 && decoded.removed.length === 2 && decoded.total === 3, "the payload survives JSON and decodes");
ok(decodeHiwPayload({ ...json, v: 99 }) === null, "an unknown version decodes to nothing (the page keeps its poster)");
ok(decodeHiwPayload({ ...json, cells: [1, 2, 3] }) === null, "a malformed cell list decodes to nothing");
ok(decodeHiwPayload({ ...json, cells: [1, 2, 3, 42, 90] }) === null, "an unknown kind decodes to nothing");
ok(buildHiwPayload([]).total === 0 && buildHiwPayload(null).cells.length === 0, "no rows, no dots");
ok(!JSON.stringify(payload).match(/place_id|name|address/), "no ids, names or addresses on the wire");

// ── 2. Plan stops and pillars ────────────────────────────────────────────────
const at = (dLng, dLat, catIdx, s) => {
  const lng = HIW_FOCUS.lng + dLng, lat = HIW_FOCUS.lat + dLat;
  return { lng, lat, cat: catIdx, score: s, n: 5, ...projectLngLat(lng, lat) };
};
const near = [at(0.05, 0, 1, 96), at(0.1, 0.05, 1, 92), at(-0.1, 0, 0, 94), at(0, -0.2, 5, 93), at(0.02, 0.02, 2, 99)];
const stops = pickPlanStops(near);
ok(stops.length === 3 && stops[0].cell.cat === 1 && stops[0].cell.score === 96, "morning is the best things-to-do cell");
ok(stops[1].cell.cat === 0 && stops[2].cell.cat === 5 && stops[2].label === "Sunset", "lunch is food and sunset is a beach");
ok(pickPlanStops([at(3, 3, 1, 99), at(3, 3, 0, 99), at(3, 3, 5, 99)]).length === 0, "cells far from the focus are never used");
ok(pickPlanStops([at(0, 0, 1, 99), at(0.1, 0, 1, 98)]).length === 0, "missing kinds draw no route at all");
ok(pickPlanStops([at(0, 0, 1, 99), at(0.1, 0, 0, 98), at(0.2, 0, 2, 90)])[2].label === "Night out", "no beach falls back to nightlife, honestly labelled");
ok(pillarHeight(null) === 0 && pillarHeight(89) === 0 && pillarHeight(90) > 0, "only scores of 90 and up rise");
ok(pillarHeight(98) > pillarHeight(94) && pillarHeight(100) === pillarHeight(98), "higher scores stand taller, capped");

// ── 2b. The coastline ────────────────────────────────────────────────────────
const rings = floridaRings();
ok(rings.length === FLORIDA_RINGS.length && rings.length >= 10 && rings[0].length > 400, "mainland plus islands, detailed enough to zoom");
ok(rings.every((r) => r.every(([lng, lat]) => lat >= 24.4 && lat <= 31.1 && lng >= -87.7 && lng <= -79.8)), "every coastline point is inside Florida's box");
ok(HIW_CATEGORIES.length === 6 && new Set(HIW_CATEGORIES.map((c) => c.color)).size === 6, "six kinds, six distinct colors");
ok(new Set(HIW_CATEGORIES.map((_, i) => hiwLightColor(i))).size === 6 && HIW_CATEGORIES.every((_, i) => /^#[0-9a-f]{6}$/.test(hiwLightColor(i))), "six distinct night light colors, valid hex");

// ── 3. The picture layer ─────────────────────────────────────────────────────
function walk(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(join(ROOT, p)).isDirectory()) walk(p, out);
    else if (/\.(m?js|jsx|ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}
const sources = [...walk("app"), ...walk("lib")];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const HIW_DIR = join("app", "how-it-works");
const hiwFiles = sources.filter((p) => p.startsWith(HIW_DIR));
const threeOnPage = hiwFiles.filter((p) => /from\s+["']three(?:\/[^"']*)?["']|import\(\s*["']three/.test(strip(read(p))));
ok(hiwFiles.length > 0 && threeOnPage.length === 0, `no three.js on /how-it-works (found: ${threeOnPage.join(", ") || "none"}; ${hiwFiles.length} files scanned)`);
const nightImporters = sources.filter((p) => /hiwNight/.test(strip(read(p))) && !p.endsWith("hiwNight.js"));
ok(nightImporters.length === 1 && nightImporters[0] === join(HIW_DIR, "CinematicStage.js"), `only the stage reaches the night map (found: ${nightImporters.join(", ") || "none"})`);
const stage = strip(read("app/how-it-works/CinematicStage.js"));
ok(/import\(\s*["']\.\/hiwNight\.js["']\s*\)/.test(stage) && !/^\s*import[^(]*hiwNight/m.test(stage), "the stage loads the night map with a dynamic import(), never a static one");
ok(/whenIdle\(/.test(stage) && /prefers-reduced-motion/.test(stage) && /saveData/.test(stage), "the picture waits for idle and respects reduced motion and Save-Data");
// Words belong to the scene (owner report 2026-12-26: a headline showed over the wrong film).
ok(/showWords\(-1\)/.test(stage) && /FADE_MS/.test(stage) && /SETTLE_MS/.test(stage), "changing scene hides the old words first; new words wait for the fade and a resting scroll");
const css = read("app/how-it-works/cinematic.module.css");
ok(/\.stage\[data-js="1"\] \.card \{[^}]*opacity: 0/.test(css) && /data-shown="1"\] \.card/.test(css) && /:focus-within \.card/.test(css), "words show only for the settled scene, always without JS, always when focused");
ok(/\.credit \{[^}]*background: rgba\(8, 8, 10, 0\.6\d\)/.test(css), "the AI label sits on its own dark backing");
ok(/prefers-reduced-motion: reduce/.test(css) && /\.grain \{\s*animation: none/.test(css), "reduced motion stops the grain and the push in");
const night = strip(read("app/how-it-works/hiwNight.js"));
ok(!/Math\.random/.test(night), "the night map adds no random or decorative lights");

// ── 4. The page itself ───────────────────────────────────────────────────────
const page = read("app/how-it-works/page.js");
ok(/export const metadata/.test(page) && /canonical: `\$\{SITE_URL\}\$\{PATH\}`/.test(page) && /application\/ld\+json/.test(page), "metadata, canonical and JSON-LD ship with the page");
ok((page.match(/<h1[\s>]/g) || []).length === 1, "exactly one h1");
ok((page.match(/kicker: "/g) || []).length === 6, "six chapters");
ok(/href: "\/plan-my-day"/.test(page) && /href: "\/group-plans\/new"/.test(page) && /href="\/how-wayfind-ranks"/.test(page), "the chapters lead somewhere real");
ok(!/<img[\s>]/.test(page), "no photo slots on the page (nothing can render blank)");
const words = page.replace(/[^\n]*\/\/[^\n]*/g, "");
ok(!/—|–| - /.test(words.replace(/className=\{[^}]*\}/g, "")), "no dashes in the page copy");
ok(read("app/layout.js").includes('<a href="/how-it-works">How Wayfind works</a>'), "footer links the page");
ok(read("app/components/EditorialTrustBlock.js").includes('href: "/how-it-works"'), "the trust block links the page");
ok(read("app/sitemap.js").includes('"/how-it-works"'), "the sitemap lists the page");
const route = read("app/api/how-it-works/places/route.js");
ok(/s-maxage=86400/.test(route) && /no-store/.test(route), "the data route is CDN cached when good and never caches a failure");
ok(!/select\([^)]*\bname\b/.test(route), "the data route never selects place names");

// The Florida show films (Dec 26, 2026): every film the page lists exists in
// public/, in both web sizes plus a still frame, and stays light enough for
// phones (a film streams only when its beat is one step away).
{
  const page = read(join("app", "how-it-works", "page.js"));
  const m = page.match(/const FILMS = \[([^\]]*)\]/);
  const keys = m ? [...m[1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]) : [];
  ok(keys.length === 6, `page lists the six Florida films (found ${keys.length})`);
  for (const key of keys) {
    for (const [suffix, max] of [["-1080.mp4", 3.5e6], ["-720.mp4", 1.5e6], ["-poster.jpg", 2.0e5]]) {
      const p = join(ROOT, "public", "how-it-works", "films", key + suffix);
      let size = -1;
      try { size = statSync(p).size; } catch {}
      ok(size > 0 && size <= max, `film ${key}${suffix} exists and is at most ${max / 1e6} MB (found ${size < 0 ? "missing" : (size / 1e6).toFixed(2) + " MB"})`);
    }
  }
}

if (fails.length) {
  console.error(`test-how-it-works: ${fails.length} failed, ${pass} passed`);
  for (const f of fails) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-how-it-works: ${pass} checks passed (${hiwFiles.length} page files scanned for three.js)`);
