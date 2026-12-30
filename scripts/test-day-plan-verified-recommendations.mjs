import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { prepareDayRecommendations } from "../lib/dayPlanVerifiedRecommendations.mjs";

const now = Date.parse("2026-12-17T17:40:00Z");
const date = "2026-12-19";
const context = { dates: [date], now };
function base(id, overrides = {}) {
  return { id, href: "/florida-events/" + id, name: id, date, verifiedAt: now - 60_000, expiresAt: now + 60_000, ...overrides };
}
function extra(id, overrides = {}) {
  return base(id, { reason: "seasonal_context", observedAt: now - 120_000, ...overrides });
}
const format = payload => prepareDayRecommendations(payload, context);

test("the verified primary remains first, distinct extra picks preserve their server order with no fixed count", () => {
  const result = format({ bestMatch: base("utc"), nearby: [extra("utc"), extra("alt-utc", { href: "/florida-events/utc" }), ...["a", "b", "c", "d", "e", "f"].map(id => extra(id))] });
  assert.equal(result.bestMatch.name, "utc");
  assert.deepEqual(result.nearby.map(x => x.name), ["a", "b", "c", "d", "e", "f"]);
});
test("the product does not invent parity between seasonal coverage and recent demand", () => {
  const result = format({ nearby: [extra("1"), extra("2", { reason: "local_coverage" }), extra("3", { reason: "search_interest" }), extra("4", { reason: "local_demand" }), extra("5", { reason: "trending_now" }), extra("6", { reason: "constructor" })] });
  assert.deepEqual(result.nearby.map(x => x.reason), ["Local seasonal pick", "Featured in local coverage", "Search interest is rising", "Getting more attention on Wayfind"]);
});
test("no unlabeled exception is eligible for nearby display, and no exception is a primary fit", () => {
  const result = format({ bestMatch: base("late", { deviations: ["outside_time"] }),
    nearby: [extra("early", { deviations: ["over_budget", "over_budget", "outside_time"] }), extra("unknown", { deviations: ["price_unknown", "availability_unknown"] }), extra("unsupported", { deviations: ["bad_weather"] })] });
  assert.equal(result.bestMatch, null);
  assert.deepEqual(result.nearby.map(x => x.deviations), [["Over your budget", "Outside your requested time"], ["Price not confirmed", "Availability not confirmed"]]);
});
test("absence, unsupported listing scope, future timestamps, and stale evidence never create cards", () => {
  assert.deepEqual(format(undefined), { bestMatch: null, noVerifiedMatch: false, nearby: [], nextExpiry: null });
  const result = format({ bestMatch: base("stale", { expiresAt: now }), nearby: [
    extra("wrong-date", { date: "2026-12-20" }),
    extra("stale", { expiresAt: now - 1 }),
    extra("bad-evidence", { observedAt: now + 1 }),
    extra("stale-unverifiable", { verifiedAt: undefined }),
    extra("bad-verification", { verifiedAt: now + 1 }),
    extra("valid", { expiresAt: now + 1 }),
  ] });
  assert.equal(result.bestMatch, null);
  assert.deepEqual(result.nearby.map(x => x.id), ["valid"]);
  assert.equal(result.nextExpiry, now + 1);
});
test("only a server verdict reports no verified match", () => {
  const result = format({ noVerifiedMatch: true, bestMatch: base("contradiction"), nearby: [extra("nearby")] });
  assert.equal(result.noVerifiedMatch, true);
  assert.equal(result.bestMatch, null);
  assert.deepEqual(result.nearby.map(x => x.id), ["nearby"]);
  assert.equal(format({ noVerifiedMatch: "true" }).noVerifiedMatch, false);
});
test("public cards never leak diagnostic fields, external destinations or path traversal", () => {
  const result = format({ nearby: [
    extra("x", { href: "https://outside.com/plans" }), extra("y", { href: "/p/%2e%2e" }),
    extra("z", { href: "/florida-events/unsafe%2fsubpath" }), extra("a", { href: "/places/normal" , rawFeed: "private diagnostic" }),
  ] });
  assert.deepEqual(result.nearby.map(x => x.id), ["a"]);
  assert.equal(Object.hasOwn(result.nearby[0], "rawFeed"), false);
});
test("the actual planner uses returned recommendations separately from saved itinerary and renders them ahead of the itinerary", () => {
  const source = readFileSync(new URL("../app/plan-my-day/ItineraryBuilder.js", import.meta.url), "utf8");
  const cards = readFileSync(new URL("../app/plan-my-day/VerifiedRecommendations.js", import.meta.url), "utf8");
  assert.match(source, /setRecommendations\(d\.recommendationCards \|\| null\)/);
  assert.match(source, /writeStore\(state\)/);
  assert.doesNotMatch(source, /setState\(\{[^}\n]*recommendationCards/);
  assert.ok(source.indexOf("<VerifiedRecommendations") > 0);
  assert.ok(source.indexOf("<VerifiedRecommendations") < source.indexOf("<PlanTripBook"));
  assert.ok(cards.indexOf(">Best match</h3>") > 0);
  assert.ok(cards.indexOf(">Best match</h3>") < cards.indexOf(">Also worth a look nearby</h3>"));
});
