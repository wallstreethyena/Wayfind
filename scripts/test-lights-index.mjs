#!/usr/bin/env node
// Locks the Florida Holiday Lights Index (lib/lightsIndex.js, lib/lightsIndexData.js
// and /reports/florida-holiday-lights-index-2026). Owner 2026-12-04: original,
// citable data from Wayfind's own listings; never invent dates, prices or
// counts, unknown stays unknown and is labeled. Asserts on the model's output
// (the CALL), with a known positive and a known negative for every rule, plus
// a consistency check against the real Christmas collection the page reads.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  LIGHTS_INDEX_CSV_PATH, LIGHTS_INDEX_PATH, lightsIndexCsv, lightsIndexListings, lightsIndexModel, lightsIndexRanking,
  lightsIndexSchema, seasonDays, displayFormats,
} from "../lib/lightsIndex.js";
import { lightsIndexData, lightsIndexTickets, lightsIndexTours } from "../lib/lightsIndexData.js";
import { christmasBrowseListings, filterChristmasBrowse } from "../lib/christmasBrowse.js";
import { holidayReportModel } from "../lib/holidayReport.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const TODAY = "2026-12-04"; // a Friday

const card = (id, over = {}) => ({
  id, event_id: id, kind: "event", name: id, title: id, city: "Tampa", region: "Tampa Bay",
  browse_categories: ["lights"], christmasRail: "lights", price_kind: "free", audience: "family",
  start_date: "2026-11-20", end_date: "2027-01-03", season_undated: false, dayRule: null,
  temporalStatus: { openingSoon: false }, ...over,
});

const fixtures = [
  card("lights-long"),
  card("drive", { browse_categories: ["drive-thru"], christmasRail: "shows-outings", price_kind: "paid", start_date: "2026-11-27", end_date: "2026-12-27", city: "Saint Petersburg" }),
  card("tie-a", { start_date: "2026-12-01", end_date: "2026-12-10", price_kind: "unannounced" }),
  card("tie-b", { start_date: "2026-12-11", end_date: "2026-12-20", name: "Zoo Lights", title: "Zoo Lights", price_kind: "paid", region: "Palm Beaches", city: "West Palm Beach" }),
  card("open-ended", { end_date: null, closing_unannounced: true }),
  card("undated", { season_undated: true, start_date: null, end_date: null, region: "Central Florida", city: "Orlando" }),
  card("parade", { browse_categories: ["parade"], christmasRail: "parades", start_date: "2026-12-05", end_date: "2026-12-05" }),
  card("tour-1", { kind: "tour", price_kind: "paid" }),
];

// 1. What counts: the Light displays and Drive thru lights types, never tours or parades.
const displays = lightsIndexListings(fixtures, TODAY);
const ids = new Set(displays.map((c) => c.id));
ok(ids.has("lights-long") && ids.has("drive") && ids.size === 6, "light and drive thru listings count, each once (" + [...ids].join(",") + ")");
ok(!ids.has("parade") && !ids.has("tour-1"), "negative: a parade and a third party tour are not light displays");

// 2. Season length is published fact: inclusive days, null when an end is unknown.
ok(seasonDays(card("x", { start_date: "2026-12-01", end_date: "2026-12-01" })) === 1, "a one date display is one day");
ok(seasonDays(card("x", { start_date: "2026-11-21", end_date: "2027-01-18" })) === 59, "Nov 21 to Jan 18 is 59 days, both ends counted");
ok(seasonDays(card("x", { closing_unannounced: true, end_date: null })) === null, "negative: no announced closing date has no season length");
ok(seasonDays(card("x", { season_undated: true })) === null, "negative: an undated season has no season length");

// 3. Ranking: longest first, ties share a rank, unknown lengths are listed but unranked.
const ranked = lightsIndexRanking(displays);
const byId = new Map(ranked.map((r) => [r.id, r]));
ok(ranked[0].id === "lights-long" && ranked[0].rank === 1, "the longest season ranks first");
ok(byId.get("tie-a").rank === byId.get("tie-b").rank && byId.get("tie-a").days === 10, "equal seasons share a rank");
ok(byId.get("open-ended").rank === null && byId.get("undated").rank === null, "unknown season lengths are never ranked");
ok(ranked.slice(-2).every((r) => r.rank === null), "unranked rows sit after every ranked row");

// 4. Formats come from the listing's own types (zoo from the venue or name only).
ok(displayFormats(byId.get("drive") ? fixtures[1] : null).includes("drive-thru"), "a drive thru type is the drive thru format");
ok(displayFormats(fixtures[3]).includes("zoo") && !displayFormats(fixtures[0]).includes("zoo"), "zoo is read from the name; negative: a plain display is not a zoo");

// 5. The model: free share only over priced displays; unknown stays its own number.
const m = lightsIndexModel(fixtures, { today: TODAY });
ok(m.total === 6 && m.free === 3 && m.paid === 2 && m.unannounced === 1, `price split ${m.free}/${m.paid}/${m.unannounced}`);
ok(m.freeShareOfPriced === 60, "free share is free / (free + paid), never over the unannounced");
ok(m.cities.some((c) => c.city === "St. Petersburg") && !m.cities.some((c) => c.city === "Saint Petersburg"), "city names fold to one spelling");
ok(m.closingUnannounced === 1 && m.undated === 1, "open ended and undated displays are counted as their own numbers");
ok(m.christmasDay === filterChristmasBrowse(displays, { date: "2026-12-25" }, TODAY).length, "the Christmas Day count is the browse's own one day filter");
assert.throws(() => lightsIndexModel(fixtures, { today: "Dec 4" }), /Eastern calendar date/); n++;
ok(!m.findings.some((f) => /\$\d/.test(f.text)), "no finding quotes a dollar amount");
ok(!m.findings.some((f) => /[–—]/.test(f.text)), "findings carry no dashes (owner copy rule)");

// 6. CSV: aggregate rows plus the ranked list, no links or hooks.
const csv = lightsIndexCsv(m);
ok(csv.startsWith("section,label,value,detail,as_of\n") && /\nindex,lights-long,45,rank 1/.test(csv), "CSV carries the ranked list with rank and days");
ok(!/https?:\/\//.test(csv) && !/\/florida-events\//.test(csv), "negative: the CSV carries no links");

// 7. Schema: Article + Dataset + ItemList, the list matching the ranked rows exactly.
const schema = lightsIndexSchema(m, { siteUrl: "https://www.gowayfind.com", description: "d" });
const types = schema["@graph"].map((g) => g["@type"]);
ok(["Article", "Dataset", "ItemList", "BreadcrumbList"].every((t) => types.includes(t)), "schema has Article, Dataset, ItemList and breadcrumbs");
const list = schema["@graph"].find((g) => g["@type"] === "ItemList");
ok(list.numberOfItems === m.ranking.filter((r) => r.rank != null).length && list.itemListElement[0].name === "lights-long", "the ItemList is the ranked rows in page order");
const ds = schema["@graph"].find((g) => g["@type"] === "Dataset");
ok(ds.distribution[0].contentUrl.endsWith(LIGHTS_INDEX_CSV_PATH) && ds.temporalCoverage === TODAY + "/" + m.seasonEnd, "the Dataset points at the CSV and the live date range");

// 8. Ticket buttons: only our /api/*/go routes or an organizer https link, never on free listings.
const t = lightsIndexTickets([
  card("paid-org", { price_kind: "paid", is_free: false, official_ticket_url: "https://example.org/tickets", ticket_status: "on_sale", link_ok: true, source_tier: 1 }),
  card("free-one", { price_kind: "free", is_free: true, official_ticket_url: "https://example.org/free" }),
], TODAY);
ok(!t.has("free-one"), "negative: a free display never gets a buy button");
for (const v of t.values()) ok(/^\/api\/[a-z0-9/_-]+\/go\?/i.test(v.href) || /^https:\/\//.test(v.href), "every ticket href is a go route or an https organizer page: " + v.href);
const tours = lightsIndexTours([
  { id: "v1", kind: "tour", title: "Lights Boat", city: "St. Augustine", browse_categories: ["lights"], tourRow: { cta: { href: "/api/commerce/go?provider=viator&offer=1" }, price: { kind: "from", text: "$44" } } },
  { id: "v2", kind: "tour", title: "Raw", city: "X", browse_categories: ["lights"], tourRow: { cta: { href: "https://www.viator.com/raw" } } },
  { id: "v3", kind: "tour", title: "Food tour", city: "X", browse_categories: ["dining"], tourRow: { cta: { href: "/api/commerce/go?provider=viator&offer=3" } } },
]);
ok(tours.length === 1 && tours[0].price === "$44", "only light tours with our commerce route are offered; negative: a raw partner URL and a non light tour are dropped");

// 9. Consistency with the real Christmas collection (the repo's research listings).
const real = christmasBrowseListings([], TODAY);
const rm = lightsIndexModel(real, { today: TODAY });
const lightsType = filterChristmasBrowse(real.filter((c) => c.kind !== "tour"), { category: "lights" }, TODAY).length;
ok(rm.total >= lightsType && rm.total > 60, `the Index counts at least every Light displays listing (${rm.total} >= ${lightsType})`);
const report = holidayReportModel(real, { today: TODAY });
const reportLights = report.types.find((x) => x.id === "lights");
ok(reportLights && reportLights.count === lightsType, "the Index and the Holiday Events Report agree on the Light displays count");
ok(rm.ranking.length === rm.total && rm.rankedCount + rm.closingUnannounced + rm.undated >= rm.total - 1, "every display is in the table, ranked or labeled");

// 10. A failed read shows no numbers; a failed deal read only drops partner buttons.
const failed = await lightsIndexData({ today: TODAY, browse: async () => { throw new Error("down"); }, readDeals: async () => ({ ok: true, deals: new Map() }) });
ok(failed.ok === false, "a failed Christmas read shows no numbers");
const empty = await lightsIndexData({ today: TODAY, browse: async () => ({ listings: [] }), readDeals: async () => null });
ok(empty.ok === false, "an empty collection shows no numbers, never zeros");
const good = await lightsIndexData({ today: TODAY, browse: async () => ({ listings: real }), readDeals: async () => { throw new Error("deals down"); } });
ok(good.ok === true && good.model.total === rm.total && good.tickets instanceof Map, "a failed deal read keeps the page and its numbers");

// 11. Wiring: the page reads the model, ships JSON-LD, and is linked and in the sitemap.
const PAGE = "app/reports/florida-holiday-lights-index-2026/page.js";
ok(existsSync(PAGE) && existsSync("app/reports/florida-holiday-lights-index-2026/data.csv/route.js"), "page and CSV route exist");
const code = readFileSync(PAGE, "utf8");
ok(/lightsIndexData\(\)/.test(code) && /lightsIndexSchema\(/.test(code) && /application\/ld\+json/.test(code), "the page reads the model and ships its JSON-LD");
ok(!/data-wf-own-theme/.test(code), "the page keeps the sitewide Christmas backdrop (owner 2026-11-28), so it never opts out of it");
ok(/LIGHTS_INDEX_PATH/.test(readFileSync("app/sitemap.js", "utf8")), "the Index is in the sitemap");
ok(readFileSync("app/christmas-in-florida/page.js", "utf8").includes(LIGHTS_INDEX_PATH), "the Christmas hub links the Index");
ok(readFileSync("app/christmas-in-florida/[topic]/page.js", "utf8").includes(LIGHTS_INDEX_PATH), "the Christmas topic pages link the Index");
ok(readFileSync("app/reports/florida-holiday-events-2026/page.js", "utf8").includes(LIGHTS_INDEX_PATH), "the Holiday Events Report links the Index");
ok(readFileSync("app/llms.txt/route.js", "utf8").includes(LIGHTS_INDEX_PATH), "llms.txt lists the Index");

console.log(`test-lights-index: OK (${n} assertions)`);
