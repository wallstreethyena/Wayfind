// The year-round Wayfind chatbot switch.
// Flag off: today's seasonal gate. Flag on and before 2026-12-26: still seasonal,
// label "Chat with Santa". Flag on from 2026-12-26: pin, label "Chat with Wayfind",
// no season shutdown, dock paths only. Old API handlers stay the same functions.
// Old hide keys still hide. No network.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  chatbotBrandFor,
  chatbotMounted,
  chatbotUsesPin,
  companionHidden,
  CHATBOT_PIN_SRC,
  CHATBOT_SANTA_LABEL,
  CHATBOT_WAYFIND_LABEL,
  SANTA_HIDE_KEY,
  BOO_HIDE_KEY,
  WAYFIND_CHAT_HIDE_KEY,
  santaDockOnPath,
} from "../app/components/companionCharacter.js";
import { readChatbotYearRoundEnabled, CHATBOT_YEAR_ROUND_FLAG } from "../lib/chatbotFlags.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
const ok = (c, m) => { if (!c) { console.error("  FAIL: " + m); fails++; } };
const DASH = /[-‐-―−]/;

const santaBrand = { avatar: "santa", label: "Chat with Santa" };
const wayfindBrand = { avatar: "pin", label: "Chat with Wayfind" };

ok(JSON.stringify(chatbotBrandFor("2026-12-25")) === JSON.stringify(santaBrand), "Dec 25 2026 is Santa, label Chat with Santa");
ok(JSON.stringify(chatbotBrandFor("2026-12-26")) === JSON.stringify(wayfindBrand), "Dec 26 2026 is the pin, label Chat with Wayfind");
ok(JSON.stringify(chatbotBrandFor("2027-10-15")) === JSON.stringify(wayfindBrand), "Oct 15 2027 is the pin, label Chat with Wayfind");
ok(chatbotBrandFor("2026-12-24").avatar === "santa" && chatbotBrandFor("2026-12-24").label === CHATBOT_SANTA_LABEL, "the day before Christmas is still Santa");
ok(chatbotBrandFor("").avatar === "santa" && chatbotBrandFor(null).label === "Chat with Santa", "a missing date does not flip the brand early");
ok(CHATBOT_SANTA_LABEL === "Chat with Santa" && CHATBOT_WAYFIND_LABEL === "Chat with Wayfind", "the two labels are exactly those strings");
ok(!DASH.test(CHATBOT_SANTA_LABEL) && !DASH.test(CHATBOT_WAYFIND_LABEL), "neither label contains a dash");
ok(chatbotUsesPin(false, "2026-12-26") === false && chatbotUsesPin(true, "2026-12-25") === false && chatbotUsesPin(true, "2026-12-26") === true, "the pin needs the flag and a date on or after Dec 26");

const home = { path: "/", character: "santa" };
ok(chatbotMounted({ flagOn: false, siteDate: "2026-12-25", ...home, hidden: false, reserved: false }) === true, "flag off, Dec 25, home: Santa season still shows the dock");
ok(chatbotMounted({ flagOn: false, siteDate: "2026-06-15", path: "/", character: "boo", hidden: false, reserved: false }) === false, "flag off, June: the seasonal gate still hides the chatbot");
ok(chatbotMounted({ flagOn: true, siteDate: "2026-06-15", path: "/", character: "boo", hidden: false, reserved: false }) === false, "flag on before Dec 26 does not drop the season gate");
ok(chatbotMounted({ flagOn: false, siteDate: "2026-10-15", path: "/restaurants/parrish", character: "boo", hidden: false, reserved: false }) === true, "flag off, October: Boo still shows off the dock paths");
ok(chatbotMounted({ flagOn: true, siteDate: "2026-12-26", path: "/", character: "santa", hidden: false, reserved: false }) === true, "flag on, Dec 26, home: the dock stays up");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/", character: "boo", hidden: false, reserved: false }) === true, "flag on, March 2027: year round, no season shutdown");
ok(chatbotMounted({ flagOn: false, siteDate: "2027-03-15", path: "/", character: "boo", hidden: false, reserved: false }) === false, "flag off, March 2027: still hidden");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-10-15", path: "/", character: "boo", hidden: false, reserved: false }) === true, "flag on, Oct 15 2027: October no longer shuts the dock");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-10-15", path: "/restaurants/parrish", character: "boo", hidden: false, reserved: false }) === false, "flag on after the switch: a non dock path stays off");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/guides/hanukkah-lights", character: "boo", hidden: false, reserved: false }) === false, "Hanukkah paths stay off year round");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/", character: "boo", hidden: true, reserved: false }) === false, "a manual dismiss hides the year round dock");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/guides/christmas-lights", character: "boo", hidden: false, reserved: false }) === true, "a Christmas guide stays a dock path year round");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/christmas-in-florida/tampa", character: "santa", hidden: false, reserved: false }) === true, "Christmas area pages stay on");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/new-years-in-florida/tampa-bay", character: "boo", hidden: false, reserved: false }) === true, "New Year area pages stay on");
ok(chatbotMounted({ flagOn: true, siteDate: "2027-03-15", path: "/", character: "boo", hidden: false, reserved: true }) === false, "a reserved path stays off");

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

ok(readChatbotYearRoundEnabled({}) === false, "no PostHog: the flag stays off");
ok(readChatbotYearRoundEnabled({ posthog: { isFeatureEnabled: () => true } }) === true, "PostHog true turns the flag on");
ok(readChatbotYearRoundEnabled({ posthog: { isFeatureEnabled: () => false } }) === false, "PostHog false stays off");
ok(readChatbotYearRoundEnabled({ posthog: { isFeatureEnabled: () => "holiday" } }) === false, "a non boolean flag stays off");
ok(readChatbotYearRoundEnabled({ search: "?" + CHATBOT_YEAR_ROUND_FLAG + "=1", hostname: "localhost" }) === true, "localhost may force the flag with the query");
ok(readChatbotYearRoundEnabled({ search: "?" + CHATBOT_YEAR_ROUND_FLAG + "=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query");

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
const pinHtml = renderToStaticMarkup(createElement(mod.DockView, { action, brand: chatbotBrandFor("2026-12-26") }));
ok(santaHtml.includes("Chat with Santa") && !santaHtml.includes("Chat with Wayfind") && !santaHtml.includes(CHATBOT_PIN_SRC), "with no brand the bar still says Chat with Santa and keeps the Santa art");
ok(pinHtml.includes("Chat with Wayfind") && pinHtml.includes(CHATBOT_PIN_SRC) && !pinHtml.includes("Chat with Santa"), "from Dec 26 the bar says Chat with Wayfind and shows the pin");
ok(pinHtml.includes('alt=""') || pinHtml.includes("alt=\"\""), "the pin image is decorative; the button text is the accessible name");
ok(CHATBOT_PIN_SRC === "/brand/wayfind-pin.svg", "the pin is the existing transparent GoWayfind pin");

if (fails) { console.error("test-wayfind-chatbot: " + fails + " failure(s)"); process.exit(1); }
console.log("test-wayfind-chatbot: OK");
