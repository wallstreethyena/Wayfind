#!/usr/bin/env node
// scripts/check-house-card.mjs — ONE place-card chrome, locked.
//
// Owner (2026-08-25), two live screenshots from gowayfind.com (Parrish):
//   REJECT — compact row: 96×96 thumb, yellow rank circle next to the title,
//            gold "BEST FOOD PICK" trophy chip.
//   REQUIRE — Tonight's Move / DaypartRail house card: tall media column,
//            rank ON the photo, orange category eyebrow, dark
//            "TOP {CATEGORY} PICK" chip with the rank number in a circle.
//
// Owner (2026-08-26), live Parrish / Family → Rainy day: the green WAYFIND
// score chip in the title row crowded the name and the TOP {CATEGORY} PICK
// chip and overlapped the photo/heading edge. Then owner (2026-08-26, live,
// verbatim): "the score goes in the top right hand corner of the card, not
// in front of the image." REQUIRE — v8.62: score overlay is a direct child
// of the CARD (rendered BEFORE .wf-place-card-layout, anchored top-right by
// css.js), never a child of the media, never in the title row. Rank stays
// on the photo. A title-row or on-photo score fails the build.
//
// This is not documentation. It CALLS the award helper and RENDERS
// IconicPlaceCard (jsxLoad), then scans every place-card renderer for the
// rejected chrome. A second card system, a BEST … PICK label, a yellow
// rank-next-to-title compact row, or a title-row score fails the build.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { topPickAward, isForbiddenBestPick } from "../lib/topPickAward.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("check-house-card: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const read = (rel) => {
  try { return readFileSync(path.join(ROOT, rel), "utf8"); }
  catch (e) { fail(rel + " is missing — this lock is anchored to a file that no longer exists"); return ""; }
};
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

// ── 1. CALL the helper. A regex over the source is not the award. ──────────
const food1 = topPickAward({ category: "Food", rank: 1 });
ok(food1 && food1.label === "Top Food pick" && food1.icon === "1",
  "rank 1 is TOP FOOD PICK with a rank number, never BEST / trophy (got " + JSON.stringify(food1) + ")");
ok(!isForbiddenBestPick(food1.label), "the helper itself must not emit BEST … PICK");
const act2 = topPickAward({ category: "Activities", rank: 2 });
ok(act2 && act2.label === "Top Activities pick" && act2.icon === "2",
  "rank 2 is TOP ACTIVITIES PICK + 2");
const night3 = topPickAward({ category: "Nightlife", rank: 3 });
ok(night3 && night3.label === "Top Nightlife pick" && night3.icon === "3",
  "rank 3 is TOP NIGHTLIFE PICK + 3");
ok(topPickAward({ category: "Food", rank: 4 }) === null, "rank 4+ carries no pick chip");
ok(topPickAward({ category: "Local pick", rank: 1 }).label === "Top Local pick",
  "a category that already ends in pick does not become 'top local pick pick'");
const curator = topPickAward({ category: "Food", rank: 1, curator: true });
ok(curator && curator.label === "Wayfind curator's pick" && curator.icon === "✦",
  "an owner pick still uses the single curator credential, not BEST FOOD PICK");

// ── 2. RENDER the house card. Rank 1 must say TOP, never BEST, never 🏆. ───
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const { loadComponent } = await import("./lib/jsxLoad.mjs");
const Iconic = (await loadComponent(path.join(ROOT, "app/components/IconicPlaceCard.js"), ROOT)).default;
const html = renderToStaticMarkup(React.createElement(Iconic, {
  place: {
    id: "house-card-fixture",
    name: "Society Wine Bar",
    rating: 4.7, reviews: 412, priceLevel: "PRICE_LEVEL_MODERATE",
    types: ["wine_bar", "restaurant"],
    primaryType: "wine_bar",
    distMi: 4.2,
    governed_score: 94,
  },
  rank: 1,
  href: "/p/house-card-fixture",
}));
ok(html.includes("wf-place-card"), "positive control: IconicPlaceCard rendered the house class");
ok(/top food pick/i.test(html) || /top nightlife pick/i.test(html),
  "rank-1 house card emits TOP {CATEGORY} PICK (got excerpt: " + html.replace(/\s+/g, " ").slice(html.toLowerCase().indexOf("pick") - 40, html.toLowerCase().indexOf("pick") + 20) + ")");
ok(!/best\s+\w+\s+pick/i.test(html), "rank-1 house card must not emit BEST … PICK");
ok(!html.includes("🏆"), "rank-1 house card must not emit a trophy glyph");
ok(html.includes("wf-place-card-rank") && html.includes(">1<"),
  "rank lives in wf-place-card-rank (on the photo), not a yellow circle next to the title");
ok(html.includes("wf-place-card-media"),
  "positive control: house card wraps the photo in wf-place-card-media");
ok(html.includes("wf-place-card-score") && html.includes("wayfind-score-badge"),
  "positive control: house card rendered the Wayfind score overlay");
{
  // Nearest preceding host class. Score/rank AFTER the title-row marker means
  // they leaked into the content column — the Parrish screenshot. Score/rank
  // AFTER media and BEFORE title-row means they are children of the photo.
  const hostOf = (needle) => {
    const i = html.indexOf(needle);
    if (i < 0) return "absent";
    const before = html.slice(0, i);
    const layout = before.lastIndexOf("wf-place-card-layout");
    const media = before.lastIndexOf("wf-place-card-media");
    const title = before.lastIndexOf("wf-place-card-title-row");
    if (layout < 0 && media < 0 && title < 0) return "card";
    if (media > title && media > layout) return "media";
    if (title > media && title > layout) return "title-row";
    return "layout";
  };
  // v8.62 (owner): the score is a child of the CARD — it renders BEFORE the
  // layout wrapper opens, so nothing (media, title-row, layout) precedes it.
  ok(hostOf("wf-place-card-score") === "card",
    "score overlay is a child of the CARD (top-right corner), not of the media or the title row (got host=" + hostOf("wf-place-card-score") + ")");
  ok(hostOf("wf-place-card-rank") === "media",
    "rank overlay is a child of the media, not the title row (got host=" + hostOf("wf-place-card-rank") + ")");
  const titleOpen = html.indexOf("wf-place-card-title-row");
  ok(titleOpen >= 0, "positive control: title-row still exists so the absence check is not vacuous");
  const titleSlice = html.slice(titleOpen, html.indexOf("wf-place-card-meta", titleOpen));
  ok(titleSlice.length > 40, "positive control: title-row slice is real content");
  ok(!titleSlice.includes("wf-place-card-score") && !titleSlice.includes("wayfind-score-badge"),
    "title-row must not contain the score badge — that is the crowded-name bug");
  ok(!titleSlice.includes("wf-place-card-rank"),
    "title-row must not contain the rank — rank is on the photo");
}

// ── 3. Every place-card renderer uses the helper — no local BEST composer. ─
const AWARD_SITES = [
  "app/home.js",
  "app/components/IconicPlaceCard.js",
  "app/components/BestNearby.js",
  "app/components/IntentRail.js",
  "app/components/ExplodingNearby.js",
  "app/components/ThingsToDoList.js",
];
for (const f of AWARD_SITES) {
  const raw = strip(read(f));
  // home.js also holds the ?exp= Best-of tile (a collection, not a card chip).
  // Scan the PlaceCard body there so a collection icon cannot launder a fail.
  const src = f === "app/home.js"
    ? raw.slice(raw.indexOf("function PlaceCard("), raw.indexOf("function PlaceCard(") + 9000)
    : raw;
  ok(src.includes("topPickAward"), f + " must compose the pick chip through lib/topPickAward.js");
  ok(!/\bBest \s*\+|\"Best \"|'Best '/.test(src), f + " must not compose a Best … pick label");
  ok(!/icon:\s*i\s*===\s*0\s*\?\s*[\"']🏆/.test(src) && !/award=\{[^}]*🏆/.test(src) && !/icon:\s*[\"']🏆[\"']/.test(src),
    f + " must not pass a trophy as the pick-chip icon");
}

// ── 4. Home browse / TTD must not re-grow Image-1 compact chrome. ──────────
{
  const home = strip(read("app/home.js"));
  const start = home.indexOf("function PlaceCard(");
  ok(start >= 0, "positive control: PlaceCard is still declared in app/home.js");
  const body = home.slice(start, start + 9000);
  ok(body.length > 2000, "PlaceCard body parsed (slice would be vacuous otherwise)");
  ok(!/width:\s*96,\s*height:\s*[\"']auto[\"'],\s*minHeight:\s*96/.test(body),
    "home PlaceCard must not force a 96×96 compact thumb — that is Image-1");
  ok(!/function medal\(/.test(home),
    "home.js medal() (yellow/gold rank circle next to the title) stays deleted");
  ok(/className=\"wf-place-card-media\"/.test(body) || /className=\{[\"']wf-place-card-media[\"']\}/.test(body),
    "home PlaceCard media uses wf-place-card-media so house CSS sizes the tall column");
  ok(/topPickAward\(\{\s*category:\s*pcat,\s*rank:\s*cardRank\s*\}\)/.test(body),
    "home PlaceCard award is TOP {section} PICK, not cuisine-BEST");
}

// ── 4b. Every house-card renderer: score is on the CARD, never the title, ──
//        never the media (v8.62, owner: "top right hand corner of the card,
//        not in front of the image").
{
  const HOUSE = [
    "app/components/IconicPlaceCard.js",
    "app/components/RailCard.js",
    "app/components/ThingsToDoList.js",
    "app/home.js",
  ];
  for (const f of HOUSE) {
    const raw = strip(read(f));
    const src = f === "app/home.js"
      ? raw.slice(raw.indexOf("function PlaceCard("), raw.indexOf("function PlaceCard(") + 9000)
      : raw;
    ok(src.length > 400, "positive control: " + f + " body parsed");
    const rows = [...src.matchAll(/className=["']wf-place-card-title-row["'][\s\S]{0,700}/g)];
    ok(rows.length >= 1, "positive control: " + f + " still has a title-row (got " + rows.length + ")");
    for (const m of rows) {
      ok(!/wf-place-card-score/.test(m[0]), f + " title-row must not hold wf-place-card-score");
      ok(!/WayfindScoreBadge/.test(m[0]), f + " title-row must not render WayfindScoreBadge");
      ok(!/wf-place-card-rank/.test(m[0]), f + " title-row must not hold the rank overlay");
    }
    // v8.62 — the score node renders BEFORE the layout wrapper opens (a
    // direct child of .wf-place-card), so in source order the score class
    // appears ahead of wf-place-card-layout. Inside the media block it must
    // NOT appear at all — that was #965's on-photo placement.
    ok(/wf-place-card-score[\s\S]{0,1200}wf-place-card-layout/.test(src),
      f + " score overlay must be a direct child of the card, rendered before wf-place-card-layout");
    const mediaBlock = (src.match(/wf-place-card-media[\s\S]{0,900}/) || [""])[0];
    ok(!/wf-place-card-score/.test(mediaBlock),
      f + " score overlay must NOT live inside wf-place-card-media (owner: not in front of the image)");
    if (f === "app/components/IconicPlaceCard.js") {
      // RENDERED, not proximity: on main the media block already used 892 of
      // this regex's 900-char window, so any honest addition inside it (the
      // evergreen no-photo tile, 2026-10-01) overflowed a heuristic while the
      // DOM stayed correct. Render the real card in every media shape and
      // assert the rank node sits INSIDE the media element.
      const { renderToStaticMarkup } = await import("react-dom/server");
      const React = (await import("react")).default;
      const inMedia = (html) => {
        const start = html.indexOf('<div class="wf-place-card-media"');
        if (start < 0) return false;
        let depth = 0, i = start;
        const re = /<div\b|<\/div>/g; re.lastIndex = start;
        for (let m; (m = re.exec(html));) { depth += m[0] === "</div>" ? -1 : 1; if (depth === 0) { i = m.index; break; } }
        return html.slice(start, i).includes('class="wf-place-card-rank"');
      };
      for (const [label, place] of [
        ["with a photo", { id: "ChIJHouseCardRank000000000x", name: "Rank Probe", photo: "/api/photo?place=ChIJHouseCardRank000000000x&g=2&w=640" }],
        ["monogram", { name: "Rank Probe" }],
        ["evergreen no-photo tile", { name: "Rank Probe", photoNoSpend: true }],
      ]) {
        const html = renderToStaticMarkup(React.createElement(Iconic, { place: { rating: 4.6, reviews: 900, ...place }, rank: 3 }));
        ok(inMedia(html), f + " rank overlay must be a child of wf-place-card-media (RENDERED, " + label + ")");
      }
    } else {
      // Rendered, not a character window: the old {0,900} window pushed the tag
      // ahead of the photo (#3621), where it was stretched over the picture.
      const Rail = (await loadComponent(new URL("../app/components/RailCard.js", import.meta.url).pathname, new URL("..", import.meta.url).pathname)).default;
      for (const photo of ["/api/photo?place=x&g=2&w=640", null]) {
        const html = renderToStaticMarkup(React.createElement(Rail, { title: "Rank Probe", photo, href: "/p/x", rank: 3 }));
        const at = html.indexOf('class="wf-place-card-rank"');
        ok(at > html.indexOf("wf-place-card-media") && at < html.indexOf("wf-place-card-content") && html.includes("wf-place-card-media"),
          f + " rank overlay must be a child of wf-place-card-media (RENDERED, " + (photo ? "with a photo" : "monogram") + ")");
      }
    }
  }
}
{
  const ttd = strip(read("app/components/ThingsToDoList.js"));
  ok(/<IconicPlaceCard[\s/>]/.test(ttd), "ThingsToDoList place rows render IconicPlaceCard — not a second compact row");
  ok(!/medalColor/.test(ttd), "ThingsToDoList must not restore the yellow medal rank ring");
  ok(!/width:\s*96,\s*alignSelf:\s*[\"']stretch[\"'],\s*minHeight:\s*96/.test(ttd),
    "ThingsToDoList must not restore the 96×96 compact photo column");
}

// ── 5. CSS: the pick chip is dark gray. Gold trophy rank-1 is the reject. ──
{
  const css = read("app/components/css.js");
  const award = (css.match(/\.wf-place-card-award\{[^}]*\}/) || [""])[0];
  ok(award.length > 40, "positive control: .wf-place-card-award rule exists");
  ok(/#E2E8F0|#334155|rgba\(51,\s*65,\s*85/.test(award),
    "the pick chip default is dark gray, not gold");
  ok(!/#F4D477|#FFE39A|#D9A52E/.test(award),
    "the pick chip default must not be the gold BEST FOOD PICK treatment");
  const rank1 = (css.match(/\.wf-place-card-award\.is-rank-1[^{]*\{[^}]*\}/) || [""])[0];
  ok(rank1.length > 10, "positive control: .is-rank-1 still exists (unified dark, not deleted)");
  ok(!/#FFE39A|#F4D477|#D79A18/.test(rank1),
    ".is-rank-1 must not restore the gold trophy chip");
  ok(!/\.wf-place-card-award-icon:after\{/.test(css),
    "the trophy-ribbon :after on the pick icon stays deleted");
  ok(/\.wf-place-card-layout>\.wf-place-card-media/.test(css),
    "house CSS sizes FallbackImg via .wf-place-card-media (the home-browse wrap)");
  const scoreRule = (css.match(/\.wf-place-card-score\{[^}]*\}/) || [""])[0];
  ok(scoreRule.length > 20, "positive control: .wf-place-card-score rule exists");
  ok(/position:\s*absolute/.test(scoreRule),
    "the score chip is absolutely positioned on the media, not in-flow in the title row");
  ok(!/calc\(10px\s*-\s*var\(--wf-place-card-media\)\)/.test(css),
    "rank no longer uses the title-row left-offset hack — it is a media child");
}

// ── 6. RENDER ThingsToDoList. #952 left FOCUS unbound; source greps missed it. ─
{
  const TTD = (await loadComponent(path.join(ROOT, "app/components/ThingsToDoList.js"), ROOT)).default;
  let html = "";
  let err = null;
  try {
    html = renderToStaticMarkup(React.createElement(TTD, {
      center: { lat: 27.597, lng: -82.345 },
      city: "Parrish",
    }));
  } catch (e) { err = e; }
  ok(!err, "ThingsToDoList renders without throwing — " + (err ? err.constructor.name + ": " + err.message : "ok"));
  ok(!(err && err instanceof ReferenceError),
    "ThingsToDoList must not throw ReferenceError (FOCUS / C unbound is the 2026-08-25 live crash)");
  ok(html.includes("wf-sk") || html.includes("wf-place-card") || html.includes("right now"),
    "positive control: ThingsToDoList produced markup (got " + html.slice(0, 80) + ")");
}

// ── 7. Missing venue photos have an explicit image-free state. ─
{
  const kids = renderToStaticMarkup(React.createElement(Iconic, {
    place: { id: "kids-empire", name: "Kids Empire Bradenton", types: ["playground"], city: "Parrish" },
    rank: 1,
    href: "/p/kids-empire",
  }));
  const escape = renderToStaticMarkup(React.createElement(Iconic, {
    place: { id: "intense-escape", name: "Intense Escape", types: ["tourist_attraction"], city: "Parrish" },
    rank: 2,
    href: "/p/intense-escape",
  }));
  ok([kids, escape].every((markup) => markup.includes('class="wf-place-card-monogram wf-place-photo-unavailable"') && markup.includes(">Photo unavailable<")),
    "uncategorized attractions disclose the unavailable photo");
  ok([kids, escape].every((markup) => !/<img\b|data-card-photo-request|\/api\/market-photo/.test(markup)),
    "uncategorized attractions render without a substitute image or a market photo lookup");
  const ownA = renderToStaticMarkup(React.createElement(Iconic, {
    place: { id: "a", name: "Place A", photoRef: "places/ChIJN1t_tDeuEmsRUsoyG83frY4/photos/BBB", types: ["museum"] },
    rank: 1,
    href: "/p/a",
  }));
  const ownB = renderToStaticMarkup(React.createElement(Iconic, {
    place: { id: "b", name: "Place B", photoRef: "places/ChIJ3SpvbYPhwogRS17En4FSzVI/photos/DDD", types: ["museum"] },
    rank: 2,
    href: "/p/b",
  }));
  ok(ownA.includes("place=ChIJN1t_tDeuEmsRUsoyG83frY4") && ownB.includes("place=ChIJ3SpvbYPhwogRS17En4FSzVI"),
    "each house card with a photoRef uses that place's own /api/photo URL");
  ok(!ownA.includes("place=ChIJ3SpvbYPhwogRS17En4FSzVI") && !ownB.includes("place=ChIJN1t_tDeuEmsRUsoyG83frY4"),
    "one place's photoRef must not appear on the other card");
  ok([ownA, ownB].every((markup) => /data-card-photo-request=/.test(markup) && !markup.includes("wf-place-photo-unavailable")),
    "pending venue requests wait for an exact result before declaring the photo unavailable");
  const iconic = strip(read("app/components/IconicPlaceCard.js"));
  const homePc = (() => {
    const raw = strip(read("app/home.js"));
    const start = raw.indexOf("function PlaceCard(");
    return start >= 0 ? raw.slice(start, start + 12000) : "";
  })();
  ok(!/useMarketPhotoFallback|marketPhotoQuery/.test(iconic),
    "IconicPlaceCard must not fetch a shared category+city stock photo");
  ok(!/cardMarketFallback|useMarketPhotoFallback|marketPhotoQuery/.test(homePc),
    "home PlaceCard must not fetch a shared category+city stock photo");
}

console.log(`check-house-card: OK — ${pass} assertions (TOP {CATEGORY} PICK only; score on the card corner, rank on the photo; no Image-1 compact row; no gold BEST chip; no unbound FOCUS; no city stock photo API)`);
