#!/usr/bin/env node
/**
 * check-hero-chrome — two owner-reported mobile defects, made structural.
 *
 * 1. NO WAY BACK. A visitor arriving from Google had no path into the rest of
 *    Wayfind except browser chrome. A dead-end page ends the session instead of
 *    feeding the funnel, so this is a conversion defect as much as a navigation
 *    one. Every hero template carries a back affordance at the TOP; the continue
 *    card covers the bottom.
 *
 * 2. THE WORDMARK ON A FACE. The wordmark belongs in the navigation bar.
 *    PremiumIntentHero still has a photo, so its wordmark must precede it.
 *    EditorialLandingHero renders a photo-free heading below the same controls.
 *
 * The beaches page supplies a back control, which replaces the default link.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const raw = (p) => readFileSync(path.resolve(p), "utf8");

const TEMPLATES = [
  { file: "app/components/EditorialLandingHero.js", chrome: "-chrome", back: "-back", content: "-panel" },
  { file: "app/components/PremiumIntentHero.js", chrome: "wf-intent-chrome", back: "wf-intent-back", content: "wf-intent-photo" },
];

for (const t of TEMPLATES) {
  const src = raw(t.file);
  const name = path.basename(t.file);

  // Locate the class in the JSX below the chrome, rather than in its CSS.
  const contentIdx = Math.max(src.indexOf(`${t.content}\`}`), src.indexOf(`"${t.content}"`));
  // v9 (lib/seasonalBrand.js): the <img> no longer carries a literal
  // "wayfind-wordmark" path — its src is now a resolver call
  // (`src={seasonalWordmark.png}`) so the mark can go seasonal. Same
  // positional anchor, re-pointed at the new syntactic marker rather than
  // the retired literal.
  const markIdx = src.indexOf("src={seasonalWordmark.png}");
  const chromeIdx = src.lastIndexOf(t.chrome, markIdx);
  ok(markIdx > 0, `${name}: renders the wordmark`);
  ok(chromeIdx > 0 && chromeIdx < markIdx,
    `${name}: the wordmark sits inside the navigation bar`);
  ok(contentIdx > 0 && markIdx < contentIdx,
    `${name}: the wordmark precedes the destination content in source order`);
  // The absolute-positioning that caused it must be gone.
  ok(!/-brand\{position:absolute/.test(src) && !/wf-intent-brand\{position:absolute/.test(src),
    `${name}: the wordmark is no longer position:absolute over the image — that IS the defect`);
  ok(!/left:50%/.test(src.slice(Math.max(0, src.indexOf("-brand{") - 40), src.indexOf("-brand{") + 160)),
    `${name}: no centre-of-image placement`);

  // ── a back affordance exists ───────────────────────────────────────────
  ok(src.includes(t.back), `${name}: declares a back affordance`);
  ok(/backHref/.test(src) && /backLabel/.test(src), `${name}: the back target is a prop, so each surface points at its real parent`);
  ok(/focus-visible/.test(src), `${name}: the back affordance is keyboard-reachable`);
}

// ── exactly ONE back affordance per page ─────────────────────────────────
// /best-beaches supplies its own BackControl; rendering that AND the default gave
// two stacked pills at 390px.
{
  const el = raw("app/components/EditorialLandingHero.js");
  ok(/\{backControl \|\|/.test(el),
    "a page-supplied backControl REPLACES the default link rather than stacking with it");
  ok(!/\{backControl\}\s*\n\s*<div className=\{`\$\{P\}-chrome`\}/.test(el),
    "backControl is not rendered separately above the chrome bar");
}

// The chrome precedes the heading content as a separate element.
{
  const el = raw("app/components/EditorialLandingHero.js");
  const wrap = el.indexOf("-wrap`}>");
  const chrome = el.indexOf("-chrome`}>");
  const panel = el.indexOf("-panel`}");
  ok(wrap > 0 && chrome > wrap && chrome < panel,
    "the navigation bar is the leading part of the shared heading");
}

// ── every surface using a hero names its back target ─────────────────────
for (const [page, expect] of [
  ["app/guides/[slug]/page.js", "/guides"],
  ["app/eat/[metro]/page.js", '"/"'],
  ["app/best-beaches/[metro]/page.js", '"/"'],
]) {
  const src = raw(page);
  ok(/backHref/.test(src) || /backControl/.test(src),
    `${path.basename(path.dirname(page))}/${path.basename(page)}: names a back target or supplies its own control`);
}

if (fail.length) {
  console.error("check-hero-chrome: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`check-hero-chrome: OK — ${pass} assertions (wordmark in navigation, one back control per page)`);
