#!/usr/bin/env node
// scripts/test-planner-picks-map.mjs: locks the chat's map of picks and vibe buttons (owner 2026-12-09).
// Pure rules are CALLED (lib/plannerPicksMap.js); the vibe sentences are run through the planner's own readers so a
// button can never ask something the planner reads as "other"; wiring is checked on the stripped source.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MIN_PINS, PLANNER_VIBES, pinnablePicks, pinPhotoSrc, visitorPoint, distanceLabel, pinsWithDistance, pinSpeech, shouldShowVibes,
  pinPhotoPlan, hiddenLabelPins, labelBox, PIN_SIZE,
} from "../lib/plannerPicksMap.js";
import { cardPhotoRequest } from "../lib/cardPhotoRequest.js";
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

// ---- pin photo: the card's own resolution (2026-12-11 pins 2 and 3 were empty circles) ----
const heldSrc = "/api/photo?place=ChIJabcdefghij1234567&nospend=1";
const lane = pinPhotoPlan(heldSrc);
eq(lane.kind, "lane", "a Wayfind photo link is resolved through the card's photo lane, never used as a raw image src");
eq(lane.request, cardPhotoRequest(heldSrc), "the lane request is exactly the one the pick card's CardPhoto sends");
ok(/fmt=json/.test(lane.request) && /nospend=1/.test(lane.request), "JSON lane, nospend kept: nothing is bought for a pin");
eq(pinPhotoPlan("https://example.com/a.jpg"), { kind: "direct", src: "https://example.com/a.jpg" }, "an ordinary image URL is direct");
eq(pinPhotoPlan(null), { kind: "none" }, "no photo is a numbered pin");
eq(pinPhotoPlan("  "), { kind: "none" }, "blank is none");
eq(pinPhotoPlan("/api/photo?ref=places/wfadd_x/photos/y").kind, "direct", "a link naming no Google place is not sent to the lane");

// ---- overlap: pins keep their coordinates, only a label may hide ----
const at = (n, x, y, label = "1.0 mi") => ({ n, x, y, label });
eq(hiddenLabelPins([at(1, 50, 50), at(2, 250, 50), at(3, 150, 120)]), [], "well spread pins keep every label");
eq(hiddenLabelPins([at(1, 100, 60), at(2, 120, 66)]), [1], "a label under a neighbouring pin is hidden, the neighbour's own label stays");
eq(hiddenLabelPins([at(1, 100, 60), at(2, 140, 60)]), [2], "two labels that would overlap: the later one hides, the first stays");
eq(hiddenLabelPins([at(1, 100, 60), at(2, 100, 90, "")]), [1], "a label lying on another pin's circle is hidden");
eq(hiddenLabelPins([at(1, 100, 60), at(2, 190, 60)]), [], "labels side by side that do not touch both stay");
eq(hiddenLabelPins([at(2, 140, 60), at(1, 100, 60)]), [2], "input order does not change the result");
eq(hiddenLabelPins([at(1, 100, 60), at(2, 105, 85, "")]), [1], "a pin without a label cannot keep its neighbour's label on top of it");
eq(hiddenLabelPins(null), [], "no points");
eq(hiddenLabelPins([at(1, NaN, 5)]), [], "a bad point is ignored");
ok(labelBox(at(1, 100, 60)).top > 60 + PIN_SIZE / 2 - 1, "the label sits below its pin");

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
ok(/visitorPoint\(currentSpot\(\), Date\.now\(\)\)/.test(sheet), "distance reads the chat\'s one answer to where they are");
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
ok(/pinPhotoPlan\(pin\.photo\)/.test(map) && /fetchCardPhoto\(plan\.request\)/.test(map) && /peekPlacePhoto\(/.test(map), "pin photo goes through the card's photo lane");
ok(/plan\.kind === "direct"/.test(map) && /plan\.kind === "lane"/.test(map), "both photo kinds handled");
ok(!/img\.src = pin\.photo/.test(map), "a pin never paints the raw photo link");
ok(/img\.onerror = \(\) => \{[\s\S]{0,80}?num\.style\.cssText = NUM_BIG/.test(map), "a photo that fails leaves the big number");
ok(/num\.style\.cssText = NUM_BIG;\s*el\.appendChild\(num\)/.test(map), "a pin starts as its big centered number, never an empty circle");
ok(/img\.onload = \(\) => \{[^}]*num\.style\.cssText = NUM_BADGE/.test(map), "the number shrinks to a badge only after the photo loaded");
ok(/hiddenLabelPins\(points\)/.test(map) && /map\.project\(\[q\.lng, q\.lat\]\)/.test(map), "labels are decluttered from the pins' real projected positions");
ok(/style\.display = hide\.includes\(q\.n\) \? "none" : ""/.test(map), "a colliding label is hidden, never a pin moved");
ok(!/setLngLat\([^)]*\+/.test(map) && (map.match(/setLngLat\(\[p\.lng, p\.lat\]\)/g) || []).length === 1, "every pin sits at its true coordinates");
ok(/maxZoom: 16/.test(map) && !/maxZoom: 14/.test(map), "deep max zoom so near pins spread");
ok(/addEventListener\("pointerdown", raise\)/.test(map) && /zIndex = "200"/.test(map), "a tapped pin comes to the front");
ok(/const rest = String\(100 - Math\.min\(pin\.n, 90\)\)/.test(map), "resting order: pin 1 on top");
const rec = readFileSync("app/components/PlannerRecs.js", "utf8");
ok(!/PlannerPicksMap|PlannerVibe/.test(rec), "PlannerRecs.js is untouched by this lane");

console.log(`test-planner-picks-map: ${count} assertions OK`);
