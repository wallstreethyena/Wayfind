// Turns a city and a start time into three stops. Search and this week's
// events stay in the order those rankers return. Hours come from the owned
// hours snapshot. A source that is down is "unavailable", not an empty night.

import { parsePlannerCity } from "./plannerParse.js";
import { searchOwnedPlaces } from "./directSearch.js";
import { fetchCuratedEvents } from "./curatedEvents.js";
import { thisWeekOccurrence, thisWeekRank } from "./thisWeekEvents.js";
import { eventClockMinutes } from "./eventVisitFacts.js";
import { haversineKm } from "./trips.js";
import { siteTodayStr } from "./siteTime.js";
import { siteHourFloat } from "./nowContext.js";
import {
  evaluateOwnedHoursStatus,
  floridaTimezoneForCoords,
  isUsableOwnedHours,
  resolveOwnedHoursSnapshot,
  utcOffsetMinutesForTimezone,
} from "./ownedHours.js";
import { directionsUrl } from "./placeWhere.js";
import { resolveNightPartnerCta } from "./planMyNightCta.js";
import {
  clockLabel,
  effectiveStartMinute,
  parseStartMinute,
  sequenceNight,
  startIsEvening,
  toPublicNight,
} from "./planMyNight.js";

const POOL = 12;
const EVENT_RADIUS_MI = 30;

export function eveningWindow(snapshot, date, lat, lng) {
  if (!snapshot || !isUsableOwnedHours(snapshot) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return null;
  const tz = snapshot.timezone || floridaTimezoneForCoords(Number(lat), Number(lng));
  const midday = Date.parse(date + "T12:00:00Z");
  if (!Number.isFinite(midday)) return null;
  const offset = Number.isFinite(snapshot.utcOffsetMinutes)
    ? snapshot.utcOffsetMinutes
    : utcOffsetMinutesForTimezone(tz, midday);
  const midnight = Date.parse(date + "T00:00:00Z") - offset * 60_000;
  let openStart = null;
  let openEnd = null;
  for (let minute = 16 * 60; minute <= 27 * 60; minute += 15) {
    const status = evaluateOwnedHoursStatus({ ...snapshot, timezone: tz }, midnight + minute * 60_000);
    const open = status.open === true && status.confidence === "confirmed";
    if (open) {
      if (openStart == null) openStart = minute;
      openEnd = minute + 15;
    } else if (openStart != null) break;
  }
  if (openStart == null) return null;
  return { openStart, openEnd };
}

function skipList(value) {
  if (Array.isArray(value)) return value.map((id) => String(id).slice(0, 200)).filter(Boolean).slice(0, 20);
  if (value == null || String(value).trim() === "") return [];
  return String(value).split(",").map((id) => id.trim().slice(0, 200)).filter(Boolean).slice(0, 20);
}

function cleanDate(raw, now) {
  const today = siteTodayStr(now);
  if (raw == null || String(raw).trim() === "") return today;
  const date = String(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return null;
  const span = (Date.parse(date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000;
  if (!Number.isFinite(span) || span > 21) return null;
  return date;
}

function placeFromSearch(p, cityName) {
  if (!p || p.id == null) return null;
  const lat = Number(p.lat != null ? p.lat : p.location && p.location.latitude);
  const lng = Number(p.lng != null ? p.lng : p.location && p.location.longitude);
  const name = p.name || (p.displayName && p.displayName.text) || "";
  if (!String(name).trim()) return null;
  return {
    id: String(p.id),
    name: String(name).slice(0, 140),
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    city: p.locality || p.city || cityName || null,
    address: p.formattedAddress || p.address || null,
    types: Array.isArray(p.types) ? p.types : [],
    category: p.category || null,
    primaryType: p.primaryType || null,
    ownedHours: p.ownedHours || null,
  };
}

function nearCity(event, dest) {
  const city = String(event.city || "").toLowerCase().replace(/\./g, "").trim();
  const name = String(dest.name || "").toLowerCase().replace(/\./g, "").trim();
  if (city && name && (city === name || city.startsWith(name) || name.startsWith(city))) return true;
  const km = haversineKm(dest, { lat: event.lat, lng: event.lng });
  if (km == null) return false;
  return km / 1.60934 <= EVENT_RADIUS_MI;
}

function showFromEvent(event) {
  const startMinute = eventClockMinutes(event.start_time);
  const endMinute = eventClockMinutes(event.end_time);
  if (startMinute == null || !event.slug) return null;
  return {
    id: "event:" + event.slug,
    slug: event.slug,
    eventId: event.slug,
    name: String(event.short_title || event.event_name || "").slice(0, 140),
    lat: Number.isFinite(Number(event.lat)) ? Number(event.lat) : null,
    lng: Number.isFinite(Number(event.lng)) ? Number(event.lng) : null,
    city: event.city || null,
    startMinute,
    endMinute,
    ticketUrl: typeof event.official_ticket_url === "string" ? event.official_ticket_url : null,
    href: "/florida-events/" + event.slug,
  };
}

function attachHours(place, window) {
  if (!window) return place;
  return { ...place, openStart: window.openStart, openEnd: window.openEnd };
}

function stopShell(role, item, whenMinute) {
  const href = item.href || (item.slug ? "/florida-events/" + item.slug : "/places/" + encodeURIComponent(item.id));
  return {
    role,
    id: String(item.id),
    name: item.name,
    when: clockLabel(whenMinute),
    href,
    lat: item.lat,
    lng: item.lng,
    city: item.city || null,
    address: item.address || null,
    types: item.types || null,
    category: item.category || null,
    primaryType: item.primaryType || null,
    slug: item.slug || null,
    eventId: item.eventId || null,
    ticketUrl: item.ticketUrl || null,
  };
}

function directionsFor(stop) {
  return directionsUrl({
    name: stop.name,
    venue: stop.name,
    city: stop.city,
    state: "FL",
    address: stop.address,
    lat: stop.lat,
    lng: stop.lng,
    place_id: stop.role === "show" ? null : stop.id,
  });
}

async function readPool(findPlaces, query, dest) {
  let result;
  try {
    result = await findPlaces({ query, lat: dest.lat, lng: dest.lng });
  } catch (e) {
    return { unavailable: true, places: [] };
  }
  if (!result || result.status === "unavailable") return { unavailable: true, places: [] };
  const places = Array.isArray(result.places) ? result.places : [];
  return { unavailable: false, places };
}

function defaultDeps() {
  return {
    findPlaces: (q) => searchOwnedPlaces(q),
    loadEvents: (date) => fetchCuratedEvents({ upcomingFrom: date }),
    hoursFor: (place, date) => {
      try {
        const snap = resolveOwnedHoursSnapshot(place.id, {
          existingOwnedHours: place.ownedHours,
          lat: place.lat,
          lng: place.lng,
          placeName: place.name,
        });
        return eveningWindow(snap, date, place.lat, place.lng);
      } catch (e) {
        return null;
      }
    },
    ctaFor: (stop, date) => resolveNightPartnerCta(stop, { date }),
  };
}

export async function buildPlanMyNight(input = {}, deps = defaultDeps()) {
  const now = input.now instanceof Date ? input.now : new Date();
  const city = String(input.city || "").trim().slice(0, 80);
  const dest = parsePlannerCity(city);
  if (!dest) return { status: 400, body: { ok: false, reason: "unknown_city" } };
  const date = cleanDate(input.date, now);
  if (!date) return { status: 400, body: { ok: false, reason: "bad_date" } };
  const parsedStart = input.start == null || String(input.start).trim() === "" ? null : parseStartMinute(input.start);
  if (input.start != null && String(input.start).trim() !== "" && parsedStart == null) {
    return { status: 400, body: { ok: false, reason: "bad_time" } };
  }
  const tonightDefault = date === siteTodayStr(now) && siteHourFloat(now) >= 17;
  const base = parsedStart == null ? (tonightDefault ? Math.floor(siteHourFloat(now) * 60) : 19 * 60) : parsedStart;
  const start = effectiveStartMinute(base, now, date);
  if (!startIsEvening(start)) return { status: 400, body: { ok: false, reason: "bad_time" } };

  // Singular type words so the owned search category match hits restaurant / bar.
  // The city point is the center. Pools stay in the order that search returns.
  const dinnerRead = await readPool(deps.findPlaces, "restaurant", dest);
  const lateRead = await readPool(deps.findPlaces, "bar", dest);
  if (dinnerRead.unavailable || lateRead.unavailable) {
    return { status: 503, body: { ok: false, reason: "unavailable" } };
  }
  let events;
  try {
    events = await deps.loadEvents(date);
  } catch (e) {
    return { status: 503, body: { ok: false, reason: "unavailable" } };
  }
  if (!Array.isArray(events)) return { status: 503, body: { ok: false, reason: "unavailable" } };

  const hoursFor = deps.hoursFor || (() => null);
  const dinners = [];
  for (const row of dinnerRead.places) {
    if (dinners.length >= POOL) break;
    const place = placeFromSearch(row, dest.name);
    if (!place) continue;
    let hours = null;
    try { hours = await hoursFor(place, date); } catch (e) { hours = null; }
    dinners.push(attachHours(place, hours));
  }
  const lateNights = [];
  for (const row of lateRead.places) {
    if (lateNights.length >= POOL) break;
    const place = placeFromSearch(row, dest.name);
    if (!place) continue;
    let hours = null;
    try { hours = await hoursFor(place, date); } catch (e) { hours = null; }
    lateNights.push(attachHours(place, hours));
  }

  const matched = [];
  for (const event of events) {
    if (!event || thisWeekOccurrence(event, date, { last: date }) !== date) continue;
    if (!nearCity(event, dest)) continue;
    matched.push(event);
  }
  matched.sort((a, b) => thisWeekRank(a, b, date));
  const shows = [];
  for (const event of matched) {
    if (shows.length >= POOL) break;
    const show = showFromEvent(event);
    if (show && show.name) shows.push(show);
  }

  const picked = sequenceNight({
    dinners,
    shows,
    lateNights,
    startMinute: start,
    skip: {
      dinner: skipList(input.skipDinner),
      show: skipList(input.skipShow),
      late: skipList(input.skipLate),
    },
  });
  if (!picked) {
    return { status: 200, body: { ok: false, reason: "no_route", city: dest.name, date, start: clockLabel(start) } };
  }

  const ctaFor = deps.ctaFor || ((stop) => resolveNightPartnerCta(stop, { date }));
  const dinnerStop = stopShell("dinner", picked.dinner, picked.arrival);
  const showStop = stopShell("show", picked.show, picked.showStart);
  const lateStop = stopShell("late", picked.late, picked.lateAt);
  for (const stop of [dinnerStop, showStop, lateStop]) {
    let cta = null;
    try { cta = await ctaFor(stop, date); } catch (e) { cta = null; }
    stop.cta = cta || null;
    stop.directions = directionsFor(stop);
    if (stop.role !== "show") stop.href = "/places/" + encodeURIComponent(stop.id);
  }
  return {
    status: 200,
    body: toPublicNight({
      city: dest.name,
      date,
      start: clockLabel(start),
      stops: [dinnerStop, showStop, lateStop],
      gaps: [
        { after: "dinner", minutes: picked.gap1 },
        { after: "show", minutes: picked.gap2 },
      ],
    }),
  };
}
