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
  // Grand tasting is held on the Ringling campus. The existing museum row is that place.
  { venue: "The Ringling (Grand Tasting)", city: "Sarasota", placeId: "ChIJ6y2dx9g_w4gRWoZIRhLk-JI" },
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
  {
    venue: "Roser Church Sanctuary parking lot",
    city: "Anna Maria",
    src: "/place-photos/batch-2026-12-15-events/roser-church/on-the-water.jpg",
    attr: "Roser Church",
    href: "https://roserchurch.com/",
  },
  {
    venue: "Tabellas at Delaney Creek",
    city: "Tampa",
    src: "/place-photos/batch-2026-12-15-events/oyster-fest/tables.jpg",
    attr: "Frameworks Oyster Fest",
    href: "https://myframeworks.org/events/oyster-fest/",
  },
  {
    venue: "International Market World Flea and Farmers Market",
    city: "Auburndale",
    src: "/place-photos/batch-2026-12-15-events/buffalo-pow-wow/grounds.jpg",
    attr: "Spirit of the Buffalo Pow Wow",
    href: "https://spiritofthebuffalopowwow.com/",
  },
  {
    venue: "Historic Downtown Mount Dora",
    city: "Mount Dora",
    src: "/place-photos/batch-2026-12-15-events/mount-dora-arts/booths.jpg",
    attr: "Paul Morris / Mount Dora Arts Festival",
    href: "https://mountdoraart.com/mount-dora-arts-festival/",
  },
  {
    venue: "Winn Dixie Plaza",
    city: "St. James City",
    src: "/place-photos/batch-2026-12-15-events/pine-island-mullet/toss.jpg",
    attr: "Pine Island Chamber",
    href: "https://www.pineislandchamber.org/chamber-events/islandfest/",
  },
  {
    venue: "Kit Land Nelson Park",
    city: "Apopka",
    src: "/place-photos/batch-2026-12-15-events/apopka-art-foliage/gazebo.jpg",
    attr: "Apopka Art and Foliage Festival",
    href: "https://www.apopkaartandfoliagefestival.org/",
  },
  {
    venue: "Camping World Stadium",
    city: "Orlando",
    src: "/place-photos/batch-2026-12-15-events/camping-world-stadium/exterior.jpg",
    attr: "Alex Hendricks / CC BY-SA 4.0",
    href: "https://commons.wikimedia.org/wiki/File:Citrus_Bowl_Exterior.jpg",
  },
  {
    venue: "Hard Rock Stadium",
    city: "Miami Gardens",
    src: "/place-photos/batch-2026-12-15-events/hard-rock-stadium/bowl.jpg",
    attr: "Gatorfan252525 / CC BY-SA 4.0",
    href: "https://commons.wikimedia.org/wiki/File:Hard_Rock_Stadium_during_the_national_anthem_before_a_Miami_Dolphins_game.jpg",
  },
  {
    venue: "Coconut Grove waterfront (McFarlane Rd, South Bayshore Dr and Pan American Dr)",
    city: "Miami",
    src: "/place-photos/batch-2026-12-15-events/coconut-grove-arts/festival.jpg",
    attr: "Coconut Grove Arts Festival",
    href: "https://cgaf.com/",
  },
  {
    venue: "Flagler Credit Union Stadium (FAU)",
    city: "Boca Raton",
    src: "/place-photos/batch-2026-12-15-events/fau-stadium/bowl.jpg",
    attr: "Quintin Soloviev / CC BY 4.0",
    href: "https://commons.wikimedia.org/wiki/File:FAU_Stadium_(Boca_Raton,_FL).jpg",
  },
  {
    venue: "German-American Society",
    city: "Pinellas Park",
    src: "/place-photos/batch-2026-12-15-events/german-american-society/grounds.jpg",
    attr: "German American Society",
    href: "https://germantampabay.com/sausagefest/",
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
