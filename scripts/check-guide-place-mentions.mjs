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
 *  (e) RENDERED coverage: for every guide with pairs, the linked blocks (dek, quick answer,
 *      teaser, intro, GuideVisitPlan with its stop headings, pick headings, pick blurb + tip,
 *      FAQ answer) are built EAGERLY in page order with ONE shared used-set (prose via
 *      splitMentions; stop headings and placeId-less pick headings via claimHeading, exact
 *      name only) and rendered. Only links whose href is exactly /places/<slug> count (prose
 *      wf-guide-mention anchors plus heading anchors); a placeId pick heading links /p/<id>
 *      (guidePlacePath) and neither counts nor claims a venue. Every pair must render
 *      exactly one /places/<slug> link unless it is in UNLINKABLE (each entry says why; a stale
 *      entry fails). No regression: a pair that linked from prose alone must still link. Blocks
 *      are checked against an independent reading-order reference and render-order-reversed.
 *  (e2) page/component role checks (eager claims, same anchor element and style, reading order).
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
const { splitMentions, prelinkTexts, claimHeading, prelinkVisitPlan, default: GuideMentionText } = mod;
check(typeof splitMentions === "function", "GuideMentionText.js must export splitMentions");
check(typeof GuideMentionText === "function", "GuideMentionText.js must default-export the component");
check(typeof claimHeading === "function" && typeof prelinkVisitPlan === "function", "GuideMentionText.js must export claimHeading and prelinkVisitPlan");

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

// (c2) the heading claim, executed: exact name only, once per page, shared with the prose linker
if (typeof claimHeading === "function") {
  const used = new Set();
  check(claimHeading("Tampa Theatre", M, used) === "/places/tampa-theatre", "claimHeading must return /places/<slug> for an exact venue name");
  check(used.has("Tampa Theatre"), "claimHeading must mark the name used");
  check(claimHeading("Tampa Theatre", M, used) === null, "claimHeading must not claim the same venue twice");
  check(links(splitMentions("Tampa Theatre shows classics.", M, used)).length === 0, "prose must stay plain once a heading claimed the venue");
  check(claimHeading("Tampa Theatre Orlando", M, new Set()) === null, "claimHeading must not match a longer heading (an event at the venue is not the venue)");
  check(claimHeading("Tampa Theatre: classics", M, new Set()) === null, "claimHeading must be exact, not a prefix match");
  check(claimHeading("tampa theatre", M, new Set()) === null, "claimHeading is case-sensitive");
  check(claimHeading("Nowhere Cafe", M, new Set()) === null, "claimHeading returns null for a name with no verified pair");
  const u3 = new Set();
  const plan = prelinkVisitPlan([{ kind: "heading", text: "Tampa Theatre" }, { kind: "prose", text: "Tampa Theatre opens." }, { kind: "heading", text: "Tampa Theatre" }], (n) => claimHeading(n, M, u3), (t) => splitMentions(t, M, u3));
  check(plan.headingHref("Tampa Theatre") === "/places/tampa-theatre" && plan.headingHref("Tampa Theatre") === null, "prelinkVisitPlan headingHref must hand back each heading's decision once, in order");
  check(JSON.stringify(plan.renderText("Tampa Theatre opens.")) === JSON.stringify([{ text: "Tampa Theatre opens." }]), "prelinkVisitPlan: prose after a heading claim must stay plain");
  check(plan.renderText("never seen") === "never seen" && plan.headingHref("never seen") === null, "prelinkVisitPlan defaults: unknown prose is itself, unknown heading is null");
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
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "best-hotels-near-magic-kingdom", name: "Disney's Contemporary Resort", slug: "disneys-contemporary-resort",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "best-hotels-near-magic-kingdom", name: "Disney's Wilderness Lodge", slug: "disneys-wilderness-lodge",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "florida-winter-beaches-2026", name: "Lovers Key State Park", slug: "lovers-key-state-park-bonita-springs",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "gulf-coast-brunch-and-date-night", name: "Yoder's Restaurant", slug: "yoders-restaurant-sarasota",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "miami-restaurants", name: "Sunny’s Steakhouse", slug: "sunnys-steakhouse-miami",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "orlando-in-the-rain", name: "Madame Tussauds Orlando", slug: "madame-tussauds-orlando",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "pinecraft-sarasota-amish-village", name: "Yoder's Restaurant", slug: "yoders-restaurant-sarasota",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "sarasota-rainy-day", name: "Van Wezel Performing Arts Hall", slug: "van-wezel-performing-arts-hall-sarasota",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "tampa-bay-rainy-day", name: "Tampa Bay History Center", slug: "tampa-bay-history-center",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "tampa-bay-rainy-day", name: "Tampa Theatre", slug: "tampa-theatre",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "tampa-bay-rainy-day", name: "Straz Center for the Performing Arts", slug: "straz-center-for-the-performing-arts",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "tampa-restaurants", name: "Bern's Steak House", slug: "berns-steak-house-tampa",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "things-to-do-in-tampa-florida", name: "Ybor City Museum State Park", slug: "ybor-city-museum-state-park",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "things-to-do-in-tampa-florida", name: "Tampa Theatre", slug: "tampa-theatre",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention" },
  { guide: "bioluminescence-kayak-tour-space-coast", name: "Kennedy Space Center Visitor Complex", slug: "kennedy-space-center-visitor-complex",
    reason: "appears only in a search/handoff query field, which is not a heading or rendered prose; no pick or stop heading, dek, quick answer, intro, pick blurb or tip, or FAQ answer carries it" },
  { guide: "florida-theme-park-christmas-2026", name: "SeaWorld Orlando", slug: "seaworld-orlando",
    reason: "its pick and stop headings read \"SeaWorld Orlando Christmas Celebration\" (an event at the venue, not the venue, so the exact-name heading claim rightly skips it); otherwise only a search/handoff query field and a source link label contain it" },
  { guide: "orlando-christmas-concerts-and-santa-2026", name: "Lake Eola Park", slug: "lake-eola-park",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "sarasota-rainy-day", name: "Ca' d'Zan", slug: "ca-dzan-sarasota",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "sarasota-restaurants", name: "St. Armands Circle", slug: "st-armands-circle-sarasota",
    reason: "appears only in a FAQ question heading, which is not a pick or stop heading and not linkable prose; no FAQ answer, blurb or tip contains it" },
  { guide: "siesta-key-drum-circle", name: "Calini Beach Club", slug: "calini-beach-club-siesta-key",
    reason: "the name does not occur anywhere in this guide's copy or visit plan, so there is nothing to link" },
  { guide: "st-augustine-christmas-coffee-snow-walk-2026", name: "Auggie's Draft Room", slug: "auggies-draft-room-st-augustine",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention (its heading is also longer than the venue name)" },
  { guide: "things-to-do-in-tampa-florida", name: "Bern's Steak House", slug: "berns-steak-house-tampa",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention (its heading is also longer than the venue name)" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Blue Spring State Park", slug: "blue-spring-state-park-orange-city",
    reason: "pick heading links the in-app detail /p/<id> (guidePlacePath, pinned by test-shell-key-guide-deeplinks); no prose mention (its heading is also longer than the venue name)" },
  { guide: "things-to-do-orlando-not-theme-parks", name: "Boggy Creek Airboat Adventures", slug: "boggy-creek-airboat-adventures",
    reason: "appears only in a search/handoff query field, a source link label and a ticket offer card; none is a pick or stop heading or linkable prose" },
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
  // The same probe for headings: headingHref(name) is asked for every stop name, in render order,
  // and a returned href wraps the name in the pick-heading anchor; the heading must carry nothing else.
  const asked = [];
  const html2 = renderToStaticMarkup(React.createElement(VP.default, { plan: probePlan, headingHref: (n) => { asked.push(n); return "/places/probe-" + n; } }));
  check(typeof VP.visitPlanItems === "function" && JSON.stringify(VP.visitPlanItems(probePlan).filter((i) => i.kind === "heading").map((i) => i.text)) === JSON.stringify(asked), `(e) visitPlanItems(plan) must list the stop headings GuideVisitPlan passes to headingHref, in its render order; component asked ${JSON.stringify(asked)}`);
  check(JSON.stringify(asked) === JSON.stringify(["StopName", "NearName"]), `(e) GuideVisitPlan must ask headingHref for every stop name (stops, then nearby), got ${JSON.stringify(asked)}`);
  // DOCUMENT order, headings and prose interleaved: the page pre-links in visitPlanItems order (reading
  // order) and the component looks results up by text, so visitPlanItems must equal the order the
  // items APPEAR in the rendered HTML (React's call order differs: sections render before the child
  // PlanStops, which is exactly why links are decided at build time). A stop heading precedes its prose.
  const docHtml = renderToStaticMarkup(React.createElement(VP.default, { plan: probePlan, headingHref: (n) => "/places/H-" + n, renderText: (t) => React.createElement("mark", null, t) }));
  const docLog = [...docHtml.matchAll(/<a href="\/places\/H-([^"]+)"|<mark>([^<]*)<\/mark>/g)].map((m) => (m[1] ? "heading:" + m[1] : "prose:" + m[2]));
  const itemLog = VP.visitPlanItems(probePlan).map((i) => i.kind + ":" + i.text);
  check(docLog.length === 10 && JSON.stringify(itemLog) === JSON.stringify(docLog), `(e) visitPlanItems must match the rendered document order of stop headings and prose item for item; items ${JSON.stringify(itemLog)} vs document ${JSON.stringify(docLog)}`);
  check(docLog.indexOf("heading:StopName") < docLog.indexOf("prose:ARR") && docLog.indexOf("heading:NearName") < docLog.indexOf("prose:NARR"), `(e) a stop heading comes before its own prose in the document, got ${JSON.stringify(docLog)}`);
  check(/<h3><a href="\/places\/probe-StopName" style="color:inherit;text-decoration:underline;text-underline-offset:4px">StopName<\/a><\/h3>/.test(html2) && /<h4><a href="\/places\/probe-NearName" style="color:inherit;text-decoration:underline;text-underline-offset:4px">NearName<\/a><\/h4>/.test(html2), `(e) a stop heading with an href must render the pick-heading anchor (same inline style); got ${(html2.match(/<h[34]>.*?<\/h[34]>/g) || []).join(" ")}`);
  check(!/<h[1-6][^>]*><a/.test(html2.replace(/<h3><a href="\/places\/probe-StopName"[^>]*>StopName<\/a><\/h3>/, "").replace(/<h4><a href="\/places\/probe-NearName"[^>]*>NearName<\/a><\/h4>/, "")), "(e) only stop names may carry a heading link (not the plan title or section titles)");
  const html3 = renderToStaticMarkup(React.createElement(VP.default, { plan: probePlan }));
  check(!/<h[1-6][^>]*><a/.test(html3), "(e) with no headingHref (every other caller) stop headings must stay plain text");
  const pl = prelinkVisitPlan(VP.visitPlanItems(probePlan), () => null, (t) => t);
  check(typeof pl.renderText === "function" && typeof pl.headingHref === "function", "(e) prelinkVisitPlan must return { renderText, headingHref }, the two props GuideVisitPlan takes");
}

// Every link to the place card /places/<slug> the blocks render: the prose links (class
// wf-guide-mention) and the heading anchors on stop names and pick names. A /p/<id> anchor (the
// in-app detail a placeId pick heading links, via guidePlacePath) is NOT a place-card link and
// never counts for any pair.
const placeLinks = (html) => [...html.matchAll(/<a href="(\/places\/[^"\/?#]+)"/g)].map((m) => m[1]);
let renderedPairs = 0;
let allowlisted = 0;
let renderedGuides = 0;
let headingLinks = 0;
let baselineLinked = 0;
const HEAD_STYLE = { color: "inherit", textDecoration: "underline", textUnderlineOffset: 4 };
{
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  for (const [guide, list] of Object.entries(GUIDE_PLACE_MENTIONS)) {
    const g = GUIDES[guide];
    if (!g || g.fieldArticle) continue; // standalone pages / field articles: checked by (b), not this template
    const counts = new Map(); // href -> links rendered
    const take = (html) => { for (const h of placeLinks(html)) counts.set(h, (counts.get(h) || 0) + 1); };
    const visitPlan = Object.hasOwn(visitPlans, guide) ? visitPlans[guide] : null;
    const picks = (Array.isArray(g.picks) ? g.picks : []).filter((pick) => !guidePickAwaitingPhoto(guide, pick, g)); // the page leaves the others out
    const slugOf = (name) => (list.find(([n]) => n === name) || [])[1];
    // Build the page's linked blocks the way app/guides/[slug]/page.js does: links are decided
    // EAGERLY (one shared used-set) in PAGE ORDER: dek, quick answer, teaser, intro, the visit plan (stop headings
    // claimed and prose linked in render order, prelinkVisitPlan over visitPlanItems), then per
    // pick the heading, blurb and insider tip, then the FAQ answers.
    // `items` records, per block, its headings and prose strings in order, for the reading-order
    // reference below.
    const build = (items = [], headings = true) => {
      const used = new Set();
      const link = (t) => React.createElement(GuideMentionText, { text: t, segments: splitMentions(t, list, used) });
      const blocks = [];
      const prose = (t) => { blocks.push(link(t)); items.push([{ kind: "prose", text: t }]); };
      prose(g.dek || g.description);
      if (g.quickSummary) prose(g.quickSummary);
      if (g.teaser && !visitPlan) prose(g.teaser);
      prose(visitPlan ? visitPlan.intro : g.intro);
      if (visitPlan) {
        const planItems = VP.visitPlanItems(visitPlan);
        const claim = headings ? (n) => claimHeading(n, list, used) : () => null;
        blocks.push(React.createElement(VP.default, { plan: visitPlan, ...prelinkVisitPlan(planItems, claim, link) }));
        items.push(planItems);
      }
      for (const pick of picks) {
        const headingHref = pick.placeId || !headings ? null : claimHeading(pick.name, list, used);
        blocks.push(React.createElement("h2", null, pick.placeId
          ? React.createElement("a", { href: "/p/" + pick.placeId, style: HEAD_STYLE }, pick.name)
          : (headingHref ? React.createElement("a", { href: headingHref, style: HEAD_STYLE }, pick.name) : pick.name)));
        items.push([{ kind: "heading", text: pick.name, placeId: Boolean(pick.placeId) }]);
        prose(pick.blurb);
        if (pick.tip) prose(pick.tip);
      }
      for (const f of (Array.isArray(g.faq) ? g.faq : [])) prose(f.a);
      return blocks;
    };
    const items = [];
    const forward = build(items).map((b) => renderToStaticMarkup(b));
    // Reading-order reference, independent of any renderer: walk the plain strings in page
    // order with a fresh set. Each rendered block must carry exactly the links the reference
    // assigns it, so a venue links at its FIRST mention in reading order (heading or prose),
    // not wherever a deferred render happened to reach it first. A placeId pick heading links
    // /p/<id>, so it neither claims nor reserves its venue.
    const refUsed = new Set();
    const sorted = (a) => a.slice().sort();
    items.forEach((block, i) => {
      const want = [];
      for (const it of block) {
        if (it.kind === "heading") {
          const slug = slugOf(it.text);
          if (it.placeId) continue;
          if (slug && !refUsed.has(it.text)) { refUsed.add(it.text); want.push("/places/" + slug); }
        } else {
          for (const x of splitMentions(it.text, list, refUsed)) if (x.href) want.push(x.href);
        }
      }
      const got = placeLinks(forward[i] || "");
      check(JSON.stringify(sorted(want)) === JSON.stringify(sorted(got)), `(e) ${guide}: block ${i} links ${JSON.stringify(sorted(got))} but reading order assigns it ${JSON.stringify(sorted(want))} (first mention drifted)`);
    });
    // The server renderer may defer a subtree (React Flight), so render order is not reading
    // order. Render a second build in REVERSE: every block must come out identical.
    const reverse = build().reverse().map((b) => renderToStaticMarkup(b)).reverse();
    check(JSON.stringify(forward) === JSON.stringify(reverse), `(e) ${guide}: link placement changes with render order (first mention would drift)`);
    for (const html of forward) {
      check(!/<h[1-6][^>]*>(?:(?!<\/h[1-6]>).)*wf-guide-mention/.test(html), `(e) ${guide}: a prose mention link landed inside a heading`);
      take(html);
      headingLinks += (html.match(/<h[1-6][^>]*><a href="\/places\//g) || []).length;
    }
    // No regression: a pair that linked /places/<slug> from prose alone (what main rendered before
    // headings were claimed: the same blocks, no heading claims) must still render one link now.
    const base = new Map();
    for (const html of build([], false).map((b) => renderToStaticMarkup(b))) for (const h of placeLinks(html)) base.set(h, (base.get(h) || 0) + 1);
    for (const [name, slug] of list) {
      if ((base.get("/places/" + slug) || 0) > 0) { check((counts.get("/places/" + slug) || 0) === 1, `(e) ${guide}: "${name}" rendered a /places/${slug} link before headings were claimed and must still render exactly one (a heading or reservation took it away)`); baselineLinked++; }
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
  check(/<GuideVisitPlan\s+plan=\{visitPlan\}\s+\{\.\.\.prelinkVisitPlan\(visitPlanItems\(visitPlan\),\s*claimed,\s*mentioned\)\}\s*\/>/.test(page), "(e2) page must render <GuideVisitPlan plan={visitPlan} {...prelinkVisitPlan(visitPlanItems(visitPlan), claimed, mentioned)} /> (stop headings claimed and prose linked eagerly, in render order, with the shared used-set; the spread hands GuideVisitPlan both renderText and headingHref)");
  check(/const claimed = \(name\) => claimHeading\(name, mentions, mentionUsed\);/.test(page), "(e2) claimed() must claim a heading from the SAME used-set as mentioned() (mentionUsed)");
  check(/const headingHref = pick\.placeId \? null : claimed\(pick\.name\);/.test(page), "(e2) the pick loop must decide headingHref eagerly (claimed(pick.name)) for a pick without a placeId");
  check(/<h2 [^>]*>\{pick\.placeId \? <a href=\{guidePlacePath\(pick\.placeId\)\} style=\{\{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 4 \}\}>\{pick\.name\}<\/a> : \(headingHref \? <a href=\{headingHref\} style=\{\{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 4 \}\}>\{pick\.name\}<\/a> : pick\.name\)\}<\/h2>/.test(page), "(e2) the pick h2 must keep the placeId anchor and render headingHref in the SAME anchor element and inline style, else plain pick.name");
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
    ["pick heading", /const headingHref = pick\.placeId \? null : claimed\(pick\.name\);/],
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
console.log(`check-guide-place-mentions: OK - ${pairs} pairs over ${guideKeys.length} guides; every slug in PLACE_SLUGS_RAW (${slugs.size} slugs), every guide in GUIDES (imported lib/guides.js) or a standalone page (${standaloneUsed.join(", ") || "none"}); splitter and rendered component executed; page wraps ${wrapped} prose strings; RENDERED: ${pairs} pairs total, ${renderedPairs} render exactly one link (prose or heading, ${headingLinks} heading anchors; ${baselineLinked} already linked from prose alone and still do; /p/<id> pick-heading anchors never count), ${allowlisted} allowlisted (${renderedGuides} template guides rendered)`);
