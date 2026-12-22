// lib/airports.js — Florida airport arrival pages (/airports, /airports/<slug>)
// and the "Flying in?" box on city, event and holiday pages.
//
// Owner, 2026-12-16 (voice): "we don't have any car rentals even though I am
// signed up for car rental opportunities. Car shuttles and things like that. We
// need to start transitioning into like airports, and helping people that are
// visiting the state of Florida."
//
// FACTS. Every rental, ride and transit line below was read on the airport's own
// website (or the transit agency's) on 2026-12-16 and carries that page as its
// `source`, which the page prints next to it. Nothing is estimated: no drive
// times (no official page states one), no prices except the ones the airport
// itself publishes. An unknown stays out. Recheck a row before editing it.
//
// PHOTOS. Each page opens on an Unsplash photo of the city the airport serves
// (Unsplash License), hotlinked from images.unsplash.com as Unsplash's API terms
// require, credited bottom right. The photo's own description places it in that
// city; the caption says only what it shows.
//
// MONEY. Buttons never carry a partner URL. They link to our own
// /api/commerce/go with an opaque offer id that resolves in
// lib/partnerOfferRegistry.js, where the tracking is added server side
// (Rentcars through Awin, Kiwitaxi and Welcome Pickups through Travelpayouts).
// A program without a verified page for an airport simply has no button there.
//
// Options, not orders (owner rule): each page lays out the ways to get going and
// lets the visitor pick. No sticky bar.

export const AIRPORTS_CHECKED_ON = "2026-12-16";

const unsplash = (id, { alt, credit, page, position = "50% 50%" }) => Object.freeze({
  src: `https://images.unsplash.com/${id}?auto=format&fit=crop&fm=jpg&q=80&w=1600&h=900`,
  thumb: `https://images.unsplash.com/${id}?auto=format&fit=crop&fm=jpg&q=75&w=720&h=450`,
  alt, credit, creditHref: page, license: "Unsplash License", position,
});

const way = (mode, detail, source) => Object.freeze({ mode, detail, source });

// One row per airport. `car`, `rides` are PARTNER_OFFER_REGISTRY ids
// (lib/partnerOfferRegistry.js); `rides[].kind` decides the button words.
export const AIRPORTS = Object.freeze([
  Object.freeze({
    code: "MCO", slug: "orlando-mco", name: "Orlando International Airport", short: "Orlando International",
    city: "Orlando", lat: 28.4312, lng: -81.3081,
    serves: "Orlando, the theme parks and Central Florida",
    photo: unsplash("photo-1609184889233-eff6dd93def4", { alt: "Downtown Orlando skyline across Lake Eola on a clear morning", credit: "Mick Haupt", page: "https://unsplash.com/photos/city-skyline-across-body-of-water-during-daytime-Tyn3-Cljx-A" }),
    rental: Object.freeze({
      summary: "Rental counters are inside the airport. Terminals A and B: Level R1 or R2 depending on the company (Sixt is on Level P1). Terminal C: Parking C1 or C2 depending on the company. Some companies use different return spots by terminal.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National", "Payless", "Sixt", "Thrifty"],
      source: "https://www.flymco.com/rental-cars/",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Terminals A and B: Arrivals curb, Level 2. Terminal C: Arrivals curb, Level 6. Both run 24 hours.", "https://www.flymco.com/ground-transportation/ride-share/"),
      way("Brightline train", "The airport train station is next to Terminal C. Brightline runs to Miami with stops in West Palm Beach, Boca Raton, Fort Lauderdale and Aventura.", "https://www.flymco.com/train-service/"),
      way("SunRail", "SunRail does not stop at the airport. The nearest station is Sand Lake Road, which a bus connects to the airport.", "https://www.flymco.com/train-service/"),
      way("LYNX bus", "Local buses stop on the A side of the terminal, Ground Transportation Level 1, spaces A38 to A41.", "https://www.flymco.com/ground-transportation/local-bus/"),
    ]),
    car: "orlando-airport-rentcars",
    rides: Object.freeze([{ offer: "mco-airport-welcomepickups", provider: "welcomepickups", kind: "transfer" }]),
    towns: Object.freeze([{ label: "Things to do in Orlando", href: "/things-to-do/orlando" }]),
  }),
  Object.freeze({
    code: "TPA", slug: "tampa-tpa", name: "Tampa International Airport", short: "Tampa International",
    city: "Tampa", lat: 27.9755, lng: -82.5332,
    serves: "Tampa, St. Petersburg, Clearwater and Tampa Bay",
    photo: unsplash("photo-1609964956781-519678450be5", { alt: "Aerial view of downtown Tampa and a water taxi on the Hillsborough River", credit: "Anita Denunzio", page: "https://unsplash.com/photos/white-boat-on-body-of-water-near-city-buildings-during-daytime-VyyNcb4plSM" }),
    rental: Object.freeze({
      summary: "Take the SkyConnect train from the Main Terminal to the Rental Car Center, where the counters sit side by side. Off airport companies pick up from the Rental Car Center's remote curb.",
      companies: ["Ace", "Alamo", "American", "Avis", "Budget", "Dollar", "Enterprise", "Fox", "Hertz", "National", "Payless", "Sixt", "Thrifty", "Zipcar"],
      source: "https://www.tampaairport.com/ground-transportation",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Pick up at Red Express Curbside, Blue Express Curbside or the SkyCenter One remote curb. The airport adds a $6.50 fee to the fare.", "https://www.tampaairport.com/ground-transportation"),
      way("Taxi", "Yellow Cab waits outside the Baggage Claim Level at Ground Transportation Areas Red 1 and Blue 2. The airport lists a $22 minimum fare and a flat $40 to downtown Tampa and the cruise terminal.", "https://www.tampaairport.com/ground-transportation"),
      way("HART and PSTA buses", "The bus stop is at the Rental Car Center. Follow the signs to the remote curb.", "https://www.tampaairport.com/ground-transportation"),
    ]),
    car: "tampa-airport-rentcars",
    rides: Object.freeze([
      { offer: "tpa-airport-kiwitaxi", provider: "kiwitaxi", kind: "fixed" },
      { offer: "tpa-airport-welcomepickups", provider: "welcomepickups", kind: "transfer" },
    ]),
    towns: Object.freeze([{ label: "Things to do in Tampa", href: "/things-to-do/tampa" }, { label: "Things to do in St. Petersburg", href: "/things-to-do/st-petersburg" }]),
  }),
  Object.freeze({
    code: "MIA", slug: "miami-mia", name: "Miami International Airport", short: "Miami International",
    city: "Miami", lat: 25.7959, lng: -80.287,
    serves: "Miami, Miami Beach and Miami-Dade",
    photo: unsplash("photo-1589083130544-0d6a2926e519", { alt: "Aerial view of the Miami Beach coastline and its high rise hotels", credit: "Antonio Cuellar", page: "https://unsplash.com/photos/aerial-view-of-miami-beach-coastline-KDS5lCrj_ew" }),
    rental: Object.freeze({
      summary: "All rental companies are at the MIA Rental Car Center, 3900 NW 25th Street. Take the free MIA Mover from the 3rd level, between the Dolphin and Flamingo garages.",
      companies: ["ACE", "Alamo", "Avis", "Budget", "Carnival", "Dollar", "Enterprise", "Hertz", "National", "Payless", "Royal", "Sixt", "Thrifty"],
      source: "https://miami-airport.com/car_rental.asp",
    }),
    ways: Object.freeze([
      way("Metrorail and Tri-Rail", "Take the MIA Mover from the 3rd level to Miami Central Station. The Orange Line runs toward Brickell, Government Center and Dadeland North, and Tri-Rail runs to Fort Lauderdale and West Palm Beach.", "https://www.miami-airport.com/public-transportation.asp"),
      way("Metrobus", "Routes 37, 42, 57, J, 150 (Miami Beach Airport Express) and the East-West Connection serve the airport.", "https://www.miami-airport.com/public-transportation.asp"),
      way("Taxi", "Taxis wait on the arrivals level outside baggage claim. The airport lists a $15 minimum fare plus a $2 airport fee.", "https://www.miami-airport.com/taxicabs-shuttles.asp"),
      way("Ride apps", "Pickups are on level 1 (arrivals) and level 2 (departures). The app shows the door number.", "https://www.miami-airport.com/taxicabs-shuttles.asp"),
    ]),
    car: "mia-airport-rentcars",
    rides: Object.freeze([
      { offer: "mia-airport-kiwitaxi", provider: "kiwitaxi", kind: "fixed" },
      { offer: "mia-airport-welcomepickups", provider: "welcomepickups", kind: "transfer" },
    ]),
    towns: Object.freeze([{ label: "Things to do in Miami", href: "/things-to-do/miami" }]),
  }),
  Object.freeze({
    code: "FLL", slug: "fort-lauderdale-fll", name: "Fort Lauderdale-Hollywood International Airport", short: "Fort Lauderdale-Hollywood",
    city: "Fort Lauderdale", lat: 26.0742, lng: -80.1506,
    serves: "Fort Lauderdale, Hollywood and Broward County",
    photo: unsplash("photo-1691423332423-f2132628ff72", { alt: "Fort Lauderdale beach and teal water with the city behind it, seen from above", credit: "By Carl", page: "https://unsplash.com/photos/a-view-of-a-beach-with-a-city-in-the-background-9rqZTw98PWI" }),
    rental: Object.freeze({
      summary: "The Rental Car Center at 600 Terminal Drive, next to Terminal 1, holds 12 rental companies in one building. From Terminal 1, follow the signs to the Concourse B bridge on level 2. From Terminals 2, 3 and 4, a free shuttle leaves the arrivals level outside baggage claim every 10 minutes, around the clock.",
      companies: [],
      source: "https://www.broward.org/Airport/Passengers/Transportation",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Terminals 1 and 2: follow the signs to the pickup area (Terminal 2 is near GTA-2). Terminals 3 and 4: Palm Garage, first floor, south side.", "https://www.broward.org/Airport/Passengers/Transportation"),
      way("Taxi", "Taxi stands are on the arrivals level at each terminal. The airport's own estimates: Port Everglades $18 to $21, South Beach $80, Miami International $72.", "https://www.broward.org/Airport/Passengers/Transportation"),
      way("Broward County Transit", "Route 1 serves the airport, stopping at the Rental Car Center, Stop G.", "https://www.broward.org/Airport/Passengers/Transportation"),
      way("Tri-Rail and Brightline", "Free shuttles run from GTA-1, GTA-2 and GTA-3 to the airport Tri-Rail station in Dania Beach. A Brightline connector shuttle runs daily from 7 AM to 8 PM from the same stops.", "https://www.broward.org/Airport/Passengers/Transportation"),
    ]),
    car: "fll-airport-rentcars",
    rides: Object.freeze([
      { offer: "fll-airport-kiwitaxi", provider: "kiwitaxi", kind: "fixed" },
      { offer: "fll-airport-welcomepickups", provider: "welcomepickups", kind: "compare" },
    ]),
    towns: Object.freeze([{ label: "Things to do in Miami", href: "/things-to-do/miami" }]),
  }),
  Object.freeze({
    code: "SRQ", slug: "sarasota-srq", name: "Sarasota Bradenton International Airport", short: "Sarasota Bradenton",
    city: "Sarasota", lat: 27.3954, lng: -82.5544,
    serves: "Sarasota, Bradenton, Lakewood Ranch and the barrier island beaches",
    photo: unsplash("photo-1575274257897-549d6f7d3acd", { alt: "A red lifeguard stand on the white sand of Siesta Key Beach in Sarasota", credit: "Tony Williams", page: "https://unsplash.com/photos/red-wooden-life-saver-house-0iIQfE6QoPg" }),
    rental: Object.freeze({
      summary: "Rental counters are in the baggage claim area. The covered rental car lot is a short walk from the terminal.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National", "Payless", "Sixt", "Thrifty"],
      source: "https://flysrq.com/car-rentals",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "The pickup zone is at the far west end of the ticket wing, in the Ground Transportation area.", "https://flysrq.com/ground-transportation"),
      way("Taxi", "Call ahead and meet the car in the second lane of the Ground Transportation area. A taxi starter near the exit door can help.", "https://flysrq.com/ground-transportation"),
      way("Breeze and MCAT buses", "Sarasota County's Breeze Transit and Manatee County's MCAT both serve the airport, with stops in downtown Sarasota and downtown Bradenton.", "https://flysrq.com/ground-transportation"),
    ]),
    car: "sarasota-airport-rentcars",
    rides: Object.freeze([{ offer: "srq-airport-welcomepickups", provider: "welcomepickups", kind: "compare" }]),
    towns: Object.freeze([
      { label: "Things to do in Sarasota", href: "/things-to-do/sarasota" },
      { label: "Siesta Key", href: "/florida/siesta-key" },
      { label: "Bradenton", href: "/florida/bradenton" },
    ]),
  }),
  Object.freeze({
    code: "PIE", slug: "st-pete-clearwater-pie", name: "St. Pete-Clearwater International Airport", short: "St. Pete-Clearwater",
    city: "Clearwater", lat: 27.9102, lng: -82.6874,
    serves: "Clearwater, Clearwater Beach and St. Petersburg",
    photo: unsplash("photo-1706915029171-6038110d1b8d", { alt: "Aerial view of Coachman Park and the causeway out to Clearwater Beach", credit: "Anita Denunzio", page: "https://unsplash.com/photos/an-aerial-view-of-a-harbor-with-a-bridge-in-the-background-ydDteeVU47E" }),
    rental: Object.freeze({
      summary: "Rental counters are in Bag Claim. Some companies serve customers from the rental car lot instead of a counter.",
      companies: ["Alamo", "Avis", "Budget", "Enterprise", "National"],
      source: "https://fly2pie.com/ground-transportation/rental-cars",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Pickup is in front of the terminal at Arrivals.", "https://fly2pie.com/parking-and-transportation/transportation-services/"),
      way("Taxi", "United Taxi and Yellow Cab wait outside Baggage Claim in the Ground Transportation lot.", "https://fly2pie.com/parking-and-transportation/transportation-services/"),
      way("PSTA Grouper Airport Express", "Low cost, on demand rides between the airport and anywhere on Clearwater Beach, booked through PSTA.", "https://fly2pie.com/parking-and-transportation/transportation-services/"),
    ]),
    car: "pie-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([{ label: "Things to do in Clearwater", href: "/things-to-do/clearwater" }, { label: "Things to do in St. Petersburg", href: "/things-to-do/st-petersburg" }]),
  }),
  Object.freeze({
    code: "RSW", slug: "fort-myers-rsw", name: "Southwest Florida International Airport", short: "Southwest Florida International",
    city: "Fort Myers", lat: 26.5362, lng: -81.7552,
    serves: "Fort Myers, Fort Myers Beach, Sanibel and Naples",
    photo: unsplash("photo-1667869373278-4cb33c25ee4f", { alt: "Sunset over the Gulf on Fort Myers Beach", credit: "Susi Kleiman", page: "https://unsplash.com/photos/a-beach-with-people-and-a-body-of-water-with-a-sunset-bddQvl2_tOE" }),
    rental: Object.freeze({
      summary: "The rental car center is on the ground level of the parking garage. Walk out of baggage claim and cross the street. Fox has no airport counter and runs a shuttle to its own lot.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National", "Payless", "Sixt", "Thrifty"],
      source: "https://www.flylcpa.com/ground-transportation/rental-cars/",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Pickups are on the arrivals level. Follow the rideshare signs.", "https://www.flylcpa.com/ground-transportation/ride-app-options/"),
      way("Taxi", "Walk up taxis charge zone fares. Booked pickups wait on the lower level outside Bag Claim in the garage, across from Doors 2 and 5.", "https://www.flylcpa.com/ground-transportation/"),
      way("LeeTran bus", "The stop is on the lower level of the garage, at Crosswalks 2 and 5. Route 50 serves the airport.", "https://www.flylcpa.com/ground-transportation/"),
    ]),
    car: "rsw-airport-rentcars",
    rides: Object.freeze([{ offer: "rsw-airport-welcomepickups", provider: "welcomepickups", kind: "compare" }]),
    towns: Object.freeze([{ label: "Things to do in Fort Myers", href: "/things-to-do/fort-myers" }, { label: "Things to do in Naples", href: "/things-to-do/naples" }]),
  }),
  Object.freeze({
    code: "JAX", slug: "jacksonville-jax", name: "Jacksonville International Airport", short: "Jacksonville International",
    city: "Jacksonville", lat: 30.4941, lng: -81.6879,
    serves: "Jacksonville, the Beaches and St. Augustine",
    photo: unsplash("photo-1602725159577-73d77e7583b0", { alt: "The Main Street Bridge over the St. Johns River and downtown Jacksonville at sunset", credit: "Trevor Neely", page: "https://unsplash.com/photos/bridge-over-river-near-city-buildings-during-daytime--vj4XtDTxYc" }),
    rental: Object.freeze({
      summary: "Rental counters are on the lower level next to baggage claim, and the cars are a short walk across the street. No shuttle needed. Returns go to the ground floor of the garage next door.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National", "Sixt", "Thrifty"],
      source: "https://www.flyjacksonville.com/content.aspx?id=13",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Look for the App-Based Rides signs on the lower arrival curb, at Poles 1 and 2.", "https://www.flyjacksonville.com/content.aspx?id=13"),
      way("Taxi", "Taxi, limo and shared ride booths are on the lower level outside baggage claim. No booking needed when you land.", "https://www.flyjacksonville.com/content.aspx?id=13"),
      way("JTA bus", "JTA Route 1, North Main, serves the airport and runs to the LaVilla transit center downtown.", "https://jtafla.com/media/erwglxt3/route-1-january-2025.pdf"),
    ]),
    car: "jax-airport-rentcars",
    rides: Object.freeze([{ offer: "jax-airport-kiwitaxi", provider: "kiwitaxi", kind: "fixed" }]),
    towns: Object.freeze([{ label: "Things to do in Jacksonville", href: "/things-to-do/jacksonville" }, { label: "St. Augustine Lighthouse with kids", href: "/guides/st-augustine-lighthouse-with-kids" }]),
  }),
  Object.freeze({
    code: "PBI", slug: "west-palm-beach", name: "President Donald J. Trump International Airport", short: "Palm Beach's airport",
    codeNote: "Palm Beach International was renamed President Donald J. Trump International Airport in 2026, and the airport's own site now uses the code DJT. Many booking sites, including the rental search below, still list it as PBI.",
    city: "West Palm Beach", lat: 26.6832, lng: -80.0956,
    serves: "West Palm Beach, Palm Beach and the Palm Beaches",
    photo: unsplash("photo-1584677488802-c080664c7c45", { alt: "The West Palm Beach skyline across the water on a sunny day", credit: "Richard Sagredo", page: "https://unsplash.com/photos/red-roses-near-body-of-water-and-city-buildings-during-daytime-ZwM0FtQ3zeY" }),
    rental: Object.freeze({
      summary: "Car rental counters are in Baggage Claim on Level 1 of the terminal. The airport names Budget, Enterprise, Hertz and more.",
      companies: ["Budget", "Enterprise", "Hertz"],
      source: "https://flydjt.org/ground/car-rental/",
    }),
    ways: Object.freeze([
      way("Ride apps", "Pickups are on the outer curb of Level 3.", "https://flydjt.org/ground/taxis/"),
      way("Taxi", "On demand at the Ground Transportation desk, west end of Level 1. No booking needed when you land.", "https://flydjt.org/ground/taxis/"),
      way("Palm Tran bus", "The stop is on the outer curb of Level 1.", "https://flydjt.org/ground/public-transportation/"),
      way("Tri-Rail", "Tri-Rail runs from the West Palm Beach station at 203 South Tamarind Avenue.", "https://flydjt.org/ground/public-transportation/"),
    ]),
    car: "pbi-airport-rentcars",
    rides: Object.freeze([
      { offer: "pbi-airport-kiwitaxi", provider: "kiwitaxi", kind: "fixed" },
      { offer: "pbi-airport-welcomepickups", provider: "welcomepickups", kind: "compare" },
    ]),
    towns: Object.freeze([]),
  }),
  Object.freeze({
    code: "SFB", slug: "orlando-sanford-sfb", name: "Orlando Sanford International Airport", short: "Orlando Sanford",
    city: "Sanford", lat: 28.7776, lng: -81.2375,
    serves: "Sanford, Lake Mary and north Orlando",
    photo: unsplash("photo-1635778467979-c34adc454b88", { alt: "A palm tree by the lakefront in Sanford at dusk", credit: "Mick Haupt", page: "https://unsplash.com/photos/a-palm-tree-in-front-of-a-body-of-water-AsF5qIeXIAk", position: "50% 60%" }),
    rental: Object.freeze({
      summary: "The airport lists seven rental companies on site. Florida Van Rentals is off site and runs a shuttle.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National"],
      source: "https://flysfb.com/parking-transportation/rental-cars/",
    }),
    ways: Object.freeze([
      way("Ride apps", "Pickup zones are across the street from Baggage Claim areas 1 to 3.", "https://flysfb.com/taxis-shuttles-rides/"),
      way("Taxi", "Yellow Cab Company of Orlando serves the airport.", "https://flysfb.com/taxis-shuttles-rides/"),
    ]),
    car: "sfb-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([{ label: "Things to do in Orlando", href: "/things-to-do/orlando" }]),
  }),
  Object.freeze({
    code: "EYW", slug: "key-west-eyw", name: "Key West International Airport", short: "Key West International",
    city: "Key West", lat: 24.5561, lng: -81.7596,
    serves: "Key West and the Lower Keys",
    photo: unsplash("photo-1696175204668-63d770ef0b9a", { alt: "Surfboards resting on a sunny beach in Key West", credit: "Thomas Besseling", page: "https://unsplash.com/photos/a-couple-of-surfboards-sitting-on-top-of-a-sandy-beach-msLbwl2vm4k" }),
    rental: Object.freeze({
      summary: "Rental car desks are by the ground level baggage claim exit, next to the taxi line.",
      companies: [],
      source: "https://eyw.com/taxi",
    }),
    ways: Object.freeze([
      way("Taxi", "Taxis wait outside baggage claim on the ground level; exit and turn left. Shared rides cost a flat amount per person by zone ($7 to $9), and a single rider pays the meter.", "https://eyw.com/taxi"),
    ]),
    car: "eyw-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([]),
  }),
  Object.freeze({
    code: "PNS", slug: "pensacola-pns", name: "Pensacola International Airport", short: "Pensacola International",
    city: "Pensacola", lat: 30.4734, lng: -87.1866,
    serves: "Pensacola, Pensacola Beach and Perdido Key",
    photo: unsplash("photo-1645153453193-10e1b308bf7f", { alt: "The beach ball water tower at Pensacola Beach under a blue sky", credit: "Joshua Burdick", page: "https://unsplash.com/photos/a-large-orange-and-white-beach-ball-sitting-on-top-of-a-white-pole-SVLFuLrdUZo" }),
    rental: Object.freeze({
      summary: "Rental counters are on the first level of the terminal at Baggage Claim. To return a car, follow the green line from the airport entrance to the first level of the garage.",
      companies: ["Alamo", "American", "Avis", "Budget", "Enterprise", "Guardian", "Hertz", "National", "Thrifty", "Turo"],
      source: "https://flypensacola.com/go/ground-transportation/",
    }),
    ways: Object.freeze([
      way("Taxi", "City set rates. The airport lists an $11 minimum fare plus a $2.50 airport pickup fee.", "https://flypensacola.com/go/ground-transportation/"),
    ]),
    car: "pns-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([]),
  }),
  Object.freeze({
    code: "ECP", slug: "panama-city-beach-ecp", name: "Northwest Florida Beaches International Airport", short: "Northwest Florida Beaches",
    city: "Panama City Beach", lat: 30.3571, lng: -85.7956,
    serves: "Panama City Beach, 30A and Destin",
    photo: unsplash("photo-1787246118354-e1a11ab2340f", { alt: "A sandy path with a wooden fence leading to blue water at Panama City Beach", credit: "Michael Monahan", page: "https://unsplash.com/photos/sandy-beach-path-with-wooden-fence-6idW8XGY8zU" }),
    rental: Object.freeze({
      summary: "The airport lists its rental companies with their phone numbers on its ground transportation page. Check with the company for where to pick up the car.",
      companies: ["Alamo", "Avis", "Budget", "Dollar", "Enterprise", "Hertz", "National", "Thrifty"],
      source: "https://www.iflybeaches.com/airport-info/ground-transportation",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "The pickup area is across the street, near the entrance to the covered parking lot outside the main entrance.", "https://www.iflybeaches.com/airport-info/ground-transportation"),
      way("Taxi and shuttle", "The airport lists its permitted taxi, shuttle and limo companies with phone numbers.", "https://www.iflybeaches.com/airport-info/ground-transportation"),
    ]),
    car: "ecp-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([]),
  }),
  Object.freeze({
    code: "TLH", slug: "tallahassee-tlh", name: "Tallahassee International Airport", short: "Tallahassee International",
    city: "Tallahassee", lat: 30.3965, lng: -84.3503,
    serves: "Tallahassee and the Big Bend",
    photo: unsplash("photo-1745610976614-bf51adc509a7", { alt: "The historic Florida Capitol in Tallahassee with the newer Capitol tower behind it", credit: "Mick Haupt", page: "https://unsplash.com/photos/floridas-state-capitol-building-stands-tall-and-proud-Cidfg4k5NxM" }),
    rental: Object.freeze({
      summary: "Rental car companies are inside the airport.",
      companies: ["Alamo", "Avis", "Budget", "Enterprise", "Hertz", "National"],
      source: "https://www.talgov.com/airport/ground",
    }),
    ways: Object.freeze([
      way("Uber and Lyft", "Both are permitted to pick up at the airport.", "https://www.talgov.com/airport/ground"),
      way("Flat rate car service", "The airport lists five permitted flat rate providers.", "https://www.talgov.com/airport/ground"),
    ]),
    car: "tlh-airport-rentcars",
    rides: Object.freeze([]),
    towns: Object.freeze([]),
  }),
]);

// The airports most visitors fly into, in the order the statewide box offers them.
export const MAIN_AIRPORT_CODES = Object.freeze(["MCO", "TPA", "MIA", "FLL"]);

export function airportBySlug(slug) {
  return AIRPORTS.find((a) => a.slug === String(slug || "")) || null;
}

export function airportByCode(code) {
  return AIRPORTS.find((a) => a.code === String(code || "").toUpperCase()) || null;
}

export function airportPath(a) {
  return "/airports/" + a.slug;
}

function miles(aLat, aLng, bLat, bLng) {
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat), dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The airports a visitor to a point would most likely fly into: every airport
 * within `withinMiles`, nearest first, at most `max`. Straight line distance
 * only picks WHICH airports to offer; no distance or drive time is shown.
 */
export function nearestAirports(lat, lng, { max = 2, withinMiles = 100 } = {}) {
  const la = Number(lat), ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180 || (la === 0 && ln === 0)) return [];
  return AIRPORTS
    .map((a) => ({ a, d: miles(la, ln, a.lat, a.lng) }))
    .filter((x) => x.d <= withinMiles)
    .sort((x, y) => x.d - y.d)
    .slice(0, max)
    .map((x) => x.a);
}

const SURFACE = /^[a-z0-9_]{3,40}$/;

/** Our own redirect for an airport offer. Never a partner URL. */
export function airportGoHref(provider, offerId, surface, code) {
  const s = SURFACE.test(String(surface || "")) ? surface : "airport_page";
  const q = new URLSearchParams({ provider, offer: offerId, surface: s });
  if (code) q.set("content", "airport_" + String(code).toLowerCase());
  return "/api/commerce/go?" + q.toString();
}

/** Button words for a ride offer. `compare` pages show several ride options. */
export function rideLabel(ride) {
  if (ride.provider === "kiwitaxi") return { brand: "Kiwitaxi", title: "Fixed price airport ride", button: "Book a fixed price ride" };
  if (ride.kind === "compare") return { brand: "Welcome Pickups", title: "Airport pickup with a driver", button: "See airport pickup options" };
  return { brand: "Welcome Pickups", title: "Meet and greet airport pickup", button: "Book an airport pickup" };
}

/** Every partner offer id the airport surfaces use (guards read this). */
export function airportOfferIds() {
  return AIRPORTS.flatMap((a) => [a.car, ...a.rides.map((r) => r.offer)]).filter(Boolean);
}
