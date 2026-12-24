// lib/springBreakCategories.js — the category sections of /spring-break-in-florida
// (owner 2026-12-16, on a call: "what are like the top 10 categories for spring
// breaks in Florida? I want to have those categories over there", "the most
// iconic and known categories", plus "what about parties, spring break
// parties?" and "what about festivals and parades?").
//
// SERVER-ONLY (reads the guide pick photo manifest). Every card is a real place
// or a dated 2027 event, never an invented one:
//   - Place cards use a licensed photo of that exact place (the reviewed guide
//     pick photos and editorial context photos, each with its credit and
//     licence). A place with no licensed photo is not listed.
//   - Event cards come from the curated wf_events rows in the spring break
//     window (lib/springBreak.js). An event shows as a card only with its own
//     reviewed photo, or an honestly labelled area photo of its own city;
//     every other matching event is listed by name and date under the cards,
//     so no card ever has an empty photo box.
//   - Buttons go through our own /go routes: Viator tour and ticket searches
//     (/api/viator/go, honest search, never a "Book" paint), hotels near the
//     place (/api/hotels/go area mode) with Vrbo homes where a verified market
//     covers it (/api/commerce/go). Beaches are never sold as bookable
//     (CLAUDE.md "Booking integrity"): a beach card offers hotels nearby.
//   - Options, not orders: several picks per section, in the editors' order
//     inside a place section and by start date inside an event section.
//     Commission never orders anything.
import { guidePickPhoto } from "./guidePickPhotos.js";
import { EDITORIAL_CONTEXT_PHOTOS } from "./editorialContextPhotos.js";
import { experienceGoUrl } from "./affiliates.js";
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import { eventPhotos } from "./eventPhotos.js";
import { withLicensedEventCover } from "./licensedEventCovers.js";
import { safeUrl } from "./links.js";
import { SPRING_BREAK_HUB_PATH, SPRING_BREAK_SURFACE } from "./springBreak.js";

export const SB_TOURS_SURFACE = "spring_break_tours";
export const SB_STAY_SURFACE = "spring_break_stay";

const guide = (slug, name) => ({ kind: "guide", slug, name });

// The ten iconic categories plus the two event sections, in page order.
// `stay: true` is the hotels and condos section (drawn by StayCityPicks).
export const SB_SECTIONS = Object.freeze([
  { id: "beaches", title: "Spring break beaches", line: "The sand everyone pictures: Panama City Beach, Clearwater, Siesta Key, South Beach, Daytona and Fort Lauderdale." },
  { id: "parties", title: "Spring break parties", line: "The big music festivals, street parties and beach parties on 2027 spring break dates.", events: true },
  { id: "theme-parks", title: "Theme parks and water parks", line: "Orlando and Tampa's headline parks, plus a wave pool or two for the hot days." },
  { id: "festivals-parades", title: "Festivals and parades", line: "St. Patrick's Day, strawberry season and town festivals from March into April 2027.", events: true },
  { id: "boat-trips", title: "Boat, dolphin and island trips", line: "Catamarans to Shell Island, dolphin cruises and the ferry to beaches you can only reach by boat." },
  { id: "springs", title: "Crystal clear springs", line: "Spring water that stays around 72 degrees all year, tubing rivers and manatees in March." },
  { id: "keys-islands", title: "The Keys and island escapes", line: "Key West, Bahia Honda's water and the slow pace of Anna Maria Island." },
  { id: "nightlife", title: "Beach bars and nightlife", line: "Where the night starts: Duval Street, the Daytona boardwalk, Pier Park, Las Olas and Ocean Drive." },
  { id: "kayaking", title: "Kayaking and paddleboarding", line: "Mangrove tunnels, clear-kayak tours and the glowing water of a bioluminescence paddle." },
  { id: "wildlife", title: "Manatees, gators and airboats", line: "The Florida only stuff: swim with manatees, ride an airboat, meet the gators." },
  { id: "sunsets", title: "Sunset spots", line: "The nightly crowds at Mallory Square, Pier 60, the Siesta Key drum circle and the piers." },
  { id: "stays", title: "Beach hotels and condos", line: "Pick a base: hotels and whole homes near the spring break beaches.", stay: true },
]);

// Place picks. `photoRef` is the licensed photo of that exact place; `go` is the
// button: "tours"/"tickets" (Viator search for `q`), or "stay" (hotels near
// lat/lng, plus Vrbo homes where a verified market covers the point).
// `photoRef` names an entry of the reviewed photo manifests (lib/guidePickPhotos.js,
// lib/editorialContextPhotos.js); the photo itself, its credit and licence live there.
const P = (section, id, name, city, chip, photoRef, go, extra = {}) => ({ section, id, name, city, chip, photoRef, go, ...extra });
export const SB_PLACES = Object.freeze([
  // Beaches: never bookable; hotels nearby.
  P("beaches", "panama-city-beach", "Panama City Beach", "Panama City Beach", "Gulf beach", guide("things-to-do-panama-city-beach-summer-2026", "The 27 miles of sugar-white beach"), "stay", { lat: 30.1766, lng: -85.8055 }),
  P("beaches", "clearwater-beach", "Clearwater Beach", "Clearwater", "Gulf beach", guide("things-to-do-st-petersburg-clearwater-summer-2026", "Clearwater Beach and the Pier 60 sunset festival"), "stay", { lat: 27.9775, lng: -82.827 }),
  P("beaches", "siesta-key-beach", "Siesta Key Beach", "Siesta Key", "Gulf beach", guide("things-to-do-in-sarasota-florida", "Siesta Key"), "stay", { lat: 27.2659, lng: -82.5526 }),
  P("beaches", "south-beach", "South Beach", "Miami Beach", "Atlantic beach", guide("things-to-do-miami-summer-2026", "South Pointe Park Pier and South Beach"), "stay", { lat: 25.7826, lng: -80.13 }),
  P("beaches", "daytona-beach", "Daytona Beach", "Daytona Beach", "Atlantic beach", guide("things-to-do-daytona-beach-summer-2026", "Driving the World's Most Famous Beach"), "stay", { lat: 29.228, lng: -81.005 }),
  P("beaches", "fort-lauderdale-beach", "Fort Lauderdale Beach", "Fort Lauderdale", "Atlantic beach", guide("things-to-do-fort-lauderdale-summer-2026", "Las Olas Beach at sunrise"), "stay", { lat: 26.119, lng: -80.104 }),
  // Theme parks and water parks.
  P("theme-parks", "magic-kingdom", "Magic Kingdom", "Lake Buena Vista", "Theme park", guide("things-to-do-orlando-summer-2026", "Magic Kingdom's reopened classics"), "tickets", { q: "Walt Disney World Magic Kingdom tickets", qCity: "Orlando" }),
  P("theme-parks", "epic-universe", "Universal Epic Universe", "Orlando", "Theme park", guide("things-to-do-orlando-summer-2026", "Universal Epic Universe"), "tickets", { q: "Universal Epic Universe tickets", qCity: "Orlando" }),
  P("theme-parks", "islands-of-adventure", "Universal Islands of Adventure", "Orlando", "Theme park", guide("universal-orlando-christmas-2026", "Universal Islands of Adventure"), "tickets", { q: "Universal Islands of Adventure tickets", qCity: "Orlando" }),
  P("theme-parks", "busch-gardens-tampa", "Busch Gardens Tampa Bay", "Tampa", "Theme park", guide("things-to-do-in-tampa-florida", "Busch Gardens Tampa Bay"), "tickets", { q: "Busch Gardens Tampa Bay tickets", qCity: "Tampa" }),
  P("theme-parks", "seaworld-orlando", "SeaWorld Orlando", "Orlando", "Theme park", guide("seaworld-orlando-christmas-celebration-2026", "Mako and Manta"), "tickets", { q: "SeaWorld Orlando tickets", qCity: "Orlando" }),
  P("theme-parks", "typhoon-lagoon", "Disney's Typhoon Lagoon", "Lake Buena Vista", "Water park", guide("things-to-do-orlando-summer-2026", "The after-dark water park parties"), "tickets", { q: "Disney Typhoon Lagoon water park tickets", qCity: "Orlando" }),
  P("theme-parks", "daytona-lagoon", "Daytona Lagoon", "Daytona Beach", "Water park", guide("things-to-do-daytona-beach-summer-2026", "Daytona Lagoon and the revamped Ocean Center district"), "stay", { lat: 29.2253, lng: -81.0098 }),
  P("theme-parks", "kennedy-space-center", "Kennedy Space Center Visitor Complex", "Merritt Island", "Attraction", guide("things-to-do-orlando-not-theme-parks", "Kennedy Space Center Visitor Complex"), "tickets", { q: "Kennedy Space Center Visitor Complex tickets", qCity: "Orlando" }),
  // Boat, dolphin and island trips.
  P("boat-trips", "shell-island", "Shell Island boat trip", "Panama City Beach", "Boat trip", guide("things-to-do-panama-city-beach-summer-2026", "Shell Island"), "tours", { q: "Shell Island boat tour", qCity: "Panama City Beach" }),
  P("boat-trips", "pcb-dolphin-cruise", "Dolphin cruise from Panama City Beach", "Panama City Beach", "Dolphin cruise", guide("things-to-do-panama-city-beach-summer-2026", "A dolphin cruise from the marinas"), "tours", { q: "dolphin cruise", qCity: "Panama City Beach" }),
  P("boat-trips", "caladesi-island", "Caladesi Island ferry", "Dunedin", "Island ferry", guide("things-to-do-st-petersburg-clearwater-summer-2026", "Caladesi Island by ferry"), "tours", { q: "Caladesi Island", qCity: "Clearwater" }),
  P("boat-trips", "keewaydin-island", "Keewaydin Island by boat", "Naples", "Island trip", guide("things-to-do-naples-summer-2026", "Keewaydin Island by boat"), "tours", { q: "Keewaydin Island boat tour", qCity: "Naples" }),
  // Springs.
  P("springs", "weeki-wachee", "Weeki Wachee River", "Weeki Wachee", "Spring river", guide("weeki-wachee-kayak-mermaids-guide", "Paddle the Weeki Wachee River (reserve ahead)"), "tours", { q: "Weeki Wachee kayak", qCity: "Tampa" }),
  P("springs", "three-sisters-springs", "Three Sisters Springs", "Crystal River", "Spring", guide("swim-with-manatees-crystal-river", "Three Sisters Springs, from the water"), "tours", { q: "Crystal River Three Sisters Springs", qCity: "Crystal River" }),
  P("springs", "wekiwa-springs", "Wekiwa Springs State Park", "Apopka", "Spring swim", guide("things-to-do-orlando-not-theme-parks", "Swim at Wekiwa Springs"), "tours", { q: "Wekiwa Springs kayak", qCity: "Orlando" }),
  P("springs", "blue-spring", "Blue Spring State Park", "Orange City", "Spring", guide("things-to-do-orlando-not-theme-parks", "Blue Spring State Park in manatee season"), "tours", { q: "Blue Spring State Park", qCity: "Orlando" }),
  // The Keys and island escapes.
  P("keys-islands", "key-west-snorkel", "Snorkel the reef off Key West", "Key West", "Snorkel trip", guide("things-to-do-key-west-summer-2026", "Snorkeling the continental US's only living reef"), "tours", { q: "snorkeling", qCity: "Key West" }),
  P("keys-islands", "fort-zachary-taylor", "Fort Zachary Taylor beach", "Key West", "Island beach", guide("things-to-do-key-west-summer-2026", "Fort Zachary Taylor's beach and fort"), "stay", { lat: 24.5455, lng: -81.81 }),
  P("keys-islands", "bahia-honda", "Bahia Honda State Park", "Big Pine Key", "Island beach", guide("florida-winter-beaches-2026", "Bahia Honda State Park"), "stay", { lat: 24.656, lng: -81.277 }),
  P("keys-islands", "southernmost-point", "Southernmost Point", "Key West", "Landmark", guide("things-to-do-key-west-summer-2026", "The Southernmost Point buoy, temporary edition"), "stay", { lat: 24.5465, lng: -81.7975 }),
  P("keys-islands", "anna-maria-island", "Anna Maria Island", "Anna Maria", "Island day", guide("anna-maria-island-day-trip", "The free trolley, your parking cheat code"), "stay", { lat: 27.456, lng: -82.693 }),
  // Beach bars and nightlife.
  P("nightlife", "duval-street", "Duval Street", "Key West", "Bar crawl", guide("things-to-do-key-west-summer-2026", "The Duval Street crawl"), "stay", { lat: 24.556, lng: -81.802 }),
  P("nightlife", "daytona-boardwalk", "Daytona Beach Boardwalk and Pier", "Daytona Beach", "Boardwalk", guide("things-to-do-daytona-beach-summer-2026", "The boardwalk and pier at night"), "stay", { lat: 29.2297, lng: -81.0062 }),
  P("nightlife", "pier-park", "Pier Park", "Panama City Beach", "Nightlife", guide("things-to-do-panama-city-beach-summer-2026", "Pier Park and the SkyWheel"), "stay", { lat: 30.217, lng: -85.868 }),
  P("nightlife", "las-olas", "Las Olas Boulevard", "Fort Lauderdale", "Bars and patios", guide("things-to-do-fort-lauderdale-summer-2026", "Las Olas Boulevard's restaurant wave"), "stay", { lat: 26.119, lng: -80.137 }),
  P("nightlife", "ocean-drive", "Ocean Drive", "Miami Beach", "Nightlife", guide("things-to-do-miami-summer-2026", "Miami Spice month"), "stay", { lat: 25.78, lng: -80.13 }),
  P("nightlife", "universal-citywalk", "Universal CityWalk", "Orlando", "Nightlife", guide("universal-orlando-christmas-2026", "Universal CityWalk"), "stay", { lat: 28.4743, lng: -81.4677 }),
  // Kayaking and paddleboarding.
  P("kayaking", "lido-mangrove-tunnels", "Lido Key mangrove tunnels", "Sarasota", "Kayak", guide("things-to-do-sarasota", "Kayak Lido's mangrove tunnels"), "tours", { q: "Lido Key mangrove tunnel kayak", qCity: "Sarasota" }),
  P("kayaking", "shell-key-preserve", "Shell Key Preserve", "St. Pete Beach", "Kayak", guide("things-to-do-st-petersburg-clearwater-summer-2026", "Shell Key Preserve"), "tours", { q: "Shell Key kayak", qCity: "St. Petersburg" }),
  P("kayaking", "bioluminescence-kayak", "Bioluminescence kayak tour", "Titusville", "Night paddle", guide("bioluminescence-kayak-tour-space-coast", "A clear-kayak bioluminescence tour"), "tours", { q: "bioluminescence kayak tour", qCity: "Titusville" }),
  P("kayaking", "robinson-preserve", "Robinson Preserve", "Bradenton", "Kayak", guide("robinson-preserve-bradenton", "The kayak trails"), "tours", { q: "kayak tour", qCity: "Bradenton" }),
  P("kayaking", "myakka-river", "Myakka River State Park", "Sarasota", "Paddle", guide("myakka-river-state-park-guide", "Paddle or pedal it"), "tours", { q: "Myakka River State Park", qCity: "Sarasota" }),
  // Manatees, gators and airboats.
  P("wildlife", "crystal-river-manatees", "Swim with manatees in Kings Bay", "Crystal River", "Manatee swim", guide("swim-with-manatees-crystal-river", "Swim with the manatees in Kings Bay"), "tours", { q: "swim with manatees", qCity: "Crystal River" }),
  P("wildlife", "gatorland", "Gatorland", "Orlando", "Gator park", guide("gatorland-vs-wild-florida", "Gatorland: the classic park"), "tickets", { q: "Gatorland tickets", qCity: "Orlando" }),
  P("wildlife", "everglades-airboat", "Everglades airboat ride", "Fort Lauderdale", "Airboat", guide("things-to-do-fort-lauderdale-summer-2026", "An Everglades airboat morning"), "tours", { q: "Everglades airboat tour", qCity: "Fort Lauderdale" }),
  P("wildlife", "wild-florida-airboat", "Wild Florida airboats", "Kenansville", "Airboat", guide("gatorland-vs-wild-florida", "Wild Florida: the airboat experience"), "tours", { q: "Wild Florida airboat", qCity: "Orlando" }),
  P("wildlife", "clearwater-marine-aquarium", "Clearwater Marine Aquarium", "Clearwater", "Aquarium", guide("things-to-do-st-petersburg-clearwater-summer-2026", "Clearwater Marine Aquarium"), "tickets", { q: "Clearwater Marine Aquarium tickets", qCity: "Clearwater" }),
  // Sunset spots.
  P("sunsets", "mallory-square", "Mallory Square sunset", "Key West", "Sunset", guide("things-to-do-key-west-summer-2026", "Mallory Square's sunset celebration"), "tours", { q: "sunset sail", qCity: "Key West" }),
  P("sunsets", "pier-60", "Pier 60 sunsets", "Clearwater", "Sunset", guide("things-to-do-st-petersburg-clearwater-summer-2026", "Clearwater Beach and the Pier 60 sunset festival"), "stay", { lat: 27.9776, lng: -82.8287 }),
  P("sunsets", "siesta-drum-circle", "Siesta Key drum circle", "Siesta Key", "Sunday sunset", guide("siesta-key-drum-circle", "When and exactly where"), "stay", { lat: 27.2659, lng: -82.5526 }),
  P("sunsets", "naples-pier", "Naples Pier", "Naples", "Sunset", guide("things-to-do-naples-summer-2026", "Tigress at The Perry Hotel"), "stay", { lat: 26.1317, lng: -81.8079 }),
  P("sunsets", "st-pete-pier", "St. Pete Pier", "St. Petersburg", "Sunset", guide("things-to-do-st-petersburg-clearwater-summer-2026", "The St. Pete Pier district"), "stay", { lat: 27.774, lng: -82.624 }),
]);

// The spring break trip bases for the hotels and condos section.
export const SB_STAY_BASES = Object.freeze([
  Object.freeze({ id: "panama-city-beach", name: "Panama City Beach", lat: 30.1766, lng: -85.8055, why: "The classic spring break beach and Pier Park" }),
  Object.freeze({ id: "destin", name: "Destin", lat: 30.3935, lng: -86.4958, why: "Emerald water and the Crab Island sandbar" }),
  Object.freeze({ id: "clearwater-beach", name: "Clearwater Beach", lat: 27.9775, lng: -82.827, why: "Pier 60 sunsets and an easy walk to the sand" }),
  Object.freeze({ id: "siesta-key", name: "Siesta Key", lat: 27.2659, lng: -82.5526, why: "Quartz sand and the Sunday drum circle" }),
  Object.freeze({ id: "miami-beach", name: "Miami Beach", lat: 25.7907, lng: -80.13, why: "South Beach, Ocean Drive and the festivals" }),
  Object.freeze({ id: "fort-lauderdale", name: "Fort Lauderdale", lat: 26.1224, lng: -80.1373, why: "Las Olas, the beach and Tortuga weekend" }),
  Object.freeze({ id: "daytona-beach", name: "Daytona Beach", lat: 29.2108, lng: -81.0228, why: "The boardwalk and a beach you can drive on" }),
  Object.freeze({ id: "orlando", name: "Orlando", lat: 28.5384, lng: -81.3789, why: "Theme parks and the springs nearby" }),
  Object.freeze({ id: "key-west", name: "Key West", lat: 24.5551, lng: -81.78, why: "Duval Street and the Mallory Square sunset" }),
]);

// Event sections. The editors' lists name the dated 2027 editions that belong
// in each section; a new curated row whose name says parade or St. Patrick's
// joins Festivals and parades on its own. Inside a section cards sort by start
// date (never by partner or commission).
export const SB_EVENT_SECTIONS = Object.freeze({
  parties: Object.freeze([
    "ultra-miami-2027", "calle-ocho-2027", "tortuga-2027", "groundup-music-festival-2027",
    "reggae-rise-up-fl-2027", "sun-drop-festival-2027", "miami-beach-pride-festival-2027",
    "st-pete-tacos-and-tequila-festival-2027", "fort-lauderdale-beer-wine-and-spirits-fest-2027",
    "community-first-seawalk-music-festival-2027", "daytona-bike-week-2027", "tampa-bay-blues-2027",
  ]),
  "festivals-parades": Object.freeze([
    "hollywood-st-patricks-festival-2027", "speckled-perch-festival-and-parade-2027", "shamrockin-fest-2027",
    "florida-strawberry-festival-2027", "pier-60-sugar-sand-festival-2027", "chasco-fiesta-2027",
    "springtime-tallahassee-2027", "winter-park-sidewalk-art-festival-2027", "epcot-flower-garden-2027",
    "islamorada-island-fest-2027", "florida-keys-latin-festival-2027", "manatee-county-seafood-and-music-festival-2027",
  ]),
});
const PARADE_RX = /\b(?:parade|st\.? patrick'?s|saint patrick'?s)\b/i;

// Labels for the event chips. Facts from the row's own name or category only.
export function eventChip(section, card, row) {
  const name = String(card.name || "");
  if (/\bparade\b/i.test(name)) return "Parade";
  if (/\bst\.? patrick/i.test(name) || /shamrock/i.test(name)) return "St. Patrick's";
  if (section === "parties") {
    if (/\bcalle ocho\b/i.test(name)) return "Street party";
    if (/\bbike week\b/i.test(name)) return "Bike Week";
    if (/\bpride\b/i.test(name)) return "Pride";
    if (row?.category === "music" || /\bmusic festival\b/i.test(name)) return "Music festival";
    return "Festival party";
  }
  if (/\bstrawberry\b/i.test(name)) return "Strawberry festival";
  if (/\bart\b/i.test(name)) return "Art festival";
  return "Festival";
}

// Area photos: a licensed photo of the event's own city, labelled "Area photo"
// on the card. Exact venue photos are labelled "Venue photo". A city with no
// licensed photo has none (the event is then listed by name, not as a card).
export const AREA_PHOTOS = Object.freeze({
  miami: guide("things-to-do-miami-summer-2026", "South Pointe Park Pier and South Beach"),
  "miami beach": guide("things-to-do-miami-summer-2026", "South Pointe Park Pier and South Beach"),
  "fort lauderdale": guide("things-to-do-fort-lauderdale-summer-2026", "Las Olas Beach at sunrise"),
  "st petersburg": { kind: "context", key: "st-pete-pier-context" },
  tampa: { kind: "context", key: "tampa-riverwalk-context" },
  orlando: { kind: "context", key: "orlando-city" },
  clearwater: guide("things-to-do-st-petersburg-clearwater-summer-2026", "Clearwater Beach and the Pier 60 sunset festival"),
  "daytona beach": guide("things-to-do-daytona-beach-summer-2026", "The boardwalk and pier at night"),
  "key west": guide("things-to-do-key-west-summer-2026", "August's festival stack: Lobsterfest and Rum Fest"),
});
// The exact place an event happens, where a licensed photo of it exists.
const VENUE_PHOTOS = Object.freeze({
  "pier-60-sugar-sand-festival-2027": guide("things-to-do-st-petersburg-clearwater-summer-2026", "Clearwater Beach and the Pier 60 sunset festival"),
  "epcot-flower-garden-2027": guide("things-to-do-orlando-summer-2026", "EPCOT's Soarin' Across America"),
});
// A photo of the event itself (a past edition), reviewed for this listing.
// `file` entries are hosted Commons photographs of that exact street or festival,
// cover first, then a different angle for the swipe rail.
const NOTICE = "Resized and converted to WebP. Adaptation retains the source license.";
const fileShot = (src, width, height, alt, credit, file, license, licenseUrl, modificationNotice = NOTICE) => Object.freeze({
  src, width, height, alt, credit,
  creditHref: "https://commons.wikimedia.org/wiki/File:" + file,
  license, licenseUrl, modificationNotice,
});
const EVENT_PHOTOS = Object.freeze({
  "florida-strawberry-festival-2027": guide("trending-in-florida-this-week-nov-17-2026", "Florida Strawberry Festival 2027"),
  "calle-ocho-2027": Object.freeze({
    kind: "file", context: "venue",
    shots: Object.freeze([
      fileShot(
        "/place-photos/batch-2026-12-21-seasonal/calle-ocho-2027/ssn_calle_rooster.webp",
        1280, 854,
        "The painted Calle Ocho rooster on SW 8th Street in Little Havana, Miami",
        "Sharon Hahn Darlin",
        "Calle_Ocho,_Little_Havana,_Miami,_Florida_2021_-_Gallo_de_Calle_Ocho.jpg",
        "CC BY 2.0", "https://creativecommons.org/licenses/by/2.0/",
        "Cropped to the rooster, resized and converted to WebP. Adaptation retains the source license.",
      ),
      fileShot(
        "/place-photos/batch-2026-12-21-seasonal/calle-ocho-2027/ssn_calle_street.webp",
        1280, 960,
        "SW 8th Street in Little Havana, with the Little Havana Welcome Center and the Calle Ocho trolley",
        "Infrogmation",
        "Calle_Ocho,_Peque%C3%B1a_Habana,_Miami_Enero_2018_27.jpg",
        "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
      ),
    ]),
  }),
  "ultra-miami-2027": Object.freeze({
    kind: "file", context: "archive",
    shots: Object.freeze([
      fileShot(
        "/place-photos/batch-2026-12-21-seasonal/ultra-miami-2027/ssn_ultra_panorama.webp",
        1200, 796,
        "The 2013 Ultra Music Festival stages in Bayfront Park, Miami, with the bay and downtown skyline",
        "Robert Giordano",
        "Panoramic_View_of_Bayfront_Park_during_the_2013_Ultra_Music_Festival_in_Miami,_Florida.jpg",
        "CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/",
      ),
    ]),
  }),
});

function shapePhoto(entry, context) {
  if (!entry || !entry.src || !entry.credit || !entry.creditHref || !entry.license) return null;
  return {
    src: entry.src,
    alt: entry.alt,
    width: entry.width,
    height: entry.height,
    credit: entry.credit,
    creditHref: entry.creditHref,
    license: entry.license,
    licenseUrl: entry.licenseUrl,
    modificationNotice: entry.modificationNotice,
    position: entry.position,
    ...(context ? { context } : {}),
  };
}

function resolvePhotos(ref, context) {
  if (!ref) return [];
  if (ref.kind === "file") {
    const label = ref.context || context;
    return (ref.shots || []).map((shot) => shapePhoto(shot, label)).filter(Boolean);
  }
  const entry = ref.kind === "guide" ? guidePickPhoto(ref.slug, ref.name)
    : ref.kind === "context" ? EDITORIAL_CONTEXT_PHOTOS.find((p) => p.key === ref.key) : null;
  const photo = shapePhoto(entry, context);
  return photo ? [photo] : [];
}

function resolvePhoto(ref, context) {
  return resolvePhotos(ref, context)[0] || null;
}

const normCity = (c) => String(c || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();

// The reviewed photo registry for curated rows, the same order the event page
// and the New Year's page use: event photo set, then the licensed cover.
function reviewedEventPhoto(row) {
  if (!row) return null;
  const shots = eventPhotos(row.event_id);
  const first = shots && (shots.hero || shots.photos?.[0]);
  if (first?.src && shots.credit && shots.creditUrl) {
    return { src: first.src, alt: first.alt, width: first.w, height: first.h, credit: shots.credit, creditHref: shots.creditUrl, context: "event" };
  }
  const cover = withLicensedEventCover({ event_id: row.event_id });
  if (cover.hero_image && cover.photoAttr && cover.photoAttrHref) {
    return { src: cover.hero_image, alt: cover.image_alt, credit: cover.photoAttr, creditHref: cover.photoAttrHref, context: cover.hero_image_kind || "event" };
  }
  return null;
}

// The event's own reviewed photo (or its exact venue), never an area stand in.
export function springBreakOwnShots(card, row) {
  const reviewed = reviewedEventPhoto(row);
  if (reviewed) return [reviewed];
  const own = resolvePhotos(EVENT_PHOTOS[card.id], "archive");
  if (own.length) return own;
  const venue = resolvePhoto(VENUE_PHOTOS[card.id], "venue");
  return venue ? [venue] : [];
}

export function springBreakEventShots(card, row) {
  const own = springBreakOwnShots(card, row);
  if (own.length) return own;
  const area = resolvePhoto(AREA_PHOTOS[normCity(card.city)], "area");
  return area ? [area] : [];
}

/** A licensed photo from the reviewed manifests, labelled with `context` on the card, or null. */
export function licensedPhoto(ref, context) {
  return resolvePhoto(ref, context);
}

export function springBreakEventPhoto(card, row) {
  return springBreakEventShots(card, row)[0] || null;
}

const AFFILIATE_GO = /^\/api\/(?:commerce|ticketmaster|viator|stubhub)\/go\?/;
function httpsUrl(value) {
  const href = safeUrl(value);
  return href?.startsWith("https://") ? href : null;
}
export function eventCta(ticket) {
  if (!ticket?.label) return null;
  const sponsored = String(ticket.rel || "").split(/\s+/).includes("sponsored");
  if (sponsored && AFFILIATE_GO.test(ticket.href)) return { kind: "affiliate", href: ticket.href, label: ticket.label, via: "Partner tickets" };
  const href = !sponsored && httpsUrl(ticket.href);
  return href ? { kind: "organizer", href, label: ticket.label, via: "Official organizer tickets" } : null;
}
export function eventPrice(label) {
  if (label === "Free") return { kind: "free", text: "Free" };
  const from = /^From (\$[0-9,.]+)$/.exec(label || "");
  return from ? { kind: "from", text: from[1] } : null;
}

export function inEventSection(sectionId, card) {
  const ids = SB_EVENT_SECTIONS[sectionId];
  if (!ids) return false;
  if (ids.includes(card.id)) return true;
  // New parades and St. Patrick's events join on their own (never a party).
  return sectionId === "festivals-parades" && PARADE_RX.test(String(card.name || ""))
    && !SB_EVENT_SECTIONS.parties.includes(card.id);
}

/** TicketCard rows for one event section, plus the dated events that have no photo. */
export function springBreakEventSection(sectionId, model, curatedRows = []) {
  const byId = new Map((curatedRows || []).map((row) => [row.event_id, row]));
  const cards = (model?.all || []).filter((card) => inEventSection(sectionId, card));
  const rows = [];
  const more = [];
  for (const card of cards) {
    const row = byId.get(card.id) || null;
    const shots = springBreakEventShots(card, row);
    const cta = eventCta(card.ticket);
    const chip = eventChip(sectionId, card, row);
    if (!shots.length) {
      more.push({ id: card.id, name: card.name, when: card.when, city: card.city, href: card.detailHref || httpsUrl(card.officialHref), chip });
      continue;
    }
    rows.push({
      id: card.id,
      name: card.name,
      chip,
      when: card.when,
      city: card.city,
      venue: card.venue,
      price: eventPrice(card.price) || (cta ? { kind: "note", text: "See price on the ticket page" } : null),
      photos: shots,
      placeholder: { label: chip },
      cta,
      eventHref: card.detailHref,
      sourceHref: httpsUrl(card.officialHref),
      shareHref: card.detailHref || SPRING_BREAK_HUB_PATH + "#sb-" + encodeURIComponent(card.id),
      isPlace: false,
      isFree: card.price === "Free",
      start: card.start,
    });
  }
  return { rows, more };
}

function placeCta(place, { today, toursSurface = SB_TOURS_SURFACE, staySurface = SB_STAY_SURFACE, hubPath = SPRING_BREAK_HUB_PATH, contentPrefix = "sb:" } = {}) {
  if (place.go === "tours" || place.go === "tickets") {
    const href = experienceGoUrl(place.q, place.qCity || place.city, place.go === "tickets" ? "attraction" : "tour", contentPrefix + place.id, { surface: toursSurface, contentId: place.id, page: hubPath });
    if (!href) return null;
    return place.go === "tickets"
      ? { cta: { kind: "affiliate", href, label: "Find tickets ↗", via: "Ticket options on Viator" }, options: [] }
      : { cta: { kind: "affiliate", href, label: "Find tours ↗", via: "Tour options on Viator" }, options: [] };
  }
  if (place.go === "stay") {
    const opts = stayOptions({ surface: staySurface, homesSurface: homesSurfaceFor(staySurface), content: place.id, lat: place.lat, lng: place.lng, address: `${place.city}, FL`, near: place.name, city: place.city, ...(today ? { today } : {}) });
    if (!opts?.hotels?.href) return null;
    return {
      cta: { kind: "affiliate", href: opts.hotels.href, label: "Hotels nearby ›", via: "Hotel cards on Wayfind" },
      options: opts.homes ? [{ provider: "vrbo", href: opts.homes.href, label: "Vrbo homes" }] : [],
    };
  }
  return null;
}

/** TicketCard rows for one place section. A place with no licensed photo or no working button is left out. */
export function springBreakPlaceRows(sectionId, { today, places = SB_PLACES, hubPath = SPRING_BREAK_HUB_PATH, ...link } = {}) {
  const out = [];
  for (const place of places) {
    if (place.section !== sectionId) continue;
    const photo = resolvePhoto(place.photoRef);
    const action = placeCta(place, { today, hubPath, ...link });
    if (!photo || !action) continue;
    out.push({
      id: "sb-" + place.id,
      name: place.name,
      chip: place.chip,
      when: null,
      city: place.city,
      venue: null,
      price: null,
      photos: [photo],
      placeholder: { label: place.chip },
      cta: action.cta,
      options: action.options,
      eventHref: null,
      sourceHref: null,
      shareHref: hubPath + "#sb-" + place.id,
      isPlace: true,
    });
  }
  return out;
}

/** Every section of the page, in order. Empty event sections stay in place with their dated list. */
export function springBreakSections(model, { curatedRows = [], today } = {}) {
  return SB_SECTIONS.map((section) => {
    if (section.stay) return { ...section, rows: [], more: [] };
    if (section.events) return { ...section, ...springBreakEventSection(section.id, model, curatedRows) };
    return { ...section, rows: springBreakPlaceRows(section.id, { today }), more: [] };
  });
}

// The top picks row under the title: ticket and tour cards with real photos,
// one per section so the row shows the range of spring break at a glance.
const TOP_PICK_IDS = ["sb-magic-kingdom", "sb-epic-universe", "sb-busch-gardens-tampa", "sb-shell-island", "sb-crystal-river-manatees", "sb-key-west-snorkel", "sb-everglades-airboat", "sb-weeki-wachee"];
export function springBreakTopPicks(sections) {
  const rows = new Map(sections.flatMap((s) => s.rows).map((row) => [row.id, row]));
  return TOP_PICK_IDS.map((id) => rows.get(id)).filter((row) => row?.cta && row.photos?.[0]);
}

export { SPRING_BREAK_SURFACE };
