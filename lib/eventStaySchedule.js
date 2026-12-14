// Keep the full occurrence registries and note parser on the server.
import { isIsoDay } from "./eventReminderCore.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { nextOpenDay, scheduleRule } from "./scheduleNoteDays.js";

export function eventStaySchedule(event, today) {
  const { start_date: start, end_date: end = start } = event;
  const last = end || start;
  if (event.season_undated || event.christmas_watchlist || !isIsoDay(start) || !isIsoDay(last) || last < today) return {};
  const dates = occurrenceDatesFor(event);
  if (dates) {
    const eligibleDates = dates.filter(day => isIsoDay(day) && day >= start && day <= last && day >= today);
    return { eligibleDates, today };
  }
  // A select-night envelope alone cannot prove a bookable night.
  if (scheduleRule(event).kind === "restricted") return {};
  return { start: nextOpenDay(event, today, last), today };
}
