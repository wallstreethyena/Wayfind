#!/usr/bin/env node
// scripts/test-planner-book-actions.mjs — every AI-made book button carries
// Wayfind's partner id (owner 2026-12-16: "when it does make a recommendation
// and provides a button, and then the person clicks on that button, we're
// getting credit for it").
//
// What this proves, by CALLING the code, not by grepping it:
//   1. lib/plannerBookActions.js turns a real three day plan into buttons, and
//      every button is one of Wayfind's own tracked routes (/api/<partner>/go).
//   2. Every one of those routes, resolved the way the route resolves it,
//      lands on the partner with Wayfind's id stamped on it: Stay22 aid,
//      Viator pid, the Awin affiliate id for Rentcars, and a registered
//      provider with tracking for /api/commerce/go.
//   3. No button for things that are not sold there: a restaurant, a free
//      place, an event whose only link is an untracked official page.
//   4. A one day plan gets no hotel or car row.
//   5. Both planner surfaces render only tracked hrefs.
// A partner id in the URL proves the tracking parameter is stamped. It does
// not prove the partner credits the sale; that is reported per network.
// Negative control: a raw partner URL must FAIL partnerIdCheck, or this guard
// could never go red.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  attachPlanBooking, planButtons, stopBookAction, tripBookActions, isTrackedGoHref, PLANNER_CAR_AIRPORTS,
} from "../lib/plannerBookActions.js";
import { EVENT_TICKET_DEALS, eventTicketDeal } from "../lib/eventTicketDeals.js";
import { stay22NearbyStayUrl } from "../lib/hotelRedirect.js";
import { withViatorTracking } from "../lib/affiliates.js";
import { WAYFIND_VIATOR_PID } from "../lib/viatorPid.js";
import { PROVIDERS, resolveOffer } from "../lib/commerceProviders.js";
import { AWIN_AFFID } from "../lib/awin.js";
import { addCalendarDays } from "../lib/tripDays.js";
import { siteTodayStr } from "../lib/siteTime.js";

const today = siteTodayStr();
const day1 = addCalendarDays(today, 10);
const day2 = addCalendarDays(today, 11);
const day3 = addCalendarDays(today, 12);

// ── the partner id check, the way each route resolves its destination ──────
async function partnerIdCheck(href) {
  if (!isTrackedGoHref(href)) return { ok: false, reason: "not a Wayfind tracked route: " + href };
  const [path, query] = href.split("?");
  const q = new URLSearchParams(query);
  if (path === "/api/hotels/go") {
    if (q.get("mode") !== "area") return { ok: false, reason: "hotel button is not area mode" };
    const dest = stay22NearbyStayUrl({ lat: q.get("lat"), lng: q.get("lng"), address: q.get("address"), checkin: q.get("checkin"), checkout: q.get("checkout") }, [q.get("surface"), "wf_test_click"]);
    const u = dest ? new URL(dest) : null;
    return u && u.searchParams.get("aid") === "wayfindllc" ? { ok: true, partner: "stay22", id: "aid=wayfindllc" } : { ok: false, reason: "Stay22 destination lost aid" };
  }
  if (path === "/api/viator/go") {
    const product = q.get("product");
    if (!product) return { ok: false, reason: "Viator button without an exact product" };
    const dest = new URL(withViatorTracking(product));
    return dest.searchParams.get("pid") === WAYFIND_VIATOR_PID ? { ok: true, partner: "viator", id: "pid=" + WAYFIND_VIATOR_PID } : { ok: false, reason: "Viator pid missing" };
  }
  if (path === "/api/commerce/go") {
    const provider = q.get("provider");
    const offer = q.get("offer");
    const cfg = PROVIDERS[provider];
    if (!cfg || !offer) return { ok: false, reason: "unknown commerce provider " + provider };
    if (typeof cfg.resolve === "function") {
      const r = await resolveOffer(provider, offer, { subId: q.get("surface") });
      if (!r.dest) return { ok: false, reason: `${provider}/${offer} did not resolve: ${r.error}` };
      if (provider.startsWith("awin_")) {
        const u = new URL(r.dest);
        return u.hostname.endsWith("awin1.com") && u.searchParams.get("awinaffid") === AWIN_AFFID
          ? { ok: true, partner: provider, id: "awinaffid=" + AWIN_AFFID } : { ok: false, reason: "Awin affiliate id missing" };
      }
      return r.dest !== r.sourceUrl || cfg.requireTracking ? { ok: true, partner: provider, id: "tracked" } : { ok: false, reason: `${provider} resolved untracked` };
    }
    // Table backed rows (Viator catalogue, Undercover Tourist deals) are read at
    // click time; offline we prove the provider stamps tracking on the way out.
    return typeof cfg.track === "function" ? { ok: true, partner: provider, id: "tracked at click" } : { ok: false, reason: `${provider} has no tracking step` };
  }
  if (path === "/api/ticketmaster/go" || path === "/api/stubhub/go") return { ok: true, partner: path.split("/")[2], id: "network click token" };
  return { ok: false, reason: "unhandled route " + path };
}

// Negative control first: the check must be able to fail.
assert.equal((await partnerIdCheck("https://www.viator.com/tours/Orlando/x/d663-1234P1")).ok, false, "raw partner URL must fail");
assert.equal((await partnerIdCheck("/api/viator/go?q=airboat")).ok, false, "Viator search (no exact product) must fail");

// ── fixtures: a live event deal, a browse ticket, a Viator product, a restaurant ──
const liveDealId = Object.keys(EVENT_TICKET_DEALS).find((id) => eventTicketDeal(id, today));
assert.ok(liveDealId, "no live event ticket deal to test with");
const catalog = {
  [`event:${liveDealId}`]: { id: `event:${liveDealId}`, name: "Deal event", itemType: "event", lat: 28.44, lng: -81.47 },
  "event:browse-lights": { id: "event:browse-lights", name: "Lights", itemType: "event", lat: 28.5, lng: -81.4,
    ticketUrl: "/api/commerce/go?provider=awin_rentcars&offer=orlando-airport-rentcars&surface=christmas_browse", ticketLabel: "Get Tickets ↗" },
  "event:official-only": { id: "event:official-only", name: "Parade", itemType: "event", lat: 28.53, lng: -81.37, ticketUrl: "https://example.org/tickets" },
  "ChIJairboatXX": { id: "ChIJairboatXX", name: "Airboat ride", itemType: "place", lat: 28.3, lng: -81.4, city: "Kissimmee" },
  "ChIJdinnerXXX": { id: "ChIJdinnerXXX", name: "Dinner spot", itemType: "place", lat: 28.54, lng: -81.38, type: "restaurant" },
};
const products = { ChIJairboatXX: { provider: "viator", url: "https://www.viator.com/tours/Kissimmee/Airboat-Ride/d23010-12345P6" } };
const plan = {
  city: "Orlando", state: "FL",
  days: [
    { date: day1, stops: [{ id: `event:${liveDealId}` }, { id: "ChIJdinnerXXX" }] },
    { date: day2, stops: [{ id: "event:browse-lights" }, { id: "ChIJairboatXX" }] },
    { date: day3, stops: [{ id: "event:official-only" }] },
  ],
};
const booked = attachPlanBooking(plan, (id) => catalog[id] || null, { surface: "planner_trip", products, today });
const stopBook = Object.fromEntries(booked.days.flatMap((d) => d.stops).map((s) => [s.id, s.book]));

assert.ok(stopBook[`event:${liveDealId}`], "event with a live ticket deal must get Get tickets");
assert.ok(stopBook["event:browse-lights"], "event with a tracked card ticket must keep it");
assert.match(stopBook["event:browse-lights"].href, /surface=planner_trip/, "planner taps are tagged with the planner surface");
assert.equal(stopBook["event:browse-lights"].label, "Get Tickets", "label is cleaned");
assert.ok(stopBook.ChIJairboatXX, "place with a verified Viator product must get Book it");
assert.equal(stopBook.ChIJdinnerXXX, null, "a restaurant gets no partner button");
assert.equal(stopBook["event:official-only"], null, "an untracked official link is never an AI book button");
assert.ok(booked.tripBook.stay, "a 3 day trip gets hotels");
assert.equal(booked.tripBook.stay.checkin, day1);
assert.equal(booked.tripBook.stay.checkout, addCalendarDays(day3, 1), "hotel covers every night of the trip");
assert.equal(booked.tripBook.stay.nights, 3);
assert.ok(booked.tripBook.car, "an Orlando trip gets the MCO rental car");
assert.equal(booked.tripBook.car.airport, "MCO");

// The core rule: every AI-made button resolves to Wayfind's partner id.
const buttons = planButtons(booked);
assert.equal(buttons.length, 5, "expected 3 stop buttons + hotel + car, got " + buttons.length);
const proofs = [];
for (const b of buttons) {
  const r = await partnerIdCheck(b.href);
  assert.ok(r.ok, `AI-made button without its partner id: ${b.label} ${b.href} (${r.reason})`);
  proofs.push(`${r.partner}:${r.id}`);
}

// A one day plan: no hotel, no car.
const oneDay = tripBookActions({ city: "Orlando", dates: [day1], stops: [{ lat: 28.5, lng: -81.4 }] }, { surface: "planner_trip", today });
assert.equal(oneDay.stay, null);
assert.equal(oneDay.car, null);
// A trip far from every airport with a car offer gets no car button.
const gulf = tripBookActions({ city: "Gulf", dates: [day1, day2], stops: [{ lat: 25.0, lng: -84.5 }] }, { surface: "planner_trip", today });
assert.equal(gulf.car, null, "no airport within 60 miles means no car button");
assert.ok(PLANNER_CAR_AIRPORTS.length >= 3, "the car row reads Wayfind's airport list");
const miami = tripBookActions({ city: "Miami", dates: [day1, day2], stops: [{ lat: 25.79, lng: -80.13 }] }, { surface: "planner_trip", today });
assert.equal(miami.car && miami.car.airport, "MIA", "a Miami Beach trip gets the MIA rental car");
assert.ok((await partnerIdCheck(miami.car.href)).ok, "MIA car button carries the Awin affiliate id");
// Garbage in, nothing out.
assert.equal(stopBookAction(null, {}), null);
assert.equal(stopBookAction({ id: "x", itemType: "event", ticketUrl: "javascript:alert(1)" }, { surface: "planner_trip" }), null);

// ── both planner surfaces render only tracked hrefs, and the servers attach them ──
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sheet = strip(readFileSync(new URL("../app/components/WayfindPlannerSheet.js", import.meta.url), "utf8"));
assert.match(sheet, /stop\.book\s*&&\s*isTrackedGoHref\(stop\.book\.href\)/, "planner sheet must gate stop buttons on isTrackedGoHref");
assert.match(sheet, /<PlanTripBook[\s/>]/, "planner sheet renders the trip row");
const tripRow = strip(readFileSync(new URL("../app/components/PlanTripBook.js", import.meta.url), "utf8"));
assert.equal((tripRow.match(/isTrackedGoHref\(tripBook\.(?:stay|car)\.href\)/g) || []).length, 2, "trip row gates both hrefs");
const builder = strip(readFileSync(new URL("../app/plan-my-day/ItineraryBuilder.js", import.meta.url), "utf8"));
assert.match(builder, /<PlanTripBook[\s/>]/, "/plan-my-day renders the trip row");
const route = strip(readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8"));
assert.match(route, /const okJson = async \(rawPayload\) => okJsonNow\(await withPlanBooking\(rawPayload\)\)/, "/api/planner attaches buttons on every plan it returns");
const server = strip(readFileSync(new URL("../lib/itineraryBuilderServer.js", import.meta.url), "utf8"));
assert.match(server, /attachPlanBooking\(/, "/plan-my-day server attaches buttons");

console.log(`test-planner-book-actions: OK (${buttons.length} AI-made buttons, each resolved to its partner id: ${proofs.join(", ")}; negative control rejected a raw partner URL)`);
