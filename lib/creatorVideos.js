// lib/creatorVideos.js — curated creator-video associations (Phase 1).
//
// UGC social proof + creator referral on the place DETAIL SHEET, which is a
// noindex client surface (see app/p/[id]/page.js:32). So a featured creator's
// benefit HERE is clicks/traffic to their video, not SEO — we credit them by
// handle and link out to their real video, keeping the referrer so the visit
// attributes to Wayfind in their analytics. NO JSON-LD lives here; VideoObject /
// ItemList schema is exclusively a /trending/[city] concern (Phase 2/3, indexable).
//
// Keyed to the SAME id the app already uses for a place (place.id — a Google
// place_id, an "fsq:..." id, or a synthetic id; stored verbatim, prefix included).
// Hand-curated entries that don't carry an id may match by name (+ an optional
// city token), which keeps curation practical. Client-safe, zero deps.

// v9 (2026-09-02, WO9 bundle fix) — PLATFORM/PLATFORM_RGB moved to their own
// file, lib/creatorPlatforms.js, and re-exported here unchanged so every
// existing importer of these two names from THIS module keeps working. See
// that file's header for why: CreatorCardMark.js (eager on "/") only ever
// needed these two small constants, not the registry below.
export { PLATFORM, PLATFORM_RGB } from "./creatorPlatforms.js";
import { createCreatorPlaceIndex, normCreatorText as norm, resolveCreatorEntry } from "./creatorMatch.js";
import { isIndependentCreator, isOwnedCreator } from "./creatorIndependence.js";
import { normalizeEntry, videoSeasons, metroForCity, groupForCity, CITY_METRO } from "./creatorTaxonomy.js";

// Each entry: { key, placeId?, match?: { name, city? }, videos: [video, ...] }
//   video: { platform, url, creator?, caption?, thumbnail?, views?, postedAt? }
// `key` is a stable id the server-only lib/trending.js joins on (so blurbs/addresses
// for the indexable pages live there, not in this client-bundled module).
// A place resolves its curated videos by placeId first, then by name (+ city token).
// `caption` is ALWAYS Wayfind's own words, never the creator's verbatim caption
// (copyright + duplicate-content); the credit + link-out is how the creator benefits.
const CURATED = [
  // Owner permalink intake, 2026-12-06. Native Reel signage reads Casa Origen
  // Farm Kitchen at 937; the caption names St. Pete.
  // Ledger: docs/curation/casa-origen-2026-12-06.md.
  { key: "casa-origen-farm-kitchen-st-petersburg", placeId: "wfadd_casa_origen_farm_kitchen_st_petersburg",
    match: { name: "Casa Origen Farm Kitchen", city: "St. Petersburg" },
    address: "937 Central Ave, St. Petersburg, FL 33705", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DgTYgAGAM5b/", creator: "lexinoelv" }] },
  // Owner screenshot and permalink intake, 2026-11-17.
  // Exact place-card associations; dates and current themes are not sourced
  // from these posts. Ledger: docs/curation/place-card-reels-2026-11-17.md.
  { key: "the-sail-plaza-tampa", placeId: "ChIJM605C43EwogRiqZSZufgi_8",
    match: { name: "The Sail Plaza", city: "Tampa" },
    address: "333 S Franklin St, Tampa, FL 33602", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfxspoqJhjz/", creator: "thesailtampa", seasons: ["christmas"] }] },
  { key: "bens-soft-pretzels-st-augustine", placeId: "wfadd_bens_soft_pretzels_st_augustine",
    match: { name: "Ben's Soft Pretzels", city: "St. Augustine" },
    address: "54 St. George St, St. Augustine, FL 32084", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Df07nX-qaUZ/", creator: "nadiareviews904", seasons: ["christmas"] }] },
  { key: "mimis-famous-crepes-st-augustine", placeId: "wfadd_mimis_famous_crepes_st_augustine",
    match: { name: "Mimi's Famous Crepes", city: "St. Augustine" },
    address: "54 St. George St, St. Augustine, FL 32084", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Df07nX-qaUZ/", creator: "nadiareviews904", seasons: ["christmas"] }] },

  // Wayfind's OWN Reels on the business they feature (owner, 2026-11-14: "I want
  // the business place card and our video there as an influencer ourselves",
  // not a standalone video card). Credited @gowayfind.app; display only, they
  // never raise the Wayfind Score (lib/creatorIndependence.js). Robert's,
  // Snowcat Ridge, Ryan's and Rreal Tacos carry ours inside their existing entries below.
  // Ledger: docs/curation/owned-reels-on-cards-2026-11-14.md.
  { key: "spirit-christmas-clearwater", placeId: "wfadd_spirit_christmas_clearwater",
    match: { name: "Spirit Christmas", city: "Clearwater" }, category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfpQw4pB6Bq/", creator: "gowayfind.app", seasons: ["christmas"] }] },
  { key: "sarasota-medieval-fair-myakka", placeId: "ChIJS2qQ6sw1w4gRUJfWmSdAvXE",
    match: { name: "Sarasota Medieval Fair", city: "Myakka City" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfdbJ10Jzgy/", creator: "gowayfind.app" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfbH0CYMCLl/", creator: "gowayfind.app" }] },
  { key: "tampa-golf-cart-tours", placeId: "ChIJmTBndrPFwogRQgwCuMP3myY",
    match: { name: "Tampa Golf Cart Tours", city: "Tampa" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdUinjYJEYr/", creator: "gowayfind.app" }] },
  { key: "get-up-and-go-kayaking-shell-key", placeId: "ChIJk04qcKEdw4gRHykY4WhCYBI",
    match: { name: "Get Up and Go Kayaking Shell Key", city: "Tierra Verde" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdEkeo9Bkhk/", creator: "gowayfind.app" }] },
  // Christmas Town at Busch Gardens after dark (ingested 2026-11-14, places =
  // ["Busch Gardens Tampa Bay"]). Live wf_inventory row ChIJhRo4DU_GwogRUgjhMAj-pag
  // ("Busch Gardens Tampa Bay", Tampa); no season tag so the park entry is not
  // pushed onto the Christmas lists by our own Reel.
  { key: "busch-gardens-tampa-bay", placeId: "ChIJhRo4DU_GwogRUgjhMAj-pag",
    match: { name: "Busch Gardens Tampa Bay", city: "Tampa" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfuuG8_hPy5/", creator: "gowayfind.app" }] },
  // Owner intake, 2026-11-12: eight Christmas reels. Author and caption read
  // from each post's public share metadata; place IDs are live wf_inventory rows.
  // Ledger: docs/curation/christmas-reels-2026-11-12.md.
  { key: "central-florida-zoo-sanford", placeId: "ChIJ9TyG2GkS54gRvw6kLzIkFBw",
    match: { name: "Central Florida Zoo & Botanical Gardens", city: "Sanford" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Ddy4qUuxk-f/", creator: "ariblogging", seasons: ["christmas"] }] },
  { key: "water-street-tampa", placeId: "ChIJy66Xe53FwogRcpjZQHX4cCI",
    match: { name: "Water Street", city: "Tampa" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfZptgYI8gd/", creator: "wanderwithemely", seasons: ["christmas"] }] },
  { key: "gaylord-palms-kissimmee", placeId: "ChIJl0CYCGZ_3YgRL05pG5wZSsE",
    match: { name: "Gaylord Palms Resort & Convention Center", city: "Kissimmee" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfmY7TNgVSf/", creator: "briantreks", seasons: ["christmas"] }] },
  { key: "harry-p-leu-gardens-orlando", placeId: "ChIJCRCYGrx654gR3G9qoVbWlpY",
    match: { name: "Harry P Leu Gardens", city: "Orlando" }, category: "Activities",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DfoL0r1h-q5/", creator: "cheatdayorlando", seasons: ["christmas"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dfn-NRcPVgT/", creator: "intothespotlighttalkshow", seasons: ["christmas"] },
      // @neverboredinorlando, Dazzling Nights at Leu Gardens (intake 2026-11-28,
      // docs/curation/neverboredinorlando-2026-11-28.md). DfW_09kglh4 is last
      // year's footage, posted before the 2026 run opened.
      { platform: "instagram", url: "https://www.instagram.com/reel/DgQRE0-ThUe/", creator: "neverboredinorlando", postedAt: "2026-11-27", seasons: ["christmas"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/DgQY9hnAuP9/", creator: "neverboredinorlando", postedAt: "2026-11-27", seasons: ["christmas"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfW_09kglh4/", creator: "neverboredinorlando", postedAt: "2026-11-05", seasons: ["christmas"] },
    ] },
  { key: "disney-springs-lake-buena-vista", placeId: "ChIJ-0qgNoF_3YgRg3Lh7xHDooU",
    match: { name: "Disney Springs", city: "Lake Buena Vista" }, category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dfn5LEBRZ7K/", creator: "disneyforfoodies", seasons: ["christmas"] }] },
  // Owner screenshot intake, 2026-11-08. Exact Reel thumbnail matched on @foodiejustice's profile.
  // Official venue and ordering pages confirm this Cass Street pizzeria; see the curation receipt.
  { key: "santoros-pizzeria-tampa", placeId: "wfadd_santoros_pizzeria_tampa",
    match: { name: "Santoro's Pizzeria", city: "Tampa" },
    address: "1329 W Cass St, Tampa, FL 33606", category: "Food", tags: ["pizza"],
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfaF9pLssUR/", creator: "foodiejustice" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Df2GKFJhmZf/", creator: "stufftodointampabay" }] },
  // Owner intake, 2026-11-08: native Reel author/caption identify Gatorland.
  // Exact parent park ID re-read from live inventory; seasonal footage is not a current schedule.
  { key: "gatorland-orlando", placeId: "ChIJ9RHZGx6H3YgRnWVYIWsHNPM",
    match: { name: "Gatorland", city: "Orlando" },
    address: "14501 S Orange Blossom Trail, Orlando, FL 32837", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dec8GY-tLsI/", creator: "magicalmaddieb",
      seasons: ["halloween"] }] },
  // Owner intake, 2026-11-03 (eleven supplied posts). Author and caption read
  // from each post's public share metadata; IDs are live wf_inventory rows.
  // Urban Roast was inserted insert-only as a Wayfind-owned ID the same day.
  // Ledger: docs/curation/instagram-2026-11-03.md.
  // Owner intake batch 3, 2026-11-03. Ledger: docs/curation/instagram-2026-11-03.md.
  { key: "spooky-cat-press-casselberry", placeId: "wfadd_spooky_cat_press_casselberry",
    match: { name: "Spooky Cat Press", city: "Casselberry" },
    address: "893 SR-436, Casselberry, FL 32707", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQp4H5MT6F/", creator: "spookycatorlando" }] },
  { key: "original-churro-man-tampa", placeId: "wfadd_original_churro_man_tampa",
    match: { name: "The Original Churro Man", city: "Tampa" },
    address: "7011 W Waters Ave, Tampa, FL 33634", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQX7-9xjQK/", creator: "daniiparedess" }] },
  { key: "mathers-social-gathering-orlando", placeId: "ChIJj7u1zf1654gRlOTNe7y12Jo",
    match: { name: "Mathers Social Gathering", city: "Orlando" }, category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfSmwzdpPMU/", creator: "matherssocialgathering" }] },
  { key: "farmstead-distillery-cottleville", placeId: "wfadd_farmstead_distillery_cottleville",
    match: { name: "Farmstead Distillery", city: "Cottleville" },
    address: "6470 State Route N, Cottleville, MO 63304", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DfOOsjYDVHv/", creator: "cottle.village" }] },
  { key: "white-rabbit-dessert-winter-garden", placeId: "ChIJI3FtciZ93YgRxEblWRkyEPQ",
    match: { name: "White Rabbit Dessert Experience", city: "Winter Garden" },
    address: "153 Sugar Belle Dr, Unit D, Winter Garden, FL 34787", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfPy18PxTOs/", creator: "seayathere_orlando" }] },
  { key: "anthonys-runway-84-fort-lauderdale", placeId: "wfadd_anthonys_runway_84_fort_lauderdale",
    match: { name: "Anthony's Runway 84", city: "Fort Lauderdale" },
    address: "330 W State Road 84, Fort Lauderdale, FL 33315", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfSItDtB5eZ/", creator: "runway84" }] },
  { key: "press-and-pony-boise", placeId: "wfadd_press_and_pony_boise",
    match: { name: "Press & Pony", city: "Boise" },
    address: "622 W Idaho St, Boise, ID 83702", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQnk4MC2Bw/", creator: "treasurevalley_treatsandeats" }] },
  { key: "silver-dollar-city-branson", placeId: "ChIJsTgOengDz4cRQdwCNeAv4eE",
    match: { name: "Silver Dollar City", city: "Branson" },
    address: "399 Silver Dollar City Pkwy, Branson, MO 65616", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQaHI2R46N/", creator: "chantillysongs" }] },
  { key: "leopard-lounge-south-boston", placeId: "wfadd_leopard_lounge_south_boston",
    match: { name: "Leopard Lounge", city: "Boston" },
    address: "429 W Broadway, Boston, MA 02127", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcrwxAWAbD2/", creator: "the.introvertedsocial" }] },
  { key: "prestonfield-house-edinburgh", placeId: "wfadd_prestonfield_house_edinburgh",
    match: { name: "Prestonfield House", city: "Edinburgh" },
    address: "Priestfield Road, Edinburgh EH16 5UT, United Kingdom", category: "Stays",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQbOAiu91t/", creator: "samanthas_suitcase" }] },
  // Out of state owner adds, 2026-11-03 (Gabe: "Add it bro"). Wayfind-owned IDs
  // inserted insert-only the same day; each post is the venue's own account.
  { key: "shindig-farms-nampa", placeId: "wfadd_shindig_farms_nampa",
    match: { name: "Shindig Farms", city: "Nampa" },
    address: "ID-45 & Scism Rd, Nampa, ID 83686", category: "Farm",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfPmzYmtTT_/", creator: "shindigfarms" }] },
  { key: "schnepf-farms-queen-creek", placeId: "wfadd_schnepf_farms_queen_creek",
    match: { name: "Schnepf Farms", city: "Queen Creek" },
    address: "24810 S Rittenhouse Rd, Queen Creek, AZ 85142", category: "Farm",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQK3b0SM7w/", creator: "schnepfchristmas" }] },
  { key: "gaucho-covent-garden-london", placeId: "wfadd_gaucho_covent_garden_london",
    match: { name: "Gaucho Covent Garden", city: "London" },
    address: "8-9 James St, London WC2E 8BT, United Kingdom", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfSXfFYucEV/", creator: "gauchogroup" }] },
  { key: "urban-roast-west-palm-beach", placeId: "wfadd_urban_roast_west_palm_beach",
    match: { name: "Urban Roast", city: "West Palm Beach" },
    address: "201 Datura St, West Palm Beach, FL 33401", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfSioDjq5Fy/", creator: "urbanroastfl" }] },
  { key: "jock-lindseys-hangar-bar-disney-springs", placeId: "ChIJ546xrYd_3YgRTgPTwlF4RPA",
    match: { name: "Jock Lindsey's Hangar Bar", city: "Lake Buena Vista" }, category: "Night out",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DfR--lRqI4V/", creator: "emmagillinger" },
      // Owner intake 2026-11-12: holiday bar overlay, Christmas season.
      { platform: "instagram", url: "https://www.instagram.com/reel/DfnKtx0p8VL/", creator: "hausofmausmagic", seasons: ["christmas"] },
    ] },
  { key: "omni-orlando-championsgate-blitzens", placeId: "ChIJtdT-ATl63YgRVrvPfarcWHU",
    match: { name: "Omni Orlando Resort at ChampionsGate", city: "ChampionsGate" }, category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfR0DPRRgbN/", creator: "briantreks" }] },
  { key: "tropicana-field-enchant-st-petersburg", placeId: "ChIJkXdv95vhwogR3e84WZCqrJ4",
    match: { name: "Tropicana Field", city: "St. Petersburg" },
    address: "1 Tropicana Dr, St. Petersburg, FL 33705", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Ddl32qxMIOt/", creator: "enchantstpetersburg" }] },
  // Owner-submitted Christmas reels reviewed 2026-11-01. Exact venue ids and
  // seasonal context: docs/curation/owner-christmas-reels-2026-11-01.json.
  { key: "roberts-christmas-wonderland-clearwater", placeId: "ChIJYybWKcrvwogRT8I06QALhdI",
    match: { name: "Robert's Christmas Wonderland", city: "Clearwater" },
    address: "2951 Gulf to Bay Blvd, Clearwater, FL 33759", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfN3Hxph0jD/", creator: "life_withkaymarie" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfiitL9p2Uc/", creator: "gowayfind.app" }] },
  { key: "snowcat-ridge-dade-city", placeId: "ChIJF05ORfWpwogRI74PwJotNf4",
    match: { name: "Snowcat Ridge", city: "Dade City" },
    address: "27839 Saint Joe Rd, Dade City, FL 33525", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfN6mnuRbI6/", creator: "tampabayisawesome" },
      { platform: "instagram", url: "https://www.instagram.com/p/DfOGiw9jFdZ/", creator: "gowayfind.app" },
      // 2026-11-18 owned-social-reconcile: our Nov 17 Snowcat Ridge visit Reel (one business).
      { platform: "instagram", url: "https://www.instagram.com/reel/Df2AyPHtNtK/", creator: "gowayfind.app" }] },
  // Owner-submitted reels reviewed 2026-10-30. Exact venue associations and
  // seasonal context: docs/curation/owner-three-reels-2026-10-30.json.
  { key: "high-hopes-sugarhouse-worthington", placeId: "wfadd_high_hopes_sugarhouse_worthington_ma",
    match: { name: "High Hopes Farm Sugarhouse", city: "Worthington" },
    address: "1132 Huntington Rd, Worthington, MA 01098", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De0MxVmO0H4/", creator: "hellofoodreviews" }] },
  { key: "cordle-family-estates-st-augustine", placeId: "wfadd_cordle_family_estates_st_augustine",
    match: { name: "Cordle Family Estates Pumpkin House", city: "St. Augustine" },
    address: "1109 Fazio Rd, St. Augustine, FL 32084", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De964Gsql3a/", creator: "sellingjax" }] },
  { key: "pemberton-haunted-acres-plant-city", placeId: "ChIJR7KXbB_LwogRc-iB55U1AHQ",
    match: { name: "Pemberton Haunted Acres", city: "Plant City" },
    address: "4802 W Knights Griffin Rd, Plant City, FL 33565", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfH5LR1RfWd/", creator: "frenchlooch" }] },
  { key: "t-rex-cafe-lake-buena-vista", placeId: "ChIJO3vjMIF_3YgRqb3SdwzbyII",
    match: { name: "T-REX Cafe", city: "Lake Buena Vista" },
    address: "1676 E Buena Vista Dr, Lake Buena Vista, FL 32830", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeC-SqzSqKh/", creator: "khailanonymous" }] },
  { key: "sexy-fish-miami", placeId: "ChIJdfkR4PC32YgRgxEP4swq1oY",
    match: { name: "Sexy Fish Miami", city: "Miami" },
    address: "1001 S Miami Ave, Miami, FL 33130", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dd1jHMLxzQG/", creator: "croissantsandcaviar" }] },
  { key: "serious-eats-grand-prairie", placeId: "wfadd_serious_eats_grand_prairie_tx",
    match: { name: "Serious Eats", city: "Grand Prairie" },
    address: "2971 S State Hwy 161, Grand Prairie, TX 75052", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeR7AkggmMn/", creator: "dallas_discovered" }] },
  { key: "koffee-sutra-orlando", placeId: "wfadd_koffee_sutra_orlando",
    match: { name: "Koffee Sutra", city: "Orlando" },
    address: "707 E Washington St, Orlando, FL 32801", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeHycpnovc0/", creator: "brittanyblossoms" }] },
  { key: "upper-buena-vista-miami", placeId: "wfadd_upper_buena_vista_miami",
    match: { name: "Upper Buena Vista", city: "Miami" },
    address: "5040 NE 2nd Ave, Miami, FL 33137", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc1opPAqF7X/", creator: "viktorfeo" }] },
  { key: "lounge-by-topgolf-frisco", placeId: "wfadd_lounge_by_topgolf_frisco_tx",
    match: { name: "Lounge by Topgolf", city: "Frisco" },
    address: "3255 PGA Pkwy, Frisco, TX 75033", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dd98ln5PWda/", creator: "dallas_discovered" }] },
  { key: "giselle-miami", placeId: "ChIJI-aAsE-32YgRlQrq8LqdUa8",
    match: { name: "Giselle Miami", city: "Miami" },
    address: "15 NE 11th St, Miami, FL 33132", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Ddj-gJfhUF5/", creator: "kayaeatsnj" }] },
  { key: "primal-steakhouse-the-colony", placeId: "wfadd_primal_steakhouse_the_colony_tx",
    match: { name: "Primal Steakhouse", city: "The Colony" },
    address: "5625 State Hwy 121 Suite 100, The Colony, TX 75056", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfH8WrigZc0/", creator: "dallas_discovered" }] },
  { key: "pioneer-farms-austin", placeId: "wfadd_pioneer_farms_austin_tx",
    match: { name: "Pioneer Farms", city: "Austin" },
    address: "10621 Pioneer Farms Dr, Austin, TX 78754", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdPnGEtPIcR/", creator: "atasteoftexas_" }] },
  { key: "glitch-bar-fort-lauderdale", placeId: "ChIJ4V0TH_kA2YgRxgaQuq3qeV4",
    match: { name: "Glitch Bar", city: "Fort Lauderdale" },
    address: "905 NE 5th Ave, Fort Lauderdale, FL 33304", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfGCeMvv1TQ/", creator: "fortlauderdaledowntown" }] },
  { key: "brown-and-brown-farms-oxford", placeId: "ChIJWSFAm9XE54gRynJk-W1qRFA",
    match: { name: "Brown & Brown Farms and Country Store", city: "Oxford" },
    address: "13940 US-301, Oxford, FL 34484", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfA2eLpgp2a/", creator: "brownandbrownfarms_55" }] },
  // Owner-submitted native reels, reviewed 2026-10-26. Three separate concepts
  // share 8267 International Drive; keep their identities separate. Evidence:
  // docs/curation/owner-reels-2026-10-26.json. Aphrodisiaco's native reel is
  // age-restricted; the supplied caption screenshot identifies both concepts.
  { key: "casa-del-despecho-orlando", placeId: "ChIJ3bfH5t5_54gRmRUyXxTp3ls",
    match: { name: "Casa Del Despecho", city: "Orlando" },
    address: "8267 International Dr, Orlando, FL 32819", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DexeyZ1hoKc/", creator: "miriaminspired" }] },
  { key: "aphrodisiaco-orlando", placeId: "wfadd_aphrodisiaco_orlando",
    match: { name: "Aphrodisiaco", city: "Orlando" },
    address: "8267 International Dr, Orlando, FL 32819", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdO4jWFTBJT/", creator: "adaniel.zoga" }] },
  { key: "casa-mezcal-orlando", placeId: "ChIJK0c85eB_54gRkNYkYGyCWCw",
    match: { name: "Casa Mezcal", city: "Orlando" },
    address: "8267 International Dr, Orlando, FL 32819", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdO4jWFTBJT/", creator: "adaniel.zoga" }] },
  // Staged native-source recovery, 2026-10-13. Reviewed exact inventory IDs.
  // Two motorsports posts are authorized replacement coverage, with historical
  // correspondence held in docs/curation/staged-native-2026-10-13.json.
  { key: "juicys-famous-fair-food-bradenton", placeId: "ChIJ22mnlYwXw4gRKPUH9hiP9iQ",
    match: {"name":"Juicys Famous Fair Food","city":"Bradenton"},
    address: "2319 Cortez Rd W, Bradenton, FL 34207", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@l3xiluthor/video/7550454681684806926", creator: "l3xiluthor" }] },
  { key: "los-laureles-supermarket-bradenton", placeId: "ChIJ7S5ZSQk9w4gRbnp5OnQPl0U",
    match: {"name":"Los Laureles Supermarket","city":"Bradenton"},
    address: "2424 Manatee Ave E, Bradenton, FL 34208", category: "Shopping",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@camargz/video/7543029939579227423", creator: "camargz" }] },
  { key: "sweet-krunch-bradenton", placeId: "ChIJb9GcHxQXw4gRB5Az1Wqmm_Y",
    match: {"name":"Sweet Krunch - Bradenton","city":"Bradenton"},
    address: "5605 Manatee Ave W, Bradenton, FL 34209", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@camargz/video/7549676780089560350", creator: "camargz" }] },
  { key: "pier-22-bradenton", placeId: "ChIJ14i7EM4Xw4gRhmjGq7zknhg",
    match: {"name":"PIER 22","city":"Bradenton"},
    address: "1200 1st Ave W, Bradenton, FL 34205", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@sandbarsammy/video/7535066903602040077", creator: "sandbarsammy" }] },
  { key: "michelles-brown-bag-cafe-sarasota", placeId: "ChIJbUvbfQBBw4gRI9UHNWn6MK0",
    match: {"name":"Michelle’s Brown Bag Cafe","city":"Sarasota"},
    address: "630 S Orange Ave, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@thesarasotalocals/video/7522274567675579703", creator: "thesarasotalocals" }] },
  { key: "arts-and-central-sarasota", placeId: "ChIJ18o-AQ1Aw4gRtAFiokGXSgQ",
    match: {"name":"Arts & Central","city":"Sarasota"},
    address: "611 Central Ave, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@sarasotarealtorkatrin/video/7342258118748917038", creator: "sarasotarealtorkatrin" },
      { platform: "tiktok", url: "https://www.tiktok.com/@srqtiff/video/7487268590945684767", creator: "srqtiff" }] },
  { key: "tide-tables-cortez", placeId: "ChIJ6fLbnXYRw4gRoW_2igruY88",
    match: {"name":"Tide Tables Restaurant and Marina","city":"Cortez"},
    address: "12507 Cortez Rd W, Cortez, FL 34215", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@pinkpalmettotravelclub/video/7616013279311269151", creator: "pinkpalmettotravelclub" },
      { platform: "tiktok", url: "https://www.tiktok.com/@michaelrenick3/video/7611884760050289934", creator: "michaelrenick3" },
      { platform: "tiktok", url: "https://www.tiktok.com/@mickeyguru_shalon/video/7442306507250666795", creator: "mickeyguru_shalon" }] },
  { key: "star-fish-company-cortez", placeId: "ChIJmcZ22HARw4gR5Th1Pxcl9II",
    match: {"name":"Star Fish Company","city":"Cortez"},
    address: "12306 46th Ave W, Cortez, FL 34215", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DCeTOGwRJOf/", creator: "sarahsoutdooradventuresfl" },
      { platform: "tiktok", url: "https://www.tiktok.com/@movemetolwr/video/7471030252278435114", creator: "movemetolwr" }] },
  { key: "dry-dock-longboat-key", placeId: "ChIJ38CBz8Vqw4gRg0oFYUGBU_s",
    match: {"name":"Dry Dock Waterfront Grill","city":"Longboat Key"},
    address: "412 Gulf of Mexico Dr, Longboat Key, FL 34228", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@godfatherofmeat/video/7165241533589933354", creator: "godfatherofmeat" },
      { platform: "tiktok", url: "https://www.tiktok.com/@sandbarsammy/video/7163297445613423914", creator: "sandbarsammy" },
      { platform: "tiktok", url: "https://www.tiktok.com/@explorewithmedaily/video/7517800049158507807", creator: "explorewithmedaily" }] },
  { key: "tookies-and-treats-ellenton", placeId: "ChIJu3mmJlU9w4gRX3KqQYNgeuk",
    match: {"name":"Tookies and Treats Bakery Shop","city":"Ellenton"},
    address: "5355 Factory Shops Blvd, Ellenton, FL 34222", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@tookiesandtreats/video/7553778984111082765", creator: "tookiesandtreats" }] },
  { key: "olearys-tiki-bar-sarasota", placeId: "ChIJOT_lQRRAw4gRs8lym-DXpdc",
    match: {"name":"O'Leary's Tiki Bar & Grill","city":"Sarasota"},
    address: "5 Bayfront Dr, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@explorewithmedaily/video/7516015035013975326", creator: "explorewithmedaily" }] },
  // Owner intake, 2026-11-08: public Reel identifies the canopy walkway,
  // not the park entrance or its other attractions. Credit read on Instagram.
  { key: "myakka-canopy-walkway-sarasota", placeId: "ChIJE0_XXFVJw4gRroRqJ-TSTXg",
    match: { name: "Myakka Canopy Walkway and Observation Tower", city: "Sarasota" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfcRzRvgDcB/", creator: "neverboredinorlando", postedAt: "2026-11-07" }] },
  { key: "myakka-river-state-park", placeId: "ChIJxaeEtGVMw4gRd5SI3lZDqnY",
    match: {"name":"Myakka River State Park","city":"Sarasota"},
    address: "13208 State Road 72, Sarasota, FL 34241", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@followmeaway/video/7128789441770048810", creator: "followmeaway" }] },
  { key: "gamble-plantation-ellenton", placeId: "ChIJjZhUvSU9w4gRCuTRgyrctZA",
    match: {"name":"Gamble Plantation Historic State Park","city":"Ellenton"}, category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@historical.cheese/video/7488857742883540254", creator: "historical.cheese" }] },
  { key: "ca-dzan-the-ringling-sarasota", placeId: "ChIJpXGK53VC24gRWMneFVtK6hY",
    match: {"name":"Ca' d'Zan","city":"Sarasota"},
    address: "5401 Bay Shore Rd, Sarasota, FL 34243", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Co94wQsDAEn/", creator: "everencephotography" },
      { platform: "tiktok", url: "https://www.tiktok.com/@thefloridaqueenie_/video/7355975276641275179", creator: "thefloridaqueenie_" }] },
  { key: "robinson-preserve-bradenton", placeId: "ChIJR0i18icRw4gRbyGIoLLoSo0",
    match: {"name":"Robinson Preserve","city":"Bradenton"},
    address: "1704 99th St NW, Bradenton, FL 34209", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@mustseeflorida/video/7521361289831091487", creator: "mustseeflorida" }] },
  { key: "st-armands-circle-sarasota", placeId: "ChIJ3VLBF5Jqw4gRkT1TfU3ULd8",
    match: {"name":"St. Armands Circle","city":"Sarasota"},
    address: "300 Madison Dr, Sarasota, FL 34236", category: "Shopping",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@sarasota_fl_living/video/7098420679715867947", creator: "sarasota_fl_living" }] },
  { key: "bradenton-motorsports-park", placeId: "ChIJxfPiwwsxw4gRyzz6Mvlcnm0",
    match: {"name":"Bradenton Motorsports Park","city":"Bradenton"},
    address: "21000 State Road 64 E, Bradenton, FL 34212", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@jairmr2/video/7287259639589162245", creator: "jairmr2" },
      { platform: "tiktok", url: "https://www.tiktok.com/@f90.0li/video/7422667909115219230", creator: "f90.0li" },
      { platform: "tiktok", url: "https://www.tiktok.com/@racingflorida/video/7059968549401562415", creator: "racingflorida" },
      { platform: "tiktok", url: "https://www.tiktok.com/@visions_chronicles/video/7558116486108286222", creator: "visions_chronicles" }] },
  // Owner-requested TikTok, 2026-10-11. Exact existing Orlando inventory ID;
  // venue details checked against Discovery Cove's official site.
  // Keep the creator's dated promotion on TikTok. See docs/curation/discovery-cove-2026-10-11.md.
  { key: "discovery-cove-orlando", placeId: "ChIJM3CugoKA3YgRV1x2KktePi0",
    match: { name: "Discovery Cove", city: "Orlando" },
    address: "6000 Discovery Cove Way, Orlando, FL 32821", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@marydg.shop/video/7678902769708813582", creator: "marydg.shop" }] },
  // Owner-requested TikTok intake, 2026-10-08 (@wanderwithemely, @day_rates_it). Captions and
  // place tags read in the signed-in TikTok browser (both creators gate their
  // videos behind a login); every venue checked against its Google Maps
  // listing, and each placeId is that listing's own id (three converted ids
  // were cross-checked against existing wf_inventory rows). Held back on
  // purpose: Oggi Italian (the video rates it 5/10, and a creator video lifts
  // a place's rank), Tuti's Kitchen (Google lists it temporarily closed), and
  // a general "best pumpkin spice latte in Tampa" video that names no single
  // venue. See docs/curation/tiktok-2026-10-08.md.
  { key: "sweetfields-farm-brooksville", placeId: "ChIJ44JHW22nwogR8PZqJvgwjlg",
    match: { name: "Sweetfields Farm", city: "Brooksville" },
    address: "17250 Benes Roush Rd, Brooksville, FL 34604", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@wanderwithemely/video/7555624134785486094", creator: "wanderwithemely" }] },
  { key: "the-vanilla-bean-odessa", placeId: "ChIJj2CAFaOVwogRF2YSVVe5Uvk",
    match: { name: "The Vanilla Bean", city: "Odessa" },
    address: "16921 Gunn Hwy, Odessa, FL 33556", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@wanderwithemely/video/7693196194306067725", creator: "wanderwithemely" }] },
  { key: "mi-tierra-latina-tampa", placeId: "ChIJpfrpSwTCwogRLCISnRpe6dY",
    match: { name: "Mi Tierra Latina", city: "Tampa" },
    address: "6802 W Hillsborough Ave, Tampa, FL 33634", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@wanderwithemely/video/7692992207653047566", creator: "wanderwithemely" }] },
  { key: "fat-beet-farm-tampa", placeId: "ChIJ8bW6uvTrwogRUorwK25q9v0",
    match: { name: "Fat Beet Farm", city: "Tampa" },
    address: "13830 W Hillsborough Ave, Tampa, FL 33635", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@wanderwithemely/video/7690731857897360654", creator: "wanderwithemely" }] },
  { key: "ta-tropical-fruit-ranch-bradenton", placeId: "ChIJy-6dOCoxw4gRs4Elp8DT2GA",
    match: { name: "Ta Tropical Fruit Ranch", city: "Bradenton" },
    address: "21552 FL-64, Bradenton, FL 34212", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@day_rates_it/video/7680295218893163789", creator: "day_rates_it" }] },
  { key: "bakery-1908-tampa", placeId: "ChIJjWvQ7k3HwogRqIGfmAUf-Bc",
    match: { name: "Bakery 1908", city: "Tampa" },
    address: "2788 E Fowler Ave, Tampa, FL 33612", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@day_rates_it/video/7687686719398890766", creator: "day_rates_it" }] },
  // Owner-requested Estefani intake, 2026-09-20. Captions inspected in the
  // visible Instagram browser; branch addresses checked against official sites
  // and existing inventory IDs. See docs/curation/estefani-2026-09-20.md.
  { key: "latin-grill-tampa", placeId: "ChIJlbfJX1HPwogRvvfHRiaRQkA",
    match: { name: "Latin Grill Tampa", city: "Tampa" },
    address: "9331 E Adamo Dr, Tampa, FL 33619", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dde7EVBMqgn/", creator: "estefani.ruizruiz" }] },
  { key: "darna-mediterranean-grill-temple-terrace", placeId: "ChIJA97liAnHwogRWgNVGLuqV1c",
    match: { name: "Darna Mediterranean Grill", city: "Temple Terrace" },
    address: "10829 N 56th St, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdPvtU3sOXt/", creator: "estefani.ruizruiz" }] },
  {
    key: "spinning-coffee-bradenton", placeId: "ChIJIQGDwpgXw4gRxIJcGmjtyK4",
    match: { name: "Spinning Coffee", city: "Bradenton" },
    videos: [
      {
        platform: "tiktok",
        url: "https://www.tiktok.com/@cindy.selects/video/7661821646973586702",
        creator: "cindy.selects",
      },
    ],
  },
  // Owner-submitted Tampa Halloween reel, reviewed 2026-10-22.
  // Name + city only until the Google Place ID is independently resolved.
  { key: "rreal-tacos-downtown-tampa", match: { name: "Rreal Tacos", city: "Tampa" },
    displayName: "Rreal Tacos Downtown Tampa", address: "808 N Franklin St, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DesRyKbhtxf/", creator: "life_withkaymarie" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DevB7D0JXlF/", creator: "cindy.selects" },
      // Wayfind's own Reel (owner, 2026-11-14: our video on the business card).
      { platform: "instagram", url: "https://www.instagram.com/reel/DfsjmNMycZd/", creator: "gowayfind.app" }] },
  {
    // Mai-Kai (Fort Lauderdale) — seeds the multi-city flow. Keyed by name+city;
    // resolving the Google Place ID + upserting wf_place_ids is deferred (blocked
    // by the Places-429 / no local key). TODO(curation): the Facebook share link
    // carries no handle — supply the creator's name/handle to complete the credit.
    key: "mai-kai-fort-lauderdale", placeId: "ChIJmzf1RPUB2YgRaEhyuQFGVt4",
    match: { name: "Mai-Kai", city: "Fort Lauderdale" },
    videos: [
      {
        platform: "facebook",
        url: "https://www.facebook.com/share/r/1EPX6DN118/",
        // creator: TODO — no handle in the share URL; do not fabricate.,
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // v5.98 — July-2026 creator-video research. Matched to VERIFIED venues by
  // name+city (NEVER the aggregator slug — those are wrong: Juicy's/Sweet Krunch
  // mis-mapped to "jiggs-landing", the drag strip to "lecom-park"). Entries with a
  // real `url` render + boost now; entries with url:"" are STAGED (a curator opens
  // evidenceUrl, finds the creator's actual post, fills `url` + confirms platform).
  // A staged entry never renders (renderable() drops url:"") — never link a user to
  // the aggregator instead of the creator. captions are ALWAYS Wayfind's own words.
  // ═══════════════════════════════════════════════════════════════════════════

  // ── RENDER NOW (real native creator URLs) ──
  { key: "marie-selby-sarasota", placeId: "ChIJPTvxtmpAw4gReToYD5mTNwE", match: { name: "Marie Selby Botanical Gardens", city: "Sarasota" },
    address: "1534 Mound St, Sarasota, FL 34236", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@thefloridaqueenie_/video/7358206182676352298", creator: "thefloridaqueenie_", /* views: "756K", */ }] },
  { key: "perspire-lakewood-ranch", match: { name: "Perspire Sauna Studio", city: "Sarasota" },
    address: "309 N Cattlemen Rd, Sarasota, FL 34232", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@theerynlalonde/video/7593470206069017870", creator: "theerynlalonde", /* views: "390", */ }] },

  // ── FOOD (staged: url:"" until the native post is captured) ──
  // aqua-tequila-parrish / @juliefranklinteam REMOVED (owner, 2026-08-02):
  // "this link is not accurate it take me to a home now agua tequila we
  // should remove it." Confirmed live — @juliefranklinteam is a real-estate
  // team account (the avatar is literally their realty logo); the TikTok
  // "photo" post the creator->venue match pointed at was a home listing, not
  // Aqua Tequila. This is exactly the failure this entry's own note warned
  // about when it was staged: "creator->venue match is inferred. Confirm
  // before render." It rendered before anyone confirmed it, and the
  // inference was wrong. Deleted rather than re-staged — no evidence this
  // creator ever actually posted about the restaurant.

  // ── NIGHTLIFE (staged) ──

  // ── ACTIVITIES / ATTRACTIONS (staged) ──

  // ═══════════════════════════════════════════════════════════════════════════
  // v6.91 (2026-08-02) — owner-directed batch, the "Wayfind found another..." /
  // "Wayfind hasn't missed yet" @cindy.selects series (a real, ongoing creator
  // partnership — Cindy is running her own content specifically crediting
  // Wayfind as the discovery source). Every entry below: video opened and its
  // on-video location tag read directly (not inferred from the caption text),
  // address verified against a live business-directory listing, RENDER NOW
  // (real native TikTok URLs, not staged). match.name deliberately uses the
  // shortest safe root token for each business — apostrophes and "&"/"and"
  // normalize inconsistently across sources (norm() turns punctuation into a
  // bare space, not nothing), so a longer exact-looking name can silently fail
  // the substring match against however Wayfind's own place-name string is
  // actually punctuated. The city gate (cityMatches) carries the rest of the
  // disambiguation weight.
  // ═══════════════════════════════════════════════════════════════════════════
  { key: "jabal-coffee-house-orlando", placeId: "ChIJ1RqNFQB954gR3YpxvP7m-Gs", match: { name: "Jabal Coffee House", city: "Orlando" },
    address: "8335 S John Young Pkwy, Orlando, FL 32819", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7668348057171365133", creator: "cindy.selects" }] },
  { key: "dolce-and-bake-orlando", placeId: "ChIJIQE2BMF954gRRQ97-X89_G0", match: { name: "Dolce", city: "Orlando" }, /* note: "Match root kept short — the business appears as both \"Dolce & Bake\" and \"Dolce and Bake Cafe/Bakery\" across sources, and the city gate (Orlando) is what actually excludes the unrelated Dolce Bakery & Cafe in Kissimmee, a different business at a different address.", */
    address: "8143 S John Young Pkwy, Orlando, FL", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7667937697171885326", creator: "cindy.selects" }] },
  { key: "seek-first-coffee-shop-orlando", placeId: "ChIJa5cUmp1954gR3E-NDXQ3f8c", match: { name: "Seek First", city: "Orlando" }, /* note: "Formerly \"But First Coffee Shop\" — some directories/ordering pages still carry the old name at the same Pine Castle address.", */
    address: "7726 Winegard Rd, Orlando, FL 32809", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7668826743108537613", creator: "cindy.selects" }] },
  { key: "neuroplay-sensory-playroom-orlando", placeId: "ChIJzybHW0dj54gRu_MY96JT_zk", match: { name: "NeuroPlay", city: "Orlando" },
    address: "6220 Hazeltine National Dr #111, Orlando, FL 32822", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7669065801369914638", creator: "cindy.selects" }] },
  { key: "ryans-coffee-house-parrish", placeId: "ChIJo_IdHf0lw4gRHDbQNKBRE84", match: { name: "Ryan", city: "Parrish" }, displayName: "Ryan's Coffee House", /* note: "2026-08-08 (owner: video not showing up): shipped without a placeId, relying entirely on the name+city PASS 2 fallback — which only fires for a place already in whatever pool Google's nearby search happened to load for that visitor. Confirmed via a live /api/places/search text query (this route, server-keyed) that the business is real, open, and correctly typed [\"coffee_shop\",\"cafe\",...] at this exact address — nothing wrong with the listing itself, just no placeId to resolve it once loaded. Root kept to \"Ryan\" for the PASS 2 fallback path (still useful if this ID is ever superseded) — norm() turns the apostrophe in \"Ryan's\" into a space, which can break a longer substring match depending on how Wayfind's own place-name string is punctuated. displayName carries the human label the sheet shows.", */
    address: "8231 US-301, Parrish, FL 34219", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7664006021349723405", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdmEL0_JrDW/", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdxDxKeD-UN/", creator: "gowayfind.app" }] },
  // ── 2026-08-08 batch: @manateelittlelocals + @parrishfloridahomes ─────────
  //
  // PROVENANCE, because it is unusual and worth stating. TikTok and Instagram
  // both refuse automated fetching (robots.txt), so the captions behind these
  // entries were read through the owner's own logged-in browser, and every
  // placeId below was then resolved by CALLING this app's own
  // /api/places/search against the venue named in the caption. Nothing here is
  // inferred from a URL: a shortcode carries no venue, and a video pinned to
  // the wrong business would hand that business an unearned +0.7.
  //
  // SIX of the owner's eighteen TikToks are deliberately NOT here:
  //   • 7666145500608957726 — a product/restock post, no venue at all
  //   • 7638649545693416735 — Pass-a-Grille Beach resolves to a NEIGHBORHOOD
  //     with no rating; no rating means no Wayfind Score, so the boost has
  //     nothing to attach to
  //   • 7648309733404724510 — "Frankie's, an Italian deli in Southwest
  //     Florida" resolves to Riverview, which is Tampa, not southwest Florida.
  //     Plausible is not verified.
  //   • 7669122397286452511 (Wildcore Club), 7661786767351188767 (Whitney's),
  //     7650713334408285470 (SkyBeach Resort) — no unambiguous Google match
  // Each needs one line from the owner naming the venue, then it lands.
  { key: "gamble-creek-farms-parrish", placeId: "ChIJfUYeWmAlw4gReflS439GCg0", match: { name: "Gamble Creek", city: "Parrish" }, displayName: "Gamble Creek Farms",
    address: "14950 Golf Course Rd, Parrish, FL 34219", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@parrishfloridahomes/video/7625665948711718158", creator: "parrishfloridahomes" }] },
  { key: "mote-sea-aquarium-sarasota", placeId: "ChIJRyOEfAo5w4gR664aD_YYBLU", match: { name: "Mote Science Education Aquarium", city: "Sarasota" }, displayName: "Mote Science Education Aquarium (SEA)",
    address: "225 University Town Center Dr, Sarasota, FL 34243", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7647673425548430605", creator: "manateelittlelocals" }] },
  { key: "bishop-museum-bradenton", placeId: "ChIJr7ec9tEXw4gRwicCx3wfH2w", match: { name: "Bishop Museum", city: "Bradenton" }, displayName: "The Bishop Museum of Science and Nature",
    address: "201 10th St W, Bradenton, FL 34205", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7649896505108598047", creator: "manateelittlelocals" }] },
  { key: "eleanors-coffee-cakes-palmetto", placeId: "ChIJHR5ndAAXw4gR8YMNFEoI_f0", match: { name: "Eleanors Coffee", city: "Palmetto" }, displayName: "Eleanors Coffee & Cakes",
    address: "449 10th Ave W, Palmetto, FL 34221", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7651059904530205982", creator: "manateelittlelocals" }] },
  { key: "heritage-harbour-park-bradenton", placeId: "ChIJhTVjs3o7w4gRzLPhLiXpCXs", match: { name: "Heritage Harbour Park", city: "Bradenton" }, displayName: "Heritage Harbour Park",
    address: "Bradenton, FL 34212", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7656593993286913311", creator: "manateelittlelocals" }] },
  { key: "northeast-venice-park-nokomis", placeId: "ChIJFaUWcgBbw4gRDb7B9bck8OU", match: { name: "Northeast Venice Park", city: "Nokomis" }, displayName: "Northeast Venice Park",
    address: "3560 Laurel Rd E, Nokomis, FL 34275", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7652542591308729631", creator: "manateelittlelocals" }] },
  { key: "lakewood-ranch-library-bradenton", placeId: "ChIJ_wDB-_Mxw4gR7-VDggiDis0", match: { name: "Lakewood Ranch Library", city: "Bradenton" }, displayName: "Lakewood Ranch Library",
    address: "16410 Rangeland Pkwy, Bradenton, FL 34211", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7665365282323582238", creator: "manateelittlelocals" }] },
  { key: "aleur-event-collective-sarasota", placeId: "ChIJh3AM9dxBw4gRhaIkp0z8rQE", match: { name: "ALEUR", city: "Sarasota" }, displayName: "ALEUR-Event Collective",
    address: "1001 Central Ave, Sarasota, FL 34236", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7666837987786820895", creator: "manateelittlelocals" }] },
  { key: "jj-foxs-treehouse-bradenton", placeId: "ChIJeTU_Lhk9w4gRYtxmZ9i_yP4", match: { name: "JJ Fox", city: "Bradenton" }, displayName: "JJ Fox's Treehouse",
    address: "907 57th St E, Bradenton, FL 34208", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7662469985997983006", creator: "manateelittlelocals" }] },
  { key: "capybara-cafe-st-petersburg", placeId: "ChIJHTdUDQT9wogRB5cYNqzhm_E", match: { name: "Capybara Cafe", city: "St. Petersburg" }, displayName: "Capybara Cafe",
    address: "4703 Park St N, St. Petersburg, FL 33709", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7618749588236668191", creator: "manateelittlelocals" }] },
  { key: "hogans-place-gibsonton", placeId: "ChIJi0X6m8_RwogRmw_ipYjNjpc", match: { name: "Hogan's Place", city: "Gibsonton" }, displayName: "Hogan's Place",
    address: "7023 Gibsonton Dr, Gibsonton, FL 33534", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7643181676293639455", creator: "manateelittlelocals" }] },
  { key: "popstroke-sarasota", placeId: "ChIJATacWyI5w4gR-qfYvgyJnfk", match: { name: "PopStroke", city: "Sarasota" }, displayName: "PopStroke",
    address: "195 University Town Center Dr, Sarasota, FL 34243", category: "Activities",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@manateelittlelocals/video/7667009868250877214", creator: "manateelittlelocals" }] },
  { key: "joy-coffee-bradenton", placeId: "ChIJ1U_vFp0Xw4gRGKl6mJGJ9UI", match: { name: "Joy Coffee", city: "Bradenton" },
    address: "4524 14th St W, Bradenton, FL 34207", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7662923109749640461", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dd5S1XViNoA/", creator: "cindy.selects" }] },

  // ── 2026-08-22 batch: four more @cindy.selects finds (owner-supplied links) ──
  //
  // PROVENANCE, stated because attribution is the whole game here. Captions came
  // from TikTok's own public oEmbed endpoint (no scraping). The VENUE came from
  // each video's own location tag — item.poi.address in TikTok's page data, read
  // through the owner's logged-in browser — wherever the creator tagged one, and
  // never from a hashtag. Two of the four carry no POI tag; for those the venue
  // is the one the caption names outright ("Root & Seed", "Tuscan Hills"), each
  // of which resolves to exactly ONE operating Florida business. Every address
  // was then resolved to a Google place_id via the Places text-search API with
  // this repo's own server key, so PASS 1 settles attribution exactly and no
  // name collision can hand the credit to the wrong business.
  //
  // The fifth link the owner sent (video 7668826743108537613) is already curated
  // above as seek-first-coffee-shop-orlando — a duplicate, not a new find, and it
  // is deliberately NOT repeated here: two entries whose videos overlap would
  // double-count the creator's spot total in allCreators().
  { key: "maple-street-biscuit-dr-phillips-orlando", placeId: "ChIJwTbbJpx_54gRN5aKRhMcC18", match: { name: "Maple Street Biscuit", city: "Orlando" }, displayName: "Maple Street Biscuit Company",
    /* note: "The video's own location tag reads 11810 Glass House Ln #140, Orlando — the Dr. Phillips store. EIGHT Florida locations share this name (Riverview, Tampa, St. Pete, Kissimmee, Winter Garden, Oviedo…), and the caption's #MapleStreetBiscuitCompany hashtag names none of them. The placeId is the only thing keeping this credit on the right storefront; do not fall back to name+city here.", */
    address: "11810 Glass House Ln #140, Orlando, FL 32836", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7675873812293963022", creator: "cindy.selects" }] },
  { key: "root-and-seed-lakewood-ranch", placeId: "ChIJNx9_bQA5w4gRnwQGGQQhsLQ", match: { name: "Root and Seed", city: "Bradenton" }, displayName: "Root & Seed",
    /* note: "City is Bradenton, not Lakewood Ranch, because Bradenton is what the postal address and Wayfind's own place record say (34202); the creator's #LakewoodRanch hashtag is the neighbourhood name, and a city key that no place record carries would strand this row in browse-by-location. match.name uses \"and\" rather than \"&\" on purpose — norm() turns \"&\" into a space, so \"Root & Seed\" normalises to \"root seed\" and would NOT be a substring of the listing's own \"Root and Seed - Coffee & Gluten free bakery\".", */
    address: "8209 Natures Way Unit 107, Bradenton, FL 34202", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7673644888927292685", creator: "cindy.selects" }] },
  { key: "tuscan-hills-coffee-parrish", placeId: "ChIJPSkey7Elw4gR5gvfcin8NQc", match: { name: "Tuscan Hills", city: "Parrish" }, displayName: "Tuscan Hills Coffee Company",
    /* note: "The creator names Wayfind's own score in the video (\"I looked them up on Wayfind and it gave Tuscan Hills a 7.8/10 — did Wayfind get this one right?\"). Small listing (5 Google ratings at curation time), so the Wayfind Score is thin here by design, not by error.", */
    address: "12205 81st St E, Parrish, FL 34219", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7673283810074676494", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DccTV0rJaHI/", creator: "cindy.selects" }] },
  { key: "hashtag-cafe-sarasota", placeId: "ChIJEUEmzE1Bw4gRHHXe_oxJF7E", match: { name: "Hashtag Cafe", city: "Sarasota" }, displayName: "Hashtag Café",
    /* note: "Location tag on the video: 2781 Bee Ridge Rd, Sarasota. norm() strips the accent, so the \"Hashtag Cafe\" root really does match the listing's \"Hashtag Café\".", */
    address: "2781 Bee Ridge Rd, Sarasota, FL 34239", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@cindy.selects/video/7671424535832431885", creator: "cindy.selects" }] },

  // ═══════════════════════════════════════════════════════════════════════════
  // v6.94 (2026-08-02, owner: "add these influencers... the more we have these
  // the more we will gain the respect from the users") — three new creator
  // partnerships, same verification bar as the cindy.selects batch above:
  // every reel opened and read directly (own real captions, own real
  // addresses given by the creator or cross-checked against a live
  // business-directory listing), RENDER NOW (real native Instagram reel/post
  // URLs — canonical /reel/<id>/ or /p/<id>/ form, no username prefix, so
  // lib/videoEmbed.js's regex actually resolves an embeddable player).
  // ═══════════════════════════════════════════════════════════════════════════

  // ── @katelynintampa — "Katelyn | Tampa Local Guide" (Tampa / St. Pete) ──
  { key: "catrinas-tacos-tampa", placeId: "ChIJ8w2n6UbDwogRGn3pnZEbbGQ", match: { name: "Catrina's Tacos", city: "Tampa" },
    address: "1611 N Howard Ave, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DZS1ZQGpK77/", creator: "katelynintampa" }] },
  { key: "lucky-tigre-tampa", placeId: "ChIJKZW0N5XDwogRoKTCdhDprnU", match: { name: "Lucky Tigre", city: "Tampa" },
    address: "1901 N Howard Ave, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DYkwpV9Rr6Y/", creator: "katelynintampa" },
      { platform: "tiktok", url: "https://www.tiktok.com/@day_rates_it/video/7671389873693003022", creator: "day_rates_it" }] },
  { key: "palaus-restaurant-tampa", placeId: "ChIJEY056ITDwogRI0slAWqPSgk", match: { name: "Palaus Restaurant", city: "Tampa" },
    address: "2301 N Armenia Ave, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DbTYFQupyxt/", creator: "katelynintampa" }] },
  // v8.42 — CORROBORATED. @cailincoastal filmed the same retro coffee shop
  // independently of @katelynintampa. Second of the two places in the library
  // that clear CORROBORATION_MIN_CREATORS (lib/trendSignal.js).
  { key: "atomic-cat-st-petersburg", placeId: "ChIJSbDatOjnwogRLPoi6_FtJrM",
    match: { name: "Atomic Cat", city: "St. Petersburg" },
    address: "10387 Gandy Blvd N, St. Petersburg, FL 33702", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DbHSDSmpR6r/", creator: "katelynintampa" },
      { platform: "instagram", url: "https://www.instagram.com/p/DbEPx0JP4bX/", creator: "cailincoastal", /* postedAt: "2026-07-21", */ }] },
  { key: "ro-hyde-park-tampa", placeId: "ChIJe_sgCQTFwogRzB1ctERShiI",
    match: { name: "Ro Hyde Park", city: "Tampa" },
    address: "1500 W Swann Ave, Tampa, FL 33606", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DbDuqRGpOal/", creator: "katelynintampa" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" }] },

  // ── @fashion.eat.travel — "Ara Ayala, Travel & Food, FL" (Miami) ──
  // v8.43 — CORROBORATED. @gabrielaromero11 filmed the same Wynwood bakery
  // independently of @fashion.eat.travel, for its weekend brunch. placeId added
  // with the second video, which also retires the accent worry in the note
  // below: PASS 1 no longer depends on how the û survives encoding.
  { key: "boulan-wynwood-miami", placeId: "ChIJ18poUgC32YgRBBvIMo3rIH8",
    match: { name: "Boulan", city: "Miami" }, /* note: "Root kept to \"Boulan\" — norm() strips the accent on Boûlan's û, so the accented form can silently fail a substring match depending on how Wayfind's own place-name string is encoded.", */
    address: "69 NW 24th St, Miami, FL 33127", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/Dbihv67xOtC/", creator: "fashion.eat.travel" },
      { platform: "instagram", url: "https://www.instagram.com/p/DaXzACXOrPE/", creator: "gabrielaromero11", reach: 2135, /* postedAt: "2026-07-04", */ }] },
  { key: "mayfair-grill-miami", placeId: "ChIJ9R87L0i32YgR57jkvcj_oVI", match: { name: "Mayfair Grill", city: "Miami" },
    address: "3000 Florida Ave, Coconut Grove, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbgRMv0lcsL/", creator: "fashion.eat.travel" }] },
  // v8.43 — CORROBORATED, and found the hard way: the Miami batch generated a
  // SECOND entry under this exact key before anything noticed, because the key
  // was derived from the venue and the venue was already here. Nothing in the
  // build would have caught it — creatorVideosFor() returns the FIRST placeId
  // match and CURATED.find() the first key match, so the later duplicate would
  // simply never have rendered, silently, forever. scripts/test-creator-
  // corroboration.mjs now fails the build on a duplicate key or placeId.
  { key: "el-churrascaso-miami-lakes", placeId: "ChIJxXAWDgCl2YgRjgwndTs5qbk",
    match: { name: "El Churrascaso", city: "Miami Lakes" },
    address: "7419 Miami Lakes Dr, Miami Lakes, FL 33014", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/Dbdac7kxq5l/", creator: "fashion.eat.travel" },
      { platform: "instagram", url: "https://www.instagram.com/p/DXuw7y9Dq-g/", creator: "gabrielaromero11", reach: 453, /* postedAt: "2026-04-29", */ }] },

  // ── @neverboredinorlando (Central Florida day trips near Orlando) ──
  { key: "silver-moon-drive-in-lakeland", placeId: "ChIJ1dJMdEc43YgRmII076Tbhmg", match: { name: "Silver Moon Drive-In", city: "Lakeland" },
    address: "4100 New Tampa Hwy, Lakeland, FL 33815", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DYDJ0rxJA8K/", creator: "neverboredinorlando" }] },
  { key: "catboat-clermont", match: { name: "Catboat Clermont", city: "Clermont" },
    address: "10354 Cypress Cove Ln, Clermont, FL 34711", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DVymPmojQ0x/", creator: "neverboredinorlando" }] },
  { key: "old-sugar-mill-pancake-house-de-leon-springs", placeId: "ChIJw3Z_hMsD54gRs2E9zBypvo8", match: { name: "Old Sugar Mill Pancake House", city: "De Leon Springs" },
    address: "601 Ponce De Leon Blvd, De Leon Springs, FL 32130", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DUx0WfhDSxh/", creator: "neverboredinorlando" }] },
  { key: "main-street-pizza-kissimmee", placeId: "ChIJ3-llxCKE3YgRTRx3PIudu5k", match: { name: "Main Street Pizza", city: "Kissimmee" },
    address: "16 Broadway, Kissimmee, FL 34741", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DbdVdP4g75L/", creator: "neverboredinorlando" }] },
  // Owner intake 2026-11-28 ("add all of this girl videos ... if she reviews a
  // place below 9 do not include"). Every placeId is a live wf_inventory row
  // whose base Wayfind Score (rating + review count, before any creator bump)
  // is 9.0 or higher. Places under 9.0, sponsored (#ad / #partner) posts,
  // roundups, giveaways and places with no card yet are listed, with reasons,
  // in docs/curation/neverboredinorlando-2026-11-28.md.
  { key: "great-escape-room-orlando", placeId: "ChIJgWr-M_x654gRRd7J_Abj-SY",
    match: { name: "The Great Escape Room Orlando", city: "Orlando" },
    address: "23 1/2 S Magnolia Ave, Orlando, FL 32801", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dd9Cs-8g-b5/", creator: "neverboredinorlando", postedAt: "2026-10-01", seasons: ["halloween"] }] },
  { key: "mordisco-steakhouse-orlando", placeId: "ChIJQZWqDwB_54gRwgC3FkgEVys",
    match: { name: "Mordisco Steakhouse", city: "Orlando" },
    address: "11030 International Dr, Orlando, FL 32821", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dd92AcYp0eg/", creator: "neverboredinorlando", postedAt: "2026-10-01" }] },
  { key: "tibbys-new-orleans-kitchen-winter-park", placeId: "ChIJTV2FLOpv54gRnKJoIUJxaTA",
    match: { name: "Tibby's New Orleans Kitchen", city: "Winter Park" },
    address: "2203 Aloma Ave, Winter Park, FL 32792", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeEv2wWgkNs/", creator: "neverboredinorlando", postedAt: "2026-10-04" }] },
  { key: "howey-mansion-howey-in-the-hills", placeId: "ChIJ55iXpqGW54gRMcwTvxeeD5g",
    match: { name: "The Howey Mansion", city: "Howey-in-the-Hills" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Ddufx7VJ3uy/", creator: "neverboredinorlando", postedAt: "2026-09-25" }] },
  { key: "lake-apopka-wildlife-drive", placeId: "ChIJNTn4Jsud54gRNiSjBtKBnyg",
    match: { name: "Lake Apopka Wildlife Drive", city: "Apopka" },
    address: "2850 Lust Rd, Apopka, FL 32703", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DewOW2Hgv4y/", creator: "neverboredinorlando", postedAt: "2026-10-21" }] },
  { key: "ponce-de-leon-inlet-lighthouse", placeId: "ChIJw2VLy7sp54gRE6a7GJmmDaY",
    match: { name: "Ponce de Leon Inlet Lighthouse & Museum", city: "Ponce Inlet" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeN0Cb3NFTw/", creator: "neverboredinorlando", postedAt: "2026-10-08" }] },
  { key: "boggy-creek-airboat-adventures-kissimmee", placeId: "ChIJE1158xWa3YgRyxYmba83M0o",
    match: { name: "Boggy Creek Airboat Adventures", city: "Kissimmee" },
    address: "2001 E Southport Rd, Kissimmee, FL 34746", category: "Activities",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DeIfEnYt1xG/", creator: "neverboredinorlando", postedAt: "2026-10-06", seasons: ["halloween"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dd5AzgVtUPA/", creator: "neverboredinorlando", postedAt: "2026-09-30", seasons: ["halloween"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dd9XDAUAvKz/", creator: "neverboredinorlando", postedAt: "2026-10-01", seasons: ["halloween"] },
    ] },
  // New cards built 2026-12-01 by the owner-only name intake
  // (app/api/cron/place-name-ingest): each scored 9.0+ on its own live Google
  // rating, with a Google photo, before any Reel was attached.
  { key: "level99-disney-springs", placeId: "ChIJo0jZYuh_3YgR47dTr4KVdTY",
    match: { name: "Level99 Disney Springs", city: "Lake Buena Vista" },
    address: "1486 East Buena Vista Dr, Lake Buena Vista, FL 32830", category: "Activities",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DfUmydlgws9/", creator: "neverboredinorlando", postedAt: "2026-11-04" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfKZ1D4AOEw/", creator: "neverboredinorlando", postedAt: "2026-10-31" },
    ] },
  { key: "norwoods-restaurant-treehouse-new-smyrna-beach", placeId: "ChIJWVX-TVgp54gRYgFGRTSzNac",
    match: { name: "Norwood's Restaurant & Treehouse Bar", city: "New Smyrna Beach" },
    address: "400 2nd Ave E, New Smyrna Beach, FL 32169", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DeK1281p2jL/", creator: "neverboredinorlando", postedAt: "2026-10-06" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DePXb4Zg5NW/", creator: "neverboredinorlando", postedAt: "2026-10-08" },
    ] },
  { key: "myakka-elephant-ranch-myakka-city", placeId: "ChIJvVDDqE0zw4gRTD5m11y4aOM",
    match: { name: "Myakka Elephant Ranch", city: "Myakka City" },
    address: "4450 Verna Bethany Rd, Myakka City, FL 34251", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfNfiE1gBFK/", creator: "neverboredinorlando", postedAt: "2026-11-01" }] },


  // ════════════════════════════════════════════════════════════════════════════
  // v6.96 (2026-08-06, owner: "lets make sure to link these instagram influencer
  // and add the places like we have been ... make sure the places receive a b[o]ost
  // due to the influencer video") — @alexandramartin_tv, 20 reels, all South Florida.
  //
  // EVERY entry carries a REAL Google placeId. That is new, and it is the point.
  // Until this batch, curated Miami entries matched by NAME only, and no Miami
  // place existed in wf_inventory at all — so creatorVideosFor() never matched a
  // feed place, and app/home.js's VIDEO_BOOST (45) had nothing to apply to. The
  // three fashion.eat.travel Miami entries above had been in that state since
  // v6.94. Fixed at the root, in this order: (1) unlocked the miami metro via the
  // app's own /api/city/unlock (90 places + 145 Viator experiences), (2) resolved
  // all 20 venues through the app's own /api/places/search to real place_ids,
  // (3) upserted them through the canonical wf_add_inventory_place RPC as
  // source='creator_curation'. Verified live: wf_best_picks(25.7617,-80.1918)
  // returns every one of them.
  //
  // CAPTIONS ARE WAYFIND'S OWN WORDS, as everywhere else in this file — her real
  // captions are her copyright and would be duplicate content. Each line below
  // keeps the SPECIFIC thing she actually showed (the Sunday-only market, the
  // walk-up window, oxtail on Saturdays) because that detail is what makes a
  // recommendation worth reading. The credit + link-out is how she benefits.
  // ════════════════════════════════════════════════════════════════════════════

  // ── @alexandramartin_tv — South Florida food + hidden gems ──
  // NOTE on ordering: the entry for the venue literally named "PASTA" is placed
  // BEFORE "Borti Pasta Bar" ON PURPOSE, and must stay there. norm("pasta") is a
  // substring of norm("borti pasta bar"), so under the old first-match-wins
  // matcher this order actively mis-attributes Borti's reel to PASTA. That is
  // exactly what we want the arrangement to do: it makes the collision REAL in
  // the data, so scripts/check-creator-video-boost.mjs genuinely fails if anyone
  // reintroduces order-dependent matching. Ordering these "safely" would hide
  // the bug from the guard written to catch it.
  { key: "pasta-wynwood-miami", placeId: "ChIJN_06nHi32YgRySCC7mR6HUM", match: { name: "PASTA", city: "Miami" },
    address: "124 NW 28th St, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY7khOvx34K/", creator: "alexandramartin_tv", reach: 3400 }] },
  { key: "borti-pasta-bar-miami", placeId: "ChIJy5C9Qk2x2YgRe4lg1zuS8iA", match: { name: "Borti", city: "Miami" },
    address: "8300 NE 2nd Ave, Miami, FL 33138", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DalR3Xxxavv/", creator: "alexandramartin_tv", reach: 2400 }] },
  { key: "charlatam-miami", placeId: "ChIJsQI4pFG32YgRu9buf2FGB94", match: { name: "Charlatam", city: "Miami" },
    address: "2525 SW 3rd Ave, Miami, FL 33129", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbbyA0xN0PG/", creator: "alexandramartin_tv", reach: 545 }] },
  { key: "la-tiendita-ii-miami-beach", placeId: "ChIJ61FPT4W02YgRkJQX7JyuJx0", match: { name: "La Tiendita", city: "Miami Beach" },
    address: "414 16th St, Miami Beach, FL 33139", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da8ArSoxGca/", creator: "alexandramartin_tv", reach: 885 }] },
  { key: "wat-buddharangsi-homestead", placeId: "ChIJYTi0cLTC2YgRe4PpurmXWQM", match: { name: "Wat Buddharangsi", city: "Homestead" },
    address: "15200 SW 240th St, Homestead, FL 33032", category: "Activities",
    /* note: "City token is \"Homestead\" — what the temple is universally known by and what people search. Google's formatted address returns the postal designation \"Princeton, FL 33032\". Recorded so the call is checkable rather than opaque; attribution keys on placeId, so the token only affects directory grouping.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZtB5VGRQJW/", creator: "alexandramartin_tv", reach: 9500 }] },
  { key: "hurrem-hammam-north-miami", placeId: "ChIJM6d-F5Gt2YgR4xiZtJnzG68", match: { name: "Hurrem Hammam", city: "North Miami" },
    address: "14652 Biscayne Blvd, North Miami, FL 33181", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZNWyDBR5MV/", creator: "alexandramartin_tv", reach: 7500 }] },
  { key: "ichimi-midtown-miami", placeId: "ChIJTwAMw0Cx2YgRw0ke2G7Z7ko", match: { name: "Ichimi", city: "Miami" },
    address: "118 Buena Vista Blvd, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYNta3cRRWQ/", creator: "alexandramartin_tv", reach: 2200 }] },
  { key: "mi-colombia-miami-beach", placeId: "ChIJT2rHbuay2YgRfsErmiRgvMQ", match: { name: "Mi Colombia", city: "Miami Beach" },
    address: "702 71st St, Miami Beach, FL 33141", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXxkLiAR4xW/", creator: "alexandramartin_tv", reach: 7700 }] },
  // v8.45 — CORROBORATED. Two Miami creators on the same downtown hotel
  // rooftop, independently.
  { key: "yamashiro-miami", placeId: "ChIJG-Tq3xy32YgR7QyvDubSiLA", match: { name: "Yamashiro", city: "Miami" },
    address: "159 NE 6th St, Miami, FL 33132", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DRFWfOqAGRa/", creator: "estefani.ruizruiz" },
      { platform: "instagram", url: "https://www.instagram.com/p/DW7WWaxRtox/", creator: "alexandramartin_tv", reach: 6400 },
      { platform: "instagram", url: "https://www.instagram.com/p/DWMWQsTEQxh/", creator: "iviethefoodie", /* postedAt: "2026-03-22" */ }] },
  { key: "andres-carne-de-res-miami-beach", placeId: "ChIJOZIFBwC12YgRieEn821YBic", match: { name: "Andres Carne de Res", city: "Miami Beach" },
    address: "455 Lincoln Rd, Miami Beach, FL 33139", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DW44WKUxbgZ/", creator: "alexandramartin_tv", reach: 3800 }] },
  { key: "chefsfull-food-truck-miami", placeId: "ChIJ5Z1h9M3D2YgRkUQhvnVypfQ", match: { name: "Chefsfull", city: "Miami" },
    address: "9191 SW 137th Ave, Miami, FL 33186", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWkJnwERymp/", creator: "alexandramartin_tv", reach: 5000 }] },
  // v8.45 — CORROBORATED. @iviethefoodie filmed the same Doral tres leches
  // factory independently of @alexandramartin_tv.
  { key: "tres-leches-factory-doral", placeId: "ChIJqZppyNO72YgRGGXMaUINCMM", match: { name: "Tres Leches Factory", city: "Doral" },
    address: "5213 NW 79th Ave, Doral, FL 33166", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DWpUwoUxBs8/", creator: "alexandramartin_tv", reach: 6900 },
      { platform: "instagram", url: "https://www.instagram.com/p/DVjSnP4Ean7/", creator: "iviethefoodie", reach: 4572, /* postedAt: "2026-03-06" */ }] },
  { key: "bella-miami-beach", placeId: "ChIJ-WgWlqq12YgRLqHWVu34USo", match: { name: "Bella Miami Beach", city: "Miami Beach" },
    address: "236 21st St, Miami Beach, FL 33139", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWFRNWCRDH2/", creator: "alexandramartin_tv", reach: 1800 }] },
  { key: "sushiato-doral", placeId: "ChIJpYiE0s6_2YgRncfqRBxOs_M", match: { name: "Sushiato", city: "Doral" },
    address: "4261 NW 107th Ave, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWAFlN6RQii/", creator: "alexandramartin_tv", reach: 4600 }] },
  { key: "domaselo-little-havana-miami", placeId: "ChIJnY-BzZS32YgRP-9tqv6E6xs", match: { name: "domaselo", city: "Miami" },
    address: "2691 SW 11th St, Miami, FL 33135", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUEoV86EU2W/", creator: "alexandramartin_tv", reach: 8800 }] },
  { key: "yambo-express-miami", placeId: "ChIJf4__A_HB2YgR9arNkSGbUaM", match: { name: "Yambo Express", city: "Miami" },
    address: "12005 SW 129th Ct, Miami, FL 33186", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTjJO5ikdG5/", creator: "alexandramartin_tv", reach: 29900 }] },
  // v8.43 — CORROBORATED, and the cleanest case in the library: two Miami
  // creators went to the same Hialeah counter six months apart and BOTH came
  // for the pan con bistec. That is the difference between a recommendation
  // and a consensus, which is exactly what the trend flag is for.
  { key: "pronto-cafe-hialeah", placeId: "ChIJA3BFE2G72YgRJ13Z8fc5eto", match: { name: "Pronto", city: "Hialeah" },
    address: "86 W 29th St, Hialeah, FL 33012", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DSlAeXbER_X/", creator: "alexandramartin_tv", reach: 1900 },
      { platform: "instagram", url: "https://www.instagram.com/p/DXsIouEkytg/", creator: "gabrielaromero11", reach: 769, /* postedAt: "2026-04-28", */ },
      // v8.45 — THREE CREATORS, the first place in the library to get there.
      // @iviethefoodie names this counter in her pan con lechon round-up.
      // That matters mechanically and not just as a milestone:
      // corroborationFromCount() runs 0.75 at two creators and 0.875 at three,
      // so this is the first entry sitting ABOVE the base of that curve.
      { platform: "instagram", url: "https://www.instagram.com/p/DUjZuW_EQuZ/", creator: "iviethefoodie", reach: 1668, /* postedAt: "2026-02-09" */ }] },
  { key: "la-casita-tropical-hollywood", placeId: "ChIJZ8VImgCp2YgRDymqli3x3IE", match: { name: "La Casita Tropical", city: "Hollywood" },
    address: "6301 Johnson St, Hollywood, FL 33024", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DR0GLb1EbfZ/", creator: "alexandramartin_tv", reach: 26300 }] },
  { key: "ay-bendito-miami", placeId: "ChIJ687YflPA2YgR_QjPW4hRGyw", match: { name: "Ay Bendito", city: "Miami" },
    address: "9225 SW 137th Ave, Miami, FL 33186", category: "Food",
    /* note: "Her reel described this as a roving pop-up and pointed followers to the creator's IG for that week's spot. Google now lists a fixed Kendall address, which is what we key on. The caption below therefore claims a dish, not a schedule.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXFm2CPR_Qa/", creator: "alexandramartin_tv", reach: 9600 }] },


  // ════════════════════════════════════════════════════════════════════════════
  // v6.96b (2026-08-06) — @secretsoftampabay (Tampa / St. Pete: new openings,
  // upscale rooms, date night).
  //
  // Every video now records `reach` — LIKES, read off the post, named for what
  // it is because Instagram exposes no play count anywhere readable. It drives
  // lib/creatorBoost.js, where more reach earns a larger boost (owner: "the
  // higher the view count the bigger the boost").
  //
  // FOUR OF HER PICKS ARE HANDLED SPECIALLY, and each is a rule, not a one-off:
  //   • Haven (South Tampa), 4.5 / 1,168 — NOT ADDED. Her reel said "serving
  //     till summer 2026"; Google now returns CLOSED_PERMANENTLY. It is August.
  //   • Tommy's Chophouse (Ybor) — NOT ADDED. Google's own display name is
  //     "Tommy's Chophouse - Opening Soon" and it carries 15 reviews. We do not
  //     recommend a restaurant that has not opened.
  //   • Palmette (3.7 / 56) and Riverwalk Terrace (3.9 / 88) — ADDED, but they
  //     sit BELOW CREATOR_MIN_RATING, so creatorBoostFor() returns 0 for both.
  //     Her video still shows on their place cards and in her directory; it
  //     just does not move them up a list headed "best near you". The floor
  //     governs rank only.
  // ════════════════════════════════════════════════════════════════════════════

  { key: "rio-izakaya-tampa", placeId: "ChIJw3vqvtndwogRobHwt-M78qw", match: { name: "Rio Izakaya", city: "Tampa" },
    address: "5232 Bridge St, Tampa, FL 33611", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWwEk5aETOW/", creator: "secretsoftampabay", reach: 2800 }] },
  { key: "o-ku-tampa", placeId: "ChIJzY7HwxfDwogRLhC31vgX3ZY", match: { name: "O-Ku", city: "Tampa" },
    address: "2907 W Bay to Bay Blvd, Tampa, FL 33629", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY1-DCgxzwQ/", creator: "secretsoftampabay", reach: 11900 }] },
  { key: "palmette-tampa", placeId: "ChIJzQJrFNfpwogRXVE296Q-hIM", match: { name: "Palmette", city: "Tampa" },
    address: "7627 W Courtney Campbell Cswy, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVqnRLIjhpX/", creator: "secretsoftampabay", reach: 1600 }] },
  { key: "predalina-tampa", placeId: "ChIJ7aECsrzFwogRKra8aP0X5cE", match: { name: "Predalina", city: "Tampa" },
    address: "1001 E Cumberland Ave, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTDIKkaka9Y/", creator: "secretsoftampabay", reach: 1900 }] },
  { key: "urban-stillhouse-st-petersburg", placeId: "ChIJq6q6ujDiwogRxFvyGOkUW9A", match: { name: "Urban Stillhouse", city: "St. Petersburg" },
    address: "2232 5th Ave S, St. Petersburg, FL 33712", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DR9optOkYj7/", creator: "secretsoftampabay", reach: 7700 }] },
  { key: "sorsi-waterfront-tampa", placeId: "ChIJJeuujrDFwogRZWZ69psQAa4", match: { name: "SORSI", city: "Tampa" },
    address: "601 S Harbour Island Blvd Ste 100, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DR4pktGkZGF/", creator: "secretsoftampabay", reach: 1000 }] },
  { key: "stovall-house-tampa", placeId: "ChIJ1ZTeIVrdwogRkMOsdzgVFYA", match: { name: "Stovall House", city: "Tampa" },
    address: "4621 Bayshore Blvd, Tampa, FL 33611", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DRab0KSDbJ4/", creator: "secretsoftampabay", reach: 1700 }] },
  { key: "piccolo-buco-tampa", placeId: "ChIJFRtVgujBwogRBhpnTaxHUE0", match: { name: "Piccolo Buco", city: "Tampa" },
    address: "14904 N Dale Mabry Hwy, Tampa, FL 33618", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DP_hrJJjayi/", creator: "secretsoftampabay", reach: 3300 }] },
  { key: "hyde-park-village-tampa", placeId: "ChIJQZRp15bDwogReY6sMTk-YWg", match: { name: "Hyde Park Village", city: "Tampa" },
    address: "1602 W Swann Ave, Tampa, FL 33606", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DPWEr2ijski/", creator: "secretsoftampabay", reach: 2800 },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" },
      { platform: "tiktok", url: "https://www.tiktok.com/@wanderwithemely/video/7561215478279015694", creator: "wanderwithemely" }] },
  { key: "1983-tampa", placeId: "ChIJ0aB-cKPDwogRCb9YmF_OOhI", match: { name: "1983", city: "Tampa" },
    address: "2616 S MacDill Ave, Tampa, FL 33629", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DN5gZSTji9i/", creator: "secretsoftampabay", reach: 1600 }] },
  { key: "circles-waterfront-apollo-beach", placeId: "ChIJ0Ts6lqTZwogRCYwOKw7pW2g", match: { name: "Circles Waterfront", city: "Apollo Beach" },
    address: "1212 Apollo Beach Blvd, Apollo Beach, FL 33572", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DNdU5P3OtXD/", creator: "secretsoftampabay", reach: 2000 }] },
  { key: "rocca-tampa", placeId: "ChIJ1WZIXhjFwogR1M-_3DXnG6Y", match: { name: "Rocca", city: "Tampa" },
    address: "323 W Palm Ave, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DMxU4QPuOeO/", creator: "secretsoftampabay", reach: 650 }] },
  { key: "st-regis-longboat-key", placeId: "ChIJaRL0syxrw4gRHAo4CxKP9IY", match: { name: "St. Regis Longboat Key", city: "Longboat Key" },
    address: "1601 Gulf of Mexico Dr, Longboat Key, FL 34228", category: "Hotels",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DLfaZB1uiVQ/", creator: "secretsoftampabay", reach: 944 }] },
  { key: "elliott-aster-st-petersburg", placeId: "ChIJnZwugRXhwogRpN-HY445tJM", match: { name: "Elliott Aster", city: "St. Petersburg" },
    address: "501 5th Ave NE, St. Petersburg, FL 33701", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DKmfEUFOM-j/", creator: "secretsoftampabay", reach: 1400 }] },
  { key: "barcelona-wine-bar-tampa", placeId: "ChIJI_OEjj7DwogRcWK3mnLt9fU", match: { name: "Barcelona Wine Bar", city: "Tampa" },
    address: "2907 W Bay to Bay Blvd Ste A100, Tampa, FL 33629", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DKMjlvtOYDt/", creator: "secretsoftampabay", reach: 1200 }] },
  { key: "maru-rooftop-tampa", placeId: "ChIJ14hpXQDDwogRnzzMJmb0ylE", match: { name: "Maru", city: "Tampa" },
    address: "2909 W Bay to Bay Blvd Ste A-600, Tampa, FL 33629", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DJgsf_Eu-u6/", creator: "secretsoftampabay", reach: 2700 }] },
  { key: "riverwalk-terrace-tampa", placeId: "ChIJEeANUgDFwogRsSiGNytPdd0", match: { name: "Riverwalk Terrace", city: "Tampa" },
    address: "505 Water St, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DIL9_eyRdas/", creator: "secretsoftampabay", reach: 879 }] },
  { key: "latitude-28-clearwater-beach", placeId: "ChIJ6VPPdiz3wogRjsClFdAJ504", match: { name: "Latitude 28", city: "Clearwater Beach" },
    address: "691 S Gulfview Blvd, Clearwater Beach, FL 33767", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DIJpH5AxPtE/", creator: "secretsoftampabay", reach: 1800 }] },

  // Owner removal, 2026-09-11: inactive lifeinparrish account.


  // ════════════════════════════════════════════════════════════════════════════
  // v6.96c (2026-08-06) — @influencetampa (Courtney). Tampa Bay: dessert rooms,
  // waterfront seafood, new coffee shops, the iconic institutions. Her reach is
  // the highest in the library — the Salt Shack reel alone is 20,600 likes.
  //
  // TWO POSTS FROM THIS BATCH ARE NOT PLACES and are handled elsewhere:
  //   • Her monthly "events around Tampa Bay" round-up (20 dated events in one
  //     post) and the Water Street holiday-lights reel are EVENTS, not venues.
  //     They belong in lib/creatorEvents.js, which carries dates and expiry.
  //     Putting a dated thing in a place list is how you end up recommending a
  //     festival that finished five months ago.
  //   • Pura Vida (announced for Water Street and Midtown) is NOT OPEN. Same
  //     rule as Tommy's Chophouse: we do not recommend a restaurant that has
  //     not opened. Its reel stays uncurated until it has a real listing.
  // ════════════════════════════════════════════════════════════════════════════

  // ── @influencetampa — Tampa Bay ──
  { key: "berns-steak-house-tampa", placeId: "ChIJKQXHdmfDwogRJFCLuT7eJ6I", match: { name: "Bern's Steak House", city: "Tampa" },
    address: "1208 S Howard Ave, Tampa, FL 33606", category: "Food",
    /* note: "Two videos, one venue: the Harry Waugh Dessert Room sits inside Bern's and has no separate Google listing, so both reels resolve to the steakhouse. reachOf() takes the strongest, not the sum — a place is featured or it is not.", */
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/CvphpPutyPR/", creator: "influencetampa", reach: 8800 },
      { platform: "instagram", url: "https://www.instagram.com/p/DWBupkuDYSw/", creator: "influencetampa", reach: 1600 },
      // v8.45 — CORROBORATED. @influencetampa's two videos are ONE creator;
      // @iviethefoodie is the second, and the first to make this place trend.
      { platform: "instagram", url: "https://www.instagram.com/p/DcL8KUpxnIf/", creator: "iviethefoodie", reach: 5694, /* postedAt: "2026-08-18" */ },
      // Wayfind's own Reel (owner, 2026-12-25: our Bern's story on the card).
      { platform: "instagram", url: "https://www.instagram.com/reel/DhZTi6quv4Z/", creator: "gowayfind.app", postedAt: "2026-12-25" },
    ] },
  { key: "salt-shack-on-the-bay-tampa", placeId: "ChIJWSwkNNXdwogRCJUtqnx7je0", match: { name: "Salt Shack", city: "Tampa" },
    address: "615 Channelside Dr, Tampa, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/CuCRAYzLv3z/", creator: "influencetampa", reach: 20600 }] },
  { key: "sucre-table-tampa", placeId: "ChIJURkn5v7DwogR5XfGAWpOE74", match: { name: "Sucré Table", city: "Tampa" },
    address: "Tampa, FL", category: "Food",
    /* note: "Her reel featured a limited-run croissant that is long gone. The caption below describes the BAKERY, not that menu — a curated line that outlives its subject is a lie with a delay on it.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/CvPcmx2LYy7/", creator: "influencetampa", reach: 8600 }] },
  { key: "sapphire-tampa", placeId: "ChIJCUsmv-rDwogRFLK0RwWg_LE", match: { name: "Sapphire", city: "Tampa" },
    address: "4410 W Boy Scout Blvd, Tampa, FL 33607", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYj6SHYOzM_/", creator: "influencetampa", reach: 3200 }] },
  { key: "hog-island-fish-camp-dunedin", placeId: "ChIJl9A3H2PxwogRqvtZC7HHe_I", match: { name: "Hog Island Fish Camp", city: "Dunedin" },
    address: "Dunedin, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXJuFhfDSVq/", creator: "influencetampa", reach: 1100 }] },
  { key: "fortu-st-petersburg", placeId: "ChIJdaUo-PPhwogRii2HqysdgjI", match: { name: "Fortu", city: "St. Petersburg" },
    address: "St. Petersburg, FL", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DQrRVyHjce9/", creator: "influencetampa", reach: 954 },
      { platform: "instagram", url: "https://www.instagram.com/p/DQ7--eQCS2A/", creator: "tampaterrencee", reach: 3500 }
    ] },
  { key: "alessi-bakery-tampa", placeId: "ChIJJ1tmaHbDwogRxB86-j_tUjw", match: { name: "Alessi", city: "Tampa" },
    address: "Tampa, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYMuJ4rOTBo/", creator: "influencetampa", reach: 2500 },
             // 2026-10-09 audit: these two were a second entry ("alessi-bakeries-tampa") for the same
             // bakery; one place gets one entry so no creator's video is unreachable.
             { platform: "instagram", url: "https://www.instagram.com/p/DZ8Di3PpY3X/", creator: "tampaiman", reach: 871, /* postedAt: "2026-06-23", */ },
             { platform: "instagram", url: "https://www.instagram.com/p/Dayg5BhB0x6/", creator: "stufftodointampabay", reach: 582, /* postedAt: "2026-07-14", */ }] },
  { key: "beccofino-tampa", placeId: "ChIJoSQpEbDdwogR_pwYErjpEtk", match: { name: "Beccofino", city: "Tampa" },
    address: "5712 S MacDill Ave, Tampa, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ7flZquUi5/", creator: "influencetampa", reach: 1700 }] },
  { key: "tate-and-tilly-tampa", placeId: "ChIJZevb9ZHAwogROpUBDf-kHQ8", match: { name: "Tate & Tilly", city: "Tampa" },
    address: "14369 N Dale Mabry Hwy, Tampa, FL", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DU0nQjVjUUd/", creator: "influencetampa", reach: 414 }] },
  { key: "cafe-rialto-tampa", placeId: "ChIJ69YTzXPFwogRRTUQ-HGDL7g", match: { name: "Café Rialto", city: "Tampa" },
    address: "1617 N Franklin St, Tampa, FL", category: "Food",
    /* note: "4.7 stars on only 24 reviews — clears the rating floor but NOT CREATOR_MIN_REVIEWS, so it earns no rank boost yet. It is a genuinely new opening; the floor will let it through on its own once enough people have been.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYzX3OoutDc/", creator: "influencetampa", reach: 2900 }] },
  { key: "tampa-edition", placeId: "ChIJERKjMobFwogRU-c43PevXB0", match: { name: "Tampa EDITION", city: "Tampa" },
    address: "500 Channelside Dr, Tampa, FL 33602", category: "Hotels",
    /* note: "4.1 stars — BELOW CREATOR_MIN_RATING, so no rank boost. Her reel is about its Christmas decoration, which is seasonal; the seasonal side belongs in lib/creatorEvents.js, and this entry is only the hotel itself.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DRpQm0iDRx0/", creator: "influencetampa", reach: 1600 }] },


  // ════════════════════════════════════════════════════════════════════════════
  // v6.96e (2026-08-06) — @tampaterrencee. The biggest reach in the library by a
  // wide margin (the Sculley's reel alone is 128,700 likes, ten times anything
  // else here) and, for that reason, the batch that needed the most discipline.
  //
  // HE IS A VIRAL-MOMENT ACCOUNT, NOT A RECOMMENDATION ACCOUNT. Of 21 posts the
  // owner sent, ELEVEN name a venue and are curated below. TEN NAME NONE — a
  // packed bar, a concert, a sunset, a DJ set, a flood barrier — and are NOT
  // curated, because the only way to file them would be to guess which venue,
  // and a guess dressed as a recommendation is the exact failure this library
  // exists to prevent. His reach makes that worse, not better: a wrong guess
  // carried by a 128K-like post is a loud wrong guess.
  //
  // One post is deliberately excluded even though its venue IS identifiable:
  // the Rick Ross set (25.3K likes) was a PRIVATE COMPANY PARTY, as the
  // commenters point out. We do not list a party the public cannot attend.
  // ════════════════════════════════════════════════════════════════════════════

  // ── @tampaterrencee — Tampa Bay ──
  { key: "sculleys-madeira-beach", placeId: "ChIJD9Xl7lT8wogRJxFfsfNLji4", match: { name: "Sculley's", city: "Madeira Beach" },
    address: "190 Boardwalk Pl E, Madeira Beach, FL 33708", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DU_Cx5gjl47/", creator: "tampaterrencee", reach: 128700 }] },
  { key: "frankies-italian-deli-riverview", placeId: "ChIJeS-mqN_PwogRYCTAjzN5_FI", match: { name: "Frankie's Italian Deli", city: "Riverview" },
    address: "3930 US-301, Riverview, FL 33578", category: "Food",
    /* note: "Filed under Riverview, not Tampa. His caption said Tampa and his own commenters corrected him — Riverview is its own city, forty minutes out. We use the address, not the caption.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DSViu5UiZRJ/", creator: "tampaterrencee", reach: 38200 }] },
  { key: "southern-luv-bbq-tampa", placeId: "ChIJQ4DLFKfrwogR-QrEqDFXpk8", match: { name: "Southern Luv", city: "Tampa" },
    address: "8019 Citrus Park Dr, Tampa, FL 33624", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTGKcdQDtV6/", creator: "tampaterrencee", reach: 8300 }] },
  { key: "due-amici-ybor-tampa", placeId: "ChIJn2Mfbv5654gRVPqvg4fcmlA", match: { name: "Due Amici", city: "Tampa" },
    address: "1724 E 7th Ave, Tampa, FL 33605", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DQHpIgyiQmR/", creator: "tampaterrencee", reach: 7500 }] },
  { key: "el-chuzo-tampa", placeId: "ChIJ7SBhwk_BwogR8Ld48Qfa3oo", match: { name: "El Chuzo", city: "Tampa" },
    address: "7101 N Armenia Ave, Tampa, FL 33604", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DKdbsVxoWco/", creator: "tampaterrencee", reach: 6500 }] },
  { key: "hungry-crab-tampa", placeId: "ChIJpxuhmQ63wogRdyNj0LVyOco", match: { name: "Hungry Crab", city: "Tampa" },
    address: "19601 Bruce B Downs Blvd, Tampa, FL 33647", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DQ-tsMejvYq/", creator: "tampaterrencee", reach: 5000 }] },
  { key: "jay-luigi-tampa", placeId: "ChIJn38erTXDwogRb0CWRhZeTmc", match: { name: "Jay Luigi", city: "Tampa" },
    address: "516 S Howard Ave, Tampa, FL 33606", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DU57J1kjgfE/", creator: "tampaterrencee", reach: 2000 }] },
  // v8.44 — CORROBORATED. @eatsbylaurr filmed the same Dunedin pizzeria
  // independently of @tampaterrencee.
  { key: "madison-avenue-pizza-dunedin", placeId: "ChIJb0Uq9LLzwogRmm6jXRaFuEQ", match: { name: "Madison Avenue Pizza", city: "Dunedin" },
    address: "2660 Bayshore Blvd, Dunedin, FL 34698", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DTNnJTdCRJR/", creator: "tampaterrencee", reach: 1800 },
      { platform: "instagram", url: "https://www.instagram.com/p/DOWPbDKjXom/", creator: "eatsbylaurr", /* postedAt: "2025-09-08" */ }] },
  { key: "weeki-wachee-springs", placeId: "ChIJz3OOrDIg6IgRMKjzAPsV3NI", match: { name: "Weeki Wachee Springs", city: "Spring Hill" },
    address: "6131 Commercial Way, Spring Hill, FL 34606", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DIjUdubpr9w/", creator: "tampaterrencee", reach: 1000 }] },
  { key: "snack-trap-ybor-tampa", placeId: "ChIJmedZNwDPwogRst1K4Ya19DU", match: { name: "Snack trap", city: "Tampa" },
    address: "2205 N 22nd St, Tampa, FL 33605", category: "Nightlife",
    /* note: "12 reviews — well below CREATOR_MIN_REVIEWS, so no rank boost. Curated anyway so his video reaches the place card: a 6,100-like post about a twelve-review bar is exactly the case the floor was written for.", */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DSBwcM1DsBj/", creator: "tampaterrencee", reach: 6100 }] },

  // ── EXCLUDE (do not add) ──
  // @tampaterrencee — TEN posts NAME NO VENUE and are deliberately uncurated:
  //   a packed bar on a Thursday (13.2K), a concert (17.3K), a second concert
  //   (12.2K), "boxing at the patio" (15.4K), an unnamed bar (2.3K), an outdoor
  //   DJ set (4.0K), a sunset (1.1K), and the AquaFence flood barrier (2.7K).
  //   High reach is not identification. Filing any of these means guessing the
  //   venue, and a guess carried by a 15K-like post is a loud, confident lie.
  //   If he names one later, curate it then.
  // @tampaterrencee — Rick Ross pop-up "at the farm" (25.3K). Venue arguably
  //   identifiable, but the commenters confirm it was a PRIVATE COMPANY PARTY.
  //   We do not list something the public cannot attend.
  // Pura Vida (Water Street + Midtown Tampa) — @influencetampa, 1.9K likes.
  //   ANNOUNCED, NOT OPEN. Her own reel is filmed at the West Palm location. Add
  //   each Tampa location under its own real placeId once it opens.
  // Water Street (the district) — @influencetampa holiday-lights reel. Google
  //   resolves it to a ROUTE with no rating: it is a street, not a venue. The
  //   holiday display is seasonal and belongs in lib/creatorEvents.js.
  // Haven, 2208 W Morrison Ave, Tampa — @secretsoftampabay, 4.1K likes, 4.5/1,168.
  //   CLOSED_PERMANENTLY per Google (her Feb reel announced it would serve "till
  //   summer 2026"; a new seafood concept is promised). Re-add the SUCCESSOR under
  //   its own name and placeId when it opens — never reuse this one.
  // Tommy's Chophouse, 1622 E 7th Ave, Ybor — @secretsoftampabay, 4.2K likes.
  //   Google display name is "Tommy's Chophouse - Opening Soon", 15 reviews. Add
  //   when it is genuinely open AND clears CREATOR_MIN_REVIEWS.
  // Knaus Berry Farm (16790 SW 177th Ave, Miami) — @alexandramartin_tv, real reel
  //   (https://www.instagram.com/p/DU60JV2jajL/), 4.6★ / 4,054 reviews, and DELIBERATELY
  //   NOT ADDED. Google returns businessStatus CLOSED_TEMPORARILY: it is a seasonal farm
  //   that shuts every summer and reopens around late October. isOperational() allows only
  //   OPERATIONAL, and the rule here is that we never recommend a venue that is shut today.
  //   ADD IT when it reopens — placeId ChIJmQAtQVTd2YgRp2sYrjBwi1M, city "Miami",
  //   category Food — and re-check the status first.
  // Caddy's Bradenton (801 Riverside Dr E) — PERMANENTLY CLOSED (~Mar 2026). @beachsammy 2.4K.
  //   Do not feature a closed venue. Brand still operates elsewhere — drop this address only.
  // @terranandcassie "Bradenton fishing/sunset" 212.4K — no venue identified. Hold until a
  //   native post pins a real place.

  // ═══════════════════════════════════════════════════════════════════════════
  // 2026-08-07 — THREE NEW CREATORS, 59 POSTS READ ONE AT A TIME.
  //
  // Owner supplied the post URLs; every entry below was opened in a real
  // browser and read. Name, city and address come from the CREATOR'S OWN
  // CAPTION — not from an aggregator, not from a guess. Where a caption did
  // not state the city, `match` carries the NAME ONLY and `address` is absent,
  // because the alternative is inventing a location for a real business.
  //
  // `reach` IS LIKES, and it is the number the post actually showed. The owner
  // quoted view counts for several of these; views are not readable from a post
  // page or any embed, so recording them would be recording a guess, and
  // lib/creatorBoost.js says in its own comments that a number claiming to be
  // something it is not will eventually be quoted back to a creator. Where a
  // post showed no like count, `reach` is ABSENT rather than 0 — absent earns
  // EVIDENCE_MIN_FRAC, whereas 0 would assert that nobody liked it.
  //
  // `caption` is Wayfind's own words throughout, per the rule at the top of
  // this file. The creators' captions are their copyright; the credit and the
  // link-out are how they benefit.
  //
  // Posts deliberately NOT entered, with the reason:
  //   DYdNZ8ZprXy, DaL8-IYRL9a  giveaways — DaL8 is entered for the STUDIO it
  //     names (Color Me Mine), not as a giveaway; DYdNZ8 names no venue of its own.
  //   DY0P-IlCqmn, DVEnkbaEXTl  posted by @roasted813, not by the creators here.
  //   DaBRzWMpwMf  a pop-up (@flourmyday) with no fixed address to send anyone to.
  // ═══════════════════════════════════════════════════════════════════════════

  // ── @tampaiman — Tampa Bay, halal-first ──
  { key: "la-la-cafe-st-petersburg", match: { name: "La La Cafe", city: "St. Petersburg" },
    address: "4416 66th St N, St. Petersburg, FL 33709", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbqZ0FDJN9y/", creator: "tampaiman", reach: 267, /* postedAt: "2026-08-05", */ }] },
  { key: "arwa-coffee-temple-terrace", placeId: "ChIJjYZbT6_HwogRWy7ZriWtKEg", match: { name: "Arwa Coffee", city: "Temple Terrace" },
    address: "8633 N 56th St, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbjAv2TpLzw/", creator: "tampaiman", reach: 407, /* postedAt: "2026-08-02", */ }] },
  // v8.44 — CORROBORATED. @eatsbylaurr found the same Terrace Oaks counter
  // independently of @tampaiman. placeId added with the second video; Google's
  // suite number is Ste 24, not the Suite 23 the first caption gave.
  { key: "farooj-abo-alabed-temple-terrace", placeId: "ChIJ3TJxHZvHwogRwn4HI0koZbg", match: { name: "Farooj Abo AlAbed", city: "Temple Terrace" },
    address: "11401 N 56th St Ste 24, Temple Terrace, FL 33617", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DbQw4TXOyOG/", creator: "tampaiman", reach: 791, /* postedAt: "2026-07-26", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DcKI6tHAdvS/", creator: "eatsbylaurr", reach: 278, /* postedAt: "2026-08-17" */ }] },
  { key: "papa-kanafa-temple-terrace", placeId: "ChIJbySe_TzHwogRkMu_duyM6ms", match: { name: "Papa Kanafa", city: "Temple Terrace" },
    address: "11401 N 56th St Suite 23, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbQw4TXOyOG/", creator: "tampaiman", reach: 791, /* postedAt: "2026-07-26", */ }] },
  { key: "juice-time-temple-terrace", placeId: "ChIJR-TvlVbHwogRyvfUR0EhEPg", match: { name: "Juice Time", city: "Temple Terrace" },
    address: "11401 N 56th St Suite 23, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbQw4TXOyOG/", creator: "tampaiman", reach: 791, /* postedAt: "2026-07-26", */ }] },
  { key: "qahwtea-tampa", placeId: "ChIJG2r55ubHwogRxTBuk2ooolo", match: { name: "Qahwtea", city: "Tampa" },
    address: "2319 E Fowler Ave, Tampa, FL 33612", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaTsOPMJOQB/", creator: "tampaiman", reach: 226, /* postedAt: "2026-07-02", */ }] },
  // v8.44 — CORROBORATED. @eatsbylaurr filmed the same Bruce B Downs burger
  // spot independently of @tampaiman, and her post is the highest-reach of the
  // pair — reachOf() takes the strongest single post, never the sum.
  { key: "slap-burger-tampa", placeId: "ChIJ6zjZ8QzHwogRqmeLP6LbLuo", match: { name: "Slap Burger", city: "Tampa" },
    address: "14915 Bruce B Downs Blvd, Tampa, FL 33613", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/Dao-eQ4JOSx/", creator: "tampaiman", reach: 754, /* postedAt: "2026-07-10", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DZ-VnHaOu1c/", creator: "eatsbylaurr", reach: 4505, /* postedAt: "2026-06-24" */ }] },
  { key: "quiero-coffee-sarasota", match: { name: "Quiero Coffee", city: "Sarasota" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaLx1mJJMF-/", creator: "tampaiman", reach: 366, /* postedAt: "2026-06-29", */ }] },
  { key: "annapoorna-rasoi-tampa", match: { name: "Annapoorna Rasoi", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaYKbxwpEg9/", creator: "tampaiman", reach: 858, /* postedAt: "2026-07-04", */ }] },
  // TWO CREATORS, INDEPENDENTLY. Reach is the STRONGEST single post, never the
  // sum (reachOf() in lib/creatorBoost.js — a place is featured or it is not),
  // so a second video does not double the boost. What it does buy is
  // corroboration a reader can check for themselves.
  { key: "brewed-awakening-tampa", match: { name: "Brewed Awakening", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ2kUZCpGQ1/", creator: "tampaiman", reach: 1478, /* postedAt: "2026-06-21", */ }] },
  { key: "say-coffee-st-petersburg", placeId: "ChIJvcPn1ovjwogRdn0kBeTj2gU", match: { name: "Say Coffee", city: "St. Petersburg" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZycKGYJyU0/", creator: "tampaiman", reach: 432, /* postedAt: "2026-06-19", */ },
             { platform: "instagram", url: "https://www.instagram.com/p/DaBgdAyRrFI/", creator: "stufftodointampabay", reach: 182, /* postedAt: "2026-06-25", */ }] },
  { key: "cococello-st-petersburg", match: { name: "Cococello", city: "St. Petersburg" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZsUafKphmW/", creator: "tampaiman", reach: 352, /* postedAt: "2026-06-17", */ },
             { platform: "instagram", url: "https://www.instagram.com/p/DWZzHpACbfI/", creator: "tampaiman", reach: 2854, /* postedAt: "2026-03-27", */ }] },
  { key: "ichiban-sushi-ramen-tampa", placeId: "ChIJXze1LS_FwogRIeQKUSTt268", match: { name: "Ichiban Sushi & Ramen", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZQtJKspsqS/", creator: "tampaiman", reach: 1784, /* postedAt: "2026-06-06", */ }] },
  { key: "shanghai-dumpling-house-tampa", placeId: "ChIJFfA3AgDHwogRn2m2zxNrPpc", match: { name: "Shanghai Dumpling House", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY2lXU_pPSV/", creator: "tampaiman", reach: 1736, /* postedAt: "2026-05-27", */ }] },
  { key: "aker-sweets-tampa", placeId: "ChIJpa-NKgDHwogRmxZEKSMTa2Q", match: { name: "Aker Sweets", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYldoFmJoJ4/", creator: "tampaiman", reach: 2851, /* postedAt: "2026-05-20", */ }] },
  { key: "pasta-flame-tampa", placeId: "ChIJH1FfLTy1wogRXNKUQTe_maM", match: { name: "Pasta Flame", city: "Tampa" },
    address: "10865 Cross Creek Blvd, Tampa, FL 33647", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYH6ZjtJhcB/", creator: "tampaiman", reach: 4055, /* postedAt: "2026-05-09", */ },
             { platform: "instagram", url: "https://www.instagram.com/p/DVXpNSgAFe4/", creator: "tampaiman", reach: 1756, /* postedAt: "2026-03-01", */ }] },
  { key: "eight-turn-crepe-wesley-chapel", match: { name: "Eight Turn Crepe", city: "Wesley Chapel" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYQMmZ3J8oG/", creator: "tampaiman", reach: 1321, /* postedAt: "2026-05-12", */ }] },
  { key: "99-cafe-tampa", match: { name: "99 Cafe", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXzCBtEpp8Y/", creator: "tampaiman", reach: 889, /* postedAt: "2026-05-01", */ }] },
  { key: "la-pinoz-pizza-longwood", placeId: "ChIJxxmetz9y54gRyo8044Zodos", match: { name: "La Pino'z Pizza", city: "Longwood" },
    address: "1050 W State Rd 434, Longwood, FL 32750", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXj4tBfCSOW/", creator: "tampaiman", reach: 623, /* postedAt: "2026-04-25", */ }] },
  { key: "sufrat-ramallah-tampa", placeId: "ChIJNbuEKgDHwogRzniBWknLkkw", match: { name: "Sufrat Ramallah", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXddCgICY7U/", creator: "tampaiman", reach: 21000, /* postedAt: "2026-04-22", */ }] },
  { key: "ghawar-restaurant-tampa", placeId: "ChIJDZNoQcfHwogRIRW8M_YhbXc", match: { name: "Ghawar Restaurant", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXaWmEmifXU/", creator: "tampaiman", reach: 2210, /* postedAt: "2026-04-21", */ }] },
  { key: "soul-of-korea-tampa", placeId: "ChIJFSOwSR_GwogRVN6ZBiwIspM", match: { name: "Soul of Korea", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXV25U0iUNw/", creator: "tampaiman", reach: 3706, /* postedAt: "2026-04-19", */ }] },
  { key: "doggy-dogs-tampa", match: { name: "Doggy Dogs", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DW2eNA2CcXy/", creator: "tampaiman", reach: 941, /* postedAt: "2026-04-07", */ }] },
  { key: "saki-endless-sushi-hibachi-tampa", match: { name: "Saki Endless Sushi & Hibachi", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWuYHg3iaqd/", creator: "tampaiman", reach: 7236, /* postedAt: "2026-04-04", */ }] },
  { key: "byte-burger-tampa", match: { name: "BYTE", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWacZcxCWvO/", creator: "tampaiman", reach: 5677, /* postedAt: "2026-03-27", */ }] },
  { key: "kubana-kafe-tampa", placeId: "ChIJt3V-wiTdwogRS7HQsBrOzEw", match: { name: "Kubana Kafe", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DU6LRc2iRv9/", creator: "tampaiman", reach: 3407, /* postedAt: "2026-02-18", */ }] },
  { key: "bibimgo-wesley-chapel", match: { name: "BiBimGo", city: "Wesley Chapel" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTUBXRjiQgJ/", creator: "tampaiman", reach: 4162, /* postedAt: "2026-01-09", */ }] },
  { key: "rosto-tampa", placeId: "ChIJS-6V90LHwogRud1HjzRE0jQ", match: { name: "Rosto", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTIndw-iRvy/", creator: "tampaiman", reach: 2296, /* postedAt: "2026-01-05", */ }] },
  { key: "banus-chai-tampa", match: { name: "Banu's Chai", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DSVey-Jies0/", creator: "tampaiman", reach: 995, /* postedAt: "2025-12-16", */ }] },
  { key: "qamaria-tampa", placeId: "ChIJIZSp6LPHwogRSuxC6AoeqrY", match: { name: "Qamaria", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DR0SAvGCWbU/", creator: "tampaiman", reach: 1679, /* postedAt: "2025-12-03", */ }] },
  { key: "grind-haus-coffee-lutz", match: { name: "Grind Haus Coffee", city: "Lutz" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DQKfkSmCZCm/", creator: "tampaiman", reach: 1281, /* postedAt: "2025-10-23", */ }] },
  // ── @_adatewithkait — Orlando date nights and experiences ──
  { key: "akasaka-orlando", placeId: "ChIJu-FXshZ_54gR5hpIANd0t5w", match: { name: "Akasaka", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da8JslLxxTz/", creator: "_adatewithkait", reach: 193, /* postedAt: "2026-07-18", */ }] },
  { key: "bloom-ride-orlando", match: { name: "Bloom Ride", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ9DwVKCCmO/", creator: "_adatewithkait", reach: 122, /* postedAt: "2026-06-23", */ }] },
  { key: "teapioca-lounge-oviedo", placeId: "ChIJeRyi7D5p54gRyScetdt6y6c", match: { name: "Teapioca Lounge", city: "Oviedo" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ-3thLh6_P/", creator: "_adatewithkait", reach: 87, /* postedAt: "2026-06-24", */ }] },
  { key: "aurora-at-the-celeste-orlando", placeId: "ChIJSZp-pxtp54gRsnthIK2yiWY", match: { name: "Aurora at The Celeste", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZyARU3RXNB/", creator: "_adatewithkait", reach: 86, /* postedAt: "2026-06-19", */ }] },
  { key: "the-dark-room-orlando", match: { name: "The Dark Room", city: "Orlando" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZn50K-RSQF/", creator: "_adatewithkait", reach: 226, /* postedAt: "2026-06-15", */ }] },
  { key: "azal-coffee-altamonte-springs", placeId: "ChIJWSbk10Jx54gRdAMiYySqzL4", match: { name: "Azal Coffee", city: "Altamonte Springs" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZa-Yp9xa1A/", creator: "_adatewithkait", reach: 303, /* postedAt: "2026-06-10", */ }] },
  { key: "izuki-orlando", match: { name: "Izuki", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZI2KN3RWf4/", creator: "_adatewithkait", reach: 270, /* postedAt: "2026-06-03", */ }] },
  { key: "morimoto-asia-orlando", placeId: "ChIJF7KJye5-3YgR0mRAbGMtS10", match: { name: "Morimoto Asia", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY98mpQxs_8/", creator: "_adatewithkait", reach: 99, /* postedAt: "2026-05-30", */ }] },
  { key: "bar-louie-winter-park", placeId: "ChIJ47XwxeNx54gRZPw35bACPGw", match: { name: "Bar Louie", city: "Winter Park" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY72oe6RtmX/", creator: "_adatewithkait", reach: 281, /* postedAt: "2026-05-29", */ }] },
  { key: "pisco-peruvian-gastrobar-orlando", placeId: "ChIJ0ZQFl2Bj54gRNGUh-uvNoM4", match: { name: "Pisco Peruvian Gastrobar", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY0ObAJRHZZ/", creator: "_adatewithkait", reach: 83, /* postedAt: "2026-05-26", */ }] },
  { key: "ace-cafe-sanford", placeId: "ChIJ4y3uJwAT54gRoKZ0xpPqeZ8", match: { name: "Ace Cafe", city: "Sanford" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYuZBPwxzm5/", creator: "_adatewithkait", reach: 149, /* postedAt: "2026-05-24", */ }] },
  { key: "wala-la-noodles-orlando", match: { name: "Wa La La Noodles", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYksrcuRlwk/", creator: "_adatewithkait", reach: 315, /* postedAt: "2026-05-20", */ }] },
  { key: "hh-bagels-altamonte-springs", match: { name: "H&H Bagels", city: "Altamonte Springs" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYfAjy0RT-6/", creator: "_adatewithkait", reach: 127, /* postedAt: "2026-05-18", */ }] },
  { key: "woodhouse-spa-altamonte-springs", placeId: "ChIJZeyB-C1x54gRGJeVf5x1ubs", match: { name: "Woodhouse Spa", city: "Altamonte Springs" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYVekDgx_cm/", creator: "_adatewithkait", reach: 216, /* postedAt: "2026-05-14", */ }] },
  { key: "parlor-doughnuts-orlando", placeId: "ChIJ9QVceAB754gRl7RP3Lw1eXY", match: { name: "Parlor Doughnuts", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYE5N5cR8YB/", creator: "_adatewithkait", reach: 137, /* postedAt: "2026-05-08", */ }] },
  { key: "banh-mi-go-orlando", match: { name: "Banh Mi Go", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DX8ULEFCpvi/", creator: "_adatewithkait", reach: 150, /* postedAt: "2026-05-04", */ }] },
  { key: "hamlin-house-social-orlando", match: { name: "Hamlin House Social", city: "Winter Garden" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXO7EbzkXiB/", creator: "_adatewithkait", reach: 185, /* postedAt: "2026-04-17", */ }] },
  { key: "baires-grill-orlando", placeId: "ChIJi_amF81_54gRza4Kx7apFXc", match: { name: "Baires Grill", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXKruaXEeT8/", creator: "_adatewithkait", reach: 264, /* postedAt: "2026-04-15", */ }] },
  { key: "great-big-game-show-orlando", placeId: "ChIJ1-ayjZx_54gRUeVTM6Su9lg", match: { name: "The Great Big Game Show", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWkCnINEVAP/", creator: "_adatewithkait", reach: 86, /* postedAt: "2026-03-31", */ }] },
  { key: "four-flamingos-orlando", placeId: "ChIJhWN4GB2B3YgRiAdIpY8_ghc", match: { name: "Four Flamingos", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWUovChEda4/", creator: "_adatewithkait", reach: 78, /* postedAt: "2026-03-25", */ }] },
  { key: "color-me-mine-altamonte-springs", placeId: "ChIJwSyCK0Vx54gR3BRkV4e39L8", match: { name: "Color Me Mine", city: "Altamonte Springs" },
    category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaL8-IYRL9a/", creator: "_adatewithkait", reach: 89, /* postedAt: "2026-06-29", */ }] },
  { key: "grove-resort-water-park-winter-garden", match: { name: "The Grove Resort & Water Park", city: "Winter Garden" },
    address: "14501 Grove Resort Ave, Winter Garden, FL 34787", category: "Stays",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbbhaJvtlFp/", creator: "magicalmaddieb", /* postedAt: "2026-07-30", */ }] },
  { key: "volcano-bay-orlando", placeId: "ChIJWdHR8wJ_54gRNNot6lDLYvk", match: { name: "Universal Volcano Bay", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXj9uMcgFWc/", creator: "magicalmaddieb", reach: 385, /* postedAt: "2026-04-25", */ }] },
  { key: "blue-man-group-orlando", match: { name: "Blue Man Group", city: "Orlando" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Davc2nGt2Jr/", creator: "magicalmaddieb", /* postedAt: "2026-07-13", */ }] },
  { key: "epic-universe-orlando", placeId: "ChIJa7bjTAB_54gR-M-m-KIOCP0", match: { name: "Universal Epic Universe", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DagwO9NgYZw/", creator: "magicalmaddieb", reach: 240, /* postedAt: "2026-07-07", */ }] },
  { key: "aquatica-orlando", placeId: "ChIJcR49vyR-54gREbUPNUjImmY", match: { name: "Aquatica Orlando", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYfPNhxgnIb/", creator: "magicalmaddieb", reach: 138, /* postedAt: "2026-05-18", */ }] },
  { key: "pizza-ponte-disney-springs", match: { name: "Pizza Ponte", city: "Orlando" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYNN6vfgQ1D/", creator: "magicalmaddieb", reach: 165, /* postedAt: "2026-05-11", */ }] },
  { key: "ivory-nail-lounge-orlando", match: { name: "Ivory Nail Lounge", city: "Orlando" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYAHGzNgaOa/", creator: "magicalmaddieb", reach: 201, /* postedAt: "2026-05-06", */ }] },
  { key: "sage-head-spa-winter-park", placeId: "ChIJd-M9Fi1x54gRiGbH4lfFGrQ", match: { name: "Sage Head Spa", city: "Winter Park" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DX1ySKLgXFC/", creator: "magicalmaddieb", /* postedAt: "2026-05-02", */ }] },
  { key: "dollywood-splash-country", match: { name: "Dollywood's Splash Country" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da8O6HnApNf/", creator: "magicalmaddieb", /* postedAt: "2026-07-18", */ }] },

  // ── @stufftodointampabay — Tampa Bay things to do (2026-08-07) ──
  // Same rule as the batch above: every post opened and read. This creator is
  // the widest of the five by CATEGORY rather than by geography — bookstores,
  // glassblowing, needlepoint, aerial arts, an arcade — which is why so many of
  // these carry a category other than Food. Four supplied posts are not entered:
  // an August events round-up and an Anna Maria Island itinerary (both are lists,
  // not a venue we can send someone to), and two whose venue city the caption
  // never states are entered by NAME ONLY.
  { key: "cookie-dough-bliss-tampa", placeId: "ChIJ14h815vDwogRiBkrhDtdYsM", match: { name: "Cookie Dough Bliss", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbsxXh2hdSD/", creator: "stufftodointampabay", reach: 137, /* postedAt: "2026-08-05", */ }] },
  { key: "howard-and-platt-tampa", placeId: "ChIJLUGQ6uHDwogR_71IE7912TY", match: { name: "Howard & Platt", city: "Tampa" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbqMjUxBpul/", creator: "stufftodointampabay", reach: 522, /* postedAt: "2026-08-04", */ }] },
  { key: "born-and-bread-bakehouse-lakeland", match: { name: "Born & Bread Bakehouse", city: "Lakeland" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbeNz-JhPPx/", creator: "stufftodointampabay", reach: 547, /* postedAt: "2026-07-31", */ }] },
  // v8.44 — CORROBORATED, and a correction. The 2026-08-06 batch REFUSED to add
  // this venue because Google's display name was literally "Tommy's Chophouse -
  // Opening Soon" — the right call at the time, and the reason a placeId was
  // never recorded. It is now OPERATIONAL with 66 reviews, and a second creator
  // has filmed it, so it finally earns both.
  { key: "tommys-chophouse-tampa", placeId: "ChIJC7huKWvFwogRBkI-LJuEHx8",
    match: { name: "Tommy's Chophouse", city: "Tampa" },
    address: "1622 E 7th Ave, Tampa, FL 33605", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DbYMItJhBTW/", creator: "stufftodointampabay", reach: 614, /* postedAt: "2026-07-28", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/Db9PerOJKxm/", creator: "eatsbylaurr", reach: 525, /* postedAt: "2026-08-12" */ }] },
  // v8.42 — CORROBORATED. @cailincoastal filmed the same drive-thru two weeks
  // after @stufftodointampabay did, independently. placeId added at the same
  // time so PASS 1 resolves it exactly rather than leaning on the name path.
  // Two distinct creators is what lib/trendSignal.js reads as corroboration;
  // reachOf() still takes the STRONGEST single post, never the sum, so the
  // second video buys corroboration and not a doubled boost.
  { key: "heights-drive-thru-tampa", placeId: "ChIJizhkpNfHwogRbx738MsVHK4",
    match: { name: "Heights Drive Thru", city: "Tampa" },
    address: "6505 N Florida Ave, Tampa, FL 33604", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DbQ4qH9BUjc/", creator: "stufftodointampabay", reach: 817, /* postedAt: "2026-07-26", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/Db4JkEsNn_e/", creator: "cailincoastal", /* postedAt: "2026-08-10", */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/De0TPJ-pRSI/", creator: "cindy.selects" }] },
  { key: "circus-arts-foundry-tampa", match: { name: "Circus Arts Foundry", city: "Tampa" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbOL3rthpb0/", creator: "stufftodointampabay", reach: 515, /* postedAt: "2026-07-25", */ }] },
  { key: "nueva-cantina-tampa", placeId: "ChIJmzKZ8InEwogR0PM7xTqUB6M",
    match: { name: "Nueva Cantina", city: "Tampa" },
    // Downtown Tampa, 903 N Franklin St. Resolved 2026-09-02 (parent, via
    // searches on gowayfind.com) — displayName/address verified against the
    // wf_places_cache Details record where present, address cross-checked
    // independently (nuevacantina.com/locations/, Yelp, OpenTable) where it
    // was not. The reel below is the venue's own account and covers all of
    // Nueva Cantina's locations per its caption.
    address: "903 N Franklin St, Tampa, FL 33602", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbEgtYDhrLD/", creator: "stufftodointampabay", reach: 306, /* postedAt: "2026-07-21", */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dcwmv51CK5T/", creator: "nuevacantina", /* postedAt: "2026-08-31" */ }] },
  { key: "dairy-joy-tampa", placeId: "ChIJeRlmXtXcwogRNCBj2ZRALCo", match: { name: "Dairy Joy", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbBwea4h2VX/", creator: "stufftodointampabay", reach: 335, /* postedAt: "2026-07-20", */ }] },
  { key: "loveshackfancy-tampa", match: { name: "LoveShackFancy", city: "Tampa" },
    category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da-lXn3hlOF/", creator: "stufftodointampabay", reach: 237, /* postedAt: "2026-07-17", */ }] },
  { key: "birdettes-tampa", match: { name: "Birdette's" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da8AmPGhI6i/", creator: "stufftodointampabay", reach: 2394, /* postedAt: "2026-07-17", */ }] },
  { key: "book-rescuers", match: { name: "Book Rescuers" },
    category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da3vq20h_xT/", creator: "stufftodointampabay", reach: 923, /* postedAt: "2026-07-16", */ }] },
  { key: "beach-house-coffee-tampa-bay", placeId: "ChIJEat-JNjDwogRiy9DMSpzID0", match: { name: "Beach House Coffee" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DawFjyoxUlM/", creator: "stufftodointampabay", reach: 222, /* postedAt: "2026-07-13", */ }] },
  { key: "fit-bowl-co", match: { name: "Fit Bowl Co." },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dad6iPIBmWC/", creator: "stufftodointampabay", reach: 106, /* postedAt: "2026-07-02", */ }] },
  { key: "sunshine-needlepoint-tampa-bay", match: { name: "Sunshine Needlepoint" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaWHxuDyE9a/", creator: "stufftodointampabay", reach: 170, /* postedAt: "2026-07-03", */ }] },
  { key: "new-york-bagel-cafe-tampa", match: { name: "New York Bagel Cafe", city: "Tampa" },
    category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaOcFmUy7Iq/", creator: "stufftodointampabay", reach: 235, /* postedAt: "2026-06-30", */ }] },
  { key: "food-and-beer-tampa", match: { name: "Food+Beer", city: "Tampa" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZvql_MxaOJ/", creator: "stufftodointampabay", reach: 118, /* postedAt: "2026-06-18", */ }] },
  { key: "black-english-bookstore", match: { name: "Black English Bookstore" },
    category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZm5GpUx_K3/", creator: "stufftodointampabay", reach: 551, /* postedAt: "2026-06-15", */ }] },
  { key: "zen-glass-studio-st-petersburg", placeId: "ChIJOQJ1sYnhwogRQIw5Iv-ioF4", match: { name: "Zen Glass Studio", city: "St. Petersburg" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZdqNq5RkUd/", creator: "stufftodointampabay", reach: 834, /* postedAt: "2026-06-11", */ }] },
  { key: "gametime-tampa", match: { name: "Gametime", city: "Tampa" },
    category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZaOKsDxD3J/", creator: "stufftodointampabay", reach: 77, /* postedAt: "2026-06-10", */ }] },
  // v8.44 — CORROBORATED. Google's canonical display name is "Roasted!" in
  // Temple Terrace, not "Roasted813" in Tampa; the match root stays as it was
  // (it still resolves the handle a reader recognises) and the placeId is what
  // now does the real work, which is exactly the split PASS 1 exists for.
  { key: "roasted813-tampa", placeId: "ChIJv30X8SzHwogRVHpiMio-n70",
    match: { name: "Roasted813", city: "Tampa" }, displayName: "Roasted!",
    address: "11301 N 56th St Ste 10, Temple Terrace, FL 33617", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DZVkJ70yIsT/", creator: "stufftodointampabay", reach: 235, /* postedAt: "2026-06-08", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/Da8MiUSu9nR/", creator: "eatsbylaurr", reach: 304, /* postedAt: "2026-07-18" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc1ypmeSIzh/", creator: "foodbytiana", /* postedAt: "2026-09-03" */ }] },
  { key: "drip-ybor-tampa", placeId: "ChIJL2fGLbLFwogRPwat8C-e8hI", match: { name: "Drip Ybor", city: "Tampa" },
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZI8YuHRPtY/", creator: "stufftodointampabay", reach: 548, /* postedAt: "2026-06-03", */ }] },
  // ═══════════════════════════════════════════════════════════════════════════
  // v8.42 — @cailincoastal, the Tampa Bay / St. Pete batch (2026-08-23).
  //
  // 25 posts supplied by the owner; 23 entered. Every one was read from its own
  // og:description (handle + date + caption, straight off instagram.com with a
  // crawler UA from the owner's Mac — no login, no scrape, cheaper than the
  // logged-in-Chrome route earlier batches used) and every venue was resolved
  // against Google Places v1 searchText before a line was written here. Each
  // entry therefore carries a REAL placeId, so PASS 1 resolves it exactly and
  // the name path is only ever a fallback.
  //
  // TWO WERE NOT ENTERED, deliberately:
  //   • DUbXg4DD_oU — a creator meet-up at The Osprey View, a WEDDING VENUE
  //     (Google primaryType wedding_venue, Thonotosassa). Real business, wrong
  //     product: a card here is a promise a reader can go, and they cannot.
  //   • Dak2XANuDri — "St Pete Sunrise Tours" has NO Google listing under that
  //     name; searchText returns four different operators. The caption states no
  //     address. Guessing which one she rode is exactly the mis-attribution the
  //     placeId-first resolver exists to prevent, so it stays out until the
  //     owner can name it.
  //
  // REACH is likes, and it is only recorded where Instagram actually exposed it
  // (2 of 25 — og:description carries the count intermittently). An absent reach
  // is absent, never a guess: lib/creatorBoost.js already treats it as "unknown"
  // and earns EVIDENCE_MIN_FRAC rather than nothing.
  //
  // TWO OF THESE ARE CORROBORATIONS, not new entries — Heights Drive-Thru
  // (@stufftodointampabay found it first) and Atomic Cat (@katelynintampa).
  // They are merged onto the existing entries above, which is what makes them
  // the first places in the library to clear CORROBORATION_MIN_CREATORS and
  // earn the trend flag (lib/trendSignal.js).
  //
  // NO PHOTO CONSENT ON FILE for this creator, so there is deliberately no
  // CREATOR_CONSENT row and no committed avatar: she renders initials and is
  // credited by handle with a followed link, which is nominative fair use.
  // lib/creatorRights.js is the reason, and one line there flips it the day the
  // owner has her yes in writing.
  // ═══════════════════════════════════════════════════════════════════════════

  { key: "forbici-st-petersburg", placeId: "ChIJ_8qUegDhwogRzpjJDDiY8Q4",
    match: { name: "Forbici", city: "St. Petersburg" }, displayName: "Forbici Modern Italian",
    address: "183 2nd Ave N, St. Petersburg, FL 33701", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcV4QqnxjHU/", creator: "cailincoastal", /* postedAt: "2026-08-22", */ }] },
  { key: "shaker-and-peel-oldsmar", placeId: "ChIJ6aH4CjTtwogRfryJ-BX89x4",
    match: { name: "Shaker & Peel", city: "Oldsmar" },
    address: "3159 Curlew Rd, Oldsmar, FL 34677", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcSRQteti52/", creator: "cailincoastal", /* postedAt: "2026-08-20", */ }] },
  { key: "cali-st-petersburg", placeId: "ChIJq9_svUThwogRG7K4WtuaWXY",
    match: { name: "CALI - St. Pete", city: "St. Petersburg" }, displayName: "CALI",
    address: "190 37th Ave N, St. Petersburg, FL 33704", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcOuXfqBCNW/", creator: "cailincoastal", /* postedAt: "2026-08-19", */ }] },
  { key: "buddy-brew-seminole", placeId: "ChIJRXYxgcD7wogRa-OrJa9lrz8",
    match: { name: "Buddy Brew Coffee", city: "Seminole" }, /* note: "The Tampa roaster has SEVERAL locations — the city gate and the placeId both pin this to the Seminole counter", */
    address: "7263 Seminole Blvd, Seminole, FL 33772", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcCLHeSPmqd/", creator: "cailincoastal", /* postedAt: "2026-08-14", */ }] },
  { key: "olivia-st-petersburg", placeId: "ChIJBZ4zDADhwogRoA7MoF0zKaE",
    match: { name: "OLIVIA", city: "St. Petersburg" },
    address: "211 1st Ave N, St. Petersburg, FL 33701", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db9vTbIt_k3/", creator: "cailincoastal", /* postedAt: "2026-08-12", */ }] },
  { key: "park-and-rec-st-petersburg", placeId: "ChIJDSP1V4PhwogRSo-PPfqZE0w",
    match: { name: "Park & Rec", city: "St. Petersburg" }, displayName: "Park & Rec DTSP",
    address: "100 4th St S, St. Petersburg, FL 33701", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db07OFNtdRr/", creator: "cailincoastal", /* postedAt: "2026-08-09", */ }] },
  // v8.44 — CORROBORATED, and a LIVE BUG CLOSED. @tampaiman's find was entered
  // by NAME ONLY as "oou-cha-tampa-bay" because his caption stated no city, and
  // @cailincoastal's was entered separately with a placeId. Two entries, one
  // venue, and norm() makes both roots the identical string "oou cha" — so PASS
  // 2 broke the tie on ARRAY ORDER and whichever sat earlier silently swallowed
  // the other's video. Merged onto the one that carries the placeId.
  { key: "oou-cha-pinellas-park", placeId: "ChIJXYwN3-XlwogRa3yrxh22C7o",
    match: { name: "Oou Cha", city: "Pinellas Park" },
    address: "6251 34th St N, Pinellas Park, FL 33781", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DauKX7yp6YH/", creator: "tampaiman", reach: 2336, /* postedAt: "2026-07-12", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/Dbvj9HmOtuW/", creator: "cailincoastal", /* postedAt: "2026-08-07", */ }] },
  { key: "craft-street-kitchen-oldsmar", placeId: "ChIJ-Z1yo6_twogR5GJkLIFUAYE",
    match: { name: "Craft Street Kitchen", city: "Oldsmar" },
    address: "3153 Curlew Rd, Oldsmar, FL 34677", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DboMuwgJylo/", creator: "cailincoastal", /* postedAt: "2026-08-04", */ }] },
  { key: "starlite-horizon-south-pasadena", placeId: "ChIJnej4u9b2wogRAAYRwwkuB4A",
    match: { name: "Starlite Horizon", city: "South Pasadena" }, displayName: "Starlite Horizon Dining Yacht",
    address: "3400 Pasadena Ave S, South Pasadena, FL 33707", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dbl9g3jP7k9/", creator: "cailincoastal", /* postedAt: "2026-08-03", */ }] },
  { key: "central-park-food-hall-st-petersburg", placeId: "ChIJ2cdLArvhwogRMMkAEPKsp2U",
    match: { name: "Central Park St Pete Food Hall", city: "St. Petersburg" }, displayName: "Central Park Food Hall",
    address: "551 Central Ave, St. Petersburg, FL 33701", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dba4caAul17/", creator: "cailincoastal", /* postedAt: "2026-07-30", */ }] },
  { key: "pin-on-grand-st-petersburg", placeId: "ChIJactSz_zjwogRHv9F_yOCXlw",
    match: { name: "Pin On Grand", city: "St. Petersburg" },
    address: "2458 Central Ave, St. Petersburg, FL 33712", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbY9yEWveE5/", creator: "cailincoastal", /* postedAt: "2026-07-29", */ }] },
  { key: "new-power-medicine-st-petersburg", placeId: "ChIJ54ykeVPjwogRL6BAo2YMlJk",
    match: { name: "New Power Medicine", city: "St. Petersburg" },
    /* note: "Google primaryType is medical_clinic. Kept factual on purpose — the caption describes a visit, and this file makes no health claim of any kind.", */
    address: "5454 Central Ave # C, St. Petersburg, FL 33707", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbWnntHPfiM/", creator: "cailincoastal", /* postedAt: "2026-07-28", */ }] },
  { key: "zees-barbeque-st-petersburg", placeId: "ChIJDVENUajjwogRhM7VwB41sqU",
    match: { name: "Zee's Barbeque", city: "St. Petersburg" },
    address: "515 22nd St S, St. Petersburg, FL 33712", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbOEwJiu9BC/", creator: "cailincoastal", /* postedAt: "2026-07-25", */ }] },
  { key: "dolphin-racer-south-pasadena", placeId: "ChIJBZcEIE_9wogRhe70u_z23DY",
    match: { name: "Dolphin Racer", city: "South Pasadena" },
    address: "3400 Pasadena Ave S, South Pasadena, FL 33707", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbHHttOP2lo/", creator: "cailincoastal", /* postedAt: "2026-07-22", */ }] },
  { key: "eclipse-cafe-tampa", placeId: "ChIJU6N76oDBwogRjU3JNe6seko",
    match: { name: "Eclipse Cafe", city: "Tampa" },
    address: "6118 Gunn Hwy, Tampa, FL 33625", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da6Fl_8PRIE/", creator: "cailincoastal", reach: 107, /* postedAt: "2026-07-17", */ }] },
  { key: "dirty-laundry-st-petersburg", placeId: "ChIJoWqi_IjjwogR34giX74JdM4",
    match: { name: "Dirty Laundry", city: "St. Petersburg" },
    address: "1742 Central Ave, St. Petersburg, FL 33712", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da00b0QP3zu/", creator: "cailincoastal", /* postedAt: "2026-07-15", */ }] },
  { key: "the-bagel-nook-tampa", placeId: "ChIJb665ozDFwogRNrVsepGJrNY",
    match: { name: "The Bagel Nook", city: "Tampa" }, /* note: "The brand has several Florida stores — placeId and the city gate pin this to the downtown Tampa one", */
    address: "300 W Tyler St Ste 210, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da0oFQas_m5/", creator: "cailincoastal", /* postedAt: "2026-07-15", */ }] },
  { key: "kungfu-kitchen-brandon", placeId: "ChIJMxRkEfbPwogRf7eSyMSsyOI",
    match: { name: "Kungfu Kitchen", city: "Brandon" }, /* note: "Google spells it 'Kungfu Kitchen'; the caption spells it 'Kung Fu Kitchen', which norm() reads as a DIFFERENT string — the placeId is what resolves it either way", */
    address: "1513 W Brandon Blvd, Brandon, FL 33511", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DayK-rgun66/", creator: "cailincoastal", /* postedAt: "2026-07-14", */ }] },
  { key: "fusillo-st-petersburg", placeId: "ChIJuTpIh6zhwogRVDPLO_oed7U",
    match: { name: "Fusillo", city: "St. Petersburg" }, displayName: "Fusillo Pasta St. Pete",
    address: "905 Central Ave, St. Petersburg, FL 33705", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DavfhuHuv9J/", creator: "cailincoastal", /* postedAt: "2026-07-13", */ }] },
  { key: "agave-social-tampa", placeId: "ChIJo9ZVDI7BwogRQmX2pgDkJFk",
    match: { name: "Agave Social", city: "Tampa" },
    address: "14803 N Dale Mabry Hwy, Tampa, FL 33618", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DafzW8tu19B/", creator: "cailincoastal", /* postedAt: "2026-07-07", */ }] },
  { key: "sodough-square-st-petersburg", placeId: "ChIJ25CTOATnwogRKwXjsYgh99I",
    match: { name: "Sodough Square", city: "St. Petersburg" },
    address: "6925 4th St N, St. Petersburg, FL 33702", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUWx4GQjwMt/", creator: "cailincoastal", reach: 75, /* postedAt: "2026-02-04", */ }] },
  // ═══════════════════════════════════════════════════════════════════════════
  // v8.43 — @gabrielaromero11, the Miami batch (2026-08-23).
  //
  // 78 posts supplied by the owner; 70 places entered. Same method as the
  // @cailincoastal batch above: og:description read straight off instagram.com
  // with a crawler UA, then EVERY venue resolved against Google Places v1
  // searchText before a line was written, so every entry carries a real placeId
  // and PASS 1 resolves it exactly.
  //
  // She is by some distance the highest-REACH creator in this library — the
  // corpus runs from 239 to 9,835 likes with a median near 2,300, where the
  // Tampa Bay batch topped out at 107. Her captions are in Spanish; every
  // caption BELOW is Wayfind's own words in English, as the rule requires, and
  // is a description of the place rather than a translation of her post.
  //
  // RESOLUTION CAUGHT FOUR WRONG VENUES, which is the reason it is done at all:
  // "Berry Mood" returned a Dollar Tree, "El Líder" a different Cuban
  // restaurant, "Pal Perrero" a padel club, and "Sugar Bloom 305" a temporarily
  // closed berry farm 20 miles away. Three were re-resolved correctly against a
  // second query; the fourth was dropped. A batch this size entered on caption
  // text alone would have shipped all four.
  //
  // EIGHT POSTS DELIBERATELY NOT ENTERED, each for a stated reason:
  //   • DZlalVEO9qP, DY5YZj4zQM8 — recipes. No venue.
  //   • DWWaUamDhC8 — a McDonald's toy promotion. Not a place.
  //   • DY2zpEDzwOf — a private short-term rental villa.
  //   • DWPcAV3EgmW — a private chef who cooks at YOUR home. No venue to visit.
  //   • DZAW1AwOp9p (Casa Selva) — no Google listing under any query tried.
  //   • DZ_Ax3KTytZ (Sugar Bloom 305) — a made-to-order home baker; the caption
  //     says so outright ("se hornean frescos bajo pedido"). No storefront.
  //   • DcMmMtvz5PA (Berry Mood) — no Google listing at EITHER address the
  //     caption gives; both queries returned unrelated businesses.
  //   • DVrcbrrDk38 — Cirque du Soleil's LUZIA at Gulfstream Park. A touring
  //     show, and it has since ended; the venue was not the recommendation.
  //
  // ONE POST FROM A DIFFERENT CREATOR IS ALSO HELD BACK. DM2rX-2Ans2 is a
  // @canchica round-up of ~10 Venezuelan spots, each with a real address, and
  // its venues resolve cleanly. It is out because entering three of them would
  // hand @canchica exactly CREATOR_PAGE_MIN_SPOTS and mint her an indexable
  // page whose every row embeds THE SAME video — thin by construction, off one
  // post, from August 2025. Two more posts from her and the whole round-up
  // becomes worth entering.
  //
  // TWO ARE CORROBORATIONS, merged onto the entries above rather than added
  // here: Boûlan Wynwood (@fashion.eat.travel found it first) and Pronto Café
  // in Hialeah (@alexandramartin_tv) — who, notably, filmed the same pan con
  // bistec a Miami creator independently went for six months later.
  //
  // NO PHOTO CONSENT ON FILE for this creator either — see the note on the
  // @cailincoastal batch above. She renders initials and is credited by handle
  // with a followed link.
  // ═══════════════════════════════════════════════════════════════════════════

  // Two videos, ONE creator, one venue — deliberately NOT corroboration.
  // creatorCountFor() counts distinct handles, so this stays at 1 and earns no
  // trend flag: a person with a favourite is not a town noticing.
  { key: "alfreds-bakery-doral", placeId: "ChIJWaAhpcG72YgRzHo_xlU6wLk",
    match: { name: "Alfreds Bakery", city: "Doral" },
    address: "10201 NW 58th St #103, Doral, FL 33178", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/Dap7jd8Ot6V/", creator: "gabrielaromero11", reach: 2137, /* postedAt: "2026-07-11", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DWrAtrHjisw/", creator: "gabrielaromero11", /* postedAt: "2026-04-03", */ }] },
  // Same rule: one creator, two nights at the arena.
  { key: "kaseya-center-miami", placeId: "ChIJlZFyCaC22YgRbFtPKFIFrRM",
    match: { name: "Kaseya Center", city: "Miami" },
    address: "601 Biscayne Blvd, Miami, FL 33132", category: "Activities",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/p/DXIFkaPE_JV/", creator: "gabrielaromero11", reach: 291, /* postedAt: "2026-04-14", */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DWbkA83jiz-/", creator: "gabrielaromero11", reach: 269, /* postedAt: "2026-03-28", */ }] },
  { key: "arepera-araguaney-miami", placeId: "ChIJiVoQKPW32YgRcBqp1YYscZ8",
    match: { name: "Arepera Araguaney", city: "Miami" },
    address: "705 W Flagler St, Miami, FL 33130", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcWG3n4uMQj/", creator: "gabrielaromero11", reach: 491, /* postedAt: "2026-08-22", */ }] },
  { key: "south-florida-off-road-tours-miami", placeId: "ChIJLdM5b4_p2YgRMMBQSpU30L0",
    match: { name: "South Florida Off Road Tours", city: "Miami" },
    address: "17380 SW 168th Ave, Miami, FL 33187", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcRx5FMznfn/", creator: "gabrielaromero11", reach: 239, /* postedAt: "2026-08-20", */ }] },
  { key: "aloha-catering-medley", placeId: "ChIJS6usPha72YgRyZo3Xspq74Q",
    match: { name: "Aloha Catering", city: "Medley" }, displayName: "Aloha Catering Miami",
    address: "7921 NW 66th St, Medley, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcPNRWCzJzH/", creator: "gabrielaromero11", reach: 3953, /* postedAt: "2026-08-19", */ }] },
  { key: "la-esquina-del-chicharron-miami", placeId: "ChIJ71QojyS32YgRUy2lCCIsHxI",
    match: { name: "La Esquina del Chicharrón", city: "Miami" },
    address: "169 NE 25th St, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db_pGQ3T50c/", creator: "gabrielaromero11", reach: 1366, /* postedAt: "2026-08-13", */ }] },
  { key: "manasota-key-resort-englewood", placeId: "ChIJPQBFR8mpxIgRUFHMPbfyzuk",
    match: { name: "Manasota Key Resort", city: "Englewood" },
    address: "985 Gulf Blvd, Englewood, FL 34223", category: "Hotels",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db6f1xAzXOz/", creator: "gabrielaromero11", reach: 1461, /* postedAt: "2026-08-11", */ }] },
  { key: "rio-grande-coral-way-miami", placeId: "ChIJcYG4UWq_2YgRE7QTzwGqb5Q",
    match: { name: "Rio Grande Churrascaria", city: "Miami" }, /* note: "TWO Rio Grande churrascarias are in this batch (this one and Hollywood) — the placeId separates them; the match roots deliberately carry the neighbourhood so the name path cannot either", */
    address: "11995 SW 26th St, Miami, FL 33175", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dav1ElQzMuM/", creator: "gabrielaromero11", reach: 7056, /* postedAt: "2026-07-13", */ }] },
  { key: "madame-olivia-midtown-miami", placeId: "ChIJXQKnpwKx2YgRpmpajKBcSsM",
    match: { name: "Madame Olivia Midtown", city: "Miami" }, /* note: "TWO Madame Olivia locations are in this batch. norm() makes neither root a substring of the other, and both carry a placeId", */
    address: "3417 NE 1st Ave, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dak2E0UOcdd/", creator: "gabrielaromero11", reach: 2140, /* postedAt: "2026-07-09", */ }] },
  { key: "hakuna-matata-pizzeria-miami", placeId: "ChIJ50CQep252YgRIBXSGDitzVk",
    match: { name: "Hakuna Matata Pizzeria", city: "Miami" },
    address: "8752 SW 40th St, Miami, FL 33165", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DajB-LGTgok/", creator: "gabrielaromero11", reach: 9323, /* postedAt: "2026-07-08", */ }] },
  { key: "la-macha-taqueria-doral", placeId: "ChIJy7RVBQC52YgRvXZ6o8vXHq8",
    match: { name: "La Macha Taqueria", city: "Doral" },
    address: "9619 NW 41st St, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DagbmIfTXeQ/", creator: "gabrielaromero11", reach: 4331, /* postedAt: "2026-07-07", */ }] },
  { key: "mister-o1-wynwood-miami", placeId: "ChIJcyAwPKy22YgRDQNU5lP6UVI",
    match: { name: "Mister O1 Extraordinary Pizza", city: "Miami" },
    address: "2315 N Miami Ave, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DadEBlNuu97/", creator: "gabrielaromero11", reach: 485, /* postedAt: "2026-07-06", */ }] },
  { key: "mister-1111-medley", placeId: "ChIJeypiAQK32YgR5snBbBJSwxA",
    match: { name: "Mister 11:11", city: "Medley" },
    address: "7300 NW 84th Ave, Medley, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ7tQqJOnQg/", creator: "gabrielaromero11", reach: 6385, /* postedAt: "2026-06-23", */ }] },
  { key: "inka-nikkei-miami", placeId: "ChIJz-3g0sDB2YgRO6WGPpqPHa0",
    match: { name: "Inka Nikkei", city: "Miami" },
    address: "14697 SW 104th St, Miami, FL 33186", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZzv0iCucEs/", creator: "gabrielaromero11", reach: 3637, /* postedAt: "2026-06-20", */ }] },
  { key: "the-best-acai-miami-beach", placeId: "ChIJNa1-V2O12YgRAqLfC-1lsb0",
    match: { name: "The Best Açaí", city: "Miami Beach" },
    address: "540 Lincoln Rd, Miami Beach, FL 33139", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZvjdRiTC8X/", creator: "gabrielaromero11", reach: 5714, /* postedAt: "2026-06-18", */ }] },
  { key: "veganlitaly-coral-gables", placeId: "ChIJO5IyrXW32YgRnyXQP2MkKnE",
    match: { name: "Veganlitaly", city: "Coral Gables" },
    address: "3808 SW 8th St, Coral Gables, FL 33134", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZs4a5uT94X/", creator: "gabrielaromero11", reach: 650, /* postedAt: "2026-06-17", */ }] },
  { key: "sano-food-doral", placeId: "ChIJUaUivXS82YgRbT4THNosftc",
    match: { name: "Sano Food", city: "Doral" },
    address: "10712 NW 74th St, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZm30_eO869/", creator: "gabrielaromero11", reach: 5200, /* postedAt: "2026-06-15", */ }] },
  { key: "blast-house-burgers-miami", placeId: "ChIJnc76dwC52YgREdu7Qa8PasU",
    match: { name: "Blast House Burgers", city: "Miami" },
    address: "9401 SW 40th St, Miami, FL 33165", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZh1MTfOeco/", creator: "gabrielaromero11", reach: 2711, /* postedAt: "2026-06-13", */ }] },
  { key: "7tyone-miami-beach", placeId: "ChIJSdJjH-Wy2YgRUDTeZcMZAYo",
    match: { name: "7tyone", city: "Miami Beach" },
    address: "1130 Normandy Dr, Miami Beach, FL 33141", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZKtUL-uJFa/", creator: "gabrielaromero11", reach: 2993, /* postedAt: "2026-06-04", */ }] },
  { key: "madame-olivia-north-miami", placeId: "ChIJc4yzjOmz2YgRZL2ZoQs9QlY",
    match: { name: "Madame Olivia North Miami", city: "North Miami" },
    address: "1821 NE 123rd St, North Miami, FL 33181", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYkFfG7uw-M/", creator: "gabrielaromero11", reach: 1916, /* postedAt: "2026-05-20", */ }] },
  { key: "fresh-salad-doral", placeId: "ChIJj84kH5e72YgR3ZT20enUvB8",
    match: { name: "Fresh Salad Miami", city: "Doral" },
    address: "10201 NW 58th St Ste 104, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYe7vNvOpgz/", creator: "gabrielaromero11", reach: 1800, /* postedAt: "2026-05-18", */ }] },
  { key: "hot-dog-maracay-miami", placeId: "ChIJhUvU1XW32YgR9VD9MK8CMLU",
    match: { name: "Hot Dog Maracay", city: "Miami" },
    address: "900 NW 7th Ave, Miami, FL 33136", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYXQ8O1OC7T/", creator: "gabrielaromero11", reach: 1475, /* postedAt: "2026-05-15", */ }] },
  { key: "the-barking-bun-miami", placeId: "ChIJH2nbBnC32YgRnNJ3RywrVOk",
    match: { name: "The Barking Bun", city: "Miami" }, /* note: "The caption's four addresses do not line up one-to-one with its four names — Google's own listing is what fixed each one", */
    address: "1739 NE 2nd Ave, Miami, FL 33132", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYXQ8O1OC7T/", creator: "gabrielaromero11", reach: 1475, /* postedAt: "2026-05-15", */ }] },
  { key: "el-lider-hialeah", placeId: "ChIJdwA2tJml2YgRQmKB5vDJgHw",
    match: { name: "El Lider", city: "Hialeah" }, displayName: "El Lider Miami",
    address: "16969 NW 67th Ave, Hialeah, FL 33015", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYXQ8O1OC7T/", creator: "gabrielaromero11", reach: 1475, /* postedAt: "2026-05-15", */ }] },
  { key: "pal-perrero-miami", placeId: "ChIJ-W890xS72YgRy7dmUNbvdYU",
    match: { name: "Pal Perrero", city: "Miami" },
    address: "8405 NW 66th St, Miami, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYXQ8O1OC7T/", creator: "gabrielaromero11", reach: 1475, /* postedAt: "2026-05-15", */ }] },
  { key: "forages-southwest-ranches", placeId: "ChIJOaxANQeh2YgRFppt3GMgsJ8",
    match: { name: "Forages", city: "Southwest Ranches" },
    address: "7101 SW 185th Way suite 10, Southwest Ranches, FL 33332", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZYRjgxzXip/", creator: "gabrielaromero11", reach: 1464, /* postedAt: "2026-06-09", */ }] },
  { key: "crete-frozen-yogurt-medley", placeId: "ChIJ3QbpMBe72YgR_zGWHA1zLuo",
    match: { name: "Crete Frozen Yogurt", city: "Medley" },
    address: "7300 NW 84th Ave, Medley, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYCnLF0uM_a/", creator: "gabrielaromero11", reach: 2278, /* postedAt: "2026-05-07", */ }] },
  { key: "san-marco-miami-beach", placeId: "ChIJYViXK5-12YgRqxd40YLsIDs",
    match: { name: "San Marco Miami", city: "Miami Beach" },
    address: "840 1st St, Miami Beach, FL 33139", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZGQfZDzrHu/", creator: "gabrielaromero11", /* postedAt: "2026-06-02", */ }] },
  { key: "sardellis-hollywood", placeId: "ChIJ2ZZybj-r2YgRzW-AJXm_GKU",
    match: { name: "Sardelli's Italian Steakhouse", city: "Hollywood" },
    address: "331 Van Buren St, Hollywood, FL 33019", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZPymLiOXdF/", creator: "gabrielaromero11", reach: 1956, /* postedAt: "2026-06-06", */ }] },
  { key: "nino-gordo-wynwood-miami", placeId: "ChIJeScTbwa32YgRwfibKQG-Bxg",
    match: { name: "Niño Gordo", city: "Miami" }, displayName: "Niño Gordo Wynwood",
    address: "112 NW 28th St, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYSwfAiT9yk/", creator: "gabrielaromero11", reach: 2782, /* postedAt: "2026-05-13", */ }] },
  { key: "parrillada-da-silva-doral", placeId: "ChIJh7DSwQe82YgRAxyadBFFXPw",
    match: { name: "Parrillada Familiar Da Silva", city: "Doral" },
    address: "10720 NW 58th St, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZDBw1ruGAE/", creator: "gabrielaromero11", reach: 481, /* postedAt: "2026-06-01", */ }] },
  { key: "stl-cafe-miami", placeId: "ChIJjeUh8Tu32YgRY4P9OJblnB4",
    match: { name: "STL Café", city: "Miami" },
    address: "850 NW 42nd Ave Ste 101, Miami, FL 33126", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DY0O1O-TozG/", creator: "gabrielaromero11", reach: 3913, /* postedAt: "2026-05-26", */ }] },
  { key: "mokah-wynwood-miami", placeId: "ChIJF1LSW0S32YgRjBhh4JsaQfo",
    match: { name: "MŌKAH", city: "Miami" },
    address: "34 NW 29th St, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYuVObYubwx/", creator: "gabrielaromero11", reach: 620, /* postedAt: "2026-05-24", */ }] },
  { key: "sawa-coral-gables", placeId: "ChIJa8EUn-632YgRCPUPVpld-LI",
    match: { name: "Sawa Restaurant & Lounge", city: "Coral Gables" },
    address: "360 San Lorenzo Ave #1500, Coral Gables, FL 33146", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYrziHCusqY/", creator: "gabrielaromero11", reach: 267, /* postedAt: "2026-05-23", */ }] },
  { key: "balloon-museum-miami", placeId: "ChIJExeuhVm32YgRxtpe7J2Pfl0",
    match: { name: "Balloon Museum", city: "Miami" },
    address: "318 NW 23rd St, Miami, FL 33127", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYcTrZMOOw8/", creator: "gabrielaromero11", /* postedAt: "2026-05-17", */ }] },
  { key: "oh-mamma-miami", placeId: "ChIJc31-dGSx2YgRfPu3z13tJ0M",
    match: { name: "Oh Mamma", city: "Miami" },
    address: "210 NE 82nd St, Miami, FL 33138", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYZu42MOtED/", creator: "gabrielaromero11", reach: 721, /* postedAt: "2026-05-16", */ }] },
  { key: "brutal-pepitos-miami", placeId: "ChIJOZcVZ9S72YgRAek77F8bufE",
    match: { name: "Brutal Pepitos", city: "Miami" },
    address: "7429 NW 54th St, Miami, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYQLwqBzs12/", creator: "gabrielaromero11", reach: 1067, /* postedAt: "2026-05-12", */ }] },
  { key: "piacere-pizza-doral", placeId: "ChIJV7tZbwC72YgRbiUCKntZn6g",
    match: { name: "Piacere Wood Fired Pizza", city: "Doral" },
    address: "5675 NW 87th Ave Ste 100, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYKSxxxOC3z/", creator: "gabrielaromero11", reach: 5643, /* postedAt: "2026-05-10", */ }] },
  { key: "mister-corn-doral", placeId: "ChIJ-x7MrSS52YgRzkbWmZlQfFM",
    match: { name: "Mister Corn", city: "Doral" },
    address: "2005 NW 97th Ave k19, Doral, FL 33172", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYHtUMOuwXd/", creator: "gabrielaromero11", reach: 5207, /* postedAt: "2026-05-09", */ }] },
  { key: "el-sushi-by-soya-doral", placeId: "ChIJrbQZBQC_2YgRVlOuC4y6r54",
    match: { name: "El Sushi by Soya", city: "Doral" },
    address: "11402 NW 41st St #101, Doral, FL 33178", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DX-DTrnz9hG/", creator: "gabrielaromero11", reach: 2426, /* postedAt: "2026-05-05", */ }] },
  { key: "plant-the-future-miami", placeId: "ChIJZ1SqfrK22YgRsnv5agRpB9w",
    match: { name: "Plant the Future", city: "Miami" },
    address: "8484 NE 2nd Ave, Miami, FL 33138", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DX4QCsIOO4g/", creator: "gabrielaromero11", /* postedAt: "2026-05-03", */ }] },
  { key: "southwest-ranches-farmers-market", placeId: "ChIJhRdita6n2YgRAXGrnFK-BH0",
    match: { name: "Southwest Ranches Farmer's Market", city: "Southwest Ranches" }, /* note: "The caption tags three vendor brands (@junglejuice.fl, @brasao.miami, @hummus.fl); the DESTINATION is the market they trade in, which is what Google lists and what a reader can actually go to", */
    address: "5150 S Flamingo Rd, Southwest Ranches, FL 33330", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXzMGabOvFV/", creator: "gabrielaromero11", reach: 1906, /* postedAt: "2026-05-01", */ }] },
  { key: "sifu-doral", placeId: "ChIJq19C-PK72YgRlgO2-QusVy0",
    match: { name: "SiFÚ", city: "Doral" }, displayName: "SiFÚ Doral",
    address: "8665 NW 66th St, Miami, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXwo-rDuSux/", creator: "gabrielaromero11", /* postedAt: "2026-04-30", */ }] },
  { key: "rosso-coffee-club-davie", placeId: "ChIJxV7_BnIJ2YgRx70VLv4ncu4",
    match: { name: "Rosso Coffee Club", city: "Davie" },
    address: "1975 S Flamingo Rd, Davie, FL 33325", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWEKQtLjtzt/", creator: "gabrielaromero11", reach: 1584, /* postedAt: "2026-03-19", */ }] },
  { key: "305-peruvian-miami", placeId: "ChIJmTRdUKO32YgRG_aLnXYf5HA",
    match: { name: "305 Peruvian Modern Cuisine", city: "Miami" },
    address: "261 SW 8th St, Miami, FL 33130", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXmPFRPDlw2/", creator: "gabrielaromero11", reach: 887, /* postedAt: "2026-04-26", */ }] },
  { key: "etaru-hallandale-beach", placeId: "ChIJo_QCg1-r2YgR68lZFkEcwBI",
    match: { name: "ETARU", city: "Hallandale Beach" },
    address: "111 S Surf Rd, Hallandale Beach, FL 33009", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXfQOTdEwth/", creator: "gabrielaromero11", reach: 3414, /* postedAt: "2026-04-23", */ }] },
  { key: "pincho-west-flagler-miami", placeId: "ChIJJ22PHSG52YgRA_B3TOLKzCA",
    match: { name: "PINCHO", city: "Miami" }, /* note: "PINCHO is a chain with several Miami locations — the placeId is what pins this to the West Flagler one she filmed", */
    address: "9251 W Flagler St, Miami, FL 33174", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXb_Pvxjk2R/", creator: "gabrielaromero11", reach: 2358, /* postedAt: "2026-04-22", */ }] },
  { key: "rio-grande-hollywood", placeId: "ChIJ_1YhUzur2YgReuu9jiegbIQ",
    match: { name: "Rio Grande Churrascaria Hollywood", city: "Hollywood" }, /* note: "See rio-grande-coral-way-miami", */
    address: "1655 S 21st Ave, Hollywood, FL 33020", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXXiUI9k9bs/", creator: "gabrielaromero11", reach: 2348, /* postedAt: "2026-04-20", */ }] },
  { key: "parrilla-point-medley", placeId: "ChIJ8Qku8Fa72YgR2nvM9nRyE7c",
    match: { name: "Parrilla Point", city: "Medley" },
    address: "7921 NW 66th St, Miami, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXPHNmHDmeb/", creator: "gabrielaromero11", reach: 2748, /* postedAt: "2026-04-17", */ }] },
  { key: "frenchies-calientes-southwest-ranches", placeId: "ChIJjThZb8Gh2YgRXPsrehmDaFc",
    match: { name: "Frenchies Calientes", city: "Southwest Ranches" }, displayName: "Frenchies Calientes Hot Dog",
    address: "5140 SW 208th Ln, Southwest Ranches, FL 33332", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXKqT6EE8S0/", creator: "gabrielaromero11", reach: 5724, /* postedAt: "2026-04-15", */ }] },
  { key: "naguara-hot-dogs-miami", placeId: "ChIJxXnzwtG72YgR2ngEfSeKA20",
    match: { name: "Na'guara hot dogs", city: "Miami" },
    address: "8490 NW 68th St, Miami, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXKqT6EE8S0/", creator: "gabrielaromero11", reach: 5724, /* postedAt: "2026-04-15", */ }] },
  { key: "diyon-hotdogs-miami", placeId: "ChIJ9_gKQCix2YgRoLXkxdjuleE",
    match: { name: "Diyon Hotdogs", city: "Miami" },
    address: "3621 NW 25th St, Miami, FL 33142", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXKqT6EE8S0/", creator: "gabrielaromero11", reach: 5724, /* postedAt: "2026-04-15", */ }] },
  { key: "metro-caracas-hotdog-miami", placeId: "ChIJy_82XJ232YgRyMPLruA8h8w",
    match: { name: "Metro Caracas Hotdog", city: "Miami" },
    address: "151 NE 27th St, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXKqT6EE8S0/", creator: "gabrielaromero11", reach: 5724, /* postedAt: "2026-04-15", */ }] },
  { key: "casa-tua-cucina-wynwood-miami", placeId: "ChIJBwFsXuW32YgREo290MTrQHM",
    match: { name: "Casa Tua Cucina", city: "Miami" }, displayName: "Casa Tua Cucina Wynwood",
    address: "NW 27th Terrace & NW 2nd Ave, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXEyDFsjjmS/", creator: "gabrielaromero11", reach: 9534, /* postedAt: "2026-04-13", */ }] },
  { key: "ava-coconut-grove-miami", placeId: "ChIJJffET7632YgRolxzqJYaBcc",
    match: { name: "AVA MediterrAegean", city: "Miami" },
    address: "2889 McFarlane Rd, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DW_nHsijgDq/", creator: "gabrielaromero11", reach: 5341, /* postedAt: "2026-04-11", */ }] },
  { key: "by-brothers-miami", placeId: "ChIJz4Ucz5Lp2YgRG9sCckMPEQ0",
    match: { name: "By Brothers", city: "Miami" },
    address: "15515 SW 177th Ave, Miami, FL 33187", category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DW6dkXnDrJO/", creator: "gabrielaromero11", reach: 1541, /* postedAt: "2026-04-09", */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel", /* postedAt: "2026-09-04" — multi-venue fall roundup */ }] },
  { key: "lira-house-wynwood-miami", placeId: "ChIJZ6cL0-e32YgRPRoWEZzYz88",
    match: { name: "Lira House", city: "Miami" }, displayName: "Lira House Wynwood",
    address: "2000 NW 2nd Ave, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DW2DqvZCS-z/", creator: "gabrielaromero11", reach: 2985, /* postedAt: "2026-04-07", */ }] },
  { key: "lentrecote-sunny-isles-beach", placeId: "ChIJCSwptQKt2YgRYw-RZ3Xkl-8",
    match: { name: "Lentrecote", city: "Sunny Isles Beach" }, displayName: "Lentrecote French Restaurant",
    address: "18146 Collins Ave, Sunny Isles Beach, FL 33160", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWwKRhvDr_y/", creator: "gabrielaromero11", /* postedAt: "2026-04-05", */ }] },
  { key: "superblue-miami", placeId: "ChIJqU2oA4m32YgRYwF5JdM4I38",
    match: { name: "Superblue Miami", city: "Miami" },
    address: "1101 NW 23rd St, Miami, FL 33127", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWmqq4JDjhi/", creator: "gabrielaromero11", reach: 2187, /* postedAt: "2026-04-01", */ }] },
  { key: "le-specialita-coconut-grove-miami", placeId: "ChIJDYJ34TG32YgRL6OSt-0n5ss",
    match: { name: "Le Specialita", city: "Miami" }, displayName: "Le Specialita Café & Market",
    address: "2653 S Bayshore Dr, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWhhYt0DvB9/", creator: "gabrielaromero11", reach: 5102, /* postedAt: "2026-03-30", */ }] },
  { key: "majestic-portuguese-bakehouse-miami", placeId: "ChIJgfpf6Qm32YgRGTHIgOFBjW4",
    match: { name: "Majestic Portuguese Bakehouse", city: "Miami" },
    address: "3340 Coral Wy, Miami, FL 33145", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWeMFQSjn9e/", creator: "gabrielaromero11", reach: 5020, /* postedAt: "2026-03-29", */ }] },
  { key: "milagros-farm-miami", placeId: "ChIJl2S_W9Lr2YgRtdR9_YtEUHU",
    match: { name: "Milagros Farm", city: "Miami" },
    address: "17721 SW 104th St, Miami, FL 33196", category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWZCiwujhpC/", creator: "gabrielaromero11", reach: 1769, /* postedAt: "2026-03-27", */ }] },
  { key: "mayami-wynwood-miami", placeId: "ChIJhe3DKSu32YgRVOWZEyWPqdo",
    match: { name: "Mayami", city: "Miami" }, displayName: "Mayami Wynwood",
    address: "127 NW 23rd St, Miami, FL 33127", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWUpDtpjpLX/", creator: "gabrielaromero11", reach: 2981, /* postedAt: "2026-03-25", */ }] },
  { key: "tu-sancocho-express-doral", placeId: "ChIJBaHYVHq72YgRRJ6ayeJqRpo",
    match: { name: "Tu Sancocho Express", city: "Doral" },
    address: "7415 NW 54th St, Doral, FL 33166", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWJoyzaDvVQ/", creator: "gabrielaromero11", reach: 6738, /* postedAt: "2026-03-21", */ }] },
  { key: "pasta-e-basta-miami", placeId: "ChIJxQ7i2J-x2YgR4VgRLlrYkNs",
    match: { name: "Pasta e Basta", city: "Miami" },
    address: "30 NW 34th St Ste 110, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DV80-8Rjvzl/", creator: "gabrielaromero11", reach: 6167, /* postedAt: "2026-03-16", */ }] },
  { key: "signor-sassi-hallandale-beach", placeId: "ChIJw0TRvEat2YgROpFgeN-2rc4",
    match: { name: "Signor Sassi", city: "Hallandale Beach" },
    address: "1006 E Hallandale Beach Blvd, Hallandale Beach, FL 33009", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DV6IuicDhpa/", creator: "gabrielaromero11", reach: 1611, /* postedAt: "2026-03-15", */ }] },
  { key: "el-nano-coral-gables", placeId: "ChIJE_-bfqi32YgRuEbR3HQXiq4",
    match: { name: "El Ñaño", city: "Coral Gables" }, displayName: "El Ñaño Miami",
    address: "339 Miracle Mile, Miami, FL 33134", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DV1EEk_jsIl/", creator: "gabrielaromero11", reach: 9835, /* postedAt: "2026-03-13", */ }] },
  { key: "mangiamo-doral", placeId: "ChIJze21JQC72YgRI4f9-Z7ofEY",
    match: { name: "Mangiamo", city: "Doral" },
    address: "7369 NW 34th St, Doral, FL 33122", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVwiZaXju28/", creator: "gabrielaromero11", reach: 661, /* postedAt: "2026-03-11", */ }] },
  { key: "canta-corazon-wynwood-miami", placeId: "ChIJab7ZGDu32YgR377f_tXuWzU",
    match: { name: "Canta Corazón", city: "Miami" }, displayName: "Canta Corazón Wynwood",
    address: "2445 N Miami Ave, Miami, FL 33127", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVoHYrrDiBu/", creator: "gabrielaromero11", reach: 6128, /* postedAt: "2026-03-08", */ }] },
  // ═══════════════════════════════════════════════════════════════════════════
  // v8.44 — @eatsbylaurr, Tampa Bay (2026-08-23).
  //
  // 30 posts supplied, 27 places entered, 2 of them merged above as
  // CORROBORATIONS instead: Tommy's Chophouse (Ybor) and Roasted813, both of
  // which @stufftodointampabay had already found. Same method as the two
  // batches above — og:description off instagram.com with a crawler UA, then
  // every venue resolved against Google Places v1 before a line was written.
  //
  // TOMMY'S CHOPHOUSE IS ALSO A CORRECTION. The 2026-08-06 batch REFUSED to add
  // it because Google's display name was literally "Tommy's Chophouse - Opening
  // Soon" — the right call then. It is now OPERATIONAL with 66 reviews, so this
  // is the entry finally earning its placeId, from a second creator.
  //
  // ONE POST NOT ENTERED: DaeAToOJAAD is the Netflix House Stranger Things
  // experience in DALLAS, TEXAS. Wayfind is a Florida product; a card for it is
  // a place a reader here cannot go.
  //
  // OWNER NOTE, honoured: "the japonoze store is great with kids btw" — Ebisu
  // is filed under Family rather than Shopping on the strength of that.
  //
  // NO PHOTO CONSENT on file for this creator either; she renders initials and
  // is credited by handle with a followed link. See the note on the
  // @cailincoastal batch.
  // ═══════════════════════════════════════════════════════════════════════════
  { key: "sogna-napoli-tampa", placeId: "ChIJjVv1s8PBwogRKcHMfbnnYiQ",
    match: { name: "Sogna Napoli", city: "Tampa" }, displayName: "Sogna Napoli Trattoria & Pizzeria", note: "Her caption calls it 'Spacca Napoli'; Google lists 'Sogna Napoli Trattoria & Pizzeria' at that exact address and there is no second Napoli trattoria on that block. Google's name is the one a reader will see on the door, so it is the one keyed here.",
    address: "12913 N Dale Mabry Hwy, Tampa, FL 33618", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/C_i-9OFxzKh/", creator: "eatsbylaurr", reach: 8803, /* postedAt: "2024-09-05" */ }] },
  { key: "burger-culture-lutz", placeId: "ChIJm_MbVcLHwogRdDvs5papv1A",
    match: { name: "Burger Culture", city: "Tampa" }, note: "Her caption says Lutz; Google's address is N Florida Ave, Tampa 33613, immediately south of the Lutz line. The address is the fact, so the city gate is Tampa.",
    address: "15526 N Florida Ave, Tampa, FL 33613", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcRnHGjppJT/", creator: "eatsbylaurr", reach: 122, /* postedAt: "2026-08-20" */ }] },
  { key: "lady-and-the-mug-tampa", placeId: "ChIJiQg4SH7FwogRREQj9LKv9JA",
    match: { name: "Lady and the Mug", city: "Tampa" },
    address: "510 W Grand Central Ave, Tampa, FL 33606", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcMgE1QpSX9/", creator: "eatsbylaurr", reach: 235, /* postedAt: "2026-08-18" */ }] },
  { key: "bodega-bus-tampa", placeId: "ChIJpYJWz2_FwogRdPdhUqFdUYg",
    match: { name: "Bodega Bus", city: "Tampa" },
    address: "505 N Franklin St, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcHUNpnpGKK/", creator: "eatsbylaurr", reach: 490, /* postedAt: "2026-08-16" */ }] },
  { key: "sodough-square-tampa", placeId: "ChIJL3wQOF3DwogRspNmaImYNks",
    match: { name: "SoDough Square", city: "Tampa" }, note: "DISTINCT from sodough-square-st-petersburg — same brand, different location, different placeId. @cailincoastal filmed the St. Pete one; this is Tampa.",
    address: "138 S Dale Mabry Hwy A, Tampa, FL 33609", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcBueVYux2S/", creator: "eatsbylaurr", reach: 746, /* postedAt: "2026-08-14" */ }] },
  { key: "ebisu-tampa", placeId: "ChIJl4yUMAC3wogRIsIpAqpCHRs",
    match: { name: "Ebisu", city: "Tampa" }, displayName: "Ebisu Tampa",
    address: "6234 Commerce Palms Dr, Tampa, FL 33647", category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db60LmPJd2e/", creator: "eatsbylaurr", reach: 368, /* postedAt: "2026-08-11" */ }] },
  { key: "brewly-cafe-tampa", placeId: "ChIJObt0oc3FwogRp6S69IOrc98",
    match: { name: "Brewly Cafe", city: "Tampa" },
    address: "411 N Florida Ave, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db4EfTYJM_n/", creator: "eatsbylaurr", reach: 137, /* postedAt: "2026-08-10" */ }] },
  { key: "station-house-bbq-tampa", placeId: "ChIJ3Rit2Qq5wogRKv1xCNAklSs",
    match: { name: "Station House BBQ", city: "Tampa" },
    address: "5214 N Nebraska Ave, Tampa, FL 33603", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dby6I8HJY78/", creator: "eatsbylaurr", reach: 1092, /* postedAt: "2026-08-08" */ }] },
  { key: "ploy-thai-brandon", placeId: "ChIJo9jsaGTOwogRdOmdOfqbAxc",
    match: { name: "Ploy Thai", city: "Brandon" },
    address: "1941 W Brandon Blvd, Brandon, FL 33511", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbtAgOvuTOO/", creator: "eatsbylaurr", reach: 152, /* postedAt: "2026-08-06" */ }] },
  { key: "sofresh-tampa", placeId: "ChIJsxvw2YvEwogRCqbQZ7wpHUE",
    match: { name: "SoFresh", city: "Tampa" }, note: "A chain with many Florida locations; the placeId pins this to the downtown Tampa store she filmed.",
    address: "512 N Franklin St, Tampa, FL 33602", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbqULBMuaMf/", creator: "eatsbylaurr", reach: 63, /* postedAt: "2026-08-05" */ }] },
  { key: "cairo-cravings-temple-terrace", placeId: "ChIJy0nsMePHwogRDUr5WXBynR8",
    match: { name: "Cairo Cravings", city: "Temple Terrace" },
    address: "11009 N 56th St, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dbi1cHNuK0r/", creator: "eatsbylaurr", reach: 671, /* postedAt: "2026-08-02" */ }] },
  { key: "brick-and-mortar-st-petersburg", placeId: "ChIJm6YHl4PhwogRHXgaRna2Ndc",
    match: { name: "Brick & Mortar", city: "St. Petersburg" },
    address: "539 Central Ave, St. Petersburg, FL 33701", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbbHW8COJxe/", creator: "eatsbylaurr", reach: 202, /* postedAt: "2026-07-30" */ }] },
  { key: "nazs-halal-tampa", placeId: "ChIJ12-F9xTHwogR2epNwOfvBfU",
    match: { name: "Naz's Halal Food", city: "Tampa" },
    address: "1815 E Fowler Ave, Tampa, FL 33612", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbV5JkkOqPJ/", creator: "eatsbylaurr", reach: 157, /* postedAt: "2026-07-28" */ }] },
  { key: "perro-y-salsa-tampa", placeId: "ChIJLYqwFgDBwogR8jv9-KOOKAc",
    match: { name: "Perro Y Salsa", city: "Tampa" },
    address: "5415 W Linebaugh Ave, Tampa, FL 33624", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbQnTFUuCh6/", creator: "eatsbylaurr", reach: 230, /* postedAt: "2026-07-26" */ }] },
  { key: "marina-grille-clearwater-beach", placeId: "ChIJ352SLTf3wogR5QAhr23PJhE",
    match: { name: "Marina Grille", city: "Clearwater Beach" },
    address: "411 E Shore Dr, Clearwater, FL 33767", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbHE8hGJ7pR/", creator: "eatsbylaurr", reach: 122, /* postedAt: "2026-07-22" */ }] },
  { key: "the-red-bird-temple-terrace", placeId: "ChIJL_P88M3HwogRxAdUGTdrcQE",
    match: { name: "The Red Bird", city: "Temple Terrace" },
    address: "11301 N 56th St Ste 6, Temple Terrace, FL 33617", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbEafgeJt4J/", creator: "eatsbylaurr", reach: 101, /* postedAt: "2026-07-21" */ }] },
  { key: "ganges-sarasota", placeId: "ChIJ9VVjJQA5w4gRgCmeYa3DAMM",
    match: { name: "Ganges Restaurant", city: "Sarasota" }, displayName: "Ganges Restaurant & Bar",
    address: "5013 Ringwood Meadow, Sarasota, FL 34235", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da-m1xiOmHA/", creator: "eatsbylaurr", reach: 89, /* postedAt: "2026-07-19" */ }] },
  { key: "sunda-new-asian-tampa", placeId: "ChIJ4VV6ppbDwogRbOl5NqhG6kA",
    match: { name: "Sunda New Asian", city: "Tampa" },
    address: "3648 Midtown Dr, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DayaiokJw2k/", creator: "eatsbylaurr", reach: 176, /* postedAt: "2026-07-14" */ }] },
  { key: "alimento-tampa", placeId: "ChIJwZnbpBHpwogR3PZgkgesIoc",
    match: { name: "alimento", city: "Tampa" },
    address: "2966 N Dale Mabry Hwy, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DavUl-jOt2i/", creator: "eatsbylaurr", reach: 114, /* postedAt: "2026-07-13" */ }] },
  { key: "happy-fish-tampa", placeId: "ChIJ3xGkbI3DwogRApmOd1WDFHA",
    match: { name: "Happy Fish", city: "Tampa" },
    address: "4046 Fiesta Plaza, Tampa, FL 33607", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dagf38apoqC/", creator: "eatsbylaurr", reach: 163, /* postedAt: "2026-07-07" */ }] },
  { key: "rock-n-roll-sushi-apollo-beach", placeId: "ChIJ8RJCVp3ZwogRo-_z9hFUKjU",
    match: { name: "Rock N Roll Sushi", city: "Apollo Beach" },
    address: "6170 Paseo Al Mar Blvd #103, Apollo Beach, FL 33572", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DabG49Gp5O6/", creator: "eatsbylaurr", reach: 123, /* postedAt: "2026-07-05" */ }] },
  { key: "international-plaza-tampa", placeId: "ChIJN55L42rGt4kRTHYc4QFZM3c",
    match: { name: "International Plaza", city: "Tampa" }, displayName: "International Plaza and Bay Street", note: "A mall, entered as the destination the post is actually about — she walks Bay Street's restaurant row rather than recommending one room.",
    address: "2223 N Westshore Blvd, Tampa, FL 33607", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaQh0dOuUNg/", creator: "eatsbylaurr", reach: 100, /* postedAt: "2026-07-01" */ }] },
  { key: "con-amor-tampa", placeId: "ChIJj_gXZRrFwogRQGeho6l9TPk",
    match: { name: "Con Amor", city: "Tampa" },
    address: "5240 N Florida Ave, Tampa, FL 33603", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZ0AnocOmW5/", creator: "eatsbylaurr", reach: 173, /* postedAt: "2026-06-20" */ },
      // Owner intake 2026-11-02 (docs/curation/owner-twelve-reels-2026-11-02.json).
      { platform: "instagram", url: "https://www.instagram.com/reel/DfQO-ZvyoDc/", creator: "tiffanygeovana" }] },
  { key: "sea-worthy-fish-bar-tierra-verde", placeId: "ChIJwRGBsWcdw4gRNBMBx_4nXvk",
    match: { name: "Sea Worthy Fish Bar", city: "Tierra Verde" },
    address: "1110 Pinellas Bayway S, Tierra Verde, FL 33715", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZnOZbCuVRa/", creator: "eatsbylaurr", reach: 163, /* postedAt: "2026-06-15" */ }] },
  // ═══════════════════════════════════════════════════════════════════════════
  // v8.45 — @iviethefoodie, Miami / Broward (2026-08-23).
  //
  // 57 posts supplied, 38 places entered. Same method as the three batches
  // above: crawler-UA og:description, then every venue resolved against Google
  // Places v1 before a line was written.
  //
  // SHE IS THE HIGHEST-REACH CREATOR IN THE LIBRARY (287 to 9,493 likes) and the
  // first whose feed is mostly NOTABLE rooms rather than neighbourhood finds —
  // two Michelin-starred kitchens (Boia De, MAASS), two omakase counters, a
  // caviar tasting menu, and Bern's, which is the single most-reviewed venue in
  // the whole library at 9,868 Google reviews.
  //
  // NINETEEN POSTS NOT ENTERED, and the reasons matter more here than in any
  // earlier batch because the failure modes are new:
  //
  // 1. SPONSORED POSTS — SEVEN of them (DoorDash x2, Wingstop, Krispy Kreme,
  //    Square, a Mister O1 giveaway, and a Night Owl Cookies product collab that
  //    is her own line). THIS IS THE LINE THAT MATTERS. A brand-paid post is not
  //    an organic find, and lib/trendSignal.js's whole claim to be allowed near
  //    the ranking is that no creator input here is monetized. Entering an #ad
  //    venue as a creator recommendation would launder advertising into a list
  //    that prints "no paid placement" on itself. Two of the seven were not even
  //    posted BY her — @nightowlcookies posted them and tagged her.
  // 2. OUT OF MARKET — San Sebastián and Madrid. Wayfind is Florida.
  // 3. CLOSED — Knaus Berry Farm and Frankie & Wally's both return
  //    CLOSED_TEMPORARILY. Knaus is SEASONAL (it shuts for the summer and
  //    reopens around November) and is worth adding then; it is not a dead
  //    business, it is a shut one, and a card for it today sends a reader to a
  //    locked gate.
  // 4. NO GOOGLE LISTING — Chuckie's Steaks n Hoagies (Westchester) returns a
  //    Fort Lauderdale cheesesteak shop and a mall Charleys, neither of which is
  //    it. Tita's Glorieta returns a "Tita's Food Truck" in HIALEAH when her
  //    caption says Allapattah — a food truck whose location the sources
  //    disagree about is the exact mis-attribution PASS 1 exists to prevent.
  // 5. NOT A RECOMMENDATION — a Tame Impala concert with no venue named, a
  //    Burger Bash recap, a one-day donut collab that is over, and a post
  //    reporting MAGGOTS in a catering order. That last one is a complaint, and
  //    a complaint is not a place card in either direction: neither the venue
  //    she warns about nor the one she thanks is entered.
  //
  // ROUNDUPS: her ranked lists (top-10 BBQ, top-10 South Florida eats) name
  // venues by @handle with no address, which is not enough to resolve safely.
  // The three roundups that DO carry addresses contributed four entries
  // (Go Greek, Yauca, The Butcher Shop, Papo Llega y Pon).
  //
  // HER PARTNERSHIP: the owner reports a partnership with this creator and that
  // her own Foodie Map may be fetched. Checked on the day — iviethefoodie.com's
  // Food Map page and Shop are BOTH "Coming Soon" and publish no venue data, so
  // every entry below still comes from her posts. If the partnership involves
  // payment or other consideration, see the note in lib/creatorRights.js: a paid
  // creator cannot keep feeding lib/trendSignal.js's corroboration source
  // without breaking the claim that page makes.
  // ═══════════════════════════════════════════════════════════════════════════
  { key: "carvel-bird-road-miami", placeId: "ChIJd_ueXDW_2YgR_KpiHatf9mA",
    match: { name: "Carvel", city: "Miami" },
    address: "4226 SW 152nd Ave, Miami, FL 33185", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db7K8W_KxbS/", creator: "iviethefoodie", reach: 4790, /* postedAt: "2026-08-11" */ }] },
  { key: "miami-slice-coconut-grove", placeId: "ChIJuUT523632YgRBMFdMCwrT7A",
    match: { name: "Miami Slice", city: "Miami" }, displayName: "Miami Slice Coconut Grove", note: "3.9 stars on 12 reviews — a brand-new room. Below the floor, added with NO rank boost.",
    address: "2996 McFarlane Rd, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Db3MVxTxnLO/", creator: "iviethefoodie", reach: 2764, /* postedAt: "2026-08-10" */ }] },
  { key: "shops-at-merrick-park-coral-gables", placeId: "ChIJE62csu632YgRyNLkXVYldRo",
    match: { name: "Shops at Merrick Park", city: "Coral Gables" }, note: "Roll Model is a SUNDAY FARMERS-MARKET POP-UP with no fixed address of its own. The destination a reader can actually go to is the market, which is what Google lists and what is keyed here.",
    address: "4310 Ponce de Leon Blvd, Coral Gables, FL 33146", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DbOePOPRd_D/", creator: "iviethefoodie", reach: 7655, /* postedAt: "2026-07-25" */ }] },
  { key: "ockap-caviar-brickell-miami", placeId: "ChIJAQDA5oO22YgRgz9gUAZZk4c",
    match: { name: "Ockap Caviar & Cuisine", city: "Miami" },
    address: "1060 Brickell Ave, Miami, FL 33131", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Da5fR7ZBf9U/", creator: "iviethefoodie", reach: 1797, /* postedAt: "2026-07-16" */ }] },
  { key: "takay-coral-way-miami", placeId: "ChIJQ47WSc232YgRAjB9GMNA6I8",
    match: { name: "Takay", city: "Miami" },
    address: "2296 Coral Wy, Miami, FL 33145", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DaTnCh1xKef/", creator: "iviethefoodie", reach: 9493, /* postedAt: "2026-07-02" */ }] },
  { key: "buccan-sandwich-shop-coral-gables", placeId: "ChIJjexh77G32YgRjlfjbczZVVQ",
    match: { name: "Buccan Sandwich Shop", city: "Coral Gables" },
    address: "100 Miracle Mile, Coral Gables, FL 33134", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYII53NRSZr/", creator: "iviethefoodie", reach: 893, /* postedAt: "2026-05-09" */ }] },
  { key: "honey-veil-south-miami", placeId: "ChIJ5UFpka3H2YgRtMJVgnk4JwE",
    match: { name: "Honey Veil", city: "South Miami" }, displayName: "Honey Veil South Miami",
    address: "5748 Sunset Dr, South Miami, FL 33143", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXxPLfYxNiI/", creator: "iviethefoodie", reach: 3393, /* postedAt: "2026-04-30" */ }] },
  { key: "popup-bagels-aventura", placeId: "ChIJ3Xp9YOGt2YgRIQUPDTGnNmE",
    match: { name: "PopUp Bagels", city: "Aventura" },
    address: "2958 NE 199th St, Aventura, FL 33180", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXhccyXESl9/", creator: "iviethefoodie", reach: 3654, /* postedAt: "2026-04-24" */ }] },
  { key: "hausmash-weston", placeId: "ChIJfUZrOACn2YgR--4cIuDDuzQ",
    match: { name: "Hausmash", city: "Weston" },
    address: "4571 Weston Rd, Weston, FL 33331", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWmoGZ1ETgV/", creator: "iviethefoodie", reach: 4336, /* postedAt: "2026-04-01" */ }] },
  { key: "venetian-pool-coral-gables", placeId: "ChIJO2jhb4m32YgRvulhfY9IMx0",
    match: { name: "Venetian Pool", city: "Coral Gables" },
    address: "2701 De Soto Blvd, Coral Gables, FL 33134", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWcIa6VkZkC/", creator: "iviethefoodie", /* postedAt: "2026-03-28" */ }] },
  { key: "taco-mexico-homestead", placeId: "ChIJmV2XCADd2YgRde64fCaxsmc",
    match: { name: "Taco Mexico", city: "Homestead" }, note: "Her caption is explicit that this place has no Instagram and no website, 'just an address'. Google does list it, which is the only reason it could be entered at all.",
    address: "28755 SW 142nd Ct, Homestead, FL 33033", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWOySAbkZr1/", creator: "iviethefoodie", /* postedAt: "2026-03-23" */ }] },
  { key: "maass-fort-lauderdale", placeId: "ChIJF6pqghMB2YgRl7OIepJ4H0s",
    match: { name: "MAASS", city: "Fort Lauderdale" }, displayName: "MAASS Restaurant at the Four Seasons",
    address: "525 N Fort Lauderdale Beach Blvd, Fort Lauderdale, FL 33304", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWFGLzpEdoH/", creator: "iviethefoodie", reach: 2618, /* postedAt: "2026-03-19" */ }] },
  { key: "karyu-miami", placeId: "ChIJWx-tm-Sx2YgR-WmuniqfB_g",
    match: { name: "Karyu", city: "Miami" },
    address: "40 NE 41st St, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWAKVRSkfTr/", creator: "iviethefoodie", reach: 5295, /* postedAt: "2026-03-17" */ }] },
  { key: "daniels-steakhouse-fort-lauderdale", placeId: "ChIJN6KbW5kB2YgRADEpRSHNiU8",
    match: { name: "Daniel's", city: "Fort Lauderdale" }, displayName: "Daniel's, A Florida Steakhouse",
    address: "620 S Federal Hwy, Fort Lauderdale, FL 33301", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVwpmK1lDY1/", creator: "iviethefoodie", reach: 1936, /* postedAt: "2026-03-11" */ }] },
  { key: "drinking-pig-bbq-coconut-grove", placeId: "ChIJ21LFT4a32YgRyb1IpODQgs4",
    match: { name: "Drinking Pig BBQ", city: "Miami" },
    address: "3444 Main Hwy #16, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVmKbrPkQNh/", creator: "iviethefoodie", reach: 3661, /* postedAt: "2026-03-07" */ }] },
  { key: "sanguich-little-havana-miami", placeId: "ChIJhw4bDvq22YgRt1rD2Am4AxY",
    match: { name: "Sanguich", city: "Miami" },
    address: "2057 SW 8th St, Miami, FL 33135", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVgdZj0Ea12/", creator: "iviethefoodie", reach: 2570, /* postedAt: "2026-03-05" */ }] },
  { key: "over-under-downtown-miami", placeId: "ChIJzwEW8bK32YgRoeQcKaBkwrs",
    match: { name: "Over Under", city: "Miami" }, note: "Same shape as Merrick Park: Flagler St Bakery pops up here on Sunday mornings and has no address of its own. The bar is the destination.",
    address: "151 E Flagler St, Miami, FL 33131", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVbrkgVEfza/", creator: "iviethefoodie", reach: 1207, /* postedAt: "2026-03-03" */ }] },
  { key: "cry-baby-creamery-palmetto-bay", placeId: "ChIJzSTGD_rF2YgRur0EKGn_Gsg",
    match: { name: "Cry Baby Creamery", city: "Palmetto Bay" }, note: "Three locations in the caption (Palmetto Bay, West Kendall, South Kendall); the placeId pins the original.",
    address: "17389 S Dixie Hwy, Palmetto Bay, FL 33157", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVRIOXbkQ0n/", creator: "iviethefoodie", reach: 4004, /* postedAt: "2026-02-27" */ }] },
  { key: "edan-bistro-north-miami", placeId: "ChIJPy3IMAKy2YgRfP0FgOWAG2U",
    match: { name: "Edan Bistro", city: "North Miami" },
    address: "650 NE 125th St, North Miami, FL 33161", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVMsPgrEcMr/", creator: "iviethefoodie", reach: 6005, /* postedAt: "2026-02-25" */ }] },
  { key: "humo-bodegon-north-miami-beach", placeId: "ChIJd24p_Wut2YgREj-DrhuLKEU",
    match: { name: "Humo Bodegon", city: "North Miami Beach" },
    address: "2261 NE 164th St, North Miami Beach, FL 33160", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DWzZQwWkWk_/", creator: "iviethefoodie", /* postedAt: "2026-04-06" */ }] },
  { key: "voodoo-doughnut-wynwood-miami", placeId: "ChIJy1mepf-32YgRbyBzPI647n4",
    match: { name: "Voodoo Doughnut", city: "Miami" },
    address: "2401 NW 2nd Ave, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DVBnnX6kVGf/", creator: "iviethefoodie", reach: 2069, /* postedAt: "2026-02-21" */ }] },
  { key: "skinny-louie-south-miami", placeId: "ChIJfR41HgDH2YgRPJvOcefxI0c",
    match: { name: "Skinny Louie", city: "South Miami" },
    address: "6022 S Dixie Hwy Unit D, South Miami, FL 33143", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DU3riuJkeXW/", creator: "iviethefoodie", reach: 3793, /* postedAt: "2026-02-17" */ }] },
  { key: "delicious-by-carlotta-gelati-weston", placeId: "ChIJ3zmyGIsJ2YgRVTBoYAuLo8c",
    match: { name: "Delicious by Carlotta Gelati", city: "Weston" },
    address: "143 Weston Rd, Weston, FL 33326", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUrIFR6kR7p/", creator: "iviethefoodie", reach: 2932, /* postedAt: "2026-02-12" */ }] },
  { key: "my-cousin-nick-coral-gables", placeId: "ChIJ5927yBu32YgRhW6nCcO80-g",
    match: { name: "My Cousin Nick", city: "Coral Gables" },
    address: "2207 Ponce de Leon Blvd, Coral Gables, FL 33134", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DURfaSREWrN/", creator: "iviethefoodie", reach: 2182, /* postedAt: "2026-02-02" */ }] },
  { key: "wunderbar-davie", placeId: "ChIJr6p-2SKn2YgRq7wT9LkBsvk",
    match: { name: "Wunderbar", city: "Davie" }, displayName: "Wunderbar German Kitchen & Biergarten",
    address: "4995 Volunteer Rd, Davie, FL 33330", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUHE9EekeBo/", creator: "iviethefoodie", reach: 5215, /* postedAt: "2026-01-29" */ }] },
  { key: "myka-brickell-miami", placeId: "ChIJIf5xTgC32YgRChhM8pC28cU",
    match: { name: "MYKA", city: "Miami" }, displayName: "MYKA Greek Frozen Yogurt", note: "3.6 stars — below the 4.2 creator floor, so it is added with NO rank boost, per the 2026-08-06 precedent. The creator's find is still credited and linked.",
    address: "777 Brickell Ave, Miami, FL 33131", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUBzT5rkT5p/", creator: "iviethefoodie", reach: 4117, /* postedAt: "2026-01-27" */ }] },
  { key: "francesco-martucci-wynwood-miami", placeId: "ChIJM5vU2qS32YgReejUakiPOQ4",
    match: { name: "Francesco Martucci", city: "Miami" },
    address: "10 NE 27th St, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DT_jCn2EY2_/", creator: "iviethefoodie", reach: 1356, /* postedAt: "2026-01-26" */ }] },
  { key: "hate-mondays-tavern-miami", placeId: "ChIJY47wgm7B2YgR4eWL-Iy4bn8",
    match: { name: "Hate Mondays Tavern", city: "Miami" },
    address: "12461 SW 130th St A2 A3, Miami, FL 33186", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTye9RLEf3f/", creator: "iviethefoodie", reach: 5227, /* postedAt: "2026-01-21" */ }] },
  { key: "ghee-wynwood-miami", placeId: "ChIJyZpQsa222YgRTVzO326qSV8",
    match: { name: "Ghee", city: "Miami" }, displayName: "Ghee Indian Kitchen", note: "Ghee has more than one South Florida location; the placeId pins this to the Wynwood room.",
    address: "63 NW 24th St, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTv5xrVkcKG/", creator: "iviethefoodie", reach: 2405, /* postedAt: "2026-01-20" */ }] },
  { key: "charlies-ice-cream-westchester-miami", placeId: "ChIJA0WpTAG52YgRI9H50ZhfmqE",
    match: { name: "Charlie's Ice Cream", city: "Miami" },
    address: "2475 SW 97th Ave, Miami, FL 33165", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTbh7fhkRFF/", creator: "iviethefoodie", reach: 4506, /* postedAt: "2026-01-12" */ }] },
  { key: "boia-de-little-haiti-miami", placeId: "ChIJte0b2xux2YgRr8f-xaLb0jw",
    match: { name: "Boia De", city: "Miami" },
    address: "5205 NE 2nd Ave, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DTOfZ9VkeBH/", creator: "iviethefoodie", reach: 6878, /* postedAt: "2026-01-07" */ }] },
  { key: "go-greek-yogurt-coconut-grove", placeId: "ChIJy7ck47K32YgRdj5lpfRK5uU",
    match: { name: "Go Greek Yogurt", city: "Miami" },
    address: "3000 Florida Ave Ste 114, Miami, FL 33133", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DYTB3FHR3_w/", creator: "iviethefoodie", reach: 3803, /* postedAt: "2026-05-13" */ }] },
  { key: "yauca-wynwood-miami", placeId: "ChIJ6XVQENW32YgRTWc7CXMsAjo",
    match: { name: "Yauca", city: "Miami" },
    address: "555 NW 29th St, Miami, FL 33127", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DXuVo3KkTwR/", creator: "iviethefoodie", reach: 1028, /* postedAt: "2026-04-29" */ }] },
  { key: "butcher-shop-deli-palmetto-bay", placeId: "ChIJk5Z6oJDG2YgRyAWZS8mqhNM",
    match: { name: "The Butcher Shop", city: "Palmetto Bay" },
    address: "14235 S Dixie Hwy, Palmetto Bay, FL 33176", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUjZuW_EQuZ/", creator: "iviethefoodie", reach: 1668, /* postedAt: "2026-02-09" */ }] },
  { key: "papo-llega-y-pon-miami", placeId: "ChIJXRQFsCS32YgR7FGFBSuy-p4",
    match: { name: "Papo Llega Y Pon", city: "Miami" },
    address: "2928 NW 17th Ave, Miami, FL 33142", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DUjZuW_EQuZ/", creator: "iviethefoodie", reach: 1668, /* postedAt: "2026-02-09" */ }] },

  // ── @disneyfoodblog — Disney Food Blog (Phase 1 of the DFB intake, 2026-08-25) ──
  // THE RULE THIS BATCH SHIPS UNDER: only a place whose exact permalink was
  // verified enters here. DFB has 16k+ posts and the public index exposes a
  // fraction; six more places (Cake Bake Shop restaurant + bakery, Olivia's
  // Cafe, Casey's Corner, Gideon's Bakehouse, plus F&W event coverage that
  // belongs in wf_events, not here) have coverage confirmed but permalinks
  // unextracted — queued in docs/CREATOR_DFB_PIPELINE.md. Do not promote any
  // of them into this file without the exact post URL.
  { key: "summer-house-on-the-lake-disney-springs", placeId: "ChIJb6B8uZx_3YgRjEUVK2NK1wE",
    match: { name: "Summer House on the Lake", city: "Lake Buena Vista" },
    address: "1486 Buena Vista Dr, Lake Buena Vista, FL 32830", category: "Food",
    // caption lives in lib/creatorCaptions.js (off-bundle, keyed "<key>|<url>");
    // it is Wayfind's own words, and the dish is confirmed on the restaurant's
    // own menu (2026-08-25).
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dcb6L0nt9tZ/", creator: "disneyfoodblog" }] },

  // ── Owner-submitted Instagram associations (2026-09-10) ──
  // Public native links only. These rows carry the reviewed venue identity;
  // the full source captions remain out of the public client registry.
  { key: "the-edison-disney-springs", placeId: "ChIJDVFcVYZ_3YgRU4PZ5Fw44Ek",
    match: { name: "The Edison", city: "Lake Buena Vista" }, displayName: "The Edison",
    address: "Disney Springs, Lake Buena Vista, FL", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdEXS08Rk_f/", creator: "addyabnormal", /* postedAt: "2026-09-09" */ }] },
  { key: "happy-hangar-cafe-lutz", placeId: "ChIJ3aykOYywwogRzgNrH-W_jBU",
    match: { name: "Happy Hangar Cafe", city: "Lutz" }, displayName: "The Happy Hangar Café",
    address: "4241 Birdsong Blvd, Lutz, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdERBhBRAGw/", creator: "toddlerfriendlytampabay", /* postedAt: "2026-09-08" */ }] },
  { key: "joe-the-boar-sarasota", placeId: "ChIJdfcBx1RBw4gRHlEUsS7539U",
    match: { name: "Joe The Boar", city: "Sarasota" }, displayName: "Joe the Boar",
    address: "Sarasota, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdAFZJIq-D7/", creator: "eatlocalflorida", /* postedAt: "2026-09-07" */ }] },
  { key: "blooming-floral-cafe-tampa", placeId: "ChIJ9d2y1ivFwogRU2MFLQrwqsc",
    match: { name: "Blooming Floral Cafe", city: "Tampa" }, displayName: "Blooming Floral Cafe",
    address: "Seminole Heights, Tampa, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3xGQTBSp4/", creator: "tampavida", /* postedAt: "2026-09-04" */ }] },
  { key: "nazca-tampa", placeId: "ChIJT4Y7OwDBwogRICfhJkopIHg",
    match: { name: "NAZCA", city: "Tampa" }, displayName: "NAZCA",
    address: "10412 N Dale Mabry Hwy, Tampa, FL 33618", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc_2_gehAkP/", creator: "foodbytiana", /* postedAt: "2026-09-07" */ }] },
  { key: "milkshake-factory-brandon", placeId: "ChIJYT6hEfvPwogRXtCm4bU3InA",
    match: { name: "MilkShake Factory Brandon", city: "Brandon" }, displayName: "MilkShake Factory Brandon",
    address: "Brandon, FL", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc162pRtU71/", creator: "thefloridaplayground", /* postedAt: "2026-09-03" */ }] },
  { key: "brevard-zoo-melbourne", placeId: "ChIJI0Ja3y4E3ogRoNdEL3xe4Ek",
    match: { name: "Brevard Zoo", city: "Melbourne" }, displayName: "Brevard Zoo",
    address: "8225 N Wickham Rd, Melbourne, FL 32940", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdDGRHSOX3B/", creator: "brevardbanana", /* postedAt: "2026-09-08" */ }] },
  { key: "at-the-diner-orlando", placeId: "ChIJuTGc8gN_54gRwRztnG7fJ-Y",
    match: { name: "@ The Diner", city: "Orlando" }, displayName: "@ The Diner",
    address: "Orlando, FL", category: "Food",
    // Brand roundup: it names several branches and is not represented as a
    // filmed visit to this specific address.
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc1JISKOJwM/", creator: "josyinorlando", /* postedAt: "2026-09-03" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc4GPHqBG6H/", creator: "atthediner" }] },
  { key: "at-the-diner-lake-buena-vista", placeId: "ChIJUTIu2jqB3YgR8YmZ3ILb4gk",
    match: { name: "@ The Diner", city: "Lake Buena Vista" }, displayName: "@ The Diner",
    address: "Lake Buena Vista, FL", category: "Food",
    // Same brand roundup; no branch-specific filming claim.
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc1JISKOJwM/", creator: "josyinorlando", /* postedAt: "2026-09-03" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc4GPHqBG6H/", creator: "atthediner" }] },
  { key: "jw-marriott-tampa-water-street", placeId: "ChIJBwQpZK_FwogRsoz9WgSYnOk",
    match: { name: "JW Marriott Tampa Water Street", city: "Tampa" }, category: "Lodging",
    address: "Tampa, FL",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa", /* postedAt: "2026-09-04" — Tampa fall roundup */ }] },
  { key: "straz-center-tampa", placeId: "ChIJce6XFIjEwogRaNJA6ZKu31c",
    match: { name: "Straz Center", city: "Tampa" }, displayName: "Straz Center for the Performing Arts",
    address: "Tampa, FL", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa", /* postedAt: "2026-09-04" — Tampa fall roundup */ }] },
  { key: "raglan-road-disney-springs", placeId: "ChIJOcKapod_3YgR90H_S_UKiMA",
    match: { name: "Raglan Road Irish Pub", city: "Lake Buena Vista" }, displayName: "Raglan Road Irish Pub",
    address: "1640 E Buena Vista Dr, Lake Buena Vista, FL 32830", category: "Food",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/DeeNHH0xYbx/", creator: "briantreks" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcbOCOcm3qq/", creator: "raglanroadpub", /* postedAt: "2026-08-24" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DeQUPZfRerz/", creator: "paigepbryant", /* postedAt: "2026-10-08" — Halloween menu */ },
    ] },

  // ── Owner's fall Instagram batch (2026-09-02) — 26 reels decoded by the
  // parent via the owner's browser. First pass shipped the certain matches;
  // Rosallie Le French Cafe, Haraz House and All Fired Up needed a fresh
  // wf_inventory resolution this session could not run (no Google Places API
  // credentials in this sandbox). Second pass, same day: the parent resolved
  // them live on gowayfind.com and pinned the place_ids below, verified
  // against wf_places_cache's Details record where one was cached, and
  // independently address-cross-checked (the venue's own site, or Yelp/
  // OpenTable/wanderlog, or the US Census geocoder for coordinates) where the
  // cache held only photo references.
  { key: "you-do-the-dishes-tampa-palms", placeId: "ChIJIV9AOfbHwogR5SPjijvBLRM",
    match: { name: "You Do the Dishes", city: "Tampa" }, category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcwZw-WMYwt/", creator: "youdothedishesstudio", /* postedAt: "2026-08-31" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dcbfrz8x1Vx/", creator: "youdothedishesstudio", /* postedAt: "2026-08-08" */ }] },
  { key: "nueva-cantina-palm-harbor", placeId: "ChIJsWDK4QLzwogR0CgPI35zaX0",
    match: { name: "Nueva Cantina", city: "Palm Harbor" }, category: "Night out",
    // Same venue-account reel as the Tampa entry above — it covers all of
    // Nueva Cantina's Florida locations per its caption.
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcwmv51CK5T/", creator: "nuevacantina", /* postedAt: "2026-08-31" */ },
      // 2026-09-07 fall Instagram batch — second, independent creator on the
      // same venue.
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc6t-0bBDBy/", creator: "foodbytiana" }] },
  { key: "mangoni-italian-market-winter-garden", placeId: "ChIJRStTdYSD54gRhH5dTvKQLJI",
    match: { name: "MANGONI Italian Market Pizza", city: "Winter Garden" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfIAf5bxY0Z/", creator: "jessinthesuburbs" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dcw5cIGNi-a/", creator: "alex_pistorio", /* postedAt: "2026-09-01" */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DcyS5k4gVV5/", creator: "mangoniwg", /* postedAt: "2026-09-02" — Haunted Mangoni menu, Sept 5 */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdyKT3vAoX9/", creator: "neverboredinorlando", postedAt: "2026-09-27", seasons: ["halloween"] }] },
  { key: "perfect-press-coffee-tampa", placeId: "ChIJc9TZhGDAwogRRHZ5EzKtJIc",
    match: { name: "The Perfect Press Coffee Co.", city: "Tampa" },
    address: "4526 W Village Dr, Tampa, FL 33624", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcmGqrZsOaR/", creator: "perfectpresscoffeeco", /* postedAt: "2026-08-24" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3xGQTBSp4/", creator: "tampavida", /* postedAt: "2026-09-04" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfSfD1NCF60/", creator: "whenintampa" }] },
  { key: "breakfast-company-university-parkway", placeId: "ChIJU-JqYJo5w4gRTKYuKEM5uH0",
    match: { name: "The Breakfast Company", city: "Bradenton" },
    // One of FOUR Sarasota-area "The Breakfast Company" rows in wf_inventory
    // (ChIJs8W2IIlBw4gRG6sbw3bA5OM downtown Sarasota/411 N Orange Ave,
    // ChIJhfYOkRU7w4gRbgYxbOvh5ao north Bradenton, ChIJU-JqYJo5w4gRTKYuKEM5uH0
    // UTC/Cooper Creek Blvd, ChIJiVumzT5Bw4gR7mGqEL-DFQ0 Venice-area). Without
    // Google Places credentials this session, disambiguated by address instead
    // of a Details call: utcsarasota.com lists this location's address as
    // 8491 Cooper Creek Blvd Unit 107, Bradenton, FL 34201 — the Shoppes at
    // UTC, immediately off University Parkway at I-75 — and its lat/lng in
    // inventory (27.39087, -82.45427) is the only one of the four that sits
    // in that corridor. The reel's creator is the owner's spouse.
    address: "8491 Cooper Creek Blvd Unit 107, Bradenton, FL 34201", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcwuyx8p6Bo/", creator: "cindy.selects", /* postedAt: "2026-08-31" */ }] },
  { key: "universal-citywalk-orlando-dead-coconut-club", placeId: "ChIJEyMWSOd-54gR-QBrGagmCHw",
    match: { name: "Universal CityWalk Orlando", city: "Orlando" }, category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcg3_aRix46/", creator: "xandra.orlando", /* postedAt: "2026-08-30" — The Dead Coconut Club: Harvest */ }] },
  { key: "universal-studios-florida-hhn35", placeId: "ChIJdd8VlMN-54gRoaU0d_zYhfk",
    match: { name: "Universal Studios Florida", city: "Orlando" }, category: "Activities",
    // v8.96 (2026-09-02) — re-pointed. The id this entry carried,
    // ChIJ1d7qegB_54gRgM3OALxZy_M, is a wrong-entity wf_inventory row: status
    // EXCLUDED, 119 reviews. This id is the real park — OPERATIONAL,
    // 162,083 reviews — confirmed via Supabase before the swap.
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcnDTPduWYP/", creator: "beercutieandfoodie", /* postedAt: "2026-08-29" — Downtown Clowntown scare zone, HHN 35 */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcwG71-o9xA/", creator: "hallo.ween365days", /* postedAt: "2026-08-31" — Terrifier/ARTmas scare zone, HHN 35 */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dcjae_wqInK/", creator: "xandra.orlando", /* postedAt: "2026-08-28" — HHN 35 opening night */ }] },
  { key: "rosallie-le-french-cafe-winter-garden", placeId: "ChIJ15lqd26D54gR0zik2zNTX4o",
    match: { name: "Rosallie Le French Cafe", city: "Winter Garden" },
    address: "141 W Plant St, Winter Garden, FL 34787", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcwynTChrOL/", creator: "cheatdayorlando", /* postedAt: "2026-08-31" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcYfc0hBbp9/", creator: "rosallielefrenchcafe", /* postedAt: "2026-08-14" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dd9R9lItGd4/", creator: "magicalmaddieb" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc5_3I0R7Q1/", creator: "oliviashannonwolk" }] },
  { key: "haraz-coffee-house-wesley-chapel", placeId: "ChIJQVp535WxwogR42W828PdPRw",
    match: { name: "Haraz Coffee House", city: "Wesley Chapel" },
    address: "1722 Bruce B Downs Blvd, Wesley Chapel, FL 33544", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DctUcUexTXR/", creator: "mr.tampa.bay", /* postedAt: "2026-08-27" */ }] },
  { key: "all-fired-up-winter-park", placeId: "ChIJjapVvA9w54gRY4Tpi19HXhI",
    match: { name: "All Fired Up", city: "Winter Park" },
    // A brand-level collaboration post with @allfiredupfl about the
    // studio-wide Halloween pottery collection, not a single-location visit —
    // owner-approved to attach to both Florida studios.
    address: "229 W Fairbanks Ave, Winter Park, FL 32789", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcPT0D5Rwn6/", creator: "oliviashannonwolk", /* postedAt: "2026-08-19" */ }] },
  { key: "all-fired-up-waterford-lakes", placeId: "ChIJhbni_xFn54gR0p89LazzSD8",
    match: { name: "All Fired Up", city: "Orlando" },
    // Same brand-level Halloween-collection post as the Winter Park entry
    // above — owner-approved to attach to both studios.
    address: "709 N Alafaya Trail, Orlando, FL 32828", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcPT0D5Rwn6/", creator: "oliviashannonwolk", /* postedAt: "2026-08-19" */ }] },
  { key: "helena-modern-riviera-icon-park", placeId: "ChIJP1om-VJ-54gRAF-_k_y5cig",
    match: { name: "Helena Modern Riviera", city: "Orlando" },
    address: "8441 International Drive, Orlando, FL 32819", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcoNdFxBQEx/", creator: "helenamodernriviera", /* postedAt: "2026-08-30" — Sirens of Helena, opens Sept 5 */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcsBOu_tzsf/", creator: "cheatdayorlando", /* postedAt: "2026-09-01" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc18gHiB0hl/", creator: "miriaminspired" }] },

  // ── WO7 (2026-09-02) — "everything available everywhere" (owner). Curated
  // places from the owner's reels get a card wherever they physically are;
  // automated Google spend stays Florida-first (lib/spendGate.js is
  // unaffected — these placeIds were resolved by the parent on the live
  // product, not by a metered call from this session). Every place_id below
  // is written into wf_place_ids by scripts/data/owner-reels-2026-09-02.sql
  // (Universal Studios Hollywood excepted — already indexed). No
  // market/region field exists in this file's entry shape, so none is
  // invented here; geography is carried honestly in `match.city` and
  // `address` exactly as for every Florida entry above. Seasonal content is
  // marked the same way this file already marks it elsewhere — a trailing
  // comment naming the season, greppable as "— fall".
  { key: "tims-pumpkin-patch-marietta", placeId: "ChIJRyvATuoD2okRJNZ_PpKp6GY",
    match: { name: "Tim's Pumpkin Patch", city: "Marietta" }, category: "Activities",
    address: "2901 Rose Hill Rd, Marietta, NY 13110",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcqoYzrxq1E/", creator: "timspumpkinpatch", /* postedAt: "2026-08-30" — fall */ }] },
  { key: "harvest-moon-farm-orchard-north-salem", placeId: "ChIJt-i--GutwokRPyo0w5TWmfo",
    match: { name: "Harvest Moon Farm & Orchard", city: "North Salem" }, category: "Activities",
    address: "130 Hardscrabble Rd, North Salem, NY 10560",
    // @whats_in_westchester_ny's reel cites Fall Festival weekends Sept
    // 12-Nov 1, 2026 from the venue's OWN post — a real date range, not
    // invented here, but this file carries no event/date fields (that is
    // lib/creatorEvents.js's job, and this venue is 1,100+ miles outside
    // Wayfind's Florida geo guard, so it does not belong there either).
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DclgocQuTVU/", creator: "harvestmoonorchard", /* postedAt: "2026-08-25" — fall */ },
      { platform: "instagram", url: "https://www.instagram.com/p/DcwZgXToAQB/", creator: "harvestmoonorchard", /* postedAt: "2026-09-01" — fall */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcZbvE0KdKp/", creator: "harvestmoonorchard", /* postedAt: "2026-08-14" — fall */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DctV5mhulUa/", creator: "harvestmoonorchard", /* postedAt: "2026-08-28" — fall */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcoJHBPqXJ2/", creator: "whats_in_westchester_ny", /* postedAt: "2026-08-31" — fall, Fall Festival weekends Sept 12-Nov 1 2026 per the venue's own post */ }] },
  { key: "brother-brunos-pizza-wayne", placeId: "ChIJkSQPf539wokRMWt15Ub6os4",
    match: { name: "Brother Bruno's Pizza", city: "Wayne" }, category: "Food",
    address: "200 Hamburg Tpke, Wayne, NJ 07470",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Daiaveutk6Z/", creator: "_queen.sav_", /* postedAt: "2026-07-19" */ }] },
  { key: "cake-your-way-vaughan", placeId: "ChIJd8uvoLE6K4gRwluO461TMro",
    match: { name: "Cake Your Way", city: "Vaughan" }, category: "Food",
    address: "7007 Islington Ave Unit 10, Vaughan, ON L4L 4T5, Canada",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Da8Yak0Tfrb/", creator: "cakeyourway", /* postedAt: "2026-07-14" */ }] },
  { key: "bates-farm-croft", placeId: "ChIJ08paSdYAe0gR2ACKWXW3m6w",
    match: { name: "Bates Farm", city: "Warrington" }, category: "Activities",
    address: "Warrington Rd, Risley, Croft, Warrington WA3 6BN, UK",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcrNp2ys7Yl/", creator: "bates_farm", /* postedAt: "2026-08-29" — fall, pumpkin patch Sept 26-27 + October weekends, pre-booking required */ }] },
  { key: "ryan-bros-coffee-city-heights", placeId: "ChIJmR_bwGZV2YAR13jvyWxggPA",
    match: { name: "Ryan Bros Coffee", city: "San Diego" }, category: "Food",
    address: "4465 University Ave, San Diego, CA 92105",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcxaafKMX9w/", creator: "ryanbros.cityheights", /* postedAt: "2026-08-30" — fall, espresso flight Sept 1-Halloween, until 2pm, dine-in */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/DcvuNB0sK_k/", creator: "ryanbros.cityheights", /* postedAt: "2026-08-27" — fall */ }] },
  { key: "blackhawk-hardware-charlotte", placeId: "ChIJ31zKXVOeVogRYKJb06G_c7o",
    match: { name: "Blackhawk Hardware and Garden Center", city: "Charlotte" }, category: "Shopping",
    // "family owned since 1977" checked against the store's own site
    // (blackhawkhardware.com/press-release-coolest-hardware-s/: "family
    // owned and operated in the Park Road Shopping Center since 1977")
    // before use, per the coordinator's flag.
    address: "4225 Park Rd, Charlotte, NC 28209",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcgUQFTAWHM/", creator: "blackhawkhardware", /* postedAt: "2026-08-28" — fall, Halloween decor collection */ }] },
  { key: "splash-art-liverpool", placeId: "ChIJGbN0dcIhe0gRUXJQlOlTlew",
    match: { name: "Splash Art", city: "Liverpool" }, category: "Activities",
    address: "78 Duke St, Liverpool L1 5AA, UK",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcRgcd7x4gd/", creator: "splashartuk", /* postedAt: "2026-08-26" */ }] },
  { key: "horror-vibes-coffee-north-hollywood", placeId: "ChIJ6REWkQ2VwoARTSEKn3Yu6eM",
    match: { name: "Horror Vibes Coffee", city: "North Hollywood" }, category: "Food",
    address: "5251 Lankershim Blvd, North Hollywood, CA 91601",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcmtOFDz-rk/", creator: "horrorvibescoffee", /* postedAt: "2026-08-27" — fall */ }] },
  { key: "con-azucar-cafe-sylmar", placeId: "ChIJ8UcgMK6PwoARgStBn3cH5n4",
    match: { name: "Con Azucar Cafe", city: "Sylmar" }, category: "Food",
    // The @conazucarcafe pumpkin-conchas reel (DcOjbP4OBK3) is a brand-level
    // post across a multi-location chain and is deliberately NOT attached
    // here — held, per the coordinator, since it does not identify this
    // location specifically.
    address: "13739 Foothill Blvd, Sylmar, CA 91342",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcccFq5skNk/", creator: "conazucarcafelosangeles", /* postedAt: "2026-08-25" */ }] },
  { key: "universal-studios-hollywood-hhn", placeId: "ChIJzzgyJU--woARcZqceSdQ3dM",
    match: { name: "Universal Studios Hollywood", city: "Universal City" }, category: "Activities",
    address: "100 Universal City Plaza, Universal City, CA 91608",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcWlM6Ao6qO/", creator: "hallo.ween365days", /* postedAt: "2026-08-30" — fall, Clown Cafe, HHN Hollywood */ }] },
  { key: "disneyland-park-anaheim", placeId: "ChIJa147K9HX3IAR-lwiGIQv9i4",
    match: { name: "Disneyland Park", city: "Anaheim" }, category: "Activities",
    address: "1313 Disneyland Dr, Anaheim, CA 92802",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DboJBJbpWmZ/", creator: "halloweendiet", /* postedAt: "2026-08-15" — fall */ }] },
  { key: "georgetown-drive-in", placeId: "ChIJYWbd5bFBaYgRO9b4WSc6ET8",
    match: { name: "Georgetown Drive-In", city: "Georgetown" }, category: "Activities",
    address: "8200 IN-64, Georgetown, IN 47122",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcWmLXlpA4j/", creator: "anoctobersunday", /* postedAt: "2026-08-29" — fall, Slasher Fest, 35mm */ },
      // 2026-09-07 fall Instagram batch — second, independent creator on the
      // same venue.
      { platform: "instagram", url: "https://www.instagram.com/reel/DcQ7BVoRIth/", creator: "kalenawhite" }] },
  { key: "the-bagel-nook-freehold", placeId: "ChIJqwhQSDXTw4kRpobLnZNWJdI",
    match: { name: "The Bagel Nook", city: "Freehold" }, category: "Food",
    // "All locations" per the reel's own caption — a multi-location brand;
    // attached to this flagship (Freehold) location per the coordinator.
    address: "4345 US-9, Freehold, NJ 07728",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcvugMVuslg/", creator: "the_bagel_nook", /* postedAt: "2026-08-31" — fall, pumpkin bagels */ }] },

  // ═══════════════════════════════════════════════════════════════════════════
  // 2026-09-07 — a second fall Instagram batch, rebuilt fresh (not replayed
  // from a stale branch). Two entries above (nueva-cantina-palm-harbor,
  // georgetown-drive-in) already existed on main and got a second, independent
  // creator appended to their `videos` array rather than a duplicate stub.
  // wf_inventory placeIds bound where the place already existed; the rest match
  // by name+city (Google Places discovery unavailable this session).
  // ═══════════════════════════════════════════════════════════════════════════
  { key: "good-fortune-st-pete", placeId: "ChIJ6dc1V8nhwogRILD0R9alDWM",
    match: { name: "Good Fortune", city: "St. Petersburg" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc6M8rFOU2k/", creator: "thingstodotampabay" }] },
  { key: "corazon-by-baires-orlando", placeId: "ChIJk2lxnh5_54gR4KAHboQfZgI",
    match: { name: "Corazon by Baires", city: "Orlando" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc7Uc9rN2Pp/", creator: "thefloridaplayground" }] },
  { key: "seaworld-orlando-spooktacular", placeId: "ChIJfyPWjCh-54gR1SvWozmef5k",
    match: { name: "SeaWorld Orlando", city: "Orlando" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc7bcsIND2O/", creator: "cheatdayorlando" }] },
  { key: "villatel-resort-orlando", placeId: "ChIJsQagnL9_54gRBssKAR3j6S8",
    match: { name: "Villatel Resort Orlando", city: "Orlando" }, category: "Stays",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcMBgNBzTuU/", creator: "theghoulishmortal" }] },
  // Not in wf_inventory — no placeId, Google Places discovery down this
  // session. Matched by name + city; address recorded for a future
  // placeId resolution pass.
  { key: "jacks-pumpkin-popup-chicago", match: { name: "Jack's Pumpkin Pop-Up", city: "Chicago" },
    address: "1265 W Le Moyne St, Chicago, IL 60642", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcw78sENKxu/", creator: "jackspumpkinpopup" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdAPsV2DI28/", creator: "jackspumpkinpopup" }] },
  { key: "adventure-park-sandy-spring", match: { name: "The Adventure Park at Sandy Spring", city: "Sandy Spring" },
    address: "16701 Norwood Rd, Sandy Spring, MD 20860", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Db9HHHbT-OX/", creator: "adventureparkmd" }] },
  { key: "halloweenville-warrington", match: { name: "Halloweenville", city: "Warrington" },
    address: "Partridge Lakes, Glaziers Lane, Culcheth, Warrington WA3 4AQ", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc8OFmWMJJS/", creator: "halloweenvilleuk" }] },
  { key: "buffalo-phils-wisconsin-dells", match: { name: "Buffalo Phil's", city: "Wisconsin Dells" },
    address: "150 Gasser Rd, Wisconsin Dells, WI 53965", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcyq8WvTRXC/", creator: "whatrvdoing" }] },
  { key: "coffinated-coffee-la-puente", match: { name: "Coffinated Coffee", city: "La Puente" },
    address: "1627 N Hacienda Blvd, La Puente, CA 91744", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DctVqtUzPNP/", creator: "melissagasia" }] },
  // Remaining reviewed associations from the 2026-09-10 owner intake. Rows
  // without a placeId use the established name+city resolver; no identifier or
  // location is inferred. Seasonal posts remain native links, not date sources.
  { key: "wekiva-island-longwood", match: { name: 'Wekiva Island', city: 'Longwood' },
    address: '1014 Miami Springs Drive, Longwood, FL 32779', category: 'Halloween',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdEpGiVgq9r/", creator: "wekivaisland" }] },
  { key: "taza-cafe-fort-myers", placeId: "ChIJ67hmTotB24gRqyZaJDviGIE", match: { name: 'Taza Cafe Fort Myers', city: 'Fort Myers' },
    address: '4458 Cleveland Avenue, Fort Myers, FL 33901', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De8D7NhtMqk/", creator: "neverboredinorlando" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdFAiJevTcn/", creator: "tazacafefm" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdWaPlYRsTd/", creator: "sunnycoastblog" }] },
  { key: "wolfes-produce-riverview", match: { name: "Wolfe's Produce", city: 'Riverview' }, displayName: "Growing Memories at Wolfe's Produce",
    address: '6005 US Highway 301 S, Riverview, FL 33578', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcvnLAkBIyJ/", creator: "toddlerfriendlytampabay" }] },
  { key: "mi-cafecito-tampa", match: { name: 'Mi Cafecito', city: 'Tampa' },
    address: '2202 W Platt Street, Tampa, FL 33606', category: 'Coffee',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc57I18xTbz/", creator: "whenintampa" }] },
  { key: "roosters-cigars-coffee-tampa", placeId: "ChIJzzp4zxPDwogRuP2urL4IRTc",
    match: { name: 'Roosters Cigars & Coffee', city: 'Tampa' },
    address: '3103 N Howard Avenue, Tampa, FL 33607', category: 'Coffee',
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3Vjs7hCYo/", creator: "toddlerfriendlytampabay" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DeRYw2uRipy/", creator: "whenintampa" },
    ] },
  { key: "cleveland-metroparks-zoo", match: { name: 'Cleveland Metroparks Zoo', city: 'Cleveland' },
    address: 'Cleveland, OH', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdBmAipNq-h/", creator: "clewithkids" }] },
  { key: "double-six-cafe-tampa", match: { name: 'Double Six Cafe', city: 'Tampa' },
    address: '815 E 7th Avenue, Tampa, FL 33602', category: 'Coffee',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3xGQTBSp4/", creator: "tampavida" }] },
  { key: "craftsman-row-saloon-philadelphia", match: { name: 'Craftsman Row Saloon', city: 'Philadelphia' },
    address: 'Philadelphia, PA', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdEQo4bvl2z/", creator: "koryaversa" }] },
  { key: "frankenstein-bier-keller-edinburgh", match: { name: 'Frankenstein & Bier Keller', city: 'Edinburgh' },
    address: 'Old Town, Edinburgh, Scotland', category: 'Night out',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Db1EZROASQF/", creator: "travel_worth_telling" }] },
  { key: "pintos-farm-miami", match: { name: "Pinto's Farm", city: 'Miami' },
    address: '14890 SW 216 Street, Miami, FL 33170', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdAH96yx1xa/", creator: "pintosfarm" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel" }] },
  { key: "little-leopard-coffee-tottington", match: { name: 'The Little Leopard Coffee', city: 'Tottington' },
    address: 'South Royd Street, Tottington, Bury, BL8 3LY, United Kingdom', category: 'Coffee',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/Dc5nkpsMH9_/", creator: "thelittleleopardcoffee" }] },
  { key: "maymont-richmond", match: { name: 'Maymont', city: 'Richmond' },
    address: '2201 Shields Lake Dr, Richmond, VA 23220', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcwn-ivKvst/", creator: "maymont_rva" }] },
  { key: "filoli-woodside", match: { name: 'Filoli', city: 'Woodside' },
    address: '86 Cañada Rd, Woodside, CA 94062', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcNMoDCJnyn/", creator: "marin_mommies" }] },
  { key: "bottoms-up-coffee-columbus", match: { name: 'Bottoms Up Coffee', city: 'Columbus' },
    address: 'Columbus, OH', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc6LAYQvpOt/", creator: "wanderlusttravelcouple" }] },
  { key: "kulturas-pasadena", match: { name: 'Kulturas Latin Kitchen & Cantina', city: 'Pasadena' },
    address: '187 N Sierra Madre Blvd, Pasadena, CA 91107', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcy54DOCLJP/", creator: "kulturas.pasadena" }] },
  { key: "at-the-diner-dr-phillips", match: { name: '@ The Diner Dr. Phillips', city: 'Orlando' },
    address: 'Dr. Phillips, Orlando, FL', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc1JISKOJwM/", creator: "josyinorlando" }] },
  { key: "tinez-farms-miami", match: { name: 'Tinez Farms', city: 'Miami' },
    address: '16405 SW 177th Avenue, Miami, FL 33187', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel" }] },
  { key: "the-berry-farm-miami", match: { name: 'The Berry Farm', city: 'Miami' },
    address: '13720 SW 216th Street, Miami, FL 33170', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel" }] },
  { key: "flamingo-road-nursery-davie", match: { name: 'Flamingo Road Nursery', city: 'Davie' },
    address: '1655 S Flamingo Road, Davie, FL 33325', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel" }] },
  { key: "bedners-farm-boynton-beach", match: { name: "Bedner's Farm Fresh Market", city: 'Boynton Beach' },
    address: '10066 Lee Road, Boynton Beach, FL 33473', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3WlMLx2iv/", creator: "fashion.eat.travel" }] },
  { key: "yesteryear-farm-wilsonville", match: { name: 'Yesteryear Farm', city: 'Wilsonville' },
    address: 'Wilsonville, OR', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc2Ha9liyr4/", creator: "mrs.motivateyofitness" }] },
  // These roundup subjects are named as featured brands or venues. They use
  // name+city previews because no exact provider identity was verified here.
  // The post is a seasonal roundup, not proof that the creator visited a branch.
  { key: "urban-kai-tampa-bay-roundup", match: { name: "Urban Kai", city: "Tampa Bay" }, displayName: "Urban Kai", displayCity: "Tampa Bay",
    category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" }] },
  { key: "jekyll-hyde-park-tampa", match: { name: "Jekyll Hyde Park", city: "Tampa" },
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" }] },
  { key: "kerbys-nursery-seffner", match: { name: "Kerby's Nursery", city: "Seffner" },
    category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" }] },
  { key: "florida-avenue-brewing-tampa-bay", match: { name: "Florida Avenue Brewing Co.", city: "Tampa Bay" }, displayName: "Florida Avenue Brewing Co.", displayCity: "Tampa Bay",
    category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc3asu4uUOI/", creator: "influencetampa" }] },
  // Dead Coconut Club is Red Coconut Club's seasonal overlay, not another venue.
  { key: "dead-coconut-club-citywalk-orlando", placeId: "ChIJwZ_GK-d-54gRm5Ahg7PZYeY", match: { name: "Red Coconut Club", city: "Orlando" },
    address: "6000 Universal Boulevard, Orlando, FL 32819", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De7JDTcpp0-/", creator: "amandrewww" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc19fW8hFX4/", creator: "somehowimeverywhere" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdKRIpttTiK/", creator: "magicalmaddieb" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DflMvxbOUj2/", creator: "adventureswithdani13", seasons: ["christmas"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dfu4j3ij0V5/", creator: "walruscarpkirk" }] },
  { key: "santas-christmas-tree-forest-eustis", match: { name: "Santa's Christmas Tree Forest", city: 'Eustis' },
    address: '35317 Huff Road, Eustis, FL 32736', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcmJDFWNQcU/", creator: "santasfarm" }] },
  { key: "blackcraft-coffee-los-angeles", match: { name: 'Blackcraft Coffee', city: 'Los Angeles' },
    address: '457 N Fairfax Ave, Los Angeles, CA 90036', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc2DrP1vCT4/", creator: "blackcraft" }] },
  { key: "lumleys-farm-plant-city", match: { name: "Lumley's Farm", city: 'Plant City' },
    address: '4810 James L Redman Parkway, Plant City, FL 33567', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc1tftaJCal/", creator: "lumleysfarm" }] },
  { key: "valas-pumpkin-patch-gretna", match: { name: "Vala's Pumpkin Patch", city: 'Gretna' },
    address: '12102 S 180th St, Gretna, NE 68028', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcy2QiqvUjb/", creator: "midwesttravelmama" }] },
  { key: "linvilla-orchards-cafe-media", match: { name: 'Linvilla Cafe', city: 'Media' },
    address: '137 West Knowlton Road, Media, PA 19063', category: 'Food',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DbgKsnLuFoh/", creator: "linvillaorchards" }] },
  { key: "lemos-farm-half-moon-bay", match: { name: 'Lemos Farm', city: 'Half Moon Bay' },
    address: '12320 San Mateo Road, Half Moon Bay, CA 94019', category: 'Farm',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Db9L1uGSkGx/", creator: "lemosfarmhmb" }] },
  { key: "van-cortlandt-manor-croton", match: { name: 'Van Cortlandt Manor', city: 'Croton-on-Hudson' },
    address: '525 S Riverside Ave, Croton-on-Hudson, NY 10520', category: 'Activities',
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcvnnXMxjQL/", creator: "table4onesocially" }] },
  // Owner-requested intake, 2026-10-08. Reel inspected in the visible
  // Instagram browser (Visit St. Pete/Clearwater on Relics & Lore, the
  // Cody Meacham haunted exhibit inside FloridaRAMA). placeId is the live
  // wf_inventory row; address matches the venue's own event pages.
  { key: "floridarama-st-petersburg", placeId: "ChIJs9YbCILjwogRLrEPeOStU7o",
    match: { name: "FloridaRAMA", city: "St. Petersburg" },
    address: "2606 Fairfield Ave S, St. Petersburg, FL 33712", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DePpO9LKn9E/", creator: "visitspc" }] },
  // Owner-requested Instagram intake, 2026-10-09 (12 reels). Each caption and
  // venue tag read in the owner's signed-in Instagram browser; each venue
  // opened on its own Google Maps listing for name, address and the listing's
  // own id (free browser read, no paid lookup). Roosters (above) and Raglan
  // Road (above) gained a second video on their existing entries. See
  // docs/curation/instagram-2026-10-09.md.
  { key: "american-victory-ship-tampa", placeId: "ChIJnf4V7fDEwogRSLy2fzGSEvE",
    match: { name: "American Victory Ship", city: "Tampa" }, displayName: "American Victory Ship & Museum",
    address: "705 Channelside Dr, Tampa, FL 33602", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DePfI-oNYs-/", creator: "cailincoastal", /* postedAt: "2026-10-08" — UNDead in the Water */ }] },
  { key: "zymarium-meadery-orlando", placeId: "ChIJOZ6tqU5754gRmHz-pzzl33s",
    match: { name: "Zymarium Meadery", city: "Orlando" },
    address: "1121 N Mills Ave, Orlando, FL 32803", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeNREzjBf1V/", creator: "happyhourevan", /* postedAt: "2026-10-07" — Dark Ritual pop-up */ }] },
  { key: "space-220-epcot-orlando", placeId: "ChIJCWkQaQ9_3YgRrPmTayzd6SE",
    match: { name: "Space 220", city: "Orlando" }, displayName: "Space 220 Restaurant",
    address: "1382 Avenue of the Stars, Orlando, FL 32836", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdlyvQwRh-X/", creator: "herewithsuha", /* postedAt: "2026-09-21" */ }] },
  { key: "strandhill-public-tampa-heights", placeId: "ChIJUVX3MWXEwogRMmHunvjE6xY",
    match: { name: "Strandhill Public", city: "Tampa" }, displayName: "Strandhill Public (Tampa Heights)",
    address: "309 W Palm Ave, Tampa, FL 33602", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DePeTZRuYDC/", creator: "strandhillpublictampa", /* postedAt: "2026-10-08" — venue's own account, Halloween pop-up */ }] },
  { key: "st-pete-pier-st-petersburg", placeId: "ChIJX-E766nhwogR8u_Re6nJTyk",
    match: { name: "St. Pete Pier", city: "St. Petersburg" },
    address: "600 2nd Ave NE, St. Petersburg, FL 33701", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeNdCoXho-Q/", creator: "tampabayisawesome", /* postedAt: "2026-10-06" — pier pumpkin patch */ }] },
  { key: "giancarlos-tampa", placeId: "ChIJGSNNSQDDwogRlqbKZkvMt8o",
    match: { name: "Giancarlo's", city: "Tampa" }, displayName: "Giancarlo's (Sidebar at G's)",
    address: "1532 W North B St, Tampa, FL 33606", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeQLB2aAbqY/", creator: "sidebaratgs", /* postedAt: "2026-10-08" — the bar inside Giancarlo's, own account */ }] },
  { key: "jojos-shake-bar-orlando", placeId: "ChIJE8ib-7x_54gR3rj5fZw1BKM",
    match: { name: "JoJo's Shake Bar", city: "Orlando" }, displayName: "JoJo's Shake Bar - Orlando",
    address: "9101 International Dr #1208, Orlando, FL 32819", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeMldAhRk3h/", creator: "faraheatss", /* postedAt: "2026-10-07" — pumpkin patch */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/Deb5hN4gKH-/", creator: "neverboredinorlando", postedAt: "2026-10-13", seasons: ["halloween"] },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfevHbmgqwl/", creator: "neverboredinorlando", postedAt: "2026-11-08", seasons: ["christmas"] }] },
  { key: "wells-hollow-creamery-shelton", placeId: "ChIJrZohIJMK6IkRjDYtfS6WREg",
    match: { name: "Wells Hollow Creamery", city: "Shelton" },
    address: "5 Beard Sawmill Rd, Shelton, CT 06484", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeDO3lxivN-/", creator: "thesummerweenclub", /* postedAt: "2026-10-03" — night corn maze */ }] },
  { key: "a-petrified-forest-altamonte-springs", placeId: "ChIJaRU86ORx54gRK3zyCcF94hw",
    match: { name: "A Petrified Forest", city: "Altamonte Springs" }, displayName: "A Petrified Forest Scare Trail",
    address: "1360 E Altamonte Dr, Altamonte Springs, FL 32701", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeNKb2oMiGn/", creator: "paigepbryant", /* postedAt: "2026-10-07" */ }] },
  { key: "v-modern-italian-tampa", placeId: "ChIJZx685RbDwogRMUoUeorzjiw",
    match: { name: "V Modern Italian", city: "Tampa" },
    address: "1701 W North A St, Tampa, FL 33606", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DePo5O7ogQj/", creator: "tastetravelunravel", /* postedAt: "2026-10-08" */ },
      // Owner intake 2026-11-02 (docs/curation/owner-twelve-reels-2026-11-02.json).
      { platform: "instagram", url: "https://www.instagram.com/reel/DfDnBs7RjHs/", creator: "yourtampabestie" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfIVNVWvO9L/", creator: "tampadatespots" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfP-Cc2A9u8/", creator: "v_modernitalian_usa" }] },
  // Owner-requested Florida coffee intake, 2026-10-10. Native posts were
  // inspected on public Instagram browser pages; exact inventory identities verified.
  // Seasonal content describes the post, not a promise of current availability.
  // See docs/curation/instagram-2026-10-10.md.
  { key: "spookeasy-lounge-tampa", placeId: "ChIJ7QVjUK_FwogRaTLY8uxOico",
    match: { name: "SpookEasy Lounge", city: "Tampa" },
    address: "1909 N 15th St, Tampa, FL 33605", category: "Coffee",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Db1FgU9KKfj/", creator: "simply.rachelleigh" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DfBTb96CFZQ/", creator: "cindy.selects" }] },
  { key: "calypso-coffee-bar-apopka", placeId: "ChIJ02QeVQF154gRkZlyxSZYgdk",
    match: { name: "Calypso Coffee Bar", city: "Apopka" },
    address: "1466 Rock Springs Rd, Apopka, FL", category: "Coffee",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc_ZWJNx-RL/", creator: "cheatdayorlando" },
      { platform: "instagram", url: "https://www.instagram.com/p/DdPRE7LAkUc/", creator: "peckish.traveler" },
    ] },
  { key: "btw-crafted-concoctions-tavares", placeId: "ChIJK8XimDu954gRDL72avt1fZE",
    match: { name: "BTW", city: "Tavares" }, displayName: "BTW's Crafted Concoctions",
    address: "115 E Main St, Tavares, FL 32778", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdfaBH4xSbL/", creator: "helloangelinasworld" }] },
  { key: "st-augustine-coffee-house", placeId: "ChIJhWCYaL4n5IgRhwgdf5lIGbc",
    match: { name: "St Augustine Coffee House", city: "St. Augustine" },
    address: "6 Saint George St, Suite 107, St. Augustine, FL", category: "Coffee",
    videos: [
      { platform: "instagram", url: "https://www.instagram.com/reel/Dd9ZVsRSApI/", creator: "staugcoffeehouse" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DeQHe46Nutb/", creator: "haileycoffey" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Df07nX-qaUZ/", creator: "nadiareviews904", seasons: ["christmas"] },
    ] },
  { key: "the-fox-mercantile-bradenton", placeId: "ChIJfzpM43oRw4gR6ifHWRbjp9E",
    match: { name: "The Fox Mercantile", city: "Bradenton" },
    address: "12304 Cortez Rd W, Bradenton, FL 34210", category: "Coffee",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeRhsnyPp4A/", creator: "thefoxmercantile" }] },
  // Owner-requested follow-up, 2026-10-13. Native source and exact existing
  // inventory identities verified; seasonal copy describes the source post.
  // FrightFest is a static flyer, not footage or evidence of a creator visit.
  // See docs/curation/instagram-2026-10-13.md.
  { key: "sarasota-fairgrounds-sarasota", placeId: "ChIJPWsUhY9Aw4gRoltOtGa3nPM",
    match: { name: "Sarasota Fairgrounds", city: "Sarasota" },
    address: "3000 Ringling Blvd, Sarasota, FL 34237", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DeZO5ntRRM9/", creator: "sarasota_lifebynay" }] },
  { key: "permanent-vacation-maitland", placeId: "ChIJsTUqwm5x54gRrbDWFjwv8TM",
    match: { name: "Permanent Vacation", city: "Maitland" },
    address: "106 Lake Ave, Maitland, FL 32751", category: "Night out",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdHjBG-CfcV/", creator: "sunshinestateselling" }] },
  { key: "showcase-of-citrus-clermont", placeId: "ChIJW5C20gaI54gRZuH_-8hPQy8",
    match: { name: "Showcase of Citrus", city: "Clermont" },
    address: "15051 Frank Jarrell Rd, Clermont, FL 34714", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdJ2qn3Riw7/", creator: "oliviashannonwolk" }] },
  { key: "cherry-smash-coral-springs", placeId: "ChIJXWVI-Nca2YgRJxmxjtOPI3U",
    match: { name: "Cherry Smash", city: "Coral Springs" },
    address: "8000 Wiles Rd, Coral Springs, FL 33067", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcFJ6i9sJBe/", creator: "doseofsunshinefl" },
      { platform: "instagram", url: "https://www.instagram.com/p/Dc_wbrxy7dr/", creator: "cherrysmashfl" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc1zpeROuEE/", creator: "aquiestamama" }] },
  { key: "cordova-inn-st-petersburg", placeId: "ChIJxzf0Op3hwogRjW4p7ZQeClE",
    match: { name: "Cordova Inn", city: "St. Petersburg" }, displayName: "The Cordova Inn",
    address: "253 2nd Ave N, St. Petersburg, FL 33701", category: "Stays",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dc50nKNB9pJ/", creator: "tampabayisawesome" }] },
  // Five native posts recovered from the curation backlog, 2026-10-13. The
  // exact inventory ID is Siesta Key Beach, not a review-held/excluded twin.
  { key: "siesta-beach-sarasota", placeId: "ChIJh8tXh-FBw4gR9kFzfZN_g60",
    match: { name: "Siesta Beach", city: "Sarasota" },
    address: "948 Beach Rd, Sarasota, FL 34242", category: "Activities",
    videos: [
      { platform: "tiktok", url: "https://www.tiktok.com/@thingstodotampabay/video/7279084084511411502", creator: "thingstodotampabay" },
      { platform: "tiktok", url: "https://www.tiktok.com/@sarasotajenn/video/7513895727760756010", creator: "sarasotajenn" },
      { platform: "tiktok", url: "https://www.tiktok.com/@paolamorenou_/video/7482954036593921311", creator: "paolamorenou_" },
      { platform: "tiktok", url: "https://www.tiktok.com/@danaystojeiro/video/7510353154588937514", creator: "danaystojeiro" },
      { platform: "tiktok", url: "https://www.tiktok.com/@thingstodo.florida/video/7325114575869807915", creator: "thingstodo.florida" },
    ] },
  // DFB source explicitly names the Disney Springs branch; the East End
  // same-name inventory ID must never inherit this post.
  { key: "gideons-bakehouse-disney-springs", placeId: "ChIJPd6UAfJ_3YgRP-V0GS5jS8I",
    match: { name: "Gideon's Bakehouse", city: "Lake Buena Vista" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DZATY0ZkaR5/", creator: "disneyfoodblog" }] },
  // Exact shared Cake Bake listing: restaurant news and bakery video retain
  // separate source context, without inventing two venue identities.
  { key: "cake-bake-shop-boardwalk", placeId: "ChIJUcSOQap_3YgRzKLq5rYIdYI",
    match: { name: "The Cake Bake Shop", city: "Lake Buena Vista" }, displayName: "The Cake Bake Shop by Gwendolyn Rogers",
    address: "2101 Epcot Resorts Blvd, Lake Buena Vista, FL 32830", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DeSRAJ1EhW2/", creator: "disneyfoodblog" },
      { platform: "instagram", url: "https://www.instagram.com/p/DcYoVW-GwHR/", creator: "disneyfoodblog" }] },
  { key: "caseys-corner-magic-kingdom", placeId: "ChIJbSWVVp-A54gR-1T7NyCXHgM",
    match: { name: "Casey's Corner", city: "Lake Buena Vista" },
    address: "1180 Seven Seas Drive, Lake Buena Vista, FL 32830", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcbQ6EKkTda/", creator: "disneyfoodblog" }] },
  { key: "olivias-cafe-old-key-west", placeId: "ChIJAcphlZd_3YgRVnw4XgEUJoY",
    match: { name: "Olivia's Cafe", city: "Lake Buena Vista" },
    address: "1510 N Cove Rd, Lake Buena Vista, FL 32830", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DcWvff6AdDh/", creator: "disneyfoodblog" }] },
  // A static five-attraction roundup names these parent venues. Captions say
  // roundup/context, never a filmed visit or proof of current seasonal dates.
  { key: "jungle-island-miami", placeId: "ChIJkWXRuBC02YgRripCIoUAN9g",
    match: { name: "Jungle Island", city: "Miami" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DdE9KVAlB5y/", creator: "yanetfins" }] },
  { key: "tropical-park-miami", placeId: "ChIJcxJRMYe42YgRDSlj6Z_CDxk",
    match: { name: "Tropical Park", city: "Miami" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DdE9KVAlB5y/", creator: "yanetfins" }] },
  { key: "xtreme-action-park-fort-lauderdale", placeId: "ChIJhdEC7MUD2YgRWqeIwaYujc4",
    match: { name: "Xtreme Action Park", city: "Fort Lauderdale" }, category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DdE9KVAlB5y/", creator: "yanetfins" }] },
  { key: "south-florida-fair-west-palm-beach", placeId: "ChIJgYp-DDIv2YgRH8hrgA3I3pI",
    match: { name: "South Florida Fair", city: "West Palm Beach" },
    address: "9067 Southern Blvd, West Palm Beach, FL 33411", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DdE9KVAlB5y/", creator: "yanetfins" }] },
  { key: "miami-dade-fair-exposition-miami", placeId: "ChIJqwCnDja_2YgR0fQINSRA2MM",
    match: { name: "Miami-Dade County Fair", city: "Miami" }, displayName: "Miami-Dade County Fair & Exposition, Inc.",
    address: "10901 SW 24th St, Miami, FL 33165", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/DdE9KVAlB5y/", creator: "yanetfins" }] },
  // Reviewed district identity; its inventory review flag is category
  // provenance, not a rejected venue. Do not alter that stored review state.
  { key: "siesta-key-village", placeId: "ChIJK1nJH9xrw4gRIr9IhuzYVQI",
    match: { name: "Siesta Key Village", city: "Sarasota" }, category: "Shopping",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@thingstodotampabay/video/7258302768811773230", creator: "thingstodotampabay" }] },
  // Owner seven-link intake, 2026-10-28. Exact native-source evidence and
  // two unresolved identities: docs/curation/owner-seven-instagram-2026-10-28.json.
  // District roundup mentions remain district context, never invented visits.
  { key: "treasure-island-beach", placeId: "ChIJOxaHOSX9wogRT6_58s6LWOY",
    match: { name: "Treasure Island Beach", city: "Treasure Island" },
    address: "10451 Gulf Blvd, Treasure Island, FL 33706", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfAakBaSwNM/", creator: "techtravelrentals" }] },
  { key: "guanabanas-jupiter", placeId: "ChIJ1T2OiMEp34gRcRQOutyc6j8",
    match: { name: "Guanabanas Restaurant", city: "Jupiter" },
    address: "960 N Hwy A1A, Jupiter, FL 33477", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DerkEdKunSV/", creator: "thingstodo.florida" }] },
  { key: "ever-after-farms-upick-flowers-seffner", placeId: "ChIJRZdWPwrLwogR6JIH5BpCvBQ",
    match: { name: "Ever After Farms U-Pick Flowers", city: "Seffner" },
    address: "2311 Indian Hollow Trail, Seffner, FL 33584", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/De2LAF8gcjT/", creator: "everafterfarmsflowers" }] },
  { key: "the-field-irish-pub-fort-lauderdale", placeId: "ChIJMTpK3B-q2YgRsI58IHDJFHo",
    match: { name: "The Field Irish Pub & Eatery", city: "Fort Lauderdale" },
    address: "3281 Griffin Rd, Fort Lauderdale, FL 33312", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DemzosJpwBp/", creator: "valeriajubes" }] },
  { key: "coquina-beach-bradenton-beach", placeId: "ChIJ5eLMVXE9w4gR15l0tMZGkMY",
    match: { name: "Coquina Beach", city: "Bradenton Beach" },
    address: "Gulf Dr S, Bradenton Beach, FL 34217", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCyaewu1qa/", creator: "thingstodo.florida" }] },
  { key: "bradenton-beach-destination", placeId: "ChIJpwaVMUgRw4gRSQam3Aqq6d0",
    match: { name: "Bradenton Beach", city: "Bradenton Beach" },
    address: "Bradenton Beach, FL", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCyaewu1qa/", creator: "thingstodo.florida" }] },
  { key: "holmes-beach-destination", placeId: "ChIJaWeoBbURw4gRDYfwKuwOVW0",
    match: { name: "Holmes Beach", city: "Holmes Beach" },
    address: "Holmes Beach, FL 34217", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCyaewu1qa/", creator: "thingstodo.florida" }] },
  { key: "bean-point-beach-anna-maria", placeId: "ChIJFy96TuUPw4gRr3IUjLXDXfM",
    match: { name: "Bean Point Beach", city: "Anna Maria" },
    address: "793 N Shore Dr, Anna Maria, FL 34216", category: "Activities",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCyaewu1qa/", creator: "thingstodo.florida" }] },

  // Six-reel intake, 2026-10-28. Two new sources; the shared ball reel
  // credits its organizer separately from the venue where it was filmed.
  // Evidence and pending/already-merged sources: docs/curation/six-reels-2026-10-28.json.
  { key: "ocean-grill-vero-beach", placeId: "ChIJlZM-TTdZ3ogRwPix4hq8hww",
    match: { name: "Ocean Grill", city: "Vero Beach" },
    address: "1050 Beachland Blvd, Vero Beach, FL 32963", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCjYFPxx21/", creator: "katrin_pfitzenreiter" }] },
  { key: "the-book-lounge-st-petersburg", placeId: "ChIJ-6hlLADhwogRNUZF-kQBGAI",
    match: { name: "The Book Lounge", city: "St. Petersburg" },
    address: "631 Central Ave, St. Petersburg, FL 33701", category: "Shopping",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCzWVwRQlz/", creator: "ilovetheburg" }] },
  { key: "the-floridian-social-st-petersburg", placeId: "ChIJKSOkH3XhwogROw34kxu5slM",
    match: { name: "The Floridian Social", city: "St. Petersburg" },
    address: "687 Central Ave, St. Petersburg, FL 33701", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCzWVwRQlz/", creator: "ilovetheburg" }] },

  // Owner-submitted coffee reels, reviewed in the native public post UI on
  // 2026-10-28. Exact venue identities: docs/curation/coffee-reels-2026-10-28.md.
  { key: "roses-st-pete-athletic", placeId: "ChIJ6cPIn0fiwogRklWu_EbSja0",
    match: { name: "Rose's at St. Pete Athletic", city: "St. Petersburg" },
    address: "680 28th St S, St. Petersburg, FL 33712", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De-JcqFISOV/", creator: "jennabenna_s" }] },
  { key: "farmers-milk-wesley-chapel", placeId: "ChIJYQCTNOCxwogR77eUWAEbqwQ",
    match: { name: "Farmer's Milk Cafe & Bakery", city: "Wesley Chapel" },
    address: "27049 Halter Loop, Wesley Chapel, FL 33544", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCfX3whXW1/", creator: "stufftodointampabay" }] },
  { key: "bellabean-bradenton", placeId: "ChIJ6_hQr4AXw4gRwfUFqlfdRfA",
    match: { name: "Bellabean", city: "Bradenton" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfCcRklCSOC/", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DdHA6GCq4Ym/", creator: "cindy.selects" }] },

  // (project-coffee-sarasota and ofkors-bakery-sarasota moved here intact from
  // the top of the file so @cindy.selects keeps TikTok as her first platform;
  // each other creator on them has only that one spot, so nothing else moves.)
  { key: "project-coffee-sarasota", placeId: "ChIJK4UHeR1Bw4gRBlMVPK7epPo",
    match: {"name":"Project Coffee","city":"Sarasota"},
    address: "1419 5th St, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "tiktok", url: "https://www.tiktok.com/@makayluhhhhh/video/7228925232709471531", creator: "makayluhhhhh" }] },
  // Native footage matches the official Burns Court storefront, not Rosemary.
  // Exact branch evidence and the unresolved Mote intake are in the batch manifest.
  { key: "project-coffee-burns-court-sarasota", placeId: "ChIJy6vf9_dBw4gRGg1sXR5UTGU",
    match: { name: "Project Coffee", city: "Sarasota" }, displayName: "Project Coffee (Burns Court)",
    address: "538 S Pineapple Ave, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcj4cnpJSDx/", creator: "cindy.selects" }] },
  { key: "ofkors-bakery-sarasota", placeId: "ChIJG-8UUxJAw4gRR5dxpu_5F7c",
    match: {"name":"ofKors BAKERY","city":"Sarasota"},
    address: "1359 Main St, Sarasota, FL 34236", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/p/C8QwO0Ktk_k/", creator: "inna_revega" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dewd4hwiVIE/", creator: "cindy.selects" }] },
  // Owner-submitted @cindy.selects reels, reviewed in the native public post
  // data on 2026-10-29. Evidence: docs/curation/cindy-reels-2026-10-29.md.
  { key: "draculas-legacy-tampa", placeId: "ChIJIZt3d7DFwogRQ5Lg2tPMXyk",
    match: { name: "Dracula's Legacy", city: "Tampa" }, category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfA_fXppK6r/", creator: "cindy.selects" }] },
  { key: "nueva-cantina-brandon", placeId: "wfadd_nueva_cantina_brandon",
    match: { name: "Nueva Cantina", city: "Brandon" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfAz7qIpxOC/", creator: "cindy.selects" }] },
  { key: "cracker-barrel-bradenton-sr64", placeId: "ChIJs8X39n07w4gR0NEp6j5PNdc",
    match: { name: "Cracker Barrel", city: "Bradenton" },
    address: "636 67th Street Circle East, Bradenton, FL 34208", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/De4TQPHibq8/", creator: "cindy.selects" }] },
  { key: "atria-cafe-lakewood-ranch", placeId: "ChIJA-QkamE7w4gRfdzcxEHyPls",
    match: { name: "ATRIA Cafe", city: "Lakewood Ranch" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeX0q3ZJmYA/", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/Dc44pPUiNHZ/", creator: "cindy.selects" }] },
  { key: "fruitville-grove-sarasota", placeId: "ChIJhWqZvoVHw4gRehUSFsbZARo",
    match: { name: "Fruitville Grove", city: "Sarasota" }, category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeFxig6p1Oa/", creator: "cindy.selects" },
      { platform: "instagram", url: "https://www.instagram.com/reel/DeVj71Miy2c/", creator: "cindy.selects" }] },
  { key: "mall-at-utc-pumpkin-patch-sarasota", placeId: "ChIJ9_YnI8k_w4gRRiuNIcvA5y8",
    match: { name: "The Mall at University Town Center", city: "Sarasota" }, category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeVNmyypnUU/", creator: "cindy.selects" }] },
  { key: "cafe-soleil-st-pete-beach", placeId: "ChIJe5Ox97ECw4gR2fGQC-g97jc",
    match: { name: "Café Soleil", city: "St. Pete Beach" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DePUUmXCRYy/", creator: "cindy.selects" }] },
  { key: "kaizen-japanese-kitchen-sarasota", placeId: "ChIJrZufuCg5w4gRXu8owbAhZss",
    match: { name: "Kaizen Japanese Kitchen", city: "Sarasota" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DeN61B-CAJX/", creator: "cindy.selects" }] },
  { key: "ananda-farm-terra-ceia", placeId: "ChIJScJ5bQAZw4gRjNIj9iS5bus",
    match: { name: "Ananda Farm", city: "Terra Ceia" }, category: "Family",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdzvudupUdo/", creator: "cindy.selects" }] },
  { key: "orange-blossom-coffee-bradenton", placeId: "ChIJPfVM-xIXw4gRiT1_XuUakks",
    match: { name: "Orange Blossom Coffee", city: "Bradenton" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DdJuoujCqvS/", creator: "cindy.selects" }] },
  { key: "cedar-fox-coffee-sarasota", placeId: "ChIJww1nz5VBw4gRl0xv985c9E4",
    match: { name: "Cedar Fox Coffee", city: "Sarasota" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DczhpPGp5-b/", creator: "cindy.selects" }] },
  { key: "daily-brew-station-palmetto", placeId: "ChIJh4stzQ8Xw4gRn6tMomjUjzQ",
    match: { name: "The Daily Brew Station", city: "Palmetto" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DcuNn9JpJUx/", creator: "cindy.selects" }] },
  { key: "riviera-french-cafe-sarasota", placeId: "ChIJ32YG_ao5w4gRpzcR49e5sMo",
    match: { name: "Riviera French Café", city: "Sarasota" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/Dcrv8nJpg2Y/", creator: "cindy.selects" }] },
  { key: "the-bakero-sarasota", placeId: "ChIJ7R-BEwBBw4gRPxw9nzLE4l0",
    match: { name: "The Bakero", city: "Sarasota" }, category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DchZaJ0JIeh/", creator: "cindy.selects" }] },
  { key: "the-eye-orlando", placeId: "ChIJDc6A-lN_54gRbtTZZXwFcWM",
    match: { name: "The Eye", city: "Orlando" }, displayName: "The Eye", category: "Food",
    /* note: "2026-11-01 owner request. Venue's own account (@theeyeorlando_), 8255 International Dr. Evergreen dinner-show reel first; the second reel is its Halloween show (posted 2026-10-24)." */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfAfbF8B4Aq/", creator: "theeyeorlando_", /* postedAt: "2026-10-27" */ },
      { platform: "instagram", url: "https://www.instagram.com/reel/De45KqwM80c/", creator: "theeyeorlando_", /* postedAt: "2026-10-24" — Halloween show */ }] },
  { key: "boulon-tampa", placeId: "ChIJiydUsfPEwogRpCvlFFYLch8",
    match: { name: "Boulon", city: "Tampa" }, displayName: "Boulon Brasserie and Bakery", category: "Food",
    /* note: "2026-11-01 owner request. Venue's own account (@boulontampa)." */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfN1k9cT0os/", creator: "boulontampa", /* postedAt: "2026-11-01" */ }] },
  { key: "hampton-chocolate-factory-tampa", placeId: "ChIJfdR_2D3FwogR5xUXk9UQPQk",
    match: { name: "Hampton Chocolate Factory", city: "Tampa" }, category: "Food",
    /* note: "2026-11-01 owner request. Venue's own account (@hamptonchocolatefactory)." */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfN0hc_yNfc/", creator: "hamptonchocolatefactory", /* postedAt: "2026-11-01" */ }] },
  { key: "holly-bluff-resort-marina-deland", placeId: "ChIJD8q6NT8F54gRVOaRWoWT59g",
    match: { name: "Holly Bluff Resort Marina", city: "DeLand" }, category: "Activities",
    /* note: "2026-11-01 owner request. Venue's own account (@hollybluffmarina): houseboats for the DeLand Christmas Boat Parade weekend; the parade is research row deland-christmas-boat-parade-2026." */
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfM3je6ptql/", creator: "hollybluffmarina", /* postedAt: "2026-11-01" */ }] },


  // Owner intake, 2026-11-02. Native public posts read in a real browser;
  // exact inventory identities and addresses verified the same day.
  // Evidence and holds: docs/curation/owner-twelve-reels-2026-11-02.json.
  { key: "willas-tampa", placeId: "ChIJUQvP2fjDwogRfqNKGnJTG5w",
    match: { name: "Willa's", city: "Tampa" },
    address: "1700 W Fig St, Tampa, FL 33606", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQSCtPhkZL/", creator: "keep_it_lexy" }] },
  { key: "m-bird-tampa", placeId: "ChIJTY7XE2PFwogRDgMOQRLEAhw",
    match: { name: "M.Bird", city: "Tampa" },
    address: "1903 Market St, Tampa, FL 33602", category: "Nightlife",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfQLQxRyu6F/", creator: "m.bird_tampa" }] },
  { key: "tanuki-river-landing-miami", placeId: "ChIJeU7uMTW32YgRjmffReuy-rc",
    match: { name: "Tanuki River Landing", city: "Miami" },
    address: "1400 NW N River Dr, Miami, FL 33125", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DehiY-XAFOd/", creator: "eatwithdami" }] },
  { key: "sofia-design-district-miami", placeId: "ChIJAQBA3lax2YgRB7AIAB_GK_E",
    match: { name: "Sofia", city: "Miami" }, displayName: "Sofia Design District",
    address: "140 NE 39th St Suite 133, Miami, FL 33137", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfIKS3QyZoG/", creator: "tecontemiami" }] },
  // Owner approved both new venue records 2026-11-03; rows in
  // docs/curation/owner-twelve-reels-2026-11-02-inventory.sql.
  { key: "rolfs-new-york", placeId: "wfadd_rolfs_new_york",
    match: { name: "Rolf's German Restaurant", city: "New York" }, displayName: "Rolf's",
    address: "281 3rd Ave, New York, NY 10010", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfM4775Retf/", creator: "traveling__bliss" }] },
  { key: "kenikkei-orlando", placeId: "wfadd_kenikkei_orlando",
    match: { name: "Kenikkei", city: "Orlando" }, displayName: "Kenikkei Sushi Truck",
    address: "601 W Taft Vineland Rd, Orlando, FL 32824", category: "Food",
    videos: [{ platform: "instagram", url: "https://www.instagram.com/reel/DfKUE8QxZic/", creator: "livingeasyly" }] },
];


// RENDER SAFETY (v5.98): only videos with a real, non-empty url are ever
// returned, so an entry mid-curation (a) never renders a broken link-out to ""
// and (b) never counts as "has a video" for the ranking boost — an
// invisible-video boost would break the "no paid placement, ranked on real
// reviews" promise.
//
// v8.43 — THE STAGED ENTRIES THEMSELVES HAVE MOVED OUT, to
// lib/creatorVideosStaged.js. This file is CLIENT-BUNDLED, and 23 entries that
// this very function guarantees can never render were shipping ~18KB of
// unreachable data to every visitor. The deploy gate (scripts/check-bundle.mjs)
// is what surfaced it when a 93-place batch pushed the route past its budget,
// and the honest fix was to stop shipping data nothing can read rather than to
// raise a ratchet that exists to be lowered.
//
// So the old promise here — "a staged entry auto-appears the moment its url is
// filled, no other code change needed" — is retired ON PURPOSE. A curator now
// fills the url in the staged file and MOVES the entry here, which makes
// activating a place an explicit, reviewable edit instead of a silent
// one-character change that flips a venue into the live ranking. That matters
// more since v8.42: a second creator on a place now moves it up the list and
// puts a badge on it.
function renderable(videos) {
  return (videos || []).filter((v) => v && typeof v.url === "string" && v.url.trim().length > 0);
}

// v8.42 — THE RESOLVER INDEX, built once at module load instead of rebuilt on
// every call.
//
// MEASURED, not guessed: creatorVideosFor() was running norm() over all ~220
// curated names on every single lookup, so a lookup that MISSES — which is most
// of them, since most places are not curated — cost 28.6µs. lib/lawfulOrder.js
// calls it once per row (twice, since v8.42 added the corroboration read), so a
// 120-row ranked list was spending ~7ms inside this file before anything was
// drawn. That is the "O(n) registry walk turns a list into a jank frame" hazard
// lawfulOrder's own header warns about, and it was already real.
//
// CURATED is a module-level literal that nothing mutates, so this index can
// never go stale — which is precisely why this is an index and not a result
// cache keyed on untrusted place fields. Same two passes, same tiebreak, same
// answers; the only thing that changed is that the normalisation happens once.
// A placeId collision would be a curation bug (two entries claiming one venue),
// so the first entry wins exactly as the old linear scan's `return` did.
for (const e of CURATED) {
  // 2026-11-03 (owner, "Fix it") — one taxonomy, applied once here so every
  // reader agrees: merged categories, a coffee tag, season tags, and the
  // wf_inventory.metro label. See lib/creatorTaxonomy.js.
  const tx = normalizeEntry(e);
  e.category = tx.category;
  e.tags = tx.tags;
  e.seasons = tx.seasons;
  e.metro = metroForCity(e.match && e.match.city);
  // v8.43 — stamp each video with its ENTRY key, once, here.
  //
  // lib/creatorCaptions.js keys on "<entry key>|<url>" because the url alone is
  // not unique: a round-up post recommends several venues, so one Instagram URL
  // legitimately carries a different caption per venue (the four Venezuelan
  // hot-dog stands). A video object handed to a sheet has no idea which entry it
  // came from, so it is told here — derived from data the file already holds, so
  // it costs the bundle nothing, and done at load rather than in renderable(),
  // which runs on every ranked row.
  for (const v of e.videos || []) if (v && typeof v === "object") { v.seasons = videoSeasons(tx.seasons, v); v.k = e.key; }
}
const CREATOR_INDEX = createCreatorPlaceIndex(CURATED);

// Curated videos for a stable entry key (used by the server-only trending pages,
// which own the place blurbs/addresses and join to videos on this key).
export function videosByKey(key) {
  const e = CURATED.find((x) => x.key === key);
  return e ? renderable(e.videos) : [];
}

// The curated place id for a stable entry key, or null (server-only trending pages
// use it to give each creator video tile a cover of that same place).
export function placeIdByKey(key) {
  const e = CURATED.find((x) => x.key === key);
  return e && e.placeId ? String(e.placeId) : null;
}

// Curated creator videos for a place (possibly empty). `locName` is the app's
// current location label, used only to corroborate a name-based city match.
export function creatorVideosFor(place, locName) {
  const hit = resolveCreatorEntry(CREATOR_INDEX, place, locName);
  return hit ? renderable(hit.videos) : [];
}

// v6.93 — "the Social Media Find bookshelf" (owner). The library today only
// has real coverage in a handful of Florida metros (see CURATED above); a
// visitor outside all of them should see an honest "not here yet, but here's
// where" recommendation instead of nothing. Grouped by the SAME match.city
// token creatorVideosFor() gates on, counting curated PLACES (not videos —
// a place with 3 videos from 3 creators is still one spot to visit), staged
// (url:"") entries excluded since they don't render anywhere yet.
export function regionsWithFinds() {
  // 2026-11-03 — grouped by METRO region (lib/creatorTaxonomy.js), not by the
  // small city token, so ChampionsGate and Lake Buena Vista count as Orlando.
  // `city` stays the field name (now the region label) for existing readers.
  const byGroup = new Map();
  for (const e of CURATED) {
    const city = e.match && e.match.city;
    if (!city || !renderable(e.videos).length) continue;
    const g = groupForCity(city);
    if (!byGroup.has(g.key)) byGroup.set(g.key, { key: g.key, city: g.label, count: 0 });
    byGroup.get(g.key).count += 1;
  }
  return Array.from(byGroup.values()).sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
}

// v6.93 — creator "profile" stats for the Social Media Find sheet: every
// curated, renderable spot a given creator (by handle, case-insensitive) has
// been featured at, so the sheet can say "cindy.selects — 7 spots featured"
// instead of just the one place the user tapped in from. Never rehosts the
// creator's own photo (CREATOR_VIDEO_SPEC.md) — callers render an initials
// avatar and link out to the creator's real profile instead.
export function creatorStats(handle) {
  if (!handle) return { handle: null, count: 0, spots: [] };
  const h = norm(handle);
  const spots = [];
  for (const e of CURATED) {
    const vids = renderable(e.videos).filter((v) => v.creator && norm(v.creator) === h);
    if (vids.length) spots.push({ key: e.key, name: e.displayName || (e.match && e.match.name) || e.key, city: e.displayCity || (e.match && e.match.city) || "", video: vids[0], placeId: e.placeId || null, address: e.address || null });
  }
  return { handle, count: spots.length, spots };
}

// v6.93 — "this shelf needs to have all of the influencers in our app easy
// to see, all organized nicely, in one page" (owner). The full library
// directory for the Social Media Find sheet's "See all" view: every
// renderable curated video, grouped by creator (one row per real handle,
// most-featured first), plus a separate bucket for the rare entry with no
// creator handle to credit (e.g. a Facebook share link with none in it —
// "do not fabricate" a name for it, per the entry's own note). Each spot
// keeps its real `video` object so a caller can either link straight out to
// it or, if the place happens to already be loaded nearby, open the full
// Social Find sheet for it (matched by video.url — the one thing guaranteed
// unique per entry).
// v6.94 — city centroids for the curated regions above, used ONLY to order
// the "browse by location" default view nearest-you-first (owner: "make
// image 1 the default... organized by location... let the user see
// everything going on" — fixing the hero card defaulting into one repeated
// creator's single video). Real, public city-center coordinates, not an
// estimate of any one venue's location — so this never claims a precision
// ("0.3 mi") it cannot back up, same fail-closed spirit as beachMilesFrom()
// in lib/beaches.js. No coordinate here is ever shown to a user, only used
// to SORT.
const CITY_COORDS = {
  // Owner intake 2026-11-28 (@neverboredinorlando): each anchor is the featured
  // venue's own stored wf_inventory point (Howey Mansion,
  // Ponce Inlet Lighthouse), a browse-sorting anchor only, never shown as a distance.
  "Howey-in-the-Hills": { lat: 28.7232, lng: -81.7750 },
  "Ponce Inlet": { lat: 29.0808, lng: -80.9284 },
  // 2026-12-01: Norwood's own stored wf_inventory point; a browse-sorting anchor only.
  "New Smyrna Beach": { lat: 29.0293, lng: -80.9016 },
  // Owner 2026-11-14 (Sarasota Medieval Fair): Myakka City point (Wikipedia 27°20'55"N 82°09'40"W); sort only.
  "Myakka City": { lat: 27.3486, lng: -82.1611 },
  // Owner intake 2026-11-03: Rolf's census-geocoded address, a representative
  // New York browse-sorting anchor only, not a city centroid or user distance.
  "New York": { lat: 40.7381, lng: -73.9836 },
  // Owner intake 2026-10-29 (@cindy.selects reels): city-center anchors used
  // only for regional browse sorting, never shown as a distance.
  "Lakewood Ranch": { lat: 27.4009, lng: -82.4012 },
  "St. Pete Beach": { lat: 27.7253, lng: -82.7412 },
  "Terra Ceia": { lat: 27.5784, lng: -82.5737 },
  // Owner intake 2026-11-01 (Holly Bluff): DeLand city point (Wikipedia 29°1'41"N 81°18'11"W); sort only.
  DeLand: { lat: 29.0281, lng: -81.3031 },
  // Wikidata Q128269 / Q51694 city points, reviewed 2026-10-30; sort only.
  Frisco: { lat: 33.1413889, lng: -96.8131111 },
  "Grand Prairie": { lat: 32.7152806, lng: -97.0169389 },
  // Verified Census address points for city ordering only, not venue-distance claims.
  "Worthington": { lat: 42.340160297951, lng: -72.887156675122 },
  "The Colony": { lat: 33.075561579653, lng: -96.868654331944 },
  "Austin": { lat: 30.370069635283, lng: -97.658591118298 },

  // Reviewed Ocean Grill Maps location, 2026-10-28: representative Vero
  // Beach browse-sorting anchor only, not a city centroid or user distance.
  "Vero Beach": { lat: 27.6529803, lng: -80.3553387 },
  // Owner intake 2026-10-28: representative destination anchors from the
  // reviewed Maps locations, used only for regional browse sorting.
  "Anna Maria": { lat: 27.5360, lng: -82.7447 },
  "Bradenton Beach": { lat: 27.4683, lng: -82.6994 },
  "Holmes Beach": { lat: 27.4953, lng: -82.7109 },
  Jupiter: { lat: 26.9427, lng: -80.0812 },
  "Treasure Island": { lat: 27.7670, lng: -82.7715 },
  // Census 2025 Gazetteer representative city points: sorting only, never
  // venue coordinates or displayed distances. Source in the 2026-10-13 doc.
  Maitland: { lat: 28.629625, lng: -81.37291 },
  "Coral Springs": { lat: 26.270722, lng: -80.259301 },
  "West Palm Beach": { lat: 26.745114, lng: -80.127038 },
  Cortez: { lat: 27.467748, lng: -82.668684 },
  Ellenton: { lat: 27.52658, lng: -82.526683 },
  // 2026-10-10: public city reference points, sort-only; never venue positions
  // or displayed user distances. Non-Google sources cited in the intake doc.
  Apopka: { lat: 28.6805529, lng: -81.5095165 },
  Tavares: { lat: 28.8042, lng: -81.7256 },
  "St. Augustine": { lat: 29.894691, lng: -81.314517 },
  Orlando: { lat: 28.5384, lng: -81.3789 },
  // 2026-08-25 — DFB intake: Disney Springs sits in Lake Buena Vista.
  "Lake Buena Vista": { lat: 28.3772, lng: -81.5707 },
  // Owner intake 2026-11-03 (Blitzen's at Omni Orlando). GeoNames 4150553
  // locality point; sort only, never a venue coordinate or a shown distance.
  ChampionsGate: { lat: 28.26168, lng: -81.61841 },
  // Out-of-state owner adds, 2026-11-03. Census 2024 Gazetteer internal points
  // for Nampa and Queen Creek; GeoNames 2643743 for London. Sort only.
  Nampa: { lat: 43.584972, lng: -116.562935 },
  "Queen Creek": { lat: 33.239425, lng: -111.613319 },
  London: { lat: 51.50853, lng: -0.12574 },
  // Batch 3, 2026-11-03. Census 2024 Gazetteer internal points. Sort only.
  Boise: { lat: 43.599335, lng: -116.229817 },
  Boston: { lat: 42.338551, lng: -71.018253 },
  Branson: { lat: 36.612287, lng: -93.291812 },
  Casselberry: { lat: 28.661183, lng: -81.321926 },
  Cottleville: { lat: 38.751578, lng: -90.657798 },
  Bradenton: { lat: 27.4989, lng: -82.5748 },
  Sarasota: { lat: 27.3364, lng: -82.5307 },
  "Palm Harbor": { lat: 28.0781, lng: -82.7626 },
  Parrish: { lat: 27.5942, lng: -82.4257 },
  // 2026-08-08 batch. Centroids only — this table sorts, it is never shown
  // (see the note at the top of CITY_COORDS); a "35 mi" label built from a
  // city centre would claim a precision the data cannot back.
  Palmetto: { lat: 27.5214, lng: -82.5726 },
  Nokomis: { lat: 27.1181, lng: -82.4442 },
  Gibsonton: { lat: 27.8542, lng: -82.3756 },
  "Fort Lauderdale": { lat: 26.1224, lng: -80.1373 },
  // Oxford locality reference: verified farm coordinates, sort-only (2026-10-30).
  Oxford: { lat: 28.9596554, lng: -82.0408629 },
  // v6.94 — added alongside the first katelynintampa / fashion.eat.travel /
  // neverboredinorlando curated entries so spotsByCity() can place their real
  // cities honestly instead of falling back to alphabetical.
  Tampa: { lat: 27.9506, lng: -82.4572 },
  "Tampa Bay": { lat: 27.9506, lng: -82.4572 }, // regional sort anchor; never a venue coordinate
  // 2026-10-08 — the TikTok intake (Sweetfields Farm, The Vanilla Bean). City
  // centres for sorting only, same rule as every row here.
  Brooksville: { lat: 28.5553, lng: -82.3879 },
  Odessa: { lat: 28.1931, lng: -82.5912 },
  "St. Petersburg": { lat: 27.7676, lng: -82.6403 },
  Miami: { lat: 25.7617, lng: -80.1918 },
  "Miami Lakes": { lat: 25.9098, lng: -80.3153 },
  Lakeland: { lat: 28.0395, lng: -81.9498 },
  Clermont: { lat: 28.5494, lng: -81.7729 },
  "De Leon Springs": { lat: 29.1247, lng: -81.3593 },
  Kissimmee: { lat: 28.2920, lng: -81.4076 },
  // v6.96 — the @alexandramartin_tv South Florida batch. Real, public city-center
  // coordinates; used ONLY to sort the "browse by location" view nearest-first,
  // never shown to a user and never presented as a venue's own position.
  // 2026-08-07 — the @tampaiman / @_adatewithkait / @magicalmaddieb batch. Same
  // rule as every entry above: real published city-center coordinates, used ONLY
  // to sort "browse by location" nearest-first. Never shown, and never presented
  // as a venue's own position. A city that a caption did not state is NOT here —
  // those entries match by name alone and sort after the located ones.
  "Temple Terrace": { lat: 28.0353, lng: -82.3893 },
  "Wesley Chapel": { lat: 28.2397, lng: -82.3279 },
  Lutz: { lat: 28.1511, lng: -82.4615 },
  Longwood: { lat: 28.7031, lng: -81.3384 },
  "Altamonte Springs": { lat: 28.6611, lng: -81.3656 },
  Oviedo: { lat: 28.6700, lng: -81.2081 },
  Sanford: { lat: 28.8003, lng: -81.2731 },
  "Winter Park": { lat: 28.6000, lng: -81.3392 },
  "Winter Garden": { lat: 28.5653, lng: -81.5862 },
  "Miami Beach": { lat: 25.7907, lng: -80.1300 },
  "North Miami": { lat: 25.8901, lng: -80.1867 },
  Doral: { lat: 25.8195, lng: -80.3553 },
  Hialeah: { lat: 25.8576, lng: -80.2781 },
  Homestead: { lat: 25.4687, lng: -80.4776 },
  Hollywood: { lat: 26.0112, lng: -80.1495 },
  // v6.96b — the @secretsoftampabay batch.
  "Clearwater Beach": { lat: 27.9775, lng: -82.8271 },
  "Apollo Beach": { lat: 27.7728, lng: -82.4070 },
  "Longboat Key": { lat: 27.4128, lng: -82.6584 },
  Dunedin: { lat: 28.0197, lng: -82.7873 },
  // US Census 2023 Gazetteer place points (same as lib/christmasDiscoveries2026.js), 2026-11-01.
  Clearwater: { lat: 27.979419, lng: -82.771256 },
  "Dade City": { lat: 28.355933, lng: -82.193437 },
  "Madeira Beach": { lat: 27.7973, lng: -82.7998 },
  Riverview: { lat: 27.8661, lng: -82.3265 },
  "Spring Hill": { lat: 28.4769, lng: -82.5254 },
  // v8.42 — the @cailincoastal batch. Same rule as every row above: real
  // published city-center coordinates, used ONLY to sort "browse by location"
  // nearest-first. Never shown, and never presented as a venue's own position.
  // "South Pasadena" is the Starlite yacht's and Dolphin Racer's own municipal
  // city per Google, not the "St. Pete" the captions say — the address is the
  // fact, and a caption's shorthand is not a reason to file it under a city it
  // is not in.
  Oldsmar: { lat: 28.0339, lng: -82.6651 },
  "Pinellas Park": { lat: 27.8428, lng: -82.6995 },
  Seminole: { lat: 27.8397, lng: -82.7912 },
  Brandon: { lat: 27.9378, lng: -82.2859 },
  "South Pasadena": { lat: 27.7539, lng: -82.7370 },
  // v8.43 — the @gabrielaromero11 Miami batch. Same rule again: real published
  // city-center coordinates, used ONLY to sort "browse by location"
  // nearest-first, never shown and never presented as a venue's own position.
  // Several of these are the venue's own municipality rather than the "Miami"
  // her captions say — Medley, Doral and Southwest Ranches are separate towns,
  // and the ADDRESS is the fact.
  Medley: { lat: 25.8376, lng: -80.3345 },
  "Coral Gables": { lat: 25.7215, lng: -80.2684 },
  "Southwest Ranches": { lat: 26.0592, lng: -80.4083 },
  "Sunny Isles Beach": { lat: 25.9498, lng: -80.1223 },
  "Hallandale Beach": { lat: 25.9812, lng: -80.1484 },
  Davie: { lat: 26.0765, lng: -80.2521 },
  Englewood: { lat: 26.9620, lng: -82.3529 },
  // v8.44 — the @eatsbylaurr batch. Only one town she covers was missing:
  // Tierra Verde is its own island community on the Pinellas Bayway, not
  // "St. Pete", which is what her caption calls it. The address is the fact.
  "Tierra Verde": { lat: 27.6931, lng: -82.7248 },
  // v8.45 — the @iviethefoodie batch. Same rule: real published city-center
  // coordinates, sort-only, never shown.
  "South Miami": { lat: 25.7079, lng: -80.2939 },
  Aventura: { lat: 25.9565, lng: -80.1392 },
  "Palmetto Bay": { lat: 25.6220, lng: -80.3239 },
  "North Miami Beach": { lat: 25.9331, lng: -80.1625 },
  Weston: { lat: 26.1004, lng: -80.3998 },
  // v8.96 (2026-09-02, WO7) — "everything available everywhere" (owner):
  // curated places from the owner's reels get cards wherever they physically
  // are, no longer Florida-only. First non-Florida/non-US entries in this
  // table. Same rule as every row above: real published coordinates,
  // sort-only, never shown, never presented as a venue's own position.
  // Non-Google sources throughout (US Census geocoder for US cities; a
  // municipal/OSM-derived source for Vaughan and the two UK cities) — see
  // scripts/data/owner-reels-2026-09-02.sql for the exact citation per city.
  Marietta: { lat: 42.9116, lng: -76.3439 }, // NY (Tim's Pumpkin Patch)
  "North Salem": { lat: 41.3500, lng: -73.6344 }, // NY (Harvest Moon Farm & Orchard)
  Wayne: { lat: 40.95, lng: -74.24 }, // NJ (Brother Bruno's Pizza)
  Vaughan: { lat: 43.7651, lng: -79.5743 }, // ON, Canada (Cake Your Way)
  Warrington: { lat: 53.4419, lng: -2.5223 }, // UK (Bates Farm)
  "San Diego": { lat: 32.7495, lng: -117.0983 }, // CA (Ryan Bros Coffee City Heights)
  Charlotte: { lat: 35.1758, lng: -80.8510 }, // NC (Blackhawk Hardware)
  Liverpool: { lat: 53.4016, lng: -2.9819 }, // UK (Splash Art)
  "North Hollywood": { lat: 34.1661, lng: -118.3754 }, // CA (Horror Vibes Coffee)
  Sylmar: { lat: 34.3092, lng: -118.4325 }, // CA (Con Azucar Cafe)
  "Universal City": { lat: 34.1381, lng: -118.3536 }, // CA (Universal Studios Hollywood)
  Anaheim: { lat: 33.8125, lng: -117.9190 }, // CA (Disneyland Park)
  Georgetown: { lat: 38.2957, lng: -85.9605 }, // IN (Georgetown Drive-In)
  Freehold: { lat: 40.2601, lng: -74.2738 }, // NJ (The Bagel Nook)
  // 2026-09-07 — second fall Instagram batch. Same rule as every row above:
  // real published city-center coordinates, sort-only, never shown, never
  // presented as a venue's own position.
  Chicago: { lat: 41.8781, lng: -87.6298 }, // IL (Jack's Pumpkin Pop-Up)
  "Sandy Spring": { lat: 39.1526, lng: -77.0203 }, // MD (The Adventure Park at Sandy Spring)
  "Wisconsin Dells": { lat: 43.6275, lng: -89.7710 }, // WI (Buffalo Phil's)
  "La Puente": { lat: 34.0200, lng: -117.9495 }, // CA (Coffinated Coffee)
  // 2026-09-10 owner intake. Public city centres used only to order the
  // worldwide creator library; these are never venue coordinates or distance
  // claims and never enter Florida's automated discovery rails.
  "Boynton Beach": { lat: 26.5253, lng: -80.0664 },
  Cleveland: { lat: 41.4993, lng: -81.6944 },
  Columbus: { lat: 39.9612, lng: -82.9988 },
  "Croton-on-Hudson": { lat: 41.2084, lng: -73.8912 },
  Edinburgh: { lat: 55.9533, lng: -3.1883 },
  Eustis: { lat: 28.8528, lng: -81.6854 },
  "Fort Myers": { lat: 26.6406, lng: -81.8723 },
  Gretna: { lat: 41.1408, lng: -96.2397 },
  "Half Moon Bay": { lat: 37.4636, lng: -122.4286 },
  "Los Angeles": { lat: 34.0522, lng: -118.2437 },
  Media: { lat: 39.9168, lng: -75.3877 },
  Melbourne: { lat: 28.0836, lng: -80.6081 },
  Pasadena: { lat: 34.1478, lng: -118.1445 },
  Philadelphia: { lat: 39.9526, lng: -75.1652 },
  "Plant City": { lat: 28.0189, lng: -82.1147 },
  Richmond: { lat: 37.5407, lng: -77.4360 },
  Seffner: { lat: 27.9836, lng: -82.2756 },
  Shelton: { lat: 41.3165, lng: -73.0932 },
  Tottington: { lat: 53.6139, lng: -2.3410 },
  Wilsonville: { lat: 45.2998, lng: -122.7737 },
  Woodside: { lat: 37.4299, lng: -122.2539 },
};

function haversineMi(aLat, aLng, bLat, bLng) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// v6.94 — "Browse by location" default view. Every renderable curated spot,
// grouped by city, cities ordered nearest-`center`-first when center is
// available (else alphabetically — never a fabricated "near you" claim
// without real coordinates to back it up). This is what the consolidated
// hero card now opens into by default, instead of one specific creator's
// single video.
export function spotsByCity(center) {
  // 2026-11-03 — groups are METRO regions (lib/creatorTaxonomy.js); a city
  // outside every metro keeps its own group. Each spot keeps its real city.
  const byCity = new Map();
  const groupCities = new Map();
  for (const e of CURATED) {
    const city = e.match && e.match.city;
    const vids = renderable(e.videos);
    if (!city || !vids.length) continue;
    const g = groupForCity(city);
    if (!byCity.has(g.key)) { byCity.set(g.key, []); groupCities.set(g.key, { label: g.label, cities: new Set() }); }
    groupCities.get(g.key).cities.add(city);
    byCity.get(g.key).push({
    // displayName ?? match.name (2026-08-07, owner screenshot): match.name is
    // the MATCHER'S root, deliberately shortened for robustness — the Parrish
    // row is "Ryan" because norm() breaks "Ryan's" on the apostrophe. Renders
    // straight from the matcher leaked that root into the browse sheet as a
    // place apparently named "Ryan". Rows whose match root is not a human
    // label carry displayName; the matcher keeps its root untouched.
      key: e.key,
      name: e.displayName || e.match.name,
      city,
      placeId: e.placeId || null,
      // v8.33 — `e.match.address` was ALWAYS undefined: every entry in CURATED
      // carries `address`/`category` at the ENTRY root, never inside `match`.
      // So the browse sheet has been rendering address:null for every row since
      // v6.94 while the real address sat one level up. The match-level read is
      // kept first in case an entry ever puts it there; the entry root is the
      // fallback that actually fires.
      address: e.match.address || e.address || null,
      category: e.match.category || e.category || null,
      metro: e.metro || null,
      tags: e.tags || [],
      video: vids[0],
    });
  }
  const cLat = center && typeof center.lat === "number" ? center.lat : null;
  const cLng = center && typeof center.lng === "number" ? center.lng : null;
  const groups = Array.from(byCity, ([key, spots]) => {
    const meta = groupCities.get(key);
    // Nearest member city, so a metro sorts by its closest town to the reader.
    let distMi = null;
    if (cLat != null && cLng != null) {
      for (const c of meta.cities) {
        const coords = CITY_COORDS[c];
        if (!coords) continue;
        const d = haversineMi(cLat, cLng, coords.lat, coords.lng);
        if (distMi == null || d < distMi) distMi = d;
      }
    }
    return { city: meta.label, key, metro: key.startsWith("city:") ? null : key, spots, distMi };
  });
  groups.sort((a, b) => {
    if (a.distMi != null && b.distMi != null) return a.distMi - b.distMi;
    if (a.distMi != null) return -1;
    if (b.distMi != null) return 1;
    return a.city.localeCompare(b.city);
  });
  return groups;
}

// v8.33 — the FEATURED creator: the one whose own shelf the homepage carries,
// with her own artwork on the tile (public/cards-v8/cindy-*). Named here rather
// than typed into lib/rails.js, lib/railSelect.js and the creator page copy
// separately, so a future swap is one edit and cannot leave a rail pointing at
// a handle the copy no longer names.
import { FEATURED_CREATOR } from "./creatorPlatforms.js";
export { FEATURED_CREATOR };

/**
 * Does this place carry a renderable video by ONE specific creator?
 * The same resolver every other surface uses (placeId first, then name+city),
 * narrowed to a handle — so a creator-specific rail can never pick up a place
 * a DIFFERENT creator filmed, which is the whole failure mode of a rail whose
 * tile carries one person's face.
 */
export function hasVideoByCreator(place, handle, locName) {
  const want = norm(handle);
  if (!want) return false;
  try {
    return creatorVideosFor(place, locName).some((v) => v && v.creator && norm(v.creator) === want);
  } catch (e) {
    return false;
  }
}

/**
 * v8.42 — HOW MANY DISTINCT CREATORS filmed this place (owner, 2026-08-23:
 * "if a place has multiple influencers then make sure to make it rank higher
 * and add a trending badge on it").
 *
 * DISTINCT is the whole point, and it is why this is a Set of handles and not
 * `creatorVideosFor(p).length`. One creator posting the same venue three times
 * is a person with a favourite; three creators finding it separately is a place
 * the town has noticed. Only the second is evidence, and only the second may
 * move a ranking — a video count would have let any single creator mint a
 * "trending" badge by posting twice.
 *
 * Unattributed videos (a Facebook share URL with no handle, e.g. the Mai-Kai
 * entry) count for NOTHING here rather than as an anonymous extra creator:
 * corroboration is a claim about independent people, and we cannot make that
 * claim about a post whose author we do not know.
 *
 * Pure, client-safe, and synchronous — which is what lets lib/trendSignal.js
 * read it on surfaces that never touch the network.
 */
export function creatorCountFor(place, locName) {
  try {
    const seen = new Set();
    for (const v of creatorVideosFor(place, locName)) {
      if (v && v.creator && isIndependentCreator(norm(v.creator))) seen.add(norm(v.creator));
    }
    return seen.size;
  } catch (e) {
    return 0;
  }
}

// v8.33 — the bar a creator clears to get their own indexable /creators/<handle>
// page (lib/creatorPages.js). It lives HERE, in the client-safe module, rather
// than only in creatorPages.js, because the CLIENT surfaces that link to those
// pages (sheets/SocialFind.js) must ask the same question without importing the
// server-only page module. One constant, two readers, no drift.
export const CREATOR_PAGE_MIN_SPOTS = 3;

/** Does this creator have an indexable page to link to? */
export function hasCreatorPage(handle) {
  const h = norm(handle);
  if (!h || !/^[A-Za-z0-9._-]{1,40}$/.test(String(handle || ""))) return false;
  const { creators } = allCreators();
  const row = creators.find((c) => norm(c.handle) === h);
  return !!row && row.count >= CREATOR_PAGE_MIN_SPOTS;
}

export function allCreators() {
  const byHandle = new Map();
  const unattributed = [];
  for (const e of CURATED) {
    for (const v of renderable(e.videos)) {
      // v8.33 — placeId/address/category ride along so the indexable creator
      // pages (lib/creatorPages.js) can render a real address and a real deep
      // link without re-walking CURATED with a second, drift-prone reader.
      const spot = { key: e.key, name: e.displayName || (e.match && e.match.name) || e.key, city: e.displayCity || (e.match && e.match.city) || "", platform: v.platform, video: v, placeId: e.placeId || null, address: e.address || null, category: e.category || null };
      // Wayfind's own posts ride the business card but are not a "creator" in
      // the directory: no /creators page, no creator count (owner, 2026-11-14).
      if (v.creator && isOwnedCreator(v.creator)) continue;
      if (v.creator) {
        const h = norm(v.creator);
        if (!byHandle.has(h)) byHandle.set(h, { handle: v.creator, spots: [] });
        byHandle.get(h).spots.push(spot);
      } else {
        unattributed.push(spot);
      }
    }
  }
  const creators = Array.from(byHandle.values())
    // `spots` deliberately keeps every post so the library can render each
    // submitted link. The page eligibility count is unique venues: two posts
    // about one place must never manufacture a thin indexable creator page.
    .map((c) => ({ handle: c.handle, count: new Set(c.spots.map((s) => s.key)).size, postCount: new Set(c.spots.map((s) => s.video.url)).size, spots: c.spots }))
    .sort((a, b) => b.count - a.count || a.handle.localeCompare(b.handle));
  return { creators, unattributed };
}

// v6.94 — one-line stats for the CONSOLIDATED hero card (owner: "she already
// found it" teaser + "X more creators / N spots"). Built from allCreators()/
// regionsWithFinds() rather than recomputed independently, so the hero card
// teaser and the full directory can never disagree about the numbers.
export function libraryStats() {
  const { creators, unattributed } = allCreators();
  const distinctSpots = new Set();
  for (const c of creators) for (const s of c.spots) distinctSpots.add(s.key);
  for (const s of unattributed) distinctSpots.add(s.key);
  return {
    topCreator: creators[0] || null,
    creatorCount: creators.length,
    spotCount: distinctSpots.size,
    cityCount: regionsWithFinds().length,
  };
}

// CODEGEN ONLY — scripts/gen-creator-signals.mjs reads this to regenerate
// lib/creatorSignals.js, the lean (no url/address/category/displayName)
// mirror of CURATED that lib/creatorBoost.js and lib/trendSignal.js import
// instead of this file, so the app-wide ranking law (lib/lawfulOrder.js,
// used by every ranked list, client and server) doesn't have to pull this
// module's ~56KB gz of curated-video text just to read a boolean and a
// reach number. Not imported by any app/client/server code — safe to keep;
// see lib/creatorSignals.js's header for the full story.
/**
 * 2026-11-03 — creator videos carrying a season tag (christmas, halloween),
 * Florida entries only, one row per video. Feeds the seasonal pages
 * (/christmas-in-florida) through the existing creator post rail.
 */
export function seasonalCreatorVideos(season) {
  const want = String(season || "").toLowerCase();
  if (!want) return [];
  const out = [];
  const seen = new Set();
  for (const e of CURATED) {
    const city = e.match && e.match.city;
    if (!city || !Object.prototype.hasOwnProperty.call(CITY_METRO, city)) continue;
    for (const v of renderable(e.videos)) {
      if (!(v.seasons || []).includes(want)) continue;
      const id = e.key + "|" + v.url;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ key: e.key, name: e.displayName || e.match.name || e.key, city: e.displayCity || city, metro: e.metro || null, placeId: e.placeId || null, category: e.category || null, platform: v.platform, url: v.url, creator: v.creator || null });
    }
  }
  return out;
}

export const __CURATED_FOR_CODEGEN__ = CURATED;
