// The Valentine's Day look (owner 2026-12-24): hand drawn hearts, bows, kisses
// and love notes on a deep rose field, built the same way as the Christmas page
// (lib/christmasBackdrop.js) in Valentine's colors. Worn by
// /valentines-day-in-florida and every /valentines-day-in-florida/<region>
// through app/valentines-day-in-florida/layout.js.
//
// THEME ONLY: colors, borders and art. Never size or move anything here
// (lib/holidayPageStandard.js). Place cards keep the one house look.
// All art is our own drawing, so there is no stock license to track.
// Faintness is baked into the drawing (stroke-opacity) and the doodles are a
// background on the wrapper, so a page this long adds no full page layer on a
// phone. The only thing that animates is a short strip of hearts at the top.

export const VALENTINES_BG = "#4A0A22";
export const VALENTINES_BG_TOP = "#8E1238";

const HEART = "M0 14C-20-4-34 8-28 26C-22 42-8 50 0 60C8 50 22 42 28 26C34 8 20-4 0 14Z";

export const VALENTINES_DOODLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="560" viewBox="0 0 480 560" fill="none" stroke="#FF9DB5" stroke-opacity=".25" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<defs><clipPath id="h"><path d="${HEART}"/></clipPath></defs>
<g transform="translate(48 18) rotate(-10)"><path d="${HEART}"/><path d="M0 24C-13 12-22 18-18 29C-14 39-6 44 0 50C6 44 14 39 18 29C22 18 13 12 0 24Z"/></g>
<g transform="translate(158 52)"><path d="M-8-6C-28-26-50-22-46-2C-44 16-24 14-8 6M8-6C28-26 50-22 46-2C44 16 24 14 8 6M-8-7H8V7H-8ZM-5 8C-10 26-20 36-30 44L-18 42L-14 52C-6 38 0 24 0 8M5 8C10 26 20 36 30 44L18 42L14 52C6 38 0 24 0 8M-38-6C-30-4-20-2-10 0M38-6C30-4 20-2 10 0"/></g>
<g transform="translate(262 34) rotate(12)"><path d="${HEART}"/><g clip-path="url(#h)" stroke-width="5"><path d="M-40 26L10-8M-40 44L28-4M-34 58L36 10M-20 66L36 26M-4 72L36 44"/></g></g>
<g transform="translate(372 66) rotate(-8)"><path d="M-46 0C-32-8-22-20-12-18C-6-17-4-13 0-13C4-13 6-17 12-18C22-20 32-8 46 0C32 18 16 26 0 26C-16 26-32 18-46 0ZM-46 0C-28-2-16 3 0 2C16 3 28-2 46 0M-30-4L-26-9M-18-6L-15-13M-6-6V-11M6-6V-11M18-6L15-13M30-4L26-9M-28 10L-24 5M-14 18L-12 7M0 21V7M14 18L12 7M28 10L24 5"/></g>
<g transform="translate(66 178) rotate(-6)" stroke-width="3.6"><path d="M-34-26C-24-34-18-22-26-4C-32 12-40 20-30 20C-22 20-16 16-10 12M6-8C-6-8-8 16 4 16C16 16 16-8 6-8M22-8C26 0 28 10 30 16C34 6 38-2 44-10M50 5C60 4 66-6 57-8C46-9 46 16 58 16C64 16 68 12 71 8"/></g>
<g transform="translate(214 172) rotate(-24)"><path d="M-62 14H-22M24 14H62M62 14L50 6M62 14L50 22M-62 14L-72 6M-62 14L-72 22M-52 14L-62 6M-52 14L-62 22"/><path d="M0 4C-14-10-28 0-22 14C-17 25-7 31 0 38C7 31 17 25 22 14C28 0 14-10 0 4Z"/></g>
<g transform="translate(344 160) rotate(6)" stroke-width="3.4"><path d="M-46-14L-28 14M-28-14L-46 14M-8-13C-24-13-24 13-8 13C8 13 8-13-8-13M10-14L28 14M28-14L10 14M48-13C32-13 32 13 48 13C64 13 64-13 48-13"/></g>
<g transform="translate(438 218)"><path d="${HEART}"/><g fill="#FF9DB5" fill-opacity=".22" stroke="none"><circle cx="-16" cy="18" r="3.6"/><circle cx="0" cy="26" r="3.6"/><circle cx="16" cy="18" r="3.6"/><circle cx="-10" cy="36" r="3.6"/><circle cx="10" cy="36" r="3.6"/><circle cx="0" cy="48" r="3.6"/></g></g>
<g transform="translate(70 284)"><path d="M-18 24a17 17 0 1 0 .1 0M20 30a17 17 0 1 0 .1 0M-18 24C-14 4-4-12 10-24C10-6 14 12 20 30M10-24C-2-36-18-34-26-24C-14-16 0-16 10-24C18-34 32-32 38-22C28-16 18-18 10-24M-28 34C-26 30-22 29-19 30M10 40C12 36 16 35 19 36"/></g>
<g transform="translate(196 296) rotate(-7)"><path d="M-42-26H42V28H-42ZM-42-26L0 6L42-26M-42 28L-12-2M42 28L12-2"/><path fill="#FF9DB5" fill-opacity=".22" d="M0-4C-8-12-16-6-13 2C-10 9-4 12 0 17C4 12 10 9 13 2C16-6 8-12 0-4Z"/></g>
<g transform="translate(330 300) rotate(5)"><path d="M-58-10C-34-26-6 4 22-10C32-15 42-16 50-14V18C42 16 32 17 22 22C-6 36-34 6-58 22ZM-58-10L-70-4L-58 4M50-14L62-6L50 2"/></g>
<g transform="translate(88 432) rotate(-5)" stroke-width="3.4"><path d="M-54-34V-6M-54-34C-34-38-36-20-54-21C-30-22-30-4-54-6M-8-34H-24V-6H-8M-24-20H-10"/><path d="M-66 36L-62 8L-50 26L-38 8L-34 36M-20 14V36M-6 36V10L14 36V10M42 10H27V36H42M27 23H39M-20 4L-20 4"/></g>
<g transform="translate(236 410)"><path d="M0 84C2 60 0 40 0 24M0 66C-12 56-22 48-30 42M0 58C12 50 22 42 30 34"/><g fill="#FF9DB5" fill-opacity=".16"><path d="M0-2C-10-12-20-4-16 6C-12 15-5 19 0 25C5 19 12 15 16 6C20-4 10-12 0-2Z"/><path d="M-34 22C-42 14-50 20-47 28C-44 35-38 38-34 43C-30 38-24 35-21 28C-18 20-26 14-34 22Z"/><path d="M34 14C26 6 18 12 21 20C24 27 30 30 34 35C38 30 44 27 47 20C50 12 42 6 34 14Z"/></g></g>
<g transform="translate(366 396) rotate(9)"><path d="${HEART}"/><path d="M-24 14L-14 6M-26 24L-4 9M-24 34L10 8M-17 40L22 12M-9 48L27 22M-2 55L24 36"/></g>
<path d="M300 500C330 484 366 512 392 494C414 478 398 454 382 464C370 472 382 486 392 480"/>
<g stroke-width="2.2"><path d="M446 130l3 8 9 .5-7 5.500 2.500 8.500-7.500-5-7.500 5 2.500-8.500-7-5.500 9-.5zM150 500l3 8 9 .5-7 5.500 2.500 8.500-7.500-5-7.500 5 2.500-8.500-7-5.500 9-.5zM440 340v18M431 349h18M434 343l12 12M446 343l-12 12M130 232v14M123 239h14"/><path fill="#FF9DB5" fill-opacity=".22" d="M106 96c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM288 232c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM24 366c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM440 508c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM52 516c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3z"/></g>
</svg>`;

// A string of paper hearts across the top, where Christmas hangs its lights.
export const VALENTINES_GARLAND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="40" viewBox="0 0 240 40"><path d="M0 5Q60 17 120 5T240 5" fill="none" stroke="#FFD0DA" stroke-opacity=".75" stroke-width="1.5"/><path d="M24 14C16 6 9 12 12 19C14 25 20 28 24 33C28 28 34 25 36 19C39 12 32 6 24 14Z" fill="#FF4D74"/><path d="M72 15C64 7 57 13 60 20C62 26 68 29 72 34C76 29 82 26 84 20C87 13 80 7 72 15Z" fill="#FFB3C4"/><path d="M120 10C112 2 105 8 108 15C110 21 116 24 120 29C124 24 130 21 132 15C135 8 128 2 120 10Z" fill="#FFF1F3"/><path d="M168 8C160 0 153 6 156 13C158 19 164 22 168 27C172 22 178 19 180 13C183 6 176 0 168 8Z" fill="#FF4D74"/><path d="M216 8C208 0 201 6 204 13C206 19 212 22 216 27C220 22 226 19 228 13C231 6 224 0 216 8Z" fill="#FFB3C4"/></svg>`;

export const VALENTINES_TWINKLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300" fill="#FFC2CF"><path d="M36 60c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM210 30c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM274 170c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3zM110 240c-4-5-10-2-8 3 1 4 5 5 8 9 3-4 7-5 8-9 2-5-4-8-8-3z"/><circle cx="130" cy="110" r="2"/><circle cx="20" cy="190" r="2"/><circle cx="250" cy="90" r="2"/><circle cx="190" cy="270" r="2"/></svg>`;

const svgUrl = (svg) => 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';

export const VALENTINES_THEME_CSS = `
.wf-vday{--vday-panel:#360617;--vday-line:rgba(255,170,190,.34);--nye-card:#360617;--nye-card-line:rgba(255,170,190,.34);--nye-pill:#360617;position:relative;background-color:${VALENTINES_BG};background-image:${svgUrl(VALENTINES_GARLAND_SVG)},${svgUrl(VALENTINES_DOODLE_SVG)},linear-gradient(180deg,${VALENTINES_BG_TOP} 0,${VALENTINES_BG} 1100px);background-repeat:repeat-x,repeat,no-repeat;background-size:240px 40px,480px 560px,100% 1100px;background-position:50% 0,50% 30px,0 0;padding-top:30px}
.wf-vday::before{content:"";position:absolute;inset:0 0 auto;height:900px;max-height:100%;pointer-events:none;background-image:${svgUrl(VALENTINES_TWINKLE_SVG)};background-size:300px 300px;opacity:.4;animation:wf-vday-twinkle 6s ease-in-out infinite}
@keyframes wf-vday-twinkle{0%,100%{opacity:.18}50%{opacity:.5}}
@media(prefers-reduced-motion:reduce){.wf-vday::before{animation:none}}
.wf-vday .wf-event-experience{position:relative;background:transparent}
.wf-vday .wf-event-hero,.wf-vday .wf-event-booking,.wf-vday .wf-event-experience .wfw-card{background:var(--vday-panel);border-color:var(--vday-line)}
.wf-vday .wf-event-summary,.wf-vday .wf-event-actions{border-color:var(--vday-line)}
.wf-vday .wf-event-section-nav{--wf-nav-bg:rgba(54,6,23,.92);--wf-nav-solid:#360617;--wf-nav-line:rgba(255,170,190,.34);--wf-nav-tab:rgba(255,225,232,.07);--wf-nav-tab-line:rgba(255,170,190,.3);--wf-nav-text:#fff0f2}
.wf-vday .wf-event-eyebrow,.wf-vday .wf-event-experience .wfw-k,.wf-vday [data-q1-answer-box] strong{color:#ffb3c4}
.wf-vday .wf-event-fact dt,.wf-vday .wf-event-booking-note{color:#e3b9c4}
.wf-vday [data-q1-answer-box]{background:rgba(255,110,145,.12);border-color:rgba(255,150,175,.45)}
.wf-vday [data-q1-table]{background:var(--vday-panel);border-color:var(--vday-line)}
.wf-vday [data-q1-table] th,.wf-vday [data-q1-table] td{border-color:rgba(255,170,190,.18)}
.wf-vday [data-q1-table] thead th{background:#5a0d2c;color:#ffc2cf}
`;
