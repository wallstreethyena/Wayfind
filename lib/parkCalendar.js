// lib/parkCalendar.js — was this theme park really open while interest rose?
//
// WHY THIS EXISTS (live check, 2026-12-31): Disney's Blizzard Beach and Typhoon
// Lagoon both showed a real rise in Wikipedia reads. People were reading about
// them because they were CLOSED: one for cold weather since Christmas, one for
// maintenance since September. A rise caused by a closure is not a reason to go.
//
// ThemeParks.wiki publishes every big Florida park's operating days, free and
// without a key. A park, and anything standing inside one, may be called
// trending only when that calendar shows it open today and open through the week
// the rise was measured in. A water park no calendar covers is never called
// trending: they close on cold days and nothing free says which.
//
// Pure except readParks(). No metered call. The caller passes the clock in.
import { railDistanceMi } from "./railCoverage.js";
import { utcCalendarDateKey } from "./siteTime.js";

const API = "https://api.themeparks.wiki/v1/entity/";
const DAY = 86400000;
/** Inside this distance of a park's own point, a place is in that park. */
export const PARK_INSIDE_MI = 0.6;
/** Of the seven days before today, how many the park must have opened. */
export const PARK_MIN_OPEN_DAYS = 6;
export const PARK_CHECK_MAX_AGE_MS = 12 * 3600000;

const WDW = "e957da41-3552-4cf6-b636-5babc5cbc4e5", UNI = "89db5d43-c434-4097-b71f-f6869f495a22", SEA = "643e837e-b244-4663-8d3a-148c26ecba9c",
  BUSCH = "1d92560c-474f-4425-906d-e9dd2f2da6ca", LEGO = "7a4adf8d-8c3f-4300-b277-19707e4f8e12", PEPPA = "4a2cc72e-04ef-4108-ab63-6d8416263efd";
export const FLORIDA_PARKS = Object.freeze([
  ["75ea578a-adc8-4116-a54d-dccb60765ef9", WDW, "Magic Kingdom", 28.4188, -81.5818],
  ["47f90d2c-e191-4239-a466-5892ef59a88b", WDW, "Epcot", 28.3765, -81.5494],
  ["288747d1-8b4f-4a64-867e-ea7c9b27bad8", WDW, "Disney's Hollywood Studios", 28.3581, -81.5591],
  ["1c84a229-8862-4648-9c71-378ddd2c7693", WDW, "Disney's Animal Kingdom", 28.3574, -81.5906],
  ["b070cbc5-feaa-4b87-a8c1-f94cca037a18", WDW, "Disney's Typhoon Lagoon", 28.3664, -81.5285],
  ["ead53ea5-22e5-4095-9a83-8c29300d7c63", WDW, "Disney's Blizzard Beach", 28.3522, -81.5739],
  ["eb3f4560-2383-4a36-9152-6b3e5ed6bc57", UNI, "Universal Studios Florida", 28.4794, -81.4685],
  ["267615cc-8943-4c2a-ae2c-5da728ca591f", UNI, "Universal Islands of Adventure", 28.4717, -81.4702],
  ["12dbb85b-265f-44e6-bccf-f1faa17211fc", UNI, "Universal Epic Universe", 28.4408, -81.4479],
  ["fe78a026-b91b-470c-b906-9d2266b692da", UNI, "Universal Volcano Bay", 28.462, -81.4725],
  ["27d64dee-d85e-48dc-ad6d-8077445cd946", SEA, "SeaWorld Orlando", 28.411, -81.4612],
  ["9e2867f8-68eb-454f-b367-0ed0fd72d72a", SEA, "Aquatica Orlando", 28.4159, -81.4563],
  ["91f5c7f3-373b-42e1-9f24-f769e4a3f7da", SEA, "Discovery Cove", 28.4051, -81.4631],
  ["bb285952-7e52-4a07-a312-d0a1ed91a9ac", LEGO, "LEGOLAND Florida", 27.9883, -81.6908],
  ["90d49146-8ae8-4f74-b2e6-2c91f3be6067", PEPPA, "Peppa Pig Theme Park", 27.9872, -81.689],
  ["fc40c99a-be0a-42f4-a483-1e939db275c2", BUSCH, "Busch Gardens Tampa Bay", 28.0371, -82.4195],
  ["7d6c4a8b-f12b-4735-827c-26235198aed2", BUSCH, "Adventure Island", 28.0417, -82.413],
].map(([id, resort, name, lat, lng]) => Object.freeze({ id, resort, name, lat, lng })));

const key = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u2122\u00ae'\u2019]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const ownName = (park, name) => key(name).includes(key(park.name));

/** The park a place is, or stands inside, or null. */
export function parkOf(place) {
  const lat = Number(place?.lat), lng = Number(place?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const near = FLORIDA_PARKS.map((park) => ({ park, mi: railDistanceMi(lat, lng, park.lat, park.lng) }))
    .filter((x) => x.mi <= PARK_INSIDE_MI).sort((a, b) => a.mi - b.mi);
  return (near.find((x) => ownName(x.park, place.name)) || near[0])?.park || null;
}
const isWaterPark = (place) => [place?.primaryType, place?.primary_type].includes("water_park");
/** Must this place show a park calendar before it can be called trending? */
export const needsParkCheck = (place) => !!parkOf(place) || isWaterPark(place);

const shift = (day, n) => utcCalendarDateKey(Date.parse(day + "T12:00:00Z") + n * DAY);
/** Months the calendar has to cover: a week back through today. */
export const parkMonths = (today) => [...new Set([shift(today, -7), today].map((d) => d.slice(0, 7)))];

/** The days a park opened its gates, from the calendar's own entries. */
export function openDaysFrom(schedules) {
  const days = new Set();
  for (const s of schedules) for (const e of Array.isArray(s?.schedule) ? s.schedule : []) {
    if (e?.type === "OPERATING" && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) days.add(e.date);
  }
  return [...days].sort();
}

/** Why the calendar does not support calling this place trending. Empty = it does. */
export function parkProblems(place, check, { today, nowMs }) {
  if (!needsParkCheck(place)) return [];
  const at = Date.parse(check?.checkedAt || "");
  if (!Number.isFinite(at) || nowMs - at > PARK_CHECK_MAX_AGE_MS || at > nowMs + 3600000 || !Array.isArray(check.openDays)) return ["open_unconfirmed"];
  const open = new Set(check.openDays);
  if (!open.has(today)) return ["park_closed_today"];
  let week = 0;
  for (let i = 1; i <= 7; i++) if (open.has(shift(today, -i))) week++;
  if (week < PARK_MIN_OPEN_DAYS) return ["park_closed_this_week"];
  return check.rideDown ? ["ride_closed"] : [];
}

/** A ride the park lists as down for refurbishment, by its exact name. */
export function rideIsDown(live, name) {
  const want = key(name);
  return (Array.isArray(live?.liveData) ? live.liveData : []).some((r) => key(r?.name) === want && r.status === "REFURBISHMENT");
}

/**
 * Read the calendars these places need. A read that fails leaves its places
 * without a check, and a place without a check is not called trending.
 * @returns {{checks: Map<string, object>, read: number, failed: number}}
 */
export async function readParks(places, { today, nowMs, fetchImpl = fetch, userAgent }) {
  const checks = new Map(), parks = new Map(), lives = new Map();
  let failed = 0;
  const get = async (path) => {
    const r = await fetchImpl(API + path, { headers: { Accept: "application/json", "User-Agent": userAgent }, cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error("park calendar " + r.status);
    return r.json();
  };
  const once = (map, k, fn) => { if (!map.has(k)) map.set(k, fn().catch(() => { failed++; return null; })); return map.get(k); };
  await Promise.all(places.map(async (place) => {
    const park = parkOf(place);
    if (!park) return;
    const openDays = await once(parks, park.id, async () =>
      openDaysFrom(await Promise.all(parkMonths(today).map((m) => get(`${park.id}/schedule/${m.replace("-", "/")}`)))));
    if (!openDays) return;
    let rideDown = false;
    if (!ownName(park, place.name)) {
      const live = await once(lives, park.resort, () => get(`${park.resort}/live`));
      if (!live) return;
      rideDown = rideIsDown(live, place.name);
    }
    const from = shift(today, -8), to = shift(today, 1);
    checks.set(place.id, { park: park.name, checkedAt: new Date(nowMs).toISOString(), openDays: openDays.filter((d) => d >= from && d <= to), rideDown });
  }));
  return { checks, read: parks.size, failed };
}
