// lib/curatedEventsCache.js — SERVER-ONLY. The one hourly-cached curated event
// list for pages that render the whole set (/florida-events, /go/florida).
// See lib/cachePack.js for why the entry is packed and scrubbed.
import { unstable_cache } from "next/cache";
import { fetchCuratedEvents } from "./curatedEvents";
import { packForCache, unpackFromCache } from "./cachePack.js";

// One hour unless a caller asks for less. The refresh time also caps how long a
// static page that reads the list is kept, so an hourly page keeps the default.
const HOURLY = { revalidate: 3600 };

export function cachedCuratedEventList(label, keyParts, { revalidate } = HOURLY) {
  const read = unstable_cache(
    async () => packForCache(label, await fetchCuratedEvents({ fresh: true, signal: AbortSignal.timeout(8000) })),
    keyParts,
    { revalidate, tags: ["curated-events"] },
  );
  return async () => unpackFromCache(await read());
}
