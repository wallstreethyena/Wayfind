#!/usr/bin/env node
// Guard: planned stops fit their time of day and date (owner 2026-12-16).
// A live New Year's Eve plan came back as three coffee shops and an evening
// hike. Both planners (/plan-my-day and the chat planner) must now:
//   1. put at most ONE coffee, bakery or breakfast stop in a day,
//   2. never repeat the same kind of place in a day,
//   3. keep trails, parks, beaches, museums and theme parks in daylight,
//   4. give the evening to dinner, shows, fireworks or lights,
//   5. take a show or fireworks that runs only that date into the evening,
//   6. put stops with a real Wayfind book button first when quality is close,
//   7. clean an OpenAI plan the same way before it reaches a visitor.
import { readFileSync } from "node:fs";
import { normalizeGroundedCandidate, buildDeterministicPlan, parseAndValidateClaudePlan, buildPlannerClaudePrompt } from "../lib/wayfindPlanner.js";
import { parsePlannerRequest } from "../lib/plannerParse.js";
import { stopFitKind, fitsTimeOfDay, clockMinutes, repeatKey, fitSlotLabels, clearMisfitSlots, dedupeDayStops, canJoinDay } from "../lib/planStopFit.js";
import { markBookableCandidates } from "../lib/plannerBookActions.js";
import { parsedFromNotes, validateNotesIntent } from "../lib/planMyDay.js";

let failed = 0;
const ok = (cond, msg) => {
  if (cond) console.log("  ok  " + msg);
  else { failed += 1; console.error("  FAIL " + msg); }
};

const near = (lat, lng, i) => ({ lat: lat + (i % 5) * 0.004, lng: lng + Math.floor(i / 5) * 0.004 });
let n = 0;
const place = (name, primaryType, extra = {}) => {
  const c = normalizeGroundedCandidate({
    id: `ChIJ_fit_${(n += 1)}_${name.replace(/[^A-Za-z0-9]/g, "").slice(0, 20)}`,
    name, primaryType, city: extra.city || "Tampa", rating: extra.rating ?? 4.7, reviews: 900,
    ...near(extra.lat ?? 27.95, extra.lng ?? -82.46, n), ...extra,
  }, "owned");
  c.bookable = Boolean(extra.bookable);
  return c;
};
const event = (name, extra = {}) => {
  const c = normalizeGroundedCandidate({
    id: `event:fit-${(n += 1)}`, itemType: "event", name, city: extra.city || "Tampa",
    ...near(extra.lat ?? 27.95, extra.lng ?? -82.46, n), ...extra,
  }, "owned");
  c.bookable = Boolean(extra.bookable);
  return c;
};

function checkPlan(plan, label, catalog) {
  ok(plan && plan.days && plan.days.length > 0, `${label}: a plan comes back`);
  for (const day of plan.days) {
    const cands = day.stops.map((s) => catalog.get(String(s.id)));
    const coffee = cands.filter((c) => stopFitKind(c) === "coffee").length;
    ok(coffee <= 1, `${label} ${day.date}: at most one coffee stop (got ${coffee})`);
    const keys = cands.map(repeatKey).filter(Boolean);
    ok(new Set(keys).size === keys.length, `${label} ${day.date}: no repeat of the same kind of place (${keys.join(", ")})`);
    for (const s of day.stops) {
      const c = catalog.get(String(s.id));
      const m = clockMinutes(s.slotLabel);
      const realStart = c.itemType === "event" && clockMinutes(c.startTime) != null;
      ok(realStart || fitsTimeOfDay(c, m), `${label} ${day.date}: ${c.name} at ${s.slotLabel} fits its time of day (${stopFitKind(c)})`);
    }
    const minutes = day.stops.map((s) => clockMinutes(s.slotLabel)).filter((m) => m != null);
    ok(minutes.every((m, i) => i === 0 || m >= minutes[i - 1]), `${label} ${day.date}: stops run in time order`);
  }
}

// ── Kinds ───────────────────────────────────────────────────────────────
ok(stopFitKind(place("Buddy Brew Coffee", "coffee_shop")) === "coffee", "a coffee shop is a coffee stop");
ok(stopFitKind(place("Datz Deli Breakfast", "breakfast_restaurant")) === "coffee", "a breakfast spot counts as the morning stop");
ok(stopFitKind(place("Hillsborough River State Park", "state_park")) === "day", "a state park is a daylight stop");
ok(stopFitKind(place("Upper Tampa Bay Trail", null, { type: "Hiking trail" })) === "day", "a hiking trail is a daylight stop");
ok(stopFitKind(place("Bern's Steak House", "steak_house")) === "meal", "a steak house is a meal");
ok(stopFitKind(place("Cafe Ponte", "restaurant")) === "meal" && stopFitKind(place("Cafe Ponte", null, { type: "Coffee" })) === "coffee", "a restaurant called Cafe stays a meal; a cafe without a restaurant type is coffee");
ok(stopFitKind(event("New Year's Eve Fireworks", { start_time: "9:00 PM" })) === "night", "an evening event is a night stop");
ok(stopFitKind(place("Straz Center", "performing_arts_theater")) === "night", "a theater is a night stop");
ok(!fitsTimeOfDay(place("Lettuce Lake Park", "park"), 19 * 60 + 30), "a park at 7:30 PM does not fit");
ok(!fitsTimeOfDay(place("Kahwa Coffee", "coffee_shop"), 15 * 60), "coffee at 3 PM does not fit");
ok(fitsTimeOfDay(place("Columbia Restaurant", "restaurant"), 18 * 60 + 30) && fitsTimeOfDay(place("Ulele", "restaurant"), 12 * 60 + 30), "a restaurant fits lunch and dinner");
const twoCoffees = [place("Coffee One", "coffee_shop")];
ok(!canJoinDay(place("Coffee Two", "cafe"), twoCoffees), "a second coffee stop cannot join a day");
ok(!canJoinDay(place("Lake Park", "park"), [place("SeaWorld Orlando", "amusement_park")]), "a theme park day takes no second daytime outing");
ok(canJoinDay(place("Dinner Spot", "restaurant"), [place("SeaWorld Orlando", "amusement_park")]), "a theme park day still gets dinner");
ok(!canJoinDay(place("Venture Outdoors", "hiking_area"), [event("Universal Orlando Holidays")]), "a theme park's holiday event day takes no hike (live Dec 17)");
ok(!canJoinDay(event("SeaWorld Orlando Christmas Celebration"), [place("Lake Trail", "hiking_area")]), "a hike day takes no theme park event");
ok(!canJoinDay(place("St. James Catholic Cathedral", "church"), [event("Universal Orlando Holidays")]), "a theme park day takes no flexible outing either (cathedral after Universal, live Dec 17)");
ok(!canJoinDay(event("Universal Orlando Holidays"), [place("St. James Catholic Cathedral", "church")]), "a day with an outing takes no theme park");
ok(canJoinDay(place("XO Coffee Shop", "coffee_shop"), [event("SeaWorld Orlando Christmas Celebration")]), "a theme park day can still start with coffee");

ok(stopFitKind(event("Do The Ugly Sweater Pub Crawl Sarasota")) === "night", "a pub crawl is an evening stop, not a 2 PM feature (live Dec 17)");

// ── A weekend with two named dates is two days (live Dec 17) ───────────
{
  const days = (notes, intent = {}) => parsedFromNotes(notes, validateNotesIntent(intent, "2026-12-17"), "2026-12-17").parsed.dates.days;
  ok(days("Sarasota weekend, Saturday Dec 19 and Sunday Dec 20").join() === "2026-12-19,2026-12-20", "a Saturday weekend runs through Sunday");
  ok(days("Sarasota Dec 19 and Dec 20", { days: 2 }).join() === "2026-12-19,2026-12-20", "the model's day count wins when the notes name two dates");
  ok(days("Tampa Saturday Dec 19").length === 1, "one named date stays one day");
}

// ── Slotting by kind, not by list position ─────────────────────────────
{
  const hike = place("Flatwoods Park Trail", "hiking_area");
  const dinner = place("Rooster and the Till", "restaurant");
  const coffee = place("Felicitous Coffee", "coffee_shop");
  const labels = fitSlotLabels([{ place: dinner }, { place: hike }, { place: coffee }]);
  const [d, h, c] = labels.map(clockMinutes);
  ok(c < h && h < d, `slots follow the kind: coffee ${labels[2]}, hike ${labels[1]}, dinner ${labels[0]}`);
  ok(h <= 16 * 60 && d >= 17 * 60, "the hike lands in daylight and dinner at dinner time");
}

// ── Tampa New Year's Eve: the reported failure ─────────────────────────
{
  const coffees = ["Buddy Brew Coffee", "Kahwa Coffee", "Felicitous Coffee", "Oxford Exchange Cafe", "Blind Tiger Cafe"]
    .map((name) => place(name, "coffee_shop", { rating: 4.9, wfScore: 96 }));
  const pool = [
    ...coffees,
    place("Hillsborough River State Park", "state_park", { rating: 4.8, wfScore: 94 }),
    place("Lettuce Lake Park", "park", { rating: 4.8, wfScore: 93 }),
    place("Florida Aquarium", "aquarium", { rating: 4.6, wfScore: 88, bookable: true }),
    place("Columbia Restaurant", "restaurant", { rating: 4.6, wfScore: 88 }),
    place("Bern's Steak House", "steak_house", { rating: 4.7, wfScore: 90 }),
    event("Tampa Riverwalk New Year's Eve Fireworks", { start_date: "2026-12-31", end_date: "2026-12-31", start_time: "9:00 PM", bookable: true }),
  ];
  const catalog = new Map(pool.map((c) => [String(c.id), c]));
  const parsed = parsePlannerRequest("New Year's Eve in Tampa, Dec 31", { todayYmd: "2026-12-16" });
  const plan = buildDeterministicPlan(parsed, pool);
  checkPlan(plan, "Tampa NYE", catalog);
  const names = plan.days.flatMap((d) => d.stops.map((s) => s.name));
  ok(names.includes("Tampa Riverwalk New Year's Eve Fireworks"), `Tampa NYE: the fireworks that run only that night are in the plan (${names.join(" | ")})`);
  ok(names.some((name) => /Columbia|Bern/.test(name)), "Tampa NYE: dinner is a real restaurant, not a coffee shop");
}

// ── Orlando with kids, Dec 29 to 31 ─────────────────────────────────────
{
  const at = { city: "Orlando", lat: 28.47, lng: -81.46 };
  const pool = [
    ...["Foxtail Coffee", "Lineage Coffee Roasting", "Credo Coffee", "Downtown Credo Cafe"].map((name) => place(name, "coffee_shop", { ...at, rating: 4.9, wfScore: 95 })),
    place("SeaWorld Orlando", "amusement_park", { ...at, rating: 4.5, wfScore: 86, bookable: true }),
    place("Gatorland", "zoo", { ...at, rating: 4.6, wfScore: 87, bookable: true }),
    place("Orlando Science Center", "museum", { ...at, rating: 4.6, wfScore: 86 }),
    place("Wekiwa Springs State Park", "state_park", { ...at, rating: 4.8, wfScore: 92 }),
    place("Shingle Creek Regional Park Trail", "hiking_area", { ...at, rating: 4.7, wfScore: 91 }),
    place("Bubba Gump Shrimp Co.", "seafood_restaurant", { ...at, rating: 4.4, wfScore: 82 }),
    place("Toothsome Chocolate Emporium", "restaurant", { ...at, rating: 4.5, wfScore: 84 }),
    place("Yellow Dog Eats", "american_restaurant", { ...at, rating: 4.6, wfScore: 85 }),
    place("Ravello Italian Kitchen", "italian_restaurant", { ...at, rating: 4.6, wfScore: 85 }),
    place("Zaza Cuban Comfort Food", "cuban_restaurant", { ...at, rating: 4.8, wfScore: 93 }),
    place("Zaza Cuban Comfort Food", "cuban_restaurant", { ...at, lat: 28.6, rating: 4.8, wfScore: 93 }),
    event("Magic of Lights Orlando", { ...at, start_date: "2026-11-20", end_date: "2027-01-04", start_time: "6:00 PM", bookable: true }),
  ];
  const catalog = new Map(pool.map((c) => [String(c.id), c]));
  const parsed = parsePlannerRequest("3 days in Orlando with kids, Dec 29 to Dec 31", { todayYmd: "2026-12-16" });
  const plan = buildDeterministicPlan(parsed, pool);
  checkPlan(plan, "Orlando kids", catalog);
  const coffees = plan.days.flatMap((d) => d.stops).filter((s) => stopFitKind(catalog.get(String(s.id))) === "coffee").length;
  ok(coffees <= plan.days.length, `Orlando kids: at most one coffee stop per day across the trip (got ${coffees} in ${plan.days.length} days)`);
  const ids = new Set(plan.days.flatMap((d) => d.stops.map((s) => String(s.id))));
  const bookableUsed = pool.filter((c) => c.bookable && ids.has(String(c.id))).length;
  ok(bookableUsed >= 2, `Orlando kids: bookable stops come first (${bookableUsed} of 4 used)`);
  ok(plan.days.every((d) => d.stops.some((s) => stopFitKind(catalog.get(String(s.id))) === "meal" && clockMinutes(s.slotLabel) >= 17 * 60)),
    "Orlando kids: every day ends with dinner at dinner time");
  const allNames = plan.days.flatMap((d) => d.stops.map((s) => s.name));
  ok(new Set(allNames).size === allNames.length, `Orlando kids: no place name twice on the trip, even a chain's other branch (${allNames.join(" | ")})`);
}

// ── Sarasota weekend: bookable wins a close call ───────────────────────
{
  const at = { city: "Sarasota", lat: 27.34, lng: -82.54 };
  const plain = place("Sarasota Jungle Walk", "tourist_attraction", { ...at, rating: 4.6, wfScore: 88 });
  const bookable = place("Sarasota Bay Boat Tour", "tourist_attraction", { ...at, rating: 4.6, wfScore: 86, bookable: true });
  const pool = [plain, bookable,
    place("Siesta Key Beach", "beach", { ...at, rating: 4.9, wfScore: 97 }),
    place("Selby Gardens", "botanical_garden", { ...at, rating: 4.7, wfScore: 90 }),
    place("Pastry Art Bakery", "bakery", { ...at, rating: 4.8, wfScore: 92 }),
    place("Station 400", "breakfast_restaurant", { ...at, rating: 4.7, wfScore: 91 }),
    place("Owen's Fish Camp", "seafood_restaurant", { ...at, rating: 4.6, wfScore: 89 }),
    place("Indigenous", "restaurant", { ...at, rating: 4.7, wfScore: 90 }),
    place("Van Wezel Performing Arts Hall", "performing_arts_theater", { ...at, rating: 4.7, wfScore: 90, bookable: true })];
  const catalog = new Map(pool.map((c) => [String(c.id), c]));
  const parsed = parsePlannerRequest("Sarasota weekend, Dec 19 to Dec 20", { todayYmd: "2026-12-16" });
  const plan = buildDeterministicPlan(parsed, pool);
  checkPlan(plan, "Sarasota weekend", catalog);
  const ids = plan.days.flatMap((d) => d.stops.map((s) => String(s.id)));
  ok(ids.indexOf(String(bookable.id)) >= 0 && (ids.indexOf(String(plain.id)) < 0 || ids.indexOf(String(bookable.id)) < ids.indexOf(String(plain.id))),
    "Sarasota weekend: the bookable boat tour is chosen ahead of a slightly higher plain attraction");
}

// ── An OpenAI plan is cleaned the same way ─────────────────────────────
{
  const pool = [
    place("Buddy Brew Coffee", "coffee_shop"), place("Kahwa Coffee", "coffee_shop"), place("Felicitous Coffee", "coffee_shop"),
    place("Flatwoods Park Trail", "hiking_area"), place("Columbia Restaurant", "restaurant"),
  ];
  const catalog = new Map(pool.map((c) => [String(c.id), c]));
  const parsed = parsePlannerRequest("New Year's Eve in Tampa, Dec 31", { todayYmd: "2026-12-16" });
  const model = JSON.stringify({ title: "NYE", reply: "Here you go", days: [{ date: "2026-12-31", stops: [
    { id: pool[0].id, slotLabel: "9:00 AM" }, { id: pool[1].id, slotLabel: "12:00 PM" }, { id: pool[2].id, slotLabel: "3:00 PM" },
    { id: pool[3].id, slotLabel: "7:30 PM" }, { id: pool[4].id, slotLabel: "6:00 PM" }] }] });
  const out = parseAndValidateClaudePlan(model, parsed, pool);
  ok(out.ok, "the model plan still validates");
  if (out.ok) {
    checkPlan(out.plan, "OpenAI NYE", catalog);
    const hike = out.plan.days[0].stops.find((s) => s.name === "Flatwoods Park Trail");
    ok(hike && clockMinutes(hike.slotLabel) < 17 * 60, `the model's 7:30 PM hike moves into daylight (${hike && hike.slotLabel})`);
    const coffee = out.plan.days[0].stops.find((s) => stopFitKind(catalog.get(String(s.id))) === "coffee");
    ok(coffee && coffee.name === "Buddy Brew Coffee" && coffee.slotLabel === "9:00 AM", "the model's own morning coffee is the one kept");
    ok(out.plan.confidenceSummary.totalStops === out.plan.days[0].stops.length, "the stop count matches the cleaned plan");
  }
  const cleared = clearMisfitSlots([{ id: pool[3].id, slotLabel: "8:00 PM" }], catalog);
  ok(cleared[0].slotLabel === null, "a misfit model time is cleared for the slotter");
  ok(dedupeDayStops(pool.slice(0, 3).map((c) => ({ id: c.id })), catalog).length === 1, "a model day of three coffee shops keeps one");
  const prompt = buildPlannerClaudePrompt(parsed, pool);
  const text = JSON.stringify(prompt);
  ok(/At most ONE morning/.test(text) && /\\"fits\\":\\"daytime\\"|"fits":"daytime"/.test(text), "the OpenAI prompt carries the fit rules and each candidate's fit");
}

// ── markBookableCandidates uses the real tracked button rules ──────────
{
  const tracked = event("Straz Nutcracker", { ticketUrl: "/api/commerce/go?provider=ticketmaster&offer=1&surface=x" });
  const untracked = event("Free Park Concert", { ticketUrl: "https://example.com/tickets" });
  const viatorPlace = place("Dolphin Tour Dock", "tourist_attraction");
  const plainPlace = place("Quiet Park", "park");
  const products = await markBookableCandidates([tracked, untracked, viatorPlace, plainPlace], { surface: "plan_my_day" }, {
    fetchPlaceProducts: async (ids) => (ids.includes(String(viatorPlace.id)) ? { [String(viatorPlace.id)]: { provider: "viator", url: "https://www.viator.com/tours/Tampa/Dolphin/d666-12345P1" } } : {}),
  });
  ok(tracked.bookable === true && untracked.bookable === false, "an event is bookable only with a tracked ticket button");
  ok(viatorPlace.bookable === true && plainPlace.bookable === false, "a place is bookable only with a verified product");
  ok(Object.keys(products).length === 1, "the products read come back for reuse");
  const broken = [place("Any Place", "park")];
  await markBookableCandidates(broken, { surface: "plan_my_day" }, { fetchPlaceProducts: async () => { throw new Error("down"); } });
  ok(broken[0].bookable === false, "a failed product read leaves plans working");
}

// ── Both planners are wired ────────────────────────────────────────────
{
  const server = readFileSync(new URL("../lib/itineraryBuilderServer.js", import.meta.url), "utf8");
  const route = readFileSync(new URL("../app/api/planner/route.js", import.meta.url), "utf8");
  const planner = readFileSync(new URL("../lib/wayfindPlanner.js", import.meta.url), "utf8");
  ok(/markBookableCandidates\(pool/.test(server), "/plan-my-day marks bookable candidates before planning");
  ok(/await markBookableCandidates\(candidates/.test(route), "the chat planner marks bookable candidates before planning");
  ok(/canJoinDay\(c, dayCands\(\)\)/.test(planner) && /fitSlotLabels\(/.test(planner), "the deterministic planner applies the day rules and fit slots");
  ok(/clearMisfitSlots\(/.test(planner) && /dedupeDayStops\(day\.stops, catalogMap\)/.test(planner), "the OpenAI plan is cleaned before it is shown");
}

if (failed) {
  console.error(`test-plan-stop-fit: FAILED (${failed})`);
  process.exit(1);
}
console.log("test-plan-stop-fit: PASS");

// Public Plan My Day bounds must stay covered by the existing release guard.
await import('./test-plan-day-requested-time.mjs');
