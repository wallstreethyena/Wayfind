#!/usr/bin/env node
// scripts/test-santa-talks.mjs: the host talks when the visitor is talking, and plans only when asked.
//
// Owner 2026-12-06, live on gowayfind.com in Parrish: "What can uou do?" was answered with "Your Parrish plan
// starts with Restaurant iDalia at 5:30 PM" and an itinerary card. He also said the host "just says the same
// thing over and over" and does not feel like talking to an AI. Owner rule 2026-11-28: "an itinerary only when
// asked".
//
// Calls the REAL /api/planner route (network stubbed, zero spend) and the real lib modules:
//   - "What can you do?" with a known city builds NO plan and says what the host does;
//   - the model writes the reply with the chat so far, knows the city, and is told never to ask for it;
//   - a reply the host already gave is never sent twice (model echo is dropped, hand lines rotate);
//   - control: an explicit plan request still reaches the builder;
//   - RED PROOF: with the talk gate removed, the same message goes back to the trip builder.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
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

const net = { openai: [], openaiReply: null };
globalThis.fetch = async (url, init) => {
  const u = String(url && url.url ? url.url : url);
  if (/api\.openai\.com/.test(u)) { net.openai.push(JSON.parse(init.body)); return net.openaiReply(); }
  if (/api\.anthropic\.com/.test(u)) throw new Error("test-santa-talks: Santa's talk must not call Anthropic here");
  if (/\/rpc\/wf_spend_take/.test(u)) return Response.json(true);
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};
const openAiReply = (content) => () => Response.json({ choices: [{ message: { content } }] });

const P = await import("../lib/plannerPersona.js");
const T = await import("../lib/plannerTalk.js");
const routeAbs = path.join(REPO, "app/api/planner/route.js");
const route = await loadComponent(routeAbs, REPO);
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
const PARRISH = { voice: "santa", contextCity: "Parrish", homeCity: "Parrish", point: { lat: 27.586, lng: -82.425 } };
const OWNER_MESSAGE = "What can uou do?"; // his exact typo

// 1. The pure reader: talk is a message that asks for no plan and names no city and no time.
{
  const today = "2026-12-06";
  for (const m of [OWNER_MESSAGE, "What can you do?", "hi santa!", "who are you", "are you a real AI?", "I'm bored", "how are you"]) {
    ok(T.isTalkTurn({ message: m, today }) === true, `talk: ${m}`);
  }
  for (const m of ["Plan my day", "build me a weekend in Tampa", "Tampa", "tonight", "3 days", "What can we do tonight in Parrish?", "Dec 12 to 14 in Sarasota"]) {
    ok(T.isTalkTurn({ message: m, today }) === false, `planning input stays with the builder: ${m}`);
  }
  ok(T.isTalkTurn({ message: OWNER_MESSAGE, today, hasDraft: true }) === false && T.isTalkTurn({ message: OWNER_MESSAGE, today, routedKind: "reserve" }) === false
    && T.isTalkTurn({ message: OWNER_MESSAGE, today, askKind: "picks" }) === false, "an open draft, a table and a picks ask keep their own handlers");
  ok(P.asksWhatHostDoes(OWNER_MESSAGE) && P.asksWhatHostDoes("who are you") && P.asksWhatHostDoes("help")
    && !P.asksWhatHostDoes("what are you doing tonight") && !P.asksWhatHostDoes("plan my day") && !P.asksWhatHostDoes("hi"), "the what-can-you-do reader has positive and negative controls");
}

// 2. No model: the real route answers the owner's message with what the host does, and builds nothing.
let firstReply = "";
{
  const r = await post({ ...PARRISH, message: OWNER_MESSAGE });
  firstReply = r.json.reply || "";
  ok(r.status === 200 && r.json.mode === "clarify" && r.json.answerKind === "talk", `the owner's message is a talking turn (got ${r.json.mode}/${r.json.answerKind})`);
  ok(!r.json.proposedPlan && !r.json.picks && !/plan starts with|itinerary to save/i.test(firstReply), "no itinerary and no plan card for a question about the host");
  ok(/dinner|eat|food/i.test(firstReply) && /ticket/i.test(firstReply) && /plan/i.test(firstReply) && /table/i.test(firstReply), "the answer says what he does: food, tickets, tables and plans: " + firstReply);
  ok(!/which (?:florida )?city/i.test(firstReply) && !/[–—]|\s-\s/.test(firstReply), "he does not ask for a city he already knows, and uses no dashes");
  ok(r.json.source === "deterministic" && r.json.fallbackReason === "not_configured" && net.openai.length === 0, "no key: labelled hand written line, zero provider calls");
  // Asked again in the same chat: a different line.
  const again = await post({ ...PARRISH, message: "what can you do", conversationHistory: [{ role: "user", text: OWNER_MESSAGE }, { role: "assistant", text: firstReply }] });
  ok(again.json.answerKind === "talk" && again.json.reply && again.json.reply !== firstReply, "asked twice, he does not say the same line twice");
}

// 3. With the model: it writes the reply from the chat so far, knowing the city.
process.env.OPENAI_API_KEY = "sk-openai-fixture";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "7";
process.env.WAYFIND_GATE = "open";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
{
  net.openai.length = 0;
  const MODEL_TEXT = "Dinner picks, Christmas tickets, tables and full day plans — all near Parrish. What are you in the mood for?";
  // Positive control for the dash probe: it finds a dash in a literal, and the stubbed model reply has one.
  ok(/[\u2013\u2014]/.test("plans \u2014 all near Parrish") && /[\u2013\u2014]/.test(MODEL_TEXT) && !/[\u2013\u2014]/.test("plans, all near Parrish"),
    "control: the dash probe matches a dash, the stubbed model reply contains one, so its removal below is real");
  net.openaiReply = openAiReply(MODEL_TEXT);
  const history = [{ role: "assistant", text: "You’ve got Santa. 🎄 Tell me what sounds good and I’ll help you find it." }];
  const r = await post({ ...PARRISH, message: OWNER_MESSAGE, conversationHistory: history });
  ok(r.json.answerKind === "talk" && r.json.source === "openai" && !r.json.proposedPlan, `the model's reply is used (got ${r.json.source})`);
  ok(/Parrish/.test(r.json.reply) && !/[–—]/.test(r.json.reply), "the model's words reach the visitor with dashes removed: " + r.json.reply);
  ok(net.openai.length === 1, `exactly one model call for a talking turn (got ${net.openai.length})`);
  const sent = net.openai[0]?.messages || [];
  const system = String(sent[0]?.content || "");
  const user = String(sent[1]?.content || "");
  ok(/in or near Parrish/.test(system) && /never ask where they are/.test(system), "the model is told the city and told never to ask for it");
  ok(/Never reuse an opening, a joke, a pun, a question or an offer/.test(system) && /Do not build, describe or promise a plan/.test(system), "the model is told not to repeat itself and not to plan unasked");
  ok(!/ask which Florida city and what dates/.test(system), "the old always-ask-for-city-and-dates prompt is not used for talk");
  ok(user.includes(history[0].text) && user.includes(OWNER_MESSAGE), "the model sees the chat so far and the new message");

  // A model that echoes a line the host already said is dropped for a fresh hand written one.
  net.openai.length = 0;
  net.openaiReply = openAiReply(history[0].text);
  const echo = await post({ ...PARRISH, message: "ok", conversationHistory: history });
  ok(echo.json.answerKind === "talk" && echo.json.reply !== history[0].text && echo.json.source === "deterministic" && echo.json.fallbackReason === "unusable_reply",
    `an echoed line is never sent twice (got ${echo.json.source}/${echo.json.fallbackReason})`);
}

// 4. Control: asking for a plan still reaches the builder (never a talking turn).
{
  net.openaiReply = openAiReply("{}");
  const r = await post({ ...PARRISH, message: "Plan my day in Parrish tomorrow" });
  ok(r.status === 200 && r.json.answerKind !== "talk" && ["propose_trip", "empty_inventory"].includes(r.json.mode), `a plan request still plans (got ${r.json.mode}/${r.json.answerKind})`);
}

// 5. Lines do not repeat inside one chat.
{
  const lines = ["a", "b", "c"];
  ok(P.pickFreshLine(lines, "seed", []) === P.pickLine(lines, "seed"), "with nothing said it is the stable pick");
  ok(P.pickFreshLine(lines, "seed", ["b said earlier", "x a x"]) === "c", "it skips every line already said");
  ok(P.pickFreshLine(lines, "seed", ["a", "c", "b"]) === "a", "when all were said, the least recently said comes back");
  const santa = P.plannerPersona("santa");
  const stop = { name: "Restaurant iDalia", slotLabel: "5:30 PM" };
  const first = P.personaPlanReply("santa", { days: 1, city: "Parrish", stops: 1, seed: "x", firstStop: stop });
  const used = santa.planIntro.find((line) => first.startsWith(line));
  const second = P.personaPlanReply("santa", { days: 1, city: "Parrish", stops: 1, seed: "x", firstStop: stop, said: [first] });
  ok(used && !second.startsWith(used) && santa.planIntro.some((line) => second.startsWith(line)), "a second plan in one chat opens with a different line");
}

// 6. RED PROOF: remove the talk gate from the real route source and the owner's bug comes back.
{
  const src = readFileSync(routeAbs, "utf8");
  // 2026-12-07: the talk gate grew into the conversation step. 2026-12-23: corrections and judged turns joined it. 2027-01-01: asks with unread words.
  const gate = "const conversationTurn = talkTurn || correction || judged || needsReading || Boolean(followUp);";
  ok(src.split(gate).length === 2, "the route has exactly one talk gate");
  const mutant = src.replace(gate, "const conversationTurn = false;");
  ok(mutant !== src, "the mutation applied");
  const broken = await loadComponent(routeAbs, REPO, { sourceOverrides: new Map([[routeAbs, mutant]]) });
  net.openaiReply = openAiReply("{}");
  const r = await post({ ...PARRISH, message: OWNER_MESSAGE }, broken);
  ok(r.json.answerKind !== "talk" && ["propose_trip", "empty_inventory"].includes(r.json.mode), `without the gate the message goes back to the trip builder (got ${r.json.mode}/${r.json.answerKind})`);
}

if (fails.length) {
  for (const f of fails) console.error("test-santa-talks: FAIL: " + f);
  process.exit(1);
}
console.log(`test-santa-talks: OK, ${n} assertions (real /api/planner route, network stubbed; talk vs plan reader with controls; no repeated lines; red proof with the gate removed)`);
process.exit(0);
