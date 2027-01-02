// The home page's seasonal background art (owner 2026-12-29). Which season is
// showing is lib/homeSeasonBackdrop.js; this file is only how each one looks.
// Pure strings, server safe, and loaded on the home page only after the page
// has loaded (app/components/HomeSeasonBackdrop.js is a lazy chunk).
//
//   nye         the New Year's Eve page's sky: black, the gold and jewel-tone
//               line fireworks tile and gold sparkles (lib/newYearsBackdrop.js),
//               with the page's live canvas fireworks (NewYearsFireworks) going
//               off now and then.
//   valentines  the Valentine's page's own background, piece for piece (owner
//               2027-01-02: "the background for gowayfind should match ... the
//               valentine's day page, same animations, same everything"): its
//               rose sky, its hand drawn wallpaper at its strength, its string
//               of hearts and its floating hearts. Every value is read from
//               lib/holidayThemes.js and lib/valentinesHearts.js, never copied,
//               so a change to the Valentine's page changes the home page too.
//
// Every layer sits on one fixed element behind the page (z-index -1,
// pointer-events none), so taps always reach the page and nothing moves the
// layout. prefers-reduced-motion: the sky and the wallpaper stay, nothing
// moves (no fireworks, no rising hearts, no twinkle).
//
// READABLE TEXT. The home page's words sit on its own dark cards or directly
// on this sky. The Valentine's rose is too bright for the home page's greys, so
// words that sit on it wear the Valentine's page's own text colors instead
// (at least 4.5:1 at the brightest point; scripts/test-home-season-backdrop.mjs
// computes it). The sky itself is never dimmed.
import { christmasSvgUrl } from "./christmasBackdrop.js";
import { NYE_BG_GRADIENT, NYE_FIREWORKS_TILE_SVG, NYE_SPARKLE_SVG } from "./newYearsBackdrop.js";
import { VALENTINES_HEARTS_CSS } from "./valentinesHearts.js";
import { HOLIDAY_THEMES } from "./holidayThemes.js";

const VAL = HOLIDAY_THEMES.valentines;

export const HOME_FIREWORKS_REPLAY_S = 14;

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
.wf-hs-tile,.wf-hs-sparkles{position:absolute;inset:0;pointer-events:none}
.wf-hs-fireworks{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.78}`;

const NYE_CSS = `${BASE_CSS}
${G} .wf-hs-bg[data-season="nye"]{background:${NYE_BG_GRADIENT}}
.wf-hs-bg[data-season="nye"] .wf-hs-tile{background-image:${christmasSvgUrl(NYE_FIREWORKS_TILE_SVG)};background-size:600px 600px;opacity:.26}
.wf-hs-bg[data-season="nye"] .wf-hs-sparkles{background-image:${christmasSvgUrl(NYE_SPARKLE_SVG)};background-size:340px 340px;opacity:.22;animation:wf-hs-twinkle 6s ease-in-out infinite}
${G} .wf-topbar{border-bottom-color:rgba(233,194,122,.32) !important}
@keyframes wf-hs-twinkle{0%,100%{opacity:.16}50%{opacity:.34}}
@media(max-width:600px){.wf-hs-bg[data-season="nye"] .wf-hs-tile{background-size:460px 460px;opacity:.22}}
@media(prefers-reduced-motion:reduce){.wf-hs-fireworks{display:none !important}.wf-hs-sparkles{animation:none !important}}`;

// The home page's grey and orange words that sit straight on the sky (no card
// behind them). Found by opening both home pages and measuring every word
// (2027-01-02). Words on the home page's dark cards keep their own colors.
const ON_SKY = [
  ".wf-topbar :is(.wf-navtab:not(.is-on),.wf-dest)",
  ".wf-weather-button span",
  ".wf8 :is(.wf8-mhd,.wf8-rhead h2)",
  ":is(.wf-rail-deck,.wf-events-railhd)",
  '.wf8-menusec p:is([style*="8B93A1" i],[style*="94A3B8" i],[style*="139, 147, 161"],[style*="148, 163, 184"])',
  'section:is([aria-label="This week in Florida"],[aria-label="Read the local edit"])>div:first-child',
  'section[aria-label="This week in Florida"]>div:nth-child(2)>span',
  ".wf-home-foot :is(a,button)",
  '.wf-home-foot [style*="opacity"]',
  ".wf-home-foot section>div:first-child",
].map((s) => `${G} ${s}`).join(",\n");

const VALENTINES_CSS = `${BASE_CSS}
${VALENTINES_HEARTS_CSS}
${G} .wf-hs-bg[data-season="valentines"]{background:${VAL.bg}}
.wf-hs-bg[data-season="valentines"] .wf-hs-tile{background-image:${christmasSvgUrl(VAL.doodles)};background-size:${VAL.doodleTile};opacity:${VAL.doodleOpacity}}
/* The string of hearts hangs from the top of the header, behind the logo row. */
${G} .it-page{position:relative}
${G} :is(.wf-topbar,.it-page)::before{content:"";position:absolute;top:max(0px,calc(env(safe-area-inset-top,0px) - 14px));left:0;right:0;height:22px;pointer-events:none;background:${christmasSvgUrl(VAL.headerGarland)} 50% 0/400px 22px repeat-x}
${G} .wf-topbar::before{z-index:-1}
${G} .wf-topbar{border-bottom-color:${VAL.line}57 !important}
@media(max-width:600px){${G} :is(.wf-topbar,.it-page)::before{height:17px;background-size:309px 17px}}
${G} .it-page{--it-soft:${VAL.muted};--it-faint:${VAL.soft}}
${G} .it-kicker{color:${VAL.accent}}
${ON_SKY}{color:${VAL.muted} !important;opacity:1 !important}
${G} .wf-navtab:not(.is-on) svg{stroke:${VAL.muted}}
${G} .wf-home-foot a>span{color:${VAL.accent} !important}`;

/** The stylesheet for one season ("nye" or "valentines"); "" for anything else. */
export function homeSeasonCss(season) {
  if (season === "nye") return NYE_CSS;
  if (season === "valentines") return VALENTINES_CSS;
  return "";
}
