// lib/eventCalendarRoute.js: the logic behind GET /api/events/calendar, the
// Apple (.ics) leg of "Save to calendar" (lib/eventCalendar.js). Lives in lib/
// so a plain-node guard can call it (scripts/test-event-page-standards.mjs).
//
// Contract:
//   GET /api/events/calendar?slug=<curated event slug>[&night=YYYY-MM-DD]
//   GET /api/events/calendar?page=/events/<city>/<title--id>[&night=YYYY-MM-DD]
//   200 text/calendar; charset=utf-8, attachment "<name>.ics"
//   400 bad parameter, or an undated or past event
//   404 no such event
//   410 canceled or postponed (plain text, no calendar file)
//   503 the lookup itself failed (an outage is not a 404)
//
// The event is looked up HERE with the same lookup its page uses. The request
// names an event and a night; every name, place and link in the file comes
// from the stored row. No secrets, no paid calls, no third-party ticket URL.
import { createHash } from "node:crypto";
import { SITE_URL } from "./site.js";
import { siteTodayStr } from "./siteTime.js";
import { isIsoDay, reminderNights, isReminderNight } from "./eventReminder.js";
import { reminderEligibility, eventCalledOff } from "./eventReminderFacts.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { defaultLookup as curatedLookup } from "./eventReminderRoute.js";
import { buildCalendarIcs, calendarPageUrl } from "./eventCalendar.js";
import { resolveEventById } from "./eventResolve.js";
import { applyStoredStartCorrection } from "./eventStartRefresh.js";

const SLUG = /^[a-z0-9][a-z0-9-]{0,160}$/;
const PROVIDER_PAGE = /^\/events\/([a-z0-9-]{1,60})\/([^/?#]{3,240})$/;
const HEADERS = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };

const fail = (status, error) => Response.json({ error }, { status, headers: HEADERS });
const gone = () => new Response("This event was canceled or postponed, so there is nothing to add to your calendar.", {
  status: 410, headers: { ...HEADERS, "content-type": "text/plain; charset=utf-8" },
});

/** Stable per event night, so saving twice updates one entry instead of stacking copies. */
export function calendarUid(key, night) {
  return createHash("sha256").update("save-to-calendar:" + String(key) + ":" + String(night)).digest("hex") + "@gowayfind.com";
}

/** File name: the event's own words, safe characters only. */
export function calendarFileName(name) {
  const base = String(name || "event").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
  return (base || "event") + ".ics";
}

async function defaultProviderLookup(id) {
  const e = await resolveEventById(id);
  return e ? (applyStoredStartCorrection(e) || e) : null;
}

/**
 * The one lookup behind "save this event" files: the calendar .ics below and the
 * Apple Wallet pass (lib/walletPassRoute.js). Returns { error: Response } or the
 * event with the chosen night, so the two can never disagree about an event.
 */
export async function resolveSavedEvent(request, { lookup = curatedLookup, providerLookup = defaultProviderLookup, nowMs = Date.now() } = {}) {
  const sp = new URL(request.url).searchParams;
  const slug = (sp.get("slug") || "").trim();
  const page = (sp.get("page") || "").trim();
  const night = (sp.get("night") || "").trim();
  if (night && !isIsoDay(night)) return { error: fail(400, "night must be a date like 2026-12-05") };

  let row, key, pagePath, occurrences = null;
  if (slug) {
    if (!SLUG.test(slug)) return { error: fail(400, "slug is not valid") };
    try { row = await lookup(slug); } catch { return { error: fail(503, "Event lookup is unavailable right now. Try again in a minute.") }; }
    if (!row) return { error: fail(404, "No event with that slug.") };
    key = "florida-events/" + slug;
    pagePath = "/florida-events/" + slug;
    occurrences = occurrenceDatesFor(row);
  } else if (page) {
    const m = PROVIDER_PAGE.exec(page);
    const idx = m ? m[2].lastIndexOf("--") : -1;
    let id = null;
    if (idx > 0) { try { id = decodeURIComponent(m[2].slice(idx + 2)); } catch { id = null; } }
    if (!id || id.length > 120) return { error: fail(400, "page is not an event page") };
    try { row = await providerLookup(id); } catch { return { error: fail(503, "Event lookup is unavailable right now. Try again in a minute.") }; }
    if (!row) return { error: fail(404, "No event with that id.") };
    key = "events/" + id;
    pagePath = page;
    // The facts builder keys on a slug; a provider event has an id instead.
    row = { ...row, slug: "provider-event" };
  } else {
    return { error: fail(400, "slug or page is required") };
  }

  if (eventCalledOff(row)) return { error: gone() };
  const today = siteTodayStr(new Date(nowMs));
  const { facts, reason } = reminderEligibility(row, { today, occurrences });
  if (!facts) {
    if (reason === "canceled") return { error: gone() };
    return { error: fail(400, reason === "past" ? "This event has already happened." : "This event has no confirmed date to save.") };
  }
  const chosen = night || reminderNights(facts, today).default;
  if (!isReminderNight(facts, chosen, today)) return { error: fail(400, "That date is not one of this event's upcoming dates.") };

  const lat = row.lat == null || row.lat === "" ? NaN : Number(row.lat);
  const lng = row.lng == null || row.lng === "" ? NaN : Number(row.lng);
  return { row, facts, night: chosen, key, pagePath, lat, lng, today };
}

export async function handleCalendarRequest(request, { nowMs = Date.now(), siteUrl = SITE_URL, ...deps } = {}) {
  const { error, facts, night: chosen, key, pagePath, lat, lng } = await resolveSavedEvent(request, { nowMs, ...deps });
  if (error) return error;
  const body = buildCalendarIcs({
    facts, night: chosen, nowMs, lat, lng,
    uid: calendarUid(key, chosen),
    pageUrl: calendarPageUrl(pagePath, siteUrl),
  });
  return new Response(body, {
    status: 200,
    headers: {
      ...HEADERS,
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${calendarFileName(facts.name)}"`,
    },
  });
}
