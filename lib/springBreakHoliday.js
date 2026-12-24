// lib/springBreakHoliday.js: SERVER ONLY. The Spring Break pages' picks in the
// Christmas page's card shape (app/components/HolidayPage.js). The owner's
// twelve categories (lib/springBreakCategories.js) are the Filters choices.
import { FLORIDA_AREA_CENTERS } from "./valentines.js";
import { SPRING_BREAK_HUB_PATH, SPRING_BREAK_TO, springBreakRegionForCity } from "./springBreak.js";
import { SB_SECTIONS, eventChip, inEventSection, springBreakPlaceRows } from "./springBreakCategories.js";
import { confirmedDays, holidayAreas, holidayEventRow, interleave, withHolidayPhotos } from "./holidayRows.js";

const PERIODS = Object.freeze([
  { id: "early-march", label: "Mar 1 to 14", from: "2027-03-01", to: "2027-03-14" },
  { id: "late-march", label: "Mar 15 to 31", from: "2027-03-15", to: "2027-03-31" },
  { id: "april", label: "Apr 1 to 11", from: "2027-04-01", to: SPRING_BREAK_TO },
]);
export const SPRING_BREAK_TYPES = Object.freeze([
  ...SB_SECTIONS.filter((s) => !s.stay).map((s) => ({ id: s.id, label: s.title })),
  { id: "more-events", label: "More March and April events" },
  { id: "free", label: "Free" },
]);
const LOOKS = ["gulf-swimmers-white-sand-aerial", "family-beach-chairs-palm", "resort-pool-palms-sea", "beach"];
// The towns the ten areas (lib/springBreak.js) do not list by name.
const PLACE_AREAS = Object.freeze({ "Weeki Wachee": "tampa-bay", "Crystal River": "tampa-bay", Kenansville: "orlando", "Orange City": "space-coast-daytona", "Big Pine Key": "keys", Apopka: "orlando", "Merritt Island": "space-coast-daytona", Titusville: "space-coast-daytona" });

export async function springBreakHoliday(model, curatedRows, { regionId = null, photoDeps } = {}) {
  const byId = new Map(curatedRows.map((row) => [row.event_id, row]));
  const eventRow = (card) => {
    const section = SB_SECTIONS.find((s) => s.events && inEventSection(s.id, card));
    const row = byId.get(card.id);
    return holidayEventRow(card, row, {
      hubPath: SPRING_BREAK_HUB_PATH, chip: section ? eventChip(section.id, card, row) : /sport/i.test(row?.category || "") ? "Sports" : /music/i.test(row?.category || "") ? "Live music" : "Spring event",
      types: [section ? section.id : "more-events"], today: model.today, fallback: LOOKS,
      tabs: PERIODS.filter((p) => confirmedDays(row, p.from, p.to).length).map((p) => p.id),
    });
  };
  const inArea = (row) => !regionId || row.regionId === regionId;
  const events = model.all.map(eventRow).filter(inArea);
  const lists = SB_SECTIONS.filter((s) => !s.stay).map((section) => (section.events
    ? events.filter((row) => row.types.includes(section.id))
    : springBreakPlaceRows(section.id, { today: model.today }).map((row) => ({
      ...row, types: [section.id], tabs: [], lat: null, lng: null,
      regionId: PLACE_AREAS[row.city] || springBreakRegionForCity(row.city) || "elsewhere",
    })).filter(inArea)));
  const rows = await withHolidayPhotos([...interleave(...lists), ...events.filter((row) => row.types.includes("more-events"))], { deps: photoDeps });
  const has = (key, id) => rows.some((row) => row[key].includes(id));
  return {
    rows,
    types: SPRING_BREAK_TYPES.filter((t) => has("types", t.id)),
    tabs: PERIODS.filter((p) => has("tabs", p.id)).map(({ id, label }) => ({ id, label })),
    areas: holidayAreas(rows, model.regions, FLORIDA_AREA_CENTERS),
  };
}

export const SPRING_BREAK_COPY = Object.freeze({
  all: "All spring break", allChoices: "All spring break choices", singular: "plan", plural: "plans",
  kicker: "Spring break in Florida", sheetTitle: "Spring break, your way", done: "Show spring break plans",
  listLabel: "Florida spring break plans", stripLabel: "When to go", empty: "No spring break plans match this filter right now. Try other dates or another area.",
});
