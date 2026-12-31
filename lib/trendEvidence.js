// lib/trendEvidence.js — what lets a place or an event be called "trending".
//
// THE RULE (owner, 2026-12-31: "make sure that the things that are trending are
// really trending"). An item is trending only when a DATED measurement shows
// interest in it rose this week. A hand tag, a big venue, a high score, an old
// creator video and a popularity LEVEL are none of them a rise, so none of them
// admits anything here.
//
// THE THREE MEASUREMENTS, all free:
//   visits         people who reached the event's own Wayfind page from outside
//                  Wayfind (search, social, AI or YouTube), this week against
//                  last week. It counts VISITS to our page, never searches.
//   wikipedia      reads of the place's own Wikipedia article, last 7 full days
//                  against the 7 before, and the newest 3 still ahead of the same
//                  3 weekdays. For a ticketed show or game, the article of its
//                  performer or team (lib/trendShows.js), named on the card
//   google_trends  the name itself on Google's trending searches for Florida
//
// Then the item must also be true RIGHT NOW: the evidence is fresh, it is on or
// starting soon, in range, open, a real category, has its own photo, and its
// name says nothing that is already over (lib/pastMoments.js).
//
// Pure. The collector (lib/trendEvidenceRun.js) stores the signals, the read
// route and the audit both call admitTrending(), and nothing here reads a clock
// the caller did not pass in.
import { eventPastMoments } from "./pastMoments.js";
import { eventVisitStatus } from "./eventVisitFacts.js";
import { isOperational } from "./businessStatus.js";
import { servableNow } from "./daylight.js";
import { isFloridaVenue } from "./floridaVenue.js";
import { NIGHT_OUT_MAX_MI } from "./nightOutIntent.js";
import { overnightNightIsOver } from "./overnightRun.js";
import { parkProblems } from "./parkCalendar.js";
import { railDistanceMi } from "./railCoverage.js";
import { siteTodayStr } from "./siteTime.js";
import { inTrendingWindow } from "./trendingRails.js";

export const TREND_DOC_KEY = "trend-evidence:v1";
export const TREND_WIKI_KEY = "trend-wiki:v1";
export const TREND_SHOWS_KEY = "trend-shows:v1";
export const TREND_RADIUS_MI = NIGHT_OUT_MAX_MI;
export const TREND_SOURCES = Object.freeze(["visits", "wikipedia", "google_trends"]);
const HOUR = 3600000;
/** A measurement older than this proves nothing about today. */
export const TREND_MAX_AGE_MS = 48 * HOUR;
/** A ticketed show is read from a list, not from its own record at every visit, so
 * a list older than this can no longer say it is still on. */
export const SHOW_MAX_AGE_MS = 5 * HOUR;

/** How big a rise has to be. `minZ` is the size of the rise against ordinary
 * week to week noise for counts that small: 6 against 2 fails, 11 against 1 passes. */
export const VISIT_RISE = Object.freeze({ minNow: 5, minGrowth: 0.25, minZ: 2 });
export const WIKI_RISE = Object.freeze({ minNow: 140, minGrowth: 0.25, minZ: 3 });
/** Teams and touring acts are read about all year and wobble every week, so one
 * has to be widely read and up by a lot more than a place does. */
export const SHOW_RISE = Object.freeze({ minNow: 700, minGrowth: 0.4, minZ: 6 });

export function riseOf(now, before) {
  const a = Number(now), b = Number(before);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a + b === 0) return { growth: 0, z: 0 };
  return { growth: b > 0 ? (a - b) / b : (a > 0 ? Infinity : 0), z: (a - b) / Math.sqrt(a + b) };
}
export function isRising(now, before, rule) {
  const { growth, z } = riseOf(now, before);
  return Number(now) >= rule.minNow && growth >= rule.minGrowth && z >= rule.minZ;
}

// ── visits ──────────────────────────────────────────────────────────────────
const OUTSIDE_RX = /(?:^|\.)(?:google\.[a-z.]{2,6}|bing\.com|yahoo\.com|duckduckgo\.com|ecosia\.org|search\.brave\.com|startpage\.com|chatgpt\.com|perplexity\.ai|facebook\.com|instagram\.com|tiktok\.com|pinterest\.[a-z.]{2,6}|reddit\.com|x\.com|t\.co|threads\.(?:net|com)|nextdoor\.com|youtube\.com)$/i;
export const isOutsideReferrer = (domain) => OUTSIDE_RX.test(String(domain || "").trim().toLowerCase());
const EVENT_PATH_RX = /^\/florida-events\/([a-z0-9][a-z0-9-]{0,140})\/?$/;

/**
 * Distinct people per event page, this week and last week.
 * @param rows [{device_id, created_at, path, ref_domain}]
 */
export function visitCounts(rows, { nowMs, excluded = new Set() } = {}) {
  const week = 7 * 24 * HOUR;
  const bySlug = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const slug = EVENT_PATH_RX.exec(String(row?.path || ""))?.[1];
    const device = row?.device_id;
    const at = Date.parse(row?.created_at);
    if (!slug || !device || excluded.has(device) || !Number.isFinite(at) || at > nowMs || at <= nowMs - 2 * week) continue;
    if (!isOutsideReferrer(row.ref_domain)) continue;
    const entry = bySlug.get(slug) || { now: new Set(), before: new Set() };
    (at > nowMs - week ? entry.now : entry.before).add(device);
    bySlug.set(slug, entry);
  }
  return new Map([...bySlug].map(([slug, e]) => [slug, { now: e.now.size, before: e.before.size }]));
}

/** A visits signal, or null. A page younger than the two weeks compared has no
 * last week, so "0 last week" would be its publish date and not a trend. */
export function visitSignal(count, { nowMs, pageCreatedAt }) {
  const born = Date.parse(pageCreatedAt || "");
  if (!count || !Number.isFinite(born) || born > nowMs - 14 * 24 * HOUR) return null;
  if (!isRising(count.now, count.before, VISIT_RISE)) return null;
  return { source: "visits", observedAt: new Date(nowMs).toISOString() };
}

// ── wikipedia ───────────────────────────────────────────────────────────────
/** Two full weeks from the pageviews API's daily items, or null when a day is missing. */
export function wikiWeeks(items) {
  const days = (Array.isArray(items) ? items : [])
    .map((it) => ({ day: String(it?.timestamp || "").slice(0, 8), views: Number(it?.views) }))
    .filter((d) => /^\d{8}$/.test(d.day) && Number.isFinite(d.views) && d.views >= 0)
    .sort((a, b) => a.day.localeCompare(b.day)).slice(-14);
  if (days.length !== 14) return null;
  const utc = (d) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
  if (utc(days[13].day) - utc(days[0].day) !== 13 * 24 * HOUR) return null;
  const sum = (list) => list.reduce((n, d) => n + d.views, 0);
  const last = days[13].day;
  // One day carrying most of the week is a spike (a TV mention, a bot), and it
  // may already be gone. The rise has to hold without its biggest day.
  const recent = days.slice(7), peak = Math.max(...recent.map((d) => d.views));
  const prior = days.slice(0, 7), priorPeak = Math.max(...prior.map((d) => d.views));
  return {
    now: sum(recent), before: sum(prior),
    nowTrim: sum(recent) - peak, beforeTrim: sum(prior) - priorPeak,
    late: sum(recent.slice(-3)), lateBefore: sum(prior.slice(-3)),
    through: `${last.slice(0, 4)}-${last.slice(4, 6)}-${last.slice(6, 8)}`,
  };
}

/** Still up, not over: the newest three days against the same weekdays a week
 * earlier. Tim Allen's week to Dec 29, 2026 was up 47% on Christmas movies while
 * his last three days were a third below the week before. */
const stillUp = (w) => w.late > w.lateBefore * 1.1;

export function wikiSignal(weeks, { nowMs, rule = WIKI_RISE }) {
  if (!weeks || !isRising(weeks.now, weeks.before, rule) || !(weeks.nowTrim > weeks.beforeTrim * 1.15)) return null;
  // Counts stored before this rule have no last three days. The next runs read them again.
  if (weeks.late === undefined ? rule === SHOW_RISE : !stillUp(weeks)) return null;
  const through = Date.parse(weeks.through + "T23:59:59Z");
  if (!Number.isFinite(through) || nowMs - through > 4 * 24 * HOUR) return null;
  return {
    source: "wikipedia", through: weeks.through,
    growthPct: Math.round(((weeks.now - weeks.before) / weeks.before) * 100),
    observedAt: null, // set by the collector to the time the count was read
  };
}

// ── google trends ───────────────────────────────────────────────────────────
const NAME_NOISE = new Set(["the", "a", "an", "at", "in", "of", "and", "on", "for", "to", "park", "florida", "fl", "festival", "fest", "event", "live"]);
const GENERIC_SEARCH_RX = /\b(?:new year|nye|christmas|holiday|fireworks|thanksgiving|halloween|valentine|easter|weather|football|bowl games?)\b/i;
const words = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").match(/[a-z0-9]+/g) || [];

/** True only when a trending search IS this name, not merely inside it:
 * "florida state" must never light up "Florida State Fair". */
export function isSameName(search, name) {
  if (GENERIC_SEARCH_RX.test(String(search || ""))) return false;
  const all = (s) => words(s).filter((w) => !/^20\d\d$/.test(w));
  const q = all(search), n = all(name);
  const key = (list) => list.filter((w) => !NAME_NOISE.has(w));
  if (key(n).length < 2 || q.length < 2) return false;
  const set = new Set(q);
  return n.filter((w) => !["the", "a", "an", "at", "in", "of", "and"].includes(w)).every((w) => set.has(w))
    && q.length <= n.length + 2;
}
export function googleSignal(name, searches, { nowMs }) {
  const hit = (Array.isArray(searches) ? searches : []).find((s) => {
    const at = Date.parse(s?.pubDate || "");
    return Number.isFinite(at) && at <= nowMs + HOUR && nowMs - at <= TREND_MAX_AGE_MS && isSameName(s.title, name);
  });
  return hit ? { source: "google_trends", observedAt: new Date(Date.parse(hit.pubDate)).toISOString() } : null;
}

// ── the proof a visitor reads ───────────────────────────────────────────────
// Each line names the thing that was counted and nothing wider. A visit is not a
// search, and Wikipedia is read all over the world, so neither one may be worded
// as what people near the visitor want (reviewer, 2026-12-31).
export function proofLine(signal) {
  if (signal?.source === "google_trends") return "Trending in Florida searches";
  if (signal?.source === "wikipedia" && signal.growthPct >= 25) return `Wikipedia reads ${signal.about ? `on ${signal.about} ` : ""}up ${signal.growthPct}% this week`;
  if (signal?.source === "visits") return "Visits to its Wayfind page are up this week";
  return "";
}

/** A Ticketmaster show, which has no record of its own in our catalog. */
export const isTicketedShow = (event) => /^tm_/.test(String(event?.id || "")) && !event.curatedSlug;

// ── admission ───────────────────────────────────────────────────────────────
const finite = (v) => v !== null && v !== "" && v !== undefined && Number.isFinite(Number(v));

/** Reasons this signal is not usable right now. Empty means it is. */
export function signalProblems(signal, nowMs) {
  if (!signal || !TREND_SOURCES.includes(signal.source)) return ["no_signal"];
  const at = Date.parse(signal.observedAt || "");
  if (!Number.isFinite(at)) return ["undated_signal"];
  if (at > nowMs + HOUR) return ["undated_signal"];
  if (nowMs - at > TREND_MAX_AGE_MS) return ["old_signal"];
  return proofLine(signal) ? [] : ["no_signal"];
}

/**
 * Every reason an item may not be called trending at this moment. The ONE gate:
 * the read route serves only items with no reasons, and the audit re-runs it on
 * rows read fresh from the database.
 */
export function trendingProblems(item, { center = null, now = new Date(), radiusMi = TREND_RADIUS_MI } = {}) {
  const nowMs = now.getTime();
  const today = siteTodayStr(now);
  const out = signalProblems(item?.signal, nowMs);
  const row = item?.kind === "event" ? item.event : item?.kind === "place" ? item.place : null;
  if (!row || !String(row.name || "").trim()) return [...out, "no_item"];
  if (!finite(row.lat) || !finite(row.lng)) out.push("no_location");
  else if (!isFloridaVenue(row)) out.push("not_florida");
  else if (center && !(railDistanceMi(Number(center.lat), Number(center.lng), Number(row.lat), Number(row.lng)) <= radiusMi)) out.push("too_far");
  if (!row.hasPhoto) out.push("no_photo");
  if (item.kind === "event") {
    if (row.status !== "scheduled") out.push("not_on_sale_or_moved");
    if (!inTrendingWindow(row, today)) out.push("not_on_now_or_soon");
    const days = Array.isArray(row.occurrences) && row.occurrences.length ? row.occurrences : null;
    if (days && !days.some((d) => inTrendingWindow({ date: d }, today))) out.push("not_on_now_or_soon");
    const visit = row.visitFacts ? eventVisitStatus({ ...row.visitFacts, event_status: row.status }, now) : null;
    if (visit && (visit.expired || visit.canceled || visit.label === "Closed today")) out.push("over");
    // A New Year's Eve party stored as Dec 31 to Jan 1 is one night, not two.
    if (overnightNightIsOver({ event_name: row.name, start_date: row.date, end_date: row.endDate, start_time: row.time, end_time: row.endTime, timezone: row.timezone, ...(row.visitFacts || {}) }, now)) out.push("over");
    if (isTicketedShow(row)) {
      if (!(Date.parse(row.startsAt) > nowMs)) out.push("over");
      const age = nowMs - Date.parse(row.checkedAt);
      if (!(age >= -HOUR && age <= SHOW_MAX_AGE_MS)) out.push("on_sale_unconfirmed");
    }
    if (eventPastMoments(row, today).name.length) out.push("name_says_something_over");
  } else {
    if (!isOperational(row)) out.push("closed_for_good");
    else if (!servableNow(row, { now: nowMs })) out.push("closed_now");
    // A theme park's own calendar: a closed park gets read about more, not less.
    out.push(...parkProblems(row, item.park, { today, nowMs }));
  }
  return [...new Set(out)];
}

/** The longest a served claim may stay on a screen. The measuring job runs twice
 * an hour, so nothing on an open page may outlive one round of it. */
export const PROOF_SCREEN_MS = 30 * 60000;
const MINUTE = 60000;

/**
 * How long, from `now`, this item keeps passing the same gate that admitted it:
 * a place that closes at 5 stops being trending at 5 on an open page too. Whole
 * minutes, capped, and 0 when it does not pass or is about to stop passing.
 */
export function provenForMs(item, { center = null, now = new Date(), radiusMi = TREND_RADIUS_MI, capMs = PROOF_SCREEN_MS } = {}) {
  const passes = (ms) => !trendingProblems(item, { center, radiusMi, now: new Date(now.getTime() + ms) }).length;
  if (!passes(0)) return 0;
  let good = 0;
  while (good < capMs && passes(good + MINUTE)) good += MINUTE;
  return Math.min(good, capMs);
}

/** The card line for an event, with a hook that names something over dropped. */
export function safeEventHook(event, today) {
  return eventPastMoments(event, today).hook.length ? "" : String(event?.hook || "");
}
