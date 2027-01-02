// lib/holidayThemes.js: the only thing that may differ between holiday pages.
//
// Owner 2026-12-24: the Christmas in Florida page "is the default standard. We
// will simply change the theme and recommendations". app/components/HolidayPage.js
// is that page for every other holiday; a theme is a palette, a backdrop and a
// garland. Paint only: colors, borders and shadows, never size or position
// (lib/holidayPageStandard.js, enforced by scripts/check-holiday-page-standard.mjs).
// All art is drawn in code. Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";
import { FEST_BACKDROP_CSS, FEST_BACKDROP_LAYERS, FEST_FLAG_COLORS } from "./festivalsBackdrop.js";
import { VALENTINES_DOODLES_SVG } from "./valentinesDoodles.js";
import { VALENTINES_HEARTS_CSS } from "./valentinesHearts.js";
import { SB_BACKDROP_CSS, SB_BACKDROP_LAYERS, SB_BG_GRADIENT } from "./springBreakBackdrop.js";
import { SPRING_BREAK_DOODLES_SVG } from "./springBreakDoodles.js";

const heart = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 9C-14-1-13-13-5-13-2-13 0-10 0-8 0-10 2-13 5-13 13-13 14-1 0 9Z"/>`;
const leaf = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 18C-12 8-12-6 0-18 12-6 12 8 0 18ZM0 24V-10M0 4 6-2M0 10-6 4"/>`;
const pumpkin = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10C-22-20-30 14-10 16-4 18 4 18 10 16 30 14 22-20 0-10ZM0-10C-9-4-9 12-4 17M0-10C9-4 9 12 4 17M0-10C0-16 3-19 7-20"/>`;
const bat = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 6C-3 2-8 2-11 7-14 1-20 0-27 3-23-8-13-12-5-7L-3-12-1-8H1L3-12 5-7C13-12 23-8 27 3 20 0 14 1 11 7 8 2 3 2 0 6Z"/>`;
const doodles = (stroke, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="460" viewBox="0 0 420 460" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const FALL_DOODLES = doodles("#FFC27A", [
  leaf(64, 64, 1.5, -28), pumpkin(296, 74, 1.6), leaf(372, 196, 1.2, 34), leaf(150, 190, 1.1, 14), pumpkin(74, 314, 1.3), leaf(254, 320, 1.8, -18), leaf(376, 404, 1.2, 40), leaf(150, 424, 1.3, -36),
].join(""));
const HALLOWEEN_DOODLES = doodles("#C99BD8", [
  bat(80, 60, 1.3, -12), pumpkin(310, 86, 1.6), bat(356, 214, .9, 14), bat(150, 196, .8, 8), pumpkin(80, 320, 1.3), bat(256, 330, 1.4, -8), bat(370, 416, 1, 10), pumpkin(176, 424, .9),
].join(""));

const palm = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 30C2 14 1 2 0-8M0-8C-8-16-18-16-24-10M0-8C-6-20-4-28 4-30M0-8C8-18 18-18 24-12M0-8C10-10 18-4 20 4M0-8C-10-8-18-2-20 6"/>`;
const sun = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-9A9 9 0 1 1 0 9 9 9 0 1 1 0-9ZM0-18V-13M0 13V18M-18 0H-13M13 0H18M-13-13-9-9M9 9 13 13M-13 13-9 9M9-9 13-13"/>`;
const wave = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-24 0C-18-7-12-7-6 0S6 7 12 0 18-7 24 0M-24 9C-18 2-12 2-6 9S6 16 12 9 18 2 24 9"/>`;
const shell = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 14C-12 10-16-2-12-10-8-16 8-16 12-10 16-2 12 10 0 14ZM0 14V-14M0 14-8-12M0 14 8-12M0 14-12-4M0 14 12-4"/>`;
const BEST_OF_DOODLES = doodles("#8FE3E0", [
  palm(70, 70, 1.4, -8), sun(300, 70, 1.5), wave(372, 196, 1.2), shell(150, 196, 1.1, 14), palm(80, 330, 1.2, 10), wave(256, 320, 1.6), sun(376, 404, 1), shell(170, 424, 1.2, -20),
].join(""));

const tent = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-18-24 0V18H24V0ZM-24 0Q-18 7-12 0-6 7 0 0 6 7 12 0 18 7 24 0M-6 18 0 6 6 18M0-18V-27L9-24 0-21"/>`;
const wheelDoodle = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-20A20 20 0 1 1 0 20 20 20 0 1 1 0-20ZM0-20V20M-20 0H20M-14-14 14 14M-14 14 14-14M-3 0-14 30M3 0 14 30M-19 30H19"/>`;
const berry = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 20C-16 10-20-6-10-10-5-12-2-9 0-8 2-9 5-12 10-10 20-6 16 10 0 20ZM-9-10-3-16 0-10 3-16 9-10M0-16V-22M-6-1V1M6-1V1M0 6V8"/>`;
const notes = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M-8 12V-12L12-17V7M-8-5 12-10M-8 12A5 4 0 1 1-8 11.9M12 7A5 4 0 1 1 12 6.9"/>`;
const ticketDoodle = (x, y, s, rot = 0) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M-22-11H22V-4A4 4 0 0 0 22 4V11H-22V4A4 4 0 0 0-22-4ZM9-11V-6M9-2V2M9 6V11"/>`;
const FESTIVAL_DOODLES = doodles("#A9C4FF", [
  tent(70, 70, 1.3), notes(300, 66, 1.4, 8), berry(374, 194, 1.3, 14), ticketDoodle(150, 196, 1.2, -14), wheelDoodle(80, 320, 1.4), tent(262, 322, 1.5), notes(376, 404, 1.1, -10), berry(168, 424, 1.1, -16),
].join(""));

// The string across the top of the page, where Christmas hangs its lights.
const GARLAND_N = 9;
function garland(shape, colors, wire, { wireY = 6, dip = 20, hangY = 24, height = 44 } = {}) {
  const step = 400 / GARLAND_N;
  let d = `M0 ${wireY}`;
  let art = "";
  for (let i = 0; i < GARLAND_N; i += 1) {
    d += ` Q${((i + 0.5) * step).toFixed(1)} ${dip} ${((i + 1) * step).toFixed(1)} ${wireY}`;
    art += `<g fill="${colors[i % colors.length]}">${shape((i + 0.5) * step, hangY, i)}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 ${height}" width="400" height="${height}"><path d="${d}" fill="none" stroke="${wire}" stroke-width="1.4"/>${art}</svg>`;
}
// The Valentine's hearts. headerGarland is the same string hung higher (22px tall,
// not 44), for a header with no room above its logo: the home page in season
// (lib/homeSeasonArt.js).
const VAL_HEARTS = ["#FF7D9F", "#FFD1DC", "#E83E6F"];
const VAL_WIRE = "#F59AB599";
const valHeart = (x, y, i) => heart(x.toFixed(1), y, i % 2 ? .72 : .84, i % 2 ? 8 : -8);
const sunFill = (x, y, i) => (i % 2
  ? `<circle cx="${x.toFixed(1)}" cy="${y}" r="7.5"/>`
  : `<path transform="translate(${x.toFixed(1)} ${y}) scale(.6)" d="M0 14C-12 10-16-2-12-10-8-16 8-16 12-10 16-2 12 10 0 14Z"/>`);
const leafFill = (x, y, i) => `<path transform="translate(${x.toFixed(1)} ${y}) rotate(${i % 2 ? 18 : -18}) scale(.62)" d="M0 18C-12 8-12-6 0-18 12-6 12 8 0 18Z"/>`;

const pennant = (x, y, i) => `<path transform="translate(${x.toFixed(1)} ${y - 9}) rotate(${i % 2 ? 4 : -4})" d="M-11 0H11L0 20Z"/>`;

// What /christmas-in-florida and its topic pages wear once Christmas is over
// (owner 2027-01-01: "remove the christmas themed things globally ... christmas
// is over"). Wayfind's own dark look: no red, no doodles, no garland. The pages
// stay live because their listings still sell tickets into January.
export const AFTER_CHRISTMAS_THEME = "after-christmas";
const AFTER_CHRISTMAS_ROOT = `.xm-page[data-holiday-theme="${AFTER_CHRISTMAS_THEME}"]`;
const AFTER_CHRISTMAS_CSS = [
  [":is(.xp-plan,.xmap-pick,.xt-panel)", "border-color:#94A3B84D;background:linear-gradient(180deg,#182131,#111827);color:#F8FAFC"],
  [":is(.xt-empty,.xt-map)", "border-color:#94A3B84D;background:#111827"],
  [":is(.xp-item)", "border-color:#94A3B833;background:#0B1220"],
  [".xp-thumb", "background:#0B1220"],
  [":is(.xp-sub,.xp-meta,.xmap-note,.xmap-pick span,.xm-sort-note)", "color:#CBD5E1"],
  [":is(.xp-btn,.xt-jump a,.xt-pills a,.xm-see-all)", "border-color:#94A3B880;background:#111827;color:#F8FAFC"],
  [".xp-quiet", "border-color:transparent;background:transparent;color:#FDBA74"],
  [":is(.xp-btn[aria-pressed=\"true\"],.xp-share,.xmap-open,.xt-pills a[data-hub-link])", "border-color:#F59E4B;background:linear-gradient(180deg,#FFC27A,#F59E4B);color:#1A1206"],
  [".xt-region h2", "border-bottom-color:#94A3B84D"],
  [":is(.xt-guide a,.xt-empty a)", "color:#FDBA74"],
  [".xt-map svg path", "fill:#1E293B;stroke:#94A3B8"],
].map(([sel, paint]) => `${AFTER_CHRISTMAS_ROOT} ${sel}{${paint}}`).join("\n");

export const HOLIDAY_THEMES = Object.freeze({
  [AFTER_CHRISTMAS_THEME]: {
    bg: "linear-gradient(180deg,#0B1220 0%,#070B14 100%)",
    base: "#070B14", deep: "#0F172A", surface: "#1B2536", line: "#94A3B8", accent: "#FDBA74",
    btn: ["#FFC27A", "#F59E4B"], ink: "#1A1206", cream: "#F8FAFC", muted: "#CBD5E1", soft: "#A9B4C4",
    root: ".xm-page", extraCss: AFTER_CHRISTMAS_CSS,
  },
  valentines: {
    bg: "linear-gradient(180deg,#8E1238 0,rgba(142,18,56,0) 1100px),linear-gradient(180deg,#4A0A22,#4A0A22)",
    base: "#4A0A22", deep: "#360617", surface: "#5F1030", line: "#F59AB5", accent: "#FFB3C8",
    btn: ["#FFE1E8", "#FF9DB6"], ink: "#3D0620", cream: "#FFF5F7", muted: "#FADCE4", soft: "#F3C3D1",
    doodles: VALENTINES_DOODLES_SVG, doodleTile: "480px 560px", doodleOpacity: .24,
    garland: garland(valHeart, VAL_HEARTS, VAL_WIRE), headerGarland: garland(valHeart, VAL_HEARTS, VAL_WIRE, { wireY: 1, dip: 9, hangY: 13, height: 22 }),
    hearts: true, extraCss: VALENTINES_HEARTS_CSS,
  },
  "spring-break": {
    bg: SB_BG_GRADIENT, fixed: true, extraCss: SB_BACKDROP_CSS, layers: SB_BACKDROP_LAYERS,
    doodles: SPRING_BREAK_DOODLES_SVG, doodleTile: "480px 700px", doodleOpacity: .26,
    base: "#2B1748", deep: "#2A1240", surface: "#4A1E5E", line: "#FF9E6A", accent: "#FFC65C",
    btn: ["#FFE08A", "#FFB547"], ink: "#1B1209", cream: "#FFF7EA", muted: "#F7DCE4", soft: "#F3CFDB",
  },
  // Festivals in Florida (lib/festivals.js): a fair at dusk, with ship flags.
  festivals: {
    bg: "radial-gradient(120% 46% at 50% 0%,#24479F 0%,rgba(36,71,159,0) 66%),linear-gradient(180deg,#12307F 0%,#0D2361 46%,#0A1B4B 100%)", fixed: true,
    extraCss: FEST_BACKDROP_CSS, layers: FEST_BACKDROP_LAYERS,
    base: "#0A1B4B", deep: "#0B1E54", surface: "#1D3F95", line: "#8FB2FF", accent: "#FFD84D",
    btn: ["#FFE98A", "#FFC933"], ink: "#101A3A", cream: "#F6F9FF", muted: "#D9E5FF", soft: "#BFD1FA",
    doodles: FESTIVAL_DOODLES,
    garland: garland(pennant, FEST_FLAG_COLORS, "#A9C4FF99"),
  },
  halloween: {
    bg: "radial-gradient(120% 46% at 50% 0%,#4B2C62 0%,rgba(75,44,98,0) 66%),linear-gradient(180deg,#1E1230 0%,#130C20 44%,#0A0713 100%)",
    base: "#0A0713", deep: "#1A1127", surface: "#3A2350", line: "#A578B7", accent: "#FFB35C",
    btn: ["#FFD08A", "#F98B2B"], ink: "#21122E", cream: "#F7F0FA", muted: "#E4D5EC", soft: "#CDB9D8",
    doodles: HALLOWEEN_DOODLES,
  },
  // Best of <area> vacation pages (lib/bestOfAreas.js): Gulf water by day,
  // a sunset-yellow button. Not a holiday, but the same page and the same rules.
  "best-of": {
    bg: "radial-gradient(120% 48% at 50% 0%,#0F6E78 0%,rgba(15,110,120,0) 66%),linear-gradient(180deg,#0B3B4A 0%,#092C3A 44%,#061B26 100%)",
    base: "#061B26", deep: "#082634", surface: "#0E4656", line: "#5ED3CF", accent: "#FFD166",
    btn: ["#FFE29A", "#FFB547"], ink: "#16130A", cream: "#F2FBFB", muted: "#CFEDEE", soft: "#A9D9DB",
    doodles: BEST_OF_DOODLES,
    garland: garland(sunFill, ["#FFD166", "#FF8C6B", "#5ED3CF", "#FFF1C2"], "#5ED3CF99"),
  },
  fall: {
    bg: "radial-gradient(120% 50% at 50% 0%,#8A4318 0%,rgba(138,67,24,0) 64%),linear-gradient(180deg,#4A230F 0%,#371A0C 44%,#241007 100%)",
    base: "#241007", deep: "#2B1409", surface: "#5A2C12", line: "#E9A35B", accent: "#FFC27A",
    btn: ["#FFE0A6", "#F2A541"], ink: "#2B1204", cream: "#FFF7EC", muted: "#F6DFC6", soft: "#E8C39C",
    doodles: FALL_DOODLES,
    garland: garland(leafFill, ["#F2A541", "#D9632B", "#FFD27A", "#B5461F"], "#E9A35B99"),
  },
});

export function holidayTheme(name) {
  const theme = Object.hasOwn(HOLIDAY_THEMES, name) ? HOLIDAY_THEMES[name] : null;
  if (!theme) throw new Error("Unknown holiday theme: " + name);
  return theme;
}

/** The theme's paint for the shared pieces, scoped to its own page and filter sheet. */
export function holidayThemeCss(name) {
  const t = holidayTheme(name);
  const r = `${t.root || ".wf-hp"}[data-holiday-theme="${name}"]`;
  const m = `.xm-menu-overlay[data-holiday-theme="${name}"]`;
  const btn = `linear-gradient(180deg,${t.btn[0]},${t.btn[1]})`;
  const pill = `${t.deep}D9`;
  return `
${r}{--bg:${t.base};--surface:${t.surface};--line:${t.line}99;--gold:${t.accent};--cream:${t.cream};--muted:${t.muted};--soft:${t.soft};--hp-deep:${t.deep};--hp-line:${t.line};--hp-accent:${t.accent};--wf-holiday-action-bg:${btn};--wf-holiday-action-text:${t.ink};color:${t.cream};background:${t.fixed ? t.base : t.bg}}
${t.fixed ? `${r}{clip-path:inset(0)}${r}::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:${t.bg}}` : ""}
${t.doodles ? `${r} .wf-hp-doodles{background-image:${christmasSvgUrl(t.doodles)}${t.doodleTile ? `;background-size:${t.doodleTile};opacity:${t.doodleOpacity}` : ""}}` : ""}
${t.garland ? `${r} .wf-hp-garland{background-image:${christmasSvgUrl(t.garland)}}` : ""}
${t.extraCss || ""}
${r} .xm-hero h1{color:${t.cream};text-shadow:0 2px 12px ${t.deep}}
${r} .xm-lede{color:${t.muted};text-shadow:0 1px 8px ${t.deep}}
${r} .wf-holiday-quick-links a{border-color:${t.line};color:${t.cream};background:${pill}}
${r} .wf-holiday-quick-links a[data-holiday-tickets]{background:${btn};border-color:${t.btn[1]};color:${t.ink}}
${r} .xm-picks-label{color:${t.cream};text-shadow:0 1px 8px ${t.deep}}
${r} .xm-pick{border-color:${t.line};background:linear-gradient(165deg,${t.surface},${t.deep});box-shadow:0 8px 22px ${t.deep}99}
${r} .xm-pick-photo{background:${t.deep};border-color:${t.line}}
${r} .xm-pick-ph{background:linear-gradient(180deg,${t.surface},${t.deep});color:${t.muted}}
${r} .xm-pick h3{color:${t.cream}}
${r} .xm-pick-meta{color:${t.muted}}
${r} .xm-pick-from-lbl,${r} .xm-pick-via{color:${t.soft}}
${r} .xm-pick-amt{color:${t.cream};text-shadow:0 1px 2px ${t.deep}}
${r} .xm-pick-buy{background:${btn};color:${t.ink};border-color:${t.btn[1]}}
${r} .xm-card{--xm-cream:${t.cream};--xm-warm:${t.muted};--xm-soft:${t.soft};--xm-rose:${t.accent};--xm-ink:${t.ink};border-color:${t.line};background:radial-gradient(ellipse at 100% 0%,${t.accent}26,transparent 70%),linear-gradient(160deg,${t.surface},${t.deep});box-shadow:0 12px 26px ${t.deep}B3}
${r} .xm-photo{border-color:${t.line};background:${t.deep}}
${r} .xm-ph,${r} .xm-tile{background:radial-gradient(ellipse at 52% 33%,${t.accent}33,transparent 64%),linear-gradient(150deg,${t.surface},${t.deep});color:${t.accent}}
${r} .xm-photo-context{border-color:${t.line}99;background:${t.deep}E6;color:${t.cream}}
${r} .xm-chip,${r} .xm-temporal{border-color:${t.line};background:${t.deep}E6;color:${t.cream}}
${r} .xm-temporal[data-urgency]{background:${btn};border-color:${t.btn[1]};color:${t.ink}}
${r} .xm-card :is(h2,h3){color:${t.cream};text-shadow:0 1px 3px ${t.deep}}
${r} .xm-line{color:${t.muted};text-shadow:none}
${r} .xm-line svg{color:${t.accent};stroke:${t.accent}}
${r} .xm-buy{border-color:${t.btn[1]};background:${btn};color:${t.ink};box-shadow:0 4px 14px ${t.btn[1]}40}
${r} .xm-buybox{border-color:${t.btn[1]};background:${btn};box-shadow:0 4px 14px ${t.btn[1]}40}
${r} .xm-buybox>.xm-buy{background:none;box-shadow:none}
${r} .xm-buyalt,${r} .xm-buyalt a{color:${t.ink}}
${r} .xm-price,${r} .xm-note,${r} .xm-from,${r} .xm-via{color:${t.soft};text-shadow:none}
${r} .xm-via a{color:${t.accent}}
${r} .xm-amt{color:${t.cream};text-shadow:none}
${r} .xm-actions>button{border-color:${t.line}99;background:${pill};color:${t.cream}}
${r} .xm-actions>button svg{color:${t.accent}}
${r} .xm-actions>button[aria-pressed="true"]{border-color:${t.btn[1]};background:${btn};color:${t.ink}}
${r} .xm-actions>button[aria-pressed="true"] svg{color:${t.ink}}
${r} .xm-temporal-btn{border-color:${t.line}99;background:${pill};color:${t.cream}}
${r} .xm-temporal-btn[aria-pressed="true"]{border-color:${t.btn[1]};background:${btn};color:${t.ink}}
${r} .xm-filter-trigger{border-color:${t.btn[1]};background:${btn};color:${t.ink}}
${r} .xm-filter-badge{background:${t.deep};color:${t.cream}}
${r} .xm-map-toggle{border-color:${t.line};color:${t.cream}}
${r} .xm-map-toggle[aria-expanded="true"]{background:${t.line}33}
${r} .xm-controls{border-color:${t.line}40}
${r} .xm-count,${r} .xm-empty{color:${t.muted}}
${r} .xm-clear{color:${t.accent}}
${r} .xm-more{background:${btn};color:${t.ink};border-color:${t.btn[1]}}
${r} .wf-staycities{border-color:${t.line}66;background:${pill}}
${m}{background:${t.deep}C7}
${m} .xm-menu{border-color:${t.line}66;background:linear-gradient(160deg,${t.surface},${t.deep} 75%);color:${t.cream}}
${m} .xm-menu-head{border-color:${t.line}33}
${m} .xm-menu-kicker,${m} .xm-menu-label,${m} .xm-menu-reset{color:${t.accent}}
${m} .xm-menu h2{color:${t.cream}}
${m} .xm-menu-close{border-color:${t.line}55;color:${t.cream}}
${m} .xm-menu-choice{border-color:${t.line}44;background:${t.deep}66;color:${t.muted}}
${m} .xm-menu-choice[aria-pressed="true"]{border-color:${t.line};background:${t.line}2E;color:${t.cream}}
${m} .xm-menu-hint{color:${t.soft}}
${m} .xm-menu-select{border-color:${t.line}66;background:${t.deep};color:${t.cream};color-scheme:dark}
${m} .xm-menu-foot{border-color:${t.line}33;background:${t.deep}}
${m} .xm-menu-done{border-color:${t.btn[1]};background:${btn};color:${t.ink}}
`;
}
