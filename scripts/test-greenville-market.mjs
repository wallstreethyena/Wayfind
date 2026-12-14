#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localCitySuggestions } from "../lib/searchExperience.js";
import { GREENVILLE_CENTER, GREENVILLE_RADIUS_MI, GREENVILLE_HREF, greenvilleHomePosters, isGreenvilleArea, isGreenvilleCenter } from "../lib/greenvilleEntry.js";
import { GREENVILLE_PLACE_IDS, greenvilleGoogleMaps, GREENVILLE_CATEGORIES, GREENVILLE_PLACES, GREENVILLE_CHRISTMAS, greenvilleDate, greenvilleDirections, greenvilleHolidayPicks } from "../lib/greenvilleMarket.js";
import { charlotteHolidayStops, charlotteReel, greenvilleTrips } from "../lib/greenvilleTrips.js";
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
const citySwitch = home.split("function openGreenvilleMarket(attempt) {")[1]?.split("\n  function goToSearchCity")[0] || "";
assert.match(citySwitch, /goToSearchCity\(\{ name: "Greenville, SC", \.\.\.GREENVILLE_CENTER \}, attempt\)/);
assert.doesNotMatch(citySwitch, /window\.location|\/api\//);
assert.match(citySwitch, /setGreenvilleEntry\(\(entry\) => entry \+ 1\)/);
assert.match(home, /if \(greenvilleHome \|\| \(gateStatus !== "unlock" && gateStatus !== "alert"\)\) return/);
assert.equal(isGreenvilleCenter(GREENVILLE_CENTER), true);
assert.equal(isGreenvilleCenter({ lat: 34.8526 + 29.9 / 69.09, lng: -82.394 }), true);
assert.equal(isGreenvilleCenter({ lat: 34.8526 + 30.1 / 69.09, lng: -82.394 }), false);
assert.equal(isGreenvilleCenter({ lat: 27.5859, lng: -82.4254 }), false);
assert.equal(isGreenvilleCenter(null), false);
const generated = greenvilleHomePosters([
  { id: "christmas", title: "Florida Christmas", href: "/christmas-in-florida" },
  { id: "breakfast", title: "Breakfast" },
  { id: "newyear", title: "New Year in Florida" },
]);
assert.deepEqual(generated.map(({ id, title, href }) => [id, title, href]), [["christmas", "Greenville Christmas", null], ["breakfast", "Breakfast Picks", null]]);
assert.equal(generated[0].livePosterSrc, "/cards-v8/greenville-christmas.svg");
const rail = readFileSync(new URL("../app/components/DaypartRail.js", import.meta.url), "utf8");
assert.match(rail, /localMarket \? \(selRail && <GreenvilleHomePicks poster=\{selRail.id\} \/>/);
assert.match(rail, /const openingPosterId = localMarket \? \(christmasLeads\(siteDay\) \? "christmas" : "today"\)/);
assert.match(rail, /const intentDoorway = !localMarket &&/);
assert.match(rail, /const href = intentDoorway \|\| \(localMarket \? null/);
const localPicks = readFileSync(new URL("../app/components/GreenvilleHomePicks.js", import.meta.url), "utf8");
assert.match(localPicks, /<RailCard key=\{pick.id\}/);
assert.doesNotMatch(localPicks, /wfScore|rating|fetch\(/);
assert.match(home, /curatedMarketHref === GREENVILLE_HREF\) openGreenvilleMarket\(attempt\)/);
assert.match(home, /!onMapScreen && isGreenvilleArea\(q\)/);
import { GET as searchRoute } from "../app/api/search/route.js";
import { greenvilleSearchResponse, greenvilleSearchSuggestions } from "../lib/greenvilleSearch.js";
import { searchEditorialCard } from "../lib/score.js";
for (const query of ["Gree", "Greenville", "Greenville, S", "Greenville sc", "Greenville South Car"]) {
  assert.equal(localCitySuggestions(query)[0]?.text, "Greenville, SC", query);
}
const ids = Object.values(GREENVILLE_PLACE_IDS);
assert.equal(ids.length, 19);
assert.equal(new Set(ids).size, ids.length);
for (const [slug, id] of Object.entries(GREENVILLE_PLACE_IDS)) {
  const pick = GREENVILLE_PLACES.find(p => p.id === slug);
  const url = new URL(greenvilleGoogleMaps(pick));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.searchParams.get("query_place_id"), id);
  assert.ok(url.searchParams.get("query").includes(pick.address));
}
for (const [q, target] of [["Greenville", ""], ["Greenville sc", ""], ["Greenville Zoo", "#attractions-zoo"], ["Restaurants in Greenville, SC", "#food"]]) {
  const res = await searchRoute(new Request("https://www.gowayfind.com/api/search?" + new URLSearchParams({ q, lat: "27.5859", lng: "-82.4254" })));
  assert.equal((await res.json()).cards[0]?.href, GREENVILLE_HREF + target);
}
console.log("test-greenville-market: OK — explicit South Carolina search, Florida control, categories, holiday expiry, local dates and directions");

const parrish = { lat: "27.5859", lng: "-82.4254" };
const find = (query, center = parrish) => greenvilleSearchResponse({ query, ...center });
const venues = GREENVILLE_PLACES.filter((p) => p.address);
assert.ok(venues.length >= 21);
for (const p of venues) {
  const town = p.address.split(",").at(-1).trim();
  const expected = "/greenville-sc#" + p.categories[0] + "-" + p.id;
  assert.ok(GREENVILLE_CATEGORIES.some(([id]) => id === p.categories[0] && id !== "christmas"));
  for (const response of [
    find(p.name, GREENVILLE_CENTER), find(p.name + " in Greenville, SC"),
    find("Greenville South Carolina " + p.name, {}), find(p.name + ", " + town + ", SC"),
  ]) {
    assert.equal(response?.status, "ok", p.name);
    assert.deepEqual(response.places, []);
    assert.equal(response.cards.length, 1);
    assert.equal(response.cards[0].name, p.name);
    assert.ok(searchEditorialCard(response.cards[0]));
    assert.equal(response.cards[0].href, expected);
    assert.equal(response.results[0].href, expected);
    assert.equal(response.cards[0].address, p.address + ", SC");
    assert.equal(response.cards[0].rating, undefined);
  }
}
for (const [query, id] of [
  ["Greenville Zoo", "zoo"], ["Greenville SC Zoo", "zoo"], ["Falls Park on the Reedy", "falls"],
  ["Falls Park near Greenville, SC, USA", "falls"], ["Soby's in Greenville", "sobys"],
  ["Tandem Creperie in Travelers Rest, SC", "tandem"], ["Hatcher Garden, Spartanburg SC", "hatcher"],
]) {
  assert.equal(find(query)?.cards[0].id, "guide:greenville-sc-" + id, query);
}
for (const query of ["Heritage Park", "Unity Park", "Biscuit Head", "Jianna", "Falls Park"]) {
  assert.equal(find(query), null, query);
  assert.equal(find(query, {}), null, query);
}
for (const query of [
  "Greenville Zoo, NC", "Greenville, NC Zoo", "Falls Park Greenville Texas", "Heritage Park Tampa FL",
  "Falls Park Orlando", "Orlando", "Falls", "greenv", "restaurant", "coffee",
  "Holidays at the Zoo", "Christmas in Greenville SC", "free Greenville Zoo tickets", "", null,
]) assert.equal(find(query, GREENVILLE_CENTER), null, query);
console.log("test-greenville-search: OK", venues.length, "venues, anchor links, exact and qualified names, out-of-market and seasonal controls");

// A selected Greenville market uses existing guide records for both typeahead and submit.
for (const query of ["Bisc", "Biscuit Head"]) {
  assert.equal(find(query, GREENVILLE_CENTER).cards[0].name, "Biscuit Head");
  assert.equal(greenvilleSearchSuggestions(query, GREENVILLE_CENTER)[0].href, "/greenville-sc#food-biscuit-head");
}
assert.deepEqual(find("breakfast", GREENVILLE_CENTER).cards.map(card => card.name),
  ["Tandem Crêperie and Coffeehouse", "Biscuit Head"]);
assert.equal(find("breakfast in Greenville", parrish).cards[0].href, "/greenville-sc#breakfast");
assert.equal(find("Bisc", parrish), null);
assert.equal(find("breakfast", parrish), null);
assert.equal(find("Greenville, NC", GREENVILLE_CENTER), null);
assert.equal(greenvilleSearchSuggestions("Bisc", parrish).length, 0);
assert.equal(greenvilleSearchSuggestions("Heritage Park", parrish).length, 0);
assert.equal(greenvilleSearchSuggestions("Greenville, NC", GREENVILLE_CENTER).length, 0);
assert.equal(greenvilleSearchSuggestions("Greenville, SC", GREENVILLE_CENTER).length, 0);
console.log("test-greenville-search: four-query baseline, local suggestions, and market isolation OK");
const marketFeedStart = home.indexOf('if (greenvilleHome) return <>');
const resultsFeedStart = home.indexOf('if (searchFeed && searchFeed.length) {');
assert.ok(resultsFeedStart >= 0 && marketFeedStart > resultsFeedStart,
  "submitted results must render before the Greenville browse posters");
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
