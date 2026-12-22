// lib/placeNearbyTickets.js — SERVER-ONLY. "Things to book near here" on the
// durable /places/<slug> pages (owner 2026-12-22: "Can we add more in other
// pages?").
//
// Why place pages: Dec 8 to 21, place pages were Wayfind's second busiest page
// type for US visitors (about 970 views) and the busiest with nothing to book
// but the place itself. Event pages already carry "Things to book nearby";
// a place page now carries the same option cards, built the same way an ended
// event page builds "Still happening near you" (lib/eventNearbyPicks.js
// endedEventStillOn): Christmas ticket rows first (an approved partner through
// our /go route, else the organizer's own ticket page), then database events
// with their own ticket button, running in the next two weeks within the same
// distance, each with a real stored photo. So it keeps working after the
// Christmas season ends. No options means no section, never an empty one.
//
// Options, never orders: distance then name, never commission.
//
// Cost and ISR safety (incident 2026-12-19, Vercel function duration up 66x):
// the whole event list is read from the ONE packed hourly entry the events hub
// already keeps (same cache key as app/florida-events/page.js), never from the
// database on each render (lib/placeNearbyCatalog.js, which the page hands
// in as readRows), and a failed read shows no section instead of falling back
// to a live read. This file stays free of next/cache so plain node can test it. Locked by scripts/test-place-nearby-tickets.mjs.
import { loadEndedEventStillOn, readEventNearbyListings } from "./eventNearbyPicks.js";

export const PLACE_NEARBY_SURFACE = "place_nearby_tickets";
export const PLACE_NEARBY_HEADING = "Things to book near here";
export const PLACE_NEARBY_MAX = 4;

/** The line under the heading. */
export function placeNearbyIntro({ name = "", city = "" } = {}) {
  const who = String(name || "").trim();
  const where = String(city || "").trim();
  const near = who ? " near " + who : where ? " near " + where : " nearby";
  return "Shows and events" + near + " in the next two weeks, each with its own dates and tickets.";
}

function placePoint(p) {
  const lat = Number(p && p.lat);
  const lng = Number(p && p.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

/**
 * The option rows for one place page: [] on any failure, never a throw.
 * `city` is the page's own city line; `readRows` is the catalog reader
 * (the page passes the shared hourly entry, tests their own; none means none).
 */
export async function loadPlaceNearbyTickets(p, today, { city = "", readRows = null, ...deps } = {}) {
  try {
    if (!p || p.businessStatus === "CLOSED_PERMANENTLY") return [];
    const at = placePoint(p);
    if (!at) return [];
    let rows = null;
    try { rows = typeof readRows === "function" ? await readRows() : null; } catch { rows = null; }
    // No list, no section. Never fall back to a live whole-catalog read.
    if (!Array.isArray(rows)) return [];
    return await loadEndedEventStillOn({ city: city || "" }, at, today, {
      rows,
      surface: PLACE_NEARBY_SURFACE,
      max: PLACE_NEARBY_MAX,
      browse: (day) => readEventNearbyListings(day, { fetchRows: async () => rows }),
      ...deps,
    });
  } catch {
    return [];
  }
}
