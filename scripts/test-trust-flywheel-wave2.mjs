#!/usr/bin/env node
// scripts/test-trust-flywheel-wave2.mjs — locks Wayfind Wave 2C organic
// backlink & trust flywheel (Benchmark #6: Trust Score):
//   1. Eligible Top Rated /places/[id] pages render the understated merit-gated
//      "Own or manage {name}?" -> "Get your free Wayfind Top Rated badge ->"
//      door linking /badge/{id} with rel="nofollow" and 44px tap height, while
//      ineligible places stay excluded.
//   2. /florida-events/[slug] (both active CuratedEventPage and EndedEvent)
//      renders the understated "Organizing this event?" -> "Submit updates or
//      request verification ->" organizer flywheel linking /press#submit-event
//      (internal unsponsored anchor, zero client JS).
//   3. /press and /reports render real SSR HTML (tested via renderToStaticMarkup
//      on BOTH healthy live-model fixtures and degraded null-data fixtures!)
//      carrying verified methodology/last-updated transparency badges (never
//      fabricating a date when degraded per AGENTS.md §5), verified journalist
//      media-contact cards, the #submit-event target anchor, and valid JSON-LD
//      SpeakableSpecification whose cssSelector entries all match real rendered
//      DOM elements in the emitted HTML.
//
// Hermetic: zero live network, zero live DB, zero React.act(). Passes identically
// under both default NODE_ENV and NODE_ENV=production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { SITE_URL } from "../lib/site.js";
import { badgeEligible } from "../lib/topRatedBadge.js";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { holidayReportModel } from "../lib/holidayReport.js";
import { lightsIndexModel } from "../lib/lightsIndex.js";
import { htmlJsonLdProblems, jsonLdProblems } from "../lib/jsonLdCheck.js";
import {
  PRESS_EMAIL,
  PRESS_MEDIA_DESK_PATH,
  PRESS_SPEAKABLE_SELECTORS,
  PRESS_SUBMIT_PATH,
  REPORTS_SPEAKABLE_SELECTORS,
  buildTransparencyBadges,
  pressPageSchema,
  reportsIndexSchema,
} from "../lib/pressResource.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, "$1");
const DASH = /—|–| - /;
const TODAY = "2026-12-10";

let checks = 0;
function ok(cond, msg) {
  checks++;
  assert.ok(cond, msg);
}

// ── 1. Place page eligible Top Rated badge discovery door ──────────────────
ok(badgeEligible({ indexable: true, rating: 4.8, reviews: 1500 }) === true, "positive control: strong indexable venue qualifies for Top Rated badge door");
ok(badgeEligible({ indexable: true, rating: 4.2, reviews: 400 }) === false, "negative control: below-bar rating does not qualify");
ok(badgeEligible({ indexable: false, rating: 4.9, reviews: 2500 }) === false, "negative control: non-indexable place never qualifies");

const placePageSrc = strip(read("lib/placePage.js"));
const badgeDoorBlock = placePageSrc.match(/badgeEligible\(\{\s*indexable:\s*isIndexable\(p\)[\s\S]{0,1400}?<\/aside>/)?.[0] || "";
ok(Boolean(badgeDoorBlock), "lib/placePage.js renders merit-gated <aside> owner badge door");
ok(badgeDoorBlock.includes('data-owner-badge-door=""'), "place page owner door carries data-owner-badge-door marker");
ok(badgeDoorBlock.includes("Own or manage {p.name}?"), "place page owner door asks 'Own or manage {p.name}?'");
ok(badgeDoorBlock.includes("Get your free Wayfind Top Rated badge"), "place page owner door displays clear Top Rated badge CTA");
ok(badgeDoorBlock.includes('href={"/badge/" + encodeURIComponent(id)}') && badgeDoorBlock.includes('rel="nofollow"'), "place page owner door links to /badge/{id} with rel='nofollow'");
ok(/minHeight:\s*44/.test(badgeDoorBlock), "place page owner door CTA keeps 44px minimum tap height");
ok(!/\bbest\b/i.test(badgeDoorBlock) && !/[—–]/.test(badgeDoorBlock), "place page owner door respects layout copy rules (no 'best', no en/em dash)");

// ── 2. Event page organizer flywheel (/florida-events/[slug] + EndedEvent) ─
const eventPageSrc = strip(read("app/florida-events/[slug]/page.js"));
const eventDoorMatch = eventPageSrc.match(/<aside[\s\S]{0,900}data-event-organizer-door=""[\s\S]{0,900}<\/aside>/)?.[0] || "";
ok(Boolean(eventDoorMatch), "app/florida-events/[slug]/page.js renders data-event-organizer-door <aside>");
ok(eventDoorMatch.includes("Organizing this event?"), "event page organizer door prompts 'Organizing this event?'");
ok(eventDoorMatch.includes('href="/press#submit-event"'), "event page organizer door links to /press#submit-event");
ok(eventDoorMatch.includes("Submit updates or request verification"), "event page organizer door invites updates or verification");
ok(!/rel="[^"]*sponsored/i.test(eventDoorMatch), "internal /press#submit-event organizer link is never marked sponsored");
ok(/minHeight:\s*44/.test(eventDoorMatch), "event page organizer link keeps 44px minimum tap height");

// Render real EndedEvent component via renderToStaticMarkup
const endedMod = await loadComponent(path.join(ROOT, "app/florida-events/[slug]/EndedEvent.js"), ROOT);
const EndedEvent = endedMod.default;
const endedHtml = renderToStaticMarkup(
  React.createElement(EndedEvent, {
    e: {
      slug: "venice-christmas-boat-parade-2026",
      event_name: "Venice Christmas Boat Parade",
      year: 2026,
      city: "Venice",
      state: "FL",
      venue: "Intracoastal Waterway",
      start_date: "2026-12-05",
      end_date: "2026-12-05",
      event_status: "completed",
    },
    upcoming: [],
  })
);
ok(endedHtml.includes('data-event-organizer-door=""'), "rendered EndedEvent includes data-event-organizer-door");
ok(endedHtml.includes("Organizing this event?") && endedHtml.includes('href="/press#submit-event"'), "rendered EndedEvent links organizers to /press#submit-event");
ok(endedHtml.includes("Submit updates or request verification"), "rendered EndedEvent displays update/verification CTA");

// ── 3. Transparency badges & SpeakableSpecification pure builders ──────────
for (const surface of ["press", "reports"]) {
  const liveBadges = buildTransparencyBadges({ surface, asOf: "December 10, 2026" });
  const degradedBadges = buildTransparencyBadges({ surface, asOf: null });
  ok(liveBadges.length === 4, `${surface} buildTransparencyBadges returns 4 badges`);
  ok(liveBadges[0].label === "Last verified" && liveBadges[0].value === "December 10, 2026", `${surface} live transparency badge reports exact asOf date`);
  ok(degradedBadges[0].label === "Refresh cadence" && degradedBadges[0].value === "Updated daily", `${surface} degraded transparency badge omits date rather than inventing one`);
  ok(liveBadges.some((b) => /never for sale/i.test(b.value)), `${surface} transparency badges state rankings are never for sale`);
  for (const b of [...liveBadges, ...degradedBadges]) {
    ok(!DASH.test(b.label) && !DASH.test(b.value), `${surface} transparency badge ${b.id} carries no dashes`);
  }
}

const pressLd = pressPageSchema({ siteUrl: SITE_URL, today: TODAY });
const reportsLd = reportsIndexSchema({ siteUrl: SITE_URL, today: TODAY });
assert.deepEqual(jsonLdProblems(pressLd, "pressPageSchema"), []); checks++;
assert.deepEqual(jsonLdProblems(reportsLd, "reportsIndexSchema"), []); checks++;

const pressNode = pressLd["@graph"].find((n) => n["@type"] === "WebPage");
const reportsNode = reportsLd["@graph"].find((n) => n["@type"] === "CollectionPage");
ok(pressNode?.speakable?.["@type"] === "SpeakableSpecification" && Array.isArray(pressNode.speakable.cssSelector) && pressNode.speakable.cssSelector.length === PRESS_SPEAKABLE_SELECTORS.length, "pressPageSchema includes SpeakableSpecification with cssSelector");
ok(reportsNode?.speakable?.["@type"] === "SpeakableSpecification" && Array.isArray(reportsNode.speakable.cssSelector) && reportsNode.speakable.cssSelector.length === REPORTS_SPEAKABLE_SELECTORS.length, "reportsIndexSchema includes SpeakableSpecification with cssSelector");

// ── 4. Real SSR render of /press and /reports (healthy + degraded) ─────────
const realListings = christmasBrowseListings([], TODAY);
const hr = holidayReportModel(realListings, { today: TODAY });
const li = lightsIndexModel(realListings, { today: TODAY });

const dataOverrides = new Map([
  [path.join(ROOT, "lib/holidayReportData.js"), `export const holidayReportData = async () => globalThis.__wfFlywheelHr;`],
  [path.join(ROOT, "lib/lightsIndexData.js"), `export const lightsIndexData = async () => globalThis.__wfFlywheelLi;`],
]);
const pressMod = await loadComponent(path.join(ROOT, "app/press/page.js"), ROOT, { sourceOverrides: dataOverrides });
const reportsMod = await loadComponent(path.join(ROOT, "app/reports/page.js"), ROOT, { sourceOverrides: dataOverrides });

const prevHr = globalThis.__wfFlywheelHr;
const prevLi = globalThis.__wfFlywheelLi;
try {
  // 4a. Healthy live state
  globalThis.__wfFlywheelHr = { ok: true, today: TODAY, model: hr };
  globalThis.__wfFlywheelLi = { ok: true, today: TODAY, model: li };

  const pressHtml = renderToStaticMarkup(await pressMod.default());
  const reportsHtml = renderToStaticMarkup(await reportsMod.default());

  // JSON-LD inside real rendered HTML must validate cleanly
  const pressLdCheck = htmlJsonLdProblems(pressHtml, "/press");
  ok(pressLdCheck.count >= 1 && pressLdCheck.problems.length === 0, `rendered /press JSON-LD is valid (${pressLdCheck.problems.join("; ")})`);
  const reportsLdCheck = htmlJsonLdProblems(reportsHtml, "/reports");
  ok(reportsLdCheck.count >= 1 && reportsLdCheck.problems.length === 0, `rendered /reports JSON-LD is valid (${reportsLdCheck.problems.join("; ")})`);

  // Verify every SpeakableSpecification cssSelector matches a real DOM element in rendered HTML!
  const pressDom = new JSDOM(pressHtml);
  try {
    for (const sel of PRESS_SPEAKABLE_SELECTORS) {
      ok(Boolean(pressDom.window.document.querySelector(sel)), `/press SpeakableSpecification selector "${sel}" matches a real rendered element`);
    }
    ok(Boolean(pressDom.window.document.querySelector("#submit-event")), "/press renders #submit-event target anchor for /florida-events organizer links");
    ok(Boolean(pressDom.window.document.querySelector("#media-desk")), "/press renders #media-desk verified journalist contact card");
    ok(Boolean(pressDom.window.document.querySelector('[data-methodology-transparency=""]')), "/press renders verified editorial methodology transparency strip");
    ok(Boolean(pressDom.window.document.querySelector('[data-media-contact-card=""]')), "/press renders journalist media-contact card");
    ok(pressHtml.includes("December 10, 2026") && pressHtml.includes(PRESS_EMAIL), "/press rendered HTML shows live verified date and press desk email");
  } finally {
    pressDom.window.close();
  }

  const reportsDom = new JSDOM(reportsHtml);
  try {
    for (const sel of REPORTS_SPEAKABLE_SELECTORS) {
      ok(Boolean(reportsDom.window.document.querySelector(sel)), `/reports SpeakableSpecification selector "${sel}" matches a real rendered element`);
    }
    ok(Boolean(reportsDom.window.document.querySelector('[data-methodology-transparency=""]')), "/reports renders verified editorial methodology transparency strip");
    ok(Boolean(reportsDom.window.document.querySelector('[data-media-contact-card=""]')), "/reports renders media and organizer contact card");
    ok(reportsHtml.includes(`href="${PRESS_SUBMIT_PATH}"`) && reportsHtml.includes(`href="${PRESS_MEDIA_DESK_PATH}"`), "/reports media card links to /press#submit-event and /press#media-desk");
    ok(reportsHtml.includes("December 10, 2026"), "/reports rendered HTML shows live verified date");
  } finally {
    reportsDom.window.close();
  }

  // 4b. Degraded state (AGENTS.md §5: never fabricate dates or zeros)
  globalThis.__wfFlywheelHr = { ok: false, today: null, model: null };
  globalThis.__wfFlywheelLi = { ok: false, today: null, model: null };

  const pressDegraded = renderToStaticMarkup(await pressMod.default());
  const reportsDegraded = renderToStaticMarkup(await reportsMod.default());
  ok(pressDegraded.includes("Refresh cadence") && !pressDegraded.includes("December 10, 2026"), "degraded /press omits fabricated last-verified date");
  ok(reportsDegraded.includes("Refresh cadence") && !reportsDegraded.includes("December 10, 2026"), "degraded /reports omits fabricated last-verified date");
  ok(pressDegraded.includes('id="submit-event"') && pressDegraded.includes('id="media-desk"'), "degraded /press retains #submit-event and #media-desk anchors");
} finally {
  if (prevHr === undefined) delete globalThis.__wfFlywheelHr; else globalThis.__wfFlywheelHr = prevHr;
  if (prevLi === undefined) delete globalThis.__wfFlywheelLi; else globalThis.__wfFlywheelLi = prevLi;
}

console.log(`test-trust-flywheel-wave2: OK — ${checks} assertions (place badge door, active + ended event organizer flywheel -> /press#submit-event, rendered /press & /reports transparency badges, media-contact cards, degraded safety, and SpeakableSpecification DOM parity verified)`);
