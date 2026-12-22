// lib/guidesChristmas2026.js: the Christmas in Florida collection, one guide per rail.
//
// Researched 2026-10-08. Every date, time and fact below was read off the
// organizer's own live page that day (the URLs are in each guide's `sources`).
// A detail the organizer page did not state is left out: thin but true.
// No prices anywhere. No pick promises a manatee sighting.
//
// Photos: exact-place licensed media wins. A missing photo uses a reviewed,
// labelled contextual photograph under the 2026-10-15 editorial photo rule;
// none of these guide renders buys a Google photo. Heroes remain credited.
//
// SEASONAL: archived through endsOn (lib/guideLifecycle.js), never deleted.

import { eventTicketHref, eventTicketDeal } from "./eventTicketDeals.js";
import { providerLabel } from "./providerLabels.js";

// Explicit event identity, shared with cards and detail pages. A party guide
// must sell the party's own ticket rather than the venue's daytime admission.
const HOLIDAY_PICK_TICKETS = {
  "Mickey's Very Merry Christmas Party": ["mvmcp-2026", "mickeys-very-merry-christmas-party-2026", "See Christmas party tickets"],
  "EPCOT International Festival of the Holidays": ["epcot-festival-holidays-2026", "epcot-international-festival-of-the-holidays-2026", "See EPCOT admission tickets"],
  "Disney Jollywood Nights": ["jollywood-nights-2026", "disney-jollywood-nights-2026", "See Jollywood event tickets"],
  "Christmas Town at Busch Gardens Tampa Bay": ["christmas-town-2026", "busch-gardens-christmas-town-2026", "See Busch Gardens admission tickets"],
  "SeaWorld Orlando Christmas Celebration": ["seaworld-orlando-christmas-2026", "seaworld-orlando-christmas-celebration-2026", "See SeaWorld admission tickets"],
  "Christmas Bricktacular at LEGOLAND Florida": ["legoland-fl-holidays-2026", "holidays-at-legoland-florida-2026", "See LEGOLAND admission tickets"],
  "Holidays at Universal Orlando": ["universal-orlando-holidays-2026", "universal-orlando-holidays-2026", "See Universal admission tickets"],
};
function pick(name, eyebrow, blurb, tip, appQuery, placeId, indoor = false) {
  const p = { name, eyebrow, blurb, appQuery, indoor, placeId };
  if (tip) p.tip = tip;
  const match = HOLIDAY_PICK_TICKETS[name];
  if (match) {
    p.eventSlug = match[1];
    // 2026-12-07 Gabe approved: a guide pick button whose ticket is an Undercover Tourist
    // offer names the partner ("Undercover Tourist"), the same rule the Christmas
    // rail buttons follow. Only the partner name changes: no disclosure words are
    // added. Any other provider keeps its stored label (match[2]).
    const deal = eventTicketDeal(match[0]);
    const label = deal && deal.provider === "undercover_tourist" ? providerLabel("undercover_tourist") : match[2];
    p.ticket = { href: eventTicketHref(match[0], { surface: "holiday_guide_pick" }), label, affiliate: true };
  }
  return p;
}

export const BLUE_SPRING_DAY_USE = {
  city: "Orange City",
  address: "2100 West French Avenue, Orange City, FL 32763",
  tip: "Reserve day-use entry before you travel. All day-use visitors need a reservation, including annual passholders, pedestrians and cyclists. The park is open. Its December 1, 2026 flood alert closes the playground, boat tours, boat dock, kayak rentals and tours, and fishing area. The closures also cover observation platforms 2 and 4 and the viewing platforms at the swimming area and diver entry.",
  tipLink: { label: "Check Blue Spring’s current park alerts", href: "https://www.floridastateparks.org/parks-and-trails/blue-spring-state-park" },
};

export const CHRISTMAS_2026_GUIDES = {
  "florida-winter-beaches-2026": {
    endsOn: "2027-03-31",
    teaser: "Winter beach days in Florida, but only some beaches have lifeguards, so check hours and parking before you go.",
    region: "Florida",
    cluster: "christmas-florida-2026",
    title: "Winter Beach Days in Florida 2026: Seven Beaches Worth the Drive",
    seoTitle: "Florida Winter Beaches 2027: Seven Picks",
    description: "Seven Florida beaches for winter and early spring 2027, from Siesta Beach to Bahia Honda, with daily hours, lifeguard status and capacity alerts.",
    keyword: "best florida beaches in winter 2026",
    relatedKeywords: ["best florida beaches in winter 2026", "florida beaches december", "winter beach day florida", "bahia honda state park winter", "siesta beach winter", "florida beach christmas"],
    published: "2026-10-08",
    updated: "2026-12-10",
    quickSummary: "All seven featured Florida winter beaches stay open daily through March 2027. County beaches like Siesta Beach and Coquina Beach offer free sand access and daily lifeguards, while Florida State Parks (Bahia Honda, Bill Baggs, Honeymoon Island, Lovers Key, Delnor-Wiggins) charge park entry and can close at capacity on sunny weekends. Arrive early and verify morning weather before driving.",
    quickTable: {
      caption: "Florida winter and early spring 2027 beaches at a glance",
      columns: ["Beach", "Area", "Lifeguards & Capacity", "Verified Hours & Prep"],
      rows: [
        ["Siesta Beach", "Sarasota", "Daily lifeguards; largest public county lot", "6 a.m. to 10 p.m.; concessions & playground"],
        ["Bahia Honda State Park", "Florida Keys", "Can close to new arrivals when lots fill", "Open daily; limited shade, bring an umbrella"],
        ["Bill Baggs Cape Florida", "Key Biscayne", "Closes at weekend & holiday capacity", "Open daily; lighthouse runs on tour times"],
        ["Honeymoon Island State Park", "Dunedin", "Erosion & strong currents on north spit", "Open daily; 4+ miles of beach & Caladesi ferry"],
        ["Lovers Key State Park", "Fort Myers Beach", "No food service or tram currently operating", "Open daily; walk from Lot 1, pack water"],
        ["Delnor-Wiggins Pass", "Naples", "Wiggins Pass dredging may close Lot 4", "Open daily; pay at kiosk, display receipt"],
        ["Coquina Beach", "Anna Maria Island", "Lifeguard station, trolley stop & concessions", "Sunrise to sunset; south Anna Maria Island"],
      ],
    },
    q1CrossLinks: [
      { href: "/compare/siesta-key-vs-anna-maria-island", label: "Compare Siesta Key vs Anna Maria Island" },
      { href: "/compare/clearwater-beach-vs-siesta-key", label: "Compare Clearwater Beach vs Siesta Key" },
      { href: "/compare/sarasota-vs-st-petersburg", label: "Compare Sarasota vs St. Petersburg" },
      { href: "/spring-break-in-florida", label: "Spring break 2027 in Florida" },
      { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
      { href: "/things-to-do/sarasota", label: "Things to do in Sarasota" },
      { href: "/best-beaches/manatee-sarasota", label: "Best beaches in Sarasota and Manatee" },
    ],
    intro: "While the rest of the country shovels snow, Florida's beaches stay open. These seven are the ones we would point a friend to for a winter beach day, strongest first. Each one is checked against its park, county or state page, and we pass along the notes that change a plan: when it opens, whether it closes when full, and what is not available on the day you go. Winter weather and water temperature vary by the day, so check the forecast the morning you go.",
    picks: [
      pick("Siesta Beach", "Sarasota", "Sarasota County calls its sand nearly 100 percent quartz crystal and the world's finest, whitest sand. Lifeguards and sheriff's deputies are on the beach every day, there are two concession stands, a playground and a half mile esplanade, and it has the most parking of any public beach in the county.", "The county beach hours are 6 a.m. to 10 p.m.", "Siesta Beach Sarasota", "ChIJh8tXh-FBw4gR9kFzfZN_g60"),
      { ...pick("Bahia Honda State Park", "Florida Keys", "Palm lined beaches, clear water and a sea breeze the park says keeps moving all year. Walk the old Bahia Honda bridge for the view, rent kayaks or snorkel gear, or watch for wading birds and shorebirds.", "The park can close when its day use areas fill up, so arrive early on weekends and holidays. Shade is limited, so bring an umbrella.", "Bahia Honda State Park", "ChIJxVcTIQ7i0IgRgYa6c5TNrgk"), address: "36850 Overseas Highway, Big Pine Key, FL 33043" },
      pick("Bill Baggs Cape Florida State Park", "Key Biscayne", "A beach the park says is often ranked among the top ten in the country, with Atlantic and Biscayne Bay views from the top of the 1825 Cape Florida Lighthouse. Lighthouse and keeper's cottage visits happen on tour times.", "Weekends and holidays get very busy, and the park closes to new arrivals when it reaches capacity. Go early.", "Bill Baggs Cape Florida State Park", "ChIJT6PHOUbK2YgRamANgVMeFqk"),
      pick("Honeymoon Island State Park", "Dunedin", "More than four miles of beach, plus a three mile trail through one of the last stands of virgin slash pine in Florida. Eagles, osprey and gopher tortoises live here, and it is the ferry stop for Caladesi Island.", "The northernmost mile of the sandspit has been cut off by erosion. The park warns of deep water and strong currents there, so stay out of that stretch.", "Honeymoon Island State Park", "ChIJ_4R4dXj0wogRhGK2MtUmBjI"),
      { ...pick("Lovers Key State Park", "Fort Myers Beach", "Over two miles of sugar sand beach backed by mangrove canals and lagoons where the park says manatees and shorebirds graze. Bring a kayak or paddle the canals.", "There is currently no food or drink service and no tram. The beach is a walk from parking lot 1 over a wooden bridge, so pack water and snacks.", "Lovers Key State Park", "ChIJu0jFtWc924gRf_9YuPnSc2w"), address: "8700 Estero Boulevard, Bonita Springs, FL 33931" },
      pick("Delnor-Wiggins Pass State Park", "Naples", "A stretch of Gulf sand near Naples that the park calls one of the most pristine beaches in the world, with shelling, paddleboarding, bird watching and a boat launch into Water Turkey Bay.", "Wiggins Pass is being dredged, so expect equipment near the beach and some temporary closures of parking lot four. Pay at a kiosk and leave the printed receipt on your dashboard.", "Delnor-Wiggins Pass State Park", "ChIJlb2_qywf24gRFYBsNGXcHW0"),
      { ...pick("Coquina Beach", "Anna Maria Island", "The big public beach at the south end of Anna Maria Island. It has a lifeguard station, concessions, pavilions, a walking trail, sand volleyball and a trolley stop.", "Manatee County lists the beach as open sunrise to sunset.", "Coquina Beach Anna Maria Island", "ChIJ5eLMVXE9w4gR15l0tMZGkMY"), address: "2650 Gulf Drive, Bradenton Beach, FL 34217" },
    ],
    faq: [
      { q: "Are Florida state park beaches open in winter?", a: "Yes. Bahia Honda, Honeymoon Island, Lovers Key, Bill Baggs and Delnor-Wiggins Pass all list daily hours, every day of the year, on their Florida State Parks pages." },
      { q: "Which Florida beaches close when they are full?", a: "Bahia Honda State Park and Bill Baggs Cape Florida State Park both say they can close to new arrivals when they reach capacity. Arrive early on weekends and holidays." },
      { q: "Which of these beaches have lifeguards?", a: "Sarasota County says Siesta Beach has lifeguards every day, and Manatee County lists a lifeguard station at Coquina Beach. Check posted flags and hours when you arrive." },
      { q: "Is there food at Lovers Key State Park?", a: "No. The park says it currently has no gift shop, bait shop or food and beverage service, so bring your own." },
    ],
    sources: [
      { label: "Sarasota County Parks: Siesta Beach", url: "https://www.sarasotacountyparks.com/parks-and-facilities/discover-a-park/destination-parks/siesta-beach" },
      { label: "Florida State Parks: Bahia Honda State Park", url: "https://www.floridastateparks.org/parks-and-trails/bahia-honda-state-park" },
      { label: "Florida State Parks: Bill Baggs Cape Florida State Park", url: "https://www.floridastateparks.org/parks-and-trails/bill-baggs-cape-florida-state-park" },
      { label: "Florida State Parks: Honeymoon Island State Park", url: "https://www.floridastateparks.org/parks-and-trails/honeymoon-island-state-park" },
      { label: "Florida State Parks: Lovers Key State Park", url: "https://www.floridastateparks.org/parks-and-trails/lovers-key-state-park" },
      { label: "Florida State Parks: Delnor-Wiggins Pass State Park", url: "https://www.floridastateparks.org/parks-and-trails/delnor-wiggins-pass-state-park" },
      { label: "Manatee County: Coquina Beach", url: "https://www.mymanatee.org/connect/locations/location-details/coquina-beach" },
    ],
  },

  "florida-theme-park-christmas-2026": {
    endsOn: "2027-01-06",
    // Image intent pass 2026-11-09: a pick with no verified photo of its own
    // holiday event shows the neutral tile, never a daytime venue photo.
    neutralPickFallback: true,
    teaser: "Which Christmas nights need their own ticket and which come with park admission, with the 2026 dates from each park.",
    region: "Florida",
    cluster: "christmas-florida-2026",
    // Audit 2026-11-09: the guide and its homepage card lead with Mickey's Very Merry
    // Christmas Party, so the one primary CTA sells that party ticket (UT deal 38,
    // exact product page) instead of the Tiqets SeaWorld venue listing page.
    eventTicket: "mvmcp-2026",
    eventTicketPlace: "Mickey's Very Merry Christmas Party",
    title: "Florida Theme Park Christmas 2026: Disney, Busch Gardens, SeaWorld and More",
    seoTitle: "Florida Theme Park Christmas 2026: Full Guide",
    description: "Nine Florida holiday outings for 2026, including Disney Springs trees, Santa and treats, Universal, Disney parties and Christmas park admission.",
    keyword: "florida theme park christmas 2026",
    relatedKeywords: ["florida theme park christmas 2026", "mickey's very merry christmas party 2026 dates", "busch gardens christmas town 2026", "seaworld christmas celebration 2026", "legoland florida christmas bricktacular 2026", "orlando christmas events 2026"],
    published: "2026-10-08",
    updated: "2026-11-23",
    intro: "Florida's Christmas outings do not all need the same ticket. Disney Springs offers complimentary trees, Santa and snowfall. Disney's two evening parties require separate, date specific tickets. Universal, EPCOT, Busch Gardens, SeaWorld and LEGOLAND include their core holiday entertainment with the appropriate park admission; food, dining packages, tours and upgrades cost extra. Gaylord Palms is a resort with a separately ticketed ice attraction. Use the event ticket button beside each pick, and check availability for your date before buying.",
    picks: [
      { ...pick("Mickey's Very Merry Christmas Party", "Magic Kingdom · Nov 8 to Dec 22", "Disney lists 25 select nights from November 8 to December 22, 2026, with festive entertainment, a storybook holiday atmosphere and sweet treats at Magic Kingdom. Disney now says all 2026 dates have sold out.", "The party runs 7 p.m. to midnight, and ticketholders can enter the park as early as 4 p.m. on their event date.", "Magic Kingdom", "ChIJgUulalN-3YgRGoTaWM2LawY"), address: "1180 Seven Seas Drive, Orlando, FL 32836" },
      { ...pick("EPCOT International Festival of the Holidays", "EPCOT · Nov 27 to Dec 30", "Holiday Kitchens, World Showcase storytellers, the Cookie Stroll, Glimmering Greenhouses and Candlelight Processional are the season's highlights. Candlelight performances are at 4:45, 6:30 and 8 p.m.; standby seating is first come, first served. The Olaf scavenger hunt, food and reserved-seating dining packages are extra purchases.", "Park admission does not include a Candlelight dining package or guarantee a seat. Check your narrator and performance date before buying.", "EPCOT", "ChIJGzFs3q9_3YgRvZd1y2NSJOo"), address: "200 Epcot Center Drive, Lake Buena Vista, FL 32830" },
      {
        ...pick("Holidays at Universal Orlando", "Orlando · Nov 14 to Jan 3", "Universal Studios Florida has the Holiday Parade featuring Macy's and Diagon Alley Christmas. Islands of Adventure has Grinchmas and Hogsmeade's castle projections. Epic Universe adds holiday decor in SUPER NINTENDO WORLD and Isle of Berk. Core entertainment is included with admission to the relevant park; the Holiday Tour is a separate purchase.", "The linked base ticket admits one park per day. It does not include the Hogwarts Express or the separately priced Holiday Tour; choose a Park-to-Park ticket if you want same-day park hopping.", "Universal Orlando Resort", "ChIJvRBCrN9-54gRGZuuaCLGrQE"),
        relatedGuide: { slug: "universal-orlando-christmas-2026", label: "Read the full Universal Orlando Christmas guide" },
      },
      { name: "Disney Springs Christmas Tree Stroll and Santa", eyebrow: "Lake Buena Vista · Nov 11 to Jan 3", appQuery: null, indoor: false, eventSlug: "disney-springs-christmas-tree-stroll-2026", blurb: "Collect the complimentary map, find 20 decorated trees and return the completed sticker map for a surprise. Santa meets near Disney's Pin Traders from Nov 11 through Dec 24. Join his My Disney Experience virtual queue while at Disney Springs at 9 a.m., 11 a.m., 1 p.m., 3 p.m. or 5 p.m.; no standby queue is offered. Nightly snowfall is in Town Center, and garage parking is complimentary.", tip: "Food is extra. From Nov 10 to Jan 11, look for the Gingerbread Mickey Cone at Swirls on the Water, Gingerbread Creme Brulee at Amorette's and Hot Sipping Ganache at The Ganachery. Jock Lindsey's Holiday Bar has Oh Christmas Brie, a Frosted Passage Martini, an alcoholic hot chocolate flight and the nonalcoholic Hangar Holly Jolly. Check each current menu and allow time for Santa's callback." },
      { ...pick("Disney Jollywood Nights", "Disney's Hollywood Studios · Nov 7 to Jan 5", "A five hour holiday party at Hollywood Studios on select nights, with more than 20 character experiences, photo ops and lower waits on favorite attractions. Disney says it requires a separate ticket and no extra park ticket or reservation.", "Events run 7:30 p.m. to 12:30 a.m., with entry from 5:30 p.m. Dates are Nov 7, 14, 16, 21, 23 and 28, Dec 5, 7, 12, 14, 19, 21 and 23, and Jan 3 and 5.", "Disney's Hollywood Studios", "ChIJRx6CYyd83YgRD_HjNqPO_7s"), address: "351 South Studio Drive, Lake Buena Vista, FL 32830" },
      pick("Christmas Town at Busch Gardens Tampa Bay", "Tampa · select dates Nov 13 to Jan 4", "The whole park is dressed for the season, with lights, festive entertainment, holiday shopping and seasonal flavors. Busch Gardens says it is included with park admission.", "Dates are select dates, so check the calendar for the night you want.", "Busch Gardens Tampa Bay", "ChIJhRo4DU_GwogRUgjhMAj-pag"),
      pick("SeaWorld Orlando Christmas Celebration", "Orlando · Nov 6 to Jan 4", "Light displays, Christmas shows and holiday treats are part of the celebration. SeaWorld lists an earlier cutoff for Holiday Reflections than for the overall event. Check the official daily schedule before planning around fireworks.", "SeaWorld says Santa meets guests near Expedition Odyssey Fire and Ice. Check the park hours page for each day's schedule.", "SeaWorld Orlando", "ChIJfyPWjCh-54gR1SvWozmef5k"),
      { ...pick("Christmas Bricktacular at LEGOLAND Florida", "Winter Haven · select dates Nov 21 to Jan 3", "New in 2026 are a drone show with LEGO Santa, the resort's first Rap Battle show and an interactive light trail built around LEGO bricks. The 30 foot LEGO Christmas tree and character meet and greets are back. It is included with general park admission.", "Event dates are Nov 21, 22, 27, 28 and 29, Dec 5, 6, 12 and 13, every day from Dec 18 to Dec 31, and Jan 1, 2 and 3.", "LEGOLAND Florida Resort", "ChIJ38rlfogN3YgRGic46M9dbLw"), address: "1 LEGOLAND Way, Winter Haven, FL 33884" },
      pick("ICE! at Christmas at Gaylord Palms", "Kissimmee · Nov 13 to Jan 3", "Gaylord Palms turns the resort into a Christmas destination, and the headline is ice! featuring The Polar Express: 11 scenes carved in ice, towering ice slides and the POMP, SNOW & CIRQUEumstance show. It is a resort attraction, not a theme park, and you can visit for the day.", "The ice slides stand 10 feet high.", "Gaylord Palms Resort", "ChIJl0CYCGZ_3YgRL05pG5wZSsE", true),
    ],
    faq: [
      { q: "When is Mickey's Very Merry Christmas Party in 2026?", a: "Disney lists select nights from November 8 to December 22, 2026, from 7 p.m. to midnight at Magic Kingdom, with entry as early as 4 p.m. for ticketholders. Disney says all 2026 dates have sold out." },
      { q: "Which Florida Christmas events are included with park admission?", a: "Busch Gardens says Christmas Town is included with park admission, SeaWorld says its Christmas Celebration is included with theme park admission, and LEGOLAND says Christmas Bricktacular is included with tickets. Disney Jollywood Nights needs its own ticket." },
      { q: "When does the EPCOT Festival of the Holidays run?", a: "Disney lists November 27 through December 30, 2026." },
      { q: "Where is the Christmas ice attraction in Florida?", a: "ice! featuring The Polar Express is at Christmas at Gaylord Palms in Kissimmee, from November 13, 2026 to January 3, 2027." },
      { q: "Is there Christmas at Universal Orlando in 2026?", a: "Yes. Universal's official event dates are Nov 14, 2026 to Jan 3, 2027. Core holiday entertainment is included with the appropriate park admission. The Holiday Tour is sold separately." },
    ],
    sources: [
      { label: "Universal Orlando: Holidays", url: "https://www.universalorlando.com/web/en/us/things-to-do/events/holidays-at-universal" },
      { label: "Disney Springs: Tree Stroll", url: "https://www.disneysprings.com/entertainment/christmas-tree-stroll/" },
      { label: "Disney Springs: Santa and virtual queue", url: "https://www.disneysprings.com/entertainment/santa-greetings/" },
      { label: "Disney Eats: 2026 holiday food", url: "https://disneyparksblog.com/wdw/disney-eats-foodie-guide-to-holidays-at-walt-disney-world-resort/" },
      { label: "Disney Eats: Jock Lindsey's holiday menu", url: "https://disneyparksblog.com/wdw/first-look-at-holidays-at-jock-lindseys-hangar-bar/" },
      { label: "Walt Disney World: Mickey's Very Merry Christmas Party", url: "https://disneyworld.disney.go.com/events-tours/magic-kingdom/mickeys-very-merry-christmas-party/" },
      { label: "Walt Disney World: EPCOT International Festival of the Holidays", url: "https://disneyworld.disney.go.com/events-tours/epcot/holiday-festival/" },
      { label: "Walt Disney World: Disney Jollywood Nights", url: "https://disneyworld.disney.go.com/events-tours/hollywood-studios/jollywood-nights/" },
      { label: "Busch Gardens Tampa Bay: Christmas Town", url: "https://buschgardens.com/tampa/events/christmas-town/" },
      { label: "SeaWorld Orlando: Christmas Celebration", url: "https://seaworld.com/orlando/events/christmas-celebration/" },
      { label: "LEGOLAND Florida: Holiday Events", url: "https://www.legoland.com/florida/things-to-do/seasonal-events/holidays-at-legoland/" },
      { label: "Christmas at Gaylord Palms: ice!", url: "https://www.christmasatgaylordpalms.com/ice" },
    ],
  },

  "florida-holiday-nights-out-2026": {
    endsOn: "2027-01-06",
    // Image intent pass 2026-11-09: a pick with no verified photo of its own
    // holiday event shows the neutral tile, never a daytime venue photo.
    neutralPickFallback: true,
    teaser: "Holiday light shows and strolls across Florida, but several run only on select nights.",
    region: "Florida",
    cluster: "christmas-florida-2026",
    title: "Florida Holiday Nights Out 2026: Light Shows, Tree Lightings and Strolls",
    description: "Six Florida holiday nights out for 2026, from Lights in Bloom at Selby Gardens to Largo's Holiday Lights, with dates, hours and closed nights from each organizer.",
    keyword: "florida christmas lights 2026",
    relatedKeywords: ["florida christmas lights 2026", "lights in bloom selby gardens 2026", "naples botanical garden night lights 2026", "largo holiday lights 2026", "holiday lights near me florida", "christmas tree lighting florida 2026"],
    published: "2026-10-08",
    updated: "2026-10-08",
    intro: "Florida does Christmas lights in gardens, parks and shopping districts, usually outdoors in short sleeves. These six are the ones we could confirm against the organizer's own 2026 page, listed with the dates, hours and closed nights they publish. Several run only on select nights, so check the specific evening before you go.",
    picks: [
      pick("Lights in Bloom at Selby Gardens", "Sarasota · Dec 5 to Jan 2", "More than two million lights across the gardens and walkways of the Downtown Sarasota campus, a bayfront botanical garden.", "Early entry is 5:30 to 9 p.m. and general entry is 6:30 to 9 p.m. Selby strongly encourages buying in advance.", "Marie Selby Botanical Gardens", "ChIJPTvxtmpAw4gReToYD5mTNwE"),
      { ...pick("Johnsonville Night Lights in the Garden", "Naples Botanical Garden · Nov 27 to Jan 3", "Naples Botanical Garden calls it Southwest Florida style Christmas: the garden aglow in twinkling lights, with live music and festive food and drink.", "It does not run on December 24, 25 and 31. The garden also sells late night tickets for entry at 7:45 p.m. and later.", "Naples Botanical Garden", "ChIJlcQil-Pj2ogRZXbB55ldZcQ"), address: "4820 Bayshore Drive, Naples, FL 34112" },
      { ...pick("Holiday Lights in Largo Central Park", "Largo · Nov 26 to Jan 3", "More than 2.5 million LED lights, a carousel and Ferris wheel, and food, drink and market vendors, run by the City of Largo from 5 to 10 p.m.", "It is a walking tour, so no golf carts. Leashed dogs are welcome, and weekends have a Mistletoe Market.", "Largo Central Park", "ChIJE7CJBHv6wogRgU_CnoymVIY"), address: "101 Central Park Drive, Largo, FL 33771" },
      { ...pick("Nights of Lights at Pinecrest Gardens", "Pinecrest · select nights Dec 4 to Dec 27", "Light displays across the gardens, Santa and Grinch visits on select nights, story time, holiday vendors and live music and dance, from 6:30 to 10 p.m.", "Tickets are good only for the date you pick, and the event runs rain or shine. No pets or outside food.", "Pinecrest Gardens", "ChIJuyCMUy3G2YgRyrGn93iiGoM"), address: "11000 Red Road, Pinecrest, FL 33156" },
      pick("Holiday Night of Lights at St. Armands Circle", "Sarasota · Dec 4", "The 48th annual Holiday Night of Lights, which the St. Armands Circle Association says transforms the Circle into a holiday destination on the Gulf Coast. The city lists the December 4 event from 4:30 to 9 p.m.", "Use the city garage at 57 North Adams Drive as an arrival point and make dinner reservations in advance.", "St. Armands Circle", "ChIJ3VLBF5Jqw4gRkT1TfU3ULd8"),
      pick("Disney Springs Christmas Tree Stroll", "Lake Buena Vista", "The 2026 Tree Stroll follows decorated trees around Disney Springs through January 3, with complimentary maps and evening snowfall in Town Center. The Santa workshop near Disney’s Pin Traders uses a separate same-day virtual queue through December 24.", "Start with the trees in the district where you park and leave time to return if the Santa queue calls you.", "Disney Springs", "ChIJ-0qgNoF_3YgRg3Lh7xHDooU"),
    ],
    faq: [
      { q: "When does Lights in Bloom at Selby Gardens run in 2026?", a: "Selby Gardens lists December 5, 2026 to January 2, 2027, with early entry from 5:30 to 9 p.m. and general entry from 6:30 to 9 p.m." },
      { q: "Which Florida Christmas light show is closed on Christmas Eve and Christmas Day?", a: "Johnsonville Night Lights in the Garden at Naples Botanical Garden does not run on December 24, 25 and 31, and otherwise runs November 27, 2026 to January 3, 2027." },
      { q: "Can I bring my dog to the Largo holiday lights?", a: "The City of Largo says dogs on a leash are welcome at Holiday Lights in Largo Central Park, which runs November 26, 2026 to January 3, 2027 from 5 to 10 p.m." },
      { q: "Does Nights of Lights at Pinecrest Gardens run every night?", a: "No. Pinecrest lists select dates from December 4 to December 27, 2026, from 6:30 to 10 p.m. Check the date before you buy." },
    ],
    sources: [
      { label: "Selby Gardens: Lights in Bloom 2026", url: "https://selby.org/events/lights-in-bloom-2026/" },
      { label: "Naples Botanical Garden: Johnsonville Night Lights in the Garden", url: "https://www.naplesgarden.org/series/johnsonville-night-lights-in-the-garden/" },
      { label: "Play Largo: Holiday Lights", url: "https://www.playlargo.com/special_events_detail_T40_R38.php" },
      { label: "Pinecrest Gardens: Nights of Lights", url: "https://www.pinecrestgardens.org/Arts-Events/Festivals-Special-Events/Nights-of-Lights" },
      { label: "City of Sarasota: Holiday Night of Lights on St. Armands Circle", url: "https://www.sarasotafl.gov/Events-directory/Holiday-Night-of-Lights-on-St.-Armands-Circle" },
      { label: "Disney Springs: 2026 Christmas Tree Stroll", url: "https://www.disneysprings.com/entertainment/christmas-tree-stroll/" },
    ],
  },

  "florida-manatee-season-2026": {
    endsOn: "2027-03-31",
    teaser: "Manatees come to warm springs in winter, but no spot can promise a sighting, so see what the viewing looks like.",
    region: "Florida",
    cluster: "christmas-florida-2026",
    parkTicketPlace: "Three Sisters Springs",
    parkTicketLabel: "Book a Three Sisters Springs kayak tour",
    title: "Florida Manatee Season 2026: Where to See Manatees This Winter",
    seoTitle: "Florida Manatee Season 2027: Where to Go",
    description: "Where to see wild manatees in Florida through March 2027: Three Sisters Springs, Blue Spring, Apollo Beach and more, with hours and viewing rules.",
    keyword: "where to see manatees in florida winter 2026",
    relatedKeywords: ["where to see manatees in florida winter 2026", "best time to see manatees in florida", "three sisters springs manatees", "blue spring state park manatees", "manatee viewing center apollo beach", "manatee season florida"],
    published: "2026-10-08",
    updated: "2026-12-10",
    quickSummary: "Florida manatee viewing peaks through March 31, 2027 as cool water brings wild manatees into warm springs and discharge canals. Free overlooks include Apollo Beach and Manatee Lagoon; Three Sisters Springs and Blue Spring charge entry and Blue Spring requires day-use reservations. Go on cold mornings, check park alerts, and use indoor education centers if showers pass.",
    quickTable: {
      caption: "Florida 2027 winter manatee viewing spots at a glance",
      columns: ["Spot", "Area", "Access & Cost", "Key Tip or Alert"],
      rows: [
        ["Three Sisters Springs", "Crystal River", "Limited-schedule boardwalk & trolley (ticketed)", "Use 917 Three Sisters Springs Trail trolley center"],
        ["Blue Spring State Park", "Orange City", "State park entry; day-use reservation required", "Check park flood & platform closure alerts first"],
        ["TECO Manatee Viewing Center", "Apollo Beach", "Free admission & free parking (Nov 1 to Apr 15)", "Check live bay webcams; indoor education center"],
        ["Homosassa Springs State Park", "Homosassa", "State park admission (9 a.m. to 5:30 p.m.)", "Underwater observatory; tickets close 4:45 p.m."],
        ["Manatee Lagoon", "Riviera Beach", "Free FPL Eco-Discovery Center & deck", "Check the live manatee webcam before driving"],
        ["Lee County Manatee Park", "Fort Myers", "County park along Orange River warm canal", "Daylight viewing only; gates close at sunset"],
      ],
    },
    q1CrossLinks: [
      { href: "/guides/apollo-beach-manatee-viewing-center", label: "Apollo Beach Manatee Viewing Center guide" },
      { href: "/florida/weekend/manatees-crystal-river", label: "Crystal River manatee weekend itinerary" },
      { href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla weekend plan in Tampa" },
      { href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" },
      { href: "/things-to-do/crystal-river", label: "Things to do in Crystal River" },
      { href: "/things-to-do/tampa", label: "Things to do in Tampa" },
    ],
    intro: "When the water cools, Florida's manatees head for warm springs and power plant discharge canals, which is when you can watch them from a boardwalk. That is why this list is a winter list. Manatees are wild animals and no place can promise a sighting, so treat each stop as a chance, not a guarantee. The facts below come from the Florida Fish and Wildlife Conservation Commission, the U.S. Fish and Wildlife Service and Florida State Parks. Watch from a distance, use binoculars, and never disturb a resting manatee.",
    picks: [
      { id: "three-sisters-springs", ...pick("Three Sisters Springs", "Crystal River", "Crystal River National Wildlife Refuge is the only refuge dedicated to protecting the West Indian manatee. In winter you can look for manatees near the warm water sanctuaries from the Three Sisters Springs boardwalk, which FWC says has viewing on a limited schedule.", "For the boardwalk, use the trolley and ticket center at 917 Three Sisters Springs Trail. The City lists a separate walk-in and bicycle gate at 601 Three Sisters Springs Trail.", null, null), address: "917 Three Sisters Springs Trail, Crystal River, FL 34429" },
      { ...pick("Blue Spring State Park", "Orange City", "When the St. Johns River cools, manatees gather in the 72-degree spring run for warmth. The park counted more than 700 in 2023. Check conditions before planning a winter visit, since both sightings and viewing access vary.", null, "Blue Spring State Park", "ChIJyYEUav8P54gRatuv_zQzm20"), ...BLUE_SPRING_DAY_USE },
      pick("TECO Manatee Viewing Center", "Apollo Beach", "A visitor center with an overlook and boardwalk where, FWC says, you can see hundreds of manatees in the warm discharge canal off Tampa Bay.", "Call ahead for current viewing information, as FWC recommends for all wild manatee sites.", "Manatee Viewing Center Apollo Beach", "ChIJpUJtM-_ZwogROGyfAWFNelo"),
      pick("Ellie Schiller Homosassa Springs Wildlife State Park", "Homosassa", "An Underwater Observatory lets you walk beneath the surface of the spring to watch fish and manatees. FWC says resident manatees live here year round and that wild manatees now have access to the headwaters of Homosassa Spring during winter.", "The park is open 9 a.m. to 5:30 p.m., and ticket counters close at 4:45 p.m. It posted that shuttle boats were unavailable because of low water, so check its notices before you go.", "Homosassa Springs Wildlife State Park", "ChIJTTHiI8w_6IgR89hvVjSS-vc"),
      pick("Manatee Lagoon", "Riviera Beach", "An FPL Eco-Discovery Center with an observation deck over the warm water near the Riviera Beach power plant. FWC lists it for winter viewing, and the center has hands on exhibits about manatees and the Lake Worth Lagoon.", "The park runs a manatee webcam if you want to check before you drive.", "Manatee Lagoon West Palm Beach", "ChIJf9MKQU3U2IgR0Rp4MD467xw"),
      pick("Lee County Manatee Park", "Fort Myers", "FWC says hundreds of manatees visit the Orange River and the power plant canal during winter, and visitors watch from the park.", "Gates close at sunset, so plan your visit for daylight.", "Manatee Park Fort Myers", "ChIJa1kHd4Vp24gRj7H2MiIoSwo"),
      { ...pick("Fanning Springs State Park", "Fanning Springs", "A spring and spring run on the Suwannee River. FWC says manatees are only occasionally present here, so treat it as a pleasant spring first and a possible sighting second.", "If manatees are the main goal, put Blue Spring or Crystal River first.", "Fanning Springs State Park", "ChIJyefyOo4f6YgR98DvEw2xLgA"), address: "18020 NW Highway 19, Fanning Springs, FL 32693" },
    ],
    faq: [
      { q: "When is the best time to see manatees in Florida?", a: "Winter. FWC says manatees head for warm waters such as springs and power plant discharge basins in the winter months, and spread out along the coast the rest of the year. The Crystal River refuge visitor center runs longer hours from November 15 to March 31. No sighting is ever guaranteed." },
      { q: "Where can I see manatees near Tampa?", a: "FWC lists the TECO Manatee Viewing Center in Apollo Beach, where an overlook and boardwalk look onto a warm water discharge canal off Tampa Bay." },
      { q: "Can I see manatees in summer?", a: "FWC says manatees disperse in warm weather, and that finding them can involve some travel and luck. Winter at a spring or warm water site is the dependable time to look." },
      { q: "How should I watch wild manatees?", a: "FWC asks you to watch from a distance, use binoculars or a zoom lens, and not disturb manatees that are resting. Save the Manatee Club adds: look but do not touch, feed or chase them." },
    ],
    sources: [
      { label: "City of Crystal River: Three Sisters Springs ticketing and boardwalk access", url: "https://www.crystalriverfl.org/1327/Ticket-Information" },
      { label: "FWC: Where Can I See Manatees in Florida?", url: "https://myfwc.com/education/wildlife/manatee/where-to-see/" },
      { label: "U.S. Fish and Wildlife Service: Crystal River National Wildlife Refuge", url: "https://www.fws.gov/locations/crystal-river-national-wildlife-refuge" },
      { label: "Florida State Parks: Blue Spring day-use reservations", url: "https://www.floridastateparks.org/learn/frequently-asked-questions-blue-spring-day-use" },
      { label: "Florida State Parks: Manatees at Blue Spring State Park", url: "https://www.floridastateparks.org/parks-and-trails/blue-spring-state-park/manatees-blue-spring-state-park" },
      { label: "Florida State Parks: Ellie Schiller Homosassa Springs Wildlife State Park", url: "https://www.floridastateparks.org/parks-and-trails/ellie-schiller-homosassa-springs-wildlife-state-park" },
      { label: "Save the Manatee Club: Viewing Manatees", url: "https://savethemanatee.org/manatees/viewing-manatees/" },
    ],
  },

  "florida-christmas-boat-parades-2026": {
    endsOn: "2027-01-06",
    // Image intent pass 2026-11-09: a pick with no verified photo of its own
    // lit parade shows the neutral tile, never a daytime venue photo.
    neutralPickFallback: true,
    teaser: "Lit boats on Florida water, but every parade has its own date, start time and route.",
    region: "Florida",
    cluster: "christmas-florida-2026",
    title: "Florida Christmas Boat Parades 2026: Lit Boats on the Water",
    description: "Florida Christmas boat parades for 2026, from Winterfest to Tampa, Sarasota, St. Pete, Naples and the Keys, with organizer dates and start times.",
    keyword: "christmas boat parades florida 2026",
    relatedKeywords: ["christmas boat parades florida 2026", "winterfest boat parade 2026", "tampa riverwalk boat parade 2026", "jacksonville light boat parade 2026", "clearwater boat parade 2026", "holiday boat parade florida"],
    published: "2026-10-08",
    updated: "2026-11-28",
    intro: "A Florida Christmas often happens on the water, with boats strung in lights moving past waterfront crowds. These five parades are confirmed against the organizer's own 2026 page, with the date, start time and route they publish. Parades run one night, so plan around the date, and ask the organizer if weather could move it.",
    picks: [
      { ...pick("Seminole Hard Rock Winterfest Boat Parade", "Fort Lauderdale · Sat Dec 12 · 6 p.m.", "The 55th annual parade starts at Stranahan House, travels east along the New River to the Intracoastal Waterway and continues north to Lake Santa Barbara in Pompano Beach, 12 miles in all. Winterfest says boats carry hundreds of thousands of lights, with music and entertainment.", "A pre-show of non-motorized vessels starts at 5:30 p.m. The parade takes about two and a half hours to view from one spot, and Winterfest runs a Parade Viewing Area.", null, null), address: "80 Las Olas Circle, Fort Lauderdale, FL 33316" },
      pick("Tampa Riverwalk Holiday Lighted Boat Parade", "Tampa · Sat Dec 19 · 6:15 p.m.", "Lighted boats parade on the water downtown. The Tampa Riverwalk says it kicks off at 6:15 p.m. near Sparkman Wharf and heads through the Convention Center Basin to finish at Armature Works.", "Pick a viewing spot on the Riverwalk between Sparkman Wharf and Armature Works.", "Sparkman Wharf Tampa", "ChIJD0N73GTFwogRuJTf5jAk5B8"),
      { ...pick("Jacksonville Light Boat Parade", "Jacksonville · Sat Nov 28 · 6:30 p.m.", "For more than 30 years, decorated boats have cruised the St. Johns River along the North and Southbanks. The evening ends with a fireworks finale, including waterfall fireworks falling from the Main Street and Acosta bridges.", "Use Friendship Fountain for the Southbank, or choose a Northbank location before you park. The city publishes bridge and sidewalk closures.", null, null), address: "1015 Museum Circle, Jacksonville, FL 32207" },
      pick("Clearwater Holiday Lighted Boat Parade", "Clearwater · Sat Dec 12 · 6 p.m.", "The 52nd annual parade launches just north of the Mandalay Channel Bridge, cruises around Island Estates and past Coachman Park, then heads toward the Sand Key Bridge and past Clearwater Yacht Club before ending at the Clearwater Beach Marina. Proceeds fund youth sailing scholarships.", "Coachman Park is on the route.", "Coachman Park Clearwater", "ChIJnW4wY-TxwogRQku5XIBxGao"),
      { ...pick("Boca Ciega Yacht Club Lighted Christmas Boat Parade", "Gulfport · Sat Dec 12 · 6 p.m.", "The 40th annual parade starts at the Gulfport Municipal Marina, passes Clam Bayou Nature Park, and heads out into Boca Ciega Bay toward Williams Pier and the Gulfport Casino. A Gulfport police boat leads the line.", "Boats gather around 5:30 p.m. and the line forms at 6 p.m. The Casino waterfront is a public viewing anchor along the route.", null, null), address: "5500 Shore Boulevard South, Gulfport, FL 33707" },
    ],
    faq: [
      { q: "When is the Winterfest Boat Parade in 2026?", a: "Winterfest lists Saturday, December 12, 2026, starting at 6 p.m. in downtown Fort Lauderdale, with a pre-show of non-motorized vessels at 5:30 p.m." },
      { q: "When is the Tampa Riverwalk boat parade in 2026?", a: "The Tampa Riverwalk lists Saturday, December 19, 2026, kicking off at 6:15 p.m. near Sparkman Wharf and finishing at Armature Works." },
      { q: "How long does the Winterfest Boat Parade take to watch?", a: "Winterfest says it takes about two and a half hours to view from one location, because the 12 mile route staggers its starting locations as it travels north." },
      { q: "Is there a Florida Christmas boat parade in November?", a: "Yes. The Jacksonville Light Boat Parade is listed for Saturday, November 28, 2026 at 6:30 p.m., with a fireworks finale." },
    ],
    sources: [
      { label: "Winterfest: The Seminole Hard Rock Winterfest Boat Parade", url: "https://winterfestparade.com/events/the-seminole-hard-rock-winterfest-boat-parade" },
      { label: "Tampa Riverwalk: Holiday Lighted Boat Parade", url: "https://thetampariverwalk.com/events/holiday-lighted-boat-parade.html" },
      { label: "City of Jacksonville: Jacksonville Light Boat Parade", url: "https://events.jacksonville.gov/special-events/light-boat-parade" },
      { label: "Clearwater Yacht Club: Holiday Lighted Boat Parade", url: "https://www.clearwateryachtclub.org/special-events/holidayboatparade" },
      { label: "Boca Ciega Yacht Club: Lighted Christmas Boat Parade", url: "https://sailbcyc.org/widget/ChristmasBoatParade" },
      { label: "Visit St. Pete-Clearwater: Gulfport waterfront viewing", url: "https://www.visitstpeteclearwater.com/event/boca-ciega-yacht-club-holiday-boat-parade/1581" },
    ],
  },
};
