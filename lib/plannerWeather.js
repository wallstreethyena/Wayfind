// lib/plannerWeather.js — today's real forecast steers the planner (owner,
// 2026-11-27: "a differentiated experience" from Google and Yelp, so a plan
// for a rainy or very hot day leans indoors on its own).
//
// HONEST BY CONSTRUCTION
//   - Numbers come only from Open-Meteo's forecast for the city's own
//     coordinates (free, no key, same source lib/guideNow.js already uses).
//   - A day with no forecast (too far ahead, network down) changes nothing and
//     says nothing. The planner never guesses the weather.
//   - The note names the forecast number it acted on, so the visitor can see
//     why the plan leans indoors and judge for themselves.
import { fetchDeadline, NET_DEADLINE_MS } from "./fetchDeadline.js";
import { tzForPoint } from "./nowContext.js";
import { addCalendarDays, normalizeStopDate } from "./tripDays.js";

export const RAIN_LEAN_PCT = 50;   // daily max chance of rain at or above this leans the plan indoors
export const HEAT_LEAN_F = 95;     // daily max feels like temperature at or above this leans indoors
const FORECAST_DAYS = 7;

/** The Open-Meteo URL for one city. PURE. Null when the coordinates are unusable. */
export function forecastUrl(dest, { hourly = false } = {}) {
  if (!dest || dest.lat == null || dest.lng == null || dest.lat === "" || dest.lng === "") return null;
  const lat = Number(dest.lat), lng = Number(dest.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(4) + "&longitude=" + lng.toFixed(4) +
    "&daily=precipitation_probability_max,apparent_temperature_max&temperature_unit=fahrenheit" +
    "&timezone=" + encodeURIComponent(tzForPoint(lat, lng)) + "&forecast_days=" + FORECAST_DAYS +
    (hourly ? "&hourly=precipitation_probability,apparent_temperature,weather_code" : "");
}

const rainProbability = (value) => Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : null;
const apparentTemperature = (value) => Number.isFinite(value) && value > -60 && value < 140 ? Math.round(value) : null;

/** Open-Meteo daily JSON to { "YYYY-MM-DD": { rainPct, feelsHighF } }. PURE. Drops anything malformed. */
export function dailyByDate(json) {
  const d = json && json.daily;
  const out = {};
  if (!d || !Array.isArray(d.time)) return out;
  d.time.forEach((date, i) => {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const rain = Array.isArray(d.precipitation_probability_max) ? d.precipitation_probability_max[i] : null;
    const feels = Array.isArray(d.apparent_temperature_max) ? d.apparent_temperature_max[i] : null;
    out[date] = {
      rainPct: rainProbability(rain),
      feelsHighF: apparentTemperature(feels),
    };
  });
  return out;
}

/**
 * Should the plan for these dates lean indoors? PURE. Returns null when no
 * date in the plan has a forecast, or { lean: "rain"|"heat"|null, date,
 * rainPct, feelsHighF } for the plan's wettest (then hottest) day.
 */
export function weatherLean(byDate, dates) {
  const days = (Array.isArray(dates) ? dates : []).map((dt) => ({ date: dt, ...(byDate && byDate[dt]) })).filter((x) => x.rainPct != null || x.feelsHighF != null);
  if (!days.length) return null;
  const wettest = [...days].sort((a, b) => (b.rainPct ?? -1) - (a.rainPct ?? -1))[0];
  if (wettest.rainPct != null && wettest.rainPct >= RAIN_LEAN_PCT) return { lean: "rain", date: wettest.date, rainPct: wettest.rainPct, feelsHighF: wettest.feelsHighF };
  const hottest = [...days].sort((a, b) => (b.feelsHighF ?? -999) - (a.feelsHighF ?? -999))[0];
  if (hottest.feelsHighF != null && hottest.feelsHighF >= HEAT_LEAN_F) return { lean: "heat", date: hottest.date, rainPct: hottest.rainPct, feelsHighF: hottest.feelsHighF };
  return { lean: null, date: wettest.date, rainPct: wettest.rainPct, feelsHighF: wettest.feelsHighF };
}

function dayWord(date, todayYmd) {
  if (date === todayYmd) return "today";
  const d = new Date(date + "T12:00:00Z");
  const t = new Date(todayYmd + "T12:00:00Z");
  if (Math.round((d - t) / 86400000) === 1) return "tomorrow";
  return "on " + d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

/** One plain sentence for the visitor, or null when the plan was not changed. PURE. No dashes. */
export function weatherNote(w, cityName, todayYmd) {
  if (!w || !w.lean) return null;
  const city = String(cityName || "").trim() || "the area";
  const when = dayWord(w.date, todayYmd);
  if (w.lean === "rain") return `Rain is likely in ${city} ${when} (${w.rainPct}% chance), so this plan leans indoors.`;
  return `It should feel like ${w.feelsHighF}°F in ${city} ${when}, so this plan leans indoors and shaded.`;
}

/** Fetch the forecast for one city. Resolves the by-date map, or {} on any failure. Never throws. */
export async function fetchForecast(dest, fetchImpl = fetchDeadline, deadlineMs = NET_DEADLINE_MS) {
  return dailyByDate(await readForecast(forecastUrl(dest), fetchImpl, deadlineMs));
}

async function readForecast(url, fetchImpl, deadlineMs) {
  if (!url || process.env.NEXT_PHASE === "phase-production-build") return null;
  try {
    const r = await fetchImpl(url, { next: { revalidate: 1800 } }, deadlineMs);
    return r?.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

function hourlyByTime(json) {
  const hourly = json?.hourly;
  if (!Array.isArray(hourly?.time)) return {};
  const out = {};
  for (const [index, time] of hourly.time.entries()) {
    if (typeof time !== "string" || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):00$/.test(time)) continue;
    const code = hourly.weather_code?.[index];
    const knownCode = Number.isInteger(code) && WMO_WORDS.some(([codes]) => codes.includes(code));
    // Repeated local hours can be ambiguous during the change back from daylight saving time.
    out[time] = Object.hasOwn(out, time) ? null : {
      rainPct: rainProbability(hourly.precipitation_probability?.[index]),
      feelsF: apparentTemperature(hourly.apparent_temperature?.[index]),
      storm: knownCode ? [95, 96, 99].includes(code) : null,
    };
  }
  return out;
}

export async function fetchOutingForecast(dest, fetchImpl = fetchDeadline, deadlineMs = 1800) {
  const json = await readForecast(forecastUrl(dest, { hourly: true }), fetchImpl, deadlineMs);
  return { daily: dailyByDate(json), hourly: hourlyByTime(json) };
}

/** Forecast for the local hour containing this visit. Precipitation probability
 * is reported for the hour ending at the provider timestamp. */
export function forecastForHour(hourly, date, minute) {
  if (!normalizeStopDate(date) || !Number.isFinite(minute) || minute < 0 || minute >= 1440) return null;
  const hour = Math.floor(minute / 60);
  const key = (day, h) => day + "T" + String(h).padStart(2, "0") + ":00";
  const start = hourly?.[key(date, hour)];
  const end = hourly?.[hour === 23 ? key(addCalendarDays(date, 1), 0) : key(date, hour + 1)];
  if (start === null || end === null) return null;
  const reading = { rainPct: end?.rainPct ?? null, feelsF: start?.feelsF ?? null, storm: start?.storm ?? null };
  return Object.values(reading).some(value => value != null) ? reading : null;
}

/**
 * Add "indoors" to the planner's interests when the forecast says so. PURE.
 * Returns the same parsed object when nothing changes.
 */
export function leanParsed(parsed, w) {
  if (!parsed || !w || !w.lean) return parsed;
  const prefs = parsed.preferences || {};
  const interests = [...new Set([...(prefs.interests || []), "indoors"])];
  return { ...parsed, preferences: { ...prefs, interests } };
}

// ── right now (owner 2026-11-28: "make sure the AI knows the weather") ──────
// The current conditions for one point, from the same free Open-Meteo source.
// Unknown stays unknown: no reading means the AI says nothing about weather.

const WMO_WORDS = [
  [[0], "clear"], [[1], "mostly clear"], [[2], "partly cloudy"], [[3], "overcast"], [[45, 48], "foggy"],
  [[51, 53, 55, 56, 57], "drizzly"], [[61, 63, 65, 66, 67, 80, 81, 82], "rainy"], [[71, 73, 75, 77, 85, 86], "snowy"], [[95, 96, 99], "stormy"],
];

/** The Open-Meteo URL for current conditions at a point. PURE. Null when unusable. */
export function currentWeatherUrl(point) {
  if (!point || point.lat == null || point.lng == null) return null;
  const lat = Number(point.lat), lng = Number(point.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  // One reading per town: two points a few miles apart (the visitor's spot and the city center) used to read two
  // different temperatures in the same minute (live 2026-12-12: 51 and 48 for Parrish). One decimal is about 7 miles.
  return "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(1) + "&longitude=" + lng.toFixed(1) +
    "&current=temperature_2m,precipitation,weather_code&daily=precipitation_probability_max&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=1";
}

/** Open-Meteo JSON to { tempF, words, wet, rainPct } or null. PURE. */
export function parseCurrentWeather(json) {
  const c = json && json.current;
  if (!c) return null;
  const tempF = Number.isFinite(c.temperature_2m) ? Math.round(c.temperature_2m) : null;
  const code = Number.isFinite(c.weather_code) ? c.weather_code : null;
  const entry = code == null ? null : WMO_WORDS.find(([codes]) => codes.includes(code));
  const words = entry ? entry[1] : null;
  const rainArr = json.daily && Array.isArray(json.daily.precipitation_probability_max) ? json.daily.precipitation_probability_max : [];
  const rainPct = Number.isFinite(rainArr[0]) && rainArr[0] >= 0 && rainArr[0] <= 100 ? Math.round(rainArr[0]) : null;
  const wet = (Number.isFinite(c.precipitation) && c.precipitation > 0.1) || words === "rainy" || words === "stormy" || words === "drizzly";
  if (tempF == null && !words) return null;
  return { tempF, words, wet: Boolean(wet), rainPct };
}

/** Fetch current conditions. Resolves the parsed reading or null. Never throws. */
export async function fetchCurrentWeather(point, fetchImpl = fetchDeadline) {
  const url = currentWeatherUrl(point);
  if (!url || process.env.NEXT_PHASE === "phase-production-build") return null;
  try {
    const r = await fetchImpl(url, { next: { revalidate: 600 } }, NET_DEADLINE_MS);
    if (!r || !r.ok) return null;
    return parseCurrentWeather(await r.json());
  } catch {
    return null;
  }
}

// Only send readings for the requested dates. A missing reading stays unknown.
export function tripForecast(byDate, dates) {
  return Object.fromEntries(dates.filter(date => byDate[date]?.rainPct != null ||
    byDate[date]?.feelsHighF != null).map(date => [date, byDate[date]]));
}

export function forecastAnswer(city, dates, readings) {
  return dates.map(date => {
    const label = forecastDateLabel(date);
    const reading = readings[date];
    const facts = [];
    if (reading?.rainPct != null) facts.push("up to " + reading.rainPct + "% chance of rain");
    if (reading?.feelsHighF != null) facts.push("a feels-like high of " + reading.feelsHighF + "°F");
    return facts.length ? city + ", " + label + ": " + facts.join(" and ") + "." :
      "I don’t have a forecast for " + city + " on " + label + " yet.";
  }).join(" ");
}

export function forecastDateLabel(date) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
  });
}
