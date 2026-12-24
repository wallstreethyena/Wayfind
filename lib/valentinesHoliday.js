// lib/valentinesHoliday.js: SERVER ONLY. The Valentine's pages' picks in the
// Christmas page's card shape (app/components/HolidayPage.js). Facts come from
// lib/valentines.js; this file only files and orders them.
import { FLORIDA_AREA_CENTERS, VALENTINES_FROM, VALENTINES_HUB_PATH, VALENTINES_TO } from "./valentines.js";
import { confirmedDays, holidayAreas, holidayEventRow, illustrationFor, interleave, withHolidayPhotos } from "./holidayRows.js";

export const VALENTINES_TYPES = Object.freeze([
  { id: "dates", label: "Cruises and date ideas" },
  { id: "dinner", label: "Romantic dinner" },
  { id: "music", label: "Concerts and shows" },
  { id: "festivals", label: "Festivals and fairs" },
  { id: "free", label: "Free" },
]);
export const VALENTINES_TABS = Object.freeze([
  { id: "2027-02-12", label: "Fri, Feb 12" },
  { id: "2027-02-13", label: "Sat, Feb 13" },
  { id: "2027-02-14", label: "Valentine's Day" },
  { id: "2027-02-15", label: "Presidents Day" },
]);
const ROMANTIC = /valentine|romantic|love songs|jane austen|rom.?com/i;
const LOOKS = ["romantic-dinner-string-lights", "couple-sunset-beach-walk", "sunset-wine-on-dock"];
const DINNER_LOOKS = ["valentines-candlelit-table", "sunset-dinner-table-for-two", "roses-wine-couple-dinner", "pasta-dinner-candlelit", "steak-red-wine-dinner", "dinner"];

function experienceRow(x) {
  const facts = [x.duration, x.rating && x.reviews ? `${x.rating.toFixed(1)} ★ (${x.reviews.toLocaleString("en-US")})` : null];
  return {
    id: x.id, name: x.name, chip: "Date idea", pitch: x.pitch, when: facts.filter(Boolean).join(" · "), city: x.place, venue: null,
    price: { kind: "from", text: x.price.replace(/^From /, "") },
    photos: x.image ? [{ ...x.image, credit: "Viator" }] : [], standIns: [illustrationFor("", x.id, LOOKS)].filter(Boolean),
    placeholder: { label: "Date idea" },
    cta: { kind: "affiliate", href: x.href, label: x.cta, via: "Tour tickets at Viator" },
    eventHref: null, sourceHref: null, shareHref: VALENTINES_HUB_PATH + "#hp-" + x.id,
    isPlace: false, regionId: x.region, types: ["dates"], tabs: [], lat: null, lng: null,
  };
}

function dinnerRow(r) {
  const score = r.score == null ? null : `Wayfind Score ${r.score.toFixed(1)}`;
  return {
    id: r.id, name: r.name, chip: r.type, pitch: r.pitch, when: "Dinner for two", city: r.town, venue: null,
    price: { kind: "note", text: [score, r.price].filter(Boolean).join(" · ") },
    photos: [{ src: r.photo, alt: "Photo of " + r.name, credit: "Photo from Google Maps" }],
    standIns: [illustrationFor("", r.id, DINNER_LOOKS)].filter(Boolean),
    placeholder: { label: r.type }, cta: null, eventHref: r.href, pageLabel: "See the restaurant", sourceHref: null, shareHref: r.href,
    isPlace: true, regionId: r.region, types: ["dinner"], tabs: [], lat: null, lng: null,
  };
}

function eventRow(card, row, today) {
  const kind = `${row?.category || ""} ${row?.subcategory || ""}`;
  const show = /music|concert|jazz|comedy|theater|theatre|dance|ballet/i.test(kind);
  const chip = ROMANTIC.test(card.name) ? "Valentine's" : show ? (/comedy/i.test(kind) ? "Comedy" : /music|concert|jazz/i.test(kind) ? "Live music" : "Show") : /sport/i.test(kind) ? "Sports" : /food/i.test(kind) ? "Food and drink" : /art/i.test(kind) ? "Arts" : "Festival";
  return holidayEventRow(card, row, {
    hubPath: VALENTINES_HUB_PATH, chip, today, fallback: LOOKS,
    types: [show ? "music" : "festivals"], tabs: confirmedDays(row, VALENTINES_FROM, VALENTINES_TO),
  });
}

/** Rows best first: date ideas, Valentine's own events and dinner in turn, then the weekend, then longer runs. */
export async function valentinesHoliday(model, curatedRows, { regionId = null, photoDeps } = {}) {
  const byId = new Map(curatedRows.map((row) => [row.event_id, row]));
  const inArea = (item) => !regionId || item.region === regionId;
  const popular = [...model.experiences].filter(inArea).sort((a, b) => b.reviews - a.reviews);
  const lead = model.topPicks.filter(inArea);
  const experiences = [...lead, ...popular.filter((x) => !lead.includes(x))].map(experienceRow);
  const dinner = model.regions.filter((r) => !regionId || r.id === regionId).flatMap((r) => r.restaurants).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.reviews - a.reviews).map(dinnerRow);
  const events = model.events.filter(inArea).map((card) => ({ card, row: eventRow(card, byId.get(card.id), model.today) }));
  // Named for the day and on that weekend first; a long run that does not say its nights waits.
  const romantic = events.filter((e) => ROMANTIC.test(e.card.name) && e.row.tabs.length)
    .sort((a, b) => /valentine/i.test(b.card.name) - /valentine/i.test(a.card.name));
  const others = events.filter((e) => !romantic.includes(e));
  const weekend = others.filter((e) => e.row.tabs.length);
  const ordered = [...interleave(experiences, romantic.map((e) => e.row), dinner), ...weekend.map((e) => e.row), ...others.filter((e) => !weekend.includes(e)).map((e) => e.row)];
  const rows = await withHolidayPhotos(ordered, { deps: photoDeps });
  const has = (key, id) => rows.some((row) => row[key].includes(id));
  return {
    rows,
    picks: rows.filter((row) => row.cta?.kind === "affiliate" && row.photos[0] && row.types.includes("dates")).slice(0, 8),
    types: VALENTINES_TYPES.filter((t) => has("types", t.id)),
    tabs: VALENTINES_TABS.filter((t) => has("tabs", t.id)),
    areas: holidayAreas(rows, model.regions, FLORIDA_AREA_CENTERS),
  };
}

export const VALENTINES_COPY = Object.freeze({
  all: "All Valentine's", allChoices: "All Valentine's choices", singular: "Valentine's plan", plural: "Valentine's plans",
  kicker: "Valentine's Day in Florida", sheetTitle: "Valentine's, your way", done: "Show Valentine's plans",
  listLabel: "Florida Valentine's Day plans", stripLabel: "When to go", empty: "No Valentine's plans match this filter right now. Try another day or area.",
});
