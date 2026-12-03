// Guide cards in search results were "Photo unavailable" because guideRecords()
// never set `photo`, and toCard() only copies a photo the doc already has.
// The reviewed ladder already lives in lib/guideCardPhoto.js. This locks that
// the search card uses it, and that a guide with no reviewed photo stays a
// card with the photo unset.
import assert from "node:assert/strict";
import { GUIDES } from "../lib/guides.js";
import { currentGuides } from "../lib/guideLifecycle.js";
import { guideCardPhoto } from "../lib/guideCardPhoto.js";
import { COVERED_CITIES } from "../lib/landingCities.js";
import { searchResultCards } from "../lib/searchCards.js";
import { eventVenueImageSrc } from "../lib/eventPageImage.js";

const QUIET = {};
const fetchImpl = async () => {
  throw new Error("no network");
};
const REVIEWED = new Set(["hero", "pick", "illustrative-hero"]);

function placeIdsOf(guide) {
  return (guide && guide.picks || []).map((pick) => pick && pick.placeId).filter(Boolean);
}

function expectedPhoto(slug, placeIds) {
  const art = guideCardPhoto({ slug, placeIds });
  if (!art || !art.src || !REVIEWED.has(art.rung) || !String(art.src).startsWith("/guides/")) return undefined;
  return art.src;
}

async function search(query, extra) {
  return searchResultCards({
    query,
    places: [],
    events: [],
    env: QUIET,
    fetchImpl,
    ...extra,
  });
}

function guideDoc(slug, placeIds) {
  return {
    kind: "guide",
    id: `guide:${slug}`,
    title: "Photo Ladder Probe",
    cardName: "Photo Ladder Probe",
    href: `/guides/${slug}`,
    keywords: ["photo ladder probe"],
    rating: null,
    reviews: 0,
    lat: null,
    lng: null,
    city_slug: null,
    nav: { category: "attractions", sub: "all", via: "guide" },
    placeIds,
  };
}

// Production path: guides omitted, so guideRecords() builds the docs.
{
  const cities = [
    ["parrish", "things-to-do-in-parrish-florida", "/guides/verified/nature-parrish-railroad-museum.webp", "Ebyabe"],
    ["sarasota", "things-to-do-in-sarasota-florida"],
    ["tampa", "things-to-do-in-tampa-florida"],
  ];
  for (const [citySlug, slug, exactSrc, credit] of cities) {
    const city = COVERED_CITIES[citySlug];
    const result = await search("Things to do", { lat: city.lat, lng: city.lng });
    const guides = result.cards.filter((card) => card.kind === "guide");
    assert.ok(guides.length > 0, `${city.name} "Things to do" returned no guide cards`);
    const card = guides.find((row) => row.href === `/guides/${slug}`);
    assert.ok(card, `${city.name} search is missing /guides/${slug}; got ${guides.map((row) => row.href).join(", ")}`);
    const guide = GUIDES[slug];
    const art = guideCardPhoto({ slug, placeIds: placeIdsOf(guide) });
    assert.equal(card.photo, art.src, `${slug} search photo`);
    assert.equal(card.rating, null, `${slug} must not invent a rating`);
    assert.equal(card.reviews, 0, `${slug} must not invent a review count`);
    if (exactSrc) {
      assert.equal(card.photo, exactSrc, `${slug} photo url`);
      assert.deepEqual(
        { credit: card.photoAttr, source: card.photoAttrHref },
        { credit, source: art.creditHref },
        `${slug} displayed photo credit and source`,
      );
      assert.equal(art.rung, "hero");
    }
    for (const row of guides) {
      const rowSlug = row.href.slice("/guides/".length);
      const rowGuide = GUIDES[rowSlug];
      assert.equal(row.photo, expectedPhoto(rowSlug, placeIdsOf(rowGuide)), `${rowSlug} search photo`);
      assert.equal(row.rating, null);
      assert.equal(row.reviews, 0);
      assert.ok(!row.photo || String(row.photo).startsWith("/guides/"), `${rowSlug} photo is not a reviewed guide file`);
    }
  }
}

// Every current guide's search card takes the ladder photo, including pick
// and illustrative heroes. A doc passed in without `photo` still resolves in
// toCard(), so this does not depend on the caller pre-filling it.
{
  const live = currentGuides(GUIDES);
  let withPhoto = 0;
  let withoutPhoto = 0;
  const lacking = [];
  for (const [slug, guide] of Object.entries(live)) {
    const ids = placeIdsOf(guide);
    const want = expectedPhoto(slug, ids);
    const result = await search("Photo Ladder Probe", {
      lat: COVERED_CITIES.parrish.lat,
      lng: COVERED_CITIES.parrish.lng,
      guides: [guideDoc(slug, ids)],
    });
    const card = result.cards.find((row) => row.href === `/guides/${slug}`);
    assert.ok(card, `${slug} did not become a search card`);
    assert.equal(card.photo, want, `${slug} photo`);
    assert.equal(card.rating, null, `${slug} rating`);
    assert.equal(card.reviews, 0, `${slug} reviews`);
    if (want) withPhoto += 1;
    else {
      withoutPhoto += 1;
      lacking.push(slug);
    }
  }
  assert.equal(withPhoto + withoutPhoto, Object.keys(live).length);
  assert.ok(withPhoto > 0, "positive control: at least one guide resolves a reviewed photo");
  console.log(`guide search photos: ${withPhoto} current guides carry a reviewed photo, ${withoutPhoto} do not${lacking.length ? ` (${lacking.join(", ")})` : ""}`);
}

// No reviewed photo: the ladder's place rung is a Google URL, not a guide
// photo. The card still returns, with photo left unset.
{
  const slug = "no-reviewed-photo";
  let result;
  await assert.doesNotReject(async () => {
    result = await search("Photo Ladder Probe", {
      lat: COVERED_CITIES.parrish.lat,
      lng: COVERED_CITIES.parrish.lng,
      guides: [guideDoc(slug, ["ChIJN1t_tDeuEmsRUsoyG83frY4"])],
    });
  });
  const card = result.cards.find((row) => row.kind === "guide");
  assert.ok(card, "a guide with no reviewed photo is still a card");
  assert.deepEqual([card.photo, card.photoAttr, card.photoAttrHref], [undefined, undefined, undefined], "a place-rung or monogram has no guide-search photo or credit");
  assert.equal(card.rating, null);
  assert.equal(card.reviews, 0);
  assert.equal(guideCardPhoto({ slug, placeIds: ["ChIJN1t_tDeuEmsRUsoyG83frY4"] }).rung, "place", "positive control: the ladder does have a place-photo rung for this fixture");
}

// Places and events keep the photos (or the absence) they already had.
{
  const place = {
    place_id: "ChIJprobeCafe0123456789",
    name: "Probe Cafe",
    lat: COVERED_CITIES.parrish.lat,
    lng: COVERED_CITIES.parrish.lng,
    category: "food",
    primary_type: "cafe",
    google_types: ["cafe"],
    rating: 4.6,
    reviews: 80,
  };
  const places = await search("Probe Cafe", {
    lat: COVERED_CITIES.parrish.lat,
    lng: COVERED_CITIES.parrish.lng,
    places: [place],
    guides: [],
  });
  const placeCard = places.cards.find((row) => row.kind === "place");
  assert.ok(placeCard, `place search returned no place card: ${places.cards.map((row) => row.kind + ":" + row.name).join(", ")}`);
  assert.equal(placeCard.photo, undefined, "a place search card did not gain a guide photo");
  assert.equal(placeCard.rating, 4.6);
  assert.equal(placeCard.reviews, 80);
  assert.ok(!places.cards.some((row) => row.kind === "guide"), "guides: [] still suppresses the guide catalog");

  const event = {
    event_id: "probe-event",
    event_name: "Probe Hall Concert",
    slug: "probe-hall-concert",
    venue: "Probe Hall",
    place_id: "ChIJ______8sw4gRMudh58gsGMU",
    city: "Parrish",
    lat: COVERED_CITIES.parrish.lat,
    lng: COVERED_CITIES.parrish.lng,
    category: "music",
    rating: 4.4,
    reviews: 12,
  };
  const events = await search("Probe Hall Concert", {
    lat: COVERED_CITIES.parrish.lat,
    lng: COVERED_CITIES.parrish.lng,
    events: [event],
    guides: [],
  });
  const eventCard = events.cards.find((row) => row.kind === "event");
  assert.ok(eventCard, `event search returned no event card: ${events.cards.map((row) => row.kind + ":" + row.name).join(", ")}`);
  const eventPhoto = eventVenueImageSrc(event);
  assert.equal(eventCard.photo, eventPhoto || undefined, "event photo is still eventVenueImageSrc");
  assert.ok(!String(eventCard.photo || "").startsWith("/guides/"), "an event card did not take a guide photo");
  assert.equal(eventCard.rating, 4.4);
  assert.equal(eventCard.reviews, 12);
}

console.log("test-guide-search-card-photos: OK");
