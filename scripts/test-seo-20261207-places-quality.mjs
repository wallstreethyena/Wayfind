#!/usr/bin/env node
// scripts/test-seo-20261207-places-quality.mjs — regression lock for the
// 2026-12-07 Place Pages Quality, Clean Slugs, Rich Schema, Local Usefulness,
// and Event Freshness initiative (branch: seo/20261207-places-quality).
//
// Hermetic on purpose: clears Supabase env vars (a WRITE via delete, allowed by
// check-guard-hermeticity.mjs) so verdicts depend solely on repo data and code.
delete process.env.SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

register("./lib/placeDataNodeHook.mjs", import.meta.url);

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);

const {
  isNationalChainPlace,
  guideExemptsChain,
  placeDurableEligibility,
  hasSubstantiveWayfindText,
  EDITORIAL_WHY_MIN_LEN,
  EDITORIAL_COPY_MIN_LEN,
  ATLAS_DESC_MIN_LEN,
} = await import("../lib/placeEligibility.js");
const { mergePlacePage, atlasPlaceFor } = await import("../lib/atlasPlaceAllowlist.js");
const { guidePlaceFor } = await import("../lib/guidePlaceIndex.js");
const { isIndexable } = await import("../lib/placeData.js");
const { listIndexedIds } = await import("../lib/placeIndex.js");
const {
  placeSegment,
  placeIdForSegment,
  placePath,
  hasCleanPlaceSlug,
  placeSlugCount,
  placeRedirects,
  allPlaceRedirects,
} = await import("../lib/placePaths.js");
const {
  placeSchemaType,
  placeSchemaImage,
  placeLocalBusinessLd,
} = await import("../lib/placeSchema.js");
const { placeCity } = await import("../lib/placeCity.js");
const {
  LOCAL_USEFULNESS_CRITERIA,
  assessPlaceUsefulness,
  evaluatePlaceUsefulness,
  placeUsefulnessSummary,
  placeSourcingProvenance,
  hasUnverifiedFirstPersonClaim,
} = await import("../lib/placeUsefulness.js");
const { CREATOR_SIGNALS_META, creatorVideosFor } = await import("../lib/creatorSignals.js");
const {
  verifiedCheckDate,
  eventSchemaParityProblems,
} = await import("../lib/eventFreshness.js");
const {
  CALLED_OFF_STATUS,
  isEligible,
  curatedFeedEvents,
  floridaEventSitemapRows,
  eventDetailTicketAction,
  fetchCalledOffEventBySlug,
  eventJsonLd,
} = await import("../lib/curatedEvents.js");
const { jsonLdProblems } = await import("../lib/jsonLdCheck.js");

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };

// ── 1. National chain exclusion & raised substantive copy floors ────────────
{
  const auditChains = [
    "Tractor Supply Co.",
    "Denny's",
    "Dairy Queen Grill & Chill",
    "voco Sarasota by IHG",
    "Walmart Supercenter",
    "Walgreens",
    "CVS Pharmacy",
    "McDonald's",
    "Starbucks",
    "Subway",
    "Dunkin'",
    "Target",
    "The Home Depot",
    "Lowe's Home Improvement",
    "Publix Super Market at Bayshore Gardens",
    "Chick-fil-A",
    "Taco Bell",
    "Burger King",
    "Wendy's",
    "Chipotle Mexican Grill",
    "Panera Bread",
    "Chili's Grill & Bar",
    "Applebee's Grill + Bar",
    "IHOP",
    "Waffle House",
    "Cracker Barrel Old Country Store",
    "Outback Steakhouse",
    "Olive Garden Italian Restaurant",
    "LongHorn Steakhouse",
    "Holiday Inn Express & Suites",
    "Hampton Inn & Suites Sarasota",
    "Fairfield Inn & Suites",
    "Courtyard by Marriott",
    "La Quinta Inn & Suites",
    "Super 8 by Wyndham",
    "Motel 6",
    // 2026-12-09 DB-only sitemap chain audit additions
    "Metro Diner",
    "Morton's The Steakhouse",
    "MISSION BBQ",
    "Bar Louie",
    "Bar Louie - Orlando Gateway",
    "Carvel",
    "Fuddruckers",
    "KPOT Korean BBQ & Hot Pot",
    "MOCHINUT Tampa",
    "Firebirds Wood Fired Grill",
    "Novotel Miami Brickell",
    "Landry's Seafood House",
    "Glory Days Grill",
    "Monkey Joe's",
    "Parlor Doughnuts",
    "The Oceanaire Seafood Room",
    "Earls Kitchen + Bar",
    "Moxies Fort Lauderdale Restaurant",
    "Crab Du Jour Cajun Seafood & Sports Bar",
    "Escapology Escape Rooms Doral",
    "Tom's Watch Bar- Sky Bar",
    "Game Show Battle Rooms - Jacksonville (St Johns Town Center)",
  ];
  for (const chain of auditChains) {
    ok(isNationalChainPlace(chain) === true, `chain detector flags "${chain}"`);
  }

  const localSpots = [
    "Shell Key Preserve",
    "Green Turtle Shell & Gift Shop",
    "Bern's Steak House",
    "Columbia Restaurant",
    "The John and Mable Ringling Museum of Art",
    "Siesta Key Beach",
    "Lummus Park",
    "Weeki Wachee Springs State Park",
    "The Dalí Museum",
    "The Don CeSar",
    "Owen's Fish Camp",
    "Yoder's Restaurant & Amish Village",
    "Aji Ceviche Bar Sarasota – Peruvian Restaurant",
    "Siesta Key Watersports",
    "Hawkers Asian Street Food",
    "Gideon's Bakehouse",
    "The St. Regis Longboat Key Resort",
    "MILA",
  ];
  for (const spot of localSpots) {
    ok(isNationalChainPlace(spot) === false, `chain detector does NOT false-positive on local spot "${spot}"`);
  }

  const writtenGuide = {
    guideSlug: "rainy-day-sarasota",
    description: "A researched Wayfind destination pick describing why locals pick this indoor lane on rainy afternoons in Sarasota.",
  };
  const promoFreebieGuide = {
    guideSlug: "birthday-freebies-bradenton-sarasota",
    description: "Sign up for the rewards app before your birthday month to claim a complimentary cone or blizzard treat at participating locations.",
  };
  ok(guideExemptsChain(writtenGuide) === true, "written destination guide exempts a featured venue from chain pruning");
  ok(guideExemptsChain(promoFreebieGuide) === false, "birthday-freebies promo guide does NOT exempt national chains into durable /places indexation");

  const richAtlas = {
    description: "Long-standing neighborhood venue with handmade seafood plates, bayside seating, and local musicians on weekend evenings.",
    vibeCheck: "Relaxed coastal atmosphere with weathered wood booths and open courtyard tables.",
  };
  ok(
    placeDurableEligibility({
      id: "ChIJchain1",
      name: "Dairy Queen Grill & Chill",
      address: "1234 Tamiami Trail, Sarasota, FL 34236",
      atlas: richAtlas,
      guide: null,
      editorial: null,
    }) === false,
    "national chain without written guide is excluded even with rich Atlas copy"
  );
  ok(
    placeDurableEligibility({
      id: "ChIJchain2",
      name: "Dairy Queen",
      address: "1234 Tamiami Trail, Sarasota, FL 34236",
      atlas: null,
      guide: promoFreebieGuide,
      editorial: null,
    }) === false,
    "Dairy Queen in birthday-freebies promo guide stays noindex"
  );
  ok(
    placeDurableEligibility({
      id: "ChIJchain3",
      name: "Bowlero Gulf Gate",
      address: "7221 S Tamiami Trail, Sarasota, FL 34231",
      atlas: null,
      guide: writtenGuide,
      editorial: null,
    }) === true,
    "venue featured in a written editorial Wayfind guide remains indexable"
  );

  // Raised editorial copy floors
  const thinEditorial = { why_here: "Popular local seafood spot near the bay with patio tables and dinner specials." };
  const midEditorialNoExtras = {
    why_here: "Historic waterfront seafood house serving grouper sandwiches, stone crab claws in season, and smoked fish dip right along the dock in Sarasota.",
  };
  const richEditorial = {
    why_here: "Historic waterfront seafood house serving grouper sandwiches, stone crab claws in season, and smoked fish dip right along the dock in Sarasota with indoor and open-air tables.",
    local_tip: "Arrive before 5 PM to claim dockside seating and avoid the sunset rush.",
    best_time: "Late afternoon on weekdays.",
  };
  ok(thinEditorial.why_here.length < EDITORIAL_WHY_MIN_LEN, "fixture sanity: thin editorial is below EDITORIAL_WHY_MIN_LEN");
  ok(midEditorialNoExtras.why_here.length < EDITORIAL_COPY_MIN_LEN, "fixture sanity: mid editorial without tips is below EDITORIAL_COPY_MIN_LEN");
  ok(
    hasSubstantiveWayfindText({ id: "ChIJed1", editorial: thinEditorial, creatorFeatured: false }) === false,
    "1-sentence wf_editorial_servable stub is rejected"
  );
  ok(
    hasSubstantiveWayfindText({ id: "ChIJed2", editorial: midEditorialNoExtras, creatorFeatured: false }) === false,
    "wf_editorial_servable row below combined EDITORIAL_COPY_MIN_LEN is rejected"
  );
  ok(
    hasSubstantiveWayfindText({ id: "ChIJed3", editorial: richEditorial, creatorFeatured: false }) === true,
    "substantive wf_editorial_servable row with why_here + local_tip + best_time passes"
  );

  const thinAtlas = { description: "Local bakery with coffee and pastries." };
  ok(thinAtlas.description.length < ATLAS_DESC_MIN_LEN, "fixture sanity: thin Atlas card is below ATLAS_DESC_MIN_LEN");
  ok(
    hasSubstantiveWayfindText({ id: "ChIJat1", atlas: thinAtlas, creatorFeatured: false }) === false,
    "thin Atlas card below ATLAS_DESC_MIN_LEN is rejected"
  );
  ok(
    hasSubstantiveWayfindText({ id: "ChIJat2", atlas: richAtlas, creatorFeatured: false }) === true,
    "substantive Atlas card with description + vibeCheck passes"
  );
  ok(
    placeDurableEligibility({
      id: "ChIJcr1",
      name: "Independent Sarasota Roasters",
      address: "100 Main St, Sarasota, FL 34236",
      atlas: null,
      guide: null,
      editorial: { why_here: "Neighborhood small-batch coffee roaster featuring single-origin pour-overs, cold brew flights, and house-made pastries." },
      creatorFeatured: true,
    }) === true,
    "creator-featured independent spot with >=80-char copy stays eligible"
  );
  ok(
    placeDurableEligibility({
      id: "ChIJcr2",
      name: "Starbucks",
      address: "100 Main St, Sarasota, FL 34236",
      atlas: null,
      guide: null,
      editorial: richEditorial,
      creatorFeatured: true,
    }) === false,
    "creator-featured national chain without written guide still stays excluded"
  );
}

// ── 2. Live offline corpus parity & chain-free guarantee ────────────────────
const indexedIds = await listIndexedIds();
{
  ok(indexedIds.length >= 300 && indexedIds.length <= 450, `offline eligible count pruned cleanly (${indexedIds.length}, expected 300..450)`);
  const leakedChains = [];
  const parityMismatches = [];
  const missingCleanSlugs = [];
  for (const id of indexedIds) {
    const atlas = atlasPlaceFor(id);
    const guide = guidePlaceFor(id);
    const name = (atlas && atlas.name) || (guide && guide.name) || "";
    if (isNationalChainPlace(name) && !guideExemptsChain(guide)) {
      leakedChains.push(`${id}:${name}`);
    }
    const merged = mergePlacePage(id, { skel: null, details: null, atlas, guide, editorial: null });
    if (!isIndexable(merged)) parityMismatches.push(id);
    if (!hasCleanPlaceSlug(id) || /^ChIJ/.test(placeSegment(id))) missingCleanSlugs.push(id);
  }
  ok(leakedChains.length === 0, `zero unexempted national chains in listIndexedIds(): ${leakedChains.slice(0, 5).join(", ")}`);
  ok(parityMismatches.length === 0, `100% sitemap/page indexability parity across offline listIndexedIds(): ${parityMismatches.slice(0, 5).join(", ")}`);
  ok(missingCleanSlugs.length === 0, `100% of offline listIndexedIds() resolve to clean keyword slugs: ${missingCleanSlugs.slice(0, 5).join(", ")}`);
}

// ── 3. Clean human-readable slugs, 1-hop redirects & bundle/favorites safety ─
{
  const lummusId = "ChIJ--RbNpK02YgRuBwrQraWUZQ";
  ok(placeSegment(lummusId) === "lummus-park-miami-beach", "existing lummus-park-miami-beach slug preserved");
  ok(placeIdForSegment("lummus-park-miami-beach") === lummusId, "reverse lookup for lummus-park-miami-beach works");
  ok(placePath(lummusId) === "/places/lummus-park-miami-beach", "placePath returns /places/lummus-park-miami-beach");

  const slugTotal = placeSlugCount();
  ok(slugTotal >= 1050, `generated clean slug map has >= 1,050 entries incl. DB-only backfill (${slugTotal})`);

  // Hermetic DB-only seed snapshot integrity & generator parity
  const dbSeedPath = path.join(ROOT, "data/seo/db-place-slugs-seed.json");
  ok(existsSync(dbSeedPath), "hermetic DB-only seed snapshot data/seo/db-place-slugs-seed.json exists");
  const dbSeed = JSON.parse(readFileSync(dbSeedPath, "utf8"));
  const dbSeedPlaces = Array.isArray(dbSeed?.places) ? dbSeed.places : [];
  ok(dbSeedPlaces.length >= 500, `DB-only seed snapshot holds >= 500 non-chain destinations (${dbSeedPlaces.length})`);
  const seedChains = dbSeedPlaces.filter((p) => isNationalChainPlace(p.name));
  ok(seedChains.length === 0, `DB-only seed snapshot contains ZERO national chains: ${seedChains.slice(0, 5).map((p) => p.name).join(", ")}`);
  const unmappedSeed = dbSeedPlaces.filter((p) => !hasCleanPlaceSlug(p.id) || /^ChIJ/.test(placeSegment(p.id)));
  ok(unmappedSeed.length === 0, `100% of DB-only seed entries resolve to clean slugs: ${unmappedSeed.slice(0, 5).map((p) => p.id).join(", ")}`);
  ok(placeSegment("ChIJAR8q54BBw4gReIjAP3JR06A") === "aji-ceviche-bar-sarasota-peruvian-restaurant", "Sarasota hub DB-only place Aji Ceviche Bar resolves to clean slug");
  ok(placeSegment("ChIJ6-BO3CdCw4gRQ0s2hmjlIuk") === "siesta-key-watersports-sarasota", "Sarasota hub DB-only place Siesta Key Watersports resolves to clean slug");
  ok(!/tm(?:-|$)/.test(placeSegment("ChIJccxO6OB-54gRAJgvkHyOQDs")), "trademark symbol stripped before NFKD in slugifyPart (no kitchentm)");

  const { buildPlaceSlugEntries, renderPlaceSlugsModule } = await import("./gen-place-slugs.mjs");
  const expectedGenerated = renderPlaceSlugsModule(buildPlaceSlugEntries());
  const actualGenerated = readFileSync(path.join(ROOT, "lib/placeSlugs.generated.js"), "utf8");
  ok(actualGenerated === expectedGenerated, "lib/placeSlugs.generated.js matches deterministic hermetic scripts/gen-place-slugs.mjs output");

  const allRedirs = allPlaceRedirects();
  ok(allRedirs.length === slugTotal, `allPlaceRedirects() count (${allRedirs.length}) matches placeSlugCount() (${slugTotal})`);
  const seenDest = new Set();
  const seenSource = new Set();
  const badSlugs = [];
  const roundTripFails = [];
  for (const r of allRedirs) {
    const rawId = decodeURIComponent(r.source.replace(/^\/places\//, ""));
    const seg = decodeURIComponent(r.destination.replace(/^\/places\//, ""));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(seg) || /^chij/i.test(seg) || seg === rawId) {
      badSlugs.push(`${rawId}->${seg}`);
    }
    if (seenSource.has(r.source)) badSlugs.push(`dup-src:${r.source}`);
    seenSource.add(r.source);
    if (seenDest.has(r.destination)) badSlugs.push(`dup:${r.destination}`);
    seenDest.add(r.destination);
    if (placeIdForSegment(seg) !== rawId || placeSegment(placeIdForSegment(seg)) !== seg) {
      roundTripFails.push(`${rawId}<->${seg}`);
    }
    if (r.permanent !== true) badSlugs.push(`non-permanent:${rawId}`);
  }
  ok(badSlugs.length === 0, `all generated slugs are clean, unique, non-ChIJ, and permanent: ${badSlugs.slice(0, 5).join(", ")}`);
  ok(roundTripFails.length === 0, `all slugs round-trip cleanly in 1 hop (zero redirect chains): ${roundTripFails.slice(0, 5).join(", ")}`);

  const edgeRedirs = placeRedirects();
  ok(edgeRedirs.length === slugTotal && edgeRedirs.length <= 1800, `next.config.js placeRedirects() emits all ${slugTotal} clean edge redirects well under Vercel's 2,048 cap (got ${edgeRedirs.length})`);

  const placeRouteSrc = readFileSync(path.join(ROOT, "app/places/[id]/page.js"), "utf8");
  ok(/import\s*\{[^}]*\bpermanentRedirect\b[^}]*\}\s*from\s*["']next\/navigation["']/.test(placeRouteSrc), "app/places/[id]/page.js imports permanentRedirect");
  ok(/placeSegment\s*\(\s*canonicalId\s*\)\s*!==\s*id[\s\S]{0,120}permanentRedirect\s*\(\s*placePath\s*\(\s*canonicalId\s*\)\s*\)/.test(placeRouteSrc), "app/places/[id]/page.js permanently redirects raw ChIJ URLs to canonical /places/{slug}");

  // Bundle wall: lib/shareFlow.js must NOT statically import lib/placePaths.js
  const shareFlowSrc = readFileSync(path.join(ROOT, "lib/shareFlow.js"), "utf8");
  ok(!/^\s*import\s+[^;]*from\s+["']\.\/placePaths(?:\.js)?["']/m.test(shareFlowSrc), "lib/shareFlow.js does not statically import lib/placePaths.js (keeps slug map out of / homepage bundle)");

  // Saved favorites continuity: saved_places keyed by immutable place_id
  const homeSrc = readFileSync(path.join(ROOT, "app/home.js"), "utf8");
  ok(/from\(["']saved_places["']\)/.test(homeSrc) && /place_id/.test(homeSrc), "saved_places remains keyed by immutable Google place_id");
}

// ── 4. Rich specific Schema.org subtypes & absolute image URLs ──────────────
{
  const subtypeCases = [
    [{ name: "Bern's Steak House", category: "food" }, "Restaurant"],
    [{ name: "Kahwa Coffee", category: "food", primaryType: "coffee_shop" }, "CafeOrCoffeeShop"],
    [{ name: "Buddy Brew Coffee", category: "food" }, "CafeOrCoffeeShop"],
    [{ name: "Cigar City Brewing", category: "nightlife" }, "BarOrPub"],
    [{ name: "The Don CeSar", category: "hotels" }, "Hotel"],
    [{ name: "Lummus Park", category: "outdoors", primaryType: "park" }, "Park"],
    [{ name: "Siesta Key Beach", category: "beaches" }, "Beach"],
    [{ name: "The Dalí Museum", category: "attractions", primaryType: "museum" }, "Museum"],
    [{ name: "Busch Gardens Tampa Bay", category: "attractions" }, "TouristAttraction"],
    [{ name: "Bern's Steak House" }, "LocalBusiness"], // no category/types => preserves baseline LocalBusiness contract
  ];
  for (const [fixture, expected] of subtypeCases) {
    const got = placeSchemaType(fixture);
    ok(got === expected, `placeSchemaType(${fixture.name}, cat=${fixture.category || "none"}) === ${expected} (got ${got})`);
  }

  ok(
    placeSchemaImage({ photos: ["/api/photo/stored/abc123?v=deadbeef"] }, "https://www.gowayfind.com/places/test")
      === "https://www.gowayfind.com/api/photo/stored/abc123?v=deadbeef",
    "placeSchemaImage resolves /api/photo/stored/ path to absolute https URL"
  );
  ok(
    placeSchemaImage({ photos: ["/place-photos/sarasota-bay.jpg"] }, "https://www.gowayfind.com/places/test")
      === "https://www.gowayfind.com/place-photos/sarasota-bay.jpg",
    "placeSchemaImage resolves owned relative path to absolute https URL"
  );
  const rejectedPhotos = [
    "/api/photo?place=ChIJ123",
    "/place-photos/representative/beach.jpg",
    "/wf-photo-fallback.svg",
    "https://images.pexels.com/photos/123/test.jpeg",
    "https://places.googleapis.com/v1/places/abc/photos/1",
    "http://www.gowayfind.com/place-photos/insecure.jpg",
  ];
  for (const bad of rejectedPhotos) {
    ok(
      placeSchemaImage({ photos: [bad] }, "https://www.gowayfind.com/places/test") === undefined,
      `placeSchemaImage rejects disallowed image "${bad}"`
    );
  }

  for (const [fixture, expectedType] of subtypeCases) {
    const ld = placeLocalBusinessLd(
      {
        ...fixture,
        address: "100 Main St, Sarasota, FL 34236, USA",
        lat: 27.3364,
        lng: -82.5307,
        rating: 4.8,
        reviews: 4120,
        photos: ["/api/photo/stored/validPhoto_1?v=abc123"],
        description: "Verified local place description.",
      },
      "https://www.gowayfind.com/places/sample-place-sarasota"
    );
    ok(ld["@type"] === expectedType, `placeLocalBusinessLd emits @type=${expectedType}`);
    ok(ld.image === "https://www.gowayfind.com/api/photo/stored/validPhoto_1?v=abc123", `placeLocalBusinessLd emits absolute image for ${expectedType}`);
    ok(!("aggregateRating" in ld), `placeLocalBusinessLd NEVER emits aggregateRating (${expectedType})`);
    const probs = jsonLdProblems(ld, `place-${expectedType}`);
    ok(probs.length === 0, `placeLocalBusinessLd passes jsonLdProblems for ${expectedType}: ${probs.join("; ")}`);
  }
}

// ── 5. City-grouped /places directory & street-fragment city guard ──────────
{
  ok(placeCity({ address: "123 Harbor Dr S" }) === null, "placeCity rejects directional street fragment 'Harbor Dr S'");
  ok(placeCity({ address: "4500 Manatee Ave W" }) === null, "placeCity rejects directional street fragment 'Manatee Ave W'");
  ok(placeCity({ address: "1223 Boulevard of the Arts, Sarasota, FL 34236, USA" }) === "Sarasota", "placeCity extracts Sarasota from full address");

  const placePageAbs = path.join(ROOT, "lib/placePage.js");
  const placePageSrc = readFileSync(placePageAbs, "utf8");
  const placePageMod = await loadComponent(placePageAbs, ROOT, {
    sourceOverrides: new Map([[
      placePageAbs,
      placePageSrc.replace(/import\s*\{\s*notFound\s*\}\s*from\s*["']next\/navigation["'];?/, 'const notFound = () => { throw new Error("NOT_FOUND"); };'),
    ]]),
  });
  const indexHtml = renderToStaticMarkup(await placePageMod.PlacesIndexPage());
  ok(/aria-label="Jump to city"/.test(indexHtml), "PlacesIndexPage renders city jump navigation");
  ok(/href="#city-sarasota"/.test(indexHtml), "PlacesIndexPage renders Sarasota city anchor link");
  const sectionCount = (indexHtml.match(/<section[^>]*id="city-/g) || []).length;
  ok(sectionCount >= 10, `PlacesIndexPage groups places across >= 10 city sections (got ${sectionCount})`);
  ok(/<section[^>]*id="city-sarasota"/.test(indexHtml) && /<h2[^>]*>Sarasota/.test(indexHtml), "PlacesIndexPage groups Sarasota places under <section id='city-sarasota'><h2>");
  ok(!/href="\/places\/ChIJ/.test(indexHtml), "PlacesIndexPage renders ZERO opaque /places/ChIJ... links");
  ok(!/Dairy Queen|Tractor Supply|Walmart|Walgreens|Publix Super Market|Olive Garden|Holiday Inn Express/i.test(indexHtml), "PlacesIndexPage renders ZERO pruned national chains");

  ok(/<PlaceDetailPhotoHeader\b/.test(placePageSrc), "lib/placePage.js preserves <PlaceDetailPhotoHeader /> intact");
}

// ── 6. Req 4: Local Page Usefulness Standard & honest sourcing labels ───────
{
  ok(LOCAL_USEFULNESS_CRITERIA.length === 6, "LOCAL_USEFULNESS_CRITERIA codifies all 6 dimensions");
  const complete = assessPlaceUsefulness(
    {
      id: "ChIJnonVisited123",
      description: "Waterfront marine museum with shaded indoor aquarium galleries and outdoor bay views.",
      admission: "$28 adults, $20 kids",
      bestTime: "Weekday mornings right after opening.",
      lat: 27.333,
      lng: -82.577,
    },
    { featured: { nearby: [{ name: "Lido Beach" }] } }
  );
  ok(complete.score === 6 && complete.missing.length === 0, `complete place scores 6/6 (got ${complete.score}/6, missing=${complete.missing.join(",")})`);
  ok(complete.provenance.kind === "editorial_sourced", "non-visited place gets editorial_sourced provenance");
  ok(complete.provenance.label.includes("not affiliated with the places listed"), "editorial_sourced label preserves non-affiliation disclosure");
  ok(complete.unverifiedFirstPerson === false, "objective copy passes unverified first-person check");

  const sparse = assessPlaceUsefulness({ id: "ChIJsparse", description: "Small art gallery downtown." });
  ok(sparse.score === 1 && sparse.missing.length === 5, `sparse place scores 1/6 without inventing missing facts (got ${sparse.score}/6)`);

  // Find a real @cindy.selects place_id from the lean creator registry to verify team_visit
  const sampleCindyId = (CREATOR_SIGNALS_META && Array.isArray(CREATOR_SIGNALS_META.ids) ? CREATOR_SIGNALS_META.ids : [])
    .find((id) => {
      const vids = creatorVideosFor({ id });
      return Array.isArray(vids) && vids.some((v) => v && String(v.creator || "").toLowerCase() === "cindy.selects");
    }) || "ChIJ--RbNpK02YgRuBwrQraWUZQ";
  const cindyVideos = creatorVideosFor({ id: sampleCindyId });
  const hasRealCindy = Array.isArray(cindyVideos) && cindyVideos.some((v) => v && String(v.creator || "").toLowerCase() === "cindy.selects");
  if (hasRealCindy) {
    const prov = placeSourcingProvenance(sampleCindyId);
    ok(prov.kind === "team_visit" && prov.label.includes("@cindy.selects"), `verified @cindy.selects place (${sampleCindyId}) gets team_visit provenance`);
  }

  ok(hasUnverifiedFirstPersonClaim("When we visited last weekend, the patio was lively.", "editorial_sourced") === true, "catches fabricated first-person visit claim on editorial_sourced place");
  ok(hasUnverifiedFirstPersonClaim("When we visited last weekend, the patio was lively.", "team_visit") === false, "allows first-person visit note on verified team_visit place");

  const mergedWithFacts = mergePlacePage("ChIJfacts1", {
    skel: null,
    details: null,
    atlas: {
      name: "Sarasota Jungle Gardens",
      address: "3701 Bay Shore Rd, Sarasota, FL 34234",
      description: "Old-Florida tropical botanical gardens with free-roaming flamingos, shaded walkways, and daily animal educational talks.",
      admission: "$27.99 adults",
      duration: "2 to 3 hours",
    },
    guide: null,
    editorial: null,
  });
  ok(mergedWithFacts.admission === "$27.99 adults" && mergedWithFacts.duration === "2 to 3 hours", "mergePlacePage threads verified admission and duration");
  ok(mergedWithFacts.sourcingKind === "editorial_sourced" && typeof mergedWithFacts.sourcingLabel === "string", "mergePlacePage attaches honest sourcing provenance");
  ok(evaluatePlaceUsefulness === assessPlaceUsefulness, "evaluatePlaceUsefulness exports the same evaluator as assessPlaceUsefulness");

  // Visible "Know before you go" usefulness summary + honest provenance rendering on /places/[id]
  const richSummary = placeUsefulnessSummary(
    {
      id: "ChIJrichUsefulness1",
      name: "Sarasota Bay Aquarium",
      description: "Waterfront marine museum with shaded indoor aquarium galleries and outdoor bay views.",
      priceSummary: "$$ · Moderate",
      bestTime: "Weekday mornings right after opening.",
      lat: 27.333,
      lng: -82.577,
      rating: 4.7,
      reviews: 1850,
    },
    { featured: { nearby: [{ id: "ChIJaW-sUB9rw4gRrQvxVM94nOY", name: "Lido Beach", category: "beaches" }] } }
  );
  ok(richSummary.items.length === 6, `rich place usefulness summary builds all 6 backed items (got ${richSummary.items.length})`);
  ok(richSummary.items.map((i) => i.key).join(",") === LOCAL_USEFULNESS_CRITERIA.join(","), "rich summary items cover all 6 canonical criteria in order");
  ok(richSummary.provenance.kind === "editorial_sourced" && richSummary.provenance.shortLabel.includes("Google ratings"), "rich rated non-visited place provenance cites public details + Google ratings");
  const nearbyItem = richSummary.items.find((i) => i.key === "nearbyPairing");
  ok(Boolean(nearbyItem && nearbyItem.links && nearbyItem.links[0] && nearbyItem.links[0].href === placePath("ChIJaW-sUB9rw4gRrQvxVM94nOY")), "nearbyPairing builds a real clean /places/ link from featured.nearby");

  const bareSummary = placeUsefulnessSummary({ id: "ChIJbareUsefulness1", name: "Quiet Corner Shop" });
  ok(bareSummary.items.length === 0, `bare place with no backed fields produces 0 usefulness items (got ${bareSummary.items.length})`);
  ok(bareSummary.provenance.kind === "editorial_sourced" && !bareSummary.provenance.shortLabel.includes("Google ratings"), "unrated bare place provenance does NOT falsely claim Google ratings");

  const partialSummary = placeUsefulnessSummary({ id: "ChIJpartialUsefulness1", name: "Downtown Art Gallery", description: "Small art gallery downtown." });
  ok(partialSummary.items.length === 1 && partialSummary.items[0].key === "whyAndWho", `partial sparse place emits ONLY whyAndWho with zero fabricated budget/when/parking/weather/pairing (got ${partialSummary.items.map((i) => i.key).join(",")})`);

  // Real server render of PlacePage for rich, team-visited, and sparse places
  const placePageAbsRender = path.join(ROOT, "lib/placePage.js");
  const placePageSrcRender = readFileSync(placePageAbsRender, "utf8");
  const renderFixtures = {
    ChIJrichRender1: {
      id: "ChIJrichRender1",
      name: "Sarasota Bay Aquarium",
      category: "Attractions",
      address: "1600 Ken Thompson Pkwy, Sarasota, FL 34236",
      description: "Waterfront marine museum with shaded indoor aquarium galleries and outdoor bay views.",
      priceSummary: "$$ · Moderate",
      bestTime: "Weekday mornings right after opening.",
      lat: 27.333,
      lng: -82.577,
      rating: 4.7,
      reviews: 1850,
      hours: ["Monday: 9:30 AM – 5:00 PM"],
    },
    ChIJsparseRender1: {
      id: "ChIJsparseRender1",
      name: "Minimal Local Spot",
      hours: [],
    },
    [sampleCindyId]: {
      id: sampleCindyId,
      name: "Cindy Covered Cafe",
      category: "Food",
      description: "Neighborhood coffee bar with covered patio tables and seasonal cold brew.",
      price: "$",
      hours: ["Monday: 7:00 AM – 3:00 PM"],
      rating: 4.8,
      reviews: 420,
    },
  };
  globalThis.__WF_USEFULNESS_TEST_FIXTURES = renderFixtures;
  const placeRenderMod = await loadComponent(placePageAbsRender, ROOT, {
    sourceOverrides: new Map([[
      placePageAbsRender,
      placePageSrcRender
        .replace(/import\s*\{\s*notFound\s*\}\s*from\s*["']next\/navigation["'];?/, 'const notFound = () => { throw new Error("NOT_FOUND"); };')
        .replace(
          /import\s*\{\s*loadPlace,\s*placePagePartner,\s*placeCity,\s*isIndexable\s*\}\s*from\s*["']\.\/placeData["'];?/,
          'import { placePagePartner, placeCity, isIndexable } from "./placeData";\nconst loadPlace = async (id) => (globalThis.__WF_USEFULNESS_TEST_FIXTURES && globalThis.__WF_USEFULNESS_TEST_FIXTURES[id]) || null;'
        ),
    ]]),
  });
  try {
    const richHtml = renderToStaticMarkup(await placeRenderMod.PlacePage({ id: "ChIJrichRender1" }));
    ok(richHtml.includes('data-place-usefulness=""') && richHtml.includes(">Know before you go<"), "PlacePage renders visible 'Know before you go' section on rich place");
    for (const key of LOCAL_USEFULNESS_CRITERIA) {
      ok(richHtml.includes(`data-usefulness-item="${key}"`), `PlacePage renders backed usefulness item "${key}" on rich place`);
    }
    ok(richHtml.includes('data-place-provenance="editorial_sourced"') && richHtml.includes("not a personal team visit"), "PlacePage renders honest editorial_sourced provenance visibly on non-visited place");
    ok(!/\b(?:we visited|when we went|on our visit)\b/i.test(richHtml), "PlacePage never fabricates first-person visit claims on non-visited place");

    const sparseHtml = renderToStaticMarkup(await placeRenderMod.PlacePage({ id: "ChIJsparseRender1" }));
    ok(!sparseHtml.includes('data-place-usefulness=""') && !sparseHtml.includes(">Know before you go<"), "PlacePage omits empty 'Know before you go' section on bare sparse place");
    ok(!sparseHtml.includes("data-usefulness-item="), "PlacePage renders zero fabricated usefulness items on bare sparse place");
    ok(sparseHtml.includes('data-place-provenance="editorial_sourced"') && !sparseHtml.includes("+ Google ratings"), "PlacePage renders honest provenance without claiming Google ratings on unrated sparse place");

    if (hasRealCindy) {
      const cindyHtml = renderToStaticMarkup(await placeRenderMod.PlacePage({ id: sampleCindyId }));
      ok(cindyHtml.includes('data-place-provenance="team_visit"') && cindyHtml.includes("@cindy.selects"), "PlacePage renders visible team_visit provenance with @cindy.selects on verified first-hand place");
    }
  } finally {
    delete globalThis.__WF_USEFULNESS_TEST_FIXTURES;
  }
}

// ── 7. Req 5: Outdated Event Freshness Rules & schema parity ────────────────
{
  const nowRef = new Date("2026-12-08T15:00:00Z");
  const endedRow = {
    event_id: "ended-fest-2026",
    slug: "ended-fest-2026",
    event_name: "Ended Sarasota Food Fest",
    year: 2026,
    start_date: "2026-11-10",
    end_date: "2026-11-12",
    city: "Sarasota",
    state: "FL",
    lat: 27.3364,
    lng: -82.5307,
    venue: "Bayfront Park",
    card_hook: "Annual coastal culinary festival along Sarasota Bay.",
    event_status: "scheduled",
    verification_confidence: "high",
    source_tier: 1,
    official_ticket_url: "https://example.com/tickets",
  };
  const completedRow = { ...endedRow, event_id: "completed-2026", slug: "completed-2026", start_date: "2026-12-20", end_date: "2026-12-20", event_status: "completed" };
  const liveRow = {
    event_id: "live-concert-2026",
    slug: "live-concert-2026",
    event_name: "Sarasota Winter Concert",
    year: 2026,
    start_date: "2026-12-19",
    end_date: "2026-12-19",
    city: "Sarasota",
    state: "FL",
    lat: 27.3364,
    lng: -82.5307,
    venue: "Van Wezel",
    address: "777 N Tamiami Trail",
    card_hook: "Outdoor bayfront winter orchestra performance at Van Wezel.",
    event_status: "scheduled",
    ticket_status: "available",
    price_min: 35,
    is_free: false,
    verification_confidence: "high",
    source_tier: 1,
    official_ticket_url: "https://example.com/concert-tickets",
    official_event_url: "https://example.com/concert",
    link_ok: true,
  };

  ok(isEligible(endedRow, { now: nowRef }) === false, "past-date event is NOT eligible as upcoming");
  ok(isEligible(completedRow, { now: nowRef }) === false, "completed event is NOT eligible as upcoming");
  ok(isEligible(liveRow, { now: nowRef }) === true, "future scheduled event IS eligible as upcoming");
  ok(curatedFeedEvents([endedRow, completedRow, liveRow], { now: nowRef, today: "2026-12-08" }).map((r) => r.curatedSlug).join(",") === "live-concert-2026", "curatedFeedEvents excludes finished/completed events");
  ok(floridaEventSitemapRows([endedRow, completedRow, liveRow], "https://www.gowayfind.com", { now: nowRef }).length === 1, "floridaEventSitemapRows excludes finished/completed events");
  ok(eventDetailTicketAction(endedRow, { today: "2026-12-08" }) === null, "finished event emits no buy-ticket CTA");

  for (const st of ["cancelled", "canceled", "postponed", "rescheduled"]) {
    ok(CALLED_OFF_STATUS.has(st), `CALLED_OFF_STATUS includes "${st}"`);
    const stubRow = { ...liveRow, slug: `sample-${st}`, event_status: st };
    const stubDb = {
      from() {
        return {
          select() { return this; },
          eq() { return this; },
          abortSignal() { return this; },
          retry() { return this; },
          async maybeSingle() { return { data: stubRow, error: null }; },
        };
      },
    };
    const found = await fetchCalledOffEventBySlug(`sample-${st}`, { db: stubDb });
    ok(found && found.event_status === st, `fetchCalledOffEventBySlug returns "${st}" event`);
  }

  // Real JSX render of EndedEvent.js across completed, cancelled, canceled, postponed, rescheduled
  const endedMod = await loadComponent(path.join(ROOT, "app/florida-events/[slug]/EndedEvent.js"), ROOT);
  const completedHtml = renderToStaticMarkup(endedMod.default({ e: completedRow, upcoming: [] }));
  ok(/This event has ended/.test(completedHtml) && !/"@type":"Event"/.test(completedHtml), "EndedEvent(completed) shows ended notice with zero Event JSON-LD");
  ok(eventSchemaParityProblems(completedRow, null).length === 0, "completed event with null JSON-LD passes parity");
  ok(eventSchemaParityProblems(completedRow, { "@type": "Event" }).length > 0, "completed event with Event JSON-LD fails parity");

  const statusCases = [
    ["cancelled", "Cancelled", "This event was cancelled", "https://schema.org/EventCancelled"],
    ["canceled", "Cancelled", "This event was cancelled", "https://schema.org/EventCancelled"],
    ["postponed", "Postponed", "This event was postponed", "https://schema.org/EventPostponed"],
    ["rescheduled", "Rescheduled", "This event was rescheduled", "https://schema.org/EventRescheduled"],
  ];
  for (const [status, word, badge, schemaStatus] of statusCases) {
    const row = { ...liveRow, slug: `ev-${status}`, event_status: status };
    ok(endedMod.endedStatusWord(row) === word, `endedStatusWord(${status}) === ${word}`);
    const ld = endedMod.calledOffEventJsonLd(row, `https://www.gowayfind.com/florida-events/${row.slug}`);
    ok(ld && ld.eventStatus === schemaStatus && !ld.offers, `calledOffEventJsonLd(${status}) emits ${schemaStatus} with no offers`);
    ok(jsonLdProblems(ld, `calledoff-${status}`).length === 0, `calledOffEventJsonLd(${status}) passes jsonLdProblems`);
    ok(eventSchemaParityProblems(row, ld).length === 0, `calledOffEventJsonLd(${status}) passes eventSchemaParityProblems`);
    const html = renderToStaticMarkup(endedMod.default({ e: row, upcoming: [] }));
    ok(html.includes(badge) && html.includes(schemaStatus), `EndedEvent(${status}) renders visible "${badge}" and ${schemaStatus}`);
  }

  // Parity checks for live scheduled, free, sold_out, lottery + negative controls
  const liveLd = eventJsonLd(liveRow);
  ok(jsonLdProblems(liveLd, "live-paid").length === 0 && eventSchemaParityProblems(liveRow, liveLd).length === 0, "scheduled paid event passes jsonLdProblems + parity");
  const freeRow = { ...liveRow, is_free: true, price_min: 0, official_ticket_url: "" };
  const freeLd = eventJsonLd(freeRow);
  ok(eventSchemaParityProblems(freeRow, freeLd).length === 0, "free event passes parity");
  const soldOutRow = { ...liveRow, event_status: "sold_out", ticket_status: "sold_out" };
  const soldOutLd = eventJsonLd(soldOutRow);
  ok(eventSchemaParityProblems(soldOutRow, soldOutLd).length === 0, "sold-out event passes parity");
  const lotteryRow = { ...liveRow, ticket_status: "lottery" };
  const lotteryLd = eventJsonLd(lotteryRow);
  ok(eventSchemaParityProblems(lotteryRow, lotteryLd).length === 0, "lottery event passes parity");

  // Negative controls: intentional schema/visible mismatches MUST be caught
  ok(eventSchemaParityProblems(liveRow, { ...liveLd, startDate: "2026-12-25" }).length > 0, "parity catches mismatched startDate");
  ok(eventSchemaParityProblems(liveRow, { ...liveLd, offers: { ...liveLd.offers, price: "99" } }).length > 0, "parity catches mismatched ticket price");
  ok(eventSchemaParityProblems(soldOutRow, { ...soldOutLd, offers: { ...soldOutLd.offers, availability: "https://schema.org/InStock" } }).length > 0, "parity catches InStock offer on sold-out event");
  ok(eventSchemaParityProblems({ ...liveRow, event_status: "cancelled" }, { ...liveLd, eventStatus: "https://schema.org/EventCancelled" }).length > 0, "parity catches active offers on cancelled event");

  // Honest "Last verified" dates
  ok(verifiedCheckDate("2026-12-07", "2026-12-08") === "2026-12-07", "verifiedCheckDate accepts real past YYYY-MM-DD");
  ok(verifiedCheckDate("2026-12-08T10:15:00Z", "2026-12-08") === "2026-12-08", "verifiedCheckDate accepts current ISO timestamp");
  for (const bad of [null, "", "recently", "Verified recently", "2026-02-31", "2022-05-01", "2026-12-09"]) {
    ok(verifiedCheckDate(bad, "2026-12-08") === null, `verifiedCheckDate rejects invalid/future/fabricated value: ${JSON.stringify(bad)}`);
  }
  const eventPageSrc = readFileSync(path.join(ROOT, "app/florida-events/[slug]/page.js"), "utf8");
  ok(!/Verified recently/.test(eventPageSrc), "app/florida-events/[slug]/page.js never fabricates 'Verified recently'");
  ok(/verifiedCheckDate/.test(eventPageSrc), "app/florida-events/[slug]/page.js uses verifiedCheckDate for Last verified display");
}

// ── 8. Docs & Board #9 zero-caching compliance ──────────────────────────────
{
  const requiredDocs = [
    "docs/seo/url-change-ledger-places-2026-12-07.md",
    "docs/seo/local-place-usefulness-standard.md",
    "docs/seo/recurring-holiday-update-plan.md",
    "docs/seo/seo-results-report-2026-12-07.md",
  ];
  for (const rel of requiredDocs) {
    ok(existsSync(path.join(ROOT, rel)), `required SEO documentation exists: ${rel}`);
  }
  const resultsReport = readFileSync(path.join(ROOT, "docs/seo/seo-results-report-2026-12-07.md"), "utf8");
  ok(resultsReport.includes("Pre-Release Baseline (28d)") && resultsReport.includes("TOTAL SITEMAP URLs"), "SEO results baseline report preserves baseline windows and sitemap diff tables");
  ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(resultsReport) && !/\/Users\//.test(resultsReport), "SEO results baseline report contains zero personal emails or local filesystem paths");
  const ledger = readFileSync(path.join(ROOT, "docs/seo/url-change-ledger-places-2026-12-07.md"), "utf8");
  ok(ledger.includes("[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]"), "URL change ledger explicitly marks pending GSC/PostHog baseline capture instead of fabricating numbers");

  const placesIndexRoute = readFileSync(path.join(ROOT, "app/places/page.js"), "utf8");
  const placesDetailRoute = readFileSync(path.join(ROOT, "app/places/[id]/page.js"), "utf8");
  ok(!/force-static/.test(placesIndexRoute), "app/places/page.js has no force-static caching change (#9)");
  ok(!/force-static/.test(placesDetailRoute), "app/places/[id]/page.js has no force-static caching change (#9)");
}

if (fails.length) {
  console.error("test-seo-20261207-places-quality: FAIL");
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-seo-20261207-places-quality: OK — ${pass} assertions (${indexedIds.length} offline eligible places, ${placeSlugCount()} clean slugs)`);
