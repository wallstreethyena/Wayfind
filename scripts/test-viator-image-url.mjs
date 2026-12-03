#!/usr/bin/env node
// Locks the Viator image upgrade: cached 400 by 400 thumbnails become a 720
// by 480 landscape on the allowed media-cdn host, dynamic CDN URLs ask for
// 1200 by 800, and the ingest picker prefers a sharp landscape variant.
import assert from "node:assert/strict";
import {
  VIATOR_IMAGE_PREFIX_720,
  VIATOR_LANDSCAPE_HEIGHT,
  VIATOR_LANDSCAPE_WIDTH,
  VIATOR_SHARP_HEIGHT,
  VIATOR_SHARP_WIDTH,
  pickViatorImageVariant,
  upgradeViatorImageUrl,
  viatorPhotoMeta,
} from "../lib/viatorImageUrl.js";
import { productToRow } from "../lib/experiencesData.js";
import { cachedExperienceCard, viatorImage } from "../lib/viatorProductCard.js";
import { CHRISTMAS_TOUR_SNAPSHOT, christmasTourRow } from "../lib/christmasTours.js";

let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };

const tiny = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-400x400/17/10/34/55.jpg";
const upgraded = upgradeViatorImageUrl(tiny);
ok(upgraded === "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/17/10/34/55.jpg", "a 400 by 400 splice path upgrades to 720 by 480 on media-cdn: " + upgraded);
ok(upgraded.startsWith(VIATOR_IMAGE_PREFIX_720), "the upgrade prefix is the shared 720 landscape constant");
ok(upgradeViatorImageUrl(upgraded) === upgraded, "an already upgraded 720 path is left alone");
ok(upgradeViatorImageUrl("https://example.com/photo.jpg") === "https://example.com/photo.jpg", "a non Viator URL is left alone");

const dynamic = "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/32/0d/c9/b9/caption.jpg?w=400&h=400&s=1";
const sharp = upgradeViatorImageUrl(dynamic);
ok(sharp === "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/32/0d/c9/b9/caption.jpg?w=1200&h=800&s=1", "a dynamic 400 by 400 URL asks for 1200 by 800: " + sharp);

const meta = viatorPhotoMeta(tiny);
ok(meta.src === upgraded && meta.width === VIATOR_LANDSCAPE_WIDTH && meta.height === VIATOR_LANDSCAPE_HEIGHT, "photo meta for a splice URL is 720 by 480");
const metaSharp = viatorPhotoMeta(dynamic);
ok(metaSharp.src === sharp && metaSharp.width === VIATOR_SHARP_WIDTH && metaSharp.height === VIATOR_SHARP_HEIGHT, "photo meta for a dynamic URL is 1200 by 800");

const variants = [
  { width: 400, url: tiny },
  { width: 720, url: "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/17/10/34/55.jpg" },
  { width: 1200, url: "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/17/10/34/55.jpg?iw=1200" },
];
ok(pickViatorImageVariant([{ variants }]) === variants[2].url, "ingest prefers a 1200 wide variant when one is present");
ok(pickViatorImageVariant([{ variants: variants.slice(0, 1) }]) === upgraded, "a lone 400 variant still upgrades to 720");
ok(viatorImage({ images: [{ variants }] }) === variants[2].url, "viatorImage uses the same picker");

const cached = cachedExperienceCard({ product_code: "199944P7", title: "Tampa lights", image: tiny, rating: 4.9, reviews: 39, from_price: 49, duration_min: 120 });
ok(cached.image === upgraded, "cached experience cards upgrade a stored 400 by 400 URL on read");

const row = productToRow({
  productCode: "199944P7",
  title: "Tampa lights",
  productUrl: "https://www.viator.com/tours/Tampa/x/d666-199944P7",
  images: [{ variants: [{ width: 400, url: tiny }, { width: 1200, url: "https://media-cdn.tripadvisor.com/media/photo-o/x.jpg" }] }],
  reviews: { combinedAverageRating: 4.9, totalReviews: 39 },
  pricing: { summary: { fromPrice: 49 } },
  duration: { fixedDurationInMinutes: 120 },
  flags: [],
}, "666", "Tampa");
ok(row.image === "https://media-cdn.tripadvisor.com/media/photo-o/x.jpg", "productToRow stores the 1200 variant instead of the 400 thumbnail");

for (const t of CHRISTMAS_TOUR_SNAPSHOT) {
  ok(t.image.startsWith(VIATOR_IMAGE_PREFIX_720), t.code + " snapshot uses the 720 landscape prefix");
  const ticket = christmasTourRow(t);
  ok(ticket.photos[0].width === 720 && ticket.photos[0].height === 480 && ticket.photos[0].src === t.image, t.code + " ticket photo is 720 by 480");
  const live = christmasTourRow(t, { link_ok: true, from_price: t.fromPrice, rating: t.rating, reviews: t.reviews, image: tiny });
  ok(live.photos[0].src === upgraded && live.photos[0].width === 720, t.code + " a live 400 by 400 URL is upgraded before the card paints");
}

console.log("test-viator-image-url: OK, " + checks + " assertions");
