// lib/newYearsEveBooking.js: the "Book the rest of your New Year's Eve" box on
// the New Year's pages (owner, 2026-12-16: "leverage ... tours, any experience
// opportunities, any sort of affiliate program we have to really maximize our
// earning potential on the new year's").
//
// Two things a New Year's visitor still needs once they have picked a show:
//   1. A bed for the night of Dec 31. One Stay22 area search per Florida
//      region through /api/hotels/go (lib/stayNearby.js), Dec 31 in, Jan 1 out.
//   2. Something to do on the water or in the air before midnight. Viator
//      evening experiences already in wf_experiences (link_ok true, read
//      2026-12-16), each through /api/commerce/go (CLAUDE.md revenue rule 4).
//
// Honest copy only: these are sunset and evening outings you can book for
// Dec 31. None is sold as a New Year's Eve event or a fireworks cruise unless
// the operator's own title says fireworks, and nothing is labeled sold out.
// Order is the editors' (one strong pick per area first), never commission.
import { commerceHref } from "./commerce.js";
import { isDeniedViatorSku } from "./viatorDenylist.js";
import { tourDuration } from "./halloweenTours.js";
import { VIATOR_IMAGE_PREFIX_720, viatorPhotoMeta } from "./viatorImageUrl.js";
import { stayNearbyLink, vacationHomesLink } from "./stayNearby.js";
import { NYE_DATE } from "./newYearsEve.js";

export const NYE_BOOKING_SURFACE = "nye_hub";
export const NYE_HOTEL_SURFACE = "nye_hotels";
export const NYE_EXPERIENCES_READ_ON = "2026-12-16";
export const NYE_EXPERIENCE_CTA = "See Dec 31 times ↗";
const PAGE_KEY = "new-years-in-florida";
const CODE_RX = /^\d+P\d+$/;
const IMG = VIATOR_IMAGE_PREFIX_720;

// Where each region's hotel search centers: the place most of its Dec 31
// listings are (the region's own first city), written as a place, not a venue.
// Areas a verified Vrbo market covers (lib/vrboMarkets.js); others get hotels only.
// 2026-12-16: each area's homes follow its hotel place (Miami Beach, St.
// Augustine, Panama City Beach ...) now that those markets are verified.
const NYE_VRBO_MARKET = Object.freeze({
  "tampa-bay": "Tampa", orlando: "Orlando", miami: "Miami Beach", "palm-beach": "West Palm Beach",
  "sarasota-bradenton": "Sarasota", jacksonville: "St. Augustine", panhandle: "Panama City Beach",
  "florida-keys": "Key West", southwest: "Naples",
});

export const NYE_HOTEL_AREAS = Object.freeze({
  "tampa-bay": { place: "Tampa Bay", address: "Tampa, FL" },
  orlando: { place: "Orlando", address: "Orlando, FL" },
  miami: { place: "Miami Beach", address: "Miami Beach, FL" },
  "palm-beach": { place: "West Palm Beach", address: "West Palm Beach, FL" },
  "sarasota-bradenton": { place: "Sarasota", address: "Sarasota, FL" },
  jacksonville: { place: "St. Augustine", address: "St. Augustine, FL" },
  panhandle: { place: "Panama City Beach", address: "Panama City Beach, FL" },
  "north-central": { place: "Gainesville", address: "Gainesville, FL" },
  "florida-keys": { place: "Key West", address: "Key West, FL" },
  southwest: { place: "Naples", address: "Naples, FL" },
});

// [code, name, region, place, fromPrice, rating, reviews, minutes, image, pitch, topics]
// Facts from wf_experiences as read on NYE_EXPERIENCES_READ_ON. `topics` names
// the topic pages a card fits (lib/newYearsEveTopics.js slugs).
export const NYE_EXPERIENCES = Object.freeze([
  ["294808P1", "Island Sunset and Skyway Light Show Cruise", "tampa-bay", "St. Petersburg", 85, 4.9, 2475, 180, "10/15/67/02.jpg",
    "Three hours from St. Pete: sunset over the islands, then the Sunshine Skyway bridge lit up after dark. On Dec 31, pick a departure that fits your countdown plans.", ["cruises", "fireworks"]],
  ["298601P1", "Two Hour Sunset Cruise in Clearwater", "tampa-bay", "Clearwater", 40, 4.7, 705, 120, "0b/b0/d9/61.jpg",
    "A two hour sunset cruise off Clearwater Beach, a short walk from the Pier 60 celebration.", ["cruises", "family"]],
  ["156336P2", "Sunset Cruise over the Gulf", "tampa-bay", "St. Petersburg", 54, 4.8, 386, 120, "07/a1/b8/a3.jpg",
    "Two hours on the Gulf from the St. Pete beaches at sunset, a calm start to the last night of the year.", ["cruises"]],
  ["3425P21", "Evening Dining Yacht Cruise in Clearwater Beach", "tampa-bay", "Clearwater", 34, 4.3, 30, 180, "r/33/ee/9d/71/caption.jpg",
    "A three hour evening dining cruise from Clearwater Beach. Check the Dec 31 departure on the booking page.", ["cruises", "dinners"]],
  ["331790P2", "Orlando City Lights and Fireworks Helicopter Tour", "orlando", "Orlando", 214, 5, 1, 25, "11/fe/13/bc.jpg",
    "See Orlando's lights and the theme park fireworks from a helicopter. Pick an evening slot on Dec 31.", ["fireworks"]],
  ["42054P7", "Private Helicopter Fireworks Tour over the Theme Parks", "orlando", "Orlando", 347, 5, 8, 90, "r/34/a6/be/f8/caption.jpg",
    "A private evening flight over the Orlando theme parks during their fireworks, for your group only.", ["fireworks"]],
  ["186615P1", "Clear Kayak Sunset Tour on the Winter Park Lakes", "orlando", "Winter Park", 80, 5, 202, 120, "0b/7f/d0/23.jpg",
    "Paddle the Winter Park Chain of Lakes in a clear kayak at golden hour.", ["family"]],
  ["288880P2", "Private Sunset or Night Boat Cruise in Miami", "miami", "Miami", 215, 4.9, 682, 120, "r/33/cc/ad/19/caption.jpg",
    "Two hours on Biscayne Bay with just your group, past the skyline at sunset or after dark.", ["cruises", "parties"]],
  ["203023P2", "Anna Maria Island Dolphin Sunset Boat Tour", "sarasota-bradenton", "Anna Maria Island", 58, 4.9, 449, 120, "09/6f/7e/e2.jpg",
    "Two hours looking for dolphins off Anna Maria Island, ending at sunset.", ["cruises", "family"]],
  ["72655P4", "Sunset Cruise of St. Augustine", "jacksonville", "St. Augustine", 43, 4.8, 1368, 90, "07/c6/72/e8.jpg",
    "Ninety minutes on Matanzas Bay at sunset, with the old city and the fort in view.", ["cruises", "family"]],
  ["64386P2", "Red Boat Sunset Cruise in St. Augustine", "jacksonville", "St. Augustine", 42, 4.9, 359, 90, "12/d5/93/f6.jpg",
    "A ninety minute bring your own drinks sunset cruise, with adults only and family departures.", ["cruises", "parties"]],
  ["5508814P3", "Key West Sunset Sail on the Schooner Appledore", "florida-keys", "Key West", 89, 5, 363, 120, "r/33/a2/af/08/caption.jpg",
    "Two hours under sail off Key West at sunset, the classic way to see out the last sunset of the year.", ["cruises", "drops"]],
  ["103151P2", "Key West Sunset Sail Cruise", "florida-keys", "Key West", 95, 4.9, 294, 120, "0e/1a/77/63.jpg",
    "A two hour sunset sail out of Key West harbor.", ["cruises"]],
].map(([code, name, region, place, fromPrice, rating, reviews, minutes, image, pitch, topics]) => Object.freeze({
  code, name, region, place, fromPrice, rating, reviews, minutes, image: IMG + image, pitch, topics: Object.freeze(topics),
})));

const DASH_RX = /[‒-―−]|\s-\s/;

/** One card, or null when the product is denied or its copy would break a rule. */
export function nyeExperienceCard(x) {
  if (!x || !CODE_RX.test(x.code) || isDeniedViatorSku(x.code)) return null;
  if (!(Number(x.fromPrice) > 0)) return null;
  const href = commerceHref({ provider: "viator", offerId: x.code, surface: NYE_BOOKING_SURFACE, contentId: "nye-" + x.code, page: PAGE_KEY });
  if (!href) return null;
  const image = viatorPhotoMeta(x.image || "");
  const card = {
    key: "vx:" + x.code,
    id: x.code,
    name: x.name,
    region: x.region,
    place: x.place,
    pitch: x.pitch,
    duration: tourDuration(x.minutes),
    rating: x.rating,
    reviews: x.reviews,
    price: "From $" + Math.round(Number(x.fromPrice)),
    image: image.src ? { src: image.src, width: image.width, height: image.height, alt: "Photo of " + x.name + " from Viator" } : null,
    href,
    cta: NYE_EXPERIENCE_CTA,
  };
  if (DASH_RX.test([card.name, card.pitch, card.place].join(" ")) || /#1|sold out/i.test(card.name + " " + card.pitch)) return null;
  return card;
}

/**
 * The experiences for a page: a region page keeps its own area, a topic page
 * the cards tagged with it, the hub one per area first then the rest.
 */
export function nyeExperiences({ region = null, topic = null, max = 6 } = {}) {
  let list = NYE_EXPERIENCES;
  if (region) list = list.filter((x) => x.region === region);
  if (topic) list = list.filter((x) => x.topics.includes(topic));
  if (!region && !topic) {
    const seen = new Set();
    const first = [], rest = [];
    for (const x of list) (seen.has(x.region) ? rest : first).push(x), seen.add(x.region);
    list = [...first, ...rest];
  }
  return list.map(nyeExperienceCard).filter(Boolean).slice(0, max);
}

/** Hotel search buttons for the night of Dec 31, one per region asked for. */
export function nyeHotelLinks(regionIds, { today, year = 2026 } = {}) {
  const checkin = year + "-12-31";
  return (Array.isArray(regionIds) ? regionIds : []).map((id) => {
    const area = NYE_HOTEL_AREAS[id];
    if (!area) return null;
    const link = stayNearbyLink({ address: area.address, start: checkin, end: checkin, today, surface: NYE_HOTEL_SURFACE, content: "nye-" + id, approximate: true });
    if (!link || !link.dates || link.dates.checkin !== checkin) return null;
    // Vrbo whole homes beside the hotels (owner 2026-12-16, "let's add our
    // VRBOs"), only for areas a verified Vrbo market covers.
    const homes = NYE_VRBO_MARKET[id] ? vacationHomesLink({ city: NYE_VRBO_MARKET[id], surface: "nye_book_night_homes", content: "nye-" + id, dates: link.dates }) : null;
    return { id, place: area.place, href: link.href, homes };
  }).filter(Boolean);
}

export { NYE_DATE };
