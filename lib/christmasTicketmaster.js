// lib/christmasTicketmaster.js: Christmas shows that are sold on Ticketmaster.
//
// Owner 2026-11-10: "if there is no StubHub, use Ticketmaster." Each entry is
// a Wayfind Christmas listing matched to Ticketmaster's own Discovery API
// listing with ALL THREE of: the same production (normalized title), the same
// venue in the same city, and a performance date inside the listing's run
// (and in its occurrence_dates when it has them). No close-name or guessed
// matches. Source: Ticketmaster events Wayfind's own /api/events feed already
// fetched and cached (wf_places_cache ev2 rows written 2026-10-12..2026-11-11),
// so building this list made zero new Ticketmaster requests.
//
// One Ticketmaster page per performance date. The button links the next date
// that has not passed (Eastern time), always through /api/ticketmaster/go so
// the Impact wrap and attribution happen server side. Commission never orders
// or ranks anything; this only decides which seller the button names.
import { isTicketmasterFamily, ticketmasterGoUrl } from "./affiliates.js";

export const CHRISTMAS_TICKETMASTER_MATCHED_AT = "2026-11-11";

export const CHRISTMAS_TICKETMASTER = Object.freeze({
  // A Christmas Carol | Margeson Theater, Orlando | Ticketmaster: "A Christmas Carol" at Margeson Theater - Orlando Shakes
  "a-christmas-carol-orlando-shakes-2026": [{ date: "2026-11-25", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvke_" }, { date: "2026-11-27", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk7Z" }, { date: "2026-11-28", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk7e" }, { date: "2026-11-29", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk7d" }, { date: "2026-12-04", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk77" }, { date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7Pe18" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk7k" }, { date: "2026-12-09", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAvk76" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // The Nutcracker | Kravis Center, West Palm Beach | Ticketmaster: "The Nutcracker" at Kravis Center - Dreyfoos Hall
  "ballet-palm-beach-nutcracker-2026": [{ date: "2026-12-04", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQ7" }, { date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQA" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQ6" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // The Nutcracker | Saenger Theatre, Pensacola | Ticketmaster: "Ballet Pensacola Presents The Nutcracker" at Pensacola Saenger Theatre
  "ballet-pensacola-nutcracker-2026": [{ date: "2026-12-18", url: "https://www.ticketmaster.com/ballet-pensacola-presents-the-nutcracker-pensacola-florida-12-18-2026/event/1B00653B1DDE8A47" }, { date: "2026-12-19", url: "https://www.ticketmaster.com/ballet-pensacola-presents-the-nutcracker-pensacola-florida-12-19-2026/event/1B00653B1E8D8C22" }, { date: "2026-12-20", url: "https://www.ticketmaster.com/ballet-pensacola-presents-the-nutcracker-pensacola-florida-12-20-2026/event/1B00653B1FB39033" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Charles Dickens' A Christmas Carol at Ruth Eckerd Hall | Ruth Eckerd Hall, Clearwater | Ticketmaster: "A Christmas Carol" at Ruth Eckerd Hall
  "christmas-carol-ruth-eckerd-2026": [{ date: "2026-12-22", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7JebZ" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Christmas with Chris Tomlin | Saenger Theatre, Pensacola | Ticketmaster: "Christmas with Chris Tomlin" at Saenger Theatre
  "christmas-with-chris-tomlin-pensacola-2026": [{ date: "2026-12-04", url: "https://www.livenation.com/event/G5viZ_on0-j6v/christmas-with-chris-tomlin" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // First Coast Nutcracker | Moran Theater, Jacksonville | Ticketmaster: "Jacksonville Symphony: First Coast Nutcracker" at Jacksonville Center for the Performing Arts - Moran Theater
  "firstcoastnutcracker-jaxsymphony-2026": [{ date: "2026-12-18", url: "https://www.ticketmaster.com/jacksonville-symphony-first-coast-nutcracker-jacksonville-florida-12-18-2026/event/220064FEB2E04D84" }, { date: "2026-12-19", url: "https://www.ticketmaster.com/jacksonville-symphony-first-coast-nutcracker-jacksonville-florida-12-19-2026/event/220064FEC7AF5C8B" }, { date: "2026-12-20", url: "https://www.ticketmaster.com/jacksonville-symphony-first-coast-nutcracker-jacksonville-florida-12-20-2026/event/220064FFBD3F5D00" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Miami City Ballet George Balanchine's The Nutcracker | Ziff Ballet Opera House, Miami | Ticketmaster: "Miami City Ballet Presents George Balanchine's The Nutcracker (Recommended for ages 4 and Up)" at Ziff Ballet Opera House-Adrienne Arsht PAC
  "miami-city-ballet-nutcracker-2026": [{ date: "2026-12-11", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7J717" }, { date: "2026-12-12", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7J71A" }, { date: "2026-12-13", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7J71p" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // The Nutcracker with Naples Ballet and the Naples Philharmonic | Hayes Hall, Naples | Ticketmaster: "Naples Ballet w/ The Nutcracker" at Artis-Naples
  "naples-ballet-nutcracker-artis-2026": [{ date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAeva8" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAve7Y" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // The Nutcracker | Steinmetz Hall, Orlando | Ticketmaster: "The Nutcracker - Orlando Ballet" at Dr. Phillips Performing Arts Center
  "orlando-ballet-nutcracker-2026": [{ date: "2026-12-04", url: "https://www.ticketmaster.com/event/Z7r9jZ1A70Muz" }, { date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1A70Muy" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1A70MCF" }, { date: "2026-12-11", url: "https://www.ticketmaster.com/event/Z7r9jZ1A70MCZ" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Dave Koz and Friends Christmas Tour | Ruth Eckerd Hall, Clearwater | Ticketmaster: "Dave Koz Christmas" at Ruth Eckerd Hall
  "ruth-eckerd-dave-koz-christmas-2026": [{ date: "2026-12-04", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7Jebv" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // A Very Broadway Christmas | Van Wezel Performing Arts Hall, Sarasota | Ticketmaster: "A Very Broadway Christmas" at Van Wezel Performing Arts Hall
  "van-wezel-a-very-broadway-christmas-2026": [{ date: "2026-12-21", url: "https://www.ticketmaster.com/event/Z7r9jZ1AA7dAF" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Cirque Musica Holiday Wonderland | Van Wezel Performing Arts Hall, Sarasota | Ticketmaster: "Cirque Musica" at Van Wezel Performing Arts Hall
  "van-wezel-cirque-musica-holiday-wonderland-2026": [{ date: "2026-12-20", url: "https://www.ticketmaster.com/event/Z7r9jZ1A7JKee" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Dave Koz and Friends Christmas Tour | Van Wezel Performing Arts Hall, Sarasota | Ticketmaster: "Dave Koz Christmas" at Van Wezel Performing Arts Hall
  "van-wezel-dave-koz-and-friends-christmas-tour-2026": [{ date: "2026-12-03", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAe7k9" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // NUTCRACKER! Magical Christmas Ballet | Van Wezel Performing Arts Hall, Sarasota | Ticketmaster: "NUTCRACKER! Magical Christmas Ballet" at Van Wezel Performing Arts Hall
  "van-wezel-nutcracker-magical-christmas-ballet-2026": [{ date: "2026-12-29", url: "https://www.ticketmaster.com/event/Z7r9jZ1AA761Z" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Volusia Civic Ballet's The Nutcracker | Peabody Auditorium, Daytona Beach | Ticketmaster: "Volusia Civic Ballet - The Nutcracker" at The Peabody Daytona Beach
  "volusia-civic-ballet-nutcracker-2026": [{ date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1AA78F8" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1AA7-aO" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Database slugs kept as their own pages (2026-12-07). These are the same
  // verified Ticketmaster events as the shorter research ids above. An empty
  // url is a night of the run with no verified partner event page. The picker
  // stops on that night instead of opening a later city.
  "naples-ballet-nutcracker-artis-naples-2026": [{ date: "2026-12-05", time: "19:00", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAeva8" }, { date: "2026-12-06", time: "14:00", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAve7Y" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  "ballet-palm-beach-nutcracker-west-palm-beach-2026": [{ date: "2026-12-04", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQ7" }, { date: "2026-12-05", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQA" }, { date: "2026-12-06", url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZyQ6" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Mahaffey, Florida Orchestra live to film. Dec 5 7:30 p.m. and Dec 6 2:00 p.m.
  // match the organizer page. Both nights are over after Dec 6, so the button hides.
  "nightmare-before-christmas-in-concert-st-petersburg-2026": [{ date: "2026-12-05", time: "19:30", url: "https://www.ticketmaster.com/nightmare-before-christmas-st-petersburg-florida-12-05-2026/event/0D0065149FE16BDE" }, { date: "2026-12-06", time: "14:00", url: "https://www.ticketmaster.com/nightmare-before-christmas-st-petersburg-florida-12-06-2026/event/0D006514A06A6D12" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Tampa nights Dec 10 and 11, and the Sunday Mahaffey shows, have no
  // Ticketmaster event page whose venue slug is that hall. A TicketNetwork
  // URL for Dec 11 named Ruth Eckerd Hall in the slug while the title said
  // the Straz, so it was not used. Dec 12 Mahaffey is verified: 2:00 p.m.
  // event 0D0064E2B6D57808 and 7:30 p.m. event 0D0064E2B6D7780D.
  "florida-orchestra-holiday-pops-tampa-bay-2026": [
    { date: "2026-12-10", time: "19:30", url: "" },
    { date: "2026-12-11", time: "19:30", url: "" },
    { date: "2026-12-12", time: "14:00", url: "https://www.ticketmaster.com/holiday-pops-st-petersburg-florida-12-12-2026/event/0D0064E2B6D57808" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
    { date: "2026-12-12", time: "19:30", url: "https://www.ticketmaster.com/holiday-pops-st-petersburg-florida-12-12-2026/event/0D0064E2B6D7780D" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
    { date: "2026-12-13", time: "14:00", url: "" },
  ], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026-12-12 (owner: finish the deep links). Each read on the venue's own
  // buy button, which links this exact Ticketmaster event (same show, hall,
  // date and start time). Browse listings first, then database pages.
  // Arts Ballet Theatre, The Nutcracker | Wells Hall at The Parker, Fort Lauderdale | Dec 18 7 PM, Dec 19 7 PM, Dec 20 3 PM
  "arts-ballet-nutcracker-parker-2026": [{ date: "2026-12-18", time: "19:00", url: "https://www.ticketmaster.com/arts-ballet-theatre-presents-the-nutcracker-ft-lauderdale-florida-12-18-2026/event/0D0064E6E709E6F5" }, { date: "2026-12-19", time: "19:00", url: "https://www.ticketmaster.com/arts-ballet-theatre-presents-the-nutcracker-ft-lauderdale-florida-12-19-2026/event/0D0064E6E70DE6FF" }, { date: "2026-12-20", time: "15:00", url: "https://www.ticketmaster.com/arts-ballet-theatre-presents-the-nutcracker-ft-lauderdale-florida-12-20-2026/event/0D0064E6E710E707" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Celtic Angels Christmas | Wells Hall at The Parker, Fort Lauderdale | Wed Dec 23 7 PM
  "celtic-angels-christmas-parker-2026": [{ date: "2026-12-23", time: "19:00", url: "https://www.ticketmaster.com/event/0D0064C2A5C198F3" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Kenny G, The Miracles Holiday and Hits Tour | Au-Rene Theater, Broward Center | Sun Dec 13 7 PM
  "kenny-g-miracles-holiday-and-hits-tour-fort-lauderdale-2026": [{ date: "2026-12-13", time: "19:00", url: "https://www.ticketmaster.com/kenny-g-the-miracles-holiday-and-ft-lauderdale-florida-12-13-2026/event/0D006519A5295803" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Trans-Siberian Orchestra, The Ghosts Of Christmas Eve | VyStar Veterans Memorial Arena | Thu Dec 17 7 PM (linked from trans-siberian.com)
  "trans-siberian-orchestra-jacksonville-2026": [{ date: "2026-12-17", time: "19:00", url: "https://www.ticketmaster.com/transsiberian-orchestra-the-ghosts-of-christmas-jacksonville-florida-12-17-2026/event/2200651CB8B35463" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Trans-Siberian Orchestra | Kia Center, Orlando | Sat Dec 19 2:30 PM. Moved here from lib/eventTicketmasterExact.js so the Christmas page card names the same seller as the event page
  "trans-siberian-orchestra-orlando-2026": [{ date: "2026-12-19", time: "14:30", url: "https://www.ticketmaster.com/transsiberian-orchestra-the-ghosts-of-christmas-orlando-florida-12-19-2026/event/2200650DC5CE36DD" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // White Tie Rock Ensemble, A White Tie Christmas | Pensacola Bay Center | Fri Dec 18 7:30 PM
  "white-tie-christmas-pensacola-2026": [{ date: "2026-12-18", time: "19:30", url: "https://www.ticketmaster.com/white-tie-rock-ensemble-a-white-pensacola-florida-12-18-2026/event/1B00653097CAA994" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Jim Brickman: A Christmas Celebration | Pensacola Saenger Theatre | Wed Dec 23 7 PM (2026-12-22 sweep; not the cancelled Green Room Lounge listing)
  "jim-brickman-christmas-celebration-pensacola-2026": [{ date: "2026-12-23", time: "19:00", url: "https://www.ticketmaster.com/jim-brickman-a-christmas-celebration-pensacola-florida-12-23-2026/event/1B00651BE3F0C184" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // 2026-12-24 sweep (owner "FIX IT"): matched on name, date, start time and hall in the live Ticketmaster feed.
  // Cirque Musica Holiday Wonderland | Wells Hall at The Parker, Fort Lauderdale | Sun Dec 27, first of two shows, 2 PM
  "cirque-musica-holiday-wonderland-fort-lauderdale-2026": [{ date: "2026-12-27", time: "14:00", url: "https://www.ticketmaster.com/cirque-musica-holiday-wonderland-produced-by-ft-lauderdale-florida-12-27-2026/event/0D0064E2C31186D7" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Jen Kramer's Magical Holiday Show | Wells Hall at The Parker | Mon Dec 28 3 PM
  "jen-kramer-magical-holiday-show-fort-lauderdale-2026": [{ date: "2026-12-28", time: "15:00", url: "https://www.ticketmaster.com/jen-kramers-magical-holiday-show-ft-lauderdale-florida-12-28-2026/event/0D0064D9B4F89933" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Christmas Family Ball | Amaturo Theater at Broward Center | Tue Dec 29 6 PM
  "christmas-family-ball-fort-lauderdale-2026": [{ date: "2026-12-29", time: "18:00", url: "https://www.ticketmaster.com/christmas-family-ball-ft-lauderdale-florida-12-29-2026/event/0D00654DCBF79DE4" }], // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
});

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// The Ticketmaster page for the listing's next performance on or after
// `today`, or null (no match, every matched date has passed, or a bad row).
function nextTicketmasterNight(eventId, today) {
  const dates = CHRISTMAS_TICKETMASTER[eventId];
  if (!Array.isArray(dates) || !DATE_RX.test(String(today || ""))) return null;
  const upcoming = dates
    .filter((d) => d && DATE_RX.test(d.date) && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.time || "").localeCompare(String(b.time || "")));
  if (!upcoming.length) return null;
  const night = upcoming[0].date;
  // A blank url is a real performance with no verified partner page. Do not
  // skip it and open a later night in another city.
  return upcoming.find((d) => d.date === night && isTicketmasterFamily(d.url)) || null;
}
export function christmasTicketmasterUrl(eventId, today) {
  const next = nextTicketmasterNight(eventId, today);
  return next ? next.url : null;
}
// The date of the Ticketmaster night christmasTicketmasterUrl opens, or null.
export function christmasTicketmasterNextDate(eventId, today) {
  const next = nextTicketmasterNight(eventId, today);
  return next ? next.date : null;
}

// The CTA ticketAction renders, or null. Same shape as its other affiliate CTAs.
export function christmasTicketmasterAction(card, today, surface) {
  const id = card && (card.id || card.event_id);
  const url = id ? christmasTicketmasterUrl(id, today) : null;
  if (!url) return null;
  const href = ticketmasterGoUrl(url, { surface, contentId: id, offerId: id });
  if (!href) return null;
  return { kind: "affiliate", href, label: "Get Tickets", via: "Event tickets at Ticketmaster", provider: "ticketmaster", product: "event-ticket" };
}

// A secondary Ticketmaster choice for a pinned show whose main button is
// something else (a registry partner or the official page). Same exact match,
// same redirect. null when there is no match.
export function christmasTicketmasterOption(card, today, surface) {
  const a = christmasTicketmasterAction(card, today, surface);
  return a ? { provider: "ticketmaster", label: "Ticketmaster", href: a.href } : null;
}
