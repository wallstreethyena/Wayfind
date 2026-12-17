// scripts/check-sitemap.mjs — sitemap membership + factual lastmod.
//
// Audit: sitemap.xml had 714 URLs, no durable product hubs, and 678 shared
// request-time lastmod values. lastmod must be a content date, not "now".
// Personalized / empty variants stay out. Thin noindex hubs stay out until
// they render crawlable inventory (same contract as check-seo.mjs).
//
// 2026-09-23 SEO recovery: listIndexedIds() stopped unioning the raw
// recently-searched wf_place_ids set (it churned and most of it had no
// durable content — see lib/placeEligibility.js). The two assertions this
// file used to run against lib/placeIndex.js's SOURCE TEXT ("must CALL
// unionIndexedAndAtlasIds(indexed, listPublishReadyAtlasIds())") described
// that old shape exactly and would fail on the new one even though the new
// one is correct — CLAUDE.md: when a guard goes red because the code moved,
// follow the code. Replaced with functional checks that CALL listIndexedIds()
// itself (no live Supabase reachable — credentials deleted below — so this
// exercises exactly the Atlas+GUIDES path a real build takes) and delegate
// the full eligibility/parity proof to scripts/check-place-sitemap-parity.mjs.
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

import { readFileSync } from "fs";
import { register } from "node:module";
import assert from "node:assert/strict";
import { atlasContentUpdated, listPublishReadyAtlasIds, unionIndexedAndAtlasIds } from "../lib/atlasPlaceAllowlist.js";
import { listGuidePlaceIds } from "../lib/guidePlaceIndex.js";
import { STANDALONE_GUIDE_INDEX } from "../lib/guideDedicatedRoutes.js";
import { placeIdForSegment, placePath } from "../lib/placePaths.js";

let pass = 0;
const fail = (m) => { console.error("check-sitemap: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const sm = readFileSync(new URL("../app/sitemap.js", import.meta.url), "utf8");

ok(!/const now = new Date\(\)/.test(sm), "request-time `const now = new Date()` lastmod churn is gone");
ok(!/lastModified:\s*now\b/.test(sm), "no URL may use request-time `now` as lastmod");
ok(/GUIDES\[slug\]\.updated/.test(sm), "guide lastmod stays the factual GUIDES[slug].updated date");
ok(!/lastModified:\s*new Date\(\)/.test(sm), "lastmod is never `new Date()` (request time)");

// Durable routes that actually have unique content.
for (const t of ['"/about"', '"/editorial-policy"', '"/how-wayfind-ranks"', '"/guides"', "EVENT_WINDOWS", "TOWN_HUBS", "BEACH_METROS", "listIndexedIds"]) {
  ok(sm.includes(t), "sitemap still lists durable content: " + t);
}

// Empty / personalized / share-state / thin-noindex variants stay out.
ok(!sm.includes('"/p/"') && !sm.includes("${SITE_URL}/p/") && !sm.includes('"/p"'),
  "/p/ share URLs stay out (infinite query space, noindex)");
ok(!/best-of\?city/.test(sm) && !sm.includes('"/best-of"'),
  "/best-of and personalized ?city= variants stay out (dynamic + personal, noindex; another worker owns the canonical)");
// 2026-11-03: /events graduated from a thin noindex GoScreen shell to a page that renders
// the next 14 days of curated listings (index: true; check-seo asserts it imports
// fetchCuratedEvents). It is now listed; the window lists remain asserted below.
ok(sm.includes('"/events"'), "/events renders real curated inventory and must be in the sitemap");
ok(!sm.includes('"/map"'), "/map hub stays out while it is a thin noindex GoScreen page");
ok(!sm.includes('"/coupons"'), "/coupons hub stays out while it is a thin noindex GoScreen page (do not invent deals)");
ok(sm.includes("EVENT_WINDOWS") && sm.includes("/events/${c}/${w}"),
  "durable event window lists remain the events product in the sitemap");
ok(/placeIds\.map\(\(id\) => \{\s*const row = \{ url: SITE_URL \+ placePath\(id\) \};/.test(sm),
  "the sitemap builds detail URLs for eligible place IDs using the public canonical path");
const lummusId = "ChIJ--RbNpK02YgRuBwrQraWUZQ";
assert.equal(placePath(lummusId), "/places/lummus-park-miami-beach");
assert.equal(placeIdForSegment("lummus-park-miami-beach"), lummusId);
assert.equal(placePath("ChIJ_nonPilot"), "/places/ChIJ_nonPilot");
assert.equal(placeIdForSegment("unrecognized-place"), "unrecognized-place");

// Atlas publish-ready allowlist size — unrelated to eligibility filtering,
// this is the raw card count (data/atlas/editorial-cards.json).
const atlasIds = listPublishReadyAtlasIds();
// 255 from #1021 + 8 sourced ChIJ cards from the 2026-08-29 owner batch (#1019)
// + 1 official North Redington Beach Frog Pond ChIJ from 2026-08-29e.
// 2026-09-29: owner-approved Atlas-590 completion (wayfind-atlas-editorial #1/#2) → additive merge: 262 live kept + 197 new = 459 (was 264); 28 held for source vetting.
// 2026-10-03: owner-requested Best Breakfast 2026 winners editorial (La Croisette, Bistro Café, Eggs Up Grill, two Keke's) → 459 + 5 = 464.
// 2026-10-20: owner-requested Best Cafés 2026 winners editorial (Café Bastille, Tealicious, Dolce and Bake, Hashtag Café, Joy Coffee, ATRIA Cafe) → 464 + 6 = 470.
// 2026-11-13: Best Experiences 2026 winners editorial (11 new cards; Gatorland already had one) → 470 + 11 = 481.
// 2026-12-16: Best of 2026 food winners editorial (Mexican, seafood, sushi, pizza, steakhouse: 30 winners, 26 new cards; Bubba Gump, Anna Maria Oyster Bar Ellenton, Dry Dock and Pop's Sunset Grill already had one) → 481 + 26 = 507.
const PUBLISH_READY = 507;
ok(atlasIds.length === PUBLISH_READY, `publish-ready Atlas allowlist drifted (got ${atlasIds.length}, want ${PUBLISH_READY})`);
const united = unionIndexedAndAtlasIds(["wf-indexed-only"], atlasIds);
ok(united.includes("wf-indexed-only") && united.includes(atlasIds[0]) && united.length === PUBLISH_READY + 1,
  `union must keep indexed ids and the ${PUBLISH_READY} Atlas cards without dumping inventory`);

const guideIds = listGuidePlaceIds();
ok(guideIds.length >= 50, `guide place index must expose at least the 50 restaurant picks fixed 2026-09-23 (got ${guideIds.length})`);

// Functional check (not source-regex): listIndexedIds() — the actual
// sitemap/generateStaticParams input — is reachable, non-empty with no live
// Supabase, and every publish-ready Atlas id that is itself durably eligible
// (has an address — see check-place-sitemap-parity.mjs for the ones that
// don't) actually lands in it, so a real place enters the sitemap the day
// its card/guide-pick is added, not the day a search first hits wf_place_ids.
register("./lib/placeDataNodeHook.mjs", import.meta.url);
const { listIndexedIds, excludeInventoryClosedPlaces } = await import("../lib/placeIndex.js");
const { mergePlacePage, atlasPlaceFor } = await import("../lib/atlasPlaceAllowlist.js");
const { isIndexable } = await import("../lib/placeData.js");

const indexedIds = await listIndexedIds(500);
ok(Array.isArray(indexedIds) && indexedIds.length > 0, "listIndexedIds() must return a non-empty set from Atlas+GUIDES content alone (no live Supabase in this run)");
let eligibleAtlasCount = 0;
for (const id of atlasIds) {
  const atlas = atlasPlaceFor(id);
  const merged = mergePlacePage(id, { skel: null, details: null, atlas, guide: null, editorial: null });
  if (merged && isIndexable(merged)) {
    eligibleAtlasCount++;
    ok(indexedIds.includes(id), `listIndexedIds() must include eligible publish-ready Atlas id ${id} — the sitemap would be missing a real place page`);
  }
}
ok(eligibleAtlasCount > 0, "POSITIVE CONTROL: at least one publish-ready Atlas id is itself durably eligible — otherwise the assertion above never actually ran");
console.log(`check-sitemap: listIndexedIds() carries all ${eligibleAtlasCount} eligible publish-ready Atlas ids (full eligibility/parity proof lives in check-place-sitemap-parity.mjs)`);

console.log(`check-sitemap: OK — ${pass} assertions (factual lastmod; durable membership; empty/personalized/thin hubs excluded; Atlas ${PUBLISH_READY} cards, ${guideIds.length} guide places, listIndexedIds() carries every eligible one)`);

// 2026-09-28 — the curated Florida events layer and the dedicated fall-festivals
// guide were indexable but missing from the sitemap (CLAUDE.md lesson 5).
{
  const smCode = sm.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(/export const revalidate\s*=\s*\d+/.test(smCode), "sitemap exports a numeric revalidate, so the curated events (a skipped read at build) are read at request time");
  ok(/floridaEventSitemapRows\(\s*await (?:fetchCuratedEvents|getSitemapEvents)\(\)/.test(smCode), "sitemap CALLS floridaEventSitemapRows on the curated read (direct, or the hourly cached reader at the same revalidate freshness)");
  ok(/try\s*\{[^}]*floridaEventSitemapRows[^}]*\}\s*catch/.test(smCode), "a failed events read is caught, so it drops the events and never the whole sitemap");
  ok(/\.\.\.floridaEvents\b/.test(smCode) && /\.\.\.dedicatedGuides\b/.test(smCode), "events + dedicated guides are spread into the returned sitemap array");
  ok(/`\$\{SITE_URL\}\/florida-events`/.test(smCode), "/florida-events hub is listed");
  ok(STANDALONE_GUIDE_INDEX.some(({ slug }) => slug === "florida-fall-festivals-2026") && /const dedicatedGuides = STANDALONE_GUIDE_INDEX\.filter[\s\S]*?\.map/.test(smCode), "dedicated fall-festivals guide is listed through the shared index");

  // Functional: CALL the row builder with fixtures, including negative controls.
  const { floridaEventSitemapRows } = await import("../lib/curatedEvents.js");
  const now = new Date("2026-09-28T16:00:00Z");
  const base = { event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x", city: "Sarasota", state: "FL", lat: 27.3, lng: -82.5 };
  const { isTrusted } = await import("../lib/curatedEvents.js");
  const good = { ...base, slug: "good-fest-2026", start_date: "2026-10-10", last_verified_at: "2026-09-20T00:00:00Z" };
  ok(isTrusted(good), "POSITIVE CONTROL: the fixture event passes isTrusted (otherwise every assertion below is vacuous)");
  const rows = floridaEventSitemapRows([
    good, { ...good }, // duplicate slug
    { ...base, slug: "past-fest", start_date: "2026-09-01" },
    { ...base, slug: "chicago-fest", start_date: "2026-10-10", state: "IL", lat: 41.9, lng: -87.6 },
    { ...base, slug: "cancelled-fest", start_date: "2026-10-10", event_status: "cancelled" },
    { ...base, slug: null, start_date: "2026-10-10" },
  ], "https://www.gowayfind.com", { now });
  ok(rows.length === 1 && rows[0].url === "https://www.gowayfind.com/florida-events/good-fest-2026", `only the upcoming trusted Florida event is listed, once (got ${JSON.stringify(rows.map((r) => r.url))})`);
  // 2026-12-05: lastmod is the later of the row's own check and the day the shared
  // event page last changed for every event (lib/eventPageUpdated.js), never request time.
  const { EVENT_PAGE_TEMPLATE_UPDATED, eventPageLastModified } = await import("../lib/eventPageUpdated.js");
  ok(/^\d{4}-\d{2}-\d{2}$/.test(EVENT_PAGE_TEMPLATE_UPDATED) && EVENT_PAGE_TEMPLATE_UPDATED <= new Date().toISOString().slice(0, 10), "the shared event page date is a real past YYYY-MM-DD day, never a future one");
  ok(rows[0].lastModified instanceof Date && rows[0].lastModified.toISOString().startsWith(EVENT_PAGE_TEMPLATE_UPDATED), "an event row checked before the shared page last changed takes the shared page's date (Brooksville said Oct 13 while its page changed in Dec)");
  const fresh = floridaEventSitemapRows([{ ...good, last_verified_at: "2099-01-02T03:04:05Z", start_date: "2099-02-01" }], "https://www.gowayfind.com", { now });
  ok(fresh.length === 1 && fresh[0].lastModified.toISOString() === "2099-01-02T03:04:05.000Z", "a row checked after the shared page changed keeps its own check time");
  const undated = floridaEventSitemapRows([{ ...good, last_verified_at: null }], "https://www.gowayfind.com", { now });
  ok(undated.length === 1 && undated[0].lastModified.toISOString().startsWith(EVENT_PAGE_TEMPLATE_UPDATED), "a row with no check date carries the shared page's date");
  ok(eventPageLastModified("not a date").toISOString().startsWith(EVENT_PAGE_TEMPLATE_UPDATED) && eventPageLastModified(null, { templateDay: "bad" }) === null, "an unreadable row date falls back to the shared page; a bad shared date yields no date at all");
  const { christmasResearchSitemapRows } = await import("../lib/christmasResearch.js");
  const xmas = christmasResearchSitemapRows("https://www.gowayfind.com", "2026-12-05");
  const xmasOld = xmas.filter((r) => !(r.lastModified instanceof Date) || r.lastModified.toISOString().slice(0, 10) < EVENT_PAGE_TEMPLATE_UPDATED);
  ok(xmas.length >= 100 && xmasOld.length === 0, `every Christmas research event page carries a date no older than the shared page (${xmas.length} rows, ${xmasOld.length} older)`);
  const smNoComments = sm.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(/slug === "christmas-in-florida" \? christmasLastModified/.test(smNoComments) && /christmasDay <= CHRISTMAS_SEASON_END/.test(smNoComments), "in season the Christmas hub carries today's date (its list loses an ended listing every day of the season), out of season none (static)");
  ok(!/christmasTopicPath\(slug\)[^)]*christmasLastModified/.test(smNoComments), "the narrower Christmas topic and region pages carry no daily date they would not earn (static)");
  const ends = new Set(xmas.length ? (await import("../lib/christmasResearch.js")).CHRISTMAS_RESEARCH_ROWS.map((r) => r.end_date || r.start_date).filter(Boolean) : []);
  const quiet = [];
  for (let d = new Date("2026-12-05T12:00:00Z"); d <= new Date("2027-01-06T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1)) if (!ends.has(d.toISOString().slice(0, 10))) quiet.push(d.toISOString().slice(0, 10));
  ok(quiet.length === 0, `the hub's daily date is earned: a listing ends on every day of the 2026 season (days with none: ${quiet.join(", ") || "none"})`);
  ok(floridaEventSitemapRows(null).length === 0, "a null read yields zero event rows, not a throw");
  console.log("check-sitemap: florida-events sitemap layer OK");
}

// Read all chunks and keep the order of the other eligible places. Model two
// inventory closures, one of each kind, separated by a request boundary.
// Handle a cold failure outside the cached loader. An empty fallback inside
// unstable_cache would hide recovered places for another hour.
assert.match(sm, /const placeIdsPromise = getSitemapPlaceIds\(\)\.catch\(\(\) => \{[^}]*return \[\];/);
const candidates = indexedIds.slice(0, 151);
const statuses = new Map([[candidates[0], "CLOSED_TEMPORARILY"], [candidates[150], "CLOSED_PERMANENTLY"]]);
const config = { url: "https://sitemap-fixture.invalid", key: "fixture" };
const originalFetch = globalThis.fetch;
try {
  const requested = [];
  globalThis.fetch = async (url) => {
    assert.equal(url.origin, config.url);
    assert.equal(url.pathname, "/rest/v1/wf_inventory");
    assert.equal(url.searchParams.get("select"), "place_id");
    const ids = url.searchParams.get("place_id").slice(4, -1).split(",");
    const allowed = url.searchParams.get("status").slice(4, -1).split(",");
    requested.push(...ids);
    return Response.json(ids.filter((id) => allowed.includes(statuses.get(id))).map((place_id) => ({ place_id })));
  };
  assert.equal(candidates.length, 151);
  assert.deepEqual(await excludeInventoryClosedPlaces(candidates, config), candidates.slice(1, -1));
  assert.deepEqual(requested, candidates);
  statuses.clear();
  assert.deepEqual(await excludeInventoryClosedPlaces(candidates, config), candidates);
  globalThis.fetch = async () => new Response(null, { status: 503 });
  await assert.rejects(excludeInventoryClosedPlaces(candidates, config), /closure lookup failed/);
} finally {
  globalThis.fetch = originalFetch;
}
const knownUpdate = atlasContentUpdated("ChIJfyPWjCh-54gR1SvWozmef5k");
assert.equal(knownUpdate, "2026-11-30");
assert.equal(atlasContentUpdated("unrecorded-place"), undefined);
for (const id of atlasIds) {
  const day = atlasContentUpdated(id);
  if (day !== undefined) assert.equal(new Date(day).toISOString().slice(0, 10), day);
}
console.log("check-sitemap: inventory closure, reopening, upstream failure and factual card date checks passed");
