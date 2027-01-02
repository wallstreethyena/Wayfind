// lib/seoWeeklyReport.js — pure aggregation, prioritization, seasonal
// normalization, and Monday markdown/JSON formatting for GoWayFind's 1-Command
// Weekly SEO Striking-Distance & Conversion Health Report.
//
// Zero network calls, zero ambient process.env reads, zero caching changes.
// Strictly separates outbound partner clicks from provider-confirmed bookings
// and respects internal-user/device/bot exclusions.

import { siteTodayStr, siteTodayParts } from "./siteTime.js";
import { CWV_GOOD_THRESHOLDS } from "./fieldVitals.js";
import { summarizeAffiliateStages, formatStageUsd, formatStageCount, dedupeSalesByOrder, verifiedOrderKey, isOrderBooking } from "./affiliateSalesStages.js";

export const CWV_TARGETS = Object.freeze({
  lcpMs: CWV_GOOD_THRESHOLDS.LCP,
  inpMs: CWV_GOOD_THRESHOLDS.INP,
  cls: CWV_GOOD_THRESHOLDS.CLS,
  tbtLabProxyMs: 300,
});

export const STRIKING_DISTANCE_DEFAULTS = Object.freeze({
  minPosition: 4,
  maxPosition: 15,
  minImpressions: 200,
  limit: 25,
});

export const INTERNAL_EXCLUSION_POLICY = Object.freeze({
  excludedSources: [
    "wf_internal_browser_v1 (client-side internal browser mark in lib/browserAnalytics.js)",
    "wf_cc_excluded_users() (internal accounts configured in Command Center)",
    "wf_cc_excluded_devices() (all devices ever linked to excluded accounts + wf_cc_settings.exclude_devices)",
    "wf_partner_clicks_audit counted=true filter (drops unattached-visitor bot spikes, bursts, rapid repeats, and synthetic fixtures)",
  ],
  note: "Outbound partner clicks are NEVER counted as bookings or earnings. Confirmed bookings come strictly from provider ledgers (wf_affiliate_sales, wf_viator_bookings, wf_tp_conversions).",
});

// Seasonal Christmas keywords/routes used to separate peak Dec 1–25 holiday
// surge from evergreen Q1 2027 demand during weekly trend review.
const CHRISTMAS_QUERY_RE = /\b(?:christmas|xmas|holiday\s+lights|santa|tree\s+lighting|boat\s+parade|nutcracker|jollywood|very\s+merry|winterfest|snowcat)\b/i;

function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function percentile(values, p) {
  const arr = (Array.isArray(values) ? values : [])
    .map(num)
    .filter((v) => v !== null)
    .sort((a, b) => a - b);
  if (!arr.length) return null;
  if (arr.length === 1) return arr[0];
  const clamped = Math.min(1, Math.max(0, Number(p) || 0));
  const pos = clamped * (arr.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return arr[lo];
  return arr[lo] + (arr[hi] - arr[lo]) * (pos - lo);
}

export function round1(v) {
  const n = num(v);
  return n === null ? null : Math.round(n * 10) / 10;
}

export function round3(v) {
  const n = num(v);
  return n === null ? null : Math.round(n * 1000) / 1000;
}

export function pctRate(numerator, denominator) {
  const a = num(numerator);
  const b = num(denominator);
  if (a === null || b === null || b <= 0) return null;
  return Math.round((a / b) * 10000) / 100;
}

export function normalizeUrlPath(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return "/";
  try {
    const u = new URL(s, "https://www.gowayfind.com");
    return u.pathname || "/";
  } catch {
    return s.startsWith("/") ? s : "/" + s;
  }
}

export function classifyTemplate(urlOrPath) {
  const p = normalizeUrlPath(urlOrPath).toLowerCase();
  if (p === "/") return "home";
  if (p === "/guides") return "guides_hub";
  if (p.startsWith("/guides/")) return "guide";
  if (/^\/(?:things-to-do|restaurants|beaches|nightlife)\/[^/]+/.test(p)) return "city_landing";
  if (p === "/christmas-in-florida" || p.startsWith("/christmas-in-florida/")) return "christmas_hub";
  if (p === "/florida-events") return "florida_events_hub";
  if (p.startsWith("/florida-events/")) return "florida_event";
  if (p.startsWith("/events/")) return "city_events";
  if (p.startsWith("/places/")) return "place_page";
  if (p === "/compare" || p.startsWith("/compare/")) return "compare";
  if (p.startsWith("/reports")) return "report";
  if (p.startsWith("/culture/")) return "culture";
  if (p.startsWith("/florida/weekend")) return "weekend_itinerary";
  if (p.startsWith("/spring-break-in-florida") || p.startsWith("/valentines-day-in-florida") || p.startsWith("/festivals-in-florida")) return "q1_seasonal_hub";
  return "other";
}

export function lcpFixHintForTemplate(template) {
  switch (template) {
    case "city_landing":
      return "Parallelize independent SSR reads in lib/landingPage.js, eager/high-priority first IntentPartnerPick image + TripAdvisor preconnect, lazy CreatorAvatar.";
    case "place_page":
      return "Resize local/own-origin hero via /_next/image srcSet + preload, lazy/low-priority slides 1+ in PlaceDetailPhotoHeader, defer offscreen map hydration.";
    case "florida_event":
    case "city_events":
      return "Responsive /_next/image srcSet + preload on EventPlacePhoto hero, deduplicate EventStays WF_PLACE_CARD_CSS, SVG wordmark.";
    case "compare":
      return "Responsive /_next/image srcSet + hero 0 preload (avoid preloading raw 400KB+ hero pairs), lazy below-the-fold side cards.";
    case "guide":
      return "Verify hero /_next/image srcSet & preload, slim RSC Flight HTML payload, defer below-the-fold map & embeds.";
    case "christmas_hub":
      return "Keep own-origin vault photos routed through /_next/image resizer (PR #3443) and verify mobile header CLS <= 0.10.";
    default:
      return "Preload sized LCP hero (fetchPriority=high, loading=eager, decoding=sync), lazy-load offscreen media, cut inline HTML/CSS duplication.";
  }
}

/**
 * Seasonal normalization context anchored to Florida Eastern time via lib/siteTime.js.
 * Flags December Christmas surge vs post-Christmas normalization so weekly traffic
 * deltas are never misread as organic ranking loss.
 */
export function seasonalNormalizationContext(now = new Date()) {
  const { y, m, d } = siteTodayParts(now);
  const today = siteTodayStr(now);
  if (m === 12 && d <= 25) {
    return {
      today,
      phase: "christmas_peak_surge",
      flagged: true,
      label: "Christmas Peak Surge (Pre-Dec 26 Normalization Warning)",
      summary: `As of ${today} (ET), Florida Christmas lights, boat parades, and holiday event queries are at seasonal peak. Expect a steep natural post-Dec 25 traffic cliff on /christmas-in-florida and December /florida-events/* URLs; benchmark core evergreen templates and Q1 ${y + 1} pages (Gasparilla, Spring Training, Valentine's Day, Spring Break, Florida Free Things to Do Index ${y + 1}) separately so holiday decay is not mistaken for an SEO regression.`,
      q1FocusYear: y + 1,
    };
  }
  if ((m === 12 && d >= 26) || (m === 1 && d <= 20)) {
    const focusYear = m === 12 ? y + 1 : y;
    return {
      today,
      phase: "post_christmas_normalization",
      flagged: true,
      label: "Post-Christmas Seasonal Normalization Window",
      summary: `As of ${today} (ET), WoW and 28-day organic sessions are normalizing after the Christmas peak. Separate /christmas-in-florida & December event decay from evergreen /things-to-do/*, /restaurants/*, /places/*, /compare/*, and Q1 ${focusYear} seasonal ramps (Gasparilla, Spring Training, Valentine's Day, Spring Break).`,
      q1FocusYear: focusYear,
    };
  }
  return {
    today,
    phase: "evergreen_baseline",
    flagged: false,
    label: "Evergreen Seasonal Baseline",
    summary: `As of ${today} (ET), traffic is outside the Dec–mid-Jan Christmas surge/cliff window; WoW comparisons reflect baseline evergreen + current-season demand.`,
    q1FocusYear: m <= 4 ? y : y + 1,
  };
}

/**
 * Summarize CWV rows separately for mobile and desktop (latest run per URL +
 * rolling window p50/p75). Supports both lab cwv_runs (lcp_ms, tbt_ms, cls,
 * ttfb_ms, perf_score) and optional field INP (inp_ms).
 */
export function summarizeCwvRuns(rows, { now = new Date(), windowDays = 7 } = {}) {
  const safeRows = Array.isArray(rows) ? rows.filter((r) => r && r.url) : [];
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(String(now));
  const cutoffMs = Number.isFinite(nowMs) ? nowMs - windowDays * 86400e3 : 0;

  // Sort newest first by run_at / created_at
  const sorted = [...safeRows].sort((a, b) => {
    const ta = Date.parse(a.run_at || a.created_at || 0) || 0;
    const tb = Date.parse(b.run_at || b.created_at || 0) || 0;
    return tb - ta;
  });

  const summarizeBucket = (bucketRows) => {
    const lcpVals = bucketRows.map((r) => num(r.lcp_ms)).filter((v) => v !== null);
    const inpVals = bucketRows.map((r) => num(r.inp_ms)).filter((v) => v !== null);
    const tbtVals = bucketRows.map((r) => num(r.tbt_ms)).filter((v) => v !== null);
    const clsVals = bucketRows.map((r) => num(r.cls)).filter((v) => v !== null);
    const ttfbVals = bucketRows.map((r) => num(r.ttfb_ms)).filter((v) => v !== null);
    const perfVals = bucketRows.map((r) => num(r.perf_score)).filter((v) => v !== null);

    const lcpP50 = round1(percentile(lcpVals, 0.5));
    const lcpP75 = round1(percentile(lcpVals, 0.75));
    const inpP50 = round1(percentile(inpVals, 0.5));
    const inpP75 = round1(percentile(inpVals, 0.75));
    const tbtP50 = round1(percentile(tbtVals, 0.5));
    const tbtP75 = round1(percentile(tbtVals, 0.75));
    const clsP50 = round3(percentile(clsVals, 0.5));
    const clsP75 = round3(percentile(clsVals, 0.75));
    const ttfbP50 = round1(percentile(ttfbVals, 0.5));
    const ttfbP75 = round1(percentile(ttfbVals, 0.75));
    const perfP50 = round1(percentile(perfVals, 0.5));
    const overLcpTarget = lcpVals.filter((v) => v > CWV_TARGETS.lcpMs).length;

    return {
      samples: bucketRows.length,
      lcp: { p50: lcpP50, p75: lcpP75, targetMs: CWV_TARGETS.lcpMs, passP75: lcpP75 !== null ? lcpP75 <= CWV_TARGETS.lcpMs : null, overTargetCount: overLcpTarget },
      inp: { p50: inpP50, p75: inpP75, targetMs: CWV_TARGETS.inpMs, passP75: inpP75 !== null ? inpP75 <= CWV_TARGETS.inpMs : null, note: inpVals.length ? null : "Lab PSI cwv_runs records TBT (INP requires field RUM via PostHog/CrUX)." },
      tbt: { p50: tbtP50, p75: tbtP75, targetMs: CWV_TARGETS.tbtLabProxyMs, passP75: tbtP75 !== null ? tbtP75 <= CWV_TARGETS.tbtLabProxyMs : null },
      cls: { p50: clsP50, p75: clsP75, target: CWV_TARGETS.cls, passP75: clsP75 !== null ? clsP75 <= CWV_TARGETS.cls : null },
      ttfb: { p50: ttfbP50, p75: ttfbP75 },
      perfScoreP50: perfP50,
    };
  };

  const byStrategy = {};
  for (const strategy of ["mobile", "desktop"]) {
    const stratRows = sorted.filter((r) => String(r.strategy || "mobile").toLowerCase() === strategy);
    const windowRows = stratRows.filter((r) => {
      const ts = Date.parse(r.run_at || r.created_at || 0);
      return Number.isFinite(ts) ? ts >= cutoffMs : true;
    });
    const latestMap = new Map();
    for (const r of stratRows) {
      const path = normalizeUrlPath(r.url);
      if (!latestMap.has(path)) latestMap.set(path, r);
    }
    const latestRows = [...latestMap.values()];
    byStrategy[strategy] = {
      totalRows: stratRows.length,
      windowDays,
      window: summarizeBucket(windowRows),
      latestPerUrl: summarizeBucket(latestRows),
      latestRows,
    };
  }

  // Worst mobile LCP URLs from latest run per URL (> 2500ms first, then sorted desc)
  const worstMobileUrls = byStrategy.mobile.latestRows
    .map((r) => {
      const path = normalizeUrlPath(r.url);
      const lcpMs = round1(r.lcp_ms);
      const template = classifyTemplate(path);
      return {
        path,
        template,
        runAt: r.run_at || r.created_at || null,
        lcpMs,
        overByMs: lcpMs !== null ? round1(lcpMs - CWV_TARGETS.lcpMs) : null,
        tbtMs: round1(r.tbt_ms),
        cls: round3(r.cls),
        ttfbMs: round1(r.ttfb_ms),
        perfScore: num(r.perf_score),
        meetsLcpTarget: lcpMs !== null ? lcpMs <= CWV_TARGETS.lcpMs : null,
        actionHint: lcpFixHintForTemplate(template),
      };
    })
    .sort((a, b) => (b.lcpMs ?? -1) - (a.lcpMs ?? -1));

  // Template-level summary (latest mobile run per URL)
  const templateBuckets = new Map();
  for (const row of worstMobileUrls) {
    if (!templateBuckets.has(row.template)) templateBuckets.set(row.template, []);
    templateBuckets.get(row.template).push(row);
  }
  const byTemplate = [...templateBuckets.entries()]
    .map(([template, items]) => {
      const lcpP50 = round1(percentile(items.map((x) => x.lcpMs), 0.5));
      const lcpP75 = round1(percentile(items.map((x) => x.lcpMs), 0.75));
      const overCount = items.filter((x) => x.lcpMs !== null && x.lcpMs > CWV_TARGETS.lcpMs).length;
      return {
        template,
        urlsMeasured: items.length,
        overTargetCount: overCount,
        lcpP50,
        lcpP75,
        worstPath: items[0]?.path || null,
        worstLcpMs: items[0]?.lcpMs ?? null,
        actionHint: lcpFixHintForTemplate(template),
      };
    })
    .sort((a, b) => (b.lcpP75 ?? -1) - (a.lcpP75 ?? -1));

  return {
    thresholds: CWV_TARGETS,
    mobile: {
      totalRows: byStrategy.mobile.totalRows,
      windowDays,
      window: byStrategy.mobile.window,
      latestPerUrl: byStrategy.mobile.latestPerUrl,
    },
    desktop: {
      totalRows: byStrategy.desktop.totalRows,
      windowDays,
      window: byStrategy.desktop.window,
      latestPerUrl: byStrategy.desktop.latestPerUrl,
      note: byStrategy.desktop.totalRows === 0
        ? "No desktop rows in cwv_runs yet (hourly /api/cron/cwv runs strategy=mobile only; connect PostHog field web_vitals for desktop RUM p75)."
        : null,
    },
    worstMobileUrls: worstMobileUrls.filter((x) => x.lcpMs !== null && x.lcpMs > CWV_TARGETS.lcpMs),
    passingMobileUrls: worstMobileUrls.filter((x) => x.lcpMs !== null && x.lcpMs <= CWV_TARGETS.lcpMs),
    byTemplate,
  };
}

/**
 * Filter raw primary_cta_null event rows using excluded user/device ID sets
 * (wf_cc_excluded_users(), wf_cc_excluded_devices(), and internal browsers
 * marked with wf_internal_browser_v1) in memory — never retaining any IDs.
 */
export function summarizePrimaryCtaNullEvents(rows, { excludedUsers = new Set(), excludedDevices = new Set() } = {}) {
  const exU = excludedUsers instanceof Set ? excludedUsers : new Set(excludedUsers || []);
  const exD = excludedDevices instanceof Set ? excludedDevices : new Set(excludedDevices || []);
  let cleanTotal = 0;
  let excludedInternal = 0;
  let detailSurfaceCount = 0;
  let guideSurfaceCount = 0;
  let legacyUnknownSurfaceCount = 0;
  const byGapReason = {};

  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    if ((row.user_id && exU.has(row.user_id)) || (row.device_id && exD.has(row.device_id))) {
      excludedInternal++;
      continue;
    }
    cleanTotal++;
    const meta = row.meta && typeof row.meta === "object" ? row.meta : {};
    const surface = String(meta.surface || "unknown").toLowerCase();
    if (surface === "detail") detailSurfaceCount++;
    else if (surface === "guide") guideSurfaceCount++;
    else legacyUnknownSurfaceCount++;

    const reason = surface === "guide" ? "guide_no_monetized_action"
      : String(meta.gap_reason || (surface === "unknown" ? "pre_2026_11_20_legacy" : "unspecified"));
    byGapReason[reason] = (byGapReason[reason] || 0) + 1;
  }

  return {
    cleanTotal,
    excludedInternal,
    detailSurfaceCount,
    guideSurfaceCount,
    legacyUnknownSurfaceCount,
    byGapReason,
  };
}

/**
 * Summarize partner clicks from wf_partner_clicks_audit (separating counted
 * human clicks from bot spikes, bursts, and rapid repeats).
 */
export function summarizePartnerClickAudit(rows) {
  let rawTotal = 0;
  // Legacy field name. Passing the filters alone does not establish identity.
  let countedHuman = 0;
  let attached = 0, unattached = 0, unknown = 0;
  const bySurface = {};
  let filteredTotal = 0;
  const byProvider = {};
  const filteredReasons = {};

  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    rawTotal++;
    const provider = String(row.provider || "unknown").toLowerCase();
    if (!byProvider[provider]) byProvider[provider] = { raw: 0, counted: 0, filtered: 0 };
    byProvider[provider].raw++;
    if (row.counted === true) {
      countedHuman++;
      const surface = String(row.surface || "unknown");
      const key = /^[a-z][a-z0-9_]{0,63}$/.test(surface) && !Object.hasOwn(Object.prototype, surface) ? surface : "unknown";
      const bucket = bySurface[key] ||= { counted: 0, attached: 0, unattached: 0, unknown: 0 };
      bucket.counted++;
      if (row.has_visitor === true) { attached++; bucket.attached++; }
      else if (row.has_visitor === false) { unattached++; bucket.unattached++; }
      else { unknown++; bucket.unknown++; }
      byProvider[provider].counted++;
    } else {
      filteredTotal++;
      byProvider[provider].filtered++;
      const reason = String(row.not_counted_reason || "filtered");
      filteredReasons[reason] = (filteredReasons[reason] || 0) + 1;
    }
  }

  return {
    rawTotal,
    countedHuman, attached, unattached, unknown, bySurface,
    filteredTotal,
    filteredPct: pctRate(filteredTotal, rawTotal),
    byProvider,
    filteredReasons,
  };
}

/**
 * Summarize provider-confirmed booking ledgers strictly separately from clicks.
 * NEVER mixes outbound clicks into confirmed bookings or revenue.
 */
export function summarizeConfirmedBookings({
  affiliateSales = null,
  viatorBookings = null,
  tpConversions = null,
  cashReceivedUsd = null,
  now = new Date(),
  windowDays = 7,
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(String(now));
  const cutoff7Ms = Number.isFinite(nowMs) ? nowMs - windowDays * 86400e3 : 0;
  const cutoff30Ms = Number.isFinite(nowMs) ? nowMs - 30 * 86400e3 : 0;

  const salesRead = Array.isArray(affiliateSales);
  const viatorRead = Array.isArray(viatorBookings);
  const tpRead = Array.isArray(tpConversions);
  const sales = salesRead ? affiliateSales : [];
  const viator = viatorRead ? viatorBookings : [];
  const tp = tpRead ? tpConversions : [];
  const salesOrders = salesRead ? dedupeSalesByOrder(sales) : null;
  const salesMoneyRows = salesRead ? [...salesOrders, ...sales.filter((r) => !verifiedOrderKey(r))] : null;

  const tsOf = (row, keys) => {
    for (const k of keys) {
      if (row && row[k]) {
        const ms = Date.parse(row[k]);
        if (Number.isFinite(ms)) return ms;
      }
    }
    return null;
  };

  let salesWindow = 0;
  let sales30d = 0;
  let salesMatched = 0;
  let salesUnresolved = 0;
  let salesCommissionUsd = 0;
  let salesVolumeUsd = 0;
  let latestSaleAt = null;
  for (const r of salesOrders || []) {
    const ms = tsOf(r, ["event_at", "posted_at"]);
    if (ms !== null && ms <= nowMs) {
      if (ms >= cutoff7Ms && isOrderBooking(r)) salesWindow++;
      if (ms >= cutoff30Ms && isOrderBooking(r)) sales30d++;
      if (!latestSaleAt || ms > Date.parse(latestSaleAt)) latestSaleAt = new Date(ms).toISOString();
    }
    if (r && r.matched_to_click === true) salesMatched++;
    else if (r && r.match_status === "unresolved") salesUnresolved++;
  }
  for (const r of salesMoneyRows || []) {
    const reversed = /^(reversed|cancelled|canceled|rejected)$/i.test(String(r?.state || ""));
    const comm = num(r?.commission_usd);
    const gross = num(r?.sale_amount_usd);
    // Reversals are their own stage. They are never added into pending or
    // approved commission. Unknown money is left out of the sum, not stored as 0.
    if (!reversed && comm !== null) salesCommissionUsd += comm;
    if (!reversed && gross !== null) salesVolumeUsd += gross;
  }

  let viatorWindow = 0;
  let viator30d = 0;
  let viatorMatched = 0;
  let viatorUnmatched = 0;
  let latestViatorAt = null;
  for (const r of viator) {
    const ms = tsOf(r, ["original_booking_at", "transaction_at"]);
    if (ms !== null && ms <= nowMs) {
      if (ms >= cutoff7Ms) viatorWindow++;
      if (ms >= cutoff30Ms) viator30d++;
      if (!latestViatorAt || ms > Date.parse(latestViatorAt)) latestViatorAt = new Date(ms).toISOString();
    }
    const st = String(r?.attribution_status || "");
    if (st.startsWith("matched")) viatorMatched++;
    else viatorUnmatched++;
  }

  let tpWindow = 0;
  let tp30d = 0;
  let latestTpAt = null;
  for (const r of tp) {
    const ms = tsOf(r, ["action_created_at", "created_at", "event_at", "booked_at"]);
    if (ms !== null && ms <= nowMs) {
      if (ms >= cutoff7Ms) tpWindow++;
      if (ms >= cutoff30Ms) tp30d++;
      if (!latestTpAt || ms > Date.parse(latestTpAt)) latestTpAt = new Date(ms).toISOString();
    }
  }

  // Retain the legacy ledger counts for reconciliation. Count identifiable
  // original orders once, never a modification time or a click. Travelpayouts
  // action IDs are conversions and do not establish unique order references.
  const originals = new Map();
  let amendments = 0, unresolved = 0;
  function record(network, ref, ms, state) {
    if (/^(cancelled|canceled|rejected|void|reversed|declined|unknown|unrecognized|amended)$/i.test(state || "")) return;
    if (!ref || ms === null || ms > nowMs) { unresolved++; return; }
    const key = String(network || "unknown").toLowerCase() + ":" + String(ref).trim();
    originals.set(key, Math.min(originals.get(key) ?? Infinity, ms));
  }
  const salesViatorRefs = new Set();
  for (const r of salesOrders || []) {
    if (String(r.network || r.provider || "").toLowerCase() === "viator") {
      const ref = String(r.booking_ref || r.action_id || r.order_ref || "").trim();
      if (ref) salesViatorRefs.add(ref);
    }
    if (!isOrderBooking(r)) continue;
    const key = verifiedOrderKey(r);
    record(r.network || r.provider, key ? key.slice(key.indexOf(":") + 1) : null, tsOf(r, ["event_at"]), r.state);
  }
  const feedOnlyBookings = [];
  for (const r of viator) {
    if (r.status === "amended") amendments++;
    const ref = String(r.booking_ref || "").trim();
    if (ref && salesViatorRefs.has(ref)) {
      const sale = (salesOrders || []).find((row) => String(row.booking_ref || row.action_id || row.order_ref || "").trim() === ref);
      const saleState = String(sale?.state || "");
      const feedState = String(r.status || "");
      const saleNegative = /^(reversed|cancelled|canceled|rejected)$/i.test(saleState);
      const feedNegative = /^(cancelled|canceled|rejected|reversed)$/i.test(feedState);
      const saleDecided = /^(pending|approved|paid|corrected|reversed|cancelled|canceled|rejected)$/i.test(saleState);
      if (saleDecided && feedState && saleNegative !== feedNegative) {
        unresolved++;
        continue;
      }
      if (saleState === "unknown") {
        unresolved++;
        continue;
      }
      // Same ref already decided by the reconciled sales row. Do not add the raw feed again.
      if (saleDecided) continue;
    }
    if (ref && !/^(cancelled|canceled|rejected|reversed|unknown|unrecognized|amended)$/i.test(String(r.status || ""))) {
      feedOnlyBookings.push(r);
    }
    record("viator", r.booking_ref, tsOf(r, ["original_booking_at"]), r.status);
  }
  const times = Array.from(originals.values());
  const ordersKnown = salesRead && viatorRead;
  const orders = ordersKnown
    ? { total: times.length, window: times.filter(t => t >= cutoff7Ms).length,
      last30d: times.filter(t => t >= cutoff30Ms).length, amendments, unresolved }
    : { total: null, window: null, last30d: null, amendments: viatorRead ? amendments : null, unresolved: null };
  const allTimeTotal = salesRead && viatorRead && tpRead ? sales.length + viator.length + tp.length : null;
  const windowTotal = salesRead && viatorRead && tpRead ? salesWindow + viatorWindow + tpWindow : null;
  const last30dTotal = salesRead && viatorRead && tpRead ? sales30d + viator30d + tp30d : null;
  const windowSales = (salesMoneyRows || []).filter((r) => {
    const ms = tsOf(r, ["event_at", "posted_at"]);
    return ms !== null && ms >= cutoff7Ms && ms <= nowMs;
  });
  for (const r of feedOnlyBookings) {
    const ms = tsOf(r, ["original_booking_at", "transaction_at"]);
    if (ms === null || ms < cutoff7Ms || ms > nowMs) continue;
    windowSales.push({
      network: "viator",
      provider: "viator",
      action_id: r.booking_ref,
      booking_ref: r.booking_ref,
      state: "approved",
      event_at: r.original_booking_at || r.transaction_at,
      commission_usd: null,
    });
  }
  // A same-ref conflict between the reconciled sales row and the raw feed is unresolved.
  // Drop that sales row from the stage booking count so the headline and stages agree.
  const conflictRefs = new Set();
  for (const r of viator) {
    const ref = String(r.booking_ref || "").trim();
    if (!ref || !salesViatorRefs.has(ref)) continue;
    const sale = (salesOrders || []).find((row) => String(row.booking_ref || row.action_id || row.order_ref || "").trim() === ref);
    const saleState = String(sale?.state || "");
    const saleDecided = /^(pending|approved|paid|corrected|reversed|cancelled|canceled|rejected|unknown)$/i.test(saleState);
    const saleNegative = /^(reversed|cancelled|canceled|rejected|unknown)$/i.test(saleState);
    const feedNegative = /^(cancelled|canceled|rejected|reversed)$/i.test(String(r.status || ""));
    if (saleDecided && r.status && saleNegative !== feedNegative) conflictRefs.add(ref);
  }
  for (let i = 0; i < windowSales.length; i++) {
    const ref = String(windowSales[i].booking_ref || windowSales[i].action_id || "").trim();
    if (conflictRefs.has(ref)) windowSales[i] = { ...windowSales[i], state: "unknown" };
  }

  return {
    definition: "Provider-confirmed ledger rows only (wf_affiliate_sales + wf_viator_bookings + wf_tp_conversions). Outbound partner clicks are NEVER included here.",
    windowDays,
    windowTotal,
    last30dTotal,
    allTimeTotal, orders,
    affiliateSales: {
      read: salesRead,
      allTime: salesRead ? salesOrders.length : null,
      windowCount: salesRead ? salesWindow : null,
      last30dCount: salesRead ? sales30d : null,
      matchedToClick: salesRead ? salesMatched : null,
      unresolvedToClick: salesRead ? salesUnresolved : null,
      unmatched: salesRead ? salesOrders.length - salesMatched - salesUnresolved : null,
      totalSaleAmountUsd: !salesRead ? null : (salesMoneyRows.some((r) => num(r?.sale_amount_usd) !== null) || salesMoneyRows.length === 0 ? Math.round(salesVolumeUsd * 100) / 100 : null),
      totalCommissionUsd: !salesRead ? null : (salesMoneyRows.some((r) => num(r?.commission_usd) !== null) || salesMoneyRows.length === 0 ? Math.round(salesCommissionUsd * 100) / 100 : null),
      latestAt: salesRead ? latestSaleAt : null,
      coverage: salesRead ? `last ${windowDays}d, same window as the sales line` : "sales ledger unread",
      stages: summarizeAffiliateStages({ sales: salesRead ? windowSales : null, qualifiedClicks: null, cashReceivedUsd }),
    },
    viatorBookings: {
      read: viatorRead,
      allTime: viatorRead ? viator.length : null,
      windowCount: viatorRead ? viatorWindow : null,
      last30dCount: viatorRead ? viator30d : null,
      matched: viatorRead ? viatorMatched : null,
      unmatched: viatorRead ? viatorUnmatched : null,
      latestAt: viatorRead ? latestViatorAt : null,
    },
    tpConversions: {
      read: tpRead,
      allTime: tpRead ? tp.length : null,
      windowCount: tpRead ? tpWindow : null,
      last30dCount: tpRead ? tp30d : null,
      latestAt: tpRead ? latestTpAt : null,
      coverageNote: "Travelpayouts scope covers Travelpayouts partner programs only; other channels report via wf_affiliate_sales / wf_viator_bookings.",
    },
  };
}

/**
 * Filter & prioritize GSC striking-distance rows (positions 4–15, impressions >= 200).
 * Tags Christmas seasonal queries so post-Dec 25 cliffs don't crowd out Q1 2027 wins.
 */
export function selectStrikingDistanceRows(
  rows,
  {
    minPosition = STRIKING_DISTANCE_DEFAULTS.minPosition,
    maxPosition = STRIKING_DISTANCE_DEFAULTS.maxPosition,
    minImpressions = STRIKING_DISTANCE_DEFAULTS.minImpressions,
    limit = STRIKING_DISTANCE_DEFAULTS.limit,
  } = {},
) {
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    const impressions = num(row.impressions);
    const position = num(row.position);
    const clicks = num(row.clicks) ?? 0;
    const ctr = num(row.ctr);
    if (impressions === null || position === null) continue;
    if (impressions < minImpressions) continue;
    if (position < minPosition || position > maxPosition) continue;
    const query = String(row.query || (Array.isArray(row.keys) ? row.keys[0] : "") || "").trim();
    const page = normalizeUrlPath(row.page || (Array.isArray(row.keys) ? row.keys[1] : "") || "/");
    const actualCtr = ctr !== null ? ctr : (impressions > 0 ? clicks / impressions : 0);
    // Expected top-3 CTR conservative benchmark (~8% avg across positions 1–3)
    const upsideClicks = Math.max(1, Math.round(impressions * Math.max(0.02, 0.08 - actualCtr)));
    const priorityScore = Math.round(upsideClicks * (16 - position));
    const seasonalChristmas = CHRISTMAS_QUERY_RE.test(query) || page.startsWith("/christmas-in-florida");
    out.push({
      query,
      page,
      template: classifyTemplate(page),
      impressions: Math.round(impressions),
      clicks: Math.round(clicks),
      ctrPct: Math.round(actualCtr * 10000) / 100,
      position: round1(position),
      estTop3UpsideClicks: upsideClicks,
      priorityScore,
      seasonalChristmas,
    });
  }
  out.sort((a, b) => b.priorityScore - a.priorityScore || b.impressions - a.impressions);
  return out.slice(0, limit);
}

/**
 * Assemble the complete structured Weekly SEO Striking-Distance & Conversion Health report.
 */
export function buildWeeklySeoReport({
  now = new Date(),
  windowDays = 7,
  cwvRuns = [],
  kpis7d = null,
  kpis30d = null,
  primaryCtaNull7d = null,
  primaryCtaNull30d = null,
  partnerClickAudit7d = [],
  affiliateSales = null,
  viatorBookings = null,
  tpConversions = null,
  gsc = { configured: false, rows: [], error: null },
  posthog = { configured: false, fieldCwv: null, error: null },
} = {}) {
  const current = now instanceof Date ? now : new Date(now);
  const seasonal = seasonalNormalizationContext(current);
  const cwv = summarizeCwvRuns(cwvRuns, { now: current, windowDays });
  const clickAudit7d = summarizePartnerClickAudit(partnerClickAudit7d);
  const confirmedBookings = summarizeConfirmedBookings({
    affiliateSales,
    viatorBookings,
    tpConversions,
    now: current,
    windowDays,
  });

  const shapeKpiWindow = (kpis, ctaSummary, label) => {
    if (!kpis || typeof kpis !== "object") {
      return { label, available: false };
    }
    const sessions = num(kpis.sessions) ?? 0;
    const activeDevices = num(kpis.active_devices) ?? 0;
    const detailOpens = num(kpis.detail_opens) ?? 0;
    const saves = num(kpis.saves) ?? 0;
    const directions = num(kpis.directions) ?? 0;
    const shares = num(kpis.shares) ?? 0;
    const placesNone = num(kpis.no_result_searches) ?? 0;
    const outboundClicks = num(kpis.out_clicks) ?? 0;
    const ctaClean = ctaSummary ? num(ctaSummary.cleanTotal) : null;
    const ctaDetailOnly = ctaSummary ? num(ctaSummary.detailSurfaceCount) : null;

    return {
      label,
      available: true,
      sessions,
      activeDevices,
      detailOpens,
      primaryCtaNull: ctaClean,
      primaryCtaNullDetailSurface: ctaDetailOnly,
      guideNoMonetizedAction: ctaSummary ? num(ctaSummary.guideSurfaceCount) : null,
      primaryCtaNullBreakdown: ctaSummary ? ctaSummary.byGapReason : null,
      primaryCtaNullRatePct: pctRate(ctaDetailOnly ?? ctaClean, detailOpens),
      placesNone,
      saves,
      directions,
      shares,
      saveRatePct: pctRate(saves, detailOpens),
      directionsRatePct: pctRate(directions, detailOpens),
      // Strictly outbound partner clicks (NOT bookings)
      outboundClicks,
      outboundClickRatePct: pctRate(outboundClicks, detailOpens),
    };
  };

  const funnel = {
    exclusionsApplied: INTERNAL_EXCLUSION_POLICY,
    last7d: shapeKpiWindow(kpis7d, primaryCtaNull7d, `Last ${windowDays} days`),
    last30d: shapeKpiWindow(kpis30d, primaryCtaNull30d, "Last 30 days"),
    partnerClickAudit7d: clickAudit7d,
    confirmedBookings,
  };

  const gscQueue = gsc && gsc.configured && Array.isArray(gsc.rows)
    ? selectStrikingDistanceRows(gsc.rows)
    : [];
  const gscStatus = {
    configured: Boolean(gsc && gsc.configured),
    envVar: "GSC_SERVICE_ACCOUNT_JSON",
    siteUrl: (gsc && gsc.siteUrl) || null,
    startDate: gsc?.startDate || null, endDate: gsc?.endDate || null,
    error: (gsc && gsc.error) || null,
    setupNote: "Export GSC_SERVICE_ACCOUNT_JSON (service account JSON with Search Console Read permission on sc-domain:gowayfind.com) to enable live positions 4–15 striking-distance pulling.",
    thresholds: {
      minPosition: STRIKING_DISTANCE_DEFAULTS.minPosition,
      maxPosition: STRIKING_DISTANCE_DEFAULTS.maxPosition,
      minImpressions: STRIKING_DISTANCE_DEFAULTS.minImpressions,
    },
    strikingDistance: gscQueue,
    evergreenCount: gscQueue.filter((r) => !r.seasonalChristmas).length,
    seasonalChristmasCount: gscQueue.filter((r) => r.seasonalChristmas).length,
  };

  const posthogStatus = {
    configured: Boolean(posthog && posthog.configured),
    envVar: "POSTHOG_PERSONAL_API_KEY",
    error: (posthog && posthog.error) || null,
    fieldCwv: (posthog && posthog.fieldCwv) || null,
    setupNote: "Export POSTHOG_PERSONAL_API_KEY (+ optional POSTHOG_PROJECT_ID) to include real-user mobile & desktop field INP/LCP/CLS p75 alongside lab PSI cwv_runs.",
  };

  // Prioritize concrete Monday actions from real data
  const mondayActions = [];
  if (cwv.worstMobileUrls.length > 0) {
    const top3 = cwv.worstMobileUrls.slice(0, 3).map((u) => `${u.path} (${u.lcpMs}ms)`).join(", ");
    mondayActions.push({
      priority: "P0",
      area: "Mobile LCP",
      action: `${cwv.worstMobileUrls.length} monitored URL(s) still exceed 2,500ms mobile LCP (latest p75: ${cwv.mobile.latestPerUrl.lcp.p75}ms). Worst: ${top3}.`,
    });
  }
  if (funnel.last7d.available && funnel.last7d.primaryCtaNullDetailSurface > 0) {
    mondayActions.push({
      priority: "P0",
      area: "Conversion Leak",
      action: `${funnel.last7d.primaryCtaNullDetailSurface} clean detail-surface primary_cta_null gaps in last ${windowDays}d (${funnel.last7d.primaryCtaNullRatePct ?? "?"}% of ${funnel.last7d.detailOpens} detail opens); saves=${funnel.last7d.saves}, directions=${funnel.last7d.directions}.`,
    });
  }
  if (confirmedBookings.orders.window === 0) {
    mondayActions.push({
      priority: "P1",
      area: "Attribution",
      action: `No identifiable original orders in the last ${windowDays}d. Of ${clickAudit7d.countedHuman} counted redirects, ${clickAudit7d.attached} had a visitor association (${clickAudit7d.filteredTotal} bot/burst/repeat taps filtered). Audit subID/click-token matching across Viator (${confirmedBookings.viatorBookings.unmatched} unmatched) and Travelpayouts (${confirmedBookings.tpConversions.allTime} conversion rows).`,
    });
  }
  if (seasonal.flagged) {
    mondayActions.push({
      priority: "P1",
      area: "Seasonal Pivot",
      action: `${seasonal.label}: protect Q1 ${seasonal.q1FocusYear} rankings (Gasparilla, Spring Training, Valentine's Day, Spring Break, Free Things Index) and isolate Christmas decay in weekly reporting.`,
    });
  }
  if (!gscStatus.configured) {
    mondayActions.push({
      priority: "P2",
      area: "GSC Integration",
      action: `Add ${gscStatus.envVar} to unlock automated weekly positions 4–15 (impressions >= 200) striking-distance query pulls.`,
    });
  }

  return {
    schemaVersion: "wayfind-seo-weekly-report-v1",
    reportDateET: seasonal.today,
    generatedAt: current.toISOString(),
    windowDays,
    seasonal,
    cwv,
    funnel,
    integrations: {
      gsc: gscStatus,
      posthog: posthogStatus,
    },
    mondayActions,
  };
}

function fmtNum(v, suffix = "") {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(Number(v)) + suffix;
}

function fmtInt(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v));
}

function fmtUsd(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "n/a";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(v));
}

function statusBadge(pass) {
  if (pass === true) return "PASS";
  if (pass === false) return "OVER TARGET";
  return "UNMEASURED";
}

export function formatWeeklySeoReportMarkdown(report) {
  const r = report;
  const lines = [];
  lines.push(`# GoWayFind Weekly SEO Striking-Distance & Conversion Health Report — ${r.reportDateET} (ET)`);
  lines.push("");
  lines.push(`- **Generated:** ${r.generatedAt} (anchored to America/New_York via \`lib/siteTime.js\`)`);
  lines.push(`- **Rolling Window:** Last ${r.windowDays} days (with 30-day context)`);
  lines.push(`- **Traffic Hygiene:** Excludes internal accounts/devices (\`wf_internal_browser_v1\`, \`wf_cc_excluded_users()\`, \`wf_cc_excluded_devices()\`) and filtered bot/burst/repeat taps (\`wf_partner_clicks_audit\`).`);
  lines.push(`- **Booking Honesty:** Outbound partner clicks are strictly separated from provider-confirmed bookings (\`wf_affiliate_sales\`, \`wf_viator_bookings\`, \`wf_tp_conversions\`).`);
  lines.push("");

  // Seasonal Normalization Banner
  lines.push(`## 1. Seasonal Normalization Flag — ${r.seasonal.label}`);
  lines.push("");
  lines.push(`> ${r.seasonal.flagged ? "**SEASONAL NORMALIZATION ACTIVE:** " : ""}${r.seasonal.summary}`);
  lines.push("");

  // Monday Priority Queue
  lines.push("## 2. Monday Action Queue");
  lines.push("");
  if (r.mondayActions.length) {
    for (const a of r.mondayActions) {
      lines.push(`- **[${a.priority} · ${a.area}]** ${a.action}`);
    }
  } else {
    lines.push("- All monitored CWV, conversion, and attribution gates are healthy.");
  }
  lines.push("");

  // CWV Section
  const mLatest = r.cwv.mobile.latestPerUrl;
  const mWin = r.cwv.mobile.window;
  const dLatest = r.cwv.desktop.latestPerUrl;
  lines.push("## 3. Core Web Vitals Health (Targets: LCP <= 2,500ms · INP <= 200ms · CLS <= 0.10)");
  lines.push("");
  lines.push("| Slice | Samples | LCP p50 | LCP p75 | LCP Status | INP p75 | TBT p75 (Lab Proxy) | CLS p75 | CLS Status | TTFB p50 | Perf p50 |");
  lines.push("| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | --- | ---: | ---: |");
  lines.push(`| Mobile (Latest per URL) | ${fmtInt(mLatest.samples)} | ${fmtNum(mLatest.lcp.p50, "ms")} | ${fmtNum(mLatest.lcp.p75, "ms")} | ${statusBadge(mLatest.lcp.passP75)} | ${fmtNum(mLatest.inp.p75, "ms")} | ${fmtNum(mLatest.tbt.p75, "ms")} | ${mLatest.cls.p75 ?? "n/a"} | ${statusBadge(mLatest.cls.passP75)} | ${fmtNum(mLatest.ttfb.p50, "ms")} | ${fmtNum(mLatest.perfScoreP50)} |`);
  lines.push(`| Mobile (Last ${r.windowDays}d runs) | ${fmtInt(mWin.samples)} | ${fmtNum(mWin.lcp.p50, "ms")} | ${fmtNum(mWin.lcp.p75, "ms")} | ${statusBadge(mWin.lcp.passP75)} | ${fmtNum(mWin.inp.p75, "ms")} | ${fmtNum(mWin.tbt.p75, "ms")} | ${mWin.cls.p75 ?? "n/a"} | ${statusBadge(mWin.cls.passP75)} | ${fmtNum(mWin.ttfb.p50, "ms")} | ${fmtNum(mWin.perfScoreP50)} |`);
  lines.push(`| Desktop (Latest per URL) | ${fmtInt(dLatest.samples)} | ${fmtNum(dLatest.lcp.p50, "ms")} | ${fmtNum(dLatest.lcp.p75, "ms")} | ${statusBadge(dLatest.lcp.passP75)} | ${fmtNum(dLatest.inp.p75, "ms")} | ${fmtNum(dLatest.tbt.p75, "ms")} | ${dLatest.cls.p75 ?? "n/a"} | ${statusBadge(dLatest.cls.passP75)} | ${fmtNum(dLatest.ttfb.p50, "ms")} | ${fmtNum(dLatest.perfScoreP50)} |`);
  lines.push("");
  if (r.cwv.desktop.note) {
    lines.push(`- **Desktop CWV Note:** ${r.cwv.desktop.note}`);
  }
  if (mLatest.inp.note) {
    lines.push(`- **INP Note:** ${mLatest.inp.note}`);
  }
  lines.push("");

  // Worst LCP Templates & URLs
  lines.push("### Worst Mobile LCP Templates (Latest Run per URL)");
  lines.push("");
  if (r.cwv.byTemplate.length) {
    lines.push("| Template | URLs | >2,500ms | LCP p50 | LCP p75 | Worst URL | Non-Caching Fix Focus |");
    lines.push("| --- | ---: | ---: | ---: | ---: | --- | --- |");
    for (const t of r.cwv.byTemplate) {
      lines.push(`| \`${t.template}\` | ${t.urlsMeasured} | ${t.overTargetCount} | ${fmtNum(t.lcpP50, "ms")} | ${fmtNum(t.lcpP75, "ms")} | \`${t.worstPath}\` (${fmtNum(t.worstLcpMs, "ms")}) | ${t.actionHint} |`);
    }
  } else {
    lines.push("_No CWV runs available._");
  }
  lines.push("");

  lines.push("### Worst Mobile LCP URLs to Fix Next (`> 2,500 ms`)");
  lines.push("");
  if (r.cwv.worstMobileUrls.length) {
    lines.push("| URL | Template | Latest LCP | Over Target | TBT | CLS | TTFB | Perf | Last Run (UTC) |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
    for (const u of r.cwv.worstMobileUrls.slice(0, 15)) {
      lines.push(`| \`${u.path}\` | \`${u.template}\` | **${fmtNum(u.lcpMs, "ms")}** | +${fmtNum(u.overByMs, "ms")} | ${fmtNum(u.tbtMs, "ms")} | ${u.cls ?? "n/a"} | ${fmtNum(u.ttfbMs, "ms")} | ${fmtNum(u.perfScore)} | ${String(u.runAt || "").slice(0, 16) || "n/a"} |`);
    }
  } else {
    lines.push("All monitored URLs currently meet the `<= 2,500 ms` mobile LCP target.");
  }
  lines.push("");

  if (r.cwv.passingMobileUrls.length) {
    lines.push(`**Currently Passing Mobile LCP (\`<= 2,500 ms\`, ${r.cwv.passingMobileUrls.length} URLs):** ${r.cwv.passingMobileUrls.map((u) => `\`${u.path}\` (${fmtNum(u.lcpMs, "ms")})`).join(", ")}`);
    lines.push("");
  }

  // Clean Funnel KPIs
  const f7 = r.funnel.last7d;
  const f30 = r.funnel.last30d;
  const b = r.funnel.confirmedBookings;
  const audit = r.funnel.partnerClickAudit7d;
  lines.push("## 4. Clean Conversion Funnel KPIs (Internal Accounts & Bots Excluded)");
  lines.push("");
  lines.push("| Metric | Last 7d | Last 30d | Notes |");
  lines.push("| --- | ---: | ---: | --- |");
  lines.push(`| Sessions (\`wf_cc_kpis\`) | ${fmtInt(f7.sessions)} | ${fmtInt(f30.sessions)} | Clean first-party visits |`);
  lines.push(`| Active Devices | ${fmtInt(f7.activeDevices)} | ${fmtInt(f30.activeDevices)} | Distinct non-excluded devices |`);
  lines.push(`| Detail Opens | ${fmtInt(f7.detailOpens)} | ${fmtInt(f30.detailOpens)} | Place + event detail opens |`);
  lines.push(`| \`primary_cta_null\` (Actionable \`surface=detail\`) | ${fmtInt(f7.primaryCtaNullDetailSurface)} (${f7.primaryCtaNullRatePct ?? "n/a"}%) | ${fmtInt(f30.primaryCtaNullDetailSurface)} (${f30.primaryCtaNullRatePct ?? "n/a"}%) | Post-Nov-20 actionable gaps (excl. internal) |`);
  lines.push(`| Guides without a monetized action | ${fmtInt(f7.guideNoMonetizedAction)} | ${fmtInt(f30.guideNoMonetizedAction)} | Directions and editorial links can still work. Verify the live page before calling this a missing button. |`);
  lines.push(`| \`primary_cta_null\` (All surfaces incl. legacy) | ${fmtInt(f7.primaryCtaNull)} | ${fmtInt(f30.primaryCtaNull)} | 30d includes pre-Nov-20 legacy non-monetized mount events |`);
  lines.push(`| \`places_none\` (\`no_result_searches\`) | ${fmtInt(f7.placesNone)} | ${fmtInt(f30.placesNone)} | Empty search / zero-result states |`);
  lines.push(`| Saves | ${fmtInt(f7.saves)} (${f7.saveRatePct ?? "n/a"}%) | ${fmtInt(f30.saves)} (${f30.saveRatePct ?? "n/a"}%) | Rate vs detail opens |`);
  lines.push(`| Directions Taps | ${fmtInt(f7.directions)} (${f7.directionsRatePct ?? "n/a"}%) | ${fmtInt(f30.directions)} (${f30.directionsRatePct ?? "n/a"}%) | Rate vs detail opens |`);
  lines.push(`| **Outbound Partner Clicks** (\`out_clicks\`, NOT bookings) | ${fmtInt(f7.outboundClicks)} (${f7.outboundClickRatePct ?? "n/a"}%) | ${fmtInt(f30.outboundClicks)} (${f30.outboundClickRatePct ?? "n/a"}%) | First-party \`commerce_cta_clicked\` (never treated as revenue) |`);
  lines.push(`| **Provider-Confirmed Bookings** · identified original orders | **${formatStageCount(b.orders.window)}** | **${formatStageCount(b.orders.last30d)}** | ${formatStageCount(b.orders.total)} distinct references, including pending orders. Travelpayouts tracked separately. |`);
  lines.push(`| Raw ledger rows | ${formatStageCount(b.windowTotal)} | ${formatStageCount(b.last30dTotal)} | ${formatStageCount(b.allTimeTotal)} rows including ${formatStageCount(b.orders.amendments)} amendment records. ${formatStageCount(b.orders.unresolved)} rows lack a usable original order or date. |`);
  lines.push("");

  if (f7.primaryCtaNullBreakdown && Object.keys(f7.primaryCtaNullBreakdown).length) {
    const parts = Object.entries(f7.primaryCtaNullBreakdown)
      .sort((x, y) => y[1] - x[1])
      .map(([k, v]) => `\`${k}\`: ${fmtInt(v)}`);
    lines.push(`- **Last ${r.windowDays}d \`primary_cta_null\` Gap Breakdown:** ${parts.join(" · ")}`);
    lines.push("");
  }

  // Attribution Health
  lines.push("## 5. Partner Click Quality & Attribution Health");
  lines.push("");
  lines.push(`- **Partner Click Audit (Last ${r.windowDays}d, \`wf_partner_clicks_audit\`):** ${fmtInt(audit.countedHuman)} counted redirects (${audit.attached} visitor-linked, ${audit.unattached} unlinked, ${audit.unknown} unknown) vs ${fmtInt(audit.filteredTotal)} filtered bot/burst/repeat taps (${audit.filteredPct ?? 0}% filtered out of ${fmtInt(audit.rawTotal)} raw rows).`);
  for (const [surface, s] of Object.entries(audit.bySurface)) {
    lines.push(`- ${surface} · ${s.counted} counted, ${s.attached} linked, ${s.unattached} unlinked, ${s.unknown} unknown`);
  }
  const providerBits = Object.entries(audit.byProvider)
    .sort((x, y) => y[1].counted - x[1].counted)
    .map(([p, v]) => `\`${p}\`: ${fmtInt(v.counted)} counted / ${fmtInt(v.filtered)} filtered`);
  if (providerBits.length) {
    lines.push(`  - By provider: ${providerBits.join(" · ")}`);
  }
  const stages = b.affiliateSales.stages || {};
  lines.push(`- **\`wf_affiliate_sales\`:** ${formatStageCount(b.affiliateSales.windowCount)} in last ${r.windowDays}d · ${formatStageCount(b.affiliateSales.last30dCount)} in last 30d · ${formatStageCount(b.affiliateSales.allTime)} distinct orders all-time (${formatStageCount(b.affiliateSales.matchedToClick)} matched to click, ${formatStageCount(b.affiliateSales.unresolvedToClick)} unresolved, ${formatStageCount(b.affiliateSales.unmatched)} unmatched; latest: ${b.affiliateSales.latestAt ? b.affiliateSales.latestAt.slice(0, 10) : (b.affiliateSales.read ? "none" : "unknown")}).`);
  lines.push(`- **Sales stages (never added together, ${b.affiliateSales.coverage || `last ${r.windowDays}d`}):** qualified clicks ${formatStageCount(stages.qualifiedClicks)}; bookings ${formatStageCount(stages.bookings)}; pending commission ${formatStageUsd(stages.pendingCommissionUsd, stages.pendingCommissionUnknownCount)}; approved commission ${formatStageUsd(stages.approvedCommissionUsd, stages.approvedCommissionUnknownCount)}; reversals/cancellations ${formatStageCount(stages.reversals)}; cash received ${formatStageUsd(stages.cashReceivedUsd, stages.cashReceivedUnknownCount)}.`);
  lines.push(`- **\`wf_viator_bookings\`:** ${formatStageCount(b.viatorBookings.windowCount)} in last ${r.windowDays}d · ${formatStageCount(b.viatorBookings.last30dCount)} in last 30d · ${formatStageCount(b.viatorBookings.allTime)} all-time (${formatStageCount(b.viatorBookings.matched)} matched, ${formatStageCount(b.viatorBookings.unmatched)} unmatched; latest: ${b.viatorBookings.latestAt ? b.viatorBookings.latestAt.slice(0, 10) : (b.viatorBookings.read ? "none" : "unknown")}).`);
  lines.push(`- **\`wf_tp_conversions\`:** ${formatStageCount(b.tpConversions.windowCount)} in last ${r.windowDays}d · ${formatStageCount(b.tpConversions.last30dCount)} in last 30d · ${formatStageCount(b.tpConversions.allTime)} all-time. _${b.tpConversions.coverageNote}_`);
  lines.push("");

  // GSC Striking-Distance Queue & PostHog Status
  lines.push("## 6. GSC Striking-Distance Queue (Positions 4–15, Impressions >= 200) & External Integrations");
  lines.push("");
  if (r.integrations.gsc.configured && !r.integrations.gsc.error) {
    const queue = r.integrations.gsc.strikingDistance;
    const { startDate, endDate } = r.integrations.gsc;
    if (startDate && endDate) lines.push(`US Web · ${startDate} to ${endDate} Pacific · final data only. Top 1,000 query and page pairs by clicks. Use property totals separately.`);
    lines.push(`- **Google Search Console:** Connected (${r.integrations.gsc.siteUrl || "default property"}) — ${queue.length} striking-distance queries (${r.integrations.gsc.evergreenCount} evergreen/Q1, ${r.integrations.gsc.seasonalChristmasCount} seasonal Christmas).`);
    lines.push("");
    if (queue.length) {
      lines.push("| Query | Page | Pos | Impr | Clicks | CTR | Est. Top-3 Upside | Seasonal Flag |");
      lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |");
      for (const row of queue) {
        lines.push(`| ${row.query.replace(/\|/g, "\\|")} | \`${row.page}\` | ${row.position} | ${fmtInt(row.impressions)} | ${fmtInt(row.clicks)} | ${row.ctrPct}% | +${fmtInt(row.estTop3UpsideClicks)} | ${row.seasonalChristmas ? "Christmas (normalizing)" : "Evergreen / Q1"} |`);
      }
    } else {
      lines.push("_No queries currently match positions 4–15 with >= 200 impressions._");
    }
  } else if (r.integrations.gsc.configured && r.integrations.gsc.error) {
    lines.push(`- **Google Search Console:** Configured (\`GSC_SERVICE_ACCOUNT_JSON\`) but query failed: ${r.integrations.gsc.error}`);
  } else {
    lines.push(`- **Google Search Console:** **Unconfigured** (\`${r.integrations.gsc.envVar}\` not set — zero fabricated numbers).`);
    lines.push(`  - _1-line setup:_ ${r.integrations.gsc.setupNote}`);
  }
  lines.push("");
  if (r.integrations.posthog.configured && !r.integrations.posthog.error) {
    const fc = r.integrations.posthog.fieldCwv;
    lines.push(`- **PostHog Field RUM:** Connected${fc ? ` — ${JSON.stringify(fc)}` : " (no field CWV rows returned for window)"}.`);
  } else if (r.integrations.posthog.configured && r.integrations.posthog.error) {
    lines.push(`- **PostHog Field RUM:** Configured (\`${r.integrations.posthog.envVar}\`) but query failed: ${r.integrations.posthog.error}`);
  } else {
    lines.push(`- **PostHog Field RUM:** **Unconfigured** (\`${r.integrations.posthog.envVar}\` not set — zero fabricated numbers).`);
    lines.push(`  - _1-line setup:_ ${r.integrations.posthog.setupNote}`);
  }
  lines.push("");

  return lines.join("\n");
}
