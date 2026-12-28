// scripts/test-event-detail-standard.mjs: the event detail page standard.
//
// Owner 2026-12-24, on his iPhone (Lights in Bloom at Selby Gardens): "hotels
// twice" and "go back to wayfind twice ... both buttons do the same thing and
// this details page feels crowded", then "I need to address the page detail
// page standard so it does not feel crowded like this and it is valuable".
// Rules: docs/event-detail-page-standard.md.
//
//   1. ONE stay section. The hotel cards render INSIDE the stay box (one
//      heading, one id="event-stays"), never as a second block beside it.
//      Executed: EventStays is CALLED with a stubbed inventory and rendered.
//   2. Without hotel cards the box still renders alone (no empty rail, no
//      error line), and the tracked hotel + Vrbo buttons survive both modes.
//   3. ONE way home per event header: /florida-events/[slug] drops the logo
//      link and the extra "Florida Events" pill; /events/[city]/[slug] keeps its
//      logo as its only link to "/". Executed for the shared header.
// Red-proved below: cards drawn beside the box, and the logo put back.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error("test-event-detail-standard: FAIL - " + m); process.exit(1); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1").replace(/\{\s*\}/g, "");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const count = (s, rx) => (s.match(rx) || []).length;

// ── 1 + 2. one stay section (executed) ───────────────────────────────────
const STAYS = path.join(ROOT, "app/components/EventStays.js");
const CACHED = path.join(ROOT, "lib/eventStaysCached.js");
const hotel = (i) => ({
  id: "ChIJfixtureHotel" + i, name: "Fixture Hotel " + i, category: "hotels", primaryCategory: "hotels",
  lat: 27.33 + i / 1000, lng: -82.54, rating: 4.6, reviews: 900 + i, score: 88,
  photos: ["/api/photo?ref=fixture" + i], photo: "/api/photo?ref=fixture" + i, detailHref: "/p/ChIJfixtureHotel" + i,
});
function inventory(places, unavailable = false) {
  return new Map([[CACHED, `export async function cachedEventStays() { return ${JSON.stringify({ places, unavailable })}; }\n`]]);
}
const box = {
  href: "/hotels-nearby?lat=27.33&lng=-82.54&checkin=2026-12-26&checkout=2026-12-27",
  venue: "Marie Selby Botanical Gardens", nights: "Sat, Dec 26 to Sun, Dec 27", surface: "florida_event_stay", contentId: "fixture-event",
  homes: { href: "/api/hotels/go?mode=vrbo&market=sarasota", market: "Sarasota" }, homesSurface: "florida_event_homes",
};
async function renderStays(places, { unavailable = false, overrides } = {}) {
  const sourceOverrides = overrides || inventory(places, unavailable);
  const mod = await loadComponent(STAYS, ROOT, { sourceOverrides });
  const el = await mod.default({ lat: 27.33, lng: -82.54, venue: box.venue, stayDates: { checkin: "2026-12-26", checkout: "2026-12-27" }, skipPlaceCardCss: true, box });
  return renderToStaticMarkup(el);
}
function staySectionProblems(html) {
  const out = [];
  if (count(html, /data-wf-stay-nearby="1"/g) !== 1) out.push("expected exactly one stay box, found " + count(html, /data-wf-stay-nearby="1"/g));
  if (count(html, /id="event-stays"/g) !== 1) out.push("expected exactly one id=\"event-stays\", found " + count(html, /id="event-stays"/g));
  if (count(html, /data-event-section="Nearby stays"/g) !== 1) out.push("the section menu must list Nearby stays once");
  const boxOpen = html.indexOf("data-wf-stay-nearby");
  const boxEnd = html.lastIndexOf("</aside>");
  const rail = html.indexOf("wf-event-place-rail");
  if (rail !== -1 && (rail < boxOpen || rail > boxEnd)) out.push("the hotel cards render outside the stay box");
  if (!html.includes('data-wf-stay-option="hotels"') || !html.includes(box.href.replace(/&/g, "&amp;"))) out.push("the tracked hotels button is missing");
  if (!html.includes('data-wf-stay-option="vacation_homes"') || !html.includes(box.homes.href.replace(/&/g, "&amp;"))) out.push("the Vrbo homes button is missing");
  return out;
}

const merged = await renderStays([hotel(1), hotel(2), hotel(3)]);
ok(staySectionProblems(merged).length === 0, "with hotels nearby: " + staySectionProblems(merged).join("; "));
ok(/data-wf-stay-merged="1"/.test(merged) && /wf-event-place-rail/.test(merged), "with hotels nearby, the cards render inside the merged stay box");
ok(merged.includes("Fixture Hotel 1"), "PROBE: the stubbed inventory reached the rendered cards");
ok(!/Photos, scores and a booking button/.test(merged), "the merged box drops the long option card that described the cards it now shows");
ok(count(merged, /<h2[\s>]/g) <= 2, "one box heading plus at most the rail's own small heading");

const none = await renderStays([]);
ok(staySectionProblems(none).length === 0, "with no hotels nearby: " + staySectionProblems(none).join("; "));
ok(!/wf-event-place-rail/.test(none) && !/temporarily unavailable/.test(none), "no hotels nearby leaves the plain box, no empty rail");
const down = await renderStays([hotel(1)], { unavailable: true });
ok(staySectionProblems(down).length === 0 && !/temporarily unavailable/.test(down), "a failed inventory read leaves the plain box, no error line");

// Red-prove 1: a copy of EventStays that draws the cards BESIDE the box.
{
  const src = read("app/components/EventStays.js");
  const target = "return <StayNearbyBox {...box} cards={cards} sectionId=\"event-stays\" sectionName=\"Nearby stays\" />;";
  ok(src.includes(target), "PROBE: the merged return is where this guard expects it");
  const bad = src.replace(target, "return <>{cards ? <section id=\"event-stays\" data-event-section=\"Nearby stays\">{cards}</section> : null}<StayNearbyBox {...box} sectionId=\"event-stays\" sectionName=\"Nearby stays\" /></>;");
  const overrides = inventory([hotel(1), hotel(2)]);
  overrides.set(STAYS, bad);
  const html = await renderStays(null, { overrides });
  ok(staySectionProblems(html).length > 0, "RED-PROOF: hotel cards drawn beside the box must fail this guard");
}

// EventWhere wires the merged section: every EventStays that can meet a stay
// link gets box=, and every lone box carries the section id.
{
  const where = strip(read("app/components/EventWhere.js"));
  const stays = where.match(/<EventStays[\s\S]*?\/>/g) || [];
  ok(stays.length >= 1, "PROBE: EventWhere renders <EventStays>");
  ok(stays.some((el) => /\bbox=\{stayBox\}/.test(el)), "EventWhere hands the stay box to <EventStays> (box={stayBox})");
  ok(stays.every((el) => /\bbox=\{stayBox\}/.test(el) || /stayDates=\{null\}/.test(el)), "an <EventStays> without the box only renders where no stay link exists");
  const boxes = where.match(/<StayNearbyBox[\s\S]*?\/>/g) || [];
  ok(boxes.length >= 1 && boxes.every((el) => /sectionId="event-stays"/.test(el)), "every lone stay box in EventWhere is the page's one stay section");
}

// ── 3. one way home per event header ─────────────────────────────────────
{
  const curated = strip(read("app/florida-events/[slug]/page.js"));
  ok(/<EditorialStandard[\s\S]*?brandLink=\{false\}/.test(curated), "/florida-events/[slug] passes brandLink={false}");
  ok(/homeLink=\{<ReturnToWayfind\b/.test(curated), "/florida-events/[slug] keeps Back to Wayfind as its one way home");
  ok(!/backExtra=\{/.test(curated), "/florida-events/[slug] keeps one back link in its header (no backExtra pill)");
  ok(/href="\/florida-events"/.test(curated), "the Florida Events list stays linked further down the page");

  const Mod = await loadComponent(path.join(ROOT, "app/components/EditorialStandard.js"), ROOT);
  // The header is the brand row up to the hero overview ("Fixture" below).
  const header = (html) => { const from = html.indexOf('class="wf-event-brand"'); const to = html.indexOf(">Fixture<", from); return from < 0 ? "" : html.slice(from, to < 0 ? html.length : to); };
  const props = (extra) => ({ title: "Fixture event", heroSrc: "/fixture.jpg", overview: React.createElement("div", null, "Fixture"), where: React.createElement("section", null, "Where it is"),
    homeLink: React.createElement("a", { href: "/" }, "‹ Back to Wayfind"), headerAction: React.createElement("a", { href: "/favorites" }, "Your saves"), ...extra });
  const eventHtml = renderToStaticMarkup(React.createElement(Mod.default, props({ brandLink: false })));
  const eh = header(eventHtml);
  ok(eh.length > 30, "PROBE: the shared header rendered");
  ok(count(eh, /href="\/"/g) === 1 && !/aria-label="Wayfind home"/.test(eh), "an event header has exactly one link home (Back to Wayfind, no logo link)");
  // Red-prove 3: the default (logo on) gives two ways home.
  const twice = header(renderToStaticMarkup(React.createElement(Mod.default, props({}))));
  ok(count(twice, /href="\/"/g) === 2, "RED-PROOF: the logo plus Back to Wayfind is two ways home, which this guard catches");

  const provider = strip(read("app/events/[city]/[slug]/page.js"));
  const navOpen = provider.indexOf('<nav style={{ display: "flex"');
  const nav = provider.slice(navOpen, provider.indexOf("</nav>", navOpen));
  ok(navOpen > -1 && count(nav, /href="\/"/g) === 1, "/events/[city]/[slug] header has exactly one link home");
}

console.log("test-event-detail-standard: OK (" + n + " checks; EventStays executed with 3, 0 and failed inventories; shared header rendered with and without the logo)");
