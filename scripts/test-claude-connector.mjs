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
const { handleConnectorRequest, SUPPORTED_VERSIONS, MODERN_VERSION, SERVER_INSTRUCTIONS, connectorAssistant } = await loadComponent(path.join(ROOT, "lib/connectorProtocol.js"), ROOT);
const { TOOL_LIST, CITY_NAMES, eventWindow, firstDayInWindow, resolveCity, listTools, bookingUrl, COMMISSION_NOTE, CONNECTOR_ASSISTANTS, UNKNOWN_ASSISTANT } = await loadComponent(path.join(ROOT, "lib/connectorTools.js"), ROOT);
const { connectorCard } = await loadComponent(path.join(ROOT, "lib/connectorCard.js"), ROOT);
const { guideList } = await loadComponent(path.join(ROOT, "lib/connectorData.js"), ROOT);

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
async function post(body, { headers = {}, method = "POST", with: use = deps, onCall, url = URL_ } = {}) {
  const init = { method, headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers } };
  if (method === "POST") init.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await handleConnectorRequest(new Request(url, init), { deps: use, onCall, now: () => NOW });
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
ok(r.body.result.tools.length === 7 && r.body.result.resultType === undefined, "tools/list lists the seven tools in the older shape");
ok(r.body.result.tools.some((t) => t.name === "find_things_to_do") && r.body.result.tools.some((t) => t.name === "find_events") && r.body.result.tools.some((t) => t.name === "get_place_details"), "the starter tools cover things to do, events and one place");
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
ok(r.status === 405 && r.headers.get("allow") === "POST, OPTIONS", "GET is 405 (no stream offered)");
r = await post(rpc("ping"), { headers: { origin: "https://evil.example" } });
ok(r.status === 403, "a foreign browser origin is refused");
r = await post(rpc("ping"), { headers: { origin: "https://claude.ai" } });
ok(r.status === 200 && r.headers.get("access-control-allow-origin") === "https://claude.ai", "claude.ai is an allowed origin and gets CORS");
r = await post(rpc("ping"), { headers: { origin: "https://chatgpt.com" } });
ok(r.status === 200 && r.headers.get("access-control-allow-origin") === "https://chatgpt.com", "chatgpt.com is an allowed origin");
r = await post(rpc("ping"), { headers: { origin: "https://chat.openai.com" } });
ok(r.status === 200, "chat.openai.com is an allowed origin");
r = await post(rpc("ping"), { headers: { origin: "https://grok.com" } });
ok(r.status === 200 && r.headers.get("access-control-allow-origin") === "https://grok.com", "grok.com is an allowed origin");
r = await post(rpc("ping"), { headers: { origin: "https://x.com" } });
ok(r.status === 200, "x.com is an allowed origin");
r = await post(null, { method: "OPTIONS", headers: { origin: "https://chatgpt.com" } });
ok(r.status === 204 && r.headers.get("access-control-allow-origin") === "https://chatgpt.com" && /POST/.test(r.headers.get("access-control-allow-methods") || ""), "ChatGPT preflight is answered");
r = await post(null, { method: "OPTIONS", headers: { origin: "https://evil.example" } });
ok(r.status === 403, "a foreign preflight is refused");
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
// 2026-12-26, real data: the event's own written schedule named that very day
// (Wonderland Circus "Sat Dec 26 ... at 2 PM and 7 PM", Holidays in Paradise
// "Saturdays only") and the answer still said the day was not confirmed.
const listed = event("listed-shows", { start_date: "2026-11-21", end_date: "2027-01-02", select_nights: true, start_time: null, end_time: null, schedule_note: "Select dates through Sat Jan 2. Remaining shows: Sat Dec 26, Mon Dec 28, Tue Dec 29 and Wed Dec 30 at 2 PM and 7 PM; Sun Dec 27 at 1 PM and 5 PM; New Year's Eve, Thu Dec 31, at 2 PM; final shows Sat Jan 2 at 2 PM and 7 PM. No show Jan 1." });
const saturdays = event("saturday-street", { start_date: "2026-11-21", end_date: "2026-12-26", select_nights: true, start_time: "14:00", end_time: "20:00", schedule_note: "Saturdays only, Nov 21 – Dec 26, 2–8 PM." });
const nightly = event("nightly-lights", { start_date: "2026-11-14", end_date: "2027-01-03", start_time: null, end_time: null, schedule_note: "Season Nov 14 2026 to Jan 3 2027. Light shows nightly 6:30 PM to 9:30 PM." });
const withNotes = { with: { ...deps, readEvents: async () => [listed, saturdays, nightly, run] } };
const cardOn = async (args, slug) => (await call("find_events", { city: "Sarasota", ...args }, withNotes)).structuredContent.events.find((x) => x.event_id === slug);
let c = await cardOn({ start_date: "2026-12-26" }, "listed-shows");
ok(c && c.next_date_in_range === "2026-12-26" && !("day_not_confirmed" in c) && /2 PM and 7 PM/.test(c.schedule), "a day the written schedule lists is confirmed, and its show times stay");
c = await cardOn({ start_date: "2026-12-26" }, "saturday-street");
ok(c && c.next_date_in_range === "2026-12-26" && !("day_not_confirmed" in c), "a \"Saturdays only\" schedule confirms a Saturday");
c = await cardOn({ start_date: "2026-12-26" }, "nightly-lights");
ok(c && c.next_date_in_range === "2026-12-26" && !("day_not_confirmed" in c), "a nightly schedule confirms an ordinary night");
c = await cardOn({ start_date: "2026-12-25" }, "nightly-lights");
ok(c && !("next_date_in_range" in c) && /not confirmed/.test(c.day_not_confirmed), "a nightly schedule never promises Christmas Day");
c = await cardOn({ start_date: "2027-01-01" }, "listed-shows");
ok(!c, "a day the schedule rules out (\"No show Jan 1\") is never offered");
c = await cardOn({ start_date: "2027-01-01", end_date: "2027-01-02" }, "listed-shows");
ok(c && c.next_date_in_range === "2027-01-02", "a window that spans a ruled out day answers the next show day");
// 2026-12-30, real data (McKee Jungle Lights, Vero Beach): find_events offered
// it for Dec 31 and Jan 1 as "not confirmed" while its own schedule, printed in
// the same answer, said "Closed Dec 24, 25, 31 and Jan 1". A written closure
// leaves the event out on that day; the open nights around it stay listed.
const closedNights = event("closed-nights", { start_date: "2026-11-29", end_date: "2027-01-02", start_time: null, end_time: null, schedule_note: "31 nights Nov 29 2026-Jan 2 2027, 6-9 PM (last entry 8:30). Closed Dec 24, 25, 31 and Jan 1. Regular nights through Dec 16; premium nights Dec 17-Jan 2 add Santa (12/16-12/23) or holiday characters and a model train. Advance online tickets encouraged." });
const withClosed = { with: { ...deps, readEvents: async () => [closedNights] } };
const closedOn = async (args) => ((await call("find_events", { city: "Sarasota", ...args }, withClosed)).structuredContent.events || []).find((x) => x.event_id === "closed-nights");
ok(await closedOn({ start_date: "2026-12-30" }), "an open night of a run with written closures is still listed");
ok(!(await closedOn({ start_date: "2026-12-31" })), "a night the schedule says is closed (Dec 31) is never offered");
ok(!(await closedOn({ start_date: "2027-01-01" })), "a night the schedule says is closed (Jan 1) is never offered");
ok(!(await closedOn({ start_date: "2026-12-24", end_date: "2026-12-25" })), "a window of only closed nights offers nothing");
c = await closedOn({ start_date: "2026-12-31", end_date: "2027-01-02" });
ok(c && !["2026-12-31", "2027-01-01"].includes(c.next_date_in_range) && /Closed Dec 24, 25, 31 and Jan 1/.test(c.schedule), "a window across closed nights still lists the open night after them, with its schedule");
e = await call("get_event_details", { event_id: "closed-nights" }, withClosed);
ok(/Closed Dec 24, 25, 31 and Jan 1/.test(JSON.stringify(e.structuredContent)), "details still carry the written schedule with its closed nights");
// 2026-12-30, real data (Tampa, Dec 31): find_events said "Check admission" for
// the Victorian Christmas Stroll (its page: adults $20, seniors $18, ages 4 to
// 18 $14) and for Holiday Lights in the Gardens (its page: no tickets, $10
// suggested donation). The connector prints the page's own price line; a page
// line with no price never hides a price the row holds; "Check admission" stays
// only when neither has a price. Ids are the live wf_events ones.
const priced = [
  event("victorian-christmas-stroll-henry-b-plant-museum-2026", { event_name: "45th Annual Victorian Christmas Stroll", venue: "Henry B. Plant Museum", category: "holiday", city: "Tampa", lat: 27.9463553, lng: -82.4640404, start_date: "2026-11-27", end_date: "2026-12-31", start_time: null, end_time: null, is_free: false, price_min: null, admission_offer: "paid", official_ticket_url: null }),
  event("holiday-lights-florida-botanical-gardens-2026", { event_id: "holiday-lights-florida-botanical-2026", event_name: "Holiday Lights in the Gardens", venue: "Florida Botanical Gardens", category: "holiday", city: "Largo", lat: 27.8831, lng: -82.80861, start_date: "2026-11-27", end_date: "2027-01-03", start_time: null, end_time: null, is_free: false, price_min: null, official_ticket_url: null }),
  event("glowing-gardens-2026", { event_name: "Glowing Gardens", venue: "Jacksonville Arboretum & Botanical Gardens", category: "holiday", city: "Jacksonville", lat: 30.3505, lng: -81.5453, start_date: "2026-11-27", end_date: "2027-01-03", start_time: null, end_time: null, is_free: false, price_min: 12 }),
  event("miracle-on-orange-2026", { event_name: "Miracle on Orange at The Courtesy", venue: "The Courtesy", category: "holiday", city: "Winter Park", lat: 28.587212, lng: -81.3627143, start_date: "2026-11-10", end_date: "2027-01-02", start_time: null, end_time: null, is_free: false, price_min: 12 }),
  event("unpriced-walk-in", { event_name: "Corner shop walk in", venue: "Corner Shop", city: "Tampa", lat: 27.95, lng: -82.46, start_date: "2026-11-27", end_date: "2026-12-31", start_time: null, end_time: null, is_free: null, price_min: null, official_ticket_url: null }),
];
const withPriced = { with: { ...deps, readEvents: async () => priced } };
const tampaNye = (await call("find_events", { city: "Tampa", start_date: "2026-12-31", limit: 20 }, withPriced)).structuredContent.events || [];
const costOf = (id) => (tampaNye.find((x) => x.event_id === id) || {}).cost;
ok(/\$20\b/.test(costOf("victorian-christmas-stroll-henry-b-plant-museum-2026") || "") && /\$14\b/.test(costOf("victorian-christmas-stroll-henry-b-plant-museum-2026") || ""), "the Victorian Christmas Stroll shows its page's prices, not \"Check admission\"");
ok(/\$10 suggested donation/.test(costOf("holiday-lights-florida-botanical-gardens-2026") || ""), "Holiday Lights in the Gardens shows its page's $10 suggested donation, not \"Check admission\"");
ok(costOf("unpriced-walk-in") === "Check admission", "\"Check admission\" stays when the page has no price either");
ok(tampaNye.length === 3 && tampaNye.every((x) => x.event_id === "unpriced-walk-in" || x.cost !== "Check admission"), "no event with a page price says \"Check admission\"");
e = await call("get_event_details", { event_id: "victorian-christmas-stroll-henry-b-plant-museum-2026" }, withPriced);
ok(/Adults \$20/.test(e.structuredContent.cost || ""), "event details carry the same page price line");
e = await call("get_event_details", { event_id: "glowing-gardens-2026" }, withPriced);
ok(/^\$22 adults ages 16 and up/.test(e.structuredContent.cost), "Glowing Gardens carries the arboretum's printed price, not the member child floor");
e = await call("get_event_details", { event_id: "miracle-on-orange-2026" }, withPriced);
ok(e.structuredContent.cost === "From $12 · check fees", "a page line that names no price never hides the price the row holds");
const freeTampa = (await call("find_events", { city: "Tampa", start_date: "2026-12-31", free_only: true, limit: 20 }, withPriced)).structuredContent.events || [];
ok(!freeTampa.some((x) => ["victorian-christmas-stroll-henry-b-plant-museum-2026", "holiday-lights-florida-botanical-gardens-2026"].includes(x.event_id)), "a suggested donation or a paid ticket is never listed as free");
c = await cardOn({ start_date: "2026-12-25", end_date: "2026-12-26" }, "saturday-street");
ok(c && c.next_date_in_range === "2026-12-26", "a window answers the first day we can promise, not an unconfirmed day before it");
c = await cardOn({ start_date: "2026-12-26" }, "select-nights");
ok(c && !("next_date_in_range" in c) && /not confirmed/.test(c.day_not_confirmed), "a hedged run (\"not every date is a performance\") is still never promised");
e = await call("get_event_details", { event_id: "saturday-street" }, withNotes);
ok(e.structuredContent.next_date === "2026-12-26" && !("day_not_confirmed" in e.structuredContent), "details name the next day the schedule confirms");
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
p = await call("find_things_to_do", { city: "Sarasota" });
ok(p.structuredContent.category === "things_to_do" && p.structuredContent.places[0].url.startsWith("https://www.gowayfind.com/"), "things to do defaults to attractions and links to Wayfind");
ok((await call("find_things_to_do", { city: "Sarasota", vibe: "food" })).structuredContent.category === "restaurants", "a food vibe reads the restaurant ranking");
ok((await call("find_things_to_do", { city: "Sarasota", vibe: "casino" })).isError === true, "an unknown vibe is refused");
e = await call("find_things_to_do", { city: "Sarasota", date: "2026-12-26" });
ok(Array.isArray(e.structuredContent.events) && e.structuredContent.events.some((row) => row.event_id === "lights-one"), "a date adds events happening that day");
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
ok(bookUrls.filter((u) => u.includes("/api/viator/go")).length >= 1 && bookUrls.filter((u) => u.includes("/api/viator/go")).every((u) => /surface=assistant_connector(?:&|$)/.test(u)), "a caller we cannot name is tagged assistant, never guessed to be Claude");

// ── each assistant is tagged as itself (owner direction 2026-12-24) ─────────
// Every Wayfind link in an answer names the assistant that asked, from a fixed
// list, so a visit or sale from ChatGPT is never counted as Claude's.
const taggedLinks = async (opts) => {
  const out = [await call("find_places", { city: "Sarasota", category: "things_to_do" }, opts), await call("get_event_details", { event_id: "lights-one" }, opts), await call("find_events", { when: "next_30_days", limit: 20 }, opts)];
  const urls = [];
  (function walk(v) { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); else if (typeof v === "string" && v.startsWith("https://www.gowayfind.com/")) urls.push(v); })(out.map((a) => a.structuredContent));
  return urls;
};
const tagsOf = (urls) => ({
  sources: [...new Set(urls.map((u) => (u.match(/[?&]utm_source=([^&]*)/) || [])[1]).filter((x) => x !== undefined))],
  surfaces: [...new Set(urls.map((u) => (u.match(/[?&](?:surface|campaign)=([a-z]+)_connector/) || [])[1]).filter(Boolean))],
  count: urls.length,
});
const tagOpts = (over) => ({ headers: { "mcp-protocol-version": "2025-11-25", ...(over.headers || {}) }, ...(over.url ? { url: over.url } : {}) });
const expectTag = async (label, over, want) => {
  const t = tagsOf(await taggedLinks(tagOpts(over)));
  ok(t.count > 5 && t.sources.length === 1 && t.sources[0] === want && t.surfaces.length >= 1 && t.surfaces.every((x) => x === want), `${label}: every link is tagged ${want} (got ${JSON.stringify(t)})`);
};
ok(CONNECTOR_ASSISTANTS.join(",") === "claude,chatgpt,grok,gemini" && UNKNOWN_ASSISTANT === "assistant", "the assistant names a link may carry are a fixed list");
for (const name of CONNECTOR_ASSISTANTS) await expectTag(`address ?src=${name}`, { url: `${URL_}?src=${name}` }, name);
await expectTag("Origin chatgpt.com", { headers: { origin: "https://chatgpt.com" } }, "chatgpt");
await expectTag("Origin grok.com", { headers: { origin: "https://grok.com" } }, "grok");
await expectTag("Origin claude.ai", { headers: { origin: "https://claude.ai" } }, "claude");
await expectTag("User-Agent Claude-User", { headers: { "user-agent": "Claude-User (+https://support.anthropic.com/)" } }, "claude");
await expectTag("User-Agent openai-mcp", { headers: { "user-agent": "openai-mcp/1.0.0" } }, "chatgpt");
await expectTag("no signal (curl)", { headers: { "user-agent": "curl/8.5.0" } }, "assistant");
await expectTag("the address beats the Origin", { url: `${URL_}?src=grok`, headers: { origin: "https://chatgpt.com" } }, "grok");
// A made-up or hostile name is never written into a link.
for (const bad of ["facebook", "claude&utm_campaign=x", "CHATGPT ", "<script>", "claude_connector", "a".repeat(400)]) {
  const urls = await taggedLinks(tagOpts({ url: `${URL_}?src=${encodeURIComponent(bad)}` }));
  const t = tagsOf(urls);
  const want = bad.trim().toLowerCase() === "chatgpt" ? "chatgpt" : "assistant";
  ok(t.sources.length === 1 && t.sources[0] === want && !urls.some((u) => /utm_campaign|script|facebook|aaaa/.test(u)), `src=${bad.slice(0, 24)} is tagged ${want} and nothing else is written (got ${JSON.stringify(t)})`);
}
// Two callers at the same moment never swap tags.
const [mixA, mixB, mixC] = await Promise.all([taggedLinks(tagOpts({ url: `${URL_}?src=chatgpt` })), taggedLinks(tagOpts({ url: `${URL_}?src=claude` })), taggedLinks(tagOpts({}))]);
ok(tagsOf(mixA).sources.join() === "chatgpt" && tagsOf(mixB).sources.join() === "claude" && tagsOf(mixC).sources.join() === "assistant", `answers built at the same time keep their own tag (got ${JSON.stringify([tagsOf(mixA), tagsOf(mixB), tagsOf(mixC)])})`);
ok(connectorAssistant(new Request(`${URL_}?src=gemini`)) === "gemini" && connectorAssistant(new Request(URL_)) === "assistant" && connectorAssistant(new Request(URL_, { headers: { "user-agent": "Mozilla/5.0 Chrome/131" } })) === "assistant", "an ordinary browser or an empty caller is assistant");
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
ok(["claude", "chatgpt", "grok"].every((name) => docs.includes(`{CONNECTOR_URL}?src=${name}</code>`)), "the public page gives Claude, ChatGPT and Grok each their own address");
ok(TOOL_LIST.every((t) => docs.includes(`"${t.name}"`)) && docs.includes(URL_), "the public page describes every tool and gives the exact address");
ok(/"\/connect"/.test(code("app/sitemap.js")) && /"\/support"/.test(code("app/sitemap.js")) && read("app/llms.txt/route.js").includes("/connect") && read("app/privacy/page.js").includes('href="/connect"'), "the page is in the sitemap and llms.txt, and the privacy page covers the connector");
ok(read("app/support/page.js").includes("hello@gowayfind.com") && read("app/support/page.js").includes("privacy@gowayfind.com") && read("app/privacy/page.js").includes("ChatGPT") && read("app/connect/page.js").includes("Grok"), "support contacts are public, and privacy and connect name ChatGPT and Grok");

if (fail.length) {
  console.error(`test-claude-connector: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-claude-connector: all ${pass} checks passed`);
