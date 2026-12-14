import assert from "node:assert/strict";
import {
  experienceFacet, experienceFacetsForQuery, experienceProfile, isFreeExperience, isMuseumRetailPlace, matchesExperienceFacets, similarExperienceScore,
} from "../lib/experienceCatalog.js";

const holiday = {
  event_id: "holiday-lights", event_name: "Riverwalk Christmas Lights", category: "holiday",
  subcategory: "light show", tags: ["outdoor"], audience: ["families"], admission_offer: "free_admission",
};
const holidayProfile = experienceProfile(holiday);
assert.equal(holidayProfile.category, "attractions");
assert.equal(holidayProfile.subtype, "light display");
assert.deepEqual(holidayProfile.facets, ["christmas", "family", "free", "outdoor"]);
assert.ok(matchesExperienceFacets(holidayProfile, ["free", "family", "category:attractions"]));
assert.ok(!matchesExperienceFacets(holidayProfile, ["free", "waterfront"]));
assert.ok(!matchesExperienceFacets(holidayProfile, ["invented-facet"]));
assert.ok(!matchesExperienceFacets(holidayProfile, ["schedule"]));

for (const admission_offer of ["free_admission_paid_activities", "free_tier_conditions", "paid", "unknown"]) {
  assert.ok(!experienceProfile({ ...holiday, is_free: true, admission_offer }).facets.includes("free"), admission_offer);
}
for (const price_label of ["Free to enter", "Free option", "Free to watch", "Free admission · paid activities", "Free admission · ticket required", "Free admission with purchase"]) {
  assert.ok(!experienceProfile({ ...holiday, is_free: true, price_label }).facets.includes("free"), price_label);
}
assert.ok(!experienceProfile({ ...holiday, admission_offer: null, ticketed: false, price_min: 0, tags: ["free"] }).facets.includes("free"));
assert.ok(experienceProfile({ ...holiday, admission_offer: null, price_kind: "free" }).facets.includes("free"));
assert.ok(!experienceProfile({ ...holiday, price_kind: "free", price_note: "Free to enter with paid activities" }).facets.includes("free"));
assert.ok(!experienceProfile({ ...holiday, price_min: 0, price_max: 20 }).facets.includes("free"));
assert.ok(!experienceProfile({ ...holiday, minimum_age: 18 }).facets.includes("family"));
assert.ok(!experienceProfile({ ...holiday, audience_label: "Adults only (21+)" }).facets.includes("family"));
assert.ok(experienceProfile({ ...holiday, audience: "all-ages" }).facets.includes("all-ages"));
assert.ok(!experienceProfile({ ...holiday, audience: "all-ages" }).facets.includes("family"));

const thai = { place_id: "siam", name: "Siam Garden", category: "food", tags: ["lunch"], cuisines: ["thai"], primary_type: "thai_restaurant", signals: { rating: 4.5, reviews: 500, priceNum: 2 }, editorial_card: { vibeCheck: "A cozy, quiet room. No live music." } };
const thaiProfile = experienceProfile(thai);
assert.equal(thaiProfile.category, "food");
assert.equal(thaiProfile.subcategory, "lunch");
assert.ok(matchesExperienceFacets(thaiProfile, ["cuisine:Thai", "lunch", "quiet", "cozy", "value"]));
assert.ok(!matchesExperienceFacets(thaiProfile, ["free"]));
assert.ok(!matchesExperienceFacets(thaiProfile, ["livemusic"]));
assert.equal(experienceFacet("cuisine:Cuban").label, "Cuban");
assert.equal(experienceFacet("Outdoor seating").id, "outdoor");

const mixedMuseumTypes = ["art_museum", "gift_shop", "museum", "store", "point_of_interest", "establishment"];
const museum = experienceProfile({
  place_id: "dali", name: "The Dalí Museum", category: "attractions",
  primary_type: "art_museum", google_types: mixedMuseumTypes,
});
const museumStore = experienceProfile({
  place_id: "harrod", name: "Harrod Family Museum Store", category: "attractions",
  primary_type: "art_museum", google_types: mixedMuseumTypes, tags: ["museum"],
});
assert.equal(museumStore.identity, "shopping");
assert.equal(museumStore.subcategory, "giftshops");
assert.equal(museumStore.subtype, "gift shop");
assert.ok(matchesExperienceFacets(museumStore, ["category:shopping"]));
assert.ok(!matchesExperienceFacets(museumStore, ["museum"]));
assert.equal(similarExperienceScore(museum, museumStore), 0);
assert.ok(matchesExperienceFacets(museum, ["museum", "category:attractions"]));
assert.ok(isMuseumRetailPlace({ name: "Harrod Family Museum Store", types: mixedMuseumTypes }));
const gallery = experienceProfile({
  place_id: "gallery", name: "Contemporary Art Gallery", category: "attractions",
  primary_type: "art_gallery", google_types: ["art_gallery", "museum", "gift_shop"],
});
assert.ok(matchesExperienceFacets(gallery, ["museum"]));
assert.ok(similarExperienceScore(museum, gallery) > 0);
const ambiguousStore = experienceProfile({
  place_id: "ambiguous", name: "Museum Store", primary_type: "art_museum", google_types: ["art_museum", "museum"],
});
assert.equal(ambiguousStore.identity, "museum", "store wording requires corroborating retail types");

const park = experienceProfile({ place_id: "park", name: "Lakeside State Park", category: "attractions", primary_type: "state_park", tags: ["lunch", "outdoors"] });
const tour = experienceProfile({ place_id: "tour", name: "Lakeside Boat Tours", category: "attractions", primary_type: "tour_agency", tags: ["outdoor"] });
assert.ok(matchesExperienceFacets(park, ["outdoor", "nature"]));
assert.ok(!matchesExperienceFacets(park, ["lunch", "family", "free"]));
assert.ok(isFreeExperience({ name: "Neighborhood Park", primary_type: "park" }));
assert.ok(isFreeExperience({ name: "Playground", primaryType: "playground" }));
assert.ok(!isFreeExperience({ name: "Neighborhood Park", primaryType: "park", priceNum: 1 }));
assert.ok(!isFreeExperience({ name: "Neighborhood Park", primaryType: "park", ticketed: true }));
assert.ok(!isFreeExperience({ name: "Venture Outdoors", primaryType: "hiking_area", types: ["sports_activity_location"] }));
assert.ok(!isFreeExperience({ name: "Fort De Soto Park", primaryType: "park" }));
const surfBeach = { name: "Surf Beach", primary_type: "beach", category: "beach", tags: ["family"], editorial: "Family-friendly facilities. Watch for rip currents." };
assert.ok(!experienceProfile(surfBeach).facets.includes("family"));
assert.ok(experienceProfile({ ...surfBeach, editorial: "Great for families with calm waters and lifeguards on duty." }).facets.includes("family"));
assert.equal(similarExperienceScore(park, tour), 0);
const waterfrontPark = experienceProfile({
  place_id: "municipal-park", name: "Bayfront Park", category: "attractions",
  primary_type: "city_park", google_types: ["tourist_attraction", "amusement_park", "water_park", "playground", "park"],
});
const splashPad = experienceProfile({
  place_id: "splash-pad", name: "Riverside Water Park", category: "attractions",
  primary_type: "water_park", google_types: ["park", "water_park"],
});
assert.equal(waterfrontPark.identity, "park");
assert.equal(waterfrontPark.subcategory, "outdoors");
assert.ok(matchesExperienceFacets(waterfrontPark, ["waterfront", "outdoor", "nature"]));
assert.equal(splashPad.identity, "themePark");
assert.equal(similarExperienceScore(waterfrontPark, splashPad), 0);
assert.ok(similarExperienceScore(waterfrontPark, park) > 0);
assert.equal(similarExperienceScore(thaiProfile, thaiProfile), 0);
assert.ok(similarExperienceScore(thaiProfile, experienceProfile({ ...thai, place_id: "thai-2" })) > similarExperienceScore(thaiProfile, experienceProfile({ ...thai, place_id: "thai-3", primary_type: "indian_restaurant", cuisines: ["indian"] })));
const seafood = experienceProfile({ place_id: "seafood", name: "Waterfront Seafood Place", primary_type: "seafood_restaurant", category: "food" });
const cafe = experienceProfile({ place_id: "coffee", name: "Waterfront Coffee Shop", primary_type: "coffee_shop", category: "food" });
const otherSeafood = experienceProfile({ place_id: "seafood-2", name: "Seafood Grill", primary_type: "seafood_restaurant", category: "food" });
const differentCuisine = experienceProfile({ place_id: "new-siam", name: "Waterfront Thai Restaurant", primary_type: "thai_restaurant", category: "food" });
assert.ok(matchesExperienceFacets(cafe, ["waterfront", "coffee"]));
assert.equal(similarExperienceScore(seafood, cafe), 0);
assert.equal(similarExperienceScore(seafood, differentCuisine), 0);
assert.ok(similarExperienceScore(seafood, otherSeafood) > 0);
const wineBar = experienceProfile({ place_id: "wine", name: "Jazz Wine Bar", primary_type: "wine_bar", category: "nightlife", tags: ["livemusic"] });
const dinner = experienceProfile({ place_id: "dinner", name: "Jazz Dinner Club", primary_type: "restaurant", category: "food", tags: ["livemusic"] });
assert.ok(similarExperienceScore(wineBar, dinner) > 0);
assert.equal(similarExperienceScore(dinner, wineBar), 0, "a restaurant's similar results stay in restaurant dining");
const marketHall = experienceProfile({ id: "market-hall", name: "Armature Works", primaryType: "american_restaurant", cuisine: "American", tags: ["datenight"] });
assert.equal(marketHall.category, "food", "hall venues remain discoverable for food");
assert.equal(marketHall.subtype, "food court");
assert.ok(!matchesExperienceFacets(marketHall, ["cuisine:american"]));
assert.ok(!matchesExperienceFacets(marketHall, ["datenight"]));
const marketTenant = experienceProfile({ id: "food-hall-tenant", name: "Creekside Grill at Central Food Hall", primaryType: "american_restaurant", types: ["food_court", "restaurant"] });
assert.equal(marketTenant.subtype, "american restaurant", "a restaurant inside a hall keeps its own restaurant identity");
const pureTakeout = experienceProfile({ id: "takeout", primaryType: "meal_takeaway", types: ["cuban_restaurant", "meal_takeaway"] });
assert.equal(pureTakeout.subcategory, "quickbites");
assert.ok(similarExperienceScore(holidayProfile, experienceProfile({ ...holiday, event_id: "lights-2" })) > 0);
assert.deepEqual(experienceProfile({ id: "bare", name: "Corner Place" }), { id: "bare", kind: "place", category: null, subcategory: null, subtype: null, identity: "unknown", facets: [] });

assert.deepEqual(experienceFacetsForQuery("Free family Christmas events"), ["free", "family", "christmas"]);
assert.deepEqual(experienceFacetsForQuery("Kid-friendly beach"), ["family", "beach"]);
assert.deepEqual(experienceFacetsForQuery("Quiet cafés without live music"), ["quiet", "coffee"]);
assert.deepEqual(experienceFacetsForQuery("No live music, waterfront for a date night"), ["waterfront", "datenight"]);
assert.deepEqual(experienceFacetsForQuery("Dog-friendly Thai restaurants"), ["dog", "cuisine:thai"]);
assert.deepEqual(experienceFacetsForQuery("A place for free parking"), []);
assert.deepEqual(experienceFacetsForQuery("Family Dollar"), []);
assert.deepEqual(experienceFacetsForQuery("Live music is optional, free events"), ["free"]);

console.log("test-experience-catalog: OK — evidence, facet lookup, vibe phrases and similarity");
