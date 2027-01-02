// lib/valentinesHearts.js: the hearts that float up behind the Valentine's
// look. ONE source for both places that wear it: the Valentine's pages
// (app/components/HolidayPage.js, theme `hearts`) and the home page's seasonal
// sky (app/components/HomeSeasonBackdrop.js). Owner 2027-01-02: the home page
// background should be the same as the Valentine's page, "same animations".
// Drawn in code, moved with transforms only. prefers-reduced-motion: no hearts.
// Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

const HEART_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -14 30 25" width="30" height="25"><path fill="#FF7D9F" d="M0 9C-14-1-13-13-5-13-2-13 0-10 0-8 0-10 2-13 5-13 13-13 14-1 0 9Z"/></svg>`;
// left %, size px, rise seconds, delay seconds, sideways drift px
const HEARTS = [[6, 18, 19, 0, 24], [17, 12, 23, -7, -18], [29, 22, 21, -13, 20], [41, 14, 25, -3, -22], [53, 20, 20, -16, 18], [64, 12, 24, -9, -16], [75, 24, 22, -5, 22], [86, 14, 26, -18, -20], [95, 18, 21, -11, 16]];

export const VALENTINES_HEART_COUNT = HEARTS.length;

const rules = HEARTS.map(([left, size, rise, delay, drift], i) => `.wf-vh-heart:nth-child(${i + 1}){left:${left}%;width:${size}px;height:${Math.round(size * 25 / 30)}px;--wf-vh-dx:${drift}px;animation-duration:${rise}s;animation-delay:${delay}s}`).join("\n");

// The hearts are fixed to the screen, and clip-path keeps them inside the box
// they belong to, so they never drift over the footer under a holiday page.
export const VALENTINES_HEARTS_CSS = `.wf-vh{position:absolute;inset:0;z-index:0;clip-path:inset(0);pointer-events:none}
.wf-vh-heart{position:fixed;bottom:-40px;display:block;opacity:0;pointer-events:none;background:${christmasSvgUrl(HEART_SVG)} center/contain no-repeat;animation:wf-vh-rise 20s linear infinite;will-change:transform,opacity}
${rules}
@keyframes wf-vh-rise{0%{opacity:0;transform:translate3d(0,0,0) rotate(-8deg)}10%{opacity:.5}50%{transform:translate3d(var(--wf-vh-dx),-55vh,0) rotate(8deg)}85%{opacity:.36}100%{opacity:0;transform:translate3d(0,-112vh,0) rotate(-6deg)}}
@media(max-width:600px){.wf-vh-heart:nth-child(even){display:none}}
@media(prefers-reduced-motion:reduce){.wf-vh{display:none !important}}`;
