#!/usr/bin/env node
// scripts/test-photo-gallery-cover-lane.mjs: /api/photo?place= serves the
// place's own credited signals.photos cover when it has no photo_url and no
// active wf_place_photo row, BEFORE any Google step, with the matching
// photo_gallery credit. Stock, googleapis, Google hosted and Commons hotlink
// URLs are refused exactly as the Today rails refuse them (isPlaceOwnedPhotoUrl).
// Hermetic: every dependency of resolvePlacePhoto is injected; no network.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolvePlacePhoto, galleryCoverFromRow } from "../lib/placePhotoServe.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-photo-gallery-cover-lane: FAIL: " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const PID = "ChIJ3ZX1ojHhwogRax2BPnPZt8M";
const A = "https://www.gowayfind.com/place-photos/batch-2026-11-23-places-c/" + PID + "/cc_a.jpg";
const B = "https://www.gowayfind.com/place-photos/batch-2026-11-23-places-c/" + PID + "/cc_b.jpg";
const galleryRow = (photos, extra = {}) => ({
  place_id: PID,
  signals: {
    photos,
    photo_gallery: [
      { url: A, attribution_text: "Photo: Venue A", attribution_url: "https://venue.example/a", license: "Courtesy of venue" },
      { url: B, attribution_text: "Photo: Venue B" },
    ],
    ...extra,
  },
});

function deps(row, counters) {
  return {
    async inventoryGet() { return row; },
    async probeUri() { counters.probe++; return null; },
    async fetchOwnedUri() { counters.google++; return null; },
    fetchImpl: async () => { counters.google++; throw new Error("no network"); },
    photoStore: { read: async () => { counters.store++; return null; }, claim: async () => null, save: async () => null, fail: async () => null },
    breakerOpen: async () => null,
    tripBreaker: async () => {},
  };
}
const input = (extra = {}) => ({ place: PID, w: 640, googleSurface: true, storedSurface: true, retainGoogle: true, serverKey: "k", authorizeSpend: async () => ({ ok: true }), ...extra });

{
  const c = { probe: 0, google: 0, store: 0 };
  const r = await resolvePlacePhoto(input(), deps(galleryRow([A, B]), c));
  ok(r.type === "redirect" && r.location === A && r.reason === "inventory-gallery", "first credited signals.photos URL is the cover (got " + r.reason + " " + r.location + ")");
  ok(r.credit && r.credit.name === "Photo: Venue A" && r.credit.uri === "https://venue.example/a", "credit comes from the matching photo_gallery entry");
  ok(c.google === 0 && c.store === 0, "no Google step and no stored Google read when the cover serves");
  ok(!/immutable/.test(r.cacheControl), "the gallery cover redirect is not immutable");
}
{
  const c = { probe: 0, google: 0, store: 0 };
  const r = await resolvePlacePhoto(input({ hasFreePhoto: async () => true }), deps(galleryRow([A]), c));
  ok(r.reason !== "inventory-gallery", "an active wf_place_photo row keeps priority over the gallery cover");
}
{
  const c = { probe: 0, google: 0, store: 0 };
  const r = await resolvePlacePhoto(input({ hasFreePhoto: async () => { throw new Error("x"); } }), deps(galleryRow([A]), c));
  ok(r.reason === "inventory-gallery", "a failed free lookup fails soft to the gallery cover");
}
{
  const own = "https://www.gowayfind.com/place-photos/x/own.jpg";
  const r = await resolvePlacePhoto(input(), deps(galleryRow([A], { photo_url: own }), { probe: 0, google: 0, store: 0 }));
  ok(r.reason === "inventory" && r.location === own, "photo_url still wins over signals.photos");
  ok(galleryCoverFromRow(galleryRow([A], { photo_url: "https://images.pexels.com/photos/1/x.jpg" })) === null, "a set but refused photo_url keeps the gallery locked");
}
{
  const refused = [
    "https://images.pexels.com/photos/1/a.jpg",
    "https://places.googleapis.com/v1/places/x/photos/y/media?key=k",
    "https://lh3.googleusercontent.com/p/abc",
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg",
    "/api/photo?place=" + PID,
    "http://insecure.example/a.jpg",
  ];
  for (const u of refused) ok(galleryCoverFromRow(galleryRow([u])) === null, "refused as a cover: " + u);
  const cover = galleryCoverFromRow(galleryRow([refused[0], B]));
  ok(cover && cover.url === B && cover.credit && cover.credit.name === "Photo: Venue B", "a refused first entry falls through to the next owned entry");
  ok(galleryCoverFromRow({ place_id: PID, signals: { photos: [A] } }).credit === null, "a cover without a gallery entry carries no invented credit");
}
{
  const c = { probe: 0, google: 0, store: 0 };
  const r = await resolvePlacePhoto(input({ googleSurface: false, probe: true }), deps(galleryRow([A]), c));
  ok(r.reason === "inventory-gallery" && c.google === 0, "a probe or nospend read gets the free gallery cover");
}
{
  const route = readFileSync(path.join(ROOT, "app/api/photo/route.js"), "utf8");
  ok(/hasFreePhoto:\s*\(\)\s*=>\s*getFreePhoto\(\)/.test(route), "the route hands the resolver its wf_place_photo lookup");
  ok(/result\.reason === "inventory-gallery"[\s\S]{0,200}credit: result\.credit/.test(route), "fmt=json returns the gallery credit with the image");
}
{
  // No-ref cards ask the same place's free rungs by id, never a purchase.
  const src = (f) => readFileSync(path.join(ROOT, f), "utf8");
  ok(/ownedPlacePhotoSrc\(r\.id, 480, true\)/.test(src("app/components/IntentRail.js")), "IntentRail falls back to the no-spend place lane");
  ok(/ownedPlacePhotoSrc\(p\.id, 720, true\)/.test(src("app/components/ExplodingNearby.js")), "ExplodingNearby falls back to the no-spend place lane");
  ok(/landingCardPhotoSrc\(first, \{ noSpend: true \}\)/.test(src("app/components/CreatorFinds.js")), "CreatorFinds reads the row's own photos, then the no-spend place lane");
}
console.log("test-photo-gallery-cover-lane: OK (" + pass + " checks)");
