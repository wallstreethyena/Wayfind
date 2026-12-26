// lib/valentines.js: Valentine's Day in Florida 2027 pages (owner, 2026-11-27:
// "we should be building ... a Valentine's in Florida page ... so that we can
// sell the events", built early so the page has time to rank, and built to
// rank at the top, not just rank).
//
// What the page answers for "valentine's day in florida" and "valentine's day
// <city>": WHEN (Sunday, Feb 14, 2027, with Presidents Day on Monday, Feb 15
// making a three day weekend), WHAT TO BOOK (romantic Viator experiences by
// area) and WHAT IS ON (curated events running that weekend).
//
// Real data only:
// - Events are curated wf_events rows running at least one day of Fri Feb 12
//   to Mon Feb 15, 2027, behind the same trusted / Florida / upcoming gates as
//   /florida-events (isEligible + isFloridaEvent). Dates, prices and times come
//   from the row; nothing is invented and nothing is labeled sold out.
// - Experiences are real Viator products already in wf_experiences (provider
//   viator, link_ok true, read 2026-11-27). Each books through
//   /api/commerce/go by opaque product code (commerceHref), so the partner URL
//   never reaches the page, and the go route re-reads the row and fails closed
//   if the nightly sweep later proves the product dead. No dates are claimed
//   for them: Viator shows which days run, so the button is "See availability".
//   Area comes from the product's own title or Viator destination, never the
//   contaminated city field (several Fort Lauderdale, Bonita Springs and Key
//   Largo products carry "Panama City").
// Options, not orders: experiences sort by rating then review count, events by
// start date. Commission never orders anything.
import { commerceHref } from "./commerce.js";
import { isDeniedViatorSku } from "./viatorDenylist.js";
import { tourDuration } from "./halloweenTours.js";
import { VIATOR_IMAGE_PREFIX_720, viatorPhotoMeta } from "./viatorImageUrl.js";
import { dateRangeLabel, eventDetailTicketAction, eventJsonLd, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { SPRING_BREAK_REGIONS } from "./springBreak.js";
import { fitSeoTitle, pickSeoTitle } from "./seoTitleFit.js";
import { railScoreOf } from "./railRank.js";
import { toDisplayScore } from "./score.js";
import { placePath } from "./placePaths.js";
import { ownedPlacePhotoSrc } from "./placePhoto.js";
import { stayOptions, homesSurfaceFor, stayNightLabel } from "./stayNearby.js";

export const VALENTINES_DAY = "2027-02-14"; // a Sunday
export const VALENTINES_FROM = "2027-02-12"; // Friday
export const VALENTINES_TO = "2027-02-15"; // Presidents Day, Monday (third Monday of February)
export const VALENTINES_CONTENT_UPDATED = "2026-12-16"; // factual content date (2026-12-16: popular date ideas, romantic restaurants, weekend stays)
export const VALENTINES_HUB_PATH = "/valentines-day-in-florida";
export const VALENTINES_SURFACE = "valentines_hub";
export const VALENTINES_PAGE_KEY = "valentines-day-in-florida";
export const VALENTINES_MIN_REGION_ITEMS = 3;
export const VALENTINES_CTA = "See availability ↗";

// Dinner and evening links per area: Wayfind's own ranked restaurant and
// things to do pages. Only slugs those routes publish (app/restaurants/[city]
// and app/things-to-do/[city] are static, dynamicParams false), checked
// against landingCityParams on 2026-11-27; an area without one gets no block.
const DINNER = Object.freeze({
  "tampa-bay": { restaurants: [["tampa", "Tampa"], ["st-petersburg", "St. Petersburg"]], things: [["tampa", "Tampa"], ["clearwater", "Clearwater"]] },
  orlando: { restaurants: [["orlando", "Orlando"]], things: [["orlando", "Orlando"]] },
  miami: { restaurants: [["miami", "Miami"]], things: [["miami", "Miami"]] },
  "sarasota-bradenton": { restaurants: [["sarasota", "Sarasota"], ["siesta-key", "Siesta Key"], ["bradenton", "Bradenton"], ["anna-maria-island", "Anna Maria Island"]], things: [["sarasota", "Sarasota"]] },
  southwest: { restaurants: [["naples", "Naples"], ["fort-myers", "Fort Myers"]], things: [["naples", "Naples"], ["fort-myers", "Fort Myers"]] },
  jacksonville: { restaurants: [["st-augustine", "St. Augustine"], ["jacksonville", "Jacksonville"]], things: [["jacksonville", "Jacksonville"]] },
});
const dinnerLinks = (id) => {
  const d = DINNER[id];
  if (!d) return [];
  return [
    ...d.restaurants.map(([slug, name]) => ({ key: "r-" + slug, href: "/restaurants/" + slug, label: "Restaurants in " + name })),
    ...d.things.map(([slug, name]) => ({ key: "t-" + slug, href: "/things-to-do/" + slug, label: "Things to do in " + name })),
  ];
};

// The same ten Florida areas (and city lists) as the spring break pages, so
// one city never lands in two areas across Wayfind's seasonal pages.
// 2026-12-04 sitemap crawl: titles past about 60 characters and descriptions
// past 170 were cut by Google. The <title> keeps the heading's first words and
// drops from the end (lib/seoTitleFit.js); the description is the richest of
// the same sentence's wordings that fits 160 characters. Same facts in each.
export function valentinesSearchTitle(place) {
  const head = `Valentine's Day in ${place} 2027`;
  return fitSeoTitle([`${head}: Romantic Ideas`, `${head}: Date Ideas`, `${head}: Events`, head], { budget: 50 });
}
export const VALENTINES_DESCRIPTION_MAX = 155;
const valentinesRegionDescription = (place) => pickSeoTitle([
  `Plan Valentine's Day 2027 in ${place}: sunset cruises and date ideas you can book, events on Valentine's weekend (Feb 12 to 15) and where to eat, all checked by Wayfind.`,
  `Plan Valentine's Day 2027 in ${place}: sunset cruises and date ideas you can book, events on Valentine's weekend (Feb 12 to 15) and where to eat.`,
  `Plan Valentine's Day 2027 in ${place}: sunset cruises and date ideas to book, events on Valentine's weekend (Feb 12 to 15) and where to eat.`,
  `Valentine's Day 2027 in ${place}: sunset cruises and date ideas to book, Valentine's weekend events (Feb 12 to 15) and where to eat.`,
  `Valentine's Day 2027 in ${place}: sunset cruises, date ideas, weekend events (Feb 12 to 15) and dining.`,
], VALENTINES_DESCRIPTION_MAX);

export const VALENTINES_REGIONS = Object.freeze(SPRING_BREAK_REGIONS.map((r) => Object.freeze({
  id: r.id, label: r.label, place: r.place, cities: r.cities,
  title: `Valentine's Day in ${r.label} 2027: Romantic Things to Do and Events`,
  searchTitle: valentinesSearchTitle(r.label),
  description: valentinesRegionDescription(r.place),
  dinner: dinnerLinks(r.id),
})));

const IMG = VIATOR_IMAGE_PREFIX_720;
const IMAGE_RX = /^https:\/\/(?:media-cdn\.tripadvisor\.com|dynamic-media-cdn\.tripadvisor\.com|media\.tacdn\.com|cache-graphicslib\.viator\.com)\//;
const CODE_RX = /^\d+P\d+$/;

// code, Wayfind display name (dash free), area id, start town, snapshot
// fromPrice USD, rating, reviews, minutes, image path, one line why go (facts
// from the product itself: what it is, where, how long).
export const VALENTINES_EXPERIENCES = Object.freeze([
  ["294808P1", "Island Sunset and Skyway Light Show Cruise", "tampa-bay", "St. Petersburg", 85, 4.9, 2426, 180, "10/15/67/02.jpg", "Three hours on the water from St. Pete: watch the sun go down over the islands, then the Sunshine Skyway bridge light up after dark."],
  ["173028P3", "Clear Kayak Sunset and Glow Tour at Shell Key", "tampa-bay", "St. Petersburg", 89, 5, 759, 90, "0e/a4/32/84.jpg", "Paddle a see through kayak at Shell Key Preserve as the sun sets, then glide back with the kayak lit from below."],
  ["30627P3", "Semi Private Sunset Cruise in St. Pete", "tampa-bay", "St. Petersburg", 79, 4.9, 485, 120, "11/cc/8a/e0.jpg", "A two hour sunset cruise in a small group, a quieter way to share the sunset than a big party boat."],
  ["172289P1", "Sunset Sail on the Schooner Clearwater", "tampa-bay", "Clearwater", 80, 4.9, 281, 120, "r/32/86/d2/3e/caption.jpg", "Two hours under sail off Clearwater Beach on a classic schooner, timed for sunset over the Gulf."],
  ["186615P1", "Clear Kayak Sunset Tour on the Winter Park Lakes", "orlando", "Winter Park", 80, 5, 202, 120, "0b/7f/d0/23.jpg", "Paddle the canals of the Winter Park Chain of Lakes in a clear kayak at golden hour, past lakeside mansions."],
  ["105290P16", "Date Night Glow Kayak or Paddleboard with Champagne", "orlando", "Orlando", 80, 5, 21, 120, "15/c6/16/55.jpg", "A two hour LED lit clear kayak or paddleboard outing near Orlando, sold as a date night with champagne."],
  ["5039P2", "Sunset Airboat Ride near Orlando", "orlando", "Orlando", 80, 4.7, 170, 60, "12/05/0a/da.jpg", "One hour skimming the marsh by airboat at sunset, a wild Florida date away from the theme parks."],
  ["288880P2", "Private Sunset or Night Boat Cruise in Miami", "miami", "Miami", 215, 4.9, 682, 120, "r/33/cc/ad/19/caption.jpg", "Two hours on Biscayne Bay with just your group, past the skyline and the Venetian Islands at sunset or after dark."],
  ["150219P1", "Biscayne Bay Sail with Snorkeling", "miami", "Miami", 129, 4.9, 463, 210, "07/a0/59/71.jpg", "A small sailboat outing on Biscayne Bay with a snorkel stop, three and a half hours off the mainland."],
  ["231628P3", "Private Sunset Helicopter Tour over Miami Beach", "miami", "Miami", 314, 5, 30, 40, "r/33/2e/03/57/caption.jpg", "Forty minutes in the air over Miami Beach at sunset, private to your party."],
  ["136885P1", "Siesta Key Electric Bike Sunset Tour", "sarasota-bradenton", "Siesta Key", 80, 4.9, 1110, 120, "07/18/e1/45.jpg", "Ride e-bikes around Siesta Key with a guide and end on the sand for sunset."],
  ["203023P2", "Anna Maria Island Dolphin Sunset Boat Tour", "sarasota-bradenton", "Anna Maria Island", 58, 4.9, 446, 120, "09/6f/7e/e2.jpg", "Two hours looking for dolphins off Anna Maria Island, timed so the cruise ends at sunset."],
  ["454941P1", "Sunset Kayaking with Dolphins in Sarasota", "sarasota-bradenton", "Sarasota", 60, 5, 163, 120, "12/4a/2c/15.jpg", "A guided two hour sunset paddle in Sarasota's bay waters, where dolphins often feed at dusk."],
  ["243393P3", "Clear Kayak Sunset and Light Tour near Fort Myers Beach", "southwest", "Bonita Springs", 79, 5, 68, 120, "12/29/9f/60.jpg", "Two hours in a lit clear kayak from Bonita Springs toward Fort Myers Beach, starting at sunset."],
  ["416124P10", "Glow Kayak Sunset Paddle in Bonita Springs", "southwest", "Bonita Springs", 95, 5, 74, 150, "13/dd/15/4d.jpg", "A guided glow kayak paddle through the Bonita Springs backwaters as the light fades."],
  ["72655P4", "Sunset Cruise of St. Augustine", "jacksonville", "St. Augustine", 43, 4.8, 1368, 90, "07/c6/72/e8.jpg", "Ninety minutes on Matanzas Bay at sunset, with the old city, the fort and the Bridge of Lions in view."],
  ["72655P3", "Wine Tasting Cruise in St. Augustine", "jacksonville", "St. Augustine", 49, 4.9, 481, 90, "0b/39/db/5f.jpg", "A ninety minute cruise around St. Augustine's waterfront with a wine tasting on board."],
  ["64386P2", "Red Boat Adults Only Sunset Cruise in St. Augustine", "jacksonville", "St. Augustine", 42, 4.9, 359, 90, "12/d5/93/f6.jpg", "A ninety minute bring your own drinks sunset cruise in St. Augustine, with adults only departures."],
  ["275077P2", "Sunset Catamaran Sail in Cocoa Beach", "space-coast-daytona", "Cocoa Beach", 56, 4.9, 188, 120, "14/cb/08/88.jpg", "Two hours under sail on the Banana River at sunset, a short drive from Orlando."],
  ["353227P2", "Cocoa Beach Sunset Boat Tour", "space-coast-daytona", "Cocoa Beach", 39, 4.9, 337, 120, "10/0b/6f/83.jpg", "A two hour sunset boat tour from Cocoa Beach through the river and mangroves."],
  ["5508814P3", "Key West Sunset Sail on the Schooner Appledore", "keys", "Key West", 89, 5, 363, 120, "r/33/a2/af/08/caption.jpg", "Two hours under sail off Key West on a classic tall ship, timed for the famous sunset."],
  ["103151P2", "Key West Sunset Sail Cruise", "keys", "Key West", 95, 4.9, 294, 120, "0e/1a/77/63.jpg", "A two hour sunset sail out of Key West harbor."],
  ["5617365P2", "Florida Keys Sunset Cruise with Champagne and Seafood", "keys", "Key West", 85, 5, 26, 120, "17/0b/4c/92.jpg", "A two hour sunset cruise in the Keys with a champagne toast and seafood on board."],
  ["329308P2", "Private Sunset Cruise in Key Largo", "keys", "Key Largo", 449, 5, 46, 120, "0d/5c/d6/f8.jpg", "Two hours on a private boat off Key Largo at sunset, just the two of you or your group."],
].map(([code, name, region, place, fromPrice, rating, reviews, minutes, image, pitch]) => Object.freeze({
  code, name, region, place, fromPrice, rating, reviews, minutes, image: image ? IMG + image : null, pitch,
})));

// 2026-12-16 (owner, voice: "the top most popular Valentine attractions in
// Florida ... restaurants and anything that is like romantic and for
// Valentine's"). Two additions, both built only from rows Wayfind holds.
//
// 1. MOST POPULAR DATE IDEAS (statewide). Popularity is real demand: the
//    experiences above sorted by how many people booked and reviewed them on
//    Viator, one per area so the list spans the state. Commission never enters.
//
// 2. ROMANTIC RESTAURANTS (per area). Existing wf_inventory places picked for
//    a Valentine's dinner (fine dining, candlelit or chandeliered rooms, live
//    piano, tasting menus, water views), each holding a stored, credited photo
//    (wf_google_photo_store ready) on 2026-12-16. Only the place id, the area,
//    the town and Wayfind's own one line pitch live here: name, status, rating
//    and score are read live per request (lib/valentinesData.js), so a closed
//    or excluded place leaves the page and nothing Google owns is frozen in
//    code. Several picks per area, ordered by the Wayfind Score (rail rank
//    law: score, then reviews). An area with fewer than
//    VALENTINES_MIN_RESTAURANTS live picks shows none, never a thin box.
export const VALENTINES_MIN_RESTAURANTS = 3;
export const VALENTINES_TOP_PICKS_MAX = 8;
export const VALENTINES_STAY_SURFACE = "valentines_stay";
export const VALENTINES_STAY_NIGHT = "2027-02-13"; // Saturday, the night before Valentine's Day

// place id, area id, display name, town, Wayfind's pitch (own words, facts from
// the place's own listing; no dashes, no "best").
export const VALENTINES_RESTAURANTS = Object.freeze([
  ["ChIJv2xtEA_DwogR0hcF-qtDwgo", "tampa-bay", "Donatello", "Tampa", "Old school Italian with live music and waiters in tuxedos under stucco arches."],
  ["ChIJ08ZCkIXEwogRjvTfGfUb6Pk", "tampa-bay", "Mise en Place", "Tampa", "Chef Marty Blitz's refined New American dining room downtown."],
  ["ChIJ3SpvbYPhwogRS17En4FSzVI", "tampa-bay", "Il Ritorno", "St. Petersburg", "Contemporary Italian in St. Pete, with a tasting menu for a long dinner."],
  ["ChIJ1wNIe6LlwogRDwbsEut7BgE", "tampa-bay", "Bascom's Chop House", "Clearwater", "Aged Angus steaks, seafood and a deep wine list."],
  ["ChIJ0Ts6lqTZwogRCYwOKw7pW2g", "tampa-bay", "Circles Waterfront Restaurant", "Apollo Beach", "Seafood with outdoor tables and water views on Tampa Bay."],
  ["ChIJfae0pxd-3YgR1ZtP2RQreIY", "orlando", "Victoria & Albert's", "Bay Lake", "A fixed price New American dinner in Victorian rooms at Disney's Grand Floridian."],
  ["ChIJiUsFyoxw54gRZkdiXjdedfk", "orlando", "Christner's Prime Steak & Lobster", "Orlando", "Steak and lobster in refined dining rooms with live piano music."],
  ["ChIJJbENa3J_3YgRSkhtjqe5LAs", "orlando", "Bull & Bear", "Orlando", "The Waldorf Astoria's steakhouse, with clubby rooms lit by chandeliers."],
  ["ChIJybdWzm2D54gRqrCT-iqpvx8", "orlando", "Chef's Table at the Edgewater", "Winter Garden", "A small set price dinner menu in the historic Edgewater Hotel."],
  ["ChIJT8zbHlex2YgRbmlvb54NTIY", "miami", "COTE Miami", "Miami Design District", "Korean steakhouse in the Design District, grilled at your table."],
  ["ChIJaSnpyl632YgRXs-pFumdXn0", "miami", "Ossobuco Miami", "Miami", "Steakhouse with an Italian accent: dry aged cuts, the namesake ossobuco and old school service."],
  ["ChIJEaB8S0bH2YgRPma2JjRRJwk", "miami", "Daniel's Miami", "Coral Gables", "A Coral Gables steakhouse for a classic night out."],
  ["ChIJBYVw3_rj2IgR2ktCxXVxTwE", "palm-beach", "Le Sorelle", "Boca Raton", "Italian restaurant in downtown Boca Raton."],
  ["ChIJkS3l6DTY2IgRQWfm7sTzel4", "palm-beach", "Paradiso Ristorante", "Lake Worth Beach", "Elegant Italian in a calm room with a wall wide mural of the old country."],
  ["ChIJVahWpJrW2IgRDNx47VS9M8U", "palm-beach", "Sant Ambroeus", "Palm Beach", "Milanese restaurant and cafe on Palm Beach island."],
  ["ChIJgT780c7X2IgR-QnWtks8ARw", "palm-beach", "La Goulue", "Palm Beach", "French bistro on Palm Beach island."],
  ["ChIJfc8Yu5oTw4gRUcKlwcQ0SFw", "sarasota-bradenton", "Harry's Continental Kitchens", "Longboat Key", "A small, romantic dining room with a patio on Longboat Key."],
  ["ChIJtfkt0gtqw4gR7ahgP_8U2a0", "sarasota-bradenton", "Summer House Steak & Seafood", "Siesta Key", "Stylish Siesta Key room for steak, seafood and cocktails."],
  ["ChIJ2dVp8dMXw4gRzka4NWMK_hU", "sarasota-bradenton", "Château 13", "Bradenton", "European inspired dinners with a long wine list."],
  ["ChIJh5vOBgBBw4gRsaWEpqziL28", "sarasota-bradenton", "Ocean Prime", "Sarasota", "Steak and seafood with a long wine list in downtown Sarasota."],
  ["ChIJDY9hh6YZ24gRY9maOt4hZfw", "southwest", "Petar's Restaurant", "Bonita Springs", "Fine dining in Bonita Springs."],
  ["ChIJVx4vtnob24gRAMimnaYYceo", "southwest", "The Bohemian", "Bonita Springs", "Wine bar and restaurant in Bonita Springs."],
  ["ChIJ7wS3CF8Y24gRuHTLhvhi0UM", "southwest", "Coconut Jack's Waterfront Grille", "Bonita Springs", "Seafood with sunset views over the Estero Bay mangroves."],
  ["ChIJg6DM2au35YgRw6G-lw3oAIE", "jacksonville", "Rue Saint Marc", "Jacksonville", "French restaurant in Jacksonville's San Marco."],
  ["ChIJ_6ecL3e35YgRC8tiZniNqDs", "jacksonville", "River & Post", "Jacksonville", "Dinner downstairs, then sunset drinks on the rooftop over the St. Johns River."],
  ["ChIJ8aLBaJYn5IgR60p2CS_RHIw", "jacksonville", "Harry's Seafood, Bar & Grille", "St. Augustine", "New Orleans style seafood in a historic building near the St. Augustine bayfront."],
].map(([placeId, region, name, town, pitch]) => Object.freeze({ placeId, region, name, town, pitch })));

const PLACE_TYPE_LABEL = Object.freeze({
  fine_dining_restaurant: "Fine dining", steak_house: "Steakhouse", italian_restaurant: "Italian",
  french_restaurant: "French", seafood_restaurant: "Seafood", wine_bar: "Wine bar",
  american_restaurant: "New American", bar: "Rooftop and dinner", restaurant: "Restaurant",
});
const PRICE_SIGNS = ["", "$", "$$", "$$$", "$$$$"];

/**
 * One restaurant card from its snapshot pick and the live wf_inventory row.
 * No live row (read failed, or the place left the library), a place that is
 * not operating, or one Wayfind excluded: no card.
 */
export function valentinesRestaurantCard(base, live) {
  if (!base || !live || live.excluded === true) return null;
  const status = String(live.status || "").toUpperCase();
  if (status && status !== "OPERATIONAL") return null;
  const signals = live.signals && typeof live.signals === "object" ? live.signals : {};
  const rating = Number(signals.rating);
  const reviews = Number(signals.reviews);
  if (!(rating > 0) || !(reviews > 0)) return null;
  const score = toDisplayScore(railScoreOf({ rating, reviews, wfScore: signals.wfScore }));
  const photo = ownedPlacePhotoSrc(base.placeId, 1200, true);
  if (!photo) return null;
  const priceNum = Number(signals.priceNum);
  const text = [base.name, base.pitch, base.town].join(" ");
  if (DASH_RX.test(text) || /\bbest\b|#1/i.test(text)) return null;
  return {
    key: "vr:" + base.placeId,
    id: base.placeId,
    name: base.name,
    region: base.region,
    town: base.town,
    pitch: base.pitch,
    type: PLACE_TYPE_LABEL[live.primary_type] || "Restaurant",
    price: PRICE_SIGNS[priceNum] || "",
    rating,
    reviews,
    score,
    photo,
    href: placePath(base.placeId),
  };
}

const byScore = (a, b) => ((b.score ?? -1) - (a.score ?? -1)) || (b.reviews - a.reviews) || a.name.localeCompare(b.name);

/** The statewide most popular list: most reviewed experience per area, most reviewed first. */
export function valentinesTopPicks(experiences, max = VALENTINES_TOP_PICKS_MAX) {
  const seen = new Set();
  const out = [];
  for (const card of [...(experiences || [])].sort((a, b) => (b.reviews - a.reviews) || a.name.localeCompare(b.name))) {
    if (!card || seen.has(card.region)) continue;
    seen.add(card.region);
    out.push(card);
    if (out.length >= max) break;
  }
  return out;
}

// One city center per area for the hotel and Vrbo box (no venue implied).
export const FLORIDA_AREA_CENTERS = Object.freeze({
  "tampa-bay": { name: "St. Petersburg", lat: 27.7676, lng: -82.6403 },
  orlando: { name: "Orlando", lat: 28.5384, lng: -81.3789 },
  miami: { name: "Miami", lat: 25.7617, lng: -80.1918 },
  "palm-beach": { name: "West Palm Beach", lat: 26.7153, lng: -80.0534 },
  "sarasota-bradenton": { name: "Sarasota", lat: 27.3364, lng: -82.5307 },
  southwest: { name: "Naples", lat: 26.142, lng: -81.7948 },
  jacksonville: { name: "St. Augustine", lat: 29.8946, lng: -81.3145 },
  "space-coast-daytona": { name: "Cocoa Beach", lat: 28.32, lng: -80.6076 },
  panhandle: { name: "Destin", lat: 30.3935, lng: -86.4958 },
  keys: { name: "Key West", lat: 24.5551, lng: -81.78 },
});

/** Hotels (Stay22) and, where a verified market covers it, Vrbo homes for Valentine's Saturday night in one area. */
export function valentinesStay(regionId, today) {
  const base = FLORIDA_AREA_CENTERS[regionId];
  if (!base) return null;
  const surface = VALENTINES_STAY_SURFACE;
  const homesSurface = homesSurfaceFor(surface);
  const opts = stayOptions({
    surface, homesSurface, content: "vday-" + regionId, lat: base.lat, lng: base.lng,
    address: `${base.name}, FL`, city: base.name, start: VALENTINES_STAY_NIGHT, ...(today ? { today } : {}),
  });
  if (!opts) return null;
  return { city: base.name, content: "vday-" + regionId, hotels: opts.hotels, homes: opts.homes, homesSurface, surface, nights: stayNightLabel(opts.hotels.dates) };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const normCity = (c) => String(c || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
const CITY_TO_REGION = new Map(VALENTINES_REGIONS.flatMap((r) => r.cities.map((c) => [c, r.id])));
export const valentinesRegionForCity = (city) => CITY_TO_REGION.get(normCity(city)) || null;
export const valentinesRegion = (id) => VALENTINES_REGIONS.find((r) => r.id === id) || null;
export const valentinesRegionPath = (id) => VALENTINES_HUB_PATH + "/" + id;

/** A row running at least one day of Valentine's weekend (Fri Feb 12 to Mon Feb 15, 2027). */
export function inValentinesWindow(row, from = VALENTINES_FROM, to = VALENTINES_TO) {
  const start = String(row?.start_date || "");
  const end = String(row?.end_date || row?.start_date || "");
  return ISO_DAY.test(start) && start <= to && end >= from;
}

const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthDay = (d) => `${M[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

function priceLabel(row) {
  if (row.is_free === true) return "Free";
  const min = row.price_min == null ? null : Number(row.price_min);
  if (Number.isFinite(min) && min > 0) return "From $" + (Number.isInteger(min) ? min : min.toFixed(2));
  return null;
}

function eventCard(row, today) {
  // Santa's Christmas Lane closes December 24, even though the snow park
  // runs into February. Keep the winter-season detail and ticket routes intact.
  // Valentine's Day schedule: https://snowcatridge.com/events/2027-02-14/?shortcode=540bc11f
  const isSnowcatValentines = row.event_id === "snowcat-ridge-2026";
  const hook = isSnowcatValentines
    ? "Real snow and a 400 foot tubing hill in Dade City. The park lists 10 a.m. to 8 p.m. on February 14."
    : row.card_hook || null;
  const ticket = eventDetailTicketAction(row, { surface: VALENTINES_SURFACE, today });
  const end = row.end_date && row.end_date !== row.start_date ? row.end_date : null;
  // A season that opened before the weekend (a snow park, a fair) shows the
  // weekend's first day, so the badge never suggests it starts in November.
  const shown = row.start_date < VALENTINES_FROM ? VALENTINES_FROM : row.start_date;
  return {
    key: "wf:" + row.event_id,
    source: "curated",
    id: row.event_id,
    name: row.event_name,
    city: row.city,
    venue: row.venue || null,
    region: valentinesRegionForCity(row.city),
    start: row.start_date,
    badge: { top: monthDay(shown), bottom: row.start_date < VALENTINES_FROM ? "open" : (end ? "to " + monthDay(end) : "2027") },
    when: dateRangeLabel(row),
    price: priceLabel(row),
    hook,
    fireworks: false,
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null,
    officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow", seller: null } : null,
    centralTime: false,
    jsonLd: eventJsonLd(isSnowcatValentines ? { ...row, editorial_summary: hook } : row),
  };
}

export function valentinesExperienceHref(code) {
  if (!CODE_RX.test(String(code || ""))) return null;
  if (isDeniedViatorSku(code)) return null;
  return commerceHref({ provider: "viator", offerId: code, surface: VALENTINES_SURFACE, contentId: "vday-" + code, page: VALENTINES_PAGE_KEY });
}

const DASH_RX = /[‒-―−]|\s-\s/;

/**
 * One experience card from a snapshot row, overlaid by its live wf_experiences
 * row when the read ran. A row the sweep marked dead, one that left the
 * catalogue, or one with no positive price drops the card.
 */
export function valentinesExperienceCard(base, live) {
  if (!base) return null;
  if (live === undefined) return null; // the read ran and the product is gone
  if (live && (live.link_ok === false || ("from_price" in live && !(Number(live.from_price) > 0)))) return null;
  const price = live && Number(live.from_price) > 0 ? Number(live.from_price) : base.fromPrice;
  if (!(Number(price) > 0)) return null;
  const href = valentinesExperienceHref(base.code);
  if (!href) return null;
  const rating = live && Number(live.rating) > 0 ? Number(live.rating) : base.rating;
  const reviews = live && Number(live.reviews) > 0 ? Number(live.reviews) : base.reviews;
  const minutes = live && Number(live.duration_min) > 0 ? Number(live.duration_min) : base.minutes;
  const liveImage = live && IMAGE_RX.test(String(live.image || "")) ? live.image : null;
  const image = viatorPhotoMeta(liveImage || base.image || "");
  const card = {
    key: "vx:" + base.code,
    id: base.code,
    name: base.name,
    region: base.region,
    place: base.place,
    pitch: base.pitch,
    duration: tourDuration(minutes),
    rating,
    reviews,
    price: "From $" + Math.round(price),
    image: image.src ? { src: image.src, width: image.width, height: image.height, alt: "Photo of " + base.name + " from Viator" } : null,
    href,
    cta: VALENTINES_CTA,
  };
  const text = [card.name, card.pitch, card.place, card.cta].join(" ");
  if (DASH_RX.test(text) || /\bbest\b|#1|sold out/i.test(text)) return null;
  return card;
}

const byRating = (a, b) => (b.rating - a.rating) || (b.reviews - a.reviews) || a.name.localeCompare(b.name);

/**
 * The page model. `liveExperiences` is a Map of product_code to live row, or
 * null when the read could not run (then the snapshot stands).
 */
export function valentinesModel(rows, today, { now = new Date(), liveExperiences = null, livePlaces = null } = {}) {
  if (!ISO_DAY.test(String(today || ""))) throw new Error("valentinesModel requires an Eastern calendar date");
  const seen = new Set();
  const events = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && inValentinesWindow(row) && isEligible(row, { now }) && isFloridaEvent(row))
    .filter((row) => (seen.has(row.event_id) ? false : (seen.add(row.event_id), true)))
    .map((row) => eventCard(row, today))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  const experiences = VALENTINES_EXPERIENCES
    .map((base) => valentinesExperienceCard(base, liveExperiences ? liveExperiences.get(base.code) : null))
    .filter(Boolean);
  const restaurants = livePlaces
    ? VALENTINES_RESTAURANTS.map((base) => valentinesRestaurantCard(base, livePlaces.get(base.placeId))).filter(Boolean)
    : [];
  const open = today <= VALENTINES_TO;
  const regions = VALENTINES_REGIONS.map((region) => {
    const regionEvents = events.filter((c) => c.region === region.id);
    const regionExperiences = experiences.filter((c) => c.region === region.id).sort(byRating);
    const regionRestaurants = restaurants.filter((c) => c.region === region.id).sort(byScore);
    // Restaurants never decide whether an area page exists (that stays the
    // bookable and dated listings), so a dinner read hiccup cannot 404 a page.
    const count = regionEvents.length + regionExperiences.length;
    return {
      ...region, path: valentinesRegionPath(region.id), events: regionEvents, experiences: regionExperiences,
      restaurants: regionRestaurants.length >= VALENTINES_MIN_RESTAURANTS ? regionRestaurants : [],
      count, hasPage: open && count >= VALENTINES_MIN_REGION_ITEMS,
    };
  });
  return { today, events, experiences, topPicks: valentinesTopPicks(experiences), regions, elsewhere: events.filter((c) => !c.region) };
}

export function valentinesRegionPageIds(model) {
  return model.regions.filter((r) => r.hasPage).map((r) => r.id);
}

// Questions people search, answered only with dates and listings Wayfind holds.
export function valentinesFaq(model) {
  const free = model.events.filter((c) => c.price === "Free").map((c) => c.name);
  const cruises = model.experiences.filter((c) => /\b(cruise|sail)\b/i.test(c.name)).map((c) => c.place);
  const towns = [...new Set(cruises)].slice(0, 5);
  const list = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
  // Name events that start on the weekend first (a season already open is not
  // news), then ones in a named area with a ticket button. Never by commission:
  // a ticket button only means the reader can act on the name.
  // Names with their own commas, colons or dashes would garble the sentence.
  const weight = (c) => (/[,:;\u2012-\u2015-]/.test(c.name) ? -8 : 0) + (c.start >= VALENTINES_FROM ? 4 : 0) + (c.region ? 2 : 0) + (c.ticket ? 1 : 0);
  const named = [...model.events].sort((a, b) => weight(b) - weight(a) || a.start.localeCompare(b.start)).slice(0, 4).map((c) => c.name);
  const faq = [
    { q: "What day is Valentine's Day 2027?", a: "Valentine's Day 2027 is Sunday, February 14. Presidents Day follows on Monday, February 15, so many people have a three day weekend from Friday, February 12." },
    { q: "Should I celebrate on Saturday or Sunday?", a: "With February 14 on a Sunday, you can choose Saturday night, Sunday brunch or a Sunday sunset. Whichever you pick, book dinner and any cruise early, and ask whether the restaurant serves a set Valentine's menu that night." },
  ];
  if (towns.length) faq.push({ q: "What are romantic things to do in Florida for Valentine's Day?", a: `A sunset cruise or sail is the classic Florida date, and Wayfind lists ones you can book in ${list(towns)}. Clear kayak glow tours, e-bike sunset rides and a private boat are the other popular picks. Each listing above shows the price from, the length and the rating on Viator.` });
  const top = (model.topPicks || []).slice(0, 3);
  if (top.length >= 2) faq.push({ q: "What are the most popular Valentine's date ideas in Florida?", a: `By how many couples have booked and reviewed them on Viator, the most popular Valentine's date ideas Wayfind lists are ${list(top.map((c) => `the ${c.name} from ${c.place} (${c.reviews.toLocaleString("en-US")} reviews)`))}. The list near the top of this page shows one favorite from each part of Florida.` });
  const dinners = model.regions.filter((r) => r.restaurants && r.restaurants.length).map((r) => r.restaurants[0]);
  if (dinners.length >= 2) faq.push({ q: "Where should we go for a romantic Valentine's dinner in Florida?", a: `Wayfind picks several romantic restaurants in each area, such as ${list(dinners.slice(0, 4).map((c) => `${c.name} in ${c.town}`))}. Valentine's weekend books up early, so reserve as soon as tables open and ask whether the restaurant serves a set menu that night.` });
  if (model.events.length) faq.push({ q: "What events are on in Florida on Valentine's weekend 2027?", a: `Wayfind has ${model.events.length} events running between February 12 and 15, 2027${free.length ? `, ${free.length} of them free` : ""}, including ${list(named)}. Pick your area above to see dates, places and tickets.` });
  faq.push({ q: "Is February a good time for a Florida Valentine's getaway?", a: "February is peak season across most of Florida, so hotels and sunset tours on Valentine's weekend can book up. Reserve a few weeks ahead, and pack a light jacket for evenings on the water." });
  return faq;
}

export function valentinesFaqSchema(faq) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}

const REGION_HIGHLIGHTS = Object.freeze({
  "tampa-bay": "Sunset sails, Skyway cruises and State Fair weekend",
  orlando: "Winter Park clear kayaks and airboat sunsets",
  miami: "Private Biscayne Bay cruises and skyline sails",
  "palm-beach": "Waterfront dining and early spring training prep",
  "sarasota-bradenton": "Siesta Key sunsets and Anna Maria dolphin tours",
  southwest: "Bonita Springs glow kayaks and Gulf beaches",
  jacksonville: "St. Augustine bay cruises and historic walks",
  "space-coast-daytona": "Cocoa Beach sails and Daytona 500 weekend",
  panhandle: "Quiet winter Gulf beaches and coastal dinners",
  keys: "Key West tall ship sails and Key Largo charters",
});

const REGION_CROSS_LINKS = Object.freeze({
  "tampa-bay": [
    { href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" },
    { href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 Tampa parade guide" },
    { href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" },
    { href: "/compare/clearwater-beach-vs-st-pete-beach", label: "Compare Clearwater Beach vs St. Pete Beach" },
    { href: "/spring-break-in-florida/tampa-bay", label: "Spring break 2027 in Tampa Bay" },
  ],
  orlando: [
    { href: "/compare/disney-world-vs-universal-orlando", label: "Compare Disney World vs Universal Orlando" },
    { href: "/compare/busch-gardens-vs-universal-orlando", label: "Compare Busch Gardens vs Universal Orlando" },
    { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
    { href: "/spring-break-in-florida/orlando", label: "Spring break 2027 in Orlando" },
  ],
  miami: [
    { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Compare Miami Beach vs Fort Lauderdale Beach" },
    { href: "/guides/jupiter-west-palm-beach-spring-training", label: "Jupiter and West Palm Beach spring training 2027" },
    { href: "/spring-break-in-florida/miami", label: "Spring break 2027 in Miami and Fort Lauderdale" },
  ],
  "palm-beach": [
    { href: "/guides/jupiter-west-palm-beach-spring-training", label: "Jupiter and West Palm Beach spring training 2027" },
    { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Compare Miami Beach vs Fort Lauderdale Beach" },
    { href: "/spring-break-in-florida/palm-beach", label: "Spring break 2027 in Palm Beach" },
  ],
  "sarasota-bradenton": [
    { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training 2027" },
    { href: "/compare/siesta-key-vs-anna-maria-island", label: "Compare Siesta Key vs Anna Maria Island" },
    { href: "/compare/sarasota-vs-st-petersburg", label: "Compare Sarasota vs St. Petersburg" },
    { href: "/compare/clearwater-beach-vs-siesta-key", label: "Compare Clearwater Beach vs Siesta Key" },
    { href: "/spring-break-in-florida/sarasota-bradenton", label: "Spring break 2027 in Sarasota and Bradenton" },
  ],
  southwest: [
    { href: "/compare/siesta-key-vs-anna-maria-island", label: "Compare Siesta Key vs Anna Maria Island" },
    { href: "/guides/florida-winter-beaches-2026", label: "Winter beach days in Florida 2027" },
    { href: "/spring-break-in-florida/southwest", label: "Spring break 2027 in Fort Myers and Naples" },
  ],
  jacksonville: [
    { href: "/guides/st-augustine-lighthouse-with-kids", label: "St. Augustine Lighthouse family guide" },
    { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
    { href: "/spring-break-in-florida/jacksonville", label: "Spring break 2027 in Jacksonville and St. Augustine" },
  ],
  "space-coast-daytona": [
    { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
    { href: "/guides/angell-phelps-chocolate-daytona-beach", label: "Angell & Phelps chocolate viewing in Daytona Beach" },
    { href: "/spring-break-in-florida/space-coast-daytona", label: "Spring break 2027 in Daytona and Space Coast" },
  ],
  panhandle: [
    { href: "/guides/florida-winter-beaches-2026", label: "Winter beach days in Florida 2027" },
    { href: "/spring-break-in-florida/panhandle", label: "Spring break 2027 in the Panhandle" },
  ],
  keys: [
    { href: "/guides/kermits-key-lime-pie-key-west", label: "Kermit's Key lime pie stops in Key West" },
    { href: "/guides/florida-winter-beaches-2026", label: "Winter beach days in Florida 2027" },
    { href: "/spring-break-in-florida/keys", label: "Spring break 2027 in the Florida Keys" },
  ],
});

export function valentinesRegionCrossLinks(regionId) {
  return REGION_CROSS_LINKS[regionId] || [];
}

/** Answer-first 40 to 60 word quick summary for the statewide Valentine's 2027 hub. */
export function valentinesQuickSummary(model) {
  const areas = model.regions.filter((r) => r.count > 0).length;
  const free = model.events.filter((c) => c.price === "Free").length;
  const evPart = model.events.length
    ? ` and ${model.events.length} weekend events${free ? ` (${free} free)` : ""}`
    : " plus weekend events as announced";
  return `Valentine's Day 2027 is Sunday, February 14, with Presidents Day Monday creating a Feb 12 to 15 long weekend. Wayfind lists ${model.experiences.length} bookable sunset tours${evPart} across ${areas} Florida areas. Reserve dinner and cruises early for peak February crowds, and keep indoor dining ready for cool nights.`;
}

/** Answer-first 40 to 60 word quick summary for one Valentine's 2027 regional page. */
export function valentinesRegionQuickSummary(region, view) {
  const parts = [];
  if (view.experiences.length) parts.push(`${view.experiences.length} bookable tours`);
  if (view.events.length) {
    const free = view.events.filter((e) => e.price === "Free").length;
    parts.push(`${view.events.length} Feb 12 to 15 events${free ? ` (${free} free)` : ""}`);
  }
  const counts = parts.length ? parts.join(" and ") : "curated Valentine's ideas";
  return `Valentine's Day 2027 in ${region.place} runs Feb 12 through Presidents Day Feb 15, with Feb 14 on Sunday. Wayfind tracks ${counts} here from official and Viator listings. Book dinner and sunset boats early for peak February demand, and keep an indoor dinner backup for breezy evenings.`;
}

/** Semantic HTML regional quick-facts rows for the statewide Valentine's 2027 table. */
export function valentinesQuickTableRows(model) {
  return model.regions
    .filter((r) => r.count > 0)
    .map((r) => {
      const prices = r.experiences
        .map((e) => Number(String(e.price || "").replace(/[^0-9.]/g, "")))
        .filter((n) => Number.isFinite(n) && n > 0);
      const minPrice = prices.length ? `From $${Math.min(...prices)}` : (r.events.some((e) => e.price === "Free") ? "Free events listed" : "Check event listing");
      return {
        id: r.id,
        label: r.label,
        href: r.hasPage ? r.path : "#vday-" + r.id,
        experiences: r.experiences.length,
        events: r.events.length,
        startingPrice: minPrice,
        bestFor: REGION_HIGHLIGHTS[r.id] || "Sunset cruises, dining and weekend events",
      };
    });
}

/** Regional visible + JSON-LD FAQ built strictly from verified dates and live region items. */
export function valentinesRegionFaq(region, view) {
  const free = view.events.filter((e) => e.price === "Free").length;
  const top = view.experiences[0];
  const faq = [
    {
      q: `What day is Valentine's Day 2027 in ${region.label}?`,
      a: `Valentine's Day 2027 falls on Sunday, February 14, with Presidents Day on Monday, February 15. Many visitors plan a three day weekend in ${region.place} from Friday, February 12 through Monday, February 15.`,
    },
  ];
  if (view.experiences.length && top) {
    faq.push({
      q: `What romantic experiences can you book in ${region.label} for Valentine's weekend?`,
      a: `Wayfind lists ${view.experiences.length} bookable sunset cruises and date experiences in ${region.place}, led by ${top.name} (${top.rating.toFixed(1)} stars on Viator, ${top.price}). Open any card above to check live dates and availability.`,
    });
  }
  if (view.events.length) {
    faq.push({
      q: `Are there free or ticketed Valentine's weekend events in ${region.label}?`,
      a: `Yes. Wayfind tracks ${view.events.length} verified ${region.label} events running between February 12 and 15, 2027${free ? `, including ${free} free listing${free === 1 ? "" : "s"}` : ""}. Check each event page for exact hours and organizer pricing.`,
    });
  }
  if (view.restaurants && view.restaurants.length) {
    const names = view.restaurants.slice(0, 3).map((c) => `${c.name} in ${c.town}`);
    faq.push({
      q: `What are romantic restaurants for Valentine's Day in ${region.label}?`,
      a: `Wayfind's romantic dinner picks in ${region.place} include ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}, ordered by the Wayfind Score. Each card shows the score, the Google rating and a link to the restaurant's page on Wayfind.`,
    });
  }
  faq.push({
    q: `How early should you book Valentine's dinner and cruises in ${region.label}?`,
    a: `February is peak winter season across Florida. Reserve restaurant tables and sunset boat departures several weeks ahead, ask whether restaurants run a fixed Valentine's menu, and pack a light jacket for cool evenings on the water.`,
  });
  return faq;
}
