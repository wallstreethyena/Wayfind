#!/usr/bin/env node
// scripts/test-santa-neighborhood-area.mjs: a named neighborhood is searched around its own point (live Dec 26).
// The live chat: "Restaurants on St Armands Circle" answered with an Amish buffet 2.4 mi away, a breakfast spot in
// Osprey 10.1 mi away and a coffee shop 9 mi away. Cause: "st armands" resolved to Sarasota's centre and the planner
// searched about 40 km around it. Now each neighborhood carries its own point (Wayfind's own inventory row) and a
// small first ring, widened only when too few picks are inside. The owner's ask is replayed on the real route.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { parsePlannerCity, neighborhoodPoint } from "../lib/plannerParse.js";
import { rankRecommendations } from "../lib/plannerRecommend.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { n += 1; assert.ok(cond, msg); };
const km = (a, b) => {
  const r = (x) => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// ── every neighborhood has its own point, close to its city, never the city's centre ──
const PHRASES = ["disney springs", "winter park", "international drive", "i drive", "leu gardens", "gaylord palms", "celebration",
  "old town kissimmee", "ybor city", "ybor", "hyde park", "armature works", "water street", "busch gardens", "st armands",
  "lido key", "utc sarasota", "wynwood", "brickell", "coconut grove", "little havana", "las olas"];
for (const phrase of PHRASES) {
  const city = parsePlannerCity(`dinner in ${phrase}`);
  const nb = city?.neighborhoodPoint;
  ok(nb && Number.isFinite(nb.lat) && Number.isFinite(nb.km) && nb.km > 0 && nb.km <= 4, `"${phrase}" has its own point and a small first ring`);
  const fromCity = km(city, nb);
  ok(fromCity > 0.3 && fromCity < 25, `"${phrase}" is near ${city.name} but not its centre (${fromCity.toFixed(1)} km)`);
}
for (const phrase of ["lake buena vista", "waikiki"]) ok(neighborhoodPoint(phrase) === null && parsePlannerCity(`${phrase} dinner`)?.neighborhoodPoint === null, `"${phrase}" has no inventory row, so it keeps its city`);
ok(parsePlannerCity("dinner in Sarasota").neighborhoodPoint === null, "control: a city is still a city");
ok(parsePlannerCity("Christmas celebration in Tampa").slug === "tampa" && !parsePlannerCity("Christmas celebration in Tampa").neighborhoodPoint, "a neighborhood word in a name never beats the city typed beside it");
ok(parsePlannerCity("Ybor, Tampa tacos").neighborhoodPoint?.name === "Ybor City", "a neighborhood of the city typed beside it is the closer answer");
ok(parsePlannerCity("Restaurants on St. Armands Circle").neighborhoodPoint?.name === "St. Armands Circle", "the owner's words find St. Armands");
const ARMANDS = neighborhoodPoint("st armands");

// ── the ranker walks out in rings from the neighborhood point ──
const NOW = Date.UTC(2026, 11, 26, 17, 0); // noon ET
const food = (id, name, lat, lng, extra = {}) => ({ id, name, lat, lng, primaryType: "restaurant", category: "food", city: "Sarasota", wfScore: 80, ...extra });
const near = (id, name, dKm) => food(id, name, ARMANDS.lat + dKm / 111.2, ARMANDS.lng);
{
  const pool = [near("c1", "Circle Grill", 0.1), near("c2", "Circle Bistro", 0.3), near("c3", "Circle Cafe", 0.5),
    food("far1", "Fixture Amish Buffet", 27.3204, -82.5133, { wfScore: 99 }), food("far2", "Fixture Osprey Breakfast", 27.196, -82.49, { wfScore: 99 })];
  const ranked = rankRecommendations(pool, { count: 3, subject: "dinner", nowMs: NOW, localHour: 12, origin: ARMANDS, areaKm: ARMANDS.km });
  ok(ranked.picks.length === 3 && ranked.picks.every((p) => p.id.startsWith("c")), `inside the first ring only, even past a higher score (got ${ranked.picks.map((p) => p.id)})`);
  const wide = rankRecommendations(pool, { count: 3, subject: "dinner", nowMs: NOW, localHour: 12, origin: ARMANDS });
  ok(wide.picks.some((p) => p.id.startsWith("far")), "control: without the neighborhood the old 40 km search picks the far places (the live bug)");
}
{
  const pool = [near("in1", "Ring One", 0.4), near("in2", "Ring Two", 2.5), near("in3", "Ring Three", 4.2), near("out", "Too Far", 6),
    food("nopoint", "No Point Diner", null, null)];
  const ranked = rankRecommendations(pool, { count: 3, subject: "dinner", nowMs: NOW, localHour: 12, origin: ARMANDS, areaKm: ARMANDS.km });
  ok(ranked.picks.map((p) => p.id).join() === "in1,in2,in3", `too few inside: widened ring by ring, never past three rings (got ${ranked.picks.map((p) => p.id)})`);
  ok(!ranked.picks.some((p) => p.id === "nopoint"), "a place with no map point is never offered as inside a neighborhood");
}

// ── the real route, the owner's own ask ──
for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"]) delete process.env[k];
process.env.WAYFIND_GATE = "open";
globalThis.fetch = async (url) => {
  const u = String(url?.url || url);
  if (/open-meteo/.test(u)) return Response.json({ current: { temperature_2m: 70, weather_code: 0, precipitation: 0 }, daily: {} });
  return Response.json([]);
};
const YBOR = neighborhoodPoint("ybor");
const places = [
  ...[["sa-columbia", "Fixture Columbia", 0.09], ["sa-crab", "Fixture Crab House", 0.12], ["sa-cafe", "Fixture Circle Cafe", 0.2], ["sa-tommy", "Fixture Island Grill", 0.3]]
    .map(([id, name, d]) => ({ ...near(id, name, d), types: ["restaurant"] })),
  { id: "sa-amish", name: "Fixture Amish Buffet", city: "Sarasota", lat: 27.3204, lng: -82.5133, primaryType: "buffet_restaurant", category: "food", wfScore: 99, types: ["restaurant"] },
  { id: "sa-osprey", name: "Fixture Osprey Breakfast", city: "Osprey", lat: 27.196, lng: -82.49, primaryType: "breakfast_restaurant", category: "food", wfScore: 99, types: ["restaurant"] },
  ...[["yb-1", "Fixture Ybor Cantina", 0.1], ["yb-2", "Fixture Ybor Cafe", 0.4], ["yb-3", "Fixture Ybor Social", 0.8]]
    .map(([id, name, d]) => ({ id, name, city: "Tampa", lat: YBOR.lat + d / 111.2, lng: YBOR.lng, primaryType: "restaurant", category: "food", wfScore: 80, types: ["restaurant"] })),
  { id: "tp-downtown", name: "Fixture Downtown Tampa Steak", city: "Tampa", lat: 27.9475, lng: -82.4584, primaryType: "steak_house", category: "food", wfScore: 99, types: ["restaurant"] },
  { id: "tp-westshore", name: "Fixture Westshore Grill", city: "Tampa", lat: 27.95, lng: -82.52, primaryType: "restaurant", category: "food", wfScore: 99, types: ["restaurant"] },
].map((p) => ({ ...p, state: "FL" }));
const routeFile = path.join(REPO, "app/api/planner/route.js");
const load = (extra = []) => loadComponent(routeFile, REPO, { sourceOverrides: new Map([
  [path.join(REPO, "lib/plannerLocalInventory.js"), readFileSync(path.join(REPO, "lib/plannerLocalInventory.js"), "utf8").replace("return loadAtlasPlaces();", "return [];")],
  [path.join(REPO, "app/api/search/route.js"), `export async function GET() { return Response.json({ places: ${JSON.stringify(places)} }); }`],
  ...extra,
]) });
let ip = 0;
const post = async (route, message) => { ip += 1; return (await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` }, body: JSON.stringify({ voice: "santa", message, homeCity: "Parrish, FL", point: { lat: 27.587, lng: -82.425 }, nowMs: NOW }) }))).json(); };
const route = await load();
const armands = await post(route, "Restaurants on St Armands Circle");
const offCircle = (picks, center) => picks.filter((p) => !Number.isFinite(p.lat) || km(center, p) > 1.6);
ok(armands.mode === "recommend" && armands.area?.name === "St. Armands Circle", `the owner's ask is answered around St. Armands Circle (got ${armands.mode}, ${armands.area?.name})`);
ok(armands.picks.length >= 3 && offCircle(armands.picks, ARMANDS).length === 0, `every pick is within about a mile of the Circle (got ${armands.picks.map((p) => `${p.name} ${p.distanceMi} mi`)})`);
ok(/near St\. Armands Circle/.test(armands.reply), "the reply names the Circle properly");
const ybor = await post(route, "best restaurants in Ybor");
ok(ybor.mode === "recommend" && ybor.picks.length >= 3 && ybor.picks.every((p) => p.id.startsWith("yb-")), `an Ybor ask stays in Ybor (got ${ybor.picks?.map((p) => p.id)})`);
{
  // RED PROOF: drop the neighborhood ring from the route and the live bug comes back.
  const src = readFileSync(routeFile, "utf8");
  const wire = "areaKm: area.radiusKm || null, ";
  assert.equal(src.split(wire).length, 2, "the probe finds the wiring exactly once");
  const broken = await load([[routeFile, src.replace(wire, "")]]);
  const old = await post(broken, "Restaurants on St Armands Circle");
  ok(offCircle(old.picks || [], ARMANDS).length > 0, `red proof: without the ring, picks leave the Circle (got ${(old.picks || []).map((p) => p.name)})`);
}

console.log(`test-santa-neighborhood-area: OK (${n} assertions; ${PHRASES.length} neighborhood points, the owner's St. Armands ask replayed on the real route, with a red proof)`);
