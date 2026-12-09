// Pure sequencing for Plan my night. Callers pass candidates in the order an
// existing ranker already returned. This file does not score, sort, or read
// Wayfind Score. The first stop that is open and reachable wins.
//
// Travel is straight line (lib/trips.js haversineKm) at 38 mph, the slow end
// of lib/worthTheDrive.js driveLabel, plus a 15 minute buffer. Missing
// coordinates do not get a made up gap.

import { haversineKm } from "./trips.js";
import { siteTodayStr } from "./siteTime.js";
import { siteHourFloat } from "./nowContext.js";

export {
  PLAN_MY_NIGHT_FLAG,
  PLAN_MY_NIGHT_ENV,
  PLAN_NIGHT_COPY,
  previewHostAllowsOverride,
  planMyNightEnabled,
} from "./planMyNightFlag.js";

export const DINNER_DWELL_MIN = 75;
export const SHOW_FALLBACK_MIN = 90;
export const LATE_DWELL_MIN = 45;
export const MAX_TRAVEL_MIN = 75;
export const MIN_TRAVEL_MIN = 20;
export const TRAVEL_BUFFER_MIN = 15;
export const TRAVEL_SLOW_MPH = 38;
export const DINNER_WAIT_MIN = 45;
export const LATE_WAIT_MIN = 30;
const KM_PER_MILE = 1.60934;

export function travelMinutesBetween(a, b) {
  const km = haversineKm(a, b);
  if (km == null) return null;
  const miles = km / KM_PER_MILE;
  if (!Number.isFinite(miles) || miles < 0) return null;
  return Math.max(MIN_TRAVEL_MIN, Math.ceil((miles / TRAVEL_SLOW_MPH) * 60) + TRAVEL_BUFFER_MIN);
}

export function clockLabel(minute) {
  if (!Number.isFinite(Number(minute))) return "";
  const m = ((Math.round(Number(minute)) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  return (h % 12 || 12) + ":" + String(min).padStart(2, "0") + " " + suffix;
}

/** "19:30", "7:30 PM", "7pm". Null when the text is not a clock. */
export function parseStartMinute(raw) {
  if (raw == null || String(raw).trim() === "") return null;
  const s = String(raw).trim().toLowerCase().replace(/\s+/g, " ");
  let m = /^(\d{1,2}):(\d{2})\s*([ap]m)?$/.exec(s);
  if (m) {
    let h = Number(m[1]);
    const min = Number(m[2]);
    if (min > 59) return null;
    if (m[3]) {
      if (h < 1 || h > 12) return null;
      if (m[3] === "pm" && h < 12) h += 12;
      if (m[3] === "am" && h === 12) h = 0;
    } else if (h > 23) return null;
    return h * 60 + min;
  }
  m = /^(\d{1,2})\s*([ap]m)$/.exec(s);
  if (!m) return null;
  let h = Number(m[1]);
  if (h < 1 || h > 12) return null;
  if (m[2] === "pm" && h < 12) h += 12;
  if (m[2] === "am" && h === 12) h = 0;
  return h * 60;
}

/** 4:00 PM through 3:00 AM. */
export function startIsEvening(minute) {
  return Number.isFinite(minute) && (minute >= 16 * 60 || minute <= 3 * 60);
}

export function effectiveStartMinute(requested, now, date) {
  const today = siteTodayStr(now);
  if (date !== today || !Number.isFinite(requested)) return requested;
  const nowMin = Math.ceil(siteHourFloat(now) * 60 - 1e-6);
  if (requested >= nowMin) return requested;
  const bumped = Math.ceil(nowMin / 15) * 15;
  if (!startIsEvening(bumped) || bumped >= 27 * 60) return requested;
  return bumped;
}

/**
 * True when the place's verified window covers arrival plus dwell.
 * openEnd may pass midnight (26:00 is 1560). Unknown hours are not open.
 */
export function placeCovers(place, minute, dwell) {
  if (!place || place.openStart == null || place.openEnd == null) return false;
  const start = Number(place.openStart);
  const end = Number(place.openEnd);
  const stay = Number(dwell);
  let m = Number(minute);
  if (![start, end, stay, m].every(Number.isFinite) || end <= start || stay < 0) return false;
  if (m < 1440 && m < start) m += 1440;
  return m >= start && m + stay <= end;
}

function showSpan(show) {
  if (!show || show.startMinute == null) return null;
  let start = Number(show.startMinute);
  if (!Number.isFinite(start)) return null;
  const rawStart = start;
  if (start < 6 * 60) start += 1440;
  let end = show.endMinute == null ? null : Number(show.endMinute);
  if (!Number.isFinite(end)) end = start + SHOW_FALLBACK_MIN;
  else if (end <= rawStart) end += 1440;
  if (end <= start) end = start + SHOW_FALLBACK_MIN;
  return { start, end };
}

function idSet(list) {
  return new Set(Array.isArray(list) ? list.filter(Boolean).map(String) : []);
}

/**
 * First dinner, then first show, then first late spot that fit. Pools stay
 * in the order they were given. Returns null when no trio fits.
 */
export function sequenceNight({ dinners, shows, lateNights, startMinute, skip } = {}) {
  if (!Number.isFinite(startMinute)) return null;
  const skipDinner = idSet(skip && skip.dinner);
  const skipShow = idSet(skip && skip.show);
  const skipLate = idSet(skip && skip.late);
  for (const dinner of Array.isArray(dinners) ? dinners : []) {
    if (!dinner || dinner.id == null || skipDinner.has(String(dinner.id))) continue;
    let arrival = startMinute;
    if (dinner.openStart != null && arrival < Number(dinner.openStart)) {
      if (Number(dinner.openStart) - arrival > DINNER_WAIT_MIN) continue;
      arrival = Number(dinner.openStart);
    }
    if (!placeCovers(dinner, arrival, DINNER_DWELL_MIN)) continue;
    const depart = arrival + DINNER_DWELL_MIN;
    for (const show of Array.isArray(shows) ? shows : []) {
      if (!show || show.id == null || String(show.id) === String(dinner.id) || skipShow.has(String(show.id))) continue;
      const span = showSpan(show);
      if (!span) continue;
      const gap1 = travelMinutesBetween(dinner, show);
      if (gap1 == null || gap1 > MAX_TRAVEL_MIN) continue;
      if (span.start < depart + gap1) continue;
      for (const late of Array.isArray(lateNights) ? lateNights : []) {
        if (!late || late.id == null || String(late.id) === String(dinner.id) || String(late.id) === String(show.id) || skipLate.has(String(late.id))) continue;
        const gap2 = travelMinutesBetween(show, late);
        if (gap2 == null || gap2 > MAX_TRAVEL_MIN) continue;
        let lateAt = span.end + gap2;
        if (late.openStart != null && lateAt < Number(late.openStart)) {
          if (Number(late.openStart) - lateAt > LATE_WAIT_MIN) continue;
          lateAt = Number(late.openStart);
        }
        if (lateAt >= 27 * 60) continue;
        if (!placeCovers(late, lateAt, LATE_DWELL_MIN)) continue;
        return {
          dinner, show, late,
          arrival, showStart: span.start, showEnd: span.end, lateAt, gap1, gap2,
        };
      }
    }
  }
  return null;
}

function cleanLabel(s) {
  return String(s || "").replace(/[—–-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** A partner CTA is one of our /api routes. Anything else, including a raw partner URL, is dropped. */
export function acceptPartnerCta(cta) {
  if (!cta || typeof cta !== "object") return null;
  const href = String(cta.href || "");
  if (!href.startsWith("/api/") || href.includes("://") || /\s/.test(href) || href.includes("\\")) return null;
  const label = cleanLabel(cta.label);
  const partner = String(cta.partner || "").trim().slice(0, 40);
  if (!label || !partner || /[—–-]/.test(partner)) return null;
  return { href, label, partner };
}

function publicPath(href) {
  const s = String(href || "");
  if (s.startsWith("/places/") || s.startsWith("/florida-events/")) return s;
  return null;
}

function publicDirections(href) {
  const s = String(href || "");
  if (s.startsWith("https://www.google.com/maps/dir/") || s.startsWith("https://maps.google.com/")) return s;
  return null;
}

/** Allowlist. Rating, reviews, and every score field are dropped. */
export function toPublicNight(plan) {
  const stops = (Array.isArray(plan && plan.stops) ? plan.stops : []).map((stop) => ({
    role: stop.role,
    id: String(stop.id),
    name: String(stop.name || "").slice(0, 140),
    when: String(stop.when || ""),
    href: publicPath(stop.href),
    directions: publicDirections(stop.directions),
    cta: acceptPartnerCta(stop.cta),
  }));
  return {
    ok: true,
    city: String(plan.city || ""),
    date: String(plan.date || ""),
    start: String(plan.start || ""),
    stops,
    gaps: (Array.isArray(plan.gaps) ? plan.gaps : []).map((gap) => ({
      after: gap.after,
      minutes: Number(gap.minutes),
    })),
  };
}
