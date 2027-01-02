#!/usr/bin/env node
// scripts/test-seo-rank-lift.mjs — locks the 2026-12-10 SEO rank & CTR lift
// across NYE 2026 peak-season hubs/regions, city/category/culture/compare
// landing hubs, place schema & internal links, and sitemap freshness.
//
// Hermetic by design: deletes ambient Supabase/Google env vars and stubs
// globalThis.fetch. Exercises real route exports, schema builders, and SSR
// renders with positive and negative controls (safe under NODE_ENV=production).
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE", "INSIDER_ENABLED",
]) delete process.env[k];
process.env.WAYFIND_GATE = "shut";
process.env.WF_SUPPRESS_ANALYTICS = "1";

import { siteTodayStr } from "../lib/siteTime.js";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  NYE_CONTENT_UPDATED, NYE_ENDS_ON, NYE_HUB_DESCRIPTION, NYE_HUB_PATH, NYE_REGIONS,
  nyeHubSearchTitleCandidates, nyeModel, nyeRegionCityHub, nyeRegionCrossLinkFor, nyeRegionPageIds, nyeSeasonActive,
} from "../lib/newYearsEve.js";
import { fitSeoTitle } from "../lib/seoTitleFit.js";
import { jsonLdProblems, htmlJsonLdProblems } from "../lib/jsonLdCheck.js";
import { isSeoRedirectedPath, LANDLOCKED_BEACH_CITIES } from "../lib/seoRedirects.js";
import { CULTURE } from "../lib/cultureCorpus.js";
import { COMPARE_PAGES, compareHubSchema, comparePageSchema } from "../lib/comparePages.js";
import { placeLocalBusinessLd } from "../lib/placeSchema.js";
import { SITE_URL } from "../lib/site.js";

register("./lib/placeDataNodeHook.mjs", import.meta.url);
const { cityHubLinks } = await import("../lib/placeFeaturedIn.js");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fails.push(msg); };
const DASH = /[—–]|\s-\s/;

try {
  const landing = await loadComponent(path.join(ROOT, "lib/landing.js"), ROOT);
  const landingPage = await loadComponent(path.join(ROOT, "lib/landingPage.js"), ROOT);

  // ── 1. NYE 2026 peak-season titles, descriptions, cross-links & hygiene ──
  {
    ok(/^\d{4}-\d{2}-\d{2}$/.test(NYE_CONTENT_UPDATED) && NYE_CONTENT_UPDATED <= NYE_ENDS_ON,
      `NYE_CONTENT_UPDATED is a valid in-season YYYY-MM-DD date (${NYE_CONTENT_UPDATED})`);
    for (const r of NYE_REGIONS) {
      const docTitle = fitSeoTitle([r.title, r.shortTitle], { budget: 50 });
      ok(docTitle.length <= 60 && docTitle.startsWith("New Year's Eve ") && docTitle.includes("2026") && !DASH.test(docTitle),
        `NYE ${r.id} SERP title fits <=60c (${docTitle.length}): ${docTitle}`);
      ok(r.description.length >= 130 && r.description.length <= 155 && r.description.includes("2026") && !DASH.test(r.description),
        `NYE ${r.id} meta description fits 130..155c with year (${r.description.length}): ${r.description}`);
    }
    for (const id of ["tampa-bay", "orlando"]) {
      const r = NYE_REGIONS.find((x) => x.id === id);
      const t = fitSeoTitle([r.title, r.shortTitle], { budget: 50 });
      ok(/Fireworks/.test(t), `NYE ${id} SERP title surfaces high-intent "Fireworks" keyword (${t})`);
    }

    const hubSearchTitle = fitSeoTitle(nyeHubSearchTitleCandidates(2026), { budget: 50 });
    ok(hubSearchTitle.length <= 60 && /Fireworks/.test(hubSearchTitle) && /2026/.test(hubSearchTitle),
      `NYE hub SERP title fits <=60c with Fireworks & 2026 (${hubSearchTitle.length}): ${hubSearchTitle}`);
    ok(NYE_HUB_DESCRIPTION.length >= 130 && NYE_HUB_DESCRIPTION.length <= 155 && /2026/.test(NYE_HUB_DESCRIPTION) && /Dec 31/.test(NYE_HUB_DESCRIPTION) && !DASH.test(NYE_HUB_DESCRIPTION),
      `NYE hub meta description fits 130..155c with 2026 & Dec 31 (${NYE_HUB_DESCRIPTION.length}): ${NYE_HUB_DESCRIPTION}`);

    const nyeHubSrc = readFileSync(path.join(ROOT, "app/new-years-in-florida/page.js"), "utf8");
    const nyeRegionSrc = readFileSync(path.join(ROOT, "app/new-years-in-florida/[region]/page.js"), "utf8");
    ok(/const description = NYE_HUB_DESCRIPTION;/.test(nyeHubSrc) && /nyeHubSearchTitleCandidates\(year\)/.test(nyeHubSrc),
      "NYE hub route wires NYE_HUB_DESCRIPTION and nyeHubSearchTitleCandidates");
    ok(!nyeHubSrc.includes("/guides/florida-new-years-eve-2026"), "NYE hub does not link the 301-redirected /guides/florida-new-years-eve-2026");
    ok(!nyeRegionSrc.includes("/guides/florida-new-years-eve-2026"), "NYE region page does not link the 301-redirected /guides/florida-new-years-eve-2026");

    // Cross-link resolver across cities, culture metros, weekend keys & Christmas regions
    const IN_SEASON = "2026-12-10";
    ok(nyeSeasonActive(IN_SEASON) && nyeSeasonActive("2027-01-01") && !nyeSeasonActive("2026-06-15") && !nyeSeasonActive("2027-01-02"),
      "nyeSeasonActive gates Nov 15 through Jan 1 accurately");
    const expectedCross = [
      ["tampa", "tampa-bay"], ["st-petersburg", "tampa-bay"], ["clearwater", "tampa-bay"],
      ["orlando", "orlando"], ["daytona-space-coast", "orlando"],
      ["miami", "miami"], ["miami-fort-lauderdale-keys", "miami"],
      ["sarasota", "sarasota-bradenton"], ["anna-maria-island", "sarasota-bradenton"], ["siesta-key", "sarasota-bradenton"],
      ["palm-beach-treasure-coast", "palm-beach"],
      ["jacksonville-st-augustine", "jacksonville"],
      ["panhandle", "panhandle"],
      ["keys", "florida-keys"],
      ["fort-myers-naples", "southwest"], ["naples", "southwest"],
    ];
    const liveNyeIds = new Set(nyeRegionPageIds(nyeModel([], IN_SEASON)));
    for (const [input, wantId] of expectedCross) {
      const link = nyeRegionCrossLinkFor(input, IN_SEASON);
      ok(link && link.id === wantId && link.href === `${NYE_HUB_PATH}/${wantId}` && liveNyeIds.has(wantId),
        `nyeRegionCrossLinkFor("${input}") -> ${NYE_HUB_PATH}/${wantId} (live region)`);
    }
    // Negative controls: thin region (north-central), unknown city, and post-season date
    ok(nyeRegionCrossLinkFor("north-florida", IN_SEASON) === null && nyeRegionCrossLinkFor("gainesville", IN_SEASON) === null,
      "negative control: north-central (2 offline listings) never yields a 404-risk NYE link");
    ok(nyeRegionCrossLinkFor("Atlanta", IN_SEASON) === null && nyeRegionCrossLinkFor("tampa", "2027-01-02") === null,
      "negative control: non-Florida city and post-season date return null");

    for (const r of NYE_REGIONS) {
      const hub = nyeRegionCityHub(r.id);
      if (!hub) continue;
      const slug = hub.href.replace(/^\/things-to-do\//, "");
      ok(hub.href.startsWith("/things-to-do/") && !isSeoRedirectedPath(hub.href) && !!landing.landingPair("things-to-do", slug),
        `nyeRegionCityHub("${r.id}") resolves to published non-redirected ${hub.href}`);
    }

    // Christmas hub/region pages and This Weekend page wire NYE cross-links
    const xmasHubSrc = readFileSync(path.join(ROOT, "app/christmas-in-florida/page.js"), "utf8");
    const xmasTopicSrc = readFileSync(path.join(ROOT, "app/christmas-in-florida/[topic]/page.js"), "utf8");
    const weekendSrc = readFileSync(path.join(ROOT, "app/florida/this-weekend/page.js"), "utf8");
    ok(/data-nye-hub-link/.test(xmasHubSrc) && /nyeSeasonActive\(today\)/.test(xmasHubSrc),
      "/christmas-in-florida wires seasonal New Year's Eve hub pill");
    ok(/nyeRegionCrossLinkFor\(topic\.slug, today\)/.test(xmasTopicSrc) && /data-christmas-nye-link=/.test(xmasTopicSrc),
      "/christmas-in-florida/[topic] wires matching NYE region cross-link");
    ok(/nyeRegionCrossLinkFor\(c\.key, today\)/.test(weekendSrc) && /data-fw-nye-region=/.test(weekendSrc),
      "/florida/this-weekend wires per-city NYE region cross-link");
  }

  // ── 2. City & Category landing hubs: SERP fit, schema & cross-links ──────
  {
    const CATS = ["things-to-do", "restaurants", "beaches", "nightlife"];
    let checkedFl = 0;
    for (const cat of CATS) {
      for (const { city: citySlug } of landing.landingCityParams(cat)) {
        const pair = landing.landingPair(cat, citySlug);
        if (!pair || pair.city.state !== "FL") continue;
        checkedFl += 1;
        const meta = await landing.landingMetadata(cat, citySlug);
        ok(meta.title.length <= 61 && !DASH.test(meta.title),
          `/${cat}/${citySlug} title fits <=61c (${meta.title.length}): ${meta.title}`);
        ok(meta.description.length >= 115 && meta.description.length <= 155 && !DASH.test(meta.description) && !/no ads/i.test(meta.description),
          `/${cat}/${citySlug} description fits 115..155c (${meta.description.length}): ${meta.description}`);
        ok(meta.alternates && meta.alternates.canonical === `${SITE_URL}/${cat}/${citySlug}`,
          `/${cat}/${citySlug} keeps exact self-canonical`);
      }
    }
    ok(checkedFl >= 65, `audited all published Florida city landing pages (${checkedFl})`);

    // Rendered city landing SSR HTML: 3-level BreadcrumbList, structured PostalAddress + specific @type + canonical /places URL in ItemList, NYE & hub backlink
    const MI_PER_DEG_LAT = 3958.8 * Math.PI / 180;
    const sar = landing.LANDING_CITIES.sarasota;
    const sampleRows = Array.from({ length: 5 }, (_, i) => ({
      place_id: i === 0 ? "ChIJPTvxtmpAw4gReToYD5mTNwE" : `ChIJRkLift${String(i).padStart(5, "0")}abcdef`,
      id: i === 0 ? "ChIJPTvxtmpAw4gReToYD5mTNwE" : `ChIJRkLift${String(i).padStart(5, "0")}abcdef`,
      name: i === 0 ? "Marie Selby Botanical Gardens" : `Sarasota Bistro ${i + 1}`,
      rating: 4.7,
      userRatingCount: 800 + i * 100,
      formattedAddress: `${100 + i} Main St, Sarasota, FL 34236, USA`,
      businessStatus: "OPERATIONAL",
      location: { latitude: sar.lat + (i * 0.2) / MI_PER_DEG_LAT, longitude: sar.lng },
      types: ["restaurant", "food", "point_of_interest"],
      primaryType: "restaurant",
      category: "food",
    }));
    const html = renderToStaticMarkup(await landingPage.LandingPage({
      catSlug: "restaurants",
      citySlug: "sarasota",
      rankOpts: { inventoryRows: sampleRows },
    }));
    const ldCheck = htmlJsonLdProblems(html, "restaurants/sarasota");
    ok(ldCheck.count >= 3 && ldCheck.problems.length === 0,
      `restaurants/sarasota emits ${ldCheck.count} clean JSON-LD blocks (problems: ${ldCheck.problems.join("; ") || "none"})`);
    const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => JSON.parse(m[1]));
    const crumb = scripts.find((b) => b["@type"] === "BreadcrumbList");
    ok(crumb && crumb.itemListElement.length === 3 && crumb.itemListElement[1].item === `${SITE_URL}/restaurants`,
      "city landing BreadcrumbList uses 3-level Wayfind -> Category -> City hierarchy");
    const itemList = scripts.find((b) => b["@type"] === "ItemList");
    ok(itemList && itemList.url === `${SITE_URL}/restaurants/sarasota`, "city landing ItemList includes canonical url");
    ok(itemList.itemListElement.every((li) => li.item["@type"] === "Restaurant" && li.item.address && li.item.address["@type"] === "PostalAddress" && !("aggregateRating" in li.item)),
      "city landing ItemList emits specific Restaurant @type, structured PostalAddress, and zero aggregateRating");
    ok(itemList.itemListElement.some((li) => typeof li.item.url === "string" && li.item.url.startsWith(`${SITE_URL}/places/`)),
      "city landing ItemList attaches canonical /places/{slug} url for eligible places");
    ok(html.includes('href="/restaurants"') && html.includes("All Florida restaurants"),
      "city landing page links back to its /restaurants category hub");

    // Four Category Hub index pages (render shared CategoryHub once per cat + check route copy)
    const { default: CategoryHub } = await loadComponent(path.join(ROOT, "app/components/CategoryHub.js"), ROOT);
    for (const cat of CATS) {
      const routeSrc = readFileSync(path.join(ROOT, `app/${cat}/page.js`), "utf8");
      const titleMatch = /const TITLE = "([^"]+)";/.exec(routeSrc);
      const descMatch = /const DESC = "([^"]+)";/.exec(routeSrc);
      const introMatch = /intro="([^"]+)"/.exec(routeSrc);
      const desc = descMatch ? descMatch[1] : "";
      ok(!!titleMatch && desc.length >= 135 && desc.length <= 155 && !/\bbest\b/i.test(desc) && /on merit/.test(desc) && /Rankings are never for sale/.test(desc),
        `/${cat} hub description fits 135..155c without "best" (${desc.length})`);
      const hubHtml = renderToStaticMarkup(React.createElement(CategoryHub, {
        path: `/${cat}`,
        cat,
        h1: titleMatch ? titleMatch[1] : cat,
        intro: introMatch ? introMatch[1] : "",
      }));
      const check = htmlJsonLdProblems(hubHtml, `/${cat}`);
      ok(check.count === 2 && check.problems.length === 0, `/${cat} hub emits clean ItemList + BreadcrumbList (count=${check.count}, problems=${check.problems.join("; ")})`);
      ok(hubHtml.includes('"@type":"BreadcrumbList"') && hubHtml.includes('"@type":"ItemList"'), `/${cat} hub renders both ItemList and BreadcrumbList`);
      ok(hubHtml.includes("Explore more Florida hubs"), `/${cat} hub renders sibling Florida hub cross-links`);
      if (cat === "restaurants") {
        ok(!routeSrc.includes('"/eat/'), "/restaurants hub links zero noindex /eat/* URLs");
      }
    }
  }

  // ── 3. Culture & Compare hubs: CTR copy, schema & internal links ─────────
  {
    const navStub = path.join(ROOT, `.seo-rank-nav-${process.pid}.mjs`);
    writeFileSync(navStub, "export function notFound() { const e = new Error('NEXT_NOT_FOUND'); e.digest = 'NEXT_NOT_FOUND'; throw e; }\n");
    process.on("exit", () => { try { rmSync(navStub, { force: true }); } catch {} });
    const rewriteNav = (graph) => {
      for (const out of graph.values()) {
        const src = readFileSync(out, "utf8");
        if (src.includes('from "next/navigation"')) {
          writeFileSync(out, src.replaceAll('from "next/navigation"', `from ${JSON.stringify(navStub)}`));
        }
      }
    };
    const cultureMod = await loadComponent(path.join(ROOT, "app/culture/[metro]/page.js"), ROOT, { onGraph: rewriteNav });
    for (const metro of Object.keys(CULTURE)) {
      const meta = cultureMod.generateMetadata({ params: { metro } });
      ok(meta.title.length >= 50 && meta.title.length <= 60 && !DASH.test(meta.title),
        `/culture/${metro} SERP title fills 50..60c (${meta.title.length}): ${meta.title}`);
      ok(meta.description.length >= 120 && meta.description.length <= 155 && !DASH.test(meta.description),
        `/culture/${metro} entity-rich description fits 120..155c (${meta.description.length}): ${meta.description}`);
      const c = CULTURE[metro];
      ok(meta.description.includes(c.eat[0].name), `/culture/${metro} description names real local dish (${c.eat[0].name})`);
    }
    const tampaCultureHtml = renderToStaticMarkup(await cultureMod.default({ params: { metro: "tampa" } }));
    ok(tampaCultureHtml.includes("data-culture-hub-links") && tampaCultureHtml.includes('href="/restaurants/tampa"') && tampaCultureHtml.includes('href="/things-to-do/tampa"'),
      "/culture/tampa cross-links its published Tampa category hubs");
    const keysCultureHtml = renderToStaticMarkup(await cultureMod.default({ params: { metro: "keys" } }));
    ok(!keysCultureHtml.includes('href="/things-to-do/keys"'), "negative control: /culture/keys never links a nonexistent /things-to-do/keys");

    const cmpHubSrc = readFileSync(path.join(ROOT, "app/compare/page.js"), "utf8");
    const cmpDesc = (/const DESCRIPTION = "([^"]+)";/.exec(cmpHubSrc) || [])[1] || "";
    ok(cmpDesc.length >= 130 && cmpDesc.length <= 155 && !DASH.test(cmpDesc),
      `/compare hub description fits 130..155c (${cmpDesc.length})`);
    ok(jsonLdProblems(compareHubSchema(), "compare-hub").length === 0, "compare hub schema has zero problems");
    for (const p of COMPARE_PAGES) {
      const fullTitle = `${p.title} | Wayfind`;
      ok(fullTitle.length <= 60 && !DASH.test(fullTitle), `/compare/${p.slug} title fits <=60c (${fullTitle.length}): ${fullTitle}`);
      ok(p.description.length >= 123 && p.description.length <= 155 && !DASH.test(p.description),
        `/compare/${p.slug} description fits 123..155c (${p.description.length}): ${p.description}`);
      ok(jsonLdProblems(comparePageSchema(p), `compare/${p.slug}`).length === 0, `/compare/${p.slug} schema has zero problems`);
    }
  }

  // ── 4. Place schema, metadata & evergreen/landlocked cityHubLinks ────────
  {
    const placeDataMod = await loadComponent(path.join(ROOT, "lib/placeData.js"), ROOT);
    const idxMeta = placeDataMod.placesIndexMetadata();
    ok(idxMeta.description.length >= 130 && idxMeta.description.length <= 155
      && idxMeta.description.includes("Orlando") && idxMeta.description.includes("Miami") && !/no ads/i.test(idxMeta.description),
      `/places index description reflects statewide FL coverage in 130..155c (${idxMeta.description.length})`);

    const ld = placeLocalBusinessLd({
      name: "Marie Selby Botanical Gardens",
      category: "attractions",
      primaryType: "botanical_garden",
      address: "1534 Mound St, Sarasota, FL 34236, USA",
      lat: 27.3266,
      lng: -82.5387,
      rating: 4.7,
      reviews: 6452,
      phone: "(941) 366-5731",
      website: "https://selby.org/",
      isFree: false,
      description: "Bayfront botanical gardens specializing in orchids and epiphytes.",
    }, `${SITE_URL}/places/marie-selby-botanical-gardens-sarasota`);
    ok(ld["@type"] === "Park" && ld.telephone === "(941) 366-5731" && ld.sameAs === "https://selby.org/",
      "placeLocalBusinessLd emits verified telephone and official https sameAs");
    ok(!("isAccessibleForFree" in ld) && !("aggregateRating" in ld),
      "placeLocalBusinessLd omits isAccessibleForFree when false and NEVER emits aggregateRating");
    ok(jsonLdProblems(ld, "place-selby").length === 0, "enriched placeLocalBusinessLd passes jsonLdProblems");

    const freeParkLd = placeLocalBusinessLd({
      name: "Bayfront Park",
      category: "outdoors",
      primaryType: "park",
      address: "5 Bayfront Dr, Sarasota, FL 34236, USA",
      isFree: true,
      website: "https://www.facebook.com/bayfrontpark",
    }, `${SITE_URL}/places/bayfront-park-sarasota`);
    ok(freeParkLd.isAccessibleForFree === true && !("sameAs" in freeParkLd),
      "placeLocalBusinessLd emits isAccessibleForFree: true for free places and rejects social-profile sameAs");

    // Evergreen city hub cross-linking parity against landing.landingPair()
    const evergreenChecks = [
      ["St. Petersburg", "food", "/restaurants/st-petersburg"],
      ["St. Petersburg", "beach", "/beaches/st-petersburg"],
      ["Naples", "attractions", "/things-to-do/naples"],
      ["Fort Myers", "food", "/restaurants/fort-myers"],
      ["Jacksonville", "nightlife", "/nightlife/jacksonville"],
      ["St. Augustine", "food", "/restaurants/st-augustine"],
      ["Clearwater", "attractions", "/things-to-do/clearwater"],
      ["Crystal River", "attractions", "/things-to-do/crystal-river"],
      ["Gainesville", "attractions", "/things-to-do/gainesville"],
    ];
    for (const [city, cat, wantHref] of evergreenChecks) {
      const res = cityHubLinks(city, cat);
      const [, catSlug, citySlug] = wantHref.split("/");
      ok(res && res.landing && res.landing.href === wantHref && !!landing.landingPair(catSlug, citySlug),
        `cityHubLinks("${city}", "${cat}") -> ${wantHref} (verified published via landingPair)`);
    }
    // Negative controls: withheld evergreen pair & landlocked beaches never emit 404 or 301 links
    ok(cityHubLinks("St. Augustine", "attractions") === null,
      "negative control: withheld /things-to-do/st-augustine returns null");
    ok(cityHubLinks("Naples", "beach") === null,
      "negative control: withheld /beaches/naples returns null");
    for (const landlocked of LANDLOCKED_BEACH_CITIES) {
      const cityName = landing.LANDING_CITIES[landlocked]?.name;
      if (!cityName) continue;
      const res = cityHubLinks(cityName, "beach");
      ok(res && res.landing && !res.landing.href.startsWith("/beaches/") && !isSeoRedirectedPath(res.landing.href),
        `landlocked beach place in ${cityName} links non-redirected ${res && res.landing && res.landing.href}`);
    }
  }

  // ── 5. Sitemap hygiene & factual NYE lastModified ────────────────────────
  {
    const smMod = await loadComponent(path.join(ROOT, "app/sitemap.js"), ROOT);
    const rows = await smMod.default();
    const byUrl = new Map(rows.map((r) => [r.url, r]));
    ok(byUrl.size === rows.length, `sitemap has zero duplicate URLs (${rows.length} unique rows)`);
    ok(rows.every((r) => !isSeoRedirectedPath(r.url)), "sitemap contains zero 301-redirected URLs");
    ok(!rows.some((r) => /\/(?:eat|movies)\//.test(r.url)), "sitemap contains zero noindex /eat/* or /movies/* URLs");
    // The hub carries the date its content was last updated while the season runs, and
    // no date once it ends (app/sitemap.js nyeLive), so both are read on a pinned clock.
    const hubRowOn = async (iso) => {
      const RealDate = Date;
      globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return RealDate.parse(iso); } };
      try { return (await smMod.default()).find((r) => r.url === `${SITE_URL}${NYE_HUB_PATH}`); } finally { globalThis.Date = RealDate; }
    };
    const seasonRow = await hubRowOn(`${NYE_ENDS_ON}T17:00:00Z`);
    ok(seasonRow && seasonRow.lastModified && new Date(seasonRow.lastModified).toISOString().startsWith(NYE_CONTENT_UPDATED),
      `sitemap /new-years-in-florida carries factual lastModified ${NYE_CONTENT_UPDATED} through ${NYE_ENDS_ON}`);
    const afterRow = await hubRowOn("2027-01-02T17:00:00Z");
    ok(afterRow && afterRow.lastModified === undefined, "sitemap /new-years-in-florida stays listed after the season with no made-up lastModified");
    const nyeHubRow = byUrl.get(`${SITE_URL}${NYE_HUB_PATH}`);
    ok(nyeHubRow && (siteTodayStr() <= NYE_ENDS_ON) === Boolean(nyeHubRow.lastModified), "today's sitemap row for /new-years-in-florida follows the same rule");
    const liveNyeIds = nyeRegionPageIds(nyeModel([], NYE_CONTENT_UPDATED));
    ok(liveNyeIds.length >= 9, `offline NYE model yields >=9 live region pages (${liveNyeIds.length})`);
    // Area pages leave the sitemap as their last party ends (Jan 1 on), so check the ones still live today.
    for (const id of nyeRegionPageIds(nyeModel([], siteTodayStr()))) {
      const r = byUrl.get(`${SITE_URL}${NYE_HUB_PATH}/${id}`);
      ok(r && r.lastModified instanceof Date && r.lastModified.toISOString().startsWith(NYE_CONTENT_UPDATED),
        `sitemap ${NYE_HUB_PATH}/${id} is listed with factual lastModified ${NYE_CONTENT_UPDATED}`);
    }
  }
} finally {
  globalThis.fetch = realFetch;
}

if (fails.length) {
  console.error(`test-seo-rank-lift: FAIL (${fails.length} failure(s), ${pass} passed)`);
  for (const m of fails) console.error("  - " + m);
  process.exit(1);
}
console.log(`test-seo-rank-lift: OK — ${pass} assertions (NYE 2026 peak push, 69 FL city/category hubs, culture/compare CTR, place schema & hub links, sitemap hygiene)`);
