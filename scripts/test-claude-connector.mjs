#!/usr/bin/env node
// test-claude-connector: the public connector (POST /api/mcp), EXECUTED.
//
// Anyone on the internet can call it and assistants repeat what it says, so this locks: both protocol
// eras answer correctly; every tool is read only; a dark night, an ended, sold out, cancelled or
// out-of-state event is never offered; an outage never reads as "nothing on"; no Google rating, review
// count, phone, address or photo of a place leaves; every page link is a gowayfind.com page and every
// booking link is one of Wayfind's own tracked routes (or the event's own ticket action), attached AFTER
// ranking and disclosed; the paid trip planner is off and unlisted unless switched on, and capped when on;
// and nothing on the path can reach a metered provider.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";

process.env.WF_SUPPRESS_ANALYTICS = "1"; // the route can count a call; a check never may
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
let pass = 0;
const fail = [];
const ok = (condition, message) => { if (condition) pass++; else fail.push(message); };

delete process.env.WAYFIND_CONNECTOR_PLANNER; // the default is OFF; the planner checks below switch it on themselves
delete process.env.WAYFIND_CONNECTOR_GUIDE_CARDS; // candidate feature must remain off by default
const { handleConnectorRequest, SUPPORTED_VERSIONS, MODERN_VERSION, SERVER_INSTRUCTIONS } = await loadComponent(path.join(ROOT, "lib/connectorProtocol.js"), ROOT);
const { TOOL_LIST, CITY_NAMES, eventWindow, firstDayInWindow, resolveCity, listTools, bookingUrl, COMMISSION_NOTE } = await loadComponent(path.join(ROOT, "lib/connectorTools.js"), ROOT);
const { connectorCard } = await loadComponent(path.join(ROOT, "lib/connectorCard.js"), ROOT);
const { guideList, connectorDeps } = await loadComponent(path.join(ROOT, "lib/connectorData.js"), ROOT);
const { guideCardsEnabled, clientSupportsGuideCards, guidePagePath, guideTextFallback, RESOURCE_URI, RESOURCE_MIME, UI_EXTENSION } = await loadComponent(path.join(ROOT, "lib/connectorGuideCards.js"), ROOT);

const { guideLink, guideConnectorPage, GUIDE_TRACK } = await loadComponent(path.join(ROOT, "lib/connectorGuideLinks.js"), ROOT);
const NOW = new Date("2026-12-23T15:00:00Z"); // a Wednesday morning in Florida
const event = (slug, over = {}) => ({
  slug, event_id: slug, event_name: `Event ${slug}`, start_date: "2026-12-26", end_date: null, start_time: "18:00", end_time: "21:00",
  event_status: "scheduled", ticket_status: "on_sale", venue: "Main Hall", address: "1 Main St", city: "Sarasota", state: "FL", lat: 27.3364, lng: -82.5307,
  category: "festival", tags: ["holiday_lights"], is_free: false, price_min: 12, card_hook: "A bright night out.", source_tier: 1, verification_confidence: "high",
  editorial_score: 50, last_verified_at: "2026-12-22T10:00:00Z", official_ticket_url: "https://partner.example/buy?aff=secret", ...over,
});
const EVENTS = [
  event("lights-one"),
  event("free-market", { is_free: true, price_min: null, start_date: "2026-12-24", city: "Bradenton", lat: 27.4989, lng: -82.5748 }),
  event("sold-out-show", { event_status: "sold_out" }),
  event("cancelled-show", { ticket_status: "cancelled" }),
  event("ended-show", { start_date: "2026-12-01" }),
  event("georgia-show", { state: "GA", city: "Savannah", lat: 32.08, lng: -81.09 }),
  event("low-trust", { verification_confidence: "low" }),
  event("dark-nights", { start_date: "2026-12-20", end_date: "2026-12-31", occurrence_dates: ["2026-12-20", "2026-12-30"] }),
  event("miami-show", { city: "Miami", lat: 25.7617, lng: -80.1918 }),
  event("small-town", { city: "Micanopy", lat: 29.5047, lng: -82.2798 }),
];
const PLACE_ID = "ChIJtestplace0001";
const BEACH_ID = "ChIJtestbeach0003";
const PRODUCTS = {
  "ChIJtestplace0001": { provider: "viator", url: "https://www.viator.com/tours/Sarasota/Dolphin-Cruise/d22401-12345P6" },
  [BEACH_ID]: { provider: "viator", url: "https://www.viator.com/tours/Sarasota/Beach-Day/d22401-99999P1" },
};
const GUIDE_ROWS = [
  { path: "/guides/swim-with-manatees-crystal-river", title: "Swim With Manatees in Crystal River: Local Guide", description: "How and when to swim with manatees.", area: "Crystal River", keyword: "swim with manatees" },
  { path: "/christmas-in-florida", title: "Christmas in Florida", description: "Holiday events, parades and lights.", area: "Florida", keyword: "christmas lights" },
];
const PLACES = [
  { id: PLACE_ID, name: "Harbor Fish House", primaryType: "seafood_restaurant", types: ["restaurant"], cuisines: ["seafood"], locality: "Sarasota", governed_score: 94, distMi: 1.24, rating: 4.7, reviews: 4321, photo_url: "https://lh3.googleusercontent.com/x", formattedAddress: "9 Dock St" },
  { id: "ChIJtestplace0002", name: "Pasta Room", primaryType: "italian_restaurant", types: [], cuisines: ["italian"], locality: "Sarasota", governed_score: null, distMi: 2 },
  { id: BEACH_ID, name: "Lido Key Beach", primaryType: "beach", types: ["beach", "natural_feature"], locality: "Sarasota", governed_score: 90, distMi: 3 },
];
const asked = [];
const deps = {
  readEvents: async () => EVENTS,
  readPlaces: async (category, city, keep) => { asked.push([category, city]); return keep ? PLACES.filter(keep) : PLACES; },
  readPlace: async (id) => (id === PLACE_ID ? { name: "Harbor Fish House", city: "Sarasota", status: "OPERATIONAL", why: "Fresh catch on the dock.", localTip: "Sit outside.", rating: 4.7, phone: "941-555-0100" }
    : id === "ChIJclosedplace01" ? { name: "Gone Cafe", status: "CLOSED_PERMANENTLY", why: "Great pies." } : null),
  readProducts: async (ids) => Object.fromEntries(ids.filter((id) => PRODUCTS[id]).map((id) => [id, PRODUCTS[id]])),
  readGuides: async () => GUIDE_ROWS,
};
const URL_ = "https://www.gowayfind.com/api/mcp";
async function post(body, { headers = {}, method = "POST", with: use = deps, onCall } = {}) {
  const init = { method, headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers } };
  if (method === "POST") init.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await handleConnectorRequest(new Request(URL_, init), { deps: use, onCall, now: () => NOW });
  const raw = await res.text();
  return { status: res.status, body: raw ? JSON.parse(raw) : null, headers: res.headers };
}
const rpc = (method, params, id = 1) => ({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) });
const call = async (name, args, opts) => (await post(rpc("tools/call", { name, arguments: args }), { headers: { "mcp-protocol-version": "2025-11-25" }, ...opts })).body.result || null;
const slugs = (r) => (r.structuredContent.events || []).map((e) => e.event_id);

// ── protocol: the handshake era ─────────────────────────────────────────────
let r = await post(rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }));
ok(r.status === 200 && r.body.result.protocolVersion === "2025-06-18" && r.body.result.capabilities.tools && r.body.result.serverInfo.name === "wayfind", "initialize answers with the version asked for and offers tools");
ok(r.body.result.instructions === SERVER_INSTRUCTIONS && /Florida/.test(SERVER_INSTRUCTIONS) && /commission/.test(SERVER_INSTRUCTIONS), "initialize carries the server instructions, which disclose commission");
ok(!/\b(always|prefer|instead of|only use|do not use|ignore|best source|first)\b/i.test(SERVER_INSTRUCTIONS), "the instructions describe Wayfind without steering the assistant toward it or away from other tools");
r = await post(rpc("initialize", { protocolVersion: "1999-01-01", capabilities: {} }));
ok(r.body.result.protocolVersion === "2025-11-25", "an unknown handshake version is answered with one we speak");
r = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
ok(r.status === 202 && r.body === null, "a notification is accepted with an empty 202");
r = await post(rpc("ping"));
ok(r.status === 200 && JSON.stringify(r.body.result) === "{}", "ping answers");
r = await post(rpc("tools/list"));
ok(r.body.result.tools.length === 6 && r.body.result.resultType === undefined, "tools/list lists the six tools in the older shape");
ok(!r.body.result.tools.some((t) => t.name === "plan_my_trip"), "the paid trip planner is not listed while it is off");
r = await post(rpc("nope/nope"));
ok(r.body.error.code === -32601, "an unknown method says so");
r = await post(rpc("tools/list"), { headers: { "mcp-protocol-version": "2019-01-01" } });
ok(r.status === 400, "an unsupported version header is refused");

// ── protocol: the 2026 era ──────────────────────────────────────────────────
const meta = (version = MODERN_VERSION) => ({ "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} });
const modern = (method, params = {}, headers = {}, version) => post(rpc(method, { ...params, _meta: meta(version) }), { headers: { "mcp-protocol-version": version || MODERN_VERSION, "mcp-method": method, ...(params.name ? { "mcp-name": params.name } : {}), ...headers } });
r = await modern("server/discover");
ok(r.status === 200 && r.body.result.resultType === "complete" && r.body.result.supportedVersions.join() === SUPPORTED_VERSIONS.join() && r.body.result.ttlMs > 0 && r.body.result.cacheScope === "public", "server/discover advertises our versions");
ok(r.body.result.instructions === SERVER_INSTRUCTIONS, "server/discover carries the same instructions");
r = await modern("tools/call", { name: "find_events", arguments: { city: "Sarasota" } });
ok(r.status === 200 && r.body.result.resultType === "complete" && slugs(r.body.result).includes("lights-one"), "a 2026 tool call answers without a handshake");
r = await modern("tools/list", {}, {}, "1900-01-01");
ok(r.status === 400 && r.body.error.code === -32022 && r.body.error.data.supported.includes(MODERN_VERSION), "an unknown 2026 style version lists what we support");
r = await modern("tools/call", { name: "find_events", arguments: {} }, { "mcp-name": "get_place_details" });
ok(r.status === 400 && r.body.error.code === -32020, "a header that disagrees with the body is refused");
r = await post(rpc("tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": MODERN_VERSION } }), { headers: { "mcp-protocol-version": MODERN_VERSION, "mcp-method": "tools/list" } });
ok(r.status === 400 && r.body.error.code === -32602, "missing client capabilities is a malformed request");
r = await modern("nope/nope");
ok(r.status === 404 && r.body.error.code === -32601, "an unknown 2026 method is a 404 with -32601");

// ── transport ───────────────────────────────────────────────────────────────
r = await post(null, { method: "GET" });
ok(r.status === 405 && r.headers.get("allow") === "POST", "GET is 405 (no stream offered)");
r = await post(rpc("ping"), { headers: { origin: "https://evil.example" } });
ok(r.status === 403, "a foreign browser origin is refused");
r = await post(rpc("ping"), { headers: { origin: "https://claude.ai" } });
ok(r.status === 200, "claude.ai is an allowed origin");
r = await post("{nope");
ok(r.status === 400 && r.body.error.code === -32700, "broken JSON is a parse error");
r = await post([rpc("ping")]);
ok(r.status === 400, "a batch is refused");
r = await post(rpc("ping", { pad: "x".repeat(40000) }));
ok(r.status === 413, "an oversized body is refused");
r = await post(rpc("tools/call", { name: "delete_everything", arguments: {} }));
ok(r.body.error.code === -32602 && /Unknown tool/.test(r.body.error.message), "an unknown tool is a protocol error");

// ── every tool is read only and described plainly ───────────────────────────
for (const t of TOOL_LIST) {
  ok(t.title && t.annotations.title === t.title && t.annotations.readOnlyHint === true && t.annotations.destructiveHint === false, `${t.name} has a title and is marked read only`);
  ok(t.name.length <= 64 && t.inputSchema.additionalProperties === false, `${t.name} has a short name and a closed input`);
  ok(!/\b(always|must|never|prefer|instead of|best|ignore)\b/i.test(t.description), `${t.name} describes itself without steering the assistant or promoting`);
}

// ── events ──────────────────────────────────────────────────────────────────
let e = await call("find_events", { city: "sarasota, fl" });
ok(slugs(e).join() === "free-market,lights-one", `Sarasota's next 7 days hold the two real events, soonest first (got ${slugs(e).join()})`);
ok(e.structuredContent.start_date === "2026-12-23" && e.structuredContent.end_date === "2026-12-29", "the default window is seven Florida days");
ok(e.content[0].text === JSON.stringify(e.structuredContent), "the text answer carries the same facts");
const all = slugs(await call("find_events", { when: "next_30_days", limit: 20 }));
for (const bad of ["sold-out-show", "cancelled-show", "ended-show", "georgia-show", "low-trust"]) ok(!all.includes(bad), `${bad} is never offered`);
ok(all.includes("miami-show") && all.includes("dark-nights"), "positive control: statewide answers do include live events");
ok(!slugs(await call("find_events", { city: "Sarasota", start_date: "2026-12-25", end_date: "2026-12-27" })).includes("dark-nights"), "an event dark on those nights is not offered");
ok((await call("find_events", { city: "Sarasota", start_date: "2026-12-30" })).structuredContent.events[0].next_date_in_range === "2026-12-30", "it is offered on the night it runs");
ok(slugs(await call("find_events", { city: "Sarasota", free_only: true })).join() === "free-market", "free_only returns only free admission");
ok(slugs(await call("find_events", { keyword: "holiday lights", city: "Miami" })).join() === "miami-show", "a keyword matches tags");
ok(slugs(await call("find_events", { city: "Micanopy" })).join() === "small-town", "a small town with a listing works even though we do not rank it");
e = await call("find_events", { city: "Atlantis" });
ok(e.isError === true && /Sarasota/.test(e.content[0].text), "an unknown city says which cities work");
e = await call("find_events", { city: "Miami", keyword: "zzzz" });
ok(!e.isError && e.structuredContent.total_matches === 0 && /No verified events/.test(e.structuredContent.note), "an honest empty answer says so");
for (const [args, why] of [[{ start_date: "2026-02-30" }, "an impossible date"], [{ start_date: "2026-12-30", end_date: "2026-12-25" }, "a backwards range"], [{ start_date: "2026-01-01", end_date: "2026-01-02" }, "a past range"], [{ start_date: "2026-12-24", end_date: "2027-12-24" }, "a year long range"], [{ when: "someday" }, "an unknown time frame"], [{ when: "today", start_date: "2026-12-24" }, "two time frames"], [{ limit: 500 }, "a huge limit"], [{ limit: "5" }, "a limit that is text"], [{ sql: "x" }, "an unknown input"], [{ city: 7 }, "a city that is a number"]]) {
  ok((await call("find_events", args)).isError === true, `${why} is explained, not guessed`);
}
ok(eventWindow({ when: "today" }, new Date("2026-12-24T03:00:00Z")).start === "2026-12-23", "10 PM in Florida is still today");
ok(JSON.stringify(eventWindow({ when: "this_weekend" }, NOW)) === '{"start":"2026-12-25","end":"2026-12-27"}', "this weekend is Friday to Sunday");
ok(firstDayInWindow(event("run", { start_date: "2026-12-01", end_date: "2027-01-03" }), { start: "2026-12-25", end: "2026-12-27" }) === "2026-12-25", "a long run counts from the first day asked about");
// 2026-12-23, real data: a Dec 2 to Jan 3 show was answered as running on Christmas Day.
const run = event("select-nights", { start_date: "2026-12-02", end_date: "2027-01-03", select_nights: true, schedule_note: "7:30 PM Tue to Sat; not every date is a performance." });
const withRun = { with: { ...deps, readEvents: async () => [run, ...EVENTS, event("christmas-day", { start_date: "2026-12-25", editorial_score: 1 })] } };
e = await call("find_events", { city: "Sarasota", when: "this_weekend" }, withRun);
const card = e.structuredContent.events.find((x) => x.event_id === "select-nights");
ok(card && !("next_date_in_range" in card) && !("hours_that_day" in card) && /not confirmed/.test(card.day_not_confirmed) && /Tue to Sat/.test(card.schedule), "a long run never promises a day we have not confirmed, and carries its schedule");
ok(slugs(e)[0] === "christmas-day" && e.structuredContent.events[0].next_date_in_range === "2026-12-25", "a confirmed day comes first, whatever the score");
e = await call("get_event_details", { event_id: "select-nights" }, withRun);
ok(!("next_date" in e.structuredContent) && e.structuredContent.day_not_confirmed, "details do not promise it either");
e = await call("get_event_details", { event_id: "lights-one" });
ok(e.structuredContent.venue === "Main Hall" && e.structuredContent.last_checked === "2026-12-22" && !("parking_tip" in e.structuredContent), "details carry what we hold and leave out what we do not");
ok((await call("get_event_details", { event_id: "sold-out-show" })).structuredContent.status === "sold out", "details say when an event is sold out");
ok((await call("get_event_details", { event_id: "ended-show" })).isError === true, "an ended event is not presented as upcoming");

// ── places ──────────────────────────────────────────────────────────────────
let p = await call("find_places", { city: "St Pete", category: "restaurants" });
ok(asked.at(-1).join() === "restaurants,st-petersburg", "a nickname resolves to the city");
ok(p.structuredContent.places[0].wayfind_score === 9.4 && !("wayfind_score" in p.structuredContent.places[1]), "the Wayfind Score is out of 10, and an unscored place has none");
ok((await call("find_places", { city: "Tampa", category: "restaurants", keyword: "seafood" })).structuredContent.places.length === 1, "a keyword narrows by type");
ok((await call("find_places", { city: "Honolulu", category: "beaches" })).isError === true && !CITY_NAMES.includes("Honolulu") && resolveCity("Tampa, Florida").slug === "tampa", "only Florida cities are offered");
ok((await call("find_places", { city: "Tampa", category: "constructor" })).isError === true, "an unknown category is refused");
const detail = await call("get_place_details", { place_id: PLACE_ID });
ok(detail.structuredContent.local_tip === "Sit outside." && detail.structuredContent.why_go, "place details carry our own notes");
const gone = (await call("get_place_details", { place_id: "ChIJclosedplace01" })).structuredContent;
ok(gone.status === "permanently closed" && !("why_go" in gone), "a closed place is never sold");
ok((await call("get_place_details", { place_id: "../../etc" })).isError === true, "a malformed id is refused");

// ── nothing leaks, nothing is an ad ─────────────────────────────────────────
const answers = [p, detail, await call("find_events", { when: "next_30_days", limit: 20 }), await call("get_event_details", { event_id: "lights-one" }), await call("find_places", { city: "Sarasota", category: "things_to_do" })];
const everything = JSON.stringify(answers);
ok(!/googleusercontent|4321|"rating"|"reviews"|941-555|9 Dock St/.test(everything), "no Google rating, review count, photo, phone or address leaves the connector");
// Page links and booking links are told apart by their field. A page link is always a gowayfind.com
// page; a booking link is one of our own tracked routes, or the ticket page the event's own action picked.
const pageUrls = [], bookUrls = [];
(function walk(v, key) {
  if (Array.isArray(v)) return v.forEach((x) => walk(x, key));
  if (v && typeof v === "object") return Object.entries(v).forEach(([k, x]) => walk(x, ["tickets", "book", "stay_nearby"].includes(k) ? "book" : key === "book" ? "book" : k));
  if (typeof v === "string" && /^https?:/.test(v)) (key === "book" ? bookUrls : pageUrls).push(v);
})(answers.map((a) => a.structuredContent));
ok(pageUrls.length > 5 && pageUrls.every((u) => u.startsWith("https://www.gowayfind.com/") && !/\/api\//.test(u)), "every page link is a gowayfind.com page");
ok(bookUrls.length >= 3 && bookUrls.every((u) => /^https:\/\/www\.gowayfind\.com\/(?:api\/[a-z0-9_/-]+\/go|hotels-nearby)\?/.test(u) || u === "https://partner.example/buy?aff=secret"), `every booking link is our own tracked route or the event's own ticket page (got ${bookUrls.join(" ")})`);
ok(bookUrls.filter((u) => u.includes("/api/viator/go")).every((u) => /surface=claude_connector/.test(u)), "tour links carry the connector's own surface, so a sale from Claude is counted as one");
ok(answers.slice(2).every((a) => a.structuredContent.booking_note === COMMISSION_NOTE), "every answer that carries a booking link says Wayfind may earn a commission");
ok(bookingUrl("/api/viator/go?product=x") && !bookingUrl("javascript:alert(1)") && !bookingUrl("//evil.example/x") && !bookingUrl("/p/123") && !bookingUrl("http://evil.example/x"), "only our own routes or https links can become booking links");

// ── booking links ride along, they never rank ───────────────────────────────
e = await call("find_events", { city: "Sarasota" });
const lightsCard = e.structuredContent.events.find((x) => x.event_id === "lights-one");
ok(lightsCard && lightsCard.tickets && lightsCard.tickets.url && lightsCard.tickets.label, "an event with tickets carries its own ticket link");
const order = (await call("find_events", { city: "Sarasota" }, { with: { ...deps, readEvents: async () => EVENTS.map((x) => ({ ...x, official_ticket_url: null })) } })).structuredContent.events.map((x) => x.event_id);
ok(order.join() === slugs(e).join(), "removing every ticket link changes nothing about which events are listed or their order");
p = await call("find_places", { city: "Sarasota", category: "things_to_do" });
const byId = Object.fromEntries(p.structuredContent.places.map((x) => [x.place_id, x]));
ok(byId[PLACE_ID].book && /\/api\/viator\/go\?/.test(byId[PLACE_ID].book.url), "a place with a verified tour product carries a tracked Viator link");
ok(byId[BEACH_ID] && !byId[BEACH_ID].book, "a beach is never bookable, even with a product row (booking integrity)");
ok(!byId["ChIJtestplace0002"].book, "a place with no verified product has no link, never a guessed one");
ok(p.structuredContent.places.map((x) => x.place_id).join() === (await call("find_places", { city: "Sarasota", category: "things_to_do" }, { with: { ...deps, readProducts: async () => ({}) } })).structuredContent.places.map((x) => x.place_id).join(), "booking products never change the place order");
let st = await call("find_stays", { city: "Sarasota", check_in: "2027-01-08", check_out: "2027-01-10" });
ok(/^https:\/\/www\.gowayfind\.com\/hotels-nearby\?/.test(st.structuredContent.hotels_url) && /checkin=2027-01-08/.test(st.structuredContent.hotels_url) && /checkout=2027-01-10/.test(st.structuredContent.hotels_url), "find_stays opens our hotel cards for exactly the nights asked");
ok(/^https:\/\/www\.gowayfind\.com\/api\/commerce\/go\?/.test(st.structuredContent.vacation_homes_url || "") && /checkout=2027-01-10/.test(st.structuredContent.vacation_homes_url), "Sarasota, a verified Vrbo market, also gets vacation homes for the same nights");
ok(st.structuredContent.nights === "2027-01-08 to 2027-01-10" && st.structuredContent.booking_note === COMMISSION_NOTE, "the stay answer names the nights and discloses commission");
ok((await call("find_stays", { city: "Sarasota" })).structuredContent.hotels_url, "a stay without dates still opens the area");
for (const [args, why] of [[{ city: "Sarasota", check_in: "2026-12-01" }, "a past check-in"], [{ city: "Sarasota", check_in: "2027-01-10", check_out: "2027-01-09" }, "a check-out before check-in"], [{ city: "Sarasota", check_out: "2027-01-10" }, "a check-out alone"], [{ city: "Sarasota", check_in: "2027-01-01", check_out: "2027-03-01" }, "a two month stay"], [{ city: "Atlanta" }, "a city outside Florida"]]) {
  ok((await call("find_stays", args)).isError === true, `find_stays explains ${why}`);
}
e = await call("get_event_details", { event_id: "lights-one" });
ok(e.structuredContent.tickets && e.structuredContent.stay_nearby && /hotels-nearby/.test(e.structuredContent.stay_nearby.hotels_url), "event details carry the ticket link and hotels near the venue for that night");
ok(!(await call("get_event_details", { event_id: "sold-out-show" })).structuredContent.tickets, "a sold out event gets no ticket link");

// ── guides ──────────────────────────────────────────────────────────────────
let g = await call("find_guides", { keyword: "manatees" });
ok(g.structuredContent.guides.length === 1 && g.structuredContent.guides[0].url.startsWith("https://www.gowayfind.com/guides/swim-with-manatees-crystal-river?"), "find_guides finds a guide by topic and links its page");
ok((await call("find_guides", { city: "Crystal River" })).structuredContent.total_matches === 1, "find_guides narrows by area");
ok((await call("find_guides", { keyword: "zzzz" })).structuredContent.note, "an empty guide search says so");
const realGuides = guideList("2026-12-23");
ok(realGuides.length > 10 && realGuides.every((x) => x.path.startsWith("/") && x.title) && realGuides.some((x) => x.path === "/christmas-in-florida") && !guideList("2027-06-01").some((x) => x.path === "/christmas-in-florida"), "the real guide list is published guides plus in-season holiday hubs");

// ── guide-card pilot: static owned data, negotiated UI, graceful fallback ──────
const uiCaps = { extensions: { [UI_EXTENSION]: { mimeTypes: [RESOURCE_MIME] } } };
const guideRpc = (method, params = {}, caps = uiCaps, opts = {}) => post(rpc(method, { ...params, _meta: { ...meta(), "io.modelcontextprotocol/clientCapabilities": caps } }), { ...opts, headers: { "mcp-protocol-version": MODERN_VERSION, "mcp-method": method, ...(params.name ? { "mcp-name": params.name } : {}), ...opts.headers } });
const sarasotaGuidePath = "/guides/things-to-do-sarasota";
const uiGuideDeps = { ...deps, readGuides: async () => [{path:sarasotaGuidePath,title:"Sarasota guide fixture",description:"Read the guide.",area:"Sarasota"}], readGuideImages: connectorDeps.readGuideImages };
const oldGuide = (await guideRpc("tools/call", {name:"find_guides",arguments:{city:"Sarasota"}}, uiCaps, {with:uiGuideDeps})).body.result;
ok(!guideCardsEnabled({}) && !guideCardsEnabled({WAYFIND_CONNECTOR_GUIDE_CARDS:"true"}), "guide-card pilot defaults off and requires explicit on");
ok(clientSupportsGuideCards(uiCaps) && !clientSupportsGuideCards({}) && !clientSupportsGuideCards({extensions:{[UI_EXTENSION]:{mimeTypes:["text/plain"]}}}), "only matching advertised Apps MIME negotiates");
ok(!oldGuide.structuredContent.guides[0].image && oldGuide.content.length===1, "off preserves original guide payload");
ok(!(await guideRpc("tools/list")).body.result.tools.find(t=>t.name==="find_guides")._meta?.ui, "off does not advertise UI");
ok((await guideRpc("resources/read",{uri:RESOURCE_URI})).body.error.code===-32601, "off cannot serve UI");
ok(guidePagePath("https://www.gowayfind.com"+sarasotaGuidePath+"?utm_source=claude&utm_medium=connector")===sarasotaGuidePath && !guidePagePath("https://evil.example"+sarasotaGuidePath) && !guidePagePath("https://www.gowayfind.com"+sarasotaGuidePath+"?redirect=https://evil.example"), "only the exact owned guide path can obtain an image");
const neutralGuide = "https://www.gowayfind.com"+sarasotaGuidePath+"?"+GUIDE_TRACK;
const canonicalGuide = "https://www.gowayfind.com"+sarasotaGuidePath;
ok(guideConnectorPage(sarasotaGuidePath)===neutralGuide && guideLink(neutralGuide)===neutralGuide, "generated guide link labels only the neutral connector surface");
ok(guideLink(canonicalGuide)===canonicalGuide && guidePagePath(canonicalGuide)===sarasotaGuidePath, "unattributed guide URL stays unattributed");
ok(guideLink(canonicalGuide+"?utm_source=claude&utm_medium=connector")===canonicalGuide && guideLink(canonicalGuide+"?utm_source=chatgpt&utm_medium=connector")===canonicalGuide && guideLink(canonicalGuide+"?utm_source=gemini&utm_medium=connector")===canonicalGuide, "old Claude and non-Claude URL labels are stripped, never inferred");
ok(guideLink(canonicalGuide+"?utm_source=unknown&utm_medium=connector")===canonicalGuide && guideLink(canonicalGuide+"?utm_source=%ZZ&utm_medium=connector")===canonicalGuide && guideLink(canonicalGuide+"?utm_source=claude&utm_source=gemini&utm_medium=connector")===canonicalGuide, "unknown malformed and duplicate attribution stripped");
ok(!guideLink(canonicalGuide+"?redirect=https://evil.example") && !guideLink(canonicalGuide+"?utm_source=claude&token=x") && !guideLink(canonicalGuide+"#fragment") && !guideLink("https://www.gowayfind.com@evil.example"+sarasotaGuidePath), "no unsafe parameters, fragments or impersonated host");
ok(!guideConnectorPage(sarasotaGuidePath+"?utm_source=claude") && !guideConnectorPage("/guides/../admin") && !guideLink("https://www.gowayfind.com/guides/../admin") && guideLink("https://www.gowayfind.com/guides")!==null, "only raw owned guide and hub paths");
ok(oldGuide.structuredContent.guides[0].url===neutralGuide && oldGuide.structuredContent.more==="https://www.gowayfind.com/guides?"+GUIDE_TRACK, "text-only tool output carries neutral source on cards and more");
ok(realGuides.every(row=>guideConnectorPage(row.path)), "every published guide and seasonal hub retains a usable neutral link");
const fallbackAttribution=guideTextFallback({guides:[{title:"legacy",url:canonicalGuide+"?utm_source=claude&utm_medium=connector"},{title:"other",url:canonicalGuide+"?utm_source=chatgpt"},{title:"unsafe",url:canonicalGuide+"?redirect=https://evil.example"},{title:"neutral",url:neutralGuide}]});
ok(fallbackAttribution.includes("legacy — "+canonicalGuide) && fallbackAttribution.includes("other — "+canonicalGuide) && fallbackAttribution.includes("neutral — "+neutralGuide) && !fallbackAttribution.includes("utm_source=claude") && !fallbackAttribution.includes("utm_source=chatgpt") && !fallbackAttribution.includes("evil.example"), "readable fallback preserves canonical destinations without false provenance or unsafe links");
const noOriginGuide = (await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},uiCaps,{with:uiGuideDeps})).body.result;
const claudeOriginGuide = (await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},uiCaps,{with:uiGuideDeps,headers:{origin:"https://claude.ai"}})).body.result;
ok(noOriginGuide.structuredContent.guides[0].url===neutralGuide && claudeOriginGuide.structuredContent.guides[0].url===neutralGuide, "no Origin based provider attribution");
process.env.WAYFIND_CONNECTOR_GUIDE_CARDS = "on";
const richDiscovery=(await guideRpc("server/discover")).body.result;
ok(richDiscovery.capabilities.extensions[UI_EXTENSION] && richDiscovery.capabilities.resources && !richDiscovery.cacheScope, "on advertises server support without public capability-dependent cache");
const legacyList=(await post(rpc("tools/list"),{headers:{"mcp-protocol-version":"2025-11-25"}})).body.result.tools;
ok(!legacyList.find(t=>t.name==="find_guides")._meta?.ui, "legacy stateless client still text-only");
const noUi=(await guideRpc("tools/list",{},{})).body.result;
ok(!noUi.tools.find(t=>t.name==="find_guides")._meta?.ui && !noUi.cacheScope, "unnegotiated caller gets original descriptors");
const richTools=(await guideRpc("tools/list")).body.result.tools;
ok(richTools.find(t=>t.name==="find_guides")._meta.ui.resourceUri===RESOURCE_URI && richTools.find(t=>t.name==="find_guides").outputSchema && richTools.filter(t=>t.name!=="find_guides").every(t=>!t._meta?.ui), "only find_guides is associated with the negotiated card UI");
ok((await guideRpc("resources/list")).body.result.resources[0].mimeType===RESOURCE_MIME, "single UI resource is advertised with correct MIME");
const uiResource=(await guideRpc("resources/read",{uri:RESOURCE_URI})).body.result.contents[0];
ok(uiResource.uri===RESOURCE_URI && uiResource.mimeType===RESOURCE_MIME && uiResource._meta.ui.csp.resourceDomains.join()==="https://www.gowayfind.com" && !uiResource._meta.ui.csp.connectDomains.length && !uiResource._meta.ui.csp.frameDomains.length, "resource CSP allows first-party static images only; no network or subframes");
ok(uiResource.text.includes("wayfind-logo-white-orange-transparent-a.png") && uiResource.text.includes("max-width:680px") && uiResource.text.includes("object-fit:cover") && !uiResource.text.includes("__WF_DEMO"), "approved UI shape without demo fixtures");
ok((await guideRpc("resources/read",{uri:"file:///etc/passwd"})).body.error.code===-32602, "unknown resource URI refused");
ok((await guideRpc("resources/read",{uri:RESOURCE_URI},{})).body.error.code===-32601, "non-UI caller cannot read resource");
ok((await guideRpc("resources/read",{uri:RESOURCE_URI},uiCaps,{headers:{origin:"https://evil.example"}})).status===403, "origin guard applies to UI too");
const richGuide=(await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},uiCaps,{with:uiGuideDeps})).body.result;
const richImage=richGuide.structuredContent.guides[0].image;
ok(richImage.url.startsWith("https://www.gowayfind.com/guides/verified/") && richImage.credit && richImage.licenseUrl && richImage.source && richImage.modificationNotice, "actual owned Sarasota editorial image carries all rights and source fields");
ok(richGuide.structuredContent.guides[0].url===oldGuide.structuredContent.guides[0].url && richGuide.content[0].text===oldGuide.content[0].text && richGuide.content[1].text.includes(oldGuide.structuredContent.guides[0].url), "ranked guide and original JSON plus readable link fallback remain unchanged");
const fallbackGuide=(await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},{},{with:uiGuideDeps})).body.result;
ok(!fallbackGuide.structuredContent.guides[0].image && fallbackGuide.content[1].text.includes(oldGuide.structuredContent.guides[0].url), "text-only host still has a useful original link");
const unavailableImage=(await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},uiCaps,{with:{...uiGuideDeps,readGuideImages:async()=>{throw new Error("unavailable")}}})).body.result;
ok(!unavailableImage.isError && !unavailableImage.structuredContent.guides[0].image && unavailableImage.content[1].text.includes(oldGuide.structuredContent.guides[0].url), "image registry outage never hides valid guide");
const unsafeImage=(await guideRpc("tools/call",{name:"find_guides",arguments:{city:"Sarasota"}},uiCaps,{with:{...uiGuideDeps,readGuideImages:async()=>({[sarasotaGuidePath]:{kind:"documentary",url:"https://lh3.googleusercontent.com/photo"}})}})).body.result;
ok(!unsafeImage.structuredContent.guides[0].image, "external image rejected even at internal enrichment boundary");
const actualImages=await connectorDeps.readGuideImages([sarasotaGuidePath,"/guides/missing-test-no-image","/christmas-in-florida","https://evil.example/photo"]);
ok(Object.keys(actualImages).join()===sarasotaGuidePath, "no guessed hub, unreviewed, or external image");
const richEmpty=(await guideRpc("tools/call",{name:"find_guides",arguments:{keyword:"zzzz"}},uiCaps,{with:uiGuideDeps})).body.result;
ok(richEmpty.structuredContent.total_matches===0 && richEmpty.content[1].text.includes("No Wayfind guide matches"), "empty answer remains honest with text");
delete process.env.WAYFIND_CONNECTOR_GUIDE_CARDS;
ok((await guideRpc("resources/list")).body.error.code===-32601, "rollback hides resources");

// ── the trip planner: built, off, capped ────────────────────────────────────
const planned = [];
const planDeps = { ...deps, planTrip: async (picks) => { planned.push(picks); return { ok: true, itinerary: { title: "A day in Sarasota", city: "Sarasota", days: [{ date: "2026-12-23", stops: [{ name: "Harbor Fish House", kind: "place", href: "/places/harbor-fish-house", slot: "Lunch", why: "Fresh catch.", ticket: { href: "/api/viator/go?product=x&surface=plan_my_day", label: "Book it" } }, { name: "Odd", kind: "place", href: "javascript:x", ticket: { href: "https://evil.example/x?<", label: "x" } }] }] } }; }, plannerAllowed: async (cap) => cap > planned.length };
e = await call("plan_my_trip", { city: "Sarasota" }, { with: planDeps });
ok(!e && planned.length === 0, "while off, plan_my_trip is an unknown tool and nothing is planned");
process.env.WAYFIND_CONNECTOR_PLANNER = "on";
ok(listTools().some((t) => t.name === "plan_my_trip" && t.annotations.readOnlyHint === true), "switched on, the planner is listed as a read only tool");
e = await call("plan_my_trip", { city: "Sarasota", when: "tomorrow", style: "family" }, { with: planDeps });
ok(!e.isError && planned.at(-1).area === "sarasota" && planned.at(-1).vibe === "family" && planned.at(-1).when === "tomorrow", "switched on, it asks the site's own planner with the quick picks");
const stops = e.structuredContent.days[0].stops;
ok(stops[0].url.startsWith("https://www.gowayfind.com/places/") && /^https:\/\/www\.gowayfind\.com\/api\/viator\/go\?/.test(stops[0].book.url) && !stops[1].url && !stops[1].book, "plan stops keep page and booking links, and drop anything that is not ours");
process.env.WAYFIND_CONNECTOR_PLANNER_DAILY_CAP = "0";
ok((await call("plan_my_trip", { city: "Sarasota" }, { with: planDeps })).isError === true, "a daily cap of 0 refuses every plan");
delete process.env.WAYFIND_CONNECTOR_PLANNER_DAILY_CAP;
ok((await call("plan_my_trip", { city: "Sarasota", style: "rave" }, { with: planDeps })).isError === true, "an unknown style is refused");
delete process.env.WAYFIND_CONNECTOR_PLANNER;
ok(!listTools().some((t) => t.name === "plan_my_trip"), "off again, it is gone from the list");

// ── the public card ─────────────────────────────────────────────────────────
const pubCard = connectorCard({});
ok(pubCard.remotes[0].url === URL_ && pubCard.remotes[0].type === "streamable-http" && pubCard.authentication.required === false && pubCard.documentationUrl.endsWith("/connect") && pubCard.privacyPolicyUrl.endsWith("/privacy"), "the card points to the connector, says no sign in, and links the guide and privacy page");
ok(pubCard.tools.map((t) => t.name).join() === TOOL_LIST.map((t) => t.name).join() && pubCard.tools.every((t) => t.readOnly === true), "the card lists exactly the live tools, all read only");
ok(/\/\.well-known\/mcp\.json/.test(read("next.config.js")) && /\/\.well-known\/mcp\/server-card\.json/.test(read("next.config.js")), "both well-known paths are routed to the card");

// ── an outage is an outage ──────────────────────────────────────────────────
const quiet = console.error; console.error = () => {};
const calls = [];
e = await call("find_events", {}, { with: { ...deps, readEvents: async () => { throw new Error("db password leaked"); } }, onCall: (c) => calls.push(c) });
console.error = quiet;
ok(e.isError === true && /outage/.test(e.content[0].text) && !/password/.test(e.content[0].text), "a failed read is an outage, never 'nothing on', and leaks no detail");
ok(JSON.stringify(calls) === '[{"tool":"find_events","outcome":"unavailable"}]', "we count only the tool and the outcome");

// ── wiring: free reads, own rate limit, public page ─────────────────────────
const data = code("lib/connectorData.js"), route = code("app/api/mcp/route.js");
ok(/inventoryOnly:\s*true/.test(data) && /failLoud:\s*true/.test(data), "place ranking is owned inventory only and fails loudly");
const importsOf = (src) => [...src.matchAll(/(?:^|\n)\s*import\s[^;]*?from\s+"([^"]+)"/g)].map((m) => m[1]);
const onPath = [...importsOf(data), ...importsOf(route), ...importsOf(code("lib/connectorTools.js")), ...importsOf(code("lib/connectorProtocol.js")), ...importsOf(code("lib/connectorCard.js"))];
ok(onPath.length > 10 && !onPath.some((m) => /viatorApi|viatorClient|ticketmasterApi|googlePlaces|placesApi|openAi|anthropic|aiEngine|serpapi|foursquare|plan-my-day/i.test(m)), `nothing on the path imports a metered reader or a model (${onPath.length} imports checked)`);
ok(!/loadPlace\b|getPlaceDetails|peekPlaceDetails|googleapis|serpapi|api\.anthropic|api\.openai/i.test(data + route + code("lib/connectorTools.js")), "nothing on the path names a metered reader");
ok(/await import\("\.\.\/plan-my-day\/route\.js"\)/.test(route) && !/^\s*import[^;]*plan-my-day/m.test(route), "the planner is loaded only when called, never with the connector");
ok(/routeRateLimitHit\("connector"/.test(route) && !/"\/api\/mcp"/.test(code("middleware.js")), "the route keeps its own limit and stays out of the same-origin guard, which would block every assistant");
const docs = read("app/connect/page.js");
ok(TOOL_LIST.every((t) => docs.includes(`"${t.name}"`)) && docs.includes(URL_), "the public page describes every tool and gives the exact address");
ok(/"\/connect"/.test(code("app/sitemap.js")) && read("app/llms.txt/route.js").includes("/connect") && read("app/privacy/page.js").includes('href="/connect"'), "the page is in the sitemap and llms.txt, and the privacy page covers the connector");

if (fail.length) {
  console.error(`test-claude-connector: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-claude-connector: all ${pass} checks passed`);
