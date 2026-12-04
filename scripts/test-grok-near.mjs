#!/usr/bin/env node
// The buzzing shelf is a cache read. It shows a town only when three matches
// pass the same town and rail ready rules, and it does not reorder Wayfind Scores.
import { siteTodayStr } from "../lib/siteTime.js";
import { readFileSync } from "node:fs";
import { sameTown, railReady, citationUrl, BUZZ_MIN_ITEMS } from "../lib/grokBuzz.js";
import { localBuzzShelf, splitTrendingPlaces } from "../lib/trendingRails.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-near: FAIL — " + msg); } };

const todayMs = Date.parse(siteTodayStr() + "T12:00:00Z");
const post = "https://x.com/florida/status/" + ((BigInt(todayMs) - 1288834974657n) << 22n);
const addr = "100 Beach St, Clearwater, FL 33755";
const maps = "https://www.google.com/maps/search/?api=1&query=Clearwater%20Beach";
const rules = { sameTown, railReady, citationUrl, min: BUZZ_MIN_ITEMS };
const card = (id, town, extra = {}) => ({
  placeId: id,
  name: extra.name || "Beach " + id.slice(-1),
  town,
  photo: "/brand/beach.jpg",
  address: addr,
  mapsUrl: maps,
  href: "/p/" + id,
  citations: [post],
  note: "Busy evening",
  ...extra,
});
const ids = ["ChIJbeach000000000000001", "ChIJbeach000000000000002", "ChIJbeach000000000000003", "ChIJbeach000000000000004"];

ok(localBuzzShelf(ids.slice(0, 2).map((id) => card(id, "Clearwater")), "Clearwater", rules).length === 0, "fewer than 3 local matches stays hidden");
const mixed = localBuzzShelf([
  card(ids[0], "Clearwater"),
  card(ids[1], "Tampa"),
  card(ids[2], "Clearwater", { address: "Clearwater" }),
  card(ids[3], "Clearwater", { citations: ["https://evil.example/x"] }),
], "Clearwater", rules);
ok(mixed.length === 0, "a wrong town, a partial address, and a bad post URL do not fill the shelf");
const shown = localBuzzShelf([
  card(ids[0], "Clearwater", { wfScore: 10 }),
  card(ids[1], "Clearwater", { wfScore: 99 }),
  card(ids[2], "Clearwater", { wfScore: 40 }),
  card(ids[3], "Miami", { wfScore: 100 }),
], "Clearwater", rules);
ok(shown.length === 3 && shown.map((row) => row.placeId).join() === ids.slice(0, 3).join(), "three same town matches stay in cache order, not score order");
ok(shown.every((row) => row.citations[0] === post && row.address === addr && row.mapsUrl === maps), "shown cards keep the address, map link, and citation");

const places = [
  { id: "low", name: "Low", wfScore: 40, reviews: 10, primaryType: "restaurant" },
  { id: "high", name: "High", wfScore: 90, reviews: 10, primaryType: "restaurant" },
];
const before = JSON.stringify(splitTrendingPlaces(places));
localBuzzShelf(shown, "Clearwater", rules);
const after = JSON.stringify(splitTrendingPlaces(places));
ok(before === after && before.indexOf("high") < before.indexOf("low"), "the trending rail score order is untouched");

// Call the real cached HTTP reader. A visitor gets at most one shelf and
// one cache read, whether the result is local, statewide or still empty.
const { GET } = await import("../app/api/buzzing/near/route.js");
const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };
let cached = ids.map((id, i) => card(id, i === 3 ? "Tampa" : "Clearwater"));
let reads = 0;
try {
  process.env.WAYFIND_GROK_BUZZ_ENABLED = "1";
  process.env.SUPABASE_URL = "https://buzz.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture";
  globalThis.fetch = async (url) => {
    if (!String(url).startsWith("https://buzz.test/rest/v1/wf_grok_buzz?")) throw Error("unexpected network call");
    reads++;
    return Response.json([{ payload: { items: cached } }]);
  };
  const query = async (params) => (await GET(new Request("https://wayfind.test/api/buzzing/near?" + params))).json();
  const local = await query("city=Clearwater&fallback=florida");
  ok(local.scope === "town" && local.items.length === 3 && reads === 1, "three real town matches take precedence over the statewide shelf");
  const statewide = await query("city=Tampa&fallback=florida");
  ok(statewide.scope === "florida" && statewide.items.length === 4 && reads === 2, "sparse town gets one statewide shelf from the same read");
  const noLocation = await query("fallback=florida");
  ok(noLocation.scope === "florida" && noLocation.items.length === 4 && reads === 3, "unknown location opens statewide");
  const townOnly = await query("city=Tampa");
  ok(townOnly.hidden && !townOnly.items.length, "existing town-only callers keep their contract");
  cached = cached.slice(0, 2);
  const empty = await query("fallback=florida");
  ok(empty.hidden && empty.scope === null && !empty.items.length, "sparse statewide cache has no cards");
  process.env.WAYFIND_GROK_BUZZ_ENABLED = "0";
  const disabled = await query("fallback=florida");
  ok(disabled.reason === "disabled" && reads === 5, "disabled route reads nothing");
} finally {
  globalThis.fetch = originalFetch;
  for (const key of ["WAYFIND_GROK_BUZZ_ENABLED", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

const page = readFileSync(new URL("../app/tonight/page.js", import.meta.url), "utf8");
const rail = readFileSync(new URL("../app/components/TrendingRails.js", import.meta.url), "utf8");
const shelf = readFileSync(new URL("../app/components/BuzzingNearYou.js", import.meta.url), "utf8");
const api = readFileSync(new URL("../app/api/buzzing/near/route.js", import.meta.url), "utf8");
const joined = page + rail + shelf + api;
ok(/Buzzing near you/.test(joined), "positive control: the copy probe can see the shelf");
ok(!/paidGrokXSearch|api\.x\.ai/.test(joined), "the shelf and its reader never call xAI");
ok(/[—–]/.test("en dash – and em dash —"), "positive control: the dash probe matches a dash");
ok(/Buzzing near you/.test(shelf) && /<RailCard\b/.test(shelf), "the shelf reuses the place card");
ok(!/[—–]/.test(shelf), "the shelf copy has no dash");
ok(/localBuzzShelf/.test(page) && /localBuzzShelf/.test(api) && /\/api\/buzzing\/near/.test(rail), "tonight and the trending rail both use the local shelf");
ok(/splitTrendingPlaces\(curated\)/.test(rail) && !/splitTrendingPlaces\(\s*(buzz|shelf|shown)/.test(rail), "the trending screen still ranks its own places and does not pass the shelf in");

if (failed) { console.error(`test-grok-near: ${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`test-grok-near: OK (${passed} checks: town, minimum, score order)`);
