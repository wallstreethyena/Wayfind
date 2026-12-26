#!/usr/bin/env node
// Guard: lib/tripCrossLinks.js (curated trip cross links) stays hermetic and honest.
//   - every key and every `to` is a real internal target of one of four kinds;
//   - /florida-events targets are DB rows, so they are SHAPE-CHECKED ONLY here (the
//     live check is scripts/audit-site-structure.mjs);
//   - copy rules on every anchor and reason: no "best", no dash characters, no
//     "real time" / "right now";
//   - no self links, no duplicate `to` inside one key;
//   - tripCrossLinksFor() is CALLED, not just read;
//   - the two renderers actually call it with the canonical path and render the links.
// No network, no env. An optional argv[2] path overrides the data module (used only to red-prove this guard).
import { readFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { register } from "node:module";

// Same loader hook lib/placeFeaturedIn.js's own guard uses (extensionless relative imports), no env.
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
register("./lib/placeDataNodeHook.mjs", import.meta.url);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fails = [];
const bad = (m) => fails.push(m);

const dataFile = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "lib/tripCrossLinks.js");
const mod = await import(pathToFileURL(dataFile).href);
const { TRIP_CROSS_LINKS, tripCrossLinksFor } = mod;
const { PLACE_SLUGS_RAW } = await import(pathToFileURL(path.join(root, "lib/placeSlugs.generated.js")).href);
const { COMPARE_PAGES } = await import(pathToFileURL(path.join(root, "lib/comparePages.js")).href);
const { GUIDES } = await import(pathToFileURL(path.join(root, "lib/guides.js")).href);

const placeSlugs = new Set(String(PLACE_SLUGS_RAW).split("\n").map((l) => l.split("|")[0]).filter(Boolean));
const compareSlugs = new Set(COMPARE_PAGES.map((p) => p.slug));
const guideSlugs = new Set(Object.keys(GUIDES));
// Probes must find known positives first (a 0-everything check is broken, not clean).
if (placeSlugs.size < 100 || compareSlugs.size < 2 || guideSlugs.size < 50) bad(`probe sets look empty: places=${placeSlugs.size} compare=${compareSlugs.size} guides=${guideSlugs.size}`);
if (!placeSlugs.has("adventure-island")) bad("positive control missing: place slug adventure-island not in PLACE_SLUGS_RAW");

const EVENT_RE = /^[a-z0-9-]+-20\d\d$/;
const counts = { place: 0, compare: 0, guide: 0, event: 0 };
function checkPath(p, where, count) {
  if (typeof p !== "string") return bad(`${where}: not a string`);
  let m;
  if ((m = /^\/places\/([^/]+)$/.exec(p))) { if (!placeSlugs.has(m[1])) bad(`${where}: unknown place slug "${m[1]}"`); else if (count) counts.place++; }
  else if ((m = /^\/compare\/([^/]+)$/.exec(p))) { if (!compareSlugs.has(m[1])) bad(`${where}: unknown compare slug "${m[1]}"`); else if (count) counts.compare++; }
  else if ((m = /^\/guides\/([^/]+)$/.exec(p))) { if (!guideSlugs.has(m[1])) bad(`${where}: unknown guide slug "${m[1]}"`); else if (count) counts.guide++; }
  else if ((m = /^\/florida-events\/([^/]+)$/.exec(p))) { if (!EVENT_RE.test(m[1])) bad(`${where}: event slug "${m[1]}" is not <name>-20YY`); else if (count) counts.event++; }
  else bad(`${where}: "${p}" is not a /places, /compare, /guides or /florida-events path`);
}
const COPY_RULES = [[/best/i, 'contains "best"'], [/[-–—]/, "contains a dash character"], [/real time|right now/i, 'contains "real time" or "right now"']];

const keys = Object.keys(TRIP_CROSS_LINKS || {});
let linkCount = 0;
if (keys.length === 0) bad("TRIP_CROSS_LINKS is empty");
for (const k of keys) {
  checkPath(k, `key ${k}`, false);
  const list = TRIP_CROSS_LINKS[k];
  if (!Array.isArray(list) || list.length === 0) { bad(`key ${k}: empty or not an array`); continue; }
  const seen = new Set();
  for (const l of list) {
    linkCount++;
    const where = `${k} -> ${l && l.to}`;
    checkPath(l && l.to, where, true);
    if (l && l.to === k) bad(`${where}: self link`);
    if (l && seen.has(l.to)) bad(`${where}: duplicate target within key`);
    if (l) seen.add(l.to);
    for (const f of ["anchor", "reason"]) {
      const v = l && l[f];
      if (typeof v !== "string" || !v.trim()) { bad(`${where}: ${f} missing`); continue; }
      for (const [re, msg] of COPY_RULES) if (re.test(v)) bad(`${where}: ${f} ${msg}: "${v}"`);
    }
  }
}

// CALL check, not a regex over the data.
const BUSCH = "/places/busch-gardens-and-the-new-lions-and-hyena-ridge";
const busch = tripCrossLinksFor(BUSCH);
if (!Array.isArray(busch) || busch.length !== 3) bad(`tripCrossLinksFor(busch gardens) returned ${Array.isArray(busch) ? busch.length : typeof busch} links, expected 3`);
const none = tripCrossLinksFor("/places/nope");
if (!Array.isArray(none) || none.length !== 0) bad(`tripCrossLinksFor("/places/nope") returned ${JSON.stringify(none)}, expected []`);

// CALL check: the four owner requested links (2026-12-26) come back from tripCrossLinksFor.
const OWNER_LINKS = [
  ["/guides/tampa-riverwalk-guide", "/places/the-tampa-riverwalk"],
  ["/compare/disney-world-vs-universal-orlando", "/places/universal-epic-universe"],
  ["/places/the-dali-museum", "/places/the-ringling-sarasota"],
  ["/guides/sarasota-rainy-day", "/places/mote-science-education-aquarium-mote-sea-sarasota"],
];
for (const [from, to] of OWNER_LINKS) {
  const got = tripCrossLinksFor(from);
  if (!Array.isArray(got) || !got.some((l) => l.to === to && l.anchor && l.reason)) bad(`tripCrossLinksFor("${from}") does not return the owner requested link to ${to} (got ${JSON.stringify((got || []).map((l) => l.to))})`);
}

// CALL check through the real place assembly: featuredInFor({id}) must carry the 3 links for
// the busch gardens place id, and nothing for a place with no curated links.
const idOf = (slug) => { const line = String(PLACE_SLUGS_RAW).split("\n").find((l) => l.startsWith(slug + "|")); return line ? line.split("|")[1] : null; };
const { featuredInFor } = await import(pathToFileURL(path.join(root, "lib/placeFeaturedIn.js")).href);
const buschId = idOf("busch-gardens-and-the-new-lions-and-hyena-ridge");
if (!buschId) bad("busch gardens place id not found in PLACE_SLUGS_RAW");
else {
  const f = featuredInFor({ id: buschId, name: "Busch Gardens Tampa Bay" }, { city: null });
  if (!f || !Array.isArray(f.trip) || f.trip.length !== 3) bad(`featuredInFor(busch gardens).trip is ${JSON.stringify(f && f.trip && f.trip.length)}, expected 3 links`);
}
// The dali place carries its owner requested trip link through the same assembly.
const daliId = idOf("the-dali-museum");
if (!daliId) bad("dali museum place id not found in PLACE_SLUGS_RAW");
else {
  const fd = featuredInFor({ id: daliId, name: "The Dali Museum" }, { city: null });
  if (!fd || !Array.isArray(fd.trip) || !fd.trip.some((l) => l.to === "/places/the-ringling-sarasota")) bad(`featuredInFor(the dali museum).trip does not carry the Ringling link: ${JSON.stringify(fd && fd.trip && fd.trip.map((l) => l.to))}`);
}
const plainId = idOf("jaleo");
const g = plainId ? featuredInFor({ id: plainId, name: "Jaleo" }, { city: null }) : undefined;
if (g && (g.trip || []).length !== 0) bad("a place with no curated links got trip links");

// Renderers: assert the ROLE (a call with the canonical path, a rendered anchor), comments stripped.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
const place = strip(readFileSync(path.join(root, "lib/placePage.js"), "utf8"));
const featuredSrc = strip(readFileSync(path.join(root, "lib/placeFeaturedIn.js"), "utf8"));
const compare = strip(readFileSync(path.join(root, "app/compare/[slug]/page.js"), "utf8"));
const IMPORT_RE = /import\s*\{[^}]*\btripCrossLinksFor\b[^}]*\}\s*from\s*["'][^"']*tripCrossLinks(\.js)?["']/;
// Place pages: the data rides on featuredInFor().trip (lib/placeFeaturedIn.js) so the page
// harnesses that stub featuredInFor keep working; placePage.js renders it.
if (!IMPORT_RE.test(featuredSrc)) bad("lib/placeFeaturedIn.js does not import tripCrossLinksFor");
if (!/\btripCrossLinksFor\(\s*placePath\(\s*p\.id\s*\)\s*\)/.test(featuredSrc)) bad("lib/placeFeaturedIn.js does not call tripCrossLinksFor(placePath(p.id))");
if (!/return\s*\{[^}]*\btrip\b[^}]*\}/.test(featuredSrc)) bad("featuredInFor does not return `trip`");
if (!/\bfeatured\.trip\b/.test(place)) bad("lib/placePage.js does not read featured.trip");
if (!/<a\s+href=\{l\.to\}/.test(place) || !/tripLinks\.length\s*>\s*0/.test(place)) bad("lib/placePage.js does not render the trip links behind a non-empty check");
if (!IMPORT_RE.test(compare)) bad("compare page does not import tripCrossLinksFor");
if (!/\btripCrossLinksFor\(\s*"\/compare\/"\s*\+\s*page\.slug\s*\)/.test(compare)) bad('compare page does not call tripCrossLinksFor("/compare/" + page.slug)');
if (!/shownHrefs\.has\(l\.to\)/.test(compare)) bad("compare page does not dedupe trip links against its related links");
if (!/<a\s+href=\{l\.to\}/.test(compare) || !/tripLinks\.length\s*>\s*0/.test(compare)) bad("compare page does not render the trip links behind a non-empty check");

if (fails.length) {
  console.error(`check-trip-cross-links FAILED (${fails.length}):\n - ` + fails.join("\n - "));
  process.exit(1);
}
console.log(`check-trip-cross-links OK: ${keys.length} keys, ${linkCount} links; targets place=${counts.place} compare=${counts.compare} guide=${counts.guide} event=${counts.event}; ` +
  `place/compare/guide targets verified against PLACE_SLUGS_RAW (${placeSlugs.size}), COMPARE_PAGES (${compareSlugs.size}), GUIDES (${guideSlugs.size}); ` +
  `event targets are shape-checked only (DB rows, verified live by scripts/audit-site-structure.mjs); copy rules + call check + both renderers asserted`);
