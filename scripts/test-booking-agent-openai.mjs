#!/usr/bin/env node
// The booking agent spends on OpenAI (sku openai_booking_agent, inside the
// account cap). Claude runs only when OpenAI is off or capped and Claude has
// budget. Tickets, a table and directions route from the intent lane. A live
// OpenAI error keeps the deterministic reply and does not spend Claude.
// Partner buttons stay model-free. Ranking is not for sale.
process.env.WF_SUPPRESS_ANALYTICS = "1";
import { readFileSync } from "node:fs";
import { createReserveHandlers } from "../lib/reserveApi.js";
import { classifyBookingIntent, parseBookingIntent, bookingIntentEnabled, BOOKING_INTENT_SKU, BOOKING_INTENT_CAP } from "../lib/bookingIntent.js";
import {
  bookingAgentCap, BOOKING_AGENT_SKU, BOOKING_AGENT_DEFAULT_CAP, selectBookingProvider, sendBookingOpenAi, claudeHasBudget,
  bookingAgentUpgradeEnabled, bookingAgentModel,
} from "../lib/bookingAgentModel.js";
import { acceptTicketOffer, bookingRouteAnswer, carriedBookingIntent } from "../lib/bookingRoute.js";
import { OPENAI_DEFAULT_MODEL } from "../lib/paidOpenAi.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { passed++; if (!cond) { failed++; console.error("test-booking-agent-openai: FAIL - " + msg); } };
const code = (file) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const ORIGIN = "https://www.gowayfind.com";
const NOW = Date.parse("2026-11-11T15:00:00Z");
const USER = "11111111-1111-4111-8111-111111111111";
const PLACE = "ChIJreservetestplace0001";
const OFFER = "/api/viator/go?placeId=" + PLACE + "&surface=concierge";
const baseEnv = {
  VERCEL_ENV: "production",
  OPENAI_MONTHLY_REQUEST_CAP: "5000",
  OPENAI_BOOKING_AGENT_MONTHLY_CAP: "2000",
  ANTHROPIC_MONTHLY_REQUEST_CAP: "70000",
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "svc",
};

ok(bookingAgentCap({}) === BOOKING_AGENT_DEFAULT_CAP && bookingAgentCap({ OPENAI_BOOKING_AGENT_MONTHLY_CAP: "25" }) === 25, "the booking agent cap defaults to 2000 and accepts a positive override");
ok(bookingAgentUpgradeEnabled({}) === false && bookingAgentUpgradeEnabled(baseEnv) === false && bookingAgentModel({}) === OPENAI_DEFAULT_MODEL, "the model upgrade flag is off unless set, and the model stays gpt-4o-mini");
ok(bookingAgentCap({ OPENAI_BOOKING_AGENT_MONTHLY_CAP: "0" }) === 2000 && bookingAgentCap({ OPENAI_BOOKING_AGENT_MONTHLY_CAP: "nope" }) === 2000, "a zero or junk cap override falls back to 2000");
ok(bookingIntentEnabled({}) === false && bookingIntentEnabled({ WAYFIND_BOOKING_INTENT: "on" }) === true && bookingIntentEnabled({ WAYFIND_BOOKING_INTENT: "yes" }) === false, "booking intent is on only when the flag is exactly on");
ok(parseBookingIntent('{"intent":"table"}') === "table" && parseBookingIntent('{"intent":"buy now"}') === null, "only tickets, table, directions and none are accepted");

const off = await classifyBookingIntent("I need tickets", {
  env: {},
  openaiRequest: async () => { throw new Error("flag off must not call OpenAI"); },
});
ok(off.intent === null && off.called === false && off.reason === "flag_off", "flag off does not call the intent model");

let intentLane = null;
const on = await classifyBookingIntent("I need tickets", {
  env: { WAYFIND_BOOKING_INTENT: "on", OPENAI_MONTHLY_REQUEST_CAP: "20" },
  accountCap: 20,
  readUsed: async () => 0,
  apiKey: "sk-test",
  openaiRequest: async (_req, lane) => {
    intentLane = lane;
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"intent":"tickets"}' } }] }), { status: 200, headers: { "content-type": "application/json" } });
  },
});
ok(on.intent === "tickets" && on.called === true && intentLane && intentLane.sku === BOOKING_INTENT_SKU && intentLane.cap === BOOKING_INTENT_CAP, "the intent lane keeps its own sku and cap of 400");

ok(acceptTicketOffer({ href: "https://www.viator.com/tours/x", partner: "Viator" }) === null, "an outside ticket URL is not a booking button");
ok(acceptTicketOffer({ href: OFFER, partner: "Viator, we may earn" }) === null, "a disclosure phrase is not a partner label");
const offer = acceptTicketOffer({ href: OFFER, partner: "Viator" });
ok(offer && offer.partner === "Viator" && offer.href === OFFER, "a verified go link keeps the partner name only");
const tickets = bookingRouteAnswer({ intent: "tickets", place: { id: PLACE, name: "Test Bistro" }, ticket: offer });
const directions = bookingRouteAnswer({ intent: "directions", place: { id: PLACE, name: "Test Bistro" } });
const noSeller = bookingRouteAnswer({ intent: "tickets", place: { id: PLACE, name: "Test Bistro" }, ticket: null });
ok(tickets.card.label === "Viator" && tickets.card.href.startsWith("/api/viator/go") && tickets.say === "Tickets for Test Bistro.", "tickets name the partner and do not add a price");
ok(directions.card.type === "directions" && directions.card.label === "Directions" && /google\.com\/maps/.test(directions.card.href) && directions.say === "Here are directions to Test Bistro.", "directions use the map point we already have");
ok(noSeller.say === "I don't have a ticket seller on file for Test Bistro." && noSeller.card === null, "no seller on file means no invented link");
for (const say of [tickets.say, directions.say, noSeller.say]) ok(!/[—–]/.test(say) && !/ - /.test(say) && !/\$|\bavailable\b|\bprice\b|commission|disclosure/i.test(say), "route copy has no dash, price or availability claim: " + say);
ok(carriedBookingIntent({ intent: "none", reason: null }, { priorIntent: "tickets", hasPlace: true, message: "Test Bistro" }) === "tickets", "naming the place keeps the tickets route");
ok(carriedBookingIntent({ intent: "none" }, { priorIntent: "tickets", hasPlace: true, message: "book a table tomorrow" }) === null, "a table ask leaves the tickets route");
ok(carriedBookingIntent({ intent: null, reason: "flag_off" }, { priorIntent: "directions", hasPlace: true, message: "Test Bistro" }) === null, "flag off does not keep a previous route");

const notWired = await selectBookingProvider({ env: baseEnv, aiKey: () => "claude-key" });
ok(notWired.provider === "claude" && notWired.reason === "openai_not_wired", "a caller that has not wired OpenAI keeps the Claude path");
const ready = await selectBookingProvider({
  env: baseEnv, paidOpenAiRequest: async () => {}, openaiKey: () => "sk-test", breakerOpen: async () => null, readUsed: async () => 0,
});
ok(ready.provider === "openai", "OpenAI is selected when the key, breaker and both caps are clear");
const capped = await selectBookingProvider({
  env: baseEnv, paidOpenAiRequest: async () => {}, openaiKey: () => "sk-test", breakerOpen: async () => null,
  readUsed: async (sku) => (sku === BOOKING_AGENT_SKU ? 2000 : 0),
});
ok(capped.provider === "claude" && capped.reason === "capped", "a full booking lane falls back to Claude when Claude has budget");
const bothCapped = await selectBookingProvider({
  env: baseEnv, paidOpenAiRequest: async () => {}, openaiKey: () => "sk-test", breakerOpen: async () => null,
  readUsed: async (sku) => (sku === "anthropic_requests" ? 70000 : 2000),
});
ok(bothCapped.provider === "none" && bothCapped.reason === "capped", "Claude is not called when its own cap is spent");
ok(await claudeHasBudget({ env: baseEnv, readUsed: async () => null }, baseEnv) === false, "an unreadable Claude ledger is not budget");
const accountCapped = await selectBookingProvider({
  env: baseEnv, paidOpenAiRequest: async () => {}, openaiKey: () => "sk-test", breakerOpen: async () => null,
  readUsed: async (sku) => (sku === "openai_requests" ? 5000 : 0),
});
ok(accountCapped.provider === "claude" && accountCapped.reason === "capped", "the account-wide OpenAI cap stops the booking lane");

const partner = { place_id: PLACE, name: "Test Bistro", active: true, stage: "live", max_party: 12, timezone: "America/New_York", lead_minutes: 60, window_days: 60, booking_mode: "instant" };
const profile = { first_name: "Zebediah", last_name: "Quillfeather", mobile_phone: "+19415550177", preferred_email: "zeb.quill@example.com", consent_at: "2026-11-01T00:00:00Z" };
function repository(over = {}) {
  return {
    async getPartner(id) { return id === PLACE ? partner : null; },
    async getInventoryPlace() { return { place_id: PLACE, name: "Test Bistro" }; },
    async readBookingProfile() { return profile; },
    async slots() { return ["18:45", "19:00", "19:15"]; },
    async verifiedTicket() { return { href: OFFER, partner: "Viator" }; },
    async searchRestaurants() { return []; },
    async listVisiblePartners() { return [partner]; },
    async getPlatformLink() { return null; },
    ...over,
  };
}
const post = (path, body, headers = {}) => new Request(ORIGIN + path, {
  method: "POST",
  headers: { origin: ORIGIN, "content-type": "application/json", authorization: "Bearer " + "x".repeat(30), ...headers },
  body: JSON.stringify(body),
});
const json = async (res) => ({ status: res.status, body: JSON.parse(await res.text()) });

function handlers({ env = baseEnv, openai, claude, classify, repo, readUsed = async () => 0 } = {}) {
  const openaiCalls = [];
  const claudeCalls = [];
  const trips = [];
  const h = createReserveHandlers({
    env, now: () => NOW, repository: repo || repository(),
    verifyUser: async () => ({ id: USER, hasVerifiedEmail: true }),
    fetchImpl: () => { throw new Error("network is not allowed"); },
    afterResponse: () => {},
    aiKey: () => "claude-key",
    openaiKey: () => "sk-test",
    model: "claude-test",
    breakerOpen: async () => null,
    tripBreaker: async (...args) => { trips.push(args); },
    classifyProviderFailure: (status, text) => (status === 400 && /credit balance/i.test(text) ? "billing" : null),
    readUsed,
    paidOpenAiRequest: async (req, lane) => { openaiCalls.push({ req, lane }); return openai(req, lane); },
    paidAnthropicRequest: async (init) => { claudeCalls.push(init); return claude(init); },
    classifyBookingIntent: classify || null,
  });
  return { h, openaiCalls, claudeCalls, trips };
}

const chatBody = { placeId: PLACE, messages: [{ role: "user", content: "table for 4 tomorrow at 7" }] };
const chatAnswer = JSON.stringify({ reply: "What day works?", draft: { partySize: 4, date: null, time: null, note: null } });
const openaiOk = () => new Response(JSON.stringify({ choices: [{ message: { content: chatAnswer } }] }), { status: 200, headers: { "content-type": "application/json" } });
{
  const bag = handlers({
    openai: openaiOk,
    claude: () => { throw new Error("Claude must not run when OpenAI answers"); },
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", chatBody)));
  ok(r.status === 200 && r.body.ok === true && r.body.fallback === undefined && bag.claudeCalls.length === 0 && bag.openaiCalls.length === 1, "reserve chat uses OpenAI and does not call Claude: " + JSON.stringify(r.body));
  const first = bag.openaiCalls[0];
  ok(first && first.lane.sku === BOOKING_AGENT_SKU && first.lane.cap === 2000 && first.req.model === OPENAI_DEFAULT_MODEL, "the chat call uses openai_booking_agent at the lane cap");
  ok(first && first.req.body.messages[0].role === "system" && /Test Bistro/.test(first.req.body.messages[0].content), "the server prompt, including the restaurant name, is what OpenAI sees");
}

{
  const bag = handlers({
    env: { ...baseEnv, WAYFIND_BOOKING_INTENT: "on" },
    openai: () => { throw new Error("tickets must not spend the booking model"); },
    claude: () => { throw new Error("tickets must not spend Claude"); },
    classify: async () => ({ intent: "tickets", called: true }),
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", { placeId: PLACE, messages: [{ role: "user", content: "I need tickets" }] })));
  ok(r.body.route === "tickets" && r.body.card.label === "Viator" && r.body.card.href === OFFER && r.body.verified === false && bag.openaiCalls.length === 0, "reserve chat routes tickets to the verified seller and skips both models: " + JSON.stringify(r.body.card));
  ok(!/available|\$|commission|disclosure/.test(r.body.reply + r.body.card.label), "the ticket reply does not invent terms");
}

{
  const bag = handlers({
    openai: () => new Response(JSON.stringify({ error: "openai_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" }), { status: 503, headers: { "content-type": "application/json" } }),
    claude: () => new Response(JSON.stringify({ content: [{ text: chatAnswer }] }), { status: 200, headers: { "content-type": "application/json" } }),
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", chatBody)));
  ok(r.body.fallback === undefined && bag.openaiCalls.length === 1 && bag.claudeCalls.length === 1, "a capped OpenAI response falls back to Claude when Claude has budget");
}

{
  const bag = handlers({
    openai: () => new Response(JSON.stringify({ error: "openai_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" }), { status: 503, headers: { "content-type": "application/json" } }),
    claude: () => { throw new Error("Claude has no budget"); },
    readUsed: async (sku) => (sku === "anthropic_requests" ? 70000 : 0),
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", chatBody)));
  ok(r.body.fallback === "form" && r.body.reason === "ai_cap_reached" && bag.claudeCalls.length === 0, "Claude is not called when OpenAI is capped and Claude's cap is spent");
}

{
  const bag = handlers({
    openai: () => new Response("upstream failed", { status: 500 }),
    claude: () => { throw new Error("an OpenAI error must not spend Claude"); },
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", chatBody)));
  ok(r.body.fallback === "form" && r.body.reason === "ai_unavailable" && bag.claudeCalls.length === 0, "an OpenAI failure uses the form and does not call Claude");
}

{
  const bag = handlers({
    openai: () => new Response("Your credit balance is too low", { status: 400 }),
    claude: () => { throw new Error("billing must not fall through to Claude"); },
  });
  const r = await json(await bag.h.chat(post("/api/reserve-chat", chatBody)));
  ok(r.body.reason === "ai_billing" && bag.trips.length === 1 && bag.trips[0][0] === "openai" && bag.trips[0][1] === "billing" && bag.claudeCalls.length === 0, "an OpenAI billing failure trips the OpenAI breaker once");
}

const conciergeBody = (text, extra = {}) => ({ messages: [{ role: "user", content: text }], context: { placeId: PLACE }, ...extra });
const modelJson = JSON.stringify({ restaurant: null, again: false, date: "2026-11-12", time: "19:00", partySize: 4, note: null, ask: "Is 7 available?" });
{
  const bag = handlers({
    env: { ...baseEnv, WAYFIND_BOOKING_INTENT: "on" },
    openai: () => new Response(JSON.stringify({ choices: [{ message: { content: modelJson } }] }), { status: 200, headers: { "content-type": "application/json" } }),
    claude: () => { throw new Error("table route must not call Claude"); },
    classify: async () => ({ intent: "table", called: true }),
  });
  const r = await json(await bag.h.concierge(post("/api/reserve/concierge", conciergeBody("tomorrow around 7 for four"))));
  ok(r.body.ok === true && r.body.card && r.body.card.type === "times" && bag.openaiCalls.length === 1 && bag.claudeCalls.length === 0, "a table request stays on OpenAI and the times come from the database: " + JSON.stringify(r.body.card));
  ok(!/available/i.test(r.body.say), "the model's availability claim is not shown: " + r.body.say);
  const sent = JSON.stringify(bag.openaiCalls[0] ? bag.openaiCalls[0].req.body : {});
  ok(!sent.includes("Zebediah") && !sent.includes("9415550177") && !sent.includes("zeb.quill"), "the OpenAI request still has no profile name, phone or email");
}

{
  const bag = handlers({
    env: { ...baseEnv, WAYFIND_BOOKING_INTENT: "on" },
    openai: () => { throw new Error("directions must not spend the booking model"); },
    claude: () => { throw new Error("directions must not spend Claude"); },
    classify: async () => ({ intent: "directions", called: true }),
  });
  const r = await json(await bag.h.concierge(post("/api/reserve/concierge", conciergeBody("how do I get there"))));
  ok(r.body.card && r.body.card.type === "directions" && r.body.card.label === "Directions" && /maps/.test(r.body.card.href) && bag.openaiCalls.length === 0, "directions skip the model and use the place map point");
}

{
  const bag = handlers({
    env: { ...baseEnv, WAYFIND_BOOKING_INTENT: "on" },
    openai: () => new Response("not json", { status: 500 }),
    claude: () => { throw new Error("parser fallback must not spend Claude"); },
    classify: async () => ({ intent: "table", called: true }),
  });
  const r = await json(await bag.h.concierge(post("/api/reserve/concierge", conciergeBody("tomorrow around 7 for four"))));
  ok(r.body.ok === true && r.body.card && r.body.card.type === "times" && bag.claudeCalls.length === 0, "when OpenAI fails, the deterministic parser still answers and Claude stays dark");
}

{
  let flagged = 0;
  const bag = handlers({
    env: { ...baseEnv },
    openai: openaiOk,
    claude: () => { throw new Error("flag off still uses OpenAI for the table model"); },
    classify: async (_message, opts) => {
      flagged++;
      ok(!opts.env.WAYFIND_BOOKING_INTENT, "the handler passes the request env to the intent flag");
      return { intent: null, called: false, reason: "flag_off" };
    },
  });
  const r = await json(await bag.h.concierge(post("/api/reserve/concierge", conciergeBody("tomorrow around 7 for four"))));
  ok(flagged === 1 && r.body.card && r.body.card.type === "times" && bag.openaiCalls.length === 1, "flag off skips the intent model and the table path still runs on OpenAI");
}

ok(/paidOpenAiRequest/.test(code("lib/bookingAgentModel.js")), "positive control: the probe finds the OpenAI call");
ok(!/ranking|governed_score|wayfindScore|for sale/.test(code("lib/bookingAgentModel.js") + code("lib/bookingRoute.js") + code("lib/bookingIntent.js")), "the booking agent does not rank and ranking is not for sale");
for (const file of ["app/api/commerce/go/route.js", "app/api/viator/go/route.js", "app/api/ticketmaster/go/route.js", "app/api/reserve/go/route.js"]) {
  ok(!/paidAnthropicRequest|paidOpenAiRequest|paidGeminiRequest|classifyBookingIntent|bookingAgentModel/.test(code(file)), file + " stays model-free");
}
const chatRoute = code("app/api/reserve-chat/route.js");
const conciergeRoute = code("app/api/reserve/concierge/route.js");
ok(/paidOpenAiRequest/.test(chatRoute) && /classifyBookingIntent/.test(chatRoute) && /paidAnthropicRequest/.test(chatRoute) && /lib\/paidAi\.js/.test(chatRoute), "reserve chat wires OpenAI first and keeps the Claude fallback import");
ok(/paidOpenAiRequest/.test(conciergeRoute) && /classifyBookingIntent/.test(conciergeRoute) && /paidAnthropicRequest/.test(conciergeRoute), "concierge wires OpenAI first and keeps the Claude fallback import");
const why = code("app/api/buzz/why/route.js");
ok(/paidOpenAiRequest/.test(why) && !/paidAnthropicRequest|paidGeminiRequest/.test(why), "Trending Now why lines stay on paidOpenAiRequest");
ok(/\/api\/buzz\/why/.test(readFileSync("app/components/TrendingNowClient.js", "utf8")), "Trending Now asks /api/buzz/why for the line");
const ui = readFileSync("app/components/ReserveConcierge.js", "utf8");
ok(/export function RouteCard/.test(ui) && /data-reserve-route=\{card\.type\}/.test(ui) && /\{label\}/.test(ui), "the concierge renders the route label it was given");
{
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM("<!doctype html><body></body>", { url: "https://www.gowayfind.com/" });
  for (const key of ["window", "document", "HTMLElement", "Node"]) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true });
  }
  process.env.NODE_ENV = "test";
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { loadComponent } = await import("./lib/jsxLoad.mjs");
  const { RouteCard } = await loadComponent(new URL("../app/components/ReserveConcierge.js", import.meta.url).pathname, new URL("..", import.meta.url).pathname);
  const ticketHtml = renderToStaticMarkup(React.createElement(RouteCard, { card: { type: "tickets", href: OFFER, label: "Viator" } }));
  const outside = renderToStaticMarkup(React.createElement(RouteCard, { card: { type: "tickets", href: "https://www.viator.com/tours/x", label: "Viator" } }));
  const mapsHtml = renderToStaticMarkup(React.createElement(RouteCard, { card: { type: "directions", href: directions.card.href, label: "Directions" } }));
  ok(/data-reserve-route="tickets"/.test(ticketHtml) && />Viator</.test(ticketHtml) && !/commission|disclosure|sponsored|price/i.test(ticketHtml), "the ticket card renders the partner name only");
  ok(outside === "", "the ticket card does not render an outside seller URL");
  ok(/data-reserve-route="directions"/.test(mapsHtml) && />Directions</.test(mapsHtml), "the directions card renders the map link");
}

// The send helper itself refuses to hide a cap as a success.
const sentCap = await sendBookingOpenAi({
  system: "Reply with JSON.",
  messages: [{ role: "user", content: "table for 2" }],
  deps: {
    openaiKey: () => "sk-test",
    paidOpenAiRequest: async () => new Response(JSON.stringify({ error: "openai_request_blocked", reason: "monthly_request_cap_reached_or_ledger_unavailable" }), { status: 503, headers: { "content-type": "application/json" } }),
  },
  env: baseEnv,
});
ok(sentCap.ok === false && sentCap.capped === true, "sendBookingOpenAi reports a cap instead of text");

if (failed) { console.error(`test-booking-agent-openai: ${failed} failed`); process.exit(1); }
console.log(`test-booking-agent-openai: OK - ${passed} assertions (routing, cap fallback, flag, OpenAI lane)`);
