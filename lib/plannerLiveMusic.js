import { eventWebsiteUrl, isTrusted } from "./curatedEvents.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { eventClockLabel, eventClockMinutes, eventIsOpenRun, eventLocalClock, eventSessionsOnDay } from "./eventVisitFacts.js";
import { safeUrl } from "./links.js";
import { nextNamedDay, parsePlannerDates, resolveTargetDayInTrip } from "./plannerParse.js";
import { forecastDateLabel } from "./plannerWeather.js";
import { addCalendarDays } from "./tripDays.js";

const MUSIC = /\b(?:live[ -](?:music|jazz|bands?)|concerts?|dueling pianos)\b/i;
const NON_PERFORMANCE = /\b(?:karaoke|open mic|dj sets?)\b/i;
const EVENING = /\b(?:tonight|(?:this|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday) (?:night|evening))\b/i;
const UNRESOLVED_DATE = /\b(?:(?:on|for|by|before|after|during)\s+(?:christmas(?: eve| day)?|new year[’']?s?(?: eve| day)?|thanksgiving|easter|halloween|valentine[’']?s?(?: day)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d)|(?:this|next|later this) (?:week|month|year)|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2})\b/i;
const NAMED_DATE = /\b(?:christmas (?:eve|day)|new year(?:[’']?s)? (?:eve|day)|thanksgiving day|valentine[’']?s day)\b/i;

export function requestedLiveMusicDates(message, localDay, outing) {
  if (/\b(?:the )?day after tomorrow\b/i.test(message)) return [addCalendarDays(localDay, 2)];
  const text = /\b(?:right now|this evening)\b/i.test(message) ? `${message} today` : message;
  const dates = parsePlannerDates(text, localDay).days;
  if (dates.length) return dates;
  const day = nextNamedDay(text, localDay) || resolveTargetDayInTrip(text, null, localDay);
  if (day) return [day];
  if (UNRESOLVED_DATE.test(text) || NAMED_DATE.test(text)) return null;
  if (/\bnow\b/i.test(message)) return [localDay];
  return outing?.startDate ? [outing.startDate] : [];
}

function showTime(row, day, clock, { evening, happeningNow }) {
  const occurrences = occurrenceDatesFor(row);
  if (occurrences?.length && !occurrences.includes(day)) return null;
  const sessions = eventSessionsOnDay({ ...row, occurrence_dates: occurrences }, day);
  const earliest = Math.max(evening ? 17 * 60 : 0, day === clock.day ? clock.minute : 0);
  if (Array.isArray(sessions)) {
    const eligible = sessions.flatMap((session) => {
      if (!Array.isArray(session)) return [];
      const [start, end] = session;
      const first = eventClockMinutes(start);
      const last = eventClockMinutes(end);
      if (first == null || last == null || first === last) return [];
      const through = last > first ? last : last + 24 * 60;
      return through > earliest && (!happeningNow || first <= clock.minute) ? [{ start, first }] : [];
    }).sort((a, b) => a.first - b.first);
    return eligible.length ? { time: eventClockLabel(eligible[0].start) } : null;
  }
  // A date envelope, an undated recurrence, or the beginning of an open run cannot establish a show.
  const oneDay = day === row.start_date && (!row.end_date || row.end_date === day)
    && !row.select_nights && !eventIsOpenRun(row);
  if (!(occurrences?.includes(day) || oneDay)) return null;
  if (happeningNow) return null;
  const start = day === row.start_date ? row.start_time : null;
  const minute = eventClockMinutes(start);
  if (minute != null) return minute >= earliest ? { time: eventClockLabel(start) } : null;
  return day > clock.day && !evening ? { time: null } : null;
}

export function confirmedLiveMusicShows(rows, { dates, now, message = "" }) {
  const shows = [];
  const evening = EVENING.test(message);
  const happeningNow = /\bright now\b/i.test(message);
  for (const row of rows) {
    const title = row.event_name || row.short_title;
    const category = String(row.category || "").toLowerCase();
    if (row.event_status !== "scheduled" || !isTrusted(row) || row.link_ok === false
      || !row.event_id || !title || !row.venue || NON_PERFORMANCE.test(title)
      || (category !== "music" && !MUSIC.test(title))) continue;
    const sourceUrl = eventWebsiteUrl(row) || (row.source_tier === 1 ? safeUrl(row.source_url) : null);
    if (!sourceUrl?.startsWith("https://")) continue;
    const clock = eventLocalClock(row, now);
    if (!clock) continue;
    for (const date of dates) {
      if (date < clock.day || happeningNow && date !== clock.day) continue;
      const occurrence = showTime(row, date, clock, { evening, happeningNow });
      if (occurrence) shows.push({
        row,
        evidence: { title, venue: row.venue, date, time: occurrence.time, sourceUrl },
      });
    }
  }
  return shows.sort((a, b) => a.evidence.date.localeCompare(b.evidence.date));
}

const fold = (value) => String(value || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const street = (value) => fold(String(value || "").split(",")[0]);
const streetIsNumbered = (value) => /^\d+\s/.test(value);

export function showMatchesPlace(show, place, { requireAddress = false } = {}) {
  const row = show.row;
  // A linked venue is exact. Never substitute a neighboring business or a second branch.
  if (row.place_id && row.place_id !== place.id) return false;
  if (row.place_id && !requireAddress) return true;
  const eventStreet = street(row.address);
  return streetIsNumbered(eventStreet) && eventStreet === street(place.address)
    && fold(row.venue) === fold(place.name) && fold(row.city) === fold(place.city);
}

export function liveMusicRestaurant(place) {
  const profile = place.experienceProfile;
  const type = [profile?.subtype, place.primaryType, place.type].filter(Boolean).join(" ").replace(/_/g, " ");
  const name = String(place.name || "");
  return place.itemType === "place" && profile?.category === "food" && profile.identity === "dining"
    && /\b(?:restaurant|steak[ -]?house|bistro|bar and grill)\b/i.test(type)
    && !/\b(?:food hall|food court|dining hall|cafeteria)\b/i.test(`${name} ${type}`);
}

export function pickWithLiveMusicShow(pick, { evidence }) {
  const dateLabel = forecastDateLabel(evidence.date);
  return {
    ...pick,
    status: "scheduled",
    statusLabel: evidence.time ? `${dateLabel} at ${evidence.time}` : dateLabel,
    fitReason: pick.name === evidence.title ? evidence.venue : evidence.title,
    cta: { href: evidence.sourceUrl, label: "Show source", rel: "noopener noreferrer" },
    liveMusicShow: evidence,
  };
}

export function datedLiveMusicReply({ dates, picks, count, noun, area }) {
  const date = dates.length > 1
    ? `from ${forecastDateLabel(dates[0])} through ${forecastDateLabel(dates.at(-1))}`
    : `on ${forecastDateLabel(dates[0])}`;
  const where = area ? ` near ${area}` : "";
  if (!picks.length) return `I couldn’t verify any live music shows${noun ? ` at ${noun}` : ""}${where} ${date}.`;
  const details = picks.map(({ id, name, liveMusicShow: show }) => {
    const time = show.time ? ` at ${show.time}` : "";
    return id.startsWith("event:")
      ? `${show.title} at ${show.venue}${time}`
      : `${name} has ${show.title}${time}`;
  }).join("; ");
  const partial = picks.length < count ? ` I could only confirm ${picks.length} of the ${count} you asked for.` : "";
  return `I found confirmed live music${where} ${date}. ${details}.${partial}`;
}
