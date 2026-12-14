// scripts/test-christmas-storm-status.mjs — the Christmas hub storm notice
// renders through December 16, 2026 Eastern and is gone the next morning.
// Every cancellation names a town and a source. Visible copy has no dash.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { siteTodayStr } from "../lib/siteTime.js";
import {
  CHRISTMAS_STORM_STATUS,
  CHRISTMAS_STORM_STATUS_ENDS_ON,
  christmasStormStatusCopyProblem,
  christmasStormStatusVisible,
} from "../lib/christmasStormStatus.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks += 1; };

eq(CHRISTMAS_STORM_STATUS_ENDS_ON, "2026-12-16", "the notice lasts through December 16, 2026");
ok(christmasStormStatusVisible("2026-12-14") === true, "it shows on December 14");
ok(christmasStormStatusVisible("2026-12-16") === true, "it shows on the last Eastern day");
ok(christmasStormStatusVisible("2026-12-17") === false, "it hides on December 17");
ok(christmasStormStatusVisible(siteTodayStr(new Date("2026-12-17T04:30:00Z"))) === true, "11:30 p.m. Eastern on December 16 is still the last day");
ok(christmasStormStatusVisible(siteTodayStr(new Date("2026-12-17T05:00:00Z"))) === false, "12:00 a.m. Eastern on December 17 hides it");
ok(christmasStormStatusVisible("nope") === false, "a bad day hides the notice");
eq(christmasStormStatusCopyProblem(), null, "visible copy has no dash: " + christmasStormStatusCopyProblem());
ok(CHRISTMAS_STORM_STATUS.items.length >= 1, "at least one checked cancellation is listed");
for (const item of CHRISTMAS_STORM_STATUS.items) {
  ok(item.town && item.town.trim().length > 1, item.id + " names a town");
  ok(Array.isArray(item.sources) && item.sources.every((s) => /^https:\/\//.test(s.url) && s.label && s.label.trim()), item.id + " has a source");
}

const mod = await loadComponent(path.join(root, "app/components/ChristmasStormStatus.js"), root);
const Status = mod.default;
const html = (today) => renderToStaticMarkup(createElement(Status, { today }));
const before = html("2026-12-16");
ok(before.includes('data-christmas-storm-status=""') && before.includes("Are Florida Christmas events canceled?"), "the notice renders on the last day");
ok(!/<img\b/i.test(before), "the notice has no image");
ok(before.includes("Check the event&#x27;s own page before you go.") || before.includes("Check the event's own page before you go."), "it tells readers to check the event page");
const blocks = [...before.matchAll(/<li data-storm-item="([^"]+)">([\s\S]*?)<\/li>/g)];
eq(blocks.length, CHRISTMAS_STORM_STATUS.items.length, "every item renders");
for (const [, id, block] of blocks) {
  const town = (block.match(/data-storm-town="">([^<]+)</) || [])[1] || "";
  const sources = [...block.matchAll(/data-storm-source="" href="(https:[^"]+)"/g)].map((m) => m[1]);
  ok(town.trim().length > 1, id + " renders its town");
  ok(sources.length >= 1, id + " renders a source link");
}
const after = html("2026-12-17");
eq(after, "", "the notice renders nothing after the last day");
ok(!after.includes("canceled") && !after.includes("Tornado"), "expired markup keeps none of the notice");

const page = readFileSync(path.join(root, "app/christmas-in-florida/page.js"), "utf8");
ok(/<ChristmasStormStatus today=\{today\} \/>/.test(page), "the Christmas hub passes the page's Eastern day into the notice");
ok(page.includes('from "../components/ChristmasStormStatus'), "the hub imports the notice");

console.log("test-christmas-storm-status: OK — " + checks + " checks");
