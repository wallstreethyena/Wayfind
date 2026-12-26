#!/usr/bin/env node
/**
 * test-static-page-refresh: cached pages can always refresh themselves
 * (incident 2026-12-26, Sentry WAYFIND-2A and WAYFIND-29). The event page half
 * of that incident is locked by scripts/test-event-page-catalog.mjs.
 *
 *   1. CALLS shareReads: callers at the same moment share one read; a failure is
 *      never kept.
 *   2. CALLS christmasBrowseCached: twelve pages at once run one refresh; a failed
 *      refresh is dropped and the next call works.
 *   3. Wiring (comments stripped): the Christmas pages and reports pass the one
 *      shared reader; /best-of/[area] is force-static; place details ask for real columns.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

globalThis.fetch = async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

// 1. shareReads.
const { shareReads } = await import(REPO + "lib/shareReads.js");
let reads = 0, clock = 0, broken = false;
const read = shareReads(async () => { reads++; await new Promise((r) => setTimeout(r, 5)); if (broken) throw new Error("down"); return reads; }, { ttlMs: 100, now: () => clock });
const many = await Promise.all(Array.from({ length: 30 }, () => read()));
ok(reads === 1 && many.every((v) => v === 1), "30 callers at once share one read (" + reads + ")");
clock = 99; await read(); ok(reads === 1, "a copy inside its minute is reused");
clock = 101; await read(); ok(reads === 2, "an old copy is read again");
clock = 300; broken = true;
const down = await Promise.allSettled([read(), read()]);
ok(reads === 3 && down.every((r) => r.status === "rejected"), "a failure reaches everyone waiting");
broken = false; ok((await read()) === 4, "a failure is never kept");

// 2. The Christmas refresh.
const { christmasBrowseCached, parseChristmasBrowseQuery } = await import(REPO + "lib/christmasBrowse.js");
const q = parseChristmasBrowseQuery({});
let rowReads = 0, placeReads = 0, placesDown = true;
const rows = async () => { rowReads++; await new Promise((r) => setTimeout(r, 5)); return []; };
const opts = { fetchPlaces: async () => { placeReads++; if (placesDown) throw new Error("places down"); return []; }, fetchTours: async () => [] };
const bad = await Promise.allSettled(Array.from({ length: 12 }, () => christmasBrowseCached(q, "2026-12-26", rows, opts)));
ok(bad.every((r) => r.status === "rejected") && rowReads === 1, "12 pages share one failed refresh and all keep their last good copy (" + rowReads + " read)");
placesDown = false; rowReads = 0; placeReads = 0;
const good = await Promise.all(Array.from({ length: 12 }, () => christmasBrowseCached(q, "2026-12-26", rows, opts)));
ok(rowReads === 1 && placeReads === 1 && good.every((g) => g.listings === good[0].listings), "12 pages at once run one refresh (" + rowReads + " event read, " + placeReads + " place read)");

// 3. Wiring.
const code = (p) => readFileSync(REPO + p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
function callsOf(src, name) {
  const out = [];
  const re = new RegExp("\\b" + name + "\\(", "g");
  for (let m; (m = re.exec(src));) {
    let depth = 1, i = m.index + m[0].length;
    while (i < src.length && depth > 0) { const ch = src[i++]; if (ch === "(") depth++; else if (ch === ")") depth--; }
    out.push(src.slice(m.index, i));
  }
  return out;
}
for (const p of ["lib/christmasPageData.js", "lib/christmasTopicData.js", "lib/lightsIndexData.js", "lib/holidayReportData.js"]) {
  const src = code(p);
  ok(callsOf(src, "fetchCuratedEvents").length === 0 && /,\s*today,\s*readChristmasEventRows\)/.test(src), p + " passes the one shared reader readChristmasEventRows by reference");
}
const { CHRISTMAS_ROWS_REVALIDATE_SECONDS } = await import(REPO + "lib/christmasEventRows.js");
ok(CHRISTMAS_ROWS_REVALIDATE_SECONDS <= 900, "a cancelled event leaves the Christmas pages within 15 minutes, not an hour (" + CHRISTMAS_ROWS_REVALIDATE_SECONDS + " s)");
const spine = code("lib/placeDetailSpine.js");
ok(/wf_editorial_servable\?verified=is\.true&[^`]*select=hook,why_here,local_tip&/.test(spine), "place details ask wf_editorial_servable for columns it has, verified rows only");
const bestOf = code("app/best-of/[area]/page.js");
ok(/export\s+const\s+dynamic\s*=\s*"force-static"/.test(bestOf) && /export\s+const\s+revalidate\s*=\s*3600/.test(bestOf), "/best-of/[area] is force-static with an hourly refresh, so its live photo check cannot fail the refresh");

if (fail.length) {
  console.error("test-static-page-refresh: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-static-page-refresh: OK (" + pass + " checks)");
