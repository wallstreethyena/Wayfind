// The year-round Wayfind chatbot switch.
// Flag off: today's seasonal gate. Flag on and before 2026-12-26: still seasonal,
// label "Chat with Santa". Flag on from 2026-12-26: text-only label "Chat with Wayfind",
// no season shutdown, dock paths only. Old API handlers stay the same functions.
// Old hide keys still hide. No network.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  chatbotBrandFor,
  chatbotMounted,
  chatbotUsesWayfind,
  companionHidden,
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
const wayfindBrand = { avatar: null, label: "Chat with Wayfind" };

ok(JSON.stringify(chatbotBrandFor("2026-12-25")) === JSON.stringify(santaBrand), "Dec 25 2026 is Santa, label Chat with Santa");
ok(JSON.stringify(chatbotBrandFor("2026-12-26")) === JSON.stringify(wayfindBrand), "Dec 26 2026 shows text-only Chat with Wayfind");
ok(JSON.stringify(chatbotBrandFor("2027-10-15")) === JSON.stringify(wayfindBrand), "Oct 15 2027 shows text-only Chat with Wayfind");
ok(chatbotBrandFor("2026-12-24").avatar === "santa" && chatbotBrandFor("2026-12-24").label === CHATBOT_SANTA_LABEL, "the day before Christmas is still Santa");
ok(chatbotBrandFor("").avatar === "santa" && chatbotBrandFor(null).label === "Chat with Santa", "a missing date does not flip the brand early");
ok(CHATBOT_SANTA_LABEL === "Chat with Santa" && CHATBOT_WAYFIND_LABEL === "Chat with Wayfind", "the two labels are exactly those strings");
ok(!DASH.test(CHATBOT_SANTA_LABEL) && !DASH.test(CHATBOT_WAYFIND_LABEL), "neither label contains a dash");
ok(chatbotUsesWayfind(false, "2026-12-26") === false && chatbotUsesWayfind(true, "2026-12-25") === false && chatbotUsesWayfind(true, "2026-12-26") === true, "year-round Wayfind chat needs the flag and a date on or after Dec 26");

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
const wayfindHtml = renderToStaticMarkup(createElement(mod.DockView, { action, brand: chatbotBrandFor("2026-12-26") }));
const wayfindButton = JSDOM.fragment(wayfindHtml).querySelector(".wf-sd-chat");
ok(santaHtml.includes("Chat with Santa") && !santaHtml.includes("Chat with Wayfind") && santaHtml.includes('class="wf-sd-av"'), "with no brand the bar still says Chat with Santa and keeps the Santa art");
ok(wayfindButton?.textContent === "Chat with Wayfind" && !wayfindHtml.includes("Chat with Santa"), "from Dec 26 the bar says Chat with Wayfind");
ok(wayfindButton?.getAttribute("aria-haspopup") === "dialog" && wayfindButton.querySelector(".wf-cp")?.getAttribute("aria-hidden") === "true" && !wayfindButton.querySelector("img, svg"), "the Wayfind button opens a dialog: the drawn phone (hidden from screen readers) and the label, no image files");
ok(!wayfindHtml.includes("/brand/wayfind-pin.svg") && !wayfindHtml.includes('class="wf-sd-av"'), "no map pin or empty avatar tile in the Wayfind dock");

// 2026-12-29: after Christmas Day Santa hosts only the Christmas pages, by date, flag or no flag. The chat phone
// replaces the bottom bar on wide screens and never moves layout.
{
  const cc = await import("../app/components/companionCharacter.js");
  ok(cc.wayfindHostsChat("/", "2026-12-26") && cc.wayfindHostsChat("/new-years-in-florida", "2026-12-31") && cc.wayfindHostsChat("/", "2027-01-01") && cc.wayfindHostsChat("/", "2027-07-01", true), "Wayfind hosts the chat from Dec 26, and all year with the flag on");
  // 2026-12-29 review: a date with no end quietly retired Boo in October 2027 and Santa in November 2027.
  ok(["/", "/p/x", "/guides/tampa", "/halloween-in-florida"].every((p) => ["2027-10-15", "2027-11-20", "2027-12-25", "2027-07-01"].every((d) => !cc.wayfindHostsChat(p, d, false))) && cc.pickCharacter("/", "2027-10-15") === "boo" && cc.pickCharacter("/", "2027-11-20") === "santa" && cc.wayfindHostsChat("/", "2027-12-26", false), "flag off: Boo keeps October, Santa keeps November to Christmas Day, then Wayfind again");
  ok(!cc.wayfindHostsChat("/", "2026-12-25") && !cc.wayfindHostsChat("/christmas-in-florida", "2026-12-29") && !cc.wayfindHostsChat("/christmas-in-florida/tampa", "2026-12-29"), "Santa keeps Christmas Day and the Christmas pages");
  // 2026-12-29 review: the bar's label came from the date alone, so with the year-round flag on a Christmas page would
  // say "Chat with Wayfind" and open Santa. Label and voice must be one answer for every page and date.
  ok(["2026-12-29", "2027-01-01", "2027-11-20"].every((d) => !cc.wayfindHostsChat("/christmas-in-florida", d)) && ["2027-01-02", "2027-07-01"].every((d) => cc.wayfindHostsChat("/christmas-in-florida", d, true)), "Santa keeps the Christmas pages through his season, flag or no flag; out of season Wayfind answers there too");
  const booRaw = readFileSync(path.join(root, "app/components/BooCompanion.js"), "utf8");
  const sets = [...booRaw.matchAll(/setYearRoundChat\(([^;]*)\);/g)].map((m) => m[1]);
  ok(sets.length === 2 && sets.every((x) => /^wayfindHostsChat\((?:pathname, today, flagOn|pathRef\.current, today, chatbotYearRoundOn\(\))\)$/.test(x)), "the label flag is only ever set from wayfindHostsChat (" + sets.join(" | ") + ")");
  ok(!/chatbotBrandFor|chatbotYearRoundOn/.test(readFileSync(path.join(root, "app/components/PlannerSantaOffer.js"), "utf8")), "Santa's own offer, drawn only when Santa hosts, always carries Santa's name");
  ok(mod.santaAction("/", "", "2026-12-24").href === "/christmas-in-florida" && mod.santaAction("/", "", "2026-12-29").href === "/new-years-in-florida" && mod.santaAction("/", "", "2027-01-05", true).href === "/this-weekend", "the home button moves on from Christmas: New Year's, then this weekend");
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const boo = strip(readFileSync(path.join(root, "app/components/BooCompanion.js"), "utf8"));
  const sheet = strip(readFileSync(path.join(root, "app/components/WayfindPlannerSheet.js"), "utf8"));
  ok(/if \(newYears\) \{[\s\S]{0,260}?return;\s*\}\s*if \(wayfindHostsChat\(pathRef\.current, siteTodayStr\(\), chatbotYearRoundOn\(\)\)\) \{[\s\S]{0,300}voice: "wayfind"/.test(boo) && boo.indexOf('voice: "wayfind"') < boo.indexOf('voice: "santa"'), "a button that says Wayfind opens Wayfind's chat, never Santa's");
  ok(/santaOffPath\(pathname\) \|\| wayfindHostsChat\(pathname, today, chatbotYearRoundOn\(\)\)\) return "wayfind"/.test(sheet), "the chat's own default host follows the same date");
  const phone = await loadComponent(path.join(root, "app/components/ChatPhone.js"), root);
  const frames = [...phone.CHAT_PHONE_CSS.matchAll(/@keyframes [a-z-]+\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => m[1]);
  ok(frames.length === 4 && frames.every((f) => !/top:|left:|width:|height:|margin|filter|box-shadow/.test(f)), "the phone animates only transform and opacity");
  ok(!/url\(|@import/.test(phone.CHAT_PHONE_CSS) && phone.CHAT_PHONE_CSS.length < 8000, "the phone needs no file and stays small (" + phone.CHAT_PHONE_CSS.length + " bytes)");
  // Width read from the CSS that ships, not retyped (review 2026-12-29: 126 was typed, the CSS said 132).
  const sideW = Number(/\.is-side\{[^}]*;width:(\d+)px/.exec(phone.CHAT_PHONE_CSS)?.[1]);
  ok(sideW > 0 && (phone.CHAT_SIDE_MIN - 15 - 1120) / 2 >= sideW + 8, "the side phone (" + sideW + "px) only shows where a 1120px page, scrollbar included, leaves it an empty margin");
  const dockSrc = strip(readFileSync(path.join(root, "app/components/SantaDock.js"), "utf8"));
  ok(mod.WIDE_SHELLS === ".wf-scrollarea,.wf-event-wrap" && /matches && !document\.querySelector\(WIDE_SHELLS\)/.test(dockSrc) && /const side = useSideRoom\(wayfindHost, path\)/.test(dockSrc) && /brand=\{brand\} side=\{side\}/.test(dockSrc), "the app shell and the guides are wider than 1120px: they get the corner pill, never the side phone");
  const pillH = Number(/\.is-phone \.wf-sd-in\{[^}]*height:(\d+)px/.exec(phone.CHAT_PHONE_CSS)?.[1]);
  ok(pillH + 10 <= mod.DOCK_H_WIDE, "the corner pill fits in the room the page reserves (" + (pillH + 10) + " of " + mod.DOCK_H_WIDE + "px)");
  const sideHtml = renderToStaticMarkup(createElement(mod.DockView, { action, brand: wayfindBrand, side: true, reduced: true }));
  ok(/class="wf-sd is-phone is-side"/.test(sideHtml) && /class="wf-cp is-still"/.test(sideHtml), "wide screens get the phone beside the page; reduced motion gets a still one");
  ok(/if \(!side\) root\.classList\.add\("wf-santa-docked"\)/.test(readFileSync(path.join(root, "app/components/SantaDock.js"), "utf8")), "beside the page it reserves no blank strip at the bottom");
}

if (fails) { console.error("test-wayfind-chatbot: " + fails + " failure(s)"); process.exit(1); }
console.log("test-wayfind-chatbot: OK");
