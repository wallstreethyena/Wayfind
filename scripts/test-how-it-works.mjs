// scripts/test-how-it-works.mjs: locks /how-it-works (owner ask 2026-12-23,
// a premium 3D page explaining how Wayfind works).
//
// 1. The map tells the truth: only live Florida rows become lights, each light
//    is an area, closed or excluded rows become the red "removed" rings only, nothing
//    outside Florida's box is drawn, and the wire format round-trips.
// 2. The day-plan route only uses real cells of the right kinds, and draws
//    nothing when the data cannot fill all three stops.
// 3. three.js stays off every other route: it is imported by exactly one
//    file, and that file is reached only through a dynamic import().
// 4. The page is reachable (footer, trust block, sitemap) and its words stand
//    on their own without the 3D layer.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildHiwPayload,
  decodeHiwPayload,
  pickPlanStops,
  inKeys,
  isTopArea,
  projectLngLat,
  HIW_CATEGORIES,
  HIW_FOCUS,
} from "../lib/howItWorksMap.js";
import { floridaRings, FLORIDA_RINGS } from "../lib/floridaOutline3d.js";
import { MAX_SPEED, needsCut, settle, smoothDamp } from "../app/how-it-works/hiwMotion.js";
import { bakeTerrain } from "../app/how-it-works/hiwTerrain.js";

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

// ── 2. Plan stops and top areas ────────────────────────────────────────────────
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
ok(!isTopArea(null) && !isTopArea({ score: 89 }) && isTopArea({ score: 90 }), "only areas with a high scoring place stay lit");

// ── 2a. Calm motion ──────────────────────────────────────────────────────────
ok([0, 3, 12].every((i) => settle(i) === i) && settle(2.2) === 2 && settle(2.8) === 3 && Math.abs(settle(2.5) - 2.5) < 1e-9, "each beat holds in the middle and travels only between beats");
{
  const cam = { x: 0, v: 0 };
  let fastest = 0, over = false, before = 0;
  for (let i = 0; i < 600; i += 1) {
    smoothDamp(cam, 1, 1 / 60);
    fastest = Math.max(fastest, (cam.x - before) * 60);
    if (cam.x > 1) over = true;
    before = cam.x;
  }
  ok(Math.abs(cam.x - 1) < 1e-3 && !over, "the camera arrives and never overshoots");
  ok(fastest <= MAX_SPEED + 0.01, `the camera keeps its speed limit (peak ${fastest.toFixed(2)})`);
}
ok(needsCut(0, 4) && !needsCut(2, 3), "a far jump cuts; the next scene glides");

// ── 2b. The coastline ────────────────────────────────────────────────────────
const rings = floridaRings();
ok(rings.length === FLORIDA_RINGS.length && rings.length >= 10 && rings[0].length > 400, "mainland plus islands, detailed enough to zoom");
ok(rings.every((r) => r.every(([lng, lat]) => lat >= 24.4 && lat <= 31.1 && lng >= -87.7 && lng <= -79.8)), "every coastline point is inside Florida's box");
ok(inKeys(24.555, -81.795) && inKeys(25.2, -80.4) && !inKeys(25.76, -80.19) && !inKeys(25.8, -80.85), "the Keys sit low; Miami and the Everglades do not");
ok(HIW_CATEGORIES.length === 6 && new Set(HIW_CATEGORIES.map((c) => c.color)).size === 6, "six kinds, six distinct colors");

{
  const pts = rings.map((r) => r.map(([lng, lat]) => { const q = projectLngLat(lng, lat); return [q.x, q.z]; }));
  const { data, size: edge } = bakeTerrain(pts, 128);
  const alphaAt = (lng, lat) => {
    const { x, z } = projectLngLat(lng, lat);
    const col = Math.floor(((x + 42) / 84) * edge), row = Math.floor(((42 - z) / 84) * edge);
    return data[(row * edge + col) * 4 + 3];
  };
  ok(data.length === edge * edge * 4 && alphaAt(-81.4, 28.3) > 200 && alphaAt(-85.5, 27) < 20, "the baked terrain is land at Orlando and open water in the Gulf, right way up");
}

// ── 3. three.js stays on this page ───────────────────────────────────────────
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
const threeImporters = sources.filter((p) => /from\s+["']three(?:\/[^"']*)?["']|import\(\s*["']three/.test(strip(read(p))));
// three.js lives only in the lazily loaded scene chunk: hiwScene.js and the
// Florida show module it imports (hiwShow.js), which nothing else may import.
const SCENE_FILES = [join("app", "how-it-works", "hiwScene.js"), join("app", "how-it-works", "hiwShow.js")];
ok(threeImporters.length > 0 && threeImporters.every((p) => SCENE_FILES.includes(p)), `three.js is imported only by the lazy scene files (found: ${threeImporters.join(", ") || "none"}; ${sources.length} files scanned)`);
const showImporters = sources.filter((p) => /from\s+["']\.\/hiwShow(?:\.js)?["']|hiwShow(?:\.js)?["']\s*\)/.test(strip(read(p))) && !p.endsWith("hiwShow.js"));
ok(showImporters.length === 1 && showImporters[0] === SCENE_FILES[0], `hiwShow.js is imported only by hiwScene.js (found: ${showImporters.join(", ") || "none"})`);
const sceneImporters = sources.filter((p) => /hiwScene/.test(strip(read(p))) && !p.endsWith("hiwScene.js"));
ok(sceneImporters.length === 1 && sceneImporters[0] === join("app", "how-it-works", "HowItWorksStage.js"), `only the stage reaches the scene (found: ${sceneImporters.join(", ")})`);
const stage = strip(read("app/how-it-works/HowItWorksStage.js"));
ok(/import\(\s*["']\.\/hiwScene\.js["']\s*\)/.test(stage) && !/^\s*import[^(]*hiwScene/m.test(stage), "the stage loads the scene with a dynamic import(), never a static one");
ok(/whenIdle\(/.test(stage) && /prefers-reduced-motion/.test(stage) && /saveData/.test(stage), "the 3D layer waits for idle and respects reduced motion and Save-Data");

ok(!/<video[^>]*\bloop\b/.test(stage) && /Pause motion/.test(stage) && /setStill/.test(stage), "films play once and the reader can pause all motion");

// ── 4. The page itself ───────────────────────────────────────────────────────
const page = read("app/how-it-works/page.js");
ok(/export const metadata/.test(page) && /canonical: `\$\{SITE_URL\}\$\{PATH\}`/.test(page) && /application\/ld\+json/.test(page), "metadata, canonical and JSON-LD ship with the page");
ok((page.match(/<h1[\s>]/g) || []).length === 1, "exactly one h1");
ok((page.match(/kicker: "/g) || []).length === 6, "six chapters");
ok(/href: "\/plan-my-day"/.test(page) && /href: "\/group-plans\/new"/.test(page) && /href="\/how-wayfind-ranks"/.test(page), "the chapters lead somewhere real");
ok(!/<img[\s>]/.test(page), "no photo slots on the page (nothing can render blank)");
ok(!/every dot|every point of light|red lights are real places|taller the light/i.test(page.replace(/^\s*\/\/.*$/gm, "")), "no line calls a light a single place");
ok(/Background film: \{FILM_CREDIT\}/.test(page), "the AI label is in the words a screen reader hears, not only on the hidden stage");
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
console.log(`test-how-it-works: ${pass} checks passed (${sources.length} app/lib files scanned for three.js)`);
