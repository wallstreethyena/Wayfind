// lib/holidayRows.js: SERVER ONLY. Listing cards for the holiday pages built
// from the Christmas page (app/components/HolidayPage.js), and the photo rule
// they share.
//
// Photo rule (owner 2026-12-24, after a balloon picture showed up on a
// fireworks card and an arcade card): a card shows a photo of its own event
// or its exact venue, and nothing else.
//   1. a reviewed photo of the event itself, or of its exact venue;
//   2. the venue's stored photo, only when /api/photo can serve it for free
//      (lib/placePhotoServable.js); it never asks Google, so it never spends.
// With neither, the card shows the designed tile (its kind of outing, drawn,
// never a photograph). No "Illustrative photo", no city "Area photo", no
// stock picture of that kind of outing: a stand in reads as the real place.
// Locked by scripts/check-no-stand-in-photos.mjs.
//
// Nothing here invents a date, price or place. Order is never commission.
import { addDays } from "./eventSafety.js";
import { eventCta, eventPrice, springBreakOwnShots } from "./springBreakCategories.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { reminderFactsFor } from "./eventReminderFacts.js";
import { exactFloridaPin } from "./newYearsEveNear.js";
import { uncreditedPlacePhotoId, withoutUnservablePlacePhotos } from "./placePhotoServable.js";
import { safeUrl } from "./links.js";
import { officialEventPhoto, officialEventVenuePhoto, officialPlacePhoto } from "./seasonOfficialPhotos.js";

function venuePhoto(row) {
  const src = String(row?.hero_image || "");
  if (!/^\/api\/photo\?(?:place|ref)=/.test(src)) return null;
  return { src: src.includes("nospend=1") ? src : src + "&nospend=1", alt: "Photo of " + (row.venue || row.event_name), credit: "Photo from Google Maps", context: "venue" };
}

/** The days a card can honestly be filed under: its confirmed dates, or every day of a short run. */
export function confirmedDays(row, from, to) {
  if (!row?.start_date) return [];
  const listed = occurrenceDatesFor(row);
  if (listed) return listed.filter((d) => d >= from && d <= to);
  const end = row.end_date || row.start_date;
  const days = [];
  for (let day = row.start_date; day <= end && days.length <= 11; day = addDays(day, 1)) days.push(day);
  // A run of weeks does not say which nights it plays, so it is filed under none.
  if (days.length > 11 || (days.length > 1 && row.select_nights === true)) return [];
  return days.filter((d) => d >= from && d <= to);
}

/** One listing card from a season model card (lib/valentines.js, lib/springBreak.js) and its curated row. */
export function holidayEventRow(card, row, { hubPath, chip, types = [], tabs = [], today }) {
  // "Wayfind pick · Park tickets at Undercover Tourist" is a line, not a button:
  // the seller goes under the button, as on the Christmas cards.
  const found = eventCta(card.ticket);
  const long = found && /([^·]*tickets) at ([^·↗]+)/i.exec(found.label);
  const cta = long ? { ...found, label: "Get tickets ↗", via: `${long[1].trim()} at ${long[2].trim()}` } : found;
  const pin = row ? exactFloridaPin({ ...row, id: card.id }) : null;
  const own = springBreakOwnShots(card, row);
  // Then the organizer's or the exact venue's own website photo, with credit.
  const next = officialEventPhoto(card.id) || officialEventVenuePhoto(card.id) || officialPlacePhoto(row?.place_id || uncreditedPlacePhotoId(row?.hero_image)) || venuePhoto(row);
  let remind = null;
  try { remind = row && card.detailHref ? reminderFactsFor({ ...row, name: row.event_name }, { href: card.detailHref, today }) || null : null; } catch { remind = null; }
  const seller = cta && /feverup\.com|fever\.pxf\.io/.test(cta.href) ? "Tickets at Fever" : cta?.via;
  const official = safeUrl(card.officialHref);
  return {
    id: card.id, name: card.name, chip, when: card.when, city: card.city, venue: card.venue,
    price: eventPrice(card.price) || (cta ? { kind: "note", text: "See price on the ticket page" } : null),
    photos: own.length ? own : [next].filter(Boolean),
    placeholder: { label: chip },
    cta: cta ? { ...cta, via: seller } : null,
    eventHref: card.detailHref,
    sourceHref: official?.startsWith("https://") ? official : null,
    shareHref: card.detailHref || hubPath,
    isPlace: false, isFree: card.price === "Free",
    regionId: card.region || "elsewhere",
    types: card.price === "Free" ? [...types, "free"] : types, tabs,
    lat: pin ? pin.lat : null, lng: pin ? pin.lng : null,
    ...(remind ? { remind } : {}),
  };
}

/**
 * Settle every card's photo: drop a venue photo the route cannot serve for
 * free. A card left with no photo shows the designed tile, never a stand in.
 * A slow photo store never holds the page: past the budget a card that was
 * not checked shows the tile too.
 */
export async function withHolidayPhotos(rows, { budgetMs = 4000, deps } = {}) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), budgetMs); });
  const settled = await Promise.all(rows.map(async (row) => {
    const kept = await Promise.race([withoutUnservablePlacePhotos(row.photos, deps).catch(() => null), late]);
    return { ...row, photos: kept?.length ? kept : [] };
  }));
  clearTimeout(timer);
  return settled;
}

/** Areas for the filter, with how many cards each holds. */
export function holidayAreas(rows, regions, centers) {
  const counts = new Map();
  for (const row of rows) counts.set(row.regionId, (counts.get(row.regionId) || 0) + 1);
  const areas = regions.filter((r) => counts.get(r.id)).map((r) => ({ id: r.id, label: r.label, count: counts.get(r.id), lat: centers[r.id]?.lat ?? null, lng: centers[r.id]?.lng ?? null }));
  if (counts.get("elsewhere")) areas.push({ id: "elsewhere", label: "Elsewhere in Florida", count: counts.get("elsewhere"), lat: null, lng: null });
  return areas;
}

/** Take one from each list in turn, so the first screen shows the range of the page. */
export function interleave(...lists) {
  const out = [];
  for (let i = 0; lists.some((l) => i < l.length); i += 1) for (const list of lists) if (i < list.length) out.push(list[i]);
  return out;
}
