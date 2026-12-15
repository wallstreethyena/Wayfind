// Greenville uses the same poster rail names as the other cities, stays off
// until vault photos exist, and never treats an expired event as upcoming.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GREENVILLE_FACE_FIELDS, GREENVILLE_POSTER_PICKS, GREENVILLE_POSTER_RAILS_ON, GREENVILLE_RAIL_COPY,
  greenvilleEmptyHooks, greenvilleHasVaultPhoto, greenvilleHook, greenvilleMapLink,
  greenvillePhotoGaps, greenvillePickLive, greenvillePosterRails, greenvilleRailCensus, greenvilleRailHeld,
} from "../lib/greenvillePosterRails.js";

const DASH = /[-\u2010\u2011\u2012\u2013\u2014\u2015]/;
const RAIL_SRC = {
  christmas: "lib/christmasIntentRails.js",
  today: "lib/todayDiscoveryRails.js",
  eat: "lib/worthEatingRails.js",
  family: "lib/familyDayTaxonomy.js",
  tonight: "lib/nightOutIntent.js",
  datenight: "lib/dateNightIntent.js",
  breakfast: "lib/breakfastRails.js",
};

function railsIn(file) {
  const src = readFileSync(file, "utf8");
  const re = /id:\s*"([^"]+)"[\s\S]{0,120}?title:\s*"([^"]+)"[\s\S]{0,80}?(?:deck|description):\s*"([^"]+)"/g;
  const out = [];
  let match;
  while ((match = re.exec(src))) out.push({ id: match[1], title: match[2], deck: match[3] });
  return out;
}

assert.equal(GREENVILLE_POSTER_RAILS_ON, false, "the Greenville poster rails stay off until vault photos exist");
assert.ok(railsIn(RAIL_SRC.christmas).length >= 9, "the probe finds the Christmas rails before it compares them");

for (const [poster, file] of Object.entries(RAIL_SRC)) {
  const canonical = railsIn(file);
  const copy = GREENVILLE_RAIL_COPY[poster];
  assert.equal(copy.length, canonical.length, `${poster} rail count matches the canonical defs`);
  canonical.forEach((rail, index) => {
    assert.equal(copy[index].id, rail.id, `${poster} rail order`);
    assert.equal(copy[index].title, rail.title, `${poster} ${rail.id} title`);
    assert.equal(copy[index].deck || copy[index].line, rail.deck, `${poster} ${rail.id} deck`);
  });
}

const ids = new Set();
for (const pick of GREENVILLE_POSTER_PICKS) {
  assert.ok(!ids.has(pick.id), `duplicate pick ${pick.id}`);
  ids.add(pick.id);
  assert.ok(pick.town && pick.address.includes(", SC"), `${pick.id} is tied to a South Carolina address`);
  assert.ok(!/Greenville,\s*NC/i.test(pick.address), `${pick.id} is not Greenville, NC`);
  assert.ok(Array.isArray(pick.sources) && pick.sources.length && pick.sources.every((url) => url.startsWith("https://")), `${pick.id} has an https source`);
  assert.ok(pick.sources.includes(pick.href), `${pick.id} opens one of its sources`);
  assert.match(greenvilleMapLink(pick), /^https:\/\/www\.google\.com\/maps\/search\/\?/);
  assert.equal(pick.photo, null, `${pick.id} has no photo until the vault has one`);
  assert.equal(greenvilleHasVaultPhoto(pick), false);
  for (const field of GREENVILLE_FACE_FIELDS) {
    if (pick[field]) assert.equal(DASH.test(pick[field]), false, `${pick.id} ${field} has a dash: ${pick[field]}`);
  }
  const hook = greenvilleHook(pick);
  const both = !!(pick.distinction && pick.whySit);
  assert.equal(!!hook, both, `${pick.id} hook is both beats or empty`);
  if (hook) assert.equal(DASH.test(hook), false, `${pick.id} hook has a dash`);
  const posters = Object.keys(pick.rails);
  assert.ok(posters.length, `${pick.id} sits on a poster`);
  for (const poster of posters) {
    const railId = pick.rails[poster];
    const rail = GREENVILLE_RAIL_COPY[poster].find((row) => row.id === railId);
    assert.ok(rail, `${pick.id} uses a real ${poster} rail`);
    assert.equal(greenvilleRailHeld(rail), false, `${pick.id} is not filed on a Florida labeled rail`);
  }
}

assert.equal(GREENVILLE_POSTER_PICKS.some((pick) => /parade/i.test(pick.name)), false, "the Dec. 5 parade is not listed as upcoming");
const nutcracker = GREENVILLE_POSTER_PICKS.find((pick) => pick.id === "nutcracker");
assert.equal(nutcracker.end, "2026-12-20");
assert.equal(greenvillePickLive(nutcracker, "2026-12-15"), true);
assert.equal(greenvillePickLive(nutcracker, "2026-12-21"), false);
const trail = GREENVILLE_POSTER_PICKS.find((pick) => pick.id === "trailblazer-market");
assert.equal(greenvillePickLive(trail, "2026-12-19"), true);
assert.equal(greenvillePickLive(trail, "2026-12-20"), false);

const today = "2026-12-15";
const census = greenvilleRailCensus(today);
const count = (poster, id) => census.find((row) => row.poster === poster && row.id === id).count;
assert.equal(count("christmas", "lights"), 2);
assert.equal(count("christmas", "towns-markets"), 2);
assert.equal(count("christmas", "theme-parks"), 1);
assert.equal(count("christmas", "shows-outings"), 3);
assert.equal(count("christmas", "parades"), 0);
assert.equal(count("christmas", "boat-parades"), 0);
assert.equal(count("today", "activities"), 2);
assert.equal(count("today", "golf"), 1);
assert.equal(count("today", "pickleball"), 1);
assert.equal(count("today", "parks"), 1);
assert.equal(count("family", "outdoors"), 3);
assert.equal(count("family", "animals"), 1);
assert.equal(count("family", "indoor"), 1);
assert.equal(count("family", "active"), 1);
assert.equal(count("family", "culture"), 1);
assert.equal(count("tonight", "shows"), 1);
assert.equal(count("breakfast", "breakfast-restaurants"), 1);
assert.equal(count("breakfast", "breakfast-cafes"), 0);
for (const row of census) {
  if (row.held) assert.equal(row.count, 0, `${row.poster} ${row.id} is held and empty`);
  assert.equal(row.visible, 0, `${row.poster} ${row.id} shows nothing without a vault photo`);
}
assert.equal(greenvillePhotoGaps().length, GREENVILLE_POSTER_PICKS.length);
assert.deepEqual(greenvilleEmptyHooks().sort(), [
  "Biscuit Head",
  "Greenville Zoo",
  "Mauldin Cultural Center",
  "Trailblazer Christmas Market",
].sort());
assert.equal(greenvillePosterRails("christmas", "2026-12-21").find((rail) => rail.id === "shows-outings").picks.some((pick) => pick.id === "nutcracker"), false);

const home = readFileSync("app/components/GreenvilleHomePicks.js", "utf8");
const same = home.slice(home.indexOf("function sameRailCard"), home.indexOf("export default function GreenvilleHomePicks"));
assert.ok(same.includes("eyebrow={pick.town}"), "a same rail card names the real town");
assert.equal(same.includes("photoFallbackCategory"), false, "the same rail card does not paint a glyph");
assert.equal(same.includes("rank="), false, "the same rail card does not print a rank");
assert.equal(/GREENVILLE_POSTER_RAILS_ON && poster/.test(home), true, "the multi rail path is behind the flag");

const towns = new Set(GREENVILLE_POSTER_PICKS.map((pick) => pick.town));
for (const town of ["Greenville", "Travelers Rest", "Simpsonville", "Greer", "Mauldin"]) {
  assert.ok(towns.has(town), `${town} has a pick`);
}

console.log("test-greenville-poster-rails: OK", GREENVILLE_POSTER_PICKS.length, "picks,", greenvillePhotoGaps().length, "photo gaps, flag off");
