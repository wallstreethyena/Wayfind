// Capture hardening stays off unless WF_CAPTURE_HARDENING is exactly "1".
// Flag off keeps the current /api/recs answers. Flag on scrubs PII, caps
// device, IP, area, and Santa or holiday traffic, retries transient writes
// twice, and answers 204 when storage fails.
// positive control: a known place id is required to survive scrubbing, and the
// same probe is what shows an email, a phone, and a street address removed.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { mintRecId } from "../lib/outcomeLoopFlags.js";
import { resetRecommendationLogState, logRecommendation } from "../lib/recommendationLog.js";
import {
  captureHardeningOn,
  validateRecPayload,
  scrubPii,
  captureRateLimit,
  withBoundedRetry,
  retryDelayMs,
  idempotencyKey,
  idempotencyMaterial,
  degradedWrite,
  holidayCaptureMode,
  areaKeyFromContext,
  resetCaptureGuardState,
  CAPTURE_LIMITS,
  MAX_REC_BODY_BYTES,
  CAPTURE_HARDENING_FLAG,
} from "../lib/captureGuard.js";
import { captureServer, captureServerReliable } from "../lib/serverEvents.js";

let pass = 0;
const fail = (m) => { console.error("test-capture-hardening: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const realFetch = globalThis.fetch;

function flagSet(value) {
  if (value == null) delete process.env.WF_CAPTURE_HARDENING;
  else process.env.WF_CAPTURE_HARDENING = value;
}

function armDb() {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key-not-real-value";
}

function disarmDb() {
  delete process.env.SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
}

const { POST } = await import("../app/api/recs/route.js");

function post(body, ip) {
  return POST(new Request("https://www.gowayfind.com/api/recs", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

function event(over = {}) {
  return {
    rec_id: over.rec_id || mintRecId(),
    surface: over.surface || "search",
    distinct_id: Object.prototype.hasOwnProperty.call(over, "distinct_id") ? over.distinct_id : "ph_distinct_1",
    device_id: over.device_id || "d_device1",
    item_type: over.item_type || "place",
    item_id: over.item_id || "ChIJtestplace",
    rank: 1,
    context: over.context || { source: over.surface || "search" },
    ...(Object.prototype.hasOwnProperty.call(over, "bonus") ? { bonus: over.bonus } : {}),
  };
}

flagSet(null);
ok(captureHardeningOn() === false, "an unset flag is off");
ok(captureHardeningOn({ [CAPTURE_HARDENING_FLAG]: "1" }) === true, "the exact value 1 is on");
ok(captureHardeningOn({ [CAPTURE_HARDENING_FLAG]: "true" }) === false, "the word true does not turn the flag on");
ok(captureHardeningOn({ [CAPTURE_HARDENING_FLAG]: " 1 " }) === true, "surrounding spaces still mean on");

ok(holidayCaptureMode({ surface: "search", today: "2026-06-15" }) === false, "a June search is not holiday mode");
ok(holidayCaptureMode({ surface: "search", today: "2026-12-07" }) === true, "December is Santa season for every surface");
ok(holidayCaptureMode({ surface: "santa", today: "2026-06-15" }) === true, "a santa surface is holiday mode in summer");
ok(holidayCaptureMode({ surface: "search", context: { route: "santa_chat" }, today: "2026-06-15" }) === true, "santa chat context is holiday mode");
ok(areaKeyFromContext({ city: "Tampa" }) === "tampa", "area is the city, folded");
ok(areaKeyFromContext({ city: "123 Main Street" }) === "none", "a street address is not an area key");
ok(areaKeyFromContext(null) === "none", "a missing city uses the shared empty bucket");

const sample = event();
const strict = validateRecPayload({ events: [sample] });
ok(strict.ok === true && strict.body.events[0].item_id === "ChIJtestplace", "a normal batch passes validation");
const unknownTop = validateRecPayload({ events: [sample], extra: 1 });
ok(unknownTop.ok === false && unknownTop.error === "bad_body", "an unknown top level key is rejected");
const empty = validateRecPayload({ events: [] });
ok(empty.ok === false && empty.error === "no_rows", "an empty batch is rejected");
const tooMany = validateRecPayload({ events: Array.from({ length: 21 }, () => event()) });
ok(tooMany.ok === false && tooMany.error === "too_many", "a batch over 20 is rejected");
const tooBig = validateRecPayload({ events: [sample] }, { rawBytes: MAX_REC_BODY_BYTES + 1 });
ok(tooBig.ok === false && tooBig.error === "body_too_large", "validateRecPayload enforces the body cap");

const dirty = scrubPii({
  distinct_id: "ada@example.com",
  item_id: "ChIJtestplace",
  context: { city: "123 Main Street", source: "call me at 941-555-0100" },
});
ok(dirty.item_id === "ChIJtestplace", "a place id survives scrubbing");
const dirtyJson = JSON.stringify(dirty);
ok(!dirtyJson.includes("ada@example.com"), "an email is stripped from ids");
ok(!dirtyJson.includes("941-555-0100"), "a phone number is stripped from context");
ok(!dirtyJson.includes("Main Street"), "a street address is stripped from context");

function firstBlock(makeInput) {
  resetCaptureGuardState();
  const now = 1700000000000;
  let blockedAt = 0;
  for (let i = 1; i <= 40; i++) {
    const limited = captureRateLimit(makeInput(i), now + i);
    if (limited) { blockedAt = i; break; }
  }
  return blockedAt;
}

ok(firstBlock((i) => ({ ip: "198.51.100.10", deviceId: "d" + i, area: "area" + i, holiday: false })) === CAPTURE_LIMITS.ip + 1, "per IP cap blocks the next request");
ok(firstBlock((i) => ({ ip: "198.51.100." + i, deviceId: "same_device", area: "area" + i, holiday: false })) === CAPTURE_LIMITS.device + 1, "per device cap blocks the next request");
ok(firstBlock((i) => ({ ip: "198.51.100.20", deviceId: "d" + i, area: "tampa", holiday: false })) === CAPTURE_LIMITS.area + 1, "per area cap blocks the next request");
ok(firstBlock((i) => ({ ip: "198.51.100.30", deviceId: "d" + i, area: "area" + i, holiday: true })) === CAPTURE_LIMITS.holidayIp + 1, "Santa and holiday mode tightens the IP cap");
ok(firstBlock((i) => ({ ip: "198.51.100.40", deviceId: "d" + i, area: "tampa", holiday: true })) === CAPTURE_LIMITS.holidayArea + 1, "Santa and holiday mode tightens the area cap");

resetCaptureGuardState();
{
  const now = 1700000000000;
  let tampa = 0;
  for (let i = 1; i <= CAPTURE_LIMITS.area; i++) {
    if (!captureRateLimit({ ip: "198.51.100.50", deviceId: "d" + i, area: "tampa", holiday: false }, now + i)) tampa += 1;
  }
  const orlando = captureRateLimit({ ip: "198.51.100.50", deviceId: "d_orlando", area: "orlando", holiday: false }, now + 50);
  ok(tampa === CAPTURE_LIMITS.area && orlando === false, "a different area keeps its own cap");
}

let retries = 0;
const delays = [];
const retried = await withBoundedRetry(async () => {
  retries += 1;
  if (retries < 3) throw new Error("fetch failed");
  return "stored";
}, { random: () => 0, sleep: async (ms) => { delays.push(ms); } });
ok(retried === "stored" && retries === 3, "a transient error is tried, then retried twice");
ok(delays[0] === retryDelayMs(0, () => 0) && delays[1] === retryDelayMs(1, () => 0) && delays.length === 2, "retry delays are jittered from the attempt");

let permanentCalls = 0;
let permanent = false;
try {
  await withBoundedRetry(async () => {
    permanentCalls += 1;
    throw new Error("schema");
  }, { sleep: async () => { delays.push("should-not-wait"); } });
} catch (e) {
  permanent = e.message === "schema";
}
ok(permanent && permanentCalls === 1 && !delays.includes("should-not-wait"), "a permanent error is not retried");

let exhausted = 0;
let exhaustedMsg = "";
try {
  await withBoundedRetry(async () => {
    exhausted += 1;
    throw new Error("fetch failed");
  }, { random: () => 0, sleep: async () => {} });
} catch (e) {
  exhaustedMsg = e.message;
}
ok(exhausted === 3 && exhaustedMsg === "fetch failed", "transient failures stop after 2 retries");

const material = idempotencyMaterial({ rec_id: "rec_abc", item_type: "place", item_id: "ChIJtestplace", surface: "search" });
const expectHex = createHash("sha256").update(material, "utf8").digest("hex");
const key = idempotencyKey({ rec_id: "rec_abc", item_type: "place", item_id: "ChIJtestplace", surface: "search" });
ok(key === expectHex && /^[a-f0-9]{64}$/.test(key), "the key is the sha256 of rec id, item, and surface");
ok(key === idempotencyKey({ rec_id: "rec_abc", item_type: "place", item_id: "ChIJtestplace", surface: "search" }), "the same item produces the same key");
ok(key !== idempotencyKey({ rec_id: "rec_abc", item_type: "place", item_id: "ChIJtestplace", surface: "santa" }), "a different surface produces a different key");

const storedWrite = degradedWrite({ stored: 2 });
const storedBody = await storedWrite.json();
ok(storedWrite.status === 200 && storedBody.ok === true && storedBody.stored === 2, "a stored write answers 200");
const failedWrite = degradedWrite({ stored: 0, skipped: "storage" });
ok(failedWrite.status === 204 && (await failedWrite.text()) === "", "a storage failure answers 204 with an empty body");
const throwingWrite = degradedWrite({ get stored() { throw new Error("nope"); } });
ok(throwingWrite.status === 204, "degradedWrite does not throw when the result throws");

let posted = "";
let fetches = 0;
globalThis.fetch = async (url, init) => {
  fetches += 1;
  posted = init && init.body ? String(init.body) : "";
  return new Response(null, { status: 201 });
};

disarmDb();
flagSet(null);
resetRecommendationLogState();
const quietOff = await post({ events: [event()] }, "203.0.113.10");
ok(quietOff.status === 204 && fetches === 0, "flag off with no database is 204");
flagSet("1");
const quietOn = await post({ events: [event()] }, "203.0.113.11");
ok(quietOn.status === 204 && fetches === 0, "flag on with no database is still 204 and does not retry");

armDb();
flagSet(null);
resetRecommendationLogState();
fetches = 0;
const badOff = await post("not-json", "203.0.113.12");
ok(badOff.status === 400, "flag off still rejects invalid JSON");
const phoneId = mintRecId();
const phoneOff = await post({ events: [event({ rec_id: phoneId, distinct_id: "941-555-0100" })] }, "203.0.113.13");
const phoneOffBody = await phoneOff.json();
ok(phoneOff.status === 200 && phoneOffBody.stored === 1 && posted.includes("941-555-0100") && !posted.includes("idempotency_key"), "flag off stores the current row and does not add an idempotency key");
const extraOff = await post({ events: [event({ bonus: "note" })] }, "203.0.113.14");
ok(extraOff.status === 200 && !posted.includes("bonus"), "flag off ignores an unknown field and still stores");
const fat = { events: [event({ context: { source: "search", city: "a".repeat(9000) } })] };
const fatOff = await post(fat, "203.0.113.15");
ok(fatOff.status === 200, "flag off has no body cap, got " + fatOff.status);

let offOk = 0;
for (let i = 0; i < 11; i++) {
  const res = await post({ events: [event({ rec_id: mintRecId(), surface: "santa", context: { source: "santa", city: "Tampa" } })] }, "203.0.113.40");
  if (res.status === 200) offOk += 1;
}
ok(offOk === 11, "flag off still allows a burst the holiday area cap would stop, got " + offOk);

flagSet("true");
const wordOff = await post({ events: [event({ bonus: "note" })] }, "203.0.113.16");
ok(wordOff.status === 200, "only the exact value 1 turns hardening on");

flagSet("1");
resetRecommendationLogState();
fetches = 0;
const badOn = await post("not-json", "203.0.113.17");
ok(badOn.status === 400, "flag on still rejects invalid JSON");
const extraOn = await post({ events: [event({ bonus: "note" })] }, "203.0.113.18");
const extraOnBody = await extraOn.json();
ok(extraOn.status === 400 && extraOnBody.error === "bad_body", "flag on rejects an unknown field");
const phoneOn = await post({ events: [event({ rec_id: mintRecId(), distinct_id: "941-555-0100" })] }, "203.0.113.19");
const phoneOnBody = await phoneOn.json();
ok(phoneOn.status === 200 && phoneOnBody.stored === 1 && !posted.includes("941-555-0100") && posted.includes("idempotency_key"), "flag on strips the phone and sends an idempotency key");
const fatOn = await post(fat, "203.0.113.21");
const fatOnBody = await fatOn.json();
ok(fatOn.status === 400 && fatOnBody.error === "body_too_large", "flag on rejects an oversized body");

resetRecommendationLogState();
let areaOk = 0;
let areaBlocked = 0;
for (let i = 0; i < 5; i++) {
  const res = await post({
    events: [event({
      rec_id: mintRecId(),
      surface: "santa",
      device_id: "d_area_" + i,
      context: { source: "santa", city: "Tampa" },
    })],
  }, "203.0.113.70");
  if (res.status === 200) areaOk += 1;
  if (res.status === 429) areaBlocked += 1;
}
ok(areaOk === CAPTURE_LIMITS.holidayArea && areaBlocked === 1, "flag on Santa mode caps one area, allowed " + areaOk + " blocked " + areaBlocked);

const dbEnv = {
  WF_CAPTURE_HARDENING: "1",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key-not-real-value",
};
resetRecommendationLogState();
const idemRow = {
  rec_id: mintRecId(),
  surface: "search",
  distinct_id: "ph_distinct_1",
  device_id: "d_device1",
  item_type: "place",
  item_id: "ChIJtestplace",
  rank: 1,
  context: { source: "search" },
};
let directCalls = 0;
const firstWrite = await logRecommendation([idemRow], {
  env: dbEnv,
  random: () => 0,
  sleep: async () => {},
  fetch: async (url, init) => {
    directCalls += 1;
    posted = String(init.body);
    return new Response(null, { status: 201 });
  },
});
const again = await logRecommendation([idemRow], {
  env: dbEnv,
  sleep: async () => {},
  fetch: async () => { directCalls += 1; return new Response(null, { status: 201 }); },
});
const expectedKey = idempotencyKey({ rec_id: idemRow.rec_id, item_type: "place", item_id: "ChIJtestplace", surface: "search" });
ok(firstWrite.stored === 1 && posted.includes(expectedKey), "logRecommendation stamps the idempotency key");
ok(again.duplicate === true && again.stored === 1 && directCalls === 1, "the same rec, item, and surface is not written twice");

resetRecommendationLogState();
let conflictCalls = 0;
const conflict = await logRecommendation([{ ...idemRow, rec_id: mintRecId() }], {
  env: dbEnv,
  sleep: async () => {},
  fetch: async () => { conflictCalls += 1; return new Response("duplicate", { status: 409 }); },
});
ok(conflict.stored === 1 && conflict.duplicate === true && conflictCalls === 1, "a duplicate key is a stored row and is not retried");

resetRecommendationLogState();
let flakyCalls = 0;
const flaky = await logRecommendation([{ ...idemRow, rec_id: mintRecId() }], {
  env: dbEnv,
  random: () => 0,
  sleep: async () => {},
  fetch: async () => {
    flakyCalls += 1;
    if (flakyCalls < 3) return new Response("unavailable", { status: 503 });
    return new Response(null, { status: 201 });
  },
});
ok(flaky.stored === 1 && flakyCalls === 3, "logRecommendation retries a transient storage error twice");

flagSet(null);
resetRecommendationLogState();
let offDirect = "";
const offLog = await logRecommendation([idemRow], {
  env: { SUPABASE_URL: dbEnv.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: dbEnv.SUPABASE_SERVICE_ROLE_KEY },
  fetch: async (url, init) => { offDirect = String(init.body); return new Response(null, { status: 201 }); },
});
ok(offLog.stored === 1 && !offDirect.includes("idempotency_key"), "flag off logRecommendation does not change the insert");

flagSet("1");
resetRecommendationLogState();
fetches = 0;
globalThis.fetch = async () => { fetches += 1; throw new Error("fetch failed"); };
const down = await post({ events: [event()] }, "203.0.113.80");
ok(down.status === 204 && fetches === 3, "a storage failure on the route is 204 after 2 retries, fetches " + fetches);

const routeSrc = readFileSync(new URL("../app/api/recs/route.js", import.meta.url), "utf8");
const currentSrc = routeSrc.slice(routeSrc.indexOf("async function postCurrent"), routeSrc.indexOf("async function postHardened"));
const hardenedSrc = routeSrc.slice(routeSrc.indexOf("async function postHardened"), routeSrc.indexOf("export async function POST"));
ok(currentSrc.includes("insertRecommendations") && currentSrc.includes("rateLimited") && !currentSrc.includes("logRecommendation"), "the flag off handler still uses the original writer");
ok(hardenedSrc.includes("logRecommendation") && hardenedSrc.includes("validateRecPayload") && hardenedSrc.includes("captureRateLimit") && hardenedSrc.includes("degradedWrite"), "the flag on handler uses the hardened path");
ok(/if \(captureHardeningOn\(\)\) return postHardened\(req\)/.test(routeSrc), "hardening runs only when the flag is on");

const eventsSrc = readFileSync(new URL("../lib/serverEvents.js", import.meta.url), "utf8");
const captureStart = eventsSrc.indexOf("export async function captureServer(");
const captureEnd = eventsSrc.indexOf("function recordMetaCapiResult(");
const captureFn = eventsSrc.slice(captureStart, captureEnd);
ok(captureStart >= 0 && captureEnd > captureStart && /serverEmitRefusal\(\{ headers \}\)/.test(captureFn), "positive control: captureServer still refuses with the shared predicate");
ok(!captureFn.includes("withBoundedRetry") && !captureFn.includes("WF_CAPTURE_HARDENING"), "captureServer itself is unchanged");
ok(typeof captureServer === "function" && typeof captureServerReliable === "function" && captureServer !== captureServerReliable, "captureServerReliable is a separate export");

const guardSrc = readFileSync(new URL("../lib/captureGuard.js", import.meta.url), "utf8");
ok(guardSrc.includes(CAPTURE_HARDENING_FLAG) && !guardSrc.includes("NEXT_PUBLIC_" + CAPTURE_HARDENING_FLAG), "the hardening flag is not a public env var");

try {
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_capture_hardening_not_real";
  process.env.WF_SUPPRESS_ANALYTICS = "1";
  let leaked = 0;
  globalThis.fetch = async () => { leaked += 1; return new Response("ok", { status: 200 }); };
  const blocked = await captureServerReliable("outcome_loop_probe", {
    distinctId: "ph_test_person",
    sleep: async () => { leaked += 10; },
  });
  ok(blocked === false && leaked === 0, "suppression blocks captureServerReliable before any retry");

  process.env.WF_SUPPRESS_ANALYTICS = "";
  let posts = 0;
  globalThis.fetch = async () => {
    posts += 1;
    if (posts < 3) return new Response("no", { status: 503 });
    return new Response("ok", { status: 200 });
  };
  const reliableDelays = [];
  const accepted = await captureServerReliable("outcome_loop_probe", {
    distinctId: "ph_test_person",
    properties: { surface: "search" },
    random: () => 0,
    sleep: async (ms) => { reliableDelays.push(ms); },
  });
  ok(accepted === true && posts === 3 && reliableDelays.length === 2, "captureServerReliable retries a failed post twice");

  posts = 0;
  globalThis.fetch = async () => { posts += 1; return new Response("no", { status: 503 }); };
  const once = await captureServer("outcome_loop_probe", { distinctId: "ph_test_person" });
  ok(once === false && posts === 1, "captureServer still makes one attempt");

  let slept = 0;
  const noId = await captureServerReliable("outcome_loop_probe", { sleep: async () => { slept += 1; } });
  ok(noId === false && slept === 0, "a missing distinct id does not retry");
} finally {
  globalThis.fetch = realFetch;
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
  delete process.env.WF_SUPPRESS_ANALYTICS;
}

const migRel = "supabase/migrations/20261207180000_wf_recommendations_idempotency.sql";
const mig = readFileSync(new URL("../" + migRel, import.meta.url), "utf8");
ok(/add column if not exists idempotency_key text/i.test(mig), "the migration adds idempotency_key");
ok(/create unique index if not exists wf_recommendations_idempotency_uidx/i.test(mig), "the key is unique when present");
ok(!/\bdrop\s+table\b/i.test(mig), "the migration does not drop a table");
const pending = JSON.parse(readFileSync(new URL("../scripts/migration-pending-apply.json", import.meta.url), "utf8"));
const entry = pending.find((row) => row.file === migRel);
const migHash = createHash("sha256").update(mig).digest("hex");
ok(entry && entry.sha256 === migHash && /NOT APPLIED/.test(entry.reason) && entry.decision_owner === "wallstreethyena", "the migration is declared pending and is not applied");

flagSet(null);
disarmDb();
resetRecommendationLogState();
globalThis.fetch = realFetch;

console.log("test-capture-hardening: OK — " + pass + " assertions");
