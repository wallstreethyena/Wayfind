// lib/floridaWeekendServer.js — SERVER-ONLY data read for /florida/this-weekend
// (rules and page model: lib/floridaWeekend.js).
//
// One cached read of this weekend's verified wf_events rows (the same
// 15-minute entry the city weekend pages and the Thursday email share), then
// the email's own picker per city, so the page, the city pages and the email
// can never disagree about what is on. Nothing here calls a metered Google
// API: events are wf_events, photos are Wayfind owned or open licensed
// (wf_place_photo), hotels are owned inventory gated to verified properties.
import { unstable_cache } from "next/cache";
import { readWeekendEvents } from "./weekendEventsRead.js";
import { regionEventPicks } from "./newsletterServer.js";
import { regionalWeekendCandidates, weekendRegionByKey } from "./regionalWeekend.js";
import { windowRange } from "./eventsList.js";
import { eventCostSummary, eventHoursOnDay } from "./eventVisitFacts.js";
import { noSaleKind } from "./ticketAvailability.js";
import { siteTodayStr } from "./siteTime.js";
import { COVERED_CITIES } from "./landingCities.js";
import { noDashes } from "./newsletter.js";
import { eventStays } from "./eventStays.js";
import { acceptVerifiedHotel } from "./guideStays.js";
import {
  FLORIDA_WEEKEND_CACHE_TAG, FLORIDA_WEEKEND_REGIONS, FLORIDA_WEEKEND_SURFACE, floridaWeekendModel,
} from "./floridaWeekend.js";

const REGION_CONCURRENCY = 4;

async function mapLimited(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * The free admission events this weekend, statewide: each city's candidates in
 * Wayfind's rank order, taken round robin so one busy city cannot fill the list.
 */
export function freeWeekendEvents(rows, now = new Date(), regionKeys = FLORIDA_WEEKEND_REGIONS) {
  const lists = regionKeys.map((key) => {
    const region = weekendRegionByKey(key);
    if (!region) return [];
    return regionalWeekendCandidates(rows || [], region, now)
      .filter(({ event }) => eventCostSummary(event).startsWith("Free admission") && !noSaleKind(event))
      .map(({ event, day, href }) => ({
        name: noDashes(event.short_title || event.event_name || ""),
        href,
        day,
        endDate: event.end_date || event.start_date || "",
        city: noDashes(String(event.city || "").split(",")[0].trim()) || region.name,
        region: region.name,
        hours: eventHoursOnDay({ ...event, occurrence_dates: [day] }, day) || "",
        costSummary: noDashes(eventCostSummary(event)),
        seriesKey: event.event_series_id || event.slug,
      }));
  });
  const out = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

const cachedStays = unstable_cache(
  async (lat, lng) => eventStays({ lat, lng }, { accept: acceptVerifiedHotel }),
  ["florida-weekend-stays-v1"],
  { revalidate: 3600 },
);

function regionCenter(key) {
  const region = weekendRegionByKey(key);
  const c = (region && region.placeCenter) || COVERED_CITIES[key];
  return c && Number.isFinite(c.lat) && Number.isFinite(c.lng) ? { lat: c.lat, lng: c.lng, name: c.name } : null;
}

async function staysFor(key) {
  const c = regionCenter(key);
  if (!c) return [];
  try {
    const { places } = await cachedStays(c.lat, c.lng);
    return Array.isArray(places) ? places.slice(0, 6) : [];
  } catch {
    return [];
  }
}

/**
 * Build the page model. Throws when the weekend read itself fails, so a cache
 * never stores "nothing on" for an outage (the page catches and says so).
 */
export async function loadFloridaWeekend(now = new Date(), { readEvents = readWeekendEvents, picksFor = regionEventPicks, stays = staysFor } = {}) {
  const range = windowRange("this-weekend", now);
  const rows = await readEvents(range.start, range.end);
  const read = async () => rows;
  const cities = await mapLimited(FLORIDA_WEEKEND_REGIONS, REGION_CONCURRENCY, async (key) => {
    const region = weekendRegionByKey(key);
    let picks = [];
    try { picks = await picksFor(key, now, { readEvents: read, surface: FLORIDA_WEEKEND_SURFACE }); } catch { picks = []; }
    const ends = new Map((rows || []).map((row) => [row.slug, row.end_date || row.start_date || ""]));
    picks = picks.map((pick) => ({ ...pick, endDate: pick.endDate || ends.get(pick.slug) || "" }));
    return { key, name: region.name, cities: region.cities, eventsHref: region.eventsHref || null, guide: region.guide || null, picks };
  });
  const model = floridaWeekendModel({ range, cities, free: freeWeekendEvents(rows, now), today: siteTodayStr(now) });
  const withStays = await mapLimited(model.cities, REGION_CONCURRENCY, async (c) => ({ ...c, stays: await stays(c.key) }));
  return { ...model, cities: withStays, builtAt: now.toISOString() };
}

// Keyed by the weekend and the day: a new day can drop a day that has passed.
// Tagged so the Thursday cron (and an event edit's "curated-events" purge)
// rebuilds it at once.
const cachedModel = unstable_cache(
  async (start, today) => loadFloridaWeekend(new Date()),
  ["florida-weekend-model-v2"],
  { revalidate: 900, tags: [FLORIDA_WEEKEND_CACHE_TAG, "curated-events"] },
);

export async function floridaWeekendData(now = new Date()) {
  const { start } = windowRange("this-weekend", now);
  return cachedModel(start, siteTodayStr(now));
}
