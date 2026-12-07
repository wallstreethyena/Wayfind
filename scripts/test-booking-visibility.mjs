// Booking visibility (booking_visibility_v1). Off unless PostHog says exactly true
// or a preview host passes ?booking_visibility_v1=1. Flag off keeps today's UI.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { readBookingVisibilityEnabled, previewHostAllowsOverride, bookTableSheetOpen } from "../lib/bookingVisibility.js";
import { matchBookingReserveIntent } from "../lib/bookingReserveIntent.js";
import { widenCandidates, isReservePlatformUrl } from "../lib/bookingVisibilityWiden.js";
import { DEFAULT_PLACE_ALLOWLIST } from "../lib/bookingAgent/placeAllowlist.js";
import { agentEnabled, placeAllowed } from "../lib/bookingAgent/flags.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
let pass = 0;
const fail = (m) => { console.error("test-booking-visibility: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const TODAY = "2026-12-07";
const SUMMER = "ChIJb6B8uZx_3YgRjEUVK2NK1wE";

ok(readBookingVisibilityEnabled({}) === false, "a missing flag stays off");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: () => false } }) === false, "an explicit false stays off");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: () => "on" } }) === false, "a non boolean stays off");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled: () => true } }) === true, "exactly true turns the flag on");
ok(readBookingVisibilityEnabled({ posthog: { isFeatureEnabled() { throw new Error("down"); } } }) === false, "a thrown read stays off");
ok(previewHostAllowsOverride("wayfind-git-preview.vercel.app") === true && previewHostAllowsOverride("www.gowayfind.com") === false, "only preview hosts honor the query");
ok(readBookingVisibilityEnabled({ search: "?booking_visibility_v1=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query");
ok(readBookingVisibilityEnabled({ search: "?booking_visibility_v1=1", hostname: "wayfind-abc.vercel.app" }) === true, "a preview host can force the flag");
ok(readBookingVisibilityEnabled({ search: "?booking_visibility_v1=1", hostname: "localhost" }) === true, "localhost can force the flag");

const positives = [
  ["can you book us a table at Ulele", "named_place", (h) => h.intent.query === "Ulele"],
  ["reservation for 4 tonight", "party_time", (h) => h.intent.partySize === 4 && h.intent.date === TODAY],
  ["get us in somewhere", "get_in", (h) => h.intent && !h.intent.query],
  ["book dinner", "dinner", (h) => !h.intent.query && !h.intent.cuisine],
  ["book Ulele Friday at 7 for 4", "named_place", (h) => h.intent.query === "Ulele" && h.intent.partySize === 4 && h.intent.time === "19:00"],
];
for (const [phrase, matchedBy, check] of positives) {
  const hit = matchBookingReserveIntent(phrase, TODAY);
  ok(!!hit && hit.matchedBy === matchedBy && check(hit), phrase + " -> " + (hit && hit.matchedBy) + " " + JSON.stringify(hit && hit.intent));
}
const negatives = [
  "bookstore on Main",
  "the restaurant is booked solid",
  "Facebook event tonight",
  "book tickets for the lights for 4",
  "best christmas lights in tampa",
  "I read a book last night",
];
for (const phrase of negatives) {
  ok(matchBookingReserveIntent(phrase, TODAY) === null, "not a table request: " + phrase);
}
ok(matchBookingReserveIntent("book a table at The Bookstore", TODAY)?.intent?.query === "The Bookstore", "a table at a place named The Bookstore is still a table request");

ok(DEFAULT_PLACE_ALLOWLIST.length === 1 && DEFAULT_PLACE_ALLOWLIST[0] === SUMMER, "the allowlist is still only Summer House");
const siteOn = { status: "on" };
const switches = { BOOKING_AGENT_ENABLED: "1", BOOKING_AGENT_SITE_OPENTABLE: "1" };
ok(agentEnabled(switches, siteOn) === true && placeAllowed(switches, SUMMER) === true, "the allowlisted restaurant still passes both switches");
ok(placeAllowed(switches, "ChIJother") === false, "another restaurant is still refused");
ok(agentEnabled({}, siteOn) === false, "the agent stays off when its own switches are off");
const concierge = read("lib/reserveConcierge.js");
const offerAt = concierge.indexOf('type: "agent_offer"');
const gateAt = concierge.lastIndexOf("placeAllowed(env, placeId)", offerAt);
ok(offerAt > 0 && gateAt > 0 && offerAt - gateAt < 500, "the Fill it in for me offer still sits behind placeAllowed");
ok(concierge.slice(Math.max(0, gateAt - 80), offerAt).includes("agentEnabled(env, siteRow"), "the offer still requires the agent switches");

const actions = JSON.parse(read("data/first-party-actions.json"));
const records = [];
for (const place of Object.values(actions.places || {})) {
  const url = place && place.actions && place.actions.reservation_url && place.actions.reservation_url.url;
  if (url) records.push({ id: place.place_id, name: place.name, url });
}
for (const line of read("supabase/data-fixes/20261026_owner_reel_venues.sql").split("\n")) {
  const id = /^\s+\('([^']+)'/.exec(line);
  const name = /^\s+\('[^']+','([^']+)'/.exec(line);
  const url = /'(https:\/\/[^']+)'/.exec(line);
  if (id && url) records.push({ id: id[1], name: name ? name[1] : "", url: url[1] });
}
const linkSql = read("supabase/migrations/20261125223000_wf_reserve_platform_link_summer_house.sql");
const linkId = /'(ChIJ[^']+)'/.exec(linkSql);
const linkUrl = /'(https:\/\/www\.opentable\.com\/[^']+)'/.exec(linkSql);
ok(linkId && linkId[1] === SUMMER && linkUrl && isReservePlatformUrl(linkUrl[1]), "the only committed platform link is Summer House on OpenTable");
records.push({ id: linkId[1], name: "Summer House on the Lake", url: linkUrl[1] });
const widened = widenCandidates(records, DEFAULT_PLACE_ALLOWLIST);
const names = widened.map((row) => row.name).sort();
ok(widened.every((row) => row.id !== SUMMER), "Summer House is already allowlisted, so it is not a widen candidate");
ok(widened.some((row) => row.host === "resy.com" && /O'bricks/.test(row.name)), "O'bricks stays a Resy candidate and is not added to the allowlist");
ok(widened.filter((row) => row.host === "opentable.com").length === 3, "three OpenTable places in repo data are not on the allowlist: " + names.join(", "));
ok(widened.length === 4, "widen candidates from repo data: " + widened.length + " (" + names.join("; ") + ")");
ok(widenCandidates([{ id: "x", name: "Tickets", url: "https://www.ticketmaster.com/e/1" }], []).length === 0, "a ticket link is not a reservation platform");
console.log("booking_visibility widen candidates: " + widened.length);
for (const row of widened) console.log("  " + row.host + "  " + row.id + "  " + row.name);

const home = read("app/home.js");
const menu = read("app/components/sheets/Menu.js");
const boo = read("app/components/BooCompanion.js");
const detail = read("app/components/sheets/Detail.js");
ok(/\{bookingVisibility \? \(/.test(home) && /data-book-table="nav"/.test(home) && /nav_book_table_click", \{ surface: "nav" \}/.test(home), "the nav Book a table button renders only while the flag is on");
ok(/screen === "suggested" && bookingVisibility \? \(/.test(home) && /data-book-table="home"/.test(home), "the homepage entry renders only on the home screen while the flag is on");
ok(!/href=["']\/booking-agent["']/.test(home), "the nav does not send people to the notice page");
ok(bookTableSheetOpen("book", false) === false && bookTableSheetOpen("pick", true) === false && bookTableSheetOpen("book", true) === true, "the reserve sheet opens only for the book state with the flag on");
ok(/bookTableSheetOpen\(menuSheet, bookingVisibility\)/.test(menu) && menu.includes("How our booking helper works") && menu.includes('href="/booking-agent"'), "the sheet links the notice as how the helper works");
const panel = menu.slice(menu.indexOf("function BookTablePanel"), menu.indexOf("function playLunchCoin"));
const visible = [...panel.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]);
ok(visible.length >= 4 && visible.every((line) => !/[-–—]/.test(line)), "book a table copy has no dashes: " + visible.join(" | "));
ok(/data-chat-reserve="1"/.test(boo) && /bookVis && !wrapped/.test(boo) && /chat_reserve_handoff/.test(boo), "the chat quick action and handoff event exist behind the flag state");
ok(/const\s+ReserveConcierge\s*=\s*lazy\(\s*\(\)\s*=>\s*import\(\s*["']\.\/ReserveConcierge\.js["']\s*\)\s*\)/.test(boo), "Boo still lazy loads the concierge");
ok(/bookingVisibility \? <ReserveSurfaceEntry place=\{p\} surface="detail_similar"/.test(detail), "similar places grow a reserve entry only while the flag is on");
ok(/reserve_entry_shown/.test(read("app/components/ReserveSurfaceEntry.js")), "a shown reserve entry records its surface");

const Menu = (await loadComponent(path.join(ROOT, "app/components/sheets/Menu.js"), ROOT)).default;
const ctx = { menuSheet: "pick", setMenuSheet() {}, sheetDragStart() {}, sheetDragMove() {}, sheetDragEnd() {}, bookingVisibility: false, rollHistory: [], lunchAttemptsUsed: 0, homeRolling: false, INTENTS: [], user: null };
const offHtml = renderToStaticMarkup(createElement(Menu, { ctx }));
ok(!offHtml.includes("Book a table") && !offHtml.includes("How our booking helper works"), "flag off, the lunch sheet does not grow a book a table entry");
const onHtml = renderToStaticMarkup(createElement(Menu, { ctx: { ...ctx, menuSheet: "book", bookingVisibility: true } }));
ok(onHtml.includes("Book a table") && onHtml.includes("How our booking helper works") && onHtml.includes('href="/booking-agent"'), "flag on, the sheet is the reserve flow and links the notice from inside it");
ok(!onHtml.includes("Fill it in for me"), "opening the sheet does not offer the booking agent");

const PlannerRecs = (await loadComponent(path.join(ROOT, "app/components/PlannerRecs.js"), ROOT)).default;
const offRecs = PlannerRecs({ picks: [{ id: "ulele", name: "Ulele", isFood: true }], onBook() {} });
const walk = (node, hit) => {
  if (!node || typeof node !== "object") return hit;
  const name = node.type && node.type.name;
  if (name === "ReserveSurfaceEntry") hit.push(node.props && node.props.surface);
  const kids = node.props && node.props.children;
  for (const kid of Array.isArray(kids) ? kids : [kids]) walk(kid, hit);
  return hit;
};
ok(walk(offRecs, []).length === 0, "flag off, planner recommendations do not add a reserve entry");

console.log("test-booking-visibility: " + pass + " assertions passed");
