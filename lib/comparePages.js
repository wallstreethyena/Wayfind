// lib/comparePages.js — Wayfind's head-to-head comparison pages (/compare).
//
// WHY (owner, 2026-12-04, "Build the comparison pages"): people who search
// "disney vs universal" or "busch gardens vs seaworld" are close to buying.
// Each page answers the matchup honestly and puts a ticket button on BOTH sides.
//
// WHICH MATCHUPS. Initial 8 picked from US search volume on 2026-12-04
// (Ubersuggest, Google US): disney vs universal 2,900 a month (plus universal
// vs disney world 880, disney vs universal studios orlando 590, disney vs
// universal studios 480), epcot vs hollywood studios 1,000, epcot vs magic
// kingdom 880, clearwater beach vs st pete beach 720 (plus 590 for "vs st pete"),
// universal vs islands of adventure 480, busch gardens vs seaworld 170. The two
// Christmas matchups are the ones the owner named; the holiday rows come live
// from wf_events. Expanded on 2026-12-10 with 8 more high-intent Florida
// matchups (Gulf islands and beaches, Tampa Bay and Sarasota cities, South
// Florida beaches, and Orlando/Tampa park pairings), each backed by verified
// licensed repo photos, real /api/commerce/go offers, and cited Wikipedia
// sources. Matchups already covered by a guide stay there and are linked, never
// copied: /guides/gatorland-vs-wild-florida, /guides/siesta-key-vs-lido-key and
// /guides/snowcat-ridge-vs-wunder-glow-2026.
//
// THE RULES (locked by scripts/test-compare-pages.mjs):
//   - Facts only from the sources listed on each page (Wikipedia articles read
//     2026-12-04, Wayfind's verified wf_events rows, the official Universal
//     Hogwarts Express page). No prices and no opening hours in copy: both
//     drift, and the partner page shows the live figure.
//   - Every side carries one ticket offer through our own /api/commerce/go redirect,
//     resolved server side from an offer id. Viator first where Viator sells
//     the same ticket (owner rule 2026-11-13). The Universal Viator listing is
//     limited to US and Canada residents, so Universal uses Undercover Tourist.
//     Any second seller is a small "Also on" link inside the yellow button box
//     (owner rule 2026-11-18).
//   - A sold-out holiday event shows the SOLD OUT stamp and never a buy button.
//   - Photos are licensed (Commons, Flickr CC, Unsplash) with the credit shown
//     under the photo, never on top of it.
//   - URLs carry no year, so the page keeps its rankings season after season.
import { commerceHref } from "./commerce.js";
import { stay22AreaSearchUrl } from "./hotelRedirect.js";
import { SITE_URL } from "./site.js";
import { eventCalledOff } from "./ticketAvailability.js";

export const COMPARE_HUB_PATH = "/compare";
export const COMPARE_SURFACE = "compare";
export const COMPARE_UPDATED = "2026-12-10";

const photo = (x) => Object.freeze(x);

// ── Photos (all reviewed in the guide photo manifests unless noted) ─────────
const P = Object.freeze({
  castleFireworks: photo({ src: "/guides/picks/fall-events-orlando-2026/cinderella-castle-fireworks-hero.webp", width: 1400, height: 788, alt: "Fireworks bursting in pink and white above Cinderella Castle at Magic Kingdom at night", caption: "Fireworks over Cinderella Castle at Magic Kingdom.", credit: "Jorge Royan", creditHref: "https://commons.wikimedia.org/wiki/File:Disneyworld_fireworks_-_0219.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" }),
  castleChristmas: photo({ src: "/guides/verified/cinderella-castle-christmas-lights-hero.webp", width: 1280, height: 853, alt: "Cinderella Castle at Magic Kingdom illuminated in icy white and blue holiday lights at night", caption: "Cinderella Castle in holiday lights at Magic Kingdom, Christmas 2013.", credit: "Figment3009", creditHref: "https://commons.wikimedia.org/wiki/File:Cinderella_Castle,_Christmas_2013.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" }),
  epicChronos: photo({ src: "/guides/picks/things-to-do-orlando-summer-2026/epic-universe-chronos.webp", width: 1400, height: 785, alt: "The ornate green and gold Chronos tower and gate, the entrance portal into Universal Epic Universe", caption: "The Chronos tower at the entrance to Universal Epic Universe.", credit: "Gfgbeach", creditHref: "https://commons.wikimedia.org/wiki/File:Chronos_Tower_Front_Epic_Universe.jpg", license: "CC0 1.0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/" }),
  universalParade: photo({ src: "/guides/picks/florida-theme-park-christmas-2026/universal-macys-holiday-parade.jpg", width: 1280, height: 853, alt: "Giant balloon head characters in red and green holiday costumes march down a garland trimmed street at Universal Studios Florida", caption: "The holiday parade at Universal Studios Florida.", credit: "jared422_80", creditHref: "https://www.flickr.com/photos/93283041@N00/6669301281", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  epcotMonorail: photo({ src: "/guides/picks/fall-events-orlando-2026/epcot-spaceship-earth-monorail.webp", width: 1400, height: 934, alt: "The EPCOT monorail passing close beside the geodesic Spaceship Earth sphere", caption: "The monorail passing Spaceship Earth at EPCOT.", credit: "Anthony Quintano", creditHref: "https://commons.wikimedia.org/wiki/File:Walt_Disney_World_Epcot_Spaceship_Earth_(50099574831).jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  epcotLand: photo({ src: "/guides/picks/things-to-do-orlando-summer-2026/epcot-the-land.webp", width: 1400, height: 933, alt: "The Land pavilion's geodesic glass roof at EPCOT, with a sign reading The Land featuring Soarin'", caption: "The Land pavilion at EPCOT, home to Soarin'.", credit: "Michael Rivera", creditHref: "https://commons.wikimedia.org/wiki/File:The_Land_entrance.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" }),
  hollywoodTree: photo({ src: "/guides/picks/florida-theme-park-christmas-2026/hollywood-studios-christmas-tree.jpg", width: 1280, height: 853, alt: "A Christmas tree with red bows beside palm trees and retro storefronts at Disney's Hollywood Studios", caption: "Retro storefronts at Disney's Hollywood Studios, dressed for the holidays.", credit: "Theme Park Tourist", creditHref: "https://www.flickr.com/photos/134538912@N02/22676180897", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  usfDiagon: photo({ src: "/guides/picks/orlando-halloween-food-2026/usf-diagon-alley.webp", width: 1024, height: 683, alt: "A narrow street of crooked shopfronts with a dragon perched on a bank building in Diagon Alley at Universal Studios Florida", caption: "Diagon Alley at Universal Studios Florida.", credit: "Steven Miller", creditHref: "https://www.flickr.com/photos/12508217@N08/15569944471", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  seussLanding: photo({ src: "/guides/picks/universal-orlando-christmas-2026/seuss-landing.webp", width: 1280, height: 720, alt: "The colorful Seuss Landing entrance arch with the Caro-Seuss-el beyond it at Islands of Adventure", caption: "Seuss Landing at Universal Islands of Adventure.", credit: "David Bjorgen", creditHref: "https://commons.wikimedia.org/wiki/File:Seuss_Landing.jpg", license: "CC BY-SA 2.5", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5/" }),
  buschSerengeti: photo({ src: "/guides/picks/things-to-do-in-tampa-florida/busch-gardens-serengeti.webp", width: 1400, height: 1050, alt: "Giraffes and zebras grazing among palm trees on the Serengeti Plain at Busch Gardens Tampa Bay", caption: "Giraffes and zebras on the Serengeti Plain at Busch Gardens Tampa Bay.", credit: "Wolle8ball", creditHref: "https://commons.wikimedia.org/wiki/File:Serengeti_Plain_(Busch_Gardens_Africa).JPG", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0/" }),
  seaworldManta: photo({ src: "/guides/picks/seaworld-orlando-christmas-celebration-2026/manta-over-lagoon.webp", width: 1280, height: 853, alt: "The blue track of the Manta roller coaster sweeping over a lagoon at SeaWorld Orlando", caption: "Manta's track over the lagoon at SeaWorld Orlando.", credit: "ThrillZing", creditHref: "https://commons.wikimedia.org/wiki/File:Manta's_track_sweeping_over_the_lagoon_with_pink_flowers_in_the_foreground_under_a_clear_blue_sky,_SeaWorld_Orlando,_March_2021_-_ThrillZing.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }),
  christmasTown: photo({ src: "/guides/picks/florida-theme-park-christmas-2026/busch-gardens-tampa-christmas-town-lit-trees.jpg", width: 1280, height: 853, alt: "Lit Christmas trees in red and green planters along a path at night during Christmas Town at Busch Gardens Tampa Bay", caption: "Christmas Town at Busch Gardens Tampa Bay.", credit: "zannaland", creditHref: "https://www.flickr.com/photos/22740503@N05/8256957668", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/" }),
  seaOfTrees: photo({ src: "/guides/picks/florida-theme-park-christmas-2026/seaworld-orlando-sea-of-trees.jpg", width: 1280, height: 853, alt: "Glowing Sea of Trees light displays floating on the lagoon at dusk at SeaWorld Orlando", caption: "The Sea of Trees on the lagoon during SeaWorld Orlando's Christmas Celebration.", credit: "simon17964", creditHref: "https://www.flickr.com/photos/7474760@N03/25026709865", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  clearwaterPier: photo({ src: "/guides/picks/things-to-do-st-petersburg-clearwater-summer-2026/clearwater-pier60.webp", width: 1400, height: 788, alt: "Pier 60 at Clearwater Beach, its boardwalk and covered end structure on pilings over the Gulf", caption: "Pier 60 at Clearwater Beach.", credit: "Jana Taylor", creditHref: "https://commons.wikimedia.org/wiki/File:Pier_60_at_Clearwater,_FL_2016_-_panoramio.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" }),
  // Unsplash, hotlinked as Unsplash's API guidelines ask. The photographer's own
  // description names the place: "St. Pete Beach, Florida, USA". Viewed and
  // checked on 2026-12-04 before use (wide sand, evening sky, low hotels).
  stPeteBeach: photo({ src: "https://images.unsplash.com/photo-1713993337002-f2d68811855a?auto=format&fit=crop&fm=jpg&q=80&w=1400&h=933", width: 1400, height: 933, alt: "Wide white sand at St. Pete Beach, Florida, under a streaked evening sky, with low hotels along the shore", caption: "The wide sand at St. Pete Beach.", credit: "Ela108 Garwacka-Goralik on Unsplash", creditHref: "https://unsplash.com/photos/a-beach-that-has-some-clouds-in-the-sky-Zd_epAdCQl8", license: "Unsplash License", licenseUrl: "https://unsplash.com/license" }),
  siestaSand: photo({ src: "/guides/picks/siesta-key-vs-lido-key/siesta-key-beach-sand.webp", width: 1400, height: 1050, alt: "The wide, pale quartz sand of Siesta Key Beach stretching to the water, with a rippled texture and small distant figures near the shoreline", caption: "The wide quartz sand of Siesta Beach on Siesta Key.", credit: "Fred Hsu", creditHref: "https://commons.wikimedia.org/wiki/File:2017_Sarasota_Enormity_of_Siesta_Beach_on_Siesta_Key_at_Sunset_03_FRD_9744.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" }),
  siestaLifeguard: photo({ src: "/guides/picks/siesta-key-vs-lido-key/the-verdict.webp", width: 1400, height: 788, alt: "A red lifeguard stand with an American flag and a red flag on the white sand of Siesta Key Beach", caption: "A red lifeguard stand on the white sand at Siesta Beach.", credit: "Mickey Luigi Logitmark", creditHref: "https://commons.wikimedia.org/wiki/File:Red_Lifeguard_Stand_at_Siesta_Key_Beach.jpg", license: "CC0 1.0 Universal", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/" }),
  annaMariaCoquina: photo({ src: "/guides/verified/nature-anna-maria-coquina-beach.webp", width: 1600, height: 900, alt: "Sea oats, white sand, and Gulf water at Coquina Beach on Anna Maria Island", caption: "Coquina Beach on the southern end of Anna Maria Island.", credit: "RayRR", creditHref: "https://commons.wikimedia.org/wiki/File:Late_afternoon_on_Coquina_Beach.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" }),
  buschSheikra: photo({ src: "/guides/verified/busch-gardens-sheikra-splash-hero.webp", width: 1280, height: 853, alt: "The red SheiKra dive coaster sending up a towering white water splashdown surrounded by palms under a bright blue sky at Busch Gardens Tampa Bay", caption: "SheiKra's splashdown at Busch Gardens Tampa Bay.", credit: "Jeremy Thompson", creditHref: "https://commons.wikimedia.org/wiki/File:Busch_Gardens_Tampa_098.jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  epicNintendo: photo({ src: "/guides/picks/universal-orlando-christmas-2026/nintendo-day.webp", width: 1280, height: 720, alt: "Brightly colored SUPER NINTENDO WORLD buildings under a blue sky at Epic Universe", caption: "Super Nintendo World at Universal Epic Universe.", credit: "Brunnofernando", creditHref: "https://commons.wikimedia.org/wiki/File:Super_Nintendo_World,_Epic_Universe,_Orlando,_Fl%C3%B3rida.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }),
  sarasotaRingling: photo({ src: "/guides/picks/things-to-do-in-sarasota-florida/cadzan-mansion.webp", width: 1190, height: 893, alt: "Ca' d'Zan, the Ringlings' Venetian Gothic mansion on Sarasota Bay, showing its tower and bayfront wings from the lawn, with palm trees in the foreground", caption: "Ca' d'Zan at The Ringling on Sarasota Bay.", credit: "HMSyume", creditHref: "https://commons.wikimedia.org/wiki/File:Ca%27_d%27Zan_at_Ringling_estate_in_Sarasota,_FL.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" }),
  stPetePier: photo({ src: "/guides/picks/things-to-do-st-petersburg-clearwater-summer-2026/st-pete-pier.webp", width: 1400, height: 809, alt: "The St. Pete Pier's angular rooftop building over Tampa Bay, with the amphitheater steps, a tram, and palm trees", caption: "The St. Pete Pier over Tampa Bay in downtown St. Petersburg.", credit: "Thank You (25 Millions ) views", creditHref: "https://commons.wikimedia.org/wiki/File:St._Pete_Pier.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }),
  daliMuseum: photo({ src: "/guides/picks/things-to-do-st-petersburg-clearwater-summer-2026/dali-museum-exterior.webp", width: 1400, height: 933, alt: "The Salvador Dalí Museum in St. Petersburg, a concrete building wrapped by a faceted glass geodesic bubble facade, palm trees in front", caption: "The Salvador Dalí Museum in downtown St. Petersburg.", credit: "Taty2007", creditHref: "https://commons.wikimedia.org/wiki/File:Salvador_Dal%C3%AD_Museum.JPG", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0/" }),
  tampaRiverwalk: photo({ src: "/guides/picks/things-to-do-in-tampa-florida/tampa-riverwalk.webp", width: 1400, height: 933, alt: "A paved waterfront promenade along the Hillsborough River with a historic bascule bridge, benches and trees", caption: "The Tampa Riverwalk along the Hillsborough River.", credit: "Barbthebuilder", creditHref: "https://commons.wikimedia.org/wiki/File:Tampa_architectural_photos_256.jpg", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" }),
  miamiSouthBeach: photo({ src: "/guides/picks/things-to-do-miami-summer-2026/south-pointe-park-pier-view.webp", width: 1400, height: 1050, alt: "The South Beach skyline and shoreline viewed from South Pointe Park Pier, with a lifeguard stand and beachgoers on the sand", caption: "South Beach viewed from South Pointe Park Pier in Miami Beach.", credit: "Dough4872", creditHref: "https://commons.wikimedia.org/wiki/File:Miami_Beach_from_South_Pointe_Park_Pier.jpeg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" }),
  fortLauderdaleBeach: photo({ src: "/guides/picks/things-to-do-fort-lauderdale-summer-2026/fort-lauderdale-beach-riomar.webp", width: 1400, height: 1050, alt: "The white curved wave wall and Riomar marker along the A1A beachfront promenade in Fort Lauderdale, with blue beach umbrellas and the ocean beyond", caption: "The curved wave wall along Fort Lauderdale's A1A beachfront.", credit: "Infrogmation of New Orleans", creditHref: "https://commons.wikimedia.org/wiki/File:Fort_Lauderdale_Florida_-_A1A_beachfront,_January_2018_-_04.jpg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" }),
  mkBigThunder: photo({ src: "/guides/picks/things-to-do-orlando-summer-2026/big-thunder-mountain.webp", width: 1400, height: 1050, alt: "Big Thunder Mountain Railroad's red-rock mountain structure at Magic Kingdom, with a train of riders cresting the track", caption: "Big Thunder Mountain Railroad at Magic Kingdom.", credit: "AmaryllisGardener", creditHref: "https://commons.wikimedia.org/wiki/File:Big_Thunder_Mountain_Railroad_2.jpg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" }),
  seaworldExpedition: photo({ src: "/guides/picks/things-to-do-orlando-summer-2026/seaworld-expedition-odyssey.webp", width: 1400, height: 897, alt: "The entrance to SeaWorld Orlando's Expedition Odyssey experience, with illuminated blue signage", caption: "Expedition Odyssey at SeaWorld Orlando.", credit: "Quxyz", creditHref: "https://commons.wikimedia.org/wiki/File:Expedition_Odyssey_Mar_2026.jpg", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }),
});

// ── Sources (read 2026-12-04) ───────────────────────────────────────────────
const S = Object.freeze({
  wdw: { label: "Walt Disney World, Wikipedia", url: "https://en.wikipedia.org/wiki/Walt_Disney_World" },
  uor: { label: "Universal Orlando, Wikipedia", url: "https://en.wikipedia.org/wiki/Universal_Orlando" },
  epic: { label: "Universal Epic Universe, Wikipedia", url: "https://en.wikipedia.org/wiki/Epic_Universe" },
  mk: { label: "Magic Kingdom, Wikipedia", url: "https://en.wikipedia.org/wiki/Magic_Kingdom" },
  epcot: { label: "EPCOT, Wikipedia", url: "https://en.wikipedia.org/wiki/Epcot" },
  dhs: { label: "Disney's Hollywood Studios, Wikipedia", url: "https://en.wikipedia.org/wiki/Disney%27s_Hollywood_Studios" },
  usf: { label: "Universal Studios Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Universal_Studios_Florida" },
  ioa: { label: "Universal Islands of Adventure, Wikipedia", url: "https://en.wikipedia.org/wiki/Universal_Islands_of_Adventure" },
  wizarding: { label: "The Wizarding World of Harry Potter (Universal Orlando), Wikipedia", url: "https://en.wikipedia.org/wiki/The_Wizarding_World_of_Harry_Potter_(Universal_Orlando_Resort)" },
  hogwartsExpress: { label: "Hogwarts Express, Universal Orlando (official)", url: "https://www.universalorlando.com/web/en/us/things-to-do/rides-attractions/hogwarts-express-kings-cross-station" },
  busch: { label: "Busch Gardens Tampa Bay, Wikipedia", url: "https://en.wikipedia.org/wiki/Busch_Gardens_Tampa_Bay" },
  seaworld: { label: "SeaWorld Orlando, Wikipedia", url: "https://en.wikipedia.org/wiki/SeaWorld_Orlando" },
  clearwater: { label: "Clearwater Beach, Wikipedia", url: "https://en.wikipedia.org/wiki/Clearwater_Beach,_Florida" },
  stpete: { label: "St. Pete Beach, Wikipedia", url: "https://en.wikipedia.org/wiki/St._Pete_Beach,_Florida" },
  events: { label: "Wayfind's verified Florida event listings", url: "https://www.gowayfind.com/florida-events" },
  siestaKey: { label: "Siesta Key, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Siesta_Key,_Florida" },
  siestaBeach: { label: "Siesta Beach, Wikipedia", url: "https://en.wikipedia.org/wiki/Siesta_Beach" },
  annaMaria: { label: "Anna Maria Island, Wikipedia", url: "https://en.wikipedia.org/wiki/Anna_Maria_Island" },
  sarasota: { label: "Sarasota, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Sarasota,_Florida" },
  stPetersburg: { label: "St. Petersburg, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/St._Petersburg,_Florida" },
  tampa: { label: "Tampa, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Tampa,_Florida" },
  miamiBeach: { label: "Miami Beach, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Miami_Beach,_Florida" },
  fortLauderdale: { label: "Fort Lauderdale, Florida, Wikipedia", url: "https://en.wikipedia.org/wiki/Fort_Lauderdale,_Florida" },
});

// ── Ticket offers. provider + offerId only; /api/commerce/go resolves them. ──
// Every id below was read from production on 2026-12-04: wf_experiences
// (Viator, link_ok true), wf_deals (Undercover Tourist, active), and the
// hand-verified registry lib/partnerOfferRegistry.js (Tiqets, Klook).
const T = Object.freeze({
  disney: { provider: "viator", offerId: "3805P1", label: "Get Disney World tickets", via: "Walt Disney World base ticket on Viator", also: { provider: "undercover_tourist", offerId: "5", seller: "Undercover Tourist" } },
  universal: { provider: "undercover_tourist", offerId: "66", label: "Get Universal tickets", via: "Universal Orlando tickets on Undercover Tourist", also: { provider: "klook", offerId: "orlando-klook-universal-admission", seller: "Klook" } },
  epcot: { provider: "undercover_tourist", offerId: "61", label: "Get EPCOT tickets", via: "1 day EPCOT ticket on Undercover Tourist", also: { provider: "viator", offerId: "3805P1", seller: "Viator" } },
  disneyPark: { provider: "viator", offerId: "3805P1", label: "Get park tickets", via: "Walt Disney World base ticket on Viator", also: { provider: "undercover_tourist", offerId: "5", seller: "Undercover Tourist" } },
  busch: { provider: "viator", offerId: "3348ORLBG_ARC", label: "Get Busch Gardens tickets", via: "Busch Gardens Tampa Bay admission on Viator", also: { provider: "tiqets", offerId: "tampa-hook-busch-gardens", seller: "Tiqets" } },
  seaworld: { provider: "undercover_tourist", offerId: "62", label: "Get SeaWorld tickets", via: "SeaWorld Orlando single day ticket on Undercover Tourist", also: { provider: "tiqets", offerId: "orlando-hook-seaworld", seller: "Tiqets" } },
  clearwaterDolphin: { provider: "viator", offerId: "179637P1", label: "Book a dolphin cruise", via: "Little Toot Dolphin Adventure at Clearwater Beach on Viator" },
  stPeteDolphin: { provider: "viator", offerId: "331104P1", label: "Book a dolphin tour", via: "Dolphin Tour in St. Pete Beach on Viator" },
  siestaTour: { provider: "viator", offerId: "136885P1", label: "Book a Siesta Key sunset tour", via: "Electric Bike Siesta Key Sunset Tour on Viator" },
  annaMariaDolphin: { provider: "viator", offerId: "203023P2", label: "Book a dolphin sunset cruise", via: "Anna Maria Island Dolphin Tours on Viator" },
  sarasotaKayak: { provider: "viator", offerId: "108117P1", label: "Book a Sarasota kayak tour", via: "Sarasota Guided Mangrove Tunnel Kayak Tour on Viator" },
  stPetePierCruise: { provider: "viator", offerId: "242020P5", label: "Book a St. Pete Pier cruise", via: "St. Pete Pier Tiki Boat cruise on Viator" },
  tampaAquarium: { provider: "klook", offerId: "tampa-family-florida-aquarium", label: "Get Florida Aquarium tickets", via: "The Florida Aquarium admission on Klook", also: { provider: "tiqets", offerId: "tampa-deal-florida-aquarium", seller: "Tiqets" } },
  stPeteDali: { provider: "tiqets", offerId: "tampa-date-dali-museum", label: "Get Dalí Museum tickets", via: "The Dalí Museum admission on Tiqets" },
  miamiEverglades: { provider: "tiqets", offerId: "miami-hook-everglades-safari-park", label: "Book a Miami airboat trip", via: "Everglades Safari Park admission on Tiqets" },
  ftlEverglades: { provider: "tiqets", offerId: "ftl-hook-everglades-holiday-park", label: "Book a Fort Lauderdale airboat", via: "Everglades Holiday Park admission on Tiqets" },
});

const side = (x) => Object.freeze(x);

// ── The matchups ────────────────────────────────────────────────────────────
export const COMPARE_PAGES = Object.freeze([
  Object.freeze({
    slug: "disney-world-vs-universal-orlando",
    title: "Disney World vs Universal Orlando: Which to Pick",
    h1: "Disney World vs Universal Orlando",
    navTitle: "Disney World vs Universal",
    description: "Disney World or Universal Orlando? Honest side by side comparing 4 vs 3 parks, Epic Universe, kids vs teens, distance apart, and park tickets.",
    keywords: ["disney vs universal", "disney world vs universal orlando", "universal vs disney world", "disney vs universal studios orlando", "is disney or universal better"],
    answer: "Pick Disney World for young kids, a first Orlando trip or a long stay, and pick Universal for teens, thrill rides and Harry Potter. With four or more days, many families split the trip and do both: the two resorts are about 8 miles apart.",
    sides: [
      side({ key: "disney", name: "Walt Disney World", short: "Disney World", photo: P.castleFireworks, ticket: T.disney, stay: "Lake Buena Vista, Florida",
        bestFor: ["Young kids and first-time Orlando visitors", "Classic characters, parades and castle fireworks", "Long stays: four theme parks and two water parks"] }),
      side({ key: "universal", name: "Universal Orlando Resort", short: "Universal", photo: P.epicChronos, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida",
        bestFor: ["Teens and thrill riders", "Harry Potter, Super Nintendo World and How to Train Your Dragon", "Shorter trips: three theme parks close together"] }),
    ],
    rows: [
      { label: "Theme parks", a: "4: Magic Kingdom, EPCOT, Hollywood Studios, Animal Kingdom", b: "3: Universal Studios Florida, Islands of Adventure, Epic Universe" },
      { label: "Water parks", a: "2", b: "1 (Volcano Bay)" },
      { label: "Size", a: "About 27,000 acres", b: "About 1,291 acres" },
      { label: "Where", a: "About 20 miles southwest of Orlando", b: "In Orlando, about 8 miles from Magic Kingdom" },
      { label: "Opened", a: "October 1, 1971", b: "June 7, 1990 (Epic Universe: May 22, 2025)" },
      { label: "Signature lands", a: "Cinderella Castle, Spaceship Earth, the Star Wars rides at Hollywood Studios", b: "The Wizarding World of Harry Potter in all three parks, Super Nintendo World" },
      { label: "Hotels on property", a: "31 Disney-owned resort hotels plus a campground", b: "11 resort hotels" },
      { label: "Nightlife", a: "Disney Springs shopping and dining district", b: "Universal CityWalk entertainment district" },
    ],
    pickA: "You have young children, it's your first time in Orlando, or you want five days or more of parks. Magic Kingdom alone is the most visited theme park in the world.",
    pickB: "Your group is mostly teens or adults who want thrill rides, you love Harry Potter or Nintendo, or you only have two or three days. Universal's parks sit much closer together, so less of the day goes to transit.",
    verdict: "There's no single winner, so pick by who is coming. Disney World is the bigger, longer vacation built around characters and storytelling. Universal is the tighter, ride-first trip with the strongest Harry Potter and Nintendo lands in Florida. If you have the days, do both.",
    faqs: [
      { q: "Is Disney World or Universal better for adults?", a: "Universal usually fits adults and teens who want thrill rides and Harry Potter or Nintendo lands. Disney World still works for adults who love EPCOT's food festivals and World Showcase. Pick by what your group wants to ride and eat." },
      { q: "Is Universal Orlando or Disney World better for young kids?", a: "Disney World. It has four theme parks built around characters, parades and gentle rides, and Magic Kingdom is the most visited theme park in the world for a reason. Universal has kid areas, but its headline rides lean older." },
      { q: "How far apart are Disney World and Universal Orlando?", a: "Magic Kingdom and Universal Studios Florida are about 8 miles apart in a straight line. Disney World sits about 20 miles southwest of Orlando, and Universal is inside Orlando." },
      { q: "How many days do you need for Disney World vs Universal?", a: "Disney World has four theme parks and two water parks, so a full visit runs four days or more. Universal has three theme parks and one water park, so two to three days covers most of it." },
      { q: "Can you do Disney World and Universal on the same trip?", a: "Yes. Many visitors split a week between them. The resorts are separately ticketed, so you need a ticket for each one." },
    ],
    sources: [S.wdw, S.uor, S.epic, S.mk],
    related: [{ label: "Universal Orlando at Christmas", href: "/guides/universal-orlando-christmas-2026" }, { label: "Florida theme park Christmas events", href: "/guides/florida-theme-park-christmas-2026" }],
  }),
  Object.freeze({
    slug: "disney-vs-universal-christmas",
    title: "Disney vs Universal at Christmas: Which Wins?",
    h1: "Disney vs Universal at Christmas",
    navTitle: "Disney vs Universal at Christmas",
    seasonal: "christmas",
    description: "Disney World or Universal Orlando for Christmas? Holiday events, dates, which ones need a separate ticket, and tickets for both.",
    keywords: ["disney vs universal christmas", "disney or universal at christmas", "universal orlando christmas vs disney world christmas", "best orlando theme park for christmas"],
    answer: "Disney World has more holiday events, including two separately ticketed Christmas parties, while Universal includes its core holiday celebration with regular park admission. Pick Disney for the biggest Christmas trip and Universal for holiday shows with no extra party ticket.",
    sides: [
      side({ key: "disney", name: "Walt Disney World at Christmas", short: "Disney", photo: P.castleChristmas, ticket: T.disney, stay: "Lake Buena Vista, Florida", series: ["mvmcp", "jollywood-nights", "epcot-festival-holidays"],
        bestFor: ["Families who want Christmas parades and castle lights", "Food lovers: EPCOT's Festival of the Holidays", "Adults on a night out: Jollywood Nights"] }),
      side({ key: "universal", name: "Universal Orlando at Christmas", short: "Universal", photo: P.universalParade, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida", series: ["universal-orlando-holidays"],
        bestFor: ["Visitors who don't want a separate party ticket", "Grinchmas and the nightly holiday parade", "Harry Potter and Nintendo fans in the holiday season"] }),
    ],
    rows: [
      { label: "Holiday events", a: "Mickey's Very Merry Christmas Party, Jollywood Nights, EPCOT Festival of the Holidays", b: "Universal Orlando Holidays: Grinchmas and the holiday parade" },
      { label: "Extra ticket?", a: "The two parties are separately ticketed; the EPCOT festival runs during regular park hours", b: "The core holiday celebration is included with admission to the park you visit" },
      { label: "Nights", a: "The parties run on select nights only", b: "Grinchmas and the parade run nightly through the season" },
      { label: "Best for", a: "A big, all-in Christmas vacation", b: "Holiday shows without a second ticket" },
    ],
    pickA: "Christmas is the reason for the trip, you have young kids who want the parade and cookies, or you want EPCOT's holiday food. Check the party nights first: they sell out.",
    pickB: "You want the holidays without paying for a separate party ticket, you have teens, or you'd rather spend Christmas week on rides with holiday shows mixed in.",
    verdict: "Disney World has the bigger Christmas, but the best parts cost extra and the most popular nights sell out. Universal is the simpler holiday trip: one park ticket gets you the season. For a first Christmas in Orlando with kids, pick Disney and book early. For everyone else, Universal gives more holiday per ticket.",
    faqs: [
      { q: "Do you need a separate ticket for Christmas at Disney World?", a: "For the parties, yes. Mickey's Very Merry Christmas Party and Disney Jollywood Nights are separately ticketed nights. EPCOT's International Festival of the Holidays runs during regular park hours." },
      { q: "Is Christmas at Universal Orlando included with admission?", a: "The core holiday celebration is included with admission to the park you visit. Meals, drinks and special experiences cost extra." },
      { q: "Which is better at Christmas, Disney or Universal?", a: "Disney has more holiday events and the classic parade. Universal includes its season with a regular ticket. Pick Disney for the biggest Christmas and Universal for the best value." },
      { q: "When does Christmas start at Disney World and Universal?", a: "See the dates above. They come from Wayfind's verified event listings and update as each park confirms its season." },
    ],
    sources: [S.events, S.wdw, S.uor],
    related: [{ label: "Universal Orlando Christmas guide", href: "/guides/universal-orlando-christmas-2026" }, { label: "Disney World holiday food guide", href: "/guides/disney-world-holiday-food-guide-2026" }, { label: "Christmas in Florida", href: "/christmas-in-florida" }],
  }),
  Object.freeze({
    slug: "epcot-vs-magic-kingdom",
    title: "EPCOT vs Magic Kingdom: Which Park to Pick?",
    h1: "EPCOT vs Magic Kingdom",
    navTitle: "EPCOT vs Magic Kingdom",
    description: "EPCOT or Magic Kingdom? Compare park size, 2025 crowd numbers, castle classics vs World Showcase food festivals, who each suits, and tickets.",
    keywords: ["epcot vs magic kingdom", "magic kingdom vs epcot", "epcot or magic kingdom for adults", "which disney park is best"],
    answer: "Pick Magic Kingdom for young kids, classic rides and the castle. Pick EPCOT for adults, food, drink and festivals around World Showcase.",
    sides: [
      side({ key: "magic-kingdom", name: "Magic Kingdom", short: "Magic Kingdom", photo: P.castleFireworks, ticket: T.disneyPark, stay: "Lake Buena Vista, Florida",
        bestFor: ["Young kids and first-time Disney visitors", "Classic Disney rides, parades and Cinderella Castle", "Fireworks over the castle"] }),
      side({ key: "epcot", name: "EPCOT", short: "EPCOT", photo: P.epcotMonorail, ticket: T.epcot, stay: "Lake Buena Vista, Florida",
        bestFor: ["Adults and older kids", "Food and drink around World Showcase", "Festivals through the year, including the holidays"] }),
    ],
    rows: [
      { label: "Theme", a: "Fairy tales, Disney characters and Americana", b: "Human achievement, innovation and world cultures" },
      { label: "Icon", a: "Cinderella Castle", b: "Spaceship Earth" },
      { label: "Opened", a: "October 1, 1971", b: "October 1, 1982" },
      { label: "Size", a: "Less than half the size of EPCOT", b: "305 acres, more than twice Magic Kingdom" },
      { label: "Visitors in 2025", a: "17.8 million, the most visited theme park in the world", b: "12.1 million" },
      { label: "Getting there", a: "Monorail from the Transportation and Ticket Center", b: "Monorail from the Transportation and Ticket Center" },
    ],
    pickA: "You have young kids, it's your first Disney day, or you want the castle, the parades and the classic rides.",
    pickB: "You're adults or traveling with older kids, you care about food and drink, or a festival is running during your visit.",
    verdict: "For a first visit with kids, Magic Kingdom is the one park that feels like Disney World. For adults, EPCOT is the better day: more space to walk, more to eat, and a festival most of the year.",
    faqs: [
      { q: "Is EPCOT or Magic Kingdom better for adults?", a: "EPCOT, for most adults. It's built around food, drink, world cultures and festivals. Magic Kingdom is the classic pick for kids and first-time visitors." },
      { q: "Which is bigger, EPCOT or Magic Kingdom?", a: "EPCOT. It covers 305 acres, more than twice the size of Magic Kingdom, so expect more walking." },
      { q: "Which is more crowded, EPCOT or Magic Kingdom?", a: "Magic Kingdom drew about 17.8 million visitors in 2025, the most of any theme park in the world. EPCOT drew about 12.1 million, on more than twice the land." },
      { q: "Can you do EPCOT and Magic Kingdom in one day?", a: "Only with a ticket that lets you switch parks the same day. Both connect to the monorail at the Transportation and Ticket Center." },
    ],
    sources: [S.mk, S.epcot],
    related: [{ label: "EPCOT vs Hollywood Studios", href: "/compare/epcot-vs-hollywood-studios" }, { label: "Disney World holiday food guide", href: "/guides/disney-world-holiday-food-guide-2026" }],
  }),
  Object.freeze({
    slug: "epcot-vs-hollywood-studios",
    title: "EPCOT vs Hollywood Studios: Which to Pick?",
    h1: "EPCOT vs Hollywood Studios",
    navTitle: "EPCOT vs Hollywood Studios",
    description: "EPCOT or Disney's Hollywood Studios? Compare Star Wars and Tower of Terror rides vs World Showcase food and festivals, park size, and tickets.",
    keywords: ["epcot vs hollywood studios", "hollywood studios vs epcot", "epcot or hollywood studios", "which disney park has star wars"],
    answer: "Pick Hollywood Studios for Star Wars, Toy Story and the biggest rides in a compact park. Pick EPCOT for food, festivals and a slower day around World Showcase.",
    sides: [
      side({ key: "hollywood-studios", name: "Disney's Hollywood Studios", short: "Hollywood Studios", photo: P.hollywoodTree, ticket: T.disneyPark, stay: "Lake Buena Vista, Florida",
        bestFor: ["Star Wars and Toy Story fans", "Thrill rides in a compact park", "A ride-focused Disney day"] }),
      side({ key: "epcot", name: "EPCOT", short: "EPCOT", photo: P.epcotLand, ticket: T.epcot, stay: "Lake Buena Vista, Florida",
        bestFor: ["Food, drink and world cultures", "Festivals through the year", "A slower, walking day"] }),
    ],
    rows: [
      { label: "Theme", a: "The Golden Age of Hollywood and the worlds of film", b: "Innovation and world cultures" },
      { label: "Headliners", a: "Star Wars: Rise of the Resistance, Millennium Falcon: Smugglers Run, Slinky Dog Dash, The Twilight Zone Tower of Terror", b: "Soarin' in The Land pavilion and the Spaceship Earth sphere" },
      { label: "Size", a: "135 acres", b: "305 acres" },
      { label: "Opened", a: "May 1, 1989", b: "October 1, 1982" },
      { label: "Visitors in 2025", a: "10.3 million", b: "12.1 million" },
      { label: "Holiday event", a: "Disney Jollywood Nights, a separately ticketed party", b: "International Festival of the Holidays during park hours" },
    ],
    pickA: "Rides are the priority, you love Star Wars or Toy Story, or you want a lot packed into a smaller park.",
    pickB: "You'd rather eat, drink and explore, a festival is on, or your group includes people who skip big rides.",
    verdict: "Hollywood Studios is the ride day, EPCOT is the food and culture day. Ride fans should pick Hollywood Studios. Groups that like to wander and eat should pick EPCOT.",
    faqs: [
      { q: "Is Hollywood Studios or EPCOT better for adults?", a: "Adults who want rides tend to pick Hollywood Studios for Star Wars and Tower of Terror. Adults who want food, drink and festivals tend to pick EPCOT." },
      { q: "Which park has Star Wars, EPCOT or Hollywood Studios?", a: "Hollywood Studios. It has Star Wars: Rise of the Resistance and Millennium Falcon: Smugglers Run." },
      { q: "Which is bigger, EPCOT or Hollywood Studios?", a: "EPCOT, at 305 acres. Hollywood Studios covers 135 acres." },
      { q: "Do EPCOT and Hollywood Studios have Christmas events?", a: "Yes. EPCOT runs the International Festival of the Holidays during park hours, and Hollywood Studios hosts Disney Jollywood Nights, a separately ticketed holiday party on select nights." },
    ],
    sources: [S.dhs, S.epcot, S.events],
    related: [{ label: "EPCOT vs Magic Kingdom", href: "/compare/epcot-vs-magic-kingdom" }, { label: "Disney vs Universal at Christmas", href: "/compare/disney-vs-universal-christmas" }],
  }),
  Object.freeze({
    slug: "universal-studios-vs-islands-of-adventure",
    title: "Universal Studios vs Islands of Adventure",
    h1: "Universal Studios vs Islands of Adventure",
    navTitle: "Universal Studios vs Islands of Adventure",
    description: "Universal Studios Florida or Islands of Adventure? Compare Diagon Alley vs Hogsmeade, roller coasters, Hogwarts Express ticket rules, and more.",
    keywords: ["universal studios vs islands of adventure", "universal vs islands of adventure", "islands of adventure vs universal studios", "which universal park is better"],
    answer: "Pick Islands of Adventure for roller coasters and Hogsmeade. Pick Universal Studios for movie rides, Diagon Alley and The Simpsons. Harry Potter fans should get a park-to-park ticket for the Hogwarts Express.",
    sides: [
      side({ key: "universal-studios", name: "Universal Studios Florida", short: "Universal Studios", photo: P.usfDiagon, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida",
        bestFor: ["Movie and TV rides", "Diagon Alley and Gringotts", "Halloween Horror Nights in the fall"] }),
      side({ key: "islands-of-adventure", name: "Universal Islands of Adventure", short: "Islands of Adventure", photo: P.seussLanding, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida",
        bestFor: ["Roller coasters and water rides", "Hogsmeade and Hogwarts castle", "Seuss Landing for young kids"] }),
    ],
    rows: [
      { label: "Theme", a: "Movies, TV and show business", b: "Themed islands from comics, books, legends and film" },
      { label: "Harry Potter area", a: "Diagon Alley (since 2014)", b: "Hogsmeade (since 2010)" },
      { label: "Roller coasters", a: "3", b: "5, plus 3 water rides" },
      { label: "Known for", a: "The Simpsons Ride, Fast & Furious: Hollywood Drift, Despicable Me Minion Mayhem, E.T. Adventure", b: "Seuss Landing, Hogsmeade and the park's coasters" },
      { label: "Opened", a: "June 7, 1990", b: "May 28, 1999" },
      { label: "Visitors in 2024", a: "About 9.5 million", b: "About 9.4 million" },
    ],
    pickA: "You love movie rides, you want Diagon Alley, or it's fall and you're going to Halloween Horror Nights.",
    pickB: "You want coasters and water rides, Hogsmeade is the Potter land on your list, or you have young kids who'll love Seuss Landing.",
    verdict: "Thrill riders should pick Islands of Adventure. Movie fans should pick Universal Studios. Harry Potter fans need both: the Hogwarts Express runs between Diagon Alley and Hogsmeade, and riding it requires a park-to-park ticket.",
    faqs: [
      { q: "Which is better, Universal Studios or Islands of Adventure?", a: "Islands of Adventure has more roller coasters (5 to 3) and water rides. Universal Studios has more movie and TV rides. Pick by what your group likes to ride." },
      { q: "Do you need a park-to-park ticket for the Hogwarts Express?", a: "Yes. The Hogwarts Express connects Diagon Alley in Universal Studios with Hogsmeade in Islands of Adventure, and riding it requires park-to-park admission." },
      { q: "Which Universal park has Hogwarts castle?", a: "Islands of Adventure, in its Hogsmeade area. Universal Studios has Diagon Alley." },
      { q: "Does the Hogwarts Express go to Epic Universe?", a: "No. It runs only between Universal Studios Florida and Islands of Adventure." },
    ],
    sources: [S.usf, S.ioa, S.wizarding, S.hogwartsExpress, S.uor],
    related: [{ label: "Disney World vs Universal Orlando", href: "/compare/disney-world-vs-universal-orlando" }, { label: "Universal Orlando Christmas guide", href: "/guides/universal-orlando-christmas-2026" }],
  }),
  Object.freeze({
    slug: "busch-gardens-vs-seaworld",
    title: "Busch Gardens vs SeaWorld: Which to Pick?",
    h1: "Busch Gardens vs SeaWorld",
    navTitle: "Busch Gardens vs SeaWorld",
    description: "Busch Gardens Tampa Bay or SeaWorld Orlando? Compare 8 coasters each, safari habitats vs marine life, 64-mile distance, and park tickets.",
    keywords: ["busch gardens vs seaworld", "seaworld vs busch gardens", "busch gardens tampa vs seaworld orlando", "busch gardens or seaworld for kids"],
    answer: "Pick Busch Gardens for big coasters and an African safari in Tampa. Pick SeaWorld for ocean animals and coasters next to Orlando's other parks. They're about 64 miles apart, so most people pick by where they're staying.",
    sides: [
      side({ key: "busch-gardens", name: "Busch Gardens Tampa Bay", short: "Busch Gardens", photo: P.buschSerengeti, ticket: T.busch, stay: "Busch Gardens Tampa Bay, Tampa, Florida",
        bestFor: ["Coaster fans: SheiKra, Cheetah Hunt, Iron Gwazi, Montu", "Safari style animal habitats like the Serengeti Plain", "A Tampa Bay trip"] }),
      side({ key: "seaworld", name: "SeaWorld Orlando", short: "SeaWorld", photo: P.seaworldManta, ticket: T.seaworld, stay: "SeaWorld Orlando, Orlando, Florida",
        bestFor: ["Ocean and marine animal fans", "Coasters near the other Orlando parks", "An add-on day on an Orlando trip"] }),
    ],
    rows: [
      { label: "Where", a: "Tampa", b: "Orlando, about 64 miles away in a straight line" },
      { label: "Theme", a: "Africa, with animals and coasters", b: "The ocean and marine life" },
      { label: "Roller coasters", a: "8", b: "8" },
      { label: "Size", a: "335 acres", b: "200 acres" },
      { label: "Opened", a: "March 31, 1959", b: "December 15, 1973" },
      { label: "Owner", a: "United Parks & Resorts", b: "United Parks & Resorts" },
    ],
    pickA: "You're staying in Tampa Bay, you want the most intense coasters, or you want land animals in big safari style habitats.",
    pickB: "You're already in Orlando, you want marine animals and shows, or you're adding one day to a Disney or Universal trip.",
    verdict: "Both parks have eight coasters and the same owner, so location decides most trips. Busch Gardens is the bigger park and the coaster pick in Tampa. SeaWorld is the easy add-on in Orlando with a marine focus.",
    faqs: [
      { q: "Is Busch Gardens or SeaWorld better for coasters?", a: "Both list eight roller coasters. Busch Gardens is known for SheiKra, Cheetah Hunt, Iron Gwazi and Montu. SeaWorld's coasters include Kraken and Manta." },
      { q: "How far is Busch Gardens from SeaWorld Orlando?", a: "About 64 miles in a straight line. Busch Gardens is in Tampa and SeaWorld is in Orlando." },
      { q: "Are Busch Gardens and SeaWorld owned by the same company?", a: "Yes. Both are owned and operated by United Parks & Resorts." },
      { q: "Which is better for animals, Busch Gardens or SeaWorld?", a: "Busch Gardens is an African themed animal park with habitats like the Serengeti Plain. SeaWorld focuses on ocean and marine life. Pick by the animals your group wants to see." },
    ],
    sources: [S.busch, S.seaworld],
    related: [{ label: "Busch Gardens vs SeaWorld at Christmas", href: "/compare/busch-gardens-vs-seaworld-christmas" }, { label: "SeaWorld Orlando Christmas Celebration guide", href: "/guides/seaworld-orlando-christmas-celebration-2026" }],
  }),
  Object.freeze({
    slug: "busch-gardens-vs-seaworld-christmas",
    title: "Busch Gardens vs SeaWorld at Christmas",
    h1: "Busch Gardens vs SeaWorld at Christmas",
    navTitle: "Busch Gardens vs SeaWorld at Christmas",
    seasonal: "christmas",
    description: "Christmas Town at Busch Gardens or SeaWorld Orlando's Christmas Celebration? Dates, what each one is, and tickets for both.",
    keywords: ["busch gardens vs seaworld christmas", "christmas town vs seaworld christmas celebration", "busch gardens christmas town or seaworld christmas"],
    answer: "Pick Busch Gardens Christmas Town for holiday lights in Tampa Bay. Pick SeaWorld's Christmas Celebration for holiday shows, including an ice skating show, in Orlando. Both are included with park admission on select nights.",
    sides: [
      side({ key: "busch-gardens", name: "Christmas Town at Busch Gardens", short: "Busch Gardens", photo: P.christmasTown, ticket: T.busch, stay: "Busch Gardens Tampa Bay, Tampa, Florida", series: ["christmas-town"],
        bestFor: ["Holiday lights you can walk through", "Coasters running after dark", "A Tampa Bay holiday night"] }),
      side({ key: "seaworld", name: "SeaWorld Orlando Christmas Celebration", short: "SeaWorld", photo: P.seaOfTrees, ticket: T.seaworld, stay: "SeaWorld Orlando, Orlando, Florida", series: ["seaworld-orlando-christmas"],
        bestFor: ["Holiday shows, including Winter Wonderland on Ice", "A Sesame Street Christmas parade for little kids", "An Orlando holiday night"] }),
    ],
    rows: [
      { label: "What it is", a: "Holiday lights, shows and seasonal food with the coasters running", b: "Holiday shows, an ice skating show and a Sesame Street Christmas parade" },
      { label: "Extra ticket?", a: "Included with park admission", b: "Included with park admission" },
      { label: "Where", a: "Tampa", b: "Orlando" },
      { label: "Lean", a: "Lights first", b: "Shows first" },
    ],
    pickA: "You want a walk-through lights night, you're in Tampa Bay, or your group wants coasters in the dark.",
    pickB: "You'd rather watch shows, you have young Sesame Street fans, or you're already in Orlando.",
    verdict: "Christmas Town is the lights pick and SeaWorld is the shows pick. Neither costs extra beyond park admission, so pick the city you're in, then pick lights or shows.",
    faqs: [
      { q: "Is Christmas Town included with Busch Gardens admission?", a: "Yes. Christmas Town runs on select nights and is included with park admission." },
      { q: "Is SeaWorld's Christmas Celebration included with admission?", a: "Yes. It runs on select dates and is included with park admission." },
      { q: "Which has better Christmas lights, Busch Gardens or SeaWorld?", a: "Busch Gardens' Christmas Town is built around walking through the lights. SeaWorld's season is led by its shows." },
      { q: "When are Christmas Town and SeaWorld's Christmas Celebration?", a: "See the dates above. They come from Wayfind's verified event listings and update as each park confirms its season." },
    ],
    sources: [S.events, S.busch, S.seaworld],
    related: [{ label: "Busch Gardens vs SeaWorld", href: "/compare/busch-gardens-vs-seaworld" }, { label: "SeaWorld Orlando Christmas Celebration guide", href: "/guides/seaworld-orlando-christmas-celebration-2026" }, { label: "Christmas in Florida", href: "/christmas-in-florida" }],
  }),
  Object.freeze({
    slug: "clearwater-beach-vs-st-pete-beach",
    title: "Clearwater Beach vs St. Pete Beach: Comparison",
    h1: "Clearwater Beach vs St. Pete Beach",
    navTitle: "Clearwater Beach vs St. Pete Beach",
    description: "Clearwater Beach or St. Pete Beach? Compare Pier 60 and boat tours vs Pass-a-Grille sunsets and the Don CeSar, sand, vibe, and dolphin cruises.",
    keywords: ["clearwater beach vs st pete beach", "st pete beach vs clearwater beach", "clearwater or st pete beach", "clearwater beach vs st pete"],
    answer: "Pick Clearwater Beach for a lively beach town with Pier 60, boat tours and a busy waterfront. Pick St. Pete Beach for sunsets, historic Pass-a-Grille and the Don CeSar. They're about 20 miles apart.",
    sides: [
      side({ key: "clearwater-beach", name: "Clearwater Beach", short: "Clearwater", photo: P.clearwaterPier, ticket: T.clearwaterDolphin, stay: "Clearwater Beach, Florida",
        bestFor: ["Pier 60 and its nightly sunset celebration", "Boat tours, parasailing and dolphin cruises", "A busy, walkable beach scene"] }),
      side({ key: "st-pete-beach", name: "St. Pete Beach", short: "St. Pete Beach", photo: P.stPeteBeach, ticket: T.stPeteDolphin, stay: "St. Pete Beach, Florida",
        bestFor: ["Historic Pass-a-Grille and the Don CeSar", "Sunsets: its motto is The Sunset Capital of Florida", "Corey Avenue's bars, restaurants and shops"] }),
    ],
    rows: [
      { label: "What it is", a: "A beach on a barrier island in the city of Clearwater", b: "A beach city covering all of Long Key, a barrier island" },
      { label: "Beach", a: "2.5 miles of white sand along the Gulf", b: "Long Key's Gulf shore, with Pass-a-Grille at the south end" },
      { label: "Landmarks", a: "Pier 60, the marina, Sand Key Park next door", b: "Pass-a-Grille Historic District, the Don CeSar, Corey Avenue" },
      { label: "Known for", a: "Named the best beach in the US by TripAdvisor in 2019", b: "The Sunset Capital of Florida" },
    ],
    pickA: "You want a busy beach with things going on: the pier, boat tours, water sports and restaurants within walking distance.",
    pickB: "You want historic Pass-a-Grille, the Don CeSar, sunsets and a downtown strip on Corey Avenue.",
    verdict: "Clearwater Beach is the classic, busy beach town with the most to do on the water. St. Pete Beach is the pick for sunsets, Pass-a-Grille's small historic district and the Don CeSar. Both are on the Gulf, about 20 miles apart, so it's easy to see both.",
    faqs: [
      { q: "Which is better, Clearwater Beach or St. Pete Beach?", a: "Clearwater Beach suits people who want a busy beach with the pier, boat tours and water sports. St. Pete Beach suits people who want sunsets, historic Pass-a-Grille and the Don CeSar." },
      { q: "How far is Clearwater Beach from St. Pete Beach?", a: "About 20 miles. St. Pete Beach is south of Clearwater Beach, and both are on Gulf barrier islands in Pinellas County." },
      { q: "Which is closer to Tampa airport?", a: "Clearwater Beach, at about 20 miles from Tampa International Airport. St. Pete-Clearwater International Airport is also close to Clearwater Beach." },
      { q: "Can you see dolphins at Clearwater Beach and St. Pete Beach?", a: "Dolphin cruises leave from both. Boat tours often spot dolphins in the Gulf, but no tour can promise a sighting." },
    ],
    sources: [S.clearwater, S.stpete],
    ticketsHeading: "Dolphin tours from both beaches",
    related: [{ label: "Siesta Key vs Lido Key", href: "/guides/siesta-key-vs-lido-key" }, { label: "Best Florida beaches", href: "/beaches" }],
  }),
  Object.freeze({
    slug: "siesta-key-vs-anna-maria-island",
    title: "Siesta Key vs Anna Maria Island: Which to Pick",
    h1: "Siesta Key vs Anna Maria Island",
    navTitle: "Siesta Key vs Anna Maria Island",
    description: "Siesta Key or Anna Maria Island? Sand, crowds, free trolleys, beaches, who each Gulf island suits, and guided tours on both.",
    keywords: ["siesta key vs anna maria island", "anna maria island vs siesta key", "siesta key or anna maria island", "best sarasota gulf coast island"],
    answer: "Pick Siesta Key for its wide, 99% pure quartz sand beach and lively Siesta Key Village close to Sarasota. Pick Anna Maria Island for three low-key beach towns, a free island trolley and an older Florida feel.",
    sides: [
      side({ key: "siesta-key", name: "Siesta Key", short: "Siesta Key", photo: P.siestaSand, ticket: T.siestaTour, stay: "Siesta Key, Florida",
        bestFor: ["Wide 99% pure quartz sand that stays cool underfoot", "Walkable dining and nightlife in Siesta Key Village", "Quick access to downtown Sarasota across two bridges"] }),
      side({ key: "anna-maria-island", name: "Anna Maria Island", short: "Anna Maria Island", photo: P.annaMariaCoquina, ticket: T.annaMariaDolphin, stay: "Anna Maria Island, Florida",
        bestFor: ["Three small beach towns: Anna Maria, Holmes Beach and Bradenton Beach", "Getting around without driving on the free MCAT island trolley", "Slower Gulf days at Coquina Beach, Manatee Public Beach and Bean Point"] }),
    ],
    rows: [
      { label: "Where", a: "Barrier island in Sarasota County, west of Sarasota", b: "Barrier island in Manatee County, west of Bradenton" },
      { label: "Island length", a: "About 8 miles long", b: "About 7 miles long" },
      { label: "Towns and hubs", a: "Siesta Key Village and South Village", b: "Three cities: Anna Maria, Holmes Beach and Bradenton Beach" },
      { label: "Signature beaches", a: "Siesta Beach (99% pure quartz sand), Crescent Beach and Turtle Beach", b: "Coquina Beach, Manatee Public Beach and Bean Point" },
      { label: "Bridge access", a: "Two mainland bridges into Sarasota", b: "Anna Maria Island Bridge, Cortez Bridge and Longboat Pass Bridge" },
      { label: "Getting around", a: "Car, walking in the village or open-air shuttles", b: "Free daily MCAT trolley running Gulf Drive from Coquina Beach to Anna Maria City Pier" },
    ],
    pickA: "You want Siesta Beach's famous white quartz sand, an active village strip for dinner and drinks, or an easy base right next to Sarasota's museums and bayfront.",
    pickB: "You want a quieter, low-rise Gulf island split across three small towns, easy trolley riding along Gulf Drive, and long stretches of shoreline from Coquina Beach to Bean Point.",
    verdict: "Siesta Key wins on pure beach scale and lively village energy. Anna Maria Island wins on small-town pace and island-wide charm. They sit about 19 miles apart in a straight line across Sarasota Bay and Longboat Key, so longer Gulf trips can easily visit both.",
    faqs: [
      { q: "Is Siesta Key or Anna Maria Island better for families?", a: "Anna Maria Island often fits families looking for a quieter low-rise island with the free trolley along Gulf Drive. Siesta Key suits families who want a very wide beach at Siesta Beach and quick drives into Sarasota." },
      { q: "What makes Siesta Key sand different from Anna Maria Island?", a: "Siesta Beach's sand is about 99% pure quartz washed down from the Appalachian Mountains, which keeps it unusually bright and cool underfoot even on hot days." },
      { q: "How far apart are Siesta Key and Anna Maria Island?", a: "They sit about 19 miles apart in a straight line along the Gulf Coast, separated by Sarasota Bay and Longboat Key." },
      { q: "Does Anna Maria Island have a free trolley?", a: "Yes. Manatee County Area Transit runs a free daily island trolley along Gulf Drive between Coquina Beach in the south and the Anna Maria City Pier in the north." },
    ],
    sources: [S.siestaKey, S.siestaBeach, S.annaMaria],
    ticketsHeading: "Guided tours on both islands",
    related: [{ label: "Siesta Key vs Lido Key", href: "/guides/siesta-key-vs-lido-key" }, { label: "Anna Maria Island day trip", href: "/guides/anna-maria-island-day-trip" }, { label: "Beaches near Sarasota and Manatee", href: "/best-beaches/manatee-sarasota" }],
  }),
  Object.freeze({
    slug: "clearwater-beach-vs-siesta-key",
    title: "Clearwater Beach vs Siesta Key: Which to Pick",
    h1: "Clearwater Beach vs Siesta Key",
    navTitle: "Clearwater Beach vs Siesta Key",
    description: "Clearwater Beach or Siesta Key? Quartz sand vs Pier 60, island size, vibe, distance apart, and guided tours from both beaches.",
    keywords: ["clearwater beach vs siesta key", "siesta key vs clearwater beach", "clearwater or siesta key", "best florida gulf beach"],
    answer: "Pick Clearwater Beach for a resort-style waterfront with Pier 60, a busy marina and quick access to Tampa Bay. Pick Siesta Key for its huge 99% pure quartz sand beach and laid-back Sarasota barrier-island feel.",
    sides: [
      side({ key: "clearwater-beach", name: "Clearwater Beach", short: "Clearwater Beach", photo: P.clearwaterPier, ticket: T.clearwaterDolphin, stay: "Clearwater Beach, Florida",
        bestFor: ["Pier 60, waterfront dining and a busy resort promenade", "Marina boat tours, dolphin cruises and water sports", "Easy access from Tampa International Airport"] }),
      side({ key: "siesta-key", name: "Siesta Key", short: "Siesta Key", photo: P.siestaLifeguard, ticket: T.siestaTour, stay: "Siesta Key, Florida",
        bestFor: ["Wide 99% pure quartz sand that stays cool underfoot", "Slower barrier-island neighborhoods and Siesta Key Village", "Pairing a beach week with Sarasota's arts and dining"] }),
    ],
    rows: [
      { label: "Where", a: "Barrier island in Pinellas County, west of Tampa", b: "Barrier island in Sarasota County, west of Sarasota" },
      { label: "Distance apart", a: "About 52 miles north of Siesta Key in a straight line", b: "About 52 miles south of Clearwater Beach in a straight line" },
      { label: "Shoreline and sand", a: "2.5 miles of white sand along the Gulf", b: "8-mile barrier island anchored by Siesta Beach's 99% pure quartz sand" },
      { label: "Main hub", a: "Pier 60, Beach Walk promenade and the Clearwater Marina", b: "Siesta Beach pavilion, Siesta Key Village and Turtle Beach" },
      { label: "Nearby city", a: "Clearwater, St. Petersburg and Tampa", b: "Downtown Sarasota, St. Armands Circle and Lido Key" },
      { label: "Known for", a: "Named the best beach in the US by TripAdvisor in 2019", b: "Cool-underfoot quartz sand originated from the Appalachian Mountains" },
    ],
    pickA: "You want beachfront high-rise resorts, a walkable promenade, Pier 60 sunset activity and a full marina of dolphin cruises within a short ride of Tampa.",
    pickB: "The sand itself is the centerpiece of your trip, you prefer a sprawling barrier island over a dense resort strip, or you are already staying around Sarasota.",
    verdict: "Clearwater Beach is the busier, resort-and-marina beach town with the easiest access to Tampa Bay. Siesta Key is the sand-first Gulf island with softer, wider quartz shoreline and a calmer Sarasota pace. Both are classic Gulf Coast picks, about 52 miles apart.",
    faqs: [
      { q: "Which has better sand, Clearwater Beach or Siesta Key?", a: "Siesta Key is famous for Siesta Beach's 99% pure quartz sand, which is unusually fine and stays cool underfoot. Clearwater Beach also has wide white Gulf sand, paired with a livelier beachfront strip." },
      { q: "How far is Clearwater Beach from Siesta Key?", a: "They are about 52 miles apart in a straight line along Florida's Gulf Coast, connected inland by Interstate 275 over the Sunshine Skyway Bridge." },
      { q: "Is Clearwater Beach or Siesta Key better for kids?", a: "Both have gentle Gulf water and wide sand. Clearwater Beach adds Pier 60 and a big marina for dolphin cruises, while Siesta Key gives families extra room to spread out on Siesta Beach." },
      { q: "Which is closer to Tampa International Airport?", a: "Clearwater Beach is much closer, sitting about 20 miles west of Tampa International Airport. Siesta Key is farther south next to Sarasota." },
    ],
    sources: [S.clearwater, S.siestaKey, S.siestaBeach],
    ticketsHeading: "Guided tours from both beaches",
    related: [{ label: "Siesta Key beaches", href: "/beaches/siesta-key" }, { label: "St. Petersburg and Clearwater guide", href: "/guides/things-to-do-st-petersburg-clearwater-summer-2026" }, { label: "Florida beaches", href: "/beaches" }],
  }),
  Object.freeze({
    slug: "busch-gardens-vs-universal-orlando",
    title: "Busch Gardens vs Universal Orlando: Which Wins",
    h1: "Busch Gardens vs Universal Orlando",
    navTitle: "Busch Gardens vs Universal",
    description: "Busch Gardens Tampa Bay or Universal Orlando? Coasters, animal habitats, Harry Potter and Nintendo, distance apart, and tickets for both.",
    keywords: ["busch gardens vs universal orlando", "universal orlando vs busch gardens", "busch gardens or universal studios", "busch gardens tampa vs universal"],
    answer: "Pick Busch Gardens Tampa Bay for an African-themed coaster and animal park on a Tampa Bay trip. Pick Universal Orlando for a multi-day resort with three theme parks, Harry Potter and Super Nintendo World.",
    sides: [
      side({ key: "busch-gardens", name: "Busch Gardens Tampa Bay", short: "Busch Gardens", photo: P.buschSheikra, ticket: T.busch, stay: "Busch Gardens Tampa Bay, Tampa, Florida",
        bestFor: ["Big roller coasters: Iron Gwazi, SheiKra, Cheetah Hunt and Montu", "African safari-style animal habitats like the Serengeti Plain", "A one-day park stop on a Tampa Bay or Gulf Coast trip"] }),
      side({ key: "universal", name: "Universal Orlando Resort", short: "Universal", photo: P.epicNintendo, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida",
        bestFor: ["Multi-day resort trips across three theme parks and Volcano Bay", "The Wizarding World of Harry Potter across all three parks", "Super Nintendo World and immersive movie-themed lands"] }),
    ],
    rows: [
      { label: "Where", a: "Tampa, about 65 miles southwest of Universal in a straight line", b: "Orlando" },
      { label: "Scale", a: "1 theme park covering 335 acres", b: "3 theme parks plus Volcano Bay water park across about 1,291 acres" },
      { label: "Theme", a: "Africa, pairing roller coasters with large animal habitats", b: "Movies, TV, Harry Potter, Nintendo and themed worlds" },
      { label: "Headliners", a: "8 roller coasters including Iron Gwazi, SheiKra, Cheetah Hunt and Montu", b: "Diagon Alley, Hogsmeade, Super Nintendo World and Epic Universe" },
      { label: "Opened", a: "March 31, 1959", b: "June 7, 1990 (Epic Universe: May 22, 2025)" },
      { label: "Typical visit", a: "1 full day", b: "2 to 4 days across the three theme parks" },
    ],
    pickA: "You are staying in Tampa Bay, Clearwater or Sarasota, you want one big day of roller coasters plus live animal habitats, or you prefer a single-park trip without resort transit.",
    pickB: "You want a multi-day theme park vacation in Orlando, your group loves Harry Potter or Nintendo, or you want blockbuster dark rides alongside coasters.",
    verdict: "Busch Gardens is Florida's standout single-park mix of intense coasters and safari-style animal habitats, ideal when you are on the Gulf Coast. Universal Orlando is a full three-park resort built for multi-day trips and immersive movie worlds. Pick by your home base and how many park days you want.",
    faqs: [
      { q: "How far is Busch Gardens Tampa from Universal Orlando?", a: "They are about 65 miles apart in a straight line between Tampa and Orlando, connected mainly by Interstate 4." },
      { q: "Which has better roller coasters, Busch Gardens or Universal?", a: "Busch Gardens packs eight roller coasters including Iron Gwazi, SheiKra, Cheetah Hunt and Montu into one 335-acre park. Universal spreads its coasters and blockbuster dark rides across three separate theme parks." },
      { q: "Is Busch Gardens or Universal better for one day?", a: "Busch Gardens fits cleanly into one full park day because everything sits inside a single 335-acre park. Universal Orlando has three theme parks plus a water park, so one day only scratches the surface." },
      { q: "Do Busch Gardens and Universal share a ticket?", a: "No. Busch Gardens Tampa Bay is owned by United Parks & Resorts, while Universal Orlando Resort is owned by NBCUniversal, so each requires its own ticket." },
    ],
    sources: [S.busch, S.uor, S.epic],
    related: [{ label: "Things to do in Tampa", href: "/guides/things-to-do-in-tampa-florida" }, { label: "Orlando guide", href: "/guides/things-to-do-orlando-summer-2026" }],
  }),
  Object.freeze({
    slug: "sarasota-vs-st-petersburg",
    title: "Sarasota vs St. Petersburg: Which City to Pick",
    h1: "Sarasota vs St. Petersburg",
    navTitle: "Sarasota vs St. Petersburg",
    description: "Sarasota or St. Petersburg? Arts museums, barrier islands, bayfront life, how far apart they sit across Tampa Bay, and water tours in both.",
    keywords: ["sarasota vs st petersburg", "st petersburg vs sarasota", "sarasota or st pete", "sarasota vs st pete vacation"],
    answer: "Pick Sarasota for Siesta Key's quartz sand, The Ringling estate and a smaller coastal city feel. Pick St. Petersburg for a bigger walkable downtown, the St. Pete Pier, the Dalí Museum and Tampa Bay energy.",
    sides: [
      side({ key: "sarasota", name: "Sarasota", short: "Sarasota", photo: P.sarasotaRingling, ticket: T.sarasotaKayak, stay: "Sarasota, Florida",
        bestFor: ["The Ringling Museum of Art, Ca' d'Zan and circus heritage", "Barrier islands next door: Siesta Key, Lido Key and Longboat Key", "A smaller, resort-and-arts coastal city"] }),
      side({ key: "st-petersburg", name: "St. Petersburg", short: "St. Petersburg", photo: P.stPetePier, ticket: T.stPetePierCruise, stay: "St. Petersburg, Florida",
        bestFor: ["The 26-acre St. Pete Pier district on Tampa Bay", "Museum row: Salvador Dalí Museum, Chihuly Collection and MFA", "A larger, walkable urban downtown with Pinellas beaches nearby"] }),
    ],
    rows: [
      { label: "Population (2020 census)", a: "54,842", b: "258,308" },
      { label: "Where", a: "Sarasota County on Sarasota Bay", b: "Pinellas County peninsula between Tampa Bay and the Gulf" },
      { label: "Distance apart", a: "About 31 miles south of St. Petersburg in a straight line", b: "Connected south to Sarasota County via the Sunshine Skyway Bridge (I-275)" },
      { label: "Signature arts", a: "The John and Mable Ringling Museum of Art and Ca' d'Zan", b: "The Salvador Dalí Museum, Museum of Fine Arts and Chihuly Collection" },
      { label: "Waterfront anchor", a: "Bayfront Park and St. Armands Circle on Lido Key", b: "The St. Pete Pier (reopened 2020) and downtown waterfront parks" },
      { label: "Nearest Gulf beaches", a: "Siesta Beach, Lido Beach and Longboat Key", b: "St. Pete Beach, Pass-a-Grille and Fort De Soto Park" },
    ],
    pickA: "You want Siesta Key's quartz sand right across the bridge, The Ringling's bayfront estate and a smaller, quieter coastal town pace.",
    pickB: "You want a larger, lively walkable downtown anchored by the St. Pete Pier, several major art museums close together and quick access to both Tampa and Pinellas beaches.",
    verdict: "Both cities combine serious Florida art museums with barrier-island beaches. Sarasota feels smaller and beach-led, anchored by Siesta Key and The Ringling. St. Petersburg feels more urban and energetic, anchored by downtown, the Pier and the Dalí Museum. The Sunshine Skyway Bridge connects them in one scenic drive.",
    faqs: [
      { q: "How far is Sarasota from St. Petersburg?", a: "They sit about 31 miles apart in a straight line across lower Tampa Bay, connected by Interstate 275 over the Bob Graham Sunshine Skyway Bridge." },
      { q: "Is Sarasota or St. Petersburg better for beaches?", a: "Both sit minutes from barrier-island Gulf beaches. Sarasota puts you closest to Siesta Beach and Lido Key, while St. Petersburg puts you closest to St. Pete Beach and Pass-a-Grille." },
      { q: "Which city is bigger, Sarasota or St. Petersburg?", a: "St. Petersburg is nearly five times larger by city population, with 258,308 residents in the 2020 census compared with 54,842 in Sarasota." },
      { q: "Which city has better museums, Sarasota or St. Petersburg?", a: "Sarasota's centerpiece is The Ringling museum complex and historic Ca' d'Zan mansion. St. Petersburg clusters the Salvador Dalí Museum, Museum of Fine Arts, Chihuly Collection and Florida Holocaust Museum downtown." },
    ],
    sources: [S.sarasota, S.stPetersburg, S.siestaKey],
    ticketsHeading: "Water tours in both cities",
    related: [{ label: "Things to do in Sarasota", href: "/things-to-do/sarasota" }, { label: "Things to do in St. Petersburg", href: "/things-to-do/st-petersburg" }, { label: "Sarasota local guide", href: "/guides/things-to-do-sarasota" }],
  }),
  Object.freeze({
    slug: "tampa-vs-st-petersburg",
    title: "Tampa vs St. Petersburg: Which Side of the Bay",
    h1: "Tampa vs St. Petersburg",
    navTitle: "Tampa vs St. Petersburg",
    description: "Tampa or St. Petersburg? Riverwalk and Ybor City vs St. Pete Pier and the Dalí Museum, plus beaches, drive distance, and tickets for both.",
    keywords: ["tampa vs st petersburg", "st petersburg vs tampa", "tampa vs st pete", "stay in tampa or st petersburg"],
    answer: "Pick Tampa for major attractions like Busch Gardens and The Florida Aquarium, historic Ybor City and the 2.6-mile Riverwalk. Pick St. Petersburg for a walkable bayfront downtown, the Dalí Museum and closer Gulf beaches.",
    sides: [
      side({ key: "tampa", name: "Tampa", short: "Tampa", photo: P.tampaRiverwalk, ticket: T.tampaAquarium, stay: "Downtown Tampa, Florida",
        bestFor: ["The 2.6-mile Tampa Riverwalk and Channelside waterfront", "Big family attractions: Busch Gardens and The Florida Aquarium", "Historic Ybor City's 1880s cigar heritage and Cuban dining"] }),
      side({ key: "st-petersburg", name: "St. Petersburg", short: "St. Petersburg", photo: P.daliMuseum, ticket: T.stPeteDali, stay: "Downtown St. Petersburg, Florida",
        bestFor: ["The Salvador Dalí Museum and downtown arts district", "The 26-acre St. Pete Pier on Tampa Bay", "Shorter drives to Pinellas Gulf beaches like St. Pete Beach"] }),
    ],
    rows: [
      { label: "Population (2020 census)", a: "403,364 (Florida's third-most populous city)", b: "258,308" },
      { label: "Waterfront centerpiece", a: "2.6-mile Tampa Riverwalk along the Hillsborough River", b: "26-acre St. Pete Pier stretching into Tampa Bay" },
      { label: "Headline attractions", a: "Busch Gardens Tampa Bay, The Florida Aquarium and ZooTampa", b: "Salvador Dalí Museum, Museum of Fine Arts and Chihuly Collection" },
      { label: "Historic character", a: "Ybor City, founded in the 1880s by cigar makers", b: "Downtown waterfront parks and the Sunshine City nickname" },
      { label: "Gulf beach access", a: "Across the bay in Pinellas County", b: "On the same Pinellas peninsula, minutes from St. Pete Beach" },
      { label: "Distance apart", a: "About 17 miles northeast of St. Petersburg in a straight line", b: "Connected to Tampa by the Howard Frankland, Gandy and Courtney Campbell spans" },
    ],
    pickA: "Your trip centers on Busch Gardens, The Florida Aquarium, downtown Riverwalk dining or historic Ybor City, or you want to stay right next to Tampa International Airport.",
    pickB: "You want a compact, walkable arts-and-pier downtown with quick access to Gulf beaches on the Pinellas peninsula.",
    verdict: "Tampa is the bigger metro hub with headline family attractions, Ybor City and the Riverwalk. St. Petersburg is the artsier, more beach-adjacent peninsula city built around its pier and museums. Because they sit only about 17 miles apart across Tampa Bay, most visitors spend time in both.",
    faqs: [
      { q: "Should I stay in Tampa or St. Petersburg for a beach trip?", a: "St. Petersburg puts you on the Pinellas peninsula much closer to Gulf beaches like St. Pete Beach and Pass-a-Grille. Staying in Tampa requires crossing Tampa Bay to reach the Gulf beaches." },
      { q: "How far apart are downtown Tampa and St. Petersburg?", a: "They sit about 17 miles apart in a straight line across Tampa Bay, linked by major crossings including the Gandy Bridge and Courtney Campbell Causeway." },
      { q: "Which is better for families with kids, Tampa or St. Petersburg?", a: "Tampa holds the biggest family attractions, including Busch Gardens Tampa Bay, The Florida Aquarium and Glazer Children's Museum. St. Petersburg pairs its walkable pier park with closer Gulf beach access." },
      { q: "Can you visit both Tampa and St. Petersburg on one weekend?", a: "Yes. They share the same metro area across Tampa Bay, so you can easily visit the Tampa Riverwalk or Ybor City one day and the Dalí Museum and St. Pete Pier the next." },
    ],
    sources: [S.tampa, S.stPetersburg, S.busch],
    ticketsHeading: "Flagship tickets on both sides of the bay",
    related: [{ label: "Things to do in Tampa", href: "/things-to-do/tampa" }, { label: "Things to do in St. Petersburg", href: "/things-to-do/st-petersburg" }, { label: "Tampa local guide", href: "/guides/things-to-do-in-tampa-florida" }],
  }),
  Object.freeze({
    slug: "miami-beach-vs-fort-lauderdale-beach",
    title: "Miami Beach vs Fort Lauderdale Beach Compared",
    h1: "Miami Beach vs Fort Lauderdale Beach",
    navTitle: "Miami Beach vs Fort Lauderdale",
    description: "Miami Beach or Fort Lauderdale Beach? South Beach Art Deco vs Las Olas canals, Atlantic sand, vibe, distance apart, and nearby airboat trips.",
    keywords: ["miami beach vs fort lauderdale beach", "fort lauderdale vs miami beach", "miami beach or fort lauderdale", "south beach vs fort lauderdale beach"],
    answer: "Pick Miami Beach for world-famous South Beach nightlife, Art Deco architecture and high-energy dining. Pick Fort Lauderdale Beach for a calmer A1A promenade, 165 miles of city canals and Las Olas Boulevard.",
    sides: [
      side({ key: "miami-beach", name: "Miami Beach", short: "Miami Beach", photo: P.miamiSouthBeach, ticket: T.miamiEverglades, stay: "Miami Beach, Florida",
        bestFor: ["The Miami Beach Architectural District's Art Deco buildings", "South Beach's Ocean Drive dining, nightlife and people-watching", "Choosing between lively South Beach, Mid-Beach and quieter North Beach"] }),
      side({ key: "fort-lauderdale-beach", name: "Fort Lauderdale Beach", short: "Fort Lauderdale", photo: P.fortLauderdaleBeach, ticket: T.ftlEverglades, stay: "Fort Lauderdale Beach, Florida",
        bestFor: ["A relaxed, walkable A1A beachfront promenade and curved wave wall", "Boating and water taxis across 165 miles of inland canals", "Las Olas Boulevard linking downtown dining to the Atlantic shore"] }),
    ],
    rows: [
      { label: "Where", a: "Barrier island city in Miami-Dade County, east of Miami", b: "Atlantic coast city in Broward County, north of Miami" },
      { label: "Distance apart", a: "About 23 miles south of Fort Lauderdale Beach in a straight line", b: "About 23 miles north of Miami Beach in a straight line" },
      { label: "Atlantic beachfront", a: "About 7 miles of coastline split into South, Mid and North Beach", b: "7 miles of city beaches (within Broward County's 23-mile shoreline)" },
      { label: "Signature district", a: "South Beach Art Deco Historic District and Ocean Drive", b: "2.5-mile Las Olas Boulevard and the Intracoastal Waterway" },
      { label: "Waterways", a: "Biscayne Bay separates the barrier islands from mainland Miami", b: "165 miles of inland canals earning the Venice of America nickname" },
      { label: "Pace", a: "High-energy nightlife, international dining and resort scene", b: "More laid-back beachfront promenade with boating culture" },
    ],
    pickA: "You want South Beach's Art Deco hotels, late-night dining and clubs, or easy jumps across Biscayne Bay to Wynwood and Little Havana.",
    pickB: "You want an easier, less frenetic Atlantic beachfront along A1A, scenic canal cruises through the Venice of America, and walkable dining on Las Olas Boulevard.",
    verdict: "Both offer roughly seven miles of warm Atlantic beach only about 23 miles apart, so vibe decides the winner. Miami Beach delivers unmatched Art Deco style and international nightlife. Fort Lauderdale Beach delivers a calmer beachfront promenade and canal-filled boating culture.",
    faqs: [
      { q: "How far is Miami Beach from Fort Lauderdale Beach?", a: "They sit about 23 miles apart in a straight line along South Florida's Atlantic coast, making it easy to visit one as a day trip from the other." },
      { q: "Is Miami Beach or Fort Lauderdale Beach better for families?", a: "Fort Lauderdale Beach generally has a calmer, more relaxed beachfront atmosphere along A1A and Las Olas Boulevard. In Miami Beach, families often look to Mid-Beach or North Beach over nightlife-heavy South Beach." },
      { q: "What is Miami Beach famous for compared to Fort Lauderdale?", a: "Miami Beach is home to the world's largest collection of Art Deco architecture in South Beach, centered around Ocean Drive and Collins Avenue. Fort Lauderdale is nicknamed the Venice of America for its 165 miles of inland canals." },
      { q: "Can you visit the Everglades from both Miami Beach and Fort Lauderdale?", a: "Yes. Both South Florida cities sit east of the Everglades, with established airboat parks operating just west of the Miami and Fort Lauderdale metro areas." },
    ],
    sources: [S.miamiBeach, S.fortLauderdale],
    ticketsHeading: "Everglades airboat trips from both beaches",
    related: [{ label: "Things to do in Miami", href: "/things-to-do/miami" }, { label: "Miami guide", href: "/guides/things-to-do-miami-summer-2026" }, { label: "Fort Lauderdale guide", href: "/guides/things-to-do-fort-lauderdale-summer-2026" }],
  }),
  Object.freeze({
    slug: "magic-kingdom-vs-hollywood-studios",
    title: "Magic Kingdom vs Hollywood Studios: Which Park",
    h1: "Magic Kingdom vs Hollywood Studios",
    navTitle: "Magic Kingdom vs Hollywood Studios",
    description: "Magic Kingdom or Disney's Hollywood Studios? Classic Disney lands vs Star Wars and Toy Story, park size, attendance, and tickets for both.",
    keywords: ["magic kingdom vs hollywood studios", "hollywood studios vs magic kingdom", "magic kingdom or hollywood studios", "which disney park for thrill rides"],
    answer: "Pick Magic Kingdom for young kids, classic Disney lands, parades and Cinderella Castle. Pick Disney's Hollywood Studios for Star Wars, Toy Story and Walt Disney World's biggest thrill rides.",
    sides: [
      side({ key: "magic-kingdom", name: "Magic Kingdom", short: "Magic Kingdom", photo: P.mkBigThunder, ticket: T.disneyPark, stay: "Lake Buena Vista, Florida",
        bestFor: ["First-time Disney visitors and families with young kids", "Six classic lands around Cinderella Castle", "Parades, gentle dark rides and castle fireworks"] }),
      side({ key: "hollywood-studios", name: "Disney's Hollywood Studios", short: "Hollywood Studios", photo: P.hollywoodTree, ticket: T.disneyPark, stay: "Lake Buena Vista, Florida",
        bestFor: ["Star Wars: Rise of the Resistance and Millennium Falcon: Smugglers Run", "Thrill riders: Tower of Terror and Slinky Dog Dash", "Teens, adults and movie fans"] }),
    ],
    rows: [
      { label: "Theme", a: "Fairy tales, Disney characters and classic Americana", b: "The Golden Age of Hollywood and the worlds of film" },
      { label: "Layout", a: "6 lands: Main Street U.S.A., Adventureland, Frontierland, Liberty Square, Fantasyland, Tomorrowland", b: "Movie-themed areas including Star Wars and Toy Story worlds" },
      { label: "Size", a: "107 acres", b: "135 acres" },
      { label: "Opened", a: "October 1, 1971", b: "May 1, 1989 (originally Disney-MGM Studios)" },
      { label: "Visitors in 2025", a: "17.8 million (world's most visited theme park)", b: "10.3 million" },
      { label: "Distance apart", a: "Inside Walt Disney World, about 4.4 miles north of Hollywood Studios", b: "Inside Walt Disney World, about 4.4 miles south of Magic Kingdom" },
    ],
    pickA: "You have young kids, it is your first Walt Disney World trip, or you want the iconic castle, parades and the deepest lineup of classic family rides.",
    pickB: "Your group leans older, Star Wars or Toy Story is at the top of your wish list, or you want bigger thrill rides with smaller overall attendance than Magic Kingdom.",
    verdict: "Magic Kingdom is the essential first Disney park with unmatched classic rides and castle atmosphere. Hollywood Studios is the pick for Star Wars, Toy Story and bigger thrills. With two days at Disney World, they pair naturally.",
    faqs: [
      { q: "Is Magic Kingdom or Hollywood Studios better for adults?", a: "Adults who prioritize Star Wars and thrill rides like The Twilight Zone Tower of Terror usually pick Hollywood Studios. Adults chasing classic Disney nostalgia and castle fireworks prefer Magic Kingdom." },
      { q: "Which park is bigger, Magic Kingdom or Hollywood Studios?", a: "Disney's Hollywood Studios covers 135 acres, making it slightly larger by footprint than Magic Kingdom at 107 acres, though Magic Kingdom draws far more annual visitors." },
      { q: "Which Disney park has Star Wars rides?", a: "Disney's Hollywood Studios. It is home to Star Wars: Rise of the Resistance and Millennium Falcon: Smugglers Run." },
      { q: "Can you visit Magic Kingdom and Hollywood Studios on the same day?", a: "Yes, if you hold a Park Hopper ticket that permits switching parks. The two parks sit about 4.4 miles apart inside Walt Disney World." },
    ],
    sources: [S.mk, S.dhs, S.wdw],
    related: [{ label: "Orlando guide", href: "/guides/things-to-do-orlando-summer-2026" }, { label: "Disney World holiday food guide", href: "/guides/disney-world-holiday-food-guide-2026" }],
  }),
  Object.freeze({
    slug: "seaworld-orlando-vs-universal-orlando",
    title: "SeaWorld Orlando vs Universal Orlando Compared",
    h1: "SeaWorld Orlando vs Universal Orlando",
    navTitle: "SeaWorld vs Universal Orlando",
    description: "SeaWorld Orlando or Universal Orlando? Marine life and coasters vs three themed parks, Harry Potter and Nintendo, and tickets for both.",
    keywords: ["seaworld vs universal orlando", "universal orlando vs seaworld", "seaworld orlando or universal studios", "orlando theme park comparison"],
    answer: "Pick SeaWorld Orlando for a focused one-day mix of marine animal habitats, shows and eight roller coasters. Pick Universal Orlando for a multi-day resort spanning three theme parks, Harry Potter and Super Nintendo World.",
    sides: [
      side({ key: "seaworld", name: "SeaWorld Orlando", short: "SeaWorld", photo: P.seaworldExpedition, ticket: T.seaworld, stay: "SeaWorld Orlando, Orlando, Florida",
        bestFor: ["Ocean animals, marine habitats and live presentations", "Eight roller coasters including Manta and Kraken in one park", "A single-day Orlando park outing"] }),
      side({ key: "universal", name: "Universal Orlando Resort", short: "Universal", photo: P.usfDiagon, ticket: T.universal, stay: "Universal Orlando Resort, Orlando, Florida",
        bestFor: ["Three theme parks plus Volcano Bay water park", "The Wizarding World of Harry Potter across all three parks", "Movie worlds, Super Nintendo World and CityWalk nightlife"] }),
    ],
    rows: [
      { label: "Scale", a: "1 theme park covering 200 acres", b: "3 theme parks plus Volcano Bay across about 1,291 acres" },
      { label: "Theme", a: "The ocean, marine wildlife and roller coasters", b: "Movies, TV, Harry Potter, Nintendo and themed lands" },
      { label: "Coasters and rides", a: "8 roller coasters including Manta and Kraken, plus animal exhibits", b: "Coasters, dark rides and immersive worlds across three parks" },
      { label: "Where", a: "Orlando, about 4.4 miles south of Universal in a straight line", b: "Orlando, about 4.4 miles north of SeaWorld in a straight line" },
      { label: "Opened", a: "December 15, 1973", b: "June 7, 1990 (Epic Universe: May 22, 2025)" },
      { label: "Owner", a: "United Parks & Resorts", b: "NBCUniversal" },
    ],
    pickA: "You only have one day, your group loves ocean animals alongside big coasters, or you want an easier single-park Orlando stop.",
    pickB: "You want immersive movie worlds like Harry Potter and Super Nintendo World, you have two or more days, or you want on-site resort hotels and CityWalk nightlife.",
    verdict: "SeaWorld Orlando is a streamlined one-day park combining marine life with eight serious coasters. Universal Orlando is a full three-park resort built around blockbuster stories and multi-day stays. Because they sit less than five miles apart in Orlando, many visitors add SeaWorld to a Universal trip.",
    faqs: [
      { q: "How far is SeaWorld Orlando from Universal Orlando?", a: "They are about 4.4 miles apart in a straight line in Orlando, making it easy to visit both on the same vacation." },
      { q: "Which is better for one day, SeaWorld or Universal Orlando?", a: "SeaWorld fits comfortably into one full day inside a single 200-acre park. Universal Orlando spans three theme parks plus a water park, so one day only covers part of the resort." },
      { q: "Does SeaWorld Orlando have roller coasters like Universal?", a: "Yes. SeaWorld Orlando lists eight roller coasters, including Manta and Kraken, alongside its marine animal habitats and presentations." },
      { q: "Do SeaWorld Orlando and Universal Orlando share tickets?", a: "No. SeaWorld Orlando is operated by United Parks & Resorts and Universal Orlando is operated by NBCUniversal, so they are ticketed separately." },
    ],
    sources: [S.seaworld, S.uor, S.epic],
    related: [{ label: "SeaWorld Orlando Christmas guide", href: "/guides/seaworld-orlando-christmas-celebration-2026" }, { label: "Universal Orlando Christmas guide", href: "/guides/universal-orlando-christmas-2026" }],
  }),
]);

// Matchups that already live as guides. The hub links them; nothing is copied.
export const COMPARE_GUIDE_LINKS = Object.freeze([
  { label: "Gatorland vs Wild Florida", href: "/guides/gatorland-vs-wild-florida" },
  { label: "Siesta Key vs Lido Key", href: "/guides/siesta-key-vs-lido-key" },
  { label: "Snowcat Ridge vs Wunder Glow", href: "/guides/snowcat-ridge-vs-wunder-glow-2026" },
]);

export const COMPARE_SLUGS = Object.freeze(COMPARE_PAGES.map((p) => p.slug));

export function comparePage(slug) {
  return COMPARE_PAGES.find((p) => p.slug === slug) || null;
}

export function comparePath(slug) {
  return COMPARE_HUB_PATH + "/" + slug;
}

/** The "More Florida comparisons" list: every other compare page, then the page's own related links,
 *  one entry per href (first occurrence wins). Pure. */
export function moreComparisonLinks(page) {
  const out = [];
  const seen = new Set();
  const add = (href, label) => { if (!seen.has(href)) { seen.add(href); out.push({ href, label }); } };
  for (const p of COMPARE_PAGES) if (p.slug !== page.slug) add(comparePath(p.slug), p.navTitle);
  for (const r of page.related || []) add(r.href, r.label);
  return out;
}

/** Our own redirect for one side's ticket (never a partner URL). */
export function compareTicketHref(page, offer) {
  if (!page || !offer || !offer.provider || !offer.offerId) return null;
  return commerceHref({ provider: offer.provider, offerId: offer.offerId, surface: COMPARE_SURFACE, contentId: page.slug, page: "cmp-" + page.slug });
}

/** Stay22 area search near one side, attributed in the HTML. */
export function compareStayHref(page, s) {
  if (!page || !s || !s.stay) return null;
  return stay22AreaSearchUrl(s.stay, ("cmp-" + page.slug).slice(0, 64));
}

/** Event series → the compare pages that cover it (for event page links). */
export function compareLinksForEventSeries(seriesId) {
  if (!seriesId) return [];
  return COMPARE_PAGES.filter((p) => p.sides.some((s) => (s.series || []).includes(seriesId)))
    .map((p) => ({ href: comparePath(p.slug), label: p.navTitle }));
}

// ── Holiday rows from wf_events ─────────────────────────────────────────────
const ISO = /^\d{4}-\d{2}-\d{2}/;
const day = (d) => (ISO.test(String(d || "")) ? String(d).slice(0, 10) : null);

/** The current or next edition of one event series, or null. Pure. */
export function currentSeriesEvent(rows, seriesId, today) {
  const t = day(today);
  if (!t || !seriesId) return null;
  const live = (rows || []).filter((r) => r && !eventCalledOff(r) && r.event_series_id === seriesId && day(r.end_date || r.start_date) && day(r.end_date || r.start_date) >= t && r.slug);
  live.sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
  return live[0] || null;
}

export function isSoldOutEvent(row) {
  return !!row && (row.ticket_status === "sold_out" || row.event_status === "sold_out");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmt(d, withYear) {
  const [y, m, dd] = d.split("-").map(Number);
  return MONTHS[m - 1] + " " + dd + (withYear ? ", " + y : "");
}

/** "Nov 8 – Dec 22, 2026" or "Nov 6, 2026 – Jan 4, 2027". Pure. */
export function eventDateRange(row) {
  const a = day(row && row.start_date);
  const b = day(row && row.end_date) || a;
  if (!a) return "";
  if (a === b) return fmt(a, true);
  return a.slice(0, 4) === b.slice(0, 4) ? fmt(a, false) + " – " + fmt(b, true) : fmt(a, true) + " – " + fmt(b, true);
}

export function eventPagePath(row) {
  return row && row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null;
}

// ── Schema ──────────────────────────────────────────────────────────────────
const ldDate = (d) => d + "T00:00:00-05:00";

export function comparePageSchema(page) {
  const url = SITE_URL + comparePath(page.slug);
  const images = page.sides.map((s) => (/^https?:/.test(s.photo.src) ? s.photo.src : SITE_URL + s.photo.src));
  return [
    { "@context": "https://schema.org", "@type": "Article", headline: page.title, description: page.description, datePublished: ldDate(COMPARE_UPDATED), dateModified: ldDate(COMPARE_UPDATED), image: images, author: { "@type": "Organization", name: "Wayfind", url: SITE_URL + "/editorial-policy" }, publisher: { "@type": "Organization", name: "WAYFIND LLC", logo: { "@type": "ImageObject", url: SITE_URL + "/icon-512.png" } }, mainEntityOfPage: url, about: page.sides.map((s) => ({ "@type": "TouristAttraction", name: s.name })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: page.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "Compare", item: SITE_URL + COMPARE_HUB_PATH }, { "@type": "ListItem", position: 3, name: page.h1, item: url }] },
  ];
}

export function compareHubSchema() {
  return [
    { "@context": "https://schema.org", "@type": "ItemList", name: "Florida comparisons", itemListElement: COMPARE_PAGES.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.h1, url: SITE_URL + comparePath(p.slug) })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "Compare", item: SITE_URL + COMPARE_HUB_PATH }] },
  ];
}

export function compareSitemapRows(siteUrl = SITE_URL) {
  const lastModified = new Date(ldDate(COMPARE_UPDATED));
  return [{ url: siteUrl + COMPARE_HUB_PATH, lastModified }, ...COMPARE_PAGES.map((p) => ({ url: siteUrl + comparePath(p.slug), lastModified }))];
}
