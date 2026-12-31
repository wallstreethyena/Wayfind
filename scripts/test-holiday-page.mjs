#!/usr/bin/env node
// THE SHARED HOLIDAY PAGE (app/components/HolidayPage.js), rendered for real.
// Owner 2026-12-24: every holiday page looks and works like Christmas in
// Florida; only the theme and the picks change. This renders each page's body
// from its own data and checks the same pieces, in the same order, with a photo
// on every card, plus the map's town pins.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { VALENTINES_COPY, valentinesHoliday } from "../lib/valentinesHoliday.js";
import { SPRING_BREAK_COPY, springBreakHoliday } from "../lib/springBreakHoliday.js";
import { HALLOWEEN_COPY, halloweenHoliday } from "../lib/halloweenHoliday.js";
import { halloweenHauntModel } from "../lib/halloweenHauntVault.js";
import { withHalloweenTours } from "../lib/halloweenTours.js";
import { valentinesModel } from "../lib/valentines.js";
import { springBreakModel } from "../lib/springBreak.js";
import { springBreakSections, springBreakTopPicks } from "../lib/springBreakCategories.js";
import { HOLIDAY_THEMES, holidayThemeCss } from "../lib/holidayThemes.js";
import { SPRING_BREAK_DOODLES_SVG } from "../lib/springBreakDoodles.js";
import { SB_BACKDROP_CSS, SB_BACKDROP_LAYERS } from "../lib/springBreakBackdrop.js";
import { VALENTINES_DOODLES_SVG } from "../lib/valentinesDoodles.js";
import { FESTIVALS_COPY, festivalsHoliday } from "../lib/festivalsHoliday.js";
import { festivalsModel } from "../lib/festivals.js";
import { floridaTown, townPins } from "../lib/floridaTownPoints.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };
// Group Vote reads its flags when it renders; production has both on.
process.env.WF_GROUP_PLANS_ENABLED = "1";
process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = "1";

const TODAY = "2026-12-24";
const NOW = new Date("2026-12-24T17:00:00Z");
const deps = { resolve: async () => ({ type: "redirect", location: "https://example.com/a.jpg" }), noMemo: true };
const dead = { resolve: async () => ({ type: "missing" }), findFree: async () => null, noMemo: true };
const event = (over) => ({
  event_id: "t-1", slug: "t-1", event_name: "Test Arts Festival", event_status: "scheduled", start_date: "2027-02-13", end_date: "2027-02-14", start_time: null,
  city: "Tampa", state: "FL", venue: "Curtis Hixon Park", source_tier: 1, verification_confidence: "high", card_hook: "Two days of art.", description: "A two day arts festival by the river.",
  official_url: "https://example.org/festival", category: "festival", hero_image: "/api/photo?place=ChIJaaaaaaaaaaaaaaaaaaaa", ...over,
});
const vday = [event({})];
const spring = [event({ event_id: "t-2", slug: "t-2", start_date: "2027-03-13", end_date: "2027-03-14" })];
const vm = valentinesModel(vday, TODAY, { now: NOW });
const sm = springBreakModel(spring, TODAY, { now: NOW });
const hm = await withHalloweenTours(halloweenHauntModel({ now: "2026-12-24T12:00:00-05:00" }), { env: {} });
const v = await valentinesHoliday(vm, vday, { photoDeps: deps });
const s = await springBreakHoliday(sm, spring, { photoDeps: deps });
const h = halloweenHoliday(hm);
const { FALL_COPY, fallHoliday, fallSeason } = await loadComponent(path.join(ROOT, "lib/fallHoliday.js"), ROOT);
const f = await fallHoliday({ today: TODAY, rows: [], photoDeps: deps });
const festRows = [
  event({ event_id: "gasparilla-pirate-fest-2027", slug: "g-1", event_name: "Gasparilla Pirate Fest 2027", start_date: "2027-01-30", end_date: "2027-01-30", subcategory: "parade", is_free: true }),
  event({ event_id: "f-2", slug: "f-2", event_name: "Test Seafood Festival", start_date: "2027-02-06", end_date: "2027-02-07", city: "Miami", category: "food", official_event_url: "https://example.org/f2", official_ticket_url: "https://tickets.example.org/f2", ticket_status: "on_sale", link_ok: true }),
  event({ event_id: "f-3", slug: "f-3", event_name: "Test Music Festival", start_date: "2027-03-06", end_date: "2027-03-07", city: "Orlando", category: "music" }),
];
const fm = { ...festivalsModel(festRows, TODAY, { now: NOW }), curatedRows: festRows };
const fe = await festivalsHoliday(fm, { photoDeps: deps });
const PAGES = [
  ["festivals", fe, fe.picks, FESTIVALS_COPY],
  ["fall", f, f.picks, FALL_COPY],
  ["valentines", v, v.picks, VALENTINES_COPY],
  ["spring-break", s, springBreakTopPicks(springBreakSections(sm, { curatedRows: spring, today: TODAY })), SPRING_BREAK_COPY],
  ["halloween", h, h.picks, HALLOWEEN_COPY],
];

const { default: HolidayPage } = await loadComponent(path.join(ROOT, "app/components/HolidayPage.js"), ROOT);
const render = (theme, data, picks, copy) => new JSDOM(renderToStaticMarkup(createElement(HolidayPage, {
  theme, path: "/x", surface: "test", title: "Title", summary: "Summary", share: createElement("button", { type: "button" }, "Share"),
  picks, picksFallback: "Pick", group: { title: "Vote", sub: "Sub" }, browse: { rows: data.rows, types: data.types, tabs: data.tabs, areas: data.areas, copy },
}, createElement("p", null, "After")))).window.document;

// The Christmas order, top to bottom.
const ORDER = [".wf-topbar", ".xm-hero h1", "[data-holiday-tickets]", "#xm-top-picks", ".xm-lede", ".xm-ask", ".xm-share", ".wf-pwf", ".xm-temporal-bar", ".xm-controls", "#wf-hp-filters", ".xm-map-toggle", ".xm-count-inline", ".xm-grid"];
for (const [theme, data, picks, copy] of PAGES) {
  const doc = render(theme, data, picks, copy);
  const nodes = ORDER.map((sel) => [sel, doc.querySelector(sel)]);
  for (const [sel, node] of nodes) ok(node, `${theme}: has ${sel}`);
  for (let i = 1; i < nodes.length; i += 1) {
    const rel = nodes[i - 1][1].compareDocumentPosition(nodes[i][1]);
    ok(rel & 4 /* FOLLOWING */, `${theme}: ${nodes[i][0]} comes after ${nodes[i - 1][0]}, as on Christmas`);
  }
  ok(doc.querySelectorAll("h1").length === 1, theme + ": one page title");
  const tabs = [...doc.querySelectorAll(".xm-temporal-btn")];
  ok(tabs.length === data.tabs.length + 1 && tabs[0].getAttribute("aria-pressed") === "true" && tabs[0].textContent.includes(`(${data.rows.length})`), theme + ": the menu opens on everything, with counts");
  ok(data.types.length >= 2 && data.areas.length >= 3, theme + ": Filters has kinds and areas to choose from");
  ok(doc.querySelectorAll(".xm-grid .xm-card").length === Math.min(24, data.rows.length), theme + ": cards render with the page, 24 at a time");
  ok(data.rows.every((row) => row.photos.every((p) => p.src && p.context !== "illustration")) && data.rows.some((row) => row.photos.length), theme + ": cards show their own photos, never a stand in picture");
  ok([...doc.querySelectorAll(".xm-grid .xm-card")].every((card) => card.querySelector(".xm-slide img, [data-event-tile]")), theme + ": a card with no photo of its own shows the designed tile, never a blank box");
  ok(!/Illustrative photo/.test(doc.querySelector(".xm-grid").textContent), theme + ": no card is labelled Illustrative photo");
  ok(data.rows.every((row) => row.photos.every((p) => !p.src.startsWith("/api/photo?") || p.src.includes("nospend=1"))), theme + ": no photo can spend");
  ok(new Set(data.rows.map((r) => r.id)).size === data.rows.length, theme + ": no card twice");
  ok(!/may earn a commission/i.test(doc.querySelector(".xm-grid").textContent), theme + ": no commission line on a card");
  ok([...doc.querySelectorAll('.xm-grid a.xm-buy[href^="/api/"]')].every((a) => a.relList.contains("sponsored")), theme + ": partner buttons are marked sponsored");
}

const { HolidaySchema } = await loadComponent(path.join(ROOT, "app/components/HolidayPage.js"), ROOT);
const schema = new JSDOM(renderToStaticMarkup(createElement(HolidaySchema, { data: [{ "@context": "https://schema.org", "@type": "BreadcrumbList" }, { "@context": "https://schema.org", "@type": "ItemList", name: "</script>" }] }))).window.document;
ok([...schema.querySelectorAll('script[type="application/ld+json"]')].map((el) => JSON.parse(el.textContent)["@type"]).join() === "BreadcrumbList,ItemList", "each schema document has its own script, and text can never close it");

// Photos (owner 2026-12-24): a venue photo the store cannot serve leaves the card
// with no photo, so it shows the designed tile. Never a stock picture or a city photo.
const gone = (await valentinesHoliday(vm, vday, { photoDeps: dead })).rows.find((r) => r.id === "t-1");
ok(gone.photos.length === 0, "a missing venue photo leaves the designed tile, never a stand in picture");
const kept = v.rows.find((r) => r.id === "t-1");
ok(kept.photos[0].context === "venue" && kept.photos[0].src.includes("nospend=1"), "control: a venue photo the store holds is used");

// The theme only paints. (Layout is checked by check-holiday-page-standard.)
for (const name of Object.keys(HOLIDAY_THEMES)) ok(holidayThemeCss(name).includes(`[data-holiday-theme="${name}"]`), name + " theme is scoped to its own page");

// The Valentine's wallpaper (owner 2026-12-24): his doodle reference, our own drawing, on rose.
const wall = new JSDOM(VALENTINES_DOODLES_SVG, { contentType: "image/svg+xml" }).window.document.documentElement;
ok(wall.nodeName === "svg" && wall.querySelectorAll(":scope > g").length >= 12 && holidayThemeCss("valentines").includes(encodeURIComponent(VALENTINES_DOODLES_SVG)), "the Valentine's page draws the full doodle set, and the art is valid");
ok(holidayThemeCss("valentines").includes("background-size:480px 560px;opacity:0.24") && !holidayThemeCss("fall").includes("background-size:480px"), "only the Valentine's page uses its own tile");

// Spring Break (owner 2026-12-24): beach icons burnt into the sunset, a banner plane and a rolling sea.
const beach = new JSDOM(SPRING_BREAK_DOODLES_SVG, { contentType: "image/svg+xml" }).window.document.documentElement;
ok(beach.nodeName === "svg" && beach.querySelectorAll(":scope > g[transform]").length >= 18 && holidayThemeCss("spring-break").includes(encodeURIComponent(SPRING_BREAK_DOODLES_SVG)), "the Spring Break page draws the full set of beach icons, and the art is valid");
const { default: SpringBreakSky } = await loadComponent(path.join(ROOT, "app/components/SpringBreakSky.js"), ROOT);
const sky = renderToStaticMarkup(createElement(SpringBreakSky));
ok(sky.includes('aria-hidden="true"') && sky.includes("SPRING BREAK IN FLORIDA") && sky.includes("pointer-events:none"), "the banner plane is decoration: hidden from screen readers and never catches a tap");
for (const [what, css] of [["sky", sky], ["sea", SB_BACKDROP_CSS]]) {
  ok(/prefers-reduced-motion:reduce\)\{[^@]*animation:none/.test(css), `the ${what} holds still for anyone who asks for less motion`);
  ok([...css.matchAll(/@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})+)\}/g)].every(([, frames]) => !/(?:left|top|width|height|background|margin)[\w-]*:/.test(frames)), `the ${what} moves with transforms only, so scrolling stays smooth`);
}
const seaPage = render("spring-break", s, [], SPRING_BREAK_COPY);
ok(SB_BACKDROP_LAYERS.every((layer) => seaPage.querySelector("." + layer.split(" ").join("."))?.getAttribute("aria-hidden") === "true"), "every part of the sea is drawn and hidden from screen readers");

// Map: a town centre is one pin per town and says so; an unknown town is never guessed.
ok(floridaTown("Ybor City, Tampa").name === "Tampa" && floridaTown("Panama City Beach, FL Panhandle").name === "Panama City Beach", "a part of town and a longer label resolve to the town");
ok(floridaTown("Springfield") === null && floridaTown("") === null && floridaTown("constructor") === null, "an unknown town gets no pin");
const pins = townPins(h.rows);
ok(pins.length >= 5 && pins.reduce((sum, p) => sum + p.plans.length, 0) === h.rows.length, `every ghost tour is on the map (${pins.length} towns)`);
ok(new Set(pins.map((p) => p.lat + "," + p.lng)).size === pins.length, "one pin per town, never a stack of pins on one spot");

ok(fallSeason("2026-11-30").year === 2026 && fallSeason("2026-12-01").year === 2027, "the fall page turns to next season on December 1");

console.log(`test-holiday-page: OK (${n} assertions; ${PAGES.map(([t, d]) => `${t} ${d.rows.length}`).join(", ")} cards)`);
