"use client";

// Portable event card for poster collections that also have standalone pages.
// The homepage may supply its richer, stateful EventRailCard nodes through
// eventsSlot; standalone pages receive the same selected raw events from the
// bounded /api/events feed and render this truthful read-only form.
import { eventActionFields } from "../../lib/shareContext.js";
import RailCard from "./RailCard";
import { eventWhenLabel } from "../../lib/eventTime.js";
import { openShareFlow } from "../../lib/shareFlow.js";
import { railClickContext, trackedEventTicketHref } from "../../lib/posterTickets.js";
import { listingCardPhoto } from "../../lib/placePhoto.js";
import { eventGridVenueHosted } from "../../lib/eventGridVenuePhoto.js";

function dateLabel(event) {
  if (!event?.date) return "";
  try {
    const date = new Date(`${event.date}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function segmentLabel(event) {
  const genre = String(event?.genre || "").split(",")[0].trim();
  if (genre && !/^(miscellaneous|other|unknown)$/i.test(genre) && genre.length <= 24) return genre;
  const segment = String(event?.segment || "").trim();
  return segment && !/^(miscellaneous|other|unknown)$/i.test(segment) ? segment : "Event";
}

export default function PosterEventCard({ event, rank = null, surface = "poster_event" }) {
  if (!event?.dest || !event?.name) return null;
  const relative = eventWhenLabel(event);
  const date = dateLabel(event);
  const when = relative || date
    ? { tone: /today|tonight|this morning|this afternoon/i.test(relative || "") ? "now" : relative === "Tomorrow" ? "soon" : "later", label: (relative || date).toUpperCase(), value: event.time || "" }
    : null;
  const internal = event.destKind === "internal" || String(event.dest).startsWith("/");
  const image = listingCardPhoto(event) || null;
  const hosted = eventGridVenueHosted(event);
  const hostedFile = hosted && hosted.src ? hosted.src.split("/").pop() : "";
  const usingHosted = !!(hostedFile && image && image.includes(hostedFile));
  const rawImage = event.thumb || event.image || "";
  const ticketOpts = { surface, offerId: event.id, contentId: event.id };
  // The card body keeps event.dest. That is the official page, and a guard
  // locks the handoff. Only the Tickets control is a partner hop.
  const ticket = event.ticketed && event.url ? trackedEventTicketHref(event.url, ticketOpts) : null;
  const ticketClick = ticket && ticket.affiliate ? railClickContext(ticket.href, surface, event.id) : null;
  const facts = [event.venue || event.city || null, event.price || (event.ticketed === false ? "Free" : null)].filter(Boolean);
  const eventIso = typeof event.date === "string" ? event.date.slice(0, 10) : "";
  const chips = [
    {
      key: "ask",
      icon: "♡",
      label: "Ask someone",
      title: "Ask someone to " + event.name,
      onClick: () => openShareFlow({
        title: event.name,
        name: event.name,
        placeId: event.place_id || event.placeId || "",
        city: event.city || "",
        when: eventIso,
        eventDate: eventIso,
        surface: surface.includes("date_night") ? "date_night" : "event",
        geo: event.lat != null && event.lng != null ? `${event.lat},${event.lng}` : "",
        directInvite: true,
      }),
    },
  ];
  return <RailCard
    photo={image}
    photoAttr={event.photoAttr || (usingHosted ? hosted.attr : undefined)}
    photoAttrHref={event.photoAttrHref || (usingHosted ? hosted.href : undefined)}
    photoFallback={rawImage && image && rawImage !== image ? rawImage : null}
    visitFacts={event.visitFacts || null}
    title={event.name}
    eyebrow={segmentLabel(event)}
    rank={rank}
    when={when}
    facts={facts}
    chips={chips}
    href={event.dest}
    external={!internal}
    ariaLabel={`Open ${event.name}`}
    cta={ticket ? {
      label: "Tickets ↗",
      href: ticket.href,
      external: true,
      sponsored: ticket.affiliate || !!ticket.sponsored || !!event.ticketVia,
      disclose: !!ticketClick,
      commerce: ticketClick,
    } : null}
    actionItem={{ ...eventActionFields(event), id: event.id, type: "event", title: event.name, image, url: event.dest, provider: event.source || null }}
    surface={surface}
  />;
}
