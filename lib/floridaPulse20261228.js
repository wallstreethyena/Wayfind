// December 28, 2026 Florida Trends pulse. Code overlay only: production
// wf_events is not written here. A live catalog row with the same event_id or
// slug wins, so a later applied migration cannot double list the same night.
//
// Facts below were re-read from the organizer pages on December 28, 2026.
import { eventJsonLdDates } from "./eventTime.js";
import { siteTodayStr } from "./siteTime.js";

const VERIFIED_AT = "2026-12-28T12:00:00-05:00";

function row(fields) {
  return Object.freeze({
    year: Number(String(fields.start_date).slice(0, 4)),
    timezone: "America/New_York",
    select_nights: false,
    event_status: "scheduled",
    state: "FL",
    source_type: "official-organizer",
    source_tier: 1,
    verification_confidence: "high",
    last_verified_at: VERIFIED_AT,
    tags: Object.freeze(fields.tags || []),
    audience: Object.freeze(fields.audience || []),
    ...fields,
  });
}

export const FLORIDA_PULSE_2026_12_28_EVENTS = Object.freeze([
  row({
    event_id: "tampa-water-lantern-festival-dade-city-2026",
    event_series_id: "tampa-water-lantern-festival",
    slug: "tampa-water-lantern-festival-dade-city-2026",
    event_name: "Tampa Water Lantern Festival",
    short_title: "Water Lantern Festival",
    start_date: "2026-12-31",
    end_date: "2026-12-31",
    schedule_note: "Thursday, December 31, 2026. Gates open before sunset. The organizer lists Little Everglades Ranch, 17951 Hamilton Road, Dade City, FL 33523. Adult tickets include one lantern. Ages 3 and under need no ticket. Alcohol and pets are not permitted.",
    venue: "Little Everglades Ranch",
    address: "17951 Hamilton Rd, Dade City, FL 33523",
    city: "Dade City",
    county: "Pasco",
    lat: 28.421737811279,
    lng: -82.17906823201,
    category: "festival",
    subcategory: "lantern",
    tags: ["nye", "festival", "wf-trending", "trend-festivals"],
    audience: ["family", "couples", "friends"],
    is_free: false,
    price_min: 42,
    official_event_url: "https://thelightsfest.com/tampa-water-lantern-festival/",
    official_ticket_url: "https://thelightsfest.com/tampa-water-lantern-festival/",
    source_url: "https://thelightsfest.com/tampa-water-lantern-festival/",
    card_hook: "The Lights Fest sends biodegradable lanterns onto the water at Little Everglades Ranch in Dade City after sunset.",
    editorial_summary: "The Tampa Water Lantern Festival is Thursday, December 31, 2026 at Little Everglades Ranch, 17951 Hamilton Road, Dade City. Gates open before sunset with live music and food trucks. After dark the crowd releases lanterns onto the water together. Adult tickets start at the current listed price on the organizer page. Early bird adult tickets were sold out on December 28.",
    why_go: "The night is built around a shared lantern release on the ranch pond, not a downtown fireworks lawn.",
    skip_if: "Skip it if you need alcohol on site, or if a ranch field after dark is a hard no.",
    parking_tip: "Use 17951 Hamilton Road, Dade City, FL 33523. The organizer does not publish a separate parking map.",
    verify_note: "Organizer page read December 28, 2026: Thursday December 31, 2026, Little Everglades Ranch, 17951 Hamilton Rd, Dade City, FL 33523. Census geocoder matched that street address.",
  }),
  row({
    event_id: "yacht-starship-nye-dinner-cruise-2026",
    event_series_id: "yacht-starship-nye-dinner-cruise",
    slug: "yacht-starship-nye-dinner-cruise-2026",
    event_name: "Yacht StarShip New Year's Eve Dinner Cruise",
    short_title: "Yacht StarShip NYE Dinner",
    ticket_closes_at_departure: true,
    start_date: "2026-12-31",
    end_date: "2027-01-01",
    start_time: "22:30:00",
    end_time: "00:30:00",
    schedule_note: "Boards 10:00 PM. Cruises 10:30 PM to 12:30 AM. Docking 12:30 to 12:45 AM. The party continues dockside until 1 AM. Ages 21 and older.",
    venue: "Yacht StarShip Tampa",
    address: "603 Channelside Dr, Tampa, FL 33602",
    city: "Tampa",
    county: "Hillsborough",
    lat: 27.9422106,
    lng: -82.4482056,
    place_id: "ChIJHxcB0vPEwogR3fFnuF_MWmg",
    category: "cruise",
    subcategory: "nye",
    tags: ["nye", "cruise", "wf-trending", "trend-food"],
    audience: ["adults"],
    minimum_age: 21,
    is_free: false,
    price_min: 199.95,
    official_event_url: "https://yachtstarship.com/event/new-years-eve-dinner-cruise/",
    official_ticket_url: "https://yachtstarship.com/event/new-years-eve-dinner-cruise/",
    source_url: "https://yachtstarship.com/event/new-years-eve-dinner-cruise/",
    card_hook: "A two-hour dinner cruise leaves Channelside at 10:30 PM, with a midnight champagne toast on the Tampa waterfront.",
    editorial_summary: "Yacht StarShip's Tampa New Year's Eve dinner cruise boards at 10 PM and cruises from 10:30 PM to 12:30 AM on December 31, 2026. The operator lists an open premium bar, passed hors d'oeuvres, a DJ and a midnight champagne toast. Ages 21 and older. From $199.95. This is a separate sailing from the Premium dinner cruise that boards at 9 PM.",
    why_go: "The boat leaves 603 Channelside Drive, with downtown fireworks visible from the water at midnight.",
    parking_tip: "The operator lists $6 parking at the Channelside Parking Garage after validation. Space is limited.",
    verify_note: "Official dinner-cruise page read December 28, 2026: boards 10:00 PM, cruises 10:30 PM to 12:30 AM, from $199.95, 21+. No verified affiliate product was found, so the ticket link is the official page. Seat inventory is not published as a remaining-count; the page still lists the December 31 sailing.",
  }),
  row({
    event_id: "yacht-starship-nye-cruise-2026",
    event_series_id: "yacht-starship-nye-premium-dinner-cruise",
    slug: "yacht-starship-nye-cruise-2026",
    event_name: "Yacht StarShip Premium New Year's Eve Dinner Cruise",
    short_title: "Yacht StarShip Premium NYE",
    ticket_closes_at_departure: true,
    start_date: "2026-12-31",
    end_date: "2027-01-01",
    start_time: "21:30:00",
    end_time: "00:30:00",
    schedule_note: "Boards 9:00 PM. Cruises 9:30 PM to 12:30 AM. Docking 12:30 to 12:45 AM. The party continues dockside until 1 AM. Tampa departure is 603 Channelside Drive. Ages 21 and older.",
    venue: "Yacht StarShip Tampa",
    address: "603 Channelside Dr, Tampa, FL 33602",
    city: "Tampa",
    county: "Hillsborough",
    lat: 27.9422106,
    lng: -82.4482056,
    place_id: "ChIJHxcB0vPEwogR3fFnuF_MWmg",
    category: "cruise",
    subcategory: "nye",
    tags: ["nye", "cruise", "trend-food"],
    audience: ["adults"],
    minimum_age: 21,
    is_free: false,
    price_min: 239.95,
    official_event_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    official_ticket_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    source_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    card_hook: "A three-hour premium dinner cruise leaves Channelside at 9:30 PM, with a reserved table and a midnight toast.",
    editorial_summary: "Yacht StarShip's Premium New Year's Eve dinner cruise boards at 9 PM and cruises from 9:30 PM to 12:30 AM on December 31, 2026. The operator lists a 4-course dinner, open super premium bar, reserved table, DJ and champagne toast. Ages 21 and older. From $239.95. The operator also offers a Clearwater Beach departure.",
    why_go: "The Tampa boat leaves 603 Channelside Drive, with a midnight champagne toast on the water.",
    parking_tip: "The operator lists $6 parking at the Channelside Parking Garage after validation. Space is limited.",
    verify_note: "Official premium page read December 28, 2026: boards 9:00 PM, cruises 9:30 PM to 12:30 AM, from $239.95. This page already appeared on the New Year's cruises hub with no dedicated event URL.",
  }),
  row({
    event_id: "utc-nye-2026",
    event_series_id: "new-years-eve-at-utc",
    slug: "new-years-eve-at-utc-2026",
    event_name: "New Year's Eve at UTC",
    short_title: "NYE at UTC",
    start_date: "2026-12-31",
    end_date: "2026-12-31",
    start_time: "19:00:00",
    end_time: "21:00:00",
    schedule_note: "Thursday, December 31, 2026, 7 PM to 9 PM on The Green. Family countdown and fireworks at 9 PM.",
    venue: "The Green at University Town Center",
    address: "210 N Cattlemen Rd, Sarasota, FL 34243",
    city: "Sarasota",
    county: "Sarasota",
    lat: 27.3845065,
    lng: -82.4528434,
    place_id: "ChIJ9_YnI8k_w4gRRiuNIcvA5y8",
    category: "holiday",
    subcategory: "nye",
    tags: ["nye", "family", "fireworks", "wf-trending"],
    audience: ["family", "kids"],
    is_free: true,
    official_event_url: "https://utcsarasota.com/event/new-years-eve-at-utc-3/",
    source_url: "https://utcsarasota.com/event/new-years-eve-at-utc-3/",
    card_hook: "UTC rings in the new year early on The Green, with a bubble show, a DJ and face painting before 9 PM fireworks.",
    editorial_summary: "New Year's Eve at UTC is Thursday, December 31, 2026, from 7 PM to 9 PM on The Green at University Town Center, Sarasota. The organizer lists the Spheres Bubble Show with Blaise Ryndes, a DJ, face painting and a 9 PM fireworks countdown. This is a separate night from Holidays at UTC.",
    why_go: "Families who cannot stay to midnight get a 9 PM fireworks countdown on The Green.",
    parking_tip: "University Town Center is at 210 North Cattlemen Road, Sarasota, FL 34243.",
    verify_note: "UTC official event page read December 28, 2026: December 31, 7:00 pm to 9:00 pm, fireworks at 9 pm. Coordinates are the existing Mall at University Town Center inventory point.",
  }),
  row({
    event_id: "cedar-hollow-christmas-lights-sarasota-2026",
    event_series_id: "cedar-hollow-christmas-lights",
    slug: "cedar-hollow-christmas-lights-sarasota-2026",
    event_name: "Cedar Hollow Neighborhood Christmas Lights",
    short_title: "Cedar Hollow Lights",
    start_date: "2026-11-28",
    end_date: "2026-12-31",
    start_time: "17:30:00",
    schedule_note: "Nightly from 5:30 PM through December 31, 2026. Drive slowly. 2026 listings start the lights at 5:30 PM; the neighborhood Facebook page is the hour check.",
    venue: "Cedar Hollow",
    address: "Bunyan St, Sarasota, FL 34232",
    city: "Sarasota",
    county: "Sarasota",
    lat: 27.33772397915,
    lng: -82.463790967664,
    category: "holiday",
    subcategory: "christmas",
    tags: ["christmas", "lights", "wf-trending"],
    audience: ["family", "couples", "friends"],
    is_free: true,
    official_event_url: "https://www.facebook.com/cedarhollowlights",
    source_url: "https://www.yourobserver.com/news/2026/dec/23/sarasota-homes-light-up-holidays/",
    card_hook: "Cedar Hollow strings light arches over the streets off Honore Avenue, a free neighborhood drive-through in Sarasota.",
    editorial_summary: "Cedar Hollow, off Honore Avenue south of Fruitville Road, is running its neighborhood Christmas lights again in 2026. Your Observer's December 23, 2026 Sarasota lights story names the display. Local 2026 listings put the lights on from 5:30 PM through December 31. The Facebook listing uses Bunyan Street, Sarasota.",
    why_go: "The arches sit over the neighborhood streets, so the drive itself is the show.",
    parking_tip: "Enter from Honore Avenue just south of Fruitville Road, at the first roundabout. Drive slowly.",
    verify_note: "Your Observer December 23, 2026 confirms the 2026 display. Fun 4 Manasota Kids lists November 28 to December 31, 2026, starting 5:30 PM, Bunyan St, Sarasota. Coordinates are the Census geocode of Honore Ave and Fruitville Rd, the published entrance, not a guessed house pin.",
  }),
  row({
    event_id: "tampa-bay-rodeo-family-festival-2027",
    event_series_id: "tampa-bay-rodeo-family-festival",
    slug: "tampa-bay-rodeo-family-festival-2027",
    event_name: "Tampa Bay Rodeo and Family Festival Bull Bash",
    short_title: "Tampa Bay Rodeo",
    start_date: "2027-01-15",
    end_date: "2027-01-16",
    start_time: "16:30:00",
    select_nights: true,
    schedule_note: "Friday, January 15, 2027: Shenandoah with Lee Greenwood, 4:30 PM. Saturday, January 16, 2027: Rodney Atkins with Lee Greenwood, 4:30 PM. Rain or shine. Tickets are not refundable.",
    venue: "Hillsborough County Fairgrounds",
    address: "215 Sydney Washer Rd, Dover, FL 33527",
    city: "Dover",
    county: "Hillsborough",
    lat: 27.940101719959,
    lng: -82.202973327404,
    category: "festival",
    subcategory: "rodeo",
    tags: ["festival", "rodeo", "wf-trending", "trend-festivals"],
    audience: ["family", "friends"],
    is_free: false,
    official_event_url: "https://tamparodeo.com/?page_id=108",
    official_ticket_url: "https://tamparodeo.com/?page_id=108",
    source_url: "https://tamparodeo.com/?page_id=108",
    card_hook: "The Tampa Bay Rodeo Bull Bash fills the Hillsborough County Fairgrounds in Dover for two January nights of rodeo and country concerts.",
    editorial_summary: "Tampa Bay Rodeo and Family Festival is Friday, January 15 and Saturday, January 16, 2027 at the Hillsborough County Fairgrounds in Dover. Friday is Shenandoah with Lee Greenwood. Saturday is Rodney Atkins with Lee Greenwood. Both nights start at 4:30 PM. The organizer lists rain or shine, and tickets are not refundable.",
    why_go: "The fairgrounds dirt arena is the show, with a concert after the rodeo on each night.",
    parking_tip: "The fairgrounds address used for this listing is 215 Sydney Washer Road, Dover, FL 33527.",
    verify_note: "Organizer dates page read December 28, 2026. City is Dover, the fairgrounds town, not Tampa. Census geocoder matched 215 Sydney Washer Rd, Dover. The Ocala January 30 date is a different town and is not this page.",
  }),
  row({
    event_id: "shen-yun-mahaffey-theater-2027",
    event_series_id: "shen-yun-mahaffey-theater",
    slug: "shen-yun-mahaffey-theater-2027",
    event_name: "Shen Yun at Mahaffey Theater",
    short_title: "Shen Yun St. Petersburg",
    start_date: "2027-01-29",
    end_date: "2027-01-31",
    start_time: "19:30:00",
    select_nights: true,
    schedule_note: "Friday, January 29, 2027, 7:30 PM. Saturday, January 30, 2:00 PM and 7:30 PM. Sunday, January 31, 2:00 PM.",
    venue: "Mahaffey Theater",
    address: "400 1st St S, St. Petersburg, FL 33701",
    city: "St. Petersburg",
    county: "Pinellas",
    lat: 27.767067,
    lng: -82.6321408,
    place_id: "ChIJSWCg1pvhwogR-rDr1SAB-vY",
    category: "arts",
    subcategory: "dance",
    tags: ["show", "dance", "wf-trending", "trend-shows"],
    audience: ["adults", "family"],
    is_free: false,
    official_event_url: "https://themahaffey.com/shows-and-events/",
    official_ticket_url: "https://www.shenyun.com/stpetersburg/duke-energy-center-for-the-arts-%E2%80%93-mahaffey-theater",
    source_url: "https://themahaffey.com/shows-and-events/",
    card_hook: "Shen Yun brings classical Chinese dance to the Mahaffey Theater on the St. Petersburg waterfront, January 29 to 31.",
    editorial_summary: "Shen Yun Performing Arts plays the Mahaffey Theater in St. Petersburg from January 29 to 31, 2027. The Mahaffey calendar lists four performances: Friday 7:30 PM, Saturday 2:00 PM and 7:30 PM, and Sunday 2:00 PM. Official tickets are sold through Shen Yun.",
    why_go: "The Mahaffey is the downtown St. Petersburg theater at 400 First Street South, on the waterfront.",
    parking_tip: "Mahaffey Theater, 400 First Street South, St. Petersburg, FL 33701.",
    verify_note: "Mahaffey upcoming-shows page and Shen Yun city page read December 28, 2026. tickets.com lists Friday January 29, 7:30 PM. A September story that said only January 31 was incomplete: January 31 is the Sunday matinee, not the only date.",
  }),
]);

const BY_SLUG = new Map(FLORIDA_PULSE_2026_12_28_EVENTS.map((event) => [event.slug, event]));
const BY_ID = new Map(FLORIDA_PULSE_2026_12_28_EVENTS.map((event) => [event.event_id, event]));

export function floridaPulse20261228EventBySlug(slug) {
  return BY_SLUG.get(String(slug || "")) || BY_ID.get(String(slug || "")) || null;
}

// The dockside party does not extend the ticket window or the sailing itself.
// Derive both instants from the published sailing schedule in the venue zone.
const CRUISE_WINDOWS = new Map(FLORIDA_PULSE_2026_12_28_EVENTS
  .filter((event) => event.ticket_closes_at_departure)
  .map((event) => {
    const { startDate, endDate } = eventJsonLdDates(event);
    return [event.slug, { departure: Date.parse(startDate), end: Date.parse(endDate) }];
  }));

export function floridaPulseCruiseWindow(event) {
  const key = typeof event === "string" ? event : event?.slug || event?.event_id;
  const overlay = floridaPulse20261228EventBySlug(String(key || "").replace(/^wfc:/, ""));
  const window = CRUISE_WINDOWS.get(overlay?.slug);
  if (!window || typeof event === "string" || event === overlay) return window;
  // A rescheduled sailing has its own ticket window. A correction to just the
  // return time keeps the verified departure cutoff and updates the archive time.
  const { startDate, endDate } = eventJsonLdDates(event);
  if (Date.parse(startDate) !== window.departure) return undefined;
  const end = endDate?.includes("T") ? Date.parse(endDate) : NaN;
  return { departure: window.departure, end: end > window.departure ? end : NaN };
}

export function floridaPulseCruiseBookingClosed(event, now = new Date()) {
  const window = floridaPulseCruiseWindow(event);
  return !!window && now >= window.departure;
}

export function floridaPulseCruiseEnded(event, now = new Date()) {
  const window = floridaPulseCruiseWindow(event);
  return Number.isFinite(window?.end) && now >= window.end;
}

function pulseEventEnded(event, today, now) {
  const end = event.end_date || event.start_date;
  if (end < today) return true;
  return end === today && floridaPulseCruiseEnded(event, now) && today === siteTodayStr(now);
}

export function floridaPulse20261228LiveRow(slug, today, now = new Date()) {
  const event = floridaPulse20261228EventBySlug(slug);
  return event && !pulseEventEnded(event, today ?? siteTodayStr(now), now) ? event : null;
}

export function floridaPulse20261228EndedRow(slug, today, now = new Date()) {
  const event = floridaPulse20261228EventBySlug(slug);
  return event && pulseEventEnded(event, today ?? siteTodayStr(now), now) ? { ...event, event_status: "completed" } : null;
}

// Every event_id and slug the overlay can add, for the catalog lookup that
// decides whether a live record already exists (any status, any date).
export function floridaPulse20261228Keys() {
  const keys = new Set();
  for (const event of FLORIDA_PULSE_2026_12_28_EVENTS) { keys.add(event.event_id); keys.add(event.slug); }
  return [...keys];
}

// `known` is the catalog's own record for overlay keys, read WITHOUT the
// status and date filters (reviewer, Dec 28). The catalog's newest record wins
// first; only then do the upcoming/window filters run. Without it a row the
// catalog had cancelled or moved out of the window was missing from `rows`, so
// the older overlay copy came back as scheduled.
export function mergeFloridaPulse20261228Events(rows, { upcomingFrom = null, startsThrough = null, known = [] } = {}) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  const seen = new Set();
  for (const item of [...list, ...(Array.isArray(known) ? known : [])]) {
    if (item?.event_id) seen.add(item.event_id);
    if (item?.slug) seen.add(item.slug);
  }
  for (const event of FLORIDA_PULSE_2026_12_28_EVENTS) {
    if (seen.has(event.event_id) || seen.has(event.slug)) continue;
    if (upcomingFrom) {
      const end = event.end_date || event.start_date;
      if (!end || String(end) < String(upcomingFrom)) continue;
    }
    if (startsThrough && String(event.start_date) > String(startsThrough)) continue;
    list.push(event);
    seen.add(event.event_id);
    seen.add(event.slug);
  }
  return list;
}

// Ended December 2026 events that must stay off upcoming rails. Permanent
// /florida-events/ URLs stay live as ended pages.
export const ENDED_DEC_2026_RAIL_SLUGS = Object.freeze([
  "winter-wonder-lights-dover-2026",
  "river-of-lights-cruise-christmas-eve-tampa-2026",
]);

export const FLORIDA_PULSE_2026_12_28_PLACE_EDITORIAL = Object.freeze({
  "ChIJiZrtZSvxwogRE9eu4Xpy9Yc": Object.freeze({
    place_id: "ChIJiZrtZSvxwogRE9eu4Xpy9Yc",
    why_here: "Clearwater Marine Aquarium is a marine-life rescue center on Windward Passage, with the Tales of Winter exhibit and manatee viewing inside the Island Estates aquarium building.",
    local_tip: "Holiday hours run 10 AM to 6 PM on December 26 to 28, December 30, and January 1 to 3. New Year's Eve is 9 AM to 3 PM. Online ticketing is temporarily unavailable; call 727-441-1790 ext. 0 or use the Ticketing Center at CMA.",
    best_time: "New Year's Eve closes at 3 PM, so a morning visit is the holiday window.",
  }),
  "ChIJcfbNVFbwwogR80cj3AA365M": Object.freeze({
    place_id: "ChIJcfbNVFbwwogR80cj3AA365M",
    why_here: "Guppy's on the Beach is known for local Gulf grouper picatta and Florida lobster tail, and guests sit in a casual dining room on Gulf Boulevard in Indian Rocks Beach.",
    local_tip: "The restaurant lists lunch from 11:30 AM to 4 PM and dinner from 4 PM to 9:30 PM, dine-in or takeout, at 1701 Gulf Blvd, Indian Rocks Beach.",
    best_time: "The early dinner menu is listed from 4 PM to 5:15 PM for dine-in guests.",
  }),
});

export function floridaPulse20261228PlaceEditorial(id) {
  return FLORIDA_PULSE_2026_12_28_PLACE_EDITORIAL[String(id || "")] || null;
}

export function floridaPulse20261228PlaceIds() {
  return Object.keys(FLORIDA_PULSE_2026_12_28_PLACE_EDITORIAL);
}
