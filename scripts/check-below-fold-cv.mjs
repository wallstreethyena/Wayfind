// check-below-fold-cv — locks app/belowFold.css (2026-12-23 LCP fix): content-visibility:auto may
// only skip BELOW-the-fold sections. Putting it on the hero, its photo rail, the booking box, the
// h1 or a page wrapper would delay the very paint it exists to speed up (LCP), and putting it on a
// wrapper whose child carries the margins shifts the layout (margins stop collapsing).
// STRUCTURAL-ONLY: the subject is a CSS file, which Node cannot import or render; the guard parses
// app/belowFold.css and app/layout.js as text. Layout and paint were measured in a real browser.
import { readFileSync } from "node:fs";

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error("  - " + m); } };
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");

// Every selector that receives content-visibility, and the intrinsic size each selector gets.
export function cvRules(cssText) {
  const css = stripComments(cssText);
  const cv = new Set(), sized = new Map();
  for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const sels = m[1].split(",").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
    const body = m[2];
    if (/content-visibility\s*:\s*auto/.test(body)) sels.forEach((s) => cv.add(s));
    const size = body.match(/contain-intrinsic-size\s*:\s*([^;]+)/);
    if (size) sels.forEach((s) => sized.set(s, size[1].trim()));
  }
  return { cv: [...cv], sized };
}

// Above-the-fold / LCP-candidate / wrapper tokens that must never be skipped.
const FORBIDDEN = [/wf-event-hero/, /wf-event-media/, /wf-event-photo/, /wf-event-booking/, /wf-event-wrap/, /wf-main\b/, /wf-scroll/,
  /(^|[\s>])h1\b/, /(^|[\s>])img\b/, /^(html|body|main)\b/, /^\.wf-event-experience$/, /\[data-weekend-picks-slot\]$/];
export function forbiddenSelectors(list) { return list.filter((s) => FORBIDDEN.some((re) => re.test(s))); }

const css = read("app/belowFold.css");
const { cv, sized } = cvRules(css);
ok(cv.length >= 4, `positive control: belowFold.css skips several sections (${cv.length})`);
for (const want of [".wf-event-experience .wfw", ".wf-site-footer", ".wf-event-experience [data-weekend-picks-slot] > *"])
  ok(cv.includes(want), `belowFold.css still skips ${want}`);
ok(forbiddenSelectors(cv).length === 0, `no above-the-fold / LCP / wrapper selector is skipped: ${forbiddenSelectors(cv).join(" | ")}`);
for (const s of cv) ok(/^auto\s+\d+px$/.test(sized.get(s) || ""), `${s} has contain-intrinsic-size "auto <px>" (remembers its real height; got "${sized.get(s) || "none"}")`);
ok(/overflow-clip-margin\s*:\s*\d+px/.test(stripComments(css)), "overflow-clip-margin keeps card shadows from being clipped by paint containment");

// Negative controls: the checks above must be able to fail.
const evil = cvRules(".wf-event-experience .wf-event-hero, .wf-event-photo img, [data-weekend-picks-slot] {content-visibility:auto;contain-intrinsic-size:500px}");
ok(forbiddenSelectors(evil.cv).length === 3, "negative control: hero, photo img and the bare weekend slot are all flagged");
ok(!/^auto\s+\d+px$/.test(evil.sized.get(".wf-event-photo img")), "negative control: a size without `auto` is rejected");

// Wiring: imported (as code, not a comment) by the root layout, so every route gets it.
const layout = stripComments(read("app/layout.js")).replace(/^\s*\/\/.*$/gm, "");
ok(/^\s*import\s+["']\.\/belowFold\.css["'];?\s*$/m.test(layout), "app/layout.js imports ./belowFold.css");

if (bad) { console.error(`\ncheck-below-fold-cv: FAIL — ${bad}/${n}`); process.exit(1); }
console.log(`check-below-fold-cv: OK — ${n} assertions (${cv.length} skipped sections, none above the fold, all with remembered sizes; 2 negative controls; wired in app/layout.js)`);
