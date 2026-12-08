// Server-only hardening for outcome-loop capture. Off unless
// WF_CAPTURE_HARDENING is exactly "1". Never read this from a NEXT_PUBLIC
// variable: the browser must not be able to turn the gate on.
//
// With the flag off, callers keep the existing insert and rate limit. Nothing
// in this file runs on that path except the flag read.

import { createHash } from "node:crypto";
import { siteTodayStr } from "./siteTime.js";

export const CAPTURE_HARDENING_FLAG = "WF_CAPTURE_HARDENING";

// One beacon is a small batch. 8 KiB is enough for 20 picks and rejects a
// padded body before it reaches the table.
export const MAX_REC_BODY_BYTES = 8192;

// Normal ceilings match the existing per-IP impression limit. Santa and
// holiday mode, and each area, get their own tighter ceilings.
export const CAPTURE_LIMITS = Object.freeze({
  windowMs: 60000,
  ip: 30,
  device: 20,
  area: 10,
  holidayIp: 10,
  holidayDevice: 8,
  holidayArea: 4,
});

const EVENT_KEYS = new Set([
  "rec_id", "surface", "distinct_id", "device_id", "item_type", "item_id",
  "rank", "context", "cta_partner", "flag_variant",
]);
const CONTEXT_KEYS = new Set([
  "source", "route", "provider", "cached", "intent", "city", "when",
  "hour_bucket", "session_id",
]);
const REC_ID_RX = /^rec_[0-9a-f]{32}$/;
const SURFACE_RX = /^[a-z][a-z0-9_]{1,31}$/;
const ITEM_TYPE_RX = /^[a-z][a-z0-9_]{1,23}$/;
const HOLIDAY_SURFACE_RX = /^(?:santa|christmas|halloween|thanksgiving|new_year|nye|valentines|holiday)(?:_|$)/;

const BUCKETS = new Map();

export function captureHardeningOn(env = process.env) {
  try {
    const raw = env && env[CAPTURE_HARDENING_FLAG];
    return String(raw == null ? "" : raw).trim() === "1";
  } catch (e) {
    return false;
  }
}

export function resetCaptureGuardState() {
  BUCKETS.clear();
}

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validateEvent(event) {
  if (!plainObject(event)) return "bad_body";
  const keys = Object.keys(event);
  for (const key of keys) {
    if (!EVENT_KEYS.has(key)) return "bad_body";
  }
  if (typeof event.rec_id !== "string" || !REC_ID_RX.test(event.rec_id)) return "bad_body";
  if (typeof event.surface !== "string" || !SURFACE_RX.test(event.surface)) return "bad_body";
  if (typeof event.item_type !== "string" || !ITEM_TYPE_RX.test(event.item_type)) return "bad_body";
  if (typeof event.item_id !== "string" || event.item_id.length < 1 || event.item_id.length > 200) return "bad_body";
  if ("rank" in event && event.rank != null) {
    const n = event.rank;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 50) return "bad_body";
  }
  for (const key of ["distinct_id", "device_id", "cta_partner", "flag_variant"]) {
    if (!(key in event) || event[key] == null) continue;
    if (typeof event[key] !== "string") return "bad_body";
  }
  if (!("context" in event) || event.context == null) return null;
  if (!plainObject(event.context)) return "bad_body";
  for (const key of Object.keys(event.context)) {
    if (!CONTEXT_KEYS.has(key)) return "bad_body";
    const value = event.context[key];
    if (value == null) continue;
    const t = typeof value;
    if (t !== "string" && t !== "boolean" && t !== "number") return "bad_body";
  }
  return null;
}

export function validateRecPayload(body, opts = {}) {
  const rawBytes = opts && typeof opts.rawBytes === "number" ? opts.rawBytes : null;
  if (rawBytes != null && rawBytes > MAX_REC_BODY_BYTES) return { ok: false, error: "body_too_large" };
  if (!plainObject(body)) return { ok: false, error: "bad_body" };
  const top = Object.keys(body);
  if (top.length !== 1 || top[0] !== "events") return { ok: false, error: "bad_body" };
  if (!Array.isArray(body.events)) return { ok: false, error: "bad_body" };
  if (body.events.length > 20) return { ok: false, error: "too_many" };
  if (body.events.length < 1) return { ok: false, error: "no_rows" };
  let encoded = rawBytes;
  if (encoded == null) {
    try { encoded = Buffer.byteLength(JSON.stringify(body), "utf8"); }
    catch (e) { return { ok: false, error: "bad_body" }; }
  }
  if (encoded > MAX_REC_BODY_BYTES) return { ok: false, error: "body_too_large" };
  for (const event of body.events) {
    const problem = validateEvent(event);
    if (problem) return { ok: false, error: problem };
  }
  return { ok: true, body };
}

function stripString(value) {
  return String(value)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .replace(/(?:\+\d{1,3}[\s.-]*)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/g, "")
    .replace(/\b\d{1,6}\s+(?:[A-Za-z0-9.'-]+\s+){0,5}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Terrace|Ter)\b\.?/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

// Copies the value. Emails, phone numbers, and street addresses are removed
// from context and from id fields. A clean place id is left as it arrived.
export function scrubPii(value) {
  if (typeof value === "string") return stripString(value);
  if (Array.isArray(value)) return value.map((item) => scrubPii(item));
  if (!plainObject(value)) return value;
  const out = {};
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (typeof item === "string") out[key] = stripString(item);
    else if (Array.isArray(item) || plainObject(item)) out[key] = scrubPii(item);
    else out[key] = item;
  }
  return out;
}

export function areaKeyFromContext(context) {
  const city = context && typeof context.city === "string" ? context.city.trim().toLowerCase() : "";
  if (!city || city.length > 40) return "none";
  if (!/^[a-z][a-z .'-]{0,39}$/.test(city)) return "none";
  return city;
}

// Santa's season matches companionCharacter.santaSeasonOpen (Oct 1 through Jan 1)
// without importing the client component. A holiday surface is capped even
// outside that window.
export function holidayCaptureMode({ surface, context, today } = {}) {
  const name = String(surface || "");
  if (HOLIDAY_SURFACE_RX.test(name)) return true;
  const ctx = plainObject(context) ? context : {};
  const route = String(ctx.route || "");
  const source = String(ctx.source || "");
  if (source === "santa" || source === "holiday" || route === "santa" || route === "santa_chat") return true;
  let day = "";
  try { day = String(today || siteTodayStr()); } catch (e) { day = ""; }
  const md = day.length >= 10 ? day.slice(5, 10) : "";
  if (!md) return false;
  return md >= "10-01" || md <= "01-01";
}

function readCaptureIp(input) {
  if (input && typeof input.ip === "string" && input.ip.trim()) return input.ip.trim().slice(0, 64);
  try {
    const req = input && input.req;
    const xff = req && req.headers && typeof req.headers.get === "function" ? req.headers.get("x-forwarded-for") : "";
    const ip = String(xff || "").split(",")[0].trim().slice(0, 64);
    return ip || "anon";
  } catch (e) {
    return "anon";
  }
}

function bucketOver(key, limit, now) {
  const arr = (BUCKETS.get(key) || []).filter((stamp) => now - stamp < CAPTURE_LIMITS.windowMs);
  if (arr.length >= limit) {
    BUCKETS.set(key, arr);
    return true;
  }
  return { key, arr };
}

// True when this request is over the device, IP, or area ceiling.
export function captureRateLimit(input, now) {
  const t = typeof now === "number"
    ? now
    : (input && typeof input.now === "number" ? input.now : Date.now());
  const holiday = !!(input && input.holiday);
  const ip = readCaptureIp(input);
  const device = input && typeof input.deviceId === "string" && input.deviceId.trim()
    ? input.deviceId.trim().slice(0, 80)
    : "anon";
  const area = input && typeof input.area === "string" && input.area.trim()
    ? input.area.trim().slice(0, 40)
    : "none";
  const limits = holiday
    ? { ip: CAPTURE_LIMITS.holidayIp, device: CAPTURE_LIMITS.holidayDevice, area: CAPTURE_LIMITS.holidayArea }
    : { ip: CAPTURE_LIMITS.ip, device: CAPTURE_LIMITS.device, area: CAPTURE_LIMITS.area };
  const slots = [
    ["ip:" + ip, limits.ip],
    ["dev:" + device, limits.device],
    ["area:" + area + "|ip:" + ip, limits.area],
    ["area:" + area + "|dev:" + device, limits.area],
  ];
  const pending = [];
  for (const [key, limit] of slots) {
    const hit = bucketOver(key, limit, t);
    if (hit === true) return true;
    pending.push(hit);
  }
  for (const slot of pending) {
    slot.arr.push(t);
    BUCKETS.set(slot.key, slot.arr);
  }
  if (BUCKETS.size > 8000) BUCKETS.clear();
  return false;
}

export function isTransientError(error) {
  if (!error) return false;
  if (error.transient === true) return true;
  const status = Number(error.status || error.statusCode || 0);
  if (status === 429 || status === 502 || status === 503 || status === 504) return true;
  const name = String(error.name || "");
  if (name === "AbortError" || name === "TimeoutError") return true;
  return /ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network|socket hang up/i.test(String(error.message || ""));
}

// attempt 0 is the first retry delay. The initial call does not wait.
export function retryDelayMs(attempt, random) {
  const n = typeof attempt === "number" && attempt >= 0 ? attempt : 0;
  const roll = typeof random === "function" ? Number(random()) : Math.random();
  const unit = Number.isFinite(roll) ? Math.min(1, Math.max(0, roll)) : 0;
  const base = 40 * (n + 1);
  return Math.round(base * (0.5 + unit * 0.5));
}

// At most 2 retries (3 tries). A non-transient error is thrown at once.
export async function withBoundedRetry(fn, opts = {}) {
  if (typeof fn !== "function") throw new TypeError("withBoundedRetry needs a function");
  const isTransient = typeof opts.isTransient === "function"
    ? opts.isTransient
    : (value, error) => isTransientError(error);
  const random = typeof opts.random === "function" ? opts.random : Math.random;
  const wait = typeof opts.sleep === "function"
    ? opts.sleep
    : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let lastError = null;
  let lastValue;
  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      lastValue = await fn(attempt);
      lastError = null;
      if (!isTransient(lastValue, null)) return lastValue;
    } catch (error) {
      lastError = error;
      if (!isTransient(null, error)) throw error;
    }
    if (attempt === 2) break;
    await wait(retryDelayMs(attempt, random));
  }
  if (lastError) throw lastError;
  return lastValue;
}

// Stable id for one shown item. Item is type plus id so two kinds cannot collide.
export function idempotencyMaterial(parts) {
  const p = parts || {};
  const rec = String(p.rec_id || "");
  const item = p.item != null ? String(p.item) : String(p.item_type || "") + ":" + String(p.item_id || "");
  const surface = String(p.surface || "");
  return rec + "|" + item + "|" + surface;
}

export function idempotencyKey(parts) {
  return createHash("sha256").update(idempotencyMaterial(parts), "utf8").digest("hex");
}

// Storage failure is a silent 204. A stored count above zero is the normal 200.
// This function does not throw, including when the result object itself throws.
export function degradedWrite(result) {
  try {
    const stored = result && typeof result === "object" ? result.stored : 0;
    if (typeof stored === "number" && Number.isFinite(stored) && stored > 0) {
      return Response.json({ ok: true, stored }, { status: 200, headers: { "cache-control": "no-store" } });
    }
  } catch (e) {}
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
