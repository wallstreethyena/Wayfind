// scripts/test-area-fill.mjs - locks the owner-approved thin-town fill (2026-12-12).
//
// CALL assertions (import + invoke) plus source checks for the route's switches:
//   1. areaFillCap is off unless BOTH switches are valid; the SKU has its own ledger row
//      and keeps an explicit cap in free mode, none in shut mode.
//   2. fillCandidates keeps only new, operational, named, located places inside the
//      town radius that are not a service business, never invents a rating, and dedupes.
//   3. The twelve towns and eight queries stay bounded (96 requests) and each request
//      names its town.
//   4. The route checks gateShut, grants every search from its own SKU, refunds a refused
//      request, never overwrites a stored row, and any schedule is single.
import { readFileSync } from "node:fs";

let n = 0;
const fail = (m) => { console.error("test-area-fill: FAIL - " + m); process.exit(1); };
const ok = (c, m) => { n++; if (!c) fail(m); };

process.env.WAYFIND_GATE = "free";
const gate = await import("../lib/spendGate.js");
const { FILL_TOWNS, FILL_QUERIES, FILL_RADIUS_MI, fillCandidates, fillRequestBody } = await import("../lib/areaFill.js");

// 1. Switches and ledger.
const capOf = (env) => gate.areaFillCap(env);
ok(capOf({}) === null, "fill on with no switches");
ok(capOf({ AREA_FILL_ON: "1" }) === null, "fill on without a cap");
ok(capOf({ AREA_FILL_MONTH_CAP: "96" }) === null, "fill on without the enable");
for (const bad of ["0", "01", "1.5", "-4", "abc", " "]) ok(capOf({ AREA_FILL_ON: "1", AREA_FILL_MONTH_CAP: bad }) === null, "cap accepted " + JSON.stringify(bad));
ok(capOf({ AREA_FILL_ON: "yes", AREA_FILL_MONTH_CAP: "96" }) === null, "enable accepted a value other than 1");
ok(capOf({ AREA_FILL_ON: "1", AREA_FILL_MONTH_CAP: "96" }) === 96, "valid switches did not give the cap");
ok(gate.AREA_FILL_SKU === "text_enterprise_fill", "fill SKU renamed");
ok(gate.effectiveCap(gate.AREA_FILL_SKU, 96) === 96, "free mode did not honour the fill's explicit cap");
process.env.WAYFIND_GATE = "shut";
ok(gate.effectiveCap(gate.AREA_FILL_SKU, 96) === null, "shut still grants the fill");
process.env.WAYFIND_GATE = "free";

// 2. Candidates.
const town = FILL_TOWNS.find((t) => t.slug === "marathon");
ok(!!town, "Marathon missing from the fill list");
const at = (dLat) => ({ latitude: town.lat + dLat, longitude: town.lng });
const place = (id, extra = {}) => ({ id, displayName: { text: "Place " + id }, location: at(0.01), businessStatus: "OPERATIONAL", types: ["restaurant"], rating: 4.5, userRatingCount: 120, photos: [{}], ...extra });
const results = [
  { cat: "food", places: [place("keep"), place("keep"), place("stored"), place("closed", { businessStatus: "CLOSED_PERMANENTLY" }), place("temp", { businessStatus: "CLOSED_TEMPORARILY" }), place("far", { location: at(0.6) }), place("gas", { types: ["gas_station"] }), place("noname", { displayName: { text: " " } }), place("noloc", { location: null }), place("norating", { rating: undefined, userRatingCount: undefined, photos: [] }), place("badrating", { rating: 9 })] },
  { cat: "nightlife", places: [place("keep")] },
];
const rows = fillCandidates(town, results, new Set(["stored"]));
const ids = rows.map((r) => r.p_place_id);
ok(JSON.stringify(ids) === JSON.stringify(["keep", "norating", "badrating"]), "wrong candidates: " + JSON.stringify(ids));
const keep = rows[0];
ok(keep.p_metro === "marathon" && keep.p_category === "food" && keep.p_source === "area_fill", "row fields wrong: " + JSON.stringify(keep));
ok(keep.p_rating === 4.5 && keep.p_reviews === 120 && keep.hasPhoto === true, "rating, reviews or photo flag lost");
ok(rows[1].p_rating === null && rows[1].p_reviews === 0 && rows[1].hasPhoto === false, "a missing rating was invented");
ok(rows[2].p_rating === null, "an out-of-range rating was stored");
ok(FILL_RADIUS_MI === 20, "radius changed");

// 3. Bounds.
ok(FILL_TOWNS.length === 12 && FILL_QUERIES.length === 8, "towns or queries changed (12 x 8 = 96 requests)");
ok(new Set(FILL_TOWNS.map((t) => t.slug)).size === 12, "duplicate town slug");
const body = fillRequestBody(town, FILL_QUERIES[0]);
ok(/Marathon, FL$/.test(body.textQuery) && body.maxResultCount === 20, "request does not name its town or asks for more than 20");

// 4. Route.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const route = strip(readFileSync("app/api/cron/area-fill/route.js", "utf8"));
ok(/gateShut\(\)/.test(route), "route never checks gateShut()");
ok(/areaFillCap\(\)/.test(route) && /cap == null/.test(route), "route does not stop when the switches are off");
ok(/spendAllowCapped\(AREA_FILL_SKU,\s*cap\)/.test(route), "route does not grant each search from its own SKU");
ok(/refundToLedger\(AREA_FILL_SKU/.test(route), "route never refunds a refused search");
ok(/fillCandidates\(town,\s*results,\s*existing\)/.test(route), "route does not skip rows already stored");
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
ok(Array.isArray(vercel.crons) && vercel.crons.length > 0, "vercel.json crons unreadable");
ok(vercel.crons.filter((c) => /\/api\/cron\/area-fill(\?|$)/.test(c.path)).length <= 1, "the fill is scheduled more than once");

console.log(`test-area-fill: OK - ${n} assertions (switches fail closed, own ledger SKU, new rows only, no invented ratings, 96-request bound)`);
