#!/usr/bin/env node
// scripts/test-planner-host-voice.mjs — calls the REAL /api/planner route with a
// stubbed network (zero spend, hermetic) and proves the 2026-11-13 host chat
// contract:
//   - a visitor with no city gets ONE in-character model reply (OpenAI for
//     Santa and for the other hosts), cleaned of dashes;
//   - the shared spend gate blocks both providers when shut, and each host
//     uses its own metered lane when open;
//   - when the model is unavailable the reply is a hand written in-character
//     line and the response names the reason and the deterministic source;
//   - the host remembers earlier turns (recent) and stops asking for what was
//     already said;
//   - the voice follows the host (santa | boo | wayfind), unknown -> wayfind.
// Every env var this guard depends on is set here, never read from the shell.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { siteTodayStr } from "../lib/siteTime.js";
import { addCalendarDays } from "../lib/tripDays.js";
import { DINNER_BUDGET_QUESTION, dinnerBudgetPrice, dinnerPriceReason, readDinnerBudgetTurn, verifiedDinnerMenuPrice } from "../lib/plannerBudget.js";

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

// ── network stub: counts provider calls, answers the spend ledger ──────────
const net = { anthropic: 0, openai: [], ledger: [], ledgerGrant: true, anthropicReply: null, openaiReply: null };
function resetCalls() {
  net.anthropic = 0;
  net.openai.length = 0;
  net.ledger.length = 0;
}
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url && url.url ? url.url : url);
  if (/api\.anthropic\.com/.test(u)) {
    net.anthropic += 1;
    return net.anthropicReply();
  }
  if (/api\.openai\.com/.test(u)) {
    net.openai.push(JSON.parse(init.body));
    return net.openaiReply();
  }
  if (/\/rpc\/wf_spend_take/.test(u)) {
    net.ledger.push(JSON.parse(init.body));
    return Response.json(net.ledgerGrant);
  }
  if (net.musicEvents && /\/rest\/v1\/wf_events\?/.test(u)) {
    const query = new URL(u).searchParams;
    if (query.has("or") && query.has("start_date")) {
      net.musicRead = { uncached: init?.cache === "no-store", through: query.get("start_date") };
      return Response.json(net.musicEvents);
    }
  }
  if (net.musicVenues && /\/rest\/v1\/wf_inventory\?/.test(u)) {
    const ids = new URL(u).searchParams.get("place_id");
    if (ids?.startsWith("in.(")) return Response.json(net.musicVenues.filter((place) => ids.slice(4, -1).split(",").includes(place.place_id)));
    if (ids?.startsWith("eq.")) return Response.json(net.musicVenues.filter((place) => place.place_id === ids.slice(3)));
  }
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};
const claudeReply = (text) => () => Response.json({ content: [{ type: "text", text }] });
const openAiReply = (content) => () => Response.json({ choices: [{ message: { content } }] });

const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO);
let ipN = 0;
async function post(body, targetRoute = route) {
  ipN += 1; // fresh IP per call so the per-IP limiter never decides a test
  const res = await targetRoute.POST(new Request("https://www.gowayfind.com/api/planner", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `203.0.113.${ipN}` },
    body: JSON.stringify(body),
  }));
  return { status: res.status, json: await res.json() };
}
const { plannerPersona, personaTalkFallback } = await import("../lib/plannerPersona.js");
const santa = plannerPersona("santa");

// 1. No key at all: hand written Santa line, labelled, zero provider calls.
{
  resetCalls();
  const r = await post({ message: "hi santa!", voice: "santa" });
  ok(r.status === 200 && r.json.mode === "clarify", "no city -> clarify");
  ok(r.json.reply === personaTalkFallback("santa", "hi santa!", []) && r.json.answerKind === "talk" && !/which (?:florida )?city/i.test(r.json.reply), "no key: a hello gets one of Santa's hand written talking lines, not the city and dates form (owner 2026-12-06)");
  ok(r.json.source === "deterministic" && r.json.fallbackReason === "not_configured", `no key: labelled deterministic + not_configured (got ${r.json.source}/${r.json.fallbackReason})`);
  ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "no key: zero grants or provider calls");
}

// Provide valid fixture credentials so gate tests cannot pass due to a missing key or cap.
process.env.ANTHROPIC_API_KEY = "sk-test-not-real";
process.env.OPENAI_API_KEY = "sk-openai-fixture";
process.env.OPENAI_MONTHLY_REQUEST_CAP = "7";
process.env.WAYFIND_GATE = "shut";
process.env.ANTHROPIC_MONTHLY_REQUEST_CAP = "5";
process.env.SUPABASE_URL = "https://stub.supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "stub-service-key";
net.openaiReply = openAiReply("Ho ho ho — a fellow cookie fan! 🍪 Which Florida city, and what dates?");
net.anthropicReply = claudeReply("Boo! Which city and when?");

// Social turns in the planner neither edit a draft nor send a visitor to checkout.
{
  const turn = message => post({ message, voice: "santa" });
  const joke = (await turn("Tell me a Christmas joke")).json;
  const next = (await post({ voice: "santa", message: "another joke", conversationHistory: [{ role: "assistant", text: joke.reply }] })).json;
  ok(joke.reply.includes("reinbrew") && next.reply !== joke.reply && !next.proposedPlan, "Santa responds to an encore with a fresh pun");
  const budget = (await turn("too expensive")).json;
  const amount = (await post({ voice: "santa", message: "$30", conversationHistory: [{ role: "assistant", text: budget.reply }] })).json;
  ok(budget.reply.includes("budget per person") && amount.reply.includes("$30 per person"), "a budget objection and its answer stay in context");
  const decline = (await turn("no thanks")).json;
  ok(decline.mode === "clarify" && !decline.reply.includes("?") && !decline.proposedPlan, "a decline ends the pitch");
  const booking = (await turn("Book a table for two in Tampa tomorrow at 7pm")).json;
  ok(booking.mode === "reserve" && !/confirmed|booked/i.test(booking.reply), "a table request reaches the booking flow without promising a table");
}

// A dinner objection carries a per-person budget forward and uses dated menu
// evidence. A researched menu can be shown even when tonight's hours are unknown.
{
  const realNow = Date.now;
  const today = "2026-11-30";
  Date.now = () => Date.parse(today + "T22:15:00Z");
  resetCalls();
  try {
    const first = await post({ message: "Too expensive", voice: "santa", outing: { city: "Parrish" } });
    const history = [{ role: "assistant", text: first.json.reply }];
    ok(first.json.reply === DINNER_BUDGET_QUESTION && !first.json.answerKind, "a budget objection asks only for the missing per-person amount");
    const { json: matched } = await post({ message: "$30 each", voice: "santa", outing: { city: "Parrish" }, conversationHistory: history });
    ok(matched.answerKind === "budget" && matched.outing?.budgetPerPerson === 30 && matched.picks?.length === 1
      && /Oar & Iron.*Burger.*\$18.*\$30.*before extras/i.test(matched.reply), "the amount is remembered and the actual Parrish menu price explains the pick");
    ok(matched.picks?.[0]?.cta?.href === "https://www.oarandiron.com/parrish" && matched.picks[0].take === null && !matched.proposedPlan,
      "the menu CTA opens the exact first-party source without repeating the price or touching the draft");
    const { json: total } = await post({ message: "$60 total", voice: "santa", outing: { city: "Parrish" }, conversationHistory: history });
    ok(total.reply === DINNER_BUDGET_QUESTION && total.outing?.budgetPerPerson == null, "a group total does not become a per-person cap");
    const { json: tonight } = await post({ message: "Dinner under $30 each tonight in Parrish", voice: "santa" });
    ok(tonight.answerKind === "budget" && (tonight.picks?.[0]?.statusLabel?.startsWith("Listed hours cover ")
      || /couldn’t verify a remaining time tonight/.test(tonight.reply)), "a dated menu alone cannot verify a time to go tonight");
    const { json: unknown } = await post({ message: "Dinner under $30 per person in Tampa", voice: "santa" });
    ok(unknown.answerKind === "budget" && unknown.picks?.length === 0 && /couldn’t verify/.test(unknown.reply), "a city without usable evidence gets an honest unknown");
    const draft = { city: "Parrish", state: "FL", startDate: "2026-12-01", endDate: "2026-12-01",
      days: [{ date: "2026-12-01", stops: [{ id: "ChIJZW-6RgAjw4gRDVp3TtAFsaM", slotLabel: "7:00 PM", price: "$9 fabricated" }] }] };
    const { json: checkedDraft } = await post({ message: "What would dinner cost?", voice: "santa", proposedPlan: draft, outing: { city: "Parrish" } });
    ok(checkedDraft.answerKind === "budget" && /Oar & Iron.*\$18/.test(checkedDraft.reply) && !checkedDraft.reply.includes("$9")
      && !checkedDraft.proposedPlan, "a draft question checks its actual stop by verified ID without rewriting the itinerary");
    ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "dinner pricing uses no model or paid grant");
    ok(readDinnerBudgetTurn("Orlando Nov 20 to 23, two adults, Christmas and food.") === null
      && readDinnerBudgetTurn("Dinner under $30 to $40 each").amount === null, "ordinary date ranges stay intact and monetary ranges do not silently become a cap");
    ok(["$$", "$19", "$70 total", "$15 to $25"].every(price =>
      !dinnerBudgetPrice({ id: "unverified-restaurant", category: "restaurant", price, priceNum: 1 }, today, 30)), "price tiers, unsourced numbers, totals and ranges do not prove restaurant prices");
    ok(["total", "shared", "estimate"].every(unit => !verifiedDinnerMenuPrice({
      checkedOn: today, url: "https://fixture.invalid/menu", items: [{ unit, name: "Pizza", dollars: 20 }],
    }, today, 30)), "structured menu data still requires the individual main unit");
    const ferraro = { id: "ChIJVaGvf6gkw4gROjdp7yQzLh4", category: "food" };
    const price = dinnerBudgetPrice(ferraro, today, 30);
    ok(price?.dollars === 15 && /online ordering menu.*Dine-in prices may differ/.test(dinnerPriceReason(price, 30))
      && dinnerBudgetPrice(ferraro, "2027-01-01", 30) === null, "online ordering amounts say so and stale evidence expires");
  } finally {
    Date.now = realNow;
  }
}

// 2. Shared gate shuts off paid model calls for both hosts. Open mode keeps each on its own provider and ledger.
{
  resetCalls();
  const santaClosed = await post({ message: "do you like cookies", voice: "santa" });
  ok(santaClosed.json.source === "deterministic" && santaClosed.json.fallbackReason === "gate_shut", `gate shut: Santa uses deterministic fallback (got ${santaClosed.json.source}/${santaClosed.json.fallbackReason})`);
  const booClosed = await post({ message: "hey boo", voice: "boo" });
  ok(booClosed.json.source === "deterministic" && booClosed.json.fallbackReason === "gate_shut", "gate shut: Boo uses deterministic fallback");
  ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "gate shut: neither host requests a grant or calls a provider");

  process.env.WAYFIND_GATE = "open";
  const r = await post({ message: "do you like cookies", voice: "santa" });
  ok(r.json.mode === "clarify" && r.json.source === "openai", `Santa model path: source openai (got ${r.json.source}/${r.json.fallbackReason})`);
  ok(r.json.reply === "Ho ho ho, a fellow cookie fan! 🍪 Which Florida city, and what dates?", `model reply used and cleaned (got ${JSON.stringify(r.json.reply)})`);
  ok(!("fallbackReason" in r.json), "a generated reply carries no fallbackReason");
  ok(net.openai.length === 1 && net.anthropic === 0, "gate open: Santa makes exactly one OpenAI call");
  ok(net.ledger.length === 1 && net.ledger[0].p_sku === "openai_santa_planner" && net.ledger[0].p_cap === 7, "Santa uses exactly one grant with the configured cap on its dedicated lane");
  ok(net.openai[0]?.model === "gpt-6.2-sol" && net.openai[0]?.reasoning_effort === "low", "Santa clarification uses GPT-6.2 Sol with low reasoning effort");

  resetCalls();
  const booOpen = await post({ message: "hey boo", voice: "boo" });
  ok(booOpen.json.source === "openai" && net.openai.length === 1 && net.anthropic === 0
    && net.ledger.length === 1 && net.ledger[0].p_sku === "openai_itinerary" && net.ledger[0].p_cap === 500,
    "Boo uses one OpenAI itinerary grant (cap 500, under $2) and no Claude call");
}

// 3. Santa still requires a budget and the ledger's permission.
{
  resetCalls();
  delete process.env.OPENAI_MONTHLY_REQUEST_CAP;
  const missingBudget = await post({ message: "what's up", voice: "santa" });
  ok(missingBudget.json.source === "deterministic" && missingBudget.json.fallbackReason === "missing_openai_request_cap"
    && net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "an open gate cannot spend without a configured cap");
  process.env.OPENAI_MONTHLY_REQUEST_CAP = "7";
  net.ledgerGrant = false;
  const r = await post({ message: "what's up", voice: "santa" });
  ok(r.json.source === "deterministic" && r.json.fallbackReason === "monthly_request_cap_reached_or_ledger_unavailable", `Santa cap reached: labelled ledger refusal (got ${r.json.fallbackReason})`);
  ok(r.json.reply === personaTalkFallback("santa", "what's up", []), "cap reached: Santa still answers in character");
  ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 1 && net.ledger[0].p_sku === "openai_santa_planner", "cap reached: only the Santa ledger is called");
  net.ledgerGrant = true;
}

// 4. Garbage model output falls back, labelled unusable_reply.
{
  resetCalls();
  net.openaiReply = openAiReply("{\"oops\":true}");
  const r = await post({ message: "yo", voice: "santa" });
  ok(r.json.source === "deterministic" && r.json.fallbackReason === "unusable_reply", `junk output: labelled unusable_reply (got ${r.json.fallbackReason})`);
}

// 5. Provider failure (billing): one attempt, labelled with the failure kind, no retry.
{
  resetCalls();
  net.openaiReply = () => new Response(JSON.stringify({ error: { message: "Your credit balance is too low to access the OpenAI API." } }), { status: 400, headers: { "content-type": "application/json" } });
  const r = await post({ message: "hello there", voice: "boo" });
  ok(r.json.source === "deterministic" && /billing|quota|http_error/.test(String(r.json.fallbackReason)), `provider failure: labelled with its kind (got ${r.json.fallbackReason})`);
  ok(r.json.reply === personaTalkFallback("boo", "hello there", []), "provider failure: Boo answers in Boo's voice");
  ok(net.openai.length === 1 && net.anthropic === 0, `provider failure: exactly one OpenAI attempt, no Claude call (got openai ${net.openai.length}, claude ${net.anthropic})`);
}

// 5b. A billing failure opens the shared OpenAI breaker, so neither host retries.
{
  resetCalls();
  const r = await post({ message: "still there?", voice: "boo" });
  ok(r.json.fallbackReason === "breaker_open" && net.openai.length === 0 && net.anthropic === 0, `breaker open: no retry storm, labelled breaker_open (got ${r.json.fallbackReason}, openai ${net.openai.length})`);
  net.openaiReply = openAiReply("Ho ho! Which Florida city, and what dates?");
  const santaOpen = await post({ message: "still there?", voice: "santa" });
  ok(santaOpen.json.source === "deterministic" && santaOpen.json.fallbackReason === "breaker_open" && net.openai.length === 0, "Santa shares the OpenAI account, so the same breaker stops Santa too");
}

// 5c. Claude check is off unless WAYFIND_PLANNER_CLAUDE_CHECK=on. It can reject
// a line, and it never rewrites the answer the visitor would have seen.
{
  const { resetBreaker } = await import("../lib/providerHealth.js");
  await resetBreaker("openai");
  process.env.WAYFIND_PLANNER_CLAUDE_CHECK = "on";
  resetCalls();
  net.openaiReply = openAiReply("Which Florida city should I look in for you?");
  net.anthropicReply = claudeReply("NO");
  const rejected = await post({ message: "hey there friend", voice: "boo" });
  ok(rejected.json.source === "deterministic" && rejected.json.fallbackReason === "claude_check" && net.openai.length === 1 && net.anthropic === 1, `optional Claude check can reject an OpenAI line (got ${rejected.json.source}/${rejected.json.fallbackReason}, openai ${net.openai.length}, claude ${net.anthropic})`);
  delete process.env.WAYFIND_PLANNER_CLAUDE_CHECK;
  resetCalls();
  net.openaiReply = openAiReply("Which Florida city should I look in for you?");
  const plain = await post({ message: "hey there friend", voice: "wayfind" });
  ok(plain.json.source === "openai" && net.anthropic === 0 && net.openai.length === 1, "with the flag off, the planner does not call Claude");
}

// 6. Memory: "Tampa please" then "this weekend, two adults, christmas lights" (no
//    city in the second turn) is NOT asked for a city again.
{
  resetCalls();
  net.openaiReply = openAiReply("not json, the plan path will fall back");
  const control = await post({ message: "this weekend, two adults, christmas lights", voice: "santa", recent: [] });
  ok(control.json.mode === "clarify", "control: the second turn alone has no city, so on its own it is asked for one");
  const r = await post({ message: "this weekend, two adults, christmas lights", voice: "santa", recent: ["Tampa please"] });
  ok(r.json.mode !== "clarify", `with the earlier "Tampa" turn the host remembers the city and does not ask again (got ${r.json.mode})`);
}

// A weekday museum shop and a restaurant without hours cannot establish
// activity slots. Exercise the real route after the normal tonight → tomorrow handoff.
{
  const dir = mkdtempSync(path.join(tmpdir(), "wf-parrish-activity-"));
  const fixture = path.join(dir, "places.json");
  const sourceOverrides = new Map([
    [path.join(REPO, "app/api/search/route.js"), `import { readFileSync } from "node:fs";
      export function GET() { return Response.json({ places: JSON.parse(readFileSync(${JSON.stringify(fixture)}, "utf8")) }); }`],
    [path.join(REPO, "lib/plannerLocalInventory.js"), `export const getFirstPartyAtlasPlaces = () => []; export const firstPartyCall = () => null;
      export const getPublishedChristmasResearchRows = () => []; export const inferFloridaCityFromAddress = () => null;`],
    [path.join(REPO, "app/api/christmas/browse/route.js"), "export const GET = () => Response.json({ cards: [] });"],
  ]);
  const clock = Date.now;
  try {
    Date.now = () => Date.parse("2026-12-04T02:00:00Z"); // Thursday evening in Parrish.
    const isolatedRoute = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO, { sourceOverrides });
    const location = { city: "Parrish", lat: 27.586, lng: -82.425, businessStatus: "OPERATIONAL" };
    const ownedHours = {
      periods: [{ open: { day: 5, hour: 12, minute: 0 }, close: { day: 5, hour: 16, minute: 0 } }],
      source: "editorial_curated", timezone: "America/New_York", verifiedAt: "2026-12-03T15:00:00Z",
    };
    const unknown = { ...location, id: "unknown-hours-cafe", name: "Unknown Hours Cafe", category: "restaurant" };
    const shop = { ...location, id: "ChIJ______8sw4gRMudh58gsGMU", name: "Florida Railroad Museum", category: "museum", ownedHours };
    const tour = { ...location, id: "boat-tour-office", name: "Boat Tour Office", primaryType: "boat_tour_agency", ownedHours };
    const show = { ...location, id: "evening-theater", name: "Evening Theater", primaryType: "performing_arts_theater", ownedHours };
    const unverified = [unknown, shop, tour, show];
    const valid = { ...location, id: "verified-hours-gallery", name: "Verified Hours Gallery", category: "museum", ownedHours };
    writeFileSync(fixture, JSON.stringify(unverified));
    const tonight = await post({ voice: "santa", message: "What can we do tonight in Parrish?" }, isolatedRoute);
    const tomorrow = () => post({ voice: "santa", message: "tomorrow", outing: tonight.json.outing,
      conversationHistory: [{ role: "assistant", text: tonight.json.reply }] }, isolatedRoute);
    process.env.WAYFIND_GATE = "open";
    resetCalls();
    net.openaiReply = openAiReply(JSON.stringify({ focus: "dinner", reply: "Go to the tour office at noon" }));
    const empty = await tomorrow();
    ok(empty.json.source === "openai" && empty.json.followUps?.[0]?.id === "dinner"
      && !empty.json.reply.includes("tour office") && net.openai.length === 1,
      "With no verified visit, OpenAI can select a next question but cannot invent a stop");
    ok(empty.status === 200 && empty.json.mode === "empty_inventory" && !empty.json.proposedPlan
      && /couldn.t verify any visit times near Parrish/i.test(empty.json.reply),
      "tomorrow in Parrish offers no timed itinerary for a shop-only museum, tour office, theater without a showtime, or cafe without hours");
    writeFileSync(fixture, JSON.stringify([...unverified, valid]));
    for (const gate of ["shut", "open"]) {
      process.env.WAYFIND_GATE = gate;
      resetCalls();
      net.openaiReply = openAiReply(JSON.stringify({ title: "Museum tour", reply: "Visit the Florida Railroad Museum",
        days: [{ date: "2026-12-04", stops: [{ id: shop.id, slotLabel: "10:00 AM" }, { id: valid.id, slotLabel: "7:00 AM" }] }] }));
      const checked = await tomorrow();
      ok(checked.json.followUps?.length === 3 && checked.json.followUps.every(x => x.text.includes("Parrish") && x.text.includes("2026-12-04")),
        "Santa offers three follow-ups that preserve the new date and destination");
      if (gate === "open") {
        const choices = JSON.parse(net.openai[0].messages[1].content).options;
        ok(choices.length === 1 && choices[0].name === valid.name && Object.keys(choices[0].slots).length > 0,
          "Only verified times and eligible activities reach the single-day model");
      }
      const days = checked.json.proposedPlan?.days || [];
      const stops = days.flatMap(day => day.stops);
      ok(checked.status === 200 && checked.json.mode === "propose_trip" && days.length === 1 && days[0].date === "2026-12-04"
        && checked.json.source === (gate === "open" ? "openai" : "deterministic") && net.openai.length === (gate === "open" ? 1 : 0)
        && stops.length === 1 && stops[0].id === valid.id && /^(?:12|[1-3]):[0-5]\d PM$/.test(stops[0].slotLabel)
        && unverified.every(place => !checked.json.reply.includes(place.name)),
        `tomorrow with the model gate ${gate} schedules only the verified gallery during its listed Friday hours (got ${checked.json.mode}/${checked.json.source}: ${JSON.stringify(stops.map(({ id, slotLabel }) => [id, slotLabel]))})`);
    }

    resetCalls();
    net.openaiReply = () => {
      const { options } = JSON.parse(net.openai.at(-1).messages[1].content);
      return openAiReply(JSON.stringify({ codes: [Object.keys(options[0].slots)[0]] }))();
    };
    const rainy = await post({ voice: "santa", message: "tomorrow", outing: tonight.json.outing,
      proposedPlan: { city: "Parrish", days: [{ date: "2026-12-03", stops: [{ id: shop.id, slotLabel: "9:00 PM" }] }] },
      conversationHistory: [{ role: "user", text: "What can we do tonight in Parrish?" },
        { role: "assistant", text: "A cafe lists hours that cover 9:00 PM. Parrish, Thu, Dec 3: up to 76% chance of rain." }] }, isolatedRoute);
    ok(rainy.json.source === "openai" && rainy.json.mode === "propose_trip"
      && rainy.json.proposedPlan?.days[0]?.date === "2026-12-04" && rainy.json.proposedPlan.days[0].stops[0].id === valid.id,
      "An itinerary with a forecast note still replans tomorrow, binding model picks to the requested local date");

    ok(net.openai.length === 1 && net.openai[0].model === "gpt-5.4-mini" && net.openai[0].reasoning_effort === "none",
      "Verified one-day options use one fast OpenAI selection");
    const format = net.openai[0].response_format;
    const schema = format.json_schema?.schema;
    ok(format.type === "json_schema" && format.json_schema.strict && schema.additionalProperties === false
      && schema.properties.codes.minItems === 1 && schema.properties.codes.maxItems === 1
      && JSON.stringify(schema.properties.codes.items.enum) === JSON.stringify(Object.keys(JSON.parse(net.openai[0].messages[1].content).options[0].slots)),
      "Only real, verified time codes are permitted on the wire, even for a single eligible place");
    const { bindDaySelection } = await import("../lib/plannerNext.js");
    const lookup = new Map([["A0", { id: valid.id, slotLabel: "12:00 PM" }]]);
    for (const codes of [["ZZ"], ["A0","A0"], ["A0","A1"]]) {
      ok(!JSON.parse(bindDaySelection(JSON.stringify({ codes }), { lookup }, "2026-12-04")).days,
        "Unlisted or repeated codes do not become stops");
    }
    // Give the multi-day model contract a verified option on each date.
    const tampa = { city: "Tampa", lat: 27.95, lng: -82.46, businessStatus: "OPERATIONAL" };
    const saturday = { ...ownedHours, periods: [{ open: { day: 6, hour: 11, minute: 0 }, close: { day: 6, hour: 18, minute: 0 } }] };
    writeFileSync(fixture, JSON.stringify([
      { ...tampa, id: "holiday-gallery", name: "Christmas Lights Gallery", category: "museum", ownedHours,
        experienceProfile: { category: "arts", subcategory: "gallery", facets: ["christmas"] } },
      { ...tampa, id: "holiday-cafe", name: "Holiday Cafe", category: "restaurant", ownedHours: saturday },
    ]));
    resetCalls();
    net.openaiReply = () => {
      const { CANDIDATES, plannedDays } = JSON.parse(net.openai.at(-1).messages[1].content);
      const used = new Set();
      const days = plannedDays.map((date) => {
        const candidate = CANDIDATES.find((entry) => entry.validDays.includes(date) && !used.has(entry.id));
        if (!candidate) return { date, stops: [] };
        used.add(candidate.id);
        return { date, stops: [{ id: candidate.id }] };
      });
      return openAiReply(JSON.stringify({ title: "Invented Title", reply: "Go to Outside Catalog Grill", days }))();
    };
    const r = await post({ message: "Plan December 4 to 5 in Tampa with Christmas lights and food", voice: "santa" }, isolatedRoute);
    ok(r.json.source === "openai" && r.json.mode === "propose_trip" && net.openai.length === 1
      && net.openai[0]?.model === "gpt-6.2-sol" && net.openai[0]?.reasoning_effort === "medium" && net.openai[0]?.response_format?.type === "json_object",
      "a two-day Santa plan uses one OpenAI GPT-6.2 Sol structured request with medium reasoning");
    ok(r.json.proposedPlan?.title === "Tampa Itinerary" && !r.json.reply.includes("Outside Catalog Grill"),
      "the model cannot describe an unsupported stop or show an invented title in the finished plan");
    const [system, user] = net.openai[0]?.messages || [];
    const prompt = user ? JSON.parse(user.content) : {};
    ok(prompt.CANDIDATES?.some((candidate) => candidate.experienceFacets?.includes("christmas"))
      && Buffer.byteLength(system.content + "\n" + user.content, "utf8") <= 16_384,
    "the existing model receives catalog evidence within its prompt budget");
    // Delray Beach names the destination, not an instruction to visit a beach after dark.
    Date.now = () => Date.parse("2026-12-14T04:00:00Z");
    process.env.WAYFIND_GATE = "shut";
    writeFileSync(fixture, JSON.stringify([{ ...location, lat: 26.46, lng: -80.07, city: "Delray Beach",
      id: "beach-without-hours", name: "Beach Park", primaryType: "beach" }]));
    const late = await post({ voice: "santa", message: "What can we do tonight in Delray Beach?" }, isolatedRoute);
    const stop = late.json.proposedPlan?.days[0]?.stops[0];
    ok(late.json.mode === "propose_trip" && late.json.outing?.city === "Delray Beach"
      && stop?.id !== "beach-without-hours" && stop?.slotLabel === "11:15 PM" && !late.json.picks?.length,
      "Late Delray Beach returns a verified local time, never an untimed park (" + late.json.mode + " " + late.json.reply + ")");
    const explicit = await post({ voice: "santa", message: "Show me two beaches tonight in Delray Beach" }, isolatedRoute);
    ok(!explicit.json.picks?.some(p => p.id === "beach-without-hours"), "An explicit beach request cannot revive an unverified park");
    Date.now = () => Date.parse("2026-12-14T13:37:00Z");
    writeFileSync(fixture, "[]");
    process.env.WAYFIND_GATE = "open";
    for (const [city, venue] of [["Fort Myers", "Downtown House of Pizza"], ["Ocala", "Mutiny Bar Ocala"]]) {
      resetCalls();
      net.openaiReply = () => {
        const request = net.openai.at(-1);
        const option = JSON.parse(request.messages[1].content).options.find(o => o.name === venue);
        return openAiReply(JSON.stringify({ id: option.id, focus: "indoors" }))();
      };
      const result = await post({ voice: "santa", message: "What can we do tonight in " + city + "?" }, isolatedRoute);
      const first = result.json.proposedPlan?.days[0]?.stops[0];
      const allowed = net.openai[0]?.response_format?.json_schema?.schema.properties.id?.enum || [];
      ok(net.openai.length === 1 && allowed.includes("A") && result.json.source === "openai" && first?.name === venue
        && first.slotLabel === "5:00 PM", city + " can plan a verified evening before 8pm: " + result.json.reply);
    }
    process.env.WAYFIND_GATE = "shut";
    const family = await post({ voice: "santa", message: "What can we do with kids tonight in Ocala?" }, isolatedRoute);
    ok(family.json.proposedPlan?.days[0]?.stops[0]?.name?.startsWith("Waffle House"),
      "The Ocala evening supplement offers food to families, never a bar: " + family.json.reply);
  } finally {
    process.env.WAYFIND_GATE = "open";
    Date.now = clock;
    rmSync(dir, { recursive: true, force: true });
  }
}

// 7. Known city, no dates phrase that asks for dates -> clarifyDates line, no provider call.
{
  resetCalls();
  const r = await post({ message: "plan a florida christmas trip to Tampa", voice: "santa" });
  ok(r.json.mode === "clarify" ? r.json.fallbackReason === "not_needed" && net.openai.length === 0 && net.anthropic === 0 && /Tampa/.test(r.json.reply) : r.json.mode !== "clarify",
    `city known: either the dates question names Tampa and costs no AI call, or planning starts (got ${r.json.mode}/${r.json.fallbackReason})`);
}

// 8. Voice normalisation.
{
  resetCalls();
  const r = await post({ message: "hey", voice: "grinch" });
  ok(r.json.voice === "wayfind", "unknown voice -> wayfind");
}

// Vibe picks and named-card similarity go through the same owned catalog as the place-card chips.
{
  resetCalls();
  const dir = mkdtempSync(path.join(tmpdir(), "wf-planner-catalog-"));
  const fixture = path.join(dir, "catalog.json");
  delete process.env.SUPABASE_URL;
  process.env.WAYFIND_SEARCH_CARD_FIXTURE = fixture;
  const point = { lat: 27.95, lng: -82.46 };
  const place = (id, name, editorial) => ({
    place_id: id, name, editorial, ...point, locality: "Tampa", status: "OPERATIONAL",
    primary_type: "restaurant", google_types: ["restaurant"], category: "food", signals: { rating: 4.8, reviews: 50 },
  });
  const day = addCalendarDays(siteTodayStr(), 1);
  const event = (id, name, free) => ({
    event_id: id, slug: id, event_name: name, venue: "Tampa Test Hall", city: "Tampa", state: "FL", ...point,
    category: "family", audience: ["families"], event_status: "scheduled", start_date: day, end_date: day,
    is_free: free, verification_confidence: "high", source_tier: 1, card_hook: "Official fixture listing",
  });
  try {
    writeFileSync(fixture, JSON.stringify({
      places: [
        place("seed-seed", "Atlas Example Grill", "A waterfront setting"),
        place("roof-match", "Terrace Test Grill", "A rooftop restaurant with a cozy room"),
        place("water-match", "Bay Test Grill", "A waterfront restaurant with a relaxed room"),
        place("live-dining", "Evening Test Grill", "Live music with dinner"),
        {
          ...place("live-bar", "Concert Test Bar", "Live music every evening"),
          google_types: ["bar"], primary_type: "bar", category: "nightlife", signals: { rating: 5, reviews: 800 },
        },
      ],
      events: [event("free-test-event", "Free Family Test Event", true), event("paid-test-event", "Paid Family Test Event", false)],
    }));
    // Only the fixture catalog may answer here. Wayfind's own atlas places carry verified hours, so a real
    // restaurant that is open "tomorrow" outranks fixture rows without hours, and whether it does depends on
    // the date the test runs (Ocean Prime closes Dec 24 and 25). Stub the atlas so the result never moves.
    const catalogRoute = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO, { sourceOverrides: new Map([
      [path.join(REPO, "lib/plannerLocalInventory.js"), `export const getFirstPartyAtlasPlaces = () => []; export const firstPartyCall = () => null;
        export const getPublishedChristmasResearchRows = () => []; export const inferFloridaCityFromAddress = () => null;`],
    ]) });
    const food = await post({ message: "Give me one cozy restaurant in Tampa tomorrow" }, catalogRoute);
    ok(food.json.mode === "recommend" && food.json.picks?.map((pick) => pick.id).join(",") === "roof-match", "a vibe and category request finds the evidence-backed match");
    const liveDining = await post({ message: "Give me two restaurants with live music in Tampa tomorrow" }, catalogRoute);
    ok(liveDining.json.mode === "recommend" && liveDining.json.ask?.subject === "food"
      && liveDining.json.picks?.length === 0 && /couldn’t verify.*live music/i.test(liveDining.json.reply),
    "a restaurant's evergreen live music tag cannot confirm a show for tomorrow");
    const undatedMusic = await post({ message: "Give me two restaurants with live music in Tampa" }, catalogRoute);
    ok(undatedMusic.json.mode === "recommend" && undatedMusic.json.picks?.map((pick) => pick.id).join(",") === "live-dining",
      "an undated request can still discover places tagged with live music");
    const liveMuseum = await post({ message: "Give me two museums with live music in Tampa tomorrow" }, catalogRoute);
    ok(liveMuseum.json.mode === "recommend" && liveMuseum.json.ask?.subject === "museums"
      && liveMuseum.json.picks?.length === 0, "a museum request with no music matches does not suggest restaurants or bars");
    const similar = await post({ message: "More like this near Tampa tomorrow", seedPlace: { id: "seed-seed", city: "Tampa" } }, catalogRoute);
    ok(similar.json.mode === "recommend" && similar.json.picks?.[0]?.id === "water-match", "a similar request excludes the seed and prioritizes a shared vibe");
    const events = await post({ message: "Give me two free family events in Tampa tomorrow" }, catalogRoute);
    const [pick] = events.json.picks || [];
    ok(events.json.picks?.length === 1 && pick.id === "event:free-test-event" && pick.name === "Free Family Test Event" && pick.status === "later", "a date-bound event request preserves the event identity and excludes a paid event");
    ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "ordinary catalog picks use the owned inventory without a model call");
  } finally {
    delete process.env.WAYFIND_SEARCH_CARD_FIXTURE;
    rmSync(dir, { recursive: true, force: true });
  }
}

// The recommendation joins a fresh, dated official listing to the exact owned venue. No model can pad the list.
{
  const realNow = Date.now;
  const today = "2026-12-13";
  const day = "2026-12-14";
  const sourceUrl = "https://grill.test.example/events/acoustic-monday";
  const point = { lat: 27.95, lng: -82.46 };
  const restaurant = (id, name, type = "restaurant") => ({
    place_id: id, name, ...point, locality: "Tampa", status: "OPERATIONAL",
    primary_type: type, google_types: [type], category: type === "bar" ? "nightlife" : "food",
    signals: { rating: 4.8, reviews: 100 },
  });
  const event = (id, name, venue, place_id, extra = {}) => ({
    event_id: id, event_name: name, venue, place_id, slug: id, city: "Tampa", state: "FL",
    ...point, category: "music", source_type: "official", source_tier: 1, verification_confidence: "high", card_hook: "Official performance",
    timezone: "America/New_York", start_date: day, end_date: day, start_time: "19:00", end_time: "21:00",
    event_status: "scheduled", official_event_url: sourceUrl, ...extra,
  });
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://stub.supabase.test";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-stub-for-curated-reads-only";
  net.musicVenues = [
    restaurant("confirmed-place", "Acoustic Test Grill"), restaurant("wrong-date", "Wrong Day Restaurant"),
    restaurant("confirmed-bar", "Music Test Bar", "bar"), restaurant("canceled-place", "Cancelled Theater Restaurant"),
    restaurant("unlinked-place", "Acoustic Test Grill Branch"),
  ];
  net.musicEvents = [
    event("monday-acoustic-show", "Monday Acoustic Show", "Acoustic Test Grill", "confirmed-place"),
    event("monday-bar-show", "Monday Bar Concert", "Music Test Bar", "confirmed-bar"),
    event("other-day-show", "Sunday Acoustic Show", "Wrong Day Restaurant", "wrong-date", { start_date: today, end_date: today }),
    event("canceled-show", "Canceled Concert", "Cancelled Theater Restaurant", "canceled-place", { event_status: "cancelled" }),
    event("set-without-an-venue", "Neighbor Concert", "Acoustic Test Grill Branch", "neighboring-venue"),
    event("unverified-run", "Holiday Music Run", "Wrong Day Restaurant", "wrong-date", { start_date: today, end_date: "2026-12-22", select_nights: true }),
  ];
  Date.now = () => Date.parse(`${today}T20:00:00Z`);
  resetCalls();
  try {
    const musicRoute = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO);
    const { json: found } = await post({ message: "Give me two restaurants with live music in Tampa tomorrow" }, musicRoute);
    const [pick] = found.picks || [];
    ok(found.mode === "recommend" && found.answerKind === "confirmed_live_music" && found.ask?.subject === "food"
      && found.picks?.length === 1 && pick?.id === "confirmed-place" && pick.liveMusicShow?.title === "Monday Acoustic Show"
      && pick.liveMusicShow.date === day && pick.liveMusicShow.sourceUrl === sourceUrl && /7pm/i.test(pick.statusLabel)
      && /only confirm 1 of the 2/i.test(found.reply), "the exact Tampa request returns one place with Monday proof and never pads it");
    ok(net.musicRead?.uncached && net.musicRead.through === `lte.${day}`, "the read is fresh and bounded to the requested date");
    const { json: standalone } = await post({ message: "Find live music in Tampa on December 14", voice: "wayfind" }, musicRoute);
    ok(standalone.picks?.length > 0 && standalone.picks.every((p) => p.liveMusicShow?.date === day)
      && standalone.picks.some((p) => p.id === "event:monday-bar-show"),
    `standalone music returns actual shows, including non-restaurant venues (${standalone.mode}: ${standalone.reply})`);
    const { json: missing } = await post({ message: "Give me two restaurants with live music in Tampa on December 16" }, musicRoute);
    ok(missing.answerKind === "confirmed_live_music" && missing.picks?.length === 0 && /Dec 16/.test(missing.reply),
      "a date with no occurrence answers honestly and keeps the requested date");

    const address = "123 Test Ave, Tampa, FL 33606";
    const noRating = (id, name, overrides = {}) => ({
      ...restaurant(id, name), refreshed_at: `${today}T19:00:00Z`,
      signals: { official_address: address }, ...overrides,
    });
    net.musicVenues.push(
      noRating("unrated-place", "Acoustic Bistro"),
      noRating("wrong-branch", "Branch Bistro", { signals: { official_address: "456 Test Ave, Tampa, FL 33606" } }),
      noRating("closed-bistro", "Closed Bistro", { status: "CLOSED_PERMANENTLY" }),
      noRating("stale-bistro", "Stale Bistro", { refreshed_at: "2026-10-01T19:00:00Z" }),
      noRating("private-bistro", "Excluded Bistro", { excluded: true }),
      noRating("not-official", "Community Bistro"),
      noRating("unrated-bar", "Unrated Bar", { primary_type: "bar", google_types: ["bar"], category: "nightlife" }),
    );
    net.musicEvents.push(
      event("bistro-show", "Acoustic Set at the Bistro", "Acoustic Bistro", "unrated-place", { address }),
      event("bistro-second-show", "A Second Acoustic Set", "Acoustic Bistro", "unrated-place", { address }),
      event("wrong-branch-show", "Branch Concert", "Branch Bistro", "wrong-branch", { address }),
      event("closed-bistro-show", "Closed Bistro Concert", "Closed Bistro", "closed-bistro", { address }),
      event("stale-bistro-show", "Stale Bistro Concert", "Stale Bistro", "stale-bistro", { address }),
      event("private-bistro-show", "Private Bistro Concert", "Excluded Bistro", "private-bistro", { address }),
      event("unofficial-listing", "Community Café Concert", "Community Bistro", "not-official", { address, source_type: "community" }),
      event("unrated-bar-show", "Neighborhood Bar Concert", "Unrated Bar", "unrated-bar", { address }),
    );
    const { json: fallback } = await post({ message: "Give me three restaurants with live music in Tampa on December 14, 2026" }, musicRoute);
    const [ratedPick, eventPick] = fallback.picks || [];
    ok(fallback.picks?.length === 2 && ratedPick?.id === "confirmed-place" && ratedPick.score > 0
      && eventPick?.id === "event:bistro-show" && eventPick.href === "/florida-events/bistro-show" && eventPick.score === null
      && eventPick.venuePlaceId === "unrated-place"
      && eventPick.liveMusicShow?.venue === "Acoustic Bistro" && eventPick.cta?.href === sourceUrl && /only confirm 2 of the 3/i.test(fallback.reply),
      "the exact unrated restaurant supplies one official event card after ranked restaurants, with its source and no place score");
    const { json: cuisine } = await post({ message: "Give me two Mexican restaurants with live music in Tampa on December 14, 2026" }, musicRoute);
    ok(cuisine.picks?.length === 0, "an unrated restaurant's event cannot fill a request with an unconfirmed extra facet");
    net.musicVenues.push(noRating("restricted-bistro", "Members Only Bistro"));
    net.musicEvents.push(event("restricted-show", "A Members Lounge Concert", "Members Only Bistro", "restricted-bistro", { address }));
    const { json: santaMusic } = await post({ message: "Give me four restaurants with live music in Tampa on December 14, 2026", voice: "santa" }, musicRoute);
    ok(santaMusic.answerKind === "confirmed_live_music" && santaMusic.picks?.length === 2
      && !santaMusic.picks.some((candidate) => candidate.venuePlaceId === "restricted-bistro"),
      "Santa checks the restaurant's restrictions before offering its confirmed show");
    ok(net.openai.length === 0 && net.anthropic === 0 && net.ledger.length === 0, "confirmed show replies cannot be rewritten by an AI provider");
  } finally {
    Date.now = realNow;
    delete net.musicEvents;
    delete net.musicVenues;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  }
}

globalThis.fetch = realFetch;
if (fails.length) {
  for (const f of fails) console.error("test-planner-host-voice: FAIL: " + f);
  process.exit(1);
}
console.log(`test-planner-host-voice: OK, ${n} assertions (real /api/planner route, network stubbed: OpenAI for Santa and for the other hosts, Claude check off by default; fallbacks, memory, and voice normalization)`);
