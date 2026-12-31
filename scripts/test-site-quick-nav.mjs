#!/usr/bin/env node
/**
 * test-site-quick-nav — the "This weekend" + holiday row on every page, the
 * /this-weekend page it opens, and "More to do near here, with tickets" on
 * live event pages with no partner picks (owner 2026-12-18, drop-off study).
 *
 * Dec 1 to 18, two in three real visitors landed on one free event page from
 * Google and 84% never opened a second page; the selling homepage only reached
 * people who typed gowayfind.com. The owner asked for a "This weekend" button
 * in the top menu of every page, New Year's, Valentine's and Spring Break
 * buttons across the site, and something to book on every event page.
 *
 * Locks, by CALLING lib/siteQuickNav.js and lib/eventNearbyPicks.js and
 * RENDERING the real SiteQuickNav component:
 *   1. quickNavItems: "This weekend" always first and primary; each holiday
 *      link shows through its day and is gone the day after; a bad day keeps
 *      every link (never an empty row);
 *   2. quickNavHidden: "/", "/p/<id>", embeds, API and email routes never draw
 *      the row; event, holiday and city pages do (negative control);
 *   3. every link points at a real app route;
 *   4. SiteQuickNav renders one 44px link per item with data-wf-quick-nav,
 *      marks the current page, and draws nothing for no items;
 *   5. wiring: the root layout draws the row before <main> with today's items,
 *      the start page draws it with `always`, /this-weekend renders the same
 *      selling page with canonical "/";
 *   6. More to do near here: with the more surface, every partner option books
 *      through our /go route with surface event_more_nearby (never the ended
 *      page's surface), at most EVENT_MORE_MAX, never the event itself; the
 *      intro says the event is free only when it is; the event page uses it
 *      only when the partner shelf is empty and the event is not sold out;
 *   7. the row is not sticky (owner 2026-11-25).
 */
import { readFileSync, existsSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const read = (p) => readFileSync(REPO + p, "utf8");

// Hermetic: no network, no Supabase, no PostHog.
globalThis.fetch = async () => { throw new Error("network disabled in test"); };
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];

const { THIS_WEEKEND_PATH, QUICK_NAV_ITEMS, quickNavItems, quickNavHidden, quickNavCurrent } = await import(REPO + "lib/siteQuickNav.js");

// 1. Which links show on which day.
const keys = (d) => quickNavItems(d).map((it) => it.key).join(",");
ok(keys("2026-12-18") === "weekend,christmas,new-years,festivals,valentines,spring-break", "Dec 18 shows all six links (" + keys("2026-12-18") + ")");
ok(keys("2026-12-25") === "weekend,christmas,new-years,festivals,valentines,spring-break", "Christmas Day still shows Christmas");
ok(keys("2026-12-26") === "weekend,new-years,festivals,valentines,spring-break", "Dec 26 drops Christmas (" + keys("2026-12-26") + ")");
ok(keys("2027-01-02") === "weekend,festivals,valentines,spring-break", "Jan 2 drops New Year's (" + keys("2027-01-02") + ")");
ok(keys("2027-02-15") === "weekend,festivals,spring-break", "Feb 15 drops Valentine's (" + keys("2027-02-15") + ")");
ok(keys("2027-05-01") === "weekend,festivals", "May 1 keeps This weekend and the year-round Festivals page (" + keys("2027-05-01") + ")");
ok(quickNavItems("not a day").length === QUICK_NAV_ITEMS.length && quickNavItems(undefined).length === QUICK_NAV_ITEMS.length, "a bad day keeps every link (never an empty row)");
const first = quickNavItems("2026-12-18")[0];
ok(first.key === "weekend" && first.href === THIS_WEEKEND_PATH && first.primary === true && first.label === "This weekend", "This weekend is first, primary and opens " + THIS_WEEKEND_PATH);
ok(quickNavItems("2026-12-18").slice(1).every((it) => it.primary === false), "only This weekend is primary");

// 2. Where the row draws.
for (const p of ["/", "/p/abc123", "/embed", "/embed/x", "/api/x", "/email/x", "/go/florida", "/bell-estates", ""]) ok(quickNavHidden(p), "no row on " + JSON.stringify(p));
// The start page is prerendered as "/start" and hydrates at "/" (middleware
// rewrite): the layout's row must decide the same for both, or hydration fails
// (#418) and the whole page is rebuilt on the client (phone lab, Dec 26).
ok(quickNavHidden("/start") === quickNavHidden("/") && quickNavHidden("/start") === true, "the layout row makes the same (hidden) choice for /start and /");
// The app home is prerendered (force-static ISR) with the internal pathname
// "/index" and hydrates at "/": the same rule, or the chips are in the server
// HTML, vanish on hydration and push search and Group Vote up (live Dec 30).
ok(quickNavHidden("/index") === quickNavHidden("/") && quickNavHidden("/index") === true, "the layout row makes the same (hidden) choice for /index (ISR prerender of the app home) and /");
ok(quickNavHidden("/indexes") === false && quickNavHidden("/index/x") === false, "control: only the exact /index path is the app home");
ok(quickNavCurrent("/start") === quickNavCurrent("/"), "the start page's own row marks the same item on the server (/start) and in the browser (/)");
for (const p of ["/florida-events/hot-cocoa-holidays-bike-parade-cocoa-2026", "/events/tampa/this-weekend", "/christmas-in-florida", "/new-years-in-florida", "/this-weekend", "/things-to-do/sarasota", "/start-something"]) ok(!quickNavHidden(p), "the row draws on " + p);
ok(quickNavCurrent("/christmas-in-florida") === "christmas" && quickNavCurrent("/christmas-in-florida/tampa") === "christmas" && quickNavCurrent("/this-weekend") === "weekend", "the current page is marked");
ok(quickNavCurrent("/florida-events/x") === null && quickNavCurrent("/christmas-in-floridax") === null, "control: other pages mark nothing");

// 3. Every link is a real route.
for (const it of QUICK_NAV_ITEMS) ok(existsSync(REPO + "app" + it.href + "/page.js"), it.label + ": app" + it.href + "/page.js exists");

// 4. Render the real component (usePathname swapped for a test hook, the same
// way test-family-day-presentation.mjs does it).
globalThis.__wfQnavPath = "/florida-events/some-show-2026";
const setPath = (p) => { globalThis.__wfQnavPath = p; };
const routerStub = REPO + ".qnav-router-" + process.pid + ".mjs";
writeFileSync(routerStub, "export const usePathname = () => globalThis.__wfQnavPath;\n");
process.on("exit", () => { try { rmSync(routerStub, { force: true }); } catch {} });
let SiteQuickNav = null;
try {
  const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
  let rewritten = 0;
  ({ default: SiteQuickNav } = await loadComponent(REPO + "app/components/SiteQuickNav.js", REPO, { onGraph(graph) {
    for (const output of graph.values()) {
      const bytes = readFileSync(output, "utf8");
      if (bytes.includes('from "next/navigation"')) { writeFileSync(output, bytes.replaceAll('from "next/navigation"', "from " + JSON.stringify(routerStub))); rewritten++; }
    }
  } }));
  ok(rewritten > 0, "the pathname hook adapter actually ran");
} catch (e) {
  fail.push("SiteQuickNav could not be loaded for rendering: " + (e && e.message));
}
if (SiteQuickNav) {
  const items = quickNavItems("2026-12-18");
  const html = renderToStaticMarkup(createElement(SiteQuickNav, { items }));
  ok((html.match(/data-wf-quick-nav="/g) || []).length === items.length, "one link per item (" + items.length + ")");
  ok(html.indexOf('data-wf-quick-nav="weekend"') < html.indexOf('data-wf-quick-nav="christmas"'), "This weekend comes first");
  ok(/href="\/this-weekend"[^>]*class="wf-qnav-primary"|class="wf-qnav-primary"[^>]*href="\/this-weekend"/.test(html), "This weekend is the yellow primary pill");
  ok(/min-height:44px/.test(html), "every link is at least 44px tall");
  ok(!/position:\s*(sticky|fixed)/.test(html), "the row is not sticky or fixed");
  ok(!/\saria-current="page"/.test(html), "control: an event page marks no link");
  setPath("/new-years-in-florida");
  ok(/aria-current="page"[^>]*data-wf-quick-nav="new-years"|data-wf-quick-nav="new-years"[^>]*aria-current="page"/.test(renderToStaticMarkup(createElement(SiteQuickNav, { items }))), "the New Year's page marks its own link");
  setPath("/");
  ok(renderToStaticMarkup(createElement(SiteQuickNav, { items })) === "", "no row on the app shell");
  // Server (ISR prerender, "/index") and browser ("/") must draw the same
  // markup for the app home, or hydration fails and the header jumps.
  setPath("/index");
  ok(renderToStaticMarkup(createElement(SiteQuickNav, { items })) === "", "no row in the prerendered app shell (/index), byte-identical to the browser at /");
  setPath("/");
  ok(/data-wf-quick-nav="weekend"/.test(renderToStaticMarkup(createElement(SiteQuickNav, { items, always: true }))), "`always` draws it on / (the start page)");
  ok(renderToStaticMarkup(createElement(SiteQuickNav, { items: [] })) === "", "no items, no row");
}

// 5. Wiring.
const layout = read("app/layout.js");
ok(/<SiteQuickNav items=\{quickNavItems\(siteTodayStr\(\)\)\} \/>/.test(layout), "layout draws the row with today's links");
ok(layout.indexOf("<SiteQuickNav") > -1 && layout.indexOf("<SiteQuickNav") < layout.indexOf('<main id="wf-main"'), "layout draws the row above <main>");
const start = read("app/start/page.js");
ok(/<SiteQuickNav items=\{quickNavItems\(siteTodayStr\(\)\)\} always \/>/.test(start), "the start page draws the row with `always`");
const tw = read("app/this-weekend/page.js");
ok(/canonical:\s*"\/"/.test(tw), "/this-weekend is canonical to /");
ok(/<InsiderTipsClient\b/.test(tw) && /<InsiderTipsClient\b/.test(start), "/this-weekend renders the same selling page as /start");
ok(/source="this-weekend"/.test(tw), "its email sign-up is counted apart");
const css = read("app/components/SiteQuickNav.js");
ok(!/position:\s*(sticky|fixed)/.test(css), "SiteQuickNav CSS is never sticky or fixed");
// Live 2026-12-18: the first release drew the row under the fixed Christmas
// garland (36px, --wf-fixed-top), so the pills were half hidden.
ok(/#wf-scroll>\.wf-qnav\{margin-top:calc\(var\(--wf-fixed-top,0px\)/.test(css), "the layout's row starts below the fixed garland (--wf-fixed-top)");
ok(/#wf-scroll>\.wf-qnav\+#wf-main\{padding-top:0!important\}/.test(css), "and takes over the garland gap #wf-main keeps, so there is no double gap");
const xmas = read("lib/christmasBackdrop.js");
ok(/--wf-fixed-top:36px/.test(xmas) && /#wf-main:not\(:has\(\.wf-shell\)\)\{padding-top:36px\}/.test(xmas), "control: the garland still sets --wf-fixed-top and the #wf-main gap this rule relies on");

// 6. More to do near here.
const {
  endedEventStillOn, eventMoreIntro, EVENT_MORE_SURFACE, EVENT_MORE_HEADING, EVENT_MORE_MAX, EVENT_ENDED_SURFACE,
  withImpactSurface, officialHref,
} = await import(REPO + "lib/eventNearbyPicks.js");
const { christmasBrowseListings, withChristmasTourListings } = await import(REPO + "lib/christmasBrowse.js");
const { christmasTourListings } = await import(REPO + "lib/christmasTours.js");
const { CHRISTMAS_TICKET_DEAL_IDS } = await import(REPO + "lib/christmasPool.js");
const TODAY = "2026-12-18";
const tours = await christmasTourListings({ env: {} });
const listings = withChristmasTourListings(christmasBrowseListings([], TODAY), tours);
const liveDeals = new Map(CHRISTMAS_TICKET_DEAL_IDS.map((id) => [id, { id, active: true, link_ok: true }]));
const GO = /^\/api\/[a-z0-9/_-]+\/go\?/i;
const surfaceOf = (href) => new URLSearchParams(String(href).split("?")[1] || "").get("surface");
ok(EVENT_MORE_SURFACE === "event_more_nearby" && EVENT_MORE_SURFACE !== EVENT_ENDED_SURFACE, "the more shelf has its own click surface");
ok(/tickets/i.test(EVENT_MORE_HEADING), "its heading says tickets");
const TPA = { lat: 27.9476, lng: -82.4616 };
const ev = { city: "Tampa", id: "probe-live-event", event_id: "probe-live-event", slug: "probe-live-event" };
const more = endedEventStillOn({ listings, dealsById: liveDeals, rows: [], event: ev, at: TPA, today: TODAY, surface: EVENT_MORE_SURFACE, max: EVENT_MORE_MAX });
ok(more.length >= 1 && more.length <= EVENT_MORE_MAX, "a Tampa event gets 1 to " + EVENT_MORE_MAX + " options (" + more.length + ")");
const partner = more.filter((p) => p.cta && p.cta.kind === "affiliate");
ok(partner.every((p) => GO.test(p.cta.href) && surfaceOf(p.cta.href) === EVENT_MORE_SURFACE), "partner options carry the more surface (" + partner.length + ")");
ok(more.every((p) => !(p.cta && surfaceOf(p.cta.href) === EVENT_ENDED_SURFACE)), "never the ended page's surface");
ok(more.every((p) => p.id !== ev.id && p.slug !== ev.slug), "never the event itself");
ok(more.every((p) => p.photos && p.photos[0] && p.photos[0].src), "every option has a real photo");
const control = endedEventStillOn({ listings, dealsById: liveDeals, rows: [], event: ev, at: TPA, today: TODAY });
ok(control.filter((p) => p.cta && p.cta.kind === "affiliate").every((p) => surfaceOf(p.cta.href) === EVENT_ENDED_SURFACE), "control: the ended page keeps its own surface");
ok(endedEventStillOn({ listings, dealsById: liveDeals, rows: [], event: ev, at: null, today: TODAY, surface: EVENT_MORE_SURFACE }).length === 0, "negative control: no point, no options");
ok(/^Cocoa Parade is free\. /.test(eventMoreIntro({ name: "Cocoa Parade", city: "Cocoa", isFree: true })), "a free event's intro says it is free");
ok(!/free/i.test(eventMoreIntro({ name: "Big Show", city: "Tampa", isFree: false }).split(".")[0]), "a paid event's intro never calls it free");
ok(/near Tampa/.test(eventMoreIntro({ name: "Big Show", city: "Tampa" })), "the intro names the town");

// 6b. Our own Impact links on the shelf carry the shelf's surface as subId1,
// not the Christmas page's "christmas_tickets" (owner asked how the box does,
// 2026-12-21; Fever sales from it were credited to the Christmas page).
const FEVER = "https://fever.pxf.io/c/7475855/1943759/16345?u=https%3A%2F%2Ffeverup.com%2Fm%2F657470&subId1=christmas_tickets";
const subOf = (h) => { try { return new URL(h).searchParams.get("subId1"); } catch { return null; } };
ok(subOf(withImpactSurface(FEVER, EVENT_MORE_SURFACE)) === EVENT_MORE_SURFACE, "a Fever Impact link takes the more surface as subId1");
ok(new URL(withImpactSurface(FEVER, EVENT_MORE_SURFACE)).searchParams.get("u") === "https://feverup.com/m/657470", "and keeps its Fever destination");
const TM = "https://ticketmaster.evyy.net/c/7475855/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FX&subId1=christmas_tickets";
ok(subOf(withImpactSurface(TM, EVENT_ENDED_SURFACE)) === EVENT_ENDED_SURFACE, "a Ticketmaster Impact link takes the shelf surface too");
for (const other of ["https://feverup.com/m/657470", "https://fever.pxf.io.evil.com/c/1/2/3?subId1=x", "http://fever.pxf.io/c/1/2/3?subId1=x", "https://fever.pxf.io/other?subId1=x", "https://thelodgeatwakullasprings.com/event/x/"]) {
  ok(withImpactSurface(other, EVENT_MORE_SURFACE) === other, "negative control: left unchanged: " + other);
}
ok(subOf(officialHref(FEVER, EVENT_MORE_SURFACE)) === EVENT_MORE_SURFACE, "an organizer Fever card on the shelf leaves with the more surface");
ok(officialHref("https://thelodgeatwakullasprings.com/event/x/", EVENT_MORE_SURFACE) === "https://thelodgeatwakullasprings.com/event/x/", "an organizer's own page is never decorated");
ok(officialHref("javascript:alert(1)", EVENT_MORE_SURFACE) === null && officialHref("/api/viator/go?x=1", EVENT_MORE_SURFACE) === null, "negative control: unsafe or relative links are refused");
const nm = read("lib/eventNearbyPicks.js");
ok(/officialHref\(cta\.href, surface\)/.test(nm) && /officialHref\(action\.href, surface\)/.test(nm), "both organizer paths pass the shelf surface");
const ownFever = more.concat(control).filter((p) => p.cta && /^https:\/\/fever\.pxf\.io\//.test(p.cta.href));
ok(ownFever.every((p) => subOf(p.cta.href) !== "christmas_tickets"), "no shelf Fever link keeps the Christmas page's label (" + ownFever.length + ")");

const page = read("app/florida-events/[slug]/page.js");
ok(/const morePicks = mapPoint && !soldOut && nearbyPicks\.length < EVENT_SHELF_MIN/.test(page), "the event page loads more picks only with a point, not sold out, and a thin partner shelf");
ok(/surface: EVENT_MORE_SURFACE, max: EVENT_MORE_MAX/.test(page), "it loads them with the more surface and limit");
ok(/picks=\{shelfPicks\}/.test(page) && /showMore \? \{ heading: EVENT_MORE_HEADING, surface: EVENT_MORE_SURFACE/.test(page), "the shelf shows them under the more heading and surface");
ok(/!nearbyPicksTop && shelfPicks\.length/.test(page), "the lower shelf position draws them too");

if (fail.length) {
  console.error("test-site-quick-nav: " + fail.length + " FAILED, " + pass + " passed");
  for (const f of fail) console.error("  FAIL " + f);
  process.exit(1);
}
console.log("test-site-quick-nav: all " + pass + " checks passed");
