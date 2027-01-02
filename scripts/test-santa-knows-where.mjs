#!/usr/bin/env node
// scripts/test-santa-knows-where.mjs: Santa reads the person, not the pattern (owner 2026-12-23, driving near Venice).
// The live chat: "Cozy indoor things to do" -> "I couldn't find..."; "I am not in parrish" -> a Parrish itinerary;
// "What is my current location?" -> "Wayfind shows you in or near Parrish"; the itinerary stayed under every message;
// "Find a table" lost the stacked cards and the map. Each of those is replayed here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { parsePlannerCity, ruledOutCity } from "../lib/plannerParse.js";
import { asksOwnLocation, nearestTown, visitorSpot, PICK_HOLD_MS } from "../lib/santaArea.js";
import { conversationSystem, isCorrection } from "../lib/plannerConversation.js";
import { updatePlannerOuting } from "../lib/plannerOuting.js";
import { requestLocationOnce, LOCATION_MEMORY_KEY } from "../lib/locationAskOnce.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { n += 1; assert.ok(cond, msg); };
const NOW = Date.UTC(2026, 11, 23, 12, 53);
const VENICE = { lat: 27.11, lng: -82.43 };
const PARRISH = { lat: 27.587, lng: -82.425, loc: "Parrish, FL" };

// ── a town they rule out is not a town they asked for ──
for (const [text, wants, ruled] of [
  ["I am not in parrish", null, "Parrish"], ["im not in Parrish, im in Venice", "Venice", "Parrish"], ["I’m not near Tampa", null, "Tampa"],
  ["dont want Orlando", null, "Orlando"], ["we left Parrish", null, "Parrish"],
  ["Tampa", "Tampa", null], ["why not Tampa", "Tampa", null], ["no, Tampa", "Tampa", null], ["not far from Sarasota", "Sarasota", null],
]) {
  ok((parsePlannerCity(text)?.name || null) === wants, `"${text}" asks for ${wants}`);
  ok(ruledOutCity(text) === ruled, `"${text}" rules out ${ruled}`);
}
ok(updatePlannerOuting({ city: "Parrish" }, "I am not in parrish", { today: "2026-12-23", contextCity: "Parrish" })?.city !== "Parrish", "a remembered Parrish is dropped, even when the page still says it");
ok(updatePlannerOuting({ city: "Parrish" }, "with kids", { today: "2026-12-23" })?.city === "Parrish", "control: other words keep the remembered town");

// ── where they are ──
const phone = { ...VENICE, at: NOW - 60_000 };
ok(nearestTown(VENICE) === "Venice, FL" && nearestTown({ lat: 45, lng: -100 }) === null, "a point is named by the closest covered town, or not at all");
const saved = (extra = {}) => ({ ...PARRISH, ts: NOW - 3 * 3600_000, manual: false, ...extra });
ok(visitorSpot({ stored: saved(), device: phone, nowMs: NOW }).loc === "Venice, FL", "the phone beats an old saved spot");
ok(visitorSpot({ stored: saved({ manual: true }), device: phone, nowMs: NOW }).from === "picked", "a town picked by hand hours ago still holds (planning a trip elsewhere)");
ok(visitorSpot({ stored: saved({ manual: true, ts: NOW - PICK_HOLD_MS - 1 }), device: phone, nowMs: NOW }).from === "phone", "a town picked by hand yesterday does not beat the phone");
ok(visitorSpot({ stored: saved({ manual: true }), device: phone, preferDevice: true, nowMs: NOW }).from === "phone", "talking about their own location puts the phone first");
ok(visitorSpot({ stored: saved(), device: null, ruledOut: "Parrish", nowMs: NOW }) === null, "with no phone location, a town they ruled out is never used again");
ok(visitorSpot({ stored: saved(), device: { ...VENICE, at: NOW - 3600_000 }, nowMs: NOW }).from === "saved", "an hour old phone fix is not where they are now");
for (const t of ["What is my current location?", "I am not in parrish", "things near me", "where am i"]) ok(asksOwnLocation(t), `"${t}" reads the phone fresh`);
for (const t of ["dinner in Tampa", "best tacos", "not tonight"]) ok(!asksOwnLocation(t), `control: "${t}" does not`);
{
  // A remembered fix answers a page load, never a direct question about where they are.
  const memory = JSON.stringify({ fix: { lat: PARRISH.lat, lng: PARRISH.lng, at: NOW - 5 * 60_000 }, deniedAt: 0 });
  const storage = { getItem: (k) => (k === LOCATION_MEMORY_KEY ? memory : null), setItem() {} };
  const browser = { geolocation: { getCurrentPosition: (good) => good({ coords: { latitude: VENICE.lat, longitude: VENICE.lng }, timestamp: NOW }) } };
  const read = (force) => new Promise((resolve, reject) => requestLocationOnce(browser, (pos) => resolve(pos.coords.latitude), reject, {}, { storage, now: () => NOW, force }));
  const first = await read(true);
  ok(first === VENICE.lat, "force reads the phone now");
}

// ── the model reads corrections, with the facts to act on them ──
for (const t of ["I am not in parrish", "This is not what i asked", "no thats too far", "i dont want tacos", "What is my current location?"]) ok(isCorrection(t), `"${t}" goes to the model`);
for (const t of ["best tacos nearby", "Plan my Saturday in Tampa", "one dinner spot", "Cozy indoor things to do"]) ok(!isCorrection(t), `control: "${t}" keeps its fast path`);
const prompt = conversationSystem("santa", { city: "Venice", from: "phone", ruledOut: "Parrish" });
ok(/phone just gave/.test(prompt) && /NOT in Parrish/.test(prompt) && /ORIGINAL request/.test(prompt), "the prompt carries the live location, the refused town and the rule to finish the first ask");
ok(/may be old/.test(conversationSystem("santa", { city: "Parrish", from: "saved" })), "a saved town is told to the model as possibly old");

// ── the real route, the owner's own conversation ──
for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"]) delete process.env[k];
process.env.OPENAI_API_KEY = "sk-test-not-real-0000000000000000000000000000";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "50";
process.env.WAYFIND_GATE = "open";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
let answer = null, sent = [];
globalThis.fetch = async (url, init) => {
  const u = String(url?.url || url);
  if (/api\.openai\.com/.test(u)) {
    sent.push(JSON.parse(init.body));
    return answer ? Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }) : new Response("{}", { status: 500 });
  }
  if (/wf_spend_take/.test(u)) return new Response("true");
  if (/open-meteo/.test(u)) return Response.json({ current: { temperature_2m: 61, weather_code: 0, precipitation: 0 }, daily: {} });
  return Response.json([]);
};
const places = [["v-museum", "Fixture Museum", "museum"], ["v-arcade", "Fixture Arcade", "amusement_center"], ["v-theater", "Fixture Theater", "movie_theater"]]
  .map(([id, name, primaryType]) => ({ id, name, primaryType, city: "Venice", state: "FL", ...VENICE, wfScore: 9.1 }));
const routeFile = path.join(REPO, "app/api/planner/route.js");
const load = (extra = []) => loadComponent(routeFile, REPO, { sourceOverrides: new Map([
  [path.join(REPO, "lib/plannerLocalInventory.js"), readFileSync(path.join(REPO, "lib/plannerLocalInventory.js"), "utf8").replace("return loadAtlasPlaces();", "return [];")],
  [path.join(REPO, "app/api/search/route.js"), `export async function GET() { return Response.json({ places: ${JSON.stringify(places)} }); }`],
  ...extra,
]) });
let ip = 0;
const post = async (route, body) => { sent = []; ip += 1; return (await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` }, body: JSON.stringify(body) }))).json(); };
const HERE = { voice: "santa", homeCity: "Venice, FL", point: VENICE, locatedBy: "phone" };
const history = [{ role: "user", text: "Cozy indoor things to do" }, { role: "assistant", text: "I couldn't find indoors and cozy spots near Parrish open right now on Wayfind yet." }];
const turn = { ...HERE, message: "I am not in parrish", conversationHistory: history, recent: ["Cozy indoor things to do"], outing: { city: "Parrish", preferences: { interests: ["indoors"] } } };
const route = await load();
answer = { action: "picks", query: "3 indoor things to do", reply: "" };
const fixed = await post(route, turn);
ok(fixed.mode === "recommend" && fixed.area?.name === "Venice" && !fixed.proposedPlan && fixed.outing?.city !== "Parrish", `the owner's correction gets picks near Venice, never a Parrish itinerary (got ${fixed.mode}, ${fixed.area?.name})`);
ok(fixed.picks.length > 0 && fixed.picks.every((p) => Number.isFinite(p.lat)), "with pins for the map");
const seen = JSON.stringify(sent[0]?.messages || []);
ok(/Cozy indoor things to do/.test(seen) && /NOT in Parrish/.test(seen) && /Venice/.test(seen), "the model saw the first ask, the refused town and where they are");
answer = { action: "chat", reply: "Your phone puts you in Venice. Want something cozy close by?" };
const where = await post(route, { ...HERE, message: "What is my current location?" });
ok(/Venice/.test(where.reply) && !where.proposedPlan && /phone just gave/.test(JSON.stringify(sent[0])), "asked where they are, Santa answers from the phone");
answer = null;
const down = await post(route, turn);
ok(!down.proposedPlan && down.mode === "clarify", `with the model down a correction still never builds a plan (got ${down.mode})`);
{
  // RED PROOF: without the correction step, the dish they just refused is searched for.
  const refuse = { ...HERE, message: "i dont want tacos" };
  answer = { action: "chat", reply: "No tacos, noted. Pizza, seafood or a steak?" };
  ok((await post(route, refuse)).answerKind === "talk", "a refused dish is answered, not searched");
  const src = readFileSync(routeFile, "utf8");
  const gate = "const picksNow = !budgetTurn && !correction && ask.kind === \"picks\"";
  assert.equal(src.split(gate).length, 2);
  const broken = await load([[routeFile, src.replace(gate, "const picksNow = !budgetTurn && ask.kind === \"picks\"")]]);
  // "i dont want tacos" no longer reads as tacos at all (splitRefused), so the red proof uses a correction that still names one.
  const old = await post(broken, { ...HERE, message: "that tacos place is too far" });
  ok(old.answerKind !== "talk", `red proof: the gate is what stops it (got ${old.mode})`);
}

// ── the screen ──
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sheet = strip(readFileSync(path.join(REPO, "app/components/WayfindPlannerSheet.js"), "utf8"));
ok((sheet.match(/data-wf-proposed-plan="1"/g) || []).length === 2 && /if \(m\.role === "plan"\) return planCard;/.test(sheet) && /\{planEntry \? null : planCard\}/.test(sheet), "the itinerary is drawn at its own place in the thread");
ok((sheet.match(/showPlanHere\(\);/g) || []).length === 2, "a new or changed itinerary moves to the newest answer");
const { tableDeckPicks, default: ReservePicks } = await loadComponent(path.join(REPO, "app/components/ReservePicks.js"), REPO);
const deck = tableDeckPicks([{ placeId: "ChIJtable1", name: "Fixture Grill", cuisines: ["seafood"], score: 9.4, lat: 27.1, lng: -82.4, distanceMi: 2.1, path: "opentable" }]);
ok(deck[0].id === "ChIJtable1" && deck[0].score === 9.4 && deck[0].distanceMi === 2.1 && deck[0].type.startsWith("Seafood"), "a table pick carries what the photo card shows");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const picks = ["Fixture Grill", "Fixture Bistro"].map((name, i) => ({ placeId: "ChIJtable" + i, name, cuisines: ["seafood"], score: 9.4, path: "opentable" }));
const textBoxes = (h) => h.split("data-reserve-pick=\"").length - 1;
const html = renderToStaticMarkup(createElement(ReservePicks, { picks, santa: true, onPick() {} }));
ok(/data-wf-rec-deck="2"/.test(html) && /Check open times/.test(html) && textBoxes(html) === 0, "Santa's tables are the stacked deck, not text boxes");
ok(textBoxes(renderToStaticMarkup(createElement(ReservePicks, { picks, onPick() {} }))) === 2, "control: the probe finds the plain list where it is still used");

console.log(`test-santa-knows-where: OK (${n} assertions; the owner's Venice conversation replayed on the real route, with a red proof)`);
process.exit(0);
