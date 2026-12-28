#!/usr/bin/env node
// Hermetic regression guard for Q1 2027 early-publish seasonal beachhead SEO
// upgrades: guides, weekend itineraries, Valentine's Day 2027, and Spring Break
// 2027. Exercises real route renderers + pure data/schema builders with zero
// network or Supabase calls.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { GUIDES } from "../lib/guides.js";
import { FIELD_ARTICLES } from "../lib/floridaFieldArticles.js";
import {
  WEEKEND_ITINERARIES, weekendItinerary, weekendPath, weekendQuickSummary, weekendQuickTableRows,
} from "../lib/weekendItineraries.js";
import {
  VALENTINES_DAY, VALENTINES_FROM, VALENTINES_TO, VALENTINES_REGIONS,
  valentinesModel, valentinesSearchTitle, valentinesQuickSummary, valentinesRegionQuickSummary,
  valentinesQuickTableRows, valentinesFaq, valentinesRegionFaq, valentinesFaqSchema, valentinesRegionCrossLinks,
} from "../lib/valentines.js";
import {
  SPRING_BREAK_FROM, SPRING_BREAK_TO, SPRING_BREAK_REGIONS,
  springBreakModel, springBreakSearchTitle, springBreakQuickSummary, springBreakRegionQuickSummary,
  springBreakQuickTableRows, springBreakFaq, springBreakRegionFaq, springBreakFaqSchema, springBreakRegionCrossLinks,
} from "../lib/springBreak.js";
import { COMPARE_SLUGS } from "../lib/comparePages.js";
import { LANDING_CITIES } from "../lib/landingCities.js";
import { htmlJsonLdProblems, jsonLdProblems } from "../lib/jsonLdCheck.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const wordCount = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
const DASH_RX = /[‒-―−]|\s-\s/;

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };

// Valid published route checker (no 404 internal cross-links).
// Mirrors test-valentines.mjs evergreen published allowlist without importing
// lib/evergreenCities.js directly (respecting check-evergreen-landing-zero-spend.mjs).
const EVERGREEN_PUBLISHED = {
  restaurants: new Set(["st-petersburg", "naples", "fort-myers", "jacksonville", "st-augustine"]),
  "things-to-do": new Set(["st-petersburg", "naples", "fort-myers", "jacksonville", "clearwater", "crystal-river", "gainesville"]),
};
const LANDING_KEYS = new Set(Object.keys(LANDING_CITIES));
const COMPARE_SET = new Set(COMPARE_SLUGS);
const WEEKEND_SET = new Set(WEEKEND_ITINERARIES.map((w) => w.slug));
const REGION_SET = new Set(SPRING_BREAK_REGIONS.map((r) => r.id));
const BEACH_METROS = new Set(["manatee-sarasota", "tampa", "orlando"]);

function isValidInternalHref(href) {
  if (typeof href !== "string" || !href.startsWith("/")) return false;
  if (href === "/florida-events" || href === "/guides" || href === "/valentines-day-in-florida" || href === "/spring-break-in-florida" || href === "/florida/weekend") return true;
  if (href.startsWith("/guides/")) return Boolean(GUIDES[href.slice(8)]);
  if (href.startsWith("/compare/")) return COMPARE_SET.has(href.slice(9));
  if (href.startsWith("/florida/weekend/")) return WEEKEND_SET.has(href.slice(17));
  if (href.startsWith("/valentines-day-in-florida/")) return REGION_SET.has(href.slice(27));
  if (href.startsWith("/spring-break-in-florida/")) return REGION_SET.has(href.slice(25));
  if (href.startsWith("/best-beaches/")) return BEACH_METROS.has(href.slice(14));
  if (href.startsWith("/florida-events/")) return /^\/florida-events\/[a-z0-9-]+$/.test(href);
  if (href.startsWith("/downloads/")) return existsSync(path.join(ROOT, "public", href));
  const m = /^\/(restaurants|things-to-do)\/([a-z-]+)$/.exec(href);
  if (m) return LANDING_KEYS.has(m[2]) || EVERGREEN_PUBLISHED[m[1]].has(m[2]);
  return false;
}

// Negative control for internal link validator.
ok(!isValidInternalHref("/things-to-do/nonexistent-town-fl"), "link validator rejects unpublished city route");
ok(!isValidInternalHref("/compare/fake-vs-fake"), "link validator rejects nonexistent compare route");
ok(isValidInternalHref("/compare/tampa-vs-st-petersburg"), "link validator accepts published compare route");

// ── 1. Q1 2027 Field Guides (actual server render + metadata + JSON-LD) ─────
const guidePagePath = path.join(ROOT, "app/guides/[slug]/page.js");
const guideRoute = await loadComponent(guidePagePath, ROOT, {
  sourceOverrides: new Map([
    [guidePagePath, readFileSync(guidePagePath, "utf8").replace('from "next/navigation"', 'from "next/navigation.js"')],
  ]),
});

const Q1_FIELD_GUIDES = [
  "tampa-gasparilla-parades-2027",
  "sarasota-bradenton-spring-training",
  "jupiter-west-palm-beach-spring-training",
  "apollo-beach-manatee-viewing-center",
];

for (const slug of Q1_FIELD_GUIDES) {
  const g = GUIDES[slug];
  const art = FIELD_ARTICLES[slug];
  ok(Boolean(g && art), `${slug}: exists in GUIDES and FIELD_ARTICLES`);
  const meta = await guideRoute.generateMetadata({ params: { slug } });
  ok(meta.title.length <= 60, `${slug}: <title> <= 60 chars (got ${meta.title.length}: "${meta.title}")`);
  ok(meta.description.length <= 155, `${slug}: meta description <= 155 chars (got ${meta.description.length})`);
  ok(!DASH_RX.test(meta.title + " " + meta.description), `${slug}: no dashes in title/description`);
  ok(meta.alternates?.canonical === `https://www.gowayfind.com/guides/${slug}`, `${slug}: self-canonical set`);

  const html = renderToStaticMarkup(await guideRoute.default({ params: { slug } }));
  const doc = new JSDOM(html).window.document;
  const answerBox = doc.querySelector("[data-q1-answer-box]");
  ok(Boolean(answerBox), `${slug}: renders Answer-First Quick Summary box`);
  const answerWords = wordCount(answerBox?.querySelector("p")?.textContent || "");
  ok(answerWords >= 40 && answerWords <= 60, `${slug}: Quick Summary is 40 to 60 words (got ${answerWords})`);

  const tableWrap = doc.querySelector("[data-q1-table-wrap]");
  const table = doc.querySelector("table[data-q1-table]");
  ok(Boolean(tableWrap && table), `${slug}: renders semantic Quick-Facts table inside scroll wrapper`);
  const wrapStyle = tableWrap?.getAttribute("style") || "";
  ok(/overflow-x:\s*auto/i.test(wrapStyle) && /overscroll-behavior-x:\s*contain/i.test(wrapStyle), `${slug}: table wrapper declares overflow-x:auto + overscroll-behavior-x:contain`);
  ok(table.querySelectorAll("thead th[scope='col']").length >= 4 && table.querySelectorAll("tbody tr").length >= 3, `${slug}: Quick-Facts table has proper headers and rows`);

  const ldCheck = htmlJsonLdProblems(html, slug);
  ok(ldCheck.problems.length === 0, `${slug}: JSON-LD valid (${ldCheck.problems.join("; ")})`);
  const scripts = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
  const types = new Set(scripts.flatMap((b) => (Array.isArray(b) ? b : [b]).map((x) => x["@type"])));
  ok(types.has("Article") && types.has("BreadcrumbList") && types.has("FAQPage"), `${slug}: emits Article + BreadcrumbList + FAQPage JSON-LD`);

  // Visible FAQ parity with FAQPage JSON-LD.
  const faqLd = scripts.flatMap((b) => (Array.isArray(b) ? b : [b])).find((x) => x["@type"] === "FAQPage");
  const visibleFaq = [...doc.querySelectorAll("[data-q1-faq] h3")].map((h) => ({
    q: h.textContent,
    a: h.nextElementSibling?.textContent || "",
  }));
  ok(visibleFaq.length >= 3 && visibleFaq.length === (faqLd?.mainEntity || []).length, `${slug}: visible FAQ count matches FAQPage JSON-LD`);
  for (let i = 0; i < visibleFaq.length; i++) {
    ok(visibleFaq[i].q === faqLd.mainEntity[i].name && visibleFaq[i].a === faqLd.mainEntity[i].acceptedAnswer.text, `${slug}: FAQ #${i + 1} visible/JSON-LD exact match`);
  }

  // Internal cross-links: every internal related href is real and includes a /compare/* or Q1 hub link.
  const internalLinks = art.related.map(([, href]) => href).filter((h) => h.startsWith("/"));
  ok(internalLinks.length >= 4, `${slug}: carries rich Q1 internal cross-links (${internalLinks.length})`);
  ok(internalLinks.some((h) => h.startsWith("/compare/")), `${slug}: links to a verified /compare/* matchup`);
  for (const href of internalLinks) ok(isValidInternalHref(href), `${slug}: internal link ${href} is a valid published route`);
}

// ── 2. Q1-Running Winter Guides (through Mar 31, 2027) ──────────────────────
for (const slug of ["florida-manatee-season-2026", "florida-winter-beaches-2026"]) {
  const g = GUIDES[slug];
  ok(Boolean(g) && g.endsOn === "2027-03-31", `${slug}: active through 2027-03-31`);
  const meta = await guideRoute.generateMetadata({ params: { slug } });
  ok(meta.title.length <= 60, `${slug}: <title> <= 60 chars (got ${meta.title.length}: "${meta.title}")`);
  ok(meta.description.length <= 155, `${slug}: description <= 155 chars (got ${meta.description.length})`);
  ok(!DASH_RX.test(meta.title + " " + meta.description), `${slug}: no dashes in title/description`);
  const wc = wordCount(g.quickSummary);
  ok(wc >= 40 && wc <= 60, `${slug}: quickSummary is 40 to 60 words (got ${wc})`);
  ok(Array.isArray(g.quickTable?.columns) && g.quickTable.columns.length >= 4 && g.quickTable.rows.length >= 5, `${slug}: has structured quickTable`);
  ok(Array.isArray(g.faq) && g.faq.length >= 4, `${slug}: carries visible/schema FAQ`);
  ok(Array.isArray(g.q1CrossLinks) && g.q1CrossLinks.length >= 5, `${slug}: carries Q1 cross-links`);
  for (const link of g.q1CrossLinks) ok(isValidInternalHref(link.href), `${slug}: cross-link ${link.href} is valid`);
}

// ── 3. Q1 2027 Weekend Itineraries ──────────────────────────────────────────
const Q1_WEEKENDS = [
  ["gasparilla-tampa", { fri: "2027-01-29", sun: "2027-01-31" }, { fest: { name: "Gasparilla Pirate Fest", free: true, priceFrom: null, soldOut: false } }],
  ["florida-state-fair-tampa", { fri: "2027-02-05", sun: "2027-02-07" }, { fair: { name: "Florida State Fair", free: false, priceFrom: 12, soldOut: false } }],
  ["florida-strawberry-festival", { fri: "2027-03-05", sun: "2027-03-07" }, { fest: { name: "Florida Strawberry Festival", free: false, priceFrom: 12, soldOut: false } }],
  ["daytona-500", { fri: "2027-02-19", sun: "2027-02-21" }, { race: { name: "Daytona 500", free: false, priceFrom: 150, soldOut: false } }],
  ["manatees-crystal-river", { fri: "2027-01-15", sun: "2027-01-17" }, { fest: { name: "Florida Manatee Festival", free: false, priceFrom: 10, soldOut: false } }],
];

for (const [slug, weekend, events] of Q1_WEEKENDS) {
  const it = weekendItinerary(slug);
  ok(Boolean(it), `weekend ${slug}: registered`);
  ok(it.metaTitle.length <= 60, `weekend ${slug}: metaTitle <= 60 chars (got ${it.metaTitle.length})`);
  ok(it.description.length <= 155, `weekend ${slug}: description <= 155 chars (got ${it.description.length})`);
  ok(!DASH_RX.test(it.metaTitle + " " + it.description), `weekend ${slug}: no dashes in title/description`);

  const datedSummary = weekendQuickSummary(it, { events, weekend });
  const undatedSummary = weekendQuickSummary(it, { events: {}, weekend: null });
  const wcDated = wordCount(datedSummary);
  const wcUndated = wordCount(undatedSummary);
  ok(wcDated >= 40 && wcDated <= 60 && datedSummary.includes("2027"), `weekend ${slug}: dated Quick Summary is 40 to 60 words with verified 2027 window (got ${wcDated})`);
  ok(wcUndated >= 40 && wcUndated <= 60 && !/\b20\d\d\b/.test(undatedSummary), `weekend ${slug}: undated fallback stays 40 to 60 words and never invents a year (got ${wcUndated})`);

  const rows = weekendQuickTableRows(it, { events, weekend });
  ok(rows.length === 6 && rows[0].value.includes("2027"), `weekend ${slug}: Quick-Facts table rows reflect verified live weekend`);
  const undatedRows = weekendQuickTableRows(it, { events: {}, weekend: null });
  ok(undatedRows[0].value.includes("organizer") && !/\b20\d\d\b/.test(undatedRows[0].value), `weekend ${slug}: undated Quick-Facts table stays honest`);

  ok(it.related.length >= 6, `weekend ${slug}: has rich Q1 bidirectional cross-links (${it.related.length})`);
  for (const r of it.related) ok(isValidInternalHref(r.href), `weekend ${slug}: related link ${r.href} is valid`);
}

// Verify weekend templates wire answer-box, table, overscroll containment, and schemas.
const weekendSlugSrc = read("app/florida/weekend/[slug]/page.js");
const weekendHubSrc = read("app/florida/weekend/page.js");
ok(/data-q1-answer-box=""/.test(weekendSlugSrc) && /data-q1-table=""/.test(weekendSlugSrc), "weekend detail page renders answer-first box and quick-facts table");
ok(/overflowX:\s*"auto",\s*overscrollBehaviorX:\s*"contain"/.test(weekendSlugSrc), "weekend detail table wrapper contains horizontal overscroll");
ok(/"@type":\s*"BreadcrumbList"/.test(weekendHubSrc) && /"@type":\s*"ItemList"/.test(weekendHubSrc), "weekend hub emits BreadcrumbList + ItemList");

// ── 4. Valentine's Day 2027 Hub & Regions ───────────────────────────────────
const NOW = new Date("2026-12-10T15:00:00Z");
const TODAY = "2026-12-10";
const vEvent = (over = {}) => ({
  event_id: "vd-2027-tampa", slug: "vd-2027-tampa", event_name: "Tampa Riverwalk Art Walk", event_status: "scheduled",
  start_date: "2027-02-13", end_date: "2027-02-14", start_time: "10:00:00", city: "Tampa", state: "FL", venue: "Curtis Hixon Park",
  source_tier: 1, verification_confidence: "high", card_hook: "Free waterfront art weekend.", is_free: true, price_min: null,
  official_event_url: "https://example.org/art", official_ticket_url: null, link_ok: true, timezone: "America/New_York",
  ...over,
});
// Stale 2026 row MUST be excluded (negative control against 2026-as-upcoming drift).
const vModel = valentinesModel([
  vEvent(),
  vEvent({ event_id: "vd-2026-stale", slug: "vd-2026-stale", start_date: "2026-02-14", end_date: "2026-02-14" }),
], TODAY, { now: NOW });
ok(VALENTINES_DAY === "2027-02-14" && VALENTINES_FROM === "2027-02-12" && VALENTINES_TO === "2027-02-15", "Valentine's window is Feb 12 to 15, 2027");
ok(vModel.events.length === 1 && vModel.events[0].id === "vd-2027-tampa", "Valentine's model drops stale 2026 event rows");

const vHubSrc = read("app/valentines-day-in-florida/page.js");
const vRegSrc = read("app/valentines-day-in-florida/[region]/page.js");
const vHubDesc = /const description = "([^"]+)";/.exec(vHubSrc)?.[1] || "";
ok(valentinesSearchTitle("Florida").length <= 60, `Valentine's hub <title> <= 60 (${valentinesSearchTitle("Florida").length})`);
ok(vHubDesc.length >= 115 && vHubDesc.length <= 155 && !DASH_RX.test(vHubDesc), `Valentine's hub description <= 155 (${vHubDesc.length})`);
const vHubWords = wordCount(valentinesQuickSummary(vModel));
ok(vHubWords >= 40 && vHubWords <= 60 && valentinesQuickSummary(vModel).includes("Sunday, February 14"), `Valentine's hub Quick Summary 40 to 60 words (got ${vHubWords})`);
ok(valentinesQuickTableRows(vModel).length >= 5, "Valentine's hub quick-facts table covers active Florida regions");
ok(/"@type":\s*"BreadcrumbList"/.test(vHubSrc) && /valentinesFaqSchema\(/.test(vHubSrc) && /<HolidayTable [\s\S]*?summary=\{/.test(vHubSrc), "Valentine's hub wires BreadcrumbList, FAQPage, answer box, and table");
ok(/<HolidayFaq\s/.test(vRegSrc) && /<HolidaySchema data=[^\n]*valentinesFaqSchema\(faq\)/.test(vRegSrc) && /<HolidayTable [\s\S]*?summary=\{/.test(vRegSrc), "Valentine's region route wires its FAQ and FAQPage schema, answer box, and table");
ok(jsonLdProblems(valentinesFaqSchema(valentinesFaq(vModel)), "vday-hub-faq").length === 0, "Valentine's hub FAQPage JSON-LD valid");
// The shared holiday page draws the answer box, the table, the visible questions and the schema.
const { HolidayFaq, HolidaySchema, HolidayTable } = await loadComponent(path.join(ROOT, "app/components/HolidayPage.js"), ROOT);
const faqHtml = (faq, schema) => renderToStaticMarkup(createElement("div", null, createElement(HolidayFaq, { id: "f", title: "Questions", faq }), createElement(HolidaySchema, { data: [schema] })));
{
  const table = renderToStaticMarkup(createElement(HolidayTable, { id: "t", title: "Facts", summary: "Answer", caption: "Cap", head: ["A", "B"], rows: [{ id: "1", label: "Row", cells: ["x"] }] }));
  ok(/data-q1-answer-box=""/.test(table) && /data-q1-table=""/.test(table) && /<caption>Cap/.test(table) && /<th scope="row">Row/.test(table), "the shared table prints its answer box and a captioned table");
}
{
  const sampleRegion = vModel.regions.find((r) => r.id === "tampa-bay");
  const sampleFaq = valentinesRegionFaq(sampleRegion, sampleRegion);
  const vFaqHtml = faqHtml(sampleFaq, valentinesFaqSchema(sampleFaq));
  ok(htmlJsonLdProblems(vFaqHtml, "vday-region-faq").problems.length === 0 && vFaqHtml.includes('"@type":"FAQPage"') && sampleFaq.every((f) => vFaqHtml.split("<script")[0].includes("<h3>")), "Valentine's region FAQ renders visible Q&A + valid scalar-context FAQPage JSON-LD");
}

for (const r of vModel.regions) {
  ok(r.searchTitle.length <= 60 && r.description.length <= 155, `Valentine's ${r.id}: title/desc fit limits`);
  const rw = wordCount(valentinesRegionQuickSummary(r, r));
  ok(rw >= 40 && rw <= 60, `Valentine's ${r.id}: regional Quick Summary is 40 to 60 words (got ${rw})`);
  const rFaq = valentinesRegionFaq(r, r);
  ok(rFaq.length >= 2 && rFaq.every((f) => !DASH_RX.test(f.q + " " + f.a)), `Valentine's ${r.id}: regional FAQ valid and dash-free`);
  ok(jsonLdProblems(valentinesFaqSchema(rFaq), `vday-${r.id}-faq`).length === 0, `Valentine's ${r.id}: regional FAQPage schema valid`);
  const links = valentinesRegionCrossLinks(r.id);
  ok(links.length >= 2, `Valentine's ${r.id}: has regional Q1 cross-links`);
  for (const l of links) ok(isValidInternalHref(l.href), `Valentine's ${r.id}: cross-link ${l.href} is valid`);
}

// ── 5. Spring Break 2027 Hub & Regions ──────────────────────────────────────
const sbEvent = (over = {}) => ({
  event_id: "sb-2027-sarasota-1", slug: "sb-2027-sarasota-1", event_name: "Sarasota Spring Art Festival", event_status: "scheduled",
  start_date: "2027-03-13", end_date: "2027-03-14", start_time: "10:00:00", city: "Sarasota", state: "FL", venue: "Main Street",
  source_tier: 1, verification_confidence: "high", card_hook: "Outdoor spring art show.", is_free: true, price_min: null,
  official_event_url: "https://example.org/sb", official_ticket_url: null, link_ok: true, timezone: "America/New_York",
  ...over,
});
const sbModel = springBreakModel([
  sbEvent(),
  sbEvent({ event_id: "sb-2027-sarasota-2", slug: "sb-2027-sarasota-2", event_name: "Bayfront Music Night", start_date: "2027-03-19", end_date: "2027-03-19", is_free: false, price_min: 25 }),
  sbEvent({ event_id: "sb-2027-sarasota-3", slug: "sb-2027-sarasota-3", event_name: "Siesta Sand Sculptures", start_date: "2027-03-27", end_date: "2027-03-28" }),
  sbEvent({ event_id: "sb-2026-stale", slug: "sb-2026-stale", start_date: "2026-03-14", end_date: "2026-03-15" }),
], TODAY, { now: NOW });
ok(SPRING_BREAK_FROM === "2027-03-01" && SPRING_BREAK_TO === "2027-04-11", "Spring Break window is Mar 1 to Apr 11, 2027");
ok(sbModel.all.length === 3 && sbModel.all.every((e) => e.start.startsWith("2027-")), "Spring Break model drops stale 2026 event rows");

const sbHubSrc = read("app/spring-break-in-florida/page.js");
const sbRegSrc = read("app/spring-break-in-florida/[region]/page.js");
const sbHubDesc = /const description = "([^"]+)";/.exec(sbHubSrc)?.[1] || "";
ok(springBreakSearchTitle("Florida").length <= 60, `Spring Break hub <title> <= 60 (${springBreakSearchTitle("Florida").length})`);
ok(sbHubDesc.length >= 110 && sbHubDesc.length <= 155 && !DASH_RX.test(sbHubDesc), `Spring Break hub description <= 155 (${sbHubDesc.length})`);
const sbHubWords = wordCount(springBreakQuickSummary(sbModel));
ok(sbHubWords >= 40 && sbHubWords <= 60 && springBreakQuickSummary(sbModel).includes("March 28"), `Spring Break hub Quick Summary 40 to 60 words (got ${sbHubWords})`);
ok(springBreakQuickTableRows(sbModel).length === SPRING_BREAK_REGIONS.length, "Spring Break hub quick-facts table lists every region");
const sbHubFaq = springBreakFaq(sbModel);
ok(sbHubFaq.length >= 4 && sbHubFaq.every((f) => !DASH_RX.test(f.q + " " + f.a)), "Spring Break hub FAQ has 4+ verified dash-free entries");
ok(jsonLdProblems(springBreakFaqSchema(sbHubFaq), "sb-hub-faq").length === 0, "Spring Break hub FAQPage JSON-LD valid");
ok(/"@type":\s*"BreadcrumbList"/.test(sbHubSrc) && /springBreakFaqSchema\(/.test(sbHubSrc) && /<HolidayTable [\s\S]*?summary=\{/.test(sbHubSrc), "Spring Break hub wires BreadcrumbList, FAQPage, answer box, and table");
ok(/<HolidayFaq\s/.test(sbRegSrc) && /<HolidaySchema data=[^\n]*springBreakFaqSchema\(faq\)/.test(sbRegSrc) && /<HolidayTable [\s\S]*?summary=\{/.test(sbRegSrc), "Spring Break region route wires its FAQ and FAQPage schema, answer box, and table");
{
  const sampleRegion = sbModel.regions.find((r) => r.id === "sarasota-bradenton");
  const sampleFaq = springBreakRegionFaq(sampleRegion, sampleRegion);
  const sbFaqHtml = faqHtml(sampleFaq, springBreakFaqSchema(sampleFaq));
  ok(htmlJsonLdProblems(sbFaqHtml, "sb-region-faq").problems.length === 0 && sbFaqHtml.includes('"@type":"FAQPage"'), "Spring Break region FAQ renders visible Q&A + valid scalar-context FAQPage JSON-LD");
}

for (const r of sbModel.regions) {
  ok(r.searchTitle.length <= 60 && r.description.length <= 155, `Spring Break ${r.id}: title/desc fit limits`);
  const rw = wordCount(springBreakRegionQuickSummary(r, r));
  ok(rw >= 40 && rw <= 60, `Spring Break ${r.id}: regional Quick Summary is 40 to 60 words (got ${rw})`);
  const rFaq = springBreakRegionFaq(r, r);
  ok(rFaq.length >= 3 && rFaq.every((f) => !DASH_RX.test(f.q + " " + f.a)), `Spring Break ${r.id}: regional FAQ valid and dash-free`);
  ok(jsonLdProblems(springBreakFaqSchema(rFaq), `sb-${r.id}-faq`).length === 0, `Spring Break ${r.id}: regional FAQPage schema valid`);
  const links = springBreakRegionCrossLinks(r.id);
  ok(links.length >= 2, `Spring Break ${r.id}: has regional Q1 cross-links`);
  for (const l of links) ok(isValidInternalHref(l.href), `Spring Break ${r.id}: cross-link ${l.href} is valid`);
}

// Negative control: malformed FAQPage fails jsonLdProblems.
ok(jsonLdProblems({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "" }] }, "bad-faq").length > 0, "negative control: empty FAQPage fails jsonLdProblems");

if (fails.length) {
  console.error("test-seo-loop-q1-2027: FAIL");
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-seo-loop-q1-2027: OK — ${pass} assertions across Q1 2027 guides, weekend itineraries, Valentine's Day and Spring Break hubs`);
