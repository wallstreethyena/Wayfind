// lib/newYearsAfterData.js: SERVER ONLY reads for the New Year's pages once the
// night is over (lib/newYearsAfter.js says why). Both reads reuse caches other
// pages already fill: the Valentine's page model (hourly curated list plus one
// cached wf_experiences read) and the shared "Still happening near you" source.
// No metered provider calls. Every read returns [] on failure, never throws.
import { loadEndedEventStillOn } from "./eventNearbyPicks.js";
import { NYE_AFTER_NEARBY_MAX, NYE_AFTER_NEARBY_SURFACE, nyeAfterValentinePicks, nyeAreaCenter } from "./newYearsAfter.js";
import { valentinesPageModel } from "./valentinesData.js";
import { valentinesHoliday } from "./valentinesHoliday.js";

/** Valentine's Day ticket picks for the top of the after-the-night pages. */
export async function loadNyeAfterValentinePicks({ max = 8 } = {}) {
  try {
    const model = await valentinesPageModel();
    const holiday = await valentinesHoliday(model, model.curatedRows || []);
    return nyeAfterValentinePicks(holiday.picks, { max });
  } catch {
    return [];
  }
}

/** What is still on near one New Year's area in the next two weeks. */
export async function loadNyeAfterNearby({ regionId, today, max = NYE_AFTER_NEARBY_MAX } = {}) {
  const at = nyeAreaCenter(regionId);
  if (!at) return [];
  try {
    const picks = await loadEndedEventStillOn({ id: "nye-" + regionId, name: "New Year's Eve" }, at, today,
      { surface: NYE_AFTER_NEARBY_SURFACE, max });
    return Array.isArray(picks) ? picks : [];
  } catch {
    return [];
  }
}
