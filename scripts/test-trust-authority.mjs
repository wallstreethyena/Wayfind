#!/usr/bin/env node
// scripts/test-trust-authority.mjs — locks Wayfind's Benchmark #6 Trust Score
// & E-E-A-T authority architecture:
//   1. Site-wide Organization + Founder E-E-A-T entity graph (lib/brandEntity.js)
//      and footer discovery links (/press, /reports, /badge) in app/layout.js.
//   2. Top Rated on Wayfind venue badge lookup hub (/badge), slug-capable
//      /badge/[id], pure lookup/filter helpers, and /press -> /badge link.
//   3. Journalist citation engine: machine-readable JSON + CSV endpoints for
//      both Florida data reports (tested live against real handlers in good &
//      degraded states), upgraded Dataset JSON-LD (creator, license, usageInfo,
//      CSV/JSON/HTML distribution, temporalCoverage, spatialCoverage), and
//      one-click "Cite this Florida dataset" cards.
//   4. Rendered EditorialTrustBlock ("Verified by humans, rankings never for
//      sale") on /about, /how-wayfind-ranks, and /editorial-policy, plus
//      /llms.txt coverage for all authority hubs and machine-readable datasets.
//
// Hermetic: zero live network, zero live DB. Safe under NODE_ENV=production
// (uses renderToStaticMarkup, never React.act).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { SITE_URL } from "../lib/site.js";
import {
  BRAND_KNOWS_ABOUT,
  FOUNDER_ID,
  ORG_ID,
  WEBSITE_ID,
  aboutPageLd,
  founderNode,
  organizationNode,
  policyPageLd,
  siteGraph,
} from "../lib/brandEntity.js";
import {
  BADGE_HUB_DESCRIPTION,
  BADGE_HUB_PATH,
  BADGE_HUB_TITLE,
  filterBadgeDirectory,
  parseBadgeLookupInput,
} from "../lib/topRatedBadge.js";
import {
  HOLIDAY_REPORT_CSV_PATH,
  HOLIDAY_REPORT_JSON_PATH,
  HOLIDAY_REPORT_PATH,
  holidayReportJson,
  holidayReportModel,
  holidayReportSchema,
} from "../lib/holidayReport.js";
import {
  LIGHTS_INDEX_CSV_PATH,
  LIGHTS_INDEX_JSON_PATH,
  LIGHTS_INDEX_PATH,
  lightsIndexJson,
  lightsIndexModel,
  lightsIndexSchema,
} from "../lib/lightsIndex.js";
import {
  PRESS_PATH,
  REPORTS_PATH,
  badgeHubSchema,
  buildReportCitationCard,
  pressPageSchema,
  reportsIndexSchema,
} from "../lib/pressResource.js";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;
const TODAY = "2026-12-10";

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

// ── 1. Site-wide E-E-A-T Entity Graph & Footer Discovery ───────────────────
const org = organizationNode();
const founder = founderNode();
const graph = siteGraph();

ok(org.publishingPrinciples === `${SITE_URL}/editorial-policy`, "Organization declares publishingPrinciples");
ok(org.correctionsPolicy === `${SITE_URL}/editorial-policy#corrections`, "Organization declares correctionsPolicy");
ok(org.actionableFeedbackPolicy === `${SITE_URL}/editorial-policy#corrections`, "Organization declares actionableFeedbackPolicy");
ok(org.ethicsPolicy === `${SITE_URL}/how-wayfind-ranks`, "Organization declares ethicsPolicy");
ok(Array.isArray(org.contactPoint) && org.contactPoint.length >= 2, "Organization declares press and customer support contactPoint entries");
ok(org.contactPoint.some((c) => c.contactType === "press" && c.email === "hello@gowayfind.com" && c.url === `${SITE_URL}/press`), "Organization press contactPoint points to /press and hello@gowayfind.com");
ok(org.contactPoint.some((c) => c.contactType === "customer support" && c.email === "hello@gowayfind.com"), "Organization customer support contactPoint lists hello@gowayfind.com");
ok(Array.isArray(org.knowsAbout) && org.knowsAbout.length >= 5 && org.knowsAbout === BRAND_KNOWS_ABOUT, "Organization declares Florida topical knowsAbout array");
ok(/\bFlorida\b/.test(org.description) && !DASH.test(org.description), "Organization description reflects Florida-wide scope without dashes");
ok(founder["@id"] === FOUNDER_ID && founder.homeLocation && /Florida/.test(founder.homeLocation.name) && Array.isArray(founder.knowsAbout) && founder.knowsAbout.length >= 2, "founderNode carries Florida homeLocation and knowsAbout");

assert.deepEqual(jsonLdProblems(graph, "siteGraph"), []); checks++;
assert.deepEqual(jsonLdProblems(aboutPageLd(), "aboutPageLd"), []); checks++;
const policyLdSample = policyPageLd({ path: "/editorial-policy", name: "Wayfind editorial policy", description: "Editorial standards." });
assert.deepEqual(jsonLdProblems(policyLdSample, "policyPageLd"), []); checks++;

const layoutSrc = strip(read("app/layout.js"));
const companyNavStart = layoutSrc.indexOf('className="wf-footer-company"');
const companyNav = companyNavStart >= 0 ? layoutSrc.slice(companyNavStart, companyNavStart + 900) : "";
ok(companyNav.includes('href="/press"') && companyNav.includes('href="/reports"') && companyNav.includes('href="/badge"'), "app/layout.js footer company nav links /press, /reports, and /badge");

// ── 2. Top Rated Venue Badge Hub & Lookup Flow ─────────────────────────────
ok(BADGE_HUB_TITLE.length <= 60 && !DASH.test(BADGE_HUB_TITLE), `BADGE_HUB_TITLE fits <=60 chars without dashes (${BADGE_HUB_TITLE.length})`);
ok(BADGE_HUB_DESCRIPTION.length <= 155 && !DASH.test(BADGE_HUB_DESCRIPTION), `BADGE_HUB_DESCRIPTION fits <=155 chars without dashes (${BADGE_HUB_DESCRIPTION.length})`);

const parsedSlugUrl = parseBadgeLookupInput("https://www.gowayfind.com/places/lummus-park-miami-beach?utm_source=test");
ok(parsedSlugUrl && parsedSlugUrl.id === "ChIJ--RbNpK02YgRuBwrQraWUZQ" && parsedSlugUrl.badgeHref === "/badge/lummus-park-miami-beach", "parseBadgeLookupInput resolves full Wayfind place URL to canonical id and clean badge path");
const parsedPath = parseBadgeLookupInput("/places/ChIJN1t_tDeuEmsRUsoyG83frY4");
ok(parsedPath && parsedPath.id === "ChIJN1t_tDeuEmsRUsoyG83frY4" && parsedPath.badgeHref === "/badge/ChIJN1t_tDeuEmsRUsoyG83frY4", "parseBadgeLookupInput resolves relative /places/{id} path");
const parsedRawId = parseBadgeLookupInput("ChIJN1t_tDeuEmsRUsoyG83frY4");
ok(parsedRawId && parsedRawId.id === "ChIJN1t_tDeuEmsRUsoyG83frY4", "parseBadgeLookupInput accepts raw Google Place ID");
ok(parseBadgeLookupInput("") === null && parseBadgeLookupInput("../etc/passwd") === null && parseBadgeLookupInput("https://www.gowayfind.com/about") === null && parseBadgeLookupInput("hello world") === null, "parseBadgeLookupInput rejects empty, traversal, non-place URL, and spaced inputs");

const dirSample = [
  { id: "p1", segment: "columbia-restaurant-tampa", name: "Columbia Restaurant", city: "Tampa", category: "dining" },
  { id: "p2", segment: "ringling-museum-sarasota", name: "The Ringling", city: "Sarasota", category: "museums" },
  { id: "p3", segment: "siesta-key-beach", name: "Siesta Beach", city: "Sarasota", category: "beaches" },
];
const sarasotaHits = filterBadgeDirectory(dirSample, "sarasota", 10);
ok(sarasotaHits.length === 2 && sarasotaHits.every((x) => x.city === "Sarasota"), "filterBadgeDirectory filters by Florida city");
const columbiaHits = filterBadgeDirectory(dirSample, "columbia tampa", 10);
ok(columbiaHits.length === 1 && columbiaHits[0].id === "p1", "filterBadgeDirectory supports multi-token name + city queries");
ok(filterBadgeDirectory(dirSample, "nonexistent xyz", 10).length === 0, "filterBadgeDirectory returns empty array on no match");

const badgeHubLd = badgeHubSchema({ siteUrl: SITE_URL, description: BADGE_HUB_DESCRIPTION });
assert.deepEqual(jsonLdProblems(badgeHubLd, "badgeHub"), []); checks++;
const badgeWebPage = badgeHubLd["@graph"].find((n) => n["@type"] === "WebPage");
ok(badgeWebPage && badgeWebPage.about["@id"] === ORG_ID && badgeWebPage.isPartOf["@id"] === WEBSITE_ID, "/badge JSON-LD links to canonical ORG_ID and WEBSITE_ID");

const badgeHubSrc = strip(read("app/badge/page.js"));
ok(badgeHubSrc.includes("canonical:") && !/<main\b/.test(badgeHubSrc) && (badgeHubSrc.match(/<h1\b/g) || []).length === 1, "app/badge/page.js declares self-canonical, no nested <main>, and one <h1>");
ok(/<ShareButton\b/.test(badgeHubSrc) && badgeHubSrc.includes('pageShareUrl("/badge")'), "app/badge/page.js renders standard <ShareButton> over /badge");
ok(/<BadgeLookupClient\b/.test(badgeHubSrc) && !/<img\b/i.test(badgeHubSrc), "app/badge/page.js renders BadgeLookupClient and no raw <img>");

const badgeIdSrc = strip(read("app/badge/[id]/page.js"));
ok(badgeIdSrc.includes("placeIdForSegment(") && badgeIdSrc.includes('href="/badge"'), "app/badge/[id]/page.js resolves clean slugs via placeIdForSegment and links back to /badge");
ok(strip(read("app/press/page.js")).includes("BADGE_HUB_PATH"), "app/press/page.js links directly to /badge");

// ── 3. Journalist Citation & Machine-Readable Dataset Engine ───────────────
const realListings = christmasBrowseListings([], TODAY);
const hr = holidayReportModel(realListings, { today: TODAY });
const li = lightsIndexModel(realListings, { today: TODAY });

const hrJson = holidayReportJson(hr, { siteUrl: SITE_URL });
ok(hrJson.canonical_url === `${SITE_URL}${HOLIDAY_REPORT_PATH}` && hrJson.csv_url === `${SITE_URL}${HOLIDAY_REPORT_CSV_PATH}` && hrJson.json_url === `${SITE_URL}${HOLIDAY_REPORT_JSON_PATH}`, "holidayReportJson emits canonical, CSV, and JSON URLs");
ok(hrJson.summary.total === hr.total && hrJson.as_of === TODAY && hrJson.license === `${SITE_URL}/terms`, "holidayReportJson preserves live verified counts and license");

const liJson = lightsIndexJson(li, { siteUrl: SITE_URL });
ok(liJson.canonical_url === `${SITE_URL}${LIGHTS_INDEX_PATH}` && liJson.csv_url === `${SITE_URL}${LIGHTS_INDEX_CSV_PATH}` && liJson.json_url === `${SITE_URL}${LIGHTS_INDEX_JSON_PATH}`, "lightsIndexJson emits canonical, CSV, and JSON URLs");
ok(liJson.summary.total === li.total && liJson.ranking.length === li.ranking.length, "lightsIndexJson matches live Lights Index model");
ok(!JSON.stringify(liJson.ranking).includes("http"), "lightsIndexJson ranking carries aggregate facts only (no listing links)");

// Execute BOTH real data.json route handlers (healthy + degraded 503)
const hrRoute = await loadComponent(path.join(ROOT, "app/reports/florida-holiday-events-2026/data.json/route.js"), ROOT, {
  sourceOverrides: new Map([
    [path.join(ROOT, "lib/holidayReportData.js"), `export const holidayReportData = async () => globalThis.__wfTrustHrFixture;`],
  ]),
});
const liRoute = await loadComponent(path.join(ROOT, "app/reports/florida-holiday-lights-index-2026/data.json/route.js"), ROOT, {
  sourceOverrides: new Map([
    [path.join(ROOT, "lib/lightsIndexData.js"), `export const lightsIndexData = async () => globalThis.__wfTrustLiFixture;`],
  ]),
});
const prevHr = globalThis.__wfTrustHrFixture;
const prevLi = globalThis.__wfTrustLiFixture;
try {
  globalThis.__wfTrustHrFixture = { ok: true, today: TODAY, model: hr };
  const hrRes = await hrRoute.GET();
  const hrBody = await hrRes.json();
  ok(hrRes.status === 200 && hrRes.headers.get("access-control-allow-origin") === "*" && hrBody.summary.total === hr.total, "holiday data.json GET returns 200 CORS JSON with live totals");

  globalThis.__wfTrustHrFixture = { ok: false, today: TODAY, model: null };
  const hrDown = await hrRoute.GET();
  ok(hrDown.status === 503 && hrDown.headers.get("cache-control") === "no-store", "holiday data.json GET fails loudly with 503 no-store when data unavailable");

  globalThis.__wfTrustLiFixture = { ok: true, today: TODAY, model: li };
  const liRes = await liRoute.GET();
  const liBody = await liRes.json();
  ok(liRes.status === 200 && liRes.headers.get("access-control-allow-origin") === "*" && liBody.summary.total === li.total, "lights data.json GET returns 200 CORS JSON with live totals");

  globalThis.__wfTrustLiFixture = { ok: false, today: TODAY, model: null };
  const liDown = await liRoute.GET();
  ok(liDown.status === 503 && liDown.headers.get("cache-control") === "no-store", "lights data.json GET fails loudly with 503 no-store when data unavailable");
} finally {
  if (prevHr === undefined) delete globalThis.__wfTrustHrFixture; else globalThis.__wfTrustHrFixture = prevHr;
  if (prevLi === undefined) delete globalThis.__wfTrustLiFixture; else globalThis.__wfTrustLiFixture = prevLi;
}

// Upgraded Dataset JSON-LD across all 4 report/press schemas
for (const [label, ld] of [
  ["holidayReportSchema", holidayReportSchema(hr, { siteUrl: SITE_URL, description: "Holiday events data." })],
  ["lightsIndexSchema", lightsIndexSchema(li, { siteUrl: SITE_URL, description: "Holiday lights index." })],
  ["pressPageSchema", pressPageSchema({ siteUrl: SITE_URL, today: TODAY })],
  ["reportsIndexSchema", reportsIndexSchema({ siteUrl: SITE_URL, today: TODAY })],
]) {
  assert.deepEqual(jsonLdProblems(ld, label), []); checks++;
  const datasets = [];
  for (const node of ld["@graph"] || []) {
    if (node["@type"] === "Dataset") datasets.push(node);
    if (node["@type"] === "DataCatalog" && Array.isArray(node.dataset)) datasets.push(...node.dataset);
  }
  ok(datasets.length >= 1, `${label} includes at least one Dataset node`);
  for (const ds of datasets) {
    const formats = (ds.distribution || []).map((d) => d.encodingFormat);
    ok(Boolean(ds.creator) && ds.license === `${SITE_URL}/terms` && Boolean(ds.usageInfo), `${label} Dataset declares creator, license, and usageInfo`);
    ok(Boolean(ds.temporalCoverage) && ds.spatialCoverage && /Florida/.test(ds.spatialCoverage.name), `${label} Dataset declares temporalCoverage and Florida spatialCoverage`);
    ok(formats.includes("text/csv") && formats.includes("application/json") && formats.includes("text/html"), `${label} Dataset distributes CSV, JSON, and HTML (${formats.join(",")})`);
  }
}

// One-click "Cite this Florida dataset" cards
for (const [kind, model] of [["holiday", hr], ["lights", li]]) {
  const card = buildReportCitationCard(kind, model, { siteUrl: SITE_URL, today: TODAY });
  ok(card.audience === "Cite this Florida dataset", `${kind} citation card carries expected heading`);
  ok(card.plainText.includes(String(model.total)) && card.plainText.includes(card.reportUrl), `${kind} AP plain-text citation carries live count and canonical URL`);
  ok(card.html.includes('rel="noopener"') && card.html.includes(`href="${card.reportUrl}"`), `${kind} HTML citation carries canonical link and rel="noopener"`);
  ok(card.csvPath.endsWith("/data.csv") && card.jsonPath.endsWith("/data.json"), `${kind} citation card links CSV and JSON endpoints`);
  ok(!DASH.test(card.title) && !DASH.test(card.description) && !DASH.test(card.plainText), `${kind} citation card copy carries zero dashes`);

  const degraded = buildReportCitationCard(kind, null, { siteUrl: SITE_URL, today: TODAY });
  ok(!/\b0\s+verified\b/.test(degraded.plainText) && degraded.plainText.includes(degraded.reportUrl), `${kind} degraded citation card omits counts rather than faking zero`);
}
const hostileCard = buildReportCitationCard("holiday", hr, { siteUrl: 'https://www.gowayfind.com/?x="><script>alert(1)</script>', today: TODAY });
ok(!hostileCard.html.includes("<script>"), "buildReportCitationCard HTML-escapes untrusted siteUrl");

for (const [rel, jsonConst] of [
  ["app/reports/florida-holiday-events-2026/page.js", "HOLIDAY_REPORT_JSON_PATH"],
  ["app/reports/florida-holiday-lights-index-2026/page.js", "LIGHTS_INDEX_JSON_PATH"],
]) {
  const src = strip(read(rel));
  ok(/<PressCopySnippet\b/.test(src) && src.includes("buildReportCitationCard(") && src.includes(jsonConst), `${rel} renders PressCopySnippet citation card and links ${jsonConst}`);
}

// ── 4. Rendered Editorial Trust Block + llms.txt Coverage ──────────────────
for (const [routePath, rel] of [
  ["/about", "app/about/page.js"],
  ["/how-wayfind-ranks", "app/how-wayfind-ranks/page.js"],
  ["/editorial-policy", "app/editorial-policy/page.js"],
]) {
  const mod = await loadComponent(path.join(ROOT, rel), ROOT);
  const html = renderToStaticMarkup(mod.default());
  ok(html.includes("Verified by humans, rankings never for sale"), `${routePath} renders EditorialTrustBlock headline`);
  ok(html.includes('data-editorial-trust-block=""'), `${routePath} renders EditorialTrustBlock marker`);
  for (const href of ["/how-wayfind-ranks", "/editorial-policy", "/press", "/reports", "/badge"]) {
    ok(html.includes(`href="${href}"`), `${routePath} links ${href} inside rendered HTML`);
  }
  ok(html.includes('type="application/ld+json"'), `${routePath} emits JSON-LD script`);
  if (routePath === "/editorial-policy") {
    ok(html.includes('id="corrections"'), "/editorial-policy carries #corrections anchor matching Organization.correctionsPolicy");
  }
}

const llmsMod = await loadComponent(path.join(ROOT, "app/llms.txt/route.js"), ROOT);
const llmsRes = llmsMod.GET();
const llmsText = await llmsRes.text();
ok(llmsRes.status === 200, "llms.txt GET returns 200");
for (const target of [
  `${SITE_URL}${REPORTS_PATH}`,
  `${SITE_URL}${PRESS_PATH}`,
  `${SITE_URL}/how-wayfind-ranks`,
  `${SITE_URL}/editorial-policy`,
  `${SITE_URL}${BADGE_HUB_PATH}`,
  `${SITE_URL}/christmas-in-florida`,
  `${SITE_URL}/new-years-in-florida`,
  `${SITE_URL}${HOLIDAY_REPORT_CSV_PATH}`,
  `${SITE_URL}${HOLIDAY_REPORT_JSON_PATH}`,
  `${SITE_URL}${LIGHTS_INDEX_CSV_PATH}`,
  `${SITE_URL}${LIGHTS_INDEX_JSON_PATH}`,
]) {
  ok(llmsText.includes(target), `llms.txt includes ${target}`);
}

console.log(`test-trust-authority: OK — ${checks} assertions (E-E-A-T entity graph, footer discovery, /badge lookup & slug resolution, report JSON/CSV APIs & Dataset JSON-LD, rendered EditorialTrustBlock, and llms.txt verified)`);
