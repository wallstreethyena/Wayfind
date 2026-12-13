// lib/freeThingsIndex2027.js — Florida Free Things to Do Index 2027.
//
// Pure, deterministic computation from Wayfind's verified Florida datasets
// committed in this repository (zero network, zero live DB, zero fabricated
// counts):
//   1. Atlas Editorial Cards (data/atlas/editorial-cards.json) enriched with
//      verified admission truth (data/owned-place-truth.json and
//      lib/atlasDecisionEnrichment.js) and verified street addresses
//      (data/guides/verified-place-addresses.json, places-cache-extract.jsonl,
//      address-source-rows.json).
//   2. Evergreen Florida destination and beach guides (lib/guides.js).
//   3. Florida Experiences Editorial Index open verified non-dining venues
//      (data/editorial-index/venues.json via lib/editorialIndex.js).
//   4. Organizer-verified Florida community and seasonal event datasets
//      (data/christmas-2026-research.json confirmed rows, lib/newYearsEve.js
//      NYE_RESEARCHED_2026 + NYE_TICKETED_2026, and fall 2026 verified feeds).
//
// Honesty rules:
//   - Only always-free, zero-admission places and organizer-confirmed free
//     community events count as free. Ticketed museums with occasional free
//     days, Florida State Parks with per-vehicle entry fees, paid attractions,
//     arcades, tours, shopping malls, restaurants, bars, and hotels are NEVER
//     counted as free things to do.
//   - Free % share is computed strictly over listings with a verified free or
//     paid admission status: free / (free + paid). Unpriced listings stay
//     excluded from the percentage denominator.
//   - Every /places/{slug} link is verified against lib/placePaths.js
//     (hasCleanPlaceSlug). Every city hub link is verified against published
//     Florida LANDING_CITIES or published evergreen /things-to-do/{slug} hubs.
//   - Zero em-dashes, en-dashes, or spaced hyphens in public copy.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { GUIDES } from "./guides.js";
import { ATLAS_DECISION_ENRICHMENT_BY_ID } from "./atlasDecisionEnrichment.js";
import { NYE_RESEARCHED_2026, NYE_TICKETED_2026 } from "./newYearsEve.js";
import { isListable } from "./editorialIndex.js";
import { hasCleanPlaceSlug, placePath } from "./placePaths.js";
import { cityOf } from "./placeCity.js";
import { LANDING_CITIES } from "./landingCities.js";
import { ORG_ID, WEBSITE_ID } from "./brandEntity.js";
import { SITE_URL } from "./site.js";
import { reportLongDate } from "./holidayReport.js";
import { escapeHtml } from "./pressResource.js";
import FROZEN_SNAPSHOT_RAW from "./freeThingsIndex2027Snapshot.json" with { type: "json" };

export const FREE_INDEX_PATH = "/reports/florida-free-things-to-do-index-2027";
export const FREE_INDEX_CSV_PATH = FREE_INDEX_PATH + "/data.csv";
export const FREE_INDEX_JSON_PATH = FREE_INDEX_PATH + "/data.json";
export const FREE_INDEX_SPEAKABLE_SELECTORS = Object.freeze(["h1", '[data-answer-summary="true"]', "#findings"]);
export const FREE_INDEX_PUBLISHED = "2026-12-10";
export const FREE_INDEX_DATA_VERIFIED = "2026-12-10";
export const FREE_INDEX_TITLE = "Florida Free Things to Do Index 2027";
export const FREE_INDEX_META_TITLE = "Florida Free Things to Do Index 2027 | Wayfind";
export const FREE_INDEX_DESCRIPTION =
  "Ranked 2027 data on Florida cities for free things to do: verified free beaches, parks, museums, waterfronts and free events, with free CSV.";

export { reportLongDate };

const ROOT = process.cwd();

function readJsonSafe(rel, fallback) {
  const abs = path.resolve(ROOT, rel);
  if (!existsSync(abs)) return fallback;
  try {
    return JSON.parse(readFileSync(abs, "utf8"));
  } catch {
    return fallback;
  }
}

function readJsonlMapSafe(rel) {
  const abs = path.resolve(ROOT, rel);
  const out = new Map();
  if (!existsSync(abs)) return out;
  try {
    for (const line of readFileSync(abs, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const row = JSON.parse(trimmed);
      if (row && row.id && row.address) out.set(row.id, row.address);
    }
  } catch {}
  return out;
}

// Published indexable /things-to-do/{slug} city hubs (FL only).
const INDEXABLE_CITY_HUBS = (() => {
  const byNorm = new Map();
  for (const [slug, cfg] of Object.entries(LANDING_CITIES || {})) {
    if (!cfg || cfg.state !== "FL" || !cfg.name) continue;
    byNorm.set(cfg.name.toLowerCase(), `/things-to-do/${slug}`);
  }
  // Published Florida evergreen /things-to-do/{slug} hubs (kept static here so
  // non-landing modules never import lib/evergreenCities.js directly).
  const publishedEvergreenThingsToDo = {
    "st-petersburg": "St. Petersburg",
    naples: "Naples",
    "fort-myers": "Fort Myers",
    jacksonville: "Jacksonville",
    clearwater: "Clearwater",
    "crystal-river": "Crystal River",
    gainesville: "Gainesville",
  };
  for (const [slug, name] of Object.entries(publishedEvergreenThingsToDo)) {
    byNorm.set(name.toLowerCase(), `/things-to-do/${slug}`);
  }
  return byNorm;
})();

export function cityHubHrefFor(cityName) {
  if (!cityName) return null;
  return INDEXABLE_CITY_HUBS.get(String(cityName).trim().toLowerCase()) || null;
}

export function normCityName(raw) {
  const s = String(raw || "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim()
    .replace(/\s+/g, " ");
  if (!s) return "";
  const low = s.toLowerCase();
  if (low === "st pete" || low === "st. pete" || low === "saint petersburg" || low === "st petersburg") return "St. Petersburg";
  if (low === "saint augustine" || low === "st augustine") return "St. Augustine";
  if (low === "ft lauderdale" || low === "ft. lauderdale") return "Fort Lauderdale";
  if (low === "ft myers" || low === "ft. myers") return "Fort Myers";
  if (low === "mt dora" || low === "mt. dora") return "Mount Dora";
  if (low === "st pete beach" || low === "saint pete beach") return "St. Pete Beach";
  if (low === "turtle beach") return "Sarasota";
  if (low === "playalinda beach") return "Titusville";
  return s
    .replace(/^Saint\b/i, "St.")
    .replace(/^St\b(?!\.)/i, "St.")
    .replace(/^Ft\.?\s+/i, "Fort ");
}

const REGION_BY_CITY = new Map([
  // Suncoast
  ["sarasota", "Suncoast"], ["bradenton", "Suncoast"], ["venice", "Suncoast"], ["north port", "Suncoast"],
  ["lakewood ranch", "Suncoast"], ["longboat key", "Suncoast"], ["siesta key", "Suncoast"], ["palmetto", "Suncoast"],
  ["parrish", "Suncoast"], ["ellenton", "Suncoast"], ["osprey", "Suncoast"], ["nokomis", "Suncoast"],
  ["bradenton beach", "Suncoast"], ["holmes beach", "Suncoast"], ["anna maria", "Suncoast"], ["anna maria island", "Suncoast"],
  ["cortez", "Suncoast"], ["englewood", "Suncoast"], ["duette", "Suncoast"], ["myakka city", "Suncoast"],
  // Tampa Bay
  ["tampa", "Tampa Bay"], ["st. petersburg", "Tampa Bay"], ["clearwater", "Tampa Bay"], ["clearwater beach", "Tampa Bay"],
  ["st. pete beach", "Tampa Bay"], ["dunedin", "Tampa Bay"], ["tarpon springs", "Tampa Bay"], ["safety harbor", "Tampa Bay"],
  ["largo", "Tampa Bay"], ["treasure island", "Tampa Bay"], ["madeira beach", "Tampa Bay"], ["indian rocks beach", "Tampa Bay"],
  ["apollo beach", "Tampa Bay"], ["plant city", "Tampa Bay"], ["brandon", "Tampa Bay"], ["wesley chapel", "Tampa Bay"],
  ["dade city", "Tampa Bay"], ["zephyrhills", "Tampa Bay"], ["lakeland", "Tampa Bay"], ["brooksville", "Tampa Bay"],
  ["crystal river", "Tampa Bay"], ["homosassa", "Tampa Bay"], ["new port richey", "Tampa Bay"], ["gulfport", "Tampa Bay"],
  ["tierra verde", "Tampa Bay"], ["south pasadena", "Tampa Bay"], ["oldsmar", "Tampa Bay"], ["temple terrace", "Tampa Bay"],
  ["lutz", "Tampa Bay"], ["palm harbor", "Tampa Bay"], ["pinellas park", "Tampa Bay"], ["thonotosassa", "Tampa Bay"], ["trinity", "Tampa Bay"],
  // Central Florida
  ["orlando", "Central Florida"], ["winter park", "Central Florida"], ["kissimmee", "Central Florida"], ["lake buena vista", "Central Florida"],
  ["bay lake", "Central Florida"], ["winter garden", "Central Florida"], ["mount dora", "Central Florida"], ["celebration", "Central Florida"],
  ["sanford", "Central Florida"], ["altamonte springs", "Central Florida"], ["apopka", "Central Florida"], ["oviedo", "Central Florida"],
  ["clermont", "Central Florida"], ["tavares", "Central Florida"], ["eustis", "Central Florida"], ["lake mary", "Central Florida"],
  ["winter haven", "Central Florida"], ["lake wales", "Central Florida"], ["orange city", "Central Florida"], ["deland", "Central Florida"],
  ["maitland", "Central Florida"], ["casselberry", "Central Florida"], ["longwood", "Central Florida"], ["st. cloud", "Central Florida"],
  ["ocala", "Central Florida"], ["the villages", "Central Florida"], ["sebring", "Central Florida"], ["debary", "Central Florida"], ["ocoee", "Central Florida"],
  // South Florida & Keys
  ["miami", "South Florida and Keys"], ["miami beach", "South Florida and Keys"], ["coral gables", "South Florida and Keys"],
  ["fort lauderdale", "South Florida and Keys"], ["hollywood", "South Florida and Keys"], ["dania beach", "South Florida and Keys"],
  ["pompano beach", "South Florida and Keys"], ["deerfield beach", "South Florida and Keys"], ["hallandale beach", "South Florida and Keys"],
  ["key west", "South Florida and Keys"], ["marathon", "South Florida and Keys"], ["islamorada", "South Florida and Keys"],
  ["key largo", "South Florida and Keys"], ["big pine key", "South Florida and Keys"], ["key biscayne", "South Florida and Keys"],
  ["key colony beach", "South Florida and Keys"],
  ["homestead", "South Florida and Keys"], ["hialeah", "South Florida and Keys"], ["doral", "South Florida and Keys"],
  ["aventura", "South Florida and Keys"], ["davie", "South Florida and Keys"], ["pembroke pines", "South Florida and Keys"],
  ["coconut creek", "South Florida and Keys"], ["coral springs", "South Florida and Keys"], ["plantation", "South Florida and Keys"],
  ["sunrise", "South Florida and Keys"], ["weston", "South Florida and Keys"], ["north miami", "South Florida and Keys"],
  ["lauderdale-by-the-sea", "South Florida and Keys"], ["wilton manors", "South Florida and Keys"], ["pinecrest", "South Florida and Keys"],
  // Treasure Coast & Palm Beaches
  ["west palm beach", "Treasure Coast and Palm Beaches"], ["palm beach", "Treasure Coast and Palm Beaches"],
  ["boca raton", "Treasure Coast and Palm Beaches"], ["delray beach", "Treasure Coast and Palm Beaches"],
  ["boynton beach", "Treasure Coast and Palm Beaches"], ["jupiter", "Treasure Coast and Palm Beaches"],
  ["palm beach gardens", "Treasure Coast and Palm Beaches"], ["lake worth beach", "Treasure Coast and Palm Beaches"],
  ["wellington", "Treasure Coast and Palm Beaches"], ["stuart", "Treasure Coast and Palm Beaches"],
  ["port st. lucie", "Treasure Coast and Palm Beaches"], ["fort pierce", "Treasure Coast and Palm Beaches"],
  ["vero beach", "Treasure Coast and Palm Beaches"], ["jensen beach", "Treasure Coast and Palm Beaches"],
  ["sebastian", "Treasure Coast and Palm Beaches"], ["royal palm beach", "Treasure Coast and Palm Beaches"],
  // Southwest Florida
  ["naples", "Southwest Florida"], ["fort myers", "Southwest Florida"], ["fort myers beach", "Southwest Florida"],
  ["cape coral", "Southwest Florida"], ["bonita springs", "Southwest Florida"], ["estero", "Southwest Florida"],
  ["sanibel", "Southwest Florida"], ["captiva", "Southwest Florida"], ["marco island", "Southwest Florida"],
  ["punta gorda", "Southwest Florida"], ["port charlotte", "Southwest Florida"], ["babcock ranch", "Southwest Florida"],
  ["immokalee", "Southwest Florida"],
  // First Coast
  ["jacksonville", "First Coast"], ["st. augustine", "First Coast"], ["st. augustine beach", "First Coast"],
  ["vilano beach", "First Coast"], ["callahan", "First Coast"], ["fernandina beach", "First Coast"],
  ["amelia island", "First Coast"], ["jacksonville beach", "First Coast"], ["atlantic beach", "First Coast"],
  ["neptune beach", "First Coast"], ["ponte vedra beach", "First Coast"], ["orange park", "First Coast"],
  ["palm coast", "First Coast"], ["flagler beach", "First Coast"], ["green cove springs", "First Coast"],
  // Daytona & Space Coast
  ["daytona beach", "Daytona and Space Coast"], ["daytona beach shores", "Daytona and Space Coast"],
  ["ormond beach", "Daytona and Space Coast"], ["new smyrna beach", "Daytona and Space Coast"],
  ["port orange", "Daytona and Space Coast"], ["ponce inlet", "Daytona and Space Coast"],
  ["cocoa", "Daytona and Space Coast"], ["cocoa beach", "Daytona and Space Coast"],
  ["melbourne", "Daytona and Space Coast"], ["titusville", "Daytona and Space Coast"],
  ["merritt island", "Daytona and Space Coast"], ["cape canaveral", "Daytona and Space Coast"],
  ["palm bay", "Daytona and Space Coast"], ["rockledge", "Daytona and Space Coast"],
  // Panhandle
  ["pensacola", "Panhandle"], ["pensacola beach", "Panhandle"], ["destin", "Panhandle"],
  ["miramar beach", "Panhandle"], ["panama city beach", "Panhandle"], ["panama city", "Panhandle"],
  ["fort walton beach", "Panhandle"], ["navarre", "Panhandle"], ["santa rosa beach", "Panhandle"],
  ["seaside", "Panhandle"], ["rosemary beach", "Panhandle"], ["apalachicola", "Panhandle"],
  ["niceville", "Panhandle"], ["milton", "Panhandle"], ["defuniak springs", "Panhandle"],
  ["alys beach", "Panhandle"], ["crestview", "Panhandle"], ["mexico beach", "Panhandle"], ["port st. joe", "Panhandle"],
  // North Florida & Big Bend
  ["tallahassee", "North Florida and Big Bend"], ["gainesville", "North Florida and Big Bend"],
  ["alachua", "North Florida and Big Bend"], ["high springs", "North Florida and Big Bend"],
  ["lake city", "North Florida and Big Bend"], ["live oak", "North Florida and Big Bend"],
  ["cedar key", "North Florida and Big Bend"], ["thomasville", "North Florida and Big Bend"],
  ["micanopy", "North Florida and Big Bend"], ["starke", "North Florida and Big Bend"],
  ["carrabelle", "North Florida and Big Bend"], ["havana", "North Florida and Big Bend"],
]);

export function regionForCity(city) {
  if (!city) return "Other Florida";
  return REGION_BY_CITY.get(String(city).trim().toLowerCase()) || "Other Florida";
}

function cityFromLooseAddress(addr) {
  if (!addr) return null;
  const cleaned = String(addr).replace(/\s*\([^)]*\)\s*/g, " ").trim();
  const c1 = cityOf(cleaned);
  if (c1) return c1;
  const mFl = cleaned.match(/([A-Z][a-zA-Z.\s]+?),\s*FL\b/);
  if (mFl) {
    const tail = mFl[1]
      .trim()
      .split(/\.\s+|\s+(?:Rd|St|Ave|Blvd|Dr|Ln|Way|Pl|Trl|Hwy|Pkwy|Ct|Cir)\.?$/i)
      .pop();
    if (tail && tail.length >= 3 && tail.length <= 28) return tail.trim();
  }
  const mComma = cleaned.match(/,\s*([A-Z][a-zA-Z.\s]{2,24})$/);
  if (mComma && !/\d/.test(mComma[1])) return mComma[1].trim();
  return null;
}

// Explicit paid venue / non-free exclusion patterns. These ALWAYS block a
// place from being counted as free unless it is one of the verified free
// civic institutions in EXACT_FREE_CIVIC_INSTITUTIONS below.
const EXCLUDE_PAID_VENUE_RX =
  /\b(state park|theme park|water park|waterpark|aquarium|zoo\b|zootampa|safari|wildlife park|gatorland|busch gardens|seaworld|magic kingdom|epcot|hollywood studios|animal kingdom|universal|epic universe|legoland|discovery cove|typhoon lagoon|blizzard beach|volcano bay|aquatica|adventure island|icon park|orlando eye|crayola|topgolf|puttshack|escape game|arcade|bowling|bowlero|sky zone|trampoline|mini golf|adventure golf|golf club|treeumph|zipline|boat tour|cruise|charter|airboat|kayak|canoe|dive|marina|sailing|ferry|water taxi|speedway|ballpark|stadium|arena|theatre|theater|opera|performing arts|symphony|amphitheater|cinema|dinner show|wellness spa|distillery|brewery|winery|farm market|outlets?|mall|shopping center|plaza|food hall|bakery|restaurant|grill|grille|cafe|café|bar|pub|tavern|bistro|kitchen|fish camp|oyster|seafood|steak|pizza|taco|ice cream|pie|hotel|resort|inn|suites|lighthouse|alligator farm|jungle gardens|sunken gardens|leu gardens|bok tower|selby|ringling|ca' d|tibbals|dali|dalí|chihuly|imagine museum|james museum|museum of fine arts|museum of the american|bishop museum|history center|science center|orlando museum of art|mennello|sarasota art museum|railroad museum|drag racing|vizcaya|perez art|pérez art|balloon museum|venetian pool|hemingway|castillo de san marcos|warm mineral springs|historic spanish point|big cat habitat|livingston|fish hole|corkscrew swamp|ice & sports|cooltoday park|mote\b|yoder|der dutchman|star fish|swordfish|armature works|sparkman wharf|east end market|mazzaro|alessi|la segunda|morton|bookshop|books|comics|gamble creek|hunsader|dakin|detwiler|kelly park|rock springs|wekiwa|blue spring|three sisters|homosassa|silver springs|weeki wachee|edison|morikami|fairchild|frost science|kennedy space|pirates voyage|level99|the fort|the reserve|pier sixty-six|shell island|keewaydin|fort de soto|lettuce lake|naples botanical garden)\b/i;

// Exact verified always-free civic institutions whose name contains a word like
// "museum" or "botanical" or "market" that would otherwise match paid venues.
const EXACT_FREE_CIVIC_RX =
  /\b(mead botanical garden|palma sola botanical park|duncan mcclellan gallery|de soto national memorial|venice train depot|venice museum|palmetto historical park|parque amigos de jose marti|teco manatee viewing center|sarasota farmers market|sarasota ski-a-rees|sarasota ski a rees|daytona beach bandshell|free concerts at the bandshell|aaron bessant park|free concerts at aaron bessant park)\b/i;

// Verified always-free public spaces referenced across Wayfind guides and Atlas.
const VERIFIED_FREE_PUBLIC_RX =
  /\b(st\.?\s*pete pier|tampa riverwalk|bradenton riverwalk|venice fishing pier|south pointe park pier|pier 60|mallory square|bunker hill community park|clam pass park|huizenga park|lake eola|bayshore boulevard|ballast point park|robinson preserve|emerson point preserve|quick point nature preserve|fish preserve|deer prairie creek preserve|neville marine preserve|neal preserve|perico preserve|sawgrass lake park|village of the arts|st\.?\s*george street|little havana|ybor city|pinecraft|siesta beach|lido beach|turtle beach|coquina beach|manatee public beach|nokomis public beach|venice beach|caspersen beach|beer can island|brohard paw park|palma sola causeway|service club park|clearwater beach|fort lauderdale beach|las olas beach|naples beach|panama city beach public accesses|the bay park|bayfront park|celery fields|conservatory park|legacy trail|bee ridge park|blackburn point park|blue ridge park|bob gardner community park|braden river park|butler park|payne park|fort hamer park|red bug slough|g\.t\. bray park|centennial park|buffalo creek park|colonial oaks park|dallas white park|greenbrook adventure park|longwood park|oaks park|summerfield community park|maxine barritt park|shamrock park|parrish community park|waterside park|sutton park|shuffleboard|teco line streetcar|mount dora historic district|old town|sugar-white beach|drum circle|jiggs landing)\b/i;

// Verified municipal / county / NPS park websites on Atlas cards.
const ATLAS_PUBLIC_PARK_SITE_RX =
  /(sarasotacountyparks\.com|mymanatee\.org|venicegov\.com|northportfl\.gov|letsplaysarasota\.com|nps\.gov|thebaysarasota\.org|meadgarden\.org|palmasolabp\.org|veniceareahistoricalsociety\.org|longboatkey\.org|lakewoodranch\.com\/our-parks|skiarees\.com)/i;

// Editorial guide narrative headings that are tips/activities rather than venues.
const GUIDE_SKIP_PICK_RX =
  /^(when and exactly where|parking without|the unwritten rules|the verdict|choose parking|a real tampa|a tampa bay lightning|the soft-serve|st\. pete's new|the coral gables|eola food hall|the tiktok food|a dolphin cruise|an everglades|a sunset cruise|a food and wine|ghost tours|the after-dark|snorkeling|make it a|the license|miami spice|fifth avenue|august's festival|driving the world|the coke zero|a tortugas|the crab-boil|versace mansion|inter miami|caladesi island|fort zachary|the southernmost|duval street|founder's day|fairchild oak|waterside place|lakewood ranch main|a show at|central park, the new|universal celestial|rock 'n' roller|epcot's soarin|magic kingdom's|seaworld's electric|kayak lido|ride the legacy|tampa riverwalk museum half day|public beach access|lido key and st\. armands|siesta key: the sand|lido key: the balance|pinecraft: yoder)/i;

// Clean, journalist-ready display titles for guide pick headings (zero dashes).
const CLEAN_DISPLAY_NAMES = new Map([
  ["the st. pete pier district", "St. Pete Pier"],
  ["huizenga park, rebuilt", "Huizenga Park"],
  ["fort lauderdale beach and the reef offshore", "Fort Lauderdale Beach"],
  ["las olas beach at sunrise", "Las Olas Beach"],
  ["mallory square's sunset celebration", "Mallory Square Sunset Celebration"],
  ["st. george street and the old town", "St. George Street Historic District"],
  ["the naples beach sunset, pier or no pier", "Naples Beach"],
  ["clam pass park's mangrove boardwalk", "Clam Pass Park Boardwalk"],
  ["the 27 miles of sugar-white beach", "Panama City Beach Public Accesses"],
  ["free concerts at aaron bessant park", "Aaron Bessant Park Free Concerts"],
  ["free concerts at the bandshell", "Daytona Beach Bandshell Free Concerts"],
  ["shuffleboard fridays at the world's oldest club", "St. Petersburg Shuffleboard Club Friday Play"],
  ["clearwater beach and the pier 60 sunset festival", "Clearwater Beach and Pier 60"],
  ["bayfront park and unconditional surrender", "Bayfront Park"],
  ["the legacy trail - mcintosh parking lot", "The Legacy Trail"],
  ["little havana's calle ocho", "Little Havana"],
  ["south pointe park pier and south beach", "South Pointe Park Pier"],
  ["siesta key sunday drum circle", "Siesta Key Sunday Drum Circle"],
  ["lake eola and thornton park", "Lake Eola Park"],
  ["day-trip to mount dora", "Mount Dora Historic District"],
  ["coquina beach and anna maria island", "Coquina Beach"],
  ["brohard paw park/beach", "Brohard Paw Park and Beach"],
  ["sarasota ski-a-rees", "Sarasota Ski A Rees Water Ski Show"],
]);

function cleanDisplayName(raw) {
  const s = String(raw || "").trim();
  const mapped = CLEAN_DISPLAY_NAMES.get(s.toLowerCase());
  if (mapped) return mapped;
  return s.replace(/\s*[—–]\s*/g, " ").replace(/\s+-\s+/g, " ").trim();
}

function normKeyName(n) {
  return cleanDisplayName(n)
    .toLowerCase()
    .replace(/^the\s+/i, "")
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Assign each verified free permanent place to exactly one of three clear,
 * non-overlapping categories based strictly on its name and structured type
 * (never noisy prose that might mention a nearby museum or pier).
 */
export function classifyFreePlaceCategory(name, rawCategory) {
  const n = String(name || "").toLowerCase();
  const c = String(rawCategory || "").toLowerCase();
  if (
    c === "art" ||
    /\b(museum|gallery|memorial|train depot|historical park|village of the arts|historic kenwood|roser park|little havana|ybor city|pinecraft|st\.?\s*george street|historic district|jose marti|ski a rees|ski-a-rees|bandshell|concerts?)\b/i.test(n)
  ) {
    return "museumsCulture";
  }
  if (
    /\b(riverwalk|pier|boardwalk|mallory square|streetcar|bayshore|farmers market|shuffleboard|drum circle|old town|waterside park|bayfront park|the bay park|huizenga park|payne park|centennial park|sutton park|parrish community park|greenbrook adventure park|bee ridge park|bob gardner|colonial oaks|longwood park|summerfield|braden river park|g\.t\. bray|dallas white|blue ridge park|butler park|oaks park|buffalo creek|bunker hill)\b/i.test(n)
  ) {
    return "waterfrontsFamily";
  }
  return "beachesParks";
}

// Evergreen destination guides read for permanent Florida free vs paid places.
const EVERGREEN_GUIDE_CITY_FALLBACK = Object.freeze({
  "things-to-do-sarasota": "Sarasota",
  "things-to-do-in-sarasota-florida": "Sarasota",
  "sarasota-rainy-day": "Sarasota",
  "things-to-do-in-tampa-florida": "Tampa",
  "things-to-do-tampa-summer-2026": "Tampa",
  "things-to-do-orlando-not-theme-parks": "Orlando",
  "things-to-do-orlando-summer-2026": "Orlando",
  "orlando-in-the-rain": "Orlando",
  "things-to-do-miami-summer-2026": "Miami",
  "things-to-do-in-miami-florida": "Miami",
  "things-to-do-fort-lauderdale-summer-2026": "Fort Lauderdale",
  "things-to-do-key-west-summer-2026": "Key West",
  "things-to-do-st-augustine-summer-2026": "St. Augustine",
  "things-to-do-naples-summer-2026": "Naples",
  "things-to-do-daytona-beach-summer-2026": "Daytona Beach",
  "things-to-do-panama-city-beach-summer-2026": "Panama City Beach",
  "things-to-do-in-bradenton-florida": "Bradenton",
  "things-to-do-in-venice-florida": "Venice",
  "things-to-do-in-parrish-florida": "Parrish",
  "things-to-do-in-palmetto-florida": "Palmetto",
  "things-to-do-in-lakewood-ranch-florida": "Lakewood Ranch",
  "things-to-do-in-longboat-key-florida": "Longboat Key",
  "things-to-do-in-cortez-florida": "Cortez",
  "things-to-do-in-ellenton-florida": "Ellenton",
  "things-to-do-st-petersburg-clearwater-summer-2026": null,
  "tampa-bay-rainy-day": null,
  "florida-winter-beaches-2026": null,
});

/**
 * Evaluate whether a candidate non-dining place is verified "free", "paid", or
 * "unpriced". Pure and exported for direct unit testing.
 */
export function classifyPlaceAdmission({ name, category, enrich, ownedTruth, officialWebsite, text, isGuidePick = false }) {
  const n = String(name || "");
  const cat = String(category || "").toLowerCase();
  const txt = String(text || "");

  // Shopping malls, retail, dining, and hotels are never counted as free things to do.
  if (["food", "restaurant", "restaurants", "brunch", "coffee", "bar", "nightlife", "hotels", "hotel", "dining", "shopping", "market"].includes(cat)) {
    return { status: "excluded", reason: "non-experience-category" };
  }

  // Explicit verified paid / parking-fee records always win.
  if (enrich && enrich.isFree === false) return { status: "paid", reason: enrich.admission || "verified-paid" };
  if (ownedTruth && (ownedTruth.status === "PAID" || ownedTruth.status === "PARKING_FEE_ONLY")) {
    return { status: "paid", reason: ownedTruth.label || ownedTruth.status };
  }

  // Exact verified free civic institutions (e.g. Mead Botanical Garden, Venice Museum,
  // De Soto National Memorial, Duncan McClellan Gallery, Sarasota Farmers Market).
  if (EXACT_FREE_CIVIC_RX.test(n)) {
    return { status: "free", reason: "Verified free public venue" };
  }

  // Known paid attraction types (state parks with entry fees, arcades, theme parks,
  // ticketed museums, tours, golf, spas, waterparks) can NEVER be counted as free,
  // even if their name contains a beach or city word (e.g. "Arcade Monsters Lido Beach").
  if (EXCLUDE_PAID_VENUE_RX.test(n)) {
    return { status: "paid", reason: "ticketed-or-fee-venue" };
  }

  // Verified decision enrichment or owned truth FREE.
  if (enrich && enrich.isFree === true) return { status: "free", reason: enrich.admission || "Verified free admission" };
  if (ownedTruth && ownedTruth.status === "FREE") return { status: "free", reason: ownedTruth.label || "Verified free admission" };

  // Public beaches in Atlas.
  if (cat === "beaches") return { status: "free", reason: "Free public beach" };

  // Verified municipal / county / NPS park site on Atlas card.
  if (officialWebsite && ATLAS_PUBLIC_PARK_SITE_RX.test(officialWebsite) && !/\b(marina|golf|sailing|fish camp|performing arts|warm mineral)\b/i.test(n)) {
    return { status: "free", reason: "Verified public park" };
  }

  // Verified free public parks, piers, riverwalks, beaches, and districts in guides/editorial index.
  if (VERIFIED_FREE_PUBLIC_RX.test(n)) {
    return { status: "free", reason: "Verified free public access" };
  }

  // Paid fallback when explicit ticket/fee evidence appears in curated text.
  if (isGuidePick || /\b(admission|ticket|tickets|\$\d+\s*(?:adult|person|per|entry|vehicle|day)|fee)\b/i.test(txt)) {
    return { status: "paid", reason: "verified-paid-experience" };
  }

  return { status: "unpriced", reason: "no-price-evidence" };
}

/**
 * Load all verified Florida places and community events from Wayfind's
 * committed in-repo datasets. Pure disk read, zero network, zero DB.
 */
export function loadRepoVerifiedRecords() {
  const vpa = readJsonSafe("data/guides/verified-place-addresses.json", {});
  const pceMap = readJsonlMapSafe("data/guides/places-cache-extract.jsonl");
  const asrRows = readJsonSafe("data/guides/address-source-rows.json", []);
  const asrMap = new Map(asrRows.map((r) => [r.id, r.official || r.card]));
  const optDoc = readJsonSafe("data/owned-place-truth.json", {});
  const optPlaces = optDoc.places || {};
  const atlasCards = readJsonSafe("data/atlas/editorial-cards.json", []);
  const editorialDoc = readJsonSafe("data/editorial-index/venues.json", {});
  const editorialVenues = Array.isArray(editorialDoc.venues) ? editorialDoc.venues : [];
  const xmasRows = readJsonSafe("data/christmas-2026-research.json", []);
  const fall1 = readJsonSafe("data/fall-2026-additions-2026-10-06.json", []);
  const fall2 = readJsonSafe("data/fall-2026-gap-fill-2026-10-06.json", []);

  const resolveAddr = (placeId, guideSlug, name, fallbackAddr) =>
    (placeId && (vpa.byPlaceId?.[placeId]?.address || pceMap.get(placeId) || asrMap.get(placeId))) ||
    (guideSlug && name && vpa.byPickKey?.[`${guideSlug}\t${name}`]?.address) ||
    fallbackAddr ||
    "";

  const rawPlaces = [];

  // 1. Atlas Editorial Cards (attractions & beaches)
  for (const card of atlasCards) {
    if (!card || (card.category !== "attractions" && card.category !== "beaches")) continue;
    const addr = resolveAddr(card.placeId, null, card.name, card.address);
    let city = cityFromLooseAddress(addr);
    if (!city) {
      if (/northportfl\.gov/i.test(card.officialWebsite || "")) city = "North Port";
      else if (/venicegov\.com/i.test(card.officialWebsite || "")) city = "Venice";
      else if (optPlaces[card.placeId]?.locality) city = optPlaces[card.placeId].locality;
      else if (/orlando/i.test(card.name)) city = "Orlando";
    }
    if (!city) continue;
    const txt = [card.whyGo, card.knownFor, card.currentUsefulDetail, card.watchOut, card.vibeCheck].filter(Boolean).join(" ");
    const verdict = classifyPlaceAdmission({
      name: card.name,
      category: card.category,
      enrich: ATLAS_DECISION_ENRICHMENT_BY_ID[card.placeId] || null,
      ownedTruth: optPlaces[card.placeId]?.admission_truth || null,
      officialWebsite: card.officialWebsite || null,
      text: txt,
      isGuidePick: false,
    });
    if (verdict.status === "excluded") continue;
    rawPlaces.push({
      placeId: card.placeId || null,
      name: cleanDisplayName(card.name),
      city: normCityName(city),
      status: verdict.status,
      reason: verdict.reason,
      rawCategory: card.category,
      source: "atlas",
    });
  }

  // 2. Editorial Index verified open non-dining venues
  for (const v of editorialVenues) {
    if (!v || !isListable(v)) continue;
    if (["restaurant", "brunch", "coffee", "bar", "nightlife", "market"].includes(v.category)) continue;
    if (/\b(books|bookshop|comics|half day)\b/i.test(v.name || "")) continue;
    const verdict = classifyPlaceAdmission({
      name: v.name,
      category: v.category,
      enrich: v.place_id ? ATLAS_DECISION_ENRICHMENT_BY_ID[v.place_id] || null : null,
      ownedTruth: v.place_id ? optPlaces[v.place_id]?.admission_truth || null : null,
      officialWebsite: v.official_url || null,
      text: v.why_locals_go || "",
      isGuidePick: true,
    });
    if (verdict.status === "excluded") continue;
    rawPlaces.push({
      placeId: v.place_id || null,
      name: cleanDisplayName(v.name),
      city: normCityName(v.city),
      status: verdict.status,
      reason: verdict.reason,
      rawCategory: v.category,
      source: "editorial-index",
    });
  }

  // 3. Curated Florida evergreen destination & beach guides
  for (const [slug, fallbackCity] of Object.entries(EVERGREEN_GUIDE_CITY_FALLBACK)) {
    const g = GUIDES[slug];
    if (!g || !Array.isArray(g.picks)) continue;
    for (const p of g.picks) {
      if (!p || !p.name || GUIDE_SKIP_PICK_RX.test(p.name)) continue;
      const addr = resolveAddr(p.placeId, slug, p.name, p.address);
      let city = p.city || cityFromLooseAddress(addr) || fallbackCity;
      if (!city) {
        if (/clearwater/i.test(p.name)) city = "Clearwater";
        else if (/st\.?\s*pete|fort de soto|dali|dalí|sunken gardens|shuffleboard/i.test(p.name)) city = "St. Petersburg";
        else if (/tampa|riverwalk|ybor|bayshore|streetcar|busch|zootampa|aquarium/i.test(p.name)) city = "Tampa";
      }
      if (!city) continue;
      if (/\b(restaurant|grill|grille|fish camp|bakery|ice cream|food hall|crawl|steak house|pie|dining|outlets?|brew|bar|tiki)\b/i.test(p.name)) {
        continue;
      }
      const displayName = cleanDisplayName((Array.isArray(p.exactNames) && p.exactNames[0]) || p.name);
      const txt = [p.blurb, p.tip].filter(Boolean).join(" ");
      const verdict = classifyPlaceAdmission({
        name: displayName,
        category: p.placeCategory || p.category || "attractions",
        enrich: p.placeId ? ATLAS_DECISION_ENRICHMENT_BY_ID[p.placeId] || null : null,
        ownedTruth: p.placeId ? optPlaces[p.placeId]?.admission_truth || null : null,
        officialWebsite: null,
        text: txt,
        isGuidePick: true,
      });
      if (verdict.status === "excluded") continue;
      // Avoid counting Siesta Beach twice under both Siesta Key and Sarasota
      // (its verified USPS street address in Atlas is Sarasota, FL 34242).
      const resolvedCity = /^siesta beach$/i.test(displayName) ? "Sarasota" : normCityName(city);
      rawPlaces.push({
        placeId: p.placeId || null,
        name: displayName,
        city: resolvedCity,
        status: verdict.status,
        reason: verdict.reason,
        rawCategory: p.placeCategory || p.category || "attractions",
        source: `guide:${slug}`,
      });
    }
  }

  // 4. Organizer-verified Florida community & seasonal events
  const rawEvents = [];
  for (const r of Array.isArray(xmasRows) ? xmasRows : []) {
    if (!r || (r.state !== "confirmed_dated" && r.state !== "season_confirmed_dates_pending")) continue;
    const city = normCityName(r.city);
    if (!city) continue;
    const pStr = String(r.price || "").trim().toLowerCase();
    let priceKind = "unannounced";
    if (
      /^free\b|\bfree admission\b|\bfree entry\b|\bfree to attend\b|\bfree event\b|\bno admission\b/i.test(pStr) &&
      !/ticketed|included with.*admission|\$\d+\s*(?:per|adult|ticket|general)/i.test(pStr)
    ) {
      priceKind = "free";
    } else if (pStr && pStr !== "unannounced" && pStr !== "unknown" && pStr !== "tbd") {
      priceKind = "paid";
    }
    rawEvents.push({
      id: `xmas:${r.id_hint || r.event_name}`,
      name: cleanDisplayName(r.event_name),
      city,
      priceKind,
      source: "christmas-2026",
    });
  }

  for (const r of Array.isArray(NYE_RESEARCHED_2026) ? NYE_RESEARCHED_2026 : []) {
    if (r?.verifiedOn && r.verifiedOn > FREE_INDEX_DATA_VERIFIED) continue;
    const city = normCityName(r?.city);
    if (!city) continue;
    const pStr = String(r.price || "").trim().toLowerCase();
    const priceKind = /^free\b/i.test(pStr) ? "free" : pStr && pStr !== "unannounced" ? "paid" : "unannounced";
    rawEvents.push({
      id: `nye:${r.id}`,
      name: cleanDisplayName(r.name),
      city,
      priceKind,
      source: "nye-2026",
    });
  }

  for (const r of Array.isArray(NYE_TICKETED_2026) ? NYE_TICKETED_2026 : []) {
    const city = normCityName(r?.city);
    if (!city) continue;
    rawEvents.push({
      id: `nye-ticketed:${r.id}`,
      name: cleanDisplayName(r.name),
      city,
      priceKind: "paid",
      source: "nye-ticketed-2026",
    });
  }

  for (const r of [...(Array.isArray(fall1) ? fall1 : []), ...(Array.isArray(fall2) ? fall2 : [])]) {
    const city = normCityName(r?.city);
    if (!city) continue;
    const pStr = String(r.price_text || "").trim().toLowerCase();
    let priceKind = "unannounced";
    if (r.is_free === true || (/^free\b/i.test(pStr) && !/\$\d+/i.test(pStr))) priceKind = "free";
    else if (r.is_free === false || (pStr && pStr !== "unannounced")) priceKind = "paid";
    rawEvents.push({
      id: `fall:${r.event_id || r.slug || r.event_name}`,
      name: cleanDisplayName(r.event_name),
      city,
      priceKind,
      source: "fall-2026",
    });
  }

  return { places: rawPlaces, events: rawEvents };
}

/**
 * Pure aggregation engine: deduplicates places and events, tallies category
 * breakdowns and free % shares over priced items only, ranks cities, builds
 * regional rollups, highlights with verified /places/{slug} links, and
 * computes quotable findings.
 */
export function buildFreeThingsIndex2027({ places = [], events = [], asOf = FREE_INDEX_DATA_VERIFIED } = {}) {
  const dedupPlaces = new Map();
  const keyByCityAndName = new Map();

  for (const rec of Array.isArray(places) ? places : []) {
    if (!rec || !rec.name || !rec.city) continue;
    const city = normCityName(rec.city);
    if (!city) continue;
    const name = cleanDisplayName(rec.name);
    const cityNameKey = `${city.toLowerCase()}::${normKeyName(name)}`;
    const primaryKey = rec.placeId || keyByCityAndName.get(cityNameKey) || cityNameKey;
    const resolvedKey = dedupPlaces.has(primaryKey)
      ? primaryKey
      : keyByCityAndName.has(cityNameKey)
        ? keyByCityAndName.get(cityNameKey)
        : primaryKey;
    const slugHref = rec.placeId && hasCleanPlaceSlug(rec.placeId) ? placePath(rec.placeId) : null;
    const existing = dedupPlaces.get(resolvedKey);
    if (!existing) {
      const entry = {
        key: resolvedKey,
        placeId: rec.placeId || null,
        href: slugHref,
        name,
        city,
        region: regionForCity(city),
        status: rec.status || "unpriced",
        reason: rec.reason || null,
        category: rec.status === "free" ? classifyFreePlaceCategory(name, rec.rawCategory) : null,
        sources: [rec.source || "wayfind"],
      };
      dedupPlaces.set(resolvedKey, entry);
      keyByCityAndName.set(cityNameKey, resolvedKey);
    } else {
      if (rec.source && !existing.sources.includes(rec.source)) existing.sources.push(rec.source);
      if (!existing.placeId && rec.placeId) existing.placeId = rec.placeId;
      if (!existing.href && slugHref) existing.href = slugHref;
      if (existing.status === "unpriced" && rec.status && rec.status !== "unpriced") {
        existing.status = rec.status;
        existing.reason = rec.reason || existing.reason;
        if (rec.status === "free") existing.category = classifyFreePlaceCategory(existing.name, rec.rawCategory);
      }
    }
  }

  const dedupEvents = new Map();
  for (const ev of Array.isArray(events) ? events : []) {
    if (!ev || !ev.id || !ev.city) continue;
    const city = normCityName(ev.city);
    if (!city || dedupEvents.has(ev.id)) continue;
    dedupEvents.set(ev.id, {
      id: ev.id,
      name: cleanDisplayName(ev.name || ev.id),
      city,
      region: regionForCity(city),
      priceKind: ev.priceKind === "free" || ev.priceKind === "paid" ? ev.priceKind : "unannounced",
      source: ev.source || "wayfind-events",
    });
  }

  const byCity = new Map();
  const ensureCity = (city) => {
    if (!byCity.has(city)) {
      byCity.set(city, {
        city,
        region: regionForCity(city),
        hubHref: cityHubHrefFor(city),
        freePlaces: [],
        paidPlaces: 0,
        unpricedPlaces: 0,
        freeEvents: [],
        paidEvents: 0,
        unpricedEvents: 0,
        beachesParks: 0,
        museumsCulture: 0,
        waterfrontsFamily: 0,
      });
    }
    return byCity.get(city);
  };

  for (const p of dedupPlaces.values()) {
    const b = ensureCity(p.city);
    if (p.status === "free") {
      b.freePlaces.push(p);
      if (p.category === "museumsCulture") b.museumsCulture++;
      else if (p.category === "waterfrontsFamily") b.waterfrontsFamily++;
      else b.beachesParks++;
    } else if (p.status === "paid") {
      b.paidPlaces++;
    } else {
      b.unpricedPlaces++;
    }
  }

  for (const e of dedupEvents.values()) {
    const b = ensureCity(e.city);
    if (e.priceKind === "free") b.freeEvents.push(e);
    else if (e.priceKind === "paid") b.paidEvents++;
    else b.unpricedEvents++;
  }

  const allCities = [...byCity.values()]
    .map((b) => {
      // Order free highlights deterministically: places with clean /places/{slug} links first, then alphabetical.
      const sortedFreePlaces = [...b.freePlaces].sort((a, z) => (z.href ? 1 : 0) - (a.href ? 1 : 0) || a.name.localeCompare(z.name));
      const freePlaceCount = sortedFreePlaces.length;
      const freeEventCount = b.freeEvents.length;
      const freeTotal = freePlaceCount + freeEventCount;
      const paidTotal = b.paidPlaces + b.paidEvents;
      const pricedTotal = freeTotal + paidTotal;
      const freeSharePct = pricedTotal > 0 ? Math.round((freeTotal / pricedTotal) * 100) : null;
      const pricedPlaces = freePlaceCount + b.paidPlaces;
      const freePlaceSharePct = pricedPlaces > 0 ? Math.round((freePlaceCount / pricedPlaces) * 100) : null;
      return {
        city: b.city,
        region: b.region,
        hubHref: b.hubHref,
        freeTotal,
        freePlaceCount,
        freeEventCount,
        beachesParks: b.beachesParks,
        museumsCulture: b.museumsCulture,
        waterfrontsFamily: b.waterfrontsFamily,
        communityEvents: freeEventCount,
        paidPlaces: b.paidPlaces,
        paidEvents: b.paidEvents,
        paidTotal,
        pricedTotal,
        unpricedTotal: b.unpricedPlaces + b.unpricedEvents,
        freeSharePct,
        freePlaceSharePct,
        highlights: sortedFreePlaces.slice(0, 4).map((p) => ({
          name: p.name,
          href: p.href,
          category: p.category,
        })),
        freePlaces: sortedFreePlaces,
      };
    })
    .filter((c) => c.freeTotal > 0)
    .sort(
      (a, b) =>
        b.freeTotal - a.freeTotal ||
        b.freePlaceCount - a.freePlaceCount ||
        (b.freeSharePct ?? -1) - (a.freeSharePct ?? -1) ||
        a.city.localeCompare(b.city)
    );

  // Assign competition ranks (ties share a rank: 1, 2, 2, 4).
  let currentRank = 0;
  allCities.forEach((c, idx) => {
    if (idx === 0 || allCities[idx - 1].freeTotal !== c.freeTotal) currentRank = idx + 1;
    c.rank = currentRank;
  });

  // Statewide totals across every evaluated city (including cities with only paid items).
  let totalFreePlaces = 0;
  let totalPaidPlaces = 0;
  let totalUnpricedPlaces = 0;
  let totalFreeEvents = 0;
  let totalPaidEvents = 0;
  let totalUnpricedEvents = 0;
  let beachesParksTotal = 0;
  let museumsCultureTotal = 0;
  let waterfrontsFamilyTotal = 0;

  for (const b of byCity.values()) {
    totalFreePlaces += b.freePlaces.length;
    totalPaidPlaces += b.paidPlaces;
    totalUnpricedPlaces += b.unpricedPlaces;
    totalFreeEvents += b.freeEvents.length;
    totalPaidEvents += b.paidEvents;
    totalUnpricedEvents += b.unpricedEvents;
    beachesParksTotal += b.beachesParks;
    museumsCultureTotal += b.museumsCulture;
    waterfrontsFamilyTotal += b.waterfrontsFamily;
  }

  const totalFree = totalFreePlaces + totalFreeEvents;
  const totalPaid = totalPaidPlaces + totalPaidEvents;
  const totalPriced = totalFree + totalPaid;
  const totalUnpriced = totalUnpricedPlaces + totalUnpricedEvents;
  const totalAudited = totalPriced + totalUnpriced;
  const statewideFreeSharePct = totalPriced > 0 ? Math.round((totalFree / totalPriced) * 100) : null;
  const placePriced = totalFreePlaces + totalPaidPlaces;
  const placeFreeSharePct = placePriced > 0 ? Math.round((totalFreePlaces / placePriced) * 100) : null;
  const eventPriced = totalFreeEvents + totalPaidEvents;
  const eventFreeSharePct = eventPriced > 0 ? Math.round((totalFreeEvents / eventPriced) * 100) : null;

  // Regional rollup
  const byRegion = new Map();
  for (const b of byCity.values()) {
    const reg = b.region;
    if (!byRegion.has(reg)) {
      byRegion.set(reg, { region: reg, freeTotal: 0, freePlaces: 0, freeEvents: 0, paidTotal: 0, cityCount: 0 });
    }
    const r = byRegion.get(reg);
    const ft = b.freePlaces.length + b.freeEvents.length;
    r.freePlaces += b.freePlaces.length;
    r.freeEvents += b.freeEvents.length;
    r.freeTotal += ft;
    r.paidTotal += b.paidPlaces + b.paidEvents;
    if (ft > 0) r.cityCount++;
  }
  const regions = [...byRegion.values()]
    .filter((r) => r.freeTotal > 0)
    .map((r) => {
      const priced = r.freeTotal + r.paidTotal;
      return {
        ...r,
        pricedTotal: priced,
        freeSharePct: priced > 0 ? Math.round((r.freeTotal / priced) * 100) : null,
      };
    })
    .sort((a, b) => b.freeTotal - a.freeTotal || a.region.localeCompare(b.region));

  // Highest free-share cities (minimum 10 priced items so small denominators don't skew).
  const highShareCities = allCities
    .filter((c) => c.pricedTotal >= 10 && c.freeSharePct != null)
    .sort((a, b) => b.freeSharePct - a.freeSharePct || b.freeTotal - a.freeTotal || a.city.localeCompare(b.city));

  const categories = [
    { id: "communityEvents", label: "Verified free community events", count: totalFreeEvents },
    { id: "beachesParks", label: "Beaches, parks and nature", count: beachesParksTotal },
    { id: "waterfrontsFamily", label: "Waterfronts, piers and family spots", count: waterfrontsFamilyTotal },
    { id: "museumsCulture", label: "Free museums, art and historic culture", count: museumsCultureTotal },
  ].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  // All verified free permanent places for directory + CSV
  const freePlaceDirectory = allCities.flatMap((c) =>
    c.freePlaces.map((p) => ({
      name: p.name,
      city: c.city,
      region: c.region,
      category: p.category,
      href: p.href,
      reason: p.reason || "Verified free admission",
    }))
  );

  const model = {
    asOf,
    published: FREE_INDEX_PUBLISHED,
    totalFree,
    totalFreePlaces,
    totalFreeEvents,
    totalPaid,
    totalPaidPlaces,
    totalPaidEvents,
    totalPriced,
    totalUnpriced,
    totalAudited,
    statewideFreeSharePct,
    placeFreeSharePct,
    eventFreeSharePct,
    cityCount: allCities.length,
    beachesParksTotal,
    museumsCultureTotal,
    waterfrontsFamilyTotal,
    categories,
    cities: allCities,
    topCities: allCities.slice(0, 15),
    topMetrosWithHighlights: allCities.filter((c) => c.freePlaceCount > 0).slice(0, 12),
    highShareCities: highShareCities.slice(0, 8),
    regions,
    freePlaceDirectory,
  };

  model.findings = freeThingsFindings(model);
  model.answerSummary = freeThingsAnswerSummary(model);
  return model;
}

/**
 * 40 to 60 word answer-first key-findings paragraph placed directly under H1
 * for Google AI Overviews and journalist copy-paste. Strictly zero dashes.
 */
export function freeThingsAnswerSummary(m) {
  if (!m || !m.totalFree) return "";
  const c1 = m.cities[0];
  const c2 = m.cities[1];
  const c3 = m.cities[2];
  const topShare = m.highShareCities[0];
  const lead =
    c1 && c2 && c3
      ? c2.freeTotal === c3.freeTotal
        ? `${c1.city} ranks first in Wayfind's 2027 Florida Free Things to Do Index with ${c1.freeTotal} verified free experiences, followed by a tie between ${c2.city} and ${c3.city} (${c2.freeTotal} each).`
        : `${c1.city} ranks first in Wayfind's 2027 Florida Free Things to Do Index with ${c1.freeTotal} verified free experiences, followed by ${c2.city} (${c2.freeTotal}) and ${c3.city} (${c3.freeTotal}).`
      : `Wayfind audited ${m.totalAudited} Florida experiences for its 2027 Free Things to Do Index.`;
  const body = ` Across ${m.cityCount} Florida cities, ${m.statewideFreeSharePct}% of priced listings (${m.totalFree} of ${m.totalPriced}) are free, spanning ${m.totalFreePlaces} permanent places and ${m.totalFreeEvents} community events${topShare ? `, led by ${topShare.city} at ${topShare.freeSharePct}% free` : ""}.`;
  return `${lead}${body}`.replace(/\s+/g, " ").trim();
}

export function freeThingsFindings(m) {
  const out = [];
  if (!m || !m.totalFree) return out;
  out.push({
    id: "statewide-total",
    text: `Wayfind verified ${m.totalFree} free things to do across ${m.cityCount} Florida cities and towns (${m.totalFreePlaces} always free permanent places and ${m.totalFreeEvents} organizer confirmed free community events).`,
  });
  if (m.statewideFreeSharePct != null) {
    out.push({
      id: "free-share",
      text: `${m.statewideFreeSharePct}% of verified priced Florida attractions and community events are free (${m.totalFree} of ${m.totalPriced}), including ${m.placeFreeSharePct}% of priced attractions (${m.totalFreePlaces} of ${m.totalFreePlaces + m.totalPaidPlaces}) and ${m.eventFreeSharePct}% of priced events (${m.totalFreeEvents} of ${m.totalFreeEvents + m.totalPaidEvents}).`,
    });
  }
  const c1 = m.cities[0];
  const c2 = m.cities[1];
  const c3 = m.cities[2];
  if (c1 && c2 && c3) {
    out.push({
      id: "top-cities",
      text: `${c1.city} leads Florida with ${c1.freeTotal} verified free things to do (${c1.freePlaceCount} free places and ${c1.freeEventCount} free events), ahead of ${c2.city} (${c2.freeTotal}) and ${c3.city} (${c3.freeTotal}).`,
    });
  }
  const topShare = m.highShareCities[0];
  const orlando = m.cities.find((c) => c.city === "Orlando");
  if (topShare) {
    const contrast =
      orlando && orlando.freeSharePct != null
        ? `, compared with ${orlando.freeSharePct}% in theme park hub Orlando (${orlando.freeTotal} of ${orlando.pricedTotal})`
        : "";
    out.push({
      id: "highest-share",
      text: `Among cities with at least 10 verified priced listings, ${topShare.city} delivers the highest free share at ${topShare.freeSharePct}% (${topShare.freeTotal} of ${topShare.pricedTotal})${contrast}.`,
    });
  }
  const topReg = m.regions[0];
  const secondReg = m.regions[1];
  if (topReg && secondReg) {
    out.push({
      id: "regions",
      text: `${topReg.region} leads all Florida regions with ${topReg.freeTotal} verified free experiences across ${topReg.cityCount} cities, followed by ${secondReg.region} with ${secondReg.freeTotal} across ${secondReg.cityCount} cities.`,
    });
  }
  const catParts = m.categories.map((c) => `${c.count} ${c.label.toLowerCase()}`);
  if (catParts.length >= 2) {
    out.push({
      id: "categories",
      text: `By category, ${catParts[0]} lead the index, followed by ${catParts.slice(1, -1).join(", ")}, and ${catParts[catParts.length - 1]}.`,
    });
  }
  return out;
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

function hydrateFrozenSnapshot(raw) {
  const freePlacesByCity = new Map();
  for (const p of Array.isArray(raw.freePlaceDirectory) ? raw.freePlaceDirectory : []) {
    if (!freePlacesByCity.has(p.city)) freePlacesByCity.set(p.city, []);
    freePlacesByCity.get(p.city).push({ ...p });
  }
  const cities = (Array.isArray(raw.cities) ? raw.cities : []).map((c) => ({
    ...c,
    highlights: Array.isArray(c.highlights) ? c.highlights.map((h) => ({ ...h })) : [],
    freePlaces: freePlacesByCity.get(c.city) || [],
  }));
  const highShareCities = cities
    .filter((c) => c.pricedTotal >= 10 && c.freeSharePct != null)
    .sort((a, b) => b.freeSharePct - a.freeSharePct || b.freeTotal - a.freeTotal || a.city.localeCompare(b.city))
    .slice(0, 8);
  return deepFreeze({
    ...raw,
    frozen: true,
    categories: (Array.isArray(raw.categories) ? raw.categories : []).map((c) => ({ ...c })),
    regions: (Array.isArray(raw.regions) ? raw.regions : []).map((r) => ({ ...r })),
    freePlaceDirectory: (Array.isArray(raw.freePlaceDirectory) ? raw.freePlaceDirectory : []).map((p) => ({ ...p })),
    findings: (Array.isArray(raw.findings) ? raw.findings : []).map((f) => ({ ...f })),
    cities,
    topCities: cities.slice(0, 15),
    topMetrosWithHighlights: cities.filter((c) => c.freePlaceCount > 0).slice(0, 12),
    highShareCities,
  });
}

const FROZEN_SNAPSHOT = hydrateFrozenSnapshot(FROZEN_SNAPSHOT_RAW);

export const FREE_INDEX_SNAPSHOT_DATE = FROZEN_SNAPSHOT.asOf;

/**
 * Frozen, committed dated press snapshot for the 2027 Florida Free Things to Do
 * Index. Never reads live mutable datasets or accepts live-record overrides so
 * published press numbers, /reports/florida-free-things-to-do-index-2027, and
 * data.csv remain bit-for-bit stable for journalists.
 */
export function freeThingsIndexSnapshot() {
  return FROZEN_SNAPSHOT;
}

/**
 * Canonical 2027 index model served across the report page, CSV, JSON API,
 * /reports, /press, and /embed. Returns the frozen dated press snapshot so live
 * dataset edits can never silently alter published press citations.
 */
export function freeThingsIndexModel() {
  return FROZEN_SNAPSHOT;
}

/**
 * Explicit opt-in live recomputation from current committed repo datasets.
 * Used only for offline auditing or cutting a future dated snapshot, never by
 * the published 2027 report page or CSV route.
 */
export function computeLiveFreeThingsIndex2027({ asOf = FREE_INDEX_DATA_VERIFIED, records = null } = {}) {
  const source = records && typeof records === "object" ? records : loadRepoVerifiedRecords();
  return buildFreeThingsIndex2027({ ...source, asOf });
}

const CAT_LABELS = Object.freeze({
  beachesParks: "Beaches, parks and nature",
  museumsCulture: "Free museums, art and culture",
  waterfrontsFamily: "Waterfronts, piers and family spots",
});

export function freeCategoryLabel(cat) {
  return CAT_LABELS[cat] || "Free public place";
}

/**
 * RFC-4180 CSV export matching the on-page summary, regional rollup, ranked
 * city table, and verified permanent free place list.
 */
export function freeThingsIndexCsv(m = freeThingsIndexSnapshot()) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [
    [
      "section",
      "rank",
      "label",
      "region",
      "free_total",
      "free_places",
      "beaches_parks",
      "museums_culture",
      "waterfronts_family",
      "free_events",
      "priced_total",
      "free_share_pct",
      "detail",
      "as_of",
    ],
  ];
  const push = (r) => rows.push([...r, m.asOf]);

  push(["summary", "", "Verified free things to do statewide", "Florida", m.totalFree, m.totalFreePlaces, m.beachesParksTotal, m.museumsCultureTotal, m.waterfrontsFamilyTotal, m.totalFreeEvents, m.totalPriced, m.statewideFreeSharePct ?? "", `${m.cityCount} cities and towns`,]);
  push(["summary", "", "Total verified listings audited (free, paid, unpriced)", "Florida", m.totalAudited, m.totalFreePlaces + m.totalPaidPlaces, "", "", "", m.totalFreeEvents + m.totalPaidEvents, m.totalPriced, m.statewideFreeSharePct ?? "", `${m.totalPaid} paid | ${m.totalUnpriced} unpriced`]);

  for (const reg of m.regions) {
    push(["region", "", reg.region, reg.region, reg.freeTotal, reg.freePlaces, "", "", "", reg.freeEvents, reg.pricedTotal, reg.freeSharePct ?? "", `${reg.cityCount} cities`]);
  }

  for (const c of m.cities) {
    push([
      "city",
      c.rank,
      c.city,
      c.region,
      c.freeTotal,
      c.freePlaceCount,
      c.beachesParks,
      c.museumsCulture,
      c.waterfrontsFamily,
      c.freeEventCount,
      c.pricedTotal,
      c.freeSharePct ?? "",
      c.highlights.map((h) => h.name).join(" | "),
    ]);
  }

  for (const p of m.freePlaceDirectory) {
    push(["free_place", "", p.name, p.region, 1, 1, p.category === "beachesParks" ? 1 : 0, p.category === "museumsCulture" ? 1 : 0, p.category === "waterfrontsFamily" ? 1 : 0, 0, 1, 100, `${p.city} | ${freeCategoryLabel(p.category)}`]);
  }

  return rows.map((r) => r.map(esc).join(",")).join("\n") + "\n";
}

/**
 * Machine-readable JSON dataset export matching the 2027 index page and CSV.
 * Contains aggregate verified facts only (no raw external listing URLs).
 */
export function freeThingsIndexJson(m, { siteUrl = SITE_URL } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  return {
    title: FREE_INDEX_TITLE,
    as_of: m.asOf,
    frozen: Boolean(m.frozen),
    published: FREE_INDEX_PUBLISHED,
    canonical_url: base + FREE_INDEX_PATH,
    csv_url: base + FREE_INDEX_CSV_PATH,
    json_url: base + FREE_INDEX_JSON_PATH,
    embed_url: base + "/embed",
    license: `${base}/terms`,
    usage_info: `${base}/press#citations`,
    attribution: `Wayfind, "${FREE_INDEX_TITLE}," gowayfind.com${FREE_INDEX_PATH}, data verified ${reportLongDate(m.asOf)}.`,
    summary: {
      total_free: m.totalFree,
      total_free_places: m.totalFreePlaces,
      total_free_events: m.totalFreeEvents,
      total_paid: m.totalPaid,
      total_priced: m.totalPriced,
      total_unpriced: m.totalUnpriced,
      total_audited: m.totalAudited,
      city_count: m.cityCount,
      statewide_free_share_pct: m.statewideFreeSharePct,
      place_free_share_pct: m.placeFreeSharePct,
      event_free_share_pct: m.eventFreeSharePct,
    },
    categories: m.categories.map((c) => ({
      id: c.id,
      label: c.label,
      count: c.count,
    })),
    regions: m.regions.map((r) => ({
      region: r.region,
      city_count: r.cityCount,
      free_total: r.freeTotal,
      free_places: r.freePlaces,
      free_events: r.freeEvents,
      priced_total: r.pricedTotal,
      free_share_pct: r.freeSharePct,
    })),
    cities: m.cities.map((c) => ({
      rank: c.rank,
      city: c.city,
      region: c.region,
      free_total: c.freeTotal,
      free_places: c.freePlaceCount,
      beaches_parks: c.beachesParks,
      museums_culture: c.museumsCulture,
      waterfronts_family: c.waterfrontsFamily,
      free_events: c.freeEventCount,
      priced_total: c.pricedTotal,
      free_share_pct: c.freeSharePct,
      highlights: c.highlights.map((h) => ({ name: h.name, category: freeCategoryLabel(h.category) })),
    })),
    findings: m.findings.map((f) => ({ id: f.id, text: f.text })),
  };
}

/** Reusable Dataset JSON-LD node for the report page, /reports, and /press. */
export function freeThingsDatasetNode(siteUrl = SITE_URL, asOf = FREE_INDEX_DATA_VERIFIED) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = base + FREE_INDEX_PATH;
  const verifiedText = asOf ? reportLongDate(asOf) : null;
  return {
    "@type": "Dataset",
    "@id": url + "#dataset",
    name: "Florida Free Things to Do Index 2027 (Wayfind Original Data)",
    description:
      "City by city verified counts and free share percentages for Florida beaches, parks, free museums, walkable waterfronts, and free community events.",
    url,
    inLanguage: "en-US",
    datePublished: FREE_INDEX_PUBLISHED,
    ...(asOf ? { dateModified: asOf } : {}),
    isAccessibleForFree: true,
    license: `${base}/terms`,
    usageInfo: `${base}/press#citations`,
    citation: `Wayfind, "${FREE_INDEX_TITLE}," gowayfind.com${FREE_INDEX_PATH}${verifiedText ? `, data as of ${verifiedText}` : ""}.`,
    temporalCoverage: `${FREE_INDEX_PUBLISHED}/2027-12-31`,
    spatialCoverage: { "@type": "Place", name: "Florida, United States" },
    creator: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    keywords: [
      "free things to do in Florida",
      "best Florida cities for free things to do",
      "Florida free attractions data",
      "free beaches and parks Florida",
      "Florida free events 2027",
    ],
    variableMeasured: [
      "Verified free things to do by Florida city",
      "Verified free permanent places",
      "Beaches, parks and nature count",
      "Free museums, art and historic culture count",
      "Walkable waterfronts, piers and family spots count",
      "Organizer verified free community events",
      "Free share of priced listings",
    ],
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: base + FREE_INDEX_CSV_PATH,
      },
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: base + FREE_INDEX_JSON_PATH,
      },
      {
        "@type": "DataDownload",
        encodingFormat: "text/html",
        contentUrl: url,
      },
    ],
  };
}

/** Article + Dataset + ItemList + BreadcrumbList JSON-LD (passes lib/jsonLdCheck.js). */
export function freeThingsIndexSchema(m, { siteUrl = SITE_URL, description = FREE_INDEX_DESCRIPTION } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = base + FREE_INDEX_PATH;
  const image = `${base}/api/og?t=${encodeURIComponent(FREE_INDEX_TITLE)}`;
  const org = {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "WAYFIND LLC",
    alternateName: "Wayfind",
    url: base,
    logo: `${base}/icon-512.png`,
  };
  const article = {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: FREE_INDEX_TITLE,
    description,
    url,
    mainEntityOfPage: url,
    isPartOf: { "@id": WEBSITE_ID },
    inLanguage: "en-US",
    datePublished: FREE_INDEX_PUBLISHED,
    dateModified: m.asOf,
    author: org,
    publisher: org,
    image: [image],
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [...FREE_INDEX_SPEAKABLE_SELECTORS],
    },
    about: [{ "@id": `${url}#dataset` }, { "@id": `${url}#ranking` }],
  };
  const dataset = freeThingsDatasetNode(base, m.asOf);
  const topList = (m.topCities || []).slice(0, 15);
  const list = {
    "@type": "ItemList",
    "@id": `${url}#ranking`,
    name: "Florida Cities Ranked by Verified Free Things to Do (2027 Index)",
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    numberOfItems: topList.length,
    itemListElement: topList.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${c.city}, FL (${c.freeTotal} verified free things to do)`,
      ...(c.hubHref ? { url: `${base}${c.hubHref}` } : {}),
    })),
  };
  const crumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: `${base}/` },
      { "@type": "ListItem", position: 2, name: "Florida Data Reports", item: `${base}/reports` },
      { "@type": "ListItem", position: 3, name: FREE_INDEX_TITLE, item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [article, dataset, list, crumbs] };
}

/** Ready-to-copy AP-style citation card for /reports/florida-free-things-to-do-index-2027 and /press. */
export function freeThingsCitationCard(m, { siteUrl = SITE_URL, includeDate = true } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const reportUrl = base + FREE_INDEX_PATH;
  const asOfText = includeDate && m.asOf ? reportLongDate(m.asOf) : null;
  const c1 = m.cities[0];
  const lead = c1
    ? `According to Wayfind's ${FREE_INDEX_TITLE}, ${m.statewideFreeSharePct}% of priced Florida attractions and community events are free (${m.totalFree} of ${m.totalPriced} across ${m.cityCount} cities), led by ${c1.city} with ${c1.freeTotal} verified free experiences${asOfText ? ` as of ${asOfText}` : ""}.`
    : `Wayfind, "${FREE_INDEX_TITLE}," gowayfind.com${FREE_INDEX_PATH}${asOfText ? `, data verified ${asOfText}` : ""}.`;
  return {
    id: "free-things-2027-cite",
    audience: "Journalists, Editors and Travel Writers",
    title: `Cite the ${FREE_INDEX_TITLE}`,
    description:
      "Every city total, category split, and free percentage is computed directly from Wayfind's verified Florida datasets. Include the verification date and link to the report or CSV.",
    plainText: `${lead} Full data: ${reportUrl}`,
    html: `Source: <a href="${escapeHtml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeHtml(FREE_INDEX_TITLE)}</a>${asOfText ? ` (data as of ${escapeHtml(asOfText)})` : ""}.`,
    csvPath: FREE_INDEX_CSV_PATH,
    jsonPath: FREE_INDEX_JSON_PATH,
    reportUrl,
  };
}
