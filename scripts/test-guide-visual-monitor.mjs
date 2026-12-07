#!/usr/bin/env node
// test-guide-visual-monitor — the scheduled visual monitor's sorting, executed
// on fixed HTML (hermetic: no network). A monitor that mislabels a broken
// photo as "backlog" never pages, which is the exact silence it exists to end.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseGuidePicks, parseDedicatedGuide, parseBlogItems, classify, picksExpectPhoto, makeGuideContextFor, pageReservedMedia, monitorGuideRows, guideVisualPulse } from "../lib/guideVisualMonitor.js";
import { guidePickAwaitingPhoto } from "../lib/guidePhotoGate.js";
import { FLORIDA_PULSE_2026_11_23_GUIDES } from "../lib/guidesFloridaPulse20261123.js";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const guideHtml = `
<section id="pick-1" class="wf-guide-pick"><h2><a href="/p/x">Siesta Beach</a></h2><figure><img src="/guides/picks/a.webp" alt=""><figcaption>Photo: Someone · CC BY 4.0</figcaption></figure></section>
<section id="pick-2" class="wf-guide-pick"><h2>Coquina Beach</h2><p>text</p></section>
<section id="pick-3" class="wf-guide-pick"><h2>Kaya</h2><span data-guide-live-photo="pending" aria-hidden="true"></span></section>
<section id="pick-4" class="wf-guide-pick"><h2>Uncredited</h2><img src="https://x/y.jpg"></section>
<section id="pick-5" class="wf-guide-pick"><h2>Coquina Beach</h2><figure><img src="/guides/context/beach.webp" alt="Gulf beach; contextual photograph, not a photograph of Coquina Beach"><figcaption><span>Illustrative beach photo.</span> Photo: Someone · CC BY 4.0</figcaption></figure></section>`;
const g = parseGuidePicks(guideHtml);
ok(g.length === 5 && g[0].name === "Siesta Beach" && g[0].imgs[0] === "/guides/picks/a.webp" && g[0].credited, "server photo + credit parsed");
ok(g[1].imgs.length === 0 && !g[1].live, "text-only pick parsed");
ok(g[2].live, "live rung marker parsed");
ok(g[3].imgs.length === 1 && !g[3].credited, "uncredited image parsed");
const ded = parseDedicatedGuide('<section class="lead"><img src="/wayfind-wordmark.svg"><img src="/guides/pintos/a.webp"><figcaption>Photo: X</figcaption></section>');
ok(ded && ded.imgs.length === 1 && ded.credited && parseDedicatedGuide(guideHtml) === null, "dedicated guide route checked as one row; pick-section pages are not");
ok(g[4].illustrative && !g[0].illustrative, "labelled context photo parsed apart from an exact-place photo");

const blogHtml = `<section class="list-item"><h2 id="a"><span class="num">1.</span>Bo's Ice Cream</h2><figure class="item-photo"><img src="https://lh3/x"><figcaption><span class="credit">Photo: A</span></figcaption></figure></section>
<section class="list-item"><h2 id="b"><span class="num">2.</span>Oscura</h2><span data-live-photo="pending"></span></section>`;
const b = parseBlogItems(blogHtml);
ok(b.length === 2 && b[0].name === "Bo's Ice Cream" && b[0].credited && b[1].live, "blog items parsed");

// The owner's three states.
ok(classify({ imgs: ["/a"], credited: true, imgOk: true })[0] === "A", "loading, credited photo = A");
ok(classify({ imgs: ["/a"], credited: true, imgOk: true, illustrative: true })[0] === "A-context", "labelled topic photo = A-context, counted apart from A");
ok(classify({ imgs: ["/a"], credited: false, imgOk: true, illustrative: true })[0] === "B", "context photo without its credit = B");
ok(classify({ imgs: ["/a"], credited: true, imgOk: false })[0] === "B", "photo that stops loading = B (engineering)");
ok(classify({ imgs: ["/a"], credited: false, imgOk: true })[0] === "B", "photo without its credit = B");
ok(classify({ imgs: [], live: false, expectPhoto: true })[0] === "B", "code has a photo, page shows none = B (the Coquina case)");
ok(classify({ imgs: [], live: true, hasGoogleRef: true })[0] === "A-live", "live credited rung = A-live");
ok(classify({ imgs: [], live: true, hasGoogleRef: false })[0] === "C", "Google has no photo = C backlog, never a page");
ok(classify({ imgs: [], live: false, expectPhoto: false, documented: true })[0] === "C", "documented exception = C");

// 2026-11-15: ~150 B findings were the monitor's own false positives.
ok(picksExpectPhoto("held", false) === false, "a held pick (deliberate null, Picture Scrapper backlog) is not expected to show a photo");
ok(picksExpectPhoto("context", false) && picksExpectPhoto("curated", false) && picksExpectPhoto("reuse", false), "context, curated and reused picks must show a photo");
ok(!picksExpectPhoto("missing", false) && !picksExpectPhoto("context", true), "missing and neutral picks keep their own handling");
{
  // Stand-in for guideContextPhoto: one asset, refused once consumed (the page's repeat rule).
  const fake = (slug, pick, guide, { usedSrc }) => { if (usedSrc.has("/c.webp")) return null; usedSrc.add("/c.webp"); return { src: "/c.webp" }; };
  const cf = makeGuideContextFor(fake);
  ok(cf("s", {}, {}) && cf("s", {}, {}) === null, "the second pick of a guide cannot reuse a context photo the first consumed");
  ok(makeGuideContextFor(fake)("s", {}, {}), "each guide starts with a clean slate");
}
{
  // The page reserves the hero and curated pick photos before the context
  // ladder (2026-11-16 Rays false B): a context asset sharing the hero's credit
  // link must be refused for the monitor exactly as the page refuses it.
  const hero = { src: "/hero.webp", source: "https://commons.example/File:Trop.jpg" };
  const ctxAsset = { src: "/ctx-trop.webp", creditHref: "https://commons.example/File:Trop.jpg" };
  const ladder = (slug, pick, guide, { usedSrc }) => {
    if (usedSrc.has(ctxAsset.src) || usedSrc.has(ctxAsset.creditHref)) return null;
    usedSrc.add(ctxAsset.src); usedSrc.add(ctxAsset.creditHref); return ctxAsset;
  };
  const guide = { picks: [{ name: "A" }, { name: "B", image: "/inline-b.jpg" }] };
  const seed = pageReservedMedia("s", guide, { hero, pickPhoto: (slug, name) => (name === "A" ? { src: "/curated-a.jpg", creditHref: "https://commons.example/File:A.jpg" } : null) });
  ok(seed.includes("/hero.webp") && seed.includes("https://commons.example/File:Trop.jpg"), "the hero is reserved by src and by credit link: " + seed);
  ok(seed.includes("/curated-a.jpg") && seed.includes("https://commons.example/File:A.jpg") && seed.includes("/inline-b.jpg"), "curated manifest and inline pick photos are reserved");
  ok(makeGuideContextFor(ladder, { seed })("s", { name: "C" }, guide) === null, "a context photo of the hero's image is refused once seeded");
  ok(makeGuideContextFor(ladder)("s", { name: "C" }, guide) === ctxAsset, "control: unseeded, the same ladder hands it out");
  ok(!pageReservedMedia("orlando-halloween-food-2026", { picks: [{ name: "x", image: "/ignored.jpg" }] }).includes("/ignored.jpg"), "orlando-halloween-food-2026 inline images are ignored like the page ignores them");
  const mon = readFileSync(new URL("./guide-visual-monitor.mjs", import.meta.url), "utf8");
  ok(/makeGuideContextFor\(guideContextPhoto,\s*\{\s*seed:\s*pageReservedMedia\(/.test(mon), "the live monitor seeds each guide's ladder with pageReservedMedia");
}

const neutralHtml = '<section id="pick-1"><h2>No exact photo</h2><figure data-guide-figure="pick-neutral"><div data-photo-fallback="unavailable">Photo unavailable</div></figure></section>';
const neutralPick = parseGuidePicks(neutralHtml)[0];
ok(neutralPick.neutral && neutralPick.imgs.length === 0, "the real shared neutral tile is parsed");
ok(classify({ ...neutralPick, expectNeutral: true })[0] === "C", "approved neutral tile remains visible sourcing backlog");
ok(classify({ ...neutralPick, expectNeutral: true, neutral: false })[0] === "B", "missing approved neutral tile is an engineering failure");
ok(classify({ ...neutralPick, expectPhoto: true })[0] === "B", "a neutral tile cannot hide a disappeared exact-place photograph");
ok(classify({ ...neutralPick, expectNeutral: true, imgs: ['/wrong-place.jpg'], imgOk: true, credited: true })[0] === "B", "neutral-only pick cannot quietly substitute an unapproved photo");
ok(!parseGuidePicks(neutralHtml.replace('data-photo-fallback="unavailable"', ''))[0].neutral, "a wrapper without the actual fallback tile is not accepted");

// The monitor can never spend: it must not call the photo endpoint at all.
const src = readFileSync(new URL("./guide-visual-monitor.mjs", import.meta.url), "utf8");
ok(!/\/api\/photo/.test(src.replace(/^\s*\/\/.*$|^\s*\*.*$/gm, "")), "monitor code never requests /api/photo");
ok(/succeeded:\s*bad \? 0/.test(src), "an engineering failure zeroes succeeded so job-watch escalates");

// 2026-12-06: the live page ships only the photographed pick as section
// pick-1. The hidden pub crawl has no approved photo, so the page leaves it
// off (owner 2026-11-23). Pairing section pick-1 with data index 0 called
// the downtown photograph an unapproved photo on a neutral pick, and then
// said that same photograph was missing from pick-2.
{
  const slug = "sarasota-this-week-nov-23-2026";
  const guide = FLORIDA_PULSE_2026_11_23_GUIDES[slug];
  const siesta = guide.picks[0];
  const downtown = guide.picks[1];
  ok(guidePickAwaitingPhoto(slug, siesta, guide) === true, "the pub crawl has no approved photo, so the page leaves it off");
  ok(guidePickAwaitingPhoto(slug, downtown, guide) === false, "downtown has its reviewed photograph, so the page ships it");
  const html = '<section id="pick-1" class="wf-guide-pick"><h2>Downtown Sarasota Black Friday and Shop Small Saturday</h2><figure><img src="/guides/picks/sarasota-this-week-nov-23-2026/downtown-sarasota-historic-district-shops.jpg" alt=""><figcaption>Photo: Ebyabe · CC BY-SA 3.0</figcaption></figure><a href="/maps">Directions</a></section>';
  const rows = monitorGuideRows({
    slug,
    guide,
    html,
    awaitingPhoto: guidePickAwaitingPhoto,
    classifyOne: (_s, pick) => ({ cls: pick.name === downtown.name ? "curated" : "held" }),
  });
  const hidden = rows.find((r) => r.name === siesta.name);
  const shown = rows.find((r) => r.name === downtown.name);
  ok(hidden && hidden.withheld && classify({ ...hidden, imgOk: true })[0] === "C", "a pick the page withholds is sourcing backlog, not an engineering failure");
  ok(shown && shown.imgs.length === 1 && shown.expectNeutral === false && classify({ ...shown, imgOk: true })[0] === "A", "the shipped downtown pick is its own approved photo, not a neutral tile with a stray button");
  ok(classify({ imgs: shown.imgs, expectNeutral: true, credited: true, imgOk: true })[0] === "B", "the old pairing (hidden pick's neutral rule plus the next pick's photo) is exactly the false alarm");
  const shifted = monitorGuideRows({
    slug,
    guide: { neutralPickFallback: false, picks: [{ name: "Has a photo" }, { name: "Also has a photo" }] },
    html,
    awaitingPhoto: () => false,
    classifyOne: () => ({ cls: "curated" }),
  });
  ok(classify({ ...shifted[1], imgOk: true })[0] === "B", "a shipped pick with no section of its own is still an engineering failure");
}

{
  const alarming = guideVisualPulse({
    rows: Array.from({ length: 2107 }),
    tally: { A: 1675, "A-context": 0, "A-live": 0, B: 1, C: 420 },
    failures: ["guide/example :: Somewhere :: image does not load"],
    loadErrors: [],
  });
  ok(alarming.succeeded === 0 && alarming.failed === 1, "a real photo failure still zeroes succeeded so job-watch pages");
  ok(/^1 of 2107 recommendations failed to show a photo \(1675 rendered/.test(alarming.note), "the note says how many failed and how many rendered: " + alarming.note);
  const quiet = guideVisualPulse({
    rows: Array.from({ length: 10 }),
    tally: { A: 8, "A-context": 0, "A-live": 0, B: 0, C: 2 },
    failures: [],
    loadErrors: [],
  });
  ok(quiet.succeeded === 8 && quiet.failed === 0 && quiet.note.startsWith("visual:"), "a run with no engineering failure reports the renders and does not page");
}

console.log(`test-guide-visual-monitor: OK — ${n} assertions`);
