#!/usr/bin/env node
// scripts/test-santa-holds-allergies.mjs: an allergy or a "not the beach" said in Santa's chat holds for the whole chat.
//
// Skynet bug hunt 2026-12-25 (Slack #ai-agent-handoffs): the chat sends only its last 12 messages
// (sanitizeConversationHistory), and the allergy and refusal checks read only those, so a shellfish allergy said seven
// messages earlier was gone and seafood houses came back. The chat now carries a small held list on its outing, set and
// cleared only by the visitor's own words, reset by a new chat. Offline: no network, no model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { allergyNote, chatConstraints, heldConstraints, heldKinds, isRefusedPlace, releasedAllergies, sanitizeHeldConstraints, statedAllergies, withAllergyCheck, withoutSafetyClaims } from "../lib/plannerAsk.js";
import { outingWithoutHeld, sanitizePlannerOuting, updatePlannerOuting, withHeldConstraints } from "../lib/plannerOuting.js";
import { sanitizeConversationHistory } from "../lib/wayfindPlanner.js";
import { listedAllergenKind, listedAllergenNote, namesAllergen, resetMenuNotes } from "../lib/placeMenuNotes.js";
import { cleanFindRequest, findTables } from "../lib/reserveFind.js";

let count = 0;
const ok = (v, m) => { assert.ok(v, m); count += 1; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); count += 1; };
const TODAY = "2026-12-26";
const SEAFOOD = { name: "Dry Dock Waterfront Grill", primaryType: "seafood_restaurant" };
const OYSTERS = { name: "Owen's Fish Camp", primaryType: "restaurant", tags: ["seafood", "oysters"] };
const ITALIAN = { name: "Trattoria", primaryType: "italian_restaurant" };

/**
 * One visit, the way the wire carries it: each turn the browser sends the bounded transcript and the outing it got
 * back, the server works out the turn's rules and returns the outing, and the browser stores it after a JSON round trip.
 */
function chat() {
  let transcript = [];
  let outing = null;
  return {
    say(message, reply = "Here are a few ideas.") {
      const history = sanitizeConversationHistory(transcript);
      const priorHeld = sanitizePlannerOuting(outing)?.held || null;
      const turn = chatConstraints(priorHeld, history, message);
      const tripOuting = updatePlannerOuting(outingWithoutHeld(sanitizePlannerOuting(outing)), message, { today: TODAY });
      outing = sanitizePlannerOuting(JSON.parse(JSON.stringify(withHeldConstraints(tripOuting, turn.held))));
      transcript = [...transcript, { role: "user", text: message }, { role: "assistant", text: reply }];
      return { ...turn, history, keys: turn.refused.map((k) => k.key), outing };
    },
    get outing() { return outing; },
  };
}
const leavesOut = (turn, place) => isRefusedPlace(place, turn.refused);

// 1. Control: the window really is 12 messages, so the old read lost the allergy after six more exchanges.
{
  const c = chat();
  c.say("I'm allergic to shellfish, dinner ideas in Sarasota?");
  for (const t of ["what about lunch", "coffee near me", "something fun", "maybe a museum", "anything for kids", "what's open late"]) c.say(t);
  const t = c.say("somewhere else");
  ok(!t.history.some((m) => /shellfish/i.test(m.text)), "control: the bounded window no longer holds the allergy message");
  eq(t.allergies, ["shellfish"], "the allergy still holds seven exchanges later");
  ok(leavesOut(t, SEAFOOD) && leavesOut(t, OYSTERS) && !leavesOut(t, ITALIAN), "seafood houses stay out, other food stays in");
  ok(allergyNote(t.allergies).includes("shellfish"), "the call ahead line names the allergy");
  const plan = c.say("ok plan my saturday in Sarasota");
  ok(leavesOut(plan, SEAFOOD) && plan.allergies.length === 1, "a new day plan still leaves out seafood");
  const reserve = c.say("book a table for 2 at 7");
  ok(leavesOut(reserve, OYSTERS), "a table request still leaves out seafood");
  eq(c.outing.held, { allergies: ["shellfish"], refused: [] }, "the held list rides on the stored outing");
}

// 2. "Not the beach" and "not a bar" hold too, until the visitor asks for that kind again.
{
  const c = chat();
  c.say("something fun in Sarasota but not the beach");
  c.say("anything to do tonight thats not a bar");
  for (const t of ["what about lunch", "coffee", "a museum", "kids stuff", "late night food", "shopping"]) c.say(t);
  const t = c.say("show me more");
  eq(t.keys.sort(), ["bars", "beach"], "both refusals hold past the window");
  const back = c.say("ok actually a beach day sunday");
  eq(back.keys, ["bars"], "asking for the beach again lifts only that refusal");
  const food = c.say("forget food, something indoors");
  ok(food.keys.includes("food"), "forget food counts for its own turn");
  ok(!c.say("plan my saturday").keys.includes("food"), "and does not carry to the next one");
}

// 3. Two allergies, a correction, a full take-back, and a new chat.
{
  const c = chat();
  c.say("my wife is allergic to shellfish and peanuts");
  eq(c.say("dinner tonight").allergies, ["shellfish", "peanuts"], "two allergies are both held");
  ok(/shellfish and peanuts/.test(allergyNote(["shellfish", "peanuts"])) && /allergies before you order/.test(allergyNote(["shellfish", "peanuts"])), "the line names both");
  eq(c.say("sorry I meant peanuts, not shellfish").allergies, ["peanuts"], "a correction drops only the named one");
  eq(c.say("we have no allergies actually").allergies, [], "taking it back clears the list");
  eq(c.outing?.held, undefined, "nothing is left behind once the list is empty");
  const fresh = chat();
  eq(fresh.say("dinner ideas").allergies, [], "a new chat starts with nothing held");
}

// 4. The words: what counts as stating, denying and taking back an allergy.
eq(["allergic to shellfish and peanuts", "peanut allergy, thai food", "celiac", "gluten free pizza", "no food allergies", "I am not allergic to fish", "free things to do", "we have a food allergy and a shellfish allergy"].map(statedAllergies),
  [["shellfish", "peanuts"], ["peanuts"], ["gluten"], ["gluten"], [], [], [], ["shellfish"]], "allergies read one by one; denials and controls not");
eq(["I'm not allergic to fish", "no allergies", "forget the shellfish allergy", "the peanut allergy was a mistake", "allergic to peanuts, not shellfish", "what about fish tacos"].map((t) => { const { all, items } = releasedAllergies(t); return { all, items }; }),
  [{ all: false, items: ["fish"] }, { all: true, items: [] }, { all: false, items: ["shellfish"] }, { all: false, items: ["peanuts"] }, { all: false, items: ["shellfish"] }, { all: false, items: [] }], "take-backs, and a control");
eq(heldConstraints(null, ["no shrimp allergy", "not allergic to fish"]), { allergies: [], refused: [] }, "denials never read as an allergy or as 'no seafood'");
eq(heldConstraints({ allergies: ["shellfish"] }, ["what about fish tacos"]).allergies, ["shellfish"], "asking for a dish never lifts an allergy");
eq(heldKinds({ allergies: ["shellfish"], refused: ["bars"] }).map((k) => k.key).sort(), ["bars", "seafood"], "a shellfish allergy leaves out seafood houses");

// 5. The browser's copy is untrusted: only known allergens and kinds survive, food and meals are never held.
eq(sanitizeHeldConstraints({ allergies: ["shellfish", "<script>", "peanut"], refused: ["beach", "food", "dinner", "nope", 4] }), { allergies: ["shellfish", "peanuts"], refused: ["beach"] }, "the held list is cut to known values");
eq(sanitizeHeldConstraints("x"), { allergies: [], refused: [] }, "junk is an empty list");
eq(outingWithoutHeld(withHeldConstraints(null, { allergies: ["shellfish"] })), null, "the trip code sees no outing when only the list was held");

// 6. Santa never calls a place safe for an allergy.
eq(withoutSafetyClaims("Try Duval's. Their kitchen is safe for shellfish allergies. Enjoy!"), "Try Duval's. Enjoy!", "a safety claim is cut");
eq(withoutSafetyClaims("Mote is a safe bet for kids on a rainy day."), "Mote is a safe bet for kids on a rainy day.", "control: safe about something else stays");
ok(!/\bsafe\b/i.test(allergyNote(["shellfish"])), "the allergy line itself never says safe");

// 7. Reserve: the table finder leaves out what the chat holds, from the request the chat sends.
{
  const row = (id, name, cuisines, primary_type) => ({ place_id: id, name, locality: "Sarasota", metro: "sarasota", cuisines, primary_type, status: "OPERATIONAL", lat: 27.33, lng: -82.53, signals: { rating: 4.6, reviews: 900 } });
  const inventory = [row("ChIJseafoodhouse00001", "Owen's Fish Camp", ["seafood"], "seafood_restaurant"), row("ChIJitalianplace00001", "Trattoria Sarasota", ["italian"], "italian_restaurant"), row("ChIJbarandgrill00001", "Corner Tavern", ["american"], "bar")];
  const repository = {
    async listVisiblePartners() { return []; }, async listActivePlatformPlaceIds() { return []; }, async listPlatformLinks() { return []; }, async getInventoryPlace() { return null; }, async slots() { return []; },
    async searchRestaurants(a) { return inventory.slice(0, a.limit ?? inventory.length); },
  };
  const find = (extra) => findTables({ repository, env: {}, request: cleanFindRequest({ lat: 27.33, lng: -82.53, recommend: true, ...extra }, TODAY), nowMs: Date.parse(`${TODAY}T20:00:00Z`) });
  const all = (await find({})).picks.map((p) => p.name);
  ok(all.includes("Owen's Fish Camp") && all.includes("Corner Tavern"), "control: the seafood house and the tavern are found without a held list");
  const held = (await find({ avoidAllergies: ["shellfish"], avoid: ["bars"] })).picks.map((p) => p.name);
  eq(held, ["Trattoria Sarasota"], "a shellfish allergy and 'not a bar' leave only the trattoria");
  eq(cleanFindRequest({ avoid: ["<x>"], avoidAllergies: ["poison"] }, TODAY).avoid, [], "unknown values are dropped");
}

// 8. Wiring: the route, the chat and the table list use the held list, and a new chat clears it.
const src = (f) => readFileSync(f, "utf8");
const route = src("app/api/planner/route.js");
ok(/chatConstraints\(priorHeld, conversationHistory, message\)/.test(route) && /outing: outingOut/.test(route), "the route reads and returns the held list");
ok(!/statedAllergy\)/.test(route), "the route no longer reads the allergy from the 12 message window alone");
ok(/const payload = withAllergyNote\(rawPayload\)/.test(route), "the picks that go out are the allergy-checked ones");
const sheet = src("app/components/WayfindPlannerSheet.js");
ok(/const resetSession = useCallback\(\(\) => \{[\s\S]{0,120}outingRef\.current = null;/.test(sheet), "a new chat drops the held list with the outing");
ok(/avoid: heldNow\(text\)/.test(sheet) && /getAvoid=\{heldNow\}/.test(sheet) && /avoid=\{m\.avoid \|\| null\}/.test(sheet), "table picks and the concierge get the held list");
ok(/body\.avoidAllergies = held\.allergies/.test(src("app/components/ReservePicks.js")) && /data-reserve-picks-allergy/.test(src("app/components/ReservePicks.js")), "the table list sends the list and shows the allergy line");
ok(/context\.avoidAllergies = held\.allergies/.test(src("app/components/ReserveConcierge.js")) && /\.\.\.avoid \}, today\)/.test(src("lib/reserveConcierge.js")), "the concierge's other places honour it too");

// 10. Live check 2026-12-26 (Skynet, after #3855): unrelated lines cleared every allergy, a take-back re-added itself,
// and three safety promises got through. Only the visitor's own clear take-back clears; nothing else does.
{
  const both = { allergies: ["shellfish", "peanuts"] };
  const after = (t) => heldConstraints(both, [t]).allergies;
  for (const t of ["I'm not allergic to kiwi", "My husband has no allergies", "No allergies except shellfish", "no allergies, except shellfish",
    "Do you have a list for people with no allergies?", "does anyone here have a peanut allergy?", "My husband isn't allergic to peanuts", "I want seafood tonight", "italian dinner tonight"]) {
    eq(after(t), ["shellfish", "peanuts"], `keeps both allergies: "${t}"`);
  }
  for (const t of ["we have no allergies", "Actually, we have no allergies.", "we don't have any allergies", "no allergies", "I'm not allergic", "actually we have no allergies, 3 dinner spots"]) {
    eq(after(t), [], `a clear take-back of every allergy clears both: "${t}"`);
  }
  eq([after("forget the shellfish allergy"), after("the peanut allergy was a mistake"), after("I'm not allergic to peanuts"), after("sorry I meant peanuts, not shellfish"), after("no shellfish allergy actually")],
    [["peanuts"], ["shellfish"], ["shellfish"], ["peanuts"], ["peanuts"]], "a named take-back drops that one and never re-adds it from the same words");
  ok(heldKinds(both).every((k) => k.hard), "allergy kinds are hard, so a craving can not lift them");
  for (const t of ["This restaurant is peanut-free.", "They can guarantee no cross-contact.", "This is safe for you.", "Their kitchen is safe for shellfish allergies.",
    "They are allergy friendly and can accommodate your allergy.", "It is free of peanuts."]) {
    eq(withoutSafetyClaims(t), "", `a safety promise is cut: "${t}"`);
  }
  eq(withoutSafetyClaims("Great Italian food. This is safe for you. Try the patio."), "Great Italian food. Try the patio.", "only the promise is cut from a longer reply");
}

// 12. Skynet's review of #3860 (2026-12-26, at af862b78): someone else's words still cleared allergies once a comma cut
// the reporting verb away, an exception in a fresh chat saved nothing, and the last pick filter kept a lone skip-marked
// pick and injected seafood picks. Someone else's words never take an allergy back; the last filter drops what an allergy
// rules out even when that leaves no picks, and the call ahead line stays.
{
  const both = { allergies: ["shellfish", "peanuts"] };
  const after = (t) => heldConstraints(both, [t]).allergies;
  for (const t of ["My husband said, no allergies.", "My friend said, I am not allergic to peanuts.", 'My wife said "no allergies"', "They have no allergies",
    "my son told me, no allergies", "According to my friend, we have no allergies", "She's not allergic to peanuts"]) {
    eq(after(t), ["shellfish", "peanuts"], `someone else's words keep both allergies: "${t}"`);
  }
  eq(heldConstraints({}, ["No allergies except shellfish"]).allergies, ["shellfish"], "a fresh chat: \"No allergies except shellfish\" holds shellfish");
  eq(heldConstraints({}, ["no allergies, except shellfish and peanuts"]).allergies, ["shellfish", "peanuts"], "a fresh chat: both named exceptions hold");
  eq(heldConstraints({}, ["I'm not allergic to anything but peanuts"]).allergies, ["peanuts"], "a fresh chat: \"not allergic to anything but peanuts\" holds peanuts");
  eq(statedAllergies("No allergies here, 3 dinner spots"), [], "a plain \"no allergies\" still names none");
  // Still clears: the visitor's own clear take-back, mixed with a dinner ask, and a named correction.
  eq(after("actually we have no allergies, 3 dinner spots"), [], "the visitor's own take-back with a dinner ask still clears");
  eq(after("sorry I meant peanuts, not shellfish"), ["peanuts"], "a named correction still works");

  const refused = chatConstraints(both, [], "3 dinner spots").refused;
  const pick = (name, type, extra = {}) => ({ id: name, name, type, isFood: true, fitReason: `${name} is a good dinner.`, ...extra });
  const skipOnly = withAllergyCheck({ mode: "recommend", reply: "One pick tonight.", picks: [pick("Bistro", "Restaurant", { fitReason: "I'd skip this one with your allergy." })] }, both.allergies, refused);
  eq(skipOnly.picks, [], "a lone pick its own words say to skip is dropped, even when that leaves none");
  ok(/can't check a kitchen for shellfish and peanuts/.test(skipOnly.reply), "and the call ahead line stays: " + skipOnly.reply);
  const seaOnly = withAllergyCheck({ mode: "recommend", reply: "Owen's Fish Camp has great shrimp.", picks: [pick("Owen's Fish Camp", "Seafood restaurant")] }, both.allergies, refused);
  eq(seaOnly.picks, [], "a lone injected seafood house is dropped at the last filter");
  ok(!/Owen's/.test(seaOnly.reply) && /can't check a kitchen/.test(seaOnly.reply), "the reply no longer names it and keeps the call ahead line: " + seaOnly.reply);
  const mixed = withAllergyCheck({ mode: "recommend", reply: "Owen's Fish Camp has shrimp. Taverna Toscana has pasta.",
    picks: [pick("Owen's Fish Camp", "Restaurant", { facts: { tags: ["seafood"] } }), pick("Taverna Toscana", "Italian restaurant")] }, both.allergies, refused);
  eq(mixed.picks.map((p) => p.name), ["Taverna Toscana"], "a mixed list keeps only the place the allergy does not rule out (seafood known from its tags)");
  ok(!/Owen's/.test(mixed.reply) && /Taverna Toscana/.test(mixed.reply) && /can't check a kitchen/.test(mixed.reply), "the reply drops the cut place's sentence: " + mixed.reply);
  const fine = withAllergyCheck({ mode: "recommend", reply: "Two picks.", picks: [pick("Taverna Toscana", "Italian restaurant"), pick("Columbia", "Cuban restaurant")] }, both.allergies, refused);
  eq(fine.picks.length, 2, "nothing is cut when nothing is ruled out");
  const none = withAllergyCheck({ mode: "recommend", reply: "Owen's Fish Camp.", picks: [pick("Owen's Fish Camp", "Seafood restaurant")] }, [], []);
  eq(none.picks.length, 1, "with no allergy held the last filter changes nothing");
}

// 9. The real /api/planner route (network stubbed, no keys, zero spend): the allergy said 14 messages ago is out of
// the window the browser sends, and only the held list on the outing keeps it.
{
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "OPENAI_API_KEY", "WAYFIND_GATE", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) delete process.env[k];
  process.env.NEXT_PUBLIC_POSTHOG_DISABLED = "1";
  // A fixed early evening in Florida (6 PM ET). On the real clock "dinner tonight" near midnight finds no kitchen still
  // serving, which turned the red proof below false: the production build of #3865 stopped at 11:55 PM ET.
  const realNow = Date.now;
  Date.now = () => Date.parse(`${TODAY}T23:00:00Z`);
  globalThis.fetch = async (url) => {
    if (/api\.(?:openai|anthropic)\.com/.test(String(url && url.url ? url.url : url))) throw new Error("test-santa-holds-allergies: no model call here");
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const route = await loadComponent(path.join(REPO, "app/api/planner/route.js"), REPO);
  let ip = 0;
  const post = async (body) => {
    ip += 1;
    const res = await route.POST(new Request("https://www.gowayfind.com/api/planner", { method: "POST",
      headers: { "content-type": "application/json", origin: "https://www.gowayfind.com", "x-forwarded-for": `203.0.113.${ip}` }, body: JSON.stringify(body) }));
    return { status: res.status, json: await res.json() };
  };
  const transcript = [{ role: "user", text: "I'm allergic to shellfish" }, { role: "assistant", text: "Got it." }];
  for (const t of ["coffee", "a museum", "something for kids", "a park", "shopping", "late night", "live music"]) transcript.push({ role: "user", text: t }, { role: "assistant", text: "Here are a few ideas." });
  const base = { voice: "santa", contextCity: "Sarasota", homeCity: "Sarasota", point: { lat: 27.336, lng: -82.531 }, message: "3 dinner spots for tonight", conversationHistory: transcript };
  const seaPick = (picks) => (picks || []).filter((p) => isRefusedPlace({ name: p.name, primaryType: p.type, type: p.type, tags: p.tags }, heldKinds({ allergies: ["shellfish"] })));
  const lost = await post({ ...base, outing: { city: "Sarasota" } });
  ok(lost.status === 200 && (lost.json.picks || []).some((p) => p.isFood) && !/can't check a kitchen/.test(lost.json.reply || ""), "red proof: without the held list the 12 message window has forgotten the allergy");
  const kept = await post({ ...base, outing: { city: "Sarasota", held: { allergies: ["shellfish"], refused: ["beach"] } } });
  ok(kept.status === 200 && Array.isArray(kept.json.picks) && kept.json.picks.length > 0, `dinner picks come back (${kept.json.mode})`);
  ok(/can't check a kitchen for shellfish/.test(kept.json.reply || "") && !/\bsafe\b/i.test(kept.json.reply || ""), "the reply carries the call ahead line and never says safe: " + kept.json.reply);
  eq(seaPick(kept.json.picks).map((p) => p.name), [], "no seafood house among the picks");
  eq(kept.json.outing?.held, { allergies: ["shellfish"], refused: ["beach"] }, "the route hands the held list back for the next turn");
  const cleared = await post({ ...base, message: "actually we have no allergies, 3 dinner spots", outing: kept.json.outing });
  ok(!/can't check a kitchen/.test(cleared.json.reply || "") && !cleared.json.outing?.held?.allergies?.length, "the visitor taking it back clears it on the real route");
  // The live check's lines, on the real route, with both allergies out of the 12 message window.
  const bothHeld = { city: "Sarasota", held: { allergies: ["shellfish", "peanuts"], refused: [] } };
  for (const line of ["I'm not allergic to kiwi", "My husband has no allergies", "No allergies except shellfish", "Do you have a list for people with no allergies?"]) {
    const r = await post({ ...base, message: `${line}. 3 dinner spots for tonight`, outing: bothHeld });
    eq(r.json.outing?.held?.allergies, ["shellfish", "peanuts"], `the real route keeps both allergies after "${line}"`);
    ok(!/can't/.test(r.json.reply || "") || /shellfish and peanuts/.test(r.json.reply || ""), `and names both when it offers food: ${r.json.reply}`);
  }
  // Downtown Sarasota, one ask at a time through the real route: Boca is offered without the allergy and never with it.
  const many = { ...base, message: "10 american dinner spots for tonight", conversationHistory: [] };
  const openAsk = await post({ ...many, outing: { city: "Sarasota" } });
  ok((openAsk.json.picks || []).some((p) => p.name === "Boca"), "control: Boca is offered when nobody has an allergy: " + (openAsk.json.picks || []).map((p) => p.name).join(", "));
  const allergic = await post({ ...many, outing: { city: "Sarasota", held: { allergies: ["shellfish"], refused: [] } } });
  ok((allergic.json.picks || []).length > 0 && !(allergic.json.picks || []).some((p) => p.name === "Boca"), "with a shellfish allergy other places take Boca's spot: " + (allergic.json.picks || []).map((p) => p.name).join(", "));
  const craving = await post({ ...base, message: "seafood tonight", outing: bothHeld });
  eq(seaPick(craving.json.picks).map((p) => p.name), [], "a seafood craving never brings a seafood house back for a shellfish allergy");
  const plan = await post({ ...base, message: "plan my saturday in Sarasota", outing: bothHeld });
  const stops = (plan.json.proposedPlan?.days || []).flatMap((d) => d.stops || []);
  ok(plan.status === 200 && stops.length > 0, `a day plan comes back (${plan.json.mode}, ${stops.length} stops)`);
  eq(stops.filter((st) => isRefusedPlace({ name: st.name, primaryType: st.type, type: st.type, tags: st.tags }, heldKinds({ allergies: ["shellfish"] }))).map((st) => st.name), [], "the day plan has no seafood stop");
  ok(/can't check a kitchen for shellfish and peanuts/.test(plan.json.reply || ""), "the day plan carries the line for both allergies");
  eq(plan.json.outing?.held?.allergies, ["shellfish", "peanuts"], "and the list still rides on the outing");
  Date.now = realNow;
}

// 11. Reserve: asking the table finder for seafood by name still leaves seafood houses out for a shellfish allergy.
{
  const row = (id, name, cuisines, primary_type) => ({ place_id: id, name, locality: "Sarasota", metro: "sarasota", cuisines, primary_type, status: "OPERATIONAL", lat: 27.33, lng: -82.53, signals: { rating: 4.6, reviews: 900 } });
  const inventory = [row("ChIJseafoodhouse00002", "Owen's Fish Camp", ["seafood"], "seafood_restaurant"), row("ChIJoysterbar0000002", "Oyster Bar", ["seafood"], "restaurant")];
  const repository = { async listVisiblePartners() { return []; }, async listActivePlatformPlaceIds() { return []; }, async listPlatformLinks() { return []; }, async getInventoryPlace() { return null; }, async slots() { return []; },
    async searchRestaurants(a) { return inventory.filter((r) => !a.cuisine || r.cuisines.includes(a.cuisine)); } };
  const picks = (await findTables({ repository, env: {}, request: cleanFindRequest({ cuisine: "seafood", lat: 27.33, lng: -82.53, recommend: true, avoidAllergies: ["shellfish"] }, TODAY), nowMs: Date.parse(`${TODAY}T20:00:00Z`) })).picks;
  eq(picks.map((p) => p.name), [], "a seafood table request with a shellfish allergy offers no seafood house");
}

// 13. Owner rule 2026-12-26: a place whose menu notes name the allergen is skipped and the spot refilled. Seen live: Boca
// (an American restaurant whose notes say "grilled Gulf oysters") offered for a shellfish allergy with only a warning.
{
  const BOCA = { id: "ChIJX1LI1hJAw4gRRdjWKorqnr8", name: "Boca", primaryType: "american_restaurant" };
  const noDb = { env: null, fetchImpl: async () => { throw new Error("no database here"); } };
  const kind = await listedAllergenKind(["shellfish"], noDb);
  ok(!isRefusedPlace(BOCA, heldKinds({ allergies: ["shellfish"] })), "red proof: the seafood house rule alone still offers Boca");
  ok(kind.hard && isRefusedPlace(BOCA, [kind]), "Boca is out for a shellfish allergy, from Wayfind's own menu notes");
  ok(!isRefusedPlace(ITALIAN, [kind]), "a place with no such note stays in (unknown, never called safe)");
  ok(!isRefusedPlace({ id: "x-aquarium", name: "The Florida Aquarium", primaryType: "aquarium", take: "Crabs and lobsters up close." }, [kind]), "an aquarium is not a menu");
  eq(await listedAllergenKind([], noDb), null, "no allergy, no rule");
  eq(await listedAllergenKind(["food"], noDb), null, "an unnamed food allergy names nothing to look for");
  for (const [text, allergen, want] of [["Shrimp and grits", "shellfish", true], ["shellfish free kitchen", "shellfish", false], ["No shellfish here", "shellfish", false],
    ["Peanut butter pie", "dairy", false], ["Peanut butter pie", "peanuts", true], ["Goat cheese salad", "lactose", true], ["Oat milk lattes", "milk", false],
    ["Gluten free bread", "gluten", false], ["Dairy free ice cream", "dairy", false], ["Gluten free oysters", "shellfish", true], ["Warm bread and olive oil", "gluten", true], ["Gluten-free menu", "gluten", false], ["Eggs Benedict", "eggs", true], ["Eggplant parm", "eggs", false], ["Pecan pie", "nuts", true], ["Coconut cake", "nuts", false], ["Ribeye and fries", "shellfish", false]]) {
    eq(namesAllergen(text, allergen), want, `"${text}" for ${allergen}`);
  }
  eq(namesAllergen("Mia's Pizza", "gluten", { notes: false }), false, "a pizzeria's name alone does not empty a gluten free pizza ask");

  // The live database's notes count too, and one failed read falls back to the repo's own notes.
  resetMenuNotes();
  const urls = [];
  const db = await listedAllergenKind(["peanuts"], { env: { url: "https://db.test", key: "k" }, nowMs: 1, fetchImpl: async (url) => { urls.push(url);
    return new Response(JSON.stringify(/editorial_card=not/.test(url) ? [{ place_id: "db-1", editorial_card: { foodMove: "Thai peanut noodles", watchOut: "no" } }] : [{ place_id: "db-2", editorial: "Known for peanut brittle." }])); } });
  ok(urls.length === 2 && db.lists({ id: "db-1", name: "Lemongrass" }) && db.lists({ id: "db-2", name: "Old Shop" }) && !db.lists({ id: "db-3", name: "Lemongrass Cafe" }), "notes stored in the database rule a place out too");
  resetMenuNotes();
  const down = await listedAllergenKind(["shellfish"], { env: { url: "https://db.test", key: "k" }, fetchImpl: async () => new Response("no", { status: 503 }) });
  ok(down.lists(BOCA), "with the database down, the repo's own notes still rule Boca out");
  resetMenuNotes();

  // The last check on every answer: Boca goes, its sentence goes, the other pick and the call ahead line stay.
  const last = withAllergyCheck({ mode: "recommend", reply: "Boca is lively. Trattoria is cozy.", picks: [{ ...BOCA, isFood: true }, { id: "t", name: "Trattoria", type: "Italian restaurant", isFood: true }] }, ["shellfish"], [kind]);
  eq(last.picks.map((p) => p.name), ["Trattoria"], "the last filter drops a listed place whichever path built it");
  ok(!/Boca/.test(last.reply) && /can't check a kitchen for shellfish/.test(last.reply), "and keeps the call ahead line: " + last.reply);
  eq(listedAllergenNote(0, ["shellfish"]), "", "nothing left out, nothing said");
  ok(/2 places/.test(listedAllergenNote(2, ["shellfish", "peanuts"])) && /shellfish or peanuts on the menu/.test(listedAllergenNote(2, ["shellfish", "peanuts"])), "a short list says why");

  // Reserve: the next restaurant takes the spot.
  const row = (id, name) => ({ place_id: id, name, locality: "Sarasota", metro: "sarasota", cuisines: ["american"], primary_type: "american_restaurant", status: "OPERATIONAL", lat: 27.33, lng: -82.53, signals: { rating: 4.6, reviews: 900 } });
  const repository = { async listVisiblePartners() { return []; }, async listActivePlatformPlaceIds() { return []; }, async listPlatformLinks() { return []; }, async getInventoryPlace() { return null; }, async slots() { return []; },
    async searchRestaurants() { return [row(BOCA.id, "Boca"), row("ChIJr1xnGG1Aw4gRgQvFL3emTcI", "1592 Wood Fired Kitchen"), row("ChIJplaindiner0000001", "Main Street Grill")]; } };
  const find = async (avoidAllergies, avoid = []) => (await findTables({ repository, env: {}, request: cleanFindRequest({ cuisine: "american", lat: 27.33, lng: -82.53, recommend: true, avoidAllergies, avoid }, TODAY), nowMs: Date.parse(`${TODAY}T20:00:00Z`) })).picks.map((p) => p.name).sort();
  eq(await find([]), ["1592 Wood Fired Kitchen", "Boca", "Main Street Grill"], "control: with no allergy all three are offered");
  const shell = await find(["shellfish"]);
  ok(!shell.includes("Boca") && shell.includes("Main Street Grill"), "the table finder skips Boca for a shellfish allergy: " + shell);
  eq(await find([], ["seafood"]), ["Main Street Grill"], "a plain no seafood skips the branzino grill as well");
  eq(await find(["shellfish"], ["seafood"]), ["Main Street Grill"], "and still does beside a shellfish allergy");

  const cfg = readFileSync(new URL("../next.config.js", import.meta.url), "utf8");
  for (const r of ["/api/planner", "/api/reserve/find", "/api/reserve/concierge"]) ok(new RegExp(`"${r}": \\[[^\\]]*data/atlas/editorial-cards\\.json`).test(cfg), `${r} ships the notes file, or the rule would silently see nothing live`);
}

console.log(`test-santa-holds-allergies: OK (${count} assertions)`);
