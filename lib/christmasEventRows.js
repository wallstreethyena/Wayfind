// lib/christmasEventRows.js: the curated event rows for the static Christmas
// pages and reports, read once for all of them. Each page used to download the
// whole list itself with a 4 second deadline; after a deploy they all did it at
// once and timed out together (2026-12-26, Sentry WAYFIND-2A).
//
// 15 minutes, not the usual hour: a cancelled event must leave these pages soon.
// The list goes through next/cache, so it is imported on demand: plain node
// guards can still load the modules that use this.
import { shareReads } from "./shareReads.js";

export const CHRISTMAS_ROWS_REVALIDATE_SECONDS = 900;

let read = null;
export async function readChristmasEventRows() {
  if (!read) {
    const { cachedCuratedEventList } = await import("./curatedEventsCache.js");
    read ||= shareReads(cachedCuratedEventList("christmasEvents", ["christmas-events-v1"], { revalidate: CHRISTMAS_ROWS_REVALIDATE_SECONDS }), { ttlMs: 60 * 1000 });
  }
  return read();
}
