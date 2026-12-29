// lib/eventOccurrences.js — the exact days a select-dates event runs.
//
// WHY (owner, 2026-10-08, Armature Works Fall Fest): the organizer runs two
// weekends (Oct 10, 11, 24, 25). wf_events has no column for a list of days,
// so a select-nights row can only store its first and last day, and the event
// page printed "Oct 10–25", which reads as every day in between. The checked-in
// fall registries already carry the verified `occurrence_dates`; this module is
// the one place every surface (event page, Events calendar) reads them from, so
// the card, the page and the calendar all name the same days.
//
// Rules: a row's own occurrence_dates win; otherwise the registry row with the
// same event_id. Only ISO days are kept, sorted and de-duplicated. No dates are
// ever derived or guessed from a start/end range.
import { FALL_VISIT_FACTS_2026 } from "./fallVisitFacts2026.js";
import { cleanOccurrences } from "./eventOccurrenceDays.js";
import { FALL_DISCOVERIES_2026 } from "./fallDiscoveries2026.js";
import { FALL_FEATURED_FESTIVALS_2026 } from "./fallFeaturedFestivals2026.js";
import { FALL_GAP_FILL_2026_10_07 } from "./fallGapFill20261007.js";
import { FALL_FOOD_GAP_2026_10_08 } from "./fallFoodGap20261008.js";
import { FALL_TAMPA_PICKS_2026_10_08 } from "./fallTampaPicks20261008.js";
import { FALL_LIVE_AREA_2026_10_19 } from "./fallLiveArea20261019.js";
import { VERIFIED_OCCURRENCES_2026_11, FRONTYARD_2026_NIGHTS, EOLA_TREE_2026_NIGHTS } from "./eventOccurrencesVerified202611.js";
import { FEVER_OCCURRENCES_2026_12 } from "./eventOccurrencesFever202612.js";
import { VERIFIED_OCCURRENCES_2026_12 } from "./eventOccurrencesVerified202612.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export { cleanOccurrences };

const REGISTRY_ENTRIES = [
  ...FALL_DISCOVERIES_2026,
  ...FALL_FEATURED_FESTIVALS_2026,
  ...FALL_GAP_FILL_2026_10_07,
  ...FALL_FOOD_GAP_2026_10_08,
  ...FALL_TAMPA_PICKS_2026_10_08,
  ...FALL_LIVE_AREA_2026_10_19,
  ...VERIFIED_OCCURRENCES_2026_11,
  ...FEVER_OCCURRENCES_2026_12,
  ...VERIFIED_OCCURRENCES_2026_12,
  ...Object.entries(FALL_VISIT_FACTS_2026).map(([event_id, facts]) => ({ event_id, ...facts })),
];

const REGISTRY_OCCURRENCES = new Map(
  REGISTRY_ENTRIES
    .filter((row) => row && row.event_id && cleanOccurrences(row.occurrence_dates))
    .map((row) => [row.event_id, cleanOccurrences(row.occurrence_dates)]),
);

const REGISTRY_BY_SLUG = new Map(
  REGISTRY_ENTRIES
    .filter((row) => row && row.slug && cleanOccurrences(row.occurrence_dates))
    .map((row) => [row.slug, cleanOccurrences(row.occurrence_dates)]),
);

/** The verified days this event runs, or null when it has no day list. */
export function occurrenceDatesFor(row) {
  if (!row) return null;
  const own = cleanOccurrences(row.occurrence_dates);
  // These exact 2026 event identities share signed organizer corrections. A
  // stale persisted array must not bring the canceled night back.
  const id = String(row.event_id || row.id || row.slug || "").replace(/^event:/, "");
  const weatherIds = [id, row.slug, row.christmas_research_id];
  const weatherNights = weatherIds.some((x) => x === "frontyard-holiday-festival-2026" || x === "frontyard-holiday-festival-at-dr-phillips-center-2026")
    ? FRONTYARD_2026_NIGHTS
    : weatherIds.includes("lights-at-lake-eola-2026")
      ? EOLA_TREE_2026_NIGHTS
      : weatherIds.includes("dtolive-holidays-lake-eola-2026")
        ? (own || ["2026-12-18", "2026-12-19", "2026-12-20"]).filter((date) => date !== "2026-12-13")
        : null;
  if (weatherNights) return weatherNights.filter((date) =>
    (!ISO_DAY.test(String(row.start_date || "")) || date >= row.start_date) &&
    (!ISO_DAY.test(String(row.end_date || "")) || date <= row.end_date));

  if (own) return own;
  return verifiedRegistryDatesFor(row);
}

/**
 * The checked-in, source-cited day list for this row (registry by event_id,
 * then slug), bounded by its start/end, or null. No row-own dates: a caller
 * that holds a weaker list (a third-party schedule parse) uses this to let the
 * verified registry win (lib/christmasResearch.js merge, 2026-12-24).
 */
/**
 * True when a verified day list covers the run envelope but skips `night`.
 * A raw catalog row often has no occurrence_dates, so a Dec 5 to Jan 2
 * envelope would otherwise place Lights in Bloom on New Year's Eve.
 */
export function eventClosedOnNight(row, night) {
  if (!row || typeof night !== "string" || !ISO_DAY.test(night)) return false;
  const nights = occurrenceDatesFor(row);
  if (!Array.isArray(nights) || !nights.length) return false;
  const start = typeof row.start_date === "string" && ISO_DAY.test(row.start_date) ? row.start_date : null;
  const end = typeof row.end_date === "string" && ISO_DAY.test(row.end_date) ? row.end_date : start;
  if (start && night < start) return false;
  if (end && night > end) return false;
  return !nights.includes(night);
}

export function verifiedRegistryDatesFor(row) {
  if (!row) return null;
  const rawId = row.event_id || row.id;
  const normId = typeof rawId === "string" && rawId.startsWith("event:") ? rawId.slice(6) : rawId;
  const fromReg = REGISTRY_OCCURRENCES.get(normId)
    || (row.slug ? REGISTRY_BY_SLUG.get(row.slug) : null)
    || null;
  if (!fromReg) return null;
  const startRaw = row.start_date || row.startDate || null;
  const endRaw = row.end_date || row.endDate || null;
  const start = typeof startRaw === "string" && ISO_DAY.test(startRaw) ? startRaw : null;
  const end = typeof endRaw === "string" && ISO_DAY.test(endRaw) ? endRaw : null;
  if (!start && !end) return fromReg;
  const bounded = fromReg.filter((d) => (!start || d >= start) && (!end || d <= end));
  return bounded.length ? bounded : null;
}

function sameYearOccurrenceLabel(list) {
  const groups = [];
  for (const d of list) {
    const [, m, day] = d.split("-").map(Number);
    const last = groups[groups.length - 1];
    if (last && last.m === m) last.days.push(day);
    else groups.push({ m, days: [day] });
  }
  const parts = [];
  groups.forEach((g) => g.days.forEach((day, di) => parts.push(di === 0 ? `${MONTHS[g.m - 1]} ${day}` : String(day))));
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(", ") + " & " + parts[parts.length - 1];
}

/**
 * "Oct 10, 11, 24 & 25" / "Oct 31 & Nov 1" (same year), or
 * "Dec 20, 2026 & Feb 7, 2027" / "Dec 26 & 27, 2026; Jan 2, 2027" when a list
 * crosses New Year so later-year dates never inherit the opening year. Only for
 * short lists a reader can take in at a glance (max 6 days); longer lists
 * return null so the caller keeps its own range wording plus the schedule note.
 */
export function occurrenceDatesLabel(days) {
  const list = cleanOccurrences(days);
  if (!list || list.length > 6) return null;
  const byYear = [];
  for (const d of list) {
    const y = Number(d.slice(0, 4));
    const last = byYear[byYear.length - 1];
    if (last && last.y === y) last.days.push(d);
    else byYear.push({ y, days: [d] });
  }
  if (byYear.length === 1) return sameYearOccurrenceLabel(list);
  const yearParts = byYear.map((g) => `${sameYearOccurrenceLabel(g.days)}, ${g.y}`);
  if (yearParts.length === 2 && !yearParts.some((p) => p.includes("&"))) {
    return `${yearParts[0]} & ${yearParts[1]}`;
  }
  return yearParts.join("; ");
}

/**
 * The page's date wording: a verified recurring label (an open-run tour that
 * runs every night), else the exact days when known, else the range label.
 * Without the first rung a nightly tour's page read "Oct 8, 2026", as if it
 * ran once.
 */
export function eventDatesLabel(row, rangeLabel) {
  const recurring = row && typeof row.when_label === "string" ? row.when_label.trim() : "";
  if (recurring) return recurring;
  return occurrenceDatesLabel(occurrenceDatesFor(row)) || rangeLabel;
}
