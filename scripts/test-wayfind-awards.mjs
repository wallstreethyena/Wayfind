#!/usr/bin/env node
// scripts/test-wayfind-awards.mjs — the Best Breakfast 2026 and Best Cafés 2026
// winners wear their earned award on every place card, and NOTHING else does.
// Owner (2026-10-20): "add the badge to the winners of the cafe same way we did
// for the breakfast".
//
// Owner (2026-10-03): "add the badge to the place card for the breakfast places
// that won the 2026 breakfast award and make sure there is an editorial for the
// winners". This RENDERS the shared house cards (IconicPlaceCard, RailCard) via
// jsxLoad and CALLS lib/wayfindAwards.js; it does not grep for strings.
//
// Locks:
//   1. every registered winner resolves to an award, and a non-winner (including
//      ANOTHER LOCATION of a winning chain) resolves to null
//   2. IconicPlaceCard + RailCard render the award band for a winner, ahead of
//      the live rank chip, and render the normal TOP … PICK chip for a non-winner
//   3. every winner holds an Atlas editorial card (data/atlas/editorial-cards.json)
//   4. home.js PlaceCard + Detail sheet both route through wayfindAwardFor
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AWARDS, wayfindAwardFor, wayfindAwardsFor, awardedPlaceIds } from "../lib/wayfindAwards.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-wayfind-awards: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

// ── 1. The registry, CALLED ────────────────────────────────────────────────
const ids = awardedPlaceIds();
ok(ids.length === 54, "Best Breakfast 2026 + Best Cafés 2026 + Best Experiences 2026 + Best of 2026 food have 6 + 6 + 12 + 30 winning locations (got " + ids.length + ")");
// Best of 2026 food categories (owner, 2026-12-16): one #1 per area in five
// categories, each its own award so the card label stays short.
{
  const FOOD = { "best-mexican-2026": 4, "best-seafood-2026": 9, "best-sushi-2026": 5, "best-pizza-2026": 7, "best-steakhouse-2026": 5 };
  const food = AWARDS.filter((a) => a.series === "best-food-2026");
  ok(food.length === 5 && food.every((a) => a.year === 2026 && FOOD[a.id] === a.winners.length), "Best of 2026 food is 5 city awards with 4 + 9 + 5 + 7 + 5 winners");
  ok(wayfindAwardFor("ChIJ0UoZeFBv54gRiK9-iP-sux8").label === "Mexican 2026 · Orlando area" && wayfindAwardFor("ChIJ0UoZeFBv54gRiK9-iP-sux8").detail === "#1 near Orlando",
    "Las Carretas (Winter Park mailing address) is #1 NEAR Orlando, never placed in it");
  ok(wayfindAwardFor("ChIJ_dOgv38Rw4gRlg8RRjPMuV8").label === "Seafood 2026 · AMI" && wayfindAwardFor("ChIJ_dOgv38Rw4gRlg8RRjPMuV8").detail === "#1 in Anna Maria Island",
    "Kiwi Style Fish and Chips (Holmes Beach, on the island) is #1 in Anna Maria Island");
  ok(wayfindAwardFor("ChIJy_kXMwA5w4gRrR3QiupGkCA").label === "Steakhouse 2026 · LWR area", "Fleming's UTC label fits the band (LWR area)");
  ok(wayfindAwardFor("ChIJ_XlVmaB_54gRwZxANo6sBMg").label === "Sushi 2026 · Orlando", "Kingdom Sushi wears Sushi 2026 · Orlando");
  // Set aside on the open / really-that-kind check, and the hibachi rule: no award.
  for (const [pid, why] of [
    ["ChIJjRM6Mu3jwogRkb__hwC5jpE", "Pulpo Kitchen (Latin small plates lounge, not a seafood house)"],
    ["ChIJr4KF4PdBw4gRKbDkKXPXZDg", "PigFish @ Calusa (brewery kitchen, half burgers)"],
    ["ChIJtbpSAuZx54gRwmZZTHX15Hk", "Kobé Japanese Steakhouse (hibachi, not a steakhouse)"],
    ["ChIJw_fDiUW12YgRcL8rV7CpygY", "Don Sombrero (Mexican #2 in Miami, tied score, fewer reviews)"],
  ]) ok(wayfindAwardFor(pid) === null, why + " wears no award");
}
ok(AWARDS.slice(0, 2).map((a) => a.id).join() === "best-breakfast-2026,best-cafes-2026", "the two city series awards are registered first");
ok(AWARDS.slice(0, 2).every((a) => a.winners.length === 6), "each city series award has its 6 winning locations");
// Best Experiences 2026 (owner, 2026-11-13): one statewide #1 per Things to do
// category, each its own award so the card label stays short.
{
  const EXP = {
    "theme-park": ["ChIJ9RHZGx6H3YgRnWVYIWsHNPM", "Theme Park"],
    "water-park": ["ChIJ-cylLpl_3YgRLc_XNEh9I2I", "Water Park"],
    zoo: ["ChIJb3VDF7rW3ogRTKctGjuXzJM", "Zoo"],
    aquarium: ["ChIJbW0DuCra0IgRW-jZTHa3lqs", "Aquarium"],
    museum: ["ChIJ0wVCGeHW54gRNAxvOilMJYY", "Museum"],
    "boat-tour": ["ChIJoyuEA-3jwogR25UxMPCIDt0", "Boat Tour"],
    "kayak-tour": ["ChIJk04qcKEdw4gRHykY4WhCYBI", "Kayak Tour"],
    "escape-room": ["ChIJOeE5xFR-54gR0waxD2npG4M", "Escape Room"],
    "live-show": ["ChIJRdxzRk1-54gRvzuwSgYoDV0", "Live Show"],
    garden: ["ChIJmToCpQ4J3YgRof6hhxcoTIM", "Garden"],
    "state-park": ["ChIJyYEUav8P54gRatuv_zQzm20", "State Park"],
    spa: ["ChIJR7zm99uH3YgRuoA9hVzLTos", "Spa"],
  };
  const exp = AWARDS.filter((a) => a.id.startsWith("best-experiences-2026-"));
  ok(exp.length === 12 && exp.every((a) => a.winners.length === 1 && a.year === 2026), "Best Experiences 2026 is 12 one winner category awards");
  for (const [slug, [pid, name]] of Object.entries(EXP)) {
    const a = wayfindAwardFor(pid);
    ok(a && a.id === "best-experiences-2026-" + slug && a.name === name, name + " 2026 is worn by its winner");
    ok(a && a.label === name + " 2026 · Florida" && a.label.length <= 34, name + ": short statewide label (" + (a && a.label) + ")");
    ok(a && a.detail === "#1 in Florida", name + ": detail reads #1 in Florida");
  }
  // Runners up and in park attractions wear nothing (the award is the #1 only).
  for (const [pid, why] of [
    ["ChIJM3CugoKA3YgRV1x2KktePi0", "Discovery Cove (theme park #2)"],
    ["ChIJ0Q0aNe5-3YgRcLCOHwV45FQ", "Blizzard Beach (water park #2)"],
    ["ChIJQ_3WRVN-54gR2mMdWDLIJ2s", "Lockbusters (escape room #2, tied score)"],
    ["ChIJQ8ISEdq32YgRKUoI40z8SH8", "The Escape Game Miami (same chain, not the winning location)"],
    ["ChIJDVTeduAh6IgRbe2K7oiOEkg", "Get Up And Go Kayaking Weeki Wachee (same company, not the winning location)"],
  ]) ok(wayfindAwardFor(pid) === null, why + " wears no award");
}
ok(new Set(ids).size === ids.length, "no place wins twice");
for (const award of AWARDS) {
  for (const w of award.winners) {
    ok(/^ChIJ[\w-]{10,}$/.test(w.placeId), w.name + " is keyed by a real Google place_id");
    for (const shape of [w.placeId, { id: w.placeId }, { place_id: w.placeId }, { placeId: w.placeId }]) {
      const a = wayfindAwardFor(shape);
      ok(a && a.wayfindAward && a.tone === "wayfind-award", w.name + " resolves from " + JSON.stringify(shape).slice(0, 40));
    }
    const a = wayfindAwardFor(w.placeId);
    ok(a.label.startsWith(award.title + " · "), w.name + " label names the dated award: " + a.label);
    ok(a.label.length <= 34, w.name + " label fits the 390px band (" + a.label.length + " chars)");
    ok(!/[–—]/.test(a.label + a.detail), w.name + " copy carries no dashes");
    ok(!/\bbest\b.+\bpick\b/i.test(a.label), "an earned award never reads as the banned BEST … PICK chip");
  }
}
// Negative controls: the La Croisette area answer must never say "in AMI".
ok(wayfindAwardFor("ChIJFfdjBlz9wogR6wSfGKbqL0k").detail === "#1 near Anna Maria Island",
  "La Croisette (St. Pete Beach) is #1 NEAR Anna Maria Island, never placed in it");
// Another Keke's location (University Pkwy) and another Bistro Café (downtown) did NOT win.
ok(wayfindAwardFor("ChIJfeY1tNk4w4gRNX1FjX6p6xo") === null, "a non-winning Keke's location wears no award");
ok(wayfindAwardFor({ id: "ChIJISrRpNC32YgRBTY3l4DVuCk" }) === null, "the downtown Bistro Café (not the winner) wears no award");
// Best Cafés 2026: area answers say "near", never "in"; Tealicious is Tampa Bay, not Tampa.
ok(wayfindAwardFor("ChIJ1U_vFp0Xw4gRGKl6mJGJ9UI").detail === "#1 near Anna Maria Island",
  "Joy Coffee (Bradenton) is #1 NEAR Anna Maria Island, never placed in it");
ok(wayfindAwardFor("ChIJA-QkamE7w4gRfdzcxEHyPls").detail === "#1 near Parrish",
  "ATRIA Cafe (Lakewood Ranch) is #1 NEAR Parrish, never placed in it");
ok(wayfindAwardFor("ChIJY_kA8nfjwogR1AhPPGA2k7o").label === "Cafés 2026 · Tampa Bay",
  "Tealicious Cafe (St. Petersburg) won Tampa Bay, never Tampa");
ok(wayfindAwardFor("ChIJEUEmzE1Bw4gRHHXe_oxJF7E").label === "Cafés 2026 · 5 cities",
  "Hashtag Café shows its five city sweep");
// Café Bastille won at Downtown Miami only; its other locations wear nothing.
ok(wayfindAwardFor("ChIJG2-9xp222YgRJ_Dqby74tmg").label === "Cafés 2026 · Miami", "Café Bastille Downtown Miami wears the award");
ok(wayfindAwardFor("ChIJayhIp7i12YgRW94lbHWSNas") === null, "Café Bastille Miami Beach (not the winner) wears no award");
ok(wayfindAwardFor("ChIJH9758boB2YgRrs8O7f55ATA") === null, "Café Bastille Fort Lauderdale (not the winner) wears no award");
// The St. Pete Beach cafés left out of the Anna Maria Island slide did not win.
ok(wayfindAwardFor("ChIJVzO7EWj9wogR97bcEQKnzJ4") === null && wayfindAwardFor("ChIJe5Ox97ECw4gR2fGQC-g97jc") === null,
  "Tiki Bagel and Café Soleil (St. Pete Beach) wear no award");
ok(wayfindAwardFor(null) === null && wayfindAwardFor({}) === null && wayfindAwardFor("") === null, "empty input is null");

// ── 2. RENDER the house cards ───────────────────────────────────────────────
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const { loadComponent } = await import("./lib/jsxLoad.mjs");
const Iconic = (await loadComponent(path.join(ROOT, "app/components/IconicPlaceCard.js"), ROOT)).default;
const RailCard = (await loadComponent(path.join(ROOT, "app/components/RailCard.js"), ROOT)).default;
const WIN = { id: "ChIJFfdjBlz9wogR6wSfGKbqL0k", name: "La Croisette", rating: 4.8, reviews: 6598, types: ["breakfast_restaurant", "restaurant"], primaryType: "breakfast_restaurant", governed_score: 96 };
const LOSE = { id: "ChIJfeY1tNk4w4gRNX1FjX6p6xo", name: "Keke's Breakfast Cafe", rating: 4.5, reviews: 1793, types: ["breakfast_restaurant", "restaurant"], primaryType: "breakfast_restaurant", governed_score: 90 };

const iw = renderToStaticMarkup(React.createElement(Iconic, { place: WIN, rank: 2 }));
ok(iw.includes("wf-place-card-award is-wayfind-award"), "IconicPlaceCard renders the award band for a winner");
ok(iw.includes("2026 WINNER") && iw.includes("Breakfast") && iw.includes("#1 near Anna Maria Island"), "IconicPlaceCard shows the WINNER eyebrow, award name and detail");
ok(iw.includes("is-award-winner"), "IconicPlaceCard root carries is-award-winner");
ok(/class="wf-award-listrank"[^>]*>List #<!-- -->2</.test(iw) || iw.includes(">List #2<"), "IconicPlaceCard winner moves the live rank beside the category as List #2");
ok(!/Top \w+ pick/i.test(iw), "the earned award takes the one credential slot (no second TOP … PICK chip)");
const il = renderToStaticMarkup(React.createElement(Iconic, { place: LOSE, rank: 1 }));
ok(!il.includes("is-wayfind-award") && /Top \w+ pick/i.test(il), "a non-winner keeps the normal TOP … PICK chip (positive control)");
ok(!il.includes("wf-award-listrank"), "a non-winner keeps its rank on the photo (no List # chip)");

const rw = renderToStaticMarkup(React.createElement(RailCard, {
  place: WIN, title: WIN.name, rank: 3, score: 9.6,
  award: { icon: "3", label: "Top breakfast pick", tone: 3 },
}));
ok(rw.includes("wf-place-card-award is-wayfind-award") && rw.includes("2026 WINNER") && rw.includes("Breakfast"),
  "RailCard resolves the award from the place row and overrides the caller's rank band");
ok(!rw.includes("Top breakfast pick"), "RailCard shows one credential, not two");
const rl = renderToStaticMarkup(React.createElement(RailCard, {
  place: LOSE, title: LOSE.name, rank: 3, score: 9.0,
  award: { icon: "3", label: "Top breakfast pick", tone: 3 },
}));
ok(rl.includes("Top breakfast pick") && !rl.includes("is-wayfind-award"), "RailCard keeps the caller's band for a non-winner");
// The trending shelf calls a place trending, so its proof has to be readable on a
// winner too (live 2026-12-31: Gatorland was listed as trending with only its award).
const rt = renderToStaticMarkup(React.createElement(RailCard, {
  place: WIN, title: WIN.name, rank: 1, score: 9.6,
  award: { tone: 1, icon: "📈", label: "Wikipedia reads up 32% this week", leads: true },
}));
ok(rt.includes("<span>Wikipedia reads up 32% this week</span>") && !rt.includes("is-wayfind-award") && rt.includes("wf-award-sticker"),
  "a leading line shows its text on a winner, which keeps its photo badge");

// ── 2a. A Best Cafés 2026 winner renders the café award on both cards ───────
{
  const CAFE = { id: "ChIJEUEmzE1Bw4gRHHXe_oxJF7E", name: "Hashtag Café", rating: 4.9, reviews: 968, types: ["coffee_shop", "cafe"], primaryType: "coffee_shop", governed_score: 98 };
  const ic = renderToStaticMarkup(React.createElement(Iconic, { place: CAFE, rank: 1 }));
  ok(ic.includes("is-wayfind-award") && ic.includes("2026 WINNER") && ic.includes("Cafés") && !ic.includes(">Breakfast<"),
    "IconicPlaceCard shows the Best Cafés award (not breakfast) for a café winner");
  const rc = renderToStaticMarkup(React.createElement(RailCard, { place: CAFE, title: CAFE.name, rank: 2, score: 9.8, award: { icon: "2", label: "Top café pick", tone: 2 } }));
  ok(rc.includes("is-wayfind-award") && rc.includes("Cafés") && !rc.includes("Top café pick"),
    "RailCard shows the Best Cafés award as the one credential for a café winner");
}

// ── 2b. The badge sticker + WINNER eyebrow, rendered by ALL three card renderers
const AwardsRail = (await loadComponent(path.join(ROOT, "app/components/AwardsRail.js"), ROOT)).default;
const { AwardSticker, AwardBand } = await loadComponent(path.join(ROOT, "app/components/AwardCardParts.js"), ROOT);
const hasBadge = (html) => /<svg[^>]*role="img"[^>]*>/.test(html) && />2026<\/text>/.test(html);
const rl2 = rl;
for (const [name, html] of [["IconicPlaceCard", iw], ["RailCard", rw]]) {
  ok(hasBadge(html), name + " renders the AwardBadge svg (role=img, year text 2026) for a winner");
  ok(/class="wf-award-sticker"/.test(html), name + " wraps the badge in .wf-award-sticker");
  ok(html.includes("2026 WINNER"), name + " renders the 2026 WINNER eyebrow for a winner");
}
for (const [name, html] of [["IconicPlaceCard", il], ["RailCard", rl2]]) {
  ok(!hasBadge(html) && !html.includes("WINNER") && !html.includes("wf-award-sticker") && !html.includes("is-award-winner"), name + " shows no badge, no WINNER eyebrow, no winner class for a non-winner");
}
// home.js PlaceCard is not importable standalone: render the shared parts it
// calls with the exact award object it passes (wayfindAwardFor(p)).
{
  if (!AwardSticker) fail("AwardCardParts must be importable (home.js PlaceCard renders it)");
  const award = wayfindAwardFor(WIN.id);
  const sticker = renderToStaticMarkup(React.createElement(AwardSticker, { award }));
  const band = renderToStaticMarkup(React.createElement(AwardBand, { award }));
  ok(hasBadge(sticker) && band.includes("2026 WINNER"), "AwardSticker + AwardBand (home PlaceCard parts) render the badge and eyebrow");
  ok(renderToStaticMarkup(React.createElement(AwardSticker, { award: null })) === "" && renderToStaticMarkup(React.createElement(AwardBand, { award: { rank: 1, label: "x" } })) === "",
    "the parts render nothing for a non-award or a rank chip");
}

// ── 2c. Detail "Awards & recognition" rail
{
  const railWin = renderToStaticMarkup(React.createElement(AwardsRail, { place: WIN }));
  ok(railWin.includes("Awards &amp; recognition") && railWin.includes("1 award") && !railWin.includes("2 awards"), "AwardsRail renders the header + '1 award' for a winner");
  ok((railWin.match(/role="listitem"/g) || []).length === 1, "AwardsRail renders exactly 1 tile");
  ok(hasBadge(railWin) && railWin.includes("2026 WINNER") && railWin.includes("Breakfast") && railWin.includes('tabindex="0"') && railWin.includes('aria-label="Awards"'), "AwardsRail tile has badge, eyebrow, name; the rail is focusable and labelled");
  ok(railWin.includes('aria-label="' + wayfindAwardFor(WIN.id).ariaLabel + '"'), "AwardsRail tile carries the award ariaLabel");
  ok(renderToStaticMarkup(React.createElement(AwardsRail, { place: LOSE })) === "", "AwardsRail renders NOTHING for a non-winner");
  // newest-first: the rail renders whatever order it is handed; the registry is sorted.
  const two = [{ ...wayfindAwardFor(WIN.id), id: "a-2027", year: 2027, name: "Brunch" }, wayfindAwardFor(WIN.id)];
  const html2 = renderToStaticMarkup(React.createElement(AwardsRail, { awards: two }));
  ok(html2.includes("2 awards") && html2.indexOf("2027 WINNER") < html2.indexOf("2026 WINNER"), "AwardsRail keeps newest first for 2 awards");
  const all = wayfindAwardsFor(WIN.id);
  ok(Array.isArray(all) && all.length === 1 && all[0].year === 2026 && wayfindAwardsFor("nope").length === 0, "wayfindAwardsFor returns the winner's awards and [] otherwise");
  ok(all.every((a, i) => i === 0 || all[i - 1].year >= a.year), "wayfindAwardsFor is sorted newest first (only one award is registered today, so the multi-award order is covered by the AwardsRail test above)");
}

// ── 3. Every winner has an editorial card ───────────────────────────────────
const cards = JSON.parse(readFileSync(path.join(ROOT, "data/atlas/editorial-cards.json"), "utf8"));
const byId = new Map(cards.map((c) => [c.placeId, c]));
for (const id of ids) {
  const c = byId.get(id);
  ok(c, "winner " + id + " (" + (wayfindAwardFor(id).label) + ") has an Atlas editorial card");
  for (const k of ["whyGo", "knownFor", "insiderMove", "vibeCheck", "bestFor"]) {
    ok(typeof c[k] === "string" && c[k].trim().length > 20, c.name + " editorial has " + k);
  }
  ok(Array.isArray(c.sourceUrls) && c.sourceUrls.length >= 2, c.name + " editorial cites its sources");
}

// ── 3b. No repetition (owner, 2026-10-04: "don't waste the reader's time by
//        saying the same thing over and over"). Every section renders as its
//        own card on the detail page, so a 4-word phrase that appears in two
//        sections of one winner card is the same point told twice.
{
  const FIELDS = ["whyGo", "knownFor", "insiderMove", "powerhouseProof", "currentUsefulDetail", "watchOut",
    "bestFor", "proMove", "foodMove", "drinkMove", "verifiedStory", "vibeCheck", "funFact"];
  const words = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  const grams = (t) => { const w = words(t); const g = new Set(); for (let i = 0; i + 4 <= w.length; i++) g.add(w.slice(i, i + 4).join(" ")); return g; };
  // positive control: the probe finds a planted repeat
  const a = grams("Croissants baked every morning by the owner"), b = grams("the croissants baked every morning are best");
  ok([...a].some((g) => b.has(g)), "positive control: the repeat probe catches a shared 4-word phrase");
  for (const id of ids) {
    const c = byId.get(id);
    const owner = new Map();
    for (const f of FIELDS) {
      for (const g of grams(c[f])) {
        const prev = owner.get(g);
        ok(!prev || prev === f, c.name + ": \"" + g + "\" appears in both " + prev + " and " + f + " (say it once)");
        owner.set(g, f);
      }
    }
  }
  const detail = strip(readFileSync(path.join(ROOT, "app/components/sheets/Detail.js"), "utf8"));
  ok(/function WayfindTakeRail\(\{\s*editorial,\s*alreadyShown/.test(detail), "WayfindTakeRail takes the text already shown above it");
  ok(/<WayfindTakeRail\s+editorial=\{editorial\}\s+alreadyShown=\{/.test(detail), "Detail passes the Why Wayfind picked text into the rail so Why go is not printed twice");
  ok(/seen\.has\(n\)/.test(detail), "the rail drops a card whose text already appeared");
}

// ── 4. Other renderers route through the helper ─────────────────────────────
{
  const home = strip(readFileSync(path.join(ROOT, "app/home.js"), "utf8"));
  const start = home.indexOf("function PlaceCard(");
  ok(start >= 0, "positive control: home PlaceCard exists");
  const body = home.slice(start, start + 12000);
  ok(/const\s+cardAward\s*=\s*wayfindAwardFor\(p\)\s*\|\|/.test(body), "home PlaceCard composes its award from wayfindAwardFor(p) first");
  ok(/<AwardBand\s+award=\{cardAward\}/.test(body) && /<AwardSticker\s+award=\{cardAward\}/.test(body), "home PlaceCard renders AwardSticker + AwardBand from cardAward");
  const detail = strip(readFileSync(path.join(ROOT, "app/components/sheets/Detail.js"), "utf8"));
  ok(/<AwardsRail\s+place=\{detail\}/.test(detail) && !/wf-detail-award/.test(detail), "Detail sheet renders the AwardsRail (old inline award span is gone)");
  const css = readFileSync(path.join(ROOT, "app/components/css.js"), "utf8");
  ok(/\.wf-place-card-award\.is-wayfind-award\{/.test(css), "house CSS styles .is-wayfind-award");
}

console.log(`test-wayfind-awards: OK — ${pass} assertions (${ids.length} winners, rendered IconicPlaceCard + RailCard, ${cards.length} editorial cards scanned)`);
