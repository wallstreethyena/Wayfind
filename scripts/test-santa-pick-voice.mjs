#!/usr/bin/env node
// scripts/test-santa-pick-voice.mjs: the host writes the recommendation reply, from real Wayfind facts only.
//
// Owner 2026-12-09: a recommendation came back as "Here are 2 restaurants near Parrish that are open now. It's
// Wednesday 8:32 PM, 80° and partly cloudy." with a bare name and "Open now" per card. Owner 2026-12-11: "have the
// AI write the recommendation replies too, using only real Wayfind facts for each pick."
//
// Calls the REAL lib/plannerPickVoice.js checker and the REAL /api/planner route (network stubbed, zero spend):
//   - a grounded model answer becomes the reply and a why line on every card;
//   - an answer with an invented number, an invented name, a claim Wayfind cannot back, or one pick's facts used on
//     another pick is thrown away and the plain reply is kept, labelled with the reason;
//   - no model, the cap, or a rate limit never fails a recommendation;
//   - the server's fact sheet (`facts`) never leaves in the response;
//   - RED PROOF: with the checker's verdict ignored, an invented dish reaches the visitor.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { loadComponent } from "./lib/jsxLoad.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const ok = (cond, msg) => { n += 1; if (!cond) fails.push(msg); };

for (const k of [
  "ANTHROPIC_API_KEY", "LLM_API_KEY", "ANTHROPIC_MONTHLY_REQUEST_CAP",
  "OPENAI_API_KEY", "OPENAI_MONTHLY_REQUEST_CAP", "WAYFIND_GATE",
  "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY",
  "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN",
]) delete process.env[k];
process.env.NEXT_PUBLIC_POSTHOG_DISABLED = "1";

const V = await import("../lib/plannerPickVoice.js");

// ── 1. The checker, on a fixed facts sheet ──────────────────────────────────────────────────────────────────
const PICKS = [
  { id: "p1", name: "Oar & Iron", type: "Restaurant", city: "Parrish", statusLabel: "Open now", distanceMi: 1.4, score: 9.1,
    take: "Wood fired burgers and a big patio by the river.", facts: { price: "$$", free: false, tags: ["american", "burgers", "patio"], trending: true } },
  { id: "p2", name: "Casa Verde", type: "Restaurant", city: "Parrish", statusLabel: "Hours not listed, check before you go", distanceMi: 3.2, score: 8.4,
    take: null, facts: { price: null, free: false, tags: ["mexican", "tacos"], trending: false } },
];
const SCENE = V.sceneFacts({ areaName: "Parrish", clock: "Friday 8:05 PM", weather: { tempF: 75, words: "clear", wet: false } });
const MESSAGE = "im bored and hungry, what should i do tonight";
const ctx = { message: MESSAGE, scene: SCENE, picks: PICKS, said: [] };
const answer = (reply, whys) => JSON.stringify({ reply, picks: Object.entries(whys).map(([id, why]) => ({ id, why })) });

{
  const good = V.parsePickVoice(answer("Bored and hungry is a fixable combo. Two spots near Parrish, and it is a clear 75 out there.", {
    p1: "Wood fired burgers on a river patio, 1.4 miles away, 9.1 on Wayfind.",
    p2: "Tacos, 3.2 miles out. Hours are not listed, so check first.",
  }), ctx);
  ok(good.ok === true && good.whys.p1.includes("9.1") && good.whys.p2.includes("Tacos") && /Parrish/.test(good.reply), "a grounded answer passes: " + JSON.stringify(good));

  const dashed = V.parsePickVoice(answer("Two picks — both close. Go eat.", { p1: "Burgers on a patio — 1.4 miles away.", p2: "Tacos, 3.2 miles out." }), ctx);
  ok(/[–—]/.test("picks — both") && dashed.ok && !/[–—]/.test(dashed.reply + dashed.whys.p1), "control: the dash probe matches a dash, and dashes are removed from accepted words");

  const cases = [
    ["an invented score", answer("Two good ones near Parrish.", { p1: "A 9.8 on Wayfind with burgers." }), "number_not_in_facts"],
    ["an invented distance", answer("Both are within 6 miles.", { p1: "Burgers and a patio." }), "number_not_in_facts"],
    ["an invented dish name", answer("Two good ones near Parrish.", { p1: "Get the Smoked Brisket Melt on the patio." }), "name_not_in_facts"],
    ["an invented place in the reply", answer("Skip Olive Garden, these two near Parrish are better.", { p1: "Burgers and a patio." }), "name_not_in_facts"],
    ["one pick's facts on another pick", answer("Two good ones near Parrish.", { p2: "Trending on Wayfind with a river patio, 9.1." }), "number_not_in_facts"],
    ["a table claim", answer("Two good ones near Parrish.", { p1: "Burgers, and a table is available right now." }), "unsupported_claim"],
    ["a sold out claim", answer("Go now, it is nearly sold out.", { p1: "Burgers and a patio." }), "unsupported_claim"],
    ["a best in town claim", answer("These are the best in town.", { p1: "Burgers and a patio." }), "unsupported_claim"],
    ["not JSON", "Sure! Here are two picks.", "not_json"],
    ["a why that is too long", answer("Two good ones near Parrish.", { p1: "burgers ".repeat(30) }), "bad_why"],
    ["a chat shaped answer with no cards", JSON.stringify({ action: "chat", reply: "Sure thing, happy to help with that." }), "missing_why"],
  ];
  for (const [label, text, reason] of cases) {
    const r = V.parsePickVoice(text, ctx);
    ok(r.ok === false && r.reason === reason, `rejected: ${label} (got ${JSON.stringify(r)})`);
  }
  const natural = V.parsePickVoice(answer("Honestly, I'm jealous. Friday night near Parrish and I'll be stuck on a roof.", {
    p1: "American burgers, and Wayfind has it trending.", p2: "Mexican, with tacos on the list." }), ctx);
  ok(natural.ok === true, "ordinary capitals (I'm, I'll, a weekday, a cuisine from the tags) are not mistaken for invented names: " + JSON.stringify(natural));
  // A card the model skipped keeps its own plain line; the answer is not thrown away for it (live 2026-12-12).
  const partial = V.parsePickVoice(answer("Two good ones near Parrish.", { p1: "Burgers and a patio." }), ctx);
  const partialCards = partial.ok ? V.applyPickVoice(PICKS.map((p) => ({ ...p, fitReason: "About " + p.distanceMi + " mi from Parrish." })), partial.whys) : [];
  ok(partial.ok === true && partialCards[0].fitReason === "Burgers and a patio." && partialCards[1].fitReason === "About 3.2 mi from Parrish.", "one skipped card keeps its plain line and the rest of the answer is used");

  // Late at night with nothing confirmed open, the scene says so and the prompt tells the host to be straight about it.
  const late = V.sceneFacts({ areaName: "Parrish", clock: "Saturday 1:28 AM", localHour: 1.47, picks: [{ status: "unknown" }, { status: "unknown" }] });
  const evening = V.sceneFacts({ areaName: "Parrish", clock: "Friday 8:05 PM", localHour: 20.1, picks: [{ status: "open" }] });
  ok(late.lateNight === true && late.picksConfirmedOpenNow === 0 && !("lateNight" in evening), "the scene marks late night and how many picks are confirmed open; an evening is not late night");
  const tone = V.buildPickVoicePrompt("santa", { message: MESSAGE, scene: late, picks: PICKS, history: [] });
  ok(/kitchens are closed at this hour/.test(tone.system) && /joke or a playful jab about THEIR situation/.test(tone.system) && /never about a place/.test(tone.system) && /not a database row/.test(tone.system),
    "the prompt asks for humor about the visitor (never invented facts about a place), friend style why lines, and honesty late at night");
  const sheet = V.pickFacts({ id: "x", name: "Taqueria Maty", facts: { matchesAsk: "tacos" } });
  const off = V.pickFacts({ id: "y", name: "The Granary", facts: { matchesAsk: false } });
  ok(sheet.matchesWhatTheyAskedFor === "tacos" && off.matchesWhatTheyAskedFor === false && !("matchesWhatTheyAskedFor" in V.pickFacts({ id: "z", name: "Z", facts: { matchesAsk: null } })), "the fact sheet says whether a pick really is what they asked for");

  const repeat = V.parsePickVoice(answer("Two good ones near Parrish.", { p1: "Burgers and a patio." }), { ...ctx, said: ["Two good ones near Parrish."] });
  ok(repeat.ok === false && repeat.reason === "repeated_reply", "the same reply is never sent twice in one chat");
  const stray = V.parsePickVoice(answer("Two good ones near Parrish.", { p9: "A made up place.", p1: "Burgers and a patio.", p2: "Tacos, 3.2 miles out." }), ctx);
  ok(stray.ok && !("p9" in stray.whys) && stray.whys.p1, "a why for an id that is not a pick is dropped");

  const applied = V.applyPickVoice(PICKS, { p1: "Burgers and a patio." });
  ok(applied[0].fitReason === "Burgers and a patio." && applied.every((p) => !("facts" in p)) && applied[1].name === "Casa Verde", "the why goes on the card and the fact sheet is stripped");
  const prompt = V.buildPickVoicePrompt("santa", { message: MESSAGE, scene: SCENE, picks: PICKS, history: [] });
  ok(/FACTS ONLY/.test(prompt.system) && /cannot add, remove, rename or reorder/.test(prompt.system) && prompt.user.includes("Wood fired burgers") && prompt.user.includes('"wayfindScoreOutOf10":9.1') && prompt.user.includes(MESSAGE),
    "the prompt carries the rules, the visitor's words and each pick's own Wayfind facts");
}

// ── 2. The real route ───────────────────────────────────────────────────────────────────────────────────────
const net = { openai: [], openaiReply: null };
globalThis.fetch = async (url, init) => {
  const u = String(url && url.url ? url.url : url);
  if (/api\.openai\.com/.test(u)) { net.openai.push(JSON.parse(init.body)); return net.openaiReply(); }
  if (/api\.anthropic\.com/.test(u)) throw new Error("test-santa-pick-voice: no Anthropic call expected");
  if (/\/rpc\/wf_spend_take/.test(u)) return Response.json(true);
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};
const openAiReply = (content) => () => Response.json({ choices: [{ message: { content } }] });

const dir = mkdtempSync(path.join(tmpdir(), "wf-pick-voice-"));
const fixture = path.join(dir, "places.json");
const routeAbs = path.join(REPO, "app/api/planner/route.js");
const overrides = () => new Map([
  [path.join(REPO, "app/api/search/route.js"), `import { readFileSync } from "node:fs";
    export function GET() { return Response.json({ places: JSON.parse(readFileSync(${JSON.stringify(fixture)}, "utf8")) }); }`],
  [path.join(REPO, "lib/plannerLocalInventory.js"), `export const getFirstPartyAtlasPlaces = () => []; export const firstPartyCall = () => null;
    export const getPublishedChristmasResearchRows = () => []; export const inferFloridaCityFromAddress = () => null;`],
  [path.join(REPO, "app/api/christmas/browse/route.js"), "export const GET = () => Response.json({ cards: [] });"],
]);
const allDay = Array.from({ length: 7 }, (_, day) => ({ open: { day, hour: 0, minute: 0 }, close: { day, hour: 23, minute: 59 } }));
const hours = { periods: allDay, source: "editorial_curated", timezone: "America/New_York", verifiedAt: "2026-12-10T15:00:00Z" };
const base = { city: "Parrish", businessStatus: "OPERATIONAL", category: "restaurant", ownedHours: hours };
writeFileSync(fixture, JSON.stringify([
  { ...base, id: "fx-oar-iron", name: "Oar & Iron", lat: 27.59, lng: -82.43, rating: 4.7, reviews: 900, priceNum: 2, cuisines: ["american", "burgers"], why_go: "Wood fired burgers and a big patio by the river." },
  { ...base, id: "fx-casa-verde", name: "Casa Verde", lat: 27.60, lng: -82.41, rating: 4.5, reviews: 400, priceNum: 1, cuisines: ["mexican", "tacos"] },
]));
const route = await loadComponent(routeAbs, REPO, { sourceOverrides: overrides() });
let ipN = 0;
async function post(body, target = route) {
  ipN += 1;
  const res = await target.POST(new Request("https://www.gowayfind.com/api/planner", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `198.51.100.${ipN}` },
    body: JSON.stringify(body),
  }));
  return { status: res.status, json: await res.json() };
}
const ASK = { voice: "santa", contextCity: "Parrish", homeCity: "Parrish", point: { lat: 27.586, lng: -82.425 }, message: "im hungry, give me 2 restaurants" };

// No model at all: the recommendation still works, with the plain reply, and nothing leaks.
let plainReply = "";
{
  const r = await post(ASK);
  plainReply = r.json.reply || "";
  const names = (r.json.picks || []).map((p) => p.name).sort().join("|");
  ok(r.status === 200 && r.json.mode === "recommend" && names === "Casa Verde|Oar & Iron", `the fixture places are the picks (got ${r.json.mode}: ${names})`);
  ok(r.json.source === "deterministic" && r.json.fallbackReason === "not_configured" && net.openai.length === 0 && plainReply.length > 10, "no key: the plain reply, labelled, zero provider calls");
  ok((r.json.picks || []).length === 2 && r.json.picks.every((p) => !("facts" in p)), "the fact sheet never leaves the server");
}

process.env.OPENAI_API_KEY = "sk-openai-fixture";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "50";
process.env.WAYFIND_GATE = "open";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";

// A grounded answer: the model's words reach the visitor, one call, facts in the prompt.
{
  net.openai.length = 0;
  net.openaiReply = openAiReply(JSON.stringify({
    reply: "Hungry is the easiest problem I solve all day. Two solid kitchens near Parrish, pick your mood.",
    picks: [{ id: "fx-oar-iron", why: "Wood fired burgers and a big patio by the river." }, { id: "fx-casa-verde", why: "Tacos and Mexican plates, close by." }],
  }));
  const r = await post(ASK);
  ok(r.json.mode === "recommend" && r.json.wordsBy === "model" && r.json.source === "openai" && /easiest problem/.test(r.json.reply) && r.json.reply !== plainReply, `the model's reply is used (got ${r.json.source}/${r.json.fallbackReason}: ${r.json.reply})`);
  const byId = Object.fromEntries((r.json.picks || []).map((p) => [p.id, p]));
  ok(byId["fx-oar-iron"]?.fitReason === "Wood fired burgers and a big patio by the river." && byId["fx-casa-verde"]?.fitReason === "Tacos and Mexican plates, close by.", "each card carries its own why line");
  ok((r.json.picks || []).every((p) => !("facts" in p)) && net.openai.length === 1, `one model call, and no fact sheet in the response (calls ${net.openai.length})`);
  const sent = String(net.openai[0]?.messages?.[1]?.content || "");
  ok(sent.includes("Wood fired burgers and a big patio by the river.") && sent.includes("tacos") && sent.includes("im hungry"), "the model was given each pick's Wayfind note and tags, and the visitor's words");
}

// An invented dish: thrown away, the plain reply stays, labelled.
const INVENTED = JSON.stringify({
  reply: "Two solid kitchens near Parrish.",
  picks: [{ id: "fx-oar-iron", why: "Order the Truffle Lobster Melt, trust me." }, { id: "fx-casa-verde", why: "Tacos, close by." }],
});
{
  net.openai.length = 0;
  net.openaiReply = openAiReply(INVENTED);
  const r = await post(ASK);
  ok(r.json.mode === "recommend" && r.json.reply === plainReply && r.json.source === "deterministic" && r.json.fallbackReason === "ungrounded_words:name_not_in_facts" && !r.json.wordsBy,
    `an invented dish never reaches the visitor (got ${r.json.source}/${r.json.fallbackReason})`);
  ok(!JSON.stringify(r.json).includes("Truffle") && (r.json.picks || []).length === 2, "the invented words are nowhere in the response, and the picks are still there");
}

// The provider fails: the recommendation still answers.
{
  net.openaiReply = () => new Response("{}", { status: 500 });
  const r = await post(ASK);
  ok(r.json.mode === "recommend" && r.json.reply === plainReply && (r.json.picks || []).length === 2 && r.json.source === "deterministic" && r.json.fallbackReason, `a provider failure keeps the plain recommendation (got ${r.json.fallbackReason})`);
}

// RED PROOF: ignore the checker's verdict and the invented dish reaches the visitor.
{
  const src = readFileSync(routeAbs, "utf8");
  const gate = "if (!checked.ok) return { ...strip(result), fallbackReason: `ungrounded_words:${checked.reason}` };";
  ok(src.split(gate).length === 2, "the route has exactly one grounding gate for recommendation words");
  const libAbs = path.join(REPO, "lib/plannerPickVoice.js");
  const lib = readFileSync(libAbs, "utf8");
  const verdict = 'if (!corpus.includes(w)) return "name_not_in_facts";';
  ok(lib.split(verdict).length === 2, "the checker has exactly one name rule");
  const broken = await loadComponent(routeAbs, REPO, { sourceOverrides: new Map([...overrides(), [libAbs, lib.replace(verdict, "")]]) });
  net.openaiReply = openAiReply(INVENTED);
  const r = await post(ASK, broken);
  ok(JSON.stringify(r.json).includes("Truffle Lobster Melt") && r.json.wordsBy === "model", "without the name rule the invented dish reaches the visitor, so the rule is what stops it");
}

if (fails.length) {
  for (const f of fails) console.error("test-santa-pick-voice: FAIL: " + f);
  process.exit(1);
}
console.log(`test-santa-pick-voice: OK, ${n} assertions (checker with ${11} rejection cases; real /api/planner route, network stubbed; fallbacks; fact sheet never leaves; red proof with the name rule removed)`);
process.exit(0);
