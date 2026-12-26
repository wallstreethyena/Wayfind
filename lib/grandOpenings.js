// lib/grandOpenings.js: the Grand Openings collection (owner 2026-12-10).
//
// "The communities love to know things that are going to be opening soon."
// One poster on the home track, one card per place, one story page per place.
// A place is here for one of two reasons only:
//   open         it opened in roughly the last few months
//   coming_soon  it is publicly announced and not open yet
//
// LAWS (locked by scripts/test-grand-openings.mjs):
//   1. Nothing is invented. Every entry carries at least one source link that
//      states the opening. A fact nobody published (a date, a ribbon cutting,
//      an address) is null and the page simply leaves that line out.
//   2. The data never goes stale on its own. A "coming soon" place flips to
//      "open" on its exact published date, a place with only a rough window
//      stops being shown once that window has clearly passed without a fresh
//      check, and a "just opened" place leaves the collection after
//      JUST_OPENED_DAYS. No yearly code edit.
//   3. No photo we do not hold rights to. A card with no licensed photo shows
//      the chalkboard tile (drawn in code), never a picture from a news site.
//   4. City coordinates are for "near you" ordering only. They are the town's
//      centre, never drawn as a pin for the business.
//
// Pure and client-safe: no I/O, no Date.now(). Callers pass "today"
// (lib/siteTime.siteTodayStr(), US Eastern).
import { GRAND_OPENINGS_DATA, GRAND_OPENINGS_VERIFIED } from "./grandOpeningsData.js";
import { ownedPlacePhotoSrc } from "./placePhoto.js";
import { optimizeLocalPhotoSrc } from "./startImageUrl.js";

export const GRAND_OPENINGS_PATH = "/grand-openings";
export const GRAND_OPENINGS_UPDATED = GRAND_OPENINGS_VERIFIED;
/** A place stays under "Just opened" this many days after its opening day. */
export const JUST_OPENED_DAYS = 120;
/** A rough window ("early 2027") is trusted this many days past its last day. */
export const SOON_GRACE_DAYS = 45;

export const OPENING_CATEGORIES = Object.freeze({
  restaurant: { label: "Restaurant", icon: "🍽️", tint: "#7C2D12" },
  cafe: { label: "Café", icon: "☕", tint: "#713F12" },
  bar: { label: "Bar", icon: "🍸", tint: "#581C87" },
  grocery: { label: "Grocery", icon: "🛒", tint: "#14532D" },
  retail: { label: "Shopping", icon: "🛍️", tint: "#831843" },
  big_box: { label: "Big store", icon: "🏬", tint: "#1E3A8A" },
  convenience: { label: "Gas and convenience", icon: "⛽", tint: "#7F1D1D" },
  attraction: { label: "Attraction", icon: "🎡", tint: "#155E75" },
  entertainment: { label: "Entertainment", icon: "🎟️", tint: "#4C1D95" },
  hotel: { label: "Hotel", icon: "🏨", tint: "#134E4A" },
  fitness: { label: "Fitness", icon: "💪", tint: "#3F6212" },
  health: { label: "Health care", icon: "🏥", tint: "#0C4A6E" },
  other: { label: "New in town", icon: "✨", tint: "#374151" },
});

export const OPENING_AREAS = Object.freeze({
  manatee: "Bradenton and Manatee",
  sarasota: "Sarasota and Venice",
  tampa: "Tampa and Pasco",
  pinellas: "St. Pete and Clearwater",
  orlando: "Orlando",
  swfl: "Fort Myers and Naples",
});

const DAY_MS = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const dayNum = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) / DAY_MS;

/** "2026-11-14" -> "Nov 14" (or "Nov 14, 2027" when the year differs from today). */
export function shortDay(day, today = "") {
  if (!isDay(day)) return "";
  const text = MONTHS[Number(day.slice(5, 7)) - 1] + " " + Number(day.slice(8, 10));
  return isDay(today) && today.slice(0, 4) !== day.slice(0, 4) ? text + ", " + day.slice(0, 4) : text;
}
export function longDay(day) {
  if (!isDay(day)) return "";
  return MONTHS_LONG[Number(day.slice(5, 7)) - 1] + " " + Number(day.slice(8, 10)) + ", " + day.slice(0, 4);
}

/**
 * Where an entry stands today: "open" | "soon" | null (null = not shown).
 * `opensOn` is an exact published day. `soonUntil` is the last day of a rough
 * published window ("early 2027" -> 2027-03-31).
 */
export function openingState(entry, today) {
  if (!entry || !isDay(today)) return null;
  const t = dayNum(today);
  if (entry.status === "open" || (isDay(entry.opensOn) && entry.opensOn <= today)) {
    const since = isDay(entry.openedOn) ? entry.openedOn : isDay(entry.opensOn) ? entry.opensOn : null;
    if (!since) return null;
    return t - dayNum(since) <= JUST_OPENED_DAYS ? "open" : null;
  }
  if (entry.status !== "coming_soon") return null;
  if (isDay(entry.soonUntil) && t - dayNum(entry.soonUntil) > SOON_GRACE_DAYS) return null;
  return "soon";
}

/** The day an open entry opened (its opening day, or its exact published day). */
export function openedDay(entry) {
  return isDay(entry.openedOn) ? entry.openedOn : isDay(entry.opensOn) ? entry.opensOn : null;
}

/** "Opened today" / "Open 3 weeks" / "Open 2 months": how long it has been open. */
export function openSinceLine(entry, today) {
  // Only a rough time is published ("mid November"): no day count is claimed.
  if (entry && entry.openedText) return "";
  const day = openedDay(entry);
  if (!day || !isDay(today)) return "";
  const days = dayNum(today) - dayNum(day);
  if (days < 0) return "";
  if (days === 0) return "Opened today";
  if (days === 1) return "Opened yesterday";
  if (days < 14) return "Open " + days + " days";
  if (days < 60) return "Open " + Math.floor(days / 7) + " weeks";
  return "Open " + Math.floor(days / 30) + " months";
}

/** "Opened ..." in full words: the exact day, or the published rough time. */
export function openedLong(entry) {
  if (entry && entry.openedText) return entry.openedText;
  return longDay(openedDay(entry));
}
/** The same for the small corner badge ("Nov 21", "Mid Nov", "by Dec 23"). */
// "by December 23, 2026" (2026-12-26): a dated report says the place is open but
// gives no opening day, so the reader sees the latest day it was known open.
export function openedShort(entry, today = "") {
  if (entry && entry.openedText) {
    return entry.openedText.replace(/,?\s+\d{4}$/, "").replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/, (m) => m.slice(0, 3));
  }
  return shortDay(openedDay(entry), today);
}

/**
 * A rough window, cut to fit the small corner badge (about ten characters).
 * It only shortens the published words: "Spring 2027" -> "Spring '27",
 * "Late 2026 or early 2027" -> "Early '27", no date -> "TBA". The story page
 * always shows the full wording.
 */
export function targetShort(text) {
  const t = String(text || "").trim();
  if (!t || /to be announced/i.test(t)) return "TBA";
  const last = t.split(/\s+or\s+/i).pop().replace(/^by\s+/i, "").replace(/^this\s+/i, "").replace(/^holiday season/i, "Dec");
  if (/^\d{4}$/.test(last)) return last;
  const short = last
    .replace(/^((?:Early|Mid|Late) [A-Z][a-z]+) \d{4}$/, "$1")
    .replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/, (m) => m.slice(0, 3))
    .replace(/\b20(\d\d)\b/, "'$1");
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** The corner date badge on the card (the same slot an event's date uses). */
export function openingWhen(entry, today) {
  const state = openingState(entry, today);
  if (state === "open") return { label: "Opened", value: openedShort(entry, today), tone: "now" };
  if (state === "soon") {
    if (isDay(entry.opensOn)) return { label: "Opens", value: shortDay(entry.opensOn, today), tone: "soon" };
    return { label: "Opens", value: targetShort(entry.openingTarget), tone: "later" };
  }
  return null;
}

export const openingCategory = (entry) => OPENING_CATEGORIES[entry && entry.category] || OPENING_CATEGORIES.other;
export const openingPath = (slug) => GRAND_OPENINGS_PATH + "/" + slug;

// Shelf photo, smallest file that still fills the card. A hosted file we
// hold goes through the image optimizer at card width (the same 384 / quality
// 60 rendition the holiday shelf uses) so the browser never downloads the
// full original and never waits on a photo-proxy JSON lookup. A matched
// inventory place with no hosted file uses that place's own /api/photo URL,
// the same ladder other place cards use: hosted vault, stored Google photo,
// then a live Google photo of that exact place. Anything else stays null and
// the card draws the chalkboard. The first two cards on a shelf load eager;
// the rest stay lazy (GrandOpeningRails).
export const OPENING_SHELF_PHOTO = Object.freeze({ width: 1200, quality: 75 });

export function openingShelfPhoto(entry, size) {
  const src = entry && entry.photo && typeof entry.photo.src === "string" ? entry.photo.src : "";
  if (src.startsWith("/")) {
    const width = size && Number(size.width) > 0 ? Number(size.width) : OPENING_SHELF_PHOTO.width;
    const quality = size && Number(size.quality) > 0 ? Number(size.quality) : OPENING_SHELF_PHOTO.quality;
    return optimizeLocalPhotoSrc(src, { width, quality });
  }
  const id = entry && entry.placeId;
  return id ? ownedPlacePhotoSrc(id, 1200, false) : null;
}

/** The designed tile a card shows when we hold no licensed photo (law 3). */
export function openingTile(entry, state) {
  const cat = openingCategory(entry);
  return { icon: cat.icon, label: state === "soon" ? "Coming soon" : "Now open", tint: CHALKBOARD };
}

// The tile's backdrop: a chalkboard in a wood frame, after the owner's poster.
// Drawn here as one small SVG (no image file, no photo rights), stretched to
// the photo box. Chalk sprigs left and right leave the middle for the icon.
const CHALK_SVG = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 120' preserveAspectRatio='none'>"
  + "<rect width='160' height='120' fill='#6f431f'/><rect x='2' y='2' width='156' height='116' fill='#8a5a2e'/>"
  + "<rect x='8' y='8' width='144' height='104' fill='#18211d'/>"
  + "<g fill='none' stroke='#f3f6f1' stroke-opacity='.55' stroke-width='1.2' stroke-linecap='round'>"
  + "<path d='M22 96c-4-22-2-44 8-66M22 80l-7-5M21 66l-7-4M23 52l-6-5M27 40l-4-6M24 84l8-2M23 70l8-3M25 56l8-3M29 44l7-4'/>"
  + "<path d='M138 96c4-22 2-44-8-66M138 80l7-5M139 66l7-4M137 52l6-5M133 40l4-6M136 84l-8-2M137 70l-8-3M135 56l-8-3M131 44l-7-4'/></g></svg>";
export const CHALKBOARD = "#18211d url(\"data:image/svg+xml," + encodeURIComponent(CHALK_SVG) + "\") center / 100% 100% no-repeat";

const milesBetween = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Miles from the reader to the entry's town centre, or null when unknown. */
export function openingMiles(entry, center) {
  if (!entry || !center) return null;
  const lat = Number(center.lat), lng = Number(center.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(entry.lat) || !Number.isFinite(entry.lng)) return null;
  return milesBetween({ lat, lng }, entry);
}

/**
 * Everything showing today, split into the two shelves.
 *   open  newest opening first
 *   soon  exact dates first (soonest first), then rough windows
 * With a reader location, each shelf leads with what is within `nearMiles` of
 * them (nearest town first), then the rest of Florida in the order above.
 */
export function grandOpeningShelves(today, { center = null, nearMiles = 45, entries = GRAND_OPENINGS_DATA } = {}) {
  const open = [], soon = [];
  for (const entry of entries) {
    const state = openingState(entry, today);
    if (state === "open") open.push(entry);
    else if (state === "soon") soon.push(entry);
  }
  open.sort((a, b) => (openedDay(b) || "").localeCompare(openedDay(a) || "") || a.name.localeCompare(b.name));
  const soonKey = (e) => (isDay(e.opensOn) ? "0" + e.opensOn : "1" + (isDay(e.soonUntil) ? e.soonUntil : "9999-12-31"));
  soon.sort((a, b) => soonKey(a).localeCompare(soonKey(b)) || a.name.localeCompare(b.name));
  const nearFirst = (list) => {
    if (!center) return list;
    const near = [], far = [];
    for (const entry of list) {
      const miles = openingMiles(entry, center);
      (miles != null && miles <= nearMiles ? near : far).push({ entry, miles });
    }
    if (!near.length) return list;
    near.sort((a, b) => Math.round(a.miles / 8) - Math.round(b.miles / 8));
    return [...near.map((r) => r.entry), ...far.map((r) => r.entry)];
  };
  return { open: nearFirst(open), soon: nearFirst(soon) };
}

export function grandOpening(slug) {
  return GRAND_OPENINGS_DATA.find((entry) => entry.slug === slug) || null;
}
export const GRAND_OPENING_SLUGS = Object.freeze(GRAND_OPENINGS_DATA.map((entry) => entry.slug));

/** One line for the card: what it is and why you would go. */
export function openingTake(entry) {
  return (entry && entry.what) || "";
}

/** The card's small facts row: town, then how long it has been open. */
export function openingFacts(entry, today) {
  const state = openingState(entry, today);
  return [entry.city, state === "open" ? openSinceLine(entry, today) : null].filter(Boolean);
}

export function grandOpeningsSitemapRows(siteUrl, today) {
  const lastModified = new Date(GRAND_OPENINGS_UPDATED + "T12:00:00Z");
  const live = GRAND_OPENINGS_DATA.filter((entry) => openingState(entry, today));
  return [{ url: siteUrl + GRAND_OPENINGS_PATH, lastModified }, ...live.map((entry) => ({ url: siteUrl + openingPath(entry.slug), lastModified }))];
}

/** ItemList markup for the hub: the visible list, in the visible order. */
export function grandOpeningsHubSchema(siteUrl, today) {
  const { open, soon } = grandOpeningShelves(today);
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "New openings in Florida",
    itemListElement: [...open, ...soon].map((entry, index) => ({
      "@type": "ListItem", position: index + 1, name: entry.name, url: siteUrl + openingPath(entry.slug),
    })),
  };
}

/** Article markup for one story page, built only from fields the page shows. */
export function grandOpeningSchema(entry, siteUrl) {
  const url = siteUrl + openingPath(entry.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: openingHeadline(entry),
    description: entry.what,
    datePublished: entry.verifiedOn + "T12:00:00-05:00",
    dateModified: entry.verifiedOn + "T12:00:00-05:00",
    mainEntityOfPage: url,
    author: { "@type": "Organization", name: "Wayfind", url: siteUrl },
    publisher: { "@type": "Organization", name: "Wayfind", url: siteUrl },
    about: {
      "@type": "LocalBusiness", name: entry.name,
      ...(entry.address ? { address: entry.address } : { address: { "@type": "PostalAddress", addressLocality: entry.city, addressRegion: "FL" } }),
      ...(entry.website ? { url: entry.website } : {}),
    },
    citation: entry.sources.map((source) => source.url),
  };
}

/** The story page headline. Says "opening soon" only while that is still true. */
export function openingHeadline(entry, today = null) {
  const state = today ? openingState(entry, today) : (entry.status === "open" ? "open" : "soon");
  return state === "soon"
    ? entry.name + " is coming to " + entry.city
    : entry.name + " is now open in " + entry.city;
}
