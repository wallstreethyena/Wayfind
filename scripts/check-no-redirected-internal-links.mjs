#!/usr/bin/env node
// scripts/check-no-redirected-internal-links.mjs: every internal link the site
// generates points at the FINAL address, never at one that 308-redirects
// (live crawl 2026-12-26: event pages, place pages, /beaches/<city> nearby lists,
// guide "Next" cards and field articles all linked redirected addresses).
//
// It does not read source text. It CALLS the real href producers and asserts no
// href they return is a redirect source:
//   - place pages: featuredInFor + placeGuideLinks + placeUsefulnessSummary for
//     EVERY place in PLACE_SLUGS_RAW, plus cityHubLinks for every city x category
//   - event pages: matchingGuideForEvent for every town with a city guide
//   - /beaches/<city> and the other landing pages: landingNearbyCityLinks
//   - field articles: fieldArticlePlanLinks for every article
//   - guide pages: guideContinue for every live guide, guideContextLinks,
//     indoorSiblingFor
// The redirect set is built INDEPENDENTLY of the resolver: the SEO map, every
// ChIJ -> slug entry next.config.js emits (placeRedirects()), and every literal
// static `source:` in next.config.js. Positive controls prove the resolver maps
// each known source; a negative control proves the probe catches a planted
// redirected href.
for (const k of [
  "WAYFIND_GATE", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "TICKETMASTER_API_KEY",
  "GOOGLE_MAPS_SERVER_KEY", "VERCEL_ENV", "NEXT_PHASE", "INSIDER_ENABLED",
]) delete process.env[k];
process.env.WAYFIND_GATE = "shut";
process.env.WF_SUPPRESS_ANALYTICS = "1";
process.setMaxListeners(100); // loadComponent registers one exit hook per module

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TODAY = "2026-12-26"; // pinned: no clock reads
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; };
const load = (rel) => loadComponent(path.join(ROOT, rel), ROOT);

const seo = await load("lib/seoRedirects.js");
const placePaths = await load("lib/placePaths.js");
const { PLACE_SLUGS_RAW } = await load("lib/placeSlugs.generated.js");
const { resolveInternalHref, resolveInternalLinks, isRedirectedInternalHref } = await load("lib/internalHref.js");

// ── The independent redirect set ───────────────────────────────────────────
const placeIdRedirects = new Set(placePaths.placeRedirects().map((r) => r.source));
const cfgSrc = readFileSync(path.join(ROOT, "next.config.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const staticConfigSources = new Set(
  [...cfgSrc.matchAll(/source:\s*"(\/[^"]*)"/g)].map((m) => m[1]).filter((s) => !/[:(*]/.test(s))
);
const splitPath = (href) => String(href).split("#")[0].split("?")[0].replace(/(.)\/+$/, "$1");
function redirectReason(href) {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return null;
  const p = splitPath(href);
  if (seo.SEO_REDIRECT_SOURCES.has(p)) return "SEO consolidation redirect";
  if (placeIdRedirects.has(p)) return "raw place id with a clean slug";
  if (staticConfigSources.has(p) && !/^\/(api|_next)\b/.test(p)) return "next.config.js static redirect";
  return null;
}
const offenders = [];
let hrefsChecked = 0;
function probe(label, href) {
  if (typeof href !== "string") return;
  hrefsChecked += 1;
  const why = redirectReason(href);
  if (why) offenders.push(`${label}: ${href} (${why})`);
}

// ── Positive controls: the resolver itself ─────────────────────────────────
ok(seo.SEO_CONSOLIDATION_REDIRECTS.length >= 20, "control: the redirect map is loaded");
for (const r of seo.SEO_CONSOLIDATION_REDIRECTS) {
  ok(resolveInternalHref(r.source) === r.destination, `control: resolver maps ${r.source} to ${r.destination}`);
  ok(resolveInternalHref(r.destination) === r.destination, `control: destination ${r.destination} is final`);
  ok(redirectReason(r.destination) === null, `control: ${r.destination} is not itself a redirect`);
}
ok(resolveInternalHref("/guides/things-to-do-in-miami-florida?x=1#top") === "/things-to-do/miami?x=1#top", "control: query and hash survive");
ok(resolveInternalHref("/guides/things-to-do-in-miami-florida/") === "/things-to-do/miami", "control: a trailing slash resolves");
for (const unchanged of ["/guides/best-cuban-sandwich-tampa", "/things-to-do/miami", "#pick-1", "https://example.com/guides/things-to-do-in-miami-florida", "mailto:a@b.co", "//cdn.example.com/x", ""]) {
  ok(resolveInternalHref(unchanged) === unchanged, `control: ${JSON.stringify(unchanged)} passes through unchanged`);
}
const placeRows = String(PLACE_SLUGS_RAW).split("\n").filter((l) => l.includes("|")).map((l) => { const i = l.indexOf("|"); return { slug: l.slice(0, i), id: l.slice(i + 1) }; });
ok(placeRows.length > 500, `control: ${placeRows.length} place slugs loaded`);
const sample = placeRows.find((r) => r.id.startsWith("ChIJ"));
ok(resolveInternalHref("/places/" + encodeURIComponent(sample.id)) === "/places/" + encodeURIComponent(sample.slug), "control: a raw place id resolves to its slug path");
ok(resolveInternalHref("/places/" + sample.slug) === "/places/" + sample.slug, "control: a slug place path is final");
ok(resolveInternalHref("/places/ChIJ-not-a-known-id") === "/places/ChIJ-not-a-known-id", "control: an unknown place id is left alone, never invented");
ok(isRedirectedInternalHref("/beaches/parrish") && !isRedirectedInternalHref("/best-beaches/manatee-sarasota"), "control: isRedirectedInternalHref");
const list = resolveInternalLinks([
  { href: "/guides/things-to-do-in-sarasota-florida", n: 1 }, { href: "/things-to-do/sarasota", n: 2 }, { href: "/self", n: 3 }, { href: "/x", n: 4 },
], { selfPath: "/self" });
ok(list.length === 2 && list[0].href === "/things-to-do/sarasota" && list[1].href === "/x", "control: resolveInternalLinks resolves, drops self and duplicates");
ok(resolveInternalHref("/places/" + sample.slug + "?a=1") === "/places/" + sample.slug + "?a=1", "control: a final path keeps its query");
ok(resolveInternalHref("/beaches/parrish?x=1#top") === "/best-beaches/manatee-sarasota?x=1#top", "control: a redirected path keeps its query and hash");

// ── Negative control: the probe catches a planted redirected href ──────────
{
  const before = offenders.length;
  probe("planted", "/guides/things-to-do-in-miami-florida");
  probe("planted", "/places/" + encodeURIComponent(sample.id));
  probe("planted", "/beaches/parrish?utm=x");
  probe("planted", "/things-to-do/miami");
  ok(offenders.length - before === 3, "negative control: the probe flags exactly the 3 planted redirected hrefs");
  offenders.length = before;
}

// ── Producer 1: place pages (every place in PLACE_SLUGS_RAW) ───────────────
const { featuredInFor, cityHubLinks } = await load("lib/placeFeaturedIn.js");
const { guidePlaceFor } = await load("lib/guidePlaceIndex.js");
const { placeGuideLinks, placeUsefulnessSummary } = await load("lib/placeUsefulness.js");
const { LANDING_CITIES } = await load("lib/landingCities.js");
const { LANDING_CATS, landingNearbyCityLinks } = await load("lib/landing.js");
const { GUIDES } = await load("lib/guides.js");

let placesWithGuide = 0, rawGuideWouldRedirect = 0, featuredNonNull = 0, nearbyPairs = 0;
for (const { id } of placeRows) {
  const rec = guidePlaceFor(id);
  const guide = rec ? { slug: rec.guideSlug, title: rec.guideTitle, alsoIn: rec.alsoIn } : null;
  const p = { id, name: rec?.name || "x", lat: rec?.lat ?? null, lng: rec?.lng ?? null, category: rec?.category || null, address: rec?.address || null, guide };
  if (guide) {
    placesWithGuide += 1;
    // The raw links the old render built, to prove the probe sees the problem here.
    for (const g of [guide, ...guide.alsoIn]) if (redirectReason("/guides/" + g.slug)) rawGuideWouldRedirect += 1;
    const { primary, also } = placeGuideLinks(guide);
    probe("place guide primary " + id, primary.href);
    const seen = new Set([primary.href]);
    for (const g of also) { probe("place guide also-in " + id, g.href); ok(!seen.has(g.href), `also-in link repeats another link on ${id}: ${g.href}`); seen.add(g.href); }
  }
  const featured = featuredInFor(p, { city: rec?.city || null });
  if (featured) {
    featuredNonNull += 1;
    if (featured.city?.landing) probe("featuredIn city.landing " + id, featured.city.landing.href);
    if (featured.city?.florida) probe("featuredIn city.florida " + id, featured.city.florida.href);
    for (const n of featured.nearby || []) probe("featuredIn nearby " + id, "/places/" + encodeURIComponent(placeSegmentOf(n.id)));
    for (const t of featured.trip || []) probe("featuredIn trip " + id, t.to || t.href);
    for (const c of featured.culture || []) probe("featuredIn culture " + id, "/culture/" + encodeURIComponent(c.metro));
  }
  const summary = placeUsefulnessSummary(p, { featured });
  for (const item of summary?.items || []) for (const l of item.links || []) { nearbyPairs += 1; probe("usefulness " + item.key + " " + id, l.href); }
}
function placeSegmentOf(id) { return placePaths.placeSegment(id); }
for (const citySlug of Object.keys(LANDING_CITIES)) {
  for (const cat of ["beaches", "things-to-do", "restaurants", "nightlife", ""]) {
    const hub = cityHubLinks(LANDING_CITIES[citySlug].name, cat);
    if (hub?.landing) probe(`cityHubLinks ${citySlug}/${cat}`, hub.landing.href);
    if (hub?.florida) probe(`cityHubLinks ${citySlug}/${cat} florida`, hub.florida.href);
  }
}
ok(placesWithGuide > 100, `control: ${placesWithGuide} places carry a guide attribution`);
ok(rawGuideWouldRedirect > 0, `control: ${rawGuideWouldRedirect} raw place-guide links would have redirected, so the probe sees the bug`);
ok(featuredNonNull > 0, `control: featuredInFor produced ${featuredNonNull} non-empty sections`);

// ── Producer 2: event pages (the matching city guide card) ─────────────────
const { matchingGuideForEvent } = await load("lib/eventRelatedPicks.js");
const { FLORIDA_CITY_GUIDES } = await load("lib/guidesCoverage2026.js");
let eventTowns = 0, eventRedirectedTowns = 0;
for (const [town, guideSlug] of Object.entries(FLORIDA_CITY_GUIDES)) {
  const name = town.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  const card = matchingGuideForEvent({ city: name }, TODAY);
  if (!card) continue;
  eventTowns += 1;
  if (redirectReason("/guides/" + guideSlug)) {
    eventRedirectedTowns += 1;
    ok(card.href === seo.seoRedirectDestination("/guides/" + guideSlug), `event page ${name}: card links the redirect destination (${card.href})`);
  }
  probe("event page guide card " + name, card.href);
}
ok(eventRedirectedTowns >= 9, `control: ${eventRedirectedTowns} towns have a consolidated things-to-do guide and the event card resolves each`);

// ── Producer 3: /beaches/<city> and every other landing nearby list ────────
const { landingCityParams, landingPair } = await load("lib/landing.js");
let landingLists = 0, landingLinks = 0;
for (const catSlug of Object.keys(LANDING_CATS)) {
  for (const citySlug of Object.keys(LANDING_CITIES)) {
    if (catSlug === "beaches" && seo.LANDLOCKED_BEACH_CITIES.has(citySlug)) continue; // not a published page
    landingLists += 1;
    for (const l of landingNearbyCityLinks(catSlug, citySlug, false)) { landingLinks += 1; probe(`landing ${catSlug}/${citySlug} nearby`, l.href); }
  }
  // Evergreen towns are the published pairs landingCityParams adds beyond LANDING_CITIES.
  for (const { city: citySlug } of landingCityParams(catSlug).filter(({ city }) => !LANDING_CITIES[city] && landingPair(catSlug, city)?.evergreen)) {
    landingLists += 1;
    for (const l of landingNearbyCityLinks(catSlug, citySlug, true)) { landingLinks += 1; probe(`landing ${catSlug}/${citySlug} evergreen nearby`, l.href); }
  }
}
for (const landlocked of seo.LANDLOCKED_BEACH_CITIES) {
  if (LANDING_CITIES[landlocked]) {
    ok(redirectReason(`/beaches/${landlocked}`), `control: /beaches/${landlocked} is a redirect source`);
    ok(!landingNearbyCityLinks("beaches", "sarasota", false).some((l) => l.slug === landlocked), `/beaches/sarasota no longer lists ${landlocked}`);
  }
}
ok(landingLists > 40 && landingLinks > 200, `control: ${landingLists} landing pages, ${landingLinks} nearby links walked`);

// ── Producer 4: field articles (raw /places/<id> hrefs live in the data) ───
const { FIELD_ARTICLES, STRAWBERRY_FESTIVAL_ARTICLE } = await load("lib/floridaFieldArticles.js");
const { fieldArticlePlanLinks } = await load("lib/fieldArticleLinks.js");
let fieldLinks = 0, rawFieldRedirects = 0;
for (const [slug, article] of [...Object.entries(FIELD_ARTICLES), ["strawberry", STRAWBERRY_FESTIVAL_ARTICLE]]) {
  for (const [, href] of article.related || []) if (redirectReason(href)) rawFieldRedirects += 1;
  for (const [, href] of fieldArticlePlanLinks(article, article.officialAction, true)) { fieldLinks += 1; probe("field article " + slug, href); }
}
ok(rawFieldRedirects >= 2, `control: ${rawFieldRedirects} raw field-article related links redirect, so the probe sees the bug`);
for (const [slug, rawId] of [["la-segunda-bakery-ybor-seminole-heights", "ChIJXTeLe0XEwogR-wheRdFeKEY"], ["st-augustine-lighthouse-with-kids", "ChIJvwS00mgn5IgRdR5IlMxNUp0"]]) {
  const links = fieldArticlePlanLinks(FIELD_ARTICLES[slug], FIELD_ARTICLES[slug].officialAction, false).map(([, h]) => h);
  ok(links.includes(placePaths.placePath(rawId)) && !links.some((h) => h.includes(rawId)), `field article ${slug} links ${placePaths.placePath(rawId)}, not the raw id`);
}

// ── Producer 5: guide pages ("Next" card, context links, indoor sibling) ───
const { currentGuides } = await load("lib/guideLifecycle.js");
const { guideContinue } = await load("lib/guideCta.js");
const { guideContextLinks, GUIDE_CONTEXT_LINKS } = await load("lib/guideSeo.js");
const { indoorSiblingFor } = await load("lib/guideNow.js");
const live = currentGuides(GUIDES, TODAY);
let continues = 0, rawContinueRedirects = 0;
for (const [slug, g] of Object.entries(live)) {
  const next = guideContinue(g, slug, live);
  if (next) { continues += 1; probe("guide Next card on " + slug, "/guides/" + next.slug); ok(next.slug !== slug, `guide ${slug} does not continue to itself`); }
  // The guide page calls indoorSiblingFor(params.slug, GUIDES) (all guides, not only live ones): probe that input.
  const sib = indoorSiblingFor(slug, GUIDES);
  if (sib) probe("guide indoor sibling on " + slug, "/guides/" + sib.slug);
  // What the pre-fix "same region, alphabetical first" rule would have picked.
  const alpha = Object.keys(live).filter((k) => k !== slug && live[k].region === g.region).sort()[0];
  if (alpha && redirectReason("/guides/" + alpha)) rawContinueRedirects += 1;
}
for (const slug of Object.keys(GUIDE_CONTEXT_LINKS)) for (const l of guideContextLinks(slug, GUIDES)) probe("guide context link on " + slug, l.href);
ok(continues > 40, `control: ${continues} guide Next cards walked`);
ok(rawContinueRedirects >= 8, `control: ${rawContinueRedirects} guides would have continued to a redirected guide before the fix, so the probe sees the bug`);
ok(live["florida-christmas-boat-parades-2026"] ? guideContinue(live["florida-lovebug-season"] || { region: "Florida" }, "florida-lovebug-season", live)?.slug !== "florida-christmas-boat-parades-2026" : true, "florida-lovebug-season no longer continues to the boat parades redirect");

// ── Verdict ────────────────────────────────────────────────────────────────
if (offenders.length) {
  const uniq = [...new Set(offenders)];
  console.error(`check-no-redirected-internal-links FAILED: ${uniq.length} redirected internal href(s) produced:`);
  for (const o of uniq.slice(0, 40)) console.error("  " + o);
  process.exit(1);
}
ok(hrefsChecked > 1000, `control: ${hrefsChecked} produced hrefs were probed`);
console.log(
  `check-no-redirected-internal-links OK: ${hrefsChecked} produced hrefs probed, 0 redirected ` +
  `(${placeRows.length} places, ${placesWithGuide} guide-attributed, ${nearbyPairs} nearby-pairing links, ${eventTowns} event-page towns, ` +
  `${landingLists} landing pages / ${landingLinks} nearby links, ${fieldLinks} field-article links, ${continues} guide Next cards; ` +
  `redirect set: ${seo.SEO_REDIRECT_SOURCES.size} SEO + ${placeIdRedirects.size} place-id + ${staticConfigSources.size} static config; ${checks} assertions)`
);
