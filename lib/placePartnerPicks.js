// Client-safe, exact-name hooks for places whose admission/venue inventory is
// already verified in partnerOfferRegistry. These do not add, remove, score or
// reorder a place. They only let an existing editorial/place card disclose a
// relevant ticket path when the card's name matches exactly.
import { isBeachName } from "./beachName.js";
import { isHeldPartnerOffer, isQuarantinedPartnerOffer } from "./partnerOfferHolds.js";
import { siteTodayStr } from "./siteTime.js";
import {
  TROP_VENUE_OFFER_ID,
  WS_GAME3_CTA,
  WS_GAME3_EXPIRES,
  WS_GAME3_OFFER_ID,
  calendarDayStillLive,
} from "./wsGame3Offer.js";

const placePick = (offerId, provider, merchant, aliases, extra) => Object.freeze({
  offerId,
  provider,
  merchant,
  aliases: Object.freeze(aliases),
  // Optional Google place ids. The live ?place= sheet loads by id; a display-
  // name drift must not drop a founder-verified pin (Trust 2026-08-25, Shell
  // Key). Empty for every row that is still exact-name only.
  placeIds: Object.freeze((extra && extra.placeIds) || []),
  // "tour" = the pin sells a guided trip/ferry/rental TO or AT the place, not
  // admission to it. Drives experience wording ("Tours", never "Tickets").
  product: (extra && extra.product) || "ticket",
});

export const PLACE_PARTNER_PICKS = Object.freeze([
  // ══ 2026-08-19 — THE RAIL-CARD MONETIZATION AUDIT (owner: "I want a full
  // audit on all of the place cards that could have deep links, and if they
  // don't, the deep links applied"). Measured first: 102 unique places on the
  // live daypart rails near Parrish, ZERO carried a partner pick — this list
  // covered Tampa/StPete/Clearwater venues and none of the Bradenton-market
  // rail inventory. Every row below was CONTENT-verified on the partner's
  // live page the same day (product title + street address / city named on
  // page — never a status code, never a guessed URL). Viator rows resolve by
  // product_code against wf_experiences (link_ok pipeline keeps them
  // honest); the codes here were confirmed link_ok:true today.
  // Verified-but-NOT-wired, recorded so nobody re-audits them: Canoe Outpost
  // Little Manatee, Escape Reality, Mote SEA, Bishop Museum, Florida
  // Railroad Museum, Gulf Islands Ferry, Circus Sarasota, PopStroke,
  // Jungle Gardens, Big Cat Habitat — NO partner inventory exists (Viator/
  // Tiqets/TicketNetwork all miss); The Ringling has only a drive-by trolley
  // on Viator, not admission — deep-linking it would sell the wrong thing.
  placePick("412732P1", "viator", "Viator", ["Get Up and Go Kayaking - Robinson Preserve", "Get Up and Go Kayaking Robinson Preserve"], { product: "tour" }),
  placePick("454941P4", "viator", "Viator", ["Robinson Preserve"]),
  // TreeUmph! Adventure Course — 22211P1 UNPINNED 2026-08-20. Live Viator
  // product d25738-22211P1 did not redirect, but H1 is exactly "Sorry, this
  // product is unavailable" with no Book/price widget. Empty-slot until a
  // live product names TreeUmph. Do not pin similar-experiences rail SKUs.
  placePick("237533P5", "viator", "Viator", ["Egmont Key State Park", "Egmont Key"], { product: "tour" }),
  // 2026-08-19 founder-verified (browser load): Clear Kayak Tour of Shell Key
  // Preserve and Tampa Bay Area. Meet Tierra Verde / St. Petersburg. Exact
  // product d5403-173028P1 — NOT the scallop HOLD-SKU, NOT a searchResults
  // handoff. Exact-name only on the existing summer-universe / Atlas card.
  // Rank is untouched: this list never scores or reorders a place.
  placePick("173028P1", "viator", "Viator", ["Shell Key Preserve", "Get Up and Go Kayaking - Shell Key Preserve", "Get Up and Go Kayaking Shell Key Preserve"], {
    product: "tour",
    placeIds: ["ChIJ5_NkHLUcw4gRndvLQGe_Ox8", "ChIJk04qcKEdw4gRHykY4WhCYBI"],
  }),
  // ══ 2026-08-20 cash-register factory ══
  // Owner browser-verified batch (2026-08-19): ONE offer per exact existing
  // card name. offerId is the wf_experiences product_code. Never searchResults,
  // never 236862P2, never a second SKU on the same card. Rank untouched.
  // Fort De Soto is its own e-bike pin (324135P3), not the Egmont ferry.
  placePick("324135P3", "viator", "Viator", ["Fort De Soto Park"], { product: "tour" }),
  // RETIRED 350236P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 20572P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  placePick("87414P4", "viator", "Viator", ["Turtle Beach"]),
  placePick("136885P1", "viator", "Viator", ["Siesta Beach"]),
  placePick("136885P3", "viator", "Viator", ["Myakka River State Park"]),
  placePick("203023P2", "viator", "Viator", ["Anna Maria Island Dolphin Tours"]),
  placePick("454941P3", "viator", "Viator", ["Coquina Beach"]),
  // RETIRED 298601P1 — Viator link_ok=false (dead) 2026-10-13; see RETIRED_VIATOR_PINS. Not re-pinned: a repin needs owner browser verification.
  // RETIRED 308814P5 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 11779P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 288108P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 343215P2 — Viator answered INACTIVE (dead_confirmed) 2026-09-11; see RETIRED_VIATOR_PINS.
  // Re-pinned 2026-09-15 to 169791P1 "Glass Bottom Kayak Eco Tour through
  // Rainbow Springs" (Get Up And Go Kayaking, KP Hole Park, Dunnellon).
  // Browser-verified on the live product page the same day: product code on
  // page, itinerary names "Rainbow Springs State Park", $125 InStock with a
  // Check Availability widget; wf_experiences link_ok:true, 4.9★/963 reviews.
  placePick("169791P1", "viator", "Viator", ["Rainbow Springs State Park"]),
  placePick("290298P1", "viator", "Viator", ["Silver Springs State Park Glass Bottom Boat Tours"]),
  // RETIRED 65756P5 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 431125P10 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 101001P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // Factory-verified extras (exact existing names, not in the owner list;
  // one SKU each; do not add a second hop on any owner-pinned card).
  // RETIRED 17325KEYYAN — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  placePick("184792P17", "viator", "Viator", ["Three Sisters Springs"]),
  placePick("5467P2", "viator", "Viator", ["Wild Florida Adventure Park"]),
  // RETIRED 350214P1 — Viator answered INACTIVE (dead_confirmed) 2026-09-14; see RETIRED_VIATOR_PINS.
  // Re-pinned 2026-09-15 to 242020P5 "Tiki Boat - St. Pete Pier - The Only
  // Authentic Floating Tiki Bar" (departs 300 2nd Ave NE, the Pier itself).
  // Browser-verified on the live product page the same day: product code on
  // page, itinerary names "St. Pete Pier", $59.95 InStock with a Check
  // Availability widget; wf_experiences link_ok:true, 4.8★/101 reviews.
  placePick("242020P5", "viator", "Viator", ["St. Pete Pier"]),
  // RETIRED 17984P2 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  placePick("68831P1", "viator", "Viator", ["Ted Sperling Park Nature Trail"], { product: "tour" }),
  // RETIRED 26315P9 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 105290P10 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // ══ 2026-08-20 cash-register factory batch 2 ══
  // Live product pages named these exact existing cards (H1 + product code;
  // not searchResults, not another country, not another product). One offer
  // per card. Rank untouched. Kayak SKUs that say "do not enter the park"
  // stay unpinned — Blue Spring here is the in-park St. Johns River cruise.
  // RETIRED 386845P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 236733P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 431125P5 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // Named operator boat, not a beach pin. Live H1: "Little Toot Dolphin
  // Adventure at Clearwater Beach". Dest 22457 Clearwater USA. Exact editorial
  // card name only — Clearwater Beach stays empty (Pier 60 already has sunset).
  placePick("179637P1", "viator", "Viator", ["Little Toot Dolphin Adventure"]),
  // Keys Huka Dive — existing atlas card (Casey Key / Nokomis). Factory
  // verify: HTTP 403, 0 redirects, URL stayed on d276-5608638P1 (not
  // searchResults, not another product). Dest 276 is Florida USA (not a
  // Keys-reef dest). Syndicated live title (AAA Trip Canvas SKU URL +
  // Care.com "By Viator"): "Shark Tooth Snorkeling Adventure and Huka Dive
  // in Venice Florida" with ticket prices — names Huka + Venice, not
  // Pennekamp / Key West. Exact card name only; Venice Beach stays empty.
  // RETIRED 5608638P1 — absent from wf_experiences 2026-09-09; see RETIRED_VIATOR_PINS
  // RETIRED 3170P97 — Viator answered not ACTIVE (dead_confirmed: link_ok=false
  // on its first probe, fail_count 1) 2026-11-04T06:35Z; see RETIRED_VIATOR_PINS.
  // Bare "Fun Spot America" has no pin until a replacement is verified.
  // ══ 2026-08-12 batch 2. City-suffix rule still governs (this list has no geo
  // gate). Comedy-club and music-venue brands are the risky class here — "Funny
  // Bone" and "House of Blues" exist in many markets — so those ship suffixed.
  // "Oscura" and "Freedom Factory" are deliberately NOT given place hooks: both
  // are generic enough that a same-named venue in another market would inherit
  // the ticket. Their registry rows stand for the geo-gated path instead.
  placePick("tampa-venue-straz-morsani", "ticketnetwork", "TicketNetwork", ["David A. Straz Jr. Center for the Performing Arts", "Straz Center for the Performing Arts", "Carol Morsani Hall"]),
  placePick("stpete-venue-mahaffey", "ticketnetwork", "TicketNetwork", ["The Mahaffey Theater", "Mahaffey Theater", "Duke Energy Center for the Arts"], {
    // 2026-12-23 Google now names it "Duke Energy Center for the Arts -
    // Mahaffey Theater", which matched no alias; the id keeps the pin.
    placeIds: ["ChIJSWCg1pvhwogR-rDr1SAB-vY"],
  }),
  placePick("tampa-venue-orpheum", "ticketnetwork", "TicketNetwork", ["The Orpheum Tampa", "Orpheum Ybor City"]),
  // 2026-12-23 TicketNetwork lists only the Tampa (Carrollwood) club, but the
  // St. Petersburg and Wesley Chapel clubs share the bare Google name, so the
  // name alias sent them to Tampa shows. Pinned by the Tampa id only now.
  placePick("tampa-venue-side-splitters", "ticketnetwork", "TicketNetwork", ["Side Splitters Comedy Club Tampa"], {
    placeIds: ["ChIJB5Y3je7AwogRqa_X-46LpiI"],
  }),
  placePick("tampa-venue-funny-bone", "ticketnetwork", "TicketNetwork", ["Tampa Funny Bone Comedy Club", "Funny Bone Comedy Club Tampa"], {
    // 2026-12-23 Google names the Tampa club plain "Funny Bone Comedy Club"
    // (so does the Orlando one); the Tampa id only.
    placeIds: ["ChIJK_D-ZlDEwogR1TZphg5U4M0"],
  }),
  placePick("clearwater-venue-baycare-sound", "ticketnetwork", "TicketNetwork", ["The BayCare Sound", "Coachman Park"]),
  placePick("clearwater-venue-capitol-theatre", "ticketnetwork", "TicketNetwork", ["Nancy and David Bilheimer Capitol Theatre", "Capitol Theatre Clearwater"]),
  placePick("sarasota-venue-mccurdys", "ticketnetwork", "TicketNetwork", ["McCurdy's Comedy Theatre", "McCurdys Comedy Theatre"]),
  placePick("clearwater-venue-baycare-ballpark", "ticketnetwork", "TicketNetwork", ["BayCare Ballpark"]),
  placePick("stpete-venue-al-lang-stadium", "ticketnetwork", "TicketNetwork", ["Al Lang Stadium"]),
  placePick("bradenton-venue-premier-sports-campus", "ticketnetwork", "TicketNetwork", ["Premier Sports Campus at Lakewood Ranch", "Premier Sports Campus"]),
  placePick("bradenton-venue-motorsports-park", "ticketnetwork", "TicketNetwork", ["Bradenton Motorsports Park"]),
  // ══ 2026-08-12 — Travelpayouts deeplink batch. Every destination behind these
  // ids was fetched and content-verified the same day (see the long note in
  // lib/partnerOfferRegistry.js for the two soft-404 mechanisms that ate the
  // candidates which are NOT here).
  //
  // The city-suffix rule from the 2026-08-08 batch still governs: this list has
  // NO geo gate, so any brand that exists in more than one market is suffixed.
  // "Hard Rock Live" is the obvious one — there is a Hard Rock Live in Hollywood
  // FL as well as Orlando, so only the suffixed alias ships here.
  placePick("tampa-hook-museum-of-art", "tiqets", "Tiqets", ["Tampa Museum of Art"]),
  placePick("tampa-hook-mosi", "tiqets", "Tiqets", ["Museum of Science & Industry", "Museum of Science and Industry", "MOSI"]),
  placePick("tampa-hook-selfie-wrld", "tiqets", "Tiqets", ["Selfie WRLD Tampa"]),
  placePick("stpete-hook-museum-of-history", "tiqets", "Tiqets", ["St. Petersburg Museum of History", "St Petersburg Museum of History"]),
  // TicketNetwork venue pages. Performer pages (Tampa Bay Rays, Sarasota
  // Orchestra) were verified too but are deliberately NOT here: a performer is
  // not a place, and an exact-name lookup would attach a team's ticket page to
  // whatever venue happens to share the string.
  placePick("stpete-venue-tropicana-field", "ticketnetwork", "TicketNetwork", ["Tropicana Field"]),
  placePick("clearwater-venue-ruth-eckerd-hall", "ticketnetwork", "TicketNetwork", ["Ruth Eckerd Hall"]),
  placePick("tampa-venue-midflorida-amphitheatre", "ticketnetwork", "TicketNetwork", ["MIDFLORIDA Credit Union Amphitheatre", "MidFlorida Credit Union Amphitheatre"]),
  placePick("tampa-venue-yuengling-center", "ticketnetwork", "TicketNetwork", ["Yuengling Center"]),
  placePick("tampa-venue-tampa-theatre", "ticketnetwork", "TicketNetwork", ["Tampa Theatre"]),
  placePick("bradenton-venue-lecom-park", "ticketnetwork", "TicketNetwork", ["LECOM Park"]),
  placePick("orlando-venue-kia-center", "ticketnetwork", "TicketNetwork", ["Kia Center"]),
  placePick("orlando-venue-camping-world-stadium", "ticketnetwork", "TicketNetwork", ["Camping World Stadium"]),
  placePick("orlando-venue-hard-rock-live", "ticketnetwork", "TicketNetwork", ["Hard Rock Live Orlando"]),
  placePick("orlando-venue-addition-financial-arena", "ticketnetwork", "TicketNetwork", ["Addition Financial Arena"]),
  placePick("sunrise-venue-amerant-bank-arena", "ticketnetwork", "TicketNetwork", ["Amerant Bank Arena"]),
  // placeIds pin the existing product to the inventoried venue. No new SKU.
  // Display-name drift must not drop a verified Book hop, and a same-brand
  // card in another city must not inherit it by name alone when an id is set.
  placePick("tampa-family-florida-aquarium", "klook", "Klook", ["The Florida Aquarium", "Florida Aquarium"], {
    placeIds: ["ChIJCXAq5_DEwogRjTPE2xlsZtE"],
  }),
  placePick("tampa-hidden-plant-museum", "tiqets", "Tiqets", ["Henry B. Plant Museum", "Henry Plant Museum"]),
  placePick("tampa-date-dali-museum", "tiqets", "Tiqets", ["The Dalí Museum", "The Dali Museum", "Salvador Dalí Museum", "Salvador Dali Museum"], {
    placeIds: ["ChIJyaCQzpHhwogRBdPcZI6UOyc"],
  }),
  placePick("tampa-drive-clearwater-aquarium", "tiqets", "Tiqets", ["Clearwater Marine Aquarium"]),
  placePick("sarasota-date-van-wezel", "ticketnetwork", "TicketNetwork", ["Van Wezel Performing Arts Hall", "Van Wezel"]),
  placePick("orlando-tonight-sealife", "tiqets", "Tiqets", ["SEA LIFE Orlando Aquarium", "SEA LIFE Orlando"], {
    placeIds: ["ChIJmy7U4VJ-54gRi1LoS6wwFj0"],
  }),
  placePick("orlando-hidden-chocolate-kingdom", "tiqets", "Tiqets", ["Chocolate Kingdom - Factory Adventure Tour", "Chocolate Kingdom"]),
  placePick("nyc-family-amnh", "tiqets", "Tiqets", ["American Museum of Natural History"]),
  placePick("nyc-hidden-artechouse", "tiqets", "Tiqets", ["ARTECHOUSE NYC", "ARTECHOUSE New York"]),
  placePick("nyc-drive-bronx-zoo", "tiqets", "Tiqets", ["Bronx Zoo"]),
  // 2026-08-01, sourced from Tiqets' own Top-30-NYC catalogue, each
  // re-verified live before shipping (see the registry comment).
  placePick("nyc-hook-empire-state", "tiqets", "Tiqets", ["Empire State Building"]),
  placePick("nyc-hook-one-world-observatory", "tiqets", "Tiqets", ["One World Observatory", "One World Trade Center Observatory"]),
  placePick("nyc-hook-vessel-hudson-yards", "tiqets", "Tiqets", ["Vessel", "The Vessel", "Vessel at Hudson Yards"]),
  placePick("nyc-hook-summit-vanderbilt", "tiqets", "Tiqets", ["SUMMIT One Vanderbilt", "Summit One Vanderbilt"]),
  // 2026-08-07 — Tampa Bay + Orlando attraction ticket hooks. Each venue's
  // Tiqets page was opened and confirmed live/bookable with a real price before
  // shipping. Exact-name disclosure only; the geo-gated Book-it path in
  // lib/venueOffers.js carries the same offers with a mandatory market.
  placePick("tampa-hook-zootampa", "tiqets", "Tiqets", ["ZooTampa at Lowry Park", "ZooTampa", "Lowry Park Zoo"]),
  placePick("tampa-hook-busch-gardens", "tiqets", "Tiqets", ["Busch Gardens Tampa Bay", "Busch Gardens", "Busch Gardens Tampa"]),
  placePick("tampa-hook-glazer-childrens", "tiqets", "Tiqets", ["Glazer Children's Museum", "Glazer Childrens Museum"]),
  placePick("tampa-hook-dinosaur-world", "tiqets", "Tiqets", ["Dinosaur World", "Dinosaur World Florida"]),
  placePick("stpete-hook-imagine-museum", "tiqets", "Tiqets", ["Imagine Museum"]),
  // 2026-12-04 GetYourGuide exact pages (registry rows of the same id). Both
  // cards had no partner pin; neither displaces another partner.
  placePick("stpete-gyg-chihuly-collection", "getyourguide", "GetYourGuide", ["Chihuly Collection", "The Chihuly Collection"], {
    placeIds: ["ChIJK6b43nXhwogRuJ7f4Z-pQ44"],
  }),
  placePick("sarasota-gyg-lido-mangrove-tunnels", "getyourguide", "GetYourGuide", ["South Lido County Park", "South Lido Nature Park"], {
    placeIds: ["ChIJ2T8u5X1qw4gRWKGd_cSXX9Q"],
    product: "tour",
  }),
  // 2026-12-23 GetYourGuide pages sold by the venue itself ("Activity
  // provider" names it, meeting point is the venue). None had a partner pin.
  placePick("miami-gyg-coopertown-airboat", "getyourguide", "GetYourGuide", ["Coopertown The Original Airboat Tour of Everglades National Park", "Coopertown Airboat Tours"], {
    placeIds: ["ChIJb--dMmqT2YgRq3AIHx2L4zU"],
    product: "tour",
  }),
  placePick("miami-gyg-fairchild-garden", "getyourguide", "GetYourGuide", ["Fairchild Tropical Botanic Garden"], {
    placeIds: ["ChIJu_e4BnTI2YgREAOg3GxMK8g"],
  }),
  placePick("palmbeach-gyg-flagler-museum", "getyourguide", "GetYourGuide", ["Henry Morrison Flagler Museum", "Flagler Museum"], {
    placeIds: ["ChIJ7dvANY7W2IgRkpza9qGt2NA"],
  }),
  placePick("staug-gyg-lightner-museum", "getyourguide", "GetYourGuide", ["Lightner Museum"], {
    placeIds: ["ChIJM47eEpQn5IgRsxOMPGD46qE"],
  }),
  placePick("fwb-gyg-gulfarium", "getyourguide", "GetYourGuide", ["Gulfarium Marine Adventure Park", "Gulfarium"], {
    placeIds: ["ChIJa2rMV0w_kYgRFLsynfeWKig"],
  }),
  placePick("clearwater-gyg-fins-up", "getyourguide", "GetYourGuide", ["Fins Up Clearwater"], {
    placeIds: ["ChIJb5-4ch73wogR6svidIlqV0c"],
    product: "tour",
  }),
  placePick("orlando-gyg-escapology-idrive", "getyourguide", "GetYourGuide", ["Escapology Escape Rooms Orlando"], {
    placeIds: ["ChIJIcmrJomA3YgRmvcA4UbxG5g"],
  }),
  placePick("stpete-hook-floridarama", "tiqets", "Tiqets", ["FloridaRAMA"]),
  placePick("orlando-hook-aquatica", "tiqets", "Tiqets", ["Aquatica Orlando", "Aquatica"]),
  placePick("orlando-hook-boggy-creek", "tiqets", "Tiqets", ["Boggy Creek Airboat Adventures", "Boggy Creek Airboat Rides"]),
  placePick("orlando-hook-central-florida-zoo", "tiqets", "Tiqets", ["Central Florida Zoo & Botanical Gardens", "Central Florida Zoo and Botanical Gardens", "Central Florida Zoo"]),
  placePick("orlando-hook-wonderworks", "tiqets", "Tiqets", ["WonderWorks Orlando", "WonderWorks"], {
    placeIds: ["ChIJRdxzRk1-54gRJvqlZQbtpE4"],
  }),
  placePick("orlando-hook-icon-park", "tiqets", "Tiqets", ["ICON Park", "ICON Park Orlando"]),
  placePick("orlando-hook-andretti", "tiqets", "Tiqets", ["Andretti Indoor Karting & Games", "Andretti Indoor Karting and Games", "Andretti Indoor Karting"], {
    // 2026-12-23 Google: "Andretti Indoor Karting & Games Orlando" (9299
    // Universal Blvd, the Tiqets venue address); the id keeps the pin.
    placeIds: ["ChIJE0qWNkl-54gRcpVnVtyXudY"],
  }),
  placePick("daytona-hook-speedway", "tiqets", "Tiqets", ["Daytona International Speedway"]),
  placePick("winterhaven-hook-legoland", "tiqets", "Tiqets", ["LEGOLAND Florida Resort", "LEGOLAND Florida", "LEGOLAND Florida Park", "LEGOLAND", "LEGOLAND® Florida Resort"]),
  placePick("orlando-hook-gatorland", "tiqets", "Tiqets", ["Gatorland"]),
  placePick("orlando-hook-seaworld", "tiqets", "Tiqets", ["SeaWorld Orlando", "SeaWorld"]),
  placePick("orlando-hook-crayola", "tiqets", "Tiqets", ["Crayola Experience Orlando", "Crayola Experience"]),
  placePick("winterhaven-hook-peppa-pig", "tiqets", "Tiqets", ["Peppa Pig Theme Park", "Peppa Pig Theme Park Florida", "Peppa Pig"]),
  // 2026-12-23 Google names them "Fun Spot America" (5700 Fun Spot Way,
  // Orlando) and "Fun Spot America Theme Parks - Kissimmee" (2850 Florida
  // Plaza Blvd), the two Tiqets venue addresses; ids keep both pins.
  placePick("orlando-hook-fun-spot", "tiqets", "Tiqets", ["Fun Spot America Orlando", "Fun Spot Orlando"], {
    placeIds: ["ChIJeXiG4e1-54gRvdcuVhbdizo"],
  }),
  placePick("kissimmee-hook-fun-spot", "tiqets", "Tiqets", ["Fun Spot America Kissimmee", "Fun Spot Kissimmee", "Fun Spot America Theme Parks - Kissimmee"], {
    placeIds: ["ChIJi0zMhOKB3YgRDkW9L1hEIbc"],
  }),
  // 2026-08-08 — attraction ticket hooks, batch 2. Each venue's Tiqets page was
  // fetched and confirmed live/bookable with a real price on 2026-08-08.
  //
  // THIS LIST HAS NO GEO GATE — `placePartnerPick` is a pure exact-name lookup,
  // so a multi-city BRAND must never appear here under its bare name or the
  // wrong city inherits the ticket (the F4 bug, in the one surface that cannot
  // refuse it). Measured against real inventory: wf_inventory holds a New York
  // place literally named "Museum of Sex" and a Chicago one named "Flyover",
  // either of which a bare-brand alias would mis-sell. So every brand that
  // exists in more than one market is CITY-SUFFIXED here, even where only one
  // city's product shipped. The bare names live in lib/venueOffers.js instead,
  // where a match additionally requires the market.
  placePick("orlando-hook-madame-tussauds", "tiqets", "Tiqets", ["Madame Tussauds Orlando"]),
  placePick("orlando-hook-titanic-exhibition", "tiqets", "Tiqets", ["Titanic: The Artifact Exhibition", "Titanic The Artifact Exhibition"]),
  placePick("orlando-hook-dezerland-park", "tiqets", "Tiqets", ["Dezerland Park Orlando", "Dezerland Action Park Orlando"]),
  placePick("orlando-hook-discovery-cove", "tiqets", "Tiqets", ["Discovery Cove"]),
  placePick("orlando-hook-orlando-eye", "tiqets", "Tiqets", ["The Orlando Eye", "The Wheel at ICON Park"]),
  placePick("orlando-hook-ripleys", "tiqets", "Tiqets", ["Ripley's Believe It or Not! Orlando", "Ripley's Believe It or Not Orlando"]),
  placePick("kissimmee-hook-island-h2o", "tiqets", "Tiqets", ["Island H2O Water Park", "Island H2O Live!"]),
  placePick("kissimmee-hook-old-town", "tiqets", "Tiqets", ["Old Town Kissimmee"]),
  placePick("kenansville-hook-wild-florida", "tiqets", "Tiqets", ["Wild Florida", "Wild Florida Airboats"]),
  placePick("miami-hook-zoo-miami", "tiqets", "Tiqets", ["Zoo Miami"]),
  placePick("miami-hook-jungle-island", "tiqets", "Tiqets", ["Jungle Island"]),
  placePick("miami-hook-frost-science", "tiqets", "Tiqets", ["Phillip & Patricia Frost Museum of Science", "Frost Museum of Science"]),
  placePick("miami-hook-paradox-museum", "tiqets", "Tiqets", ["Paradox Museum Miami", "Paradox Experience Miami"]),
  placePick("miami-hook-wynwood-walls", "tiqets", "Tiqets", ["Wynwood Walls", "The Wynwood Walls"]),
  placePick("miami-hook-superblue", "tiqets", "Tiqets", ["Superblue Miami"]),
  placePick("miami-hook-museum-ice-cream", "tiqets", "Tiqets", ["Museum of Ice Cream Miami"]),
  placePick("miami-hook-skyviews-wheel", "tiqets", "Tiqets", ["Skyviews Miami Observation Wheel", "Skyviews Miami"]),
  placePick("miami-hook-museum-of-sex", "tiqets", "Tiqets", ["Museum of Sex Miami"]),
  placePick("miami-hook-historymiami", "tiqets", "Tiqets", ["HistoryMiami Museum", "HistoryMiami"]),
  placePick("miami-hook-deering-estate", "tiqets", "Tiqets", ["Deering Estate", "The Deering Estate"]),
  placePick("miami-hook-everglades-safari-park", "tiqets", "Tiqets", ["Everglades Safari Park"]),
  placePick("miami-hook-museum-of-graffiti", "tiqets", "Tiqets", ["Museum of Graffiti"]),
  placePick("davie-hook-flamingo-gardens", "tiqets", "Tiqets", ["Flamingo Gardens"]),
  placePick("ftl-hook-everglades-holiday-park", "tiqets", "Tiqets", ["Everglades Holiday Park"]),
  placePick("weston-hook-sawgrass-park", "tiqets", "Tiqets", ["Sawgrass Recreation Park"]),
  placePick("chicago-hook-skydeck", "tiqets", "Tiqets", ["Skydeck Chicago", "Willis Tower Skydeck"]),
  placePick("chicago-hook-360-chicago", "tiqets", "Tiqets", ["360 CHICAGO", "360 Chicago Observation Deck"]),
  placePick("chicago-hook-shedd-aquarium", "tiqets", "Tiqets", ["Shedd Aquarium", "John G. Shedd Aquarium"]),
  placePick("chicago-hook-field-museum", "tiqets", "Tiqets", ["The Field Museum", "Field Museum of Natural History", "The Field Museum of Natural History"]),
  placePick("chicago-hook-adler-planetarium", "tiqets", "Tiqets", ["Adler Planetarium"]),
  placePick("chicago-hook-art-institute", "tiqets", "Tiqets", ["The Art Institute of Chicago", "Art Institute of Chicago"]),
  placePick("chicago-hook-navy-pier-wheel", "tiqets", "Tiqets", ["Navy Pier", "Navy Pier Centennial Wheel", "Centennial Wheel"]),
  placePick("chicago-hook-flyover", "tiqets", "Tiqets", ["FlyOver Chicago", "FlyOver at Navy Pier"]),
  placePick("chicago-hook-balloon-museum", "tiqets", "Tiqets", ["Balloon Museum Chicago"]),
  placePick("chicago-hook-color-factory", "tiqets", "Tiqets", ["Color Factory Chicago"]),
  placePick("chicago-hook-museum-ice-cream", "tiqets", "Tiqets", ["Museum of Ice Cream Chicago"]),
  placePick("chicago-hook-museum-of-illusions", "tiqets", "Tiqets", ["Museum of Illusions Chicago"]),
  placePick("chicago-hook-mca", "tiqets", "Tiqets", ["Museum of Contemporary Art Chicago", "MCA Chicago"]),
  placePick("gurnee-hook-six-flags", "tiqets", "Tiqets", ["Six Flags Great America"]),
  placePick("gurnee-hook-hurricane-harbor", "tiqets", "Tiqets", ["Hurricane Harbor Chicago", "Six Flags Hurricane Harbor Chicago"]),
  placePick("nyc-hook-top-of-the-rock", "tiqets", "Tiqets", ["Top of The Rock", "Top of the Rock Observation Deck"]),
  placePick("nyc-hook-museum-of-illusions", "tiqets", "Tiqets", ["Museum of Illusions - New York", "Museum of Illusions New York"]),
  placePick("nyc-hook-madame-tussauds", "tiqets", "Tiqets", ["Madame Tussauds New York"]),
  placePick("nyc-hook-moma", "tiqets", "Tiqets", ["The Museum of Modern Art (MoMA)", "The Museum of Modern Art", "MoMA"]),
  placePick("nyc-hook-riseny", "tiqets", "Tiqets", ["RiseNY"]),
  placePick("nyc-hook-ny-aquarium", "tiqets", "Tiqets", ["New York Aquarium"]),
  placePick("nyc-hook-museum-ice-cream", "tiqets", "Tiqets", ["Museum of Ice Cream New York"]),
  placePick("staug-hook-pirate-museum", "tiqets", "Tiqets", ["St. Augustine Pirate & Treasure Museum", "Pirate & Treasure Museum"]),
  placePick("staug-hook-aquarium", "tiqets", "Tiqets", ["St. Augustine Aquarium"]),
  placePick("staug-hook-shipwreck-museum", "tiqets", "Tiqets", ["St. Augustine Shipwreck Museum"]),
  placePick("staug-hook-history-museum", "tiqets", "Tiqets", ["St. Augustine History Museum"]),

  // ── 2026-08-11 CJ expansion (owner ask: "deep link another 30 cards"). ────
  // TicketNetwork FL venues — every offerId is a title-verified venue page in
  // partnerOfferRegistry; the provider now tracks through the verified CJ dlg
  // form. Aliases stay STRICT-exact (booking-integrity law: Hard Rock Live
  // exists in Hollywood FL too, so only the Orlando-qualified name matches).
  placePick("tampa-venue-amalie-arena", "ticketnetwork", "TicketNetwork", ["Amalie Arena", "Benchmark International Arena"]),
  placePick("tampa-venue-raymond-james-stadium", "ticketnetwork", "TicketNetwork", ["Raymond James Stadium"]),
  placePick("tampa-venue-steinbrenner-field", "ticketnetwork", "TicketNetwork", ["George M. Steinbrenner Field", "Steinbrenner Field"]),
  placePick("tampa-venue-midflorida-amphitheatre", "ticketnetwork", "TicketNetwork", ["MidFlorida Credit Union Amphitheatre", "MIDFLORIDA Credit Union Amphitheatre"]),
  placePick("clearwater-venue-ruth-eckerd-hall", "ticketnetwork", "TicketNetwork", ["Ruth Eckerd Hall"]),
  placePick("stpete-venue-jannus-live", "ticketnetwork", "TicketNetwork", ["Jannus Live"]),
  placePick("stpete-venue-tropicana-field", "ticketnetwork", "TicketNetwork", ["Tropicana Field"]),
  placePick("bradenton-venue-lecom-park", "ticketnetwork", "TicketNetwork", ["LECOM Park"]),
  placePick("sarasota-venue-ed-smith-stadium", "ticketnetwork", "TicketNetwork", ["Ed Smith Stadium"]),
  placePick("orlando-venue-kia-center", "ticketnetwork", "TicketNetwork", ["Kia Center"]),
  placePick("orlando-venue-camping-world-stadium", "ticketnetwork", "TicketNetwork", ["Camping World Stadium"]),
  placePick("orlando-venue-hard-rock-live", "ticketnetwork", "TicketNetwork", ["Hard Rock Live Orlando"]),
  placePick("orlando-venue-house-of-blues", "ticketnetwork", "TicketNetwork", ["House of Blues Orlando"]),
  placePick("orlando-venue-addition-financial-arena", "ticketnetwork", "TicketNetwork", ["Addition Financial Arena"]),
  // Charlotte Sports Park pick removed 2026-08-12 with its registry row — the
  // TicketNetwork venue record is retired and the page has no inventory.
  placePick("lakeland-venue-publix-field", "ticketnetwork", "TicketNetwork", ["Publix Field at Joker Marchant Stadium", "Joker Marchant Stadium"]),
  placePick("staug-venue-amphitheatre", "ticketnetwork", "TicketNetwork", ["St. Augustine Amphitheatre", "The St. Augustine Amphitheatre"]),
  placePick("tampa-venue-ritz-ybor", "ticketnetwork", "TicketNetwork", ["The Ritz Ybor", "The RITZ Ybor"]),
  // Undercover Tourist — offerId is the wf_deals row id (cron-health-checked;
  // pinned in lib/deals.js UT_PLACE_DEAL_IDS). Discounted park tickets for the
  // exact park card the user is looking at. ONLY the parks with no existing
  // hook: SeaWorld/Busch Gardens/LEGOLAND/Gatorland/Discovery Cove/Peppa Pig
  // (and Daytona for TN) already carry shipped Tiqets hooks —
  // check-partner-hook-collisions caught the overlap and the shipped
  // monetization keeps the name (never displaced silently).
  placePick("5", "undercover_tourist", "Undercover Tourist", ["Walt Disney World Resort", "Walt Disney World", "Walt Disney World® Resort", "Magic Kingdom Park", "Magic Kingdom", "EPCOT", "Disney's Hollywood Studios", "Hollywood Studios", "Disney's Animal Kingdom Theme Park", "Disney's Animal Kingdom", "Animal Kingdom"]),
  // Owner requested Klook on these exact cards (2026-09-11). Replace the
  // existing pin once, rather than adding a competing second booking CTA.
  // Browser verified 2026-09-12: Klook includes Volcano Bay admission packages.
  // The former offer 6 excludes that water park. HHN and CityWalk never match.
  placePick("orlando-klook-universal-admission", "klook", "Klook", ["Universal Orlando Resort", "Universal Orlando", "Universal Studios Florida", "Universal Studios", "Universal Studios Orlando", "Universal's Islands of Adventure", "Universal Islands of Adventure", "Islands of Adventure", "Universal Epic Universe", "Universal's Epic Universe", "Epic Universe", "Universal Volcano Bay", "Universal's Volcano Bay", "Volcano Bay"]),
  placePick("merritt-island-klook-kennedy-admission", "klook", "Klook", ["Kennedy Space Center Visitor Complex", "Kennedy Space Center"]),
  // Adventure Island rides the existing registry-verified Tiqets product.
  placePick("tampa-deal-adventure-island", "tiqets", "Tiqets", ["Adventure Island", "Adventure Island Tampa Bay"]),

  // ── Travelpayouts Wave 2 · visitor-utility (2026-10-22) ─────────────────
  // Same placePick pattern: one offer per card, exact names only, rank
  // untouched. `product` carries the honest noun ("transfer" / "storage"),
  // never "ticket" — these sell a ride / a locker, not admission.
  //
  // Airport transfers. One provider per airport card (BY_NAME holds one
  // offer per name): Welcome Pickups takes SRQ, Kiwitaxi takes TPA. The
  // destination behind each id is the program's booking entry — transfers
  // sell a route, and no airport slug could be content-verified (see the
  // registry note), so none is invented.
  placePick("srq-transfer-welcomepickups", "welcomepickups", "Welcome Pickups", ["Sarasota-Bradenton International Airport", "Sarasota Bradenton International Airport", "Sarasota-Bradenton International Airport (SRQ)"], { product: "transfer" }),
  placePick("tpa-transfer-kiwitaxi", "kiwitaxi", "Kiwitaxi", ["Tampa International Airport", "Tampa International Airport (TPA)"], { product: "transfer" }),
  // Beach-day luggage storage. A bare beach can never carry a pick (the
  // beach rule in placePartnerPick), so this anchors to the non-beach
  // Siesta Key area card for the Sarasota beaches. The storage city page
  // was fetched and verified 2026-10-22. Clearwater stays unwired: its
  // only landmark anchor (Pier 60) carries a retired-pin record that
  // test-cash-register-factory locks as replacement work, and reusing the
  // name would silently resurrect it.
  placePick("sarasota-storage-radicalstorage", "radicalstorage", "Radical Storage", ["Siesta Key"], { product: "storage" }),
  // ── 2026-11-12 Entity-Resolution Verified Exact Pins ────────────────────
  // Every product below is already live-verified in lib/guidePickOffers.js,
  // lib/intentPartnerPicks.js, or lib/partnerOfferRegistry.js, and confirmed
  // HTTP 302 live via /api/commerce/go. Kelly Park - Rock Springs remains
  // deliberately unpinned (launch is Kings Landing, not the county park gate).
  placePick("108117P1", "viator", "Viator", ["Sea Life Kayak Adventures", "Ted Sperling Park at South Lido Beach", "Ted Sperling Nature Park", "Ted Sperling Park"], {
    product: "tour",
    placeIds: ["ChIJJ3XVfEhrw4gRY3oXQ874Cco"],
  }),
  placePick("123164P1", "viator", "Viator", ["Get Up And Go Kayaking - Rock Springs", "Get Up and Go Kayaking Rock Springs", "Clear Kayak Tours in Rock Springs", "Kings Landing"], { product: "tour" }),
  placePick("123164P2", "viator", "Viator", ["Get Up And Go Kayaking - Merritt Island", "Get Up and Go Kayaking Merritt Island"], { product: "tour" }),
  placePick("5642110P1", "viator", "Viator", ["Ybor City Museum State Park", "Ybor City Historic State Park"], { product: "tour" }),
  placePick("staugustine-hook-old-town-trolley", "tiqets", "Tiqets", ["Old Town Trolley Tours St. Augustine", "St. Augustine Old Town Trolley"], { product: "tour" }),
  placePick("orlando-budget-iride-trolley", "tiqets", "Tiqets", ["I-Ride Trolley Orlando", "I-Ride Trolley"], { product: "ticket" }),
  // ── 2026-12-22 Tour companies that sell their OWN tour on Viator ────────
  // Owner: "Can we do more of this globally?" 49 well reviewed Florida tour
  // companies had a Wayfind place page with no booking button. For each row
  // below the Viator product page was read and its "Supplied by" line names
  // this same company (same brand, same town); the meeting point matches the
  // inventoried place. One flagship product per company, never a reseller's
  // copy and never a similar tour by another operator. Two rows trade under a
  // parent or second name: Clear Kayaking Tours = Paddles Outdoor Rentals
  // (same address, its own site links both), Ghosts & Gravestones = Historic
  // Tours of America (the brand's operator). Codes missing from the
  // wf_experiences slice are added by migration 20261222120000 so
  // /api/commerce/go resolves them and the link-health sweep watches them.
  // Checked and left dark (no own product, or not bookable): Totally Tiki,
  // Ka'Tiki, Yacht StarShip (Viator rows are Starlite Cruises), eBoats, High
  // Tide Tiki, Paradise Boat Tours, Fun Boat Tours, TreeUmph (hold code),
  // Adventures in Paradise, Up River Adventures, Captain Jack's, Everglades
  // City Airboat Tours, Everglades Airboat Expeditions, Everglades Swamp
  // Tours, Dolphin Research Center, Scenic Boat Tour, Pirates Dinner
  // Adventure, Tidewater Tours, Sea Dragon, Swamp Fever, Shark Valley Tram
  // Tours, International Heli-Tours and Medieval Times (no price or booking
  // widget on the page), Weeki Wachee kayaking (288108P1 is retired).
  // Rank untouched: a pin never scores or reorders a place.
  placePick("7336P2", "viator", "Viator", ["River Ventures", "River Ventures Manatee Tour and Education Center"], { product: "tour", placeIds: ["ChIJA1_qU7BB6IgR5Mznf54bHkc"] }),
  placePick("179637P1", "viator", "Viator", ["Little Toot Dolphin Adventure - #1 Dolphin Tour in the USA!", "Little Toot Dolphin Adventure", "Little Toot Dolphin Adventures"], { product: "tour", placeIds: ["ChIJnej4u9b2wogRV95Wk_1RS0o"] }),
  placePick("418162P1", "viator", "Viator", ["Go Tiki Tours Clearwater - #1 Floating Tiki Boat", "Go Tiki Tours Clearwater"], { product: "tour", placeIds: ["ChIJR8uHAnn3wogR6kEazS77MC0"] }),
  placePick("418162P3", "viator", "Viator", ["Go Tiki Tours Tampa - #1 Floating Tiki Boat", "Go Tiki Tours Tampa"], { product: "tour", placeIds: ["ChIJYSvdTAnFwogRRhuLAkYEgrs"] }),
  placePick("74256P2", "viator", "Viator", ["Dolphin Quest Eco Tours"], { product: "tour", placeIds: ["ChIJ5cQh61T8wogRvptDJYwOURM"] }),
  placePick("294808P2", "viator", "Viator", ["St. Pete Coastal Cruises"], { product: "tour", placeIds: ["ChIJoyuEA-3jwogR25UxMPCIDt0"] }),
  placePick("49250P3", "viator", "Viator", ["Empower Adventures Tampa Bay"], { product: "tour", placeIds: ["ChIJ4f4ZvODwwogR7yFoGHZje6E"] }),
  placePick("184792P18", "viator", "Viator", ["Clear Kayaking Tours"], { product: "tour", placeIds: ["ChIJQSlpkrpB6IgRX-DTkxQ5Njg"] }),
  placePick("450865P1", "viator", "Viator", ["Paddletail Waterfront Adventures: Swimming With the Manatees", "PaddleTail Waterfront Adventures"], { product: "tour", placeIds: ["ChIJu2w9w-8-6IgRJAL72lpzbCc"] }),
  placePick("104184P1", "viator", "Viator", ["Fun 2 Dive - Swim with Manatees", "Fun 2 Dive Manatee Tours"], { product: "tour", placeIds: ["ChIJqTBzBLFB6IgRwWNWaSVhKZw"] }),
  placePick("107016P1", "viator", "Viator", ["American Pro Diving Center-Swim With Manatees", "American Pro Diving Center"], { product: "tour", placeIds: ["ChIJ1TXRUrVB6IgRUah5n4DS5Q0"] }),
  placePick("290298P1", "viator", "Viator", ["Get Up And Go Kayaking - Silver Springs", "Get Up and Go Kayaking Silver Springs"], { product: "tour", placeIds: ["ChIJnSmCcBMt5ogR77EQ6u2Rvi8"] }),
  placePick("105290P2", "viator", "Viator", ["Epic Paddle Adventures"], { product: "tour", placeIds: ["ChIJV7VQCBdj54gR0xqJ6RE3cj4"] }),
  placePick("317011", "viator", "Viator", ["Gray Line Orlando Tours", "Gray Line Orlando"], { product: "tour", placeIds: ["ChIJOQinIXh-54gRTIY2wiGMWr8"] }),
  placePick("72655P1", "viator", "Viator", ["Florida Water Tours"], { product: "tour", placeIds: ["ChIJRza3INOC5ogRWk0oNr5bVOE"] }),
  placePick("5046STA_GG", "viator", "Viator", ["Ghosts & Gravestones Tour St. Augustine", "Ghosts and Gravestones St. Augustine"], { product: "tour", placeIds: ["ChIJBxIdDsgn5IgRfH-T65_dSXs"] }),
  placePick("35834P1", "viator", "Viator", ["Thriller Miami Speedboat Adventures"], { product: "tour", placeIds: ["ChIJj2M3aSC02YgRgmxoMwWsT2s"] }),
  placePick("3587ISLQUESS", "viator", "Viator", ["Island Queen Cruises & Tours", "Island Queen Cruises"], { product: "tour", placeIds: ["ChIJjRbW3J-22YgRU0WyAtXRx7c"] }),
  placePick("5096MIAHOHO", "viator", "Viator", ["Big Bus Tours Miami"], { product: "tour", placeIds: ["ChIJV-KL_SC02YgR386MTNlyvVs"] }),
  placePick("316001", "viator", "Viator", ["Jungle Queen Riverboat"], { product: "tour", placeIds: ["ChIJq81qhSUA2YgReR6zm924wNI"] }),
  placePick("6273PIRATE", "viator", "Viator", ["BlueFoot Pirate Adventures"], { product: "tour", placeIds: ["ChIJKceWrSUA2YgRR1JJSheTMB0"] }),
  placePick("191317P1", "viator", "Viator", ["Key Largo Princess Glass Bottom Boat"], { product: "tour", placeIds: ["ChIJUym1h8Fp14gRSjbVHwCjxzI"] }),
  placePick("246569P4", "viator", "Viator", ["Silent World Dive Center"], { product: "tour", placeIds: ["ChIJtyu7ghxm14gR8APOdToCC3Q"] }),
  placePick("203479P2", "viator", "Viator", ["Marathon Mermaid Charters"], { product: "tour", placeIds: ["ChIJT_HwcAzf0IgR4X7hJChmfAw"] }),
  placePick("64829P1", "viator", "Viator", ["Manatee Sightsee & Wildlife Adventures", "Manatee Sightseeing and Wildlife Adventures"], { product: "tour", placeIds: ["ChIJOSFbpXRY2ogRoD6Adz6RstM"] }),
  // 2026-12-23 Attractions and operators that sell their OWN ticket or trip
  // on Viator: each page read on viator.com, "Supplied by" names the venue
  // (or its owner: Historic Tours of America runs Key West Aquarium, Old Jail
  // and Potter's; Dolphin Quest sails the Royal Conquest from John's Pass),
  // the meeting point is the venue, and a price shows. Left dark, with the
  // venue's own Viator page showing no price: Theater of the Sea, Xtreme
  // Action Park, Orlando Museum of Art, Canyons Zip Line, both Ripley's,
  // Naples Zoo, Suncoast Watersports.
  placePick("2642P5", "viator", "Viator", ["Sunset Watersports Key West"], { product: "tour", placeIds: ["ChIJ-wAGmOq20YgRh4pc8Cqzs88"] }),
  placePick("5046AQUA", "viator", "Viator", ["Key West Aquarium"], { product: "ticket", placeIds: ["ChIJtc0sYey20YgRt9r1pota7KQ"] }),
  placePick("227144P1", "viator", "Viator", ["Gator Park"], { product: "tour", placeIds: ["ChIJFfxfdiKT2YgRPMtHpNSo2fM"] }),
  placePick("73780P1", "viator", "Viator", ["Coral Castle"], { product: "ticket", placeIds: ["ChIJJTjxenrd2YgRmQ9YjR2nXNw"] }),
  placePick("10692P2", "viator", "Viator", ["Pérez Art Museum Miami"], { product: "ticket", placeIds: ["ChIJAUUpLJq22YgRAU604E8-tsM"] }),
  placePick("15115P9", "viator", "Viator", ["The Escape Game Orlando"], { product: "ticket", placeIds: ["ChIJOeE5xFR-54gR0waxD2npG4M"] }),
  placePick("5637256P1", "viator", "Viator", ["Orlando Science Center"], { product: "ticket", placeIds: ["ChIJo2bql5B654gR_ITN9PGhBbU"] }),
  placePick("331236P2", "viator", "Viator", ["The Wizard of Oz Museum & Van Gogh"], { product: "ticket", placeIds: ["ChIJ6bKhybmn4IgRyia5mijg_Qc"] }),
  placePick("188673P1", "viator", "Viator", ["Orlando Starflyer"], { product: "ticket", placeIds: ["ChIJ1QNJY1Z_54gR07SZ-YBzaIY"] }),
  placePick("5046OLDJAIL", "viator", "Viator", ["Old Jail Museum"], { product: "ticket", placeIds: ["ChIJgW0dDsgn5IgRCD4brXWf9IE"] }),
  placePick("56105P3", "viator", "Viator", ["Medieval Torture Museum St. Augustine"], { product: "ticket", placeIds: ["ChIJE5F575Un5IgRAgV1FdSIS48"] }),
  placePick("5046STA_WAX", "viator", "Viator", ["Potter's Wax Museum"], { product: "ticket", placeIds: ["ChIJL7Ium5Yn5IgRJB0LWSt10rg"] }),
  placePick("354544P1", "viator", "Viator", ["Tampa Bay History Center"], { product: "ticket", placeIds: ["ChIJJboiAY3EwogRJCLbox7T-70"] }),
  placePick("74256P3", "viator", "Viator", ["Royal Conquest Pirate Ship"], { product: "tour", placeIds: ["ChIJf11TlFT8wogRdS9kLyzCYgs"] }),
  // BIKESBOOKING STAYS DARK HERE — DELIBERATE, NOT MISSING. Its own
  // sitemap (548 rent-a-bicycle-in-* cities, fetched 2026-10-22) lists no
  // Anna Maria Island, Sarasota, Bradenton or Tampa page, so there is no
  // real Anna Maria bike-rental product to pin. scripts/
  // check-affiliate-coverage.mjs asserts this dark-with-reason state so a
  // future change cannot silently "fix" it with an invented hop.
]);

const norm = (value) => String(value || "")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

// WHERE A PICK LIVES (2026-11-11). A name is not a place: the exact-name match
// below gave the Tampa water park's ticket button to "Adventure Island" in
// Orange Beach, Alabama, Plant City's to "Dinosaur World" in Kentucky, and
// Orlando's to "Titanic: The Artifact Exhibition" in Las Vegas (all three are
// real wf_inventory rows with their own /places page). So a name-only match
// must also be in the pick's own part of the map, when the caller knows where
// the place is.
//
// Regions, not per-row coordinates: this file is in the homepage chunk and 150
// coordinate pairs would not fit the bundle budget. The offer id already says
// which market a row was verified for, so three boxes cover the table:
// [south, north, west, east]. Florida's west edge is the state line on the
// coast (the Flora-Bama), tighter than floridaVenue.FL_BOUNDS, whose -87.7
// takes in Orange Beach. Crude on purpose — it stops another state, not the
// next town; venueOffers.venueOfferFor is the city-level gate.
const FLORIDA_HOME = [24.3, 31.0, -87.52, -79.8];
const AWAY_HOMES = [
  [/^nyc-/, [40.4, 41.1, -74.4, -73.6]],
  [/^(?:chicago|gurnee)-/, [41.5, 42.6, -88.4, -87.4]],
];
const homeOf = (row) => {
  const away = AWAY_HOMES.find(([prefix]) => prefix.test(String(row.offerId)));
  return away ? away[1] : FLORIDA_HOME;
};
// null / "" / undefined are "no coordinate", never zero (Number(null) is 0).
const coord = (v) => (v == null || v === "" ? NaN : Number(v));
// True unless we can PROVE the place is somewhere else. A caller that passes a
// bare name (guideCta, curatedEvents, the guards) has no coordinates and keeps
// resolving exactly as before; 0,0 is a missing coordinate, not the Atlantic.
const nameMatchIsHome = (row, place) => {
  const lat = coord(place.lat);
  const lng = coord(place.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return true;
  const [south, north, west, east] = homeOf(row);
  return lat >= south && lat <= north && lng >= west && lng <= east;
};

const BY_NAME = new Map();
const BY_ID = new Map();
for (const row of PLACE_PARTNER_PICKS) {
  for (const alias of row.aliases) BY_NAME.set(norm(alias), row);
  for (const id of row.placeIds) {
    if (id) BY_ID.set(String(id), row);
  }
}


// ── RETIRED PINS — the product is gone from the catalogue ────────────────
//
// 2026-09-09 audit. 16 of the 35 pinned Viator codes (46%) had no matching row
// in wf_experiences. Nothing stopped them: the old placePickIsLive() was a
// two-code denylist with no knowledge of the catalogue, so each one still
// returned a pick, still rendered a "Book" button, and on click resolved to
// offer-not-found and 302'd the customer back to the Wayfind homepage.
// Production had already logged exactly that for 288108P1.
//
// A missing Book button is better than a fake one, so these are retired now
// rather than held open until replacements are found. They are recorded here —
// not consulted by placePartnerPick() — so the replacement research has its
// worklist and nobody re-pins a known-dead code by accident.
//
// Worth noting for that research: several of these are beaches, state parks and
// public spaces (Lido Beach, Fort De Soto's neighbours, Honeymoon Island,
// Caladesi, Tampa Riverwalk, The Bay Park). isNeverBookable() already excludes
// beaches from ever carrying a CTA, so some of these should not be re-pinned at
// all — the right answer for them is no button, permanently.
//
// UNKNOWN IS NOT DEAD. These are retired because the product is ABSENT from the
// catalogue, which is a fact. A product whose health probe merely failed
// (403, timeout, rate limit) is unknown, not dead, and must never land here.
export const RETIRED_VIATOR_PINS = Object.freeze([
  { offerId: "350236P1", names: ["Tarpon Springs Sponge Docks"] },
  { offerId: "20572P1", names: ["Lido Beach"] },
  { offerId: "308814P5", names: ["Caladesi Island State Park"] },
  { offerId: "11779P1", names: ["Honeymoon Island State Park"] },
  { offerId: "288108P1", names: ["Weeki Wachee Springs State Park"] },
  { offerId: "65756P5", names: ["Bioluminescence Tours - Cocoa Beach"] },
  { offerId: "431125P10", names: ["Everglades City Airboat Tours"] },
  { offerId: "101001P1", names: ["John Pennekamp Coral Reef State Park"] },
  { offerId: "17325KEYYAN", names: ["Dry Tortugas National Park"] },
  { offerId: "17984P2", names: ["Robbie's of Islamorada"] },
  { offerId: "26315P9", names: ["BK Adventure"] },
  { offerId: "105290P10", names: ["Wekiwa Springs State Park"] },
  { offerId: "386845P1", names: ["The Bay Park"] },
  { offerId: "236733P1", names: ["Tampa Riverwalk"] },
  { offerId: "431125P5", names: ["Blue Spring State Park"] },
  { offerId: "5608638P1", names: ["Keys Huka Dive"] },
  // 2026-09-15 — the nightly sweep (cron/experiences-link-health) got an
  // explicit non-ACTIVE status from Viator's product endpoint: dead_confirmed,
  // link_ok:false, fail_count:1. The live quarantine had already pulled both
  // Book buttons (/api/partner/pin-health listed exactly these two as
  // link-dead); this records the verdict so neither code is ever re-pinned.
  // Both names carry a replacement pin above.
  { offerId: "343215P2", names: ["Rainbow Springs State Park"] },
  { offerId: "3170P97", names: ["Fun Spot America"] },
  { offerId: "350214P1", names: ["St. Pete Pier"] },
  // 2026-10-13 — canary run 38437097163 (check-inventory-integrity): wf_experiences
  // row is link_ok:false, fail_count:1 (dead). /api/commerce/go refuses it, so the
  // Pier 60 card painted a Book button whose click could not complete. No
  // replacement pin yet; the card paints no CTA until the owner verifies one.
  { offerId: "298601P1", names: ["Pier 60"] },
]);

// ── THE SERVEABILITY GATE ────────────────────────────────────────────────
//
// Replaces the two-code denylist that used to sit at the top of this file. That
// gate could only ever refuse the two SKUs somebody had typed into it, so the
// 16 pins above rendered a Book button for a product that no longer existed and
// the click 302'd the customer back to our homepage. A denylist answers "is
// this one of the two codes we know about"; the question that protects revenue
// is "does the catalogue still carry this product, and is it alive".
//
// THE THREE OUTCOMES, in the order they are decided:
//   1. absent from the catalogue          -> no CTA        (proven gone)
//   2. present and health says DEAD        -> no CTA        (proven dead)
//   3. present and health says alive or is unknown -> CTA   (serve)
//
// UNKNOWN IS NOT DEAD, and that rule is the whole reason this is a gate rather
// than a filter. A 403, a timeout, a rate limit or a never-probed row is OUR
// failure, not the product's (lib/experienceLinkHealth classifies exactly this
// way). Treating unknown as dead would let one bad Viator afternoon silently
// un-monetize the entire pinned catalogue, which costs more than the defect it
// would be trying to prevent.
//
// WHERE THE CATALOGUE COMES FROM — read this before assuming more than it does.
// Place cards render on the CLIENT from client state, synchronously; there is
// no catalogue in scope there and a gate cannot await one. So this function
// takes the catalogue as an OPTIONAL argument:
//
//   - a caller that HAS catalogue rows (a server route, a cron, a guard) passes
//     one and gets a live existence/health verdict;
//   - a caller that does not gets the RECORDED verdict — RETIRED_VIATOR_PINS,
//     which is the catalogue's own answer from the last audit, plus the HOLD
//     codes.
//
// The recorded verdict is only trustworthy while something keeps it current, so
// the second half of this gate lives in scripts/check-inventory-integrity.mjs:
// it reads production with real credentials and FAILS when a pinned code has no
// catalogue row and is not recorded here.
//
// BE PRECISE ABOUT WHAT THAT BUYS (corrected 2026-09-10 — the first version of
// this comment claimed "a new death becomes a red build before it becomes a
// customer clicking a dead Book button", which was not true and is exactly the
// kind of claim scripts/check-guard-honesty.mjs exists to stop). That sweep
// DETECTS a new death; on its own it does not QUARANTINE one. A red build still
// needs a human to retire the pin and ship, and customers can click in between.
//
// The third half — the one that actually closes that window — is the live
// quarantine: lib/pinHealth.js computes positive death verdicts server-side,
// /api/partner/pin-health serves them, and lib/pinQuarantine.js hands them to
// this gate as `catalog.quarantined`. A product that dies stops painting a CTA
// within one 5-minute cache generation, with no deploy.
//
// So the three are: this ledger (instant, but only as fresh as the last ship),
// the quarantine feed (live, but only for pins the server has judged), and the
// credentialed sweep (the thing that makes a new death impossible to ignore).
// Do not delete the sweep and leave this list behind — on its own the list is a
// cache with no invalidation.
//
// The redirect layer already fails closed for the same three cases
// (lib/commerceProviders resolveOffer: offer-not-found / offer-link-dead). This
// gate is the half that stops the button from being PAINTED, which is the part
// the customer sees.

// Viator HOLD codes — same values as lib/viatorDenylist.js VIATOR_SKU_DENYLIST.
// Still inlined so the homepage chunk does not pull the denylist module and its
// HTML parsers; test-viator-integrity-lock CALLs the denylist against every row
// here, so the two cannot drift without a red build.
const HOLD_CODES = Object.freeze(["236862P2", "22211P1", "3805P8"]);

const RETIRED_CODES = new Set(RETIRED_VIATOR_PINS.map((r) => String(r.offerId).toUpperCase()));
const HOLD_SET = new Set(HOLD_CODES.map((c) => c.toUpperCase()));

/**
 * Build the catalogue view this gate accepts, from wf_experiences rows.
 * Kept here (not in the guard) so the shape the gate reads and the shape a
 * caller builds cannot drift apart.
 *
 * @param {Array<{product_code?:string, link_ok?:boolean|null}>} rows
 * @returns {{has:(code:string)=>boolean, health:(code:string)=>boolean|null}}
 */
export function viatorCatalogFromRows(rows) {
  const m = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const code = String((r && r.product_code) || "").trim().toUpperCase();
    if (!code) continue;
    // link_ok is tri-state: true alive, false proven dead, null never probed.
    m.set(code, r && typeof r.link_ok === "boolean" ? r.link_ok : null);
  }
  return {
    has: (code) => m.has(String(code || "").trim().toUpperCase()),
    health: (code) => {
      const v = m.get(String(code || "").trim().toUpperCase());
      return v === undefined ? null : v;
    },
  };
}

/**
 * Why a pin may or may not be shown. Returned rather than a bare boolean so a
 * caller can log WHICH containment fired — "no CTA" and "no CTA because the
 * product is gone" are different facts to an operator.
 *
 * @param {object|null} row   a PLACE_PARTNER_PICKS row
 * @param {object} [catalog]  optional. Any subset of:
 *   - has(code) -> boolean            existence; a code it does not have is
 *                                     refused as absent-from-catalogue
 *   - health(code) -> true|false|null tri-state; only an explicit false refuses
 *   - quarantined(code) -> boolean    a positive server verdict that this exact
 *                                     code must not serve
 *   `viatorCatalogFromRows()` builds the first two from wf_experiences rows;
 *   `usePinQuarantine()` (lib/pinQuarantine.js) supplies the third, live, in
 *   the browser. The third is deliberately the only one the CLIENT gets: a
 *   quarantine list can only ever remove a named code, whereas an existence
 *   view refuses by OMISSION, so a truncated or empty client-side catalogue
 *   would take every Book button on the site down at once.
 * @returns {{serveable:boolean, reason:string|null}}
 */
export function pinServeability(row, catalog) {
  if (!row) return { serveable: false, reason: "no-pin" };
  // A held offer is one whose own partner page cannot take an order
  // (lib/partnerOfferHolds.js). Checked first, for every provider: the
  // shortcut below trusts non-Viator rows completely, which is how a Tiqets
  // page with nothing to buy kept its button.
  if (isHeldPartnerOffer(row.offerId)) return { serveable: false, reason: "held-partner-offer" };
  if (isQuarantinedPartnerOffer(row.offerId)) return { serveable: false, reason: "quarantined-partner-offer" };
  // Non-Viator pins resolve against their own tables/registries in
  // lib/commerceProviders (wf_deals, the TicketNetwork + CityPASS registries),
  // which apply the same existence and tracking rules at redirect time. This
  // catalogue is Viator's; handing a Viator catalogue to a Tiqets row and
  // finding nothing would be a false death, not a check.
  if (row.provider !== "viator") return { serveable: true, reason: null };

  const code = String(row.offerId || "").trim().toUpperCase();
  if (!code) return { serveable: false, reason: "no-offer-id" };
  if (HOLD_SET.has(code)) return { serveable: false, reason: "hold-denylisted" };
  if (RETIRED_CODES.has(code)) return { serveable: false, reason: "retired-absent-from-catalogue" };

  // The LIVE verdict, when a caller has one. Checked before the existence view
  // because it is the most recent thing anybody knows about this code.
  if (catalog && typeof catalog.quarantined === "function" && catalog.quarantined(code)) {
    return { serveable: false, reason: "quarantined-live-health" };
  }
  if (catalog && typeof catalog.has === "function") {
    if (!catalog.has(code)) return { serveable: false, reason: "absent-from-catalogue" };
    // Explicitly false only. undefined/null is "never probed" and still serves.
    if (typeof catalog.health === "function" && catalog.health(code) === false) {
      return { serveable: false, reason: "catalogue-link-dead" };
    }
  }
  return { serveable: true, reason: null };
}

// THE BEACH RULE, enforced at the one door every consumer walks through
// (IconicPlaceCard, BookingCTA, Detail, detailCta, placeData, guideCta, rails).
// A beach is free sand: a pin on it reads as "buy a ticket to the beach". The
// rule is structural and independent of the data rows, so re-adding a pin for a
// beach cannot bring the CTA back. Two independent signals, either suffices:
//   1. the caller's place is beach-typed / category "beach" (same predicate as
//      affiliates.isNeverBookable's beach half; natural_feature is deliberately
//      NOT used here, it would also strip Egmont Key / Shell Key ferry pins),
//   2. the place NAME is a bare beach name ("Siesta Beach") — callers such as
//      guideCta pass {name} only, no types,
// A named-operator tour is not a bare beach name and stays bookable.
// isBeachName lives in ./beachName.js (no imports) so lib/affiliates.js can use
// it without pulling this pin table into client chunks; re-exported here.
export { isBeachName };
export const isBeachPlace = (place) => !!place && (place.category === "beach"
  || (Array.isArray(place.types) && place.types.some((t) => /(^|_)beach($|_)/i.test(t)))
  || isBeachName(place.name));

export function placePartnerPick(place, catalog, today) {
  if (isBeachPlace(place)) return null;
  const byId = place && place.id ? (BY_ID.get(String(place.id)) || null) : null;
  const name = norm(place && place.name);
  const byName = name ? (BY_NAME.get(name) || null) : null;
  // Place-id wins when both are set and disagree: the live sheet is opened
  // by id. They agree for every row that carries a placeIds list today.
  // A name-only match also has to be in the pick's own region (see homeOf):
  // an id names one place, a name can belong to several.
  const row = byId || (byName && nameMatchIsHome(byName, place) ? byName : null);
  // The serveability gate is the lock, not the comments above the list: a HOLD
  // code, a retired code, or (when the caller supplies a catalogue) a product
  // the catalogue no longer carries cannot become a Book pin, however it got
  // back into PLACE_PARTNER_PICKS.
  if (!row || !pinServeability(row, catalog).serveable) return null;
  // While Game 3 is still on the ET calendar, the Trop pin opens that event
  // page. The stored row stays the venue id so the pin falls back by itself
  // the next Eastern day. `today` freezes the clock for tests.
  const day = today || siteTodayStr();
  if (row.offerId === TROP_VENUE_OFFER_ID && calendarDayStillLive(WS_GAME3_EXPIRES, day)) {
    return { ...row, offerId: WS_GAME3_OFFER_ID, ctaLabel: WS_GAME3_CTA };
  }
  return row;
}

// One offer per card. A founder pin is the Book; the nearby / viaTours
// list must not paint a second earning CTA on the same sheet.
//
// A pin the gate refuses is NOT a pin, so the nearby list opens back up — a
// place whose founder product died falls back to real nearby inventory instead
// of being left with no bookable path at all. Same `catalog` argument, passed
// straight through, so the two surfaces cannot disagree about liveness.
export function nearbyTourListAllowed(place, catalog) {
  return !placePartnerPick(place, catalog);
}
