// An event that has finished keeps its page (owner, 2026-11-25). Before this
// its URL answered "page not found" (447 such URLs in Search Console), which
// throws away the ranking next year's edition needs. The page says plainly
// that it ended, offers the organizer's site for future dates, and points to
// what is on next nearby. No Event structured data for a finished event:
// Google wants Event markup only for an upcoming event. A cancelled or
// postponed one keeps minimal markup with its eventStatus (see below).
import { dateRangeLabel, eventWebsiteUrl } from "../../../lib/curatedEvents";
import { eventTitleWithYear } from "../../../lib/eventTitle.js";
import { nextLocalOuting, regionalOuting } from "../../../lib/eventNextOuting.js";
import { christmasTopicForEvent, christmasTopicPath } from "../../../lib/christmasTopicPages.js";
import { addressLine, appleDirectionsUrl } from "../../../lib/placeWhere.js";
import { safeUrl } from "../../../lib/links.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import EventNearbyPicks from "../../components/EventNearbyPicks.js";
import EventRelatedPicks from "../../components/EventRelatedPicks.js";
import StayNearbyStrip from "../../components/StayNearbyStrip.js";
import { EVENT_ENDED_HEADING, EVENT_ENDED_SURFACE, endedStillOnIntro } from "../../../lib/eventNearbyPicks.js";
import { ENDED_STAY_SURFACE } from "../../../lib/endedEventStay.js";
import { homesSurfaceFor } from "../../../lib/stayNearby.js";

const S = {
  page: { maxWidth: 720, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.65, minHeight: "70vh" },
  crumbs: { fontSize: 13, color: "#8B949E", margin: "0 0 14px" },
  crumbLink: { color: "#8B949E", textDecoration: "none" },
  h1: { fontSize: "clamp(26px,6.5vw,36px)", lineHeight: 1.2, margin: "0 0 10px", color: "#fff", fontFamily: "Georgia,serif" },
  ended: { display: "inline-block", margin: "0 0 14px", padding: "4px 10px", borderRadius: 999, background: "#2a1f12", color: "#fbbf24", fontSize: 13, fontWeight: 800 },
  p: { margin: "0 0 14px", fontSize: 15.5, color: "#cbd5df" },
  btnRow: { display: "flex", flexWrap: "wrap", gap: 10, margin: "6px 0 26px" },
  btn: { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 16px", borderRadius: 12, border: "1px solid #2d3743", background: "#151c25", color: "#E6EDF3", fontWeight: 800, fontSize: 14.5, textDecoration: "none" },
  h2: { fontSize: 20, margin: "0 0 10px", color: "#fff" },
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: { padding: "10px 0", borderBottom: "1px solid #1d2630" },
  itemLink: { color: "#fff", fontWeight: 700, textDecoration: "none" },
  itemMeta: { display: "block", fontSize: 13.5, color: "#8B949E" },
};

// Completed rows bypass the live Christmas overrides. Keep the 2026 archive
// factual without reopening directions, tickets or after-event suggestions.
const PARADE_ARCHIVES = {
  "sarasota-holiday-boat-parade-of-lights-2026": {
    venue: "Sarasota Bay",
    summary: "The city listed the 40th annual parade from 6 to 9 p.m. Eastern. Bayfront Island Park, 5 Bayfront Drive, Sarasota, FL 34236, was a free viewing spot. Dinner reservations at Marina Jack were separate.",
  },
  "brandon-parade-of-lights-2026": {
    summary: "The scheduled start was 5:30 p.m. Eastern at Oakfield Drive and South Lakewood Drive. The route crossed Kings Avenue and ended at Oakfield and Vonderburg. The organizer listed closures on South Lakewood from State Road 60 to Brandon Parkway from 2 to 7 p.m., and on Oakfield from South Lakewood to Vonderburg and from Vonderburg to Parsons from 4 to 8:30 p.m. Reopening times were estimates.",
  },
  "manatee-river-boat-parade-2026": {
    summary: "Public viewing was free at the Green Bridge and Palmetto Pier. The organizer listed a sundown departure, with 5:30 p.m. staging and a 6 p.m. Eastern roll call for captains. The organizer gave no exact passage time for either public spot. Private viewing parties were separate.",
  },
};

// 2026-12-05 (SEO engine): the same page also serves an event the organizer
// called off (event_status "cancelled" or "postponed", set by the event truth
// system), so the search answer is "it was cancelled", not "page not found".
export function endedStatusWord(e) {
  const status = String((e && e.event_status) || "").toLowerCase();
  if (status === "cancelled" || status === "canceled") return "Cancelled";
  if (status === "postponed") return "Postponed";
  if (status === "rescheduled") return "Rescheduled";
  return "Ended";
}

export function endedEventDescription(e) {
  const when = dateRangeLabel(e);
  const name = eventTitleWithYear(e.event_name, e.year);
  const word = endedStatusWord(e);
  const place = e.city || "Florida";
  const date = when ? `, ${word === "Rescheduled" ? "originally " : ""}set for ${when},` : "";
  const status = word === "Ended"
    ? `${name} in ${place} has ended${when ? ` (${when})` : ""}.`
    : `${name} in ${place}${date} has been ${word.toLowerCase()}.`;
  const next = word === "Ended" ? (archiveWebsite(e) ? "See the organizer's site for future dates and what is on next nearby." : "See what is on next nearby.")
    : word === "Cancelled" ? "See the organizer's update and what is on next nearby."
    : word === "Postponed" ? "New dates are not confirmed yet. See what is on next nearby."
    : "Check the organizer's updated dates and nearby events.";
  // Keep the event identity and status intact even for unusually long names.
  if (status.length > 155) return word === "Ended" ? `${name} has ended.` : `${name} has been ${word.toLowerCase()}.`;
  return status.length + 1 + next.length <= 155 ? `${status} ${next}` : status;
}

// The dated organizer pages retired after the event. Keep historical URLs
// in the source record and prefer a new official URL if the organizer adds one.
// Use null only when the expired listing has no verified replacement.
const retiredSites = {
  // The single December 26 listing still loads, but only the calendar has future dates.
  "plantation-baptist-christmas-lights-acres-2026": ["https://www.plantationbaptist.org/events/244192142", "https://www.plantationbaptist.org/#events"],
  // Rechecked the archived editions on December 28.
  "frrm-north-pole-express-2026": ["https://www.frrm.org/north-pole-express/", "https://www.frrm.org/"],
  "holiday-milk-mart-orlando-2026": ["https://www.orlando.gov/Events/Holiday-Milk-Mart", null],
  "holiday-nights-celebration-sunset-walk-kissimmee-2026": ["https://sunsetwalk.com/events/holiday-nights/", null],
  "jen-kramer-magical-holiday-show-jacksonville-2026": ["https://www.visitjacksonville.com/events/jen-kramer/", null],
  "jingle-bar-jacksonville-2026": ["https://www.visitjacksonville.com/events/the-jingle-bar-jacksonville/", null],
  "oh-what-fun-holiday-festival-lake-nona-2026": ["https://www.orlando.gov/Events/Oh-What-Fun-Holiday-Festival", null],
  "orlando-ballet-nutcracker-2026": ["https://orlandoballet.org/performances-events/the-nutcracker/", "https://orlandoballet.org/performances-events/"],
  "tampa-bay-festival-of-lights-dover-2026": ["https://www.hillsboroughcountyfair.com/events/2026/fol-2026-fol", null],
  "a-ghoulish-gathering-2026": ["https://www.thevenicesymphony.org/tvs-events/a-ghoulish-gathering/", "https://www.thevenicesymphony.org/"],
  "achieva-clearwater-turkey-trot-2026": ["https://www.myclearwater.com/Events-and-Meetings/Achieva-Clearwater-Turkey-Trot", null],
  "bark-and-brew-2026": ["https://www.cityofoviedo.net/698/Bark-and-Brew", "https://www.cityofoviedo.net/calendar.aspx"],
  "cane-boil-and-fiddle-fest-gainesville-2026": ["https://www.visitgainesville.com/event/cane-boil-and-fiddle-fest/", null],
  "castillo-paranormal-investigation-2026": ["https://www.floridashistoriccoast.com/events/paranormal-investigation-at-the-old-fort/", null],
  "christmas-on-the-coast-pensacola-childrens-chorus-2026": ["https://www.visitpensacola.com/events/christmas-on-the-coast1/", null],
  "cirque-musica-holiday-wonderland-ocala-2026": ["https://csculturalcenter.com/events/cirque-musica-holiday/", "https://csculturalcenter.com/"],
  "clearwater-festival-of-trees-2026": ["https://www.myclearwater.com/News-Feed/Festive-Fall-Events-in-Clearwater", null],
  "cliff-dorsey-home-for-holidays-2026": ["https://www.visitgainesville.com/event/country-christmas-music-with-cliff-dorsey/2026-12-06/2/", null],
  "country-critters-fall-festival-parrish-2026": ["https://www.countrycrittersfl.com/events/fall-festival-2026-10-24", "https://www.countrycrittersfl.com/"],
  "crystal-river-scarecrow-fest-2026": ["https://www.crystalriverfl.org/special/page/scarecrow-fest-rescheduled", "https://www.crystalriverfl.org/calendar.aspx"],
  "diamonds-in-the-rust-fall-market-2026": ["https://diamonddranchinc.com/event/diamonds-in-the-rust-fall-market/", "https://diamonddranchinc.com/"],
  "disney-worlds-collide-concert-tour-tampa-2026": ["https://www.benchmarkintlarena.com/event/disney-worlds-collide-2026/", "https://www.benchmarkintlarena.com/"],
  "dtolive-holidays-lake-eola-2026": ["https://www.orlando.gov/Events/DTOLive-for-the-Holidays-2026", "https://www.downtownorlando.com/Fun/Things-to-Do/Downtown-for-the-Holidays"],
  "eli-brown-halloween-night-2026": ["https://www.theritzybor.com/event/halloween2026/", "https://www.theritzybor.com/"],
  "eustis-winter-fest-and-parade-2026": ["https://www.eustis.org/Residents/Events/Winter-Fest", "https://www.eustis.org/"],
  "fall-navarre-market-2026": ["https://apexshowsandevents.com/11%2F7-fall-navarre-market", "https://apexshowsandevents.com/"],
  "farmer-mike-s-fall-fest-and-corn-maze-2026": ["https://www.farmermikesupick.com/farmermikesfallfest26", "https://www.farmermikesupick.com/"],
  "fear-circus-unleashed-2026": ["https://www.ohpark.com/event/fear-circus-unleashed/tm_17fov0g6cx23vnj/", "https://www.ohpark.com/"],
  "fear-fest-grounds-riverview-2026": ["https://www.spookyhalloweenfestival.com/", null],
  "flamingo-gardens-harvest-festival-2026": ["https://flamingogardens.org/events-calendar/harvest-festival-weekends/", "https://flamingogardens.org/"],
  "for-king-and-country-tampa-2026": ["https://www.benchmarkintlarena.com/event/for-king-country/", "https://www.benchmarkintlarena.com/"],
  "gatorland-gators-ghosts-goblins-2026": ["https://www.gatorland.com/gators-ghosts-goblins-halloween-2026/", "https://www.gatorland.com/"],
  "ghostbusters-in-concert-van-wezel-2026": ["https://www.vanwezel.org/events/detail/ghostbusters-in-concert", null],
  "ghosts-of-fort-pierce-past-walking-tours-fort-pierce-2026": ["https://mainstreetfortpierce.org/ghost-walk", "https://mainstreetfortpierce.org/"],
  "ghoulapalooza-2026": ["https://www.riverfrontesplanade.com/upcoming-events/ghoulapalooza-1", "https://www.riverfrontesplanade.com/"],
  "grand-boulevard-holiday-parade-2026": ["https://www.visitsouthwalton.com/events/grand-boulevard-hometown-holiday-parade/", null],
  "gta-vi-the-festival-miami-2026": ["https://rockstargames.com/VI/gtavi-thefestival", null],
  "halloween-light-shows-at-winter-garden-city-hall-2026": ["https://www.wgfl.gov/911/Halloween-Light-Shows-on-City-Hall-2026", "https://www.wgfl.gov/calendar.aspx"],
  "halloween-pirate-treasure-hunt-aboard-the-black-raven-2026": ["https://www.floridashistoriccoast.com/events/haunted-treasure-hunt/", null],
  "haunted-jail-trail-2026": ["https://www.visitspacecoast.com/event/haunted-jail-trail/2026-10-23/", null],
  "holiday-harmonies-xiii-2026": ["https://www.visitgainesville.com/event/holiday-harmonies-xiii-a-story-of-holly-and-ivy-a-cappella-concert/", null],
  "holiday-spectacular-st-johns-town-center-2026": ["https://www.visitjacksonville.com/events/holiday-spectacular-at-st-johns-town-center/", null],
  "hyrox-tampa-2026": ["https://hyrox.com/event/hyrox-tampa/", null],
  "jingle-bell-family-fun-fest-clearwater-2026": ["https://www.myclearwater.com/Events-and-Meetings/Jingle-Bell-Family-Fun-Fest", null],
  "krampusnacht-american-german-club-2026": ["https://americangermanclub.org/event/krampusnac-ht/", "https://americangermanclub.org/"],
  "lake-wales-christmas-parade-2026": ["https://www.lakewalesfl.gov/calendar.aspx?EID=11914", "https://www.lakewalesfl.gov/calendar.aspx"],
  "leesburg-light-up-venetian-gardens-2026": ["https://lakecountyfl.gov/calendar/27903", null],
  "light-up-ocala-2026": ["https://www.ocalafl.gov/government/city-departments-i-z/recreation-parks/events/light-up-ocala", null],
  "making-spirits-bright-parade-clearwater-beach-2026": ["https://www.myclearwater.com/Events-and-Meetings/Making-Spirits-Bright-Parade", null],
  "nfso-holiday-pops-candlelight-christmas-2026": ["https://mattiekellyartscenter.org/event/nfso-holiday-pops-a-candlelight-christmas/", "https://mattiekellyartscenter.org/"],
  "nightmare-on-7th-boiler-house-2026": ["https://www.theritzybor.com/event/nightmareon7th-2026/", "https://www.theritzybor.com/"],
  "nightmare-on-channelside-2026": ["https://www.benchmarkintlarena.com/event/noc-2026/", "https://www.benchmarkintlarena.com/"],
  "nightmare-on-orange-2026": ["https://www.thecourtesybar.com/nightmareonorange", "https://www.thecourtesybar.com/"],
  "nsb-spark-the-spirit-2026": ["https://www.visitnsbfl.com/events/e/spark-the-spirit-6ac61d976667e463505dcd4b", null],
  "olga-tanon-el-gran-combo-tampa-2026": ["https://www.yuenglingcenter.com/event/olga-tanon-el-gran-combo/", "https://www.yuenglingcenter.com/"],
  "oviedo-winter-parade-2026": ["https://www.cityofoviedo.net/994/Winter-Parade", "https://www.cityofoviedo.net/calendar.aspx"],
  "owl-o-ween-largo-2026": ["https://www.playlargo.com/special_events_detail_T40_R141.php", "https://www.playlargo.com/"],
  "palm-beach-gardens-fall-festival-palm-beach-gardens-2026": ["https://pbgfl.gov/743/Fall-Festival", "https://pbgfl.gov/Calendar.aspx"],
  "panacea-blue-crab-festival-2026": ["https://www.visitpanacea.org/blue-crab-festival", "https://www.visitpanacea.org/"],
  "parrish-pumpkin-patch-express-2026": ["https://www.frrm.org/pumpkin-patch-express", "https://www.frrm.org/"],
  "port-orange-holiday-parade-2026": ["https://www.visitnsbfl.com/events/e/2026-47th-annual-holiday-parade-6aba3f96d4e7f77105e2f903", null],
  "promenade-halloween-costume-contest-2026": ["https://www.visitorlando.com/event/annual-halloween-costume-contest/31937/", null],
  "red-bull-dance-your-style-2026-09-19": ["https://www.tampa.gov/events/red-bull-dance-your-style-national-final/192686", null],
  "red-bull-dance-your-style-battle-day-ybor-2026": ["https://www.theritzybor.com/event/redbull2026/", "https://www.theritzybor.com/"],
  "riverside-avondale-luminaria-2026": ["https://riversideavondale.org/event/luminaria-2026/", null],
  "santas-arrival-holiday-tree-lighting-destin-commons-2026": ["https://destincommons.com/happenings-events/santas-arrival-holiday-tree-lighting/", "https://destincommons.com/"],
  "saturday-morning-market-2026-10-03": ["https://saturdaymorningmarket.com/events-calendar/9-26-2026-market-closed/", null],
  "silvestre-dangond-yuengling-center-2026": ["https://www.yuenglingcenter.com/event/silvestre-dangond-2026/", "https://www.yuenglingcenter.com/"],
  "st-pete-pier-fall-festival-2026": ["https://stpetepier.org/signature-event/st-pete-fall-festival/", null],
  "tanger-daytona-tree-lighting-2026": ["https://www.daytonabeach.com/event/annual-tree-lighting-ceremony/55963/", null],
  "tapesgiving-clearwater-2026": ["https://www.myclearwater.com/Events-and-Meetings/Tape-B-Presents-Tapesgiving", null],
  "the-haunt-fever-dream-2026": ["https://www.tormentedtrails.com/", null],
  "thriller-halloween-bar-crawl-pointe-orlando-2026": ["https://www.visitorlando.com/event/2nd-annual-thriller-halloween-bar-crawl/34203/", null],
  "tree-lighting-2026": ["https://www.pbgfl.gov/747/Tree-Lighting", null],
  "tyla-yuengling-center-2026": ["https://www.yuenglingcenter.com/event/tyla-2026/", "https://www.yuenglingcenter.com/"],
  "weezer-the-gathering-tampa-2026": ["https://www.benchmarkintlarena.com/event/weezer-2026/", "https://www.benchmarkintlarena.com/"],
  "winter-wonderland-baldwin-park-orlando-2026": ["https://www.orlando.gov/Events/Winter-Wonderland-Extravaganza-at-Baldwin-Park-Village", null],
  "zoo-boo-zoo-miami-2026": ["https://www.zoomiami.org/zoo-boo", "https://www.zoomiami.org/upcoming-events"],
  "zoo-miami-monster-masquerade-2026": ["https://www.zoomiami.org/monster", "https://www.zoomiami.org/upcoming-events"],
  "mosi-santa-in-space-2026": ["https://mosi.org/event/santa-in-space/", "https://mosi.org/events/"],
  "boxi-park-veterans-day-weekend-2026": ["https://boxiparklakenona.com/event-schedule/veterans-day-weekend/", "https://boxiparklakenona.com/event-schedule/"],
  "gainesville-hippodrome-christmas-carol-2026": ["https://www.visitgainesville.com/event/a-christmas-carol-at-the-hippodrome/2026-12-20/", "https://thehipp.org/"],
};

// A finished event's button says "Organizer's site for future dates". A
// booking page for one past session is not that: Galuppi's Dec 6 Santa's
// Workshop Brunch link (reviewer, Dec 28) or an Eventbrite listing for a
// single Sunday would send a reader to a sold page dressed as next dates. So
// for an Ended event only the organizer's own event page counts, and never
// when it is the ticket link, a one-off listing host, or a URL whose path
// names a date on or before the event's last day.
const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const pad2 = (n) => String(n).padStart(2, "0");
function normUrl(u) {
  return String(u || "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
}
// Dates written in a URL path, as YYYY-MM-DD strings. A month-day without a
// year takes the event's year. Only what the path spells out; nothing guessed.
export function urlPathDates(url, year) {
  let path;
  try { path = decodeURIComponent(new URL(url).pathname).toLowerCase(); } catch { return []; }
  const out = [];
  const add = (y, m, d) => {
    y = Number(y); m = Number(m); d = Number(d);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) out.push(`${y}-${pad2(m)}-${pad2(d)}`);
  };
  for (const m of path.matchAll(/(?<!\d)(20\d\d)[-/_.](\d{1,2})[-/_.](\d{1,2})(?!\d)/g)) add(m[1], m[2], m[3]);
  for (const m of path.matchAll(/(?<!\d)(\d{1,2})[-/_.](\d{1,2})[-/_.](20\d\d)(?!\d)/g)) add(m[3], m[1], m[2]);
  const y = Number(year) || null;
  for (const m of path.matchAll(/(?<![a-z])(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[-_ ]?(\d{1,2})(?:st|nd|rd|th)?(?:[-_ ,]+(20\d\d))?(?![\d])/g)) {
    const yr = m[3] || y;
    if (yr) add(yr, MONTHS[m[1]], m[2]);
  }
  return out;
}
const ONE_OFF_LISTING = /^(?:[a-z0-9-]+\.)*(?:eventbrite\.[a-z.]+\/e\/|ticketmaster\.com\/[^/]+\/event\/|fareharbor\.com\/|tixr\.com\/|universe\.com\/events\/|exploretock\.com\/|resy\.com\/|opentable\.com\/booking|feverup\.com\/)/;
export function pastBookingUrl(url, e) {
  if (!url) return true;
  const norm = normUrl(url);
  const tickets = [e.official_ticket_url, e.ticket_url].map(normUrl).filter(Boolean);
  if (tickets.includes(norm)) return true;
  if (ONE_OFF_LISTING.test(norm)) return true;
  const last = String(e.end_date || e.start_date || "").slice(0, 10);
  const year = Number(e.year) || Number(last.slice(0, 4)) || null;
  if (last && urlPathDates(url, year).some((d) => d <= last)) return true;
  return false;
}
function endedOrganizerPage(e) {
  if (!e || e.link_ok === false) return null;
  for (const raw of [e.official_event_url, e.event_page_url]) {
    const safe = safeUrl(raw);
    if (safe && !pastBookingUrl(safe, e)) return safe;
  }
  return null;
}

const KASEYA_CALENDAR = "https://www.kaseyacenter.com/events";
export function archiveWebsite(e) {
  const site = eventWebsiteUrl(e) || null;
  if (e.slug === "wild-n-out-live-miami-2026" && endedStatusWord(e) === "Postponed" &&
      site === "https://www.kaseyacenter.com/events/detail/nick-cannon-presents-wild-n-out-live-1") {
    return KASEYA_CALENDAR;
  }
  if (e.slug === "i-drive-district-holiday-tree-lighting-2026" && endedStatusWord(e) === "Cancelled" &&
      site === "https://iconparkorlando.com/events/i-drive-district-2026-holiday-tree-lighting/") {
    return "https://www.internationaldriveorlando.com/events/i-drive-district-holiday-tree-lighting.html";
  }
  if (endedStatusWord(e) !== "Ended") return site;
  const pair = retiredSites[e.slug];
  if (pair && site === pair[0]) return pair[1];
  return endedOrganizerPage(e);
}

// Google asks a cancelled, postponed, or rescheduled event to keep its Event
// markup with the matching eventStatus. Only facts the page shows: name, date,
// place, status. A finished event still carries none (Event markup is for upcoming events).
export function calledOffEventJsonLd(e, url) {
  const word = endedStatusWord(e);
  if (word === "Ended" || !e.start_date) return null;
  const where = e.venue || e.city;
  const schemaStatus = word === "Cancelled"
    ? "https://schema.org/EventCancelled"
    : word === "Rescheduled"
      ? "https://schema.org/EventRescheduled"
      : "https://schema.org/EventPostponed";
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: eventTitleWithYear(e.event_name, e.year),
    startDate: e.start_date,
    ...(e.end_date ? { endDate: e.end_date } : {}),
    eventStatus: schemaStatus,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(where ? { location: { "@type": "Place", name: where, address: { "@type": "PostalAddress", ...(e.address ? { streetAddress: e.address } : {}), ...(e.city ? { addressLocality: e.city } : {}), addressRegion: e.state || "FL", addressCountry: "US" } } } : {}),
    ...(url ? { url } : {}),
  };
}

// "Still on this week" only while the row's current window includes today.
// After that the same list stays, with its dates, and the URL is not removed.
export function stillOnHeading(today, until) {
  if (until && String(today) <= String(until)) return "Boat parades still on this week";
  return "Boat parades that week";
}

function paradeLink(url) {
  const href = safeUrl(url);
  if (!href) return null;
  return { href, external: href.startsWith("http") };
}

function paradeMapHref(item) {
  return safeUrl(appleDirectionsUrl({
    venue: item.venue, name: item.venue, address: item.address, city: item.city,
    state: item.state || "FL", lat: item.lat, lng: item.lng,
  }));
}

function paradePlace(item) {
  if (item.address) return addressLine(item);
  return [item.venue, item.city, item.state || "FL"].filter(Boolean).join(", ");
}

// Still happening near you (owner rule 2026-12-16, global): an ended, called
// off or sold out event's page leads, right under its status and dates, with
// live options near it (lib/eventNearbyPicks.js endedEventStillOn): real
// photos, their own dates, and each one's ticket button (partner first, then
// the official page). page.js hands them in; none found means no section.
// nyeNext (SEO engine 2026-12-22): page.js hands in the December New Year's
// Eve region pointer (lib/newYearsEve.nyeNextLinkFor) or null; it leads the
// button row, the reader's next plan in the same area.
// januaryNext (SEO engine 2026-12-24): from Jan 1 to Jan 31 the same slot
// carries the January page pointer (lib/floridaMonthEvents.januaryNextLinkFor).
// stay (2026-12-25): page.js hands in lib/endedEventStay.endedEventStay(e),
// hotels and Vrbo homes around the event's town (or null), shown right after
// the live options so a reader still in the area can book the next night.
export default function EndedEvent({ e, upcoming = [], signup = null, stillOn: liveNearby = [], related = null, nyeNext = null, januaryNext = null, stay = null }) {
  const outing = nextLocalOuting(e, upcoming);
  const region = regionalOuting(e, upcoming, outing);
  const name = eventTitleWithYear(e.event_name, e.year);
  const when = dateRangeLabel(e);
  const site = archiveWebsite(e);
  const topic = christmasTopicForEvent(e);
  const archive = e.event_status === "completed" ? PARADE_ARCHIVES[e.slug] : null;
  const venue = archive?.venue || e.venue;
  const where = [venue && venue !== e.city ? venue : null, e.city].filter(Boolean).join(", ");
  const summary = archive?.summary || e.editorial_summary || e.card_hook || "";
  const word = endedStatusWord(e);
  const ld = calledOffEventJsonLd(e, `https://www.gowayfind.com/florida-events/${e.slug}`);
  const stillOn = Array.isArray(e.still_on) ? e.still_on.filter((item) => item && item.name) : [];
  const stillHeading = stillOn.length ? stillOnHeading(siteTodayStr(), e.status_until) : null;
  const stillOnRows = Array.isArray(liveNearby) ? liveNearby.filter((r) => r && r.id) : [];
  const shownSlugs = new Set(stillOnRows.map((r) => r.slug || String(r.eventHref || "").replace(/^\/florida-events\//, "")).filter(Boolean));
  const nextUp = upcoming.filter((u) => u && !shownSlugs.has(u.slug));
  const sources = Array.isArray(e.source_links) ? e.source_links.map((s) => ({ label: s && s.label, href: safeUrl(s && s.url) })).filter((s) => s.label && s.href) : [];
  return <main className="wf-xmas-canvas" style={S.page} data-ended-event={e.slug} data-event-status={word.toLowerCase()}>
    {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /> : null}
    <nav style={S.crumbs} aria-label="Breadcrumb"><a href="/" style={S.crumbLink}>Wayfind</a> › <a href="/florida-events" style={S.crumbLink}>Florida Events</a> › {e.event_name}</nav>
    <h1 style={S.h1}>{name}</h1>
    <span style={S.ended}>{word === "Cancelled" ? "This event was cancelled" : word === "Postponed" ? "This event was postponed" : word === "Rescheduled" ? "This event was rescheduled" : "This event has ended"}</span>
    {word === "Cancelled" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was set for ${when}` : "was on the calendar"}, and the organizer has cancelled it.</p>
      : word === "Postponed" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was set for ${when}` : "was on the calendar"}, and the organizer has postponed it. New dates are not confirmed yet.</p>
      : word === "Rescheduled" ? <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `was originally set for ${when}` : "was on the calendar"}, and the organizer has rescheduled it. Check the organizer&apos;s site for the updated dates.</p>
      : <p style={S.p}>{name}{where ? ` at ${where}` : ""} {when ? `ran ${when}` : "has finished"}.{stillOnRows.length ? "" : (summary ? " " + summary : "")}</p>}
    {stillOnRows.length ? <EventNearbyPicks
      picks={stillOnRows}
      eventName={e.short_title || e.event_name}
      placement="ended_top"
      heading={EVENT_ENDED_HEADING}
      intro={endedStillOnIntro({ name: e.short_title || e.event_name, city: e.city, word })}
      surface={EVENT_ENDED_SURFACE}
    /> : null}
    {stillOnRows.length && word === "Ended" && summary ? <p style={S.p} data-ended-summary="">{summary}</p> : null}
    {stay && stay.hotels && stay.hotels.href ? <div data-ended-stay="">
      <StayNearbyStrip hotelsHref={stay.hotels.href} homesHref={stay.homes?.href || null} surface={ENDED_STAY_SURFACE} homesSurface={homesSurfaceFor(ENDED_STAY_SURFACE)} contentId={e.event_id || e.slug || null} place={e.city || ""}
        lead="Still in the area?" text={<>Book a room{e.city ? <> near {e.city}</> : " nearby"} for your next night out.</>} />
    </div> : null}
    <p style={S.p}>{word === "Cancelled" && e.cancellation_note ? e.cancellation_note : word === "Ended" ? "When the organizer announces the next dates, Wayfind lists them here." : "If the organizer sets new dates, Wayfind lists them here."}</p>
    {e.distinct_note ? <p style={S.p} data-distinct-event="">{e.distinct_note}</p> : null}
    {stillHeading ? <section aria-label={stillHeading} data-parade-alternatives="">
      <h2 style={S.h2}>{stillHeading}</h2>
      <ul style={S.list}>
        {stillOn.map((item) => {
          const dest = paradeLink(item.href);
          const map = paradeMapHref(item);
          const place = paradePlace(item);
          return <li key={item.href || item.name} style={S.item} data-still-on={item.city || ""}>
            {dest ? <a href={dest.href} style={S.itemLink} {...(dest.external ? { target: "_blank", rel: "nofollow noopener" } : {})}>{item.name}</a> : <span style={S.itemLink}>{item.name}</span>}
            <span style={S.itemMeta}>{[item.city, item.when].filter(Boolean).join(" · ")}</span>
            {map ? <a href={map} target="_blank" rel="noopener nofollow" style={S.itemMeta} aria-label={"Open " + place + " in Apple Maps"}>{place}</a> : (place ? <span style={S.itemMeta}>{place}</span> : null)}
            {item.detail ? <span style={S.itemMeta}>{item.detail}</span> : null}
          </li>;
        })}
      </ul>
    </section> : null}
    <div style={S.btnRow}>
      {nyeNext && nyeNext.href ? <a href={nyeNext.href} style={{ ...S.btn, borderColor: "#fbbf24", color: "#fbbf24" }} data-wf-nye-next={nyeNext.id}>{nyeNext.label} &rsaquo;</a> : null}
      {januaryNext && januaryNext.href ? <a href={januaryNext.href} style={{ ...S.btn, borderColor: "#fbbf24", color: "#fbbf24" }} data-wf-january-next={januaryNext.id}>{januaryNext.label} &rsaquo;</a> : null}
      {sources.length ? sources.map((s) => <a key={s.href} href={s.href} target="_blank" rel="nofollow noopener" style={S.btn}>{s.label}</a>) : (site ? <a href={site} target="_blank" rel="nofollow noopener" style={S.btn}>{site === KASEYA_CALENDAR ? "Kaseya Center calendar ↗" : word === "Ended" ? "Organizer's site for future dates ↗" : "Organizer's update ↗"}</a> : null)}
      {region ? <a href={region.href} style={S.btn} data-region-calendar="">{region.label}</a> : null}
      {topic ? <a href={christmasTopicPath(topic.slug)} style={S.btn}>{topic.h1}</a> : null}
      <a href="/florida-events" style={S.btn}>Upcoming Florida events</a>
    </div>
    {outing ? <p style={S.p} data-next-local-outing="">
      Also in {e.city} on {outing.day}{" · "}
      <a href={outing.href} style={{ ...S.itemLink, textDecoration: "underline", textUnderlineOffset: 3 }}>{outing.name}</a>
    </p> : null}
    {nextUp.length ? <section aria-label={`Upcoming events in ${e.city}`}>
      <h2 style={S.h2}>{stillOnRows.length ? `Also on next in ${e.city}` : `On next in ${e.city}`}</h2>
      <ul style={S.list}>
        {nextUp.map((u) => <li key={u.slug} style={S.item}>
          <a href={"/florida-events/" + u.slug} style={S.itemLink}>{eventTitleWithYear(u.event_name, u.year)}</a>
          <span style={S.itemMeta}>{[dateRangeLabel(u), u.venue].filter(Boolean).join(" · ")}</span>
        </li>)}
      </ul>
    </section> : null}
    {/* Weekly picks sign-up (owner 2026-12-11, free traffic plan), handed in
        by page.js preset to this event's area. */}
    {signup}
    <EventRelatedPicks picks={related} city={e.city} />
    <p style={S.p}>
      <a style={S.itemLink} href="/florida-events/past">Browse past Florida events by month and city</a>
    </p>
    <aside
      aria-label="Event organizer updates"
      data-event-organizer-door=""
      style={{ marginTop: 26, padding: "14px 16px", borderRadius: 12, background: "#151c25", border: "1px solid #2d3743" }}
    >
      <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 750, color: "#fff" }}>
        Organizing this event?
      </p>
      <p style={{ margin: "0 0 6px", fontSize: 13, color: "#94A3B8", lineHeight: 1.55 }}>
        Have next season&apos;s dates or an official schedule update? Send your official event page for free verification on Wayfind.
      </p>
      <a
        href="/press#submit-event"
        style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#FF8A3D", fontSize: 13.5, fontWeight: 750, textDecoration: "none" }}
      >
        Submit updates or request verification →
      </a>
    </aside>
  </main>;
}
