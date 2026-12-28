// lib/eventDayRevalidate.js — event detail pages roll over at midnight US Eastern.
//
// WHY (2026-12-24, ZooTampa Christmas in the Wild): event pages are ISR
// (revalidate = 3600) and print day-relative facts: "Today" / "Next Sat, Dec 26"
// beside the ticket button and the hotel box's check-in night. Dec 23 was an
// open night, so the page rendered that evening said "Today"; ISR serves the
// cached copy to the first visitor after it expires, so a quiet page could still
// say "Today" on Dec 24, a closed night, and prefill a hotel for a past night.
//
// The midnight cron (app/api/cron/seasonal-revalidate, 04:01 and 05:01 UTC, one
// of which is 00:01 Eastern in EDT or EST) now also marks every event detail
// page stale, so the next visit renders the new Eastern day. Only the run in
// the first hour of the Eastern day acts; the other run (23:01 or 01:01) skips.
// No network, no paid calls; one revalidatePath call for the ISR event route.
import { siteTodayStr } from "./siteTime.js";

// /events/[city]/[slug] is force-dynamic (rendered per request), so only the ISR route needs it.
export const EVENT_DAY_ISR_ROUTES = Object.freeze(["/florida-events/[slug]"]);

/** True when `now` falls in the first hour of its US Eastern calendar day. */
export function inFirstEasternHour(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(t)) return false;
  return siteTodayStr(new Date(t)) !== siteTodayStr(new Date(t - 60 * 60 * 1000));
}

export function runEventDayRevalidate({ now = new Date(), revalidatePath }) {
  const today = siteTodayStr(now);
  if (!inFirstEasternHour(now)) return { skipped: true, today, revalidated: [] };
  for (const route of EVENT_DAY_ISR_ROUTES) revalidatePath(route, "page");
  return { skipped: false, today, revalidated: [...EVENT_DAY_ISR_ROUTES] };
}
