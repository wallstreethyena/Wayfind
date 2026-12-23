// lib/floridaMonthEventsData.js: SERVER-ONLY read for /florida-events/january.
// Events come from the same hourly packed curated list /florida-events uses
// (lib/curatedEventsCache.js), so the page adds no database load and no
// metered provider call.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { siteTodayStr } from "./siteTime.js";
import { januaryModel } from "./floridaMonthEvents.js";

const readCurated = cachedCuratedEventList("januaryEvents", ["january-in-florida-curated-v1"]);

/** Events are curated, so a failed read throws (a 500), never an empty "nothing on" page. */
export async function januaryPageModel({ today = siteTodayStr() } = {}) {
  const rows = await readCurated();
  return januaryModel(rows, today);
}
