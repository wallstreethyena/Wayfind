// lib/newYearsEveNear.js: pins and "nearest first" order for the New Year's Eve
// hub browse (app/components/NewYearsHolidayBrowse.js). PURE, client safe.
//
// Nearest first is the Christmas page's default "best near you" order (owner
// 2026-11-11, applied to New Year's 2026-12-01). Distance uses only a listing's
// own exact pin. A listing without one is never given a guessed spot: it stays
// in its area's group, after the pinned ones, and the visitor's area (the area
// of the nearest pinned listing) comes first.
import { eventMapPoint } from "./eventLocation.js";

/** The listing's own exact Florida pin, or null. */
export function exactFloridaPin(row) {
  if (!row || row.approxLocation || row.coord_approx || row.coord_kind === "city_approx") return null;
  const point = eventMapPoint(row);
  if (!point || point.lat <= 24 || point.lat >= 31.2 || point.lng <= -88 || point.lng >= -79.5) return null;
  return {
    ...point,
    id: row.id,
    name: row.name,
    city: row.city,
    venue: row.venue,
    href: row.eventHref || row.sourceHref,
  };
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The rows, nearest first for `loc` ({ lat, lng }); unchanged without a location. */
export function nyeNearOrder(rows, loc) {
  const list = Array.isArray(rows) ? rows : [];
  if (!loc || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lng))) return list;
  const here = { lat: Number(loc.lat), lng: Number(loc.lng) };
  const scored = list.map((row, index) => {
    const pin = exactFloridaPin(row);
    return { row, index, km: pin ? distanceKm(here, pin) : Infinity };
  });
  const nearest = scored.reduce((best, s) => (s.km < best.km ? s : best), { km: Infinity, row: null });
  const home = nearest.row ? nearest.row.regionId : null;
  return scored.sort((a, b) => {
    const ah = home && a.row.regionId === home ? 0 : 1, bh = home && b.row.regionId === home ? 0 : 1;
    if (ah !== bh) return ah - bh;
    if (a.km !== b.km) return a.km - b.km;
    return a.index - b.index;
  }).map((s) => s.row);
}
