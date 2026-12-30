#!/usr/bin/env node
// scripts/test-bm3-seo.mjs — locks Wayfind Benchmark #3 (Wave 3) Google SEO
// fixes across:
//   1. Ballet Pensacola same-id Christmas twin consolidation (#3458 follow-up)
//   2. Zero 301-redirected internal links across /guides, SeasonalSearchHub,
//      christmasFaq, guideContextLinks, /florida-events & field articles
//   3. 100% active guide SERP title (<=60c) & description (120..155c) fit
//   4. /grand-openings hub + all 73 story pages metadata, PostalAddress,
//      BreadcrumbList/CollectionPage schema, and 10-hub de-orphaning
//   5. NYE 2026 FAQPage + CollectionPage + Dec 2026 -> Q1 2027 bridge +
//      Valentine's duplicate BreadcrumbList fix + Q1 sitemap lastModified
//   6. CommunityTripPage BreadcrumbList & clean /places/ stop links, empty
//      /community & /leaderboard soft-404 index protection, /events/[city]/[win]
//      CTR & CollectionPage, /halloween-in-florida BreadcrumbList, and
//      clause-aware /places/ description trimming.
//
// Hermetic by design: strips ambient Supabase/Google env vars and stubs
// globalThis.fetch. Safe under both default node and NODE_ENV=production.
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE", "INSIDER_ENABLED",
]) delete process.env[k];
process.env.WAYFIND_GATE = "shut";
process.env.WF_SUPPRESS_ANALYTICS = "1";

import { readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  CHRISTMAS_DB_RESEARCH_IDS,
  christmasResearchSitemapRows,
  unclaimedSameIdResearchSlugs,
} from "../lib/christmasResearch.js";
import { retiredChristmasEventTarget } from "../lib/christmasEventPage.js";
import { GUIDES } from "../lib/guides.js";
import { currentGuides } from "../lib/guideLifecycle.js";
import { guideContextLinks } from "../lib/guideSeo.js";
import { christmasFaq } from "../lib/christmasCityGuides.js";
import { FIELD_ARTICLES, STRAWBERRY_FESTIVAL_ARTICLE } from "../lib/floridaFieldArticles.js";
import { SEASONAL_SEARCH_HUBS, seasonalHubsForGuide, seasonalSearchSections } from "../lib/seasonalSearch.js";
import { SEO_CONSOLIDATION_REDIRECTS, isSeoRedirectedPath } from "../lib/seoRedirects.js";
import { GRAND_OPENINGS_DATA, GRAND_OPENINGS_VERIFIED } from "../lib/grandOpeningsData.js";
import {
  GRAND_OPENINGS_HUB_DESCRIPTION,
  GRAND_OPENINGS_HUB_TITLE,
  grandOpeningCityHubLinks,
  grandOpeningMetaDescription,
  grandOpeningSearchTitle,
  grandOpeningStorySchemas,
} from "../lib/grandOpeningsSeo.js";
import {
  NYE_REGIONS,
  nyeFaqSchema,
  nyeHubFaq,
  nyeModel,
  nyeRegionFaq,
  nyeRegionPageIds,
  nyeRegionQ1Links,
} from "../lib/newYearsEve.js";
import { VALENTINES_CONTENT_UPDATED } from "../lib/valentines.js";
import { SPRING_BREAK_CONTENT_UPDATED } from "../lib/springBreak.js";
import { LANDING_CITIES } from "../lib/landingCities.js";
import { EVENT_WINDOWS } from "../lib/eventsList.js";
import { htmlJsonLdProblems, jsonLdProblems } from "../lib/jsonLdCheck.js";
import { SITE_URL } from "../lib/site.js";

register("./lib/placeDataNodeHook.mjs", import.meta.url);
const { trimDescriptionToLimit } = await import("../lib/placeData.js");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

const navStub = path.join(ROOT, `.bm3-seo-nav-${process.pid}.mjs`);
const linkStub = path.join(ROOT, `.bm3-seo-link-${process.pid}.mjs`);
const cssStub = path.join(ROOT, `.bm3-seo-css-${process.pid}.mjs`);
const headersStub = path.join(ROOT, `.bm3-seo-headers-${process.pid}.mjs`);
writeFileSync(navStub, "export function notFound() { const e = new Error('NEXT_NOT_FOUND'); e.digest = 'NEXT_NOT_FOUND'; throw e; }\n");
writeFileSync(linkStub, "import React from 'react'; export default function Link({ href, children, ...rest }) { return React.createElement('a', { href, ...rest }, children); }\n");
writeFileSync(cssStub, "export default new Proxy({}, { get: (_, k) => String(k) });\n");
writeFileSync(headersStub, "export async function headers() { return new Headers(); }\n");
const cleanupStubs = () => {
  for (const f of [navStub, linkStub, cssStub, headersStub]) { try { rmSync(f, { force: true }); } catch {} }
};
process.on("exit", cleanupStubs);

const rewriteRuntime = (graph) => {
  for (const out of graph.values()) {
    let src = readFileSync(out, "utf8");
    let changed = false;
    if (src.startsWith('import React from "react";\n') && /import\s+\*\s+as\s+React\s+from\s+["']react["']/.test(src)) {
      src = src.slice('import React from "react";\n'.length);
      changed = true;
    }
    for (const [pkg, stub] of [
      ["next/navigation", navStub],
      ["next/navigation.js", navStub],
      ["next/link", linkStub],
      ["next/link.js", linkStub],
      ["next/headers", headersStub],
    ]) {
      if (src.includes(`from "${pkg}"`)) {
        src = src.replaceAll(`from "${pkg}"`, `from ${JSON.stringify(stub)}`);
        changed = true;
      }
    }
    if (/from\s+["'][^"']+\.module\.css["']/.test(src)) {
      src = src.replace(/from\s+["'][^"']+\.module\.css["']/g, `from ${JSON.stringify(cssStub)}`);
      changed = true;
    }
    if (changed) writeFileSync(out, src);
  }
};

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fails.push(msg); };
const DASH = /[—–]|\s-\s/;
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

try {
  // ── 1. Ballet Pensacola same-id Christmas twin consolidation ───────────────
  {
    const id = "ballet-pensacola-nutcracker-2026";
    const twin = `${id}-christmas`;
    ok(CHRISTMAS_DB_RESEARCH_IDS[id] === id, `${id} is claimed in CHRISTMAS_DB_RESEARCH_IDS`);
    ok(retiredChristmasEventTarget(twin) === id, `${twin} redirects cleanly to ${id}`);
    ok(retiredChristmasEventTarget(id) === null, `negative control: surviving ${id} never redirects`);
    ok(unclaimedSameIdResearchSlugs([id]).length === 0, `${id} is no longer flagged as an unclaimed same-id twin`);
    const rows = christmasResearchSitemapRows(SITE_URL, "2026-12-12", new Set([id]));
    ok(!rows.some((r) => r.url.endsWith(`/florida-events/${twin}`)), `sitemap omits retired twin ${twin}`);
  }

  // ── 2. Zero 301-redirected internal links across hubs, seasonal & guides ─
  {
    const guidesHubMod = await loadComponent(path.join(ROOT, "app/guides/page.js"), ROOT, { onGraph: rewriteRuntime });
    const gm = guidesHubMod.metadata;
    ok(gm.title.length >= 45 && gm.title.length <= 60 && !DASH.test(gm.title),
      `/guides title fits 45..60c (${gm.title.length}): ${gm.title}`);
    ok(gm.description.length >= 130 && gm.description.length <= 155 && !DASH.test(gm.description),
      `/guides description fits 130..155c (${gm.description.length})`);
    const guidesHtml = renderToStaticMarkup(React.createElement(guidesHubMod.default));
    const gLd = htmlJsonLdProblems(guidesHtml, "/guides");
    ok(gLd.count >= 1 && gLd.problems.length === 0, `/guides JSON-LD valid (problems: ${gLd.problems.join("; ") || "none"})`);
    ok(guidesHtml.includes('"@type":"CollectionPage"') && guidesHtml.includes('"@type":"ItemList"') && guidesHtml.includes('"@type":"BreadcrumbList"'),
      "/guides emits CollectionPage + ItemList + BreadcrumbList JSON-LD");
    const hubHrefs = [...guidesHtml.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const redirOnGuides = hubHrefs.filter((h) => h.startsWith("/") && isSeoRedirectedPath(h));
    ok(redirOnGuides.length === 0, `/guides emits zero 301-redirected internal links (got: ${redirOnGuides.join(", ")})`);
    ok(guidesHtml.includes('href="/things-to-do/sarasota"') && guidesHtml.includes('href="/things-to-do/bradenton"') && guidesHtml.includes('href="/grand-openings"'),
      "/guides links canonical city hubs and /grand-openings directly");

    // SeasonalSearchHub: zero redirected links + omitBreadcrumb deduplication
    const SeasonalHubMod = await loadComponent(path.join(ROOT, "app/components/SeasonalSearchHub.js"), ROOT, { onGraph: rewriteRuntime });
    for (const hub of SEASONAL_SEARCH_HUBS) {
      const secs = seasonalSearchSections(hub, "2026-12-12");
      const badLinks = secs.flatMap((s) => s.links).filter((l) => l.href.startsWith("/") && isSeoRedirectedPath(l.href));
      ok(badLinks.length === 0, `seasonalSearch(${hub.slug}) contains zero redirected links (got: ${badLinks.map((l) => l.href).join(", ")})`);
    }
    ok(seasonalHubsForGuide("florida-holiday-nights-out-2026").some((h) => h.slug === "christmas-in-florida"),
      "seasonalHubsForGuide still resolves legacy redirected slugs to their parent hub");
    const vdayDefault = renderToStaticMarkup(React.createElement(SeasonalHubMod.default, { slug: "valentines-day-in-florida", today: "2026-12-12", seoOnly: true }));
    const vdayOmit = renderToStaticMarkup(React.createElement(SeasonalHubMod.default, { slug: "valentines-day-in-florida", today: "2026-12-12", seoOnly: true, omitBreadcrumb: true }));
    ok(vdayDefault.includes('"@type":"BreadcrumbList"'), "positive control: SeasonalSearchHub emits BreadcrumbList by default");
    ok(!vdayOmit.includes('"@type":"BreadcrumbList"') && vdayOmit.includes('"@type":"CollectionPage"'),
      "omitBreadcrumb suppresses duplicate BreadcrumbList on /valentines-day-in-florida while keeping CollectionPage");
    ok(read("app/valentines-day-in-florida/page.js").includes("omitBreadcrumb"),
      "/valentines-day-in-florida passes omitBreadcrumb to SeasonalSearchHub");

    // christmasFaq + guideContextLinks + /florida-events + field articles
    const xFaq = christmasFaq();
    ok(xFaq.length === 7 && xFaq.every((item) => !isSeoRedirectedPath(item.href)),
      "christmasFaq resolves every FAQ source link to a non-redirected canonical path");
    for (const slug of ["siesta-key-drum-circle", "jacksonville-christmas-by-area-budget-2026", "orlando-christmas-concerts-and-santa-2026"]) {
      const links = guideContextLinks(slug, GUIDES);
      ok(links.length >= 1 && links.every((l) => l.href && !isSeoRedirectedPath(l.href)),
        `guideContextLinks("${slug}") emits canonical non-redirected hrefs`);
    }
    ok(!read("app/florida-events/page.js").includes("/guides/things-to-do-in-sarasota-florida"),
      "/florida-events links /things-to-do/sarasota instead of redirected guide");
    const fieldRelated = Object.values(FIELD_ARTICLES).flatMap((a) => a.related || []).map(([, href]) => href);
    ok(fieldRelated.every((h) => !isSeoRedirectedPath(h)),
      "FIELD_ARTICLES related links contain zero 301-redirected URLs");
  }

  // ── 3. 100% active guide SERP fit (59 active + standalone Fall + Strawberry) ─
  {
    const cur = currentGuides(GUIDES);
    let checked = 0;
    for (const [slug, g] of Object.entries(cur)) {
      if (isSeoRedirectedPath(`/guides/${slug}`)) continue;
      checked += 1;
      const raw = g.seoTitle || g.title || "";
      const fullTitle = raw.includes("Wayfind") ? raw : `${raw} | Wayfind`;
      const desc = g.description || "";
      ok(fullTitle.length >= 40 && fullTitle.length <= 60 && !DASH.test(fullTitle),
        `guide ${slug} SERP title fits 40..60c zero-dash (${fullTitle.length}): ${fullTitle}`);
      ok(desc.length >= 120 && desc.length <= 155 && !DASH.test(desc),
        `guide ${slug} description fits 120..155c zero-dash (${desc.length})`);
    }
    ok(checked >= 55, `audited all active non-redirected guides (${checked})`);

    const fallSrc = read("app/guides/florida-fall-festivals-2026/page.js");
    const fallTitle = (/export const metadata = \{[\s\S]{0,160}?title:\s*"([^"]+)"/.exec(fallSrc) || [])[1] || "";
    const fallDesc = (/export const metadata = \{[\s\S]{0,300}?description:\s*"([^"]+)"/.exec(fallSrc) || [])[1] || "";
    ok(fallTitle.length <= 60 && fallDesc.length >= 120 && fallDesc.length <= 155,
      `/guides/florida-fall-festivals-2026 metadata fits (${fallTitle.length}t/${fallDesc.length}d)`);

    const sbTitle = `${STRAWBERRY_FESTIVAL_ARTICLE.seoTitle} | Wayfind`;
    ok(sbTitle.length <= 60 && !DASH.test(sbTitle) && STRAWBERRY_FESTIVAL_ARTICLE.description.length <= 155 && !DASH.test(STRAWBERRY_FESTIVAL_ARTICLE.description),
      `Strawberry Festival enrichment title/desc fit zero-dash (${sbTitle.length}t/${STRAWBERRY_FESTIVAL_ARTICLE.description.length}d)`);
  }

  // ── 4. /grand-openings hub + 73 story pages + 10-hub de-orphaning ────────
  {
    const hubFullTitle = `${GRAND_OPENINGS_HUB_TITLE} | Wayfind`;
    ok(hubFullTitle.length <= 60 && !DASH.test(hubFullTitle),
      `/grand-openings hub title fits <=60c (${hubFullTitle.length}): ${hubFullTitle}`);
    ok(GRAND_OPENINGS_HUB_DESCRIPTION.length >= 130 && GRAND_OPENINGS_HUB_DESCRIPTION.length <= 155 && !DASH.test(GRAND_OPENINGS_HUB_DESCRIPTION),
      `/grand-openings hub description fits 130..155c (${GRAND_OPENINGS_HUB_DESCRIPTION.length})`);

    const goHubMod = await loadComponent(path.join(ROOT, "app/grand-openings/page.js"), ROOT, { onGraph: rewriteRuntime });
    const goHubHtml = renderToStaticMarkup(React.createElement(goHubMod.default));
    const goHubLd = htmlJsonLdProblems(goHubHtml, "/grand-openings");
    ok(goHubLd.count === 3 && goHubLd.problems.length === 0,
      `/grand-openings emits clean ItemList + CollectionPage + BreadcrumbList (count=${goHubLd.count}, problems=${goHubLd.problems.join("; ")})`);
    ok(goHubHtml.includes("data-grand-openings-hub-links"), "/grand-openings links Florida city hubs");

    for (const entry of GRAND_OPENINGS_DATA) {
      const t = grandOpeningSearchTitle(entry, GRAND_OPENINGS_VERIFIED);
      const d = grandOpeningMetaDescription(entry, GRAND_OPENINGS_VERIFIED);
      const schemas = grandOpeningStorySchemas(entry, SITE_URL, GRAND_OPENINGS_VERIFIED);
      const probs = schemas.flatMap((s) => jsonLdProblems(s, entry.slug));
      const links = grandOpeningCityHubLinks(entry);
      ok(t.length <= 60 && !DASH.test(t), `/grand-openings/${entry.slug} title fits <=60c (${t.length})`);
      ok(d.length >= 115 && d.length <= 155 && !DASH.test(d), `/grand-openings/${entry.slug} description fits 115..155c (${d.length})`);
      ok(schemas.length === 2 && schemas[0].about?.address?.["@type"] === "PostalAddress" && schemas[1]["@type"] === "BreadcrumbList" && probs.length === 0,
        `/grand-openings/${entry.slug} emits valid Article(PostalAddress) + BreadcrumbList`);
      ok(links.length >= 3 && links.every((l) => !isSeoRedirectedPath(l.href)),
        `/grand-openings/${entry.slug} carries valid city/hub links`);
    }

    const goDeOrphanHubs = [
      "app/guides/page.js",
      "app/components/CategoryHub.js",
      "app/places/page.js",
      "app/events/page.js",
      "app/florida-events/page.js",
      "app/florida/this-weekend/page.js",
      "app/florida/weekend/page.js",
      "app/compare/page.js",
      "lib/trending.js",
      "lib/creatorPages.js",
    ];
    const linkingGo = goDeOrphanHubs.filter((f) => read(f).includes('"/grand-openings"'));
    ok(linkingGo.length >= 10, `/grand-openings de-orphaned across >=10 hub files (got ${linkingGo.length})`);
  }

  // ── 5. NYE 2026 FAQPage + CollectionPage + Q1 2027 Bridge + Sitemap ──────
  {
    const model = nyeModel([], "2026-12-12");
    const unsourcedFiller = /weather updates|road closures|VIP areas may cost extra|Several Florida parks|late fireworks announcements|currently note ticketed admission/i;
    ok(unsourcedFiller.test("Parking, food or optional VIP areas may cost extra."), "positive control: unsourced NYE filler detector fires");

    // Negative controls: empty models emit ZERO unsourced fallback FAQs.
    ok(nyeHubFaq({ year: 2026, all: [], regions: [] }).length === 0, "negative control: empty NYE hub model emits 0 unsourced FAQs");
    ok(nyeRegionFaq({ id: "florida-keys", label: "Florida Keys and Key West", place: "the Florida Keys", cards: [] }, { year: 2026 }).length === 0,
      "negative control: empty NYE region model emits 0 unsourced FAQs");

    const hubFaq = nyeHubFaq(model);
    ok(hubFaq.length === 4 && hubFaq.every((f) => f.q && f.a && !DASH.test(f.q + " " + f.a) && !unsourcedFiller.test(f.a)),
      `nyeHubFaq produces ${hubFaq.length} zero-dash, zero-filler, 100% repo-backed Q&As`);
    ok(jsonLdProblems(nyeFaqSchema(hubFaq), "nye-hub-faq").length === 0, "nyeHubFaq schema validates cleanly");

    // Every Hub FAQ cites exact computed repo counts & verified listings:
    const freeFw = model.all.filter((c) => c.fireworks && c.price === "Free");
    // One family rule (nyeIsFamily, 2026-12-30): the FAQ cites the same family
    // count the Family filter and family page show, and no 18+/21+ listing is in it.
    const familyCards = model.all.filter((c) => c.family === true);
    const central = model.all.filter((c) => c.centralTime);
    ok(hubFaq[0].a.includes(`${freeFw.length} free`) && !hubFaq[0].a.includes("Panama City Beach Beach Ball Drop"),
      `nyeHubFaq Q1 cites exact ${freeFw.length} free-fireworks listings without mixing unpriced fireworks`);
    ok(hubFaq[1].a.includes(`Wayfind lists ${familyCards.length} family`)
      && familyCards.every((c) => !/\b(?:18|21)\+|\badults[ -]only\b/i.test([c.name, c.hook, c.price].filter(Boolean).join(" "))),
      `nyeHubFaq Q2 cites the exact ${familyCards.length} family listings the Family filter shows (never an adult show)`);
    ok(hubFaq[3].a.includes(`${central.length} Panhandle listings`) && !hubFaq[3].a.includes("Tallahassee"),
      `nyeHubFaq Q4 cites exact ${central.length} America/Chicago Central Time listings without conflating Eastern Time Tallahassee`);

    const liveIds = nyeRegionPageIds(model);
    ok(liveIds.length >= 9, `nyeModel has >=9 live NYE region pages (got ${liveIds.length})`);
    for (const id of liveIds) {
      const view = model.regions.find((r) => r.id === id);
      const faq = nyeRegionFaq(view, model);
      ok(faq.length >= 2 && faq.every((f) => !DASH.test(f.q + " " + f.a) && !unsourcedFiller.test(f.a)),
        `NYE ${id} region FAQ clean and 100% card-sourced (${faq.length})`);
      ok(jsonLdProblems(nyeFaqSchema(faq), `nye-${id}-faq`).length === 0, `NYE ${id} FAQPage schema validates cleanly`);
      const hasFw = view.cards.some((c) => c.fireworks);
      const hasFree = view.cards.some((c) => c.price === "Free");
      const hasFam = view.cards.some((c) => c.family === true);
      ok(faq.some((f) => /fireworks/i.test(f.q)) === hasFw, `NYE ${id} emits fireworks FAQ iff region has verified fireworks (${hasFw})`);
      ok(faq.some((f) => /free admission/i.test(f.q)) === hasFree, `NYE ${id} emits free-admission FAQ iff region has verified free cards (${hasFree})`);
      ok(faq.some((f) => /families/i.test(f.q)) === hasFam, `NYE ${id} emits family FAQ iff region has family cards (${hasFam})`);
      const q1 = nyeRegionQ1Links(id);
      ok(q1.length >= 3 && q1.every((l) => l.href.startsWith("/") && !isSeoRedirectedPath(l.href)),
        `NYE ${id} carries >=3 valid Q1 2027 bridge links`);
    }
    ok(read("app/new-years-in-florida/page.js").includes("data-nye-faq") && read("app/new-years-in-florida/page.js").includes("nyeFaqSchema"),
      "/new-years-in-florida renders visible FAQ + FAQPage JSON-LD");
    ok(read("app/new-years-in-florida/page.js").includes("data-nye-region-faq") && read("app/new-years-in-florida/[region]/page.js").includes('"@type": "CollectionPage"'),
      "/new-years-in-florida/[region] renders CollectionPage + visible FAQ + FAQPage JSON-LD");
    ok(read("app/christmas-in-florida/[topic]/page.js").includes("data-christmas-q1-bridge") && read("app/christmas-in-florida/[topic]/page.js").includes("/valentines-day-in-florida"),
      "/christmas-in-florida/[topic] bridges Dec traffic to Q1 2027 hubs");

    ok(/^\d{4}-\d{2}-\d{2}$/.test(VALENTINES_CONTENT_UPDATED) && /^\d{4}-\d{2}-\d{2}$/.test(SPRING_BREAK_CONTENT_UPDATED),
      "Q1 2027 seasonal content update dates are valid YYYY-MM-DD strings");
    const smSrc = read("app/sitemap.js");
    ok(smSrc.includes("VALENTINES_CONTENT_UPDATED") && smSrc.includes("SPRING_BREAK_CONTENT_UPDATED") && smSrc.includes("readLeaderboard"),
      "app/sitemap.js wires factual Q1 lastModified dates and empty-hub filtering");
  }

  // ── 6. Itineraries, empty soft-404 protection, /events windows, Halloween, Places ─
  {
    const tripMod = await loadComponent(path.join(ROOT, "app/components/CommunityTripPage.js"), ROOT, { onGraph: rewriteRuntime });
    const tripHtml = renderToStaticMarkup(React.createElement(tripMod.default, {
      kind: "template",
      doc: { title: "Two Days in Tampa", city: "Tampa", slug: "tampa-this-weekend", intro: "Local Tampa weekend plan." },
      stops: [
        { kind: "place", ref_id: "ChIJ--RbNpK02YgRuBwrQraWUZQ", name: "Lummus Park", category: "parks", day: 1, slot: "morning" },
        { kind: "place", ref_id: "ChIJnonSluggedFixture00001", name: "Local Spot", category: "food", day: 1, slot: "evening" },
      ],
      tickets: new Map(),
      path: "/itineraries/tampa-this-weekend",
    }));
    const tripLd = htmlJsonLdProblems(tripHtml, "/itineraries/tampa-this-weekend");
    ok(tripLd.count === 2 && tripLd.problems.length === 0 && tripHtml.includes('"@type":"BreadcrumbList"') && tripHtml.includes('"@type":"TouristTrip"'),
      "CommunityTripPage emits clean TouristTrip + BreadcrumbList JSON-LD");
    ok(tripHtml.includes('href="/places/lummus-park-miami-beach"'),
      "CommunityTripPage upgrades clean-slug places from /p/ to canonical /places/{slug}");
    ok(tripHtml.includes('href="/p/ChIJnonSluggedFixture00001"'),
      "negative control: CommunityTripPage keeps non-slugged place stops on /p/{id}");
    ok(tripHtml.includes("data-trip-hub-links") && tripHtml.includes('href="/things-to-do/tampa"'),
      "CommunityTripPage cross-links matching Florida city hubs");

    // Empty /community & /leaderboard soft-404 noindex protection
    const commMod = await loadComponent(path.join(ROOT, "app/community/page.js"), ROOT, { onGraph: rewriteRuntime });
    const commMeta = await commMod.generateMetadata();
    ok(commMeta.robots?.index === false && commMeta.alternates?.canonical === "/community" && commMeta.title.length <= 60 && commMeta.description.length >= 130 && commMeta.description.length <= 155,
      `empty /community returns noindex with self-canonical and crisp metadata (${commMeta.title.length}t/${commMeta.description.length}d)`);
    const lbMod = await loadComponent(path.join(ROOT, "app/leaderboard/page.js"), ROOT, { onGraph: rewriteRuntime });
    const lbMeta = await lbMod.generateMetadata();
    ok(lbMeta.robots?.index === false && lbMeta.alternates?.canonical === "/leaderboard" && lbMeta.title.length <= 60 && lbMeta.description.length >= 130 && lbMeta.description.length <= 155,
      `empty /leaderboard returns noindex with self-canonical and crisp metadata (${lbMeta.title.length}t/${lbMeta.description.length}d)`);

    // /events/[city]/[window] FL metadata CTR & CollectionPage
    const evWinMod = await loadComponent(path.join(ROOT, "app/events/[city]/[slug]/page.js"), ROOT, { onGraph: rewriteRuntime });
    for (const citySlug of ["tampa", "orlando", "miami", "sarasota", "venice"]) {
      for (const win of Object.keys(EVENT_WINDOWS)) {
        const em = await evWinMod.generateMetadata({ params: Promise.resolve({ city: citySlug, slug: win }) });
        // #3489 runs a Sarasota this-weekend date-range title experiment (e.g. "Dec 12–13").
        const allowDateRangeDash = citySlug === "sarasota" && win === "this-weekend";
        ok(em.title.length >= 42 && em.title.length <= 60 && (allowDateRangeDash || !DASH.test(em.title)),
          `/events/${citySlug}/${win} title fills 42..60c (${em.title.length}): ${em.title}`);
        ok(em.description.length >= 125 && em.description.length <= 155 && !DASH.test(em.description),
          `/events/${citySlug}/${win} description fills 125..155c (${em.description.length})`);
      }
    }
    ok(read("app/events/[city]/[slug]/page.js").includes('"@type": "CollectionPage"') && read("app/events/[city]/[slug]/page.js").includes("data-event-window-links"),
      "/events/[city]/[window] emits CollectionPage and city hub cross-links");

    ok(read("app/halloween-in-florida/page.js").includes('"@type": "BreadcrumbList"'),
      "/halloween-in-florida emits BreadcrumbList JSON-LD");

    // Clause-aware /places/ description trimming (zero dangling stopwords)
    const samplePlaceDesc = "Go for a beachfront park between the Atlantic Ocean and Ocean Drive, with a playground, public restrooms, paved paths for walking or biking, 18 sand volleyball courts and open lawns.";
    const trimmed = trimDescriptionToLimit(samplePlaceDesc, 155);
    ok(trimmed.length <= 155 && trimmed.endsWith(".") && !/sand…$/.test(trimmed),
      `trimDescriptionToLimit breaks cleanly at a clause boundary (${trimmed.length}): ${trimmed}`);
    const danglingStop = trimDescriptionToLimit(
      "Opened in 2010 on Curtis Hixon Waterfront Park this museum offers interactive themed play zones aimed squarely at children exploring science art and play across three bright floors",
      155,
    );
    ok(danglingStop.length <= 155 && !/\b(?:at|and|to|for|with|of|the|a)…$/.test(danglingStop),
      `trimDescriptionToLimit strips dangling trailing stopwords (${danglingStop})`);
  }
} finally {
  globalThis.fetch = realFetch;
  cleanupStubs();
}

if (fails.length) {
  console.error(`test-bm3-seo: FAIL (${fails.length} failure(s), ${pass} passed)`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-bm3-seo: OK — ${pass} assertions (Ballet Pensacola twin folded, zero redirected internal links, 59+ guides SERP fit, 73 grand openings + 10-hub de-orphan, NYE FAQ + Q1 bridge + duplicate BreadcrumbList fix, soft-404 & snippet polish)`);
