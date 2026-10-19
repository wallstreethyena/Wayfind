// lib/mlbGameTimes.js — first pitch for Florida MLB home games comes from MLB.
//
// THE BUG (2026-10-19): /events/tampa/tonight listed "Cleveland Guardians at
// Tampa Bay Rays: ALCS (Home Game 3, If Necessary)" at 17:00. First pitch for
// ALCS Game 6 was 8:08 PM ET (MLB Stats API gamePk 849815, gameDate
// 2026-10-20T00:08:00Z). It was NOT a UTC/offset bug: Ticketmaster's
// dates.start.localTime is the venue wall clock and we store and emit it
// correctly with -04:00. Two things were wrong:
//   1. Ticketmaster publishes a PLACEHOLDER time on postseason "If Necessary"
//      inventory (17:00 on Oct 16-17, then 20:00 from Oct 18). Neither is the
//      real first pitch; MLB sets that once the series schedule is fixed.
//   2. The shared event feed is cached for 21 days (app/api/events/route.js),
//      so the earliest placeholder and its ticket-inventory title ("Home Game 3,
//      If Necessary") kept serving long after the game was confirmed.
//
// THE FIX: at READ time (so a cached row is corrected too, without touching the
// cache rules), any Ticketmaster MLB game whose HOME team plays in Florida is
// matched against MLB's own public schedule (statsapi.mlb.com, free, no key,
// the feed MLB.com itself renders). A match replaces the time with MLB's
// gameDate converted to America/New_York wall clock, pins the zone, and swaps
// the ticket-feed title for MLB's own description ("ALCS Game 6"). No match,
// a TBD start, or any network failure leaves the row exactly as it was.
import { dtf } from "./intlCache.js";

// Florida MLB home teams (regular season and postseason). Spring training is
// out of scope: those games are listed under other clubs' home ids and carry
// day times Ticketmaster already gets right.
export const FL_MLB_HOME = Object.freeze({
  139: "Tampa Bay Rays",
  146: "Miami Marlins",
});
const HOME_NAMES = Object.values(FL_MLB_HOME);
const SCHEDULE_URL = "https://statsapi.mlb.com/api/v1/schedule";
const FETCH_MS = 2500;
const MAX_SPAN_DAYS = 40;

export function isFloridaMlbHomeGame(e) {
  if (!e || !e.date || !e.name) return false;
  const sport = String(e.subGenre || "") + " " + String(e.genre || "");
  if (!/\bMLB\b|baseball/i.test(sport)) return false;
  return HOME_NAMES.some((h) => new RegExp("\\b(?:at|vs\\.?)\\s+" + h.replace(/\./g, "\\.") + "\\b", "i").test(e.name));
}

/** "2026-10-20T00:08:00Z" -> { date: "2026-10-19", time: "20:08:00" } in Eastern. */
export function easternWallClock(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return null;
  const parts = {};
  for (const p of dtf("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d)) parts[p.type] = p.value; // one-clock-ok: converts MLB's UTC first-pitch instant to the Eastern wall clock of the game, not a daypart
  if (!parts.year) return null;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` };
}

/** Flatten an MLB schedule payload into the games we can match. */
export function scheduleGames(payload) {
  const out = [];
  for (const day of (payload && Array.isArray(payload.dates) ? payload.dates : [])) {
    for (const g of (Array.isArray(day.games) ? day.games : [])) {
      const home = g && g.teams && g.teams.home && g.teams.home.team ? g.teams.home.team : null;
      const away = g && g.teams && g.teams.away && g.teams.away.team ? g.teams.away.team : null;
      if (!home || !away || !FL_MLB_HOME[home.id]) continue;
      out.push({
        gamePk: g.gamePk,
        officialDate: g.officialDate || day.date,
        gameDate: g.gameDate,
        tbd: !!(g.status && g.status.startTimeTBD),
        state: g.status ? String(g.status.detailedState || "") : "",
        home: home.name, away: away.name,
        description: typeof g.description === "string" ? g.description.trim() : "",
      });
    }
  }
  return out;
}

/** PURE. Apply MLB's schedule to feed rows. Unmatched rows are returned untouched. */
export function applyMlbSchedule(events, games) {
  if (!Array.isArray(events) || !events.length || !Array.isArray(games) || !games.length) return events;
  return events.map((e) => {
    if (!isFloridaMlbHomeGame(e)) return e;
    const name = String(e.name).toLowerCase();
    const g = games.find((x) => x.officialDate === e.date && name.includes(x.home.toLowerCase()) && name.includes(x.away.toLowerCase()));
    if (!g) return e;
    const out = { ...e, timezone: "America/New_York", mlbGamePk: g.gamePk };
    if (/postponed|cancel/i.test(g.state)) out.status = /postponed/i.test(g.state) ? "postponed" : "cancelled";
    if (!g.tbd && g.gameDate) {
      const wall = easternWallClock(g.gameDate);
      // MLB's officialDate is the calendar day of first pitch in the home
      // team's zone; only trust the clock when the two agree.
      if (wall && wall.date === e.date) out.time = wall.time;
    } else if (g.tbd) {
      out.time = "";
    }
    if (g.description) out.name = `${g.away} at ${g.home}: ${g.description}`;
    return out;
  });
}

async function fetchSchedule(start, end, fetchImpl) {
  const qs = new URLSearchParams({ sportId: "1", teamId: Object.keys(FL_MLB_HOME).join(","), startDate: start, endDate: end });
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), FETCH_MS) : null;
  try {
    const r = await fetchImpl(`${SCHEDULE_URL}?${qs}`, { signal: ctrl ? ctrl.signal : undefined, next: { revalidate: 900 } });
    if (!r || !r.ok) return [];
    return scheduleGames(await r.json());
  } catch { return []; }
  finally { if (timer) clearTimeout(timer); }
}

/** Fail-soft: never throws, never drops a row, one schedule request per call. */
export async function reconcileMlbGames(events, { fetchImpl = globalThis.fetch } = {}) {
  try {
    if (!Array.isArray(events) || typeof fetchImpl !== "function") return events;
    const dates = events.filter(isFloridaMlbHomeGame).map((e) => e.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    if (!dates.length) return events;
    const start = dates[0];
    let end = dates[dates.length - 1];
    const span = (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000;
    // Calendar arithmetic on a date-only "YYYY-MM-DD" (no clock, no zone).
    if (span > MAX_SPAN_DAYS) {
      const d = new Date(Date.parse(start + "T00:00:00Z") + MAX_SPAN_DAYS * 86400000);
      end = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    }
    const games = await fetchSchedule(start, end, fetchImpl);
    return applyMlbSchedule(events, games);
  } catch { return events; }
}
