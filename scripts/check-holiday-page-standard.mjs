#!/usr/bin/env node
// scripts/check-holiday-page-standard.mjs — THE HOLIDAY PAGE STANDARD.
// Owner 2026-12-04: "/christmas-in-florida is perfect. That should be the
// standard ... it has to be locked in, and we need to implement guardrails so
// that nothing changes that." Rules and the page list: lib/holidayPageStandard.js.
//
// What fails this guard:
//   1. a "<holiday>-in-florida" page that is not on the list;
//   2. a new page listed as off standard (the off standard list can only shrink);
//   3. a standard page that does not mount the shared header, opening,
//      Tickets / Filters buttons, top picks row, listing card and Group Vote,
//      or lacks a Christmas function (menu strip, Filters, Map, AI chat);
//      the same for every area page under it (2026-12-24);
//   4. a standard page whose own CSS changes the LAYOUT of a shared piece
//      (size, position, direction, spacing, type size). Colors are free;
//   5. the reference itself drifting: the Christmas listing card stops being
//      photo on top, or the top pick card gets a smaller phone version.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HOLIDAY_PAGES, HOLIDAY_PAGES_PENDING_MAX, HOLIDAY_STANDARD_FUNCTIONS, HOLIDAY_STANDARD_PARTS, holidayLayoutOverrides, isThemeProperty } from "../lib/holidayPageStandard.js";
import { HOLIDAY_TOP_PICKS_CSS } from "../lib/holidayTopPicks.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const errors = [];
let checks = 0;
const ok = (condition, message) => { checks += 1; if (!condition) errors.push(message); };
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
// Template holes (${...}) hide the braces CSS parsing needs: flatten them.
function flattenHoles(src) {
  let out = "", i = 0;
  while (i < src.length) {
    if (src[i] === "$" && src[i + 1] === "{") {
      let depth = 1; i += 2;
      while (i < src.length && depth) { if (src[i] === "{") depth += 1; else if (src[i] === "}") depth -= 1; i += 1; }
      out += "X";
    } else out += src[i++];
  }
  return out;
}

// Controls: the probe finds a known layout override and passes a pure theme rule.
const bad = holidayLayoutOverrides("main[data-x] .xm-card{flex-direction:row;color:red}@media(max-width:600px){.page :is(:global(.xm-photo), :global(.xm-buy)){width:31%}}.x .xm-photo::before{content:'1'}");
ok(bad.length === 3 && bad.some((b) => b.property === "flex-direction") && bad.some((b) => b.property === "width" && /:is\(/.test(b.selector)) && bad.some((b) => b.property === "content"),
  "control: the probe must find a row layout, a narrowed photo inside a phone rule and a rank badge on standard classes (found " + JSON.stringify(bad) + ")");
ok(holidayLayoutOverrides("[data-x] .xm-card{--xm-ink:#000;border-color:gold;background:navy;box-shadow:none}[data-x] .xm-hero .nye-year{width:60vw}.nye-own{display:grid}").length === 0,
  "control: theme colors, a page's own art inside the opening and a page's own classes are allowed");
ok(isThemeProperty("color") && isThemeProperty("--nye-gold") && !isThemeProperty("padding") && !isThemeProperty("font-size") && !isThemeProperty("border-radius"), "control: color is theme, spacing and size are layout");

// 1 and 2: every holiday page is on the list; the off standard list only shrinks.
const onDisk = readdirSync(path.join(ROOT, "app"), { withFileTypes: true })
  .filter((e) => e.isDirectory() && /-in-florida$/.test(e.name) && existsSync(path.join(ROOT, "app", e.name, "page.js"))).map((e) => e.name).sort();
const listed = new Map(HOLIDAY_PAGES.map((p) => [p.route, p]));
ok(onDisk.length >= 2 && onDisk.includes("christmas-in-florida"), "the scan must find the holiday pages (found " + onDisk.join(", ") + ")");
for (const route of onDisk) ok(listed.has(route), `app/${route} is a holiday page that is not in lib/holidayPageStandard.js HOLIDAY_PAGES. Add it with standard: true and build it from the Christmas page's shared pieces.`);
for (const page of HOLIDAY_PAGES) ok(onDisk.includes(page.route), `HOLIDAY_PAGES lists ${page.route}, which has no app/${page.route}/page.js`);
const pending = HOLIDAY_PAGES.filter((p) => !p.standard).map((p) => p.route).sort();
for (const route of pending) ok(HOLIDAY_PAGES_PENDING_MAX.includes(route), `${route} is listed as off standard, but the off standard list was frozen on 2026-12-04 and can only shrink. A new holiday page must be standard: true.`);
ok(listed.get("christmas-in-florida")?.standard === true && listed.get("new-years-in-florida")?.standard === true, "Christmas (the reference) and New Year's Eve must stay on the standard");

// The files a page is built from: its own folder, what page.js imports, and what
// the shared holiday components it uses import in turn (HolidayPage mounts the
// parts for the pages built on it).
// Owners are the files that define the standard itself (the Christmas page's
// parts and the site base stylesheet); they are not themes.
const OWNER_RX = /(?:^|\/)(?:Christmas[\w]*|StatewideHoliday[\w]*)\.js$|lib\/(?:holidayTopPicks|holidayBrowseCss|resaleNote|holidayPageStandard|christmas[\w]*)\.js$|app\/components\/css\.js$/;
const FOLLOW_RX = /app\/components\/(?:Holiday|NewYears|BoHalloween)[\w]*\.js$|^app\/[\w-]+-in-florida\/page\.js$/;
const importsOf = (file) => [...read(file).matchAll(/(?:from\s+|import\()"(\.[^"]+)"/g)].flatMap(([, spec]) => {
  const base = path.normalize(path.join(path.dirname(file), spec));
  return [base, base + ".js"].filter((c) => existsSync(path.join(ROOT, c)) && /\.(?:js|css)$/.test(c)).slice(0, 1);
});
function sourcesFor(pageFile) {
  const dir = path.dirname(pageFile);
  const files = new Set(readdirSync(path.join(ROOT, dir)).filter((f) => /\.(?:js|css)$/.test(f)).map((f) => path.join(dir, f)));
  const queue = [pageFile];
  while (queue.length) {
    for (const file of importsOf(queue.pop())) {
      if (files.has(file)) continue;
      files.add(file);
      const css = file.replace(/\.js$/, ".module.css");
      if (existsSync(path.join(ROOT, css))) files.add(css);
      if (FOLLOW_RX.test(file)) queue.push(file);
    }
  }
  return [...files].sort();
}
// A page and the area pages in its [region] / [topic] folder.
const pagesOf = (route) => readdirSync(path.join(ROOT, "app", route), { recursive: true }).map(String).filter((f) => /(?:^|\/)page\.js$/.test(f)).map((f) => path.join("app", route, f)).sort();

let scanned = 0;
let pagesChecked = 0;
for (const page of HOLIDAY_PAGES.filter((p) => p.standard)) for (const pageFile of pagesOf(page.route)) {
  pagesChecked += 1;
  const files = sourcesFor(pageFile);
  ok(files.length >= 3, `${pageFile}: the scan must reach the page and its parts (found ${files.length} files)`);
  // 3: the shared pieces are mounted (in the page or in a part it imports).
  // The reference page mounts them inside its own parts; every other page
  // must mount them in its own files, not merely import a file that does.
  const isReference = page.route === "christmas-in-florida";
  const own = isReference ? files : files.filter((f) => !OWNER_RX.test(f));
  const code = own.filter((f) => f.endsWith(".js")).map((f) => stripComments(read(f))).join("\n");
  // Christmas topic pages show one topic in full, so only the hub is the reference.
  if (!isReference || pageFile === "app/christmas-in-florida/page.js") {
    for (const part of HOLIDAY_STANDARD_PARTS) ok(new RegExp("<" + part.name + "[\\s/>]").test(code), `${pageFile} does not show ${part.what} (<${part.name}>). Every holiday page uses the Christmas page's shared pieces.`);
    if (!isReference) for (const fn of HOLIDAY_STANDARD_FUNCTIONS) ok(fn.rx.test(code), `${pageFile} is missing ${fn.what}. Every holiday page works like the Christmas page: build it with app/components/HolidayPage.js.`);
  }
  // 4: no layout change to a shared piece outside the files that own the standard.
  for (const file of files.filter((f) => !OWNER_RX.test(f))) {
    scanned += 1;
    const src = file.endsWith(".js") ? flattenHoles(stripComments(read(file))) : read(file);
    for (const hit of holidayLayoutOverrides(src)) ok(false, `${file}: "${hit.selector}" changes ${hit.property}. A holiday page may recolor the shared pieces, never resize, move or rearrange them (lib/holidayPageStandard.js).`);
  }
}
ok(pagesChecked >= 9, `the scan must cover the holiday pages and their area pages (checked ${pagesChecked})`);
ok(HOLIDAY_STANDARD_FUNCTIONS.every((fn) => !fn.rx.test("export default function Page() { return <main><h1>Valentine's</h1><ul><li>A list with no menu</li></ul></main>; }")), "control: a plain list page has none of the Christmas functions");
ok(scanned >= 8, "the layout scan must cover the New Year's page files (scanned " + scanned + ")");

// 5: the reference stays what the owner approved.
const cardCss = stripComments(read("app/components/ChristmasTicketCard.js"));
ok(/\.xm-card\{[^}]*display:flex;flex-direction:column/.test(cardCss) && /\.xm-photo\{[^}]*width:100%;aspect-ratio:16\/9/.test(cardCss) && /\.xm-buy\{[^}]*width:100%;min-height:48px/.test(cardCss),
  "the standard listing card is photo on top (full width, 16:9) with one full width ticket button at least 48px tall");
ok(!/\.xm-card\{[^}]*flex-direction:row/.test(cardCss), "the standard listing card never becomes a side by side card");
const picksCss = HOLIDAY_TOP_PICKS_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
ok(/\.xm-pick\{[^}]*flex-direction:column/.test(picksCss) && !/@media/.test(picksCss), "the top pick card is photo on top on every screen, with no smaller phone version");

if (errors.length) {
  for (const e of errors) console.error("check-holiday-page-standard: FAIL — " + e);
  console.error("  The Christmas in Florida page is the layout standard for every holiday ticket page (owner 2026-12-04). Change colors and art, not layout.");
  process.exit(1);
}
console.log(`check-holiday-page-standard: OK — ${checks} checks; ${pagesChecked} page files; ${HOLIDAY_PAGES.filter((p) => p.standard).length} pages on the standard (${HOLIDAY_PAGES.filter((p) => p.standard).map((p) => p.route).join(", ")}); ${scanned} theme files scanned for layout changes; NOT YET ON THE STANDARD: ${pending.join(", ") || "none"}`);
