// lib/festivalsData.js: SERVER-ONLY read for /festivals-in-florida. The same hourly
// packed curated list /florida-events uses (lib/curatedEventsCache.js): no new
// database load and no metered provider calls.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { siteTodayStr } from "./siteTime.js";
import { festivalsModel } from "./festivals.js";

const readCurated = cachedCuratedEventList("festivalsPageEvents", ["festivals-in-florida-curated-v1"]);

/** Every listing is curated, so a failed read throws (a 500), never an empty "nothing on" page. */
export async function festivalsPageModel({ today = siteTodayStr() } = {}) {
  const rows = await readCurated();
  const model = festivalsModel(rows, today);
  const ids = new Set(model.all.map((c) => c.id));
  return { ...model, curatedRows: (rows || []).filter((row) => row && ids.has(row.event_id)) };
}
