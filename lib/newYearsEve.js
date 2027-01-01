import { floridaPulseCruiseBookingClosed } from "./floridaPulse20261228.js";
import { NYE_ADDITIONAL_2026 } from "./newYearsEvePicks2026.js";
// lib/newYearsEve.js: Florida New Year's Eve 2026 pages (owner, 2026-11-25:
// "build the seasonal pages also. I want to start working on New Year's Eve").
//
// Listings come from verified Wayfind events, ticket sellers and organizer announcements.
//   1. Curated wf_events rows dated on Dec 31, 2026 (the same trusted, Florida,
//      upcoming gates as /florida-events: isEligible + isFloridaEvent).
//   2. NYE_TICKETED_2026: Dec 31 night shows and parties that Ticketmaster
//      itself lists, copied from the Ticketmaster events Wayfind's own
//      /api/events feed already fetched and cached (wf_places_cache ev2 rows,
//      read 2026-11-25). No new Ticketmaster requests. The button always goes
//      through /api/ticketmaster/go (CLAUDE.md revenue rule 4), never the raw URL.
//
// Nothing here invents a fact: a missing time reads "Time not announced yet",
// a missing price shows no price, "Free" only when the row says is_free.
// Sold out is labeled only when the organizer's own page says so (Selby
// Gardens New Year's Eve Gala, 2026-12-23). Commission never orders anything:
// cards sort by start time.
import { DISPLAYABLE_STATUS, eventDetailTicketAction, eventJsonLd, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { eventCalledOff, ticketsUnavailable } from "./ticketAvailability.js";
import { eventMapPoint } from "./eventLocation.js";
import { eventClockLabel, eventClockMinutes } from "./eventVisitFacts.js";
import { eventIsoWithOffset } from "./eventTime.js";
import { isTicketmasterFamily, ticketmasterGoUrl } from "./affiliates.js";
import { safeUrl } from "./links.js";
import { eventTicketCta } from "./eventTicketDeals.js";
import { eventTicketmasterExactUrl } from "./eventTicketmasterExact.js";
import { railIdsFor } from "./newYearsEveRails.js";

export const NYE_DATE = "2026-12-31";
// The day after the countdown. Region pages and ticket rows retire after it.
export const NYE_ENDS_ON = "2027-01-01";
// Factual content date for sitemap lastModified on NYE hub and live region pages.
export const NYE_CONTENT_UPDATED = "2026-12-31";
export const NYE_HUB_PATH = "/new-years-in-florida";
export const NYE_HUB_DESCRIPTION = "New Year's Eve 2026 in Florida: free Dec 31 fireworks, early family countdowns and ticketed parties across Tampa, Orlando, Miami and Sarasota.";
export const nyeHubTitleFor = (year) => `New Year's Eve in Florida ${year}: Fireworks, Countdowns and Parties`;
export const nyeHubSearchTitleCandidates = (year) => [
  nyeHubTitleFor(year),
  `New Year's Eve ${year} in Florida: Fireworks & Events`,
  `New Year's Eve in Florida ${year}: Fireworks`,
  `New Year's Eve in Florida ${year}`,
];
export const NYE_SURFACE = "nye_hub";
// A region gets its own page only with at least this many real listings, so
// no thin one-event page is offered to search engines.
export const NYE_MIN_REGION_EVENTS = 3;
export const NYE_TICKETED_MATCHED_AT = "2026-11-25";

const BLOG = "https://blog.gowayfind.com/";

// City names are compared lowercased with periods removed ("St. Pete" = "st pete").
// `title` is the page heading. `shortTitle` (2026-12-04 sitemap crawl) is the
// leaner search title used in <title> when the heading runs past about 60
// characters (lib/seoTitleFit.js); same keywords first, same year spot.
export const NYE_REGIONS = Object.freeze([
  { id: "tampa-bay", label: "Tampa Bay", place: "Tampa Bay",
    cities: ["tampa", "st petersburg", "st pete", "st pete beach", "clearwater", "clearwater beach", "treasure island", "madeira beach", "dunedin", "brooksville", "safety harbor", "largo", "wesley chapel", "palm harbor", "plant city", "indian rocks beach", "indian shores", "redington beach", "gulfport", "pinellas park", "seminole", "tarpon springs", "oldsmar", "new port richey", "dade city", "lutz", "land o lakes", "brandon", "riverview"],
    title: "New Year's Eve in Tampa Bay 2026: Fireworks, Countdowns and Parties",
    shortTitle: "New Year's Eve in Tampa Bay 2026: Free Fireworks",
    description: "New Year's Eve 2026 in Tampa, St. Pete and Clearwater: free beach fireworks, St. Pete Pier countdown and ticketed parties, with times and locations.",
    blog: { href: BLOG + "new-years-eve-tampa-bay-2026", label: "More New Year's Eve countdowns and fireworks in Tampa Bay" } },
  { id: "orlando", label: "Orlando", place: "Orlando",
    cities: ["orlando", "kissimmee", "sanford", "winter park", "lake buena vista", "celebration", "winter haven", "altamonte springs", "mount dora", "daytona beach", "melbourne", "lakeland", "ocala", "merritt island", "cocoa", "cocoa beach", "titusville", "palm bay", "satellite beach", "rockledge"],
    title: "New Year's Eve in Orlando 2026: Countdowns, Shows and Parties",
    shortTitle: "New Year's Eve in Orlando 2026: Fireworks & Events",
    description: "New Year's Eve 2026 in Orlando and Central Florida: free fireworks and drone shows, theme park countdowns, concerts and parties with times and tickets.",
    blog: { href: BLOG + "new-years-eve-orlando-2026", label: "More New Year's Eve plans in Orlando" } },
  { id: "miami", label: "Miami and Fort Lauderdale", place: "Miami and Fort Lauderdale",
    cities: ["miami", "miami beach", "fort lauderdale", "hallandale beach", "hollywood", "coral gables", "key biscayne", "north miami beach", "aventura", "sunrise", "plantation", "davie", "weston", "coral springs", "pembroke pines", "doral", "pompano beach", "deerfield beach"],
    title: "New Year's Eve in Miami and Fort Lauderdale 2026: Parties and Countdowns",
    shortTitle: "New Year's Eve in Miami & Fort Lauderdale 2026",
    description: "New Year's Eve 2026 in Miami, Miami Beach and Fort Lauderdale: the free downtown countdown, club nights and concerts, with start times and ticket links." },
  { id: "palm-beach", label: "Palm Beach and Treasure Coast", place: "Palm Beach and the Treasure Coast",
    cities: ["west palm beach", "palm beach", "boca raton", "delray beach", "jupiter", "palm beach gardens", "lake worth beach", "fort pierce", "stuart", "vero beach", "port st lucie", "port saint lucie"],
    title: "New Year's Eve in West Palm Beach and Boca Raton 2026",
    shortTitle: "New Year's Eve in Palm Beach & Boca Raton 2026",
    description: "New Year's Eve 2026 in West Palm Beach, Boca Raton and Fort Pierce: a free waterfront party with fireworks plus Dec 31 shows, with times and ticket links." },
  { id: "sarasota-bradenton", label: "Sarasota and Bradenton", place: "Sarasota and Bradenton",
    cities: ["sarasota", "bradenton", "lakewood ranch", "longboat key", "venice", "anna maria", "holmes beach", "bradenton beach", "siesta key", "palmetto", "parrish", "north port"],
    title: "New Year's Eve in Sarasota and Bradenton 2026",
    description: "New Year's Eve 2026 in Sarasota, Bradenton and Venice: free Pineapple Drop and bayfront fireworks, UTC 9 p.m. show, drone countdown and galas.",
    blog: { href: BLOG + "new-years-eve-sarasota-bradenton-2026", label: "New Year's Eve 2026 in Sarasota, Bradenton and Longboat Key" } },
  { id: "jacksonville", label: "Jacksonville and Amelia Island", place: "Jacksonville and Amelia Island",
    cities: ["jacksonville", "jacksonville beach", "fernandina beach", "amelia island", "atlantic beach", "neptune beach", "st augustine", "st augustine beach", "vilano beach"],
    title: "New Year's Eve in Jacksonville 2026: Fireworks and the Shrimp Drop",
    shortTitle: "New Year's Eve in Jacksonville 2026: Fireworks",
    description: "New Year's Eve 2026 in Jacksonville and Fernandina Beach: midnight fireworks over the St. Johns River, the Shrimp Drop and a Dec 31 hockey night." },
  { id: "panhandle", label: "Panhandle and Tallahassee", place: "the Panhandle and Tallahassee",
    cities: ["pensacola", "pensacola beach", "panama city beach", "panama city", "destin", "fort walton beach", "navarre", "tallahassee", "santa rosa beach", "miramar beach", "seaside"],
    title: "New Year's Eve on the Florida Panhandle 2026: Pensacola, Panama City Beach, Tallahassee",
    shortTitle: "New Year's Eve in the Florida Panhandle 2026",
    description: "New Year's Eve 2026 in Pensacola, Panama City Beach and Tallahassee: beach ball drops, fireworks and a symphony night (mostly Central Time)." },
  { id: "north-central", label: "Gainesville and North Central Florida", place: "Gainesville and North Central Florida",
    cities: ["gainesville", "alachua", "high springs"],
    title: "New Year's Eve in Gainesville and North Central Florida 2026",
    shortTitle: "New Year's Eve in Gainesville 2026: Fireworks",
    description: "New Year's Eve 2026 in Gainesville and North Central Florida: free 6:30 p.m. Depot Park fireworks and Bo Diddley Plaza midnight countdown." },
  { id: "florida-keys", label: "Florida Keys and Key West", place: "the Florida Keys",
    cities: ["key west", "marathon", "key largo", "islamorada", "big pine key", "duck key"],
    title: "New Year's Eve in Key West and the Florida Keys 2026",
    shortTitle: "New Year's Eve in Key West & Florida Keys 2026",
    description: "New Year's Eve 2026 in Key West and the Florida Keys: Sloppy Joe's Conch Shell, Red Shoe and Pirate Wench midnight drops, plus waterfront dinners." },
  { id: "southwest", label: "Fort Myers and Naples", place: "Fort Myers and Naples",
    cities: ["fort myers", "fort myers beach", "cape coral", "naples", "bonita springs", "marco island", "sanibel", "punta gorda"],
    title: "New Year's Eve in Fort Myers and Naples 2026",
    description: "New Year's Eve 2026 in Fort Myers, Naples and Punta Gorda: Gulf fireworks, waterfront countdowns, rooftop parties and kids' drops with start times." },
]);

// Dec 31 night shows and parties Ticketmaster lists (see the header). `id` is
// Ticketmaster's own event id as the feed carries it; `time` is Ticketmaster's
// local start time. Only listings whose name says New Year's or that start in
// the evening of Dec 31 at an entertainment venue; no sports except a game the
// seller itself bills as a New Year's celebration.
export const NYE_TICKETED_2026 = Object.freeze([
  { id: "tm_vvG1VZ_fhrT2GZ", name: "2027 NYE Celebration featuring Two Friends", venue: "Seminole Hard Rock Tampa Event Center", city: "Tampa", time: "21:00", kind: "party",
    url: "https://www.ticketmaster.com/2027-nye-celebration-featuring-two-friends-tampa-florida-12-31-2026/event/0D006546DEFCF300" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_Z7r9jZ1A7P3Zx", name: "Salute To Vienna", venue: "Ruth Eckerd Hall", city: "Clearwater", time: "15:00", kind: "show",
    url: "https://www.ticketmaster.com/event/Z7r9jZ1A7P3Zx" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  // Dec 31, 2026: Ticketmaster's own feed (Wayfind's cached read, Dec 30) and
  // Orlando Weekly (Dec 23) both give 7:30 PM; the Nov 25 copy said 8 PM.
  { id: "tm_1AeFZ_3GknHG7xp", name: "WJRR's Heavy New Year ft. Sevendust", venue: "House of Blues Orlando", city: "Orlando", time: "19:30", kind: "concert",
    url: "https://www.ticketmaster.com/wjrrs-heavy-new-year-ft-sevendust-orlando-florida-12-31-2026/event/2200652ABC304896" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_1AxZk44GkdbGAJW", name: "Magic Rocks!", venue: "Hard Rock Live Orlando", city: "Orlando", time: "20:00", kind: "show",
    url: "https://www.ticketmaster.com/magic-rocks-orlando-florida-12-31-2026/event/22006555D83059BD" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_Z7r9jZ1A7-_vU", name: "Blue Man Group", venue: "ICON Park", city: "Orlando", time: "19:00", kind: "show",
    url: "https://www.ticketmaster.com/event/Z7r9jZ1A7-_vU" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_rZ7HnEZ1Af8KO0", name: "Fontainebleau Presents: David Guetta, New Year's Eve 2027", venue: "Fontainebleau Miami Beach", city: "Miami Beach", time: "21:00", kind: "party",
    url: "https://www.ticketweb.com/event/fontainebleau-presents-david-guetta-fontainebleau-miami-beach-tickets/14413824" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_Z7r9jZ1AAAvbz", name: "Dom Dolla", venue: "Factory Town", city: "Miami", time: "21:00", kind: "party",
    url: "https://www.ticketmaster.com/event/Z7r9jZ1AAAvbz" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_rZ7HnEZ1Afuae7", name: "Adriatique", venue: "LIV Nightclub Miami", city: "Miami Beach", time: "23:30", kind: "party",
    url: "https://www.ticketweb.com/event/adriatique-liv-nightclub-miami-tickets/14349084" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_Z7r9jZ1AAZbk3", name: "Lettuce", venue: "Miami Beach Bandshell", city: "Miami Beach", time: "20:30", kind: "concert",
    url: "https://www.ticketmaster.com/event/Z7r9jZ1AAZbk3" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_vvG1VZ_pw6T71V", name: "Hollywood Nights NYE", venue: "Gulfstream Park Racing and Casino", city: "Hallandale Beach", time: "19:00", kind: "party",
    url: "https://www.ticketmaster.com/hollywood-nights-nye-hallandale-beach-florida-12-31-2026/event/0D00656C87FC42B4" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_vvG1VZ_3BntExf", name: "Murray the Magician", venue: "The Studio at Mizner Park", city: "Boca Raton", time: "20:30", kind: "show",
    url: "https://www.ticketmaster.com/murray-the-magician-boca-raton-florida-12-31-2026/event/0D00652EAAA67894" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_vvG1VZ_2pqE7y9", name: "Straight No Chaser", venue: "Sunrise Theatre", city: "Fort Pierce", time: "19:30", kind: "concert",
    url: "https://www.ticketmaster.com/straight-no-chaser-fort-pierce-florida-12-31-2026/event/0D0064F59D9C4E57" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_G5viZ_a034C8S", name: "Pensacola Symphony Orchestra: \"My Way\"", venue: "Pensacola Saenger Theatre", city: "Pensacola", time: "19:00", kind: "concert", timezone: "America/Chicago",
    url: "https://www.ticketmaster.com/pensacola-symphony-orchestra-my-way-pensacola-florida-12-31-2026/event/1B0064991254E433" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
  { id: "tm_1AxZkfNGkdEJMBN", name: "Jacksonville Icemen vs Orlando Solar Bears: New Year's Celebration", venue: "VyStar Veterans Memorial Arena", city: "Jacksonville", time: "17:00", kind: "sports",
    url: "https://www.ticketmaster.com/jacksonville-icemen-vs-orlando-solar-bears-jacksonville-florida-12-31-2026/event/22006523E79B7EA3" }, // wf-affiliate-allow: official — destination only; the button always wraps it in ticketmasterGoUrl
]);

// 2026 editions confirmed on the organizer's or venue's own page (read
// 2026-11-25; the quoted evidence is in the PR). Facts the page does not state
// stay null: no time means "Time not announced yet". Organizer ticket links are
// plain links (nofollow), never sponsored. A page that still shows last year,
// or no year, is not listed as a current edition.
// midnightCountdown marks an explicitly scheduled midnight show or countdown
// confirmed by the listed source for this edition. Start times stay separate.
export const NYE_RESEARCHED_CHECKED_AT = "2026-11-25";
export const NYE_RESEARCHED_2026 = Object.freeze([
  { id: "sarasota-pineapple-drop-2026", name: "Downtown Sarasota New Year's Eve Pineapple Drop", venue: "Selby Five Points Park, Main Street", city: "Sarasota", time: "13:00", price: "Free", fireworks: true,
    endDate: "2027-01-01", endTime: "01:00", midnightCountdown: true,
    // The carnival operator and Visit Sarasota County both confirm the Dec 31 start.
    hook: "The Dec 31 block party starts at 1 p.m. The pineapple drops at midnight at Main Street and Lemon Avenue, followed by fireworks over the bayfront. Paid parking is waived on Dec 31 and Jan 1; posted time limits and downtown closures still apply.",
    officialUrl: "https://www.sarasotafl.gov/Events-directory/Downtown-Sarasota-New-Years-Eve-Pineapple-Drop" },
  { id: "selby-gardens-nye-gala-2026", name: "New Year's Eve Gala at Selby Gardens", venue: "Marie Selby Botanical Gardens, Downtown Sarasota", city: "Sarasota", time: "19:00", price: "Sold out",
    soldOut: true,
    hook: "A black tie gala with a seated four course dinner and private access to Lights in Bloom, ending with a champagne toast and a view of the fireworks over Sarasota Bay. Selby Gardens lists the 2026 gala as sold out. Public Lights in Bloom is closed on New Year's Eve; only gala guests have the gardens that night.",
    officialUrl: "https://selby.org/dsc/dsc-special-events/new-years-eve", seller: "Selby Gardens" },
  { id: "westin-sarasota-nye-soiree-2026", name: "The Westin Sarasota New Year's Eve Soirée", venue: "The Roof Bar & Eats, The Westin Sarasota", city: "Sarasota", time: "21:00", price: "$200, ages 21+",
    hook: "A rooftop party with small bites, a live DJ and a champagne toast at midnight. Drinks are sold separately.",
    officialUrl: "https://www.eventbrite.com/e/the-westin-sarasota-new-years-eve-soiree-tickets-1995133802912", ticketUrl: "https://www.eventbrite.com/e/the-westin-sarasota-new-years-eve-soiree-tickets-1995133802912", seller: "Eventbrite" },
  { id: "seaworld-orlando-nye-2026", name: "New Year's Eve at SeaWorld Orlando", venue: "SeaWorld Orlando", city: "Orlando", time: null, price: "Included with admission", fireworks: true,
    midnightCountdown: true,
    hook: "SeaWorld lists midnight fireworks, DJ dance parties from 8:30 p.m. and a Sesame Street Land countdown that ends at 11 p.m. A paid VIP fireworks happy hour is extra.",
    officialUrl: "https://seaworld.com/orlando/events/new-years-eve/" },
  { id: "legoland-florida-kids-nye-2026", name: "Kids' New Year's Eve at LEGOLAND Florida", venue: "LEGOLAND Florida Resort", city: "Winter Haven", time: null, price: "Included with admission", fireworks: true,
    hook: "An early countdown so kids can celebrate before bedtime, with live music and fireworks made to look like LEGO bricks. LEGOLAND has not posted the countdown time yet.",
    officialUrl: "https://www.legoland.com/florida/blog/kids-new-years-eve-guide/" },
  { id: "walt-disney-world-nye-2026", name: "New Year's Eve at Walt Disney World", venue: "Walt Disney World Resort", city: "Lake Buena Vista", time: null, price: "Included with admission", fireworks: true,
    hook: "Disney says Dec 31 brings dance parties, special dining and entertainment, and a New Year's Eve fireworks show across the resort. It has not posted park hours or show times yet.",
    officialUrl: "https://disneyworld.disney.go.com/destinations/disney-springs/calendar/" },
  { id: "countdown-miami-bayfront-park-2026", name: "The Countdown Miami at Bayfront Park", venue: "Bayfront Park", city: "Miami", time: "17:00", price: "Free RSVP, VIP tickets", fireworks: true,
    midnightCountdown: true,
    hook: "A waterfront festival with Afrojack, Sean Paul, Mario, Oscar De Leon and Wilfrido Vargas and fireworks over Biscayne Bay at midnight. Gates open at 5 p.m.",
    officialUrl: "https://thecountdownmiami.com/2027/", ticketUrl: "https://shotgun.live/en/events/the-countdown-miami-at-bayfront-park-2026", ticketLabel: "RSVP or VIP tickets ↗", seller: "Shotgun" },
  { id: "miami-beach-ocean-drive-fireworks-2026", name: "New Year's Eve Fireworks on Ocean Drive", venue: "Lummus Park beachfront, Ocean Drive", city: "Miami Beach", time: null, price: null, fireworks: true,
    hook: "The City of Miami Beach and the Ocean Drive Association launch fireworks from the Lummus Park beachfront. The city's page gives two different times, so check it before you go.",
    officialUrl: "https://events.miamibeachfl.gov/event/new-years-eve-fireworks-on-ocean-drive" },
  { id: "orchestra-miami-nye-2026", name: "Orchestra Miami's New Year's Eve Celebration", venue: "Collins Park Beachfront", city: "Miami Beach", time: "20:00", price: "Free", fireworks: true,
    midnightCountdown: true,
    hook: "A free orchestra concert on the sand between 21st and 22nd streets, 8 p.m. to midnight, with fireworks at midnight. Upgraded seating costs extra.",
    officialUrl: "https://events.miamibeachfl.gov/event/orchestra-miamis-new-years-eve-celebration" },
  { id: "regatta-grove-nye-2026", name: "NYE 2027 Celebration and Fireworks at Regatta Grove", venue: "Regatta Grove, Coconut Grove", city: "Miami", time: "20:00", price: "Ages 21+", fireworks: true,
    hook: "A waterfront party with music, a midnight countdown and fireworks. Coastal chic dress code, rain or shine, and all sales are final.",
    officialUrl: "https://www.eventbrite.com/e/nye-2027-celebration-fireworks-show-at-regatta-grove-tickets-2004658465434", ticketUrl: "https://www.eventbrite.com/e/nye-2027-celebration-fireworks-show-at-regatta-grove-tickets-2004658465434", seller: "Eventbrite" },
  ...NYE_ADDITIONAL_2026,
]);

// Some curated Wayfind pages use a different title from the organizer listing.
const ORGANIZER_PICK_BY_CURATED_SLUG = {
  "mosi-quantum-countdown-noon-years-eve-tampa-2026": "quantum-countdown-mosi-2026",
  "sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026": "clearwater-sunset-to-sparkle-2026",
  "downtown-countdown-fort-lauderdale-2026": "fort-lauderdale-downtown-countdown-2026",
  "shrimp-drop-fernandina-beach-nye-2026": "fernandina-shrimp-drop-2026",
  "countdown-at-cascades-tallahassee-2026": "tallahassee-countdown-at-cascades-2026",
  "downtown-nye-celebration-fort-myers-2026": "fort-myers-river-district-nye-2026",
  "rocking-new-year-2027-at-sunset-walk-2026": "sunset-walk-rocking-new-year-2026",
  "clematis-by-night-new-years-eve-west-palm-beach-2026": "sandi-ferris-fireworks-2026",
  "new-years-eve-beach-ball-drop-2026": "panama-city-beach-ball-drop-2026",
  "nye-on-the-pier-st-petersburg-2026": "st-pete-pier-nye-2026",
  "jacksonville-new-year-s-eve-fireworks-2026": "jacksonville-riverfront-fireworks-2026",
  "key-west-red-shoe-drop-2026": "key-west-red-shoe-2026",
  // Dec 24: these showed twice, once with no photo (a stand in balloon picture
  // until #3814) and once with the reviewed photo of the same event and venue.
  "tampa-riverwalk-new-years-eve-fireworks-2026": "tampa-riverwalk-nye-2026",
  "miami-beach-new-years-eve-fireworks-ocean-drive-2026": "miami-beach-ocean-drive-fireworks-2026",
  "orchestra-miami-new-years-eve-celebration-2026": "orchestra-miami-nye-2026",
  "sloppy-joes-conch-shell-drop-key-west-2026": "key-west-conch-drop-2026",
  "new-years-eve-on-main-street-daytona-beach-2026": "daytona-main-street-nye-2026",
  // Dec 25: five more shown twice, same event, place and night on both rows.
  "seaside-new-years-eve-celebration-2026": "seaside-countdown-2026",
  "new-years-eve-fireworks-vilano-beach-2026": "vilano-beach-fireworks-2026",
  "punta-gorda-new-years-eve-fireworks-fishermens-village-2026": "punta-gorda-fishermens-village-fireworks-2026",
  "new-years-eve-waterside-place-lakewood-ranch-2026": "waterside-place-nye-2026",
  "downtown-countdown-gainesville-2026": "gainesville-downtown-countdown-2026",
  "new-years-eve-at-utc-2026": "utc-nye-2026",
  "yacht-starship-nye-cruise-2026": "yacht-starship-nye-cruise-2026",
};

// A curated Wayfind page and a Ticketmaster listing for the same show (Dec 24:
// Lettuce at the Miami Beach Bandshell showed twice). The curated card stays,
// with the partner ticket button when it has none of its own.
const TICKETED_BY_CURATED_SLUG = {
  "lettuce-new-years-eve-miami-beach-bandshell-2026": "tm_Z7r9jZ1AAZbk3",
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const nameKey = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
// "New Year's Eve at Dave & Buster's" and "New Year's Eve with Arnez J." share the
// key "new years eve": a key made only of these words names no event, so it
// never matches a curated row to an organizer pick (Dec 24: Dave & Buster's
// Tampa took Arnez J.'s 7 p.m. and hid his card).
const GENERIC_NAME_WORDS = new Set(["new", "years", "year", "eve", "nye", "at", "the", "with", "in", "on", "of", "a", "and"]);
const namesEvent = (key) => key.split(" ").some((w) => w && !GENERIC_NAME_WORDS.has(w));
// The same name with those words left out: "seaworld orlando", "dave busters".
const eventKey = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter((w) => w && !GENERIC_NAME_WORDS.has(w)).slice(0, 3).join(" ");
const sameEventName = (a, b) => (namesEvent(nameKey(a)) && nameKey(a) === nameKey(b)) || (!!eventKey(a) && eventKey(a) === eventKey(b));
const normCity = (c) => String(c || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
const CITY_TO_REGION = new Map(NYE_REGIONS.flatMap((r) => r.cities.map((c) => [c, r.id])));

// ONE FAMILY RULE (2026-12-30). The Family filter, the family topic page and
// the FAQ used two different tests, so the FAQ said 22 family listings while
// the Family filter showed 33. Every surface now reads this one predicate
// (set once on each card by nyeModel, reused by lib/newYearsEveHoliday.js and
// the family topic page). The family rail counts; an 18+ or 21+ listing never does.
const NYE_FAMILY_WORDS = /\b(?:kids?|children|families|family[ -](?:friendly|countdown|celebration))\b/i;
const NYE_ADULTS_ONLY = /\b(?:18|21)\+|\badults[ -]only\b/i;
export function nyeIsFamily(card, audience = null) {
  if (!card) return false;
  const text = [card.name, card.hook, card.price].filter(Boolean).join(" ");
  if (NYE_ADULTS_ONLY.test(text)) return false;
  return card.family === true || railIdsFor(card).includes("family")
    || (Array.isArray(audience) && audience.includes("families")) || NYE_FAMILY_WORDS.test(text);
}

// SAME SHOW, TWO SOURCES (2026-12-30). A partner import (Ticketmaster) and a
// hand-checked listing for one show: "Salute To Vienna" (Ticketmaster) and
// "Salute to Vienna New Year's Concert (Clearwater)" (Ruth Eckerd Hall's own
// page), same venue, Dec 31, 3 PM, showed as two cards. They are one show when
// the city, the venue and the start time match AND the names share a word
// that names the act (not "new year's", the venue or the city), so two
// different shows in one venue at the same minute never fold.
const venueKey = (v) => String(v || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, " ")
  .split(/\s+/).filter((w) => w && w !== "the").join(" ");
const VENUE_GENERIC = new Set(["center", "centre", "hall", "theater", "theatre", "park", "arena", "club", "event", "events", "live", "stage", "and", "of", "at", "room", "bar", "beach", "downtown"]);
function sameVenue(a, b) {
  const x = venueKey(a), y = venueKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // "Hard Rock Event Center" inside "Seminole Hard Rock Tampa Event Center":
  // every word of the shorter name (two or more) appears in the longer one.
  const [short, long] = x.split(" ").length <= y.split(" ").length ? [x.split(" "), new Set(y.split(" "))] : [y.split(" "), new Set(x.split(" "))];
  return short.length >= 2 && short.some((w) => !VENUE_GENERIC.has(w)) && short.every((w) => long.has(w));
}
const actWords = (name, venue, city) => {
  const skip = new Set([...GENERIC_NAME_WORDS, ...venueKey(venue).split(" "), ...venueKey(city).split(" "), "concert", "show", "party", "celebration", "presents", "featuring", "ft", "live", "2026", "2027"]);
  return new Set(String(name || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !skip.has(w)));
};
export function nyeSameShow(card, ticket) {
  if (!card || !ticket || !card.time || !ticket.time) return false;
  if (String(card.time).slice(0, 5) !== String(ticket.time).slice(0, 5)) return false;
  if (normCity(card.city) !== normCity(ticket.city) || !sameVenue(card.venue, ticket.venue)) return false;
  const a = actWords(card.name, card.venue, card.city);
  return [...actWords(ticket.name, ticket.venue, ticket.city)].some((w) => a.has(w));
}

export function nyeRegionForCity(city) {
  return CITY_TO_REGION.get(normCity(city)) || null;
}

export function nyeRegion(id) {
  return NYE_REGIONS.find((r) => r.id === id) || null;
}

export const nyeRegionPath = (id) => NYE_HUB_PATH + "/" + id;

const NYE_WORDS = /new\s*year|\bnye\b|countdown|ball drop|shrimp drop|shoe drop/i;
const NYE_SUBCATEGORY = /^(nye|new[\s-]*years?[\s-]*eve)$/i;

// ORGANIZER-BILLED NEW YEAR'S SHOWS (2026-12-26). The two tests below read only
// the stored name and subcategory, so a run whose title is just the act's name
// was left off every New Year's page even though the venue sells its Dec 31
// performance as a New Year's celebration (Grahame Lesh & Friends at The
// Parker: all 18 pages omitted it four days before the show). Each entry is
// checked on the organizer's own page and carries the Dec 31 start time, which
// can differ from the run's stored first-night clock. A row still has to be
// displayable and run on Dec 31 to count. Not a place for any event that merely
// happens that day.
export const NYE_VERIFIED_SHOWS_2026 = Object.freeze({
  // browardcenter.org, checked Dec 26, 2026: "Ring in New Year's 2027", shows
  // Wed Dec 30 at 8 PM and Thu Dec 31 at 9 PM, Lillian S. Wells Hall at The Parker.
  "grahame-lesh-and-friends-fort-lauderdale-2026": Object.freeze({
    time: "21:00", checkedAt: "2026-12-26",
    officialUrl: "https://www.browardcenter.org/events/detail/grahame-lesh-and-friends-2026",
  }),
});
function verifiedNyeShow(row, date) {
  if (date !== NYE_DATE || !row || !Object.hasOwn(NYE_VERIFIED_SHOWS_2026, String(row.slug || ""))) return null;
  // A corrected row lists its performance days; a show with no Dec 31 night is out.
  if (Array.isArray(row.occurrence_dates) && !row.occurrence_dates.includes(date)) return null;
  return NYE_VERIFIED_SHOWS_2026[row.slug];
}

// A curated row that IS a New Year's Eve event on Dec 31, 2026 (not just any
// event that happens to run that day, like a bowl game or a light show).
export function isNyeCuratedRow(row, date = NYE_DATE) {
  if (!row || typeof row !== "object") return false;
  if (!DISPLAYABLE_STATUS.has(row.event_status)) return false;
  const start = String(row.start_date || "");
  const end = String(row.end_date || row.start_date || "");
  if (!ISO_DAY.test(start) || start > date || end < date) return false;
  return NYE_SUBCATEGORY.test(String(row.subcategory || "").trim()) || NYE_WORDS.test(String(row.event_name || ""))
    || !!verifiedNyeShow(row, date);
}

function whenLabel(time, date = NYE_DATE) {
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
  const clock = eventClockLabel(time);
  return weekday + ", Dec 31 · " + (clock || "Time not announced yet");
}

function priceLabel(row) {
  if (row.is_free === true) return "Free";
  const min = row.price_min == null ? null : Number(row.price_min);
  if (Number.isFinite(min) && min > 0) return "From $" + (Number.isInteger(min) ? min : min.toFixed(2));
  return null;
}

function curatedCard(row, today, date, now) {
  const soldOut = ticketsUnavailable(row);
  // A verified multi-night run shows its Dec 31 clock and sells its Dec 31
  // night here, never the night before (the stored clock and the "next
  // performance" ticket both belong to the first night).
  const show = verifiedNyeShow(row, date);
  const nightUrl = show && !soldOut ? eventTicketmasterExactUrl(row.event_id, date, { until: date }) : null;
  const nightHref = nightUrl ? ticketmasterGoUrl(nightUrl, { surface: NYE_SURFACE, contentId: row.event_id, offerId: row.event_id }) : null;
  const ticket = soldOut ? null : nightHref
    ? { kind: "affiliate", href: nightHref, label: "Get tickets ↗" }
    : eventDetailTicketAction(row, { surface: NYE_SURFACE, today, now });
  const startTime = show ? show.time : row.start_time;
  const text = [row.event_name, row.card_hook, row.editorial_summary].filter(Boolean).join(" ");
  return {
    key: "wf:" + row.event_id,
    source: "curated",
    id: row.event_id,
    slug: row.slug,
    name: row.event_name,
    city: row.city,
    venue: row.venue || null,
    region: nyeRegionForCity(row.city),
    time: startTime ? String(startTime).slice(0, 5) : null,
    when: whenLabel(startTime, date),
    date: row.start_date,
    kind: [row.category, row.subcategory].filter(Boolean).join(" "),
    photo: safeUrl(row.hero_image),
    photoAttr: row.photoAttr || null,
    photoAttrHref: row.photoAttrHref || null,
    price: soldOut ? "Sold out" : priceLabel(row),
    soldOut,
    hook: row.card_hook || null,
    fireworks: /firework/i.test(text),
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null,
    officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored nofollow noopener" : "noopener nofollow", seller: null } : null,
    centralTime: String(row.timezone || "") === "America/Chicago",
    audience: Array.isArray(row.audience) ? row.audience : null,
    jsonLd: eventJsonLd(row, { today, now }),
  };
}

function ticketedCard(entry) {
  const href = ticketmasterGoUrl(entry.url, { surface: NYE_SURFACE, contentId: entry.id, offerId: entry.id });
  const tz = entry.timezone || "America/New_York";
  return {
    key: "tm:" + entry.id,
    source: "ticketmaster",
    id: entry.id,
    name: entry.name,
    city: entry.city,
    venue: entry.venue,
    region: nyeRegionForCity(entry.city),
    time: entry.time,
    when: whenLabel(entry.time),
    price: null,
    hook: null,
    kind: entry.kind,
    fireworks: false,
    detailHref: null,
    officialHref: null,
    ticket: href ? { href, label: "Get tickets ↗", rel: "sponsored nofollow noopener", seller: /ticketweb/i.test(entry.url) ? "TicketWeb" : "Ticketmaster" } : null,
    centralTime: tz === "America/Chicago",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Event",
      name: entry.name,
      startDate: eventIsoWithOffset(NYE_DATE, entry.time, tz),
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: entry.venue, address: { "@type": "PostalAddress", addressLocality: entry.city, addressRegion: "FL", addressCountry: "US" } },
      offers: { "@type": "Offer", url: entry.url, priceCurrency: "USD" },
    },
  };
}

function researchedCard(entry) {
  const official = safeUrl(entry.officialUrl) || null;
  const soldOut = entry.soldOut === true;
  const ticketHref = soldOut ? null : (safeUrl(entry.ticketUrl) || null);
  // A listing included with park admission sells the park's own ticket through
  // a reviewed partner deal (lib/eventTicketDeals.js), never a guessed link.
  const partner = soldOut || ticketHref ? null : eventTicketCta(entry.id, { surface: NYE_SURFACE, page: "new-years-in-florida" });
  const tz = entry.timezone || "America/New_York";
  const point = eventMapPoint(entry);
  return {
    key: "rs:" + entry.id,
    source: "organizer",
    id: entry.id,
    name: entry.name,
    city: entry.city,
    venue: entry.venue,
    region: nyeRegionForCity(entry.city),
    time: entry.time || null,
    // The clock badge: the start time, else the dated moment the organizer
    // names (a midnight show, a noon countdown). Never invented; null stays TBA.
    badgeTime: entry.time || entry.badgeTime || entry.startTime || null,
    when: entry.whenText || whenLabel(entry.time),
    date: entry.startDate || NYE_DATE,
    rails: entry.rails || null,
    midnightCountdown: entry.midnightCountdown === true,
    price: soldOut ? "Sold out" : (entry.price || null),
    soldOut,
    hook: entry.hook,
    fireworks: entry.fireworks === true,
    detailHref: entry.detailHref || null,
    officialHref: official && official !== ticketHref ? official : null,
    ticket: ticketHref ? { href: ticketHref, label: entry.ticketLabel || "Get tickets ↗", rel: "noopener nofollow", seller: entry.seller || null }
      : partner ? { href: partner.href, label: partner.label, rel: "sponsored nofollow noopener", seller: partner.via } : null,
    centralTime: tz === "America/Chicago",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Event",
      name: entry.name,
      startDate: eventIsoWithOffset(entry.startDate || NYE_DATE, entry.startTime || entry.time, tz),
      ...(entry.endDate ? { endDate: eventIsoWithOffset(entry.endDate, entry.endTime, tz) } : {}),
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      description: entry.hook,
      location: {
        "@type": "Place",
        name: entry.venue,
        address: { "@type": "PostalAddress", addressLocality: entry.city, addressRegion: "FL", addressCountry: "US" },
        ...(point ? { geo: { "@type": "GeoCoordinates", latitude: point.lat, longitude: point.lng } } : {}),
      },
      ...(soldOut ? { offers: { "@type": "Offer", availability: "https://schema.org/SoldOut", url: official } } : {}),
      ...(entry.price === "Free" ? { isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD", url: official || ticketHref } } : {}),
      ...(official ? { organizer: { "@type": "Organization", url: official } } : {}),
    },
  };
}

// A card with no start time sorts by its badge moment; a midnight badge sorts
// last in the night, never before the morning listings.
const sortMinutes = (c) => {
  if (c.time) return eventClockMinutes(c.time);
  const m = eventClockMinutes(c.badgeTime);
  return m === 0 ? 24 * 60 : m;
};
const byStart = (a, b) => {
  const am = sortMinutes(a), bm = sortMinutes(b);
  if (am == null && bm == null) return a.name.localeCompare(b.name);
  if (am == null) return 1;
  if (bm == null) return -1;
  return am - bm || a.name.localeCompare(b.name);
};

/**
 * Everything the NYE pages render. `rows` are curated wf_events rows (any set;
 * only NYE rows on Dec 31 that pass the hub's gates are kept). After New Year's
 * Day the ticketed listings retire and curated rows drop by their own end date.
 */
export function nyeModel(rows, today, { now = new Date(), ticketed = NYE_TICKETED_2026, researched = NYE_RESEARCHED_2026 } = {}) {
  if (!ISO_DAY.test(String(today || ""))) throw new Error("nyeModel requires an Eastern calendar date");
  const year = Number(today.slice(0, 4));
  const date = year + "-12-31";
  const seasonEnd = (year + 1) + "-01-01";
  // A called-off row is matched with the rest, then leaves with its code-held twins
  // (the organizer pick and the partner listing). Dropped any earlier, the twin
  // would come back as a live card with a ticket button.
  const matched = (Array.isArray(rows) ? rows : [])
    .filter((row) => {
      const off = eventCalledOff(row);
      const listed = off ? { ...row, event_status: "scheduled", ticket_status: null } : row;
      return isNyeCuratedRow(listed, date) && isEligible(listed, { now }) && isFloridaEvent(row);
    })
    .map((row) => ({ card: curatedCard(row, today, date, now), off: eventCalledOff(row) || floridaPulseCruiseBookingClosed(row, now) }));
  const matchedCards = matched.map((m) => m.card);
  const tickets = date !== NYE_DATE || today > NYE_DATE ? [] : ticketed.filter((e) => isTicketmasterFamily(e.url)).map(ticketedCard).filter((c) => c.ticket);
  const covered = new Set();
  if (date === NYE_DATE) {
    for (const card of matchedCards) {
      const knownId = ORGANIZER_PICK_BY_CURATED_SLUG[card.slug];
      const pick = researched.find((entry) => knownId === entry.id
        || (!knownId && normCity(entry.city) === normCity(card.city) && sameEventName(card.name, entry.name)));
      if (!pick) continue;
      covered.add(pick.id);
      card.editionPickId = pick.id;
      card.rails = pick.rails || null;
      card.midnightCountdown = pick.midnightCountdown === true;
      card.fireworks ||= pick.fireworks === true;
      // A curated row with no stored clock read "TBA" even when the organizer
      // pick it matched carries the checked start (Sarasota Pineapple Drop,
      // Dec 23). The pick's time fills the gap; a stored row time always wins.
      if (!card.time && pick.time) {
        card.time = pick.time;
        card.when = whenLabel(pick.time, date);
      }
      if (pick.whenText) card.when = pick.whenText;
      if (pick.soldOut === true) {
        card.soldOut = true;
        card.price = "Sold out";
        card.ticket = null;
      }
    }
  }
  const organizer = date !== NYE_DATE || today > NYE_DATE ? [] : researched.filter((entry) => !covered.has(entry.id) && !floridaPulseCruiseBookingClosed(entry.id, now)).map(researchedCard);
  const ticketCovered = new Set();
  const fold = (card, twin) => {
    ticketCovered.add(twin.id);
    card.editionPickId ||= twin.id; // its reviewed photo binding is keyed by the Ticketmaster id
    if (!card.soldOut && !String(card.ticket?.rel || "").split(/\s+/).includes("sponsored")) card.ticket = twin.ticket;
  };
  for (const card of matchedCards) {
    const twin = tickets.find((t) => t.id === TICKETED_BY_CURATED_SLUG[card.slug]);
    if (twin) fold(card, twin);
  }
  // The hand-checked listing keeps its page, photo and facts; the partner copy
  // folds in and lends its tracked ticket button (2026-12-30, see nyeSameShow).
  for (const card of [...matchedCards, ...organizer]) {
    const twin = tickets.find((t) => !ticketCovered.has(t.id) && nyeSameShow(card, t));
    if (twin) fold(card, twin);
  }
  const curated = matched.filter((m) => !m.off).map((m) => m.card);
  const all = [...curated, ...organizer, ...tickets.filter((t) => !ticketCovered.has(t.id))].sort(byStart);
  for (const card of all) card.family = nyeIsFamily(card, card.audience);
  const regions = NYE_REGIONS.map((region) => {
    const cards = all.filter((c) => c.region === region.id);
    return {
      ...region,
      title: region.title.replace("2026", String(year)),
      shortTitle: region.shortTitle ? region.shortTitle.replace("2026", String(year)) : null,
      description: year === 2026 ? region.description : `Find verified New Year's Eve ${year} events in ${region.label}.`,
      blog: year === 2026 ? region.blog : null,
      path: nyeRegionPath(region.id), cards, count: cards.length,
      hasPage: cards.length >= NYE_MIN_REGION_EVENTS && today <= seasonEnd,
    };
  });
  const elsewhere = all.filter((c) => !c.region);
  return { today, date, year, all, regions, elsewhere, curatedCount: curated.length, organizerCount: organizer.length, ticketedCount: tickets.length - ticketCovered.size };
}

/**
 * The region page a New Year's Eve EVENT page links up to (SEO engine
 * 2026-12-06: the region pages answer "new years eve tampa" / "new years eve
 * orlando" but only the hub linked them; the Dec 31 event pages that already
 * rank linked only the hub). Only a real Dec 31 row of the model's year, only a
 * region that has its own page in this same model, never a degraded read.
 * null otherwise, so no link can point at a 404.
 */
export function nyeRegionLinkFor(row, model) {
  if (!model || model.degraded || !Array.isArray(model.regions)) return null;
  if (!isNyeCuratedRow(row, model.date)) return null;
  const id = nyeRegionForCity(row.city);
  const view = id ? model.regions.find((r) => r.id === id) : null;
  if (!view || !view.hasPage || !view.path) return null;
  return { id: view.id, href: view.path, label: "See every New Year's Eve plan in " + view.label };
}

/**
 * The New Year's Eve region page any OTHER event page in that region points to
 * until Dec 31 (SEO engine 2026-12-10). In December the Christmas parade and
 * light pages carry most of Wayfind's free search visits, while the region NYE
 * pages ("new years eve tampa", "new years eve orlando") sit at 10 to 18 with
 * almost no internal links; this is the visitor's next plan in the same area.
 * Same no 404 rule as nyeRegionLinkFor: only a region with its own page in this
 * same model, never a degraded read, nothing after the model's Dec 31. A Dec 31
 * NYE row returns null here because nyeRegionLinkFor already covers it.
 */
export function nyeNextLinkFor(row, model, today) {
  if (!model || model.degraded || !Array.isArray(model.regions)) return null;
  if (!row || typeof row !== "object") return null;
  const day = String(today || "");
  if (!ISO_DAY.test(day) || !ISO_DAY.test(String(model.date || "")) || day > model.date) return null;
  if (isNyeCuratedRow(row, model.date)) return null;
  const id = nyeRegionForCity(row.city);
  const view = id ? model.regions.find((r) => r.id === id) : null;
  if (!view || !view.hasPage || !view.path) return null;
  return { id: view.id, href: view.path, label: "New Year's Eve " + model.year + " in " + view.label + ": fireworks, countdowns and parties" };
}

/** Region ids with enough listings for their own page (the sitemap and the region route agree). */
export function nyeRegionPageIds(model) {
  return model.regions.filter((r) => r.hasPage).map((r) => r.id);
}

const NYE_AREA_ALIASES = Object.freeze({
  "tampa-bay": "tampa-bay",
  "orlando": "orlando",
  "space-coast": "orlando",
  "daytona": "orlando",
  "daytona-space-coast": "orlando",
  "miami": "miami",
  "fort-lauderdale": "miami",
  "miami-fort-lauderdale": "miami",
  "miami-fort-lauderdale-keys": "miami",
  "palm-beach": "palm-beach",
  "palm-beach-treasure-coast": "palm-beach",
  "sarasota-bradenton": "sarasota-bradenton",
  "sarasota-manatee": "sarasota-bradenton",
  "anna-maria-island": "sarasota-bradenton",
  "cortez": "sarasota-bradenton",
  "ellenton": "sarasota-bradenton",
  "jacksonville": "jacksonville",
  "jacksonville-northeast": "jacksonville",
  "jacksonville-st-augustine": "jacksonville",
  "panhandle": "panhandle",
  "north-central": "north-central",
  "north-florida": "north-central",
  "florida-keys": "florida-keys",
  "keys": "florida-keys",
  "southwest": "southwest",
  "southwest-florida": "southwest",
  "fort-myers-naples": "southwest",
});

const NYE_REGION_CITY_HUB = Object.freeze({
  "tampa-bay": { href: "/things-to-do/tampa", label: "Things to do in Tampa" },
  "orlando": { href: "/things-to-do/orlando", label: "Things to do in Orlando" },
  "miami": { href: "/things-to-do/miami", label: "Things to do in Miami" },
  "sarasota-bradenton": { href: "/things-to-do/sarasota", label: "Things to do in Sarasota" },
  "jacksonville": { href: "/things-to-do/jacksonville", label: "Things to do in Jacksonville" },
  "southwest": { href: "/things-to-do/fort-myers", label: "Things to do in Fort Myers" },
});

/** True while New Year's Eve cross-links are in season (Nov 15 through Jan 1). */
export function nyeSeasonActive(today) {
  const day = String(today || "");
  if (!ISO_DAY.test(day)) return false;
  const md = day.slice(5);
  return (md >= "11-15" && md <= "12-31") || md === "01-01";
}

/** Canonical city things-to-do hub matching an NYE region, when published. */
export function nyeRegionCityHub(regionId) {
  return NYE_REGION_CITY_HUB[regionId] || null;
}

/**
 * Resolve a city name, city slug, culture metro, weekend key or Christmas
 * region slug to a guaranteed-live NYE region page during the Nov 15 to Jan 1
 * season. Evaluates against the offline verified NYE model so it never points
 * at a thin region that would 404 (and retires cleanly after New Year's Day).
 */
export function nyeRegionCrossLinkFor(areaOrCity, today) {
  if (!nyeSeasonActive(today)) return null;
  const raw = String(areaOrCity || "").trim();
  if (!raw) return null;
  const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const id = NYE_AREA_ALIASES[slug] || nyeRegionForCity(raw.replace(/-/g, " "));
  if (!id) return null;
  const model = nyeModel([], today);
  const view = model.regions.find((r) => r.id === id);
  if (!view || !view.hasPage || !view.path) return null;
  return {
    id: view.id,
    href: view.path,
    label: `New Year's Eve ${model.year} in ${view.label}`,
  };
}

/** ItemList of the Event nodes shown on a page (Event structured data for each listing). */
export function nyeItemListSchema(cards, { siteUrl, name, url }) {
  const events = cards.map((c) => c.jsonLd).filter(Boolean);
  const candidateUrls = events.map((node) => node.url || node.offers?.url || node.organizer?.url);
  const urlCounts = new Map();
  for (const candidate of candidateUrls) {
    if (candidate) urlCounts.set(candidate, (urlCounts.get(candidate) || 0) + 1);
  }
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: events.length,
    itemListElement: events.map((node, i) => {
      const { "@context": _ctx, url: _url, ...item } = node;
      // An organizer can list several separate events on the same page. Keep
      // that link on the cards and offers without using it as an event URL.
      const candidate = candidateUrls[i];
      const own = urlCounts.get(candidate) === 1 ? candidate : null;
      return { "@type": "ListItem", position: i + 1, item: { ...item, ...(own ? { url: own } : {}) } };
    }),
  };
}

/**
 * Visible + schema FAQ items for /new-years-in-florida, built strictly from
 * verified Dec 31 repo/DB listings in `model`. Any question lacking verified
 * backing rows is omitted rather than filled with generic copy.
 */
export function nyeHubFaq(model) {
  const all = Array.isArray(model?.all) ? model.all : [];
  const year = model?.year || 2026;
  const fireworks = all.filter((c) => c.fireworks);
  const freeFireworks = all.filter((c) => c.fireworks && c.price === "Free");
  // The same family list the Family filter and family page show (nyeIsFamily).
  const family = all.filter((c) => c.family === true);
  const familyEarly = family.filter((c) => {
    const mins = eventClockMinutes(c.time);
    return mins !== null && mins < 20 * 60;
  });
  const liveRegions = (Array.isArray(model?.regions) ? model.regions : []).filter((r) => r.hasPage);
  const central = all.filter((c) => c.centralTime);
  const centralCities = [...new Set(central.map((c) => c.city).filter(Boolean))];
  const faq = [];

  if (freeFireworks.length) {
    const sample = freeFireworks.slice(0, 4).map((c) => `${c.name} (${c.city})`).join(", ");
    faq.push({
      q: `Where are the free New Year's Eve fireworks in Florida for ${year}?`,
      a: `Wayfind lists ${freeFireworks.length} free December 31, ${year} New Year's Eve listings with fireworks in Florida (out of ${fireworks.length} total fireworks listings), including ${sample}. Official organizer links appear on each listing below.`,
    });
  }

  if (familyEarly.length) {
    const sample = familyEarly.slice(0, 3).map((c) => `${c.name} in ${c.city} (${eventClockLabel(c.time)})`).join(", ");
    faq.push({
      q: `Are there early family New Year's Eve countdowns in Florida on Dec 31, ${year}?`,
      // One number only, the same one the Family filter and the family page
      // show (the old answer's "22 before 8 p.m." read as a second family total).
      a: `Yes. Wayfind lists ${family.length} family ${family.length === 1 ? "plan" : "plans"} on December 31, ${year}, with early countdowns such as ${sample}. Each listing below links to the organizer's published schedule.`,
    });
  }

  if (liveRegions.length) {
    // Every number in the answer adds up to the page's total (2026-12-30: it
    // said 142 listings while its area counts added to 140).
    const inGuides = liveRegions.reduce((sum, r) => sum + r.count, 0);
    const rest = all.length - inGuides;
    faq.push({
      q: `Which Florida areas have dedicated New Year's Eve ${year} guides on Wayfind?`,
      a: `Wayfind publishes dedicated December 31, ${year} area guides for ${liveRegions.length} Florida regions covering ${rest > 0 ? `${inGuides} of its ${all.length}` : `all ${all.length}`} verified listings: ${liveRegions.map((r) => `${r.label} (${r.count})`).join(", ")}.${rest > 0 ? ` The other ${rest} ${rest === 1 ? "is" : "are"} in the full list on this page.` : ""}`,
    });
  }

  if (central.length && centralCities.length) {
    const sample = central.slice(0, 3).map((c) => `${c.name} (${c.city})`).join(", ");
    faq.push({
      q: `Which Florida Panhandle New Year's Eve ${year} listings follow Central Time?`,
      a: `${central.length} Panhandle listings on Wayfind follow Central Time (America/Chicago) across ${centralCities.join(", ")}, including ${sample}.`,
    });
  }

  return faq;
}

/**
 * Visible + schema FAQ items for /new-years-in-florida/[region], built strictly
 * from that area's verified Dec 31 cards. Any question without verified rows in
 * `regionView.cards` is omitted (never softened with unsourced copy).
 */
export function nyeRegionFaq(regionView, model) {
  const year = model?.year || 2026;
  const cards = Array.isArray(regionView?.cards) ? regionView.cards : [];
  if (!cards.length) return [];
  const label = regionView?.label || "Florida";
  const place = regionView?.place || label;
  const free = cards.filter((c) => c.price === "Free");
  const fireworks = cards.filter((c) => c.fireworks);
  const family = cards.filter((c) => c.family === true);
  const central = cards.filter((c) => c.centralTime);
  const eastern = cards.filter((c) => !c.centralTime);
  const centralCities = [...new Set(central.map((c) => c.city).filter(Boolean))];
  const easternCities = [...new Set(eastern.map((c) => c.city).filter(Boolean))];
  const timed = cards.filter((c) => eventClockLabel(c.time));
  const first = timed[0] || null;
  const cities = [...new Set(cards.map((c) => c.city).filter(Boolean))];
  const faq = [];

  if (fireworks.length) {
    faq.push({
      q: `Where can you watch New Year's Eve ${year} fireworks in ${label}?`,
      a: `Wayfind lists ${fireworks.length} December 31, ${year} ${fireworks.length === 1 ? "plan" : "plans"} with fireworks in ${place}: ${fireworks.slice(0, 4).map((c) => `${c.name} (${c.city})`).join(", ")}. Official organizer links appear on each listing above.`,
    });
  }

  if (free.length) {
    faq.push({
      q: `Which New Year's Eve ${year} events in ${label} have free admission?`,
      a: `${free.length} December 31, ${year} ${free.length === 1 ? "listing has" : "listings have"} verified free admission in ${place}: ${free.slice(0, 4).map((c) => `${c.name} (${c.city})`).join(", ")}.`,
    });
  }

  if (family.length) {
    faq.push({
      q: `Which New Year's Eve ${year} events in ${label} are listed for families?`,
      a: `Wayfind lists ${family.length} family ${family.length === 1 ? "event" : "events"} on December 31, ${year} in ${place}: ${family.slice(0, 4).map((c) => `${c.name} (${c.city})`).join(", ")}.`,
    });
  }

  if (central.length && centralCities.length) {
    faq.push({
      q: `What time zone do New Year's Eve ${year} listings in ${label} use?`,
      a: `${central.length} of ${cards.length} listings in ${place} use Central Time (${centralCities.join(", ")})${eastern.length && easternCities.length ? `, while ${eastern.length} in ${easternCities.join(", ")} ${eastern.length === 1 ? "uses" : "use"} Eastern Time` : ""}.`,
    });
  }

  if (first) {
    faq.push({
      q: `What time do New Year's Eve ${year} celebrations start in ${label}?`,
      a: `Among ${timed.length} listings with published start times in ${place}, the earliest start is ${eventClockLabel(first.time)} at ${first.name} (${first.city}). Wayfind lists ${cards.length} December 31, ${year} plans in this area, sorted by start time.`,
    });
  }

  if (cities.length) {
    const venueList = cards.slice(0, 4).map((c) => {
      if (!c.venue || c.name.toLowerCase().includes(c.venue.toLowerCase())) return c.name;
      return `${c.name} (${c.venue})`;
    }).join(", ");
    faq.push({
      q: `Which cities and venues have New Year's Eve ${year} listings in ${label}?`,
      a: `Wayfind lists ${cards.length} verified December 31, ${year} plans across ${cities.join(", ")}, including ${venueList}.`,
    });
  }

  return faq;
}

/** FAQPage JSON-LD mirroring visible NYE FAQ items 1:1. */
export function nyeFaqSchema(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: (Array.isArray(faq) ? faq : []).map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

const NYE_REGION_Q1_LINKS = Object.freeze({
  "tampa-bay": [
    { href: "/valentines-day-in-florida/tampa-bay", label: "Valentine's Day 2027 in Tampa Bay" },
    { href: "/spring-break-in-florida/tampa-bay", label: "Spring Break 2027 in Tampa Bay" },
    { href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla 2027 weekend plan in Tampa" },
    { href: "/grand-openings", label: "New grand openings around Tampa Bay" },
  ],
  orlando: [
    { href: "/valentines-day-in-florida/orlando", label: "Valentine's Day 2027 in Orlando" },
    { href: "/spring-break-in-florida/orlando", label: "Spring Break 2027 in Orlando" },
    { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
    { href: "/grand-openings", label: "New grand openings in Orlando" },
  ],
  miami: [
    { href: "/valentines-day-in-florida/miami", label: "Valentine's Day 2027 in Miami" },
    { href: "/spring-break-in-florida/miami", label: "Spring Break 2027 in Miami" },
    { href: "/reports/florida-free-things-to-do-index-2027", label: "Florida Free Things to Do Index 2027" },
  ],
  "palm-beach": [
    { href: "/spring-break-in-florida/palm-beach", label: "Spring Break 2027 in Palm Beach" },
    { href: "/guides/jupiter-west-palm-beach-spring-training", label: "Jupiter & West Palm Spring Training 2027" },
    { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
  ],
  "sarasota-bradenton": [
    { href: "/valentines-day-in-florida/sarasota-bradenton", label: "Valentine's Day 2027 in Sarasota and Bradenton" },
    { href: "/spring-break-in-florida/sarasota-bradenton", label: "Spring Break 2027 in Sarasota and Bradenton" },
    { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota & Bradenton Spring Training 2027" },
    { href: "/grand-openings", label: "New grand openings in Sarasota and Bradenton" },
  ],
  jacksonville: [
    { href: "/valentines-day-in-florida/jacksonville", label: "Valentine's Day 2027 in Jacksonville and St. Augustine" },
    { href: "/spring-break-in-florida/jacksonville", label: "Spring Break 2027 in Jacksonville and St. Augustine" },
    { href: "/reports/florida-free-things-to-do-index-2027", label: "Florida Free Things to Do Index 2027" },
  ],
  panhandle: [
    { href: "/spring-break-in-florida/panhandle", label: "Spring Break 2027 in the Florida Panhandle" },
    { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
    { href: "/reports/florida-free-things-to-do-index-2027", label: "Florida Free Things to Do Index 2027" },
  ],
  "florida-keys": [
    { href: "/valentines-day-in-florida/keys", label: "Valentine's Day 2027 in the Florida Keys" },
    { href: "/spring-break-in-florida/keys", label: "Spring Break 2027 in the Florida Keys" },
    { href: "/guides/florida-winter-beaches-2026", label: "Florida Winter Beaches 2027 guide" },
  ],
  southwest: [
    { href: "/valentines-day-in-florida/southwest", label: "Valentine's Day 2027 in Fort Myers and Naples" },
    { href: "/spring-break-in-florida/southwest", label: "Spring Break 2027 in Fort Myers and Naples" },
    { href: "/grand-openings", label: "New grand openings in Southwest Florida" },
  ],
});

/** Verified Q1 2027 seasonal & evergreen bridge links for a given NYE region. */
export function nyeRegionQ1Links(regionId) {
  return NYE_REGION_Q1_LINKS[regionId] || [
    { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
    { href: "/spring-break-in-florida", label: "Spring Break 2027 in Florida" },
    { href: "/reports/florida-free-things-to-do-index-2027", label: "Florida Free Things to Do Index 2027" },
  ];
}
