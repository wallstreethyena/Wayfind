// lib/widgetPlans.js: what the Wayfind iPhone Home Screen widget shows (owner,
// 2026-12-24: "without them even opening the app they will get the best things
// around them, events for tomorrow or today in the big ticket").
//
// GET /api/widget/plans?lat=27.3&lng=-82.5 -> { v, area, plans: [...] }
//
// Rules:
//   * Same verified event list the public connector reads (lib/connectorData.js):
//     one hourly cached read, no paid provider.
//   * Only a day we KNOW the event runs (dayConfirmed). A long run whose exact
//     nights are not confirmed never becomes a "tonight" ticket on a phone.
//   * Never sold out, cancelled, postponed or past.
//   * Order: day, then Wayfind's own editorial score, then distance. Never
//     commission.
//   * The app rounds the location to one decimal before it is sent (about 7
//     miles) and works out the exact distance on the phone, so Wayfind never
//     receives where a widget owner really is. Nothing is logged or stored.
import { isEligible, isFloridaEvent, distanceMi } from "./curatedEvents.js";
import { firstDayInWindow, dayConfirmed } from "./connectorTools.js";
import { COVERED_CITIES } from "./landingCities.js";
import { eventHoursOnDay, eventSessionsOnDay, eventCostSummary } from "./eventVisitFacts.js";
import { withVerifiedEventFacts } from "./eventOverviewCopy.js";
import { withTampaPassFacts } from "./eventPageImage.js";
import { noSaleKind } from "./ticketAvailability.js";
import { assessedScore } from "./eventAssessment.js";
import { reminderEligibility } from "./eventReminderFacts.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { calendarTimes } from "./eventCalendar.js";
import { christmasStaticPhotos } from "./christmasPlacePhotos.js";
import { eventPhotos } from "./eventPhotos.js";
import { isAllowedLicense } from "./photoRights.js";
import { shortPhotoCredit } from "./shortPhotoCredit.js";
import { licensedVenuePhoto, reviewedVenuePhoto, widgetVenuePlaceId } from "./widgetVenuePhotos.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";

export const WIDGET_DAYS = 7;
export const WIDGET_LIMIT = 12;
export const WIDGET_RADIUS_MI = 40;
const CITY_REACH_MI = 60;
const FLORIDA_CITIES = Object.values(COVERED_CITIES).filter((c) => c.state === "FL");
const HOME = COVERED_CITIES.sarasota;
const SLUG = /^[a-z0-9][a-z0-9-]{0,159}$/;
const clean = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
const addDays = (day, n) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return utcCalendarDateKey(d); };

/** A number typed in the address, or null. Never 0 for an empty value. */
function coordinate(raw, max) {
  if (raw == null || String(raw).trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}

/** Nearest covered Florida city to a point. Far from Florida, or no point: Sarasota, Wayfind's home. */
export function widgetCenter(latRaw, lngRaw) {
  const lat = coordinate(latRaw, 90), lng = coordinate(lngRaw, 180);
  if (lat == null || lng == null) return { ...HOME, located: false };
  let best = null, bestMi = Infinity;
  for (const c of FLORIDA_CITIES) {
    const mi = distanceMi({ lat, lng }, c);
    if (mi < bestMi) { best = c; bestMi = mi; }
  }
  return best && bestMi <= CITY_REACH_MI ? { name: best.name, lat, lng, located: true } : { ...HOME, located: false };
}

/** Start and end of that day in milliseconds, only from hours we hold for that day. */
function timesOn(e, day, today) {
  const sessions = eventSessionsOnDay(e, day);
  const known = Array.isArray(sessions) && sessions.length ? { start_time: sessions[0][0], end_time: sessions[sessions.length - 1][1] }
    : e.start_date === day ? { start_time: e.start_time, end_time: e.end_time } : null;
  if (!known || !known.start_time) return { startsAt: null, endsAt: null };
  const { facts } = reminderEligibility({ ...e, ...known }, { today, occurrences: occurrenceDatesFor(e) });
  const t = facts && calendarTimes(facts, day);
  return t && !t.allDay ? { startsAt: t.startMs, endsAt: t.endMs } : { startsAt: null, endsAt: null };
}

const OWN_EVENT = /used to promote the (?:venue|organizer)'s own event, owner directed/;
const photoOf = (src, text, license) => {
  const credit = shortPhotoCredit(text, { license, linked: true }).slice(0, 60);
  // Resized by our own site, so the phone only ever asks gowayfind.com.
  return credit ? { src: "https://www.gowayfind.com/_next/image?q=75&w=750&url=" + encodeURIComponent(src), credit } : null;
};
const HOSTED = /^\/(?!\/|api\/)[\w./-]+\.(?:jpe?g|png|webp)$/i;
/**
 * A photo of the event, else of its own venue, only with the right to show it on
 * record: an open licence, the owner's direction for that event, or written
 * consent (lib/eventPhotos.js). A stored photo with no such record, a Google
 * photo, or no photo at all: null, and the date stays on a plain ticket. Never a
 * stand in. Every photo carries its credit.
 */
export function widgetPhoto(row) {
  const own = eventPhotos(row.event_id);
  if (own && own.hero && HOSTED.test(own.hero.src)) return photoOf(own.hero.src, own.credit, "");
  const stored = [row.slug, row.event_id].map((id) => christmasStaticPhotos(id)[0]).find((p) => p && p.src);
  if (stored && HOSTED.test(stored.src)) {
    if (isAllowedLicense(stored.license)) return photoOf(stored.src, stored.credit, stored.license);
    if (OWN_EVENT.test(stored.license || "")) return photoOf(stored.src, stored.credit, "");
  }
  const venue = reviewedVenuePhoto(row);
  return venue ? photoOf(venue.src, venue.credit, venue.license) : null;
}

/** Fills the missing photos from the licensed photo Wayfind keeps for each venue. A failed read is no photo, never an error. */
async function withVenuePhotos(feed, rowOf, readPhoto) {
  const read = new Map();
  const lookup = (id) => { if (!read.has(id)) read.set(id, Promise.resolve(readPhoto({ placeId: id })).catch(() => null)); return read.get(id); };
  const plans = await Promise.all(feed.plans.map(async (p) => {
    const id = p.photo ? "" : widgetVenuePlaceId(rowOf.get(p.slug) || {});
    const free = id ? licensedVenuePhoto(await lookup(id)) : null;
    return free ? { ...p, photo: photoOf(free.src, free.credit, free.license) } : p;
  }));
  return { ...feed, plans };
}

export function buildWidgetPlans(rows, center, now = new Date()) {
  const today = siteTodayStr(now);
  const window = { start: today, end: addDays(today, WIDGET_DAYS - 1) };
  const hits = [];
  for (const raw of rows) {
    if (!raw || !SLUG.test(String(raw.slug || "")) || !isEligible(raw, { now }) || !isFloridaEvent(raw) || noSaleKind(raw)) continue;
    if (raw.lat == null || raw.lng == null || !Number.isFinite(Number(raw.lat)) || !Number.isFinite(Number(raw.lng))) continue;
    const e = withVerifiedEventFacts(withTampaPassFacts(raw));
    const lat = Number(e.lat), lng = Number(e.lng), mi = distanceMi(center, { lat, lng });
    if (!(mi <= WIDGET_RADIUS_MI)) continue;
    let day = firstDayInWindow(e, window);
    let times = day ? timesOn(e, day, today) : null;
    // Tonight's show is over: its next day, if it has one.
    if (day === today && times.endsAt && times.endsAt <= now.getTime()) {
      day = firstDayInWindow(e, { start: addDays(today, 1), end: window.end });
      times = day ? timesOn(e, day, today) : null;
    }
    if (!day || !dayConfirmed(e, day)) continue;
    hits.push({ e, day, mi, lat, lng, times });
  }
  hits.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)
    || assessedScore(b.e) - assessedScore(a.e) || a.mi - b.mi || String(a.e.slug).localeCompare(String(b.e.slug)));
  const seen = new Set(), plans = [];
  for (const { e, day, lat, lng, times } of hits) {
    const place = clean(e.city), full = clean(e.short_title || e.event_name);
    // "Nutcracker (Sarasota)" near Sarasota: the town only costs room here.
    const name = (place && full.toLowerCase().endsWith(` (${place.toLowerCase()})`) ? full.slice(0, -place.length - 3) : full).slice(0, 90), key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    plans.push({
      slug: e.slug, name, day, ...times,
      hours: eventHoursOnDay(e, day) || null,
      venue: clean(e.venue).slice(0, 80) || null, city: clean(e.city) || null,
      photo: widgetPhoto(e),
      lat, lng, free: eventCostSummary(e).startsWith("Free admission"),
    });
    if (plans.length === WIDGET_LIMIT) break;
  }
  return { v: 1, area: center.name, located: center.located, today, plans };
}

export async function handleWidgetPlans(request, { readEvents, readPhoto = null, now = new Date() }) {
  const q = new URL(request.url).searchParams;
  let rows;
  try { rows = await readEvents(); } catch {
    // An outage is not "nothing to do": the widget keeps its last good tickets.
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  let feed = buildWidgetPlans(rows, widgetCenter(q.get("lat"), q.get("lng")), now);
  if (readPhoto) feed = await withVenuePhotos(feed, new Map(rows.filter(Boolean).map((r) => [r.slug, r])), readPhoto);
  return Response.json(feed, {
    headers: { "cache-control": "public, s-maxage=900, stale-while-revalidate=1800", "x-content-type-options": "nosniff" },
  });
}
