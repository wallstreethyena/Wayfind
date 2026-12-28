"use client";

import { useEffect, useRef, useState } from "react";
import { styleHtml } from "../../lib/styleHtml.js";

// Wayfind's snowman (owner 2026-12-22: "can you add the snow man animation here
// on wayfind also?"). Original art, coded as one inline SVG: no image file, no
// known character. He wears a Wayfind orange scarf and a top hat with holly.
//
// A visit: he pops up out of a little snow drift in a bottom corner (or, when
// both corners have words or buttons under them, leans in from the side of the
// screen), waves, tips his hat, blinks, then sinks back down. One snowman at a
// time, never more, and never while an elf from ChristmasElves is out.
//
// He never sits on top of anything people read or tap:
//   - before every visit the whole spot is probed (spotIsClear): any link,
//     button, field, video, icon, heading, paragraph, words (a price, a photo
//     credit), the Santa dock, a data-boo-clear block or an open dialog under it
//     and he picks another spot or skips the visit. The plain edge of a photo is
//     allowed (on a phone the Christmas cards fill the width, and a peek over a
//     photo's edge is the only spot that never covers words or buttons);
//   - the moment the visitor scrolls, taps or types he ducks away;
//   - pointer-events:none, so a tap always reaches the page under him;
//   - aria-hidden, no text, nothing rendered on the server (no layout shift);
//   - prefers-reduced-motion: no snowman at all.
// Season and mounting: app/components/SnowmanVisitLoader.js, lib/snowmanSeason.js.
// Locked by scripts/test-snowman-visit.mjs.

export const VISIT_MS = 8000;
const LEAVE_MS = 520;
const FIRST_MS = [1600, 2600];
const GAP_MS = [20000, 34000];
export const MAX_VISITS = 6;
const between = (a, b) => a + Math.random() * (b - a);

// Anything here under the spot means "do not stand here".
export const BLOCK_SELECTOR = [
  "a", "button", "input", "select", "textarea", "label", "summary",
  "video", "iframe", "canvas", "svg",
  "h1", "h2", "h3", "h4", "p", "li",
  "[role=button]", "[role=link]", "[role=dialog]", "[aria-modal=true]",
  "[data-boo-clear]", "[data-xm-elf]", ".wf-sd",
].join(",");

// True when the element under a point must not be covered.
export function pointBlocked(el) {
  if (!el) return false;
  if (typeof document !== "undefined" && (el === document.documentElement || el === document.body)) return false;
  if (typeof el.closest === "function" && el.closest(BLOCK_SELECTOR)) return true;
  for (const n of el.childNodes || []) {
    if (n && n.nodeType === 3 && String(n.textContent || "").trim()) return true;
  }
  return false;
}

// Samples a 4 x 5 grid inside the rectangle; any blocked point, or any point off
// screen, rejects the spot.
export function spotIsClear(rect, at, vw, vh) {
  const { x, y, w, h } = rect;
  if (x < 0 || y < 0 || x + w > vw + 0.5 || y + h > vh + 0.5) return false;
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const px = x + 4 + ((w - 8) * c) / 3;
      const py = y + 4 + ((h - 8) * r) / 4;
      if (pointBlocked(at(px, py))) return false;
    }
  }
  return true;
}

// Size of the snowman box for a viewport width (the CSS below must agree).
export function snowmanSize(vw) {
  const w = vw >= 700 ? 108 : 88;
  return { w, h: Math.round((w * 4) / 3) };
}

// The visible part of the box for each kind of spot, in viewport pixels.
export function spotRect(kind, side, vw, vh, top = 0) {
  const { w, h } = snowmanSize(vw);
  if (kind === "corner") return { x: side === "left" ? 4 : vw - 4 - w, y: vh - h, w, h };
  // A side peek shows only his head, hat and scarf leaning in from the edge
  // (arms tucked away), a little under half the box: on a phone that fits the page's
  // side gutter and card edge, so he can visit pages whose cards fill the width.
  const vis = Math.round(w * 0.47);
  return { x: side === "left" ? 0 : vw - vis, y: top, w: vis, h };
}

function findSpot() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const at = (px, py) => document.elementFromPoint(px, py);
  const { h } = snowmanSize(vw);
  const sides = Math.random() < 0.5 ? ["left", "right"] : ["right", "left"];
  for (const side of sides) {
    if (spotIsClear(spotRect("corner", side, vw, vh), at, vw, vh)) return { kind: "corner", side };
  }
  const lo = Math.max(96, vh * 0.2);
  const hi = vh - h - 40;
  if (hi <= lo) return null;
  for (let i = 0; i < 8; i += 1) {
    const side = sides[i % 2];
    const top = Math.round(between(lo, hi));
    if (spotIsClear(spotRect("side", side, vw, vh, top), at, vw, vh)) return { kind: "side", side, top };
  }
  return null;
}

const CSS = `
.wf-sm{position:fixed;z-index:40;width:88px;height:117px;pointer-events:none;contain:layout style}
@media(min-width:700px){.wf-sm{width:108px;height:144px}}
.wf-sm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 10px rgba(8,12,22,.38))}
.wf-sm.is-right svg{transform:scaleX(-1)}
.wf-sm.is-corner{bottom:0;animation:wf-sm-rise ${VISIT_MS}ms ease-out both}
.wf-sm.is-corner.is-left{left:4px}
.wf-sm.is-corner.is-right{right:4px}
.wf-sm.is-side.is-left{left:0;transform-origin:0 100%;animation:wf-sm-peek-l ${VISIT_MS}ms ease-out both}
.wf-sm.is-side.is-right{right:0;transform-origin:100% 100%;animation:wf-sm-peek-r ${VISIT_MS}ms ease-out both}
.wf-sm.is-corner.is-leaving{animation:wf-sm-duck ${LEAVE_MS}ms ease-in both}
.wf-sm.is-side.is-left.is-leaving{animation:wf-sm-unpeek-l ${LEAVE_MS}ms ease-in both}
.wf-sm.is-side.is-right.is-leaving{animation:wf-sm-unpeek-r ${LEAVE_MS}ms ease-in both}
.wf-sm.is-side .wf-sm-drift,.wf-sm.is-side .wf-sm-puff,.wf-sm.is-side .wf-sm-arm-l,.wf-sm.is-side .wf-sm-arm-r{display:none}
.wf-sm g,.wf-sm path,.wf-sm circle,.wf-sm ellipse{transform-box:view-box}
.wf-sm-body{transform-origin:60px 152px;animation:wf-sm-sway 2.6s ease-in-out 1.1s infinite alternate}
.wf-sm-arm-r{transform-origin:80px 78px;animation:wf-sm-wave ${VISIT_MS}ms ease-in-out both}
.wf-sm-arm-l{transform-origin:40px 78px;animation:wf-sm-arm-l 1.9s ease-in-out infinite alternate}
.wf-sm-hat{transform-origin:60px 27px;animation:wf-sm-hat ${VISIT_MS}ms ease-in-out both}
.wf-sm-eyes{transform-origin:60px 38px;animation:wf-sm-blink 3.1s ease-in-out .7s infinite}
.wf-sm-tail{transform-origin:46px 63px;animation:wf-sm-tail 1.3s ease-in-out infinite alternate}
.wf-sm-bell{transform-origin:71px 19px;animation:wf-sm-holly 1.6s ease-in-out infinite alternate}
.wf-sm-flake{animation:wf-sm-twinkle 2.2s ease-in-out infinite}
.wf-sm-flake.f2{animation-delay:-.7s}.wf-sm-flake.f3{animation-delay:-1.3s}.wf-sm-flake.f4{animation-delay:-1.8s}
.wf-sm-puff circle{opacity:0;transform-origin:60px 146px;animation:wf-sm-puff 900ms ease-out 620ms both}
@keyframes wf-sm-rise{0%{transform:translateY(102%)}9%{transform:translateY(-6%)}13%{transform:translateY(2%)}16%,88%{transform:translateY(0)}100%{transform:translateY(102%)}}
@keyframes wf-sm-duck{from{transform:translateY(0)}to{transform:translateY(102%)}}
@keyframes wf-sm-peek-l{0%{transform:translateX(-100%) rotate(0)}11%{transform:translateX(-50%) rotate(12deg)}15%,86%{transform:translateX(-52%) rotate(10deg)}100%{transform:translateX(-100%) rotate(0)}}
@keyframes wf-sm-peek-r{0%{transform:translateX(100%) rotate(0)}11%{transform:translateX(50%) rotate(-12deg)}15%,86%{transform:translateX(52%) rotate(-10deg)}100%{transform:translateX(100%) rotate(0)}}
@keyframes wf-sm-unpeek-l{from{transform:translateX(-52%) rotate(10deg)}to{transform:translateX(-100%) rotate(0)}}
@keyframes wf-sm-unpeek-r{from{transform:translateX(52%) rotate(-10deg)}to{transform:translateX(100%) rotate(0)}}
@keyframes wf-sm-sway{from{transform:rotate(-2.2deg)}to{transform:rotate(2.2deg)}}
@keyframes wf-sm-wave{0%,14%{transform:rotate(0)}18%{transform:rotate(-24deg)}22%{transform:rotate(4deg)}26%{transform:rotate(-24deg)}30%{transform:rotate(4deg)}34%{transform:rotate(-24deg)}38%,58%{transform:rotate(0)}62%{transform:rotate(-24deg)}66%{transform:rotate(4deg)}70%{transform:rotate(-24deg)}74%,100%{transform:rotate(0)}}
@keyframes wf-sm-arm-l{from{transform:rotate(-3deg)}to{transform:rotate(5deg)}}
@keyframes wf-sm-hat{0%,40%{transform:translate(0,0) rotate(0)}44%{transform:translate(2px,-10px) rotate(-14deg)}50%{transform:translate(2px,-10px) rotate(-14deg)}55%{transform:translate(0,1px) rotate(3deg)}58%,100%{transform:translate(0,0) rotate(0)}}
@keyframes wf-sm-blink{0%,88%,100%{transform:scaleY(1)}93%{transform:scaleY(.12)}}
@keyframes wf-sm-tail{from{transform:rotate(-5deg)}to{transform:rotate(6deg)}}
@keyframes wf-sm-holly{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
@keyframes wf-sm-twinkle{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes wf-sm-puff{0%{opacity:.95;transform:translate(0,0) scale(.5)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.4)}}
@media(prefers-reduced-motion:reduce){.wf-sm{display:none}}
`;

// viewBox 0 0 120 160: drift at the bottom, then body, head and hat. Every
// shape is drawn here; transform origins in the CSS are in these units.
export function SnowmanArt() {
  return <svg viewBox="0 0 120 160" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="wfsm-snow" cx="36%" cy="28%" r="78%">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".55" stopColor="#F2F7FC" />
        <stop offset="1" stopColor="#C4D4E6" />
      </radialGradient>
      <linearGradient id="wfsm-hat" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#262A35" />
        <stop offset=".42" stopColor="#424958" />
        <stop offset="1" stopColor="#191C24" />
      </linearGradient>
      <linearGradient id="wfsm-carrot" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#FF9233" />
        <stop offset="1" stopColor="#E4570B" />
      </linearGradient>
      <linearGradient id="wfsm-drift" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#D3E1EF" />
      </linearGradient>
    </defs>
    <g className="wf-sm-flakes" fill="#FFFFFF">
      <circle className="wf-sm-flake" cx="14" cy="30" r="1.7" />
      <circle className="wf-sm-flake f2" cx="104" cy="22" r="1.4" />
      <circle className="wf-sm-flake f3" cx="110" cy="96" r="1.6" />
      <circle className="wf-sm-flake f4" cx="9" cy="108" r="1.3" />
    </g>
    <g className="wf-sm-body">
      <g className="wf-sm-arm-l" stroke="#6B4A2E" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d="M41 78 L15 61" />
        <path d="M21 65 L13 67 M18 63 L15 55" strokeWidth="2.4" />
      </g>
      <g className="wf-sm-arm-r" stroke="#6B4A2E" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d="M79 78 L105 56" />
        <path d="M99 61 L108 62 M102 58 L103 49" strokeWidth="2.4" />
      </g>
      <circle cx="60" cy="120" r="34" fill="url(#wfsm-snow)" />
      <ellipse cx="60" cy="95" rx="20" ry="4" fill="#8FA6BF" opacity=".32" />
      <circle cx="60" cy="78" r="25" fill="url(#wfsm-snow)" />
      <ellipse cx="60" cy="59" rx="14" ry="3" fill="#8FA6BF" opacity=".3" />
      <g fill="#23262E">
        <circle cx="60" cy="72" r="2.6" /><circle cx="60" cy="84" r="2.6" /><circle cx="60" cy="108" r="3" />
      </g>
      <g fill="#FFFFFF" opacity=".55">
        <circle cx="59" cy="71" r=".8" /><circle cx="59" cy="83" r=".8" /><circle cx="58.9" cy="106.9" r=".9" />
      </g>
      <circle cx="60" cy="42" r="19" fill="url(#wfsm-snow)" />
      <circle cx="50" cy="47" r="3.6" fill="#FF8FA3" opacity=".45" />
      <circle cx="70" cy="47" r="3.6" fill="#FF8FA3" opacity=".45" />
      <g className="wf-sm-eyes">
        <ellipse cx="53" cy="38" rx="2.4" ry="2.9" fill="#1E2128" />
        <ellipse cx="67" cy="38" rx="2.4" ry="2.9" fill="#1E2128" />
        <circle cx="53.8" cy="37" r=".85" fill="#FFFFFF" />
        <circle cx="67.8" cy="37" r=".85" fill="#FFFFFF" />
      </g>
      <g fill="#2A2D35">
        <circle cx="52" cy="51" r="1.2" /><circle cx="55.6" cy="53.2" r="1.2" /><circle cx="60" cy="54" r="1.2" />
        <circle cx="64.4" cy="53.2" r="1.2" /><circle cx="68" cy="51" r="1.2" />
      </g>
      <path d="M59 43 L80 46.6 L59 47.8 Z" fill="url(#wfsm-carrot)" />
      <path d="M65 44.3 l-.5 2.7 M71 45.3 l-.4 1.8" stroke="#B8400A" strokeWidth=".9" strokeLinecap="round" />
      <path d="M41 58 Q60 66 79 58 L80 64.5 Q60 72.5 40 64.5 Z" fill="#F7841F" />
      <path d="M48 61.6 l-.7 5.6 M56 63.2 l-.3 5.6 M64 63.2 l.3 5.6 M72 61.6 l.7 5.6" stroke="#FFE9CF" strokeWidth="2.2" />
      <g className="wf-sm-tail">
        <path d="M44 62 L39.5 90 L50 90.6 L50.5 64 Z" fill="#E8721A" />
        <path d="M41.2 72 l9 .4 M40.2 81 l9.8 .4" stroke="#FFE9CF" strokeWidth="2.2" />
        <path d="M40.5 90.4 v4 M43.6 90.6 v4.6 M46.8 90.7 v4.2 M49.6 90.8 v3.6" stroke="#E8721A" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <g className="wf-sm-hat">
        <ellipse cx="60" cy="26" rx="22" ry="4.6" fill="#1D2028" />
        <path d="M45 25 L47.2 4.5 Q60 1.2 72.8 4.5 L75 25 Z" fill="url(#wfsm-hat)" />
        <path d="M45.7 17.6 L74.3 17.6 L75 24.4 L45 24.4 Z" fill="#C8102E" />
        <path d="M50.5 7 L49.6 15.5" stroke="#FFFFFF" strokeOpacity=".16" strokeWidth="2.2" strokeLinecap="round" />
        <g className="wf-sm-bell">
          <path d="M71 19.5 q4.2 -5.6 9.6 -3.4 q-3 5.4 -9.6 3.4 Z" fill="#1E9A4F" />
          <path d="M71 19.5 q1.4 -6.4 -3.6 -9.2 q-2.2 5.6 3.6 9.2 Z" fill="#168043" />
          <circle cx="70.6" cy="20.4" r="1.9" fill="#E11D48" />
          <circle cx="73.2" cy="21.8" r="1.6" fill="#E11D48" />
          <circle cx="70.1" cy="19.8" r=".55" fill="#FFFFFF" opacity=".8" />
        </g>
      </g>
    </g>
    <path className="wf-sm-drift" d="M0 160 L0 147 Q13 135 31 141 Q45 132 60 140 Q76 132 90 139.5 Q106 133 120 146 L120 160 Z" fill="url(#wfsm-drift)" />
    <g className="wf-sm-puff" fill="#FFFFFF">
      <circle cx="60" cy="146" r="3.2" style={{ "--dx": "-26px", "--dy": "-12px" }} />
      <circle cx="60" cy="146" r="2.6" style={{ "--dx": "24px", "--dy": "-14px" }} />
      <circle cx="60" cy="146" r="2.2" style={{ "--dx": "-12px", "--dy": "-22px" }} />
      <circle cx="60" cy="146" r="2.4" style={{ "--dx": "14px", "--dy": "-24px" }} />
    </g>
  </svg>;
}

export default function SnowmanVisit() {
  const [visit, setVisit] = useState(null);
  const n = useRef(0);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timer = 0;
    let endTimer = 0;
    let lastMove = 0;
    let shown = 0;
    let out = false;
    const busy = () => { lastMove = Date.now(); if (out) leave(); };
    const later = (ms) => { window.clearTimeout(timer); timer = window.setTimeout(run, ms); };
    function leave() {
      if (!out) return;
      out = false;
      window.clearTimeout(endTimer);
      setVisit((v) => (v ? { ...v, leaving: true } : v));
      endTimer = window.setTimeout(() => setVisit(null), LEAVE_MS);
      if (shown < MAX_VISITS) later(between(GAP_MS[0], GAP_MS[1]));
    }
    function run() {
      if (document.hidden || Date.now() - lastMove < 1500) return later(2500);
      if (document.querySelector("[role=dialog],[aria-modal=true],[data-xm-elf]")) return later(3500);
      const spot = findSpot();
      if (!spot) return later(6000);
      shown += 1;
      n.current += 1;
      out = true;
      setVisit({ key: n.current, ...spot, leaving: false });
      endTimer = window.setTimeout(() => {
        out = false;
        setVisit(null);
        if (shown < MAX_VISITS) later(between(GAP_MS[0], GAP_MS[1]));
      }, VISIT_MS);
    }
    const opts = { passive: true, capture: true };
    const evs = ["scroll", "wheel", "touchstart", "pointerdown", "keydown"];
    for (const ev of evs) window.addEventListener(ev, busy, opts);
    later(between(FIRST_MS[0], FIRST_MS[1]));
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(endTimer);
      for (const ev of evs) window.removeEventListener(ev, busy, opts);
    };
  }, []);
  if (!visit) return <style dangerouslySetInnerHTML={styleHtml(CSS)} />;
  const cls = "wf-sm is-" + visit.kind + " is-" + visit.side + (visit.leaving ? " is-leaving" : "");
  return <>
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <span key={visit.key} className={cls} style={visit.kind === "side" ? { top: visit.top } : undefined} aria-hidden="true" data-wf-snowman={visit.kind + "-" + visit.side}>
      <SnowmanArt />
    </span>
  </>;
}
