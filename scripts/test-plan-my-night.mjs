#!/usr/bin/env node
// Plan my night: sequencing, open hours, travel gap, no CTA when resolvers
// are empty, flag off (including the production host ignoring the query).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  PLAN_NIGHT_COPY,
  acceptPartnerCta,
  clockLabel,
  parseStartMinute,
  placeCovers,
  planMyNightEnabled,
  previewHostAllowsOverride,
  sequenceNight,
  startIsEvening,
  toPublicNight,
  travelMinutesBetween,
} from "../lib/planMyNight.js";
import { eveningWindow, buildPlanMyNight } from "../lib/planMyNightLoad.js";
import { resolveNightPartnerCta } from "../lib/planMyNightCta.js";
import { eventTicketCta } from "../lib/eventTicketDeals.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let pass = 0;
const fails = [];
const ok = (cond, msg) => { pass += 1; if (!cond) fails.push(msg); };

const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

for (const value of Object.values(PLAN_NIGHT_COPY)) {
  ok(typeof value === "string" && value.length > 0 && !/[-—–]/.test(value), "copy has a dash or is empty: " + value);
}
ok(previewHostAllowsOverride("www.gowayfind.com") === false, "production host is not a preview override host");
ok(previewHostAllowsOverride("wayfind-git-plan.vercel.app") === true, "vercel preview host allows the override");
ok(previewHostAllowsOverride("localhost") === true, "localhost allows the override");
ok(planMyNightEnabled({ env: {}, hostname: "www.gowayfind.com", search: "?plan_my_night_v1=1" }) === false, "production ignores the query");
ok(planMyNightEnabled({ env: {}, hostname: "www.gowayfind.com", search: "", posthog: { isFeatureEnabled: () => true } }) === false, "production ignores PostHog");
ok(planMyNightEnabled({ env: { PLAN_MY_NIGHT_V1: "true" }, hostname: "www.gowayfind.com" }) === false, "only the exact string 1 turns the env flag on");
ok(planMyNightEnabled({ env: { PLAN_MY_NIGHT_V1: "1" }, hostname: "www.gowayfind.com" }) === true, "env 1 enables the flag");
ok(planMyNightEnabled({ env: {}, hostname: "preview.vercel.app", search: "?plan_my_night_v1=1" }) === true, "preview query enables the flag");
ok(planMyNightEnabled({ env: {}, hostname: "preview.vercel.app", posthog: { isFeatureEnabled: (k) => k === "plan_my_night_v1" } }) === true, "preview PostHog true enables the flag");
ok(planMyNightEnabled({ env: {}, hostname: "preview.vercel.app", posthog: { isFeatureEnabled: () => "on" } }) === false, "a non boolean PostHog value stays off");
ok(planMyNightEnabled({}) === false, "missing everything stays off");

ok(parseStartMinute("19:30") === 19 * 60 + 30, "24 hour clock parses");
ok(parseStartMinute("7:30 PM") === 19 * 60 + 30, "pm clock parses");
ok(parseStartMinute("7pm") === 19 * 60, "compact pm parses");
ok(parseStartMinute("noonish") == null, "junk clock is null");
ok(startIsEvening(19 * 60) === true && startIsEvening(10 * 60) === false && startIsEvening(1 * 60) === true, "evening is 4pm through 3am");
ok(clockLabel(19 * 60) === "7:00 PM" && !clockLabel(19 * 60).includes("-"), "clock label has no dash");

const here = { lat: 27.95, lng: -82.46 };
const close = { lat: 27.955, lng: -82.45 };
const miami = { lat: 25.76, lng: -80.19 };
ok(travelMinutesBetween(here, close) >= 20 && travelMinutesBetween(here, close) <= 75, "a short hop gets the buffer and stays inside the night cap");
ok(travelMinutesBetween(here, miami) > 75, "Tampa to Miami is too far for one night hop");
ok(travelMinutesBetween(here, { lat: null, lng: null }) == null, "missing coordinates are not a made up gap");

const openEve = { openStart: 16 * 60, openEnd: 23 * 60 };
const lunch = { openStart: 11 * 60, openEnd: 14 * 60 };
const overnight = { openStart: 18 * 60, openEnd: 26 * 60 };
ok(placeCovers(openEve, 19 * 60, 75) === true, "dinner fits inside verified hours");
ok(placeCovers({ openStart: 17 * 60, openEnd: 20 * 60 }, 19 * 60, 75) === false, "a place that closes mid meal is not open");
ok(placeCovers(lunch, 19 * 60, 75) === false, "lunch hours are not an evening window");
ok(placeCovers({}, 19 * 60, 75) === false, "unknown hours are not treated as open");
ok(placeCovers(overnight, 60, 45) === true, "a bar open until 2am covers a 1am arrival");

function spot(id, extra) {
  return { id, name: id, lat: here.lat, lng: here.lng, openStart: 16 * 60, openEnd: 26 * 60, ...extra };
}
const earlyShow = { id: "show-early", name: "Early", lat: close.lat, lng: close.lng, startMinute: 18 * 60, endMinute: 19 * 60 };
const nightShow = { id: "show-night", name: "Night", lat: close.lat, lng: close.lng, startMinute: 21 * 60, endMinute: 22 * 60 + 30, score: 1 };
const scoredSecond = spot("dinner-second", { score: 99, rating: 5 });
const picked = sequenceNight({
  dinners: [spot("dinner-closed", lunch), spot("dinner-first", { score: 1, rating: 3 }), scoredSecond],
  shows: [earlyShow, nightShow],
  lateNights: [spot("late-closed", lunch), spot("late-open")],
  startMinute: 19 * 60,
});
ok(picked && picked.dinner.id === "dinner-first" && picked.show.id === "show-night" && picked.late.id === "late-open", "first fitting stop in given order wins, closed and too early are skipped");
ok(picked.dinner.score === 1, "the sequencer does not delete fields, and it did not jump to the higher score");
const skipped = sequenceNight({
  dinners: [spot("dinner-first"), scoredSecond],
  shows: [nightShow],
  lateNights: [spot("late-open")],
  startMinute: 19 * 60,
  skip: { dinner: ["dinner-first"] },
});
ok(skipped && skipped.dinner.id === "dinner-second", "swap skips the current dinner and takes the next that fits");
const tooFar = sequenceNight({
  dinners: [spot("dinner-first")],
  shows: [{ ...nightShow, lat: miami.lat, lng: miami.lng }, nightShow],
  lateNights: [spot("late-open")],
  startMinute: 19 * 60,
});
ok(tooFar && tooFar.show.id === "show-night" && tooFar.show.lat === close.lat, "a show past the travel cap is skipped for the next one");
ok(sequenceNight({ dinners: [spot("dinner-first", { lat: null, lng: null })], shows: [nightShow], lateNights: [spot("late-open")], startMinute: 19 * 60 }) == null, "no coordinates means no route");

const published = toPublicNight({
  city: "Tampa",
  date: "2026-12-11",
  start: "7:00 PM",
  stops: [{
    role: "dinner", id: "dinner-first", name: "First table", when: "7:00 PM",
    href: "/places/dinner-first", directions: "https://www.google.com/maps/dir/?api=1&destination=First",
    cta: null, rating: 4.8, score: 91, reviews: 200, wayfindScore: 91,
  }],
  gaps: [{ after: "dinner", minutes: 20 }],
});
ok(published.stops[0].cta == null && published.stops[0].rating == null && published.stops[0].score == null, "a public stop has no CTA and no score when the resolver is empty");
ok(!/"(?:rating|score|reviews|wayfindScore|editorial_score)"/.test(JSON.stringify(published)), "public JSON drops score fields");
ok(acceptPartnerCta({ href: "https://www.viator.com/tours/x", label: "Book", partner: "viator" }) == null, "a raw partner URL is not a CTA");
ok(acceptPartnerCta({ href: "/api/commerce/go?provider=viator&offer=sample", label: "Tickets", partner: "viator" }).href.startsWith("/api/commerce/go"), "our commerce route is kept");

const none = resolveNightPartnerCta({ role: "dinner", id: "ChIJnot-a-real-place", name: "A made up diner", lat: 27.95, lng: -82.46, types: ["restaurant"] });
ok(none == null, "no partner CTA when every resolver is empty");
const pier = resolveNightPartnerCta({ role: "show", id: "pier", name: "St. Pete Pier" });
ok(pier && pier.href.startsWith("/api/commerce/go?") && pier.href.includes("provider=viator") && !pier.href.includes("viator.com"), "Viator pin goes through commerce go");
const mahaffey = resolveNightPartnerCta({ role: "show", id: "mahaffey", name: "The Mahaffey Theater" });
ok(mahaffey && mahaffey.href.startsWith("/api/commerce/go?") && mahaffey.href.includes("provider=ticketnetwork"), "TicketNetwork pin goes through commerce go");
const tm = resolveNightPartnerCta({ role: "show", id: "event:sample-night", name: "Sample concert", eventId: "not-a-real-event-slug", ticketUrl: "https://www.ticketmaster.com/event/abc" });
ok(tm && tm.partner === "ticketmaster" && tm.href.startsWith("/api/ticketmaster/go?"), "Ticketmaster official URL goes through ticketmaster go");
const reserved = resolveNightPartnerCta(
  { role: "dinner", id: "ChIJtable", name: "Table place", types: ["restaurant"] },
  { reserveCaps: { state: "ok", lanes: { ChIJtable: "handoff" } }, date: "2026-12-11" },
);
ok(reserved && reserved.partner === "opentable" && reserved.href.startsWith("/api/reserve/go?"), "OpenTable handoff uses the reserve go route");
const direct = eventTicketCta("zootampa-christmas-wild-2026", { surface: "plan_my_night", page: "planmynight" });
const fromEvent = resolveNightPartnerCta({ role: "show", id: "event:zootampa-christmas-wild-2026", eventId: "zootampa-christmas-wild-2026", name: "Zoo lights night" });
if (direct && direct.href) {
  ok(fromEvent && fromEvent.href === direct.href && fromEvent.href.startsWith("/api/"), "event ticket resolver href is used as is");
} else {
  ok(fromEvent == null || fromEvent.href.startsWith("/api/"), "an empty event ticket resolver does not invent a link");
}

const friday = "2026-12-11";
const openLate = {
  periods: [{ open: { day: 5, hour: 17, minute: 0 }, close: { day: 5, hour: 23, minute: 0 } }],
  source: "manual_verified",
  verifiedAt: "2026-12-01T15:00:00.000Z",
  timezone: "America/New_York",
};
const window = eveningWindow(openLate, friday, 27.95, -82.46);
ok(window && window.openStart === 17 * 60 && window.openEnd === 23 * 60, "verified Friday hours become a 5pm to 11pm window (got " + JSON.stringify(window) + ")");
const shut = eveningWindow({
  periods: [{ open: { day: 5, hour: 9, minute: 0 }, close: { day: 5, hour: 14, minute: 0 } }],
  source: "manual_verified",
  verifiedAt: "2026-12-01T15:00:00.000Z",
  timezone: "America/New_York",
}, friday, 27.95, -82.46);
ok(shut == null, "a place closed before 4pm has no evening window");

function eventRow(slug, start, end) {
  return {
    slug, event_name: "Night show", short_title: "Night show", event_status: "scheduled",
    source_tier: 1, verification_confidence: "high", card_hook: "A real show",
    city: "Tampa", state: "FL", start_date: friday, end_date: friday,
    start_time: start, end_time: end, lat: close.lat, lng: close.lng,
    editorial_score: 88, popularity_score: 70,
  };
}
const now = new Date("2026-12-11T15:00:00Z");
const built = await buildPlanMyNight({
  city: "Tampa", start: "19:00", date: friday, now,
}, {
  findPlaces: async ({ query }) => ({
    status: "ok",
    places: query === "restaurant"
      ? [{ id: "dinner-a", name: "Dinner A", lat: here.lat, lng: here.lng, rating: 4.9, locality: "Tampa", types: ["restaurant"] }]
      : [{ id: "late-a", name: "Late A", lat: here.lat, lng: here.lng, locality: "Tampa", types: ["bar"] }],
  }),
  loadEvents: async () => [eventRow("plan-night-fixture-show", "21:00", "22:30")],
  hoursFor: async () => ({ openStart: 16 * 60, openEnd: 26 * 60 }),
  ctaFor: async () => null,
});
ok(built.status === 200 && built.body.ok === true && built.body.stops.length === 3, "a full route comes back from injected places and one event");
ok(built.body.stops.map((s) => s.role).join(",") === "dinner,show,late", "order is dinner, show, late");
ok(built.body.stops.every((s) => s.cta == null), "injected empty resolver leaves every CTA empty");
ok(!/"(?:rating|editorial_score|popularity_score|wayfindScore|reviews)"/.test(JSON.stringify(built.body)), "loader output has no score fields");
const unknown = await buildPlanMyNight({ city: "Narnia", now }, {
  findPlaces: async () => { throw new Error("should not search"); },
  loadEvents: async () => { throw new Error("should not load"); },
});
ok(unknown.status === 400 && unknown.body.reason === "unknown_city", "an unknown city fails before any read");
const down = await buildPlanMyNight({ city: "Tampa", date: friday, start: "19:00", now }, {
  findPlaces: async () => ({ status: "unavailable", reason: "not_configured", places: [] }),
  loadEvents: async () => [],
  hoursFor: async () => null,
  ctaFor: async () => null,
});
ok(down.status === 503 && down.body.reason === "unavailable", "a down place source is unavailable, not an empty night");

const ROUTE_CHILD = `
import { pathToFileURL } from "node:url";
const { GET } = await import(pathToFileURL(process.cwd() + "/app/api/plan-my-night/route.js").href);
const [url, host] = process.argv.slice(1);
const res = await GET(new Request(url, { headers: { host } }));
const body = await res.json();
console.log(JSON.stringify({ status: res.status, reason: body && body.reason }));
`;
function askRoute(envValue, url, host) {
  const res = spawnSync(process.execPath, ["--input-type=module", "-e", ROUTE_CHILD, "--", url, host], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, PLAN_MY_NIGHT_V1: envValue },
  });
  ok(res.status === 0, "route child failed: " + String(res.stderr || res.stdout || "").slice(0, 400));
  if (res.status !== 0) return { status: 0, reason: "" };
  return JSON.parse(String(res.stdout).trim().split("\n").pop());
}
const prodOff = askRoute("", "https://www.gowayfind.com/api/plan-my-night?city=Tampa&plan_my_night_v1=1", "www.gowayfind.com");
ok(prodOff.status === 404, "flag off is a 404 even with the query on the production host");
const textOff = askRoute("true", "https://www.gowayfind.com/api/plan-my-night?city=Tampa", "www.gowayfind.com");
ok(textOff.status === 404, "env true is still off");
const previewOff = askRoute("", "https://preview.vercel.app/api/plan-my-night?city=Tampa", "preview.vercel.app");
ok(previewOff.status === 404, "preview without the query or env is off");
const previewOn = askRoute("", "https://preview.vercel.app/api/plan-my-night?plan_my_night_v1=1&city=Nopeville", "preview.vercel.app");
ok(previewOn.status === 400 && previewOn.reason === "unknown_city", "preview query reaches the handler and rejects an unknown city");
const envOn = askRoute("1", "https://www.gowayfind.com/api/plan-my-night?city=Nopeville", "www.gowayfind.com");
ok(envOn.status === 400 && envOn.reason === "unknown_city", "env 1 reaches the handler on any host");

const page = read("app/plan-my-night/page.js");
const client = read("app/plan-my-night/client.js");
const routeSrc = read("app/api/plan-my-night/route.js");
const ctaSrc = read("lib/planMyNightCta.js");
const flagSrc = read("lib/planMyNightFlag.js");
ok(/notFound\(/.test(page) && /planMyNightEnabled/.test(page), "the page 404s through the flag");
ok(/plan_night_view/.test(client) && /plan_night_stop_cta_click/.test(client) && /plan_night_swap/.test(client), "the three analytics events are tracked");
ok(!/wayfindScore\s*\(/.test(page + client + routeSrc + ctaSrc + flagSrc), "plan my night does not call the score function");
ok(!/viator\.com|ticketmaster\.com|impact\.com|ticketnetwork\.com/.test(ctaSrc), "the CTA module does not embed a partner host");
ok(!/P00\d{5}/.test([page, client, routeSrc, ctaSrc, flagSrc, read("lib/planMyNight.js"), read("lib/planMyNightLoad.js")].join("\n")), "no partner id was added");
ok(/"\/api\/plan-my-night"/.test(read("middleware.js")), "middleware guards the route");
ok(/app\/plan-my-night\/page\.js/.test(read("scripts/check-destination-share.mjs")), "the page is classified for share");

if (fails.length) {
  console.error("test-plan-my-night: FAIL\n - " + fails.join("\n - "));
  process.exit(1);
}
console.log("test-plan-my-night: OK — " + pass + " assertions");
