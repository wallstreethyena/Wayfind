#!/usr/bin/env node
/**
 * scripts/check-guide-place-mentions.mjs
 *
 * Locks lib/guidePlaceMentions.js (verified venue name -> place card, per guide)
 * and the GuideMentionText splitter that turns the first mention of each venue
 * in /guides/[slug] prose into a link to /places/<slug>.
 *
 *  (a) every placeSlug exists in PLACE_SLUGS_RAW (no link to a 404)
 *  (b) every guide key exists in GUIDES (lib/guides.js, imported, not parsed)
 *  (c) the CALL test: splitMentions() and the real GuideMentionText component
 *      (compiled via scripts/lib/jsxLoad.mjs) are executed and their output asserted
 *  (d) the page actually renders <GuideMentionText> and tripCrossLinksFor()
 *
 * Hermetic: no network.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

const { GUIDE_PLACE_MENTIONS } = await import(join(ROOT, "lib/guidePlaceMentions.js"));
const { PLACE_SLUGS_RAW } = await import(join(ROOT, "lib/placeSlugs.generated.js"));
const { GUIDES } = await import(join(ROOT, "lib/guides.js"));
const { STANDALONE_GUIDE_INDEX } = await import(join(ROOT, "lib/guideDedicatedRoutes.js"));
const standalone = new Set(STANDALONE_GUIDE_INDEX.map((g) => g.slug));
const standaloneUsed = [];

const slugs = new Set(String(PLACE_SLUGS_RAW).split("\n").map((l) => l.split("|")[0]).filter(Boolean));
const guideKeys = Object.keys(GUIDE_PLACE_MENTIONS);
check(slugs.size > 100, `PLACE_SLUGS_RAW parsed to only ${slugs.size} slugs (probe is broken, not clean)`);
check(Object.keys(GUIDES).length > 50, "GUIDES import returned too few guides (probe is broken)");
check(guideKeys.length > 0, "GUIDE_PLACE_MENTIONS is empty");

let pairs = 0;
for (const [guide, list] of Object.entries(GUIDE_PLACE_MENTIONS)) {
  // A hand-authored standalone guide (own app/guides/<slug>/page.js, no GUIDES record)
  // is a real guide too, but only if its folder exists. Its page is not the [slug] template.
  const inGuides = Object.prototype.hasOwnProperty.call(GUIDES, guide);
  const isStandalone = !inGuides && standalone.has(guide) && existsSync(join(ROOT, "app/guides", guide, "page.js"));
  if (isStandalone) standaloneUsed.push(guide);
  check(inGuides || isStandalone, `(b) guide "${guide}" is not in GUIDES nor a standalone guide page`);
  check(Array.isArray(list) && list.length > 0, `guide "${guide}" has no mentions`);
  const names = new Set();
  for (const pair of list) {
    pairs++;
    const [name, slug] = pair || [];
    check(typeof name === "string" && name.length >= 3, `${guide}: bad name ${JSON.stringify(name)}`);
    check(slugs.has(slug), `(a) ${guide}: "${name}" -> "${slug}" is not in PLACE_SLUGS_RAW`);
    check(!names.has(name), `${guide}: "${name}" listed twice`);
    names.add(name);
  }
}

// (c) the call test
const mod = await loadComponent(join(ROOT, "app/components/GuideMentionText.js"), ROOT);
const { splitMentions, default: GuideMentionText } = mod;
check(typeof splitMentions === "function", "GuideMentionText.js must export splitMentions");
check(typeof GuideMentionText === "function", "GuideMentionText.js must default-export the component");

const M = [["Tampa Theatre", "tampa-theatre"], ["Disney Springs", "disney-springs"]];
const links = (segs) => segs.filter((s) => s.href).map((s) => s.href);
const joined = (segs) => segs.map((s) => s.text).join("");

if (typeof splitMentions === "function") {
  const used = new Set();
  const t1 = "Start at Tampa Theatre, then Tampa Theatre again.";
  const a = splitMentions(t1, M, used);
  check(JSON.stringify(links(a)) === '["/places/tampa-theatre"]', `first occurrence only should link once, got ${JSON.stringify(links(a))}`);
  check(joined(a) === t1, "splitter must preserve the text exactly");
  check(a[a.length - 1].text.includes("Tampa Theatre again") && !a[a.length - 1].href, "second occurrence must stay plain text");
  check(used.has("Tampa Theatre"), "used Set must receive the linked name");

  // used is shared across calls: a later string must NOT link the same venue again
  const b = splitMentions("Tampa Theatre shows classics; Disney Springs is nearby.", M, used);
  check(JSON.stringify(links(b)) === '["/places/disney-springs"]', `shared used: expected only Disney Springs, got ${JSON.stringify(links(b))}`);
  const c = splitMentions("Disney Springs again", M, used);
  check(links(c).length === 0, "a venue already used on the page must never link again");

  // word boundaries: a longer word is not a mention, in either direction
  const d = splitMentions("Seven Tampa Theatres and XTampa Theatre and Tampa Theatrewide", M, new Set());
  check(links(d).length === 0, `word boundary: names inside longer words must not link, got ${JSON.stringify(links(d))}`);
  const e = splitMentions("Tampa Theatre's marquee", M, new Set());
  check(JSON.stringify(links(e)) === '["/places/tampa-theatre"]', "a possessive (Tampa Theatre's) is a whole-word mention");
  // case-sensitive
  check(links(splitMentions("tampa theatre", M, new Set())).length === 0, "matching is case-sensitive");
  // both venues link, in text order, regardless of list order
  const f = splitMentions("Disney Springs then Tampa Theatre", M, new Set());
  check(JSON.stringify(links(f)) === '["/places/disney-springs","/places/tampa-theatre"]', "both venues link, in text order");
  // longer name wins a tie on the same start index
  const g = splitMentions("Disney Springs Orlando", [["Disney Springs", "a"], ["Disney Springs Orlando", "b"]], new Set());
  check(JSON.stringify(links(g)) === '["/places/b"]', "longest name must win at the same start");
  // non-string input is returned untouched
  check(splitMentions(undefined, M, new Set())[0].text === undefined, "non-string text must pass through");

  // the real component, rendered
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const used2 = new Set();
  const h = (text) => renderToStaticMarkup(React.createElement(GuideMentionText, { text, mentions: M, used: used2 }));
  const h1 = h("Go to Tampa Theatre.");
  const h2 = h("Tampa Theatre again.");
  check(/^Go to <a href="\/places\/tampa-theatre"[^>]*>Tampa Theatre<\/a>\.$/.test(h1), `rendered markup unexpected: ${h1}`);
  check(h2 === "Tampa Theatre again.", `second render must be plain text, got: ${h2}`);
  check(renderToStaticMarkup(React.createElement(GuideMentionText, { text: "none here", mentions: M, used: new Set() })) === "none here", "no mention must render the text unchanged");
}

// (d) the page uses it (a JSX element and a call, not a bare substring)
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const page = strip(readFileSync(join(ROOT, "app/guides/[slug]/page.js"), "utf8"));
check(/<GuideMentionText[\s/>]/.test(page), "(d) page must render <GuideMentionText>");
check(/GUIDE_PLACE_MENTIONS\[params\.slug\]/.test(page), "(d) page must read GUIDE_PLACE_MENTIONS[params.slug]");
check(/tripCrossLinksFor\(\s*"\/guides\/"\s*\+\s*params\.slug\s*\)/.test(page), "(d) page must call tripCrossLinksFor for the guide path");
check(/Plan the rest of the trip/.test(page), "(d) page must render the 'Plan the rest of the trip' heading");
const wrapped = (page.match(/mentioned\(/g) || []).length + (page.match(/<GuideMentionText[\s/>]/g) || []).length;
check(wrapped >= 6, `(d) expected >= 6 (5 prose sites: intro x2, blurb, tip, faq; plus the shared helper), found ${wrapped}`);

if (fails.length) {
  console.error(`check-guide-place-mentions: ${fails.length} failure(s)`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`check-guide-place-mentions: OK - ${pairs} pairs over ${guideKeys.length} guides; every slug in PLACE_SLUGS_RAW (${slugs.size} slugs), every guide in GUIDES (imported lib/guides.js) or a standalone page (${standaloneUsed.join(", ") || "none"}); splitter and rendered component executed; page wraps ${wrapped} prose strings`);
