// lib/holidayRows.js: SERVER ONLY. Listing cards for the holiday pages built
// from the Christmas page (app/components/HolidayPage.js), and the photo rule
// they share.
//
// Every card shows a photo (owner 2026-12-24: "no photos"). In order:
//   1. a reviewed photo of the event itself, or of its exact venue;
//   2. the venue's stored photo, only when /api/photo can serve it for free
//      (lib/placePhotoServable.js); it never asks Google, so it never spends;
//   3. a licensed photo of the event's own city, labelled "Area photo";
//   4. a licensed picture of that kind of outing, labelled "Illustrative photo".
// The label is on the card, so a stand in never passes for the real place.
//
// Nothing here invents a date, price or place. Order is never commission.
import { addDays } from "./eventSafety.js";
import { AREA_PHOTOS, eventCta, eventPrice, licensedPhoto, springBreakOwnShots } from "./springBreakCategories.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { reminderFactsFor } from "./eventReminderFacts.js";
import { exactFloridaPin } from "./newYearsEveNear.js";
import { withoutUnservablePlacePhotos } from "./placePhotoServable.js";
import { safeUrl } from "./links.js";

const guide = (slug, name) => ({ kind: "guide", slug, name });
const context = (key) => ({ kind: "context", key });
const AREAS = Object.freeze({
  ...AREA_PHOTOS,
  sarasota: guide("sarasota-half-price-dining", "Clipp half-price certificates"),
  "siesta key": guide("things-to-do-in-sarasota-florida", "Siesta Key"),
  bradenton: guide("things-to-do-in-bradenton-florida", "Bradenton Riverwalk"),
  venice: context("venice-pier-dusk-context"),
  naples: context("naples-pier-sunset"),
  "winter park": guide("winter-park-scenic-boat-tour", "Make it a Winter Park day"),
  "mount dora": guide("things-to-do-orlando-not-theme-parks", "Day-trip to Mount Dora"),
  "coral gables": guide("things-to-do-miami-summer-2026", "The Coral Gables restaurant boom"),
  "plant city": guide("plant-city-christmas-2026", "Plant City Christmas Parade"),
  "panama city beach": guide("things-to-do-panama-city-beach-summer-2026", "The 27 miles of sugar-white beach"),
});

const normCity = (c) => String(c || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
const areaPhoto = (city) => {
  const ref = AREAS[normCity(city)];
  return ref ? licensedPhoto(ref, "area") : null;
};

// What each kind of outing looks like, first match wins. Several pictures per
// kind, so a page never repeats one image down the list.
const LOOKS = [
  [/strawberr/i, ["strawberry-baskets-field"]],
  [/seafood|shrimp|oyster|mullet/i, ["grilled-seafood-platter", "fried-seafood-basket", "oysters-on-ice-lemon"]],
  [/\bwine|bourbon|spirits|tequila/i, ["sunset-wine-on-dock", "friends-cocktails-rooftop"]],
  [/beer|brew/i, ["craft-beer-flight-paddle"]],
  [/taco/i, ["taco-spread-overhead", "fish-tacos-platter"]],
  [/cuban sandwich/i, ["cuban-sandwiches-board"]],
  [/\bbbq|barbecue/i, ["bbq-tray-brisket-ribs"]],
  [/food|taste of|dining|sausage/i, ["food-truck-window-golden-hour", "dining", "taco-spread-overhead"]],
  [/pumpkin|harvest|corn maze|farm/i, ["family-pumpkin-wagon", "pumpkins"]],
  [/oktoberfest|toberfest/i, ["craft-beer-flight-paddle"]],
  [/halloween|trick.or.treat|haunt|spook/i, ["kids-trick-or-treat-sunset", "pumpkins"]],
  [/\bart\b|\barts\b|fine art|gallery|exhibit|museum|immersive/i, ["visitors-art-gallery", "art-gallery-visitors"]],
  [/candlelight|jazz|concert|music|symphony|songwriter|tribute/i, ["outdoor-concert-lawn", "amphitheatre-context"]],
  [/baseball|spring training/i, ["baseball-infield-palms"]],
  [/market|flea|craft/i, ["farmers-market-vegetable-stall", "retail"]],
  [/boat/i, ["sunset-catamaran-cruise", "resort-pool-palms-sea"]],
  [/run\b|race|5k|marathon/i, ["beach", "gulf-swimmers-white-sand-aerial"]],
];
const hash = (s) => [...String(s)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

export function illustrationFor(text, id, fallback) {
  const keys = (LOOKS.find(([rx]) => rx.test(text)) || [null, fallback])[1];
  for (let i = 0; i < keys.length; i += 1) {
    const photo = licensedPhoto(context(keys[(hash(id) + i) % keys.length]), "illustration");
    if (photo) return photo;
  }
  return null;
}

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
export function holidayEventRow(card, row, { hubPath, chip, types = [], tabs = [], today, fallback }) {
  // "Wayfind pick · Park tickets at Undercover Tourist" is a line, not a button:
  // the seller goes under the button, as on the Christmas cards.
  const found = eventCta(card.ticket);
  const long = found && /([^·]*tickets) at ([^·↗]+)/i.exec(found.label);
  const cta = long ? { ...found, label: "Get tickets ↗", via: `${long[1].trim()} at ${long[2].trim()}` } : found;
  const pin = row ? exactFloridaPin({ ...row, id: card.id }) : null;
  const own = springBreakOwnShots(card, row);
  const words = [card.name, row?.subcategory, row?.category].filter(Boolean).join(" ").replace(/-/g, " ");
  const stands = own.length ? [] : [areaPhoto(card.city), illustrationFor(words, card.id, fallback)].filter(Boolean);
  let remind = null;
  try { remind = row && card.detailHref ? reminderFactsFor({ ...row, name: row.event_name }, { href: card.detailHref, today }) || null : null; } catch { remind = null; }
  const seller = cta && /feverup\.com|fever\.pxf\.io/.test(cta.href) ? "Tickets at Fever" : cta?.via;
  const official = safeUrl(card.officialHref);
  return {
    id: card.id, name: card.name, chip, when: card.when, city: card.city, venue: card.venue,
    price: eventPrice(card.price) || (cta ? { kind: "note", text: "See price on the ticket page" } : null),
    photos: own.length ? own : [venuePhoto(row)].filter(Boolean),
    standIns: stands,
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
 * free, then use the labelled stand in. A slow photo store never holds the
 * page: past the budget the cards that were not checked keep their stand in.
 */
export async function withHolidayPhotos(rows, { budgetMs = 4000, deps } = {}) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), budgetMs); });
  const settled = await Promise.all(rows.map(async ({ standIns = [], ...row }) => {
    const kept = await Promise.race([withoutUnservablePlacePhotos(row.photos, deps).catch(() => null), late]);
    if (kept?.length) return { ...row, photos: kept, ...(standIns[0] && kept.every((p) => p.src.startsWith("/api/photo?")) ? { standIn: standIns[0] } : {}) };
    return { ...row, photos: standIns.slice(0, 1) };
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
