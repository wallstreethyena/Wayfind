#!/usr/bin/env node
// scripts/test-cash-register-batch-2026-08-20b.mjs
//
// Locks cash-register factory batch 2. Three honest in-season Florida hops
// onto EXISTING cards. Live product H1/title named the place (not a nearby
// ramp, not searchResults, not another country, not another product).
//
//   The Bay Park            386845P1  dest 25738  H1: Kayak Paddling Experience at The Bay Park
//   Tampa Riverwalk         236733P1  dest 666    H1: 2 Person Mini Power Boat Rental at Tampa Riverwalk
//   Blue Spring State Park  431125P5  dest 25790  H1: St. Johns River Cruise - Blue Spring State Park
//   Little Toot Dolphin Adventure  179637P1  dest 22457  H1: Little Toot Dolphin Adventure at Clearwater Beach
//   Keys Huka Dive                 5608638P1 dest 276    H1: Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida
//
// TreeUmph! Adventure Course is EMPTY-SLOT. Owner-confirmed 2026-08-20:
// live d25738-22211P1 H1 is "Sorry, this product is unavailable". Do not
// replace with a similar-experiences rail SKU. Rank 38 stays 38.
//
// ASSERT ON THE CALL, not a substring. Rank is untouched. Shell Key stays
// 173028P1. Scallop HOLD-SKU 236862P2 never pins.

import { readFileSync } from "node:fs";
import { commerceHref } from "../lib/commerce.js";
import { PARTNER_OFFER_REGISTRY, partnerOfferById } from "../lib/partnerOfferRegistry.js";
import { PLACE_PARTNER_PICKS, RETIRED_VIATOR_PINS, pinServeability, placePartnerPick } from "../lib/placePartnerPicks.js";
import { PROVIDERS, resolveOffer } from "../lib/commerceProviders.js";
import { SUMMER_UNIVERSE } from "../lib/summerUniverse.js";
import { editorialFor } from "../lib/editorial.js";
import { pageNamesPlace } from "./place-register-factory.mjs";

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

const HOLD_SKU = "236862P2";
const SHELL_SKU = "173028P1";
const EGMONT_SKU = "237533P5";
const FORT_SKU = "324135P3";

const BATCH = [
  {
    name: "The Bay Park",
    sku: "386845P1",
    destId: "25738",
    h1: "Kayak Paddling Experience at The Bay Park",
  },
  {
    name: "Tampa Riverwalk",
    sku: "236733P1",
    destId: "666",
    h1: "2 Person Mini Power Boat Rental at Tampa Riverwalk",
  },
  {
    name: "Blue Spring State Park",
    sku: "431125P5",
    destId: "25790",
    h1: "St. Johns River Cruise - Blue Spring State Park",
    rankKey: "blue_spring_swim",
    rank: 10,
  },
  {
    name: "Little Toot Dolphin Adventure",
    sku: "179637P1",
    destId: "22457",
    h1: "Little Toot Dolphin Adventure at Clearwater Beach",
  },
  {
    name: "Keys Huka Dive",
    sku: "5608638P1",
    destId: "276",
    h1: "Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida",
    // H1 names Huka + Venice, not the full "Keys Huka Dive" phrase.
    named: "place-tokens",
  },
];

ok(BATCH.length === 5, `batch 2 table is the verified hops (got ${BATCH.length}) — an empty table makes every assertion below vacuous`);

// ── 2026-09-10: FOUR OF THESE FIVE PRODUCTS ARE GONE ─────────────────────
// The 2026-09-09 catalogue audit found no wf_experiences row for 386845P1,
// 236733P1, 431125P5 or 5608638P1. Every "returns a pin / builds a hop"
// assertion below was therefore certifying a Book button that resolved to
// offer-not-found and bounced the customer back to our homepage.
//
// The H1 / pageNamesPlace assertions still run over the WHOLE table: those test
// the naming probe, which is unaffected by whether the product is still sold,
// and they are the record of what was verified on the live page. Only the
// "this renders a paid CTA" assertions split.
const RETIRED = new Set(RETIRED_VIATOR_PINS.map((r) => String(r.offerId).toUpperCase()));
for (const row of BATCH) row.retired = RETIRED.has(String(row.sku).toUpperCase());
const LIVE_BATCH = BATCH.filter((r) => !r.retired);
const DEAD_BATCH = BATCH.filter((r) => r.retired);
ok(LIVE_BATCH.length >= 1,
  `at least one batch-2 pin is still live and fully asserted (got ${LIVE_BATCH.length}) — at zero, the paid-CTA assertions stop running entirely`);
ok(DEAD_BATCH.length >= 1,
  `the retired-pin branch is exercised (got ${DEAD_BATCH.length})`);

ok(placePartnerPick({ name: "Shell Key Preserve" })?.offerId === SHELL_SKU,
  "Shell Key keeps 173028P1 — this batch did not steal the founder pin");
ok(placePartnerPick({ name: "Egmont Key State Park" })?.offerId === EGMONT_SKU,
  "Egmont Key keeps 237533P5");
ok(placePartnerPick({ name: "Fort De Soto Park" })?.offerId === FORT_SKU,
  "Fort De Soto keeps the owner-verified e-bike SKU");
ok(placePartnerPick({ name: "Bayfront Park" }) === null,
  "Bayfront Park stays empty — The Bay Park kayak H1 names The Bay Park only");
ok(placePartnerPick({ name: "The Tampa Riverwalk" }) === null,
  "The Tampa Riverwalk does not inherit the Tampa Riverwalk mini-boat — exact name only");
ok(placePartnerPick({ name: "Blue Spring" }) === null,
  "bare Blue Spring does not inherit the state-park cruise");
ok(placePartnerPick({ name: "Kelly Park - Rock Springs" }) === null,
  "Kelly Park stays empty — Kings Landing kayak is not this park");
ok(placePartnerPick({ name: "Venice Beach" }) === null,
  "Venice Beach stays empty — canal kayak meets at South Venice Beach Ferry");
ok(placePartnerPick({ name: "Weedon Island Preserve" }) === null,
  "Weedon Island stays empty — St Pete mangrove kayak H1 does not name the preserve");
ok(!BATCH.some((r) => r.sku === HOLD_SKU),
  "batch 2 excludes the scallop HOLD-SKU");
ok(editorialFor("Little Toot Dolphin Adventure")?.name === "Little Toot Dolphin Adventure",
  "Little Toot is an existing editorial card — we did not invent a place");
ok(placePartnerPick({ name: "Clearwater Beach" }) === null,
  "Clearwater Beach stays empty — Little Toot is the named operator boat, not a beach pin");
ok(placePartnerPick({ name: "Anna Maria Island Dolphin Tours" })?.offerId === "203023P2",
  "AMI Dolphin Tours keeps sunset 203023P2 — no second SKU");
ok(placePartnerPick({ name: "Anna Maria Island Dolphin Tours" })?.offerId !== "203023P1",
  "203023P1 is not pinned on AMI Dolphin Tours");
ok(placePartnerPick({ name: "Oscar Scherer State Park" }) === null,
  "Oscar Scherer stays empty — 5666112P3 is not pinned");
ok(placePartnerPick({ name: "TreeUmph! Adventure Course" }) === null,
  "TreeUmph is empty-slot — 22211P1 live H1 is product unavailable");
ok(placePartnerPick({ name: "TreeUmph Adventure Course" }) === null,
  "TreeUmph alias without bang is also empty — do not replace with a similar SKU");
ok(placePartnerPick({ name: "Venice Beach" }) === null,
  "Venice Beach stays empty — Huka H1 names Venice Florida, not the Venice Beach card");
ok(placePartnerPick({ name: "Nokomis Public Beach" }) === null,
  "Nokomis Public Beach stays empty — Keys Huka Dive is the named operator");
ok(placePartnerPick({ name: "Sunken Gardens" }) === null,
  "Sunken Gardens stays empty — no admission product");
// 2026-12-04: the St. Petersburg Chihuly Collection now has its own verified
// Florida admission page (GetYourGuide t730381, Morean Arts Center, 720 Central
// Ave). The Seattle rule still holds: a bare "Chihuly" and a Seattle-located
// card never get it.
const chihulyPin = placePartnerPick({ name: "Chihuly Collection", lat: 27.771, lng: -82.644 });
ok(chihulyPin && chihulyPin.provider === "getyourguide" && chihulyPin.offerId === "stpete-gyg-chihuly-collection",
  "the St. Pete Chihuly Collection pins its own Florida admission page");
ok(placePartnerPick({ name: "Chihuly" }) === null
  && placePartnerPick({ name: "Chihuly Collection", lat: 47.621, lng: -122.35 }) === null,
  "a bare Chihuly name or a Seattle card stays empty — Seattle glass, not a Florida hop");
ok(placePartnerPick({ name: "Warm Mineral Springs" }) === null,
  "Warm Mineral Springs stays empty");
ok(placePartnerPick({ name: "Greenbrook" }) === null
  && placePartnerPick({ name: "Greenbrook Adventure Golf" }) === null,
  "Greenbrook stays empty");
ok(placePartnerPick({ name: "Bridge Street Pier" }) === null
  && placePartnerPick({ name: "Historic Bridge Street Pier" }) === null,
  "Bridge Street Pier stays empty");
ok(placePartnerPick({ name: "John Pennekamp Coral Reef State Park" })?.offerId !== "5608638P1",
  "Huka Venice SKU is not pinned on the Keys reef park");
// 5608638P1 is retired (absent from wf_experiences). The property defended
// here — Keys Huka Dive never wears a Keys-reef SKU, and the Keys reef park
// never wears the Venice Huka SKU — survives intact when the answer is null,
// and the negative assertion just above still runs unchanged.
ok(placePartnerPick({ name: "Keys Huka Dive" }) === null,
  "Keys Huka Dive paints no Book CTA — 5608638P1 is retired, and it never acquires a substitute product");
ok(pinServeability({ provider: "viator", offerId: "5608638P1" }).reason === "retired-absent-from-catalogue",
  "…5608638P1 is refused for the recorded catalogue reason");
ok(BATCH.find((r) => r.name === "Keys Huka Dive")?.destId === "276",
  "Keys Huka dest is Florida 276, not a Keys-reef destination");

for (const row of BATCH) {
  const expectedNamed = row.named || "place";
  ok(pageNamesPlace(row.h1, row.name) === expectedNamed,
    `live H1 still names ${row.name} (got ${pageNamesPlace(row.h1, row.name)})`);
  ok(pageNamesPlace("Sunset cruise somewhere else", row.name) === false,
    `a title that does not name ${row.name} is rejected — the H1 probe can fail`);

  const pick = placePartnerPick({ name: row.name });
  if (row.retired) {
    ok(pick === null, `${row.name}: no pin — ${row.sku} is absent from the catalogue and must not paint a Book button`);
    ok(pinServeability({ provider: "viator", offerId: row.sku }).reason === "retired-absent-from-catalogue",
      `${row.name}: ${row.sku} is refused for the recorded catalogue reason, not by silent deletion`);
    ok(placePartnerPick({ name: row.name.toLowerCase() }) === null,
      `${row.name}: containment is case-insensitive, exactly as the match is`);
    ok(!PLACE_PARTNER_PICKS.some((r) => String(r.offerId).toUpperCase() === String(row.sku).toUpperCase()),
      `${row.name}: ${row.sku} is not still pinned under some other alias`);
    continue;
  }
  ok(!!pick, `placePartnerPick({ name: "${row.name}" }) returns a pin`);
  ok(pick && pick.provider === "viator", `${row.name} is the viator provider (got ${pick && pick.provider})`);
  ok(pick && pick.offerId === row.sku, `${row.name} offerId is ${row.sku} (got ${pick && pick.offerId})`);
  ok(pick && pick.merchant === "Viator", `${row.name} disclosure merchant stays Viator`);
  ok(placePartnerPick({ name: row.name.toLowerCase() })?.offerId === row.sku,
    `${row.name} match is case-insensitive on the exact card name`);
  ok(placePartnerPick({ name: `${row.name} Extra` }) === null,
    `a superstring of "${row.name}" does not inherit the ticket`);

  const href = commerceHref({
    provider: pick && pick.provider,
    offerId: pick && pick.offerId,
    surface: "iconic_place_card",
    contentId: `guard-${row.sku}`,
  });
  ok(!!href, `${row.name}: commerceHref produced a hop`);
  ok(String(href).startsWith("/api/commerce/go?"),
    `${row.name}: Book is our redirect (got ${String(href).slice(0, 80)})`);
  {
    const q = new URLSearchParams(String(href).split("?")[1] || "");
    ok(q.get("provider") === "viator", `${row.name}: hop names provider=viator`);
    ok(q.get("offer") === row.sku, `${row.name}: hop carries offer=${row.sku}, not a reminted id`);
    ok(q.get("surface") === "iconic_place_card", `${row.name}: hop is attributed to the place-card surface`);
    ok(!q.has("click_id"), `${row.name}: static href does not mint a click_id`);
    ok(!q.has("product"), `${row.name}: hop is an offer-id lookup, not a request-supplied product URL`);
  }
  ok(!/viator\.com|searchResults/i.test(String(href)),
    `${row.name}: rendered href contains neither viator.com nor searchResults`);

  ok(!PARTNER_OFFER_REGISTRY[row.sku],
    `${row.sku} must not shadow the table lookup with a registry row`);
  ok(partnerOfferById(row.sku, "viator") === null,
    `${row.sku}: partnerOfferById refuses — dest comes from the catalogue`);
}

ok(pageNamesPlace("Kayak Paddling Experience at The Bay Park", "Bayfront Park") === false,
  "The Bay Park H1 does not name Bayfront Park — the near-miss probe can fail");
ok(pageNamesPlace("Little Toot Dolphin Adventure at Clearwater Beach", "Clearwater Beach") === "place-tokens"
  || pageNamesPlace("Little Toot Dolphin Adventure at Clearwater Beach", "Clearwater Beach") === "place",
  "positive control: the Little Toot H1 does mention Clearwater Beach as a location token");
ok(placePartnerPick({ name: "Clearwater Beach" }) === null,
  "naming Clearwater Beach in the H1 does not attach the operator SKU to a beach card");
ok(pageNamesPlace("2 Person Mini Power Boat Rental at Tampa Riverwalk", "Bayshore Boulevard") === false,
  "Riverwalk mini-boat H1 does not name Bayshore Boulevard");
ok(pageNamesPlace("Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida", "John Pennekamp Coral Reef State Park") === false,
  "Huka Venice H1 does not name the Keys reef park — Keys-reef fail-closed");
ok(pageNamesPlace("Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida", "Key West") === false,
  "Huka Venice H1 does not name Key West");
ok(pageNamesPlace("Shark Tooth Snorkeling Adventure and Huka Dive in Venice Florida", "Keys Huka Dive", "Venice") === "place-tokens",
  "Huka Venice H1 names Huka + Dive tokens and Venice, not a Keys-reef hop");

ok(PROVIDERS.viator.table === "wf_experiences" && PROVIDERS.viator.idColumn === "product_code",
  "viator stays table-backed (wf_experiences.product_code)");
ok(typeof PROVIDERS.viator.resolve !== "function",
  "viator has no registry resolve that would need a pasted product URL");

// A retired code's production reality: the catalogue answers with no rows and
// the redirect must fail closed rather than guess a destination.
for (const row of DEAD_BATCH) {
  const gone = await resolveOffer("viator", row.sku, {
    env: () => ({ url: "https://wayfind-guard.invalid", key: "guard-key" }),
    fetch: async () => ({ ok: true, json: async () => [] }),
  });
  ok(gone.error === "offer-not-found" && !gone.dest,
    `${row.name}: an empty catalogue makes ${row.sku} fail closed (got ${gone.error || "a dest"})`);
}

for (const row of LIVE_BATCH) {
  const canonical = `https://www.viator.com/tours/Wayfind-Guard/d${row.destId}-${row.sku}`;
  let lookedUp = "";
  const resolved = await resolveOffer("viator", row.sku, {
    env: () => ({ url: "https://wayfind-guard.invalid", key: "guard-key" }),
    fetch: async (u) => {
      lookedUp = String(u);
      return {
        ok: true,
        json: async () => [{ product_code: row.sku, product_url: canonical }],
      };
    },
  });
  ok(lookedUp.includes(row.sku) && lookedUp.includes("wf_experiences"),
    `resolveOffer looks up ${row.sku} on wf_experiences`);
  ok(!resolved.error && typeof resolved.dest === "string",
    `resolveOffer("viator", "${row.sku}") returns a dest (got ${resolved.error || "dest"})`);
  ok(resolved.dest && resolved.dest.includes(`${row.destId}-${row.sku}`),
    `${row.name}: resolved dest is this exact product`);
  ok(resolved.dest && !/searchResults/i.test(resolved.dest),
    `${row.name}: resolved dest is never searchResults`);
  ok(resolved.dest && !resolved.dest.includes(HOLD_SKU),
    `${row.name}: resolved dest is not the scallop HOLD-SKU`);
}

const hold = await resolveOffer("viator", HOLD_SKU, {
  env: () => ({ url: "https://wayfind-guard.invalid", key: "k" }),
  fetch: async () => { throw new Error("HOLD SKU must not hit the catalogue"); },
});
ok(hold.error === "denied-sku" && !hold.dest,
  `the scallop HOLD-SKU ${HOLD_SKU} is denied in resolveOffer`);

for (const row of BATCH) {
  if (!row.rankKey) continue;
  const entry = SUMMER_UNIVERSE.find((e) => e.key === row.rankKey);
  ok(!!entry, `${row.rankKey} remains an existing summer entry — we did not invent a place`);
  ok(entry && entry.rank === row.rank,
    `${row.rankKey} rank is still ${row.rank} (got ${entry && entry.rank}) — the pin did not buy a better rank`);
  ok(entry && entry.venue && entry.venue.name === row.name,
    `${row.rankKey} venue name is still "${row.name}"`);
}

const shell = SUMMER_UNIVERSE.find((e) => e.key === "shell_key");
ok(shell && shell.rank === 28, `Shell Key summer rank is still 28 (got ${shell && shell.rank})`);
const treeumph = SUMMER_UNIVERSE.find((e) => e.key === "treeumph_zip");
ok(treeumph && treeumph.rank === 38, `TreeUmph summer rank is still 38 (got ${treeumph && treeumph.rank})`);
ok(treeumph && treeumph.venue && treeumph.venue.name === "TreeUmph! Adventure Course",
  "TreeUmph venue name is unchanged — unpinning the hop did not delete the card");

function stripComments(src) {
  return String(src || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}
const placeSrc = stripComments(readFileSync(new URL("../lib/placePartnerPicks.js", import.meta.url), "utf8"));
ok(!/https:\/\/www\.viator\.com/i.test(placeSrc),
  "lib/placePartnerPicks.js has no raw viator.com URL — cards store the opaque offer id");
// Positive control, re-pointed 2026-09-10. Four of the five codes it named are
// retired, and they still appear in this file's source via RETIRED_VIATOR_PINS,
// so the old form would have gone on passing while proving nothing. Asserted on
// the placePick(...) DECLARATION, not a bare code substring, for the same reason.
ok(/placePick\("179637P1"/.test(placeSrc),
  "positive control: the surviving batch-2 product code is declared as a placePick(...) offer id");
for (const row of DEAD_BATCH) {
  ok(!new RegExp(`placePick\\(\\s*"${row.sku}"`).test(placeSrc),
    `${row.sku} is no longer declared as a placePick(...) pin — the product is catalogue-absent`);
  ok(RETIRED_VIATOR_PINS.some((r) => r.offerId === row.sku),
    `${row.sku} is recorded in RETIRED_VIATOR_PINS, so the replacement worklist knows about it`);
}
ok(/\b173028P1\b/.test(placeSrc),
  "positive control: Shell Key product code is still declared");
ok(!PLACE_PARTNER_PICKS.some((r) => String(r.offerId).toUpperCase() === "22211P1"),
  "dead SKU 22211P1 is not a placePick offer id");
ok(!/placePick\(\s*"22211P1"/.test(placeSrc),
  "dead SKU 22211P1 is not declared as a placePick(...) pin");
ok(!/\b203023P1\b/.test(placeSrc),
  "203023P1 is absent — AMI keeps the sunset SKU only");
ok(!/\b5666112P3\b/.test(placeSrc),
  "5666112P3 is absent — Oscar Scherer stays empty");
ok(!/\b292464P2\b/.test(placeSrc) && !/\b5560271P1\b/.test(placeSrc),
  "Mote night kayak and the other forbidden SKU are not place-pinned");
ok(!PLACE_PARTNER_PICKS.some((r) => String(r.offerId).toUpperCase() === HOLD_SKU),
  "the scallop HOLD-SKU is not a placePick offer id");
ok(!new RegExp(`placePick\\(\\s*"${HOLD_SKU}"`).test(placeSrc),
  "the scallop HOLD-SKU is not declared as a placePick(...) pin");

const cardSrc = stripComments(readFileSync(new URL("../app/components/IconicPlaceCard.js", import.meta.url), "utf8"));
ok(/commerceHref\(\{\s*provider:\s*partner\.provider/.test(cardSrc),
  "IconicPlaceCard builds the ticket href through commerceHref");
ok(!/https:\/\/www\.viator\.com/i.test(cardSrc),
  "IconicPlaceCard has no raw viator.com href");

ok(placePartnerPick({ name: "A Venue That Does Not Exist" }) === null,
  "an unlisted name is still null — the batch did not loosen exact-name matching");

if (fail.length) {
  console.error("test-cash-register-batch-2026-08-20b: FAIL");
  for (const m of fail) console.error("  - " + m);
  process.exit(1);
}
console.log(`test-cash-register-batch-2026-08-20b: OK — ${pass} assertions (${BATCH.length} picks CALLED through placePartnerPick + commerceHref + resolveOffer; live H1 names the place; no raw viator.com; no searchResults; no ${HOLD_SKU}; ranks unchanged)`);
