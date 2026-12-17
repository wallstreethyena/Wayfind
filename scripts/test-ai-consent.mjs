#!/usr/bin/env node
// scripts/test-ai-consent.mjs — locks the one-time AI permission (App Store
// guideline 5.1.2(i)): nothing a person types reaches OpenAI or Anthropic
// until they said yes, every chat that sends typed text asks first, the sheet
// is mounted once, and the privacy policy names both companies.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ensureAiConsent, hasAiConsent, saveAiConsent, AI_CONSENT_EVENT, AI_CONSENT_KEY } from "../lib/aiConsent.js";

let n = 0;
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const listeners = new Set();
globalThis.window = { addEventListener: (t, f) => t === AI_CONSENT_EVENT && listeners.add(f), removeEventListener: (t, f) => listeners.delete(f), dispatchEvent: (e) => { for (const f of listeners) f(e); return true; } };
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } };

// No sheet mounted: never send unasked.
assert.equal(await ensureAiConsent(), false, "no host means no consent"); n++;
assert.equal(hasAiConsent(), false); n++;

// A host that answers Not now.
let asked = 0;
const host = (answer) => (e) => { asked++; e.detail.handled = true; saveAiConsent(answer); e.detail.resolve(answer); };
let h = host(false); listeners.add(h);
assert.equal(await ensureAiConsent({ surface: "planner" }), false, "Not now sends nothing"); n++;
assert.equal(store.has(AI_CONSENT_KEY), false, "Not now is not remembered as a yes"); n++;
listeners.delete(h);

// Continue: remembered, and the next chat does not ask again.
h = host(true); listeners.add(h);
assert.equal(await ensureAiConsent({ surface: "companion" }), true); n++;
assert.equal(hasAiConsent(), true); n++;
const before = asked;
assert.equal(await ensureAiConsent({ surface: "reserve" }), true); n++;
assert.equal(asked, before, "a remembered yes does not ask twice"); n++;

// Wiring: each chat awaits the permission before its AI request.
const strip = (s) => s.split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*|\{\/\*)/.test(l)).join("\n");
const read = (p) => strip(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const gates = [
  ["app/components/WayfindPlannerSheet.js", "const submitPlannerPrompt", 'fetch("/api/planner"'],
  ["app/components/BooCompanion.js", "const send = useCallback(async", "fetch(santaNow() ? santaApiFor("],
  ["app/components/screens/Itinerary.js", "const runInlineAskWayfind", 'fetch("/api/planner"'],
  ["app/components/ReserveConcierge.js", "const runTurn = useCallback(async", "conciergeTurn({"],
  ["app/plan-my-day/ItineraryBuilder.js", "const build = useCallback(async", 'fetch("/api/plan-my-day"'],
];
for (const [file, start, call] of gates) {
  const src = read(file);
  const a = src.indexOf(start);
  assert.ok(a >= 0, file + ": send function found");
  const gate = src.indexOf("await ensureAiConsent(", a);
  const req = src.indexOf(call, a);
  assert.ok(req > a, file + ": AI request found");
  assert.ok(gate > a && gate < req, file + ": asks for permission before the AI request");
  assert.ok(/import \{ ensureAiConsent \} from "[./]+lib\/aiConsent\.js";/.test(src), file + ": imports the helper");
  n += 4;
}
const layout = read("app/layout.js");
assert.equal((layout.match(/<AiConsentHost\s*\/>/g) || []).length, 1, "the sheet is mounted exactly once"); n++;
const sheet = read("app/components/AiConsentHost.js");
assert.ok(/OpenAI and Anthropic/.test(sheet) && />Continue</.test(sheet) && />Not now</.test(sheet), "the sheet names both companies and offers a real choice"); n++;
const privacy = read("app/privacy/page.js");
assert.ok(/id="ai"/.test(privacy) && /OpenAI and Anthropic/.test(privacy), "the privacy policy explains it"); n++;
assert.ok(/Push notifications/.test(privacy), "the privacy policy covers push notifications"); n++;

console.log(`test-ai-consent: ${n} checks OK (no send without a yes, ${gates.length} chats gated before their AI request, sheet mounted once, privacy policy)`);
