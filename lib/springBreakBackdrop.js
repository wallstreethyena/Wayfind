// The Spring Break in Florida page's backdrop (owner 2026-12-16: "I definitely
// want to look like the Christmas [page], but the background needs to be like
// something Florida spring break"). Coded art, no photos and no AI pixels: a
// Gulf sunset sky (dusk purple into magenta and coral) with the sun on the
// horizon and two palm silhouettes framing the title. Owner 2026-12-21: "I
// like the sunset look make it look like that for the entire page", so the
// sunset now fills the whole page (a fixed layer behind everything) and the
// blue water is gone. Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

// The sunset, top to bottom of the screen: dusk purple at the top, magenta
// in the middle, a warm coral glow at the bottom where the sun sets. Painted
// on a fixed layer, so every scroll position looks like the top of the page.
// The bottom stops short of bright orange so white text keeps its contrast.
export const SB_BG_GRADIENT = [
  "radial-gradient(120% 55% at 50% 108%,rgba(255,190,110,.5),rgba(255,190,110,0) 70%)",
  "linear-gradient(180deg,#2B1748 0%,#5A2268 26%,#8E2F6E 52%,#B83E69 76%,#D2525F 100%)",
].join(",");

// A palm silhouette: a curved trunk and seven fronds, in the dusk purple.
function palm(flip = false) {
  const t = flip ? ' transform="translate(220 0) scale(-1 1)"' : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 420" width="220" height="420"><g${t} fill="#1A0E2E"><path d="M108 418c4-70 2-138-6-196-6-44-14-80-24-108l9-3c11 29 19 66 25 110 8 60 10 128 6 197z"/><path d="M84 110C60 84 26 76 2 86c26-2 52 6 76 30z"/><path d="M86 106C70 70 40 46 8 44c30 10 56 34 72 68z"/><path d="M90 104C92 66 80 30 58 6c14 28 20 62 22 98z"/><path d="M92 106c18-32 46-52 80-56-30 12-54 34-70 62z"/><path d="M90 110c30-20 66-22 98-8-32-4-64 2-92 18z"/><path d="M88 114c22 2 44 16 60 40-20-18-40-28-62-32z"/><path d="M84 116c-16 10-28 28-32 52 8-22 20-38 36-46z"/><circle cx="88" cy="112" r="7"/><circle cx="96" cy="118" r="5"/></g></svg>`;
}

export const SB_PALM_LEFT_SVG = palm(false);
export const SB_PALM_RIGHT_SVG = palm(true);

// The sun sitting on the horizon behind the opening, with its reflection.
export const SB_SUN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" width="400" height="220"><defs><linearGradient id="sbSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A6"/><stop offset="1" stop-color="#FF9B4A"/></linearGradient></defs><circle cx="200" cy="150" r="108" fill="url(#sbSun)"/><g fill="#C9466C" opacity=".55"><rect x="80" y="150" width="240" height="7" rx="3.5"/><rect x="96" y="170" width="208" height="6" rx="3"/><rect x="118" y="188" width="164" height="5" rx="2.5"/><rect x="146" y="204" width="108" height="4" rx="2"/></g></svg>`;

// The sea along the bottom of the screen: two swells that roll past each other, a
// sailboat that drifts across and a dolphin that leaps now and then. Behind the
// cards like the Christmas snow, moved with transforms only, still for anyone who
// asks for less motion.
const swell = (fill, amp) => `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="70" viewBox="0 0 240 70"><path fill="${fill}" d="M0 ${20 + amp}C30 ${20 + amp} 30 ${20 - amp} 60 ${20 - amp}S90 ${20 + amp} 120 ${20 + amp}S150 ${20 - amp} 180 ${20 - amp}S210 ${20 + amp} 240 ${20 + amp}V70H0Z"/><path fill="none" stroke="#FFE3B0" stroke-width="2" stroke-opacity=".6" d="M0 ${20 + amp}C30 ${20 + amp} 30 ${20 - amp} 60 ${20 - amp}S90 ${20 + amp} 120 ${20 + amp}S150 ${20 - amp} 180 ${20 - amp}S210 ${20 + amp} 240 ${20 + amp}"/></svg>`;
export const SB_SWELL_BACK_SVG = swell("#7A2C74", 6);
export const SB_SWELL_FRONT_SVG = swell("#4A1E5E", 8);
export const SB_BOAT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="80" viewBox="0 0 72 80"><path fill="#FFE9C9" d="M38 6C50 22 60 40 64 54L38 56Z"/><path fill="#FF9FB0" d="M33 12C28 30 18 46 8 55L33 56Z"/><path stroke="#FFD27A" stroke-width="3" d="M35.500 2V62"/><path fill="#FFD27A" d="M4 61C26 65 48 64 68 60C64 72 58 78 52 79H20C12 77 7 70 4 61Z"/></svg>`;
export const SB_DOLPHIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="88" viewBox="-58 -35 112 88"><path fill="#E3B8F4" d="M-44 30C-38 2-10-18 14-14C26-12 34-4 38 4L52 10C54 13 50 15 46 14L34 14C24 14 14 8 2 10C-14 12-28 20-34 32C-32 40-34 46-40 52C-44 46-46 42-56 42C-54 36-50 32-44 30ZM-12-11C-10-22-4-30 7-33C5-25 7-19 12-13ZM15 8C13 19 5 27-4 30C0 21 0 14 1 9Z"/><circle cx="28" cy="1" r="2.4" fill="#3A1550"/></svg>`;

export const SB_BACKDROP_LAYERS = Object.freeze(["sb-sun", "sb-palm sb-palm-l", "sb-palm sb-palm-r", "sb-swell sb-swell-back", "sb-boat", "sb-dolphin", "sb-swell sb-swell-front"]);

export const SB_BACKDROP_CSS = `:is(.sb-sun,.sb-palm,.sb-swell,.sb-boat,.sb-dolphin){z-index:0;pointer-events:none;background-repeat:no-repeat;background-size:100% auto}
.sb-sun{position:absolute;top:15.5rem;left:50%;width:min(78vw,400px);aspect-ratio:400/220;transform:translateX(-50%);opacity:.92;background-image:${christmasSvgUrl(SB_SUN_SVG)}}
.sb-palm{position:absolute;opacity:.92;aspect-ratio:220/420;transform-origin:50% 100%;animation:sb-sway 7s ease-in-out infinite alternate}
.sb-palm-l{top:4.5rem;left:-46px;width:150px;background-image:${christmasSvgUrl(SB_PALM_LEFT_SVG)}}
.sb-palm-r{top:6rem;right:-46px;width:130px;animation-duration:8.5s;animation-delay:-3s;background-image:${christmasSvgUrl(SB_PALM_RIGHT_SVG)}}
.sb-swell{position:fixed;left:0;bottom:0;width:calc(100% + 240px);height:70px;background-repeat:repeat-x;background-size:240px 70px}
.sb-swell-back{bottom:16px;opacity:.75;background-image:${christmasSvgUrl(SB_SWELL_BACK_SVG)};animation:sb-roll 11s linear infinite reverse}
.sb-swell-front{opacity:.9;background-image:${christmasSvgUrl(SB_SWELL_FRONT_SVG)};animation:sb-roll 7s linear infinite}
.sb-boat{position:fixed;left:0;bottom:50px;width:64px;aspect-ratio:72/80;background-image:${christmasSvgUrl(SB_BOAT_SVG)};animation:sb-sail 46s linear -14s infinite}
.sb-dolphin{position:fixed;left:58%;bottom:20px;width:66px;aspect-ratio:112/88;opacity:0;background-image:${christmasSvgUrl(SB_DOLPHIN_SVG)};animation:sb-leap 13s linear 3s infinite}
/* Solid, so the boat and the icons pass behind the Group Vote words, never through them. */
.wf-hp[data-holiday-theme="spring-break"] .wf-pwf{background:linear-gradient(150deg,#4A1E5E,#2A1240)}
@keyframes sb-sway{from{transform:rotate(-1.6deg)}to{transform:rotate(2.2deg)}}
@keyframes sb-roll{to{transform:translate3d(-240px,0,0)}}
@keyframes sb-sail{0%{transform:translate3d(-80px,0,0) rotate(-4deg)}25%{transform:translate3d(24vw,3px,0) rotate(4deg)}50%{transform:translate3d(50vw,0,0) rotate(-4deg)}75%{transform:translate3d(76vw,3px,0) rotate(4deg)}100%{transform:translate3d(calc(100vw + 20px),0,0) rotate(-4deg)}}
@keyframes sb-leap{0%{opacity:1;transform:translate3d(-70px,60px,0) rotate(-48deg)}3%{transform:translate3d(-42px,-24px,0) rotate(-26deg)}6%{transform:translate3d(0,-58px,0) rotate(6deg)}9%{transform:translate3d(42px,-24px,0) rotate(38deg)}12%{opacity:1;transform:translate3d(70px,60px,0) rotate(58deg)}12.1%,100%{opacity:0;transform:translate3d(70px,60px,0)}}
@media(min-width:720px){.sb-sun{top:15rem;width:min(60vw,420px)}.sb-palm-l{top:3rem;left:max(0px,calc(50% - 660px));width:200px}.sb-palm-r{top:5rem;right:max(-30px,calc(50% - 680px));width:170px}.sb-boat{width:84px}.sb-dolphin{left:86%;width:84px}}
@media(prefers-reduced-motion:reduce){.sb-palm,.sb-swell,.sb-boat,.sb-dolphin{animation:none}.sb-boat{left:12%}}`;
