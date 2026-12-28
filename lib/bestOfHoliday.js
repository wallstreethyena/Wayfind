// lib/bestOfHoliday.js: SERVER ONLY. One "Best of <area>" page's cards in the
// Christmas page's shape (app/components/HolidayPage.js), from the editors'
// picks (lib/bestOfAreas.js) and the area's own dated events.
//   picks   real places with a reviewed, licensed photo of that exact place and
//           one honest button (tickets or tours on Viator, hotels and Vrbo
//           homes nearby, or the place's own Wayfind page). No photo, no card.
//   events  curated Florida events in the area's towns that run in the next
//           EVENT_DAYS days, with their own photo or the designed tile.
// Nothing here invents a date, price or place. Order is the editors', never
// commission.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { siteTodayStr } from "./siteTime.js";
import { addDays } from "./eventSafety.js";
import { dateRangeLabel, eventDetailTicketAction, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { experienceGoUrl } from "./affiliates.js";
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import { licensedPhoto } from "./springBreakCategories.js";
import { holidayEventRow, interleave, withHolidayPhotos } from "./holidayRows.js";
import { placePath } from "./placePaths.js";
import { cityStayPicks } from "./stayCities.js";
import {
  BEST_OF_TABS, BEST_OF_TYPES, BEST_OF_SURFACE, BEST_OF_STAY_SURFACE, BEST_OF_TOURS_SURFACE, bestOfPath,
} from "./bestOfAreas.js";

export const EVENT_DAYS = 30;
export const EVENT_MAX = 12;
const readCurated = cachedCuratedEventList("bestOfAreaEvents", ["best-of-area-curated-v1"]);
const normCity = (city) => String(city || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
const townId = (city) => normCity(city).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "elsewhere";

/** The card's one button, or null when it cannot be built (then the card is left out). */
export function bestOfPickAction(area, pick, { today } = {}) {
  const page = bestOfPath(area.id);
  if (pick.go === "tickets" || pick.go === "tours") {
    const href = experienceGoUrl(pick.q, pick.qCity || pick.city, pick.go === "tickets" ? "attraction" : "tour", `bestof:${area.id}:${pick.id}`, { surface: BEST_OF_TOURS_SURFACE, contentId: pick.id, page });
    if (!href) return null;
    return pick.go === "tickets"
      ? { cta: { kind: "affiliate", href, label: "Find tickets ↗", via: "Ticket options on Viator" }, options: [] }
      : { cta: { kind: "affiliate", href, label: "Find tours ↗", via: "Tour options on Viator" }, options: [] };
  }
  if (pick.go === "stay") {
    if (!Number.isFinite(pick.lat) || !Number.isFinite(pick.lng)) return null;
    const opts = stayOptions({ surface: BEST_OF_STAY_SURFACE, homesSurface: homesSurfaceFor(BEST_OF_STAY_SURFACE), content: pick.id, lat: pick.lat, lng: pick.lng, address: `${pick.city}, FL`, near: pick.name, city: pick.city, ...(today ? { today } : {}) });
    if (!opts?.hotels?.href) return null;
    return {
      cta: { kind: "affiliate", href: opts.hotels.href, label: "Hotels nearby ›", via: "Hotel cards on Wayfind" },
      options: opts.homes ? [{ provider: "vrbo", href: opts.homes.href, label: "Vrbo homes", ariaLabel: "Vacation homes on Vrbo near " + pick.name }] : [],
    };
  }
  if (pick.go === "place") {
    return /^[A-Za-z0-9_-]{10,}$/.test(String(pick.placeId || "")) ? { cta: null, options: [], placeHref: placePath(pick.placeId) } : null;
  }
  return null;
}

/** One listing card per pick with a licensed photo and a working button. */
export function bestOfPickRows(area, { today = siteTodayStr() } = {}) {
  const out = [];
  for (const pick of area.picks) {
    const photo = licensedPhoto(pick.photoRef);
    const action = bestOfPickAction(area, pick, { today });
    if (!photo || !action) continue;
    const bookable = action.cta?.kind === "affiliate" && pick.go !== "stay";
    out.push({
      id: "bo-" + pick.id,
      name: pick.name,
      chip: pick.chip,
      when: null,
      city: pick.city,
      venue: null,
      price: pick.free ? { kind: "free", text: "Free" } : null,
      photos: [photo],
      placeholder: { label: pick.chip },
      cta: action.cta,
      options: action.options,
      // A card with a ticket button keeps the title plain (the card's small
      // link under the button is worded for events). A place card's button
      // is its own Wayfind page.
      eventHref: action.cta ? null : action.placeHref,
      pageLabel: "See it on Wayfind",
      sourceHref: null,
      shareHref: bestOfPath(area.id) + "#bo-" + pick.id,
      isPlace: true,
      isFree: !!pick.free,
      why: pick.why,
      placeHref: action.placeHref || null,
      regionId: townId(pick.city),
      types: [pick.type],
      tabs: [bookable ? "book" : null, pick.free ? "free" : null, pick.rainy ? "rainy" : null].filter(Boolean),
      lat: null, lng: null,
    });
  }
  return out;
}

const chipFor = (row) => {
  const text = [row.event_name, row.category, row.subcategory].join(" ").toLowerCase();
  if (/festival|\bfest\b|\bfair\b/.test(text)) return "Festival";
  if (/\bmusic\b|concert/.test(text)) return "Live music";
  if (/\bsports?\b|\bgame\b|\bmatch\b/.test(text)) return "Sports";
  if (/theat|ballet|\bshow\b|comedy|perform|\barts?\b/.test(text)) return "Show";
  return "Event";
};

/** Curated events in the area's towns that run between today and EVENT_DAYS from now, soonest first. */
export function bestOfEventRows(area, curated, { today = siteTodayStr() } = {}) {
  const towns = new Set(area.eventCities.map(normCity));
  const last = addDays(today, EVENT_DAYS);
  // isEligible reads the wall clock unless given `now`. A caller that froze
  // `today` must judge eligibility on that same Eastern day.
  const now = /^\d{4}-\d{2}-\d{2}$/.test(String(today || "")) ? new Date(String(today) + "T12:00:00Z") : new Date();
  const found = (curated || []).filter((row) => row && isEligible(row, { now }) && isFloridaEvent(row) && towns.has(normCity(row.city))
    && row.start_date && row.start_date <= last && (row.end_date || row.start_date) >= today)
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)) || String(a.event_name).localeCompare(String(b.event_name)));
  const seen = new Set();
  const out = [];
  for (const row of found) {
    const key = normCity(row.event_name);
    if (seen.has(key)) continue;
    seen.add(key);
    const ticket = eventDetailTicketAction(row, { surface: BEST_OF_SURFACE, today });
    const free = row.is_free === true;
    const chip = chipFor(row);
    const card = holidayEventRow({
      id: "bo-ev-" + row.event_id, name: row.event_name, city: row.city, venue: row.venue || null, region: townId(row.city), when: dateRangeLabel(row),
      price: free ? "Free" : Number(row.price_min) > 0 ? "From $" + Number(row.price_min) : null,
      detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null, officialHref: eventWebsiteUrl(row) || null,
      ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow" } : null,
    }, row, { hubPath: bestOfPath(area.id), chip, types: ["events"], tabs: ["soon"], today });
    out.push({ ...card, tabs: free ? ["soon", "free"] : ["soon"], types: ["events"] });
    if (out.length >= EVENT_MAX) break;
  }
  return out;
}

/** The town filter: every town on the page, the most cards first. */
export function bestOfTowns(rows) {
  const counts = new Map();
  const names = new Map();
  for (const row of rows) {
    counts.set(row.regionId, (counts.get(row.regionId) || 0) + 1);
    if (!names.has(row.regionId)) names.set(row.regionId, row.city);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(names.get(a[0])).localeCompare(String(names.get(b[0]))))
    .map(([id, count]) => ({ id, label: names.get(id) || "Elsewhere", count, lat: null, lng: null }));
}

/**
 * Top picks under the title ("Top picks with tickets"): the editors' ticket and
 * tour cards, one category at a time, then events on soon with partner tickets
 * and their own photo. Hotel buttons stay out: they are not tickets.
 */
export function bestOfTopPicks(rows, max = 8) {
  const bookable = rows.filter((row) => row.isPlace && row.tabs.includes("book") && row.photos?.[0] && row.cta?.href);
  const byType = BEST_OF_TYPES.map((t) => bookable.filter((row) => row.types.includes(t.id)));
  const soon = rows.filter((row) => !row.isPlace && row.cta?.kind === "affiliate" && row.photos?.[0]);
  return [...interleave(...byType), ...soon].slice(0, max);
}

export async function bestOfHoliday(area, { today = siteTodayStr(), curated: given = null, photoDeps } = {}) {
  let curated = given;
  if (!curated) {
    // A failed events read leaves the editors' picks standing: the page never
    // breaks because the event list was slow.
    try { curated = await readCurated(); } catch { curated = []; }
  }
  const picks = bestOfPickRows(area, { today });
  const events = await withHolidayPhotos(bestOfEventRows(area, curated, { today }), { deps: photoDeps });
  const lists = BEST_OF_TYPES.filter((t) => t.id !== "events").map((t) => picks.filter((row) => row.types.includes(t.id)));
  const rows = interleave(...lists, events);
  const has = (key, id) => rows.some((row) => row[key].includes(id));
  return {
    rows, picks, events,
    topPicks: bestOfTopPicks(rows),
    types: BEST_OF_TYPES.filter((t) => has("types", t.id)),
    tabs: BEST_OF_TABS.filter((t) => has("tabs", t.id)),
    areas: bestOfTowns(rows),
    stays: cityStayPicks({ surface: BEST_OF_STAY_SURFACE, today, bases: area.stayBases }),
  };
}

export const BEST_OF_COPY = Object.freeze({
  all: "All the best", allChoices: "All the best picks", singular: "pick", plural: "picks",
  kicker: "Best of Florida", sheetTitle: "The best, your way", done: "Show the picks",
  listLabel: "The best picks", stripLabel: "Good for", empty: "No picks match this filter. Try another town or category.",
});
