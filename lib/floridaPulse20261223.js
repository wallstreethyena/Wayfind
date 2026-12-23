// December 23, 2026 Florida Trends pulse. Code overlay only: production
// wf_events is not written here. A live catalog row with the same event_id or
// slug wins, so a later applied migration cannot double list the same night.
//
// Yacht StarShip's official page, read December 23, 2026, boards at 9:00 PM
// and cruises 9:30 PM to 12:30 AM. The pulse note that said 10:30 PM is not
// used.
import { siteTodayStr } from "./siteTime.js";

const VERIFIED_AT = "2026-12-23T12:00:00-05:00";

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

export const FLORIDA_PULSE_2026_12_23_EVENTS = Object.freeze([
  row({
    event_id: "jacksons-bistro-nye-2027",
    event_series_id: "jacksons-bistro-nye",
    slug: "jacksons-bistro-nye-2027",
    event_name: "Jackson's Bistro New Year's Eve 2027",
    short_title: "Jackson's NYE Disco",
    start_date: "2026-12-31",
    end_date: "2027-01-01",
    start_time: "21:00:00",
    end_time: "02:00:00",
    schedule_note: "Thursday, December 31, 2026, 9 PM to 2 AM. Ages 21 and older. Rain or shine.",
    venue: "Jackson's Bistro, Bar and Sushi",
    address: "601 S Harbour Island Blvd, Tampa, FL 33602",
    city: "Tampa",
    county: "Hillsborough",
    lat: 27.938872,
    lng: -82.454786,
    category: "nightlife",
    subcategory: "nye",
    tags: ["nye", "nightlife", "wf-trending", "trend-parties"],
    audience: ["adults"],
    minimum_age: 21,
    is_free: false,
    official_event_url: "https://www.jacksonsbistro.com/events/new-years-eve-2027-a-disco-celebration-at-jacksons",
    official_ticket_url: "https://www.eventbrite.com/e/jacksons-nye-2027-a-disco-celebration-at-jacksons-tickets-2004134286601",
    source_url: "https://www.eventbrite.com/e/jacksons-nye-2027-a-disco-celebration-at-jacksons-tickets-2004134286601",
    card_hook: "Disco Inferno plays Jackson's Bistro on Harbour Island, with a midnight fireworks view over the Tampa waterfront.",
    editorial_summary: "Jackson's Bistro hosts a disco New Year's Eve party from 9 PM to 2 AM on December 31, 2026. The organizer lists Disco Inferno, DJs, VIP rooms and midnight fireworks. Ages 21 and older.",
    why_go: "The party sits on the Harbour Island waterfront at 601 S Harbour Island Blvd, with a midnight fireworks view over the Tampa waterfront.",
    parking_tip: "Eventbrite lists paid parking at Jackson's Bistro, 601 South Harbour Island Boulevard, Tampa, FL 33602.",
  }),
  row({
    event_id: "yacht-starship-nye-cruise-2026",
    event_series_id: "yacht-starship-nye-cruise",
    slug: "yacht-starship-nye-cruise-2026",
    event_name: "Yacht StarShip New Year's Eve Dinner Cruise",
    short_title: "Yacht StarShip NYE",
    start_date: "2026-12-31",
    end_date: "2027-01-01",
    start_time: "21:30:00",
    end_time: "00:30:00",
    schedule_note: "Boards 9:00 PM. Cruises 9:30 PM to 12:30 AM. Docking 12:30 to 12:45 AM. The party continues dockside until 1 AM.",
    venue: "Yacht StarShip Tampa",
    address: "603 Channelside Dr, Tampa, FL 33602",
    city: "Tampa",
    county: "Hillsborough",
    lat: 27.9422211,
    lng: -82.4482295,
    category: "cruise",
    subcategory: "nye",
    tags: ["nye", "cruise", "wf-trending", "trend-food"],
    audience: ["adults"],
    minimum_age: 21,
    is_free: false,
    price_min: 239.95,
    official_event_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    official_ticket_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    source_url: "https://yachtstarship.com/event/new-years-eve-premium-dinner-cruise/",
    card_hook: "A four course dinner cruise leaves Channelside at 9:30 PM, with a midnight toast on the Tampa waterfront.",
    editorial_summary: "Yacht StarShip's Tampa premium New Year's Eve dinner cruise boards at 9 PM and cruises from 9:30 PM to 12:30 AM on December 31, 2026. The operator lists a 4-course dinner, open bar, DJ and champagne toast. Ages 21 and older. From $239.95.",
    why_go: "The Tampa boat leaves 603 Channelside Drive, with a midnight champagne toast on the water.",
    parking_tip: "The operator lists $6 parking at the Channelside Parking Garage after validation. Space is limited.",
  }),
  row({
    event_id: "california-honeydrops-jannus-live-2027",
    event_series_id: "california-honeydrops-jannus-live",
    slug: "california-honeydrops-jannus-live-2027",
    event_name: "The California Honeydrops at Jannus Live",
    short_title: "California Honeydrops",
    start_date: "2027-01-06",
    end_date: "2027-01-06",
    start_time: "19:00:00",
    schedule_note: "Wednesday, January 6, 2027, 7:00 PM. Outdoor, standing room only. Rain or shine.",
    venue: "Jannus Live",
    address: "200 1st Ave N, St. Petersburg, FL 33701",
    city: "St. Petersburg",
    county: "Pinellas",
    lat: 27.7719217,
    lng: -82.6360699,
    category: "music",
    subcategory: "concert",
    tags: ["concert", "wf-trending", "trend-shows"],
    audience: ["adults"],
    is_free: false,
    official_event_url: "https://jannuslive.com/events/the-california-honeydrops-winter-2027-tour/",
    official_ticket_url: "https://www.eventbrite.com/e/the-california-honeydrops-st-pete-tickets-2002837058557",
    source_url: "https://jannuslive.com/events/the-california-honeydrops-winter-2027-tour/",
    card_hook: "The California Honeydrops play Jannus Live, an outdoor standing room courtyard in downtown St. Petersburg.",
    editorial_summary: "The California Honeydrops play Jannus Live on Wednesday, January 6, 2027 at 7:00 PM. The venue lists outdoor standing room only, all ages unless noted, rain or shine.",
    why_go: "Jannus Live is the open air courtyard at 200 1st Avenue North in downtown St. Petersburg.",
    parking_tip: "The venue lists multiple garages and street parking nearby at 200 1st Ave N, St. Petersburg, FL 33701.",
  }),
  row({
    event_id: "tigertail-asian-film-festival-2027",
    event_series_id: "tigertail-asian-film-festival",
    slug: "tigertail-asian-film-festival-2027",
    event_name: "Tigertail Asian Film Festival",
    short_title: "Tigertail Film Festival",
    start_date: "2027-02-18",
    end_date: "2027-02-20",
    start_time: "18:00:00",
    schedule_note: "Opening night Thursday, February 18, 6 PM to 9 PM at the Florida Holocaust Museum. Friday, February 19 at The Beach Theatre. Saturday, February 20 at AMC Sundial 12.",
    venue: "Florida Holocaust Museum",
    address: "55 5th St S, St. Petersburg, FL 33701",
    city: "St. Petersburg",
    county: "Pinellas",
    lat: 27.7705015,
    lng: -82.6405343,
    category: "arts",
    subcategory: "film-festival",
    tags: ["festival", "film", "wf-trending", "trend-festivals"],
    audience: ["adults"],
    is_free: false,
    official_event_url: "https://www.ttaff.org/",
    official_ticket_url: "https://www.ttaff.org/tickets",
    source_url: "https://www.ttaff.org/venue-details",
    card_hook: "The fourth Tigertail Asian Film Festival opens at the Florida Holocaust Museum, then screens at The Beach Theatre and AMC Sundial 12.",
    editorial_summary: "The 4th Tigertail Asian Film Festival runs February 18 to 20, 2027. Opening night is at the Florida Holocaust Museum, 55 Fifth Street South. Day 2 is at The Beach Theatre, 315 Corey Ave, St. Pete Beach. Day 3 is at AMC Sundial 12, 151 2nd Ave North.",
    why_go: "Opening night is at the Florida Holocaust Museum on Fifth Street South in downtown St. Petersburg.",
    parking_tip: "The organizer lists limited free parking at the Florida Holocaust Museum, with nearby downtown garages. The Beach Theatre lists limited free parking at 315 Corey Ave, St. Pete Beach.",
  }),
]);

const BY_SLUG = new Map(FLORIDA_PULSE_2026_12_23_EVENTS.map((event) => [event.slug, event]));
const BY_ID = new Map(FLORIDA_PULSE_2026_12_23_EVENTS.map((event) => [event.event_id, event]));

export function floridaPulseEventBySlug(slug) {
  return BY_SLUG.get(String(slug || "")) || BY_ID.get(String(slug || "")) || null;
}

export function floridaPulseLiveRow(slug, today = siteTodayStr()) {
  const event = floridaPulseEventBySlug(slug);
  if (!event) return null;
  const end = event.end_date || event.start_date;
  if (!end || String(end) < String(today)) return null;
  return event;
}

export function floridaPulseEndedRow(slug, today = siteTodayStr()) {
  const event = floridaPulseEventBySlug(slug);
  if (!event) return null;
  const end = event.end_date || event.start_date;
  if (!end || String(end) >= String(today)) return null;
  return { ...event, event_status: "completed" };
}

export function mergeFloridaPulseEvents(rows, { upcomingFrom = null, startsThrough = null } = {}) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  const seen = new Set();
  for (const row of list) {
    if (row?.event_id) seen.add(row.event_id);
    if (row?.slug) seen.add(row.slug);
  }
  for (const event of FLORIDA_PULSE_2026_12_23_EVENTS) {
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

// Ended December 2026 events that must stay off upcoming and featured rails.
// Permanent /florida-events/ URLs stay live as ended pages.
export const ENDED_DEC_2026_RAIL_SLUGS = Object.freeze([
  "gasparilla-bowl-tampa-2026",
  "buccaneers-vs-saints-tampa-2026",
  "downtown-st-pete-lighted-christmas-boat-parade-2026",
  "sarasota-holiday-boat-parade-of-lights-2026",
  "madeira-beach-festival-of-lights-holiday-boat-parade-2026",
  "clearwater-holiday-lighted-boat-parade-2026",
]);

export const JANNUS_LIVE_PLACE_ID = "ChIJ67uD6ZzhwogRmfsFSLl5R8I";
export const JANNUS_LIVE_PLACE_SLUG = "jannus-live-st-petersburg";

export const JANNUS_LIVE_UPCOMING_SHOWS = Object.freeze([
  Object.freeze({
    date: "2027-01-06",
    time: "7:00 PM",
    name: "The California Honeydrops",
    href: "/florida-events/california-honeydrops-jannus-live-2027",
    note: "Not on the live Ticketmaster /events feed on December 23, 2026.",
  }),
  Object.freeze({
    date: "2027-01-17",
    time: "7:15 PM",
    name: "The String Cheese Incident",
    href: "/events/saint-petersburg/the-string-cheese-incident--tm_Z7r9jZ1AA7Yx6",
    note: "Live /events Ticketmaster page.",
  }),
  Object.freeze({
    date: "2027-01-29",
    time: "7:00 PM",
    name: "Chelsea Cutler",
    href: "/events/saint-petersburg/chelsea-cutler--tm_Z7r9jZ1AAe_GK",
    note: "Live /events Ticketmaster page.",
  }),
  Object.freeze({
    date: "2027-01-31",
    time: "8:00 PM",
    name: "Nonpoint",
    href: "/events/saint-petersburg/nonpoint--tm_Z7r9jZ1AAZPv0",
    note: "Live /events Ticketmaster page.",
  }),
]);

export function jannusLiveUpcomingShows(place, today = siteTodayStr()) {
  const id = String(place?.id || place?.place_id || "");
  const slug = String(place?.slug || "");
  if (id !== JANNUS_LIVE_PLACE_ID && slug !== JANNUS_LIVE_PLACE_SLUG) return [];
  return JANNUS_LIVE_UPCOMING_SHOWS.filter((show) => show.date >= String(today));
}
