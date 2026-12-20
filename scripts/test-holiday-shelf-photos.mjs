// Holiday shelf photos: a /api/photo hero is not painted until the client
// finishes a JSON lookup (the diagonal shimmer). A hosted venue photo, or the
// existing static gallery for the same show, is the card image instead.
// The Google proxy stays when the venue has no hosted file. photo_url is not written.
import assert from "node:assert/strict";
import { christmasEventCard } from "../lib/christmasCards.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";
import { optimizeCardPhotoSrc } from "../lib/startImageUrl.js";

let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };
const today = "2026-12-14";
const row = (id, over = {}) => ({
  event_id: id, slug: id, event_name: "Test Event", venue: "Test Venue",
  city: "Tampa", state: "FL", place_id: "ChIJtest123", start_date: "2026-12-18", end_date: "2026-12-22",
  ...over,
});
const PROXY = "/api/photo?ref=places%2FChIJtest123%2Fphotos%2Fwfplacediscovery&w=800";
const VAULT = "https://abcdefgh.supabase.co/storage/v1/object/public/place-photos/ChIJtest123/cover.jpg";
const HALL = "https://abcdefgh.supabase.co/storage/v1/object/public/place-photos/ChIJtest123/hall.jpg";

{
  const card = christmasEventCard(row("venue-shelf-2026", { hero_image: PROXY }), {
    today,
    inventory: {
      place_id: "ChIJtest123",
      signals: {
        photos: [VAULT, HALL, "https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg"],
        photo_gallery: [{
          url: VAULT,
          attribution_text: "Barbthebuilder, CC BY-SA 3.0, via Wikimedia Commons",
          attribution_url: "https://commons.wikimedia.org/wiki/File:Example.jpg",
          width: 1200,
          height: 800,
        }],
      },
    },
  });
  ok(card.image === VAULT, "hosted venue photo replaces the proxy, got " + card.image);
  ok(Array.isArray(card.photos) && card.photos.length === 2 && card.photos[0].src === VAULT && card.photos[1].src === HALL, "swipe rail is the hosted photos, cover first, hotlink dropped");
  ok(card.imageIsVenue === true, "the cover is marked as the venue");
  ok(String(card.photoAttr || "").includes("Barbthebuilder"), "gallery credit rides on the cover");
  ok(card.photoAttrHref === "https://commons.wikimedia.org/wiki/File:Example.jpg", "credit link rides on the cover");
  ok(!("photo_url" in card) || card.photo_url == null || card.photo_url === "", "photo_url stays empty");
}

{
  const card = christmasEventCard(row("next-generation-ballet-nutcracker-tampa-2026", {
    hero_image: PROXY,
    event_name: "Next Generation Ballet's Nutcracker",
    venue: "Carol Morsani Hall, Straz Center for the Performing Arts",
  }), { today, inventory: { place_id: "ChIJtest123", signals: { photos: [VAULT] } } });
  ok(String(card.image).startsWith("/place-photos/batch-2026-12f/ngb-nutcracker-straz-2026/"), "the towns duplicate uses the existing Straz gallery, got " + card.image);
  ok(!String(card.image).startsWith("/api/photo"), "the towns duplicate does not wait on the photo proxy");
  ok(Array.isArray(card.photos) && card.photos[0].src === card.image, "the gallery cover leads the swipe rail");
}

{
  const direct = "/place-photos/batch-2026-12f/already.jpg";
  const card = christmasEventCard(row("kept-hero-2026", { hero_image: direct }), {
    today,
    inventory: { place_id: "ChIJtest123", signals: { photos: [VAULT] } },
  });
  ok(card.image === direct, "a direct hero is not replaced by the venue list");
}

{
  const card = christmasEventCard(row("proxy-stays-2026", { hero_image: PROXY }), {
    today,
    inventory: { place_id: "ChIJtest123", signals: { photos: ["https://places.googleapis.com/v1/places/ChIJtest123/photos/x/media", "https://example.com/hotlink.jpg"] } },
  });
  ok(card.image === PROXY, "with no hosted venue photo the Google proxy stays");
  ok(!card.photos, "no swipe rail is invented from a hotlink");
}

{
  const local = "/place-photos/batch-2026-12f/ngb-nutcracker-straz-2026/xm_ca435345b598356e.jpg";
  ok(optimizeCardPhotoSrc(local, { width: 384, quality: 60 }) === "/_next/image?url=" + encodeURIComponent(local) + "&w=384&q=60", "a local shelf photo is resized through the optimizer at the slot width");
  ok(optimizeCardPhotoSrc(VAULT, { width: 384, quality: 60 }) === "/_next/image?url=" + encodeURIComponent(VAULT) + "&w=384&q=60", "a vault original is resized through the optimizer");
  ok(optimizeCardPhotoSrc(PROXY) === PROXY, "the photo proxy is not rewritten");
  ok(optimizeCardPhotoSrc("https://example.com/photo.jpg") === "https://example.com/photo.jpg", "a third party URL is not rewritten");
  ok(optimizeCardPhotoSrc("https://www.gowayfind.com" + local, { width: 384, quality: 60 }) === "/_next/image?url=" + encodeURIComponent(local) + "&w=384&q=60", "an absolute Wayfind photo URL uses the same local rendition");
}

{
  const card = christmasEventCard(row("leslie-odom-jr-christmas-tour-sarasota-2026", {
    hero_image: PROXY, event_name: "Leslie Odom, Jr.", venue: "Van Wezel Performing Arts Hall",
  }), { today });
  ok(String(card.image).includes("/batch-2026-12-14-holiday-shelf/leslie-odom-jr-christmas-tour-sarasota-2026/"), "Van Wezel uses the hosted hall photo");
  ok(!String(card.image).startsWith("/api/photo"), "Van Wezel skips the photo proxy");
}
{
  const card = christmasEventCard(row("mount-dora-tour-of-homes-2026", { venue: "Six area homes" }), { today });
  ok(!card.image || !String(card.image).includes("holiday-shelf"), "a multi home tour does not get a filler photo");
}
{
  const { christmasStaticPhotos } = await import("../lib/christmasPlacePhotos.js");
  const shots = christmasStaticPhotos("dance-alive-nutcracker-gainesville-2026");
  ok(shots.length > 0 && shots[0].src.includes("venue-2e52595b06f78144"), "the Gainesville dance listing uses the Phillips Center photo");
  const pensacola = christmasStaticPhotos("white-tie-christmas-pensacola-2026");
  ok(pensacola.length === 2 && pensacola[0].src !== pensacola[1].src, "Pensacola Bay Center has two different hosted angles");
}

{
  const shots = christmasStaticPhotos("enchant-st-petersburg-2026", "Enchant Christmas St. Petersburg");
  ok(shots.length === 2 && shots[0].src.includes("hs_ad05bb3e93ffd7f8") && shots[1].src.includes("hs_0f465d954b05c3e3") && shots[0].src !== shots[1].src, "Enchant St. Petersburg has the maze cover and a different angle in the rail");
  ok(shots.every((p) => p.src.startsWith("/place-photos/") && !p.src.startsWith("/api/photo")), "Enchant photos are hosted files");
}

console.log("test-holiday-shelf-photos: OK, " + checks + " assertions");
