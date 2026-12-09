#!/usr/bin/env node
// Hermetic lock for docs/site-structure-audit.md (and the source modules its
// shipped fixes added). Asserts:
//  1. exact 4 section layout, Summary has exactly 5 lines, table headers match;
//  2. every table is ordered high -> medium -> low and each row has a reason;
//  3. copy rules on every anchor (cross link table) and every new guide title,
//     and on every anchor/reason in lib/tripCrossLinks.js: no "best", no dash
//     characters, no "real time" / "right now" claims;
//  4. real entities only: every internal path in a "from", "to", "page" or
//     "included cards" cell exists in docs/site-structure-urls.txt (the crawled
//     live sitemap) or, for /places/<slug>, in lib/placeSlugs.generated.js.
import { readFileSync } from "node:fs";
import { TRIP_CROSS_LINKS } from "../lib/tripCrossLinks.js";
import { PLACE_SLUGS_RAW } from "../lib/placeSlugs.generated.js";

const root = new URL("../", import.meta.url);
const doc = readFileSync(new URL("docs/site-structure-audit.md", root), "utf8");
const manifest = new Set(readFileSync(new URL("docs/site-structure-urls.txt", root), "utf8").split("\n").filter((l) => l.startsWith("/")));
const placeSlugs = new Set([...PLACE_SLUGS_RAW.matchAll(/([a-z0-9-]+)\|ChIJ/g)].map((m) => m[1]));
const fails = [];
const fail = (m) => fails.push(m);

export const COPY_RULES = [
  [/best/i, "contains 'best'"],
  [/[-‐-―−]/, "contains a dash character"],
  [/real[\s-]?time|right now/i, "makes a real time / right now claim"],
];
export function copyViolations(text) { return COPY_RULES.filter(([re]) => re.test(text)).map(([, why]) => why); }

const real = (path) => manifest.has(path) || (path.startsWith("/places/") && placeSlugs.has(path.slice(8)));

// 1. layout
const heads = [...doc.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
const wantHeads = ["1. Summary", "2. Issues", "3. Cross links", "4. New guide pages"];
if (JSON.stringify(heads) !== JSON.stringify(wantHeads)) fail(`sections ${JSON.stringify(heads)} != ${JSON.stringify(wantHeads)}`);
const section = (h) => { const i = doc.indexOf(`## ${h}`); const j = doc.indexOf("\n## ", i + 3); return doc.slice(i, j < 0 ? undefined : j); };
const summaryLines = section("1. Summary").split("\n").filter((l) => /^\d+\. /.test(l));
if (summaryLines.length !== 5) fail(`summary has ${summaryLines.length} lines, want 5`);

function table(h, header) {
  const lines = section(h).split("\n").filter((l) => l.startsWith("|"));
  const cells = (l) => l.slice(1, -1).split("|").map((c) => c.trim());
  if (cells(lines[0] || "|").join(" | ") !== header) fail(`${h}: header is "${cells(lines[0] || "|").join(" | ")}"`);
  return lines.slice(2).map(cells);
}
const ORDER = { high: 0, medium: 1, low: 2 };
let rowsChecked = 0, entitiesChecked = 0, copyChecked = 0;
function common(h, rows, reasonCol) {
  let last = 0;
  rows.forEach((r, i) => {
    rowsChecked++;
    const imp = r[r.length - 1];
    if (!(imp in ORDER)) fail(`${h} row ${i + 1}: impact "${imp}"`);
    else if (ORDER[imp] < last) fail(`${h} row ${i + 1}: ${imp} after a lower impact row`); else last = ORDER[imp];
    if (!r[reasonCol] || r[reasonCol].length < 12) fail(`${h} row ${i + 1}: missing reason`);
  });
}
const paths = (cell) => cell.match(/\/[a-z0-9][a-z0-9/._-]*/g) || [];
function mustBeReal(h, i, cell) { for (const p of paths(cell)) { entitiesChecked++; if (!real(p)) fail(`${h} row ${i + 1}: ${p} is not a real page`); } }

const issues = table("2. Issues", "page | issue | fix | impact");
common("Issues", issues, 2);
issues.forEach((r, i) => mustBeReal("Issues", i, r[0]));

const xl = table("3. Cross links", "from | to | anchor | reason | impact");
common("Cross links", xl, 3);
xl.forEach((r, i) => {
  mustBeReal("Cross links", i, r[0]); mustBeReal("Cross links", i, r[1]);
  copyChecked++; for (const v of copyViolations(r[2])) fail(`Cross links row ${i + 1} anchor "${r[2]}" ${v}`);
});

const ng = table("4. New guide pages", "title | search phrase | included cards | reason | impact");
common("New guide pages", ng, 3);
if (ng.length > 10) fail(`${ng.length} new guides, max 10`);
ng.forEach((r, i) => {
  copyChecked++; for (const v of copyViolations(r[0])) fail(`New guide row ${i + 1} title "${r[0]}" ${v}`);
  if (paths(r[2]).length < 2) fail(`New guide row ${i + 1}: fewer than 2 included cards`);
  mustBeReal("New guide pages", i, r[2]);
});

// 3b. shipped source copy
for (const [from, links] of Object.entries(TRIP_CROSS_LINKS)) for (const l of links) {
  copyChecked += 2;
  for (const v of copyViolations(l.anchor)) fail(`tripCrossLinks ${from} anchor "${l.anchor}" ${v}`);
  for (const v of copyViolations(l.reason)) fail(`tripCrossLinks ${from} reason "${l.reason}" ${v}`);
  // every shipped link must be reported, so the report cannot drift from the code
  if (!xl.some((r) => r[0] === from && r[1] === l.to)) fail(`tripCrossLinks ${from} -> ${l.to} is shipped but missing from the report`);
}

// positive control: the rules must catch known bad strings
for (const bad of ["Best beaches", "day—trip", "open right now"]) if (!copyViolations(bad).length) fail(`copy rule control: "${bad}" not caught`);
if (!real("/places/seaworld-orlando") || real("/places/not-a-real-card")) fail("entity control failed");

if (fails.length) { console.error("check-site-structure-copy: FAIL\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`check-site-structure-copy: OK — ${rowsChecked} rows in 3 tables impact ordered, ${entitiesChecked} paths real against ${manifest.size} crawled URLs + ${placeSlugs.size} place slugs, ${copyChecked} anchors/titles/reasons pass copy rules`);
