// scripts/test-brand.mjs — THE BRAND RULES (owner, 2026-07-22):
// 1. The wordmark NEVER wraps or shrinks (the live "wayfnd / ı" break).
// 2. The tittle IS the orange dot — the period-after-d form is banned.
// 3. The transparent official wordmark is the one logo used across surfaces.
// 4. Viator cards wear the ONE Wayfind Score like every place card.
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
let n = 0, failn = 0;
const ok = (c, m) => { n++; if (!c) { failn++; console.error("FAIL:", m); } };

const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
// July 2026 decomposition, wave 1: the homepage's server-rendered CSS moved to
// app/components/css.js. It is still the same single inline <style> tag on the
// same page, so "the homepage" is now these two files read together. The RULE is
// unchanged — the official wordmark appears exactly ONCE on the homepage, in the
// header — and is deliberately NOT widened to the whole shell: RankedExperiencePage
// and the Intro sheet legitimately wear their own copy, and this assertion exists
// to stop a SECOND homepage lockup, not to police every surface.
const homeCss = readFileSync(new URL("../app/components/css.js", import.meta.url), "utf8");
const homePage = home + "\n" + homeCss;
// The homepage header wears the isolated official wordmark and never shrinks.
const legacyImageHeader = home.includes('src="/brand/wayfind-wordmark-original-v3.png"') && /height: 64[^}]*width: "auto"[^}]*flexShrink: 0/.test(home);
const splitOfficialHeader = home.includes('className="wf-wordmark-text"') && home.includes('className="wf-wordmark-pin"') && /\.wf-wordmark\{[^}]*flex-shrink:0/.test(homeCss);
ok(legacyImageHeader || splitOfficialHeader, "the header lost the transparent official logo or its shrink protection");
ok((homePage.match(/brand\/wayfind-wordmark-original-v3/g) || []).length === 1, "the official wordmark may appear exactly ONCE on the homepage (app/home.js + app/components/css.js) — the header");

// v6.47, same decomposition logic as wave 1 above: RankedExperiencePage no
// longer owns its hero markup — the <header>, and with it the wordmark, moved to
// app/components/CollectionHero.js so the in-app experience screen wears the
// identical chrome. "The ranked shell" is now those two files read together. The
// RULE is unchanged (that surface still shows the official transparent wordmark
// and never the banned period-after-d form); only the file it lives in moved.
const RANKED_SHELL = ["../app/components/RankedExperiencePage.js", "../app/components/CollectionHero.js"];
// v6.72, the same decomposition again, one surface later: the beaches page no
// longer owns its editorial hero markup — the <header>, and with it the
// wordmark, moved to app/components/EditorialLandingHero.js so a second
// editorial landing (the cuisine chooser) wears identical chrome instead of a
// copy. "The beaches page" is now those two files read together. The RULE is
// unchanged; only the file the wordmark lives in moved. This guard catching the
// move is the guard working — it is a brand decision, so it gets updated
// deliberately, not relaxed.
const BEACH_SHELL = ["../app/best-beaches/[metro]/page.js", "../app/components/EditorialLandingHero.js"];
for (const [files, label] of [[RANKED_SHELL, "ranked shell"], [BEACH_SHELL, "beaches page"]]) {
  const s = files.map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  ok(!/wayfind<span[^>]*>\.<\/span>/.test(s), label + " uses the banned period-after-d wordmark");
  // v9 (lib/seasonalBrand.js): CollectionHero/EditorialLandingHero now render
  // the mark through the seasonal resolver (`src={seasonalWordmark.png}`)
  // instead of a hardcoded path, so the mark can go seasonal (Halloween live
  // now, reverting Nov 1) and still always be the official asset, never a
  // lookalike. Accept either form so a future template that legitimately
  // hardcodes the transparent PNG is not penalized.
  ok(s.includes("/brand/wayfind-wordmark-original-v3.png") || s.includes("src={seasonalWordmark.png}"), label + " lost the transparent official wordmark (neither the raw path nor the seasonal resolver's `.png` field renders it)");
}

// Share handoffs, small headers and the invitation previously retyped the name
// or drew a substitute pin. Keep these on the vault's approved transparent SVG.
const source = (file) => readFileSync(new URL("../app/" + file, import.meta.url), "utf8");
const wordmark = source("components/WayfindWordmark.js");
ok(wordmark.includes('src="/brand/wayfind-official-white.svg"') && wordmark.includes('alt="Wayfind"') && wordmark.includes('height: "auto"'), "shared logo must use the approved vector at its natural aspect ratio");
for (const file of [
  "w/page.js", "s/[code]/page.js", "search/page.js", "r/[rail]/page.js", "c/page.js",
  "l/[key]/page.js", "ask/AskClient.js", "oauth/consent/OAuthConsentClient.js",
  "greenville-sc/page.js", "go/florida/page.js",
]) {
  ok(/<WayfindWordmark[\s/>]/.test(source(file)), file + " lost the shared wordmark");
}
const planner = source("components/WayfindPlannerSheet.js");
ok(planner.includes('url("/icon-192.png")') && !/className="wfp-(av|host) wf"[^>]*>W</.test(planner), "Wayfind planner uses the official icon in both avatar sizes");
ok(!source("components/AreaInsight.js").includes("wayfind-pin-transparent.png"), "the old pin should not return to the area panel");
const eventsCardPath = /const _og = SITE_URL \+ "(\/api\/og\?t=Florida%20events[^"]+)"/.exec(source("florida-events/page.js"))?.[1];
ok(eventsCardPath && readFileSync(new URL("../next.config.js", import.meta.url), "utf8").includes('destination: "' + eventsCardPath + '"') && !source("florida-events/page.js").includes("worth-leaving-home-v2.jpg"), "Florida Events shares use the official card renderer");

// Raster logo only in OG routes (their dark #040810 band = the baked bg).
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; });
const root = new URL("..", import.meta.url).pathname;
for (const p of walk(join(root, "app"))) {
  if (p.includes("/api/og/") || p.endsWith("app/home.js")) continue; // sanctioned: OG dark bands + the header
  const s = readFileSync(p, "utf8");
  ok(!/📍\s*WAYFIND|>wayfind<span[^>]*>\.<\/span>|>GoWayfind</.test(s), p.replace(root, "") + " uses a substitute logo");
  ok(!s.includes("brand/wayfind-logo"), p.replace(root, "") + " places the raster logo outside a sanctioned #040810 surface — banned (baked background mismatch)");
}

// Viator tiles carry the ONE house chip (PlaceScoreChip), not raw Google stars.
// 2026-08-02 — the pattern no longer pins the loop variable to `t`. It counted
// `rating: t.rating` specifically, so deleting the dead BookableExpRail (which
// happened to use `t`) dropped the count below 2 even though BOTH surviving
// rails render the chip — one of them over `card`. The invariant is "every
// Viator tile renderer uses the house chip", and the variable it iterates is
// not part of that. Still COUNTED rather than `includes`d, because one rail
// having the chip says nothing about the other.
const browseRail = readFileSync(new URL("../app/components/UnifiedBrowseCommerceRail.js", import.meta.url), "utf8");
const viatorTileSources = home + "\n" + browseRail;
const houseChips = (viatorTileSources.match(/PlaceScoreChip p=\{\{ rating: [A-Za-z_$][\w$]*\.rating, reviews: [A-Za-z_$][\w$]*\.reviews \}\}/g) || []).length;
ok(houseChips >= 2, `Viator tiles lost the house PlaceScoreChip (found ${houseChips} tile renderers using it, expected at least 2)`);
ok(!/`★ \$\{t\.rating\}`|>★ \{t\.rating\}/.test(viatorTileSources), "raw Google-star lead is back on Viator tiles");

// Things to Do place rows ARE the house card (owner, 2026-08-25). The
// compact 96×96 + yellow medal ring was Image-1 and is the reject.
{
  const ttd = readFileSync(new URL("../app/components/ThingsToDoList.js", import.meta.url), "utf8");
  ok(/<IconicPlaceCard[\s/>]/.test(ttd), "TTD place rows render IconicPlaceCard — the house card");
  ok(ttd.includes("WayfindScoreBadge score={ds}"), "TTD tour rows still carry the house WayfindScoreBadge");
  ok(!ttd.includes("medalColor(rank)"), "the yellow medal rank ring stays deleted on Things to Do");
  ok(!ttd.includes('width: 96, alignSelf: "stretch", minHeight: 96'), "the 96×96 compact photo column stays deleted on Things to Do");
  ok(!ttd.includes('aspectRatio: "16 / 9"'), "the oversized 16:9 photo-top shell is back on Things to Do");
}

console.log(`test-brand: ${n - failn}/${n} passed`);
if (failn) process.exit(1);
