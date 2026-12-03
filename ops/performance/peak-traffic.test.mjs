import { strict as assert } from "node:assert";
import { test } from "node:test";
import { productionPeakProfile } from "./peak-traffic.mjs";

function productionExport() {
  const empty = { requests: 0, origin: 0 };
  const oneMinute = 60000;
  const start = Date.parse("2026-11-03T05:00:00Z");
  const minutes = Array.from({ length: 28 * 24 * 60 }, (_, i) => ({
    at: new Date(start + i * oneMinute).toISOString(),
    routes: { landing: empty, rails: empty, search: empty, detail: empty, map: empty, write: empty, redirect: empty, other: empty },
  }));
  for (let i = 10; i < 15; i += 1) {
    minutes[i].routes.landing = { requests: 80, origin: 5 };
    minutes[i].routes.rails = { requests: 70, origin: 25 };
  }
  minutes[50].routes.landing = { requests: 400, origin: 120 };
  return { environment: "production", minutes };
}

test("uses the highest complete five-minute window with its actual route and origin mix", () => {
  const profile = productionPeakProfile(productionExport());
  assert.equal(profile.peakWindow.start, "2026-11-03T05:10:00.000Z");
  assert.equal(profile.peakWindow.endExclusive, "2026-11-03T05:15:00.000Z");
  assert.equal(profile.coverage.endExclusive, "2026-12-01T05:00:00.000Z");
  assert.equal(profile.peakWindow.measuredRps, 2.5);
  assert.equal(profile.peakWindow.originRps, 0.5);
  assert.equal(profile.largestMinuteRequests, 400);
  assert.deepEqual(profile.peakWindow.byRoute.rails, { requests: 350, origin: 125 });
  assert.deepEqual(profile.scenarios.map(({ requestsPerMinute }) => requestsPerMinute), [150, 300, 600, 150]);
});

test("uses a higher approved forecast without rewriting the historical measurement", () => {
  const profile = productionPeakProfile({ ...productionExport(), campaignForecastRps: 3.25 });
  assert.equal(profile.peakWindow.measuredRps, 2.5);
  assert.equal(profile.plannedRps, 3.25);
  assert.equal(profile.scenarios[2].requestsPerMinute, 780);
});

test("rejects missing buckets and impossible origin counts", () => {
  const incomplete = productionExport();
  incomplete.minutes[12].at = incomplete.minutes[13].at;
  assert.throws(() => productionPeakProfile(incomplete), /Missing, duplicate or out-of-order minute/);
  const bad = productionExport();
  bad.minutes[1].routes.rails = { requests: 6, origin: 7 };
  assert.throws(() => productionPeakProfile(bad), /Invalid request or origin counts for rails/);
  assert.throws(() => productionPeakProfile({ ...bad, environment: "preview" }), /production CDN request export/);
});

test("rejects a missing route and an empty trace", () => {
  const incomplete = productionExport();
  delete incomplete.minutes[20].routes.redirect;
  assert.throws(() => productionPeakProfile(incomplete), /Expected every route family/);
  const empty = productionExport();
  for (const minute of empty.minutes) {
    minute.routes.landing = { requests: 0, origin: 0 };
    minute.routes.rails = { requests: 0, origin: 0 };
  }
  assert.throws(() => productionPeakProfile(empty), /No valid nonzero measured peak/);
});
