// The chat and the search box are one (owner 2026-12-31: "bring that chat into the search function because the search function
// already has a lot of things plugged into it ... without removing the location ... the user can actually pick the location
// from there"). By CALL on the real route, with place rows for both hosts and every paid address refused:
//   1. a place asked for by name comes back as that place, a guide, event page or coupon as a link, with no AI and no Google;
//   2. a place that serves what the visitor is allergic to is never offered, on Santa's chat and on Wayfind's;
//   3. "somewhere for dinner with kids tonight" gives places to choose from, and a town alone is not a three day trip;
//   4. the picked location decides "near me", and a newer pick beats a town typed before it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { readAsk } from "../lib/plannerAsk.js";
import { isKindAsk, namedPlaces, nearbyDeals, pickFinds, readSiteAsk, townAlone } from "../lib/siteFinds.js";
import { looksLikeChatQuestion } from "../lib/askChat.js";
import { packPlannerThread, resolvePlannerOpen } from "../lib/plannerArrival.js";
import { withoutTownNames } from "../lib/plannerParse.js";
import { lateAnswer, movedNote } from "../lib/santaArea.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, "test-chat-uses-search: " + msg); n += 1; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, "test-chat-uses-search: " + msg); n += 1; };

// 1. What a message asks the site for. PURE.
for (const [text, topic, named, want] of [
  ["Mote Aquarium", "mote aquarium", true, null], ["is Mote Aquarium open today?", "mote aquarium", true, null],
  ["tell me about Anna Maria Oyster Bar", "anna maria oyster bar", true, null], ["is Mote Aquarium good for toddlers?", "mote aquarium", true, null],
  ["any coupons?", "", false, "coupon"], ["coupons near sarasota", "", false, "coupon"], ["manatees", "manatees", false, null],
  ["Mote Aquarium Sarasota", "mote aquarium", true, null], ["harbor garden grill sarasota fl", "harbor garden grill", true, null], ["Hard Rock Cafe Tampa", "hard rock cafe", true, null], ["Cafe Venice", "cafe venice", true, null], ["Dali Museum St Pete", "dali museum", true, null],
  ["gasparilla festival saturday", "gasparilla festival", true, "event"], ["Ruby Tuesday", "ruby tuesday", true, null],
]) {
  const ask = readSiteAsk(text);
  eq([ask?.topic, ask?.named, ask?.want], [topic, named, want], `"${text}" is read as ${topic || want}`);
}
for (const text of ["hi", "thanks!", "Sarasota", "Tampa, FL", "ok"]) ok(!readSiteAsk(text), `control: "${text}" names nothing to look up`);
for (const topic of ["dinner", "coffee shops", "best beaches"]) ok(isKindAsk(topic), `"${topic}" is a kind of place, so the picks answer it`);
ok(!isKindAsk("mote aquarium") && !isKindAsk("manatees"), "control: a name or a subject is not a kind of place");

const rows = [
  { kind: "guide", title: "Robinson Preserve: Bradenton's trails", href: "/guides/robinson-preserve-bradenton" },
  { kind: "guide", title: "Preserve your holiday photos", href: "/guides/photos" },
  { kind: "guide", title: "Robinson Preserve", href: "https://elsewhere.example/robinson-preserve" },
  { kind: "guide", title: "Robinson Preserve", href: "//elsewhere.example/robinson-preserve" },
  { kind: "guide", title: "Robinson Preserve", href: "/\t/elsewhere.example/robinson-preserve" },
  { kind: "place", title: "Robinson Preserve", href: "/p/x" },
];
eq(pickFinds(rows, readSiteAsk("guide to Robinson Preserve")).map((f) => f.href), ["/guides/robinson-preserve-bradenton"], "only a page that carries every word, on this site; one shared word, another site and a place row stay out");
eq(namedPlaces([{ name: "Mote Marine Laboratory & Aquarium" }, { name: "Tampa Aquarium" }, { name: "Mote Marine", itemType: "event" }], readSiteAsk("Mote Aquarium")).map((p) => p.name), ["Mote Marine Laboratory & Aquarium"], "a name match needs every word of the name");
const deals = [{ kind: "coupon", title: "Far", href: "/coupons#a", city_slug: "orlando", secondary: "Coupon · Orlando" }, { kind: "coupon", title: "Near", href: "/coupons#b", city_slug: "sarasota", secondary: "Coupon · Sarasota" },
  { kind: "coupon", title: "Unknown", href: "/coupons#c", city_slug: null, secondary: "Coupon · Lithia" }, { kind: "coupon", title: "Everywhere", href: "/coupons#d", city_slug: null, secondary: "Coupon · Nationwide" }];
eq(nearbyDeals(deals, { origin: { lat: 27.336, lng: -82.531 } }).map((d) => d.title), ["Near", "Everywhere"], "a deal called near is near, and one with no known town is not guessed");
ok(townAlone("Tampa, FL")?.name === "Tampa" && !townAlone("Tampa Bay Brewing") && !townAlone("dinner in Tampa"), "a town by itself is told apart from a name or an ask that holds one");

// 2. Choices, not one timed stop.
for (const text of ["somewhere for dinner with kids tonight", "where can we eat tonight", "a good place for lunch tomorrow", "restaurants near Bradenton tonight",
  "events this weekend", "things to do in Sarasota tomorrow", "what's happening tonight"]) eq(readAsk(text, { plannerIntent: true }).kind, "picks", `"${text}" gets places to choose from`);
for (const text of ["plan my saturday in Sarasota", "3 days in Sarasota with good restaurants near the beach", "build me an itinerary", "3 days of things to do in Tampa", "things to do on a weekend trip"]) eq(readAsk(text, { plannerIntent: true }).kind, "plan", `control: "${text}" is still a plan`);
ok(looksLikeChatQuestion("somewhere for dinner with kids"), "that sentence typed in the search box goes to the chat");
for (const text of ["Anywhere Fitness", "A Place In The Sun", "Mote Aquarium", "Sarasota", "coffee"]) ok(!looksLikeChatQuestion(text), `control: "${text}" still searches`);

// 3. The real route on both hosts, with real rows and no paid call.
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_MAPS_SERVER_KEY", "WAYFIND_GATE", "WAYFIND_SEARCH_UNDERSTAND", "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) delete process.env[k];
  process.env.NEXT_PUBLIC_POSTHOG_DISABLED = "1";
  process.env.SUPABASE_URL = "https://wfproj.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "ey-fixture-key-for-tests-0000000000000000000";
  const realNow = Date.now;
  Date.now = () => Date.parse("2027-01-12T17:00:00Z");
  const row = (place_id, name, locality, lat, lng, category, primary_type) => ({ place_id, name, locality, lat, lng, category, primary_type, google_types: [primary_type], cuisines: [],
    status: "OPERATIONAL", excluded: false, signals: { rating: 4.6, reviews: 2300 }, refreshed_at: "2027-01-12T00:00:00Z" });
  const INVENTORY = [
    row("ChIJmote000000000000000001", "Mote Marine Laboratory & Aquarium", "Sarasota", 27.3336, -82.5776, "attractions", "aquarium"),
    row("ChIJoyst000000000000000001", "Harbor Oyster Bar", "Sarasota", 27.336, -82.54, "food", "seafood_restaurant"),
    row("ChIJgrill00000000000000001", "Harbor Garden Grill", "Sarasota", 27.337, -82.535, "food", "american_restaurant"),
  ];
  const paid = [];
  let searches = 0;
  globalThis.fetch = async (url) => {
    const u = String(url && url.url ? url.url : url);
    if (/openai\.com|anthropic\.com|googleapis\.com|google\.com\/maps/.test(u)) { paid.push(u); throw new Error("no paid call here"); }
    if (/wf_search_documents_query/.test(u)) searches += 1;
    if (/\/wf_inventory\?/.test(u) && /name/.test(u)) return Response.json(INVENTORY);
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO);
  let ip = 0;
  const sarasota = { homeCity: "Sarasota, FL", point: { lat: 27.336, lng: -82.531 }, locatedBy: "picked", conversationHistory: [] };
  const post = async (body) => {
    ip += 1;
    const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST",
      headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `203.0.113.${ip}` }, body: JSON.stringify({ ...sarasota, ...body }) }));
    return res.json();
  };
  for (const voice of ["santa", "wayfind"]) {
    const mote = await post({ voice, message: "Mote Aquarium" });
    eq([mote.source, (mote.picks || []).map((p) => p.name)], ["deterministic", ["Mote Marine Laboratory & Aquarium"]], `${voice}: a name brings back that place`);
    ok(/^\/p\//.test(mote.picks[0].href) && /hours/i.test(mote.reply), `${voice}: with its own page and an honest line on hours: ${mote.reply}`);

    const guide = await post({ voice, message: "guide to Robinson Preserve" });
    eq((guide.finds || []).map((f) => f.href), ["/guides/robinson-preserve-bradenton"], `${voice}: the guide is one tap away`);
    const coupons = await post({ voice, message: "any coupons?" });
    ok((coupons.finds || []).length && coupons.finds.every((f) => /^\/coupons#/.test(f.href)), `${voice}: live coupons come from the coupons page`);

    // Real rows on purpose: two empty lists would agree about anything.
    const held = { city: "Sarasota", held: { allergies: ["shellfish"], refused: [] } };
    const before = await post({ voice, message: "Harbor Oyster Bar" });
    eq((before.picks || []).map((p) => p.name), ["Harbor Oyster Bar"], `${voice}: control, with no allergy the oyster bar is shown`);
    const after = await post({ voice, message: "Harbor Oyster Bar", outing: held });
    ok(!(after.picks || []).length && /allergy/.test(after.reply), `${voice}: with a shellfish allergy it is not: ${after.reply}`);
    const grill = await post({ voice, message: "Harbor Garden Grill", outing: held });
    ok((grill.picks || []).some((p) => p.name === "Harbor Garden Grill") && /can't check a kitchen for shellfish/.test(grill.reply), `${voice}: another kitchen is shown and never called safe: ${grill.reply}`);
    const dinner = await post({ voice, message: "somewhere for dinner tonight", outing: held });
    ok(dinner.mode === "recommend" && !(dinner.picks || []).some((p) => /oyster/i.test(p.name)), `${voice}: nor does a dinner ask bring it back`);

    const events = await post({ voice, message: "events in Sarasota this weekend" });
    ok(events.mode === "recommend" && !events.proposedPlan && ((events.picks || []).length || (events.finds || []).some((f) => /^\/events\/sarasota/.test(f.href))), `${voice}: an events ask gets events, or the town's events page, never a timed trip (${events.mode})`);
    const town = await post({ voice, message: "Sarasota" });
    ok(town.mode === "recommend" && !town.proposedPlan, `${voice}: a town by itself shows what is there, not a trip (${town.mode})`);
  }
  // "I'm staying in Tampa", then Orlando picked in the location control: the pick is newer.
  {
    const orlando = { voice: "wayfind", homeCity: "Orlando, FL", contextCity: "Orlando", point: { lat: 28.5384, lng: -81.3789 }, conversationHistory: [{ role: "user", text: "I'm staying in Tampa" }, { role: "assistant", text: "Got it." }], recent: ["I'm staying in Tampa"], outing: { city: null } };
    const typed = await post({ ...orlando, message: "best dinner spots" });
    ok(/Tampa/.test(`${typed.outing?.city} ${typed.reply}`), `control: with no newer pick the typed town still counts: ${typed.outing?.city}`);
    for (const message of ["best dinner spots", "any coupons?", "plan my saturday"]) {
      const moved = await post({ ...orlando, message, movedTown: true });
      ok(!/Tampa/.test(JSON.stringify([moved.outing, moved.reply, moved.proposedPlan?.city, (moved.finds || []).map((f) => f.secondary)])), `a place picked after a typed town is the one "${message}" uses: ${moved.reply}`);
    }
    eq(withoutTownNames("I'm staying in Tampa with two kids"), "I'm staying with two kids", "only the town is forgotten, the rest of the turn stays");
    eq(withoutTownNames("allergic to shellfish"), "allergic to shellfish", "control: words with no town are left alone");
  }
  eq(paid, [], "no request left for OpenAI, Anthropic or Google in any of these answers");
  for (const message of ["Mote Aquarium", "guide to Robinson Preserve", "any coupons?", "gasparilla festival saturday"]) {
    searches = 0;
    await post({ voice: "wayfind", message });
    ok(searches <= 4, `"${message}" reads the site's own search index at most four times (${searches})`);
  }
  const boo = await post({ voice: "boo", message: "Mote Aquarium" });
  ok(!(boo.picks || []).some((p) => /Mote/.test(p.name)) || boo.answerKind !== "named_place", "control: a host without the full chat does not take this path");
  Date.now = realNow;
}

// 4. The screen: links under the answer, the newest location wins, and a search that finds nothing offers the chat.
{
  const finds = await loadComponent(path.join(REPO, "app/components/PlannerFinds.js"), REPO);
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const html = renderToStaticMarkup(createElement(finds.default, { finds: [{ kind: "guide", title: "Robinson Preserve", href: "/guides/robinson-preserve-bradenton" }, { kind: "guide", title: "Bad", href: "https://elsewhere.example/" }] }));
  eq([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), ["/guides/robinson-preserve-bradenton"], "a find is a real link on this site and nothing else");
  eq(renderToStaticMarkup(createElement(finds.default, { finds: [] })), "", "nothing found draws nothing");
  const sheet = readFileSync(path.join(REPO, "app/components/WayfindPlannerSheet.js"), "utf8");
  ok(/return Boolean\(typed && spot && \(\(window\.__wfPickedAt \|\| 0\) > typed\.at \|\| \(spot\.from === "picked" && spot\.loc !== typed\.loc\)\)\);/.test(sheet) && /outingRef\.current\?\.city && \(pickedSince \|\|/.test(sheet), "a location picked after a typed town is the one the next answer uses");
  ok(/if \(pickedSince\) movedTownRef\.current = true;[^\n]*\n\s*if \(parsePlannerCity\(text\)\) movedTownRef\.current = false;/.test(sheet), "a pick after a typed town drops it, and a town typed after the pick counts again");
  ok(/role: "finds"/.test(sheet) && /m\.role === "finds"\) return <PlannerFinds/.test(sheet), "the chat draws what the search found");
  // Location mismatch and late answers.
  eq(lateAnswer("Three good ones.", { askedAt: "Bradenton, FL", now: "Orlando, FL" }), "For Bradenton: Three good ones.", "an answer that lands after the location changed says which town it is about");
  eq(lateAnswer("Three good ones.", { askedAt: "Bradenton, FL", now: "Orlando, FL", about: "Tampa" }), "For Tampa: Three good ones.", "a town typed in the question is the one it names");
  eq(lateAnswer("Three in Bradenton.", { askedAt: "Bradenton, FL", now: "Orlando, FL" }), "Three in Bradenton.", "a town already said is not said twice");
  eq(lateAnswer("Three good ones.", { askedAt: "Orlando, FL", now: "Orlando, FL" }), "Three good ones.", "control: nothing is added when the place did not change");
  ok(/set to Orlando now/.test(movedNote({ last: "Bradenton, FL", now: "Orlando, FL" })), "reopening the chat after a new pick says the new place");
  eq(movedNote({ last: "Bradenton, FL", now: "Orlando, FL", told: "Orlando, FL" }), null, "and says it once");
  ok(/set to Sarasota now/.test(movedNote({ last: "Sarasota, FL", now: "Sarasota, FL", told: "Orlando, FL" })), "going back to the first place is said too, so the last line is never wrong");
  eq(movedNote({ last: "Orlando, FL", now: "Orlando, FL" }), null, "control: the same place says nothing");
  eq(movedNote({ last: null, now: "Orlando, FL" }), null, "control: a chat with no answers yet says nothing");
  ok(/lateAnswer\(data\.reply, \{ askedAt: spot\?\.loc, now: currentSpot\(\)\?\.loc/.test(sheet) && /movedNote\(\{ last: lastTownRef\.current/.test(sheet), "the chat uses both");
  const now = Date.now();
  const thread = packPlannerThread({ voice: "wayfind", messages: [{ role: "user", text: "dinner in Tampa" }], outing: { city: "Tampa" }, town: "Bradenton, FL", movedTown: true, typedTown: { at: now - 5, loc: null }, now });
  const back = resolvePlannerOpen({ voice: "wayfind", storedThread: thread, authUserId: null, arrival: {}, detail: {}, now });
  eq([back.mode, back.town, back.movedTown, back.typedTown], ["resume", "Bradenton, FL", true, { at: now - 5, loc: null }], "a reload keeps which place the last answer was for");
  const elsewhere = { voice: "wayfind", storedThread: { ...thread, city: "Sarasota" }, authUserId: null, arrival: { city: "Parrish" }, now };
  eq(resolvePlannerOpen({ ...elsewhere, detail: { resume: true } }).mode, "resume", "Back to an open chat shows it again even when a saved trip is in another town");
  ok(resolvePlannerOpen({ ...elsewhere, detail: {} }).mode !== "resume", "control: opening the chat for another town still starts fresh");
  ok(/surface: "return", resume: true/.test(readFileSync(path.join(REPO, "app/components/WayfindPlannerLoader.js"), "utf8")), "the way back asks for that chat");
  ok(/!\(movedTownRef\.current && prior\.area\.source === "message_city"\)/.test(sheet), "a table search follows the newer place too");
  const home = readFileSync(path.join(REPO, "app/home.js"), "utf8");
  ok(/data-wf-ask="search_recovery" onClick=\{\(\) => askFromSearch\(\{ surface: "ask_search_miss", submitted: true \}\)\}/.test(home), "a search that finds nothing hands its words to the chat");
}
console.log(`test-chat-uses-search: ${n} checks passed`);
