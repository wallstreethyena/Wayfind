import { siteTodayStr } from "./siteTime.js";

// Ticketmaster's Discovery ID identifies the live record; its retail ID identifies the handoff.
const shows = [
  {
    id: "tm_vvG1VZ_9DxOWaY", retailId: "0D00657EE283D270", city: "Tampa",
    venue: "Raymond James Stadium", concertDate: "2027-07-09",
    streetAddress: "4201 North Dale Mabry Highway", postalCode: "33607",
    artistPresale: "The artist and VIP package presales for eligible fans run from Wednesday, December 9 at 10 a.m. through Thursday, December 10 at 10 p.m.",
  },
  {
    id: "tm_vvG1VZ_bGl7BW-", retailId: "0D0065832B13AF61", city: "Miami",
    venue: "loanDepot park", concertDate: "2027-07-11",
    streetAddress: "501 Marlins Way", postalCode: "33125",
  },
].map(show => ({
  ...show,
  fullAddress: `${show.streetAddress}, ${show.city}, FL ${show.postalCode}`,
  href: `/events/${show.city.toLowerCase()}/forrest-frank-the-jesus-generation-world-tour--${show.id}`,
}));

function saleWeek(today) {
  return today >= "2026-12-05" && today <= "2026-12-11";
}

export function forrestFrankSaleWeekShows(today = siteTodayStr()) {
  return saleWeek(today) ? shows : [];
}

export function forrestFrankShow(event, today = siteTodayStr()) {
  const show = shows.find(show => show.id === event?.id);
  if (!show || event.date !== show.concertDate || today > show.concertDate
    || !/^19:00(?::00)?$/.test(event.time) || event.venue?.toLowerCase() !== show.venue.toLowerCase()
    || event.city?.toLowerCase() !== show.city.toLowerCase()
    || /cancel|postpon|reschedul|sold.?out/i.test(event.status || "")) return null;
  // Ticketmaster reports offsale before the verified presales begin.
  if (/off[ _-]?sale/i.test(event.status || "") && !saleWeek(today)) return null;
  let ticket;
  try { ticket = new URL(event.url); } catch { return null; }
  if (ticket.origin !== "https://www.ticketmaster.com" || !ticket.pathname.replace(/\/$/, "").endsWith("/event/" + show.retailId)) return null;
  const saleSchedule = saleWeek(today) ? [
    show.artistPresale,
    "Venue, promoter and radio presales run Thursday, December 10 from 10 a.m. to 10 p.m.",
    "The general public sale starts Friday, December 11 at 10 a.m.",
  ].filter(Boolean).join(" ") : null;
  return { ...show, saleSchedule };
}
