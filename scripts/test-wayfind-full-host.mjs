#!/usr/bin/env node
// scripts/test-wayfind-full-host.mjs: Wayfind's chat can do everything Santa's could, and never sounds like him.
//
// 2026-12-31: the held allergies, the forecast, the dinner budget and the outing memory were all gated on
// `voice === "santa"`. Changing the host's name after Christmas would have quietly dropped them, an allergy warning
// included. lib/plannerPersona.js plannerFullHost() is now the gate. This CALLS the real /api/planner route (network
// stubbed, no keys, zero spend) with both hosts and compares what comes back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { hostSocialReply, personaTalkFallback, personaTalkSystem, plannerFullHost, plannerPersona } from "../lib/plannerPersona.js";
import { conversationSystem } from "../lib/plannerConversation.js";
import { heldFromThread, packPlannerThread } from "../lib/plannerArrival.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FESTIVE = /santa|sleigh|reindeer|\belf\b|elves|ho ho|christmas|🎅|🎄|🦌|🛷/i;
const TODAY = "2027-01-06";

ok(plannerFullHost("wayfind") && plannerFullHost("santa") && !plannerFullHost("boo"), "Wayfind and Santa have the whole chat; Boo keeps his short one");

ok(FESTIVE.test("I’ll park the sleigh here.") && !FESTIVE.test("I’m right here when you need me."), "control: the probe finds a Santa line and passes a plain one");

// 1. Words: every line Wayfind can say on its own, and every instruction the model gets in his voice.
{
  const p = plannerPersona("wayfind");
  const lines = Object.entries(p).flatMap(([, v]) => typeof v === "function"
    ? [v("Tampa", "Saturday", 3)].flat() : [v].flat()).map(String);
  for (const l of lines) ok(!FESTIVE.test(l), "Wayfind's own line has no Santa in it: " + l.slice(0, 80));
  for (const key of ["askCity", "findFood", "chooseFood", "noFit", "planAsk", "hello"]) ok(p[key], "Wayfind has a line for " + key);
  for (const m of ["what can you do", "hmm"]) ok(!FESTIVE.test(personaTalkFallback("wayfind", m)), "the no model reply is Wayfind's: " + m);
  ok(!FESTIVE.test(personaTalkSystem("wayfind", { city: "Tampa", daysToChristmas: 3 })) && !FESTIVE.test(conversationSystem("wayfind", { city: "Tampa" })), "the model is never told about Santa or Christmas when Wayfind hosts");
  ok(FESTIVE.test(personaTalkSystem("santa", {})), "positive control: the probe finds Santa in Santa's instructions");
  const said = [];
  for (let i = 0; i < 3; i += 1) { const j = hostSocialReply("tell me a joke", said.map((text) => ({ role: "assistant", text })), "wayfind"); ok(!FESTIVE.test(j), "a joke with no Santa: " + j); said.push(j); }
  eq(new Set(said).size, 3, "three jokes asked for, three different ones told");
  ok(!FESTIVE.test(hostSocialReply("no thanks", [], "wayfind")) && /sleigh/.test(hostSocialReply("no thanks", [])), "a no is taken in Wayfind's words; control: Santa's own line is unchanged");
}

// 2. The thread stored in the tab keeps the outing (and the allergy on it) for Wayfind too.
{
  const pack = (voice) => packPlannerThread({ voice, city: "Sarasota", messages: [{ role: "user", text: "hi" }], outing: { city: "Sarasota", held: { allergies: ["shellfish"], refused: [] } }, now: 1 });
  eq(pack("wayfind").outing?.held?.allergies, ["shellfish"], "a reload keeps the allergy in Wayfind's chat");
  const later = (thread, who) => heldFromThread(thread, who, 1000);
  eq(later({ ...pack("wayfind"), savedAt: 1 }, null)?.allergies, ["shellfish"], "a question after a page load, or from another city, can still read the allergy");
  ok(!later({ ...pack("wayfind"), savedAt: 1, authUserId: "someone" }, "else") && !later(null, null), "control: never another person's, never invented");
  const sheet = readFileSync(path.join(REPO, "app/components/WayfindPlannerSheet.js"), "utf8");
  const keep = sheet.indexOf("const ruledOut = detail.resetSession === true"), wipe = sheet.indexOf("if (reset) resetSession();", keep), back = sheet.indexOf("outingRef.current = withHeldConstraints(outingRef.current, ruledOut)", keep);
  ok(keep > 0 && wipe > keep && back > wipe && back < sheet.indexOf("const decision = resolvePlannerOpen(", keep), "the sheet reads it before a fresh start wipes the thread and puts it back after");
  ok(!pack("boo").outing, "control: Boo's thread carries no outing");
}

// 3. The real route, both hosts.
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "WAYFIND_GATE", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) delete process.env[k];
  process.env.NEXT_PUBLIC_POSTHOG_DISABLED = "1";
  const realNow = Date.now;
  Date.now = () => Date.parse(`${TODAY}T23:00:00Z`);
  globalThis.fetch = async (url) => {
    const u = String(url && url.url ? url.url : url);
    if (/api\.(?:openai|anthropic)\.com/.test(u)) throw new Error("test-wayfind-full-host: no model call here");
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO);
  let ip = 0;
  const post = async (body) => {
    ip += 1;
    const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST",
      headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `203.0.113.${ip}` }, body: JSON.stringify(body) }));
    return res.json();
  };
  const at = { contextCity: "Sarasota", homeCity: "Sarasota", point: { lat: 27.336, lng: -82.531 }, conversationHistory: [] };
  const both = async (body) => [await post({ ...at, ...body, voice: "santa" }), await post({ ...at, ...body, voice: "wayfind" }), await post({ ...at, ...body, voice: "boo" })];

  const held = { city: "Sarasota", held: { allergies: ["shellfish"], refused: ["beach"] } };
  const [sFood, wFood, bFood] = await both({ message: "3 dinner spots for tonight", outing: held });
  ok(/can't check a kitchen for shellfish/.test(wFood.reply || ""), "Wayfind still says it can't check a kitchen for the allergy: " + wFood.reply);
  eq(wFood.outing?.held, sFood.outing?.held, "and hands the held allergy back for the next turn, exactly as Santa did");
  eq((wFood.picks || []).map((p) => p.name), (sFood.picks || []).map((p) => p.name), "same places offered as Santa's chat");
  ok(!/can't check a kitchen/.test(bFood.reply || ""), "control: the check can fail (Boo's chat holds no allergy)");

  const [sRain, wRain, bRain] = await both({ message: "Will it rain in Tampa on Saturday?" });
  eq([wRain.mode, wRain.reply], [sRain.mode, sRain.reply], "a weather question is answered the same way: " + wRain.reply);
  ok(/forecast|rain|weather/i.test(wRain.reply) && bRain.reply !== wRain.reply, "the reply is about the weather; control: Boo's chat answers something else: " + bRain.reply);

  const [sBudget, wBudget, bBudget] = await both({ message: "Dinner under $30 per person in Parrish" });
  eq([wBudget.mode, wBudget.reply], [sBudget.mode, sBudget.reply], "a dinner budget is checked the same way: " + wBudget.reply);
  ok(/\$30/.test(wBudget.reply || "") && bBudget.reply !== wBudget.reply, "the reply answers the $30; control: Boo's chat does not");
  eq(wBudget.voice, "wayfind", "the answer is signed by the host on screen");

  // The Itinerary screen's edit box sends a saved trip and no voice (2026-12-31 review: it fell into the budget chat).
  const trip = { key: "t1", title: "Sarasota", city: "Sarasota", start: "2027-01-09", end: "2027-01-10", items: [
    { id: "a", name: "Der Dutchman", type: "restaurant", category: "restaurant", day: "2027-01-09", time: "18:00", city: "Sarasota", lat: 27.33, lng: -82.49 },
    { id: "b", name: "The Ringling", type: "museum", category: "museum", day: "2027-01-09", time: "11:00", city: "Sarasota", lat: 27.38, lng: -82.56 }] };
  for (const message of ["Replace Der Dutchman with something cheaper", "Add a cheaper dinner on Saturday"]) {
    const r = await post({ message, contextCity: "Sarasota", activeTrip: trip });
    ok(!/budget per person/i.test(r.reply || ""), `"${message}" edits the trip, it does not ask for a budget (${r.mode}: ${r.reply})`);
    eq(r.mode, (await post({ message, contextCity: "Sarasota", activeTrip: trip, voice: "boo" })).mode, "the same edit the old path made");
  }

  for (const message of ["Will it rain in Tampa on Saturday?", "Dinner under $30 per person in Parrish", "tell me a joke", "no thanks", "what can you do?", "hi", "plan my saturday in Sarasota", "3 dinner spots for tonight", "what is there to do this weekend"]) {
    const r = await post({ ...at, voice: "wayfind", message });
    ok(r.reply && !/santa|sleigh|reindeer|elves|ho ho|🎅|🦌|🛷/i.test(r.reply), `"${message}" is answered without Santa: ${r.reply}`);
  }
  Date.now = realNow;
}

// 4. No gate in the route or the sheet hangs a feature on the name again. What may still name Santa: his own Christmas
// ticket runner, his face, his analytics surface, his Christmas buttons and his opening line.
{
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const gates = (f) => (strip(readFileSync(path.join(REPO, f), "utf8")).match(/[^\n]*(?:===|!==) "santa"[^\n]*/g) || []).map((l) => l.trim());
  const route = gates("app/api/planner/route.js");
  ok(route.length === 2 && route.every((l) => /"santa_planner" : "planner_trip"/.test(l)), "the route names Santa only for the analytics surface: " + route.join(" | "));
  const sheet = gates("app/components/WayfindPlannerSheet.js");
  ok(sheet.length === 5 && sheet.every((l) => /^if \(voice === "santa"\) \{$|christmasThread|^if \(effVoice === "santa"\) \{$|openSanta/.test(l)), "the sheet names Santa only for his face, his Christmas tickets and his hello: " + sheet.join(" | "));
}

// The Ask Wayfind line sits under the search field below the desktop width. Its 899 is written out (see css.js), so it is
// held one under the breakpoint here, and the chain keeps the single template value the minifier can fold.
{
  const css = readFileSync(path.join(REPO, "app/components/css.js"), "utf8");
  const bp = Number(css.match(/export const WF_DESKTOP_BP = (\d+);/)[1]);
  const search = css.slice(css.indexOf("export const WF_SEARCH_CSS"), css.indexOf("// Every place-card surface consumes"));
  ok(search.includes(`@media(max-width:${bp - 1}px){.wf-search-row.has-ask`), "the phone line of Ask Wayfind starts one pixel under the desktop width");
  // The chat hands focus back to whatever held it; the button must hold it first, or closing leaves a keyboard nowhere.
  ok(/data-wf-ask="search"[^\n]*onClick=\{\(e\) => \{ e\.currentTarget\.focus\(\{ preventScroll: true \}\); askFromSearch\(\); \}\}/.test(readFileSync(path.join(REPO, "app/home.js"), "utf8")), "Ask Wayfind in the search box takes focus before it opens the chat");
  eq((search.replace(/^ *\/\/.*$/gm, "").match(/\$\{/g) || []).length, 1, "one template value in the search CSS chain");
}
console.log(`test-wayfind-full-host: OK, ${count} assertions (real /api/planner with both hosts, zero spend)`);
