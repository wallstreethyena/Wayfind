// lib/festivalsBackdrop.js: the Festivals in Florida page's art. A fair at dusk:
// a slow ferris wheel, big tops along the bottom of the screen and the string of
// flags the Gasparilla ship flies. All drawn in code, behind the cards, moved with
// transforms only and still for anyone who asks for less motion. Pure strings,
// server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

const FLAGS = ["#FF5D5D", "#FFD84D", "#36D6B0", "#FF9A3D", "#7FC4FF", "#FF7FB6"];

const CABINS = 10;
const wheel = () => {
  let spokes = "", cabins = "";
  for (let i = 0; i < CABINS; i += 1) {
    const a = (i / CABINS) * Math.PI * 2;
    const x = (200 + Math.cos(a) * 160).toFixed(1), y = (200 + Math.sin(a) * 160).toFixed(1);
    spokes += `M200 200L${x} ${y}`;
    cabins += `<circle cx="${x}" cy="${y}" r="17" fill="${FLAGS[i % FLAGS.length]}"/><path d="M${Number(x) - 13} ${y}h26" stroke="#0A1B4B" stroke-width="4"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><g fill="none" stroke="#A9C4FF" stroke-linecap="round"><circle cx="200" cy="200" r="160" stroke-width="6"/><circle cx="200" cy="200" r="118" stroke-width="3"/><path d="${spokes}" stroke-width="3"/></g><circle cx="200" cy="200" r="20" fill="#FFD84D"/>${cabins}</svg>`;
};
export const FEST_WHEEL_SVG = wheel();
export const FEST_LEGS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" width="200" height="220"><path d="M100 8L30 214M100 8L170 214M58 130H142" fill="none" stroke="#A9C4FF" stroke-width="8" stroke-linecap="round"/></svg>`;

const tent = (x, w, h, a, b) => {
  const top = 90 - h, eave = 58, step = w / 6;
  let stripes = "";
  for (let i = 0; i < 6; i += 1) stripes += `<path fill="${i % 2 ? a : b}" d="M${x} ${top}L${x - w / 2 + i * step} ${eave}V90H${x - w / 2 + (i + 1) * step}V${eave}Z"/>`;
  return `${stripes}<path d="M${x} ${top}V${top - 12}" stroke="${b}" stroke-width="2"/><path fill="${a}" d="M${x} ${top - 12}L${x + 13} ${top - 8}L${x} ${top - 4}Z"/>`;
};
export const FEST_TENTS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 90" width="360" height="90">${tent(60, 104, 66, "#FF5D5D", "#FFF3D6")}${tent(170, 78, 50, "#FFD84D", "#24479F")}${tent(286, 120, 74, "#36D6B0", "#FFF3D6")}</svg>`;

export const FEST_BACKDROP_LAYERS = Object.freeze(["ff-legs", "ff-wheel", "ff-tents"]);
export const FEST_BACKDROP_CSS = `:is(.ff-legs,.ff-wheel,.ff-tents){position:fixed;z-index:0;pointer-events:none;background-repeat:no-repeat;background-size:100% auto}
.ff-wheel{right:-90px;bottom:36px;width:260px;aspect-ratio:1;opacity:.2;background-image:${christmasSvgUrl(FEST_WHEEL_SVG)};animation:ff-turn 70s linear infinite}
.ff-legs{right:-30px;bottom:0;width:140px;aspect-ratio:200/220;opacity:.2;background-image:${christmasSvgUrl(FEST_LEGS_SVG)}}
.ff-tents{left:0;right:0;bottom:0;height:64px;opacity:.34;background-repeat:repeat-x;background-size:256px 64px;background-image:${christmasSvgUrl(FEST_TENTS_SVG)}}
/* Solid, so the wheel passes behind the Group Vote words, never through them. */
.wf-hp[data-holiday-theme="festivals"] .wf-pwf{background:linear-gradient(150deg,#17388F,#0A1B4B)}
@keyframes ff-turn{to{transform:rotate(360deg)}}
@media(min-width:720px){.ff-wheel{right:max(-40px,calc(50% - 720px));width:380px}.ff-legs{right:max(50px,calc(50% - 630px));width:200px}.ff-tents{height:90px;background-size:360px 90px}}
@media(prefers-reduced-motion:reduce){.ff-wheel{animation:none}}`;
export const FEST_FLAG_COLORS = Object.freeze(FLAGS);
