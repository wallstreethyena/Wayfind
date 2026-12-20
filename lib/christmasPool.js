// lib/christmasPool.js: what counts as Christmas in Florida on Wayfind.
//
// Two owned sources, zero paid calls:
//   1. wf_events rows merged with the research data (lib/christmasResearch.js),
//      each carrying its rail, classified by lib/christmasIntentRails.js.
//   2. The PLACES below, all already in wf_inventory with a photo.
//
// Christmas v3 (2026-10-09) made the place pool the confirmed pop up bars;
// v4 moved those into the research data, so the pool is empty. The beach and manatee places left with their rails, and the garden
// "venue anchors" (a place card standing in for an undated event, with a
// "check the calendar" take) are gone: every lights, towns and shows card is
// now a dated, verified event.
import { CHRISTMAS_CITY_POINTS } from "./christmasDiscoveries2026.js";

// place_id -> rail id. Christmas v4 (2026-10-13): EMPTY. The pop up bars are
// research listings now (data/christmas-2026-research.json, popup-bars rail),
// so a bar is one event card with its season label, never a second place card.
export const CHRISTMAS_PLACE_RAIL = Object.freeze({});
export const CHRISTMAS_PLACE_TAKES = Object.freeze({});
export const CHRISTMAS_PLACE_TITLES = Object.freeze({});

export const CHRISTMAS_PLACE_IDS = Object.freeze(Object.keys(CHRISTMAS_PLACE_RAIL));

// Known duplicate pins (wf_inventory status EXCLUDED) that must never be pooled.
// Coquina Beach has three; the canonical row is ChIJ5eLMVXE9w4gR15l0tMZGkMY.
export const CHRISTMAS_KNOWN_DUPLICATE_IDS = Object.freeze([
  "ChIJV7hk7dQTw4gRNDR1PONlwis",
  "ChIJ4azy4NsTw4gRggI1e2ak_Rs",
  "ChIJPbX5AxsTw4gROkfgzEmV-5M",
]);

// ── Affiliate ticket CTA (same law as Fall) ─────────────────────────────────
// Ticketed events carry the partner CTA, always through /api/commerce/go and
// never the raw affiliate URL. Undercover Tourist entries are gated on their
// wf_deals health row (only link_ok === false or active === false is dead).
import { EVENT_TICKET_DEALS, eventTicketDeal, eventTicketCta } from "./eventTicketDeals.js";
import { COVERED_CITIES } from "./landingCities.js";

export const CHRISTMAS_TICKET_SURFACE = "christmas_intent_rail";

// wf_deals ids to bulk-read for health, UT entries only (they carry a `deal` int).
export const CHRISTMAS_TICKET_DEAL_IDS = Object.freeze(
  [...new Set(Object.values(EVENT_TICKET_DEALS).filter((entry) => entry && "deal" in entry).map((entry) => entry.deal))],
);

// byDealId: Map(deal id -> servable wf_deals row). Returns the CTA or null.
export function christmasEventTicket(eventId, byDealId = new Map()) {
  const entry = eventTicketDeal(eventId);
  if (!entry) return null;
  return eventTicketCta(eventId, {
    surface: CHRISTMAS_TICKET_SURFACE,
    liveDeal: entry.provider === "undercover_tourist" ? (byDealId.get(entry.offerId) || null) : undefined,
    ...(entry.provider === "viator" ? { page: "christmas-in-florida" } : {}),
  });
}

// ── Venue identity for events whose row lacks a place_id or coordinates ─────
// event_id -> the venue's wf_inventory place_id, the way Fall does with
// FALL_EVENT_VENUE_PLACE_IDS. Each id was matched on exact venue name AND city
// AND coordinates against wf_inventory (2026-10-08). Ambiguous venues are left
// OUT on purpose (Tampa Riverwalk has three same name rows, John's Pass has
// three, a route like "Boca Ciega Bay" is water, not a venue).
export const CHRISTMAS_EVENT_VENUE_PLACE_IDS = Object.freeze({
  "seaworld-orlando-christmas-2026": "ChIJfyPWjCh-54gR1SvWozmef5k", // SeaWorld Orlando
  "universal-orlando-holidays-2026": "ChIJvRBCrN9-54gRGZuuaCLGrQE", // Universal Orlando Resort
  "legoland-fl-holidays-2026": "ChIJ38rlfogN3YgRGic46M9dbLw", // LEGOLAND Florida Resort, Winter Haven
  "christmas-at-gaylord-palms-2026": "ChIJl0CYCGZ_3YgRL05pG5wZSsE", // Gaylord Palms, Kissimmee
  "christmas-town-2026": "ChIJhRo4DU_GwogRUgjhMAj-pag", // Busch Gardens Tampa Bay
  "zootampa-christmas-wild-2026": "ChIJBQ5SjLHGwogRL4X19g4J5tI", // ZooTampa at Lowry Park
  "selby-lights-in-bloom-2026": "ChIJPTvxtmpAw4gReToYD5mTNwE", // Marie Selby Botanical Gardens, Sarasota
  "naples-night-lights-2026": "ChIJlcQil-Pj2ogRZXbB55ldZcQ", // Naples Botanical Garden
  "pinecrest-nights-of-lights-2026": "ChIJuyCMUy3G2YgRyrGn93iiGoM", // Pinecrest Gardens
  "edison-and-ford-holiday-nights-2026": "ChIJVVUNg8JB24gRo5VjblNO_c8", // Edison & Ford Winter Estates, Fort Myers
  "enchant-stpete-2026": "ChIJkXdv95vhwogR3e84WZCqrJ4", // Tropicana Field, St. Petersburg
  "light-up-the-holidays-2026": "ChIJ0XiHxYJx54gRpLzDNEGdyV0", // Cranes Roost Park, Altamonte Springs
  "lights-4-hope-drive-thru-light-show-2026": "ChIJ9929-6Eo2YgRmS4cjSjIrvI", // Okeeheelee Park, West Palm Beach
  "holiday-lights-in-largo-central-park-2026": "ChIJE7CJBHv6wogRgU_CnoymVIY", // Largo Central Park
  "jacksonville-light-boat-parade-2026": "ChIJCRW-9SK35YgRwOMNBWLdzRI", // Southbank Riverwalk (named viewing venue, as in the guide)
  // rails v2 (2026-10-08), SELECT verified:
  "tampa-riverwalk-boat-parade-2026": "ChIJxYFS48fFwogRHog4kPPOB5c", // Tampa Riverwalk, the downtown row (27.9476,-82.4616, metro tampa); the other two same name rows are skipped
  "treasure-island-holiday-lighted-boat-parade-2026": "ChIJQZMMfVP8wogRDILOvqAQOeA", // John's Pass, the organizer's named end point
  "clearwater-holiday-lighted-boat-parade-2026": "ChIJnW4wY-TxwogRQku5XIBxGao", // The BayCare Sound at Coachman Park, on the organizer's route
  "boca-ciega-yacht-club-lighted-christmas-boat-parade-2026": "ChIJe2BjEpziwogRZ4IPOMe7ZT8", // Bert and Walter Williams Pier, Gulfport, on the organizer's route
  // Google photo backfill (2026-11-23, lib/googlePhotoBackfill.js): read only SELECT,
  // exact normalized venue name plus the listing's city or a point within about 3 mi.
  "boyd-hill-smores-with-santa-2026": "ChIJW9D7NQbiwogRlC7BpnTMf3k", // Boyd Hill Nature Preserve, St. Petersburg
  "candlelight-carols-on-strings-seminole-heights-2026": "ChIJY8ox6qHGwogRuVDBPjx0laE", // Seminole Heights United Methodist Church, Tampa
  "casselberry-tree-lighting-2026": "ChIJ-RBXBQFu54gRXwya8AZBGJA", // Lake Concord Park, Casselberry
  "clearwater-bright-beautiful-tree-lighting-2026": "ChIJ9_6n_N7wwogR0_89wCluWV0", // Coachman Park, Clearwater
  "cocos-naughty-village-2026": "ChIJ3X37JNb2wogRui0kn39UTk4", // Coco's Crush Bar Original, Clearwater
  "la-bodega-navidad-en-la-casa-2026": "ChIJ231qjvF754gRZX6vzhb2aCk", // Great Southern Box Company, Orlando
  "mi-cafecito-navideno-2026": "ChIJg6Eho03DwogRmH80oZcGWak", // Mi Cafecito Colombian Coffee Bar, Tampa
  "miracle-barmezzo-stpete-2026": "ChIJQwikKNrjwogR734UinU6wVs", // Bar Mezzo, St. Petersburg
  "miracle-shorely-marina-village-2026": "ChIJ1zIbt3sB2YgR_8jyaGTRxJg", // The Shorely at Marina Village, Fort Lauderdale
  "parade-of-trees-green-cove-springs-2026": "ChIJBwd_fbHQ5YgR-beMDEoH2gE", // Spring Park, Green Cove Springs
  "ritz-carlton-coconut-grove-gingerbread-reveal-2026": "ChIJKYka48u32YgRf_i5mqV5VaU", // The Ritz-Carlton Coconut Grove, Miami
  "santas-cove-morgans-cove-2026": "ChIJRxXOTQDFwogRwF74OMPdvhg", // Morgan's Cove, Tampa
  "sarasota-art-museum-barker-holiday-2026": "ChIJx1DBNl1Aw4gR6Zi9XjSh7r4", // Sarasota Art Museum
  "second-rodeo-sippin-santa-2026": "ChIJ3yybHX3f2IgR63BD308M-Ko", // Second Rodeo, Boynton Beach
  "st-pete-ballet-nutcracker-2026": "ChIJR6tho_7hwogRcONKTjQvrNk", // Coastal Creative, St. Petersburg (the listing's venue)
  "the-mayors-hometown-christmas-venice-2026": "ChIJu73by6Rbw4gR857K3YRfLQo", // Centennial Park, Venice
  "venice-nights-christmas-carols-2026": "ChIJg1HuP9xbw4gRs9PHCFmC4VU", // Maxine Barritt Park, Venice
  "venice-symphony-holiday-celebration-2026": "ChIJ19i72bBbw4gRbAZaOOPhzKE", // Venice Performing Arts Center
  "winter-springs-winter-wonderland-drive-thru-2026": "ChIJ772bDGhs54gRMhdOFKf6f_I", // Central Winds Park, Winter Springs
  "winterwonder-stpete-2026": "ChIJPcVLPpzhwogRfnFRIurhvxs", // Williams Park, St. Petersburg
  // Holiday Express is the train village inside this park. The place row already exists.
  "lakes-park-holiday-express-2026": "ChIJbTdu29E_24gRK68-KIMT5iw",
});

export const CHRISTMAS_VENUE_PLACE_IDS = Object.freeze([...new Set(Object.values(CHRISTMAS_EVENT_VENUE_PLACE_IDS))]);

// PURE. Fill a missing place_id from the map and missing lat/lng from the
// venue's inventory row. Never overwrites a value the event already has and
// never invents a coordinate: no inventory row, no coordinates.
export function enrichChristmasEvent(event, inventoryById = new Map()) {
  if (!event) return event;
  const id = event.event_id || event.id;
  const place_id = event.place_id || CHRISTMAS_EVENT_VENUE_PLACE_IDS[id] || null;
  const row = place_id ? (inventoryById.get(place_id) || null) : null;
  const has = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
  let lat = has(event.lat) ? event.lat : (row && has(row.lat) ? row.lat : event.lat);
  let lng = has(event.lng) ? event.lng : (row && has(row.lng) ? row.lng : event.lng);
  let approxLocation = false;
  // Last rung: the city's vetted centre (lib/landingCities.js COVERED_CITIES),
  // only on an exact Florida city name match, and marked approximate so the
  // card never claims an exact distance. Never invented, never another city.
  if (!(has(lat) && has(lng))) {
    const city = christmasCityCentre(event.city, event.state);
    if (city) { lat = city.lat; lng = city.lng; approxLocation = true; }
  }
  return { ...event, place_id, lat, lng, ...(approxLocation ? { approxLocation: true } : {}) };
}

export function christmasCityCentre(cityName, state = "FL") {
  const want = String(cityName || "").trim().toLowerCase();
  if (!want || (state && String(state).toUpperCase() !== "FL")) return null;
  const hit = Object.values(COVERED_CITIES).find((c) => c && c.state === "FL" && String(c.name).toLowerCase() === want);
  if (hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lng)) return { lat: hit.lat, lng: hit.lng };
  // Second table: the Census internal point of the place (lib/christmasDiscoveries2026.js).
  const key = Object.keys(CHRISTMAS_CITY_POINTS).find((name) => name.toLowerCase() === want);
  return key ? { lat: CHRISTMAS_CITY_POINTS[key][0], lng: CHRISTMAS_CITY_POINTS[key][1] } : null;
}
