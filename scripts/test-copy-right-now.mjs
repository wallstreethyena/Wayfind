#!/usr/bin/env node
// Locks the 2026-12-21 copy fix: visible "right now" is gone from the pages
// the improvement scan flagged. Assert the call and the rendered strings,
// not a comment that still discusses the old phrase.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guideNowExplainer } from "../lib/guideNow.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-copy-right-now: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass += 1; };

function stripComments(src) {
  return String(src)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const ranked = guideNowExplainer({ mode: "ranked", reason: "Sarasota outdoors is still comfortable at 58°" }, 8);
ok(typeof ranked === "string" && ranked.length > 0, "POSITIVE CONTROL: ranked explainer returns a sentence");
ok(!/\bright now\b/i.test(ranked), "guideNowExplainer ranked sentence does not say right now");
ok(/Ordered for these conditions/.test(ranked), "guideNowExplainer ranked sentence names the conditions");

const files = [
  "app/about/page.js",
  "app/how-wayfind-ranks/page.js",
  "app/florida/[town]/page.js",
  "lib/trending.js",
  "lib/guideNow.js",
  "app/guides/[slug]/GuideDealCards.js",
  "app/guides/[slug]/page.js",
  "lib/guidesChristmas2026.js",
];

for (const rel of files) {
  const src = stripComments(readFileSync(path.join(ROOT, rel), "utf8"));
  ok(src.length > 40, `${rel} is readable`);
  ok(!/\bright now\b/i.test(src), `${rel} source copy does not say right now`);
}

const about = stripComments(readFileSync(path.join(ROOT, "app/about/page.js"), "utf8"));
ok(/what&apos;s actually worth your time\?/.test(about), "about H1 still asks what is worth your time");
ok(/Ranked for this visit, not just nearby/.test(about), "about card names this visit");

const deals = stripComments(readFileSync(path.join(ROOT, "app/guides/[slug]/GuideDealCards.js"), "utf8"));
ok(/Live deals in \{region\}/.test(deals), "guide deal heading is Live deals in the region");

console.log(`test-copy-right-now: OK (${pass} assertions)`);
