// The New Year's Eve page's backdrop (owner 2026-12-02: "the design still does
// not look like the christmas page"). The same idea as lib/christmasBackdrop.js
// in the night's own palette: one faint tiling line drawing of New Year's
// things (clinking glasses, a clock at midnight, a party hat, a firework, a
// popper with streamers, a disco ball, stars), a gold sparkle tile, and a
// string of gold and champagne lights across the top. Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

export const NYE_BG_GRADIENT = "radial-gradient(120% 55% at 50% 0%,#2E2A63 0%,rgba(46,42,99,0) 62%),linear-gradient(180deg,#1A1840 0%,#121232 38%,#0C0E26 70%,#080A1C 100%)";

export const NYE_DOODLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520" fill="none" stroke="#F0CA83" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
<g transform="translate(40 52) rotate(-10)"><path d="M0 0h22l-3 26a8 8 0 0 1-16 0zM11 34v26M3 60h16"/><path d="M5 10h12"/></g>
<g transform="translate(70 46) rotate(14)"><path d="M0 0h22l-3 26a8 8 0 0 1-16 0zM11 34v26M3 60h16"/><path d="M5 10h12"/></g>
<g transform="translate(66 34)" stroke-width="2"><path d="M0 -10v-8M-8 -6l-5 -5M8 -6l5 -5"/></g>
<g transform="translate(330 70)"><circle cx="32" cy="32" r="30"/><path d="M32 32V10M32 32l10 6"/><path d="M32 4v4M60 32h-4M32 60v-4M4 32h4"/></g>
<g transform="translate(410 250) rotate(12)"><path d="M0 64L26 0l26 64z"/><path d="M8 44h36M16 24h20"/><circle cx="26" cy="-6" r="6"/></g>
<g transform="translate(130 280)"><path d="M0 -34v68M-34 0h68M-24 -24l48 48M-24 24l48 -48"/><circle cx="0" cy="0" r="6"/><path d="M0 -44v-4M0 44v4M-44 0h-4M44 0h4"/></g>
<g transform="translate(250 380) rotate(-20)"><path d="M0 60L18 0h14l18 60z"/><path d="M25 0c-6-14 4-22 12-16M25 0c8-12 22-6 18 6M25 0c-14-6-20 6-12 12"/></g>
<g transform="translate(250 170)"><circle cx="0" cy="0" r="22"/><path d="M-22 0h44M0 -22v44M-16 -15c10 8 22 8 32 0M-16 15c10 -8 22 -8 32 0"/><path d="M0 -22v-12"/></g>
<g transform="translate(46 420)"><path d="M0 -12l3.5 8.5 9 .5-7 6 2.5 9-8-5-8 5 2.5-9-7-6 9-.5z"/></g>
<g transform="translate(470 120)" stroke-width="2"><path d="M0 -12v24M-12 0h24"/></g>
<g transform="translate(180 470)" stroke-width="2"><path d="M0 -10v20M-10 0h20"/></g>
<g transform="translate(400 450)" stroke-width="2"><path d="M0 0c6 -8 12 8 18 0s12 8 18 0"/></g>
<g transform="translate(200 40)" stroke-width="2"><path d="M0 0c6 -8 12 8 18 0s12 8 18 0"/></g>
</svg>`;

export const NYE_SPARKLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 340 340" fill="#F5D38C">
<path d="M40 30l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><path d="M250 70l2.4 7 7 2.4-7 2.4-2.4 7-2.4-7-7-2.4 7-2.4z" opacity=".8"/><path d="M130 150l3.4 10 10 3.4-10 3.4-3.4 10-3.4-10-10-3.4 10-3.4z"/><path d="M300 230l2.6 7.5 7.5 2.6-7.5 2.6-2.6 7.5-2.6-7.5-7.5-2.6 7.5-2.6z" opacity=".8"/><path d="M60 280l3 8.5 8.5 3-8.5 3-3 8.5-3-8.5-8.5-3 8.5-3z"/><circle cx="200" cy="300" r="2.4"/><circle cx="90" cy="110" r="2"/><circle cx="320" cy="40" r="2.2"/><circle cx="180" cy="40" r="1.8"/>
</svg>`;

export const NYE_DOODLE_CSS = `.nye-doodles,.nye-sparkles{position:absolute;inset:0;z-index:0;pointer-events:none}
.nye-doodles{background-image:${christmasSvgUrl(NYE_DOODLE_SVG)};background-size:520px 520px;opacity:.13}
.nye-sparkles{background-image:${christmasSvgUrl(NYE_SPARKLE_SVG)};background-size:340px 340px;opacity:.45;animation:nye-sparkle 7s ease-in-out infinite}
@keyframes nye-sparkle{0%,100%{opacity:.25}50%{opacity:.45}}
@media(prefers-reduced-motion:reduce){.nye-sparkles{animation:none}}`;

// The light string: a gold wire with hanging bulbs in gold, champagne, silver
// and a soft violet, each with its own twinkle delay. CSS only (no client JS).
export const NYE_BULB_COLORS = [
  ["#FFE3A1", "#D9A441", "rgba(255,214,128,.85)", "rgba(255,200,100,.35)"],
  ["#FFF4DC", "#E8CFA0", "rgba(255,240,210,.85)", "rgba(255,235,200,.3)"],
  ["#F2F4FF", "#B9BFD9", "rgba(230,235,255,.8)", "rgba(210,215,255,.3)"],
  ["#E6DAFF", "#9C86D9", "rgba(214,196,255,.8)", "rgba(180,160,255,.3)"],
];
export const NYE_BULB_COUNT = 24;
// One shallow swag per bulb; each bulb hangs at the bottom of its swag.
export const NYE_WIRE_PATH = "M0 6" + Array.from({ length: NYE_BULB_COUNT }, (_, i) => {
  const w = 1200 / NYE_BULB_COUNT;
  return ` Q${(w * i + w / 2).toFixed(1)} 26 ${(w * (i + 1)).toFixed(1)} 6`;
}).join("");

export const NYE_LIGHTS_CSS = `.nye-lights{position:relative;height:34px;margin-bottom:10px;pointer-events:none;overflow-x:clip;z-index:30}
.nye-wire{position:absolute;inset:0;width:100%;height:100%}
.nye-bulb{position:absolute;top:15px;width:12px;height:16px;margin-left:-6px;border-radius:50% 50% 48% 48% / 42% 42% 58% 58%;
background:radial-gradient(ellipse 22% 30% at 33% 30%,rgba(255,255,255,.95),rgba(255,255,255,0) 72%),radial-gradient(circle at 42% 38%,var(--bc) 0 38%,var(--bd) 100%);
box-shadow:0 0 6px 1px var(--bg-glow),0 0 14px 4px var(--bg-glow2);animation:nye-twinkle 3.2s ease-in-out var(--d,0s) infinite}
.nye-bulb::before{content:"";position:absolute;left:3px;top:-4px;width:6px;height:5px;border-radius:2px 2px 1px 1px;background:linear-gradient(180deg,#F5D38C,#A9822F)}
@keyframes nye-twinkle{0%,100%{opacity:1}50%{opacity:.55}}
@media(max-width:600px){.nye-bulb:nth-of-type(even){display:none}}
@media(prefers-reduced-motion:reduce){.nye-bulb{animation:none}}`;
