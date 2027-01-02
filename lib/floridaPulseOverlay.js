// lib/floridaPulseOverlay.js — one code overlay over the curated catalog for
// every dated Florida Trends pulse (Dec 23 and Dec 28, 2026). The two pulses
// were built in parallel PRs (#3781, #3919) with their own merge helpers; the
// curated read must apply both through one dedupe so the catalog record still
// wins over either overlay (reviewer, Dec 28) and neither pulse hides the other.
import { siteTodayStr } from "./siteTime.js";
import { FLORIDA_PULSE_2026_12_23_EVENTS, floridaPulseLiveRow, floridaPulseEndedRow } from "./floridaPulse20261223.js";
import { FLORIDA_PULSE_2026_12_28_EVENTS, floridaPulse20261228EventBySlug, floridaPulse20261228LiveRow, floridaPulse20261228EndedRow, floridaPulseCruiseBookingClosed } from "./floridaPulse20261228.js";

const PULSES = [FLORIDA_PULSE_2026_12_28_EVENTS, FLORIDA_PULSE_2026_12_23_EVENTS];

export function floridaPulseOverlayKeys() {
  const keys = new Set();
  for (const list of PULSES) for (const event of list) { keys.add(event.event_id); keys.add(event.slug); }
  return [...keys];
}

export function mergeFloridaPulseOverlay(rows, { upcomingFrom = null, startsThrough = null, known = [], now = new Date() } = {}) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  const seen = new Set();
  for (const item of [...list, ...(Array.isArray(known) ? known : [])]) {
    if (item?.event_id) seen.add(item.event_id);
    if (item?.slug) seen.add(item.slug);
  }
  const currentDay = siteTodayStr(now);
  for (const pulse of PULSES) {
    for (const event of pulse) {
      if (seen.has(event.event_id) || seen.has(event.slug)) continue;
      // A newer overlay stays authoritative even when it falls out of the window.
      seen.add(event.event_id);
      seen.add(event.slug);
      if (upcomingFrom) {
        const end = event.end_date || event.start_date;
        if (!end || String(end) < String(upcomingFrom)) continue;
        if (upcomingFrom === currentDay && floridaPulseCruiseBookingClosed(event.slug, now)) continue;
      }
      if (startsThrough && String(event.start_date) > String(startsThrough)) continue;
      list.push(event);
    }
  }
  return list;
}

export function floridaPulseOverlayLiveRow(slug, today, now = new Date()) {
  const day = today ?? siteTodayStr(now);
  return floridaPulse20261228EventBySlug(slug) ? floridaPulse20261228LiveRow(slug, day, now) : floridaPulseLiveRow(slug, day);
}

export function floridaPulseOverlayEndedRow(slug, today, now = new Date()) {
  const day = today ?? siteTodayStr(now);
  return floridaPulse20261228EventBySlug(slug) ? floridaPulse20261228EndedRow(slug, day, now) : floridaPulseEndedRow(slug, day);
}
