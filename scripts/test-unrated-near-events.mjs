#!/usr/bin/env node
// scripts/test-unrated-near-events.mjs: lib/unratedNearEvents.js picks the unrated
// places beside the thinnest event pages for the FREE monthly Google check, and the
// refresh route gives that lane at most half a run and only while a rating can be bought.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rankUnratedNearEvents, isUnratedCandidate, readUnratedNearEvents, SHELF_FULL, UNRATED_SHARE } from "../lib/unratedNearEvents.js";
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };
const P = (id, lat, lng, over = {}) => ({ place_id: "ChIJ" + id, lat, lng, status: "OPERATIONAL", signals: {}, ...over });
const punta = { lat: 26.9279, lng: -82.0638 }, busy = { lat: 27.7717, lng: -82.6388 };
const ratedBusy = Array.from({ length: SHELF_FULL }, (_, i) => ({ place_id: "r" + i, lat: busy.lat + i * 0.001, lng: busy.lng }));
const ids = (rows) => rows.map((r) => r.place_id.slice(4));

const crab = P("crab", 26.9350, -82.0560), far = P("far", 27.05, -82.0638), city = P("city", busy.lat, busy.lng + 0.002);
ok(ids(rankUnratedNearEvents({ events: [punta, busy], rated: ratedBusy, unrated: [city, far, crab] })).join() === "crab", "only a place within 3 miles of a thin page is picked; a full shelf needs no help");
ok(ids(rankUnratedNearEvents({ events: [busy], rated: ratedBusy.slice(1), unrated: [city] })).join() === "city", "control: the same place is picked once that shelf is one short");
const thin = { lat: 30.0, lng: -84.0 };
ok(ids(rankUnratedNearEvents({ events: [punta, thin], rated: [{ place_id: "r", ...punta }], unrated: [crab, P("empty", 30.001, -84.0)] })).join() === "empty,crab", "the emptiest page is helped first");
ok(ids(rankUnratedNearEvents({ events: [punta, punta, thin], rated: [{ place_id: "r", ...punta }], unrated: [P("a1", 30.001, -84.0), P("a2", 30.002, -84.0), P("a3", 30.003, -84.0), crab] })).join() === "a1,crab,a2,a3", "pages take turns, nearest place first: one empty page never uses up the month");
ok(rankUnratedNearEvents({ events: [punta], rated: ratedBusy.map((r, i) => ({ ...r, lat: punta.lat, lng: punta.lng })).slice(2), unrated: Array.from({ length: 9 }, (_, i) => P("x" + i, punta.lat, punta.lng + i * 0.001)) }).length === 2, "a page two short asks about two places, not nine");
ok(rankUnratedNearEvents({}).length === 0 && rankUnratedNearEvents({ events: [{ lat: null, lng: null }], unrated: [crab] }).length === 0, "nothing in, nothing out; an event with no map point is skipped");
// 0.0435 degrees is 3.0 miles: the edge sits in a neighbouring grid cell.
ok(rankUnratedNearEvents({ events: [{ lat: 26.9499, lng: -82.05 }], unrated: [P("n", 26.9499 + 0.0430, -82.05), P("s", 26.9499 - 0.0430, -82.05), P("w", 26.9499, -82.05 - 0.0480)] }).length === 3, "a place across a grid line is still found");

for (const [over, why] of [[{ locked: true }, "locked"], [{ excluded: true }, "excluded"], [{ status: "CLOSED_PERMANENTLY" }, "closed"], [{ signals: { rating: 4.5 } }, "already rated"],
  [{ signals: { google_check_tier: "enterprise" } }, "already asked at the full tier"], [{ signals: { google_not_found_at: "2026-12-01" } }, "not in Google"], [{ place_id: "wf-local" }, "not a Google place"], [{ lat: null }, "no map point"]])
  ok(!isUnratedCandidate({ ...crab, ...over }), `never asks about a place that is ${why}`);
ok(isUnratedCandidate(crab) && isUnratedCandidate({ ...crab, signals: { google_check_tier: "essentials" } }), "control: a never asked or cheaply checked place is asked");

// The reader: ranked list from the day's cache, rows re-read fresh, failures harmless.
const dbOf = (rows, error = null) => ({ from: () => ({ select: () => ({ in: async (_c, want) => ({ data: error ? null : rows.filter((r) => want.includes(r.place_id)), error }) }) }) });
const many = Array.from({ length: 200 }, (_, i) => P(String(i).padStart(3, "0"), 27, -82, i < 150 ? { signals: { rating: 4 } } : {}));
const got = await readUnratedNearEvents(dbOf(many), { columns: "x", today: "2026-12-24", limit: 6, get: async () => many.map((r) => r.place_id) });
ok(ids(got.rows).join() === "150,151,152,153,154,155", "places rated since the list was made are skipped, order kept, limit kept");
const bad = await readUnratedNearEvents(dbOf([], { message: "down" }), { columns: "x", today: "2026-12-24", get: async () => ["ChIJa"] });
ok(bad.rows.length === 0 && bad.error === "down", "a failed read gives no rows and says why");

// The route: enterprise only, at most half, and the popular queue keeps the rest.
const src = readFileSync(new URL("../app/api/cron/inventory-refresh/route.js", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
ok(UNRATED_SHARE === 0.5 && /Math\.floor\(limit \* UNRATED_SHARE\)/.test(src), "at most half of a run");
ok(/const near = tierAvail\.enterprise\s*\?\s*await readUnratedNearEvents\(/.test(src), "only while a rating can be bought for free");
ok(/near\.rows\.concat\(queued\.filter\([\s\S]{0,80}\.slice\(0, limit - near\.rows\.length\)\)/.test(src), "a run never grows past its limit");
ok(/\.gte\("signals->reviews", SHOWABLE_REVIEWS\)/.test(readFileSync(new URL("../lib/unratedNearEvents.js", import.meta.url), "utf8")), "only places a shelf can show count toward a full shelf");
ok(!/fetch\(|places\.googleapis/.test(readFileSync(new URL("../lib/unratedNearEvents.js", import.meta.url), "utf8")), "this module never calls Google itself");
console.log(`test-unrated-near-events: OK (${checks} checks)`);
