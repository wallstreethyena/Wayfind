// lib/comparePages.js — Wayfind's head-to-head comparison pages (/compare).
//
// WHY (owner, 2026-12-04, "Build the comparison pages"): people who search
// "disney vs universal" or "busch gardens vs seaworld" are close to buying.
// Each page answers the matchup honestly and puts a ticket button on BOTH sides.
//
// WHICH MATCHUPS. Picked from US search volume on 2026-12-04 (Ubersuggest,
// Google US): disney vs universal 2,900 a month (plus universal vs disney world
// 880, disney vs universal studios orlando 590, disney vs universal studios 480),
// epcot vs hollywood studios 1,000, epcot vs magic kingdom 880, clearwater beach
// vs st pete beach 720 (plus 590 for "vs st pete"), universal vs islands of
// adventure 480, busch gardens vs seaworld 170. The two Christmas matchups are
// the ones the owner named; the holiday rows come live from wf_events.
// Matchups already covered by a guide stay there and are linked, never copied:
// /guides/gatorland-vs-wild-florida, /guides/siesta-key-vs-lido-key and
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

export const COMPARE_HUB_PATH = "/compare";
export const COMPARE_SURFACE = "compare";
export const COMPARE_UPDATED = "2026-12-04";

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
  const live = (rows || []).filter((r) => r && r.event_series_id === seriesId && day(r.end_date || r.start_date) && day(r.end_date || r.start_date) >= t && r.slug);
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
