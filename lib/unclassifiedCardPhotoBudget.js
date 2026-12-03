// Card-surface billed photo budget for ua_class "other" (2026-12-01).
//
// OLD: no separate budget. An unclassified reader could take a billed card
// grant for every place until the shared monthly photos ceiling (950 free,
// or GOOGLE_PHOTOS_MONTH_CAP when the photo-only paid switch is on). The
// removed daily cutoff for every visitor stays removed. Classified browsers
// (ios-safari, android-chrome, desktop-chrome, desktop-safari) are unchanged,
// and the detail surface is unchanged.
//
// NEW, only when the paid photos grant is for surface "card" and uaClass is
// "other" (Firefox, Edge, iOS Chrome, empty or odd UAs, and the crawler
// class from the Dec 1 ledger reset). Stored, licensed, and free photos are
// chosen before this runs, so they still serve.
//
//   per bucket, rolling hour:            12 grants and 12 distinct places
//   per bucket, US Eastern site day:     30 grants and 30 distinct places
//   all "other" card grants, rolling hour: 20
//   all "other" card grants, Eastern day:  60
//   all "other" card grants, UTC month:    180
//
// 180 is below the 950 free monthly line, so this class cannot exhaust it.
// The 04:00–05:00 ET crawl (7 buckets, 161 places, 170 grants) stops at 20
// grants in that hour. Counts come from wf_photo_purchase rows already
// written for granted card takes, plus grants this process has reserved but
// not yet observed in that read. A failed read refuses the paid take.
import { uaClass, bucketHash } from "./photoPurchaseLog.js";
import { siteMidnightIso } from "./imageHealth.js";

export const UNCLASSIFIED_CARD_PHOTO_BUDGET_REASON = "other-card-budget";

export const UNCLASSIFIED_CARD_PHOTO_LIMITS = Object.freeze({
  perBucketPerHour: 12,
  perBucketDistinctPlacesPerHour: 12,
  perBucketPerDay: 30,
  perBucketDistinctPlacesPerDay: 30,
  classPerHour: 20,
  classDistinctPlacesPerHour: 20,
  classPerDay: 60,
  classDistinctPlacesPerDay: 60,
  classPerMonth: 180,
  classDistinctPlacesPerMonth: 180,
});

const HOUR_MS = 60 * 60 * 1000;
const READ_TIMEOUT_MS = 800;
const PENDING_MATCH_MS = 20000;
const pending = [];

export function resetUnclassifiedCardPhotoBudgetState() {
  pending.length = 0;
}

function supabaseRest(env) {
  const raw = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^http:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : (/^https:\/\//i.test(raw) ? raw : "https://" + raw)) : "";
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function utcMonthStartMs(now) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

function stamp(row) {
  const t = Date.parse(row && row.ts);
  return Number.isFinite(t) ? t : NaN;
}

function within(row, startMs, now) {
  const t = stamp(row);
  return Number.isFinite(t) && t >= startMs && t <= now + 60000;
}

function placeOf(row) {
  return String((row && row.place_id) || "");
}

function countGrants(rows, pred) {
  let n = 0;
  for (const row of rows) if (pred(row)) n++;
  return n;
}

function countPlaces(rows, pred, placeId) {
  const places = new Set();
  for (const row of rows) if (pred(row)) places.add(placeOf(row));
  return { size: places.size, seen: places.has(String(placeId || "")) };
}

/**
 * Pure cap. `rows` are granted card takes for ua_class "other" (already
 * filtered). Returns { ok, reason, scope }.
 */
export function decideUnclassifiedCardPhotoBudget({ rows, bucket, placeId, now = Date.now(), limits = UNCLASSIFIED_CARD_PHOTO_LIMITS, truncated = false } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const limitsNow = limits || UNCLASSIFIED_CARD_PHOTO_LIMITS;
  const hourStart = now - HOUR_MS;
  const dayStart = Date.parse(siteMidnightIso(new Date(now)));
  const monthStart = utcMonthStartMs(now);
  const bucketHour = (row) => row && row.bucket_hash === bucket && within(row, hourStart, now);
  const bucketDay = (row) => row && row.bucket_hash === bucket && within(row, dayStart, now);
  const classHour = (row) => within(row, hourStart, now);
  const classDay = (row) => within(row, dayStart, now);
  const classMonth = (row) => within(row, monthStart, now);
  const deny = (scope) => ({ ok: false, reason: UNCLASSIFIED_CARD_PHOTO_BUDGET_REASON, scope });
  if (truncated || countGrants(list, classMonth) >= limitsNow.classPerMonth) return deny("class-month");
  const monthPlaces = countPlaces(list, classMonth, placeId);
  if (!monthPlaces.seen && monthPlaces.size >= limitsNow.classDistinctPlacesPerMonth) return deny("class-month-places");
  if (countGrants(list, classDay) >= limitsNow.classPerDay) return deny("class-day");
  const dayPlaces = countPlaces(list, classDay, placeId);
  if (!dayPlaces.seen && dayPlaces.size >= limitsNow.classDistinctPlacesPerDay) return deny("class-day-places");
  if (countGrants(list, classHour) >= limitsNow.classPerHour) return deny("class-hour");
  const hourPlaces = countPlaces(list, classHour, placeId);
  if (!hourPlaces.seen && hourPlaces.size >= limitsNow.classDistinctPlacesPerHour) return deny("class-hour-places");
  if (bucket) {
    if (countGrants(list, bucketHour) >= limitsNow.perBucketPerHour) return deny("bucket-hour");
    const bucketHourPlaces = countPlaces(list, bucketHour, placeId);
    if (!bucketHourPlaces.seen && bucketHourPlaces.size >= limitsNow.perBucketDistinctPlacesPerHour) return deny("bucket-hour-places");
    if (countGrants(list, bucketDay) >= limitsNow.perBucketPerDay) return deny("bucket-day");
    const bucketDayPlaces = countPlaces(list, bucketDay, placeId);
    if (!bucketDayPlaces.seen && bucketDayPlaces.size >= limitsNow.perBucketDistinctPlacesPerDay) return deny("bucket-day-places");
  }
  return { ok: true, reason: "within-budget", scope: null };
}

function mergePending(dbRows) {
  const rows = Array.isArray(dbRows) ? dbRows : [];
  const used = new Set();
  const extras = [];
  const kept = [];
  for (const item of pending) {
    const idx = rows.findIndex((row, i) => !used.has(i)
      && row.bucket_hash === item.bucket_hash
      && placeOf(row) === item.place_id
      && Number.isFinite(stamp(row))
      && Math.abs(stamp(row) - item.at) < PENDING_MATCH_MS);
    if (idx >= 0) used.add(idx);
    else {
      kept.push(item);
      extras.push({ place_id: item.place_id, bucket_hash: item.bucket_hash, ts: new Date(item.at).toISOString() });
    }
  }
  pending.length = 0;
  for (const item of kept.slice(-400)) pending.push(item);
  return rows.concat(extras);
}

function reserve(bucket, placeId, now) {
  pending.push({ bucket_hash: bucket, place_id: String(placeId || ""), at: now });
  if (pending.length > 400) pending.splice(0, pending.length - 400);
}

async function readGrantedRows({ env, fetchImpl, now }) {
  const s = supabaseRest(env);
  if (!s) return { ok: false, reason: "unconfigured", rows: null, truncated: false };
  const monthStart = new Date(utcMonthStartMs(now)).toISOString();
  const limit = UNCLASSIFIED_CARD_PHOTO_LIMITS.classPerMonth + 1;
  const path = "wf_photo_purchase?select=place_id,bucket_hash,ts"
    + "&surface=eq.card&ua_class=eq.other"
    + "&ledger_reason=in.(granted,granted-backfill)"
    + "&ts=gte." + encodeURIComponent(monthStart)
    + "&order=ts.desc&limit=" + limit;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
  try {
    const response = await fetchImpl(s.url + "/rest/v1/" + path, {
      method: "GET",
      headers: { apikey: s.key, Authorization: "Bearer " + s.key, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    if (!response || !response.ok || typeof response.json !== "function") return { ok: false, reason: "http", rows: null, truncated: false };
    const rows = await response.json();
    if (!Array.isArray(rows)) return { ok: false, reason: "http", rows: null, truncated: false };
    return { ok: true, rows, truncated: rows.length >= limit };
  } catch {
    return { ok: false, reason: "http", rows: null, truncated: false };
  } finally {
    clearTimeout(timer);
  }
}

function budgetEnforced(env) {
  if (String(env.VERCEL_ENV || "").trim().toLowerCase() === "production") return true;
  return String(env.WAYFIND_ALLOW_NONPROD_PHOTO_SPEND || "").trim() === "1";
}

/**
 * Whether this card-surface photos grant may call the shared ledger.
 * Classified browsers and non-production (unless preview spend is explicitly
 * enabled) return ok without a read. `input`: { ua, ip, placeId, now, env, fetchImpl }.
 */
export async function unclassifiedCardPhotoGrant(input = {}) {
  const env = input.env || process.env;
  const klass = uaClass(input.ua);
  if (klass !== "other") return { ok: true, reason: "classified", uaClass: klass, scope: null };
  if (!budgetEnforced(env)) return { ok: true, reason: "not-enforced", uaClass: klass, scope: null };
  const now = Number.isFinite(input.now) ? input.now : Date.now();
  const bucket = bucketHash({ ip: input.ip, ua: input.ua, now, env });
  if (!bucket) return { ok: false, reason: "unconfigured", uaClass: klass, scope: "no-bucket" };
  const read = await readGrantedRows({ env, fetchImpl: input.fetchImpl || fetch, now });
  if (!read.ok) return { ok: false, reason: read.reason || "http", uaClass: klass, scope: "unread" };
  const decision = decideUnclassifiedCardPhotoBudget({
    rows: mergePending(read.rows),
    bucket,
    placeId: input.placeId,
    now,
    truncated: read.truncated,
  });
  if (decision.ok) reserve(bucket, input.placeId, now);
  return { ...decision, uaClass: klass };
}
