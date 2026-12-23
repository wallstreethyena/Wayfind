// Guide stay rails. A guide listed here renders the SAME verified-hotel rail the
// event pages use (lib/eventStays.js selection, EventStayCards, /api/hotels/go),
// anchored on the guide's own coordinates. Opt-in per slug; delete a line to
// roll a guide back. Only hotels in lib/hotelBookingVerification.js are offered,
// so every card in the rail carries a verified Check rates link and a guide
// outside the verified market renders nothing.
import { isHotelBookingVerified } from "./hotelBookingVerification.js";
import { stayNearbyLink, vacationHomesLink, homesSurfaceFor } from "./stayNearby.js";

export const GUIDE_STAY_NEARBY_SURFACE = "guide_stay_nearby";
export const GUIDE_STAY_HOMES_SURFACE = homesSurfaceFor(GUIDE_STAY_NEARBY_SURFACE);

// The town a guide anchor names: the part right before "FL" in its address
// ("Magic Kingdom, Orlando, FL" -> "Orlando").
function anchorTown(address) {
  const parts = String(address || "").split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length >= 2 ? parts[parts.length - 2] : "";
}

/**
 * 2026-12-22 (owner: hotel and Vrbo picks "in more places"). Vrbo homes for a
 * guide that renders the verified-hotel rail, by the rail's own point. null
 * when no verified Vrbo market covers it (lib/vrboMarkets.js).
 */
export function guideStayRailOptions(slug) {
  const cfg = guideStaysConfig(slug);
  if (!cfg) return null;
  const hotels = stayNearbyLink({ lat: cfg.lat, lng: cfg.lng, surface: GUIDE_STAY_NEARBY_SURFACE, content: String(slug) });
  const homes = vacationHomesLink({ lat: cfg.lat, lng: cfg.lng, city: cfg.label, surface: GUIDE_STAY_HOMES_SURFACE, content: String(slug) });
  if (!hotels || !homes) return null;
  return { label: cfg.label, hotels, homes };
}

export const GUIDE_STAYS = Object.freeze({
  "things-to-do-sarasota": Object.freeze({ lat: 27.3364, lng: -82.5307, label: "Sarasota" }),
  "things-to-do-in-sarasota-florida": Object.freeze({ lat: 27.3364, lng: -82.5307, label: "Sarasota" }),
  "siesta-key-vs-lido-key": Object.freeze({ lat: 27.267, lng: -82.553, label: "Sarasota" }),
  "siesta-key-drum-circle": Object.freeze({ lat: 27.2658, lng: -82.5501, label: "Siesta Key" }),
  "pinecraft-sarasota-amish-village": Object.freeze({ lat: 27.3189, lng: -82.4959, label: "Sarasota" }),
  "st-armands-circle-restaurants": Object.freeze({ lat: 27.3188, lng: -82.5769, label: "Sarasota" }),
  "sarasota-restaurants": Object.freeze({ lat: 27.3364, lng: -82.5307, label: "Sarasota" }),
  "sarasota-half-price-dining": Object.freeze({ lat: 27.3364, lng: -82.5307, label: "Sarasota" }),
  "gulf-coast-brunch-and-date-night": Object.freeze({ lat: 27.3364, lng: -82.5307, label: "Sarasota" }),
  "things-to-do-in-bradenton-florida": Object.freeze({ lat: 27.4989, lng: -82.5748, label: "Bradenton" }),
  "anna-maria-island-day-trip": Object.freeze({ lat: 27.4989, lng: -82.7042, label: "Anna Maria Island" }),
  "robinson-preserve-bradenton": Object.freeze({ lat: 27.5131, lng: -82.6681, label: "Bradenton" }),
  "de-soto-national-memorial-bradenton": Object.freeze({ lat: 27.5236, lng: -82.6442, label: "Bradenton" }),
  "things-to-do-in-longboat-key-florida": Object.freeze({ lat: 27.395, lng: -82.642, label: "Longboat Key" }),
  "things-to-do-in-venice-florida": Object.freeze({ lat: 27.0998, lng: -82.4543, label: "Venice" }),
  "things-to-do-in-lakewood-ranch-florida": Object.freeze({ lat: 27.3948, lng: -82.437, label: "Lakewood Ranch" }),
  "things-to-do-in-ellenton-florida": Object.freeze({ lat: 27.5228, lng: -82.5276, label: "Ellenton" }),
});

export function guideStaysConfig(slug) {
  return Object.hasOwn(GUIDE_STAYS, slug) ? GUIDE_STAYS[slug] : null;
}

// Candidate filter handed to eventStays({ accept }).
export const acceptVerifiedHotel = (row) => isHotelBookingVerified({ id: String(row?.googlePlaceId || row?.id || "") });

// The rail's data, or null when nothing should render: no config for the slug,
// inventory unavailable, or zero qualifying hotels. `readStays(lat, lng)` is
// eventStays({ accept: acceptVerifiedHotel }) in production.
export async function guideStaysPlaces(slug, readStays) {
  const cfg = guideStaysConfig(slug);
  if (!cfg) return null;
  const { places, unavailable } = await readStays(cfg.lat, cfg.lng);
  if (unavailable || !places || !places.length) return null;
  return { cfg, places };
}

const GUIDE_STAY_SKIP_SLUG_RX = /^(?:trending-in-florida-this-week-|birthday-freebies|florida-lovebug-season|tonights-move-)|-this-week-/i;

const GUIDE_STAY_SLUG_ANCHORS = Object.freeze({
  "best-hotels-near-magic-kingdom": Object.freeze({ address: "Magic Kingdom, Orlando, FL", label: "Magic Kingdom" }),
  "best-restaurants-disney-springs": Object.freeze({ address: "Disney Springs, Orlando, FL", label: "Disney Springs" }),
  "winter-park-scenic-boat-tour": Object.freeze({ address: "Winter Park, FL", label: "Winter Park" }),
  "bioluminescence-kayak-tour-space-coast": Object.freeze({ address: "Cocoa Beach, FL", label: "Space Coast" }),
  "swim-with-manatees-crystal-river": Object.freeze({ address: "Crystal River, FL", label: "Crystal River" }),
  "florida-scalloping-crystal-river-homosassa": Object.freeze({ address: "Crystal River, FL", label: "Crystal River & Homosassa" }),
  "weeki-wachee-kayak-mermaids-guide": Object.freeze({ address: "Weeki Wachee, FL", label: "Weeki Wachee" }),
  "myakka-river-state-park-guide": Object.freeze({ address: "Sarasota, FL", label: "Myakka River & Sarasota" }),
  "ybor-city-tampa-guide": Object.freeze({ address: "Ybor City, Tampa, FL", label: "Ybor City" }),
  "tampa-riverwalk-guide": Object.freeze({ address: "Tampa Riverwalk, Tampa, FL", label: "Tampa Riverwalk" }),
  "ding-darling-wildlife-drive-sanibel": Object.freeze({ address: "Sanibel Island, FL", label: "Sanibel Island" }),
  "black-point-wildlife-drive-merritt-island": Object.freeze({ address: "Titusville, FL", label: "Merritt Island & Titusville" }),
  "snowcat-ridge-vs-wunder-glow-2026": Object.freeze({ address: "Dade City, FL", label: "Dade City" }),
  "universal-orlando-christmas-2026": Object.freeze({ address: "Universal Orlando, Orlando, FL", label: "Universal Orlando" }),
  "disney-world-holiday-food-guide-2026": Object.freeze({ address: "Walt Disney World, Orlando, FL", label: "Walt Disney World" }),
  "seaworld-orlando-christmas-celebration-2026": Object.freeze({ address: "SeaWorld Orlando, Orlando, FL", label: "SeaWorld Orlando" }),
  "gatorland-vs-wild-florida": Object.freeze({ address: "Kissimmee, FL", label: "Orlando & Kissimmee" }),
  "apollo-beach-manatee-viewing-center": Object.freeze({ address: "Apollo Beach, FL", label: "Apollo Beach" }),
  "plant-city-christmas-2026": Object.freeze({ address: "Plant City, FL", label: "Plant City" }),
  "jupiter-west-palm-beach-spring-training": Object.freeze({ address: "West Palm Beach, FL", label: "Jupiter & West Palm Beach" }),
  "sarasota-bradenton-spring-training": Object.freeze({ address: "Sarasota, FL", label: "Sarasota & Bradenton" }),
  "tampa-bay-rays-game-day-tropicana-field": Object.freeze({ address: "St. Petersburg, FL", label: "Downtown St. Pete" }),
  "renningers-mount-dora-antique-flea-market": Object.freeze({ address: "Mount Dora, FL", label: "Mount Dora" }),
  "john-gorrie-museum-apalachicola": Object.freeze({ address: "Apalachicola, FL", label: "Apalachicola" }),
});

const GUIDE_STAY_REGION_ANCHORS = Object.freeze({
  Orlando: Object.freeze({ address: "Orlando, FL", label: "Orlando" }),
  Tampa: Object.freeze({ address: "Tampa, FL", label: "Tampa" }),
  "Tampa Bay": Object.freeze({ address: "Tampa, FL", label: "Tampa Bay" }),
  Miami: Object.freeze({ address: "Miami, FL", label: "Miami" }),
  "St. Augustine": Object.freeze({ address: "St. Augustine, FL", label: "St. Augustine" }),
  "Crystal River": Object.freeze({ address: "Crystal River, FL", label: "Crystal River" }),
  "St. Petersburg": Object.freeze({ address: "St. Petersburg, FL", label: "St. Petersburg" }),
  "Key West": Object.freeze({ address: "Key West, FL", label: "Key West" }),
  "Daytona Beach": Object.freeze({ address: "Daytona Beach, FL", label: "Daytona Beach" }),
  "Cocoa Beach": Object.freeze({ address: "Cocoa Beach, FL", label: "Cocoa Beach" }),
  "Weeki Wachee": Object.freeze({ address: "Weeki Wachee, FL", label: "Weeki Wachee" }),
  Bradenton: Object.freeze({ address: "Bradenton, FL", label: "Bradenton" }),
  Sarasota: Object.freeze({ address: "Sarasota, FL", label: "Sarasota" }),
  "Fort Lauderdale": Object.freeze({ address: "Fort Lauderdale, FL", label: "Fort Lauderdale" }),
  "Panama City Beach": Object.freeze({ address: "Panama City Beach, FL", label: "Panama City Beach" }),
  Naples: Object.freeze({ address: "Naples, FL", label: "Naples" }),
  Parrish: Object.freeze({ address: "Parrish, FL", label: "Parrish" }),
  Palmetto: Object.freeze({ address: "Palmetto, FL", label: "Palmetto" }),
  Cortez: Object.freeze({ address: "Cortez, FL", label: "Cortez" }),
  "Sarasota and Bradenton": Object.freeze({ address: "Sarasota, FL", label: "Sarasota & Bradenton" }),
  "Palm Beach County": Object.freeze({ address: "West Palm Beach, FL", label: "Palm Beach County" }),
  Titusville: Object.freeze({ address: "Titusville, FL", label: "Titusville" }),
  Sanibel: Object.freeze({ address: "Sanibel Island, FL", label: "Sanibel Island" }),
  Apalachicola: Object.freeze({ address: "Apalachicola, FL", label: "Apalachicola" }),
  Gainesville: Object.freeze({ address: "Gainesville, FL", label: "Gainesville" }),
  "Mount Dora": Object.freeze({ address: "Mount Dora, FL", label: "Mount Dora" }),
  "Dade City": Object.freeze({ address: "Dade City, FL", label: "Dade City" }),
  Jacksonville: Object.freeze({ address: "Jacksonville, FL", label: "Jacksonville" }),
});

/**
 * Area stay box link (/api/hotels/go?mode=area) for destination Florida guides
 * outside the 17 Manatee-Sarasota verified-hotel rail (GUIDE_STAYS). Never
 * emits for GUIDE_STAYS slugs, statewide "Florida" roundups, or weekly news
 * posts. Routes through lib/stayNearby.stayNearbyLink (Stay22 Allez Roam).
 */
export function guideStayAreaLink(slug, guide) {
  const key = String(slug || "").trim();
  if (!key || Object.hasOwn(GUIDE_STAYS, key) || GUIDE_STAY_SKIP_SLUG_RX.test(key)) return null;
  if (!guide || typeof guide !== "object") return null;
  const region = String(guide.region || "").trim();
  if (!region || region.toLowerCase() === "florida") return null;
  const anchor = Object.hasOwn(GUIDE_STAY_SLUG_ANCHORS, key)
    ? GUIDE_STAY_SLUG_ANCHORS[key]
    : (Object.hasOwn(GUIDE_STAY_REGION_ANCHORS, region) ? GUIDE_STAY_REGION_ANCHORS[region] : null);
  if (!anchor) return null;
  const built = stayNearbyLink({
    address: anchor.address,
    surface: GUIDE_STAY_NEARBY_SURFACE,
    content: key,
  });
  if (!built || !built.href) return null;
  return {
    href: built.href,
    partnerHref: built.partnerHref,
    label: anchor.label,
    address: anchor.address,
    surface: GUIDE_STAY_NEARBY_SURFACE,
    // Whole homes beside the hotel link where a verified Vrbo market covers
    // the guide's town; null otherwise, never a guessed market.
    homes: vacationHomesLink({ city: anchorTown(anchor.address), surface: GUIDE_STAY_HOMES_SURFACE, content: key }),
  };
}
