#!/usr/bin/env node
// test-owner-set-score — locks the owner-set score door (owner decision 2026-12-09).
// Asserts by CALL: the set number only ever appears together with the Curator's
// pick flag, an unrated owner-set place gets its number, every other place keeps
// the formula + bump path, and both pick-set builders include owner-set ids.
import { readFileSync } from "node:fs";
import { OWNER_SET_SCORES, ownerSetScore, ownerSetScoreIds } from "../lib/ownerSetScores.js";
import { stampOwnerPick } from "../lib/ownerBump.js";
import { aggregateLikeSignals } from "../lib/memberSignals.js";
import { loadOwnerPickIds } from "../lib/curatorPicksServer.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  FAIL: " + m); } };

const ids = ownerSetScoreIds();
ok(ids.length >= 1, "at least one owner-set score exists (positive control)");
for (const [id, n] of Object.entries(OWNER_SET_SCORES)) {
  ok(typeof n === "number" && n > 0 && n <= 100, `owner-set score for ${id} is an internal 0-100 number`);
}
const ID = "ChIJX8MaUgAjw4gRebBz-eMHMOE";
ok(ownerSetScore(ID) === 97, "The Breakfast Company Parrish is set to 97 (shows 9.7)");
ok(ownerSetScore("not-a-place") === null && ownerSetScore(null) === null && ownerSetScore("toString") === null, "unknown ids and prototype names are null");

// Unrated owner-set place: picked -> the set number + the mark.
const unrated = { id: ID, name: "x", rating: null, reviews: 0, wfScore: null };
const on = stampOwnerPick(unrated, true);
ok(on.wfScore === 97, "picked unrated owner-set place shows the set number");
ok(on._members && on._members.ownerPick === true, "the set number carries the Curator's pick flag");
// Not picked -> no set number (the number cannot appear without the mark).
const off = stampOwnerPick(unrated, false);
ok(off.wfScore == null && off._members.ownerPick === false, "without the pick there is no set number");
// Idempotent, and later ratings do not stack a bump on top.
ok(stampOwnerPick(on, true).wfScore === 97, "stamping twice keeps the set number");
ok(stampOwnerPick({ id: ID, wfScore: 83 }, true).wfScore === 97, "a rated owner-set place shows the set number, not base + bump");
ok(stampOwnerPick(stampOwnerPick({ id: ID, wfScore: 83 }, true), false).wfScore === 83, "removing the pick restores the formula score");
// Negative control: every other place keeps the normal bump.
ok(stampOwnerPick({ id: "other", wfScore: 90 }, true).wfScore === 92, "a normal owner pick still gets the banded bump");
ok(stampOwnerPick({ id: "other", wfScore: null }, true).wfScore == null, "a normal unrated owner pick stays Score pending");

// Both pick-set builders include owner-set ids.
const agg = aggregateLikeSignals([], [], ["owner"], 50, [ID, "other"]);
ok(agg.owner[ID] === true && agg.owner.other === undefined, "likes aggregate marks owner-set ids as owner picks and nothing else");
process.env.SUPABASE_URL = "https://example.supabase.co"; process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
process.env.WF_OWNER_USER_ID = "owner";
const got = await loadOwnerPickIds({ fresh: true, fetchImpl: async () => ({ ok: true, json: async () => [{ place_id: "liked-1" }] }) });
ok(Array.isArray(got) && got.includes(ID) && got.includes("liked-1"), "server pick set = owner likes + owner-set ids");
const down = await loadOwnerPickIds({ fresh: true, fetchImpl: async () => ({ ok: false, json: async () => [] }) });
ok(down === null, "a failed likes read stays UNKNOWN (null), never a partial set");

// Serve gate: an unrated owner-set row reaches a ranked list; any other unrated row never does.
const { rankInventory } = await import("../lib/inventoryServe.js");
const mk = (place_id, signals) => ({ place_id, name: place_id, lat: 27.6, lng: -82.5, status: "OPERATIONAL", category: "food", signals });
const ranked = rankInventory([mk(ID, { rating: null, reviews: 0 }), mk("unrated-other", { rating: null, reviews: 0 }), mk("rated", { rating: 4.6, reviews: 900 })], 27.6, -82.5, 8000, 20);
const rankedIds = (ranked || []).map((x) => (x && (x.place_id || x.id || (x.row && x.row.place_id))));
ok(rankedIds.includes(ID), "an unrated owner-set place is served into ranked lists");
ok(!rankedIds.includes("unrated-other"), "any other unrated place is still never served (v6.40 gate intact)");
ok(rankedIds.includes("rated") && rankedIds.indexOf(ID) < rankedIds.indexOf("rated"), "the owner-set place ranks by its set number");

// One door: no other source file writes a score from OWNER_SET_SCORES.
const bump = readFileSync(new URL("../lib/ownerBump.js", import.meta.url), "utf8");
ok((bump.match(/ownerSetScore\(/g) || []).length === 1, "ownerBump applies the set score in exactly one place");

console.log(`test-owner-set-score: ${fail ? "FAIL" : "OK"} — ${pass} assertions; ${ids.length} owner-set place(s); set number only with the Curator's pick flag; unrated, rated, unpick, twice and normal-pick controls EXECUTED`);
process.exit(fail ? 1 : 0);
