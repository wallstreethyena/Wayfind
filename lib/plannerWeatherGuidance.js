import { parseClockMinutes } from "./plannerActions.js";
import { enumerateDateSpan, parsePlannerDates, resolveTargetDayInTrip } from "./plannerParse.js";
import { distanceMiles } from "./plannerGeo.js";
import { sameDaySlots } from "./plannerSameDay.js";
import { forecastDateLabel, forecastForHour, HEAT_LEAN_F, RAIN_LEAN_PCT } from "./plannerWeather.js";
import { addCalendarDays, normalizeStopDate } from "./tripDays.js";

const WEATHER = /\b(?:weather|forecast|rain(?:s|y|ing)?|(?:thunder)?storms?|temperature|how hot|how cold)\b/i;
const CHANGE_REQUEST = /(?:^|[,.;!?]\s+|\band\s+)(?:(?:please|can you|could you|would you|can we|let'?s)\s+)*(?:book|reserve|plan|build|make|swap|move|replace|change|add|remove|reschedule|switch|schedule|undo|drop|adjust|revise|edit|skip|include|shift|keep)\b/i;
const DATE_REPLY = /^(?:(?:actually|and|what about|how about)\s+)?(?:on\s+)?(?:tomorrow|today|tonight|(?:this |next )?weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+(?:morning|afternoon|evening))?[?!. ]*$/i;
const OUTDOOR = /\b(?:outdoors?|open air|outdoor seating|parks?|beaches?|trails?|preserves?|playgrounds?|botanical gardens?|zoos?|kayaks?|paddling|boat tours?|cruises?|campgrounds?)\b/i;
const INDOOR = /\b(?:indoors?|museums?|aquariums?|art galleries?|art gallery|theaters?|theatres?|cinemas?|bowling|arcades?|malls?|escape rooms?|indoor play)\b/i;

export function isOutingWeatherQuestion(message, { isForecastReply = false, dateOnlyReply = false } = {}) {
  return !CHANGE_REQUEST.test(message) && (WEATHER.test(message) || (isForecastReply && (
    dateOnlyReply || DATE_REPLY.test(message) || /^\s*(?:and|what about|how about)\b/i.test(message) && parseClockMinutes(message) != null
  )));
}

export function outingWeatherDates(message, { today, draft = null, outing = null } = {}) {
  const relative = message.replace(/\bthis evening\b/ig, "tonight").replace(/\b(?:right )?now\b/ig, "today");
  const dateText = relative.replace(/\b(?:this |next )?weekend\b/ig, part => part.toLowerCase() === "weekend" ? "this weekend" : part);
  const requested = parsePlannerDates(dateText, today);
  if (requested.days.length) return requested.days;
  const nextWeekday = /\bnext (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(dateText);
  const target = nextWeekday
    ? resolveTargetDayInTrip(dateText, null, addCalendarDays(today, 7))
    : resolveTargetDayInTrip(dateText, draft || outing, today);
  if (target) return [target];
  const draftDates = draft?.days?.map(day => normalizeStopDate(day.date)).filter(Boolean);
  if (draftDates?.length) return [...new Set(draftDates)];
  const outingDates = enumerateDateSpan(outing?.startDate, outing?.endDate);
  if (outingDates.length) return outingDates;
  return /\b(?:my|our|the|this) (?:trip|outing|plan)\b/i.test(dateText) ? [] : [today];
}

function clockLabel(minute) {
  const hour = Math.floor(minute / 60) % 24;
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function outingWeatherWindow(message, date, clock) {
  const clean = String(message || "").replace(/\b([ap])\.m\.(?=\s|$|[!?])/ig, "$1m");
  const exact = parseClockMinutes(clean);
  const now = date === clock?.day ? clock.minute : 0;
  if (exact != null) return { start: exact, end: exact + 1, label: "around " + clockLabel(exact) };
  if (date === clock?.day && /\bnow\b/i.test(clean)) return { start: now, end: now + 1, label: "around " + clockLabel(now) };
  if (/\bmorning\b/i.test(clean)) return { start: Math.max(6 * 60, now), end: 12 * 60, label: "in the morning" };
  if (/\bafternoon\b/i.test(clean)) return { start: Math.max(12 * 60, now), end: 17 * 60, label: "in the afternoon" };
  if (/\b(?:tonight|evening)\b/i.test(clean)) return { start: Math.max(17 * 60, now), end: 1440, label: "in the evening" };
  return null;
}

function hourlyFacts(weather) {
  const facts = [];
  if (weather.rainPct != null) facts.push(`${weather.rainPct}% chance of rain`);
  if (weather.feelsF != null) facts.push(`feels like ${weather.feelsF}°F`);
  if (weather.storm) facts.push("possible thunderstorms");
  return facts.join(", ");
}

export function weatherRisk(weather) {
  return Boolean(weather?.storm || weather?.rainPct >= RAIN_LEAN_PCT || weather?.feelsF >= HEAT_LEAN_F);
}

export function weatherWindowAnswer(city, date, hourly, window) {
  const readings = [];
  for (let minute = window.start; minute < window.end; minute = (Math.floor(minute / 60) + 1) * 60) {
    const weather = forecastForHour(hourly, date, minute);
    if (!weather || !hourlyFacts(weather)) continue;
    readings.push({ minute, weather });
  }
  const location = `${city}, ${forecastDateLabel(date)} ${window.label}`;
  if (!readings.length) return { reply: `I don’t have an hourly forecast for ${location} yet.`, known: false, riskMinute: null };
  if (window.end - window.start === 1) {
    const { minute, weather } = readings[0];
    return { reply: `${location}: ${hourlyFacts(weather)}.`, known: true, riskMinute: weatherRisk(weather) ? minute : null };
  }
  const peak = readings.reduce((best, reading) => {
    if (reading.weather.storm !== best.weather.storm && reading.weather.storm) return reading;
    if (!best.weather.storm && (reading.weather.rainPct ?? -1) > (best.weather.rainPct ?? -1)) return reading;
    return best;
  });
  const risky = readings.find(({ weather }) => weatherRisk(weather));
  const detail = risky && !weatherRisk(peak.weather) ? risky : peak;
  return {
    reply: `${location}: around ${clockLabel(detail.minute)}, ${hourlyFacts(detail.weather)}.`,
    known: true,
    riskMinute: risky?.minute ?? null,
  };
}

function venueType(candidate) {
  return [candidate.type, candidate.category, candidate.primaryType, ...(candidate.tags || [])].filter(Boolean).join(" ").replace(/[_-]/g, " ");
}

export function outdoorWeatherStops(draft, candidates, dates, message, clock = null) {
  const dateSet = new Set(dates);
  const catalog = new Map(candidates.map(candidate => [candidate.id, candidate]));
  const stops = [];
  for (const day of draft?.days || []) {
    if (!dateSet.has(day.date)) continue;
    const window = outingWeatherWindow(message, day.date, clock);
    for (const stop of day.stops) {
      const candidate = catalog.get(stop.id);
      const minute = parseClockMinutes(stop.slotLabel);
      if (!candidate || minute == null || !OUTDOOR.test(venueType(candidate))) continue;
      if (window && (window.end - window.start === 1
        ? Math.floor(minute / 60) !== Math.floor(window.start / 60)
        : minute < window.start || minute >= window.end)) continue;
      stops.push({ candidate, date: day.date, minute });
    }
  }
  const named = stops.filter(({ candidate }) => message.toLowerCase().includes(candidate.name.toLowerCase()));
  return (named.length ? named : stops).slice(0, 3);
}

export function indoorWeatherAlternative(candidates, { origin, date, minute, timeZone, excluded }) {
  const nearby = candidates
    .filter(candidate => candidate.itemType !== "event" && !excluded.has(candidate.id) &&
      /^\/p\/[A-Za-z0-9._%-]+$/.test(candidate.detailHref || "") &&
      INDOOR.test(venueType(candidate)) && !OUTDOOR.test(venueType(candidate)))
    .map(candidate => ({ candidate, miles: distanceMiles(origin, candidate) }))
    .filter(({ miles }) => miles != null && miles <= 10)
    .sort((a, b) => a.miles - b.miles);
  for (const { candidate } of nearby.slice(0, 10)) {
    const time = sameDaySlots(candidate, { date, earliestMinute: minute, timeZone })[0];
    if (time && parseClockMinutes(time) <= minute + 30) return { candidate, time };
  }
  return null;
}

export function outdoorStopWeatherAnswer(stop, reading) {
  const label = `${stop.candidate.name} around ${clockLabel(stop.minute)} on ${forecastDateLabel(stop.date)}`;
  if (!reading || !hourlyFacts(reading)) return { reply: `I don’t have an hourly forecast for ${label} yet.`, known: false };
  return { reply: `${label}: ${hourlyFacts(reading)}.`, known: true };
}
