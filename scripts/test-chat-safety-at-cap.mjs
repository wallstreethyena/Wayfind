// What the chat may offer someone with an allergy when the month's AI limit is used up (owner brief 2026-12-31; Skynet's
// review of #3955: the new links skipped the allergy check). By CALL on the real route, on Santa's host and Wayfind's, with
// rows that must be dropped AND rows that must stay in the same answer. The spend ledger says no, and any request that
// leaves for OpenAI, Anthropic or Google fails the run.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { findFits, leftOutReason, withHeldFinds } from "../lib/siteFinds.js";
import { chatConstraints, heldConstraints, heldKinds, isRefusedPlace, releasedAllergies, splitRefused, statedAllergies, withAllergyCheck } from "../lib/plannerAsk.js";
import { listedAllergenKind, resetMenuNotes, withMenuNotes } from "../lib/placeMenuNotes.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, "test-chat-safety-at-cap: " + msg); n += 1; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, "test-chat-safety-at-cap: " + msg); n += 1; };
const names = (r) => (r.picks || []).map((p) => p.name);
const links = (r) => (r.finds || []).map((f) => f.href);

// "No shellfish" rules out seafood, and only asking for it brings it back. An allergy never does, and nothing said about seafood clears the allergy.
for (const [turns, held] of [[["No shellfish", "actually shellfish is fine"], ""], [["No shellfish", "I want shellfish"], ""], [["No seafood", "I don't want shellfish"], "seafood"], [["No seafood", "not looking for shellfish"], "seafood"],
  ...["my wife doesn't like shellfish", "I never eat shellfish", "shellfish is not ok", "I love shellfish but it makes me sick", "I get sick if I eat shellfish"].map((x) => [["No seafood", x], "seafood"]),
  [["No seafood", "My allergies - shellfish"], "seafood"], [["No seafood", "No shellfish, I'm allergic"], "seafood"]]) eq(heldConstraints(null, turns).refused.join(","), held, `${JSON.stringify(turns)} leaves ${held || "nothing"} ruled out`);
eq(heldConstraints(null, ["shellfish allergy", "actually shellfish is fine"]).allergies.join(","), "shellfish", "wanting the dish is not taking the allergy back");

// 0. How people say it. The review of d394fab89 found "peanut and shellfish allergies" holding one of the two.
for (const [said, held] of [
  ["I have peanut and shellfish allergies", "peanuts,shellfish"], ["I'm allergic to shrimps and crabs", "shrimp,crab"], ["I'm allergic to oysters", "shellfish"],
  ["allergic to peanuts & shellfish", "peanuts,shellfish"], ["allergic to fish/shellfish", "fish,shellfish"], ["allergic to both peanuts and shellfish", "peanuts,shellfish"],
  ["allergies: shellfish, peanuts", "shellfish,peanuts"], ["I can't eat shellfish", "shellfish"], ["I can’t have dairy or eggs", "dairy,eggs"],
  ["my kid is allergic to walnuts", "tree nuts"], ["allergic to salmon", "fish"], ["lactose intolerant", "lactose"],
  ["lactose-intolerant kid", "lactose"], ["peanut butter allergy", "peanuts"], ["allergic to nuts (walnuts, pecans) and eggs", "nuts,tree nuts,eggs"],
  ["no peanut or shellfish allergies", ""], ["no shellfish, peanut allergy", "peanuts"], ["no food allergies", ""],
  ["not allergic to shellfish", ""], ["No allergies except shellfish", "shellfish"], ["no allergies except for peanuts & eggs", "peanuts,eggs"],
  ["allergic to kiwi", "kiwi"], ["allergic to peanuts, not shellfish", "peanuts"], ["shellfish allergy, fish tacos near me", "shellfish"],
  ["im alergic to shell fish", "shellfish"], ["gluten free pizza", "gluten"], ["celiac", "gluten"],
  ["seafood restaurants near me", ""], ["why can't we be friends", ""], ["egg, dairy, and tree nut allergies", "eggs,dairy,tree nuts"],
  ["severe allergy to peanuts plus soy", "peanuts,soy"], ["allergic to peanuts as well as shellfish", "peanuts,shellfish"], ["allergic to peanuts and also shellfish", "peanuts,shellfish"],
  ["peanut-allergic kid", "peanuts"], ["we have allergies to fish, eggs; where can we eat", "fish,eggs"], ["I'm allergic to all shellfish and most nuts", "shellfish,nuts"],
  ["I have a shellfish and a peanut allergy", "shellfish,peanuts"], ["food allergies: shellfish and peanuts", "shellfish,peanuts"], ["allergic to: shellfish", "shellfish"],
  ["allergic to cats and shellfish", "shellfish"], ["allergic to fresh shellfish", "shellfish"], ["allergic to Brazil nuts", "nuts"],
  ["any shellfish allergy friendly places", "shellfish"], ["we don't have any shellfish allergies", ""], ["we can't do seafood tonight, too pricey", ""],
  ["I can't have chicken wings again", ""], ["allergic to shellfish, not oysters", "shellfish"], ["allergies are peanuts and soy", "peanuts,soy"],
  ["tree-nut allergy", "tree nuts"], ["my son has a severe egg allergy", "eggs"], ["food allergy", "food"],
  ["shrimp allergy, dinner", "shrimp"], ["No, shellfish allergy", "shellfish"], ["Oh no, shellfish allergy here", "shellfish"],
  ["No, severe shellfish allergy", "shellfish"], ["No, nut allergies", "nuts"], ["Somewhere without shrimp or crab, shellfish allergy", "shellfish"],
  ["it's not a mild shellfish allergy, it's severe", "shellfish"], ["No pork, shellfish allergy", "shellfish"], ["I have food allergies, shellfish and peanuts", "shellfish,peanuts"],
  ["we have a food allergy (shellfish)", "shellfish"], ["I have food allergies, where is good seafood", "food"], ["I can't do shellfish", "shellfish"],
  ["peanuts and shellfish, I'm allergic to both", "peanuts,shellfish"], ["allergic to anything with shellfish", "shellfish"], ["allergic to calamari", "shellfish"],
  ["my allergies are acting up, any indoor seafood?", ""], ["allergic to bad food lol, best oyster bar", ""], ["can't have fish tacos two nights in a row", ""],
  ["I am not allergic to fish, only shellfish", "shellfish"], ["allergic to peanuts and mustard", "peanuts,mustard"], ["no peanut, shellfish or dairy allergies", ""],
  ["No - shellfish allergy", "shellfish"], ["No pork - shellfish allergy", "shellfish"], ["No pork and a shellfish allergy", "shellfish"],
  ["No seafood (shellfish allergy)", "shellfish"], ["No seafood; peanut allergy", "peanuts"], ["no nuts (severe nut allergy)", "nuts"],
  ["No dairy (milk allergy)", "milk"], ["no eggs dairy allergy", "dairy"], ["No pork & shellfish allergy", "shellfish"],
  ["no peanut, soy or shellfish allergies", ""], ["No\nshellfish allergy", "shellfish"], ["no peanut allergy, just shellfish", "shellfish"],
  ["My allergies - shellfish", "shellfish"], ["Allergies\nshellfish", "shellfish"], ["allergic to\nshellfish", "shellfish"], ["shellfish\nallergy", "shellfish"],
  ["Allergies - shellfish and peanuts", "shellfish,peanuts"], ["nuts - allergy soy", "nuts,soy"], ["allergic shellfish", "shellfish"],
  // The review of 1d50dfd6. The first row was lost on the live site too.
  ["No peanuts, I'm allergic", "peanuts"], ["No shellfish, I'm allergic", "shellfish"], ["my son is allergic, no peanuts", "peanuts"], ["No nuts please, my son is allergic", "nuts"], ["I'm allergic, nothing with nuts", "nuts"], ["no nuts, no dairy, I'm allergic", "nuts,dairy"], ["I'm allergic so no peanuts", "peanuts"],
  ["No peanuts or shellfish. I am allergic", "peanuts,shellfish"], ["seafood tonight, I'm not allergic", ""], ["peanuts are fine, I'm not allergic", ""], ["my dog is allergic", ""], ["find seafood, he isn't allergic", ""],
  ["peanut allergy seafood", "peanuts"], ["peanut allergy - seafood", "peanuts"], ["shellfish allergy chicken", "shellfish"], ["shellfish allergy, also peanuts", "shellfish,peanuts"], ["peanut allergy and seafood tacos", "peanuts"],
  ["Allergies? Shellfish", "shellfish"], ["Allergies: shellfish - peanuts", "shellfish,peanuts"], ["Allergies:\n• shellfish\n• peanuts", "shellfish,peanuts"], ["Allergies: none\nseafood", ""],
  ["peanut allergy fish tacos", "peanuts"], ["peanut allergy - seafood restaurants", "peanuts"], ["shellfish allergy\nfish tacos", "shellfish"],
  ["no known food allergies", ""], ["no known peanut allergy", ""], ["allergic to cats", ""],
  ["fishing charter for someone with allergies", ""],
]) eq(statedAllergies(said).join(","), held, `"${said}" holds ${held || "nothing"}`);
// Taking one food out of a group never clears the group (second review, 1815c2804).
for (const [turns, held] of [
  [["I'm allergic to shellfish, not oysters"], "shellfish"], [["I'm allergic to shellfish", "I'm not allergic to oysters, just shrimp and crab"], "shellfish,shrimp,crab"],
  [["I'm allergic to tree nuts, not walnuts"], "tree nuts"], [["I'm allergic to peanuts, not shellfish"], "peanuts"], [["I'm allergic to shellfish", "I meant peanuts, not shellfish"], "peanuts"],
  [["shellfish and peanut allergy", "I'm not allergic to shellfish anymore"], "peanuts"], [["peanut allergy", "we have no allergies"], ""],
  // Third review (687fe15e5) and Skynet: a "no" that denies something else, and a food we keep no word list for.
  [["shellfish allergy", "No pork, shellfish allergy"], "shellfish"], [["peanut allergy", "no chicken, peanut allergy"], "peanuts"], [["no shellfish, peanut allergy"], "peanuts"],
  [["I am not allergic to fish, only shellfish"], "shellfish"], [["fish and shellfish allergy", "I am not allergic to fish, only shellfish"], "fish,shellfish"], [["allergic to peanuts and mustard"], "peanuts,mustard"],
  [["allergic to shrimp, crab, lobster, peanuts, tree nuts, eggs, wheat, soy and milk"], "shrimp,crab,lobster,peanuts,tree nuts,eggs,wheat,soy,milk"], [["peanut allergy", "no peanut or shellfish allergies"], ""],
]) eq(heldConstraints(null, turns).allergies.join(","), held, `${JSON.stringify(turns)} leaves ${held || "nothing"} held`);
for (const [turns, held] of [[["shellfish allergy", "no shrimp & shellfish allergy"], "shellfish"], [["shellfish allergy", "No pork - shellfish allergy"], "shellfish"], [["shellfish allergy", "no shellfish or peanut allergies"], ""]])
  eq(heldConstraints(null, turns).allergies.join(","), held, `${JSON.stringify(turns)} leaves ${held || "nothing"} held`);
// Fourth review (1bb2a7b27): whatever stands between a "no" and an allergy, the allergy is held, fresh and carried.
{
  const lost = [];
  for (const no of ["No", "Oh no", "Not", "Without", "No thanks"]) for (const what of ["", " pork", " seafood", " shrimp", " bars"]) {
    for (const gap of [", ", "-", "- ", " - ", " – ", "; ", " (", ". ", "\n", " and a ", " & ", " / ", " + ", ": "]) for (const [allergy, names] of [["shellfish allergy", ["shellfish"]], ["severe peanut allergy", ["peanuts"]], ["I'm allergic to peanuts and shellfish", ["peanuts", "shellfish"]]]) {
      if (!what && /and|&|\/|\+/.test(gap)) continue;
      for (const before of [null, { allergies: ["shellfish"], refused: [] }]) {
        const text = `${no}${what}${gap}${allergy}`, held = heldConstraints(before, [text]).allergies;
        if (!names.every((name) => held.includes(name))) lost.push(text);
      }
    }
  }
  eq(lost, [], "no wording of a refusal before an allergy drops it");
}
// No message can make the reader hang: the second review got 12.9 seconds out of 65 characters.
for (const unit of [" , ", "& , ", "( ", "and ", "peanuts ", "to ", "allergic to ", "allergy ", "- "]) {
  const text = `I'm allergic to peanuts${unit.repeat(200)}x`, from = performance.now();
  heldConstraints(null, [text]); releasedAllergies(text); splitRefused(text);
  ok(performance.now() - from < 1500, `"${unit}" repeated 200 times is read at once`);
}
eq(splitRefused("no shellfish please").refused.map((k) => k.key), ["seafood"], "no shellfish means no seafood house");
{
  // A model's own sentence is read too, not only the pick list.
  const hard = [...splitRefused("shellfish allergy").refused.map((k) => ({ ...k, hard: true })), await listedAllergenKind(["shellfish", "dairy"], { env: null })];
  const wrote = (reply) => withAllergyCheck({ mode: "clarify", reply }, ["shellfish", "dairy"], hard).reply;
  eq(wrote("Try Harbor Oyster Bar, it is great. Harbor Garden Grill is close too."), "Harbor Garden Grill is close too.", "a sentence that recommends the oyster bar is taken out, the next one stays");
  ok(/can't check a kitchen for shellfish and dairy/.test(wrote("Check out Harbor Oyster Bar tonight!")), "nothing left: the call ahead line goes out");
  ok(/Oyster Bar/.test(wrote("I left out Harbor Oyster Bar because its menu shows shellfish.")), "control: a sentence that warns about it stays");
  for (const line of ["You won't regret Harbor Oyster Bar.", "Don't miss Harbor Oyster Bar tonight.", "Harbor Oyster Bar has a great menu.", "Try St. Armands Oyster Bar tonight.", "Try Harbor Oyster Bar, but call ahead about your allergy.", "Don't skip Harbor Oyster Bar.", "Harbor Oyster Bar at Clearwater Beach is my pick."]) ok(!/Oyster|^Try/.test(wrote(line)), `"${line}" is a recommendation: ${wrote(line)}`);
  eq(wrote("Walk the pier at Oyster Bay Park at sunset."), "Walk the pier at Oyster Bay Park at sunset.", "control: a park with oyster in its name stays");
  ok(hard.at(-1).lists({ name: "Harbor Cheese Shop", type: "store" }) && hard.at(-1).lists({ name: "Cortez Seafood Market", type: "store" }), "a cheese shop and a seafood market are food too");
  ok(!hard.at(-1).lists({ name: "Oyster Bay Park", type: "park" }), "control: a park is not a menu");
}

// 1. Links, one by one. PURE.
{
  const held = async (allergies, message = "") => {
    const c = chatConstraints({ allergies, refused: [] }, [], message);
    const listed = await listedAllergenKind(c.allergies, { env: null });
    return { allergies: c.allergies, refused: listed ? [...c.refused, listed] : c.refused };
  };
  const both = await held(["shellfish", "peanuts"]);
  const oyster = { kind: "guide", title: "Best oyster bars in Sarasota", href: "/guides/oyster-bars" };
  const satay = { kind: "event", title: "Satay Night Market", href: "/florida-events/satay-night" };
  const hidden = { kind: "guide", title: "A day in Cortez", href: "/guides/cortez-seafood-day" };
  const lunchDeal = { kind: "coupon", title: "Katch Bistro: $25 for $50 of casual dining", href: "/coupons#a" };
  const kart = { kind: "coupon", title: "T4 KartPlex: $35 for a standard go-kart session for 2", href: "/coupons#b" };
  const preserve = { kind: "guide", title: "Robinson Preserve trails", href: "/guides/robinson-preserve-bradenton" };
  const dining = { kind: "page", title: "Restaurants in Sarasota", href: "/restaurants/sarasota" };
  eq([oyster, satay, hidden, lunchDeal, kart, preserve, dining].map((f) => findFits(f, both)), [false, false, false, false, true, true, true], "each held allergy drops its own links, a food deal is never vouched for, and the rest stay");
  ok([oyster, satay, hidden, lunchDeal].every((f) => findFits(f, { allergies: [], refused: [] })), "control: with nothing held every one of them is shown");
  ok(findFits(satay, await held(["shellfish"])) && !findFits(oyster, await held(["shellfish"])), "control: one allergy drops only its own");
  const noBeach = chatConstraints(null, [{ role: "user", text: "not the beach" }], "a guide for tomorrow");
  ok(!findFits({ kind: "page", title: "Beaches in Sarasota", href: "/beaches/sarasota" }, noBeach) && findFits(preserve, noBeach), "a kind they ruled out drops its links, and only its links");
  eq(leftOutReason([oyster, preserve], both), "allergy", "the reason named is the real one");
  const sent = withHeldFinds({ mode: "clarify", answerKind: "finds", reply: "Here are two pages.", finds: [oyster, dining] }, both);
  ok(links(sent).join() === "/restaurants/sarasota" && /can't check a kitchen for shellfish and peanuts/.test(sent.reply), "a general food page goes out with the call ahead line, never as safe");
  const none = withHeldFinds({ mode: "clarify", answerKind: "finds", reply: "Wayfind has a guide on exactly that.", finds: [oyster] }, both);
  ok(!none.finds && /shellfish and peanuts allergies/.test(none.reply) && !/exactly that/.test(none.reply), "nothing left: the reply says so and points at nothing");
}

// 2. Menu notes read in part. What was read still protects, and every page is read.
{
  const env = { url: "https://wfproj.supabase.co", key: "k" };
  const card = (id, knownFor) => ({ place_id: id, editorial_card: { knownFor }, editorial: null });
  const quiet = console.error; console.error = () => {};
  resetMenuNotes();
  let kind = await listedAllergenKind(["shellfish"], { env, fetchImpl: async (u) => (/imatch/.test(u) ? new Response("no", { status: 500 }) : Response.json([card("p1", "grilled Gulf oysters")])) });
  ok(kind.lists({ id: "p1", name: "Boca", isFood: true }) && !kind.lists({ id: "p2", name: "Plain Grill", isFood: true }), "one failed read still leaves the notes the other one gave");
  resetMenuNotes();
  const full = Array.from({ length: 1000 }, (_, i) => card(`q${i}`, "steak"));
  kind = await listedAllergenKind(["shellfish"], { env, fetchImpl: async (u) => Response.json(/imatch/.test(u) ? [] : /offset=0&/.test(u) ? full : /offset=1000&/.test(u) ? [card("late", "crab cakes")] : []) });
  ok(kind.lists({ id: "late", name: "Late Grill", isFood: true }), "an allergen on the second page of notes counts too");
  resetMenuNotes();
  console.error = quiet;
}

// 2b. A plain "no seafood" reads the menu notes too (found live 2026-12-31: 1592, known for whole branzino, came first).
{
  const plainNo = splitRefused("Dinner tonight. No seafood").refused;
  const GRILL = { id: "ChIJr1xnGG1Aw4gRgQvFL3emTcI", name: "1592 Wood Fired Kitchen & Cocktails", primaryType: "restaurant", category: "nightlife" };
  const kinds = await withMenuNotes(plainNo, { env: null });
  ok(!isRefusedPlace(GRILL, plainNo), "red proof: the name alone still offers the branzino grill");
  ok(isRefusedPlace(GRILL, kinds), "Wayfind's own notes on a nightlife kitchen rule it out");
  ok(!isRefusedPlace({ id: "x", name: "Harbor Garden Grill", isFood: true }, kinds), "control: a place with no such note stays");
  ok(isRefusedPlace({ id: "x", name: "Harbor Garden Grill", isFood: true, take: "Order the blackened grouper." }, kinds), "a card whose own words sell the fish goes");
  ok(!isRefusedPlace({ id: "x", name: "Mote Aquarium", primaryType: "aquarium", take: "Sharks and tropical fish up close." }, kinds), "control: an aquarium is not a menu");
  eq(kinds.map((k) => [k.key, Boolean(k.hard), k.allergies]), [["seafood", false, undefined]], "it stays a preference, never an allergy");
  const shell = heldKinds({ allergies: ["shellfish"], refused: [] });
  ok((await withMenuNotes(shell, { env: null })).every((k) => !k.lists), "an allergy's kinds are left to the allergy rule, so salmon stays for a shellfish allergy");
  // "No fish" said beside a shellfish allergy still rules out the fish, and nothing calls it an allergy (review of #3965).
  const both = await withMenuNotes(chatConstraints(null, [], "no fish, I'm allergic to peanuts and shellfish").refused, { env: null });
  ok(isRefusedPlace(GRILL, both) && !isRefusedPlace(GRILL, both.filter((k) => k.hard)), "the branzino grill is out as a preference, not as an allergy");
  let reads = 0;
  const env = { url: "https://db.test", key: "k" }, fetchImpl = async () => { reads += 1; return Response.json([]); };
  await Promise.all([withMenuNotes(plainNo, { env, fetchImpl }), listedAllergenKind(["shellfish"], { env, fetchImpl })]);
  eq(reads, 2, "an allergy and a no seafood asked together share one read of the notes (two lists, not four)");
  resetMenuNotes();
  const beach = splitRefused("not the beach").refused;
  eq(await withMenuNotes(beach, { env: null, fetchImpl: () => { throw new Error("no read"); } }), beach, "nothing about seafood reads nothing");
  ok((await listedAllergenKind(["fish"], { env: null })).lists(GRILL), "and a fish allergy now sees that grill's notes too");
  resetMenuNotes();
}

// 3. The real route, both hosts, AI limit used up.
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "GEMINI_API_KEY", "GOOGLE_MAPS_SERVER_KEY", "WAYFIND_SEARCH_UNDERSTAND", "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) delete process.env[k];
  process.env.NEXT_PUBLIC_POSTHOG_DISABLED = "1";
  process.env.SUPABASE_URL = "https://wfproj.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "ey-fixture-key-for-tests-0000000000000000000";
  process.env.WAYFIND_GATE = "open";
  process.env.OPENAI_API_KEY = "sk-test-not-real-0000000000000000000000000000";
  process.env.OPENAI_MONTHLY_REQUEST_CAP = "1000";
  const realNow = Date.now;
  Date.now = () => Date.parse("2027-01-12T17:00:00Z");
  const row = (place_id, name, primary_type, category = "food", lat = 27.336) => ({ place_id, name, locality: "Sarasota", lat, lng: -82.535, category, primary_type, google_types: [primary_type], cuisines: [],
    status: "OPERATIONAL", excluded: false, signals: { rating: 4.9, reviews: 52000 }, refreshed_at: "2027-01-12T00:00:00Z" });
  const PLACES = [
    row("ChIJoyst000000000000000001", "Harbor Oyster Bar", "seafood_restaurant"),
    row("ChIJsatay00000000000000001", "Harbor Satay House", "thai_restaurant"),
    row("ChIJnoted00000000000000001", "Harbor Corner Bistro", "american_restaurant"),
    row("ChIJgrill00000000000000001", "Harbor Garden Grill", "american_restaurant"),
    row("ChIJsteak00000000000000001", "Harbor Prime Steakhouse", "steak_house"),
    row("ChIJbeach00000000000000001", "Harbor Point Beach", "beach", "beaches"),
    row("ChIJmuseu00000000000000001", "Harbor History Museum", "museum", "attractions"),
  ];
  const NOTES = [{ place_id: "ChIJnoted00000000000000001", editorial_card: { knownFor: "grilled Gulf oysters" }, editorial: null }];
  // The search index answers for events, the way it does on the live site.
  const EVENTS = ["Harbor Shrimp Festival", "Harbor Jazz Festival"].map((title) => ({ kind: "event", title, href: `/florida-events/${title.toLowerCase().replace(/ /g, "-")}`, secondary: "Event · Sarasota · 2027-01-16",
    city_slug: "sarasota", city_name: "Sarasota", category: "events", start_date: "2027-01-16", end_date: "2027-01-17" }));
  let paid = [], takes = 0, granted = false;
  globalThis.fetch = async (url) => {
    const u = String(url && url.url ? url.url : url);
    if (/openai\.com|anthropic\.com|googleapis\.com/.test(u)) { paid.push(u); throw new Error("no paid call here"); }
    if (/wf_spend_take/.test(u)) { takes += 1; return Response.json(granted); }
    if (/editorial_card=not\.is\.null/.test(u)) return Response.json(NOTES);
    if (/\/wf_inventory\?/.test(u) && /imatch/.test(u)) return Response.json([]);
    if (/\/wf_inventory\?/.test(u)) return Response.json(PLACES);
    if (/wf_search_documents_query/.test(u)) return Response.json(EVENTS);
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  // Only the made up places, so every name in an answer is one this test wrote.
  const inventory = path.join(REPO, "lib/plannerLocalInventory.js");
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO, { sourceOverrides: new Map([[inventory, readFileSync(inventory, "utf8").replace("return loadAtlasPlaces();", "return [];")]]) });
  let ip = 0;
  const chat = (voice) => {
    let outing = null; const conversationHistory = [];
    return async (message) => {
      ip += 1;
      const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST",
        headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `198.51.100.${ip}` },
        body: JSON.stringify({ voice, message, outing, conversationHistory, homeCity: "Sarasota, FL", point: { lat: 27.336, lng: -82.531 }, locatedBy: "picked" }) }));
      const data = await res.json();
      outing = data.outing || outing;
      conversationHistory.push({ role: "user", text: message }, { role: "assistant", text: data.reply || "" });
      return data;
    };
  };
  const UNSAFE = /oyster|satay|corner bistro|shrimp/i;
  const everything = (r) => [...names(r), ...(r.finds || []).map((f) => f.title), ...(r.proposedPlan?.days || []).flatMap((d) => (d.stops || []).map((s) => s.name))].join(" | ");
  for (const voice of ["santa", "wayfind"]) {
    const free = chat(voice);
    const open = [await free("Harbor Oyster Bar"), await free("Harbor Satay House"), await free("Harbor Corner Bistro")];
    eq(open.map(names).flat(), ["Harbor Oyster Bar", "Harbor Satay House", "Harbor Corner Bistro"], `${voice} control: with no allergy all three are offered`);
    ok(links(await free("Harbor Shrimp Festival")).some((h) => /harbor-shrimp-festival/.test(h)), `${voice} control: and so is the shrimp festival`);

    const all = names(await free("10 dinner spots"));
    ok(["Harbor Oyster Bar", "Harbor Satay House", "Harbor Corner Bistro", "Harbor Garden Grill"].every((x) => all.includes(x)), `${voice} control: a dinner ask offers all four: ${all}`);
    const say = chat(voice);
    takes = 0;
    const told = await say("I'm allergic to shellfish and peanuts");
    ok(/leave out/.test(told.reply) && /can't check a kitchen for shellfish and peanuts/.test(told.reply), `${voice}: with no AI the allergy is still acknowledged: ${told.reply}`);
    ok(takes > 0, `${voice}: that turn reached for the AI and the used up limit refused it`);
    const dinner = await say("10 dinner spots");
    ok(names(dinner).includes("Harbor Garden Grill") && !UNSAFE.test(everything(dinner)), `${voice}: dinner keeps the grill and drops the oyster bar, the satay house and the bistro whose notes say oysters: ${everything(dinner)}`);
    ok(/can't check a kitchen for shellfish and peanuts/.test(dinner.reply), `${voice}: both allergies are named, nothing is called safe`);
    for (const name of ["Harbor Oyster Bar", "Harbor Satay House", "Harbor Corner Bistro"]) {
      const asked = await say(name);
      ok(!UNSAFE.test(everything(asked)) && /allerg/.test(asked.reply), `${voice}: "${name}" by name is not offered: ${asked.reply}`);
    }
    const shrimp = await say("Harbor Shrimp Festival"), jazz = await say("Harbor Jazz Festival");
    ok(!UNSAFE.test(everything(shrimp)) && /shellfish and peanuts allergies/.test(shrimp.reply), `${voice}: the shrimp festival link is held back and the reply says why: ${shrimp.reply}`);
    ok(links(jazz).some((h) => /harbor-jazz-festival/.test(h)), `${voice} control: the jazz festival link still goes out`);
    const deals = await say("any coupons?");
    ok((deals.finds || []).length > 0 && deals.finds.every((f) => !/dining|coffee|bakery|taco|happy hour|lunch|donut/i.test(f.title)) && /can't check a kitchen/.test(deals.reply), `${voice}: only deals that are not food, with the reason: ${everything(deals)}`);
    ok(!UNSAFE.test(everything(await say("coupons for oysters"))), `${voice}: nor through a coupon ask that names the food`);
    ok(!UNSAFE.test(everything(await say("plan my saturday in Sarasota"))), `${voice}: nor through a plan`);

    // Exceptions, someone else's words and take backs, still with no AI.
    await say("no allergies except shellfish");
    ok(!UNSAFE.test(names(await say("10 dinner spots")).join(" ").replace(/Harbor Satay House/, "")), `${voice}: an exception keeps shellfish`);
    await say("my husband says I'm not allergic to shellfish");
    ok(!names(await say("Harbor Oyster Bar")).length, `${voice}: someone else's word clears nothing`);
    await say("I'm not allergic to shellfish anymore");
    eq(names(await say("Harbor Oyster Bar")), ["Harbor Oyster Bar"], `${voice} control: the visitor's own take back does`);
    ok(!names(await say("Harbor Satay House")).length, `${voice}: and leaves the peanut allergy standing`);

    // Two allergies said the everyday way, through the whole route.
    const plain = chat(voice);
    await plain("I have peanut and shellfish allergies");
    for (const name of ["Harbor Oyster Bar", "Harbor Satay House", "Harbor Shrimp Festival"]) ok(!UNSAFE.test(everything(await plain(name))), `${voice}: "peanut and shellfish allergies" holds both, so ${name} stays out`);
    // Skynet's two cases (1:45 PM ET), fresh and carried into later turns.
    const once = await chat(voice)("10 dinner spots. No seafood (shellfish allergy)");
    ok(!UNSAFE.test(everything(once).replace(/Harbor Satay House/, "")) && /kitchen for shellfish/.test(once.reply), `${voice}: said together with the ask it still holds: ${everything(once)}`);
    for (const said of ["No shellfish, I'm allergic", "My allergies - shellfish", "Allergies\nshellfish", "No pork - shellfish allergy", "No seafood (shellfish allergy)", "I am not allergic to fish, only shellfish", "No, shellfish allergy", "I have food allergies, shellfish and mustard"]) {
      const one = chat(voice);
      const first = await one(said);
      ok(/kitchen for shellfish/.test(first.reply), `${voice}: "${said}" is acknowledged: ${first.reply}`);
      const later = await one("10 dinner spots");
      ok(names(later).includes("Harbor Garden Grill") && !names(later).some((x) => /oyster|corner bistro/i.test(x)) && /kitchen for shellfish/.test(later.reply), `${voice}: and still holds at dinner, with the grill as the control: ${names(later)}`);
      if (/mustard/.test(said)) ok(/shellfish and mustard/.test(later.reply), `${voice}: the mustard stays in the call ahead line`);
      ok(!names(await one("Harbor Oyster Bar")).length, `${voice}: nor by name`);
    }
    // Peanuts with a food that has no word list, carried into later turns (Skynet, a0cb010a).
    const nutty = chat(voice);
    await nutty("allergic to peanuts and mustard");
    const nuttyDinner = await nutty("10 dinner spots");
    ok(names(nuttyDinner).includes("Harbor Garden Grill") && !names(nuttyDinner).includes("Harbor Satay House") && /kitchen for peanuts and mustard/.test(nuttyDinner.reply), `${voice}: peanuts and mustard both hold at dinner, the grill still shows: ${names(nuttyDinner)} ${nuttyDinner.reply}`);
    ok(!names(await nutty("Harbor Satay House")).length, `${voice}: and the satay house stays out by name`);
    // Shellfish named as a problem is never read as a wish for it (review of 37c3d679).
    for (const said of ["I get sick if I eat shellfish, 10 dinner spots", "my wife is pregnant and shouldn't eat shellfish, 10 dinner spots"]) {
      const picks = names(await chat(voice)(said));
      ok(picks.includes("Harbor Garden Grill"), `${voice}: "${said}" is a dinner question, not a seafood one: ${picks}`);
    }
    const oysters = chat(voice);
    await oysters("I'm allergic to oysters");
    ok(!names(await oysters("Harbor Oyster Bar")).length, `${voice}: "allergic to oysters" holds shellfish`);

    // A kind they ruled out, kept through other questions, until they ask for it again.
    const picky = chat(voice);
    await picky("not the beach");
    await picky("3 museums");
    const fun = await picky("3 things to do");
    ok(names(fun).length > 0 && !/beach/i.test(everything(fun)), `${voice}: a ruled out beach stays out two questions later: ${everything(fun)}`);
    ok(/beach/i.test(everything(await picky("ok show me beaches"))), `${voice} control: asking for it brings it back`);
    ok(!UNSAFE.test(everything(await chat(voice)("3 museums"))), `${voice}: a new chat starts clean`);

    // "No seafood", with no allergy: the oyster bar and the bistro known for oysters both go, and nothing speaks of allergies.
    const noFish = chat(voice);
    const meal = await noFish("10 dinner spots. No seafood");
    ok(names(meal).includes("Harbor Garden Grill") && names(meal).includes("Harbor Satay House") && !/oyster|corner bistro/i.test(names(meal).join(" ")), `${voice}: no seafood drops the places known for it and keeps the rest: ${names(meal)}`);
    ok(/notes show seafood on the menu/.test(meal.reply) && !/allerg|check a kitchen/i.test(meal.reply), `${voice}: a short list says why, with no allergy line: ${meal.reply}`);
    const mixed = names(await chat(voice)("10 dinner spots. No fish, I'm allergic to peanuts and shellfish"));
    ok(mixed.includes("Harbor Garden Grill") && !/oyster|corner bistro|satay/i.test(mixed.join(" ")), `${voice}: no fish beside two allergies holds all three: ${mixed}`);
    const cleared = chat(voice);
    await cleared("I'm allergic to shellfish");
    await cleared("I'm not allergic to shellfish anymore");
    const after = names(await cleared("10 dinner spots"));
    ok(["Harbor Oyster Bar", "Harbor Corner Bistro", "Harbor Garden Grill"].every((x) => after.includes(x)), `${voice}: taking the allergy back brings every place back, notes included (review of #3965): ${after}`);
    await noFish("3 museums");
    ok(!/oyster|corner bistro/i.test(names(await noFish("10 dinner spots")).join(" ")), `${voice}: and it still holds two questions later`);
    ok(names(await noFish("10 seafood spots")).includes("Harbor Oyster Bar"), `${voice} control: asking for seafood brings it back`);
  }
  eq(paid, [], "no request left for OpenAI, Anthropic or Google in any of these turns");
  granted = true;
  await chat("wayfind")("I'm allergic to shellfish and peanuts");
  ok(paid.some((u) => /openai/.test(u)), "control: with the limit open the same turn does reach for OpenAI, so the zero above means something");
  Date.now = realNow;
}
console.log(`test-chat-safety-at-cap: ${n} checks passed`);
