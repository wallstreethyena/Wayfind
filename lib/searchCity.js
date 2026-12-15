// lib/searchCity.js — Lightweight city resolution for search & card discovery links.
// Kept separate from lib/searchIntent.js so client card modules that only need
// resolveSearchCity() do not pull searchIntent phrases or searchConstraints into
// the homepage first-load bundle.

import { COVERED_CITIES, LANDING_CITIES, CITY_ALIASES } from "./landingCities.js";

const EDGE_FILLERS = new Set(["a", "an", "the", "in", "near", "around", "for", "me", "my", "some", "please", "just", "nearby"]);

export function normalize(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019'`]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function haversineMeters(aLat, aLng, bLat, bLng) {
  const p = Math.PI / 180;
  const dLat = (bLat - aLat) * p;
  const dLng = (bLng - aLng) * p;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * p) * Math.cos(bLat * p) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function cityRecord(slug, city, source) {
  return {
    slug,
    name: city.name,
    state: city.state,
    lat: city.lat,
    lng: city.lng,
    landing: Object.prototype.hasOwnProperty.call(LANDING_CITIES, slug),
    source,
  };
}

const STATE_NAMES = Object.freeze({ FL: "florida", HI: "hawaii" });

const CITY_FORMS = Object.entries(COVERED_CITIES)
  .flatMap(([slug, city]) => {
    const state = normalize(city.state);
    const fullState = STATE_NAMES[String(city.state || "").toUpperCase()] || state;
    const names = [city.name, ...(CITY_ALIASES[slug] || [])].map(normalize).filter(Boolean);
    const forms = [...new Set(names.flatMap((name) => [
      name,
      `${name} ${state}`,
      `${name} ${fullState}`,
      `${name} ${state} usa`,
      `${name} ${fullState} usa`,
    ]))];
    return forms.map((form) => ({ slug, city, form }));
  })
  .filter((row) => row.form)
  .sort((a, b) => b.form.length - a.form.length);

export function nearest(table, lat, lng) {
  let best = null;
  let bestM = Infinity;
  for (const [slug, city] of Object.entries(table)) {
    const meters = haversineMeters(lat, lng, city.lat, city.lng);
    if (meters < bestM) {
      bestM = meters;
      best = cityRecord(slug, city, "nearest");
    }
  }
  return best;
}

function stripEdges(text) {
  const parts = String(text || "").split(" ").filter(Boolean);
  while (parts.length && EDGE_FILLERS.has(parts[0])) parts.shift();
  while (parts.length && EDGE_FILLERS.has(parts[parts.length - 1])) parts.pop();
  return parts.join(" ");
}

/** The city this search is about: named in the query, else the selected point, else the home market. */
export function resolveSearchCity({ query, lat, lng } = {}) {
  const normalized = normalize(query);
  let named = null;
  let text = normalized;
  if (normalized) {
    for (const candidate of CITY_FORMS) {
      if (normalized === candidate.form || normalized.endsWith(` ${candidate.form}`) || normalized.startsWith(`${candidate.form} `) || normalized.includes(` ${candidate.form} `)) {
        named = cityRecord(candidate.slug, candidate.city, "query");
        text = normalized.split(candidate.form).join(" ").replace(/\s+/g, " ").trim();
        break;
      }
    }
  }
  // null and "" are "no point". Number(null) is 0, which would otherwise
  // snap every unset search to the city nearest 0,0.
  const coord = (value) => (value == null || String(value).trim() === "" ? NaN : Number(value));
  const pointLat = coord(lat);
  const pointLng = coord(lng);
  const hasPoint = Number.isFinite(pointLat) && Number.isFinite(pointLng) && Math.abs(pointLat) <= 90 && Math.abs(pointLng) <= 180;
  const selected = hasPoint ? nearest(COVERED_CITIES, pointLat, pointLng) : null;
  const city = named || selected || cityRecord("parrish", LANDING_CITIES.parrish, "home");
  if (!named && !selected) city.assumed = true;
  return { city, text: stripEdges(named ? text : normalized) };
}
