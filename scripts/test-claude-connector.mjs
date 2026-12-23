#!/usr/bin/env node
// test-claude-connector: the public connector (POST /api/mcp), EXECUTED.
//
// Anyone on the internet can call it and assistants repeat what it says, so this locks: both protocol
// eras answer correctly; every tool is read only; a dark night, an ended, sold out, cancelled or
// out-of-state event is never offered; an outage never reads as "nothing on"; no Google rating, review
// count, phone, address or photo of a place leaves; every link is a gowayfind.com page, never a partner
// link; and nothing on the path can reach a metered provider.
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

const { handleConnectorRequest, SUPPORTED_VERSIONS, MODERN_VERSION } = await loadComponent(path.join(ROOT, "lib/connectorProtocol.js"), ROOT);
const { TOOL_LIST, CITY_NAMES, eventWindow, firstDayInWindow, resolveCity } = await loadComponent(path.join(ROOT, "lib/connectorTools.js"), ROOT);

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
const PLACES = [
  { id: PLACE_ID, name: "Harbor Fish House", primaryType: "seafood_restaurant", types: ["restaurant"], cuisines: ["seafood"], locality: "Sarasota", governed_score: 94, distMi: 1.24, rating: 4.7, reviews: 4321, photo_url: "https://lh3.googleusercontent.com/x", formattedAddress: "9 Dock St" },
  { id: "ChIJtestplace0002", name: "Pasta Room", primaryType: "italian_restaurant", types: [], cuisines: ["italian"], locality: "Sarasota", governed_score: null, distMi: 2 },
];
const asked = [];
const deps = {
  readEvents: async () => EVENTS,
  readPlaces: async (category, city, keep) => { asked.push([category, city]); return keep ? PLACES.filter(keep) : PLACES; },
  readPlace: async (id) => (id === PLACE_ID ? { name: "Harbor Fish House", city: "Sarasota", status: "OPERATIONAL", why: "Fresh catch on the dock.", localTip: "Sit outside.", rating: 4.7, phone: "941-555-0100" }
    : id === "ChIJclosedplace01" ? { name: "Gone Cafe", status: "CLOSED_PERMANENTLY", why: "Great pies." } : null),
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
const call = async (name, args, opts) => (await post(rpc("tools/call", { name, arguments: args }), { headers: { "mcp-protocol-version": "2025-11-25" }, ...opts })).body.result;
const slugs = (r) => (r.structuredContent.events || []).map((e) => e.event_id);

// ── protocol: the handshake era ─────────────────────────────────────────────
let r = await post(rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }));
ok(r.status === 200 && r.body.result.protocolVersion === "2025-06-18" && r.body.result.capabilities.tools && r.body.result.serverInfo.name === "wayfind", "initialize answers with the version asked for and offers tools");
r = await post(rpc("initialize", { protocolVersion: "1999-01-01", capabilities: {} }));
ok(r.body.result.protocolVersion === "2025-11-25", "an unknown handshake version is answered with one we speak");
r = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
ok(r.status === 202 && r.body === null, "a notification is accepted with an empty 202");
r = await post(rpc("ping"));
ok(r.status === 200 && JSON.stringify(r.body.result) === "{}", "ping answers");
r = await post(rpc("tools/list"));
ok(r.body.result.tools.length === 4 && r.body.result.resultType === undefined, "tools/list lists the four tools in the older shape");
r = await post(rpc("nope/nope"));
ok(r.body.error.code === -32601, "an unknown method says so");
r = await post(rpc("tools/list"), { headers: { "mcp-protocol-version": "2019-01-01" } });
ok(r.status === 400, "an unsupported version header is refused");

// ── protocol: the 2026 era ──────────────────────────────────────────────────
const meta = (version = MODERN_VERSION) => ({ "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} });
const modern = (method, params = {}, headers = {}, version) => post(rpc(method, { ...params, _meta: meta(version) }), { headers: { "mcp-protocol-version": version || MODERN_VERSION, "mcp-method": method, ...(params.name ? { "mcp-name": params.name } : {}), ...headers } });
r = await modern("server/discover");
ok(r.status === 200 && r.body.result.resultType === "complete" && r.body.result.supportedVersions.join() === SUPPORTED_VERSIONS.join() && r.body.result.ttlMs > 0 && r.body.result.cacheScope === "public", "server/discover advertises our versions");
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
const everything = JSON.stringify([p, detail, await call("find_events", { when: "next_30_days", limit: 20 }), await call("get_event_details", { event_id: "lights-one" })]);
ok(!/googleusercontent|4321|"rating"|"reviews"|941-555|9 Dock St|partner\.example|aff=/.test(everything), "no Google rating, review count, photo, phone or address, and no partner link, leaves the connector");
const urls = [...everything.matchAll(/https?:\/\/[^"\\\s]+/g)].map((m) => m[0]);
ok(urls.length > 5 && urls.every((u) => u.startsWith("https://www.gowayfind.com/") && !/\/api\/|\/go\b/.test(u)), "every link is a gowayfind.com page");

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
ok(!/loadPlace\b|getPlaceDetails|peekPlaceDetails|googleapis|foursquare|viator|ticketmaster|serpapi|anthropic/i.test(data + route + code("lib/connectorTools.js")), "nothing on the path names a metered reader");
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
