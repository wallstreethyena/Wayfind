#!/usr/bin/env node
// scripts/check-guest-stay-page.mjs — locks the guest stay guide /stay/[area]
// (vacation rental QR cards, owner request 2026-12-16; lib/guestStay.js).
//   1. the guide never sells a place to sleep: no StayNearbyBox, Stay22, Vrbo,
//      hotel or homes code is reachable from the route's own files
//   2. every area is a real LANDING_CITIES town and its hero photo is a file in
//      public/ with a credit and licence that a credits file already records
//   3. per-property pages stay out of search: robots index false, and the
//      sitemap does not list /stay/
//   4. the ?home= label is CALLED through cleanHomeName on real inputs: markup,
//      quotes and control characters never survive, length is capped
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fail = (m) => { console.error("check-guest-stay-page: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); n++; };
const read = (f) => readFileSync(path.join(ROOT, f), "utf8");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

const DIR = "app/stay/[area]";
const files = readdirSync(path.join(ROOT, DIR)).filter((f) => f.endsWith(".js")).map((f) => `${DIR}/${f}`);
ok(files.includes(`${DIR}/page.js`), "the route file exists (control)");
const routeCode = [...files, "lib/guestStay.js"].map((f) => code(read(f))).join("\n");
ok(/IconicPlaceCard/.test(routeCode) && /TourStrip/.test(routeCode), "control: the scan sees the page's real imports");
for (const bad of ["StayNearbyBox", "stayNearby", "stayOptions", "stay22", "Stay22", "vrbo", "Vrbo", "hotels.js", "homesSurfaceFor"]) {
  ok(!routeCode.includes(bad), `the guest guide reaches lodging code (${bad}); a rental guest must never be sold another place to stay`);
}

const { STAY_AREAS, cleanHomeName, stayArea } = await import(path.join(ROOT, "lib/guestStay.js"));
const { LANDING_CITIES } = await import(path.join(ROOT, "lib/landingCities.js"));
const credits = ["public/guides/CREDITS.md", "public/guides/picks/CREDITS.md"].map(read).join("\n");
const slugs = Object.keys(STAY_AREAS);
ok(slugs.length >= 5, `at least five areas (got ${slugs.length})`);
for (const s of slugs) {
  const a = STAY_AREAS[s];
  ok(LANDING_CITIES[s], `${s} is a LANDING_CITIES town (the page ranks from that inventory)`);
  ok(stayArea(s) === a, `stayArea("${s}") returns its row`);
  ok(a.photo && existsSync(path.join(ROOT, "public", a.photo.src)), `${s} hero photo file exists (${a.photo && a.photo.src})`);
  ok(a.photo.credit && /^https:\/\/commons\.wikimedia\.org\//.test(a.photo.creditHref) && a.photo.license && a.photo.licenseUrl, `${s} hero carries credit, source and licence`);
  ok(credits.includes(a.photo.src) && credits.includes(a.photo.creditHref), `${s} hero is recorded in a credits file with the same source`);
  ok(a.line && !/[—–]/.test(a.line), `${s} welcome line is present and has no dashes`);
}
ok(stayArea("hasOwnProperty") === null && stayArea("nowhere") === null, "unknown areas resolve to null");

const page = code(read(`${DIR}/page.js`));
ok(/robots:\s*\{\s*index:\s*false/.test(page), "per-property guide pages are noindex");
ok(/dynamicParams\s*=\s*false/.test(page) && /generateStaticParams/.test(page), "only the listed areas render (dynamicParams false)");
ok(/notFound\(\)/.test(page), "an unknown area is a real 404");
ok(!/searchParams/.test(page), "the server page does not read searchParams (one cached render per area; ?home= is client-only)");
ok(/cleanHomeName\(/.test(code(read(`${DIR}/StayGreeting.js`))), "the greeting sanitizes ?home= through cleanHomeName");
ok(!/\/stay\//.test(code(read("app/sitemap.js"))), "the sitemap does not list /stay/ pages");

const cases = [
  ["Gulf Breeze Cottage", "Gulf Breeze Cottage"],
  ["  Unit   4B  ", "Unit 4B"],
  ['<script>alert(1)</script>', "script alert 1 script"],
  ['"Sea" Shell\u0000 Villa', "Sea Shell Villa"],
  ["🌴🌴", ""],
  [null, ""],
  ["x".repeat(200), "x".repeat(48)],
];
for (const [inp, want] of cases) ok(cleanHomeName(inp) === want, `cleanHomeName(${JSON.stringify(inp)}) -> ${JSON.stringify(cleanHomeName(inp))}, want ${JSON.stringify(want)}`);
console.log(`check-guest-stay-page: OK (${n} assertions, ${slugs.length} areas)`);
