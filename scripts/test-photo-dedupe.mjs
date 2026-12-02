import assert from "node:assert/strict";
import { clearRepeatedRailPhotos, dedupePhotos, isWeakPhotoUrl, normalizePhotoUrl } from "../lib/photoDedupe.js";
const B = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/X/a.jpg";
assert.equal(normalizePhotoUrl(B + "?v=2"), normalizePhotoUrl(B));
assert.equal(normalizePhotoUrl("/_next/image?url=" + encodeURIComponent(B) + "&w=640"), normalizePhotoUrl(B));
assert.equal(normalizePhotoUrl(B.replace("/object/public/", "/render/image/public/")), normalizePhotoUrl(B));
const out = dedupePhotos([{ src: B }, { src: B + "?w=1" }, { src: B.replace("a.jpg", "b.jpg"), phash: "ffff0000ffff0000" }, { src: B.replace("a.jpg", "c.jpg"), phash: "FFFF0000FFFF0000" }, { src: B.replace("a.jpg", "d.jpg") }]);
assert.deepEqual(out.map((p) => p.src.split("/").pop()), ["a.jpg", "b.jpg", "d.jpg"]);
const a = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-400x400/13/f0/5a/8a.jpg";
const b = "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/13/f0/5a/8a.jpg";
assert.equal(normalizePhotoUrl(a), normalizePhotoUrl(b));
assert.equal(normalizePhotoUrl("/api/photo?place=ChIJAAA&g=2&w=640"), normalizePhotoUrl("/api/photo?place=ChIJAAA&g=2&w=1280"));
assert.notEqual(normalizePhotoUrl("/api/photo?place=ChIJAAA&g=2"), normalizePhotoUrl("/api/photo?place=ChIJBBB&g=2"));
assert.equal(
  normalizePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/File.jpg/640px-File.jpg"),
  normalizePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/File.jpg/1280px-File.jpg"),
);
assert.equal(
  normalizePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/a/ab/File.jpg"),
  normalizePhotoUrl("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/File.jpg/1280px-File.jpg"),
);
assert.equal(dedupePhotos([{ src: a }, { src: b }]).length, 1);
assert.equal(dedupePhotos([{ src: "https://cdn.example/video-placeholder.jpg" }, { src: B }]).map((p) => p.src).includes(B), true);
assert.equal(isWeakPhotoUrl("https://cdn.example/video-placeholder.jpg"), true);
assert.equal(isWeakPhotoUrl("https://cdn.example/screenshot.png"), true);
assert.equal(isWeakPhotoUrl(B), false);

const rail = clearRepeatedRailPhotos([
  { id: "a", image: a, photos: [{ src: a, context: "venue" }] },
  { id: "b", image: b, photos: [{ src: b, context: "venue" }, { src: B, context: "event", credit: "Photo: Show" }] },
  { id: "c", image: b },
]);
assert.equal(rail[0].image, a);
assert.equal(rail[1].image, B, "a later card promotes a distinct gallery shot");
assert.equal(rail[2].image, null, "a later card with no other shot leaves the photo empty");

console.log("photo dedupe ok");
