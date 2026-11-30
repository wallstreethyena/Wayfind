#!/usr/bin/env node
// The buzzing shelf is a cache read. It shows a town only when three matches
// pass the same town and rail ready rules, and it does not reorder Wayfind Scores.
import { readFileSync } from "node:fs";
import { sameTown, railReady, citationUrl, BUZZ_MIN_ITEMS } from "../lib/grokBuzz.js";
import { localBuzzShelf, splitTrendingPlaces } from "../lib/trendingRails.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-grok-near: FAIL — " + msg); } };

const post = "https://x.com/florida/status/1234567890";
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
