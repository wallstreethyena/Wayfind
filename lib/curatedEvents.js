import { gulfportListingRows, gulfportViewingPoint } from "./gulfportParade.js";
import { withReviewedEventTickets } from "./reviewedEventTickets.js";
import { eventPageLastModified } from "./eventPageUpdated.js";
import { CRYSTAL_RIVER_SEASON_VISIT } from "./crystalRiverVisit2026.js";
import { withVerifiedFallVisitFacts } from "./fallVisitFacts2026.js";
import { isSarasotaPassLink, withSarasotaFestivalFacts } from "./sarasotaFestivals2027.js";
import { withVerifiedNyeSchedule } from "./newYearsEvePicks2026.js";
import { withVerifiedEventCorrections } from "./verifiedEventCorrections2026.js";
import { withLicensedEventCover } from "./licensedEventCovers.js";
import { eventCostSummary, eventRestrictions, eventIsOpenRun } from "./eventVisitFacts.js";
import { isFallThemedEvent } from "./fallTheme.js";
import { isFallEvent } from "./fallPool.js";
import { floridaPulseCruiseBookingClosed, floridaPulseCruiseEnded } from "./floridaPulse20261228.js";
import { mergeFloridaPulseOverlay, floridaPulseOverlayLiveRow, floridaPulseOverlayEndedRow, floridaPulseOverlayKeys } from "./floridaPulseOverlay.js";
// lib/curatedEvents.js — the CURATED editorial event layer.
//
// NOT the aggregator. app/api/events/route.js pulls live listings from nine
// providers (Ticketmaster, SeatGeek, PredictHQ, …) and lib/eventsPipeline.js
// shapes them. This file is the other half: a small, hand-verified set in
// wf_events where every row carries the layer a calendar cannot have — why go,
// who should skip it, when to arrive, where to park, what to pair it with.
//
// One verified record powers the rail card, the event page, the guide entry,
// the schema and the recommendation.
//
// Two rules are absolute, and scripts/check-curated-events.mjs proves both by
// executing them:
//
//   1. An event whose status is not displayable NEVER reaches a rail, a guide
//      or a schema block. That is what stops a paused SunFest or a
//      discontinued Guavaween surfacing with a date rolled forward a year.
//   2. JSON-LD NEVER invents a startTime. If we do not hold one, startDate is
//      date-only — which is exactly Google's guidance. There is no code path
//      here that can fabricate it.

import { eventTicketDeal, eventTicketHref, eventTicketCta, VIA_BY_PROVIDER } from "./eventTicketDeals.js";
import { christmasTicketmasterUrl } from "./christmasTicketmaster.js";
import { eventTicketmasterExactUrl } from "./eventTicketmasterExact.js";
import { placePartnerPick } from "./placePartnerPicks.js";
import { commerceHref } from "./commerce.js";
import { supabase, supabaseLive } from "./supabase.js";
import { eventPhotos } from "./eventPhotos.js";
// The ONE clock (lib/siteTime.js). Every date cutoff in this file is a
// VENUE-LOCAL calendar day; see isEligible for the five hours this cost.
import { siteTodayStr } from "./siteTime.js";
import { assessedScore } from "./eventAssessment.js";
import { safeUrl } from "./links.js";
import { isTicketmasterFamily, ticketmasterGoUrl, feverOutUrl, unwrapFeverImpactLink } from "./affiliates.js";
import { isSsgBuild } from "./landingInventory.js";
import { occurrenceDatesFor } from "./eventOccurrences.js";
import { compactDayRule } from "./scheduleNoteDays.js";
import { eventJsonLdDates } from "./eventTime.js";
import { eventMapPoint, isApproximateLocation } from "./eventLocation.js";
import { overnightNightIsOver } from "./overnightRun.js";
import { eventVenueImageSrc } from "./eventPageImage.js";
import { eventImageIsVenue } from "./eventImageProvenance.js";

export const DISPLAYABLE_STATUS = new Set(["scheduled", "sold_out"]);

// Keep source provenance in the public record. Including source_type also
// gives the September 10 publication a new read-cache identity, so a cached
// pre-publication event page cannot retain superseded schedules or photo URLs.
export const EVENT_COLUMNS =
  "event_id,event_series_id,event_name,short_title,year,slug,start_date,end_date,start_time," +
  "end_time,timezone,select_nights,schedule_note,event_status,venue,address,city,county,state,lat,lng," +
  "place_id,category,subcategory,tags,audience,minimum_age,price_min,price_max,is_free," +
  "price_band,admission_offer,ticket_status,official_ticket_url,official_event_url,hero_image,hero_image_kind,image_alt,card_hook," +
  "editorial_summary,why_go,skip_if,fun_fact,insider_tip,parking_tip,duration_recommendation," +
  "crowd_level,wayfind_verdict,pairing,source_tier,verification_confidence,last_verified_at," +
  "editorial_score,uniqueness_score,popularity_score,source_url,event_page_url,link_ok,link_verdict,source_type";

/**
 * The ONE outbound URL an event row may publish, or "" — 2026-09-02
 * (hijacked-domain incident). Three gates, all of which must pass:
 *   1. the nightly events-link-health sweep has not marked the row bad
 *      (wf_events.link_ok === false: hijacked / parked / dead / soft-404);
 *   2. the host is not on the quarantine ledger (lib/linkQuarantine.js);
 *   3. lib/links.safeUrl accepts it (real http(s) host, no junk sentinel).
 * Ticket URL wins over event URL wins over nothing. A row whose links all fail
 * still serves as a card — it just carries no external CTA. Never a fallback
 * destination.
 */
// 2026-12-18 (owner: "Yes, switch them"): a feverup.com link leaves through Fever's
// Impact tracking link (lib/affiliates.feverOutUrl). Every other host is unchanged, and
// the stored row keeps the canonical feverup.com URL. Schema markup reads the real
// destination back with unwrapFeverImpactLink.
export function eventOutboundUrl(row) {
  if (!row || row.link_ok === false) return "";
  for (const raw of [row.official_ticket_url, row.official_event_url, row.event_page_url]) {
    const safe = safeUrl(raw);
    if (safe) return feverOutUrl(safe);
  }
  return "";
}

/**
 * The organiser's OWN page for the "Official site" button (v8.99) — the same
 * three gates as eventOutboundUrl, but event page first: a reader pressing
 * "Official site" wants the organiser, not a ticket vendor. Ticket URL is the
 * floor only when it is the only link the row holds.
 */
export function eventWebsiteUrl(row, { now = new Date() } = {}) {
  if (!row || row.link_ok === false) return "";
  // The timed cruises use their ticket listing as the official event page.
  if (floridaPulseCruiseBookingClosed(row, now)) return "";
  for (const raw of [row.official_event_url, row.event_page_url, row.official_ticket_url]) {
    const safe = safeUrl(raw);
    if (safe) return feverOutUrl(safe);
  }
  return "";
}

/**
 * The organiser's OWN ticket link for the event DETAIL page (2026-10-08).
 * Relics & Lore (fareharbor) held a verified official_ticket_url yet showed
 * only "Official site": the page drew a ticket button solely from the
 * affiliate registry, while the card (eventOutboundUrl) said "Tickets".
 * Same gates as eventOutboundUrl (link_ok, safeUrl) but ONLY the ticket URL
 * (the event page is "Official site", never a ticket), and only for a row
 * ticketedFlag() calls ticketed (a known-free event never wears a ticket
 * button). Plain organiser link: nofollow, never sponsored.
 */
// Ticket states that must never show a buy button (owner, 2026-11-04: availability gating).
// The rule lives in lib/ticketAvailability.js (one rule for every surface).
import { eventCalledOff, noSaleKind, ticketsUnavailable } from "./ticketAvailability.js";
import { choosePartner, currentPartnerRates } from "./partnerChoice.js";
export { ticketsUnavailable };

/**
 * Lottery-sold events (owner, 2026-11-12: Cosmic Baseball). ticket_status
 * "lottery" means the organiser's link is a lottery ENTRY: being selected gives
 * a chance to buy, never a ticket. The button must say so, and structured data
 * must not advertise an in-stock offer nobody can buy yet.
 */
const normTicketStatus = (row) => String(row?.ticket_status || "").toLowerCase().replace(/[\s-]+/g, "_");
export function ticketIsLottery(row) { return normTicketStatus(row) === "lottery"; }
export const LOTTERY_CTA_LABEL = "Enter the ticket lottery ↗";

function organizerTicketUrlRaw(row) {
  if (!row || row.link_ok === false) return "";
  if (ticketsUnavailable(row)) return "";
  if (ticketedFlag(row) !== true) return "";
  return safeUrl(row.official_ticket_url) || "";
}
export function eventOrganizerTicketUrl(row) {
  const raw = organizerTicketUrlRaw(row);
  return raw ? feverOutUrl(raw) : "";
}

/**
 * What the detail page's one ticket button is. The affiliate registry wins and
 * is returned untouched (routed through /api/commerce/go); the organiser link
 * is only the fallback when no deal exists. Never both.
 */
/**
 * Re-derive a curated feed event's day fields (occurrences, dayRule) from what it already
 * carries, at SERVE time. The /api/events feed is cached for up to 21 days (and served
 * stale for 30), so a fix to the day rule or a new verified day list would otherwise reach
 * the Events tab only when each cell's cache expired; re-aggregating instead would spend the
 * metered providers (SerpApi) for every cell. Non-curated events pass through untouched.
 */
export function refreshCuratedDayFields(e) {
  if (!e || e.curated !== true || typeof e.id !== "string" || !e.id.startsWith("wfc:")) return e;
  const row = { event_id: e.id.slice(4), start_date: e.date, end_date: e.endDate, schedule_note: e.scheduleNote || "", select_nights: e.selectNights === true, occurrence_dates: e.occurrences };
  const occurrences = occurrenceDatesFor(row);
  return { ...e, occurrences, dayRule: occurrences ? null : compactDayRule(row) };
}

export function eventDetailTicketAction(row, { surface = "florida_event_page", now = new Date(), today = siteTodayStr(now), rates = null, ticketUntil = null } = {}) {
  // Sold out, off sale, cancelled, or past event: no buy button of any kind (registry deal included).
  if (!row || ticketsUnavailable(row) || floridaPulseCruiseBookingClosed(row, now)) return null;
  const lastDay = String(row.end_date || row.start_date || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(lastDay) && today && lastDay < today) return null;
  // Every partner that sells this event, in the old first-match order. When more than one
  // sells it, the event still gets ONE button, and lib/partnerChoice.js gives it to the
  // partner that pays the most (owner rule 2026-12-18). Without known rates (`rates` absent,
  // a failed read) the old order decides, exactly as before.
  const candidates = [];
  const cta = eventTicketCta(row.event_id, { surface });
  if (cta) candidates.push({ provider: cta.provider, action: { kind: "affiliate", href: cta.href, label: cta.label, cta } });
  // Exact Ticketmaster nights for database event pages whose ticket field is
  // still the venue site. A night we know about but could not match does not
  // fall through to a later city's page. See lib/christmasTicketmaster.js.
  // lib/eventTicketmasterExact.js: games and shows whose ticket field is a
  // team, bowl or venue page that pays nothing, matched to the exact
  // Ticketmaster event (date, time, venue).
  // A folded research listing's night stays on the kept page (Dec 25, 2026 sweep).
  const tmUrl = christmasTicketmasterUrl(row.event_id, today)
    || eventTicketmasterExactUrl(row.event_id, today, { until: ticketUntil })
    || (row.christmas_research_id && christmasTicketmasterUrl(row.christmas_research_id, today));
  if (tmUrl) {
    const go = ticketmasterGoUrl(tmUrl, { surface, contentId: row.event_id, offerId: row.event_id });
    if (go) candidates.push({ provider: "ticketmaster", action: { kind: "affiliate", href: go, label: "Get tickets ↗", provider: "ticketmaster" } });
  }
  const rawHref = organizerTicketUrlRaw(row);
  // 2026-11-03: a Ticketmaster-family organiser link (Ticketmaster, Live
  // Nation, TicketWeb) IS an earning link. The homepage cards (app/home.js) and
  // /events/[city]/[slug] already send it through /api/ticketmaster/go, where
  // Impact tracking is applied server side; this page sent the raw URL out as a
  // nofollow organiser link, so the Ed Sheeran row earned nothing here.
  // CLAUDE.md revenue rule 4: commercial links go through our /api/*/go routes.
  let organizerEarns = false;
  if (rawHref && isTicketmasterFamily(rawHref)) {
    const go = ticketmasterGoUrl(rawHref, { surface, contentId: row.event_id, offerId: row.event_id });
    if (go) {
      organizerEarns = true;
      candidates.push({ provider: "ticketmaster", action: { kind: "affiliate", href: go, label: "Get tickets ↗", provider: "ticketmaster" } });
    }
  }
  let plain = null;
  if (rawHref && !organizerEarns) {
    const label = isSarasotaPassLink(row, rawHref) ? "Passes and memberships ↗"
      : row.slug === "naples-winter-wine-festival-2027" && rawHref === "https://www.napleswinefestival.com/ticket-inquiry/" ? "Ask about ticket packages ↗"
      : ticketIsLottery(row) ? LOTTERY_CTA_LABEL : "Get tickets ↗";
    // A Fever plan's button is still the organiser's own ticket page (kind stays
    // "organizer", so every click tracker keeps counting it the same way), but it leaves
    // through Fever's Impact link with this surface as subId1, and says so in rel.
    const href = feverOutUrl(rawHref, surface);
    if (href !== rawHref) candidates.push({ provider: "fever", action: { kind: "organizer", href, label, rel: "sponsored nofollow noopener", provider: "fever" } });
    else plain = { kind: "organizer", href: rawHref, label, rel: "noopener nofollow" };
  }
  const picked = choosePartner(candidates, rates || currentPartnerRates());
  if (picked) return picked.action;
  return plain;
}

/**
 * Every displayable curated event.
 *
 * A FAILED READ IS NOT AN EMPTY QUEUE (atlas-build's selector rule, applied
 * here). This used to return [] on !supabase, on any query error, and in
 * catch — the same [] as a healthy empty table. /florida-events then rendered
 * "Nothing verified is coming up right now" with JSON-LD numberOfItems:0 as a
 * successful ISR response (revalidate=3600). Production served that cached
 * empty document while /api/events and individual event pages still had Howl.
 *
 * Runtime failures throw CuratedEventsUnavailableError. Next.js will not
 * treat that as a happy empty page: ISR keeps the last successful document
 * (or 500s if there is none) instead of caching "no events".
 *
 * Two []s that are still honest:
 *   * SSG / next build (`isSsgBuild()`): do not wait on Supabase.
 *     dpl_96WvKb restarted /florida-events/anastasia-manatee-performing-arts-2026
 *     for >60s. generateStaticParams then returns [] — the hub must NOT treat
 *     that skip as a healthy empty (see floridaEventsHubPageModel `ssg`).
 *   * A query that succeeded and returned zero displayable rows.
 *
 * v8.47.1 — PAGINATED, because a bare `.limit()` is a silent truncation waiting
 * for the table to grow into it. This function is the ONLY source every rail in
 * RAIL_LIBRARY is built from, and it ordered by start_date ascending and stopped
 * at 200 — so the first time wf_events crossed that line, the events furthest
 * out would have vanished from every shelf with no error, no warning and no
 * visible difference from "we do not have any of those". The table is at 98 rows
 * and this session added five; 200 was not a comfortable ceiling, it was a
 * deadline.
 *
 * Found the honest way: a read of this table during the FALL IS CALLING work
 * came back short, and the shelf counts computed from it were wrong. A cap that
 * returns a plausible-looking answer is the same failure mode as the terminal
 * skeleton in v8.46 — the wrong result is indistinguishable from a right one.
 *
 * `limit` is still honoured when a caller passes one explicitly (some surfaces
 * genuinely want the first N by date). Absent that, it reads the whole table in
 * pages and stops when a page comes back short. PAGE is well under any
 * PostgREST max-rows so a page can never itself be silently clipped. A page
 * that errors mid-walk throws — a partial list is the same silent truncation.
 */
const PAGE = 500;

export class CuratedEventsUnavailableError extends Error {
  constructor(reason, cause) {
    super("curated events unavailable: " + reason);
    this.name = "CuratedEventsUnavailableError";
    this.reason = reason;
    if (cause !== undefined) this.cause = cause;
  }
}

function curatedReadFail(reason, cause) {
  throw new CuratedEventsUnavailableError(reason, cause);
}

function checkedEventRows(data) {
  if (!Array.isArray(data) || data.some((row) => !row || typeof row !== "object" ||
      Array.isArray(row) || typeof row.event_id !== "string" || !row.event_id ||
      typeof row.event_status !== "string")) {
    curatedReadFail("malformed-response");
  }
  return data;
}

function reviewedEventRow(row) {
  const reviewed = withVerifiedEventCorrections(withVerifiedNyeSchedule(withVerifiedFallVisitFacts(gulfportViewingPoint(withReviewedEventTickets(row)))));
  return withSarasotaFestivalFacts(withLicensedEventCover(reviewed));
}

// `fresh: true` reads through supabaseLive (cache: "no-store"). A LIVE surface
// — the AUGTOBER rail, the events feed — must pass it, or it can be handed the
// hour-old Data Cache entry the ISR /florida-events pages populated for this
// very same PostgREST URL. See the note in lib/supabase.js.
//
// `db` is a test-only reader injection. Production omits it and uses the
// cached/live client the `fresh` flag selected.
// `upcomingFrom` (YYYY-MM-DD, added 2026-10-08) keeps only rows still running on
// or after that day: end_date >= day, or no end_date and start_date >= day. The
// events feed asked for `limit: 200` ordered by start_date; once wf_events held
// about 1,100 rows that first page ended on Oct 9, so every Halloween event
// after it was missing from the Events tab with no error. A live surface asks
// for upcoming rows and pages the whole result instead of taking the first N.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export function upcomingFilter(day) {
  if (!ISO_DAY.test(String(day || ""))) curatedReadFail("bad-upcomingFrom");
  return `end_date.gte.${day},and(end_date.is.null,start_date.gte.${day})`;
}

// The Dec 23 and Dec 28 code overlays (lib/floridaPulseOverlay.js) join the catalog only after the catalog's own
// record for each overlay key is known, whatever its status or date (reviewer,
// Dec 28): dedupe first (the catalog record wins, even a cancelled one), then
// filter. It rides the SAME single read (no extra request): the status and
// upcoming filters wrap the normal rows, and every row carrying an overlay key
// comes back too, filtered here after the dedupe. `overlay` defaults to
// production reads only; a test may opt in with an injected reader.
function overlayKeyList() {
  return floridaPulseOverlayKeys().map((k) => `"${String(k).replace(/[",()]/g, "")}"`).join(",");
}
// The window end (`start_date=lte`) stays a top-level filter, as every caller's
// read has always carried it; status and the upcoming test are what can hide
// a catalog record the overlay must yield to (a cancelled night).
function overlayScope(upcoming) {
  const live = ["event_status.in.(scheduled,sold_out)"];
  if (upcoming) live.push(`or(${upcoming})`);
  const keys = overlayKeyList();
  return `and(${live.join(",")}),slug.in.(${keys}),event_id.in.(${keys})`;
}
function liveCatalogRow(row, upcomingFrom, startsThrough) {
  if (!DISPLAYABLE_STATUS.has(row.event_status)) return false;
  if (upcomingFrom != null) {
    const end = row.end_date ? String(row.end_date) : null;
    if (end ? end < upcomingFrom : !(row.start_date && String(row.start_date) >= upcomingFrom)) return false;
  }
  if (startsThrough != null && !(row.start_date && String(row.start_date) <= startsThrough)) return false;
  return true;
}
function withOverlay(rows, { upcomingFrom, startsThrough }) {
  const keys = new Set(floridaPulseOverlayKeys());
  const isKey = (row) => keys.has(row.slug) || keys.has(row.event_id);
  const known = rows.filter(isKey);
  const listed = rows.filter((row) => !isKey(row) || liveCatalogRow(row, upcomingFrom, startsThrough));
  return mergeFloridaPulseOverlay(listed, { upcomingFrom, startsThrough, known });
}

export async function fetchCuratedEvents({ limit = null, signal = AbortSignal.timeout(8000), fresh = false, upcomingFrom = null, startsThrough = null, db: dbOverride, overlay = dbOverride === undefined } = {}) {
  // SSG / next build: do not wait on Supabase. dpl_96WvKb restarted
  // /florida-events/anastasia-manatee-performing-arts-2026 for >60s.
  // generateStaticParams then returns [] — a skip, not a healthy empty queue.
  if (isSsgBuild()) return [];
  const db = fresh ? supabaseLive : supabase;
  const reader = dbOverride !== undefined ? dbOverride : db;
  if (!reader) curatedReadFail("supabase-unavailable");
  const upcoming = upcomingFrom == null ? null : upcomingFilter(upcomingFrom);
  if (startsThrough != null && !ISO_DAY.test(startsThrough)) curatedReadFail("bad-startsThrough");
  const q = () => {
    const query = reader
    .from("wf_events")
    .select(EVENT_COLUMNS);
    const active = overlay ? query.or(overlayScope(upcoming))
      : (upcoming ? query.in("event_status", ["scheduled", "sold_out"]).or(upcoming) : query.in("event_status", ["scheduled", "sold_out"]));
    const windowed = startsThrough == null ? active : active.lte("start_date", startsThrough);
    return finish(windowed);
  };
  const finish = (windowed) => {
    const ordered = windowed.order("start_date", { ascending: true });
    return signal ? ordered.abortSignal(signal) : ordered;
  };
  try {
    if (Number.isFinite(limit) && limit > 0) {
      const { data, error } = await q().limit(limit);
      if (error) curatedReadFail("query-error", error);
      const listed = gulfportListingRows(checkedEventRows(data));
      const merged = overlay ? withOverlay(listed, { upcomingFrom, startsThrough }) : listed;
      return merged.map(reviewedEventRow);
    }
    const all = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await q().range(from, from + PAGE - 1);
      if (error) curatedReadFail("query-error", error);
      checkedEventRows(data);
      if (!data.length) break;
      all.push(...data);
      if (data.length < PAGE) break;
    }
    const listed = gulfportListingRows(all);
    const merged = overlay ? withOverlay(listed, { upcomingFrom, startsThrough }) : listed;
    return merged.map(reviewedEventRow);
  } catch (err) {
    if (err instanceof CuratedEventsUnavailableError) throw err;
    curatedReadFail("query-threw", err);
  }
}

/**
 * The catalog's own current record for a few slugs, whatever its status, for a
 * surface that must notice a cancelled or moved event at the moment it answers.
 * `where` reads each slug AND any record that shares a code overlay's keys, so a
 * cancelled catalog record still beats the overlay, as in the list read above.
 */
export function currentEventsWhere(slugs) {
  const safe = [...new Set(slugs)].filter((s) => /^[a-z0-9][a-z0-9-]{0,140}$/.test(String(s)));
  if (!safe.length) return null;
  const keys = safe.flatMap((s) => { const o = floridaPulseOverlayLiveRow(s); return o ? [o.event_id, o.slug] : []; });
  const list = (values) => [...new Set(values)].map((v) => `"${String(v).replace(/["(),\\]/g, "")}"`).join(",");
  return `(slug.in.(${list([...safe, ...keys])})${keys.length ? `,event_id.in.(${list(keys)})` : ""})`;
}
/** False for an event its record, or the daily ticket sweep, marks cancelled or
 * postponed. The feed's own row calls the second kind "scheduled". */
export const eventStillOn = (row) => !eventCalledOff(row);
/** The records of those slugs a visitor may still be shown. A slug with no
 * record, or a cancelled, postponed or finished one, is simply not returned. The
 * daily ticket sweep writes a cancellation to ticket_status alone, so both count. */
export function currentEventRows(rows, slugs, { today } = {}) {
  const all = checkedEventRows(rows);
  const out = [];
  for (const slug of new Set(slugs)) {
    let row = all.find((r) => r.slug === slug);
    if (!row) {
      const overlay = floridaPulseOverlayLiveRow(slug, today);
      const known = overlay && all.some((r) => [r.slug, r.event_id].some((k) => k === overlay.slug || k === overlay.event_id));
      row = overlay && !known ? overlay : null;
    }
    if (!row || !DISPLAYABLE_STATUS.has(row.event_status)) continue;
    const current = reviewedEventRow(row);
    if (eventStillOn(row) && eventStillOn(current)) out.push(current);
  }
  return out;
}

// Slug reads get one short recovery attempt, without changing the ISR client's
// cache policy. Disable SDK retries so the two attempts cannot multiply.
// The rail classifier is intentionally not reused: it retries
// 429/all 5xx, whereas this read only retries transport/timeouts and 502–504/520.
const SLUG_TRANSPORT_CODES = new Set([
  "ECONNRESET", "ECONNREFUSED", "EPIPE", "ETIMEDOUT", "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_SOCKET",
]);
const SLUG_DIAGNOSTIC_CODES = new Set([
  ...SLUG_TRANSPORT_CODES, "PGRST000", "PGRST001", "PGRST002", "PGRST116", "PGRST204", "PGRST301", "PGRST302",
  "42501", "42703", "42P01", "28P01",
]);
const SLUG_DIAGNOSTIC_STATUSES = new Set([0, 400, 401, 403, 404, 408, 429, 500, 502, 503, 504, 520]);

function slugReadFailure(error, status, signal, attempts) {
  const rawCode = error?.code || error?.cause?.code;
  // DOMException uses numeric legacy codes (TimeoutError=23), not DB codes.
  const code = typeof rawCode === "string" ? rawCode : null;
  const httpStatus = Number(status ?? error?.status);
  const timeout = signal.aborted || ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT"].includes(code) || error?.name === "TimeoutError" ||
    /^(?:TimeoutError:|AbortError:|The operation was aborted due to timeout)/i.test(error?.message || "");
  const transport = SLUG_TRANSPORT_CODES.has(code) ||
    /^(?:TypeError: )?(?:fetch failed|failed to fetch|network request failed|socket hang up|connection reset)$/i.test(error?.message || "");
  // An explicit permanent HTTP refusal takes precedence over transport wording.
  const retryable = code && !SLUG_TRANSPORT_CODES.has(code) &&
    !["PGRST000", "PGRST001", "PGRST002"].includes(code) ? false
    : Number.isFinite(httpStatus) && httpStatus > 0
      ? [502, 503, 504, 520].includes(httpStatus)
      : (!code || SLUG_TRANSPORT_CODES.has(code)) && (timeout || transport);
  return {
    retryable,
    diagnostics: {
      code: SLUG_DIAGNOSTIC_CODES.has(code) ? code : null,
      status: SLUG_DIAGNOSTIC_STATUSES.has(httpStatus) ? httpStatus : null,
      attempts,
      timeout,
    },
  };
}

export async function fetchCuratedEventBySlug(slug, { db: dbOverride, today, now } = {}) {
  if (isSsgBuild()) return null;
  if (!slug) return null;
  const reader = dbOverride !== undefined ? dbOverride : supabase;
  if (!reader) curatedReadFail("supabase-unavailable");
  const deadline = Date.now() + 10000;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const signal = AbortSignal.timeout(attempt === 1 ? 8000 : Math.max(1, Math.min(2000, deadline - Date.now())));
    let data, failure, status;
    let reason = "query-error";
    try {
      const result = await reader
        .from("wf_events").select(EVENT_COLUMNS).eq("slug", slug)
        .abortSignal(signal).retry(false).maybeSingle();
      ({ data, error: failure, status } = result);
    } catch (error) {
      failure = error;
      reason = "query-threw";
    }
    if (failure) {
      const verdict = slugReadFailure(failure, status, signal, attempt);
      if (attempt === 1 && verdict.retryable && Date.now() < deadline) continue;
      const error = new CuratedEventsUnavailableError(reason, failure);
      // Only bounded, allowlisted fields are exposed for telemetry. Never log
      // raw provider messages, headers, URLs or credentials here.
      error.diagnostics = verdict.diagnostics;
      error.message += " " + JSON.stringify(verdict.diagnostics);
      throw error;
    }
    try {
      if (data === null) {
        const overlay = floridaPulseOverlayLiveRow(slug, today, now);
        return overlay ? reviewedEventRow(overlay) : null;
      }
      checkedEventRows([data]);
      if (!DISPLAYABLE_STATUS.has(data.event_status)) return null;
      if (!eventCalledOff(data) && floridaPulseCruiseEnded(data, now)) return null;
      // /florida-events/[slug] is the Florida-branded single-event page — a
      // non-Florida row is an honest 404 here, not a display bug elsewhere.
      // See isFloridaEvent below for why this lives here and not in isTrusted.
      if (!isFloridaEvent(data)) return null;
      const row = reviewedEventRow(data);
      if (row.event_id === GASPARILLA_PIRATE_FEST_2027) return { ...row, ...GASPARILLA_2027_COPY };
      return row;
    } catch (error) {
      if (error instanceof CuratedEventsUnavailableError) throw error;
      curatedReadFail("query-threw", error);
    }
  }
}

/**
 * The stored status of one wf_events row, even when the page hides it (a
 * canceled or postponed row is not displayable, so fetchCuratedEventBySlug
 * returns null for it). Only GET /api/events/reminder asks, to answer 410 for
 * a called-off event instead of 404. A failed read is null: the caller then
 * reports "no such event", never a guessed status.
 */
export async function fetchCuratedEventStatusBySlug(slug, { db: dbOverride } = {}) {
  if (isSsgBuild() || !slug) return null;
  const reader = dbOverride !== undefined ? dbOverride : supabase;
  if (!reader) return null;
  try {
    const { data, error } = await reader.from("wf_events").select("slug,event_status").eq("slug", slug)
      .abortSignal(AbortSignal.timeout(8000)).maybeSingle();
    if (error || !data || typeof data.event_status !== "string") return null;
    return data.event_status;
  } catch {
    return null;
  }
}

// https://gasparillapiratefest.com/pirate-fest-schedule-of-events/
const GASPARILLA_PIRATE_FEST_2027 = "gasparilla-pirate-fest-2027";
const GASPARILLA_2027_COPY = {
  card_hook: "See the free Parade of Pirates on Bayshore Boulevard, 2 to 6 p.m. Eastern Saturday, Jan. 30, 2027.",
  wayfind_verdict: "The pirate ship docks at the Tampa Convention Center at 1 p.m., before the parade.",
};

// The statewide list may have been cached before the visitor details were reviewed.
const HUB_CARD_COPY = new Map([
  ["crystal-river-manatee-season-2026", CRYSTAL_RIVER_SEASON_VISIT],
  [GASPARILLA_PIRATE_FEST_2027, GASPARILLA_2027_COPY],
]);

function hubCardCopy(event) {
  const copy = HUB_CARD_COPY.get(event.event_id);
  return copy ? { ...event, card_hook: copy.card_hook, wayfind_verdict: copy.wayfind_verdict } : event;
}

export const FLORIDA_EVENTS_HUB_EMPTY_COPY =
  "Nothing verified is coming up right now. Rather than pad this page, we have left it empty.";

/**
 * The hub's publish decision, given a completed list read.
 *
 * `ssg: true` is a skipped read (isSsgBuild), not a healthy empty. It must
 * not produce the empty-success document (empty copy + ItemList:0) that ISR
 * would then cache.
 *
 * A failed read (`ok !== true` or non-array rows) throws — the same error the
 * fetch throws — so a caller cannot launder an outage into "no events".
 */
export function floridaEventsHubPageModel(read, { now = new Date(), railKeys = [], ssg = false } = {}) {
  if (ssg) {
    return { skipped: true, empty: false, rails: [], eligible: [], numberOfItems: null };
  }
  if (!read || read.ok !== true || !Array.isArray(read.rows)) {
    curatedReadFail(read && read.reason ? read.reason : "invalid-read");
  }
  // The hub is branded "Florida Events" in its own title, metadata and
  // JSON-LD — a Chicago or a UK row filtered here can never reach a rail card
  // or the ItemList below it. See isFloridaEvent below for why this check
  // lives on the hub model rather than in isTrusted/isEligible.
  const floridaRows = read.rows.filter(isFloridaEvent);
  const ctx = { now, size: 8 };
  const rails = railKeys.map((k) => buildRail(k, floridaRows, ctx)).filter(Boolean);
  for (const rail of rails) rail.cards = rail.cards.map(hubCardCopy);
  const eligible = floridaRows.filter((e) => isEligible(e, { now }));
  return {
    skipped: false,
    empty: rails.length === 0,
    rails,
    eligible,
    numberOfItems: eligible.length,
  };
}

/* ------------------------------------------------------------- eligibility */

/**
 * MAY WAYFIND SHOW THIS EVENT AT ALL — the TRUST half, with no opinion about
 * dates. Extracted 2026-08-27 because it was being answered TWICE.
 *
 * isEligible() below asked all of it. app/api/events/fall/route.js asked only
 * the first question, inline:
 *
 *     e.event_status === "scheduled" || e.event_status === "sold_out"
 *
 * — and therefore skipped the source_tier and confidence gates entirely. The
 * rule one line down says "Tier 5 may DISCOVER an event. It may never DATE
 * one", and the AUGTOBER rail was not honouring it. Nothing had leaked, but
 * only by luck: a low-confidence row now cannot carry a date at all (the
 * wf_events_low_confidence_has_no_dates constraint, added the same day), so
 * the fall rail's own date law happened to refuse them. A tier-5 row with a
 * medium date would have gone straight through.
 *
 * The two surfaces genuinely need DIFFERENT date laws — the fall rail has an
 * open-run concept (end_date null stays visible OPEN_RUN_DAYS from its start;
 * lib/fallPool) that a dated calendar must not have. So the date question stays
 * split and the TRUST question becomes one function that both call.
 */
export function isTrusted(e) {
  if (!e) return false;
  if (!DISPLAYABLE_STATUS.has(e.event_status)) return false;
  // Called off through its tickets alone (the daily ticket sweep never edits event_status).
  if (eventCalledOff(e)) return false;
  // Tier 5 (creator/social) may DISCOVER an event. It may never DATE one.
  if (!e.source_tier || e.source_tier > 4) return false;
  if (!e.verification_confidence || e.verification_confidence === "low") return false;
  // A card with no hook is a calendar row, and we do not ship calendar rows.
  if (!e.card_hook || !e.city) return false;
  return true;
}

// v8.84 — THE FIVE-HOUR HOLE, found on the night a partner was open.
//
// `new Date(`${end}T23:59:59`)` has no timezone suffix, so JS parses it in the
// SERVER's zone. Vercel runs UTC. So an event ending 2026-08-29 expired at
// 2026-08-29T23:59:59Z — which is 7:59 PM EASTERN, the venue's own clock.
//
// Measured against a live partner: the Möbius Sarasota Night Market runs
// 7pm–1am on Aug 28 AND Aug 29. Under the old line it dropped out of the feed
// at 7:59 PM ET on night two — 59 minutes after their doors opened — and
// stayed gone for the remaining five hours, which is exactly the window when
// somebody asking "what's on tonight" converts. The event page stayed up; the
// discovery path that leads to it did not.
//
// This is the trap CLAUDE.md documents by name ("that's UTC and drops
// tonight's events after ~8 PM ET"), in a shape the grep for
// `toISOString().slice(0,10)` does not catch.
//
// The fix is not a better Date: it is not comparing Dates at all. Both sides
// are ET calendar days as "YYYY-MM-DD" strings, and a lexicographic compare of
// those is timezone-free and exact. lib/siteTime.js is the ONE clock.
//
// KNOWN AND DELIBERATE: an event running past midnight (this one closes at
// 1am) still drops when the ET date rolls. "Last night's event" is a different
// question from "is this event over", and answering it needs end_time, which
// most rows do not carry. The five-hour hole is the bug; the 60 minutes after
// midnight is a refinement, and inventing an end_time we do not have would be
// the unfalsifiable claim this codebase refuses to make.
//
// ONE EXCEPTION (2026-12-31): a New Year's Eve night stored as Dec 31 to Jan 1
// ends at its own close, not on the evening of Jan 1 (lib/overnightRun.js).
export function isEligible(e, { now = new Date() } = {}) {
  if (!isTrusted(e)) return false;
  const end = e.end_date || e.start_date;
  if (!end) return false;
  if (String(end) < siteTodayStr(now)) return false;
  // Last night's party is not upcoming: a Dec 31 to Jan 1 night ends at its own close.
  return !overnightNightIsOver(e, now);
}

// 2026-09-06 — THE MISSING GEOGRAPHY GATE. isTrusted/isEligible check status,
// source_tier, verification_confidence, card_hook and city — nothing here
// ever checked STATE. wf_events.state defaults to 'FL' in Postgres, so almost
// every row already carries it; nothing stopped a Chicago or a UK row from
// being trusted and eligible and landing on a hub whose own metadata,
// headline and JSON-LD all say "Florida Events".
//
// Deliberately NOT folded into isTrusted/isEligible: those two are shared by
// app/api/events/route.js and app/api/events/fall/route.js, which both serve
// an arbitrary lat/lng anywhere and already gate distance themselves
// (CURATED_REACH_MI, FALL_RAIL_RADIUS_MI) — for those, a "Florida-only" row
// is not a defect, it is the whole curated inventory. Baking a Florida check
// into the shared trust predicate would silently start dropping legitimately
// nearby rows for a reader standing outside Florida's bounding box, which
// those two routes never asked for. The gate belongs on the two surfaces that
// actually claim to be Florida: the hub (floridaEventsHubPageModel) and the
// single-event page (fetchCuratedEventBySlug), both above.
//
// state IS TRUSTED WHEN PRESENT. A null-state row predates the column's 'FL'
// default (a real, if rare, legacy shape) and must not be silently dropped —
// so a null state falls back to Florida's own bounding box against the row's
// coordinates. A row with neither a state nor coordinates cannot be placed on
// the map at all, and is rejected rather than guessed onto it.
const FLORIDA_BBOX = { minLat: 24.3, maxLat: 31.1, minLng: -87.7, maxLng: -79.7 };

// 2026-11-25 (owner, Search Console): 447 event URLs answered "page not
// found" once their event finished (event_status "completed"), throwing away
// the ranking that would carry next year's edition. The event page now keeps
// an ended listing live. Read ONLY after the normal read missed, so a live
// event never takes this path. A failed read returns null (the page then
// 404s as before); it never invents a row.
export const ENDED_STATUS = new Set(["completed"]);
export async function fetchEndedEventBySlug(slug, { db: dbOverride, today, now } = {}) {
  if (isSsgBuild() || !slug) return null;
  const reader = dbOverride !== undefined ? dbOverride : supabase;
  if (!reader) return null;
  try {
    const { data, error } = await reader.from("wf_events").select(EVENT_COLUMNS).eq("slug", slug)
      .abortSignal(AbortSignal.timeout(6000)).retry(false).maybeSingle();
    // Only a missing catalog row (or a failed read) falls back to the overlay.
    // An existing row owns its status and schedule, including any corrections
    // to the sailing's return time.
    if (error || !data) return floridaPulseOverlayEndedRow(slug, today, now);
    if (!isFloridaEvent(data)) return null;
    if (ENDED_STATUS.has(data.event_status)) return data;
    if (DISPLAYABLE_STATUS.has(data.event_status) && !eventCalledOff(data) && floridaPulseCruiseEnded(data, now)) {
      return { ...data, event_status: "completed" };
    }
    return null;
  } catch {
    return floridaPulseOverlayEndedRow(slug, today, now);
  }
}

// 2026-12-05 (SEO engine, Search Console): an event the organizer called off
// (event_status "cancelled" or "postponed", set only by the event truth
// system) answered "page not found" while people still searched for it, e.g.
// sanford-holiday-parade-of-lights-2026 (454 impressions in 28 days, parade
// date Dec 12). The page now stays and says it was called off. Same contract
// as fetchEndedEventBySlug: read only after the normal read missed, a failed
// read returns null, it never invents a row or a status.
export const CALLED_OFF_STATUS = new Set(["cancelled", "canceled", "postponed", "rescheduled"]);
export async function fetchCalledOffEventBySlug(slug, { db: dbOverride } = {}) {
  if (isSsgBuild() || !slug) return null;
  const reader = dbOverride !== undefined ? dbOverride : supabase;
  if (!reader) return null;
  try {
    const { data, error } = await reader.from("wf_events").select(EVENT_COLUMNS).eq("slug", slug)
      .abortSignal(AbortSignal.timeout(6000)).retry(false).maybeSingle();
    if (error || !data || !CALLED_OFF_STATUS.has(data.event_status) || !isFloridaEvent(data)) return null;
    return data;
  } catch {
    return null;
  }
}

// The next scheduled edition of the same series, when one is listed: an ended
// page then answers a permanent redirect to it.
export async function fetchNextEditionSlug(e, { db: dbOverride } = {}) {
  if (!e || !e.event_series_id) return null;
  const reader = dbOverride !== undefined ? dbOverride : supabase;
  if (!reader) return null;
  try {
    let q = reader.from("wf_events").select("slug,start_date,event_status,ticket_status,state").eq("event_series_id", e.event_series_id)
      .in("event_status", [...DISPLAYABLE_STATUS]).neq("slug", e.slug);
    if (e.start_date) q = q.gt("start_date", e.start_date);
    const { data, error } = await q.order("start_date", { ascending: true }).limit(5).abortSignal(AbortSignal.timeout(4000)).retry(false);
    if (error || !Array.isArray(data)) return null;
    return data.find((row) => row && row.slug && eventStillOn(row))?.slug || null;
  } catch {
    return null;
  }
}

export function isFloridaEvent(e) {
  if (!e) return false;
  if (e.state != null && String(e.state).trim() !== "") {
    const state = String(e.state).trim().toUpperCase();
    return state === "FL" || state === "FLORIDA";
  }
  if (e.lat == null || e.lng == null) return false;
  const lat = Number(e.lat), lng = Number(e.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= FLORIDA_BBOX.minLat && lat <= FLORIDA_BBOX.maxLat &&
    lng >= FLORIDA_BBOX.minLng && lng <= FLORIDA_BBOX.maxLng;
}

/* ----------------------------------------------------------------- ranking */

const MI_PER_DEG = 69;

export function distanceMi(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const dx = (a.lng - b.lng) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const dy = a.lat - b.lat;
  return Math.sqrt(dx * dx + dy * dy) * MI_PER_DEG;
}

// Same correction as isEligible directly above, and it matters for the same
// reason: `daysUntil` returning 0 is what marks an event as HAPPENING NOW, so
// under the server-local parse a two-night event stopped reading as "tonight"
// at 7:59 PM ET on its own second night and started reading as a past event.
// The in-progress test is a calendar-day containment test in ET; only the
// countdown for a FUTURE event needs arithmetic, and that is done on ET
// midnights so a UTC evening cannot shift it by a day.
export function daysUntil(e, now = new Date()) {
  const today = siteTodayStr(now);
  const start = String(e.start_date || "");
  const end = String(e.end_date || e.start_date || "");
  if (!start) return null;
  if (start <= today && today <= end) return 0;      // in progress, venue-local
  const [ty, tm, td] = today.split("-").map(Number);
  const [sy, sm, sd] = start.split("-").map(Number);
  return Math.round((Date.UTC(sy, sm - 1, sd) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

/**
 * Popularity is deliberately the smallest real weight. Ranking by popularity
 * produces Disney, Universal, Busch Gardens, repeat forever — a directory,
 * not discovery.
 */
export function scoreEvent(e, ctx = {}) {
  const now = ctx.now || new Date();
  const d = daysUntil(e, now);

  let urgency;
  if (d <= 0) urgency = 10;
  else if (d <= 14) urgency = 10 - (d / 14) * 2;
  else if (d <= 60) urgency = 8 - ((d - 14) / 46) * 4;
  else if (d <= 180) urgency = 4 - ((d - 60) / 120) * 3;
  else urgency = 1;

  const mi = ctx.lat != null ? distanceMi(e, ctx) : null;
  const proximity = mi == null ? 5 : mi <= 60 ? 10 : mi >= 250 ? 0 : 10 * (1 - (mi - 60) / 190);

  const verifiedDaysAgo = e.last_verified_at
    ? (now - new Date(e.last_verified_at)) / 86400000 : 999;
  const freshness = verifiedDaysAgo <= 30 ? 10 : verifiedDaysAgo <= 90 ? 6 : verifiedDaysAgo <= 180 ? 3 : 0;

  const wanted = ctx.audience;
  const audienceFit = !wanted ? 5 : (e.audience || []).includes(wanted) ? 10 : 2;

  // 2026-11-03: a row the editorial pass has not reached carries the column default 0;
  // it ranks at the neutral prior, not at the bottom (lib/eventAssessment.js policy).
  return (
    urgency * 0.28 + proximity * 0.20 +
    assessedScore(e, "editorial_score") * 0.18 +
    assessedScore(e, "uniqueness_score") * 0.14 +
    assessedScore(e, "popularity_score") * 0.10 +
    freshness * 0.05 + audienceFit * 0.05
  );
}

export function rankEvents(events, ctx = {}) {
  return (events || [])
    .filter((e) => isEligible(e, ctx))
    .map((e) => ({ ...e, _score: scoreEvent(e, ctx) }))
    .sort((a, b) => b._score - a._score);
}

/* -------------------------------------------------------- rail composition */

const FAMOUS = (e) => assessedScore(e, "popularity_score") >= 8.5;
const UNEXPECTED = (e) =>
  assessedScore(e, "uniqueness_score") >= 8.5 && assessedScore(e, "popularity_score") < 8.5;

/**
 * Membership is where the discovery happens: at most two famous events, one per
 * series, and a reserved pass so high-uniqueness finds are not crowded out.
 * ORDER is then strongest-first, because the lead card has to earn the swipe.
 */
export function composeRail(ranked, { size = 8, maxFamous = 2 } = {}) {
  const out = [];
  const seenSeries = new Set();
  let famous = 0;

  const take = (e) => {
    const series = e.event_series_id || e.event_id;
    if (seenSeries.has(series)) return false;
    if (FAMOUS(e) && famous >= maxFamous) return false;
    seenSeries.add(series);
    if (FAMOUS(e)) famous++;
    out.push(e);
    return true;
  };

  for (const e of ranked) {
    if (out.length >= Math.ceil(size / 4)) break;
    if (UNEXPECTED(e)) take(e);
  }
  for (const e of ranked) {
    if (out.length >= size) break;
    take(e);
  }
  return out.slice(0, size).sort((a, b) => (b._score || 0) - (a._score || 0));
}

export const RAIL_LIBRARY = {
  "this-weekend":    { title: "Happening This Weekend", filter: (e, n) => daysUntil(e, n) <= 7 },
  "coming-up":       { title: "Coming Up", filter: (e, n) => { const d = daysUntil(e, n); return d > 7 && d <= 45; } },
  "spooky-season":   { title: "Spooky Season", subtitle: "Florida starts Halloween in August.", filter: (e) => (e.tags || []).includes("halloween") },
  "only-in-florida": { title: "Only in Florida", filter: (e) => (e.tags || []).includes("only-in-florida") },
  "live-music":      { title: "Live Music Weekends", filter: (e) => e.category === "music" },
  // v8.40 (owner, 2026-08-23) — the marquee music inventory, kept deliberately
  // separate from "live-music". That rail is `category === "music"`, which is
  // every music event we hold: a jazz holiday, a camping weekend, a city block
  // party. This one is the short list the owner named — festivals with a
  // confirmed annual recurrence, a multi-day format, an established production
  // history and real destination demand — and it is a TAG, not a category or a
  // score threshold, because "iconic" is an editorial judgement and the row
  // should say so out loud rather than have it inferred from a number that
  // drifts. Nothing enters it except by an explicit `major-music-festival` tag.
  //
  // These are STATEWIDE by design (Daytona, Panama City Beach, Miami are all
  // hundreds of miles from the home market), so this rail deliberately applies
  // no distance filter — unlike "worth-the-drive", which is the >60mi rail for
  // things a reader might actually drive to this weekend. buildRail's own
  // three-card floor still applies: the shelf does not ship on a thin list.
  "major-music-festivals": {
    title: "Florida's Major Music Festivals",
    subtitle: "The annual ones worth planning a year around.",
    filter: (e) => (e.tags || []).includes("major-music-festival"),
  },
  // v8.41 (owner, 2026-08-23) — "Florida Icons": the statewide marquee events a
  // visitor plans a whole trip around. Like major-music-festivals it is a TAG,
  // not a category, because "iconic" is an editorial judgement — but unlike it
  // this shelf spans every category (a NASCAR race, a global art fair, a tennis
  // Masters, four Disney festivals, a pirate invasion). Two properties set it
  // apart: it is STATEWIDE (no proximity gate), and it RAISES the two-famous cap
  // — nearly every tagged row is a household name, so composeRail's default
  // would collapse a twelve-strong shelf to a handful. Unannounced icons (a
  // Disney festival Disney has not dated yet) carry the tag but stay invisible
  // until isEligible clears them, exactly like the unannounced music rows.
  "florida-icons": {
    title: "Florida Icons",
    subtitle: "The events people plan a whole year around.",
    maxFamous: 8,
    filter: (e) => (e.tags || []).includes("florida-icon"),
  },
  // ── FALL IS CALLING 🍂 (v8.47, owner 2026-08-23) ─────────────────────────
  // The owner's ask, verbatim: "this should absolutely become a dedicated
  // Wayfind fall collection, not just random places… Pumpkin Season, Halloween
  // Nights, Family Fall, Fall Date Night, and Worth the Drive."
  //
  // WHY FIVE SHELVES AND NOT ONE TAG. `spooky-season` already exists and is
  // deliberately broad (`tags.includes("halloween")`) — it answers "is it
  // Halloween season". It cannot answer the question a reader actually arrives
  // with, which is never "show me Halloween" but "what do I do with the kids
  // on Saturday" or "where do we go without them". Fantasy Fest and Mickey's
  // Not-So-Scary both carry `halloween` and belong on opposite shelves; one
  // rail that holds both is one rail nobody can act on.
  //
  // AUDIENCE IS THE SPLIT, NOT SCARINESS. `scary` marks the haunt product;
  // `audience` marks who the row is FOR, and it is already populated on every
  // curated row. Family Fall and Fall Date Night read audience; Halloween
  // Nights reads the haunt signal. A row with no audience appears on neither
  // of the two audience shelves rather than on both — an omission is not a
  // licence to guess who a night is for.
  //
  // SEASONAL BY CONSTRUCTION. Every filter is a tag test, so these shelves
  // empty themselves in December without a date rule to maintain, and
  // buildRail's three-card floor already stops a thin shelf from shipping.
  // `worth-the-drive` is the fifth shelf and is NOT redefined here — it
  // already exists as the >60mi rail and applies to fall rows unchanged.
  "pumpkin-season": {
    title: "Pumpkin Season",
    subtitle: "Patches, hayrides and farm festivals — the ones that actually grow them.",
    filter: (e) => { const t = e.tags || []; return t.includes("pumpkins") || (t.includes("fall") && (t.includes("farm") || t.includes("harvest"))); },
  },
  "halloween-nights": {
    title: "Halloween Nights",
    subtitle: "The haunts, after dark. Not for the faint-hearted or the small.",
    filter: (e) => { const t = e.tags || []; return t.includes("halloween") && (t.includes("scary") || t.includes("nightlife")); },
  },
  "family-fall": {
    title: "Family Fall",
    subtitle: "Costumes, candy and no nightmares afterwards.",
    filter: (e) => { const t = e.tags || []; return (t.includes("halloween") || t.includes("fall") || t.includes("pumpkins")) && (e.audience || []).includes("families"); },
  },
  "fall-date-night": {
    title: "Fall Date Night",
    subtitle: "Sweater weather, Florida-style — leave the kids at home.",
    filter: (e) => { const t = e.tags || []; return (t.includes("halloween") || t.includes("fall")) && (e.audience || []).includes("couples"); },
  },
  "bring-the-kids":  { title: "Bring the Kids", filter: (e) => (e.audience || []).includes("families") },
  "date-night":      { title: "Date Night", filter: (e) => (e.audience || []).includes("couples") },
  "free-this-week":  { title: "Free This Weekend", filter: (e, n) => e.is_free === true && daysUntil(e, n) <= 7 },
  "worth-the-drive": { title: "Worth the Drive", filter: (e, _n, ctx) => { const mi = distanceMi(e, ctx); return mi != null && mi > 60; } },
  "food-festivals":  { title: "Food Festivals Worth Arriving Hungry For", filter: (e) => e.category === "food" },
};

export function buildRail(key, events, ctx = {}) {
  const def = RAIL_LIBRARY[key];
  if (!def) return null;
  const now = ctx.now || new Date();
  const pool = (events || []).filter((e) => isEligible(e, ctx) && def.filter(e, now, ctx));
  // A rail may raise the two-famous cap (composeRail's default). Only a
  // dedicated marquee shelf should: "florida-icons" is nearly all household
  // names, so the default would ration a twelve-strong shelf down to a handful.
  // Every other rail omits maxFamous and keeps the default, so this changes
  // nothing for them.
  const cards = composeRail(rankEvents(pool, ctx), { size: ctx.size || 8, maxFamous: def.maxFamous });
  if (cards.length < 3) return null; // never ship a shelf
  return { key, title: def.title, subtitle: def.subtitle || null, cards };
}

/* ------------------------------------------------- the live events feed */
//
// WHY THIS SECTION EXISTS (2026-08-21, owner: "wire this card into the events
// we have from the schedule"). The home rail's only supplier was the live
// aggregator, and per the 2026-08-20 upstream audit SerpApi returns ZERO for
// Bradenton, Tampa AND Orlando. Meanwhile eighteen hand-verified, Tier-1,
// hook-carrying events sat in wf_events reaching nothing but /florida-events —
// including two Disney parties with live ticket URLs. The rail was not
// mis-styled or mis-placed. It was starved next to a full pantry.
//
// So the curated set joins the feed AS ONE MORE PROVIDER (the same way creator
// picks did in v6.96d) rather than as a parallel path. That way it inherits
// app/api/events' validation, cross-provider dedup, proximity guard,
// destination check and cap, and the home rail keeps ONE definition of what an
// event is. Nothing here bypasses a rule; it supplies rows to the rules.

export const CURATED_SOURCE = "Wayfind curated";

// A dated one-off earns a longer drive than a restaurant does. The product
// already says so in its own numbers — DRIVE_REACH_MI for the drive rail,
// EVENTS_NEAR_MI = 40 for ticketed venues — and Gasparilla is a Tampa event a
// Parrish reader absolutely wants to know about. 60 miles is the reach; the
// card still names the city and the distance, so it can never read as
// round-the-corner. lib/eventsPipeline.js honours this per-event.
export const CURATED_REACH_MI = 60;

// category -> the `segment` string app/home.js's eventSegmentMeta reads.
// "music" must land on Concert and "arts" on Theater so those rows join the
// ticketed buckets; everything else deliberately falls through to
// eventSegmentMeta's last branch, which keeps the word itself as the chip
// label. That is why these are Capitalised words and not "Other": a card that
// says HALLOWEEN is more useful than one that says OTHER, and it is true.
const SEGMENT_BY_CATEGORY = Object.freeze({
  music: "Music",
  arts: "Arts & Theatre",
  festival: "Festival",
  halloween: "Halloween",
  holiday: "Holiday",
  seasonal: "Seasonal",
  food: "Food",
});

// ONE PRICE LAW FOR CARD AND PAGE (2026-10-08). The card used to print
// "$0–$117" and the event page "From $0 · check fees" for the same row, both
// implying a free experience because one ticket tier cost $0. Both now read
// eventCostSummary (lib/eventVisitFacts.js), which words the offer from the
// row's source-supported admission_offer and never turns a $0 tier into
// "free" on its own.
function priceLabel(e) {
  return eventCostSummary(e);
}

// TICKETED IS A CLAIM, SO IT IS ONLY MADE ON EVIDENCE. app/home.js's eventCTA
// prints "Get tickets ↗" the moment this is true, so it is set only when we
// hold a ticket URL or a real price. An event we know is free is explicitly
// false ("View details ↗"); everything else is left undefined, which is the
// same honest fallback. Nights of Lights must never wear a ticket button.
function ticketedFlag(e) {
  if (e.is_free === true) return false;
  if (e.official_ticket_url || e.price_min != null) return true;
  return undefined;
}

/**
 * One curated row -> the feed-event shape every event surface already speaks.
 * Pure: no clock, no network, no Supabase. scripts/check-curated-events.mjs
 * executes it.
 */
export function curatedToFeedEvent(row) {
  if (!row || !row.slug || !row.start_date) return null;
  const name = row.short_title || row.event_name;
  if (!name) return null;
  // VENUE PHOTO RUNG (2026-10-14). A verified event with its own Google place_id
  // but no hero_image used to ship image "" here, while the fall route and the
  // /florida-events pages already derive the venue's photo at serve time (live
  // audit: 442 of 721 curated feed events had no image). Same derivation, not
  // a second one: lib/eventPageImage.eventVenueImageSrc (registry place_id,
  // FALL_EVENT_IMAGE_HOLDS, exact place_id only, isGooglePlaceId so a slug can
  // never become /api/photo, #1790). An existing hero_image is never replaced,
  // and a derived photo is flagged as a VENUE photo so the card never implies
  // it shows the event.
  const hero = String(row.hero_image || "").trim();
  const venuePhoto = hero ? "" : eventVenueImageSrc(row);
  const venuePhotoDerived = !!venuePhoto;
  const feedImage = hero ? row.hero_image : venuePhoto;
  const feedImageIsVenue = eventImageIsVenue(
    venuePhotoDerived ? { ...row, image_is_venue: true } : row,
    feedImage,
  );
  // TicketNetwork venue rung (2026-10-22, affiliate leak closure): an event
  // with no event-ticket deal whose VENUE is a hand-verified TicketNetwork
  // pick (lib/placePartnerPicks.js, e.g. Van Wezel) routes its ticket URL
  // through the existing /api/commerce/go TicketNetwork provider (CJ-tracked)
  // instead of the bare official page. Exact venue-name match only — no
  // search destination is invented for events at unverified venues, and an
  // event-ticket deal above always wins.
  const dealEntry = eventTicketDeal(row.event_id);
  const venuePick = !dealEntry ? placePartnerPick({ name: row.venue || "" }) : null;
  const tnVenue = venuePick && venuePick.provider === "ticketnetwork" ? venuePick : null;
  const tnHref = tnVenue
    ? commerceHref({ provider: "ticketnetwork", offerId: tnVenue.offerId, surface: "events_feed", contentId: row.event_id })
    : null;
  return {
    id: "wfc:" + row.event_id,
    name,
    // The rail card's title is the SHORT title; the editorial hook is the
    // one line a calendar cannot have, and it travels to the event page.
    date: row.start_date,
    time: row.start_time || "",
    endDate: row.end_date || null,
    endTime: row.end_time || "",
    timezone: row.timezone || null,
    county: row.county || null,
    venue: row.venue || "",
    city: row.city || "",
    state: row.state || "",
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
    // Carried so map surfaces can refuse to draw a coarse pin (lib/eventLocation.js).
    locationPrecision: isApproximateLocation(row) ? "approximate" : null,
    segment: SEGMENT_BY_CATEGORY[String(row.category || "").toLowerCase()] || "",
    genre: row.subcategory ? String(row.subcategory).replace(/-/g, " ") : "",
    price: priceLabel(row),
    // GLOBAL affiliate deep link (owner, 2026-09-03): when an affiliate sells
    // the way into this event (lib/eventTicketDeals.js — the event's own
    // ticket, or park admission only when the event is included with it), the
    // feed's ticket URL is /api/commerce/go for that deal, so the Events grid,
    // the map preview and the venue sheet all earn the same click the fall
    // rail does. The official page survives as officialUrl.
    ticketed: dealEntry ? true : tnHref ? true : ticketedFlag(row),
    url: eventTicketHref(row.event_id, { surface: "events_feed" }) || tnHref || eventOutboundUrl(row),
    officialUrl: eventOutboundUrl(row),
    // via NAMES THE MERCHANT THE ENTRY ACTUALLY SELLS THROUGH — never a
    // hardcoded UT constant. 2026-09-15: an included-with-admission event at a
    // Tiqets/Klook-only merchant (lib/eventTicketDeals.js "zoo-boo-zoo-miami-
    // 2026") must read "Tickets · Tiqets", not silently claim Undercover
    // Tourist sold it.
    ticketVia: VIA_BY_PROVIDER[dealEntry?.provider] || (tnVenue ? tnVenue.merchant : ""),
    ticketProduct: dealEntry?.product || (tnVenue ? tnVenue.product || "" : ""),
    image: feedImage,
    imageIsVenue: feedImageIsVenue,
    // The organizer's own "Sold Out" may arrive as ticket_status (the daily sweep, or a
    // checked research correction): list cards then say "Sold out", never "Select a time".
    status: noSaleKind(row) === "sold_out" ? "sold_out" : "scheduled",
    // Never civic: civic rows are excluded from the home surface entirely
    // (lib/frontEvents.js), and these are exactly what the owner asked to see
    // there. They are also not a business's own calendar.
    civic: false,
    source: CURATED_SOURCE,
    curated: true,
    // Fall/Halloween flag for the Events tab "Fall and Halloween" filter (the
    // same isFallEvent law the fall rail uses). Boolean, never undefined.
    fall: isFallEvent(row),
    // The Events tab "Fall and Halloween" filter needs the THEME, not just the
    // season tag (lib/fallTheme.js). Boolean, never undefined.
    fallTheme: isFallThemedEvent(row),
    // Select-night runs (haunts, tours) are not open every day between start
    // and end; the date strip must not claim they are.
    selectNights: row.select_nights === true,
    // The exact verified days of a select-dates run (lib/eventOccurrences.js),
    // so the date strip files it under each real day and no day in between.
    occurrences: occurrenceDatesFor(row),
    // The note's day rule (lib/scheduleNoteDays.js compactDayRule): a continuous run whose
    // note says "Thursdays to Sundays" or "closed weekdays" is never filed under a closed day.
    dayRule: occurrenceDatesFor(row) ? null : compactDayRule(row),
    popularity_score: row.popularity_score ?? null,
    // Trending Now (2026-11-05): the scout's `wf-trending` / `trend-<rail>`
    // tags ride to the client so lib/posterEvents.js can lead each shelf with
    // the verified trends and pin a row to the shelf the scout chose.
    tags: Array.isArray(row.tags) ? row.tags.map((t) => String(t)) : [],
    curatedSlug: row.slug,
    hook: row.card_hook || "",
    scheduleNote: row.schedule_note || "",
    visitFacts: { visit_source_url: row.visit_source_url, hero_image: row.hero_image, image_is_venue: row.image_is_venue === true || row.hero_image_kind === "venue" || venuePhotoDerived, photoAttr: row.photoAttr, photoAttrHref: row.photoAttrHref, place_id: row.place_id, venue: row.venue, event_name: row.event_name, start_date: row.start_date, end_date: row.end_date, start_time: row.start_time, end_time: row.end_time, timezone: row.timezone, county: row.county, state: row.state, lat: row.lat != null ? Number(row.lat) : null, lng: row.lng != null ? Number(row.lng) : null, occurrence_dates: occurrenceDatesFor(row) || row.occurrence_dates, select_nights: row.select_nights, schedule_note: row.schedule_note, visit_schedule: row.visit_schedule, visit_cost: row.visit_cost, visit_restrictions: row.visit_restrictions, minimum_age: row.minimum_age, is_free: row.is_free, price_min: row.price_min },
    reachMi: CURATED_REACH_MI,
  };
}

/** Every eligible curated row, mapped, nearest-usable-first by date. */
export function curatedFeedEvents(rows, { now, today } = {}) {
  const effectiveNow = now !== undefined ? now : (typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? new Date(`${today}T12:00:00Z`) : new Date());
  return (rows || [])
    .filter((e) => isEligible(e, { now: effectiveNow }))
    .map(curatedToFeedEvent)
    .filter(Boolean);
}

/* ----------------------------------------------------------------- JSON-LD */

const SCHEMA_STATUS = {
  scheduled: "https://schema.org/EventScheduled",
  postponed: "https://schema.org/EventPostponed",
  cancelled: "https://schema.org/EventCancelled",
  canceled: "https://schema.org/EventCancelled",
  rescheduled: "https://schema.org/EventRescheduled",
  sold_out:  "https://schema.org/EventScheduled",
};

// Sitemap rows for the single-event pages: only rows /florida-events/[slug]
// would actually render (upcoming + trusted + Florida), lastmod = the row's
// own last verification or the shared page's last change, whichever is later,
// never request time.
export function floridaEventSitemapRows(rows, siteUrl = "https://www.gowayfind.com", { now = new Date() } = {}) {
  const seen = new Set();
  const out = [];
  for (const e of rows || []) {
    if (!e || !e.slug || seen.has(e.slug)) continue;
    if (!isEligible(e, { now }) || !isFloridaEvent(e)) continue;
    seen.add(e.slug);
    const row = { url: `${siteUrl}/florida-events/${encodeURIComponent(e.slug)}` };
    // 2026-12-05: the later of the row's last check and the day the shared
    // event page last changed for every event (lib/eventPageUpdated.js).
    const t = eventPageLastModified(e.last_verified_at || null);
    if (t) row.lastModified = t;
    out.push(row);
  }
  return out;
}

// Conservative extractor for a verified numeric admission floor from a
// researched paid price note that the event page visibly displays
// (christmas_price_line). Never guesses or reads uncertain, resale, estimate,
// donation, merchandise, or time-expired tiers as a current offer price.
const NO_SCHEMA_PRICE_RX = /resale|third party|third-party|unannounced|not announced|not stated|not read|not yet|estimate|last year|prior|coming soon|varies\s*$|stale|\babout\b|suggested donation|optional donation|per cup|tasting menu|trees? from|wristband|cookie tin|free with a charity donation|walk through the tree free|tourism blog|early bird|november only|until\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
const ADDON_AFTER_PRICE_RX = /^\s*(?:booking|service|parking|fee|ride|wristband|tax|processing|deposit|surcharge)/i;
const NOTE_PRICE_RX = /(?:\$\s?(\d{1,4}(?:,\d{3})*(?:\.\d{1,2})?)|\b(\d{1,4}(?:\.\d{1,2})?)\s*USD\b)(?!\d)/gi;

export function verifiedPaidNotePrice(e) {
  if (!e || e.price_kind !== "paid" || e.is_free === true) return null;
  const note = String(e.price_note || "").trim();
  if (!note || NO_SCHEMA_PRICE_RX.test(note)) return null;
  // Strip trailing "+ tax" / "plus $4 booking fee" without splitting "13+" / "21+".
  const head = note.split(/\bplus\b|\s\+\s/i)[0];
  const figures = [];
  for (const m of head.matchAll(NOTE_PRICE_RX)) {
    if (ADDON_AFTER_PRICE_RX.test(head.slice(m.index + m[0].length))) continue;
    const raw = (m[1] || m[2] || "").replace(/,/g, "");
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) figures.push(value);
  }
  if (!figures.length) return null;
  figures.sort((a, b) => a - b);
  const low = figures[0];
  return low % 1 === 0 ? String(low) : low.toFixed(2);
}

// Specific organizer names only: reject blanks, placeholders, and generic
// aggregator/promoter labels so Search Console never flags nameless or bogus
// organizers (2026-12-04 rule: Event structured data without nameless organizers).
const GENERIC_ORGANIZER_RX = /^(?:unknown|tbd|tba|n\/a|none|null|undefined|unannounced|various|multiple|private|anonymous|wayfind|gowayfind|organizer|organizers|event organizer|event promoter|local|local organizers?|community|community organizers?|eventbrite|ticketmaster|stubhub|vivid seats|seatgeek|facebook|instagram|meetup|allevents|events1000)$/i;
const GENERIC_ORGANIZER_PHRASE_RX = /\b(?:event promoter|local organizers?|community organizers?|eventbrite organizer)\b|\((?:organizer|eventbrite|discover [^)]*listing|registration via [^)]*)\)/i;
const AGGREGATOR_ORGANIZER_HOSTS = new Set([
  "events1000.com", "allevents.in", "eventbrite.com", "facebook.com",
  "instagram.com", "meetup.com", "concertnear.me", "festivalnet.com",
  "patch.com", "ticketmaster.com", "livenation.com", "stubhub.com",
  "seatgeek.com", "vividseats.com", "eventeny.com",
]);

export function validEventOrganizerName(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2) return null;
  if (GENERIC_ORGANIZER_RX.test(cleaned) || GENERIC_ORGANIZER_PHRASE_RX.test(cleaned)) return null;
  return cleaned;
}

function isAggregatorOrganizerUrl(url) {
  if (!/^https:\/\//i.test(String(url || ""))) return true;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (AGGREGATOR_ORGANIZER_HOSTS.has(host)) return true;
    for (const h of AGGREGATOR_ORGANIZER_HOSTS) {
      if (host.endsWith("." + h)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function eventJsonLd(e, { siteUrl = "https://www.gowayfind.com", now = new Date(), today = siteTodayStr(now) } = {}) {
  if (!e || !DISPLAYABLE_STATUS.has(e.event_status) || e.season_undated === true) return null;

  // date-only unless we hold a real time. No branch here can invent one. A
  // real time carries the UTC offset of THIS event's place on THIS date
  // (lib/eventTime.js eventJsonLdDates) so Pensacola (Central) and Miami
  // (Eastern) 7 PM shows are different instants.
  // A run whose closing date is not published gets no endDate at all (never
  // the start day reused): the research flag, or an open run note on the row.
  const openEnd = !e.end_date && (e.closing_unannounced === true || eventIsOpenRun(e));
  const { startDate, endDate } = eventJsonLdDates(e, { openEnd });
  if (!startDate) return null;

  const origin = String(siteUrl || "https://www.gowayfind.com").replace(/\/+$/, "");
  const node = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.event_name,
    startDate,
    endDate,
    eventStatus: SCHEMA_STATUS[e.event_status] || SCHEMA_STATUS.scheduled,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description: e.editorial_summary || e.card_hook || undefined,
    url: `${origin}/florida-events/${e.slug}`,
    location: {
      "@type": "Place",
      name: e.venue || e.city,
      address: {
        "@type": "PostalAddress",
        streetAddress: e.address || undefined,
        addressLocality: e.city,
        addressRegion: e.state || "FL",
        addressCountry: "US",
      },
    },
  };
  // An approximate (city-level) pin is not the venue: keep the address, drop geo.
  if (eventMapPoint(e)) {
    node.location.geo = { "@type": "GeoCoordinates", latitude: e.lat, longitude: e.lng };
  }
  // IMAGES. schema.org requires ABSOLUTE https urls, and hero_image is now often an
  // owned, same-origin path (/events/...) rather than a remote proxy URL — a
  // relative value here would emit structured data Google silently drops.
  // Owned photos (lib/eventPhotos.js, consent-gated) lead, because they are
  // the ones we actually hold rights to; hero_image follows as the fallback.
  const abs = (u) => {
    const v = String(u || "").trim();
    if (!v) return null;
    // The photo proxy answers an image only to a credited page request, so a
    // /api/photo URL in structured data would be a dead (and metered) image link.
    if (v.startsWith("/api/photo") || /^https?:\/\/[^/]+\/api\/photo(\?|$)/i.test(v)) return null;
    if (/^https:\/\//i.test(v)) return v;
    return v.startsWith("/") ? origin + v : null;
  };
  const shots = eventPhotos(e.event_id);
  const imgs = [];
  if (shots) {
    if (shots.hero) imgs.push(abs(shots.hero.src));
    for (const p of shots.photos) imgs.push(abs(p.src));
  }
  imgs.push(abs(e.hero_image));
  // LAST RESORT: Wayfind's own event card. Measured 2026-10-30, only 202 of
  // 1,326 events hold an owned photo or a hero_image, so ~1,100 event pages
  // published Event structured data with NO image at all while already
  // showing this exact card as their og:image (app/florida-events/[slug]
  // builds the same URL for openGraph/twitter).
  //
  // It qualifies on every count the rules care about: it is OURS (no consent
  // question, unlike a venue's photo), it is absolute and same-origin, it
  // answers 200 image/jpeg to an uncredited request — verified against
  // key-west-lobsterfest-2027, an event holding no image — and it is specific
  // to THIS event, rendering its own name and city rather than a stock frame.
  // It is appended, never substituted: a real photo always leads.
  if (!imgs.some(Boolean) && e.event_id) {
    const card = `${origin}/api/og/hero?kind=event&id=${encodeURIComponent(e.event_id)}`
      + `&t=${encodeURIComponent(e.event_name || "")}&cat=Event&loc=${encodeURIComponent(e.city || "")}`;
    imgs.push(card);
  }
  const uniqueImgs = [...new Set(imgs.filter(Boolean))];
  if (uniqueImgs.length) node.image = uniqueImgs;

  // 2026-09-02: schema.org gets the same gated URL the card gets. Google must
  // never be told a hijacked domain is this event's offer or organizer.
  // 2026-12-10: offers.url must be absolute https (falls back to node.url on
  // http-only or missing external links, and never emits /api/commerce/go).
  const outbound = unwrapFeverImpactLink(eventOutboundUrl(e));
  const offerUrl = /^https:\/\//i.test(outbound) ? outbound : node.url;
  const ts = normTicketStatus(e);
  const isLottery = ticketIsLottery(e);
  const isSoldOut = e.event_status === "sold_out" || ts === "sold_out" || ts === "soldout";
  const isOffSale = ts === "not_yet_on_sale" || ts === "off_sale" || ts === "offsale";
  const availability = isSoldOut
    ? "https://schema.org/SoldOut"
    : isOffSale ? null : "https://schema.org/InStock";

  // Same price law as the card (2026-10-08): "0" only when ADMISSION is free;
  // a $0 ticket tier with conditions, or an unclassified $0 floor, publishes
  // no price rather than telling search engines the event is free.
  const freeAdmission = e.is_free === true
    || e.price_kind === "free"
    || e.admission_offer === "free_admission"
    || e.admission_offer === "free_admission_paid_activities"
    || e.visit_cost?.free === true;
  // A Christmas research listing whose price the organizer has not announced
  // shows "Price not announced" on the page (christmas_price_line), so the
  // offer keeps its ticket link but states no price the page does not show
  // (SEO crawl 2026-12-04, ZOOLights Jacksonville).
  const priceShown = !(e.christmas_research_id && e.price_kind === "unannounced");
  let paidFloor = null;
  let priceCurrency = "USD";
  if (priceShown && e.price_min != null && String(e.price_min).trim() !== "") {
    const n = Number(e.price_min);
    if (Number.isFinite(n) && n > 0) paidFloor = String(n);
  }
  if (!paidFloor && priceShown && e.visit_cost && e.visit_cost.free !== true) {
    const vcCur = e.visit_cost.currency || "USD";
    const entry = e.visit_cost.entry;
    if (/^[A-Z]{3}$/.test(vcCur) && typeof entry === "number" && Number.isFinite(entry) && entry > 0) {
      paidFloor = String(entry);
      priceCurrency = vcCur;
    }
  }
  if (!paidFloor && priceShown) {
    paidFloor = verifiedPaidNotePrice(e);
  }

  // Verified bookable ticket channels matching the visible CTA on the event page:
  // organizer ticket URL, curated partner ticket deal (e.g. SeaWorld/EPCOT/Universal
  // included-with-admission park tickets), or exact matched Ticketmaster show.
  const hasTicketUrl = e.link_ok !== false && Boolean(safeUrl(e.official_ticket_url));
  const hasPartnerDeal = Boolean(
    (e.event_id && eventTicketDeal(e.event_id, today))
    || (e.slug && eventTicketDeal(e.slug, today))
    || (e.christmas_research_id && eventTicketDeal(e.christmas_research_id, today))
  );
  const hasTicketmaster = Boolean(
    (e.event_id && christmasTicketmasterUrl(e.event_id, today))
    || (e.event_id && eventTicketmasterExactUrl(e.event_id, today))
    || (e.christmas_research_id && christmasTicketmasterUrl(e.christmas_research_id, today))
  );

  if (freeAdmission) {
    node.isAccessibleForFree = true;
    if (!isLottery) {
      node.offers = {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        // Free entry does not imply stock. Keep an explicit sellout.
        ...(availability && (isSoldOut || ts !== "free") ? { availability } : {}),
        url: offerUrl,
      };
    }
  } else if (!isLottery && !floridaPulseCruiseBookingClosed(e, now) && (paidFloor != null || hasTicketUrl || hasPartnerDeal || hasTicketmaster)) {
    // 2026-11-12: availability states only what we know. A lottery entry is not
    // an offer at all (no offers node). "not_yet_on_sale"/"off_sale" publishes
    // the offer URL with no availability rather than claiming InStock; a sold-out
    // ticket status is SoldOut just like a sold-out event status.
    node.offers = {
      "@type": "Offer",
      priceCurrency,
      ...(paidFloor ? { price: paidFloor } : {}),
      ...(availability ? { availability } : {}),
      url: offerUrl,
    };
  }
  const rawOrganizerUrl = e.link_ok === false ? null : safeUrl(e.official_event_url);
  const organizerUrl = rawOrganizerUrl && !isAggregatorOrganizerUrl(rawOrganizerUrl) ? rawOrganizerUrl : null;
  // 2026-11-25 / 2026-12-04 / 2026-12-10: Google's event report asks for a real
  // organizer name. A row with no named organizer (or a generic placeholder like
  // "Unknown" / "Event promoter") publishes NO organizer (never a guessed name).
  // Aggregator listing URLs (events1000.com, eventbrite.com, etc.) are withheld
  // from organizer.url so we never claim an aggregator runs the event.
  const organizerName = validEventOrganizerName(e.organizer);
  if (organizerName) {
    node.organizer = {
      "@type": "Organization",
      name: organizerName,
      ...(organizerUrl ? { url: organizerUrl } : {}),
    };
  }
  return node;
}

/* --------------------------------------------------------------- freshness */

export function recheckIntervalDays(e, now = new Date()) {
  const d = daysUntil(e, now);
  if (d <= 7) return 1;
  if (d <= 30) return 7;
  if (d <= 90) return 14;
  return 30;
}

export function needsRecheck(e, now = new Date()) {
  if (!e.last_verified_at) return true;
  return (now - new Date(e.last_verified_at)) / 86400000 >= recheckIntervalDays(e, now);
}

/** Human date range: "Oct 16–25" / "Jan 30" / "Aug 7 – Oct 31". */
export function dateRangeLabel(e) {
  if (!e || !e.start_date) return "";
  const M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const s = e.start_date.split("-").map(Number);
  const label = (a) => `${M[a[1] - 1]} ${a[2]}`;
  if (!e.end_date || e.end_date === e.start_date) return label(s);
  const en = e.end_date.split("-").map(Number);
  // A holiday season crossing New Year must name both years, including when
  // its endpoints happen to share a month. Otherwise January looks past.
  if (s[0] !== en[0]) return `${label(s)}, ${s[0]} – ${label(en)}, ${en[0]}`;
  return s[1] === en[1] ? `${M[s[1] - 1]} ${s[2]}–${en[2]}` : `${label(s)} – ${label(en)}`;
}
