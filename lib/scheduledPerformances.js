// Server only. Match the published venue to the organizer's dated curtain times.
import { CHRISTMAS_PUBLISHED_RESEARCH } from "./christmasResearch.js";
import { CHRISTMAS_RESEARCH_UPDATES_2026 } from "./christmasResearchUpdates2026.js";

export function scheduledPerformancesForDate(city, date) {
  if (typeof city !== "string" || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const destination = city.trim().toLowerCase();
  const shows = [];
  for (const row of CHRISTMAS_PUBLISHED_RESEARCH) {
    const schedule = CHRISTMAS_RESEARCH_UPDATES_2026[row.christmas_research_id]?.performance_schedule;
    const times = schedule?.start_times[date];
    if (!times?.length || row.city?.toLowerCase() !== destination || row.event_status !== "scheduled") continue;
    if (!row.place_id || row.approxLocation || !Number.isFinite(row.lat) || !Number.isFinite(row.lng)) continue;
    shows.push({
      id: "event:" + row.event_id, slug: row.slug, name: row.event_name,
      venue: row.venue, city: row.city, placeId: row.place_id, lat: row.lat, lng: row.lng,
      href: "/florida-events/" + encodeURIComponent(row.slug),
      sourceUrl: row.official_event_url, scheduleUrl: schedule.source_url, checkedAt: row.last_checked,
      category: schedule.category, date, startTimes: [...times], timezone: schedule.timezone,
      durationMinutes: schedule.duration_minutes,
    });
  }
  return shows;
}
