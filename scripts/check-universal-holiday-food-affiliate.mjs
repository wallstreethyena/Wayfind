#!/usr/bin/env node
// scripts/check-universal-holiday-food-affiliate.mjs — the Undercover Tourist
// supporting link on the Universal Orlando Christmas food guide must use the
// existing CJ raw-path tracker (lib/deals.js rawPathDeepLink). A bare
// undercovertourist.com href earns nothing.
import { readFileSync } from "node:fs";
import { UNIVERSAL_HOLIDAY_FOOD_2026 } from "../lib/universalHolidayFood2026.js";
import { CJ_PID, hasCjPid, rawPathDeepLink } from "../lib/deals.js";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const BLOG = "https://www.undercovertourist.com/blog/universal-orlando-holiday-food/";
const TRACKED = rawPathDeepLink(BLOG, "universal-holiday-food");
ok(!!TRACKED, "rawPathDeepLink accepts the official Undercover Tourist holiday food blog URL");
ok(hasCjPid(TRACKED), "the tracked form carries Wayfind's existing CJ PID");
ok(TRACKED === `https://www.anrdoezrs.net/links/${CJ_PID}/type/dlg/sid/universal-holiday-food/${BLOG}`,
  "the tracked form is the existing raw-path deep link, destination as a path segment");

const supported = UNIVERSAL_HOLIDAY_FOOD_2026.filter((pick) => pick.supportingHref);
ok(supported.length >= 1, "at least one holiday food pick has a supporting link");
for (const pick of supported) {
  ok(pick.supportingHref === TRACKED,
    `${pick.id} supportingHref uses the tracked Undercover Tourist form, not a bare blog URL`);
  ok(hasCjPid(pick.supportingHref), `${pick.id} supportingHref carries the CJ PID`);
  ok(!/^https:\/\/(?:www\.)?undercovertourist\.com\//i.test(pick.supportingHref),
    `${pick.id} supportingHref is not a bare Undercover Tourist URL`);
}

const src = readFileSync(new URL("../lib/universalHolidayFood2026.js", import.meta.url), "utf8");
ok(/rawPathDeepLink\s*\(\s*"https:\/\/www\.undercovertourist\.com\/blog\/universal-orlando-holiday-food\/"\s*,\s*"universal-holiday-food"\s*\)/.test(src),
  "the blog URL is passed into rawPathDeepLink in source, not assigned as a bare href");
ok(!/supportingHref:\s*"https:\/\/www\.undercovertourist\.com\//.test(src),
  "no supportingHref in this file is a bare Undercover Tourist URL (negative control shape)");

if (fail.length) {
  console.error(`check-universal-holiday-food-affiliate: FAIL — ${fail.length}:\n  ` + fail.join("\n  "));
  process.exit(1);
}
console.log(`check-universal-holiday-food-affiliate: OK — ${pass} assertions; the Universal Orlando Christmas food guide supporting link uses rawPathDeepLink`);
