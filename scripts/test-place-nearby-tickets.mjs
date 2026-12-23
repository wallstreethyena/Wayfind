#!/usr/bin/env node
/**
 * test-place-nearby-tickets — "Things to book near here" on /places pages
 * (owner 2026-12-22, "Can we add more in other pages?").
 *
 * Locks, by CALLING lib/placeNearbyTickets.js with a recording fetch and
 * RENDERING the real EventNearbyPicks section:
 *   1. an event near the place in the next two weeks shows, with a real photo,
 *      its own ticket button and the place page's own click surface; a far
 *      event, an ended event, a sold out event and an event with no stored
 *      photo never show (negative controls in the same call);
 *   2. options are ordered by distance then name, never commission, at most
 *      PLACE_NEARBY_MAX;
 *   3. no catalog (a failed read) means no section AND no live database read
 *      of the whole event list (incident 2026-12-19, function duration 66x);
 *      a permanently closed place or a place with no map point gets none;
 *   4. the section renders the heading, the intro and one card per option;
 *   5. wiring: lib/placePage.js renders it with the place surface, and the
 *      loader reads the events hub's shared hourly entry (same cache key),
 *      never fetchCuratedEvents directly.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const read = (p) => readFileSync(REPO + p, "utf8");

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placenearby.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "place-nearby-anon-key-not-real-0123456789";
for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];
const calls = [];
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : (input && input.url) || String(input);
  calls.push({ url, cache: init && init.cache });
  return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": "0-0/0" } });
};

const { loadPlaceNearbyTickets, placeNearbyIntro, PLACE_NEARBY_SURFACE, PLACE_NEARBY_HEADING, PLACE_NEARBY_MAX } = await import(REPO + "lib/placeNearbyTickets.js");
const { EVENT_ENDED_SURFACE, EVENT_NEARBY_SURFACE, EVENT_MORE_SURFACE } = await import(REPO + "lib/eventNearbyPicks.js");
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
const { default: EventNearbyPicks } = await loadComponent(REPO + "app/components/EventNearbyPicks.js", REPO);

const TODAY = "2026-12-22";
// A place in downtown Sarasota.
const place = { name: "Test Gallery", lat: 27.3364, lng: -82.5307, businessStatus: "OPERATIONAL" };
const ev = (slug, extra) => ({
  event_id: "ev-" + slug, slug, event_name: "Show " + slug, city: "Sarasota", state: "FL",
  start_date: "2026-12-26", end_date: "2026-12-27", event_status: "scheduled", category: "theater",
  hero_image: "https://images.example.org/" + slug + ".jpg", ticketed: true,
  official_ticket_url: "https://organizer.example.org/" + slug,
  lat: 27.34, lng: -82.53, ...extra,
});
const rows = [
  ev("near-b", { event_name: "Bravo Night", lat: 27.35 }),
  ev("near-a", { event_name: "Alpha Night", lat: 27.35 }),
  ev("closest", { event_name: "Zulu Night", lat: 27.337 }),
  ev("tm", { event_name: "Arena Concert", lat: 27.36, official_ticket_url: "https://www.ticketmaster.com/event/0D0063ABCDEF1234" }),
  ev("far", { event_name: "Far Away Fest", lat: 28.6, lng: -81.3 }),
  ev("ended", { event_name: "Last Week Show", start_date: "2026-12-10", end_date: "2026-12-12" }),
  ev("soldout", { event_name: "Sold Out Gala", sold_out: true, ticket_status: "sold_out" }),
  ev("nophoto", { event_name: "No Photo Night", hero_image: "/api/photo?ref=places/ChIJabcdefghijkl/photos/wfplacediscovery" }),
  ev("today-only", { event_name: "Ends Today Show", start_date: "2026-12-20", end_date: "2026-12-22", lat: 27.3365 }),
  ev("later", { event_name: "Spring Thing", start_date: "2027-03-01", end_date: "2027-03-02" }),
];
const deps = {
  readRows: async () => rows,
  readDeals: async () => ({ ok: true, deals: new Map() }),
  // Only the fixture rows here (the Christmas research rows are checked below).
  browse: async () => ({ listings: [] }),
  now: Date.now(),
};

// 1 and 2.
const picks = await loadPlaceNearbyTickets(place, TODAY, { city: "Sarasota", ...deps });
const names = picks.map((p) => p.name);
ok(picks.length > 0, "a nearby event in the next two weeks shows (" + names.join(", ") + ")");
ok(picks.length <= PLACE_NEARBY_MAX, "at most " + PLACE_NEARBY_MAX + " options");
ok(names[0] === "Zulu Night", "the closest option comes first, not the alphabetically first (" + names[0] + ")");
ok(names.indexOf("Alpha Night") > -1 && names.indexOf("Alpha Night") < names.indexOf("Bravo Night"), "same distance goes by name");
for (const bad of ["Ends Today Show", "Far Away Fest", "Last Week Show", "Sold Out Gala", "No Photo Night", "Spring Thing"]) {
  ok(!names.includes(bad), bad + " never shows");
}
ok(picks.every((p) => p.photos && p.photos[0] && /^(https:\/\/|\/(?!\/|api\/))/.test(p.photos[0].src)), "every option has a real stored photo");
ok(picks.every((p) => p.cta && p.cta.href), "every option has its own ticket button");
const tm = picks.find((p) => p.name === "Arena Concert");
ok(!!tm && /^\/api\/ticketmaster\/go\?/.test(tm.cta.href) && new URLSearchParams(tm.cta.href.split("?")[1]).get("surface") === PLACE_NEARBY_SURFACE,
  "a partner option books through our /go route with the place surface (" + (tm && tm.cta.href) + ")");
ok(picks.every((p) => !String(p.cta.href).includes("surface=" + EVENT_ENDED_SURFACE)), "never the ended page's surface");
ok(new Set([PLACE_NEARBY_SURFACE, EVENT_ENDED_SURFACE, EVENT_NEARBY_SURFACE, EVENT_MORE_SURFACE]).size === 4, "the place shelf has its own click surface");

// The real Christmas research rows near a Sarasota place (Selby, WBTT and
// the orchestra are under a mile away) come through the same loader.
const real = await loadPlaceNearbyTickets(place, TODAY, { city: "Sarasota", readRows: async () => [], readDeals: deps.readDeals, now: Date.now() + 1800e3 });
ok(real.length > 0 && real.every((p) => p.cta && p.cta.href && p.photos[0] && /^(https:\/\/|\/(?!\/|api\/))/.test(p.photos[0].src)),
  "real Christmas listings near Sarasota show with a photo and a ticket button (" + real.map((p) => p.name).join(", ") + ")");
ok(real.every((p, i) => i === 0 || real[i - 1].distMi <= p.distMi), "real options go by distance");
ok(real.every((p) => !p.endDate || p.endDate > TODAY), "no real option ends today (the page is cached a day)");

// The cached-day rule, pure: a research row ending today goes, tomorrow stays,
// an unknown last day stays, a database row is judged by its own end_date.
const { stillOnTomorrow } = await import(REPO + "lib/placeNearbyTickets.js");
const kept = stillOnTomorrow([
  { name: "a", endDate: "2026-12-22" }, { name: "b", endDate: "2026-12-23" }, { name: "c" },
  { name: "d", slug: "db-ends-today" }, { name: "e", slug: "db-next-week" },
], [{ slug: "db-ends-today", end_date: "2026-12-22" }, { slug: "db-next-week", start_date: "2026-12-29" }], TODAY).map((p) => p.name).join("");
ok(kept === "bce", "only options still on tomorrow stay (" + kept + ")");
ok(stillOnTomorrow([{ name: "x", endDate: "2026-12-31" }], [], "2026-12-31").length === 0 && stillOnTomorrow([{ name: "x", endDate: "2027-01-01" }], [], "2026-12-31").length === 1, "the rule crosses the new year");

// 3. Failures and gates.
const before = calls.length;
const none = await loadPlaceNearbyTickets(place, "2026-12-23", { ...deps, readRows: async () => null, now: Date.now() + 3600e3 });
ok(Array.isArray(none) && none.length === 0, "no catalog, no section");
ok(!calls.slice(before).some((c) => /\/rest\/v1\/wf_events\b/.test(c.url)), "no catalog never falls back to a live whole-list read");
const threw = await loadPlaceNearbyTickets(place, "2026-12-23", { ...deps, readRows: async () => { throw new Error("down"); }, now: Date.now() + 7200e3 });
ok(Array.isArray(threw) && threw.length === 0, "a failed read never throws");
ok((await loadPlaceNearbyTickets({ ...place, businessStatus: "CLOSED_PERMANENTLY" }, TODAY, deps)).length === 0, "a permanently closed place gets none");
ok((await loadPlaceNearbyTickets({ ...place, lat: null, lng: null }, TODAY, deps)).length === 0, "a place with no map point gets none");
ok((await loadPlaceNearbyTickets({ ...place, lat: 0, lng: 0 }, TODAY, deps)).length === 0, "a 0,0 point gets none");

// 4. Render.
const html = renderToStaticMarkup(createElement(EventNearbyPicks, {
  picks, eventName: place.name, placement: "place_page", heading: PLACE_NEARBY_HEADING, surface: PLACE_NEARBY_SURFACE,
  intro: placeNearbyIntro({ name: place.name, city: "Sarasota" }),
}));
ok(html.includes(">" + PLACE_NEARBY_HEADING + "<"), "the heading renders");
ok(html.includes("Shows and events near Test Gallery in the next two weeks"), "the intro names the place");
ok((html.match(/role="listitem"/g) || []).length === picks.length, "one card per option");
ok(renderToStaticMarkup(createElement(EventNearbyPicks, { picks: [], heading: PLACE_NEARBY_HEADING, surface: PLACE_NEARBY_SURFACE })) === "", "no options, no section");
ok(!/[\u2013\u2014]/.test(placeNearbyIntro({ name: "A", city: "B" }) + PLACE_NEARBY_HEADING), "no dashes in the new words");

// 5. Wiring.
const page = read("lib/placePage.js");
ok(/const nearbyTickets = await placeNearbyTicketsFor\(p, placeCityName\);/.test(page), "the place page loads today's options");
ok((page.match(/<PlaceNearbyTickets picks=\{nearbyTickets\} name=\{p\.name\} city=\{placeCityName \|\| ""\} \/>/g) || []).length === 1, "the place page draws the section once");
const cat = read("lib/placeNearbyCatalog.js");
ok(/loadPlaceNearbyTickets\(p, siteTodayStr\(\), \{[^}]*readRows: readPlaceNearbyCatalog/.test(cat), "the options come from the shared hourly entry, for today");
const { default: PlaceNearbyTickets } = await loadComponent(REPO + "app/components/PlaceNearbyTickets.js", REPO);
const sec = renderToStaticMarkup(createElement(PlaceNearbyTickets, { picks, name: place.name, city: "Sarasota" }));
ok(sec.includes('data-place-nearby-tickets="' + picks.length + '"') && sec.includes(">" + PLACE_NEARBY_HEADING + "<"), "the place section renders the cards under the place heading");
ok((sec.match(/surface=place_nearby_tickets/g) || []).length > 0 && !sec.includes("surface=" + EVENT_ENDED_SURFACE), "the rendered buttons carry the place surface");
ok(renderToStaticMarkup(createElement(PlaceNearbyTickets, { picks: [] })) === "" && renderToStaticMarkup(createElement(PlaceNearbyTickets, {})) === "", "no options draws nothing");
const code = (p) => read(p).replace(/\/\/.*$/gm, "");
ok(!/fetchCuratedEvents/.test(code("lib/placeNearbyTickets.js") + code("lib/placeNearbyCatalog.js")), "the loader never reads the whole event list directly");
const key = (code("lib/placeNearbyCatalog.js").match(/PLACE_NEARBY_CATALOG_KEY = "([^"]+)"/) || [])[1];
ok(!!key && read("app/florida-events/page.js").includes('"' + key + '"'), "the catalog key is the events hub's shared hourly key (" + key + ")");
ok(/cachedCuratedEventList\("placeNearbyCatalog", \[PLACE_NEARBY_CATALOG_KEY\]\)/.test(code("lib/placeNearbyCatalog.js")), "the catalog is the hourly cached list");
ok(!/supabaseLive|cache: "no-store"/.test(code("lib/placeNearbyTickets.js")), "the loader adds no no-store read to the ISR place page");
ok((await loadPlaceNearbyTickets(place, TODAY, { ...deps, readRows: undefined })).length === 0, "no reader handed in means no section");

if (fail.length) {
  console.error("test-place-nearby-tickets: " + fail.length + " FAILED, " + pass + " passed");
  for (const f of fail) console.error("  FAIL " + f);
  process.exit(1);
}
console.log("test-place-nearby-tickets: " + pass + " passed");
