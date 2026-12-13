#!/usr/bin/env node
// scripts/test-www-links-no-hop.mjs
// Followable links Wayfind hands out must use https://www.gowayfind.com, because
// https://gowayfind.com answers with a redirect to www (one extra hop for every visitor).
// Display text ("gowayfind.com" as words) and the bot identity string stay on the short name.
// Asserts on the built values (guide source URLs), not on a loose substring of the repo.
import { RAINY_DAY_2026_GUIDES } from "../lib/guidesRainyDay2026.js";

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fails.push(msg); };

// A followable bare-host URL: scheme (or protocol-relative) + the apex host, nothing before it.
const BARE = /^(?:https?:)?\/\/gowayfind\.com(?=[/?#:]|$)/i;
const isBareFollowable = (s) => typeof s === "string" && BARE.test(s.trim());

// Self-test the matcher so the guard cannot silently go blind.
ok(isBareFollowable("https://gowayfind.com"), "matcher flags bare https URL");
ok(isBareFollowable("http://gowayfind.com/guides"), "matcher flags bare http URL");
ok(isBareFollowable("//gowayfind.com/x"), "matcher flags protocol-relative URL");
ok(!isBareFollowable("https://www.gowayfind.com"), "matcher allows www");
ok(!isBareFollowable("https://blog.gowayfind.com/x"), "matcher leaves the blog host alone");
ok(!isBareFollowable("gowayfind.com"), "matcher allows display text");
ok(!isBareFollowable("WayfindBot/1.0 (https://gowayfind.com)"), "matcher allows the bot identity string");

function walk(value, path, visit) {
  if (typeof value === "string") return visit(value, path);
  if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`, visit));
  if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`, visit);
}

let urlsSeen = 0;
let sourceUrls = 0;
walk(RAINY_DAY_2026_GUIDES, "RAINY_DAY_2026_GUIDES", (s, p) => {
  if (/^(?:https?:)?\/\//i.test(s.trim())) urlsSeen += 1;
  if (/\.sources\[\d+\]\.url$/.test(p)) sourceUrls += 1;
  ok(!isBareFollowable(s), `${p} is a followable bare-host URL: ${s}`);
});
ok(sourceUrls > 0, "rainy day guides expose source URLs to check");
ok(urlsSeen > 0, "rainy day guides contain followable URLs to check");

// The own-inventory source link must point straight at www.
let ownLinks = 0;
walk(RAINY_DAY_2026_GUIDES, "RAINY_DAY_2026_GUIDES", (s) => {
  if (/^https:\/\/www\.gowayfind\.com\/?$/.test(s)) ownLinks += 1;
});
ok(ownLinks >= 2, "Wayfind inventory source links point at https://www.gowayfind.com");

// The built guide data as a whole: no followable bare-host URL anywhere in it.
const bareFound = [];
walk(RAINY_DAY_2026_GUIDES, "RAINY_DAY_2026_GUIDES", (v, p) => { if (isBareFollowable(v)) bareFound.push(p); });
ok(bareFound.length === 0 && Object.keys(RAINY_DAY_2026_GUIDES).length > 0, `RAINY_DAY_2026_GUIDES has bare-host URLs at: ${bareFound.join(", ")}`);

if (fails.length) {
  console.error(`test-www-links-no-hop: FAIL (${fails.length})`);
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-www-links-no-hop: OK — ${pass} assertions (no followable bare-host gowayfind.com URL in guide source links)`);
