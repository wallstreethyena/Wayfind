// lib/licensedEventCovers.js — licensed cover photos for curated events that
// have no photo of their own (owner, 2026-11-06: the Trending Now weekend picks
// went live without photos; "Yes" to finding licensed ones).
//
// WHY A CHECKED-IN REGISTRY. wf_events has no column for a photo credit, and a
// CC BY-SA photo published without its credit is not licensed use. The card
// (RailCard -> eventPhotoCredit) and the event page (/florida-events/[slug])
// both read `photoAttr` / `photoAttrHref` off the row, so the credit has to
// travel WITH the photo. This file is the one place that pairs them.
//
// RULES (photo preference order, docs + owner 2026-10-08):
//   - Only a photo of the actual place or the actual event. Never another
//     venue, never stock. Commons/US Navy files only, licence checked on the
//     file page; every file is also recorded in public/events/CREDITS.md.
//   - A row that already has its own hero_image keeps it. This only fills a gap.
//   - The credit names what is pictured first ("Lake Eola Park", "2014
//     Homecoming show"), so the card itself says venue, area or past edition.
//   - hero_image_kind says what the photo shows: "venue" when it shows the
//     place (the card must not imply it shows this year's event), "event" only
//     when it shows the event itself.
//   - Pure: no I/O. scripts/test-licensed-event-covers.mjs executes it.

import { withOfficialEventCover } from "./officialEventCovers.js";

export const LICENSED_EVENT_COVERS = Object.freeze({
  // Cosmic Baseball Florida 2027 (2026-11-12): stadium photos, not the show.
  "cosmic-baseball-jacksonville-2027-03-19": Object.freeze({
    src: "/events/cosmic/vystar-ballpark-night-game.webp",
    kind: "venue",
    alt: "VyStar Ballpark in Jacksonville under the lights during a night game",
    credit: "VyStar Ballpark night game · Keiteay · CC0",
    creditHref: "https://commons.wikimedia.org/wiki/File:VyStar_Ballpark_night.jpg",
  }),
  "cosmic-baseball-jacksonville-2027-03-20": Object.freeze({
    src: "/events/cosmic/vystar-ballpark-night-game.webp",
    kind: "venue",
    alt: "VyStar Ballpark in Jacksonville under the lights during a night game",
    credit: "VyStar Ballpark night game · Keiteay · CC0",
    creditHref: "https://commons.wikimedia.org/wiki/File:VyStar_Ballpark_night.jpg",
  }),
  "cosmic-baseball-miami-2027-07-24": Object.freeze({
    src: "/events/cosmic/loandepot-park-north-side.webp",
    kind: "venue",
    alt: "The north side of loanDepot park, the Miami Marlins ballpark, in 2012 when it was Marlins Park",
    credit: "loanDepot park (then Marlins Park), north side · Dan Lundberg · CC BY-SA 2.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Marlins_Park_north_side.jpg",
  }),
  "nas-pensacola-blue-angels-homecoming-air-show-2026": Object.freeze({
    src: "/events/trending/blue-angels-homecoming-nas-pensacola.webp",
    kind: "event",
    alt: "Two Blue Angels F/A-18 Hornets climbing in formation at the 2014 Homecoming Air Show, NAS Pensacola",
    credit: "2014 Homecoming show · U.S. Navy photo by MC2 Andrea Perez · Public domain",
    creditHref: "https://commons.wikimedia.org/wiki/File:Blue_Angels_Homecoming_Air_Show_141108-N-WJ386-488.jpg",
  }),
  "celebration-founders-day-2026": Object.freeze({
    src: "/events/trending/downtown-celebration-market-street.webp",
    kind: "venue",
    alt: "Market Street in downtown Celebration, Florida, on a sunny day",
    credit: "Downtown Celebration · traveljunction · CC BY-SA 2.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Celebration,_the_town_that_Disney_built,_Florida,_USA_(15448001118).jpg",
  }),
  "jacksonville-porchfest-2026": Object.freeze({
    src: "/events/trending/historic-springfield-jacksonville-porch.webp",
    kind: "venue",
    alt: "A two-story porch house under a live oak in the Springfield Historic District, Jacksonville",
    credit: "Historic Springfield · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Jax_FL_Springfield_HD05.jpg",
  }),
  "fall-fiesta-in-the-park-2026": Object.freeze({
    src: "/events/trending/lake-eola-park-fountain-skyline.webp",
    kind: "venue",
    alt: "Lake Eola Park fountain and downtown Orlando skyline at sunset",
    credit: "Lake Eola Park · DoctorDotDJ · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Lake_Eola_Lake,_Orlando_Florida.jpg",
  }),
  "62nd-annual-art-harvest-dunedin-2026": Object.freeze({
    src: "/events/trending/dunedin-fine-art-center-highlander-park.webp",
    kind: "venue",
    alt: "Entrance of the Dunedin Fine Art Center in Highlander Park, Dunedin",
    credit: "Dunedin Fine Art Center, Highlander Park · Ebyabe · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:FL_Dunedin_Fine_Art_Center03.jpg",
  }),
  // batch 2026-11-16-nopic2: upcoming events with no hero_image (holiday and
  // before Dec 31 first). Each cover is a Wikimedia Commons photo of the exact
  // venue (kind venue, never claims to show the 2026 event). Flickr sourced
  // Commons files were skipped. Shared venues share one file.
  "stetson-mansion-christmas-2026": Object.freeze({
    src: "/events/nopic2/stetson-mansion-christmas-2026.webp",
    kind: "venue",
    alt: "Stetson Mansion, DeLand, the venue for Stetson Mansion Christmas",
    credit: "Stetson Mansion, DeLand · Ebyabe · CC BY 2.5",
    creditHref: "https://commons.wikimedia.org/wiki/File:John_B_Stetson_House1.jpg",
  }),
  "season-of-glow-cityplace-2026": Object.freeze({
    src: "/events/nopic2/season-of-glow-cityplace-2026.webp",
    kind: "venue",
    alt: "CityPlace (Rosemary Square), West Palm Beach, the venue for Season of Glow",
    credit: "CityPlace (Rosemary Square), West Palm Beach · Andyxox · Public domain",
    creditHref: "https://commons.wikimedia.org/wiki/File:CityPlace_Event.jpg",
  }),
  "mannheim-steamroller-christmas-west-palm-beach-2026": Object.freeze({
    src: "/events/nopic2/mannheim-steamroller-christmas-west-palm-beach-2026.webp",
    kind: "venue",
    alt: "Kravis Center for the Performing Arts, the venue for Mannheim Steamroller",
    credit: "Kravis Center for the Performing Arts · Farragutful · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts.jpg",
  }),
  "mannheim-steamroller-christmas-melbourne-2026": Object.freeze({
    src: "/events/nopic2/mannheim-steamroller-christmas-melbourne-2026.webp",
    kind: "venue",
    alt: "King Center for the Performing Arts, Melbourne, the venue for Mannheim Steamroller",
    credit: "King Center for the Performing Arts, Melbourne · Leonard J. DeFrancisci · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Maxwell_C._King_Center_for_the_Performing_Arts_001.jpg",
  }),
  "santas-arrival-holiday-tree-lighting-destin-commons-2026": Object.freeze({
    src: "/events/nopic2/santas-arrival-holiday-tree-lighting-destin-commons-2026.webp",
    kind: "venue",
    alt: "Destin Commons, the venue for Santa's Arrival & Holiday Tree Lighting at Destin Commons",
    credit: "Destin Commons · DFW FAA Brianvators · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:DestinCommons1.jpg",
  }),
  "home-alone-in-concert-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/home-alone-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Times-Union Center, home of Jacoby Symphony Hall, the venue for Home Alone in Concert",
    credit: "Times-Union Center, home of Jacoby Symphony Hall · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Times_Union_Center_taken_from_near_St._Johns_River.jpg",
  }),
  "holiday-tree-lighting-boca-raton-2026": Object.freeze({
    src: "/events/nopic2/holiday-tree-lighting-boca-raton-2026.webp",
    kind: "venue",
    alt: "Mizner Park fountain, Boca Raton, the venue for Boca Raton Holiday Tree Lighting",
    credit: "Mizner Park fountain, Boca Raton · Infrogmation of New Orleans · CC BY 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Fountain.jpg",
  }),
  "cirque-dreams-holidaze-pensacola-2026": Object.freeze({
    src: "/events/nopic2/cirque-dreams-holidaze-pensacola-2026.webp",
    kind: "venue",
    alt: "Saenger Theatre, Pensacola, the venue for Cirque Dreams Holidaze",
    credit: "Saenger Theatre, Pensacola · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg",
  }),
  "lincoln-road-holiday-tree-lighting-2026": Object.freeze({
    src: "/events/nopic2/lincoln-road-holiday-tree-lighting-2026.webp",
    kind: "venue",
    alt: "Lincoln Road Mall fountain, Miami Beach, the venue for Lincoln Road Holiday Tree Lighting",
    credit: "Lincoln Road Mall fountain, Miami Beach · Tamanoeconomico · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Morris_Lapidus_Fountain_(Lincoln_Road_Mall).jpg",
  }),
  "christmas-on-the-square-2026": Object.freeze({
    src: "/events/nopic2/christmas-on-the-square-2026.webp",
    kind: "venue",
    alt: "Millennium Park, Live Oak, the venue for Christmas on the Square",
    credit: "Millennium Park, Live Oak · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Millennium_Park,_Live_Oak,_platform.jpg",
  }),
  "camellia-christmas-maclay-gardens-2026": Object.freeze({
    src: "/events/nopic2/camellia-christmas-maclay-gardens-2026.webp",
    kind: "venue",
    alt: "Alfred B. Maclay Gardens State Park, the venue for Camellia Christmas at Maclay Gardens",
    credit: "Alfred B. Maclay Gardens State Park · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Maclay_Gardens_SP_path_stop01.jpg",
  }),
  "selby-lights-in-bloom-2026": Object.freeze({
    src: "/events/nopic2/selby-lights-in-bloom-2026.webp",
    kind: "event",
    alt: "The banyan walk at Marie Selby Botanical Gardens lit in blue for Lights in Bloom",
    credit: "Lights in Bloom at Marie Selby Botanical Gardens · Kimberli Mäkäräinen · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Marie_Selby_Botanical_Gardens_12DEC2024.jpg",
  }),
  "festival-of-lights-2026": Object.freeze({
    src: "/events/nopic2/festival-of-lights-2026.webp",
    kind: "venue",
    alt: "Jeffries House on 5th Avenue, Zephyrhills, the venue for Festival of Lights",
    credit: "Jeffries House on 5th Avenue, Zephyrhills · Tupelo the typo fixer · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Capt._Howard_B._Jeffries_House,_in_Zephyrhills,_Florida_front_view.jpg",
  }),
  "dickens-on-centre-2026": Object.freeze({
    src: "/events/nopic2/dickens-on-centre-2026.webp",
    kind: "venue",
    alt: "Centre Street, Fernandina Beach, the venue for Dickens on Centre",
    credit: "Centre Street, Fernandina Beach · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Centre_St_looking_East,_Fernandina_Beach.jpg",
  }),
  "cocoa-rockledge-holiday-parade-2026": Object.freeze({
    src: "/events/nopic2/cocoa-rockledge-holiday-parade-2026.webp",
    kind: "venue",
    alt: "Brevard Avenue, Cocoa Village, the venue for Cocoa/Rockledge Holiday Parade & Festival",
    credit: "Brevard Avenue, Cocoa Village · Pokemonprime · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:415_Brevard_Ave,_Cocoa,_Florida.jpg",
  }),
  "jack-white-live-orlando-2026": Object.freeze({
    src: "/events/nopic2/jack-white-live-orlando-2026.webp",
    kind: "venue",
    alt: "Hard Rock Live Orlando, the venue for Jack White",
    credit: "Hard Rock Live Orlando · Silver Dovelet · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Hard_Rock_Live.jpg",
  }),
  "rocky-in-concert-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/rocky-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Florida Theatre, Jacksonville, the venue for Rocky in Concert",
    credit: "Florida Theatre, Jacksonville · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Entrance,_Florida_Theatre.JPG",
  }),
  "the-revivalists-st-augustine-2026": Object.freeze({
    src: "/events/nopic2/the-revivalists-st-augustine-2026.webp",
    kind: "venue",
    alt: "St. Augustine Amphitheatre, the venue for The Revivalists",
    credit: "St. Augustine Amphitheatre · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:St._Augustine_Amphitheatre_from_Sec_302.jpg",
  }),
  "autumn-garden-festival-2026": Object.freeze({
    src: "/events/nopic2/autumn-garden-festival-2026.webp",
    kind: "venue",
    alt: "Edison and Ford Winter Estates, the venue for Autumn Garden Festival",
    credit: "Edison and Ford Winter Estates · qwesy qwesy · CC BY 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Edison_^_Ford_Winter_Estates_-_panoramio_(1).jpg",
  }),
  "ybor-city-cigar-festival-2026": Object.freeze({
    src: "/events/nopic2/ybor-city-cigar-festival-2026.webp",
    kind: "venue",
    alt: "Centennial Park, Ybor City, the venue for Cigar Festival",
    credit: "Centennial Park, Ybor City · Pokemonprime · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Centennial_Park_Station,_Ybor_City,_Florida.jpg",
  }),
  "hyde-park-fresh-market-2026-12-06": Object.freeze({
    src: "/events/nopic2/hyde-park-fresh-market-2026-12-06.webp",
    kind: "venue",
    alt: "Hyde Park Village, Tampa, the venue for Hyde Park Fresh Market",
    credit: "Hyde Park Village, Tampa · Guerinf · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Hyde_Park_Village_(5).jpg",
  }),
  "palm-beach-food-and-wine-festival-2026": Object.freeze({
    src: "/events/nopic2/palm-beach-food-and-wine-festival-2026.webp",
    kind: "venue",
    alt: "Palm Beach County Convention Center, the venue for Palm Beach Food & Wine Fest",
    credit: "Palm Beach County Convention Center · Mjrmtg · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Palm_Beach_County_Convention_Center,_West_Palm_Beach.jpg",
  }),
  "10th-annual-creative-market-2026": Object.freeze({
    src: "/events/nopic2/10th-annual-creative-market-2026.webp",
    kind: "venue",
    alt: "Armory Art Center, West Palm Beach, the venue for Creative Market",
    credit: "Armory Art Center, West Palm Beach · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:West_PB_FL_Armory_Art_Center01.jpg",
  }),
  "jax-chocolate-coffee-festival-2026": Object.freeze({
    src: "/events/nopic2/jax-chocolate-coffee-festival-2026.webp",
    kind: "venue",
    alt: "Prime F. Osborn III Convention Center, Jacksonville, the venue for JAX Chocolate & Coffee Festival",
    credit: "Prime F. Osborn III Convention Center, Jacksonville · PicoOrdinalo · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Jacksonville_Terminal_Building_1.jpg",
  }),
  "grilled-cheese-festival-at-cooltoday-park-2026": Object.freeze({
    src: "/events/nopic2/grilled-cheese-festival-at-cooltoday-park-2026.webp",
    kind: "venue",
    alt: "CoolToday Park, North Port, the venue for Grilled Cheese Festival",
    credit: "CoolToday Park, North Port · Nemov · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:CoolToday_Park.jpg",
  }),
  "goldenfest-2026": Object.freeze({
    src: "/events/nopic2/goldenfest-2026.webp",
    kind: "venue",
    alt: "Hammond Stadium, Fort Myers, the venue for GoldenFest",
    credit: "Hammond Stadium, Fort Myers · Sanibel sun · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Hammond_Stadium.JPG",
  }),
  "ormond-beach-riverfest-2026": Object.freeze({
    src: "/events/nopic2/ormond-beach-riverfest-2026.webp",
    kind: "venue",
    alt: "The Casements, Ormond Beach, the venue for Riverfest",
    credit: "The Casements, Ormond Beach · PCN02WPS · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:The_Casements,_March_2024.jpg",
  }),
  "blade-runner-live-west-palm-beach-2026": Object.freeze({
    src: "/events/nopic2/mannheim-steamroller-christmas-west-palm-beach-2026.webp",
    kind: "venue",
    alt: "Kravis Center for the Performing Arts, the venue for Blade Runner Live",
    credit: "Kravis Center for the Performing Arts · Farragutful · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts.jpg",
  }),
  "air-supply-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/rocky-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Florida Theatre, Jacksonville, the venue for Air Supply",
    credit: "Florida Theatre, Jacksonville · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Entrance,_Florida_Theatre.JPG",
  }),
  "jonathan-van-ness-hot-healed-orlando-2026": Object.freeze({
    src: "/events/nopic2/jack-white-live-orlando-2026.webp",
    kind: "venue",
    alt: "Hard Rock Live Orlando, the venue for Jonathan Van Ness",
    credit: "Hard Rock Live Orlando · Silver Dovelet · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Hard_Rock_Live.jpg",
  }),
  // 2026-12-21 gap scrape. Both bowl pages rendered initials: hero_image is
  // empty, place_id is null, and there is no static gallery. Two different
  // Commons angles so a shared rail does not repeat one frame. Venue photos,
  // not pictures of the 2026 or 2027 games. hero_image stays empty in the
  // database so this credit still travels with the file.
  "citrus-bowl-orlando-2027": Object.freeze({
    src: "/events/gap-2026-12-21/camping-world-stadium-aerial.webp",
    kind: "venue",
    alt: "Aerial view of Camping World Stadium in Orlando, with CAMPING WORLD lettering on the lower bowl",
    credit: "Camping World Stadium · Quintin Soloviev · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Camping_World_Stadium.jpg",
  }),
  "pop-tarts-bowl-orlando-2026": Object.freeze({
    src: "/events/gap-2026-12-21/camping-world-stadium-exterior.webp",
    kind: "venue",
    alt: "Ground level view of the Orlando stadium now called Camping World Stadium, with its roof truss and concrete stands",
    credit: "Camping World Stadium exterior · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Orlando_FL_Citrus_Bowl01.jpg",
  }),
  // 2026-12-23 wave 4. Upcoming Florida events with no hero_image. Venue photos
  // unless noted. Shared venues reuse one file. hero_image stays empty in the
  // database so the credit still travels with the file.
  "taxslayer-gator-bowl-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/taxslayer-gator-bowl-jacksonville-2026.webp",
    kind: "venue",
    alt: "Aerial view of EverBank Stadium in Jacksonville, the venue for the TaxSlayer Gator Bowl",
    credit: "EverBank Stadium, Jacksonville · Quintin Soloviev · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:EverBank_Stadium_aerial_view.jpg",
  }),
  "the-players-championship-ponte-vedra-beach-2027": Object.freeze({
    src: "/events/nopic2/the-players-championship-ponte-vedra-beach-2027.webp",
    kind: "venue",
    alt: "Island green on the 17th hole at TPC Sawgrass, the course for THE PLAYERS Championship",
    credit: "TPC Sawgrass 17th hole · Craig ONeal · CC BY-SA 2.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:TPC_Sawgrass_17.jpg",
  }),
  "ilumina-mounts-botanical-garden-2026": Object.freeze({
    src: "/events/nopic2/ilumina-mounts-botanical-garden-2026.webp",
    kind: "venue",
    alt: "Palm path and tropical plantings at Mounts Botanical Garden, the venue for ILUMINA",
    credit: "Mounts Botanical Garden · Daderot · CC0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Garden_view_-_Mounts_Botanical_Garden_-_Palm_Beach_County,_Florida_-_DSC03713.jpg",
  }),
  "florida-folk-2027": Object.freeze({
    src: "/events/nopic2/florida-folk-2027.webp",
    kind: "venue",
    alt: "Stephen Foster museum building under oak trees at the folk culture center in White Springs",
    credit: "Stephen Foster Folk Culture Center · Ebyabe · CC BY-SA 2.5",
    creditHref: "https://commons.wikimedia.org/wiki/File:Stephen_Foster_FCCSP_museum01.jpg",
  }),
  "spring-garden-festival-2027": Object.freeze({
    src: "/events/nopic2/spring-garden-festival-2027.webp",
    kind: "venue",
    alt: "Timber entrance pavilion at Kanapaha Botanical Gardens, the venue for the Spring Garden Festival",
    credit: "Kanapaha Botanical Gardens · Ebyabe · CC BY 2.5",
    creditHref: "https://commons.wikimedia.org/wiki/File:Gainesville_FL_Kanapaha_Botanical_Gardens_bldg01.jpg",
  }),
  "sarasota-international-dragon-boat-festival-2027": Object.freeze({
    src: "/events/nopic2/sarasota-international-dragon-boat-festival-2027.webp",
    kind: "venue",
    alt: "Finish tower on the water at Nathan Benderson Park, the venue for the Sarasota dragon boat festival",
    credit: "Nathan Benderson Park finish tower · Architecttype · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Nathan_Benderson_Park_-_Finish_Tower.jpg",
  }),
  "gasparilla-distance-classic-tampa-2027": Object.freeze({
    src: "/events/nopic2/gasparilla-distance-classic-tampa-2027.webp",
    kind: "venue",
    alt: "Bayshore Boulevard sidewalk and seawall along Hillsborough Bay in Tampa",
    credit: "Bayshore Boulevard, Tampa · Ebyabe · CC BY 2.5",
    creditHref: "https://commons.wikimedia.org/wiki/File:Tampa_Bayshore_Blvd_looking_north01.jpg",
  }),
  "popcaan-new-years-eve-sunrise-2026": Object.freeze({
    src: "/events/nopic2/popcaan-new-years-eve-sunrise-2026.webp",
    kind: "venue",
    alt: "Amerant Bank Arena at night in Sunrise, the venue for Popcaan New Year's Eve",
    credit: "Amerant Bank Arena, Sunrise · Gatorfan252525 · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:View_of_Amerant_Bank_Arena_from_Publix_Plaza_before_a_Florida_Panthers_game_during_the_2023-24_season..jpg",
  }),
  "jim-gaffigan-everything-is-wonderful-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/jim-gaffigan-everything-is-wonderful-jacksonville-2026.webp",
    kind: "venue",
    alt: "VyStar Veterans Memorial Arena entrance in Jacksonville, the venue for Jim Gaffigan",
    credit: "VyStar Veterans Memorial Arena · Excel23 · CC BY 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Vystar_Veterans_2023.jpg",
  }),
  "jim-gaffigan-everything-is-wonderful-pensacola-2026": Object.freeze({
    src: "/events/nopic2/jim-gaffigan-everything-is-wonderful-pensacola-2026.webp",
    kind: "venue",
    alt: "Pensacola Bay Center exterior on a sunny day, the venue for Jim Gaffigan",
    credit: "Pensacola Bay Center · Thisoneisbrokengluse · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:PensacolaBayCenter2026.jpg",
  }),
  "pensacon-2027": Object.freeze({
    src: "/events/nopic2/jim-gaffigan-everything-is-wonderful-pensacola-2026.webp",
    kind: "venue",
    alt: "Pensacola Bay Center exterior on a sunny day, the venue for Pensacon",
    credit: "Pensacola Bay Center · Thisoneisbrokengluse · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:PensacolaBayCenter2026.jpg",
  }),
  "sun-belt-basketball-championships-pensacola-2027": Object.freeze({
    src: "/events/nopic2/jim-gaffigan-everything-is-wonderful-pensacola-2026.webp",
    kind: "venue",
    alt: "Pensacola Bay Center exterior on a sunny day, the venue for the Sun Belt basketball championships",
    credit: "Pensacola Bay Center · Thisoneisbrokengluse · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:PensacolaBayCenter2026.jpg",
  }),
  "jen-kramer-magical-holiday-show-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/rocky-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Florida Theatre entrance and marquee in Jacksonville, the venue for Jen Kramer's holiday show",
    credit: "Florida Theatre, Jacksonville · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Entrance,_Florida_Theatre.JPG",
  }),
  "a-drag-queen-christmas-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/rocky-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Florida Theatre entrance and marquee in Jacksonville, the venue for A Drag Queen Christmas",
    credit: "Florida Theatre, Jacksonville · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Entrance,_Florida_Theatre.JPG",
  }),
  "straight-no-chaser-making-spirits-bright-jacksonville-2026": Object.freeze({
    src: "/events/nopic2/rocky-in-concert-jacksonville-2026.webp",
    kind: "venue",
    alt: "Florida Theatre entrance and marquee in Jacksonville, the venue for Straight No Chaser",
    credit: "Florida Theatre, Jacksonville · Michael Rivera · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Entrance,_Florida_Theatre.JPG",
  }),
  "kumquat-festival-2027": Object.freeze({
    src: "/events/nopic2/kumquat-festival-2027.webp",
    kind: "venue",
    alt: "Aerial view of historic downtown Dade City, the streets of the Kumquat Festival",
    credit: "Downtown Dade City · Jacobalexander89 · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Downtown_Dade_City,_Florida.jpg",
  }),
  "hilton-grand-vacations-tournament-of-champions-2027": Object.freeze({
    src: "/events/nopic2/hilton-grand-vacations-tournament-of-champions-2027.webp",
    kind: "venue",
    alt: "Lake Nona Golf and Country Club clubhouse and lawn, the course for the Tournament of Champions",
    credit: "Lake Nona Golf and Country Club · Cem0030 · CC BY-SA 4.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Lake_Nona_Golf_%26_Country_Club.jpg",
  }),
  "cadillac-championship-doral-2027": Object.freeze({
    src: "/events/nopic2/cadillac-championship-doral-2027.webp",
    kind: "venue",
    alt: "Fountain, flagstick, and fairway at the Doral golf course used for the Cadillac Championship",
    credit: "Doral golf course · Cfmyers · CC0",
    creditHref: "https://commons.wikimedia.org/wiki/File:DoralGolfResortNovember2010.jpg",
  }),
  "mobil-1-twelve-hours-of-sebring-2027": Object.freeze({
    src: "/events/nopic2/mobil-1-twelve-hours-of-sebring-2027.webp",
    kind: "venue",
    alt: "Race cars on the front straight at Sebring International Raceway, the track for the Twelve Hours",
    credit: "Sebring International Raceway · United Autosports · CC BY-SA 2.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:2022_1_000_Miles_of_Sebring_Start_of_the_race.jpg",
  }),
  "jim-brickman-christmas-celebration-pensacola-2026": Object.freeze({
    src: "/events/nopic2/cirque-dreams-holidaze-pensacola-2026.webp",
    kind: "venue",
    alt: "Saenger Theatre facade in Pensacola, the venue for Jim Brickman's Christmas celebration",
    credit: "Saenger Theatre, Pensacola · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg",
  }),
  "the-wiz-pensacola-2027": Object.freeze({
    src: "/events/nopic2/cirque-dreams-holidaze-pensacola-2026.webp",
    kind: "venue",
    alt: "Saenger Theatre facade in Pensacola, the venue for The Wiz",
    credit: "Saenger Theatre, Pensacola · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg",
  }),
  "jerry-seinfeld-pensacola-2027": Object.freeze({
    src: "/events/nopic2/cirque-dreams-holidaze-pensacola-2026.webp",
    kind: "venue",
    alt: "Saenger Theatre facade in Pensacola, the venue for Jerry Seinfeld",
    credit: "Saenger Theatre, Pensacola · Ebyabe · CC BY-SA 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg",
  }),
  "boca-raton-beer-wine-and-spirits-fest-2027": Object.freeze({
    src: "/events/nopic2/holiday-tree-lighting-boca-raton-2026.webp",
    kind: "venue",
    alt: "Mizner Park fountain in Boca Raton, the venue for the beer, wine, and spirits fest",
    credit: "Mizner Park fountain, Boca Raton · Infrogmation of New Orleans · CC BY 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Fountain.jpg",
  }),
  "festival-of-the-arts-boca-2027": Object.freeze({
    src: "/events/nopic2/holiday-tree-lighting-boca-raton-2026.webp",
    kind: "venue",
    alt: "Mizner Park fountain in Boca Raton, the venue for Festival of the Arts BOCA",
    credit: "Mizner Park fountain, Boca Raton · Infrogmation of New Orleans · CC BY 3.0",
    creditHref: "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Fountain.jpg",
  }),
});

/** The row with its licensed cover and credit, or the row unchanged. */
export function withLicensedEventCover(row) {
  if (!row || !row.event_id) return row;
  const cover = LICENSED_EVENT_COVERS[row.event_id];
  // Organizer or venue website photos (lib/officialEventCovers.js) fill the
  // same gap when no Commons cover exists, so the venue Google photo is last.
  if (!cover) return withOfficialEventCover(row);
  if (String(row.hero_image || "").trim()) return row;
  return {
    ...row,
    hero_image: cover.src,
    hero_image_kind: cover.kind,
    image_is_venue: cover.kind === "venue",
    image_alt: row.image_alt || cover.alt,
    photoAttr: cover.credit,
    photoAttrHref: cover.creditHref,
  };
}
