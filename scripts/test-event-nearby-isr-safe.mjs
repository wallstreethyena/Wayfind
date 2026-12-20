#!/usr/bin/env node
/**
 * test-event-nearby-isr-safe — "Things to book nearby" never turns an ISR
 * event page dynamic (incident 2026-12-11).
 *
 * /florida-events/[slug] is an ISR page (revalidate 3600). The first release of
 * lib/eventNearbyPicks.js read the partner deals through supabaseLive (fetch
 * cache "no-store") and the listings through christmasBrowseCached (a no-store
 * hospitality read). Next.js throws "Page changed from static to dynamic at
 * runtime" for a no-store fetch inside an ISR render, past every try/catch, so
 * every uncached event page answered 500 until production was rolled back.
 *
 * Locks, by CALLING the real default readers with a recording fetch:
 *   1. loadEventNearbyPicks with its defaults reads wf_events and wf_deals
 *      (positive control: the reads really ran) and NO request it makes carries
 *      cache "no-store";
 *   2. negative control: the same recorder does see "no-store" when
 *      readChristmasTicketDeals runs with its default live client, so the check
 *      can fail;
 *   3. lib/eventNearbyPicks.js (code only) never names supabaseLive,
 *      christmasBrowseCached or fetchChristmasHospitalityInventory.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// Fake but well formed project, so lib/supabase.js builds both clients; every
// request lands in the recorder below and never leaves the machine.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://isrcheck.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "isr-check-anon-key-not-real-0123456789";
for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];

const calls = [];
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : (input && input.url) || String(input);
  calls.push({ url, cache: init && init.cache, next: init && init.next });
  return new Response("[]", { status: 200, headers: { "content-type": "application/json", "content-range": "0-0/0" } });
};

const { loadEventNearbyPicks, loadEndedEventStillOn } = await import(REPO + "lib/eventNearbyPicks.js");
const { readChristmasTicketDeals } = await import(REPO + "lib/christmasTickets.js");

// 1. The defaults.
await loadEventNearbyPicks({ id: "isr-check", start_date: "2026-12-12", end_date: "2026-12-12" }, { lat: 27.9476, lng: -82.4616 }, "2026-12-11");
const events = calls.filter((c) => /\/rest\/v1\/wf_events\b/.test(c.url));
const deals = calls.filter((c) => /\/rest\/v1\/wf_deals\b/.test(c.url));
ok(events.length >= 1, "control: the default listings read runs (wf_events requests: " + events.length + ")");
ok(deals.length >= 1, "control: the default deals read runs (wf_deals requests: " + deals.length + ")");
const noStore = calls.filter((c) => c.cache === "no-store");
ok(noStore.length === 0, "no request from the event page reader is no-store (" + noStore.map((c) => c.url.split("?")[0]).join(", ") + ")");
ok(!calls.some((c) => /\/rest\/v1\/wf_inventory\b/.test(c.url)), "the hospitality places (never a pick) are not read");

// 1b. The ended page's "Still happening near you" read (owner rule
// 2026-12-16) with its defaults: the same ISR safe clients, and its own
// wf_events read when the page hands in no rows.
calls.length = 0;
await loadEndedEventStillOn({ id: "isr-check-ended", city: "Bonita Springs" }, { lat: 26.355, lng: -81.784 }, "2026-12-16");
ok(calls.some((c) => /\/rest\/v1\/wf_events\b/.test(c.url)), "control: the ended page read runs (wf_events)");
ok(!calls.some((c) => c.cache === "no-store"), "no request from the ended page reader is no-store");

// 2. Negative control: the live client is caught by the same recorder.
calls.length = 0;
await readChristmasTicketDeals({ attempts: 1 });
ok(calls.some((c) => /\/rest\/v1\/wf_deals\b/.test(c.url) && c.cache === "no-store"), "control: the live deals client IS seen as no-store, so check 1 can fail");

// 3. Code only.
const src = readFileSync(REPO + "lib/eventNearbyPicks.js", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
for (const name of ["supabaseLive", "christmasBrowseCached", "fetchChristmasHospitalityInventory"]) {
  ok(!new RegExp("\\b" + name + "\\b").test(src), "lib/eventNearbyPicks.js never uses " + name);
}

if (fail.length) {
  console.error("test-event-nearby-isr-safe: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-nearby-isr-safe: OK (" + pass + " checks; " + events.length + " wf_events and " + deals.length + " wf_deals requests, none no-store)");
