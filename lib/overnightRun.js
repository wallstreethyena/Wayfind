// lib/overnightRun.js: one night stored as two dates (2026-12-31).
//
// A New Year's Eve party that starts Dec 31 and ends after midnight is stored
// as Dec 31 to Jan 1. The second date is the after-midnight tail, never a
// second show day. lib/eventsList.js overnightRunStartDay owns the rule; these
// two helpers ask it about a wf_events row, so every list built on isEligible
// and the public connector stop offering last night's party on Jan 1.
// PURE. Locked by scripts/test-weekend-overnight-shows.mjs.
import { overnightRunStartDay } from "./eventsList.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { eventClockMinutes, eventLocalClock } from "./eventVisitFacts.js";

// No stored end time: the night counts as over at 4 AM where the event is.
const UNKNOWN_CLOSE_MINUTE = 4 * 60;

/** The one day this row really runs when it is a single overnight run, else null. */
export function overnightNightOf(e) {
  if (!e || !e.end_date || e.end_date === e.start_date) return null;
  return overnightRunStartDay({ start: e.start_date, end: e.end_date, startTime: e.start_time, endTime: e.end_time,
    selectNights: e.select_nights, dates: occurrenceDatesFor(e), name: e.event_name || e.short_title });
}

/** True once a single overnight run has ended, in the event's own time zone. */
export function overnightNightIsOver(e, now = new Date()) {
  if (!overnightNightOf(e)) return false;
  const local = eventLocalClock(e, now);
  if (!local || local.day < e.end_date) return false;
  if (local.day > e.end_date) return true;
  return local.minute >= (eventClockMinutes(e.end_time) ?? UNKNOWN_CLOSE_MINUTE);
}
