// lib/commandCenter/sources/firstParty.js — Wayfind's own pooled event log
// (public.events) + Supabase Auth, normally read through the wf_cc_* aggregate
// RPCs. This is the dashboard's always-on source: it works with no third-party
// keys, counts are exact (no sampling), and no event rows cross the wire.
//
// Every helper returns { source, data } — source is srcOk/srcMissing/srcError
// so the UI can label first-party numbers and their freshness precisely.

import { rpc, sbAdmin } from "../supabaseAdmin.js";
import { memTTL } from "../cache.js";
import { srcOk, srcMissing, srcError } from "../respond.js";
import { summarizePartnerClickQuality } from "../../attributionHygiene.js";

const NAME = "Supabase (first-party events)";
const NEXT = "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the Vercel environment (Server → Environment Variables).";
const FEEDBACK_NAME = "Supabase (team feedback inbox)";
const FEEDBACK_NEXT = "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the Vercel environment so the owner-only Command Center can read saved feedback.";

function missing() { return { source: srcMissing(NAME, NEXT), data: null }; }
function feedbackMissing() { return { source: srcMissing(FEEDBACK_NAME, FEEDBACK_NEXT), data: null }; }

function text(value, limit) {
  return typeof value === "string" ? value.slice(0, limit) : "";
}

function feedbackRow(row) {
  const message = text(row && row.message, 2000);
  return {
    message,
    kind: /^place recommendation:/i.test(message) ? "recommendation" : "feedback",
    sentiment: row && (row.sentiment === "up" || row.sentiment === "down") ? row.sentiment : null,
    path: text(row && row.path, 200),
    place: text(row && row.place, 200),
    created_at: text(row && row.created_at, 64),
    handled: !!(row && row.handled),
  };
}

async function call(cacheKey, ttlMs, fn) {
  if (!sbAdmin()) return missing();
  try {
    const data = await memTTL(cacheKey, ttlMs, fn);
    return { source: srcOk(NAME, {
      ...(data && data._stale ? { confidence: "stale-cache" } : {}),
      note: "Known owner accounts and their linked devices are left out. Older events do not record bot details, so this source cannot remove all past bot visits.",
    }), data };
  } catch (e) {
    return { source: srcError(NAME, e && e.message), data: null };
  }
}

const iso = (d) => new Date(d).toISOString();

// KPI counts for an arbitrary [from,to) window -> { sessions, active_devices, … }
export async function kpis(from, to) {
  return call(`kpis:${+from}:${+to}`, 60 * 1000, async () => {
    const rows = await rpc("wf_cc_kpis", { _from: iso(from), _to: iso(to) });
    const out = {};
    for (const r of rows || []) out[r.metric] = Number(r.n) || 0;
    return out;
  });
}

export async function daily(from, to) {
  return call(`daily:${+from}:${+to}`, 5 * 60 * 1000, () =>
    rpc("wf_cc_daily", { _from: iso(from), _to: iso(to) }));
}

export async function minutes(from, to) {
  return call(`minutes:${+from}:${+to}`, 30 * 1000, () =>
    rpc("wf_cc_minutes", { _from: iso(from), _to: iso(to) }));
}

export async function liveNow() {
  const to = new Date();
  const from = new Date(to.getTime() - 5 * 60 * 1000);
  return call(`live:${Math.floor(to.getTime() / 30000)}`, 25 * 1000, async () => {
    const rows = await rpc("wf_cc_kpis", { _from: iso(from), _to: iso(to) });
    const m = {};
    for (const r of rows || []) m[r.metric] = Number(r.n) || 0;
    return { devices: m.active_devices || 0 };
  });
}

export async function topPlaces(from, to, bucket, limit = 5) {
  return call(`top:${bucket}:${limit}:${+from}:${+to}`, 5 * 60 * 1000, () =>
    rpc("wf_cc_top_places", { _from: iso(from), _to: iso(to), _bucket: bucket, _limit: limit }));
}

export async function breakdown(from, to, kind, limit = 10) {
  return call(`bk:${kind}:${limit}:${+from}:${+to}`, 5 * 60 * 1000, () =>
    rpc("wf_cc_breakdown", { _from: iso(from), _to: iso(to), _kind: kind, _limit: limit }));
}

export async function funnel(from, to) {
  return call(`funnel:${+from}:${+to}`, 5 * 60 * 1000, () =>
    rpc("wf_cc_funnel", { _from: iso(from), _to: iso(to) }));
}

export async function signups(from, to) {
  return call(`signups:${+from}:${+to}`, 5 * 60 * 1000, () =>
    rpc("wf_cc_signups", { _from: iso(from), _to: iso(to) }));
}

export async function userTotals() {
  return call("userTotals", 5 * 60 * 1000, async () => {
    const rows = await rpc("wf_cc_user_totals", {});
    const out = {};
    for (const r of rows || []) out[r.metric] = Number(r.n) || 0;
    return out;
  });
}

export async function retention(from, to) {
  return call(`ret:${+from}:${+to}`, 10 * 60 * 1000, () =>
    rpc("wf_cc_retention", { _from: iso(from), _to: iso(to) }));
}

export async function cohortsWeekly(weeks = 8) {
  return call(`cohorts:${weeks}`, 10 * 60 * 1000, () =>
    rpc("wf_cc_cohorts_weekly", { _weeks: weeks }));
}

export async function newReturning(from, to) {
  return call(`nvr:${+from}:${+to}`, 10 * 60 * 1000, () =>
    rpc("wf_cc_new_returning", { _from: iso(from), _to: iso(to) }));
}

// ── OWNER-EYES-ONLY identity panels (explicit owner decision 2026-07-18) ────
// The ONE deliberate exception to the aggregates-only rule: account emails +
// sharer attribution, served exclusively to the server-verified owner. The
// SQL twin lives in supabase/command-center.sql §12 (same server-only lock).

export async function recentSignups(limit = 50) {
  return call(`recentSignups:${limit}`, 60 * 1000, () =>
    rpc("wf_cc_recent_signups", { _limit: limit }));
}

export async function recentShares(limit = 30) {
  return call(`recentShares:${limit}`, 60 * 1000, () =>
    rpc("wf_cc_recent_shares", { _limit: limit }));
}

// Existing wf_feedback is service-role-only. Its inbox view is deliberately
// narrow: no ids, account identifiers, user agent, location, or build leave
// the server, and the owner route remains read-only.
export async function feedbackInbox(limit = 50, opts = {}) {
  const take = Math.max(1, Math.min(50, Number(limit) || 50));
  const s = sbAdmin(opts.env);
  if (!s) return feedbackMissing();
  try {
    const data = await memTTL(`feedback-inbox:${take}`, 30 * 1000, async () => {
      const fetchImpl = opts.fetchImpl || fetch;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 8000);
      try {
        const qs = new URLSearchParams({
          select: "message,sentiment,path,place,created_at,handled",
          order: "created_at.desc",
          limit: String(take),
        });
        const r = await fetchImpl(`${s.url}/rest/v1/wf_feedback?${qs.toString()}`, {
          headers: { apikey: s.key, Authorization: `Bearer ${s.key}` },
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (!r.ok) throw new Error(`feedback ${r.status}`);
        const rows = await r.json();
        if (!Array.isArray(rows)) throw new Error("feedback_invalid_response");
        return { limit: take, rows: rows.slice(0, take).map(feedbackRow) };
      } finally {
        clearTimeout(timer);
      }
    });
    return {
      source: srcOk(FEEDBACK_NAME, {
        ...(data && data._stale ? { confidence: "stale-cache" } : {}),
        note: `Latest ${take} saved messages. The inbox is read-only: saved feedback is the source of truth, while email notifications are secondary.`,
      }),
      data,
    };
  } catch (e) {
    return { source: srcError(FEEDBACK_NAME, e && e.message), data: null };
  }
}

// ── v1.3 additions ──────────────────────────────────────────────────────────
// Time to first meaningful action (median/p75 seconds) for a window.
export async function timeToAction(from, to) {
  return call(`tta:${+from}:${+to}`, 5 * 60 * 1000, async () => {
    const rows = await rpc("wf_cc_time_to_action", { _from: iso(from), _to: iso(to) });
    return rows && rows[0] ? rows[0] : { devices_measured: 0, median_s: null, p75_s: null };
  });
}

// Inventory/score coverage (all-time catalog quality context).
export async function scoreCoverage() {
  return call("scoreCoverage", 10 * 60 * 1000, () =>
    rpc("wf_cc_score_coverage", {}).then((rows) => {
      const out = {};
      for (const r of rows || []) out[r.metric] = Number(r.n) || 0;
      return out;
    }));
}

const CLICK_QUALITY_SOURCE = "Supabase (partner click quality audit)";
const CLICK_QUALITY_NEXT = "Apply supabase/migrations/20261210120000_wf_partner_clicks_bot_filter.sql so wf_partner_clicks_audit separates counted human taps from filtered bot spikes.";

/**
 * Read-only partner tap quality audit over [from, to) across wf_viator_clicks,
 * wf_affiliate_clicks, and wf_tp_clicks via public.wf_partner_clicks_audit.
 * Fails loudly as unavailable (never a fake zero) if the view is not applied yet.
 */
export async function partnerClickQuality(from, to, opts = {}) {
  const s = sbAdmin(opts.env);
  if (!s) return { source: srcMissing(CLICK_QUALITY_SOURCE, NEXT), data: null };
  const fromIso = iso(from);
  const toIso = iso(to);
  const cacheImpl = opts.cacheImpl || memTTL;
  const fetchImpl = opts.fetchImpl || fetch;
  try {
    const data = await cacheImpl(`partner-click-quality:${+from}:${+to}`, 2 * 60 * 1000, async () => {
      const pageSize = 1000;
      const maxPages = 10;
      const rows = [];
      let truncated = false;
      for (let page = 0; page < maxPages; page++) {
        const qs = new URLSearchParams({
          select: "source_table,provider,offer_id,has_visitor,counted,not_counted_reason",
          order: "clicked_at.desc",
          limit: String(pageSize),
          offset: String(page * pageSize),
        });
        const url =
          `${s.url}/rest/v1/wf_partner_clicks_audit?${qs.toString()}` +
          `&clicked_at=gte.${encodeURIComponent(fromIso)}` +
          `&clicked_at=lt.${encodeURIComponent(toIso)}`;
        const r = await fetchImpl(url, {
          headers: { apikey: s.key, Authorization: `Bearer ${s.key}` },
          cache: "no-store",
          signal: AbortSignal.timeout(opts.timeoutMs || 6000),
        });
        if (!r.ok) {
          const err = new Error(`partner_click_quality_${r.status}`);
          err.httpStatus = r.status;
          throw err;
        }
        const batch = await r.json();
        if (!Array.isArray(batch)) throw new Error("partner_click_quality_invalid_json");
        rows.push(...batch);
        if (batch.length < pageSize) break;
        if (page === maxPages - 1) truncated = true;
      }
      return { ...summarizePartnerClickQuality(rows), truncated };
    });
    return {
      source: srcOk(CLICK_QUALITY_SOURCE, {
        ...(data && data._stale ? { confidence: "stale-cache" } : {}),
        note: "Counts partner taps from wf_partner_clicks_audit (raw rows preserved; unattached-visitor single-offer bot spikes, bursts, rapid repeats, and synthetic fixtures excluded from counted taps).",
      }),
      data,
    };
  } catch (e) {
    if (e && e.httpStatus === 404) {
      return { source: srcMissing(CLICK_QUALITY_SOURCE, CLICK_QUALITY_NEXT), data: null };
    }
    return { source: srcError(CLICK_QUALITY_SOURCE, e && e.message), data: null };
  }
}

const TAPS_PER_100_SOURCE = "Partner taps per 100 visitors";
const TAPS_PER_100_NEXT = "Ensure SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured and real visitor traffic is recorded in PostHog or public.events.";

/**
 * Compute `taps_per_100_visitors` from counted human partner taps
 * (`wf_partner_clicks_audit`) divided by unique visitors (`posthog.visitors` when
 * connected, else first-party `active_devices` from `public.events`) × 100.
 *
 * AGENTS.md §5 honesty contract:
 *   - Missing/disconnected click-quality or visitor sources return `value: null`
 *     with `connected: false` and explicit `reason` + `nextStep`.
 *   - A zero denominator (`visitors === 0`) returns `value: null` with
 *     `reason: "zero_visitors"` — NEVER a fake 0, NaN, or Infinity.
 */
export function computeTapsPer100Visitors({
  clickQuality,
  posthogVisitors,
  firstPartyDevices,
  posthogSource,
  firstPartySource,
} = {}) {
  const cqOk = Boolean(
    clickQuality &&
    clickQuality.source &&
    clickQuality.source.connected === true &&
    clickQuality.data &&
    Number.isFinite(Number(clickQuality.data.counted)) &&
    Number(clickQuality.data.counted) >= 0,
  );
  if (!cqOk) {
    const cqSrc = clickQuality && clickQuality.source ? clickQuality.source : null;
    const reason = (cqSrc && cqSrc.reason) || "click_quality_unavailable";
    return {
      value: null,
      status: "unavailable",
      reason,
      numerator: null,
      denominator: null,
      numerator_source: (cqSrc && cqSrc.name) || CLICK_QUALITY_SOURCE,
      denominator_source: null,
      denominator_label: null,
      source: reason === "error"
        ? srcError(TAPS_PER_100_SOURCE, (cqSrc && cqSrc.note) || "Partner click quality audit unavailable.")
        : srcMissing(TAPS_PER_100_SOURCE, (cqSrc && cqSrc.nextStep) || CLICK_QUALITY_NEXT),
    };
  }

  const numerator = Number(clickQuality.data.counted);
  const numeratorSource = clickQuality.source.name || CLICK_QUALITY_SOURCE;

  const phConnected = Boolean(posthogSource && posthogSource.connected === true);
  const phNum = posthogVisitors === null || posthogVisitors === undefined || posthogVisitors === ""
    ? NaN
    : Number(posthogVisitors);
  const phValid = phConnected && Number.isFinite(phNum) && phNum >= 0;

  const fpConnected = Boolean(firstPartySource && firstPartySource.connected === true);
  const fpNum = firstPartyDevices === null || firstPartyDevices === undefined || firstPartyDevices === ""
    ? NaN
    : Number(firstPartyDevices);
  const fpValid = fpConnected && Number.isFinite(fpNum) && fpNum >= 0;

  let denominator = null;
  let denominatorSource = null;
  let denominatorLabel = null;
  let fallbackNote = null;

  if (phValid) {
    denominator = phNum;
    denominatorSource = "posthog";
    denominatorLabel = "PostHog unique visitors";
  } else if (fpValid) {
    denominator = fpNum;
    denominatorSource = "first_party_active_devices";
    denominatorLabel = "First-party active devices (Supabase)";
    if (posthogSource && posthogSource.connected === false) {
      fallbackNote = "Using first-party Supabase active_devices while PostHog is unavailable.";
    }
  } else {
    const errNote = (firstPartySource && firstPartySource.note) || (posthogSource && posthogSource.note) || "No visitor source is connected.";
    const isErr = (firstPartySource && firstPartySource.reason === "error") || (posthogSource && posthogSource.reason === "error");
    return {
      value: null,
      status: "unavailable",
      reason: "visitor_source_unavailable",
      numerator,
      denominator: null,
      numerator_source: numeratorSource,
      denominator_source: null,
      denominator_label: null,
      source: isErr
        ? srcError(TAPS_PER_100_SOURCE, errNote)
        : srcMissing(TAPS_PER_100_SOURCE, TAPS_PER_100_NEXT),
    };
  }

  if (denominator <= 0) {
    return {
      value: null,
      status: "unavailable",
      reason: "zero_visitors",
      numerator,
      denominator: 0,
      numerator_source: numeratorSource,
      denominator_source: denominatorSource,
      denominator_label: denominatorLabel,
      note: "No measured visitors in this window yet — rate stays unavailable instead of reporting 0.",
      source: srcOk(TAPS_PER_100_SOURCE, {
        confidence: "unavailable",
        note: fallbackNote || "Zero visitors recorded in this window; taps per 100 visitors is unavailable.",
      }),
    };
  }

  const value = Math.round((numerator / denominator) * 10000) / 100;
  return {
    value,
    status: "measured",
    reason: null,
    numerator,
    denominator,
    numerator_source: numeratorSource,
    denominator_source: denominatorSource,
    denominator_label: denominatorLabel,
    formula: "(counted_partner_taps / visitors) * 100",
    ...(fallbackNote ? { note: fallbackNote } : {}),
    source: srcOk(TAPS_PER_100_SOURCE, {
      confidence: denominatorSource === "posthog" ? "measured" : "mixed",
      note: fallbackNote || `Computed from ${numerator} counted human partner taps divided by ${denominator} ${denominatorLabel}.`,
    }),
  };
}
