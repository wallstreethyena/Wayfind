// The New Year's Eve page's backdrop (owner 2026-12-02: "the design still does
// not look like the christmas page"). The same idea as lib/christmasBackdrop.js
// in the night's own palette: one faint tiling line drawing of New Year's
// things (clinking glasses, a clock at midnight, a party hat, a firework, a
// popper with streamers, a disco ball, stars), a gold sparkle tile, and a
// string of gold and champagne lights across the top. Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

// Black night sky (owner 2026-12-02: "i need the background to be black and
// have fireworks in the background like the christmas page has presents and
// christmas tree, champagne, fireworks, a 2027 new years vibe"). Only a whisper
// of warm gold at the top so the black reads as a night sky, not a hole.
export const NYE_BG_GRADIENT = "radial-gradient(110% 42% at 50% 0%,rgba(92,70,30,.30) 0%,rgba(92,70,30,0) 64%),linear-gradient(180deg,#0B0A0C 0%,#060607 40%,#030304 100%)";

// The New Year's twin of the Christmas page's gift and tree doodles: a
// champagne bottle popping its cork, two clinking flutes, the new year's
// number, a clock at midnight, firework bursts, a party hat, a popper,
// a disco ball, stars and streamers, in thin gold line.
export const nyeDoodleSvg = (newYear) => `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560" viewBox="0 0 560 560" fill="none" stroke="#F0CA83" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
<g transform="translate(64 150) rotate(-28)"><path d="M0 0h28v74a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7z"/><path d="M8 0v-24h12V0"/><path d="M8 -24v-9h12v9"/><path d="M3 30h22v24H3z"/><path d="M14 -46v-8"/><path d="M10 -64h8v10h-8z"/><path d="M14 -70c-6 -10 -16 -12 -22 -8M14 -70c4 -12 14 -16 22 -10M14 -70c0 -12 -2 -18 -8 -24"/><circle cx="-10" cy="-86" r="2.2"/><circle cx="34" cy="-88" r="2.2"/><circle cx="6" cy="-100" r="2"/></g>
<g transform="translate(184 300) rotate(-14)"><path d="M0 0h24l-3 30a9 9 0 0 1-18 0z"/><path d="M12 39v30M3 69h18"/><path d="M5 12h14"/><circle cx="9" cy="20" r="1.4"/><circle cx="14" cy="24" r="1.4"/></g>
<g transform="translate(214 296) rotate(16)"><path d="M0 0h24l-3 30a9 9 0 0 1-18 0z"/><path d="M12 39v30M3 69h18"/><path d="M5 12h14"/><circle cx="11" cy="21" r="1.4"/></g>
<g transform="translate(212 278)" stroke-width="2"><path d="M0 -6v-10M-9 -2l-7 -7M9 -2l7 -7"/></g>
<text x="300" y="118" font-family="Georgia,'Times New Roman',serif" font-size="58" font-style="italic" font-weight="700" stroke-width="1.6" letter-spacing="2">${newYear}</text>
<g transform="translate(440 430)"><circle cx="0" cy="0" r="34"/><path d="M0 0V-24M0 0l4 -22"/><path d="M0 -30v5M30 0h-5M0 30v-5M-30 0h5"/><circle cx="0" cy="0" r="2.4"/></g>
<g transform="translate(470 220)"><path d="M0 -40v80M-40 0h80M-28 -28l56 56M-28 28l56 -56M-15 -37l30 74M-37 -15l74 30M-37 15l74 -30M-15 37l30 -74" stroke-width="1.8" stroke-dasharray="2 9"/><circle cx="0" cy="0" r="5"/></g>
<g transform="translate(120 450)"><path d="M0 -30v60M-30 0h60M-21 -21l42 42M-21 21l42 -42" stroke-width="1.8" stroke-dasharray="3 8"/><circle cx="0" cy="0" r="4"/></g>
<g transform="translate(330 470) rotate(-18)"><path d="M0 56L20 0h14l20 56z"/><path d="M27 0c-6 -14 4 -22 12 -16M27 0c8 -12 22 -6 18 6M27 0c-14 -6 -20 6 -12 12"/></g>
<g transform="translate(300 230) rotate(10)"><path d="M0 58L24 0l24 58z"/><path d="M7 40h34M14 22h20"/><circle cx="24" cy="-6" r="6"/></g>
<g transform="translate(420 70)"><path d="M0 -18v-10"/><circle cx="0" cy="0" r="18"/><path d="M-18 0h36M0 -18v36M-13 -12c8 6 18 6 26 0M-13 12c8 -6 18 -6 26 0"/></g>
<g transform="translate(36 300)"><path d="M0 -12l3.5 8.5 9 .5-7 6 2.5 9-8-5-8 5 2.5-9-7-6 9-.5z"/></g>
<g transform="translate(520 330)"><path d="M0 -10l3 7 7.5 .5-5.8 5 2 7.5-6.7-4.2-6.7 4.2 2-7.5-5.8-5 7.5-.5z"/></g>
<g transform="translate(250 40)" stroke-width="2"><path d="M0 -10v20M-10 0h20"/></g>
<g transform="translate(540 520)" stroke-width="2"><path d="M0 -10v20M-10 0h20"/></g>
<g transform="translate(150 40)" stroke-width="2"><path d="M0 0c6 -8 12 8 18 0s12 8 18 0"/></g>
<g transform="translate(380 330)" stroke-width="2"><path d="M0 0c6 -8 12 8 18 0s12 8 18 0"/></g>
<g transform="translate(40 530)" stroke-width="2"><path d="M0 0c6 -8 12 8 18 0s12 8 18 0"/></g>
</svg>`;
export const NYE_DOODLE_SVG = nyeDoodleSvg(2027);

export const NYE_SPARKLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 340 340" fill="#F5D38C">
<path d="M40 30l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><path d="M250 70l2.4 7 7 2.4-7 2.4-2.4 7-2.4-7-7-2.4 7-2.4z" opacity=".8"/><path d="M130 150l3.4 10 10 3.4-10 3.4-3.4 10-3.4-10-10-3.4 10-3.4z"/><path d="M300 230l2.6 7.5 7.5 2.6-7.5 2.6-2.6 7.5-2.6-7.5-7.5-2.6 7.5-2.6z" opacity=".8"/><path d="M60 280l3 8.5 8.5 3-8.5 3-3 8.5-3-8.5-8.5-3 8.5-3z"/><circle cx="200" cy="300" r="2.4"/><circle cx="90" cy="110" r="2"/><circle cx="320" cy="40" r="2.2"/><circle cx="180" cy="40" r="1.8"/>
</svg>`;

// The doodles take the coming year, so the page never shows last year's number.
export const nyeDoodleCss = (newYear) => `.nye-doodles,.nye-sparkles{position:absolute;inset:0;z-index:0;pointer-events:none}
.nye-doodles{background-image:${christmasSvgUrl(nyeDoodleSvg(newYear))};background-size:560px 560px;opacity:.15}
.nye-sparkles{background-image:${christmasSvgUrl(NYE_SPARKLE_SVG)};background-size:340px 340px;opacity:.45;animation:nye-sparkle 7s ease-in-out infinite}
@keyframes nye-sparkle{0%,100%{opacity:.25}50%{opacity:.45}}
@media(max-width:600px){.nye-doodles{background-size:440px 440px;opacity:.13}}
@media(prefers-reduced-motion:reduce){.nye-sparkles{animation:none}}`;
export const NYE_DOODLE_CSS = nyeDoodleCss(2027);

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
