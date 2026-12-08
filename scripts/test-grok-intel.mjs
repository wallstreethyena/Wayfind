#!/usr/bin/env node
// Florida intelligence may ask Grok once a day. Planners only read the cache.
// A match needs an exact Wayfind id, the same town, and a real X status URL.
// Nothing here changes a Wayfind Score.
import { readFileSync } from "node:fs";
import { buildFloridaIntelligencePacket } from "../lib/floridaIntelligence.js";
import { runFloridaIntelligenceMonitor } from "../lib/floridaIntelligenceServer.js";
import {
  settlePacketMatches, mergeGrokResearch, intelSearchPrompt, catalogRowsForCity,
} from "../lib/grokResearch.js";
import { attachGrokResearch } from "../lib/grokIntelServer.js";
import { GROK_SEARCH_MAX_POSTS, keepWithinPostCap } from "../lib/paidGrok.js";
import { withGrokBuzzCatalog } from "../lib/planMyDay.js";
import { buildGroundedCandidatePool } from "../lib/wayfindPlanner.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-intel: FAIL — " + msg); } };

const firstPostId = (BigInt(Date.parse("2026-11-28T12:00:00Z")) - 1288834974657n) << 22n;
const post = "https://x.com/florida/status/" + firstPostId;
const other = "https://x.com/tampa/status/" + (firstPostId + 1n);
const packet = buildFloridaIntelligencePacket({
  today: "2026-11-30",
  events: [
    { event_id: "e1", slug: "riverwalk-lights", place_id: "ChIJriverwalk00000000001", event_name: "Riverwalk Lights", city: "Tampa", state: "FL", start_date: "2026-12-01", end_date: "2026-12-08", card_hook: "Lights along the river." },
    { event_id: "e2", slug: "miami-parade", place_id: "ChIJmiamiparade0000001", event_name: "Miami Parade", city: "Miami", state: "FL", start_date: "2026-12-02", end_date: "2026-12-02", card_hook: "A downtown parade." },
  ],
  buzzPicks: [
    { place_id: "ChIJtampa0000000000001", name: "Sparkman Wharf", city: "Tampa", primary_type: "restaurant", rating: 4.6, reviews: 800 },
    { place_id: "ChIJmiami0000000000001", name: "Bayfront Park", city: "Miami", primary_type: "park", rating: 4.7, reviews: 900 },
  ],
  trendTopics: [],
});
const before = packet.trendingPicks.map((row) => ({ id: row.id, signalStrength: row.signalStrength }));

const report = {
  matches: [
    { placeId: "ev:riverwalk-lights", town: "Tampa", kind: "event", note: "Lights tonight", posts: [post] },
    { placeId: "ChIJtampa0000000000001", town: "Tampa", kind: "place", note: "Busy patio", posts: [post] },
    { placeId: "ChIJmiami0000000000001", town: "Tampa", kind: "place", note: "Wrong town", posts: [other] },
    { placeId: "ev:not-a-real-event", town: "Tampa", kind: "event", note: "Invented", posts: [post] },
    { placeId: "ev:riverwalk-lights", town: "Tampa", kind: "event", note: "again", posts: ["https://evil.example/x"] },
  ],
};
const kept = settlePacketMatches(report, packet);
ok(kept.length === 2 && kept.every((row) => row.town === "Tampa"), "only same-town exact ids are kept");
ok(kept.some((row) => row.id === "ev:riverwalk-lights" && row.posts[0] === post), "a verified event keeps its real post URL");
ok(!kept.some((row) => /not-a-real|Invented|Miami/.test(row.id + row.name + row.town)), "an invented event and a wrong town are dropped");
ok(!kept.some((row) => row.posts.some((url) => !url.includes("x.com"))), "a non X URL never counts as a citation");

const merged = mergeGrokResearch(packet, kept, { day: "2026-11-30", status: "searched" });
ok(merged.trendingPicks.every((row, i) => row.id === before[i].id && row.signalStrength === before[i].signalStrength), "research does not change score or rank");
ok(merged.xResearch.private === true && merged.xResearch.matches.length === 2, "citations land as private research context");
const prompt = intelSearchPrompt(packet, "2026-11-30");
ok(prompt.user.includes("ev:riverwalk-lights") && prompt.user.includes("Do not invent") === false && /do not invent/i.test(prompt.system), "the daily prompt lists verified ids and forbids invented events");
ok(GROK_SEARCH_MAX_POSTS === 30 && prompt.system.includes("at most " + GROK_SEARCH_MAX_POSTS + " posts"), "the intel request asks for the same 30 posts the run will keep");
ok(prompt.fromDate === "2026-11-23", "the search looks at the last seven days of posts");

const off = await attachGrokResearch(packet, {
  env: {},
  today: "2026-11-30",
  search: async () => { throw new Error("must not search"); },
});
ok(off.status === "off" && off.searched === false && off.packet === packet, "Grok off is a no-op and does not search");

let searches = 0;
const saved = [];
const searched = await attachGrokResearch(packet, {
  env: { WAYFIND_GROK_ENABLED: "1" },
  today: "2026-11-30",
  cache: { payload: { items: [{ placeId: "ChIJtampa0000000000001", name: "Sparkman Wharf", town: "Tampa", href: "/p/ChIJtampa0000000000001", citations: [post], note: "Cached" }] } },
  search: async (body) => {
    searches++;
    ok(body.tools[0].type === "x_search" && body.max_tool_calls === 1 && !JSON.stringify(body).includes("web_search"), "the daily call is one X search and not web search");
    ok(JSON.stringify(body).includes("ev:riverwalk-lights"), "the daily call is prompted with verified events");
    return { ok: true, text: JSON.stringify(report) };
  },
  save: async (payload) => { saved.push(payload); },
});
ok(searches === 1 && searched.status === "searched" && searched.packet.xResearch.matches.length === 2, "one search merges the cited matches");
ok(saved.length === 1 && Array.isArray(saved[0].items) && saved[0].items.length === 1 && saved[0].intel.day === "2026-11-30", "the save keeps the rail items and stamps the day");

const again = await attachGrokResearch(packet, {
  env: { WAYFIND_GROK_ENABLED: "1" },
  today: "2026-11-30",
  cache: { payload: saved[0] },
  search: async () => { searches++; return { ok: true, text: "{}" }; },
});
ok(searches === 1 && again.status === "cache" && again.packet.xResearch.matches.length === 2, "a later run the same day reuses the cache and does not search");

const capped = await attachGrokResearch(packet, {
  env: { WAYFIND_GROK_ENABLED: "1" },
  today: "2026-12-01",
  cache: null,
  search: async () => ({ ok: false, reason: "monthly_spend_cap_reached_or_ledger_unavailable" }),
  save: async (payload) => { saved.push(payload); },
});
ok(capped.status === "failed" && capped.packet.trendingPicks[0].signalStrength === before[0].signalStrength, "a spent cap fails soft and leaves scores alone");
const cappedAgain = await attachGrokResearch(packet, {
  env: { WAYFIND_GROK_ENABLED: "1" },
  today: "2026-12-01",
  cache: { payload: saved[saved.length - 1] },
  search: async () => { searches++; return { ok: false, reason: "again" }; },
});
ok(cappedAgain.status === "cache" && searches === 1, "a failed day is not retried on the next run");

const manyPosts = Array.from({ length: 35 }, (_, i) => post.slice(0, -1) + String(i));
const trimmed = keepWithinPostCap({ matches: [{ placeId: "ev:riverwalk-lights", town: "Tampa", kind: "event", posts: manyPosts }] });
ok(trimmed.kept === 30 && trimmed.report.matches[0].posts.length === 30 && trimmed.report.matches[0].posts[0] === manyPosts[0], "intel keeps the first 30 posts from an over cap report");
const overSearched = await attachGrokResearch(packet, {
  env: { WAYFIND_GROK_ENABLED: "1" },
  today: "2026-12-02",
  cache: null,
  search: async () => ({ ok: true, text: JSON.stringify(report), fetchedPosts: 40 }),
  save: async (payload) => { saved.push(payload); },
});
ok(overSearched.status === "searched" && overSearched.packet.xResearch.matches.length === 2, "a search billed for more than the cap is kept");
ok(saved.at(-1).intel.status === "searched" && saved.at(-1).intel.overCap === 40 && saved.at(-1).intel.kept === 5, "the over cap count is stored as a note, not a failed day");

const rows = catalogRowsForCity([
  { placeId: "ChIJtampa0000000000001", name: "Sparkman Wharf", town: "Tampa", href: "/p/ChIJtampa0000000000001", address: "615 Channelside Dr, Tampa, FL 33602", mapsUrl: "https://www.google.com/maps/search/?api=1&query=Sparkman", citations: [post], note: "Patio" },
  { placeId: "ChIJmiami0000000000001", name: "Bayfront Park", town: "Miami", href: "/p/ChIJmiami0000000000001", citations: [other] },
  { placeId: "ChIJbad0000000000000001", name: "No Post", town: "Tampa", href: "/p/x", citations: ["https://evil.example/a"] },
], "Tampa", "2026-11-30");
ok(rows.length === 1 && rows[0].city === "Tampa" && rows[0].postUrl === post && rows[0].id === "ChIJtampa0000000000001", "the planner catalog keeps one exact-city row with its town and post URL");
const groups = withGrokBuzzCatalog([{ sourceKind: "owned_search", items: [] }], rows);
const pool = buildGroundedCandidatePool(groups, { destination: { name: "Tampa", state: "FL" } });
ok(pool.length === 1 && pool[0].postUrl === post && pool[0].wfScore == null, "a cache row enters the grounded pool without a Wayfind Score");

const intelSrc = readFileSync(new URL("../lib/grokResearch.js", import.meta.url), "utf8")
  + readFileSync(new URL("../lib/grokIntelServer.js", import.meta.url), "utf8")
  + readFileSync(new URL("../lib/grokBuzzCatalog.js", import.meta.url), "utf8");
const code = intelSrc.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
ok(!/\bTRENDING_BONUS\b|\bwayfindScore\s*\(|\btoDisplayScore\b|trendSignal/.test(code), "Grok research never touches the score or trend signal");
const planner = readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8");
const dayRoute = readFileSync(new URL("../app/api/plan-my-day/route.js", import.meta.url), "utf8");
const dayLib = readFileSync(new URL("../lib/planMyDay.js", import.meta.url), "utf8");
const catalog = readFileSync(new URL("../lib/grokBuzzCatalog.js", import.meta.url), "utf8");
ok(!/paidGrokXSearch|api\.x\.ai/.test(planner + dayRoute + dayLib + catalog), "visitor planner paths do not call xAI");
ok(/buzzCatalogForCity/.test(planner) && /buzzCatalogForCity/.test(dayRoute), "both planners read the buzz cache when the city is known");

let monitorSearches = 0;
const monitor = await runFloridaIntelligenceMonitor({
  now: new Date("2026-11-30T18:00:00Z"),
  editorialModel: "",
  apiKeyOverride: "",
  openaiApiKeyOverride: "",
  inputsOverride: {
    events: [{ event_id: "e1", slug: "riverwalk-lights", place_id: "ChIJriverwalk00000000001", event_name: "Riverwalk Lights", city: "Tampa", state: "FL", start_date: "2026-12-01", end_date: "2026-12-08", card_hook: "Lights along the river." }],
    buzzPicks: [],
    trendTopics: [],
    grokBuzz: null,
  },
  geminiRequestImpl: async () => { throw new Error("no gemini"); },
  openaiRequestImpl: async () => { throw new Error("no openai"); },
  cacheSetImpl: async () => {},
  breakerOpenImpl: async () => null,
  grokEnv: { WAYFIND_GROK_ENABLED: "1" },
  grokSearchImpl: async () => { monitorSearches++; return { ok: false, reason: "monthly_spend_cap_reached_or_ledger_unavailable" }; },
});
ok(monitor.ok && monitorSearches === 1 && monitor.snapshot.xResearch.status === "failed", "the monitor asks once, then still publishes the deterministic snapshot");
ok(monitor.snapshot.trendingPicks.every((row) => row.signalStrength === row.signalStrength), "monitor research is not a score input");

if (failed) { console.error(`test-grok-intel: ${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`test-grok-intel: OK (${passed} checks: gate, town, score, cap)`);
