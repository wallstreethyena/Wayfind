// lib/cruisePorts.js — Florida cruise port guides (/cruise-ports,
// /cruise-ports/<slug>): how to get from the airport to the ship, where to
// park, which lines sail, and a hotel for the night before.
//
// Owner, 2026-12-22 ("Any opportunity to add more?"), following his 2026-12-16
// ask to help people visiting Florida with car rentals, shuttles and airports.
// Florida's four big cruise ports send millions of visitors through its
// airports every year, and every one of them needs a ride, a car or a hotel.
//
// FACTS. Every line below was read on the port's own website, or the airport's
// or transit agency's, on 2026-12-22 and carries that page as its `source`,
// which the page prints beside it. A drive time or price appears only where
// that official page states it, and the page says whose figure it is ("The
// port says ..."). An unknown stays out: Port Tampa Bay publishes no parking
// rate, so the page says so instead of guessing. Recheck a row before editing.
//
// PHOTOS. Unsplash License, hotlinked from images.unsplash.com as Unsplash's
// API terms require, credited bottom right, each checked by eye 2026-12-22.
// No cruise line branding is the subject of any hero (Disney ships are out:
// see the Disney collection ban in docs). The caption says only what it shows.
//
// MONEY. Buttons never carry a partner URL. They link to our own
// /api/commerce/go with an opaque offer id that resolves in
// lib/partnerOfferRegistry.js (Rentcars through Awin, Kiwitaxi and Welcome
// Pickups through Travelpayouts), and hotels go through /api/hotels/go. A ride
// button appears only where the partner's own page names this port (or a
// fixed price route to it from that airport). Options, not orders; no sticky bar.

import { airportByCode } from "./airports.js";

export const CRUISE_PORTS_CHECKED_ON = "2026-12-22";

const unsplash = (id, { alt, credit, page, position = "50% 50%" }) => Object.freeze({
  src: `https://images.unsplash.com/${id}?auto=format&fit=crop&fm=jpg&q=80&w=1600&h=900`,
  thumb: `https://images.unsplash.com/${id}?auto=format&fit=crop&fm=jpg&q=75&w=720&h=450`,
  alt, credit, creditHref: page, license: "Unsplash License", position,
});

const fact = (summary, source) => Object.freeze({ summary, source });
const way = (mode, detail, source) => Object.freeze({ mode, detail, source });
const tip = (detail, source) => Object.freeze({ detail, source });

// `rides[].kind`: "port" = the partner's page for rides to and from this port;
// "route" = the partner's airport page that lists a fixed price to this port;
// "airport" = the partner's airport page, where the visitor enters the port.
export const CRUISE_PORTS = Object.freeze([
  Object.freeze({
    slug: "portmiami", name: "PortMiami", short: "PortMiami", city: "Miami",
    lat: 25.77417, lng: -80.17111,
    address: "PortMiami, Miami, FL",
    lede: "Miami's cruise port on Dodge Island, across the bridge from downtown, where the port lists 26 cruise lines.",
    photo: unsplash("photo-1762778846121-e27aec843e12", { alt: "A cruise ship sails past the Miami skyline at sunset", credit: "Zevon Jackson", page: "https://unsplash.com/photos/cruise-ship-sailing-past-city-skyline-at-sunset-QxXeV9PiKSM" }),
    lines: Object.freeze({
      list: ["Azamara", "Carnival", "Celebrity Cruises", "Crystal", "Cunard", "Explora Journeys", "Hapag Lloyd Cruises", "Holland America Line", "Hurtigruten", "MSC Cruises", "Norwegian Cruise Line", "Oceania Cruises", "P&O Cruises", "Phoenix", "Ponant", "Princess", "Regent Seven Seas", "Royal Caribbean", "Saga", "Scenic", "Sea Cloud Cruises", "Seabourn", "SeaDream Yacht Club", "The World", "TUI Cruises", "Virgin Voyages"],
      source: "https://www.miamidade.gov/portmiami/cruise-lines.page",
    }),
    terminals: fact("Terminal AA is MSC Cruises, Terminal A is Royal Caribbean, Terminal B is Norwegian, Terminals D, E and F are Carnival and Terminal V is Virgin Voyages. Terminal C serves several lines and Terminal J is a small terminal for boutique and luxury ships. Your cruise documents name your terminal.", "https://www.miamidade.gov/portmiami/cruise-terminals.page"),
    parking: fact("Each terminal has its own garage or lot. Overnight parking is $35 a day at Garages AA and B and $28 a day at Garages C, D and G and Surface Lot E. Garage A, for Royal Caribbean, sets its own rates. Cash and major credit cards are taken, debit cards are not.", "https://www.miamidade.gov/portmiami/parking-information.page"),
    parkingRate: "$28 to $35 a day",
    fromAirports: Object.freeze([
      Object.freeze({ code: "MIA", ways: Object.freeze([
        way("Cruise line shuttle", "Most cruise lines run a shuttle from Miami International. Booked transfers leave from the North bus station (Concourse D, level 1, Door 1) or the South bus station (Concourse J, level 1, Door 33).", "https://www.miami-airport.com/ground-transportation.asp"),
        way("Taxi", "Taxis wait outside baggage claim and run on the meter, with a $15 minimum fare and a $2 surcharge for trips that start at MIA or PortMiami.", "https://www.miamidade.gov/transit/library/taxi-cab-rates.pdf"),
        way("Uber and Lyft", "Pickup is on the arrivals and departures levels at MIA; your app shows the door. The port has set pickup and drop off zones at every terminal.", "https://www.miamidade.gov/portmiami/directions-transportation.page"),
        way("Train and free trolley", "The port's own directions: Metrorail's Orange Line from MIA to Government Center, Metromover to Freedom Tower, then the free Coral Way Trolley across the PortMiami bridge.", "https://www.miamidade.gov/portmiami/directions-transportation.page"),
      ]) }),
      Object.freeze({ code: "FLL", ways: Object.freeze([
        way("Cruise line transfer", "If you booked your cruise line's transfer, a representative meets you in baggage claim. You can't ride it without a booking made before you land.", "https://www.broward.org/Airport/passengers/Pages/CruisePassengers.aspx"),
        way("Taxi", "Taxi dispatch is on the arrivals level at each terminal. The airport's own estimate to PortMiami is $86.", "https://www.broward.org/Airport/passengers/Transportation/Pages/Taxis.aspx"),
        way("Allow time", "The airport suggests allowing at least 90 minutes to reach PortMiami, more at rush hour.", "https://broward.org/Airport/passengers/Transportation/Pages/ToMIA.aspx"),
      ]) }),
    ]),
    tips: Object.freeze([
      tip("Drop your bags at the terminal before you park. The port has no storage lockers.", "https://miamidade.gov/portmiami/faq-cruise.page"),
      tip("Flying home from MIA? The airport stores bags for a fee, so you can explore Miami after you get off the ship.", "https://miamidade.gov/portmiami/faq-cruise.page"),
      tip("A toll free tunnel links the port straight to I 395 and the MacArthur Causeway.", "https://www.miamidade.gov/portmiami/directions-and-parking.page"),
      tip("Brightline's Vacation Service carries cruise passengers to and from PortMiami.", "https://www.miamidade.gov/portmiami/directions-transportation.page"),
    ]),
    car: Object.freeze({ code: "MIA", offer: "mia-airport-rentcars" }),
    rides: Object.freeze([
      Object.freeze({ provider: "kiwitaxi", offer: "miami-port-kiwitaxi", kind: "port" }),
      Object.freeze({ provider: "welcomepickups", offer: "mia-airport-welcomepickups", kind: "route", from: "MIA" }),
    ]),
  }),
  Object.freeze({
    slug: "port-canaveral", name: "Port Canaveral", short: "Port Canaveral", city: "Cape Canaveral",
    lat: 28.41035, lng: -80.61881,
    address: "Port Canaveral, Cape Canaveral, FL",
    lede: "The cruise port on the Space Coast, east of Orlando on SR 528, next to Cocoa Beach and Kennedy Space Center.",
    photo: unsplash("photo-1757858566575-a7d86c039888", { alt: "A vintage biplane flies over the Cocoa Beach pier and shoreline", credit: "Phyllis Lilienthal", page: "https://unsplash.com/photos/a-blue-biplane-flies-over-a-coastal-town-and-pier-kDkQYVbwAKo" }),
    lines: Object.freeze({
      list: ["Carnival Cruise Line", "Celebrity Cruises", "Disney Cruise Line", "MSC Cruises", "Norwegian Cruise Line", "Princess Cruises", "Royal Caribbean"],
      source: "https://www.portcanaveral.com/Cruise/Port-Cruise-Facts",
    }),
    terminals: fact("Seven terminals in two groups. The A terminals (5, 6, 8 and 10) are on Charles Rowland Drive, off SR 528 Exit 54A. The B terminals (1, 2 and 3) are on Discovery Road and Christopher Columbus Drive, off Exit 54B. The port says assignments can change, so check your cruise line.", "https://www.portcanaveral.com/Cruise/directions-parking"),
    parking: fact("Garages and lots sit right next to each terminal, so no shuttle is needed. Parking is $20 a day plus tax, paid by card when you enter (no cash), and opens at 10 AM on boarding day. The port says rates may change.", "https://www.portcanaveral.com/Cruise/directions-parking"),
    parkingRate: "$20 a day plus tax",
    fromAirports: Object.freeze([
      Object.freeze({ code: "MCO", ways: Object.freeze([
        way("Cruise transfer companies", "Orlando International lists its permitted cruise transfer companies: Busy Traveler Transportation, Cocoa Beach Shuttle, Go Port, Mears Destination Services and Sunward Tours. Some cruise lines run their own. Shuttles charge per person, taxis per trip.", "https://www.flymco.com/ground-transportation/cruise-transfers/"),
        way("Uber and Lyft", "Pickup is at the arrivals curb, Level 2 for Terminals A and B and Level 6 for Terminal C, around the clock. The port says Uber and Lyft both serve it.", "https://www.flymco.com/ground-transportation/ride-share/"),
        way("Drive", "The port says MCO is about 45 minutes west. Take SR 528 East (a toll road) all the way, then Exit 54A for the A terminals or 54B for the B terminals.", "https://www.portcanaveral.com/Cruise/directions-parking"),
      ]) }),
      Object.freeze({ code: "MLB", name: "Melbourne Orlando International (MLB)", ways: Object.freeze([
        way("Drive", "The port says Melbourne Orlando International is about 25 miles, or 40 minutes, south: NASA Boulevard east to US 1 north, then SR 528 East to the port.", "https://www.portcanaveral.com/Cruise/directions-parking"),
        way("Rides and shuttles", "Cocoa Beach Express is the port's official ground transportation company, with vans and shuttles, and Uber and Lyft serve the port.", "https://www.portcanaveral.com/cruise/transportation"),
      ]) }),
    ]),
    tips: Object.freeze([
      tip("Drive straight to your terminal first. Porters take your bags at the curb and staff point you to the right garage.", "https://www.portcanaveral.com/Cruise/directions-parking"),
      tip("Some hotels run shuttles to the port, and the major rental car companies offer shuttles from their local offices.", "https://www.portcanaveral.com/cruise/transportation"),
    ]),
    car: Object.freeze({ code: "MCO", offer: "orlando-airport-rentcars" }),
    rides: Object.freeze([
      Object.freeze({ provider: "welcomepickups", offer: "mco-airport-welcomepickups", kind: "route", from: "MCO" }),
      Object.freeze({ provider: "kiwitaxi", offer: "canaveral-port-kiwitaxi", kind: "port" }),
    ]),
  }),
  Object.freeze({
    slug: "port-everglades", name: "Port Everglades", short: "Port Everglades", city: "Fort Lauderdale",
    lat: 26.08611, lng: -80.11528,
    address: "1850 Eller Drive, Fort Lauderdale, FL 33316",
    lede: "Fort Lauderdale's cruise port, a short ride from FLL airport and the beach.",
    photo: unsplash("photo-1575109807020-7179562c4a27", { alt: "View from a cruise ship deck toward the Fort Lauderdale skyline", credit: "Chris Jones", page: "https://unsplash.com/photos/white-and-gray-building-zTndM3A37oo" }),
    lines: Object.freeze({
      list: ["Balearia Caribbean", "Celebrity Cruises", "Crystal", "Cunard", "Disney Cruise Line", "Holland America Line", "Orient Express Sailing Yachts", "Princess Cruises", "Ritz-Carlton Yacht Collection", "Royal Caribbean", "Viking"],
      source: "https://porteverglades.net/cruise/cruise-lines",
    }),
    terminals: fact("Eight cruise terminals: 2, 4, 18, 19, 21, 25, 26 and 29. There are three ways in: SE 17th Street at Eisenhower Boulevard, State Road 84 at Spangler Boulevard, and I 595 East at Eller Drive.", "https://www.porteverglades.net/cruise/getting-here/"),
    parking: fact("The port runs the only parking inside Port Everglades. Heron Garage serves Terminals 2 and 4, Palm Garage serves 19, 21, 25, 26 and 29, and Lots A to D sit near 18, 19 and 26. The daily maximum is $25 ($35 for oversized vehicles). No reservations.", "https://porteverglades.net/cruise/parking/parking-rates/"),
    parkingRate: "$25 a day",
    fromAirports: Object.freeze([
      Object.freeze({ code: "FLL", ways: Object.freeze([
        way("Taxi", "The port and the airport both estimate $18 to $21 from FLL. Taxi dispatch is on the arrivals level at each terminal.", "https://www.porteverglades.net/cruise/getting-here/"),
        way("Uber and Lyft", "Pickup at FLL is on the arrivals level: Terminal 1 past the taxi podium, Terminal 2 at GTA 2, and the Palm Garage first floor for Terminals 3 and 4.", "https://www.broward.org/airport/Passengers/Transportation/RideSharingCompanies"),
        way("Cruise line transfer", "Often part of your cruise package, so check with your line. A representative meets booked guests in baggage claim. The airport runs no free shuttle to the port.", "https://www.broward.org/Airport/passengers/Pages/CruisePassengers.aspx"),
        way("Hotel and rental car shuttles", "Many hotels run their own rides to the port, and some rental car offices run shuttles to the terminals.", "https://www.porteverglades.net/cruise/getting-here/"),
      ]) }),
      Object.freeze({ code: "MIA", ways: Object.freeze([
        way("Drive", "The port says Miami International is 30 to 45 minutes south via I 95.", "https://www.porteverglades.net/cruise/getting-here/"),
      ]) }),
    ]),
    tips: Object.freeze([
      tip("The port suggests at least 45 minutes between landing and your check in time, plus time for your bags.", "https://www.porteverglades.net/cruise/getting-here/"),
      tip("Everyone 18 and older shows a government photo ID and cruise documents at the port entrance, and cars may be searched.", "https://www.porteverglades.net/cruise/getting-here/"),
      tip("Some airlines check your bags at the port for the flight home. Ask yours.", "https://www.broward.org/Airport/passengers/Pages/CruisePassengers.aspx"),
    ]),
    car: Object.freeze({ code: "FLL", offer: "fll-airport-rentcars" }),
    rides: Object.freeze([
      Object.freeze({ provider: "kiwitaxi", offer: "fll-airport-kiwitaxi", kind: "airport", from: "FLL" }),
    ]),
  }),
  Object.freeze({
    slug: "port-tampa-bay", name: "Port Tampa Bay", short: "Port Tampa Bay", city: "Tampa",
    lat: 27.94985, lng: -82.44526,
    address: "815 Channelside Drive, Tampa, FL 33602",
    lede: "Tampa's cruise terminals in the Channel District, steps from the Florida Aquarium and downtown.",
    photo: unsplash("photo-1609964956781-519678450be5", { alt: "Aerial view of downtown Tampa and a water taxi on the Hillsborough River", credit: "Anita Denunzio", page: "https://unsplash.com/photos/white-boat-on-body-of-water-near-city-buildings-during-daytime-VyyNcb4plSM" }),
    lines: Object.freeze({
      list: ["Carnival Cruise Line", "Celebrity Cruises", "Margaritaville at Sea", "Norwegian Cruise Line", "Royal Caribbean"],
      source: "https://porttb.com/cruise",
    }),
    terminals: fact("Three terminals in the Channel District: Terminal 2 at 651 Channelside Drive, Terminal 3 at 815 Channelside Drive and Terminal 6 at 1333 McKay Street. Your cruise documents name your terminal.", "https://www.porttb.com/facilities-terminals"),
    parking: fact("The indoor Channelside Parking Garage (810 Channelside Drive) sits across from Terminal 3, close to all three. You prepay online by picking your cruise line, with self park, drop off or valet. The port's pages don't list the daily rate, so check it when you book.", "https://www.porttb.com/cruise/cruise-parking/"),
    parkingRate: null,
    fromAirports: Object.freeze([
      Object.freeze({ code: "TPA", ways: Object.freeze([
        way("Taxi", "Tampa International lists a flat $40 fare to downtown and the cruise terminal. Taxis wait outside baggage claim at Red 1 and Blue 2.", "https://tampaairport.com/ground-transportation"),
        way("Uber and Lyft", "Pickup is at the Red or Blue Express Curbside or the SkyCenter One remote curb. The airport adds a $6.50 fee to the fare.", "https://tampaairport.com/ground-transportation"),
        way("Drive", "The port says the airport is about 15 minutes from the Channel District.", "https://porttb.com/cruise"),
      ]) }),
    ]),
    tips: Object.freeze([
      tip("The terminals have nowhere to leave bags if you arrive early. The Florida Aquarium next to Terminal 2 holds luggage for free when you buy a discounted admission ticket.", "https://www.porttb.com/parking"),
      tip("The port has no lost and found. Report lost items to your cruise line.", "https://porttb.com/cruise"),
    ]),
    car: Object.freeze({ code: "TPA", offer: "tampa-airport-rentcars" }),
    rides: Object.freeze([
      Object.freeze({ provider: "welcomepickups", offer: "tpa-airport-welcomepickups", kind: "route", from: "TPA" }),
    ]),
  }),
]);

export function cruisePortBySlug(slug) {
  return CRUISE_PORTS.find((p) => p.slug === String(slug || "")) || null;
}

export function cruisePortPath(p) {
  return "/cruise-ports/" + p.slug;
}

/** The airport rows a port page links to (only airports Wayfind has a page for). */
export function portAirports(p) {
  return p.fromAirports.map((f) => airportByCode(f.code)).filter(Boolean);
}

/** Cruise ports whose page names this airport as a way in. */
export function portsForAirport(code) {
  const c = String(code || "").toUpperCase();
  return CRUISE_PORTS.filter((p) => p.fromAirports.some((f) => f.code === c));
}

/** Button words for a ride to a port. */
export function portRideLabel(ride, port) {
  if (ride.provider === "kiwitaxi" && ride.kind === "port") return { brand: "Kiwitaxi", title: `Fixed price ride to ${port.short}`, text: "Pick your airport or hotel, see the price before you book, and a driver meets you.", button: "Book a fixed price ride" };
  if (ride.provider === "kiwitaxi") return { brand: "Kiwitaxi", title: `Fixed price ride from ${ride.from}`, text: "Enter the port as your drop off and see the price before you book. A driver meets your flight.", button: `Book a ride from ${ride.from}` };
  return { brand: "Welcome Pickups", title: `Driver from ${ride.from} to the ship`, text: `Their ${ride.from} page lists a fixed price to ${port.short}. A driver tracks your flight and meets you.`, button: `Book a ride from ${ride.from}` };
}

/** Every partner offer id the port pages use (guards read this). */
export function cruisePortOfferIds() {
  return CRUISE_PORTS.flatMap((p) => [p.car.offer, ...p.rides.map((r) => r.offer)]);
}
