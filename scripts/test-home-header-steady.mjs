#!/usr/bin/env node
/**
 * test-home-header-steady — the app home header ("/?app=1") keeps one height
 * from first paint to fully loaded, so search and Group Vote never move under a
 * reader's finger (owner 2026-12-30: "Start all three fixes").
 *
 * Measured live Dec 30 at 390px and 1280px with a same-origin iframe sampled
 * every 50 ms:
 *   - the quick links chips sat in the server HTML and vanished on hydration
 *     (search y=168 -> 105): fixed in lib/siteQuickNav.js ("/index"), locked
 *     by scripts/test-site-quick-nav.mjs;
 *   - after that, a 1px nudge was left (search 105 -> 106, 126.5 -> 127.5):
 *       a. the top row grew from the 39.06px wordmark to 40px when the
 *          signed-in account circle (40px) arrived after hydration;
 *       b. the category tabs used line-height "normal", which is 14.5px with
 *          the fallback font and 15px once the web font loads (17 -> 18 on a
 *          computer).
 *
 * Locks, by CALLING the bundled CSS module (scripts/lib/jsxLoad.mjs) and by
 * reading the header markup in app/home.js with comments stripped:
 *   1. .wf-navtab carries a unitless numeric line-height (font swap cannot
 *      change the tab row's height); control: the rule itself is found;
 *   2. the wf-topbar-row element's style has minHeight at least as tall as the
 *      tallest control that arrives after hydration (the account circle);
 *   3. the account circle is still the 40px control this guard sizes against.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\"'`])\/\/[^\n]*/g, "$1");

// 1. Tab line height, from the module's real exported CSS.
let css = "";
try {
  const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
  const mod = await loadComponent(REPO + "app/components/css.js", REPO);
  css = String(mod.WF_LAYOUT_CSS || "");
} catch (e) {
  fail.push("app/components/css.js could not be loaded: " + (e && e.message));
}
const tabRule = /\.wf-navtab\{([^}]*)\}/.exec(css);
ok(!!tabRule, "control: the .wf-navtab rule is found in WF_LAYOUT_CSS");
const lh = tabRule && /(?:^|;)line-height:\s*([0-9.]+)\s*(?:;|$)/.exec(tabRule[1]);
ok(!!lh && Number(lh[1]) >= 1 && Number(lh[1]) <= 1.6, ".wf-navtab has a unitless numeric line-height (" + (lh ? lh[1] : "none") + "), so the web font swap cannot resize the tab row");
for (const m of css.matchAll(/\.wf-navtab\{([^}]*)\}/g)) {
  ok(!/line-height:\s*normal/.test(m[1]), "no later .wf-navtab rule puts line-height back to normal");
}

// 2 + 3. The top row markup.
const home = strip(readFileSync(REPO + "app/home.js", "utf8"));
const rowAt = home.indexOf('className="wf-topbar-row"');
ok(rowAt > 0, "control: the wf-topbar-row element is found in app/home.js");
ok(home.indexOf('className="wf-topbar-row"', rowAt + 1) === -1, "there is exactly one wf-topbar-row in app/home.js");
const rowTag = rowAt > 0 ? home.slice(rowAt, home.indexOf(">", home.indexOf("}}", rowAt)) + 1) : "";
const minH = /minHeight:\s*(\d+(?:\.\d+)?)/.exec(rowTag);
const acct = /aria-label="Account"[^>]*?height:\s*(\d+)/.exec(home);
ok(!!acct, "control: the signed-in account circle and its height are found");
const tallest = acct ? Number(acct[1]) : 40;
ok(!!minH && Number(minH[1]) >= tallest, "the top row reserves minHeight " + (minH ? minH[1] : "none") + "px, at least the " + tallest + "px account circle that arrives after hydration");

if (fail.length) {
  console.error("test-home-header-steady: " + fail.length + " FAILED, " + pass + " passed");
  for (const f of fail) console.error("  FAIL " + f);
  process.exit(1);
}
console.log("test-home-header-steady: all " + pass + " checks passed (tab line-height " + (lh && lh[1]) + ", top row minHeight " + (minH && minH[1]) + "px vs account " + tallest + "px)");
