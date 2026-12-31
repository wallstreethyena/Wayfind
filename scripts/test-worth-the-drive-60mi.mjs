#!/usr/bin/env node
// scripts/test-worth-the-drive-60mi.mjs — locks Option B ("Worth the drive,
// within 60 mi") across lib/dealsData.js, lib/menuPartnerOffers.js,
// app/api/partner/menu-offers/route.js, and UnifiedBrowseCommerceRail.js:
//   1. Original failure: a >radiusMi attraction (LEGOLAND ~53 mi from Parrish)
//      never appears under "Bookable near <city>" at radiusMi=17; it renders
//      in "Worth the drive, within 60 mi" with its true straight-line distance.
//   2. Healthy controls: verified nearby places (<=radiusMi) stay under
//      "Bookable near <city>", Busch Gardens (~31 mi) moves from driveCards to
//      nearCards when radiusMi rises from 17 to 32, and LEGOLAND moves into
//      nearCards at radiusMi=60.
//   3. Missing/city-center coords: "orlando" city-center deal, all current
//      MENU_PARTNER_OFFERS city-centroid rows, and unlocated Viator tours carry
//      coordVerified=false, expose NO display distance, and never enter
//      nearCards; missing user lat/lng returns empty.
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  DEAL_COORDS,
  CITY_CENTER_DEAL_KEYS,
  dealCoordInfo,
  attachDealDistance,
  buildRails,
  geoFilterDeals,
} from "../lib/dealsData.js";
import { menuPartnerOffersFor } from "../lib/menuPartnerOffers.js";
import { GET as menuOffersGet } from "../app/api/partner/menu-offers/route.js";

const ROOT = process.cwd();
let pass = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  pass += 1;
};

const PARRISH = { lat: 27.5859, lng: -82.4254 };
const TAMPA = { lat: 27.944, lng: -82.445 };

// ── 1. lib/dealsData.js coordinate provenance & distance ────────────────────
ok(CITY_CENTER_DEAL_KEYS.has("orlando"), "CITY_CENTER_DEAL_KEYS flags 'orlando' city-center centroid");
ok(DEAL_COORDS["legoland florida"] && DEAL_COORDS["busch gardens tampa bay"], "positive control: LEGOLAND and Busch Gardens have entries in DEAL_COORDS");

const legolandDeal = { id: "ut-lego", provider: "undercover_tourist", title: "LEGOLAND Florida", maps_to: "legoland florida", scope: "local", image_url: "https://example.com/lego.jpg", subcategory: "theme_parks" };
const buschDeal = { id: "ut-busch", provider: "undercover_tourist", title: "Busch Gardens Tampa Bay", maps_to: "busch gardens tampa bay", scope: "local", image_url: "https://example.com/busch.jpg", subcategory: "theme_parks" };
const orlandoCityDeal = { id: "ut-orl", provider: "undercover_tourist", title: "Orlando Pass", maps_to: "orlando", scope: "local", image_url: "https://example.com/orl.jpg", subcategory: "theme_parks" };
const nationalDeal = { id: "ut-nat", provider: "undercover_tourist", title: "Car Rental", maps_to: null, scope: "national", image_url: "https://example.com/car.jpg", subcategory: "car_rental" };
const unmappedDeal = { id: "ut-miss", provider: "undercover_tourist", title: "Mystery Park", maps_to: "unknown park", scope: "local", image_url: "https://example.com/miss.jpg", subcategory: "theme_parks" };

const legoInfo = dealCoordInfo(legolandDeal, PARRISH.lat, PARRISH.lng);
ok(legoInfo.coordVerified === true && Number.isFinite(legoInfo.distMi) && legoInfo.distMi > 52 && legoInfo.distMi < 54, `LEGOLAND straight-line distance from Parrish is ~53 mi (got ${legoInfo.distMi})`);

const buschInfo = dealCoordInfo(buschDeal, PARRISH.lat, PARRISH.lng);
ok(buschInfo.coordVerified === true && Number.isFinite(buschInfo.distMi) && buschInfo.distMi > 30 && buschInfo.distMi < 32, `Busch Gardens straight-line distance from Parrish is ~31 mi (got ${buschInfo.distMi})`);

// City-center "orlando" key is never treated as verified attraction distance.
const orlInfo = dealCoordInfo(orlandoCityDeal, 28.5384, -81.3789);
ok(orlInfo.coordVerified === false && orlInfo.distMi === null, "city-center 'orlando' deal reports coordVerified=false and distMi=null");

// Missing coords, national deals, and missing user lat/lng never invent distances.
ok(dealCoordInfo(unmappedDeal, PARRISH.lat, PARRISH.lng).coordVerified === false && dealCoordInfo(unmappedDeal, PARRISH.lat, PARRISH.lng).distMi === null, "unmapped local deal reports coordVerified=false and distMi=null");
ok(dealCoordInfo(nationalDeal, PARRISH.lat, PARRISH.lng).coordVerified === false && dealCoordInfo(nationalDeal, PARRISH.lat, PARRISH.lng).distMi === null, "national deal reports coordVerified=false and distMi=null");
ok(dealCoordInfo(legolandDeal, NaN, NaN).coordVerified === false && dealCoordInfo(legolandDeal, NaN, NaN).distMi === null, "missing user lat/lng reports coordVerified=false and distMi=null");
ok(geoFilterDeals([legolandDeal, buschDeal, unmappedDeal], NaN, NaN).length === 0, "geoFilterDeals drops all local deals when user lat/lng are missing");

// buildRails / shape preserves distMi + coordVerified for verified deals and nulls city-center/national.
const built = buildRails(
  [legolandDeal, orlandoCityDeal, nationalDeal].map((row) => attachDealDistance(row, PARRISH.lat, PARRISH.lng)),
  { undercover_tourist: { label: "Undercover Tourist" } },
);
const builtItems = built.flatMap((r) => r.items);
const shapedLego = builtItems.find((x) => x.id === "ut-lego");
const shapedOrl = builtItems.find((x) => x.id === "ut-orl");
const shapedNat = builtItems.find((x) => x.id === "ut-nat");
ok(shapedLego && shapedLego.coordVerified === true && Math.round(shapedLego.distMi) === 53, "shaped LEGOLAND deal carries coordVerified=true and ~53 mi");
ok(shapedOrl && shapedOrl.coordVerified === false && shapedOrl.distMi === null, "shaped city-center 'orlando' deal carries coordVerified=false and distMi=null");
ok(shapedNat && shapedNat.coordVerified === false && shapedNat.distMi === null, "shaped national deal carries coordVerified=false and distMi=null");

// ── 2. lib/menuPartnerOffers.js & /api/partner/menu-offers honesty ──────────
const menuRows = menuPartnerOffersFor("attractions", "themeparks", { lat: PARRISH.lat, lng: PARRISH.lng, radiusMi: 60, today: "2026-12-31" });
ok(menuRows.length > 0, "positive control: menuPartnerOffersFor returns regional theme-park offers within 60 mi of Parrish");
ok(menuRows.every((r) => r.coordVerified === false && Number.isFinite(r.distMi)), "all current MENU_PARTNER_OFFERS rows carry coordVerified=false while retaining internal distMi for interleaveReserved ordering");
ok(menuPartnerOffersFor("attractions", "themeparks", {}).length === 0, "menuPartnerOffersFor returns [] when user lat/lng are missing");

const res = await menuOffersGet(new Request(`http://localhost/api/partner/menu-offers?cat=attractions&sub=themeparks&lat=${PARRISH.lat}&lng=${PARRISH.lng}`));
ok(res.ok, "positive control: /api/partner/menu-offers GET returns 200");
const body = await res.json();
ok(Array.isArray(body.items) && body.items.length > 0, "positive control: /api/partner/menu-offers returns items for Parrish theme parks");
ok(body.items.every((item) => item.coordVerified === false && item.distMi === null), "/api/partner/menu-offers never exposes city-centroid distMi for display (distMi=null, coordVerified=false)");
ok(body.items.every((item) => Number.isFinite(item.sortDistMi)), "/api/partner/menu-offers preserves internal sortDistMi for interleaveReserved ordering");

// ── 3. UnifiedBrowseCommerceRail SSR 3-bucket split, global rank & honesty ──
const { default: Rail } = await loadComponent(path.join(ROOT, "app/components/UnifiedBrowseCommerceRail.js"), ROOT);
const sectionOf = (html, attr) => {
  const m = html.match(new RegExp(`<section ${attr}[^>]*>[\\s\\S]*?<\\/section>`));
  return m ? m[0] : "";
};
const ranksOf = (html) => [...html.matchAll(/data-rank="(\d+)"/g)].map((m) => Number(m[1]));

const legolandPin = { id: "winterhaven-hook-legoland", name: "LEGOLAND Florida Resort", lat: 27.990, lng: -81.689, rating: 4.5, reviews: 25000, types: ["amusement_park"], photo: "https://example.com/legoland.jpg" };
const buschPin = { id: "tampa-hook-busch-gardens", name: "Busch Gardens Tampa Bay", lat: 28.037, lng: -82.419, rating: 4.6, reviews: 45000, types: ["amusement_park"], photo: "https://example.com/busch.jpg" };
const nearbyAquarium = { id: "test-aquarium", name: "The Florida Aquarium", lat: 27.944, lng: -82.445, rating: 4.7, reviews: 3000, types: ["aquarium"], photo: "https://example.com/aquarium.jpg" };
const unlocatedTour = { code: "777P1", title: "Family Boat Cruise Tour", categories: ["theme"], image: "https://example.com/boat.jpg", rating: 4.8, reviews: 500, fromPrice: 49 };

// 3a. Original failure: Parrish radiusMi=17 with LEGOLAND (~53 mi), Busch Gardens (~31 mi), and unlocated Viator tour.
const parrish17Html = renderToStaticMarkup(createElement(Rail, {
  cat: "family", sub: "all", lat: PARRISH.lat, lng: PARRISH.lng, radiusMi: 17, city: "Parrish",
  initialExperiences: [unlocatedTour], places: [legolandPin, buschPin],
}));
const p17Near = sectionOf(parrish17Html, "data-unified-browse-near");
const p17Drive = sectionOf(parrish17Html, "data-unified-browse-drive");
const p17Market = sectionOf(parrish17Html, "data-unified-browse-market");
ok(p17Near === "", "radiusMi=17 from Parrish hides empty 'Bookable near Parrish' header when nothing is verified <= 17 mi");
ok(p17Drive.includes("Worth the drive, within 60 mi"), "renders separate 'Worth the drive, within 60 mi' section strictly for verified >radiusMi && <=60");
ok(p17Drive.includes("LEGOLAND Florida Resort") && p17Drive.includes("53 mi"), "LEGOLAND appears in 'Worth the drive, within 60 mi' with true straight-line '53 mi'");
ok(p17Drive.includes("Busch Gardens Tampa Bay") && p17Drive.includes("31 mi"), "Busch Gardens appears in 'Worth the drive, within 60 mi' with true straight-line '31 mi'");
ok(!p17Drive.includes("Family Boat Cruise Tour"), "unlocated Viator experience is NOT placed under 'Worth the drive' (unknown distance != far)");
ok(p17Market.includes("More bookable within 60 mi") && p17Market.includes("Family Boat Cruise Tour") && !/Family Boat Cruise Tour[\s\S]{0,600}\b\d+\s*mi\b/.test(p17Market), "unlocated Viator experience renders in neutral 'More bookable within 60 mi' section with NO fabricated mile distance");
ok(!p17Near.includes("LEGOLAND") && !p17Near.includes("Family Boat Cruise Tour"), "neither LEGOLAND nor unlocated tour leaks into 'Bookable near Parrish'");
ok(JSON.stringify(ranksOf(parrish17Html)) === JSON.stringify([1, 2, 3]), `global data-rank does not collide across drive and market sections (got ${JSON.stringify(ranksOf(parrish17Html))})`);

// 3b. Healthy control: radiusMi=32 from Parrish moves Busch Gardens (~31 mi) into nearCards while keeping LEGOLAND (~53 mi) in driveCards, and marketCards at rank 3.
const parrish32Html = renderToStaticMarkup(createElement(Rail, {
  cat: "family", sub: "all", lat: PARRISH.lat, lng: PARRISH.lng, radiusMi: 32, city: "Parrish",
  initialExperiences: [unlocatedTour], places: [legolandPin, buschPin],
}));
const p32Near = sectionOf(parrish32Html, "data-unified-browse-near");
const p32Drive = sectionOf(parrish32Html, "data-unified-browse-drive");
const p32Market = sectionOf(parrish32Html, "data-unified-browse-market");
ok(p32Near.includes("Bookable near Parrish") && p32Near.includes("Busch Gardens Tampa Bay") && p32Near.includes("31 mi") && !p32Near.includes("LEGOLAND"), "at radiusMi=32, Busch Gardens moves to 'Bookable near Parrish' (31 mi) while LEGOLAND stays outside");
ok(p32Drive.includes("Worth the drive, within 60 mi") && p32Drive.includes("LEGOLAND Florida Resort") && p32Drive.includes("53 mi"), "at radiusMi=32, LEGOLAND stays in 'Worth the drive, within 60 mi' (53 mi)");
ok(p32Market.includes("More bookable within 60 mi") && p32Market.includes("Family Boat Cruise Tour"), "at radiusMi=32, unlocated tour stays in 'More bookable within 60 mi'");
ok(JSON.stringify(ranksOf(p32Near)) === "[1]" && JSON.stringify(ranksOf(p32Drive)) === "[2]" && JSON.stringify(ranksOf(p32Market)) === "[3]", "global data-rank increments monotonically across near (1), drive (2), and market (3)");

// 3c. Healthy control: radiusMi=60 from Parrish puts both verified attractions inside nearCards and hides empty drive section.
const parrish60Html = renderToStaticMarkup(createElement(Rail, {
  cat: "family", sub: "all", lat: PARRISH.lat, lng: PARRISH.lng, radiusMi: 60, city: "Parrish",
  initialExperiences: [], places: [legolandPin, buschPin],
}));
ok(sectionOf(parrish60Html, "data-unified-browse-near").includes("LEGOLAND Florida Resort") && sectionOf(parrish60Html, "data-unified-browse-drive") === "" && sectionOf(parrish60Html, "data-unified-browse-market") === "", "at radiusMi=60, LEGOLAND sits in 'Bookable near Parrish' and empty drive/market sections are hidden");

// 3d. Healthy control: Tampa verified nearby pin (0 mi) renders in 'Bookable near Tampa' even at radiusMi=17; unlocated tour sits in neutral market section (NOT 'Worth the drive').
const tampaHtml = renderToStaticMarkup(createElement(Rail, {
  cat: "family", sub: "all", lat: TAMPA.lat, lng: TAMPA.lng, radiusMi: 17, city: "Tampa",
  initialExperiences: [unlocatedTour], places: [nearbyAquarium],
}));
ok(sectionOf(tampaHtml, "data-unified-browse-near").includes("The Florida Aquarium"), "verified nearby Tampa pin (0 mi) renders in 'Bookable near Tampa' at radiusMi=17");
ok(sectionOf(tampaHtml, "data-unified-browse-drive") === "" && sectionOf(tampaHtml, "data-unified-browse-market").includes("Family Boat Cruise Tour"), "unlocated Viator tour sits in 'More bookable within 60 mi' — never falsely labeled 'Worth the drive' for a Tampa user");

// 3e. Missing user lat/lng renders nothing.
const noGeoHtml = renderToStaticMarkup(createElement(Rail, {
  cat: "family", sub: "all", lat: undefined, lng: undefined, radiusMi: 17, city: "Parrish",
  initialExperiences: [unlocatedTour], places: [legolandPin],
}));
ok(noGeoHtml === "", "missing user lat/lng renders empty markup (never implies proximity)");

// ── 4. Static wiring & guard-invariant checks ───────────────────────────────
const dealsSrc = readFileSync(path.join(ROOT, "lib/dealsData.js"), "utf8");
ok(/export async function serveDeals\(category, lat, lng\)/.test(dealsSrc), "serveDeals keeps its 3-arg signature");
ok(!/if \(!c\) return true/.test(dealsSrc), "dealsData.js keeps no fail-open missing-coord branch");

const railSrc = readFileSync(path.join(ROOT, "app/components/UnifiedBrowseCommerceRail.js"), "utf8");
ok((railSrc.match(/emitCommerce\(/g) || []).length === 2, "UnifiedBrowseCommerceRail preserves exact count=2 emitCommerce calls via shared renderCard helper");
ok(railSrc.includes("Worth the drive, within 60 mi") && railSrc.includes("More bookable within 60 mi"), "UnifiedBrowseCommerceRail renders both literal 'Worth the drive, within 60 mi' and 'More bookable within 60 mi' headings");
ok(/distLabel = card\.coordVerified === true && Number\.isFinite\(verifiedDist\)/.test(railSrc), "UnifiedBrowseCommerceRail gates distance badge strictly on coordVerified === true");
ok(/driveCards\.map\(\(card, index\) => renderCard\(card, nearCards\.length \+ index\)\)/.test(railSrc) && /marketCards\.map\(\(card, index\) => renderCard\(card, nearCards\.length \+ driveCards\.length \+ index\)\)/.test(railSrc), "driveCards and marketCards offset renderCard index globally so data-rank/rank_bucket never collide");

const homeSrc = readFileSync(path.join(ROOT, "app/home.js"), "utf8");
const railMounts = homeSrc.match(/<UnifiedBrowseCommerceRail[\s\S]*?\/>/g) || [];
ok(railMounts.length === 7 && railMounts.every((m) => /\bradiusMi=\{sliderMi\}/.test(m)), `all 7 app/home.js UnifiedBrowseCommerceRail mounts pass radiusMi={sliderMi} (got ${railMounts.length})`);

console.log(`test-worth-the-drive-60mi: OK — ${pass} assertions (3-bucket split: near/Worth-the-drive/More-bookable, global data-rank, LEGOLAND 53mi, Busch Gardens 31mi, orlando/menuOffers/Viator coordVerified=false no-distance, 7/7 home.js radiusMi={sliderMi}, missing-geo fail-closed)`);
