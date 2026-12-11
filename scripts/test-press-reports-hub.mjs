#!/usr/bin/env node
// scripts/test-press-reports-hub.mjs — locks /press (Press, Media & Local
// Organizers) and /reports (Florida Data Reports hub) plus lib/pressResource.js.
//
// Hermetic: zero network, zero live DB. Executes the real pure builders against
// Wayfind's real Christmas research listings and degraded fixtures, validates
// JSON-LD via lib/jsonLdCheck.js, checks canonical brand vault assets on disk,
// and verifies sitemap, llms.txt, ShareButton, no nested <main>, and copy rules.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { holidayReportModel } from "../lib/holidayReport.js";
import { lightsIndexModel } from "../lib/lightsIndex.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { ORG_ID, WEBSITE_ID } from "../lib/brandEntity.js";
import { SITE_URL } from "../lib/site.js";
import {
  PRESS_BRAND_ASSETS,
  PRESS_DESCRIPTION,
  PRESS_EMAIL,
  PRESS_FLORIDA_RESOURCES,
  PRESS_PATH,
  PRESS_TITLE,
  REPORTS_DESCRIPTION,
  REPORTS_PATH,
  REPORTS_TITLE,
  buildCitationSnippets,
  buildOrganizerMailto,
  escapeHtml,
  pressFactSheet,
  pressPageSchema,
  reportsIndexSchema,
} from "../lib/pressResource.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

const TODAY = "2026-12-09";

// 1. Metadata budgets & copy hygiene (no dashes, <=60 title, <=155 desc)
ok(PRESS_TITLE.length <= 60 && !DASH.test(PRESS_TITLE), `PRESS_TITLE fits <=60 chars without dashes (${PRESS_TITLE.length})`);
ok(PRESS_DESCRIPTION.length <= 155 && !DASH.test(PRESS_DESCRIPTION), `PRESS_DESCRIPTION fits <=155 chars without dashes (${PRESS_DESCRIPTION.length})`);
ok(REPORTS_TITLE.length <= 60 && !DASH.test(REPORTS_TITLE), `REPORTS_TITLE fits <=60 chars without dashes (${REPORTS_TITLE.length})`);
ok(REPORTS_DESCRIPTION.length <= 155 && !DASH.test(REPORTS_DESCRIPTION), `REPORTS_DESCRIPTION fits <=155 chars without dashes (${REPORTS_DESCRIPTION.length})`);

// 2. Live projection from real verified Christmas collection (zero fabricated counts)
const realListings = christmasBrowseListings([], TODAY);
const hr = holidayReportModel(realListings, { today: TODAY });
const li = lightsIndexModel(realListings, { today: TODAY });
const facts = pressFactSheet(hr, li, { today: TODAY });

ok(facts.hasData === true && facts.hasHoliday === true && facts.hasLights === true, "pressFactSheet reflects real verified holiday and lights models");
ok(facts.holiday.total === hr.total && hr.total > 100, `pressFactSheet total matches real holidayReportModel (${facts.holiday.total})`);
ok(facts.holiday.cityCount === hr.cityCount && hr.cityCount > 30, `pressFactSheet cityCount matches real holidayReportModel (${facts.holiday.cityCount})`);
ok(facts.lights.total === li.total && li.total > 20, `pressFactSheet lights total matches real lightsIndexModel (${facts.lights.total})`);
ok(facts.stats.length >= 3, `pressFactSheet emits at least 3 verified stat tiles (got ${facts.stats.length})`);
ok(facts.findings.length >= 3, `pressFactSheet emits computed findings (got ${facts.findings.length})`);
ok(facts.boatParadesCount != null && facts.boatParadesCount > 0, `pressFactSheet derives real boat parades count (${facts.boatParadesCount})`);
for (const f of facts.findings) {
  ok(!DASH.test(f.text), `fact sheet finding "${f.id}" carries no dashes`);
}

// 3. Degraded upstream (AGENTS.md §5: never invent numbers or fake zeroes)
const emptyFacts = pressFactSheet(null, null, { today: TODAY });
ok(emptyFacts.hasData === false && emptyFacts.hasHoliday === false && emptyFacts.hasLights === false, "degraded upstream sets hasData=false");
ok(emptyFacts.stats.length === 0 && emptyFacts.findings.length === 0, "degraded upstream emits zero stat tiles and zero findings");
ok(emptyFacts.holiday === null && emptyFacts.lights === null && emptyFacts.nye === null, "degraded upstream leaves sub-models null, never fake zeroes");

// 4. Citation snippets: canonical URLs, HTML escaping, zero dashes
const snippets = buildCitationSnippets({ siteUrl: SITE_URL, today: TODAY, holidayModel: hr, lightsModel: li });
ok(snippets.length === 4, `buildCitationSnippets returns 4 editorial snippets (got ${snippets.length})`);
for (const s of snippets) {
  ok(s.html.includes(`href="${SITE_URL}/`), `snippet ${s.id} links to canonical ${SITE_URL}`);
  ok(s.html.includes('rel="noopener"'), `snippet ${s.id} carries rel="noopener"`);
  ok(s.plainText.includes(`${SITE_URL}/`), `snippet ${s.id} plainText includes canonical URL`);
  ok(!DASH.test(s.title) && !DASH.test(s.description) && !DASH.test(s.plainText), `snippet ${s.id} copy has no dashes`);
}
const hostile = `https://www.gowayfind.com/?x="><script>alert(1)</script>&'q'`;
const escaped = escapeHtml(hostile);
ok(!escaped.includes("<script>") && escaped.includes("&lt;script&gt;") && escaped.includes("&quot;") && escaped.includes("&#39;"), "escapeHtml neutralizes hostile markup");
const hostileSnippets = buildCitationSnippets({ siteUrl: hostile, today: TODAY });
ok(hostileSnippets.every((s) => !s.html.includes("<script>")), "buildCitationSnippets escapes untrusted siteUrl");

// 5. Organizer & press mailto builders
const submitMail = buildOrganizerMailto("submit");
const pressMail = buildOrganizerMailto("press");
ok(submitMail.startsWith(`mailto:${PRESS_EMAIL}?subject=`), "organizer submit mailto targets hello@gowayfind.com");
ok(pressMail.startsWith(`mailto:${PRESS_EMAIL}?subject=`), "press inquiry mailto targets hello@gowayfind.com");

// 6. Structured data (JSON-LD) passes lib/jsonLdCheck.js with zero problems
const pressLd = pressPageSchema({ siteUrl: SITE_URL, today: TODAY });
const reportsLd = reportsIndexSchema({ siteUrl: SITE_URL, today: TODAY });
assert.deepEqual(jsonLdProblems(pressLd, "press"), []);
checks++;
assert.deepEqual(jsonLdProblems(reportsLd, "reports"), []);
checks++;
const pressWebPage = pressLd["@graph"].find((n) => n["@type"] === "WebPage");
const reportsCollection = reportsLd["@graph"].find((n) => n["@type"] === "CollectionPage");
ok(pressWebPage && pressWebPage.about["@id"] === ORG_ID && pressWebPage.isPartOf["@id"] === WEBSITE_ID, "/press WebPage links to canonical ORG_ID and WEBSITE_ID");
ok(reportsCollection && reportsCollection.mainEntity["@type"] === "ItemList" && reportsCollection.mainEntity.numberOfItems === 2, "/reports CollectionPage carries ItemList of 2 reports");
ok(pressLd["@graph"].some((n) => n["@type"] === "DataCatalog" && Array.isArray(n.dataset) && n.dataset.length === 2), "/press JSON-LD includes DataCatalog with both CSV datasets");
ok(reportsLd["@graph"].some((n) => n["@type"] === "DataCatalog" && Array.isArray(n.dataset) && n.dataset.length === 2), "/reports JSON-LD includes DataCatalog with both CSV datasets");

// 7. Brand vault integrity: every asset in PRESS_BRAND_ASSETS exists on disk and is approved in manifest.json
const manifest = JSON.parse(read("public/brand/wayfind/manifest.json"));
const approvedById = new Map(manifest.assets.filter((a) => a.approved_for_production === true).map((a) => [a.id, a]));
ok(PRESS_BRAND_ASSETS.length >= 4, "PRESS_BRAND_ASSETS lists at least 4 canonical brand assets");
for (const asset of PRESS_BRAND_ASSETS) {
  const row = approvedById.get(asset.id);
  ok(!!row && row.path === asset.path, `brand asset ${asset.id} matches approved entry in public/brand/wayfind/manifest.json`);
  ok(existsSync(path.join(ROOT, "public", asset.path.replace(/^\/+/, ""))), `brand asset file exists on disk: public${asset.path}`);
}
ok(PRESS_FLORIDA_RESOURCES.length >= 5, "PRESS_FLORIDA_RESOURCES lists canonical Florida hubs");

// 8. Route structure, ShareButton, no nested <main>, no <img>, no navigator.clipboard
for (const [rel, routePath] of [
  ["app/press/page.js", PRESS_PATH],
  ["app/reports/page.js", REPORTS_PATH],
]) {
  const src = strip(read(rel));
  ok(src.includes("canonical:"), `${rel} declares self-canonical`);
  ok(!/<main\b/.test(src), `${rel} renders no nested <main> (root layout owns <main>)`);
  ok((src.match(/<h1\b/g) || []).length === 1, `${rel} renders exactly one <h1>`);
  ok(/<ShareButton\b/.test(src) && src.includes("pageShareUrl("), `${rel} renders standard <ShareButton>`);
  ok(!/<img\b/i.test(src), `${rel} renders no raw <img> tags`);
  ok(src.includes('type="application/ld+json"'), `${rel} emits JSON-LD script`);
  ok(src.includes(routePath === PRESS_PATH ? "PRESS_PATH" : "REPORTS_PATH"), `${rel} uses shared path constant`);
}

const copyComp = strip(read("app/components/PressCopySnippet.js"));
ok(!/navigator\.clipboard/.test(copyComp), "PressCopySnippet.js does not use navigator.clipboard (reserved for unified share chooser)");
ok(copyComp.includes('document.execCommand("copy")'), "PressCopySnippet.js uses visible textarea select + execCommand copy");

// 9. Sitemap, llms.txt, and internal discovery links
const sitemapSrc = strip(read("app/sitemap.js"));
ok(sitemapSrc.includes("PRESS_PATH") && sitemapSrc.includes("REPORTS_PATH"), "app/sitemap.js registers both /press and /reports");

const llmsSrc = strip(read("app/llms.txt/route.js"));
ok(llmsSrc.includes("PRESS_PATH") && llmsSrc.includes("REPORTS_PATH"), "app/llms.txt/route.js lists both /press and /reports");
const llmsMod = await loadComponent(path.join(ROOT, "app/llms.txt/route.js"), ROOT);
const llmsRes = llmsMod.GET();
const llmsText = await llmsRes.text();
ok(llmsText.includes(`${SITE_URL}${PRESS_PATH}`) && llmsText.includes(`${SITE_URL}${REPORTS_PATH}`), "live llms.txt output contains canonical /press and /reports URLs");

for (const rel of [
  "app/about/page.js",
  "app/reports/florida-holiday-events-2026/page.js",
  "app/reports/florida-holiday-lights-index-2026/page.js",
]) {
  const src = strip(read(rel));
  ok(src.includes('href="/press"') && src.includes('href="/reports"'), `${rel} links to both /press and /reports`);
}

console.log(`test-press-reports-hub: OK — ${checks} assertions (/press & /reports verified against real holiday models, degraded safety, HTML escaping, JSON-LD, brand vault, sitemap & llms.txt)`);
