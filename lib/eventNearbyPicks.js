// lib/eventNearbyPicks.js: SERVER ONLY. "Things to book nearby" on every event
// page (owner 2026-12-11: three picks from the approved ticket partners on
// every event and parade page, before the Dec 12 and 13 parades).
//
// Why: free Google visits land mostly on single event and parade pages, but in
// the seven days to Dec 9 only 2 of 78 counted partner taps came from event
// pages, while the Christmas ticket rows on /christmas-in-florida drew 42. A
// free parade page had nothing to book, except a lights tour box that only
// four cities could ever show.
//
// The source is the SAME as the Christmas page's ticket rows, never a second
// one: christmasBrowseListings() (research listings plus the database events)
// with the Viator light tours, and the wf_deals rows readChristmasTicketDeals()
// reads, turned into rows by christmasTicketsModel() exactly as the Christmas
// page does (read through ISR safe clients, see the read below). A pick must:
//   1. book through an approved partner: cta.kind "affiliate" and one of our
//      own /api/<provider>/go routes (never an organizer page, never a partner
//      URL built here);
//   2. be within EVENT_NEARBY_MAX_MI of the event's own map point and
//      stay in its local market, including the correct side of Tampa Bay;
//   3. run on a night between the event's first night (or today) and a week
//      after its last night; the light tours count through the Christmas
//      season only (they state no dates: the card says so via Viator);
//   4. not be the event itself, not be sold out, and carry a real photo (the
//      card never shows an empty photo slot here).
// Order is distance, then name: a list of options, never ordered by partner
// or commission (locked by scripts/test-event-nearby-picks.mjs).
//
// A free event never reads as sold by a partner: the section says the event is
// free and the picks are separate things to book (eventNearbyIntro).
import { christmasTicketsModel, readChristmasTicketDeals, ticketDatesText } from "./christmasTickets.js";
import { christmasBrowseListings, withChristmasTourListings } from "./christmasBrowse.js";
import { christmasTourListings } from "./christmasTours.js";
import { floridaPulseCruiseBookingClosed } from "./floridaPulse20261228.js";
import { dateRangeLabel, eventDetailTicketAction, fetchCuratedEvents } from "./curatedEvents.js";
import { supabase } from "./supabase.js";
import { withPageParam } from "./commerce.js";
import { CHRISTMAS_TOUR_ID_PREFIX } from "./christmasTours.js";
import { utcCalendarDateKey } from "./siteTime.js";
import { eventClosedOnNight, occurrenceDatesFor } from "./eventOccurrences.js";
import { nearestMetro } from "./orderInFeatured.js";
import { COVERED_CITIES, normalizeCityText } from "./landingCities.js";
import { nearestCoveredCity } from "./railCoverage.js";
import { christmasCityCentre } from "./christmasPool.js";
import { safeUrl } from "./links.js";
import { ticketsUnavailable } from "./ticketAvailability.js";
import { isUnservablePhotoSrc } from "./cardPhotoRequest.js";
import { readYearRoundTourListings } from "./eventYearRoundPicks.js";

export const EVENT_NEARBY_SURFACE = "event_nearby_picks";
export const EVENT_NEARBY_PAGE = "event-nearby";
// Eight, not three (owner 2026-12-23: the nearby picks were "very thin"; and
// 2026-10-29: rails show every option Wayfind has).
export const EVENT_NEARBY_MAX = 8;
export const EVENT_NEARBY_MAX_MI = 45;
export const EVENT_NEARBY_AFTER_DAYS = 7;
export const EVENT_NEARBY_MAX_TOURS = 2;
const CLOSE_MI = 25;
export const EVENT_NEARBY_VARIETY_MI = CLOSE_MI;
// The "short drive" and "nearby cities" distances in lib/radius.js.
const SHORT_DRIVE_MI = 18;
const NEARBY_CITIES_MI = 30;
export const EVENT_NEARBY_HEADING = "Things to book nearby";
// The Viator light tours have no dates of their own. They count as nearby
// options only inside the Christmas season.
export const EVENT_NEARBY_TOUR_SEASON = Object.freeze({ from: "11-15", to: "12-31" });

// The same driving areas as local deals. Bradenton and Sarasota share
// one, but a St. Petersburg tour 18 miles away by air crosses Tampa Bay.
const BAY_METROS = new Set(["sarasota", "stpete", "tampa"]);

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const GO_RX = /^\/api\/[a-z0-9/_-]+\/go\?/i;

function milesBetween(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Keep neighboring towns inside the close radius. Farther away, distance
// alone can put Pensacola on a Destin page or Orlando on the Space Coast.
// A shared city label only counts when both points also fit around its
// known center. Otherwise both places need close, neighboring market anchors.
function localDestination(here, city, there, otherCity, distance) {
  if (distance <= CLOSE_MI) return true;
  if (city && normalizeCityText(city) === normalizeCityText(otherCity)) {
    const center = christmasCityCentre(city);
    if (center && milesBetween(here, center) <= SHORT_DRIVE_MI && milesBetween(there, center) <= SHORT_DRIVE_MI) return true;
  }
  if (distance > NEARBY_CITIES_MI) return false;
  const a = nearestCoveredCity(COVERED_CITIES, here.lat, here.lng, CLOSE_MI);
  const b = nearestCoveredCity(COVERED_CITIES, there.lat, there.lng, CLOSE_MI);
  return !!a && !!b && milesBetween(COVERED_CITIES[a], COVERED_CITIES[b]) <= SHORT_DRIVE_MI;
}

function addDays(day, n) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return utcCalendarDateKey(d);
}

function point(p) {
  const lat = Number(p && p.lat), lng = Number(p && p.lng);
  return p && p.lat != null && p.lng != null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/**
 * Miles from the event's point to another point when that point is a local
 * outing from the event (within maxMi, the same side of Tampa Bay, and the
 * same or a neighboring market), else null. The one distance test every event
 * page section shares (this shelf, More to do near here, and More near here
 * tonight in lib/eventTonightNearby.js).
 */
export function localNearbyMiles(here, eventCity, there, otherCity, maxMi = EVENT_NEARBY_MAX_MI) {
  const a = point(here), b = point(there);
  if (!a || !b) return null;
  const d = milesBetween(a, b);
  if (!(d <= maxMi)) return null;
  const eventMetro = nearestMetro(a.lat, a.lng);
  if (BAY_METROS.has(eventMetro)) {
    const pickMetro = nearestMetro(b.lat, b.lng);
    if (pickMetro !== eventMetro && BAY_METROS.has(pickMetro)) return null;
  }
  return localDestination(a, eventCity, b, otherCity, d) ? d : null;
}

/**
 * Our own /go href with this section's surface (and the Viator page tag), so
 * taps from event pages are counted apart from the Christmas page's. Anything
 * that is not one of our /go routes is refused (null): this can never decorate
 * a partner URL.
 */
export function withNearbySurface(href, surface = EVENT_NEARBY_SURFACE) {
  const s = String(href || "");
  if (!GO_RX.test(s)) return null;
  const [path, query] = s.split("?");
  const q = new URLSearchParams(query);
  q.set("surface", surface);
  return withPageParam(path + "?" + q.toString(), EVENT_NEARBY_PAGE);
}

// An organizer ticket page: https only, never one of our /go routes dressed
// up, never a javascript: or relative link.
export function officialHref(url, surface = null) {
  const href = safeUrl(url);
  if (!href || !/^https:\/\//i.test(href)) return null;
  return surface ? withImpactSurface(href, surface) : href;
}

// Our own Impact links (Fever and Ticketmaster) carry the surface the card was
// built for as subId1, and the Christmas page builds them with
// "christmas_tickets". A shelf on an event page reuses those cards, so without
// this every Fever sale from the shelf was credited to the Christmas page in
// Impact's reports (owner asked how the "More to do near here" box performs,
// 2026-12-21). Only these two exact hosts with the /c/<ids> shape are touched;
// any other link, a partner's or an organizer's, passes through unchanged.
const IMPACT_HOSTS = new Set(["fever.pxf.io", "ticketmaster.evyy.net"]);
export function withImpactSurface(href, surface) {
  if (!href || !surface) return href;
  try {
    const u = new URL(String(href));
    if (u.protocol !== "https:" || !IMPACT_HOSTS.has(u.hostname.toLowerCase()) || !/^\/c\/\d+\/\d+\/\d+\/?$/.test(u.pathname)) return href;
    u.searchParams.set("subId1", String(surface).slice(0, 40));
    return u.toString();
  } catch { return href; }
}

function calendarDay(day) {
  if (typeof day !== "string" || !DATE_RX.test(day)) return false;
  const date = new Date(day + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && utcCalendarDateKey(date) === day;
}

/** The nights the section looks at: [from, to], or null for an event that is over. */
export function nearbyWindow(event, today) {
  if (!calendarDay(today)) return null;
  const start = calendarDay(event?.start_date) ? event.start_date : null;
  const end = calendarDay(event?.end_date) ? event.end_date : start;
  const nights = Array.isArray(event?.occurrence_dates) ? event.occurrence_dates.filter(calendarDay).sort() : [];
  const last = nights.length ? nights[nights.length - 1] : end;
  const first = start && start > today ? start : today;
  // A run on selected nights can pause for days. Never send the reader
  // to an outing that ends before the next date they can attend.
  const from = nights.find((day) => day >= first) || first;
  const to = addDays(last && last > today ? last : today, EVENT_NEARBY_AFTER_DAYS);
  if (last && last < today) return null;
  return { from, to };
}

// A range can include closed days. Only call out an explicitly listed
// occurrence or a single-day event. Availability still belongs to the seller.
function listsDate(item, day) {
  if (!item || item.season_undated || item.closing_unannounced) return false;
  if (item.start_date && (!calendarDay(item.start_date) || day < item.start_date)) return false;
  if (item.end_date && (!calendarDay(item.end_date) || day > item.end_date)) return false;
  if (Array.isArray(item.occurrence_dates) && item.occurrence_dates.length) {
    return item.occurrence_dates.includes(day);
  }
  return !item.select_nights && item.start_date === day && (!item.end_date || item.end_date === day);
}

export function sharedOutingDate(event, card, day) {
  if (!calendarDay(day) || !listsDate(event, day) || !listsDate(card, day)) return null;
  const date = new Date(day + "T12:00:00Z");
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// A listing runs on at least one night inside the window.
function runsWithin(card, win) {
  const verified = occurrenceDatesFor(card);
  const nights = (Array.isArray(verified) && verified.length ? verified : (Array.isArray(card.occurrence_dates) ? card.occurrence_dates : []))
    .filter((d) => DATE_RX.test(String(d)));
  if (nights.length) return nights.some((d) => d >= win.from && d <= win.to);
  const start = DATE_RX.test(String(card.start_date || "")) ? card.start_date : null;
  if (!start || card.season_undated === true) return false;
  const end = DATE_RX.test(String(card.end_date || "")) ? card.end_date : (card.closing_unannounced ? "9999-12-31" : start);
  return start <= win.to && end >= win.from;
}

function tourSeasonOverlaps(win) {
  const year = win.from.slice(0, 4);
  const from = year + "-" + EVENT_NEARBY_TOUR_SEASON.from;
  const to = year + "-" + EVENT_NEARBY_TOUR_SEASON.to;
  return win.from <= to && win.to >= from;
}

function sameEvent(card, ids) {
  return [card.id, card.slug, card.event_id, card.christmas_research_id]
    .some((v) => v != null && v !== "" && ids.has(String(v).replace(/^wfc:/, "")));
}

const nameKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function cityLine(city, distMi) {
  const miles = distMi < 1 ? "under 1 mi away" : Math.round(distMi) + " mi away";
  return [city, miles].filter(Boolean).join(" · ");
}

// The pick's date line, with its "next" night counted from the event's own
// first night instead of from today. Only the select-nights list moves; the
// range wording ("Sat, Dec 12", "Now through Dec 30") still reads from today.
function nextNightFrom(card, from, today) {
  if (!card) return "";
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates.filter((d) => d >= from) : null;
  return ticketDatesText(nights ? { ...card, occurrence_dates: nights } : card, today);
}

/**
 * Up to `max` TicketCard rows (app/components/ChristmasTicketCard.js) for one
 * event. Pure: the caller passes the listings and deals it already read.
 * `event` carries the ids that name the event itself plus its dates; `at` is
 * the event's map point.
 */
export function eventNearbyPicks(listings, { event = {}, at = null, today, dealsById = new Map(), max = EVENT_NEARBY_MAX, maxMi = EVENT_NEARBY_MAX_MI, window: winOverride = null, surface = EVENT_NEARBY_SURFACE, allowOfficial = false, provenPhotosOnly = false, yearRound = [] } = {}) {
  const here = point(at);
  if (!here || !DATE_RX.test(String(today || ""))) return [];
  const win = winOverride || nearbyWindow(event, today);
  if (!win) return [];
  const ids = new Set([event.id, event.event_id, event.slug, event.christmas_research_id]
    .filter((v) => v != null && v !== "").map((v) => String(v).replace(/^wfc:/, "")));
  const distById = new Map();
  const near = (card) => {
    const otherCity = card.kind === "yrtour" ? card.city : (card.tourRow?.city || card.city);
    const d = localNearbyMiles(here, event.city, point(card), otherCity, maxMi);
    if (d == null) return false;
    distById.set(card.id, d);
    return true;
  };
  const all = Array.isArray(listings) ? listings : [];
  const events = all.filter((c) => c && c.id && c.kind !== "place" && c.kind !== "tour"
    && !sameEvent(c, ids) && runsWithin(c, win) && near(c));
  const model = events.length ? christmasTicketsModel(events, today, { dealsById, max: events.length + 1 }) : { rows: [] };
  const cardById = new Map(events.map((c) => [c.id, c]));
  const picks = [];
  for (const row of model.rows) {
    const cta = row.cta;
    if (row.price && row.price.soldOut) continue;
    if (!Array.isArray(row.photos) || !row.photos.length || !row.photos[0] || !row.photos[0].src) continue;
    // Ended pages (provenPhotosOnly): a bare venue proxy photo is not proof of
    // a picture (see unprovenVenuePhoto). Keep only the photos that are; with
    // none left the option is skipped, never drawn with an empty photo box.
    const photos = provenPhotosOnly ? row.photos.filter((ph) => ph && ph.src && !unprovenVenuePhoto(ph.src)) : row.photos;
    if (!photos.length) continue;
    // The ticket way in: an approved partner through our own /go route, or
    // (ended pages only, allowOfficial) the organizer's own ticket page when
    // no partner sells it. christmasTicketsModel already puts a live partner
    // deal ahead of the organizer, so the best paying exact page wins.
    let href = null;
    if (cta && cta.kind === "affiliate") href = withNearbySurface(cta.href, surface);
    else if (allowOfficial && cta && cta.kind === "organizer") href = officialHref(cta.href, surface);
    if (!href) continue;
    const options = (Array.isArray(row.options) ? row.options : [])
      .map((o) => ({ ...o, href: withNearbySurface(o.href, surface) })).filter((o) => o.href);
    const distMi = distById.get(row.id);
    picks.push({
      ...row,
      photos,
      city: cityLine(row.city, distMi),
      sharedDate: sharedOutingDate(event, cardById.get(row.id), win.from),
      // Dates read from the event's own first night, not from today: a pick on
      // a Saturday parade page said "next Dec 11" on the Friday before, and a
      // cached copy kept saying it after that night had passed (2026-12-12).
      // win.from is never before today, so no pick names a past night.
      when: nextNightFrom(cardById.get(row.id), win.from, today) || row.when,
      venue: "",
      cta: { ...cta, href },
      options,
      // The resale choice belongs to the Christmas page's full card, not to a
      // three pick shelf, and a remind link would carry the old surface.
      secondaryCta: null,
      remindTicketHref: null,
      distMi,
    });
  }
  if (tourSeasonOverlaps(win)) {
    for (const c of all) {
      if (!c || c.kind !== "tour" || !c.tourRow || !near(c)) continue;
      const t = c.tourRow;
      const href = t.cta && t.cta.kind === "affiliate" ? withNearbySurface(t.cta.href, surface) : null;
      if (!href || !Array.isArray(t.photos) || !t.photos.length || !t.photos[0] || !t.photos[0].src) continue;
      if (provenPhotosOnly && t.photos.every((ph) => !ph || unprovenVenuePhoto(ph.src))) continue;
      const distMi = distById.get(c.id);
      picks.push({
        id: c.id,
        slug: null,
        name: t.name,
        chip: t.chip,
        pitch: c.hook || "",
        city: cityLine(t.city, distMi),
        venue: "",
        when: t.when,
        price: t.price,
        photos: t.photos,
        placeholder: { icon: "✨", label: t.chip },
        cta: { ...t.cta, href },
        options: [],
        secondaryCta: null,
        eventHref: null,
        remind: null,
        remindTicketHref: null,
        distMi,
      });
    }
  }
  const seen = new Set();
  const ordered = picks
    .sort((a, b) => (a.distMi - b.distMi) || String(a.name).localeCompare(String(b.name)))
    .filter((p) => {
      const k = nameKey(p.name);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  // Variety: at most EVENT_NEARBY_MAX_TOURS light tours while a dated ticket
  // is also close (within EVENT_NEARBY_VARIETY_MI), so three golf cart tours
  // never crowd out a light show next door. A far ticket never jumps ahead of
  // a tour that starts in town: then the tours fill the shelf.
  const limit = Math.max(0, max);
  const isTour = (p) => String(p.id).startsWith(CHRISTMAS_TOUR_ID_PREFIX);
  const closeTicket = ordered.some((p) => !isTour(p) && p.distMi <= EVENT_NEARBY_VARIETY_MI);
  const chosen = [];
  let tourCount = 0;
  for (const p of ordered) {
    if (chosen.length >= limit) break;
    if (isTour(p) && closeTicket && tourCount >= EVENT_NEARBY_MAX_TOURS) continue;
    if (isTour(p)) tourCount += 1;
    chosen.push(p);
  }
  for (const p of ordered) {
    if (chosen.length >= limit) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  chosen.sort((a, b) => (a.distMi - b.distMi) || String(a.name).localeCompare(String(b.name)));
  if (chosen.length >= limit) return chosen;
  // Year round partner tours (lib/eventYearRoundPicks.js) only FILL the
  // shelf, after every dated ticket and Christmas light tour near the event,
  // so the shelf keeps its picks after the Christmas season ends.
  return chosen.concat(yearRoundFill(yearRound, {
    near, distById, need: limit - chosen.length, taken: new Set(chosen.map((p) => nameKey(p.name))), surface,
  }));
}

function yearRoundCityLine(city, distMi) {
  const area = city ? city + " area" : "";
  if (!(distMi >= 1)) return area;
  return [area, "about " + Math.round(distMi) + " mi away"].filter(Boolean).join(" · ");
}

// Nearest destination first, then review count; one per kind of trip first
// (three kayak tours never fill a shelf while a boat or a walking tour is
// near), then any left. Never ordered by partner or commission.
function yearRoundFill(listings, { near, distById, need, taken, surface }) {
  if (!(need > 0) || !Array.isArray(listings) || !listings.length) return [];
  const cands = listings
    .filter((c) => c && c.kind === "yrtour" && c.tourRow && !taken.has(nameKey(c.name)) && near(c))
    .sort((a, b) => (distById.get(a.id) - distById.get(b.id)) || (b.reviews - a.reviews) || String(a.name).localeCompare(String(b.name)));
  const picked = [];
  const kinds = new Set();
  const names = new Set(taken);
  for (const pass of [true, false]) {
    for (const c of cands) {
      if (picked.length >= need) break;
      const k = nameKey(c.name);
      if (names.has(k) || (pass && kinds.has(c.tripKind))) continue;
      const t = c.tourRow;
      const href = t.cta && t.cta.kind === "affiliate" ? withNearbySurface(t.cta.href, surface) : null;
      if (!href || !Array.isArray(t.photos) || !t.photos.length || !t.photos[0] || !t.photos[0].src) continue;
      names.add(k);
      kinds.add(c.tripKind);
      const distMi = distById.get(c.id);
      picked.push({
        id: c.id,
        slug: null,
        name: t.name,
        chip: t.chip,
        pitch: "",
        city: yearRoundCityLine(c.city, distMi),
        venue: "",
        when: t.when,
        price: t.price,
        photos: t.photos,
        placeholder: { icon: "✨", label: t.chip },
        cta: { ...t.cta, href },
        options: [],
        secondaryCta: null,
        eventHref: null,
        remind: null,
        remindTicketHref: null,
        distMi,
      });
    }
  }
  return picked;
}

/** The line under the heading. A free event says plainly the picks are separate. */
export function eventNearbyIntro({ name = "", isFree = false } = {}) {
  const who = String(name || "").trim();
  if (isFree) {
    return (who ? who + " is free to attend. " : "This event is free to attend. ")
      + "These are separate ticketed things to do nearby, from Wayfind's ticket partners.";
  }
  return "Ticketed things to do nearby, from Wayfind's ticket partners.";
}

// ── The read (one shared copy per server instance) ───────────────────────────
// The same listings and ticket deals the Christmas page builds its ticket rows
// from. A failed or slow read gives no section, never a broken one, and never
// fails the page.
//
// EVERY READ HERE MUST BE ISR SAFE (2026-12-11 incident). /florida-events/[slug]
// is an ISR page (revalidate 3600). The first version read the deals with
// readChristmasTicketDeals()'s default client, supabaseLive, whose fetch is
// cache: "no-store", and the listings through christmasBrowseCached, whose
// hospitality read is no-store too. Next.js answers a no-store fetch during an
// ISR render with "Page changed from static to dynamic at runtime", and that is
// thrown past any try/catch: every uncached event page returned a 500 until
// production was rolled back. So the deals go through the cached `supabase`
// client, the events through fetchCuratedEvents() (cached client by default),
// the tours through their own revalidating read, and the hospitality places
// (never a pick) are not read at all. Locked by scripts/test-event-nearby-isr-safe.mjs.
export const EVENT_NEARBY_TTL_MS = 10 * 60 * 1000;
const EVENT_NEARBY_RETRY_MS = 60 * 1000;
const SOURCE_MEMO = { at: 0, day: "", ok: false, promise: null };

function withTimeout(work, ms) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  return Promise.race([Promise.resolve().then(work).catch(() => null), late]).finally(() => clearTimeout(timer));
}

/** ISR safe listings: research listings plus the database events, plus the light tours. */
export async function readEventNearbyListings(today, {
  fetchRows = () => fetchCuratedEvents({ signal: AbortSignal.timeout(4000) }),
  fetchTours = () => christmasTourListings(),
} = {}) {
  const [rows, tours] = await Promise.all([
    fetchRows(),
    Promise.resolve().then(() => fetchTours()).catch(() => []),
  ]);
  if (!Array.isArray(rows)) throw new Error("event rows unavailable");
  // The raw rows ride along so the same one read also feeds "More near here
  // tonight" (lib/eventTonightNearby.js): no second catalog download.
  return { listings: withChristmasTourListings(christmasBrowseListings(rows, today), tours), rows };
}

export async function readEventNearbySource(today, {
  now = Date.now(),
  browse = readEventNearbyListings,
  readDeals = () => readChristmasTicketDeals({ client: supabase }),
  readYearRound = (day) => readYearRoundTourListings(day),
  timeoutMs = 6000,
} = {}) {
  const fresh = SOURCE_MEMO.promise && SOURCE_MEMO.day === today
    && now - SOURCE_MEMO.at <= (SOURCE_MEMO.ok ? EVENT_NEARBY_TTL_MS : EVENT_NEARBY_RETRY_MS);
  if (!fresh) {
    SOURCE_MEMO.at = now; SOURCE_MEMO.day = today; SOURCE_MEMO.ok = true;
    SOURCE_MEMO.promise = Promise.all([
      withTimeout(() => browse(today), timeoutMs),
      withTimeout(() => readDeals(), timeoutMs),
      withTimeout(() => readYearRound(today), timeoutMs),
    ]).then(([found, deals, yearRound]) => {
      if (!found || !Array.isArray(found.listings) || !deals || deals.ok !== true) {
        SOURCE_MEMO.ok = false;
        console.warn("[eventNearbyPicks] source read failed: " + (!found ? "listings" : "deals") + "; no section until the retry");
        return null;
      }
      return { listings: found.listings, rows: Array.isArray(found.rows) ? found.rows : null, dealsById: deals.deals, yearRound: Array.isArray(yearRound) ? yearRound : [] };
    }).catch(() => { SOURCE_MEMO.ok = false; return null; });
  }
  const source = await SOURCE_MEMO.promise;
  if (!source?.rows) return source;
  // The shared snapshot can straddle a departure. Apply the clock to the
  // original rows before either the ticket shelf or tonight's cards use it.
  const departed = new Set();
  for (const row of source.rows) {
    if (floridaPulseCruiseBookingClosed(row, now)) {
      departed.add(row.event_id || row.slug);
    }
  }
  if (!departed.size) return source;
  return {
    ...source,
    rows: source.rows.filter((row) => !departed.has(row?.event_id || row?.slug)),
    listings: source.listings.filter((card) => !departed.has(card?.id || card?.slug)),
  };
}

/** Everything an event page needs: [] on any failure. */
export async function loadEventNearbyPicks(event, at, today, deps = {}) {
  try {
    if (!point(at)) return [];
    const source = await readEventNearbySource(today, deps);
    if (!source) return [];
    return eventNearbyPicks(source.listings, { event, at, today, dealsById: source.dealsById, yearRound: source.yearRound || [] });
  } catch {
    return [];
  }
}


// ── Still happening near you (owner rule 2026-12-16, global) ─────────────────
// A page people find for an event that has ended, been called off or sold out
// never ends in a dead end. Kris Kringle Village (Bonita Springs, Dec 12 and
// 13) was Wayfind's top Google page the week after it closed, and every
// visitor met "This event has ended" with nothing to do or book. The ended
// page now keeps its URL, says plainly the event is over (with its dates),
// and leads with live options near it:
//   - the SAME rows as the Christmas page's ticket cards (eventNearbyPicks
//     with a two week window from today), where a pick may book through an
//     approved partner (our /go route, best paying exact page first, decided
//     by christmasTicketsModel) or, when no partner sells it, the organizer's
//     own ticket page;
//   - then the database events running in the next two weeks within the same
//     distance, each with a real photo and its own ticket button
//     (eventDetailTicketAction: partner deal first, then the official page),
//     or its Wayfind event page when it sells nothing.
// Options, never orders: distance then name, never commission. Every option
// shows a stored photo (no blank photo box) and its own dates. A sold out
// or called off option never appears. Locked by scripts/test-ended-event-still-on.mjs.
export const EVENT_ENDED_SURFACE = "event_ended_still_on";
export const EVENT_ENDED_HEADING = "Still happening near you";
export const EVENT_ENDED_MAX = 6;
export const EVENT_ENDED_AHEAD_DAYS = 14;

/** The nights an ended page looks at: today through two weeks out. */
export function endedWindow(today) {
  if (!calendarDay(today)) return null;
  return { from: today, to: addDays(today, EVENT_ENDED_AHEAD_DAYS) };
}

/**
 * The point an ended page measures from: the event's own pin (even a coarse
 * one is fine for a 45 mile radius), else its town's centre.
 */
export function endedEventPoint(e) {
  const own = point(e);
  if (own && !(own.lat === 0 && own.lng === 0)) return own;
  return e && e.city ? christmasCityCentre(e.city, e.state || "FL") : null;
}

export const EVENT_LABEL = {
  music: "Concert", food: "Food festival", arts: "Arts", theater: "Show", theatre: "Show",
  sports: "Game", festival: "Festival", family: "Family", market: "Market", holiday: "Holiday event",
  comedy: "Comedy", film: "Film", nightlife: "Nightlife", outdoors: "Outdoors", culture: "Culture",
};

// A database event's stored photo is used only when it is a real file:
// Wayfind's own hosted photo or an https image. Live check 2026-12-16: 142 of
// 143 upcoming wf_events heroes were /api/photo proxy requests for a venue
// (e.g. "photos/wfplacediscovery", a placeholder name), and the Calusa card on
// the Kris Kringle Village page drew "photo unavailable". A proxy request is
// never trusted here, so an option never shows an empty photo box.
// A venue proxy photo with no credited surface ("/api/photo?ref=places/<id>/
// photos/wfplacediscovery" or "?place=<id>", no s=) is answered only when the
// place happens to hold a stored photo; otherwise it 404s and the card shows
// "photo unavailable". Live check 2026-12-16 after the Fever catalog landed:
// the two Candlelight options on the Kris Kringle Village page drew that box.
// Asking the photo store at render time would add a no-store read to an ISR
// page (incident 2026-12-11), so the ended section simply never trusts one.
// Same test as uncreditedPlacePhotoId in lib/placePhotoServable.js.
export function unprovenVenuePhoto(src) {
  const s = String(src || "");
  if (!s.startsWith("/api/photo?")) return false;
  let q;
  try { q = new URLSearchParams(s.slice("/api/photo?".length)); } catch { return true; }
  if (q.get("s")) return false;
  const ref = q.get("ref") || "";
  if (ref) return /^places\/[A-Za-z0-9_-]{10,}\/photos\/wfplacediscovery$/.test(ref);
  return /^[A-Za-z0-9_-]{10,}$/.test(q.get("place") || "");
}

export function servablePhoto(src) {
  const s = String(src || "").trim();
  if (!s || isUnservablePhotoSrc(s)) return null;
  if (/^\/api\//i.test(s)) return null;
  if (s.startsWith("/")) return s.startsWith("//") ? null : s;
  return /^https:\/\//i.test(s) ? s : null;
}

/**
 * TicketCard rows for database events (wf_events shaped) still running near
 * the ended event in the window. Pure.
 */
export function stillOnDatabaseEvents(rows, { event = {}, at = null, today, maxMi = EVENT_NEARBY_MAX_MI, surface = EVENT_ENDED_SURFACE } = {}) {
  const here = point(at);
  const win = endedWindow(today);
  if (!here || !win) return [];
  const ids = new Set([event.id, event.event_id, event.slug, event.christmas_research_id]
    .filter((v) => v != null && v !== "").map((v) => String(v).replace(/^wfc:/, "")));
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !r.slug || sameEvent(r, ids)) continue;
    if (r.event_status && r.event_status !== "scheduled") continue;
    if (ticketsUnavailable(r)) continue;
    const start = calendarDay(r.start_date) ? r.start_date : null;
    if (!start || r.season_undated === true) continue;
    const end = calendarDay(r.end_date) ? r.end_date : start;
    if (end < win.from || start > win.to) continue;
    if (surface === EVENT_MORE_SURFACE && eventClosedOnNight(r, event.start_date || event.date)) continue;
    const p = point(r);
    if (!p) continue;
    const d = milesBetween(here, p);
    if (!(d <= maxMi)) continue;
    const src = servablePhoto(r.hero_image);
    if (!src) continue;
    // ticketsUnavailable (sold out, off sale) and past days give null here.
    const action = eventDetailTicketAction(r, { surface, today });
    let cta = null;
    if (action && action.kind === "affiliate") {
      const href = withNearbySurface(action.href, surface);
      const seller = action.provider === "ticketmaster" ? "Tickets at Ticketmaster or Live Nation"
        : action.cta && action.cta.via ? action.cta.via : "Tickets on the seller's site";
      if (href) cta = { kind: "affiliate", href, label: action.label || "Get tickets ↗", via: seller };
    } else if (action && action.href) {
      const href = officialHref(action.href, surface);
      if (href) cta = { kind: "organizer", href, label: action.label || "Official tickets ↗", via: "Official organizer tickets" };
    }
    const kind = String(r.category || "").toLowerCase();
    out.push({
      id: String(r.event_id || r.slug),
      slug: r.slug,
      name: r.short_title || r.event_name || r.slug,
      chip: EVENT_LABEL[kind] || "Event",
      pitch: "",
      city: cityLine(r.city, d),
      venue: "",
      when: dateRangeLabel(r) || "",
      price: r.is_free === true ? { kind: "free", text: "Free" } : null,
      photos: [{ src, alt: r.image_alt || r.event_name || "" }],
      placeholder: { icon: "✨", label: EVENT_LABEL[kind] || "Event" },
      cta,
      options: [],
      secondaryCta: null,
      eventHref: "/florida-events/" + r.slug,
      remind: null,
      remindTicketHref: null,
      distMi: d,
    });
  }
  return out;
}

/**
 * Everything "Still happening near you" shows: ticket rows first pass from the
 * Christmas source, then the database events, merged into one list ordered by
 * distance then name, no repeats, at most `max`. Pure.
 */
export function endedEventStillOn({ listings = [], rows = [], event = {}, at = null, today, dealsById = new Map(), max = EVENT_ENDED_MAX, maxMi = EVENT_NEARBY_MAX_MI, surface = EVENT_ENDED_SURFACE, yearRound = [] } = {}) {
  const win = endedWindow(today);
  if (!point(at) || !win) return [];
  const picks = eventNearbyPicks(listings, {
    event, at, today, dealsById, max: max * 3, maxMi, window: win, surface, allowOfficial: true,
    provenPhotosOnly: true,
  });
  const fromDb = stillOnDatabaseEvents(rows, { event, at, today, maxMi, surface });
  // More to do sits on a live page for one night. A run that is closed that
  // night stays off, even when it is open on other days in the two-week window.
  const night = DATE_RX.test(String(event.start_date || event.date || "")) ? (event.start_date || event.date) : null;
  const openThatNight = (pick) => {
    if (surface !== EVENT_MORE_SURFACE || !night) return true;
    const source = [...(Array.isArray(listings) ? listings : []), ...(Array.isArray(rows) ? rows : [])]
      .find((row) => row && (String(row.id || "") === String(pick.id) || String(row.event_id || "") === String(pick.id) || String(row.slug || "") === String(pick.slug || "")));
    return !eventClosedOnNight(source || pick, night);
  };
  const seen = new Set();
  // One show listed twice (live 2026-12-16 on the Barker page: "A Motown
  // Christmas" from the Christmas research and "A Motown Christmas (Westcoast
  // Black Theatre Troupe)" from the database) shares its name once a trailing
  // "(...)" is dropped, in the same town. The town is kept in that key so one
  // tour in two cities ("... (Sarasota)", "... (Tampa)") stays two options.
  const baseKey = (p) => {
    const base = nameKey(String(p.name || "").replace(/\s*\([^()]*\)\s*$/, ""));
    const town = nameKey(String(p.city || "").split("·")[0]);
    return base ? "base:" + base + "|" + town : "";
  };
  const keyOf = (p) => [nameKey(p.name), baseKey(p), p.slug || (p.eventHref ? String(p.eventHref).replace(/^\/florida-events\//, "") : "")];
  const merged = [...picks, ...fromDb]
    .filter(openThatNight)
    .sort((a, b) => (a.distMi - b.distMi) || String(a.name).localeCompare(String(b.name)))
    .filter((p) => {
      const keys = keyOf(p).filter(Boolean);
      if (!keys.length || keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    })
    .slice(0, Math.max(0, max));
  if (merged.length >= max || !Array.isArray(yearRound) || !yearRound.length) return merged;
  // Year round partner tours fill what is left (lib/eventYearRoundPicks.js),
  // after every dated option, so these pages are never left with one card.
  const fill = eventNearbyPicks([], { event, at, today, max, maxMi, window: win, surface, yearRound })
    .filter((p) => !seen.has(nameKey(p.name)));
  return merged.concat(fill).slice(0, Math.max(0, max));
}

/** The line under the heading on an ended, called off or sold out page. */
export function endedStillOnIntro({ name = "", city = "", word = "Ended" } = {}) {
  const who = String(name || "").trim() || "This event";
  const what = word === "Cancelled" ? "was cancelled" : word === "Postponed" ? "was postponed"
    : word === "Rescheduled" ? "was rescheduled" : word === "Sold out" ? "is sold out" : "has ended";
  const where = String(city || "").trim();
  // A sold out page's picks follow that event's own nights, not a fixed two weeks.
  const span = word === "Sold out" ? "" : " in the next two weeks";
  return `${who} ${what}. These are on${where ? " near " + where : " nearby"}${span}, each with its own dates and tickets.`;
}

/** The ended page's read: [] on any failure, never a throw (ISR safe reads only). */
export async function loadEndedEventStillOn(event, at, today, { rows = null, surface = EVENT_ENDED_SURFACE, max = EVENT_ENDED_MAX, ...deps } = {}) {
  try {
    if (!point(at)) return [];
    const source = await readEventNearbySource(today, deps);
    // The shared read already holds the event rows: no second catalog download.
    let dbRows = Array.isArray(rows) ? rows : (source && Array.isArray(source.rows) ? source.rows : null);
    if (!dbRows) dbRows = await withTimeout(() => fetchCuratedEvents({ signal: AbortSignal.timeout(4000) }), 6000);
    return endedEventStillOn({
      listings: source ? source.listings : [],
      dealsById: source ? source.dealsById : new Map(),
      rows: Array.isArray(dbRows) ? dbRows : [],
      yearRound: source && Array.isArray(source.yearRound) ? source.yearRound : [],
      event, at, today, surface, max,
    });
  } catch {
    return [];
  }
}


// ── More to do near here (owner 2026-12-18, drop-off study) ──────────────────
// Dec 1 to 18: two in three real visitors landed on a free event page from
// Google, and on four of five of those visits nothing bookable was on screen
// (the partner-only "Things to book nearby" shelf above finds no partner pick
// in most towns). Phone visitors who saw a paid option tapped 6.7% of the
// time, those who saw none 2.6%. So a LIVE event page whose partner shelf is
// empty shows the same options an ended page does (Christmas ticket rows,
// partner first, else the official ticket page, then database events with
// their own ticket button), in the next two weeks within the same distance,
// under its own heading and click surface so its taps are counted apart.
// Options, never orders: distance then name. Locked by
// scripts/test-site-quick-nav.mjs.
export const EVENT_MORE_SURFACE = "event_more_nearby";
export const EVENT_MORE_HEADING = "More to do near here, with tickets";
export const EVENT_MORE_MAX = 12;
// A partner shelf with fewer picks than this shows the wider list when that
// list is longer (owner 2026-12-23).
export const EVENT_SHELF_MIN = 8;

/** The line under the heading on a live event page with no partner picks. */
export function eventMoreIntro({ name = "", city = "", isFree = false } = {}) {
  const who = String(name || "").trim();
  const where = String(city || "").trim();
  const lead = isFree && who ? who + " is free. " : "";
  return lead + "Also on" + (where ? " near " + where : " nearby") + " in the next two weeks, each with its own dates and tickets.";
}
