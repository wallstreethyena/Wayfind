// lib/springBreakDoodles.js: the Spring Break page wallpaper (owner 2026-12-24, from
// his reference picture: beach icons "burnt into the gradient color palette we got
// now"). Painted beach things in the sunset's own golds, corals and lilacs, with
// their details cut back to dusk purple so the sunset reads through them. Our own
// drawing, so there is no stock license to track. One 480 by 700 tile;
// lib/holidayThemes.js draws it faintly.
const GOLD = "#FFD27A", CORAL = "#FF9F7E", PINK = "#FFA3B8", LILAC = "#D9A8F0", CREAM = "#FFE9C9";
const at = (x, y, rot, s, body) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${body}</g>`;
// A cut line: the details drawn back out of the painted shape.
const cut = (d, w = 3) => `<path d="${d}" fill="none" stroke="#6B2464" stroke-width="${w}"/>`;
const paint = (color, d) => `<path fill="${color}" d="${d}"/>`;
const line = (color, d, w = 4) => `<path fill="none" stroke="${color}" stroke-width="${w}" d="${d}"/>`;

const SAILBOAT = paint(CREAM, "M4-52C18-34 32-10 38 12L4 14Z") + paint(PINK, "M-4-46C-10-24-24-2-40 12L-4 14Z") + line(GOLD, "M0-58V24", 3.5) + paint(GOLD, "M-46 22C-16 27 20 26 48 20C42 36 32 46 24 48H-22C-34 44-42 34-46 22Z") + cut("M-38 32C-10 36 16 36 42 31M8-28C16-18 22-8 26 2") + line(LILAC, "M-54 56C-42 48-30 64-18 56S6 48 18 56S42 64 54 56", 3);
const PALM = paint(CORAL, "M-6 70C2 40 2 8-6-18L6-20C16 8 16 42 10 70Z") + cut("M-1 52L12 50M1 34L14 32M2 16L13 13M0 0L10-4", 2.5) + paint(GOLD, "M0-20C-16-38-38-42-58-28C-38-32-20-26 0-14ZM0-20C-24-24-46-8-52 14C-38-2-20-10 2-12ZM0-20C-8-44-26-60-48-60C-30-50-14-36-4-18ZM0-20C2-46 18-62 40-64C24-52 12-38 8-18ZM2-20C20-40 44-42 62-28C42-30 24-24 6-13ZM2-18C28-20 46-4 50 18C38 0 22-8 4-10Z") + `<g fill="${PINK}"><circle cx="-4" cy="-10" r="6"/><circle cx="8" cy="-9" r="6"/></g>`;
const SURFBOARD = paint(LILAC, "M0-58C18-36 22 10 12 52C6 58-6 58-12 52C-22 10-18-36 0-58Z") + cut("M0-46V52M-16 8C-6 14 6 14 16 8M-16 18C-6 24 6 24 15 18", 2.6);
const SHADES = paint(GOLD, "M-46-8C-34-14-16-14-6-8C-4 6-10 20-26 20C-42 20-48 6-46-8ZM6-8C16-14 34-14 46-8C48 6 42 20 26 20C10 20 4 6 6-8Z") + line(GOLD, "M-6-6C-2-10 2-10 6-6M-46-8L-52-26M46-8L56-24", 4) + cut("M-36 0L-26-6M-34 8L-18-4M16 0L26-6M18 8L34-4", 2.6);
const FLIPFLOPS = [[-20, -10, CREAM], [20, 10, PINK]].map(([x, r, c]) => `<g transform="translate(${x} 0) rotate(${r})">${paint(c, "M0-36C16-36 18-14 13 6C10 22 12 36 0 38C-12 36-10 22-13 6C-18-14-16-36 0-36Z")}${cut("M-12 8C-10-8-4-16 0-22C4-16 10-8 12 8", 4)}</g>`).join("");
const BALL = `<circle r="34" fill="${CREAM}"/>` + paint(CORAL, "M-4-6C-14-14-18-24-16-30A34 34 0 0 0-34-4C-24-8-12-8-4-6ZM4-4C14-12 26-14 33-8A34 34 0 0 1 24 24C20 12 12 2 4-4ZM-2 2C-2 14-8 26-16 30A34 34 0 0 1-33 8C-22 8-10 6-2 2Z") + cut("M-4-6C-14-14-18-24-16-30M4-4C14-12 26-14 33-8M-2 2C-2 14-8 26-16 30M4-4C12 2 20 12 24 24M-4-6C-12-8-24-8-34-4M-2 2C-10 6-22 8-33 8", 2.4);
const UMBRELLA = line(GOLD, "M0-42L10 58", 4.5) + paint(CORAL, "M-58 2C-52-34-22-50 0-50C24-50 52-34 58-4C40-10 20-8 1-4C-20-6-40-4-58 2Z") + paint(CREAM, "M0-50C-18-40-24-20-22-5C-14-6-6-6 1-4C8-6 14-7 22-8C22-24 16-40 0-50Z") + cut("M0-50V-5M0-50C-18-40-24-20-22-5M0-50C16-40 22-24 22-8", 2.4);
const SHELL = paint(PINK, "M0 34L-14 26C-34 16-46-4-38-16C-34-24-28-24-26-24C-24-36-12-38-8-36C-4-42 6-42 10-36C18-38 26-34 28-24C40-22 46-4 34 10C28 18 20 24 14 26Z") + cut("M0 28L-28-10M0 28L-14-26M0 28L1-32M0 28L17-26M0 28L30-10", 2.6) + paint(PINK, "M-14 28H14L10 40H-10Z");
const STARFISH = paint(CORAL, "M0-38C8-34 8-18 14-12C22-10 38-14 40-6C40 2 24 8 20 14C20 22 30 34 24 40C16 44 6 30 0 28C-6 30-16 44-24 40C-30 34-20 22-20 14C-24 8-40 2-40-6C-38-14-22-10-14-12C-8-18-8-34 0-38Z") + `<g fill="#6B2464"><circle cy="-22" r="2.6"/><circle cy="-10" r="2.6"/><circle cx="22" cy="-2" r="2.6"/><circle cx="-22" cy="-2" r="2.6"/><circle cx="12" cy="24" r="2.6"/><circle cx="-12" cy="24" r="2.6"/><circle cy="6" r="3.2"/></g>`;
const DRINK = paint(GOLD, "M-32-14H32L4 16H-4Z") + line(CREAM, "M-38-20H38M-38-20L0 18L38-20M0 18V48M-18 50H18", 3.5) + line(PINK, "M-4 2L-20-44L-32-48", 4) + paint(CORAL, "M14-20A17 17 0 0 1 47-24Z") + cut("M-18-8L-4 6", 2.6);
const MASK = paint(CORAL, "M-46-18C-24-26 18-26 40-18C46-6 42 12 34 18C24 24 12 22 4 10C0 4-6 4-10 10C-18 22-30 24-40 18C-48 12-52-6-46-18Z") + `<path fill="#6B2464" fill-opacity=".75" d="M-38-11C-20-17 14-17 32-11C36-2 32 9 27 11C20 14 14 10 9 3C2-5-8-5-15 3C-20 10-26 14-33 11C-38 9-42-2-38-11Z"/>` + line(CREAM, "M-28-4L-18-10M-26 4L-10-9", 3) + line(LILAC, "M22 30C46 36 58 24 57 6L54-46", 8) + line(PINK, "M54-46L53-58", 9);
const SUITCASE = line(GOLD, "M-14-40V-58H14V-40", 5) + paint(PINK, "M-26-40H26C34-40 36-34 36-28V34C36 42 32 46 26 46H-26C-32 46-36 42-36 34V-28C-36-34-34-40-26-40Z") + cut("M-18-28V34M0-28V34M18-28V34", 3) + paint(GOLD, "M-28 46H-16V56H-28ZM16 46H28V56H16Z") + `<circle cx="10" cy="14" r="12" fill="${GOLD}"/>` + cut("M4 14H16M10 8V20", 2.4);
const FLAMINGO = paint(PINK, "M-50 26C-50 10-28 4-10 4C-2 4 2 2 2-6C2-16-14-20-14-36C-14-50-2-58 10-56C20-54 24-46 23-40L30-30L20-34C12-46 0-46 0-36C0-24 18-20 18-4C18 2 20 5 28 6C44 8 54 16 54 26C54 40 28 46 2 46C-24 46-50 40-50 26Z") + cut("M-34 25C-34 18-18 15 2 15C22 15 38 18 38 25C38 32 22 35 2 35C-18 35-34 32-34 25Z", 3) + `<circle cx="12" cy="-47" r="2.6" fill="#6B2464"/>` + line(CREAM, "M-58 54C-46 47-34 61-22 54S2 47 14 54S38 61 50 54", 3);
const CAMERA = paint(LILAC, "M-40-20H-20L-14-30H14L20-20H40C44-20 46-17 46-13V24C46 29 44 31 40 31H-40C-44 31-46 29-46 24V-13C-46-17-44-20-40-20Z") + `<circle cy="5" r="19" fill="#6B2464"/><circle cy="5" r="12" fill="${GOLD}"/>` + cut("M30-11H37", 4) + line(CREAM, "M-6 2C-5-2-2-4 1-4", 3);
const HAT = paint(GOLD, "M-60 14C-44 2-28 4-26 2C-24-18-20-32-8-32C-2-32 0-28 4-28C10-28 14-34 20-30C28-24 28-10 30 2C36 4 50 2 60 14C50 28 20 30 0 30C-22 30-50 28-60 14Z") + cut("M-26 2C-12 12 16 12 30 2M-24-6C-12 4 16 4 29-6", 3);
const TRUNKS = paint(CORAL, "M-34-30H34L42 28L8 32L0 2L-8 32L-42 28Z") + cut("M-34-19H34M0-19V2M-28-2L-31 22M28-2L31 22M-6-19L-10-8M6-19L10-8", 2.8);
const DOLPHIN = paint(LILAC, "M-44 30C-38 2-10-18 14-14C26-12 34-4 38 4L52 10C54 13 50 15 46 14L34 14C24 14 14 8 2 10C-14 12-28 20-34 32C-32 40-34 46-40 52C-44 46-46 42-56 42C-54 36-50 32-44 30ZM-12-11C-10-22-4-30 7-33C5-25 7-19 12-13ZM15 8C13 19 5 27-4 30C0 21 0 14 1 9Z") + cut("M28 1L28.1 1M36 12C32 12 28 11 25 9", 3.4);
const CORALSPRIG = line(CORAL, "M0 40V4M0 24C-14 20-20 8-20-10M-20-2C-28-6-31-14-31-22M0 12C12 8 18-4 17-20M17-8C26-11 30-18 30-26M0 4C-2-8-6-14-7-28", 7);

const dots = [[30, 118], [236, 92], [452, 196], [150, 300], [324, 372], [22, 470], [246, 560], [456, 610], [118, 676], [380, 26]];

export const SPRING_BREAK_DOODLES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="700" viewBox="0 0 480 700" fill="none" stroke-linecap="round" stroke-linejoin="round">
${[
  at(74, 70, -7, 1, SAILBOAT), at(196, 52, 10, .86, SHADES), at(318, 82, -10, .9, FLIPFLOPS), at(428, 92, 12, .84, UMBRELLA),
  at(62, 206, -4, 1, PALM), at(140, 224, 16, .86, SURFBOARD), at(236, 182, 0, .92, BALL), at(352, 210, -6, .92, FLAMINGO),
  at(436, 292, 12, .86, SUITCASE), at(74, 364, 8, .9, DRINK), at(196, 344, -14, .92, SHELL), at(312, 318, 10, .84, HAT),
  at(396, 432, -8, .88, MASK), at(66, 480, -10, .9, CAMERA), at(180, 462, 8, .98, DOLPHIN), at(290, 466, 14, .84, STARFISH),
  at(60, 610, 7, .9, TRUNKS), at(172, 594, -6, .92, CORALSPRIG), at(290, 600, -9, .86, SAILBOAT), at(402, 566, 14, .8, SHADES), at(394, 650, -12, .72, FLIPFLOPS),
].join("\n")}
<g fill="${CREAM}">${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join("")}</g>
</svg>`;
