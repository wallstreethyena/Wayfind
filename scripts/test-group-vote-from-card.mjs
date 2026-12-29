// Group Vote starts from the card you tapped, with AI setup help.
// Owner bug 2026-12-11 (voice): "I clicked on a card ... and I say I wanted to
// share with a group. It asked me ... Where should your group go? ... it never
// picked the original place that the button, the click came from." Plus: "have
// AI find other place cards that are similar ... make sure LLM is involved ...
// helping the user set up the group vote".
// Root cause: event cards and some content cards (grand openings, sponsored
// picks, any card whose own id IS a place) never handed their place, venue,
// day or spot to the share menu, so Group Vote opened a blank picker; and the
// picker only auto-started on an exact, unique name.
// No network, no paid provider, no credentials: every dependency is injected.
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { groupPlanHref, groupSubjectId, eventActionFields, isInventoryPlaceId } from "../lib/shareContext.js";
import { parseGroupSetup, deterministicGroupSetup, aiGroupSetup, defaultOutingDay, defaultOutingTime } from "../lib/groupPlanAiSetup.js";
import { createGroupPlan, groupPlanView, participantPlanView, organizerPlanView } from "../lib/groupPlan.js";
import { createGroupPlanService } from "../lib/groupPlanService.js";
import { groupShareMessage } from "../lib/groupPlanShareText.js";
import { groupRateKey } from "../lib/groupPlanSecurity.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

// ── 1. Every card hands over its subject. ──────────────────────────────────
eq(groupSubjectId({ id: "ChIJ38CBz8Vqw4gRg0oFYUGBU_s", type: "experience" }), "ChIJ38CBz8Vqw4gRg0oFYUGBU_s", "a card whose own id is a Google place starts the vote on it");
eq(groupSubjectId({ id: "wfadd_casa_origen_farm_kitchen_st_petersburg", type: "experience" }), "wfadd_casa_origen_farm_kitchen_st_petersburg", "a Wayfind-added place id counts too");
eq(groupSubjectId({ id: "opening:new-spot", placeId: "ChIJopening123", type: "experience" }), "ChIJopening123", "a grand opening card hands over its place");
eq(groupSubjectId({ id: "opening:new-spot", type: "experience" }), "", "a slug is never mistaken for a place");
eq(groupSubjectId({ id: "89837P9", type: "experience" }), "vx_89837P9", "tours keep their own subject");
eq(groupSubjectId({ id: "evt_123", type: "event" }), "", "an event id is not a place id");
ok(!isInventoryPlaceId("wfc:123") && isInventoryPlaceId("GhIJabcdef12"), "only real inventory id shapes count");

const ev = eventActionFields({ date: "2026-12-12T19:00:00-05:00", venue: "  Marina Jack  ", lat: "27.3333", lng: -82.5430, city: "Sarasota", place_id: "" });
eq(ev, { placeId: "", date: "2026-12-12", venue: "Marina Jack", city: "Sarasota", lat: 27.3333, lng: -82.543 }, "an event card carries its day, venue, spot and city");
eq(eventActionFields({ start_date: "soon", lat: 27 }).date, "", "an unknown day stays empty, never guessed");
eq(eventActionFields({ lat: 27 }).lat, null, "half a coordinate is no coordinate");
eq(eventActionFields(null).placeId, "", "no event, no facts");

// The link carries what the card knew.
const evLink = new URL(groupPlanHref("", "Holiday Boat Parade", true, "Marina Jack", { when: "2026-12-12", event: "Holiday Boat Parade", near: "27.3333,-82.543", city: "Sarasota" }), "https://x.test");
eq([evLink.searchParams.get("pick"), evLink.searchParams.get("q"), evLink.searchParams.get("when"), evLink.searchParams.get("ev"), evLink.searchParams.get("near"), evLink.searchParams.get("city")],
  ["1", "Marina Jack", "2026-12-12", "Holiday Boat Parade", "27.3333,-82.5430", "Sarasota"], "an event opens Group Vote searching its venue, on its day, near its spot");
const placeLink = new URL(groupPlanHref("ChIJabcdef123", "Ulele", true, "", { when: "2026-12-13" }), "https://x.test");
eq([placeLink.searchParams.get("place"), placeLink.searchParams.get("when")], ["ChIJabcdef123", "2026-12-13"], "a place link keeps the event day too");
eq(groupPlanHref("", "x", true, "", { when: "not-a-day", near: "999,999", city: "manatee-sarasota", event: "\n" }), "/group-plans/new?pick=1", "malformed context never reaches the link");
eq(groupPlanHref("", "Trending near Tampa", true), "/group-plans/new?pick=1", "a list still opens the plain picker");

// Wiring: the sources that dropped the subject now pass it.
const src = (f) => strip(readFileSync(path.join(ROOT, f), "utf8"));
const content = src("lib/contentCardActions.js");
ok(/groupId: groupSubjectId\(item\), groupSearch: true,/.test(content), "every content card share is one subject (name search, never a blank picker)");
ok(/eventDate: day/.test(content) && /venue: item\.venue/.test(content), "content cards hand over an event's day and venue");
const rail = src("app/components/RailCard.js");
ok(/date: \(actionItem && actionItem\.date\) \|\| ""/.test(rail) && /venue: \(actionItem && actionItem\.venue\) \|\| ""/.test(rail), "rail cards forward event facts to the share");
for (const f of ["app/home.js", "app/components/PosterEventCard.js", "app/components/NewYearsEveRails.js", "app/components/screens/Events.js", "app/components/ChristmasIntentRails.js", "app/components/FallIntentRails.js", "app/components/FamilyDayPage.js", "app/components/sheets/ThanksgivingDetail.js", "app/components/ChristmasTicketCard.js"]) {
  ok(/\.\.\.eventActionFields\(/.test(src(f)), `${f}: event cards spread their Group Vote facts`);
}
const openings = src("app/components/GrandOpeningRails.js");
ok(/const placeId = matched \|\| entry\.placeId \|\| ""/.test(openings) && /placeId: placeId \|\| ""/.test(openings), "grand openings hand over their place, including a safe name and town match");
const sheet = src("app/components/shareIntentSheet.js");
ok(/const singleSubject = Boolean\(opt\.kind \|\| opt\.groupSearch \|\| eventDay\);/.test(sheet), "an event with a day is one subject");
ok(/\{ when: eventDay, event: eventDay \? name : "", near: geoText, city: opt\.city \|\| "" \}/.test(sheet), "the sheet sends the card's day, event, spot and city to Group Vote");
ok(/venue: typeof p\.venue === "string" \? p\.venue : ""/.test(src("lib/shareFlow.js")), "openShareFlow forwards the venue");
ok(/context=\{groupLinkContext\(params\)\}/.test(src("app/group-plans/new/page.js")), "the new-vote page reads the card's context from the link");

// ── 2. The picker finds the card's place without asking again. ──────────────
const UI = await loadComponent(path.join(ROOT, "app/group-plans/GroupPlanClient.js"), ROOT);
const near = { lat: 27.3333, lng: -82.543 };
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "The Mall at University Town Center" }], "Mall at University Town Center")?.id, "a", "a leading The does not hide the place");
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "Dry Dock Waterfront Grill" }, { id: "b", kind: "place", name: "Bowlero" }], "Dry Dock")?.id, "a", "a short name that starts exactly one result's name finds it");
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "Dry Dock Waterfront Grill" }, { id: "b", kind: "place", name: "Dry Dock Marina" }], "Dry Dock"), null, "two places that start the same way: the organizer chooses");
eq(UI.pickerAutoChoice([{ id: "far", kind: "place", name: "Starbucks", lat: 28.5, lng: -81.4 }, { id: "near", kind: "place", name: "Starbucks", lat: 27.334, lng: -82.544 }], "Starbucks", near)?.id, "near", "with the card's spot, the closest same-named branch is the one tapped");
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "Starbucks", lat: 27.334, lng: -82.544 }, { id: "b", kind: "place", name: "Starbucks", lat: 27.3345, lng: -82.5445 }], "Starbucks", near), null, "two branches within half a mile of each other: never a guess");
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "Marina Jack", lat: 28.5, lng: -81.4 }], "Marina Jack", near), null, "a same-named place far from the card is not the card's place");
eq(UI.pickerAutoChoice([{ id: "a", kind: "place", name: "Ab" }], "Ab Cd"), null, "very short names never match loosely");
eq(UI.groupContextQuery({ when: "2026-12-12", event: "Parade", near: { lat: 27.3, lng: -82.5 }, city: "Sarasota" }), "&when=2026-12-12&ev=Parade&near=27.3%2C-82.5&city=Sarasota", "the card's context survives every step, sign-in included");
eq(UI.groupContextQuery(null), "", "no context, nothing added");
const client = src("app/group-plans/GroupPlanClient.js");
ok(/if\(resolving\)return <section/.test(client), "arriving from a card shows the place being found, never a blank picker first");
ok(/action:"ai_setup",placeId/.test(client) && /request\("\/api\/group-plans",\{action:"suggest",placeId\},session\)\)\.then\(showPick\)/.test(client) && /request\("\/api\/group-plans",ask,session\)\)\.then\(\(res\)=>\{showPick\(res\);applySetup\(res\);\}\)/.test(client), "the vote asks for plain suggestions and AI setup at once, and either answer can show the pick");
ok(/if\(!touched\.current\.title&&/.test(client) && /if\(!touched\.current\.times&&when\)/.test(client), "AI suggestions never overwrite what the organizer already changed");

// ── 3. The AI setup is grounded, validated and always answers. ──────────────
const today = "2026-12-11";
const seed = { id: "ChIJseed", name: "Ulele", category: "restaurant" };
const pool = [{ id: "ChIJa", name: "Columbia" }, { id: "ChIJb", name: "Bern's" }, { id: "vx_123", kind: "experience", name: "Bay Cruise" }];
const good = parseGroupSetup(JSON.stringify({ pickIds: ["ChIJb", "made_up", "ChIJseed", "ChIJa", "ChIJb"], why: { ChIJb: "Same steakhouse dinner, close by", made_up: "x" }, day: "2026-12-19", time: "19:30", title: "Friday dinner <b>crew</b>", note: "Three dinners near Ulele." }), { seed, pool, today });
eq(good.pickIds, ["ChIJb", "ChIJa"], "only real candidate ids survive, the seed and duplicates are dropped");
eq(Object.keys(good.why), ["ChIJb"], "reasons only for picks that survived");
eq([good.day, good.time, good.title, good.source], ["2026-12-19", "19:30", "Friday dinner bcrew/b", "ai"], "a real day and time pass; markup is stripped from the title");
eq(parseGroupSetup(JSON.stringify({ pickIds: ["ChIJa"], day: "2026-12-12", time: "18:00", title: "Parade night" }), { seed, pool, today, eventDay: "2026-12-14" }).day, "2026-12-14", "an event's own day always wins over the model");
const badDay = parseGroupSetup(JSON.stringify({ pickIds: ["ChIJa"], day: "2025-01-01", time: "03:00", title: "Late" }), { seed, pool, today });
eq([badDay.day, badDay.time], [defaultOutingDay(today), "19:00"], "a past day or a 3 AM time is replaced with a sensible default");
eq(parseGroupSetup(JSON.stringify({ pickIds: ["nope"], title: "x" }), { seed, pool, today }), null, "no real pick: unusable");
eq(parseGroupSetup("I think you should go to Joe's", { seed, pool, today }), null, "prose instead of JSON: unusable");
const det = deterministicGroupSetup({ seed, places: pool.slice(0, 2), experiences: pool.slice(2), today, eventDay: "2026-12-13", eventName: "Holiday Parade" });
eq([det.pickIds, det.day, det.time, det.title, det.source], [["ChIJa", "ChIJb", "vx_123"], "2026-12-13", "19:00", "Holiday Parade: where are we going?", "fallback"], "without AI: the strongest real picks, the event day, a dinner time, a plain title");
eq(defaultOutingTime({ category: "cafe" }), "10:00", "a cafe gets a morning time");
ok(defaultOutingDay("2026-12-11") === "2026-12-18", "the default day is the next Friday or Saturday at least two days out");
{
  const noKey = await aiGroupSetup({ seed, places: pool.slice(0, 2), experiences: [], env: {}, today, request: async () => { throw new Error("must not be called"); } });
  eq(noKey.source, "fallback", "no AI key: instant deterministic setup, no request");
  const calls = [];
  const fake = async (init) => { calls.push(JSON.parse(init.body)); return { ok: true, json: async () => ({ content: [{ type: "text", text: '{"pickIds":["ChIJb"],"why":{"ChIJb":"Close by"},"day":"2026-12-18","time":"19:00","title":"Dinner Friday","note":"A steakhouse next to your pick."}' }] }) }; };
  const ai = await aiGroupSetup({ seed, places: pool.slice(0, 2), experiences: [], env: { ANTHROPIC_API_KEY: "test-only" }, today, request: fake });
  eq([ai.source, ai.pickIds, ai.title], ["ai", ["ChIJb"], "Dinner Friday"], "a grounded AI answer is used");
  ok(calls.length === 1 && /CAND \| ChIJa/.test(calls[0].messages[0].content) && /Use ONLY exact ids/.test(calls[0].system), "one request, listing only real candidates, forbidding invention");
  const slow = await aiGroupSetup({ seed, places: pool.slice(0, 2), env: { ANTHROPIC_API_KEY: "t" }, today, timeoutMs: 20, request: () => new Promise(() => {}) });
  eq(slow.source, "fallback", "a slow model never holds the vote up");
  const capped = await aiGroupSetup({ seed, places: pool.slice(0, 2), env: { ANTHROPIC_API_KEY: "t" }, today, request: async () => ({ ok: false, status: 429, text: async () => "monthly_request_cap_reached" }) });
  eq(capped.source, "fallback", "the monthly AI cap answers with the plain setup");
}
ok(!/\{ fetchImpl \}\);/.test(src("lib/groupPlanSanta.js")), "Santa's shortlist no longer passes a lane the paid gate rejects on every call");

// The parade cruise regression: a nearby theatre used to displace actual
// boat outings before the advisor even saw the candidates.
{
  const { createGroupPlaceData } = await import("../lib/groupPlanPlaceData.js");
  const { voteFit, cleanVotePreference } = await import("../lib/groupPlanFit.js");
  const raw = { place_id:"ChIJharbor", name:"Event Center", category:"attractions", primary_type:"tourist_attraction", lat:27.94, lng:-82.45, locality:"Tampa", status:"OPERATIONAL" };
  const theatre = { ...raw, place_id:"ChIJstage", name:"Tampa Theatre", lat:27.953, signals:{rating:4.9,reviews:9000}, photo_ref:"yes" };
  const ride = { product_code:"11P1", title:"Sunset Cruise", city:"Tampa", categories:["water"], image:"https://test.example/cruise.jpg", link_ok:true, rating:4.9, reviews:2000, duration_min:90 };
  const queries=[];
  const places = createGroupPlaceData({url:"https://db.test",key:"test"},{
    env:{WF_OWNER_USER_ID:"00000000-0000-4000-8000-000000000001"}, photoResolver: async()=>null,
    fetchImpl:async(url)=>{
      const u=new URL(url);
      queries.push(u);
      const rows=u.pathname.endsWith("wf_inventory") ? (u.searchParams.has("place_id")?[raw]:[theatre]) :
        u.pathname.endsWith("wf_experiences") ? [ride,{...ride,product_code:"12P1",city:"Orlando"},{...ride,product_code:"13P1",image:null}] : [];
      return {ok:true,json:async()=>rows};
    }
  });
  const eventName="Holiday Boat Parade Cruise";
  const data=await places.suggest(raw.place_id,Date.now(),{eventName});
  ok(queries.some((u)=>u.pathname.endsWith("wf_experiences")&&u.searchParams.get("categories")?.includes("water")),"the actual inventory read asks for boat tours");
  eq([data.places.length,data.experiences.map(p=>p.id)],[0,["vx_11P1"]],"a 0.9 mi theatre, distant cruise and missing photo cannot displace the real cruise");
  const options={...data,places:[{id:"ChIJstage",name:"Tampa Theatre"}],eventName,today};
  eq(deterministicGroupSetup(options).pickIds,["vx_11P1"],"the fallback also rejects the theatre");
  const ask=async(pickIds,preference="")=>aiGroupSetup({...options,preference,env:{ANTHROPIC_API_KEY:"test"},request:async(init)=>{
    const body=JSON.parse(init.body);
    const prompt=body.messages[0].content;
    ok(prompt.includes("Sunset Cruise")&&prompt.includes(eventName)&&!prompt.includes("Tampa Theatre"),"the model sees the event and only relevant candidates");
    if(preference)ok(prompt.includes(preference),"organizer preferences are available to the advisor");
    return {ok:true,json:async()=>({content:[{type:"text",text:JSON.stringify({pickIds,title:"On the water",why:{vx_11P1:"Free seats available"},note:"Pair with a theatre!"})}]})};
  }});
  const chosen=await ask(["ChIJstage","vx_11P1"],"Sunset cruise");
  eq(chosen.pickIds,["vx_11P1"],"model cannot revive a filtered id");
  eq(chosen.why.vx_11P1,"Boat outing · 90 min · Tampa","reason uses the row instead of invented claims");
  eq((await ask([])).pickIds,[],"an explicit no-match is never backfilled");
  eq((await aiGroupSetup({...options,preference:"Quiet sunset cruise",env:{}})).pickIds,[],"no guessing on free text when AI is unavailable");
  const close=voteFit(data.seed,{preference:"Within 3 miles",excludeIds:["skip"]});
  ok(close.accepts(theatre)&&!close.accepts({...theatre,lat:28.3})&&!close.accepts(ride)&&!close.accepts({...theatre,id:"skip"}),"distance needs real coordinates and dismissed choices stay out");
  ok(!cleanVotePreference("quiet user@example.com 813-555-1212").includes("@")&&cleanVotePreference("x".repeat(160)).length===140,"bound and scrub organizer text");
}

// ── 4. The service: AI setup rides on real suggestions; title is stored. ─────
{
  const limits = [];
  const repository = { rateLimit: async (key) => { limits.push(key); if (key === groupRateKey("ai_setup", "u1")) throw new Error("limited"); } };
  const placeData = { suggest: async () => ({ seed, places: pool.slice(0, 2), experiences: [] }) };
  let advisorEnv = null;
  const service = createGroupPlanService({ repository, placeData, env: { ANTHROPIC_API_KEY: "x" }, setupAdvisor: async ({ env }) => { advisorEnv = env; return { pickIds: [], title: "t", source: "fallback" }; } });
  const out = await service.aiSetup("ChIJseed", { eventDay: "2026-12-12", eventName: "Parade\u0000" }, { id: "u1" });
  eq([out.seed.id, out.places.length, out.setup.title], ["ChIJseed", 2, "t"], "AI setup returns the real suggestions with the setup");
  eq(advisorEnv, {}, "past the per-user AI limit the advisor gets no key, so it answers without AI");
  await assert.rejects(() => service.aiSetup("ChIJseed", {}, null), /Sign in/); n++;
}
{
  const NOW = "2026-12-11T15:00:00.000Z";
  const base = { ownerId: "00000000-0000-4000-8000-000000000001", organizerName: "Gabe", originalPlaceId: "p1", places: [{ id: "p1", name: "Ulele" }],
    shareMode: "group", openGroup: true, invitees: [], times: [{ startsAt: "2026-12-19T00:00:00.000Z", endsAt: null }], deadline: "2026-12-18T00:00:00.000Z", timeZone: "America/New_York" };
  const plan = createGroupPlan({ ...base, title: "  Friday   dinner  " }, { now: NOW, id: "00000000-0000-4000-8000-0000000000aa", slotIds: [], timeIds: ["00000000-0000-4000-8000-0000000000bb"] });
  eq(plan.title, "Friday dinner", "the vote title is stored cleaned");
  eq(groupPlanView(plan, { now: NOW }).title, "Friday dinner", "friends see the title on the vote");
  eq(organizerPlanView(plan, { now: NOW }).title, "Friday dinner", "the organizer sees it too");
  const untitled = createGroupPlan(base, { now: NOW, id: "00000000-0000-4000-8000-0000000000ab", slotIds: [], timeIds: ["00000000-0000-4000-8000-0000000000bc"] });
  ok(!("title" in untitled) && !("title" in groupPlanView(untitled, { now: NOW })), "no title, no field");
  assert.throws(() => createGroupPlan({ ...base, title: "x".repeat(61) }, { now: NOW, id: "00000000-0000-4000-8000-0000000000ac", slotIds: [], timeIds: ["00000000-0000-4000-8000-0000000000bd"] }), /Vote title/); n++;
  ok(typeof participantPlanView === "function", "participant view exists");
}
eq(groupShareMessage({ organizerName: "gabe", places: [{ name: "Ulele" }, { name: "Columbia" }], url: "https://x.test/v", title: "Friday dinner" }),
  "“Friday dinner”: Gabe started a Wayfind group vote for Ulele and 1 other option. Open the ballot to pick a spot and mark the dates you can make: https://x.test/v", "the title leads the group text");

// ── 5. The deck look reaches choosing and voting. ───────────────────────────
const deck = await loadComponent(path.join(ROOT, "app/group-plans/GroupVoteDeck.js"), ROOT);
ok(/#FF7A1A/.test(deck.GROUP_DECK_CSS) && /data-slot="front"/.test(deck.GROUP_DECK_CSS) && /prefers-reduced-motion/.test(deck.GROUP_DECK_CSS), "the vote uses the share menu's orange deck, with reduced motion honored");
ok(/GROUP_DECK_CSS/.test(src("app/group-plans/GroupFrame.js")), "every Group Vote page loads the deck look");
ok(/<LineupDeck items=\{orderedPicks\}/.test(client), "choosing shows the picks as a stacked deck");
const ballot = src("app/group-plans/GroupBallot.js");
ok(/<GroupDeckHero /.test(ballot) && /<LineupDeck items=/.test(ballot), "the card friends vote on opens with the deck hero and the stacked choices");

console.log(`test-group-vote-from-card: OK — ${n} assertions (every card hands Group Vote its place, venue, day and spot; picker finds the tapped place; grounded AI picks, day, time and title with instant fallback; deck look through voting)`);
