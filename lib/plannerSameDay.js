import { addCalendarDays } from "./tripDays.js";
import { sunTimesUtc } from "./daylight.js";
import { isOperational } from "./businessStatus.js";
import { TICKETED_TYPES } from "./eventVenue.js";
import { eventClockMinutes, eventIsOpenRun, eventLocalClock, eventSessionsOnDay } from "./eventVisitFacts.js";
import { minUsefulVisitMinutes } from "./mapDecisionEngine.js";
import { detectSpecialHoursUncertainty, evaluateOwnedHoursStatus, parseWeekdayDescriptionsToPeriods, utcOffsetMinutesForTimezone } from "./ownedHours.js";
import { parseClockMinutes } from "./plannerActions.js";
import { canScheduleOnDate } from "./plannerGeo.js";
import { weekdayOfYmd } from "./plannerParse.js";
import { SHOW_PRIMARY } from "./showVenue.js";
import { resolveIdentity } from "./tags.js";
import { noSaleKind } from "./ticketAvailability.js";

export const EVENING_START = 17 * 60;
const TRAVEL_BUFFER = 10;
const SLOT_STEP = 15;
const DAY_MINUTES = 24 * 60;
const ON_SALE = new Set(["available", "on_sale", "in_stock"]);
const FLORIDA_RAILROAD_MUSEUM_ID = "ChIJ______8sw4gRMudh58gsGMU";
const SCHEDULED_ACTIVITY_TYPES = new Set([
  ...SHOW_PRIMARY,
  ...TICKETED_TYPES,
  "massage_spa", "medical_spa", "massage_therapist", "escape_room", "escape_room_center", "tour", "gym", "fitness_center", "private_club",
  "boat_tour", "cruise_agency", "excursion_operator", "fishing_charter", "movie_theater", "sightseeing_tour_agency",
]);
const GENERIC_PLACE_TYPES = new Set(["attraction", "establishment", "place", "point_of_interest", "tourist_attraction"]);

export function sameDayPlannerWindow(parsed, today, nowMs) {
  const raw = String(parsed?.raw || "");
  const tonight = /\btonight\b/i.test(raw);
  if ((!tonight && !/\btoday\b/i.test(raw)) || parsed?.destination?.state !== "FL" || !Number.isFinite(nowMs)) return null;
  const clock = eventLocalClock(parsed.destination, new Date(nowMs));
  const dates = parsed.dates;
  const day = dates?.days?.[0];
  if (!clock || dates?.days?.length !== 1 || dates.startDate !== day || dates.endDate !== day || (day !== today && day !== clock.day)) return null;
  return {
    date: clock.day,
    earliestMinute: Math.max(tonight ? EVENING_START : 0, clock.minute + TRAVEL_BUFFER),
    tonight,
    timeZone: clock.timeZone,
  };
}

/**
 * The holiday on `date` when ordinary hours cannot be trusted ("Christmas Day"), else null. PURE.
 */
export function plannerHoliday(date, timeZone = "America/New_York") {
  const noon = Date.parse(`${date}T17:00:00Z`);
  return Number.isFinite(noon) ? detectSpecialHoursUncertainty(noon, timeZone).holiday : null;
}

// Google hours turn "likely_stale" at 21 days, but Wayfind may show them for 30 and the free lookups renew them once a
// month, so for nine days a month no Google place could be planned at all (2026-12-24: zero in nine of nine cities).
// evaluateOwnedHoursStatus already refuses anything past its expiry. Other sources keep their own 90 day limit.
function hoursHold(status, usualHours = false) {
  return status.confidence === "confirmed"
    || (status.confidence === "likely_stale" && status.source === "google_places")
    || (usualHours && status.confidence === "holiday_uncertain");
}

function clockLabel(minute) {
  const h = Math.floor(minute / 60);
  return `${h % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function isAvailable(status) {
  return status === true || ON_SALE.has(String(status || "").trim().toLowerCase().replace(/[\s-]+/g, "_"));
}

function departureMinute(value) {
  const clock = String(value || "").trim();
  return eventClockMinutes(clock) ?? (/^\d{1,2}(?::\d{2})?\s*[ap]m$/i.test(clock) ? parseClockMinutes(clock) : null);
}

function eventSlots(candidate, window) {
  const { date, earliestMinute } = window;
  const event = {
    ...candidate,
    start_date: candidate.startDate,
    end_date: candidate.endDate,
    start_time: candidate.startTime,
    end_time: candidate.endTime,
    event_status: candidate.eventStatus,
    ticket_status: candidate.ticketStatus,
    schedule_note: candidate.scheduleNote,
    visit_schedule: candidate.visitSchedule,
    recurring_schedule: candidate.recurringSchedule,
    closed_dates: candidate.closedDates,
    exception_dates: candidate.exceptionDates,
    canceled_dates: candidate.canceledDates || candidate.cancelledDates,
  };
  if (noSaleKind(event)) return [];
  const schedule = event.visit_schedule || event.recurring_schedule;
  const oneDay = candidate.startDate === date && (!candidate.endDate || candidate.endDate === date)
    && (candidate.occurrenceDates?.length ?? 0) <= 1
    && !candidate.selectNights && !eventIsOpenRun(event);
  const datedHours = schedule?.date_hours && Object.hasOwn(schedule.date_hours, date);
  const listedDate = candidate.occurrenceDates?.includes(date);
  if (!oneDay && !datedHours && !listedDate) return [];

  const sessions = eventSessionsOnDay(event, date);
  // A listed occurrence date alone does not attach a season's displayed time to that day.
  // A dated hours entry takes precedence even when its time is missing.
  const fallbackStart = datedHours || (!oneDay && !schedule?.start_time)
    ? null
    : schedule?.start_time ?? candidate.startTime;
  const times = Array.isArray(sessions) ? sessions.map((session) => session?.[0]) : [fallbackStart];
  const ticketed = candidate.ticketed === true || Boolean(candidate.ticketUrl) || (candidate.ticketed !== false && candidate.isFree !== true);
  const datedAvailability = candidate.ticketAvailabilityByDate?.[date];
  const starts = [...new Set(times.map(departureMinute).filter((minute) => minute != null))].sort((a, b) => a - b);
  return starts.filter((minute) => {
    if (minute < earliestMinute) return false;
    if (!ticketed) return true;
    const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    if (isAvailable(datedAvailability?.[time])) return true;
    return starts.length === 1 && isAvailable(datedAvailability);
  }).map(clockLabel);
}

function placeHours(candidate, date, timeZone) {
  const owned = candidate.ownedHours;
  if (owned?.specialHoursClosure) return null;
  const specialHours = owned?.specialHours || candidate.specialHours;
  const special = Array.isArray(specialHours) ? specialHours.find((entry) => entry?.date === date) : null;
  if (special?.closed || (!special?.periods?.length && (owned?.specialHoursUncertainty || candidate.specialHoursUncertainty))) return null;
  if (!special?.periods?.length && !canScheduleOnDate(candidate, date).allowed) return null;
  const regular = candidate.regularOpeningHours;
  const periods = special?.periods?.length ? special.periods : (owned?.periods || regular?.periods
    || parseWeekdayDescriptionsToPeriods(candidate.weekdayDescriptions)?.periods);
  if (!Array.isArray(periods) || !periods.length) return null;
  const verifiedAt = owned?.verifiedAt || candidate.hoursVerifiedAt || (
    Number.isFinite(candidate.hoursAsOf) ? new Date(candidate.hoursAsOf).toISOString() : candidate.hoursAsOf
  );
  if (!Number.isFinite(Date.parse(verifiedAt))) return null;
  return { ...owned, periods, specialHours, source: owned?.source || candidate.hoursSource, verifiedAt, timezone: timeZone, utcOffsetMinutes: undefined };
}

// Verified hours for one day. Owned hours are read as they are: nearly every verified row carries the blanket note
// "holiday hours may differ", and evaluateOwnedHoursStatus already applies holiday notes to the actual date, returning
// "holiday_uncertain" on a real holiday, so a slot or an open answer still has to come back "confirmed". Without owned
// hours, placeHours' stricter rules decide. (Live Dec 1: the blanket note made every "tonight" ask find nothing.)
function verifiedHours(candidate, date, timeZone) {
  const owned = candidate.ownedHours;
  return owned && Array.isArray(owned.periods) && owned.periods.length && !owned.specialHoursClosure && Number.isFinite(Date.parse(owned.verifiedAt))
    ? { ...owned, timezone: owned.timezone || timeZone }
    : placeHours(candidate, date, timeZone);
}

// Operator and membership hours aren't evidence of a departure, room or visitor pass.
// Some operators have misleading primary types (Venture Outdoors is a "hiking_area").
// Dated events are separate records, checked by eventSlots against their own inventory.
const RESTRICTED_NAME = /\b(?:tours?|charters?|excursions?|escape[ -]?(?:rooms?|games?)|game show(?: battle)? rooms?|ymca|ywca|members[ -]only|private club)\b/i;
// Weekly opening hours cannot establish a clay class or a seasonal rally.
// https://anhingaclaystudios.com/one-time-pottery-wheel-class/
// https://brokenspoke.com/ (Ormond Beach location only)
const SESSION_ONLY_IDS = new Set([
  "ChIJEWL8Xny42YgRk5gpLxCPgB4", "ChIJF8vI3TDD5ogRw0hoMr-TCYQ",
  // NightGarden uses selected evenings, not the botanical garden's daytime hours.
  // https://fairchildgarden.org/events/nightgardenatfairchild/
  "ChIJvytMCoHJ2YgRuwMqrSNLgg8",
]);
const CLAY_SESSION = /\b(?:clay|pottery|ceramics?)[ -]+(?:studios?|class(?:es)?|workshops?)\b/i;
function needsSession(candidate) {
  return SESSION_ONLY_IDS.has(candidate.id) || CLAY_SESSION.test(candidate.name)
    || /\bfairchild(?:['’]s)?\b.*\b(?:nightgarden|night at the garden)\b/i.test(candidate.name);
}

// Do not borrow access from a co-located cafe or a mobile vendor. A newer
// branch-specific operator record can replace the disputed directory hours.
function disputedBranch(candidate) {
  // https://www.brewingthoughts.coffee/ describes a truck and a shop.
  // https://www.kiraleeart.com/ shares the 1620 Main St address with DD
  // Roasters, which closed Dec 6. Gallery access needs reconfirmation.
  const uncertain = candidate.id === "ChIJZbMITYmj6IgRo6-VG7gzDtQ"
    || (/^Kira Lee Art Gallery$/i.test(candidate.name) && (candidate.city === "Sarasota"
      || (Math.abs(candidate.lat - 27.3362137) < 0.001 && Math.abs(candidate.lng + 82.5379618) < 0.001)));
  if (!uncertain) return false;
  const hours = candidate.ownedHours;
  return !(["manual_verified", "venue_official_jsonld"].includes(hours?.source)
    && Date.parse(hours.verifiedAt) >= Date.parse("2026-12-14T08:40:00-05:00"));
}

export function hasRestrictedVisit(candidate) {
  if (!candidate || candidate.itemType === "event") return false;
  if (needsSession(candidate) || disputedBranch(candidate)) return true;
  if (candidate.id === "ChIJhbayLux754gRlCSondLwnUQ" || /^venture outdoors\b/i.test(candidate.name)
    || RESTRICTED_NAME.test(candidate.name)) return true;
  const typeKey = (value) => String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const primary = typeKey(candidate.primaryType);
  // Activate games require a session. Lobby hours and possible walk-ins do
  // not establish a start (https://playactivate.com/location/pointe-orlando).
  if (primary === "adventure_sports_center" && /^activate\b/i.test(candidate.name)) return true;
  if (primary && !GENERIC_PLACE_TYPES.has(primary)) {
    return SCHEDULED_ACTIVITY_TYPES.has(primary) || resolveIdentity([primary]) === "tour";
  }
  const tags = Array.isArray(candidate.tags) ? candidate.tags : [];
  const types = [candidate.type, candidate.category, ...tags].map(typeKey);
  const identity = resolveIdentity(types);
  const profileIdentity = candidate.experienceProfile?.identity;
  const identities = [identity, profileIdentity];
  if (identities.some((value) => value && !["unknown", "attraction", "tour"].includes(value))) return false;
  return identities.includes("tour") || types.some((type) => SCHEDULED_ACTIVITY_TYPES.has(type));
}

// These bounds only narrow published hours. A venue can stay open after
// its kitchen closes, and a pier's hours do not establish beach access.
function serviceWindow(candidate, date) {
  switch (candidate.id) {
    // https://www.louiesbackyard.com/ announced a private event on this date only.
    case "ChIJgw7NBdu20YgRE_2RzLU1mh0":
      return date === "2026-12-15" ? [11 * 60 + 30, 15 * 60] : null;
    // Use the overlap of conflicting cafe hours, never extend a shorter shift.
    // https://visitstaugustine.com/restaurant/cornerstone-cafe
    case "ChIJ-ycoc58n5IgRUUeUpEXnf18":
      return [[0, 6].includes(weekdayOfYmd(date)) ? 8 * 60 : 8 * 60 + 30, 15 * 60];
    // https://restaurantguru.com/Rogue-Coffee-Lakeland
    // https://joe.coffee/locations/fl/lakeland/rogue-coffee-lakeland/
    case "ChIJbWnt7-A53YgRNj4v3rHzv80":
      return [([0, 6].includes(weekdayOfYmd(date)) ? 9 : 7) * 60, 17 * 60];
    // https://www.amiexplorer.com/eat/la-creperie (Holmes Beach)
    case "ChIJu9GIB14Rw4gRKqXGM50QgA4":
      return weekdayOfYmd(date) === 1 ? [0, 0] : [8 * 60 + 30, 13 * 60 + 30];
    // https://www.thetophub.com/the-top-1 (Gainesville, full dinner service)
    case "ChIJ2-LhlIyj6IgRQ8m7dbD2M2I":
      return [([0, 5, 6].includes(weekdayOfYmd(date)) ? 16 : 17) * 60, 22 * 60];
    // https://myboca.us/2879/South-Beach-Park-Pavilion
    // https://lakeworthbeachfl.gov/casino-and-beach-complex/ocean-rescue
    case "ChIJvdiEJyfi2IgR6_uH8RDc-54":
    case "ChIJ6z7GtMbZ2IgR6cX0X7pWpxw": {
      const midday = Date.parse(date + "T12:00:00Z");
      const { sunrise, sunset } = sunTimesUtc(candidate.lat, candidate.lng, midday);
      if (!sunrise || !sunset) return [0, 0];
      const offset = utcOffsetMinutesForTimezone("America/New_York", midday);
      const local = ms => (ms - midday) / 60_000 + 12 * 60 + offset;
      return [local(sunrise), local(sunset)];
    }
    default: return null;
  }
}

// Boca Raton lists coffee separately. Do not infer full meal service between
// the last observed lunch and first dinner seating. This only removes slots.
// https://bocaraton.narbona.com/ and https://resy.com/cities/boca-raton-fl/venues/narbona-boca-raton
const NARBONA_BOCA_ID = "ChIJ8Z4uFAof2YgRNQ3POV23gps";
function overlapsMealGap(start, duration) {
  return start < 16 * 60 + 15 && start + duration > 14 * 60 + 30;
}

export function sameDaySlots(candidate, window) {
  if (!candidate || !window || !Number.isFinite(window.earliestMinute) || window.earliestMinute >= DAY_MINUTES) return [];
  const midday = Date.parse(`${window.date}T12:00:00Z`);
  if (!Number.isFinite(midday)) return [];
  const schedule = candidate.visitSchedule || candidate.recurringSchedule;
  const timezone = schedule?.timezone || candidate.timeZone || candidate.timezone || candidate.ownedHours?.timezone;
  const clock = eventLocalClock({ ...candidate, timezone }, new Date(midday));
  if (!clock || (window.timeZone && clock.timeZone !== window.timeZone)) return [];
  if (candidate.itemType === "event") return canScheduleOnDate(candidate, window.date).allowed ? eventSlots(candidate, window) : [];
  if (!isOperational(candidate.businessStatus)) return [];
  // Box office and operator hours do not verify when a performance or departure happens.
  if (hasRestrictedVisit(candidate)) return [];
  // Sunny Eggs: conflicting Monday schedules. Do not infer a Monday service
  // from the weekly snapshot while the operator hours remain unresolved.
  if (candidate.id === "ChIJCVywTNa30YgRQ_PtDEaS7AU" && weekdayOfYmd(window.date) === 1) return [];
  // The museum's listings include weekday ticket office, gift shop, and model railroad hours.
  // Its exhibits and regular rides are weekends only. Dated special rides use eventSlots above.
  // Source: https://www.frrm.org/
  if (candidate.id === FLORIDA_RAILROAD_MUSEUM_ID && ![0, 6].includes(weekdayOfYmd(window.date))) return [];
  const hours = verifiedHours(candidate, window.date, clock.timeZone);
  if (!hours) return [];
  const special = Array.isArray(hours.specialHours) && hours.specialHours.some((entry) => entry?.date === window.date && entry?.periods?.length);
  if (!special && !canScheduleOnDate(candidate, window.date).allowed) return [];

  const offset = utcOffsetMinutesForTimezone(clock.timeZone, midday);
  const midnight = Date.parse(`${window.date}T00:00:00Z`) - offset * 60_000;
  const visitMinutes = Math.max(
    minUsefulVisitMinutes({ ...candidate, types: candidate.tags }),
    window.minVisitMinutes ?? 0,
  );
  // For an ordinary day, jump from one business-status transition to the next.
  // Leave clock changes, special hours (including spillover) and conflicting zones
  // on the full quarter-hour path. A stale or expired snapshot cannot become fresh.
  const regularDay = !hours.specialHours?.length && hours.timezone === clock.timeZone
    && (!Number.isFinite(hours.utcOffsetMinutes) || hours.utcOffsetMinutes === offset)
    && utcOffsetMinutesForTimezone(clock.timeZone, midnight) === offset
    && utcOffsetMinutesForTimezone(clock.timeZone, midnight + (DAY_MINUTES - 1) * 60_000) === offset;
  const [start, endOfService] = serviceWindow(candidate, window.date) || [0, DAY_MINUTES + visitMinutes];
  const first = Math.ceil(Math.max(start, window.earliestMinute) / SLOT_STEP) * SLOT_STEP;
  const slots = [];
  for (let minute = first; minute < DAY_MINUTES && minute + visitMinutes <= endOfService; minute += SLOT_STEP) {
    const probeMs = midnight + minute * 60_000;
    const local = eventLocalClock({ timezone: clock.timeZone }, new Date(probeMs));
    if (local?.day !== window.date || local.minute !== minute) continue;
    const status = evaluateOwnedHoursStatus(hours, probeMs);
    if (regularDay && !hoursHold(status, window.usualHours)) break;
    if (regularDay && status.open === false) {
      const untilOpen = status.nextTransition?.inMinutes;
      if (!untilOpen) break;
      minute += (Math.ceil(untilOpen / SLOT_STEP) - 1) * SLOT_STEP;
      continue;
    }
    if (status.open !== true || !hoursHold(status, window.usualHours)) continue;
    // Some 24-hour schedules use adjoining midnight-to-midnight periods.
    if (status.nextTransition?.inMinutes < Math.min(visitMinutes, DAY_MINUTES - minute)) continue;
    // A late visit may finish tomorrow, but its start must still be today.
    // Recheck at midnight for date-specific closures and at the final minute
    // for a snapshot that expires during the visit. Never batch across dates.
    const spill = minute + visitMinutes - DAY_MINUTES;
    if (spill > 0) {
      const boundary = midnight + DAY_MINUTES * 60_000;
      const tomorrow = addCalendarDays(window.date, 1);
      if (!canScheduleOnDate(candidate, tomorrow).allowed) continue;
      const next = evaluateOwnedHoursStatus(hours, boundary);
      if (next.open !== true || !hoursHold(next, window.usualHours) || next.nextTransition?.inMinutes < spill) continue;
      const finish = evaluateOwnedHoursStatus(hours, boundary + spill * 60_000 - 1);
      if (finish.open !== true || !hoursHold(finish, window.usualHours)) continue;
    }
    slots.push(clockLabel(minute));
    if (!regularDay) continue;
    const close = Math.min(DAY_MINUTES, endOfService, minute + (status.nextTransition?.inMinutes ?? DAY_MINUTES));
    const last = Math.floor((close - visitMinutes) / SLOT_STEP) * SLOT_STEP;
    if (last <= minute) continue;
    // Expiry and freshness can change within a shift. Check the last slot
    // before filling the interval, otherwise keep checking individually.
    const end = evaluateOwnedHoursStatus(hours, midnight + last * 60_000);
    if (end.open === true && hoursHold(end, window.usualHours) && !(end.nextTransition?.inMinutes < visitMinutes)) {
      while (minute < last) {
        minute += SLOT_STEP;
        slots.push(clockLabel(minute));
      }
    }
  }
  // Filter after the batch optimization so it cannot fill an afternoon gap.
  if (candidate.id === NARBONA_BOCA_ID) {
    return slots.filter(label => !overlapsMealGap(parseClockMinutes(label), visitMinutes));
  }
  // The bar at Café Boulud stays open through gaps in meal service. These
  // published windows only narrow existing hours, never establish them.
  // https://www.thebraziliancourt.com/cafe-boulud/
  if (candidate.id === "ChIJozcU6OzW2IgRhKNQIQPSOyI") {
    const lunch = [0, 6].includes(weekdayOfYmd(window.date)) ? 660 : 720;
    return slots.filter(label => {
      const start = parseClockMinutes(label);
      const end = start + Math.max(45, visitMinutes);
      return (start >= 420 && end <= 660) || (start >= lunch && end <= 870) || (start >= 1050 && end <= 1320);
    });
  }
  return slots;
}

/**
 * Is this place open at `atMs`? "open" | "closed" | "unknown". PURE. Never
 * guesses (owner 2026-11-28: "knows that the business is open or closed"):
 * "open" and "closed" come only from verified hours in the place's own time
 * zone; no hours, stale hours or a holiday with uncertain hours is "unknown".
 * An event is "open" only on a day its schedule allows, otherwise "closed".
 * "usual" is not open: ordinary hours cover this time on a holiday nobody confirmed.
 */
export function openStatusAt(candidate, atMs) {
  if (!candidate || !Number.isFinite(atMs)) return "unknown";
  if (!isOperational(candidate.businessStatus)) return "closed";
  const schedule = candidate.visitSchedule || candidate.recurringSchedule;
  const timezone = schedule?.timezone || candidate.timeZone || candidate.timezone || candidate.ownedHours?.timezone;
  const clock = eventLocalClock({ ...candidate, timezone }, new Date(atMs));
  if (!clock) return "unknown";
  if (candidate.itemType === "event") return canScheduleOnDate(candidate, clock.day).allowed ? "unknown" : "closed";
  if (needsSession(candidate) || disputedBranch(candidate) || (candidate.id === NARBONA_BOCA_ID && overlapsMealGap(clock.minute, 1))) return "unknown";
  const bounds = serviceWindow(candidate, clock.day);
  if (bounds && (clock.minute < bounds[0] || clock.minute >= bounds[1])) return "unknown";
  // Owned hours carry their own holiday notes, and evaluateOwnedHoursStatus applies them to the actual date, so they
  // are read as is. placeHours' blanket "holiday hours may differ" stop is for building a day plan, where a guess
  // costs a wasted trip; here the status still has to come back "confirmed" or the place reads as unknown.
  const hours = verifiedHours(candidate, clock.day, clock.timeZone);
  if (!hours) return "unknown";
  const status = evaluateOwnedHoursStatus(hours, atMs);
  // On a holiday with no listed holiday hours: "usual" when the ordinary week says open. The card says to call first.
  if (status.confidence === "holiday_uncertain") return status.open === true ? "usual" : "unknown";
  if (!hoursHold(status)) return "unknown";
  if (status.open === true) return "open";
  if (status.open === false) return "closed";
  return "unknown";
}
