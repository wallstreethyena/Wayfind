#!/usr/bin/env node
// scripts/test-free-things-index-snapshot.mjs — Hermetic RENDER + CALL guard
// locking the frozen dated press snapshot for
// /reports/florida-free-things-to-do-index-2027 and its /data.csv endpoint.
//
// Proves BY CALL (never regex-only):
//   1. Exact frozen 2026-12-10 snapshot numbers render visibly on the page and
//      match /data.csv row-for-row and total-for-total (summary, all regions,
//      all 115 cities, all 90 permanent free places, every as_of cell).
//   2. Visible "Data as of" date renders in page DOM AND extracted Dataset
//      JSON-LD passes jsonLdProblems() with valid dateModified +
//      temporalCoverage.
//   3. Mutated live models (inflated synthetic places/events AND emptied live
//      arrays) DO change buildFreeThingsIndex2027() (positive control) while
//      leaving freeThingsIndexSnapshot(), freeThingsIndexModel(), rendered
//      page HTML, and data.csv HTTP output 100% invariant (bit-for-bit).
//   4. Deep-freeze immutability prevents in-memory caller mutation.
//
// Zero network calls, zero live DB reads, zero ambient process.env reads.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { htmlJsonLdProblems, jsonLdProblems } from "../lib/jsonLdCheck.js";
import { SITE_URL } from "../lib/site.js";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_DATA_VERIFIED,
  FREE_INDEX_PUBLISHED,
  FREE_INDEX_SNAPSHOT_DATE,
  buildFreeThingsIndex2027,
  computeLiveFreeThingsIndex2027,
  freeThingsIndexCsv,
  freeThingsIndexModel,
  freeThingsIndexSchema,
  freeThingsIndexSnapshot,
  reportLongDate,
} from "../lib/freeThingsIndex2027.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// ── 1. Committed frozen snapshot integrity & arithmetic reconciliation ───────
const rawSnapshot = JSON.parse(readFileSync(path.join(ROOT, "lib/freeThingsIndex2027Snapshot.json"), "utf8"));
const snap = freeThingsIndexSnapshot();
const model = freeThingsIndexModel();

ok(rawSnapshot.frozen === true && snap.frozen === true, "committed snapshot is explicitly marked frozen=true");
ok(
  snap.asOf === "2026-12-10" && FREE_INDEX_SNAPSHOT_DATE === "2026-12-10" && FREE_INDEX_DATA_VERIFIED === "2026-12-10",
  `frozen snapshot pins explicit data-as-of date 2026-12-10 (got ${snap.asOf})`,
);
ok(model === snap, "freeThingsIndexModel() returns the exact frozen snapshot object");
ok(
  snap.totalFree === 311 &&
    snap.totalFreePlaces === 90 &&
    snap.totalFreeEvents === 221 &&
    snap.totalPaid === 431 &&
    snap.totalPriced === 742 &&
    snap.totalUnpriced === 289 &&
    snap.totalAudited === 1031 &&
    snap.statewideFreeSharePct === 42 &&
    snap.cityCount === 115,
  `frozen 2026-12-10 press totals match published snapshot (free=${snap.totalFree}, places=${snap.totalFreePlaces}, events=${snap.totalFreeEvents}, share=${snap.statewideFreeSharePct}%, cities=${snap.cityCount})`,
);
ok(
  snap.totalFree === snap.totalFreePlaces + snap.totalFreeEvents &&
    snap.beachesParksTotal + snap.museumsCultureTotal + snap.waterfrontsFamilyTotal === snap.totalFreePlaces &&
    snap.totalPriced === snap.totalFree + snap.totalPaid &&
    snap.totalAudited === snap.totalPriced + snap.totalUnpriced,
  "frozen snapshot statewide arithmetic reconciles exactly",
);
ok(
  snap.topCities.length === 15 &&
    snap.topCities[0].city === "Sarasota" &&
    snap.topCities[0].rank === 1 &&
    snap.topCities[0].freeTotal === 26 &&
    snap.topCities[1].city === "Venice" &&
    snap.topCities[1].freeTotal === 16 &&
    snap.topCities[2].city === "Tampa" &&
    snap.topCities[2].freeTotal === 16,
  "frozen snapshot top ranked cities match published #1 Sarasota (26), #2 Venice (16), #2 Tampa (16)",
);

// Deep-freeze immutability check
ok(Object.isFrozen(snap) && Object.isFrozen(snap.cities) && Object.isFrozen(snap.cities[0]), "frozen snapshot and nested city rows are deeply Object.frozen");
let threwOnMutate = false;
try {
  snap.totalFree = 9999;
} catch {
  threwOnMutate = true;
}
ok(threwOnMutate && freeThingsIndexSnapshot().totalFree === 311, "mutating frozen snapshot throws in strict mode and leaves snapshot untouched");

// ── 2. Render real page.js + execute real data.csv/route.js & prove parity ───
const pagePath = path.join(ROOT, "app/reports/florida-free-things-to-do-index-2027/page.js");
const csvRoutePath = path.join(ROOT, "app/reports/florida-free-things-to-do-index-2027/data.csv/route.js");

const pageMod = await loadComponent(pagePath, ROOT);
const pageEl = await pageMod.default();
const pageHtml = renderToStaticMarkup(pageEl);

const csvRouteMod = await loadComponent(csvRoutePath, ROOT);
const csvRes = await csvRouteMod.GET();
const csvBody = await csvRes.text();
const expectedCsv = freeThingsIndexCsv(snap);

ok(csvRes.status === 200, `data.csv GET returns HTTP 200 (got ${csvRes.status})`);
ok((csvRes.headers.get("content-type") || "").includes("text/csv"), "data.csv GET serves text/csv");
ok(
  (csvRes.headers.get("content-disposition") || "").includes(`wayfind-florida-free-things-to-do-index-${snap.asOf}.csv`),
  "data.csv Content-Disposition filename pins the frozen snapshot asOf date",
);
ok(csvBody === expectedCsv, "data.csv GET body matches freeThingsIndexCsv(frozenSnapshot) byte for byte");

// Parse rendered page DOM & verify visible headline numbers, "Data as of" date, and Dataset JSON-LD
const dom = new JSDOM(pageHtml);
try {
  const doc = dom.window.document;
  const bodyText = doc.body.textContent || "";
  const longAsOf = reportLongDate(snap.asOf); // "December 10, 2026"

  const metaEl = doc.querySelector("[data-snapshot-as-of]");
  ok(
    Boolean(metaEl) &&
      metaEl.getAttribute("data-snapshot-as-of") === snap.asOf &&
      /data as of/i.test(metaEl.textContent || "") &&
      (metaEl.textContent || "").includes(longAsOf),
    `page visibly renders "Data as of ${longAsOf}" with data-snapshot-as-of="${snap.asOf}"`,
  );

  // Headline stat tiles match frozen snapshot exactly
  const statValues = [...doc.querySelectorAll("ul[aria-label*='headline numbers'] li span:first-child")].map((el) =>
    (el.textContent || "").trim(),
  );
  ok(
    statValues.length === 4 &&
      statValues[0] === String(snap.totalFree) &&
      statValues[1] === `${snap.statewideFreeSharePct}%` &&
      statValues[2] === String(snap.cityCount) &&
      statValues[3] === String(snap.totalFreePlaces),
    `rendered page headline stat tiles match frozen snapshot (${statValues.join(", ")})`,
  );

  // Answer summary renders exact frozen numbers
  const answerText = (doc.querySelector('[data-answer-summary="true"]')?.textContent || "").trim();
  ok(
    answerText.includes(snap.answerSummary) &&
      answerText.includes(String(snap.totalFree)) &&
      answerText.includes(`${snap.statewideFreeSharePct}%`) &&
      answerText.includes(String(snap.cityCount)),
    "rendered answer-first summary matches frozen snapshot text and counts",
  );

  // Top 15 table rows match frozen snapshot row-for-row
  const topRows = [...doc.querySelectorAll("#rankings > div table tbody tr")];
  ok(topRows.length === snap.topCities.length, `rendered top cities table has ${snap.topCities.length} rows (got ${topRows.length})`);
  let topRowsMatch = topRows.length === snap.topCities.length;
  for (let i = 0; i < Math.min(topRows.length, snap.topCities.length); i++) {
    const cells = [...topRows[i].querySelectorAll("td")].map((td) => (td.textContent || "").replace(/\s+/g, " ").trim());
    const c = snap.topCities[i];
    if (
      cells[0] !== `#${c.rank}` ||
      cells[1] !== c.city ||
      cells[2] !== c.region ||
      cells[3] !== String(c.freeTotal) ||
      cells[4] !== String(c.beachesParks) ||
      cells[5] !== String(c.museumsCulture) ||
      cells[6] !== String(c.waterfrontsFamily) ||
      cells[7] !== String(c.freeEventCount) ||
      !cells[8].startsWith(`${c.freeSharePct}%`)
    ) {
      topRowsMatch = false;
    }
  }
  ok(topRowsMatch, "rendered top-15 city table matches frozen snapshot cell-for-cell");

  // Full all-cities expandable table matches all 115 frozen snapshot cities
  const allRows = [...doc.querySelectorAll("#rankings details table tbody tr")];
  ok(allRows.length === snap.cities.length, `rendered full city table has all ${snap.cities.length} cities (got ${allRows.length})`);

  // JSON-LD extracted from rendered page HTML passes jsonLdCheck with valid Dataset dateModified & temporalCoverage
  const ldReport = htmlJsonLdProblems(pageHtml, "/reports/florida-free-things-to-do-index-2027");
  ok(
    ldReport.count >= 1 && ldReport.problems.length === 0,
    `rendered page JSON-LD passes htmlJsonLdProblems with 0 problems (${ldReport.problems.join("; ")})`,
  );
  const ldScript = doc.querySelector('script[type="application/ld+json"]');
  const parsedLd = ldScript ? JSON.parse(ldScript.textContent || "{}") : null;
  const dsNode = parsedLd?.["@graph"]?.find((n) => n["@type"] === "Dataset");
  const artNode = parsedLd?.["@graph"]?.find((n) => n["@type"] === "Article");
  ok(
    Boolean(dsNode) &&
      dsNode.datePublished === FREE_INDEX_PUBLISHED &&
      dsNode.dateModified === snap.asOf &&
      dsNode.temporalCoverage === `${FREE_INDEX_PUBLISHED}/2027-12-31`,
    `rendered Dataset JSON-LD emits datePublished=${FREE_INDEX_PUBLISHED}, dateModified=${snap.asOf}, temporalCoverage=${FREE_INDEX_PUBLISHED}/2027-12-31`,
  );
  ok(
    Boolean(artNode) && artNode.dateModified === snap.asOf,
    `rendered Article JSON-LD emits dateModified=${snap.asOf}`,
  );
  ok(
    Array.isArray(dsNode?.distribution) &&
      dsNode.distribution.some((d) => d.encodingFormat === "text/csv" && d.contentUrl === `${SITE_URL}${FREE_INDEX_CSV_PATH}`),
    "rendered Dataset JSON-LD links distribution text/csv to canonical data.csv URL",
  );
  ok(
    bodyText.includes(`of priced attractions and events are free (${snap.totalFree} of ${snap.totalPriced})`),
    "rendered page displays frozen numerator/denominator free-share ratio",
  );
} finally {
  dom.window.close();
}

// Validate schema builder directly as well
const directSchema = freeThingsIndexSchema(snap, { siteUrl: SITE_URL });
ok(jsonLdProblems(directSchema, "free-things-snapshot").length === 0, "freeThingsIndexSchema(frozenSnapshot) produces 0 jsonLdProblems");

// Parse data.csv row-for-row and prove exact reconciliation with frozen snapshot
const csvRows = parseCsvRows(csvBody);
const header = csvRows[0];
const dataRows = csvRows.slice(1);
ok(
  header.join(",") === "section,rank,label,region,free_total,free_places,beaches_parks,museums_culture,waterfronts_family,free_events,priced_total,free_share_pct,detail,as_of",
  "data.csv header matches expected schema",
);
ok(dataRows.length > 0 && dataRows.every((r) => r.length === header.length), "every data.csv row has exact column count");
ok(dataRows.every((r) => r[13] === snap.asOf), `every data.csv row carries frozen as_of=${snap.asOf}`);

const summaryRows = dataRows.filter((r) => r[0] === "summary");
const regionRows = dataRows.filter((r) => r[0] === "region");
const cityRows = dataRows.filter((r) => r[0] === "city");
const placeRows = dataRows.filter((r) => r[0] === "free_place");

ok(
  summaryRows.length === 2 &&
    Number(summaryRows[0][4]) === snap.totalFree &&
    Number(summaryRows[0][5]) === snap.totalFreePlaces &&
    Number(summaryRows[0][6]) === snap.beachesParksTotal &&
    Number(summaryRows[0][7]) === snap.museumsCultureTotal &&
    Number(summaryRows[0][8]) === snap.waterfrontsFamilyTotal &&
    Number(summaryRows[0][9]) === snap.totalFreeEvents &&
    Number(summaryRows[0][10]) === snap.totalPriced &&
    Number(summaryRows[0][11]) === snap.statewideFreeSharePct &&
    Number(summaryRows[1][4]) === snap.totalAudited,
  "data.csv summary rows match frozen snapshot totals and category counts exactly",
);
ok(
  regionRows.length === snap.regions.length &&
    regionRows.reduce((acc, r) => acc + Number(r[4]), 0) === snap.totalFree &&
    regionRows.every((r, idx) => r[2] === snap.regions[idx].region && Number(r[4]) === snap.regions[idx].freeTotal),
  `data.csv regional rows (${regionRows.length}) match frozen snapshot regions and sum to ${snap.totalFree}`,
);
ok(
  cityRows.length === snap.cities.length &&
    cityRows.reduce((acc, r) => acc + Number(r[4]), 0) === snap.totalFree &&
    cityRows.every((r, idx) => {
      const c = snap.cities[idx];
      return (
        Number(r[1]) === c.rank &&
        r[2] === c.city &&
        r[3] === c.region &&
        Number(r[4]) === c.freeTotal &&
        Number(r[5]) === c.freePlaceCount &&
        Number(r[6]) === c.beachesParks &&
        Number(r[7]) === c.museumsCulture &&
        Number(r[8]) === c.waterfrontsFamily &&
        Number(r[9]) === c.freeEventCount &&
        Number(r[10]) === c.pricedTotal &&
        Number(r[11]) === c.freeSharePct
      );
    }),
  `data.csv city rows (${cityRows.length}) match frozen snapshot row-for-row and sum to ${snap.totalFree}`,
);
ok(
  placeRows.length === snap.freePlaceDirectory.length &&
    placeRows.every((r, idx) => r[2] === snap.freePlaceDirectory[idx].name && r[3] === snap.freePlaceDirectory[idx].region),
  `data.csv free_place rows (${placeRows.length}) match frozen snapshot freePlaceDirectory row-for-row`,
);

// ── 3. Positive control + invariance under mutated live models ───────────────
// Construct inflated and emptied synthetic live records that WOULD dramatically
// change the index if the report/CSV read live data instead of the snapshot.
const inflatedPlaces = Array.from({ length: 500 }, (_, i) => ({
  placeId: `synthetic-atlantis-${i}`,
  name: `Atlantis Synthetic Free Beach ${i}`,
  city: "Atlantis",
  status: "free",
  rawCategory: "beaches",
  source: "mutated-live-test",
}));
const inflatedEvents = Array.from({ length: 5 }, (_, i) => ({
  id: `synthetic-ev-${i}`,
  name: `Atlantis Synthetic Free Parade ${i}`,
  city: "Atlantis",
  priceKind: "free",
  source: "mutated-live-test",
}));

// Positive control: live builder MUST reflect mutated live records
const inflatedLiveModel = buildFreeThingsIndex2027({
  places: inflatedPlaces,
  events: inflatedEvents,
  asOf: "2027-01-15",
});
const emptyLiveModel = buildFreeThingsIndex2027({
  places: [],
  events: [],
  asOf: "2027-01-15",
});
const computedLive = computeLiveFreeThingsIndex2027({
  asOf: "2027-01-15",
  records: { places: inflatedPlaces, events: inflatedEvents },
});
ok(
  inflatedLiveModel.totalFree === 505 &&
    inflatedLiveModel.cities[0]?.city === "Atlantis" &&
    computedLive.totalFree === 505 &&
    emptyLiveModel.totalFree === 0,
  `positive control: mutated live builders reflect inflated (${inflatedLiveModel.totalFree}, #1 ${inflatedLiveModel.cities[0]?.city}) and empty (${emptyLiveModel.totalFree}) arrays`,
);
const inflatedCsv = freeThingsIndexCsv(inflatedLiveModel);
ok(inflatedCsv.includes("Atlantis") && inflatedCsv.includes(",505,"), "positive control: CSV formatter reflects mutated live model when explicitly passed");

// Direct-call invariance: passing mutated live models/records does NOT change frozen snapshot or default CSV
const snapAfterInflated = freeThingsIndexSnapshot({ places: inflatedPlaces, events: inflatedEvents, liveModel: inflatedLiveModel });
const modelAfterInflated = freeThingsIndexModel({ places: inflatedPlaces, events: inflatedEvents, liveModel: inflatedLiveModel });
const modelAfterEmpty = freeThingsIndexModel({ places: [], events: [], liveModel: emptyLiveModel });
ok(
  snapAfterInflated.totalFree === 311 &&
    modelAfterInflated.totalFree === 311 &&
    modelAfterEmpty.totalFree === 311 &&
    modelAfterInflated.cities[0].city === "Sarasota" &&
    modelAfterEmpty.cities[0].city === "Sarasota",
  "direct-call invariance: passing inflated or emptied live records/models never alters frozen snapshot totals or rankings",
);
ok(
  freeThingsIndexCsv() === expectedCsv && !freeThingsIndexCsv().includes("Atlantis"),
  "default freeThingsIndexCsv() remains byte-identical to frozen snapshot and never leaks mutated live data",
);

// Module-level live-source mutation invariance via loadComponent sourceOverrides:
// Override live repo source modules (guides, NYE events, atlas enrichment, editorial index)
// with mutated/emptied exports and re-render BOTH page.js and data.csv/route.js.
const mutatedOverrides = new Map([
  [
    path.join(ROOT, "lib/guides.js"),
    `export const GUIDES = { "things-to-do-sarasota": { picks: [{ name: "Atlantis Mutated Beach", city: "Atlantis", placeCategory: "beaches" }] } };`,
  ],
  [
    path.join(ROOT, "lib/newYearsEve.js"),
    `export const NYE_RESEARCHED_2026 = []; export const NYE_TICKETED_2026 = [];`,
  ],
  [
    path.join(ROOT, "lib/atlasDecisionEnrichment.js"),
    `export const ATLAS_DECISION_ENRICHMENT_BY_ID = {};`,
  ],
  [
    path.join(ROOT, "lib/editorialIndex.js"),
    `export const EDITORIAL_INDEX_PATH = "/why-locals-go"; export const isListable = () => false;`,
  ],
]);

const mutatedPageMod = await loadComponent(pagePath, ROOT, { sourceOverrides: mutatedOverrides });
const mutatedPageHtml = renderToStaticMarkup(await mutatedPageMod.default());
const mutatedCsvMod = await loadComponent(csvRoutePath, ROOT, { sourceOverrides: mutatedOverrides });
const mutatedCsvRes = await mutatedCsvMod.GET();
const mutatedCsvBody = await mutatedCsvRes.text();

ok(
  mutatedPageHtml === pageHtml && !mutatedPageHtml.includes("Atlantis"),
  "module-level invariance: mutating/emptying live guides, NYE, atlas enrichment, and editorial index leaves rendered page HTML 100% identical",
);
ok(
  mutatedCsvRes.status === 200 && mutatedCsvBody === expectedCsv && !mutatedCsvBody.includes("Atlantis"),
  "module-level invariance: mutating/emptying live datasets leaves /data.csv HTTP output 100% byte-identical",
);

if (fail.length) {
  console.error(`test-free-things-index-snapshot: FAIL (${pass} passed, ${fail.length} failed)`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(
  `test-free-things-index-snapshot: OK — ${pass} assertions passed (frozen ${snap.asOf} snapshot: ${snap.totalFree} free across ${snap.cityCount} FL cities, ${snap.statewideFreeSharePct}% share; rendered page + Dataset JSON-LD + data.csv row-for-row parity and live-mutation invariance verified)`,
);
