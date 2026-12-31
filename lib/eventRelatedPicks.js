// "Coming up near <city>" (was "Related picks") at the bottom of /florida-events
// detail pages: nearby upcoming events in the same city or metro as photo
// cards in the one TicketCard rail (owner 2026-12-24: the bare text list with
// raw dates was "definitely not a good look"), plus the matching Wayfind city
// guide when one exists. Dates read like people say them ("Now through Jan 4,
// 2027"), never 2026-11-13. Each event shows once per page: names already in
// "Things to book nearby" or "More near here tonight" are left out, and the
// nearby places list is gone (those places already sit in the Where section
// and the tonight row). Ended, cancelled and sold out events never appear.
// Ticket buttons only through our /go routes or the official ticket page,
// never a URL built here; no photo shows the designed no-photo tile.
// Empty section is omitted.
import { GUIDES } from "./guides.js";
import { FLORIDA_CITY_GUIDES } from "./guidesCoverage2026.js";
import { isGuidePast } from "./guideLifecycle.js";
import { resolveInternalHref } from "./internalHref.js";
import { pairingHref } from "./eventPairings.js";
import { nearestMetro } from "./orderInFeatured.js";
import { eventCalledOff, ticketsUnavailable } from "./ticketAvailability.js";
import { dateRangeLabel, eventDetailTicketAction } from "./curatedEvents.js";
import { EVENT_LABEL, officialHref, servablePhoto, withNearbySurface } from "./eventNearbyPicks.js";
import { eventPhotos } from "./eventPhotos.js";
import { christmasCardRail, christmasStaticPhotos } from "./christmasPlacePhotos.js";
import { eventClosedOnNight, occurrenceDatesFor } from "./eventOccurrences.js";

export const EVENT_RELATED_HEADING = "Coming up nearby";
export const eventRelatedHeading = (city) => (String(city || "").trim() ? "Coming up near " + String(city).trim() : EVENT_RELATED_HEADING);
export const EVENT_RELATED_SURFACE = "event_related_picks";
export const EVENT_RELATED_EVENT_MAX = 6;
export const EVENT_RELATED_PLACE_MAX = 4;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

const cityKey = (value) => String(value || "").trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
const citySlug = (value) => cityKey(value).replace(/\s+/g, "-");

// A missing point is null, never 0,0: Number(null) is 0, so a row whose map
// pin was cleared (lat: null, as on the Wonderland Circus page) used to read as
// a point off Africa and every nearby card said "5761 mi away" (Dec 26, 2026).
function eventPoint(row) {
  if (row?.lat == null || row?.lng == null || row.lat === "" || row.lng === "") return null;
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

function stillUpcoming(row, today) {
  if (!row || !DATE_RX.test(String(today || ""))) return false;
  const status = String(row.event_status || "scheduled").toLowerCase();
  if (status && status !== "scheduled" && status !== "sold_out") return false;
  if (eventCalledOff(row)) return false;
  const end = DATE_RX.test(String(row.end_date || "")) ? row.end_date : (DATE_RX.test(String(row.start_date || "")) ? row.start_date : "");
  return !!end && end >= today;
}

function sameMarket(event, row) {
  const a = cityKey(event?.city);
  const b = cityKey(row?.city);
  if (a && b && a === b) return true;
  const pa = eventPoint(event);
  const pb = eventPoint(row);
  if (!pa || !pb) return false;
  const ma = nearestMetro(pa.lat, pa.lng);
  const mb = nearestMetro(pb.lat, pb.lng);
  return !!(ma && mb && ma === mb);
}

function ownIds(event) {
  return new Set([event?.event_id, event?.id, event?.slug, event?.christmas_research_id]
    .filter((v) => v != null && v !== "")
    .map((v) => String(v).replace(/^wfc:/, "")));
}

/** Nearby upcoming events, same city first, then the same metro. Ended rows stay out. */
export function relatedUpcomingEvents(rows, event, today, { max = EVENT_RELATED_EVENT_MAX } = {}) {
  const ids = ownIds(event);
  const out = [];
  const seen = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row?.slug) continue;
    const keys = [row.event_id, row.slug, row.christmas_research_id].filter(Boolean).map((v) => String(v).replace(/^wfc:/, ""));
    if (keys.some((k) => ids.has(k))) continue;
    if (!stillUpcoming(row, today)) continue;
    if (!sameMarket(event, row)) continue;
    const night = DATE_RX.test(String(event?.start_date || event?.date || "")) ? (event.start_date || event.date) : null;
    if (night && eventClosedOnNight(row, night)) continue;
    const name = String(row.short_title || row.event_name || "").trim();
    if (!name || seen.has(row.slug)) continue;
    seen.add(row.slug);
    const sameCity = cityKey(event?.city) && cityKey(event.city) === cityKey(row.city);
    out.push({
      kind: "event",
      id: String(row.event_id || row.slug),
      name,
      href: "/florida-events/" + encodeURIComponent(row.slug),
      city: row.city || "",
      when: row.start_date || "",
      soldOut: ticketsUnavailable(row),
      sameCity: !!sameCity,
    });
  }
  return out
    .sort((a, b) => Number(b.sameCity) - Number(a.sameCity) || String(a.when).localeCompare(String(b.when)) || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, max));
}

/** The matching live city guide, or null. Never invents a slug. */
export function matchingGuideForEvent(event, today) {
  const slug = FLORIDA_CITY_GUIDES[citySlug(event?.city)] || null;
  const guide = slug ? GUIDES[slug] : null;
  if (!guide || !guide.title) return null;
  if (isGuidePast(guide, today)) return null;
  return {
    kind: "guide",
    id: slug,
    name: String(guide.title),
    // A consolidated city guide (things-to-do-in-<town>-florida) 308s to /things-to-do/<town>; link the final address.
    href: resolveInternalHref("/guides/" + encodeURIComponent(slug)),
    teaser: String(guide.teaser || "").trim() || null,
  };
}

/** Nearby vetted outing places already loaded for this event. */
export function relatedPlacePicks(pairings, { max = EVENT_RELATED_PLACE_MAX } = {}) {
  const out = [];
  const seen = new Set();
  for (const place of Array.isArray(pairings) ? pairings : []) {
    if (!place?.id || !place?.name) continue;
    if (seen.has(place.id)) continue;
    seen.add(place.id);
    out.push({
      kind: "place",
      id: String(place.id),
      name: String(place.name),
      href: pairingHref(place),
      city: place.city || "",
      line: place.outing?.slotLabel || place.cat || "",
    });
    if (out.length >= max) break;
  }
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayLabel(day, today) {
  const [y, m, d] = String(day).split("-").map(Number);
  const year = String(today || "").slice(0, 4);
  return MONTHS[m - 1] + " " + d + (String(y) !== year ? ", " + y : "");
}

/** "Now through Jan 4, 2027", "Last day today", "Dec 27" or a range, from the row's own dates. */
export function friendlyWhen(row, today) {
  const start = DATE_RX.test(String(row?.start_date || "")) ? row.start_date : "";
  if (!start || !DATE_RX.test(String(today || ""))) return "";
  const end = DATE_RX.test(String(row.end_date || "")) ? row.end_date : start;
  const nights = occurrenceDatesFor(row);
  if (Array.isArray(nights) && nights.length && start <= today && end > today && !nights.includes(today)) {
    const next = nights.find((d) => d >= today);
    return next ? "Next " + dayLabel(next, today) : "";
  }
  if (start <= today && end > today) return "Now through " + dayLabel(end, today);
  if (start <= today && end === today) return "Last day today";
  return dateRangeLabel(row) || dayLabel(start, today);
}

const nameKey = (s) => String(s || "").toLowerCase().replace(/\s*\([^()]*\)\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();

function milesBetween(a, b) {
  const R = 3958.8;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The one photo for a "Coming up near" card, or null for the designed tile.
 * Order: the row's own stored photo, Wayfind's owned set (lib/eventPhotos.js),
 * then the event's hosted gallery by slug or event_id (christmasStaticPhotos,
 * the photos its own page shows, with each photo's own credit and licence).
 * Pure.
 */
export function relatedCardPhoto(r, name = "") {
  if (!r) return null;
  const alt = r.image_alt || name || "";
  const rowSrc = servablePhoto(r.hero_image);
  if (rowSrc) {
    const credit = String(r.photoAttr || "").replace(/^photos?\s*(?:by|from|:)\s*/i, "").trim();
    return { src: rowSrc, alt, ...(credit ? { credit } : {}) };
  }
  const owned = eventPhotos(r.event_id);
  const ownedSrc = owned && owned.hero && servablePhoto(owned.hero.src);
  if (ownedSrc) {
    const credit = String(owned.credit || "").trim();
    return { src: ownedSrc, alt, ...(credit ? { credit } : {}) };
  }
  for (const id of [...new Set([r.slug, r.event_id].map((v) => String(v || "").trim()).filter(Boolean))]) {
    const [first] = christmasCardRail(christmasStaticPhotos(id, name));
    const src = first && servablePhoto(first.src);
    if (!src || !first.credit) continue;
    return {
      src,
      alt: alt || first.alt,
      credit: first.credit,
      ...(first.creditHref ? { creditHref: first.creditHref } : {}),
      ...(first.license ? { license: first.license } : {}),
      ...(first.licenseUrl ? { licenseUrl: first.licenseUrl } : {}),
      ...(first.context ? { context: first.context } : {}),
    };
  }
  return null;
}

/**
 * TicketCard rows (app/components/ChristmasTicketCard.js) for the nearby
 * upcoming events, minus any name the page already shows. Pure.
 */
export function relatedEventCards(rows, event, today, { exclude = [], max = EVENT_RELATED_EVENT_MAX } = {}) {
  const skip = new Set((Array.isArray(exclude) ? exclude : []).map(nameKey).filter(Boolean));
  const byId = new Map((Array.isArray(rows) ? rows : []).filter((r) => r && r.slug).map((r) => [String(r.slug), r]));
  const here = eventPoint(event);
  const out = [];
  for (const pick of relatedUpcomingEvents(rows, event, today, { max: Number.MAX_SAFE_INTEGER })) {
    if (out.length >= max) break;
    if (pick.soldOut) continue;
    if (skip.has(nameKey(pick.name))) continue;
    const r = byId.get(decodeURIComponent(pick.href.replace(/^\/florida-events\//, "")));
    if (!r) continue;
    skip.add(nameKey(pick.name));
    const p = eventPoint(r);
    const d = here && p ? milesBetween(here, p) : null;
    const miles = d == null ? "" : d < 1 ? "under 1 mi away" : Math.round(d) + " mi away";
    const action = eventDetailTicketAction(r, { surface: EVENT_RELATED_SURFACE, today });
    let cta = null;
    if (action && action.kind === "affiliate") {
      const href = withNearbySurface(action.href, EVENT_RELATED_SURFACE);
      const seller = action.provider === "ticketmaster" ? "Tickets at Ticketmaster or Live Nation"
        : action.cta && action.cta.via ? action.cta.via : "Tickets on the seller's site";
      if (href) cta = { kind: "affiliate", href, label: action.label || "Get tickets ↗", via: seller };
    } else if (action && action.href) {
      const href = officialHref(action.href, EVENT_RELATED_SURFACE);
      if (href) cta = { kind: "organizer", href, label: action.label || "Official tickets ↗", via: "Official organizer tickets" };
    }
    const kind = String(r.category || "").toLowerCase();
    const label = EVENT_LABEL[kind] || "Event";
    // The row's own stored photo, else Wayfind's owned photo set for this
    // event (lib/eventPhotos.js), else the event's own hosted gallery (the
    // same photos its own page shows: lib/christmasPlacePhotos.js, which
    // already drops saved Google Maps visitor photos and wrong-place shots),
    // else the designed no-photo tile. Never a stand in.
    const photo = relatedCardPhoto(r, pick.name);
    out.push({
      id: pick.id,
      slug: r.slug,
      name: pick.name,
      chip: label,
      pitch: "",
      city: [String(r.city || "").trim(), miles].filter(Boolean).join(" · "),
      venue: "",
      when: friendlyWhen(r, today),
      price: r.is_free === true ? { kind: "free", text: "Free" } : null,
      photos: photo ? [photo] : [],
      placeholder: { icon: "✨", label },
      cta,
      options: [],
      secondaryCta: null,
      eventHref: pick.href,
      remind: null,
      remindTicketHref: null,
      distMi: d,
    });
  }
  // Cards with a real photo lead the rail; the order is otherwise kept.
  return out.map((c, i) => [c, i]).sort((a, b) => (Number(!a[0].photos.length) - Number(!b[0].photos.length)) || (a[1] - b[1])).map(([c]) => c);
}

export function eventRelatedPicks({ event = {}, rows = [], pairings = [], today, exclude = [] } = {}) {
  const cards = relatedEventCards(rows, event, today, { exclude });
  const guide = matchingGuideForEvent(event, today);
  if (!cards.length && !guide) return null;
  // `events` and `places` stay for older readers; the page draws `cards`.
  return { cards, events: relatedUpcomingEvents(rows, event, today), guide, places: relatedPlacePicks(pairings) };
}
