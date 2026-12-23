#!/usr/bin/env node
// scripts/test-santa-multi-part.mjs — Santa answers a many-part ask in one go (owner 2026-12-01: "this needs to be a
// real AI able to solve complex requests and leverage all of Wayfind data").
//
//   1. splitAsk() finds the parts; each keeps its own words (cheap stays with dinner), the city, time and weather are
//      shared; "cheap and quick" or "kid friendly and free" stay one ask
//   2. "it's raining" from the visitor counts even when the reading is dry
//   3. the REAL /api/planner route (network stubbed, zero spend) answers Gabe's own example with one step per part,
//      every later step near the first step's top pick, and Gabe's quick bite ask with close, quick, open places
//   4. the picks card titles each step once
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { splitAsk, saidWet } from "../lib/plannerAsk.js";
import { recommendPartsReply, partNoun } from "../lib/plannerRecommend.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(REPO, p), "utf8");
let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// ---- 1. the parts ----------------------------------------------------------------------------------------
const EXAMPLE = "cheap dinner then something fun for kids tonight near Lakewood Ranch, it's raining";
eq(splitAsk(EXAMPLE), [
  { text: "cheap dinner", subject: "dinner" },
  { text: "something fun for kids tonight near Lakewood Ranch, it's raining", subject: "fun" },
], "dinner, then fun: the tail stays with the part it follows");
eq(splitAsk("dinner and drinks in St Pete")?.map((p) => p.subject), ["dinner", "bars"], "dinner and drinks is two parts");
eq(splitAsk("brunch then the beach then dinner in Sarasota")?.map((p) => p.subject), ["brunch", "beach", "dinner"], "three parts");
eq(splitAsk("lunch, then a museum in Tampa")?.map((p) => p.subject), ["lunch", "museums"], "a comma then is a join");
for (const one of ["Sarasota 2 days, beaches and food", "a weekend in Tampa, dinner then drinks", "coffee near me", "cheap and quick food near me", "kid friendly and free things to do", "Something to eat mear by that is quick bite", "dinner for 4 at 7", "plan my Saturday"]) {
  eq(splitAsk(one), null, `"${one}" is one ask`);
}
eq(splitAsk("dinner then more dinner"), null, "the same subject twice is not two steps");
eq(splitAsk("coffee then brunch then lunch then dinner"), null, "more than three parts is not a quick answer");

// ---- 2. the weather they report ------------------------------------------------------------------------
ok(saidWet(EXAMPLE), "it's raining is wet");
ok(saidWet("a rainy day idea in Tampa"), "a rainy day is wet");
ok(!saidWet("Rainforest Cafe near me"), "a name with rain in it is not weather");

// ---- 3. the reply ----------------------------------------------------------------------------------------
eq(partNoun({ subject: "dinner", cheap: true }), "cheap dinner spots", "cheap belongs to its food part");
eq(partNoun({ subject: "fun", facets: ["family"] }), "family friendly fun spots", "the vibe is named");
eq(partNoun({ subject: "beach" }, 1), "beach", "one beach, not beache");
const pick = (id, status = "open") => ({ id, name: id, status });
const reply = recommendPartsReply({
  parts: [
    { subject: "dinner", cheap: true, facets: [], picks: [pick("a"), pick("b"), pick("c")] },
    { subject: "fun", facets: ["family"], picks: [pick("d"), pick("e", "unknown")], anchorName: "Pizza Corner" },
  ],
  areaLabel: "Lakewood Ranch", localHour: 17.5, dayIndex: 2, weather: { tempF: 70, words: "clear", wet: true, saidWet: true }, when: { when: "now" },
});
ok(reply.startsWith("Here's your outing near Lakewood Ranch in 2 steps: 3 cheap dinner spots, then 2 family friendly fun spots near Pizza Corner."), reply);
ok(/It's Tuesday 5:30 PM, 70° and clear\./.test(reply) && /You said it's raining, so I leaned indoors for the fun part\./.test(reply), "the live reading stays honest and the visitor's rain is named: " + reply);
ok(/hours aren't listed/.test(reply), "unknown hours are named once");
ok(!/[—–]/.test(reply), "no dashes");
const empty = recommendPartsReply({ parts: [{ subject: "dinner", picks: [pick("a")] }, { subject: "bars", picks: [] }], areaLabel: "Tampa", when: { when: "now" } });
ok(/then no bars I can stand behind open right now\./.test(empty), "an empty step is said plainly: " + empty);

// ---- 4. the real route -----------------------------------------------------------------------------------
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"]) delete process.env[k];
  process.env.WAYFIND_GATE = "open";
  let modelCalls = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url && url.url ? url.url : url);
    if (/api\.anthropic\.com|api\.openai\.com/.test(u)) { modelCalls += 1; return new Response("{}", { status: 500 }); }
    if (/open-meteo/.test(u)) return new Response(JSON.stringify({ current: { temperature_2m: 70, weather_code: 0, precipitation: 0 } }), { status: 200 });
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const open = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => `${d}: Open 24 hours`);
  const hours = { weekdayDescriptions: open, hoursVerifiedAt: "2026-11-20T00:00:00Z", hoursSource: "google" };
  const closedSaturday = { ...hours, weekdayDescriptions: open.map((line) => line.startsWith("Saturday") ? "Saturday: Closed" : line) };
  const LWR = { lat: 27.417, lng: -82.403 };
  const PARRISH = { lat: 27.587, lng: -82.425 };
  const at = (base, mi) => ({ lat: base.lat + mi / 69, lng: base.lng });
  const fixture = [
    { id: "lwr-pizza", name: "Ranch Pizza Corner", primaryType: "pizza_restaurant", priceNum: 1, wfScore: 86, city: "Lakewood Ranch", ...at(LWR, 0.5), ...hours },
    { id: "lwr-tacos", name: "Ranch Taco Stand", primaryType: "mexican_restaurant", priceNum: 1, wfScore: 84, city: "Lakewood Ranch", ...at(LWR, 1.0), ...closedSaturday },
    { id: "lwr-steak", name: "Prime Cut Steakhouse", primaryType: "steak_house", priceNum: 4, wfScore: 95, city: "Lakewood Ranch", ...at(LWR, 0.8), ...hours },
    { id: "lwr-bowl", name: "Ranch Bowling Lanes", primaryType: "bowling_alley", tags: ["bowling_alley", "family"], wfScore: 85, city: "Lakewood Ranch", ...at(LWR, 0.9), ...hours },
    { id: "lwr-arcade", name: "Ranch Arcade", primaryType: "amusement_center", tags: ["arcade", "family"], wfScore: 83, city: "Lakewood Ranch", ...at(LWR, 1.4), ...closedSaturday },
    { id: "par-tide", name: "Tide Tables Restaurant and Marina", primaryType: "seafood_restaurant", wfScore: 92, city: "Parrish", ...at(PARRISH, 18.1), ...hours },
    { id: "par-idalia", name: "Restaurant iDalia", primaryType: "italian_restaurant", wfScore: 89, city: "Parrish", ...at(PARRISH, 0.9) },
    { id: "par-sub", name: "Parrish Subs & Deli", primaryType: "sandwich_shop", wfScore: 84, city: "Parrish", ...at(PARRISH, 1.2), ...hours },
    { id: "par-cafe", name: "Morning Cup Parrish", primaryType: "coffee_shop", wfScore: 80, city: "Parrish", ...at(PARRISH, 2.0), ...hours },
    { id: "par-taco", name: "Taqueria El Sol Parrish", primaryType: "mexican_restaurant", wfScore: 86, city: "Parrish", ...at(PARRISH, 3.4), ...hours },
  ].map((p) => ({ state: "FL", ...p, types: p.tags || [p.primaryType] }));
  const atlasSource = read("lib/plannerLocalInventory.js").replace("return loadAtlasPlaces();", "return [];");
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO, {
    sourceOverrides: new Map([
      [path.join(REPO, "lib/plannerLocalInventory.js"), atlasSource],
      [path.join(REPO, "app/api/search/route.js"), `
        const places = ${JSON.stringify(fixture)};
        export async function GET(req) { return Response.json({ places }); }
      `],
      // Holiday cards are covered by their own guards; here the steps must come from the fixture alone.
      [path.join(REPO, "app/api/christmas/browse/route.js"), `export async function GET() { return Response.json({ cards: [] }); }`],
    ]),
  });
  let ip = 0;
  const post = async (body) => { ip += 1; const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` }, body: JSON.stringify(body) })); return res.json(); };

  // All three route requests share a Florida evening with time left for both stops.
  const realNow = Date.now;
  Date.now = () => Date.parse("2026-12-01T22:00:00Z");
  try {
    const multi = await post({ message: EXAMPLE, voice: "santa", homeCity: "Lakewood Ranch, FL" });
    ok(multi.ok && multi.mode === "recommend" && modelCalls === 0, `the example is answered as picks with zero model calls (got ${multi.mode || multi.code})`);
    const groups = [...new Set((multi.picks || []).map((p) => p.group))];
    eq(groups.length, 2, "two steps: " + JSON.stringify(groups));
    ok(/^Cheap dinner spots$/.test(groups[0]) && /^Family friendly fun spots near /.test(groups[1]), "each step is titled: " + JSON.stringify(groups));
    const dinner = multi.picks.filter((p) => p.group === groups[0]);
    const fun = multi.picks.filter((p) => p.group === groups[1]);
    ok(!dinner.some((p) => p.id === "lwr-steak"), "the $$$$ steakhouse is not a cheap dinner");
    eq(dinner.slice(0, 2).map((p) => p.id).sort(), ["lwr-pizza", "lwr-tacos"], "the two cheap places in Lakewood Ranch lead: " + dinner.map((p) => p.name).join(", "));
    ok(fun.length > 0 && fun.every((p) => ["lwr-bowl", "lwr-arcade"].includes(p.id)), "fun for kids picks: " + fun.map((p) => p.name).join(", "));
    ok(groups[1].endsWith(dinner[0].name), "the fun step is near the first dinner pick");
    ok(/^Here's your outing near Lakewood Ranch(?: for tonight)? in 2 steps: /.test(multi.reply) && /You said it's raining, so I leaned indoors/.test(multi.reply), multi.reply);

    const dated = await post({
      message: "cheap dinner then something fun for kids near Lakewood Ranch on December 19, 2026",
      voice: "santa",
    });
    ok(dated.ok && dated.mode === "recommend" && dated.context.when === "later", "an explicit date yields future recommendations");
    eq(dated.parts.map((part) => part.subject), ["dinner", "fun"], "the dated request keeps dinner and family fun in order");
    const datedIds = dated.picks.map((pick) => pick.id);
    ok(datedIds.includes("lwr-pizza") && datedIds.includes("lwr-bowl") && !datedIds.includes("lwr-tacos") && !datedIds.includes("lwr-arcade"), "both recommendation steps honor Saturday opening days for December 19");
    const PlannerRecs = (await loadComponent(path.join(REPO, "app/components/PlannerRecs.js"), REPO)).default;
    let submitted = null;
    const recommendations = PlannerRecs({ picks: dated.picks, planPrompt: dated.planPrompt, onPlan: (prompt) => { submitted = prompt; } });
    const planButton = recommendations.props.children.find((child) => child?.props?.["data-wf-rec-plan"] === "1");
    planButton.props.onClick();
    eq(submitted, "Plan my day 2026-12-19 in Lakewood Ranch around cheap dinner spots then family friendly fun spots", "the recommendation button submits the chosen day and both steps");
    ok(/Dec 19/.test(dated.reply) && !/open right now|It's Tuesday|70°/.test(dated.reply), "the answer shows the future date without making a current-hours or weather claim");
    eq(modelCalls, 0, "the dated recommendation uses zero paid model calls");

    const quick = await post({ message: "Something to eat mear by that is quick bite", voice: "santa", homeCity: "Parrish, FL" });
    ok(quick.ok && quick.mode === "recommend", `Gabe's quick bite ask gets picks (got ${quick.mode || quick.code})`);
    const ids = (quick.picks || []).map((p) => p.id);
    ok(ids.length === 3 && ids.every((id) => ["par-sub", "par-cafe", "par-taco"].includes(id)), "three close, quick, open places: " + quick.picks.map((p) => `${p.name} ${p.distanceMi} mi ${p.status}`).join("; "));
    ok(!ids.includes("par-tide") && !ids.includes("par-idalia"), "never the 18 mile seafood room or the sit-down Italian room");
    ok(/^Here are 3 quick bites near Parrish that are open now\./.test(quick.reply), quick.reply);
  } finally {
    Date.now = realNow;
    globalThis.fetch = realFetch;
  }
}

// ---- 5. wiring -------------------------------------------------------------------------------------------
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const routeSrc = strip(read("app/api/planner/route.js"));
ok(routeSrc.indexOf("return okJson(await voiced(recommendParts(") > 0 && routeSrc.indexOf("return okJson(await voiced(recommendParts(") < routeSrc.indexOf("return okJson(await voiced(recommendPicks("), "a many-part ask is answered before the one-ask path");
ok(/HOLIDAY_SUBJECTS\.has\(subject\.key\) && inHolidayWindow\(localDate\)/.test(routeSrc) && /cta: ctaById\.get\(pick\.id\)/.test(routeSrc), "holiday events carry their server built ticket button into the picks");
ok(read("app/api/planner/route.js").includes("/^\\/api\\/[a-z0-9/_-]+/i.test(href) || /^https:\\/\\//i.test(href)"), "a ticket button is one of our go routes or an https organizer page, nothing else");
const recs = read("app/components/PlannerRecs.js");
{
  // Called, not grepped: two steps of two picks each must come back as two decks, each titled once.
  const recsModule = await loadComponent(path.join(REPO, "app/components/PlannerRecs.js"), REPO);
  const { default: PlannerRecs, recDeckSlot, recPhotoSrc } = recsModule;
  eq([0, 1, 2].map((i) => recDeckSlot(i, 0, 3)), ["front", "right", "left"], "three picks: one in front, one waiting each side");
  eq([0, 1, 2].map((i) => recDeckSlot(i, 2, 3)), ["right", "left", "front"], "turning the deck wraps around");
  eq([0, 1].map((i) => recDeckSlot(i, 0, 2)), ["front", "right"], "two picks never show the same card on both sides");
  eq([0, 1, 2, 3, 4].map((i) => recDeckSlot(i, 1, 5)), ["left", "front", "right", "stack", "stack"], "past three, the rest wait in the stack");
  eq(recDeckSlot(0, 0, 1), "solo", "one pick is a single card, not a deck");
  eq(recPhotoSrc({ id: "not-a-google-id", photo: null }), null, "a pick with no photo and no Google place id asks for nothing");
  eq(recPhotoSrc({ id: "enchant-stpete-2026", photo: "/api/photo?ref=places/wfplacediscovery/photos/x" }), null, "an event proxy never starts the client photo lookup");
  const hosted = recPhotoSrc({ id: "enchant-stpete-2026", photo: "/place-photos/batch-2026-12-14-holiday-shelf/enchant-stpete-2026/hs_ad05bb3e93ffd7f8.jpg" });
  eq(typeof hosted === "string" && hosted.startsWith("/_next/image") && hosted.includes("w=1200"), true, "a hosted event photo uses the cached optimizer rendition");
  eq(recs.includes('loading={eager ? "eager" : "lazy"}') && recs.includes("eager={front}"), true, "the visible chat card loads its photo immediately");
  const tree = PlannerRecs({ picks: [
    { id: "a", name: "A", group: "Cheap dinner spots" }, { id: "b", name: "B", group: "Cheap dinner spots" },
    { id: "c", name: "C", group: "Fun spots" }, { id: "d", name: "D", group: "Fun spots" },
  ] });
  const steps = tree.props.children.find((child) => Array.isArray(child));
  const titles = steps.map((step) => step.props.children.filter(Boolean).map((child) => child.props["data-wf-rec-group"]).filter(Boolean));
  eq(titles, [["Cheap dinner spots"], ["Fun spots"]], "the picks card titles each step once");
  eq(steps.map((step) => step.props.children.filter(Boolean).find((child) => child.props.picks).props.picks.map((pick) => pick.id)), [["a", "b"], ["c", "d"]], "each step is its own deck of its own picks");
}

console.log(`test-santa-multi-part: ${count} assertions passed`);
