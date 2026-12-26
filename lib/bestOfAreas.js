// lib/bestOfAreas.js: the "Best of <area>" vacation pages (owner 2026-12-26:
// "a page about what is the absolute best about a particular city or area we
// cover ... in the same way we do it with the Christmas page ... for areas in
// Florida that we have coverage and are highly sought after for vacations").
//
// Pure data, no I/O. lib/bestOfHoliday.js turns it into the Christmas page's
// cards (app/components/HolidayPage.js) and app/best-of/[area]/page.js draws it.
//
// Rules every pick follows (locked by scripts/test-best-of-areas.mjs):
//   - A real place, picked from Wayfind's own researched guides. `why` says why
//     it made the list in one line, using only facts those guides verified.
//   - `photoRef` names a reviewed, licensed photo of that exact place in the
//     guide photo manifest (lib/guidePickPhotos.js). A pick whose photo is
//     missing is left off the page, never given a stand in.
//   - `go` is the card's button: "tickets" or "tours" (an honest Viator search
//     for `q`), "stay" (hotels near lat/lng, plus Vrbo homes where a verified
//     market covers it) or "place" (the place's own Wayfind page, `placeId`).
//     A beach is never sold as bookable (CLAUDE.md "Booking integrity").
//   - Options, not orders: several picks per category, in the editors' order.
//     Commission never orders anything.
//   - `free: true` only where the guide says the place costs nothing; `rainy:
//     true` only where the guide marks it fully indoors.

export const BEST_OF_PATH = "/best-of";
export const BEST_OF_SURFACE = "best_of_area";
export const BEST_OF_TOURS_SURFACE = "best_of_tours";
export const BEST_OF_STAY_SURFACE = "best_of_stay";
// The day these picks were last checked against their guides.
export const BEST_OF_CONTENT_UPDATED = "2026-12-26";

// The categories, in the order the Filters sheet lists them.
export const BEST_OF_TYPES = Object.freeze([
  { id: "parks", label: "Theme parks and big attractions" },
  { id: "beaches", label: "Beaches and sunsets" },
  { id: "sights", label: "Museums and landmarks" },
  { id: "outdoors", label: "Nature, springs and wildlife" },
  { id: "water", label: "Boats, kayaks and snorkeling" },
  { id: "food", label: "Food and drink" },
  { id: "nights", label: "Nights out" },
  { id: "events", label: "Coming up soon" },
]);

// The strip of quick choices under the title, each a reason to pick.
export const BEST_OF_TABS = Object.freeze([
  { id: "book", label: "Book ahead" },
  { id: "free", label: "Free" },
  { id: "rainy", label: "Rainy day" },
  { id: "soon", label: "On soon" },
]);

const guide = (slug, name) => Object.freeze({ kind: "guide", slug, name });
const P = (id, name, city, chip, type, photoRef, go, why, extra = {}) => Object.freeze({ id, name, city, chip, type, photoRef, go, why, ...extra });
const base = (id, name, lat, lng, why) => Object.freeze({ id, name, lat, lng, why });

const ORLANDO_GUIDE = "things-to-do-orlando-not-theme-parks";
const ORLANDO_SUMMER = "things-to-do-orlando-summer-2026";
const TAMPA_GUIDE = "things-to-do-in-tampa-florida";
const SARASOTA_GUIDE = "things-to-do-in-sarasota-florida";
const PINELLAS_GUIDE = "things-to-do-st-petersburg-clearwater-summer-2026";
const MIAMI_SUMMER = "things-to-do-miami-summer-2026";
const MIAMI_GUIDE = "things-to-do-in-miami-florida";
const KEY_WEST_GUIDE = "things-to-do-key-west-summer-2026";

export const BEST_OF_AREAS = Object.freeze([
  Object.freeze({
    id: "orlando",
    label: "Orlando",
    title: "The Best of Orlando: Parks, Springs, Food and Where to Stay",
    seoTitle: "Best of Orlando: Theme Parks, Springs and Tickets",
    description: "The best of Orlando in one place: Magic Kingdom and Epic Universe tickets, spring swims, airboats, rainy day picks, standout restaurants and stays.",
    summary: "The theme parks everyone comes for, plus the springs, gardens and dinners that make an Orlando trip feel like more than a ticket line. Pick what fits your days and book from the card.",
    eventCities: ["orlando", "kissimmee", "lake buena vista", "winter park", "bay lake", "celebration", "sanford", "winter garden", "altamonte springs", "oviedo"],
    landing: "orlando",
    guides: ["things-to-do-orlando-not-theme-parks", "orlando-restaurants", "orlando-in-the-rain", "best-restaurants-disney-springs", "gatorland-vs-wild-florida"],
    stayBases: [
      base("orlando", "Orlando", 28.5384, -81.3789, "Downtown, Winter Park and the attractions corridor"),
      base("kissimmee", "Kissimmee", 28.292, -81.4076, "Close to Disney with lots of vacation homes"),
      base("winter-garden", "Winter Garden", 28.5653, -81.5862, "A small downtown on the west side of Orlando"),
    ],
    picks: [
      P("magic-kingdom", "Magic Kingdom", "Lake Buena Vista", "Theme park", "parks", guide(ORLANDO_SUMMER, "Magic Kingdom's reopened classics"), "tickets",
        "Big Thunder Mountain and Buzz Lightyear's Space Ranger Spin came back with new scenes and live scoring. Rope drop Big Thunder.",
        { q: "Walt Disney World Magic Kingdom tickets", qCity: "Orlando" }),
      P("epic-universe", "Universal Epic Universe", "Orlando", "Theme park", "parks", guide(ORLANDO_SUMMER, "Universal Epic Universe"), "tickets",
        "Universal's newest park: Super Nintendo World, Isle of Berk, the Ministry of Magic, Dark Universe and Celestial Park.",
        { q: "Universal Epic Universe tickets", qCity: "Orlando" }),
      P("islands-of-adventure", "Universal Islands of Adventure", "Orlando", "Theme park", "parks", guide("universal-orlando-christmas-2026", "Universal Islands of Adventure"), "tickets",
        "Hogsmeade and Seuss Landing, two of the most loved lands at Universal, in one park.",
        { q: "Universal Islands of Adventure tickets", qCity: "Orlando" }),
      P("seaworld-orlando", "SeaWorld Orlando", "Orlando", "Theme park", "parks", guide("seaworld-orlando-christmas-celebration-2026", "Mako and Manta"), "tickets",
        "Mako is a hyper coaster with high speeds and deep dives, and Manta rides beside it. Both have a 54 inch height minimum.",
        { q: "SeaWorld Orlando tickets", qCity: "Orlando" }),
      P("kennedy-space-center", "Kennedy Space Center Visitor Complex", "Merritt Island", "Attraction", "sights", guide(ORLANDO_GUIDE, "Kennedy Space Center Visitor Complex"), "tickets",
        "Give it a full day: the space shuttle Atlantis, a Saturn V rocket and the bus to the Apollo/Saturn V Center.",
        { q: "Kennedy Space Center Visitor Complex tickets", qCity: "Orlando", rainy: true }),
      P("gatorland", "Gatorland", "Orlando", "Gator park", "outdoors", guide("gatorland-vs-wild-florida", "Gatorland: the classic park"), "tickets",
        "The Alligator Capital of the World since 1949: Gator Jumparoo, white leucistic gators and a zip line over the pens.",
        { q: "Gatorland tickets", qCity: "Orlando" }),
      P("wekiwa-springs", "Wekiwa Springs State Park", "Apopka", "Spring swim", "outdoors", guide(ORLANDO_GUIDE, "Swim at Wekiwa Springs"), "tours",
        "A 72 degree spring pool twenty minutes north of downtown, ringed by forest, with canoes and kayaks to rent.",
        { q: "Wekiwa Springs kayak", qCity: "Orlando" }),
      P("blue-spring", "Blue Spring State Park", "Orange City", "Manatees", "outdoors", guide(ORLANDO_GUIDE, "Blue Spring State Park in manatee season"), "tours",
        "From November through March, cold spells bring wild manatees into the warm spring run. Every day visitor needs a reservation.",
        { q: "Blue Spring State Park", qCity: "Orlando" }),
      P("bioluminescence-kayak", "Bioluminescence kayak tour", "Titusville", "Night paddle", "water", guide("bioluminescence-kayak-tour-space-coast", "A clear-kayak bioluminescence tour"), "tours",
        "A see-through kayak over the lagoon after dark, so the glow surrounds you. A night with little or no moon glows brightest.",
        { q: "bioluminescence kayak tour", qCity: "Titusville" }),
      P("winter-park-boat-tour", "Winter Park Scenic Boat Tour", "Winter Park", "Boat tour", "water", guide(ORLANDO_GUIDE, "Winter Park scenic boat tour"), "place",
        "A pontoon ride past lakeside homes and through narrow canals, two blocks from lunch on Park Avenue.",
        { placeId: "ChIJ4XkjoBtw54gRGiqFxtWvbM8" }),
      P("lake-eola", "Lake Eola and Thornton Park", "Orlando", "Park", "outdoors", guide(ORLANDO_GUIDE, "Lake Eola and Thornton Park"), "place",
        "The lake loop is free. Allow about an hour for the fountain and swans, or add the Sunday farmers market.",
        { placeId: "ChIJu3hNU-N654gR0x0I9_3iNvc", free: true }),
      P("leu-gardens", "Harry P. Leu Gardens", "Orlando", "Garden", "outdoors", guide(ORLANDO_GUIDE, "Harry P. Leu Gardens"), "place",
        "Fifty acres of camellias, roses and shaded lakefront paths, minutes from downtown.",
        { placeId: "ChIJCRCYGrx654gR3G9qoVbWlpY" }),
      P("sea-life-orlando", "SEA LIFE Orlando Aquarium", "Orlando", "Aquarium", "sights", guide("orlando-in-the-rain", "SEA LIFE Orlando Aquarium"), "tickets",
        "Stand inside a 360 degree ocean tunnel while rays pass overhead, at ICON Park on International Drive.",
        { q: "SEA LIFE Orlando Aquarium tickets", qCity: "Orlando", rainy: true }),
      P("orlando-science-center", "Orlando Science Center", "Orlando", "Museum", "sights", guide("orlando-in-the-rain", "Orlando Science Center"), "place",
        "Four floors in Loch Haven Park with its own parking garage, the best value for a long rainy day.",
        { placeId: "ChIJo2bql5B654gR_ITN9PGhBbU", rainy: true }),
      P("icon-park-wheel", "The Wheel at ICON Park", "Orlando", "Observation wheel", "nights", guide(ORLANDO_GUIDE, "ICON Park's wheel at night"), "tickets",
        "The 400 foot wheel earns its ticket after dark, when the parks corridor lights up.",
        { q: "The Wheel at ICON Park tickets", qCity: "Orlando" }),
      P("universal-citywalk", "Universal CityWalk", "Orlando", "Nightlife", "nights", guide("universal-orlando-christmas-2026", "Universal CityWalk"), "stay",
        "A dinner and club evening outside the Universal park gates.",
        { lat: 28.4743, lng: -81.4677 }),
      P("ottos-high-dive", "Otto's High Dive", "Orlando", "Restaurant", "food", guide("orlando-restaurants", "Otto’s High Dive"), "place",
        "In MICHELIN's 2026 affordable Florida selection: dinner and drinks in one lively stop away from the resort corridor.",
        { placeId: "ChIJOwkr93R754gRwukRdzlSJgM" }),
      P("the-boathouse", "The Boathouse", "Lake Buena Vista", "Restaurant", "food", guide("best-restaurants-disney-springs", "The Boathouse"), "place",
        "Steak and seafood on the water at Disney Springs. Ask for dock seating at sunset.",
        { placeId: "ChIJyWaYUYd_3YgR7gx9sx98KI0" }),
      P("gideons-bakehouse", "Gideon's Bakehouse", "Lake Buena Vista", "Bakery", "food", guide("best-restaurants-disney-springs", "Gideon's Bakehouse"), "place",
        "The half pound cookies with the cult line. The virtual queue opens in the morning and fills fast.",
        { placeId: "ChIJPd6UAfJ_3YgRP-V0GS5jS8I" }),
    ],
    faq: [
      { q: "What is there to do in Orlando besides theme parks?", a: "Swim at Wekiwa Springs, see wild manatees at Blue Spring State Park from November through March, take the Winter Park Scenic Boat Tour, walk Lake Eola for free, or spend a day at Kennedy Space Center." },
      { q: "What should we do in Orlando on a rainy day?", a: "Kennedy Space Center, SEA LIFE Orlando's ocean tunnel and the four floors of the Orlando Science Center all keep you indoors." },
      { q: "When can you see manatees near Orlando?", a: "At Blue Spring State Park in Orange City, from November through March, when cold spells bring wild manatees into the warm spring run. Every day visitor needs a reservation." },
    ],
  }),

  Object.freeze({
    id: "tampa",
    label: "Tampa",
    title: "The Best of Tampa: Busch Gardens, Ybor City, the Riverwalk and More",
    seoTitle: "Best of Tampa: Busch Gardens, Ybor City and Tickets",
    description: "The best of Tampa: Busch Gardens and ZooTampa tickets, Ybor City, the free Riverwalk, a cigar factory, Cuban food history, rainy day picks and stays.",
    summary: "Tampa's pitch is range: a coaster that drops past vertical, manatee rescue, cigar history in Ybor City and 2.6 free miles of Riverwalk. Pick what fits your days and book from the card.",
    eventCities: ["tampa", "brandon", "riverview", "plant city", "temple terrace", "wesley chapel", "lutz", "apollo beach", "ruskin"],
    landing: "tampa",
    guides: ["things-to-do-in-tampa-florida", "tampa-restaurants", "ybor-city-tampa-guide", "tampa-riverwalk-guide", "tampa-bay-rainy-day"],
    stayBases: [
      base("tampa", "Tampa", 27.9506, -82.4572, "Downtown, the Riverwalk and Ybor City"),
      base("st-petersburg", "St. Petersburg", 27.7676, -82.6403, "Downtown waterfront and the beaches"),
      base("clearwater-beach", "Clearwater Beach", 27.9775, -82.8271, "On the sand, about 40 minutes west"),
    ],
    picks: [
      P("busch-gardens", "Busch Gardens Tampa Bay", "Tampa", "Theme park", "parks", guide(TAMPA_GUIDE, "Busch Gardens Tampa Bay"), "tickets",
        "A theme park that is also a serious zoo, with more than 200 species. Iron Gwazi drops 206 feet at 91 degrees.",
        { q: "Busch Gardens Tampa Bay tickets", qCity: "Tampa" }),
      P("zootampa", "ZooTampa at Lowry Park", "Tampa", "Zoo", "outdoors", guide(TAMPA_GUIDE, "ZooTampa at Lowry Park"), "tickets",
        "Its manatee critical care center has cared for more than 615 manatees since 1991.",
        { q: "ZooTampa at Lowry Park tickets", qCity: "Tampa" }),
      P("florida-aquarium", "The Florida Aquarium", "Tampa", "Aquarium", "sights", guide(TAMPA_GUIDE, "The Florida Aquarium"), "tickets",
        "Sharks, sea turtles, rays, a penguin colony and a coral reef exhibit on the Channelside waterfront.",
        { q: "The Florida Aquarium tickets", qCity: "Tampa", rainy: true }),
      P("ybor-city", "Ybor City", "Tampa", "Historic district", "sights", guide(TAMPA_GUIDE, "Ybor City"), "tours",
        "Founded in 1886 as a cigar town by Cuban, Spanish and Italian immigrants: brick streets, social clubs and the free roaming chickens.",
        { q: "Ybor City tour", qCity: "Tampa" }),
      P("tampa-riverwalk", "The Tampa Riverwalk", "Tampa", "Waterfront walk", "outdoors", guide(TAMPA_GUIDE, "The Tampa Riverwalk"), "place",
        "2.6 free miles along the Hillsborough River from Armature Works to Sparkman Wharf.",
        { placeId: "ChIJL_dfJozEwogRF_55TezQpYo", free: true }),
      P("el-reloj", "J.C. Newman's El Reloj cigar factory", "Tampa", "Factory tour", "sights", guide(TAMPA_GUIDE, "J.C. Newman's El Reloj cigar factory"), "place",
        "Watch cigars being made by hand in the only cigar factory still running in Cigar City.",
        { placeId: "ChIJsxtTEU_EwogREc-soNYgMu0", rainy: true }),
      P("tampa-bay-history-center", "Tampa Bay History Center", "Tampa", "Museum", "sights", guide(TAMPA_GUIDE, "Tampa Bay History Center"), "place",
        "Three floors on the Riverwalk covering 12,000 years. Go first: Ybor City and Gasparilla land differently after.",
        { placeId: "ChIJJboiAY3EwogRJCLbox7T-70", rainy: true }),
      P("tampa-theatre", "Tampa Theatre", "Tampa", "Movie palace", "nights", guide(TAMPA_GUIDE, "Tampa Theatre"), "place",
        "A 1926 movie palace with a Mediterranean courtyard interior and a ceiling of twinkling stars.",
        { placeId: "ChIJ98cKiInEwogRfyDonUPi2bc", rainy: true }),
      P("lettuce-lake-park", "Lettuce Lake Park", "Tampa", "Boardwalk", "outdoors", guide(TAMPA_GUIDE, "Lettuce Lake Park"), "place",
        "A 3,500 foot boardwalk through cypress wetlands where gators, herons and turtles are common. Parking is cash only.",
        { placeId: "ChIJlR-NjATIwogRoSE1MsVTpmA" }),
      P("ballast-point-park", "Ballast Point Park", "Tampa", "Bay pier", "beaches", guide(TAMPA_GUIDE, "Ballast Point Park"), "place",
        "A small pier out into the bay with a clean view back at the downtown skyline. No admission.",
        { placeId: "ChIJCZgnUKHcwogRbPR7qCWl-UA", free: true }),
      P("shell-key-preserve", "Shell Key Preserve", "St. Pete Beach", "Kayak", "water", guide(TAMPA_GUIDE, "A Gulf day trip to Shell Key Preserve"), "tours",
        "Tampa sits on the bay, not the Gulf. The honest paddle day is 45 minutes west: an island with no roads, reached by kayak or boat.",
        { q: "Shell Key kayak", qCity: "St. Petersburg" }),
      P("columbia-restaurant", "Columbia Restaurant", "Tampa", "Restaurant", "food", guide(TAMPA_GUIDE, "Columbia Restaurant"), "place",
        "Opened in 1905; the Ybor flagship fills a city block with 15 dining rooms. Make it the anchor of an Ybor outing.",
        { placeId: "ChIJz8e7TVLEwogRBeybvscHnD4" }),
      P("berns-steak-house", "Bern's Steak House", "Tampa", "Steakhouse", "food", guide(TAMPA_GUIDE, "Bern's Steak House and the Harry Waugh Dessert Room"), "place",
        "Tampa's special occasion restaurant for generations. The dessert room upstairs is the part people talk about.",
        { placeId: "ChIJKQXHdmfDwogRJFCLuT7eJ6I" }),
      P("sparkman-wharf", "Sparkman Wharf and Water Street", "Tampa", "Food and drinks", "nights", guide(TAMPA_GUIDE, "Sparkman Wharf and Water Street"), "place",
        "Shipping container kitchens, a beer garden and a lawn at the south end of the Riverwalk, with cruise ships going by.",
        { placeId: "ChIJy66Xe53FwogRcpjZQHX4cCI" }),
    ],
    faq: [
      { q: "What are the best free things to do in Tampa?", a: "The Tampa Riverwalk (2.6 miles), the TECO streetcar, walking Ybor City, Bayshore Boulevard and Ballast Point Park all cost nothing. Lettuce Lake Park is $2 per vehicle, cash only." },
      { q: "Does Tampa have beaches?", a: "Tampa sits on a bay rather than the Gulf, so it has no true beach of its own. Clearwater Beach and St. Pete Beach are 30 to 45 minutes west, and Shell Key Preserve is an island you reach by kayak or boat." },
      { q: "What is there to do in Tampa when it rains?", a: "The Florida Aquarium, the Tampa Bay History Center, the El Reloj cigar factory, Tampa Theatre and Columbia Restaurant are all fully indoors." },
    ],
  }),

  Object.freeze({
    id: "sarasota",
    label: "Sarasota and Siesta Key",
    title: "The Best of Sarasota and Siesta Key: Beaches, Kayaks, Food and Stays",
    seoTitle: "Best of Sarasota and Siesta Key: Beaches and Tours",
    description: "The best of Sarasota and Siesta Key: the #1 US beach, mangrove kayak tours, The Ringling, Myakka's gators, Amish pie, local seafood and where to stay.",
    summary: "Quartz sand on Siesta Key, mangrove tunnels at South Lido, a circus king's palace and an Amish bakery. Pick what fits your days and book from the card.",
    eventCities: ["sarasota", "siesta key", "lido key", "longboat key", "osprey", "nokomis", "venice", "lakewood ranch", "bradenton", "anna maria", "holmes beach", "bradenton beach"],
    landing: "sarasota",
    guides: ["things-to-do-in-sarasota-florida", "sarasota-restaurants", "siesta-key-vs-lido-key", "siesta-key-drum-circle", "sarasota-rainy-day", "anna-maria-island-day-trip"],
    stayBases: [
      base("siesta-key", "Siesta Key", 27.2678, -82.5459, "Beach stays a short drive from Sarasota"),
      base("sarasota", "Sarasota", 27.3364, -82.5307, "Bayfront, St. Armands and downtown dinners"),
      base("anna-maria-island", "Anna Maria Island", 27.456, -82.693, "Old Florida beach town with a free trolley"),
    ],
    picks: [
      P("siesta-beach", "Siesta Key Beach", "Siesta Key", "Gulf beach", "beaches", guide(SARASOTA_GUIDE, "Siesta Key"), "stay",
        "Named the #1 beach in the United States for 2026 by U.S. News. Its quartz sand stays cool underfoot in August.",
        { lat: 27.2659, lng: -82.5526, free: true }),
      P("turtle-beach", "Turtle Beach", "Siesta Key", "Quiet beach", "beaches", guide(SARASOTA_GUIDE, "Turtle Beach"), "stay",
        "The quieter southern end of Siesta Key: coarser sand, far fewer people and actual parking.",
        { lat: 27.2678, lng: -82.5459, free: true }),
      P("siesta-drum-circle", "Siesta Key drum circle", "Siesta Key", "Sunday sunset", "beaches", guide("siesta-key-drum-circle", "When and exactly where"), "stay",
        "Sundays year round, starting about an hour before sunset, between the green and red lifeguard stands at the main pavilion.",
        { lat: 27.2659, lng: -82.5526, free: true }),
      P("lido-mangrove-tunnels", "South Lido mangrove tunnels", "Sarasota", "Kayak", "water", guide(SARASOTA_GUIDE, "Ted Sperling Nature Park at South Lido"), "tours",
        "Launch at Ted Sperling Park and paddle the mangrove tunnels around South Lido. Inside them, Sarasota disappears.",
        { q: "Lido Key mangrove tunnel kayak", qCity: "Sarasota" }),
      P("the-ringling", "The Ringling", "Sarasota", "Museum", "sights", guide(SARASOTA_GUIDE, "The Ringling"), "tickets",
        "The State Art Museum of Florida: Old Masters, a Rubens gallery, Ca' d'Zan and the Circus Museum on one bayfront estate.",
        { q: "The Ringling Museum tickets", qCity: "Sarasota", rainy: true }),
      P("myakka-river-state-park", "Myakka River State Park", "Sarasota", "State park", "outdoors", guide(SARASOTA_GUIDE, "Myakka River State Park"), "tours",
        "More than 37,000 acres where alligators are close to a certainty, and a canopy walkway above the treetops.",
        { q: "Myakka River State Park", qCity: "Sarasota" }),
      P("selby-gardens", "Marie Selby Botanical Gardens", "Sarasota", "Garden", "outdoors", guide(SARASOTA_GUIDE, "Marie Selby Botanical Gardens"), "place",
        "A bayfront garden built around orchids, bromeliads and air plants. Small enough to do properly in two hours.",
        { placeId: "ChIJPTvxtmpAw4gReToYD5mTNwE" }),
      P("st-armands-circle", "Lido Key and St. Armands Circle", "Sarasota", "Beach and dinner", "beaches", guide(SARASOTA_GUIDE, "Lido Key and St. Armands Circle"), "place",
        "Lido Beach, then dinner on the circle John Ringling laid out, without moving the car twice.",
        { placeId: "ChIJ3VLBF5Jqw4gRkT1TfU3ULd8" }),
      P("anna-maria-island", "Anna Maria Island", "Anna Maria", "Island day", "beaches", guide("anna-maria-island-day-trip", "The free trolley, your parking cheat code"), "stay",
        "The old Florida beach day north of Sarasota. The free trolley runs the length of the island.",
        { lat: 27.456, lng: -82.693 }),
      P("sarasota-jungle-gardens", "Sarasota Jungle Gardens", "Sarasota", "Garden and zoo", "outdoors", guide(SARASOTA_GUIDE, "Sarasota Jungle Gardens"), "place",
        "A 1930s garden and small zoo with flamingos you can feed, sized for young children.",
        { placeId: "ChIJ_37IauQ_w4gRz03lc0QInIE" }),
      P("celery-fields", "The Celery Fields", "Sarasota", "Birding", "outdoors", guide(SARASOTA_GUIDE, "The Celery Fields"), "place",
        "Climb the hill for the view, then walk to the restored wetlands to look for wading birds. Admission is free.",
        { placeId: "ChIJ7-I5X4tHw4gRAK6g4JEha7M", free: true }),
      P("legacy-trail", "The Legacy Trail", "Sarasota", "Bike trail", "outdoors", guide(SARASOTA_GUIDE, "The Legacy Trail"), "place",
        "A flat, paved rail trail south through Osprey and Nokomis toward Venice. Free; ride south in the morning.",
        { placeId: "ChIJRzUAPopDw4gR8YbL_V5iSWo", free: true }),
      P("bayfront-park", "Bayfront Park and Unconditional Surrender", "Sarasota", "Bayfront", "sights", guide(SARASOTA_GUIDE, "Bayfront Park and Unconditional Surrender"), "place",
        "The 25 foot statue everyone photographs, free and a five minute walk from dinner downtown.",
        { placeId: "ChIJ7wa-IxRAw4gRnwt6LGL2yeM", free: true }),
      P("pinecraft-yoders", "Pinecraft: Yoder's and Der Dutchman", "Sarasota", "Amish restaurant", "food", guide(SARASOTA_GUIDE, "Pinecraft: Yoder's and Der Dutchman"), "place",
        "An Amish and Mennonite neighbourhood in the middle of Sarasota. Yoder's has served pie since 1975.",
        { placeId: "ChIJIwZqEutAw4gR-1cOUgiln24", rainy: true }),
      P("owens-fish-camp", "Owen's Fish Camp", "Sarasota", "Seafood", "food", guide(SARASOTA_GUIDE, "Owen's Fish Camp"), "place",
        "Old Florida seafood in a 1920s cottage under a banyan tree in Burns Court. Dinner only, no reservations.",
        { placeId: "ChIJ5ab4TmtAw4gROiDA30SjNWY" }),
    ],
    faq: [
      { q: "What is the best beach in Sarasota?", a: "Siesta Key, named the #1 beach in the United States for 2026 by U.S. News & World Report. Its sand is nearly pure quartz, which is why it stays cool underfoot. For fewer people and easier parking, Turtle Beach at the southern end of the key is the local answer." },
      { q: "When is the Siesta Key drum circle?", a: "Sundays year round, starting about an hour before sunset and peaking as the sun drops. Enter at the main Siesta Beach pavilion and look between the green and red lifeguard stands." },
      { q: "How many days do you need in Sarasota?", a: "Two days covers it: one beach and bayfront day, one for The Ringling and Myakka. Three lets you add Pinecraft and a day trip without rushing." },
    ],
  }),

  Object.freeze({
    id: "st-pete-clearwater",
    newsletterRegion: "st-petersburg",
    label: "St. Pete and Clearwater",
    title: "The Best of St. Pete and Clearwater: Beaches, the Dalí and Island Trips",
    seoTitle: "Best of St. Pete and Clearwater: Beaches and Tickets",
    description: "The best of St. Pete and Clearwater: Clearwater Beach sunsets, The Dalí Museum, Fort De Soto, island ferries and kayaks, the St. Pete Pier and stays.",
    summary: "Powder sand, a free sunset festival every night at Pier 60, the largest surrealist collection outside Spain and islands you can only reach by boat. Pick what fits your days and book from the card.",
    eventCities: ["st petersburg", "st pete", "st pete beach", "clearwater", "clearwater beach", "dunedin", "treasure island", "madeira beach", "gulfport", "tarpon springs", "safety harbor", "indian rocks beach", "largo", "tierra verde"],
    landing: null,
    guides: ["things-to-do-st-petersburg-clearwater-summer-2026", "tampa-bay-rainy-day"],
    stayBases: [
      base("clearwater-beach", "Clearwater Beach", 27.9775, -82.8271, "On the sand, close to the Pier 60 sunsets"),
      base("st-petersburg", "St. Petersburg", 27.7676, -82.6403, "The downtown waterfront and the Pier"),
    ],
    picks: [
      P("clearwater-beach", "Clearwater Beach", "Clearwater", "Gulf beach", "beaches", guide(PINELLAS_GUIDE, "Clearwater Beach and the Pier 60 sunset festival"), "stay",
        "Powder sand, warm Gulf shallows and a free sunset celebration at Pier 60 every night, with street performers and vendors.",
        { lat: 27.9775, lng: -82.827, free: true }),
      P("fort-de-soto", "Fort De Soto Park", "Tierra Verde", "Island park", "beaches", guide(PINELLAS_GUIDE, "Fort De Soto Park"), "place",
        "Five connected islands with quiet Gulf beaches, a historic fort and kayak trails. Locals go when Clearwater gets busy.",
        { placeId: "ChIJv5qSjFsbw4gRSAnuSwy0zHA" }),
      P("dali-museum", "The Dalí Museum", "St. Petersburg", "Museum", "sights", guide(PINELLAS_GUIDE, "The Dalí Museum"), "tickets",
        "The largest surrealist collection outside Spain, more than 2,400 works, inside the building with the glass bubble.",
        { q: "The Dali Museum St. Petersburg tickets", qCity: "St. Petersburg", rainy: true }),
      P("clearwater-marine-aquarium", "Clearwater Marine Aquarium", "Clearwater", "Aquarium", "sights", guide(PINELLAS_GUIDE, "Clearwater Marine Aquarium"), "tickets",
        "The rescue, rehab and release aquarium made famous by Winter the dolphin, now leaning into manatee care.",
        { q: "Clearwater Marine Aquarium tickets", qCity: "Clearwater", rainy: true }),
      P("caladesi-island", "Caladesi Island", "Dunedin", "Island ferry", "water", guide(PINELLAS_GUIDE, "Caladesi Island by ferry"), "tours",
        "A roadless island with some of the clearest water on this coast, reached only by the Honeymoon Island ferry or kayak.",
        { q: "Caladesi Island", qCity: "Clearwater" }),
      P("shell-key-preserve", "Shell Key Preserve", "St. Pete Beach", "Kayak", "water", guide(PINELLAS_GUIDE, "Shell Key Preserve"), "tours",
        "The undeveloped island next to Fort De Soto: no roads, no snack bar, and a kayak crossing from Tierra Verde.",
        { q: "Shell Key kayak", qCity: "St. Petersburg" }),
      P("st-pete-pier", "The St. Pete Pier", "St. Petersburg", "Waterfront", "beaches", guide(PINELLAS_GUIDE, "The St. Pete Pier district"), "stay",
        "A 26 acre pier with a beach, a splash pad, a rooftop tiki bar and a lawn, free to wander end to end.",
        { lat: 27.774, lng: -82.624, free: true }),
      P("sunken-gardens", "Sunken Gardens", "St. Petersburg", "Garden", "outdoors", guide(PINELLAS_GUIDE, "Sunken Gardens"), "place",
        "A hundred year old tropical garden with waterfalls, rainbow eucalyptus and a flock of Chilean flamingos.",
        { placeId: "ChIJV5IKfmXhwogRV3X8VCd713A" }),
      P("imagine-museum", "Imagine Museum", "St. Petersburg", "Glass art", "sights", guide("tampa-bay-rainy-day", "Imagine Museum"), "place",
        "A St. Petersburg museum of contemporary glass art, small enough for an indoor hour or two.",
        { placeId: "ChIJyzrZADLiwogRDSaWoWljzTE", rainy: true }),
    ],
    faq: [
      { q: "Is the Pier 60 sunset celebration free?", a: "Yes. Clearwater Beach holds a free sunset celebration at Pier 60 every night, with street performers and vendors." },
      { q: "How do you get to Caladesi Island?", a: "Caladesi Island has no road. You reach it by the ferry from Honeymoon Island State Park or by kayak." },
      { q: "Where is a quieter beach than Clearwater?", a: "Fort De Soto Park: five connected islands with quiet Gulf beaches, a historic fort and kayak trails, for the price of a small parking fee." },
    ],
  }),

  Object.freeze({
    id: "miami",
    label: "Miami",
    title: "The Best of Miami: South Beach, Little Havana, Vizcaya and More",
    seoTitle: "Best of Miami: South Beach, Little Havana and Tours",
    description: "The best of Miami: South Beach and Ocean Drive, Little Havana tours, Vizcaya, the Venetian Pool, an Everglades airboat, Cuban food and where to stay.",
    summary: "Golden hour at South Pointe, cafecito on Calle Ocho, a 1924 spring fed pool and a Gilded Age estate on the bay. Pick what fits your days and book from the card.",
    eventCities: ["miami", "miami beach", "coral gables", "key biscayne", "doral", "homestead", "miami gardens", "aventura", "north miami", "sunny isles beach", "surfside", "hialeah"],
    landing: "miami",
    guides: ["things-to-do-in-miami-florida", "miami-restaurants", "things-to-do-miami-summer-2026"],
    stayBases: [
      base("miami-beach", "Miami Beach", 25.7907, -80.13, "South Beach, Ocean Drive and the sand"),
      base("miami", "Miami", 25.7617, -80.1918, "Downtown, Brickell and the bayfront"),
    ],
    picks: [
      P("south-beach", "South Beach and South Pointe Park", "Miami Beach", "Atlantic beach", "beaches", guide(MIAMI_SUMMER, "South Pointe Park Pier and South Beach"), "stay",
        "Miami's golden hour spot: cruise ships sliding past the pier and the Art Deco strip a short walk north. The pier and park are free.",
        { lat: 25.7826, lng: -80.13, free: true }),
      P("ocean-drive", "Ocean Drive and the Versace Mansion", "Miami Beach", "Landmark", "sights", guide(MIAMI_SUMMER, "Versace Mansion and the Ocean Drive icons"), "stay",
        "The mosaic pool and gilded gates of the most photographed doorstep on Ocean Drive. Walking the strip costs nothing.",
        { lat: 25.78, lng: -80.13, free: true }),
      P("little-havana", "Little Havana and Calle Ocho", "Miami", "Neighborhood", "food", guide(MIAMI_SUMMER, "Little Havana's Calle Ocho"), "tours",
        "Hand rolled cigars, cafecito windows, live music and the domino players of Máximo Gómez Park.",
        { q: "Little Havana food tour", qCity: "Miami" }),
      P("vizcaya", "Vizcaya Museum and Gardens", "Miami", "Historic estate", "sights", guide(MIAMI_GUIDE, "Vizcaya Museum and Gardens"), "tickets",
        "A historic house with formal gardens on the bay. Give the grounds their own time, not a quick photo stop.",
        { q: "Vizcaya Museum and Gardens tickets", qCity: "Miami" }),
      P("venetian-pool", "The Venetian Pool", "Coral Gables", "Historic pool", "outdoors", guide(MIAMI_SUMMER, "The Venetian Pool"), "place",
        "A 1924 landmark public pool holding 820,000 gallons of spring water, with waterfalls and a grotto.",
        { placeId: "ChIJO2jhb4m32YgRvulhfY9IMx0" }),
      P("everglades-airboat", "Everglades airboat ride", "Everglades", "Airboat", "water", guide("things-to-do-fort-lauderdale-summer-2026", "An Everglades airboat morning"), "tours",
        "A high speed airboat through the sawgrass with near guaranteed gator sightings. Book the first departure, when gators are most active.",
        { q: "Everglades airboat tour", qCity: "Miami" }),
      P("perez-art-museum", "Pérez Art Museum Miami", "Miami", "Museum", "sights", guide(MIAMI_GUIDE, "Pérez Art Museum Miami"), "tickets",
        "PAMM is the gallery led day, with changing exhibitions when you want contemporary art to be the main event.",
        { q: "Perez Art Museum Miami tickets", qCity: "Miami", rainy: true }),
      P("versailles-restaurant", "Versailles Restaurant", "Miami", "Cuban restaurant", "food", guide("miami-restaurants", "Versailles Restaurant Cuban Cuisine"), "place",
        "The Cuban institution, the stop to choose when Miami's Cuban history is part of what you came for.",
        { placeId: "ChIJt9yvFgu32YgRrk-vKGEQB6g" }),
      P("cote-miami", "COTE Miami", "Miami", "Steakhouse", "food", guide("miami-restaurants", "COTE Miami"), "place",
        "The steakhouse to fold into a Design District night.",
        { placeId: "ChIJT8zbHlex2YgRbmlvb54NTIY" }),
    ],
    faq: [
      { q: "Is South Pointe Park free?", a: "Yes. South Pointe Park and its pier at the southern tip of Miami Beach are free, with the Art Deco strip a short walk north." },
      { q: "What is the Venetian Pool?", a: "A 1924 landmark public pool in Coral Gables holding 820,000 gallons of spring water, with waterfalls and a grotto." },
      { q: "What should first time visitors see in Little Havana?", a: "Start on Calle Ocho: cigar rollers, cafecito windows, live music and the domino players of Máximo Gómez Park." },
    ],
  }),

  Object.freeze({
    id: "key-west",
    label: "Key West",
    title: "The Best of Key West: Sunsets, Snorkel Trips, Hemingway and Duval",
    seoTitle: "Best of Key West: Sunsets, Snorkeling and Tours",
    description: "The best of Key West: the Mallory Square sunset, reef snorkel trips, the Hemingway Home's six toed cats, Fort Zachary Taylor, Duval Street and stays.",
    summary: "A sunset party every night, the continental US's only living coral reef just offshore and six toed cats at Hemingway's house. Pick what fits your days and book from the card.",
    eventCities: ["key west", "stock island"],
    landing: null,
    guides: ["things-to-do-key-west-summer-2026"],
    stayBases: [
      base("key-west", "Key West", 24.5551, -81.78, "Old Town, Duval Street and the sunset"),
    ],
    picks: [
      P("mallory-square", "Mallory Square sunset", "Key West", "Sunset", "beaches", guide(KEY_WEST_GUIDE, "Mallory Square's sunset celebration"), "tours",
        "Street performers, musicians and food carts facing west from the Gulf front plaza. Free, every evening, or watch it from a sunset sail.",
        { q: "sunset sail", qCity: "Key West", free: true }),
      P("key-west-snorkel", "Snorkel the reef", "Key West", "Snorkel trip", "water", guide(KEY_WEST_GUIDE, "Snorkeling the continental US's only living reef"), "tours",
        "The continental US's only living coral reef sits just offshore, with turtles, rays and tropical fish. Half day trips leave the Historic Seaport.",
        { q: "snorkeling", qCity: "Key West" }),
      P("hemingway-home", "The Hemingway Home and Museum", "Key West", "Historic home", "sights", guide(KEY_WEST_GUIDE, "The Hemingway Home's six-toed cats"), "tickets",
        "Hemingway's house and writing studio, the famous six toed cats, and air conditioning at peak heat.",
        { q: "Ernest Hemingway Home and Museum tickets", qCity: "Key West", rainy: true }),
      P("fort-zachary-taylor", "Fort Zachary Taylor", "Key West", "Beach and fort", "beaches", guide(KEY_WEST_GUIDE, "Fort Zachary Taylor's beach and fort"), "stay",
        "A Civil War era fort beside the island's best swimming and snorkel from shore beach, with real shade behind the sand.",
        { lat: 24.5455, lng: -81.81 }),
      P("duval-street", "Duval Street", "Key West", "Bar crawl", "nights", guide(KEY_WEST_GUIDE, "The Duval Street crawl"), "stay",
        "The mile of shops, galleries and open air bars south from Sloppy Joe's. Free to wander; the bar tab is your call.",
        { lat: 24.556, lng: -81.802, free: true }),
      P("blue-heaven", "Blue Heaven", "Key West", "Restaurant", "food", guide(KEY_WEST_GUIDE, "Blue Heaven's pie under the bougainvillea"), "place",
        "The Bahama Village institution: pecan pancakes, roosters between the tables and the towering Key lime pie.",
        { placeId: "ChIJf2LtZui20YgRGZXS-SvwkNI" }),
      P("papas-pilar", "Papa's Pilar Rum Distillery", "Key West", "Distillery", "nights", guide(KEY_WEST_GUIDE, "Papa's Pilar rum distillery"), "tours",
        "The Hemingway named rum distillery runs tours, fresh off a Rum Producer of the Year win.",
        { q: "Papa's Pilar distillery tour", qCity: "Key West", rainy: true }),
      P("bahia-honda", "Bahia Honda State Park", "Big Pine Key", "Island beach", "beaches", guide("florida-winter-beaches-2026", "Bahia Honda State Park"), "stay",
        "Palm lined beaches and clear water in the Lower Keys. Walk the old Bahia Honda bridge for the view, and arrive early on weekends.",
        { lat: 24.656, lng: -81.277 }),
    ],
    faq: [
      { q: "Is the Mallory Square sunset free?", a: "Yes. The sunset celebration at Mallory Square happens every evening, with street performers, musicians and food carts, and costs nothing." },
      { q: "Can you snorkel from Key West?", a: "Yes. The continental US's only living coral reef sits just offshore, and half day catamaran trips leave the Historic Seaport. Fort Zachary Taylor's beach also has snorkeling from shore." },
      { q: "What is special about the Hemingway Home?", a: "It is Hemingway's Key West house and writing studio, home to the famous six toed cats." },
    ],
  }),
]);

export function bestOfArea(id) {
  return BEST_OF_AREAS.find((a) => a.id === String(id || "")) || null;
}
export const bestOfPath = (id) => `${BEST_OF_PATH}/${id}`;
export const bestOfAreaIds = () => BEST_OF_AREAS.map((a) => a.id);

// Season pages link the year round best of their area (spring break region id -> areas).
export const BEST_OF_FOR_SPRING_REGION = Object.freeze({
  "tampa-bay": ["tampa", "st-pete-clearwater"],
  orlando: ["orlando"],
  miami: ["miami"],
  "sarasota-bradenton": ["sarasota"],
  keys: ["key-west"],
});
/** "Best of" links for a spring break region, or [] where none covers it. */
export function bestOfLinksForSpringRegion(regionId) {
  const ids = Object.hasOwn(BEST_OF_FOR_SPRING_REGION, String(regionId || "")) ? BEST_OF_FOR_SPRING_REGION[regionId] : [];
  return ids.map(bestOfArea).filter(Boolean).map((a) => ({ href: bestOfPath(a.id), label: "The best of " + a.label + ", any time of year" }));
}
