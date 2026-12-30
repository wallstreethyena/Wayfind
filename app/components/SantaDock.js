"use client";

// Santa, Wayfind's holiday host (owner 2026-11-03): warm, confident, observant,
// a little witty, and excited to help people find something worth leaving home
// for. He lives in a slim dock along the bottom of the screen, and the page
// makes room for him: html.wf-santa-docked adds the dock's height to the bottom
// of the document (and of the app's own scroll box), so nothing is ever hidden
// behind it and he never stands in front of words or controls.
//
// The bar is one line (owner 2026-12-04): his picture, the words "Chat with
// Santa", and one button. The old caption ("I handle the nice list...") and
// the idle quips stay in a clipped status region for assistive tech. They do
// not sit in the row, so a phone at 390px never wraps.
//
// ONE OWNER. Every gesture goes through act(): one action at a time, each with
// a fixed length, all timers in one set that is cleared on unmount, and the
// scheduler pauses while the tab is hidden. Nothing else moves him, so no
// competing trigger can restart an animation or cause a speed burst. BooCompanion
// keeps the chat window; this component only opens it.
//
// Motion is CSS keyframes on the artwork's own parts (body, head, arms, star),
// anchored to fixed points in the SVG's own coordinates, so his scale and
// position never change. Reduced motion: a still, smiling Santa, no gestures.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SantaSvg } from "./santaArt.js";
import { SANTA_TICKET_PROMPT } from "./santaCopy.js";
import { CHRISTMAS_PATH, CHATBOT_SANTA_LABEL, WAYFIND_CHAT_BRAND, isChristmasPath, isNewYearsPath, wayfindHostsChat } from "./companionCharacter.js";
import { chatbotYearRoundOn } from "../../lib/chatbotFlags.js";
import { DOCK_H, DOCK_H_WIDE } from "./santaDockMetrics.js";
import { watchRootPresence } from "../../lib/rootPresence.js";
import { captureOrQueue } from "../../lib/browserAnalytics.js";
import { peekOutcomeRec } from "../../lib/outcomeLoopFlags.js";
import { siteTodayParts, siteTodayStr } from "../../lib/siteTime.js";
import ChatPhone, { CHAT_PHONE_CSS, CHAT_SIDE_MEDIA } from "./ChatPhone.js";
import { siteHourFloat, bucketForHour, BUCKET_EDGES } from "../../lib/nowContext.js";
import { styleHtml } from "../../lib/styleHtml.js";

// The heights live in santaDockMetrics.js so app/layout.js can declare --wf-santa-dock with
// the document (see that file for why); re-exported here for the callers that always had them.
export { DOCK_H, DOCK_H_WIDE };
export const SAID_KEY = "wf_santa_said"; // unsolicited messages this tab session
export const SAID_MAX = 2; // at most this many per session, across navigation
export const SHOWN_KEY = "wf_santa_dock_shown"; // one "shown" event per session
export const GREETED_KEY = "wf_santa_greeted"; // the hello wave, once per session
export const MSG_MS = 8000; // how long an unsolicited message stays before it rests
export const ACT_MS = Object.freeze({ greet: 1700, point: 1500, delight: 560, chuckle: 1200, peek: 1500 });
export const POINT_GAP = [32000, 48000]; // ms between gestures toward his button
export const POINT_MAX = 3; // per page
export const BLINK_GAP = [3600, 6200];
export const BLINK_MS = 150;
export const QUIP_GAP = [22000, 30000]; // ms between his idle quips
export const QUIP_MAX = 3; // idle quips per page (calm, never chatter)

export const HOST_LINE = "I handle the nice list. Wayfind handles your next plan.";

function cleanPath(p) {
  const s = String(p == null ? "/" : p).split(/[?#]/)[0].replace(/\/+$/, "");
  return s || "/";
}
function isGuidePath(p) {
  return /^\/guides\/[^/]+/.test(cleanPath(p));
}

/** The page-specific journey alongside the conversation. */
export function santaAction(path, guideTitle, siteDate, flagOn = false) {
  if (isChristmasPath(path)) {
    return { kind: "ask", label: "Get 3 Christmas picks", short: "Get 3 picks", prompt: SANTA_TICKET_PROMPT, dest: "santa-chat" };
  }
  // The New Year's Eve hub (owner 2026-12-01). His button takes the visitor to
  // the page's own top picks with tickets. It does not ask the chat: the finder
  // answered "3 New Year's picks" with a generic day itinerary instead of that
  // night's events, so the button points at the real listings.
  if (isNewYearsPath(path)) {
    const href = "/new-years-in-florida#nye-ticket-heading";
    return {
      kind: "link", label: "See top New Year's picks", short: "Top picks", href, dest: href,
      brand: WAYFIND_CHAT_BRAND,
    };
  }
  if (isGuidePath(path)) {
    const t = String(guideTitle || "").replace(/\s+/g, " ").trim().slice(0, 90);
    return { kind: "ask", label: "Picks like this guide", short: "Similar picks", prompt: t ? "Find me places like the ones in this guide: " + t : "Find me places like the ones in this guide", dest: "santa-finder" };
  }
  // Christmas Day is over: send people to what is on next, never back to Christmas.
  if (wayfindHostsChat(path, siteDate, flagOn)) {
    return String(siteDate).slice(5) >= "12-26"
      ? { kind: "link", label: "See New Year's Eve plans", short: "New Year's", href: "/new-years-in-florida", dest: "/new-years-in-florida" }
      : { kind: "link", label: "See this weekend", short: "This weekend", href: "/this-weekend", dest: "/this-weekend" };
  }
  return { kind: "link", label: "Explore Christmas", short: "See Christmas", href: CHRISTMAS_PATH, dest: CHRISTMAS_PATH };
}

/** What he says unprompted on this page, or "" (the session cap is applied by the caller). */
export function santaMessage(path, firstOfSession) {
  if (isNewYearsPath(path)) return "Planning December 31? Start with the top picks with tickets.";
  if (firstOfSession) return HOST_LINE;
  if (isChristmasPath(path)) return "Want a shortlist? I can pull 3 Christmas picks with tickets.";
  if (isGuidePath(path)) return "Enjoying this guide? I can pull a few picks like it.";
  return "";
}

/** The same line, shorter, for when the full one does not fit the dock
 * (the narrowest phones, where the Feedback button shares the row). */
export const SHORT_LINES = {
  [HOST_LINE]: "Wayfind handles your next plan.",
  "Want a shortlist? I can pull 3 Christmas picks with tickets.": "Want 3 Christmas picks?",
  "Planning December 31? Start with the top picks with tickets.": "See the top picks?",
  "Enjoying this guide? I can pull a few picks like it.": "Want picks like this?",
};
export function shortMessage(line) {
  return SHORT_LINES[line] || line;
}

// PERSONALITY BETWEEN MESSAGES (owner 2026-11-04: "more personality, keep him
// where he is"; owner 2026-12-04: the bar itself stays one quiet line). After
// his line rests, one short quip is written into the clipped status region,
// changed at most every QUIP_GAP and at most QUIP_MAX times a page. It is not
// drawn in the bar. Every quip is either a joke that claims nothing about a
// place, or a true fact (the Eastern-calendar countdown, the time of day).
// Quips are not announced to screen readers (aria-live off at rest); only his
// real messages are. The gesture (a chuckle or a peek) is the part a sighted
// visitor still sees.
/** Whole days from today (site calendar, Eastern) to this year's Dec 25; negative after it. */
export function daysToChristmas(now = new Date()) {
  const { y, m, d } = siteTodayParts(now);
  return Math.round((Date.UTC(y, 11, 25) - Date.UTC(y, m - 1, d)) / 86400000);
}
export function countdownQuip(now = new Date()) {
  const n = daysToChristmas(now);
  if (n > 1) return n + " sleeps till Christmas.";
  if (n === 1) return "One more sleep!";
  if (n === 0) return "Merry Christmas! Go somewhere nice.";
  return "Still in the holiday spirit.";
}
export function timeQuip(now = new Date()) {
  // The one site clock (lib/nowContext.js): its bucket, and late night inside it.
  const h = siteHourFloat(now);
  const b = bucketForHour(h);
  if (b === "morning") return "Morning! Elves are on coffee.";
  if (b === "afternoon") return "Sleigh's parked. Where to?";
  return h >= 22 || h < BUCKET_EDGES.morningStart ? "Up late? Busy season for me too." : "Lights look best after dark.";
}
export function pageQuip(path) {
  const p = cleanPath(path);
  if (isChristmasPath(p)) return "I checked this list twice.";
  if (isNewYearsPath(p)) return "I'm staying up for this one.";
  if (isGuidePath(p)) return "Good guide. I'm taking notes.";
  if (/^\/(?:places|p)\//.test(p)) return "Nice pick. It's on my list.";
  if (/^\/(?:events|florida-events)(?:\/|$)/.test(p)) return "Tickets fit nicely in a stocking.";
  if (/^\/map(?:\/|$)/.test(p)) return "I know these roads. From above.";
  if (p === "/") return "Checking my list. You're nice.";
  return "Ho ho. Need a plan?";
}
/** His idle quips for this page, in order: the page, the countdown, the hour. */
export function santaQuips(path, now = new Date()) {
  if (isNewYearsPath(path)) return [pageQuip(path)];
  return [pageQuip(path), countdownQuip(now), timeQuip(now)];
}

function track(event, props) {
  if (typeof window === "undefined") return;
  // Off the tap's critical path (INP): capture after the next paint.
  const send = () => { try { captureOrQueue(window, event, { surface: "santa_dock", ...props }); } catch { /* ignore */ } };
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(send, { timeout: 1000 });
  else window.setTimeout(send, 0);
}
function ss(k, v) {
  try {
    if (v === undefined) return sessionStorage.getItem(k);
    sessionStorage.setItem(k, String(v));
  } catch { /* storage blocked: behave like a fresh session */ }
  return null;
}
const between = (a, b) => a + Math.random() * (b - a);

const CSS = `
html.wf-santa-docked body{padding-bottom:calc(var(--wf-santa-dock,${DOCK_H}px) + env(safe-area-inset-bottom))}
html.wf-santa-docked .wf-scrollarea{padding-bottom:calc(var(--wf-santa-dock,${DOCK_H}px) + 34px + env(safe-area-inset-bottom))!important}
/* --wf-santa-dock is declared on html by app/layout.js (santaDockMetrics.js), never here: a
   custom property that appears on the root when the dock mounts re-styles the whole page.
   "Is there a .wf-scrollarea / .wf-bottom-nav / .wf-site-feedback-doc on this page?" is a
   class on html kept by lib/rootPresence.js, never html:has() or body:has(): a :has() on
   the root is re-checked on every DOM change anywhere and re-styles every link and button
   (scripts/test-root-has-selectors.mjs). */
/* The app shell ("/", /p) is a 100dvh box that scrolls itself: no body padding
   there (it would add document scroll under the browser chrome); its own
   scroll area gets the room instead (rule above). */
html.wf-santa-docked.wf-has-scrollarea body{padding-bottom:0}
/* Phone documents already stack a bottom bar under #wf-scroll for Feedback
   (SiteFeedback.js). Santa's dock becomes that bar: one row, the Feedback
   control moves into it, so the reading area is not cut twice. */

html.wf-santa-docked.wf-has-bottom-nav body{padding-bottom:calc(var(--wf-santa-dock,${DOCK_H}px) + 78px + env(safe-area-inset-bottom))}
@media(min-width:1024px){html.wf-santa-docked.wf-has-bottom-nav body{padding-bottom:calc(var(--wf-santa-dock,${DOCK_H_WIDE}px) + 118px + env(safe-area-inset-bottom))}}
html.wf-has-bottom-nav .wf-sd{--wf-santa-lift:78px}
@media(min-width:1024px){html.wf-has-bottom-nav .wf-sd{--wf-santa-lift:118px}}
.wf-sd{--wf-santa-lift:0px;position:fixed;left:0;right:0;bottom:var(--wf-santa-lift);z-index:930;box-sizing:border-box;padding:0 max(10px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(10px,env(safe-area-inset-left));background:rgba(13,17,23,.95);-webkit-backdrop-filter:blur(20px) saturate(160%);backdrop-filter:blur(20px) saturate(160%);border-top:1px solid rgba(255,255,255,.12);box-shadow:0 -8px 24px rgba(0,0,0,.42);font-family:var(--wf-sans,system-ui,sans-serif);contain:layout paint}
/* On phones the dock is the persistent entry point. The hero button is
   still available before the dock mounts or when it is disabled. */
@media(max-width:600px){html.wf-santa-docked [data-santa-ask]{display:none}}
@media(width > 600px){.wf-sd.is-yield{visibility:hidden;pointer-events:none;transform:translateY(calc(100% + 12px))}}
.wf-sd.is-in{animation:wf-sd-rise .45s cubic-bezier(.2,.8,.25,1) both}
@keyframes wf-sd-rise{from{transform:translateY(100%)}to{transform:none}}
.wf-sd-in{box-sizing:border-box;max-width:720px;height:var(--wf-santa-dock);margin:0 auto;display:flex;align-items:center;flex-wrap:nowrap;gap:12px}
.wf-sd-chat{box-sizing:border-box;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:40px;border-radius:999px;cursor:pointer;white-space:nowrap;font:600 15px/1 var(--wf-sans,system-ui,sans-serif);letter-spacing:-.011em;transition:background .15s ease,filter .15s ease,border-color .15s ease,color .15s ease}
.wf-sd-chat{margin-right:auto;padding:2px 8px 2px 2px;gap:10px;border:0;background:transparent;color:#F8FAFC}
.wf-sd-chat:hover{background:rgba(255,255,255,.06)}
.wf-sd-chat:focus-visible{outline:2px solid #F97316;outline-offset:2px}
/* On the Christmas hub there is no second destination, so this control is the one button. */
.wf-sd.is-solo .wf-sd-chat{background:#F97316;color:#111827;font-weight:700;padding:3px 16px 3px 3px}
.wf-sd.is-solo .wf-sd-chat.is-text{padding-inline:16px}
.wf-sd.is-solo .wf-sd-chat:hover{background:#F97316;filter:brightness(1.06)}
.wf-sd-av{display:block;flex:0 0 auto;position:relative;width:36px;height:36px;border-radius:10px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.09),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.12)}
.wf-sd-fig{position:absolute;left:50%;bottom:-1px;width:28px;height:36px;margin-left:-14px;transform-origin:50% 100%}
.wf-sd-fig svg .s-body{transform-box:fill-box;transform-origin:50% 100%}
.wf-sd-fig svg .s-head{transform-box:fill-box;transform-origin:50% 92%}
.wf-sd-fig svg .s-larm{transform-box:view-box;transform-origin:56px 222px}
.wf-sd-fig svg .s-rarm{transform-box:view-box;transform-origin:184px 222px}
.wf-sd-fig svg .s-star{transform-box:fill-box;transform-origin:50% 50%}
.wf-sd-live .s-body{animation:wf-sd-breathe 3.8s ease-in-out infinite}
.wf-sd-live .s-head{animation:wf-sd-tilt 7.5s ease-in-out infinite}
.wf-sd-live .s-star{animation:wf-sd-twinkle 2.6s ease-in-out infinite}
@keyframes wf-sd-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.028)}}
@keyframes wf-sd-tilt{0%,100%{transform:rotate(0)}30%{transform:rotate(-2.4deg)}62%{transform:rotate(1.8deg)}}
@keyframes wf-sd-twinkle{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.14);opacity:.82}}
.wf-sd-fig[data-act="greet"]{animation:wf-sd-hop .62s cubic-bezier(.3,.7,.35,1) both}
.wf-sd-fig[data-act="greet"] svg .s-larm{animation:wf-sd-wave 1.5s ease-in-out .15s both}
@keyframes wf-sd-wave{0%,100%{transform:rotate(0)}14%{transform:rotate(-16deg)}30%{transform:rotate(9deg)}46%{transform:rotate(-15deg)}62%{transform:rotate(8deg)}80%{transform:rotate(-5deg)}}
@keyframes wf-sd-hop{0%{transform:none}22%{transform:translateY(1px) scale(1.05,.95)}58%{transform:translateY(-5px) scale(.98,1.03)}82%{transform:translateY(0) scale(1.02,.98)}100%{transform:none}}
.wf-sd-fig[data-act="point"] svg .s-rarm{animation:wf-sd-point 1.4s cubic-bezier(.45,0,.3,1) both}
.wf-sd-fig[data-act="point"] svg .s-star{animation:wf-sd-glint 1.4s ease-in-out both}
@keyframes wf-sd-point{0%,100%{transform:rotate(0)}18%{transform:rotate(-4deg)}45%,70%{transform:rotate(13deg)}}
@keyframes wf-sd-glint{0%,100%{transform:scale(1)}45%,70%{transform:scale(1.28)}}
.wf-sd-fig[data-act="delight"]{animation:wf-sd-hop .52s cubic-bezier(.3,.7,.35,1) both}
.wf-sd-fig[data-act="chuckle"] svg .s-body{animation:wf-sd-jiggle 1.1s ease-in-out both}
.wf-sd-fig[data-act="chuckle"] svg .s-head{animation:wf-sd-nod 1.1s ease-in-out both}
@keyframes wf-sd-jiggle{0%,100%{transform:none}15%{transform:scale(1.035,.965)}30%{transform:scale(.985,1.02)}45%{transform:scale(1.03,.97)}62%{transform:scale(.99,1.012)}80%{transform:scale(1.015,.985)}}
@keyframes wf-sd-nod{0%,100%{transform:rotate(0)}20%{transform:rotate(-3deg)}45%{transform:rotate(2.2deg)}70%{transform:rotate(-1.6deg)}}
.wf-sd-fig[data-act="peek"] svg .s-head{animation:wf-sd-peek 1.4s cubic-bezier(.45,0,.3,1) both}
.wf-sd-fig[data-act="peek"] svg .s-star{animation:wf-sd-glint 1.4s ease-in-out both}
@keyframes wf-sd-peek{0%,100%{transform:rotate(0)}25%,72%{transform:rotate(7deg)}}
.wf-sd-msg{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;pointer-events:none}
.wf-sd-msg b{color:#E2E8F0;font-weight:650;margin-right:4px}
.wf-sd-msg.is-said{color:#F1F5F9;font-weight:600}
.wf-sd-q{color:#94A3B8;font-weight:500}
.wf-sd-msg .wf-sd-q{animation:wf-sd-qin .45s ease-out both}
@keyframes wf-sd-qin{from{opacity:0}to{opacity:1}}
.wf-sd-msg.is-said span{animation:wf-sd-fade .35s ease-out both}
@keyframes wf-sd-fade{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
.wf-sd-x{display:none}
.wf-sd-fb{all:unset;box-sizing:border-box;display:none;flex:0 0 auto;width:38px;height:38px;place-items:center;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#CBD5E1;cursor:pointer}
.wf-sd-fb:focus-visible{outline:2px solid #F97316;outline-offset:2px}
.wf-sd-cta{flex:0 0 auto;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 16px;border:0;border-radius:999px;background:#F97316;color:#111827;font:700 14px/1 var(--wf-sans,system-ui,sans-serif);letter-spacing:-.011em;text-decoration:none;white-space:nowrap;cursor:pointer;transition:filter .15s ease}
.wf-sd-cta:hover{filter:brightness(1.06)}
.wf-sd-l{display:none}
.wf-sd-s{display:inline}
.wf-sd-cta:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media(min-width:720px){
  .wf-sd{padding:2px 16px calc(10px + env(safe-area-inset-bottom));background:none;-webkit-backdrop-filter:none;backdrop-filter:none;border-top:0;box-shadow:none;pointer-events:none}
  .wf-sd-in{width:max-content;max-width:calc(100% - 32px);height:56px;padding:0 8px 0 8px;gap:18px;border-radius:999px;pointer-events:auto;background:rgba(13,17,23,.94);-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);border:1px solid rgba(255,255,255,.14);box-shadow:0 10px 28px rgba(0,0,0,.45)}
}
@media(max-width:520px){
  html.wf-santa-docked.wf-has-feedback-doc body{padding-bottom:0}
  html.wf-santa-docked.wf-has-feedback-doc body .wf-site-feedback-dock{display:none}
  html.wf-santa-docked.wf-has-feedback-doc body .wf-sd{position:relative;bottom:auto;flex:0 0 auto}
  html.wf-santa-docked.wf-has-feedback-doc body .wf-site-feedback-panel{bottom:calc(var(--wf-santa-dock) + 10px + env(safe-area-inset-bottom))}
  html.wf-santa-docked.wf-has-feedback-doc body .wf-sd-fb{display:grid}
  .wf-sd-in{gap:8px}
  .wf-sd-chat{padding:2px 4px 2px 2px;gap:8px;font-size:14.5px}
  .wf-sd-av{width:34px;height:34px;border-radius:10px}
  .wf-sd-fig{width:26px;height:34px;margin-left:-13px}
  .wf-sd-cta{padding:0 14px;font-size:13.5px;min-height:36px}
  .wf-sd-fb{width:36px;height:36px}
}
@media(max-width:380px){.wf-sd-in{gap:6px}.wf-sd-chat{font-size:13.5px;gap:6px}.wf-sd-cta{padding:0 12px;font-size:13px}}
@media(max-width:330px){.wf-sd-chat{font-size:13px}.wf-sd-cta{padding:0 10px}}
@media(prefers-reduced-motion:reduce){.wf-sd.is-in,.wf-sd-fig,.wf-sd-fig *,.wf-sd-msg span{animation:none!important}}
`;

/** Page shells wider than CHAT_PAGE_MAX: the app (/, place pages) and the editorial guide. No free margin there. */
export const WIDE_SHELLS = ".wf-scrollarea,.wf-event-wrap";
/** True while the screen has room for the chat phone beside the page (CHAT_SIDE_MEDIA) and the page leaves a margin. */
function useSideRoom(on, path) {
  const read = () => Boolean(on && typeof window !== "undefined" && window.matchMedia && window.matchMedia(CHAT_SIDE_MEDIA).matches && !document.querySelector(WIDE_SHELLS));
  const [side, setSide] = useState(read);
  useEffect(() => {
    if (!on || !window.matchMedia) { setSide(false); return undefined; }
    const mq = window.matchMedia(CHAT_SIDE_MEDIA);
    const sync = () => setSide(read());
    sync();
    mq.addEventListener("change", sync);
    // The app shell can arrive after the dock: lib/rootPresence.js marks html when it does.
    const mo = typeof MutationObserver === "function" ? new MutationObserver(sync) : null;
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => { mq.removeEventListener("change", sync); mo?.disconnect(); };
  }, [on, path]); // eslint-disable-line react-hooks/exhaustive-deps
  return side;
}

export default function SantaDock({ path, reduced = false, onOpen, onAsk, brand = null }) {
  // Wayfind hosts (not Santa): the chat phone, and no Santa lines anywhere.
  const wayfindHost = Boolean(brand && brand.avatar === null) || isNewYearsPath(path);
  const side = useSideRoom(wayfindHost, path);
  const [act, setAct] = useState(null); // greet | point | delight | null
  const [blink, setBlink] = useState(false);
  const [msg, setMsg] = useState(""); // the unsolicited line on screen, or ""
  const [tight, setTight] = useState(false); // the full line does not fit: say the short one
  const [rise, setRise] = useState(false);
  const [quip, setQuip] = useState(""); // his idle quip at rest, or ""
  const timers = useRef(new Set());
  const actRef = useRef(null);
  const points = useRef(0);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  const later = useCallback((fn, ms) => {
    const id = window.setTimeout(() => { timers.current.delete(id); fn(); }, ms);
    timers.current.add(id);
    return id;
  }, []);
  useEffect(() => () => { timers.current.forEach((id) => clearTimeout(id)); timers.current.clear(); }, []);

  // THE coordinator: one action at a time, each with a fixed length, never in
  // a hidden tab and never with reduced motion. Returns false when busy.
  const doAct = useCallback((name, after) => {
    if (actRef.current || reducedRef.current || (typeof document !== "undefined" && document.hidden)) return false;
    actRef.current = name;
    setAct(name);
    later(() => { actRef.current = null; setAct(null); if (after) after(); }, ACT_MS[name]);
    return true;
  }, [later]);

  // What the dock's CSS needs to know about the page, as classes on html (lib/rootPresence.js).
  // Declared BEFORE the docking effect on purpose: effects run in order, so the answers are
  // on html in the same flush that adds wf-santa-docked and the first docked frame is right.
  useEffect(() => watchRootPresence({
    "wf-has-scrollarea": [".wf-scrollarea"],
    "wf-has-bottom-nav": [".wf-bottom-nav"],
    "wf-has-feedback-doc": [".wf-site-feedback-doc"],
  }), []);

  // Reserve the room: the page grows by the dock's height at the bottom. The
  // chat phone beside the page takes no room at the bottom, so nothing is added.
  useEffect(() => {
    const root = document.documentElement;
    if (!side) root.classList.add("wf-santa-docked");
    return () => { root.classList.remove("wf-santa-docked"); };
  }, [side]);
  useEffect(() => {
    if (ss(SHOWN_KEY) !== "1") { setRise(true); ss(SHOWN_KEY, "1"); track("santa_dock_shown", { path: cleanPath(path) }); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Per page: the hello (first page of the session only), at most one
  // unsolicited line within the session cap, and the occasional gesture
  // toward his button. Everything is torn down when the page changes.
  useEffect(() => {
    points.current = 0;
    setMsg("");
    setQuip("");
    const page = cleanPath(path);
    const first = ss(GREETED_KEY) !== "1";
    const said = Number(ss(SAID_KEY)) || 0;
    const ids = [];
    const at = (fn, ms) => ids.push(later(fn, ms));
    if (first) { ss(GREETED_KEY, "1"); at(() => doAct("greet"), 700); }
    const line = said < SAID_MAX && (!wayfindHost || isNewYearsPath(page)) ? santaMessage(page, first) : "";
    if (line) {
      at(() => {
        setMsg(line);
        ss(SAID_KEY, said + 1);
        track("santa_dock_message", { path: page, first });
        at(() => setMsg(""), MSG_MS);
      }, first ? 900 : 2500);
    }
    // Idle quips: the first once his line (if any) has rested, then a few
    // more, slowly. A hidden tab skips its turn. Each quip brings a small
    // matching gesture (a chuckle or a peek at his button), never a burst.
    const quips = wayfindHost && !isNewYearsPath(page) ? [] : santaQuips(page, new Date());
    let q = 0;
    const nextQuip = (ms) => at(() => {
      if (q >= Math.min(QUIP_MAX, quips.length)) return;
      if (!document.hidden) {
        setQuip(quips[q]);
        doAct(q % 2 ? "peek" : "chuckle");
        q += 1;
      }
      nextQuip(between(QUIP_GAP[0], QUIP_GAP[1]));
    }, ms);
    nextQuip(line ? (first ? 900 : 2500) + MSG_MS + 1800 : 4000);
    const nextPoint = () => at(() => {
      if (points.current >= POINT_MAX) return;
      if (doAct("point")) points.current += 1;
      nextPoint();
    }, between(POINT_GAP[0], POINT_GAP[1]));
    nextPoint();
    return () => { ids.forEach((id) => { clearTimeout(id); timers.current.delete(id); }); };
  }, [path, doAct, later, wayfindHost]);

  // Fit: if the full line overflows the dock, swap to its short form, so a
  // message is never cut off. One resize listener while a line is showing.
  useLayoutEffect(() => {
    setTight(false);
    if (!msg && !quip) return undefined;
    const check = () => {
      const el = document.querySelector(".wf-sd-msg");
      setTight(Boolean(el && el.scrollHeight > el.clientHeight + 1));
    };
    check();
    const onResize = () => { setTight(false); later(check, 80); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [msg, quip, later]);

  // Blinks keep him alive between gestures; skipped mid action and when hidden.
  useEffect(() => {
    if (reduced) return undefined;
    let id = 0;
    const loop = () => {
      id = later(() => {
        if (!actRef.current && !document.hidden) { setBlink(true); later(() => setBlink(false), BLINK_MS); }
        loop();
      }, between(BLINK_GAP[0], BLINK_GAP[1]));
    };
    loop();
    return () => { clearTimeout(id); timers.current.delete(id); };
  }, [reduced, later]);

  // On wider screens the dock steps aside while the Christmas hero's Ask
  // Santa button is on screen. The phone layout keeps the dock visible.
  const [yielded, setYielded] = useState(false);
  useEffect(() => {
    setYielded(false);
    if (typeof IntersectionObserver !== "function") return undefined;
    const ask = document.querySelector("[data-santa-ask]");
    if (!ask) return undefined;
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      setYielded(Boolean(e && e.isIntersecting));
    });
    io.observe(ask);
    return () => io.disconnect();
  }, [path]);

  const page = cleanPath(path);
  const christmas = isChristmasPath(page);
  // Read the h1 once per page, not on every blink re-render.
  const action = useMemo(() => {
    const guideTitle = typeof document !== "undefined" && isGuidePath(page) ? ((document.querySelector("h1") || {}).textContent || "") : "";
    return santaAction(page, guideTitle, siteTodayStr(), chatbotYearRoundOn());
  }, [page]);

  const tapSanta = (source) => {
    track("santa_dock_open", { path: page, source });
    doAct("delight");
    onOpen?.(source);
  };
  const runAction = (e) => {
    const santaRec = peekOutcomeRec("santa");
    track("santa_dock_cta_click", santaRec ? { path: page, label: action.label, dest: action.dest, rec_id: santaRec } : { path: page, label: action.label, dest: action.dest });
    if (action.kind === "ask") { e.preventDefault(); if (onAsk) onAsk(action.prompt, "dock-cta"); }
  };

  const face = blink ? "blink" : act === "point" || act === "peek" ? "wink" : act === "delight" || act === "chuckle" ? "grin" : "happy";
  // The wand never leaves his hand: the hello waves the free arm ("both"), so
  // no prop pops in or out between gestures.
  const arm = act === "greet" || act === "delight" ? "both" : "wand";

  const openFeedback = () => {
    try { const t = document.querySelector(".wf-site-feedback-trigger"); if (t) t.click(); } catch { /* ignore */ }
  };

  // A child of <body>, not of #wf-scroll, so it can be a fixed dock on most
  // pages and an in-flow row of the phone document column (CSS above).
  if (typeof document === "undefined" || !document.body) return null;
  return createPortal(
    <DockView
      action={action} msg={msg && tight ? shortMessage(msg) : msg} quip={quip} tight={tight} act={act} face={face} arm={arm} reduced={reduced} rise={rise} yielded={yielded}
      showContext={!christmas} brand={brand} side={side}
      onChat={() => tapSanta("dock-chat")} onCta={runAction} onDismiss={() => setMsg("")} onFeedback={openFeedback}
    />,
    document.body
  );
}

/** The dock's markup, pure (no DOM reads), so a guard can render it. */
// NO "Hear Santa" (owner 2026-12-09: "remove hear santa that is stupid"). It read replies in the phone's robot
// voice and made no sound on a silenced iPhone. Do not bring an audio button back to the bar or the chat.
export function DockView({ action, msg, quip = "", tight = false, act, face = "happy", arm = "wand", reduced = false, rise = false, yielded = false, showContext = true, onChat, onCta, onDismiss, onFeedback, brand = null, side = false }) {
  const label = (
    <>
      <span className="wf-sd-l">{action.label}</span>
      <span className="wf-sd-s">{action.short}</span>
    </>
  );
  // The New Year's route uses text-only Wayfind chat before the year-round switch.
  const chatBrand = action?.brand || brand;
  const wayfind = chatBrand?.avatar === null;
  const chatLabel = wayfind ? chatBrand.label : CHATBOT_SANTA_LABEL;
  return (
    <>
      <style dangerouslySetInnerHTML={styleHtml(wayfind ? CSS + CHAT_PHONE_CSS : CSS)} />
      <aside className={"wf-sd" + (wayfind ? " is-phone" : "") + (wayfind && side ? " is-side" : "") + (rise && !reduced ? " is-in" : "") + (yielded ? " is-yield" : "") + (showContext ? "" : " is-solo")} aria-label={wayfind ? chatLabel : "Santa, Wayfind's holiday host"} data-santa-dock="">
        <div className="wf-sd-in">
          <button type="button" className={wayfind ? "wf-sd-chat is-text" : "wf-sd-chat"} onClick={onChat} aria-haspopup="dialog">
            {!wayfind && (
              <span className="wf-sd-av" aria-hidden="true">
                <span className={"wf-sd-fig" + (reduced ? "" : " wf-sd-live")} data-act={act || undefined}>
                  <SantaSvg face={face} arm={arm} glow={false} />
                </span>
              </span>
            )}
            {wayfind ? <><ChatPhone still={reduced} /><span className="wf-cp-label">{chatLabel}</span></> : chatLabel}
          </button>
          <p className={"wf-sd-msg" + (msg ? " is-said" : "")} role="status" aria-live={msg ? "polite" : "off"}>
            {msg
              ? <span key={msg}>{msg}</span>
              : quip
                ? <span>{tight ? null : <><b>{wayfind ? "Wayfind" : "Santa"}:</b> </>}<span className="wf-sd-q" key={quip}>{quip}</span></span>
                : <span>{wayfind ? "Ask Wayfind where to go" : "Wayfind's holiday host"}</span>}
          </p>
          {msg ? <button type="button" className="wf-sd-x" aria-label={wayfind ? "Dismiss Wayfind message" : "Dismiss Santa's message"} onClick={onDismiss}>{"×"}</button> : null}
          {showContext && (action.kind === "link"
            ? <a className="wf-sd-cta wf-sd-context" href={action.href} onClick={onCta} title={action.label}>{label}</a>
            : <button type="button" className="wf-sd-cta wf-sd-context" onClick={onCta} aria-haspopup="dialog" title={action.label}>{label}</button>)}
          <button type="button" className="wf-sd-fb" onClick={onFeedback} aria-label="Send feedback" title="Feedback">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
          </button>
        </div>
      </aside>
    </>
  );
}

export { CSS as SANTA_DOCK_CSS };
