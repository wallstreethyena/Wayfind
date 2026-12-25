#!/usr/bin/env node
// A Christmas research id that was merged into another listing keeps a valid
// destination: /florida-events/<retired id> answers a permanent redirect to
// the listing it became, never a 404, and never a redirect into a 404
// (owner, 2026-11-05; the Breakers decor duplicate folded on 2026-11-03).
// Asserted on the CALL of the helper, plus the syntactic role of the page's
// miss branch (comments and strings stripped).
import assert from "node:assert/strict";
import fs from "node:fs";
import { retiredChristmasEventTarget, CHRISTMAS_BROWSE_EVENT_IDS } from "../lib/christmasEventPage.js";
import { CHRISTMAS_RESEARCH_ALIASES } from "../lib/christmasResearch.js";

let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };

// The reviewed consolidations resolve to their surviving listing.
for (const [from, to] of [
  ["breakers-holiday-decor-2026", "breakers-holidays-2026"],
  ["fernandina-holiday-home-tour-2026", "amelia-island-museum-of-history-holiday-home-tour-2026"],
  ["ocala-wec-winter-wonderland-2026", "wec-winter-wonderland-2026"],
  ["cocoa-village-holiday-bazaar-2026", "art-and-craft-holiday-bazaar-2026"],
  ["wdw-holidays-2026", "wdw-holiday-season-2026"],
]) ok(retiredChristmasEventTarget(from) === to, `${from} redirects to ${to}, got ${retiredChristmasEventTarget(from)}`);
// Christmas Eve dining is its own listing: never folded into the decor card.
ok(retiredChristmasEventTarget("breakers-christmas-dining-2026") === null, "Breakers Christmas Eve dining keeps its own page");
ok(!Object.values(CHRISTMAS_RESEARCH_ALIASES).includes("breakers-christmas-dining-2026") && CHRISTMAS_RESEARCH_ALIASES["breakers-christmas-dining-2026"] === undefined, "no alias folds the dining event");
// Unknown and live slugs are untouched.
ok(retiredChristmasEventTarget("no-such-event-2026") === null && retiredChristmasEventTarget("") === null && retiredChristmasEventTarget(undefined) === null, "an unknown slug is not redirected");
ok(retiredChristmasEventTarget("breakers-holidays-2026") === null, "the surviving listing is not itself redirected");
// 2026-12-15: self claimed ids (the wf_events slug is the research id) with no suffix alias.
// Their indexed "-christmas" twin was a soft 404; it now folds to the one page, and the page
// still redirects only when that landing resolves (live, then ended).
for (const id of ["venice-holiday-parade-2026", "siesta-key-holiday-parade-2026", "merritt-island-holiday-parade-2026"]) {
  ok(retiredChristmasEventTarget(id + "-christmas") === id, `${id}-christmas redirects to ${id}, got ${retiredChristmasEventTarget(id + "-christmas")}`);
  ok(retiredChristmasEventTarget(id) === null, `${id} is never itself redirected`);
}
ok(retiredChristmasEventTarget("tallahassee-oven-park-lights-2026") === "holiday-light-display-dorothy-b-oven-park-2026", "the Oven Park research id folds to its one canonical page");
// No self redirect and no chain anywhere in either map.
const all = { ...CHRISTMAS_RESEARCH_ALIASES, ...CHRISTMAS_BROWSE_EVENT_IDS };
const bad = Object.entries(all).filter(([from, to]) => from === to || all[to]);
ok(bad.length === 0, "no alias points at itself or at another alias: " + bad.map((p) => p.join(" -> ")).join(", "));
ok(Object.keys(all).length >= 30, "the alias maps are populated (" + Object.keys(all).length + ")");

// The page: on a MISS it asks the helper, which confirms the landing resolves with the
// same read and redirects only then; otherwise the unchanged notFound() still runs.
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const page = strip(fs.readFileSync("app/florida-events/[slug]/page.js", "utf8"));
const helper = page.match(/async function redirectRetiredChristmasEvent\(slug\) \{([\s\S]*?)\n\}/);
ok(helper, "the page defines redirectRetiredChristmasEvent");
const body = helper[1];
ok(/retiredChristmasEventTarget\(slug\)/.test(body), "the helper asks retiredChristmasEventTarget");
ok(/fetchCuratedEventBySlug\(moved\)[\s\S]*christmasLiveEventPageRow\(row, moved\)/.test(body), "the landing is read with the same loader before redirecting");
ok(/if \(landing\) permanentRedirect\(/.test(body) && !/\bcatch\b/.test(body), "the redirect is conditioned on a resolved landing, with no catch");
// SEO engine 2026-12-04: when the listing it became has finished, the retired
// id follows it to that ended page (never a 404), and only when the ended row
// resolves for the SAME target. The live landing is still tried first.
const iLive = body.indexOf("if (landing) permanentRedirect(");
const iEnded = body.indexOf("fetchEndedEventBySlug(moved)");
ok(iEnded > iLive && iLive > 0, "a finished target is read with fetchEndedEventBySlug(moved), after the live landing");
ok(/const endedLanding = \(await fetchEndedEventBySlug\(moved\)\) \|\| christmasEndedResearchPageRow\(moved\);\s*if \(endedLanding\) permanentRedirect\("\/florida-events\/" \+ moved\);/.test(body), "the ended redirect is conditioned on the resolved ended row (wf_events, or a research-only listing past its last day, 2026-12-12) and goes to the same target");
ok(!/fetchEndedEventBySlug\(slug\)/.test(body) && !/christmasEndedResearchPageRow\(slug\)/.test(body), "negative: the helper never reads the retired id itself as an ended row");
ok(/import \{[^}]*\bfetchEndedEventBySlug\b[^}]*\} from "\.\.\/\.\.\/\.\.\/lib\/curatedEvents"/.test(page), "fetchEndedEventBySlug is imported by the page");
// Control: an unconditional ended redirect would not satisfy the probe.
ok(!/const endedLanding = \(await fetchEndedEventBySlug\(moved\)\) \|\| christmasEndedResearchPageRow\(moved\);\s*if \(endedLanding\) permanentRedirect\("\/florida-events\/" \+ moved\);/.test("await fetchEndedEventBySlug(moved); permanentRedirect(\"/florida-events/\" + moved);"), "control: an unconditional ended redirect does not satisfy the probe");
const def = page.slice(page.indexOf("export default async function CuratedEventPage"));
const iRedirect = def.indexOf("if (!e) await redirectRetiredChristmasEvent(params.slug);");
const iMiss = def.indexOf("if (!e) notFound()");
ok(iRedirect > 0 && iMiss > iRedirect, "the page tries the redirect only on a miss, then still 404s");
ok(/import \{[^}]*\bpermanentRedirect\b[^}]*\} from "next\/navigation"/.test(page), "permanentRedirect is imported from next/navigation");
// Control: the probe would catch an unconditional redirect.
ok(!/if \(landing\) permanentRedirect\(/.test("const moved = x; permanentRedirect(moved);"), "control: an unconditional redirect does not satisfy the probe");
console.log(`check-christmas-retired-redirects: OK, ${checks} assertions (${Object.keys(all).length} aliases)`);
