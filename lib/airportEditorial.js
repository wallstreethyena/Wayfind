// Editorial picks, not inventory or live availability. Keep menu evidence
// tied to the airport location. A listed drink style is not a draft guarantee.
const tpa = "https://www.tampaairport.com/";
const pick = (zone, name, order, why, source, menu) => ({ zone, name, order, why, source, menu });
export const AIRPORT_EDITORIAL_CHECKED_ON = "2026-12-18";

const tampa = {
  tip: "Check your boarding pass first. Tampa has one Main Terminal and four separate airside checkpoints. Pick food in your own Airside instead of planning a shuttle detour.",
  dining: [
    pick("Main Terminal · Level 3 · Before security", "P.F. Chang’s", "Vegetable lettuce wraps + tea", "Our pick if you’re meeting someone who isn’t flying. If it’s just you and boarding is close, clear security first.", tpa+"explore/dine/pf-changs-main-terminal-level-3-transfer-level"),
    pick("Airside A · Near A9 · After security", "Ducky’s", "Grouper sandwich + ask for a light local beer", "Key West tartar sauce and slaw make this more interesting than another airport burger. Ask what is on tap rather than counting on a specific beer.", tpa+"explore/dine/duckys-airside-a", "https://www.ubereats.com/store/duckys-sports-lounge-tpa-airside-a/FBIqot7kUYWeQHRjrAkx0Q?diningMode=PICKUP"),
    pick("Airside A · Near A12 · After security", "Burger 21", "Burger + craft beer", "Pick this over a sit-down meal if you want counter service. If boarding is close, confirm the wait or just grab a snack.", tpa+"explore/dine/burger-21-airside-a"),
    pick("Airside A · Near A12 · After security", "Starbucks Reserve", "Coffee + a pastry", "The quick fallback if you can see the line and boarding is close. Skip a sit-down order if they’ve started boarding.", tpa+"explore/dine/starbucks-airside-a"),
    pick("Airside C · Near C34 · After security", "Ulele", "Grilled oysters + a crisp beer", "My pick for a Florida dish. The char from the grill is the reason to order the oysters rather than a generic appetizer.", tpa+"explore/dine/ulele-airside-c", "https://www.ubereats.com/store/ulele-tpa-airside-c/Fl_Qj9LFWYulMS7DxjDssA?diningMode=PICKUP"),
    pick("Airside C · Near C43 · After security", "Cigar City Brewing", "Yuca fries + a local craft beer", "A snack and a drink rather than committing to a whole meal. Ask the bar for a lighter pour if you want something crisp.", tpa+"explore/dine/cigar-city-brewing-airside-c"),
    pick("Airside E · Near E68 · After security", "Columbia Café", "Original Cuban sandwich + ask for sangria", "The Tampa pick here is the Cuban. The airport café also offers it to go. Ask what’s available at this location before counting on sangria.", tpa+"explore/dine/columbia-cafe-airside-e", "https://www.columbiarestaurant.com/columbia-cafe-at-tampa-airport"),
    pick("Airside F · Near F85 · After security", "Liquid Provisions", "Shrimp cocktail + ask for a dry white wine", "A lighter sit-down option. If you're closer to F88, Cigar City Taproom is the pick for local beer and small plates.", tpa+"explore/dine/liquid-provisions-airside-f"),
  ],
  hotels: [
    { name:"Tampa Airport Marriott", fit:"Earliest flight or late arrival", detail:"Inside the Main Terminal, accessible from Level 3. The best choice when you want to skip a hotel shuttle. Day-use rooms may be offered, but confirm before relying on one.", source:"https://www.marriott.com/en-us/hotels/tpaap-tampa-airport-marriott/overview/" },
    { name:"Hampton Inn & Suites Tampa Airport Avion Park Westshore", fit:"Breakfast and an airport shuttle", detail:"Hot breakfast and a complimentary airport shuttle. Ask about your exact departure time, especially before breakfast or very early in the morning.", source:"https://www.hilton.com/en/hotels/tpaashx-hampton-suites-tampa-airport-avion-park-westshore/hotel-info/" },
    { name:"Grand Hyatt Tampa Bay", fit:"Waterfront stay with time to enjoy it", detail:"Choose this for the setting, not just a bed by the airport. Hyatt lists a 6 a.m. to 11 p.m. airport shuttle as a destination-fee amenity. Confirm hours and total price for your dates.", source:"https://www.hyatt.com/grand-hyatt/en-US/tparw-grand-hyatt-tampa-bay/faqs" },
  ],
  flightNote: { detail:"Flying Breeze? Use Red for check-in and checked bags, then follow your boarding pass to Airside A. The Rental Car Center’s remote bag check does not currently list Breeze.", source:tpa+"airlines", bagSource:tpa+"explore/shop/remote-bag-check-rental-car-center" },
  rentalDecision: "Compare the total, not just the day rate: airport fees, any toll plan, fuel, extra drivers and the return location. If you’re only going downtown or to the cruise terminal, compare a direct ride before renting. If you do rent, follow SkyConnect to the Rental Car Center; check the exact counter hours and allow more time overnight.",
  friction: [
    {
      title:"Don’t count on going to another Airside for a meal",
      fix:"Each Airside has a separate checkpoint. Stick to your departure Airside, especially on a connection. Check the airport map and leave enough time to clear TSA if you exit.",
      source:tpa+"news/tips-dealing-long-layovers-tpa",
      reports:["https://www.reddit.com/r/StPetersburgFL/comments/145m22t","https://www.reddit.com/r/delta/comments/1ia692u","https://www.reddit.com/r/AlaskaAirlines/comments/1va9vxz/"],
    },
    {
      title:"Priority Pass won’t get you into a Tampa lounge",
      fix:"Priority Pass’s U.S. directory does not list TPA. Don’t follow old airport restaurant-credit posts; confirm your card’s current benefits in its app before changing Airsides.",
      source:"https://www.prioritypass.com/en-GB/lounges/united-states-of-america",
      reports:["https://www.reddit.com/r/PriorityPass/comments/1izwc9e","https://www.reddit.com/r/AmexPlatinum/comments/1vl2hmk/"],
    },
    {
      title:"Make sure your driver knows the right curb",
      fix:"For a friend picking you up, agree on Red or Blue and use regular Arrivals if you need baggage claim. For rideshare, collect your bags first, follow the pickup pin in your app, and text the signed curb to your driver. Don’t assume it’s the baggage-claim curb.",
      source:tpa+"arriving-passenger-guide",
      reports:["https://www.reddit.com/r/lyftdrivers/comments/199jmvy","https://www.tripadvisor.com/ShowTopic-g34678-i156-k15482203-Tampa_Airport_Transportation_to_St_Petersburg-Tampa_Florida.html"],
    },
  ],
  experience:{ name:"The Florida Aquarium", when:"Once you’re in Tampa, not on a short layover", detail:"Compare general admission for your date. Parking and optional experiences are separate.", provider:"tiqets", offer:"tampa-deal-florida-aquarium", source:"https://www.flaquarium.org/visit/" },
};

const dining = {
  MCO:[pick("Terminal C · Near C241 · After security","Wine Bar George","Cheese and charcuterie + ask for a dry sparkling wine","A good sit-down choice if you're flying from C. Don't cross from another terminal just for it.","https://winebargeorge.com/mco"),pick("Airside 1 · Gates 1–29 · After security","4 Rivers Smokehouse","Smoked brisket sandwich + sweet tea","A filling Florida barbecue option if you’re leaving from Gates 1–29 rather than Terminal C.","https://www.4rsmokehouse.com/locations/orlando-airport","https://www.4rsmokehouse.com/menu/")],
  MIA:[pick("North Terminal · Near D20 · After security","Café Versailles","Pastelito + Cuban espresso","Pick this for a quick taste of Miami before boarding, not a full sit-down meal.","https://globalmia.com/"),pick("Central Terminal E · Level 2 · Before security","Air Margaritaville","Coconut shrimp + a house margarita","A sit-down choice if you’re meeting someone before security or staying at the airport hotel.","https://www.miahotel.com/amp/things-to-do")],
  FLL:[pick("Terminal 1 · Near B2 · After security","Sergio’s","Croquetas + cortadito","A Cuban coffee and snack when you have time to stop but not enough time for a meal.","https://www.sergios.com/location/sergios-restaurant-ft-lauderdale-airport-cafe/","https://www.sergios.com/menu/bakery-coffee-drinks-cafe/")],
  JAX:[pick("Concourse A · After security","Angie’s Subs","Peruvian sub + sweet tea","Pick this over a sit-down meal if you want a Jacksonville favorite you can take to the gate.","https://www.angiessubs.net/locations"),pick("Main Terminal · Before security","Southern Grounds","Avocado toast + coffee","A quick breakfast before TSA. The same local café has a branch past TSA near A4.","https://www.southerngrounds.com/locations-1/jax-airport-main-terminal")],
  RSW:[pick("Concourse D · After security","Fort Myers Brewing","Burger + ask for the On Time Lager","A local beer made for the airport. Ask whether it's pouring before ordering.","https://www.flylcpa.com/dine-shop-relax/","https://fortmyers.org/blog/fort-myers-brewing-lands-at-rsw/")],
  SFB:[pick("Level 2 · Gates 10–11 · After security","Zaza","Cuban sandwich + café cubano","A full sandwich if you missed lunch; get just the coffee if boarding is close.","https://flysfb.com/inside-sfb/dining/")],
  SRQ:[pick("Concourse B · Across from B6 · After security","Mattison’s City Grille","Fish and chips + Coconut Mojito","A cold mint-and-lime drink offsets the fried fish. Check your concourse first.","https://flysrq.com/dining","https://mattisons.com/city-grille-locations/srq-airport/")],
  PNS:[pick("Before or after security","Einstein Bros. Bagels","Bagel + coffee","The easy breakfast choice. For a sit-down meal and cocktail, check Beach House after security.","https://www.flypensacola.com/dining-shopping")],
  EYW:[pick("Near Gate 4 · After security","Maestro Della Pizza and Starbucks","Pizza slice + coffee","A low-commitment option for a quick departure. With more time, Conch Flyer is the sit-down choice near Gates 7–8.","https://eyw.com/airport-restaurants-bars-shopping")],
  ECP:[pick("Level 2 · Concourse · After security","Beach Time Grill or Grayton Beer Landing Strip","Grab a bite at Beach Time Grill or ask Grayton what's pouring","The airport doesn’t publish exact dishes or live taps. Emerald Coast Pub is an option on Level 1 before security.","https://www.iflybeaches.com/airport-info/facilities-services")],
  TLH:[pick("After security","Live Oak Grille or Dunkin’","Hot meal at Live Oak Grille, or a coffee and donut from Dunkin’","Choose the counter if your gate is calling. Coastal Way Café is the pre-security option.","https://members.talgov.com/airport/shop-dine")],
  PBI:[pick("Concourse C · After security","Coastal Cask","Ask about the bourbon and today’s small plates","Palm Beach now uses DJT; some booking tools still say PBI. The airport confirms the bar, but exact dishes aren’t verified.","https://flydjt.org/construction-projects/coming-soon-to-the-airport/")],
  PIE:[pick("Gates 2–6 · After security","3 Daughters Brewing","Cubano + La Paloma (or the zero-proof Paloma)","Check your gate first. If you’re leaving from Gates 7–11, use that area’s food options instead.","https://fly2pie.com/at-the-airport/faqs/","https://3dbrewing.com/locations/pie-airport/menu/")],
};
const issue = (title, fix, source, ...reports) => ({title,fix,source,reports});
const friction = {
  MCO:[
    issue("Terminal C isn’t a shortcut to another lounge", "The transfer between C and A/B is outside security. From C, use the Level 4 bridge toward Terminal Link or the Level 1 shuttle, then allow time to clear security for the next gate.", "https://www.flymco.com/connect-transfer/domestic-connections/","https://www.reddit.com/r/orlando/comments/10u6f0w","https://www.reddit.com/r/orlando/comments/1it68g7"),
    issue("Choose a toll plan before you leave the rental lot", "If you pick up and return at MCO, compare Visitor Toll Pass with your rental company’s fees. For the airport pass, use the app and register the car before driving, decline the rental toll program, and return the pass at MCO. It saves program fees, not the tolls themselves.", "https://www.flymco.com/frequently-asked-questions/faq-ground-transportation/","https://www.reddit.com/r/florida/comments/1icoiyy","https://www.reddit.com/r/WaltDisneyWorld/comments/18esx13/"),
  ],
  MIA:[
    issue("A through-tagged bag may still need to be collected", "If Miami is your first U.S. entry on an international connection, normally collect your checked bags for Customs and follow your airline’s recheck instructions. Follow airline and CBP directions for preclearance or special baggage handling.", "https://www.miami-airport.com/international-travel-arrivals.asp","https://www.reddit.com/r/americanairlines/comments/1n63vjl","https://www.reddit.com/r/americanairlines/comments/1qwayus"),
    issue("Skytrain and MIA Mover do different jobs", "Skytrain runs within Concourse D. The MIA Mover from Level 3 between the garages goes to the rental car center. Follow the terminal signs rather than assuming either train goes to every gate.", "https://www.miami-airport.com/getting-around-mia.asp","https://www.reddit.com/r/Miami/comments/18o5hex","https://www.reddit.com/r/americanairlines/comments/15ix4ja"),
  ],
  FLL:[
    issue("Your rideshare may be across from the terminal", "Current airport instructions list Terminal 1 Zone Z, Terminal 2 GTA-2, and the Palm Garage south side at ground level for Terminals 3 and 4. Follow the signed zone and your app’s pickup pin.", "https://www.broward.org/Airport/Passengers/Transportation","https://www.reddit.com/r/fortlauderdale/comments/1j7ubsc","https://www.reddit.com/r/fortlauderdale/comments/1rt1y0w"),
  ],
  SFB:[
    issue("Sanford and Orlando International aren’t the same airport", "Use SFB and 1200 Red Cleveland Boulevard in Sanford for this airport. Match the three-letter code when booking flights, cars and rides. If your pass says MCO, use that airport’s terminal-specific directions instead.", "https://flysfb.com/assistance/contact-sfb/","https://www.themeanderthals.com/oh-that-orlando-international-airport/","https://www.yahoo.com/news/name-confusion-fight-between-orlando-174400893.html"),
  ],
  RSW:[
    issue("A cheap rental rate doesn’t tell you where the car is", "Check the actual company and pickup address. On-airport rentals are across the street from baggage claim. Fox is off airport and uses a shuttle from the lower garage’s east end.", "https://www.flylcpa.com/ground-transportation/rental-cars/","https://www.reddit.com/r/SWFL/comments/1h5ee65","https://www.tripadvisor.com/ShowTopic-g34230-i538-k13147472-Thrifty_car_rental_at_RSW-Fort_Myers_Florida.html"),
  ],
  JAX:[
    issue("Economy parking means a shuttle", "Economy is listed at $10 per day, credit card only. Daily Surface is $16 per day and walkable. If you have kids, bulky bags or little time, the extra $6 can be worth skipping the shuttle. Check lot status before driving.", "https://www.flyjacksonville.com/Parking.aspx","https://www.reddit.com/r/jacksonville/comments/11z1ory","https://www.reddit.com/r/jacksonville/comments/1o4qmfc"),
  ],
};
const hotel = (name,fit,detail,source) => [{name,fit,detail,source}];
const hotels = {
  MCO:hotel("Hyatt Regency Orlando International Airport","Skip the shuttle for a Main Terminal flight","Inside the Main Terminal between A and B, on Level 4. This is not a Terminal C hotel.","https://www.hyatt.com/hyatt-regency/en-US/orlan-hyatt-regency-orlando-international-airport/faqs"),
  MIA:hotel("Miami International Airport Hotel","Stay inside the terminal","Concourse E departures, Level 2 at Door 11. Pick it if you want to roll your bag to ticketing rather than wait for a road shuttle.","https://www.miahotel.com/faqs"),
  FLL:hotel("Fairfield Inn & Suites Fort Lauderdale Airport & Cruise Port","Hotel with airport pickup and breakfast","Marriott lists a complimentary 24-hour FLL shuttle on request and hot breakfast. Cruise-port transport is separate.","https://www.marriott.com/en-us/hotels/fllad-fairfield-inn-and-suites-fort-lauderdale-airport-and-cruise-port/overview/"),
  JAX:hotel("DoubleTree by Hilton Jacksonville Airport","Early departure","Adjacent to the airport; Hilton lists a complimentary 24-hour JAX shuttle. Confirm your pickup point.","https://www.hilton.com/en/hotels/jaxardt-doubletree-jacksonville-airport/"),
  RSW:hotel("Homewood Suites Fort Myers Airport/FGCU","Breakfast and an airport pickup","Just off I-75. Hilton lists hot breakfast and a complimentary RSW shuttle on request; check timing for your flight.","https://www.hilton.com/en/hotels/fmyarhw-homewood-suites-fort-myers-airport-fgcu/hotel-info/"),
  PBI:hotel("Hampton Inn West Palm Beach Central Airport","Breakfast and airport shuttle","Off I-95, with hot breakfast and a complimentary airport shuttle listed by Hilton. Confirm where it picks up.","https://www.hilton.com/en/hotels/pbicahx-hampton-west-palm-beach-central-airport/hotel-info/"),
  SRQ:hotel("Hyatt Place Sarasota/Bradenton Airport","Early flight or a Ringling visit","Across from SRQ and close to The Ringling, with breakfast included. Confirm your transportation rather than assuming a walk to the terminal.","https://www.hyatt.com/hyatt-place/en-US/srqza-hyatt-place-sarasota-bradenton-airport"),
  PIE:hotel("SpringHill Suites St. Petersburg Clearwater","More room for families","All-suite hotel about a mile from PIE per Marriott, with hot breakfast. Marriott says there is no airport shuttle; arrange a ride.","https://www.marriott.com/en-us/hotels/tpace-springhill-suites-st-petersburg-clearwater/overview/"),
  SFB:hotel("Best Western Plus Sanford Airport/Lake Mary Hotel","Early Sanford flight","Breakfast is included and the property lists an airport shuttle. Call to reserve and make sure it runs for your flight.","https://www.bestwestern.com/en-us/book/hotel/sanford/best-western-plus-sanford-airport-lake-mary-hotel/10397"),
  PNS:hotel("Hyatt Place Pensacola Airport","Stay on airport property","Breakfast and a courtesy shuttle are listed; confirm shuttle hours and pickup.","https://www.hyatt.com/hyatt-place/en-US/pnszp-hyatt-place-pensacola-airport"),
  ECP:hotel("Hilton Garden Inn Panama City Airport","Early flight or late arrival","A hotel with on-site dining and an ECP shuttle. Hilton lists 4 a.m. to midnight; confirm for your travel day.","https://www.hilton.com/en/hotels/ecppcgi-hilton-garden-inn-panama-city-airport/hotel-info/"),
  EYW:hotel("Hampton Inn Key West","Airport shuttle and breakfast","Hilton lists an EYW shuttle from 8 a.m. to 10:30 p.m. and hot breakfast. Self-parking is paid, not included.","https://www.hilton.com/en/hotels/eywkkhx-hampton-key-west/hotel-info/"),
  TLH:hotel("Hampton Inn & Suites Tallahassee Capitol–University","Downtown or campus visit","Near FSU and FAMU, with hot breakfast. Hilton lists no TLH shuttle, so arrange a separate ride.","https://www.hilton.com/en/hotels/tlhtchx-hampton-suites-tallahassee-capitol-university/hotel-info/"),
};
export function airportDisplayCode(code) { return code === "PBI" ? "DJT" : code; }
export function airportEditorial(code) {
  if (code === "DJT") code = "PBI";
  return code === "TPA" ? tampa : Object.hasOwn(dining, code) ? { dining:dining[code], friction:friction[code], hotels:hotels[code] } : null;
}

// These airports aren't yet wired into the canonical airport page registry.
// Keep useful official planning links visible without claiming a full guide
// or fabricating a matching affiliate offer for a nearby airport.
export const ADDITIONAL_PASSENGER_AIRPORTS = [
  ["VPS","Destin–Fort Walton Beach","https://flyvps.com/dining-shops-more/","Emerald Coast Bar & Grill is on both sides of security. For a quick stop, the airport lists Dunkin’ on both sides."],
  ["PGD","Punta Gorda","https://www.flypgd.com/shops-dining/","Junction in the Bailey Terminal is the post-security choice for a made-to-order sandwich and a drink."],
  ["DAB","Daytona Beach","https://www.flydaytonafirst.com/airport-information/restaurants.stml","After security, grab a personal pizza at Sugar Mill Café and a drink at Junction Daytona Beach."],
  ["MLB","Melbourne Orlando","https://www.mlbair.com/travelers/amenities-services","After security, check The Tap Room around Gates 7–8 for a local brew, or Dunkin’ across from Gate 1 for coffee."],
  ["GNV","Gainesville","https://gra-gnv.com/flygainesville.com/services-and-amenities/food/","Alachua Grill is the post-security choice for a hot meal or grab-and-go. Check current hours before relying on it."],
  ["VRB","Vero Beach","https://www.verobeachairport.com/faq","C.J. Cannon’s is in the public terminal. Grouper fingers and orange juice are on its published menu.","https://cjcannonsrestaurant.com/menus/"],
  ["LAL","Lakeland Linder","https://www.flylakeland.com/lodging-and-dining","SORA Eatery is before security on Level 2. Try its K-Town BBQ Smash with a Pernicious IPA if available. After security, look for MarketplACE grab-and-go.","https://soraeatery.com/order"],
  ["APF","Naples","https://www.flynaples.com/airlines/","The North Road Terminal has a grab-and-go café; its exact menu and hours aren’t verified. Eat beforehand if you need a full meal."],
  ["FXE","Fort Lauderdale Executive","https://flights.jsx.com/en/flights-from-fort-lauderdale","Check the JSX private terminal address. This is not FLL; lounge coffee and tea are listed, not a full food court."],
  ["SUA","Stuart Witham Field","https://www.flytradewind.com/destination/stuart/","Check the Tradewind terminal instructions for your flight. Eat before arriving if you need a meal; the operator lists onboard snacks and drinks."],
  ["OPF","Miami–Opa Locka Executive","https://flights.jsx.com/en/flights-from-miami","This JSX terminal is not MIA. Lounge coffee and tea are listed; plan a meal before arriving."],
  ["DSI","Destin Executive · seasonal","https://flights.jsx.com/en/flights-from-destin","Check your travel dates and exact terminal with JSX. This airport is not VPS."]
];
