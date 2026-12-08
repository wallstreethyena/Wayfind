#!/usr/bin/env node
// scripts/test-seo-20261207-home-meta.mjs — locks the 2026-12-07 Homepage SEO,
// Global Layout, Metadata & Edge Redirect fixes:
//   1. Global layout drops maplibre-gl.css (moved into MapView & ItineraryRouteMap)
//      and drops global canonical "/" (explicit on app/page.js & app/start/page.js).
//   2. Homepage / /start replaces noindex /p/ChIJ links with canonical /places/...
//      via placePath(), adds crawlable links to orphaned flagship SEO hubs, tightens
//      HOME_TITLE (<=58 chars) + /start H1, and permanently redirects direct /start -> /.
//   3. All audited overlong titles (<=60 chars) & descriptions (<=155 chars) stay in budget.
//   4. next.config.js serves a permanent edge redirect for /events/:city -> /events/:city/this-weekend
//      constrained to single-segment valid LANDING_CITIES slugs.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { HOME_TITLE, HOME_DESCRIPTION, HOME_H1 } from "../lib/homeSeo.js";
import { plainAnswerFrom } from "../lib/insiderTipsPreview.js";
import { placePath } from "../lib/placePaths.js";
import { COMPARE_PAGES } from "../lib/comparePages.js";
import { CHRISTMAS_TOPIC_PAGES } from "../lib/christmasTopicPages.js";
import { NYE_REGIONS } from "../lib/newYearsEve.js";
import { SPRING_BREAK_REGIONS, springBreakSearchTitle } from "../lib/springBreak.js";
import { VALENTINES_REGIONS, valentinesSearchTitle } from "../lib/valentines.js";
import { SEASONAL_SEARCH_HUBS } from "../lib/seasonalSearch.js";
import { WEEKEND_ITINERARIES } from "../lib/weekendItineraries.js";
import { floridaWeekendTitle, floridaWeekendDescription } from "../lib/floridaWeekend.js";
import { GUIDES } from "../lib/guides.js";
import { LANDING_CITIES } from "../lib/landingCities.js";
import { LIGHTS_INDEX_TITLE } from "../lib/lightsIndex.js";
import { HOLIDAY_REPORT_TITLE } from "../lib/holidayReport.js";
import { fitSeoTitle } from "../lib/seoTitleFit.js";
import { BEACH_METROS } from "../lib/beaches.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const DASH = /—|–| - /;

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

// ── 1. Global layout: MapLibre CSS scoped + no global canonical "/" ─────────
const layout = strip(read("app/layout.js"));
ok(!/maplibre-gl\/dist\/maplibre-gl\.css/.test(layout), "app/layout.js must not import maplibre-gl.css globally");
ok(/import\s+["']maplibre-gl\/dist\/maplibre-gl\.css["']/.test(strip(read("app/components/MapView.js"))), "MapView.js imports maplibre-gl.css");
ok(/import\s+["']maplibre-gl\/dist\/maplibre-gl\.css["']/.test(strip(read("app/components/ItineraryRouteMap.js"))), "ItineraryRouteMap.js imports maplibre-gl.css");
ok(!/alternates:\s*\{\s*canonical:\s*"\/"\s*\}/.test(layout), "app/layout.js must not emit global canonical \"/\" (prevents 404 canonical leaks)");
ok(/alternates:\s*\{\s*canonical:\s*"\/"\s*\}/.test(strip(read("app/page.js"))), "app/page.js explicitly sets canonical \"/\"");
const startPage = strip(read("app/start/page.js"));
ok(/alternates:\s*\{\s*canonical:\s*"\/"\s*\}/.test(startPage) && !/index:\s*false/.test(startPage), "app/start/page.js explicitly sets canonical \"/\" and stays indexable");

// ── 2. Homepage & /start links, title, H1, and direct /start redirect ───────
const sampleRows = [
  { id: "ChIJ--RbNpK02YgRuBwrQraWUZQ", name: "Lummus Park", metro: "miami-dade", town: "Miami Beach", category: "parks", hook: "Beachfront park.", tip: "Walk the palm path early.", photo: "https://x.supabase.co/a.jpg", credit: "Wayfind" },
  { id: "ChIJWdHR8wJ_54gRNNot6lDLYvk", name: "Sample Spot", metro: "orlando", town: "Orlando", category: "food", hook: "Local spot.", tip: "Go before noon for fresh rolls.", photo: "https://x.supabase.co/b.jpg", credit: "Wayfind" },
];
const answer = plainAnswerFrom(sampleRows, "");
ok(answer.cards.length === 2, "plainAnswerFrom produces sample cards");
ok(answer.cards.every((c) => c.href === placePath(c.id) && c.href.startsWith("/places/") && !c.href.startsWith("/p/")), "insider tips cards link to canonical /places/... via placePath, never noindex /p/");
ok(answer.cards.some((c) => c.href === "/places/lummus-park-miami-beach"), "known slugged place uses its clean /places/{slug} URL");

const FLAGSHIP_LINKS = [
  "/compare",
  "/reports/florida-holiday-lights-index-2026",
  "/reports/florida-holiday-events-2026",
  "/florida/this-weekend",
  "/florida/weekend",
  "/plan-my-day",
  "/places",
];
const insiderClient = strip(read("app/preview/insider-tips/InsiderTipsClient.js"));
for (const href of FLAGSHIP_LINKS) {
  ok(layout.includes(`href="${href}"`), `footer in app/layout.js links to ${href}`);
  ok(insiderClient.includes(`href="${href}"`), `InsiderTipsClient renders crawlable link to ${href}`);
}
ok(/<h1\b[^>]*>Things to do in Florida this weekend<\/h1>/.test(insiderClient), "/start H1 aligns with Florida search intent");

ok(HOME_TITLE.length <= 58 && /^Things to Do in Florida/.test(HOME_TITLE) && (HOME_TITLE.endsWith("AI Local Decision Engine") || HOME_TITLE.includes("Wayfind")) && !/\bbest\b/i.test(HOME_TITLE) && !DASH.test(HOME_TITLE), `HOME_TITLE fits <=58 chars (${HOME_TITLE.length}): ${HOME_TITLE}`);
ok(HOME_DESCRIPTION.length <= 160 && !DASH.test(HOME_DESCRIPTION), `HOME_DESCRIPTION fits <=160 chars (${HOME_DESCRIPTION.length})`);
ok(HOME_H1.toLowerCase().includes("things to do in florida"), "HOME_H1 names Florida");
ok(read("app/home.js").includes(JSON.stringify(HOME_TITLE)), "app/home.js fallback title stays synced with HOME_TITLE");

const mw = strip(read("middleware.js"));
ok(/matcher:\s*\[[\s\S]*?"\/",/.test(mw) && !/"\/start"/.test(mw), "middleware.js matches / for the internal rewrite and does not match /start (avoids Next 15 rewrite loop)");
ok(/if \(path === "\/"\)[\s\S]{0,1200}url\.searchParams\.set\("_wf_home",\s*"1"\)[\s\S]{0,120}NextResponse\.rewrite\(url\)/.test(mw), "middleware.js rewrites fresh arrivals at / to /start?_wf_home=1 without looping");

// ── 3. Metadata length budgets (<=60 title, <=155 desc, no dashes) ──────────
const sponsorMod = await loadComponent(path.join(ROOT, "lib/sponsorPage.js"), ROOT);
const partnersMeta = sponsorMod.partnersIndexMetadata();
ok(partnersMeta.title.length <= 60 && partnersMeta.description.length >= 120 && partnersMeta.description.length <= 155 && !DASH.test(partnersMeta.description), `/partners metadata fits (${partnersMeta.title.length}t/${partnersMeta.description.length}d)`);

const compareHub = strip(read("app/compare/page.js"));
const compareTitleMatch = /const TITLE = "([^"]+)";/.exec(compareHub);
ok(compareTitleMatch && (compareTitleMatch[1] + " | Wayfind").length <= 60, `/compare title fits (${compareTitleMatch ? (compareTitleMatch[1] + " | Wayfind").length : "missing"})`);
for (const p of COMPARE_PAGES) {
  const full = p.title + " | Wayfind";
  ok(full.length <= 60 && !DASH.test(full), `/compare/${p.slug} title fits (${full.length})`);
  ok(p.description.length <= 155 && !DASH.test(p.description), `/compare/${p.slug} description fits (${p.description.length})`);
}

const lightsPage = strip(read("app/reports/florida-holiday-lights-index-2026/page.js"));
const lightsDesc = /const description = "([^"]+)";/.exec(lightsPage)?.[1] || "";
const lightsTitleSuffix = /title:\s*title\s*\+\s*"([^"]+)"/.exec(lightsPage)?.[1] || "";
ok((LIGHTS_INDEX_TITLE + lightsTitleSuffix).length <= 60, `lights index title fits (${(LIGHTS_INDEX_TITLE + lightsTitleSuffix).length})`);
ok(lightsDesc.length <= 155 && !DASH.test(lightsDesc), `lights index desc fits (${lightsDesc.length})`);

const holidayPage = strip(read("app/reports/florida-holiday-events-2026/page.js"));
const holidayTitleSuffix = /title:\s*title\s*\+\s*"([^"]+)"/.exec(holidayPage)?.[1] || "";
ok((HOLIDAY_REPORT_TITLE + holidayTitleSuffix).length <= 60, `holiday report title fits (${(HOLIDAY_REPORT_TITLE + holidayTitleSuffix).length})`);

const cosmicPage = strip(read("app/cosmic-baseball-florida/page.js"));
const cosmicTitle = /const TITLE = "([^"]+)";/.exec(cosmicPage)?.[1] || "";
const cosmicDesc = /const DESC = "([^"]+)";/.exec(cosmicPage)?.[1] || "";
ok((cosmicTitle + " | Wayfind").length <= 60 && cosmicDesc.length <= 155 && !DASH.test(cosmicDesc), `cosmic baseball metadata fits (${(cosmicTitle + " | Wayfind").length}t/${cosmicDesc.length}d)`);

const beachPage = strip(read("app/best-beaches/[metro]/page.js"));
ok(beachPage.includes('const title = "Best Beaches Near " + meta.label + " | Wayfind";'), "/best-beaches/[metro] uses concise metro label title");
for (const [metro, m] of Object.entries(BEACH_METROS)) {
  const t = `Best Beaches Near ${m.label} | Wayfind`;
  const d = `Wayfind's merit ranked shortlist of beaches near ${m.short}: clear winners, honest tradeoffs and live ratings. Rankings are never for sale.`;
  ok(t.length <= 60 && d.length <= 155 && !DASH.test(d), `/best-beaches/${metro} fits (${t.length}t/${d.length}d)`);
}

for (const model of [
  { rangeLabel: "Dec 4 to 6", year: 2026, cities: [{ name: "Orlando" }, { name: "Tampa" }, { name: "Miami" }] },
  { rangeLabel: "Oct 30 to Nov 1", year: 2026, cities: [{ name: "Fort Lauderdale" }, { name: "West Palm Beach" }, { name: "Jacksonville" }] },
]) {
  const t = floridaWeekendTitle(model) + " | Wayfind";
  const d = floridaWeekendDescription(model);
  ok(t.length <= 60 && d.length <= 155 && !DASH.test(d), `/florida/this-weekend (${model.rangeLabel}) fits (${t.length}t/${d.length}d)`);
}

const weekendHub = strip(read("app/florida/weekend/page.js"));
const wkHubDesc = /const DESCRIPTION = "([^"]+)";/.exec(weekendHub)?.[1] || "";
ok(wkHubDesc.length <= 155 && !DASH.test(wkHubDesc), `/florida/weekend desc fits (${wkHubDesc.length})`);
for (const it of WEEKEND_ITINERARIES) {
  ok(it.metaTitle.length <= 60 && it.description.length <= 155, `/florida/weekend/${it.slug} fits (${it.metaTitle.length}t/${it.description.length}d)`);
}

const creatorMod = await loadComponent(path.join(ROOT, "lib/creatorPages.js"), ROOT);
for (const h of creatorMod.creatorSlugs()) {
  const m = creatorMod.creatorMetadata(h);
  ok(m.title.length <= 60 && m.title.includes(h) && m.description.length <= 155, `/creators/${h} fits (${m.title.length}t/${m.description.length}d)`);
}

for (const h of SEASONAL_SEARCH_HUBS) {
  ok(h.title.length <= 60 && h.description.length <= 155, `seasonal hub ${h.slug} fits (${h.title.length}t/${h.description.length}d)`);
}
for (const [k, topic] of Object.entries(CHRISTMAS_TOPIC_PAGES)) {
  ok((topic.title + " | Wayfind").length <= 60 && topic.description.length <= 155, `/christmas-in-florida/${k} fits (${(topic.title + " | Wayfind").length}t/${topic.description.length}d)`);
}
for (const r of NYE_REGIONS) {
  const t = fitSeoTitle([r.title, r.shortTitle], { budget: 50 });
  ok(t.length <= 60 && r.description.length <= 155, `/new-years-in-florida/${r.id} fits (${t.length}t/${r.description.length}d)`);
}
ok(springBreakSearchTitle("Florida").length <= 60, `spring break hub title fits (${springBreakSearchTitle("Florida").length})`);
for (const r of SPRING_BREAK_REGIONS) {
  ok(r.searchTitle.length <= 60 && r.description.length <= 155, `/spring-break-in-florida/${r.id} fits (${r.searchTitle.length}t/${r.description.length}d)`);
}
ok(valentinesSearchTitle("Florida").length <= 60, `valentines hub title fits (${valentinesSearchTitle("Florida").length})`);
for (const r of VALENTINES_REGIONS) {
  ok(r.searchTitle.length <= 60 && r.description.length <= 155, `/valentines-day-in-florida/${r.id} fits (${r.searchTitle.length}t/${r.description.length}d)`);
}

for (const slug of ["swim-with-manatees-crystal-river", "things-to-do-sarasota"]) {
  const g = GUIDES[slug];
  ok((g.title + " | Wayfind").length <= 60 && g.description.length <= 155, `/guides/${slug} fits (${(g.title + " | Wayfind").length}t/${g.description.length}d)`);
}
const univPage = strip(read("app/guides/universal-orlando-christmas-2026/page.js"));
const univTitle = /title:\s*"([^"]+)"/.exec(univPage)?.[1] || "";
const univDesc = /description:\s*"([^"]+)"/.exec(univPage)?.[1] || "";
ok(univTitle.length <= 60 && univDesc.length <= 155, `universal-orlando-christmas-2026 fits (${univTitle.length}t/${univDesc.length}d)`);

// ── 4. Edge permanent redirect for /events/:city in next.config.js ──────────
const req = createRequire(import.meta.url);
const nextCfgMod = req(path.join(ROOT, "next.config.js"));
const nextCfg = typeof nextCfgMod === "function" ? await nextCfgMod("phase-production-build", { defaultConfig: {} }) : nextCfgMod;
const redirects = await nextCfg.redirects();
const startRule = redirects.find((r) => r.source === "/start" && r.destination === "/");
ok(!!startRule && startRule.permanent === true && Array.isArray(startRule.missing) && startRule.missing.some((m) => m.type === "query" && m.key === "_wf_home"), "next.config.js permanently redirects direct /start requests to / while allowing internal _wf_home rewrites");
const cityRule = redirects.find((r) => typeof r.source === "string" && r.source.startsWith("/events/:city") && r.destination === "/events/:city/this-weekend");
ok(!!cityRule && cityRule.permanent === true, "next.config.js defines a permanent edge redirect for /events/:city -> /events/:city/this-weekend");
const patternMatch = /^\/events\/:city\(([^)]+)\)$/.exec(cityRule ? cityRule.source : "");
const rx = patternMatch ? new RegExp(`^/events/(?:${patternMatch[1]})$`) : null;
ok(!!rx, "city redirect constrains :city to explicit LANDING_CITIES slugs");
for (const city of Object.keys(LANDING_CITIES)) {
  ok(rx && rx.test(`/events/${city}`), `/events/${city} matches permanent edge redirect`);
  ok(rx && !rx.test(`/events/${city}/this-weekend`), `/events/${city}/this-weekend does NOT match single-segment city redirect`);
}
ok(rx && !rx.test("/events/not-a-real-city"), "negative control: unknown city slug does not redirect at edge");

if (fail.length) {
  console.error("test-seo-20261207-home-meta: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-seo-20261207-home-meta: OK — ${pass} assertions`);
