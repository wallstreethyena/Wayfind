#!/usr/bin/env node
// Area reads of wf_inventory are remembered up to six hours and thrown away
// the moment the list version moves (Supabase egress fix, Dec 2026). Proves:
// repeats are served without Supabase; a version change, the TTL, an unknown
// version, errors, malformed bodies and non-production all go to Supabase;
// served copies cannot be changed by a caller; both real readers use it.
import { readFileSync } from "node:fs";
// The reader takes SUPABASE_SERVICE_ROLE_KEY from the environment when the
// caller passes none (#3394). Vercel's build has the real key set, so a test
// that depends on the ambient value passes locally and fails the production
// build (2026-12-09, deploys of #3405/#3406/#3407). Pin the environment; the
// service-key path is asserted explicitly in its own case below.
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
import { cachedInventoryRead, resetInventoryReadCache, inventoryReadCacheEnabled, inventoryReadStats, INVENTORY_READ_TTL_MS, INVENTORY_VERSION_CHECK_MS } from "../lib/inventoryAreaCache.js";

// Hermetic: the reader falls back to SUPABASE_SERVICE_ROLE_KEY from the environment.
// Production builds have that key set, so without this the "Bearer k" cases fail
// there and block every deploy (Dec 9). Cases that test the service key pass it in.
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

let assertions = 0, failed = 0;
const check = (ok, label) => { assertions++; if (!ok) { failed++; console.error("FAIL:", label); } };
const SB = { url: "https://db.example", key: "k" };
const AREA = `${SB.url}/rest/v1/wf_inventory?select=place_id,name&lat=gte.27.1&order=place_id.asc`;
const init = (range = "0-999") => ({ headers: { apikey: "k", Range: range, "Range-Unit": "items" }, cache: "no-store" });

function world() {
  let now = 1_000_000, version = 7, versionOk = true, areaCalls = 0, versionCalls = 0, areaBody = '[{"place_id":"a","name":"A"}]', areaStatus = 206;
  const fetch = async (url, i) => {
    if (url.endsWith("/rpc/wf_inventory_list_version")) {
      versionCalls++;
      check(i.method === "POST" && i.headers.Authorization === "Bearer k", "version read is an authorized RPC");
      check(i.cache !== "no-store" && i.next && i.next.revalidate === 60, "version read stays cacheable so a landing page is not forced dynamic");
      return versionOk ? new Response(String(version), { status: 200 }) : new Response("{}", { status: 404 });
    }
    areaCalls++;
    return new Response(areaBody, { status: areaStatus, headers: { "content-range": "0-0/1" } });
  };
  return {
    deps: { fetch, now: () => now, enabled: true },
    tick: (ms) => { now += ms; },
    set: (o) => { if ("version" in o) version = o.version; if ("versionOk" in o) versionOk = o.versionOk; if ("body" in o) areaBody = o.body; if ("status" in o) areaStatus = o.status; },
    calls: () => ({ areaCalls, versionCalls }),
  };
}
const read = (w, url = AREA, i = init()) => cachedInventoryRead(SB, url, i, 1000, w.deps);

// 0. With a service key (production), the version RPC authenticates with it,
//    whether the caller passes it or it comes from the environment.
{
  resetInventoryReadCache();
  const seen = [];
  const fetchSvc = async (url, i) => {
    if (url.endsWith("/rpc/wf_inventory_list_version")) { seen.push(i.headers.Authorization); return new Response("7", { status: 200 }); }
    return new Response("[]", { status: 200 });
  };
  await cachedInventoryRead(SB, AREA, init(), 1000, { fetch: fetchSvc, now: () => 1, enabled: true, serviceKey: "svc" });
  check(seen[0] === "Bearer svc", "a passed service key authorizes the version RPC");
  resetInventoryReadCache();
  process.env.SUPABASE_SERVICE_ROLE_KEY = "envsvc";
  await cachedInventoryRead(SB, AREA, init(), 1000, { fetch: fetchSvc, now: () => 1, enabled: true });
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  check(seen[1] === "Bearer envsvc", "the environment's service key authorizes the version RPC");
}

// 1. Repeats are served from memory with the same status, range and body
resetInventoryReadCache();
let w = world();
const r1 = await read(w); const b1 = await r1.json();
const r2 = await read(w); const b2 = await r2.json();
check(w.calls().areaCalls === 1, "second identical area read does not reach Supabase");
check(r2.status === 206 && r2.headers.get("content-range") === "0-0/1", "remembered answer keeps status and content-range");
check(JSON.stringify(b1) === JSON.stringify(b2) && b2[0].place_id === "a", "remembered answer has the same rows");
b2[0].name = "MUTATED";
check((await (await read(w)).json())[0].name === "A", "a caller changing its rows cannot change the next caller's rows");
check(w.calls().versionCalls === 1, "version is read at most once a minute");

// 2. Different page, box or headers are different entries
await read(w, AREA, init("1000-1999"));
await read(w, AREA.replace("27.1", "27.2"));
check(w.calls().areaCalls === 3, "a different page or box is never served from another's entry");

// 3. Version change empties the cache at the next check
w.set({ version: 8 }); w.tick(INVENTORY_VERSION_CHECK_MS - 1); await read(w);
check(w.calls().areaCalls === 3, "inside the minute the remembered answer still serves");
w.tick(2); await read(w);
check(w.calls().areaCalls === 4 && inventoryReadStats.flushes === 1, "a new list version throws remembered lists away");

// 4. Six hour ceiling even without a version change
w.tick(INVENTORY_READ_TTL_MS - 1000); await read(w);
check(w.calls().areaCalls === 4, "inside six hours the answer is remembered");
w.tick(2000); await read(w);
check(w.calls().areaCalls === 5, "after six hours Supabase is asked again");

// 5. Unknown version never serves remembered data (fail safe, pre-migration)
resetInventoryReadCache(); w = world(); w.set({ versionOk: false });
await read(w); await read(w);
check(w.calls().areaCalls === 2, "unknown version: every read goes to Supabase");

// 6. Errors and malformed bodies are never remembered
resetInventoryReadCache(); w = world(); w.set({ status: 503, body: "busy" });
const e1 = await read(w);
check(e1.status === 503 && (await e1.text()) === "busy", "an error goes back to the caller untouched");
w.set({ status: 200, body: '{"message":"oops"}' }); await read(w); await read(w);
w.set({ body: "[]" }); await read(w); await read(w);
check(w.calls().areaCalls === 4, "errors and non-array bodies are not kept; a good answer then is");

// 7. Only GET reads of wf_inventory, and only when enabled
resetInventoryReadCache(); w = world();
await cachedInventoryRead(SB, `${SB.url}/rest/v1/wf_events?select=x`, init(), 1000, w.deps);
await cachedInventoryRead(SB, `${SB.url}/rest/v1/wf_events?select=x`, init(), 1000, w.deps);
await cachedInventoryRead(SB, AREA, { ...init(), method: "PATCH" }, 1000, w.deps);
await cachedInventoryRead(SB, AREA, { ...init(), method: "PATCH" }, 1000, w.deps);
check(w.calls().areaCalls === 4, "other tables and writes are never cached");
const off = world(); off.deps.enabled = false;
await read(off); await read(off);
check(off.calls().areaCalls === 2 && off.calls().versionCalls === 0, "disabled: plain pass-through");
check(inventoryReadCacheEnabled({ VERCEL_ENV: "production" }) === true, "on for Vercel production requests");
check(inventoryReadCacheEnabled({ VERCEL_ENV: "production", CI: "1" }) === false, "off during builds and CI");
check(inventoryReadCacheEnabled({ VERCEL_ENV: "preview" }) === false && inventoryReadCacheEnabled({}) === false, "off in previews and locally");
check(inventoryReadCacheEnabled({ VERCEL_ENV: "production", WAYFIND_INVENTORY_READ_CACHE: "off" }) === false, "kill switch works");

// 8. Both real area readers go through it (call sites, not comments)
const owned = readFileSync(new URL("../lib/ownedPool.js", import.meta.url), "utf8");
const batch = readFileSync(new URL("../lib/inventoryBoxBatch.js", import.meta.url), "utf8");
check(/const doFetch = opts\.fetchImpl \|\| \(\(u, i, ms\) => cachedInventoryRead\(env, u, i, ms\)\);/.test(owned), "readOwnedCategory reads through the cache");
check(/const request = \(\) => cachedInventoryRead\(s, url, \{/.test(batch), "fetchUnionBox reads through the cache");
const sql = readFileSync(new URL("../supabase/migrations/20261204000000_wf_inventory_list_version.sql", import.meta.url), "utf8");
check(/after insert or delete on public\.wf_inventory/.test(sql) && /old\.excluded is distinct from new\.excluded/.test(sql) && /old\.status is distinct from new\.status/.test(sql), "adds, deletes, closures and exclusions move the version");
check(!/old\.signals/.test(sql), "rating refreshes do not move the version");

// 9. Version is read with the service key even when the caller reads areas
//    with the public key (Dec 9 production: 1,209 version reads refused 401)
resetInventoryReadCache();
{
  const seen = [];
  const fetch = async (url, i) => {
    seen.push({ url, auth: i.headers.Authorization });
    if (url.endsWith("/rpc/wf_inventory_list_version")) return i.headers.Authorization === "Bearer svc" ? new Response("3", { status: 200 }) : new Response("{}", { status: 401 });
    return new Response("[]", { status: 200 });
  };
  const deps = { fetch, now: () => 5, enabled: true, serviceKey: "svc" };
  await cachedInventoryRead({ url: SB.url, key: "anon" }, AREA, init(), 1000, deps);
  await cachedInventoryRead({ url: SB.url, key: "anon" }, AREA, init(), 1000, deps);
  check(seen.filter(s => s.url.includes("/rpc/")).every(s => s.auth === "Bearer svc"), "version read uses the service key");
  check(seen.filter(s => !s.url.includes("/rpc/")).every(s => s.auth === undefined || s.auth === "Bearer k"), "area read keeps the caller's own headers");
  check(seen.filter(s => !s.url.includes("/rpc/")).length === 1, "with the service key the second public-key read is remembered");
}

// 10. Identical reads arriving together share one Supabase request
resetInventoryReadCache();
{
  let areaCalls = 0, release;
  const gate = new Promise(r => { release = r; });
  const fetch = async (url) => {
    if (url.endsWith("/rpc/wf_inventory_list_version")) return new Response("4", { status: 200 });
    areaCalls++; await gate; return new Response('[{"place_id":"z"}]', { status: 200 });
  };
  const deps = { fetch, now: () => 9, enabled: true };
  const all = Promise.all([1, 2, 3, 4].map(() => cachedInventoryRead(SB, AREA, init(), 1000, deps)));
  await new Promise(r => setTimeout(r, 5)); release();
  const out = await Promise.all((await all).map(r => r.json()));
  check(areaCalls === 1, "four simultaneous identical reads make one Supabase request");
  check(out.every(rows => rows[0].place_id === "z"), "every simultaneous caller gets the rows");
}
resetInventoryReadCache();
{
  let areaCalls = 0, release;
  const gate = new Promise(r => { release = r; });
  const fetch = async (url) => {
    if (url.endsWith("/rpc/wf_inventory_list_version")) return new Response("4", { status: 200 });
    areaCalls++; if (areaCalls === 1) { await gate; return new Response("busy", { status: 503 }); }
    return new Response("[]", { status: 200 });
  };
  const deps = { fetch, now: () => 9, enabled: true };
  const all = Promise.all([1, 2, 3].map(() => cachedInventoryRead(SB, AREA, init(), 1000, deps)));
  await new Promise(r => setTimeout(r, 5)); release();
  const res = await all;
  check(res[0].status === 503 && res.slice(1).every(r => r.status === 200), "when the shared read fails, waiters make their own request");
}

if (failed) { console.error(`test-inventory-area-cache: ${failed} of ${assertions} failed`); process.exit(1); }
console.log(`test-inventory-area-cache: OK (${assertions} assertions)`);
