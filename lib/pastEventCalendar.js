// Navigation only. A record of the public August–December 2026 listings,
// including cancellations. Never feed this into active inventory or ticketing.
// Snapshot from the public /florida-events/ detail pages on Jan 1, 2027,
// matched by canonical slug to the catalog or christmasEndedResearchPageRow.
// Save the original opening date, not a presumed recurrence or daily schedule.
import listings from "../data/past-florida-events-2026.json" with { type: "json" };

export const archiveRoot = "/florida-events/past";
export const periods = Object.keys(listings).filter(key => /^2026-\d\d$/.test(key)).sort().reverse();
const month = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export function archiveMonth(period) {
  if (!periods.includes(period)) return null;
  return month.format(new Date(period + "-01T12:00:00Z"));
}

export const undatedChanges = listings.undated;
export function pastByCity(period) {
  if (!periods.includes(period)) return [];
  const groups = new Map();
  for (const row of listings[period]) {
    if (!groups.has(row.city)) groups.set(row.city, []);
    groups.get(row.city).push({ ...row, dateLabel: day.format(new Date(row.start + "T12:00:00Z")) });
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, "en-US"));
}
