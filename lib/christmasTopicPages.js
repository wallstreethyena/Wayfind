// lib/christmasTopicPages.js: the Christmas in Florida overview pages Google
// can rank for the searches people actually type (owner, 2026-11-25).
//
// Search Console, Oct 27 to Nov 23: the event pages sat around spot 8 to 10
// for "zoo lights 2026" (218 impressions), "festival of lights 2026" (267),
// "light up ocala 2026" (419), Nutcracker searches (377) and 112 parade pages
// (10,800 impressions, 31 clicks). Nothing on the site answered the whole
// question ("every Christmas parade in Florida"), so each search landed on one
// town's page. These pages list every matching listing from the SAME statewide
// Christmas directory /christmas-in-florida browses (lib/christmasBrowse.js),
// grouped by region, each row linking to its own event page.
//
// Facts come only from the listing (dates, times, price, ticket button). A
// topic with no live listing renders an honest empty state, never filler.
import { CHRISTMAS_REGIONS, filterChristmasBrowse, parseChristmasBrowseQuery, christmasRegionFor } from "./christmasBrowse.js";
import { floridaMapPoint } from "./floridaMap.js";

const SEASON_END = "2027-01-06";

// slug -> page. `category` is a browse category or pill id; `nameMatch` keeps a
// listing whose name, title or venue matches. Both apply when both are set.
const CHRISTMAS_TOPIC_PAGES_MUTABLE = {
  parades: Object.freeze({
    slug: "parades",
    category: "parades",
    // A map of every parade (owner, 2026-11-25: "Florida's Christmas parades, mapped").
    map: true,
    label: "Christmas parades",
    title: "Florida Christmas Parades 2026: Dates, Times & Map",
    h1: "Florida Christmas Parades 2026",
    description: "Florida Christmas parades and boat parades for 2026 by region and city: verified dates, start times, routes, free viewing details and an interactive map.",
    intro: "Christmas parades in Florida run from late November into mid December, and most are free. Find your town below, then open its page for the start time, route notes and where to watch. Boat parades are listed too, since in coastal towns the parade is on the water. In Pensacola Beach, the Lighted Boat Parade returns in 2027. The free Surfin’ Santa Beach Parade starts at 2 p.m. Central on Sunday, December 6.",
    keywords: ["florida christmas parades 2026", "christmas parade 2026", "christmas parade near me", "christmas boat parade 2026"],
    faq: [
      ["Are Florida Christmas parades free?", "Most parades we list are free to watch from the street or the shore. A boat parade cruise or a reserved seat costs extra, and those listings show the price."],
      ["When are Florida Christmas parades?", "The parades we list run from the weekend after Thanksgiving into mid December, mostly on Friday and Saturday evenings. Each listing shows its own date and start time."],
      ["Where should I watch a boat parade?", "Pick a public park, pier or waterfront restaurant on the route. Open the parade's page for the route notes, and arrive early because waterfront parking fills first."],
    ],
  }),
  "light-shows": Object.freeze({
    slug: "light-shows",
    category: "lights",
    label: "Christmas light shows",
    title: "Florida Christmas Light Shows 2026 & Tickets",
    h1: "Florida Christmas Light Shows 2026",
    description: "Florida Christmas light shows for 2026: drive thru lights, garden light walks, zoo lights and festivals by region, with dates, hours and tickets.",
    intro: "Florida's Christmas light shows come in three kinds: drive thru displays you see from the car, garden and zoo light walks, and town festivals of lights. Many need a timed ticket on weekends, so check the dates and book ahead. Open any show for hours, closed nights and parking.",
    keywords: ["florida christmas light shows 2026", "christmas lights florida", "festival of lights 2026", "drive thru christmas lights florida", "best christmas lights in florida"],
    faq: [
      ["Do I need tickets for Florida Christmas light shows?", "Many garden, zoo and drive thru shows sell tickets for set nights or entry times, while town festivals of lights and neighborhood displays are often free. Each listing shows its price."],
      ["What are the best drive thru Christmas lights in Florida?", "Drive thru displays are listed under each region below. Compare the price per car, the closing date and whether the show runs every night before you go."],
      ["When do Florida light shows close?", "Many run into early January, and some skip certain nights. Check the listing's dates and the organizer's calendar before you drive."],
    ],
  }),
  "zoo-lights": Object.freeze({
    slug: "zoo-lights",
    category: "lights",
    nameMatch: /\bzoo|zoolights|lantern/i,
    label: "Zoo lights",
    title: "Zoo Lights in Florida 2026: Dates & Tickets",
    h1: "Zoo Lights in Florida 2026",
    description: "Every Florida zoo holiday light show for 2026, including Jacksonville ZOOLights, Palm Beach Zoo Lights and Zoo Lights Miami, with dates and tickets.",
    intro: "Several Florida zoos turn into holiday light walks after dark from late November into January. Tickets are usually separate from daytime zoo admission and sold for set nights. Open a show below for its dates, hours and ticket link.",
    keywords: ["zoo lights 2026", "zoolights 2026", "jacksonville zoo lights 2026", "palm beach zoo lights", "zoo lights miami"],
    faq: [
      ["Is zoo lights included with zoo admission?", "Check the zoo's ticket page first: holiday light nights are often sold as their own evening ticket. Each listing shows the price the zoo announced."],
      ["When do Florida zoo lights run?", "Each listing shows the dates the zoo announced. Some run on select nights only, so check the zoo's calendar for the night you want."],
    ],
  }),
  nutcracker: Object.freeze({
    slug: "nutcracker",
    nameMatch: /nutcracker/i,
    label: "The Nutcracker",
    title: "Nutcracker in Florida 2026: Dates & Tickets",
    h1: "The Nutcracker in Florida 2026",
    description: "Every Nutcracker ballet in Florida for 2026 by region and city: Orlando, Tampa, Sarasota, Tallahassee, Jacksonville, Miami and more, with tickets.",
    intro: "Nearly every Florida city has its own Nutcracker in December, from big company productions to local ballet schools. Pick your city below, then open the show for performance dates, the venue and tickets. Matinees usually suit younger children best.",
    keywords: ["nutcracker florida 2026", "nutcracker ballet near me 2026", "tallahassee nutcracker 2026", "orlando nutcracker 2026", "nutcracker tampa 2026"],
    faq: [
      ["Where can I see The Nutcracker in Florida?", "Every production we list is below, grouped by region, with its city, venue and dates. Open a show for its performances and tickets."],
      ["Which Nutcracker show is best for young kids?", "A matinee is usually the easiest choice for young children. Check the venue's age guidance and whether children need their own ticket before you buy."],
    ],
  }),

  // Trend pages, SEO audit 2026-12-04 (owner: "build them, don't rebuild",
  // permanent year-free addresses so the page is already there when the search
  // comes back next year). Search Console, Nov 4 to Dec 1: about 200 tree
  // lighting searches (3,500+ impressions), about 200 boat parade searches
  // (4,500+), "light up <town>" (2,000+), all landing on single town pages at
  // spot 7 to 10 with almost no clicks. Each page lists only real listings.
  "tree-lightings": Object.freeze({
    slug: "tree-lightings",
    category: "tree-lightings",
    label: "Tree lightings",
    title: "Florida Christmas Tree Lightings 2026: Dates, Free",
    h1: "Florida Christmas Tree Lightings 2026",
    description: "Florida Christmas tree lightings for 2026 by region and town: verified dates, start times, free admission details and downtown holiday kickoffs.",
    intro: "Most Florida Christmas tree lightings happen on a Friday or Saturday evening between the weekend after Thanksgiving and mid December, and nearly all are free. Find your town below, then open its page for the start time, the program and where to park.",
    keywords: ["christmas tree lighting 2026", "tree lighting near me", "florida tree lighting 2026", "christmas tree lighting near me"],
    faq: [
      ["Are Florida tree lightings free?", "Most tree lightings we list are free community events. A listing that charges for entry or a reserved seat shows its price."],
      ["What time do tree lightings start?", "Most start around sunset, with music or Santa before the lighting itself. Each listing shows the start time the organizer announced."],
      ["When are Florida tree lightings?", "From the weekend after Thanksgiving into mid December. The lists below are in date order inside each region."],
    ],
  }),
  "boat-parades": Object.freeze({
    slug: "boat-parades",
    category: "boat-parades",
    map: true,
    label: "Boat parades",
    title: "Florida Christmas Boat Parades 2026: Dates & Times",
    h1: "Florida Christmas Boat Parades 2026",
    description: "Florida Christmas boat parades 2026 by region and town: verified dates, start times, routes, free shore viewing spots and an interactive parade map.",
    intro: "Florida's Christmas boat parades run on Friday and Saturday nights from early to mid December, and watching from shore is free. Find your town below, then open its page for the start time, the route and the best public spots to watch.",
    keywords: ["christmas boat parade 2026", "boat parade near me", "lighted boat parade 2026", "florida boat parades 2026"],
    faq: [
      ["Is it free to watch a boat parade?", "Yes, from public parks, piers, bridges and seawalls on the route. Waterfront restaurants on the route often fill up, so book a table ahead if you want one."],
      ["What time do boat parades start?", "Most start after dark, around 6 to 7 p.m. Each listing shows the start time the organizer announced, and some move the date for bad weather."],
      ["Where is the best place to watch?", "Open the parade's page for the route notes. Pick a spot near the start or the judging area and arrive early, because waterfront parking fills first."],
    ],
  }),
  "light-up-nights": Object.freeze({
    slug: "light-up-nights",
    nameMatch: /\blights? up\b/i,
    label: "Light Up nights",
    title: "Light Up Nights in Florida 2026: Dates & Towns",
    h1: "Light Up Nights in Florida 2026",
    description: "Florida \"Light Up\" Christmas nights for 2026, from Light Up Winter Garden to Light Up Clermont: verified dates, start times, tree lightings and programs.",
    intro: "Many Florida towns open the season with a \"Light Up\" night: the downtown lights switch on, and there is usually a tree lighting, live music, Santa and food. Most are free. Find your town below, then open its page for the time and the program.",
    keywords: ["light up winter garden 2026", "light up clermont 2026", "light up eustis 2026", "light up ocala 2026", "light up night 2026"],
    faq: [
      ["What is a Light Up night?", "It is a town's Christmas opening night: the holiday lights go on downtown, often with a tree lighting, music, Santa and vendors. Each listing shows what that town has planned."],
      ["Are Light Up nights free?", "Most are free to attend. Food, rides and vendors cost extra. A listing with an entry fee shows it."],
    ],
  }),
  "drive-thru-lights": Object.freeze({
    slug: "drive-thru-lights",
    category: "drive-thru",
    label: "Drive thru light shows",
    title: "Drive Thru Christmas Lights Florida 2026: Prices",
    h1: "Drive Thru Christmas Lights in Florida 2026",
    description: "Drive thru Christmas light shows in Florida for 2026 by region: verified dates, evening hours, prices per car and timed ticket links.",
    intro: "Drive thru light shows let you see the lights from your car, which is easy with small kids or on a cool night. Most charge per car and many sell timed tickets on weekends, so compare the price and book ahead for Friday and Saturday.",
    keywords: ["drive thru christmas lights florida", "drive through christmas lights near me", "drive thru christmas lights 2026"],
    faq: [
      ["How much are drive thru Christmas lights?", "Most charge per car, and weekend nights can cost more. Each listing shows the price the show announced."],
      ["When is the best time to go?", "Weeknights early in the evening usually have the shortest lines. Weekends and the week before Christmas are the busiest."],
    ],
  }),
  santa: Object.freeze({
    slug: "santa",
    category: "santa",
    label: "Santa events",
    title: "Where to See Santa in Florida 2026: Dates & Times",
    h1: "Where to See Santa in Florida 2026",
    description: "Where to see Santa in Florida for 2026: verified Santa visits, breakfasts with Santa and photo events by region with dates, times and prices.",
    intro: "Florida has Santa almost everywhere in December: breakfasts, photo sessions, Santa by boat and Santa at town festivals. Some need a ticket or a reservation, so check the listing and book early for the weekends before Christmas.",
    keywords: ["breakfast with santa near me", "santa photos near me", "where to see santa 2026", "santa florida 2026"],
    faq: [
      ["Do I need tickets to see Santa?", "Some Santa events are free with entry to a festival or park, while breakfasts and photo sessions usually need a ticket or reservation. Each listing shows its price."],
      ["When are Santa visits busiest?", "The two weekends before Christmas. Weekday visits and the first weekend in December usually have shorter waits."],
    ],
  }),
  snow: Object.freeze({
    slug: "snow",
    category: "snow-ice",
    label: "Snow and ice events",
    title: "Snow in Florida 2026: Snow Hills & Ice Rinks",
    h1: "Snow in Florida 2026",
    description: "Where to play in snow and ice in Florida for 2026: snowfests, snow tubing hills, snow days and outdoor ice rinks, by region, with dates and prices.",
    intro: "Florida does not get real snow, but it does get snowfests, snow tubing hills, man made snow days and outdoor ice rinks every December. Find the nearest one below and open it for dates, prices and what to wear.",
    keywords: ["snow in florida", "snowfest 2026", "snow tubing florida", "ice skating florida 2026"],
    faq: [
      ["Where can you play in snow in Florida?", "At the snowfests, snow tubing hills and snow days listed below. Each one shows its dates and price."],
      ["Do Florida snow events need tickets?", "Snow tubing hills and ice rinks usually sell timed tickets, while town snow days are often free. Each listing shows its price."],
    ],
  }),
  "christmas-markets": Object.freeze({
    slug: "christmas-markets",
    category: "markets",
    nameMatch: /\bmarkets?\b|\bmarkt\b|village|bazaar|kringle|stroll|christmas walk|holiday walk|craft/i,
    label: "Christmas markets and strolls",
    title: "Florida Christmas Markets 2026: Villages & Strolls",
    h1: "Florida Christmas Markets 2026",
    description: "Florida Christmas markets, holiday villages, downtown strolls and craft fairs for 2026 by region, with verified dates, hours and admission details.",
    intro: "Florida's Christmas markets range from European style villages to downtown holiday strolls and church craft fairs. Most are free to walk, with food and gifts for sale. Find one near you below and open it for dates and hours.",
    keywords: ["christmas markets near me", "christmas market florida 2026", "christmas village florida", "christmas stroll 2026"],
    faq: [
      ["Are Florida Christmas markets free?", "Most are free to enter, with food, drinks and gifts for sale. A market with a ticket shows its price."],
      ["When do Christmas markets run?", "From late November to just before Christmas. Some run every weekend and some only one night, so check each listing's dates."],
    ],
  }),
  "christmas-trains": Object.freeze({
    slug: "christmas-trains",
    category: "trains",
    label: "Christmas trains",
    title: "Christmas Trains in Florida 2026: Rides & Dates",
    h1: "Christmas Trains in Florida 2026",
    description: "Christmas train rides in Florida for 2026, from Santa trains to Polar Express style rides: verified dates, departure times and ticket links.",
    intro: "Florida's holiday train rides usually sell out, so book as soon as the dates you want open. Find a train below and open it for departure times, ticket prices and what is included.",
    keywords: ["christmas train florida", "polar express train ride florida 2026", "santa train florida"],
    faq: [
      ["Do Florida Christmas trains sell out?", "Often, especially weekend rides in December. Book early and check the listing's ticket link."],
      ["Are Christmas train rides good for small kids?", "Yes, most are built for families. Check each ride's length and whether children need their own ticket."],
    ],
  }),
  free: Object.freeze({
    slug: "free",
    query: { price: "free" },
    label: "Free Christmas events",
    title: "Free Christmas in Florida 2026: Lights & Parades",
    h1: "Free Christmas Events in Florida 2026",
    description: "Free Christmas events in Florida 2026 by region: verified light displays, parades, boat parades, tree lightings and festivals with dates and times.",
    intro: "A lot of Florida's best Christmas nights cost nothing: parades, tree lightings, neighborhood light displays and town festivals. Everything below is free to attend. Open any listing for its date, time and where to park.",
    keywords: ["free christmas events near me", "free christmas events florida 2026", "free christmas lights near me"],
    faq: [
      ["Are these Christmas events really free?", "Yes, each listing here is free to attend. Food, rides and parking can cost extra, and the listing says so when it knows."],
      ["What are the best free Christmas lights in Florida?", "Neighborhood displays, town festivals of lights and parks are listed below by region. Open any one for dates and hours."],
    ],
  }),
};
// Region pages (SEO audit 2026-12-04): "christmas events near me" and
// "christmas events in <city> 2026" searches. One page per browse region, its
// own listings only, grouped by town. Built from the same directory.
const REGION_PAGE_DEFS = [
  // [slug, browse region, short name (title), long name (copy), towns, searches]
  ["tampa-bay", "Tampa Bay", "Tampa Bay", "Tampa Bay", "Tampa, St. Pete and Clearwater", ["christmas events tampa 2026", "christmas events st petersburg 2026", "things to do christmas tampa"]],
  ["orlando", "Central Florida", "Orlando", "Orlando and Central Florida", "Orlando, Kissimmee, Winter Garden, Lakeland and nearby", ["christmas events orlando 2026", "orlando christmas things to do", "christmas events central florida"]],
  ["sarasota-bradenton", "Suncoast", "Sarasota & Bradenton", "Sarasota and Bradenton", "Sarasota, Bradenton, Venice and the beaches", ["christmas events sarasota 2026", "christmas events bradenton 2026", "sarasota christmas things to do"]],
  ["fort-myers-naples", "Southwest Florida", "Fort Myers & Naples", "Fort Myers and Naples", "Fort Myers, Cape Coral, Naples, Sanibel and Punta Gorda", ["christmas events naples fl 2026", "christmas events fort myers 2026"]],
  ["miami-fort-lauderdale-keys", "South Florida & Keys", "Miami & Fort Lauderdale", "Miami, Fort Lauderdale and the Keys", "Miami, Fort Lauderdale, Hollywood and the Florida Keys", ["christmas events miami 2026", "christmas events fort lauderdale 2026", "christmas in key west 2026"]],
  ["palm-beach-treasure-coast", "Treasure Coast & Palm Beaches", "Palm Beach", "Palm Beach and the Treasure Coast", "West Palm Beach, Boca Raton, Delray, Jupiter, Stuart and Vero Beach", ["christmas events palm beach 2026", "christmas events boca raton 2026", "christmas events stuart fl"]],
  ["jacksonville-st-augustine", "First Coast", "Jacksonville", "Jacksonville and St. Augustine", "Jacksonville, St. Augustine, Amelia Island and Palm Coast", ["christmas events jacksonville 2026", "st augustine christmas 2026"]],
  ["daytona-space-coast", "Daytona & Space Coast", "Daytona & Space Coast", "Daytona and the Space Coast", "Daytona Beach, New Smyrna, Melbourne, Cocoa and Titusville", ["christmas events daytona 2026", "christmas events melbourne fl 2026", "cocoa beach christmas 2026"]],
  ["north-florida", "North Florida & Big Bend", "North Florida", "North Florida", "Tallahassee, Gainesville, Ocala and the Big Bend", ["christmas events tallahassee 2026", "christmas events gainesville 2026", "christmas events ocala 2026"]],
  ["panhandle", "Panhandle", "the Panhandle", "the Florida Panhandle", "Pensacola, Destin, 30A and Panama City", ["christmas events pensacola 2026", "christmas events destin 2026", "christmas on 30a 2026"]],
];
function christmasRegionTitle(short) {
  const lead = short.replace(/^the /, "Florida ");
  return [
    `${lead} Christmas Events 2026: Lights & Parades`,
    `${lead} Christmas Events 2026: Lights & Dates`,
    `${lead} Christmas 2026: Lights & Parades`,
    `${lead} Christmas 2026: Dates & Free`,
    `${lead} Christmas 2026: Lights`,
    `Christmas Events in ${short} 2026`,
  ].find((t) => t.length <= 50) || `Christmas Events in ${short} 2026`;
}
function christmasRegionDesc(name, towns) {
  return [
    `Christmas events in ${name} 2026 (${towns}): verified light shows, parades, tree lightings and markets with dates, times and free picks.`,
    `Christmas events in ${name} 2026: light shows, parades, tree lightings and markets in ${towns}, with verified dates and tickets.`,
    `Christmas events in ${name} 2026: light shows, parades, tree lightings and markets with verified dates, start times, free picks and tickets.`,
    `Christmas events in ${name} 2026: light shows, parades, tree lightings and markets with verified dates, free picks and tickets.`,
  ].find((d) => d.length <= 155) || `Christmas events in ${name} 2026: light shows, parades, tree lightings and markets with verified dates and tickets.`;
}
const REGION_PAGES = Object.fromEntries(REGION_PAGE_DEFS.map(([slug, region, short, name, towns, keywords]) => [slug, Object.freeze({
  slug,
  kind: "region",
  region,
  query: { region },
  groupBy: "city",
  label: "Christmas events",
  title: christmasRegionTitle(short),
  h1: `Christmas Events in ${name.replace(/^the /, "")} 2026`,
  description: christmasRegionDesc(name, towns),
  intro: `Everything on for Christmas in ${name} this season, from ${towns}. Listings are grouped by town and run soonest first. Open any one for its dates, hours, price and tickets.`,
  keywords,
  faq: [
    [`What is there to do for Christmas in ${name}?`, `Light shows, parades, tree lightings, markets, Santa visits and holiday shows. Every listing we have in ${name} is below, grouped by town.`],
    [`Are there free Christmas events in ${name}?`, `Yes. Parades, tree lightings and many light displays are free. Each listing shows its price, and the free Christmas events page lists only free ones.`],
  ],
})]));
Object.assign(CHRISTMAS_TOPIC_PAGES_MUTABLE, REGION_PAGES);

export const CHRISTMAS_TOPIC_PAGES = Object.freeze(CHRISTMAS_TOPIC_PAGES_MUTABLE);

export const CHRISTMAS_TOPIC_SLUGS = Object.freeze(Object.keys(CHRISTMAS_TOPIC_PAGES));
export const christmasTopicPath = (slug) => "/christmas-in-florida/" + slug;
export const christmasTopicPage = (slug) => (Object.prototype.hasOwnProperty.call(CHRISTMAS_TOPIC_PAGES, slug) ? CHRISTMAS_TOPIC_PAGES[slug] : null);

// The topic links /christmas-in-florida and event pages show. Ordered by the
// size of the search behind each (Search Console, Nov 2026).
// Topic pages only (what kind of event); the region pages have their own list.
export function christmasTopicLinks(today) {
  if (today && today > SEASON_END) return [];
  return CHRISTMAS_TOPIC_SLUGS.filter((slug) => CHRISTMAS_TOPIC_PAGES[slug].kind !== "region")
    .map((slug) => ({ href: christmasTopicPath(slug), label: CHRISTMAS_TOPIC_PAGES[slug].h1 }));
}

// Region pages ("Christmas events in Tampa Bay 2026"), north to south.
export function christmasRegionLinks(today) {
  if (today && today > SEASON_END) return [];
  const order = new Map(CHRISTMAS_REGIONS.map((r, i) => [r, i]));
  return CHRISTMAS_TOPIC_SLUGS.filter((slug) => CHRISTMAS_TOPIC_PAGES[slug].kind === "region")
    .sort((a, b) => (order.get(CHRISTMAS_TOPIC_PAGES[a].region) ?? 99) - (order.get(CHRISTMAS_TOPIC_PAGES[b].region) ?? 99))
    .map((slug) => ({ href: christmasTopicPath(slug), label: CHRISTMAS_TOPIC_PAGES[slug].h1, region: CHRISTMAS_TOPIC_PAGES[slug].region }));
}

// The region page for a listing's region (canonical browse region name).
export function christmasRegionPageFor(region) {
  if (!region) return null;
  const slug = CHRISTMAS_TOPIC_SLUGS.find((k) => CHRISTMAS_TOPIC_PAGES[k].kind === "region" && CHRISTMAS_TOPIC_PAGES[k].region === region);
  return slug ? CHRISTMAS_TOPIC_PAGES[slug] : null;
}

// Each list page names Wayfind's own editorial guide on the same subject
// (SEO audit 2026-12-04): the list answers "which events, where", the guide
// answers "which ones are worth it". Linking them both ways tells Google they
// are partners, not two pages competing for one search. The page shows the
// link only while the guide is current.
export const CHRISTMAS_TOPIC_GUIDES = Object.freeze({
  "boat-parades": "florida-christmas-boat-parades-2026",
  "christmas-markets": "florida-christmas-markets-and-towns-2026",
  snow: "florida-snow-and-ice-2026",
  santa: "florida-santa-and-christmas-trains-2026",
  "christmas-trains": "florida-santa-and-christmas-trains-2026",
  free: "free-christmas-lights-florida-2026",
  "tree-lightings": "florida-holiday-nights-out-2026",
  "light-up-nights": "florida-holiday-nights-out-2026",
  nutcracker: "florida-nutcracker-and-holiday-shows-2026",
  orlando: "orlando-christmas-concerts-and-santa-2026",
  "jacksonville-st-augustine": "jacksonville-christmas-by-area-budget-2026",
});

// The region page for a town name ("Sarasota" -> sarasota-bradenton), or null.
export function christmasRegionPageForPlace(place) {
  return place ? christmasRegionPageFor(christmasRegionFor({ city: place })) : null;
}

const nameOf = (card) => [card.name, card.title, card.venue].filter(Boolean).join(" ");

// Listings for one topic: events only (a place or a tour is not a dated
// listing with its own page), filtered by the browse category and/or name.
export function christmasTopicCards(listings, slug, today) {
  const topic = christmasTopicPage(slug);
  if (!topic) return [];
  const pool = (Array.isArray(listings) ? listings : []).filter((card) => card && card.kind !== "place" && card.kind !== "tour");
  const query = { ...(topic.query || {}), ...(topic.category ? { category: topic.category } : {}) };
  const byCategory = Object.keys(query).length ? filterChristmasBrowse(pool, parseChristmasBrowseQuery(query), today) : pool;
  const santaActive = slug === "santa" && today
    ? byCategory.filter((card) => !(card.santa_end_date && String(today) > String(card.santa_end_date)))
    : byCategory;
  const matched = topic.nameMatch ? santaActive.filter((card) => topic.nameMatch.test(nameOf(card))) : santaActive;
  // One row per listing id (the directory can hold a research twin).
  const seen = new Set();
  return matched.filter((card) => (card.id && !seen.has(card.id) ? (seen.add(card.id), true) : false));
}

function firstDate(card, today) {
  if (card.season_undated || !card.start_date) return "9999-12-31";
  const nights = (card.occurrence_dates || []).filter((d) => d >= today);
  if (nights.length) return nights[0];
  return card.start_date > today ? card.start_date : today;
}

// Regions in the browse's north to south order; inside a region, soonest
// first, then by city and name so the order is stable.
export function groupChristmasTopicCards(cards, today, { groupBy = "region" } = {}) {
  if (groupBy === "city") return groupByCity(cards, today);
  const order = new Map(CHRISTMAS_REGIONS.map((r, i) => [r, i]));
  const groups = new Map();
  for (const card of cards) {
    const region = order.has(card.region) ? card.region : "More of Florida";
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push(card);
  }
  const rank = (r) => (order.has(r) ? order.get(r) : 99);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([region, list]) => ({
    region,
    id: region.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    cards: list.slice().sort((a, b) => firstDate(a, today).localeCompare(firstDate(b, today))
      || String(a.city || "").localeCompare(String(b.city || "")) || String(a.name || "").localeCompare(String(b.name || ""))),
  }));
}

// Region pages group by town: biggest towns first, then by name.
function groupByCity(cards, today) {
  const groups = new Map();
  for (const card of cards) {
    const city = String(card.city || "").trim() || "More towns";
    if (!groups.has(city)) groups.set(city, []);
    groups.get(city).push(card);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([city, list]) => ({
      region: city,
      id: "town-" + city.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      cards: list.slice().sort((a, b) => firstDate(a, today).localeCompare(firstDate(b, today)) || String(a.name || "").localeCompare(String(b.name || ""))),
    }));
}

// A summary page's structured data: an ItemList of the event pages it links
// (Google puts Event markup on each single event page, never on a roundup) and
// the breadcrumb back to the Christmas hub.
export function christmasTopicSchema(topic, groups, siteUrl, today = null) {
  const url = siteUrl + christmasTopicPath(topic.slug);
  const items = groups.flatMap((g) => g.cards).filter((c) => c.detailHref).slice(0, 100);
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": url, url, name: topic.title, description: topic.description,
        // Freshness (SEO audit 2026-12-04): the list is rebuilt from the live
        // directory every 15 minutes, so the day it was built is its update.
        ...(/^\d{4}-\d{2}-\d{2}$/.test(String(today || "")) ? { dateModified: today } : {}),
        mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: [c.name || c.title, c.city].filter(Boolean).join(", "), url: siteUrl + c.detailHref })) } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Christmas in Florida", item: siteUrl + "/christmas-in-florida" },
        { "@type": "ListItem", position: 3, name: topic.h1, item: url },
      ] },
      { "@type": "FAQPage", mainEntity: topic.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
}

// Which topic page an event belongs to, for the "see every ..." link on its
// own page. Nutcracker and zoo lights are checked before their broad parents.
export function christmasTopicForEvent(e) {
  if (!e) return null;
  const text = [e.event_name, e.short_title, e.venue, e.subcategory, e.category, ...(Array.isArray(e.tags) ? e.tags : [])].filter(Boolean).join(" ");
  if (/nutcracker/i.test(text)) return christmasTopicPage("nutcracker");
  if (/\bzoo ?lights|zoolights/i.test(text)) return christmasTopicPage("zoo-lights");
  if (/polar express|santa train|christmas train|north pole express/i.test(text)) return christmasTopicPage("christmas-trains");
  // Parades and light shows only when the listing is a holiday one: a spring
  // parade or a glow run is not a Christmas page's business.
  const holiday = e.category === "holiday" || /christmas|holiday|xmas|santa|noel|yule|winter|festival of lights|light up|jingle/i.test(text);
  if (!holiday) return null;
  // The most specific page first (trend pages, 2026-12-04).
  if (/tree lighting/i.test(text)) return christmasTopicPage("tree-lightings");
  if (/\blights? up\b/i.test(text)) return christmasTopicPage("light-up-nights");
  if (/parade/i.test(text) && /\bboat|regatta|flotilla/i.test(text)) return christmasTopicPage("boat-parades");
  if (/parade/i.test(text)) return christmasTopicPage("parades");
  if (/drive[ -]?(thru|through)/i.test(text)) return christmasTopicPage("drive-thru-lights");
  if (/\bsnow|ice rink|ice skating|snowfest/i.test(text)) return christmasTopicPage("snow");
  if (/christmas market|holiday market|christmas village|kringle|bazaar/i.test(text)) return christmasTopicPage("christmas-markets");
  if (/\blights\b|light shows?|glow|lantern/i.test(text)) return christmasTopicPage("light-shows");
  if (/\bsanta\b/i.test(text)) return christmasTopicPage("santa");
  return null;
}

// The rows a topic page renders: each listing with the same ticket fields
// (dates line, price, partner or organizer button) the Christmas browse shows.
export function christmasTopicRows(cards, today, dealsById, ticketFields) {
  return cards.map((card) => ({ ...card, ticketRow: ticketFields(card, today, dealsById) }));
}

const isBoat = (card) => (card.browse_categories || []).includes("boat-parade") || /\bboat|regatta|flotilla/i.test(String(card.name || card.title || ""));
const oneDay = (card) => card.start_date && !card.season_undated && (!card.end_date || card.end_date === card.start_date) ? card.start_date : null;

// The map and the headline numbers above it, computed from the same rows the
// list shows (nothing typed in). Only a listing with a real venue coordinate
// gets a dot: an approximate (city level) pin is left off the map, never moved.
export function christmasTopicMap(cards, today) {
  const list = Array.isArray(cards) ? cards : [];
  const points = [];
  for (const card of list) {
    if (card.approxLocation || card.coord_approx === true) continue;
    const pt = floridaMapPoint(card.lat, card.lng);
    if (pt) points.push({ id: card.id, x: pt.x, y: pt.y, boat: isBoat(card), name: card.name || card.title, city: card.city || "", date: oneDay(card), href: card.detailHref || null });
  }
  const byDate = new Map();
  for (const card of list) { const d = oneDay(card); if (d && d >= today) byDate.set(d, (byDate.get(d) || 0) + 1); }
  let busiest = null;
  for (const [date, n] of byDate) if (!busiest || n > busiest.n || (n === busiest.n && date < busiest.date)) busiest = { date, n };
  const boats = list.filter(isBoat).length;
  return {
    points,
    total: list.length,
    boats,
    street: list.length - boats,
    cities: new Set(list.map((c) => String(c.city || "").trim()).filter(Boolean)).size,
    busiest,
  };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function christmasTopicLongDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
