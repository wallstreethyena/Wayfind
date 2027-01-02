#!/usr/bin/env node
/**
 * test-event-page-catalog — an event page never downloads the whole event
 * catalog from the database on its own (incident 2026-12-19, Vercel "Function
 * Duration increased 66x").
 *
 * Each event page render used to read every curated event (about 1.6 MB) from
 * the database, uncached. A crawler walking every event page turned that into
 * hundreds of whole-catalog downloads in minutes, the database API stalled and
 * uncached event pages answered 500. The pages now read the shared hourly entry
 * (lib/eventPageCatalog.js). See that file for the measurements.
 *
 * Locks:
 *   1. by CALLING the real loaders with a recording fetch: when the page hands
 *      in its rows and its reader (what both event templates do), neither
 *      loadEndedEventStillOn nor loadEventNearbyPicks asks the database for
 *      wf_events; positive control: with the defaults the same recorder DOES
 *      see wf_events requests, so the check can fail;
 *   2. code only: every loadEventNearbyPicks / loadEndedEventStillOn call in
 *      both event templates passes EVENT_PAGE_NEARBY_DEPS, and the Florida
 *      template's only direct fetchCuratedEvents() call is generateStaticParams
 *      (a skipped read during the build);
 *   3. the shared key equals the events hub's key, so one entry serves both.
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
  const url = typeof input === "string" ? input : (input && input.url) || String(input);
  calls.push(url);
  return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": "0-0/0" } });
};
const eventReads = () => calls.filter((u) => /\/rest\/v1\/wf_events\b/.test(u)).length;

const { loadEventNearbyPicks, loadEndedEventStillOn, readEventNearbyListings } = await import(REPO + "lib/eventNearbyPicks.js");
const at = { lat: 27.9476, lng: -82.4616 };

// 1. What the page does: its own rows and its own reader. The stand-in reader
// plays the shared hourly entry and counts how often it is asked.
let sharedReads = 0;
const shared = async () => { sharedReads++; return []; };
const deps = { browse: (today) => readEventNearbyListings(today, { fetchRows: shared }) };
await loadEndedEventStillOn({ id: "catalog-check-ended", city: "Tampa" }, at, "2026-12-19", { rows: [], ...deps });
ok(eventReads() === 0, "the ended / more-to-do loader makes no wf_events request when the page hands in rows and its reader (saw " + eventReads() + ")");
ok(sharedReads === 1, "…and it read the listings through the page's reader (" + sharedReads + " call)");

// Positive control, on a different day so the loader's own 10 minute memo
// cannot answer: the defaults DO go to the database.
calls.length = 0;
await loadEndedEventStillOn({ id: "catalog-check-default", city: "Tampa" }, at, "2026-12-20");
// One request since the shared read keeps the rows it fetched (no second catalog download).
ok(eventReads() >= 1, "control: with the defaults the same recorder sees the catalog read from the database (wf_events requests: " + eventReads() + ")");

calls.length = 0; sharedReads = 0;
await loadEventNearbyPicks({ id: "catalog-check-live", start_date: "2026-12-22", end_date: "2026-12-22" }, at, "2026-12-21", deps);
ok(eventReads() === 0, "the nearby picks loader makes no wf_events request with the page's reader (saw " + eventReads() + ")");
ok(sharedReads === 1, "…and it read through the page's reader (" + sharedReads + " call)");

// 2. Code only (comments stripped).
const code = (p) => readFileSync(REPO + p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const florida = code("app/florida-events/[slug]/page.js");
const city = code("app/events/[city]/[slug]/page.js");
// A loader call ends at the first ")" that closes it; the calls here hold no
// nested call after the options, so "up to the next blank-or-ternary line" is
// read by balancing parentheses.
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
for (const [label, src, want] of [["/florida-events/[slug]", florida, 5], ["/events/[city]/[slug]", city, 3]]) {
  const found = [...callsOf(src, "loadEventNearbyPicks"), ...callsOf(src, "loadEndedEventStillOn"), ...callsOf(src, "loadEventTonightNearby")];
  ok(found.length === want, label + " has " + want + " nearby loader call(s) (found " + found.length + "; a new one must pass EVENT_PAGE_NEARBY_DEPS and then update this count)");
  const bare = found.filter((c) => !/\bEVENT_PAGE_NEARBY_DEPS\b/.test(c));
  ok(bare.length === 0, label + ": every nearby loader call passes EVENT_PAGE_NEARBY_DEPS (" + bare.length + " do not)");
  ok(/import\s*\{[^}]*\bEVENT_PAGE_NEARBY_DEPS\b[^}]*\}\s*from\s*"[^"]*lib\/eventPageCatalog\.js"/.test(src), label + " imports EVENT_PAGE_NEARBY_DEPS from lib/eventPageCatalog.js");
}
const direct = callsOf(florida, "fetchCuratedEvents");
ok(direct.length === 1, "/florida-events/[slug] calls fetchCuratedEvents() directly once (found " + direct.length + ")");
ok(/export\s+async\s+function\s+generateStaticParams\s*\(\)\s*\{\s*const\s+all\s*=\s*await\s+fetchCuratedEvents\(\)/.test(florida), "…and that one call is generateStaticParams (skipped during the build)");
ok(callsOf(florida, "readEventPageCatalog").length === 0 && callsOf(florida, "eventPageCatalogRows").length === 5, "the five catalog reads on the Florida event page use the shared reader with serve-time cruise filtering");
ok(callsOf(city, "fetchCuratedEvents").length === 0, "/events/[city]/[slug] never calls fetchCuratedEvents() directly");

// 3. One shared entry.
const lib = code("lib/eventPageCatalog.js");
ok(/function eventPageCatalogRows\(\)\s*\{\s*try\s*\{\s*const rows = await readEventPageCatalog\(\)/.test(lib), "eventPageCatalogRows filters the same hourly entry without a direct catalog fetch");
const key = (lib.match(/export\s+const\s+EVENT_PAGE_CATALOG_KEY\s*=\s*"([^"]+)"/) || [])[1];
const hubKey = (code("app/florida-events/page.js").match(/cachedCuratedEventList\(\s*"[^"]*"\s*,\s*\[\s*"([^"]+)"\s*\]\s*\)/) || [])[1];
ok(!!key && key === hubKey, "the event page catalog key equals the events hub key (" + key + " vs " + hubKey + ")");
ok(/readEventPageCatalog\s*=\s*shareReads\(\s*cachedCuratedEventList\(\s*"[^"]*"\s*,\s*\[\s*EVENT_PAGE_CATALOG_KEY\s*\]\s*\)/.test(lib), "readEventPageCatalog is the packed hourly cached list under that key");

if (fail.length) {
  console.error("test-event-page-catalog: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-page-catalog: OK (" + pass + " checks; 2 event templates, 8 loader calls, 0 wf_events requests with the page's reader)");
