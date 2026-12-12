#!/usr/bin/env node
// scripts/test-planner-picks-map.mjs: locks the chat's map of picks and vibe buttons (owner 2026-12-09).
// Pure rules are CALLED (lib/plannerPicksMap.js); the vibe sentences are run through the planner's own readers so a
// button can never ask something the planner reads as "other"; wiring is checked on the stripped source.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MIN_PINS, PLANNER_VIBES, pinnablePicks, pinPhotoSrc, visitorPoint, distanceLabel, pinsWithDistance, pinSpeech, shouldShowVibes,
} from "../lib/plannerPicksMap.js";
import { readAsk, saidWet } from "../lib/plannerAsk.js";
import { classifySantaMessage } from "../lib/santaIntent.js";
import { AREA_STALE_MS } from "../lib/santaArea.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

// ---- pins ----
const pick = (id, lat, lng, extra = {}) => ({ id, name: "Place " + id, lat, lng, href: "/p/" + id, ...extra });
eq(MIN_PINS, 2, "two pins minimum");
eq(pinnablePicks([pick("a", 27.9, -82.7), pick("b", 27.8, -82.6)]).map((p) => p.n), [1, 2], "numbered in pick order");
eq(pinnablePicks([pick("a", 27.9, -82.7)]), [], "one pin draws nothing");
eq(pinnablePicks([pick("a", 27.9, -82.7), pick("b", null, null)]), [], "a pick without coordinates is not pinned, so one pin is no map");
eq(pinnablePicks([pick("a", 0, 0), pick("b", 27, -82)]), [], "0,0 is not a coordinate");
eq(pinnablePicks([pick("a", "27.9", "-82.7"), pick("b", 27, -82)]), [], "string coordinates are never trusted");
eq(pinnablePicks([pick("a", 95, -82), pick("b", 27, -82)]), [], "out of range latitude is dropped");
eq(pinnablePicks(null), [], "no picks");
eq(pinnablePicks([pick("a", 27.9, -82.7), { id: "x", name: "No coords" }, pick("c", 27.7, -82.5)]).map((p) => p.n), [1, 3], "a pick without coordinates keeps its card number");
eq(pinnablePicks([{ name: "no id", lat: 27, lng: -82 }, pick("b", 27, -82), pick("c", 27.1, -82.1)]).map((p) => p.n), [1, 2], "numbers follow the drawn cards (id and name)");
const tix = pinnablePicks([{ id: "e1", name: "Lights", lat: 27, lng: -82, cta: { href: "/api/x/go?a=1", rel: "sponsored noopener" } }, pick("b", 27.1, -82.1)]);
eq([tix[0].href, tix[0].external, tix[0].rel], ["/api/x/go?a=1", true, "sponsored noopener"], "a ticket pick opens its own link like its card");
eq([tix[1].href, tix[1].external], ["/p/b", false], "a place pin opens the place page like its card name");
eq(pinnablePicks([{ id: "n1", name: "N", lat: 27, lng: -82 }, { id: "n2", name: "M", lat: 27.1, lng: -82.1 }])[0].href, null, "no link means a pin that is not a link");
eq(pinPhotoSrc({ id: "x", photo: " https://a/b.jpg " }), "https://a/b.jpg", "answer photo wins");
eq(pinPhotoSrc({ id: "ChIJabcdefghij1234567" }), "/api/photo?place=ChIJabcdefghij1234567&nospend=1", "held photo only, never a purchase");
eq(pinPhotoSrc({ id: "plain" }), null, "no photo means a numbered pin");

// ---- distance ----
const now = 1_800_000_000_000;
eq(visitorPoint({ lat: 27.5, lng: -82.5, ts: now - 1000 }, now), { lat: 27.5, lng: -82.5 }, "fresh stored point");
eq(visitorPoint({ lat: 27.5, lng: -82.5, ts: now - AREA_STALE_MS - 1 }, now), null, "stale point is not where they are");
eq(visitorPoint({ lat: 27.5, lng: -82.5, ts: now - 1000, manual: true }, now), null, "a picked city is not the visitor");
eq(visitorPoint({ lat: 27.5, lng: -82.5 }, now), null, "no timestamp, no claim");
eq(visitorPoint(null, now), null, "nothing stored");
eq(distanceLabel(null, { lat: 27, lng: -82 }), null, "unknown visitor: no distance");
const d = distanceLabel({ lat: 27.9506, lng: -82.4572 }, { lat: 27.7676, lng: -82.6403 });
ok(/^\d+\.\d mi$/.test(d) && !/min/.test(d), "miles with one decimal, never minutes: " + d);
eq(d, "16.9 mi", "Tampa to St Pete straight line");
eq(distanceLabel({ lat: 27, lng: -82 }, { lat: 27, lng: -82 }), "<0.1 mi", "same spot");
eq(pinsWithDistance([pick("a", 27.9, -82.7), pick("b", 27.8, -82.6)], null).map((p) => p.distance), [null, null], "no visitor point, no distance on any pin");
ok(pinsWithDistance([pick("a", 27.9, -82.7), pick("b", 27.8, -82.6)], { lat: 27.9, lng: -82.7 })[1].distance, "distance when the point is known");
ok(pinSpeech({ n: 2, name: "X", distance: "4.2 mi" }) === "2. X, 4.2 mi away", "speech line");

// ---- vibes ----
eq(PLANNER_VIBES.length, 6, "six vibes");
for (const v of PLANNER_VIBES) {
  ok(!/[–—]|-/.test(v.label + v.text), "no dashes: " + v.label);
  ok(!/[$0-9]|price|cheap|free/i.test(v.label + v.text), "no prices: " + v.label);
  ok(v.label.length <= 14, "short enough for three across at 390px: " + v.label);
  eq(readAsk(v.text).kind, "picks", "the planner reads it as a request for picks: " + v.text);
  eq(classifySantaMessage(v.text, { today: "2026-12-09" }).kind, "none", "it is not routed to booking or trips: " + v.text);
}
ok(saidWet(PLANNER_VIBES.find((v) => v.id === "rainy").text), "the rainy day sentence is read as wet weather");
eq(new Set(PLANNER_VIBES.map((v) => v.id)).size, 6, "unique ids");
eq(shouldShowVibes({ hasVisitorMessage: false, busy: false }), true, "shown on an empty thread");
eq(shouldShowVibes({ hasVisitorMessage: true, busy: false }), false, "hidden once the visitor spoke");
eq(shouldShowVibes({ hasVisitorMessage: false, busy: true }), false, "hidden while busy");

// ---- wiring ----
const sheet = strip(readFileSync("app/components/WayfindPlannerSheet.js", "utf8"));
ok(/const PlannerPicksMap = lazy\(\(\) => import\("\.\/PlannerPicksMap\.js"\)\)/.test(sheet), "map is lazy, never in the chat chunk");
ok(!/import\s+PlannerPicksMap/.test(sheet), "map is not statically imported");
ok(/<PlannerPicksMap pins=\{pins\} \/>/.test(sheet) && /pins\.length \?/.test(sheet), "map renders only with pins");
ok(sheet.indexOf("<PlannerPicksMap") < sheet.indexOf("<PlannerRecs"), "map sits above the picks");
ok(/visitorPoint\(readStoredCenter\(\), Date\.now\(\)\)/.test(sheet), "distance reads only the stored point");
ok(/<PlannerVibeChips disabled=\{busyNow\} onPick=\{\(text\) => submitPlannerPrompt\(text\)\}/.test(sheet), "vibes use the normal send path");
ok(/shouldShowVibes\(\{ hasVisitorMessage: messages\.some\(\(m\) => threadRole\(m\) === "user"\)/.test(sheet), "vibes hide after the visitor speaks");
const map = strip(readFileSync("app/components/PlannerPicksMap.js", "utf8"));
ok(/setWorkerUrl\("\/maplibre\/maplibre-gl-worker\.mjs"\)/.test(map) && map.includes("https://tiles.openfreemap.org/styles/dark") && !map.includes("openfreemap.org/styles/bright"), "same worker and style as the trip map");
ok(/safeRemoveMap\(map\)/.test(map), "same teardown");
ok(/if \(failed\) return null/.test(map), "quiet failure");
ok(!/geolocation|getCurrentPosition|readGrantedDeviceLocation/.test(map), "the map never asks for location");
ok(/aria-label="Map of the picks"/.test(map) && /<li key=/.test(map), "text alternative");
ok(/duration: 0/.test(map), "no motion");
const chips = strip(readFileSync("app/components/PlannerVibeChips.js", "utf8"));
ok(/styleHtml\(CSS\)/.test(chips), "style goes through styleHtml");
ok(/type="button"/.test(chips) && /repeat\(3,minmax\(0,1fr\)\)/.test(chips) && !/overflow-x|overflow:\s*auto|scroll/.test(chips), "real buttons, three across, no sideways scroll");
const rec = readFileSync("app/components/PlannerRecs.js", "utf8");
ok(!/PlannerPicksMap|PlannerVibe/.test(rec), "PlannerRecs.js is untouched by this lane");

console.log(`test-planner-picks-map: ${count} assertions OK`);
