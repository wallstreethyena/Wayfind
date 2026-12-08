import { isTicketmasterFamily, ticketmasterGoUrl } from "./affiliates.js";
import { noSaleKind } from "./ticketAvailability.js";

export const TAMPA_RNB_TOUR = "chris-brown-usher-the-r-and-b-tour-tampa-2026";
export const TAMPA_RNB_STADIUM_PAGE = "https://raymondjamesstadium.com/upcomingevents";
export const TAMPA_RNB_TIMING = "Ticketmaster lists 7 p.m. ET; the stadium calendar says 7:30 p.m. Plan for the earlier time and follow your ticket. Gates open at 6 p.m.; parking lots and the ticket office open at 3 p.m.";

const PARKING_PREFIX = "https://www.parkwhiz.com/raymond-james-stadium-parking/the-r-b-tour-starring-usher-raymond-chris-brown-";
const SHOWS = [
  {
    date: "2026-12-11", label: "Fri, Dec 11", ticketId: "0D00648DEDC5E1B7",
    ticketUrl: "https://www.ticketmaster.com/the-rb-tour-starring-usher-raymond-tampa-florida-12-11-2026/event/0D00648DEDC5E1B7",
    parkingUrl: PARKING_PREFIX + "1763181/?seller_id=6419",
  },
  {
    date: "2026-12-12", label: "Sat, Dec 12", ticketId: "0D00648EC729B4A8",
    ticketUrl: "https://www.ticketmaster.com/the-rb-tour-starring-usher-raymond-chris-brown-tampa-12-12-2026/event/0D00648EC729B4A8",
    parkingUrl: PARKING_PREFIX + "1766065/?seller_id=6419",
  },
];

export function isTampaRnbTour(row) {
  return row?.event_id === TAMPA_RNB_TOUR && row.slug === TAMPA_RNB_TOUR
    && row.city === "Tampa" && row.venue === "Raymond James Stadium"
    && row.start_date === SHOWS[0].date && row.end_date === SHOWS[1].date;
}

// The stadium lists two ticket and parking destinations, not one pass. Never
// send a visitor to the old, undated Ticketmaster artist page. Date-bearing
// Ticketmaster paths also let the existing redirect reject an ended night.
export function tampaRnbTicketNights(row, today) {
  if (!isTampaRnbTour(row) || row.link_ok === false || row.event_status !== "scheduled"
    || noSaleKind(row) || !/^\d{4}-\d{2}-\d{2}$/.test(today || "")) return [];
  return SHOWS.filter((show) => show.date >= today).map((show) => ({
    ...show,
    ticketHref: isTicketmasterFamily(show.ticketUrl) ? ticketmasterGoUrl(show.ticketUrl, {
      surface: "florida_event_page", contentId: row.event_id, offerId: show.ticketId,
    }) : null,
  })).filter((show) => show.ticketHref);
}

export function tampaRnbPageRow(row) {
  if (!isTampaRnbTour(row)) return row;
  // The seller and venue disagree on show times. The exact page shows both
  // verified listings in its chooser; its generic resolver, alerts and schema
  // must not see the obsolete artist link, conflicting clock, or stale note.
  return {
    ...row, start_time: null, end_time: null, official_ticket_url: null, schedule_note: null,
    price_min: null, price_max: null, official_event_url: TAMPA_RNB_STADIUM_PAGE,
  };
}
