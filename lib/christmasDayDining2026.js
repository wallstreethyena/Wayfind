// Restaurants open on Christmas Day 2026 in Tampa, St. Pete, Clearwater Beach,
// and Sarasota. One page, grouped by town. A room is listed only when its own
// site confirms December 25, 2026. Hours and prices are copied from that page.
// A missing price stays missing. Ranking is not for sale.
//
// Checked December 14, 2026. Third party roundups are not sources.
import { guideMapsUrl } from "./guidePlaceAddress.js";
import { toHookLine } from "./editorialHook.js";

export const CHRISTMAS_DAY_DINING_PATH = "/christmas-in-florida/open-christmas-day-restaurants";
export const CHRISTMAS_DAY = "2026-12-25";
export const CHRISTMAS_DAY_CHECKED = "December 2026";

export const CHRISTMAS_DAY_TOWNS = Object.freeze([
  { id: "tampa", label: "Tampa" },
  { id: "st-pete", label: "St. Pete" },
  { id: "sarasota", label: "Sarasota" },
]);

export const CHRISTMAS_DAY_DINING_PAGE = Object.freeze({
  title: "Open on Christmas Day 2026: Tampa Bay",
  h1: "Open on Christmas Day 2026",
  description: "Restaurants open on Christmas Day 2026 in Tampa, St. Pete, and Sarasota. Hours and prices come from each restaurant's own site.",
  intro: "Christmas Day is Friday, December 25, 2026. These plans come from each restaurant's own site. Call ahead, because holiday plans can change. Last checked December 2026. Ranking is not for sale. Places are grouped by town.",
  faq: Object.freeze([
    ["Should I call before I go?", "Yes. Holiday plans can change. The hours and prices here come from each restaurant's own site, last checked December 2026."],
    ["Does Wayfind rank these restaurants?", "No. Ranking is not for sale. Places are grouped by town, then by which hours cover more of the day."],
  ]),
});

const PLACES = [
  {
    id: "che-vita-tampa",
    name: "Che Vita",
    townId: "tampa",
    city: "Tampa",
    area: "Downtown Tampa",
    address: "211 North Tampa Street, Tampa, FL 33602",
    placeId: "",
    when: "Friday, December 25, 2026, 11 AM to 11 PM",
    price: "Adults $65++ per guest. Children $25++ per guest.",
    note: "Che Vita says holiday seating is limited and reservations are strongly recommended.",
    sourceUrl: "https://www.chevitatampa.com/event/christmas-dining-at-che-vita/",
    hook: "House made pasta and wood fired pizza, on a patio with yellow umbrellas",
    hookSource: "https://www.chevitatampa.com/private-dining/",
    photo: "",
    photoCredit: "",
  },
  {
    id: "elevage-soho-tampa",
    name: "Élevage SoHo Kitchen & Bar",
    townId: "tampa",
    city: "Tampa",
    area: "South Tampa",
    address: "1207 South Howard Avenue, Tampa, FL 33606",
    placeId: "ChIJE50sgWfDwogROsOdDVlh4EE",
    when: "Friday, December 25, 2026, 11 AM to 8 PM",
    price: "$120 per person. $25 for children 12 and under. Children under 5 are free.",
    note: "Family style menu at the Epicurean Hotel. The page date is Friday, December 25, on the hotel's 2026 events page.",
    sourceUrl: "https://www.epicureanhotel.com/events/2026/christmas-dinner/",
    hook: "Fresh seafood and steak with Mediterranean flavors, on a patio or in the dining rooms",
    hookSource: "https://www.marriott.com/en-us/hotels/tpaak-epicurean-hotel-autograph-collection/dining/",
    photo: "/place-photos/batch-2026-11-23-deep-w8/ChIJE50sgWfDwogROsOdDVlh4EE/of_3430683201246757.jpg",
    photoCredit: "Photo: Elevage SoHo Kitchen & Bar",
  },
  {
    id: "flor-fina-tampa",
    name: "Flor Fina",
    townId: "tampa",
    city: "Tampa",
    area: "Ybor City, Tampa",
    address: "1412 E 7th Ave, Tampa, FL 33605",
    placeId: "ChIJURhpS5XFwogRBgZp6FRcuTs",
    when: "Christmas Day, December 25, 2 PM to 8 PM",
    price: "$105 per adult. $15 per child ages 6 to 12. Complimentary for children 5 and under.",
    note: "The restaurant page says Christmas Day, December 25, and does not print the year. This check was December 14, 2026.",
    sourceUrl: "https://hotelhaya.com/events/flor-fina-christmas-day-family-style-feast/",
    hook: "Live fire Gulf Coast cooking and ceviches, under the bar's golden ceiling",
    hookSource: "https://hotelhaya.com/meetings-spaces/flor-fina/",
    photo: "/place-photos/batch-2026-11-23-deep-w1/ChIJURhpS5XFwogRBgZp6FRcuTs/of_ee7d30e0e85d7d19.jpg",
    photoCredit: "Photo: Flor Fina",
  },
  {
    id: "cassis-st-pete",
    name: "Cassis",
    townId: "st-pete",
    city: "St. Petersburg",
    area: "Downtown St. Petersburg",
    address: "170 Beach Dr NE, St. Petersburg, FL 33701",
    placeId: "ChIJV5THz53hwogR7Od9Cnr3QeM",
    when: "Friday, December 25, 2026, 8 AM to 5 PM",
    price: "The site does not state one set price. Brunch specials are available.",
    note: "",
    sourceUrl: "https://cassisstpete.com/news/christmas-dining-downtown-st-pete-2026/",
    hook: "A European brasserie with Mediterranean dishes, and a late night bar",
    hookSource: "https://cassisstpete.com/",
    photo: "/place-photos/batch-2026-11-23-deep-w8/ChIJV5THz53hwogR7Od9Cnr3QeM/of_98ccde8f1b308a4d.jpg",
    photoCredit: "Photo: Cassis Restaurant St. Pete",
  },
  {
    id: "luma-st-pete",
    name: "LUMA",
    townId: "st-pete",
    city: "St. Petersburg",
    area: "St. Petersburg",
    address: "6800 Sunshine Skyway Lane S, St. Petersburg, FL 33711",
    placeId: "ChIJSfI9j_cdw4gR4rFHv10TuhE",
    when: "Friday, December 25, 2026, 1 PM to 7 PM",
    price: "$75 per adult. $20 per child 12 and under.",
    note: "The page address says Christmas Eve, and the page itself is the Christmas Day menu.",
    sourceUrl: "https://www.lumastpete.com/events/christmas-eve-1/",
    hook: "Mediterranean inspired cooking at SkyBeach Resort, with a dock for arriving by boat",
    hookSource: "https://www.lumastpete.com/",
    photo: "/place-photos/batch-2026-11-23-deep-w8/ChIJSfI9j_cdw4gR4rFHv10TuhE/of_8571af4a0da8ab02.jpg",
    photoCredit: "Photo: LUMA at SkyBeach Resort",
  },
  {
    id: "rosemary-and-thyme-sarasota",
    name: "Rosemary & Thyme",
    townId: "sarasota",
    city: "Sarasota",
    area: "Downtown Sarasota",
    address: "511 N Orange Ave, Sarasota, FL 34236",
    placeId: "ChIJAxVYpp5Bw4gRhWEIflkdhEw",
    when: "Friday, December 25, 2026, 11 AM to 9 PM",
    price: "The site does not state one set price. The menu lists each dish.",
    note: "The menu prints Friday 12/25, which is December 25, 2026.",
    sourceUrl: "https://www.therosemarysarasota.com/christmas-menu",
    hook: "Named one of America's 100 Best Neighborhood Gems for 2021, with dining rooms and a patio",
    hookSource: "https://www.therosemarysarasota.com/",
    photo: "/place-photos/batch-2026-11-22-official/ChIJAxVYpp5Bw4gRhWEIflkdhEw/of_d625ea37ac99e618.jpg",
    photoCredit: "Photo: Rosemary And Thyme",
  },
  {
    id: "cirque-st-armands",
    name: "Cirque St. Armands",
    townId: "sarasota",
    city: "Sarasota",
    area: "St. Armands, Sarasota",
    address: "233 Benjamin Franklin Dr, Sarasota, FL 34236",
    placeId: "",
    when: "Friday, December 25, 2026, 4 PM to 10 PM",
    price: "The site does not state one set price. The menu lists each dish.",
    note: "",
    sourceUrl: "https://www.opalcollection.com/cirque-st-armands/restaurants/holiday-dining/menu/christmas/",
    hook: "A 2025 Sarasota Magazine Best New Restaurant, with beach views through tall windows",
    hookSource: "https://www.opalcollection.com/cirque-st-armands/restaurants/ringside/",
    photo: "",
    photoCredit: "",
  },
];

export const CHRISTMAS_DAY_PLACES = Object.freeze(PLACES.map((place) => Object.freeze({
  ...place,
  openOn: CHRISTMAS_DAY,
  mapsUrl: guideMapsUrl(place),
})));

export const CHRISTMAS_DAY_DROPPED = Object.freeze([
  Object.freeze({
    name: "Rusty Pelican",
    town: "Tampa",
    area: "Rocky Point",
    sourceUrl: "https://www.therustypelicantampa.com/christmas",
    reason: "The restaurant's own Christmas page prints brunch 10 AM to 4 PM and dinner 5 PM to 9 PM, and a brunch price, but it never says December 25 or 2026. Wayfind has a Miami Rusty Pelican card only. That card and its photo are not reused. Tampa still needs its own card if a later check confirms the date.",
  }),
  Object.freeze({
    name: "Columbia Restaurant",
    town: "Tampa",
    area: "Ybor City",
    sourceUrl: "https://www.columbiarestaurant.com/christmas-2026",
    reason: "The Christmas 2026 page lists a holiday menu and a take home meal with pickup on Dec 24. It does not say the Ybor City dining room is open on December 25, 2026, and it prints no Christmas Day hours.",
  }),
  Object.freeze({
    name: "Columbia Restaurant",
    town: "Sarasota",
    area: "St. Armands",
    sourceUrl: "https://www.columbiarestaurant.com/christmas-2026",
    reason: "The same Christmas 2026 page names the St. Armands phone number and the shared menu. It does not say that dining room is open on December 25, 2026, and it prints no Christmas Day hours.",
  }),
  Object.freeze({
    name: "Caretta on the Gulf at Sandpearl Resort",
    town: "Clearwater Beach",
    area: "Clearwater Beach",
    sourceUrl: "https://www.opalcollection.com/sandpearl/restaurants/holiday-menus/menu/christmas/",
    reason: "The page is titled Christmas Brunch 2026 and prints Caretta on the Gulf from 11:30 AM to 7:00 PM. It never says December 25 or Christmas Day.",
  }),
  Object.freeze({
    name: "Latitude 28",
    town: "Clearwater Beach",
    area: "Clearwater Beach",
    sourceUrl: "https://www.marriott.com/en-us/hotels/tpajw-jw-marriott-clearwater-beach-resort-and-spa/dining/",
    reason: "The JW Marriott dining page does not say Latitude 28 is open on December 25, 2026. The hotel Christmas Spirit Package is a room offer for stays from December 1 to December 29, 2026, not a restaurant confirmation. latitude28.com is an art gallery in India and is not this restaurant.",
  }),
]);

export function christmasDayDiningGroups() {
  return CHRISTMAS_DAY_TOWNS.map((town) => ({
    ...town,
    places: CHRISTMAS_DAY_PLACES.filter((place) => place.townId === town.id),
  }));
}

export function christmasDayDiningHook(place) {
  return toHookLine(place && place.hook, place && place.name);
}

export function christmasDayDiningPhotoGaps() {
  return CHRISTMAS_DAY_PLACES.filter((place) => !place.photo);
}

export function christmasDayDiningMissingHooks() {
  return CHRISTMAS_DAY_PLACES.filter((place) => !christmasDayDiningHook(place));
}

export function christmasDayPlaceCard(place) {
  return {
    id: place.placeId || place.id,
    name: place.name,
    city: place.city,
    photo: place.photo || "",
    photoNoSpend: true,
    photoAttr: place.photoCredit || null,
    category: "food",
    primary_type: "restaurant",
  };
}

export function christmasDayDiningVisibleCopy() {
  const page = CHRISTMAS_DAY_DINING_PAGE;
  const bits = [page.title, page.h1, page.description, page.intro, ...page.faq.flat()];
  for (const town of CHRISTMAS_DAY_TOWNS) bits.push(town.label);
  for (const place of CHRISTMAS_DAY_PLACES) {
    bits.push(place.name, place.area, place.address, place.when, place.price, place.note, christmasDayDiningHook(place));
  }
  return bits.filter(Boolean);
}
