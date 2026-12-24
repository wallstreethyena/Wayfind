#!/usr/bin/env node
// Landing pages read saved card summaries through cgetMany. That read used
// cache: "no-store", which opts /restaurants/[city] into dynamic rendering.
// This CALLS cgetMany against a fake PostgREST and asserts the default stays
// no-store while a landing fetchInit is cacheable.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cgetMany } from "../lib/serverCache.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

process.env.SUPABASE_URL = "https://sb.landing-summary.invalid";
process.env.SUPABASE_SERVICE_ROLE_KEY = "guard-service-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://sb.landing-summary.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "guard-anon-key";

const seen = [];
const prev = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  seen.push({
    url: String(input),
    cache: init.cache,
    revalidate: init.next && init.next.revalidate,
  });
  return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
};

try {
  seen.length = 0;
  const live = await cgetMany(["cardsum1|ChIJlandingSummaryGuard1"]);
  ok(live instanceof Map, "POSITIVE CONTROL: default cgetMany returns a map");
  ok(seen.length > 0, "POSITIVE CONTROL: the default cgetMany call issued a wf_places_cache lookup");
  ok(seen.every((row) => row.url.includes("wf_places_cache") && row.cache === "no-store" && row.revalidate == null),
    "CONTROL: API/default saved-summary reads stay no-store");

  seen.length = 0;
  const cached = await cgetMany(["cardsum1|ChIJlandingSummaryGuard2"], {
    fetchInit: { next: { revalidate: 3600 } },
  });
  ok(cached instanceof Map, "landing cgetMany still returns a map");
  ok(seen.length > 0, "POSITIVE CONTROL: the landing cgetMany call issued a wf_places_cache lookup");
  ok(seen.every((row) => row.revalidate === 3600 && row.cache !== "no-store"),
    "landing saved-summary reads use next.revalidate 3600 and never cache:no-store");

  const landing = readFileSync(path.join(ROOT, "lib/landingPage.js"), "utf8");
  const reader = readFileSync(path.join(ROOT, "lib/readPlaceCardCopy.js"), "utf8");
  ok(/readPlaceCardCopy\(ids,\s*\{\s*includeSavedSummary:\s*true,\s*fetchInit:\s*\{\s*next:\s*\{\s*revalidate:\s*3600\s*\}\s*\}\s*\}\)/.test(landing),
    "lib/landingPage.js asks readPlaceCardCopy for the landing data-cache window");
  ok(/cgetMany\(missing\.map[\s\S]*?fetchInit/.test(reader),
    "readPlaceCardCopy passes fetchInit through to cgetMany");
  ok(/readPlaceCardCopy\(/.test(landing), "POSITIVE CONTROL: landingPage still calls readPlaceCardCopy");
} finally {
  globalThis.fetch = prev;
}

if (fail.length) {
  console.error(`test-landing-summary-cache: FAIL — ${fail.length} failure(s), ${pass} passed`);
  for (const msg of fail) console.error("  ✗ " + msg);
  process.exit(1);
}
console.log(`test-landing-summary-cache: OK — ${pass} assertions (default no-store, landing revalidate, summary lookup still issued)`);
