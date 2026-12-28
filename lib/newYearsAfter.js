// lib/newYearsAfter.js: what the New Year's Eve pages show once the night is
// over (owner rule 2026-12-16: a page people find for an event that has ended
// is never a dead end; 2026-12-26: "i want everything to be turbo for new
// years ... and the first holiday season of 2027").
//
// Why: the New Year's model (lib/newYearsEve.js nyeModel) reads the edition
// from the calendar year of "today". At midnight on Jan 1 that year flips, the
// model looks for Dec 31 of the NEW year, finds nothing, and every page went
// empty: the hub showed no listings, and all nine area pages and every topic
// page (/new-years-in-florida/tampa-bay, /fireworks ...) returned 404. That is
// the hour the after midnight crowd and New Year's Day searchers arrive, and a
// 404 also costs the rankings these pages earned for next December.
//
// From Jan 1 through Nov 14 the pages stay live (same URL, still indexable),
// say plainly that the night has passed and when the next one is, and lead
// with real options: Valentine's Day ticket picks (the next holiday page) and,
// on an area page, what is still on near that area in the next two weeks
// (the shared "Still happening near you" builder, lib/eventNearbyPicks.js).
// PURE: no Next, no network. Locked by scripts/test-nye-after-season.mjs.

import { weekendTrackedHref } from "./christmasWeekendTile.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The click surfaces, so these taps are counted apart from the live season's.
export const NYE_AFTER_PICKS_SURFACE = "nye_after_valentines";
export const NYE_AFTER_NEARBY_SURFACE = "nye_after_still_on";
export const NYE_AFTER_NEARBY_MAX = 8;

// One point per New Year's area (lib/newYearsEve.js NYE_REGIONS), the town the
// area is named for, so "still on near" searches around the right place.
export const NYE_AREA_CENTERS = Object.freeze({
  "tampa-bay": { name: "Tampa", lat: 27.9506, lng: -82.4572 },
  orlando: { name: "Orlando", lat: 28.5384, lng: -81.3789 },
  miami: { name: "Miami", lat: 25.7617, lng: -80.1918 },
  "palm-beach": { name: "West Palm Beach", lat: 26.7153, lng: -80.0534 },
  "sarasota-bradenton": { name: "Sarasota", lat: 27.3364, lng: -82.5307 },
  jacksonville: { name: "Jacksonville", lat: 30.3322, lng: -81.6557 },
  panhandle: { name: "Destin", lat: 30.3935, lng: -86.4958 },
  "north-central": { name: "Gainesville", lat: 29.6516, lng: -82.3248 },
  "florida-keys": { name: "Key West", lat: 24.5551, lng: -81.78 },
  southwest: { name: "Fort Myers", lat: 26.6406, lng: -81.8723 },
});

/**
 * Null while New Year's Eve is ahead or happening (Nov 15 through Dec 31, site
 * time). From Jan 1 through Nov 14: the night that passed and the next one.
 */
export function nyeAfterView(today) {
  const day = String(today || "");
  if (!ISO_DAY.test(day)) return null;
  const md = day.slice(5);
  if (md >= "11-15" && md <= "12-31") return null;
  const year = Number(day.slice(0, 4));
  const weekday = WEEKDAYS[new Date(Date.UTC(year, 11, 31)).getUTCDay()];
  return {
    passedYear: year - 1,
    newYear: year,
    newYearsDay: md === "01-01",
    nextDate: year + "-12-31",
    nextLabel: `${weekday}, Dec 31, ${year}`,
  };
}

/** The opening line under the title. Plain words, no dashes, no pressure. */
export function nyeAfterIntro(view, place = "Florida") {
  if (!view) return "";
  const where = String(place || "").trim() || "Florida";
  const hello = view.newYearsDay ? `Happy New Year! ` : "";
  return `${hello}New Year's Eve ${view.passedYear} in ${where} has passed. The next one is ${view.nextLabel}, and Wayfind adds checked listings in mid November. Until then, here is what is coming up next.`;
}

/** "Sunday, Feb 14": the day Valentine's falls on in the year that just began. */
export function nyeAfterValentineDay(view) {
  if (!view || !Number.isInteger(view.newYear)) return "";
  return WEEKDAYS[new Date(Date.UTC(view.newYear, 1, 14)).getUTCDay()] + ", Feb 14";
}

/** The line over the nearby options on an area page after the night. */
export function nyeAfterNearbyIntro(place) {
  const where = String(place || "").trim();
  return `Still on${where ? " near " + where : " nearby"} in the next two weeks, each with its own dates and tickets.`;
}

/** The point an area's nearby options are measured from, or null. */
export function nyeAreaCenter(regionId) {
  return NYE_AREA_CENTERS[String(regionId || "")] || null;
}

function hasPhoto(row) {
  return Array.isArray(row && row.photos) && row.photos.some((p) => p && typeof p.src === "string" && p.src);
}

/** Pure: Valentine's partner picks re-tagged with this page's click surface. */
export function nyeAfterValentinePicks(rows, { max = 8, surface = NYE_AFTER_PICKS_SURFACE } = {}) {
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || !row.id || !hasPhoto(row) || !row.cta || row.cta.kind !== "affiliate") continue;
    const href = weekendTrackedHref(row.cta.href, surface);
    if (!href) continue;
    out.push({ ...row, cta: { ...row.cta, href } });
    if (out.length >= max) break;
  }
  return out;
}
