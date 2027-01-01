// lib/eventSeoTitle.js: the Google title for an event page.
//
// 2026-11-20 SEO engine audit: event pages bring 3 of every 4 free search
// visitors (1,317 of about 1,700 sessions in 28 days), mostly for FREE local
// events (tree lightings, boat parades, Kris Kringle Village). Every title
// said "Dates, Tickets & What to Know", so a searcher looking for a free tree
// lighting saw "Tickets" and no date. The title now leads with what that
// searcher wants: the date, and "Free" when entry is free. Only facts the row
// carries: no date, no date in the title; unknown price, no price word; no
// start time on the row, no time in the title.
//
// 2026-12-04 (sitemap crawl): 791 event titles ran past 70 characters, so
// Google cut the date and city off on phones. eventSeoTitleCandidates() now
// lists the same title from richest to leanest, dropping pieces from the end
// in a fixed order ("Tickets & Times" / "Times & Details" first, then the
// city, then the start time, then the dates). "Free", "Free Entry" and
// "Sold Out" are facts a searcher acts on, so they are never dropped.
// eventDocumentTitle() picks the richest one that fits (lib/seoTitleFit.js).
// eventSeoTitle() is still the full title, used for the share cards.
import { eventTitleWithYear } from "./eventTitle.js";
import { ticketsUnavailable } from "./ticketAvailability.js";
import { fitSeoTitle } from "./seoTitleFit.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function shortDate(iso) {
  const m = ISO.exec(String(iso || ""));
  if (!m) return null;
  const mo = Number(m[2]), d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${MONTHS[mo - 1]} ${d}` : null;
}

export function eventSeoDates(e) {
  const a = shortDate(e && e.start_date), b = shortDate(e && e.end_date);
  if (!a) return null;
  if (!b || b === a) return a;
  return `${a} to ${b}`;
}

// "17:30:00" -> "5:30 PM", "18:00" -> "6 PM". Anything else -> null (never guessed).
export function eventSeoTime(t) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(t || "").trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? ":" + String(min).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function eventIsFree(e) {
  if (!e) return false;
  return e.is_free === true || e.price_kind === "free" || e.admission_offer === "free_admission";
}

// SEARCH LEADS (SEO engine 2026-11-26). Some events are searched by the
// town's season words, not the event's own name: "celebration fl christmas"
// is about 1,900 US searches a month (Ubersuggest, low difficulty) while
// "now snowing celebration" is about 320. For those slugs the title leads with
// the searched words, then a short event name, then the row's own dates and
// Free. The lead must name the row's own city (checked below), so a lead can
// never put one town's words on another town's event. Watchlist and sold out
// rows keep their honest titles.
//
// 2026-12-07 (Search Console, Nov 7 to Dec 4): three Dec 11 and 12 parades were
// found under the town's own words while their names said something else, so
// the title never matched the search and Google showed no date:
// "punta gorda christmas parade 2026" (218 searches at spot 6.5) landed on the
// Charlotte County Chamber Christmas Parade, "dunedin christmas parade 2026"
// (228) on "Holiday Parade and Old Fashioned Christmas", and "pompano (beach)
// boat parade 2026" (289) on the Greater Pompano Beach Chamber Holiday Boat
// Parade. A lead with no name is the searched words, then the row's own date,
// start time (one night only) and Free.
export const EVENT_SEARCH_LEADS = {
  "celebration-now-snowing-2026": { lead: "Celebration FL Christmas", name: "Now Snowing", keyword: "celebration fl christmas", volume: 1900 },
  "charlotte-county-chamber-christmas-parade-2026": { lead: "Punta Gorda Christmas Parade", keyword: "punta gorda christmas parade 2026", gsc: 218 },
  "dunedin-holiday-parade-old-fashioned-christmas-2026": { lead: "Dunedin Christmas Parade", keyword: "dunedin christmas parade 2026", gsc: 228 },
  "pompano-holiday-boat-parade-2026": { lead: "Pompano Beach Boat Parade", keyword: "pompano beach boat parade 2026", gsc: 289 },
  // 2026-12-09 (Search Console, Nov 28 to Dec 8): "punta gorda boat parade
  // 2026" reached the Dec 19 Punta Gorda Isles parade, whose official name is
  // so long the phone title showed no date (about 110 searches a month,
  // Ubersuggest). "wec christmas lights 2026" (174 impressions at spot 8.8, 0
  // clicks) reached WEC Winter Wonderland, whose title never said Christmas
  // lights. The lead names the row's own city, as every lead must.
  "the-saturday-night-before-christmas-eve-boat-parade-punta-gorda-isles-2026": { lead: "Punta Gorda Boat Parade", keyword: "punta gorda boat parade 2026", volume: 110, gsc: 57 },
  "punta-gorda-isles-boat-parade-2026": { lead: "Punta Gorda Boat Parade", keyword: "punta gorda boat parade 2026", volume: 110, gsc: 57 },
  "wec-winter-wonderland-2026": { lead: "Ocala WEC Christmas Lights", name: "Winter Wonderland", keyword: "wec christmas lights 2026", volume: 170, gsc: 174 },
  // 2026-12-10 (live sitemap CTR audit): flagship Florida Christmas parades and
  // boat parades sitting at positions 5-10 whose official names either omitted
  // the city, carried sponsor/club prefixes, or exceeded mobile SERP width and
  // dropped their date or start time. Every lead names the row's verified city.
  "greater-pompano-beach-holiday-boat-parade-2026": { lead: "Pompano Beach Boat Parade", keyword: "pompano beach boat parade 2026", gsc: 289 },
  "downtown-st-pete-lighted-christmas-boat-parade-2026": { lead: "St. Petersburg Boat Parade", keyword: "st pete boat parade 2026" },
  "winterfest-boat-parade-fort-lauderdale-2026": { lead: "Fort Lauderdale Winterfest Boat Parade", keyword: "fort lauderdale boat parade 2026" },
  "winterfest-boat-parade-2026": { lead: "Fort Lauderdale Winterfest Boat Parade", keyword: "fort lauderdale boat parade 2026" },
  "tampa-riverwalk-holiday-lighted-boat-parade-2026": { lead: "Tampa Riverwalk Boat Parade", keyword: "tampa boat parade 2026" },
  "tampa-riverwalk-boat-parade-2026": { lead: "Tampa Riverwalk Boat Parade", keyword: "tampa boat parade 2026" },
  "sarasota-holiday-boat-parade-of-lights-2026": { lead: "Sarasota Boat Parade", keyword: "sarasota boat parade 2026" },
  "sarasota-holiday-boat-parade-2026": { lead: "Sarasota Boat Parade", keyword: "sarasota boat parade 2026" },
  "clearwater-holiday-lighted-boat-parade-2026": { lead: "Clearwater Boat Parade", keyword: "clearwater boat parade 2026" },
  "clearwater-yacht-club-holiday-boat-parade-2026": { lead: "Clearwater Boat Parade", keyword: "clearwater boat parade 2026" },
  "madeira-beach-festival-of-lights-holiday-boat-parade-2026": { lead: "Madeira Beach Boat Parade", keyword: "madeira beach boat parade 2026" },
  "madeira-beach-festival-of-lights-boat-parade-2026": { lead: "Madeira Beach Boat Parade", keyword: "madeira beach boat parade 2026" },
  "treasure-island-holiday-lighted-boat-parade-2026": { lead: "Treasure Island Boat Parade", keyword: "treasure island boat parade 2026" },
  "indian-rocks-beach-christmas-boat-parade-2026": { lead: "Indian Rocks Beach Boat Parade", keyword: "indian rocks beach boat parade 2026" },
  "boca-ciega-yacht-club-lighted-christmas-boat-parade-2026": { lead: "Gulfport Boat Parade", keyword: "gulfport boat parade 2026" },
  "gulfport-boca-ciega-christmas-boat-parade-2026": { lead: "Gulfport Boat Parade", keyword: "gulfport boat parade 2026" },
  "schooner-wharf-bar-lighted-boat-parade-2026": { lead: "Key West Boat Parade", keyword: "key west boat parade 2026" },
  "key-west-lighted-boat-parade-2026": { lead: "Key West Boat Parade", keyword: "key west boat parade 2026" },
  "stock-island-holiday-lighted-boat-parade-2026": { lead: "Key West Stock Island Boat Parade", keyword: "stock island boat parade 2026" },
  "boynton-beach-holiday-boat-parade-2026": { lead: "Boynton Beach Boat Parade", keyword: "boynton beach boat parade 2026" },
  "boynton-boat-parade-2026": { lead: "Boynton Beach Boat Parade", keyword: "boynton beach boat parade 2026" },
  "cocoa-beach-holiday-boat-parade-2026": { lead: "Cocoa Beach Boat Parade", keyword: "cocoa beach boat parade 2026" },
  "cocoa-beach-boat-parade-2026": { lead: "Cocoa Beach Boat Parade", keyword: "cocoa beach boat parade 2026" },
  "cocoa-village-boat-parade-2026": { lead: "Cocoa Village Boat Parade", keyword: "cocoa village boat parade 2026" },
  "cocoa-rockledge-holiday-parade-2026": { lead: "Cocoa Rockledge Holiday Parade", keyword: "cocoa christmas parade 2026" },
  "cocoa-rockledge-parade-festival-2026": { lead: "Cocoa Rockledge Holiday Parade", keyword: "cocoa christmas parade 2026" },
  "christmas-boat-parade-on-naples-bay-2026": { lead: "Naples Bay Boat Parade", keyword: "naples boat parade 2026" },
  "naples-bay-christmas-boat-parade-2026": { lead: "Naples Bay Boat Parade", keyword: "naples boat parade 2026" },
  "cape-coral-holiday-boat-a-long-2026": { lead: "Cape Coral Holiday Boat-a-Long", keyword: "cape coral boat parade 2026" },
  "manatee-river-boat-parade-2026": { lead: "Bradenton Manatee River Boat Parade", keyword: "bradenton boat parade 2026" },
  "regatta-of-lights-2026": { lead: "St. Augustine Regatta of Lights", keyword: "st augustine boat parade 2026" },
  "regatta-of-lights-staug-2026": { lead: "St. Augustine Regatta of Lights", keyword: "st augustine boat parade 2026" },
  "boot-key-harbor-christmas-boat-parade-2026": { lead: "Marathon Boot Key Boat Parade", keyword: "marathon boat parade 2026" },
  "st-lucie-county-christmas-boat-parade-2026": { lead: "St. Lucie Fort Pierce Boat Parade", keyword: "fort pierce boat parade 2026" },
  "st-lucie-boat-parade-2026": { lead: "St. Lucie Fort Pierce Boat Parade", keyword: "fort pierce boat parade 2026" },
  "destin-harbor-lighted-boat-parade-2026": { lead: "Destin Harbor Boat Parade", keyword: "destin boat parade 2026" },
  "boat-parade-of-lights-2026": { lead: "Panama City Boat Parade", keyword: "panama city boat parade 2026" },
  "panama-city-boat-parade-of-lights-2026": { lead: "Panama City Boat Parade", keyword: "panama city boat parade 2026" },
  "holiday-on-the-harbor-carrabelle-2026": { lead: "Carrabelle Boat Parade", keyword: "carrabelle boat parade 2026" },
  "carrabelle-holiday-on-the-harbor-2026": { lead: "Carrabelle Boat Parade", keyword: "carrabelle boat parade 2026" },
  "marco-boat-parade-2026": { lead: "Marco Island Boat Parade", keyword: "marco island boat parade 2026" },
  "marco-island-christmas-boat-parade-2026": { lead: "Marco Island Boat Parade", keyword: "marco island boat parade 2026" },
  "christmas-island-style-street-parade-marco-island-2026": { lead: "Marco Island Christmas Parade", keyword: "marco island christmas parade 2026" },
  "marco-street-parade-2026": { lead: "Marco Island Christmas Parade", keyword: "marco island christmas parade 2026" },
  "key-colony-beach-boat-parade-2026": { lead: "Key Colony Beach Boat Parade", keyword: "key colony beach boat parade 2026" },
  "whiteys-boat-parade-2026": { lead: "Fleming Island Boat Parade", keyword: "fleming island boat parade 2026" },
  "a-very-american-christmas-parade-melbourne-2026": { lead: "Melbourne Christmas Parade", keyword: "melbourne fl christmas parade 2026" },
  "delray-beach-atlantic-avenue-holiday-parade-2026": { lead: "Delray Beach Holiday Parade", keyword: "delray beach christmas parade 2026" },
  "ormond-beach-home-for-the-holidays-parade-2026": { lead: "Ormond Beach Christmas Parade", keyword: "ormond beach christmas parade 2026" },
  "ormond-home-for-holidays-2026": { lead: "Ormond Beach Christmas Parade", keyword: "ormond beach christmas parade 2026" },
  "new-port-richey-holiday-street-parade-2026": { lead: "New Port Richey Christmas Parade", keyword: "new port richey christmas parade 2026" },
  "keystone-heights-christmas-market-and-parade-2026": { lead: "Keystone Heights Christmas Parade", keyword: "keystone heights christmas parade 2026" },
  "panama-city-beach-christmas-parade-pier-park-2026": { lead: "Panama City Beach Christmas Parade", keyword: "panama city beach christmas parade 2026" },
  "pcb-optimist-christmas-parade-2026": { lead: "Panama City Beach Christmas Parade", keyword: "panama city beach christmas parade 2026" },
  "spectrum-pensacola-christmas-parade-2026": { lead: "Pensacola Christmas Parade", keyword: "pensacola christmas parade 2026" },
  "pensacola-christmas-parade-2026": { lead: "Pensacola Christmas Parade", keyword: "pensacola christmas parade 2026" },
  "jtaa-jupiter-tequesta-christmas-parade-2026": { lead: "Jupiter Tequesta Christmas Parade", keyword: "jupiter christmas parade 2026" },
  "jtaa-jupiter-tequesta-parade-2026": { lead: "Jupiter Tequesta Christmas Parade", keyword: "jupiter christmas parade 2026" },
  "pinellas-park-holiday-christmas-parade-2026": { lead: "Pinellas Park Christmas Parade", keyword: "pinellas park christmas parade 2026" },
  "christmas-festival-and-parade-2026": { lead: "Okeechobee Christmas Parade", keyword: "okeechobee christmas parade 2026" },
  "port-st-joe-christmas-on-the-coast-2026": { lead: "Port St. Joe Christmas Parade", keyword: "port st joe christmas parade 2026" },
  "st-pete-christmas-classic-car-cart-parade-2026": { lead: "Treasure Island Car Parade", keyword: "treasure island christmas car parade 2026" },
  "yacht-starship-tampa-boat-parade-dinner-cruise-2026": { lead: "Tampa Boat Parade Dinner Cruise", keyword: "tampa boat parade dinner cruise 2026" },
  "pirate-water-taxi-boat-parade-cruise-2026": { lead: "Tampa Pirate Water Taxi Boat Parade", keyword: "tampa pirate water taxi boat parade 2026" },
  "lostpearl-boatparade-tampa-2026": { lead: "Tampa Lost Pearl Boat Parade", keyword: "tampa lost pearl boat parade 2026" },
  "pensacola-winterfest-elf-parade-and-trolley-tours-2026": { lead: "Pensacola Winterfest", keyword: "pensacola winterfest 2026" },
  "universal-studios-holiday-parade-2026": { lead: "Universal Orlando Holiday Parade", keyword: "universal orlando holiday parade 2026" },
  "jax-light-boat-parade-2026": { lead: "Jacksonville Light Boat Parade", keyword: "jacksonville boat parade 2026" },
  "jacksonville-light-boat-parade-2026": { lead: "Jacksonville Light Boat Parade", keyword: "jacksonville boat parade 2026" },
  "martin-boat-parade-2026": { lead: "Stuart Martin County Boat Parade", keyword: "stuart boat parade 2026" },
  "martin-county-christmas-boat-parade-2026": { lead: "Stuart Martin County Boat Parade", keyword: "stuart boat parade 2026" },
  // 2026-12-13 (Ubersuggest + Search Console): last season "gasparilla parade
  // 2026" was about 4,400 US searches a month and "gasparilla 2027" about 2,900,
  // while the Jan 30 event page is titled by its official name, Pirate Fest, and
  // sits at 40 to 80 for every parade search. The Parade of Pirates is part of
  // Pirate Fest (gasparillapiratefest.com, checked 2026-12-13: Jan 30, 2027).
  // "gasparilla bowl 2026" (320 a month, Dec 18 at 2:30 PM per
  // gasparillabowl.com) sits behind a sponsor prefix.
  "gasparilla-pirate-fest-2027": { lead: "Tampa Gasparilla Parade", name: "Pirate Fest", keyword: "gasparilla parade 2027", volume: 4400 },
  "gasparilla-bowl-tampa-2026": { lead: "Tampa Gasparilla Bowl", keyword: "gasparilla bowl 2026", volume: 320 },
};

export function eventSearchLead(e) {
  if (!e) return null;
  const slug = String(e.slug || "");
  const baseSlug = slug.endsWith("-christmas") ? slug.slice(0, -"-christmas".length) : "";
  const hit = EVENT_SEARCH_LEADS[slug]
    || (baseSlug && EVENT_SEARCH_LEADS[baseSlug])
    || (e.christmas_research_id && EVENT_SEARCH_LEADS[e.christmas_research_id])
    || null;
  if (!hit) return null;
  const city = String(e.city || "").replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
  if (!city || !hit.lead.toLowerCase().includes(city)) return null;
  return hit;
}

// Reviewed search labels for individual listings whose full titles bury the date
// and location. The event heading and provider name stay on the listing.
const COMPACT_EVENT_TITLES = {
  "merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026": { city: "fort lauderdale", name: "A Merry Motown Christmas" },
  "hot-sardines-holiday-stomp-fort-lauderdale-2026": { city: "fort lauderdale", name: "The Hot Sardines Holiday Stomp" },
  "delray-beach-100-foot-christmas-tree-lighting-holiday-village-2026": { city: "delray beach", name: "Delray Beach 100-Foot Christmas Tree" },
  "palm-beach-food-and-wine-festival-2026": { city: "west palm beach" },
};

// 2026-12-07: ordinals ("52nd Annual", "(64th)", "(40th Annual)") ate a phone
// title's room and pushed the date off it, and nobody searches them: the
// searches are "brooksville christmas parade 2026", not "52nd annual". The
// search title drops them; the page heading keeps the official name.
// 2026-12-10: also strip mid-string ordinals ("... and 59th Annual ...") and
// leading ordinals inside multi-part parentheticals ("(35th, Schooner Wharf)").
const ORDINAL_ANNUAL = /\b\d{1,3}(?:st|nd|rd|th)\s+annual\s+/gi;
const ORDINAL_PAREN = /\s*\(\s*\d{1,3}(?:st|nd|rd|th)(?:\s+annual)?\s*\)/gi;
const ORDINAL_PAREN_LEAD = /\(\s*\d{1,3}(?:st|nd|rd|th)(?:\s+annual)?\s*,\s*/gi;
export function eventSearchName(name) {
  const raw = String(name ?? "").replace(/\s+/g, " ").trim();
  const cleaned = raw
    .replace(ORDINAL_PAREN, "")
    .replace(ORDINAL_PAREN_LEAD, "(")
    .replace(ORDINAL_ANNUAL, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || raw;
}

// "<head>: a, b" from the parts that are present, or the head alone.
const withParts = (head, parts) => {
  const kept = parts.filter(Boolean);
  return kept.length ? `${head}: ${kept.join(", ")}` : head;
};

function admissionWord(e) {
  if (eventIsFree(e)) return "Free";
  if (e.admission_offer === "free_admission_paid_activities") return "Free Entry";
  return null;
}

// The event's search title from richest to leanest. The first entry is the
// full title (eventSeoTitle); each later one drops the next piece in the
// fixed order above. Every entry is built from the row's own facts.
export function eventSeoTitleCandidates(e) {
  if (!e) return [];
  const base = eventTitleWithYear(eventSearchName(e.event_name), e.year);
  if (e.christmas_watchlist) return [`${base}: Dates & What to Know`, base];
  if (ticketsUnavailable(e) && (e.ticket_status || e.event_status)) return [`${base}: Sold Out, Dates & Nearby Options`, `${base}: Sold Out`];
  if (e.visitAnswer) return [e.visitAnswer.title];
  const admission = admissionWord(e);
  const lead = eventSearchLead(e);
  const year = /^\d{4}$/.test(String(e.year || "")) ? String(e.year) : (ISO.exec(String(e.start_date || "")) || [])[1];
  if (lead && year && !lead.name) {
    const range = eventSeoDates(e);
    const time = range && !/ to /.test(range) ? eventSeoTime(e.start_time) : null;
    const dates = range && time ? `${range}, ${time}` : range;
    const head = `${lead.lead} ${year}`;
    return [withParts(head, [dates, admission]), withParts(head, [range, admission]), withParts(head, [admission])];
  }
  if (lead && year) {
    const range = eventSeoDates(e);
    const head = `${lead.lead} ${year}: ${lead.name}`;
    const withDates = range ? `${head}, ${range}` : head;
    const tail = admission ? `, ${admission}` : "";
    return [withDates + tail, head + tail];
  }
  // 2026-11-25 (owner, Search Console): a one night event (a parade, a tree
  // lighting) adds its start time, the next thing the searcher wants. A run of
  // several dates keeps the range only: one time would not fit every night.
  const range = eventSeoDates(e);
  const time = range && !/ to /.test(range) ? eventSeoTime(e.start_time) : null;
  const dates = range && time ? `${range}, ${time}` : range;
  const city = String(e.city || "").trim();
  const compact = COMPACT_EVENT_TITLES[e.slug] || (e.christmas_research_id && COMPACT_EVENT_TITLES[e.christmas_research_id]) || null;
  if (compact?.city === city.toLowerCase()) {
    const name = compact.name ? eventTitleWithYear(compact.name, e.year) : base;
    const location = name.toLowerCase().includes(compact.city) ? null : city;
    return [
      withParts(name, [dates, location, admission]),
      withParts(name, [dates, admission]),
      withParts(name, [range, admission]),
      withParts(name, [admission]),
    ];
  }
  const inCity = city && !base.toLowerCase().includes(city.toLowerCase()) ? ` in ${city}` : "";
  const when = dates ? `${dates}${inCity}` : (inCity ? inCity.trim().replace(/^in /, "") : "Dates");
  const paid = e.is_free === false || Number(e.price_min) > 0 || e.price_kind === "from" || e.price_kind === "paid";
  const full = admission ? `${base}: ${when}, ${admission}`
    : paid ? `${base}: ${when}, Tickets & Times` : `${base}: ${when}, Times & Details`;
  const whenNoSuffix = dates ? `${dates}${inCity}` : (inCity ? city : null);
  return [
    full,
    withParts(base, [whenNoSuffix, admission]),
    withParts(base, [dates, admission]),
    withParts(base, [range, admission]),
    withParts(base, [admission]),
  ];
}

export function eventSeoTitle(e) {
  return eventSeoTitleCandidates(e)[0] || "";
}

const FILLER_SUFFIX = /, (?:Times & Details|Tickets & Times)$/;
const HAS_DATE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/;
const HAS_TIME = /\b\d{1,2}(?::\d{2})?\s?[AP]M\b/;
const PARADE_CUE_EVENT = /\b(?:parade|regatta|flotilla|boat-a-long)\b/i;
const ROUTE_VENUE = /\b(?:to|from|blvd|boulevard|ave|avenue|st\b|street|rd\b|road|dr\b|drive|hwy|highway|river|bay|canal|canals|intracoastal|harbor|waterway|marina|park|pier|shore|beach|causeway|sound|lake|creek|downtown|square|seaport|riverwalk)\b/i;
const EVENT_BRAND = " | Wayfind";
const EVENT_BRAND_MAX_BARE = 54;

function verifiedParadeCue(e) {
  if (!e || e.christmas_watchlist || ticketsUnavailable(e)) return null;
  const text = [e.event_name, e.slug, e.subcategory].filter(Boolean).join(" ");
  if (!PARADE_CUE_EVENT.test(text)) return null;
  if (typeof e.viewing_label === "string" && e.viewing_label.trim()) return "Viewing";
  const venue = String(e.venue || "").trim();
  const city = String(e.city || "").trim();
  if (!venue || venue.toLowerCase() === city.toLowerCase()) return null;
  if (ROUTE_VENUE.test(venue)) return "Route";
  return null;
}

// The <title> for the event page: the richest factual candidate that fits a
// phone screen cleanly. Never lets generic filler ("Times & Details") push a
// title over 60 chars, never drops a verified date/time just to keep the
// " | Wayfind" suffix when the dated candidate is no longer than the branded
// one, and drops " | Wayfind" when a 55-60 char title would bloat to 65-70.
export function eventDocumentTitle(e) {
  const candidates = eventSeoTitleCandidates(e);
  if (!candidates.length) return fitSeoTitle(candidates);
  const nonFiller = candidates.filter((c) => !FILLER_SUFFIX.test(c) || c.length + EVENT_BRAND.length <= 60);
  const docCandidates = nonFiller.length ? nonFiller.slice() : candidates.slice();
  const cue = verifiedParadeCue(e);
  if (cue) {
    const first = docCandidates[0];
    if (first && first.includes(":") && !FILLER_SUFFIX.test(first) && !new RegExp(`\\b${cue}\\b`, "i").test(first)) {
      const enriched = `${first}, ${cue}`;
      if (enriched.length + EVENT_BRAND.length <= 60) docCandidates.unshift(enriched);
    }
  }
  const branded = fitSeoTitle(docCandidates);
  if (!branded.endsWith(EVENT_BRAND)) return branded;
  const bare = branded.slice(0, -EVENT_BRAND.length);
  const bareFacts = (HAS_DATE.test(bare) ? 2 : 0) + (HAS_TIME.test(bare) ? 1 : 0);
  const richerCap = Math.max(60, branded.length);
  const richer = docCandidates.find((c) => {
    if (FILLER_SUFFIX.test(c) || c.length > richerCap) return false;
    const facts = (HAS_DATE.test(c) ? 2 : 0) + (HAS_TIME.test(c) ? 1 : 0);
    return facts > bareFacts;
  });
  if (richer) return richer;
  if (bare.length > EVENT_BRAND_MAX_BARE) return bare;
  return branded;
}

// THE SEARCH SNIPPET (2026-12-07). "when is the pinellas park christmas
// parade" is a top search on these pages, so a one day event's description
// opens with the answer: "<name> <year> is Saturday, Dec 12 at 6 PM in
// Pinellas Park." The weekday is worked out from the row's own date; a run of
// dates, select nights, an unconfirmed (watchlist) or undated row gets null
// and keeps its old sentence. No time on the row, no time in the sentence.
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function eventOneDayWhen(e) {
  if (!e || e.christmas_watchlist || e.season_undated || e.select_nights) return null;
  if (/^(cancel|postpon|resched)/i.test(String(e.event_status || ""))) return null;
  const m = ISO.exec(String(e.start_date || ""));
  if (!m) return null;
  if (e.end_date && e.end_date !== e.start_date) return null;
  if (Array.isArray(e.occurrence_dates) && e.occurrence_dates.length > 1) return null;
  const day = shortDate(e.start_date);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (!day || d.getUTCDate() !== Number(m[3])) return null;
  const time = eventSeoTime(e.start_time);
  return `${WEEKDAYS[d.getUTCDay()]}, ${day}${time ? " at " + time : ""}`;
}

// The one sentence that opens a one day event's description, or null.
export function eventOneDaySentence(e) {
  const when = eventOneDayWhen(e);
  if (!when) return null;
  const name = eventTitleWithYear(eventSearchName(e.event_name), e.year);
  const city = String(e.city || "").trim();
  const where = city && !name.toLowerCase().includes(city.toLowerCase()) ? ` in ${city}` : "";
  return `${name} is ${when}${where}.`;
}

// Abbreviations that carry a period inside a sentence ("St. Andrews Bay",
// "Ft. Myers", "22 S. Beach St.") and must NEVER be read as sentence stops.
const SNIPPET_ABBREV = /(?:^|[\s(])(?:St|Ft|Mt|Dr|Mr|Mrs|Ms|Jr|Sr|Ave|Blvd|Rd|Ln|Ct|Pkwy|Hwy|Ste|No|Vs|Etc|U\.S|N|S|E|W)\.$/;
const DANGLING_WORD = /\s+(?:the|a|an|and|or|but|of|to|in|on|at|for|with|from|by|as|is|are|was|were|then|that|this|its|their|his|her|our|your|which|while|where|into|onto|toward|towards|about|around|through|along|past|near|over|under|per|new)$/i;

// 2026-12-13: "a 2:30 p.m. kickoff in Tampa" was split after "p.m.", so the
// Gasparilla Bowl snippet in Google read "... Stadium. kickoff in Tampa." A
// period followed by a lower case letter ("p.m. kickoff", "a.m. start") never
// ends a sentence. A digit can start one ("5:30 PM. 1.6-mile route"), so it
// still does.
const MID_SENTENCE_NEXT = /^ [a-z]/;

function lastRealSentenceStop(head, minStop) {
  for (let i = head.length - 2; i >= minStop; i--) {
    const ch = head[i];
    if ((ch !== "." && ch !== "!" && ch !== "?") || head[i + 1] !== " ") continue;
    if (ch === "." && MID_SENTENCE_NEXT.test(head.slice(i + 1, i + 3))) continue;
    if (ch === "." && SNIPPET_ABBREV.test(head.slice(0, i + 1))) continue;
    return i;
  }
  return -1;
}

function splitRealSentences(text) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  const out = [];
  let start = 0;
  for (let i = 0; i < t.length - 1; i++) {
    const ch = t[i];
    if ((ch !== "." && ch !== "!" && ch !== "?") || t[i + 1] !== " ") continue;
    if (ch === "." && MID_SENTENCE_NEXT.test(t.slice(i + 1, i + 3))) continue;
    if (ch === "." && SNIPPET_ABBREV.test(t.slice(start, i + 1))) continue;
    out.push(t.slice(start, i + 1).trim());
    start = i + 2;
  }
  const tail = t.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function asEndSentence(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim().replace(/[\s,;:&(]+$/, "");
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

// Strip a leading "<Event Name>: " repeat inside a card hook when datedFacts
// already opens with that event name, saving 30-55 chars for the real facts.
function dedupeHookPrefix(hook, e) {
  const t = String(hook || "").replace(/\s+/g, " ").trim();
  const colon = t.indexOf(": ");
  if (colon < 8 || colon > 75) return t;
  const prefix = t.slice(0, colon).toLowerCase();
  const rest = t.slice(colon + 2).trim();
  if (rest.length < 22) return t;
  const nameWords = String(e?.event_name || "").toLowerCase().match(/[a-z]{4,}/g) || [];
  const hits = nameWords.filter((w) => prefix.includes(w)).length;
  if (hits >= 2 || (e?.city && prefix.includes(String(e.city).toLowerCase()) && hits >= 1)) {
    return rest[0].toUpperCase() + rest.slice(1);
  }
  return t;
}

function verifiedWhereLines(e, datedFacts) {
  const factsLow = String(datedFacts || "").toLowerCase();
  const lines = [];
  const viewing = typeof e?.viewing_label === "string" ? e.viewing_label.replace(/\s+/g, " ").trim() : "";
  if (viewing && !factsLow.includes(viewing.toLowerCase())) {
    const cleaned = viewing.replace(/,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?$/, "").trim();
    if (cleaned) lines.push(asEndSentence(cleaned));
  }
  const venue = typeof e?.venue === "string" ? e.venue.replace(/\s+/g, " ").trim() : "";
  const city = String(e?.city || "").replace(/\s*\([^)]*\)/g, "").trim();
  if (venue && venue.toLowerCase() !== city.toLowerCase() && !factsLow.includes(venue.toLowerCase())) {
    const isParade = PARADE_CUE_EVENT.test([e?.event_name, e?.slug, e?.subcategory].filter(Boolean).join(" "));
    if (isParade && /\bto\b/i.test(venue) && !/^(?:route|viewing|watch|public|free|ticketed|festival|departs|starts|begins)\b/i.test(venue)) {
      lines.push(asEndSentence(`Route: ${venue}`));
    } else if (/^(?:downtown|historic downtown)\b/i.test(venue)) {
      lines.push(asEndSentence(`In ${venue}`));
    } else if (/^(?:route|viewing|watch|public|free|ticketed|festival|departs|leaves|starts|begins)\b/i.test(venue) || venue.includes(";")) {
      lines.push(asEndSentence(venue));
    } else if (/\b(?:blvd|boulevard|ave|avenue|road|street|hwy|highway|waterways?|river|bay|canals?|sound)\b/i.test(venue) && !/\b(?:park|marina|hall|center|plaza|dock|pier|hotel|resort|club|camp)\b/i.test(venue)) {
      lines.push(asEndSentence(`Along ${venue}`));
    } else {
      lines.push(asEndSentence(`At ${venue}`));
    }
  }
  return lines;
}

const OVERLAP_STOP = new Set(["the", "a", "an", "and", "or", "in", "on", "at", "of", "for", "to", "from", "with", "by", "is", "are", "free", "entry", "annual", "2026", "2027"]);
function repeatsLead(clause, lead) {
  const words = (s) => (String(s || "").toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !OVERLAP_STOP.has(w) && !/^\d+(?:st|nd|rd|th)$/.test(w));
  const cw = words(clause);
  if (!cw.length) return true;
  const lw = new Set(words(lead));
  const matched = cw.filter((w) => lw.has(w)).length;
  return matched / cw.length >= 0.7;
}

// Build a full, complete-sentence event meta description (<=155 chars) from the
// row's own verified facts: answer-first date/time/Free, followed by the hook
// sentence (or its clean semicolon clause) or verified route/viewing/venue/price
// facts when the full hook would overflow and get dropped.
export function eventSeoDescription(e, { datedFacts, hook, max = 155 } = {}) {
  if (e?.visitAnswer?.description?.length <= max && !ticketsUnavailable(e)) return e.visitAnswer.description;
  const lead = String(datedFacts || "").replace(/\s+/g, " ").trim();
  if (!lead) return fitSnippet(hook || "", max);
  const cleanHook = dedupeHookPrefix(hook, e);
  const sentences = splitRealSentences(cleanHook).map(asEndSentence).filter(Boolean);
  const whereLines = verifiedWhereLines(e, lead);
  const parkingFirst = splitRealSentences(e?.parking_tip || "").map(asEndSentence)[0] || "";
  const rawPrice = typeof e?.christmas_price_line === "string" ? e.christmas_price_line.trim() : "";
  const priceNote = rawPrice && !/free|not announced|not stated|unannounced|varies/i.test(rawPrice)
    ? asEndSentence(rawPrice[0].toUpperCase() + rawPrice.slice(1)) : "";

  let out = lead;
  const tryAdd = (part) => {
    if (!part) return false;
    const low = out.toLowerCase();
    if (/^free\.?$/i.test(part.trim()) && /\bfree\b/.test(low)) return false;
    const key = part.toLowerCase().replace(/^(?:at|in|along|route:)\s+/i, "").slice(0, 24);
    if (key.length >= 10 && low.includes(key)) return false;
    const next = `${out} ${part}`;
    if (next.length <= max) { out = next; return true; }
    return false;
  };
  const tryAddWhere = () => whereLines.some((line) => tryAdd(line));

  if (sentences[0]) {
    if (tryAdd(sentences[0])) {
      tryAdd(sentences[1]);
    } else {
      // First sentence did not fit whole: try its first semicolon clause, else
      // the verified viewing/route/venue + any short follow-up sentence or parking.
      const semiIdx = sentences[0].indexOf("; ");
      const semiClause = semiIdx >= 22 ? asEndSentence(sentences[0].slice(0, semiIdx)) : "";
      if (semiClause && !repeatsLead(semiClause, lead) && tryAdd(semiClause)) {
        tryAdd(sentences[1]) || tryAdd(sentences[2]);
      } else {
        const addedWhere = tryAddWhere();
        if (addedWhere) {
          tryAdd(sentences[1]) || tryAdd(sentences[2]) || tryAdd(parkingFirst) || tryAdd(priceNote);
        } else {
          // Try a shorter follow-up sentence from the hook first.
          const addedFollow = tryAdd(sentences[1]) || tryAdd(sentences[2]);
          if (!addedFollow) {
            // Try a clean comma clause of s1 only if it adds new facts (not just repeating the event name).
            const room = max - out.length - 2;
            if (room >= 28) {
              const slice = sentences[0].slice(0, room + 1);
              const comma = slice.lastIndexOf(", ");
              if (comma >= 24) {
                const clause = slice.slice(0, comma).replace(DANGLING_WORD, "").trim();
                if (clause.length >= 24 && !repeatsLead(clause, lead)) tryAdd(asEndSentence(clause));
              }
            }
          }
          tryAdd(parkingFirst) || tryAdd(priceNote);
        }
      }
    }
  } else {
    tryAddWhere();
    tryAdd(parkingFirst) || tryAdd(priceNote);
  }

  // If still short and we never fit any detail, append verified venue/price/parking.
  if (out === lead) {
    tryAddWhere();
    tryAdd(parkingFirst) || tryAdd(priceNote);
  }
  return fitSnippet(out, max);
}

// A description cut to what Google shows (about 155 characters) at a real
// sentence end (never mid-abbreviation like "St.") when one sits past the
// halfway mark, else at a whole word with dangling stop words trimmed.
export function fitSnippet(text, max = 155) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max + 1);
  const stop = lastRealSentenceStop(head, Math.floor(max / 2));
  if (stop >= Math.floor(max / 2)) return head.slice(0, stop + 1);
  const space = head.lastIndexOf(" ");
  let cut = (space > 0 ? head.slice(0, space) : t.slice(0, max)).replace(/[\s,;:&(]+$/, "");
  for (let i = 0; i < 3 && DANGLING_WORD.test(cut); i++) {
    cut = cut.replace(DANGLING_WORD, "").replace(/[\s,;:&(]+$/, "");
  }
  return cut;
}

// Dated partner listings can have dozens of showtimes at the same venue.
// Keep the local start in the browser tab even if a long venue will not fit.
export function providerDocumentTitle(e) {
  const place = [e.venue, e.city].filter(Boolean).join(", ");
  const date = shortDate(e.date);
  const full = place ? e.name + " at " + place : e.name;
  if (!date) return full + " · Wayfind Events";
  const time = eventSeoTime(e.time);
  const start = [date + ", " + e.date.slice(0, 4), time].filter(Boolean).join(" ");
  const local = e.city ? e.name + " in " + e.city : e.name;
  return fitSeoTitle([full, local, e.name].map(label => label + " · " + start));
}
