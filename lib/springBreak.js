// lib/springBreak.js: Florida spring break 2027 pages (owner, 2026-11-25:
// "build the seasonal pages also"; spring break pages need weeks to rank, so
// they ship now). Real data only: curated wf_events rows that run during the
// spring break window, behind the same trusted / Florida / upcoming gates as
// /florida-events (isEligible + isFloridaEvent). Dates, prices and times come
// from the row; nothing is invented, nothing is labeled sold out, and cards
// sort by start date (commission never orders anything).
import { dateRangeLabel, eventDetailTicketAction, eventJsonLd, eventWebsiteUrl, isEligible, isFloridaEvent } from "./curatedEvents.js";
import { fitSeoTitle } from "./seoTitleFit.js";

// Most Florida school districts and colleges take spring break in March; the
// window covers early March through Easter week (Easter Sunday 2027 is Mar 28).
export const SPRING_BREAK_FROM = "2027-03-01";
export const SPRING_BREAK_TO = "2027-04-11";
export const SPRING_BREAK_CONTENT_UPDATED = "2026-12-10"; // factual Q1 2027 upgrade date
export const SPRING_BREAK_HUB_PATH = "/spring-break-in-florida";
export const SPRING_BREAK_SURFACE = "spring_break_hub";
export const SPRING_BREAK_MIN_REGION_EVENTS = 3;

// The <title> (2026-12-04 sitemap crawl): the heading's own words, cut back
// from the end until it fits a phone (lib/seoTitleFit.js). The place and the
// year stay first.
export function springBreakSearchTitle(place) {
  const head = `Spring Break in ${place} 2027`;
  return fitSeoTitle([`${head}: Events, Festivals and Things to Do`, `${head}: Events and Things to Do`, `${head}: Things to Do`, `${head}: Events`, head], { budget: 50 });
}

export const SPRING_BREAK_REGIONS = Object.freeze([
  { id: "tampa-bay", label: "Tampa Bay", place: "Tampa Bay",
    cities: ["tampa", "st petersburg", "st pete", "st pete beach", "clearwater", "clearwater beach", "treasure island", "madeira beach", "dunedin", "pinellas park", "largo", "new port richey", "plant city", "brooksville", "safety harbor", "tarpon springs", "dade city", "gulfport", "indian rocks beach", "seminole", "oldsmar", "tierra verde"] },
  { id: "orlando", label: "Orlando", place: "Orlando and Central Florida",
    cities: ["orlando", "kissimmee", "lake buena vista", "winter park", "sanford", "oviedo", "mount dora", "eustis", "lakeland", "winter haven", "celebration", "altamonte springs", "clermont", "bay lake"] },
  { id: "miami", label: "Miami and Fort Lauderdale", place: "Miami and Fort Lauderdale",
    cities: ["miami", "miami beach", "miami gardens", "fort lauderdale", "hollywood", "hallandale beach", "coral gables", "key biscayne", "homestead", "pompano beach", "aventura", "doral", "deerfield beach"] },
  { id: "palm-beach", label: "Palm Beach and Treasure Coast", place: "Palm Beach and the Treasure Coast",
    cities: ["west palm beach", "palm beach", "boca raton", "delray beach", "jupiter", "palm beach gardens", "lake worth beach", "port st lucie", "port saint lucie", "fort pierce", "stuart", "vero beach", "okeechobee", "wellington", "royal palm beach", "juno beach"] },
  { id: "sarasota-bradenton", label: "Sarasota and Bradenton", place: "Sarasota and Bradenton",
    cities: ["sarasota", "bradenton", "lakewood ranch", "longboat key", "venice", "anna maria", "holmes beach", "bradenton beach", "siesta key", "palmetto", "parrish", "englewood", "north port"] },
  { id: "southwest", label: "Fort Myers and Naples", place: "Fort Myers, Naples and Punta Gorda",
    cities: ["fort myers", "fort myers beach", "cape coral", "naples", "bonita springs", "marco island", "sanibel", "sanibel island", "captiva", "estero", "punta gorda", "st james city"] },
  { id: "jacksonville", label: "Jacksonville and St. Augustine", place: "Jacksonville and St. Augustine",
    cities: ["jacksonville", "jacksonville beach", "atlantic beach", "neptune beach", "ponte vedra beach", "fernandina beach", "amelia island", "st augustine", "st augustine beach", "palm coast"] },
  { id: "space-coast-daytona", label: "Daytona Beach & Space Coast", place: "Daytona Beach and the Space Coast",
    description: "Daytona Beach spring break 2027 dates vary by school. Compare the Volusia school holiday starting March 15 with Bike Week, March 5 to 14, and local events.",
    cities: ["daytona beach", "new smyrna beach", "ormond beach", "lake helen", "deland", "cocoa beach", "cocoa", "titusville", "melbourne", "grant-valkaria", "palm bay"] },
  { id: "panhandle", label: "Panhandle and Gulf Coast beaches", place: "the Panhandle",
    cities: ["pensacola", "pensacola beach", "panama city beach", "panama city", "destin", "miramar beach", "santa rosa beach", "fort walton beach", "navarre", "tallahassee", "valparaiso"] },
  { id: "keys", label: "Florida Keys", place: "the Florida Keys",
    cities: ["key west", "islamorada", "marathon", "key largo", "big pine key"] },
].map((r) => ({
  ...r,
  title: `Spring Break in ${r.label} 2027: Events, Festivals and Things to Do`,
  searchTitle: springBreakSearchTitle(r.label),
  description: r.description || `Spring break 2027 in ${r.place}: festivals, concerts, races and family days in March and April, with dates, places and tickets.`,
})));

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const normCity = (c) => String(c || "").toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
const CITY_TO_REGION = new Map(SPRING_BREAK_REGIONS.flatMap((r) => r.cities.map((c) => [c, r.id])));
export const springBreakRegionForCity = (city) => CITY_TO_REGION.get(normCity(city)) || null;
export const springBreakRegion = (id) => SPRING_BREAK_REGIONS.find((r) => r.id === id) || null;
export const springBreakRegionPath = (id) => SPRING_BREAK_HUB_PATH + "/" + id;

/** A row running at least one day inside the spring break window. */
export function inSpringBreakWindow(row, from = SPRING_BREAK_FROM, to = SPRING_BREAK_TO) {
  const start = String(row?.start_date || "");
  const end = String(row?.end_date || row?.start_date || "");
  return ISO_DAY.test(start) && start <= to && end >= from;
}

const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthDay = (d) => `${M[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

function priceLabel(row) {
  if (row.is_free === true) return "Free";
  const min = row.price_min == null ? null : Number(row.price_min);
  if (Number.isFinite(min) && min > 0) return "From $" + (Number.isInteger(min) ? min : min.toFixed(2));
  return null;
}

function card(row, today) {
  const ticket = eventDetailTicketAction(row, { surface: SPRING_BREAK_SURFACE, today });
  const end = row.end_date && row.end_date !== row.start_date ? row.end_date : null;
  return {
    key: "wf:" + row.event_id,
    source: "curated",
    id: row.event_id,
    name: row.event_name,
    city: row.city,
    venue: row.venue || null,
    region: springBreakRegionForCity(row.city),
    start: row.start_date,
    badge: { top: monthDay(row.start_date), bottom: end ? "to " + monthDay(end) : "2027" },
    when: dateRangeLabel(row),
    price: priceLabel(row),
    hook: row.card_hook || null,
    fireworks: false,
    detailHref: row.slug ? "/florida-events/" + encodeURIComponent(row.slug) : null,
    officialHref: eventWebsiteUrl(row) || null,
    ticket: ticket ? { href: ticket.href, label: ticket.label, rel: ticket.kind === "affiliate" ? "sponsored noopener" : "noopener nofollow", seller: null } : null,
    centralTime: false,
    jsonLd: eventJsonLd(row),
  };
}

export function springBreakModel(rows, today, { now = new Date() } = {}) {
  if (!ISO_DAY.test(String(today || ""))) throw new Error("springBreakModel requires an Eastern calendar date");
  const seen = new Set();
  const all = (Array.isArray(rows) ? rows : [])
    .filter((row) => row && inSpringBreakWindow(row) && isEligible(row, { now }) && isFloridaEvent(row))
    .filter((row) => (seen.has(row.event_id) ? false : (seen.add(row.event_id), true)))
    .map((row) => card(row, today))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  const regions = SPRING_BREAK_REGIONS.map((region) => {
    const cards = all.filter((c) => c.region === region.id);
    return { ...region, path: springBreakRegionPath(region.id), cards, count: cards.length, hasPage: cards.length >= SPRING_BREAK_MIN_REGION_EVENTS && today <= SPRING_BREAK_TO };
  });
  return { today, all, regions, elsewhere: all.filter((c) => !c.region) };
}

export function springBreakRegionPageIds(model) {
  return model.regions.filter((r) => r.hasPage).map((r) => r.id);
}

const SB_REGION_NOTES = Object.freeze({
  "tampa-bay": "Gulf beaches, Plant City Strawberry Festival and waterfront concerts",
  orlando: "Theme parks, botanical festivals and Winter Park springs",
  miami: "Atlantic beaches, Biscayne Bay outings and spring music festivals",
  "palm-beach": "Jupiter and West Palm MLB spring training plus coastal parks",
  "sarasota-bradenton": "Orioles and Pirates spring training, Siesta Key and Anna Maria",
  southwest: "Naples and Fort Myers Gulf beaches, shelling and wildlife preserves",
  jacksonville: "St. Augustine historic coast and Amelia Island beaches",
  "space-coast-daytona": "Daytona boardwalk, Cocoa Beach surf and Space Coast nature",
  panhandle: "Emerald Coast beaches, Pensacola and Panama City spring events",
  keys: "Key West sunsets, snorkeling and Overseas Highway day trips",
});

const SB_REGION_CROSS_LINKS = Object.freeze({
  "tampa-bay": [
    { href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend in Plant City" },
    { href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 Tampa parade guide" },
    { href: "/compare/tampa-vs-st-petersburg", label: "Compare Tampa vs St. Petersburg" },
    { href: "/compare/clearwater-beach-vs-siesta-key", label: "Compare Clearwater Beach vs Siesta Key" },
    { href: "/things-to-do/tampa", label: "Things to do in Tampa" },
    { href: "/restaurants/tampa", label: "Best restaurants in Tampa" },
    { href: "/valentines-day-in-florida/tampa-bay", label: "Valentine's Day 2027 in Tampa Bay" },
  ],
  orlando: [
    { href: "/compare/disney-world-vs-universal-orlando", label: "Compare Disney World vs Universal Orlando" },
    { href: "/compare/busch-gardens-vs-universal-orlando", label: "Compare Busch Gardens vs Universal Orlando" },
    { href: "/things-to-do/orlando", label: "Things to do in Orlando" },
    { href: "/restaurants/orlando", label: "Best restaurants in Orlando" },
    { href: "/valentines-day-in-florida/orlando", label: "Valentine's Day 2027 in Orlando" },
  ],
  miami: [
    { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Compare Miami Beach vs Fort Lauderdale Beach" },
    { href: "/things-to-do/miami", label: "Things to do in Miami" },
    { href: "/restaurants/miami", label: "Best restaurants in Miami" },
    { href: "/valentines-day-in-florida/miami", label: "Valentine's Day 2027 in Miami" },
  ],
  "palm-beach": [
    { href: "/guides/jupiter-west-palm-beach-spring-training", label: "Jupiter and West Palm Beach spring training 2027" },
    { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training 2027" },
    { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Compare Miami Beach vs Fort Lauderdale Beach" },
    { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
  ],
  "sarasota-bradenton": [
    { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training 2027" },
    { href: "/compare/siesta-key-vs-anna-maria-island", label: "Compare Siesta Key vs Anna Maria Island" },
    { href: "/compare/sarasota-vs-st-petersburg", label: "Compare Sarasota vs St. Petersburg" },
    { href: "/compare/clearwater-beach-vs-siesta-key", label: "Compare Clearwater Beach vs Siesta Key" },
    { href: "/things-to-do/sarasota", label: "Things to do in Sarasota" },
    { href: "/restaurants/sarasota", label: "Best restaurants in Sarasota" },
    { href: "/valentines-day-in-florida/sarasota-bradenton", label: "Valentine's Day 2027 in Sarasota and Bradenton" },
  ],
  southwest: [
    { href: "/guides/florida-winter-beaches-2026", label: "Winter and spring beach days in Florida 2027" },
    { href: "/things-to-do/naples", label: "Things to do in Naples" },
    { href: "/restaurants/naples", label: "Best restaurants in Naples" },
    { href: "/valentines-day-in-florida/southwest", label: "Valentine's Day 2027 in Fort Myers and Naples" },
  ],
  jacksonville: [
    { href: "/guides/st-augustine-lighthouse-with-kids", label: "St. Augustine Lighthouse family guide" },
    { href: "/things-to-do/jacksonville", label: "Things to do in Jacksonville" },
    { href: "/restaurants/st-augustine", label: "Best restaurants in St. Augustine" },
    { href: "/valentines-day-in-florida/jacksonville", label: "Valentine's Day 2027 in Jacksonville and St. Augustine" },
  ],
  "space-coast-daytona": [
    { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
    { href: "/guides/angell-phelps-chocolate-daytona-beach", label: "Angell & Phelps chocolate viewing in Daytona Beach" },
    { href: "/things-to-do/orlando", label: "Things to do in Orlando" },
    { href: "/valentines-day-in-florida/space-coast-daytona", label: "Valentine's Day 2027 in Daytona and Space Coast" },
  ],
  panhandle: [
    { href: "/guides/florida-winter-beaches-2026", label: "Florida beach days guide" },
    { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
  ],
  keys: [
    { href: "/guides/kermits-key-lime-pie-key-west", label: "Kermit's Key lime pie stops in Key West" },
    { href: "/guides/florida-winter-beaches-2026", label: "Bahia Honda and Florida beach days" },
    { href: "/valentines-day-in-florida/keys", label: "Valentine's Day 2027 in the Florida Keys" },
  ],
});

export function springBreakRegionCrossLinks(regionId) {
  return SB_REGION_CROSS_LINKS[regionId] || [];
}

/** Answer-first 40 to 60 word quick summary for the statewide Spring Break 2027 hub. */
export function springBreakQuickSummary(model) {
  const areas = model.regions.filter((r) => r.count > 0).length + (model.elsewhere.length ? 1 : 0);
  const free = model.all.filter((c) => c.price === "Free").length;
  const countPart = model.all.length
    ? `${model.all.length} verified events${free ? ` (${free} free)` : ""} across ${areas} areas`
    : "verified festivals and races as 2027 dates post";
  return `Florida spring break 2027 runs March 1 through April 11, with Easter Sunday March 28 and MLB spring training through March 23. Wayfind tracks ${countPart}. Arrive at beach lots before 10 a.m. on weekends, verify ticket rules with organizers, and keep indoor museums ready for showers.`;
}

/** Answer-first 40 to 60 word quick summary for one Spring Break 2027 regional page. */
export function springBreakRegionQuickSummary(region, view) {
  const free = view.cards.filter((c) => c.price === "Free").length;
  const freePart = free ? ` (${free} free)` : "";
  // Volusia County Schools 2026/27 calendar and Daytona Beach Area CVB, checked Dec 14.
  // https://www.vcsedu.org/fs/resource-manager/view/216c609e-792b-4db0-9cd0-3e814cd93249
  // https://www.daytonabeach.com/bike-week/
  if (region.id === "space-coast-daytona") {
    return `Daytona Beach Bike Week runs March 5 to 14, 2027. Volusia County Schools starts spring break March 15. March 22 is a student holiday, and classes resume March 23. Colleges set their own dates. Compare ${view.count} events${freePart} in Daytona Beach and on the Space Coast below.`;
  }
  return `Spring break 2027 in ${region.place} runs March 1 through April 11 (Easter Sunday March 28). Wayfind tracks ${view.count} verified events${freePart}, checking free and ticketed details on organizer sites. Arrive early for weekend beach and event parking, and keep an indoor museum backup for showers.`;
}

/** Semantic HTML regional quick-facts rows for the statewide Spring Break 2027 table. */
export function springBreakQuickTableRows(model) {
  return model.regions.map((r) => {
    const free = r.cards.filter((c) => c.price === "Free").length;
    return {
      id: r.id,
      label: r.label,
      href: r.hasPage ? r.path : (r.count > 0 ? "#sb-" + r.id : null),
      window: "Mar 1 to Apr 11, 2027",
      events: r.count,
      free,
      bestFor: SB_REGION_NOTES[r.id] || "Beaches, festivals and family outings",
    };
  });
}

/** Verified statewide Spring Break 2027 FAQ (mirrors visible Q&A 1:1 for FAQPage schema). */
export function springBreakFaq(model) {
  const free = model.all.filter((c) => c.price === "Free").length;
  const activeRegions = model.regions.filter((r) => r.count > 0).map((r) => r.label);
  const faq = [
    {
      q: "When is spring break in Florida in 2027?",
      a: "Most Florida school districts and universities take spring break across March 2027, extending into Easter week. Easter Sunday is March 28, 2027, so Wayfind's spring break calendar covers March 1 through April 11, 2027.",
    },
    {
      q: "Does MLB spring training overlap with spring break 2027 in Florida?",
      a: "Yes. Grapefruit League games in Sarasota (Orioles), Bradenton (Pirates), Jupiter (Marlins and Cardinals) and West Palm Beach (Astros and Nationals) open February 19 and run through March 23, 2027.",
    },
    {
      q: "Are there free spring break events in Florida in 2027?",
      a: model.all.length
        ? `Wayfind currently lists ${model.all.length} verified spring break events between March 1 and April 11, 2027${free ? `, including ${free} free event${free === 1 ? "" : "s"}` : ""}${activeRegions.length ? ` across ${activeRegions.slice(0, 4).join(", ")} and more` : ""}. Check each event page for exact organizer pricing and parking.`
        : "Public beaches, local waterfront parks and select community festivals are free, while concerts, fairs and spring training games require tickets. Check each organizer's official listing as 2027 schedules post.",
    },
    {
      q: "How can families avoid spring break parking and crowd headaches in Florida?",
      a: "Arrive at major public beach lots before 10 a.m., book spring training and headline festival tickets early, and keep an indoor museum, aquarium or covered market nearby if coastal rain showers move through.",
    },
  ];
  return faq;
}

/** Verified regional Spring Break 2027 FAQ (mirrors visible Q&A 1:1 for FAQPage schema). */
export function springBreakRegionFaq(region, view) {
  const free = view.cards.filter((c) => c.price === "Free").length;
  const first = view.cards[0];
  const last = view.cards[view.cards.length - 1];
  const plainWhen = (w) => String(w || "").replace(/\s*[‒-―−]\s*/g, " to ");
  return [
    {
      q: `When is spring break 2027 in ${region.label}?`,
      a: region.id === "space-coast-daytona"
        ? "The March 1 to April 11 dates are the guide’s event window. Volusia County public school students are off March 15 through March 22. The weekend of March 13 and 14 overlaps the end of Bike Week. For a family beach trip after the rally, consider March 20 and 21."
        : `Spring break 2027 peaks throughout March and into Easter week (Easter Sunday is March 28, 2027). Wayfind tracks verified events in ${region.place} from March 1 through April 11, 2027.`,
    },
    {
      q: `What spring break events are scheduled in ${region.label} in 2027?`,
      a: `Wayfind currently lists ${view.count} verified events in ${region.place}${free ? `, including ${free} free event${free === 1 ? "" : "s"}` : ""}${first && last && first !== last ? `, spanning ${first.name} (${plainWhen(first.when)}) through ${last.name} (${plainWhen(last.when)})` : ""}. Check each listing for organizer updates.`,
    },
    {
      q: `What should visitors plan for parking and weather during spring break in ${region.label}?`,
      a: `March is peak travel season across ${region.place}, so reach public beach lots and festival gates early in the morning. Keep an indoor museum, aquarium or dining stop in mind if afternoon showers pass through.`,
    },
  ];
}

export function springBreakFaqSchema(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
