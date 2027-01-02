// One partner button per stop, and only when a resolver that already exists
// returns one. This file does not build a Viator, Impact, TicketNetwork,
// Stay22, or Travelpayouts URL. Those stay inside the resolvers and the
// /api/*/go routes they already point at.
//
// Dinner and late night: reserve handoff (OpenTable via /api/reserve/go)
// when the reserve lane is handoff or browser, else a place pin
// (placePartnerPick -> /api/commerce/go). A late stop that is a verified
// hotel can also use hotelGoUrl (Stay22 through /api/hotels/go).
// Show: eventTicketCta, then a Ticketmaster family official URL through
// ticketmasterGoUrl, else the same place pin (Viator, TicketNetwork,
// Travelpayouts, and the other pinned providers).

import { eventTicketCta } from "./eventTicketDeals.js";
// A park that is shut today sells nothing (lib/parkNotices.js).
import { sellablePartnerPick as placePartnerPick } from "./parkNotices.js";
import { commerceHref } from "./commerce.js";
import { hotelGoUrl, isTicketmasterFamily, ticketmasterGoUrl } from "./affiliates.js";
import { partnerTicketLabel } from "./partnerCopy.js";
import { reserveLabel, reserveLaneFor } from "./reserveCapability.js";
import { handoffGoUrl } from "./reserveProviders/openTableHandoff.js";
import { acceptPartnerCta } from "./planMyNight.js";

const SURFACE = "plan_my_night";

function pickCta(stop, catalog) {
  const pick = placePartnerPick({
    id: stop.id,
    name: stop.name,
    lat: stop.lat,
    lng: stop.lng,
    types: stop.types,
    category: stop.category,
  }, catalog);
  if (!pick || !pick.provider || !pick.offerId) return null;
  const href = commerceHref({
    provider: pick.provider,
    offerId: pick.offerId,
    surface: SURFACE,
    contentId: stop.id || stop.slug || stop.eventId,
    page: "planmynight",
  });
  const label = pick.ctaLabel || partnerTicketLabel(pick.merchant || pick.provider, {
    product: pick.product || "ticket",
    arrow: false,
    card: true,
  });
  return acceptPartnerCta({ href, label, partner: pick.provider });
}

function eventCta(stop) {
  const id = stop.eventId || stop.slug;
  if (!id) return null;
  const ticket = eventTicketCta(id, { surface: SURFACE, page: "planmynight" });
  if (!ticket || !ticket.href) return null;
  return acceptPartnerCta({
    href: ticket.href,
    label: ticket.label,
    partner: ticket.provider || ticket.via || "tickets",
  });
}

function ticketmasterCta(stop) {
  if (!stop.ticketUrl || !isTicketmasterFamily(stop.ticketUrl)) return null;
  const href = ticketmasterGoUrl(stop.ticketUrl, {
    surface: SURFACE,
    contentId: stop.eventId || stop.slug || stop.id,
  });
  return acceptPartnerCta({ href, label: "Tickets", partner: "ticketmaster" });
}

function reserveCta(stop, reserveCaps, date) {
  const lane = reserveLaneFor(stop, reserveCaps);
  if (lane !== "handoff" && lane !== "browser") return null;
  if (!stop.id) return null;
  const href = handoffGoUrl({ placeId: String(stop.id), date: date || stop.date || null, time: stop.time || null });
  return acceptPartnerCta({ href, label: reserveLabel(lane) || "Reserve a table", partner: "opentable" });
}

function stayCta(stop) {
  const href = hotelGoUrl({
    id: stop.id,
    name: stop.name,
    types: stop.types,
    primaryType: stop.primaryType,
    lat: stop.lat,
    lng: stop.lng,
    address: stop.address,
    city: stop.city,
  });
  if (!href) return null;
  return acceptPartnerCta({ href, label: "Check rates", partner: "stay22" });
}

export function resolveNightPartnerCta(stop, { reserveCaps = null, catalog = null, date = null } = {}) {
  if (!stop || !stop.role) return null;
  if (stop.role === "show") {
    return eventCta(stop) || ticketmasterCta(stop) || pickCta(stop, catalog) || null;
  }
  return reserveCta(stop, reserveCaps, date) || pickCta(stop, catalog) || (stop.role === "late" ? stayCta(stop) : null) || null;
}
