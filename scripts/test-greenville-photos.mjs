#!/usr/bin/env node
// Every Greenville card that can render either has a verified local photo
// (cover first, 1000px wide or more, 200KB or less) or a written reason it
// does not. Greenville, NC is not a market on this site.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { GREENVILLE_PLACES, GREENVILLE_CHRISTMAS } from "../lib/greenvilleMarket.js";
import { GREENVILLE_PHOTOS, GREENVILLE_PHOTO_SKIPS, greenvillePhotos } from "../lib/greenvillePhotos.js";

const ids = [...GREENVILLE_PLACES, ...GREENVILLE_CHRISTMAS].map((p) => p.id);
const seen = new Set();
for (const id of ids) {
  const photos = greenvillePhotos(id);
  const skip = GREENVILLE_PHOTO_SKIPS[id];
  assert.equal(photos.length > 0, !skip, id + " must have photos or one skip reason");
  if (skip) {
    assert.equal(typeof skip, "string");
    assert.ok(skip.length > 20, id);
    continue;
  }
  photos.forEach((photo) => {
    assert.ok(photo.src.startsWith("/place-photos/batch-2026-12-14-greenville/" + id + "/"), photo.src);
    assert.equal(seen.has(photo.src), false, "duplicate " + photo.src);
    seen.add(photo.src);
    const file = "public" + photo.src;
    const bytes = statSync(file).size;
    assert.ok(bytes > 20000 && bytes <= 200000, file + " " + bytes);
    const dim = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file], { encoding: "utf8" }).trim();
    const width = Number(dim.split(",")[0]);
    assert.ok(width >= 1000 && width <= 1280, file + " " + dim);
    assert.equal(photos[0].src.endsWith("/01.jpg"), true, id);
    for (const text of [photo.credit, photo.license].filter(Boolean)) {
      assert.equal(text.includes("-"), false, text);
      assert.equal(text.includes("@"), false, text);
    }
    assert.ok(/^https:\/\//.test(photo.href), photo.href);
  });
}
for (const key of Object.keys(GREENVILLE_PHOTOS)) assert.ok(ids.includes(key), key);
for (const key of Object.keys(GREENVILLE_PHOTO_SKIPS)) assert.ok(ids.includes(key), key);
assert.equal(ids.length, Object.keys(GREENVILLE_PHOTOS).length + Object.keys(GREENVILLE_PHOTO_SKIPS).length);

const picks = readFileSync(new URL("../app/components/GreenvilleHomePicks.js", import.meta.url), "utf8");
assert.match(picks, /photo=\{cover \? optimizeLocalPhotoSrc\(cover\.src, \{ width: 384, quality: 60 \}\) : undefined\}/);
assert.match(picks, /photoFallback=\{cover \? cover\.src : undefined\}/);
assert.match(picks, /photoSlides=\{slides\.length > 1 \? slides : undefined\}/);
assert.match(picks, /eagerMedia=\{index < 2\}/);
const slidesJs = readFileSync(new URL("../app/components/CardPhotoSlides.js", import.meta.url), "utf8");
assert.match(slidesJs, /optimizeLocalPhotoSrc\(item\.src, page \? \{ width: 828, quality: 60 \} : \{ width: 384, quality: 60 \}\)/);
assert.match(slidesJs, /loading=\{eager && i === 0 \? "eager" : "lazy"\}/);
const rail = readFileSync(new URL("../app/components/RailCard.js", import.meta.url), "utf8");
assert.match(rail, /<CardPhotoSlides slides=\{slideList\} name=\{title\} layout="card" eager=\{eagerMedia\} \/>/);
assert.equal(slidesJs.includes("src={item.src}"), false);
const page = readFileSync(new URL("../app/greenville-sc/page.js", import.meta.url), "utf8");
assert.match(page, /<CardPhotoSlides slides=\{slides\} name=\{pick\.name\} layout="page" \/>/);
assert.equal(JSON.stringify(GREENVILLE_PHOTOS).includes("photo_url"), false);
assert.equal(greenvillePhotos("greenville-nc").length, 0);

const filled = Object.keys(GREENVILLE_PHOTOS).length;
const count = Object.values(GREENVILLE_PHOTOS).reduce((n, list) => n + list.length, 0);
console.log("test-greenville-photos: OK", filled, "cards,", count, "photos, skips", Object.keys(GREENVILLE_PHOTO_SKIPS).length);
