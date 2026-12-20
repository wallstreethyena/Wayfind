// Owner rule 2026-12-05 (Gabriel: "Remove the disclousure that we may earn
// comissuon globally on the place cards" ... "Remove it fully"):
// no place or event card prints a commission sentence under its buy button.
// The site-wide footer disclosure and /privacy stay; this guard proves both
// halves so a future card cannot quietly bring the line back and a cleanup
// cannot quietly take the footer away.
//
// Executed where executable (a paid PosterEventCard rendered through
// RailCard), source-checked where not (comments and strings outside JSX text
// are kept, so a code-built sentence is caught too; comments are stripped).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { loadComponent } from "./lib/jsxLoad.mjs";
import * as disclosure from "../lib/affiliateDisclosure.js";

const repo = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fails = [];
const ok = (c, m) => { pass++; if (!c) fails.push(m); };

// Visible text only: drop comments, then drop title="..." / title={"..."}
// hover attributes (not on-card text; a phone never shows them).
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const visibleSource = (src) => stripComments(src)
  .replace(/\btitle=\{?["'`][^"'`]*["'`]\}?/g, "");
const COMMISSION = /earn a commission/i;

// 1. The shared card line is gone from the disclosure module.
ok(!("RAIL_CARD_COMMISSION_LINE" in disclosure), "lib/affiliateDisclosure.js no longer exports a per-card commission line");

// 2. Every card builder: no commission sentence, no wf-rail-earn paragraph.
const components = join(repo, "app/components");
const cardFiles = readdirSync(components)
  .filter((f) => /Card/.test(f) && f.endsWith(".js"))
  .map((f) => join("app/components", f));
cardFiles.push("app/latest/page.js", "app/preview/insider-tips/InsiderTipsClient.js");
ok(cardFiles.includes("app/components/RailCard.js") && cardFiles.includes("app/components/IconicPlaceCard.js") && cardFiles.includes("app/components/PlaceCardDefaultAction.js"),
  "the scan covers RailCard, IconicPlaceCard and PlaceCardDefaultAction");
for (const rel of cardFiles) {
  const src = visibleSource(readFileSync(join(repo, rel), "utf8"));
  ok(!COMMISSION.test(src), rel + " prints no commission sentence on a card");
  ok(!/wf-rail-earn/.test(src), rel + " renders no wf-rail-earn line");
}
const css = readFileSync(join(repo, "app/components/css.js"), "utf8");
ok(!/\.wf-rail-earn/.test(css), "no leftover .wf-rail-earn style (no gap under the button)");

// 3. Positive control: the probe finds the footer disclosure, which stays.
const layout = visibleSource(readFileSync(join(repo, "app/layout.js"), "utf8"));
ok(COMMISSION.test(layout) && /wf-footer-disclosure/.test(layout), "the site footer disclosure is still there (and the probe can see a real sentence)");
// Negative control: the strip does not hide a sentence in visible JSX text.
ok(COMMISSION.test(visibleSource("<p>We may earn a commission.</p>")), "the probe catches a visible JSX sentence");
ok(!COMMISSION.test(visibleSource('<a title="Wayfind may earn a commission.">x</a>')), "a hover title alone is not counted as card text");

// 4. Executed: a paid ticket card still renders its tracked button, and no line.
const PosterEventCard = (await loadComponent(fileURLToPath(new URL("../app/components/PosterEventCard.js", import.meta.url)), repo)).default;
const html = renderToStaticMarkup(createElement(PosterEventCard, {
  surface: "date_night_livemusic",
  event: { id: "evt1", name: "Live at the hall", dest: "https://example.com/show", url: "https://www.ticketmaster.com/event/abc123", ticketed: true, venue: "The hall" },
}));
ok(html.includes("/api/ticketmaster/go?"), "the paid card still renders its tracked Tickets button");
ok(/rel="[^"]*sponsored/.test(html), "the paid button keeps rel=sponsored");
ok(!COMMISSION.test(html), "the rendered paid card has no commission sentence");
ok(!html.includes("wf-rail-earn"), "the rendered paid card has no wf-rail-earn paragraph");

if (fails.length) { console.error("test-no-card-commission-line: FAIL\n - " + fails.join("\n - ")); process.exit(1); }
console.log(`test-no-card-commission-line: OK — ${pass} assertions (${cardFiles.length} card files scanned, footer disclosure kept)`);
