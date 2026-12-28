// scripts/test-snippet-hidden-chrome.mjs — site chrome that is not page content stays out of
// Google snippets (Gemini trust audit, 2026-12-23): the footer "Powered by & built with" vendor
// strip renders on every page, so it carries data-nosnippet. The chunk-recovery bar and the
// recovery screen are locked in scripts/test-chunk-recovery.mjs. Asserts on the RENDERED
// component, not the source text.
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const strip = await loadComponent(fileURLToPath(new URL("../app/components/PoweredByStrip.js", import.meta.url)), REPO);
for (const compact of [false, true]) {
  const html = renderToStaticMarkup(createElement(strip.default, { compact }));
  ok(/<section[^>]*aria-label="Companies and technology powering Wayfind"/.test(html), `positive control: the vendor strip renders its section (compact=${compact})`);
  ok(/<section[^>]*data-nosnippet=""/.test(html), `the vendor strip section is data-nosnippet (compact=${compact})`);
  ok(/Powered by &amp; built with/.test(html), `the strip still shows its heading to visitors (compact=${compact})`);
}

if (fail.length) { console.error("✗ test-snippet-hidden-chrome:\n  - " + fail.join("\n  - ")); process.exit(1); }
console.log(`✓ test-snippet-hidden-chrome: ${pass} checks: the footer vendor strip stays out of Google snippets`);
