// lib/halloweenHoliday.js: SERVER ONLY. The Halloween page's haunts and ghost
// tours in the Christmas page's card shape (app/components/HolidayPage.js).
// Facts come from lib/halloweenHauntVault.js and lib/halloweenTours.js; the
// order is theirs too (most reviewed first, never commission). Copy on this
// page is dash free.
import { FLORIDA_AREA_CENTERS } from "./valentines.js";
import { SPRING_BREAK_REGIONS, springBreakRegionForCity } from "./springBreak.js";
import { holidayAreas, illustrationFor } from "./holidayRows.js";

const HUB = "/halloween-in-florida";
const HAUNT_LOOKS = ["pumpkins", "kids-trick-or-treat-sunset"];
const areaOf = (place) => springBreakRegionForCity(place) || (/key west/i.test(place) ? "keys" : "elsewhere");

function hauntChip(row) {
  if (row.filters.includes("family")) return "Family friendly";
  if (row.scareLevel === "Extreme Scare") return "Extreme scares";
  return row.scareLevel || "Haunt";
}

function shapePhotos(photos) {
  return photos.filter((p) => p?.src).map((p) => ({ src: p.src, alt: p.alt, width: p.width, height: p.height, credit: p.credit || "", creditHref: ["google", "vault"].includes(p.source) ? p.authorUri || p.mapsUri || null : null }));
}

export function hauntRow(row, picks = [], names = new Map()) {
  const soldOut = row.bookable === false && /sold out/i.test(row.priceLabel);
  // Sold out is never a dead end: name the ones that still sell, as options.
  const others = soldOut ? (row.alternatives || []).map((id) => names.get(id)).filter(Boolean) : [];
  const figure = row.price?.kind === "from" ? String(row.priceLabel).match(/\$[\d,]+(?:\.\d+)?/)?.[0] : null;
  const price = soldOut ? { kind: "note", text: others.length ? "Sold out. Still on sale: " + others.join(", ") : "Sold out", soldOut: true }
    : figure ? { kind: "from", text: figure }
      : { kind: "note", text: row.price?.kind === "range" ? row.priceLabel : row.admissionNote || row.priceLabel };
  const photos = shapePhotos(row.photos || (row.photo ? [row.photo] : []));
  // A sold out haunt, or one whose button is its own Wayfind page, sells nothing here.
  const sells = !soldOut && row.cta?.href && row.cta.href !== row.eventHref && row.bookable !== false;
  return {
    id: row.id, name: row.name, chip: hauntChip(row), pitch: row.tip || null, when: row.timing, city: row.city, venue: null, price,
    photos: photos.length ? photos : [illustrationFor("", row.id, HAUNT_LOOKS)].filter(Boolean),
    placeholder: { label: "Halloween" },
    cta: sells ? { kind: row.cta.kind, href: row.cta.href, label: row.cta.label, via: row.cta.via } : null,
    eventHref: row.eventHref, sourceHref: null, shareHref: row.eventHref || HUB + "#haunt-" + row.id,
    isPlace: false, regionId: areaOf(row.city), lat: null, lng: null,
    tabs: ["haunts", ...(row.filters.includes("family") ? ["family"] : [])],
    types: [...row.filters, ...picks.filter((p) => (p.shortlistIds || []).includes(row.id)).map((p) => "pick-" + p.id)],
  };
}

export function tourRow(tour) {
  const event = tour.group === "event";
  return {
    id: tour.id, name: tour.name, chip: tour.formatLabel, when: [tour.duration, tour.ratingLabel].filter(Boolean).join(" · "), city: tour.place, venue: null,
    price: { kind: "from", text: "$" + Math.round(tour.fromPrice), unit: tour.priceUnit },
    photos: shapePhotos([{ credit: "Viator", ...tour.photo }]), placeholder: { label: "Ghost tour" },
    cta: { kind: "affiliate", href: tour.cta.href, label: tour.cta.label, via: tour.cta.via },
    eventHref: null, sourceHref: null, shareHref: HUB + "#tour-" + tour.id,
    isPlace: false, regionId: areaOf(tour.place), lat: null, lng: null,
    tabs: [event ? "haunts" : "tours", ...(event || tour.adultOnly ? [] : ["family"])],
    types: [event ? "local" : tour.kind === "pub_crawl" ? "pub-crawls" : tour.kind === "self_guided" ? "self-guided" : tour.kind === "private_group" ? "private" : "guided"],
  };
}

const TYPES = [
  { id: "major", label: "Major Scream Parks" }, { id: "local", label: "Local Haunted Trails" }, { id: "family", label: "Family Friendly" },
  { id: "guided", label: "Guided ghost tours" }, { id: "pub-crawls", label: "Haunted pub crawls" }, { id: "private", label: "Private ghost tours" }, { id: "self-guided", label: "Self guided" },
];
const TABS = [{ id: "haunts", label: "Haunted houses" }, { id: "tours", label: "Ghost tours" }, { id: "family", label: "Good for kids" }];

export function halloweenHoliday(model) {
  const tours = (model.tours || []).filter((t) => t.cta?.href);
  const events = (model.eventTours || []).filter((t) => t.cta?.href);
  const names = new Map(model.haunts.filter((h) => h.bookable !== false).map((h) => [h.id, h.name]));
  const rows = [...model.haunts.map((row) => hauntRow(row, model.picks, names)), ...events.map(tourRow), ...tours.map(tourRow)];
  const featured = new Set((model.featuredTours || []).map((t) => t.id));
  const has = (key, id) => rows.some((row) => row[key].includes(id));
  const sold = rows.filter((row) => row.cta?.kind === "affiliate" && row.photos[0]);
  return {
    rows,
    seasonOpen: model.haunts.length + events.length > 0,
    count: model.haunts.length + events.length,
    picks: [...sold.filter((row) => row.tabs.includes("haunts")), ...sold.filter((row) => featured.has(row.id))].slice(0, 8),
    types: [...TYPES, ...model.picks.map((p) => ({ id: "pick-" + p.id, label: p.label }))].filter((t) => has("types", t.id)),
    tabs: TABS.filter((t) => has("tabs", t.id)),
    areas: holidayAreas(rows, SPRING_BREAK_REGIONS, FLORIDA_AREA_CENTERS),
    ended: (model.eventTours || []).filter((t) => !t.cta?.href).map((t) => ({ id: t.id, name: t.name, place: t.place })),
  };
}

export const HALLOWEEN_COPY = Object.freeze({
  all: "All Halloween", allChoices: "All Halloween choices", singular: "plan", plural: "plans",
  kicker: "Halloween in Florida", sheetTitle: "Halloween, your way", done: "Show Halloween plans",
  listLabel: "Florida haunted houses and ghost tours", stripLabel: "What to do", empty: "No Halloween plans match this filter right now. Try another area.",
});
