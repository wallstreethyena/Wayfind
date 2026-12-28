// Exercises the real Santa recommendation, plan button, and itinerary routes
// with synthetic downtown Orlando inventory and all outbound requests blocked.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { commitProposedPlanToTrips, parseClockMinutes } from "../lib/plannerActions.js";
import { travelEstimate } from "../lib/travelEstimate.js";
import { parseAndValidateClaudePlan, revalidateProposedDraft } from "../lib/wayfindPlanner.js";

const repo = fileURLToPath(new URL("..", import.meta.url));
const file = (relative) => path.join(repo, relative);
const date = "2026-12-05";
const frozen = Date.parse("2026-12-04T02:30:00Z"); // Thursday, Dec 3, 9:30 p.m. in Orlando.
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [frozen])); }
  static now() { return frozen; }
};

// These example dates, places, distances, and cost tiers are fixture inputs. No inventory is read from production.
const ask = "affordable dinner then a free activity for kids in Orlando on Saturday December 5, 2026";
const city = { city: "Orlando", state: "FL", timezone: "America/New_York" };
const dinner = {
  ...city, id: "ChIJ_synthetic_anthonys", name: "Anthony’s Thornton Park", address: "100 N Summerlin Ave, Orlando, FL",
  lat: 28.54410, lng: -81.36918, primaryType: "pizza_restaurant", tags: ["pizza_restaurant"],
  priceNum: 1, wfScore: 88, hoursVerifiedAt: "2026-12-03T12:00:00Z", hoursSource: "first_party",
  weekdayDescriptions: ["Saturday: 11:00 AM – 10:00 PM"],
};
const event = { ...city, kind: "event", is_free: true, start_date: date, end_date: date, occurrence_dates: [date], audience: "family" };
const snowfall = {
  ...event, id: "event:synthetic-eola-snowfall", name: "Snowfall in Downtown at Lake Eola House",
  slug: "synthetic-eola-snowfall", venue: "Lake Eola House", address: "E Washington St and N Eola Dr, Orlando, FL",
  lat: 28.54342, lng: -81.37075, category: "holiday", tags: ["family", "Christmas", "kids"],
  start_time: "18:30", end_time: "18:45",
};
const screening = {
  ...event, id: "event:synthetic-eola-grinch", name: "How the Grinch Stole Christmas at Lake Eola",
  slug: "synthetic-eola-grinch", venue: "Lake Eola East Lawn", address: "512 E Washington St, Orlando, FL",
  lat: 28.54406, lng: -81.37136, category: "outdoor movies", tags: ["family", "Christmas", "kids", "movie"],
  start_time: "19:00", end_time: "21:00",
};
const closedEarlier = { ...dinner, weekdayDescriptions: ["Saturday: 8:30 PM – 10:00 PM"] };
const wrongDay = {
  ...screening, id: "event:synthetic-eola-friday", name: "Friday Lake Eola family movie", slug: "synthetic-eola-friday",
  start_date: "2026-12-04", end_date: "2026-12-04", occurrence_dates: ["2026-12-04"],
};
const expensive = { ...dinner, id: "ChIJ_synthetic_expensive", name: "Fixture-only Formal Pizza Room", priceNum: 4, wfScore: 96 };
const paid = {
  ...screening, id: "event:synthetic-paid-family", name: "Fixture-only Paid Family Movie", slug: "synthetic-paid-family",
  is_free: false, ticketed: false, price_min: 32, start_time: "19:15", end_time: "21:15",
};

const outbound = [];
globalThis.fetch = async (request) => {
  const url = new URL(request?.url ?? request);
  if (url.hostname === "api.open-meteo.com") return Response.json({});
  outbound.push(url.hostname);
  throw new Error(`Offline regression blocked outbound fetch to ${url.hostname}`);
};
for (const key of [
  "ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL",
]) delete process.env[key];
process.env.WAYFIND_GATE = "open";

const route = await loadComponent(file("app/api/planner/route.js"), repo, {
  sourceOverrides: new Map([
    [file("lib/openaiKey.js"), 'export const openaiKey = () => "";'],
    [file("lib/grokBuzzCatalog.js"), 'export const buzzCatalogForCity = async () => [];'],
    [file("lib/plannerLocalInventory.js"), 'export const getFirstPartyAtlasPlaces = () => []; export const firstPartyCall = () => null; export const getPublishedChristmasResearchRows = () => [];'],
    [file("lib/plannerLatePlaces.js"), 'export const latePlaces = () => [];'],
    [file("app/api/search/route.js"), 'export async function GET() { return Response.json(globalThis.orlandoPlannerFixture); }'],
    [file("app/api/christmas/browse/route.js"), 'export async function GET() { return Response.json({cards: []}); }'],
  ]),
});
const { default: PlannerRecs } = await loadComponent(file("app/components/PlannerRecs.js"), repo);

let nextIp = 1;
const post = async (body) => {
  const response = await route.POST(new Request("https://wayfind.test/api/planner", {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${nextIp++}` },
    body: JSON.stringify({ voice: "santa", ...body }),
  }));
  return { http: response.status, ...(await response.json()) };
};

function beginPlanFrom(recommendation) {
  let submitted = null;
  const recs = PlannerRecs({ picks: recommendation.picks, planPrompt: recommendation.planPrompt, onPlan: (message) => { submitted = message; } });
  const button = recs?.props.children.find((child) => child?.props?.["data-wf-rec-plan"] === "1");
  assert.equal(button?.props.children, "Turn this into a plan");
  button.props.onClick();
  assert.equal(typeof submitted, "string");
  return submitted;
}

function continueChat(recommendation, message) {
  return post({
    message, outing: recommendation.outing ?? null, recent: [], proposedPlan: null,
    conversationHistory: [{ role: "user", text: ask }, { role: "assistant", text: recommendation.reply }],
  });
}

const checks = [];
function check(name, fn) {
  try { fn(); checks.push({ name, passed: true }); }
  catch (error) { checks.push({ name, passed: false, details: error.message }); }
}
const summarize = (response) => ({
  mode: response.mode, source: response.source, http: response.http, reason: response.fallbackReason ?? response.code,
  reply: response.reply, prompt: response.planPrompt, date: response.context?.planDate, parts: response.parts,
  picks: response.picks?.map(({ id, name, distanceMi, group }) => ({ id, name, distanceMi, group })),
  startDate: response.proposedPlan?.startDate, endDate: response.proposedPlan?.endDate,
  days: response.proposedPlan?.days.map(({ date, stops }) => ({ date, stops: stops.map(({ id, name, price, slotLabel, travelToNext, confidence }) => ({ id, name, price, slotLabel, travelToNext, confidence: confidence?.label })) })),
});

globalThis.orlandoPlannerFixture = { places: [dinner, expensive], cards: [snowfall, screening, wrongDay, paid] };
const recommendations = await post({ message: ask });
check("An affordable dinner and both nearby family activities are found on Dec 5", () => {
  assert.equal(recommendations.mode, "recommend");
  assert.deepEqual(recommendations.parts.map(({ subject }) => subject), ["dinner", "fun"]);
  assert.equal(recommendations.context.planDate, date);
  assert.match(recommendations.reply, /Dec 5/);
  assert.equal(recommendations.picks[0].id, dinner.id);
  const activities = recommendations.picks.filter(({ isFood }) => !isFood);
  for (const target of [snowfall, screening]) {
    const pick = activities.find(({ id }) => id === target.id);
    assert.ok(pick && Number.isFinite(pick.distanceMi) && pick.distanceMi <= 0.2 && pick.group.includes(dinner.name));
  }
  assert.ok(!recommendations.picks.some(({ id }) => id === expensive.id));
  assert.ok(!recommendations.picks.some(({ id }) => id === wrongDay.id));
});
check("The free request excludes an explicitly paid family movie", () => {
  assert.ok(!recommendations.picks.some(({ id }) => id === paid.id), "the $32 movie should not appear in a free activity search");
});

const submitted = beginPlanFrom(recommendations);
check("The actual plan button submits Orlando's Dec 5 date and both steps", () => {
  assert.match(submitted, /^Plan my day 2026-12-05 in Orlando around /);
  assert.match(submitted, /cheap dinner.*then.*family friendly/i);
});
check("The actual plan button retains the free requirement", () => {
  assert.match(submitted, /cheap dinner.*then.*free/i);
});
// Isolate the three-stop sequencing case from unrelated paid or expensive control rows.
globalThis.orlandoPlannerFixture = { places: [dinner], cards: [snowfall, screening, wrongDay] };
const plan = await continueChat(recommendations, submitted);
const mainDay = plan.proposedPlan?.days?.[0];
check("The generated local-day itinerary keeps Dec 5 end to end", () => {
  assert.equal(plan.mode, "propose_trip");
  assert.equal(plan.proposedPlan.city, "Orlando");
  assert.deepEqual([plan.proposedPlan.startDate, plan.proposedPlan.endDate, ...plan.proposedPlan.days.map(({ date }) => date)], [date, date, date]);
});
check("Dinner, the 6:30 snowfall, and the 7 screening fit in that order on foot", () => {
  const stops = mainDay?.stops || [];
  assert.deepEqual(stops.map(({ id }) => id), [dinner.id, snowfall.id, screening.id]);
  assert.deepEqual(stops.slice(1).map(({ slotLabel }) => slotLabel), ["6:30 PM", "7:00 PM"]);
  const [meal, snow, movie] = stops;
  const mealTime = parseClockMinutes(meal.slotLabel);
  assert.ok(mealTime >= 16 * 60 && mealTime + 60 + travelEstimate(meal, snow).minutes <= 18 * 60 + 30);
  assert.equal(meal.travelToNext.mode, "walk");
  assert.equal(snow.travelToNext.mode, "walk");
  assert.ok(travelEstimate(snow, movie).minutes <= 15, "snowfall ends at 6:45, with at most 15 minutes left to walk");
  const catalog = new Map(Object.entries(plan.candidateCatalog));
  const saved = commitProposedPlanToTrips({}, plan.proposedPlan, catalog);
  assert.equal(saved.ok, true, "the close pair can be saved");
  assert.deepEqual(saved.nextTrips[saved.tripKey].items.slice(1).map(({ day, place }) => [day, place.time]), [
    [date, "6:30 PM"], [date, "7:00 PM"],
  ]);
  assert.equal(revalidateProposedDraft(plan.proposedPlan, catalog).ok, true, "the close pair survives draft validation");
  const recurring = {
    ...catalog.get(snowfall.id), startTime: "6:30 PM", endTime: null,
    visitSchedule: { date_hours: { [date]: [["17:30", "17:45"]] } },
  };
  const mockSelection = { days: [{ date, stops: [
    { id: snowfall.id, slotLabel: "5:30 PM" }, { id: screening.id, slotLabel: "7:00 PM" },
  ] }] };
  const mockTiming = { applies: () => true, slots: (c) => [c.id === snowfall.id ? "5:30 PM" : "7:00 PM"] };
  const parsed = { dates: { days: [date] }, destination: { name: "Orlando", state: "FL" } };
  const selected = parseAndValidateClaudePlan(JSON.stringify(mockSelection), parsed, [recurring, catalog.get(screening.id)], { timing: mockTiming });
  assert.equal(selected.ok, true, "a verified dated session is selected before applying the collision rule");
  assert.deepEqual(selected.plan.days[0].stops.map(({ slotLabel }) => slotLabel), ["5:30 PM", "7:00 PM"]);
});

globalThis.orlandoPlannerFixture = { places: [dinner], cards: [screening, wrongDay] };
const screeningOnly = await continueChat(recommendations, submitted);
check("With only one event it remains fixed at the 7 p.m. screening on Dec 5", () => {
  const day = screeningOnly.proposedPlan?.days?.[0];
  assert.equal(day?.date, date);
  assert.equal(day.stops.find(({ id }) => id === screening.id)?.slotLabel, "7:00 PM");
});

// Diagnostic only: the real-world fixture above remains at 7. Move a synthetic
// copy to 7:30 to isolate the scheduler's minimum gap between event start times.
globalThis.orlandoPlannerFixture = { places: [dinner], cards: [snowfall, { ...screening, start_time: "19:30", end_time: "21:30" }] };
const spacedPlan = await continueChat(recommendations, submitted);
check("The scheduler can keep both stops when their synthetic start times are 60 minutes apart", () => {
  const events = spacedPlan.proposedPlan?.days?.[0]?.stops.filter(({ id }) => id.startsWith("event:")) || [];
  assert.deepEqual(events.map(({ id, slotLabel }) => [id, slotLabel]), [[snowfall.id, "6:30 PM"], [screening.id, "7:30 PM"]]);
});

globalThis.orlandoPlannerFixture = { places: [closedEarlier], cards: [screening, wrongDay, { ...paid, start_time: "15:00", end_time: "17:00" }] };
const latePlan = await continueChat(recommendations, submitted);
const shortDinner = { ...dinner, id: "ChIJ_synthetic_short_dinner", name: "Fixture-only Early Bistro", wfScore: 99, weekdayDescriptions: ["Saturday: 5:30 PM – 6:05 PM"] };
globalThis.orlandoPlannerFixture = { places: [shortDinner, dinner], cards: [snowfall, screening] };
const alternativePlan = await continueChat(recommendations, submitted);
check("The late-only 8:30 p.m. dinner is rejected before the fixed screening", () => {
  const stops = latePlan.proposedPlan?.days?.[0]?.stops || [];
  assert.equal(stops.find(({ id }) => id === screening.id)?.slotLabel, "7:00 PM");
  assert.ok(!stops.some(({ id }) => id === dinner.id), "the dinner opens 90 minutes after the screening begins");
  assert.ok(!stops.some(({ id }) => id === paid.id), "the free activity constraint also applies to the generated itinerary");
  const alternativeStops = alternativePlan.proposedPlan?.days?.[0]?.stops || [];
  assert.deepEqual(alternativeStops.map(({ id }) => id), [dinner.id, snowfall.id, screening.id],
    "a higher-ranking restaurant with only a short meal window does not displace a dinner that fits");
});
check("No provider or production fetch was attempted", () => assert.deepEqual(outbound, []));

console.log(JSON.stringify({ ask, recommendations: summarize(recommendations), submitted, plan: summarize(plan), screeningOnly: summarize(screeningOnly), spacedPlan: summarize(spacedPlan), lateDinnerHours: closedEarlier.weekdayDescriptions, latePlan: summarize(latePlan), checks }, null, 2));
function ok(value, message) { assert.ok(value, message); }
ok(checks.length === 10, "All ten Orlando checks ran");
console.log(`test-santa-orlando-planner: ${checks.filter(({ passed }) => passed).length}/${checks.length} checks passed, ${outbound.length} unexpected outbound fetches`);
if (checks.some(({ passed }) => !passed)) process.exitCode = 1;
