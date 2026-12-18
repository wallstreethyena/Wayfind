import assert from "node:assert/strict";
import { easternRefreshSlot, matchEligibleEvidence } from "../lib/trendSources/daypartEvidence.mjs";
const utc = [10,11,16,17,21,22];
for (const [date,hours] of [
  ["2026-12-17",[11,17,22]], ["2027-03-13",[11,17,22]], ["2027-03-14",[10,16,21]],
  ["2027-07-03",[10,16,21]], ["2027-11-07",[11,17,22]],
]) {
  const accepted = utc.filter(h => easternRefreshSlot(new Date(`${date}T${h}:00:00Z`)));
  assert.deepEqual(accepted,hours);
}
assert.equal(easternRefreshSlot(new Date("2026-12-17T11:14:00Z")),null);
const now = Date.parse("2026-12-17T13:00:00Z");
const row = { id:"utc-lights",area:"sarasota",localDate:"2026-12-19",kind:"local_coverage",
  verifiedAt:"2026-12-17T12:00:00Z",expiresAt:"2026-12-19T22:00:00Z",privateNote:"not public" };
const options = {area:"sarasota",localDate:"2026-12-19",eligibleIds:new Set(["utc-lights"]),now};
assert.deepEqual(matchEligibleEvidence([row,{...row,kind:"seasonal_context"}],options),[{id:"utc-lights",kind:"local_coverage"}]);
for (const changed of [
  {area:"tampa"}, {localDate:"2026-12-18"}, {id:"sold-out-not-in-eligible-pool"},
  {expiresAt:"2026-12-16T12:00:00Z"}, {verifiedAt:"2026-12-18T00:00:00Z"}, {kind:"trending_now"},
]) assert.deepEqual(matchEligibleEvidence([{...row,...changed}],options),[]);
assert.deepEqual(matchEligibleEvidence(undefined,options),[]);
console.log("daypartEvidence: PASS (14 assertions)");
