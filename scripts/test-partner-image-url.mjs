#!/usr/bin/env node
// Locks the global partner thumbnail upgrade: tiny square Viator / Tripadvisor
// splice URLs and cropped dynamic CDN thumbs become a sharp landscape size.
import assert from "node:assert/strict";
import { upgradePartnerImageUrl } from "../lib/partnerImageUrl.js";
import { readFileSync } from "node:fs";
import { cachedExperienceCard, viatorImage, viatorProductCard } from "../lib/viatorProductCard.js";

const small = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-400x400/13/f0/5a/8a.jpg";
const wide = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/13/f0/5a/8a.jpg";
const tiny = "https://media.tacdn.com/media/attractions-splice-spp-210x118/13/a6/6b/a2.jpg";
assert.equal(upgradePartnerImageUrl(small), wide);
assert.equal(upgradePartnerImageUrl(wide), wide);
assert.equal(upgradePartnerImageUrl(tiny), "https://media.tacdn.com/media/attractions-splice-spp-720x480/13/a6/6b/a2.jpg");
assert.equal(upgradePartnerImageUrl("/place-photos/x.jpg"), "/place-photos/x.jpg");
assert.equal(upgradePartnerImageUrl(""), "");
assert.equal(upgradePartnerImageUrl(null), null);

const dynamic = "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/35/0b/92/02/caption.jpg?w=400&h=400&s=1";
const upgraded = upgradePartnerImageUrl(dynamic);
assert.match(upgraded, /[?&]w=1280(?:&|$)/);
assert.doesNotMatch(upgraded, /[?&]h=/);

assert.equal(
  cachedExperienceCard({ product_code: "294808P1", image: small, duration_min: 90 }).image,
  wide,
  "cached experience cards upgrade a stored 400 by 400 thumbnail",
);

const live = viatorProductCard({
  productCode: "454941P1",
  status: "ACTIVE",
  title: "Sunset Kayak",
  images: [{ variants: [
    { width: 200, url: "https://images.example.test/small.jpg" },
    { width: 400, url: small },
    { width: 1600, url: "https://images.example.test/sharp.jpg" },
  ] }],
  reviews: { combinedAverageRating: 4.9, totalReviews: 120 },
  duration: { fixedDurationInMinutes: 120 },
});
assert.equal(live.image, "https://images.example.test/sharp.jpg", "live product art prefers the largest variant");
assert.equal(viatorImage({ images: [{ variants: [{ width: 400, url: small }] }] }), wide);

for (const file of ["lib/halloweenTours.js", "lib/valentines.js"]) {
  const src = readFileSync(file, "utf8");
  assert.match(src, /VIATOR_IMAGE_PREFIX_720|attractions-splice-spp-720x480/, file + " uses the shared 720 landscape prefix");
  assert.doesNotMatch(src, /attractions-splice-spp-400x400/, file + " no longer hardcodes the square thumbnail");
}

console.log("test-partner-image-url: OK");
