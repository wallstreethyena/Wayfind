// Route a booking question to tickets, a table, or directions.
// The click on a partner button stays model-free. This only shapes the
// concierge and reserve-chat reply after the intent lane has already answered.
// No price, no availability, no partner terms. A ticket link is accepted only
// when a caller already holds a verified /api go href and a partner name.

import { directionsUrl } from "./rowCta.js";
import { safeUrl } from "./links.js";

const GO_HREF = /^\/api\/(?:viator|ticketmaster|commerce)\/go\?[A-Za-z0-9_=&%.-]{1,400}$/;
const PARTNER = /^[A-Za-z0-9][A-Za-z0-9 .]{0,32}$/;
const DISCLOSURE = /commission|earn|affiliate|sponsor|disclosure|available|price|\$/i;

function plain(s) {
  return String(s || "").replace(/\s*[–—]\s*/g, ", ").replace(/\s+/g, " ").trim();
}

/** A verified ticket handoff, or null. The label is the partner name only. */
export function acceptTicketOffer(row) {
  if (!row || typeof row !== "object") return null;
  const href = typeof row.href === "string" ? row.href.trim() : "";
  const partner = typeof row.partner === "string" ? row.partner.trim() : "";
  if (!GO_HREF.test(href) || !PARTNER.test(partner) || DISCLOSURE.test(partner)) return null;
  return { href, partner };
}

/**
 * Guest-facing reply for tickets or directions. Table is not answered here.
 * @returns {{say:string, card:object|null}|null}
 */
export function bookingRouteAnswer({ intent, place, ticket } = {}) {
  const name = place && place.name ? plain(place.name).slice(0, 80) : "";
  if (intent === "directions") {
    if (!place || !place.id) return { say: "Which place do you want directions to?", card: null };
    const href = safeUrl(directionsUrl({ id: place.id, name }));
    if (!href) {
      return { say: name ? `I don't have a map point for ${name}, so I won't guess directions.` : "I don't have a map point for that place, so I won't guess directions.", card: null };
    }
    return {
      say: name ? `Here are directions to ${name}.` : "Here are directions.",
      card: { type: "directions", href, label: "Directions" },
    };
  }
  if (intent === "tickets") {
    if (!place || !place.id) return { say: "Which place do you want tickets for?", card: null };
    const offer = acceptTicketOffer(ticket);
    if (offer) {
      return {
        say: name ? `Tickets for ${name}.` : "Tickets.",
        card: { type: "tickets", href: offer.href, label: offer.partner },
      };
    }
    return {
      say: name ? `I don't have a ticket seller on file for ${name}.` : "I don't have a ticket seller on file.",
      card: null,
    };
  }
  return null;
}

/** Keep a tickets or directions route when the guest's next line only names the place. */
export function carriedBookingIntent(classified, { priorIntent, hasPlace, message } = {}) {
  if (!classified || classified.reason === "flag_off") return null;
  if (classified.intent === "tickets" || classified.intent === "directions") return classified.intent;
  const tableAsk = /\b(table|reservation|reserve|book a|book the|party of)\b/i.test(String(message || ""));
  if (!tableAsk && hasPlace && (priorIntent === "tickets" || priorIntent === "directions") && (classified.intent === "none" || classified.intent == null)) {
    return priorIntent;
  }
  return null;
}

/** Reserve-chat reply when the question is tickets or directions. Null keeps the table chat. */
export async function chatIntentReply({ classify, message, place, ticketLookup } = {}) {
  if (typeof classify !== "function") return null;
  let classified = null;
  try { classified = await classify(message); } catch { return null; }
  const intent = carriedBookingIntent(classified, { priorIntent: null, hasPlace: Boolean(place && place.id), message });
  if (intent !== "tickets" && intent !== "directions") return null;
  let ticket = null;
  if (intent === "tickets" && typeof ticketLookup === "function" && place && place.id) {
    try { ticket = await ticketLookup(place.id); } catch { ticket = null; }
  }
  const answer = bookingRouteAnswer({ intent, place, ticket });
  if (!answer) return null;
  return {
    ok: true,
    reply: answer.say,
    draft: { partySize: null, date: null, time: null, note: null },
    complete: false,
    verified: false,
    route: intent,
    card: answer.card,
  };
}
