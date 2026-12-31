// Whose chat it is, and where it lives.
// Owner 2026-12-30: "permanent Wayfind chat embedded in 'Search a place or city,' not a separate Santa button";
// 2026-12-31: "not bet santa anymore christmas is fucking over". From 2026-12-26 Wayfind hosts on every page by DATE
// (the switch used to wait on a PostHog flag nobody created, so Santa stayed up). No floating bar, no floating offer:
// the chat opens from the search box on the app home and from the top row on other pages.
// Old API handlers stay the same functions. No network.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  chatbotMounted,
  companionHidden,
  CHATBOT_SANTA_LABEL,
  CHATBOT_WAYFIND_LABEL,
  SANTA_HIDE_KEY,
  BOO_HIDE_KEY,
  WAYFIND_CHAT_HIDE_KEY,
  santaDockOnPath,
  wayfindHostsChat,
  WAYFIND_CHAT_BRAND,
} from "../app/components/companionCharacter.js";
import { looksLikeChatQuestion, namesASuggestion, openAskChat, ASK_LABEL } from "../lib/askChat.js";
import { resolvePlannerOpen } from "../lib/plannerArrival.js";
import { plannerPersona } from "../lib/plannerPersona.js";
import { quickNavAsk } from "../lib/siteQuickNav.js";
import { looksLikeOutingRequest } from "../lib/searchPlannerHandoff.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
const ok = (c, m) => { if (!c) { console.error("  FAIL: " + m); fails++; } };
const DASH = /[-‐-―−]/;


ok(CHATBOT_SANTA_LABEL === "Chat with Santa" && CHATBOT_WAYFIND_LABEL === "Chat with Wayfind", "the two labels are exactly those strings");
ok(!DASH.test(CHATBOT_SANTA_LABEL) && !DASH.test(CHATBOT_WAYFIND_LABEL), "neither label contains a dash");
ok(!wayfindHostsChat("2026-12-25") && ["2026-12-26", "2026-12-31", "2027-01-01", "2027-07-04", "2027-10-15", "2027-12-24"].every(wayfindHostsChat), "Wayfind hosts from Dec 26 2026, every day after, by date alone");
ok(!wayfindHostsChat("") && !wayfindHostsChat(null) && !wayfindHostsChat("12-31"), "a missing or partial date never flips the host");

// The floating characters: before the switch as they were; after it, none, on any page, whatever is passed.
ok(chatbotMounted({ siteDate: "2026-12-25", path: "/", character: "santa", hidden: false, reserved: false }) === true, "control: Christmas Day still had Santa's bar");
ok(chatbotMounted({ siteDate: "2026-10-15", path: "/restaurants/parrish", character: "boo", hidden: false, reserved: false }) === true, "control: October 2026 still had Boo");
ok(chatbotMounted({ siteDate: "2026-06-15", path: "/", character: "boo", hidden: false, reserved: false }) === false, "control: June 2026 had no character");
ok(chatbotMounted({ siteDate: "2026-12-12", path: "/", character: "santa", hidden: true, reserved: false }) === false && chatbotMounted({ siteDate: "2026-12-12", path: "/", character: "santa", hidden: false, reserved: true }) === false, "a manual hide or a reserved path wins");
for (const siteDate of ["2026-12-26", "2026-12-31", "2027-01-01", "2027-10-31", "2027-12-20"]) {
  for (const p of ["/", "/christmas-in-florida", "/new-years-in-florida", "/guides/christmas-lights", "/restaurants/parrish"]) {
    for (const character of ["santa", "boo"]) ok(chatbotMounted({ siteDate, path: p, character, hidden: false, reserved: false }) === false, "no floating " + character + " on " + p + " on " + siteDate);
  }
}

// Dock paths the year-round bar uses. Date independent.
for (const p of ["/", "/christmas-in-florida", "/christmas-in-florida/tampa", "/new-years-in-florida", "/new-years-in-florida/orlando", "/guides/christmas-lights", "/guides/florida-christmas-markets-and-towns-2026"]) {
  ok(santaDockOnPath(p), "year round dock path: " + p);
}
for (const p of ["/restaurants/parrish", "/things-to-do/tampa", "/guides/tampa-rainy-day", "/guides/hanukkah-lights", "/p/venue", "/partners", "/trips/live/example"]) {
  ok(!santaDockOnPath(p), "not a year round dock path: " + p);
}

const mem = (seed) => ({ getItem: (k) => (Object.prototype.hasOwnProperty.call(seed, k) ? seed[k] : null) });
ok(companionHidden(mem({ [SANTA_HIDE_KEY]: "1" }), "santa") === true, "wf_santa_hidden still hides the holiday companion");
ok(companionHidden(mem({ [SANTA_HIDE_KEY]: "1" }), "boo") === false, "wf_santa_hidden does not by itself hide October");
ok(companionHidden(mem({ [BOO_HIDE_KEY]: "1" }), "boo") === true, "wf_boo_hidden still hides October");
ok(companionHidden(mem({ [BOO_HIDE_KEY]: "1" }), "santa") === false, "wf_boo_hidden does not by itself hide the holiday companion");
ok(companionHidden(mem({ [WAYFIND_CHAT_HIDE_KEY]: "1" }), "santa") === true && companionHidden(mem({ [WAYFIND_CHAT_HIDE_KEY]: "1" }), "boo") === true, "wf_wayfind_chat_hidden hides either season");
ok(companionHidden(mem({}), "santa") === false && companionHidden(mem({}), "boo") === false, "no key means still shown");

const santaChat = await import("../app/api/santa-chat/route.js");
const wayfindChat = await import("../app/api/wayfind-chat/route.js");
const santaFind = await import("../app/api/santa/route.js");
const wayfindFind = await import("../app/api/wayfind/route.js");
const boHaunt = await import("../app/api/bo-haunt/route.js");
const wayfindHaunt = await import("../app/api/wayfind-haunt/route.js");
ok(santaChat.POST === wayfindChat.POST, "/api/wayfind-chat POST is the same function as /api/santa-chat");
ok(santaFind.POST === wayfindFind.POST, "/api/wayfind POST is the same function as /api/santa");
ok(boHaunt.POST === wayfindHaunt.POST, "/api/wayfind-haunt POST is the same function as /api/bo-haunt");

const mw = readFileSync(path.join(root, "middleware.js"), "utf8");
for (const route of ["/api/wayfind-chat", "/api/wayfind", "/api/wayfind-haunt", "/api/santa-chat", "/api/bo-haunt"]) {
  ok(mw.includes('"' + route + '"'), "middleware still guards " + route);
}

const mod = await loadComponent(path.join(root, "app/components/SantaDock.js"), root);
const action = mod.santaAction("/");
const santaHtml = renderToStaticMarkup(createElement(mod.DockView, { action, brand: null }));
const wayfindHtml = renderToStaticMarkup(createElement(mod.DockView, { action, brand: WAYFIND_CHAT_BRAND }));
const wayfindButton = JSDOM.fragment(wayfindHtml).querySelector(".wf-sd-chat");
ok(santaHtml.includes("Chat with Santa") && !santaHtml.includes("Chat with Wayfind") && santaHtml.includes('class="wf-sd-av"'), "with no brand the bar still says Chat with Santa and keeps the Santa art");
ok(wayfindButton?.textContent === "Chat with Wayfind" && !wayfindHtml.includes("Chat with Santa"), "from Dec 26 the bar says Chat with Wayfind");
ok(wayfindButton?.getAttribute("aria-haspopup") === "dialog" && wayfindButton.childElementCount === 0, "the Wayfind button opens a dialog and contains only the label");
ok(!wayfindHtml.includes("/brand/wayfind-pin.svg") && !wayfindHtml.includes('class="wf-sd-av"'), "no map pin or empty avatar tile in the Wayfind dock");

// ── The loader, EXECUTED on Dec 31: nothing mounts, and the old buttons open Wayfind's chat ─────────────────────
{
  const { flushSync } = await import("react-dom");
  const { createRoot } = await import("react-dom/client");
  const abs = path.join(root, "app/components/BooCompanionLoader.js");
  const run = async (day, url, action) => {
    globalThis.__wfBoo = 0;
    const src = readFileSync(abs, "utf8")
      .replace('import dynamic from "next/dynamic";', 'const dynamic = () => function Stub() { globalThis.__wfBoo += 1; return null; };')
      .replace('import { usePathname } from "next/navigation.js";', 'const usePathname = () => window.location.pathname;')
      .replace('import { siteTodayStr } from "../../lib/siteTime.js";', 'const siteTodayStr = () => "' + day + '";')
      .replace('import("./BooCompanion").then(', "Promise.resolve().then(");
    const { default: Loader } = await loadComponent(abs, root, { sourceOverrides: new Map([[abs, src]]) });
    const dom = new JSDOM("<!doctype html><body><div id=r></div></body>", { url, pretendToBeVisual: true });
    const keep = { window: globalThis.window, document: globalThis.document, CustomEvent: globalThis.CustomEvent };
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, CustomEvent: dom.window.CustomEvent });
    dom.window.requestIdleCallback = (cb) => { cb({}); return 1; };
    dom.window.cancelIdleCallback = () => {};
    const opened = [];
    dom.window.addEventListener("wf:planner-open", (e) => opened.push(e.detail));
    const r = createRoot(dom.window.document.getElementById("r"));
    try {
      flushSync(() => r.render(createElement(Loader)));
      flushSync(() => action(dom.window));
      await new Promise((res) => setTimeout(res, 160));
      flushSync(() => {});
      return { mounted: globalThis.__wfBoo > 0, opened };
    } finally { flushSync(() => r.unmount()); Object.assign(globalThis, keep); dom.window.close(); }
  };
  const tap = (w) => w.dispatchEvent(new w.Event("pointerdown"));
  const ask = (type, detail) => (w) => w.dispatchEvent(new w.CustomEvent(type, { detail }));
  const H = "https://www.gowayfind.com";
  ok((await run("2026-12-24", H + "/", tap)).mounted === true, "control: on Dec 24 a tap mounts Santa's bar on the home page");
  ok((await run("2026-12-31", H + "/", tap)).mounted === false, "Dec 31: no bar on the home page");
  ok((await run("2026-12-31", H + "/christmas-in-florida", tap)).mounted === false, "Dec 31: no bar on the Christmas page");
  for (const type of ["wf:boo-open", "wf:santa-open"]) {
    const r = await run("2026-12-31", H + "/christmas-in-florida", ask(type, { prompt: "lights near Tampa" }));
    ok(!r.mounted && r.opened.length === 1 && r.opened[0].voice === "wayfind" && r.opened[0].prompt === "lights near Tampa", type + " opens Wayfind's chat with the words, and downloads no character");
  }
}

// ── What goes to the chat and what stays a search ────────────────────────────────────────────────────────────────
for (const q of ["where should we eat tonight?", "what is there to do in Sarasota this weekend", "find me a quiet dinner spot", "I want live music near the beach", "things for kids today?", "plan a day in St Pete", "Is there a good beach near Venice", "we’re looking for brunch", "any good tacos around here?", "what's open late tonight", "what to do in tampa this weekend", "do you know a quiet beach?", "somewhere fun for my kids?"]) ok(looksLikeChatQuestion(q), "chat: " + q);
for (const q of ["", "Sarasota", "St. Petersburg, FL", "4545 Fruitville Rd Sarasota", "What the Pho", "How Sweet It Is Bakery", "Where the Wild Things Grow Nursery", "Best Buy", "The Can Do Cafe Venice", "Tampa?", "Busch Gardens Tampa Bay", "I Love Pho", "pizza near me", "best brunch in Tampa", "Build A Bear Workshop Orlando", "Can You Escape Orlando", "Do It Center Hardware Sarasota", "Do It Yourself Pest Control", "Where's the Beef Tampa", "What's The Scoop Ice Cream", "Who's On First Sports Bar", "I Love Pho Noodle House", "We Love Tacos Tampa", "Give Me a Break Cafe", "Find My Way Home Rescue", "Book A Boat Fort Myers", "Any Fun Rentals Clearwater", "Bern's Steak House Tampa?", "Mio's Grill and Cafe?", "First Watch The Daytime Cafe Sarasota?", "what to do in greenville this weekend?", null]) ok(!looksLikeChatQuestion(q), "search: " + q);
const shown = [{ kind: "place", text: "Is It Good Today Diner" }, { kind: "city", text: "Is It Good" }];
ok(looksLikeChatQuestion("is it good today diner") && namesASuggestion("is it good today diner", shown) && !namesASuggestion("is it going to rain today", shown) && !namesASuggestion("where should we eat tonight", []) && !namesASuggestion("is it", shown), "a name autocomplete already found is a search, however much it reads like a question");
ok(!looksLikeOutingRequest("where should we eat"), "control: the old outing reader alone missed a plain question");

{
  const keep = { window: globalThis.window, CustomEvent: globalThis.CustomEvent };
  const dom = new JSDOM("", { url: "https://www.gowayfind.com/" });
  Object.assign(globalThis, { window: dom.window, CustomEvent: dom.window.CustomEvent });
  const got = [];
  dom.window.addEventListener("wf:planner-open", (e) => got.push(e.detail));
  openAskChat({ surface: "ask_search_box", text: "  where should we eat tonight? ", city: "Sarasota" });
  openAskChat({ surface: "ask_search_box", text: "saras", city: "Sarasota" });
  openAskChat({ surface: "ask_top_row", pathname: "/this-weekend" });
  Object.assign(globalThis, keep);
  ok(got[0].prompt === "where should we eat tonight?" && !("draft" in got[0]) && got[0].city === "Sarasota" && got[0].voice === "wayfind", "a typed question is sent as written, with the city on screen");
  ok(got[1].draft === "saras" && !("prompt" in got[1]), "half a word waits in the box and never becomes an AI request");
  ok(!("prompt" in got[2]) && !("draft" in got[2]) && !("city" in got[2]) && got[2].hello === true, "an empty open asks nothing on the visitor's behalf");
  const open = (detail) => resolvePlannerOpen({ voice: "wayfind", inMemoryMessages: [], storedThread: null, authUserId: null, arrival: null, detail, now: Date.now() });
  ok(open(got[0]).mode === "prompt" && open(got[1]).mode === "greet" && open(got[1]).submitPrompt === "", "the sheet submits only the question");
}
const hello = plannerPersona("wayfind").hello;
ok(hello("Sarasota").includes("Sarasota") && !/undefined|null/.test(hello("")) && !DASH.test(hello("Sarasota") + hello("")) && !/santa|christmas/i.test(hello("Sarasota")), "the hello names the city when known, with no dash and no Santa");
ok(ASK_LABEL === "Ask Wayfind" && !DASH.test(ASK_LABEL), "one label for the button everywhere");

// ── Where the buttons are ────────────────────────────────────────────────────────────────────────────────────────
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const home = strip(readFileSync(path.join(root, "app/home.js"), "utf8"));
const row = home.slice(home.indexOf('className={"wf-search-row'), home.indexOf('className="wf-search-submit"'));
ok(/screen !== "map" && !greenvilleHome && \(\s*<button type="button" className="wf-search-ask"[^>]*data-wf-ask="search"[^>]*aria-haspopup="dialog"/.test(row) && /onClick=\{\(e\) => \{ e\.currentTarget\.focus\(\{ preventScroll: true \}\); askFromSearch\(\); \}\}/.test(row), "the app home's search box holds the Ask Wayfind button");
ok(/async function submitSearch\(qOverride, opts\) \{\s*if \(typeof qOverride !== "string" && screen !== "map" && !greenvilleHome && looksLikeChatQuestion\(query\) && !namesASuggestion\(query, suggestions\)\) \{ askFromSearch\(\); return; \}/.test(home), "Enter and the arrow hand a typed question to the chat; a call with its own words still searches");
const css = readFileSync(path.join(root, "app/components/css.js"), "utf8");
const askRules = css.match(/\.wf-search-ask[^{}]*\{[^}]*\}/g) || [];
ok(askRules.length >= 6 && askRules.every((r) => !/position:\s*(?:fixed|sticky|absolute)/.test(r)) && /order:9;flex:0 0 100%;min-width:0;height:44px/.test(askRules.join("")), "the button is in the page flow (it cannot cover a card) and 44px tall on phones");
for (const p of ["/this-weekend", "/new-years-in-florida", "/christmas-in-florida", "/florida-events/x", "/start", "/"]) ok(quickNavAsk(p), "top row: Ask Wayfind on " + p);
for (const p of ["/partners", "/partners/pricing", "/group-plans/abc", "/trips/live/x", "/share/x", ""]) ok(!quickNavAsk(p), "top row: no chat on " + JSON.stringify(p));
ok(quickNavAsk("/partnership") === true, "control: only whole path segments are matched");

const loader = strip(readFileSync(path.join(root, "app/components/WayfindPlannerLoader.js"), "utf8"));
ok(/if \(sheetMounted \|\| wayfindHostsChat\(siteTodayStr\(\)\) \|\|/.test(loader), "no timed planner offer floats over the cards once Wayfind hosts");
const sheet = strip(readFileSync(path.join(root, "app/components/WayfindPlannerSheet.js"), "utf8"));
ok(/const nextVoice = wayfindHostsChat\(siteTodayStr\(\)\) \? "wayfind" : detail\.voice/.test(sheet), "no caller can bring Santa back into the chat window");
// 2026-12-31 review: the box kept the question, so tapping Ask Wayfind to go back to the answer sent (and paid for) it again.
ok(/function askFromSearch\([^)]*\) \{[\s\S]{0,260}openAskChat\(\{[^}]*text: query[^}]*\}\);[\s\S]{0,260}setQuery\(""\);/.test(home), "the box is emptied once its words went to the chat");
ok(/const hello = sayHello \? sayHello\(arrival\.cityStated \? resolvedCity : ""\) : "";/.test(sheet), "the hello never calls a saved trip's town the place they are in");
ok(/inMemoryMessages: reset \|\| \(hello && !heard\) \? \[\]/.test(sheet), "a thread nobody has spoken in is greeted afresh, so an old city never sticks");
ok(/setDraft\(decision\.submitPrompt\);\s*window\.setTimeout\(submitOpenedPrompt, 20\);/.test(sheet), "a question stays in the box until it is accepted");
ok(/useDialogFocus\(open && fullHost, dialogRef, handleClose\)/.test(sheet), "the open chat keeps keyboard focus and gives it back");
ok(!/tripStoreMerge|plannerCompanionBridge/.test(readFileSync(path.join(root, "lib/askChat.js"), "utf8")), "the app home does not download the trip stores to draw a button");
ok(!/feature_?[fF]lag|isFeatureEnabled/.test(strip(readFileSync(path.join(root, "app/components/companionCharacter.js"), "utf8"))), "the host never waits on a flag again");

if (fails) { console.error("test-wayfind-chatbot: " + fails + " failure(s)"); process.exit(1); }
console.log("test-wayfind-chatbot: OK");
