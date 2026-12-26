#!/usr/bin/env node
// Every Greenville card that can render either has a verified local photo
// (cover first, 1000px wide or more, 200KB or less) or a written reason it
// does not. Greenville, NC is not a market on this site.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { placeholderSignals } from "./lib/improvementLoop.mjs";
import { eventPlaceholder } from "../lib/eventPlaceholder.js";

// Header read, not ffprobe. The guard runner does not have ffprobe.
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 8 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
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
    assert.ok(photo.src.startsWith("/place-photos/batch-2026-12-14-greenville/"), photo.src);
    seen.add(photo.src);
    const file = "public" + photo.src;
    const buf = readFileSync(file);
    assert.ok(buf.length > 20000 && buf.length <= 200000, file + " " + buf.length);
    assert.equal(statSync(file).size, buf.length);
    const dim = jpegSize(buf);
    assert.ok(dim && dim.w >= 1000 && dim.w <= 1280, file + " " + JSON.stringify(dim));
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
assert.match(picks, /photo=\{cover \? optimizeLocalPhotoSrc\(cover\.src, \{ width: 1200, quality: 75 \}\) : undefined\}/);
assert.match(picks, /placeholder=\{cover \? null : eventPlaceholder\(/);
assert.equal(picks.includes("wf-place-card-monogram"), false, "Greenville picks do not draw initials in this file");
const tile = eventPlaceholder("community", { name: "Blues Boulevard Jazz" });
assert.ok(tile && tile.label, "POSITIVE CONTROL: a missing photo gets a designed tile");
const tileHtml = `<div class="wf-place-card-monogram wf-event-placeholder" data-artwork="illustration">${tile.label}</div>`;
assert.equal(placeholderSignals(`<div class="wf-place-card-monogram">BB</div>`).count, 1, "POSITIVE CONTROL: initials still count as a placeholder");
assert.equal(placeholderSignals(tileHtml).count, 0, "an intentional non-photo tile is not an initials placeholder");
assert.match(picks, /photoFallback=\{cover \? cover\.src : undefined\}/);
assert.match(picks, /photoSlides=\{slides\.length > 1 \? slides : undefined\}/);
assert.match(picks, /eagerMedia=\{index < 2\}/);
const slidesJs = readFileSync(new URL("../app/components/CardPhotoSlides.js", import.meta.url), "utf8");
assert.match(slidesJs, /optimizeLocalPhotoSrc\(item\.src, page \? \{ width: 1200, quality: 75 \} : \{ width: 1200, quality: 75 \}\)/);
assert.match(slidesJs, /loading=\{eager && i === 0 \? "eager" : "lazy"\}/);
const rail = readFileSync(new URL("../app/components/RailCard.js", import.meta.url), "utf8");
assert.match(rail, /<CardPhotoSlides slides=\{slideList\} name=\{title\} layout="card" eager=\{eagerMedia\} \/>/);
assert.equal(slidesJs.includes("src={item.src}"), false);
const page = readFileSync(new URL("../app/greenville-sc/page.js", import.meta.url), "utf8");
assert.match(page, /<GreenvilleRails sections=\{sections\} \/>/);
assert.match(picks, /export function GreenvilleRails/);
assert.equal(JSON.stringify(GREENVILLE_PHOTOS).includes("photo_url"), false);
assert.equal(greenvillePhotos("greenville-nc").length, 0);

const filled = Object.keys(GREENVILLE_PHOTOS).length;
const count = Object.values(GREENVILLE_PHOTOS).reduce((n, list) => n + list.length, 0);
console.log("test-greenville-photos: OK", filled, "cards,", count, "photos, skips", Object.keys(GREENVILLE_PHOTO_SKIPS).length);
