#!/usr/bin/env node
// scripts/test-s04-s05-u03-reliability.mjs — Combined regression guard for:
//   S04: Christmas weekend near-you rail distance honesty (local <= 90 mi,
//        day trips 90..150 mi labeled honestly, > 150 mi statewide overflow
//        separated in statewideGroups with overflow: analytics prefix).
//   S05: Shared search truth (explicit-city postalCity/locality precision for
//        "coffee in Orlando" vs St. Cloud, fail-closed compound constraints for
//        "historic romantic dinner in Tampa under $100 Friday" preserving #3882
//        allergy safety, zero silent relaxation, deterministic recovery state).
//   U03: Shared SiteQuickNav shortcut strip including #3947's Ask Wayfind pill
//        (.wf-qnav-ask) cleanly wrapped at 360 / 390 / 430 px in real Chromium
//        with zero clipped/hidden pills, zero horizontal overflow, 44px targets.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { christmasWeekendGroups } from "../lib/christmasWeekend.js";
import { weekendRailImpressionProps, weekendTileClickProps } from "../lib/christmasWeekendTile.js";
import { searchResultCards } from "../lib/searchCards.js";
import { chatConstraints, isRefusedPlace } from "../lib/plannerAsk.js";
import { quickNavItems } from "../lib/siteQuickNav.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const failures = [];
const ok = (cond, msg) => {
  pass++;
  if (!cond) failures.push(msg);
};

// ── 1. S04: Christmas Weekend Distance Honesty + Overflow Analytics ──────────
{
  const TODAY = "2026-12-30";
  const card = (id, rail, cats, extra = {}) => ({
    id,
    kind: "event",
    title: "Event " + id,
    name: "Event " + id,
    city: "Tampa",
    region: "Tampa Bay",
    christmasRail: rail,
    browse_categories: cats,
    own_categories: [],
    lat: 27.95,
    lng: -82.46,
    start_date: "2026-12-01",
    end_date: "2027-01-05",
    occurrence_dates: ["2027-01-01", "2027-01-02", "2027-01-03"],
    price_kind: "free",
    audience: "all-ages",
    wfScore: 75,
    image: "/events/christmas/" + id + ".webp",
    detailHref: "/florida-events/" + id,
    ...extra,
  });

  const PARRISH = { lat: 27.588, lng: -82.425 };
  const synth = [
    card("sarasota-local", "lights", ["lights"], { city: "Sarasota", lat: 27.336, lng: -82.531, wfScore: 70 }),
    card("naples-daytrip", "lights", ["lights"], { city: "Naples", lat: 26.142, lng: -81.795, wfScore: 85 }),
    card("miami-far", "lights", ["lights"], { city: "Miami", lat: 25.761, lng: -80.191, wfScore: 98 }),
    card("jax-only-parade", "parades", ["parade"], { city: "Jacksonville", lat: 30.332, lng: -81.656, wfScore: 99 }),
    card("naples-bar-only", "popup-bars", ["popup-bar"], { city: "Naples", lat: 26.142, lng: -81.795, wfScore: 96 }),
  ];
  const res = christmasWeekendGroups(synth, TODAY, PARRISH);
  ok(res.located === true && res.scope === "local", `S04: located local scope (got ${res.scope})`);
  const nearCards = res.groups.flatMap((g) => g.cards);
  ok(nearCards.every((c) => Number.isFinite(c.distMi) && c.distMi <= 150), "S04: no card > 150 mi in near-you groups");
  ok(nearCards.some((c) => c.id === "sarasota-local" && c.distanceScope === "local"), "S04: Sarasota local kept");
  ok(nearCards.some((c) => c.id === "naples-daytrip" && c.distanceScope === "day-trip"), "S04: Naples day trip kept honestly");
  ok(!nearCards.some((c) => c.id === "miami-far" || c.id === "jax-only-parade"), "S04: 182–190 mi excluded from near-you");
  ok(res.groups[0]?.id === "lights", `S04: local-leading group beats day-trip-only group (got ${res.groups[0]?.id})`);
  ok(Array.isArray(res.statewideGroups) && res.statewideGroups.length >= 2, "S04: >150 mi separated into statewideGroups");
  const swCards = (res.statewideGroups || []).flatMap((g) => g.cards);
  ok(swCards.some((c) => c.id === "miami-far" && c.distanceScope === "statewide"), "S04: Miami moved to statewideGroups");
  const allIds = [...nearCards, ...swCards].map((c) => c.id);
  ok(new Set(allIds).size === allIds.length, "S04: no card repeats across near and statewide groups");

  const realListings = christmasBrowseListings([], TODAY);
  for (const [label, pt] of [["Parrish", PARRISH], ["Boca Raton", { lat: 26.368, lng: -80.129 }]]) {
    const live = christmasWeekendGroups(realListings, TODAY, pt);
    const liveNear = live.groups.flatMap((g) => g.cards);
    const maxNear = liveNear.reduce((m, c) => Math.max(m, Number(c.distMi || 0)), 0);
    ok(liveNear.length > 0 && maxNear <= 150, `S04 real data (${label}): near <= 150 mi (max=${maxNear.toFixed(1)} mi)`);
    ok(Array.isArray(live.statewideGroups) && live.statewideGroups.length > 0 && live.statewideGroups.flatMap((g) => g.cards).every((c) => c.distanceScope === "statewide"), `S04 real data (${label}): statewide overflow tagged statewide`);
  }

  const farOnlyRes = christmasWeekendGroups([
    card("miami-only", "lights", ["lights"], { city: "Miami", lat: 25.761, lng: -80.191, wfScore: 90 }),
  ], TODAY, { lat: 30.332, lng: -81.656 });
  ok(farOnlyRes.groups.length === 0 && Array.isArray(farOnlyRes.statewideGroups) && farOnlyRes.statewideGroups.length === 1 && farOnlyRes.scope === "statewide", "S04: zero-near fallback sets scope=statewide");

  // Overflow analytics prefix
  ok(weekendTileClickProps("overflow:lights", 1, true).group === "overflow:lights", "S04 analytics: overflow tile click preserves overflow: prefix");
  ok(weekendRailImpressionProps([{ id: "lights", cards: [1] }, { id: "overflow:lights", cards: [2] }]).rows === "lights,overflow:lights", "S04 analytics: impression rows keep near vs overflow separate");
  ok(weekendTileClickProps("bad:lights", 1, false).group === "", "S04 analytics: rejects arbitrary prefix");

  process.env.NODE_ENV = "test";
  const { default: ChristmasWeekendRow } = await loadComponent(path.join(ROOT, "app/components/ChristmasWeekendRow.js"), ROOT);
  const mixedHtml = renderToStaticMarkup(React.createElement(ChristmasWeekendRow, { initial: res }));
  ok(mixedHtml.includes("This weekend near you") && mixedHtml.includes("Day trip") && mixedHtml.includes("More across Florida this weekend") && mixedHtml.includes("Across Florida"), "S04 render: mixed heading, Day trip, and Across Florida labels present");
  ok(mixedHtml.includes('data-weekend-analytics-group="lights"') && mixedHtml.includes('data-weekend-analytics-group="overflow:lights"'), "S04 render: overflow analytics attribute emitted");
  const nearIdx = mixedHtml.indexOf('data-weekend-scope="near"');
  const swIdx = mixedHtml.indexOf('data-weekend-scope="statewide"');
  ok(nearIdx > 0 && swIdx > nearIdx && !mixedHtml.slice(nearIdx, swIdx).includes("Event miami-far") && mixedHtml.slice(swIdx).includes("Event miami-far"), "S04 render: 182 mi card isolated in statewide scope");

  const farOnlyHtml = renderToStaticMarkup(React.createElement(ChristmasWeekendRow, { initial: farOnlyRes }));
  ok(!farOnlyHtml.includes("This weekend near you") && farOnlyHtml.includes("This weekend across Florida"), "S04 render (far-only): switches heading to This weekend across Florida");

  const routeSrc = readFileSync(path.join(ROOT, "app/api/christmas/browse/route.js"), "utf8");
  ok(routeSrc.includes("statewideGroups") && routeSrc.includes("weekend.scope"), "S04 API: forwards scope and statewideGroups");
}

// ── 2. S05: Shared Search Relevance & Fail-Closed Constraint Truth ───────────
{
  let searchTruth = null;
  try { searchTruth = await import("../lib/searchTruth.js"); } catch { searchTruth = null; }
  ok(Boolean(searchTruth), "S05: lib/searchTruth.js exists and exports helpers");

  const orlandoCoffeeFixtures = [
    {
      place_id: "stcloud-cafe",
      name: "St. Cloud Roasters Coffee",
      lat: 28.295,
      lng: -81.2812,
      rating: 4.9,
      reviews: 950,
      primary_type: "coffee_shop",
      google_types: ["coffee_shop", "cafe"],
      tags: ["coffee", "cafe"],
      locality: "St. Cloud",
      postal_city: "St. Cloud",
      address: "1012 New York Ave, St. Cloud, FL 34769",
    },
    {
      place_id: "orlando-cafe",
      name: "Lake Nona Coffee Roasters",
      lat: 28.330,
      lng: -81.260,
      rating: 4.5,
      reviews: 220,
      primary_type: "coffee_shop",
      google_types: ["coffee_shop", "cafe"],
      tags: ["coffee", "cafe"],
      locality: "Orlando",
      postal_city: "Orlando",
      address: "13000 Narcoossee Rd, Orlando, FL 32832",
    },
  ];
  const orlRes = await searchResultCards({
    query: "coffee in Orlando",
    places: orlandoCoffeeFixtures,
    events: [],
    guides: [],
    today: "2026-12-30",
  });
  ok(orlRes.cards[0]?.id === "orlando-cafe" && orlRes.cards[0]?.cityScope === "exact", `S05 Orlando coffee: exact Orlando ranks #1 ahead of higher-rated St. Cloud (got ${orlRes.cards[0]?.id}/${orlRes.cards[0]?.cityScope})`);
  const stCloudCard = orlRes.cards.find((c) => c.id === "stcloud-cafe");
  ok(stCloudCard?.cityScope === "outer_suburb" && /St\.?\s*Cloud/i.test(String(stCloudCard?.outerCity || "")), "S05 Orlando coffee: St. Cloud tagged outer_suburb");

  const exactVenueRes = await searchResultCards({
    query: "St. Cloud Roasters Coffee",
    lat: 28.5383,
    lng: -81.3792,
    places: orlandoCoffeeFixtures,
    events: [],
    guides: [],
    today: "2026-12-30",
  });
  ok(exactVenueRes.cards[0]?.id === "stcloud-cafe", "S05 exact venue control: named place still leads");

  if (searchTruth) {
    const q = "historic romantic dinner in Tampa under $100 Friday";
    const parsed = searchTruth.extractQueryConstraints(q);
    ok(parsed.city?.name === "Tampa" && parsed.budget.maxDollars === 100 && parsed.weekday === "friday" && parsed.meal === "dinner" && parsed.attributes.includes("historic") && parsed.attributes.includes("romantic"), "S05 extract: preserves city, $100 budget, Friday, dinner, historic, romantic");

    const openFri = { weekdayDescriptions: ["Monday: 5:00 – 10:00 PM", "Friday: 5:00 – 11:00 PM"] };
    const closedFri = { weekdayDescriptions: ["Monday: 5:00 – 10:00 PM", "Friday: Closed"] };
    const tampaCandidates = [
      { id: "columbia-tampa", name: "Columbia Restaurant", postalCity: "Tampa", address: "2117 E 7th Ave, Tampa, FL 33605", lat: 27.9602, lng: -82.4357, primaryType: "spanish_restaurant", types: ["restaurant"], tags: ["historic", "romantic", "dinner"], priceNum: 2, ownedHours: openFri, summary: "Historic 1905 Ybor City dining room with romantic courtyard tables." },
      { id: "ultra-pricey", name: "Bern's Vault Tasting", postalCity: "Tampa", address: "1208 S Howard Ave, Tampa, FL 33606", lat: 27.9317, lng: -82.4828, primaryType: "steak_house", types: ["restaurant"], tags: ["historic", "romantic", "dinner"], priceNum: 4, priceDollars: 165, ownedHours: openFri },
      { id: "closed-fri", name: "Old Hyde Park Bistro", postalCity: "Tampa", address: "1600 W Snow Ave, Tampa, FL 33606", lat: 27.9365, lng: -82.4755, primaryType: "restaurant", types: ["restaurant"], tags: ["historic", "romantic", "dinner"], priceNum: 2, ownedHours: closedFri },
      { id: "unverified-spot", name: "Ybor Brick House", postalCity: "Tampa", address: "1800 E 7th Ave, Tampa, FL 33605", lat: 27.9601, lng: -82.4391, primaryType: "restaurant", types: ["restaurant"], tags: ["historic", "romantic", "dinner"], priceNum: null, ownedHours: null },
      { id: "miami-wrong-city", name: "Historic Coral Gables Room", postalCity: "Miami", address: "100 Miracle Mile, Miami, FL 33134", lat: 25.7498, lng: -80.2586, primaryType: "restaurant", types: ["restaurant"], tags: ["historic", "romantic", "dinner"], priceNum: 2, ownedHours: openFri },
      { id: "shellfish-house", name: "Tampa Oyster & Shellfish Hall", postalCity: "Tampa", address: "500 Water St, Tampa, FL 33602", lat: 27.9434, lng: -82.4519, primaryType: "seafood_restaurant", types: ["seafood_restaurant", "restaurant"], tags: ["historic", "romantic", "dinner", "seafood", "oysters"], priceNum: 2, ownedHours: openFri },
    ];
    const allergyTurn = chatConstraints(null, [], "I am allergic to shellfish");
    const part = searchTruth.partitionCandidatesByConstraints(tampaCandidates, parsed, {
      refusedCheck: (c) => isRefusedPlace(c, allergyTurn.refused),
    });
    ok(part.relaxed === false && part.eligible.map((c) => c.id).join(",") === "columbia-tampa", "S05 partition: only verified historic romantic <=$100 Friday Tampa non-shellfish spot is eligible");
    ok(part.needsConfirmation.length === 1 && part.needsConfirmation[0].id === "unverified-spot" && part.needsConfirmation[0].confirmationReasons.includes("price_unverified") && part.needsConfirmation[0].confirmationReasons.includes("hours_unverified"), "S05 partition: missing price & hours separated into needsConfirmation");
    ok(part.rejected.some((r) => r.id === "ultra-pricey" && r.reasons.includes("over_budget")) && part.rejected.some((r) => r.id === "closed-fri" && r.reasons.includes("closed_on_requested_day")) && part.rejected.some((r) => r.id === "miami-wrong-city" && r.reasons.includes("wrong_city")) && part.rejected.some((r) => r.id === "shellfish-house" && r.reasons.includes("refused_or_allergen")), "S05 partition: hard-rejects over_budget, closed_on_requested_day, wrong_city, and #3882 shellfish allergy");

    const tampaRes = await searchResultCards({
      query: q,
      places: [
        { ...tampaCandidates[0], place_id: tampaCandidates[0].id, rating: 4.6, reviews: 1200, postal_city: "Tampa" },
        { ...tampaCandidates[1], place_id: tampaCandidates[1].id, rating: 4.9, reviews: 2000, postal_city: "Tampa", priceLevel: "PRICE_LEVEL_VERY_EXPENSIVE" },
        { ...tampaCandidates[2], place_id: tampaCandidates[2].id, rating: 4.8, reviews: 800, postal_city: "Tampa" },
      ],
      events: [],
      guides: [],
      today: "2026-12-30",
    });
    ok(tampaRes.cards.some((c) => c.id === "columbia-tampa") && !tampaRes.cards.some((c) => c.id === "ultra-pricey" || c.id === "closed-fri"), "S05 searchResultCards: compound dinner returns verified Columbia and excludes $$$$/Friday-closed");

    const emptyRec = searchTruth.searchRecoveryState({ status: "empty" }, "zzzxqnotaplace123");
    const errRec = searchTruth.searchRecoveryState({ status: "unavailable" }, "coffee in Orlando");
    ok(emptyRec.showRetry === false && emptyRec.suppressBelowFoldTours === true && errRec.showRetry === true && errRec.suppressBelowFoldTours === false, "S05 recovery: separates deterministic empty from transient unavailable");
  }
}

// ── 3. U03: SiteQuickNav 5-Pill (with #3947 Ask Wayfind) & 6-Pill Fit ────────
{
  const routerStub = path.join(ROOT, ".u03-recut-router-" + process.pid + ".mjs");
  writeFileSync(routerStub, 'export const usePathname = () => "/guides/trending-in-florida-this-week-nov-16-2026";\n');
  process.on("exit", () => { try { rmSync(routerStub, { force: true }); } catch {} });
  const { default: SiteQuickNav } = await loadComponent(path.join(ROOT, "app/components/SiteQuickNav.js"), ROOT, {
    onGraph(graph) {
      for (const output of graph.values()) {
        const bytes = readFileSync(output, "utf8");
        if (bytes.includes('from "next/navigation"')) {
          writeFileSync(output, bytes.replaceAll('from "next/navigation"', "from " + JSON.stringify(routerStub)));
        }
      }
    },
  });

  // On Dec 31: 5 links (incl. #3959 festivals) + 1 Ask Wayfind button = 6 pills.
  // On Dec 18: 6 links (incl. Christmas + #3959 festivals) + 1 Ask Wayfind = 7 pills.
  const html5 = renderToStaticMarkup(React.createElement(SiteQuickNav, { items: quickNavItems("2026-12-31"), always: true }));
  const html6 = renderToStaticMarkup(React.createElement(SiteQuickNav, { items: quickNavItems("2026-12-18"), always: true }));
  ok(html5.includes("wf-qnav-ask") && html5.includes("Festivals") && html5.includes("Spring Break"), "U03 SSR: renders #3947 Ask Wayfind button alongside #3959 Festivals and holiday pills");

  let chromium = null;
  try { ({ chromium } = await import("playwright")); } catch { try { ({ chromium } = await import("@playwright/test")); } catch {} }
  let options = null;
  if (chromium) {
    try { if (existsSync(chromium.executablePath())) options = {}; } catch {}
    if (!options && existsSync("/opt/pw-browsers/chromium-1194/chrome-linux/chrome")) options = { executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", args: ["--no-sandbox"] };
    if (!options && process.platform === "darwin") options = {};
  }
  // The GitHub guards workflow installs Chromium, so there a missing browser fails. Vercel's production build has none and
  // runs this same file: requiring one there stopped every production deploy (dpl_fc6WxkDc, 2026-12-31).
  if (!options && process.env.GITHUB_ACTIONS !== "true" && !process.argv.includes("--require-browser")) {
    console.log("test-s04-s05-u03-reliability: U03 geometry NOT VERIFIED — Chromium unavailable; the GitHub check must run it");
  } else {
    ok(Boolean(options), "U03: Playwright Chromium available for 360/390/430 verification");
  }
  if (options) {
    const dir = mkdtempSync(path.join(ROOT, ".wf-u03-recut-"));
    const fontUrl = (f) => "file://" + path.join(ROOT, "scripts/fixtures/fonts", f);
    const faces = [[400, "Inter-Regular-ascii.woff"], [600, "Inter-SemiBold-ascii.woff"], [800, "Inter-ExtraBold-ascii.woff"]]
      .map(([w, f]) => `@font-face{font-family:WfFixtureInter;font-weight:${w === 800 ? "700 900" : w === 600 ? "500 699" : "100 499"};src:url("${fontUrl(f)}") format("woff")}`).join("");
    const browser = await chromium.launch(options);
    try {
      for (const [label, markup, expectedPills] of [["dec31-6pills-with-ask", html5, 6], ["dec18-7pills-with-ask", html6, 7]]) {
        const file = path.join(dir, `${label}.html`);
        writeFileSync(file, `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${faces}*{box-sizing:border-box}body{margin:0;background:#070B16;color:#fff;font-family:WfFixtureInter,sans-serif}button{font-family:inherit}</style><body>${markup}<main style="padding:16px">Page body</main></body>`);
        for (const width of [360, 390, 430]) {
          const ctx = await browser.newContext({ viewport: { width, height: 844 } });
          const page = await ctx.newPage();
          await page.goto("file://" + file);
          await page.evaluate(() => document.fonts.ready);
          const m = await page.evaluate(() => {
            const row = document.querySelector(".wf-qnav-row");
            const pills = [...document.querySelectorAll(".wf-qnav a, .wf-qnav button.wf-qnav-ask")].map((el) => {
              const r = el.getBoundingClientRect();
              return { text: el.textContent.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height, clipped: el.scrollWidth > el.clientWidth + 1 };
            });
            let overlap = false;
            for (let i = 0; i < pills.length; i++) {
              for (let j = i + 1; j < pills.length; j++) {
                const a = pills[i], b = pills[j];
                if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) overlap = true;
              }
            }
            return {
              innerWidth: window.innerWidth,
              docScrollWidth: document.documentElement.scrollWidth,
              rowScrollWidth: row ? row.scrollWidth : 0,
              rowClientWidth: row ? row.clientWidth : 0,
              pills,
              overlap,
            };
          });
          await ctx.close();
          ok(m.pills.length === expectedPills, `U03 ${label} @${width}px: rendered all ${expectedPills} pills incl. Ask Wayfind`);
          ok(m.docScrollWidth <= m.innerWidth, `U03 ${label} @${width}px: zero horizontal page overflow (${m.docScrollWidth} <= ${m.innerWidth})`);
          ok(m.rowScrollWidth <= m.rowClientWidth + 1, `U03 ${label} @${width}px: row does not clip/hide pills (${m.rowScrollWidth} <= ${m.rowClientWidth})`);
          ok(!m.overlap, `U03 ${label} @${width}px: zero overlapping pills`);
          for (const pill of m.pills) {
            ok(pill.left >= -0.5 && pill.right <= width + 0.5, `U03 ${label} @${width}px: "${pill.text}" inside viewport [${pill.left.toFixed(1)}, ${pill.right.toFixed(1)}]`);
            ok(pill.height >= 43.5, `U03 ${label} @${width}px: "${pill.text}" keeps 44px height (${pill.height.toFixed(1)}px)`);
            ok(!pill.clipped, `U03 ${label} @${width}px: "${pill.text}" text unclipped`);
          }
        }
      }
    } finally {
      await browser.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

if (failures.length) {
  console.error(`test-s04-s05-u03-reliability: FAIL (${failures.length} of ${pass} failed)`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-s04-s05-u03-reliability: OK (${pass} assertions)`);
