"use client";

// Boo, the Halloween ghost guide, floats across the site in October. Santa's
// holiday dock is available on discovery and Christmas pages. Boo drifts,
// drops one liners, and opens a small chat sheet backed by
// POST /api/bo-haunt. One element, transform only, rAF loop stops whenever he
// is not drifting (sheet open, bubble up, tab hidden, reduced motion).
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { siteTodayStr } from "../../lib/siteTime.js";
import { siteHourFloat } from "../../lib/nowContext.js";
import { captureOrQueue } from "../../lib/browserAnalytics.js";
import { mintRecId, outcomeLoopOn, peekOutcomeRec, rememberOutcomeRec } from "../../lib/outcomeLoopFlags.js";
import { BooGhostSvg } from "./booGhost.js";
import { SantaSvg, santaPose } from "./santaArt.js";
import SantaDock from "./SantaDock.js";
import { pickCharacter, santaSeasonOpen, santaApiFor, isChristmasPath, newYearsPlannerDetail, CHRISTMAS_PATH, SANTA_API, SANTA_HIDE_KEY, WAYFIND_HAUNT_API, WAYFIND_CHAT_HIDE_KEY, santaOffPath, santaDockOnPath, chatbotBrandFor, chatbotUsesWayfind, chatbotMounted, wayfindHostsChat } from "./companionCharacter.js";
import { chatbotYearRoundOn } from "../../lib/chatbotFlags.js";
import { SANTA, SANTA_CHIPS, SANTA_FINDER_CHIPS, SANTA_GAGS, SANTA_ZAP_LINES, SANTA_REACT_LINES, santaTimeLines, santaRouteLine, santaOpenerFor } from "./santaCopy.js";
import { openerFor } from "./booOpeners.js";
import { coverageState, coverageLines, coverageSheetLine, unknownSheetLine, coverageButtonText, roundMiles } from "./booCoverage.js";
import { pickLine, routeLine, timeLines } from "./booReactions.js";
import { MAX_COVER, rectOf, isClear, touchesAny, besideSpot, perchSpot, pickClearSpot, estimateBubble, bubbleSideIfClear, chooseBubbleSide, TUCK_MAX } from "./booClear.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { watchRootPresence } from "../../lib/rootPresence.js";
import { maybeHandoffCompanionToPlanner, openWayfindPlanner } from "../../lib/plannerCompanionBridge.js";
import { bookingVisibilityOn } from "../../lib/bookingVisibilityFlags.js";
import { ensureAiConsent } from "../../lib/aiConsent.js";

// Table picks for "book Ulele Friday at 7 for 4": a lazy chunk, fetched only when a reservation request is typed.
const ReservePicks = lazy(() => import("./ReservePicks.js"));
// The concierge chat, inline in this same thread. Lazy so the main bundle does not grow.
const ReserveConcierge = lazy(() => import("./ReserveConcierge.js"));
const RESERVE_ASK_RX = /\b(?:book|reserve|reservations?|table)\b|\bfor\s+(?:\d{1,2}|two|three|four|five|six)\b/i;

const HIDE_KEY = "wf_boo_hidden";
// /group-plans: owner 2026-10-30, "get him out of the group pages". Friends
// open those links to vote; nothing there should float over the ballot.
// /partners: owner 2026-11-12, "Remove Santa from /partners. Keep the page
// executive-grade, premium, clean and credible."
// /trips: Live Trips (2026-11-27) are private group pages like /group-plans,
// so the same "out of the group pages" rule applies.
// /bell-estates: the Bell Estates resident portal is not a Wayfind page.
const RESERVED_PATHS = ["/api", "/go", "/oauth", "/embed", "/share", "/group-plans", "/trips", "/partners", "/bell-estates"];
const HAUNT_PATH = "/halloween-in-florida";

// Oct 1 through Oct 31 inclusive, by the Eastern site date (Santa takes Nov 1).
function inSeason() {
  const d = siteTodayStr();
  const md = d.slice(5);
  return md >= "10-01" && md <= "10-31";
}
// Preview: ?companion=santa selects Santa for the tab session so the owner
// can check the dock on eligible routes before Nov 1. Only "santa" is accepted.
const PREVIEW_KEY = "wf_companion_preview";
function previewSanta() {
  try {
    if (new URLSearchParams(window.location.search).get("companion") === "santa") sessionStorage.setItem(PREVIEW_KEY, "santa");
    return sessionStorage.getItem(PREVIEW_KEY) === "santa";
  } catch { return false; }
}
// The character for path p today: Santa on the Christmas page, and on every
// page from Nov 1 (or in preview); Boo otherwise.
function charFor(p) {
  return previewSanta() ? "santa" : pickCharacter(p, siteTodayStr());
}
function reservedPath(p) {
  return RESERVED_PATHS.some((r) => p === r || p.startsWith(r + "/"));
}
// Which character this page gets, and whether that character is in season.
// Boo keeps inSeason() exactly; Santa has his own window (Oct 1 through Jan 1).
function seasonFor(character) {
  return character === "santa" ? santaSeasonOpen(siteTodayStr()) : inSeason();
}
// The character on screen right now. Set while rendering (there is one
// companion), read by track(), prefetch() and the chat calls so every one of
// them follows the page without threading a prop through ~40 closures.
let ACTIVE = "boo";
const santaNow = () => ACTIVE === "santa";

const GAGS_GENERAL = [
  "Boo! Did I scare you or is that your battery?",
  "I am not dead, I am just really well rested.",
  "Trick or treat? Honestly, I recommend both.",
  "Sheets are my whole wardrobe. Zero laundry days.",
  "I float, so traffic is not my problem.",
  "Need a fright? I know a guy. Technically a ghost.",
  "I haunt Florida so you do not have to guess.",
  "Tap me. I barely bite. Kidding, I am a ghost.",
  "Spooky season is short. Plans should not be.",
  "Be nice to me. I will remember it forever.",
  "Cold spots are free. Haunted nights are worth planning.",
  "Friends who scream together stay together.",
  "I have been ghosting since before it was cool.",
  "Ask me where the real screams are tonight.",
  "Candy is great. Candy plus a haunt is better.",
  "Floated up 40ft. Zero steps taken. Leg day skipped.",
  "Tourist trap? I only haunt the hidden gems.",
  "Sea for yourself. Swipe a little, scare a lot.",
  "Don't ghost me, tap and plan a night.",
  "Haunted houses are just open houses with better lighting.",
  "Bring a friend. Someone has to hold the screaming.",
];
const GAGS_HOME = [
  "Ghost tip: plan before the candy runs out",
  "Your weekend called. It wants a little fright.",
];
const GAGS_HALLOWEEN = [
  "Haunt tickets sell out. I would grab yours tonight.",
  "Online tickets beat gate prices. Boo math, never wrong.",
  "Tell me your budget and I will find your scare.",
];
const GAGS_EVENTS = ["Scream now, sleep later"];
const GAGS_FOOD = [
  "Pancakes before pandemonium? Respect.",
  "Dinner first, then a fright. That is the order.",
];

function gagPoolFor(path) {
  if (path === "/" ) return GAGS_HOME.concat(GAGS_GENERAL);
  if (path.startsWith("/halloween")) return GAGS_HALLOWEEN.concat(GAGS_HALLOWEEN, GAGS_GENERAL);
  if (path.startsWith("/events")) return GAGS_EVENTS.concat(GAGS_GENERAL);
  if (/eat|food|restaurant|breakfast|brunch|dinner|pancake|coffee|bar/.test(path)) return GAGS_FOOD.concat(GAGS_GENERAL);
  return GAGS_GENERAL;
}

const CHIPS_HALLOWEEN = ["Scariest in Tampa?", "Kid friendly tonight?", "Cheapest Orlando haunt?"];
const CHIPS_OTHER = ["What's haunting Florida this week?", "Scares with kids?", "Best deal under $50?"];
const GREETING = "Boo! Need a fright tonight or just a bite? Ask me anything, I float fast.";
const CENTER_KEY = "wf_center";
// Official pose illustrations (public/boo/poses, 256px plus a 128px variant for
// the chat avatar). Each companion state maps to one pose.
const PB = "/boo/poses/";
const POSES = {
  idle: "01-pointing-right-star-wink", up: "02-pointing-up-eureka-gasp", bow: "03-pointing-down-determined-brows",
  sassy: "04-pointing-at-viewer-sassy-tongue", poke: "05-poking-button-nervous-sweat", orb: "06-touching-cyan-orb-hypnotized",
  kids: "07-squished-against-glass-pleading", juggle: "08-ringing-desk-bell-mischievous-cat-smile", cheer: "09-frantic-waving-joyful-squint",
  mega: "10-megaphone-blast-fierce-shout", peek: "11-peeking-over-signboard-puppy-eyes", greet: "12-waving-tour-flag-hype-star-wink",
  nap: "13-shoulder-tap-sheepish-grin", talk: "14-excuse-me-finger-up-skeptical-brow", price: "15-knocking-on-door-curious-side-eye",
  bye: "16-cupping-hands-yelling-joyful-tears", err: "17-tugging-curtain-watery-pleading-pout", panic: "18-pointing-at-alarm-clock-anime-panic",
  swipe: "19-swiping-tablet-sassy-tongue-wink", sales: "20-easel-chart-pointer-vip-shades-smirk",
};
const ANTIC_POSE = { wave: "greet", bow: "bow", spin: "cheer", zoomies: "mega", peekaboo: "peek", shiver: "panic", nap: "nap", juggle: "juggle" };
const seen = new Set();
function prefetch(k, small) {
  if (ACTIVE === "santa") return; // Santa is SVG: no pose PNGs to warm
  const src = PB + POSES[k] + (small ? "-128" : "") + ".webp";
  if (seen.has(src) || typeof Image === "undefined") return;
  seen.add(src);
  try { const im = new Image(); im.decoding = "async"; im.src = src; } catch { /* ignore */ }
}
const KID_RX = /\b(?:kid|kids|child|children|toddler|toddlers|family|little\s+ones?|preschool)\b/i;
const PRICE_RX = /\$|\b(?:price|prices|cost|costs|cheap|cheapest|budget|deal|deals|discount)\b/i;

// One <img> per layer, src swapped by state with a 150ms crossfade. The SVG
// ghost is only the fallback when an image fails to load.
function PoseImg({ pose, small }) {
  const [layers, setLayers] = useState({ cur: pose, prev: null });
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setLayers((l) => (l.cur === pose ? l : { cur: pose, prev: l.cur }));
    const t = window.setTimeout(() => setLayers((l) => (l.prev ? { cur: l.cur, prev: null } : l)), 200);
    return () => clearTimeout(t);
  }, [pose]);
  if (bad) return <BooGhostSvg face="wink" />;
  const px = small ? 128 : 256;
  const one = (k, cls) => (
    <img
      key={k + cls}
      className={"boo-pi " + cls}
      src={PB + POSES[k] + (small ? "-128" : "") + ".webp"}
      width={px}
      height={px}
      alt=""
      decoding="async"
      loading={k === "idle" || k === "greet" ? "eager" : "lazy"}
      draggable={false}
      onError={() => setBad(true)}
    />
  );
  return <>{layers.prev ? one(layers.prev, "out") : null}{one(layers.cur, "in")}</>;
}

// Santa is one SVG, taller than Boo's square art (viewBox 250 by 330), so he is
// fitted to the same box by height and centred: same footprint, never clipped.
function SantaPose({ pose, small }) {
  const h = small ? 42 : SIZE;
  const w = Math.round((h * 250) / 330);
  const sp = santaPose(pose);
  return (
    <span className="boo-sa" style={{ width: w, marginLeft: -w / 2 }}>
      <SantaSvg face={sp.face} arm={sp.arm} />
    </span>
  );
}

// Types a line out a letter at a time, like he is talking. The untyped rest is
// rendered transparent so the bubble is full size from the first frame and
// never jumps; with reduced motion the whole line shows at once.
function TypeLine({ text, instant }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return undefined; }
    setN(0);
    let i = 0;
    const id = window.setInterval(() => { i += 1; setN(i); if (i >= text.length) clearInterval(id); }, TYPE_MS);
    return () => clearInterval(id);
  }, [text, instant]);
  return <>{text.slice(0, n)}<span className="boo-ty" aria-hidden="true">{text.slice(n)}</span></>;
}
const TOUCH_SEL = ".boo-bulb,.boo-buy,.boo-ask,.boo-goto,.boo-picks button,.boo-photo,.wf-wordmark-text,input[type=search],input[placeholder^=Search],nav[aria-label='Destinations'] a,[aria-label='Browse categories'] button,a[href*='/api/commerce/go']";
// Page targets the stylesheet already knows; anything else gets the generic ring.
const KNOWN_TOUCH = ".boo-bulb,.boo-buy,.boo-ask,.boo-goto,.boo-picks button,.boo-photo,.wf-wordmark-text,input";
// Only things nobody taps get him perched on top; buttons, links, photos and
// the search box get him right beside them so a tap always reaches the page.
const PERCH_SEL = ".boo-bulb,.wf-wordmark-text";
const TOUCH_MS = 1200;
// Visitor reactions: what he notices, how often he may speak up about it.
const TICKET_SEL = ".boo-buy,a[href*='/api/commerce/go'],a[href*='/api/viator/go'],a[href*='/api/ticketmaster/go']";
const PLACE_SEL = "a[href^='/p/'],.boo-photo,a[href^='/guides/']";
const SEARCH_SEL = "input[type=search],input[placeholder^=Search],input[role=combobox]";
const REACT_GAP = 9000; // quiet time after anything he says before a reaction
const DIRECT_GAP = 2500; // shorter for a direct answer to a tap (tickets, save, like, share)
const DIRECT = { ticket: 1, save: 1, like: 1, nope: 1, share: 1 };
const REACT_MAX = 8; // reactions per page view, on top of the timed gags
const REACT_LIMIT = { scrollFast: 1, bottom: 1, backTop: 1, hoverTicket: 2, hoverPlace: 2, peekTicket: 2, ticket: 2, save: 2, like: 1, nope: 1, share: 1, search: 1, idle: 2, welcomeBack: 1, copy: 1, cursor: 1 };
const IDLE_MS = 28000;
const REACT_POSES = ["poke", "cheer", "sales", "orb", "swipe", "up", "peek", "panic", "talk", "mega", "sassy"];
const HOVER_MS = 700;
const TYPE_MS = 24;
const VISITS_KEY = "wf_boo_visits";
// Outside coverage he explains it once per area per tab session, not on every page.
const COVER_TOLD_KEY = "wf_boo_cov_told";
const LINE_GAP = 450; // pause between lines of a sequence so each one lands alone
// Unknown location: the city selector shows once per tab session, in the sheet only.
const UNK_SHOWN_KEY = "wf_boo_unk_shown";
// Coverage messages stay quiet for this long after a booking or ticket tap.
const BOOK_QUIET_MS = 10000;
const BOOKING_SEL = ".boo-buy,a[href*='/api/commerce/go'],a[href*='/api/viator/go'],a[href*='/api/ticketmaster/go'],a[href*='/api/'][href*='/go'],a[href^='/go/'],a[href^='/go?']";
const SPOOKY_PLACEHOLDER = "Search a haunt or city...";
function splitKicker(t) {
  const m = /^([A-Z][A-Z0-9 '&]{2,24}):\s+([\s\S]+)$/.exec(t || "");
  return m ? [m[1], m[2]] : [null, t];
}
const FALLBACK_LINE = "My chains got tangled. The full haunt list is one tap away.";

const ANTICS = ["wave", "spin", "peekaboo", "shiver", "zoomies", "nap", "bow", "juggle"];
// The ones he picks on his own (owner 2026-11-03: calm, always visible, more
// personality). zoomies races him across the page and shiver reads as a glitch,
// so they only ever play when something asks for them by name.
const CALM_ANTICS = ["wave", "spin", "nap", "bow", "juggle"]; // peekaboo zooms him to the screen edge, so it is out too
const REST_MIN_S = 6, REST_MAX_S = 14; // how long he settles at each spot
const CALM_SPEED_MIN = 40, CALM_SPEED_MAX = 70; // px per second, an unhurried drift
const NEAR_LEG_PX = 220; // how far a calm leg looks for a spot with a clear path
const REACT_NEAR_PX = 240, CALM_REACT_SPEED = 140; // he drifts over to react only when it is this close, at this pace
const ANTIC_MS = { wave: 1800, spin: 1500, peekaboo: 2600, shiver: 1500, zoomies: 2800, nap: 3200, bow: 1600, juggle: 2800 };
// Zap pool for a bulb shock: dash free, short.
const ZAP_LINES = [
  "Zapped! Still cute though.",
  "Note to self: bulbs bite.",
  "Ouch. Worth it for the glow.",
  "Okay, that one had a kick.",
  "Tingly. Do not try this at home.",
  "My sheet is standing on end.",
];
const ZAP_MS = 3300;
const LOOK_MS = { hop: 360, spin: 500, wiggle: 400, nod: 150 };
const BOLT_SPOTS = [["2px", "-6px", "#00F5D4", "0s"], ["62px", "-2px", "#FFD166", ".08s"], ["-8px", "20px", "#FFD166", ".16s"], ["68px", "26px", "#00F5D4", ".24s"]];
const SIZE = 88;
// Everything a visitor can press. He never sits on more than 15% of any of it.
const CONTROL_SEL = "a[href],button,input:not([type=hidden]),select,textarea,[role=button],h1,h2";
// Words he must never park on (owner 2026-10-30: "make sure he is not hovering
// in front of text"). Headings, paragraphs, list text, labels, prices, alerts.
// Only where he rests and where his bubble goes; taps still use HIT_SEL.
// Kept as its OWN rect list (ZERO tolerance) apart from controls (15%): see
// controlRects and booClear.hitsText. Containers (li, td, ...) that hold their
// own headings or paragraphs are skipped so the inner text counts, not the card.
const BLOCK_TEXT = "li,td,th,dt,dd,blockquote,figcaption";
const SCROLL_SETTLE_MS = 220; // the page counts as still moving until this long after the last scroll event
const REST_MS = 1000; // how often a resting Boo re-checks he is not on text after a scroll or page change (owner 2026-11-03: 250ms made Santa bounce "everywhere on the page rapidly" on a page whose lights and photo dots mutate every tick)
// A card sized link with a picture in it (the list cards on /christmas-in-florida,
// the home rails) is a PICTURE where he can rest, not a button he covers: its
// words are already in the text list (zero tolerance) and its buttons are their
// own controls. Before this (owner 2026-11-03, "I can't see him most of the
// time") every card link blocked him whole, so a phone list had no spot at all
// and he lived tucked off the screen edge, faded.
const PHOTO_CARD_MIN_W = 160, PHOTO_CARD_MIN_H = 100;
const READ_SEL = "h1,h2,h3,h4,p,li,blockquote,figcaption,dt,dd,td,th,[role=status],[role=alert],[data-boo-clear]";
// The ONLY pointer target on him is a small hit button. It is tappable only
// while its padded box overlaps none of these (nothing navigational or
// pressable), re-verified from a cached rect list at most every HIT_MS.
const HIT = 44; // hit button size, centred in his SIZE box
const HIT_MS = 100;
const HIT_PAD = 10; // margin around the hit box before a control counts as near
const HIT_LEAD = 0.16; // seconds of travel added to that margin while he moves
const HEADER_SEL = ".wf-topbar,.wf-navtabs,.wf-dests,.wf-dest,.wf-dest-row,.wf-dest-opener,.boo-buy,.boo-goto,.boo-picks,.boo-chip,.boo-tours";
const HIT_SEL = CONTROL_SEL + ",summary,label,details,[role=link],[tabindex]:not([tabindex='-1']),[class*='chip' i]," + HEADER_SEL;
const TOP = 70, BOTTOM = 96, SIDE = 12;

function track(event, props) {
  if (typeof window === "undefined") return;
  try { captureOrQueue(window, event, { surface: "boo_companion", character: ACTIVE, ...props }); } catch { /* ignore */ }
}
function clean(t) {
  return String(t || "").replace(/[–—]/g, " ").replace(/\s{2,}/g, " ").trim();
}
function rand(a, b) { return a + Math.random() * (b - a); }
// The glow for any other page element: a separate ring laid over it, so the
// page's own styles and animations are never touched.
function ringAround(el, st) {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4 || !document.body) return;
  const d = document.createElement("i");
  d.className = "boo-ring";
  d.setAttribute("aria-hidden", "true");
  let rad = "12px";
  try { rad = getComputedStyle(el).borderRadius || rad; } catch { /* ignore */ }
  d.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;border-radius:" + rad;
  document.body.appendChild(d);
  st.rings.add(d);
  st.timers.push(window.setTimeout(() => { d.remove(); st.rings.delete(d); }, TOUCH_MS));
}
// Rough reading time for a bubble, typing included.
function readMs(text) {
  const n = String(text || "").length;
  return Math.min(7000, Math.max(4200, 2400 + n * (TYPE_MS + 45)));
}

// No html:has() / body:has() in this sheet (scripts/test-root-has-selectors.mjs). It used to end with
// body:has(.wf-map-explorer) .wf-boo-layer{display:none}, a rule for a class no element has ever
// carried, which still made the browser re-style every link and button on the page after every
// DOM change (85 ms per insertion on a throttled phone, 2026-11-13). To ask "is X on the page?"
// use lib/rootPresence.js and an html.wf-has-* class.
const CSS = `
.boo-c{position:fixed;left:0;top:0;width:${SIZE}px;height:${SIZE}px;z-index:940;will-change:transform;touch-action:manipulation}
.boo-c,.boo-c *{pointer-events:none !important}
.boo-c-body{display:block;box-sizing:border-box;width:${SIZE}px;height:${SIZE}px;position:relative;border-radius:50%}
.boo-c .boo-c-hit{all:unset;box-sizing:border-box;position:absolute;left:${(SIZE - 44) / 2}px;top:${(SIZE - 44) / 2}px;width:44px;height:44px;border-radius:50%;cursor:pointer;-webkit-tap-highlight-color:transparent;pointer-events:none !important}
.boo-c .boo-c-hit[data-tap="1"]{pointer-events:auto !important}
.boo-c .boo-c-hit:focus-visible{outline:3px solid #F97316;outline-offset:4px;box-shadow:0 0 0 7px rgba(13,17,23,.85)}
.boo-c-glow{position:absolute;inset:-14px;border-radius:50%;background:radial-gradient(closest-side,rgba(249,115,22,.26),rgba(249,115,22,0));pointer-events:none}
.boo-c-flip{position:absolute;inset:0;transition:transform .35s ease}
.boo-c-bob{position:absolute;inset:0;animation:boo-c-bob .87s cubic-bezier(.37,0,.63,1) infinite}
.boo-c-bob{transform-origin:50% 75%}
@keyframes boo-c-bob{0%,100%{transform:translateY(0) scaleY(1)}25%{transform:translateY(-9px) scaleY(1.03)}75%{transform:translateY(9px) scaleY(.96)}}
.boo-c-look,.boo-c-sway{position:absolute;inset:0}
.boo-c-sway{transform-origin:50% 90%;transform:rotate(var(--lean,0deg));transition:transform .25s ease-out}
.boo-l-hop{animation:boo-l-hop .36s ease-out both}
.boo-l-spin{animation:boo-l-spin .5s ease-in-out both}
.boo-l-wiggle{animation:boo-l-wig .4s ease-in-out both;transform-origin:50% 80%}
.boo-l-nod{animation:boo-l-nod .15s ease-out both;transform-origin:50% 80%}
@keyframes boo-l-hop{0%,50%,100%{transform:translateY(0)}25%,75%{transform:translateY(-6px)}}
@keyframes boo-l-spin{from{transform:perspective(300px) rotateY(0)}to{transform:perspective(300px) rotateY(360deg)}}
@keyframes boo-l-wig{0%,100%{transform:rotate(0)}20%{transform:rotate(-8deg)}40%{transform:rotate(8deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(4deg)}}
@keyframes boo-l-nod{0%,100%{transform:rotate(0)}50%{transform:rotate(6deg)}}
.boo-sp{position:absolute;width:10px;height:10px;background:#FFD166;pointer-events:none;opacity:0;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:boo-k-sp .5s ease-out both}
.boo-sp:nth-of-type(2){animation-delay:.12s}
@keyframes boo-k-sp{0%{opacity:0;transform:scale(.2) rotate(0)}40%{opacity:1;transform:scale(1.3) rotate(40deg)}100%{opacity:0;transform:scale(.4) rotate(90deg)}}
.boo-a-zap[data-ph="jolt"]{animation:boo-k-zj .06s steps(1,end) 8 both,boo-k-zf .12s steps(1,end) 4 both}
.boo-a-zap[data-ph="settle"]{animation:boo-k-zs .3s ease-out both}
@keyframes boo-k-zj{0%{transform:translate(2px,-2px)}25%{transform:translate(-3px,1px)}50%{transform:translate(3px,2px)}75%{transform:translate(-2px,-3px)}100%{transform:translate(0,0)}}
@keyframes boo-k-zf{0%{filter:brightness(2.2) drop-shadow(0 0 5px rgba(170,230,255,.95))}50%{filter:brightness(1) drop-shadow(0 0 3px rgba(170,230,255,.6))}100%{filter:brightness(1.5) drop-shadow(0 0 4px rgba(170,230,255,.8))}}
@keyframes boo-k-zs{0%{transform:scale(1.06,.92)}60%{transform:scale(.98,1.03)}100%{transform:none}}
.boo-zb{position:absolute;width:16px;height:18px;pointer-events:none;opacity:0;animation:boo-k-zb .5s steps(5,end) both;animation-delay:var(--zd,0s)}
.boo-zb svg{display:block;width:100%;height:100%}
@keyframes boo-k-zb{0%{opacity:0;transform:scale(.3)}20%{opacity:1;transform:scale(1.2)}60%{opacity:1;transform:scale(.9) rotate(8deg)}100%{opacity:0;transform:scale(.5)}}
.boo-sm{position:absolute;left:30px;top:-4px;width:22px;height:22px;border-radius:50%;background:rgba(222,222,232,.9);filter:blur(1.5px);pointer-events:none;opacity:0;animation:boo-k-sm .75s ease-out both}
.boo-sm:nth-of-type(2){left:48px;top:2px;width:15px;height:15px;animation-delay:.15s}
@keyframes boo-k-sm{0%{opacity:0;transform:translateY(6px) scale(.5)}30%{opacity:.95}100%{opacity:0;transform:translateY(-24px) scale(1.5)}}
.boo-c-bubble{all:unset;pointer-events:none;box-sizing:border-box;position:absolute;width:max-content;max-width:210px;padding:9px 12px;background:#F5EFE6;color:#1A1420;font:600 14px/1.3 var(--wf-sans),system-ui,sans-serif;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:boo-c-pop .35s cubic-bezier(.2,.8,.3,1) both}
.boo-c-bubble:after{content:"";position:absolute;width:10px;height:10px;background:#F5EFE6;transform:rotate(45deg);border-radius:2px}
.boo-c-bubble[data-v="above"]{bottom:${SIZE - 2}px}
.boo-c-bubble[data-v="above"]:after{bottom:-4px}
.boo-c-bubble[data-v="below"]{top:${SIZE - 2}px}
.boo-c-bubble[data-v="below"]:after{top:-4px}
.boo-c-bubble[data-h="right"]{left:${SIZE / 2 - 18}px}
.boo-c-bubble[data-h="right"]:after{left:18px}
.boo-c-bubble[data-h="left"]{right:${SIZE / 2 - 18}px}
.boo-c-bubble[data-h="left"]:after{right:18px}
@keyframes boo-c-pop{0%{opacity:0;transform:translateY(6px) scale(.6)}60%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:none}}
.boo-s-back{position:fixed;inset:0;z-index:99000;background:rgba(3,2,8,.62);display:flex;align-items:flex-end;justify-content:center;animation:boo-s-fade .2s ease-out both}
@keyframes boo-s-fade{from{opacity:0}to{opacity:1}}
.boo-s{box-sizing:border-box;width:100%;max-width:520px;max-height:70vh;max-height:70dvh;display:flex;flex-direction:column;background:#07060B;border:1px solid rgba(196,181,253,.2);border-bottom:0;border-radius:22px 22px 0 0;color:#F5EFE6;font-family:var(--wf-sans),system-ui,sans-serif;animation:boo-s-up .26s cubic-bezier(.2,.85,.3,1) both;will-change:transform}
@keyframes boo-s-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.boo-s:focus{outline:none}
.boo-s-grab{flex:none;padding:8px 0 2px;touch-action:none;cursor:grab}
.boo-s-grab i{display:block;width:38px;height:4px;border-radius:2px;background:rgba(196,181,253,.3);margin:0 auto}
.boo-s-head{flex:none;display:flex;align-items:center;gap:10px;padding:6px 14px 10px;touch-action:none}
.boo-s-av{flex:none;width:42px;height:42px;position:relative}
.boo-s-name{flex:1;min-width:0}
.boo-s-name b{display:block;font-size:16px;font-weight:700;line-height:1.15}
.boo-s-name span{display:block;font-size:12px;color:#9A94A8;margin-top:1px}
.boo-s-hide{all:unset;box-sizing:border-box;font-size:12px;color:#9A94A8;cursor:pointer;padding:8px 6px;text-decoration:underline;text-underline-offset:2px}
.boo-s-x{all:unset;box-sizing:border-box;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;cursor:pointer;color:#C4B5FD;font-size:22px;line-height:1}
.boo-s-hide:focus-visible,.boo-s-x:focus-visible{outline:2px solid #F97316;outline-offset:2px}
.boo-s-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 14px 10px;display:flex;flex-direction:column;gap:8px}
.boo-m{max-width:86%;padding:9px 12px;border-radius:16px;font-size:14.5px;line-height:1.42;word-wrap:break-word;overflow-wrap:anywhere}
.boo-m.b{align-self:flex-start;background:#17131F;border:1px solid rgba(196,181,253,.16);box-shadow:0 2px 10px rgba(0,0,0,.35);border-bottom-left-radius:5px}
.boo-k{display:inline-block;font:800 11px/1 var(--wf-sans),system-ui,sans-serif;letter-spacing:.07em;background:#00F5D4;color:#07060B;padding:4px 8px;border-radius:999px;margin-right:7px;vertical-align:1px}
.boo-m.u{align-self:flex-end;background:#F97316;color:#1A0E05;font-weight:600;border-bottom-right-radius:5px}
.boo-m.t{color:#9A94A8;font-style:italic}
.boo-m a{color:#C4B5FD}
.boo-s-cards{display:flex;flex-direction:column;gap:8px}
.boo-s-card{background:#14111D;border:1px solid rgba(196,181,253,.16);border-radius:16px;padding:12px}
.boo-s-card h4{margin:0;font-size:15px;font-weight:700;line-height:1.25}
.boo-s-card p{margin:3px 0 0;font-size:12.5px;color:#9A94A8}
.boo-s-card a{display:block;margin-top:10px;text-align:center;background:#F97316;color:#1A0E05;font-weight:800;font-size:15px;padding:13px 14px;border-radius:12px;text-decoration:none;min-height:44px;box-sizing:border-box}
.boo-s-card a:focus-visible{outline:2px solid #F5EFE6;outline-offset:2px}
.boo-s-chips{display:flex;flex-wrap:wrap;gap:7px;padding-top:2px}
.boo-s-chip{all:unset;box-sizing:border-box;cursor:pointer;font-size:13px;font-weight:600;color:#C4B5FD;border:1px solid rgba(196,181,253,.3);padding:8px 12px;border-radius:999px}
.boo-s-chip:focus-visible{outline:2px solid #F97316;outline-offset:2px}
.boo-s-cities{display:grid;gap:8px;padding-top:4px}
.boo-s-city{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:14px;font-weight:700;color:#EDE9FE;border:1px solid rgba(196,181,253,.35);padding:10px 14px;border-radius:12px}
.boo-s-cities.two{grid-template-columns:1fr 1fr}
.boo-s-cities.two .boo-s-more{grid-column:1/-1}
.boo-s-more{display:flex;gap:8px;align-items:stretch}
.boo-s-more select{flex:1;min-width:0;min-height:44px;background:#110E19;color:#EDE9FE;border:1px solid rgba(196,181,253,.35);border-radius:12px;padding:0 10px;font:600 14px var(--wf-sans),system-ui,sans-serif}
.boo-s-more .boo-s-city{flex:none;min-width:64px}
.boo-s-city[disabled]{opacity:.45;cursor:default}
.boo-s-city.near{background:#F97316;border-color:#F97316;color:#111}
.boo-s-city:focus-visible{outline:2px solid #F97316;outline-offset:2px}
.boo-s-city.near:focus-visible{outline-color:#EDE9FE}
.boo-wrap{display:block;text-align:center;color:#1A0E05;background:#F5EFE6;font-weight:800;font-size:14px;padding:12px;border-radius:12px;text-decoration:none}
.boo-s-foot{flex:none;display:flex;gap:10px;padding:12px 14px calc(14px + env(safe-area-inset-bottom));background:#07060B;border-top:1px solid rgba(245,239,230,.28)}
.boo-in{flex:1;min-width:0;box-sizing:border-box;background:#110E19;color:#F5EFE6;border:1.5px solid rgba(245,239,230,.6);border-radius:14px;padding:0 14px;height:52px;font:500 16px var(--wf-sans),system-ui,sans-serif;-webkit-text-size-adjust:100%}
.boo-in::placeholder{color:#B8B2C6;opacity:1}
.boo-in:disabled{opacity:.5}
.boo-send{all:unset;box-sizing:border-box;flex:none;height:52px;padding:0 20px;border-radius:14px;background:#F97316;color:#1A0E05;font-weight:800;font-size:16px;cursor:pointer;display:grid;place-items:center}
.boo-send:disabled{opacity:.85;cursor:default}
.boo-send:focus-visible,.boo-in:focus-visible{outline:2px solid #F5EFE6;outline-offset:2px}
.boo-c-act{position:absolute;inset:0;transform-origin:50% 60%}
.boo-a-wave{animation:boo-k-wave 1.8s ease-in-out both;transform-origin:85% 65%}
.boo-a-spin{animation:boo-k-spin 1.5s cubic-bezier(.4,0,.2,1) both}
.boo-a-peekaboo{animation:boo-k-peek 2.6s ease-in-out both}
.boo-a-shiver{animation:boo-k-shiver 1.5s linear both}
.boo-a-zoomies{animation:boo-k-zoom 2.8s cubic-bezier(.5,0,.3,1) both}
.boo-a-nap{animation:boo-k-nap 3.2s ease-in-out both}
.boo-a-bow{animation:boo-k-bow 1.6s ease-in-out both}
@keyframes boo-k-wave{0%,100%{transform:rotate(0)}15%{transform:rotate(9deg) skewY(3deg)}30%{transform:rotate(-7deg)}45%{transform:rotate(9deg) skewY(3deg)}60%{transform:rotate(-7deg)}75%{transform:rotate(5deg)}}
@keyframes boo-k-spin{0%{transform:scale(1,1)}20%{transform:scale(1.12,.86)}60%{transform:rotate(360deg) scale(.94,1.06)}100%{transform:rotate(360deg) scale(1,1)}}
@keyframes boo-k-peek{0%{transform:translateX(0)}30%,60%{transform:translateX(var(--px,0))}80%{transform:translateX(0) scale(1.08)}100%{transform:none}}
@keyframes boo-k-shiver{0%,100%{transform:translateX(0)}10%{transform:translateX(-3px) rotate(-2deg)}20%{transform:translateX(3px) rotate(2deg)}30%{transform:translateX(-3px)}40%{transform:translateX(3px) rotate(2deg)}50%{transform:translateX(-2px)}60%{transform:translateX(3px) rotate(-2deg)}70%{transform:translateX(-3px)}80%{transform:translateX(2px)}90%{transform:translateX(-2px)}}
@keyframes boo-k-zoom{0%{transform:translateX(0)}42%,50%{transform:translateX(var(--zx,0)) }100%{transform:translateX(0)}}
@keyframes boo-k-nap{0%{transform:rotate(0)}25%,80%{transform:rotate(-14deg) translateY(3px)}100%{transform:rotate(0)}}
@keyframes boo-k-bow{0%,100%{transform:rotate(0) translateY(0)}35%,60%{transform:rotate(16deg) translateY(5px)}}
.boo-z{position:absolute;right:-6px;top:-4px;font:800 13px var(--wf-sans),sans-serif;color:#C4B5FD;pointer-events:none;animation:boo-k-z 3.2s ease-out both}
.boo-z:nth-child(2){right:-14px;top:-14px;font-size:10px;animation-delay:.5s}
@keyframes boo-k-z{0%{opacity:0;transform:translateY(6px)}25%{opacity:1}100%{opacity:0;transform:translateY(-18px)}}
.boo-pk{position:absolute;left:50%;top:-6px;width:13px;height:11px;margin-left:-6px;border-radius:50% 50% 45% 45%;background:#F97316;pointer-events:none;opacity:0;animation:boo-k-pk 2.8s ease-in-out both}
.boo-pk:before{content:"";position:absolute;left:5px;top:-3px;width:3px;height:4px;background:#8FBF6A;border-radius:1px}
.boo-pk:nth-child(2){animation-delay:.25s}.boo-pk:nth-child(3){animation-delay:.5s}
@keyframes boo-k-pk{0%{opacity:0;transform:translate(-22px,10px)}10%{opacity:1}25%{transform:translate(0,-26px)}50%{transform:translate(22px,10px)}75%{transform:translate(0,-26px)}90%{opacity:1}100%{opacity:0;transform:translate(-22px,10px)}}
.boo-c-flip,.boo-s-av{contain:layout}
.boo-pi{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.boo-pi.in{animation:boo-pi-in .15s ease-out both}
.boo-pi.out{animation:boo-pi-out .15s ease-out both}
@keyframes boo-pi-in{from{opacity:0}to{opacity:1}}
@keyframes boo-pi-out{from{opacity:1}to{opacity:0}}
.boo-sa{position:absolute;left:50%;top:0;bottom:0;display:block;pointer-events:none;user-select:none}
.boo-sa svg{pointer-events:none}
@media (prefers-reduced-motion:no-preference){
.boo-sa .s-star{transform-box:fill-box;transform-origin:center;animation:boo-sa-tw 1.8s ease-in-out infinite}
.boo-sa .s-pom{transform-box:fill-box;transform-origin:center;animation:boo-sa-pom 2.4s ease-in-out infinite}
.boo-s-av .boo-sa .s-body,.boo-s-av .boo-sa .s-head{animation:boo-sa-bob 2.6s ease-in-out infinite}
}
@keyframes boo-sa-tw{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.14) rotate(8deg)}}
@keyframes boo-sa-pom{0%,100%{transform:translateY(0)}50%{transform:translateY(2px)}}
@keyframes boo-sa-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
.boo-eye{transform-box:fill-box;transform-origin:center;animation:boo-blink 2.2s infinite}
.boo-lid{opacity:0;animation:boo-lid 2.2s infinite}
@keyframes boo-blink{0%,92.2%{transform:scaleY(1)}92.3%,100%{transform:scaleY(.1)}}
@keyframes boo-lid{0%,92.2%{opacity:0}92.3%,100%{opacity:1}}
.boo-tr{position:absolute;left:28px;top:30px;width:9px;height:9px;opacity:0;pointer-events:none;background:#00F5D4;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.boo-tr:nth-child(even){background:#FF2A85}
.boo-c[data-dart="1"] .boo-tr{animation:boo-tr .55s linear infinite}
.boo-tr:nth-child(2){animation-delay:.14s !important}.boo-tr:nth-child(3){animation-delay:.28s !important}.boo-tr:nth-child(4){animation-delay:.41s !important}
@keyframes boo-tr{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(calc(var(--tdir,1) * -38px),10px) scale(.3)}}
[data-boo-touch].boo-bulb{animation:boo-cycle 9s linear var(--d,0s) infinite,boo-t-bulb 1.2s ease-out both !important;opacity:1 !important}
@keyframes boo-t-bulb{0%{filter:brightness(1)}3%{transform:scale(1.5);filter:brightness(3.4) saturate(.1)}7%{transform:scale(1.8);filter:brightness(1.9) saturate(1.3) drop-shadow(0 0 7px var(--bc,currentColor)) drop-shadow(0 0 14px var(--bc,currentColor))}35%{transform:scale(1.5);filter:brightness(1.9) saturate(1.3) drop-shadow(0 0 7px var(--bc,currentColor))}100%{transform:scale(1);filter:brightness(1)}}
.boo-buy[data-boo-touch],.boo-ask[data-boo-touch],.boo-goto[data-boo-touch],.boo-picks button[data-boo-touch]{animation:boo-t-glow 1.2s ease-out both}
@keyframes boo-t-glow{0%{box-shadow:0 0 0 0 rgba(249,115,22,0);transform:scale(1)}30%{box-shadow:0 0 26px 8px rgba(249,115,22,.6);transform:scale(1.035)}100%{box-shadow:0 0 0 0 rgba(249,115,22,0);transform:scale(1)}}
.boo-photo[data-boo-touch]:after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;box-shadow:inset 0 0 0 3px #C4B5FD,inset 0 0 34px rgba(196,181,253,.6);animation:boo-t-rim 1.2s ease-out both}
@keyframes boo-t-rim{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
.wf-wordmark-text[data-boo-touch]{animation:boo-t-word 1.2s ease-out both}
@keyframes boo-t-word{0%,100%{filter:none}30%{filter:drop-shadow(0 0 10px rgba(196,181,253,.95)) drop-shadow(0 0 4px rgba(249,115,22,.7))}}
input[data-boo-touch]{animation:boo-t-glow 1.2s ease-out both}
.boo-ring{position:fixed;z-index:939;pointer-events:none;box-sizing:border-box;animation:boo-t-ring 1.2s ease-out both}
@keyframes boo-t-ring{0%{box-shadow:0 0 0 0 rgba(249,115,22,0)}30%{box-shadow:0 0 0 3px rgba(249,115,22,.9),0 0 26px 6px rgba(249,115,22,.5)}100%{box-shadow:0 0 0 0 rgba(249,115,22,0)}}
.boo-ty{color:transparent}
@media (prefers-reduced-motion:reduce){.boo-ring{display:none !important}.boo-pi{animation:none !important}.boo-eye,.boo-lid,.boo-tr,.boo-sa *{animation:none !important}.boo-c-act,.boo-z,.boo-pk{animation:none !important}.boo-c-look,.boo-c-sway{animation:none !important;transform:none !important}.boo-zb,.boo-sm,.boo-sp{display:none !important}.boo-c-bob,.boo-c-bubble,.boo-s,.boo-s-back{animation:none}.boo-c-flip{transition:none}}
html.wf-has-map .boo-c,html.wf-has-map .boo-ring{display:none !important}
`;

export default function BooCompanion() {
  const pathname = usePathname() || "/";
  // Explicit chat actions still use the season's character.
  const character = charFor(pathname);
  const santa = character === "santa";
  ACTIVE = character;
  // The previous route's companion must disappear as soon as navigation starts.
  const [elig, setElig] = useState({ ok: false, ch: "", path: "" });
  // Dec 26 2026 onward, and only while chatbot_year_round_v1 is on.
  const [yearRoundChat, setYearRoundChat] = useState(false);
  const eligible = elig.ok && elig.ch === character && elig.path === pathname && (!santa || santaDockOnPath(pathname));
  // ROAM: the floating companion (roaming, gags, reactions, bubbles, the tap
  // target that follows him). Boo only. Santa lives in SantaDock (one owner for
  // his presence, owner 2026-11-03), so none of the roaming machinery runs for
  // him: no timers, no listeners, no animation frames. The chat sheet below is
  // shared and still opens for either character.
  const roam = eligible && !santa && !yearRoundChat;
  // Hide the companion and its touch rings while the map is up, so a speech
  // bubble cannot float over the pins. The class comes from rootPresence;
  // a root :has() would re-style every link and button on the page.
  useEffect(() => watchRootPresence({
    "wf-has-map": [".wf-map-explorer", '[data-analytics-page="map"]'],
  }), []);
  const [reduced, setReduced] = useState(false);
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState(null); // { text, v, h }
  const [pose, setPose] = useState("idle");
  const holdRef = useRef(null);
  const [antic, setAntic] = useState(null); // { name, key }
  const [msgs, setMsgs] = useState([]);
  const [cards, setCards] = useState([]);
  const [reserve, setReserve] = useState(null); // a table request: { intent, point } -> up to 3 pick chips
  const [reserveQuick, setReserveQuick] = useState(false);
  useEffect(() => {
    let live = false;
    try { live = bookingVisibilityOn(); } catch { live = false; }
    setReserveQuick(live);
  }, [open]);

  const [pending, setPending] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  const [draft, setDraft] = useState("");
  const [zap, setZap] = useState(null); // null | "jolt" | "settle"
  const [look, setLook] = useState(null); // hop | spin | wiggle | nod
  const [gap, setGap] = useState(null); // outside coverage: { area, near, options, cell }
  const [unk, setUnk] = useState(null); // no stored location: { options, more } city selector, sheet only
  const [pickSlug, setPickSlug] = useState("");

  const elRef = useRef(null);
  const flipRef = useRef(null);
  const swayRef = useRef(null);
  const leanRef = useRef(0);
  const zapT = useRef([]);
  const lookT = useRef(0);
  const wigT = useRef(0);
  const sheetRef = useRef(null);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const seg = useRef(null);
  const anticTimer = useRef(0);
  const reducedRef = useRef(false);
  const rafRef = useRef(0);
  const lastTs = useRef(0);
  const posRef = useRef({ x: 0, y: 0 });
  const legRef = useRef(0);
  const facing = useRef(1);
  const turnRef = useRef(0);
  const wrapRef = useRef(false);
  const pendingRef = useRef(false);
  const gagCount = useRef(0);
  const shownGags = useRef(new Set());
  const tappedRef = useRef(false);
  const openerRef = useRef("");
  const openerSpoken = useRef(false);
  const gapRef = useRef(null);
  const unkRef = useRef(null);
  const bookTapAt = useRef(0);
  const seqT = useRef([]);
  const closeSheetRef = useRef(() => {});
  const coverKick = useRef(() => {});
  const touchSt = useRef({ els: new Set(), rings: new Set(), timers: [] });
  const openRef = useRef(false);
  const eligibleRef = useRef(false);
  const roamRef = useRef(false);
  const pathRef = useRef(pathname);
  const bubbleT = useRef(0);
  const lastSay = useRef(0);
  const reactN = useRef(0);
  const reactKinds = useRef({});
  const usedLines = useRef(new Set());
  const pageN = useRef(0);
  const returning = useRef(false);
  const holdUntil = useRef(0);
  const driftRef = useRef(false);
  const gagBump = useRef(() => {});
  const ctlRef = useRef({ t: 0, list: [], text: [] });
  const restDirty = useRef(true);
  // Until when the page counts as "still scrolling" (performance.now ms). While
  // it scrolls the words slide under him every frame, so re-dodging them made
  // him dart in a new direction every REST_MS and his fade flicker (owner
  // 2026-11-01: "he glitches when page moves fast"). He holds his course faded
  // instead, and makes one calm check once the page settles.
  const scrollQuiet = useRef(0);
  const restChk = useRef(0);
  const hitRef = useRef(null);
  const hitSt = useRef({ nodes: null, list: [], t: 0, fresh: false, dom: true, quiet: 0, prev: null, prevT: 0, spd: 0 });
  const relocUntil = useRef(0);
  const relocT = useRef(0);
  const redPos = useRef(null);
  pathRef.current = pathname;
  openRef.current = open;
  reducedRef.current = reduced;
  eligibleRef.current = eligible;
  roamRef.current = roam;

  // Resting pose: idle while roaming, the sheet's current reply pose while open.
  const restPose = () => (openRef.current && holdRef.current) || "idle";

  // The arrival line: city flavored when wf_center maps to a served metro, else
  // generic. Picked once per page load so the bubble and the sheet agree.
  const getOpener = () => {
    if (!openerRef.current) {
      let raw = null;
      try { raw = localStorage.getItem(CENTER_KEY); } catch { /* ignore */ }
      openerRef.current = (santaNow() ? santaOpenerFor : openerFor)(raw, Math.floor(Math.random() * 6));
    }
    return openerRef.current;
  };

  // Outside coverage: the same law /api/rails uses (lib/railCoverage.js), read
  // from the same wf_center the feed uses. null whenever the feed is covered.
  const readGap = () => {
    let raw = null;
    try { raw = localStorage.getItem(CENTER_KEY); } catch { /* ignore */ }
    const st = coverageState(raw);
    const g = st.kind === "gap" ? st.gap : null;
    gapRef.current = g;
    unkRef.current = st.kind === "unknown" ? st : null;
    setGap(g);
    return g;
  };
  // Coverage talk never interrupts booking: quiet on the haunt page and for 10s after a booking tap.
  const coverQuiet = () => pathRef.current === HAUNT_PATH || pathRef.current.startsWith(HAUNT_PATH + "/") || isChristmasPath(pathRef.current) || Date.now() - bookTapAt.current < BOOK_QUIET_MS;
  const toldFor = (g) => { try { return !!g && sessionStorage.getItem(COVER_TOLD_KEY) === g.cell; } catch { return false; } };
  const markTold = (g) => { try { sessionStorage.setItem(COVER_TOLD_KEY, g.cell); } catch { /* ignore */ } };

  // ONLY called from a city button's onClick. Nothing else moves the feed.
  // Move the feed to a covered city. On the home page the app takes it in
  // place (wf:jump-city, handled by home.js); anywhere else, or if nothing
  // answered, store the city the way the app does and open the home page.
  const jumpTo = (opt, isNearest) => {
    if (!opt || !Number.isFinite(opt.lat) || !Number.isFinite(opt.lng)) return;
    track("boo_coverage_jump", { city: opt.slug, nearest: !!isNearest, miles: roundMiles(opt.mi), path: pathRef.current });
    const detail = { name: opt.label, lat: opt.lat, lng: opt.lng, handled: false };
    if (pathRef.current === "/") { try { window.dispatchEvent(new CustomEvent("wf:jump-city", { detail })); } catch { /* ignore */ } }
    closeSheetRef.current();
    if (detail.handled) {
      sayRef.current(santaNow() ? opt.name + SANTA.jumped : opt.name + "! Floated you over. Your picks are loading.", "cheer", 700);
      return;
    }
    try { localStorage.setItem(CENTER_KEY, JSON.stringify({ lat: opt.lat, lng: opt.lng, loc: opt.label, manual: true, ts: Date.now() })); } catch { /* ignore */ }
    try { window.location.assign("/"); } catch { /* ignore */ }
  };

  // Mount gate: season, reserved paths, session hide.
  useEffect(() => {
    let ok = false;
    const today = siteTodayStr();
    const flagOn = chatbotYearRoundOn();
    const useWayfind = chatbotUsesWayfind(flagOn, today);
    // Label and host come from one place; the flag only keeps the chat up past the season.
    setYearRoundChat(wayfindHostsChat(pathname, today, flagOn));
    try {
      ok = seasonFor(character) && !reservedPath(pathname) && !(character === "santa" && santaOffPath(pathname));
      if (useWayfind) ok = chatbotMounted({ flagOn, siteDate: today, path: pathname, character, hidden: false, reserved: reservedPath(pathname) });
      // Each character has its own hide key: hiding Boo never hides Santa.
      // The shared key covers a dismiss made after the Wayfind rename.
      if (ok) ok = (santa ? sessionStorage.getItem(SANTA_HIDE_KEY) : sessionStorage.getItem(HIDE_KEY)) !== "1";
      if (ok) ok = sessionStorage.getItem(WAYFIND_CHAT_HIDE_KEY) !== "1";
    } catch { ok = seasonFor(character) && !reservedPath(pathname) && !(character === "santa" && santaOffPath(pathname)); }
    setElig({ ok, ch: character, path: pathname });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // A different character on the next page: forget the other one's chat.
  const lastChar = useRef(character);
  useEffect(() => {
    if (lastChar.current === character) return;
    lastChar.current = character;
    openerRef.current = "";
    openerSpoken.current = false;
    wrapRef.current = false;
    turnRef.current = 0;
    setMsgs([]); setCards([]); setReserve(null); setWrapped(false); setDraft(""); setPose("idle");
  }, [character]);

  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReduced(mq.matches);
      const on = (e) => setReduced(e.matches);
      mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
      return () => { mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on); };
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { if (roam) { prefetch("idle"); prefetch("greet"); } }, [roam]);
  // Warm the reaction poses a few seconds in, once the page itself has loaded.
  useEffect(() => {
    if (!roam) return undefined;
    const t = window.setTimeout(() => { REACT_POSES.forEach((k) => prefetch(k)); }, 5000);
    return () => clearTimeout(t);
  }, [roam]);

  // Return visitors: count sessions in localStorage (once per tab session).
  useEffect(() => {
    try {
      let n = Number(localStorage.getItem(VISITS_KEY)) || 0;
      if (sessionStorage.getItem(VISITS_KEY) !== "1") {
        n += 1;
        localStorage.setItem(VISITS_KEY, String(n));
        sessionStorage.setItem(VISITS_KEY, "1");
      }
      returning.current = n >= 2;
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { if (eligible) track("boo_companion_shown", { path: pathname }); }, [eligible, character]); // eslint-disable-line react-hooks/exhaustive-deps

  const place = useCallback((x, y) => {
    const el = elRef.current;
    if (el) el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
  }, []);

  const bounds = () => {
    const vw = window.innerWidth, vh = window.innerHeight;
    return { minX: SIDE, maxX: Math.max(SIDE, vw - SIDE - SIZE), minY: TOP, maxY: Math.max(TOP, vh - BOTTOM - SIZE), vw, vh };
  };

  // Visible controls in the viewport as plain rects. One querySelectorAll plus
  // one rect read each, cached 120ms so several callers in a tick share it.
  const controlRects = (fresh) => {
    const c = ctlRef.current, now = performance.now();
    if (!fresh && c.t && now - c.t < 120) return c.list;
    const vw = window.innerWidth, vh = window.innerHeight, me = elRef.current, out = [], txt = [];
    const nodes = document.querySelectorAll(CONTROL_SEL + "," + READ_SEL);
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (me && me.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      if (r.width * r.height > vw * vh * 0.85) continue; // only a page sized link is a background, not a button
      try { if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue; } catch { /* ignore */ }
      const rect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      // Readable text (headings included, even though h1/h2 are also in CONTROL_SEL)
      // goes to the zero tolerance list; everything else is a control (15%).
      if (el.matches(READ_SEL)) {
        if (el.matches(BLOCK_TEXT) && !el.hasAttribute("data-boo-clear") && el.querySelector(READ_SEL)) continue;
        txt.push(rect);
      } else if (isPhotoCard(el, r)) continue; // the picture part of a card is a place to rest
      else out.push(rect);
    }
    // THE WORDS THEMSELVES (owner 2026-11-01, measured live: Santa parked on the
    // "Ask Santa" button label and on a card title, because those words sit in
    // buttons and divs the selectors above do not treat as text). Every visible
    // text node in the viewport adds its glyph boxes, so a word counts wherever
    // it lives. Text inside him (his bubble, his sheet) is skipped.
    try {
      const NF = window.NodeFilter;
      // Elements wholly off screen are rejected with their whole subtree, so the
      // walk only touches what is in view (a long list costs the same as a short one).
      const walker = document.createTreeWalker(document.body, NF.SHOW_TEXT | NF.SHOW_ELEMENT, {
        acceptNode: (n) => {
          if (me && (n === me || me.contains(n))) return NF.FILTER_REJECT;
          if (n.nodeType === 1) {
            const er = n.getBoundingClientRect();
            const off = er.bottom <= 0 || er.top >= vh || er.right <= 0 || er.left >= vw;
            // display:contents and other zero boxes still hold visible children: only reject a real box that is off screen.
            return off && er.width > 0 && er.height > 0 && getComputedStyle(n).position !== "fixed" ? NF.FILTER_REJECT : NF.FILTER_SKIP;
          }
          return n.nodeValue && n.nodeValue.trim() ? NF.FILTER_ACCEPT : NF.FILTER_REJECT;
        },
      });
      const rg = document.createRange();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const pe = n.parentElement;
        if (!pe) continue;
        const pr = pe.getBoundingClientRect();
        if (pr.bottom <= 0 || pr.top >= vh || pr.right <= 0 || pr.left >= vw || pr.width < 2 || pr.height < 2) continue;
        rg.selectNodeContents(n);
        const lines = rg.getClientRects();
        for (let j = 0; j < lines.length; j++) {
          const q = lines[j];
          if (q.width < 3 || q.height < 3 || q.bottom <= 0 || q.top >= vh) continue;
          txt.push({ left: q.left, top: q.top, right: q.right, bottom: q.bottom });
        }
      }
    } catch { /* ignore */ }
    c.t = now; c.list = out; c.text = txt;
    return out;
  };
  // A card sized link that carries a picture (see PHOTO_CARD_MIN_W). Taps on him
  // over it still reach the card (HIT_SEL keeps every a[href], so the hit button
  // stays off there and underTap hands the tap to the card).
  const isPhotoCard = (el, r) => {
    if (el.tagName !== "A" || r.width < PHOTO_CARD_MIN_W || r.height < PHOTO_CARD_MIN_H) return false;
    try { return !!el.querySelector("img,picture,video,[data-photo],[style*='background-image']"); } catch { return false; }
  };
  // Controls and text, read together from one cache.
  const restLists = (fresh) => { const ctl = controlRects(fresh); return [ctl, ctlRef.current.text || []]; };
  // Tap safety. Everything of his ignores pointers in CSS, always. Only the 44px
  // hit button can take a tap, and it is switched on (data-tap) only after a
  // fresh rect pass shows its padded box overlaps no control. Every move
  // switches it off first (hitDisarm), a scroll, resize or page mutation
  // switches it off at once, and the rect list is re-read at most every HIT_MS.
  const hitSet = (on) => {
    const b = hitRef.current;
    if (!b) return;
    if (on) { if (b.getAttribute("data-tap") !== "1") b.setAttribute("data-tap", "1"); }
    else if (b.hasAttribute("data-tap")) b.removeAttribute("data-tap");
  };
  const hitDisarm = () => { hitSt.current.fresh = false; hitSet(false); };
  const hitRead = (now) => {
    const c = hitSt.current, vw = window.innerWidth, vh = window.innerHeight, me = elRef.current;
    if (c.dom || !c.nodes) { c.nodes = Array.prototype.slice.call(document.querySelectorAll(HIT_SEL)); c.dom = false; }
    const out = [];
    for (let i = 0; i < c.nodes.length; i++) {
      const el = c.nodes[i];
      if (!el.isConnected || (me && me.contains(el))) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      if (r.width * r.height > vw * vh * 0.85 && !el.matches(HEADER_SEL)) continue; // only a truly page sized wrapper is a background; big tiles and cards still block the hit
      out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
    c.list = out; c.t = now; c.fresh = true;
  };
  // Blocked for a while with nothing to say: while he rests, glide to the nearest
  // spot where the hit button would be tappable (padded box touches no control).
  // Nothing found means he stays; the hit stays off, never on over a control.
  const seekTappable = () => {
    const c = hitSt.current, g = seg.current;
    if (!g || g.pause <= 0 || g.say || reducedRef.current || openRef.current || !c.fresh || !flipRef.current) return;
    const b = bounds(), cur = posRef.current, o = (SIZE - HIT) / 2, pad = HIT_PAD + 6;
    let best = null, bd = 1e9;
    for (let x = 2; x <= b.vw - SIZE - 2; x += 12) {
      for (let y = b.minY; y <= b.maxY; y += 12) {
        const d = Math.hypot(x - cur.x, y - cur.y);
        if (d >= bd || touchesAny(rectOf(x + o - pad, y + o - pad, HIT + pad * 2, HIT + pad * 2), c.list)) continue;
        bd = d; best = { x, y };
      }
    }
    if (!best) return;
    const dir = best.x - cur.x;
    if (Math.abs(dir) > 20) { facing.current = dir > 0 ? 1 : -1; flipRef.current.style.transform = facing.current > 0 ? "scaleX(1)" : "scaleX(-1)"; }
    seg.current = { x0: cur.x, y0: cur.y, x1: best.x, y1: best.y, t: 0, dur: Math.max(0.4, bd / rand(80, 130)), pause: 0, target: null, free: false };
    hitDisarm();
  };
  // Called every frame while he drifts (cheap math on the cached list) and every
  // HIT_MS otherwise. Reads layout only when the cached list is HIT_MS old.
  const hitTick = () => {
    const b = hitRef.current;
    if (!b) return;
    const now = performance.now(), c = hitSt.current;
    if (openRef.current || document.hidden || relocUntil.current > Date.now() || now < c.quiet) { c.fresh = false; hitSet(false); return; }
    const p = reducedRef.current ? (redPos.current || corner()) : posRef.current;
    if (!p) { hitSet(false); return; }
    if (now - c.t >= HIT_MS || c.dom) { c.fresh = false; hitRead(now); }
    if (!c.fresh) { hitSet(false); return; }
    // Speed from the last two positions: the box is padded by where he can get in HIT_LEAD s.
    if (c.prev && now > c.prevT) c.spd = Math.hypot(p.x - c.prev.x, p.y - c.prev.y) / ((now - c.prevT) / 1000);
    c.prev = { x: p.x, y: p.y }; c.prevT = now;
    const pad = HIT_PAD + Math.min(120, c.spd) * HIT_LEAD + Math.min(120, c.spd) * (now - c.t) / 1000;
    const o = (SIZE - HIT) / 2;
    const box = rectOf(p.x + o - pad, p.y + o - pad, HIT + pad * 2, HIT + pad * 2);
    const clear = !touchesAny(box, c.list);
    hitSet(clear);
    if (clear) c.blockedAt = 0;
    else if (!c.blockedAt) c.blockedAt = now;
    else if (now - c.blockedAt > 2500 && now > (c.seekAt || 0)) { c.seekAt = now + 6000; seekTappable(); }
  };
  const passCheck = () => hitTick();
  // Anything that can move a control under him switches the hit off first, then
  // the next tick re-verifies from a fresh read: scroll (any scroller), resize,
  // rotate, and page mutations outside his own subtree.
  useEffect(() => {
    if (!roam) return undefined;
    const c = hitSt.current;
    const off = (quietMs) => { restDirty.current = true; c.fresh = false; c.dom = true; if (quietMs) c.quiet = performance.now() + quietMs; hitSet(false); };
    const onScroll = (e) => { const t = e && e.target; if (t && t.closest && t.closest(".boo-c,.boo-s-back")) return; scrollQuiet.current = performance.now() + SCROLL_SETTLE_MS; off(140); };
    const onResize = () => off(200);
    let mo = null;
    try {
      mo = new MutationObserver((list) => {
        for (let i = 0; i < list.length; i++) {
          const t = list[i].target, el = t && t.nodeType === 1 ? t : t && t.parentElement;
          if (!el || (el.closest && el.closest(".boo-c,.boo-ring,.boo-s-back"))) continue;
          if (list[i].type === "attributes" && list[i].attributeName === "data-boo-touch") continue;
          off(0);
          return;
        }
      });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open", "aria-expanded", "disabled", "href"] });
    } catch { /* ignore */ }
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    const iv = window.setInterval(hitTick, HIT_MS);
    hitTick();
    return () => {
      clearInterval(iv);
      if (mo) mo.disconnect();
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [roam]); // eslint-disable-line react-hooks/exhaustive-deps
  // Reduced motion: the bottom left gutter, lifted until nothing pressable
  // (bottom nav, sticky CTA, page buttons) is under him.
  const settleReduced = () => {
    if (!elRef.current) return;
    const b = bounds(), [list, txt] = restLists(true);
    // Bottom left gutter first, lifted until clear of controls AND text; the same
    // tiers as roaming (gutter, grid, tucked at the edge) when the corner is words.
    const sp = pickClearSpot(SIZE, b, list, { x: b.minX, y: b.maxY }, rand, 0, MAX_COVER, null, txt);
    redPos.current = { x: sp.x, y: sp.y };
    place(sp.x, sp.y);
    passCheck(redPos.current);
  };
  // He is about to pause, speak, play a bit or zap: if he covers more than 15%
  // of any control, slide him to clear space first (8 random tries, else the
  // nearest side gutter). Returns true when he moved.
  const relocateIfCovered = (need) => {
    if (openRef.current || !elRef.current) return false;
    if (reducedRef.current) { const before = redPos.current; settleReduced(); return !!before && (before.x !== redPos.current.x || before.y !== redPos.current.y); }
    const cur = posRef.current, [list, txt] = restLists(true), b = bounds();
    // need = { bw, bh }: a bubble is about to show, so its box must be clear too.
    const bubbleOk = (x, y) => !need || !!bubbleSideIfClear(x, y, SIZE, need.bw, need.bh, { v: y < 150 ? "below" : "above", h: x + SIZE / 2 > b.vw / 2 ? "left" : "right" }, list, b.vw, b.vh, txt);
    if (isClear(cur.x, cur.y, SIZE, list, MAX_COVER, txt) && bubbleOk(cur.x, cur.y)) { passCheck(cur); return false; }
    // Him off the words matters more than his bubble: if no spot fits both, drop the bubble condition.
    let sp = pickClearSpot(SIZE, b, list, cur, rand, 8, MAX_COVER, bubbleOk, txt);
    if (!sp.strict) sp = pickClearSpot(SIZE, b, list, cur, rand, 8, MAX_COVER, null, txt);
    if (sp.x === cur.x && sp.y === cur.y) { passCheck(cur); return false; }
    posRef.current = { x: sp.x, y: sp.y };
    const el = elRef.current;
    // A gentle slide, not a jump: the time grows with the distance (calm, owner 2026-11-03).
    const slideMs = Math.round(Math.max(600, Math.min(2200, (Math.hypot(sp.x - cur.x, sp.y - cur.y) / CALM_REACT_SPEED) * 1000)));
    el.style.transition = "transform " + slideMs + "ms ease-in-out";
    place(sp.x, sp.y);
    relocUntil.current = Date.now() + slideMs + 60;
    hitDisarm();
    clearTimeout(relocT.current);
    relocT.current = window.setTimeout(() => { if (el) el.style.transition = ""; }, slideMs + 80);
    seg.current = { x0: sp.x, y0: sp.y, x1: sp.x, y1: sp.y, t: 0, dur: 1, pause: 0.3, target: null, free: false };
    restDirty.current = false;
    passCheck(posRef.current);
    return true;
  };
  useEffect(() => () => clearTimeout(relocT.current), []);
  // He just arrived somewhere to rest: if that covers a control, glide on to
  // clear space instead of pausing there. True when a new leg started.
  const parkClear = () => {
    const cur = posRef.current, [list, txt] = restLists(true);
    restDirty.current = false;
    if (isClear(cur.x, cur.y, SIZE, list, MAX_COVER, txt)) return false;
    const sp = pickClearSpot(SIZE, bounds(), list, cur, rand, 8, MAX_COVER, null, txt);
    const dist = Math.max(1, Math.hypot(sp.x - cur.x, sp.y - cur.y));
    const dir = sp.x - cur.x;
    if (Math.abs(dir) > 20 && flipRef.current) { facing.current = dir > 0 ? 1 : -1; flipRef.current.style.transform = facing.current > 0 ? "scaleX(1)" : "scaleX(-1)"; }
    seg.current = { x0: cur.x, y0: cur.y, x1: sp.x, y1: sp.y, t: 0, dur: dist / rand(70, 120), pause: 0, target: null, free: false };
    hitDisarm();
    return true;
  };
  // Bubble side with no control under it, flipped to the other side or above/below when needed.
  const sideFor = (text) => {
    const cur = reducedRef.current ? corner() : posRef.current;
    const b = bounds(), [ctl, txt] = restLists(true);
    const { bw, bh } = estimateBubble(text);
    const pref = { v: cur.y < 150 ? "below" : "above", h: cur.x + SIZE / 2 > b.vw / 2 ? "left" : "right" };
    return chooseBubbleSide(cur.x, cur.y, SIZE, bw, bh, pref, ctl, b.vw, b.vh, txt);
  };
  const freeBounds = (b) => ({ minX: b.minX, maxX: b.maxX, minY: 0, maxY: Math.max(0, b.vh - SIZE - 8) });
  // A tap meant for a control under him: hand it over instead of opening the chat.
  const underTap = (e) => {
    try {
      const me = elRef.current;
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => !(me && me.contains(n)) && n.closest && n.closest(CONTROL_SEL));
      if (hit) { window.__booBackstop = (window.__booBackstop || 0) + 1; hit.closest(CONTROL_SEL).click(); return true; }
    } catch { /* ignore */ }
    return false;
  };

  // Touch targets: one querySelectorAll per hop, a few random probes for one that
  // is fully on screen and has a clear spot beside it. Never an input the
  // visitor is in, never inside the sheet.
  const pickTarget = () => {
    const list = document.querySelectorAll(TOUCH_SEL);
    if (!list.length) return null;
    const vw = window.innerWidth, vh = window.innerHeight, ae = document.activeElement;
    const b = freeBounds(bounds());
    let ctl = null, txt = null;
    for (let i = 0; i < 12; i++) {
      const el = list[Math.floor(Math.random() * list.length)];
      if (el === ae || (el.tagName === "INPUT" && ae && ae.tagName === "INPUT")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > vh - 4 || r.left < 0 || r.right > vw) continue;
      if (!ctl) [ctl, txt] = restLists(true);
      // Perch on a bulb or the wordmark, but only where that is not on words.
      if (el.matches(PERCH_SEL)) { const ps = perchSpot(r, SIZE, b, ctl, MAX_COVER, txt); if (ps) return { el, r, spot: ps }; }
      const spot = besideSpot(r, SIZE, b, ctl, MAX_COVER, txt);
      if (spot) return { el, r, spot };
    }
    return null;
  };
  const touchTarget = useCallback((el) => {
    try {
      if (!el || !el.isConnected || openRef.current || reducedRef.current) return;
      const ae = document.activeElement;
      const isInput = el.tagName === "INPUT";
      if (isInput && ae && ae.tagName === "INPUT") return;
      const st = touchSt.current;
      const on = (t, delay) => {
        st.timers.push(window.setTimeout(() => {
          try {
            if (!t.matches(KNOWN_TOUCH)) { ringAround(t, st); return; }
            if (t.classList.contains("boo-bulb")) t.style.setProperty("--bc", getComputedStyle(t).backgroundColor);
            t.setAttribute("data-boo-touch", "1");
            st.els.add(t);
            st.timers.push(window.setTimeout(() => { t.removeAttribute("data-boo-touch"); st.els.delete(t); }, TOUCH_MS));
          } catch { /* ignore */ }
        }, delay));
      };
      on(el, 0);
      if (el.classList.contains("boo-bulb")) {
        // Ripple outward to the neighbours.
        let a = el.previousElementSibling, b = el.nextElementSibling;
        for (let d = 1; d <= 4; d++) {
          if (a && a.classList.contains("boo-bulb")) on(a, d * 110);
          if (b && b.classList.contains("boo-bulb")) on(b, d * 110);
          a = a && a.previousElementSibling; b = b && b.nextElementSibling;
        }
      }
      if (isInput) {
        const prev = el.getAttribute("placeholder");
        const swapPh = santaNow() ? SANTA.searchPlaceholder : SPOOKY_PLACEHOLDER;
        el.setAttribute("placeholder", swapPh);
        st.timers.push(window.setTimeout(() => {
          try { if (el.getAttribute("placeholder") === swapPh) { if (prev == null) el.removeAttribute("placeholder"); else el.setAttribute("placeholder", prev); } } catch { /* ignore */ }
        }, TOUCH_MS));
      }
      // Poke first, then the happy cheer. Hovering a photo is the orb pose,
      // the search bar is swiping, and the Go to Wayfind button is eureka.
      const cl = el.classList;
      if (cl.contains("boo-bulb")) { zapRef.current(); return; }
      if (el.matches(TICKET_SEL) && Math.random() < 0.35) st.timers.push(window.setTimeout(() => reactRef.current("peekTicket", { pose: "sales" }), 350));
      const first = cl.contains("boo-photo") ? "orb" : isInput ? "swipe" : cl.contains("boo-goto") ? "up" : "poke";
      setPose(first);
      if (first === "poke") st.timers.push(window.setTimeout(() => setPose("cheer"), 450));
      st.timers.push(window.setTimeout(() => setPose(restPose()), TOUCH_MS + 200));
    } catch { /* ignore */ }
  }, []);
  const zapRef = useRef(() => {});
  const reactRef = useRef(() => false);
  const touchRef = useRef(touchTarget);
  touchRef.current = touchTarget;
  useEffect(() => () => {
    const st = touchSt.current;
    st.timers.forEach(clearTimeout);
    st.timers = [];
    st.els.forEach((t) => { try { t.removeAttribute("data-boo-touch"); } catch { /* ignore */ } });
    st.els.clear();
    st.rings.forEach((d) => { try { d.remove(); } catch { /* ignore */ } });
    st.rings.clear();
  }, []);

  // Roaming: hop between random waypoints anywhere in the safe box with eased
  // legs, varying speed, pauses, and now and then a dart to the far corner.
  const nextLeg = useCallback(() => {
    legRef.current += 1;
    hitDisarm(); // every move starts untappable; tappable again only after a fresh clear check
    const b = bounds();
    const from = posRef.current;
    let tx, ty, speed, target = null, free = false;
    // CALM (owner 2026-11-03: "I can't see him most of the time and he is going
    // everywhere on the page rapidly"). No racing over to poke things and no
    // corner darts: he drifts slowly to the next spot with no words under him
    // (the side gutter nearest him first, else tucked a little at the screen
    // edge, see booClear.pickClearSpot) and settles there for a while.
    {
      const [ctl, txt] = restLists(true);
      // First choice: a nearby spot with no words under him AND none along the
      // way (the path is sampled), so he never drifts across a line of text.
      let sp = null;
      for (let i = 0; i < 40 && !sp; i++) {
        const cx = Math.min(b.maxX, Math.max(b.minX, from.x + rand(-NEAR_LEG_PX, NEAR_LEG_PX)));
        const cy = Math.min(b.maxY, Math.max(b.minY, from.y + rand(-NEAR_LEG_PX, NEAR_LEG_PX)));
        if (Math.hypot(cx - from.x, cy - from.y) < 40) continue;
        let clear = true;
        for (let k = 1; k <= 6 && clear; k++) {
          const u = k / 6;
          clear = isClear(from.x + (cx - from.x) * u, from.y + (cy - from.y) * u, SIZE, ctl, MAX_COVER, txt);
        }
        if (clear) sp = { x: cx, y: cy };
      }
      // Otherwise the usual tiers (clear anywhere, side gutter, tucked a little at the edge).
      if (!sp) sp = pickClearSpot(SIZE, b, ctl, from, rand, 8, MAX_COVER, null, txt);
      tx = sp.x; ty = sp.y;
      // Already there: settle in place a little longer instead of wandering.
      if (Math.hypot(tx - from.x, ty - from.y) < 24) { tx = from.x; ty = from.y; }
      speed = rand(CALM_SPEED_MIN, CALM_SPEED_MAX);
    }
    tx = Math.min(b.vw - SIZE * (1 - TUCK_MAX), Math.max(-SIZE * TUCK_MAX, tx));
    ty = free ? Math.min(Math.max(0, b.vh - SIZE - 8), Math.max(0, ty)) : Math.min(b.maxY, Math.max(b.minY, ty));
    const dist = Math.max(1, Math.hypot(tx - from.x, ty - from.y));
    const dir = tx - from.x;
    if (Math.abs(dir) > 20) {
      const f = dir > 0 ? 1 : -1;
      if (f !== facing.current && flipRef.current) { facing.current = f; flipRef.current.style.transform = f > 0 ? "scaleX(1)" : "scaleX(-1)"; }
    }
    const darting = speed > 200;
    const el = elRef.current;
    if (el) { el.dataset.dart = darting ? "1" : ""; el.style.setProperty("--tdir", String(facing.current)); }
    seg.current = { x0: from.x, y0: from.y, x1: tx, y1: ty, t: 0, dur: dist / speed, pause: 0, target, free };
  }, []);

  // Corner spot for reduced motion.
  const corner = useCallback(() => {
    if (redPos.current) return redPos.current;
    const b = bounds();
    return { x: b.minX, y: b.maxY };
  }, []);

  const drifting = roam && !reduced && !open && !bubble && !antic;
  driftRef.current = drifting;

  // One place that puts a line in the bubble: picks the side with room, owns
  // the hide timer, and records when he last spoke so reactions keep a gap.
  const showBubble = useCallback((text, ms, must) => {
    const need = estimateBubble(text);
    relocateIfCovered(need);
    // Owner 2026-10-30: he never talks in front of text. An unprompted line
    // with no clear side (a packed phone screen) is skipped, not laid over the
    // menu or a heading; he will find a clear moment for the next one. A tap on
    // him (zapBoo) still always answers.
    // `must`: the out-of-coverage explanation, which the owner wants every
    // visitor to see, still shows on the least covered side.
    if (!must) {
      const cur = reducedRef.current ? corner() : posRef.current, b = bounds();
      const pref = { v: cur.y < 150 ? "below" : "above", h: cur.x + SIZE / 2 > b.vw / 2 ? "left" : "right" };
      // controlRects returns controls only; readable words are the second list.
      // A clear side means both, or the line would land on a heading.
      const [ctl, txt] = restLists(true);
      if (!bubbleSideIfClear(cur.x, cur.y, SIZE, need.bw, need.bh, pref, ctl, b.vw, b.vh, txt)) { track("boo_line_skipped_no_room", { path: pathRef.current }); return; }
    }
    const { v, h } = sideFor(text);
    clearTimeout(bubbleT.current);
    lastSay.current = Date.now();
    setBubble({ text, v, h, key: lastSay.current });
    bubbleT.current = window.setTimeout(() => { bubbleT.current = 0; setBubble(null); setPose(restPose()); }, ms || readMs(text));
  }, [corner]); // eslint-disable-line react-hooks/exhaustive-deps
  const sayRef = useRef(() => {});
  sayRef.current = (text, p, delay) => {
    const go = () => {
      if (openRef.current || !roamRef.current) return;
      if (p) { prefetch(p); setPose(p); }
      showBubble(text);
    };
    if (delay) window.setTimeout(go, delay); else go();
  };
  useEffect(() => () => clearTimeout(bubbleT.current), []);

  // Reactions: he notices what the visitor does. Every kind has a per page
  // limit, all of them share a cap and a quiet gap, nothing fires while the
  // sheet is open, the tab is hidden or the visitor is typing, and with
  // reduced motion he speaks from his corner without flying anywhere.
  const react = useCallback((kind, opts) => {
    const o = opts || {};
    if (!roamRef.current || openRef.current || typeof document === "undefined" || document.hidden) return false;
    if (zapT.current.length || pendingRef.current) return false;
    if (Date.now() - lastSay.current < (DIRECT[kind] ? DIRECT_GAP : REACT_GAP) || reactN.current >= REACT_MAX) return false;
    if ((reactKinds.current[kind] || 0) >= (REACT_LIMIT[kind] || 1)) return false;
    const ae = document.activeElement;
    if (kind !== "search" && ae && (ae.tagName === "TEXTAREA" || (ae.tagName === "INPUT" && ae.type !== "checkbox" && ae.type !== "radio"))) return false;
    const text = pickLine(kind, usedLines.current, Math.random, santaNow() ? SANTA_REACT_LINES : undefined);
    if (!text) return false;
    reactKinds.current[kind] = (reactKinds.current[kind] || 0) + 1;
    reactN.current += 1;
    lastSay.current = Date.now();
    gagBump.current();
    track("boo_companion_react", { kind, path: pathRef.current });
    // Load the poses this reaction shows before he needs them, or he flashes
    // invisible while a pose image is still downloading.
    prefetch("poke"); prefetch("cheer");
    if (o.pose) prefetch(o.pose);
    const el = o.el;
    if (el && el.isConnected && !reducedRef.current && driftRef.current) {
      // Whoosh over to it, light it up, then say the line.
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const b0 = bounds();
      // Beside it, never on it: the visitor's finger or cursor is right there.
      const [rc, rt] = restLists(true);
      const spot = r.bottom > 0 && r.top < vh ? besideSpot(r, SIZE, freeBounds(b0), rc, MAX_COVER, rt) : null;
      // Calm (owner 2026-11-03): only drift over when it is close; far away he
      // just says the line where he is instead of racing across the page.
      const near = spot && Math.hypot(spot[0] - posRef.current.x, spot[1] - posRef.current.y) <= REACT_NEAR_PX;
      if (spot && near) {
        const b = b0;
        const from = posRef.current;
        const [tx, ty] = spot;
        const dir = tx - from.x;
        if (Math.abs(dir) > 20 && flipRef.current) {
          facing.current = dir > 0 ? 1 : -1;
          flipRef.current.style.transform = facing.current > 0 ? "scaleX(1)" : "scaleX(-1)";
        }
        const dist = Math.max(1, Math.hypot(tx - from.x, ty - from.y));
        const darting = false;
        if (elRef.current) { elRef.current.dataset.dart = darting ? "1" : ""; elRef.current.style.setProperty("--tdir", String(facing.current)); }
        seg.current = { x0: from.x, y0: from.y, x1: tx, y1: ty, t: 0, dur: Math.max(0.6, dist / CALM_REACT_SPEED), pause: 0, target: el, free: true, say: { text, pose: o.pose } };
        hitDisarm();
        return true;
      }
    }
    if (o.antic) {
      const wait = playAntic(o.antic);
      const travel = o.antic === "peekaboo" || o.antic === "zoomies";
      sayRef.current(text, o.pose, travel ? wait : 0);
    } else sayRef.current(text, o.pose, 0);
    return true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  reactRef.current = react;

  // The rAF loop only runs while he is actually drifting and the tab is visible.
  useEffect(() => {
    if (!roam) return;
    if (!drifting) {
      const p = reduced ? corner() : null;
      if (p) { place(p.x, p.y); }
      return;
    }
    let alive = true;
    const frame = (ts) => {
      if (!alive) return;
      const dt = lastTs.current ? Math.min(0.1, (ts - lastTs.current) / 1000) : 0;
      lastTs.current = ts;
      let g = seg.current;
      if (!g) { nextLeg(); g = seg.current; }
      if (relocUntil.current > Date.now()) {
        // sliding to clear space: leave him alone until he lands
      } else if (holdUntil.current > Date.now() && !g.say) {
        // A desktop cursor is close: hold still so he is easy to click.
        setLean(0);
      } else if (g.pause > 0) {
        setLean(0);
        // Resting is the only time he can be "in front of text": the page scrolls or
        // changes under him while he waits. Re-check (cheap: only after a scroll,
        // resize or page change, at most every REST_MS) and glide off the words.
        const nowMs = performance.now();
        if (restDirty.current && nowMs >= scrollQuiet.current && nowMs - restChk.current >= REST_MS && !g.say) {
          restChk.current = nowMs;
          if (parkClear()) { rafRef.current = requestAnimationFrame(frame); return; }
        }
        g.pause -= dt;
        if (g.pause <= 0) nextLeg();
      } else {
        g.t += dt;
        const u = Math.min(1, g.t / g.dur);
        const e = u * u * (3 - 2 * u);
        const b = bounds();
        // A leg that starts or ends tucked at the screen edge (see pickClearSpot) may leave the safe box.
        const xlo = Math.min(b.minX, g.x0, g.x1), xhi = Math.max(b.maxX, g.x0, g.x1);
        const x = Math.min(xhi, Math.max(xlo, g.x0 + (g.x1 - g.x0) * e));
        const yy = g.y0 + (g.y1 - g.y0) * e;
        const y = g.free ? Math.min(Math.max(0, b.vh - SIZE - 8), Math.max(0, yy)) : Math.min(b.maxY, Math.max(b.minY, yy));
        setLean(dt > 0 ? Math.max(-3, Math.min(3, ((x - posRef.current.x) / dt) / 45)) : leanRef.current);
        posRef.current = { x, y };
        place(x, y);
        // Cached rect math every frame; the layout read inside is throttled to HIT_MS.
        hitTick();
        if (u >= 1) {
          if (elRef.current) elRef.current.dataset.dart = "";
          const touched = !!g.target;
          if (touched) { touchRef.current(g.target); g.target = null; }
          if (g.say) { const s = g.say; g.say = null; sayRef.current(s.text, s.pose, 280); }
          else if (touched) { if (!parkClear()) g.pause = TOUCH_MS / 1000; } // the 1.2s reaction, then he leaves (unless the page moved him onto words)
          else if (!parkClear()) {
            // Settle, and show some personality while he rests (half the time).
            g.pause = rand(REST_MIN_S, REST_MAX_S);
            if (Math.random() < 0.5) window.setTimeout(() => { try { playAnticRef.current(); } catch { /* ignore */ } }, 600);
          }
        }
      }
      // Wherever he is right now (flying across, sliding clear, holding still):
      // if he is over words, fade so they stay readable. Lists re-read at most
      // every 150ms; the overlap math runs on the cached rects.
      rafRef.current = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!rafRef.current && !document.hidden) {
        lastTs.current = 0;
        if (!seg.current) { const b = bounds(); posRef.current = { x: rand(b.minX, b.maxX), y: rand(b.minY, b.maxY) }; }
        place(posRef.current.x, posRef.current.y);
        rafRef.current = requestAnimationFrame(frame);
      }
    };
    const stop = () => { if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; } };
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", vis);
    start();
    return () => { alive = false; stop(); document.removeEventListener("visibilitychange", vis); if (elRef.current) elRef.current.dataset.dart = ""; setLean(0); };
  }, [roam, drifting, reduced, place, nextLeg, corner]);

  // Keep the reduced motion spot in the corner on resize.
  useEffect(() => {
    if (!roam || !reduced) { redPos.current = null; return undefined; }
    let t = 0;
    const on = () => { clearTimeout(t); t = window.setTimeout(() => { try { settleReduced(); } catch { /* ignore */ } }, 250); };
    settleReduced();
    const iv = window.setInterval(on, 1500); // late loading cards and sticky bars
    window.addEventListener("resize", on);
    document.addEventListener("scroll", on, { passive: true, capture: true });
    return () => { clearTimeout(t); clearInterval(iv); window.removeEventListener("resize", on); document.removeEventListener("scroll", on, true); };
  }, [roam, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  // Parked (bubble or bit playing): the page may scroll under him, so look
  // again every 300ms and slide clear if he ends up on a control.
  useEffect(() => {
    if (!roam || reduced || open || !(bubble || antic)) return undefined;
    const iv = window.setInterval(() => {
      if (relocateIfCovered(bubble ? estimateBubble(bubble.text) : undefined) && bubble) { const s2 = sideFor(bubble.text); setBubble((bb) => (bb && (bb.v !== s2.v || bb.h !== s2.h) ? { ...bb, v: s2.v, h: s2.h } : bb)); }
    }, 300);
    return () => clearInterval(iv);
  }, [roam, reduced, open, bubble, antic]); // eslint-disable-line react-hooks/exhaustive-deps

  // Antics: small keyframe bits of business. Travel ones read the current spot.
  const playAnticRef = useRef(() => 0);
  const playAntic = useCallback((name) => {
    if (reducedRef.current) return 0;
    // Anything outside the calm set (zoomies, peekaboo, shiver), even when asked
    // for by name or picked by the AI, becomes a calm one.
    const n = CALM_ANTICS.indexOf(name) >= 0 ? name : CALM_ANTICS[Math.floor(Math.random() * CALM_ANTICS.length)];
    relocateIfCovered();
    const el = elRef.current;
    if (el) {
      const b = bounds();
      const x = posRef.current.x;
      el.style.setProperty("--zx", (x + SIZE / 2 < b.vw / 2 ? b.maxX - x : b.minX - x) + "px");
      el.style.setProperty("--px", (x + SIZE / 2 < b.vw / 2 ? -(x + SIZE / 2) : (b.vw - x - SIZE / 2)) + "px");
    }
    clearTimeout(anticTimer.current);
    setAntic({ name: n, key: Date.now() });
    const ap = ANTIC_POSE[n] || "idle";
    prefetch(ap);
    setPose(ap);
    anticTimer.current = window.setTimeout(() => { setAntic(null); setPose(restPose()); }, ANTIC_MS[n]);
    return ANTIC_MS[n];
  }, []);
  playAnticRef.current = playAntic;
  useEffect(() => () => clearTimeout(anticTimer.current), []);

  // Zap: a bulb touch shocks him. 500ms jolt in the panic pose with sparks, then
  // smoke, a 300ms settle into the sheepish grin and a one liner, then he roams on.
  const stopZap = useCallback(() => {
    zapT.current.forEach(clearTimeout);
    zapT.current = [];
  }, []);
  const zapBoo = useCallback(() => {
    if (openRef.current) return;
    stopZap();
    clearTimeout(anticTimer.current);
    const zaps = santaNow() ? SANTA_ZAP_LINES : ZAP_LINES;
    const fresh = zaps.filter((z) => !usedLines.current.has(z));
    const pool = fresh.length ? fresh : zaps;
    const text = pool[Math.floor(Math.random() * pool.length)];
    relocateIfCovered(estimateBubble(text));
    usedLines.current.add(text);
    prefetch("panic"); prefetch("nap");
    setAntic({ name: "zap", key: Date.now() });
    setZap("jolt");
    setPose("panic");
    const at = (ms, fn) => zapT.current.push(window.setTimeout(fn, ms));
    at(500, () => { setZap("settle"); setPose("nap"); clearTimeout(bubbleT.current); lastSay.current = Date.now(); const { v, h } = sideFor(text); setBubble({ text, v, h, key: lastSay.current }); });
    at(ZAP_MS, () => { zapT.current = []; setBubble(null); setAntic(null); setZap(null); setPose(restPose()); });
    track("boo_companion_zap", { path: pathRef.current });
  }, [stopZap]);
  zapRef.current = zapBoo;
  useEffect(() => () => { stopZap(); clearTimeout(lookT.current); clearTimeout(wigT.current); }, [stopZap]);

  // Idle charm: short transform only bits on a wrapper, never while the sheet is
  // open and never with reduced motion.
  const playLook = useCallback((name, force) => {
    if (openRef.current || reducedRef.current) return false;
    if (lookT.current && !force) return false;
    clearTimeout(lookT.current);
    setLook(name);
    lookT.current = window.setTimeout(() => { lookT.current = 0; setLook(null); }, LOOK_MS[name]);
    return true;
  }, []);
  const setLean = (deg) => {
    if (Math.abs(deg - leanRef.current) < 0.25 && !(deg === 0 && leanRef.current !== 0)) return;
    leanRef.current = deg;
    if (swayRef.current) swayRef.current.style.setProperty("--lean", deg.toFixed(1) + "deg");
  };

  // Curious look every 8 to 14s while he is idle roaming: double hop or a spin.
  useEffect(() => {
    if (!drifting) return;
    let t = 0;
    const go = () => { playLook(Math.random() < 0.5 ? "hop" : "spin"); t = window.setTimeout(go, rand(8000, 14000)); };
    t = window.setTimeout(go, rand(8000, 14000));
    return () => clearTimeout(t);
  }, [drifting, playLook]);
  // A little nod when a bubble appears.
  useEffect(() => { if (bubble && !open) playLook("nod"); }, [bubble]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gags: first after 6s, then every 40 to 70s; at most 6 per page view. The
  // first two are local (free), then every third calls gag mode, always with a
  // local fallback.
  useEffect(() => {
    if (!roam) return;
    gagCount.current = 0;
    shownGags.current = new Set();
    reactN.current = 0;
    reactKinds.current = {};
    usedLines.current = new Set();
    pageN.current += 1;
    const page = pageN.current;
    let timer = 0, showTimer = 0, dead = false;
    const schedule = (ms) => { clearTimeout(timer); timer = window.setTimeout(fire, ms); };
    // A reaction just spoke: push the next timed gag back so they never stack.
    gagBump.current = () => { if (!dead && gagCount.current > 0 && gagCount.current < 6) schedule(rand(25000, 40000)); };
    const localGag = () => {
      let hour = 12;
      try { hour = Math.floor(siteHourFloat()); } catch { /* ignore */ }
      const base = santaNow() ? SANTA_GAGS.concat(santaTimeLines(hour)) : gagPoolFor(pathRef.current).concat(timeLines(hour));
      const pool = base.filter((g) => !shownGags.current.has(g));
      if (!pool.length) return null;
      const text = pool[Math.floor(Math.random() * pool.length)];
      shownGags.current.add(text);
      return text;
    };
    const present = (text, name, src) => {
      if (dead || openRef.current) return;
      const wait = playAntic(name);
      const travel = name === "peekaboo" || name === "zoomies";
      const delay = travel ? wait : 0;
      showTimer = window.setTimeout(() => {
        if (dead || openRef.current) return;
        showBubble(text, undefined, src === "coverage");
        if (src !== "opener" && src !== "route" && !travel && Math.random() < 0.4) { prefetch("sassy"); setPose("sassy"); }
        track("boo_companion_gag", { path: pathRef.current, n: gagCount.current, source: src, antic: name });
      }, delay);
    };
    // Outside coverage: four lines, one at a time, then the normal gags resume.
    const coverSeq = (g) => {
      const lines = coverageLines(g);
      if (!lines.length) return false;
      markTold(g);
      openerSpoken.current = true;
      track("boo_coverage_shown", { path: pathRef.current, nearest: g.near.slug, miles: roundMiles(g.near.mi) });
      present(lines[0], "wave", "coverage");
      let at = readMs(lines[0]) + LINE_GAP;
      lines.slice(1).forEach((line, i) => {
        const last = i === lines.length - 2;
        seqT.current.push(window.setTimeout(() => {
          if (dead || openRef.current || coverQuiet()) return;
          const pp = last ? "up" : i === 1 ? "idle" : "talk";
          prefetch(pp); setPose(pp);
          showBubble(line, undefined, true);
        }, at));
        at += readMs(line) + LINE_GAP;
      });
      schedule(at + rand(40000, 70000));
      return true;
    };
    coverKick.current = () => { if (!dead) schedule(1500); };
    const fire = async () => {
      if (dead) return;
      if (openRef.current || document.hidden) { schedule(rand(8000, 15000)); return; }
      if (Date.now() - lastSay.current < 6000) { schedule(rand(6000, 9000)); return; }
      const g = readGap();
      if (g && !toldFor(g)) {
        if (coverQuiet()) { schedule(rand(8000, 12000)); return; }
        gagCount.current += 1; coverSeq(g); return;
      }
      if (gagCount.current >= 6) return;
      gagCount.current += 1;
      const n = gagCount.current;
      let text = null, name = ANTICS[Math.floor(Math.random() * ANTICS.length)], src = "local";
      const rLines = santaNow() ? SANTA_REACT_LINES : undefined;
      const back = n === 2 && returning.current ? pickLine("returning", usedLines.current, Math.random, rLines) : null;
      const routeTxt = santaNow() ? santaRouteLine(pathRef.current) : routeLine(pathRef.current);
      if (n === 1 && !openerSpoken.current) { openerSpoken.current = true; text = getOpener(); name = "wave"; src = "opener"; }
      else if (n === 1 && page > 1 && routeTxt) { text = routeTxt; name = "wave"; src = "route"; }
      else if (back) { returning.current = false; text = back; name = "wave"; src = "returning"; }
      else if (n >= 3 && n % 3 === 0) {
        try {
          const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const to = window.setTimeout(() => ctl && ctl.abort(), 4000);
          const res = await fetch(santaNow() ? SANTA_API : WAYFIND_HAUNT_API, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ mode: "gag", page: { path: pathRef.current, title: (document.title || "").slice(0, 120) } }),
            signal: ctl ? ctl.signal : undefined,
          });
          clearTimeout(to);
          const data = await res.json().catch(() => null);
          const g = data && typeof data.gag === "string" ? clean(data.gag) : "";
          if (res.ok && g && g.length <= 120) {
            text = g; src = data.source === "claude" ? "claude" : "server_fallback";
            if (ANTICS.indexOf(data.antic) >= 0) name = data.antic;
          }
        } catch { /* local fallback below */ }
      }
      if (dead) return;
      if (!text) text = localGag();
      if (!text) return;
      present(text, name, src);
      schedule(rand(40000, 70000));
    };
    schedule(page > 1 ? 2500 : 6000);
    return () => { dead = true; gagBump.current = () => {}; coverKick.current = () => {}; seqT.current.forEach(clearTimeout); seqT.current = []; clearTimeout(timer); clearTimeout(showTimer); clearTimeout(bubbleT.current); setBubble(null); setPose(restPose()); };
  }, [roam, pathname, corner, playAntic, showBubble]); // eslint-disable-line react-hooks/exhaustive-deps

  // The app stored a new center: re-read coverage, and if the visitor just
  // landed somewhere uncovered, let the gag loop explain it shortly.
  useEffect(() => {
    if (!eligible) return undefined;
    readGap();
    const on = () => { const g = readGap(); if (g && !toldFor(g)) coverKick.current(); };
    window.addEventListener("wf:center", on);
    return () => window.removeEventListener("wf:center", on);
  }, [eligible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Listeners for what the visitor does. All passive, scroll work is done once
  // per animation frame, hover only on a real mouse, nothing is ever blocked.
  useEffect(() => {
    if (!roam) return undefined;
    const fine = (() => { try { return window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch { return false; } })();
    let lastAct = Date.now(), lastSc = null, lastY = 0, lastT = 0, fast = 0, deep = false, ticking = false, pendSc = null;
    let hiddenAt = 0, hoverEl = null, hoverT = 0, moveT = 0, holdT = 0;
    const activity = () => { lastAct = Date.now(); };
    // The app shell scrolls its own box (.wf-scrollarea), other pages scroll the
    // document, so listen in the capture phase and read whichever box moved.
    // Small boxes (photo strips, sideways rails) are ignored.
    const onScroll = (e) => {
      activity();
      const tg = e.target;
      const sc = !tg || tg === document || tg === document.documentElement || tg === document.body ? document.scrollingElement || document.documentElement : tg;
      if (!sc || sc.clientHeight < window.innerHeight * 0.5) return;
      pendSc = sc;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const box = pendSc;
        if (!box) return;
        const y = box.scrollTop, t = performance.now(), vh = box.clientHeight;
        const docH = box.scrollHeight;
        if (box !== lastSc) { lastSc = box; lastY = y; lastT = t; deep = false; return; }
        const v = Math.abs(y - lastY) / Math.max(16, t - lastT) * 1000;
        lastY = y; lastT = t;
        fast = v > 3800 ? fast + 1 : 0;
        // No shiver here: a 1.5s side to side shake while the page is flying by
        // read as a glitch (owner 2026-11-01). He keeps the line, not the shake.
        if (fast >= 4) { fast = 0; reactRef.current("scrollFast", { pose: "panic" }); }
        if (y > vh * 1.5) deep = true;
        if (docH > vh * 2.2 && y + vh >= docH - 160) reactRef.current("bottom", { pose: "peek" });
        else if (deep && y < 80) { deep = false; reactRef.current("backTop", { pose: "up" }); }
      });
    };
    // Clicks on the things that matter. Never inside Boo or his chat.
    const onClick = (e) => {
      activity();
      const t = e.target && e.target.closest ? e.target : null;
      if (!t || t.closest(".boo-c,.boo-s-back")) return;
      if (t.closest(BOOKING_SEL)) bookTapAt.current = Date.now();
      const ticket = t.closest(TICKET_SEL);
      if (ticket) { reactRef.current("ticket", { pose: "cheer" }); return; }
      const btn = t.closest("button[aria-label]");
      const label = btn ? btn.getAttribute("aria-label") || "" : "";
      if (/^Save\s/.test(label)) reactRef.current("save", { pose: "cheer" });
      else if (/^Like\s/.test(label)) reactRef.current("like", { pose: "cheer" });
      else if (/^Not for me/.test(label)) reactRef.current("nope", { pose: "talk" });
      else if (/^Share\s/.test(label)) reactRef.current("share", { pose: "mega" });
    };
    const onFocus = (e) => {
      const t = e.target;
      if (fine && t && t.matches && t.matches(SEARCH_SEL)) reactRef.current("search", { pose: "swipe" });
    };
    // Mouse only: hover a ticket or a place for a beat and he flies over to it.
    const onOver = (e) => {
      if (!fine) return;
      const t = e.target && e.target.closest ? e.target : null;
      if (!t || t.closest(".boo-c,.boo-s-back")) return;
      const el = t.closest(TICKET_SEL) || t.closest(PLACE_SEL);
      if (el === hoverEl) return;
      clearTimeout(hoverT);
      hoverEl = el;
      if (!el) return;
      const kind = el.matches(TICKET_SEL) ? "hoverTicket" : "hoverPlace";
      hoverT = window.setTimeout(() => {
        if (hoverEl !== el) return;
        const card = kind === "hoverPlace" ? el.closest("li,article") || el : el;
        const r = card.getBoundingClientRect();
        const big = r.width * r.height > window.innerWidth * window.innerHeight * 0.45;
        reactRef.current(kind, { el: big ? el : card, pose: kind === "hoverTicket" ? "sales" : "orb" });
      }, HOVER_MS);
    };
    // Mouse only: when the cursor comes close he stops, turns to it and waves,
    // so he is easy to click instead of a moving target.
    const onMove = (e) => {
      activity();
      if (!fine || openRef.current) return;
      const now = Date.now();
      if (now - moveT < 90) return;
      moveT = now;
      const p = posRef.current;
      const cx = p.x + SIZE / 2, cy = p.y + SIZE / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) > 110) return;
      const wasHeld = holdUntil.current > now;
      holdUntil.current = now + 1400;
      if (!wasHeld) {
        const f = e.clientX >= cx ? 1 : -1;
        if (f !== facing.current && flipRef.current) { facing.current = f; flipRef.current.style.transform = f > 0 ? "scaleX(1)" : "scaleX(-1)"; }
        if (!reactRef.current("cursor", { pose: "greet" }) && driftRef.current) { prefetch("greet"); setPose("greet"); }
      }
      clearTimeout(holdT);
      holdT = window.setTimeout(() => { if (driftRef.current) setPose(restPose()); }, 1500);
    };
    const onCopy = () => { reactRef.current("copy", { pose: "sassy" }); };
    const onVis = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 10000) window.setTimeout(() => reactRef.current("welcomeBack", { antic: "wave", pose: "cheer" }), 700);
      hiddenAt = 0;
      activity();
    };
    // Gone quiet: he comes in for a peek. At most twice a page.
    const idle = window.setInterval(() => {
      if (document.hidden || openRef.current) { activity(); return; }
      if (Date.now() - lastAct > IDLE_MS && driftRef.current) {
        activity();
        reactRef.current("idle", { antic: "wave", pose: "peek" });
      }
    }, 4000);
    const opt = { passive: true };
    const optCap = { passive: true, capture: true };
    document.addEventListener("scroll", onScroll, optCap);
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerover", onOver, opt);
    document.addEventListener("pointermove", onMove, opt);
    document.addEventListener("pointerdown", activity, opt);
    document.addEventListener("keydown", activity, opt);
    document.addEventListener("copy", onCopy);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(idle); clearTimeout(hoverT); clearTimeout(holdT);
      holdUntil.current = 0;
      document.removeEventListener("scroll", onScroll, optCap);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerover", onOver, opt);
      document.removeEventListener("pointermove", onMove, opt);
      document.removeEventListener("pointerdown", activity, opt);
      document.removeEventListener("keydown", activity, opt);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [roam]); // eslint-disable-line react-hooks/exhaustive-deps

  const openSheet = useCallback((src, prompt) => {
    tappedRef.current = true;
    const newYears = newYearsPlannerDetail(pathRef.current, siteTodayStr());
    if (newYears) {
      track("boo_companion_open", { source: src || "tap", path: pathRef.current, to: "new_years" });
      openWayfindPlanner(newYears);
      return;
    }
    // After Christmas Day the button says Wayfind, so Wayfind answers, never Santa.
    if (wayfindHostsChat(pathRef.current, siteTodayStr(), chatbotYearRoundOn())) {
      track("boo_companion_open", { source: src || "tap", path: pathRef.current, to: "wayfind_thread" });
      openWayfindPlanner({
        surface: "wayfind_" + String(src || "tap").replace(/[^a-z0-9_-]/gi, "").slice(0, 24),
        voice: "wayfind",
        pathname: pathRef.current,
        ...(prompt ? { prompt: String(prompt).slice(0, 300) } : {}),
      });
      return;
    }
    // One Santa conversation (owner 2026-11-14): every Santa door (dock avatar, dock button, Ask Santa, the
    // proactive offer, a tap on Santa himself) opens the iMessage chat, where he plans trips AND books tables.
    // The legacy Santa sheet is never shown again; Boo (October) keeps his own sheet.
    if (santaNow()) {
      track("boo_companion_open", { source: src || "tap", path: pathRef.current, to: "santa_thread" });
      openWayfindPlanner({
        surface: "santa_" + String(src || "tap").replace(/[^a-z0-9_-]/gi, "").slice(0, 24),
        voice: "santa",
        pathname: pathRef.current,
        ...(prompt ? { prompt: String(prompt).slice(0, 300) } : {}),
      });
      return;
    }
    if (zapT.current.length) { stopZap(); setZap(null); setAntic(null); }
    clearTimeout(lookT.current); lookT.current = 0; setLook(null);
    setBubble(null);
    holdRef.current = "greet";
    prefetch("greet", true);
    setPose("greet");
    setOpen(true);
    track("boo_companion_open", { source: src || "tap", path: pathRef.current });
  }, [stopZap]);

  // Tap: a happy wiggle first, then the sheet.
  const onTap = () => {
    if (reducedRef.current || openRef.current || wigT.current) { openSheet("tap"); return; }
    playLook("wiggle", true);
    wigT.current = window.setTimeout(() => { wigT.current = 0; openSheet("tap"); }, 400);
  };

  const closeSheet = useCallback(() => {
    holdRef.current = null;
    setPose("idle");
    setOpen(false);
    setMsgs((m) => (m.some((x) => x.fresh) ? m.map((x) => (x.fresh ? { ...x, fresh: false } : x)) : m));
    // Focus goes back to the companion's chat launcher.
    try { const back = hitRef.current || document.querySelector(".wf-sd-chat"); if (back) back.focus({ preventScroll: true }); } catch { /* ignore */ }
  }, []);
  closeSheetRef.current = closeSheet;

  const send = useCallback(async (raw, source) => {
    const message = String(raw || "").trim().slice(0, 300);
    if (!message || pendingRef.current || wrapRef.current) return;
    if (maybeHandoffCompanionToPlanner(message, { santa: santaNow(), pathname: pathRef.current })) {
      setDraft("");
      closeSheet();
      return;
    }
    // App Store 5.1.2(i): ask once before typed text goes to an AI company.
    if (!(await ensureAiConsent({ surface: "companion" }))) return;
    pendingRef.current = true;
    setPending(true);
    setDraft("");
    setReserve(null);
    setMsgs((m) => m.concat([{ role: "user", text: message }]));
    turnRef.current += 1;
    const turn = turnRef.current;
    const started = Date.now();
    let source2 = "fallback", wrap = false;
    let visibility = false;
    try { visibility = bookingVisibilityOn(); } catch { visibility = false; }
    let point = null;
    try {
      // Off the Christmas page Santa searches Wayfind near the feed's center.
      if (santaNow()) {
        try {
          const c = JSON.parse(localStorage.getItem(CENTER_KEY) || "null");
          if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) point = { lat: c.lat, lng: c.lng };
        } catch { /* no point: the search still runs */ }
      }
      const res = await fetch(santaNow() ? santaApiFor(pathRef.current) : WAYFIND_HAUNT_API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, page: { path: pathRef.current, title: (document.title || "").slice(0, 120) }, turn, point, ...(visibility ? { bookingVisibility: true } : {}) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.reply) throw new Error("bad");
      source2 = data.source === "claude" ? "claude" : "fallback";
      wrap = !!data.wrap;
      if (santaNow()) {
        try {
          if (outcomeLoopOn()) {
            const recId = mintRecId();
            rememberOutcomeRec("santa", recId);
            const route = santaApiFor(pathRef.current) === SANTA_API ? "santa_chat" : "santa";
            const snapshot = data;
            import("../../lib/outcomeLoopClient.js").then((m) => {
              try {
                m.sendImpressions({
                  surface: "santa",
                  recId,
                  context: { route, provider: m.santaProvider(snapshot), cached: snapshot.cached === true, source: "santa" },
                  items: m.santaItems(snapshot, route === "santa_chat" ? "event" : "place"),
                }, { enabled: true });
              } catch (e) {}
            }).catch(() => {});
          }
        } catch (e) {}
      }
      setMsgs((m) => m.concat([{ role: "boo", text: clean(data.reply), fresh: true }]));
      playAntic(data.antic);
      setCards(Array.isArray(data.cards) ? data.cards.filter((c) => c && c.cta && c.cta.href).slice(0, 4) : []);
      // A table request: the brain may send reserve, or (any brain) the shared reader finds it. Only dates and a party, never a name.
      let intent = data.reserve && typeof data.reserve === "object" ? data.reserve : null;
      if (!intent && RESERVE_ASK_RX.test(message)) {
        try { const { parseReserveIntent } = await import("../../lib/guestReserveIntent.js"); intent = parseReserveIntent(message, siteTodayStr()); } catch { intent = null; }
      }
      let matchedBy = null;
      if (visibility) {
        try {
          const { matchVisibleReserveIntent } = await import("../../lib/guestReserveIntent.js");
          const wide = matchVisibleReserveIntent(message, siteTodayStr());
          if (wide) {
            if (!intent) intent = wide.intent;
            matchedBy = source === "chip" && /^reserve a table$/i.test(message) ? "quick_action" : wide.matchedBy;
          }
        } catch { matchedBy = null; }
      }
      if (intent) {
        setReserve({ intent, point, k: Date.now(), message, place: data.reservePlace && data.reservePlace.id ? data.reservePlace : (intent.placeId ? { id: intent.placeId, name: intent.name || intent.restaurant || "" } : null) });
        if (visibility && matchedBy) import("../../lib/reserveOpen.js").then((m) => m.trackChatReserveHandoff(matchedBy)).catch(() => {});
      }
      if (wrap) { wrapRef.current = true; setWrapped(true); }
      const nCards = Array.isArray(data.cards) ? data.cards.length : 0;
      const rp = wrap ? "bye" : data.smallTalk ? "talk" : !nCards ? "greet" : KID_RX.test(message) ? "kids" : PRICE_RX.test(message) ? "price" : "sales";
      holdRef.current = rp; prefetch(rp, true); setPose(rp);
    } catch {
      setMsgs((m) => m.concat([{ role: "boo", text: santaNow() ? SANTA.fallbackLine : FALLBACK_LINE, link: true }]));
      playAntic();
      holdRef.current = "err"; prefetch("err", true); setPose("err");
      setCards([]);
      if (visibility) {
        try {
          const { matchVisibleReserveIntent } = await import("../../lib/guestReserveIntent.js");
          const wide = matchVisibleReserveIntent(message, siteTodayStr());
          if (wide) {
            const matchedBy = source === "chip" && /^reserve a table$/i.test(message) ? "quick_action" : wide.matchedBy;
            setReserve({ intent: wide.intent, point, k: Date.now(), message, place: null });
            import("../../lib/reserveOpen.js").then((m) => m.trackChatReserveHandoff(matchedBy)).catch(() => {});
          }
        } catch { /* the fallback line already explains the miss */ }
      }
    } finally {
      pendingRef.current = false;
      setPending(false);
      track("boo_companion_ask", { source: source2, latency_ms: Date.now() - started, wrap, turn, via: source || "typed" });
    }
  }, [playAntic]);

  // External trigger (Ask Boo button on the Halloween page, Ask Santa button on
  // the Christmas page). Opens whichever character this page has; wf:santa-open
  // is an alias of wf:boo-open.
  useEffect(() => {
    const on = (e) => {
      let ok = false;
      const ch = charFor(pathRef.current);
      try { ok = seasonFor(ch) && !reservedPath(pathRef.current) && !(ch === "santa" && santaOffPath(pathRef.current)); } catch { /* ignore */ }
      try {
        const today = siteTodayStr();
        if (chatbotUsesWayfind(chatbotYearRoundOn(), today)) {
          ok = chatbotMounted({ flagOn: true, siteDate: today, path: pathRef.current, character: ch, hidden: false, reserved: reservedPath(pathRef.current) });
        }
        setYearRoundChat(wayfindHostsChat(pathRef.current, today, chatbotYearRoundOn()));
      } catch { /* ignore */ }
      if (!ok) return;
      try {
        sessionStorage.removeItem(WAYFIND_CHAT_HIDE_KEY);
        if (ch === "santa") sessionStorage.removeItem(SANTA_HIDE_KEY); else sessionStorage.removeItem(HIDE_KEY);
      } catch { /* ignore */ }
      setElig({ ok: true, ch, path: pathRef.current });
      eligibleRef.current = true;
      const prompt = e && e.detail && typeof e.detail.prompt === "string" ? e.detail.prompt : "";
      if (ch === "santa" || wayfindHostsChat(pathRef.current, siteTodayStr(), chatbotYearRoundOn())) { openSheet("event", prompt); return; }
      if (!openRef.current) openSheet("event");
      if (prompt) send(prompt, "prompt");
    };
    window.addEventListener("wf:boo-open", on);
    window.addEventListener("wf:santa-open", on);
    return () => { window.removeEventListener("wf:boo-open", on); window.removeEventListener("wf:santa-open", on); };
  }, [openSheet, send]);

  // Opening line, focus, scroll lock, Escape and focus trap.
  useEffect(() => {
    if (!open) return;
    // Unknown location: offer the selector once per tab session, here only, never as a bubble.
    let unkNow = null;
    if (!gapRef.current) {
      let raw = null;
      try { raw = localStorage.getItem(CENTER_KEY); } catch { /* ignore */ }
      const st = coverageState(raw);
      let shown = false;
      try { shown = sessionStorage.getItem(UNK_SHOWN_KEY) === "1"; } catch { /* ignore */ }
      if (st.kind === "unknown" && !shown) {
        unkNow = st;
        try { sessionStorage.setItem(UNK_SHOWN_KEY, "1"); } catch { /* ignore */ }
        track("boo_coverage_selector", { path: pathRef.current });
      }
    }
    if (unkNow) setUnk(unkNow);
    setMsgs((m) => (m.length ? m : [{ role: "boo", text: gapRef.current ? coverageSheetLine(gapRef.current) : unkNow ? unknownSheetLine() : getOpener() || (santaNow() ? SANTA.greeting : GREETING), fresh: true }]));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const f = window.setTimeout(() => { try { (inputRef.current || sheetRef.current).focus({ preventScroll: true }); } catch { /* ignore */ } }, 60);
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeSheet(); return; }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const nodes = sheetRef.current.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])');
      if (!nodes.length) { e.preventDefault(); return; }
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheetRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { clearTimeout(f); document.body.style.overflow = prevOverflow; document.removeEventListener("keydown", onKey, true); };
  }, [open, closeSheet]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, msgs, cards, pending]);

  // Swipe down on the handle or header to close.
  const drag = useRef({ y: 0, dy: 0, on: false });
  const onTouchStart = (e) => { drag.current = { y: e.touches[0].clientY, dy: 0, on: true }; };
  const onTouchMove = (e) => {
    if (!drag.current.on) return;
    const dy = Math.max(0, e.touches[0].clientY - drag.current.y);
    drag.current.dy = dy;
    if (sheetRef.current) { sheetRef.current.style.transform = "translateY(" + dy + "px)"; sheetRef.current.style.animation = "none"; }
  };
  const onTouchEnd = () => {
    if (!drag.current.on) return;
    drag.current.on = false;
    if (drag.current.dy > 80) { closeSheet(); return; }
    if (sheetRef.current) sheetRef.current.style.transform = "";
  };

  const hideBoo = () => {
    try {
      sessionStorage.setItem(WAYFIND_CHAT_HIDE_KEY, "1");
      if (santaNow()) sessionStorage.setItem(SANTA_HIDE_KEY, "1"); else sessionStorage.setItem(HIDE_KEY, "1");
    } catch { /* ignore */ }
    track("boo_companion_hidden", { path: pathRef.current });
    holdRef.current = null;
    setOpen(false);
    setElig({ ok: false, ch: character, path: pathname });
  };

  if (!eligible) return null;

  const onHaunt = pathname.startsWith("/halloween");
  const chips = santa ? (isChristmasPath(pathname) ? SANTA_CHIPS : SANTA_FINDER_CHIPS) : onHaunt ? CHIPS_HALLOWEEN : CHIPS_OTHER;
  const chipList = reserveQuick && !chips.includes("Reserve a table") ? chips.concat(["Reserve a table"]) : chips;
  const listPath = santa ? CHRISTMAS_PATH : HAUNT_PATH;
  const hasUser = msgs.some((m) => m.role === "user");

  return (
    <>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      {(santa || yearRoundChat) ? (
        <SantaDock
          path={pathname}
          reduced={reduced}
          brand={yearRoundChat ? chatbotBrandFor(siteTodayStr()) : null}
          onOpen={(src) => { openSheet(src || "dock"); }}
          onAsk={(prompt, src) => { openSheet(src || "dock-cta", prompt); }}
        />
      ) : (
      <div className="boo-c" ref={elRef} style={{ transform: "translate3d(" + SIDE + "px,-200px,0)" }}>
        <div className="boo-c-body" aria-hidden="true">
          <span className="boo-c-glow" aria-hidden="true" />
          <span className={"boo-c-act" + (antic ? " boo-a-" + antic.name : "")} data-ph={zap || undefined} key={antic ? antic.key : "idle"}>
            <span className={"boo-c-look" + (look ? " boo-l-" + look : "")}>
              <span className="boo-c-sway" ref={swayRef}>
                <span className="boo-c-flip" ref={flipRef}>
                  <span className="boo-c-bob">{santa ? <SantaPose pose={pose} /> : <PoseImg pose={pose} />}</span>
                </span>
              </span>
            </span>
            {antic && antic.name === "nap" ? (<><span className="boo-z" aria-hidden="true">z</span><span className="boo-z" aria-hidden="true">z</span></>) : null}
            {antic && antic.name === "juggle" ? (<><span className="boo-pk" aria-hidden="true" /><span className="boo-pk" aria-hidden="true" /><span className="boo-pk" aria-hidden="true" /></>) : null}
          </span>
          {zap === "jolt" ? BOLT_SPOTS.map((sp, i) => (
            <span key={i} className="boo-zb" aria-hidden="true" style={{ left: sp[0], top: sp[1], "--zd": sp[3] }}>
              <svg viewBox="0 0 16 18"><polygon points="9,0 2,10 7,10 5,18 14,7 9,7" fill={sp[2]} /></svg>
            </span>
          )) : null}
          {zap === "settle" ? (<><i className="boo-sm" aria-hidden="true" /><i className="boo-sm" aria-hidden="true" /></>) : null}
          {look === "hop" || look === "spin" ? (<><i className="boo-sp" aria-hidden="true" style={{ left: 66, top: 4 }} /><i className="boo-sp" aria-hidden="true" style={{ left: 8, top: 14 }} /></>) : null}
        </div>
        <button
          type="button"
          className="boo-c-hit"
          ref={hitRef}
          aria-label={santa ? SANTA.ariaChat : "Chat with Boo"}
          onClick={(e) => { if (e.detail > 0 && underTap(e)) return; onTap(); }}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") holdUntil.current = Number.MAX_SAFE_INTEGER; }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") holdUntil.current = Date.now() + 600; }}
          onFocus={() => { holdUntil.current = Number.MAX_SAFE_INTEGER; }}
          onBlur={() => { holdUntil.current = Date.now() + 600; }}
        />
        <i className="boo-tr" aria-hidden="true" /><i className="boo-tr" aria-hidden="true" /><i className="boo-tr" aria-hidden="true" /><i className="boo-tr" aria-hidden="true" />
        {bubble && !open ? (
          <div className="boo-c-bubble" data-v={bubble.v} data-h={bubble.h} role="status" aria-label={bubble.text}>
            <TypeLine key={bubble.key || bubble.text} text={bubble.text} instant={reduced} />
          </div>
        ) : null}
      </div>
      )}
      {open ? (
        <div className="boo-s-back" onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}>
          <div className="boo-s" ref={sheetRef} role="dialog" aria-modal="true" aria-label={yearRoundChat ? chatbotBrandFor(siteTodayStr()).label : (santa ? SANTA.ariaChat : "Chat with Boo")} tabIndex={-1}>
            <div className="boo-s-grab" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}><i /></div>
            <div className="boo-s-head" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
              <div className={"boo-s-av" + (antic && ["wave", "spin", "shiver", "bow"].indexOf(antic.name) >= 0 ? " boo-a-" + antic.name : "")} key={antic ? antic.key : "i"}>{santa ? <SantaPose pose={pending ? "panic" : pose} small /> : <PoseImg pose={pending ? "panic" : pose} small />}</div>
              <div className="boo-s-name"><b>{yearRoundChat ? "Wayfind" : (santa ? SANTA.name : "Boo")}</b><span>{santa ? SANTA.subtitle : "Wayfind's ghost guide"}</span></div>
              <button type="button" className="boo-s-hide" onClick={hideBoo}>{yearRoundChat ? "Hide Wayfind" : (santa ? SANTA.hide : "Hide Boo")}</button>
              <button type="button" className="boo-s-x" aria-label="Close chat" onClick={closeSheet}>{"×"}</button>
            </div>
            <div className="boo-s-body" ref={bodyRef} aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={"boo-m " + (m.role === "user" ? "u" : "b")}>
                  {m.role === "boo" && splitKicker(m.text)[0] ? <span className="boo-k">{splitKicker(m.text)[0]}</span> : null}
                  {m.role === "boo" ? (m.fresh && i === msgs.length - 1 && !reduced ? <TypeLine text={splitKicker(m.text)[1]} /> : splitKicker(m.text)[1]) : m.text}
                  {m.link ? <> <a href={listPath}>{santa ? SANTA.fallbackLink : "See the haunt list"}</a></> : null}
                </div>
              ))}
              {pending ? <div className="boo-m b t">{santa ? SANTA.pending : "Boo is rattling the chains..."}</div> : null}
              {cards.length ? (
                <div className="boo-s-cards">
                  {cards.map((c, i) => {
                    const santaRec = santa ? peekOutcomeRec("santa") : "";
                    return (
                    <div className="boo-s-card" key={(c.id || "c") + i}>
                      <h4>{c.name}</h4>
                      <p>{[c.city, c.priceLabel, c.timing].filter(Boolean).join(" · ")}</p>
                      <a
                        href={c.cta.href}
                        rel={c.cta.rel || "noopener"}
                        data-wf-rec-id={santaRec || undefined}
                        target={/^https?:/i.test(c.cta.href) ? "_blank" : undefined}
                        onClick={() => track("boo_companion_cta_click", santaRec ? { haunt_id: c.id, label: c.cta.label, rec_id: santaRec } : { haunt_id: c.id, label: c.cta.label })}
                      >
                        {c.cta.label || "Get tickets"}
                      </a>
                    </div>
                    );
                  })}
                </div>
              ) : null}
              {reserve ? (
                <Suspense fallback={null}>
                  <ReserveConcierge key={"c" + reserve.k} embedded initialPlace={reserve.place} initialMessage={reserve.message} />
                  {reserve.place ? null : <ReservePicks key={reserve.k} intent={reserve.intent} point={reserve.point} title="Tables to look at" />}
                </Suspense>
              ) : null}
              {wrapped ? <a className="boo-wrap" href={listPath}>{santa ? SANTA.wrapLink : "Open the full haunt list"}</a> : null}
              {!wrapped && !hasUser && !pending && gap ? (
                <div className="boo-s-cities" role="group" aria-label="Florida cities on Wayfind">
                  {gap.options.map((o, i) => (
                    <button type="button" key={o.slug} className={"boo-s-city" + (i === 0 ? " near" : "")} onClick={() => jumpTo(o, i === 0)}>
                      {coverageButtonText(o, i === 0)}
                    </button>
                  ))}
                </div>
              ) : null}
              {!wrapped && !hasUser && !pending && !gap && unk ? (
                <div className="boo-s-cities two" role="group" aria-label="Florida cities on Wayfind">
                  {unk.options.map((o) => (
                    <button type="button" key={o.slug} className="boo-s-city" onClick={() => jumpTo(o, false)}>{coverageButtonText(o, false)}</button>
                  ))}
                  <div className="boo-s-more">
                    <select aria-label="More Florida cities" value={pickSlug} onChange={(e) => setPickSlug(e.target.value)}>
                      <option value="">More Florida cities</option>
                      {unk.more.map((o) => (<option key={o.slug} value={o.slug}>{o.name}</option>))}
                    </select>
                    <button type="button" className="boo-s-city" disabled={!pickSlug} onClick={() => jumpTo(unk.more.find((o) => o.slug === pickSlug), false)}>Go</button>
                  </div>
                </div>
              ) : null}
              {!wrapped && !hasUser && !pending && !gap && !unk ? (
                <div className="boo-s-chips">
                  {chipList.map((c) => (<button type="button" key={c} className="boo-s-chip" onClick={() => send(c, "chip")}>{c}</button>))}
                </div>
              ) : null}
            </div>
            <form className="boo-s-foot" onSubmit={(e) => { e.preventDefault(); send(draft, "typed"); }}>
              <input
                ref={inputRef}
                className="boo-in"
                value={draft}
                maxLength={300}
                disabled={wrapped}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={wrapped ? "That is all from me" : yearRoundChat ? "Ask Wayfind anything" : santa ? SANTA.placeholder : "Ask Boo anything"}
                aria-label={yearRoundChat ? "Your question for Wayfind" : (santa ? SANTA.ariaInput : "Your question for Boo")}
                enterKeyHint="send"
              />
              <button type="submit" className="boo-send" disabled={wrapped || pending || !draft.trim()}>Send</button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
