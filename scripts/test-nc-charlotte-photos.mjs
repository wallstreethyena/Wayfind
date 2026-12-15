#!/usr/bin/env node
// North Carolina trip cards and Charlotte bar cards either have a local photo
// or a written reason. The arboretum lights file is reused, not copied.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { greenvilleTrips, charlotteHolidayStops } from "../lib/greenvilleTrips.js";
import { tripPhoto, GREENVILLE_TRIP_PHOTO_SKIPS } from "../lib/greenvilleTripPhotos.js";

// Header read, not ffprobe. The guard runner does not have ffprobe.
function imageSize(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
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
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const fourcc = buf.toString("ascii", 12, 16);
    if (fourcc === "VP8X") return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
    if (fourcc === "VP8 ") return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (fourcc === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

const today = "2026-12-15";
const cards = [...greenvilleTrips(today), ...charlotteHolidayStops(today)];
assert.ok(cards.length >= 16, "expected the NC trips and Charlotte bars, got " + cards.length);
let photos = 0;
for (const card of cards) {
  const shot = tripPhoto(card.id);
  const skip = GREENVILLE_TRIP_PHOTO_SKIPS[card.id];
  assert.equal(!!shot, !skip, card.id);
  if (!shot) {
    assert.ok(skip.length > 20, card.id);
    continue;
  }
  photos += 1;
  assert.ok(shot.src.startsWith("/greenville/"), shot.src);
  const file = "public" + shot.src;
  const buf = readFileSync(file);
  assert.ok(buf.length > 10000 && buf.length <= 200000, file + " " + buf.length);
  const dim = imageSize(buf);
  assert.ok(dim && dim.w >= 1000, file + " " + JSON.stringify(dim));
  assert.equal(shot.width, dim.w, file);
  assert.equal(shot.height, dim.h, file);
  assert.equal(statSync(file).size, buf.length);
}
const page = readFileSync(new URL("../app/greenville-sc/page.js", import.meta.url), "utf8");
assert.match(page, /tripPhoto\(pick\.id\)/);
assert.equal(tripPhoto("winter-lights").src, "/greenville/arboretum-winter-lights.webp");
console.log("test-nc-charlotte-photos: OK", photos, "photos,", cards.length - photos, "skips");
