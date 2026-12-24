// lib/fallHoliday.js: SERVER ONLY. The Fall page's picks in the Christmas
// page's card shape (app/components/HolidayPage.js).
//   dates    fall themed events with confirmed dates in the coming season
//   book     outings that run all year and can be booked today
//   past     last season's farms and festivals (lib/floridaFallGuide2026.js),
//            shown as ended. A new date is never guessed from an old one.
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { siteTodayStr } from "./siteTime.js";
import { dateRangeLabel, eventDetailTicketAction, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { isFallThemedEvent } from "./fallTheme.js";
import { FLORIDA_FALL_GUIDE_EVENTS_2026, fallGuideEventHref } from "./floridaFallGuide2026.js";
import { FLORIDA_AREA_CENTERS } from "./valentines.js";
import { SPRING_BREAK_REGIONS, springBreakRegionForCity } from "./springBreak.js";
import { springBreakPlaceRows } from "./springBreakCategories.js";
import { holidayAreas, holidayEventRow, illustrationFor, interleave, withHolidayPhotos } from "./holidayRows.js";

export const FALL_HUB_PATH = "/fall-in-florida";
export const FALL_SURFACE = "fall_hub";
const LOOKS = ["family-pumpkin-wagon", "pumpkins", "cypress-autumn-context"];
const readCurated = cachedCuratedEventList("fallHubEvents", ["fall-hub-curated-v1"]);
const areaOf = (city) => springBreakRegionForCity(city) || ({ "Crystal River": "tampa-bay", "Weeki Wachee": "tampa-bay", Kenansville: "orlando", "Orange City": "space-coast-daytona", Apopka: "orlando", Titusville: "space-coast-daytona" })[city] || "elsewhere";

/** The season the page is about: this year's until November 30, then next year's. */
export function fallSeason(today) {
  const year = Number(today.slice(0, 4)) + (today > today.slice(0, 4) + "-11-30" ? 1 : 0);
  return { year, from: `${year}-09-01`, to: `${year}-11-30` };
}

const kindOf = (text) => (/pumpkin|farm|corn maze|harvest|hayride/i.test(text) ? "farms" : /food|wine|oktober|toberfest|beer|taste|seafood|menu|pig jig|stone crab/i.test(text) ? "food" : "festivals");
// Real farm days and festivals only: a seasonal menu or a themed bar is not one.
const SEASONAL = /pumpkin|corn maze|farm|harvest (?:days|fest)|fall fest|toberfest|festival|\bfair\b|pig jig/i;
const CHIP = { farms: "Farm day", food: "Food and drink", festivals: "Festival" };

function datedRow(row, today) {
  const ticket = eventDetailTicketAction(row, { surface: FALL_SURFACE, today });
  const kind = kindOf([row.event_name, row.subcategory, ...(row.tags || [])].join(" "));
  const free = row.is_free === true;
  return holidayEventRow({
    id: row.event_id, name: row.event_name, city: row.city, venue: row.venue || null, region: springBreakRegionForCity(row.city), when: dateRangeLabel(row),
    price: free ? "Free" : Number(row.price_min) > 0 ? "From $" + Number(row.price_min) : null,
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null, officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow" } : null,
  }, row, { hubPath: FALL_HUB_PATH, chip: CHIP[kind], types: [kind], tabs: ["dates"], today, fallback: LOOKS });
}

function pastRow(event) {
  const kind = event.guide_kind === "farms" || event.guide_kind === "food" ? event.guide_kind : kindOf(event.event_name);
  const href = fallGuideEventHref(event);
  const internal = href?.startsWith("/");
  return {
    id: "past-" + event.event_id, name: event.event_name, chip: CHIP[kind], when: `${event.start_date.slice(0, 4)} dates have ended`, city: event.city, venue: null,
    price: { kind: "note", text: "New dates are not posted here yet" },
    photos: [illustrationFor(event.event_name, event.event_id, LOOKS)].filter(Boolean), placeholder: { label: CHIP[kind] },
    cta: null, eventHref: internal ? href : null, pageLabel: "See last season", sourceHref: internal ? null : href, shareHref: href || FALL_HUB_PATH,
    isPlace: true, regionId: areaOf(event.city), types: [kind], tabs: ["past"], lat: null, lng: null,
  };
}

export async function fallHoliday({ today = siteTodayStr(), rows: given = null, photoDeps } = {}) {
  const curated = given || await readCurated();
  const season = fallSeason(today);
  const dated = (curated || []).filter((row) => row && isFallThemedEvent(row) && isEligible(row) && isFloridaEvent(row)
    && row.start_date <= season.to && (row.end_date || row.start_date) >= season.from).map((row) => datedRow(row, today));
  const outings = interleave(...["wildlife", "springs", "kayaking", "boat-trips"].map((section) => springBreakPlaceRows(section, {
    today, hubPath: FALL_HUB_PATH, toursSurface: "fall_tours", staySurface: "fall_stay", contentPrefix: "fall:",
  }))).map((row) => ({ ...row, regionId: areaOf(row.city), types: ["outdoors"], tabs: ["book"], lat: null, lng: null }));
  const seen = new Set(dated.map((row) => row.name.toLowerCase()));
  const past = FLORIDA_FALL_GUIDE_EVENTS_2026.filter((e) => e.end_date && e.end_date < today && fallGuideEventHref(e)
    && SEASONAL.test(e.event_name) && !/halloween|haunt|horror|boo\b|spook|nightmare|menu|pottery|coconut club/i.test(e.event_name) && !seen.has(e.event_name.toLowerCase())).map(pastRow);
  const rows = await withHolidayPhotos([...dated, ...outings, ...past], { deps: photoDeps });
  const has = (key, id) => rows.some((row) => row[key].includes(id));
  return {
    rows, season, dated: dated.length,
    picks: outings.filter((row) => row.cta?.kind === "affiliate" && row.photos[0]).slice(0, 8),
    types: [{ id: "farms", label: "Pumpkin patches and farms" }, { id: "festivals", label: "Fall festivals" }, { id: "food", label: "Fall food and drink" }, { id: "outdoors", label: "Springs, boats and wildlife" }, { id: "free", label: "Free" }].filter((t) => has("types", t.id)),
    tabs: [{ id: "dates", label: `Fall ${season.year} dates` }, { id: "book", label: "Book now" }, { id: "past", label: "Last season" }].filter((t) => has("tabs", t.id)),
    areas: holidayAreas(rows, SPRING_BREAK_REGIONS, FLORIDA_AREA_CENTERS),
  };
}

export const FALL_COPY = Object.freeze({
  all: "All fall", allChoices: "All fall choices", singular: "plan", plural: "plans",
  kicker: "Fall in Florida", sheetTitle: "Fall, your way", done: "Show fall plans",
  listLabel: "Florida fall plans", stripLabel: "What to do", empty: "No fall plans match this filter right now. Try another area.",
});
