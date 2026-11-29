#!/usr/bin/env node
// Matching, the $20 cap, cache-only reads, and the default-off flag.
import { readFileSync } from "node:fs";
import { settleBuzz, recheckBuzz, grokBuzzEnabled, citationUrl, BUZZ_MIN_ITEMS } from "../lib/grokBuzz.js";
import { readBuzzForPage } from "../lib/grokBuzzRead.js";
import { runBuzzRound } from "../lib/grokBuzzServer.js";
import { grokSpendCapCents, grokSearchBody, paidGrokXSearch, GROK_SEARCH_MAX_TOOL_CALLS } from "../lib/paidGrok.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-buzz: FAIL — " + msg); } };

const post = "https://x.com/florida/status/1234567890";
const addr = "100 Beach St, Clearwater, FL 33755";
const maps = "https://www.google.com/maps/search/?api=1&query=Clearwater%20Beach";
const place = (id, town, extra = {}) => ({
  placeId: id, name: extra.name || "Clearwater Beach", locality: town, postal_city: town,
  photo: "/brand/beach.jpg", address: addr, mapsUrl: maps, href: "/p/" + id, ...extra,
});
const ids = ["ChIJbeach000000000000001", "ChIJbeach000000000000002", "ChIJbeach000000000000003"];
const places = ids.map((id, i) => place(id, "Clearwater", { name: "Beach " + (i + 1) }));

ok(!grokBuzzEnabled({}) && !grokBuzzEnabled({ WAYFIND_GROK_BUZZ_ENABLED: "true" }) && grokBuzzEnabled({ WAYFIND_GROK_BUZZ_ENABLED: "1" }), "the buzz flag is exact 1");
ok(grokSpendCapCents({}) === 2000 && grokSpendCapCents({ XAI_MONTHLY_SPEND_CAP_USD: "10" }) === 1000 && grokSpendCapCents({ XAI_MONTHLY_SPEND_CAP_USD: "25" }) === null, "the dollar cap defaults to $20 and refuses more than $20");
ok(citationUrl(post) === post && citationUrl("https://evil.example/x") === "", "only real X status links count");

const report = {
  matches: [
    { placeId: ids[0], town: "Clearwater", kind: "place", note: "Busy weekend", posts: [post] },
    { placeId: ids[1], town: "Tampa", kind: "place", note: "Wrong city", posts: [post] },
    { placeId: ids[2], town: "Clearwater", kind: "place", note: "Crowded", posts: [post] },
    { placeId: "ChIJnot-a-wayfind-place", town: "Miami", kind: "place", note: "Invented", posts: [post] },
    { placeId: ids[0], town: "Clearwater", kind: "place", note: "again", posts: [post] },
  ],
  unseen: [{ name: "New Pier Cafe", town: "St Petersburg", note: "Lines down the block", posts: [post, "https://evil.example/a"] }],
  alerts: [{ placeId: ids[0], town: "Clearwater", issue: "closed", note: "Posts say the gate is shut", posts: [post] }],
};
const thin = settleBuzz(report, { places, events: [], recommendedIds: [ids[0]], pendingTitles: [], pendingRoom: 3 });
ok(thin.items.length === 2 && thin.items.every((item) => item.town === "Clearwater") && !thin.visible, "a wrong town and an unknown id never become cards, and two matches stay hidden");
ok(!thin.items.some((item) => item.placeId === "ChIJnot-a-wayfind-place"), "an unknown place id is not a card");
const fullPlaces = [...places, place("ChIJbeach000000000000004", "Clearwater", { name: "Beach 4" })];
const full = settleBuzz({
  ...report,
  matches: [...report.matches, { placeId: "ChIJbeach000000000000004", town: "Clearwater", kind: "place", note: "Sunset", posts: [post] }],
}, { places: fullPlaces, events: [], recommendedIds: [ids[0]], pendingTitles: [], pendingRoom: 3 });
ok(full.visible && full.items.length === 3 && full.items[0].placeId === ids[0], "three exact Clearwater matches can show, in source order");
ok(full.proposals.length === 2 && full.proposals.every((p) => p.status === "pending" && p.to === "owner"), "a new place and a closure are pending proposals");
ok(full.proposals.some((p) => p.body.includes(post)) && full.proposals.some((p) => p.title.startsWith("New on X")), "proposals keep the real post link and do not add the place");
ok(!full.proposals.some((p) => /paid|sponsor/i.test(p.body)), "proposals do not sell rank");
const noPhoto = settleBuzz({
  matches: fullPlaces.map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "x", posts: [post] })),
}, { places: fullPlaces.map((row, i) => i < 2 ? { ...row, photo: "" } : row), events: [], recommendedIds: [], pendingRoom: 0 });
ok(!noPhoto.items.some((item) => !item.photo) && noPhoto.items.length === 2 && !noPhoto.visible, "a match without a photo is left off, and the rail hides under the minimum");
ok(BUZZ_MIN_ITEMS === 3, "the minimum is 3");
const cached = recheckBuzz([{ ...full.items[0], photo: "/api/photo?ref=spend" }, full.items[1], full.items[2]]);
ok(!cached.visible && cached.items.length === 2, "a cached item with a live photo fetch is not shown");

let cacheReads = 0;
const off = await readBuzzForPage({ env: {}, loadCache: async () => { cacheReads++; return { items: full.items }; } });
ok(!off.visible && off.reason === "disabled" && cacheReads === 0, "flag off does not read the cache");
const on = await readBuzzForPage({ env: { WAYFIND_GROK_BUZZ_ENABLED: "1" }, loadCache: async () => ({ items: full.items }) });
ok(on.visible && on.items.length === 3, "flag on serves the cached items and does not call xAI");

let searched = 0;
const skipped = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "0", WAYFIND_GROK_ENABLED: "1" },
  search: async () => { searched++; return { ok: true, text: "{}" }; },
});
ok(skipped.skipped === "disabled" && searched === 0, "the cron does not call Grok while the flag is off");

const saved = [];
const proposals = [];
const ran = await runBuzzRound({
  env: { WAYFIND_GROK_BUZZ_ENABLED: "1", WAYFIND_GROK_ENABLED: "1" },
  today: () => "2026-11-29",
  search: async (body) => {
    searched++;
    ok(body.model === "grok-4.3" && body.max_tool_calls === GROK_SEARCH_MAX_TOOL_CALLS && body.tools.length === 1 && body.tools[0].type === "x_search" && body.tools[0].enable_image_understanding === false, "the cron asks for one small X search and no image understanding");
    ok(!JSON.stringify(body).includes("web_search"), "the cron does not enable web search");
    return { ok: true, text: JSON.stringify({
      matches: fullPlaces.slice(0, 3).map((row) => ({ placeId: row.placeId, town: "Clearwater", kind: "place", note: "Busy", posts: [post] })),
      unseen: [{ name: "New Pier Cafe", town: "St Petersburg", note: "Lines", posts: [post] }],
      alerts: [],
    }) };
  },
  loadPlaces: async () => fullPlaces.slice(0, 3),
  loadEvents: async () => [],
  loadRecommendedIds: async () => [],
  loadPending: async () => ({ titles: [], room: 3 }),
  saveCache: async (items) => { saved.push(items); },
  saveProposal: async (p) => { proposals.push(p); return { ok: true }; },
});
ok(ran.ok && ran.visible && saved.length === 1 && saved[0].length === 3 && proposals.length === 1 && proposals[0].status === "pending", "a good round caches three matches and files one pending proposal");

const page = readFileSync(new URL("../app/buzzing/page.js", import.meta.url), "utf8");
const api = readFileSync(new URL("../app/api/buzzing/route.js", import.meta.url), "utf8");
const reader = readFileSync(new URL("../lib/grokBuzzRead.js", import.meta.url), "utf8");
ok(!/paidGrok|api\.x\.ai/.test(page + api + reader), "the page and its reader never call xAI");
ok(/wf_grok_buzz/.test(reader), "the reader loads the buzz cache");

const searchKey = "xai-" + "c".repeat(24);
for (const k of ["WAYFIND_GROK_ENABLED", "WAYFIND_GATE", "XAI_API_KEY", "XAI_MONTHLY_REQUEST_CAP", "XAI_MONTHLY_SPEND_CAP_USD", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];
process.env.WAYFIND_GROK_ENABLED = "1";
process.env.WAYFIND_GATE = "open";
process.env.XAI_API_KEY = searchKey;
process.env.XAI_MONTHLY_REQUEST_CAP = "200";
process.env.SUPABASE_URL = "https://ledger.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  calls.push(String(url));
  if (String(url).includes("wf_spend_take_n")) return new Response("false", { status: 200, headers: { "content-type": "application/json" } });
  if (String(url).includes("wf_spend_refund")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  if (String(url).includes("wf_spend_take")) return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
  throw new Error("xAI must not be called when the dollar cap is spent");
};
const blocked = await paidGrokXSearch({ apiKey: searchKey, body: grokSearchBody({ system: "s", user: "u", fromDate: "2026-11-22" }, "2026-11-29") });
const blockedBody = await blocked.json();
ok(blocked.status === 503 && blockedBody.reason === "monthly_spend_cap_reached_or_ledger_unavailable" && !calls.some((u) => u.includes("api.x.ai")), "X search stops when the $20 ledger is full");
globalThis.fetch = realFetch;
for (const k of ["WAYFIND_GROK_ENABLED", "WAYFIND_GATE", "XAI_API_KEY", "XAI_MONTHLY_REQUEST_CAP", "XAI_MONTHLY_SPEND_CAP_USD", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];

if (failed) { console.error(`test-grok-buzz: ${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`test-grok-buzz: OK (${passed} checks: match, cap, cache-only, flag off)`);
