import { isFloridaEvent, rankEvents } from "./curatedEvents.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { eventCostSummary, eventVisitStatus } from "./eventVisitFacts.js";
import { eventInWindow, overnightRunStartDay, windowRange } from "./eventsList.js";
import { nextOpenDay } from "./scheduleNoteDays.js";
import { siteTodayStr } from "./siteTime.js";
import { ticketsUnavailable } from "./ticketAvailability.js";

const REGIONS = {
  tampa: {
    name: "Tampa Bay",
    counties: ["hillsborough", "pinellas", "pasco"],
    eventCities: ["tampa", "st petersburg", "st pete", "clearwater", "largo", "dunedin", "tarpon springs", "safety harbor", "pinellas park", "gulfport", "st pete beach", "seminole", "brandon", "riverview", "plant city", "wesley chapel", "dade city", "new port richey", "holiday"],
    cities: "Tampa, St. Petersburg, Clearwater and nearby",
    guide: "https://blog.gowayfind.com/best-things-to-do-tampa-bay",
    eventsHref: "/events/tampa/this-weekend",
  },
  sarasota: {
    name: "Sarasota & Bradenton",
    counties: ["sarasota", "manatee"],
    eventCities: ["sarasota", "bradenton", "palmetto", "lakewood ranch", "parrish", "ellenton", "venice", "north port", "siesta key", "anna maria", "holmes beach", "bradenton beach", "longboat key", "osprey", "nokomis", "myakka city"],
    cities: "Sarasota, Bradenton, Venice and the islands",
    guide: "https://blog.gowayfind.com/best-things-to-do-sarasota-bradenton",
    eventsHref: "/events/sarasota/this-weekend",
  },
  // 2026-11-27 (owner-approved city pages mission). Measured on wf_events the
  // same day: Orange 19 + Osceola 4 listings on this weekend, Miami-Dade 11,
  // Duval 9, Lee 5 + Collier 3. Each region needs that real inventory; a
  // region with nothing on simply renders no picks (never filler).
  orlando: {
    name: "Orlando",
    counties: ["orange", "osceola", "seminole"],
    eventCities: ["orlando", "kissimmee", "winter park", "lake buena vista", "celebration", "sanford", "altamonte springs", "winter garden", "windermere", "ocoee", "apopka", "maitland", "oviedo", "longwood", "winter springs", "lake mary", "casselberry", "st cloud", "bay lake"],
    cities: "Orlando, Kissimmee, Winter Park and nearby",
    guide: "/things-to-do/orlando",
    eventsHref: "/events/orlando/this-weekend",
  },
  miami: {
    name: "Miami",
    counties: ["miami-dade"],
    eventCities: ["miami", "miami beach", "coral gables", "coconut grove", "doral", "hialeah", "homestead", "key biscayne", "north miami", "north miami beach", "aventura", "sunny isles beach", "surfside", "bal harbour", "south miami", "pinecrest", "cutler bay", "palmetto bay", "miami gardens", "miami lakes", "florida city"],
    cities: "Miami, Miami Beach, Coral Gables and nearby",
    guide: "/things-to-do/miami",
    eventsHref: "/events/miami/this-weekend",
  },
  jacksonville: {
    name: "Jacksonville",
    counties: ["duval", "clay", "nassau"],
    eventCities: ["jacksonville", "jacksonville beach", "atlantic beach", "neptune beach", "fernandina beach", "amelia island", "yulee", "orange park", "fleming island", "green cove springs"],
    cities: "Jacksonville and the beaches",
    guide: "/things-to-do/jacksonville",
    eventsHref: null,
  },
  "fort-myers": {
    name: "Fort Myers & Naples",
    counties: ["lee", "collier"],
    eventCities: ["fort myers", "cape coral", "fort myers beach", "sanibel", "captiva", "bonita springs", "estero", "naples", "marco island"],
    cities: "Fort Myers, Cape Coral, Naples and nearby",
    guide: "/things-to-do/fort-myers",
    eventsHref: null,
  },
  "fort-lauderdale": {
    name: "Fort Lauderdale & Broward",
    counties: ["broward"],
    eventCities: ["fort lauderdale", "ft lauderdale", "hollywood", "pompano beach", "deerfield beach", "sunrise", "plantation", "coral springs", "weston", "davie", "lauderdale by the sea", "hallandale beach", "miramar", "pembroke pines", "dania beach", "oakland park", "wilton manors", "coconut creek", "tamarac", "lauderhill", "parkland", "lighthouse point"],
    cities: "Fort Lauderdale, Hollywood and Pompano Beach",
  },
  "west-palm-beach": {
    name: "West Palm Beach & Boca Raton",
    counties: ["palm beach"],
    eventCities: ["west palm beach", "boca raton", "palm beach", "delray beach", "boynton beach", "jupiter", "palm beach gardens", "wellington", "lake worth beach", "lake worth", "royal palm beach", "riviera beach", "juno beach", "greenacres"],
    cities: "West Palm Beach, Boca Raton and the Palm Beaches",
  },
  "lakeland": {
    name: "Lakeland & Winter Haven",
    counties: ["polk"],
    eventCities: ["lakeland", "winter haven", "auburndale", "bartow", "lake wales", "haines city", "davenport", "mulberry", "lake alfred"],
    cities: "Lakeland, Winter Haven and Polk County",
  },
  "melbourne": {
    name: "Space Coast (Melbourne & Cocoa Beach)",
    counties: ["brevard"],
    eventCities: ["melbourne", "west melbourne", "palm bay", "cocoa beach", "cocoa", "titusville", "cape canaveral", "merritt island", "rockledge", "viera", "satellite beach", "indialantic", "melbourne beach"],
    cities: "Melbourne, Palm Bay, Cocoa Beach and Titusville",
  },
  "port-st-lucie": {
    name: "Treasure Coast (Port St. Lucie, Stuart & Vero Beach)",
    counties: ["st lucie", "martin", "indian river"],
    eventCities: ["port st lucie", "port saint lucie", "stuart", "fort pierce", "vero beach", "sebastian", "jensen beach", "hobe sound", "palm city", "indiantown"],
    cities: "Port St. Lucie, Fort Pierce, Stuart and Vero Beach",
    placeCenter: { name: "Port St. Lucie", state: "FL", lat: 27.273, lng: -80.3582 },
  },
  "daytona-beach": {
    name: "Daytona Beach & Palm Coast",
    counties: ["volusia", "flagler"],
    eventCities: ["daytona beach", "palm coast", "ormond beach", "new smyrna beach", "deland", "deltona", "daytona beach shores", "flagler beach", "port orange", "ponce inlet", "de bary", "debary", "orange city", "edgewater", "bunnell"],
    cities: "Daytona Beach, DeLand and Palm Coast",
  },
  "st-augustine": {
    name: "St. Augustine & Ponte Vedra",
    counties: ["st johns"],
    eventCities: ["st augustine", "saint augustine", "st augustine beach", "ponte vedra", "ponte vedra beach", "st johns", "nocatee"],
    cities: "St. Augustine, Ponte Vedra and St. Johns County",
  },
  "the-villages": {
    name: "The Villages & Lake County",
    counties: ["sumter", "lake"],
    eventCities: ["the villages", "lady lake", "wildwood", "leesburg", "mount dora", "eustis", "tavares", "clermont", "fruitland park", "bushnell", "groveland", "minneola"],
    cities: "The Villages, Leesburg, Mount Dora and nearby",
  },
  "gainesville": {
    name: "Gainesville",
    counties: ["alachua"],
    eventCities: ["gainesville", "alachua", "high springs", "newberry", "micanopy"],
    cities: "Gainesville and Alachua County",
    guide: "/things-to-do/gainesville",
  },
  "ocala": {
    name: "Ocala",
    counties: ["marion"],
    eventCities: ["ocala", "belleview", "dunnellon", "silver springs"],
    cities: "Ocala and Marion County",
  },
  "tallahassee": {
    name: "Tallahassee",
    counties: ["leon", "gadsden", "wakulla", "jefferson"],
    eventCities: ["tallahassee", "quincy", "havana", "midway", "crawfordville", "monticello"],
    cities: "Tallahassee and nearby Big Bend towns",
  },
  "pensacola": {
    name: "Pensacola & Pensacola Beach",
    counties: ["escambia", "santa rosa"],
    eventCities: ["pensacola", "pensacola beach", "gulf breeze", "milton", "pace", "navarre", "perdido key"],
    cities: "Pensacola, Gulf Breeze and Pensacola Beach",
  },
  "destin": {
    name: "Destin, Fort Walton Beach & 30A",
    counties: ["okaloosa", "walton"],
    eventCities: ["destin", "fort walton beach", "santa rosa beach", "miramar beach", "seaside", "rosemary beach", "grayton beach", "alys beach", "niceville", "crestview", "defuniak springs", "shalimar"],
    cities: "Destin, Fort Walton Beach and South Walton",
  },
  "panama-city-beach": {
    name: "Panama City & Panama City Beach",
    counties: ["bay"],
    eventCities: ["panama city", "panama city beach", "lynn haven", "mexico beach", "callaway"],
    cities: "Panama City, Panama City Beach and Bay County",
  },
  "key-west": {
    name: "Key West & the Florida Keys",
    counties: ["monroe"],
    eventCities: ["key west", "marathon", "islamorada", "key largo", "big pine key", "tavernier", "stock island"],
    cities: "Key West, Marathon, Islamorada and Key Largo",
  },
};

// The weekend region a /things-to-do/<city> page reads (landing + evergreen
// slugs). A town maps to the region whose counties it sits in; a town with no
// region (Crystal River, Hawaii) gets no weekend section.
const CITY_REGION = {
  tampa: "tampa", "st-petersburg": "tampa", clearwater: "tampa",
  parrish: "sarasota", ellenton: "sarasota", palmetto: "sarasota", bradenton: "sarasota",
  sarasota: "sarasota", "lakewood-ranch": "sarasota", "anna-maria-island": "sarasota",
  cortez: "sarasota", "longboat-key": "sarasota", "siesta-key": "sarasota", venice: "sarasota",
  gainesville: "gainesville", orlando: "orlando", miami: "miami", jacksonville: "jacksonville",
  "fort-myers": "fort-myers", naples: "fort-myers",
};

// The weekly email (2026-11-27) reads the same regions by key, so a subscriber's
// "Tampa Bay" is exactly the region the /events/tampa/this-weekend page lists.
export const WEEKEND_REGION_KEYS = Object.freeze(Object.keys(REGIONS));

export function weekendRegionByKey(key) {
  return Object.hasOwn(REGIONS, key) ? { key, ...REGIONS[key] } : null;
}

const areaCityKeys = new Map(Object.entries(REGIONS).flatMap(([key, region]) =>
  region.eventCities.map((city) => [city, key])
));

export function cityWeekendRegionKey(citySlug) {
  if (Object.hasOwn(CITY_REGION, citySlug)) return CITY_REGION[citySlug];
  const city = String(citySlug || "").trim().toLowerCase().replace(/\./g, "").replace(/-/g, " ");
  return areaCityKeys.get(city) || null;
}

export function cityWeekendRegion(citySlug) {
  const key = Object.hasOwn(CITY_REGION, citySlug) ? CITY_REGION[citySlug] : null;
  return key ? REGIONS[key] : null;
}

export function weekendRegion(city, window) {
  // Only a region that owns a published /events/<city>/this-weekend page.
  return window === "this-weekend" && Object.hasOwn(REGIONS, city) && REGIONS[city].eventsHref ? REGIONS[city] : null;
}

export function eventInWeekendRegion(event, region) {
  if (!isFloridaEvent({ ...event, state: event.state || event.stateCode })) return false;
  const county = String(event.county || "").trim().toLowerCase().replace(/\./g, "").replace(/ county$/, "");
  if (county) return region.counties.includes(county);
  const city = String(event.city || "").split(",")[0].trim().toLowerCase().replace(/\./g, "").replace(/-/g, " ");
  return region.eventCities.includes(city);
}

function hasLabel(event, labels) {
  return [event.subcategory, ...(event.tags || []), ...(event.audience || [])]
    .some((label) => labels.includes(label));
}

const PICKS = [
  ["Wayfind pick", () => true],
  ["Free admission", (event) => eventCostSummary(event).startsWith("Free admission")],
  ["With kids", (event) => hasLabel(event, ["families", "family", "kids", "family-holiday"])],
  ["Date night", (event) => hasLabel(event, ["couples", "date-night"])],
  ["Indoors", (event) => hasLabel(event, ["indoor", "indoors", "indoor-activity"])],
];

export function regionalWeekendCandidates(rows, region, now = new Date()) {
  const { start, end } = windowRange("this-weekend", now);
  const today = siteTodayStr(now);
  // A sold out or off sale show never headlines the weekend picks, whichever field says so.
  const relevant = rows.filter((event) =>
    event.event_status === "scheduled" && !ticketsUnavailable(event) && event.slug && eventInWeekendRegion(event, region));
  return rankEvents(relevant, { now }).flatMap((event) => {
    // A single overnight show (Dec 31, 8 PM to 12:30 AM) runs only on the day it
    // starts: its stored end date is the after-midnight tail, never a fresh
    // Friday Jan 1 show (2026-12-30, Orchestra Miami / Pineapple Drop).
    const listed = occurrenceDatesFor(event);
    const overnightDay = overnightRunStartDay({ start: event.start_date, end: event.end_date,
      startTime: event.start_time, endTime: event.end_time, selectNights: event.select_nights, dates: listed,
      name: event.event_name || event.short_title });
    const occurrences = overnightDay ? [overnightDay] : listed;
    const day = occurrences
      ? occurrences.find((date) => date >= start && date <= end)
      : nextOpenDay(event, start, end);
    if (!day) return [];
    const onDay = { ...event, occurrence_dates: [day] };
    // Apply structured date exclusions and the venue clock in addition to the
    // recurring calendar. An ended Saturday can still have a Sunday showing.
    for (let date = day; date; ) {
      onDay.occurrence_dates = [date];
      const visit = date === today ? eventVisitStatus(onDay, now) : null;
      const pastToday = visit?.expired || ["Closed today", "Closed now"].includes(visit?.label);
      if (!pastToday && eventInWindow(onDay, "this-weekend", now)) {
        return [{ event, day: date, href: `/florida-events/${encodeURIComponent(event.slug)}` }];
      }
      const next = new Date(`${date}T12:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      const from = siteTodayStr(next);
      date = occurrences
        ? occurrences.find((item) => item >= from && item <= end)
        : nextOpenDay(event, from, end);
    }
    return [];
  });
}

export function labelWeekendPicks(candidates) {
  const used = new Set();
  return PICKS.flatMap(([label, matches]) => {
    const pick = candidates.find(({ event }) => !used.has(event.event_series_id || event.slug) && matches(event));
    if (!pick) return [];
    used.add(pick.event.event_series_id || pick.event.slug);
    return [{ ...pick, label }];
  });
}

export function regionalWeekendPicks(rows, region, now = new Date()) {
  return labelWeekendPicks(regionalWeekendCandidates(rows, region, now));
}
