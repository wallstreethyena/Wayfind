import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET } from "../app/api/search/route.js";
import { searchExperienceCatalogCards } from "../lib/searchCards.js";
import { experienceDiscoveryHref } from "../lib/experienceDiscoveryHref.js";
import { makePhysicalPlaceIdentity } from "../lib/placeDedupe.js";
import { landingSearchFromSearch } from "../lib/searchDeepLink.js";
import { searchAppTarget } from "../lib/searchShareUrl.js";

const nowMs = Date.parse("2026-11-30T22:00:00Z");
const center = { lat: 27.9659, lng: -82.8001 };
const place = (id, options = {}) => ({
  place_id: id, name: id, ...center, locality: "Clearwater", category: "food",
  primary_type: "seafood_restaurant", google_types: ["restaurant", "seafood_restaurant"],
  status: "OPERATIONAL", signals: { rating: 4.6, reviews: 200 }, ...options,
});
const event = (id, options = {}) => ({
  event_id: id, slug: id, event_name: id, venue: "Central Park", place_id: "shared-venue",
  city: "Clearwater", state: "FL", ...center, category: "holiday", subcategory: "light display",
  tags: ["christmas"], audience: ["families"], start_date: "2026-11-30", end_date: "2026-12-30",
  event_status: "scheduled", card_hook: "Holiday light display in the park.",
  verification_confidence: "high", source_tier: 2, price_band: "free", is_free: true,
  admission_offer: "free_admission", ...options,
});
const places = [
  place("seed-seafood", { tags: ["waterfront"] }),
  place("related-seafood", { tags: ["waterfront"] }),
  place("closed-seafood", { tags: ["waterfront"], status: "CLOSED_PERMANENTLY" }),
  place("unrated-seafood", { tags: ["waterfront"], signals: {} }),
  place("far-seafood", { tags: ["waterfront"], lat: 28.5384, lng: -81.3789, locality: "Orlando" }),
  place("unrelated-coffee", { primary_type: "coffee_shop", google_types: ["coffee_shop"], tags: ["waterfront"] }),
  place("public-playground", { name: "Sunshine Playground", category: "attractions", primary_type: "playground", google_types: ["playground"] }),
];
const events = [
  event("lighting-one"),
  event("lighting-two"),
  event("family-parade", { subcategory: "parade" }),
  event("free-tier-only", { admission_offer: "free_tier_conditions" }),
  event("paid-activities", { admission_offer: "free_admission_paid_activities" }),
  event("ended", { start_date: "2026-11-22", end_date: "2026-11-29" }),
  event("cancelled", { event_status: "canceled" }),
  event("adult-only", { minimum_age: 21 }),
  event("unverified", { verification_confidence: "low" }),
];
const fixture = { nowMs, places, events };
const waterfront = await searchExperienceCatalogCards({ ...fixture, query: "Seafood", near: "Clearwater, FL", facets: ["waterfront", "seafood"] });
assert.deepEqual(new Set(waterfront.cards.map((item) => item.id)), new Set(["seed-seafood", "related-seafood"]));
assert.ok(waterfront.cards.every((c) => c.experienceProfile.category === "food"));

const freeFamily = await searchExperienceCatalogCards({ ...fixture, query: "Free family events", near: "Clearwater, FL", facets: ["family", "free"] });
assert.deepEqual(new Set(freeFamily.cards.map((item) => item.id)), new Set(["event:lighting-one", "event:lighting-two", "event:family-parade"]));
assert.ok(freeFamily.cards.every((c) => c.href === "/florida-events/" + c.event_id && c.name === c.event_id));
const freePlaces = await searchExperienceCatalogCards({ ...fixture, query: "Free things to do", near: "Clearwater, FL", facets: ["free"] });
assert.ok(freePlaces.cards.some((c) => c.id === "public-playground"));
assert.ok(!freePlaces.cards.some((c) => /paid-activities|free-tier-only/.test(c.id)));

const related = await searchExperienceCatalogCards({ ...fixture, query: "seed-seafood", similar: "seed-seafood" });
assert.deepEqual(related.cards.map((c) => c.id), ["related-seafood"]);
const restaurant = (id, name, primary_type, options = {}) => place(id, {
  name, primary_type, google_types: [primary_type, "restaurant", "food"], ...options,
});
const columbia = restaurant("columbia", "Columbia Restaurant", "spanish_restaurant", {
  google_types: ["spanish_restaurant", "cuban_restaurant", "gift_shop", "meal_takeaway", "restaurant"],
  cuisines: ["spanish", "cuban"], tags: ["quickbites"],
});
const cuban = restaurant("cuban", "Cuban Table", "cuban_restaurant", {
  google_types: ["cuban_restaurant", "meal_takeaway", "restaurant"],
});
const foodHall = restaurant("armature", "Armature Works", "american_restaurant", { tags: ["waterfront"] });
const ulele = restaurant("ulele", "Ulele", "american_restaurant", { tags: ["waterfront"] });
const grill = restaurant("grill", "Waterfront Grill", "american_restaurant");
const campus = restaurant("campus", "Ultimate Dining", "food_court", { cuisines: ["cuban", "american"] });
const cubanFastFood = restaurant("quick", "Quick Cuban Food", "fast_food_restaurant", { cuisines: ["cuban"] });
const restaurantFixture = { nowMs, events: [], places: [columbia, cuban, foodHall, ulele, grill, campus, cubanFastFood] };
const similarColumbia = await searchExperienceCatalogCards({ ...restaurantFixture, query: columbia.name, similar: columbia.place_id });
assert.deepEqual(similarColumbia.cards.map((c) => c.id), ["cuban"], "Columbia matches sit-down cuisine and excludes halls and quick service");
assert.equal(similarColumbia.cards[0].experienceProfile.subcategory, "dinner");
const similarUlele = await searchExperienceCatalogCards({ ...restaurantFixture, query: ulele.name, similar: ulele.place_id });
assert.deepEqual(similarUlele.cards.map((c) => c.id), ["grill"], "a food hall labeled American restaurant cannot match Ulele");
const rexley = restaurant("rexley", "Sushi Sho Rexley", "sushi_restaurant");
const sushi = restaurant("casual", "Sushi Stop", "sushi_restaurant", { tags: ["datenight", "romantic"], signals: { rating: 4.9, reviews: 1300 } });
const omakase = restaurant("noble", "Noble Rice", "sushi_restaurant");
const fineDiningSushi = restaurant("kosen", "Kōsen", "fine_dining_restaurant", { cuisines: ["japanese"] });
const japanese = restaurant("ramen", "Japanese Noodle House", "japanese_restaurant", { tags: ["datenight", "romantic"] });
const similarRexley = await searchExperienceCatalogCards({ nowMs, query: rexley.name, similar: rexley.place_id, events: [], places: [sushi, japanese, omakase, fineDiningSushi, rexley] });
assert.deepEqual(similarRexley.cards.map((c) => c.id), ["noble", "kosen", "casual"], "verified omakase outranks broad sushi matches and unrelated Japanese meals stay out");
const artMuseum = { category: "attractions", primary_type: "art_museum", google_types: ["art_museum", "museum", "gift_shop"] };
const similarMuseums = await searchExperienceCatalogCards({
  nowMs, query: "The Dalí Museum", similar: "dali", events: [],
  places: [
    place("dali", { ...artMuseum, name: "The Dalí Museum" }),
    place("museum-of-art", { ...artMuseum, name: "Museum of Fine Arts" }),
    place("harrod", { ...artMuseum, name: "Harrod Family Museum Store" }),
  ],
});
assert.deepEqual(similarMuseums.cards.map((c) => c.id), ["museum-of-art"], "museum similarity keeps the museum and excludes the retail listing");
const park = (id, properties) => place(id, {
  category: "attractions", primary_type: "city_park", google_types: ["city_park", "park"],
  tags: ["waterfront"], ...properties,
});
const vinoy = park("ChIJESS-JgvhwogRnfB1lK46okc", { name: "Vinoy Park", locality: "St. Petersburg", lat: 27.7787, lng: -82.6209 });
const eastRiverwalk = park("ChIJL_dfJozEwogRF_55TezQpYo", {
  name: "Tampa Riverwalk", locality: "Tampa", lat: 27.9446677, lng: -82.4587775,
  signals: { rating: 4.8, reviews: 2000, official_address: "100 Riverwalk Entrance, Tampa, FL" },
});
const westRiverwalk = park("ChIJxYFS48fFwogRHog4kPPOB5c", {
  name: "Tampa Riverwalk", locality: "Tampa", lat: 27.9475581, lng: -82.4615577,
  signals: { rating: 4.6, reviews: 200, official_address: "200 Riverwalk Entrance, Tampa, FL" },
});
const bradentonRiverwalk = park("bradenton-riverwalk", { name: "Riverwalk", locality: "Bradenton", lat: 27.5007, lng: -82.569 });
const firstSameNamePark = park("park-at-701", {
  name: "Memorial Park", locality: "St. Petersburg", lat: 27.7800, lng: -82.624,
  signals: { rating: 4.6, reviews: 200, official_address: "701 Bayshore Dr NE, St. Petersburg, FL 33701" },
});
const secondSameNamePark = park("park-at-757", {
  name: "Memorial Park", locality: "St. Petersburg", lat: 27.7804, lng: -82.624,
  signals: { rating: 4.6, reviews: 200, official_address: "757 Bayshore Dr NE, St. Petersburg, FL 33701" },
});
const relatedParks = await searchExperienceCatalogCards({
  nowMs, query: "Vinoy Park", similar: vinoy.place_id,
  places: [eastRiverwalk, vinoy, bradentonRiverwalk, firstSameNamePark, westRiverwalk, secondSameNamePark, {
    ...vinoy, place_id: "vinoy-alias", lat: 27.7789,
  }], events: [],
});
assert.deepEqual(new Set(relatedParks.cards.map((c) => c.id)), new Set([
  westRiverwalk.place_id, bradentonRiverwalk.place_id, firstSameNamePark.place_id, secondSameNamePark.place_id,
]), "More like Vinoy Park keeps the top-ranked Riverwalk and distinct named places, with no duplicate seed");
const sameLabelAcrossCities = makePhysicalPlaceIdentity(eastRiverwalk);
assert.equal(sameLabelAcrossCities.keep({ ...westRiverwalk, locality: "Temple Terrace" }), true, "a matching name near another city remains a distinct public place");
const sameEventSeries = await searchExperienceCatalogCards({ ...fixture, query: "lighting-one", similar: "event:lighting-one", facets: ["free", "family"] });
assert.deepEqual(sameEventSeries.cards.map((c) => c.id), ["event:lighting-two"]);
assert.equal((await searchExperienceCatalogCards({ ...fixture, near: "Gastonia, NC", facets: ["family"] })).reason, "unsupported_location");
assert.equal((await searchExperienceCatalogCards({ ...fixture, ...center, query: "Family events in Gastonia, NC", facets: ["family"] })).reason, "unsupported_location");
const weekend = await searchExperienceCatalogCards({
  ...fixture, query: "Free family events this weekend", near: "Clearwater", facets: ["family", "free"],
  events: [
    event("this-weekend", { start_date: "2026-12-05", end_date: "2026-12-05" }),
    event("next-weekend", { start_date: "2026-12-12", end_date: "2026-12-12" }),
    event("unconfirmed-occurrence", { select_nights: true, schedule_note: "Select nights" }),
  ],
});
assert.deepEqual(weekend.cards.map((c) => c.id), ["event:this-weekend"]);

let inventoryPages = 0;
const exhaustive = await searchExperienceCatalogCards({
  nowMs, near: "Clearwater", query: "Waterfront seafood", facets: ["waterfront", "seafood"],
  env: { SUPABASE_URL: "https://production-fixture.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-key" },
  fetchImpl: async (input, { headers }) => {
    const url = new URL(input);
    if (url.pathname.endsWith("/wf_events")) return Response.json([]);
    assert.equal(url.searchParams.has("category") || url.searchParams.has("or"), false, "legacy categories are read too");
    inventoryPages += 1;
    if (headers.Range === "0-999") {
      return Response.json(Array.from({ length: 1000 }, (_, i) => place(`early-${i}`)));
    }
    assert.equal(headers.Range, "1000-1999");
    return Response.json([place("late-waterfront", { tags: ["waterfront"] })]);
  },
});
assert.equal(inventoryPages, 2);
assert.deepEqual(exhaustive.cards.map((c) => c.id), ["late-waterfront"], "catalog filtering reaches beyond the first inventory page");

const url = experienceDiscoveryHref({ title: "Family seafood nearby", facet: ["family", "seafood"], near: "Clearwater, FL" });
const appUrl = searchAppTarget(new URL(url, "https://www.gowayfind.com").searchParams);
const state = landingSearchFromSearch(new URL(appUrl, "https://www.gowayfind.com").searchParams);
assert.deepEqual(state, { q: "Family seafood nearby", near: "Clearwater, FL", placeIntent: false, catalog: { facets: ["family", "seafood"], similar: "" } });

const dir = mkdtempSync(join(tmpdir(), "wf-experience-search-"));
const file = join(dir, "catalog.json");
const settings = ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "WAYFIND_SEARCH_CARD_FIXTURE"];
try {
  writeFileSync(file, JSON.stringify({ places, events: [] }));
  for (const key of settings) delete process.env[key];
  process.env.WAYFIND_SEARCH_CARD_FIXTURE = file;
  const result = await GET(new Request("https://www.gowayfind.com/api/search?q=Seafood&near=Clearwater&facet=waterfront&facet=seafood"));
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.source, "owned-experience-catalog");
  assert.equal(body.places.length, 0);
  assert.deepEqual(new Set(body.cards.map((c) => c.id)), new Set(["seed-seafood", "related-seafood"]));
  const malformed = await GET(new Request("https://www.gowayfind.com/api/search?q=Seafood&facet=not-a-facet"));
  assert.equal((await malformed.json()).reason, "invalid_experience_query");
  delete process.env.WAYFIND_SEARCH_CARD_FIXTURE;
  const offline = await GET(new Request("https://www.gowayfind.com/api/search?q=Seafood&facet=seafood"));
  assert.equal((await offline.json()).reason, "not_configured");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log("test-experience-discovery-search: OK");
