#!/usr/bin/env node
/**
 * test-event-tonight-nearby — "More near here tonight" on every live event
 * page (owner, voice 2026-12-23: "Three more things happening near this ...
 * tonight").
 *
 * Locks, by CALLING lib/eventTonightNearby.js and rendering the row:
 *   1. events running on the event's night come first, by distance then name,
 *      at most two while a place can fill the row; never the event itself, a
 *      sold out, called off or closed-that-day event, another night, a far
 *      town, a proxy photo, or a name the ticket shelf already shows;
 *   2. places fill after events: hours-checked before/after picks first, one
 *      per kind first, never one without a Wayfind page or a photo;
 *   3. at most three picks; fewer than three real ones shows what is real; none
 *      (or an event that is over) gives no row;
 *   4. "tonight" only when the event's stated time reaches the evening or no
 *      time is stated; a later night is named by its date;
 *   5. an event's time is the one its row states for that night, never guessed;
 *   6. the drawn row: every pick links to its Wayfind page, ticket buttons only
 *      through our /go routes with rel sponsored, lazy photos, the credit on
 *      the photo's bottom right, and no rank number anywhere on a card;
 *   7. measurement: one event_tonight_seen per view at half visible, taps carry
 *      kind, position and target, nothing for clicks outside the row;
 *   8. the loader reads only the shared memoized nearby read (ISR safe, no
 *      second catalog download) and never throws;
 *   9. both event templates render the row in the shell's afterFacts slot,
 *      which sits before the story, and the template date was bumped.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// Hermetic: no network, no Supabase, no PostHog.
globalThis.fetch = async () => { throw new Error("network disabled in test"); };
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];

const T = await import("../lib/eventTonightNearby.js");
const { eventTonightNearby, tonightEventPicks, tonightPlacePicks, tonightWhen, tonightNight, loadEventTonightNearby,
  EVENT_TONIGHT_SURFACE, EVENT_TONIGHT_MAX } = T;

// Bonita Springs (Kris Kringle Village's town), a Saturday night.
const AT = { lat: 26.3398, lng: -81.7787 };
const TODAY = "2026-12-26";
const EVENT = { city: "Bonita Springs", name: "Test Holiday Village", id: "ev-self", event_id: "ev-self", slug: "test-holiday-village-2026",
  start_date: "2026-12-26", end_date: "2026-12-26", start_time: "17:00", end_time: "21:00" };
const off = (mi) => ({ lat: AT.lat + mi / 69, lng: AT.lng });
const row = (o) => ({ event_status: "scheduled", hero_image: "https://images.example.org/" + o.slug + ".jpg", city: "Bonita Springs", category: "music", ...off(o.mi), ...o });
const ROWS = [
  row({ slug: "near-concert", event_id: "e1", event_name: "Near Concert", mi: 2, start_date: TODAY, start_time: "19:30", end_time: "21:30", photoAttr: "Photo: Jane Doe" }),
  row({ slug: "farther-market", event_id: "e2", event_name: "Farther Market", category: "market", mi: 6, start_date: "2026-12-20", end_date: "2026-12-31" }),
  row({ slug: "third-show", event_id: "e3", event_name: "Third Show", category: "theater", mi: 9, start_date: TODAY }),
  row({ slug: "sold-out-show", event_id: "e4", event_name: "Sold Out Show", mi: 1, start_date: TODAY, ticket_status: "sold_out" }),
  row({ slug: "called-off", event_id: "e5", event_name: "Called Off", mi: 1, start_date: TODAY, event_status: "cancelled" }),
  row({ slug: "other-night", event_id: "e6", event_name: "Other Night", mi: 1, start_date: "2026-12-27" }),
  row({ slug: "far-town", event_id: "e7", event_name: "Far Town", mi: 40, start_date: TODAY }),
  row({ slug: "proxy-photo", event_id: "e8", event_name: "Proxy Photo", mi: 1, start_date: TODAY, hero_image: "/api/photo?ref=places/ChIJxxxxxxxxxxxx/photos/wfplacediscovery" }),
  row({ slug: "closed-saturdays", event_id: "e9", event_name: "Closed Saturdays", mi: 1, start_date: "2026-12-20", end_date: "2026-12-31", visit_schedule: { weekdays: ["mon", "tue", "wed", "thu", "fri", "sun"] } }),
  row({ slug: "test-holiday-village-2026", event_id: "ev-self", event_name: "Test Holiday Village", mi: 0, start_date: TODAY }),
  row({ slug: "select-nights-unlisted", event_id: "e10", event_name: "Select Nights", mi: 1, start_date: "2026-12-20", end_date: "2026-12-31", select_nights: true }),
  row({ slug: "on-the-shelf", event_id: "e11", event_name: "On The Shelf", mi: 1, start_date: TODAY }),
  row({ slug: "undated-season", event_id: "e12", event_name: "Undated Season", mi: 1, start_date: TODAY, season_undated: true }),
];
const place = (o) => ({ wfScore: 86, distMi: 1, city: "Bonita Springs", photoRef: "places/" + o.id + "/photos/AbCdEf123", cat: "Restaurant", ...o, href: "/p/" + o.id + "?t=x" });
const PAIRINGS = [
  place({ id: "ChIJplaceAAAAAAA1", name: "Dinner Spot", outing: { timing: "before", slotLabel: "Dinner before the show" } }),
  place({ id: "ChIJplaceAAAAAAA2", name: "Second Restaurant", outing: { timing: "after", slotLabel: "Late bite after" } }),
  place({ id: "ChIJplaceAAAAAAA3", name: "Night Bar", cat: "Night out", outing: { timing: "after", slotLabel: "Drinks after" } }),
  place({ id: "ChIJplaceAAAAAAA4", name: "Unsure Hours", cat: "Cafe", outing: { slotKey: "nearby", slotLabel: "Nearby place", timing: null } }),
  place({ id: "ChIJplaceAAAAAAA5", name: "No Page", href: "https://example.com/x" }),
  place({ id: "ChIJplaceAAAAAAA6", name: "Far Place", distMi: 20, outing: { timing: "after", slotLabel: "After" } }),
];
PAIRINGS[4].href = "https://example.com/x";

// 1. Events: night, distance, exclusions.
const evs = tonightEventPicks(ROWS, { event: EVENT, at: AT, night: TODAY, today: TODAY, exclude: new Set(["on the shelf"]) });
const evNames = evs.map((p) => p.name);
ok(JSON.stringify(evNames) === JSON.stringify(["Near Concert", "Farther Market", "Third Show"]), "events that night by distance, exclusions applied: " + evNames.join(", "));
const shuffled = tonightEventPicks([...ROWS].reverse(), { event: EVENT, at: AT, night: TODAY, today: TODAY, exclude: new Set(["on the shelf"]) });
ok(JSON.stringify(shuffled.map((p) => p.name)) === JSON.stringify(evNames), "event order is distance then name, never input order");
ok(evs.every((p) => p.href === "/florida-events/" + encodeURIComponent(ROWS.find((r) => r.event_name === p.name).slug)), "every event pick opens its Wayfind event page");
ok(evs.every((p) => p.ticket === null || (/^\/api\/[a-z0-9/_-]+\/go\?/i.test(p.ticket.href) && p.ticket.href.includes("surface=" + EVENT_TONIGHT_SURFACE))), "an event ticket is only our /go route with this row's surface");
ok(evs[0].line === "Concert · 7:30pm to 9:30pm", "the time shown is the one the row states for that night: " + evs[0].line);
ok(evs[1].line === "Market", "a multi-day run without stated hours shows no invented time: " + evs[1].line);
ok(evs[0].photo.credit === "Jane Doe" && evs.every((p) => /^https:\/\//.test(p.photo.src)), "real stored photos only, credit carried");
// Positive control: without the shelf exclusion the shelf's own pick would show.
ok(tonightEventPicks(ROWS, { event: EVENT, at: AT, night: TODAY, today: TODAY }).some((p) => p.name === "On The Shelf"), "control: the shelf name is excluded only by the shelf list");

// 2. Places.
const pls = tonightPlacePicks(PAIRINGS, { need: 3 });
ok(JSON.stringify(pls.map((p) => p.name)) === JSON.stringify(["Dinner Spot", "Night Bar", "Unsure Hours"]), "places: hours-checked first, one per kind first: " + pls.map((p) => p.name).join(", "));
ok(pls.every((p) => /^\/p\//.test(p.href) && p.photo.src && p.score === "Wayfind 8.6/10"), "every place opens its Wayfind page, has a photo and its score as text");
ok(pls[2].line === "Cafe" && pls[0].line === "Nearby place", "an hours-unsure place never shows a before/after role, including Dinner before");
ok(!pls.some((p) => p.name === "No Page" || p.name === "Far Place"), "no place without a Wayfind page or beyond the fill distance");

// 2b. Evening rows never offer a daytime stop (live 2026-12-23: a bakery under
// "tonight" at Selby, "Breakfast before" and "Lunch before" at St. Augustine).
{
  const DAY = [
    place({ id: "ChIJdayAAAAAAAAA1", name: "Morning Bakery", cat: "Cafe", outing: { timing: "after", slotLabel: "Something sweet after" } }),
    place({ id: "ChIJdayAAAAAAAAA2", name: "Brunch House", outing: { timing: "before", slotKey: "breakfast_before", slotLabel: "Breakfast before" } }),
    place({ id: "ChIJdayAAAAAAAAA3", name: "Lunch Counter", outing: { timing: "before", slotKey: "lunch_before", slotLabel: "Lunch before" } }),
    place({ id: "ChIJdayAAAAAAAAA4", name: "Gelato Shop", cat: "Dessert" }),
    place({ id: "ChIJdayAAAAAAAAA5", name: "Supper Club", outing: { timing: "before", slotKey: "dinner_before", slotLabel: "Dinner before" } }),
  ];
  const night = tonightPlacePicks(DAY, { need: 3, evening: true });
  ok(night.length === 1 && night[0].name === "Supper Club", "an evening row offers no cafe, dessert, breakfast or lunch stop: " + night.map((p) => p.name).join(", "));
  ok(tonightPlacePicks(DAY, { need: 5 }).length === 5, "control: a daytime row keeps them");
  const row = eventTonightNearby({ rows: [], pairings: DAY, event: EVENT, at: AT, today: TODAY });
  ok(row && row.heading === "More near here tonight" && row.picks.length === 1 && row.picks[0].name === "Supper Club", "the whole tonight row applies the evening rule");
  const day = eventTonightNearby({ rows: [], pairings: DAY, event: { ...EVENT, start_time: "10:00", end_time: "14:00" }, at: AT, today: TODAY });
  ok(day && day.heading === "More near here today" && day.picks.length === 3, "a daytime event keeps daytime stops");
}

// 3. The whole row.
const full = eventTonightNearby({ rows: ROWS, pairings: PAIRINGS, event: EVENT, at: AT, today: TODAY, exclude: ["On The Shelf"] });
ok(full && full.picks.length === EVENT_TONIGHT_MAX, "three picks when three are real");
ok(full && JSON.stringify(full.picks.map((p) => p.kind)) === JSON.stringify(["event", "event", "place"]), "events first, two at most while a place fills the third");
ok(full && full.heading === "More near here tonight" && full.more && full.more.href === "/this-weekend", "heading and the more-this-weekend link");
const onlyPlaces = eventTonightNearby({ rows: [], pairings: PAIRINGS, event: EVENT, at: AT, today: TODAY });
ok(onlyPlaces && onlyPlaces.picks.length === 3 && onlyPlaces.picks.every((p) => p.kind === "place") && !onlyPlaces.picks.some((p) => p.name === "Unsure Hours"), "no events that night: evening places fill the row");
const onlyEvents = eventTonightNearby({ rows: ROWS, pairings: [], event: EVENT, at: AT, today: TODAY, exclude: ["On The Shelf"] });
ok(onlyEvents && onlyEvents.picks.length === 3 && onlyEvents.picks.every((p) => p.kind === "event"), "no places: events fill the row");
const one = eventTonightNearby({ rows: [], pairings: PAIRINGS.slice(0, 1), event: EVENT, at: AT, today: TODAY });
ok(one && one.picks.length === 1, "fewer than three real picks shows what is real");
ok(eventTonightNearby({ rows: [], pairings: [], event: EVENT, at: AT, today: TODAY }) === null, "nothing real gives no row");
ok(eventTonightNearby({ rows: ROWS, pairings: PAIRINGS, event: { ...EVENT, start_date: "2026-12-20", end_date: "2026-12-21" }, at: AT, today: TODAY }) === null, "an event that is over gives no row");
ok(eventTonightNearby({ rows: ROWS, pairings: PAIRINGS, event: EVENT, at: null, today: TODAY }).picks.every((p) => p.kind === "place"), "no map point: no event picks, never a guessed distance");
const ids = full.picks.map((p) => p.kind + p.id);
ok(new Set(ids).size === ids.length && !full.picks.some((p) => p.name === "Test Holiday Village"), "no repeats and never the event itself");

// 4. When words.
ok(tonightWhen(EVENT, TODAY, TODAY) === "tonight", "an evening event says tonight");
ok(tonightWhen({ start_time: "10:00", end_time: "14:00" }, TODAY, TODAY) === "today", "a stated daytime event says today");
ok(tonightWhen({}, TODAY, TODAY) === "tonight", "no stated time says tonight");
ok(tonightWhen(EVENT, "2026-12-27", TODAY) === "on Sun, Dec 27", "a later night is named by its date");
ok(tonightNight({ start_date: "2026-12-27", end_date: "2026-12-27" }, TODAY) === "2026-12-27", "an upcoming event's row is about its own night");
const later = eventTonightNearby({ rows: ROWS, pairings: [], event: { ...EVENT, start_date: "2026-12-27", end_date: "2026-12-27" }, at: AT, today: TODAY });
ok(later && later.picks.some((p) => p.name === "Other Night") && !later.picks.some((p) => p.name === "Third Show") && later.heading === "More near here on Sun, Dec 27", "an upcoming event's row lists that night's events");

// 6. Render.
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
const { default: EventTonightNearby } = await loadComponent(REPO + "app/components/EventTonightNearby.js", REPO);
const withTicket = { ...full, picks: full.picks.map((p, i) => (i === 0 ? { ...p, ticket: { href: "/api/ticketmaster/go?e=1&surface=" + EVENT_TONIGHT_SURFACE, label: "Tickets" } } : p)) };
const html = renderToStaticMarkup(createElement(EventTonightNearby, { row: withTicket, pageType: "florida_event", slug: "x" }));
ok(html.includes("More near here tonight") && (html.match(/data-tonight-pick=/g) || []).length === 3, "the row draws its heading and three picks");
ok(/href="\/florida-events\/near-concert"/.test(html) && /href="\/p\/ChIJplaceAAAAAAA1/.test(html), "picks link to their Wayfind pages");
ok(/<a class="wf-tn-ticket" href="\/api\/ticketmaster\/go\?[^"]*" target="_blank" rel="sponsored nofollow noopener"/.test(html), "ticket button is our /go route, sponsored, new tab");
const imgs = html.match(/<img\b[^>]*>/g) || [];
ok(imgs.length >= 1 && imgs.every((t) => /loading="lazy"/.test(t) && !/fetchpriority/i.test(t)), "row photos load lazily and never at high priority");
ok(/class="wf-tn-credit"[^>]*>Photo: Jane Doe</.test(html) && /\.wf-tn-credit\{[^}]*right:4px/.test(html) && /\.wf-tn-thumb \[data-card-photo-credit\]\{justify-content:flex-end\}/.test(html), "photo credits sit on the photo's bottom right");
// No rank: the photo boxes hold nothing but the photo and its credit, no
// element carries a rank, and no text node is a bare number.
const thumbs = [...html.matchAll(/<div class="wf-tn-thumb">([\s\S]*?)<\/div><div class="wf-tn-body">/g)].map((m) => m[1].replace(/<span class="wf-tn-credit"[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]+>/g, "").trim());
ok(thumbs.length === 3 && thumbs.every((t) => t === ""), "no text or number on any photo");
ok(!/rank/i.test(html.replace(/<style[\s\S]*?<\/style>/g, "")) && !/>\s*#?\d+\s*</.test(html), "no rank number is drawn on any card");
ok(renderToStaticMarkup(createElement(EventTonightNearby, { row: null })) === "", "no row renders nothing");

// 7. Measurement.
{
  const { JSDOM } = await import("jsdom");
  const { watchTonightRow, tonightTapProperties } = await import("../lib/eventTonightTracking.js");
  const dom = new JSDOM("<!doctype html><body><a id='out' href='/x'>out</a>" + html + "</body>");
  const doc = dom.window.document;
  Object.defineProperty(doc, "visibilityState", { value: "visible", configurable: true });
  const section = doc.querySelector("[data-event-tonight]");
  const events = [];
  let cb = null;
  class FakeObserver { constructor(fn) { cb = fn; } observe() {} disconnect() {} }
  const stop = watchTonightRow({ section, Observer: FakeObserver, doc, permitted: () => true, capture: (name, props) => { events.push({ name, ...props }); return true; } });
  cb([{ isIntersecting: true, intersectionRatio: 0.3 }]);
  ok(events.length === 0, "under half visible is not seen");
  cb([{ isIntersecting: true, intersectionRatio: 0.6 }]);
  cb([{ isIntersecting: true, intersectionRatio: 0.9 }]);
  ok(events.length === 1 && events[0].name === "event_tonight_seen" && events[0].picks_shown === 3 && events[0].events_shown === 2 && events[0].places_shown === 1 && events[0].page_type === "florida_event", "seen once per view with what was shown");
  const click = (el) => el.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true }));
  doc.querySelectorAll("a").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));
  click(doc.querySelector("[data-tonight-pick='place']"));
  click(doc.querySelector("[data-tonight-ticket]"));
  click(doc.querySelector("[data-tonight-more]"));
  click(doc.getElementById("out"));
  const taps = events.filter((e) => e.name === "event_tonight_tap");
  ok(taps.length === 3, "three row taps recorded, the outside link ignored");
  ok(taps[0].target === "page" && taps[0].pick_kind === "place" && taps[0].position === 3, "a place tap: kind, position, page");
  ok(taps[1].target === "ticket" && taps[1].pick_kind === "event" && taps[1].position === 1, "a ticket tap: kind, position, ticket");
  ok(taps[2].target === "more" && taps[2].pick_kind === null, "the more link tap");
  ok(taps.every((t) => !("href" in t) && !("name" in t && t.name !== "event_tonight_tap")), "no links or names recorded");
  ok(tonightTapProperties(doc.getElementById("out"), section) === null, "a click outside the row is not a row tap");
  const before = events.length;
  const stop2 = watchTonightRow({ section, Observer: FakeObserver, doc, permitted: () => false, capture: (name, props) => { events.push({ name, ...props }); return true; } });
  stop();
  click(doc.querySelector("[data-tonight-pick='event']"));
  ok(events.length === before, "opted out or after cleanup: nothing recorded");
  stop2();
  dom.window.close();
}

// 8. The loader: shared memoized read only, never a throw.
{
  const src = readFileSync(REPO + "lib/eventTonightNearby.js", "utf8").replace(/\/\/.*$/gm, "");
  ok(!/\bfetch\s*\(|supabaseLive|no-store|fetchCuratedEvents/.test(src), "the loader adds no read of its own (ISR safe, no second catalog download)");
  ok(/readEventNearbySource\(today, deps\)/.test(src), "the loader uses the shared nearby read");
  const day = "2031-01-04";
  const got = await loadEventTonightNearby({ event: { ...EVENT, start_date: day, end_date: day }, at: AT, today: day, pairings: [] }, {
    browse: async () => ({ listings: [], rows: ROWS.map((r) => ({ ...r, start_date: r.start_date === TODAY ? day : r.start_date, end_date: r.end_date === TODAY ? day : r.end_date })) }),
    readDeals: async () => ({ ok: true, deals: new Map() }),
    readYearRound: async () => [],
  });
  ok(got && got.picks.some((p) => p.name === "Near Concert"), "the loader reads rows through the shared nearby source");
  const bad = await loadEventTonightNearby({ event: EVENT, at: AT, today: "not-a-day", pairings: PAIRINGS });
  ok(bad === null, "a bad day gives no row, never a throw");
  const failed = await loadEventTonightNearby({ event: { ...EVENT, start_date: "2031-02-07", end_date: "2031-02-07" }, at: AT, today: "2031-02-07", pairings: PAIRINGS }, {
    browse: async () => { throw new Error("down"); }, readDeals: async () => ({ ok: true, deals: new Map() }), readYearRound: async () => [],
  });
  ok(failed && failed.picks.every((p) => p.kind === "place"), "a failed event read still shows the places, never a throw");
}

// 9. Templates and the template date.
{
  const fl = readFileSync(REPO + "app/florida-events/[slug]/page.js", "utf8");
  const pv = readFileSync(REPO + "app/events/[city]/[slug]/page.js", "utf8");
  for (const [name, s] of [["florida", fl], ["provider", pv]]) {
    ok(/await loadEventTonightNearby\(\{/.test(s) && /afterFacts=\{tonightRow \? <EventTonightNearby row=\{tonightRow\}/.test(s), name + " event page renders the row in afterFacts");
  }
  ok(/tonightRow = soldOut \? null :/.test(fl) && /tonightRow = cancelled \? null :/.test(pv), "no row on sold out or called off pages");
  const shell = readFileSync(REPO + "app/components/EventDetailShell.js", "utf8");
  const af = shell.indexOf("{afterFacts}"), st = shell.indexOf("{story ?"), sum = shell.indexOf("wf-event-summary");
  ok(af > sum && af < st, "the shell draws afterFacts after When and Where, before the story");
  const { EVENT_PAGE_TEMPLATE_UPDATED } = await import("../lib/eventPageUpdated.js");
  ok(EVENT_PAGE_TEMPLATE_UPDATED >= "2026-12-23", "event page template date bumped for the new row");
}

if (fail.length) {
  console.error("test-event-tonight-nearby: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-tonight-nearby: OK (" + pass + " checks; row: " + full.picks.map((p) => p.kind + " " + p.name).join(", ") + ")");
