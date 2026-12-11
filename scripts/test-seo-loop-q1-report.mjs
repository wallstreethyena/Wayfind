#!/usr/bin/env node
// scripts/test-seo-loop-q1-report.mjs — locks the Q1 2027 flagship data PR
// report (/reports/florida-free-things-to-do-index-2027 + /data.csv),
// lib/freeThingsIndex2027.js, and registration in /reports, /press,
// app/sitemap.js, and app/llms.txt.
//
// Hermetic: zero network, zero live DB.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { SITE_URL } from "../lib/site.js";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_DESCRIPTION,
  FREE_INDEX_META_TITLE,
  FREE_INDEX_PATH,
  FREE_INDEX_TITLE,
  buildFreeThingsIndex2027,
  classifyPlaceAdmission,
  freeThingsCitationCard,
  freeThingsDatasetNode,
  freeThingsIndexCsv,
  freeThingsIndexModel,
  freeThingsIndexSchema,
} from "../lib/freeThingsIndex2027.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

// 1. Metadata budgets & copy hygiene (<=60 title, <=155 desc, zero dashes)
ok(
  FREE_INDEX_META_TITLE.length <= 60 && !DASH.test(FREE_INDEX_META_TITLE),
  `FREE_INDEX_META_TITLE <= 60 chars with no dashes (${FREE_INDEX_META_TITLE.length})`
);
ok(
  FREE_INDEX_DESCRIPTION.length <= 155 && !DASH.test(FREE_INDEX_DESCRIPTION),
  `FREE_INDEX_DESCRIPTION <= 155 chars with no dashes (${FREE_INDEX_DESCRIPTION.length})`
);
ok(!DASH.test(FREE_INDEX_TITLE), "FREE_INDEX_TITLE has no dashes");

// 2. Real repo dataset computation & exact arithmetic reconciliation
const model = freeThingsIndexModel();
ok(model.totalFree >= 250, `real dataset yields >= 250 verified free experiences (got ${model.totalFree})`);
ok(model.totalFreePlaces >= 75, `real dataset yields >= 75 always-free permanent places (got ${model.totalFreePlaces})`);
ok(model.totalFreeEvents >= 200, `real dataset yields >= 200 verified free community events (got ${model.totalFreeEvents})`);
ok(model.cityCount >= 100, `real dataset covers >= 100 Florida cities (got ${model.cityCount})`);
ok(
  model.totalFree === model.totalFreePlaces + model.totalFreeEvents,
  "statewide totalFree equals totalFreePlaces + totalFreeEvents"
);
ok(
  model.beachesParksTotal + model.museumsCultureTotal + model.waterfrontsFamilyTotal === model.totalFreePlaces,
  "statewide category counts sum exactly to totalFreePlaces"
);
ok(
  model.totalPriced === model.totalFree + model.totalPaid &&
    model.statewideFreeSharePct === Math.round((model.totalFree / model.totalPriced) * 100),
  "statewide free share is computed strictly over priced listings"
);
ok(model.regions.every((r) => r.region !== "Other Florida"), "all cities map to named Florida regions");

// Per-city mathematical reconciliation & clean highlight links
for (const c of model.cities) {
  assert.equal(
    c.beachesParks + c.museumsCulture + c.waterfrontsFamily,
    c.freePlaceCount,
    `${c.city}: category breakdown must equal freePlaceCount`
  );
  assert.equal(c.freePlaceCount + c.freeEventCount, c.freeTotal, `${c.city}: freePlaceCount + freeEventCount === freeTotal`);
  assert.equal(c.freeTotal + c.paidTotal, c.pricedTotal, `${c.city}: freeTotal + paidTotal === pricedTotal`);
  assert.equal(c.freeSharePct, Math.round((c.freeTotal / c.pricedTotal) * 100), `${c.city}: freeSharePct exact`);
  for (const h of c.highlights) {
    if (h.href) {
      assert.ok(h.href.startsWith("/places/") && !h.href.includes("ChIJ"), `${c.city} highlight uses clean /places/ slug: ${h.href}`);
    }
  }
  if (c.hubHref) {
    assert.ok(c.hubHref.startsWith("/things-to-do/"), `${c.city} hubHref points to /things-to-do/`);
  }
}
checks += 5;

// Zero false positives in permanent free place directory
const bannedFreeNames = [
  /arcade monsters/i,
  /state park/i,
  /lettuce lake/i,
  /busch gardens/i,
  /seaworld/i,
  /florida mall/i,
  /vineland premium outlets/i,
  /the ringling/i,
  /marie selby/i,
  /dal[ií] museum/i,
];
for (const p of model.freePlaceDirectory) {
  for (const rx of bannedFreeNames) {
    assert.ok(!rx.test(p.name), `negative control: paid/fee venue "${p.name}" must never enter freePlaceDirectory`);
  }
}
checks++;

// Answer-first key-findings summary: 40-60 words, zero dashes, cites #1 city & real headline counts
const summaryWords = model.answerSummary.trim().split(/\s+/).filter(Boolean).length;
ok(summaryWords >= 40 && summaryWords <= 60, `answerSummary is 40-60 words (got ${summaryWords})`);
ok(!DASH.test(model.answerSummary), "answerSummary carries zero dashes");
ok(
  model.answerSummary.includes(model.cities[0].city) &&
    model.answerSummary.includes(String(model.totalFree)) &&
    model.answerSummary.includes(`${model.statewideFreeSharePct}%`),
  "answerSummary cites exact real #1 city, totalFree, and statewideFreeSharePct"
);
ok(model.findings.length >= 5 && model.findings.every((f) => !DASH.test(f.text)), "findings exist and carry zero dashes");

// 3. Synthetic fixture positive & negative controls
ok(
  classifyPlaceAdmission({ name: "Arcade Monsters Lido Beach", category: "attractions" }).status === "paid",
  "negative control: paid arcade containing beach name stays paid"
);
ok(
  classifyPlaceAdmission({
    name: "Oscar Scherer State Park",
    category: "attractions",
    ownedTruth: { status: "PARKING_FEE_ONLY" },
  }).status === "paid",
  "negative control: parking-fee state park stays paid"
);
ok(
  classifyPlaceAdmission({ name: "The Florida Mall", category: "shopping", enrich: { isFree: true } }).status === "excluded",
  "negative control: shopping mall is excluded from free things to do"
);
ok(
  classifyPlaceAdmission({ name: "Mead Botanical Garden", category: "attractions" }).status === "free",
  "positive control: Mead Botanical Garden classifies as free"
);

const synthetic = buildFreeThingsIndex2027({
  asOf: "2026-12-10",
  places: [
    { placeId: "p1", name: "Siesta Beach", city: "Sarasota", status: "free", rawCategory: "beaches", source: "atlas" },
    { placeId: "p1", name: "Siesta Beach", city: "Sarasota", status: "free", rawCategory: "beaches", source: "guide" }, // dup
    { placeId: "p2", name: "Paid Aquarium", city: "Sarasota", status: "paid", rawCategory: "attractions", source: "atlas" },
    { placeId: "p3", name: "Unknown Venue", city: "Sarasota", status: "unpriced", rawCategory: "attractions", source: "atlas" },
  ],
  events: [
    { id: "e1", name: "Free Parade", city: "Sarasota", priceKind: "free" },
    { id: "e2", name: "Unpriced Fest", city: "Sarasota", priceKind: "unannounced" },
  ],
});
ok(
  synthetic.totalFree === 2 && synthetic.totalPaid === 1 && synthetic.totalUnpriced === 2 && synthetic.statewideFreeSharePct === 67,
  `synthetic dedup & denominator purity: free=${synthetic.totalFree} paid=${synthetic.totalPaid} unpriced=${synthetic.totalUnpriced} share=${synthetic.statewideFreeSharePct}%`
);

// 4. CSV generator & live route handler parity
const csvText = freeThingsIndexCsv(model);
ok(
  csvText.startsWith("section,rank,label,region,free_total,free_places,beaches_parks,museums_culture,waterfronts_family,free_events,priced_total,free_share_pct,detail,as_of\n"),
  "CSV begins with expected schema header"
);
ok(
  csvText.includes(`summary,,Verified free things to do statewide,Florida,${model.totalFree},${model.totalFreePlaces},`),
  "CSV statewide summary row matches model"
);
ok(
  csvText.includes(`city,1,${model.cities[0].city},`),
  `CSV includes #1 ranked city (${model.cities[0].city})`
);
ok(!/https?:\/\//.test(csvText), "negative control: CSV carries no raw URLs");

const csvRoutePath = path.join(ROOT, "app/reports/florida-free-things-to-do-index-2027/data.csv/route.js");
ok(existsSync(csvRoutePath), "CSV route file exists");
const csvRouteMod = await import("../app/reports/florida-free-things-to-do-index-2027/data.csv/route.js");
const csvRes = await csvRouteMod.GET();
const csvBody = await csvRes.text();
ok(csvRes.status === 200, "CSV route returns HTTP 200");
ok((csvRes.headers.get("content-type") || "").includes("text/csv"), "CSV route returns text/csv");
ok((csvRes.headers.get("content-disposition") || "").includes(".csv"), "CSV route sets attachment filename");
ok(csvBody === csvText, "CSV route output matches pure freeThingsIndexCsv(model) byte for byte");

// 5. Structured data (Article + Dataset + ItemList + BreadcrumbList) passes jsonLdCheck
const schema = freeThingsIndexSchema(model, { siteUrl: SITE_URL, description: FREE_INDEX_DESCRIPTION });
assert.deepEqual(jsonLdProblems(schema, "free-things-2027"), []);
checks++;
const graphTypes = schema["@graph"].map((n) => n["@type"]);
ok(
  ["Article", "Dataset", "ItemList", "BreadcrumbList"].every((t) => graphTypes.includes(t)),
  "JSON-LD graph includes Article, Dataset, ItemList, and BreadcrumbList"
);
const dsNode = schema["@graph"].find((n) => n["@type"] === "Dataset");
ok(
  dsNode &&
    Array.isArray(dsNode.distribution) &&
    dsNode.distribution.some((d) => d.encodingFormat === "text/csv" && d.contentUrl === `${SITE_URL}${FREE_INDEX_CSV_PATH}`),
  "Dataset JSON-LD points distribution.contentUrl to /reports/florida-free-things-to-do-index-2027/data.csv"
);
const itemListNode = schema["@graph"].find((n) => n["@type"] === "ItemList");
ok(
  itemListNode && itemListNode.numberOfItems === model.topCities.length,
  "ItemList JSON-LD matches topCities count"
);

// Citation card & Dataset node sanity
const cite = freeThingsCitationCard(model, { siteUrl: SITE_URL });
ok(cite.html.includes(`href="${SITE_URL}${FREE_INDEX_PATH}"`) && !DASH.test(cite.plainText), "citation card links canonically with zero dashes");
ok(freeThingsDatasetNode(SITE_URL).distribution[0].contentUrl === `${SITE_URL}${FREE_INDEX_CSV_PATH}`, "freeThingsDatasetNode exposes CSV URL");

// 6. Report page contract & guard compliance
const pageRel = "app/reports/florida-free-things-to-do-index-2027/page.js";
ok(existsSync(path.join(ROOT, pageRel)), "report page.js exists");
const pageSrc = strip(read(pageRel));
ok(pageSrc.includes("canonical:"), "report page declares self-canonical");
ok(!/<main\b/.test(pageSrc), "report page renders no nested <main>");
ok((pageSrc.match(/<h1\b/g) || []).length === 1, "report page renders exactly one <h1>");
ok(pageSrc.includes('data-answer-summary="true"'), "report page renders answer-first key-findings box");
ok(/<ShareButton\b/.test(pageSrc) && pageSrc.includes("pageShareUrl("), "report page renders standard <ShareButton>");
ok(!/<img\b/i.test(pageSrc), "report page renders zero raw <img> tags");
ok(
  /overflowX:\s*"auto"[\s\S]{0,40}overscrollBehaviorX:\s*"contain"/.test(pageSrc),
  "report page horizontal table wrapper pairs overflowX:auto with overscrollBehaviorX:contain"
);
ok(pageSrc.includes("siteTodayStr") && !/\.toISOString\(\)\.slice\(0, ?(?:10|7)\)/.test(pageSrc), "report page uses lib/siteTime");
ok(pageSrc.includes("LIGHTS_INDEX_PATH") && pageSrc.includes("/compare/") && pageSrc.includes("/press") && pageSrc.includes("/reports"), "report page cross-links Lights Index, /compare/*, /press, and /reports");

// 7. Registration in /reports, /press, app/sitemap.js, and app/llms.txt
const reportsSrc = strip(read("app/reports/page.js"));
ok(reportsSrc.includes("FREE_INDEX_PATH") && reportsSrc.includes("FREE_INDEX_CSV_PATH"), "app/reports/page.js registers 2027 index and CSV");

const pressSrc = strip(read("app/press/page.js"));
ok(pressSrc.includes("FREE_INDEX_PATH") && pressSrc.includes("FREE_INDEX_CSV_PATH") && pressSrc.includes("freeThingsCitationCard"), "app/press/page.js features 2027 index dataset, CSV, and copy-paste quote");

const sitemapSrc = strip(read("app/sitemap.js"));
ok(sitemapSrc.includes("FREE_INDEX_PATH"), "app/sitemap.js registers /reports/florida-free-things-to-do-index-2027");

const llmsSrc = strip(read("app/llms.txt/route.js"));
ok(llmsSrc.includes("FREE_INDEX_PATH") && llmsSrc.includes("FREE_INDEX_CSV_PATH"), "app/llms.txt/route.js imports 2027 index and CSV");
const llmsMod = await loadComponent(path.join(ROOT, "app/llms.txt/route.js"), ROOT);
const llmsText = await llmsMod.GET().text();
ok(
  llmsText.includes(`${SITE_URL}${FREE_INDEX_PATH}`) && llmsText.includes(`${SITE_URL}${FREE_INDEX_CSV_PATH}`),
  "live /llms.txt output contains canonical 2027 index URL and CSV URL"
);

console.log(`test-seo-loop-q1-report: OK — ${checks} assertions (real data=${model.totalFree} free across ${model.cityCount} FL cities, ${model.statewideFreeSharePct}% free share, CSV parity, JSON-LD, /reports + /press + sitemap + llms.txt verified)`);
