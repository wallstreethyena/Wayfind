// Related picks at the bottom of /florida-events detail pages: nearby upcoming
// events in the same city or metro, the matching Wayfind city guide when one
// exists, and nearby vetted places already chosen for this event's outing.
// Ended events never appear. No new photos, no placeholder photos, no ticket
// buttons invented here. Empty groups are omitted; an empty section is omitted.
import { GUIDES } from "./guides.js";
import { FLORIDA_CITY_GUIDES } from "./guidesCoverage2026.js";
import { isGuidePast } from "./guideLifecycle.js";
import { pairingHref } from "./eventPairings.js";
import { nearestMetro } from "./orderInFeatured.js";
import { ticketsUnavailable } from "./ticketAvailability.js";

export const EVENT_RELATED_HEADING = "Related picks";
export const EVENT_RELATED_SURFACE = "event_related_picks";
export const EVENT_RELATED_EVENT_MAX = 6;
export const EVENT_RELATED_PLACE_MAX = 4;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

const cityKey = (value) => String(value || "").trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
const citySlug = (value) => cityKey(value).replace(/\s+/g, "-");

function eventPoint(row) {
  const lat = Number(row?.lat);
  const lng = Number(row?.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function stillUpcoming(row, today) {
  if (!row || !DATE_RX.test(String(today || ""))) return false;
  const status = String(row.event_status || "scheduled").toLowerCase();
  if (status && status !== "scheduled" && status !== "sold_out") return false;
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
    href: "/guides/" + encodeURIComponent(slug),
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

export function eventRelatedPicks({ event = {}, rows = [], pairings = [], today } = {}) {
  const events = relatedUpcomingEvents(rows, event, today);
  const guide = matchingGuideForEvent(event, today);
  const places = relatedPlacePicks(pairings);
  if (!events.length && !guide && !places.length) return null;
  return { events, guide, places };
}
