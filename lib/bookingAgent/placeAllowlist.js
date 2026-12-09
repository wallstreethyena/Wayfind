// Restaurants the booking agent may touch. An empty list means none.
// BOOKING_AGENT_PLACE_ALLOWLIST, when the variable is present, replaces this list.
// A missing variable uses this list. It never means every restaurant.
//
// Owner decision 2026-12-08: every verified OpenTable restaurant. These are the four active rows in
// wf_reserve_platform_links (platform opentable): Ulele, Columbia Restaurant Ybor City, Boulon Brasserie, and
// Summer House on the Lake (Disney Springs, Lake Buena Vista; the Cookie Bar inside it is the 2026 holiday food
// guide's Disney Springs stop). A restaurant that gets a verified OpenTable link later is added here; the list is
// never opened to every restaurant. The agent itself still needs its own switches (BOOKING_AGENT_ENABLED, the
// opentable site row) to be on.

export const DEFAULT_PLACE_ALLOWLIST = [
  "ChIJ3Vyq7WTEwogRA-WDC7Mze2E", // Ulele
  "ChIJz8e7TVLEwogRBeybvscHnD4", // Columbia Restaurant Ybor City
  "ChIJiydUsfPEwogRpCvlFFYLch8", // Boulon Brasserie
  "ChIJb6B8uZx_3YgRjEUVK2NK1wE", // Summer House on the Lake
];
