// Events grid venues that already exist in inventory.
//
// Each row is one event venue whose normalized name matches one inventory
// place, in the same city, with the event pin within 0.25 miles of that
// place (0.1 miles when the names differ only by a short legal suffix).
// Matched on 2026-12-15 from the live events feed and the free inventory
// read. No new place row is created. A parade, crawl, or Christmas card is
// not listed here.
const MULTI = /\b(?:parade|crawl|citywide|various locations|multiple venues|multiple locations|multiple stops|tour of homes|street circuit)\b/i;

function norm(value) {
  return String(value || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(?:the|at|and|of|inc)\b/g, " ").replace(/\s+/g, " ").trim();
}

export const EVENT_GRID_VENUES = Object.freeze([
  { venue: "England Brothers Park", city: "Pinellas Park", placeId: "ChIJ18NJdo3kwogRYlgF851GNm0" },
  { venue: "Williams Park", city: "St. Petersburg", placeId: "ChIJPcVLPpzhwogRfnFRIurhvxs" },
  { venue: "Centennial Park", city: "Tampa", placeId: "ChIJk4N_vFHEwogREI01hv2Xhyo" },
  { venue: "Vinoy Park", city: "St. Petersburg", placeId: "ChIJESS-JgvhwogRnfB1lK46okc" },
  { venue: "Waterfront Park", city: "Clermont", placeId: "ChIJr2XaW4qO54gR-4kr87tp11k" },
  { venue: "Largo Central Park", city: "Largo", placeId: "ChIJE7CJBHv6wogRgU_CnoymVIY" },
  { venue: "Lakeridge Winery & Vineyards", city: "Clermont", placeId: "ChIJ3Tn5G_KR54gRn4iOCultt2k" },
  { venue: "Orlando Science Center", city: "Orlando", placeId: "ChIJo2bql5B654gR_ITN9PGhBbU" },
  { venue: "Luminary Green Park", city: "Orlando", placeId: "ChIJIy3zn8N754gRSSRq1a73V3g" },
  { venue: "Cranes Roost Park", city: "Altamonte Springs", placeId: "ChIJ0XiHxYJx54gRpLzDNEGdyV0" },
  { venue: "Central Park", city: "Winter Park", placeId: "ChIJ3TSFiBBw54gRM5repItsIWI" },
  { venue: "Esplanade Park", city: "Fort Lauderdale", placeId: "ChIJ_WsKgPkA2YgRJM52Qt0LULA" },
  { venue: "Rolling Waves Brewing", city: "Doral", placeId: "ChIJmTfxVK2-2YgRkfyYvt7wnfI" },
  { venue: "Miami-Dade County Fair & Exposition", city: "Miami", placeId: "ChIJqwCnDja_2YgR0fQINSRA2MM" },
]);

const BY_KEY = new Map(EVENT_GRID_VENUES.map((row) => [norm(row.venue) + "|" + norm(row.city), row.placeId]));

// Official photographs of a venue that is not an inventory row. The file is
// this venue, and the credit is the photographer or the venue itself.
const HOSTED = Object.freeze([
  {
    venue: "Raymond James Stadium",
    city: "Tampa",
    src: "/place-photos/batch-2026-12-15-events/raymond-james-stadium/rjs_aerial.jpg",
    attr: "Devin Morris / CC BY-SA 4.0",
    href: "https://commons.wikimedia.org/wiki/File:Raymond_James_Stadium_Aerial_(2).jpg",
  },
  {
    venue: "Florida Railroad Museum",
    city: "Parrish",
    src: "/place-photos/batch-2026-12-15-events/florida-railroad-museum/frrm_yard.jpg",
    attr: "Florida Railroad Museum",
    href: "https://www.frrm.org/",
  },
]);

const BY_HOSTED = new Map(HOSTED.map((row) => [norm(row.venue) + "|" + norm(row.city), row]));

function venueKey(card) {
  if (!card || card.christmas === true) return "";
  const text = [card.name, card.title, card.venue].filter(Boolean).join(" ");
  if (MULTI.test(text)) return "";
  const venue = norm(card.venue);
  const city = norm(card.city);
  if (!venue || !city) return "";
  return venue + "|" + city;
}

/** The existing inventory place for this event's venue, or "". */
export function eventGridVenuePlaceId(card) {
  const key = venueKey(card);
  return key ? (BY_KEY.get(key) || "") : "";
}

/** Official hosted photo for this venue, or null. */
export function eventGridVenueHosted(card) {
  const key = venueKey(card);
  return key ? (BY_HOSTED.get(key) || null) : null;
}
