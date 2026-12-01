#!/usr/bin/env node
// Card-surface billed photo budget for ua_class "other".
// Pure decisions plus the real /api/photo authorizer. No Google calls.
//
// Old: no separate budget. "other" drew the same monthly photos ceiling as
// every classified browser (950 free, or GOOGLE_PHOTOS_MONTH_CAP).
// New (card + photos grant only):
//   bucket hour 12 grants / 12 places, bucket Eastern day 30 / 30,
//   class hour 20, class Eastern day 60, class UTC month 180.
// Classified browsers and the detail surface stay on the shared ceiling.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { uaClass, bucketHash } from "../lib/photoPurchaseLog.js";
import { ledgerOutcomeClass } from "../lib/photoOutcomes.js";
import { creditedRequest } from "../lib/apiGuard.js";
import {
  UNCLASSIFIED_CARD_PHOTO_BUDGET_REASON,
  UNCLASSIFIED_CARD_PHOTO_LIMITS as LIM,
  decideUnclassifiedCardPhotoBudget,
  unclassifiedCardPhotoGrant,
  resetUnclassifiedCardPhotoBudgetState,
} from "../lib/unclassifiedCardPhotoBudget.js";

const NOW = Date.parse("2026-12-01T09:30:00.000Z"); // 4:30 AM ET, inside the Dec 1 crawl hour
const PROD = {
  VERCEL_ENV: "production",
  SUPABASE_URL: "https://unclassified-card-budget.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-not-a-real-key",
};
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:128.0) Gecko/20100101 Firefox/128.0";
const EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0";
const CRIOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1";
const place = (n) => "ChIJbudget" + String(n).padStart(6, "0");
const hash = (ip, ua) => bucketHash({ ip, ua, now: NOW, env: PROD });

let assertions = 0;
const check = (value, message) => { assert.equal(value, true, message); assertions++; };
const eq = (actual, expected, message) => { assert.equal(actual, expected, message); assertions++; };

eq(LIM.perBucketPerHour, 12, "bucket hour grant cap");
eq(LIM.perBucketDistinctPlacesPerHour, 12, "bucket hour distinct-place cap");
eq(LIM.perBucketPerDay, 30, "bucket day grant cap");
eq(LIM.perBucketDistinctPlacesPerDay, 30, "bucket day distinct-place cap");
eq(LIM.classPerHour, 20, "class hour cap");
eq(LIM.classDistinctPlacesPerHour, 20, "class hour distinct-place cap");
eq(LIM.classPerDay, 60, "class day cap");
eq(LIM.classDistinctPlacesPerDay, 60, "class day distinct-place cap");
eq(LIM.classPerMonth, 180, "class month cap stays under the 950 free line");
eq(LIM.classDistinctPlacesPerMonth, 180, "class month distinct-place cap");
check(LIM.classPerMonth < 950, "monthly class budget cannot exhaust the free photos line by itself");

for (const [ua, want] of [[CHROME, "desktop-chrome"], [SAFARI, "desktop-safari"], [IOS, "ios-safari"], [ANDROID, "android-chrome"], [FIREFOX, "other"], [EDGE, "other"], [CRIOS, "other"], ["", "other"]]) {
  eq(uaClass(ua), want, `uaClass ${want}`);
}
eq(ledgerOutcomeClass(UNCLASSIFIED_CARD_PHOTO_BUDGET_REASON), "other-card-budget", "budget refusal is not recorded as a ledger failure");
eq(ledgerOutcomeClass("http"), "ledger-http", "an unread counter stays an operational http failure");

function rowsOf(n, { bucket, start = "2026-12-01T09:00:00.000Z", places = true } = {}) {
  const t0 = Date.parse(start);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ bucket_hash: bucket, place_id: places ? place(i) : place(1), ts: new Date(t0 + i * 1000).toISOString() });
  return out;
}

const bucketA = hash("198.51.100.10", FIREFOX);
{
  const open = decideUnclassifiedCardPhotoBudget({ rows: [], bucket: bucketA, placeId: place(1), now: NOW });
  eq(open.ok, true, "an empty hour allows the first unclassified card grant");
  const atHour = decideUnclassifiedCardPhotoBudget({ rows: rowsOf(LIM.perBucketPerHour, { bucket: bucketA }), bucket: bucketA, placeId: place(99), now: NOW });
  eq(atHour.ok, false, "the 13th distinct place in one bucket-hour is refused");
  eq(atHour.scope, "bucket-hour", "bucket hour grant cap is the scope");
  const repeat = decideUnclassifiedCardPhotoBudget({ rows: rowsOf(LIM.perBucketPerHour, { bucket: bucketA, places: false }), bucket: bucketA, placeId: place(1), now: NOW });
  eq(repeat.ok, false, "retrying one place still counts as grants and stops at the bucket hour cap");
  const under = decideUnclassifiedCardPhotoBudget({ rows: rowsOf(LIM.perBucketPerHour - 1, { bucket: bucketA }), bucket: bucketA, placeId: place(98), now: NOW });
  eq(under.ok, true, "one under the bucket hour cap is allowed");
}

{
  const dayRows = rowsOf(LIM.perBucketPerDay, { bucket: bucketA, start: "2026-12-01T06:00:00.000Z" });
  const day = decideUnclassifiedCardPhotoBudget({ rows: dayRows, bucket: bucketA, placeId: place(99), now: NOW });
  eq(day.ok, false, "bucket Eastern-day cap refuses");
  eq(day.scope, "bucket-day", "bucket Eastern-day cap is the scope");
  const priorDay = rowsOf(LIM.perBucketPerDay, { bucket: bucketA, start: "2026-11-30T15:00:00.000Z" });
  const freshDay = decideUnclassifiedCardPhotoBudget({ rows: priorDay, bucket: bucketA, placeId: place(1), now: NOW });
  eq(freshDay.ok, true, "the previous Eastern day does not consume today's bucket cap");
}

{
  const attack = [];
  for (let i = 0; i < 7; i++) {
    const bucket = hash("198.51.100." + (20 + i), FIREFOX);
    for (let p = 0; p < 30; p++) attack.push({ bucket_hash: bucket, place_id: place(i * 30 + p), ts: "2026-12-01T09:05:00.000Z" });
  }
  eq(attack.length, 210, "fixture builds the 7-bucket crawl shape");
  let allowed = 0;
  const seen = [];
  for (const row of attack) {
    const decision = decideUnclassifiedCardPhotoBudget({ rows: seen, bucket: row.bucket_hash, placeId: row.place_id, now: NOW });
    if (decision.ok) { allowed++; seen.push(row); }
  }
  eq(allowed, LIM.classPerHour, "seven buckets crawling 210 card places stop at the class hour cap, not 170");
  check(allowed < 170 && allowed < 161, "the Dec 1 hour (170 grants, 161 places) cannot repeat");
  const loose = [];
  let looseAllowed = 0;
  for (const row of attack) {
    const decision = decideUnclassifiedCardPhotoBudget({ rows: loose, bucket: row.bucket_hash, placeId: row.place_id, now: NOW, limits: { ...LIM, classPerHour: 1000, classDistinctPlacesPerHour: 1000 } });
    if (decision.ok) { looseAllowed++; loose.push(row); }
  }
  check(looseAllowed > LIM.classPerHour, "negative control: raising the class hour cap lets the crawl continue");
}

{
  const monthRows = rowsOf(LIM.classPerMonth, { bucket: bucketA, start: "2026-12-01T00:30:00.000Z" });
  const month = decideUnclassifiedCardPhotoBudget({ rows: monthRows, bucket: hash("198.51.100.40", EDGE), placeId: place(500), now: NOW });
  eq(month.ok, false, "180 unclassified card grants in the UTC month refuse the next one");
  eq(month.scope, "class-month", "the month cap is the scope");
  const previousMonth = rowsOf(LIM.classPerMonth, { bucket: bucketA, start: "2026-11-15T12:00:00.000Z" });
  const newMonth = decideUnclassifiedCardPhotoBudget({ rows: previousMonth, bucket: bucketA, placeId: place(1), now: NOW });
  eq(newMonth.ok, true, "the previous UTC month does not consume this month's class cap");
}

resetUnclassifiedCardPhotoBudgetState();
{
  let reads = 0;
  const denyRead = async () => { reads++; throw new Error("no read"); };
  for (const ua of [CHROME, SAFARI, IOS, ANDROID]) {
    const decision = await unclassifiedCardPhotoGrant({ ua, ip: "198.51.100.10", placeId: place(1), now: NOW, env: PROD, fetchImpl: denyRead });
    eq(decision.ok, true, `${uaClass(ua)} is allowed`);
    eq(decision.reason, "classified", `${uaClass(ua)} is not on the unclassified card budget`);
  }
  eq(reads, 0, "classified browsers do not read the purchase log");
  const preview = await unclassifiedCardPhotoGrant({ ua: FIREFOX, ip: "198.51.100.10", placeId: place(1), now: NOW, env: { ...PROD, VERCEL_ENV: "preview" }, fetchImpl: denyRead });
  eq(preview.ok, true, "preview allows the grant");
  eq(preview.reason, "not-enforced", "preview does not enforce");
  eq(reads, 0, "preview made no purchase-log read");
  const missingKey = await unclassifiedCardPhotoGrant({ ua: FIREFOX, ip: "198.51.100.10", placeId: place(1), now: NOW, env: { VERCEL_ENV: "production" }, fetchImpl: denyRead });
  eq(missingKey.ok, false, "production without a service key refuses");
  eq(missingKey.reason, "unconfigured", "production without a service key fails closed before a read");
  eq(reads, 0, "missing key made no purchase-log read");
  const unread = await unclassifiedCardPhotoGrant({ ua: FIREFOX, ip: "198.51.100.10", placeId: place(1), now: NOW, env: PROD, fetchImpl: denyRead });
  eq(unread.ok, false, "a failed purchase-log read refuses");
  eq(unread.reason, "http", "a failed purchase-log read is an operational http refusal");
  eq(reads, 1, "the failed read was attempted once");
}

resetUnclassifiedCardPhotoBudgetState();
{
  const saved = [];
  let lastUrl = "";
  const fetchImpl = async (url) => {
    lastUrl = String(url);
    return { ok: true, json: async () => saved.slice() };
  };
  let allowed = 0;
  for (let i = 0; i < LIM.perBucketPerHour + 5; i++) {
    const decision = await unclassifiedCardPhotoGrant({ ua: CRIOS, ip: "198.51.100.77", placeId: place(i), now: NOW, env: PROD, fetchImpl });
    if (decision.ok) {
      allowed++;
      saved.push({ bucket_hash: hash("198.51.100.77", CRIOS), place_id: place(i), ts: new Date(NOW).toISOString() });
    } else {
      eq(decision.reason, UNCLASSIFIED_CARD_PHOTO_BUDGET_REASON, "iOS Chrome (ua_class other) stops on the budget reason");
    }
  }
  eq(allowed, LIM.perBucketPerHour, "iOS Chrome shares the unclassified bucket hour cap");
  check(lastUrl.includes("ledger_reason=in.(granted,granted-backfill)"), "the read counts only granted card takes");
  check(lastUrl.includes("ua_class=eq.other"), "the read is limited to ua_class other");
  check(lastUrl.includes("surface=eq.card"), "the read is limited to the card surface");
  const chrome = await unclassifiedCardPhotoGrant({ ua: CHROME, ip: "198.51.100.77", placeId: place(1), now: NOW, env: PROD, fetchImpl });
  eq(chrome.ok, true, "desktop Chrome on the same IP is still allowed after the unclassified cap");
}

// Real route: classified card grants and detail grants keep spending; unclassified card grants stop.
{
  resetUnclassifiedCardPhotoBudgetState();
  const purchaseRows = [];
  let ledgerTakes = 0;
  let budgetCalls = 0;
  const savedFetch = globalThis.fetch;
  process.env.VERCEL_ENV = "production";
  process.env.SUPABASE_URL = PROD.SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = PROD.SUPABASE_SERVICE_ROLE_KEY;
  process.env.WAYFIND_GATE = "free";
  process.env.GOOGLE_MAPS_SERVER_KEY = "fixture-not-a-real-key";
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes("/rest/v1/wf_photo_purchase") && (!init.method || init.method === "GET")) {
      const rows = purchaseRows.filter((row) => (u.includes("ua_class=eq.other") ? row.ua_class === "other" : true) && (u.includes("surface=eq.card") ? row.surface === "card" : true));
      return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected network call " + u);
  };
  const harness = {
    free: null,
    stored: false,
    ledgerOutcomeClass,
    creditedRequest,
    uaClass,
    bucketHash,
    unclassifiedCardPhotoGrant: async (input) => { budgetCalls++; return unclassifiedCardPhotoGrant(input); },
    spendAllowPhotosDetailed: async () => { ledgerTakes++; return { ok: true, reason: "granted" }; },
    spendAllow: async () => { ledgerTakes++; return { ok: true, reason: "granted" }; },
    recordPhotoPurchase: async (fields) => {
      if (fields && (fields.ledgerReason === "granted" || fields.ledgerReason === "granted-backfill")) {
        purchaseRows.push({ place_id: fields.placeId, bucket_hash: fields.bucketHash, ua_class: fields.uaClass, surface: fields.surface, ts: new Date().toISOString() });
      }
    },
  };
  const prelude = `
    const NextResponse = { json:(body,init={})=>new Response(JSON.stringify(body),{status:init.status||200,headers:init.headers}), redirect:(url,init={})=>new Response(null,{status:init.status||302,headers:{...(init.headers||{}),location:String(url)}}) };
    const H = () => globalThis.__unclassifiedCardBudgetRoute;
    const gateShut = () => false;
    const spendAllow = (...a) => H().spendAllow(...a);
    const spendAllowPhotos = async () => true;
    const spendAllowPhotosDetailed = (...a) => H().spendAllowPhotosDetailed(...a);
    const photosCeiling = () => 950;
    const refundToLedger = async () => true;
    const FALLBACK_PATH = "/wf-photo-fallback.svg";
    const PHOTO_REF_RX = /^places\\/[A-Za-z0-9_-]+\\/photos\\/[A-Za-z0-9_-]+$/;
    const placeIdFromRef = () => "";
    const resolvePlacePhoto = async (input) => {
      if (H().stored) return { type: "redirect", reason: "google-stored", location: "/api/photo/stored/fixture", credit: { name: "Saved", uri: "https://maps.google.com/x", authors: [{ displayName: "Saved" }] }, upstream: null, retried: false, refunded: 0 };
      if (!input.googleSurface) return { type: "miss", reason: "not-google-surface", location: null, cacheControl: "private, no-store", upstream: null, retried: false, refunded: 0 };
      if (input.probe) return { type: "miss", reason: "probe-no-spend", location: null, cacheControl: "private, no-store", upstream: null, retried: false, refunded: 0 };
      const grant = await input.authorizeSpend("photos");
      if (!grant || !grant.ok) return { type: "miss", reason: "spend-denied", ledgerReason: grant && grant.reason, location: null, cacheControl: "private, no-store", upstream: null, retried: false, refunded: 0 };
      return { type: "redirect", reason: "google", location: "https://lh3.googleusercontent.com/fixture", credit: { name: "Photographer", uri: "https://maps.google.com/p", authors: [{ displayName: "Photographer" }] }, upstream: "ok", retried: false, refunded: 0 };
    };
    const findFreePhoto = async () => H().free;
    const LICENSED_SOURCES = new Set(["wikimedia"]);
    const recordPhotoOutcome = async () => {};
    const recordPhotoDeniedCeiling = async () => {};
    const ledgerOutcomeClass = (...a) => H().ledgerOutcomeClass(...a);
    const recordPhotoPurchase = (...a) => H().recordPhotoPurchase(...a);
    const bucketHash = (...a) => H().bucketHash(...a);
    const idempotencyKey = () => "k";
    const uaClass = (...a) => H().uaClass(...a);
    const recordReaderPhotoMiss = async () => {};
    const isAutomatedPhotoReader = () => false;
    const creditedRequest = (...a) => H().creditedRequest(...a);
    const googlePhotoBackfillEligible = () => false;
    const takeGoogleBackfillPhotoGrant = async () => ({ ok: false });
    const refundGoogleBackfillPhotoGrant = async () => true;
    const unclassifiedCardPhotoGrant = (...a) => H().unclassifiedCardPhotoGrant(...a);
    const waitUntil = () => {};
  `;
  globalThis.__unclassifiedCardBudgetRoute = harness;
  try {
    const source = readFileSync(new URL("../app/api/photo/route.js", import.meta.url), "utf8");
    check(/unclassifiedCardPhotoGrant/.test(source), "route calls the unclassified card budget");
    check(!/takeVisitorToken|visitorBucket|photoVisitorCap/.test(source), "route does not restore the removed visitor cutoff module");
    const { GET } = await import("data:text/javascript," + encodeURIComponent(prelude + source.replace(/^import[^;]+;\n/gm, "")));
    const hit = async ({ ua, ip = "198.51.100.10", surface = "card", n = 1, id = place(1) }) => {
      const response = await GET(new Request(`https://www.gowayfind.com/api/photo?place=${id}&s=${surface}&fmt=json&w=640`, {
        headers: { "user-agent": ua, "x-forwarded-for": ip, "sec-fetch-site": "same-origin" },
      }));
      return { status: response.status, result: response.headers.get("x-wayfind-photo-result"), body: await response.json() };
    };
    const beforeChrome = ledgerTakes;
    for (let i = 0; i < 25; i++) {
      const response = await hit({ ua: CHROME, id: place(1000 + i) });
      eq(response.result, "google", "desktop Chrome card grant proceeds");
    }
    eq(ledgerTakes - beforeChrome, 25, "desktop Chrome can take more card grants than the unclassified hour cap");
    eq(budgetCalls, 0, "desktop Chrome does not consult the unclassified budget");

    const beforeFirefox = ledgerTakes;
    for (let i = 0; i < LIM.perBucketPerHour; i++) {
      const response = await hit({ ua: FIREFOX, ip: "203.0.113.10", id: place(i) });
      eq(response.result, "google", "Firefox card grant under the bucket cap proceeds");
    }
    eq(ledgerTakes - beforeFirefox, LIM.perBucketPerHour, "one unclassified bucket receives its hour of card grants");
    const blocked = await hit({ ua: FIREFOX, ip: "203.0.113.10", id: place(80) });
    eq(blocked.result, "spend-denied", "the next unclassified card place is refused");
    eq(blocked.body && blocked.body.src, null, "a refused unclassified card grant does not return a new Google image");
    eq(ledgerTakes - beforeFirefox, LIM.perBucketPerHour, "the refused card grant did not take a photos ledger token");

    let farm = 0;
    const farmBefore = ledgerTakes;
    for (let n = 0; n < 40; n++) {
      const response = await hit({ ua: EDGE, ip: "203.0.113." + (20 + (n % 6)), id: place(200 + n) });
      if (response.result === "google") farm++;
    }
    eq(farm, LIM.classPerHour - LIM.perBucketPerHour, "further unclassified buckets stop at the shared class hour cap");
    eq(ledgerTakes - farmBefore, farm, "class-cap refusals take no ledger token");

    const safariBefore = ledgerTakes;
    const safari = await hit({ ua: IOS, ip: "203.0.113.10", id: place(300) });
    eq(safari.result, "google", "iOS Safari on the same IP still receives a card grant");
    eq(ledgerTakes, safariBefore + 1, "iOS Safari card grant takes one ledger token");
    const detailBefore = ledgerTakes;
    for (let i = 0; i < 40; i++) {
      const response = await hit({ ua: FIREFOX, ip: "203.0.113.10", surface: "detail", id: place(400 + i) });
      eq(response.result, "google", "detail surface keeps the shared ceiling for ua_class other");
    }
    eq(ledgerTakes - detailBefore, 40, "detail grants are not stopped by the card budget");

    const storedBefore = ledgerTakes;
    const budgetBefore = budgetCalls;
    harness.stored = true;
    const stored = await hit({ ua: FIREFOX, ip: "203.0.113.99", id: place(900) });
    eq(stored.result, "google-stored", "a stored card photo still serves for ua_class other");
    eq(stored.body && stored.body.source, "google", "stored card photo keeps the google source");
    eq(stored.body && stored.body.credit && stored.body.credit.name, "Saved", "stored card photo keeps its credit");
    eq(ledgerTakes, storedBefore, "a stored card photo takes no ledger grant");
    eq(budgetCalls, budgetBefore, "a stored card photo does not consult the unclassified budget");
    harness.stored = false;
    harness.free = { url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Free.jpg", attributionText: "Jane", attributionUrl: "https://commons.wikimedia.org/wiki/File:Free.jpg", license: "CC BY", source: "wikimedia" };
    const freeBefore = ledgerTakes;
    const freeBudget = budgetCalls;
    const free = await hit({ ua: FIREFOX, ip: "203.0.113.99", id: place(901) });
    eq(free.result, "owned-free", "a free licensed card photo still serves for ua_class other");
    eq(free.body && free.body.src, harness.free.url, "the free card photo is the licensed image");
    eq(ledgerTakes, freeBefore, "a free card photo takes no ledger grant");
    eq(budgetCalls, freeBudget, "a free card photo does not consult the unclassified budget");
  } finally {
    globalThis.fetch = savedFetch;
    delete globalThis.__unclassifiedCardBudgetRoute;
    resetUnclassifiedCardPhotoBudgetState();
  }
}

console.log(`test-unclassified-card-photo-budget: OK (${assertions} assertions; card ua_class other capped, classified browsers and detail unchanged)`);
