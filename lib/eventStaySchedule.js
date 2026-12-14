// Keep the full occurrence registries and note parser on the server.
import { addDays, dayDiff, isIsoDay } from "./eventReminderCore.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { reviewedStayDates } from "./eventStayCalendars.js";
import { eventClockMinutes, eventSessionsOnDay } from "./eventVisitFacts.js";
import { compactDayRule, compactRuleAllows } from "./scheduleNoteDays.js";

export function eventStaySchedule(event, today) {
  const { start_date: start, end_date: end = start } = event;
  const last = end || start;
  if (event.season_undated || event.christmas_watchlist || event.venue_pending ||
      !isIsoDay(start) || !isIsoDay(last) || last < today || last < start) return {};
  const allowed = day => eventSessionsOnDay(event, day)?.length !== 0;
  const dates = occurrenceDatesFor(event) || reviewedStayDates(event);
  if (dates) {
    const eligibleDates = dates.filter(day => isIsoDay(day) && day >= start && day <= last && day >= today && allowed(day));
    return { eligibleDates, today };
  }
  const rule = compactDayRule(event);
  const schedule = event.visit_schedule || event.recurring_schedule;
  // As on the Events calendar, midnight is the end of one performance.
  const firstMinute = eventClockMinutes(event.start_time), lastMinute = eventClockMinutes(event.end_time);
  if (!rule && !schedule && !event.select_nights && firstMinute != null && lastMinute != null &&
      lastMinute < firstMinute && dayDiff(start, last) === 1) {
    return start >= today && allowed(start) ? { start, today } : {};
  }
  // An actual service calendar is stronger than an ambiguous line of copy.
  // Without either, a select-night envelope proves no particular night.
  const structured = schedule?.dates_only || schedule?.weekday_hours || schedule?.weekdays?.length;
  if (!structured && rule?.k === "r") return {};
  const first = start > today ? start : today;
  if (!structured && !rule) {
    for (let day = first; day <= last; day = addDays(day, 1)) {
      if (allowed(day)) return { start: day, today };
    }
    return {};
  }
  const eligibleDates = [];
  for (let day = first; day <= last; day = addDays(day, 1)) {
    if ((structured || compactRuleAllows(rule, day, start)) && allowed(day)) eligibleDates.push(day);
    // Do not send a long-running venue's entire future calendar to a page.
    if (eligibleDates.length > 180) return { start: eligibleDates[0], today };
  }
  return { eligibleDates, today };
}
