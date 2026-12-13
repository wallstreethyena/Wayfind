#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localCitySuggestions } from "../lib/searchExperience.js";
import { GREENVILLE_RADIUS_MI, GREENVILLE_HREF, isGreenvilleArea } from "../lib/greenvilleEntry.js";
import { GREENVILLE_CATEGORIES, GREENVILLE_PLACES, GREENVILLE_CHRISTMAS, greenvilleDate, greenvilleDirections, greenvilleHolidayPicks } from "../lib/greenvilleMarket.js";
assert.equal(GREENVILLE_RADIUS_MI, 30);
for (const q of ["Greenville", "Greenville, SC", "Greenville South Carolina", "Greenville, SC, USA"]) {
  assert.ok(isGreenvilleArea(q));
  assert.equal(localCitySuggestions(q)[0]?.city?.curatedMarketHref, GREENVILLE_HREF);
}
for (const q of ["Greenville, NC", "Greenville Texas", "Greenville Zoo"]) assert.equal(localCitySuggestions(q).length, 0);
assert.equal(localCitySuggestions("Tampa, FL")[0]?.placeId, "city:tampa");
assert.equal(localCitySuggestions("greenv")[0]?.placeId, "city:greenville-sc");
for (const [id] of GREENVILLE_CATEGORIES.filter(([id]) => id !== "christmas")) assert.ok(GREENVILLE_PLACES.some(p => p.categories.includes(id)), id);
assert.equal(new Set(GREENVILLE_PLACES.map(p => p.id)).size, GREENVILLE_PLACES.length);
assert.equal(new Set(GREENVILLE_CHRISTMAS.map(p => p.id)).size, GREENVILLE_CHRISTMAS.length);
assert.ok(greenvilleHolidayPicks("2026-12-13").length >= 8);
assert.ok(!greenvilleHolidayPicks("2026-12-21").some(p => p.id === "nutcracker"));
assert.equal(greenvilleHolidayPicks("2027-01-19").length, 0);
assert.equal(greenvilleDate(new Date("2026-12-14T02:00:00Z")), "2026-12-13");
assert.match(greenvilleDirections("206 S Main St, Greenville"), /^https:\/\/maps\.apple\.com\//);
assert.ok([...GREENVILLE_PLACES, ...GREENVILLE_CHRISTMAS].every(p => new URL(p.href).protocol === "https:"));
const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
assert.match(home, /function openGreenvilleMarket[\s\S]{0,260}window\.location\.assign\(GREENVILLE_HREF\)/);
assert.match(home, /curatedMarketHref === GREENVILLE_HREF\) openGreenvilleMarket\(attempt\)/);
assert.match(home, /!onMapScreen && isGreenvilleArea\(q\)/);
console.log("test-greenville-market: OK — explicit South Carolina search, Florida control, categories, holiday expiry, local dates and directions");
