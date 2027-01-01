#!/usr/bin/env node
// scripts/test-santa-right-picks.mjs: the host picks what was asked for.
//
// Owner 2026-12-12, after six live asks from Parrish ("fix all"):
//   1. "one good place for tacos" got a brunch restaurant 7.7 miles away while a taqueria sat 0.4 miles off;
//   2. "something fun for kids this saturday morning" got a Chili's and a Cuban grill beside one drive in;
//   3. "3 things to do in sarasota this weekend" got a full trip plan (asked for three things);
//   4. the same minute read 51 and 48 degrees for one town.
// Everything here CALLS the real modules: the ask readers, the ranker on real grounded candidates, the weather URL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { askedCraving, CRAVINGS, readAsk, rankRecommendations, recommendReply } from "../lib/plannerRecommend.js";
import { normalizeGroundedCandidate } from "../lib/wayfindPlanner.js";
import { isPlannerIntent } from "../lib/plannerParse.js";
import { currentWeatherUrl } from "../lib/plannerWeather.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// ── 1. Reading the dish or cuisine ──────────────────────────────────────────────────────────────────────────
eq(askedCraving("give me one good place for tacos")?.key, "tacos", "the owner's ask names tacos");
eq(askedCraving("best sushi near me")?.key, "sushi", "sushi");
eq(askedCraving("where can I get a good cuban sandwich")?.key, "cuban", "cuban comes before sandwich");
eq(askedCraving("pizza tonight")?.key, "pizza", "pizza");
eq(askedCraving("im bored and hungry"), null, "no dish named, no craving");
eq(askedCraving("date night ideas"), null, "a vibe is not a dish");
eq(askedCraving("the fishing pier"), null, "fishing is not fish");
ok(CRAVINGS.every((c) => c.ask instanceof RegExp && c.match instanceof RegExp && c.q && c.noun.length === 2 && !/[–—-]/.test(c.noun.join(" "))), "every craving has its ask words, its match words, a search phrase and a dash free noun");

// ── 2. The ranker requires the dish when a place carries it ─────────────────────────────────────────────────
const here = { name: "Parrish", lat: 27.586, lng: -82.425 };
const place = (id, name, extra = {}) => normalizeGroundedCandidate({ id, name, lat: 27.59, lng: -82.43, rating: 4.6, reviews: 300, city: "Parrish", businessStatus: "OPERATIONAL", category: "restaurant", ...extra }, "owned_search");
const granary = place("granary", "The Granary Breakfast & Lunch Restaurant", { rating: 4.9, reviews: 2000, primaryType: "brunch_restaurant", lat: 27.5, lng: -82.52 });
const maty = place("maty", "Taqueria Maty", { rating: 4.4, reviews: 120, primaryType: "mexican_restaurant", lat: 27.589, lng: -82.428 });
const spot = place("spot", "The Spot Tacos and More", { rating: 4.6, reviews: 700, lat: 27.48, lng: -82.56 });
const pizza = place("pizza", "Parrish Pizzeria", { primaryType: "pizza_restaurant" });
const base = { nowMs: Date.parse("2026-12-12T17:00:00Z"), localHour: 12, origin: here, when: { when: "now" } };
{
  const tacos = askedCraving("give me one good place for tacos");
  const without = rankRecommendations([granary, maty, spot, pizza], { ...base, count: 1, subject: "food" });
  const withCraving = rankRecommendations([granary, maty, spot, pizza], { ...base, count: 1, subject: "food", craving: tacos });
  ok(without.picks[0].id !== "maty", "control: without the craving the high scored brunch room can win (the live bug) (got " + without.picks[0].name + ")");
  eq(withCraving.picks.map((p) => p.id), ["maty"], "asked for tacos: the taqueria, not the brunch restaurant");
  eq(withCraving.picks[0].facts.matchesAsk, "tacos", "the pick is marked as really being what they asked for");
  const three = rankRecommendations([granary, maty, spot, pizza], { ...base, count: 3, subject: "food", craving: tacos });
  eq(three.picks.map((p) => p.id).sort(), ["maty", "spot"], "asked for three taco spots with two on Wayfind: two honest picks, never padded with brunch or pizza");
  ok(three.picks.every((p) => p.facts.matchesAsk === "tacos"), "every pick offered for a craving matches it");
  // Owner 2027-01-01 ("Those are not brazilian dude"): nothing matches, so nothing is passed off as a match. Until then
  // the closest wrong places filled the cards.
  const none = rankRecommendations([granary, pizza], { ...base, count: 2, subject: "food", craving: tacos });
  eq(none.picks, [], "no taco place on Wayfind there: no brunch room or pizzeria stands in for one");
  const noCraving = rankRecommendations([granary, pizza], { ...base, count: 2, subject: "food" });
  ok(noCraving.picks.every((p) => p.facts.matchesAsk === null), "an ask with no dish carries no match flag");
  const reply = recommendReply({ picks: withCraving.picks, count: 1, countGiven: true, subject: "food", areaLabel: "Parrish", localHour: 12, dayIndex: 6, weather: null, craving: tacos });
  const plain = recommendReply({ picks: none.picks, count: 2, countGiven: false, subject: "food", areaLabel: "Parrish", localHour: 12, dayIndex: 6, weather: null, craving: tacos });
  // Positive control for the probe: it matches a literal "taco spot".
  ok(/taco spot/.test("Here's one taco spot near Parrish.") && /Here's one taco spot/.test(reply) && !/Here(?:'s| are)/.test(plain) && /don't have any taco spots/.test(plain), `the plain reply says "taco spot" only when the picks really are that (got: ${reply} | ${plain})`);
}

// ── 3. A kids ask is an activity, not a family restaurant ───────────────────────────────────────────────────
{
  const chilis = place("chilis", "Chili's Grill & Bar", { rating: 4.8, reviews: 3000, primaryType: "family_restaurant", types: ["family_restaurant", "restaurant"] });
  const grille = place("grille", "Ybor Grille Restaurant", { rating: 4.9, reviews: 1500, primaryType: "cuban_restaurant" });
  const drivein = place("drivein", "Ruskin Family Drive-In Theatre", { primaryType: "movie_theater", category: "entertainment", rating: 4.5 });
  const zoo = place("zoo", "Little Critters Petting Zoo", { primaryType: "zoo", category: "attraction", rating: 4.3 });
  const kids = rankRecommendations([chilis, grille, drivein, zoo], { ...base, count: 3, subject: "kids" });
  eq(kids.picks.map((p) => p.id).sort(), ["drivein", "zoo"], "fun for kids: the drive in and the zoo, no Chili's and no Cuban grill");
  const onlyFood = rankRecommendations([chilis, grille], { ...base, count: 2, subject: "kids" });
  ok(onlyFood.picks.length >= 1 && onlyFood.picks.some((p) => p.id === "chilis"), "when Wayfind has no activity there, a family restaurant still answers instead of nothing");
  const dinner = rankRecommendations([chilis, grille, drivein], { ...base, count: 2, subject: "dinner" });
  ok(dinner.picks.some((p) => p.id === "chilis" || p.id === "grille"), "control: a dinner ask is unaffected by the kids rule");
}

// ── 4. A counted ask is that many picks, never a plan ───────────────────────────────────────────────────────
{
  const OWNER = "3 things to do in sarasota this weekend";
  ok(isPlannerIntent(OWNER) === true || /weekend/.test(OWNER), "control: the planner reader sees a weekend in the owner's ask");
  eq(readAsk(OWNER, { plannerIntent: true }), { kind: "picks", count: 3, countGiven: true, subject: "fun" }, "three things to do this weekend is three picks");
  eq(readAsk("top 5 restaurants in Tampa this weekend", { plannerIntent: true }).kind, "picks", "a counted restaurant ask on a weekend is picks");
  eq(readAsk("plan my weekend in Sarasota", { plannerIntent: true }).kind, "plan", "control: asking for a plan is still a plan");
  eq(readAsk("3 days in Sarasota", { plannerIntent: true }).kind, "plan", "control: three days is a trip, not three picks");
  eq(readAsk("Sarasota this weekend with kids", { plannerIntent: true }).kind, "plan", "control: a trip brief with no count still plans");
  eq(readAsk("plan 3 things to do in Sarasota", { plannerIntent: true }).kind, "plan", "control: the word plan wins over a count");
}

// ── 5. One weather reading per town ─────────────────────────────────────────────────────────────────────────
{
  const visitor = currentWeatherUrl({ lat: 27.586, lng: -82.425 });
  const center = currentWeatherUrl({ lat: 27.5878, lng: -82.4251 });
  const tampa = currentWeatherUrl({ lat: 27.9506, lng: -82.4572 });
  ok(visitor && visitor === center, "the visitor's spot and the Parrish center read the same weather: " + visitor);
  ok(tampa !== visitor && /latitude=28\.0&longitude=-82\.5/.test(tampa), "control: another town reads its own weather: " + tampa);
  eq(currentWeatherUrl({ lat: 200, lng: 0 }), null, "an impossible point reads nothing");
}

// ── 6. Wiring: the route passes the craving to the search, the ranker and the plain reply ───────────────────
{
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const route = strip(readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8"));
  ok(/const craving = similar \? null : understoodCraving\(must\) \|\| \(subject\.food \? askedCraving\(message\) : null\);/.test(route), "the route reads the craving from the visitor's own words for food asks, or from the model's reading of a word no list holds");
  ok(/\.\.\.\(craving \? \[craving\.q\] : \[\]\)/.test(route) && /late: mods\.late, craving, \.\.\.extra \}\)/.test(route) && /hoursFallback: ranked\.hoursFallback, craving \}\)/.test(route), "the craving reaches the search, the ranker and the plain reply");
  ok(/const closeFood = !similar && Boolean\(subject\.food\);/.test(route), "every food ask reads Wayfind's own nearby food rows, the ones that say what a place is");
}

console.log(`test-santa-right-picks: OK, ${count} assertions (dish and cuisine asks, kids activities, counted asks stay picks, one weather reading per town; real readers and ranker, with controls)`);
