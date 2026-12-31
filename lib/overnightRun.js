// lib/overnightRun.js: one night stored as two dates (2026-12-31).
//
// A New Year's Eve party that starts Dec 31 and ends after midnight is stored
// as Dec 31 to Jan 1. The second date is the after-midnight tail, never a
// second show day. lib/eventsList.js overnightRunStartDay owns the rule; these
// two helpers ask it about a wf_events row, so every list built on isEligible
// and the public connector stop offering last night's party on Jan 1.
// PURE. Locked by scripts/test-weekend-overnight-shows.mjs.
import { overnightRunStartDay } from "./eventsList.js";
import { siteTodayStr } from "./siteTime.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { eventClockMinutes, eventLocalClock, eventSessionsOnDay } from "./eventVisitFacts.js";

// No stored end time: the night counts as over at 4 AM where the event is.
const UNKNOWN_CLOSE_MINUTE = 4 * 60;

const NEW_YEARS_DAY = /new\s*year['’]?s\s*day/i;

/**
 * Dec 31 when this row is one New Year's Eve night stored as Dec 31 to Jan 1, else null.
 * Only that night: on any other date "Friday to Saturday, 8 PM to 1 AM" is just as likely
 * to be two real nights, so those rows keep both days. A row that names New Year's Day or
 * stores Jan 1 hours of its own keeps both days too.
 */
export function overnightNightOf(e) {
  if (!e || !String(e.start_date).endsWith("-12-31") || !String(e.end_date).endsWith("-01-01")) return null;
  if (NEW_YEARS_DAY.test(`${e.event_name || ""} ${e.short_title || ""}`)) return null;
  const jan1 = eventSessionsOnDay({ ...e, start_time: null, end_time: null }, e.end_date);
  if (Array.isArray(jan1) && jan1.length) return null;
  return overnightRunStartDay({ start: e.start_date, end: e.end_date, startTime: e.start_time, endTime: e.end_time,
    selectNights: e.select_nights, dates: occurrenceDatesFor(e), name: e.event_name || e.short_title });
}

/** True once that night has ended, in the event's own time zone. */
export function overnightNightIsOver(e, now = new Date()) {
  if (!overnightNightOf(e)) return false;
  const local = eventLocalClock(e, now);
  if (!local || local.day < e.end_date) return false;
  if (local.day > e.end_date) return true;
  return local.minute >= (eventClockMinutes(e.end_time) ?? UNKNOWN_CLOSE_MINUTE);
}

/**
 * True after midnight Eastern while that night is still going: until its own close,
 * or 4 AM local when none is stored (our cutoff, not an organizer's hour). "What is on
 * now" keeps the party; a question about Jan 1 as a date never gets it. A Panhandle
 * party is on Central time, so midnight Eastern is an hour before its countdown.
 */
export function overnightStillRunning(e, now = new Date()) {
  const night = overnightNightOf(e);
  return !!night && night < siteTodayStr(now) && !overnightNightIsOver(e, now);
}
