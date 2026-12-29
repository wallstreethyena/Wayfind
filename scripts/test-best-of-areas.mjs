#!/usr/bin/env node
// scripts/test-best-of-areas.mjs: the "Best of <area>" vacation pages
// (owner 2026-12-26), lib/bestOfAreas.js + lib/bestOfHoliday.js, drawn by
// app/best-of/[area]/page.js on the Christmas page's shared pieces.
//
// Locks what the owner's rules ask of every card here:
//   - a real, reviewed, licensed photo of that exact place, never a stand in,
//     and never the same photo twice on one page;
//   - one honest button that works (Viator search, hotels and Vrbo nearby, or
//     the place's own Wayfind page); a beach is never sold as bookable;
//   - options in the editors' order, events only from the area's own towns in
//     the next 30 days, a failed event read never breaks the page;
//   - the page renders the Christmas page's pieces with a photo on every card.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { BEST_OF_AREAS, BEST_OF_TABS, BEST_OF_TYPES, bestOfArea, bestOfPath } from "../lib/bestOfAreas.js";
import { bestOfAreaLinks, bestOfFaqSchema, bestOfItemListSchema } from "../lib/bestOfSeo.js";
import { fitSeoTitle } from "../lib/seoTitleFit.js";
import { holidayThemeCss } from "../lib/holidayThemes.js";
import { GUIDES } from "../lib/guides.js";
import { currentGuides } from "../lib/guideLifecycle.js";
import { isSeoRedirectedPath } from "../lib/seoRedirects.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };
process.env.WF_GROUP_PLANS_ENABLED = "1";
process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = "1";
const TODAY = "2026-12-26";
const deps = { resolve: async () => ({ type: "redirect", location: "https://example.com/a.jpg" }), noMemo: true };
const { bestOfHoliday, bestOfEventRows, bestOfPickAction, BEST_OF_COPY, EVENT_DAYS } = await loadComponent(path.join(ROOT, "lib/bestOfHoliday.js"), ROOT);

// Controls: the photo resolver finds a known licensed photo and refuses an unknown name.
const { licensedPhoto } = await loadComponent(path.join(ROOT, "lib/springBreakCategories.js"), ROOT);
ok(licensedPhoto({ kind: "guide", slug: "things-to-do-in-sarasota-florida", name: "Siesta Key" })?.src.startsWith("/guides/picks/"), "control: a reviewed guide photo resolves");
ok(licensedPhoto({ kind: "guide", slug: "things-to-do-in-sarasota-florida", name: "Not a pick" }) === null, "control: a name with no reviewed photo resolves to nothing");

ok(BEST_OF_AREAS.length >= 6 && new Set(BEST_OF_AREAS.map((a) => a.id)).size === BEST_OF_AREAS.length, "six or more areas, each with its own address");
ok(bestOfArea("orlando")?.id === "orlando" && bestOfArea("constructor") === null && bestOfArea("") === null, "an unknown area is no page");

const typeIds = new Set(BEST_OF_TYPES.map((t) => t.id));
const liveGuides = currentGuides(GUIDES) || {};
ok(Object.keys(liveGuides).length > 20 && !liveGuides["not-a-guide"], "control: the live guide list reads");
ok(BEST_OF_AREAS.some((a) => bestOfAreaLinks(a).plan.some((l) => l.href.startsWith("/guides/"))), "control: some area links a live guide");
for (const area of BEST_OF_AREAS) {
  const where = area.id;
  ok(/^[a-z0-9-]+$/.test(area.id) && bestOfPath(area.id) === "/best-of/" + area.id, `${where}: a clean address`);
  ok(area.description.length >= 70 && area.description.length <= 155, `${where}: the description fits a search result (${area.description.length} characters)`);
  const title = fitSeoTitle([area.seoTitle, `Best of ${area.label}`]);
  ok(title.length <= 62 && title.includes(area.label.split(" ")[0]), `${where}: the title fits a search result ("${title}")`);
  ok(area.picks.length >= 8, `${where}: at least eight picks`);
  ok(area.faq.length >= 2 && area.faq.every((f) => f.q.endsWith("?") && f.a.length > 20), `${where}: real questions with answers`);
  ok(area.stayBases.length >= 1 && area.stayBases.every((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng)), `${where}: trip bases for the stay picks`);
  ok(new Set(area.picks.map((p) => p.id)).size === area.picks.length, `${where}: no pick twice`);
  for (const pick of area.picks) {
    const label = `${where}/${pick.id}`;
    ok(typeIds.has(pick.type) && pick.type !== "events", `${label}: a real category`);
    ok(pick.why && pick.why.length <= 170 && !/[—–]/.test(pick.why), `${label}: one short line on why, no dashes`);
    ok(pick.photoRef?.kind === "guide" && licensedPhoto(pick.photoRef), `${label}: a reviewed, licensed photo of the place`);
    // Booking integrity: a beach is never sold as a ticket or a tour.
    if (/beach/i.test(pick.chip) || /beach$/i.test(pick.name)) ok(pick.go !== "tickets" && pick.go !== "tours", `${label}: a beach is never sold as bookable`);
    if (pick.go === "tickets" || pick.go === "tours") ok(typeof pick.q === "string" && pick.q.length > 3, `${label}: a Viator search with words`);
    if (pick.go === "stay") ok(Number.isFinite(pick.lat) && Number.isFinite(pick.lng), `${label}: hotels need a point`);
    if (pick.go === "place") ok(/^ChIJ[A-Za-z0-9_-]{10,}$/.test(pick.placeId), `${label}: a Wayfind place page`);
    const action = bestOfPickAction(area, pick, { today: TODAY });
    ok(action, `${label}: the button builds`);
    if (action.cta) ok(/^\/(?:api\/(?:viator|hotels|commerce)\/go\?|hotels-nearby\?)/.test(action.cta.href), `${label}: the button goes through our own route (${action.cta.href.slice(0, 40)})`);
  }

  const page = await bestOfHoliday(area, { today: TODAY, curated: [], photoDeps: deps });
  ok(page.picks.length === area.picks.length, `${where}: every pick becomes a card (${page.picks.length} of ${area.picks.length})`);
  const srcs = page.rows.flatMap((r) => r.photos.map((p) => p.src));
  ok(new Set(srcs).size === srcs.length, `${where}: never the same photo on two cards`);
  ok(page.rows.every((r) => r.photos.length === 1 && r.photos[0].credit && r.photos[0].license), `${where}: every card has its own photo with its credit and licence`);
  ok(page.topPicks.length >= 3 && page.topPicks.every((r) => r.cta?.kind === "affiliate" && !/hotels/.test(r.cta.href)), `${where}: top picks are tickets and tours (${page.topPicks.length})`);
  ok(page.types.length >= 4 && page.tabs.length >= 3 && page.areas.length >= 1, `${where}: Filters, the menu strip and towns to choose from`);
  ok(page.stays.length >= 1 && page.stays.every((s) => s.hotels?.href), `${where}: where to stay, with hotel links`);
  const links = bestOfAreaLinks(area, { published: new Set(["/things-to-do/" + area.landing]) });
  ok(links.areas.length === BEST_OF_AREAS.length - 1 && links.plan.some((l) => l.href === "/plan-my-day"), `${where}: links to the other areas and the planner`);
  ok(links.plan.filter((l) => l.href.startsWith("/guides/")).every((l) => liveGuides[l.href.slice(8)] && !isSeoRedirectedPath(l.href)), `${where}: links only live guides, never a withheld or redirected one`);
  ok(!area.landing || links.plan.some((l) => l.href === "/things-to-do/" + area.landing), `${where}: links the ranked list when that page is live`);
  ok(!links.plan.some((l) => l.href === "/restaurants/" + area.landing), `${where}: never links a ranked list that is not live`);
  const list = bestOfItemListSchema(area, page.picks, "https://www.gowayfind.com");
  ok(list.itemListElement.length === page.picks.length && list.itemListElement.every((i) => i.url.startsWith("https://www.gowayfind.com/")), `${where}: the ItemList names every pick`);
  ok(bestOfFaqSchema(area.faq).mainEntity.length === area.faq.length, `${where}: the FAQ markup matches the questions shown`);
}

// Events: the area's own towns, the next 30 days, soonest first, each once.
const area = bestOfArea("sarasota");
const ev = (over) => ({ event_id: "e1", slug: "e1", event_name: "Bayfront Art Fair", event_status: "scheduled", start_date: "2026-12-28", end_date: "2026-12-28",
  city: "Sarasota", state: "FL", venue: "Bayfront Park", source_tier: 1, verification_confidence: "high", card_hook: "Art by the bay.", description: "An art fair.",
  official_url: "https://example.org/fair", category: "festival", ...over });
const curated = [
  ev({}),
  ev({ event_id: "e2", slug: "e2", event_name: "Siesta Sand Show", city: "Siesta Key", start_date: "2026-12-27", end_date: "2026-12-27" }),
  ev({ event_id: "e3", slug: "e3", event_name: "Tampa Thing", city: "Tampa" }),
  ev({ event_id: "e4", slug: "e4", event_name: "Old Fair", start_date: "2026-12-01", end_date: "2026-12-02" }),
  ev({ event_id: "e5", slug: "e5", event_name: "Far Off Fair", start_date: "2027-03-01", end_date: "2027-03-02" }),
  ev({ event_id: "e6", slug: "e6", event_name: "Bayfront Art Fair" }),
];
// The eligibility filter also reads the current clock. Keep it on the
// same Eastern day as the fixture's 30-day window, including after Dec 27.
const NativeDate = globalThis.Date;
const fixtureTime = NativeDate.parse(TODAY + "T15:00:00Z");
let withEvents;
globalThis.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [fixtureTime])); }
  static now() { return fixtureTime; }
};
try {
  const soon = bestOfEventRows(area, curated, { today: TODAY });
  ok(soon.map((r) => r.name).join("|") === "Siesta Sand Show|Bayfront Art Fair", `events: the area's towns, the next ${EVENT_DAYS} days, soonest first, each once (got ${soon.map((r) => r.name).join("|")})`);
  ok(soon.every((r) => r.types.includes("events") && r.tabs.includes("soon") && r.eventHref?.startsWith("/florida-events/")), "events: filed under Coming up soon, with their event page");
  withEvents = await bestOfHoliday(area, { today: TODAY, curated, photoDeps: deps });
  ok(withEvents.rows.filter((r) => !r.isPlace).length === 2 && withEvents.tabs.some((t) => t.id === "soon") && withEvents.types.some((t) => t.id === "events"), "events join the list, the menu strip and Filters");
  const broken = await bestOfHoliday(area, { today: TODAY, curated: null, photoDeps: deps }).catch(() => null);
  ok(broken && broken.picks.length === area.picks.length, "a failed event read leaves the editors' picks standing");
} finally { globalThis.Date = NativeDate; }
// Outside the frozen clock: a passed `today` alone must keep an event the
// wall clock has already passed (bestOfEventRows hands that day to isEligible).
ok(bestOfEventRows(area, curated, { today: TODAY }).some((r) => r.name === "Siesta Sand Show"), "a frozen today keeps an event the wall clock has already passed");

// The page: the Christmas page's pieces, in its order, with a photo on every card.
const { default: HolidayPage } = await loadComponent(path.join(ROOT, "app/components/HolidayPage.js"), ROOT);
const data = withEvents;
const doc = new JSDOM(renderToStaticMarkup(createElement(HolidayPage, {
  theme: "best-of", path: "/best-of/sarasota", surface: "best_of_area", title: area.title, summary: area.summary, share: createElement("button", { type: "button" }, "Share"),
  picks: data.topPicks, picksFallback: area.label, group: { title: "Vote", sub: "Sub" }, browse: { rows: data.rows, types: data.types, tabs: data.tabs, areas: data.areas, copy: BEST_OF_COPY, hashPrefixes: ["bo-"] },
}))).window.document;
const ORDER = [".wf-topbar", ".xm-hero h1", "[data-holiday-tickets]", "#xm-top-picks", ".xm-lede", ".xm-ask", ".xm-share", ".wf-pwf", ".xm-temporal-bar", ".xm-controls", "#wf-hp-filters", ".xm-map-toggle", ".xm-grid"];
const nodes = ORDER.map((sel) => [sel, doc.querySelector(sel)]);
for (const [sel, node] of nodes) ok(node, `page: has ${sel}`);
for (let i = 1; i < nodes.length; i += 1) ok(nodes[i - 1][1].compareDocumentPosition(nodes[i][1]) & 4, `page: ${nodes[i][0]} comes after ${nodes[i - 1][0]}, as on Christmas`);
ok(doc.querySelector("main").getAttribute("data-holiday-theme") === "best-of" && holidayThemeCss("best-of").includes('[data-holiday-theme="best-of"]'), "page: its own theme, scoped to the page");
ok(doc.querySelectorAll(".xm-grid .xm-card").length === Math.min(24, data.rows.length), "page: the cards render with the page");
ok([...doc.querySelectorAll(".xm-grid .xm-card")].every((card) => card.querySelector(".xm-slide img, [data-event-tile]")), "page: every card shows its photo or the designed tile, never a blank box");
ok([...doc.querySelectorAll(".xm-grid a.xm-buy[href^='/api/']")].every((a) => a.relList.contains("sponsored")), "page: partner buttons are marked sponsored");
ok(!/Full event page/.test([...doc.querySelectorAll(".xm-card")].filter((c) => !c.id.includes("bo-ev-")).map((c) => c.textContent).join(" ")), "page: a place card never offers a \"Full event page\" link");
ok(doc.querySelectorAll(".xm-temporal-btn").length === data.tabs.length + 1, "page: the menu strip shows every quick choice");
ok(BEST_OF_TABS.every((t) => !/—/.test(t.label)), "tabs read plainly");
const homeLinks = [...doc.querySelectorAll("a[data-option-provider='vrbo']")];
ok(homeLinks.length >= 1, "control: a stay card renders its Vrbo homes link");
ok(homeLinks.every((a) => /^Vacation homes on Vrbo near .+, opens in a new tab$/.test(a.getAttribute("aria-label"))), "page: a screen reader hears vacation homes, never \"Tickets at Vrbo homes\"");

console.log(`test-best-of-areas: OK (${n} assertions; ${BEST_OF_AREAS.map((a) => a.id + " " + a.picks.length).join(", ")} picks)`);
