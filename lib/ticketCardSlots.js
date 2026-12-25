// One card layout for every TicketCard rail (owner 2026-12-24: "make sure the
// buttons are aligned always"). A TicketCard footer is four fixed-height slots
// in a fixed order: main button, price line, partner line, and the Save /
// Remind me / Ask someone row (always ONE row). A rail reserves the union of
// its rows' slots on every card, so a card without a part its neighbours have
// keeps an empty slot of the same height and every button and action row sits
// on the same line, whatever the title length or missing fields.
// Plain module (no "use client") so server rails can call it.
// Locked by scripts/test-card-rail-alignment.mjs.
import { secondaryTicketPrimaryMatches } from "./secondaryTicketPrimary.js";

export const TICKET_CARD_SLOT_KEYS = Object.freeze(["buy", "price", "via", "actions"]);

/** Which footer slots this one TicketCard row fills (mirrors TicketCard's own render rules). */
export function ticketCardParts(row) {
  if (!row || typeof row !== "object") return { buy: false, price: false, via: false, actions: false };
  const buy = !!row.cta || !!(row.eventHref || row.sourceHref);
  const via = !!row.cta || !!secondaryTicketPrimaryMatches(row.cta, row.secondaryCta);
  return { buy, price: !!(row.price || buy), via, actions: !!(!row.isPlace && row.id) };
}

/** The footer slots a rail reserves on every card: the union of its rows' parts. */
export function ticketCardSlots(rows) {
  const out = { buy: false, price: false, via: false, actions: false };
  for (const row of Array.isArray(rows) ? rows : []) {
    const p = ticketCardParts(row);
    for (const k of TICKET_CARD_SLOT_KEYS) out[k] = out[k] || p[k];
  }
  return out;
}
