#!/usr/bin/env node
/**
 * test-event-page-catalog: no static page downloads the whole event catalog
 * from the database on its own, and cached pages never make a read Next refuses
 * (incidents 2026-12-19 and 2026-12-26, Sentry WAYFIND-1R, 2A and 29).
 *
 *   1. CALLS the real nearby loaders with a recording fetch: with the reader both
 *      event templates pass, no wf_events request. Control: the defaults DO ask.
 *   2. CALLS shareReads: callers at the same moment share one read; a failure is
 *      never kept.
 *   3. CALLS christmasBrowseCached: twelve pages at once run one refresh; a failed
 *      refresh is dropped and the next call works.
 *   4. Wiring (comments stripped): event templates, the Christmas readers, the
 *      shared key, and the best-of pages' force-static line.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://catalogcheck.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "catalog-check-anon-key-not-real-0123456789";
for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];

const calls = [];
globalThis.fetch = async (input) => {
  calls.push(typeof input === "string" ? input : (input && input.url) || String(input));
  return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": "0-0/0" } });
};
const eventReads = () => calls.filter((u) => /\/rest\/v1\/wf_events\b/.test(u)).length;

// 1. The nearby loaders.
const { loadEventNearbyPicks, loadEndedEventStillOn, readEventNearbyListings } = await import(REPO + "lib/eventNearbyPicks.js");
const at = { lat: 27.9476, lng: -82.4616 };
let sharedReads = 0;
const deps = { browse: (today) => readEventNearbyListings(today, { fetchRows: async () => { sharedReads++; return []; } }) };
await loadEndedEventStillOn({ id: "catalog-check-ended", city: "Tampa" }, at, "2026-12-19", deps);
ok(eventReads() === 0, "the ended / more-to-do loader makes no wf_events request with the page's reader (saw " + eventReads() + ")");
ok(sharedReads === 1, "it read through the page's reader (" + sharedReads + ")");
calls.length = 0;
await loadEndedEventStillOn({ id: "catalog-check-default", city: "Tampa" }, at, "2026-12-20");
ok(eventReads() >= 1, "control: the defaults do ask the database (" + eventReads() + ")");
calls.length = 0; sharedReads = 0;
await loadEventNearbyPicks({ id: "catalog-check-live", start_date: "2026-12-22", end_date: "2026-12-22" }, at, "2026-12-21", deps);
ok(eventReads() === 0, "the nearby picks loader makes no wf_events request with the page's reader (saw " + eventReads() + ")");

// 2. shareReads.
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

// 3. The Christmas refresh.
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

// 4. Wiring.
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
const florida = code("app/florida-events/[slug]/page.js");
const city = code("app/events/[city]/[slug]/page.js");
for (const [label, src, least] of [["/florida-events/[slug]", florida, 4], ["/events/[city]/[slug]", city, 2]]) {
  const found = [...callsOf(src, "loadEventNearbyPicks"), ...callsOf(src, "loadEndedEventStillOn")];
  ok(found.length >= least, label + " still has its nearby loader calls (" + found.length + ")");
  const bare = found.filter((c) => !/\bEVENT_PAGE_NEARBY_DEPS\b/.test(c));
  ok(bare.length === 0, label + ": every nearby loader call passes EVENT_PAGE_NEARBY_DEPS (" + bare.length + " do not)");
}
ok(callsOf(florida, "fetchCuratedEvents").length === 1
  && /export\s+async\s+function\s+generateStaticParams\s*\(\)\s*\{\s*const\s+all\s*=\s*await\s+fetchCuratedEvents\(\)/.test(florida),
"/florida-events/[slug] calls fetchCuratedEvents() only in generateStaticParams (skipped in the build); everything else uses readEventPageCatalog()");
ok(callsOf(city, "fetchCuratedEvents").length === 0, "/events/[city]/[slug] never calls fetchCuratedEvents()");
for (const p of ["lib/christmasPageData.js", "lib/christmasTopicData.js", "lib/lightsIndexData.js", "lib/holidayReportData.js"]) {
  const src = code(p);
  ok(callsOf(src, "fetchCuratedEvents").length === 0 && /,\s*today,\s*readChristmasEventRows\)/.test(src), p + " passes the one shared reader readChristmasEventRows by reference");
}
const key = (code("lib/eventPageCatalog.js").match(/export\s+const\s+EVENT_PAGE_CATALOG_KEY\s*=\s*"([^"]+)"/) || [])[1];
const hubKey = (code("app/florida-events/page.js").match(/cachedCuratedEventList\(\s*"[^"]*"\s*,\s*\[\s*"([^"]+)"\s*\]\s*\)/) || [])[1];
ok(!!key && key === hubKey, "the event page catalog key equals the events hub key (" + key + " vs " + hubKey + ")");
const bestOf = code("app/best-of/[area]/page.js");
ok(/export\s+const\s+dynamic\s*=\s*"force-static"/.test(bestOf) && /export\s+const\s+revalidate\s*=\s*3600/.test(bestOf), "/best-of/[area] is force-static with an hourly refresh, so its live photo check cannot fail the refresh");

if (fail.length) {
  console.error("test-event-page-catalog: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-page-catalog: OK (" + pass + " checks)");
