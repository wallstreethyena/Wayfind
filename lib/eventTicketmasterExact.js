// lib/eventTicketmasterExact.js — exact Ticketmaster event pages for curated
// event pages whose ticket field is a team, bowl or venue site that pays no
// commission (2026-12-12, owner: "add more deep link to go wayfind and
// analyze why we are not selling anything").
//
// Why: PostHog commerce_cta_clicked, Nov 12 to Dec 11: 198 of about 480 real
// ticket taps went to organizer sites, which never earn. The Jaguars game and
// every Florida bowl game sent the buy button to a schedule or "tickets" page
// although Ticketmaster (Impact, program active) sells the exact game.
//
// Membership rule, same as lib/christmasTicketmaster.js: one Ticketmaster
// event page per performance, matched on ALL THREE of the same event, the same
// venue in the same city, and the same date AND start time as the wf_events
// row. Each was read on ticketmaster.com search results on 2026-12-12 (game,
// not the parking, club pass, VIP add-on or standing room listing). No
// close-name or guessed matches. Commission never orders or ranks anything;
// this only decides which seller the existing buy button names.
//
// Every click goes through /api/ticketmaster/go (ticketmasterGoUrl), where the
// Impact wrap and attribution happen server side.
import { isTicketmasterFamily } from "./affiliates.js";

export const EVENT_TICKETMASTER_EXACT_MATCHED_AT = "2026-12-12";

export const EVENT_TICKETMASTER_EXACT = Object.freeze({
  // Jacksonville Jaguars vs. Pittsburgh Steelers | EverBank Stadium | Mon Dec 14 8:15 PM
  "jacksonville-jaguars-vs-pittsburgh-steelers-2026": [{ date: "2026-12-14", time: "20:15", url: "https://www.ticketmaster.com/jacksonville-jaguars-vs-pittsburgh-steelers-jacksonville-florida-12-14-2026/event/2200646A91FD4D8B" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026 Cure Auto Insurance Boca Raton Bowl | Flagler Credit Union Stadium | Fri Dec 18 11:00 AM
  "boca-raton-bowl-2026": [{ date: "2026-12-18", time: "11:00", url: "https://www.ticketmaster.com/2026-cure-auto-insurance-boca-raton-boca-raton-florida-12-18-2026/event/0D00655ED237BC41" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026 Union Home Mortgage Gasparilla Bowl | Raymond James Stadium | Fri Dec 18 2:30 PM
  "gasparilla-bowl-tampa-2026": [{ date: "2026-12-18", time: "14:30", url: "https://www.ticketmaster.com/2026-union-home-mortgage-gasparilla-bowl-tampa-florida-12-18-2026/event/0D0065419C7A8E43" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026 StaffDNA Cure Bowl | Acrisure Bounce House, Orlando | Tue Dec 22 5:00 PM
  "cure-bowl-orlando-2026": [{ date: "2026-12-22", time: "17:00", url: "https://www.ticketmaster.com/2026-staffdna-cure-bowl-georgia-southern-orlando-florida-12-22-2026/event/220064E6BDD42769" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Pop-Tarts Bowl | Camping World Stadium, Orlando | Tue Dec 29 5:30 PM
  "pop-tarts-bowl-orlando-2026": [{ date: "2026-12-29", time: "17:30", url: "https://www.ticketmaster.com/poptarts-bowl-oklahoma-state-vs-clemson-orlando-florida-12-29-2026/event/220064BDD36185F4" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 82nd Annual TaxSlayer Gator Bowl | EverBank Stadium, Jacksonville | Wed Dec 30 11:30 AM
  "taxslayer-gator-bowl-jacksonville-2026": [{ date: "2026-12-30", time: "11:30", url: "https://www.ticketmaster.com/82nd-annual-taxslayer-gator-bowl-louisville-jacksonville-florida-12-30-2026/event/2200648C32098C4D" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026 ReliaQuest Bowl | Raymond James Stadium, Tampa | Thu Dec 31 12:00 PM
  "reliaquest-bowl-tampa-2026": [{ date: "2026-12-31", time: "12:00", url: "https://www.ticketmaster.com/2026-reliaquest-bowl-florida-gators-v-tampa-florida-12-31-2026/event/0D00656291C539A9" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Ethos Citrus Bowl | Camping World Stadium, Orlando | Sat Jan 2 12:00 PM
  "citrus-bowl-orlando-2027": [{ date: "2027-01-02", time: "12:00", url: "https://www.ticketmaster.com/ethos-citrus-bowl-oklahoma-vs-wisconsin-orlando-florida-01-02-2027/event/220064A1A17B6E62" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2027 CFP Semifinal at the Capital One Orange Bowl | Hard Rock Stadium | Thu Jan 14 7:30 PM (row has no start time)
  "orange-bowl-cfp-semifinal-miami-gardens-2027": [{ date: "2027-01-14", time: "", url: "https://www.ticketmaster.com/2027-cfp-semifinal-at-the-capital-miami-florida-01-14-2027/event/0D006530844241AE" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // MANILOW: The Last Orlando Concert | Kia Center | Thu Jan 21 7:00 PM
  "barry-manilow-last-orlando-concert-2027": [{ date: "2027-01-21", time: "19:00", url: "https://www.ticketmaster.com/manilow-the-last-orlando-concert-orlando-florida-01-21-2027/event/2200632CCE031F54" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Jodeci, 35th Anniversary Tour | Mahaffey Theater, St. Petersburg | Sun Dec 13 7:00 PM
  "jodeci-35th-anniversary-tour-st-petersburg-2026": [{ date: "2026-12-13", time: "19:00", url: "https://www.ticketmaster.com/jodeci-35th-anniversary-tour-of-forever-st-petersburg-florida-12-13-2026/event/0D0064F6BA6272D5" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Jodeci, 35th Anniversary Tour | Florida Theatre, Jacksonville | Tue Dec 15 8:00 PM
  "jodeci-35th-anniversary-tour-jacksonville-2026": [{ date: "2026-12-15", time: "20:00", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZ3FU" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026-12-12 second pass. Each linked from the venue's or promoter's own buy
  // button (or Ticketmaster's artist listing) as this exact event.
  // David Bisbal, Tour Eternos 2026 | Hard Rock Live Orlando | Fri Dec 18 8 PM (the Dec 19 Miami date is a different city)
  "david-bisbal-tour-eternos-orlando-2026": [{ date: "2026-12-18", time: "20:00", url: "https://www.ticketmaster.com/david-bisbal-tour-eternos-2026-orlando-florida-12-18-2026/event/220064BAC7095731" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Ryan Castro, Los Chorros con Richy Tour | Kaseya Center, Miami | Sat Dec 19 8:30 PM
  "ryan-castro-los-chorros-con-richy-tour-miami-2026": [{ date: "2026-12-19", time: "20:30", url: "https://www.ticketmaster.com/ryan-castro-presents-los-chorros-con-miami-florida-12-19-2026/event/0D00653713DFF955" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Maroon 5 | Hard Rock Live, Hollywood | Mon Dec 28 and Tue Dec 29, 8 PM
  "maroon-5-hollywood-2026": [{ date: "2026-12-28", time: "20:00", url: "https://www.ticketmaster.com/event/0D006532A1F78D5A" }, { date: "2026-12-29", time: "20:00", url: "https://www.ticketmaster.com/event/0D006532A41B91DA" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Steve Martin and Martin Short | Hard Rock Live, Hollywood | Fri Jan 15 8 PM
  "steve-martin-martin-short-hollywood-2027": [{ date: "2027-01-15", time: "20:00", url: "https://www.ticketmaster.com/event/0D006522A5768050" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Monster Energy AMA Supercross | Raymond James Stadium, Tampa | Sat Feb 6 6:30 PM (the race, not the FanFest listing)
  "monster-energy-ama-supercross-tampa-2027": [{ date: "2027-02-06", time: "18:30", url: "https://www.ticketmaster.com/monster-energy-ama-supercross-tampa-florida-02-06-2027/event/0D006507E860AB72" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // AMA Daytona Supercross | Daytona International Speedway | Sat Mar 6 7 PM (row has no start time)
  "monster-energy-ama-supercross-daytona-2027": [{ date: "2027-03-06", time: "19:00", url: "https://www.ticketmaster.com/ama-daytona-supercross-daytona-beach-florida-03-06-2027/event/2200652BD4745E31" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // IMSA Rolex 24, 4-Day Admission | Daytona International Speedway | Jan 28 to 31 (the whole event, not a single-day pass)
  "rolex-24-at-daytona-2027": [{ date: "2027-01-28", time: "", url: "https://www.ticketmaster.com/imsa-rolex-24-4day-admission-daytona-beach-florida-01-28-2027/event/220064D6BCCB239D" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2027 Sun Belt Basketball Championships, 14 Session Package | Pensacola Bay Center | Mar 2 to 8 (every session; single sessions are separate listings)
  "sun-belt-basketball-championships-pensacola-2027": [{ date: "2027-03-02", time: "", url: "https://www.ticketmaster.com/2027-sun-belt-basketball-conference-championships-pensacola-florida-03-02-2027/event/1B0065499BB1DDEC" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
});

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// The exact Ticketmaster page for the row's next performance on or after
// `today`, or null (no match, every matched date has passed, or a bad row).
export function eventTicketmasterExactUrl(eventId, today) {
  const key = String(eventId || "").replace(/^wfc:/, "");
  const dates = Object.hasOwn(EVENT_TICKETMASTER_EXACT, key) ? EVENT_TICKETMASTER_EXACT[key] : null;
  if (!Array.isArray(dates) || !DATE_RX.test(String(today || ""))) return null;
  const next = dates
    .filter((d) => d && DATE_RX.test(d.date) && d.date >= today && isTicketmasterFamily(d.url))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.time || "").localeCompare(String(b.time || "")))[0];
  return next ? next.url : null;
}
