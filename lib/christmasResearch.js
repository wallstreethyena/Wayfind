// lib/christmasResearch.js: SERVER ONLY. The Christmas 2026 research data
// combines the original research packet and reviewed seasonal additions.
// It is merged at read time with the wf_events rows. Never import this module (or the JSON) into client
// code: scripts/check-christmas-rails.mjs sweeps the production chunks.
//
// States (research2/SPEC2.md):
//   confirmed_dated, confirmed_season_undated: published.
//   recurring_unconfirmed: the WATCHLIST. Never in rails, never in date totals.
//   excluded: never shown.
//
// One canonical listing per experience:
//   * CHRISTMAS_RESEARCH_ALIASES folds the research's own duplicate rows into
//     one canonical row (reviewed pair by pair, 2026-10-13).
//   * CHRISTMAS_DB_RESEARCH_IDS maps an existing wf_events row to its research
//     row. The merged card KEEPS the wf_events event_id and slug (so the event
//     page and link health stay); the research fills or overrides only verified
//     fields (dates, times, schedule, categories, price, audience, rail).
//   * A wf_events row whose research row is watchlist or excluded leaves the
//     Christmas collection (e.g. the Fort Myers Beach boat parade, 2026 not confirmed).
//
// Honesty: unknown price is "Price not announced", never free; free only when
// the research quotes the organizer saying free; an undated season row says
// "2026 season confirmed, dates not announced yet" and never carries a date.
import { GULFPORT_VIEW, gulfportListingRows } from "./gulfportParade.js";
import { MADEIRA_PARADE_EVENT, MADEIRA_PARADE_RESEARCH } from "./madeiraParadeIds.js";
import { readFileSync } from "node:fs";
import { eventPageLastModified } from "./eventPageUpdated.js";
import { mainScheduleClause } from "./scheduleNoteDays.js";
import { verifiedRegistryDatesFor } from "./eventOccurrences.js";
import { addDays } from "./eventReminderCore.js";
import { eventCalledOff } from "./ticketAvailability.js";
import path from "node:path";
import { CHRISTMAS_CITY_POINTS } from "./christmasDiscoveries2026.js";
import { christmasCityCentre } from "./christmasPool.js";
import { christmasCopy } from "./christmasCardCopy.js";
import { withChristmasPhoto } from "./christmasPhotos.js";
import { CHRISTMAS_RESEARCH_UPDATES_2026 } from "./christmasResearchUpdates2026.js";
import { withChristmasRecheck20261216 } from "./christmasResearchRecheck20261216.js";
import { CHRISTMAS_LOCAL_PLACES_2026 } from "./christmasLocalPlaces2026.js";
import { christmasOfficialPage, christmasTitleSimilarity, pairKey, REVIEWED_DISTINCT } from "./christmasTwins.js";

// Read with fs, not a JSON import: plain node guards load this module through
// scripts/lib/jsxLoad.mjs, which cannot carry a `with { type: "json" }`
// attribute, and next.config.js traces the file into every route that reads it
// (outputFileTracingIncludes; locked by scripts/check-christmas-research.mjs).
// A missing file is loud (console.error) and yields no listings, never a crash.
export const CHRISTMAS_RESEARCH_FILE = path.join("data", "christmas-2026-research.json");
function loadResearch() {
  try {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), CHRISTMAS_RESEARCH_FILE), "utf8"));
    if (!Array.isArray(rows)) return [];
    const originalIds = new Set(rows.map((row) => row.id));
    const localById = new Map(CHRISTMAS_LOCAL_PLACES_2026.map((row) => [row.id, row]));
    const newPlaces = CHRISTMAS_LOCAL_PLACES_2026.filter((row) => !originalIds.has(row.id));
    return [...rows, ...newPlaces].map((row) => withChristmasRecheck20261216({
      ...row,
      ...CHRISTMAS_RESEARCH_UPDATES_2026[row.id],
      ...localById.get(row.id),
    }));
  } catch (error) {
    console.error("[christmasResearch] research data unavailable", { message: String(error?.message || error) });
    return [];
  }
}
const RAW = loadResearch();
export const CHRISTMAS_RESEARCH_ROWS = Object.freeze(RAW.map((row) => Object.freeze(row)));
export const CHRISTMAS_RESEARCH_ROW_COUNT = RAW.length;
export const CHRISTMAS_SEASON_END = "2027-01-06";
export const CHRISTMAS_PUBLISHED_STATES = Object.freeze(["confirmed_dated", "confirmed_season_undated"]);
export const CHRISTMAS_SEASON_UNDATED_LINE = "2026 season confirmed, dates not announced yet";
export const CHRISTMAS_PRICE_UNKNOWN_LABEL = "Price not announced";

// The research's own duplicates: duplicate id -> canonical id (reviewed 2026-10-13).
export const CHRISTMAS_RESEARCH_ALIASES = Object.freeze({
  "san-marco-holiday-magic-2026": "san-marco-tree-lighting-2026",
  "next-generation-ballet-nutcracker-straz-2026": "ngb-nutcracker-straz-2026",
  "the-oasis-christmas-club-popup-2026": "christmas-club-oasis-naples-2026",

  "seaworld-christmas-celebration-2026": "seaworld-christmas-2026",
  "leu-dazzling-nights-2026": "dazzlingnights-leu-2026",
  "orlandoballet-nutcracker-2026": "orlando-ballet-nutcracker-2026",
  "miracle-craftedconcoctions-tavares-2026": "miracle-on-main-tavares-2026",
  "christmaswalk-mountdora-2026": "mount-dora-christmas-walk-2026",
  "stetson-mansion-christmas-2026": "stetson-mansion-christmas-2026-2",
  "nightsoflights-staugustine-2026": "nights-of-lights-staug-2026",
  "talmi-nutcracker-jacksonville-2026": "florida-theatre-nutcracker-magical-2026",
  "ritz-amelia-treelighting-2026": "ritz-carlton-tree-lighting-2026",
  "tallahasseeballet-nutcracker-2026": "tallahassee-ballet-nutcracker-2026",
  "miracle-university-gainesville-2026": "gainesville-miracle-cry-babys-2026",
  "miracle-daytrader-seaside-2026": "miracle-at-the-daytrader-2026",
  "winterfest-boatparade-ftlauderdale-2026": "winterfest-boat-parade-2026",
  "zoolights-zoomiami-2026": "zoo-lights-miami-2026",
  "miracle-casatiki-miami-2026": "miracle-on-calle-ocho-casa-tiki-2026",
  "lightedboatparade-keywest-2026": "key-west-lighted-boat-parade-2026",
  "sarasotaballet-nutcracker-2026": "sarasota-ballet-nutcracker-sarasota-2026",
  "talmi-nutcracker-sarasota-2026": "van-wezel-nutcracker-magical-christmas-ballet-2026",
  "miracle-tamiamitap-sarasota-2026": "tamiami-tap-miracle-2026",
  "holidaynights-edisonford-2026": "edison-ford-holiday-nights-2026",
  "talmi-nutcracker-fortmyers-2026": "bbmann-nutcracker-magical-christmas-ballet-2026",
  "miracle-naples-coastal-bonita-2026": "miracle-bonita-springs-naples-coastal-kitchen-2026",
  "naplesphil-holidaypops-2026": "artis-naples-holiday-pops-2026",
  "busch-gardens-christmas-town-2026": "christmastown-buschgardens-2026",
  // December 5, 2026 (Lights Index review): one Walt Disney World holiday
  // season, Nov 13, 2026 to Jan 6, 2027 (disneyworld.disney.go.com holidays
  // page and the Disney Parks Blog give the same dates). The headliner row stays.
  "wdw-holidays-2026": "wdw-holiday-season-2026",
  "yachtstarship-boatparade-tampa-2026": "yacht-starship-tampa-boat-parade-dinner-cruise-2026",
  "floridaorchestra-holidaypops-2026": "florida-orchestra-holiday-pops-2026",
  "yachtstarship-santabrunch-tampa-2026": "yacht-starship-tampa-santa-brunch-cruise-2026",
  "sarasotaballet-nutcracker-venice-2026": "sarasota-ballet-nutcracker-venice-2026",
  "gulfshore-nutcracker-fortmyers-2026": "bbmann-gulfshore-ballet-nutcracker-2026",
  // Same Breakers press release, same undated season. One card.
  "breakers-holiday-decor-2026": "breakers-holidays-2026",
  // November 23, 2026. The research page is served at the suffix when wf_events
  // already owns winter-village-tampa-2026. Fold that suffix back to the one page.
  "winter-village-tampa-2026-christmas": "winter-village-tampa-2026",
  "st-armands-holiday-night-of-lights-2026-christmas": "st-armands-holiday-night-of-lights-2026",
  // December 4, 2026 same-id sweep (see CHRISTMAS_DB_RESEARCH_IDS). The old
  // suffixed twin URL redirects to the one wf_events page, live or ended.
  "blackhawk-bluff-christmas-lights-2026-christmas": "blackhawk-bluff-christmas-lights-2026",
  "cape-coral-holiday-boat-a-long-2026-christmas": "cape-coral-holiday-boat-a-long-2026",
  "christmas-with-chris-tomlin-pensacola-2026-christmas": "christmas-with-chris-tomlin-pensacola-2026",
  "coconut-point-tropical-holiday-celebration-2026-christmas": "coconut-point-tropical-holiday-celebration-2026",
  "coral-springs-holiday-parade-2026-christmas": "coral-springs-holiday-parade-2026",
  "crestview-christmas-parade-2026-christmas": "crestview-christmas-parade-2026",
  "deering-estate-historic-holiday-decor-2026-christmas": "deering-estate-historic-holiday-decor-2026",
  "destin-christmas-parade-2026-christmas": "destin-christmas-parade-2026",
  "grand-central-district-christmas-market-2026-christmas": "grand-central-district-christmas-market-2026",
  "illuminate-east-tampa-tree-lighting-coles-pond-2026-christmas": "illuminate-east-tampa-tree-lighting-coles-pond-2026",
  "key-largo-boat-parade-2026-christmas": "key-largo-boat-parade-2026",
  "lakeland-christmas-parade-2026-christmas": "lakeland-christmas-parade-2026",
  "light-up-clermont-2026-christmas": "light-up-clermont-2026",
  "light-up-longboat-2026-christmas": "light-up-longboat-2026",
  "light-up-rockledge-2026-christmas": "light-up-rockledge-2026",
  "merritt-island-holiday-parade-2026-christmas": "merritt-island-holiday-parade-2026",
  "miracle-on-orange-2026-christmas": "miracle-on-orange-2026",
  "mount-dora-christmas-walk-2026-christmas": "mount-dora-christmas-walk-2026",
  "nightgarden-fairchild-2026-christmas": "nightgarden-fairchild-2026",
  "nutcracker-key-west-2026-christmas": "nutcracker-key-west-2026",
  "orlando-ballet-nutcracker-2026-christmas": "orlando-ballet-nutcracker-2026",
  "palm-bay-holiday-light-parade-2026-christmas": "palm-bay-holiday-light-parade-2026",
  "palm-coast-starlight-parade-2026-christmas": "palm-coast-starlight-parade-2026",
  "palm-valley-boat-parade-2026-christmas": "palm-valley-boat-parade-2026",
  "red-note-world-aids-day-tampa-2026-christmas": "red-note-world-aids-day-tampa-2026",
  "riverside-avondale-luminaria-2026-christmas": "riverside-avondale-luminaria-2026",
  "sarasota-orchestra-masterworks-tchaikovsky-strauss-2026-christmas": "sarasota-orchestra-masterworks-tchaikovsky-strauss-2026",
  "titusville-christmas-parade-2026-christmas": "titusville-christmas-parade-2026",
  "venice-christmas-boat-parade-2026-christmas": "venice-christmas-boat-parade-2026",
  // December 11, 2026 same-id sweep (SEO engine, see CHRISTMAS_DB_RESEARCH_IDS).
  "monticello-christmas-2026-christmas": "monticello-christmas-2026",
  "cape-coral-holiday-festival-of-lights-2026-christmas": "cape-coral-holiday-festival-of-lights-2026",
  "charlotte-county-chamber-christmas-parade-2026-christmas": "charlotte-county-chamber-christmas-parade-2026",
  "sarasota-ballet-nutcracker-venice-2026-christmas": "sarasota-ballet-nutcracker-venice-2026",
  "dunedin-holiday-parade-old-fashioned-christmas-2026-christmas": "dunedin-holiday-parade-old-fashioned-christmas-2026",
  "christmas-near-the-beach-hollywood-2026-christmas": "christmas-near-the-beach-hollywood-2026",
  "stock-island-holiday-lighted-boat-parade-2026-christmas": "stock-island-holiday-lighted-boat-parade-2026",
  "brandon-parade-of-lights-2026-christmas": "brandon-parade-of-lights-2026",
  "christmas-lane-plant-city-2026-christmas": "christmas-lane-plant-city-2026",
  "pinellas-park-holiday-christmas-parade-2026-christmas": "pinellas-park-holiday-christmas-parade-2026",
  // December 12, 2026 same-id sweep (live sitemap audit: twin Ballet Pensacola page).
  "ballet-pensacola-nutcracker-2026-christmas": "ballet-pensacola-nutcracker-2026",
  // December 25, 2026 same-id sweep: Port Charlotte had both the wf_events page
  // and an unclaimed "-christmas" research twin in the sitemap.
  "enchanted-holiday-experience-port-charlotte-2026-christmas": "enchanted-holiday-experience-port-charlotte-2026",
  // Indian Rocks Beach, Dec 19 at 7 PM. Both archives describe the same parade.
  "indian-rocks-beach-christmas-boat-parade-2026-christmas": "indian-rocks-beach-christmas-boat-parade-2026",
  // December 7, 2026 canary. Each research listing below now belongs to a
  // wf_events page with a different slug. The suffixed URL folds to the
  // research id, and the claim sends that id on to the one database page.
  "naples-ballet-nutcracker-artis-2026-christmas": "naples-ballet-nutcracker-artis-2026",
  "ballet-palm-beach-nutcracker-2026-christmas": "ballet-palm-beach-nutcracker-2026",
  "gatorland-holiday-ho-down-2026-christmas": "gatorland-holiday-ho-down-2026",
  "florida-orchestra-nightmare-before-christmas-2026-christmas": "florida-orchestra-nightmare-before-christmas-2026",
  "florida-orchestra-holiday-pops-2026-christmas": "florida-orchestra-holiday-pops-2026",
  "kenny-g-miracles-holiday-ruth-eckerd-2026-christmas": "kenny-g-miracles-holiday-ruth-eckerd-2026",
  "pompano-holiday-boat-parade-2026-christmas": "pompano-holiday-boat-parade-2026",
  "jtaa-jupiter-tequesta-parade-2026-christmas": "jtaa-jupiter-tequesta-parade-2026",
});

// Existing wf_events row -> its research row (name + city + overlapping dates,
// or the same official page; reviewed 2026-10-13 against the live rows; false
// matches such as a Halloween pop up at the same bar were removed by hand).
export const CHRISTMAS_DB_RESEARCH_IDS = Object.freeze({
  // December 24, 2026 (Gemini live QA): three listings had two pages each, and the
  // research page kept an old price after the wf_events page was corrected (Conch
  // Tour Train $32.25 beside $34.95). Same organizer, place and run; one page each.
  "holiday-sights-festive-nights-tour-key-west-2026": "conch-train-holiday-lights-tour-2026",
  "garden-of-lights-heathcote-fort-pierce-2026": "heathcote-garden-of-lights-2026",
  "harbor-walk-of-lights-key-west-2026": "key-west-harbor-walk-of-lights-2026",
  [MADEIRA_PARADE_EVENT]: MADEIRA_PARADE_RESEARCH,
  // November 25, 2026 (owner, Search Console): Jacksonville ZooLights had two
  // pages splitting Google's ranking (153 and 26 impressions, both 0 clicks).
  // The undated research row is the same experience as the dated wf_events
  // listing; it folds into that one page.
  "zoolights-jacksonville-zoo-2026": "jacksonville-zoolights-2026",
  // December 4, 2026 site crawl: two more research rows were second pages for
  // a wf_events listing with the same name, venue, dates and official page
  // (Google saw two pages with the same title). Fold each into the dated row.
  "lakewood-ranch-holiday-of-the-arts-2026": "lwr-holiday-of-the-arts-2026",
  "candy-cane-lane-mccarty-park-2026": "tallahassee-candy-cane-lane-2026",
  "a-very-gnv-holiday-parade-2026": "gainesville-very-gnv-holiday-parade-2026",
  // December 5, 2026 (Lights Index review): Calusa Nature Center's Holiday
  // Lights showed twice, the research row carrying only its Dec 19 night page.
  // calusanature.org/holidaylights lists one series of 11 nights, Dec 4 to 27.
  "holiday-lights-calusa-nature-center-2026": "calusa-nature-center-holiday-lights-2026",
  // December 23, 2026: A Motown Christmas showed twice on the Sarasota weekend
  // page (research "Donelly Theatre, 1012 N. Orange Ave" and the wf_events
  // listing at "The Donelly Theatre at WBTT"): the same WBTT production, venue
  // and Dec 2 to Jan 3 run. It folds into the wf_events page.
  "a-motown-christmas-wbtt-sarasota-2026": "wbtt-motown-christmas-2026",
  // 2026-11-12 duplicate cleanup: the same experience (same venue, same dates)
  // was showing twice, once from wf_events and once from research.
  "enchanted-forest-of-trees-clermont-2026": "clermont-enchanted-forest-2026",
  "fishermens-village-holiday-festival-of-lights-2026": "fishermens-village-festival-of-lights-2026",
  "holiday-light-display-dorothy-b-oven-park-2026": "tallahassee-oven-park-lights-2026",
  // November 6 publication: these research identities now have real wf_events
  // pages. Claim them explicitly so sitemap/fallback never invent a second
  // suffixed Christmas page for the same experience.
  "ripleys-christmas-park-hialeah-2026": "ripleys-christmas-park-hialeah-2026",
  "utc-santas-grand-arrival-parade-2026": "utc-santas-grand-arrival-parade-2026",
  "siesta-key-holiday-parade-2026": "siesta-key-holiday-parade-2026",
  "st-armands-holiday-night-of-lights-2026": "st-armands-holiday-night-of-lights-2026",
  "a-christmas-carol-orlando-shakes-2026": "a-christmas-carol-orlando-shakes-2026",
  "miami-city-ballet-nutcracker-2026": "miami-city-ballet-nutcracker-2026",
  "florida-ballet-nutcracker-orange-park-2026": "florida-ballet-nutcracker-orange-park-2026",
  "arts-ballet-nutcracker-parker-2026": "arts-ballet-nutcracker-parker-2026",
  "celtic-angels-christmas-parker-2026": "celtic-angels-christmas-parker-2026",
  "5th-avenue-south-christmas-walk-and-tree-lighting-2026": "fifth-avenue-south-christmas-walk-2026",
  "a-merry-winter-garden-light-show-2026": "winter-garden-light-show-2026",
  "amelia-island-museum-of-history-holiday-home-tour-2026": "fernandina-holiday-home-tour-2026",
  "art-and-craft-holiday-bazaar-2026": "cocoa-village-holiday-bazaar-2026",
  "asian-lantern-festival-central-florida-zoo-2026": "cf-zoo-lantern-festival-2026",
  "boat-parade-of-lights-2026": "panama-city-boat-parade-of-lights-2026",
  "boca-ciega-yacht-club-lighted-christmas-boat-parade-2026": "gulfport-boca-ciega-christmas-boat-parade-2026",
  "boca-raton-holiday-street-parade-2026": "boca-street-parade-2026",
  "boynton-beach-holiday-boat-parade-2026": "boynton-boat-parade-2026",
  "boynton-beach-holiday-tree-lighting-2026": "boynton-tree-lighting-2026",
  "candy-cane-parade-and-concert-2026": "hollywood-candy-cane-parade-2026",
  "chiefland-christmas-festival-and-parade-2026": "chiefland-christmas-festival-2026",
  "christmas-at-gaylord-palms-2026": "gaylord-palms-ice-2026",
  "christmas-on-las-olas-2026": "christmas-on-las-olas-2026",
  "christmas-on-the-square-2026": "live-oak-christmas-on-the-square-2026",
  "christmas-on-third-naples-2026": "christmas-on-third-naples-2026",
  "christmas-on-walnut-street-2026": "green-cove-christmas-parade-2026",
  "christmas-town-2026": "christmastown-buschgardens-2026",
  "christmas-wonderland-at-tropical-park-2026": "christmas-wonderland-miami-2026",
  "city-of-naples-christmas-parade-2026": "naples-christmas-parade-2026",
  "city-of-orlando-tree-lighting-celebration-2026": "lake-eola-tree-lighting-2026",
  "clearwater-holiday-lighted-boat-parade-2026": "clearwater-yacht-club-holiday-boat-parade-2026",
  "cocoa-beach-holiday-boat-parade-2026": "cocoa-beach-boat-parade-2026",
  "daytona-beach-christmas-parade-2026": "daytona-christmas-parade-2026",
  "dazzling-nights-leu-2026": "dazzlingnights-leu-2026",
  "deck-the-chairs-2026": "deck-the-chairs-2026",
  "delray-beach-100-foot-christmas-tree-lighting-holiday-village-2026": "delray-100ft-tree-2026",
  "dickens-on-centre-2026": "dickens-on-centre-2026",
  "edison-and-ford-holiday-nights-2026": "edison-ford-holiday-nights-2026",
  "enchant-stpete-2026": "enchant-st-petersburg-2026",
  "epcot-festival-holidays-2026": "epcot-festival-holidays-2026",
  "festival-of-lights-2026": "zephyrhills-festival-of-lights-2026",
  "festival-of-trees-omart-2026": "orlando-festival-of-trees-2026",
  "fort-myers-beach-christmas-boat-parade-2026": "fmb-christmas-boat-parade-2026",
  "frontyard-holiday-festival-at-dr-phillips-center-2026": "frontyard-holiday-festival-2026",
  "gingerbread-extravaganza-2026": "gingerbread-extravaganza-jax-2026",
  "glowing-gardens-2026": "glowing-gardens-2026",
  "holiday-fantasy-of-lights-2026": "holiday-fantasy-of-lights-2026",
  // The December 3 tree lighting has its own completed event page. The
  // research listing describes the recurring waterfront shows through Dec 31.
  "sandis-music-and-light-shows-west-palm-beach-2026": "wpb-holiday-in-paradise-2026",
  "holiday-lights-florida-botanical-2026": "florida-botanical-gardens-holiday-lights-2026",
  "holiday-lights-in-largo-central-park-2026": "largo-central-park-holiday-lights-2026",
  "hollywood-real-jazz-festival-and-tree-lighting-2026": "hollywood-tree-lighting-artspark-2026",
  "illuminations-parade-2026": "fmb-illuminations-walking-parade-2026",
  "islamorada-holiday-festival-2026": "islamorada-holiday-fest-2026",
  "jacksonville-light-boat-parade-2026": "jax-light-boat-parade-2026",
  "jollywood-nights-2026": "jollywood-nights-2026",
  "key-west-hometown-holiday-parade-2026": "key-west-hometown-holiday-parade-2026",
  // The shorter slug belongs to the separate November tree lighting and nightly lights.
  "kissimmee-festival-of-lights-parade-2026": "kissimmee-festival-of-lights-parade-2026",
  "leesburg-christmas-festival-and-parade-2026": "leesburg-christmas-parade-2026",
  "legoland-fl-holidays-2026": "legoland-christmas-bricktacular-2026",
  "light-up-eustis-2026": "light-up-eustis-2026",
  "light-up-mount-dora-2026": "mount-dora-light-up-2026",
  "light-up-ocala-2026": "ocala-light-up-ocala-2026",
  "light-up-the-holidays-2026": "altamonte-light-up-holidays-2026",
  "light-up-winter-garden-2026": "winter-garden-light-up-2026",
  "lighted-christmas-parade-fernandina-beach-2026": "fernandina-lighted-parade-2026",
  "lights-4-hope-drive-thru-light-show-2026": "lights-4-hope-2026",
  "magic-of-lights-daytona-2026": "magic-of-lights-daytona-2026",
  "miracle-on-the-mile-holiday-parade-junior-orange-bowl-2026": "junior-orange-bowl-miracle-on-the-mile-2026",
  "mount-dora-lighted-boat-christmas-parade-2026": "mount-dora-lighted-boat-parade-2026",
  "msca-holiday-market-2026": "crestview-holiday-market-2026",
  "mvmcp-2026": "mvmcp-2026",
  "naples-night-lights-2026": "naples-botanical-night-lights-2026",
  "nights-of-lights-2026": "nights-of-lights-staug-2026",
  "ocala-christmas-parade-2026": "ocala-christmas-parade-2026",
  "old-florida-holiday-and-winter-market-2026": "watercolor-old-florida-holiday-market-2026",
  "palm-beach-holiday-boat-parade-2026": "palm-beach-boat-parade-2026",
  "palm-coast-holiday-boat-parade-2026": "palm-coast-boat-parade-2026",
  "pensacola-winterfest-elf-parade-and-trolley-tours-2026": "pensacola-winterfest-2026",
  "pinecrest-nights-of-lights-2026": "pinecrest-gardens-nights-of-lights-2026",
  "regatta-of-lights-2026": "regatta-of-lights-staug-2026",
  "sanford-holiday-parade-of-lights-2026": "sanford-parade-of-lights-2026",
  "sarasota-holiday-boat-parade-of-lights-2026": "sarasota-holiday-boat-parade-2026",
  "sarasota-holiday-parade-2026": "sarasota-holiday-parade-2026",
  "schooner-wharf-bar-lighted-boat-parade-2026": "key-west-lighted-boat-parade-2026",
  "seaworld-orlando-christmas-2026": "seaworld-christmas-2026",
  "selby-lights-in-bloom-2026": "selby-lights-in-bloom-2026",
  "shopapalooza-festival-2026": "shopapalooza-st-pete-2026",
  "sights-and-sounds-on-second-christmas-parade-2026": "fort-pierce-sights-sounds-2026",
  "spectrum-pensacola-christmas-parade-2026": "pensacola-christmas-parade-2026",
  "stephen-foster-festival-of-lights-2026": "white-springs-festival-of-lights-2026",
  "stuart-christmas-parade-2026": "stuart-christmas-parade-2026",
  "suwannee-lights-2026": "live-oak-suwannee-lights-2026",
  "tampa-riverwalk-boat-parade-2026": "tampa-riverwalk-holiday-lighted-boat-parade-2026",
  "the-saturday-night-before-christmas-eve-boat-parade-punta-gorda-isles-2026": "punta-gorda-isles-boat-parade-2026",
  "the-wonderland-of-lights-2026": "auburndale-wonderland-of-lights-2026",
  "theres-snow-place-like-tarpon-springs-2026": "tarpon-springs-snow-place-boat-parade-2026",
  "treasure-island-holiday-lighted-boat-parade-2026": "treasure-island-holiday-lighted-boat-parade-2026",
  "tree-lighting-2026": "pbg-tree-lighting-2026",
  "universal-orlando-holidays-2026": "universal-holidays-2026",
  "vero-beach-christmas-parade-2026": "vero-beach-christmas-parade-2026",
  "wec-winter-wonderland-2026": "ocala-wec-winter-wonderland-2026",
  "winter-festival-a-celebration-of-lights-music-and-the-arts-2026": "tallahassee-winter-festival-2026",
  "winter-on-the-avenue-2026": "winter-on-the-avenue-2026",
  "winter-park-christmas-parade-2026": "winter-park-christmas-parade-2026",
  "winterfest-boat-parade-2026": "winterfest-boat-parade-2026",
  "winterfest-family-fun-day-2026": "winterfest-family-fun-day-2026",
  "zoo-lights-at-palm-beach-zoo-2026": "palm-beach-zoo-lights-2026",
  "zoo-lights-miami-2026": "zoo-lights-miami-2026",
  "zootampa-christmas-wild-2026": "zootampa-christmas-in-the-wild-2026",
  // Same id as the research row: one card, the wf_events page.
  "roberts-christmas-wonderland-2026": "roberts-christmas-wonderland-2026",
  "utc-holidays-2026": "utc-holidays-2026",
  "lwr-christmas-on-main-2026": "lwr-christmas-on-main-2026",
  "wellen-wonderland-2026": "wellen-wonderland-2026",
  "frrm-north-pole-express-2026": "frrm-north-pole-express-2026",
  "king-fisher-christmas-light-canal-cruise-2026": "king-fisher-christmas-light-canal-cruise-2026",
  "palma-sola-winter-nights-2026": "palma-sola-winter-nights-2026",
  "bradenton-winter-wonderland-2026": "bradenton-winter-wonderland-2026",
  // 2026-11-12 duplicate sweep (docs/curation/christmas-duplicates-2026-11-12.md):
  // each wf_events row below rendered beside its own research twin as a second
  // card. Same event name, date, place and organizer page; reviewed by hand.
  // Distinct look-alikes stay apart (lib/christmasTwins.js REVIEWED_DISTINCT).
  "surfing-santas-of-cocoa-beach-2026": "surfing-santas-cocoa-beach-2026",
  "fishermens-village-holiday-festival-of-lights-2026": "fishermens-village-festival-of-lights-2026",
  "holiday-light-display-dorothy-b-oven-park-2026": "tallahassee-oven-park-lights-2026",
  "beach-home-for-the-holidays-panama-city-beach-2026": "beach-home-for-the-holidays-2026",
  "seaside-holiday-parade-turn-on-the-town-2026": "seaside-turn-on-the-town-2026",
  "fantasy-lights-festival-palm-coast-2026": "fantasy-lights-palm-coast-2026",
  "holiday-house-and-stroll-fort-myers-2026": "fort-myers-holiday-house-stroll-2026",
  "martin-county-christmas-boat-parade-2026": "martin-boat-parade-2026",
  "vero-beach-christmas-boat-parade-2026": "vero-boat-parade-2026",
  "cocoa-rockledge-holiday-parade-2026": "cocoa-rockledge-parade-festival-2026",
  "christmas-reflections-defuniak-springs-2026": "christmas-reflections-defuniak-2026",
  "the-mayors-hometown-christmas-venice-2026": "venice-mayors-hometown-christmas-2026",
  "lake-worth-beach-holiday-tree-lighting-2026": "lwb-tree-lighting-2026",
  "light-up-the-night-punta-gorda-tree-lighting-2026": "punta-gorda-light-up-the-night-2026",
  "luminary-holiday-stroll-sanibel-2026": "sanibel-luminary-holiday-stroll-2026",
  "tavares-christmas-parade-and-festival-2026": "tavares-christmas-parade-2026",
  "lake-worth-beach-holiday-parade-2026": "lwb-holiday-parade-2026",
  "key-west-art-and-historical-society-holiday-concert-and-bazaar-2026": "key-west-custom-house-concert-bazaar-2026",
  "christmas-on-the-coast-port-st-joe-2026": "port-st-joe-christmas-on-the-coast-2026",
  "holiday-on-the-harbor-carrabelle-2026": "carrabelle-holiday-on-the-harbor-2026",
  "christmas-island-style-street-parade-marco-island-2026": "marco-street-parade-2026",
  "st-lucie-county-christmas-boat-parade-2026": "st-lucie-boat-parade-2026",
  "christmas-boat-parade-on-naples-bay-2026": "naples-bay-christmas-boat-parade-2026",
  "enchanted-forest-of-trees-clermont-2026": "clermont-enchanted-forest-2026",
  "pslinlights-at-the-port-2026": "pslinlights-port-2026",
  "port-st-lucie-festival-of-lights-2026": "psl-festival-of-lights-2026",
  "marianna-christmas-in-wonder-land-2026": "marianna-christmas-in-wonderland-2026",
  "allison-christmas-spectacular-2026": "havana-allison-christmas-spectacular-2026",
  // 2026-11-15 canary sweep (check-christmas-twins-live): five more wf_events
  // rows beside their own research twin. Same venue, same date(s), same page.
  "a-charlie-brown-christmas-live-on-stage-clearwater-2026": "charlie-brown-christmas-ruth-eckerd-2026", // Ruth Eckerd Hall, Nov 15 7 PM
  "derek-hough-dance-for-the-holidays-clearwater-2026": "derek-hough-dance-for-the-holidays-2026", // Ruth Eckerd Hall, Nov 22 8 PM, rutheckerdhall.com/events/detail/derek-hough
  "stetson-mansion-christmas-2026": "stetson-mansion-christmas-2026-2", // DeLand, Nov 1 to Jan 17 tours (research row stetson-mansion-christmas-2026 is already an alias of -2)
  "hyde-park-village-holiday-happening-2026": "hyde-park-village-tree-lighting-2026", // Mon Nov 23, 5:30 to 8:00 PM, tree lighting 7:45 PM
  "holiday-tree-lighting-boca-raton-2026": "boca-tree-lighting-2026", // Mizner Park, Nov 21, myboca.us/1466/Holiday-Tree-Lighting
  // 2026-11-18 canary sweep: three more wf_events rows created 2026-11-17 by the
  // coverage/sweep sessions beside their own research twin. Same venue, same dates.
  "christmas-market-colonial-quarter-st-augustine-2026": "colonial-quarter-christmas-market-2026", // Colonial Quarter, Nov 21 to Dec 24, 5-10 PM, visitstaugustine.com/event/nights-lights-holiday-market
  "winter-wonderland-flamingo-gardens-davie-2026": "flamingo-gardens-winter-wonderland-2026", // Flamingo Gardens, Davie, Nov 21 to Dec 30
  "parade-of-trees-green-cove-springs-2026": "green-cove-parade-of-trees-2026", // Spring Park, Dec 1 to 31, greencovesprings.com/292/Parade-of-Trees
  // November 23, 2026 duplicate sweep. Each kept page is the wf_events slug.
  // The research twin keeps its facts and its photos, and its own URL redirects.
  "st-pete-santa-parade-and-tree-lighting-2026": "st-pete-santa-parade-tree-lighting-2026", // Sat Nov 28, 6:30 PM, stpeteparksrec.org holiday events
  "tampa-riverwalk-tree-lighting-2026": "tampa-riverwalk-holiday-harbour-tree-lighting-2026", // Sun Nov 29, Tampa Riverwalk Holiday Harbour
  "winter-village-tampa-2026": "winter-village-tampa-2026", // same id; stops the suffixed second page
  // December 1, 2026. The Nov 28 parade is completed in wf_events. Claiming this
  // id stops the research fallback from publishing it as a current event, so
  // /florida-events/venice-holiday-parade-2026 stays up on the ended template.
  "venice-holiday-parade-2026": "venice-holiday-parade-2026",
  // Same Santa Fest. The research slug redirects to the wf_events page.
  "tampa-santa-fest-and-tree-lighting-2026": "tampa-santa-fest-parade-tree-lighting-2026",
  // The Dover lights row already lives in wf_events under this id. Confirming
  // the research must not open a second suffixed page. Fort Pierce stays on
  // fairgrounds-festival-of-lights-2026.
  "tampa-bay-festival-of-lights-dover-2026": "tampa-bay-festival-of-lights-dover-2026",
  // 2026-12-01 canary (check-christmas-twins-live). Each wf_events row below
  // was still rendering beside its research twin. Same city, same date, same
  // venue. The kept page is the wf_events slug. Santa Fest is already linked
  // above. Fort Pierce's fairgrounds lights are not the Dover fair.
  "dave-koz-christmas-tour-sarasota-2026": "van-wezel-dave-koz-and-friends-christmas-tour-2026", // Van Wezel, Sarasota, Thu Dec 3
  "dave-koz-christmas-tour-clearwater-2026": "ruth-eckerd-dave-koz-christmas-2026", // Ruth Eckerd Hall, Clearwater, Fri Dec 4, same hall page
  "victorian-christmas-stroll-henry-b-plant-museum-2026": "henry-plant-museum-victorian-christmas-stroll-2026", // Henry B. Plant Museum, Nov 27 to Dec 31, same exhibit page
  "symphony-in-lights-wiregrass-2026": "wiregrass-symphony-in-lights-2026", // Shops at Wiregrass, Wesley Chapel, Nov 15 to Dec 31
  "st-lucie-county-fair-festival-of-lights-2026": "fairgrounds-festival-of-lights-2026", // Fort Pierce, St. Lucie County Fairgrounds, Nov 26 to Dec 27, same official page
  "st-augustine-christmas-parade-2026": "staug-christmas-parade-2026", // Historic downtown, Sat Dec 5, visitstaugustine.com/event/christmas-parade
  // December 4, 2026 same-id sweep. Each wf_events row below already uses the
  // research id as its own slug, so the read-time merge was already one card,
  // but the unclaimed research row still published a second page: a suffixed
  // "-christmas" twin in the sitemap for a scheduled row, and for a finished row
  // (event_status completed) the research fallback rendered the past date as a
  // current event instead of the ended page. Claiming the same id stops both.
  // The suffixed URLs fold back to the one page in CHRISTMAS_RESEARCH_ALIASES.
  // bradenton-holiday-lights-festival-2026 is left alone (wf_events row is
  // unannounced, so the research page is still its only page).
  "blackhawk-bluff-christmas-lights-2026": "blackhawk-bluff-christmas-lights-2026", // Jacksonville, completed
  "cape-coral-holiday-boat-a-long-2026": "cape-coral-holiday-boat-a-long-2026", // Cape Coral, scheduled
  "christmas-with-chris-tomlin-pensacola-2026": "christmas-with-chris-tomlin-pensacola-2026", // Pensacola, scheduled
  "coconut-point-tropical-holiday-celebration-2026": "coconut-point-tropical-holiday-celebration-2026", // Estero, scheduled
  "coral-springs-holiday-parade-2026": "coral-springs-holiday-parade-2026", // Coral Springs, scheduled
  "crestview-christmas-parade-2026": "crestview-christmas-parade-2026", // Crestview, scheduled
  "deering-estate-historic-holiday-decor-2026": "deering-estate-historic-holiday-decor-2026", // Palmetto Bay, scheduled
  "destin-christmas-parade-2026": "destin-christmas-parade-2026", // Destin, scheduled
  "grand-central-district-christmas-market-2026": "grand-central-district-christmas-market-2026", // St. Petersburg, scheduled
  "illuminate-east-tampa-tree-lighting-coles-pond-2026": "illuminate-east-tampa-tree-lighting-coles-pond-2026", // Tampa, scheduled
  "key-largo-boat-parade-2026": "key-largo-boat-parade-2026", // Key Largo, scheduled
  "lakeland-christmas-parade-2026": "lakeland-christmas-parade-2026", // Lakeland, completed
  "light-up-clermont-2026": "light-up-clermont-2026", // Clermont, scheduled
  "light-up-longboat-2026": "light-up-longboat-2026", // Longboat Key, completed
  "light-up-rockledge-2026": "light-up-rockledge-2026", // Rockledge, scheduled
  "merritt-island-holiday-parade-2026": "merritt-island-holiday-parade-2026", // Merritt Island, scheduled
  "miracle-on-orange-2026": "miracle-on-orange-2026", // Winter Park, scheduled
  "mount-dora-christmas-walk-2026": "mount-dora-christmas-walk-2026", // Mount Dora, scheduled
  "nightgarden-fairchild-2026": "nightgarden-fairchild-2026", // Coral Gables, scheduled
  "nutcracker-key-west-2026": "nutcracker-key-west-2026", // Key West, scheduled
  "orlando-ballet-nutcracker-2026": "orlando-ballet-nutcracker-2026", // Orlando, scheduled
  "palm-bay-holiday-light-parade-2026": "palm-bay-holiday-light-parade-2026", // Palm Bay, scheduled
  "palm-coast-starlight-parade-2026": "palm-coast-starlight-parade-2026", // Palm Coast, scheduled
  "palm-valley-boat-parade-2026": "palm-valley-boat-parade-2026", // Ponte Vedra Beach, scheduled
  "red-note-world-aids-day-tampa-2026": "red-note-world-aids-day-tampa-2026", // Tampa, completed
  "riverside-avondale-luminaria-2026": "riverside-avondale-luminaria-2026", // Jacksonville, scheduled
  "sarasota-orchestra-masterworks-tchaikovsky-strauss-2026": "sarasota-orchestra-masterworks-tchaikovsky-strauss-2026", // Sarasota, scheduled
  "titusville-christmas-parade-2026": "titusville-christmas-parade-2026", // Titusville, scheduled
  "venice-christmas-boat-parade-2026": "venice-christmas-boat-parade-2026", // Venice, scheduled
  // December 7, 2026 canary (check-christmas-twins-live). Eight wf_events rows
  // created December 3 to 6 by the coverage and sweep jobs, each beside its
  // own research listing. Same town, same dates, same official page or a
  // close name. The kept page is the wf_events id. Research facts still fill
  // a blank on that page, including a ticket link the database row does not have.
  "naples-ballet-nutcracker-artis-naples-2026": "naples-ballet-nutcracker-artis-2026", // Hayes Hall, Artis Naples, Dec 5 to 6, artisnaples.org/events/nutcracker-naples-ballet
  "ballet-palm-beach-nutcracker-west-palm-beach-2026": "ballet-palm-beach-nutcracker-2026", // Kravis Center, Dec 4 to 6, kravis.org/events/bpb-nutcracker
  "gatorland-holiday-ho-ho-ho-down-2026": "gatorland-holiday-ho-down-2026", // Gatorland, Orlando, Dec 5 to 20, gatorland.com/plan-your-visit/events
  "nightmare-before-christmas-in-concert-st-petersburg-2026": "florida-orchestra-nightmare-before-christmas-2026", // Mahaffey Theater, Dec 5 to 6; research show page fills the empty ticket link
  "florida-orchestra-holiday-pops-tampa-bay-2026": "florida-orchestra-holiday-pops-2026", // Tampa, St. Petersburg and Clearwater, Dec 10 to 13, same orchestra page
  "kenny-g-miracles-holiday-and-hits-tour-clearwater-2026": "kenny-g-miracles-holiday-ruth-eckerd-2026", // Ruth Eckerd Hall, Dec 12, rutheckerdhall.com/events/detail/kenny-g
  "greater-pompano-beach-holiday-boat-parade-2026": "pompano-holiday-boat-parade-2026", // Pompano Beach, Dec 11, same city page
  "jtaa-jupiter-tequesta-christmas-parade-2026": "jtaa-jupiter-tequesta-parade-2026", // Jupiter, Dec 13, jtaa.org/holiday-parade
  "panama-city-beach-christmas-parade-pier-park-2026": "pcb-optimist-christmas-parade-2026", // Pier Park, Dec 12, same Optimist Club parade
  "holiday-stroll-cascades-park-tallahassee-2026": "tallahassee-cascades-holiday-stroll-2026", // Cascades Park, Tallahassee, Dec 12, same City of Tallahassee program
  // December 9, 2026 canary (check-christmas-twins-live)
  "gulfshore-ballet-nutcracker-fort-myers-2026": "bbmann-gulfshore-ballet-nutcracker-2026", // Barbara B. Mann Hall, Fort Myers, Dec 12 to 13, same official bbmannpah.com event page
  // December 11, 2026 same-id sweep (SEO engine, Search Console). Ten wf_events
  // rows created December 5 to 8 by the coverage job took the research id as
  // their slug. The read-time merge already showed one card, so the browse
  // canary never saw a pair, but the unclaimed research row still published a
  // second "-christmas" page and sitemap URL for each one. Google split the
  // Pinellas Park parade between both URLs (positions 6.3 and 6.5, Dec 4 to 10).
  // Same id, same city, same dates on both sides. The kept page is the wf_events
  // id; the suffixed URL folds back in CHRISTMAS_RESEARCH_ALIASES. The live
  // canary now also fails on this case (unclaimedSameIdResearchSlugs).
  "monticello-christmas-2026": "monticello-christmas-2026", // Monticello, Dec 5, completed
  "cape-coral-holiday-festival-of-lights-2026": "cape-coral-holiday-festival-of-lights-2026", // Cape Coral, Dec 5, completed
  "charlotte-county-chamber-christmas-parade-2026": "charlotte-county-chamber-christmas-parade-2026", // Punta Gorda, Dec 12
  "sarasota-ballet-nutcracker-venice-2026": "sarasota-ballet-nutcracker-venice-2026", // Venice, Dec 11 to 12
  "dunedin-holiday-parade-old-fashioned-christmas-2026": "dunedin-holiday-parade-old-fashioned-christmas-2026", // Dunedin, Dec 12
  "christmas-near-the-beach-hollywood-2026": "christmas-near-the-beach-hollywood-2026", // Hollywood, Dec 12
  "stock-island-holiday-lighted-boat-parade-2026": "stock-island-holiday-lighted-boat-parade-2026", // Key West (Stock Island), Dec 13
  "brandon-parade-of-lights-2026": "brandon-parade-of-lights-2026", // Brandon, Dec 12
  "christmas-lane-plant-city-2026": "christmas-lane-plant-city-2026", // Plant City, Nov 27 to Dec 24
  "pinellas-park-holiday-christmas-parade-2026": "pinellas-park-holiday-christmas-parade-2026", // Pinellas Park, Dec 12
  // December 12, 2026 same-id sweep (live sitemap audit: wf_events row created with same slug as research row)
  "ballet-pensacola-nutcracker-2026": "ballet-pensacola-nutcracker-2026", // Pensacola Saenger Theatre, Dec 18 to 20
  // December 25, 2026 same-id sweep: Port Charlotte wf_events row uses the research id;
  // claiming it folds the "-christmas" twin URL into the canonical page and removes the duplicate sitemap entry.
  "enchanted-holiday-experience-port-charlotte-2026": "enchanted-holiday-experience-port-charlotte-2026", // Port Charlotte, Charlotte County Fairgrounds, Dec 4 to 27
  // Indian Rocks Beach, Dec 19 at 7 PM. Both archives describe the same parade.
  "indian-rocks-beach-christmas-boat-parade-2026": "indian-rocks-beach-christmas-boat-parade-2026",
  // December 11, 2026 canary (check-christmas-twins-live), row created Dec 10
  "leslie-odom-jr-christmas-tour-sarasota-2026": "van-wezel-leslie-odom-jr-the-christmas-tour-2026", // Van Wezel, Sarasota, Dec 14, vanwezel.org/events/detail/leslie-odom-jr-the-christmas-tour
  // Both city notices cover the same free walk at Riverside Park, Dec 1 to Jan 1.
  "bonita-springs-holiday-stroll-2026": "bonita-holiday-in-the-park-stroll-2026",
  // December 25, 2026 duplicate sweep (benchmark run, Dec 24: the Conch Tour Train
  // tour showed on two event pages with two prices). The event coverage routine
  // added wf_events rows Nov 20 to Dec 23 for listings the research already had,
  // under a new slug, so Google saw two pages, each naming itself the main copy.
  // Each research page folds into the kept wf_events page (checked daily); its
  // URL redirects there and leaves the sitemap. Pairs reviewed by hand against
  // name, town, dates and official page; look alikes went to REVIEWED_DISTINCT.
  "holiday-sights-festive-nights-tour-key-west-2026": "conch-train-holiday-lights-tour-2026", // Conch Tour Train, Key West, Dec 8 to 27, conchtourtrain.com
  "garden-of-lights-heathcote-fort-pierce-2026": "heathcote-garden-of-lights-2026", // Heathcote Botanical Gardens, Fort Pierce, Dec 4 to 28, same official page
  "harbor-walk-of-lights-key-west-2026": "key-west-harbor-walk-of-lights-2026", // Mallory Square waterfront, Key West, nightly to Dec 31
  "christmas-zoobilee-gulf-breeze-zoo-2026": "gulf-breeze-christmas-zoobilee-2026", // Gulf Breeze Zoo, Dec 19 to 20, same official page
  "jingle-eve-orlando-2026": "jingle-eve-ivanhoe-2026", // Ivanhoe Village, Orlando, Nov 21
  "christkindlmarkt-2026": "agc-christkindlmarkt-2026", // American German Club, Dec 12 to 13
  "cape-coral-holiday-lighting-ceremony-2026": "cultural-park-theatre-holiday-lighting-2026", // Cultural Park Theatre, Cape Coral, Dec 4, same official page
  "north-port-poinsettia-parade-and-festival-2026": "north-port-poinsettia-parade-2026", // North Port, Dec 5
  "orlando-philharmonic-fierce-holiday-orlando-2026": "orlando-phil-fierce-holiday-2026", // Orlando Philharmonic, Nov 28, same official page
  "jim-brickman-christmas-celebration-sarasota-2026": "van-wezel-jim-brickman-a-christmas-celebration-2026", // Van Wezel, Sarasota, Dec 22
  "a-christmas-carol-ruth-eckerd-hall-clearwater-2026": "christmas-carol-ruth-eckerd-2026", // Ruth Eckerd Hall, Dec 22, same official page
  "winter-wonder-williams-park-st-petersburg-2026": "winterwonder-stpete-2026", // Williams Park, St. Petersburg, Nov 20 to Jan 3, same official page
  "oaks-by-the-bay-holiday-lights-panama-city-2026": "st-andrews-oaks-by-the-bay-lighting-2026", // Oaks by the Bay Park, Panama City, Nov 27 to Jan 2, same official page
  "pasco-celebration-of-lights-shady-hills-2026": "celebration-of-lights-concourse-2026", // The Concourse, Shady Hills, Nov 27 to Dec 27
  "community-nutcracker-jacksonville-2026": "communitynutcracker-jax-2026", // Community Nutcracker, Jacksonville, Dec 10 to 12
  "gumbo-limbo-aglow-boca-raton-2026": "boca-raton-gumbo-limbo-aglow-2026", // Gumbo Limbo Nature Center, Boca Raton, to Jan 2
  "holiday-nights-celebration-sunset-walk-kissimmee-2026": "sunset-walk-holiday-nights-2026", // Promenade at Sunset Walk, Kissimmee, to Dec 25, same official page
  "wonderland-circus-sarasota-2026": "utc-wonderland-circus-2026", // Nik Wallenda's Wonderland Circus, UTC Sarasota, Nov 21 to Jan 2, same official page
  "grand-boulevard-hometown-holiday-parade-2026": "grand-boulevard-holiday-parade-2026", // Grand Boulevard, Sandestin, Nov 20
  "fernandina-black-friday-pajama-party-tree-lighting-2026": "fernandina-tree-lighting-2026", // Downtown Fernandina Beach tree lighting, Nov 27
  "whiteys-christmas-boat-parade-fleming-island-2026": "whiteys-boat-parade-2026", // Whitey's Fish Camp, Fleming Island, Dec 19
  "mckee-jungle-lights-vero-beach-2026": "mckee-jungle-lights-2026", // McKee Botanical Garden, Vero Beach, Nov 29 to Jan 2
  "grand-illuminations-naples-2026": "venetian-village-grand-illuminations-2026", // Village Shops on Venetian Bay, Naples, Nov 21
  "holiday-on-the-bay-naples-2026": "venetian-village-holiday-on-the-bay-2026", // Village Shops on Venetian Bay, Naples, Dec 12, same official page
  "palm-coast-tree-lighting-ceremony-2026": "palm-coast-tree-lighting-2026", // Palm Coast, Nov 28, same official page
  "papa-joes-deck-the-hulls-boat-parade-islamorada-2026": "islamorada-deck-the-hulls-holiday-boat-parade-2026", // Islamorada, Dec 19
  "kikis-lighted-boat-parade-drone-show-little-torch-key-2026": "little-torch-key-kikis-lighted-boat-parade-2026", // Kiki's Sandbar, Little Torch Key, Dec 19
  "holiday-hootenanny-busch-wildlife-sanctuary-jupiter-2026": "busch-hootenanny-2026", // Busch Wildlife Sanctuary, Jupiter, Dec 19
  "nutcracker-magical-christmas-ballet-sarasota-2026": "van-wezel-nutcracker-magical-christmas-ballet-2026", // Van Wezel, Sarasota, Dec 29
  "cartin-tarpon-christmas-golf-cart-parade-2026": "tarpon-springs-cartin-tarpon-golf-cart-parade-2026", // Tarpon Springs, Dec 19
  "now-snowing-celebration-2026": "celebration-now-snowing-2026", // Celebration, nightly Nov 28 to Dec 31, same official page
  "snowfest-lake-mirror-2026": "lakeland-snowfest-2026", // Lake Mirror, Lakeland, Dec 5
  "eden-gardens-christmas-candlelight-open-house-2026": "eden-gardens-christmas-luminaries-2026", // Eden Gardens State Park, Santa Rosa Beach, Dec 5
  "first-coast-nutcracker-jacksonville-symphony-2026": "firstcoastnutcracker-jaxsymphony-2026", // Jacksonville Symphony, Dec 17 to 20
  "festival-of-trees-junior-league-space-coast-2026": "festival-of-trees-melbourne-2026", // Junior League of the Space Coast, Melbourne, Nov 21
  "oh-what-fun-holiday-festival-lake-nona-2026": "lake-nona-oh-what-fun-2026", // Lake Nona Town Center, Dec 4 to 20
  "festival-of-trees-arc-tampa-bay-clearwater-2026": "clearwater-festival-of-trees-2026", // The Arc Tampa Bay, Clearwater, Nov 20 to 22
  "nutcracker-magical-christmas-ballet-fort-myers-2026": "bbmann-nutcracker-magical-christmas-ballet-2026", // Barbara B. Mann Hall, Fort Myers, Dec 30, same official page
  "jacksonville-symphony-holiday-pops-2026": "jaxsymphony-holidaypops-2026", // Jacksonville Symphony, Dec 3 to 6
  "clearwater-bright-and-beautiful-tree-lighting-2026": "clearwater-bright-beautiful-tree-lighting-2026", // Clearwater, Nov 29, same official page
  "light-up-sistrunk-fort-lauderdale-2026": "light-up-sistrunk-2026", // Sistrunk Blvd, Fort Lauderdale, Dec 4
  "miracle-on-34th-street-radio-play-tampa-2026": "tamparep-miracle-on-34th-street-2026", // Tampa Rep, Dec 3 to 23, same official page
  "a-christmas-carol-van-wezel-sarasota-2026": "van-wezel-a-christmas-carol-at-van-wezel-2026", // Van Wezel, Sarasota, Dec 23
  "a-very-broadway-christmas-orlando-2026": "a-very-broadway-christmas-dr-phillips-2026", // Dr. Phillips Center, Orlando, Dec 23, same official page
  "naples-philharmonic-holiday-pops-2026": "artis-naples-holiday-pops-2026", // Artis Naples, Dec 17 to 20, same official page
  "saint-augustine-ballet-nutcracker-2026": "staug-ballet-nutcracker-2026", // Saint Augustine Ballet, Dec 18 to 20, same official page
  "a-very-broadway-christmas-sarasota-2026": "van-wezel-a-very-broadway-christmas-2026", // Van Wezel, Sarasota, Dec 21, same official page
  "st-lucie-ballet-nutcracker-stuart-2026": "stuart-lyric-nutcracker-2026", // Lyric Theatre, Stuart, Dec 18 to 20, same official page
  "stranahan-house-victorian-christmas-tours-fort-lauderdale-2026": "stranahan-victorian-christmas-2026", // Stranahan House, Fort Lauderdale, Dec 16 to 20, same official page
  "dance-alive-nutcracker-gainesville-2026": "gainesville-nutcracker-phillips-center-2026", // Phillips Center, Gainesville, Dec 18 to 20, same official page
  "winter-wonderland-at-the-ben-west-palm-beach-2026": "the-ben-winter-wonderland-2026", // The Ben, West Palm Beach, to Jan 3
  "cirque-musica-holiday-wonderland-sarasota-2026": "van-wezel-cirque-musica-holiday-wonderland-2026", // Van Wezel, Sarasota, Dec 20, same official page
  "noche-buena-port-st-lucie-2026": "psl-noche-buena-2026", // The Port District, Port St. Lucie, Dec 18
  "we-three-kings-irish-dance-christmas-daytona-beach-2026": "we-three-kings-peabody-2026", // Peabody Auditorium, Daytona Beach, Dec 18
  "next-generation-ballet-nutcracker-tampa-2026": "ngb-nutcracker-straz-2026", // Straz Center, Tampa, Dec 18 to 22, same official page
  "eola-wonderland-christmas-tree-show-2026": "lights-at-lake-eola-2026", // Lake Eola, Orlando, Dec 4 to Jan 6, same official page
  "luminary-nights-at-the-jupiter-inlet-lighthouse-2026": "jupiter-luminary-nights-2026", // Jupiter Inlet Lighthouse, Dec 11 to 19
});

// Lead decisions: the park after hours parties live in theme parks.
const RAIL_OVERRIDES = Object.freeze({ "mvmcp-2026": "theme-parks", "jollywood-nights-2026": "theme-parks" });

// The statewide headliners (lead packet v4): the only rows a non statewide
// rail may show as a Day trip past 150 mi. Research canonical ids.
export const CHRISTMAS_HEADLINER_RESEARCH_IDS = Object.freeze([
  "nights-of-lights-staug-2026", "gaylord-palms-ice-2026",
  "mvmcp-2026", "epcot-festival-holidays-2026", "epcot-candlelight-2026", "jollywood-nights-2026", "wdw-holiday-season-2026",
  "universal-holidays-2026", "universal-studios-holiday-parade-2026", "islands-adventure-grinchmas-2026",
  "seaworld-christmas-2026", "christmastown-buschgardens-2026", "legoland-christmas-bricktacular-2026",
  "dazzlingnights-leu-2026", "edison-ford-holiday-nights-2026", "naples-botanical-night-lights-2026", "selby-lights-in-bloom-2026",
  "nightgarden-fairchild-2026", "zoo-lights-miami-2026", "palm-beach-zoo-lights-2026", "pinecrest-gardens-nights-of-lights-2026",
  "fishermens-village-festival-of-lights-2026", "winterfest-boat-parade-2026", "pensacola-winterfest-2026",
  "christmas-reflections-defuniak-2026", "delray-100ft-tree-2026", "wpb-holiday-in-paradise-2026",
  "key-west-harbor-walk-of-lights-2026", "frrm-north-pole-express-2026", "dickens-on-centre-2026",
  "stetson-mansion-christmas-2026-2", "live-oak-suwannee-lights-2026", "enchant-st-petersburg-2026",
  "mckee-jungle-lights-2026", "ocala-wec-winter-wonderland-2026", "magic-of-lights-daytona-2026",
]);
const HEADLINERS = new Set(CHRISTMAS_HEADLINER_RESEARCH_IDS);

// The location corrections, keyed by RESEARCH id (the wf_events ids map
// through CHRISTMAS_DB_RESEARCH_IDS). Fort Myers Beach is watchlist now (2026
// not confirmed), so its viewing note stays in the data and is not published.
//
// ONE source for where a corrected listing is (live fix 2026-10-14: the pin
// moved but the Apple directions still read the wf_events address, "Marker
// 101, Banana River"). Each correction names the place, its street and town,
// and what kind of spot it is; applyChristmasCorrection() writes all of them
// (pin, venue, address, city, viewing label) onto the row, so the card, the
// event page, its map pin and its directions link cannot disagree.
const gainesvilleParade = CHRISTMAS_RESEARCH_UPDATES_2026["gainesville-very-gnv-holiday-parade-2026"];
export const CHRISTMAS_RESEARCH_CORRECTIONS = Object.freeze({
  "gulfport-boca-ciega-christmas-boat-parade-2026": GULFPORT_VIEW,
  "gainesville-very-gnv-holiday-parade-2026": Object.freeze({
    lat: 29.652015962918, lng: -82.319819245314, place_id: null,
    place: "University Avenue parade route", address: "620 E University Avenue, Gainesville, FL 32601", city: "Gainesville",
    viewing: "Route endpoint", coord_kind: "public_viewing", coord_source: "City of Gainesville parade route, US Census Geocoder TIGER line 6808903",
    visitFacts: {
      event_name: gainesvilleParade.event_name, short_title: gainesvilleParade.event_name,
      schedule_note: gainesvilleParade.schedule,
      card_hook: gainesvilleParade.why, parking_tip: gainesvilleParade.parking_access,
      source_url: gainesvilleParade.official_url, official_event_url: gainesvilleParade.official_url,
      end_time: null,
    },
  }),
  "deck-the-chairs-2026": Object.freeze({
    lat: 30.2902443, lng: -81.3894926, place_id: null, place: "Seawalk Pavilion and Latham Plaza",
    address: "75 1st Street North, Jacksonville Beach, FL 32250", city: "Jacksonville Beach",
    viewing: "Public viewing", coord_kind: "venue", coord_source: "osm:way/351754094",
  }),
  "kissimmee-festival-of-lights-parade-2026": Object.freeze({
    lat: 28.2950097, lng: -81.4074042, place_id: null, place: "Kissimmee City Hall",
    address: "101 Church Street, Kissimmee, FL 34741", city: "Kissimmee", viewing: "Festival",
    coord_kind: "venue", coord_source: "https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Tree-Lighting-Ceremony",
    visitFacts: {
      show_program_schedule: true,
      insider_tip: "For the kids’ activity zone and letters to Santa, start at City Hall. For the parade, pick a spot on Broadway, Sproule Street, Church Street or Stewart Avenue. The city held its tree lighting separately on November 28.",
      parking_tip: "Downtown road closures start at 2 PM. Park for free in the SunRail, Toho Square or County Courthouse garage and walk to City Hall or the parade route.",
    },
  }),
  // Winterfest publishes the 2026 spectator entrance, map point, arrival time and ticket tiers together.
  "winterfest-boat-parade-2026": Object.freeze({
    lat: 26.1197833, lng: -80.1080812, place_id: null, place: "Las Olas Intracoastal Promenade Park",
    address: "80 Las Olas Circle", city: "Fort Lauderdale", viewing: "Ticketed viewing", coord_kind: "public_viewing",
    coord_source: "https://winterfestparade.com/events/parade-viewing-area",
    visitFacts: {
      price_label: "Ticketed viewing area",
      insider_tip: "Gates at Las Olas Intracoastal Promenade Park open at 4 PM. The parade starts downtown at 6 PM and should reach the park around 6:30 PM. Seats cost $40 for adults and $30 for ages 4 to 12. Children 3 and under enter free.",
      pairing: "Plan to be east of the Las Olas Bridge by 6 PM. The viewing area has food vendors and family activities before the boats arrive.",
    },
  }),
  "cocoa-beach-boat-parade-2026": Object.freeze({ lat: 28.3243418, lng: -80.6164373, place_id: null, place: "Cove Park", address: "540 McNabb Pkwy", city: "Cocoa Beach", viewing: "Public viewing", coord_kind: "public_viewing", coord_source: "osm:way/10770052 (Cove Park, 540 McNabb Pkwy)" }),
  "palm-beach-boat-parade-2026": Object.freeze({ lat: 26.8736736, lng: -80.0649177, place_id: null, place: "Bert Winters Park", address: "13425 Ellison Wilson Rd", city: "Juno Beach", viewing: "Public viewing", coord_kind: "public_viewing", coord_source: "osm:way/545518471 (Bert Winters Park, official public viewing park)" }),
  "winter-park-christmas-parade-2026": Object.freeze({ lat: 28.5978454, lng: -81.3514572, place_id: "ChIJ3TSFiBBw54gRM5repItsIWI", place: "Central Park", address: "Park Ave", city: "Winter Park", viewing: "Public viewing", coord_kind: "public_viewing", coord_source: "owner authorized correction, 2026-10-09" }),
  "florida-botanical-gardens-holiday-lights-2026": Object.freeze({ lat: 27.8831, lng: -82.80861, place_id: null, place: "Florida Botanical Gardens", address: "12520 Ulmerton Rd", city: "Largo", viewing: "Entrance", coord_kind: "entrance", coord_source: "wikipedia:Florida_Botanical_Gardens" }),
});

// "Cove Park, 540 McNabb Pkwy": the words the card, the page, the pin and the
// directions all carry for a corrected listing.
export const christmasCorrectionPlaceLine = (fix) => (fix ? fix.place + ", " + fix.address : null);

// The fields a correction sets, every one of them, for any row shape.
export function applyChristmasCorrection(fix) {
  if (!fix) return {};
  return {
    ...fix.visitFacts,
    lat: fix.lat, lng: fix.lng, place_id: fix.place_id,
    venue: fix.place, address: fix.address, city: fix.city,
    viewing_label: fix.viewing + ": " + christmasCorrectionPlaceLine(fix),
    coord_kind: fix.coord_kind, coord_source: fix.coord_source,
  };
}

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
// No dashes as punctuation in user facing copy (owner rule); a hyphen inside
// a word (Flora-Bama, drive-thru) is spelling and stays.
const noDash = (s) => christmasCopy(String(s || "")) || "";

// Joins schedule pieces into one note. A piece that already ends a sentence
// keeps its own stop, so "December 25." + "6:30 p.m." never reads "25.. 6:30".
export function joinSentences(parts) {
  return (parts || []).map((p) => String(p ?? "").trim()).filter(Boolean)
    .reduce((acc, p) => (acc ? acc + (/[.!?]$/.test(acc) ? " " : ". ") + p : p), "");
}
const shortTitle = (name) => noDash(String(name || "").replace(/\s*\([^)]*\)\s*/g, " ")).trim();

// "5:30 PM to 9:30 PM ET" -> 17:30:00 / 21:30:00; CT rows get the Central zone.
function parseClock(text) {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([AP])\.?M\.?$/i.exec(String(text).trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (/p/i.test(m[3])) h += 12;
  return String(h).padStart(2, "0") + ":" + (m[2] || "00") + ":00";
}
export function parseResearchTimes(times) {
  const t = String(times || "");
  const zone = /\bCT\b|Central/.test(t) ? "America/Chicago" : null;
  const range = /(\d{1,2}(?::\d{2})?\s*[AP]\.?M\.?)\s*(?:to|until|-)\s*(\d{1,2}(?::\d{2})?\s*[AP]\.?M\.?)/i.exec(t);
  if (range) return { start_time: parseClock(range[1]), end_time: parseClock(range[2]), timezone: zone };
  const one = /^(?:starts?\s+|from\s+)?(\d{1,2}(?::\d{2})?\s*[AP]\.?M\.?)(?:\s*(?:ET|CT))?\s*$/i.exec(t.trim());
  if (one) return { start_time: parseClock(one[1]), end_time: null, timezone: zone };
  return { start_time: null, end_time: null, timezone: zone };
}

// "Select nights: Nov 7, 14 ...; Dec 5, 7 ...; Jan 3, 5" and "Nov 19 to 22, 27 to 29"
// -> dated nights inside [start, end]. Nov/Dec are 2026, Jan is 2027.
const MONTHS = { nov: ["2026", "11"], november: ["2026", "11"], dec: ["2026", "12"], december: ["2026", "12"], jan: ["2027", "01"], january: ["2027", "01"] };
// The part of a schedule that describes the event itself. When the first
// clause states the run without any select marker and "select" appears only
// in a later clause, that clause is about an add-on, never the event's own
// nights: "Nov 14, 2026 to Jan 3, 2027; Holiday Tour select dates Nov 14 to
// Jan 2" (Universal: the separately ticketed tour) or "Daily; ... live music
// on select nights" (2026-11-19: Universal read "Next night Jan 2" while the
// park celebration ran every night).
const SELECT_MARK = /select (?:nights|dates|days|evenings)|\bnights?:/i;
export function ownScheduleText(schedule) {
  return mainScheduleClause(schedule, SELECT_MARK);
}
// A run that crosses a month: "Dec 11 to Jan 4", "Nov 28, 2026 through Dec 2".
const CROSS_MONTH_RUN = /\b(nov(?:ember)?|dec(?:ember)?|jan(?:uary)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*\d{4})?\s*(?:to|-|–|—|through|thru)\s*(nov(?:ember)?|dec(?:ember)?|jan(?:uary)?)\.?\s+(\d{1,2})(?![\d:]|\s*[ap]\.?m\b)/gi;
const isoOf = (month, day) => month[0] + "-" + month[1] + "-" + String(day).padStart(2, "0");
export function parseSelectNights(schedule, start, end) {
  let s = ownScheduleText(schedule);
  if (!SELECT_MARK.test(s)) return null;
  const out = new Set();
  // Busch Gardens Christmas Town (2026-12-24): "Dec 11 to Jan 4" used to read as
  // the two nights Dec 11 and Jan 4, so Dec 12 to Jan 3 vanished and the page
  // said "Next Mon, Jan 4" on Christmas Eve. A cross-month run is every day in
  // it, EXCEPT the season envelope: a run that spans the row's whole start..end
  // ("Select dates Nov 13 to Jan 4 (Nov 13 to 15, ...)") says when the season
  // is, never which nights, and expanding it would make a select-dates event
  // nightly. Without both dates, a lone run is that envelope. A run named as a
  // closure ("except Dec 24 to Dec 31") is never open days.
  const runs = [], closed = [];
  s = s.replace(CROSS_MONTH_RUN, (whole, m1, d1, m2, d2, at, text) => {
    const a = MONTHS[m1.toLowerCase()], b = MONTHS[m2.toLowerCase()];
    const from = isoOf(a, Number(d1)), to = isoOf(b, Number(d2));
    // "except Dec 24 to Dec 31", "closed Dec 24 to Jan 1": a closure, never open days.
    const closure = /\b(?:except|excluding|closed|not|no|but)\b[^.;:]*$/i.test(text.slice(Math.max(0, at - 40), at));
    if (Number(d1) >= 1 && Number(d1) <= 31 && Number(d2) >= 1 && Number(d2) <= 31 && from < to) (closure ? closed : runs).push({ from, to });
    // Keep the closing month so bare days after the run ("Dec 11 to Jan 4, 6") stay in it.
    return " " + m2 + " ";
  });
  let month = null;
  // A day number is 1 or 2 digits standing alone: never part of a year (2026),
  // a clock (5:30, 7 PM) or a price ($25).
  const re = /(nov(?:ember)?|dec(?:ember)?|jan(?:uary)?)\b|(?<![\d:$.])(\d{1,2})(?![\d:]|\s*[ap]\.?m\b)(?:\s*(?:to|-|through)\s*(\d{1,2})(?![\d:]|\s*[ap]\.?m\b))?/gi;
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) { month = MONTHS[m[1].toLowerCase()]; continue; }
    if (!month) continue;
    const a = Number(m[2]), b = m[3] ? Number(m[3]) : a;
    if (!(a >= 1 && a <= 31 && b >= a && b <= 31)) continue;
    for (let day = a; day <= b; day++) out.add(isoOf(month, day));
  }
  for (const run of runs) {
    // Without both dates, a lone run with nothing else listed is the envelope
    // ("2025 ran select days Nov 28 to Dec 24"); two or more runs are real runs.
    const envelope = start && end ? run.from <= start && run.to >= end : runs.length === 1 && out.size === 0;
    if (envelope) continue;
    for (let day = run.from; day <= run.to; day = addDays(day, 1)) out.add(day);
  }
  const dates = [...out].filter((d) => (!start || d >= start) && (!end || d <= end) && !closed.some((c) => d >= c.from && d <= c.to)).sort();
  return dates.length >= 2 ? dates : null;
}

// Free only when the organizer says free (the research quotes it); a caveat
// that the price came from last year, a listing or a guess is not free.
const NOT_OFFICIAL_FREE = /unstated|not stated|does not state|2025|prior year|implies|per listings|third party|confirm|community calendar|journal|residents only|kits sold|unannounced|not out/i;
export function researchPrice(price) {
  const p = String(price || "").trim();
  // The words that say free in other ways, only where the text says it
  // (Fable audit, 2026-10-13): "complimentary", a leading "Parade free", and a
  // "$0 to" range (a real free option, labelled as an option, not free admission).
  if (!NOT_OFFICIAL_FREE.test(p)) {
    if (/^parade free\b/i.test(p)) return { kind: "free", label: "Free to watch", is_free: true };
    if (/^\$0 to\b/i.test(p)) return { kind: "free", label: "Free option", is_free: true };
    if (/\bcomplimentary\b/i.test(p) && !/\bnot complimentary\b/i.test(p)) return { kind: "free", label: "Free", is_free: true };
  }
  if (/^free\b/i.test(p) && !NOT_OFFICIAL_FREE.test(p)) {
    return { kind: "free", label: /free (?:to watch|from shore|for spectators)/i.test(p) ? "Free to watch" : "Free", is_free: true };
  }
  if (!p || /^(?:unannounced|tbd|not announced|unknown)/i.test(p) || /^free\b/i.test(p) || /not stated|unannounced|not (?:yet )?(?:published|posted|read)/i.test(p)) {
    return { kind: "unannounced", label: CHRISTMAS_PRICE_UNKNOWN_LABEL, is_free: null };
  }
  return { kind: "paid", label: "Ticketed", is_free: false };
}

export function researchAudience(row) {
  const age = String(row?.age || "");
  if (row?.audience === "adults-only" || /^(?:21|18)\+$/.test(age)) {
    const min = /^18\+$/.test(age) ? "18+" : "21+";
    return { audience: "adults-only", label: "Adults only (" + min + ")", minimum_age: Number(min.slice(0, 2)) };
  }
  if (row?.audience === "family" || /famil/i.test(age)) return { audience: "family", label: "Family", minimum_age: null };
  return { audience: "all-ages", label: "All ages", minimum_age: null };
}

function cityPoint(city) {
  const c = christmasCityCentre(city, "FL");
  if (c) return c;
  const key = Object.keys(CHRISTMAS_CITY_POINTS).find((name) => name.toLowerCase() === String(city || "").trim().toLowerCase());
  return key ? { lat: CHRISTMAS_CITY_POINTS[key][0], lng: CHRISTMAS_CITY_POINTS[key][1] } : null;
}

// One research row -> the wf_events shaped row the collection reads.
export function researchEvent(row) {
  if (!row || !row.id) return null;
  // The STATE decides (Fable audit): a confirmed season with no official dates
  // is undated even when a third party printed a date.
  const undated = row.state === "confirmed_season_undated";
  const start = !undated && DATE_RX.test(String(row.start_date || "")) ? row.start_date : null;
  const end = !undated && DATE_RX.test(String(row.end_date || "")) ? row.end_date : null;
  // A multi week run whose closing date is not published keeps an open end
  // (shown until the season ends, labelled), never end = start, never invented.
  const MULTI_WEEK = /\b(?:through|thursdays|fridays|saturdays|sundays|opens|nightly|daily|weekends|season|select)\b/i;
  const closingUnannounced = !!(start && !end && MULTI_WEEK.test(String(row.schedule || "")));
  const clock = parseResearchTimes(row.times);
  // A checked-in, source-cited day list (lib/eventOccurrences.js registries)
  // outranks a parse of the research prose, which may quote a third party.
  // The select-nights FLAG still comes from the prose: a registry day list for a
  // garden open every night but three is not "select nights only".
  const parsedNights = parseSelectNights(row.schedule, start, end);
  const nights = verifiedRegistryDatesFor({ event_id: row.id, slug: row.id, start_date: start, end_date: end }) || parsedNights;
  const price = researchPrice(row.price);
  const who = researchAudience(row);
  let lat = Number.isFinite(row.lat) ? row.lat : null, lng = Number.isFinite(row.lng) ? row.lng : null;
  let approx = row.coord_approx === true || row.coord_kind === "city_approx";
  let coordSource = row.coord_source || null;
  if (lat == null || lng == null) {
    const p = cityPoint(row.city);
    if (p) { lat = p.lat; lng = p.lng; approx = true; coordSource = "US Census 2023 Gazetteer city point (approximate)"; }
  }
  const fix = CHRISTMAS_RESEARCH_CORRECTIONS[row.id] || null;
  const rail = RAIL_OVERRIDES[row.id] || row.primary_rail;
  const out = {
    event_id: row.id, slug: row.id, christmas_research_id: row.id,
    event_name: noDash(row.event_name), short_title: shortTitle(row.event_name),
    christmas_state: row.state, christmas_rail: rail,
    christmas_categories: Array.isArray(row.categories) ? row.categories.slice() : [],
    region: row.region || null, county: row.county || null,
    start_date: start, end_date: end || (start && !closingUnannounced ? start : null),
    season_undated: undated, closing_unannounced: closingUnannounced,
    start_time: clock.start_time, end_time: clock.end_time, ...(clock.timezone ? { timezone: clock.timezone } : {}),
    occurrence_dates: nights || undefined, select_nights: row.select_nights === true || !!parsedNights || /select (?:nights|dates|days|evenings)/i.test(ownScheduleText(row.schedule)),
    overnight: row.overnight === true, timed_entry: row.timed_entry === true,
    schedule_note: noDash(joinSentences([row.schedule, row.times && !/^unannounced$/i.test(row.times) ? row.times : null])),
    city: row.city, state: "FL",
    ...(row.category ? { category: row.category } : {}),
    ...(row.subcategory ? { subcategory: row.subcategory } : {}),
    ...(row.address ? { address: row.address } : {}),
    venue: noDash(row.venue_name) || null,
    lat, lng,
    place_id: row.place_id || null,
    ...(approx ? { approxLocation: true } : {}),
    coord_kind: row.coord_kind || (approx ? "city_approx" : null),
    coord_source: coordSource,
    is_free: price.is_free, price_band: price.kind === "free" ? "free" : null,
    price_kind: price.kind, price_label: price.label, price_note: noDash(row.price),
    audience: who.audience, audience_label: who.label, minimum_age: who.minimum_age,
    official_event_url: row.official_url || null, official_ticket_url: /^https:\/\//.test(String(row.ticket_url || "")) ? row.ticket_url : null,
    card_hook: noDash(row.why) || null,
    organizer: noDash(row.organizer) || null,
    event_status: "scheduled", source_tier: 2, verification_confidence: "high",
    last_checked: row.last_checked || null,
    tags: [...new Set(["christmas", ...(Array.isArray(row.categories) ? row.categories : []), ...(Array.isArray(row.tags) ? row.tags : [])])],
    exceptional: HEADLINERS.has(row.id),
    ...row.visitFacts,
  };
  if (!fix) return withChristmasPhoto(out, row.id);
  const fixed = { ...out, ...applyChristmasCorrection(fix) };
  delete fixed.approxLocation;
  return withChristmasPhoto(fixed, row.id);
}

// The research rows, canonical only (aliases folded in, categories unioned,
// missing fields filled from the duplicate).
function canonicalResearch() {
  const byId = new Map(RAW.map((row) => [row.id, row]));
  const out = new Map();
  for (const row of RAW) {
    const target = CHRISTMAS_RESEARCH_ALIASES[row.id] || row.id;
    if (!byId.has(target)) continue;
    const base = out.get(target) || { ...byId.get(target) };
    if (target !== row.id) {
      for (const [k, v] of Object.entries(row)) if (!["state", "exclusion_reason", "missing"].includes(k) && (base[k] === null || base[k] === undefined || base[k] === "") && v !== null && v !== "") base[k] = v;
      base.categories = [...new Set([...(base.categories || []), ...(row.categories || [])])];
      base.duplicate_ids = [...(base.duplicate_ids || []), row.id];
    }
    out.set(target, base);
  }
  return [...out.values()];
}
const CANONICAL = canonicalResearch();
export const CHRISTMAS_RESEARCH_CANONICAL = Object.freeze(CANONICAL.map((row) => Object.freeze(row)));
export const CHRISTMAS_PUBLISHED_RESEARCH = Object.freeze(CANONICAL.filter((row) => CHRISTMAS_PUBLISHED_STATES.includes(row.state)).map(researchEvent).filter(Boolean).map((row) => Object.freeze(row)));

function listingPages(row) {
  return [row?.official_event_url, row?.official_ticket_url, row?.source_url, row?.url].map(christmasOfficialPage).filter(Boolean);
}

function datesOverlap(candidate, research) {
  const start = candidate?.start_date;
  const other = research?.start_date;
  if (!start || !other) return false;
  const end = candidate.end_date || start;
  const otherEnd = research.end_date || other;
  return start <= otherEnd && other <= end;
}

// Before a new wf_events slug is created, decide whether the Christmas research
// list already has this event. Same official page, or the same town and an
// overlapping date plus a close name or venue. The kept database id of a pair
// already linked below is not a new twin. Pure.
export function christmasResearchMatchForNewEvent(candidate) {
  if (!candidate || typeof candidate !== "object") return null;
  const ownId = String(candidate.event_id || candidate.slug || "");
  const pages = new Set(listingPages(candidate));
  const city = String(candidate.city || "").trim().toLowerCase();
  let best = null;
  for (const row of CHRISTMAS_PUBLISHED_RESEARCH) {
    const samePage = listingPages(row).some((page) => pages.has(page));
    const sameCity = !!city && city === String(row.city || "").trim().toLowerCase();
    const overlap = datesOverlap(candidate, row);
    const nameSim = christmasTitleSimilarity(candidate.event_name || candidate.title, row.event_name);
    const venueSim = christmasTitleSimilarity(candidate.venue || candidate.venue_name, row.venue);
    const byPlace = sameCity && overlap && (nameSim >= 0.5 || venueSim >= 0.5);
    if (!samePage && !byPlace) continue;
    const keep = Object.keys(CHRISTMAS_DB_RESEARCH_IDS).find((dbId) => (CHRISTMAS_RESEARCH_ALIASES[CHRISTMAS_DB_RESEARCH_IDS[dbId]] || CHRISTMAS_DB_RESEARCH_IDS[dbId]) === row.event_id);
    if (ownId && (ownId === row.event_id || ownId === row.slug || ownId === keep)) continue;
    const score = (samePage ? 3 : 0) + nameSim + venueSim;
    if (!best || score > best.score) {
      best = {
        researchId: row.event_id,
        reason: samePage ? "official-url" : (nameSim >= 0.5 ? "town-date-name" : "town-date-venue"),
        similarity: Math.round(Math.max(nameSim, venueSim) * 100) / 100,
        score,
      };
    }
  }
  if (!best) return null;
  return { researchId: best.researchId, reason: best.reason, similarity: best.similarity };
}

// Row level twins (December 25, 2026 sweep). The card check in
// scripts/check-christmas-twins-live.mjs only sees rows the Christmas browse
// already treats as Christmas, so 56 wf_events rows the event coverage routine
// added under a new slug (Conch Tour Train at $34.95 beside the research page
// at $32.25) were never compared. This reads the wf_events rows themselves:
// each unclaimed row that matches an unclaimed published research listing
// (christmasResearchMatchForNewEvent: same official page, or same town, dates
// and name or venue) is a second page for one event until it is folded
// (CHRISTMAS_DB_RESEARCH_IDS) or reviewed as distinct (REVIEWED_DISTINCT).
// A called off row is left out: its page is a status page, never a redirect
// target. A row matching a research listing another row already claimed is a
// wf_events duplicate of its own kind, returned apart so it is reported, not
// folded twice.
export function unclaimedResearchRowTwins(dbRows, { reviewedDistinct = REVIEWED_DISTINCT } = {}) {
  const twins = [];
  const dbDuplicates = [];
  for (const row of Array.isArray(dbRows) ? dbRows : []) {
    if (!row || typeof row !== "object") continue;
    const id = String(row.event_id || row.slug || "");
    if (!id || CHRISTMAS_DB_RESEARCH_IDS[id] || CANONICAL.some((r) => r.id === id)) continue;
    if (["cancelled", "canceled", "postponed"].includes(String(row.event_status || "").toLowerCase())) continue;
    const match = christmasResearchMatchForNewEvent(row);
    if (!match || reviewedDistinct.has(pairKey(id, match.researchId))) continue;
    const entry = { dbId: id, researchId: match.researchId, reason: match.reason, similarity: match.similarity, key: pairKey(id, match.researchId) };
    (DB_CLAIMED.has(match.researchId) ? dbDuplicates : twins).push(entry);
  }
  return { twins, dbDuplicates };
}

// The watchlist: recurring traditions not yet confirmed for 2026 (never in rails or date filters).
export const CHRISTMAS_WATCHLIST_2026 = Object.freeze(CANONICAL.filter((row) => row.state === "recurring_unconfirmed").map((row) => Object.freeze({
  id: row.id, event_name: noDash(row.event_name), city: row.city, region: row.region || null,
  official_url: row.official_url || null, missing: noDash(row.missing) || "2026 dates not posted on the official page",
  last_checked: row.last_checked || null, primary_rail: row.primary_rail,
})));

// Visitor details for existing database listings that have no research twin.
const DATABASE_VISIT_FACTS = {
  "luminosa-jungle-island-miami-2026": {
    official_event_url: "https://luminosamiamitickets.com/",
    official_ticket_url: "https://feverup.com/m/788189",
    source_url: "https://feverup.com/m/788189",
    schedule_note: "The organizer’s ticket calendar lists timed entry on Christmas Day. Check the selected session before you travel.",
  },

  "dtolive-holidays-lake-eola-2026": {
    schedule_note: "The City of Orlando canceled the December 13 Lake Eola performances for weather. Remaining dates on the city schedule are December 18, 19 and 20.",
    official_event_url: "https://www.downtownorlando.com/Fun/Things-to-Do/Downtown-for-the-Holidays",
  },

  "alafia-lighted-boat-parade-2026": {
    is_free: true,
    price_band: "free",
    admission_offer: "free_admission",
    card_hook: "Watch the decorated boats from the Riverview Civic Center. Spectators enter free without registration.",
    schedule_note: "Saturday, December 5, 2026, from 4 to 7 p.m. Eastern. The boats make their first close pass by the Riverview Civic Center around 6 p.m. Head inside the Civic Center for photos with Santa. Food is available for a donation.",
    insider_tip: "Park entry is free. If you want to vote in the chili cook-off inside the Civic Center, the optional donation is $5.",
    parking_tip: "Park at First Baptist of Riverview, 8626 US Highway 301 South, Riverview, and take the 55 Rides shuttle to the Riverview Civic Center.",
    parking_links: [
      { label: "Hillsborough County spectator information", url: "https://hcfl.gov/events/alafia-lighted-boat-parade" },
      { label: "Rotary parade schedule, shuttle and chili cook-off", url: "https://www.alafiaboatparade.com/" },
    ],
  },
  "christmas-in-cortez-2026": {
    why_go: "Families can make holiday crafts and play lawn games on the Florida Maritime Museum grounds, then visit Santa inside the Cortez Cultural Center at 11655 Cortez Road West, Cortez, FL 34215.",
    insider_tip: "Christmas in Cortez runs from noon to 3 p.m. Eastern on Saturday, December 12. Music on the Porch is a separate program from 2 to 4 p.m. on the schoolhouse front porch at 4415 119th Street West. The schoolhouse interior stays closed for rehabilitation.",
    parking_tip: "There is no event parking at the museum. The organizer lists the F.I.S.H. Preserve on Cortez Road for overflow parking. Search for “FISH Parking, Cortez, FL” in Google or Apple Maps.",
    parking_links: [
      { label: "Museum’s Christmas in Cortez parking information", url: "https://www.floridamaritimemuseum.org/christmas-in-cortez" },
      { label: "Museum’s Music on the Porch schedule", url: "https://www.floridamaritimemuseum.org/upcoming-events" },
    ],
    driving_destination: {
      name: "F.I.S.H. Preserve overflow parking", address: "FISH Parking, Cortez, FL",
      // Pin coordinates from the museum’s linked FISH Parking map, separate from the schoolhouse.
      lat: 27.4670822, lng: -82.6783617,
    },
  },
  "holidays-in-paradise-bridge-street-2026": {
    is_free: true,
    price_band: "free",
    admission_offer: "free_admission",
    visit_schedule: { weekdays: [6], timezone: "America/New_York", label: "Saturdays" },
    card_hook: "Come December 5 or 19 for the holiday train. Pick December 12 for a hay wagon or December 26 for the skating rink and mechanical Rudolph.",
    schedule_note: "Free entry on Saturdays, November 21 through December 26, from 2 to 8 p.m. Eastern on Historic Bridge Street in Bradenton Beach. On December 5, look for snow, the Snow Queen and Santa’s Holiday Express Train.",
    insider_tip: "For Santa and Mrs. Claus, visit December 5, 12 or 19 between 4:30 and 8 p.m. On those three Saturdays, you can also watch candy cane making from 5 to 7 p.m. at The Fudge Factory, 117 Bridge St., Bradenton Beach, FL 34217. The December 26 lineup includes a hay wagon, skating rink and mechanical Rudolph.",
    parking_tip: "If you take the ferry, check your return destination before you set out. The last published departure from Bridge Street Pier to Coquina Beach is 5:30 p.m. The 8:30 p.m. departure goes to Bradenton Riverwalk. Check Gulf Islands Ferry for your date and return seats, and reach the dock 15 minutes before departure.",
    official_event_url: "https://amisouthend.com/holidays",
    source_url: "https://business.manateechamber.com/events/details/ami-south-end-presents-sundown-get-down-holidays-in-paradise-12-05-2026-58950?calendarMonth=2026-12-01",
  },
  "european-holiday-market-palmetto-2026": {
    start_time: "10:00:00",
    end_time: "18:00:00",
    schedule_note: "The market opens every day from 10 a.m. to 6 p.m. Eastern, Wednesday, December 2 through Sunday, December 6.",
    visit_schedule: { weekdays: [3, 4, 5, 6, 0], timezone: "America/New_York" },
    visit_cost: { entry: 10, fees_note: "General admission at the door. Children ages 12 and under enter free." },
    official_event_url: "https://www.europeanholidaymarket.com/information/",
    source_url: "https://www.europeanholidaymarket.com/information/tickets/",
  },
  "kissimmee-festival-of-lights-2026": {
    start_time: null,
    end_time: null,
    show_program_schedule: true,
    schedule_note: "The downtown lights shine nightly from dusk into the late evening.",
    insider_tip: "The opening ceremony at City Hall on November 28 ran from 6:30 to 9:30 PM ET. The city scheduled the tree lighting for 7:45 PM. Snow at Lakefront Park is offered on specific dates. The downtown parade is a separate event on December 12.",
    source_url: "https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Tree-Lighting-Ceremony",
  },
};

// A research read that found no 2026 dates (confirmed_season_undated) is a
// snapshot: the organizer can post dates later. A wf_events row re-verified
// against the organizer AFTER that read, holding a start date and a status the
// event page renders, is the fresher fact, so the merge keeps its dates
// instead of blanking them. SEO crawl 2026-12-04: Miracle on Orange, Winter
// Village Tampa, ZOOLights Jacksonville and Lights 4 Hope read "dates not
// announced yet" with no Event JSON-LD while wf_events held their dates,
// verified that morning. A row with no verification newer than the research
// read keeps the research rule (never a third party date). Pure.
export function christmasDbDatedSinceResearch(db, research) {
  if (!db || !research || !research.season_undated || !db.start_date) return false;
  if (db.event_status !== "scheduled" && db.event_status !== "sold_out") return false;
  const verified = String(db.last_verified_at || "").slice(0, 10);
  const checked = String(research.last_checked || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(verified) && /^\d{4}-\d{2}-\d{2}$/.test(checked) && verified > checked;
}

// wf_events rows + research -> one row per experience. Pure; never mutates input.
export function mergeChristmasResearch(databaseRows) {
  const dbRows = Array.isArray(databaseRows) ? gulfportListingRows(databaseRows.filter(Boolean)) : [];
  const researchById = new Map(CANONICAL.map((row) => [row.id, row]));
  const publishedById = new Map(CHRISTMAS_PUBLISHED_RESEARCH.map((row) => [row.event_id, row]));
  const claimed = new Set();
  // Checked-in facts may hold an older ticket status. A row the daily sweep has
  // called off keeps the sweep's word, or the cancelled event comes back.
  const keepCalledOff = (db, row) => (eventCalledOff(db) && !eventCalledOff(row)
    ? { ...row, event_status: db.event_status, ticket_status: db.ticket_status } : row);
  const mergeRow = (db) => {
    const rid = CHRISTMAS_RESEARCH_ALIASES[CHRISTMAS_DB_RESEARCH_IDS[db.event_id]] || CHRISTMAS_DB_RESEARCH_IDS[db.event_id] || (researchById.has(db.event_id) ? (CHRISTMAS_RESEARCH_ALIASES[db.event_id] || db.event_id) : null);
    if (!rid || !researchById.has(rid)) {
      const facts = DATABASE_VISIT_FACTS[db.event_id];
      return facts ? { ...db, ...facts } : db;
    }
    const research = researchById.get(rid);
    if (!CHRISTMAS_PUBLISHED_STATES.includes(research.state)) {
      claimed.add(rid);
      // SEO crawl 2026-12-04: a watchlist read from October ("recurring,
      // dates not confirmed") hid wf_events rows the daily sweep has since
      // verified as scheduled with dates (Fort Myers Beach and Destin boat
      // parades, DeLand and Sebastian parades): out of the sitemap and the
      // Christmas lists. The newer verified row stands as a plain listing.
      // A research row EXCLUDED on purpose keeps its exclusion.
      if (research.state === "recurring_unconfirmed" && christmasDbDatedSinceResearch(db, { season_undated: true, last_checked: research.last_checked })) {
        const facts = DATABASE_VISIT_FACTS[db.event_id];
        return facts ? { ...db, ...facts } : db;
      }
      return { ...db, christmas_state: research.state, christmas_research_id: rid, christmas_rail: null, christmas_excluded: true };
    }
    const r = publishedById.get(rid);
    claimed.add(rid);
    const fix = CHRISTMAS_RESEARCH_CORRECTIONS[rid] || null;
    const hasCoords = Number.isFinite(Number(db.lat)) && db.lat != null && Number.isFinite(Number(db.lng)) && db.lng != null;
    // The organizer posted dates after the research read: the verified row's schedule leads.
    const dbDated = christmasDbDatedSinceResearch(db, r);
    const undated = r.season_undated && !dbDated;
    const out = {
      ...db,
      christmas_research_id: rid, christmas_state: r.christmas_state, christmas_rail: r.christmas_rail,
      christmas_categories: r.christmas_categories, region: r.region, season_undated: undated,
      start_date: dbDated ? db.start_date : (r.start_date || db.start_date),
      end_date: dbDated ? (db.end_date || null) : r.season_undated ? db.end_date : (r.closing_unannounced ? (db.end_date || null) : (r.end_date || db.end_date)),
      closing_unannounced: dbDated ? false : !!(r.closing_unannounced && !db.end_date),
      start_time: dbDated ? (db.start_time || null) : (r.start_time || db.start_time || null), end_time: dbDated ? (db.end_time || null) : (r.end_time || db.end_time || null),
      ...(r.timezone && !dbDated ? { timezone: r.timezone } : {}),
      // Busch Gardens Christmas Town (2026-12-24): the official calendar's day list
      // is registered under the wf_events slug, not the research id, and lost to a
      // third-party list. The verified registry for THIS listing wins.
      occurrence_dates: dbDated ? db.occurrence_dates : (verifiedRegistryDatesFor({
        event_id: db.event_id, slug: db.slug,
        start_date: r.start_date || db.start_date, end_date: r.season_undated ? db.end_date : (r.end_date || db.end_date),
      }) || r.occurrence_dates || db.occurrence_dates), select_nights: dbDated ? !!db.select_nights : (r.select_nights || db.select_nights),
      overnight: r.overnight, timed_entry: r.timed_entry,
      schedule_note: dbDated ? (db.schedule_note || null) : (r.schedule_note || db.schedule_note),
      is_free: r.is_free, price_band: r.price_band, price_kind: r.price_kind, price_label: r.price_label, price_note: r.price_note,
      audience: r.audience, audience_label: r.audience_label, minimum_age: r.minimum_age ?? db.minimum_age ?? null,
      official_event_url: db.official_event_url || r.official_event_url, official_ticket_url: db.official_ticket_url || r.official_ticket_url,
      organizer: db.organizer || r.organizer || null,
      card_hook: db.card_hook || r.card_hook, last_checked: r.last_checked, exceptional: r.exceptional,
      tags: [...new Set([...(Array.isArray(db.tags) ? db.tags : []), ...r.tags])],
      ...research.visitFacts,
    };
    if (undated) { out.start_date = null; out.end_date = null; }
    if (fix) { Object.assign(out, applyChristmasCorrection(fix)); delete out.approxLocation; }
    else if (!hasCoords) Object.assign(out, { lat: r.lat, lng: r.lng, place_id: db.place_id || r.place_id, coord_kind: r.coord_kind, coord_source: r.coord_source, ...(r.approxLocation ? { approxLocation: true } : {}) });
    // The venue's real photo (owner, 2026-10-14): a wf_events row with no
    // place_id takes the research row's, which data/christmas-venue-matches.json
    // ties to a wf_inventory venue in the same city (check-christmas-venue-matches).
    if (!out.place_id && r.place_id) out.place_id = r.place_id;
    return db.hero_image ? out : withChristmasPhoto(out, rid);
  };
  const merged = dbRows.map((db) => keepCalledOff(db, mergeRow(db)));
  const dbSlugs = new Set(dbRows.map((row) => row.slug).filter(Boolean));
  const fresh = CHRISTMAS_PUBLISHED_RESEARCH.filter((row) => !claimed.has(row.event_id)).map((row) => {
    if (!dbSlugs.has(row.slug)) return { ...row };
    // A different wf_events event already owns this slug: the research page
    // lives at slug + CHRISTMAS_SLUG_SUFFIX, which the page lookup, the card's
    // detailHref and the sitemap all resolve the same way.
    console.warn("[christmasResearch] slug collision with wf_events, using the suffixed page", { slug: row.slug });
    return { ...row, slug: row.slug + CHRISTMAS_SLUG_SUFFIX };
  });
  return [...merged, ...fresh];
}

// A wf_events row whose research twin is watchlist or excluded: its page
// stays up for link health, honestly labelled (lib/christmasEventPage.js), and
// it leaves the sitemap. Pure.
export function isChristmasWatchlistTwin(row) {
  if (!row || !row.event_id) return false;
  return mergeChristmasResearch([row])[0]?.christmas_excluded === true;
}

// The wf_events sitemap rows minus the watchlist twins' pages. Pure.
export function withoutChristmasWatchlistTwins(sitemapRows, databaseRows, siteUrl) {
  const twin = new Set((Array.isArray(databaseRows) ? databaseRows : []).filter(isChristmasWatchlistTwin).map((row) => siteUrl + "/florida-events/" + encodeURIComponent(row.slug)));
  return (sitemapRows || []).filter((row) => !twin.has(row.url));
}

// Research rows that belong to a wf_events row: their page is the wf_events
// page (one canonical URL per experience), never a second research page.
const DB_CLAIMED = new Set(Object.values(CHRISTMAS_DB_RESEARCH_IDS).map((id) => CHRISTMAS_RESEARCH_ALIASES[id] || id));
export const isDbClaimedResearchId = (id) => DB_CLAIMED.has(id);

// mergeChristmasResearch for a LIVE wf_events read. A research row that a
// wf_events row claims shows only through that row: when the read succeeded
// (rows present) and the claiming row is not in it, the event is not live
// (postponed, cancelled or finished), so its research twin is dropped too.
// December 4, 2026 site crawl: the suspended Central Florida Zoo lantern
// festival still listed on "Orlando tonight" and linked to a 404. An empty
// read (build time, outage) keeps the research rows as the fallback.
export function mergeLiveChristmasResearch(databaseRows) {
  const rows = Array.isArray(databaseRows) ? databaseRows.filter(Boolean) : [];
  const merged = mergeChristmasResearch(rows);
  if (!rows.length) return merged;
  const dbIds = new Set(rows.map((row) => row.event_id).filter(Boolean));
  return merged.filter((row) => dbIds.has(row.event_id) || !isDbClaimedResearchId(row.event_id));
}

export const CHRISTMAS_SLUG_SUFFIX = "-christmas";

// One published research listing by slug, for the event page fallback. The
// page only gets here after wf_events had no row for the slug, so a suffixed
// slug (a collision page) resolves to its research row with that slug.
export function christmasResearchEventBySlug(slug) {
  const want = String(slug || "");
  const exact = CHRISTMAS_PUBLISHED_RESEARCH.find((row) => row.slug === want && !DB_CLAIMED.has(row.event_id));
  if (exact) return exact;
  if (!want.endsWith(CHRISTMAS_SLUG_SUFFIX)) return null;
  const base = want.slice(0, -CHRISTMAS_SLUG_SUFFIX.length);
  const row = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.slug === base && !DB_CLAIMED.has(r.event_id));
  return row ? { ...row, slug: want } : null;
}

// wf_events slugs that are ALSO the slug of a published, unclaimed research
// row. Each one renders the database page at the slug and a second research
// page at slug + "-christmas" (and in the sitemap), which splits Google's
// ranking. The browse merge folds them into one card, so the twin canary's
// card check cannot see them; check-christmas-twins-live calls this on the
// live rows (SEO engine, 2026-12-11: ten such pairs from the Dec 5 to 8
// coverage runs). Same event: claim the id in CHRISTMAS_DB_RESEARCH_IDS and
// fold the suffix in CHRISTMAS_RESEARCH_ALIASES. Pure; reports, never merges.
export function unclaimedSameIdResearchSlugs(dbSlugs) {
  const db = new Set([...(dbSlugs || [])].filter(Boolean).map(String));
  return CHRISTMAS_PUBLISHED_RESEARCH
    .filter((row) => db.has(row.slug) && !DB_CLAIMED.has(row.event_id))
    .map((row) => row.slug)
    .sort();
}

// Sitemap rows for the research-only event pages that are still current
// (an undated season stays through the end of the season).
function researchSitemapEntry(siteUrl, slug, lastChecked) {
  const lastModified = eventPageLastModified(lastChecked ? new Date(lastChecked + "T12:00:00Z") : null);
  return { url: siteUrl + "/florida-events/" + encodeURIComponent(slug), ...(lastModified ? { lastModified } : {}) };
}

export function christmasResearchSitemapRows(siteUrl, today, dbSlugs = new Set()) {
  const published = CHRISTMAS_PUBLISHED_RESEARCH
    .filter((row) => !DB_CLAIMED.has(row.event_id))
    .map((row) => (dbSlugs.has(row.slug) ? { ...row, slug: row.slug + CHRISTMAS_SLUG_SUFFIX } : row))
    .filter((row) => (row.season_undated || (row.closing_unannounced && !row.end_date) ? today <= CHRISTMAS_SEASON_END : (row.end_date || row.start_date || "") >= today))
    // 2026-12-05: the later of the research check and the day the shared event
    // page last changed for every event (lib/eventPageUpdated.js). 289 of these
    // pages said "Oct 13" while their titles, FAQ and links changed in Nov and Dec.
    .map((row) => researchSitemapEntry(siteUrl, row.slug, row.last_checked));
  // A canceled listing can keep a status page in the sitemap through an
  // explicit current window (status_until) without joining browse or rails.
  // The URL itself is not removed when the window ends.
  const seen = new Set(published.map((row) => row.url));
  const status = CHRISTMAS_RESEARCH_CANONICAL
    .filter((row) => row && row.state === "excluded" && row.cancellation_note && row.status_until && String(today) <= String(row.status_until) && !DB_CLAIMED.has(row.id))
    .map((row) => researchSitemapEntry(siteUrl, row.id, row.last_checked))
    .filter((row) => !seen.has(row.url));
  return [...published, ...status];
}
