// The home page's seasonal background art (owner 2026-12-29). Which season is
// showing is lib/homeSeasonBackdrop.js; this file is only how each one looks.
// Pure strings, server safe, and loaded on the home page only after the page
// has loaded (app/components/HomeSeasonBackdrop.js is a lazy chunk).
//
//   nye         the New Year's Eve page's sky: black, the gold and jewel-tone
//               line fireworks tile and gold sparkles (lib/newYearsBackdrop.js),
//               with the page's live canvas fireworks (NewYearsFireworks) going
//               off now and then.
//   valentines  the Valentine's page's look (lib/holidayThemes.js valentines):
//               deep rose, the hand drawn hearts, LOVE and XOXO wallpaper
//               (lib/valentinesDoodles.js) and a few hearts floating up.
//
// Every layer sits on one fixed element behind the page (z-index -1,
// pointer-events none), so taps always reach the page and nothing moves the
// layout. prefers-reduced-motion: the sky and the wallpaper stay, nothing
// moves (no fireworks, no rising hearts, no twinkle).
//
// READABLE TEXT. The home page's words sit on its own dark cards or directly
// on this sky. The rose glow at the top of the Valentine's sky is kept dim
// enough that the home page's grey secondary words still read (contrast at
// least 4.5:1 against the brightest point; scripts/test-home-season-backdrop.mjs
// computes it). The visitor homepage's faintest grey is lifted to a rose tint
// for the same reason, the way the Christmas backdrop did it.
import { christmasSvgUrl } from "./christmasBackdrop.js";
import { NYE_BG_GRADIENT, NYE_FIREWORKS_TILE_SVG, NYE_SPARKLE_SVG } from "./newYearsBackdrop.js";
import { VALENTINES_DOODLES_SVG } from "./valentinesDoodles.js";
import { HOLIDAY_THEMES } from "./holidayThemes.js";

const VAL = HOLIDAY_THEMES.valentines;

// The Valentine's page's top glow (#8E1238) over its base (#4A0A22) and deep
// (#360617) colors, with the glow dimmed for the home page's smaller grey type.
export const HOME_VAL_GLOW_RGB = Object.freeze([142, 18, 56]);
export const HOME_VAL_GLOW_ALPHA = 0.25;
export const HOME_VAL_STOPS = Object.freeze([VAL.base, VAL.deep, "#2A0512"]);
export const HOME_VAL_BG = `radial-gradient(120% 48% at 50% 0%,rgba(${HOME_VAL_GLOW_RGB.join(",")},${HOME_VAL_GLOW_ALPHA}) 0%,rgba(${HOME_VAL_GLOW_RGB.join(",")},0) 72%),linear-gradient(180deg,${HOME_VAL_STOPS[0]} 0%,${HOME_VAL_STOPS[1]} 55%,${HOME_VAL_STOPS[2]} 100%)`;
// The visitor homepage's faint grey (.it-page --it-faint #6E7A8C) on the rose sky.
export const HOME_VAL_IT_FAINT = "#D9B9C3";

export const HOME_FIREWORKS_REPLAY_S = 14;
export const HOME_HEART_COUNT = 9;
const HEART_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -14 30 25" width="30" height="25"><path fill="#FF7D9F" d="M0 9C-14-1-13-13-5-13-2-13 0-10 0-8 0-10 2-13 5-13 13-13 14-1 0 9Z"/></svg>`;
// left %, size px, rise seconds, delay seconds, sideways drift px
const HEARTS = [[6, 18, 19, 0, 24], [17, 12, 23, -7, -18], [29, 22, 21, -13, 20], [41, 14, 25, -3, -22], [53, 20, 20, -16, 18], [64, 12, 24, -9, -16], [75, 24, 22, -5, 22], [86, 14, 26, -18, -20], [95, 18, 21, -11, 16]];
if (HEARTS.length !== HOME_HEART_COUNT) throw new Error("HOME_HEART_COUNT must match the hearts list");

// Off while the Christmas backdrop is on (it owns the whole site then) and on
// any screen that paints its own theme (the home map sets data-wf-own-theme).
export const HOME_SEASON_GATE = 'html:not([data-wf-xmas="on"]):not(:has([data-wf-own-theme]))';
const G = HOME_SEASON_GATE;

// The home page's own dark fills, see-through so the sky shows behind them.
// The cards, sheets and bars keep their own backgrounds.
// Every opaque wrapper between <body> and the home content. The app shell's
// outer root is .wf-xmas-canvas (app/home.js) and paints the page colour itself,
// so leaving it off hid the whole sky on the live page (Dec 30). The Christmas
// backdrop clears the same wrappers (lib/christmasBackdrop.js).
const CLEAR = [
  `${G} body`,
  `${G} .wf-xmas-canvas`,
  `${G} .wf-page-canvas`,
  `${G} .wf-shell`,
  `${G} .wf-topbar`,
  `${G} .wf8.is-open .wf8-menusec`,
  `${G} .wf8.is-open .wf8-mbar`,
  `${G} .it-page`,
].join(",\n");

const BASE_CSS = `.wf-hs-bg{display:none}
${G} .wf-hs-bg{display:block;position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
${CLEAR}{background-color:transparent !important;background-image:none !important}
.wf-hs-tile,.wf-hs-sparkles,.wf-hs-hearts{position:absolute;inset:0;pointer-events:none}
.wf-hs-fireworks{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.78}`;

const NYE_CSS = `${BASE_CSS}
${G} .wf-hs-bg[data-season="nye"]{background:${NYE_BG_GRADIENT}}
.wf-hs-bg[data-season="nye"] .wf-hs-tile{background-image:${christmasSvgUrl(NYE_FIREWORKS_TILE_SVG)};background-size:600px 600px;opacity:.26}
.wf-hs-bg[data-season="nye"] .wf-hs-sparkles{background-image:${christmasSvgUrl(NYE_SPARKLE_SVG)};background-size:340px 340px;opacity:.22;animation:wf-hs-twinkle 6s ease-in-out infinite}
${G} .wf-topbar{border-bottom-color:rgba(233,194,122,.32) !important}
@keyframes wf-hs-twinkle{0%,100%{opacity:.16}50%{opacity:.34}}
@media(max-width:600px){.wf-hs-bg[data-season="nye"] .wf-hs-tile{background-size:460px 460px;opacity:.22}}
@media(prefers-reduced-motion:reduce){.wf-hs-fireworks{display:none !important}.wf-hs-sparkles{animation:none !important}}`;

const heartRules = HEARTS.map(([left, size, rise, delay, drift], i) => `.wf-hs-heart:nth-child(${i + 1}){left:${left}%;width:${size}px;height:${Math.round(size * 25 / 30)}px;--wf-hs-dx:${drift}px;animation-duration:${rise}s;animation-delay:${delay}s}`).join("\n");

const VALENTINES_CSS = `${BASE_CSS}
${G} .wf-hs-bg[data-season="valentines"]{background:${HOME_VAL_BG}}
.wf-hs-bg[data-season="valentines"] .wf-hs-tile{background-image:${christmasSvgUrl(VALENTINES_DOODLES_SVG)};background-size:${VAL.doodleTile};opacity:.18}
.wf-hs-heart{position:absolute;bottom:-40px;display:block;opacity:0;background:${christmasSvgUrl(HEART_SVG)} center/contain no-repeat;animation:wf-hs-rise 20s linear infinite;will-change:transform,opacity}
${heartRules}
${G} .wf-topbar{border-bottom-color:rgba(245,154,181,.34) !important}
${G} .it-page{--it-faint:${HOME_VAL_IT_FAINT}}
@keyframes wf-hs-rise{0%{opacity:0;transform:translate3d(0,0,0) rotate(-8deg)}10%{opacity:.5}50%{transform:translate3d(var(--wf-hs-dx),-55vh,0) rotate(8deg)}85%{opacity:.36}100%{opacity:0;transform:translate3d(0,-112vh,0) rotate(-6deg)}}
@media(max-width:600px){.wf-hs-heart:nth-child(even){display:none}}
@media(prefers-reduced-motion:reduce){.wf-hs-hearts{display:none !important}}`;

/** The stylesheet for one season ("nye" or "valentines"); "" for anything else. */
export function homeSeasonCss(season) {
  if (season === "nye") return NYE_CSS;
  if (season === "valentines") return VALENTINES_CSS;
  return "";
}
