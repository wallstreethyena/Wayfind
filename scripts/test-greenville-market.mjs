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

import { charlotteHolidayStops, charlotteReel, greenvilleTrips } from "../lib/greenvilleTrips.js";
const roadTrips = greenvilleTrips("2026-12-13");
assert.equal(roadTrips.length, 11);
assert.equal(new Set(roadTrips.map(p => p.id)).size, roadTrips.length);
assert.equal(new Set(roadTrips.map(p => p.href)).size, roadTrips.length);
for (const trip of roadTrips) {
  assert.ok(!GREENVILLE_CHRISTMAS.some(local => local.id === trip.id));
  assert.ok(trip.address.endsWith(", " + trip.town));
  assert.equal(new URL(greenvilleDirections(trip.address, "NC")).searchParams.get("daddr"), trip.address + ", NC");
  assert.equal(new URL(trip.href).protocol, "https:");
  assert.ok(greenvilleTrips(trip.end).includes(trip));
}
assert.equal(new URL(greenvilleDirections("601 S Main St, Greenville")).searchParams.get("daddr"), "601 S Main St, Greenville, SC");
assert.equal(greenvilleTrips("2026-11-01").length, 0);
assert.equal(greenvilleTrips("2026-12-24").length, 9);
assert.deepEqual(greenvilleTrips("2026-12-24").filter(p => p.name.includes("Polar Express")).map(p => p.town), ["Bryson City"]);
assert.equal(greenvilleTrips("2026-12-31").length, 7);
assert.equal(greenvilleTrips(greenvilleDate(new Date("2027-01-04T04:59:59Z"))).length, 7);
assert.equal(greenvilleTrips(greenvilleDate(new Date("2027-01-04T05:00:00Z"))).length, 2);
for (const name of ["falls-park", "arboretum-winter-lights", "charlotte-dusk"]) {
  const asset = readFileSync(new URL("../public/greenville/" + name + ".webp", import.meta.url));
  assert.equal(asset.toString("ascii", 8, 12), "WEBP");
}
assert.equal(greenvilleTrips("2027-01-11").length, 0);
const knights = roadTrips.find(p => p.id === "knights");
assert.equal(knights.reel, "https://www.instagram.com/reel/DQb5vuMkWss/");
assert.equal(knights.end, "2027-01-03");
assert.equal(knights.address, "324 S Mint St, Charlotte");
assert.match(knights.credit, /last season/);
assert.equal(charlotteReel, "https://www.instagram.com/reel/Dggl1IlMzdc/");
const bars = charlotteHolidayStops("2026-12-13");
assert.equal(bars.length, 5);
assert.equal(new Set(bars.map(p => p.address)).size, 5);
assert.deepEqual(bars.map(p => p.id).sort(), ["deepcuts", "goodyear", "hermanita", "lost-plot", "vinyl"]);
assert.ok(bars.every(p => p.address.endsWith(", Charlotte") && new URL(p.href).protocol === "https:"));
assert.equal(charlotteHolidayStops("2026-12-26").length, 0);
console.log("Greenville trips: NC directions, both depots, holiday expiry, two Charlotte Reels, five bar addresses and three WebP assets verified");
