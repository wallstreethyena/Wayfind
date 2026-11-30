// Locks the leftover venue copy the place card layout exposed.
// Polynesian, Boggy Creek, Orange Beach Adventure Island, and the five
// Lakeland cards near Christmas Lane that only had a discovery placeholder.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDES } from "../lib/guides.js";

const root = new URL("..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), "utf8");

function pick(placeId) {
  for (const guide of Object.values(GUIDES)) {
    const found = (guide.picks || []).find((p) => p.placeId === placeId);
    if (found) return found;
  }
  return null;
}

const poly = pick("ChIJy-qcFhl-3YgRMvawaCwY1RE");
assert.ok(poly, "Polynesian pick is still attached");
assert.equal(poly.blurb.includes("best resort beach"), false, poly.blurb);
assert.match(poly.blurb, /sand beach on Seven Seas Lagoon/);

const banned = /[—–]| - |\d-\d|\bbest\b|right now|real time|\bpurple\b/i;

const orangePack = JSON.parse(read("docs/editorial/card-lines-2026-11-04-b37/pack-02.json"));
const orange = orangePack.candidates.find((row) => row.place_id === "ChIJC5cg-Y4GmogRfmvedNEA2zY");
assert.ok(orange, "Orange Beach Adventure Island pack row exists");
const orangeProse = [
  orange.editorial.hook,
  orange.editorial.why_here,
  orange.editorial.know_before,
  ...orange.editorial.facts.map((f) => f.claim),
].join("\n");
assert.match(orangeProse, /24559 Perdido Beach Blvd/);
assert.match(orangeProse, /Orange Beach/);
assert.doesNotMatch(orangeProse, /Rambling Bayou|Endless Surf|Tampa Bay|wave pool/);
assert.equal(banned.test(orangeProse), false, orangeProse);

const boggyPack = JSON.parse(read("docs/editorial/card-lines-2026-11-04-b6/pack-01.json"));
const boggy = boggyPack.candidates.find((row) => row.place_id === "ChIJE1158xWa3YgRyxYmba83M0o");
assert.ok(boggy, "Boggy Creek pack row exists");
const boggyProse = JSON.stringify({
  hook: boggy.editorial.hook,
  why_here: boggy.editorial.why_here,
  local_tip: boggy.editorial.local_tip,
  facts: boggy.editorial.facts,
});
assert.equal(boggyProse.includes("1-hour"), false, boggyProse);
assert.match(boggyProse, /one hour/);
assert.match(boggyProse, /about 35 minutes from Disney/);

const sql = read("supabase/migrations/20261130183000_leftover_venue_copy.sql");
for (const phrase of [
  "Ride the monorail to Magic Kingdom before rope drop. The Polynesian''s station beats the bus lines from other resorts.",
  "replace(why_here, '1-hour', 'one hour')",
  "24559 Perdido Beach Blvd, Orange Beach, AL 36561",
  "This is not the Tampa water park.",
  "photo_ref = null",
  "ChIJ1dJMdEc43YgRmII076Tbhmg",
  "ChIJg2xTwHU53YgRHzUGTNiY3C0",
  "ChIJTcQGrbZA3YgR58vz0mcB0bg",
  "ChIJD9_pa-E-3YgRp7cR-2dXkgw",
  "ChIJ4cz61Mk43YgRV4-NWp80aI4",
]) {
  assert.ok(sql.includes(phrase), "migration missing: " + phrase);
}
assert.equal(sql.includes("about 30 minutes"), false, "drive time stays for the earlier migration");
assert.equal(sql.includes("about 35 minutes"), false, "drive time stays for the earlier migration");

const fresh = [poly.blurb, poly.tip, orangeProse].join("\n");
assert.equal(banned.test(fresh), false, fresh);

console.log("leftover venue copy: polynesian, boggy creek, orange beach, lakeland photos");
