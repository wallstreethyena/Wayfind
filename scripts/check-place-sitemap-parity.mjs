#!/usr/bin/env node
// scripts/check-place-sitemap-parity.mjs — 2026-09-23 SEO recovery.
//
// THE INVARIANT: the sitemap must never list a /places/{id} URL the page
// itself would noindex, and it must never churn because a random search put
// (or aged out of) wf_place_ids. Both are now a function of ONE predicate,
// lib/placeEligibility.js placeDurableEligibility(), computed once in
// mergePlacePage() (lib/atlasPlaceAllowlist.js) and read back by both
// lib/placeData.js isIndexable() and lib/placeIndex.js listIndexedIds(). This
// guard proves that predicate holds for real in-repo data — not by grepping
// source text, but by CALLING mergePlacePage/isIndexable exactly the way
// loadPlace() does, and by CALLING listIndexedIds() itself.
//
// A REAL DATA WRINKLE THIS GUARD DOCUMENTS RATHER THAN HIDES: not every
// publish-ready Atlas card carries an address (Atlas-590 never carries
// lat/lng at all — e.g. SeaWorld Orlando, ICON Park), and not every GUIDES
// pick with a substantive blurb carries coordinates (the food-city guides do;
// several "things to do" guides only name a city). Those ids have real,
// substantive Wayfind copy but no statable location — placeDurableEligibility
// correctly holds them back rather than shipping a LocalBusiness page with no
// address and no map link. This guard proves that is the ONLY reason any of
// them are held back (not some other regression), rather than asserting the
// unrealistic "100% of substantive content has coordinates too".
//
// HERMETIC ON PURPOSE — no network. Every assertion below runs on real Atlas
// cards and GUIDES picks already in this repo, plus small local fixtures, no
// live Supabase or Google reachable or required. `process.env` is only ever
// used to make sure Supabase credentials stay ABSENT for this run (a WRITE,
// via delete, which check-guard-hermeticity.mjs explicitly allows) — the two
// Supabase reads inside listIndexedIds()/loadPlace() (getVerifiedEditorial,
// listVerifiedEditorialIds) are already fail-soft to null/[] without env, so
// this guard exercises exactly the code path a local/CI build takes.
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

import { register } from "node:module";
register("./lib/placeDataNodeHook.mjs", import.meta.url);

const {
  mergePlacePage,
  atlasPlaceFor,
  listPublishReadyAtlasIds,
} = await import("../lib/atlasPlaceAllowlist.js");
const {
  listGuidePlaceIds,
  guidePlaceFor,
  guidePlaceHasSubstantiveDetail,
} = await import("../lib/guidePlaceIndex.js");
const { isIndexable, cityOf } = await import("../lib/placeData.js");
const { listIndexedIds } = await import("../lib/placeIndex.js");
const { placeDurableEligibility, hasStatableIdentity, hasSubstantiveWayfindText, isNationalChainPlace, guideExemptsChain, EDITORIAL_WHY_MIN_LEN, EDITORIAL_COPY_MIN_LEN } = await import("../lib/placeEligibility.js");
const { isNotPublicPlace } = await import("../lib/notPublicPlaces.js");

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// Mirrors exactly the identity shape lib/placeIndex.js's internal
// eligibleAtlasIds()/eligibleGuidePlaceIds() build, so this guard's
// "expected set" is derived independently of listIndexedIds() itself and can
// actually catch a regression in it, not just echo it.
const atlasIdentity = (id, { withGuide = false } = {}) => {
  const atlas = atlasPlaceFor(id);
  const guide = withGuide ? guidePlaceFor(id) : null;
  return { id, atlas, guide, name: atlas && atlas.name, lat: (guide && guide.lat) ?? null, lng: (guide && guide.lng) ?? null, address: (atlas && atlas.address) || (guide && guide.address) || null };
};
const guideIdentity = (id, { withAtlas = false } = {}) => {
  const guide = guidePlaceFor(id);
  const atlas = withAtlas ? atlasPlaceFor(id) : null;
  return { id, atlas, guide, name: (atlas && atlas.name) || (guide && guide.name), lat: guide && guide.lat, lng: guide && guide.lng, address: (atlas && atlas.address) || (guide && guide.address) || null };
};

// ── 1. Every publish-ready Atlas card renders through the REAL merge with
// details:null (no Google), and is durably eligible UNLESS it is missing an
// address (or explicitly suppressed in lib/notPublicPlaces.js). ───────────
const atlasIds = listPublishReadyAtlasIds();
ok(atlasIds.length > 0, "POSITIVE CONTROL: the Atlas publish-ready allowlist is non-empty — an empty list would make every assertion below vacuous");
let atlasEligible = 0, atlasHeldBack = 0, atlasExcludedChains = 0;
for (const id of atlasIds) {
  const { atlas, address } = atlasIdentity(id);
  ok(!!atlas, `${id} is in listPublishReadyAtlasIds() but atlasPlaceFor() returned nothing`);
  const merged = mergePlacePage(id, { skel: null, details: null, atlas, guide: null, editorial: null });
  ok(!!merged, `${id}: mergePlacePage produced no page from Atlas copy alone`);
  if (!merged) continue;
  if (isIndexable(merged)) {
    atlasEligible++;
  } else {
    atlasHeldBack++;
    if (isNationalChainPlace(atlas.name)) atlasExcludedChains++;
    ok(!address || isNotPublicPlace(id) || isNationalChainPlace(atlas.name), `${id}: not durably eligible for a reason OTHER than missing address, notPublicPlaces, or national-chain exclusion (name=${JSON.stringify(atlas.name)}, address=${JSON.stringify(address)})`);
  }
}
ok(atlasEligible + atlasHeldBack === atlasIds.length, "sanity: every publish-ready Atlas id was classified one way or the other");
ok(atlasExcludedChains >= 100, `national chain exclusion must prune the bloated Atlas chain cards (excluded ${atlasExcludedChains})`);
ok(atlasEligible > atlasIds.length / 2, `a MAJORITY of publish-ready Atlas cards must remain durably eligible (got ${atlasEligible}/${atlasIds.length})`);
console.log(`check-place-sitemap-parity: ${atlasEligible}/${atlasIds.length} publish-ready Atlas ids eligible via mergePlacePage(details:null); ${atlasExcludedChains} national chains pruned, ${atlasHeldBack - atlasExcludedChains} held back by missing address/suppression`);

// ── 2. Every GUIDES pick whose OWN blurb clears the substantive-detail bar
// renders through the real merge (guide-only, no skel/atlas/details), and is
// durably eligible UNLESS its guide record carries neither coordinates nor a
// street (or is explicitly suppressed in lib/notPublicPlaces.js). ──────────
const guideIds = listGuidePlaceIds();
ok(guideIds.length > 0, "POSITIVE CONTROL: the real GUIDES place index is non-empty");
const substantiveGuideIds = guideIds.filter((id) => guidePlaceHasSubstantiveDetail(guidePlaceFor(id)));
ok(substantiveGuideIds.length > 0, "POSITIVE CONTROL: at least one real GUIDES pick clears the substantive-detail bar — otherwise this loop proves nothing");
let guideEligible = 0, guideHeldBackByCoords = 0;
for (const id of substantiveGuideIds) {
  const { guide, lat, lng } = guideIdentity(id);
  const merged = mergePlacePage(id, { skel: null, details: null, atlas: null, guide, editorial: null });
  ok(!!merged, `${id}: mergePlacePage produced no page from a substantive GUIDES pick alone`);
  if (!merged) continue;
  if (isIndexable(merged)) {
    guideEligible++;
  } else {
    guideHeldBackByCoords++;
    ok(((lat == null || lng == null) && !guide.address) || isNotPublicPlace(id) || (isNationalChainPlace(guide.name) && !guideExemptsChain(guide)), `${id}: not durably eligible for a reason OTHER than missing coordinates/street, notPublicPlaces, or promo-freebie national chain exclusion (name=${JSON.stringify(guide.name)}, lat=${lat}, lng=${lng}, address=${JSON.stringify(guide.address)})`);
  }
}
ok(guideEligible + guideHeldBackByCoords === substantiveGuideIds.length, "sanity: every substantive GUIDES id was classified one way or the other");
ok(guideEligible > 0, `at least one substantive GUIDES pick must be durably eligible (got ${guideEligible}/${substantiveGuideIds.length}) — zero would mean the guide rung of the eligibility gate is broken, not just a data gap`);
console.log(`check-place-sitemap-parity: ${guideEligible}/${substantiveGuideIds.length} substantive GUIDES-linked ids eligible via mergePlacePage(details:null); ${guideHeldBackByCoords} held back only by missing coordinates, a missing street, or suppression (real GUIDES data gap, not a code defect)`);

// Negative control on the SAME shape: a GUIDES pick whose blurb does NOT
// clear the bar must not be eligible on guide content alone, even WITH
// coordinates — proves the bar is the TEXT length, not merely "has a guide".
const stubGuide = { placeId: "test-stub-guide", name: "Stub Cafe", description: "Good spot.", city: "Sarasota", category: "food", lat: 27.3, lng: -82.5, guideSlug: "fixture", guideTitle: "Fixture Guide" };
ok(guidePlaceHasSubstantiveDetail(stubGuide) === false, "PRECONDITION: the stub-blurb fixture must fail the substantive-detail bar, or the assertion below proves nothing");
const stubMerged = mergePlacePage("test-stub-guide", { skel: null, details: null, atlas: null, guide: stubGuide, editorial: null });
ok(!!stubMerged, "a stub-blurb GUIDES pick still renders (loadPlace does not notFound() it)");
ok(!isIndexable(stubMerged), "a stub-blurb GUIDES pick must NOT be durably eligible even WITH coordinates — a short blurb is not substantive content");

// ── 3. A bare skeleton (name + rating only — the doorway-page shape) must
// NOT be eligible, even with real coordinates and a real address. Ratings
// and review counts are explicitly excluded from placeDurableEligibility. ──
const bareSkel = { place_id: "test-bare-skeleton", name: "Bare Diner", lat: 27.4, lng: -82.5, category: "Food", signals: { rating: 4.7, reviews: 3200 } };
const bareMerged = mergePlacePage("test-bare-skeleton", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: null });
ok(!!bareMerged, "a real wf_place_ids skeleton still renders (existing behavior)");
ok(!isIndexable(bareMerged), `a name+rating-only skeleton must stay NOINDEX (got durableEligible=${bareMerged && bareMerged.durableEligible})`);
ok(hasStatableIdentity({ name: bareSkel.name, lat: bareSkel.lat, lng: bareSkel.lng, address: null }) === true,
  "PRECONDITION: the bare skeleton DOES clear identity (name + lat/lng) — so the noindex above is the CONTENT gate, not a missing-identity false negative");
ok(hasSubstantiveWayfindText({ atlas: null, guide: null, editorial: null }) === false,
  "…and clears no substantive-text source, which is the actual reason it fails");

// A skeleton with an address but STILL no substantive text must also fail —
// proves identity via address (not just lat/lng) is not enough on its own.
const addressedSkel = { place_id: "test-addressed-skeleton", name: "Addressed Diner", lat: null, lng: null, category: "Food", signals: { rating: 4.2, reviews: 50 } };
const addressedMerged = mergePlacePage("test-addressed-skeleton", { skel: addressedSkel, details: { address: "1 Real St, Sarasota, FL 34236" }, atlas: null, guide: null, editorial: null });
ok(!isIndexable(addressedMerged), "a real address plus a rating, with no substantive Wayfind text, still stays NOINDEX");

// A verified editorial row below EDITORIAL_WHY_MIN_LEN or below EDITORIAL_COPY_MIN_LEN must not qualify.
const shortEditorial = { place_id: "test-short-editorial", name: "Short Editorial Spot", why_here: "Nice place." };
const shortEdMerged = mergePlacePage("test-short-editorial", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: shortEditorial });
ok(!isIndexable(shortEdMerged), "a stub verified editorial why_here must NOT satisfy durableEligible");
const thinOneSentenceEditorial = { place_id: "test-thin-editorial", name: "Thin Editorial Spot", why_here: "A casual diner serving standard breakfast plates and coffee right off the highway with easy lot parking." };
ok(thinOneSentenceEditorial.why_here.length >= 80 && thinOneSentenceEditorial.why_here.length < EDITORIAL_WHY_MIN_LEN, "PRECONDITION: thin 1-sentence editorial clears old 80-char bar but sits below raised EDITORIAL_WHY_MIN_LEN");
const thinEdMerged = mergePlacePage("test-thin-editorial", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: thinOneSentenceEditorial });
ok(!isIndexable(thinEdMerged), "a 1-sentence generic editorial summary stays NOINDEX under the raised copy floor");

// A verified editorial row AT/ABOVE the raised bar, with identity, DOES qualify —
// positive control proving the editorial rung actually works end to end.
const LONG_WHY = "This waterfront Sarasota spot earns repeat visits for its cedar-shaded patio on the bay, dockside Gulf grouper sandwiches, and unhurried sunset views without resort crowds or valet markups.";
const LONG_TIP = "Arrive before 5:30 PM on weekends to grab a bayfront picnic table; free gravel lot fills fast.";
ok(LONG_WHY.length >= EDITORIAL_WHY_MIN_LEN && (LONG_WHY + " " + LONG_TIP).length >= EDITORIAL_COPY_MIN_LEN, "fixture why_here + local_tip must clear the raised editorial bar");
const longEditorial = { place_id: "test-long-editorial", name: "Editorial Spot", why_here: LONG_WHY, local_tip: LONG_TIP };
const longEdMerged = mergePlacePage("test-long-editorial", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: longEditorial });
ok(!!longEdMerged && isIndexable(longEdMerged), "a verified editorial row with substantive why_here + local_tip plus identity DOES satisfy durableEligible");
ok(longEdMerged.description === LONG_WHY, "the editorial why_here becomes the merged page's description (top of the priority order)");
const tipMerged = mergePlacePage("test-tip-editorial", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: { ...longEditorial, local_tip: "Park on the north lot; the south lot fills by 10.", best_time: "Weekday mornings" } });
ok(tipMerged.localTip === "Park on the north lot; the south lot fills by 10." && tipMerged.bestTime === "Weekday mornings", "verified editorial local_tip/best_time reach the page model");
const standaloneRichEditorial = { place_id: "test-standalone-editorial", why_here: LONG_WHY + " Local anglers dock along the seawall in the late afternoon while pelicans work the pilings." };
const noTipMerged = mergePlacePage("test-standalone-editorial", { skel: bareSkel, details: null, atlas: null, guide: null, editorial: standaloneRichEditorial });
ok(!!noTipMerged && isIndexable(noTipMerged) && noTipMerged.localTip === null && noTipMerged.bestTime === null, "standalone rich editorial (>=220 chars) indexes with no invented tip/best time");
const chainSkel = { place_id: "test-chain-dennys", name: "Denny's", lat: 27.4, lng: -82.5, category: "Food", signals: { rating: 4.1, reviews: 900 } };
const chainMerged = mergePlacePage("test-chain-dennys", { skel: chainSkel, details: null, atlas: null, guide: null, editorial: longEditorial });
ok(!isIndexable(chainMerged), "a national chain (Denny's) stays NOINDEX even with verified editorial copy when not featured in a written Wayfind guide");

// ── 4. cityOf never surfaces a street or a ZIP — the exact two cases named
// in the SEO-recovery work order. ───────────────────────────────────────────
ok(cityOf("123 Main St, Bradenton, FL 34205, USA") === "Bradenton",
  `cityOf must resolve "123 Main St, Bradenton, FL 34205, USA" to "Bradenton", got ${JSON.stringify(cityOf("123 Main St, Bradenton, FL 34205, USA"))}`);
ok(cityOf("1605 Fort Hamer Rd, Parrish, FL 34219, USA") === "Parrish",
  `cityOf must resolve "1605 Fort Hamer Rd, Parrish, FL 34219, USA" to "Parrish", got ${JSON.stringify(cityOf("1605 Fort Hamer Rd, Parrish, FL 34219, USA"))}`);
ok(!/\d/.test(cityOf("123 Main St, Bradenton, FL 34205, USA") || ""), "the resolved city must never contain a digit (a ZIP leaking through)");
ok(cityOf("6100 N LOCKWOOD RIDGE RD") === null, `a street-only Atlas address has no city (got ${JSON.stringify(cityOf("6100 N LOCKWOOD RIDGE RD"))}) — it must never become the title's city`);
ok(cityOf("Sarasota") === "Sarasota", "a lone city segment is still a city");

// ── 5. listIndexedIds() — the actual sitemap/generateStaticParams input —
// is a SORTED, deterministic function of Atlas + eligible-GUIDES content
// with no live Supabase reachable (credentials deleted above). Its result
// must equal EXACTLY the independently-recomputed expected set: every
// eligible Atlas id, every eligible GUIDES id, nothing else (no live
// Supabase means the editorial rung must contribute zero ids). ────────────
const indexedIds = await listIndexedIds(500);
ok(Array.isArray(indexedIds) && indexedIds.length > 0, "listIndexedIds() returned a non-empty array with no live Supabase reachable — Atlas alone must carry it");
const sorted = [...indexedIds].sort();
ok(JSON.stringify(indexedIds) === JSON.stringify(sorted), "listIndexedIds() must return a STABLE SORTED list, not database row order");

const expectedAtlas = atlasIds.filter((id) => !isNotPublicPlace(id) && placeDurableEligibility({ ...atlasIdentity(id, { withGuide: true }) }));
const expectedGuide = substantiveGuideIds.filter((id) => !isNotPublicPlace(id) && placeDurableEligibility({ ...guideIdentity(id, { withAtlas: true }) }));
ok(expectedAtlas.length >= atlasEligible, "sanity: eligible-Atlas count with guide exemptions is at least the Atlas-only eligible count");
ok(expectedGuide.length >= guideEligible, "sanity: eligible-GUIDES count with Atlas addresses is at least the guide-only eligible count");
const expected = new Set([...expectedAtlas, ...expectedGuide]);
let missing = 0, unexpected = 0;
for (const id of expected) { if (!indexedIds.includes(id)) missing++; }
ok(missing === 0, `listIndexedIds() dropped ${missing} id(s) that are independently eligible — sitemap would be missing real, indexable pages`);
for (const id of indexedIds) { if (!expected.has(id)) unexpected++; }
ok(unexpected === 0, `listIndexedIds() included ${unexpected} id(s) that are NOT independently eligible (and no live Supabase in this run to have supplied a legitimate editorial-only id) — sitemap/page parity broken`);

// A GUIDES id that clears the substantive-detail bar but lacks coordinates
// must be ABSENT from the sitemap set — the parity guarantee this whole file
// exists for, proven on a real production example when one exists.
const heldBackGuideId = substantiveGuideIds.find((id) => !isNotPublicPlace(id) && !expectedGuide.includes(id));
const eligibleGuideId = expectedGuide[0];
ok(!!eligibleGuideId && indexedIds.includes(eligibleGuideId), `POSITIVE CONTROL: an eligible GUIDES id (${eligibleGuideId}) IS in listIndexedIds(), so the exclusion below is about coordinates, not about guide ids never reaching the set`);
if (heldBackGuideId) {
  // Positive control for the absence below: the held-back id IS a real,
  // substantive GUIDES pick, so its absence is the coordinate gate at work.
  ok(substantiveGuideIds.includes(heldBackGuideId), `${heldBackGuideId} must be a real substantive GUIDES pick`);
  ok(!indexedIds.includes(heldBackGuideId), `${heldBackGuideId} has substantive content but neither coordinates nor a street and must be EXCLUDED from listIndexedIds() — it would render noindex`);
}

// ── 5b. The identity-resolution rung: a held-back curated id becomes
// eligible ONLY when the wf_place_ids row loadPlace() will read carries a
// name and real coordinates — the same identity the rendered page gets. ──
const { curatedIdsWithResolvedIdentity } = await import("../lib/placeIndex.js");
if (heldBackGuideId) {
  const g = guidePlaceFor(heldBackGuideId);
  const cand = [{ id: heldBackGuideId, name: g.name, address: null, atlas: null, guide: g }];
  ok(JSON.stringify(curatedIdsWithResolvedIdentity(cand, [{ place_id: heldBackGuideId, name: g.name, lat: 27.3, lng: -82.5 }])) === JSON.stringify([heldBackGuideId]),
    `${heldBackGuideId}: a wf_place_ids row with coordinates must resolve it into the sitemap set`);
  ok(curatedIdsWithResolvedIdentity(cand, [{ place_id: heldBackGuideId, name: g.name, lat: null, lng: null }]).length === 0,
    `${heldBackGuideId}: a wf_place_ids row with NO coordinates must not resolve it`);
  ok(curatedIdsWithResolvedIdentity(cand, []).length === 0, `${heldBackGuideId}: no identity row, no sitemap entry`);
  const merged = mergePlacePage(heldBackGuideId, { skel: { place_id: heldBackGuideId, name: g.name, lat: 27.3, lng: -82.5, signals: {} }, details: null, atlas: null, guide: g, editorial: null });
  ok(!!merged && isIndexable(merged), `${heldBackGuideId}: the page loadPlace() builds from that same row IS indexable — resolved sitemap entries stay in parity`);
}
ok(curatedIdsWithResolvedIdentity([{ id: "stub", name: "Stub", address: null, atlas: null, guide: { placeId: "stub", name: "Stub", description: "Good spot." } }], [{ place_id: "stub", name: "Stub", lat: 1, lng: 2 }]).length === 0,
  "identity never rescues a candidate without substantive Wayfind text");

// PARITY, by call, on every returned id: rebuilding it through mergePlacePage
// with the same allowlists loadPlace() would consult (no skel — no Supabase
// is reachable in this run) always comes out durably eligible.
for (const id of indexedIds) {
  const merged = mergePlacePage(id, { skel: null, details: null, atlas: atlasPlaceFor(id), guide: guidePlaceFor(id), editorial: null });
  ok(!!merged && isIndexable(merged), `listIndexedIds() included ${id}, but rebuilding it through mergePlacePage does not come out durably eligible — sitemap/page parity broken`);
}

// ── 5c. The render-time editorial read and the sitemap-membership editorial
// read must ask wf_editorial_servable for the SAME columns. They once
// differed (the render read selected a `name` column the view lacks, got a
// 400, fell back to null) and every editorial-only sitemap id rendered
// noindex. Proven by CALLING both readers against a stub fetch that records
// the URLs they issue. ─────────────────────────────────────────────────────
{
  const { getVerifiedEditorial, listVerifiedEditorialIds, EDITORIAL_SERVABLE_SELECT } = await import("../lib/placeIndex.js");
  const seen = [];
  const realFetch = globalThis.fetch;
  process.env.SUPABASE_URL = "https://stub.supabase.local";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-key";
  globalThis.fetch = async (url) => {
    const u = String(url);
    seen.push(u);
    const body = u.includes("/wf_place_ids")
      ? [
          { place_id: "ed-1", name: "Editorial One", lat: 27.3, lng: -82.5, category: "food" },
          { place_id: "ed-2", name: "Half Coords", lat: 27.3, lng: null },
          { place_id: "ed-chain", name: "Tractor Supply Co.", lat: 27.3, lng: -82.5, category: "shopping" },
        ]
      : [
          { place_id: "ed-1", why_here: LONG_WHY, local_tip: LONG_TIP },
          { place_id: "ed-2", why_here: LONG_WHY, local_tip: LONG_TIP },
          { place_id: "ed-chain", why_here: LONG_WHY, local_tip: LONG_TIP },
          { place_id: "ed-thin", why_here: thinOneSentenceEditorial.why_here },
        ];
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const row = await getVerifiedEditorial("ed-1");
    const ids = await listVerifiedEditorialIds();
    const selects = seen.filter((u) => u.includes("/wf_editorial_servable")).map((u) => new URL(u).searchParams.get("select"));
    ok(selects.length === 2, `both editorial readers must hit wf_editorial_servable (saw ${selects.length})`);
    ok(selects.every((x) => x === EDITORIAL_SERVABLE_SELECT), `the render and sitemap editorial reads must select the same columns (got ${JSON.stringify(selects)})`);
    ok(EDITORIAL_SERVABLE_SELECT.split(",").every((c) => ["place_id", "why_here", "local_tip", "best_time"].includes(c)), `EDITORIAL_SERVABLE_SELECT may only name columns the view is known to carry (got ${EDITORIAL_SERVABLE_SELECT})`);
    ok(!!row && row.why_here === LONG_WHY, "getVerifiedEditorial returns the row the view answered with");
    ok(ids.includes("ed-1"), "an editorial id with a name, both coordinates, and rich copy enters the sitemap set");
    ok(!ids.includes("ed-2"), "an editorial id with only one coordinate stays out: the page would not index it");
    ok(!ids.includes("ed-chain"), "a national chain editorial id stays out of the sitemap set");
    ok(!ids.includes("ed-thin"), "a thin 1-sentence editorial id stays out of the sitemap set");
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
}

// ── 6. Full round-trip predicate sanity, called directly (not just through
// mergePlacePage), so a future refactor of mergePlacePage's own wiring can't
// silently stop calling placeDurableEligibility while this file still passes
// via stale fixtures above. ─────────────────────────────────────────────────
ok(placeDurableEligibility({ name: "X", lat: 1, lng: 2, address: null, atlas: null, guide: null, editorial: null }) === false,
  "identity alone (no substantive text) is never eligible");
ok(placeDurableEligibility({ name: null, lat: 1, lng: 2, address: "1 St", atlas: { description: "Real sourced copy." }, guide: null, editorial: null }) === false,
  "substantive text alone (no name) is never eligible — a name is part of identity");
ok(placeDurableEligibility({ name: "X", lat: null, lng: null, address: null, atlas: { description: "Real sourced copy." }, guide: null, editorial: null }) === false,
  "substantive text with NEITHER lat/lng NOR address is never eligible — identity needs a location, not just a name");
ok(placeDurableEligibility({ name: "X", lat: 1, lng: 2, address: null, atlas: { description: "Real, sourced, substantive copy about this exact place." }, guide: null, editorial: null }) === false,
  "a short 55-char Atlas description stub is rejected under the raised copy floor");
ok(placeDurableEligibility({ name: "X", lat: 1, lng: 2, address: null, atlas: { description: LONG_WHY }, guide: null, editorial: null }) === true,
  "identity + one substantive source (Atlas >=160 chars) is eligible");
ok(placeDurableEligibility({ name: "Tractor Supply Co.", lat: 1, lng: 2, address: "1 Main St, Bradenton, FL", atlas: { description: LONG_WHY }, guide: null, editorial: null }) === false,
  "national chain with Atlas copy but no guide feature stays ineligible");

if (fail.length) {
  console.error("check-place-sitemap-parity: FAIL");
  fail.forEach((m) => console.error("  - " + m));
  process.exit(1);
}
console.log(`check-place-sitemap-parity: OK — ${pass} assertions (${atlasEligible}/${atlasIds.length} Atlas + ${guideEligible}/${substantiveGuideIds.length} GUIDES ids proven eligible with the address/coordinate gaps explained, doorway skeletons proven ineligible, cityOf never leaks a ZIP/street, listIndexedIds() is sorted+deterministic+in-parity)`);
