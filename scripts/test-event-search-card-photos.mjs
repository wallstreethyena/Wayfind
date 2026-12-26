// Search cards (app/home.js RailCard photo={p.photo}) were blank for events
// whose /florida-events page already showed a stored photo. eventDoc() asks
// eventVenueImageSrc, which now leads with eventStaticCover, then the existing
// hero and venue rungs. A Christmas image hold still blocks those later rungs.
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchResultCards } from "../lib/searchCards.js";
import { CHRISTMAS_STATIC_GALLERY_ADDITIONS } from "../lib/christmasStaticGalleryAdditions.js";
import { christmasStaticPhotos, eventRailPhotoCredit, eventStaticCover } from "../lib/christmasPlacePhotos.js";
import { eventVenueImageSrc } from "../lib/eventPageImage.js";
import { isSavedGoogleMapsPhoto } from "../lib/savedGooglePhoto.js";
import { CHRISTMAS_INTENT_IMAGE_HOLDS, fallEventCardImageSrc } from "../lib/fallEventImage.js";
import { COVERED_CITIES } from "../lib/landingCities.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const city = COVERED_CITIES.bradenton;
const fetchImpl = async () => {
  throw new Error("no network");
};

function publicFile(src) {
  const abs = path.join(root, "public", src);
  assert.equal(existsSync(abs), true, "stored photo is on disk: " + src);
  assert.ok(statSync(abs).size > 1000, "stored photo is not an empty file: " + src);
}

async function searchCard(row) {
  const result = await searchResultCards({
    query: row.event_name,
    lat: city.lat,
    lng: city.lng,
    places: [],
    events: [{ ...row, lat: city.lat, lng: city.lng, city: "Bradenton", category: "holiday" }],
    guides: [],
    env: {},
    fetchImpl,
  });
  const card = result.cards.find((item) => item.kind === "event" && item.event_id === row.event_id);
  assert.ok(card, row.event_id + " did not come back from search: " + result.cards.map((item) => item.kind + ":" + (item.event_id || item.name)).join(", "));
  return card;
}

const yearRound = "/api/photo?place=ChIJsearchcardhold0001&w=640";

// Winter Nights Under the Lights. Held, because the stored file is the park
// entrance (batch 2026-12f: a venue photo, not the 2026 light show). Search
// still shows that file. The hold still blocks the year-round Places shot.
{
  const row = {
    event_id: "palma-sola-winter-nights-2026",
    slug: "palma-sola-winter-nights-2026",
    event_name: "Winter Nights Under the Lights",
    place_id: "ChIJsearchcardhold0001",
    hero_image: yearRound,
  };
  const cover = eventStaticCover(row);
  assert.match(cover, /\/place-photos\/batch-2026-12f\/palma-sola-winter-nights-2026\/xm_9ee83559e0a16c7f\.jpg$/);
  publicFile(cover);
  assert.equal(CHRISTMAS_INTENT_IMAGE_HOLDS.has(row.event_id), true);
  assert.equal(fallEventCardImageSrc(row), null, "the hold still blocks the year-round hero");
  const card = await searchCard(row);
  assert.equal(card.photo, cover);
  assert.equal(card.photo, eventVenueImageSrc(row));
  assert.notEqual(card.photo, yearRound);
}

// A Night Before Christmas is not held. Its only stored photos were G.T. Bray
// files saved from Google Maps, which are never shown (lib/savedGooglePhoto.js,
// photo audit 2026-12-24). With no hero and no place id it has no cover, and
// search paints the designed tile instead of the saved Google file.
{
  const row = {
    event_id: "a-night-before-christmas-bradenton-2026",
    slug: "a-night-before-christmas-bradenton-2026",
    event_name: "A Night Before Christmas",
    hero_image: "",
    place_id: "",
  };
  assert.ok((CHRISTMAS_STATIC_GALLERY_ADDITIONS[row.event_id] || []).some((p) => /via Google Maps/.test(p.credit || "")), "fixture: the data still lists the saved Google files");
  const cover = eventStaticCover(row);
  assert.equal(cover, "", "a saved Google Maps file is never the cover");
  assert.equal(CHRISTMAS_INTENT_IMAGE_HOLDS.has(row.event_id), false);
  assert.equal(fallEventCardImageSrc(row), "", "no hero and no place, so the old rung is empty");
  const card = await searchCard(row);
  assert.equal(/xmas-maps5/.test(String(card.photo || "")), false, "search never shows the saved Google file");
}

// Enchant St. Pete now has the maze photos, so the hold is lifted. Search
// leads with that file rather than the year-round Places URL.
{
  const row = {
    event_id: "enchant-stpete-2026",
    slug: "enchant-stpete-2026",
    event_name: "Enchant St Petersburg",
    place_id: "ChIJkXdv95vhwogR3e84WZCqrJ4",
    hero_image: "/api/photo?place=ChIJkXdv95vhwogR3e84WZCqrJ4&w=640",
  };
  const cover = eventStaticCover(row);
  assert.match(cover, /\/place-photos\/batch-2026-12-14-holiday-shelf\/enchant-stpete-2026\/hs_ad05bb3e93ffd7f8\.jpg$/);
  publicFile(cover);
  assert.equal(CHRISTMAS_INTENT_IMAGE_HOLDS.has(row.event_id), false);
  const card = await searchCard(row);
  assert.equal(card.photo, cover);
}

// NightGarden's hold was the pumpkin venue shot. The official night photos
// are stored, so the hold is lifted, and search still leads with that file
// rather than the Places URL.
{
  const row = {
    event_id: "nightgarden-fairchild-2026",
    slug: "nightgarden-fairchild-2026",
    event_name: "NightGarden at Fairchild",
    place_id: "ChIJu_e4BnTI2YgREAOg3GxMK8g",
  };
  const cover = eventStaticCover(row);
  assert.match(cover, /^\/place-photos\/batch-2026-12a\/nightgarden-fairchild-2026\//);
  publicFile(cover);
  assert.equal(CHRISTMAS_INTENT_IMAGE_HOLDS.has(row.event_id), false);
  const venue = fallEventCardImageSrc(row);
  assert.match(venue, /\/api\/photo\?place=ChIJu_e4BnTI2YgREAOg3GxMK8g/);
  const card = await searchCard(row);
  assert.equal(card.photo, cover);
  assert.notEqual(card.photo, venue);
}

// A non-held event with no stored cover still uses the venue fallback.
{
  const row = {
    event_id: "search-card-venue-fallback-probe",
    slug: "search-card-venue-fallback-probe",
    event_name: "Venue Fallback Probe Concert",
    place_id: "ChIJsearchcardvenue0001",
  };
  assert.equal(eventStaticCover(row), "");
  assert.equal(CHRISTMAS_INTENT_IMAGE_HOLDS.has(row.event_id), false);
  const card = await searchCard(row);
  assert.match(card.photo, /\/api\/photo\?place=ChIJsearchcardvenue0001/);
}

// Commons venue covers added 2026-12-07. No database hero_image. Search uses
// the stored file, and the card credit matches the event page line.
const VENUE_COVERS_2026_12_07 = [
  "reliaquest-bowl-tampa-2026",
  "cosmic-baseball-jacksonville-2027-03-20",
  "janet-jackson-control-40-sunrise-2026",
  "beer-bourbon-and-bbq-festival-tampa-2027",
  "palm-beach-food-and-wine-festival-2026",
  "galbani-taste-of-little-italy-2027",
  "fiesta-day-2027",
  "taste-of-st-augustine-2027",
  "community-nutcracker-jacksonville-2026",
  "st-george-island-brewfest-2027",
  "cure-bowl-orlando-2026",
  "olustee-festival-2027",
  "lincoln-road-holiday-festival-2026",
  "florida-craft-brew-and-wingfest-2027",
];
const DROPPED_VENUE_COVERS = [
  "tampa-bay-juneteenth-festival-2027",
  "isle-of-eight-flags-shrimp-festival-2027",
  // 2026-12-16: the festival moved from Vinoy Park to St. Petersburg Distillery, so the Vinoy Park cover would show the wrong venue.
  "st-pete-tacos-and-tequila-festival-2027",
];
for (const id of VENUE_COVERS_2026_12_07) {
  const row = { event_id: id, slug: id, event_name: "Stored cover probe " + id.replace(/[^a-z]/g, ""), hero_image: "" };
  const photos = christmasStaticPhotos(id);
  assert.equal(photos.length, 1, id);
  publicFile(photos[0].src);
  const pageCredit = eventRailPhotoCredit(photos[0]);
  assert.ok(pageCredit && /^(?:Venue photo|Photo): \S/.test(pageCredit.text) && /^https:\/\/commons\.wikimedia\.org\//.test(pageCredit.href), id + " page credit " + JSON.stringify(pageCredit));
  assert.doesNotMatch(pageCredit.text, /@/, id + " credit has an email");
  assert.doesNotMatch(pageCredit.text.replace(/CC BY-SA/g, ""), /[-–—]/, id + " credit has a dash");
  const card = await searchCard(row);
  assert.equal(card.photo, photos[0].src, id + " search card is blank or not the stored cover");
  assert.equal(card.photoAttr, pageCredit.text, id + " search credit");
  assert.equal(card.photoAttrHref, pageCredit.href);
}
for (const id of DROPPED_VENUE_COVERS) {
  assert.equal(eventStaticCover({ event_id: id, slug: id }), "", id + " was dropped");
  assert.equal(existsSync(path.join(root, "public/place-photos/batch-2026-12-07-events", id)), false, id + " file was committed");
}

// Second batch: the flagged cover is first, the rest stay in the gallery,
// and the search card uses that cover. Credits are the manifest lines.
const batch2 = Object.entries(CHRISTMAS_STATIC_GALLERY_ADDITIONS).filter(([, list]) =>
  list.some((photo) => String(photo.src).includes("/batch-2026-12-07-events2/")));
// Dec 24 photo audit: Wellen Park Festival of the Arts (another business's
// storefront) and Islamorada Island Fest (a promo composite) left this batch.
assert.equal(batch2.length, 36, "pass 2 event count");
assert.equal(batch2.reduce((n, [, list]) => n + list.length, 0), 44, "pass 2 photo count");
const turtle = CHRISTMAS_STATIC_GALLERY_ADDITIONS["turtlefest-2027"];
assert.equal(turtle.length, 2);
assert.match(turtle[0].src, /ev_a5525280d11b0696\.jpg$/);
assert.equal(turtle[0].credit, "Photo: marinelife.org");
assert.equal(CHRISTMAS_STATIC_GALLERY_ADDITIONS["miami-beach-pride-festival-2027"][0].credit, "Pietro, CC BY SA 3.0, via Wikimedia Commons");
for (const [id, list] of batch2) {
  for (const photo of list) {
    publicFile(photo.src);
    assert.equal(typeof photo.credit, "string");
    assert.ok(photo.credit.length > 0, id);
  }
  const row = { event_id: id, slug: id, event_name: "Stored cover probe " + id.replace(/[^a-z]/g, ""), hero_image: "" };
  const card = await searchCard(row);
  // A Google Maps visitor photo saved as a file is never shown (lib/savedGooglePhoto.js):
  // the card takes the first photo that is not one, or has no stored cover.
  const shown = list.filter((photo) => !isSavedGoogleMapsPhoto(photo));
  assert.equal(String(card.photo || "").includes("/batch-2026-12-07-events2/") && list.some((p) => p.src === card.photo && isSavedGoogleMapsPhoto(p)), false, id + " search card shows a saved Google file");
  if (!shown.length) { assert.equal(eventStaticCover(row), "", id + " has no stored cover"); continue; }
  assert.equal(card.photo, shown[0].src, id + " search card did not use the cover");
  const pageCredit = eventRailPhotoCredit(christmasStaticPhotos(id)[0]);
  assert.equal(card.photoAttr, pageCredit.text, id);
}

console.log("test-event-search-card-photos: OK");
