// lib/newYearsEveExtras.js: what the New Year's Eve hub cards need on top of
// the shared holiday rows (lib/newYearsEveHoliday.js) so the page works like
// /christmas-in-florida (owner 2026-12-01: "the new year page needs to look
// more like the christmas page in functionality").
//
//   time      the listing's own local start, "HH:MM", or null
//   daypart   "day" (before 5 PM: noon countdowns and early family plans),
//             "evening" (5 PM to 9 PM) or "late" (9 PM on). Null when the
//             start time is not announced.
//   midnightCountdown  a separately confirmed midnight show or countdown
//   remind    Remind me facts, built with the same pure module the Christmas
//             cards use (lib/eventReminderFacts.js). Only listings with their
//             own /florida-events page get one, because the reminder links back
//             to that page; organizer and ticket only listings get no button.
//
// PURE and server safe. Nothing here invents a date, time or place: every value
// is read from the listing itself.
import { reminderFactsFor } from "./eventReminderFacts.js";
import { siteTodayStr } from "./siteTime.js";

const CLOCK = /^(\d{1,2}):(\d{2})/;

/** "day" | "evening" | "late" | null for a local "HH:MM" start. */
export function nyeDaypart(time) {
  const m = CLOCK.exec(String(time == null ? "" : time).trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (!(h >= 0 && h <= 23 && mi >= 0 && mi <= 59)) return null;
  // A 12:00 AM to 4:59 AM start is the after midnight end of the night.
  if (h < 5) return "late";
  if (h < 17) return "day";
  if (h < 21) return "evening";
  return "late";
}

function cleanTime(time) {
  const m = CLOCK.exec(String(time == null ? "" : time).trim());
  return m ? m[1].padStart(2, "0") + ":" + m[2] : null;
}

function remindFor(card, today) {
  const href = card && card.detailHref;
  if (!href || !String(href).startsWith("/florida-events/")) return null;
  try {
    return reminderFactsFor({
      slug: card.slug || null,
      name: card.name,
      start_date: card.date || null,
      start_time: card.time || null,
      city: card.city || "",
      state: "FL",
      venue: card.venue || "",
      hook: card.hook || null,
      timezone: card.centralTime ? "America/Chicago" : "America/New_York",
    }, { href, today }) || null;
  } catch {
    return null;
  }
}

/**
 * The rows with `time`, `daypart` and `remind` added. `cards` is model.all,
 * the list the rows were built from (matched by id, never by position).
 */
export function withNyeRowExtras(rows, cards, { today = siteTodayStr() } = {}) {
  const byId = new Map((Array.isArray(cards) ? cards : []).filter((c) => c && c.id != null).map((c) => [String(c.id), c]));
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const card = byId.get(String(row.id)) || null;
    const time = cleanTime(card ? card.time : null);
    const remind = card ? remindFor(card, today) : null;
    return {
      ...row,
      time,
      daypart: nyeDaypart(time),
      midnightCountdown: card?.midnightCountdown === true,
      ...(remind ? { remind } : {}),
    };
  });
}

export function matchesNyeWhen(row, when) {
  if (!when) return true;
  // Existing shared links use when=late for the Midnight countdown tab.
  return when === "late" ? row?.midnightCountdown === true : row?.daypart === when;
}

/** Counts for the "When" tabs, from the rows a visitor can see. */
export function nyeDaypartCounts(rows) {
  const counts = { all: 0, day: 0, evening: 0, late: 0 };
  for (const row of Array.isArray(rows) ? rows : []) {
    counts.all += 1;
    if (matchesNyeWhen(row, "day")) counts.day += 1;
    if (matchesNyeWhen(row, "evening")) counts.evening += 1;
    if (matchesNyeWhen(row, "late")) counts.late += 1;
  }
  return counts;
}
