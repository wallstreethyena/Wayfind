#!/usr/bin/env node
// North Carolina road trip cards on /greenville-sc either carry a real,
// licensed photo of that exact place, hosted by Wayfind, or a written reason
// for the clean no-photo tile. A credit alone is not a license (owner rule),
// so an organizer-site photo never lands here. Sweep 5a, 2026-12-29.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { greenvilleTrips } from "../lib/greenvilleTrips.js";
import { GREENVILLE_TRIP_PHOTOS, GREENVILLE_TRIP_PHOTO_SKIPS, greenvilleTripPhotos } from "../lib/greenvilleTripPhotos.js";

const ALLOWED_LICENSE = /^(?:Unsplash License|CC BY(?:-SA)? \d\.\d|CC0|Public domain)$/;
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

const trips = greenvilleTrips("2026-12-13");
ok(trips.length >= 9, "expected the live NC trips, got " + trips.length);
let photos = 0;
for (const trip of trips) {
  const slides = greenvilleTripPhotos(trip.id);
  const skip = GREENVILLE_TRIP_PHOTO_SKIPS[trip.id];
  ok(!!slides.length !== !!skip, trip.id + ": exactly one of a photo or a skip reason");
  if (!slides.length) { ok(skip.length > 20, trip.id + ": skip reason is written out"); continue; }
  for (const slide of slides) {
    photos++;
    ok(slide.src.startsWith("/greenville/"), slide.src + ": self hosted under public/greenville");
    const buf = readFileSync(new URL("../public" + slide.src, import.meta.url));
    ok(buf.length > 10000 && buf.length <= 250000, slide.src + " size " + buf.length);
    ok(buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP", slide.src + " is WebP");
    ok(slide.credit && slide.credit.length > 3, slide.src + ": credit");
    ok(ALLOWED_LICENSE.test(slide.license), slide.src + ": license " + slide.license);
    ok(/^https:\/\/(?:unsplash\.com|commons\.wikimedia\.org)\//.test(slide.href), slide.src + ": credit links to the license source");
  }
}
// No photo for a trip that is not live, and none for a retired trip id.
const liveIds = new Set(greenvilleTrips("2026-11-27").map((t) => t.id));
for (const id of Object.keys(GREENVILLE_TRIP_PHOTOS)) ok(liveIds.has(id), id + ": photo for a trip that exists");
for (const id of Object.keys(GREENVILLE_TRIP_PHOTO_SKIPS)) ok(liveIds.has(id), id + ": skip for a trip that exists");
// Organizer and travel-blog hosts are never a photo source here.
const src = readFileSync(new URL("../lib/greenvilleTripPhotos.js", import.meta.url), "utf8");
const FOREIGN_SOURCE = /href:\s*"https:\/\/(?!unsplash\.com|commons\.wikimedia\.org)/;
// Positive control: the probe does catch an organizer-site source.
ok(FOREIGN_SOURCE.test('href: "https://tweetsie.com/special-events/tweetsie-christmas"'), "probe catches an organizer source");
ok(!FOREIGN_SOURCE.test(src), "only Unsplash or Wikimedia Commons sources");
ok(greenvilleTripPhotos("trip-winter-lights")[0].src === "/greenville/arboretum-winter-lights.webp", "trip- prefix resolves");
console.log("test-greenville-trip-photos: OK", checks, "checks,", photos, "photos,", trips.length - photos, "no-photo tiles");
