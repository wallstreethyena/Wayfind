#!/usr/bin/env node
// Shared visitor labels must not say "best". Titles, meta descriptions and
// URLs stay with Gabe. Award ids may keep the old slug; the words a reader
// sees may not.
import { RAILS } from "../lib/rails.js";
import { AWARDS } from "../lib/wayfindAwards.js";
import { TODAY_DISCOVERY_RAIL_DEFS } from "../lib/todayDiscoveryRails.js";
import { splitBreakfastRails } from "../lib/breakfastRails.js";

const BEST = /\bbest\b/i;
let pass = 0;
const fails = [];
const ok = (cond, message) => { if (cond) pass += 1; else fails.push(message); };

const today = RAILS.find((rail) => rail.id === "today");
const breakfast = RAILS.find((rail) => rail.id === "breakfast");
ok(today && today.title === "Today's Picks" && today.cta === "Show today's picks", "today rail title and button no longer say best");
ok(breakfast && breakfast.title === "Breakfast Picks", "breakfast rail title no longer says best");
ok(today && today.artStale !== true, "the today poster stays on the track because its pixels do not say best");
ok(breakfast && breakfast.artStale !== true, "the breakfast poster stays on the track: this rule covers words in code, never the owner's supplied art (owner, 2026-12-31)");

for (const rail of RAILS.filter((row) => row.id === "today" || row.id === "breakfast")) {
  for (const field of ["title", "short", "sub", "cta", "emptyWhy"]) {
    const value = rail[field];
    if (typeof value === "string") ok(!BEST.test(value), `rail ${rail.id} ${field} has no best (${value})`);
  }
}

for (const award of AWARDS) {
  ok(!BEST.test(award.name) && !BEST.test(award.title), `award ${award.id} visitor name has no best`);
}

for (const rail of TODAY_DISCOVERY_RAIL_DEFS) {
  ok(!BEST.test(rail.title) && !BEST.test(rail.deck), `today discovery ${rail.id} has no best`);
}

const breakfastRails = splitBreakfastRails([]);
ok(breakfastRails.every((rail) => !BEST.test(rail.title) && !BEST.test(rail.deck)), "breakfast rail headings have no best");

// Positive control: the probe finds a known best string.
ok(BEST.test("Today's Best Options"), "POSITIVE CONTROL: the best probe matches the old today title");

if (fails.length) {
  console.error("test-copy-best-shared-labels: FAIL");
  for (const fail of fails) console.error("  " + fail);
  process.exit(1);
}
console.log(`test-copy-best-shared-labels: OK (${pass} checks)`);
