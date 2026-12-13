// lib/weekendItineraries.js: ready-made Florida weekend itineraries at
// permanent, year-free addresses (/florida/weekend/<slug>). Owner, 2026-12-04:
// "build the itinerary based on what's been trending ... get ahead of the
// trend", with new pages only, never rewriting existing ones, at addresses that
// stay the same every year "so that if it trends again, I'll be there".
//
// WHAT IS STORED HERE AND WHAT IS NOT
// - Stored: the plan's shape (which event SERIES it is built around, where the
//   dinner and hotel searches are anchored, the day by day outline, the FAQ
//   questions) and the search-demand curve that picked the page.
// - Never stored: a date, price, time or opening hour. Every one of those is
//   read at request time from the event's own wf_events row (the next scheduled
//   edition of each series), so a new year needs no edit here. A token such as
//   {dates:ice} is filled from that row; a line whose event has no upcoming
//   edition is dropped, never shown with a guessed date.
// - Copy rules (lib comment, not a guard): plain language, no dashes, options
//   not orders. A fact in prose must be true every year; anything that can
//   change comes from the row.
//
// THE TREND DATA
// `demand` is the average monthly US Google search volume per calendar month,
// 2022 to 2025 (Google Ads keyword data, read through OpenSEO on 2026-12-04),
// Jan..Dec. `yoy` is Jan to Oct 2026 against Jan to Oct 2025. It is shown on
// the page as "When people search for this", so it must stay the real figure.
// The full seasonal calendar (what peaks when, and when to build) lives in the
// Claude Doc "Wayfind seasonal search calendar".

import { utcCalendarDateKey } from "./siteTime.js";
import { cardPhotoRequest } from "./cardPhotoRequest.js";

// The day the itinerary copy last changed. Sitemap lastModified for the hub
// and every plan: Google reads it, and the daily IndexNow run
// (app/api/cron/indexnow) sends pages whose date is under 36 hours old.
// Move it forward only when the plans' own words or picks change.
export const WEEKEND_CONTENT_UPDATED = "2026-12-10";

export const WEEKEND_HUB_PATH = "/florida/weekend";
export const WEEKEND_SURFACE = "weekend_itinerary";
export const WEEKEND_DEMAND_SOURCE = "Average monthly US Google searches by month, 2022 to 2025 (Google Ads keyword data).";

export function weekendPath(slug) {
  return WEEKEND_HUB_PATH + "/" + slug;
}

const freeze = (o) => Object.freeze(o);

/**
 * One itinerary.
 * events: key -> event_series_id. The page reads each series' next scheduled
 *   edition. `anchor` lists the keys the suggested weekend must fall inside.
 * dinner: up to two anchors for the dinner picks (Wayfind inventory, no paid
 *   lookups). stay: the point the Stay nearby box (Stay22) is centred on.
 * tours: Viator product codes already in wf_experiences; the page re-reads
 *   each row and drops any the nightly sweep marked dead.
 * days[].items[].text: may use {name:key} (linked event name), {dates:key},
 *   {venue:key}. An item whose `needs` key has no edition is dropped. `dinner:
 *   true` adds a pointer to the dinner picks only when the page has some.
 */
export const WEEKEND_ITINERARIES = Object.freeze([
  freeze({
    slug: "christmas-orlando",
    city: "Orlando",
    area: "Orlando and Kissimmee",
    season: "Christmas",
    title: "Christmas Weekend in Orlando",
    h1: "A perfect Christmas weekend in Orlando",
    metaTitle: "Christmas Weekend in Orlando: Plan and Tickets | Wayfind",
    description: "A Friday to Sunday Christmas plan for Orlando: ICE! at Gaylord Palms, Dazzling Nights, SeaWorld's Christmas Celebration, dinner picks and hotels nearby.",
    lede: "Three nights of lights, ice and holiday shows, planned so you never cross Orlando twice in one day. Pick the tickets you want, then use the dinner and hotel picks to fill the gaps.",
    events: freeze({ ice: "christmas-at-gaylord-palms", dazzling: "dazzling-nights-leu", seaworld: "seaworld-orlando-christmas", skate: "christmas-market-grande-lakes-orlando", universal: "universal-orlando-holidays", jollywood: "jollywood-nights" }),
    anchor: Object.freeze(["ice", "dazzling"]),
    hero: "ice",
    picks: Object.freeze(["ice", "seaworld", "universal", "dazzling", "jollywood"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", needs: "dazzling", text: "Start at {name:dazzling} in Leu Gardens. Entry is timed, so book your slot before you go." }),
        freeze({ when: "Dinner", text: "Eat near Leu Gardens before or after your slot.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "Day", needs: "seaworld", text: "Spend the day at SeaWorld for {name:seaworld}, which is included with park admission on its select dates." }),
        freeze({ when: "Day", needs: "universal", text: "Or pick {name:universal} instead if you would rather do Grinchmas and the holiday parade." }),
        freeze({ when: "Evening", needs: "ice", text: "Head to Kissimmee for {name:ice}. It is kept well below freezing inside, so bring layers." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Evening", needs: "skate", text: "Finish with {name:skate}: a nightly Christmas market and ice skating sessions." }),
        freeze({ when: "Adults", needs: "jollywood", text: "Grown-up night instead? {name:jollywood} runs on select nights only, so match it to your dates." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Near Leu Gardens", lat: 28.5677682, lng: -81.3572455, radiusMi: 2.5 }),
      freeze({ label: "Near Gaylord Palms", lat: 28.343152, lng: -81.5260135, radiusMi: 4 }),
    ]),
    stay: freeze({ label: "Kissimmee and Lake Buena Vista", lat: 28.343152, lng: -81.5260135 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "ice", field: "parking_tip" }),
      freeze({ from: "ice", field: "insider_tip" }),
      freeze({ from: "dazzling", field: "insider_tip" }),
      freeze({ from: "seaworld", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is the best weekend for Christmas in Orlando?", a: "The next weekend when ICE! and Dazzling Nights are both running is {weekend}. ICE! runs {dates:ice}, and Dazzling Nights runs {dates:dazzling}.", needs: ["ice", "dazzling"] }),
      freeze({ q: "Do I need tickets for ICE! at Gaylord Palms?", a: "Yes. ICE! is a ticketed attraction at Gaylord Palms Resort in Kissimmee, and it runs {dates:ice}.", needs: ["ice"] }),
      freeze({ q: "Is SeaWorld's Christmas Celebration included with admission?", a: "Yes. It is included with SeaWorld Orlando park admission on its select dates, {dates:seaworld}.", needs: ["seaworld"] }),
      freeze({ q: "Where should I stay for a Christmas weekend in Orlando?", a: "Staying near Gaylord Palms in Kissimmee keeps Saturday night simple and puts you close to the theme parks. The hotel picks on this page are top rated stays nearby." }),
    ]),
    demand: freeze({ keyword: "christmas lights orlando", avg: Object.freeze([440, 105, 98, 90, 110, 138, 175, 238, 525, 780, 8625, 27650]), yoy: -25, also: "gaylord palms ice", alsoPeak: 102375 }),
    related: Object.freeze([
      freeze({ href: "/christmas-in-florida", label: "Christmas in Florida: every ticketed event" }),
      freeze({ href: "/florida/weekend/christmas-tampa", label: "A Christmas weekend in Tampa Bay" }),
      freeze({ href: "/new-years-in-florida", label: "New Year's Eve in Florida" }),
    ]),
  }),
  freeze({
    slug: "christmas-tampa",
    city: "Tampa",
    area: "Tampa and St. Petersburg",
    season: "Christmas",
    title: "Christmas Weekend in Tampa Bay",
    h1: "A perfect Christmas weekend in Tampa Bay",
    metaTitle: "Christmas Weekend in Tampa Bay: Plan and Tickets | Wayfind",
    description: "A Friday to Sunday Christmas plan for Tampa Bay: Busch Gardens Christmas Town, Enchant in St. Pete, ice skating downtown, dinner picks and hotels.",
    lede: "Coasters under millions of lights, a stadium sized light maze and an outdoor ice rink by the river. Pick the tickets you want, then use the dinner and hotel picks to fill the gaps.",
    events: freeze({ town: "christmas-town", enchant: "enchant-stpete", village: "winter-village-tampa", aquarium: "christmas-tidings-florida-aquarium", zoo: "zootampa-christmas-in-the-wild" }),
    anchor: Object.freeze(["town", "enchant"]),
    hero: "town",
    picks: Object.freeze(["town", "enchant", "zoo"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", needs: "enchant", text: "Start in St. Pete at {name:enchant}, inside Tropicana Field. Entry is timed, so book your arrival window first." }),
        freeze({ when: "Dinner", text: "Downtown St. Pete is a short drive from the stadium.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "Day and night", needs: "town", text: "Ride Busch Gardens in daylight, then stay for {name:town} after dark. It runs on select nights and is included with park admission." }),
        freeze({ when: "Dinner", text: "Eat near the park so the drive after the lights stays short.", dinner: true }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Day", needs: "aquarium", text: "Easy morning at {name:aquarium}, included with general admission." }),
        freeze({ when: "Evening", needs: "village", text: "Skate at {name:village} in Curtis Hixon Park on the Riverwalk. Reserve a skating session online." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Downtown St. Pete", lat: 27.7731, lng: -82.6400, radiusMi: 1.5 }),
      freeze({ label: "Near Busch Gardens", lat: 28.0371, lng: -82.4195, radiusMi: 3.5 }),
    ]),
    stay: freeze({ label: "Downtown Tampa", lat: 27.9506, lng: -82.4572 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "town", field: "insider_tip" }),
      freeze({ from: "enchant", field: "parking_tip" }),
      freeze({ from: "town", field: "parking_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is the best weekend for Christmas in Tampa Bay?", a: "The next weekend when Christmas Town and Enchant are both in season is {weekend}. Christmas Town runs {dates:town} on select nights, and Enchant runs {dates:enchant} on selected evenings.", needs: ["town", "enchant"] }),
      freeze({ q: "Is Christmas Town included with Busch Gardens admission?", a: "Yes. Christmas Town is included with park admission on its select nights, {dates:town}.", needs: ["town"] }),
      freeze({ q: "Where is Enchant in St. Petersburg?", a: "Enchant is inside Tropicana Field in St. Petersburg, on selected evenings {dates:enchant}, with timed entry.", needs: ["enchant"] }),
      freeze({ q: "Where should I stay for a Christmas weekend in Tampa Bay?", a: "Downtown Tampa sits between Busch Gardens and St. Pete and is on the Riverwalk, so the drive each night stays short. The hotel picks on this page are top rated stays nearby." }),
    ]),
    demand: freeze({ keyword: "busch gardens christmas town", avg: Object.freeze([6225, 2275, 2150, 1125, 1275, 1725, 3200, 5000, 8350, 19725, 82250, 91250]), yoy: -18, also: "christmas lights tampa", alsoPeak: 18100 }),
    related: Object.freeze([
      freeze({ href: "/christmas-in-florida", label: "Christmas in Florida: every ticketed event" }),
      freeze({ href: "/florida/weekend/christmas-orlando", label: "A Christmas weekend in Orlando" }),
      freeze({ href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla weekend in Tampa" }),
    ]),
  }),
  freeze({
    slug: "gasparilla-tampa",
    city: "Tampa",
    area: "Tampa",
    season: "Gasparilla",
    title: "Gasparilla Weekend in Tampa",
    h1: "Gasparilla weekend in Tampa: the plan",
    metaTitle: "Gasparilla Weekend in Tampa: Plan, Parking, Hotels | Wayfind",
    description: "A Friday to Sunday plan for Gasparilla in Tampa: when the pirate invasion and parade happen, where to watch, how to get there, dinner picks and hotels.",
    lede: "Gasparilla is the biggest search in Tampa every January. Here is the whole weekend: the invasion and parade day, where to eat, how to avoid the traffic and where to sleep.",
    events: freeze({ fest: "gasparilla-pirate-fest", kids: "gasparilla-childrens", run: "gasparilla-distance-classic-tampa", arts: "gasparilla-festival-of-the-arts" }),
    anchor: Object.freeze(["fest"]),
    hero: "fest",
    picks: Object.freeze(["fest", "kids", "run", "arts"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", text: "Arrive, check in and eat early. SoHo and Hyde Park sit right behind Bayshore Boulevard.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "Morning", needs: "fest", text: "{name:fest} starts with the pirate invasion in the morning. The flotilla is the better spectacle, so get near the water early." }),
        freeze({ when: "Afternoon", needs: "fest", text: "The parade rolls along Bayshore Boulevard in the afternoon. Stake your spot and stay put." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Day", text: "Slow morning. Walk the Tampa Riverwalk downtown, then eat before you head home.", dinner: true }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "SoHo and Hyde Park", lat: 27.9378, lng: -82.4747, radiusMi: 1.5 }),
      freeze({ label: "Downtown Tampa", lat: 27.9506, lng: -82.4572, radiusMi: 1.2 }),
    ]),
    stay: freeze({ label: "Downtown Tampa", lat: 27.9506, lng: -82.4572 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "fest", field: "parking_tip" }),
      freeze({ from: "fest", field: "insider_tip" }),
      freeze({ from: "kids", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is Gasparilla?", a: "The next Gasparilla Pirate Fest is {dates:fest}, with the invasion in the morning and the parade along Bayshore Boulevard in the afternoon.", needs: ["fest"] }),
      freeze({ q: "Is there a family friendly Gasparilla?", a: "Yes. Children's Gasparilla is a separate, family oriented parade the week before the main day. The next one is {dates:kids}.", needs: ["kids"] }),
      freeze({ q: "Where should I park for Gasparilla?", a: "Do not drive near Bayshore. Park downtown or in Ybor City and use the streetcar and your feet." }),
      freeze({ q: "Is Gasparilla free to watch?", a: "Public street viewing along Bayshore Boulevard and downtown is free. Reserved parade seats, event parking garages and the invasion brunch are priced separately by the organizer." }),
      freeze({ q: "Where should I stay for Gasparilla?", a: "Downtown Tampa puts you within walking distance of the route and away from the Bayshore closures. Rooms go fast for parade weekend, so book early. The hotel picks on this page are top rated stays nearby." }),
    ]),
    quickPlan: freeze({
      access: "Bayshore and downtown street viewing are free; reserved seats, garages and brunch are ticketed.",
      crowdTip: "Skip Bayshore traffic by parking downtown or in Ybor City and walking early for the flotilla.",
      rainBackup: "Rain backup: Tampa Bay History Center indoors on Water Street.",
      bestFor: "Parade fans, Tampa weekenders and pirate flotilla spectators",
      baseArea: "Downtown Tampa, SoHo and Hyde Park",
    }),
    demand: freeze({ keyword: "gasparilla", avg: Object.freeze([265250, 31950, 14950, 12775, 12225, 9550, 9550, 11000, 12775, 14950, 18300, 88625]), yoy: 2, also: "gasparilla parade", alsoPeak: 19325 }),
    related: Object.freeze([
      freeze({ href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 parade guide: routes, viewing and parking" }),
      freeze({ href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" }),
      freeze({ href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend in Plant City" }),
      freeze({ href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" }),
      freeze({ href: "/things-to-do/tampa", label: "Things to do in Tampa" }),
      freeze({ href: "/restaurants/tampa", label: "Best restaurants in Tampa" }),
      freeze({ href: "/valentines-day-in-florida/tampa-bay", label: "Valentine's Day in Tampa Bay" }),
      freeze({ href: "/spring-break-in-florida/tampa-bay", label: "Spring break in Tampa Bay" }),
    ]),
  }),
  freeze({
    slug: "manatees-crystal-river",
    city: "Crystal River",
    area: "Crystal River",
    season: "Manatee season",
    title: "Manatee Weekend in Crystal River",
    h1: "A manatee weekend in Crystal River",
    metaTitle: "Manatee Weekend in Crystal River: Tours and Plan | Wayfind",
    description: "A Friday to Sunday plan for seeing manatees in Crystal River: snorkel and kayak tours, Three Sisters Springs, the Manatee Festival, dinner and hotels.",
    lede: "Manatees move toward Crystal River’s warmer spring water when the Gulf cools. Choose a boardwalk morning or a guided Kings Bay tour. Sightings vary with conditions.",
    events: freeze({ season: "crystal-river-manatee-season", fest: "florida-manatee-festival" }),
    anchor: Object.freeze(["fest"]),
    hero: "season",
    picks: Object.freeze(["fest", "season"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", text: "Drive up, check in near Kings Bay and eat in town.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "Early morning", text: "If you want to get on the water, book a guided Kings Bay tour separately. Cold mornings can draw more manatees to the springs, but sightings aren’t guaranteed." }),
        freeze({ when: "Afternoon", needs: "fest", text: "Walk {name:fest} downtown: manatee viewing, live music and vendors." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Morning", needs: "fest", text: "For the festival open house, check the free boardwalk and shuttle details in the festival listing below. The announced shuttle runs 9 a.m. to 2:30 p.m. from near the downtown festival entrance on 5th Street. Festival admission is separate." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Crystal River", lat: 28.902539, lng: -82.593108, radiusMi: 6 }),
    ]),
    stay: freeze({ label: "Crystal River", lat: 28.902539, lng: -82.593108 }),
    tours: Object.freeze(["7336P2", "120344P1", "123201P1", "44460P1", "62758P4"]),
    tips: Object.freeze([
      freeze({ from: "season", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is manatee season in Crystal River?", a: "Manatee season at Crystal River National Wildlife Refuge runs {dates:season}. The coldest mornings bring the most manatees into the springs.", needs: ["season"] }),
      freeze({ q: "When is the Florida Manatee Festival?", a: "The next Florida Manatee Festival is {dates:fest} in downtown Crystal River.", needs: ["fest"] }),
      freeze({ q: "Can you swim with manatees in Crystal River?", a: "Yes. Guided snorkel tours run in Kings Bay, with an in-water guide. The tour options on this page show ratings, prices and open dates." }),
      freeze({ q: "Where should I stay for a manatee weekend?", a: "Stay in Crystal River itself so you can reach an early tour without a long drive in the dark. The hotel picks on this page are top rated stays nearby." }),
    ]),
    quickPlan: freeze({
      access: "The festival open house boardwalk and shuttle are free. Downtown festival admission and Kings Bay tours are separate.",
      crowdTip: "Try the early shuttle after a cool night. Manatee sightings vary.",
      rainBackup: "Rain backup: covered springs shuttle and Crystal River dining between fronts.",
      bestFor: "Wildlife watchers, cold morning snorkelers and nature families",
      baseArea: "Kings Bay and downtown Crystal River",
    }),
    demand: freeze({ keyword: "crystal river manatees", avg: Object.freeze([24925, 22400, 21175, 12775, 9900, 9000, 9550, 6675, 6675, 7425, 10000, 14950]), yoy: -8, also: "swim with manatees", alsoYoy: 95 }),
    related: Object.freeze([
      freeze({ href: "/florida-events/florida-manatee-festival-2027", label: "Florida Manatee Festival and free shuttle details" }),
      freeze({ href: "/guides/florida-manatee-season-2026", label: "Florida manatee season guide: where to see manatees" }),
      freeze({ href: "/guides/apollo-beach-manatee-viewing-center", label: "Manatee Viewing Center in Apollo Beach" }),
      freeze({ href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla weekend in Tampa" }),
      freeze({ href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" }),
      freeze({ href: "/things-to-do/crystal-river", label: "Things to do in Crystal River" }),
      freeze({ href: "/things-to-do/tampa", label: "Things to do in Tampa" }),
    ]),
  }),
  freeze({
    slug: "florida-state-fair-tampa",
    city: "Tampa",
    area: "Tampa",
    season: "Florida State Fair",
    title: "Florida State Fair Weekend in Tampa",
    h1: "Florida State Fair weekend in Tampa",
    metaTitle: "Florida State Fair Weekend: Tickets, Parking, Plan | Wayfind",
    description: "A Friday to Sunday plan for the Florida State Fair in Tampa: dates, tickets, parking, a dinner night in Ybor City and hotels near the fairgrounds.",
    lede: "The Florida State Fair is one of the biggest searches in Florida every February. Here is the weekend: when to go, how to save on parking, where to eat when you need a break from fair food, and where to stay.",
    events: freeze({ fair: "florida-state-fair" }),
    anchor: Object.freeze(["fair"]),
    hero: "fair",
    picks: Object.freeze(["fair"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", text: "Arrive and head to Ybor City for dinner. It is a short drive west of the fairgrounds.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "All day", needs: "fair", text: "Spend the day at {name:fair}: the midway, livestock barns and fair food. Buy tickets and parking online before you go." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Day", needs: "fair", text: "Go back for the rides you missed, or keep it easy with a walk on the Tampa Riverwalk downtown before you head home." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Ybor City", lat: 27.9606, lng: -82.4370, radiusMi: 1.2 }),
    ]),
    stay: freeze({ label: "Near the fairgrounds", lat: 27.9882, lng: -82.3661 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "fair", field: "parking_tip" }),
      freeze({ from: "fair", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is the Florida State Fair?", a: "The next Florida State Fair runs {dates:fair} at the Florida State Fairgrounds in Tampa.", needs: ["fair"] }),
      freeze({ q: "Where is the Florida State Fair?", a: "It is held at the Florida State Fairgrounds, east of downtown Tampa." }),
      freeze({ q: "Should I buy Florida State Fair tickets and parking in advance?", a: "Yes. Buying admission and parking online before you go saves time at the gates east of downtown Tampa, and you can confirm current pricing on the official listing." }),
      freeze({ q: "Where should I stay for the Florida State Fair?", a: "Stay near the fairgrounds to skip the traffic, or downtown Tampa if you want dinner and nightlife close by. The hotel picks on this page are top rated stays near the fairgrounds." }),
    ]),
    quickPlan: freeze({
      access: "Admission, rides and parking are ticketed; confirm current gate rates on the official listing.",
      crowdTip: "Buy fair tickets and parking online ahead to beat morning gate lines east of downtown.",
      rainBackup: "Rain backup: covered livestock barns, exhibit halls, or dinner in Ybor City.",
      bestFor: "Midway rides, fair food, agriculture barns and families",
      baseArea: "Near the Florida State Fairgrounds or Ybor City",
    }),
    demand: freeze({ keyword: "florida state fair", avg: Object.freeze([108625, 388500, 31750, 21100, 46050, 22600, 20275, 25600, 23275, 35700, 36325, 29700]), yoy: 6, also: "florida state fair tickets", alsoYoy: 15 }),
    related: Object.freeze([
      freeze({ href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla weekend in Tampa" }),
      freeze({ href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend in Plant City" }),
      freeze({ href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend" }),
      freeze({ href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 Tampa parade guide" }),
      freeze({ href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" }),
      freeze({ href: "/things-to-do/tampa", label: "Things to do in Tampa" }),
      freeze({ href: "/restaurants/tampa", label: "Best restaurants in Tampa" }),
      freeze({ href: "/valentines-day-in-florida/tampa-bay", label: "Valentine's Day in Tampa Bay" }),
    ]),
  }),
  freeze({
    slug: "florida-strawberry-festival",
    city: "Plant City",
    area: "Plant City and Lakeland",
    season: "Strawberry season",
    title: "Florida Strawberry Festival Weekend",
    h1: "Florida Strawberry Festival weekend in Plant City",
    metaTitle: "Strawberry Festival Weekend: Plan and Tickets | Wayfind",
    description: "A Friday to Sunday plan for the Florida Strawberry Festival in Plant City: dates, tickets, dinner picks in Plant City and Lakeland, and hotels nearby.",
    lede: "Strawberry Festival searches start climbing in February and peak in March. Here is the weekend: festival day, where to eat, and where to stay between Plant City and Lakeland.",
    events: freeze({ fest: "florida-strawberry-festival" }),
    anchor: Object.freeze(["fest"]),
    hero: "fest",
    picks: Object.freeze(["fest"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", text: "Arrive and eat in Plant City or downtown Lakeland, a short drive east.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "All day", needs: "fest", text: "Spend the day at {name:fest}. Come hungry: strawberries in every form are the whole point." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Day", needs: "fest", text: "Go back for the food you missed, or walk around Lake Mirror in downtown Lakeland before you head home." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Plant City", lat: 28.0186, lng: -82.1146, radiusMi: 5 }),
      freeze({ label: "Downtown Lakeland", lat: 28.0436, lng: -81.9542, radiusMi: 2 }),
    ]),
    stay: freeze({ label: "Plant City", lat: 28.0186, lng: -82.1146 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "fest", field: "parking_tip" }),
      freeze({ from: "fest", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is the Florida Strawberry Festival?", a: "The next Florida Strawberry Festival runs {dates:fest} in Plant City.", needs: ["fest"] }),
      freeze({ q: "Where is the Florida Strawberry Festival?", a: "It is held on the Florida Strawberry Festival grounds in Plant City, between Tampa and Lakeland." }),
      freeze({ q: "Do headline concerts require a separate ticket from gate admission?", a: "Yes. General gate admission covers the grounds, exhibits and free entertainment, while headline grandstand concerts require their own separate ticket alongside gate admission." }),
      freeze({ q: "Where should I stay for the Strawberry Festival?", a: "Plant City has a few hotels, and Lakeland and Brandon have more within a short drive. The hotel picks on this page are top rated stays nearby." }),
    ]),
    quickPlan: freeze({
      access: "Gate admission covers exhibits and free entertainment; headline concerts, rides and official parking cost extra.",
      crowdTip: "Arrive at Gate 1 near 10 a.m. for shorter shortcake and exhibit lines.",
      rainBackup: "Rain backup: indoor Parke Exhibit Building and craft halls in Plant City.",
      bestFor: "Strawberry shortcake, live concerts, families and craft exhibits",
      baseArea: "Plant City and downtown Lakeland",
    }),
    demand: freeze({ keyword: "florida strawberry festival", avg: Object.freeze([19875, 53900, 91500, 5000, 4250, 6525, 3725, 2950, 4325, 4075, 9475, 18850]), yoy: -25, also: "strawberry festival plant city", alsoPeak: 79750 }),
    related: Object.freeze([
      freeze({ href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" }),
      freeze({ href: "/florida/weekend/gasparilla-tampa", label: "Gasparilla weekend in Tampa" }),
      freeze({ href: "/spring-break-in-florida/tampa-bay", label: "Spring break in Tampa Bay" }),
      freeze({ href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training guide" }),
      freeze({ href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" }),
      freeze({ href: "/things-to-do/tampa", label: "Things to do in Tampa" }),
      freeze({ href: "/restaurants/tampa", label: "Best restaurants in Tampa" }),
    ]),
  }),
  freeze({
    slug: "daytona-500",
    city: "Daytona Beach",
    area: "Daytona Beach",
    season: "Speedweeks",
    title: "Daytona 500 Weekend",
    h1: "Daytona 500 weekend: the plan",
    metaTitle: "Daytona 500 Weekend: Plan, Parking, Hotels | Wayfind",
    description: "A Friday to Sunday plan for the Daytona 500: race day timing, parking, where to eat in Daytona Beach and hotels near the speedway.",
    lede: "Searches for Daytona 500 tickets are up sharply this year, and February is when they peak. Here is race weekend: when to arrive, how to beat the traffic, where to eat and where to sleep.",
    events: freeze({ race: "daytona-500" }),
    anchor: Object.freeze(["race"]),
    hero: "race",
    picks: Object.freeze(["race"]),
    days: Object.freeze([
      freeze({ label: "Friday", items: Object.freeze([
        freeze({ when: "Evening", text: "Arrive, check in and eat.", dinner: true }),
      ]) }),
      freeze({ label: "Saturday", items: Object.freeze([
        freeze({ when: "Day", text: "Daytona Beach day. Walk the beach and the boardwalk, then eat early so you sleep before race day." }),
      ]) }),
      freeze({ label: "Sunday", items: Object.freeze([
        freeze({ when: "Race day", needs: "race", text: "{name:race} at {venue:race}. The green flag drops in the afternoon, and the pre-race shows start hours earlier." }),
      ]) }),
    ]),
    dinner: Object.freeze([
      freeze({ label: "Daytona Beach", lat: 29.1852, lng: -81.069, radiusMi: 5 }),
    ]),
    stay: freeze({ label: "Near the speedway", lat: 29.1852, lng: -81.069 }),
    tours: Object.freeze([]),
    tips: Object.freeze([
      freeze({ from: "race", field: "parking_tip" }),
      freeze({ from: "race", field: "insider_tip" }),
    ]),
    faq: Object.freeze([
      freeze({ q: "When is the Daytona 500?", a: "The next Daytona 500 is {dates:race} at Daytona International Speedway.", needs: ["race"] }),
      freeze({ q: "What time does the Daytona 500 start?", a: "The green flag drops in the afternoon, and the pre-race shows start hours earlier. Plan to be at the speedway well before the start." }),
      freeze({ q: "How early should I arrive for the Daytona 500?", a: "Arrive hours before the afternoon green flag so you clear International Speedway Boulevard traffic, find your lot and catch pre-race fan zone activity." }),
      freeze({ q: "Where should I stay for the Daytona 500?", a: "Stay as close to the speedway as you can to avoid race day traffic, and book early. The hotel picks on this page are top rated stays near the speedway." }),
    ]),
    quickPlan: freeze({
      access: "Grandstand seats, pre-race passes and speedway parking are ticketed through Daytona International Speedway.",
      crowdTip: "Arrive hours before the afternoon green flag to clear International Speedway Boulevard traffic.",
      rainBackup: "Rain backup: track official speedway weather calls and keep Beach Street shops handy.",
      bestFor: "NASCAR fans, Speedweeks travelers and motorsports groups",
      baseArea: "Near Daytona International Speedway and Daytona Beach",
    }),
    demand: freeze({ keyword: "daytona 500 tickets", avg: Object.freeze([38450, 99000, 5750, 4200, 5375, 6850, 9150, 27950, 9850, 11275, 16825, 33675]), yoy: 241, also: "daytona 500", alsoPeak: 3290000 }),
    related: Object.freeze([
      freeze({ href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" }),
      freeze({ href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend" }),
      freeze({ href: "/spring-break-in-florida/space-coast-daytona", label: "Spring break in Daytona and Space Coast" }),
      freeze({ href: "/valentines-day-in-florida", label: "Valentine's Day in Florida" }),
      freeze({ href: "/guides/angell-phelps-chocolate-daytona-beach", label: "Angell & Phelps chocolate viewing in Daytona Beach" }),
      freeze({ href: "/things-to-do/orlando", label: "Things to do in Orlando" }),
      freeze({ href: "/restaurants/orlando", label: "Best restaurants in Orlando" }),
    ]),
  }),
]);

const BY_SLUG = new Map(WEEKEND_ITINERARIES.map((it) => [it.slug, it]));

export function weekendItinerary(slug) {
  return BY_SLUG.get(String(slug || "")) || null;
}

export function weekendSeriesIds() {
  return [...new Set(WEEKEND_ITINERARIES.flatMap((it) => Object.values(it.events)))];
}

/** The itinerary that covers an event series, for links from event pages. */
export function weekendForSeries(seriesId) {
  const id = String(seriesId || "");
  if (!id) return null;
  return WEEKEND_ITINERARIES.find((it) => Object.values(it.events).includes(id)) || null;
}

// ---------- dates ----------

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toUtc(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function toIso(dt) {
  return utcCalendarDateKey(dt);
}
function addDays(iso, n) {
  const dt = toUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return toIso(dt);
}

export function shortDay(iso) {
  if (!ISO.test(String(iso || ""))) return "";
  const dt = toUtc(iso);
  return `${WEEKDAYS[dt.getUTCDay()]}, ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

/** "Fri, Jan 29 to Sun, Jan 31, 2027" */
export function weekendLabel(w) {
  if (!w || !ISO.test(w.fri) || !ISO.test(w.sun)) return "";
  return `${shortDay(w.fri)} to ${shortDay(w.sun)}, ${w.sun.slice(0, 4)}`;
}

function eventWindow(row) {
  if (!row || !ISO.test(String(row.start_date || ""))) return null;
  const end = ISO.test(String(row.end_date || "")) ? row.end_date : row.start_date;
  return { start: row.start_date, end };
}

/**
 * The suggested Friday to Sunday. For each anchor event that has an upcoming
 * edition, the weekend must touch every day the event offers inside it:
 * a one or two day event (a parade, a race) sets the weekend around itself;
 * a season (lights running for weeks) takes the first full Friday to Sunday
 * inside the season, on or after today. When the anchors cannot all fit one
 * weekend, the first anchor alone decides. Null when no anchor has an edition.
 */
export function suggestedWeekend(rowsByKey, anchorKeys, today) {
  if (!ISO.test(String(today || ""))) return null;
  const wins = (anchorKeys || []).map((k) => eventWindow(rowsByKey && rowsByKey[k])).filter(Boolean);
  if (!wins.length) return null;
  const fit = (list) => {
    const lo = list.reduce((m, w) => (w.start > m ? w.start : m), today);
    const hi = list.reduce((m, w) => (w.end < m ? w.end : m), "9999-12-31");
    const spans = list.map((w) => (toUtc(w.end) - toUtc(w.start)) / 86400000);
    if (spans.some((d) => d <= 3)) {
      // Short event: the weekend wrapping its first day still to come.
      const day = list.reduce((m, w) => (w.start > m ? w.start : m), "0000-01-01");
      const first = day < today ? today : day;
      const dow = toUtc(first).getUTCDay();
      const back = dow === 5 ? 0 : dow === 6 ? 1 : dow === 0 ? 2 : null;
      const fri = back == null ? addDays(first, (5 - dow + 7) % 7) : addDays(first, -back);
      const sun = addDays(fri, 2);
      return list.every((w) => w.end >= fri && w.start <= sun) ? { fri, sun } : null;
    }
    let fri = addDays(lo, (5 - toUtc(lo).getUTCDay() + 7) % 7);
    for (let i = 0; i < 60; i++, fri = addDays(fri, 7)) {
      const sun = addDays(fri, 2);
      if (sun > hi) return null;
      if (fri >= lo) return { fri, sun };
    }
    return null;
  };
  return fit(wins) || fit([wins[0]]);
}

// ---------- copy tokens ----------

/**
 * Fill {name:k} {dates:k} {venue:k} {weekend}. Returns null when a referenced
 * event or the weekend is missing, so the caller drops the line instead of
 * showing a blank. `names` render as plain text here; the page links them.
 */
export function fillTokens(text, ctx) {
  let missing = false;
  const out = String(text || "").replace(/\{(name|dates|venue|weekend)(?::([a-z]+))?\}/g, (_, kind, key) => {
    if (kind === "weekend") {
      const label = ctx && ctx.weekend ? weekendLabel(ctx.weekend) : "";
      if (!label) missing = true;
      return label;
    }
    const ev = ctx && ctx.events && ctx.events[key];
    if (!ev) { missing = true; return ""; }
    const v = kind === "name" ? ev.name : kind === "dates" ? ev.datesLong : ev.venue;
    if (!v) missing = true;
    return v || "";
  });
  return missing ? null : out;
}

/** Split a filled line into text and {name:k} link parts, for rendering. */
export function tokenParts(text) {
  const parts = [];
  const rx = /\{name:([a-z]+)\}/g;
  let last = 0;
  let m;
  const src = String(text || "");
  while ((m = rx.exec(src))) {
    if (m.index > last) parts.push({ text: src.slice(last, m.index) });
    parts.push({ key: m[1] });
    last = m.index + m[0].length;
  }
  if (last < src.length) parts.push({ text: src.slice(last) });
  return parts;
}

/** Dates in words: "Saturday, Jan 30, 2027" / "Nov 13, 2026 to Jan 3, 2027". */
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function longDates(row) {
  const w = eventWindow(row);
  if (!w) return "";
  const one = (iso) => {
    const dt = toUtc(iso);
    return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
  };
  if (w.start === w.end) return `${DAY_NAMES[toUtc(w.start).getUTCDay()]}, ${one(w.start)}`;
  return `${one(w.start)} to ${one(w.end)}`;
}

// ---------- demand chart ----------

export const MONTH_LABELS = Object.freeze(["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]);
export const MONTH_NAMES = Object.freeze(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);

export function demandSummary(demand) {
  if (!demand || !Array.isArray(demand.avg) || demand.avg.length !== 12) return null;
  const max = Math.max(...demand.avg);
  const peak = demand.avg.indexOf(max);
  // First month that reaches a quarter of the peak, walking back from it.
  let rise = peak;
  for (let i = 1; i < 12; i++) {
    const m = (peak - i + 12) % 12;
    if (demand.avg[m] >= max / 4) rise = m; else break;
  }
  return { max, peak, rise, peakName: MONTH_NAMES[peak], riseName: MONTH_NAMES[rise] };
}

export function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return (Math.round(v / 1e5) / 10).toString().replace(/\.0$/, "") + "M";
  if (v >= 1e4) return Math.round(v / 1e3) + "K";
  if (v >= 1e3) return (Math.round(v / 100) / 10).toString().replace(/\.0$/, "") + "K";
  return String(Math.round(v));
}

/**
 * The lead photo for an itinerary: its named hero event when that event has a
 * photo, else the first top pick with one, else any of its events with one.
 * A hero event with no photo never wins, so no page or hub card leads with an
 * empty box while another of its events has a real photo.
 */
// A stored photo (/api/photo/stored/<id>?v=<sha256>) is one exact image and
// renders as a plain <img>. Any other /api/photo source that names a place is
// a Google place photo, served only through the credited card lane: a bare
// <img> answers 404 "no photo" for it (Gasparilla, Manatee season, Dec 5).
// That lane draws its own author credit on the photo, so the page adds none.
const STORED_PHOTO_RX = /^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/;
export function weekendPhotoUsesLane(src) {
  const s = String(src || "");
  return !!s && !STORED_PHOTO_RX.test(s) && !!cardPhotoRequest(s);
}

export function weekendHero(it, events) {
  const has = (e) => !!(e && e.image);
  if (!it || !events) return null;
  if (has(events[it.hero])) return events[it.hero];
  for (const k of it.picks || []) if (has(events[k])) return events[k];
  return Object.values(events).find(has) || null;
}

/**
 * Answer-first 40 to 60 word quick summary for a weekend itinerary, built strictly
 * from verified live event dates (when announced) plus timeless organizer facts.
 */
export function weekendQuickSummary(it, { weekend = null } = {}) {
  if (!it || !it.quickPlan) return null;
  const label = weekendLabel(weekend);
  const whenLine = label
    ? `${it.title} runs ${label}.`
    : `${it.title} dates are posted once the official organizer announces the next edition.`;
  return [whenLine, it.quickPlan.access, it.quickPlan.crowdTip, it.quickPlan.rainBackup].filter(Boolean).join(" ");
}

/** Semantic HTML quick-facts table rows with 100% live date/price parity. */
export function weekendQuickTableRows(it, { events = {}, weekend = null } = {}) {
  if (!it || !it.quickPlan) return [];
  const label = weekendLabel(weekend);
  const picks = (it.picks || []).map((k) => events[k]).filter(Boolean);
  const priceNotes = picks.map((ev) => {
    if (ev.soldOut) return `${ev.name}: sold out`;
    if (ev.free) return `${ev.name}: free`;
    if (ev.priceFrom) return `${ev.name}: from $${ev.priceFrom}`;
    return null;
  }).filter(Boolean);
  return [
    { label: "Verified Weekend", value: label || "Next edition dates announced by organizer" },
    { label: "Area & Base", value: it.quickPlan.baseArea || it.area },
    { label: "Free vs Ticketed", value: priceNotes.length ? `${priceNotes.join("; ")}. ${it.quickPlan.access}` : it.quickPlan.access },
    { label: "Parking & Crowd Tip", value: it.quickPlan.crowdTip },
    { label: "Rain / Backup", value: it.quickPlan.rainBackup },
    { label: "Best For", value: it.quickPlan.bestFor },
  ];
}
