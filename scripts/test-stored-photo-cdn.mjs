#!/usr/bin/env node
// Saved Google photos are cached on Vercel's CDN (Supabase egress fix, Dec 2026)
// and owner removal must delete that copy. Proves: success answers carry the
// one year CDN header and the place tag; misses never do; browsers stay
// "private, no-store"; the purge call targets the exact tag and fails loudly.
import { readFileSync } from "node:fs";
import { storedPhotoCacheTag, storedPhotoCdnHeaders, purgeStoredPhotoCdn, STORED_PHOTO_CDN_MAX_AGE } from "../lib/storedPhotoCdn.js";

let assertions = 0, failed = 0;
const check = (ok, label) => { assertions++; if (!ok) { failed++; console.error("FAIL:", label); } };
const ID = "ChIJ4YnZnsFYvKoRgBwQzH1Xpks";

// Headers
check(STORED_PHOTO_CDN_MAX_AGE === 31536000, "CDN keeps a copy for one year");
const h = storedPhotoCdnHeaders(ID);
check(h["Vercel-CDN-Cache-Control"] === "public, max-age=31536000", "CDN header is public for one year");
check(h["Vercel-Cache-Tag"] === `google-photo-${ID}` && !h["Vercel-Cache-Tag"].includes(","), "copy is tagged by exact place");
check(!("Cache-Control" in h), "CDN helper never touches the browser header");
let threw = false; try { storedPhotoCacheTag("bad,id"); } catch { threw = true; }
check(threw, "a malformed place id can never become a tag");

// Purge: exact tag, production, delete (not stale-while-revalidate)
let call = null;
const okFetch = async (url, init) => { call = { url, init }; return { ok: true, status: 200 }; };
const ok = await purgeStoredPhotoCdn(ID, { token: "t", fetch: okFetch });
check(ok.ok === true, "purge reports success");
check(call?.url.includes("/v1/edge-cache/dangerously-delete-by-tags") && call.url.includes("prj_Mwt0CfPmiqW7gBedVlvznVpgW8sp"), "purge deletes on the Wayfind project");
const body = JSON.parse(call?.init?.body || "{}");
check(body.tags?.length === 1 && body.tags[0] === `google-photo-${ID}` && body.target === "production", "purge names only this place's tag in production");
check(call?.init?.headers?.authorization === "Bearer t", "purge is authorized");

// Negative controls: every failure is reported, never swallowed as success
let calls = 0;
const noToken = await purgeStoredPhotoCdn(ID, { token: "", fetch: async () => { calls++; return { ok: true }; } });
check(noToken.ok === false && noToken.reason === "missing_vercel_token" && calls === 0, "missing token fails without calling Vercel");
const denied = await purgeStoredPhotoCdn(ID, { token: "t", fetch: async () => ({ ok: false, status: 403 }) });
check(denied.ok === false && denied.reason === "vercel_403", "Vercel refusal fails");
const down = await purgeStoredPhotoCdn(ID, { token: "t", fetch: async () => { throw new Error("net"); } });
check(down.ok === false && down.reason === "vercel_unreachable", "network failure fails");
check((await purgeStoredPhotoCdn("x", { token: "t", fetch: okFetch })).ok === false, "bad place id fails");

// Real route: a miss (invalid id, no Supabase call) is never CDN cached
const { GET } = await import("../app/api/photo/stored/[id]/route.js");
const miss = await GET(new Request(`https://www.gowayfind.com/api/photo/stored/x?v=abc`), { params: Promise.resolve({ id: "x" }) });
check(miss.status === 404, "unknown photo is 404");
check(miss.headers.get("cache-control") === "private, no-store", "miss stays uncached in browsers");
check(!miss.headers.get("vercel-cdn-cache-control") && !miss.headers.get("vercel-cache-tag"), "miss is never kept on the CDN");

// Wiring: success answer spreads the CDN headers, the 404 path does not,
// and the removal tool purges the CDN and exits non-zero when it cannot.
const route = readFileSync(new URL("../app/api/photo/stored/[id]/route.js", import.meta.url), "utf8");
const okLine = route.split("\n").find(l => l.includes("new Response(stored.body"));
const missLine = route.split("\n").find(l => l.includes("status: 404"));
check(!!okLine && okLine.includes("storedPhotoCdnHeaders(id)"), "success answer is CDN cached");
check(!!missLine && !missLine.includes("storedPhotoCdnHeaders"), "404 answer is not CDN cached");
check(/"Cache-Control": "private, no-store"/.test(route), "browser header unchanged");
const remover = readFileSync(new URL("./remove-google-photo.mjs", import.meta.url), "utf8");
check(remover.includes("purgeStoredPhotoCdn(placeId)") && /!removed \|\| !cdn\.ok/.test(remover), "owner removal purges the CDN and fails loudly if it cannot");

if (failed) { console.error(`test-stored-photo-cdn: ${failed} of ${assertions} failed`); process.exit(1); }
console.log(`test-stored-photo-cdn: OK (${assertions} assertions)`);
