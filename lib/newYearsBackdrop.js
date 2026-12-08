// The New Year's Eve page's backdrop, matched to the owner's reference design
// (2026-12-02): a midnight navy sky, gold line fireworks (bursts of fine rays,
// rings of dots, small stars, soft navy discs) scattered behind everything,
// and the big gold year whose 0 is a HAPPY NEW YEAR circle. No light string
// (owner: "remove the lights at the top"). Pure strings, server safe.
import { christmasSvgUrl } from "./christmasBackdrop.js";

// BLACK sky (owner 2026-12-06: "I want the background black instead of blue"). Every navy on this page became
// black or near black; the gold stays. Never bring the blue back.
// Was: midnight navy sky (owner 2026-12-02, with a reference design: a deep navy
// card, thin gold outlines, gold line fireworks scattered behind the text and
// a big gold "2027" whose 0 is a "HAPPY NEW YEAR" circle).
export const NYE_BG_GRADIENT = "radial-gradient(110% 40% at 50% 0%,rgba(233,194,122,.08) 0%,rgba(233,194,122,.00) 64%),linear-gradient(180deg,#000000 0%,#000000 100%)";

// Gold line fireworks, drawn like the reference: bursts of fine rays, rings of
// dots, small stars and a few soft navy discs, on a seamless tile.
function rays(cx, cy, r0, r1, n, w = 1.4, rot = 0) {
  let d = "";
  for (let i = 0; i < n; i += 1) {
    const a = rot + (i / n) * Math.PI * 2;
    d += `M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)}L${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}`;
  }
  return `<path d="${d}" stroke-width="${w}"/>`;
}
function dots(cx, cy, r, n, size = 1.6) {
  let out = "";
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    out += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${size}"/>`;
  }
  return `<g fill="#E9C27A" stroke="none">${out}</g>`;
}
function star(cx, cy, r) {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? r * 0.42 : r;
    d += (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + " " + (cy + Math.sin(a) * rr).toFixed(1);
  }
  return `<path d="${d}Z" fill="#E9C27A" stroke="none"/>`;
}
function disc(cx, cy, r) {
  return `<g stroke="none"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#222222" opacity=".55"/><path d="M${cx} ${cy - r}V${cy + r}M${cx - r} ${cy}H${cx + r}" stroke="#0D0D0D" stroke-width="2" opacity=".6"/></g>`;
}
export const NYE_FIREWORKS_TILE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600" fill="none" stroke="#E9C27A" stroke-linecap="round">
${disc(150, 120, 46)}${disc(470, 430, 56)}${disc(300, 560, 34)}
${rays(150, 120, 22, 64, 36, 1.2)}
${rays(470, 430, 18, 78, 44, 1.1)}
${rays(300, 300, 10, 40, 28, 1.4)}
${rays(520, 120, 6, 26, 18, 1.2)}
${rays(80, 470, 8, 34, 22, 1.3)}
${dots(380, 170, 44, 28, 1.7)}${dots(380, 170, 30, 20, 1.3)}${dots(380, 170, 16, 12, 1.1)}
${dots(110, 300, 28, 18, 1.5)}
${dots(240, 450, 20, 12, 1.4)}
${dots(560, 290, 22, 14, 1.4)}
${star(60, 40, 6)}${star(260, 90, 5)}${star(560, 30, 6)}${star(40, 240, 5)}${star(420, 300, 6)}${star(200, 380, 4.5)}${star(560, 560, 5)}${star(130, 560, 4.5)}${star(350, 470, 4)}
</svg>`;

// The big gold year from the reference: a thin gold "2", a circle that reads
// HAPPY NEW YEAR in place of the 0, then a lower "2" and "7".
export function nyeYearEmblemSvg(newYear) {
  const y = String(newYear);
  const two = "M8 54C8 26 30 6 60 6s52 20 52 48c0 22-14 38-34 54L6 168h112";
  const seven = "M4 6h124L58 168H22L86 30H4z";
  const glyph = (ch, x, yy) => ch === "7"
    ? `<path transform="translate(${x} ${yy})" d="${seven}"/>`
    : ch === "2" ? `<path transform="translate(${x} ${yy})" d="${two}"/>`
    : `<text x="${x + 60}" y="${yy + 150}" text-anchor="middle" font-family="Montserrat,'Helvetica Neue',Arial,sans-serif" font-weight="200" font-size="190" fill="url(#nyeGold)" stroke="none">${ch}</text>`;
  return `<svg class="nye-year" viewBox="0 0 470 320" role="img" aria-label="Happy New Year ${y}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="nyeGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEBB8"/><stop offset=".5" stop-color="#E9C27A"/><stop offset="1" stop-color="#B98A3A"/></linearGradient></defs><g fill="none" stroke="url(#nyeGold)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${glyph(y[0], 4, 14)}<circle cx="196" cy="118" r="84"/>${glyph(y[2], 236, 140)}${glyph(y[3], 334, 140)}</g><g fill="#FFF6E8" font-family="Montserrat,'Helvetica Neue',Arial,sans-serif" font-size="17" font-weight="600" letter-spacing="7" text-anchor="middle"><text x="199" y="92">HAPPY</text><text x="199" y="124">NEW</text><text x="199" y="156">YEAR</text></g></svg>`;
}

export const NYE_SPARKLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 340 340" fill="#F5D38C">
<path d="M40 30l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><path d="M250 70l2.4 7 7 2.4-7 2.4-2.4 7-2.4-7-7-2.4 7-2.4z" opacity=".8"/><path d="M130 150l3.4 10 10 3.4-10 3.4-3.4 10-3.4-10-10-3.4 10-3.4z"/><path d="M300 230l2.6 7.5 7.5 2.6-7.5 2.6-2.6 7.5-2.6-7.5-7.5-2.6 7.5-2.6z" opacity=".8"/><path d="M60 280l3 8.5 8.5 3-8.5 3-3 8.5-3-8.5-8.5-3 8.5-3z"/><circle cx="200" cy="300" r="2.4"/><circle cx="90" cy="110" r="2"/><circle cx="320" cy="40" r="2.2"/><circle cx="180" cy="40" r="1.8"/>
</svg>`;

export const NYE_DOODLE_CSS = `.nye-doodles,.nye-sparkles{position:absolute;inset:0;z-index:0;pointer-events:none}
.nye-doodles{background-image:${christmasSvgUrl(NYE_FIREWORKS_TILE_SVG)};background-size:600px 600px;opacity:.26;mask-image:radial-gradient(ellipse 45% 21rem at 50% 12rem,#0003,black)}
.nye-sparkles{background-image:${christmasSvgUrl(NYE_SPARKLE_SVG)};background-size:340px 340px;opacity:.22}
@media(max-width:600px){.nye-doodles{background-size:460px 460px;opacity:.19}}`;

