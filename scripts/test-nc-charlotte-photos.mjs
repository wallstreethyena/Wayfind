#!/usr/bin/env node
// North Carolina trip cards and Charlotte bar cards either have a local photo
// or a written reason. The arboretum lights file is reused, not copied.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { greenvilleTrips, charlotteHolidayStops } from "../lib/greenvilleTrips.js";
import { tripPhoto, GREENVILLE_TRIP_PHOTO_SKIPS } from "../lib/greenvilleTripPhotos.js";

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
  const bytes = statSync(file).size;
  assert.ok(bytes > 10000 && bytes <= 200000, file + " " + bytes);
  const dim = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", file], { encoding: "utf8" }).trim();
  assert.ok(Number(dim.split(",")[0]) >= 1000, file + " " + dim);
}
const page = readFileSync(new URL("../app/greenville-sc/page.js", import.meta.url), "utf8");
assert.match(page, /tripPhoto\(pick\.id\)/);
assert.equal(tripPhoto("winter-lights").src, "/greenville/arboretum-winter-lights.webp");
console.log("test-nc-charlotte-photos: OK", photos, "photos,", cards.length - photos, "skips");
