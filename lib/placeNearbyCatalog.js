// lib/placeNearbyCatalog.js — SERVER-ONLY. The whole curated event list for
// "Things to book near here" on place pages, read from the ONE packed hourly
// entry the events hub already keeps, never from the database per render
// (incident 2026-12-19, function duration 66x). See lib/placeNearbyTickets.js.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { loadPlaceNearbyTickets } from "./placeNearbyTickets.js";
import { loadPlaceNearbyTours } from "./placeNearbyTours.js";
import { siteTodayStr } from "./siteTime";

// Must stay equal to the hub's key in app/florida-events/page.js so the entry is shared.
export const PLACE_NEARBY_CATALOG_KEY = "florida-events-hub-packed-v3-holiday-discovery";

export const readPlaceNearbyCatalog = cachedCuratedEventList("placeNearbyCatalog", [PLACE_NEARBY_CATALOG_KEY]);

/** Today's options for one place page, from the shared hourly entry: [] on any failure. */
export async function placeNearbyTicketsFor(p, city = "") {
  return loadPlaceNearbyTickets(p, siteTodayStr(), { city: city || "", readRows: readPlaceNearbyCatalog });
}

/** Year round Viator tours for one place page, from the same shared entry: [] on any failure. */
export async function placeNearbyToursFor(p, city = "", exclude = []) {
  return loadPlaceNearbyTours(p, siteTodayStr(), { city: city || "", readRows: readPlaceNearbyCatalog, exclude });
}
