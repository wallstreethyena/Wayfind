#!/usr/bin/env node
/**
 * Collection destinations share one photo-free heading with isolated CSS
 * prefixes. Preserve functional slots and prevent split-card copies.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const TEMPLATE = "app/components/EditorialLandingHero.js";
const REFERENCE = "app/best-beaches/[metro]/page.js";
const REF_PREFIX = "wf-beach-premium";
const CALLERS = [
  REFERENCE,
  "app/components/RankedExperiencePage.js",
  "app/components/screens/Experience.js",
  "app/components/screens/Surprise.js",
  "app/eat/[metro]/page.js",
];
const RETIRED_PROPS = /\b(?:heroImg|heroPresentation|heroBackground|imageKicker|imageTitle|toplineLeft|toplineRight|dekLead)\s*=/;

const read = (p) => { try { return readFileSync(path.resolve(p), "utf8"); } catch { return null; } };

const tpl = read(TEMPLATE);
ok(!!tpl, `${TEMPLATE} exists — the shared implementation of the editorial-landing look`);
if (tpl) {
  // Prefix must be a parameter, not a literal, or two instances on one page
  // fight over the same class names.
  ok(/export function editorialHeroCss\(prefix\s*=/.test(tpl),
    "editorialHeroCss takes a prefix parameter — a hardcoded prefix means a second surface cannot coexist");
  ok(/\$\{P\}-wrap/.test(tpl) && /\$\{P\}-picks/.test(tpl),
    "the CSS interpolates the prefix rather than hardcoding it");
  // BOTH defaults, counted. `includes` passed with one of the two changed,
  // because the other still matched — presence is not the property we need.
  const defaults = (tpl.match(new RegExp(`prefix = "${REF_PREFIX}"`, "g")) || []).length;
  ok(defaults >= 2,
    `both editorialHeroCss and the component still default to "${REF_PREFIX}" (found ${defaults} of 2) — the beaches caller uses that namespace`);
  // Every prop the spec calls for must be accepted, or a caller silently loses a slot.
  // Match the DESTRUCTURING, not the identifier. Deleting `quickTitle = null,`
  // left `{quickTitle}` in the JSX, so a \bpropName\b test still passed while
  // the prop had actually been removed from the signature.
  const sig = (tpl.match(/export default function EditorialLandingHero\(\{([\s\S]*?)\}\)/) || [])[1] || "";
  ok(sig.length > 100, "read the template's prop list (an unreadable one makes every prop check vacuous)");
  for (const prop of ["headlineId", "headline", "dekBody", "quickTitle", "quickPicks", "actionSlot", "trustLines", "backControl"]) {
    ok(new RegExp("(^|,)\\s*" + prop + "\\s*=").test(sig), `the template DESTRUCTURES a "${prop}" prop`);
  }
  ok(!RETIRED_PROPS.test(sig), "the shared heading accepts no split-card image or decorative copy props");
  ok(!/\$\{\w+\}-(?:hero|media|image-copy|rule)\b/.test(tpl),
    "the shared heading contains no split-card media, image copy or decorative rule");
  // Nothing subject-specific may leak into a template meant for any topic.
  for (const word of ["beach", "Beach", "cuisine", "Cuisine", "restaurant"]) {
    const inCode = tpl.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
    // The reference prefix legitimately contains "beach"; ignore that one string.
    const stripped = inCode.split(`"${REF_PREFIX}"`).join("").split(REF_PREFIX).join("");
    ok(!stripped.includes(word),
      `the template's code contains no "${word}" — content belongs in props, not in the layout`);
  }
}

const ref = read(REFERENCE);
ok(!!ref, `${REFERENCE} exists`);
if (ref) {
  ok(/editorialHeroCss\(\)/.test(ref), "the reference page takes its CSS from the template, with the default prefix");
  // No inline copy of the layout left behind.
  ok(!/\.wf-beach-premium-wrap\{/.test(ref), "the reference page no longer inlines the CSS rules");
  ok(!/className="wf-beach-premium-(hero|panel|media)"/.test(ref), "the reference page no longer inlines the hero markup");
}

for (const caller of CALLERS) {
  const source = read(caller) || "";
  ok(/<EditorialLandingHero[\s/>]/.test(source), `${caller} renders the shared heading`);
  ok(!RETIRED_PROPS.test(source), `${caller} does not supply props for the removed split card`);
}

// ── The whole point: the rule text exists in exactly one file. ──────────────
// A copy-paste of the layout into a new surface is the failure mode; it shows up
// as these selectors appearing in a second file.
// v8.29.3 — ".vercel" joins the skip list. `vercel build` writes a full copy of
// the compiled app to .vercel/output, so this guard found the layout CSS in two
// minified chunks and reported the one implementation as three. It failed on
// any checkout where anyone had ever run a Vercel build — a guard describing
// the build directory instead of the source.
const SKIP = new Set(["node_modules", ".next", ".git", ".vercel", "coverage"]);
const files = [];
(function walk(d) {
  let entries = [];
  try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    // jsxLoad emits compiled source copies in ignored root-only temp folders.
    // They are build output, like .next; nested source folders still count.
    if (d === path.resolve(".") && e.isDirectory() && e.name.startsWith(".wf-jsx-")) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs|css)$/.test(e.name)) files.push(p);
  }
})(path.resolve("."));
ok(files.length > 50, `walked the repo (got ${files.length} files) — an empty walk would make the copy check vacuous`);

const SIGNATURE = /\.(?:\$\{\w+\}|wf-(?:beach-premium|eat-premium|(?:intent|experience|surprise)-editorial))-panel\s*\{/;
const SELF = "scripts/check-editorial-template.mjs"; // this file names the rule; that is not a copy of it
const holders = files.map((f) => path.relative(path.resolve("."), f))
  .filter((rel) => rel !== SELF)
  .filter((rel) => { const s = read(rel); return s && SIGNATURE.test(s); });
ok(holders.length === 1 && holders[0] === TEMPLATE,
  `the layout CSS is defined in exactly one file. Found in: ${holders.join(", ") || "(none — the signature rule changed, so this check is no longer looking at anything)"}`);

if (fail.length) {
  console.error("check-editorial-template: FAIL");
  fail.forEach((f) => console.error("  - " + f));
  process.exit(1);
}
console.log(`check-editorial-template: OK — ${pass} assertions (every collection uses one photo-free heading)`);
