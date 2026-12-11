import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { groupPlanHref, placeSharePreview, concreteSharePlaceId, inShareChoice, runShareChoice, isShareCancellation } from "../lib/shareContext.js";
import { shareOut } from "../lib/shareOut.js";
import { loadComponent } from "./lib/jsxLoad.mjs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
class Element {
  constructor(tag, doc) { this.tagName = tag.toUpperCase(); this.doc = doc; this.children = []; this.attrs = {}; this.events = {}; this.style = {}; this._text = ""; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map((n) => n.textContent).join(" "); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  appendChild(n) { n.parentNode = this; this.children.push(n); return n; }
  addEventListener(k, fn) { (this.events[k] ||= []).push(fn); }
  removeEventListener(k, fn) { this.events[k] = (this.events[k] || []).filter((f) => f !== fn); }
  dispatchEvent(e) { for (const fn of this.events[e.type] || []) fn(e); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((n) => n !== this); this.parentNode = null; }
  focus() { this.doc.activeElement = this; }
  querySelectorAll(selector) { return walk(this).filter((n) => selector.includes("input") ? ["BUTTON", "INPUT"].includes(n.tagName) : n.tagName === "BUTTON" || (n.tagName === "A" && n.href)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  click() { this.dispatchEvent({ type: "click", preventDefault() {}, stopPropagation() {} }); }
}
const walk = (n) => n.children.flatMap((c) => [c, ...walk(c)]);
class Document {
  constructor() { this.body = new Element("body", this); this.head = new Element("head", this); this.events = {}; }
  createElement(tag) { return new Element(tag, this); }
  getElementById(id) { return [...walk(this.body), ...walk(this.head)].find((n) => n.id === id) || null; }
  addEventListener(k, fn) { (this.events[k] ||= []).push(fn); }
  removeEventListener(k, fn) { this.events[k] = (this.events[k] || []).filter((f) => f !== fn); }
  key(key, shiftKey = false) { for (const fn of [...(this.events.keydown || [])]) fn({ key, shiftKey, preventDefault() {} }); }
  execCommand() { return false; }
}
const original = Object.fromEntries(["window", "document", "navigator"].map((k) => [k, globalThis[k]]));
const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, writable: true, configurable: true });
const find = (label, root = document.body) => walk(root).find((n) => n.tagName === "BUTTON" && n.textContent.startsWith(label));
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };
// lib/shareFlow.js fetches the intent sheet on the tap (dynamic import), so the
// menu appears a few ticks after openShareFlow returns. Wait for it, bounded,
// and fail loudly if it never shows instead of testing an absent menu.
const menuOpen = async () => {
  for (let i = 0; i < 500 && !document.getElementById("wf-share-intent"); i++) await new Promise((r) => setTimeout(r, 0));
  assert.ok(document.getElementById("wf-share-intent"), "the share intent menu must open after openShareFlow");
};
let assertions = 0;
const check = (fn) => { fn(); assertions++; };
try {
  const { openShareFlow, sharePlaceId } = await loadComponent(path.join(ROOT, "lib/shareFlow.js"), ROOT);
  const doc = new Document(); set("document", doc);
  const nav = []; const location = { origin: "https://www.gowayfind.com" };
  Object.defineProperty(location, "href", { set(value) { nav.push(value); assert.equal(document.getElementById("wf-share-intent"), null, "group navigation must happen after closing the menu"); } });
  set("window", { location });
  let copied = 0, nativeCalls = 0;
  set("navigator", { share: () => { nativeCalls++; return Promise.resolve(); }, clipboard: { writeText: async () => { copied++; } } });
  const payload = { title: "Ulele", text: "Want to try Ulele?", url: "https://www.gowayfind.com/p/ChIJfixture", city: "Tampa" };
  const trigger = doc.createElement("button"); doc.body.appendChild(trigger); trigger.focus();

  check(() => assert.equal(sharePlaceId(payload), "ChIJfixture"));
  for (const url of ["/guides/a-guide", "/florida-events/a-festival", "/places", "/p/", "bad:"]) check(() => assert.equal(sharePlaceId({ url }), ""));
  for (const id of [null, "", " ", "../x", "https://x", "a?b", "a b", "a\\b"]) check(() => assert.equal(concreteSharePlaceId(id), ""));
  check(() => assert.equal(groupPlanHref("ChIJfixture", "Ulele", false), null));
  check(() => assert.equal(groupPlanHref("", "Ulele", true), "/group-plans/new?pick=1"));
  check(() => assert.equal(new URL(groupPlanHref("ChIJfixture", "Ulele", true), location.origin).searchParams.get("place"), "ChIJfixture"));
  const preview = new URL(placeSharePreview("ChIJfixture", "Ulele", "Tampa"), location.origin);
  check(() => assert.equal(preview.pathname, "/api/og/hero"));
  check(() => assert.equal(preview.searchParams.get("id"), "ChIJfixture"));
  check(() => assert.equal(preview.searchParams.has("src"), false));
  check(() => assert.equal(preview.searchParams.has("r"), false));
  check(() => assert.equal(placeSharePreview("", "Ulele"), null));

  for (const disabled of ["0", "true", "2"]) {
    process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = disabled;
    openShareFlow(payload);
    await menuOpen();
    check(() => assert.equal(find("Start a group vote"), undefined, "only the exact configured value 1 enables group planning"));
    doc.key("Escape");
  }
  delete process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED;
  check(() => assert.equal(openShareFlow(payload), "menu"));
  await menuOpen();
  check(() => assert.equal(find("Start a group vote"), undefined));
  check(() => assert.deepEqual(walk(document.getElementById("wf-share-intent")).filter((n) => n.tagName === "BUTTON").map((b) => b.textContent), ["Just share it", "I’m asking someone out Write a little invite they can answer", "Cancel"], "Group Vote off: the classic three-choice menu is unchanged"));
  doc.key("Escape");
  process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED = "1";
  openShareFlow({ ...payload, url: "/guides/uleles-guide" });
  await menuOpen();
  check(() => assert.ok(find("Start a group vote"), "Group Vote shows even without concrete place identity (pick-first flow)"));
  doc.key("Escape");
  openShareFlow(payload);
  await menuOpen();
  const menu = document.getElementById("wf-share-intent");
  const buttons = walk(menu).filter((n) => n.tagName === "BUTTON");
  // The deck (owner, 2026-12-09): the three cards ARE the three choices, then
  // the one big button for whichever card is in front, then Cancel.
  check(() => assert.deepEqual(buttons.map((b) => b.textContent.replace(/[→\uFE0E]/g, "").replace(/\s+/g, " ").trim()), [
    "Group Vote Friends vote on the spot and the day. ONE LINK",
    "Just share it Send it to anyone, in any app. ONE TAP",
    "I’m asking someone out Write a little invite they can answer. YES OR NO",
    "Start a group vote", "Cancel"]));
  const deckCards = walk(menu).filter((n) => n.tagName === "BUTTON" && n.getAttribute("data-deck-card"));
  check(() => assert.deepEqual(deckCards.map((c) => [c.getAttribute("data-deck-card"), c.getAttribute("data-slot"), c.getAttribute("aria-label")]),
    [["group", "front", "Group Vote"], ["share", "right", "Just share it"], ["date", "left", "I’m asking someone out"]], "Group Vote opens in front, each card named for its choice"));
  check(() => assert.equal(document.activeElement, find("Start a group vote"), "the big button has first focus"));
  // Tucked cards (owner 2026-12-09, "more stacked together"): a tap on a card
  // behind brings it forward and does nothing else; the front card acts.
  deckCards[2].dispatchEvent({ type: "click", preventDefault() {}, stopPropagation() {} });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["right", "left", "front"], "tapping a tucked card brings that card to the front"));
  check(() => assert.ok(document.getElementById("wf-share-intent")) || assert.equal(copied + nativeCalls, 0));
  deckCards[0].dispatchEvent({ type: "click", preventDefault() {}, stopPropagation() {} });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["front", "right", "left"], "and tapping another brings that one"));
  const logo = walk(menu).find((n) => n.tagName === "IMG" && /^\/brand\//.test(n.src || ""));
  check(() => assert.equal(logo && logo.src, "/brand/wayfind/derived/wayfind-logo-white-og.png", "the poster shows the canonical Wayfind wordmark file, never a redrawn one"));
  check(() => assert.ok(existsSync(new URL("../public/brand/wayfind/derived/wayfind-logo-white-og.png", import.meta.url)), "that wordmark file exists in the brand vault"));
  // Sliding the deck: the next card comes to the front and the big button follows it.
  const stage = walk(menu).find((n) => n.getAttribute && n.getAttribute("data-deck") !== null && n.getAttribute("data-deck") !== undefined && n.tagName === "DIV" && n.getAttribute("role") === "group");
  const bigButton = () => walk(menu).find((n) => n.tagName === "BUTTON" && n.getAttribute("data-share-deck-go"));
  stage.dispatchEvent({ type: "pointerdown", clientX: 300 });
  stage.dispatchEvent({ type: "pointerup", clientX: 180 });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["left", "front", "right"], "a swipe left brings the next card forward"));
  check(() => assert.match(bigButton().textContent, /^Share it now/, "the big button now does the plain share"));
  check(() => assert.equal(bigButton().getAttribute("data-share-deck-go"), "share"));
  // The card under the finger is not pressed by the swipe that moved it.
  const sharesBefore = copied + nativeCalls;
  deckCards[1].dispatchEvent({ type: "click", preventDefault() {}, stopPropagation() {} });
  check(() => assert.ok(document.getElementById("wf-share-intent"), "the swipe's own click is swallowed; the menu stays open"));
  check(() => assert.equal(copied + nativeCalls, sharesBefore));
  stage.dispatchEvent({ type: "pointerdown", clientX: 180 });
  stage.dispatchEvent({ type: "pointerup", clientX: 190 });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["left", "front", "right"], "a small wobble is a tap, not a swipe"));
  stage.dispatchEvent({ type: "pointerdown", clientX: 100 });
  stage.dispatchEvent({ type: "pointerup", clientX: 260 });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["front", "right", "left"], "a swipe right goes back"));
  stage.dispatchEvent({ type: "keydown", key: "ArrowLeft", preventDefault() {} });
  check(() => assert.deepEqual(deckCards.map((c) => c.getAttribute("data-slot")), ["right", "left", "front"], "arrow keys turn the deck and it wraps around"));
  check(() => assert.match(bigButton().textContent, /^Write the invite/));
  stage.dispatchEvent({ type: "keydown", key: "ArrowRight", preventDefault() {} });
  check(() => assert.match(bigButton().textContent, /^Start a group vote/));
  await settle();
  find("Start a group vote").click();
  check(() => assert.match(nav[0], /^\/group-plans\/new\?place=ChIJfixture&name=Ulele(&(when|ev|near|city)=[^&]*)*$/));
  check(() => assert.equal(copied + nativeCalls, 0, "group navigation does not send or copy anything"));

  // Start at an actual share menu on a place path that uses a public slug.
  // Invalid secondary metadata must not hide the primary source identity.
  openShareFlow({ title: "Lummus Park", url: "/places/lummus-park-miami-beach", groupId: "bad/path" });
  await menuOpen();
  find("Start a group vote").click();
  const handoff = new URL(nav.at(-1), location.origin);
  const placeId = handoff.searchParams.get("place"), placeName = handoff.searchParams.get("name");
  // This SSR check already supplies the session and never runs auth effects.
  // Keep the real JSX, but don't initialize a browser auth client inside the
  // fake DOM: configured deploys otherwise leave a BroadcastChannel open.
  // The Group Plan UI guard exercises auth separately with controlled fixtures.
  const authFixture = new Map([[path.join(ROOT, "lib/supabase.js"), `
    export const supabase = null;
    export const supabaseLive = null;
    export const hasSupabase = false;
    export function liveFetch() { throw new Error("Unexpected live fetch in share-flow SSR"); }
  `]]);
  const ui = await loadComponent(path.join(ROOT, "app/group-plans/GroupPlanClient.js"), ROOT, { sourceOverrides: authFixture });
  check(() => {
    assert.deepEqual([handoff.pathname, placeId, placeName], ["/group-plans/new", "ChIJ--RbNpK02YgRuBwrQraWUZQ", "Lummus Park"]);
    const checking = renderToStaticMarkup(React.createElement(ui.GroupQuickCreate, { placeId, placeName, session: {} }));
    assert.match(checking, /Checking your pick: <strong>Lummus Park<\/strong>/);
    assert.match(checking, /class="gp-button primary gq-send" disabled=""/);
    const signIn = renderToStaticMarkup(ui.signInBlock(handoff.pathname + handoff.search, placeName));
    assert.match(signIn, /Your pick: <strong>Lummus Park<\/strong>/);
    assert.ok(signIn.includes(encodeURIComponent(handoff.pathname + handoff.search)));
    assert.equal(copied + nativeCalls, 0);
  });

  openShareFlow(payload);
  await menuOpen();
  find("Just share it").click();
  check(() => assert.ok(document.getElementById("wf-share-intent"), "first tap on the tucked share card only brings it forward"));
  find("Just share it").click();
  check(() => assert.equal(document.getElementById("wf-share-intent"), null));
  const chooser = document.getElementById("wf-share-out-chooser");
  check(() => assert.ok(chooser));
  check(() => assert.equal(copied + nativeCalls, 0, "opening text-first choices consumes no share/copy activation"));
  const links = walk(chooser).filter((n) => n.tagName === "A");
  check(() => assert.equal(links[0].textContent, "Text message"));
  check(() => assert.match(decodeURIComponent(links[0].href), /Want to try Ulele\? https:\/\/www\.gowayfind\.com\/p\/ChIJfixture/));
  check(() => assert.match(links[0].getAttribute("style"), /#F97316/));
  find("More share options").click();
  check(() => assert.equal(nativeCalls, 1, "native share starts synchronously in its choice’s click"));
  check(() => assert.equal(copied, 0));
  await settle();
  check(() => assert.equal(document.getElementById("wf-share-out-chooser"), null));

  set("navigator", { share: () => Promise.reject(Object.assign(new Error("cancelled"), { name: "AbortError" })), clipboard: { writeText: async () => { copied++; } } });
  shareOut(payload); find("More share options").click(); await settle();
  check(() => assert.equal(document.getElementById("wf-share-out-chooser"), null, "cancel must not open another composer or silently copy"));
  check(() => assert.equal(copied, 0));
  set("navigator", { share: () => { throw Object.assign(new Error("refused"), { name: "NotAllowedError" }); } });
  shareOut(payload); find("More share options").click();
  check(() => assert.ok(document.getElementById("wf-share-out-chooser"), "synchronous refusal must leave visible choices"));
  doc.key("Escape");
  set("navigator", { share: () => Promise.reject(Object.assign(new Error("refused"), { name: "NotAllowedError" })) });
  shareOut(payload); find("More share options").click(); await settle();
  check(() => assert.ok(document.getElementById("wf-share-out-chooser"), "asynchronous refusal must reopen explicit choices"));
  doc.key("Escape");

  let composerChoice = null;
  shareOut(payload, null, { onComposerChosen: (channel) => { composerChoice = channel; } });
  check(() => assert.equal(composerChoice, null, "opening choices does not earn a handoff metric"));
  walk(document.getElementById("wf-share-out-chooser")).find((n) => n.tagName === "A" && n.textContent === "Text message").click();
  check(() => assert.equal(composerChoice, "sms", "the metric names a user-selected composer, never delivery"));
  let falseCopies = 0;
  set("navigator", { clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
  shareOut({ title: "Your reply", text: "Yes, let’s go!" }, () => { falseCopies++; }, { textOnly: true });
  check(() => assert.ok(find("Copy message"), "a text-only reply has no invented URL"));
  find("Copy message").click(); await settle();
  check(() => assert.equal(falseCopies, 0));
  check(() => assert.match(document.getElementById("wf-share-out-chooser").textContent, /Couldn’t copy/));
  doc.key("Escape");
  check(() => assert.equal(shareOut({ text: "reply" }), "failed", "text-only mode is explicit"));
  check(() => assert.equal(inShareChoice(), false));
  try { runShareChoice(() => { assert.equal(inShareChoice(), true); throw new Error("control"); }); } catch {}
  check(() => assert.equal(inShareChoice(), false, "failed callbacks cannot leak the no-nested-menu context"));
  check(() => assert.equal(isShareCancellation(new Error("Share canceled")), true));
  check(() => assert.equal(isShareCancellation(new Error("Error sharing item")), false));

  // Whole-source-family fuse: no new text-share transport may bypass policy.
  const files = [];
  const collect = (dir) => { for (const entry of readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) collect(full); else if (/\.jsx?$/.test(entry.name)) files.push(full); } };
  collect(path.join(ROOT, "app")); collect(path.join(ROOT, "lib"));
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const clipboardCallers = files.filter((f) => /navigator\.clipboard\.writeText\s*\(/.test(strip(readFileSync(f, "utf8")))).map((f) => path.relative(ROOT, f)).sort();
  check(() => assert.deepEqual(clipboardCallers, ["app/home.js", "lib/shareChooser.js"], "only explicit chooser copy and coupon-code copy may write clipboard"));
  const home = strip(readFileSync(path.join(ROOT, "app/home.js"), "utf8"));
  check(() => assert.equal((home.match(/navigator\.clipboard\.writeText\s*\(/g) || []).length, 1));
  check(() => assert.match(home, /function copyCouponCode\(code\)[\s\S]{0,160}navigator\.clipboard\.writeText\(code\)/));
  const shareCallers = files.filter((f) => /navigator\.share\s*\(/.test(strip(readFileSync(f, "utf8")))).map((f) => path.relative(ROOT, f)).sort();
  check(() => assert.deepEqual(shareCallers, ["app/ask/AskClient.js", "app/components/GuideVideoPreview.js", "lib/shareOut.js"]));
  // The community guide video is the second file-export exception: it hands
  // the member's own rendered MP4 to the phone's sheet. Links still go through
  // shareOut, and it never writes the clipboard (asserted by the list above).
  const guideVideo = strip(readFileSync(path.join(ROOT, "app/components/GuideVideoPreview.js"), "utf8"));
  check(() => assert.equal((guideVideo.match(/navigator\.share\s*\(/g) || []).length, 1, "the guide video’s sole transport exception is its explicit video-file export"));
  check(() => assert.match(guideVideo, /navigator\.share\(\{ files: \[file\]/));
  check(() => assert.match(guideVideo, /shareOut\(\{ url: location\.href/, "the guide video’s link fallback goes through shareOut"));
  const ask = strip(readFileSync(path.join(ROOT, "app/ask/AskClient.js"), "utf8"));
  check(() => assert.equal((ask.match(/navigator\.share\s*\(/g) || []).length, 1, "Ask’s sole transport exception is its explicit image-file export"));
  check(() => assert.match(ask, /navigator\.share\(\{ files: \[file\] \}\)/));
  check(() => assert.doesNotMatch(ask, /setSent\("sent"\)|Sent — they know|clipboard\.writeText/));
  console.log(`unified-share-flow PASS: ${assertions} runtime/negative/source assertions; group gating, preview identity, text-first choices, fresh native activation, cancellation, failed copy and image-export exception`);
} finally {
  for (const [key, value] of Object.entries(original)) { if (value === undefined) delete globalThis[key]; else set(key, value); }
  delete process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED;
}
