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
 *  (e) RENDERED coverage: for every guide with pairs, the linkable prose blocks
 *      (dek, quick answer, teaser, intro, GuideVisitPlan, pick blurb + tip, FAQ answer)
 *      are rendered in page order with ONE shared used-set, and every pair must
 *      produce exactly one <a class="wf-guide-mention"> link, unless it is in
 *      UNLINKABLE below (each entry says why). A stale allowlist entry (the pair
 *      renders anyway) and an unlisted pair that renders 0 or 2+ links both fail.
 *
 * Hermetic: no network, no Supabase, no clock (nothing here depends on the date).
 */
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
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
const { splitMentions, prelinkTexts, default: GuideMentionText } = mod;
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
check(wrapped >= 9, `(d) expected >= 9 (dek, quick answer, teaser, intro x2, blurb, tip, faq; plus the shared helper), found ${wrapped}`);


// (e) RENDERED coverage -------------------------------------------------------
// Pairs that cannot render a link, with the concrete reason. Everything else MUST
// render exactly one link. Filled from the render itself, never from a guess.
const UNLINKABLE = [
  { guide: "best-hotels-near-magic-kingdom", name: "Disney's Polynesian Village Resort", slug: "disneys-polynesian-village-resort",
    reason: "appears only in the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "best-hotels-near-magic-kingdom", name: "Disney's Contemporary Resort", slug: "disneys-contemporary-resort",
    reason: "appears only in the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "best-hotels-near-magic-kingdom", name: "Disney's Wilderness Lodge", slug: "disneys-wilderness-lodge",
    reason: "appears only in the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "bioluminescence-kayak-tour-space-coast", name: "Kennedy Space Center Visitor Complex", slug: "kennedy-space-center-visitor-complex",
    reason: "appears only in a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "birthday-freebies-bradenton-sarasota", name: "AMC Bradenton 20", slug: "amc-bradenton-20",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "de-soto-national-memorial-bradenton", name: "Palma Sola Botanical Park", slug: "palma-sola-botanical-park-bradenton",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-lovebug-season", name: "Tampa Bay History Center", slug: "tampa-bay-history-center",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-lovebug-season", name: "The Florida Aquarium", slug: "the-florida-aquarium",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-manatee-season-2026", name: "Blue Spring State Park", slug: "blue-spring-state-park-orange-city",
    reason: "appears only in a quick-facts table cell, the pick heading, a search/handoff query field (not rendered prose), a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-theme-park-christmas-2026", name: "SeaWorld Orlando", slug: "seaworld-orlando",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-winter-beaches-2026", name: "Honeymoon Island State Park", slug: "honeymoon-island-state-park",
    reason: "appears only in a quick-facts table cell, the pick heading, a search/handoff query field (not rendered prose), a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "florida-winter-beaches-2026", name: "Lovers Key State Park", slug: "lovers-key-state-park-bonita-springs",
    reason: "appears only in a quick-facts table cell, the pick heading, a search/handoff query field (not rendered prose), a FAQ question heading, a source link label; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "gatorland-vs-wild-florida", name: "Boggy Creek Airboat Adventures", slug: "boggy-creek-airboat-adventures",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "gulf-coast-brunch-and-date-night", name: "Yoder's Restaurant", slug: "yoders-restaurant-sarasota",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "miami-restaurants", name: "Sunny’s Steakhouse", slug: "sunnys-steakhouse-miami",
    reason: "appears only in the map explorer spot label, the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "myakka-river-state-park-guide", name: "Celery Fields", slug: "celery-fields-sarasota",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-christmas-concerts-and-santa-2026", name: "Lake Eola Park", slug: "lake-eola-park",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "orlando-in-the-rain", name: "Crayola Experience Orlando", slug: "crayola-experience-orlando",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "WonderWorks Orlando", slug: "wonderworks-orlando",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "Madame Tussauds Orlando", slug: "madame-tussauds-orlando",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "The Great Escape Room Orlando", slug: "the-great-escape-room-orlando",
    reason: "appears only in the pick heading, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "SEA LIFE Orlando Aquarium", slug: "sea-life-orlando-aquarium",
    reason: "appears only in a search/handoff query field (not rendered prose), the pick heading, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "Museum of Illusions Orlando", slug: "museum-of-illusions-orlando",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "orlando-in-the-rain", name: "Orange County Regional History Center", slug: "orange-county-regional-history-center",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading, a source link label; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "pinecraft-sarasota-amish-village", name: "Yoder's Restaurant", slug: "yoders-restaurant-sarasota",
    reason: "appears only in the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "river-of-lights-tampa-2026", name: "Tampa Theatre", slug: "tampa-theatre",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "robinson-preserve-bradenton", name: "De Soto National Memorial", slug: "de-soto-national-memorial-bradenton",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "sarasota-rainy-day", name: "Ca' d'Zan", slug: "ca-dzan-sarasota",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "sarasota-rainy-day", name: "Van Wezel Performing Arts Hall", slug: "van-wezel-performing-arts-hall-sarasota",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "sarasota-restaurants", name: "St. Armands Circle", slug: "st-armands-circle-sarasota",
    reason: "appears only in a FAQ question heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "siesta-key-drum-circle", name: "Calini Beach Club", slug: "calini-beach-club-siesta-key",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "siesta-key-drum-circle", name: "Siesta Key Oyster Bar", slug: "siesta-key-oyster-bar",
    reason: "appears only in a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "st-augustine-christmas-coffee-snow-walk-2026", name: "Auggie's Draft Room", slug: "auggies-draft-room-st-augustine",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a source link label; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "Tampa Bay History Center", slug: "tampa-bay-history-center",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a source link label; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "Glazer Children's Museum", slug: "glazer-childrens-museum-tampa",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "The Florida Aquarium", slug: "the-florida-aquarium",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "Tampa Theatre", slug: "tampa-theatre",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "Straz Center for the Performing Arts", slug: "straz-center-for-the-performing-arts",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-bay-rainy-day", name: "The Dalí Museum", slug: "the-dali-museum",
    reason: "appears only in the pick heading, a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "tampa-restaurants", name: "Bern's Steak House", slug: "berns-steak-house-tampa",
    reason: "appears only in the map explorer spot label, the pick heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-in-tampa-florida", name: "Ybor City Museum State Park", slug: "ybor-city-museum-state-park",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-in-tampa-florida", name: "Tampa Theatre", slug: "tampa-theatre",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose), a FAQ question heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-in-tampa-florida", name: "Bern's Steak House", slug: "berns-steak-house-tampa",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Lake Eola Park", slug: "lake-eola-park",
    reason: "appears only in a search/handoff query field (not rendered prose), a source link label, a visit-plan stop heading; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Blue Spring State Park", slug: "blue-spring-state-park-orange-city",
    reason: "appears only in the pick heading, a search/handoff query field (not rendered prose); no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Boggy Creek Airboat Adventures", slug: "boggy-creek-airboat-adventures",
    reason: "appears only in a search/handoff query field (not rendered prose), a source link label, a ticket offer card; no prose block (dek, quick answer, intro, visit-plan prose, pick blurb or tip, FAQ answer) contains it" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Crayola Experience Orlando", slug: "crayola-experience-orlando",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "WonderWorks Orlando", slug: "wonderworks-orlando",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Madame Tussauds Orlando", slug: "madame-tussauds-orlando",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
];
const allowKey = (g, n) => g + "\u0000" + n;
const allow = new Map();
for (const a of UNLINKABLE) {
  check(a && a.guide && a.name && a.slug && typeof a.reason === "string" && a.reason.length >= 25, `(e) allowlist entry needs {guide,name,slug,reason>=25 chars}: ${JSON.stringify(a)}`);
  check(!allow.has(allowKey(a.guide, a.name)), `(e) allowlist lists ${a.guide} / ${a.name} twice`);
  allow.set(allowKey(a.guide, a.name), a);
  const listed = (GUIDE_PLACE_MENTIONS[a.guide] || []).some(([n, sl]) => n === a.name && sl === a.slug);
  check(listed, `(e) allowlist entry ${a.guide} / ${a.name} -> ${a.slug} is not a pair in GUIDE_PLACE_MENTIONS`);
}

const VP = await loadComponent(join(ROOT, "app/components/GuideVisitPlan.js"), ROOT);
const { guidePickAwaitingPhoto } = await import(join(ROOT, "lib/guidePhotoGate.js"));
const visitPlans = JSON.parse(readFileSync(join(ROOT, "data/guides/visit-plans.json"), "utf8"));
check(typeof VP.default === "function" && typeof VP.guideVisitPlan === "function", "(e) GuideVisitPlan.js must default-export the component and export guideVisitPlan");
{
  // Probe: the plan renderer must be a real renderText seam. With a marker renderer every
  // prose line is wrapped and no heading is.
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const probePlan = { intro: "i", stops: [{ name: "StopName", address: "A", source: "https://x.test/s", arrival: "ARR", why: "WHY", tip: "TIP" }], sections: [{ title: "SecTitle", text: "P1\n\nP2" }], nearby: [{ name: "NearName", address: "B", source: "https://x.test/n", arrival: "NARR", why: "NWHY", tip: "NTIP" }], sources: [] };
  const html = renderToStaticMarkup(React.createElement(VP.default, { plan: probePlan, renderText: (t) => React.createElement("mark", null, t) }));
  const marked = [...html.matchAll(/<mark>([^<]*)<\/mark>/g)].map((m) => m[1]);
  check(JSON.stringify(marked) === JSON.stringify(["ARR", "WHY", "TIP", "P1", "P2", "NARR", "NWHY", "NTIP"]), `(e) GuideVisitPlan renderText must wrap exactly stop arrival/why/tip, section paragraphs, nearby arrival/why/tip in reading order, got ${JSON.stringify(marked)}`);
  check(!/<h[1-6][^>]*><mark>/.test(html), "(e) GuideVisitPlan must never pass a heading through renderText");
  check(typeof VP.visitPlanProse === "function" && JSON.stringify(VP.visitPlanProse(probePlan)) === JSON.stringify(marked), `(e) visitPlanProse(plan) must list exactly the strings GuideVisitPlan passes to renderText, in its render order, got ${JSON.stringify(VP.visitPlanProse && VP.visitPlanProse(probePlan))}`);
}

const mentionLinks = (html) => [...html.matchAll(/<a href="(\/places\/[^"]+)" class="wf-guide-mention"/g)].map((m) => m[1]);
let renderedPairs = 0;
let allowlisted = 0;
let renderedGuides = 0;
{
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  for (const [guide, list] of Object.entries(GUIDE_PLACE_MENTIONS)) {
    const g = GUIDES[guide];
    if (!g || g.fieldArticle) continue; // standalone pages / field articles: checked by (b), not this template
    const counts = new Map(); // href -> links rendered
    const take = (html) => { for (const h of mentionLinks(html)) counts.set(h, (counts.get(h) || 0) + 1); };
    const visitPlan = Object.hasOwn(visitPlans, guide) ? visitPlans[guide] : null;
    // Build the page's linked blocks the way app/guides/[slug]/page.js does: links are decided
    // EAGERLY (splitMentions at build time, one shared used-set) in PAGE ORDER: dek, quick
    // answer, teaser, intro, visit plan prose (prelinkTexts over visitPlanProse), then picks
    // (blurb, insider tip) and FAQ answers.
    // `texts` records, per block, the plain prose strings it holds, for the reading-order reference below.
    const build = (texts = []) => {
      const used = new Set();
      const link = (t) => React.createElement(GuideMentionText, { text: t, segments: splitMentions(t, list, used) });
      const blocks = [];
      const prose = (t) => { blocks.push(link(t)); texts.push([t]); };
      prose(g.dek || g.description);
      if (g.quickSummary) prose(g.quickSummary);
      if (g.teaser && !visitPlan) prose(g.teaser);
      prose(visitPlan ? visitPlan.intro : g.intro);
      if (visitPlan) {
        blocks.push(React.createElement(VP.default, { plan: visitPlan, renderText: prelinkTexts(VP.visitPlanProse(visitPlan), link) }));
        texts.push(VP.visitPlanProse(visitPlan));
      }
      for (const pick of (Array.isArray(g.picks) ? g.picks : [])) {
        if (guidePickAwaitingPhoto(guide, pick, g)) continue; // the page leaves these picks out
        prose(pick.blurb);
        if (pick.tip) prose(pick.tip);
      }
      for (const f of (Array.isArray(g.faq) ? g.faq : [])) prose(f.a);
      return blocks;
    };
    const texts = [];
    const forward = build(texts).map((b) => renderToStaticMarkup(b));
    // Reading-order reference, independent of any renderer: split the plain strings in page
    // order with a fresh set. Each rendered block must carry exactly the links the reference
    // assigns it, so a venue links at its FIRST mention in reading order, not wherever a
    // deferred render happened to reach it first.
    const refUsed = new Set();
    const sorted = (a) => a.slice().sort();
    texts.forEach((strings, i) => {
      const want = sorted(strings.flatMap((t) => splitMentions(t, list, refUsed).filter((x) => x.href).map((x) => x.href)));
      const got = sorted(mentionLinks(forward[i] || ""));
      check(JSON.stringify(want) === JSON.stringify(got), `(e) ${guide}: block ${i} links ${JSON.stringify(got)} but reading order assigns it ${JSON.stringify(want)} (first mention drifted)`);
    });
    // The server renderer may defer a subtree (React Flight), so render order is not reading
    // order. Render a second build in REVERSE: every block must come out identical.
    const reverse = build().reverse().map((b) => renderToStaticMarkup(b)).reverse();
    check(JSON.stringify(forward) === JSON.stringify(reverse), `(e) ${guide}: link placement changes with render order (first mention would drift)`);
    for (const html of forward) {
      check(!/<h[1-6][^>]*>(?:(?!<\/h[1-6]>).)*wf-guide-mention/.test(html), `(e) ${guide}: a mention link landed inside a heading`);
      take(html);
    }
    renderedGuides++;
    const slugsHere = new Set();
    for (const [name, slug] of list) {
      check(!slugsHere.has(slug), `(e) ${guide}: slug ${slug} is mapped from two names`);
      slugsHere.add(slug);
      const n = counts.get("/places/" + slug) || 0;
      const a = allow.get(allowKey(guide, name));
      if (a) {
        allowlisted++;
        check(n === 0, `(e) STALE allowlist: ${guide} / "${name}" is allowlisted ("${a.reason}") but now renders ${n} link(s). Delete the entry.`);
      } else {
        check(n === 1, `(e) ${guide}: "${name}" -> /places/${slug} rendered ${n} link(s), expected exactly 1. Link it, or allowlist it with a concrete reason.`);
        if (n === 1) renderedPairs++;
      }
    }
  }
}
for (const a of UNLINKABLE) check(Object.hasOwn(GUIDES, a.guide) && !GUIDES[a.guide].fieldArticle, `(e) allowlist guide ${a.guide} is not a rendered [slug] guide`);

// (e2) role checks on the sources: the page hands the SAME mention renderer to the visit plan,
// and the linked blocks appear in reading order, so "first mention" is the first in the page.
{
  const vp = strip(readFileSync(join(ROOT, "app/components/GuideVisitPlan.js"), "utf8"));
  check(/<GuideVisitPlan[^>]*\brenderText=\{prelinkTexts\(visitPlanProse\(visitPlan\),\s*mentioned\)\}/.test(page), "(e2) page must render <GuideVisitPlan ... renderText={prelinkTexts(visitPlanProse(visitPlan), mentioned)}> (visit plan prose linked eagerly, in reading order, with the shared used-set)");
  check(/const mentioned = \(text\) => <GuideMentionText text=\{text\} segments=\{splitMentions\(text, mentions, mentionUsed\)\} \/>/.test(page), "(e2) mentioned() must decide links eagerly (segments from splitMentions at call time), never at render time");
  check(!/<GuideMentionText\b[^>]*\bused=\{/.test(page), "(e2) no lazy <GuideMentionText used={...}> left on the page (render-time linking drifts from reading order)");
  check(/function\s+PlanStops\(\{[^}]*\brenderText\b/.test(vp), "(e2) PlanStops must accept renderText");
  check(/export default function GuideVisitPlan\(\{[^}]*\brenderText\b/.test(vp), "(e2) GuideVisitPlan must accept renderText");
  check((vp.match(/<PlanStops\b[^>]*\brenderText=\{renderText\}/g) || []).length === 2, "(e2) both PlanStops calls (stops, nearby) must receive renderText");
  const order = [
    ["dek", /introduction=\{\(g\.dek \|\| g\.description\) \? mentioned\(g\.dek \|\| g\.description\) : null\}/],
    ["quickSummary", /<p>\{mentioned\(g\.quickSummary\)\}<\/p>/],
    ["teaser", /\{mentioned\(g\.teaser\)\}/],
    ["intro", /<GuideMentionText text=\{visitPlan\.intro\} segments=\{splitMentions\(visitPlan\.intro, mentions, mentionUsed\)\} \/>/],
    ["visit plan", /<GuideVisitPlan\b/],
    ["pick blurb", /mentioned\(pick\.blurb\)/],
    ["pick tip", /mentioned\(pick\.tip\)/],
    ["faq answer", /mentioned\(f\.a\)/],
  ];
  let last = -1;
  for (const [label, re] of order) {
    const m = re.exec(page);
    check(Boolean(m), `(e2) page must wrap ${label} with the mention linker`);
    if (m) { check(m.index > last, `(e2) ${label} is out of reading order in page.js (first-mention would drift)`); last = m.index; }
  }
}

if (fails.length) {
  console.error(`check-guide-place-mentions: ${fails.length} failure(s)`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`check-guide-place-mentions: OK - ${pairs} pairs over ${guideKeys.length} guides; every slug in PLACE_SLUGS_RAW (${slugs.size} slugs), every guide in GUIDES (imported lib/guides.js) or a standalone page (${standaloneUsed.join(", ") || "none"}); splitter and rendered component executed; page wraps ${wrapped} prose strings; RENDERED: ${pairs} pairs total, ${renderedPairs} render exactly one link, ${allowlisted} allowlisted (${renderedGuides} template guides rendered)`);
