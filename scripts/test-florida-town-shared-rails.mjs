#!/usr/bin/env node
// Locks the 2026-12-22 improvement pick: /florida/anna-maria-island renders
// the shared rail markers Florida already uses (wf-rail, wf-rail-heading, data-rail).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { usesSharedRails } from "./lib/improvementLoop.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-florida-town-shared-rails: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass += 1; };

ok(usesSharedRails(`<header class="wf-rail-heading"><h2>Tonight</h2></header><div class="wf-rail" data-rail="tonight"></div>`),
  "POSITIVE CONTROL: a real rail has the class, the heading, and data-rail");
ok(!usesSharedRails(`<ul class="wf-place-card-list"><li>Card</li></ul>`),
  "NEGATIVE CONTROL: a plain card list is not a shared rail");

const src = readFileSync(path.join(ROOT, "app/florida/[town]/page.js"), "utf8");
ok(/<RailHeading[\s/>]/.test(src), "the town page renders RailHeading");
ok(/className="wf-place-card-list wf-rail"/.test(src), "the town list uses the shared wf-rail class");
ok(/data-rail=\{`florida-\$\{params\.town\}`\}/.test(src), "the town rail names this market");
ok(/<RailDots[\s/>]/.test(src), "the town rail renders RailDots");

const heading = await loadComponent(path.join(ROOT, "app/components/RailHeading.js"), ROOT);
const headingHtml = renderToStaticMarkup(heading.default({ title: "The top-rated places" }));
ok(/class="wf-rail-heading"/.test(headingHtml), "POSITIVE CONTROL: RailHeading emits wf-rail-heading");
ok(usesSharedRails(`${headingHtml}<ul class="wf-place-card-list wf-rail" data-rail="florida-anna-maria-island"></ul>`),
  "/florida/anna-maria-island markup renders wf-rail, wf-rail-heading, and data-rail");

console.log(`test-florida-town-shared-rails: OK (${pass} assertions)`);
