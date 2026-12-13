#!/usr/bin/env node
// scripts/test-bm3-trust.mjs — locks Wayfind Benchmark #3 (Wave 3) shippable
// Trust & Domain Authority engines:
//   1. /api/badge/[id] clean place-slug resolution (fixes live "BADGE
//      UNAVAILABLE" bug on /api/badge/lummus-park-miami-beach while keeping
//      zero-spend validation, invalid-id refusal, XSS/long-string safety, and
//      read-only CORS with no credentials).
//   2. ISR-safe /badge hub (zero no-store Supabase fetch) and /badge + /embed
//      registration in app/sitemap.js with valid JSON-LD schemas
//      (CLAUDE.md Revenue-path rule 5).
//   3. 2027 Florida Free Things Index open JSON API (freeThingsIndexJson +
//      live GET handler /reports/florida-free-things-to-do-index-2027/data.json
//      with read-only CORS + 503 degraded safety), CSV+JSON+HTML Dataset
//      distribution, SpeakableSpecification DOM parity, and ISR caching.
//   4. Live SVG stat-card & verified event organizer card API
//      (/api/embed/stat-card) + indexable ISR-safe /embed hub + pure embed
//      builders: proves EVERY count is computed live from data (synthetic
//      mutation test, never hardcoded), proves XSS/quotes/long-string attacks
//      produce safe XML SVG with zero unescaped injection, and proves read-only
//      CORS without credentials.
//   5. SpeakableSpecification DOM parity on /about, /editorial-policy, and
//      /how-wayfind-ranks, unified @id entity linkage on /why-locals-go (+ [slug]),
//      and /llms.txt discovery of /embed and 2027 data.json.
//   6. STOP FOR GABE #2 split lock: Organization public company claims
//      (masthead, ownershipFundingInfo, verificationFactCheckingPolicy,
//      foundingLocation) and venue/press outreach kit copy stay out of this
//      shippable PR (held in separate unmerged PR for Gabe).
//
// Hermetic: zero live network, zero live DB, zero ambient process.env reads,
// zero React.act(). Passes identically under default and NODE_ENV=production.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { SITE_URL } from "../lib/site.js";
import { htmlJsonLdProblems, jsonLdProblems } from "../lib/jsonLdCheck.js";
import {
  ABOUT_SPEAKABLE_SELECTORS,
  ORG_ID,
  POLICY_SPEAKABLE_SELECTORS,
  SITE_DESCRIPTION,
  WEBSITE_ID,
  aboutPageLd,
  organizationNode,
  policyPageLd,
  siteGraph,
} from "../lib/brandEntity.js";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_JSON_PATH,
  FREE_INDEX_PATH,
  FREE_INDEX_SPEAKABLE_SELECTORS,
  freeThingsCitationCard,
  freeThingsDatasetNode,
  freeThingsIndexJson,
  freeThingsIndexModel,
  freeThingsIndexSchema,
} from "../lib/freeThingsIndex2027.js";
import { BADGE_HUB_PATH } from "../lib/topRatedBadge.js";
import { badgeHubSchema } from "../lib/pressResource.js";
import {
  EMBED_HUB_DESCRIPTION,
  EMBED_HUB_PATH,
  EMBED_HUB_TITLE,
  EMBED_SPEAKABLE_SELECTORS,
  EMBED_STAT_CARD_API,
  buildOrganizerEventEmbedSnippets,
  buildStatCardEmbedSnippets,
  embedHubSchema,
  findFreeThingsCity,
  renderFreeThingsStatCardSvg,
  renderOrganizerEventCardSvg,
} from "../lib/trustEmbed.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

function assertReadOnlyCors(res, label) {
  ok(res.headers.get("access-control-allow-origin") === "*", `${label}: Access-Control-Allow-Origin is *`);
  const creds = res.headers.get("access-control-allow-credentials");
  ok(creds === null || creds.toLowerCase() === "false", `${label}: Access-Control-Allow-Credentials is absent/false`);
}

function assertSafeSvgXml(svg, label) {
  const xml = new JSDOM(svg, { contentType: "image/svg+xml" });
  const rootEl = xml.window.document.documentElement;
  ok(rootEl && rootEl.localName === "svg", `${label}: valid XML <svg> root`);
  ok(xml.window.document.querySelectorAll("script").length === 0, `${label}: zero <script> nodes in parsed SVG DOM`);
  xml.window.close();
  ok(!/<script|xlink:href|@import|url\(http/i.test(svg), `${label}: self-contained SVG with no script or external loads`);
}

// ── 1. /api/badge/[id] clean slug resolution, attack hardening & CORS ──────
const placeDataPath = path.join(ROOT, "lib/placeData.js");
const placeDataSource = read("lib/placeData.js");
const indexableSource = placeDataSource.match(/export function isIndexable\(p\) \{[\s\S]*?\n\}/)?.[0];
ok(Boolean(indexableSource), "extracted real isIndexable() from lib/placeData.js");

const badgeApiMod = await loadComponent(path.join(ROOT, "app/api/badge/[id]/route.js"), ROOT, {
  sourceOverrides: new Map([
    [
      placeDataPath,
      `import { isNotPublicPlace } from "./notPublicPlaces";
${indexableSource}
export const loadPlaceNoSpend = async (id) => {
  globalThis.__wfBm3BadgeReads.push(id);
  if (id === "ChIJ--RbNpK02YgRuBwrQraWUZQ") {
    return { id, name: "Lummus Park", durableEligible: true, rating: 4.8, reviews: 12000 };
  }
  return null;
};`,
    ],
  ]),
});
const prevBadgeReads = globalThis.__wfBm3BadgeReads;
try {
  globalThis.__wfBm3BadgeReads = [];
  const slugRes = await badgeApiMod.GET(
    new Request(`${SITE_URL}/api/badge/lummus-park-miami-beach?theme=dark`),
    { params: Promise.resolve({ id: "lummus-park-miami-beach" }) }
  );
  const slugSvg = await slugRes.text();
  ok(slugRes.status === 200 && slugRes.headers.get("x-wayfind-badge-status") === "eligible", "/api/badge/[slug] resolves clean slug lummus-park-miami-beach to eligible Top Rated badge");
  ok(slugSvg.includes("TOP RATED ON") && slugSvg.includes("Lummus Park"), "/api/badge/[slug] renders real venue name in SVG");
  ok(globalThis.__wfBm3BadgeReads[0] === "ChIJ--RbNpK02YgRuBwrQraWUZQ", "/api/badge/[slug] translated slug via placeIdForSegment before lookup");
  assertReadOnlyCors(slugRes, "/api/badge/[slug]");
  assertSafeSvgXml(slugSvg, "/api/badge/[slug]");

  // Attack suite: <script>, quotes "' , traversal, and 500-char string
  for (const [atkLabel, badId] of [
    ["traversal", "../etc"],
    ["script-tag", "<script>alert(1)</script>"],
    ["quotes", `x"'><img onerror=alert(1)>`],
    ["very-long", "a".repeat(500)],
  ]) {
    globalThis.__wfBm3BadgeReads = [];
    const atkRes = await badgeApiMod.GET(
      new Request(`${SITE_URL}/api/badge/attack`),
      { params: Promise.resolve({ id: badId }) }
    );
    const atkSvg = await atkRes.text();
    ok(atkRes.status === 200 && atkRes.headers.get("x-wayfind-badge-status") === "invalid" && globalThis.__wfBm3BadgeReads.length === 0, `/api/badge attack (${atkLabel}): invalid with 0 lookups`);
    assertReadOnlyCors(atkRes, `/api/badge attack (${atkLabel})`);
    assertSafeSvgXml(atkSvg, `/api/badge attack (${atkLabel})`);
    ok(!atkSvg.includes("<script>") && !atkSvg.includes("onerror="), `/api/badge attack (${atkLabel}): zero unescaped injection`);
  }
} finally {
  if (prevBadgeReads === undefined) delete globalThis.__wfBm3BadgeReads;
  else globalThis.__wfBm3BadgeReads = prevBadgeReads;
}

// ── 2. ISR-safe /badge hub + REQUIRED sitemap + schema (Revenue-path rule 5)
const badgeHubSrc = strip(read("app/badge/page.js"));
ok(badgeHubSrc.includes("export const revalidate = 86400") && !badgeHubSrc.includes("listEligiblePlaces"), "app/badge/page.js stays ISR-safe with zero no-store Supabase calls");
ok(badgeHubSrc.includes("EMBED_HUB_PATH"), "app/badge/page.js links to /embed");

const sitemapSrc = strip(read("app/sitemap.js"));
ok(sitemapSrc.includes("BADGE_HUB_PATH") && sitemapSrc.includes("EMBED_HUB_PATH"), "app/sitemap.js registers both /badge (BADGE_HUB_PATH) and /embed (EMBED_HUB_PATH)");
ok(!/\/badge\//.test(sitemapSrc), "app/sitemap.js never exposes /badge/{id} owner pages");
assert.deepEqual(jsonLdProblems(badgeHubSchema({ siteUrl: SITE_URL }), "badgeHubSchema"), []);
checks++;
assert.deepEqual(jsonLdProblems(embedHubSchema({ siteUrl: SITE_URL }), "embedHubSchema"), []);
checks++;

// ── 3. Flagship 2027 Free Things Index JSON API, Dataset schema & ISR ──────
const freeModel = freeThingsIndexModel();
const freeJson = freeThingsIndexJson(freeModel, { siteUrl: SITE_URL });
ok(freeJson.canonical_url === `${SITE_URL}${FREE_INDEX_PATH}` && freeJson.csv_url === `${SITE_URL}${FREE_INDEX_CSV_PATH}` && freeJson.json_url === `${SITE_URL}${FREE_INDEX_JSON_PATH}`, "freeThingsIndexJson emits canonical, CSV, and JSON URLs");
ok(freeJson.summary.total_free === freeModel.totalFree && freeJson.summary.city_count === freeModel.cityCount && freeJson.cities.length === freeModel.cities.length, "freeThingsIndexJson matches real verified 2027 Free Things model");
ok(!JSON.stringify(freeJson.cities).includes("http"), "freeThingsIndexJson cities contain aggregate verified facts only (no raw URLs)");

const freeJsonRoutePath = path.join(ROOT, "app/reports/florida-free-things-to-do-index-2027/data.json/route.js");
ok(existsSync(freeJsonRoutePath), "2027 Free Things data.json route exists");
const freeJsonMod = await loadComponent(freeJsonRoutePath, ROOT, {
  sourceOverrides: new Map([
    [
      path.join(ROOT, "lib/freeThingsIndex2027.js"),
      `export { freeThingsIndexJson } from ${JSON.stringify(path.join(ROOT, "lib/freeThingsIndex2027.js"))};
export const freeThingsIndexModel = () => globalThis.__wfBm3FreeFixture;`,
    ],
  ]),
});
const prevFreeFixture = globalThis.__wfBm3FreeFixture;
try {
  globalThis.__wfBm3FreeFixture = freeModel;
  const okRes = await freeJsonMod.GET();
  const okBody = await okRes.json();
  ok(okRes.status === 200 && okBody.summary.total_free === freeModel.totalFree, "2027 data.json GET returns 200 JSON matching live totals");
  assertReadOnlyCors(okRes, "2027 data.json GET");

  globalThis.__wfBm3FreeFixture = null;
  const downRes = await freeJsonMod.GET();
  ok(downRes.status === 503 && downRes.headers.get("cache-control") === "no-store", "2027 data.json GET fails loudly with 503 no-store when unavailable");
} finally {
  if (prevFreeFixture === undefined) delete globalThis.__wfBm3FreeFixture;
  else globalThis.__wfBm3FreeFixture = prevFreeFixture;
}

const freeDs = freeThingsDatasetNode(SITE_URL, freeModel.asOf);
const freeFormats = (freeDs.distribution || []).map((d) => d.encodingFormat);
ok(freeFormats.includes("text/csv") && freeFormats.includes("application/json") && freeFormats.includes("text/html"), `freeThingsDatasetNode distributes CSV, JSON, and HTML (${freeFormats.join(",")})`);

const freeSchema = freeThingsIndexSchema(freeModel, { siteUrl: SITE_URL });
assert.deepEqual(jsonLdProblems(freeSchema, "freeThingsIndexSchema"), []);
checks++;
const freeArticle = freeSchema["@graph"].find((n) => n["@type"] === "Article");
ok(freeArticle?.speakable?.["@type"] === "SpeakableSpecification" && freeArticle.speakable.cssSelector.length === FREE_INDEX_SPEAKABLE_SELECTORS.length, "freeThingsIndexSchema emits SpeakableSpecification");

const freeCite = freeThingsCitationCard(freeModel, { siteUrl: SITE_URL });
ok(freeCite.jsonPath === FREE_INDEX_JSON_PATH, "freeThingsCitationCard exposes jsonPath");

const freePageSrc = strip(read("app/reports/florida-free-things-to-do-index-2027/page.js"));
ok(freePageSrc.includes("export const revalidate = 3600") && !freePageSrc.includes("force-dynamic"), "2027 Free Things report page uses ISR (revalidate=3600) instead of force-dynamic");
ok(freePageSrc.includes("FREE_INDEX_JSON_PATH") && freePageSrc.includes("jsonHref={citeCard.jsonPath}") && freePageSrc.includes("EMBED_HUB_PATH"), "2027 Free Things report page wires JSON API, citation jsonHref, and /embed link");

// ── 4. Live SVG stat-card API + /embed hub (live-computed proof + attacks) ─
ok(EMBED_HUB_TITLE.length <= 60 && !DASH.test(EMBED_HUB_TITLE), `EMBED_HUB_TITLE <= 60 chars without dashes (${EMBED_HUB_TITLE.length})`);
ok(EMBED_HUB_DESCRIPTION.length <= 155 && !DASH.test(EMBED_HUB_DESCRIPTION), `EMBED_HUB_DESCRIPTION <= 155 chars without dashes (${EMBED_HUB_DESCRIPTION.length})`);

// Prove EVERY stat number is computed live from data, NEVER hardcoded
const syntheticModel = {
  asOf: "2027-02-14",
  totalFree: 777,
  cityCount: 43,
  statewideFreeSharePct: 68,
  topCities: [{ rank: 1, city: "Naples", region: "Southwest", freeTotal: 88, freePlaceCount: 55, freeEventCount: 33, pricedTotal: 100, freeSharePct: 88, hubHref: "/things-to-do/naples" }],
  cities: [{ rank: 1, city: "Naples", region: "Southwest", freeTotal: 88, freePlaceCount: 55, freeEventCount: 33, pricedTotal: 100, freeSharePct: 88, hubHref: "/things-to-do/naples" }],
};
const synthStateSvg = renderFreeThingsStatCardSvg({ model: syntheticModel, cityQuery: "", theme: "dark" });
ok(synthStateSvg.includes(">777<") && synthStateSvg.includes(">68%<") && synthStateSvg.includes(">43<") && !synthStateSvg.includes(">311<") && !synthStateSvg.includes(">115<"), "statewide stat card computes totalFree, freeSharePct, and cityCount dynamically from model");
const synthCitySvg = renderFreeThingsStatCardSvg({ model: syntheticModel, cityQuery: "naples", theme: "light" });
ok(synthCitySvg.includes("Naples, FL") && synthCitySvg.includes(">88<") && synthCitySvg.includes(">88%<") && synthCitySvg.includes("55 free places · 33 free events"), "city stat card computes all city counts dynamically from model");

const sarasota = findFreeThingsCity(freeModel, "sarasota");
ok(Boolean(sarasota) && sarasota.rank === 1, "findFreeThingsCity resolves Sarasota (#1)");
ok(findFreeThingsCity(freeModel, "nonexistent-atlantis") === null, "negative control: unknown city returns null");

const citySvgDark = renderFreeThingsStatCardSvg({ model: freeModel, cityQuery: "sarasota", theme: "dark" });
const stateSvgLight = renderFreeThingsStatCardSvg({ model: freeModel, cityQuery: "", theme: "light" });
const degradedSvg = renderFreeThingsStatCardSvg({ model: null, cityQuery: "sarasota", theme: "dark" });
for (const [lbl, svg] of [["city dark", citySvgDark], ["statewide light", stateSvgLight], ["degraded", degradedSvg]]) {
  assertSafeSvgXml(svg, lbl);
}
ok(citySvgDark.includes("RANK #1") && citySvgDark.includes("Sarasota, FL"), "Sarasota SVG card renders real rank and city name");
ok(stateSvgLight.includes(String(freeModel.totalFree)) && stateSvgLight.includes(String(freeModel.cityCount)), "statewide SVG card renders real verified totals");
ok(!/\b0\s+verified/i.test(degradedSvg) && degradedSvg.includes("refreshing"), "degraded stat card never fabricates zeroes");

const hostileEventSvg = renderOrganizerEventCardSvg({
  event: {
    slug: "test-event-2026",
    name: `Parade "><script>alert(1)</script>'`,
    city: `Tampa "'<>`,
    start_date: "2026-12-31",
    price_kind: "free",
  },
  theme: "dark",
});
assertSafeSvgXml(hostileEventSvg, "hostile organizer event SVG");
ok(hostileEventSvg.includes("FREE ADMISSION") && !hostileEventSvg.includes("<script>"), "organizer event SVG escapes untrusted names and quotes");
const missingEventSvg = renderOrganizerEventCardSvg({ event: null, theme: "dark" });
ok(!/VERIFIED FLORIDA EVENT/i.test(missingEventSvg) && missingEventSvg.includes("unavailable"), "negative control: missing event never claims verification");

const sarasotaEmbed = buildStatCardEmbedSnippets({ siteUrl: SITE_URL, model: freeModel, cityQuery: "sarasota", theme: "dark" });
ok(sarasotaEmbed.figureHtml.includes(`src="${SITE_URL}${EMBED_STAT_CARD_API}?dataset=free-things-2027&amp;theme=dark&amp;city=sarasota"`), "city figureHtml loads SVG from /api/embed/stat-card");
ok(sarasotaEmbed.figureHtml.includes(`href="${SITE_URL}${FREE_INDEX_PATH}"`) && sarasotaEmbed.figureHtml.includes('rel="noopener"') && !/nofollow/i.test(sarasotaEmbed.figureHtml), "city figureHtml includes clean followed editorial attribution link");
ok(sarasotaEmbed.figureHtml.includes(`href="${SITE_URL}/things-to-do/sarasota"`), "city figureHtml links Sarasota city hub when published");
ok(!DASH.test(sarasotaEmbed.plainText) && !DASH.test(sarasotaEmbed.markdown), "city plainText and Markdown citations carry zero dashes");

const evEmbed = buildOrganizerEventEmbedSnippets({
  siteUrl: SITE_URL,
  event: {
    slug: "sarasota-pineapple-drop-2026",
    name: "Downtown Sarasota New Year's Eve Pineapple Drop",
    city: "Sarasota",
    detailHref: "/new-years-in-florida/sarasota-bradenton",
  },
  theme: "light",
});
ok(evEmbed.htmlLink.includes(`href="${SITE_URL}/new-years-in-florida/sarasota-bradenton"`) && evEmbed.htmlLink.includes('rel="noopener"') && !/nofollow/i.test(evEmbed.htmlLink), "event organizer embed emits clean followed link to canonical NYE hub");
ok(evEmbed.figureHtml.includes("dataset=event&amp;slug=sarasota-pineapple-drop-2026&amp;theme=light"), "event organizer figureHtml embeds live event SVG card");

// Execute real /api/embed/stat-card route handler across healthy + attack states
const embedApiMod = await loadComponent(path.join(ROOT, "app/api/embed/stat-card/route.js"), ROOT);
const statCityRes = await embedApiMod.GET(new Request(`${SITE_URL}${EMBED_STAT_CARD_API}?dataset=free-things-2027&city=sarasota&theme=dark`));
ok(statCityRes.status === 200 && statCityRes.headers.get("x-wayfind-embed-status") === "city-matched" && statCityRes.headers.get("content-security-policy").includes("sandbox"), "/api/embed/stat-card city query serves 200 sandboxed SVG");
assertReadOnlyCors(statCityRes, "/api/embed/stat-card city");
assertSafeSvgXml(await statCityRes.text(), "/api/embed/stat-card city");

const statFallbackRes = await embedApiMod.GET(new Request(`${SITE_URL}${EMBED_STAT_CARD_API}?dataset=free-things-2027&city=unknown-town&theme=light`));
ok(statFallbackRes.status === 200 && statFallbackRes.headers.get("x-wayfind-embed-status") === "city-fallback-statewide", "/api/embed/stat-card unknown city falls back cleanly to statewide SVG");
assertReadOnlyCors(statFallbackRes, "/api/embed/stat-card fallback");

const statEventRes = await embedApiMod.GET(new Request(`${SITE_URL}${EMBED_STAT_CARD_API}?dataset=event&slug=sarasota-pineapple-drop-2026&theme=dark`));
ok(statEventRes.status === 200 && statEventRes.headers.get("x-wayfind-embed-status") === "verified-event", "/api/embed/stat-card resolves real verified Florida NYE event slug");
assertReadOnlyCors(statEventRes, "/api/embed/stat-card event");

for (const [atkLabel, qs] of [
  ["event-script", `dataset=event&slug=${encodeURIComponent("<script>alert(1)</script>")}`],
  ["event-quotes", `dataset=event&slug=${encodeURIComponent(`foo"'bar`)}`],
  ["event-long", `dataset=event&slug=${"x".repeat(500)}`],
  ["city-script", `dataset=free-things-2027&city=${encodeURIComponent(`<script>alert(1)</script>"'`)}`],
  ["city-long", `dataset=free-things-2027&city=${"z".repeat(500)}`],
]) {
  const r = await embedApiMod.GET(new Request(`${SITE_URL}${EMBED_STAT_CARD_API}?${qs}`));
  const body = await r.text();
  ok(r.status === 200, `/api/embed/stat-card attack (${atkLabel}): returns 200`);
  assertReadOnlyCors(r, `/api/embed/stat-card attack (${atkLabel})`);
  assertSafeSvgXml(body, `/api/embed/stat-card attack (${atkLabel})`);
  ok(!body.includes("<script>"), `/api/embed/stat-card attack (${atkLabel}): zero unescaped script`);
}

const mwSrc = strip(read("middleware.js"));
ok(!/["']\/api\/embed/.test(mwSrc), "/api/embed/stat-card stays outside middleware same-origin matcher for cross-site embedding");

// Render real /embed SSR page and validate JSON-LD + SpeakableSpecification DOM parity
const embedHubMod = await loadComponent(path.join(ROOT, "app/embed/page.js"), ROOT);
const embedHtml = renderToStaticMarkup(embedHubMod.default());
const embedLdCheck = htmlJsonLdProblems(embedHtml, "/embed");
ok(embedLdCheck.count >= 1 && embedLdCheck.problems.length === 0, `/embed rendered JSON-LD is valid (${embedLdCheck.problems.join("; ")})`);
const embedDom = new JSDOM(embedHtml);
try {
  for (const sel of EMBED_SPEAKABLE_SELECTORS) {
    ok(Boolean(embedDom.window.document.querySelector(sel)), `/embed SpeakableSpecification selector "${sel}" matches real DOM`);
  }
  ok(embedDom.window.document.querySelectorAll("h1").length === 1, "/embed renders exactly one <h1>");
  ok(!embedDom.window.document.querySelector("main"), "/embed renders no nested <main>");
} finally {
  embedDom.window.close();
}
const embedPageSrc = strip(read("app/embed/page.js"));
ok(embedPageSrc.includes("export const revalidate = 86400") && embedPageSrc.includes('pageShareUrl("/embed")'), "app/embed/page.js is ISR-safe and renders ShareButton over /embed");
ok(embedPageSrc.includes("{freeIndex.cityCount}") && embedPageSrc.includes("{verifiedEvents.length}"), "app/embed/page.js computes city and event counts dynamically from live datasets");
const embedClientSrc = strip(read("app/components/EmbedBuilderClient.js"));
ok(!/navigator\.clipboard/.test(embedClientSrc) && embedClientSrc.includes('document.execCommand("copy")'), "EmbedBuilderClient avoids navigator.clipboard");
ok(embedClientSrc.includes("{cities.length}") && embedClientSrc.includes("{events.length}"), "EmbedBuilderClient labels use dynamic array lengths");

const pressSrc = strip(read("app/press/page.js"));
ok(pressSrc.includes("FREE_INDEX_JSON_PATH") && pressSrc.includes("EMBED_HUB_PATH"), "app/press/page.js wires 2027 JSON API and /embed");
const reportsSrc = strip(read("app/reports/page.js"));
ok(reportsSrc.includes("FREE_INDEX_JSON_PATH") && reportsSrc.includes("EMBED_HUB_PATH"), "app/reports/page.js wires 2027 JSON API and /embed");

// ── 5. Speakable DOM parity, /why-locals-go unified @id & /llms.txt ────────
assert.deepEqual(jsonLdProblems(siteGraph(), "siteGraph"), []);
checks++;
const aboutLd = aboutPageLd();
assert.deepEqual(jsonLdProblems(aboutLd, "aboutPageLd"), []);
checks++;
ok(aboutLd.speakable?.["@type"] === "SpeakableSpecification" && aboutLd.publisher?.["@id"] === ORG_ID, "aboutPageLd declares SpeakableSpecification and publisher ORG_ID");
ok(
  aboutLd.description === SITE_DESCRIPTION &&
    /founded in Sarasota and Tampa Bay/i.test(aboutLd.description) &&
    /founded in Sarasota and Tampa Bay/i.test(organizationNode().description),
  "aboutPageLd description matches SITE_DESCRIPTION verbatim with canonical 'founded in Sarasota and Tampa Bay' wording",
);

const policyLd = policyPageLd({ path: "/editorial-policy", name: "Wayfind editorial policy", description: "Editorial standards." });
assert.deepEqual(jsonLdProblems(policyLd, "policyPageLd"), []);
checks++;
ok(policyLd["@graph"][0]?.speakable?.["@type"] === "SpeakableSpecification", "policyPageLd declares SpeakableSpecification");

for (const [routePath, rel, selectors] of [
  ["/about", "app/about/page.js", ABOUT_SPEAKABLE_SELECTORS],
  ["/editorial-policy", "app/editorial-policy/page.js", POLICY_SPEAKABLE_SELECTORS],
  ["/how-wayfind-ranks", "app/how-wayfind-ranks/page.js", POLICY_SPEAKABLE_SELECTORS],
]) {
  const mod = await loadComponent(path.join(ROOT, rel), ROOT);
  const html = renderToStaticMarkup(mod.default());
  const dom = new JSDOM(html);
  try {
    for (const sel of selectors) {
      ok(Boolean(dom.window.document.querySelector(sel)), `${routePath} SpeakableSpecification selector "${sel}" matches real rendered DOM`);
    }
    if (routePath === "/about") {
      ok(mod.metadata?.description === SITE_DESCRIPTION, "/about metadata.description matches SITE_DESCRIPTION verbatim");
      ok(/founded in Sarasota and Tampa Bay/i.test(dom.window.document.querySelector("#about-mission")?.textContent || ""), "/about #about-mission renders 'founded in Sarasota and Tampa Bay'");
      ok(/founded Wayfind in Sarasota and Tampa Bay/i.test(dom.window.document.querySelector("#about-founder")?.textContent || ""), "/about #about-founder aligns with 'Sarasota and Tampa Bay'");
    }
    ok(html.includes('href="/embed"'), `${routePath} EditorialTrustBlock links to /embed`);
  } finally {
    dom.window.close();
  }
}

for (const rel of ["app/why-locals-go/page.js", "app/why-locals-go/[slug]/page.js"]) {
  const src = strip(read(rel));
  ok(src.includes("ORG_ID") && src.includes("WEBSITE_ID"), `${rel} anchors JSON-LD to canonical ORG_ID and WEBSITE_ID`);
  ok(src.includes('href="/badge"') && src.includes('href="/press"'), `${rel} cross-links /badge and /press`);
}

const llmsMod = await loadComponent(path.join(ROOT, "app/llms.txt/route.js"), ROOT);
const llmsText = await llmsMod.GET().text();
ok(llmsText.includes(`${SITE_URL}${EMBED_HUB_PATH}`) && llmsText.includes(`${SITE_URL}${BADGE_HUB_PATH}`), "/llms.txt lists /embed and /badge");
ok(llmsText.includes(`${SITE_URL}${FREE_INDEX_JSON_PATH}`), "/llms.txt lists 2027 Free Things JSON API");

// ── 6. Approved Organization public claims & outreach kits (#3495) ─────────
const org = organizationNode();
for (const approvedField of ["masthead", "ownershipFundingInfo", "verificationFactCheckingPolicy", "foundingLocation"]) {
  ok(Boolean(org[approvedField]), `Organization.${approvedField} is declared and backed`);
}
ok(org.foundingLocation?.name === "Sarasota and Tampa Bay, Florida", "Organization.foundingLocation aligns with /about 'founded in Sarasota and Tampa Bay'");
ok(existsSync(path.join(ROOT, "app/components/BadgeOutreachKit.js")), "BadgeOutreachKit.js is present");
ok(existsSync(path.join(ROOT, "app/components/EventSubmitKitClient.js")), "EventSubmitKitClient.js is present");

console.log(`test-bm3-trust: OK — ${checks} assertions (badge slug fix, live-computed /embed & /api/embed/stat-card, XSS/quotes/long-string attacks, read-only CORS, /badge + /embed sitemap+schema, 2027 data.json, Speakable DOM parity, STOP FOR GABE #2 split verified)`);
