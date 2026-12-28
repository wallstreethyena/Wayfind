// lib/eventTonightNearby.js: SERVER ONLY. "More near here tonight" on every
// live event page (owner, voice 2026-12-23: "Three more things happening near
// this ... tonight").
//
// Why: in the 14 days to Dec 23 most Florida visitors landed from Google on
// one event page and left within about 25 seconds without opening a second
// page (Bonita Kris Kringle Village 75% of 193 sessions, San Marco Luminaria
// 95%, Merritt Island and Cocoa Village boat parades 86% and 89%, Candy Cane
// Lane 93%). This row sits right under the event's When and Where and gives
// that reader up to three real next steps for the SAME day or evening:
//   1. other events running that night near the event (the database events
//      the page already reads, through the one shared nearby read, so no extra
//      catalog download: lib/eventNearbyPicks.readEventNearbySource);
//   2. then places near the event that suit that night: the event's own outing
//      picks (lib/eventPairings.js), already checked against regular hours by
//      lib/eventOutingTiming.js, so a place known to be shut that evening
//      never shows as a plan.
// Each pick opens its own Wayfind page. An event pick that sells through an
// approved partner keeps its tracked ticket button (our /api/<provider>/go
// route with this row's surface), never a partner URL built here.
//
// Honesty rules, all structural:
//   - nothing invented: an event's time is shown only when its row states it
//     for that night (lib/eventVisitFacts.eventHoursOnDay); a run with a
//     closed day never shows on that day; no place gets an hours claim;
//   - a real photo or no pick (no blank photo box), the credit on the photo;
//   - no rank numbers or badges on photos, and options, never orders: events
//     by distance then name, places in the event page's own order;
//   - no sold out, called off or postponed event, and never the event itself;
//   - fewer than three real picks shows what is real, then a "more this
//     weekend" link; none shows no row.
// Locked by scripts/test-event-tonight-nearby.mjs.
import {
  localNearbyMiles, nearbyWindow, readEventNearbySource, servablePhoto, withNearbySurface,
} from "./eventNearbyPicks.js";
import { eventDetailTicketAction } from "./curatedEvents.js";
import { ticketsUnavailable } from "./ticketAvailability.js";
import { eventClockMinutes, eventHoursOnDay, eventSessionsOnDay } from "./eventVisitFacts.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { compactDayRule, compactRuleAllows } from "./scheduleNoteDays.js";
import { hasPlacePhotoRef, ownedPlacePhotoSrc } from "./placePhoto.js";
import { isNationalChainPlace } from "./placeEligibility.js";
import { PRECOMPILED_OWNED_HOURS } from "./ownedHoursVerifiedData.js";
import { toDisplayScore } from "./score.js";
import { utcCalendarDateKey } from "./siteTime.js";

export const EVENT_TONIGHT_SURFACE = "event_tonight_nearby";
export const EVENT_TONIGHT_MAX = 3;
// Another event counts as part of the same evening within a short drive.
export const EVENT_TONIGHT_EVENT_MI = 20;
// A place counts as "near this" within a short hop of the venue; farther
// outing picks (the pairing pool reaches 12 miles) only fill a short row.
export const EVENT_TONIGHT_PLACE_MI = 5;
export const EVENT_TONIGHT_PLACE_FILL_MI = 12;
// Events take at most two places in the row while a place can fill the third,
// so the row is a plan for the night (a show, then food or drinks), not three
// tickets in a row.
export const EVENT_TONIGHT_MAX_EVENTS = 2;
export const EVENT_TONIGHT_MORE = Object.freeze({ href: "/this-weekend", label: "More happening this weekend" });

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

const EVENT_LABEL = {
  music: "Concert", food: "Food festival", arts: "Arts", theater: "Show", theatre: "Show",
  sports: "Game", festival: "Festival", family: "Family", market: "Market", holiday: "Holiday event",
  comedy: "Comedy", film: "Film", nightlife: "Nightlife", outdoors: "Outdoors", culture: "Culture",
};

function calendarDay(day) {
  if (typeof day !== "string" || !DATE_RX.test(day)) return false;
  const d = new Date(day + "T12:00:00Z");
  return Number.isFinite(d.getTime()) && utcCalendarDateKey(d) === day;
}

const nameKey = (s) => String(s || "").toLowerCase().replace(/\s*\([^()]*\)\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();

function areaLine(city, distMi) {
  const miles = !Number.isFinite(distMi) ? "" : distMi < 1 ? "under 1 mi away" : Math.round(distMi) + " mi away";
  return [String(city || "").trim(), miles].filter(Boolean).join(" · ");
}

/** The night the row is about: the event's next night from today, or null when it is over. */
export function tonightNight(event, today) {
  const win = nearbyWindow(event || {}, today);
  return win ? win.from : null;
}

/**
 * "tonight", "today" or "on Sat, Dec 27". "Tonight" only when the event's own
 * stated time reaches the evening (starts at 3 p.m. or later, or ends at 6
 * p.m. or later) or no time is stated at all; a stated daytime event says
 * "today".
 */
export function tonightWhen(event, night, today) {
  if (!calendarDay(night)) return "";
  if (night !== today) {
    const d = new Date(night + "T12:00:00Z");
    return "on " + d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  }
  const start = eventClockMinutes(event && event.start_time);
  const end = eventClockMinutes(event && event.end_time);
  if (start == null && end == null) return "tonight";
  return (start != null && start >= 15 * 60) || (end != null && end >= 18 * 60) ? "tonight" : "today";
}

/** The row's heading. */
export function tonightHeading(when) {
  return "More near here " + (when || "tonight");
}

// Nearby catalog rows are the raw wf_events records: wf_events has no
// occurrence_dates column, so a run envelope (Dec 5 to Jan 2) would otherwise
// place Lights in Bloom on New Year's Eve even though the organizer closes
// that night. Use the same verified day list and schedule-note closures every
// other event surface already reads.
function runNights(row) {
  const verified = occurrenceDatesFor(row);
  if (Array.isArray(verified) && verified.length) return verified.filter(calendarDay);
  return Array.isArray(row?.occurrence_dates) ? row.occurrence_dates.filter(calendarDay) : [];
}

// A database event runs on `night`: a listed night, or inside its dates with
// no closed day, never an undated season or a select-nights run with no list.
function runsOn(row, night) {
  if (!row || row.season_undated === true) return false;
  const nights = runNights(row);
  if (nights.length) {
    if (!nights.includes(night)) return false;
  } else {
    if (row.select_nights) return false;
    const start = calendarDay(row.start_date) ? row.start_date : null;
    if (!start) return false;
    const end = calendarDay(row.end_date) ? row.end_date : start;
    if (night < start || night > end) return false;
    const rule = compactDayRule(row);
    if (rule && !compactRuleAllows(rule, night, start)) return false;
  }
  // A stated schedule that skips this day (a closed Monday, a blocked date).
  const sessions = eventSessionsOnDay(nights.length ? { ...row, occurrence_dates: nights } : row, night);
  return !(Array.isArray(sessions) && sessions.length === 0);
}

/** Evening plan: stated start at 3 p.m. or later, end at 6 p.m. or later, an overnight finish, or no stated time. */
export function tonightIsEvening(event) {
  const start = eventClockMinutes(event && event.start_time);
  const end = eventClockMinutes(event && event.end_time);
  if (start == null && end == null) return true;
  if (start != null && end != null && end < start) return true;
  return (start != null && start >= 15 * 60) || (end != null && end >= 18 * 60);
}

/**
 * Other events running on `night` near the event, as row picks. Pure.
 * `exclude` holds name keys already on the page (the ticket shelf).
 */
export function tonightEventPicks(rows, { event = {}, at = null, night, today, exclude = new Set(), maxMi = EVENT_TONIGHT_EVENT_MI, rates = null } = {}) {
  if (!calendarDay(night) || !calendarDay(today) || night < today) return [];
  const ids = new Set([event.id, event.event_id, event.slug, event.christmas_research_id]
    .filter((v) => v != null && v !== "").map((v) => String(v).replace(/^wfc:/, "")));
  const ownName = nameKey(event.name || event.event_name || "");
  const out = [];
  const seen = new Set(exclude);
  if (ownName) seen.add(ownName);
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !r.slug) continue;
    if ([r.event_id, r.slug, r.christmas_research_id].some((v) => v != null && v !== "" && ids.has(String(v).replace(/^wfc:/, "")))) continue;
    if (r.event_status && r.event_status !== "scheduled") continue;
    if (ticketsUnavailable(r)) continue;
    if (!runsOn(r, night)) continue;
    const distMi = localNearbyMiles(at, event.city, r, r.city, maxMi);
    if (distMi == null) continue;
    const src = servablePhoto(r.hero_image);
    if (!src) continue;
    const name = String(r.short_title || r.event_name || "").trim();
    const key = nameKey(name);
    if (!key || seen.has(key)) continue;
    // The ticket way in: an approved partner through our own /go route only.
    // ticketsUnavailable and past days give no action (lib/curatedEvents.js);
    // with `rates` the best paying partner wins a duplicate (lib/partnerChoice.js).
    let ticket = null;
    const action = eventDetailTicketAction(r, { surface: EVENT_TONIGHT_SURFACE, today, rates });
    if (action && action.kind === "affiliate") {
      const href = withNearbySurface(action.href, EVENT_TONIGHT_SURFACE);
      if (href) ticket = { href, label: "Tickets" };
    }
    const kind = String(r.category || "").toLowerCase();
    const label = EVENT_LABEL[kind] || "Event";
    const hours = eventHoursOnDay(r, night);
    const credit = String(r.photoAttr || "").replace(/^photos?\s*(?:by|from|:)\s*/i, "").trim();
    seen.add(key);
    out.push({
      kind: "event",
      id: String(r.event_id || r.slug),
      name,
      href: "/florida-events/" + encodeURIComponent(r.slug),
      line: [label, hours, r.is_free === true ? "Free" : ""].filter(Boolean).join(" · "),
      chip: label,
      when: [hours, r.is_free === true ? "Free" : ""].filter(Boolean).join(" · "),
      area: areaLine(r.city, distMi),
      photo: { src, alt: r.image_alt || name, credit: credit || null },
      ticket,
      distMi,
    });
  }
  return out.sort((a, b) => (a.distMi - b.distMi) || a.name.localeCompare(b.name));
}

function placePhotoSrc(p) {
  if (p && p.photoWithheld) return null;
  if (typeof p?.photo === "string" && /^\/api\/photo\/stored\/[A-Za-z0-9_-]+(?:[?#]|$)/.test(p.photo)) return p.photo;
  const ref = p && (p.photoRef || p.photo_ref);
  if (hasPlacePhotoRef(ref)) return "/api/photo?ref=" + encodeURIComponent(ref) + "&g=2&w=1200";
  return ownedPlacePhotoSrc(p && (p.place_id || p.id), 1200) || null;
}

/**
 * Places near the event that suit its night, from the event page's own outing
 * picks (already admitted and hours-checked). Pure. Places whose before or
 * after role survived the regular hours check come first; one per kind
 * (restaurant, night out, cafe, to do) before a second of any kind.
 */
// A "tonight" row is an evening plan. A cafe, bakery or dessert shop often
// closes before dark, and a breakfast, brunch, lunch or coffee role is a
// daytime stop, so none of them is offered under "tonight" (live 2026-12-23:
// the Selby Lights in Bloom row led with a bakery, and St. Augustine's Nights
// of Lights row offered "Breakfast before" and "Lunch before" a dusk walk).
const DAYTIME_FAMILY = new Set(["Cafe", "Dessert"]);
const DAYTIME_ROLE_RX = /breakfast|brunch|lunch|coffee|bakery|morning|park time/i;
const DAYTIME_PRIMARY = new Set(["breakfast_restaurant", "brunch_restaurant", "bagel_shop", "cafe", "coffee_shop", "bakery", "tea_house"]);
const DAYTIME_NAME_RX = /\b(biscuit|breakfast|brunch|cafe|café|coffee|creperie|crêperie|bakery|bagel|tea room)\b/i;
const HOLIDAY_NIGHTS = new Set(["2026-12-31", "2027-01-01"]);

function minutesOf(clock) {
  if (!clock || clock.hour == null) return null;
  return clock.hour * 60 + (clock.minute || 0);
}

// Regular hours that never reach dinner cannot be an evening meal stop.
function hoursMissEvening(p) {
  const periods = PRECOMPILED_OWNED_HOURS[p && p.id]?.periods;
  if (!Array.isArray(periods) || !periods.length) return false;
  return periods.every(({ open, close }) => {
    const closeMin = minutesOf(close);
    const openMin = minutesOf(open);
    if (closeMin == null || openMin == null) return false;
    if (closeMin <= openMin) return false;
    return closeMin <= 16 * 60;
  });
}

export function fitsEvening(p) {
  if (!p || DAYTIME_FAMILY.has(p.cat)) return false;
  if (hoursMissEvening(p)) return false;
  const primary = String(p.primaryType || p.primary_type || "").toLowerCase();
  if (DAYTIME_PRIMARY.has(primary)) return false;
  if (DAYTIME_NAME_RX.test(String(p.name || ""))) return false;
  const o = p.outing || {};
  return !DAYTIME_ROLE_RX.test(String(o.slotKey || "") + " " + String(o.slotLabel || ""));
}

function dinnerRole(p) {
  const o = p && p.outing || {};
  return /dinner/i.test(String(o.slotKey || "") + " " + String(o.slotLabel || "") + " " + String(p.line || ""));
}

function verifiedDinnerHours(p) {
  const periods = PRECOMPILED_OWNED_HOURS[p && p.id]?.periods;
  return Array.isArray(periods) && periods.length > 0 && !hoursMissEvening(p);
}

function holidayHoursConfirmed(p, night) {
  const special = PRECOMPILED_OWNED_HOURS[p && p.id]?.specialHours;
  if (!Array.isArray(special) || !night) return false;
  const row = special.find((s) => s && s.date === night);
  return !!(row && row.closed !== true);
}

export function tonightPlacePicks(pairings, { need = EVENT_TONIGHT_MAX, exclude = new Set(), evening = false, night = null } = {}) {
  if (!(need > 0)) return [];
  const holiday = HOLIDAY_NIGHTS.has(night);
  const rows = (Array.isArray(pairings) ? pairings : []).filter((p) => p && p.id && p.name
    && (!evening || fitsEvening(p))
    && typeof p.href === "string" && /^\/p\//.test(p.href)
    && Number.isFinite(p.distMi) && p.distMi >= 0 && p.distMi <= EVENT_TONIGHT_PLACE_FILL_MI
    && Number.isFinite(p.wfScore) && p.wfScore > 0 && p.wfScore <= 100
    && !exclude.has(nameKey(p.name)) && placePhotoSrc(p));
  // An "also nearby" filler (lib/eventOuting.js labels it "A short drive away")
  // is not a before or after plan, so it neither ranks as one nor prints that
  // label (owner 2026-12-24: the row repeated "A short drive away" on every
  // card); its line is what the place is.
  const timed = (p) => !!(p.outing && p.outing.slotKey !== "also_nearby" && (p.outing.timing === "before" || p.outing.timing === "after"));
  const close = (p) => p.distMi <= EVENT_TONIGHT_PLACE_MI;
  // A local spot before a national chain (owner 2026-12-24: Chick-fil-A led
  // the row beside a Christmas lights drive). A chain still fills a row that
  // has nothing local.
  const local = (p) => !isNationalChainPlace(p.name);
  const tiers = [true, false].flatMap((isLocal) => [
    rows.filter((p) => local(p) === isLocal && close(p) && timed(p)),
    rows.filter((p) => local(p) === isLocal && close(p) && !timed(p)),
    rows.filter((p) => local(p) === isLocal && !close(p) && timed(p)),
    rows.filter((p) => local(p) === isLocal && !close(p) && !timed(p)),
  ]);
  const picked = [];
  const kinds = new Set();
  const ids = new Set();
  for (const oneKind of [true, false]) {
    for (const tier of tiers) {
      for (const p of tier) {
        if (picked.length >= need) break;
        const kind = p.cat || "Place";
        if (ids.has(p.id) || (oneKind && kinds.has(kind))) continue;
        ids.add(p.id);
        kinds.add(kind);
        picked.push(p);
      }
    }
  }
  return picked.map((p) => {
    const score = toDisplayScore(p.wfScore);
    let role = p.outing && timed(p) && p.outing.slotLabel ? p.outing.slotLabel : (p.cat || "Nearby place");
    if (dinnerRole({ ...p, line: role }) && (!verifiedDinnerHours(p) || (holiday && !holidayHoursConfirmed(p, night)))) {
      role = holiday ? "Check holiday hours" : "Nearby place";
    }
    return {
      kind: "place",
      id: String(p.id),
      name: String(p.name),
      href: p.href,
      line: role,
      chip: role,
      when: null,
      area: areaLine(p.city, p.distMi),
      score: score == null ? null : "Wayfind " + score + "/10",
      photo: { src: placePhotoSrc(p), alt: String(p.name) },
      ticket: null,
      distMi: p.distMi,
    };
  });
}

/**
 * The whole row for one live event: up to three picks plus the heading words.
 * Pure. Returns { night, when, heading, picks, more } or null when there is
 * nothing real to show (or the event is over).
 */
export function eventTonightNearby({ rows = [], pairings = [], event = {}, at = null, today, exclude = [], max = EVENT_TONIGHT_MAX, rates = null } = {}) {
  if (!calendarDay(today)) return null;
  const night = tonightNight(event, today);
  if (!night) return null;
  const skip = new Set((Array.isArray(exclude) ? exclude : []).map(nameKey).filter(Boolean));
  const when = tonightWhen(event, night, today);
  const events = tonightEventPicks(rows, { event, at, night, today, exclude: skip, rates });
  const placesWanted = Math.max(0, max - Math.min(events.length, EVENT_TONIGHT_MAX_EVENTS));
  const places = tonightPlacePicks(pairings, { need: placesWanted, exclude: new Set([...skip, ...events.map((p) => nameKey(p.name))]), evening: tonightIsEvening(event), night });
  // Events first (the owner's order), capped while a place can fill the row;
  // with no place to show, more events fill it.
  const eventCap = places.length ? Math.min(EVENT_TONIGHT_MAX_EVENTS, max - places.length) : max;
  const picks = [...events.slice(0, Math.max(0, eventCap)), ...places].slice(0, Math.max(0, max));
  if (!picks.length) return null;
  return { night, when, heading: tonightHeading(when), picks, more: EVENT_TONIGHT_MORE };
}

/** The page's read: null on any failure, never a throw (ISR safe: the shared memoized read only). */
export async function loadEventTonightNearby({ event, at, today, pairings = [], exclude = [], rates = null }, deps = {}) {
  try {
    if (!calendarDay(today)) return null;
    let rows = [];
    if (at) {
      const source = await readEventNearbySource(today, deps);
      rows = source && Array.isArray(source.rows) ? source.rows : [];
    }
    return eventTonightNearby({ rows, pairings, event, at, today, exclude, rates });
  } catch {
    return null;
  }
}
