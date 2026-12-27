// lib/eventsFeedKey.js — the ONE place the events feed cache key is built.
//
// Writer: app/api/events/route.js (aggregateEventsRaw) stores the post-validation
// feed under this key in wf_places_cache. Readers: the city list page
// (app/events/[city]/[slug]/page.js fetchCityEvents, through cityListFeedQuery)
// and the Ticketmaster detail fallback (lib/eventResolve.js, through
// cityListFeedKeys). They must derive the key from the same code, or the fallback
// reads a row the writer never wrote and silently falls back to a full-table scan
// (2026-12-26: 2.1 s Parallel Seq Scan over 332 MB, past the 4 s deadline under a
// crawl, HTTP 500 on event pages).
//
// No env and no I/O, but SERVER ONLY in practice: it imports lib/curatedFallFeed.js,
// whose graph reaches lib/supabase.js, so never import it from a "use client" module.
// The string format is byte-identical to the inline formula the route used before.
import { FALL_FEED_CACHE_VERSION } from "./curatedFallFeed.js";
import { LANDING_CITIES } from "./landingCities.js";

export const MAX_CITY_LENGTH = 80;
export const MAX_KEYWORD_LENGTH = 80;
// Bump when the feed's contents rules change so no stale cached payload is served.
// florida-v1 (2026-10-15): only Florida venues leave this feed. trending-20261105:
// curated rows carry `tags`.
export const EVENTS_FEED_RULES = "florida-v4-holiday-discovery-affiliates-20261106";
// The radius the city list page requests.
export const CITY_LIST_RADIUS = 60;

export function eventsFeedKey({ lat, lng, radius, city, keyword }) {
  return "ev2|" + FALL_FEED_CACHE_VERSION + "|" + EVENTS_FEED_RULES + "|" + Number(lat).toFixed(1) + "|" + Number(lng).toFixed(1) + "|" + (radius || 25) + "|" + String(city || "").toLowerCase().slice(0, MAX_CITY_LENGTH) + "|" + String(keyword || "").toLowerCase().slice(0, MAX_KEYWORD_LENGTH);
}

// The query values the city list page sends to /api/events (strings, as on the URL).
export function cityListFeedQuery(city) {
  return { lat: city.lat.toFixed(2), lng: city.lng.toFixed(2), radius: CITY_LIST_RADIUS, city: city.name + ", " + city.state };
}

// The feed keys the city list pages read, exactly as the route would parse that
// query: Number() on numerics, trimmed city, radius 1..100, no keyword.
export function cityListFeedKeys() {
  return Object.values(LANDING_CITIES).map((city) => {
    const q = cityListFeedQuery(city);
    return eventsFeedKey({ lat: Number(q.lat), lng: Number(q.lng), radius: Number(q.radius), city: String(q.city).trim(), keyword: null });
  });
}
