#!/usr/bin/env node
// scripts/test-seo-20261207-sitemap-canon.mjs — locks the 2026-12-07 P1-1/P1-2
// SEO consolidation, off-topic pruning, sitemap/llms.txt sync, URL change
// protection ledger, and zero-caching-change guarantees.
//
// Hermetic: zero network calls (globalThis.fetch stubbed), zero ambient
// process.env reads. Calls the real modules and route exports directly.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  LANDLOCKED_BEACH_CITIES,
  SEO_CONSOLIDATION_REDIRECTS,
  SEO_REDIRECT_SOURCES,
  seoConsolidationRedirects,
  isSeoRedirectedPath,
  seoRedirectDestination,
} from "../lib/seoRedirects.js";
import { isFloridaSponsor, sponsorBySlug, sponsorSlugs } from "../lib/sponsoredPlaces.js";
import { GUIDES } from "../lib/guides.js";
import { TOWN_HUBS } from "../lib/cultureHubs.js";
import { SITE_URL } from "../lib/site.js";
import { allMovieIds, movieById, movieMetadata } from "../lib/moviePages.js";
import { siteTodayStr } from "../lib/siteTime.js";

process.env.WF_SUPPRESS_ANALYTICS = "1";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

try {
  // ── 1. lib/seoRedirects.js contract: valid, permanent, single-hop, no cycles ──
  const redirects = seoConsolidationRedirects();
  ok(Array.isArray(redirects) && redirects.length === SEO_CONSOLIDATION_REDIRECTS.length && redirects.length >= 21,
    `seoConsolidationRedirects() returns all ${SEO_CONSOLIDATION_REDIRECTS.length} permanent redirects`);
  const seenSources = new Set();
  for (const r of redirects) {
    ok(typeof r.source === "string" && r.source.startsWith("/") && !r.source.endsWith("/"), `valid source path: ${r.source}`);
    ok(typeof r.destination === "string" && r.destination.startsWith("/") && !r.destination.endsWith("/"), `valid destination path: ${r.destination}`);
    ok(r.permanent === true, `${r.source} -> ${r.destination} is permanent (301)`);
    ok(r.source !== r.destination, `${r.source} does not self-redirect`);
    ok(!seenSources.has(r.source), `${r.source} appears once (no duplicate redirect source)`);
    seenSources.add(r.source);
    ok(!SEO_REDIRECT_SOURCES.has(r.destination), `${r.source} -> ${r.destination} is single-hop (no redirect chain)`);
    ok(isSeoRedirectedPath(r.source) && isSeoRedirectedPath(SITE_URL + r.source) && isSeoRedirectedPath(r.source + "/"),
      `isSeoRedirectedPath matches relative, full URL, and trailing slash for ${r.source}`);
    ok(seoRedirectDestination(r.source) === r.destination, `seoRedirectDestination(${r.source}) === ${r.destination}`);
  }
  ok(!isSeoRedirectedPath("/things-to-do/sarasota") && seoRedirectDestination("/things-to-do/sarasota") === null,
    "CONTROL: canonical /things-to-do/sarasota is not redirected");

  // Required landlocked beach redirects
  ok(seoRedirectDestination("/beaches/orlando") === "/best-beaches/orlando", "/beaches/orlando -> /best-beaches/orlando");
  for (const city of ["parrish", "ellenton", "lakewood-ranch"]) {
    ok(seoRedirectDestination(`/beaches/${city}`) === "/best-beaches/manatee-sarasota",
      `/beaches/${city} -> /best-beaches/manatee-sarasota`);
  }

  // Required duplicate guide -> canonical hub redirects
  for (const city of ["sarasota", "bradenton", "ellenton", "palmetto", "lakewood-ranch", "cortez", "longboat-key", "venice", "miami"]) {
    ok(seoRedirectDestination(`/guides/things-to-do-in-${city}-florida`) === `/things-to-do/${city}`,
      `/guides/things-to-do-in-${city}-florida -> /things-to-do/${city}`);
  }
  for (const [slug, dest] of [
    ["florida-christmas-boat-parades-2026", "/christmas-in-florida/boat-parades"],
    ["florida-nutcracker-and-holiday-shows-2026", "/christmas-in-florida/nutcracker"],
    ["florida-snow-and-ice-2026", "/christmas-in-florida/snow"],
    ["florida-christmas-markets-and-towns-2026", "/christmas-in-florida/christmas-markets"],
    ["florida-santa-and-christmas-trains-2026", "/christmas-in-florida/christmas-trains"],
    ["free-christmas-lights-florida-2026", "/christmas-in-florida/free"],
    ["florida-holiday-nights-out-2026", "/christmas-in-florida/light-shows"],
    ["florida-new-years-eve-2026", "/new-years-in-florida"],
  ]) {
    ok(seoRedirectDestination(`/guides/${slug}`) === dest, `/guides/${slug} -> ${dest}`);
  }

  // ── 2. P1-2 Off-topic pruning: partners, movies, /eat, landlocked /beaches ──
  const rio = sponsorBySlug("rio-body-wax-gastonia");
  ok(!!rio && isFloridaSponsor(rio) === false, "Rio Body Wax Gastonia (NC) is classified non-Florida");
  ok(isFloridaSponsor({ address: "2211 Whitfield Park Loop, Sarasota, FL 34243" }) === true, "CONTROL: Florida address sponsor passes isFloridaSponsor");
  ok(sponsorSlugs().includes("rio-body-wax-gastonia"), "Rio partner page remains in sponsorSlugs() (stays live for ads/links)");

  const partnerRoute = await loadComponent(path.join(ROOT, "app/partners/[slug]/page.js"), ROOT);
  const rioMeta = await partnerRoute.generateMetadata({ params: { slug: "rio-body-wax-gastonia" } });
  ok(rioMeta.robots && rioMeta.robots.index === false && rioMeta.robots.follow === true,
    "/partners/rio-body-wax-gastonia emits robots: { index: false, follow: true }");

  const today = siteTodayStr();
  const movieIds = allMovieIds();
  ok(movieIds.length >= 10, `movie registry has ${movieIds.length} live titles`);
  for (const id of movieIds) {
    const hit = movieById(id, today);
    if (!hit) continue;
    const m = movieMetadata(hit.movie);
    ok(m.robots && m.robots.index === false && m.robots.follow === true, `/movies/${id} emits robots: noindex, follow`);
  }

  // /eat/[metro] and /eat/[metro]/[cuisine] noindex + canonical -> /restaurants/[city]
  const navStub = path.join(ROOT, `.seo-canon-nav-${process.pid}.mjs`);
  fs.writeFileSync(navStub, "export function notFound() { const e = new Error('NEXT_NOT_FOUND'); e.digest = 'NEXT_NOT_FOUND'; throw e; }\n");
  process.on("exit", () => { try { fs.rmSync(navStub, { force: true }); } catch {} });
  const rewriteNav = (graph) => {
    for (const out of graph.values()) {
      const src = fs.readFileSync(out, "utf8");
      if (src.includes('from "next/navigation"')) {
        fs.writeFileSync(out, src.replaceAll('from "next/navigation"', `from ${JSON.stringify(navStub)}`));
      }
    }
  };
  const eatMetroRoute = await loadComponent(path.join(ROOT, "app/eat/[metro]/page.js"), ROOT, { onGraph: rewriteNav });
  const eatCuisineRoute = await loadComponent(path.join(ROOT, "app/eat/[metro]/[cuisine]/page.js"), ROOT, { onGraph: rewriteNav });
  for (const [metro, city] of [["tampa", "tampa"], ["orlando", "orlando"], ["manatee-sarasota", "sarasota"]]) {
    const m1 = await eatMetroRoute.generateMetadata({ params: { metro } });
    ok(m1.robots && m1.robots.index === false && m1.robots.follow === true, `/eat/${metro} is noindex, follow`);
    ok(m1.alternates && m1.alternates.canonical === `${SITE_URL}/restaurants/${city}`,
      `/eat/${metro} canonicalizes to /restaurants/${city} (got ${m1.alternates && m1.alternates.canonical})`);
    const m2 = await eatCuisineRoute.generateMetadata({ params: { metro, cuisine: "cuban" } });
    ok(m2.robots && m2.robots.index === false && m2.robots.follow === true, `/eat/${metro}/cuban is noindex, follow`);
    ok(m2.alternates && m2.alternates.canonical === `${SITE_URL}/restaurants/${city}`,
      `/eat/${metro}/cuban canonicalizes to /restaurants/${city} (got ${m2.alternates && m2.alternates.canonical})`);
  }

  // Landlocked /beaches/[city] excluded from landingPair, landingCityParams, landingPaths
  const landing = await loadComponent(path.join(ROOT, "lib/landing.js"), ROOT);
  for (const city of LANDLOCKED_BEACH_CITIES) {
    ok(landing.landingPair("beaches", city) === null, `landingPair("beaches", "${city}") is null (landlocked)`);
  }
  const beachSlugs = new Set(landing.landingCityParams("beaches").map((p) => p.city));
  for (const city of LANDLOCKED_BEACH_CITIES) {
    ok(!beachSlugs.has(city), `landingCityParams("beaches") excludes landlocked ${city}`);
  }
  for (const coastal of ["sarasota", "tampa", "miami", "st-petersburg", "anna-maria-island", "siesta-key"]) {
    ok(beachSlugs.has(coastal), `CONTROL: landingCityParams("beaches") keeps coastal ${coastal}`);
  }
  const allLandingPaths = new Set(landing.landingPaths());
  for (const city of LANDLOCKED_BEACH_CITIES) {
    ok(!allLandingPaths.has(`/beaches/${city}`), `landingPaths() excludes /beaches/${city}`);
  }
  ok(allLandingPaths.has("/beaches/sarasota") && allLandingPaths.has("/restaurants/orlando") && allLandingPaths.has("/things-to-do/parrish"),
    "CONTROL: landingPaths() keeps coastal beaches and inland non-beach categories");

  // ── 3. P1-1 Intent differentiation: /florida/[town] & kept curated guides ──
  const townRoute = await loadComponent(path.join(ROOT, "app/florida/[town]/page.js"), ROOT, { onGraph: rewriteNav });
  for (const slug of Object.values(TOWN_HUBS)) {
    const meta = await townRoute.generateMetadata({ params: { town: slug } });
    ok(!/^Things to Do in /i.test(meta.title), `/florida/${slug} title differentiates from /things-to-do/${slug}: ${meta.title}`);
    ok(meta.title.length <= 60, `/florida/${slug} title fits <=60 chars (${meta.title.length}): ${meta.title}`);
    ok(meta.description.length <= 155, `/florida/${slug} description fits <=155 chars (${meta.description.length})`);
  }
  const townSrc = fs.readFileSync(path.join(ROOT, "app/florida/[town]/page.js"), "utf8");
  ok(townSrc.includes('landingPair("beaches", params.town)') && townSrc.includes("/best-beaches/manatee-sarasota"),
    "/florida/[town] links landlocked towns to /best-beaches/manatee-sarasota instead of redirected /beaches/{town}");

  for (const slug of [
    "sarasota-restaurants", "tampa-restaurants", "st-pete-restaurants", "orlando-restaurants", "miami-restaurants",
    "things-to-do-in-parrish-florida", "things-to-do-in-tampa-florida",
  ]) {
    const g = GUIDES[slug];
    ok(g && typeof g.seoTitle === "string" && g.seoTitle.length > 10, `${slug}: defines differentiated seoTitle`);
    ok(g && (g.seoTitle + " | Wayfind").length <= 61, `${slug}: seoTitle + brand fits <=61 chars (${(g.seoTitle + " | Wayfind").length})`);
    ok(g && !/^Best (Restaurants|Things to Do) in /i.test(g.seoTitle), `${slug}: seoTitle does not collide with directory head keyword (${g.seoTitle})`);
    ok(g && !/[—–]| - /.test(g.seoTitle), `${slug}: seoTitle has no dashes`);
  }

  // ── 4. Sitemap & llms.txt 100% synced, zero redirected/off-topic URLs ──
  const smMod = await loadComponent(path.join(ROOT, "app/sitemap.js"), ROOT);
  const smRows = await smMod.default();
  const smUrls = smRows.map((r) => r.url);
  const smSet = new Set(smUrls);
  ok(smUrls.length === smSet.size, `sitemap has no duplicate URLs (${smUrls.length} rows)`);
  ok(!smUrls.some((u) => /\/movies\//.test(u)), "sitemap excludes all /movies/* URLs");
  // 2026-12-15: no "-2026-christmas" research twin is ever listed (every one of the 21 indexed twins
  // 308s to its base), and no retired research alias URL is listed either.
  ok(!smUrls.some((u) => /\/florida-events\/[a-z0-9-]+-2026-christmas$/.test(u)), "sitemap lists zero -2026-christmas duplicate twins");
  ok(!smSet.has(`${SITE_URL}/florida-events/tallahassee-oven-park-lights-2026`), "sitemap does not list the retired Oven Park research id");
  // 2026-12-15: crawlable inbound links on the two hubs (server rendered anchors, no client JS),
  // and no link to the untouched sibling controls.
  {
    const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
    const xmas = read("app/christmas-in-florida/page.js");
    const hub = read("app/florida-events/page.js");
    for (const slug of ["plantation-baptist-christmas-lights-acres-2026", "wec-winter-wonderland-2026", "holiday-light-display-dorothy-b-oven-park-2026"]) {
      ok(xmas.includes(`href: "/florida-events/${slug}"`), `/christmas-in-florida links /florida-events/${slug}`);
    }
    ok(/wec-winter-wonderland-2026", label: "WEC Winter Wonderland \(Ocala\)", note: "[^"]*", last: "2026-12-27"/.test(xmas), "the WEC link stops on its verified last bonus night (Dec 27), never linking a finished listing");
    ok(!xmas.includes("/florida-events/tallahassee-oven-park-lights-2026"), "/christmas-in-florida never links the redirected Oven Park research id");
    for (const slug of ["fellsmere-frog-leg-festival-2027", "clewiston-sugar-festival-2027"]) {
      ok(hub.includes(`href: "/florida-events/${slug}"`), `/florida-events links /florida-events/${slug}`);
    }
    for (const control of ["suwannee-lights-2026", "zoolights-jacksonville-zoo-2026", "jacksonville-zoolights-2026", "king-fisher-christmas-light-canal-cruise-2026", "nye-on-the-pier-st-petersburg-2026", "seminole-tribal-fair-and-pow-wow-2027", "sanford-porchfest-2027"]) {
      ok(!xmas.includes(control) && !hub.includes(control), `untouched control ${control} is not linked from either hub edit`);
    }
    ok(/export const dynamic = "force-static"/.test(xmas) && /export const revalidate = 300/.test(xmas), "/christmas-in-florida keeps force-static and revalidate 300");
    ok(!/"use client"/.test(xmas) && !/"use client"/.test(hub), "neither hub page became a client component");
  }
  ok(!smSet.has(`${SITE_URL}/partners/rio-body-wax-gastonia`), "sitemap excludes out-of-state /partners/rio-body-wax-gastonia");
  ok(smSet.has(`${SITE_URL}/partners`), "CONTROL: sitemap keeps /partners index");
  for (const city of LANDLOCKED_BEACH_CITIES) {
    ok(!smSet.has(`${SITE_URL}/beaches/${city}`), `sitemap excludes landlocked /beaches/${city}`);
  }
  for (const src of SEO_REDIRECT_SOURCES) {
    ok(!smSet.has(`${SITE_URL}${src}`), `sitemap excludes 301-redirected URL ${src}`);
  }
  for (const mustKeep of [
    "/things-to-do/sarasota", "/things-to-do/parrish", "/best-beaches/orlando", "/best-beaches/manatee-sarasota",
    "/christmas-in-florida/boat-parades", "/new-years-in-florida", "/guides/sarasota-restaurants",
    "/guides/things-to-do-sarasota", "/guides/things-to-do-in-parrish-florida", "/guides/things-to-do-in-tampa-florida",
  ]) {
    ok(smSet.has(`${SITE_URL}${mustKeep}`), `CONTROL: sitemap retains canonical ${mustKeep}`);
  }

  // Verify /itineraries/* omits cron-stamped lastModified in app/sitemap.js
  const smSrc = fs.readFileSync(path.join(ROOT, "app/sitemap.js"), "utf8");
  ok(!/\/itineraries\/\$\{t\.slug\}[^}]*lastModified/.test(smSrc),
    "app/sitemap.js omits daily cron generated_at lastModified on /itineraries/*");

  // Real llms.txt route executed
  const llmsMod = await loadComponent(path.join(ROOT, "app/llms.txt/route.js"), ROOT);
  const llmsRes = await llmsMod.GET();
  const llmsBody = await llmsRes.text();
  ok(llmsRes.status === 200 && llmsBody.length > 500, "llms.txt GET returns 200 with full body");
  for (const src of SEO_REDIRECT_SOURCES) {
    ok(!llmsBody.includes(`${SITE_URL}${src})`), `llms.txt excludes 301-redirected URL ${src}`);
  }
  ok(!llmsBody.includes("/movies/"), "llms.txt contains zero /movies/* links");
  ok(!llmsBody.includes("rio-body-wax-gastonia"), "llms.txt contains zero non-FL sponsor links");
  for (const hub of ["/florida/this-weekend", "/florida/weekend", "/plan-my-day", "/christmas-in-florida", "/new-years-in-florida"]) {
    ok(llmsBody.includes(`${SITE_URL}${hub}`), `llms.txt lists canonical hub ${hub}`);
  }
  const llmsGuideUrls = [...llmsBody.matchAll(/https:\/\/www\.gowayfind\.com\/guides\/[a-z0-9-]+/g)].map((m) => m[0]);
  ok(llmsGuideUrls.length >= 40, `llms.txt lists ${llmsGuideUrls.length} active guides`);
  for (const u of llmsGuideUrls) {
    ok(smSet.has(u), `llms.txt guide ${u} is also present in app/sitemap.js (100% synced)`);
  }

  // ── 5. URL Change Protection Ledger completeness (Req 1) ──
  const ledgerPath = path.join(ROOT, "docs/seo/url-change-ledger-routes-2026-12-07.md");
  ok(fs.existsSync(ledgerPath), "docs/seo/url-change-ledger-routes-2026-12-07.md exists");
  const ledger = fs.readFileSync(ledgerPath, "utf8");
  for (const r of redirects) {
    ok(ledger.includes(r.source) && ledger.includes(r.destination),
      `ledger documents redirect ${r.source} -> ${r.destination}`);
  }
  for (const marker of ["/partners/rio-body-wax-gastonia", "/movies/*", "/eat/[metro]", "/eat/[metro]/[cuisine]", "/florida/[town]", "BASELINE CAPTURE REQUIRED BEFORE DEPLOY"]) {
    ok(ledger.includes(marker), `ledger documents ${marker}`);
  }

  // ── 6. User Rule #9: ZERO caching changes on our touched route files ──
  for (const rel of ["app/beaches/[city]/page.js", "app/florida/[town]/page.js", "app/partners/[slug]/page.js", "app/movies/[slug]/page.js", "app/eat/[metro]/page.js", "app/eat/[metro]/[cuisine]/page.js"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    ok(!/export const dynamic\s*=\s*["']force-static["']/.test(src), `Rule #9: ${rel} has no force-static caching change`);
  }
} finally {
  globalThis.fetch = realFetch;
}

if (fail.length) {
  console.error(`test-seo-20261207-sitemap-canon: FAIL (${fail.length} failure(s))`);
  for (const m of fail) console.error("  - " + m);
  process.exit(1);
}
console.log(`test-seo-20261207-sitemap-canon: OK — ${pass} assertions (21 single-hop 301s, off-topic noindex/pruning, title differentiation, sitemap+llms.txt 100% synced, URL ledger verified, zero caching changes)`);
