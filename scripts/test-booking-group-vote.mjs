#!/usr/bin/env node
// The booking click stays model-free. An optional intent lane is off unless
// the flag is exactly on. Group votes reject a link in a name, a time list
// longer than the plan, and a connection that posts too fast.
process.env.WF_SUPPRESS_ANALYTICS = "1";
import { readFileSync } from "node:fs";
import { classifyBookingIntent, parseBookingIntent, bookingIntentEnabled, BOOKING_INTENT_SKU, BOOKING_INTENT_CAP } from "../lib/bookingIntent.js";
import { groupIpLimited } from "../lib/groupPlanSecurity.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("test-booking-group-vote: FAIL — " + msg); } };
const code = (file) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

ok(bookingIntentEnabled({}) === false && bookingIntentEnabled({ WAYFIND_BOOKING_INTENT: "yes" }) === false, "booking intent is off unless the flag is exactly on");
const off = await classifyBookingIntent("book a table", {
  env: {},
  openaiRequest: async () => { throw new Error("the click lane must not call a model while the flag is off"); },
});
ok(off.intent === null && off.called === false && off.reason === "flag_off", "flag off does not call OpenAI");
ok(parseBookingIntent('{"intent":"table"}') === "table" && parseBookingIntent('{"intent":"buy now"}') === null, "only the four intents are accepted");

let asked = 0;
const on = await classifyBookingIntent("I need tickets", {
  env: { WAYFIND_BOOKING_INTENT: "on", OPENAI_MONTHLY_REQUEST_CAP: "20" },
  accountCap: 20,
  readUsed: async () => 0,
  apiKey: "sk-test",
  openaiRequest: async (_req, lane) => {
    asked += 1;
    ok(lane.sku === BOOKING_INTENT_SKU && lane.cap === BOOKING_INTENT_CAP, "the intent lane has its own small cap");
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"intent":"tickets"}' } }] }), { status: 200, headers: { "content-type": "application/json" } });
  },
});
ok(on.intent === "tickets" && on.called === true && asked === 1, "an enabled call returns tickets and nothing else");

ok(/paidOpenAiRequest/.test("paidOpenAiRequest"), "positive control: the probe matches a real model call name");
ok(/paidOpenAiRequest/.test(code("lib/bookingIntent.js")) && /classifyBookingIntent/.test(code("lib/bookingIntent.js")), "the absence probe finds a real model call in the intent lane");
for (const file of ["app/api/commerce/go/route.js", "app/api/viator/go/route.js", "app/api/ticketmaster/go/route.js"]) {
  const src = code(file);
  ok(!/paidAnthropicRequest|paidOpenAiRequest|paidGeminiRequest|bookingIntent|classifyBookingIntent/.test(src), file + " stays model-free");
}
ok(!/classifyBookingIntent|bookingIntent/.test(code("lib/groupPlan.js")), "casting a group vote does not call the booking intent lane");

const ip = "203.0.113.44";
let blocked = false;
for (let i = 0; i < 41; i++) blocked = groupIpLimited(ip, 1_700_000_000_000 + i);
ok(blocked === true, "the 41st group vote from one connection in a minute is limited");
ok(groupIpLimited("203.0.113.45", 1_700_000_000_000) === false, "a different connection is not limited by that burst");

if (failed) { console.error(`test-booking-group-vote: ${failed} failed`); process.exit(1); }
console.log(`test-booking-group-vote: OK — ${passed} assertions (model-free clicks, intent flag off, vote limits)`);
