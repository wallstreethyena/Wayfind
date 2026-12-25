#!/usr/bin/env node
// Location-aware revenue lane: exact products, opaque client ids, honest
// placement. This guard calls the selectors and server resolver; it does not
// merely grep for provider names.

import { readFileSync } from "node:fs";
import { isAwinLive } from "../lib/awin.js";
import { DESTS } from "../lib/experiencesData.js";
import { allIntentPartnerPicks, canReadOwnedExperienceCache, fetchPartnerInventory, INTENT_PARTNER_PICKS, INTENT_PARTNER_RAILS, intentPartnerPick, intentPartnerPicks, inventoryPartnerPick, localPartnerQuery, mergePartnerInventory, normalizePartnerCity, OWNED_EXPERIENCE_DEST_IDS, PARTNER_INVENTORY_CANDIDATE_COUNT, PARTNER_RAIL_RENDER_LIMIT, partnerInventoryEligibleForIntent, partnerInventoryFetchPlan, partnerInventoryRequest, partnerRailInventory, qualifyPartnerInventory, resolvedIntentPartnerPick, resolvedIntentPartnerPicks } from "../lib/intentPartnerPicks.js";
import { PARTNER_OFFER_REGISTRY } from "../lib/partnerOfferRegistry.js";
import { CJ_PARTNER_OFFERS } from "../lib/cjPartners.js";
import { PLACE_PARTNER_PICKS, RETIRED_VIATOR_PINS, pinServeability, placePartnerPick } from "../lib/placePartnerPicks.js";
import { PARTNER_DEAL_COUPONS } from "../lib/partnerDeals.js";
import { UT_PLACE_DEAL_IDS } from "../lib/deals.js";
import { isWegotripProductUrl, PROVIDERS, resolveOffer } from "../lib/commerceProviders.js";
import { rankExperiences } from "../lib/experiencesData.js";
import { cachedExperienceCard, viatorProductCard } from "../lib/viatorProductCard.js";

// v8.19 — Viator place-hook pin: product_codes confirmed in wf_experiences
// with link_ok:true, fail_count:0 on 2026-08-19 (the rail-card monetization
// audit). A code absent here is an unverified hook.
const VIATOR_PLACE_PRODUCT_CODES = {
  "412732P1": "Clear Kayak Ecotour at Robinson Preserve",
  "454941P4": "Robinson Preserve Mangrove Tour",
  "237533P5": "Egmont Key Ferry (Fort De Soto)",
  "3170P97": "Fun Spot Attractions Theme Parks Admission",
  "173028P1": "Clear Kayak Tour of Shell Key Preserve and Tampa Bay Area",
  "324135P3": "Guided E-Bike Tour of Fort De Soto",
  "350236P1": "Golf Cart Tours of Tarpon Springs",
  "20572P1": "Kayak Mangrove Tunnel Manatee Tour Lido Key",
  "87414P4": "Kayak Tour through Mangrove Tunnels",
  "136885P1": "Electric Bike Siesta Key Sunset Tour",
  "136885P3": "Myakka State Park E-bike Safari",
  "203023P2": "Anna Maria Island Dolphin Sunset Boat Tour",
  "454941P3": "Manatee Discovery Tour",
  "298601P1": "Clearwater Sunset Cruise",
  "308814P5": "Kayak Adventure at Caladesi Island",
  "11779P1": "2-Hour Jet Ski Tour of Honeymoon and Caladesi Island",
  "288108P1": "Clear Kayak Tours in Weeki Wachee",
  "343215P2": "Rainbow Springs: Clear Kayak & Snorkel Eco Tour",
  "290298P1": "Silver Springs Tour",
  "65756P5": "Dinoflagellate Bioluminescence Kayak Tour",
  "431125P10": "Everglades National Park Mangrove Wilderness Tour",
  "101001P1": "Snorkeling the Beautiful Reefs of Key Largo",
  "17325KEYYAN": "Dry Tortugas National Park Day Trip by Catamaran from Key West",
  "184792P17": "Clear Kayak Three Sisters Springs & Manatee Tour Of Crystal River",
  "5467P2": "Wild Florida Drive-Thru Safari and Gator Park Admission",
  "350214P1": "4-Hour St. Pete Pier to Egmont Key Experience by Ferry",
  "17984P2": "Island Adventure at Robbie's Marina",
  "68831P1": "Sarasota Mangrove Tunnel Guided Kayak Adventure",
  "26315P9": "Bioluminescence Night Kayaking Tour of Merritt Island Wildlife Refuge",
  "105290P10": "Paddle Board or Clear Kayak and Swim Adventure at Wekiwa Springs",
  "386845P1": "Kayak Paddling Experience at The Bay Park",
  "236733P1": "2 Person Mini Power Boat Rental at Tampa Riverwalk",
  "431125P5": "St. Johns River Cruise - Blue Spring State Park",
  "179637P1": "Little Toot Dolphin Adventure at Clearwater Beach",
  "5608638P1": "Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida",
  // 2026-09-15 replacements for the two dead_confirmed pins (both in
  // RETIRED_VIATOR_PINS, which drops their rows from this table below).
  "169791P1": "Glass Bottom Kayak Eco Tour through Rainbow Springs",
  "242020P5": "Tiki Boat - St. Pete Pier - The Only Authentic Floating Tiki Bar",
  // 2026-11-12 entity-resolution verified pins (live HTTP 302 confirmed via /api/commerce/go).
  "108117P1": "Mangrove Tunnel Kayak Tour (Sea Life Kayak Adventures / Ted Sperling Park)",
  "123164P1": "Clear Kayak Tours in Rock Springs (Get Up And Go Kayaking / Kings Landing)",
  "123164P2": "Bioluminescent Clear Kayak Tours in Titusville (Get Up And Go Kayaking - Merritt Island)",
  "5642110P1": "Historic Ybor City Food and Culture Walking Tour (Ybor City Museum State Park)",  // 2026-12-22 tour companies' own products (supplier line read on viator.com).
  "7336P2": "The 'OG' Manatee Snorkel Tour (River Ventures)",
  "179637P1": "Little Toot Dolphin Adventure at Clearwater Beach",
  "418162P1": "Go Tiki Tours Clearwater floating tiki boat",
  "418162P3": "Go Tiki Tours Tampa floating tiki boat",
  "74256P2": "Dolphin Quest cruise, John's Pass (Dolphin Quest Eco Tours)",
  "294808P2": "St. Pete Dolphin Watching and Shelling Adventure (Coastal Cruises)",
  "49250P3": "Zip Line Adventure over Tampa Bay (Empower Adventures)",
  "184792P18": "Crystal River Clear Kayak Manatee Tour (Clear Kayaking Tours / Paddles Outdoor Rentals)",
  "450865P1": "Manatee Swim Tour (Paddletail Waterfront Adventures)",
  "104184P1": "3hr Manatee Swim Tour (Fun 2 Dive)",
  "107016P1": "Morning Swim and Snorkel with Manatees (American Pro Diving Center)",
  "290298P1": "Silver Springs Glass Bottom Kayak Eco Tour (Get Up And Go Kayaking - Silver Springs)",
  "105290P2": "Orlando Clear Kayak or Paddleboard Tour on Lake Ivanhoe (Epic Paddle Adventures)",
  "317011": "Orlando City Highlights Tour (Gray Line of Orlando)",
  "72655P1": "Dolphin and Wildlife Adventure of St. Augustine (Florida Water Tours)",
  "5046STA_GG": "Haunted Trolley Tour of St Augustine (Ghosts & Gravestones / Historic Tours of America)",
  "35834P1": "Speedboat Sightseeing Adventure of Miami (Thriller Miami)",
  "3587ISLQUESS": "Miami Millionaire's Row Sightseeing Cruise (Island Queen Cruises)",
  "5096MIAHOHO": "Miami Hop-on Hop-off Tour (Big Bus Tours)",
  "316001": "BBQ Dinner and Show with Sightseeing Cruise (Jungle Queen Riverboat)",
  "6273PIRATE": "1-Hour Interactive Pirate Cruise (BlueFoot Pirate Adventures)",
  "191317P1": "Key Largo Coral Reef Glass Bottom Boat Adventure (Key Largo Princess)",
  "246569P4": "Key Largo Two Reef Snorkel Tour (Silent World Dive Center)",
  "203479P2": "Marathon Sandbar Cruise and Sightseeing Adventure (Marathon Mermaid Charters)",
  "64829P1": "Manatee Sightseeing and Wildlife Boat Tour (Manatee Sightsee & Wildlife Adventures)",
  "2642P5": "Key West: All-Inclusive Watersports Adventure with Lunch & Beer (Sunset Watersports Key West)",
  "5046AQUA": "Key West Aquarium Admission (Key West Aquarium)",
  "227144P1": "Airboat Tour of the Everglades National Park (Gator Park)",
  "73780P1": "Skip the Line: Coral Castle Admission Ticket (Coral Castle)",
  "10692P2": "Pérez Art Museum Miami (PAMM) Admission Ticket",
  "15115P9": "The Escape Game Orlando: Epic 60-Minute Adventures on I-Drive",
  "5637256P1": "Orlando Science Center General Admission Ticket",
  "331236P2": "Wizard of OZ Museum tour (The Wizard of Oz Museum & Van Gogh)",
  "188673P1": "Orlando StarFlyer Swing Ride Admission",
  "5046OLDJAIL": "Old Jail Museum Tour in St. Augustine",
  "56105P3": "Medieval Torture Museum with Ghost Hunting and Tiny Art Gallery",
  "5046STA_WAX": "Potter's Wax Museum Admission in St. Augustine",
  "354544P1": "Tampa Bay History Center Admission Ticket",
  "74256P3": "Pirate Adventure Cruise - John's Pass (Royal Conquest Pirate Ship)",
};


let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

const picks = allIntentPartnerPicks();
ok(picks.length >= 20, `the pilot covers at least 20 city+intent placements (got ${picks.length})`);
ok(normalizePartnerCity("Orlando, FL") === "orlando", "Orlando, FL normalizes to the Orlando catalogue");
ok(normalizePartnerCity("New York City") === "new-york", "New York City normalizes to the New York catalogue");
ok(normalizePartnerCity("Bradenton") === "sarasota", "Bradenton shares the Sarasota market catalogue");
ok(normalizePartnerCity("Parrish") === "parrish", "Parrish keeps its own editorial partner catalogue");
ok(normalizePartnerCity("St. Augustine") === "st-augustine", "St. Augustine is its own partner city");
ok(normalizePartnerCity("st augustine") === "st-augustine", "st augustine (no period) aliases to St. Augustine");
ok(normalizePartnerCity("Key West") === "key-west", "Key West is its own partner city");
ok(normalizePartnerCity("Miami") === "miami", "Miami is its own partner city");
ok(normalizePartnerCity("Clearwater") === "clearwater", "Clearwater is its own partner city so SamBoat can sit on that city");
ok(normalizePartnerCity("Tampa") === "tampa", "Tampa keeps its own catalogue after Clearwater split out");
ok(normalizePartnerCity("Las Vegas") === "las-vegas", "Las Vegas is its own partner city");
ok(normalizePartnerCity("Vegas") === "las-vegas", "Vegas aliases only to the Las Vegas catalogue");
ok(intentPartnerPick("Boise", "family") === null, "an unverified city renders no partner pick rather than a generic homepage");
ok(intentPartnerPick("Orlando", "unknown") === null, "an unverified intent renders no partner pick");
ok(localPartnerQuery("Boise, ID", "family") === "Boise family experience", "an uncurated US city produces an intent-specific local inventory query");
ok(localPartnerQuery("Parrish", "food") === "Bradenton food tour culinary tasting cooking class", "restaurant placement asks the verified market for food-led inventory");
ok(localPartnerQuery("your town", "family") === null, "an unresolved location never generates a nationwide guess");
ok(partnerInventoryRequest("Parrish", "best-of")?.query === "Bradenton top attractions", "Parrish searches the nearest verified bookable market instead of a nationwide feed");
ok(partnerInventoryRequest("Parrish", "best-of")?.region === "Sarasota Bradenton Parrish", "Parrish keeps positive local region evidence in the request");
ok(partnerInventoryRequest("Parrish", "best-of")?.destId === "25738", "Parrish uses the verified Sarasota/Bradenton Viator destination id");
ok(partnerInventoryRequest("Parrish", "best-of")?.searchCity === "Bradenton", "Parrish's owned-cache read is the nearest bookable market, not a nationwide dump");
ok(partnerInventoryRequest("Siesta Key", "best-of")?.destId === "25738", "Siesta Key uses the verified Sarasota-market destination id");
ok(partnerInventoryRequest("Longboat Key", "best-of")?.destId === "25738", "Longboat Key uses the verified Sarasota-market destination id");
ok(partnerInventoryRequest("Anna Maria Island", "best-of")?.destId === "25738", "Anna Maria Island uses the verified Sarasota-market destination id");
ok(normalizePartnerCity("Siesta Key") === "sarasota" && normalizePartnerCity("Longboat Key") === "sarasota",
  "Siesta Key and Longboat Key share the Sarasota partner catalogue");
ok(PARTNER_INVENTORY_CANDIDATE_COUNT >= 40 && PARTNER_INVENTORY_CANDIDATE_COUNT <= 50, "the shared fetch asks for a 40–50 candidate window");
ok(PARTNER_RAIL_RENDER_LIMIT === 30, "the shared rail renders at most 30 qualified cards");
ok(OWNED_EXPERIENCE_DEST_IDS.join(",") === DESTS.map((d) => d.destId).join(","),
  "owned experience dest ids stay lockstep with experiencesData.DESTS");
ok(canReadOwnedExperienceCache("25738") && !canReadOwnedExperienceCache("687"),
  "only dests wf_experiences actually partitions by may hit /api/experiences");
{
  const sarasotaPlan = partnerInventoryFetchPlan("Sarasota", "best-of");
  ok(sarasotaPlan?.experiencesUrl.includes("city=Sarasota") && sarasotaPlan.experiencesUrl.includes("limit=48"),
    "Sarasota fetch plan reads owned wf_experiences at the candidate window");
  ok(sarasotaPlan?.toursUrl.includes("destId=25738") && sarasotaPlan.toursUrl.includes("count=12"),
    "Sarasota live search stays dest-scoped and does not enlarge the paid fanout when the cache can fill the rail");
  const orlandoPlan = partnerInventoryFetchPlan("Orlando", "best-of");
  ok(orlandoPlan?.toursUrl.includes("destId=663") && orlandoPlan.experiencesUrl.includes("city=Orlando") && !/25738|Sarasota/.test(orlandoPlan.toursUrl + orlandoPlan.experiencesUrl),
    "Orlando fetch plan cannot request Sarasota inventory");
  ok(partnerInventoryFetchPlan("Boise, ID", "family")?.experiencesUrl === null,
    "an unseeded city never hits /api/experiences (that route would dump every Florida dest)");
}
ok(qualifyPartnerInventory([
  { code: "1P1", title: "Live", image: "https://images.example.test/a.jpg", link_ok: true },
  { code: "1P2", title: "Dead", image: "https://images.example.test/b.jpg", link_ok: false },
  { code: "1P3", title: "No art", image: "" },
]).map((row) => row.code).join(",") === "1P1", "qualifyPartnerInventory drops dead links and imageless rows");
{
  const cached = [
    { code: "KAYAK", title: "Clear Kayak Ecotour at Robinson Preserve", image: "https://images.example.test/kayak.jpg" },
    { code: "LUNCH-KAYAK", title: "Mangrove Kayak Tour with Picnic Lunch", image: "https://images.example.test/lunch-kayak.jpg" },
    { code: "FOOD", title: "Downtown Bradenton Walking Food Tour", image: "https://images.example.test/food.jpg" },
    { code: "CLASS", title: "Fresh Pasta Workshop", image: "https://images.example.test/class.jpg", categories: ["cooking_class"] },
    { code: "SARASOTA-FOOD", title: "Taste of Downtown Sarasota : Local Food, History & Culture Tour", image: "https://images.example.test/sarasota-food.jpg" },
    { code: "FOOD-WINE", title: "Historic District Walk", image: "https://images.example.test/food-wine.jpg", categories: ["Food & Wine"] },
  ];
  ok(!partnerInventoryEligibleForIntent(cached[0], "food") && !partnerInventoryEligibleForIntent(cached[1], "food"),
    "restaurant eligibility rejects kayaks, including an activity that merely includes lunch");
  ok(partnerInventoryEligibleForIntent(cached[2], "food") && partnerInventoryEligibleForIntent(cached[3], "food")
      && partnerInventoryEligibleForIntent(cached[4], "food") && partnerInventoryEligibleForIntent(cached[5], "food")
      && partnerInventoryEligibleForIntent({ title: "Old Town Walk", categories: ["Food & Drink"] }, "food"),
    "restaurant eligibility admits food tours with intervening subjects plus cooking-class, Food & Wine, and Food & Drink taxonomy");
  ok(partnerInventoryEligibleForIntent(cached[0], "date-night"),
    "the restaurant-only gate does not remove valid activity inventory from the date-night sheet");
  const foodRail = resolvedIntentPartnerPicks("Parrish", "food", cached, 10);
  ok(foodRail.map((row) => row.offerId).join(",") === "FOOD,CLASS,SARASOTA-FOOD,FOOD-WINE",
    `an unfiltered owned-cache payload becomes a food-only restaurant rail (got ${foodRail.map((row) => row.offerId).join(",")})`);
  ok(foodRail.every((row) => row.eyebrow === "A local food experience worth booking"),
    "restaurant cards use food-specific copy rather than calling every activity a local date");
}
{
  const calls = [];
  const rows = await fetchPartnerInventory("Parrish", "food", {
    fetch: async (url) => {
      calls.push(url);
      if (url.startsWith("/api/experiences?")) return { ok: true, json: async () => ({ items: [
        { code: "CACHE-KAYAK", title: "Clear Kayak Ecotour", image: "https://images.example.test/cache-kayak.jpg" },
        { code: "CACHE-FOOD", title: "Sarasota Walking Food Tour", image: "https://images.example.test/cache-food.jpg" },
      ] }) };
      if (url.startsWith("/api/viator/tours?")) return { ok: true, json: async () => ({ items: [
        { code: "LIVE-WINE", title: "Local Wine Tasting", image: "https://images.example.test/live-wine.jpg" },
      ] }) };
      return { ok: true, json: async () => ({ items: [] }) };
    },
  });
  ok(calls.some((url) => url.startsWith("/api/experiences?")) && rows.map((row) => row.code).join(",") === "CACHE-FOOD,LIVE-WINE",
    `the shared fetch filters the unfiltered owned cache and live fill before serving restaurant inventory (got ${rows.map((row) => row.code).join(",")})`);
}
ok(partnerInventoryRequest("Boise, ID", "family")?.destId === null, "an unseeded city never borrows another market's destination id");
ok(intentPartnerPick("Parrish", "best-of")?.offerId === "412732P1", "Parrish receives an exact Manatee County product rather than Sarasota's generic pilot pick");
ok(intentPartnerPick("Parrish", "worth-the-drive")?.offerId === "tampa-boat-samboat" && intentPartnerPick("Parrish", "worth-the-drive")?.image,
  "Parrish SamBoat is still the featured worth-the-drive pick and now carries artwork so the card can render");
ok(intentPartnerPick("Orlando", "worth-the-drive")?.offerId === "orlando-drive-kennedy-explore",
  "Orlando featured worth-the-drive stays Kennedy — Rentcars is a complement, not a replacement");
ok(intentPartnerPicks("Orlando", "worth-the-drive").some((row) => row.offerId === "orlando-airport-rentcars"),
  "Orlando worth-the-drive rail adds airport car rental at MCO");
// LANE C (2026-09-15) — every placeable dead partner offer earns an intent-page home.
ok(intentPartnerPicks("Orlando", "worth-the-drive").some((row) => row.offerId === "orlando-best-gatorland-kennedy"),
  "Orlando worth-the-drive rail adds the Gatorland + Kennedy combo");
{
  const orlandoBestOf = intentPartnerPicks("Orlando", "best-of");
  ok(orlandoBestOf.length === 2 && new Set(orlandoBestOf.map((row) => row.offerId)).size === 2,
    `Orlando best-of returns 2 distinct products (got ${orlandoBestOf.map((row) => row.offerId).join(",")})`);
  ok(orlandoBestOf.some((row) => row.offerId === "orlando-best-gocity-pass") && orlandoBestOf.some((row) => row.offerId === "orlando-pass-gocity-explorer"),
    "Orlando best-of keeps the All-Inclusive pass featured and adds the Explorer pass as the rail complement");
}
ok(intentPartnerPicks("Orlando", "budget").some((row) => row.offerId === "orlando-pass-gocity-essentials"),
  "Orlando budget rail adds the cheaper Go City Essentials pass");
ok(intentPartnerPick("Tampa", "tonight")?.offerId === "tampa-tonight-sunset-cruise",
  "Tampa featured tonight pick stays the sunset cruise");
// 2026-09-17: the US Ghost Adventures creatives live on a host that refuses a
// gowayfind.com Referer (403, lib/imageHostPolicy.js), so these picks rendered
// broken images. They stay in the catalogue but are not served until a
// licensed creative replaces the image.
ok(!intentPartnerPicks("Tampa", "tonight").some((row) => row.offerId === "tampa-ghost-usghostadventures"),
  "Tampa tonight rail does not serve the ghost tour while its image host refuses Wayfind pages");
ok(INTENT_PARTNER_RAILS.tampa.tonight.some((row) => row.offerId === "tampa-ghost-usghostadventures"),
  "Tampa tonight rail still carries the ghost tour in its catalogue data");
ok(intentPartnerPick("Tampa", "worth-the-drive")?.offerId === "tampa-drive-clearwater-aquarium",
  "Tampa featured worth-the-drive stays Clearwater Marine Aquarium");
ok(intentPartnerPicks("Tampa", "worth-the-drive").some((row) => row.offerId === "tampa-airport-rentcars"),
  "Tampa worth-the-drive rail adds airport car rental at TPA");
ok(intentPartnerPick("Sarasota", "worth-the-drive")?.offerId === "sarasota-drive-dali-museum",
  "Sarasota featured worth-the-drive stays the Dalí");
ok(intentPartnerPicks("Sarasota", "worth-the-drive").some((row) => row.offerId === "sarasota-airport-rentcars"),
  "Sarasota worth-the-drive rail adds airport car rental at SRQ");
ok(intentPartnerPick("St. Augustine", "tonight") === null && INTENT_PARTNER_PICKS["st-augustine"].tonight.offerId === "staug-ghost-usghostadventures",
  "St. Augustine tonight keeps the verified ghost tour in data but does not serve its refused-host image");
ok(intentPartnerPick("Key West", "tonight") === null && INTENT_PARTNER_PICKS["key-west"].tonight.offerId === "keywest-ghost-usghostadventures",
  "Key West tonight keeps the verified ghost tour in data but does not serve its refused-host image");
ok(intentPartnerPick("Key West", "worth-the-drive")?.offerId === "keywest-boat-samboat",
  "Key West worth-the-drive places the unused SamBoat registry row");
ok(intentPartnerPick("Miami", "worth-the-drive")?.offerId === "miami-boat-samboat",
  "Miami worth-the-drive places the unused SamBoat registry row");
ok(intentPartnerPick("Clearwater", "worth-the-drive")?.offerId === "clearwater-boat-samboat",
  "Clearwater worth-the-drive places the unused SamBoat registry row");
// LANE C (2026-09-15) — every placeable dead partner offer earns an intent-page home.
ok(intentPartnerPick("Clearwater", "family")?.offerId === "clearwater-hook-dolphin-cruise",
  "Clearwater family features the dolphin cruise");
ok(intentPartnerPick("St. Augustine", "best-of")?.offerId === "staugustine-hook-old-town-trolley",
  "St. Augustine best-of features the Old Town Trolley");
ok(intentPartnerPick("Miami", "best-of")?.offerId === "miami-pass-gocity-all-inclusive",
  "Miami best-of features the Go City All-Inclusive pass");
ok(intentPartnerPicks("Miami", "best-of").some((row) => row.offerId === "miami-pass-gocity-explorer"),
  "Miami best-of rail adds the Go City Explorer pass");
ok(intentPartnerPicks("Tampa", "best-of").some((row) => row.offerId === "tampa-hook-golf-cart-tour"),
  "Tampa best-of rail adds the guided golf cart tour");
ok(intentPartnerPicks("New York City", "best-of").some((row) => row.offerId === "nyc-best-city-cards"),
  "New York best-of rail adds the city attraction-passes comparison");
ok(intentPartnerPick("Las Vegas", "tonight")?.offerId === "vegas-shows-caesarsshows",
  "Las Vegas tonight features the verified Caesars shows listing");
ok(!picks.some((row) => row.provider === "awin_caesarsshows" && row.city !== "las-vegas"),
  "Caesars has zero Florida (or other non-Vegas) placements");
{
  const guidesSrc = readFileSync("lib/guides.js", "utf8") + readFileSync("lib/guideCta.js", "utf8");
  ok(!/awin_/.test(guidesSrc), "guides.js / guideCta.js carry no Awin providers — Winter Park Viator proof stays untouched");
  ok(/winter-park-scenic-boat-tour/.test(readFileSync("lib/guides.js", "utf8")),
     "the Winter Park guide slug is still present (probe can find a known positive before trusting the Awin absence)");
}
const parrishRail = intentPartnerPicks("Parrish", "best-of");
ok(parrishRail?.map((row) => row.offerId).join(",") === "412732P1,454941P1,parrish-best-dali-museum,5502818P1", "Parrish receives one compact rail with four distinct exact products");
ok(new Set(parrishRail.map((row) => row.provider)).size >= 2, "the Parrish rail mixes verified providers instead of presenting a Viator-only catalogue");
ok(parrishRail.every((row) => row.image), "every hand-curated rail card has verified product-specific artwork even when live enrichment is unavailable");
ok(rankExperiences(parrishRail).map((row) => row.offerId).join(",") === "454941P1,412732P1,parrish-best-dali-museum,5502818P1", "the mixed-provider rail orders verified products by evidence rather than provider or filing order");
ok(partnerRailInventory([{ code: "412732P1" }, { code: "454941P4" }], intentPartnerPick("Parrish", "best-of"))?.map((row) => row.code).join(",") === "454941P4", "the featured partner product is not repeated in the adjacent rail");
ok(partnerRailInventory([{ code: "412732P1" }, { code: "454941P1" }, { code: "454941P4" }], intentPartnerPicks("Parrish", "best-of"))?.map((row) => row.code).join(",") === "454941P4", "every curated product is removed from the adjacent inventory rail");
const boiseFallback = inventoryPartnerPick("Boise, ID", "family", [{ code: "12345P1", title: "Boise Family Adventure", url: "https://raw.example.test/must-not-be-used" }]);
ok(boiseFallback?.offerId === "12345P1" && boiseFallback?.provider === "viator", "verified local inventory becomes an exact nationwide fallback");
ok(!JSON.stringify(boiseFallback).includes("raw.example.test"), "the nationwide fallback discards the raw provider URL");
ok(resolvedIntentPartnerPick("Orlando", "family", [{ code: "WRONG", title: "Wrong" }])?.offerId === "orlando-family-wonderworks-crayola", "editor-curated city inventory wins over the nationwide fallback");
const boiseRail = resolvedIntentPartnerPicks("Boise, ID", "family", [
  { code: "B1P1", title: "Boise River Family Float", image: "https://images.example.test/float.jpg", rating: 4.9, reviews: 80 },
  { code: "B2P1", title: "Boise Discovery Walk" },
]);
ok(boiseRail.length === 2 && boiseRail.every((row) => row.provider === "viator"), "an uncurated city receives a local multi-card rail from verified inventory");
ok(boiseRail[0]?.image === "https://images.example.test/float.jpg" && boiseRail[0]?.rating === 4.9, "inventory presentation data enriches a rail without exposing its outbound URL");
const rankedRail = rankExperiences([
  { title: "Lower evidence", rating: 4.2, reviews: 30 },
  { title: "Unrated local pick" },
  { title: "Highest evidence", rating: 4.9, reviews: 300 },
]);
ok(rankedRail.map((row) => row.title).join(",") === "Highest evidence,Lower evidence,Unrated local pick", "the shared bookable rail orders rated products strongest-first and leaves unrated products last");
const enrichedInventory = mergePartnerInventory(
  [{ code: "412732P1", title: "Search title", rating: 4.8, reviews: 50 }],
  [{ code: "412732P1", title: "Exact title", image: "https://images.example.test/exact.jpg", rating: 4.9, reviews: 200 }, { code: "454941P1", image: "https://images.example.test/sunset.jpg" }]
);
ok(enrichedInventory.length === 2 && enrichedInventory[0]?.image?.includes("exact.jpg") && enrichedInventory[1]?.code === "454941P1", "exact curated metadata enriches search hits and appends products outside the search window");
const fallbackArt = resolvedIntentPartnerPicks("Parrish", "best-of", [{ code: "412732P1", title: "Search title" }], 4)[0];
ok(fallbackArt?.image?.includes("Robinson-Preserve-Clear-Kayak") && fallbackArt?.reviews === 57, "an incomplete live row cannot erase a curated card's verified fallback art or evidence");
const liveCard = viatorProductCard({ productCode: "454941P1", status: "ACTIVE", title: "Sunset Kayak", images: [{ variants: [{ width: 200, url: "https://images.example.test/small.jpg" }, { width: 720, url: "https://images.example.test/verified.jpg" }] }], reviews: { combinedAverageRating: 4.9, totalReviews: 120 }, duration: { fixedDurationInMinutes: 120 } });
ok(liveCard?.image?.includes("verified.jpg") && liveCard?.duration === "2h", "the official product-detail mapper selects verified card artwork and duration");
ok(cachedExperienceCard({ product_code: "5502818P1", image: "https://images.example.test/cache.jpg", duration_min: 90 })?.duration === "1h 30m", "the verified inventory cache maps exact product art without exposing a destination URL");

const partnerComponentSrc = readFileSync("app/components/IntentPartnerPick.js", "utf8");
const intentPageSrc = readFileSync("app/components/IntentPageClient.js", "utf8");
const curatedRouteSrc = readFileSync("app/api/viator/curated/route.js", "utf8");
const clientSrc = readFileSync("lib/intentPartnerPicks.js", "utf8") + partnerComponentSrc;
ok(!/(?:www\.)?(?:viator\.com|tiqets\.com|ticketnetwork\.com|klook\.com)|tp\.media\/r\?/.test(clientSrc), "client placement code contains no raw affiliate destination URL");
ok(!/https?:\/\/(?:www\.)?(?:usghostadventures\.com|samboat\.com|rentcars\.com|caesars\.com|awin1\.com)\//.test(clientSrc),
  "client pick catalogue contains no raw Awin advertiser or redirect-network destination URL (asset CDNs are not destinations)");
ok(/commerceHref\(/.test(clientSrc), "the client links through Wayfind's commerce redirect");
ok(/rel="sponsored noopener nofollow"/.test(clientSrc), "every rendered link is explicitly sponsored and nofollow");
ok(!/earn a commission/i.test(clientSrc) && /\{AFFILIATE_DISCLOSURE_TEXT\}/.test(partnerComponentSrc), "the rail renders the shared visible disclosure; the sentence stays in one module");
ok(/Bookable highlights near \{city\}/.test(partnerComponentSrc), "curated and inventory products share the Bookable highlights heading");
ok(/flex: "0 0 200px"/.test(partnerComponentSrc) && /height: 86/.test(partnerComponentSrc), "the unified rail uses the established compact bookable-card dimensions");
ok(/data-bookable-card-media/.test(partnerComponentSrc) && /if \(!pick\.image/.test(partnerComponentSrc) && !/Wayfind bookable/.test(partnerComponentSrc), "every compact card requires real artwork and never substitutes a placeholder panel");
ok(/>Affiliate links<\//.test(partnerComponentSrc) && /\{AFFILIATE_DISCLOSURE_TEXT\}/.test(partnerComponentSrc) && /data-partner-badge/.test(partnerComponentSrc) && /via \{pick\.merchant\}/.test(partnerComponentSrc), "the rail labels affiliate links in visible text and identifies each provider on its card");
ok(/evidenceScore\(b(?:, hour)?\) - evidenceScore\(a(?:, hour)?\)/.test(partnerComponentSrc), "the unified rail ranks the complete mixed-provider list by evidence");
ok(/railRef\.current/.test(partnerComponentSrc) && /rail\.scrollLeft = 0/.test(partnerComponentSrc) && /\[city, intent\]/.test(partnerComponentSrc), "changing city or intent resets the horizontal rail to its strongest-ranked first card");
ok(!/minHeight: 290|Bookable around \{city\}/.test(partnerComponentSrc), "the oversized standalone partner-card treatment is gone");
ok(!/ViatorRail|partnerRailInventory|<CouponStrip/.test(intentPageSrc), "intent sheets render one unified commerce rail rather than adjacent affiliate or coupon rails");
ok(/\/api\/deals\?category=/.test(partnerComponentSrc) && /couponsForIntent/.test(partnerComponentSrc), "the unified sheet rail mixes network offers and local coupons with bookable products");
ok(/fetchPartnerInventory\(/.test(intentPageSrc), "intent sheets use the shared inventory fetch rather than a parallel 12-cap copy");
ok(/\/api\/viator\/curated\?/.test(readFileSync("lib/intentPartnerPicks.js", "utf8")) && /mergePartnerInventory/.test(readFileSync("lib/intentPartnerPicks.js", "utf8")),
  "the shared fetch still enriches exact curated products even when they fall outside the broad search window");
ok(/\/api\/experiences\?/.test(readFileSync("lib/intentPartnerPicks.js", "utf8")),
  "owned dests read verified wf_experiences through /api/experiences");
ok(/PARTNER_RAIL_RENDER_LIMIT/.test(partnerComponentSrc) && /slice\(0, PARTNER_RAIL_RENDER_LIMIT\)/.test(partnerComponentSrc),
  "the rail caps rendered cards at the shared render limit after ranking");
ok(/PARTNER_INVENTORY_CANDIDATE_COUNT/.test(partnerComponentSrc) && !/resolvedIntentPartnerPicks\([^)]*,\s*12\s*\)/.test(partnerComponentSrc),
  "the rail asks for the candidate window; the 12-pick selector cap is gone");
ok(/partner\/products\/\$\{encodeURIComponent\(code\)\}/.test(curatedRouteSrc) && !/productUrl|product_url/.test(curatedRouteSrc), "the server uses Viator's exact-product endpoint for presentation data and never returns a raw destination URL");

const placeClientSrc = readFileSync("lib/placePartnerPicks.js", "utf8") + readFileSync("app/components/IconicPlaceCard.js", "utf8");
ok(!/https?:\/\//.test(placeClientSrc), "landmark hooks contain no raw destination URLs");
ok(placePartnerPick({ name: "The Dalí Museum" })?.offerId === "tampa-date-dali-museum", "a cultural place resolves to its exact verified product");
// 2026-09-10 CONTAINMENT. 236733P1 (the mini-boat product that named the
// Riverwalk) is absent from wf_experiences, so this line used to assert that a
// dead product still painted a Book button — and clicking it resolved
// offer-not-found and 302'd the customer back to our homepage. The property
// this assertion has always defended is that the Riverwalk never wears a
// product which does not name it; null defends that strictly harder than any
// code could. Re-pointed, not deleted, and paired with the REASON so a row
// quietly disappearing from PLACE_PARTNER_PICKS cannot pass as containment.
ok(placePartnerPick({ name: "Tampa Riverwalk" }) === null,
  "Tampa Riverwalk paints no Book CTA — a missing button beats one that sends the customer home");
ok(pinServeability({ provider: "viator", offerId: "236733P1" }).reason === "retired-absent-from-catalogue",
  "…and 236733P1 is refused for the recorded catalogue reason, not by accidental deletion");
ok(placePartnerPick({ name: "Florida Aquarium Bar" }) === null, "place matching is exact, not a revenue-seeking substring match");
// v8.22 (owner reversal, 2026-08-19: "it doesn't have to have so many letters
// — be more concise"): the VISIBLE label is now the short "🎟️ Tickets ·
// {merchant} ↗"; the full partner disclosure moved to the anchor's aria-label
// and title. Re-pointed, not deleted — the guard now asserts all three parts
// of the new contract instead of the retired long copy.
// v8.29 — the visible label was restyled from a bare anchor into a designed
// ticket chip (WF_PLACE_CARD_CSS .wf-ticket-pill), so the literal
// "🎟️ Tickets · {partner.merchant} ↗" this pinned no longer exists. What the
// guard is FOR is the disclosure contract, not the punctuation: a visible
// label that says Tickets and names the merchant, the full partner
// disclosure in aria-label and title, and rel="sponsored". Pinned to those.
ok(/aria-label=\{`Partner \$\{partner\.product === \"tour\" \? \"tours\" : partner\.product === \"transfer\" \? \"transfers\" : partner\.product === \"storage\" \? \"luggage storage\" : \"tickets\"\} for \$\{place\.name\} via \$\{partner\.merchant\}`\}/.test(placeClientSrc)
  && /\{partner\.product === "tour" \? "Tours" : partner\.product === "transfer" \? "Transfers" : partner\.product === "storage" \? "Storage" : "Tickets"\}/.test(placeClientSrc)
  && /\{partner\.merchant\}/.test(placeClientSrc)
  && /Wayfind may earn a commission; rankings never change\./.test(placeClientSrc)
  && /rel="sponsored nofollow noopener"/.test(placeClientSrc),
  "global place cards disclose exact partner ticket links: visible label names the merchant + full aria/title disclosure + sponsored rel");
// This table is the record of what was CONTENT-verified in wf_experiences, so a
// code the 2026-09-09 audit proved absent must not still read as "live-verified"
// here — otherwise re-pinning a dead SKU would sail through the assertion below.
// Derived from RETIRED_VIATOR_PINS rather than retyped, so retiring another pin
// updates this automatically instead of waiting for someone to remember.
let retiredDropped = 0;
for (const r of RETIRED_VIATOR_PINS) {
  if (VIATOR_PLACE_PRODUCT_CODES[r.offerId] !== undefined) { delete VIATOR_PLACE_PRODUCT_CODES[r.offerId]; retiredDropped++; }
}
ok(retiredDropped === RETIRED_VIATOR_PINS.length,
  `every retired pin was present in the verified-code table and has been dropped from it (${retiredDropped}/${RETIRED_VIATOR_PINS.length}) — a mismatch means the two records have drifted`);

for (const row of PLACE_PARTNER_PICKS) {
  if (row.provider === "undercover_tourist") {
    // UT hooks resolve against wf_deals (table-backed provider, cron
    // health-checked). The registry cannot vouch for them; the hand-verified
    // pin in lib/deals.js does — read live from wf_deals 2026-08-11, all
    // active + link_ok. An id absent from the pin is an unverified hook.
    ok(!!UT_PLACE_DEAL_IDS[row.offerId], `${row.offerId} UT place hook is pinned to a hand-verified wf_deals row`);
  } else if (row.provider === "viator") {
    // v8.19 — Viator place hooks resolve by product_code against
    // wf_experiences (PROVIDERS.viator table lookup with link_ok/fail_count
    // health), the same path intentPartnerPicks' viator rows already use.
    // The registry cannot vouch for them; this pin does — read live from
    // wf_experiences 2026-08-19, every code link_ok:true, fail_count:0.
    ok(!!VIATOR_PLACE_PRODUCT_CODES[row.offerId], `${row.offerId} viator place hook is pinned to a live-verified wf_experiences product_code`);
  } else {
    ok(PARTNER_OFFER_REGISTRY[row.offerId]?.provider === row.provider, `${row.offerId} landmark hook agrees with the server registry`);
  }
}

// v6.98 — the 2026-08-11 CJ expansion, asserted ON THE CALL where possible.
ok(placePartnerPick({ name: "Amalie Arena" })?.offerId === "tampa-venue-amalie-arena", "an FL arena resolves to its title-verified TicketNetwork venue page");
ok(placePartnerPick({ name: "Magic Kingdom Park" })?.provider === "undercover_tourist", "a Disney park card hooks the UT discounted-tickets row");
ok(placePartnerPick({ name: "Hard Rock Live" }) === null, "the unqualified Hard Rock Live name matches nothing (Hollywood FL has one too — booking-integrity law)");
ok(placePartnerPick({ name: "SeaWorld San Antonio" }) === null, "an out-of-market park name matches nothing");
{
  // ticketnetwork moved off the dark tp.media wrapper onto the verified CJ dlg
  // form. Execute the provider: the resolved dest must be a tracked CJ URL
  // carrying our PID, for both the pre-existing Van Wezel offer (which the
  // dark wrapper silently broke) and a new venue offer.
  for (const oid of ["sarasota-date-van-wezel", "tampa-venue-amalie-arena"]) {
    const r = await resolveOffer("ticketnetwork", oid);
    ok(!r.error && /anrdoezrs\.net\/links\/101643573\/type\/dlg\//.test(r.dest || ""), `ticketnetwork ${oid} resolves through the verified CJ deep link (got ${r.error || r.dest})`);
  }
}

for (const deal of PARTNER_DEAL_COUPONS) {
  ok(deal.badge === "Provider deal", `${deal.id} uses a durable deal label rather than a stale percentage`);
  // RE-AIMED 2026-08-07: this pinned verifiedOn/expires as two literal dates,
  // which meant ANY legitimate renewal went red (pin-the-literal fragility -
  // the same class the repo's own re-anchor notes call out). The invariant it
  // always meant: every partner deal FAILS CLOSED on a bounded verification
  // window. Asserted as dates now: well-formed, expiry strictly after the
  // verification, and never more than 21 days of unverified life (the registry
  // renews on a <=17-day cadence; 21 is the hard ceiling, not the target).
  ok(/^\d{4}-\d{2}-\d{2}$/.test(deal.verifiedOn || "") && /^\d{4}-\d{2}-\d{2}$/.test(deal.expires || ""), `${deal.id} carries real verifiedOn/expires dates`);
  {
    const spanDays = (Date.parse(deal.expires) - Date.parse(deal.verifiedOn)) / 86400000;
    ok(spanDays > 0 && spanDays <= 21, `${deal.id} fails closed on a bounded verification window (${spanDays} days from ${deal.verifiedOn} to ${deal.expires})`);
  }
  ok(!deal.image, `${deal.id} does not invent or crop a generic coupon image`);
  ok(PARTNER_OFFER_REGISTRY[deal.commerce.offerId]?.provider === deal.commerce.provider, `${deal.id} resolves to the server-side exact product`);
  ok(/^\/api\/commerce\/go\?/.test(deal.url || ""), `${deal.id} links through Wayfind rather than exposing the partner destination`);
}

// Two shapes of curated pick coexist in INTENT_PARTNER_PICKS:
//  - Travelpayouts-family (tiqets/klook/ticketnetwork): a synthetic offerId
//    mapped to a hand-pasted destination in PARTNER_OFFER_REGISTRY, resolved
//    through the tp.media wrapper.
//  - viator: the offerId IS a live Viator product_code (2026-08-01, Sarasota
//    coverage-gap fill) and resolves against OUR wf_experiences table — the
//    same live-verified path PROVIDERS.viator already serves for the
//    un-curated inventoryPartnerPick() fallback. It deliberately has NO
//    registry row: a row here would shadow the live table lookup instead of
//    proving it.
// LANE E (2026-09-16): wegotrip joins the Travelpayouts family — same
// PARTNER_OFFER_REGISTRY + tp.media wrapper shape as tiqets/klook/gocity, so
// the shared validation branch below (registry row exists, dest is an
// absolute non-homepage http(s) URL, resolveOffer reaches tp.media) applies
// unchanged. It gets ONE extra check below (isWegotripProductUrl), since a
// non-homepage path is not by itself proof of a real product page.
const TP_FAMILY = new Set(["tiqets", "klook", "ticketnetwork", "gocity", "wegotrip"]);

const ids = new Set();
for (const p of picks) {
  ok(!ids.has(p.offerId), `${p.offerId} is unique across placements`);
  ids.add(p.offerId);
  ok(!!PROVIDERS[p.provider], `${p.offerId} uses a redirect-enabled provider`);
  ok(!!p.title && !!p.reason && !!p.eyebrow && !!p.cta, `${p.offerId} has decision-useful copy and a CTA`);

  if (TP_FAMILY.has(p.provider)) {
    const row = PARTNER_OFFER_REGISTRY[p.offerId];
    ok(!!row, `${p.city}/${p.intent} resolves to a server-side registry row`);
    ok(row?.provider === p.provider, `${p.offerId} provider agrees across client metadata and server registry`);
    let dest = null;
    try { dest = new URL(row?.destination || ""); } catch {}
    ok(!!dest && /^https?:$/.test(dest.protocol), `${p.offerId} has an absolute http(s) destination`);
    ok(!!dest && dest.pathname !== "/", `${p.offerId} is a specific product/venue path, not a provider homepage`);
    if (p.provider === "wegotrip") {
      ok(isWegotripProductUrl(row?.destination || ""), `${p.offerId} registry destination is an exact WeGoTrip PRODUCT page (city-page/homepage refused), called via isWegotripProductUrl`);
    }
    const resolved = await resolveOffer(p.provider, p.offerId);
    if (p.provider === "ticketnetwork") {
      // 2026-08-11: ticketnetwork moved from the (never-lit) tp.media wrapper
      // to the verified CJ dlg form — the protection moves with it.
      ok(!resolved.error && /^https:\/\/www\.anrdoezrs\.net\/links\/101643573\/type\/dlg\//.test(resolved.dest || ""), `${p.offerId} resolves through the verified CJ dlg deep link (got ${resolved.error || resolved.dest})`);
    } else {
      ok(!resolved.error && /^https:\/\/tp\.media\/r\?/.test(resolved.dest || ""), `${p.offerId} resolves through the verified Travelpayouts wrapper (got ${resolved.error || resolved.dest})`);
    }
  } else if (p.provider === "viator") {
    ok(!PARTNER_OFFER_REGISTRY[p.offerId], `${p.offerId} is a live Viator product_code and must not also carry a shadowing registry row`);
    ok(/^\d+P\d+$/.test(p.offerId), `${p.offerId} looks like a real Viator product_code (####P#), not a synthetic key`);
    // Exercise the real table-backed resolver deterministically. CI intentionally
    // has no production Supabase credentials; making this guard depend on them
    // turned an otherwise hermetic redirect test into a deployment-environment
    // test. The injected row still crosses both resolver gates (lookup + host
    // allowlist), while the negative control below proves missing credentials
    // fail closed instead of leaking a guessed/raw destination.
    const resolved = await resolveOffer("viator", p.offerId, {
      env: () => ({ url: "https://wayfind-guard.invalid", key: "guard-key" }),
      fetch: async () => ({
        ok: true,
        json: async () => [{ product_code: p.offerId, product_url: `https://www.viator.com/tours/Wayfind/${p.offerId}` }],
      }),
    });
    ok(!resolved.error && /^https:\/\/www\.viator\.com\//.test(resolved.dest || ""), `${p.offerId} resolves through the table-backed Viator path (got ${resolved.error || resolved.dest})`);
  } else if (p.provider === "ticketsmarter") {
    const row = CJ_PARTNER_OFFERS[p.offerId];
    ok(row?.provider === p.provider, `${p.offerId}: verified CJ advertiser offer`);
    const resolved = await resolveOffer(p.provider, p.offerId, { subId: "intent_partner" });
    ok(!resolved.error && /^https:\/\/www\.kqzyfj\.com\/click-101643573-15735296\?/.test(resolved.dest || ""), `${p.offerId}: verified TicketSmarter earning creative`);
    const url = new URL(resolved.dest);
    ok(url.searchParams.get("url") === row.destination && url.searchParams.get("sid") === "intent_partner", `${p.offerId}: exact destination and surface`);
  } else if (p.provider === "citypass") {
    ok(!PARTNER_OFFER_REGISTRY[p.offerId], `${p.offerId} resolves from the dedicated CityPASS destination registry, not a shadow row`);
    const resolved = await resolveOffer("citypass", p.offerId);
    ok(!resolved.error && /^https:\/\/www\.anrdoezrs\.net\/links\//.test(resolved.dest || ""), `${p.offerId} resolves through the verified CJ wrapper (got ${resolved.error || resolved.dest})`);
    ok(/\/sid\/intent_partner\/https:\/\/www\.citypass\.com\//.test(resolved.dest || ""), `${p.offerId} preserves the verified CityPASS destination behind the tracked redirect`);
  } else if (String(p.provider).startsWith("awin_")) {
    // AWIN NEEDS ITS OWN PATH, and the reason is specific: awin1.com/cread.php
    // redirects correctly whether or not we are approved, so an Awin pick that
    // is merely "not broken" can still earn nothing forever with no runtime
    // symptom. Resolving it end-to-end is the only way to prove the tracked
    // wrapper is actually built rather than fallen through to the raw URL.
    const key = String(p.provider).slice("awin_".length);
    ok(!!PARTNER_OFFER_REGISTRY[p.offerId], `${p.offerId} must have a hand-verified registry row — Awin destinations are never templated`);
    const resolved = await resolveOffer(p.provider, p.offerId);
    ok(!resolved.error && /^https:\/\/www\.awin1\.com\/cread\.php\?/.test(resolved.dest || ""),
       `${p.offerId} resolves through the tracked Awin wrapper (got ${resolved.error || resolved.dest})`);
    ok(/[?&]awinmid=\d+/.test(resolved.dest || ""), `${p.offerId} carries an awinmid — without it the click is unattributed and pays nothing`);
    ok(/[?&]awinaffid=\d+/.test(resolved.dest || ""), `${p.offerId} carries our awinaffid`);
    ok(/[?&]ued=https%3A%2F%2F/.test(resolved.dest || ""), `${p.offerId} preserves the verified destination behind the tracked redirect`);
    {
      let host = "";
      try { host = new URL(PARTNER_OFFER_REGISTRY[p.offerId].destination).hostname.replace(/^www\./, ""); } catch { host = ""; }
      ok(!!host && !new RegExp(host.replace(/\./g, "\\.")).test(String(resolved.dest || "").split("ued=")[0]),
         `${p.offerId} must not hand out the RAW advertiser URL — that is the silent no-commission failure`);
    }
    ok(!!p.image, `${p.offerId} Awin pick has artwork — IntentPartnerPick drops image-less cards`);
    ok(isAwinLive(key), `${p.offerId} is wired to awin_${key}, which must be an APPROVED programme`);
    if (p.provider === "awin_caesarsshows") {
      ok(p.city === "las-vegas", `${p.offerId} Caesars placement is Vegas-only (got ${p.city})`);
    }
  } else {
    ok(false, `${p.offerId} uses provider "${p.provider}", which this guard has no validation path for yet`);
  }
}

// ── NO DUPLICATE KEYS in INTENT_PARTNER_PICKS ─────────────────────────────
// A duplicated `intent:` key inside one city's Object.freeze({...}) is not a
// syntax error — the second literal silently overwrites the first, and
// `includes`/`some` on the parsed module can't tell 1 occurrence from 2 (see
// CLAUDE.md's "count it" rule). So this counts SOURCE occurrences per city
// and cross-checks that count against the RUNTIME object's key count: if a
// city's source declares an intent twice, Object.keys() on the parsed module
// comes back one short of the source scan, and that mismatch is the tell.
{
  const src = readFileSync("lib/intentPartnerPicks.js", "utf8");
  const body = src.match(/export const INTENT_PARTNER_PICKS = Object\.freeze\(\{([\s\S]*?)\n\}\);/)?.[1] || "";
  ok(body.length > 500, "INTENT_PARTNER_PICKS source block was found for the duplicate-key scan");
  const cityRe = /^ {2}(?:"([\w-]+)"|([\w-]+)): Object\.freeze\(\{/gm;
  const cityStarts = [];
  for (let m; (m = cityRe.exec(body)); ) cityStarts.push({ city: m[1] || m[2], bodyStart: cityRe.lastIndex });
  ok(cityStarts.length >= 8, `found city blocks to scan (got ${cityStarts.length})`);
  for (let i = 0; i < cityStarts.length; i++) {
    const { city, bodyStart } = cityStarts[i];
    const block = body.slice(bodyStart, i + 1 < cityStarts.length ? cityStarts[i + 1].bodyStart : body.length);
    const keyRe = /^ {4}(?:"([\w-]+)"|([\w-]+)):\s*(?:pick|artPick)\(/gm;
    const keys = [];
    for (let km; (km = keyRe.exec(block)); ) keys.push(km[1] || km[2]);
    const distinctKeys = new Set(keys).size;
    const runtimeKeys = Object.keys(INTENT_PARTNER_PICKS[city] || {}).length;
    ok(keys.length > 0, `${city} has at least one intent key to scan`);
    ok(distinctKeys === keys.length,
      `INTENT_PARTNER_PICKS.${city} declares no duplicate intent key in source (found: ${keys.join(", ")})`);
    ok(distinctKeys === runtimeKeys,
      `INTENT_PARTNER_PICKS.${city} source key count (${distinctKeys}) agrees with the parsed runtime object (${runtimeKeys}) — a mismatch means a duplicate silently overwrote a sibling key`);
  }
}

const viatorWithoutEnv = await resolveOffer("viator", "412732P1", { env: () => null });
ok(viatorWithoutEnv.error === "no-supabase-env" && !viatorWithoutEnv.dest, "Viator resolution fails closed when catalogue credentials are unavailable");

// Negative controls: prove the registry cannot be used as an open redirect or
// as a cross-provider id oracle.
const missing = await resolveOffer("tiqets", "not-a-real-offer");
ok(missing.error === "offer-not-found", "an unknown curated offer fails closed");
const crossed = await resolveOffer("klook", "nyc-family-amnh");
ok(crossed.error === "offer-not-found", "an offer id cannot be resolved through a different provider");

for (const row of parrishRail.filter((pick) => pick.provider !== "viator")) {
  ok(PARTNER_OFFER_REGISTRY[row.offerId]?.provider === row.provider, `${row.offerId} has an exact server-side deep-link registry row`);
  const resolved = await resolveOffer(row.provider, row.offerId);
  const wrapRx = row.provider === "ticketnetwork" ? /^https:\/\/www\.anrdoezrs\.net\/links\/101643573\/type\/dlg\// : /^https:\/\/tp\.media\/r\?/;
  ok(!resolved.error && wrapRx.test(resolved.dest || ""), `${row.offerId} resolves through its tracked wrapper`);
}

if (fail.length) {
  console.error("check-intent-partner-picks: FAIL");
  fail.forEach((m) => console.error("  - " + m));
  process.exit(1);
}
console.log(`check-intent-partner-picks: OK — ${pass} assertions across ${picks.length} exact city+intent placements`);
