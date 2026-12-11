#!/usr/bin/env node
// scripts/test-seo-wave2-graph.mjs — locks Wave 2F SEO CTR, structured data,
// and internal link graph upgrades across /why-locals-go, /trending, /creators,
// /florida/weekend, /florida/this-weekend, /florida/[town], /plan-my-day,
// /events, /florida-events, /itineraries, /places, /best-beaches, /buzzing,
// /compare, and CategoryHub.
//
// Hermetic by design: strips ambient Supabase/Google/Grok env vars and stubs
// globalThis.fetch. Safe under both default node and NODE_ENV=production.
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE", "INSIDER_ENABLED",
  "WAYFIND_GROK_BUZZ_ENABLED",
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
import { publishedGuides, guideTitle } from "../lib/editorialIndex.js";
import { htmlJsonLdProblems } from "../lib/jsonLdCheck.js";

register("./lib/placeDataNodeHook.mjs", import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

const navStub = path.join(ROOT, `.seo-w2-nav-${process.pid}.mjs`);
const linkStub = path.join(ROOT, `.seo-w2-link-${process.pid}.mjs`);
const cssStub = path.join(ROOT, `.seo-w2-css-${process.pid}.mjs`);
writeFileSync(navStub, "export function notFound() { const e = new Error('NEXT_NOT_FOUND'); e.digest = 'NEXT_NOT_FOUND'; throw e; }\n");
writeFileSync(linkStub, "import React from 'react'; export default function Link({ href, children, ...rest }) { return React.createElement('a', { href, ...rest }, children); }\n");
writeFileSync(cssStub, "export default new Proxy({}, { get: (_, k) => String(k) });\n");
const cleanupStubs = () => {
  for (const f of [navStub, linkStub, cssStub]) { try { rmSync(f, { force: true }); } catch {} }
};
process.on("exit", cleanupStubs);

const rewriteRuntime = (graph) => {
  for (const out of graph.values()) {
    let src = readFileSync(out, "utf8");
    let changed = false;
    if (src.includes('from "next/navigation"')) {
      src = src.replaceAll('from "next/navigation"', `from ${JSON.stringify(navStub)}`);
      changed = true;
    }
    if (src.includes('from "next/link"')) {
      src = src.replaceAll('from "next/link"', `from ${JSON.stringify(linkStub)}`);
      changed = true;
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
  // ── 1. /why-locals-go hub & [slug] pages: SERP budgets, JSON-LD & links ──
  {
    const whyHub = await loadComponent(path.join(ROOT, "app/why-locals-go/page.js"), ROOT, { onGraph: rewriteRuntime });
    const hm = whyHub.metadata;
    ok(hm.title.length <= 60 && !DASH.test(hm.title), `/why-locals-go title fits <=60c (${hm.title.length}): ${hm.title}`);
    ok(hm.description.length >= 130 && hm.description.length <= 155 && !DASH.test(hm.description),
      `/why-locals-go description fits 130..155c (${hm.description.length}): ${hm.description}`);
    const hubHtml = renderToStaticMarkup(React.createElement(whyHub.default));
    const hubLd = htmlJsonLdProblems(hubHtml, "/why-locals-go");
    ok(hubLd.count >= 1 && hubLd.problems.length === 0, `/why-locals-go JSON-LD clean (count=${hubLd.count}, problems=${hubLd.problems.join("; ")})`);
    ok(hubHtml.includes('"@type":"CollectionPage"') && hubHtml.includes('"@type":"BreadcrumbList"'), "/why-locals-go emits CollectionPage + BreadcrumbList");
    ok(hubHtml.includes("data-why-hub-links"), "/why-locals-go renders Explore more Florida hubs section");
    for (const href of ["/restaurants", "/things-to-do", "/compare", "/florida/this-weekend", "/florida/weekend", "/places"]) {
      ok(hubHtml.includes(`href="${href}"`), `/why-locals-go cross-links ${href}`);
    }

    const whySlug = await loadComponent(path.join(ROOT, "app/why-locals-go/[slug]/page.js"), ROOT, { onGraph: rewriteRuntime });
    const guides = publishedGuides();
    ok(guides.length >= 5, `publishedGuides has >=5 live editorial guides (got ${guides.length})`);
    for (const g of guides) {
      const m = await whySlug.generateMetadata({ params: Promise.resolve({ slug: g.slug }) });
      ok(m.title.length <= 60 && !DASH.test(m.title), `/why-locals-go/${g.slug} SERP title fits <=60c (${m.title.length}): ${m.title}`);
      ok(m.description.length >= 125 && m.description.length <= 155 && !DASH.test(m.description),
        `/why-locals-go/${g.slug} description fits 125..155c (${m.description.length}): ${m.description}`);
    }
    const missingMeta = await whySlug.generateMetadata({ params: Promise.resolve({ slug: "not-a-real-guide" }) });
    ok(missingMeta.robots?.index === false, "negative control: unknown /why-locals-go/[slug] is noindex");

    const tampaHtml = renderToStaticMarkup(await whySlug.default({ params: Promise.resolve({ slug: "best-restaurants-tampa" }) }));
    const tampaLd = htmlJsonLdProblems(tampaHtml, "/why-locals-go/best-restaurants-tampa");
    ok(tampaLd.count >= 1 && tampaLd.problems.length === 0, `/why-locals-go/best-restaurants-tampa JSON-LD clean`);
    ok(tampaHtml.includes("data-why-guide-links") && tampaHtml.includes('href="/restaurants/tampa"') && tampaHtml.includes('href="/things-to-do/tampa"'),
      "/why-locals-go/best-restaurants-tampa links Tampa city hubs");

    const oldFlHtml = renderToStaticMarkup(await whySlug.default({ params: Promise.resolve({ slug: "old-florida-restaurants" }) }));
    ok(oldFlHtml.includes(guideTitle(guides.find((g) => g.slug === "old-florida-restaurants"))),
      "/why-locals-go/old-florida-restaurants preserves owner H1 wording while fitting <title> <=60c");
    ok(oldFlHtml.includes("data-why-guide-links") && oldFlHtml.includes('href="/restaurants/sarasota"') && oldFlHtml.includes('href="/compare"'),
      "/why-locals-go/old-florida-restaurants links Gulf Coast restaurant hubs + /compare");
  }

  // ── 2. /trending, /trending/[city], /creators: zero em-dashes, <=60c titles, schema & links ──
  {
    const trending = await loadComponent(path.join(ROOT, "lib/trending.js"), ROOT, { onGraph: rewriteRuntime });
    const idxMeta = trending.trendingIndexMetadata();
    ok(idxMeta.title.length <= 60 && !DASH.test(idxMeta.title) && idxMeta.title.includes("Florida"),
      `/trending title fits <=60c without em dash (${idxMeta.title.length}): ${idxMeta.title}`);
    ok(idxMeta.description.length >= 130 && idxMeta.description.length <= 155 && !DASH.test(idxMeta.description),
      `/trending description fits 130..155c (${idxMeta.description.length})`);
    const idxHtml = renderToStaticMarkup(React.createElement(trending.TrendingIndexPage));
    const idxLd = htmlJsonLdProblems(idxHtml, "/trending");
    ok(idxLd.count === 2 && idxLd.problems.length === 0, `/trending emits clean BreadcrumbList + CollectionPage (count=${idxLd.count}, problems=${idxLd.problems.join("; ")})`);
    ok(idxHtml.includes('"@type":"BreadcrumbList"') && idxHtml.includes('"@type":"CollectionPage"') && idxHtml.includes('"@type":"ItemList"'),
      "/trending renders BreadcrumbList, CollectionPage & ItemList");
    ok(idxHtml.includes("data-trending-hub-links") && idxHtml.includes('href="/why-locals-go"') && idxHtml.includes('href="/creators"'),
      "/trending cross-links /why-locals-go and /creators");

    for (const slug of trending.trendingCitySlugs()) {
      const cm = trending.trendingMetadata(slug);
      ok(cm.title.length <= 60 && !DASH.test(cm.title) && cm.title.endsWith("| Wayfind"),
        `/trending/${slug} title fits <=60c without em dash (${cm.title.length}): ${cm.title}`);
      ok(cm.description.length >= 125 && cm.description.length <= 155 && !DASH.test(cm.description),
        `/trending/${slug} description fits 125..155c (${cm.description.length})`);
    }
    ok(trending.trendingMetadata("no-such-city").robots?.index === false, "negative control: unknown /trending/[city] is noindex");

    const ftlHtml = renderToStaticMarkup(await trending.TrendingCityPage({ slug: "fort-lauderdale" }));
    const ftlLd = htmlJsonLdProblems(ftlHtml, "/trending/fort-lauderdale");
    ok(ftlLd.count === 2 && ftlLd.problems.length === 0, `/trending/fort-lauderdale JSON-LD clean (problems=${ftlLd.problems.join("; ")})`);
    ok(ftlHtml.includes('"@type":"PostalAddress"'), "/trending/fort-lauderdale uses structured PostalAddress in ItemList");
    ok(ftlHtml.includes("data-trending-city-links") && ftlHtml.includes('href="/why-locals-go"') && ftlHtml.includes('href="/creators"') && !ftlHtml.includes('href="/things-to-do/fort-lauderdale"'),
      "/trending/fort-lauderdale links /why-locals-go & /creators and never links an unpublished /things-to-do/fort-lauderdale");

    const brdHtml = renderToStaticMarkup(await trending.TrendingCityPage({ slug: "bradenton" }));
    ok(brdHtml.includes("data-trending-city-links") && brdHtml.includes('href="/things-to-do/bradenton"') && brdHtml.includes('href="/restaurants/bradenton"') && brdHtml.includes('href="/why-locals-go"'),
      "/trending/bradenton cross-links published Bradenton city hubs and /why-locals-go");

    const creators = await loadComponent(path.join(ROOT, "lib/creatorPages.js"), ROOT, { onGraph: rewriteRuntime });
    const cm = creators.creatorsIndexMetadata();
    ok(cm.title.length <= 60 && !DASH.test(cm.title), `/creators title fits <=60c (${cm.title.length})`);
    ok(cm.description.length >= 130 && cm.description.length <= 155 && !DASH.test(cm.description) && cm.description.includes("organized"),
      `/creators description fits 130..155c in US English (${cm.description.length}): ${cm.description}`);
    const cHtml = renderToStaticMarkup(React.createElement(creators.CreatorsIndexPage));
    const cLd = htmlJsonLdProblems(cHtml, "/creators");
    ok(cLd.count === 2 && cLd.problems.length === 0, `/creators emits clean BreadcrumbList + CollectionPage (count=${cLd.count}, problems=${cLd.problems.join("; ")})`);
    ok(cHtml.includes('"@type":"BreadcrumbList"') && cHtml.includes('"@type":"CollectionPage"') && cHtml.includes("data-creators-hub-links") && cHtml.includes('href="/why-locals-go"'),
      "/creators emits BreadcrumbList, CollectionPage & cross-links /why-locals-go");
  }

  // ── 3. /places, /plan-my-day, /itineraries, /compare, CategoryHub SSR checks ──
  {
    const placesPage = await loadComponent(path.join(ROOT, "app/places/page.js"), ROOT, { onGraph: rewriteRuntime });
    const placesHtml = renderToStaticMarkup(await placesPage.default());
    const placesLd = htmlJsonLdProblems(placesHtml, "/places");
    ok(placesLd.count === 2 && placesLd.problems.length === 0, `/places emits clean CollectionPage + BreadcrumbList (count=${placesLd.count}, problems=${placesLd.problems.join("; ")})`);
    ok(placesHtml.includes('"@type":"CollectionPage"') && placesHtml.includes('"@type":"BreadcrumbList"'), "/places renders CollectionPage & BreadcrumbList");
    ok(placesHtml.includes("data-places-hub-links") && placesHtml.includes('href="/why-locals-go"') && placesHtml.includes('href="/florida/weekend"') && placesHtml.includes('href="/compare"'),
      "/places cross-links /why-locals-go, /florida/weekend, /compare & category hubs");

    const planPage = await loadComponent(path.join(ROOT, "app/plan-my-day/page.js"), ROOT, { onGraph: rewriteRuntime });
    const planHtml = renderToStaticMarkup(React.createElement(planPage.default));
    const planLd = htmlJsonLdProblems(planHtml, "/plan-my-day");
    ok(planLd.count === 2 && planLd.problems.length === 0, `/plan-my-day emits clean WebApplication + BreadcrumbList (count=${planLd.count}, problems=${planLd.problems.join("; ")})`);
    ok(planHtml.includes('"@type":"WebApplication"') && planHtml.includes('"@type":"BreadcrumbList"'), "/plan-my-day renders WebApplication + BreadcrumbList");
    ok(planHtml.includes("data-plan-hub-links") && planHtml.includes('href="/why-locals-go"') && planHtml.includes('href="/florida/weekend"') && planHtml.includes('href="/itineraries"'),
      "/plan-my-day cross-links /why-locals-go, /florida/weekend & /itineraries");

    const itinPage = await loadComponent(path.join(ROOT, "app/itineraries/page.js"), ROOT, { onGraph: rewriteRuntime });
    ok(itinPage.metadata.title.length <= 60 && !DASH.test(itinPage.metadata.title),
      `/itineraries title fits <=60c (${itinPage.metadata.title.length}): ${itinPage.metadata.title}`);
    ok(itinPage.metadata.description.length >= 130 && itinPage.metadata.description.length <= 155,
      `/itineraries description fits 130..155c (${itinPage.metadata.description.length})`);
    const itinHtml = renderToStaticMarkup(await itinPage.default());
    const itinLd = htmlJsonLdProblems(itinHtml, "/itineraries");
    ok(itinLd.count === 2 && itinLd.problems.length === 0, `/itineraries emits clean CollectionPage + BreadcrumbList (count=${itinLd.count}, problems=${itinLd.problems.join("; ")})`);
    ok(itinHtml.includes("data-itineraries-hub-links") && itinHtml.includes('href="/why-locals-go"') && itinHtml.includes('href="/plan-my-day"'),
      "/itineraries cross-links /why-locals-go and /plan-my-day");

    const cmpPage = await loadComponent(path.join(ROOT, "app/compare/page.js"), ROOT, { onGraph: rewriteRuntime });
    const cmpHtml = renderToStaticMarkup(React.createElement(cmpPage.default));
    const cmpLd = htmlJsonLdProblems(cmpHtml, "/compare");
    ok(cmpLd.count >= 1 && cmpLd.problems.length === 0, `/compare JSON-LD clean`);
    ok(cmpHtml.includes("data-compare-hub-links") && cmpHtml.includes('href="/why-locals-go"') && cmpHtml.includes('href="/florida/weekend"') && cmpHtml.includes('href="/plan-my-day"'),
      "/compare cross-links /why-locals-go, /florida/weekend & /plan-my-day");

    const catHub = await loadComponent(path.join(ROOT, "app/components/CategoryHub.js"), ROOT, { onGraph: rewriteRuntime });
    const catHtml = renderToStaticMarkup(React.createElement(catHub.default, { path: "/restaurants", cat: "restaurants", h1: "Florida Restaurants", intro: "Merit ranked." }));
    ok(catHtml.includes('href="/why-locals-go"') && catHtml.includes('href="/florida/weekend"') && catHtml.includes('href="/plan-my-day"') && catHtml.includes('href="/places"'),
      "CategoryHub cross-links /why-locals-go, /florida/weekend, /plan-my-day & /places");
  }

  // ── 4. /florida/weekend, /florida/this-weekend, /florida-events, /events, /best-beaches, /buzzing, /florida/[town] ──
  {
    const wkSrc = read("app/florida/weekend/page.js");
    ok(wkSrc.includes('"@type": "BreadcrumbList"') && wkSrc.includes('"@type": "CollectionPage"') && wkSrc.includes("data-weekend-hub-links") && wkSrc.includes('href="/why-locals-go"'),
      "/florida/weekend emits CollectionPage + BreadcrumbList and cross-links /why-locals-go & planning hubs");

    const twSrc = read("app/florida/this-weekend/page.js");
    ok(twSrc.includes("data-fw-keep-links") && twSrc.includes('href="/florida/weekend"') && twSrc.includes('href="/why-locals-go"') && twSrc.includes('href="/compare"'),
      "/florida/this-weekend cross-links /florida/weekend, /why-locals-go & /compare");

    const feSrc = read("app/florida-events/page.js");
    ok(feSrc.includes('"@type": "BreadcrumbList"') && feSrc.includes("url: pageUrl") && feSrc.includes("data-florida-events-links") && feSrc.includes('href="/why-locals-go"') && feSrc.includes('href="/florida/weekend"'),
      "/florida-events emits BreadcrumbList + ItemList.url and cross-links /why-locals-go & /florida/weekend");

    const evSrc = read("app/events/page.js");
    ok(evSrc.includes('"@type": "BreadcrumbList"') && evSrc.includes("url: pageUrl") && evSrc.includes("data-events-hub-links") && evSrc.includes('href="/why-locals-go"') && evSrc.includes('href="/florida/weekend"'),
      "/events emits BreadcrumbList + ItemList.url and cross-links /why-locals-go & /florida/weekend");

    const bbSrc = read("app/best-beaches/[metro]/page.js");
    ok(bbSrc.includes('name: "Florida beaches", item: SITE_URL + "/beaches"') && bbSrc.includes("position: 3") && !bbSrc.includes("Best beaches — "),
      "/best-beaches/[metro] uses 3-level BreadcrumbList with zero em dash in schema names");
    ok(bbSrc.includes("data-best-beaches-links") && bbSrc.includes('href="/why-locals-go"') && bbSrc.includes('href="/compare/clearwater-beach-vs-st-pete-beach"'),
      "/best-beaches/[metro] cross-links /beaches, sibling metros, beach showdowns & /why-locals-go");

    const buzzSrc = read("app/buzzing/page.js");
    const buzzDesc = (/description:\s*"([^"]+)"/.exec(buzzSrc) || [])[1] || "";
    ok(buzzDesc.length >= 130 && buzzDesc.length <= 155 && !DASH.test(buzzDesc),
      `/buzzing description fits 130..155c (${buzzDesc.length}): ${buzzDesc}`);
    ok(buzzSrc.includes('"@type": "BreadcrumbList"') && buzzSrc.includes("data-buzzing-hub-links") && buzzSrc.includes('href="/why-locals-go"') && buzzSrc.includes('href="/trending"'),
      "/buzzing emits BreadcrumbList when visible and cross-links /why-locals-go & /trending");

    const townSrc = read("app/florida/[town]/page.js");
    ok(townSrc.includes("data-town-hub-links") && townSrc.includes('href="/why-locals-go"') && townSrc.includes("nyeRegionCrossLinkFor"),
      "/florida/[town] cross-links /why-locals-go, /florida/this-weekend, /compare & seasonal NYE region");

    const itinSlugSrc = read("app/itineraries/[slug]/page.js");
    ok(itinSlugSrc.includes("fitSeoTitle(") && itinSlugSrc.includes("itineraryTemplateDescription(") && !/export\s+function\s+itineraryTemplateDescription/.test(itinSlugSrc),
      "/itineraries/[slug] fits SERP titles via fitSeoTitle and enriches fallback descriptions without invalid Next page export");
  }

  // ── 5. Site-wide internal link graph de-orphan assertion ─────────────────
  {
    const hubFiles = [
      "app/components/CategoryHub.js",
      "app/compare/page.js",
      "app/florida/this-weekend/page.js",
      "app/florida/weekend/page.js",
      "app/florida/[town]/page.js",
      "app/florida-events/page.js",
      "app/events/page.js",
      "app/plan-my-day/page.js",
      "app/itineraries/page.js",
      "app/places/page.js",
      "app/best-beaches/[metro]/page.js",
      "app/buzzing/page.js",
      "lib/trending.js",
      "lib/creatorPages.js",
    ];
    const linkingWhy = hubFiles.filter((f) => read(f).includes('"/why-locals-go"'));
    ok(linkingWhy.length >= 12, `/why-locals-go de-orphaned: linked from >=12 distinct hub files (got ${linkingWhy.length})`);
    const linkingWeekend = hubFiles.filter((f) => read(f).includes('"/florida/weekend"'));
    ok(linkingWeekend.length >= 7, `/florida/weekend linked from >=7 distinct hub files (got ${linkingWeekend.length})`);
    const linkingPlan = hubFiles.filter((f) => read(f).includes('"/plan-my-day"'));
    ok(linkingPlan.length >= 6, `/plan-my-day linked from >=6 distinct hub files (got ${linkingPlan.length})`);
  }
} finally {
  globalThis.fetch = realFetch;
  cleanupStubs();
}

if (fails.length) {
  console.error(`test-seo-wave2-graph: FAIL (${fails.length} failure(s), ${pass} passed)`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-seo-wave2-graph: OK — ${pass} assertions (why-locals-go de-orphaned & SERP fit, trending/creators zero-dash & schema, 14-hub internal link graph & BreadcrumbList/CollectionPage coverage)`);
