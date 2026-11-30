// Locks the November 30, 2026 place card fact corrections.
// The phrases below were the audited errors. A regression puts one of them
// back on a card this file reads.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDES } from "../lib/guides.js";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";

const root = new URL("..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), "utf8");

function pick(placeId) {
  for (const guide of Object.values(GUIDES)) {
    const found = (guide.picks || []).find((p) => p.placeId === placeId);
    if (found) return found;
  }
  return null;
}

const island = pick("ChIJEVArB1LGwogRM2k5RHvCuX4");
assert.ok(island, "Adventure Island pick is still attached to the Tampa place");
assert.match(island.blurb, /ten water slides/);
assert.match(island.blurb, /Rambling Bayou/);
assert.match(island.blurb, /closed for the 2026 season/);
assert.doesNotMatch(island.blurb, /nine slides|lazy rivers/i);
assert.equal(island.bookQuery, undefined, "the closed water park does not keep a ticket search");

const sea = pick("ChIJfyPWjCh-54gR1SvWozmef5k");
assert.ok(sea, "SeaWorld pick is still attached");
assert.match(sea.blurb, /Christmas Celebration/);
assert.match(sea.blurb, /November 6, 2026 to January 4, 2027/);
assert.match(sea.blurb, /opened in 2025/);
assert.match(sea.blurb, /Fire and Ice/);
assert.doesNotMatch(sea.blurb, /opened this season|Electric Ocean runs/i);

const cards = JSON.parse(read("data/atlas/editorial-cards.json"));
const seaCard = cards.find((c) => c.placeId === "ChIJfyPWjCh-54gR1SvWozmef5k");
assert.ok(seaCard, "SeaWorld atlas card exists");
assert.match(seaCard.foodMove, /Christmas Celebration/);
assert.equal(seaCard.drinkMove, null);
assert.match(seaCard.insiderMove, /Fire and Ice/);
assert.match(seaCard.currentUsefulDetail, /Christmas Celebration/);
assert.doesNotMatch(seaCard.foodMove + seaCard.insiderMove + seaCard.currentUsefulDetail, /Red, White|Electric Ocean|Baby Shark/i);

const lane = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "christmas-lane-plant-city-2026");
assert.ok(lane, "Christmas Lane publishes");
assert.equal(lane.address, "2508 West Oak Ave, Plant City, FL 33563");
assert.equal(lane.schedule_note.includes("PM.."), false, lane.schedule_note);
assert.equal((lane.schedule_note.match(/6:00 PM to 10:00 PM/g) || []).length, 1, lane.schedule_note);
assert.match(lane.schedule_note, /Christmas Eve the gates and Santa end at 8:00 PM/);

const sql = read("supabase/migrations/20261130140000_place_card_fact_corrections.sql");
for (const phrase of [
  "10001 N McKinley Drive, Tampa, FL 33612",
  "CLOSED_TEMPORARILY",
  "816 Manatee Avenue East, Bradenton, FL 34208",
  "not a standing morning cafe",
  "2001 E Southport Rd, Kissimmee, FL 34746",
  "30 minutes from Disney",
  "9:00 AM to 5:00 PM",
  "north of a hundred single malts",
  "777 E Princeton Street, Orlando, FL 32803",
  "6:00 AM to 11:00 PM",
  "Lake Formosa",
  "Fire and Ice",
]) {
  assert.ok(sql.includes(phrase), "migration missing: " + phrase);
}
assert.equal(sql.includes("ChIJy-qcFhl-3YgRMvawaCwY1RE"), false, "Polynesian stays out until the official page can be read");
assert.equal(sql.includes("5:30 PM"), false, "Boggy Creek hours stay at the official 5:00 PM close");

const fresh = [
  island.blurb, island.tip,
  sea.blurb, sea.tip,
  seaCard.foodMove, seaCard.insiderMove, seaCard.currentUsefulDetail,
  lane.address,
].join("\n");
assert.equal(/[—–]| - |\d-\d|\bbest\b|right now|real time/i.test(fresh), false, fresh);

console.log("place card fact corrections: adventure island, seaworld, christmas lane, migration");
