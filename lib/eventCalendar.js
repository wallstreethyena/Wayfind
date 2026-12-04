// lib/eventCalendar.js: "Save to calendar" for every event page. PURE and
// isomorphic (no React, no network): the button, its sheet and the server route
// (GET /api/events/calendar) all build from here, so the Apple file, the Google
// link and the Outlook link always carry the same event.
//
// Owner, 2026-12-04 (on a call, "make that the standard"): a "Save to calendar"
// button on every event page, current and future, offering Apple (an .ics the
// phone opens), Google Calendar and Outlook. Rules:
//   * the event's own verified date, time, venue and address only, from the
//     same facts the "Remind me" sheet uses (lib/eventReminderFacts.js);
//   * no date, no button (an undated season, a watchlist twin, a called off or
//     past event gets nothing, never a guessed day);
//   * the description links back to the Wayfind event page, where the ticket
//     button is. No raw partner or organizer ticket URL is ever copied into a
//     calendar (the same rule the reminder invite follows).
//
// Unlike the reminder this adds no alert of its own: the person's calendar
// keeps its default. Times are venue wall clock (America/New_York, or
// America/Chicago for the Panhandle), carried in the .ics as TZID times and in
// the web links as UTC instants.
import {
  eventWindow, icsEscape, foldLine, reminderZone, msToWall, isIsoDay,
  utcStamp, compactDay, compactWall, vtimezone,
} from "./eventReminder.js";

export const CALENDAR_PROVIDERS = Object.freeze([
  Object.freeze({ id: "apple", label: "Apple Calendar", sub: "iPhone, iPad and Mac" }),
  Object.freeze({ id: "google", label: "Google Calendar", sub: "Android and the web" }),
  Object.freeze({ id: "outlook", label: "Outlook", sub: "Outlook.com and Microsoft 365" }),
]);

const PAGE_PATH = /^\/(?:florida-events|events)\/[A-Za-z0-9._~%-]+(?:\/[A-Za-z0-9._~%-]+)?$/;

/**
 * The Wayfind page the calendar entry links back to: an absolute URL on the
 * site origin, tagged so a visit from a calendar shows up in analytics. Only an
 * event page path is accepted; anything else returns null (and the entry is
 * built without a link rather than with a foreign one).
 */
export function calendarPageUrl(pagePath, siteUrl) {
  if (typeof pagePath !== "string" || !PAGE_PATH.test(pagePath)) return null;
  const origin = String(siteUrl || "").replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]+$/.test(origin)) return null;
  return origin + pagePath + "?utm_source=calendar&utm_medium=save_to_calendar";
}

function details(facts, pageUrl) {
  const line = facts.hook || (facts.name + (facts.location ? " at " + facts.location : "") + ".");
  return [line, pageUrl ? "Details and tickets on Wayfind: " + pageUrl : null].filter(Boolean).join("\n");
}

/** Start and end of one night, in the shapes each provider wants. */
export function calendarTimes(facts, night) {
  if (!facts || !isIsoDay(night)) return null;
  const win = eventWindow(facts, night);
  const tz = reminderZone(facts.tz);
  if (win.allDay) return { allDay: true, tz, startDay: night, endDay: win.endDay };
  return { allDay: false, tz, startMs: win.startMs, endMs: win.endMs };
}

/** Google Calendar "add event" link. Google applies the person's default alert. */
export function googleCalendarLink({ facts, night, pageUrl = null }) {
  const t = calendarTimes(facts, night);
  if (!t) return null;
  const dates = t.allDay ? compactDay(t.startDay) + "/" + compactDay(t.endDay) : utcStamp(t.startMs) + "/" + utcStamp(t.endMs);
  const q = new URLSearchParams({ action: "TEMPLATE", text: facts.name, dates, details: details(facts, pageUrl) });
  if (facts.location) q.set("location", facts.location);
  if (!t.allDay) q.set("ctz", t.tz);
  return "https://calendar.google.com/calendar/render?" + q.toString();
}

const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

/**
 * Outlook "new event" deeplink. outlook.live.com serves personal accounts and
 * hands work or school accounts to their Microsoft 365 sign-in.
 */
export function outlookCalendarLink({ facts, night, pageUrl = null }) {
  const t = calendarTimes(facts, night);
  if (!t) return null;
  const q = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: facts.name, body: details(facts, pageUrl) });
  if (t.allDay) { q.set("startdt", t.startDay); q.set("enddt", t.endDay); q.set("allday", "true"); }
  else { q.set("startdt", iso(t.startMs)); q.set("enddt", iso(t.endMs)); q.set("allday", "false"); }
  if (facts.location) q.set("location", facts.location);
  return "https://outlook.live.com/calendar/0/deeplink/compose?" + q.toString();
}

/**
 * The .ics text for one night. Throws on an undated event or a bad uid, so a
 * caller cannot ship an undated file by mistake.
 *
 * @param {object} p
 * @param {object} p.facts   reminderFactsFor() (or the same shape)
 * @param {string} p.night   YYYY-MM-DD
 * @param {string} p.uid     stable per event night (calendarUid in the route)
 * @param {string|null} p.pageUrl  calendarPageUrl()
 * @param {number} p.nowMs   DTSTAMP
 */
export function buildCalendarIcs({ facts, night, uid, pageUrl = null, nowMs = Date.now(), lat = null, lng = null }) {
  if (typeof uid !== "string" || !/^[0-9a-f]{64}@gowayfind\.com$/.test(uid)) throw new Error("buildCalendarIcs: uid must be a sha256 hex @gowayfind.com");
  if (!facts || !isIsoDay(facts.start_date)) throw new Error("buildCalendarIcs: undated event");
  const t = calendarTimes(facts, night);
  if (!t) throw new Error("buildCalendarIcs: bad night");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wayfind//Save to Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(t.allDay ? [] : vtimezone(t.tz)),
    "BEGIN:VEVENT",
    "UID:" + uid,
    "DTSTAMP:" + utcStamp(nowMs),
  ];
  if (t.allDay) lines.push("DTSTART;VALUE=DATE:" + compactDay(t.startDay), "DTEND;VALUE=DATE:" + compactDay(t.endDay));
  else {
    const s = msToWall(t.tz, t.startMs), e = msToWall(t.tz, t.endMs);
    lines.push("DTSTART;TZID=" + t.tz + ":" + compactWall(s.day, s.h, s.mi), "DTEND;TZID=" + t.tz + ":" + compactWall(e.day, e.h, e.mi));
  }
  lines.push("SUMMARY:" + icsEscape(facts.name));
  if (facts.location) lines.push("LOCATION:" + icsEscape(facts.location));
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    lines.push("GEO:" + Number(lat).toFixed(6) + ";" + Number(lng).toFixed(6));
  }
  if (pageUrl) lines.push("URL:" + pageUrl);
  lines.push(
    "DESCRIPTION:" + icsEscape(details(facts, pageUrl)),
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  );
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** Path of the Apple (.ics) download: a curated event by slug, a live provider event by its page path. */
export function calendarDownloadPath({ slug = null, pagePath = null, night }) {
  const q = new URLSearchParams();
  if (slug) q.set("slug", slug);
  else if (pagePath) q.set("page", pagePath);
  else return null;
  if (night) q.set("night", night);
  return "/api/events/calendar?" + q.toString();
}
