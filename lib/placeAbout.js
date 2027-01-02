// lib/placeAbout.js — what a place card says when it opens. Pure, client-safe.
//
// THE RULE: no public place card opens without saying what the place is. The
// words come from a description we hold. Without one, a plain sentence is built
// from facts on the record (its kind, the park it stands in, its town). It never
// claims a quality, an hour or a price, and it never borrows the heading
// "Why Wayfind picked this", which is an opinion.
import { placePartnerPick } from "./placePartnerPicks.js";
import { storedPlaceHeader } from "./locationHonesty.js";

// A park a visitor must pay to enter, for the places standing inside it. `ticket`
// reads after "You need". `pick` is the park's own identity, so its ticket button
// is the one placePartnerPick() already chose for the park card.
const park = (name, ticket, pick, lat, lng) => Object.freeze({ name, ticket, pick, lat, lng });
export const TICKETED_PARKS = Object.freeze({
  epcot: park("EPCOT", "an EPCOT ticket", "EPCOT", 28.3714, -81.549),
  magic_kingdom: park("Magic Kingdom", "a Magic Kingdom ticket", "Magic Kingdom Park", 28.4194, -81.5818),
  hollywood_studios: park("Disney's Hollywood Studios", "a Hollywood Studios ticket", "Disney's Hollywood Studios", 28.3572, -81.5606),
  animal_kingdom: park("Disney's Animal Kingdom", "an Animal Kingdom ticket", "Disney's Animal Kingdom Theme Park", 28.3605, -81.5911),
  blizzard_beach: park("Disney's Blizzard Beach", "a Blizzard Beach ticket", "Disney's Blizzard Beach Water Park", 28.3515, -81.5745),
  typhoon_lagoon: park("Disney's Typhoon Lagoon", "a Typhoon Lagoon ticket", "Disney's Typhoon Lagoon Water Park", 28.3659, -81.5293),
  universal_studios: park("Universal Studios Florida", "a Universal Studios Florida ticket", "Universal Studios Florida", 28.4778, -81.4689),
  islands_of_adventure: park("Universal Islands of Adventure", "an Islands of Adventure ticket", "Universal Islands of Adventure", 28.4718, -81.4716),
  epic_universe: park("Universal Epic Universe", "an Epic Universe ticket", "Universal Epic Universe", 28.4431, -81.447),
  volcano_bay: park("Universal Volcano Bay", "a Volcano Bay ticket", "Universal Volcano Bay", 28.4617, -81.473),
  seaworld: park("SeaWorld Orlando", "a SeaWorld ticket", "SeaWorld Orlando", 28.4102, -81.4611),
  discovery_cove: park("Discovery Cove", "a Discovery Cove ticket", "Discovery Cove", 28.4052, -81.4639),
  aquatica: park("Aquatica Orlando", "an Aquatica ticket", "Aquatica Orlando", 28.4155, -81.4569),
  busch_gardens: park("Busch Gardens Tampa Bay", "a Busch Gardens ticket", "Busch Gardens Tampa Bay", 28.0379, -82.4212),
  adventure_island: park("Adventure Island", "an Adventure Island ticket", "Adventure Island", 28.0419, -82.4132),
  legoland: park("LEGOLAND Florida", "a LEGOLAND ticket", "LEGOLAND Florida", 27.9928, -81.692),
  legoland_water: park("LEGOLAND Water Park", "a LEGOLAND Water Park ticket", "LEGOLAND Florida Water Park", 27.996, -81.6921),
  peppa_pig: park("Peppa Pig Theme Park", "a Peppa Pig Theme Park ticket", "Peppa Pig Theme Park", 27.9871, -81.689),
  kennedy: park("Kennedy Space Center Visitor Complex", "a Kennedy Space Center ticket", "Kennedy Space Center Visitor Complex", 28.5246, -80.6818),
  gatorland: park("Gatorland", "a Gatorland ticket", "Gatorland", 28.3549, -81.4021),
  zootampa: park("ZooTampa", "a ZooTampa ticket", "ZooTampa at Lowry Park", 28.014, -82.47),
  jacksonville_zoo: park("Jacksonville Zoo and Gardens", "a zoo ticket", "Jacksonville Zoo and Gardens", 30.4026, -81.6431),
  brevard_zoo: park("Brevard Zoo", "a zoo ticket", "Brevard Zoo", 28.2257, -80.7146),
  zoo_miami: park("Zoo Miami", "a zoo ticket", "Zoo Miami", 25.6105, -80.398),
  naples_zoo: park("Naples Zoo", "a zoo ticket", "Naples Zoo", 26.1693, -81.7888),
  palm_beach_zoo: park("Palm Beach Zoo", "a zoo ticket", "Palm Beach Zoo", 26.6677, -80.0688),
  central_florida_zoo: park("Central Florida Zoo", "a zoo ticket", "Central Florida Zoo & Botanical Gardens", 28.827, -81.314),
});

// A park that is shut right now, with the dates it was announced for. `until` is
// the last day the line shows; a notice never outlives its own dates.
// Read 2027-01-01: disneytouristblog.com, mickeyvisit.com (both water parks);
// wdwnt.com, universalorlando.com park hours (Volcano Bay).
const PARK_NOTICES = Object.freeze([
  { park: "typhoon_lagoon", from: "2026-01-01", until: "2027-01-26", text: "The park is closed for refurbishment and is set to reopen January 27, 2027." },
  { park: "blizzard_beach", from: "2027-01-01", until: "2027-01-02", text: "The park is closed January 1 and 2, 2027 for cold weather." },
  { park: "blizzard_beach", from: "2027-01-27", until: "2027-05-31", text: "The park closed for refurbishment on January 27, 2027. Check the reopening date before you go." },
  { park: "volcano_bay", from: "2026-10-26", until: "2027-03-31", text: "The park is closed for maintenance and is set to reopen by April 1, 2027." },
]);

/** The ticketed park a place stands inside, or null. */
export function insidePark(place) {
  const key = place && typeof place.insidePark === "string" ? place.insidePark : "";
  return key && Object.hasOwn(TICKETED_PARKS, key) ? { key, ...TICKETED_PARKS[key] } : null;
}

/** "The park is closed ..." while an announced closure is running, or null. */
export function parkNotice(place, todayIso) {
  const at = insidePark(place);
  const day = String(todayIso || "").slice(0, 10);
  if (!at || !day) return null;
  const hit = PARK_NOTICES.find((n) => n.park === at.key && day >= n.from && day <= n.until);
  return hit ? hit.text : null;
}

/** The park's own ticket pick, for a place inside it. Null while the park is shut. */
export function insideParkPick(place, catalog, todayIso) {
  const at = insidePark(place);
  if (!at || parkNotice(place, todayIso)) return null;
  return placePartnerPick({ id: `park:${at.key}`, name: at.pick, lat: at.lat, lng: at.lng, types: ["amusement_park", "tourist_attraction"] }, catalog);
}

/**
 * Lay open facts under a place record. A value the record already holds always
 * wins; only the gaps are filled, and an event's venue line is never touched.
 */
export function withOpenFacts(place, facts) {
  if (!place || !facts || place._event) return place;
  const next = { ...place };
  const held = [place.address, place.formattedAddress, place.formatted_address].some((v) => typeof v === "string" && /\d/.test(v));
  if (!held && facts.street) {
    next.address = [facts.street, facts.city, [facts.state, facts.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  }
  if (!place.postalCity && !place.postal_city && !place.locality && facts.city) {
    next.locality = facts.city;
    if (!place.state && facts.state) next.state = facts.state;
  }
  if (!place.insidePark && facts.park) next.insidePark = facts.park;
  return next;
}

const KIND = Object.freeze({
  tourist_attraction: "attraction", amusement_center: "amusement center", amusement_park: "amusement park",
  roller_coaster: "roller coaster", meal_takeaway: "takeout spot", food_court: "food court", night_club: "nightclub",
  bar_and_grill: "bar and grill", sports_club: "sports club", sports_complex: "sports complex", athletic_field: "sports field",
  historical_place: "historic site", historical_landmark: "historic landmark", art_gallery: "art gallery", spa: "spa",
  indoor_playground: "indoor playground", performing_arts_theater: "theater", movie_theater: "movie theater",
  resort_hotel: "resort", extended_stay_hotel: "extended stay hotel", rv_park: "RV park", dog_park: "dog park",
  hiking_area: "hiking area", live_music_venue: "live music venue", sports_activity_location: "place for sports and activities",
  gym: "gym", tea_house: "tea house", acai_shop: "acai shop", hamburger_restaurant: "burger restaurant",
  barbecue_restaurant: "barbecue restaurant", tour_agency: "tour company", travel_agency: "travel company",
  steak_house: "steakhouse", oyster_bar_restaurant: "oyster bar", confectionery: "sweet shop", wildlife_park: "wildlife area",
  historical_museum: "history museum", event_venue: "event venue", golf_course: "golf course", city_park: "city park",
  state_park: "state park", national_park: "national park", nature_preserve: "nature preserve", beach: "beach",
  brewpub: "brewpub", meal_delivery: "delivery kitchen", pub: "pub", bar: "bar", cafe: "cafe", food_store: "food shop",
});
// Too broad or too odd to tell a visitor anything.
const VAGUE = new Set(["point_of_interest", "establishment", "service", "manufacturer", "association_or_organization", "food", "store", "health", "finance", "premise", "political", "general_contractor", "corporate_office", "consultant"]);
const BROAD = Object.freeze({ food: "place to eat", nightlife: "nightlife spot", attractions: "place to visit", activities: "place to visit", shopping: "shop", hotels: "place to stay", beach: "beach", "food & drink": "place to eat" });
// A second kind worth a word next to the first.
const ALSO = Object.freeze({
  live_music_venue: "live music venue", cocktail_bar: "cocktail bar", sports_bar: "sports bar", wine_bar: "wine bar",
  brewery: "brewery", bakery: "bakery", coffee_shop: "coffee shop", bar: "bar", brunch_restaurant: "brunch spot",
  breakfast_restaurant: "breakfast spot", pizza_restaurant: "pizza place", seafood_restaurant: "seafood restaurant",
  steak_house: "steakhouse", ice_cream_shop: "ice cream shop", hiking_area: "hiking area", playground: "playground",
  campground: "campground", restaurant: "restaurant", gift_shop: "gift shop",
});

function kindOf(type) {
  const t = String(type || "").toLowerCase().trim();
  if (!t || VAGUE.has(t)) return "";
  if (KIND[t]) return KIND[t];
  return /^[a-z]+(?:_[a-z]+){0,4}$/.test(t) ? t.replace(/_/g, " ").replace(/\bstore$/, "store") : "";
}
const PROPER = /\b(american|italian|mexican|cuban|japanese|chinese|thai|indian|greek|french|spanish|korean|vietnamese|peruvian|brazilian|colombian|argentinian|caribbean|mediterranean|latin american|german|turkish|lebanese|european|asian|hawaiian|cajun|irish|british|ethiopian|african|moroccan|persian|polish|portuguese|russian|filipino|indonesian|malaysian|venezuelan|chilean|dominican|puerto rican|salvadoran|jamaican|haitian|israeli|swiss|belgian|danish|scandinavian|ukrainian|romanian|croatian|czech|austrian|australian|californian|cantonese|tibetan|taiwanese|burmese|cambodian|sri lankan|pakistani|bangladeshi|afghani?|middle eastern)\b/g;
const proper = (s) => s.replace(PROPER, (m) => m.replace(/\b[a-z]/g, (c) => c.toUpperCase()));
const an = (s) => (/^(?:[aeio]|u(?!ni|s))/i.test(s) || /^RV\b/.test(s) ? "An " : "A ") + s;

/** One plain sentence from facts on the record: kind, park, town. "" when none is known. */
export function placeFactSentence(place) {
  if (!place || place._event) return "";
  const types = [place.primaryType, place.primary_type, ...(Array.isArray(place.types) ? place.types : [])]
    .map((t) => String(t || "").toLowerCase()).filter(Boolean);
  const main = types.find((t) => kindOf(t));
  const at = insidePark(place);
  let kind = at && (!main || /amusement|tourist|point|zoo|aquarium|park|manufacturer/.test(main)) ? "attraction" : kindOf(main);
  if (!kind) kind = BROAD[String(place.category || "").toLowerCase()] || "";
  const town = storedPlaceHeader(place);
  if (!kind && !at && !town) return "";
  if (!kind) kind = "place to visit";
  const also = [];
  for (const t of types) {
    const word = ALSO[t];
    const said = [kind, ...also].join(" ");
    if (!word || t === main || said.includes(word) || word.split(" ").some((w) => w.length > 4 && said.includes(w))) continue;
    // "restaurant" only adds something next to a bar, a brewery, a hotel or a shop that is not already about food.
    if (word === "restaurant" && /house|grill|cafe|coffee|spot|kitchen|diner|bistro|buffet|food|bakery|deli|pizza/.test(said)) continue;
    also.push(word);
    if (also.length === 2) break;
  }
  const list = [kind, ...also].map(proper);
  const what = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  const where = at ? ` inside ${at.name}` : town ? ` in ${town}` : "";
  return `${an(what)}${where}.`;
}

/** What the card says the place is: our description first, the fact sentence next. */
export function placeAboutText(place, extra) {
  const pick = [extra && extra.editorial, extra && extra.facts && extra.facts.about, place && place._invEditorial]
    .map((v) => (typeof v === "string" ? v.trim() : "")).find(Boolean);
  if (pick) return pick;
  // Until the lookup answers, hold the space rather than swap a sentence in front of the reader.
  return extra ? placeFactSentence(place) : "";
}
