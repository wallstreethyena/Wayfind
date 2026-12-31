// lib/festivalsHoliday.js: SERVER ONLY. The festival listings in the Christmas
// page's card shape (app/components/HolidayPage.js). Facts come from
// lib/festivals.js; this file only files and orders them.
import { FESTIVALS_PATH, FESTIVAL_LEADS, FESTIVAL_TYPES } from "./festivals.js";
import { holidayAreas, holidayEventRow, withHolidayPhotos } from "./holidayRows.js";
import { FLORIDA_AREA_CENTERS } from "./valentines.js";

const CENTERS = Object.freeze({ ...FLORIDA_AREA_CENTERS, "north-central": Object.freeze({ name: "Gainesville", lat: 29.6516, lng: -82.3248 }) });
const FREE = Object.freeze({ id: "free", label: "Free" });

export async function festivalsHoliday(model, { photoDeps } = {}) {
  const byId = new Map(model.curatedRows.map((row) => [row.event_id, row]));
  const rows = await withHolidayPhotos(model.ordered.map((card) => holidayEventRow(card, byId.get(card.id), {
    hubPath: FESTIVALS_PATH, chip: card.chip, types: card.types, tabs: card.months, today: model.today,
  })), { deps: photoDeps });
  const has = (id) => rows.some((row) => row.types.includes(id));
  // Top picks need a photo and a ticket button: the leads first, then the other big names.
  const big = new Set(model.all.filter((c) => c.big).map((c) => c.id));
  const ready = rows.filter((row) => row.cta?.href && row.photos[0]);
  const lead = ready.filter((row) => FESTIVAL_LEADS.includes(row.id));
  return {
    rows,
    picks: [...lead, ...ready.filter((row) => big.has(row.id) && !lead.includes(row)), ...ready.filter((row) => !big.has(row.id) && !lead.includes(row))].slice(0, 8),
    types: [...FESTIVAL_TYPES, FREE].filter((t) => has(t.id)).map(({ id, label }) => ({ id, label })),
    tabs: model.months.map(({ id, label }) => ({ id, label })),
    areas: holidayAreas(rows, model.regions, CENTERS),
  };
}

export const FESTIVALS_COPY = Object.freeze({
  all: "All festivals", allChoices: "All kinds of festivals", singular: "festival", plural: "festivals",
  kicker: "Festivals in Florida", sheetTitle: "Find your festival", done: "Show festivals",
  listLabel: "Florida festivals and fairs", stripLabel: "When to go", empty: "No festivals match this filter right now. Try another month or area.",
});
