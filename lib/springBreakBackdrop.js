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

// Thin gold light lines on a seamless tile, like sunset glints.
export const SB_WAVES_TILE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240" fill="none" stroke="#FFD49A" stroke-linecap="round">
<path d="M0 40c40-14 80-14 120 0s80 14 120 0 80-14 120 0 80 14 120 0" stroke-width="1.6" opacity=".55"/>
<path d="M-60 120c40-14 80-14 120 0s80 14 120 0 80-14 120 0 80 14 120 0 80-14 120 0" stroke-width="1.2" opacity=".4"/>
<path d="M0 200c40-14 80-14 120 0s80 14 120 0 80-14 120 0 80 14 120 0" stroke-width="1.6" opacity=".5"/>
<circle cx="70" cy="86" r="1.8" fill="#FFE29A" stroke="none" opacity=".7"/><circle cx="300" cy="160" r="1.6" fill="#FFE29A" stroke="none" opacity=".6"/><circle cx="410" cy="70" r="1.4" fill="#FFE29A" stroke="none" opacity=".6"/>
</svg>`;

// The sun sitting on the horizon behind the opening, with its reflection.
export const SB_SUN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220" width="400" height="220"><defs><linearGradient id="sbSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A6"/><stop offset="1" stop-color="#FF9B4A"/></linearGradient></defs><circle cx="200" cy="150" r="108" fill="url(#sbSun)"/><g fill="#C9466C" opacity=".55"><rect x="80" y="150" width="240" height="7" rx="3.5"/><rect x="96" y="170" width="208" height="6" rx="3"/><rect x="118" y="188" width="164" height="5" rx="2.5"/><rect x="146" y="204" width="108" height="4" rx="2"/></g></svg>`;

export const SB_BACKDROP_CSS = `.sb-sky,.sb-waves{position:absolute;inset:0;z-index:0;pointer-events:none}
.sb-sky{height:30rem;background:${christmasSvgUrl(SB_SUN_SVG)} 50% 15.5rem/min(78vw,400px) auto no-repeat,${christmasSvgUrl(SB_PALM_LEFT_SVG)} -46px 4.5rem/150px auto no-repeat,${christmasSvgUrl(SB_PALM_RIGHT_SVG)} calc(100% + 46px) 6rem/130px auto no-repeat;opacity:.92}
.sb-waves{top:27rem;background-image:${christmasSvgUrl(SB_WAVES_TILE_SVG)};background-size:480px 240px;opacity:.14;mask-image:linear-gradient(180deg,#000,#0008 40rem,#0000 90rem)}
@media(min-width:720px){.sb-sky{background-size:min(60vw,420px) auto,200px auto,170px auto;background-position:50% 15rem,max(0px,calc(50% - 560px)) 3rem,min(calc(100% + 30px),calc(50% + 590px)) 5rem}}
@media(max-width:600px){.sb-waves{opacity:.1}}`;
