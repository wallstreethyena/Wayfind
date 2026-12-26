// lib/eventPageCatalog.js: SERVER ONLY. The whole curated event list for a
// single event page, read from the ONE shared hourly entry instead of the
// database on every render.
//
// ROOT CAUSE (2026-12-19 function duration 66x, again 2026-12-26). An event page
// downloaded the entire event catalog (about 850 rows, 1.6 MB of JSON over two
// requests) each time it rendered: for a finished event's "coming up" list, a
// sold out event's alternatives, "Things to book nearby", "More to do near
// here" and, since 2026-12-24, "Coming up near <city>" on EVERY page. Next 15
// shares no plain fetch between renders, and every production deploy empties
// the page cache, so a walk of the event pages after a deploy became hundreds
// of whole catalog downloads (943 in 14 minutes on 2026-12-26). The database
// API stalled, single event reads timed out, and a visitor who opened a page
// first after a deploy waited about 2 seconds for anything to paint.
//
// The fix is the same packed, hourly unstable_cache entry the events hub, the
// compare pages and the place pages already read (same key, one warm copy). It
// reads fresh inside the cache, which is allowed on an ISR page, and a failed
// refresh keeps the last good list. Locked by scripts/test-event-page-catalog.mjs.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { readEventNearbyListings } from "./eventNearbyPicks.js";
import { shareReads } from "./shareReads.js";

// Must stay equal to the hub's key in app/florida-events/page.js so the entry is shared.
export const EVENT_PAGE_CATALOG_KEY = "florida-events-hub-packed-v3-holiday-discovery";
// One server instance renders many pages at once: they share one unpacked copy.
export const EVENT_PAGE_CATALOG_MEMO_MS = 60 * 1000;

const readHourlyCatalog = cachedCuratedEventList("eventPageCatalog", [EVENT_PAGE_CATALOG_KEY]);

/** The catalog. Throws when it cannot be read. Callers must not change the rows. */
export const readEventPageCatalog = shareReads(readHourlyCatalog, { ttlMs: EVENT_PAGE_CATALOG_MEMO_MS });

/** Reader options for loadEventNearbyPicks / loadEndedEventStillOn on an event page. */
export const EVENT_PAGE_NEARBY_DEPS = Object.freeze({
  browse: (today) => readEventNearbyListings(today, { fetchRows: readEventPageCatalog }),
});
