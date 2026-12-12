#!/usr/bin/env node
// scripts/test-planner-conversation.mjs: the host holds a conversation (owner 2026-12-07: typed "What can u do?"
// to Santa from Parrish and got "Your Parrish plan starts with The Daily Brew Station at 10:30 AM" and a three day
// itinerary. "It is not capable of holding a conversation... not simply build an itinerary and ignore the user").
//
// Root cause locked here: /api/planner sent every message no word pattern claimed to "build a trip". Now such a
// turn is a conversation: the model answers it, and a plan is built only when the visitor asks for one.
//   1. the reader: which turns are talk, which keep their own path (positive and negative controls)
//   2. the model's answer is parsed strictly; a bad one falls back to a hand written line, never a plan
//   3. the REAL /api/planner route (network stubbed, zero spend): the owner's exact message, small talk, a
//      question holding a plan word, the model choosing picks, the model being down, and real plan asks still planning
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  isConversationTurn, isQuestion, isPlanInput, isUnhappy, parseConversationAnswer, conversationFallback,
  conversationSystem, conversationUser, draftForConversation,
} from "../lib/plannerConversation.js";
import { parsePlannerCity, parsePlannerDates } from "../lib/plannerParse.js";
import { readAsk } from "../lib/plannerAsk.js";
import { isPlannerIntent } from "../lib/plannerParse.js";
import { classifySantaMessage } from "../lib/santaIntent.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const ok = (cond, msg) => { n += 1; if (!cond) fails.push(msg); };
const read = (f) => readFileSync(path.join(REPO, f), "utf8");
const TODAY = "2026-12-07";
const OWNER = "What can u do?";

// ── 1. the reader ────────────────────────────────────────────────────────────────────────────────────────
const turn = (message, extra = {}) => {
  const askKind = readAsk(message, { plannerIntent: isPlannerIntent(message) }).kind;
  const d = parsePlannerDates(message, TODAY);
  const namesWhen = Boolean(d.explicit || d.dayCount || (d.days || []).length) || /\b(?:tonight|today|tomorrow|this\s+(?:morning|afternoon|evening|weekend|week)|right\s+now)\b/i.test(message);
  return isConversationTurn({
    askKind, routedKind: classifySantaMessage(message, { today: TODAY }).kind, message,
    planInput: isPlanInput({ message, askKind, namesCity: Boolean(parsePlannerCity(message)), namesWhen }),
    ...extra,
  });
};
for (const talk of [OWNER, "hi", "lol", "who are you", "im bored", "yes", "sure do it", "thats not what i asked",
  "tell me about wayfind", "how does this work", "are you a real person", "is parrish nice?",
  "why did you give me an itinerary", "can you make me an itinerary?"]) {
  ok(turn(talk) === true, `"${talk}" is a conversation turn`);
}
for (const [notTalk, why] of [
  ["Plan my Saturday", "a plan command"],
  ["build me a 3 day trip to Tampa", "a plan command"],
  ["Tampa this weekend, two adults, Christmas lights and great food", "a trip brief"],
  ["one dinner spot", "a picks ask"],
  ["Something to eat mear by that is quick bite", "a picks ask"],
  ["book me a table for 4 tonight at 7", "a table"],
  ["Tampa", "a city is planning input"],
  ["3 days", "a length is planning input"],
  ["What can we do tonight in Parrish?", "a city and a time are planning input"],
  ["whats happening this weekend", "a time is planning input"],
]) ok(turn(notTalk) === false, `"${notTalk}" keeps its own path (${why})`);
ok(turn("tomorrow", { dateOnlyReply: true }) === false, "a bare date reply keeps its path");
ok(turn("lol nice", { hasDraft: true }) === true, "talk stays talk while a draft is open");
ok(turn("make it shorter", { hasDraft: true }) === false, "an edit of the open draft is not talk");
ok(turn("hmm", { hasDraft: true, editsDraft: true }) === false, "the draft editor's own reader wins");
ok(turn("hi", { budgetTurn: true }) === false && turn("hi", { editsTrip: true }) === false, "budget and saved trip turns keep their paths");
ok(turn("") === false, "an empty message is nothing");
ok(isQuestion("why this") && isQuestion("really?") && !isQuestion("plan my day"), "questions are read by their first word or a question mark");
ok(isPlanInput({ message: "Tampa", namesCity: true }) && isPlanInput({ message: "is it fun tonight?", namesWhen: true }) && !isPlanInput({ message: "is parrish nice?", namesCity: true }) && !isPlanInput({ message: "hi" }),
  "a city or a time is planning input; a bare question about a place is talk");

// ── 2. the model's answer ────────────────────────────────────────────────────────────────────────────────
const chat = parseConversationAnswer('{"action":"chat","reply":"I find dinner, tickets and day plans. Try asking for one taco spot."}');
ok(chat && chat.action === "chat" && /taco spot/.test(chat.reply), "a chat answer is read");
ok(parseConversationAnswer('Sure! {"action":"picks","query":"3 fun things to do tonight","reply":"ignored"}')?.query === "3 fun things to do tonight", "a picks answer carries the plain ask, even with words around the JSON");
ok(parseConversationAnswer('{"action":"picks","query":"3 fun things"}').reply === "", "a picks answer never carries the model's own words to the visitor");
ok(parseConversationAnswer('{"action":"plan","reply":""}')?.action === "plan" && parseConversationAnswer('{"action":"reserve"}')?.action === "reserve", "plan and reserve are read");
for (const bad of ["", '{"action":"teleport","reply":"x"}', '{"action":"chat","reply":""}', '{"action":"picks","query":""}', '{"action":"chat","reply":"{inject}"}', "{not json}"]) {
  ok(parseConversationAnswer(bad) === null, `an unusable answer is refused: ${JSON.stringify(bad)}`);
}
ok(!/[–—]/.test(parseConversationAnswer('{"action":"chat","reply":"Dinner — or tickets, your call today."}').reply), "dashes never reach the visitor");
ok(parseConversationAnswer("Dinner picks, tickets and day plans. What sounds good?")?.action === "chat", "plain words with no JSON are a chat reply");
ok(isUnhappy("thats not what i asked") && isUnhappy("why did you give me an itinerary") && isUnhappy("you ignored me") && !isUnhappy("what can u do") && !isUnhappy("hi"), "a complaint is recognised, with negative controls");
const offline = conversationFallback("santa", OWNER);
ok(/dinner|eat|food/i.test(offline) && /ticket/i.test(offline) && /table/i.test(offline) && /plan/i.test(offline), "with no model, the owner's question is still answered with what Santa does");
ok(conversationFallback("santa", OWNER, [offline]) !== offline, "asked twice with no model, he does not say the same line twice");
const owned = conversationFallback("santa", "thats not what i asked");
ok(/missed/.test(owned) && conversationFallback("santa", "thats not what i asked", [owned]) !== owned, "with no model, a complaint is owned once and not repeated");
const system = conversationSystem("santa", { city: "Parrish", clock: "Monday 5:50 AM", daysToChristmas: 18 });
ok(/Never answer a question with a plan/.test(system) && /in or near Parrish/.test(system) && /never ask where they are/.test(system) && /Monday 5:50 AM/.test(system) && /Never reuse an opening/.test(system) && /Never invent a place/.test(system),
  "the prompt forbids a plan for a question, knows the city and the time, forbids repeats and invented facts");
ok(system.includes("Return ONLY JSON") && system.includes("picks: they want places"), "the prompt offers the actions and asks for JSON");
const textOnly = ["Return ONLY the reply text", "You have no listings in this turn"];
ok(textOnly.every((line) => !system.includes(line)), "the talk turn's two text-only lines are replaced by the actions");
ok(/open plan changed/.test(conversationSystem("santa", {}, { hasDraft: true })), "with a draft open the plan action means changing it");
const user = JSON.parse(conversationUser({ today: TODAY, dayPart: "morning", weather: { tempF: 61, words: "clear" }, history: [{ role: "assistant", text: "hello" }], message: OWNER }));
ok(user.dayPart === "morning" && user.weatherNow.tempF === 61 && user.message === OWNER && user.history.length === 1, "the model is told the time of day, the weather and the chat so far");
ok(draftForConversation({ city: "Tampa", days: [{ date: TODAY, stops: [{ name: "Fixture Cafe", slotLabel: "9 AM", id: "x", lat: 1 }] }] }).days[0].stops[0].time === "9 AM" && draftForConversation(null) === null, "the open draft is passed as names and times only");

// ── 3. the real route ────────────────────────────────────────────────────────────────────────────────────
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL", "OPENAI_API_KEY"]) delete process.env[k];
  process.env.OPENAI_API_KEY = "sk-test-not-real-0000000000000000000000000000";
  process.env.OPENAI_MONTHLY_REQUEST_CAP = "50";
  process.env.WAYFIND_GATE = "open";
  process.env.SUPABASE_URL = "https://stub.supabase.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
  let modelCalls = 0;
  let modelSaw = null;
  let modelAnswer = null; // null = the provider is down
  globalThis.fetch = async (url, init) => {
    const u = String(url && url.url ? url.url : url);
    if (/api\.openai\.com/.test(u)) {
      modelCalls += 1;
      try { modelSaw = JSON.parse(init.body); } catch { modelSaw = null; }
      if (modelAnswer == null) return new Response(JSON.stringify({ error: { message: "down" } }), { status: 500 });
      return new Response(JSON.stringify({ choices: [{ message: { content: typeof modelAnswer === "string" ? modelAnswer : JSON.stringify(modelAnswer) } }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (/wf_spend_take/.test(u)) return new Response("true", { status: 200 });
    if (/open-meteo/.test(u)) return new Response(JSON.stringify({ current: { temperature_2m: 61, weather_code: 0, precipitation: 0 }, daily: { precipitation_probability_max: [5] } }), { status: 200 });
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const fixture = [
    ["fixture-cafe", "Fixture Cafe", "cafe"], ["fixture-diner", "Fixture Diner", "restaurant"], ["fixture-grill", "Fixture Grill", "restaurant"],
    ["fixture-park", "Fixture Park", "park"], ["fixture-museum", "Fixture Museum", "museum"], ["fixture-arcade", "Fixture Arcade", "amusement_center"],
  ].map(([id, name, primaryType]) => ({ id, name, primaryType, city: "Parrish", state: "FL", lat: 27.587, lng: -82.425, wfScore: 9.1 }));
  const atlasSource = read("lib/plannerLocalInventory.js").replace("return loadAtlasPlaces();", "return [];");
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO, {
    sourceOverrides: new Map([
      [path.join(REPO, "lib/plannerLocalInventory.js"), atlasSource],
      [path.join(REPO, "app/api/search/route.js"), `
        const places = ${JSON.stringify(fixture)};
        export async function GET() { return Response.json({ places }); }
      `],
    ]),
  });
  let ip = 0;
  const post = async (body) => { ip += 1; modelCalls = 0; modelSaw = null; const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${ip}` }, body: JSON.stringify(body) })); return res.json(); };
  const HOME = { voice: "santa", homeCity: "Parrish, FL", point: { lat: 27.587, lng: -82.425 } };
  const PLAN_LINE = /plan starts with/i;
  ok(PLAN_LINE.test("Your Parrish plan starts with The Daily Brew Station at 10:30 AM."), "control: the itinerary probe matches the reply the owner got");
  const noPlan = (j) => j.ok && !("proposedPlan" in j) && j.mode !== "propose_trip" && !PLAN_LINE.test(String(j.reply || ""));

  // The owner's exact turn, from Parrish, with the greeting before it.
  modelAnswer = { action: "chat", reply: "Plenty! I find dinner spots, things to do, Christmas tickets and tables near Parrish, or build you a day plan. Try: one great breakfast spot." };
  const owner = await post({ ...HOME, message: OWNER, conversationHistory: [{ role: "assistant", text: "The sleigh is parked. ✨ Need a dinner pick, Christmas tickets, or a trip plan?" }] });
  ok(noPlan(owner) && owner.mode === "clarify" && owner.answerKind === "talk" && /breakfast spot/.test(owner.reply) && modelCalls === 1,
    `"${OWNER}" from Parrish is answered in words, with no itinerary (got mode ${owner.mode}: "${owner.reply}")`);
  const sent = modelSaw && JSON.stringify(modelSaw.messages);
  ok(sent && /Never answer a question with a plan/.test(sent) && /in or near Parrish/.test(sent) && /Their local time is/.test(sent) && /weatherNow/.test(sent) && /sleigh is parked/.test(sent),
    "the model was given the rule, the visitor's city, the local time, the weather and the chat so far");

  for (const talk of ["hi", "lol", "are you a real person", "why did you give me an itinerary", "thats not what i asked"]) {
    modelAnswer = { action: "chat", reply: "Fair question. Tell me what you need and I will stick to exactly that." };
    const j = await post({ ...HOME, message: talk });
    ok(noPlan(j) && j.mode === "clarify" && modelCalls === 1, `"${talk}" gets a conversation reply, never an itinerary (got ${j.mode})`);
  }

  // The model reads loose words as an ask for places: Wayfind fetches the real ones, the model names none.
  modelAnswer = { action: "picks", query: "3 fun things to do", reply: "Go to Made Up Fun Land" };
  const bored = await post({ ...HOME, message: "im bored" });
  ok(noPlan(bored) && bored.mode === "recommend" && Array.isArray(bored.picks) && bored.picks.length > 0 && bored.picks.every((p) => String(p.id).startsWith("fixture-")) && !/Made Up/.test(JSON.stringify(bored)),
    `"im bored" becomes real Wayfind picks, and the model's own place name never reaches the visitor (got ${bored.mode}, ${bored.picks?.length} picks)`);

  // The model says the visitor wants a table.
  modelAnswer = { action: "reserve" };
  const table = await post({ ...HOME, message: "yes do that for me" });
  ok(table.ok && table.mode === "reserve", `the model can hand a turn to the table helper (got ${table.mode})`);

  // The provider is down: still an answer, still no itinerary.
  modelAnswer = null;
  const down = await post({ ...HOME, message: OWNER });
  ok(noPlan(down) && down.mode === "clarify" && down.source === "deterministic" && /ticket/i.test(down.reply) && /table/i.test(down.reply) && down.fallbackReason,
    `with the model down, "${OWNER}" is still answered with what Santa can do (got "${down.reply}")`);
  const downTalk = await post({ ...HOME, message: "lol" });
  ok(noPlan(downTalk) && downTalk.mode === "clarify", "with the model down, small talk never becomes an itinerary");

  // A garbage model answer is refused, and the hand written line is used.
  modelAnswer = "{\"action\":\"teleport\",\"reply\":\"Your Parrish plan starts with The Daily Brew Station at 10:30 AM.\"}";
  const garbage = await post({ ...HOME, message: OWNER });
  ok(noPlan(garbage) && garbage.source === "deterministic" && garbage.fallbackReason === "unusable_reply", "a model answer that is not the agreed shape is never shown");
  // A line the host already said is never sent twice.
  const SAID = "Plenty! I find dinner spots and day plans near you.";
  modelAnswer = { action: "chat", reply: SAID };
  const echo = await post({ ...HOME, message: "ok cool", conversationHistory: [{ role: "assistant", text: SAID }] });
  ok(echo.reply !== SAID && echo.fallbackReason === "unusable_reply", "a model reply the host already said in this chat is dropped");

  // Talk while a draft is open leaves the draft alone.
  modelAnswer = { action: "chat", reply: "Ha, thanks. Your plan is right here whenever you want to change a stop." };
  const withDraft = await post({ ...HOME, message: "lol you are funny", proposedPlan: { city: "Parrish", startDate: TODAY, endDate: TODAY, days: [{ date: TODAY, stops: [{ id: "fixture-cafe", slotLabel: "9 AM" }] }] } });
  ok(withDraft.ok && withDraft.mode === "clarify" && !("proposedPlan" in withDraft) && !("revisionStatus" in withDraft), `talk with a draft open is answered and the draft is untouched (got ${withDraft.mode || withDraft.code})`);

  // Controls: asks the readers already understand never pay for the conversation step.
  modelAnswer = { action: "chat", reply: "This must never be used for a picks ask." };
  const picks = await post({ ...HOME, message: "one dinner spot" });
  // Owner 2026-12-11: the host now writes the WORDS of a recommendation (one call, lib/plannerPickVoice.js). The
  // conversation step is still never paid for, its answer is never used, and the reply stays the plain one because
  // a conversation shaped answer is not valid recommendation words.
  ok(picks.ok && picks.mode === "recommend" && modelCalls <= 1 && !String(picks.reply).includes("This must never be used") && picks.wordsBy !== "model",
    `a plain picks ask skips the conversation step: at most the one words call, and its chat shaped answer is not used (got ${picks.mode}, ${modelCalls}, ${picks.reply})`);
  const book = await post({ ...HOME, message: "book me a table for 4 tonight at 7" });
  ok(book.ok && book.mode === "reserve" && modelCalls === 0, "a table ask still goes to Reserve with no model call");

  // Control: a real plan request still plans (the conversation step is skipped; the plan model is called instead).
  modelAnswer = "not a plan";
  const plan = await post({ ...HOME, message: "Plan my Saturday in Parrish" });
  ok(plan.ok && plan.mode !== "clarify" && !/What can|I want to get this right/.test(String(plan.reply || "")) && (plan.mode === "propose_trip" || plan.mode === "empty_inventory"),
    `a plan command still goes to the plan builder (got ${plan.mode})`);
  // Control: the model can say a polite question is a plan request, and then the plan builder runs.
  let step = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url && url.url ? url.url : url);
    if (/api\.openai\.com/.test(u)) { step += 1; modelAnswer = step === 1 ? { action: "plan" } : "not a plan"; }
    return realFetch(url, init);
  };
  const polite = await post({ ...HOME, message: "can you make me an itinerary?" });
  ok(polite.ok && step >= 1 && (polite.mode === "propose_trip" || polite.mode === "empty_inventory"), `"can you make me an itinerary?" is read by the model and still planned (got ${polite.mode})`);
  globalThis.fetch = realFetch;
  // And a yes to an offered plan is a plan, because the model read the chat.
  step = 0;
  globalThis.fetch = async (url, init) => {
    const u = String(url && url.url ? url.url : url);
    if (/api\.openai\.com/.test(u)) { step += 1; modelAnswer = step === 1 ? { action: "plan" } : "not a plan"; }
    return realFetch(url, init);
  };
  const yes = await post({ ...HOME, message: "yes", conversationHistory: [{ role: "assistant", text: "Shall I build you a full day in Parrish?" }] });
  ok(yes.ok && (yes.mode === "propose_trip" || yes.mode === "empty_inventory"), `a yes to an offered plan builds the plan (got ${yes.mode})`);
}

// ── 4. wiring: the conversation step sits in front of the plan builder ────────────────────────────────────
{
  const src = read("app/api/planner/route.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const gate = src.indexOf("if (conversationTurn && !(hasRawDraft && !replanningDate))");
  const build = src.indexOf("const parseRequest = (text) => parsePlannerRequest(text");
  ok(gate > 0 && build > gate, "the conversation step runs before the plan parse");
  ok((src.match(/await converse\(/g) || []).length === 2, "the conversation step covers both the open draft path and the new plan path");
}

if (fails.length) {
  console.error(`test-planner-conversation: ${fails.length} of ${n} FAILED`);
  for (const f of fails) console.error("  FAIL: " + f);
  process.exit(1);
}
console.log(`test-planner-conversation: OK (${n} assertions; the owner's "What can u do?" is answered in words, talk never becomes an itinerary, plan, picks and table asks keep their paths)`);
