#!/usr/bin/env node
// scripts/test-chat-follow-ups.mjs: a short follow up refines the ask before it, a new ask replaces it, and "I found
// nothing" is only said when the lookup worked.
//
// Reported on PR #3981 (2027-01-01): an indoor family activity ask in Orlando, then "Only free options", answered "Got
// it. Want food, something fun, tickets, or a full plan?". Each message was read alone. The same review found that a
// database read that broke was told to the visitor as "I don't have any", and that the spelling fix rewrote real words
// ("americano" into "american"). Everything here CALLS the real modules and the real /api/planner route, with the model
// DOWN unless a case says otherwise; only the network and the search answer are stubbed.
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { askedCraving, normalizeAskText } from "../lib/plannerAsk.js";
import { readFollowUp, refinementsOf } from "../lib/plannerFollowUp.js";
import { rankRecommendations, recommendReply } from "../lib/plannerRecommend.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };
const thread = (...texts) => texts.flatMap((text) => [{ role: "user", text }, { role: "assistant", text: "Here are three picks." }]);
const FAMILY = "Indoor family activity in Orlando with kids";

// ── 1. What a follow up becomes ─────────────────────────────────────────────────────────────────────────────
for (const [history, said, want] of [
  [[FAMILY], "Only free options", "Indoor family activity in Orlando with kids, free things"],
  [[FAMILY], "outdoor instead", "family activity in Orlando with kids, outdoors"],
  [[FAMILY, "Only free options"], "outdoor instead", "family activity in Orlando with kids, free things, outdoors"],
  [[FAMILY, "ok thanks"], "free ones please", "Indoor family activity in Orlando with kids, free things"],
  [[FAMILY], "what about Tampa?", "Indoor family activity with kids, in Tampa"],
  [["korean bbq in Tampa"], "anything cheaper?", "korean bbq in Tampa, cheap"],
  [["3 brunch spots in Sarasota"], "dog friendly ones", "3 brunch spots in Sarasota, dog friendly"],
  [["museums in Tampa"], "too far", "museums in Tampa, closest"],
  // A new ask in between is the one refined, never the older one.
  [[FAMILY, "what about sushi"], "cheaper", "what about sushi, cheap"],
]) eq(readFollowUp(said, thread(...history))?.text, want, `${history.join(" / ")} → "${said}"`);

// ── 2. What is not a follow up ──────────────────────────────────────────────────────────────────────────────
for (const [history, said, why] of [
  [[FAMILY], "what about sushi", "a new subject is a new ask"],
  [[FAMILY], "free museums in Tampa", "so is one that carries its own price and town"],
  [[FAMILY], "gluten free options", "gluten free is a diet, not a price"],
  [[FAMILY], "any with free parking", "nor is free parking"],
  [[FAMILY], "are you free tonight?", "nor is a calendar"],
  [[FAMILY], "we are free Saturday", "nor theirs"],
  [[FAMILY], "thanks", "thanks asks for nothing"],
  [[FAMILY], "Tampa", "a bare town may be where they are"],
  [[FAMILY], "no seafood", "a refusal is held by its own reader"],
  [[FAMILY], "cheaper but somewhere with a jacuzzi", "a word nobody knows is for the model"],
  [[FAMILY, "plan my Saturday in Tampa"], "Only free options", "a plan asked since then ended it"],
  [[FAMILY, "tell me about Mote Aquarium"], "Only free options", "so did one named place"],
  [[FAMILY, "who won the game last night"], "Only free options", "so did an unrelated question: joining it would be a guess"],
  [[], "Only free options", "with nothing before it there is nothing to refine"],
]) eq(readFollowUp(said, thread(...history)), null, `control, ${why}: "${said}"`);
ok(refinementsOf("only the free indoor ones").found.length === 2, "two refinements in one message are both kept");

// ── 3. Spelling is fixed only when it is spelling ───────────────────────────────────────────────────────────
for (const real of ["americano", "affordably", "mediterraneo", "restaurante", "argentino", "colombiana", "inexpressive", "breakfasted", "dominical", "Columbia"])
  eq(normalizeAskText(real), real, `"${real}" is a real word or name`);
ok(!askedCraving("iced americano near me"), "an americano is a coffee, not american food");
for (const [typo, good] of [["afforsabel", "affordable"], ["resturant", "restaurant"], ["caribean", "caribbean"], ["brazillian", "brazilian"]]) eq(normalizeAskText(typo), good, `control: ${typo} is still read`);

// ── 4. The real route ───────────────────────────────────────────────────────────────────────────────────────
for (const k of ["OPENAI_API_KEY"]) process.env[k] = "sk-stub";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "1000";
process.env.WAYFIND_GATE = "open";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
const ORLANDO = { lat: 28.5384, lng: -81.3789 }, TAMPA = { lat: 27.9506, lng: -82.4572 };
const spot = (id, name, town, mi, primaryType, facets, extra = {}) => ({ id, name, city: town === ORLANDO ? "Orlando" : "Tampa", lat: town.lat + mi / 69, lng: town.lng, primaryType, types: [primaryType], category: "attractions", rating: 4.7, reviews: 900, businessStatus: "OPERATIONAL", facets,
  experienceProfile: { kind: "place", category: "attractions", subcategory: "all", facets }, ...extra });
const PLACES = [
  spot("aquarium", "Dolphin Theater", ORLANDO, 9, "aquarium", ["family", "indoor"]),
  spot("playhouse", "Orlando Playhouse", ORLANDO, 4, "indoor_playground", ["family", "indoor"]),
  spot("park", "Lake Eola Playground", ORLANDO, 1, "playground", ["family", "outdoor", "free"]),
  spot("adults", "Sunset Plaza", ORLANDO, 1, "plaza", ["outdoor", "free"]),
  spot("tampaplay", "Tampa Play Hall", TAMPA, 2, "indoor_playground", ["family", "indoor"]),
  spot("bistro", "Harbor Bistro", TAMPA, 1, "restaurant", [], { category: "food" }),
  spot("freehall", "Free Craft Hall", TAMPA, 3, "indoor_playground", ["family", "indoor", "free"]),
];
const KITCHENS = [
  { place_id: "seoul1", name: "Seoul Garden Korean Kitchen", mi: 2, priceNum: 3 }, { place_id: "seoul2", name: "Mr Kim Korean BBQ", mi: 6, priceNum: 1 }, { place_id: "seoul3", name: "Kimchi House", mi: 9, priceNum: 2 },
].map((r) => ({ place_id: r.place_id, name: r.name, lat: TAMPA.lat + r.mi / 69, lng: TAMPA.lng, category: "food", primary_type: "korean_restaurant", google_types: ["korean_restaurant"], cuisines: ["korean"], status: "OPERATIONAL", excluded: false, signals: { rating: 4.6, reviews: 500, priceNum: r.priceNum }, editorial: null }));
let modelDown = true, modelSays = [], databaseDown = false;
globalThis.__searchDown = false;
globalThis.__places = PLACES;
globalThis.fetch = async (url) => {
  const u = decodeURIComponent(String(url?.url || url));
  if (/api\.openai\.com/.test(u)) { return modelDown ? new Response("{}", { status: 500 }) : Response.json({ choices: [{ message: { content: JSON.stringify(modelSays.shift() || {}) } }] }); }
  if (/wf_spend_take/.test(u)) return new Response("true");
  if (/open-meteo/.test(u)) return Response.json({ current: { temperature_2m: 70, weather_code: 0, precipitation: 0 }, daily: {} });
  if (/wf_inventory\?/.test(u)) { if (databaseDown) return new Response("busy", { status: 503 }); return Response.json(/and=\(or\(/.test(u) && /korean/.test(u) ? KITCHENS : []); }
  return Response.json([]);
};
const routeFile = path.join(REPO, "app/api/planner/route.js");
const load = (extra = []) => loadComponent(routeFile, REPO, { sourceOverrides: new Map([
  [path.join(REPO, "lib/plannerLocalInventory.js"), readFileSync(path.join(REPO, "lib/plannerLocalInventory.js"), "utf8").replace("return loadAtlasPlaces();", "return [];")],
  // The search answer as the real route shapes it: facets filter, and a broken read says "source_unavailable" with a 200.
  [path.join(REPO, "app/api/search/route.js"), `export async function GET(request) {
    if (globalThis.__searchDown) return Response.json({ status: "unavailable", reason: "source_unavailable", places: [], cards: [] });
    const facets = new URL(request.url).searchParams.getAll("facet").filter((id) => !id.startsWith("category:"));
    return Response.json({ status: "ok", places: [], cards: globalThis.__places.filter((p) => facets.every((f) => p.facets.includes(f))) });
  }`],
  ...extra,
]) });
const route = await load();
let ip = 0;
const post = async (target, body) => { ip += 1; return (await target.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` }, body: JSON.stringify({ voice: "wayfind", homeCity: "Orlando, FL", point: ORLANDO, locatedBy: "phone", ...body }) }))).json(); };
// A chat the way the sheet sends it: the thread so far and the ids on screen.
const chat = async (target, ...messages) => {
  const conversationHistory = [], shown = [];
  let last;
  for (const message of messages) {
    last = await post(target, { message, conversationHistory: [...conversationHistory], shown: [...shown] });
    conversationHistory.push({ role: "user", text: message }, { role: "assistant", text: String(last.reply || "").slice(0, 400) || "ok" });
    shown.push(...(last.picks || []).map((p) => p.id));
  }
  return last;
};
const ids = (r) => (r.picks || []).map((p) => p.id).sort();
const CANNED = /Want food, something fun, tickets|what you.re in the mood for/;

const first = await chat(route, FAMILY);
eq(ids(first), ["aquarium", "playhouse"], "the first ask: indoor family places near Orlando");
const free = await chat(route, FAMILY, "Only free options");
ok(!CANNED.test(free.reply), `the reported follow up is answered, not asked again (got ${free.reply})`);
eq(ids(free), ["park"], "free and for kids hold: the grown up plaza and the unpriced places stay out");
ok(/2 (?:family friendly, indoor|indoor, family friendly) spots near Orlando/.test(free.reply) && /free admission isn't confirmed/.test(free.reply) && /just not marked as indoors/.test(free.reply),
  `it says what is missing (the admission price) and what gave way (indoors) (got ${free.reply})`);
ok(!/open right now/.test(free.reply), "and never blames the hour for a missing price");
eq(free.metrics.outcome, "relaxed", "the outcome is named for the logs");
eq(ids(await chat(route, FAMILY, "what about Tampa?")), ["freehall", "tampaplay"], "a new town keeps indoors and the kids");
eq(ids(await chat(route, FAMILY, "what about Tampa?", "Only free options")), ["freehall"], "three turns deep, every constraint holds, and a confirmed free indoor place is simply the answer");
eq(ids(await chat(route, FAMILY, "outdoor instead")), ["park"], "outdoors replaces indoors");

// Unconfirmed is not none, and none is not unconfirmed.
globalThis.__places = PLACES.filter((p) => p.id !== "park" && p.id !== "adults");
const unconfirmed = await chat(route, FAMILY, "Only free options");
eq([ids(unconfirmed), unconfirmed.metrics.outcome], [[], "unconfirmed"], "places fit but nobody confirmed they are free: no card claims it");
ok(/free admission isn't confirmed/.test(unconfirmed.reply) && /see them anyway/.test(unconfirmed.reply), `and the visitor gets a way on (got ${unconfirmed.reply})`);
globalThis.__places = [];
const none = await chat(route, FAMILY, "Only free options");
eq([ids(none), none.metrics.outcome], [[], "none"], "a real zero is called a zero");
globalThis.__places = PLACES;

// Food, another cuisine than the one first reported, and another refinement.
const korean = await chat(route, "korean bbq in Tampa", "anything cheaper?");
eq([korean.mode, ids(korean)[0] !== undefined, ids(korean).includes("seoul1")], ["recommend", true, false], `cheaper keeps the cuisine and drops the $$$ one (got ${ids(korean)})`);
ok(korean.picks.every((p) => /^seoul/.test(p.id)) && korean.picks[0].id === "seoul2", "the $ kitchen leads, and every pick is still Korean");
const closer = await chat(route, "korean bbq in Tampa", "anything closer?");
eq([closer.picks[0].id, /already the closest/.test(closer.reply)], ["seoul1", true], "closer sorts by distance, and says when nothing is closer");

// A changed mind is a new ask.
const sushi = await chat(route, FAMILY, "what about korean bbq in Tampa");
ok(sushi.picks.length && sushi.picks.every((p) => /^seoul/.test(p.id)), `a new subject drops indoors and the kids (got ${ids(sushi)})`);
const after = await chat(route, FAMILY, "korean bbq in Tampa", "cheaper");
ok(after.picks.length && after.picks.every((p) => /^seoul/.test(p.id)), "and the next follow up refines the new ask, not the old one");
const cold = await post(route, { message: "Only free options" });
ok(cold.mode === "clarify" && !cold.picks?.length, "with no thread behind it, the words alone still get a question, never a guess");
const diet = await chat(route, FAMILY, "gluten free options");
ok(!(diet.picks || []).some((p) => p.id === "park"), "gluten free never turns into free admission");

// A lookup that broke is never told as "there is none".
databaseDown = true;
const broken = await post(route, { message: "korean bbq in Tampa" });
eq([broken.fallbackReason, broken.metrics?.outcome, broken.picks], ["lookup_failed", "lookup_failed", []], "the named lookup broke");
ok(/didn't finish/.test(broken.reply) && !/don't have any/.test(broken.reply), `so it says so, and denies nothing (got ${broken.reply})`);
databaseDown = false;
globalThis.__searchDown = true;
const brokenCatalog = await chat(route, FAMILY);
eq([brokenCatalog.fallbackReason, /didn't finish/.test(brokenCatalog.reply)], ["lookup_failed", true], "the same for the catalog read behind indoor, family and free");
globalThis.__searchDown = false;
const haitian = await post(route, { message: "haitian food in Tampa" });
eq([haitian.fallbackReason ?? null, /don't have any Haitian spots/.test(haitian.reply)], [null, true], "control: a read that worked and found none is a plain no");

// Nothing confirmed for the hours they named is a third kind of empty, and is not "nothing there" either.
{
  const RealDate = Date, at = RealDate.parse("2027-01-02T04:20:00Z"); // Friday 11:20 PM in Orlando
  globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(at); } static now() { return at; } };
  const late = await post(route, { message: "something fun tonight" });
  globalThis.Date = RealDate;
  eq([ids(late), late.metrics.outcome], [[], "unconfirmed"], "11:20 PM, no listed hours: no pick is claimed open");
  ok(/can't confirm any of them are open/.test(late.reply) && !/couldn't find/.test(late.reply), `and the places are not denied (got ${late.reply})`);
}

// The thing itself leads. Seen on the preview: a Vietnamese kitchen with a sushi tag above the sushi bar.
{
  const sushi = askedCraving("sushi");
  const row = (id, name, primaryType, rating, tags = []) => ({ id, name, primaryType, tags, category: "food", lat: 28.54, lng: -81.38, rating, reviews: 900 });
  const order = (rows) => rankRecommendations(rows, { subject: "food", craving: sushi, origin: ORLANDO, nowMs: 0, localHour: 18 }).picks.map((p) => p.id);
  eq(order([row("tag", "Green Lotus", "vietnamese_restaurant", 4.9, ["sushi"]), row("bar", "Saint Counter", "sushi_restaurant", 4.6)]), ["bar", "tag"], "the sushi bar first, the tagged kitchen still offered");
  const meal = await post(route, { message: "korean bbq in Tampa", conversationHistory: thread(FAMILY), outing: { preferences: { interests: ["indoors"] } } });
  ok(meal.picks.length === 3 && meal.picks.every((p) => !/indoor preference/.test(p.fitReason || "")), "an indoor outing never explains a dinner");
  const said = (price) => recommendReply({ picks: [{ status: "open", facts: { price, matchesAsk: "sushi" } }, { status: "open", facts: { price: "$", matchesAsk: "sushi" } }], count: 2, subject: "food", cheap: true, craving: sushi });
  ok(/Not all of these list a price/.test(said(null)) && !/cheap sushi/.test(said(null)), "cheaper, with a price missing, says so");
  ok(/cheap sushi/.test(said("$")) && !/list a price/.test(said("$")), "control: all known to be cheap is said plainly");
}

// A word nobody here knows: the model reads the thread first. Down, the town and the refinement still hold, out loud.
eq(readFollowUp("cheaper", thread("best goulash restaurant in Tampa"))?.unread, ["goulash"], "the unknown word is handed on, never dropped");
const vague = await chat(route, "best goulash restaurant in Tampa", "closer ones please");
ok(!CANNED.test(vague.reply) && /couldn't match "goulash"/.test(vague.reply), `model down: says what it could not match (got ${vague.reply})`);
modelDown = false;
modelSays = Array.from({ length: 8 }, () => ({ action: "picks", query: "korean bbq in Tampa", must: [] }));
const read = await chat(route, "best goulash restaurant in Tampa", "closer ones please");
ok(read.picks?.length && read.picks.every((p) => /^seoul/.test(p.id)), `model up: its reading of the thread decides, not the fallback (got ${read.reply})`);
// With the model up, a known follow up never spends a reading call: what the model says it meant is not even asked.
modelSays = Array.from({ length: 6 }, () => ({ action: "chat", reply: "Tell me more." }));
const known = await chat(route, FAMILY, "Only free options");
eq([known.mode, ids(known)], ["recommend", ["park"]], "model up: the join still decides, so both paths agree");
const src = readFileSync(routeFile, "utf8");
{
  const gate = "? readFollowUp(message, ";
  assert.equal(src.split(gate).length, 2);
  modelDown = true;
  const old = await load([[routeFile, src.replace(gate, "? false && readFollowUp(message, ")]]);
  const again = await chat(old, FAMILY, "Only free options");
  ok(CANNED.test(again.reply) || again.mode === "clarify", `red proof: without the join the reported answer comes back (got ${again.reply})`);
}
{
  const gate = "if (!rankedRaw.picks.length && lookupFailed) {";
  assert.equal(src.split(gate).length, 2);
  databaseDown = true;
  const old = await load([[routeFile, src.replace(gate, "if (false) {")]]);
  const lied = await post(old, { message: "korean bbq in Tampa" });
  ok(/don't have any Korean spots/.test(lied.reply), `red proof: without the check a broken read is told as none (got ${lied.reply})`);
  databaseDown = false;
}
console.log(`test-chat-follow-ups: OK (${count} assertions; multi turn threads on the real route with the model down, two red proofs)`);
process.exit(0);
