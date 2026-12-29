// lib/upcomingTicketedPhotoReport.js — which upcoming ticketed cards have no photo.
//
// Owner photo rule (2026-10-08, restated 2026-12-24): a card shows a real,
// rights cleared photo of that exact place or event, or the designed tile.
// A missing photo is allowed. After the Dec 24–26 cleanup, blank ticketed
// cards still need to be named before release so a replacement photo can
// start. This module classifies cards; it never invents a photo.
//
// Ticketed means the card currently carries a buy button: a partner /go
// route (Ticketmaster, Viator, StubHub, commerce) or an organizer ticket
// URL (Eventbrite, TicketSpice, the venue). Sold out, free, and cards with
// no button are not ticketed.
//
// A valid photo is a non-empty src on the card, its photos list, or its
// ticket row. Rail art under /cards-v8/ is not a photo of the event.
import { siteTodayStr } from "./siteTime.js";
import { CHRISTMAS_SEASON_END } from "./christmasIntentRails.js";
import { NYE_DATE } from "./newYearsEve.js";
import { VALENTINES_TO } from "./valentines.js";
import { SPRING_BREAK_TO } from "./springBreak.js";

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const GO_RX = /^\/api\/(?:commerce|ticketmaster|viator|stubhub)\/go\?/;
const PHOTO_DEAD = { resolve: async () => ({ type: "missing" }), findFree: async () => null, noMemo: true };

const text = (v) => String(v || "").trim();

function hrefOf(action) {
  if (!action) return "";
  if (typeof action === "string") return text(action);
  return text(action.href);
}

function providerOf(action, href) {
  const named = text(action && (action.provider || action.via || action.seller || action.host));
  if (named) return named;
  if (/\/api\/ticketmaster\/go\?/.test(href) || /ticketmaster\.|ticketweb\.|livenation\./i.test(href)) return "Ticketmaster";
  if (/\/api\/viator\/go\?/.test(href) || /viator\./i.test(href)) return "Viator";
  if (/\/api\/stubhub\/go\?/.test(href) || /stubhub\./i.test(href)) return "StubHub";
  if (/eventbrite\./i.test(href)) return "Eventbrite";
  if (/\/api\/commerce\/go\?/.test(href)) return "partner";
  if (GO_RX.test(href)) return "partner";
  try { return new URL(href, "https://www.gowayfind.com").hostname.replace(/^www\./, ""); } catch { return href ? "ticket" : ""; }
}

/** The buy button on a card, or null when the card is not selling a ticket. */
export function ticketActionOf(card) {
  if (!card || card.soldOut === true || card.price?.soldOut === true || card.is_free === true || card.isFree === true) return null;
  const candidates = [card.cta, card.ticketRow && card.ticketRow.cta, card.ticket];
  for (const action of candidates) {
    const href = hrefOf(action);
    if (!href) continue;
    if (/\/api\/hotels\/go\?/.test(href)) continue;
    if (GO_RX.test(href) || /^https:\/\//.test(href)) {
      return {
        href,
        label: text(action && action.label) || "Tickets",
        provider: providerOf(action, href),
      };
    }
  }
  const raw = text(card.official_ticket_url || card.ticket_url || card.ticketUrl);
  if (/^https:\/\//.test(raw)) return { href: raw, label: "Tickets", provider: providerOf(null, raw) };
  return null;
}

function photoSrcs(card) {
  const out = [];
  const push = (src) => {
    const s = text(src);
    if (!s || /\/cards-v8\//.test(s)) return;
    out.push(s);
  };
  if (Array.isArray(card?.photos)) for (const p of card.photos) push(p && (p.src || p.url || p));
  if (Array.isArray(card?.ticketRow?.photos)) for (const p of card.ticketRow.photos) push(p && (p.src || p.url || p));
  push(card?.image);
  push(card?.photo && (card.photo.src || card.photo));
  return out;
}

/** True when the card already carries a real photo src, not the designed tile. */
export function cardHasValidPhoto(card) {
  return photoSrcs(card).length > 0;
}

function lastDay(card) {
  const nights = Array.isArray(card?.occurrence_dates) ? card.occurrence_dates.filter((d) => DATE_RX.test(d)).sort() : [];
  if (nights.length) return nights[nights.length - 1];
  if (DATE_RX.test(card?.end_date || "")) return card.end_date;
  if (DATE_RX.test(card?.date || "")) return card.date;
  if (DATE_RX.test(card?.start_date || "")) return card.start_date;
  if (DATE_RX.test(card?.startDate || "")) return card.startDate;
  return null;
}

function seasonOpen(card, today) {
  const surface = text(card?.surface);
  if (card?.season_undated === true || card?.closing_unannounced === true) {
    if (surface === "christmas" || !surface) return today <= CHRISTMAS_SEASON_END;
  }
  if (surface === "new-years") return today <= NYE_DATE;
  if (surface === "valentines") return today <= VALENTINES_TO;
  if (surface === "spring-break") return today <= SPRING_BREAK_TO;
  return false;
}

/** Upcoming: the last day is today or later, or an open undated season. */
export function cardIsUpcoming(card, today = siteTodayStr()) {
  const last = lastDay(card);
  if (last) return last >= today;
  return seasonOpen(card, today);
}

export function cardDateLabel(card) {
  if (DATE_RX.test(card?.start_date || "")) return card.start_date;
  if (DATE_RX.test(card?.startDate || "")) return card.startDate;
  if (DATE_RX.test(card?.date || "")) return card.date;
  return lastDay(card) || text(card?.when) || "";
}

export function normalizeCard(card, surface) {
  const ticket = ticketActionOf(card);
  return {
    id: text(card?.id || card?.event_id),
    title: text(card?.title || card?.name || card?.event_name),
    date: cardDateLabel(card),
    city: text(card?.city),
    surface: text(surface || card?.surface),
    start_date: card?.start_date || card?.startDate || null,
    end_date: card?.end_date || null,
    occurrence_dates: card?.occurrence_dates || null,
    season_undated: card?.season_undated === true,
    closing_unannounced: card?.closing_unannounced === true,
    when: card?.when || null,
    photos: card?.photos,
    image: card?.image || null,
    ticketRow: card?.ticketRow || null,
    cta: card?.cta || null,
    ticket: card?.ticket || null,
    soldOut: card?.soldOut === true || card?.price?.soldOut === true,
    is_free: card?.is_free === true || card?.isFree === true,
    official_ticket_url: card?.official_ticket_url || null,
    ticketProvider: ticket ? ticket.provider : "",
    ticketHref: ticket ? ticket.href : "",
  };
}

/**
 * Classify one card. `flag` is true only for an upcoming ticketed card with
 * no valid photo. Past cards and cards with no ticket button are ignored.
 */
export function classifyCard(card, today = siteTodayStr()) {
  const row = card && card.ticketHref !== undefined && card.title !== undefined && card.surface !== undefined
    ? card
    : normalizeCard(card, card?.surface);
  const upcoming = cardIsUpcoming(row, today);
  const ticket = ticketActionOf(row);
  const ticketed = !!ticket;
  const hasPhoto = cardHasValidPhoto(row);
  const flag = upcoming && ticketed && !hasPhoto;
  return {
    id: row.id,
    title: row.title,
    date: row.date || cardDateLabel(row),
    city: row.city,
    surface: row.surface,
    ticketProvider: ticket ? ticket.provider : "",
    ticketHref: ticket ? ticket.href : "",
    upcoming,
    ticketed,
    hasPhoto,
    flag,
  };
}

export function findMissingUpcomingTicketedPhotos(cards, today = siteTodayStr()) {
  const scanned = [];
  const missing = [];
  for (const card of Array.isArray(cards) ? cards : []) {
    const row = classifyCard(card, today);
    scanned.push(row);
    if (row.flag) missing.push(row);
  }
  missing.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.surface).localeCompare(String(b.surface)) || String(a.title).localeCompare(String(b.title)));
  return {
    today,
    scanned: scanned.length,
    upcomingTicketed: scanned.filter((r) => r.upcoming && r.ticketed).length,
    missing,
  };
}

export function formatMissingPhotoReport(result) {
  const lines = [];
  const missing = result.missing || [];
  lines.push(`upcoming ticketed cards missing a photo: ${missing.length} (scanned ${result.scanned}, upcoming ticketed ${result.upcomingTicketed}, today ${result.today})`);
  lines.push("Designed no-photo tiles stay allowed. This report names the cards so a rights cleared photo can be found before release.");
  if (!missing.length) {
    lines.push("none");
    return lines.join("\n");
  }
  for (const row of missing) {
    lines.push([
      row.surface || "-",
      row.id || "-",
      row.title || "-",
      row.date || "-",
      row.city || "-",
      row.ticketProvider || "-",
      row.ticketHref || "-",
    ].join(" | "));
  }
  return lines.join("\n");
}

function withSurface(cards, surface, extra = {}) {
  return (Array.isArray(cards) ? cards : []).map((card) => normalizeCard({ ...card, ...extra, surface }, surface));
}

/**
 * Holiday ticket cards the repo can build without the live database.
 * Christmas research, New Year's researched and Ticketmaster lists, and the
 * static Valentine's, Spring Break and Halloween catalogs. Database only
 * listings, including Fall dated events, are out of this offline scan.
 */
export async function loadRepoHolidayCards({ today = siteTodayStr(), now = new Date() } = {}) {
  const { christmasBrowseListings } = await import("./christmasBrowse.js");
  const { attachBrowseTickets } = await import("./christmasTickets.js");
  const { nyeModel } = await import("./newYearsEve.js");
  const { nyeHolidayTicketRows } = await import("./newYearsEveHoliday.js");
  const { valentinesModel } = await import("./valentines.js");
  const { valentinesHoliday } = await import("./valentinesHoliday.js");
  const { springBreakModel } = await import("./springBreak.js");
  const { springBreakHoliday } = await import("./springBreakHoliday.js");
  const { halloweenHauntModel } = await import("./halloweenHauntVault.js");
  const { withHalloweenTours } = await import("./halloweenTours.js");
  const { halloweenHoliday } = await import("./halloweenHoliday.js");

  const christmasListings = christmasBrowseListings([], today);
  const christmasPage = attachBrowseTickets({ cards: christmasListings }, christmasListings, today);
  const nyeRows = nyeHolidayTicketRows(nyeModel([], today, { now })).map((row) => ({ ...row, start_date: NYE_DATE, end_date: NYE_DATE }));
  const valentines = await valentinesHoliday(valentinesModel([], today, { now }), [], { photoDeps: PHOTO_DEAD });
  const spring = await springBreakHoliday(springBreakModel([], today, { now }), [], { photoDeps: PHOTO_DEAD });
  const halloweenModel = await withHalloweenTours(halloweenHauntModel({ now: today + "T12:00:00-05:00" }), { env: {} });
  const halloween = halloweenHoliday(halloweenModel);

  // Fall dated events come from the live curated list (lib/fallHoliday.js
  // reads cachedCuratedEventList, which needs Next). This offline scan
  // covers the catalogs the repo can build under plain node.
  return [
    ...withSurface(christmasPage.cards, "christmas"),
    ...withSurface(nyeRows, "new-years"),
    ...withSurface(valentines.rows, "valentines"),
    ...withSurface(spring.rows, "spring-break"),
    ...withSurface(halloween.rows, "halloween"),
  ];
}
