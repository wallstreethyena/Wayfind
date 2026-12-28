#!/usr/bin/env node
// scripts/test-visitor-location.mjs — one visitor location order, and a
// labeled Tampa Bay default so a link with no pin is not an empty page.
//
// Order: explicit link, saved center, browser fix, Florida IP, Tampa Bay.
// The point is the visitor's origin. It is not written onto a place's town.
// Analytics get the area name only.
//
// Hermetic: storage, geolocation, and fetch are injected. No network.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COVERED_CITIES } from "../lib/landingCities.js";
import {
  TAMPA_BAY_DEFAULT,
  VISITOR_DEFAULT_NOTICE,
  analyticsArea,
  linkPointFromSearch,
  requestDevicePoint,
  resolveVisitorLocation,
  resolveVisitorLocationAsync,
  visitorAreaLabel,
} from "../lib/visitorLocation.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1; };

const TAMPA = COVERED_CITIES.tampa;
const ORLANDO = COVERED_CITIES.orlando;
eq([TAMPA_BAY_DEFAULT.lat, TAMPA_BAY_DEFAULT.lng, TAMPA_BAY_DEFAULT.loc, TAMPA_BAY_DEFAULT.source],
  [TAMPA.lat, TAMPA.lng, "Tampa Bay", "default"], "the default is the covered Tampa point, labeled Tampa Bay");
ok(TAMPA_BAY_DEFAULT.approximate === true, "the default is marked approximate");
ok(!/near you/i.test(VISITOR_DEFAULT_NOTICE) && /Tampa Bay/.test(VISITOR_DEFAULT_NOTICE),
  "the default notice names Tampa Bay and does not say near you");

eq(linkPointFromSearch("lat=28.5384&lng=-81.3789&city=Orlando"),
  { lat: 28.5384, lng: -81.3789, loc: "Orlando", source: "url" }, "link coordinates win and keep the city param");
eq(linkPointFromSearch({ city: "Orlando" }).lat, ORLANDO.lat, "a named city param uses that city's known origin");
eq(linkPointFromSearch("near=Sarasota").loc, "Sarasota", "near= is an explicit link param");
eq(linkPointFromSearch(""), null, "an empty link is not a point");
eq(linkPointFromSearch("lat=0&lng=0"), null, "null island is not a visitor location");
eq(linkPointFromSearch("lat=&lng="), null, "blank coordinates are not zero");
eq(linkPointFromSearch("city=Not%20A%20Real%20Town"), null, "an unknown city name does not invent coordinates");

const link = { lat: 28.5, lng: -81.4, loc: "Orlando, FL" };
const stored = { lat: 27.95, lng: -82.46, loc: "Tampa, FL" };
const device = { lat: 27.77, lng: -82.64, loc: "" };
const ip = { lat: 27.86, lng: -82.33, loc: "Riverview, FL", source: "ip" };

eq(resolveVisitorLocation({ link, stored, device, ip }).source, "url", "a link beats a saved center, the browser, and IP");
eq(resolveVisitorLocation({ link, stored, device, ip }).lat, 28.5, "the link coordinates are the ones that rank");
eq(resolveVisitorLocation({ stored, device, ip }).source, "stored", "a saved center beats the browser and IP");
eq(resolveVisitorLocation({ device, ip }).source, "device", "a browser fix beats IP");
eq(resolveVisitorLocation({ ip }).source, "ip", "a Florida IP point beats the default");
eq(resolveVisitorLocation({ ip: { lat: "nope", lng: 1 } }).source, "default", "a bad IP point falls through to Tampa Bay");
const fallback = resolveVisitorLocation({});
eq(fallback, TAMPA_BAY_DEFAULT, "nothing known is the labeled Tampa Bay default");
eq(visitorAreaLabel(fallback), "Tampa Bay", "the default heading is Tampa Bay, not a detected town");
eq(visitorAreaLabel({ lat: ip.lat, lng: ip.lng, loc: ip.loc, source: "ip" }), "Riverview", "a named IP city keeps its own name");
ok(visitorAreaLabel({ lat: device.lat, lng: device.lng, loc: "", source: "device" }).length > 0,
  "a browser fix with no label uses the nearest covered market name");

const place = { name: "Vizcaya", city: "Miami", lat: 25.7617, lng: -80.1918 };
const before = JSON.stringify(place);
resolveVisitorLocation({ device: { lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL" } });
eq(JSON.stringify(place), before, "resolving the visitor does not rewrite a place's town");
eq(Object.keys(analyticsArea({ lat: 27.123456, lng: -82.987654, loc: "", source: "device" })), ["area"],
  "analytics carry the area name only");
ok(!JSON.stringify(analyticsArea(device)).includes("27.77"), "analytics do not include the device coordinate");

let calls = 0;
const prompting = {
  getCurrentPosition() { calls += 1; },
};
eq(await requestDevicePoint({
  geolocation: prompting,
  permissions: { query: async () => ({ state: "prompt" }) },
  ask: "granted",
  timeoutMs: 200,
}), null, "a page does not prompt when location permission is still a prompt");
eq(calls, 0, "getCurrentPosition is not called for a prompt permission");

const granted = await requestDevicePoint({
  geolocation: { getCurrentPosition(ok) { ok({ coords: { latitude: 26.12, longitude: -80.14 } }); } },
  permissions: { query: async () => ({ state: "granted" }) },
  ask: "granted",
  timeoutMs: 500,
});
eq(granted, { lat: 26.12, lng: -80.14, loc: "" }, "an already granted permission supplies the browser rung");

let fetched = 0;
const ipReply = async (url) => {
  fetched += 1;
  assert.equal(url, "/api/geo");
  return { ok: true, json: async () => ({ ok: true, lat: 27.86, lng: -82.33, name: "Riverview, FL" }) };
};
eq((await resolveVisitorLocationAsync({ fetchImpl: ipReply })).source, "ip", "the async resolver uses /api/geo when nothing earlier exists");
eq(fetched, 1, "IP is requested once");
fetched = 0;
eq((await resolveVisitorLocationAsync({ link, fetchImpl: async () => { fetched += 1; throw new Error("should not fetch"); } })).source, "url",
  "a link does not ask /api/geo");
eq(fetched, 0, "the IP fetch was skipped");
eq((await resolveVisitorLocationAsync({ fetchImpl: async () => { throw new Error("offline"); } })).source, "default",
  "a failed IP lookup still returns Tampa Bay");

const code = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const wired = [
  ["app/components/IntentPageClient.js", /useVisitorLocation\(/],
  ["app/summer-picks/client.js", /resolveVisitorLocationAsync\(/],
  ["app/components/DateNightIntentPage.js", /resolveVisitorLocation\(\{\}\)/],
  // /tonight intentionally refuses the guessed Tampa Bay default and resolves
  // through lib/tonightLocation.js + IntentLocationChooser.
  ["app/components/NightOutIntentPage.js", /resolveTonightLocation\(/],
  ["app/components/FamilyDayPage.js", /resolveVisitorLocation\(\{\}\)/],
  ["app/components/OneMoveSheet.js", /resolveVisitorLocationAsync\(/],
  ["app/components/SummerIntentRails.js", /TAMPA_BAY_DEFAULT/],
  ["app/group-plans/GroupPlanClient.js", /resolveVisitorLocation\(/],
  ["app/trips/[id]/LiveTripClient.js", /resolveVisitorLocationAsync\(/],
  ["app/components/VisitorAreaNotice.js", /data-visitor-area="default"/],
];
for (const [path, pattern] of wired) {
  ok(pattern.test(code(path)), `${path} uses the shared visitor location`);
}
ok(/analyticsArea\(loc\)/.test(code("app/components/IntentPageClient.js")) && !/geo_cell:/.test(code("app/components/IntentPageClient.js")),
  "intent pages no longer send a coordinate cell to analytics");
ok(!/Open Summer Picks from the Wayfind homepage/.test(code("app/summer-picks/client.js")),
  "summer picks no longer dead-end when the link has no pin");

console.log(`test-visitor-location: OK — ${n} assertions (order, default, privacy, device permission, ${wired.length} surfaces)`);
