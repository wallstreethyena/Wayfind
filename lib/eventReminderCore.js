// lib/eventReminderCore.js — Lightweight eligibility + preset-availability core
// split out of lib/eventReminder.js so RemindMe.js (mounted on event pages and
// homepage RailCard) never bundles the ~14 KB RFC 5545 ICS / VTIMEZONE / Google
// Calendar builders used only by the lazy RemindMeSheet and server route.
import { siteTodayStr } from "./siteTime.js";

export const REMINDER_PRESETS = Object.freeze([
  Object.freeze({ id: "1w", label: "1 week before" }),
  Object.freeze({ id: "2d", label: "2 days before" }),
  Object.freeze({ id: "eve", label: "The day before at 6 PM" }),
  Object.freeze({ id: "am", label: "The morning of at 9 AM" }),
  Object.freeze({ id: "2h", label: "2 hours before", needsStart: true }),
]);
export const REMINDER_CUSTOM_LABEL = "Pick a date and time";
export const REMINDER_NIGHT_LIMIT = 8;
export const REMINDER_DEFAULT_LENGTH_MIN = 120;
export const GOOGLE_ALERT_NOTE = "Google uses its own default alert time.";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^(\d{2}):(\d{2})(?::\d{2})?$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const REMINDER_MIN_MS = 60000;
const DAY_MS = 86400000;

export const REMINDER_ZONES = Object.freeze({
  "America/New_York": Object.freeze({ std: -300, stdName: "EST", dstName: "EDT" }),
  "America/Chicago": Object.freeze({ std: -360, stdName: "CST", dstName: "CDT" }),
});
export function reminderZone(name) {
  return REMINDER_ZONES[name] ? name : "America/New_York";
}

export const pad2 = (n) => String(n).padStart(2, "0");
export function isIsoDay(s) {
  if (typeof s !== "string" || !ISO_DAY.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.getUTCFullYear() + "-" + pad2(t.getUTCMonth() + 1) + "-" + pad2(t.getUTCDate());
}
export function dayDiff(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}
function nthSunday(year, monthIndex, n) {
  const first = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + (n - 1) * 7;
}
function wallIsDst(y, m, d, h, mi) {
  const key = Date.UTC(y, m - 1, d, h, mi);
  const start = Date.UTC(y, 2, nthSunday(y, 2, 2), 2, 0);
  const end = Date.UTC(y, 10, nthSunday(y, 10, 1), 2, 0);
  return key >= start && key < end;
}
function parseClock(c) {
  const m = CLOCK.exec(String(c || ""));
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h <= 23 && mi <= 59 ? { h, mi } : null;
}

export function wallToMs(zone, iso, h, mi) {
  const z = REMINDER_ZONES[reminderZone(zone)];
  const [y, m, d] = iso.split("-").map(Number);
  const offset = z.std + (wallIsDst(y, m, d, h, mi) ? 60 : 0);
  return Date.UTC(y, m - 1, d, h, mi) - offset * REMINDER_MIN_MS;
}
function partsOf(ms) {
  const days = Math.floor(ms / DAY_MS);
  const rem = ms - days * DAY_MS;
  const d = new Date(days * DAY_MS);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
    h: Math.floor(rem / 3600000), mi: Math.floor((rem % 3600000) / REMINDER_MIN_MS), s: Math.floor((rem % REMINDER_MIN_MS) / 1000),
  };
}
export function msToWall(zone, ms) {
  const z = REMINDER_ZONES[reminderZone(zone)];
  const asDst = partsOf(ms + (z.std + 60) * REMINDER_MIN_MS);
  const dst = wallIsDst(asDst.y, asDst.m, asDst.d, asDst.h, asDst.mi);
  const w = dst ? asDst : partsOf(ms + z.std * REMINDER_MIN_MS);
  return { day: w.y + "-" + pad2(w.m) + "-" + pad2(w.d), h: w.h, mi: w.mi, dst };
}
export function utcStamp(ms) {
  const t = partsOf(ms);
  return t.y + pad2(t.m) + pad2(t.d) + "T" + pad2(t.h) + pad2(t.mi) + pad2(t.s) + "Z";
}
export const compactDay = (iso) => iso.replace(/-/g, "");
export const compactWall = (iso, h, mi) => compactDay(iso) + "T" + pad2(h) + pad2(mi) + "00";

export function dayLabel(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + " " + MONTHS[m - 1] + " " + d;
}
export function clockText(h, mi) {
  const hour = h % 12 === 0 ? 12 : h % 12;
  return hour + ":" + pad2(mi) + " " + (h < 12 ? "AM" : "PM");
}
export function wallLabel(zone, ms) {
  const w = msToWall(zone, ms);
  return dayLabel(w.day) + " at " + clockText(w.h, w.mi);
}

export function eventStartMs(facts, night) {
  const c = parseClock(facts.start_time);
  return c ? wallToMs(facts.tz, night, c.h, c.mi) : null;
}
export function alertDeadlineMs(facts, night) {
  const start = eventStartMs(facts, night);
  return start != null ? start : wallToMs(facts.tz, addDays(night, 1), 0, 0);
}
export function eventWindow(facts, night) {
  const s = parseClock(facts.start_time);
  if (!s) return { allDay: true, startDay: night, endDay: addDays(night, 1) };
  const e = parseClock(facts.end_time);
  const startMs = wallToMs(facts.tz, night, s.h, s.mi);
  let endMs = e ? wallToMs(facts.tz, night, e.h, e.mi) : startMs + REMINDER_DEFAULT_LENGTH_MIN * REMINDER_MIN_MS;
  if (e && endMs <= startMs) endMs = wallToMs(facts.tz, addDays(night, 1), e.h, e.mi);
  if (endMs <= startMs || endMs - startMs > 14 * 60 * REMINDER_MIN_MS) endMs = startMs + REMINDER_DEFAULT_LENGTH_MIN * REMINDER_MIN_MS;
  return { allDay: false, startMs, endMs, start: s };
}

export function presetAlarmMs(id, facts, night) {
  switch (id) {
    case "1w": return wallToMs(facts.tz, addDays(night, -7), 9, 0);
    case "2d": return wallToMs(facts.tz, addDays(night, -2), 9, 0);
    case "eve": return wallToMs(facts.tz, addDays(night, -1), 18, 0);
    case "am": return wallToMs(facts.tz, night, 9, 0);
    case "2h": { const s = eventStartMs(facts, night); return s == null ? null : s - 120 * REMINDER_MIN_MS; }
    default: return null;
  }
}

export function reminderOptions(facts, night, nowMs = Date.now()) {
  const deadline = alertDeadlineMs(facts, night);
  return REMINDER_PRESETS.map((p) => {
    const ms = presetAlarmMs(p.id, facts, night);
    const available = ms != null && ms > nowMs + REMINDER_MIN_MS && ms < deadline;
    return { id: p.id, label: p.label, ms, available, when: ms != null ? wallLabel(facts.tz, ms) : null };
  });
}

export function reminderNights(facts, today = siteTodayStr(), nowMs = null) {
  if (!facts || !isIsoDay(facts.start_date)) return { kind: "none" };
  const live = (d) => d >= today && (nowMs == null || alertDeadlineMs(facts, d) > nowMs + REMINDER_MIN_MS);
  const pick = (days) => (nowMs == null ? days[0] : days.find((d) => reminderOptions(facts, d, nowMs).some((o) => o.available)) || days[0]);
  if (facts.nights && facts.nights.length) {
    const upcoming = facts.nights.filter(live);
    if (!upcoming.length) return { kind: "none" };
    if (facts.nights.length === 1) return { kind: "single", nights: upcoming, default: upcoming[0] };
    return { kind: "list", nights: upcoming.slice(0, REMINDER_NIGHT_LIMIT), default: pick(upcoming.slice(0, REMINDER_NIGHT_LIMIT)), more: Math.max(0, upcoming.length - REMINDER_NIGHT_LIMIT) };
  }
  const last = facts.end_date || facts.start_date;
  if (last < today) return { kind: "none" };
  if (last === facts.start_date) return live(last) ? { kind: "single", nights: [last], default: last } : { kind: "none" };
  let min = facts.start_date > today ? facts.start_date : today;
  while (min <= last && !live(min)) min = addDays(min, 1);
  if (min > last) return { kind: "none" };
  let dflt = min;
  if (nowMs != null) { for (let d = min; d <= last; d = addDays(d, 1)) { if (live(d) && reminderOptions(facts, d, nowMs).some((o) => o.available)) { dflt = d; break; } if (dayDiff(min, d) > 60) break; } }
  return { kind: "range", min, max: last, default: dflt };
}

export function isReminderNight(facts, night, today = siteTodayStr(), nowMs = null) {
  if (!isIsoDay(night)) return false;
  const n = reminderNights(facts, today, nowMs);
  if (n.kind === "none") return false;
  if (n.kind === "range") return night >= n.min && night <= n.max;
  if (n.kind === "list") return (facts.nights || []).includes(night) && night >= today && (nowMs == null || alertDeadlineMs(facts, night) > nowMs + REMINDER_MIN_MS);
  return n.nights.includes(night);
}
