// Keep the full occurrence registries and note parser on the server.
import { addDays, dayDiff, isIsoDay } from "./eventReminderCore.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { reviewedStayDates } from "./eventStayCalendars.js";
import { eventTicketmasterExactDates } from "./eventTicketmasterExact.js";
import { eventClockMinutes, eventSessionsOnDay } from "./eventVisitFacts.js";
import { compactDayRule, compactRuleAllows } from "./scheduleNoteDays.js";

// Multi-date exact Ticketmaster mappings (e.g. Slava Dec 30 / Jan 1-3, Marcello
// Dec 26 / 27 / Jan 2, Maroon 5 Dec 28-29) carry verified performance dates that
// outrank free-text weekday parsing. A single-entry multi-day pass (Rolex 24) or
// partial mapping that omits opening qualifying days (Miami Open) stays null.
function exactTicketmasterStayDates(event) {
  const id = event?.event_id || event?.slug;
  if (!id) return null;
  const dates = eventTicketmasterExactDates(id);
  if (!dates || dates.length < 2) return null;
  const start = isIsoDay(event.start_date) ? event.start_date : null;
  const last = isIsoDay(event.end_date) ? event.end_date : start;
  const bounded = dates.filter((d) => (!start || d >= start) && (!last || d <= last));
  if (bounded.length < 2) return null;
  if (event.select_nights === true || ((!start || bounded[0] === start) && (!last || bounded[bounded.length - 1] === last))) {
    return bounded;
  }
  return null;
}

/**
 * The days an event with a verified day list still runs, from `today` on, with
 * closed days removed (a blackout night has no session), sorted; null when the
 * event has no day list. ONE answer for every "when can I go" surface: the
 * ticket line's "Today" / "Next Sat, Dec 26" and the hotel check-in night read
 * the same list, so they can never name different days (2026-12-24: the ticket
 * line read the raw list while the stay box filtered closures).
 * opts.stayCalendars adds the reviewed stay-only calendars (hotel prefill only).
 */
export function upcomingListedDays(event, today, { stayCalendars = false } = {}) {
  if (!event || !isIsoDay(today)) return null;
  const dates = occurrenceDatesFor(event)
    || (stayCalendars ? reviewedStayDates(event) : null)
    || exactTicketmasterStayDates(event);
  if (!dates) return null;
  // An open-ended row (no end date) is bounded by its own list, never clamped to its first day.
  const start = isIsoDay(event.start_date) ? event.start_date : null;
  const last = isIsoDay(event.end_date) ? event.end_date : null;
  // The list bounds an open-ended row: the sessions check would otherwise read
  // a missing end date as a one-day event and close every later listed day.
  const listEnd = [...dates].filter(isIsoDay).sort().pop();
  const bounded = last || !listEnd ? event : { ...event, end_date: listEnd };
  return dates.filter(day => isIsoDay(day) && day >= today && (!start || day >= start) && (!last || day <= last) &&
    eventSessionsOnDay(bounded, day)?.length !== 0).sort();
}

export function eventStaySchedule(event, today) {
  const { start_date: start, end_date: end = start } = event;
  const last = end || start;
  if (event.season_undated || event.christmas_watchlist || event.venue_pending ||
      !isIsoDay(start) || !isIsoDay(last) || last < today || last < start) return {};
  const allowed = day => eventSessionsOnDay(event, day)?.length !== 0;
  const listed = upcomingListedDays(event, today, { stayCalendars: true });
  if (listed) return { eligibleDates: listed, today };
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
