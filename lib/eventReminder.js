// lib/eventReminder.js: "Remind me" for a dated event. PURE and isomorphic (no
// React, no network, no Date.now() unless a caller passes none).
//
// Owner, 2026-10-14: "add a reminder to the person's phone about the event
// because i would forget ... and ask the user when they would like to be
// reminded." A calendar invite with one alert the person chose is the way that
// works on every phone, with no app, no push permission and no account:
// iPhone Safari opens the Add to Calendar sheet for text/calendar, Android
// opens the calendar.
//
// This module is the ONE place that decides
//   * which events can carry a reminder (a real date, not past, not undated),
//   * which nights a person can choose,
//   * which "when" choices still make sense (nothing already in the past),
//   * the exact alarm instant for each choice, and
//   * the RFC 5545 text.
// The card button, the event page button, the Google link and the server route
// all call it, so they cannot disagree.
//
// TIME. Every Wayfind event time is a venue wall clock (America/New_York, or
// America/Chicago for the few Panhandle rows). Alarm instants are computed from
// the US daylight saving rules (second Sunday of March 2:00, first Sunday of
// November 2:00), so "the day before at 6 PM" is 6 PM on the wall across the
// Nov 1 2026 change. Today's date still comes from lib/siteTime.

import { siteTodayStr } from "./siteTime.js";
import {
  REMINDER_PRESETS,
  REMINDER_CUSTOM_LABEL,
  REMINDER_NIGHT_LIMIT,
  REMINDER_DEFAULT_LENGTH_MIN,
  GOOGLE_ALERT_NOTE,
  REMINDER_ZONES,
  REMINDER_MIN_MS as MIN,
  pad2 as p2,
  reminderZone,
  isIsoDay,
  addDays,
  dayDiff,
  wallToMs,
  msToWall,
  utcStamp,
  compactDay,
  compactWall,
  dayLabel,
  clockText,
  wallLabel,
  eventStartMs,
  alertDeadlineMs,
  eventWindow,
  presetAlarmMs,
  reminderOptions,
  reminderNights,
  isReminderNight,
} from "./eventReminderCore.js";

export {
  REMINDER_PRESETS,
  REMINDER_CUSTOM_LABEL,
  REMINDER_NIGHT_LIMIT,
  REMINDER_DEFAULT_LENGTH_MIN,
  GOOGLE_ALERT_NOTE,
  REMINDER_ZONES,
  reminderZone,
  isIsoDay,
  addDays,
  dayDiff,
  wallToMs,
  msToWall,
  utcStamp,
  compactDay,
  compactWall,
  dayLabel,
  clockText,
  wallLabel,
  eventStartMs,
  eventWindow,
  presetAlarmMs,
  reminderOptions,
  reminderNights,
  isReminderNight,
};

const CUSTOM = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2})?(Z|[+-]\d{2}:?\d{2})?$/;

/** Bounds for the "pick a date and time" input, as wall-clock strings. */
export function customBounds(facts, night, nowMs = Date.now()) {
  const lo = Math.max(nowMs + 5 * MIN, 0);
  const hi = alertDeadlineMs(facts, night) - MIN;
  if (hi <= lo) return null;
  const f = (ms) => { const w = msToWall(facts.tz, ms); return w.day + "T" + p2(w.h) + ":" + p2(w.mi); };
  return { min: f(lo), max: f(hi) };
}

/** Parse a `remind` value: a preset id, or a date and time. */
export function parseRemind(value, tz = "America/New_York") {
  const v = typeof value === "string" ? value.trim() : "";
  if (REMINDER_PRESETS.some((p) => p.id === v)) return { kind: "preset", id: v };
  const m = CUSTOM.exec(v);
  if (!m || !isIsoDay(m[1])) return null;
  const h = Number(m[2]), mi = Number(m[3]);
  if (h > 23 || mi > 59) return null;
  let ms;
  if (m[4]) {
    ms = Date.parse(m[1] + "T" + p2(h) + ":" + p2(mi) + ":00" + (m[4] === "Z" ? "Z" : m[4].length === 5 ? m[4].slice(0, 3) + ":" + m[4].slice(3) : m[4]));
  } else ms = wallToMs(tz, m[1], h, mi);
  return Number.isFinite(ms) ? { kind: "custom", ms } : null;
}

/**
 * Turn (event, night, remind) into one alarm instant, or the reason it cannot.
 * { ok: true, alarmMs, preset, daysBefore } | { ok: false, error }
 */
export function resolveReminder(facts, night, remind, { nowMs = Date.now(), today = siteTodayStr(new Date(nowMs)) } = {}) {
  if (!facts) return { ok: false, error: "This event has no date to remind you about." };
  if (!isReminderNight(facts, night, today, nowMs)) return { ok: false, error: "That night is not one of this event's upcoming dates." };
  const parsed = parseRemind(remind, facts.tz);
  if (!parsed) return { ok: false, error: "Choose when to be reminded." };
  let alarmMs, preset;
  if (parsed.kind === "preset") {
    const o = reminderOptions(facts, night, nowMs).find((x) => x.id === parsed.id);
    if (!o || o.ms == null) return { ok: false, error: "That reminder time needs a start time this event does not have." };
    if (!o.available) return { ok: false, error: "That reminder time has already passed. Choose a later one." };
    alarmMs = o.ms; preset = parsed.id;
  } else {
    alarmMs = parsed.ms; preset = "custom";
    if (!(alarmMs > nowMs)) return { ok: false, error: "That date and time has already passed." };
    if (!(alarmMs < alertDeadlineMs(facts, night))) return { ok: false, error: "Choose a time before the event starts." };
  }
  const daysBefore = Math.max(0, dayDiff(msToWall(facts.tz, alarmMs).day, night));
  return { ok: true, alarmMs, preset, daysBefore };
}

// ── RFC 5545 text ────────────────────────────────────────────────────────────
export function icsEscape(text) {
  return String(text == null ? "" : text)
    .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}
// UTF-8 length counted by code point, no TextEncoder or Buffer. 2026-11-12:
// the old `Buffer.byteLength` fallback never ran (every browser and Node has
// TextEncoder) but naming the Node global made Next ship its ~7KB gz Buffer
// polyfill to every homepage visit (RemindMe sits on every rail card). Lone
// surrogates count 3, matching TextEncoder's U+FFFD replacement.
const octets = (text) => {
  let n = 0;
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0);
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
};
/** Fold one content line at 75 octets, never inside a UTF-8 character. */
export function foldLine(line) {
  if (octets(line) <= 75) return line;
  const out = [];
  let cur = "", used = 0, limit = 75;
  for (const ch of line) {
    const n = octets(ch);
    if (used + n > limit) { out.push(cur); cur = ""; used = 0; limit = 74; }
    cur += ch; used += n;
  }
  if (cur) out.push(cur);
  return out.join("\r\n ");
}

const TICKET_GO = /^\/api\/[a-z0-9-]+\/go(?:[?#]|$)/i;
/** The one ticket link the invite may carry: an on-site /api/<x>/go route. */
export function reminderTicketUrl(href, siteUrl) {
  if (!href) return null;
  const path = String(href).startsWith("http") ? (() => { try { const u = new URL(href); return u.origin === new URL(siteUrl).origin ? u.pathname + u.search : ""; } catch { return ""; } })() : String(href);
  return TICKET_GO.test(path) ? siteUrl.replace(/\/+$/, "") + path : null;
}

export function reminderPageUrl(slug, siteUrl) {
  return siteUrl.replace(/\/+$/, "") + "/florida-events/" + slug + "?utm_source=calendar&utm_medium=reminder";
}

export function vtimezone(zoneName) {
  const z = REMINDER_ZONES[reminderZone(zoneName)];
  const fmt = (min) => (min < 0 ? "-" : "+") + p2(Math.floor(Math.abs(min) / 60)) + p2(Math.abs(min) % 60);
  return [
    "BEGIN:VTIMEZONE",
    "TZID:" + reminderZone(zoneName),
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:" + fmt(z.std), "TZOFFSETTO:" + fmt(z.std + 60), "TZNAME:" + z.dstName,
    "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:" + fmt(z.std + 60), "TZOFFSETTO:" + fmt(z.std), "TZNAME:" + z.stdName,
    "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
}

/**
 * The invite. Throws when the event has no real date or the ticket link is not
 * an on-site /api/<x>/go route, so a caller cannot ship an undated or raw
 * affiliate invite by mistake.
 *
 * @param {object} p
 * @param {object} p.facts      reminderFacts()
 * @param {string} p.night      YYYY-MM-DD
 * @param {number} p.alarmMs    resolveReminder().alarmMs
 * @param {string} p.siteUrl    absolute origin
 * @param {string} p.uid        reminderUid(slug, night): the same text for the same event night, every download
 * @param {string|null} p.ticketHref  /api/<x>/go path (or absolute on siteUrl)
 * @param {number} p.nowMs      DTSTAMP
 * @param {number|null} p.lat
 * @param {number|null} p.lng
 */
export function buildReminderIcs({ facts, night, alarmMs, siteUrl, uid, ticketHref = null, nowMs = Date.now(), lat = null, lng = null }) {
  if (typeof uid !== "string" || !/^[0-9a-f]{64}@gowayfind\.com$/.test(uid)) throw new Error("buildReminderIcs: uid must be sha256(slug + night)@gowayfind.com");
  if (!facts || !isIsoDay(facts.start_date)) throw new Error("buildReminderIcs: undated event");
  if (!isIsoDay(night)) throw new Error("buildReminderIcs: bad night");
  if (!Number.isFinite(alarmMs)) throw new Error("buildReminderIcs: bad alarm");
  let ticket = null;
  if (ticketHref) {
    ticket = reminderTicketUrl(ticketHref, siteUrl);
    if (!ticket) throw new Error("buildReminderIcs: ticket link must be an on-site /api/<x>/go route");
  }
  const page = reminderPageUrl(facts.slug, siteUrl);
  const win = eventWindow(facts, night);
  const tz = reminderZone(facts.tz);
  const line = facts.hook || (facts.name + (facts.location ? " at " + facts.location : "") + ".");
  const description = [line, "Event page: " + page, ticket ? "Tickets: " + ticket : null].filter(Boolean).join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wayfind//Event Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...vtimezone(tz),
    "BEGIN:VEVENT",
    "UID:" + uid,
    "DTSTAMP:" + utcStamp(nowMs),
  ];
  if (win.allDay) {
    lines.push("DTSTART;VALUE=DATE:" + compactDay(night), "DTEND;VALUE=DATE:" + compactDay(win.endDay));
  } else {
    const s = msToWall(tz, win.startMs), e = msToWall(tz, win.endMs);
    lines.push("DTSTART;TZID=" + tz + ":" + compactWall(s.day, s.h, s.mi), "DTEND;TZID=" + tz + ":" + compactWall(e.day, e.h, e.mi));
  }
  lines.push("SUMMARY:" + icsEscape(facts.name));
  if (facts.location) lines.push("LOCATION:" + icsEscape(facts.location));
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    lines.push("GEO:" + Number(lat).toFixed(6) + ";" + Number(lng).toFixed(6));
  }
  lines.push(
    "URL:" + page,
    "DESCRIPTION:" + icsEscape(description),
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + icsEscape("Reminder: " + facts.name),
    "TRIGGER;VALUE=DATE-TIME:" + utcStamp(alarmMs),
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  );
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** Google Calendar "add event" link. Google picks its own default alert. */
export function googleCalendarUrl({ facts, night, siteUrl, ticketHref = null }) {
  if (!facts || !isIsoDay(night)) return null;
  const win = eventWindow(facts, night);
  const tz = reminderZone(facts.tz);
  // Timed events go as UTC instants (the same instants the .ics carries), with
  // ctz only choosing the zone Google displays them in.
  const dates = win.allDay ? compactDay(night) + "/" + compactDay(win.endDay) : utcStamp(win.startMs) + "/" + utcStamp(win.endMs);
  const ticket = ticketHref ? reminderTicketUrl(ticketHref, siteUrl) : null;
  const details = [facts.hook || facts.name, "Event page: " + reminderPageUrl(facts.slug, siteUrl), ticket ? "Tickets: " + ticket : null].filter(Boolean).join("\n");
  const q = new URLSearchParams({ action: "TEMPLATE", text: facts.name, dates, details });
  if (facts.location) q.set("location", facts.location);
  if (!win.allDay) q.set("ctz", tz);
  return "https://calendar.google.com/calendar/render?" + q.toString();
}

/** The path the "Add to my calendar" button points at. */
export function reminderDownloadPath(slug, night, remind) {
  return "/api/events/reminder?slug=" + encodeURIComponent(slug) + "&night=" + encodeURIComponent(night) + "&remind=" + encodeURIComponent(remind);
}
