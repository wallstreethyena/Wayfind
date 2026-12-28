#!/usr/bin/env node
// Landing pages look up the durable place-id allowlist on every render.
// That lookup used cache: "no-store", which opts /restaurants/[city] into
// dynamic rendering. This CALLS listIndexedIds against a fake PostgREST and
// asserts the default stays no-store while a landing fetchInit is cacheable.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

process.env.SUPABASE_URL = "https://sb.landing-place-index.invalid";
process.env.SUPABASE_SERVICE_ROLE_KEY = "guard-service-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://sb.landing-place-index.invalid";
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
  register("./lib/placeDataNodeHook.mjs", import.meta.url);
  const { listIndexedIds } = await import("../lib/placeIndex.js");

  seen.length = 0;
  const live = await listIndexedIds(500);
  ok(Array.isArray(live) && live.length > 0, "POSITIVE CONTROL: listIndexedIds still returns Atlas/guide ids with empty Supabase rows");
  ok(seen.length > 0, "POSITIVE CONTROL: the default listIndexedIds call issued Supabase reads");
  ok(seen.every((row) => row.cache === "no-store" && row.revalidate == null),
    "CONTROL: sitemap/default listIndexedIds reads stay no-store");

  seen.length = 0;
  const cached = await listIndexedIds(500, { fetchInit: { next: { revalidate: 86400 } } });
  ok(Array.isArray(cached) && cached.length === live.length, "cached listIndexedIds returns the same allowlist size as the live read");
  ok(seen.length > 0, "POSITIVE CONTROL: the landing listIndexedIds call issued Supabase reads");
  ok(seen.every((row) => row.revalidate === 86400 && row.cache !== "no-store"),
    "landing listIndexedIds reads use next.revalidate 86400 and never cache:no-store");

  const landing = readFileSync(path.join(ROOT, "lib/landingPage.js"), "utf8");
  ok(/listIndexedIds\(500,\s*\{\s*fetchInit:\s*\{\s*next:\s*\{\s*revalidate:\s*86400\s*\}\s*\}\s*\}\)/.test(landing),
    "lib/landingPage.js asks listIndexedIds for the landing data-cache window");
  ok(/listIndexedIds\(/.test(landing), "POSITIVE CONTROL: landingPage still calls listIndexedIds");
} finally {
  globalThis.fetch = prev;
}

if (fail.length) {
  console.error(`test-landing-place-index-cache: FAIL — ${fail.length} failure(s), ${pass} passed`);
  for (const msg of fail) console.error("  ✗ " + msg);
  process.exit(1);
}
console.log(`test-landing-place-index-cache: OK — ${pass} assertions (default no-store, landing revalidate, allowlist still populated)`);
