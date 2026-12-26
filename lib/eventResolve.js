// Events pipeline integrity, Phases 1-3 (EVENTS_PIPELINE_DIAGNOSIS.md).
// Server-side: (a) the shared provider helpers that both the aggregator
// route and the detail page need (LibCal iCal parsing, the curated local
// staples generator), and (b) resolveEventById -- given the id embedded in
// an internal /events/[city]/[slug] URL, re-fetch that one event from its
// provider so a shared/reloaded link renders real, current data. Only the
// providers in lib/eventsPipeline.js RESOLVABLE_ID are supported here, by
// design: an internal URL we can't re-resolve later is a future 404.

import { haversineMi, siteTodayStr, RESOLVABLE_ID, lastEventDay } from "./eventsPipeline.js";
import { siteAnchorDate } from "./siteTime.js";
import { EVENT_CALLED_OFF } from "./eventTime.js";
import { sbEnv } from "./serverCache.js";
import { DB_DEADLINE_MS, fetchDeadline } from "./fetchDeadline.js";
import { cityListFeedKeys } from "./eventsFeedKey.js";
import * as React from "react";

import { dtf } from "./intlCache.js";
// --- LibCal iCal parsing (moved verbatim from app/api/events/route.js) ---
export function unfoldICS(text) {
  return text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
}
export function unescapeICS(s) {
  return (s || "").replace(/\\n/gi, " ").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
}
// v6.03 timezone fix: the Manatee LibCal feed stamps DTSTART in UTC (trailing
// Z, e.g. 20260713T220000Z). The old code copied the raw UTC clock into the
// displayed `time`, so a 6 PM library program (22:00Z) rendered as "22:00" —
// the "10 PM library events" bug. When the stamp is UTC we now derive BOTH the
// displayed date and time from the Gulf-Coast local (America/New_York) wall
// time of that instant, which also corrects the date when the instant crosses
// local midnight (00:30Z on the 14th is really 8:30 PM on the 13th). `dt` stays
// the true UTC instant (used for sorting/window filtering, unchanged). Floating
// (no-Z) and date-only stamps are already local and pass through untouched.
export function parseICSDate(val) {
  const m = (val || "").match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const hasTime = m[4] != null;
  const hh = hasTime ? m[4] : null, mi = hasTime ? m[5] : null;
  let dt;
  if (hasTime) dt = m[7] ? new Date(Date.UTC(y, mo - 1, d, +hh, +mi)) : new Date(y, mo - 1, d, +hh, +mi);
  else dt = new Date(y, mo - 1, d);
  let date, time;
  if (hasTime && m[7]) {
    const parts = dtf("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(dt);
    const g = (t) => (parts.find((p) => p.type === t) || {}).value || "";
    let H = g("hour"); if (H === "24") H = "00"; // some engines emit 24 at midnight
    date = `${g("year")}-${g("month")}-${g("day")}`;
    time = `${H}:${g("minute")}`;
  } else {
    date = `${m[1]}-${m[2]}-${m[3]}`;
    time = hasTime ? `${hh}:${mi}` : "";
  }
  return { date, time, dt };
}
export function parseLibCalICS(text) {
  const lines = unfoldICS(text).split(/\r\n|\n|\r/);
  const events = [];
  let cur = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") { cur = {}; continue; }
    if (line === "END:VEVENT") { if (cur) events.push(cur); cur = null; continue; }
    if (!cur) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).split(";")[0].toUpperCase();
    const val = line.slice(idx + 1);
    if (key === "SUMMARY") cur.summary = unescapeICS(val);
    else if (key === "DTSTART") cur.start = val;
    else if (key === "LOCATION") cur.location = unescapeICS(val);
    else if (key === "DESCRIPTION") cur.description = unescapeICS(val);
    else if (key === "URL") cur.url = val.trim();
    else if (key === "UID") cur.uid = val.trim();
    else if (key === "CATEGORIES") cur.categories = unescapeICS(val);
  }
  return events;
}
export const LIBCAL_FEED = "https://manateelibrary.libcal.com/ical_subscribe.php?cid=14834";
export function libcalId(uid, normTitle) {
  return "lib_" + String(uid || normTitle).replace(/[^a-z0-9]/gi, "").slice(0, 40);
}

// --- Curated local staples (moved verbatim from app/api/events/route.js;
// the recurring events small towns actually run on, facts from the venues'
// own materials, geo-fenced to the Parrish / Manatee region) ---
export function localStaplesFor(lat, lng) {
  if (lat == null || lng == null) return { configured: false, events: [] };
  const near = (clat, clng, mi) => haversineMi(lat, lng, clat, clng) <= mi;
  const inParrishRegion = near(27.5859, -82.4254, 30);
  if (!inParrishRegion) return { configured: true, events: [] };
  return { configured: true, events: generateStaples() };
}
// Dates a staple is known NOT to run, read from the organizer's own booking
// calendar. A dated "Get tickets" card for a day with nothing to book is a dead
// end, so those days are never emitted (and an old link to one resolves to
// null, like any other unknown occurrence).
// Florida Railroad Museum Willow Express: FareHarbor item 260375 (the museum's
// booking calendar), read 2026-12-24, lists no departures in December 2026 or
// on Jan 1-8 2027; weekend runs resume Sat Jan 9 (11 AM, 2 PM) and Sun Jan 10.
const STAPLE_NO_RUN = {
  ls_frm_sat: [["2026-12-01", "2027-01-08"]],
  ls_frm_sun: [["2026-12-01", "2027-01-08"]],
};
export function stapleDoesNotRun(baseId, date) {
  const ranges = STAPLE_NO_RUN[baseId];
  return !!ranges && ranges.some(([from, to]) => date >= from && date <= to);
}
// The events feed is cached for up to 21 days with its staple rows already
// expanded, so a no-run date added later must also be dropped from cached rows
// at serve time (app/api/events/route.js upcoming()).
export function isNoRunStaple(event) {
  const m = event && event.source === "Local staples" && String(event.id || "").match(/^(ls_[a-z_]+)_(\d{4}-\d{2}-\d{2})$/);
  return !!m && stapleDoesNotRun(m[1], m[2]);
}
// opts.back (weeks in the past to also emit) is used ONLY by resolveEventById
// so a just-passed staple id still resolves to its page instead of 404-ing
// (owner-reported "Safari can't open" on The Market at Waterside — the feed's
// id embeds a date, and a tap a day later fell outside the forward-only
// window). The feed generator keeps back:0 (future only).
export function generateStaples(now = new Date(), opts = {}) {
  const back = Math.max(0, opts.back || 0);
  const out = [];
  const d = siteAnchorDate(now); // ET-anchored occurrence math + event-id date (was UTC → off-by-a-day after 8 PM ET)
  const pushOn = (target, ev) => {
    const date = target.getFullYear() + "-" + String(target.getMonth() + 1).padStart(2, "0") + "-" + String(target.getDate()).padStart(2, "0"); // ET day (target derives from siteAnchorDate)
    if (stapleDoesNotRun(ev.id, date)) return;
    out.push({ ...ev, id: ev.id + "_" + date, date, time: "", price: ev.price || null, ticketed: !!ev.ticketed, civic: true, source: "Local staples" });
  };
  const days = (dow, weeks) => {
    const arr = [];
    for (let w = -back; w < weeks; w++) {
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + ((dow - d.getDay() + 7) % 7) + w * 7);
      const floor = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back * 7).getTime();
      if (t.getTime() >= floor) arr.push(t);
    }
    return arr;
  };
  for (const t of days(0, 3)) {
    pushOn(t, { id: "ls_waterside_market", name: "The Market at Waterside Place", venue: "Waterside Place, Lakewood Ranch", city: "Lakewood Ranch", lat: 27.3934, lng: -82.4415, segment: "Community", genre: "Farmers market", image: null, url: "https://mywatersideplace.com", ticketed: false });
    pushOn(t, { id: "ls_frm_sun", name: "Florida Railroad Museum scenic train ride", venue: "Florida Railroad Museum", city: "Parrish", lat: 27.5837, lng: -82.4273, segment: "Family", genre: "Heritage railroad", image: null, url: "https://frrm.org", ticketed: true });
  }
  for (const t of days(6, 3)) {
    pushOn(t, { id: "ls_frm_sat", name: "Florida Railroad Museum scenic train ride", venue: "Florida Railroad Museum", city: "Parrish", lat: 27.5837, lng: -82.4273, segment: "Family", genre: "Heritage railroad", image: null, url: "https://frrm.org", ticketed: true });
  }
  return out;
}

// --- By-id resolution -------------------------------------------------

// The events feed already stores its post-validation rows in wf_places_cache
// under ev<N>|... keys. Those rows are the inventory a reader actually saw, so a
// detail click should be able to reuse a still-fresh matching row when a
// provider credential is unavailable. Keep this read narrow and fail closed:
// exact id + provider, a real current date, a usable official URL, and no
// cancelled/postponed state. We never manufacture a row from the URL slug.
function validCachedLocalDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1])
    && date.getUTCMonth() === Number(match[2]) - 1
    && date.getUTCDate() === Number(match[3]);
}

function validCachedLocalTime(value) {
  if (value == null || value === "") return true;
  const match = String(value).match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  return !!match && Number(match[1]) <= 23 && Number(match[2]) <= 59 && (match[3] == null || Number(match[3]) <= 59);
}

export function cachedTicketmasterEventFromRows(rows, fullId, now = new Date()) {
  const today = siteTodayStr(now);
  for (const row of Array.isArray(rows) ? rows : []) {
    const events = row && Array.isArray(row.v) ? row.v : [];
    const event = events.find((candidate) => candidate && candidate.id === fullId);
    if (!event || event.source !== "Ticketmaster" || !event.name || !validCachedLocalDate(event.date) || !validCachedLocalTime(event.time)) continue;
    // Same "still running" rule as the list reader (lib/eventsPipeline.js
    // lastEventDay): a multi-day run stays until its LAST day. Comparing the
    // start date alone dropped a row the list was still showing.
    if (lastEventDay(event) < today || EVENT_CALLED_OFF.test(event.status || "")) continue;
    try {
      const official = new URL(event.url || "");
      if (official.protocol !== "https:") continue;
    } catch { continue; }
    return event;
  }
  return null;
}

// A transient provider failure (429, 408, 5xx, network) where the cached feed
// holds no copy of the row either. That is NOT "this event does not exist":
// callers must answer "try again" (5xx / 503), never a permanent 404.
export class EventSourceUnavailableError extends Error {
  constructor(id) { super("event source unavailable: " + id); this.name = "EventSourceUnavailableError"; this.eventId = id; }
}

// The list reader (app/api/events/route.js) writes the feed with a 21 day exp
// and, when providers fail, serves it for up to 30 days from wrote_at (cget
// staleMs: 30 * DAY). The detail lookup accepts exactly the rows the list can
// still link: fresh, or written within that same 30 day window.
const FEED_STALE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// PostgREST in-list: a value holding a comma, space, or other reserved
// character must be double-quoted (backslash and quote escaped).
const pgInValue = (value) => '"' + String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

export async function resolveCachedTicketmaster(fullId, nowMs = Date.now()) {
  if (!/^tm_[A-Za-z0-9_.:-]{1,116}$/.test(String(fullId || ""))) return null;
  const server = sbEnv();
  if (!server) return null;
  const startedAt = Date.now();
  const fresh = `(exp.gt.${new Date(nowMs).toISOString()},wrote_at.gte.${new Date(nowMs - FEED_STALE_WINDOW_MS).toISOString()})`;
  const contains = `cs.${JSON.stringify([{ id: fullId }])}`;
  const read = async (query) => {
    const response = await fetchDeadline(`${server.url}/rest/v1/wf_places_cache?${query}`, {
      headers: { apikey: server.key, Authorization: `Bearer ${server.key}` },
      cache: "no-store",
    }, DB_DEADLINE_MS);
    if (!response.ok) { const e = new Error("cache read " + response.status); e.status = response.status; throw e; }
    return response.json();
  };
  const log = (via, status) => { try { console.info(JSON.stringify({ tag: "event_cache_fallback", id: fullId, via, ms: Date.now() - startedAt, ...(status ? { status } : {}) })); } catch {} };
  try {
    // 1. The city list feed rows only, by exact primary key (index scan, ~18 ms).
    // The broad k=like scan below read 2,503 feed rows (332 MB) in ~2.1 s and
    // passed the deadline under a crawl. Keys come from lib/eventsFeedKey.js, the
    // same function the writer (app/api/events/route.js) uses.
    const rows = await read(new URLSearchParams({
      k: `in.(${cityListFeedKeys().map(pgInValue).join(",")})`,
      v: contains,
      or: fresh,
      select: "v,wrote_at",
      order: "wrote_at.desc.nullslast",
      limit: "1",
    }).toString());
    if (Array.isArray(rows) && rows.length) {
      log("list-feed");
      return cachedTicketmasterEventFromRows(rows, fullId);
    }
    // 2. Not in any list feed (e.g. a link from the home app feed): the original
    // broad lookup, unchanged.
    const broad = await read(new URLSearchParams({
      // The primary-key prefix confines the JSON containment check to event-feed
      // rows instead of scanning the shared cache's place/photo population.
      k: "like.ev*|*",
      v: contains,
      or: fresh,
      select: "v,wrote_at",
      order: "wrote_at.desc.nullslast",
      limit: "5",
    }).toString());
    const event = broad ? cachedTicketmasterEventFromRows(broad, fullId) : null;
    log(event ? "broad" : "miss");
    return event;
  } catch (error) {
    // A failed or timed-out cache read (list feed or broad) answers "unavailable"; it never
    // falls through to the 2.1 s broad scan, and the log says which status it was.
    log("error", error && error.status ? error.status : (error && error.name) || "error");
    return null;
  }
}

async function cachedOrUnavailable(fullId) {
  const row = await resolveCachedTicketmaster(fullId);
  if (row) return row;
  throw new EventSourceUnavailableError(fullId);
}

async function resolveTicketmaster(rawId) {
  const fullId = "tm_" + rawId;
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return resolveCachedTicketmaster(fullId);
  try {
    const r = await fetchDeadline(`https://app.ticketmaster.com/discovery/v2/events/${encodeURIComponent(rawId)}.json?apikey=${encodeURIComponent(key)}`, { next: { revalidate: 600 } });
    // A definitive provider removal wins over the older feed cache. Only a
    // transient failure may fall back to the exact fresh row the reader saw.
    if (r.status === 404 || r.status === 410) return null;
    if (!r.ok) {
      if (r.status === 408 || r.status === 429 || r.status >= 500) return cachedOrUnavailable(fullId);
      return null;
    }
    const e = await r.json();
    if (!e || !e.id) return cachedOrUnavailable(fullId); // a 200 with no event body is a provider fault, not "no such event"
    const dates = e.dates && e.dates.start ? e.dates.start : {};
    const status = e.dates && e.dates.status && e.dates.status.code ? e.dates.status.code : "";
    const venue = e._embedded && e._embedded.venues && e._embedded.venues[0] ? e._embedded.venues[0] : null;
    const vloc = venue && venue.location ? venue.location : null;
    let img = null;
    if (Array.isArray(e.images) && e.images.length) {
      const wide = e.images.filter((i) => i.ratio === "16_9").sort((a, b) => (b.width || 0) - (a.width || 0));
      img = (wide[0] || e.images[0]).url;
    }
    const cls = Array.isArray(e.classifications) && e.classifications[0] ? e.classifications[0] : null;
    let price = null;
    if (Array.isArray(e.priceRanges) && e.priceRanges.length) {
      const pr = e.priceRanges[0];
      const cur = pr.currency === "USD" ? "$" : (pr.currency ? pr.currency + " " : "");
      if (pr.min != null && pr.max != null) price = pr.min === pr.max ? `${cur}${Math.round(pr.min)}` : `${cur}${Math.round(pr.min)} to ${cur}${Math.round(pr.max)}`;
    }
    return {
      id: "tm_" + e.id, name: e.name || "", date: dates.localDate || "", time: dates.localTime || "",
      venue: venue ? venue.name || "" : "", city: venue && venue.city ? venue.city.name || "" : "",
      // stateCode (not `state`): lib/placeWhere.js prints `state` into the
      // address line and the Apple directions link; this field feeds only the
      // browser-side Apple venue check (lib/appleVenueLocation.js).
      stateCode: venue && venue.state && venue.state.stateCode ? String(venue.state.stateCode) : "",
      address: venue && venue.address && venue.address.line1 ? venue.address.line1 : "",
      lat: vloc && vloc.latitude != null ? Number(vloc.latitude) : null,
      lng: vloc && vloc.longitude != null ? Number(vloc.longitude) : null,
      segment: cls && cls.segment ? cls.segment.name : "", genre: cls && cls.genre ? cls.genre.name : "",
      image: img, price, url: e.url || "", ticketed: true, source: "Ticketmaster",
      status, description: e.info || e.pleaseNote || "",
    };
  } catch (error) {
    if (error instanceof EventSourceUnavailableError) throw error;
    return cachedOrUnavailable(fullId);
  }
}

async function resolveLibCal(fullId) {
  try {
    const r = await fetch(LIBCAL_FEED, { headers: { "User-Agent": "Wayfind/1.0 (+https://www.gowayfind.com)" }, next: { revalidate: 3600 } });
    if (!r.ok) return null;
    const raw = parseLibCalICS(await r.text());
    for (const e of raw) {
      if (!e.summary) continue;
      const title = e.summary.replace(/^cancelled:?\s*/i, "").trim();
      const norm = title.toLowerCase();
      if (libcalId(e.uid, norm) !== fullId) continue;
      const ds = e.start ? parseICSDate(e.start) : null;
      if (!ds) return null;
      return {
        id: fullId, name: title, date: ds.date, time: ds.time,
        venue: e.location || "", city: "Bradenton", address: "",
        lat: null, lng: null, segment: "Community", genre: e.categories || "",
        image: null, price: null,
        url: e.url || "https://manateelibrary.libcal.com/calendar/events",
        ticketed: false, civic: true, source: "Manatee County Library",
        status: /^cancelled/i.test(e.summary) ? "cancelled" : "",
        description: e.description || "",
      };
    }
    return null;
  } catch { return null; }
}

function resolveStaple(fullId) {
  // v5.84: resolve against a window that COVERS the feed's full forward horizon,
  // not a narrower one. The feed emits Sunday staples up to ~20 days out
  // (generateStaples days(0,3), back:0). With only 2 weeks back here, a card for
  // a 15-20-day-out date that was tapped after that date passed (a tab left open,
  // a shared/bookmarked link) fell outside the window and 404'd — the forward/back
  // asymmetry. back:4 (28 days) covers the ~20-day horizon with margin, so a
  // recurring staple's link resolves to its page instead of a dead 404.
  const hit = generateStaples(new Date(), { back: 4 }).find((e) => e.id === fullId);
  if (!hit) return null;
  return { ...hit, address: "", status: "", description: "" };
}

// The one entry point the detail page uses. Returns the normalized event
// (with `status` populated so a cancelled event can render an explicit
// cancelled state instead of a normal page) or null -> the page 404s.
async function resolveEventByIdUncached(id) {
  const safe = String(id || "").trim();
  if (!safe || safe.length > 120) return null;
  if (safe.startsWith("tm_")) return resolveTicketmaster(safe.slice(3));
  if (safe.startsWith("lib_")) return resolveLibCal(safe);
  if (safe.startsWith("ls_")) return resolveStaple(safe);
  return null;
}

// generateMetadata and the page body ask for the same event during one server
// render. React's request cache makes that one authoritative lookup, avoiding
// a provider success for metadata followed by a transient body failure. The
// identity fallback keeps this server helper directly runnable in the repo's
// plain Node guards, whose stable React 18 entry does not expose cache().
export const resolveEventById = typeof React.cache === "function"
  ? React.cache(resolveEventByIdUncached)
  : resolveEventByIdUncached;

// Parse "/events/[city]/[slug]" slug: "<title-slug>--<encoded-id>".
export function idFromSlug(slug) {
  const s = String(slug || "");
  // Slugified titles contain no double hyphens. The provider ID may
  // contain them, and truncating a title can leave an extra trailing dash.
  let idx = s.indexOf("--");
  if (idx === -1) return null;
  if (!RESOLVABLE_ID.test(s.slice(idx + 2))) {
    idx = RESOLVABLE_ID.test(s.slice(idx + 3)) && s[idx + 2] === "-" ? idx + 1 : s.lastIndexOf("--");
  }
  try { return decodeURIComponent(s.slice(idx + 2)); } catch { return null; }
}
