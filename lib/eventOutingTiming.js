import { eligibleEventPlaces } from "./eventPlaceEligibility.js";
import { placeCity } from "./placeCity.js";
import { PRECOMPILED_OWNED_HOURS } from "./ownedHoursVerifiedData.js";
import { eventStaySchedule } from "./eventStaySchedule.js";
import { addDays, dayDiff, isIsoDay } from "./eventReminderCore.js";
import { eventClockMinutes as clock, eventSessionsOnDay } from "./eventVisitFacts.js";

// Event clocks and weekly periods are both local wall times. Use regular
// hours only to rule out a suggestion. Never promise holiday service, infer
// a show duration, or translate "closed at dinner" to a place exclusion.
const DAY = 1440;
const WEEK = 7 * DAY;
const minute = (p) => p.day * DAY + p.hour * 60 + (p.minute || 0);

// Server only. A role is shown for the whole run, so check each scheduled
// day and session. Do not send the calendar or business hours to the client.
function visitWindows(event) {
  const date = event.start_date || event.date;
  const last = event.end_date || event.endDate || date;
  const start = clock(event.start_time || event.time);
  const end = clock(event.end_time || event.endTime);
  const unknown = [{ day: null, start, end }];
  if (!isIsoDay(date) || !isIsoDay(last) || last < date) return unknown;
  const input = { ...event, start_date: date, end_date: last };
  const schedule = eventStaySchedule(input, date);
  let dates = schedule.eligibleDates;
  if (!dates && schedule.start) {
    // A continuous run needs one week of regular hours. Skip exceptions
    // and never treat an overnight show's finish as another performance.
    const span = dayDiff(date, last);
    const overnight = span === 1 && start != null && end != null && end < start;
    const days = new Set();
    dates = [];
    for (let i = 0; i <= (overnight ? 0 : Math.min(span, 366)) && days.size < 7; i++) {
      const d = addDays(date, i);
      if (eventSessionsOnDay(input, d)?.length === 0) continue;
      dates.push(d);
      days.add(i % 7);
    }
  }
  if (!dates?.length) return unknown;
  return dates.flatMap(d => {
    const day = new Date(d + "T00:00:00Z").getUTCDay();
    const sessions = eventSessionsOnDay(input, d);
    return sessions?.length
      ? sessions.map(([a, b]) => ({ day, start: clock(a), end: clock(b) }))
      : [{ day, start, end }];
  });
}

// Broad meal windows, deliberately allowing early dinner and late breakfast.
const MEALS = {
  breakfast_before: [5, 11], brunch_before: [7, 15], lunch_before: [11, 16],
  dinner_before: [16, 23], dinner_after: [16, 24], early_dinner_after: [16, 20],
  late_night_bites: [20, 27], late_night_food: [20, 27],
};

function possible(periods, day, from, until) {
  const start = day * DAY + from;
  const stop = day * DAY + until;
  return periods.some(({ open, close }) => {
    if (!open || !close) return true; // includes all-week service
    const a = minute(open);
    const b = minute(close) + (minute(close) <= a ? WEEK : 0);
    return [-WEEK, 0, WEEK].some(offset =>
      Math.min(stop, b + offset) - Math.max(start, a + offset) >= 30);
  });
}

function unsuitable({ day, start, end }, place) {
  const { timing, slotKey, parkPosition } = place.outing || {};
  if (parkPosition || slotKey === "also_nearby" || !["before", "after"].includes(timing)) return false;
  // Regular hours on Dec 28, 2026. Limit these checks to the exact branches.
  // https://www.avocadogrillwpb.com/west-palm-beach opens at 11 or later.
  if (place.id === "ChIJ4-cccYnW2IgRQiHPJgplErs" && slotKey === "breakfast_before") return true;
  // https://hivebakeryandcafe.com/faq/ lists no Sunday service.
  if (place.id === "ChIJcYOzoIXX2IgRkPVZD20BQwA" && day === 0) return true;
  // https://www.grapeandthegrain.com/contact-us lists Monday as closed.
  if (place.id === "ChIJEwDtLpl754gR0qE-zUCv6PQ" && day === 1 && slotKey === "nightcap") return true;
  const before = timing === "before";
  const [early, late] = MEALS[slotKey] || [5, before ? 24 : 27];
  // Without an end, even the start is a useful lower bound for an after stop.
  const finish = end != null && start != null && end < start ? DAY + end : (end ?? start);
  const from = Math.max(early * 60, !before && finish != null ? finish + 15 : 0);
  const until = Math.min(late * 60, before && start != null ? start - 15 : Infinity);
  // Allow a short transfer and at least half an hour for the stop.
  if (until - from < 30) return true;
  // Bites & Bubbles, 1618 N Mills Ave, Orlando. The restaurant posts
  // dinner from 5 p.m. Tuesday to Saturday. No regular lunch service.
  // https://www.bitesbubbles.com/ checked 2026-12-22. No assumed closing hour.
  // Those posted hours are confirmed evening hours, so a dinner that fits them
  // keeps its role even though the place has no compiled hours (the unknown-hours
  // dinner rule below is for places nobody has checked).
  if (place.id === "ChIJTaCmMy9754gRxlswYzoT-Tc") {
    return day === 0 || day === 1 || until - Math.max(from, 17 * 60) < 30;
  }
  const periods = PRECOMPILED_OWNED_HOURS[place.id]?.periods;
  if (!periods?.length) {
    // A dinner role needs confirmed evening hours. Unknown hours are not a
    // dinner promise (Sage Biscuit, 7 a.m. to 3 p.m., was labeled Dinner
    // before an 8 p.m. Bradenton Alive show on 2026-12-27).
    if (before && /^dinner_/.test(String(slotKey || ""))) return true;
    if (before || finish == null || finish < 17 * 60) return false;
    if (["bakery_after", "coffee_after", "dessert_cafe_after", "park_time_after", "family_fun_after"].includes(slotKey)) return true;
    // A dedicated ice cream shop may have "cafe" in its secondary tags.
    const types = place.primaryType ? [place.primaryType] : (Array.isArray(place.types) ? place.types : []);
    return ["ice_cream_after", "dessert_after"].includes(slotKey) &&
      types.some(type => ["cafe", "coffee_shop", "bakery", "patisserie", "donut_shop"].includes(type));
  }
  // With no usable schedule, only rule out an impossible role.
  if (day == null) {
    return ![0, 1, 2, 3, 4, 5, 6].some(d => possible(periods, d, from, until));
  }
  return !possible(periods, day, from, until);
}

// Run after each cached read, before the event's reviewed exceptions. Keep
// identities, scores, attribution, and card/pin order intact.
export function timeEventPairings(event, places) {
  const rows = eligibleEventPlaces(places).map(p => {
    // Older results copied the origin into city. Recheck before building
    // either the place link or the displayed address, even on a warm read.
    const city = placeCity({ postalCity: p.postalCity, locality: p.locality });
    return (p.city || null) === city ? p : { ...p, city };
  });
  if (!rows.length) return rows;
  const windows = visitWindows(event || {});
  const holiday = holidayNight(event);
  const uncertain = new Set(rows.filter(p => windows.some(window => unsuitable(window, p)) || holidayDinnerUnconfirmed(event, p)));
  if (!uncertain.size) return rows;
  return rows.map(p => {
    if (!p.outing || p.outing.parkPosition) return p;
    const outing = { ...p.outing, railTitle: "Places near the event", railNote: "Check each place’s hours for your visit." };
    if (!uncertain.has(p)) return { ...p, outing };
    const suffix = (p.rankingNote || "").match(/ · .*/)?.[0] || "";
    const label = holiday && /^dinner_/.test(String(p.outing.slotKey || "")) ? "Check holiday hours" : "Nearby place";
    return { ...p, outing: { ...outing, slotKey: "nearby", slotLabel: label, timing: null }, rankingNote: label + suffix };
  });
}

const HOLIDAY_NIGHTS = new Set(["2026-12-31", "2027-01-01"]);
function holidayNight(event) {
  const days = [event?.start_date, event?.end_date, event?.date].filter((d) => typeof d === "string");
  return days.some((d) => HOLIDAY_NIGHTS.has(d));
}
function holidayDinnerUnconfirmed(event, place) {
  if (!holidayNight(event) || !/^dinner_/.test(String(place?.outing?.slotKey || ""))) return false;
  const night = HOLIDAY_NIGHTS.has(event.start_date) ? event.start_date
    : HOLIDAY_NIGHTS.has(event.date) ? event.date
    : HOLIDAY_NIGHTS.has(event.end_date) ? event.end_date
    : null;
  const special = PRECOMPILED_OWNED_HOURS[place.id]?.specialHours;
  if (!Array.isArray(special) || !night) return true;
  const row = special.find((s) => s && s.date === night);
  return !(row && row.closed !== true);
}
