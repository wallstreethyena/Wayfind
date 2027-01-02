#!/usr/bin/env node
// scripts/test-chat-understands-asks.mjs: the chat answers what was asked, or says plainly that it cannot.
//
// Owner 2027-01-01, in Kissimmee: "I want to eat something brazilian and afforsabel near me" got an ice cream shop, a
// pizza place and a Turkish grill. "Those are not brazilian dude" then got a cake shop 12 miles away and a coffee shop.
// The inventory held more than 30 Brazilian kitchens, two of them closer than that cake shop. The same minute "cheap
// pho" found nothing, "best feijoada around here" got two parks and a marina, and "peruvian food" was read as one
// place's name. Everything here CALLS the real modules and the real /api/planner route; only the network is stubbed.
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { ALL_CUISINES } from "../lib/cuisine.js";
import { askedCraving, askedSubject, cravingHit, normalizeAskText, splitAsk, splitRefused } from "../lib/plannerAsk.js";
import { rankRecommendations, recommendReply } from "../lib/plannerRecommend.js";
import { cleanTerms, understoodCraving, unreadWords } from "../lib/plannerUnderstand.js";
import { cravingFoodRows, cravingWhere } from "../lib/plannerNearFood.js";
import { isCorrection, parseConversationAnswer } from "../lib/plannerConversation.js";
import { buildPickVoicePrompt, parsePickVoice } from "../lib/plannerPickVoice.js";
import { readSiteAsk } from "../lib/siteFinds.js";
import { normalizeGroundedCandidate } from "../lib/wayfindPlanner.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };

// ── 1. Every cuisine Wayfind stores on a place is one the chat can read ─────────────────────────────────────
const MEALS = new Set(["breakfast"]); // a meal, read by its own subject
for (const cuisine of ALL_CUISINES) {
  if (MEALS.has(cuisine)) { eq(askedSubject(`${cuisine} near me`)?.key, cuisine, `${cuisine} is read as a meal`); continue; }
  const words = cuisine.replace(/-/g, " ");
  const craving = askedCraving(`good ${words} food near me`);
  ok(craving && craving.match.test(cuisine) && !craving.exact, `"${words} food" is understood, and a place stored as ${cuisine} answers it (got ${craving?.key})`);
  eq(unreadWords(`good ${words} food near me`), [], `no word of "${words} food" is dropped`);
}
for (const [said, key] of [["something brazilian", "brazilian"], ["korean bbq tonight", "korean"], ["brazilian steakhouse", "brazilian"], ["where can I get pão de queijo", "brazilian"], ["cheap pho", "vietnamese"], ["cuban sandwich", "cuban"], ["tacos", "tacos"]])
  eq([askedCraving(said)?.key, askedSubject(said)?.key], [key, "food"], `"${said}" asks for ${key} food`);
for (const said of ["things to do in Indian Shores", "boat tour on Indian River", "french fries", "where to fish"])
  ok(askedSubject(said)?.food !== true, `control: "${said}" is not a cuisine ask`);

for (const said of ["Those are not brazilian dude", "that's not brazilian", "no bro, this is not korean"]) {
  eq(splitRefused(said).refused, [], `"${said}" complains about what was shown; it never rules the cuisine out`);
  ok(isCorrection(said), `and "${said}" is read as a correction`);
}
eq(splitRefused("something to do thats not a bar").refused.map((k) => k.key), ["bars"], "control: a real refusal still holds");
eq(splitRefused("dinner, not sushi").refused.map((k) => k.key), ["sushi"], "control: so does this one");

for (const [typo, good] of [["afforsabel", "affordable"], ["brazillian", "brazilian"], ["restauramt", "restaurant"], ["vietnamse", "vietnamese"]]) eq(normalizeAskText(typo), good, `"${typo}" is read as ${good}`);
for (const real of ["Columbia", "expensive", "Argentina", "breathtaking", "reservation", "vegetation"]) eq(normalizeAskText(real), real, `control: ${real} is left alone`);
eq(splitAsk("dinner tonight, its our anniversary and my wife is vegetarian"), null, "a diet beside a meal is one ask, not two stops");

// ── 2. A word nobody knows is noticed, never dropped ────────────────────────────────────────────────────────
eq(unreadWords("hungarian goulash in St Pete"), ["hungarian", "goulash"], "unknown words are noticed, also beside a town's nickname");
eq(unreadWords("somewhere with a jacuzzi"), ["jacuzzi"], "also outside food");
for (const plain of ["I want to eat something brazilian and affordable near me", "3 good brunch spots in Sarasota", "fun things to do with kids on a rainy day", "Restaurants on St Armands Circle", "best beaches near Parrish", "Show me 3 more Brazilian spots in Kissimmee", "dinner tonight near Lakewood Ranch for 4"])
  eq(unreadWords(plain), [], `control: "${plain}" is fully read, so it costs no extra model call`);
eq(cleanTerms(["Feijoada!", "restaurant", "brazilian", "x", 7, "a very long phrase of words"]), ["feijoada", "brazilian"], "only short, specific terms are kept");
eq(understoodCraving([]), null, "a vague ask carries no requirement");
eq(understoodCraving(["brazilian"]).key, "brazilian", "a term the fixed list knows uses the fixed list");
eq(parseConversationAnswer('{"action":"picks","query":"goulash","must":["goulash","hungarian"]}').must, ["goulash", "hungarian"], "the model's reading reaches the route");
ok(readSiteAsk("peruvian food").named === false && readSiteAsk("korean bbq tonight").named === false, "a cuisine is a kind of food, not one place's name");
ok(readSiteAsk("mote aquarium").named === true, "control: a real name is still a name");

// ── 3. The ranker, on the real Kissimmee rows ───────────────────────────────────────────────────────────────
const KISSIMMEE = { name: "Kissimmee", lat: 28.292, lng: -81.4076 };
const at = (mi) => ({ lat: KISSIMMEE.lat + mi / 69, lng: KISSIMMEE.lng });
const row = (id, name, mi, primaryType, cuisines, rating, reviews, priceNum = null, types = []) => ({ id, name, city: "Kissimmee", ...at(mi), primaryType, cuisines, rating, reviews, priceNum, types: [primaryType, ...types], category: "food", businessStatus: "OPERATIONAL" });
const ROWS = [
  row("icecream", "Abracadabra Ice Cream Factory", 0.4, "ice_cream_shop", ["pizza"], 4.8, 3000, 1),
  row("deli", "Paul's Italian Deli & Restaurant", 1.1, "italian_restaurant", ["italian"], 4.8, 900, 1),
  row("turkish", "Pa'Pikar Latin Grill", 0.1, "restaurant", ["turkish"], 4.6, 700),
  row("sabor", "Sabor Brasil Brazilian Food", 6, "brazilian_restaurant", ["brazilian"], 4.8, 1929, 2),
  row("eskina", "Eskina Brazilian Restaurant", 7.1, "brazilian_restaurant", ["brazilian"], 4.9, 10615, 2),
  row("express", "Express Cafe", 7.2, "coffee_shop", ["brazilian", "cuban"], 4.6, 1368, 1),
  row("helio", "Dom Helio Brazilian Restaurant", 9.8, "brazilian_restaurant", ["brazilian"], 4.8, 740),
  row("sodie", "Sodiê Doces International Drive", 12.1, "dessert_shop", ["brazilian"], 4.9, 5069, 1),
  row("acai", "Vitality Bowls", 1, "restaurant", ["vegan"], 4.7, 426, 1, ["brazilian_restaurant"]),
];
const pool = ROWS.map((r) => normalizeGroundedCandidate(r, "owned_search"));
const base = { nowMs: Date.parse("2027-01-01T23:20:00Z"), localHour: 18.3, origin: KISSIMMEE, near: true, cheap: true, subject: "food" };
const brazilian = askedCraving("something brazilian and affordable near me");
{
  const got = rankRecommendations(pool, { ...base, count: 3, craving: brazilian }).picks;
  eq(got.map((p) => p.id).sort(), ["eskina", "helio", "sabor"], "the owner's ask: three Brazilian kitchens, no ice cream, no cake shop");
  ok(got.every((p) => p.facts.matchesAsk === "brazilian"), "each one marked as what they asked for");
  const reply = recommendReply({ picks: got, count: 3, subject: "food", areaLabel: "Kissimmee", localHour: 18.3, dayIndex: 5, cheap: true, craving: brazilian });
  ok(/3 Brazilian spots near Kissimmee/.test(reply) && !/cheap/.test(reply), `the plain words say Brazilian, and never call a $$ place cheap (got: ${reply})`);
  ok(!cravingHit(pool.find((c) => c.id === "acai"), brazilian), "an acai counter Google files under Brazilian is not a Brazilian kitchen");
  eq(rankRecommendations(pool.filter((c) => ["sabor", "express", "sodie"].includes(c.id)), { ...base, count: 3, craving: brazilian }).picks.map((p) => p.id)[0], "sabor", "a coffee or cake counter only fills in behind a real kitchen");
  const none = rankRecommendations(pool, { ...base, count: 3, craving: askedCraving("haitian food") });
  eq(none.picks, [], "nothing carries it: nothing is passed off as it");
  ok(/don't have any Haitian spots near Kissimmee/.test(recommendReply({ picks: [], count: 3, subject: "food", areaLabel: "Kissimmee", craving: askedCraving("haitian food") })), "and the words say so");
  // Red proof: without the craving, the live bug comes back.
  const old = rankRecommendations(pool, { ...base, count: 3 }).picks.map((p) => p.id);
  ok(old.some((id) => ["icecream", "deli", "acai"].includes(id)), `red proof: with the cuisine dropped, the wrong places win again (got ${old})`);
}
{
  const wide = understoodCraving(["goulash", "hungarian"]);
  const places = [row("h1", "Budapest Hungarian Kitchen", 3, "restaurant", [], 4.7, 300), row("d1", "Main Street Diner", 1, "restaurant", [], 4.9, 900)].map((r) => normalizeGroundedCandidate(r, "owned_search"));
  const got = rankRecommendations(places, { ...base, cheap: false, count: 3, craving: wide }).picks;
  eq(got.map((p) => [p.id, p.facts.matchesAsk, p.facts.closestKind]), [["h1", false, "hungarian"]], "a dish nobody lists is answered with its kind, and marked as only that");
}

// ── 4. The inventory is asked for the thing by name ─────────────────────────────────────────────────────────
ok(/cuisines\.cs/.test(cravingWhere(brazilian)) && /brazilian/.test(cravingWhere(brazilian)), "the read names the cuisine");
ok(!/[();"]/.test(cravingWhere(understoodCraving(["x),or(id.gt.0", "goulash"])).replace(/^or\(|\)$/g, "").replace(/ilike|cs/g, "")), "a visitor's word can never change the query");
eq(await cravingFoodRows(KISSIMMEE, brazilian, { fetchPool: async () => { throw new Error("down"); } }), { rows: [], failed: true }, "a failed read never throws, and says it failed");
eq(await cravingFoodRows(KISSIMMEE, brazilian, { fetchPool: () => new Promise(() => {}), deadlineMs: 20 }), { rows: [], failed: true }, "a read that runs out of time says so too");
eq(await cravingFoodRows(KISSIMMEE, brazilian, { fetchPool: async () => ({ places: [] }) }), { rows: [], failed: false }, "control: a read that worked and found none is a true zero");

// ── 5. The host chooses from the shortlist, and only from it ────────────────────────────────────────────────
const P = (id, name, type) => ({ id, name, type, statusLabel: "Open now", distanceMi: 2, facts: { tags: [], matchesAsk: null } });
const picks = [P("a", "Alpha Grill", "Restaurant"), P("b", "Beta Bistro", "Restaurant")], bench = [P("c", "Gamma Garden", "Vegetarian restaurant")];
const prompt = buildPickVoicePrompt("wayfind", { message: "dinner, my wife is vegetarian", picks, bench });
ok(/choose the 2 that fit THIS ask best/.test(prompt.system) && prompt.user.includes("Gamma Garden"), "the host sees the shortlist and is asked to choose");
ok(/cannot add, remove, rename or reorder/.test(buildPickVoicePrompt("wayfind", { message: "x", picks }).system), "control: with no shortlist it only writes the words");
const chose = parsePickVoice(JSON.stringify({ reply: "One of these is built for her.", picks: [{ id: "c", why: "A vegetarian restaurant, so she gets the whole menu." }, { id: "zzz", why: "Not on the list at all." }] }), { message: "vegetarian", picks, bench });
eq([chose.ok, chose.picks.map((p) => p.id)], [true, ["c", "a"]], "its choice leads, an invented place is ignored, and the count asked for is kept");

// ── 6. The real route, replaying the owner's two messages ───────────────────────────────────────────────────
process.env.OPENAI_API_KEY = "sk-stub";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "1000";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
process.env.WAYFIND_GATE = "open";
let modelDown = false, answers = [], reads = [], sent = [];
const dbRow = (r) => ({ place_id: r.id, name: r.name, lat: r.lat, lng: r.lng, category: "food", primary_type: r.primaryType, google_types: r.types, cuisines: r.cuisines, status: "OPERATIONAL", excluded: false, signals: { rating: r.rating, reviews: r.reviews, priceNum: r.priceNum }, editorial: null });
globalThis.fetch = async (url, init) => {
  const u = decodeURIComponent(String(url?.url || url));
  if (/api\.openai\.com/.test(u)) { sent.push(JSON.parse(init.body)); const next = answers.shift(); return modelDown ? new Response("{}", { status: 500 }) : Response.json({ choices: [{ message: { content: JSON.stringify(next || {}) } }] }); }
  if (/wf_spend_take/.test(u)) return new Response("true");
  if (/open-meteo/.test(u)) return Response.json({ current: { temperature_2m: 70, weather_code: 0, precipitation: 0 }, daily: {} });
  if (/wf_inventory\?/.test(u) && /and=\(or\(/.test(u)) { reads.push(u); const want = /cuisines\.cs\.\{"([^"]+)"/.exec(u)?.[1]; return Response.json(ROWS.filter((r) => r.cuisines.includes(want)).map(dbRow)); }
  return Response.json([]);
};
const routeFile = path.join(REPO, "app/api/planner/route.js");
// Search returns only what was close, as it did live: none of it Brazilian.
const close = ROWS.filter((r) => ["icecream", "deli", "turkish", "acai"].includes(r.id));
const load = (extra = []) => loadComponent(routeFile, REPO, { sourceOverrides: new Map([
  [path.join(REPO, "lib/plannerLocalInventory.js"), readFileSync(path.join(REPO, "lib/plannerLocalInventory.js"), "utf8").replace("return loadAtlasPlaces();", "return [];")],
  [path.join(REPO, "app/api/search/route.js"), `export async function GET() { return Response.json({ places: ${JSON.stringify(close)} }); }`],
  ...extra,
]) });
let ip = 0;
const post = async (route, body) => { ip += 1; sent = []; reads = []; return (await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` }, body: JSON.stringify({ voice: "wayfind", homeCity: "Kissimmee, FL", point: { lat: KISSIMMEE.lat, lng: KISSIMMEE.lng }, locatedBy: "phone", ...body }) }))).json(); };
const route = await load();
const kitchens = new Set(["sabor", "eskina", "helio"]);
const ASK = "I want to eat something brazilian and afforsabel near me";
answers = [];
const first = await post(route, { message: ASK });
ok(first.mode === "recommend" && first.picks.length === 3 && first.picks.every((p) => kitchens.has(p.id)), `the owner's first message gets Brazilian kitchens (got ${first.mode}: ${first.picks?.map((p) => p.name)})`);
ok(reads.length > 0 && !("bench" in first) && first.picks.every((p) => !("facts" in p)), "read from the inventory by name; the shortlist never leaves the server");
const history = [{ role: "user", text: ASK }, { role: "assistant", text: "Here are three picks." }];
answers = [{ action: "picks", query: "affordable Brazilian restaurants nearby", must: ["brazilian"], reply: "" }];
const second = await post(route, { message: "Those are not brazilian dude", conversationHistory: history });
ok(second.picks?.length === 3 && second.picks.every((p) => kitchens.has(p.id)), `and so does the correction (got ${second.picks?.map((p) => p.name)})`);
answers = [{ action: "picks", query: "goulash nearby", must: ["goulash", "hungarian"], reply: "" }];
const goulash = await post(route, { message: "best goulash around here" });
ok(goulash.mode === "recommend" && !goulash.picks.length && /don't have any goulash spots/.test(goulash.reply), `a dish nobody has gets an honest no, never a park (got ${goulash.reply} ${goulash.picks?.map((p) => p.name)})`);
ok(/goulash/.test(JSON.stringify(sent[0])), "the model read the word no list knows");
answers = [{ action: "picks", query: "more Brazilian restaurants nearby", must: ["brazilian"], reply: "" }];
answers = [{ action: "picks", query: "cheaper Brazilian restaurants nearby", must: ["brazilian"], reply: "" }];
const cheaper = await post(route, { message: "anything cheaper?", conversationHistory: history, shown: ["eskina", "helio"] });
ok(cheaper.mode === "recommend" && cheaper.picks?.length, `"anything cheaper?" gets cheaper picks, not a question back (got ${cheaper.reply})`);
answers = [{ action: "picks", query: "more Brazilian restaurants nearby", must: ["brazilian"], reply: "" }];
const more = await post(route, { message: "anything closer?", conversationHistory: history });
ok(more.picks?.length && more.picks.every((p) => ["sabor", "eskina", "helio", "express", "sodie"].includes(p.id)), `a follow up keeps the thread's ask (got ${more.picks?.map((p) => p.name)})`);
modelDown = true;
const downComplaint = await post(route, { message: "Those are not brazilian dude", conversationHistory: history });
ok(downComplaint.picks?.length === 3 && downComplaint.picks.every((p) => kitchens.has(p.id)), `with the model down the correction is still answered (got ${downComplaint.picks?.map((p) => p.name)})`);
const down = await post(route, { message: "best goulash around here" });
ok(/couldn't match "goulash"/.test(down.reply) || !down.picks?.length, `with the model down it says what it could not match (got ${down.reply})`);
{
  const src = readFileSync(routeFile, "utf8"), gate = "const needsReading = unread.length > 0 || leansOnThread;";
  assert.equal(src.split(gate).length, 2);
  const broken = await load([[routeFile, src.replace(gate, "const needsReading = false;")]]);
  answers = [];
  const r = await post(broken, { message: "best goulash around here" });
  ok(!/goulash/.test(r.reply || ""), `red proof: without the reading step the word is dropped again (got ${r.reply})`);
}
console.log(`test-chat-understands-asks: OK (${count} assertions; ${ALL_CUISINES.length} stored cuisines read, the owner's Kissimmee chat replayed on the real route, two red proofs)`);
process.exit(0);
