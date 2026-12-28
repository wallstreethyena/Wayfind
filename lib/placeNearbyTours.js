// lib/placeNearbyTours.js — SERVER-ONLY. "Tours near here" on the durable
// /places/<slug> pages (benchmark finding 2026-12-24, owner said "Yes, fix it").
//
// Why: place pages in Orlando, Miami Beach and the rest of Florida showed no
// tour to book, while their city pages sell top reviewed Viator tours. The one
// booking shelf on a place page ("Things to book near here",
// lib/placeNearbyTickets.js) lets the year round Viator tours only FILL what
// dated events leave, so in a busy market (Orlando: bowl games, Nutcracker,
// light shows) every slot went to an event and no tour ever showed. Tampa
// pages only had tours because Christmas golf cart tours count as dated
// options there.
//
// What: for a trip spot (beach, park, museum, attraction or tour; never a
// hotel, restaurant, bar, closed place or non Florida place, see
// lib/placeStay.js placeIsTripSpot) up to PLACE_TOURS_MAX year round Viator
// tours from the SAME catalogue the event pages already read
// (lib/eventYearRoundPicks.js: link checked, 4.5 stars on 50 reviews or more,
// real price and Viator photo, no Disney, no tour that starts in another
// town), within the same local distance test every event section uses
// (lib/eventNearbyPicks.js localNearbyMiles: same side of Tampa Bay, same or
// neighboring market). Nearest destination, then review count, one per kind
// of trip: options, never orders, never commission. A tour already on the
// "Things to book near here" shelf is not shown twice. No tours, no section.
//
// Cost and ISR safety: no read of its own. The year round list comes from the
// one shared, memoized event nearby source (readEventNearbySource) that the
// "Things to book near here" shelf already loads on this same render, with
// the same hourly event entry, so a place page makes no extra database call.
// This file stays free of next/cache so plain node can test it.
// Locked by scripts/test-place-nearby-tours.mjs.
import { eventNearbyPicks, readEventNearbySource, readEventNearbyListings } from "./eventNearbyPicks.js";
import { placeIsTripSpot } from "./placeStay.js";

export const PLACE_TOURS_SURFACE = "place_nearby_tours";
export const PLACE_TOURS_HEADING = "Tours near here";
export const PLACE_TOURS_MAX = 3;
// A tour's distance is measured to its Viator destination's centre (the
// catalogue holds no start point per product), so keep it to a real local
// outing: 35 miles covers Kissimmee to Orlando and the beaches to their city.
export const PLACE_TOURS_MAX_MI = 35;

const keyOf = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The line under the heading. */
export function placeToursIntro({ name = "", city = "" } = {}) {
  const who = String(name || "").trim();
  const where = String(city || "").trim();
  const near = who ? " near " + who : where ? " near " + where : " nearby";
  return "Top reviewed tours" + near + ", each with its own price and reviews on Viator.";
}

/**
 * The tour options for one place: [] when the place is not a trip spot or no
 * tour is local. `exclude` holds names already shown on the page. Pure.
 */
export function placeNearbyTours(p, { today = "", city = "", yearRound = [], exclude = [] } = {}) {
  if (!placeIsTripSpot(p) || !Array.isArray(yearRound) || !yearRound.length) return [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(today || ""))) return [];
  const taken = new Set((Array.isArray(exclude) ? exclude : []).map(keyOf).filter(Boolean));
  const list = yearRound.filter((c) => c && !taken.has(keyOf(c.name)));
  return eventNearbyPicks([], {
    event: { city: String(city || "") },
    at: { lat: Number(p.lat), lng: Number(p.lng) },
    today,
    max: PLACE_TOURS_MAX,
    maxMi: PLACE_TOURS_MAX_MI,
    window: { from: today, to: today },
    surface: PLACE_TOURS_SURFACE,
    yearRound: list,
  }).filter((t) => t && t.cta && t.cta.provider === "viator").slice(0, PLACE_TOURS_MAX);
}

/**
 * Today's tours for one place page: [] on any failure, never a throw.
 * `readRows` is the same hourly event list reader the tickets shelf uses, so
 * the shared source memo is the same one (no second read).
 */
export async function loadPlaceNearbyTours(p, today, { city = "", readRows = null, exclude = [], ...deps } = {}) {
  try {
    if (!placeIsTripSpot(p)) return [];
    let rows = null;
    try { rows = typeof readRows === "function" ? await readRows() : null; } catch { rows = null; }
    if (!Array.isArray(rows)) return [];
    const source = await readEventNearbySource(today, {
      browse: (day) => readEventNearbyListings(day, { fetchRows: async () => rows }),
      ...deps,
    });
    if (!source || !Array.isArray(source.yearRound)) return [];
    return placeNearbyTours(p, { today, city, yearRound: source.yearRound, exclude });
  } catch {
    return [];
  }
}
