// scripts/check-guide-cover-photos.mjs — Local Guide cover photo quality and integrity.
//
// Owner, 2026-11-30: Local Guide rail cards showed an empty Apollo Beach shoreline
// for the manatee guide, a convention center wall for Gasparilla, portrait and
// undersized photos floating in landscape slots, and the same photograph on
// several guides at once. This guard keeps every guide cover honest:
//
//   1. the cover file the card renders exists on disk and is tracked by git;
//   2. it is at least MIN_WIDTH pixels wide natively and landscape
//      (MIN_RATIO <= width/height <= MAX_RATIO), so it can fill the card slot;
//   3. no two CURRENT guides share a cover: not the same file, not the same
//      source page, and not a visually identical copy (perceptual dHash);
//   4. the credit shown over the photo is a plain name with no dashes.
//
// The only exceptions live in ALLOW below, each with a reason, and the guard
// fails when an exception is stale (the guide is fixed, gone or past), so the
// list can only shrink. Negative controls prove each rule still bites.
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import sizeOf from "next/dist/compiled/image-size/index.js";
import { GUIDES } from "../lib/guides.js";
import { currentGuides, isGuidePast } from "../lib/guideLifecycle.js";
import { guideCardPhoto } from "../lib/guideCardPhoto.js";
import { GUIDE_HERO_ART } from "../lib/guideHero.js";

const MIN_WIDTH = 1000;
const MIN_RATIO = 1.2;
const MAX_RATIO = 2.4;
// 256 bit difference hash. Measured 2026-11-30 on the current covers: the same
// photo resized, re-encoded at JPEG q50 or trimmed by 20px differs by 0 to 40
// bits, while the closest two genuinely different covers differ by 71.
const DHASH_MAX_DISTANCE = 48;
const DASH = /[-\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;

// slug -> { rule, reason }. Keep this list short; every entry must still be needed.
const ALLOW = {
  "angell-phelps-chocolate-daytona-beach": {
    rule: "resolution",
    reason: "No rights clean photo of the Angell & Phelps factory at 1000px or more exists on Wikimedia Commons, and the photographer's Flickr original is not downloadable. The reviewed 800x533 Flickr rendition stays until one is licensed.",
  },
};

let checks = 0;
const fails = [];
function check(cond, msg) { checks++; if (!cond) fails.push(msg); }

export function dims(file) {
  const d = sizeOf(fs.readFileSync(file));
  return { width: d.width, height: d.height };
}
export function sizeProblems({ width, height }) {
  const out = [];
  if (!(width >= MIN_WIDTH)) out.push(`only ${width}px wide (minimum ${MIN_WIDTH})`);
  const r = width / height;
  if (!(r >= MIN_RATIO && r <= MAX_RATIO)) out.push(`aspect ${width}x${height} is not landscape between ${MIN_RATIO} and ${MAX_RATIO}`);
  return out;
}
export function creditProblems(credit) {
  if (typeof credit !== "string" || !credit.trim()) return ["has no credit"];
  return DASH.test(credit) ? [`credit ${JSON.stringify(credit)} contains a dash`] : [];
}
export async function dhash(input) {
  // Box average a 68x64 greyscale thumbnail into 17x16 cells, then compare each
  // cell with its right neighbour. Averaging keeps resampling noise out.
  const W = 68, H = 64;
  const px = await sharp(input).rotate().greyscale().resize(W, H, { fit: "fill", kernel: "linear" }).raw().toBuffer();
  const cell = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) {
    let t = 0;
    for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) t += px[(y * 4 + dy) * W + x * 4 + dx];
    cell.push(t);
  }
  let bits = 0n;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) bits = (bits << 1n) | (cell[y * 17 + x] > cell[y * 17 + x + 1] ? 1n : 0n);
  return bits;
}
export function hamming(a, b) { let v = a ^ b, n = 0; while (v) { n += Number(v & 1n); v >>= 1n; } return n; }
export function duplicateGroups(rows, key) {
  const by = new Map();
  for (const r of rows) { const k = key(r); if (!k) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(r.slug); }
  return [...by.entries()].filter(([, s]) => s.length > 1);
}

const tracked = new Set(execFileSync("git", ["ls-files", "public/guides"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim().split("\n"));
const current = new Set(Object.keys(currentGuides(GUIDES)));
const live = Object.entries(GUIDES).filter(([, g]) => !isGuidePast(g)).map(([slug, g]) => ({ slug, g }));
const used = new Set();
const rows = [];
for (const { slug, g } of live) {
  const art = guideCardPhoto({ ...g, slug });
  if (!art.src || !art.src.startsWith("/guides/")) continue; // owned place photo or monogram: not a guide cover
  const file = "public" + art.src;
  check(fs.existsSync(file), `${slug}: cover ${art.src} is missing on disk`);
  check(tracked.has(file), `${slug}: cover ${art.src} is not tracked by git`);
  if (!fs.existsSync(file)) continue;
  const d = dims(file);
  const allow = ALLOW[slug];
  const sp = sizeProblems(d);
  if (allow && allow.rule === "resolution") {
    used.add(slug);
    check(sp.length > 0, `${slug}: ALLOW entry is stale, the cover now passes; delete it`);
  } else {
    for (const p of sp) check(false, `${slug}: cover ${art.src} ${p}`);
  }
  for (const p of creditProblems(art.credit)) check(false, `${slug}: cover ${art.src} ${p}`);
  const record = GUIDE_HERO_ART[slug];
  if (record && art.rung === "hero") for (const p of creditProblems(record.credit)) check(false, `${slug}: hero record ${p}`);
  rows.push({ slug, src: art.src, href: art.creditHref || "", file, current: current.has(slug), hash: await dhash(file) });
}
for (const slug of Object.keys(ALLOW)) check(used.has(slug), `${slug}: ALLOW entry is stale, the guide is gone, past or has no guide cover; delete it`);

const cur = rows.filter((r) => r.current);
for (const [src, slugs] of duplicateGroups(cur, (r) => r.src)) check(false, `the same cover ${src} is on current guides ${slugs.join(", ")}`);
for (const [href, slugs] of duplicateGroups(cur, (r) => r.href)) check(false, `covers from the same source ${href} are on current guides ${slugs.join(", ")}`);
for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) {
  if (cur[i].src === cur[j].src) continue;
  const dist = hamming(cur[i].hash, cur[j].hash);
  check(dist > DHASH_MAX_DISTANCE, `${cur[i].slug} and ${cur[j].slug} show visually identical covers (dHash distance ${dist}): ${cur[i].src}, ${cur[j].src}`);
}

// Negative controls: every rule must still reject a known bad case.
assert.ok(sizeProblems({ width: 800, height: 533 }).length, "red proof: 800px wide must fail");
assert.ok(sizeProblems({ width: 1200, height: 1600 }).length, "red proof: portrait must fail");
assert.ok(sizeProblems({ width: 3000, height: 1000 }).length, "red proof: a 3:1 strip must fail");
assert.deepEqual(sizeProblems({ width: 1280, height: 853 }), [], "green proof: 1280x853 passes");
for (const bad of ["Jane Doe - Flickr", "Jane Doe \u2013 Flickr", "Jane Doe \u2014 Flickr", "", undefined]) assert.ok(creditProblems(bad).length, "red proof: credit " + JSON.stringify(bad));
assert.deepEqual(creditProblems("David Hinkel / U.S. Fish and Wildlife Service"), [], "green proof: a slash credit passes");
assert.equal(duplicateGroups([{ slug: "a", src: "/x" }, { slug: "b", src: "/x" }, { slug: "c", src: "/y" }], (r) => r.src).length, 1, "red proof: shared src is found");
for (const r of cur.slice(0, 8)) {
  const meta = await sharp(r.file).metadata();
  const resized = await sharp(r.file).resize(640).jpeg({ quality: 50 }).toBuffer();
  const trimmed = await sharp(r.file).extract({ left: 0, top: 0, width: meta.width - 20, height: meta.height - 10 }).toBuffer();
  assert.ok(hamming(r.hash, await dhash(resized)) <= DHASH_MAX_DISTANCE, "red proof: a resized re-encode of " + r.src + " must be caught");
  assert.ok(hamming(r.hash, await dhash(trimmed)) <= DHASH_MAX_DISTANCE, "red proof: a trimmed copy of " + r.src + " must be caught");
  checks += 2;
}
checks += 8;

if (fails.length) {
  console.error(`check-guide-cover-photos FAILED (${fails.length}):\n - ` + fails.join("\n - "));
  process.exit(1);
}
console.log(`check-guide-cover-photos: OK — ${checks} assertions; ${rows.length} guide covers on ${live.length} live guides (${cur.length} current) are on disk, tracked, at least ${MIN_WIDTH}px, landscape, credited without dashes and unique; ${Object.keys(ALLOW).length} documented exception(s); negative controls pass.`);
