// lib/eventPageCatalog.js — SERVER-ONLY. The whole curated event list for a
// single event page, read from the ONE shared hourly entry instead of the
// database on every render.
//
// ROOT CAUSE (2026-12-19, Vercel "Function Duration increased 66x"). An event
// page asked the database for the entire event catalog (about 850 rows, 1.6 MB
// of JSON over two requests) each time it rendered: for a finished event's
// "coming up" list, for a sold out event's alternatives, for "Things to book
// nearby", and, since 2026-12-18, for "More to do near here" on every live
// page whose partner shelf is empty. Next 15 does not share a plain fetch
// between renders, so nothing was reused. A crawler that walks every event page
// once a day (about 23:12 UTC on Dec 18 and Dec 19) turned that into hundreds
// of whole-catalog downloads in a few minutes; the database API ran out of
// room, single event reads timed out after 10 seconds each, and uncached event
// pages answered 500 for about two minutes.
//
// The fix is the same packed, hourly `unstable_cache` entry the events hub and
// the compare pages already read (same key, so one warm copy serves all three).
// It reads fresh inside the cache, which is allowed on an ISR page, and a
// failed refresh keeps the last good list. Locked by
// scripts/test-event-page-catalog.mjs.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { readEventNearbyListings } from "./eventNearbyPicks.js";

// Must stay equal to the hub's key in app/florida-events/page.js so the entry is shared.
export const EVENT_PAGE_CATALOG_KEY = "florida-events-hub-packed-v3-holiday-discovery";

export const readEventPageCatalog = cachedCuratedEventList("eventPageCatalog", [EVENT_PAGE_CATALOG_KEY]);

/** The catalog, or null when it cannot be read (the caller then shows no section). */
export async function eventPageCatalogRows() {
  try {
    const rows = await readEventPageCatalog();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

/** Reader options for loadEventNearbyPicks / loadEndedEventStillOn on an event page. */
export const EVENT_PAGE_NEARBY_DEPS = Object.freeze({
  browse: (today) => readEventNearbyListings(today, { fetchRows: readEventPageCatalog }),
});
