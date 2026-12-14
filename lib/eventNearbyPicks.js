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
import { fetchCuratedEvents } from "./curatedEvents.js";
import { supabase } from "./supabase.js";
import { withPageParam } from "./commerce.js";
import { CHRISTMAS_TOUR_ID_PREFIX } from "./christmasTours.js";
import { utcCalendarDateKey } from "./siteTime.js";
import { nearestMetro } from "./orderInFeatured.js";
import { COVERED_CITIES, normalizeCityText } from "./landingCities.js";
import { nearestCoveredCity } from "./railCoverage.js";
import { christmasCityCentre } from "./christmasPool.js";

export const EVENT_NEARBY_SURFACE = "event_nearby_picks";
export const EVENT_NEARBY_PAGE = "event-nearby";
export const EVENT_NEARBY_MAX = 3;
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
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates.filter((d) => DATE_RX.test(String(d))) : [];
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
export function eventNearbyPicks(listings, { event = {}, at = null, today, dealsById = new Map(), max = EVENT_NEARBY_MAX, maxMi = EVENT_NEARBY_MAX_MI } = {}) {
  const here = point(at);
  if (!here || !DATE_RX.test(String(today || ""))) return [];
  const win = nearbyWindow(event, today);
  if (!win) return [];
  const ids = new Set([event.id, event.event_id, event.slug, event.christmas_research_id]
    .filter((v) => v != null && v !== "").map((v) => String(v).replace(/^wfc:/, "")));
  const eventMetro = nearestMetro(here.lat, here.lng);
  const distById = new Map();
  const near = (card) => {
    const p = point(card);
    if (!p) return false;
    const d = milesBetween(here, p);
    if (!(d <= maxMi)) return false;
    if (BAY_METROS.has(eventMetro)) {
      const pickMetro = nearestMetro(p.lat, p.lng);
      if (pickMetro !== eventMetro && BAY_METROS.has(pickMetro)) return false;
    }
    if (!localDestination(here, event.city, p, card.tourRow?.city || card.city, d)) return false;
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
    if (!cta || cta.kind !== "affiliate" || row.price && row.price.soldOut) continue;
    const href = withNearbySurface(cta.href);
    if (!href || !Array.isArray(row.photos) || !row.photos.length || !row.photos[0] || !row.photos[0].src) continue;
    const options = (Array.isArray(row.options) ? row.options : [])
      .map((o) => ({ ...o, href: withNearbySurface(o.href) })).filter((o) => o.href);
    const distMi = distById.get(row.id);
    picks.push({
      ...row,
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
      const href = t.cta && t.cta.kind === "affiliate" ? withNearbySurface(t.cta.href) : null;
      if (!href || !Array.isArray(t.photos) || !t.photos.length || !t.photos[0] || !t.photos[0].src) continue;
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
  return chosen.sort((a, b) => (a.distMi - b.distMi) || String(a.name).localeCompare(String(b.name)));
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
  return { listings: withChristmasTourListings(christmasBrowseListings(rows, today), tours) };
}

export async function readEventNearbySource(today, {
  now = Date.now(),
  browse = readEventNearbyListings,
  readDeals = () => readChristmasTicketDeals({ client: supabase }),
  timeoutMs = 6000,
} = {}) {
  const fresh = SOURCE_MEMO.promise && SOURCE_MEMO.day === today
    && now - SOURCE_MEMO.at <= (SOURCE_MEMO.ok ? EVENT_NEARBY_TTL_MS : EVENT_NEARBY_RETRY_MS);
  if (!fresh) {
    SOURCE_MEMO.at = now; SOURCE_MEMO.day = today; SOURCE_MEMO.ok = true;
    SOURCE_MEMO.promise = Promise.all([
      withTimeout(() => browse(today), timeoutMs),
      withTimeout(() => readDeals(), timeoutMs),
    ]).then(([found, deals]) => {
      if (!found || !Array.isArray(found.listings) || !deals || deals.ok !== true) {
        SOURCE_MEMO.ok = false;
        console.warn("[eventNearbyPicks] source read failed: " + (!found ? "listings" : "deals") + "; no section until the retry");
        return null;
      }
      return { listings: found.listings, dealsById: deals.deals };
    }).catch(() => { SOURCE_MEMO.ok = false; return null; });
  }
  return SOURCE_MEMO.promise;
}

/** Everything an event page needs: [] on any failure. */
export async function loadEventNearbyPicks(event, at, today, deps = {}) {
  try {
    if (!point(at)) return [];
    const source = await readEventNearbySource(today, deps);
    if (!source) return [];
    return eventNearbyPicks(source.listings, { event, at, today, dealsById: source.dealsById });
  } catch {
    return [];
  }
}
