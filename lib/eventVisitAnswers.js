// Visitor questions checked against the linked organizers on December 14, 2026.
// One edition only. The title, search description and on-page answer travel
// together so a date or status change falls back to the current listing.
import { ticketsUnavailable } from "./ticketAvailability.js";

export const EVENT_VISIT_ANSWERS = {
  // City route and festival package terms checked December 28, 2026.
  "lakeland-mlk-parade-2027": {
    city: "Lakeland", start: "2027-01-16", end: "2027-01-16",
    title: "Lakeland MLK Parade 2027 Route and Start Time",
    description: "Lakeland’s MLK parade starts at 1 p.m. on January 16 at Providence Road and 10th Street. Follow the route along 10th to MLK Jr. Avenue and Silver Street.",
    hook: "The Lakeland MLK parade starts at 1 p.m. Eastern on Saturday, January 16, at Providence Road and 10th Street.",
    reason: "To see the turn by the judges, head to 10th Street and Martin Luther King Jr. Avenue. The parade turns right there and finishes at Silver Street.",
    when: "Saturday, January 16, 2027 at 1 p.m. Eastern",
    facts: {
      venue: "Parade start on 10th Street",
      address: "Providence Road & 10th Street, Lakeland, FL",
      schedule_note: "The City of Lakeland also broadcasts the parade live.",
    },
    faq: [
      { topic: "route", q: "Where does the 2027 Lakeland MLK parade start?",
        a: "The parade starts at Providence Road and 10th Street at 1 p.m. Eastern on January 16. It follows 10th Street, turns right on Martin Luther King Jr. Avenue and ends at Silver Street.",
        source_url: "https://www.lakelandgov.net/departments/parks-recreation-and-cultural-arts/martin-luther-king-jr-parade/" },
      { topic: "other", q: "Where is the judges’ area?",
        a: "The judges sit at the turn from 10th Street onto Martin Luther King Jr. Avenue. The directions above point to the start of the route.",
        source_url: "https://www.lakelandgov.net/departments/parks-recreation-and-cultural-arts/martin-luther-king-jr-parade/" },
    ],
  },
  // https://www.napleswinefestival.com/about-the-festival/ confirms Jan 29–31.
  "naples-winter-wine-festival-2027": {
    city: "Naples", start: "2027-01-29", end: "2027-01-31",
    title: "Naples Winter Wine Festival 2027 Ticket Packages",
    description: "Naples Winter Wine Festival runs January 29–31, 2027. Packages cost $17,500 for two or $40,000 for four. The festival sells full weekend packages only.",
    hook: "For January 29–31, 2027, the Naples Winter Wine Festival lists two full weekend packages. Double Magnum costs $17,500 for two guests. Jeroboam costs $40,000 for four.",
    reason: "Both packages include a vintner dinner, reserved auction seats and Sunday brunch. If four friends want to dine together, Jeroboam guarantees the same dinner for all four.",
    when: "Friday, January 29 through Sunday, January 31, 2027",
    facts: {
      christmas_price_line: "$17,500 for two or $40,000 for four. Full festival packages only.",
      schedule_note: "Use the festival’s ticket inquiry page to ask about a package. Individual events are not sold separately.",
    },
    faq: [
      { topic: "cost", q: "Can I buy a ticket just for the Naples wine auction?",
        a: "The organizer sells full festival packages only. Double Magnum is $17,500 for two guests and Jeroboam is $40,000 for four. Both include reserved auction seats.",
        source_url: "https://www.napleswinefestival.com/ticket-inquiry/" },
      { topic: "other", q: "What is the difference between the two packages?",
        a: "Jeroboam guarantees that all four guests attend the same vintner dinner. Double Magnum includes dinner for two.",
        source_url: "https://www.napleswinefestival.com/ticket-inquiry/" },
    ],
  },
  // Checked 2026-12-15: https://gasparillapiratefest.com/pirate-fest-schedule-of-events/
  // and https://gasparillapiratefest.com/parade-of-pirates/. "gasparilla 2027" is
  // about 2,900 US searches a month in December and "when is gasparilla 2027"
  // about 880 (Ubersuggest). Search Console shows this page for "when does the
  // gasparilla parade start", "how long is gasparilla parade" and "where does the
  // gasparilla parade start", which the page answered with a date alone.
  "gasparilla-pirate-fest-2027": {
    city: "Tampa", start: "2027-01-30", end: "2027-01-30",
    title: "Tampa Gasparilla Parade 2027: Pirate Fest, Jan 30, Free",
    description: "Gasparilla 2027 is Saturday, Jan. 30 in Tampa. The ship sails at 11:30 a.m. and the free parade runs 2 to 6 p.m. from Bay to Bay Blvd to downtown.",
    hook: "Gasparilla 2027 is Saturday, January 30. The pirate ship sets sail at 11:30 a.m. and docks downtown around 1 p.m., then the free Parade of Pirates runs from 2 to 6 p.m.",
    reason: "It has been happening since 1904 and it is completely sincere. There is nothing else like it in America.",
    when: "Saturday, Jan 30, 2027. Invasion 11:30 a.m. to 1 p.m., parade 2 to 6 p.m.",
    facts: { schedule_note: "Pirate Fest runs 10 a.m. to 8 p.m. downtown, with stages at Curtis Hixon Waterfront Park and MacDill Park. The organizer says times can change." },
    faq: [
      { topic: "when", q: "What time does the Gasparilla parade start in 2027?",
        a: "The Parade of Pirates starts at 2 p.m. on Saturday, January 30, 2027 and runs until 6 p.m. That is when it leaves Bay to Bay Boulevard, so it reaches downtown later.",
        source_url: "https://gasparillapiratefest.com/parade-of-pirates/" },
      { topic: "other", q: "What time is the Gasparilla pirate invasion?",
        a: "The invasion runs from 11:30 a.m. to 1 p.m. The ship docks at the Tampa Convention Center around 1 p.m., about an hour before the parade.",
        source_url: "https://gasparillapiratefest.com/pirate-fest-schedule-of-events/" },
      { topic: "route", q: "Where does the Gasparilla parade start and end?",
        a: "It starts at Bay to Bay Boulevard and Bayshore Boulevard, follows Bayshore to Brorein Street, turns north on Ashley Drive and ends at Cass Street downtown.",
        source_url: "https://gasparillapiratefest.com/parade-of-pirates/" },
      { topic: "duration", q: "How long is the Gasparilla parade?",
        a: "The route is 4.5 miles and the parade is scheduled for four hours, 2 to 6 p.m. Pirate Fest itself runs from 10 a.m. to 8 p.m.",
        source_url: "https://gasparillapiratefest.com/parade-of-pirates/" },
      { topic: "cost", q: "Is Gasparilla free?",
        a: "Yes. Watching the invasion and the parade is free. Reserved seats are optional and sold separately by the organizer at GasparillaTreasures.com. Early bird bleacher prices start at $50 a person through December 31, 2026.",
        source_url: "https://gasparillapiratefest.com/?p=1910" },
    ],
  },
  // Checked 2026-12-15: https://gasparillapiratefest.com/?p=661 (schedule) and
  // https://gasparillapiratefest.com/?p=639 (route).
  "childrens-gasparilla-2027": {
    city: "Tampa", start: "2027-01-23", end: "2027-01-23",
    title: "Children's Gasparilla 2027 Tampa: Jan 23, 3:30 PM, Free",
    description: "Children's Gasparilla 2027 is Saturday, Jan. 23 in Tampa. The free, alcohol-free parade runs 3:30 to 6:15 p.m. on Bayshore, with fireworks at 7 p.m.",
    hook: "Children's Gasparilla is Saturday, January 23, 2027. The free, alcohol-free parade runs along Bayshore Boulevard from 3:30 to 6:15 p.m., with fireworks at 7 p.m.",
    reason: "Come at noon for the air show and the bike rodeo, or come for the parade and stay for the fireworks. It is the family version of Gasparilla, one week before the big one.",
    when: "Saturday, Jan 23, 2027. Air show from noon, parade 3:30 to 6:15 p.m., fireworks 7 p.m.",
    facts: { schedule_note: "The day runs noon to 7:30 p.m. The Preschooler's Stroll is 1:30 to 2:30 p.m. and needs advance registration. The organizer says times can change." },
    faq: [
      { topic: "when", q: "What time is the Children's Gasparilla parade in 2027?",
        a: "The parade runs from 3:30 to 6:15 p.m. on Saturday, January 23, 2027. The air show and bike rodeo start at noon and the fireworks start at 7 p.m.",
        source_url: "https://gasparillapiratefest.com/?p=661" },
      { topic: "route", q: "Where does the Children's Gasparilla parade start and end?",
        a: "It starts at Bay to Bay Boulevard and Bayshore Boulevard and runs 1.5 miles along Bayshore to Edison Avenue.",
        source_url: "https://gasparillapiratefest.com/?p=639" },
      { topic: "cost", q: "Is Children's Gasparilla free?",
        a: "Yes. Watching the parade, air show and fireworks is free. Reserved seats are optional and sold separately by the organizer.",
        source_url: "https://gasparillapiratefest.com/?p=639" },
      { topic: "rules", q: "Is alcohol allowed at Children's Gasparilla?",
        a: "No. The organizer runs it as an alcohol-free event.",
        source_url: "https://gasparillapiratefest.com/?p=639" },
    ],
  },
  // https://www.plantationbaptist.org/events/237949931 and https://www.plantationbaptist.org/events/237950105
  // Checked 2026-12-14. The church pages list no admission price or ticket rule,
  // so this entry never says free, paid or ticketed.
  "plantation-baptist-christmas-lights-acres-2026": {
    city: "Plantation", start: "2026-12-03", end: "2026-12-27",
    title: "Christmas Lights in the Acres 2026 | Plantation Dec 16–27",
    description: "Plantation Baptist’s Christmas Lights in the Acres: 6–10 p.m. Dec. 16–23 and 26–27, none listed Dec. 24–25. Use the new church lot at 11700 NW 28th Ct.",
    hook: "The lights at Plantation Baptist Church move in time with the music. The nights are December 16 to 23 and December 26 to 27, from 6 to 10 p.m.",
    reason: "Use the new church parking lot at 11700 NW 28th Court. The church calendar lists no lights on Christmas Eve or Christmas Day. Check the church’s Christmas Lights Facebook page for changes before you leave.",
    when: "Dec 16 to 23 and Dec 26 to 27, 2026, 6 to 10 p.m.",
    facts: {
      address: "11700 NW 28th Court, Plantation, FL 33323",
      venue: "Plantation Baptist Church",
    },
  },
  // https://www.suwanneelights.com/ and https://suwanneelights.com/tickets
  "suwannee-lights-2026": {
    city: "Live Oak", start: "2026-11-24", end: "2026-12-30",
    title: "Suwannee Lights 2026 in Live Oak | Hours & Prices",
    description: "Drive the Suwannee Lights trail nightly from 6 to 10 p.m. through Dec. 30. Online adult tickets are $8 Sunday to Thursday, $10 Friday and $15 Saturday.",
    hook: "Start in your car at Spirit of the Suwannee Music Park. After the light trail, park and walk to the Craft Village for cocoa, s’mores and vendors.",
    reason: "For two adults, the online admission price is $16 Sunday through Thursday, compared with $30 on Saturday. The gate price is higher.",
    facts: {
      address: "3076 95th Drive, Live Oak, FL 32060",
      price_kind: "paid",
      is_free: false,
      price_label: "Paid",
      price_note: "Online adults $8 Sunday to Thursday, $10 Friday, $15 Saturday. Ages 4 to 12 pay $2. Ages 3 and under free. Gate prices are higher.",
    },
  },
  // https://www.winkwinkmodernlounge.com/misfit
  "misfit-bar-wink-wink-holiday-2026": {
    city: "Sarasota", start: "2026-11-13", end: "2026-12-31",
    title: "Wink Wink Misfit Christmas Bar 2026 in Sarasota",
    description: "Sarasota’s Misfit Bar runs Nov. 13 through Dec. 31 at The Sarasota Modern. See the decor during lounge hours or come after 5 p.m. for the holiday menu.",
    hook: "At Wink Wink, you can see the Christmas decorations during regular lounge hours. The themed cocktails and bites start after 5 p.m.",
    reason: "Walk-ins are welcome. If you’re bringing a group, reserve ahead so you can make the holiday menu part of dinner at The Sarasota Modern.",
    when: "Nov 13 through Dec 31, 2026",
    facts: {
      schedule_note: null,
    },
  },
  // https://www.visitstpeteclearwater.com/event/treasure-island-new-years-fireworks/48731
  "nye-fireworks-on-treasure-island-2026": {
    city: "Treasure Island", start: "2026-12-31", end: "2026-12-31",
    title: "Treasure Island New Year’s Eve 2026 Free Fireworks",
    description: "Watch free New Year’s Eve fireworks from Gulf Front Park beach, 10400 Gulf Blvd. The Treasure Island show begins just after 11:59 p.m. on Dec. 31.",
    hook: "Head to the beach at Gulf Front Park before midnight on December 31. The city’s fireworks start just after 11:59 p.m.",
    reason: "Use 10400 Gulf Boulevard for the beach access. Leave time to get from the street to the sand before the countdown.",
    facts: {
      schedule_note: null,
    },
  },
  // https://smpsjax.com/events/
  "san-marco-luminaria-2026": {
    city: "Jacksonville", start: "2026-12-19", end: "2026-12-19",
    title: "San Marco Luminaria 2026 in Jacksonville, Dec 19 at 6 PM",
    description: "San Marco’s luminaria starts Saturday, Dec. 19 at 6 p.m. Start at San Marco Square in Jacksonville and walk the surrounding lantern-lined streets.",
    hook: "San Marco’s 2026 luminaria starts at 6 p.m. on Saturday, December 19. San Marco Square is a starting point for a walk through the neighborhood.",
    reason: "Allow time for the side streets. The lanterns continue beyond the square, where neighbors line their own blocks with lights.",
    facts: {
      venue: "San Marco Square and surrounding streets",
      address: "San Marco Square, Jacksonville, FL",
      start_time: "18:00:00",
      schedule_note: null,
    },
  },
  // https://www.semtribefair.com/ and https://semtribefair.com/wp-content/uploads/2026/08/2027_TFPowWow_Flyer_WEBv01.pdf
  "seminole-tribal-fair-and-pow-wow-2027": {
    city: "Hollywood", start: "2027-02-05", end: "2027-02-07",
    title: "Seminole Tribal Fair & Pow Wow 2027 | Free Feb 5–7",
    description: "See dance and drum groups at Hard Rock Live in Hollywood, Florida, Feb. 5–7. Admission is free. Grand Entry is at noon on Friday and Saturday.",
    hook: "Plan around the noon Grand Entry on Friday, February 5 or Saturday, February 6 at Hard Rock Live in Hollywood.",
    reason: "Arrive before noon to see the dancers enter together. Leave time afterward for the drum groups and Seminole arts at the three-day fair.",
    facts: {
      schedule_note: null,
    },
  },
  // https://www.frrm.org/north-pole-express/
  "frrm-north-pole-express-2026": {
    city: "Parrish", start: "2026-11-27", end: "2026-12-22",
    title: "Parrish North Pole Express 2026 | Tickets & Train Times",
    description: "Compare North Pole Express tickets from Parrish through Dec. 22. The 5:15 and 7:15 p.m. trains return around 9 and 11 p.m. Parking at the museum is free.",
    hook: "The North Pole Express is a Florida Railroad Museum holiday train with cocoa and cookies. For younger children, choose the 5:15 p.m. train to get back around 9 p.m.",
    reason: "Book your group together if you want to sit together. Allow 45 to 60 minutes before departure for parking and check-in at the Florida Railroad Museum.",
  },
  // https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Tree-Lighting-Ceremony
  "kissimmee-festival-of-lights-2026": {
    city: "Kissimmee", start: "2026-11-28", end: "2027-01-06",
    title: "Free Kissimmee Festival of Lights 2026 to Jan 6",
    description: "See free downtown Kissimmee lights through Jan. 6, 2027. Start at City Hall, 101 Church St. The tree lighting and parade were separate one-night events.",
    hook: "Use Kissimmee City Hall at 101 Church Street as your landmark for a downtown lights walk through January 6, 2027.",
    reason: "The tree lighting took place November 28 and the parade was December 12. You can still see the lights on another evening without planning around either start time.",
    when: "Nov 28, 2026 through Jan 6, 2027",
    facts: {
      official_event_url: "https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Tree-Lighting-Ceremony",
      schedule_note: null,
      insider_tip: "Walk downtown after dusk, starting at City Hall. The parade and tree lighting were separate events.",
    },
  },
  // https://www.clewistonsugarfestival.com/ (home, /attractions and /faq), checked 2026-12-14.
  // The site's general FAQ hours look carried over from 2026, so no 2027 hours or parking claim here.
  "clewiston-sugar-festival-2027": {
    city: "Clewiston", start: "2027-03-12", end: "2027-03-13",
    title: "Clewiston Sugar Festival 2027: Free Mar 12–13, Diamond Rio",
    description: "Free Clewiston Sugar Festival, Mar. 12–13 at Civic Park, 162 Royal Palm Ave. Diamond Rio and Ashley Cooke play Mar. 13. No tickets are required.",
    hook: "Friday, March 12 is the kickoff. Diamond Rio and Ashley Cooke headline Saturday, March 13 at Civic Park. Concerts are free and no tickets are required.",
    reason: "The free Kids Carnival runs Friday from 5:30 to 9:30 p.m. and Saturday from 10 a.m. to 5:30 p.m., and a waiver is required. Sugar Express train rides run both days. Check the festival lineup for performance times.",
    facts: {
      address: "162 Royal Palm Avenue, Clewiston, FL 33440",
      venue: "Civic Park",
      price_kind: "free",
      price_label: "Free",
      price_note: "Free and family friendly. Concerts are free and no tickets are required. The Kids Carnival is free with a signed waiver.",
      is_free: true,
      admission_offer: "free_admission",
      price_min: 0,
      schedule_note: null,
    },
  },
  // https://semgulf.com/murder-mysteries/ and https://semgulf.com/faq/ and https://semgulf.com/location/
  "seminolegulf-northpolenoir-fortmyers-2026": {
    city: "Fort Myers", start: "2026-11-18", end: "2026-12-23",
    title: "Fort Myers Christmas Dinner Train 2026 | North Pole Noir",
    description: "Board the North Pole Noir mystery train in Fort Myers for a five-course dinner. Compare departure times, fares and the minimum age before booking.",
    hook: "North Pole Noir is a five-course dinner and murder mystery aboard a moving train. The ride lasts about 3½ hours, and the humor is aimed at adults.",
    reason: "Allow at least 45 minutes to check in at Colonial Station. For the final regular train on Wednesday, December 23 at 6:30 p.m. Eastern, arrive by 5:45 p.m.",
    facts: {
      address: "2805 Colonial Blvd, Fort Myers, FL 33966",
      minimum_age: 8,
      audience: null,
      audience_label: "Ages 8 and up, mature humor",
    },
  },
  // https://floridaballet.org/thenutcracker
  "florida-ballet-nutcracker-2026": {
    city: "Jacksonville", start: "2026-12-18", end: "2026-12-20",
    title: "The Nutcracker at UNF 2026 | Nutshell & Full Shows",
    description: "Florida Ballet at UNF, Dec. 18–20 in Jacksonville. Nutcracker in a Nutshell lasts 50 minutes. See Act 1 Friday at 10:30 a.m. or Act 2 Saturday at noon.",
    hook: "Nutcracker in a Nutshell at UNF is a 50-minute performance of one act. Friday, December 18 at 10:30 a.m. features Act 1. Saturday, December 19 at noon features Act 2.",
    reason: "Choose the full production if you want the party scene and the Land of Sweets in one visit. Check that your ticket says UNF Fine Arts Center in Jacksonville.",
    facts: {
      schedule_note: null,
      christmas_price_line: "Prices vary by performance. Choose the full ballet or a Nutshell show on the Florida Ballet ticket page.",
    },
  },
  // https://www.defuniaksprings.net/1097/Christmas-Reflections
  "christmas-reflections-defuniak-springs-2026": {
    city: "DeFuniak Springs", start: "2026-11-27", end: "2026-12-31",
    title: "Christmas Reflections 2026 Free Walk or $5 a Rider",
    description: "Walk Lake DeFuniak for free or drive for $5 per person, free for ages 5 and under. Open nightly 5:30–9 p.m. Central through Dec. 31, weather permitting.",
    hook: "Walk around Lake DeFuniak for free to stop at the reflections you like. For the drive, the city charges $5 per person, with children 5 and under riding free.",
    reason: "Two adults and a child age 5 pay $10 to drive through. The last car enters at 9 p.m. Central, weather permitting. Hayrides are a separate activity.",
  },
  // https://www.tallahasseeballet.org/nutcracker
  "tallahassee-ballet-nutcracker-2026": {
    city: "Tallahassee", start: "2026-12-19", end: "2026-12-20",
    title: "Tallahassee Nutcracker 2026 | Dec 19–20 Showtimes",
    description: "Compare Tallahassee Ballet’s 10:30 a.m. short shows with live orchestra performances on Dec. 19 at 7:30 p.m. and Dec. 20 at 2:30 p.m. at Ruby Diamond.",
    hook: "At Ruby Diamond Concert Hall, the 10:30 a.m. performances on both December 19 and 20 are shorter versions of The Nutcracker.",
    reason: "For the full ballet with a live orchestra, choose Saturday at 7:30 p.m. or Sunday at 2:30 p.m. Sunday lets you hear the orchestra without a late night.",
    facts: {
      schedule_note: null,
    },
  },
  // https://www.palmcoast.gov/newsroom/home/details/2026-starlight-parade and https://www.flaglerrotary.org/
  "fantasy-lights-festival-palm-coast-2026": {
    city: "Palm Coast", start: "2026-11-28", end: "2026-12-30",
    title: "Free Palm Coast Fantasy Lights 2026 to Dec 30",
    description: "Walk Fantasy Lights in Central Park at Town Center from 6:30 to 9 p.m. nightly through Dec. 30. Admission is free and donations are optional.",
    hook: "You can walk Palm Coast’s Fantasy Lights any evening through December 30. The displays are in Central Park at Town Center from 6:30 to 9 p.m.",
    reason: "The Starlight Parade was a one-night event on December 12. For a quieter visit focused on the lights, pick a separate evening and explore at your own pace.",
    facts: {
      schedule_note: null,
    },
  },
  // https://www.eventbrite.com/e/cottom-farm-christmas-village-nights-tickets-2000483410733
  "weirsdale-cottom-farm-christmas-village-2026": {
    city: "Weirsdale", start: "2026-12-04", end: "2026-12-24",
    title: "Cottom Farm Christmas Village 2026 Dates & Prices",
    description: "Cottom Farm in Lady Lake opens 6–9 p.m. Dec. 4–6 and 11–24. Admission is $12 per person, free for ages 3 and under. Parking is free.",
    hook: "Use the farm’s ticket address, 4650 Marion County Road in Lady Lake. Admission covers the train and bounce houses, and parking is free.",
    reason: "Plan time to sign the waiver before the kids head for the train or bounce houses. Children age 3 and under enter free.",
    facts: {
      city: "Lady Lake",
    },
  },
  // https://pensacolachristmasmarket.com/
  "pensacola-christmas-market-2026": {
    city: "Pensacola", start: "2026-12-14", end: "2026-12-23",
    title: "Pensacola Christmas Market 2026 | Free Dec 14–23",
    description: "Pensacola Christmas Market opens at 3 p.m. Dec. 14–17 and 11 a.m. Dec. 18–23. Free entry at Museum Plaza. Closes at 9 p.m. Central.",
    hook: "The free market at Museum Plaza opens at 3 p.m. December 14 to 17 and at 11 a.m. December 18 to 23. Both schedules end at 9 p.m. Central.",
    reason: "For a daytime visit, choose December 18 or later. Use 500 Commendencia Street for event parking and 300 S Tarragona Street for the market itself.",
    when: "Dec 14 to 17, 3 to 9 p.m. and Dec 18 to 23, 11 a.m. to 9 p.m. Central, 2026",
    facts: {
      schedule_note: null,
      parking_tip: "Event parking is at 500 Commendencia Street, Pensacola, FL 32502.",
    },
  },
  // https://stpetepier.org/signature-event/nye-on-the-pier/
  "nye-on-the-pier-st-petersburg-2026": {
    city: "St. Petersburg", start: "2026-12-31", end: "2027-01-01",
    title: "St. Pete Pier New Year’s Eve 2026 | Free Fireworks",
    description: "Kids dance at 8 p.m. and family fireworks start at 9 on Dec. 31 at St. Pete Pier. Stay for the midnight fireworks. General admission is free.",
    hook: "St. Pete Pier has two New Year’s Eve fireworks shows. Take the kids to the 8 p.m. dance party and watch the family show at 9 p.m., or stay for midnight.",
    reason: "General admission is free. Reserved viewing costs extra. If you’re staying past the countdown, the music continues until 12:30 a.m. on January 1.",
    when: "Dec 31, 2026 at 8 p.m. through Jan 1, 2027 at 12:30 a.m.",
    facts: {
      schedule_note: null,
    },
  },
  // https://christmaslane.com/faqs and https://christmaslane.com/directions and https://christmaslane.com/tickets
  "christmas-lane-plant-city-2026": {
    city: "Plant City", start: "2026-11-27", end: "2026-12-24",
    title: "Christmas Lane Plant City 2026 | Tickets & Parking",
    description: "Christmas Lane reopens Dec. 17–24 at 6 p.m. in Plant City. Tickets are $12 for ages 13+, $10 for ages 4–12 and free for younger kids. Parking is free.",
    hook: "Christmas Lane closes December 14 to 16, then opens nightly at 6 p.m. December 17 to 24. Park for free in front of the Charlie Grimes Agriculture Building.",
    reason: "At the gate, two adults and two children ages 4 to 12 pay $44. Online orders carry a transaction fee. On Christmas Eve, plan to see Santa before 8 p.m. and confirm the gate closing time before you leave.",
  },
  // https://www.deckthechairs.org/news-media and https://deckthechairs.org/
  "deck-the-chairs-jacksonville-beach-2026": {
    city: "Jacksonville Beach", start: "2026-11-27", end: "2027-01-01",
    title: "Deck the Chairs 2026 Free Jacksonville Beach Walk",
    description: "See lighted lifeguard chairs at Seawalk Pavilion and Latham Plaza through Jan. 1, 2027. Admission is free. Check the schedule for live performances.",
    hook: "Walk between Seawalk Pavilion and Latham Plaza to see how local artists and groups turn lifeguard chairs into light sculptures.",
    reason: "The park displays run through January 1. If you want to catch a performance too, match your visit to a date on the organizer’s calendar.",
    facts: {
      viewing_label: null,
    },
  },
  // https://www.froglegfestival.com/ checked 2026-12-14. The shuttle, a one block south lot and a booth
  // count appear only in third party snippets, so none of them is written here.
  "fellsmere-frog-leg-festival-2027": {
    city: "Fellsmere", start: "2027-01-21", end: "2027-01-24",
    title: "Fellsmere Frog Leg Festival 2027 | Free Jan 21–24",
    description: "Fellsmere Frog Leg Festival is free with free parking, Jan. 21–24. Frog leg or gator tail dinners $18, combo $20. Food ends at 8 p.m., Sunday at 4.",
    hook: "Frog leg and gator tail dinners are $18 each and the combo is $20. Food is served Thursday and Friday from 4 to 8 p.m., Saturday from 11 a.m. to 8 p.m. and Sunday from 11 a.m. to 4 p.m.",
    reason: "The festival stays open after the food closes. The grounds are at 22 South Orange Street. For takeout, bring cash and use the drive-through at 21 S Cypress Street.",
    when: "Jan 21 to 24, 2027. Thursday and Friday 4 to 11 p.m., Saturday 10 a.m. to 11 p.m., Sunday 11 a.m. to 6 p.m.",
    facts: {
      address: "22 South Orange St, Fellsmere, FL 32948",
      price_kind: "free",
      is_free: true,
      price_label: "Free",
      price_note: "Free admission and free parking. Frog leg dinner $18, gator tail dinner $18, frog and gator combo $20. The drive-through at 21 S Cypress St is cash only. Ride armbands are $25 Thursday and Sunday and $30 Friday and Saturday.",
    },
  },
  // https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/ (checked Dec. 25, 2026).
  // Final bonus dates Dec. 26 & 27 use special-event pricing ($14 advance / $16 day-of, tax & fees
  // included; actual prices may vary; ages 4 & under free). No Dec. 25 event; Santa visits ended Dec. 23;
  // Dec. 28-30 virtual reality rides are separate from the lights.
  "wec-winter-wonderland-2026": {
    city: "Ocala", start: "2026-11-27", end: "2026-12-27",
    title: "Ocala WEC Christmas Lights 2026 | Tickets from $14",
    description: "WEC Winter Wonderland in Ocala closes with bonus nights Dec. 26–27 (closed Dec. 25). Entry 3–9 p.m., lights 5–9 p.m., $14 advance / $16 day-of.",
    hook: "Four million lights fill the Grand Plaza at World Equestrian Center on bonus nights Dec. 26 and 27 (closed Christmas Day, Dec. 25). Admission opens at 3 p.m., and lights and bonus entertainment run 5 to 9 p.m.",
    reason: "Dec. 26 and 27 special-event tickets are $14 in advance or $16 day-of per person, taxes and fees included (actual prices may vary). Children ages 4 and under are free, general parking is free and select add-on experiences are sold separately. Santa visits ended Dec. 23, and Dec. 28 to 30 virtual reality rides are separate from the lights.",
    when: "Final bonus nights: Sat, Dec 26 and Sun, Dec 27, 2026 (closed Dec 25). Admission 3 to 9 p.m.; lights and bonus entertainment 5 to 9 p.m.",
    faq: [
      { topic: "when", q: "What dates and hours is WEC Winter Wonderland open?",
        a: "WEC Winter Wonderland finishes its 2026 season with bonus special-event nights on Saturday, Dec. 26 and Sunday, Dec. 27 (closed Christmas Day, Dec. 25). Admission is 3 to 9 p.m., with holiday lights and bonus entertainment from 5 to 9 p.m. Separate Dec. 28 to 30 virtual reality rides are not an extension of the lights.",
        source_url: "https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/" },
      { topic: "cost", q: "How much does WEC Winter Wonderland cost on Dec. 26 and 27?",
        a: "Dec. 26 and 27 use special-event pricing of $14 in advance or $16 day-of per person, with taxes and fees included (actual prices may vary). Children ages 4 and under enter free, general parking is free, and select add-on experiences are sold separately.",
        source_url: "https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/" },
      { topic: "other", q: "Is Santa at WEC Winter Wonderland on Dec. 26 and 27?",
        a: "No. In-person Santa visits at WEC Winter Wonderland ended on Dec. 23. The Dec. 26 and 27 bonus dates feature the holiday lights and bonus entertainment from 5 to 9 p.m.",
        source_url: "https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/" },
    ],
  },
  // https://www.talgov.com/parks/centers-oven (and /parks/winter_festival), checked 2026-12-14.
  // The city page never says drive-through or walk-through, so this entry says neither.
  // Elf Night passes on Dec 17; reword the reason after that date.
  // Keyed on the live wf_events row (200, self canonical). tallahassee-oven-park-lights-2026 308s to it.
  // City and dates match the live Event JSON-LD checked 2026-12-14: Tallahassee, 2026-11-26 to 2027-01-01.
  "holiday-light-display-dorothy-b-oven-park-2026": {
    city: "Tallahassee", start: "2026-11-26", end: "2027-01-01",
    title: "Oven Park Holiday Lights Tallahassee 2026 | Free to Jan 1",
    description: "Free nightly lights at Dorothy B. Oven Park, 3205 Thomasville Rd, Nov. 26 to Jan. 1, weather permitting. Weekdays 6–10 p.m., weekends 5:30–11 p.m.",
    hook: "The city’s free holiday light display at Dorothy B. Oven Park runs nightly through Friday, January 1, weather permitting. Weekdays run 6 to 10 p.m. and weekends 5:30 to 11 p.m.",
    reason: "Elf Night, a separate free program, moved to Thursday, December 17, from 5:30 to 8 p.m. For Elf Night, park free at Thomasville Road Baptist Church next door. Santa visits use ticket numbers assigned at check-in.",
    when: "Nov 26, 2026 to Jan 1, 2027, nightly, weather permitting. Weekdays 6 to 10 p.m., weekends 5:30 to 11 p.m.",
    facts: {
      address: "3205 Thomasville Road, Tallahassee, FL 32308",
      venue: "Dorothy B. Oven Park",
      price_kind: "free",
      is_free: true,
      price_label: "Free",
      price_note: "The holiday light display and Elf Night are free and open to the public.",
    },
  },
  // https://floridastatefairgrounds.com/visit/fair/ and https://floridastatefairgrounds.com/ checked
  // 2026-12-26 (SEO engine). "florida state fair" is about 90,500 US searches a month, "florida state fair
  // tickets" 12,100 and "when is the florida state fair" 1,900 (Ubersuggest). The organizer's 2027 fair page
  // lists the gate hours, midway hours, admission and parking below. Kids under 6, an advance price and the
  // ride lineup are not published for 2027 (the rides link is still labeled 2026), so none of them is written.
  "florida-state-fair-tampa-2027": {
    city: "Tampa", start: "2027-02-04", end: "2027-02-15",
    title: "Florida State Fair 2027: Feb 4–15, Hours & Tickets",
    description: "Florida State Fair 2027 runs Feb. 4–15 in Tampa, gates close 9 p.m. Adults $12 Mon to Thu, $16 Fri to Sun and Presidents’ Day. Parking $10 online.",
    hook: "The 2027 fair runs February 4 to 15 at the Florida State Fairgrounds in Tampa. Gates open at 11 a.m. Monday to Thursday and at 10 a.m. Friday to Sunday and on Presidents’ Day, February 15, and close at 9 p.m.",
    reason: "Monday to Thursday costs less: adults pay $12 and kids 6 to 11 pay $7, against $16 and $11 Friday to Sunday and on Presidents’ Day. A midway ride armband is $35 Monday to Thursday and $45 on the other days. Parking is $10 online or $15 at the gate.",
    when: "Feb 4 to 15, 2027. Monday to Thursday 11 a.m. to 9 p.m., midway from 1 p.m. Friday to Sunday and Presidents’ Day 10 a.m. to 9 p.m., midway from 10:30 a.m.",
    facts: {
      address: "4800 U.S. Highway 301 North, Tampa, FL 33610",
      price_kind: "paid",
      is_free: false,
      price_label: "Paid",
      price_min: 7,
      price_max: 16,
      price_note: "Monday to Thursday: adults (12 and up) $12, kids 6 to 11 $7, ride armband $35. Friday to Sunday and Presidents’ Day: adults $16, kids $11, ride armband $45. Parking $10 online, $15 at the gate.",
      parking_tip: "Parking is $10 if you buy it online and $15 at the gate.",
    },
    faq: [
      { topic: "when", q: "What are the Florida State Fair 2027 hours?",
        a: "The fair runs February 4 to 15, 2027. Gates open at 11 a.m. Monday to Thursday and at 10 a.m. Friday to Sunday and on Presidents’ Day, February 15, and close at 9 p.m. every day. The midway opens at 1 p.m. Monday to Thursday and 10:30 a.m. on the other days.",
        source_url: "https://floridastatefairgrounds.com/visit/fair/" },
      { topic: "cost", q: "How much are Florida State Fair tickets in 2027?",
        a: "Monday to Thursday, adults 12 and up pay $12 and kids 6 to 11 pay $7. Friday to Sunday and on Presidents’ Day, adults pay $16 and kids $11. A midway ride armband is $35 Monday to Thursday and $45 on the other days.",
        source_url: "https://floridastatefairgrounds.com/visit/fair/" },
      { topic: "other", q: "How much is parking at the Florida State Fair?",
        a: "Parking is $10 if you buy it online and $15 at the gate. The fairgrounds are at 4800 U.S. Highway 301 North in Tampa.",
        source_url: "https://floridastatefairgrounds.com/visit/fair/" },
    ],
  },
};

export function withEventVisitAnswer(event) {
  if (!event || !Object.hasOwn(EVENT_VISIT_ANSWERS, event.slug)) return event;
  const answer = EVENT_VISIT_ANSWERS[event.slug];
  if (event.city !== answer.city || event.start_date !== answer.start
      || (event.end_date || event.start_date) !== answer.end
      || event.event_status !== "scheduled" || event.christmas_watchlist
      || event.season_undated || ticketsUnavailable(event)) return event;

  const row = { ...event, ...answer.facts, visitAnswer: answer, card_hook: answer.hook,
    editorial_summary: null, why_go: answer.reason };
  if (event.slug === "suwannee-lights-2026") {
    row.christmas_price_line = row.price_note;
  }
  // These are existing admission pages, not new on-sale announcements.
  // Keep the ticket and subscription state intact when updating the site link.
  if (event.slug === "suwannee-lights-2026" || event.slug === "christmas-lane-plant-city-2026") {
    row.official_event_url = event.slug === "suwannee-lights-2026"
      ? "https://suwanneelights.com/tickets" : "https://christmaslane.com/tickets";
    row.hasAdmissionDetails = true;
  }
  // A walk-in lounge has no ticket release to announce. Food and drinks cost extra.
  if (event.slug === "misfit-bar-wink-wink-holiday-2026" && !event.official_ticket_url && !event.ticket_status) {
    row.ticket_status = "not_required";
  }
  // Retire the old December pricing only while the source still carries it.
  // A fresher railway feed owns its schedule, ticket destination and fares.
  if (event.slug === "seminolegulf-northpolenoir-fortmyers-2026" && event.price_note?.startsWith("$129")) {
    row.christmas_price_line = row.price_note = "$135 Wednesday to Friday and Sunday, $140 Saturday, plus tax and gratuity.";
    row.schedule_note = "Regular departures December 16 to 19 and 23 at 6:30 p.m. and December 20 at 5:30 p.m. Other holiday specials have separate schedules.";
  }
  return row;
}
