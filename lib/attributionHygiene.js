// lib/attributionHygiene.js — Deterministic synthetic-row predicates & analytical exclusion
// for revenue attribution tables (`wf_viator_clicks`, `wf_tp_clicks`).
//
// Why analytical exclusion ships BEFORE any destructive table cleanup (Mission 4):
//   1. Revenue attribution carries a higher deletion bar than ordinary test data.
//   2. Stopping the writer + excluding synthetic rows analytically guarantees all
//      reporting, reconcilers, and operator dashboards read clean customer truth
//      immediately, with zero risk of deleting a real click.

import crypto from "node:crypto";

/**
 * Exact deterministic predicate identifying synthetic `wf_viator_clicks` fixture rows.
 * Every guard-leaked row in production carries `offer_id = '1234P5'` from
 * `https://www.viator.com/tours/Orlando/Airboat/d827-1234P5` (not a real Viator tour;
 * Orlando's destination ID is d663, and 1234P5 is the repo's hardcoded guard fixture).
 */
export function isSyntheticViatorClickRow(row) {
  if (!row || typeof row !== "object") return false;
  const offerId = String(row.offer_id || "").trim();
  const campaign = String(row.placement_campaign || "").trim();
  const surface = String(row.surface || "").trim().toLowerCase();
  const contentId = String(row.content_id || "").trim();

  if (offerId.toUpperCase() === "1234P5") return true;
  if (/^(?:guardtest|fixture|test_offer)[-_]/i.test(offerId)) return true;
  if (/(?:^|-)1234p5$/i.test(campaign) || /\bguardtest\b/i.test(campaign)) return true;
  if (surface === "qa") return true;
  if (/^(?:guardtest|claude-verify|codex-verify|synthetic-probe)/i.test(contentId)) return true;
  return false;
}

/**
 * Exact deterministic predicate identifying synthetic `wf_tp_clicks` QA rows
 * (e.g., `surface = 'qa'`, `content_id = 'claude-verify-20260923'`).
 */
export function isSyntheticTravelpayoutsClickRow(row) {
  if (!row || typeof row !== "object") return false;
  const offerId = String(row.offer_id || "").trim();
  const surface = String(row.surface || "").trim().toLowerCase();
  const contentId = String(row.content_id || "").trim();

  if (surface === "qa") return true;
  if (/^(?:1234P5|guardtest|fixture|test_offer)/i.test(offerId)) return true;
  if (/^(?:guardtest|claude-verify|codex-verify|synthetic-probe)/i.test(contentId)) return true;
  return false;
}

/**
 * PostgREST query filter fragment excluding synthetic `wf_viator_clicks` rows analytically.
 */
export const VIATOR_CLEAN_CLICKS_POSTGREST_FILTER =
  "offer_id=neq.1234P5&surface=neq.qa";

export const VIATOR_SYNTHETIC_FIXTURE_POSTGREST_FILTER = "offer_id=eq.1234P5";

/**
 * PostgREST query filter fragment excluding synthetic `wf_tp_clicks` rows analytically.
 */
export const TP_CLEAN_CLICKS_POSTGREST_FILTER = "surface=neq.qa";

export function filterCleanViatorClicks(rows) {
  return (Array.isArray(rows) ? rows : []).filter((r) => !isSyntheticViatorClickRow(r));
}

export function filterCleanTravelpayoutsClicks(rows) {
  return (Array.isArray(rows) ? rows : []).filter(
    (r) => !isSyntheticTravelpayoutsClickRow(r),
  );
}

// ── Partner tap bot-spike & quality classification (mirrors SQL views) ──────
// Keep thresholds in exact lockstep with
// supabase/migrations/20261210120000_wf_partner_clicks_bot_filter.sql.
export const CLICK_QUALITY_RULES = Object.freeze({
  REPEAT_WINDOW_MS: 5_000,
  BURST_GAP_MS: 15_000,
  BURST_MIN_DISTINCT_OFFERS: 3,
  BURST_ADJACENT_MS: 2_000,
  VIATOR_UNATTACHED_HOURLY_WINDOW_MS: 3_600_000, // +/- 1h around clicked_at
  VIATOR_UNATTACHED_HOURLY_MIN: 10,
  VIATOR_UNATTACHED_HOURLY_RATIO: 0.80,
  VIATOR_UNATTACHED_DAILY_WINDOW_MS: 43_200_000, // +/- 12h around clicked_at
  VIATOR_UNATTACHED_DAILY_MIN: 25,
  VIATOR_UNATTACHED_DAILY_RATIO: 0.85,
  VIATOR_UNATTACHED_CHAIN_MIN: 5,
});

export function hasAttachedVisitor(row) {
  if (!row || typeof row !== "object") return false;
  return Boolean(
    (typeof row.visitor_context_hash === "string" && row.visitor_context_hash.trim()) ||
    (typeof row.gclid === "string" && row.gclid.trim()) ||
    (typeof row.gbraid === "string" && row.gbraid.trim()) ||
    (typeof row.wbraid === "string" && row.wbraid.trim()),
  );
}

/**
 * Pure JS mirror of public.wf_viator_click_quality.
 * Preserves every row (nothing deleted) and annotates:
 *   has_visitor, not_counted_reason (null | 'synthetic_fixture' | 'burst' |
 *   'unattached_offer_spike' | 'repeat'), counted (boolean).
 */
export function classifyViatorClickRows(rows) {
  const input = Array.isArray(rows) ? rows : [];
  if (!input.length) return [];

  const items = input.map((row, index) => {
    const ms = Date.parse(row && row.clicked_at ? row.clicked_at : "");
    return {
      row,
      index,
      ms: Number.isFinite(ms) ? ms : 0,
      token: String((row && row.click_token) || ""),
      provider: String((row && row.provider) || "viator"),
      offerId: String((row && row.offer_id) || ""),
      surface: String((row && row.surface) || ""),
      hasVisitor: hasAttachedVisitor(row),
      isSynthetic: isSyntheticViatorClickRow(row),
    };
  });

  items.sort((a, b) => (a.ms !== b.ms ? a.ms - b.ms : a.token < b.token ? -1 : a.token > b.token ? 1 : a.index - b.index));

  // Runs separated by > 15s gaps
  const runOffers = new Map();
  const runUnattachedSame = new Map();
  let runId = 0;
  for (let i = 0; i < items.length; i++) {
    const cur = items[i];
    const prev = i > 0 ? items[i - 1] : null;
    if (!prev || cur.ms - prev.ms > CLICK_QUALITY_RULES.BURST_GAP_MS) runId += 1;
    cur.runId = runId;
    if (!runOffers.has(runId)) runOffers.set(runId, new Set());
    if (!cur.isSynthetic) {
      runOffers.get(runId).add(cur.offerId);
      if (!cur.hasVisitor) {
        const k = `${runId}|${cur.offerId}`;
        runUnattachedSame.set(k, (runUnattachedSame.get(k) || 0) + 1);
      }
    }
  }

  // Per-(provider, offerId, surface) previous timestamp for < 5s repeat check
  const lastSame = new Map();
  for (const cur of items) {
    const k = `${cur.provider}|${cur.offerId}|${cur.surface}`;
    cur.prevSameMs = lastSame.has(k) ? lastSame.get(k) : null;
    lastSame.set(k, cur.ms);
  }

  // Per-offer sliding windows for unattached_2h (+/-1h) and unattached_24h / total_24h (+/-12h)
  const byOffer = new Map();
  for (const cur of items) {
    let list = byOffer.get(cur.offerId);
    if (!list) { list = []; byOffer.set(cur.offerId, list); }
    list.push(cur);
  }
  for (const list of byOffer.values()) {
    let l2h = 0, r2h = 0, unatt2h = 0;
    let l24 = 0, r24 = 0, unatt24 = 0, total24 = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i].ms;
      while (r2h < list.length && list[r2h].ms <= t + CLICK_QUALITY_RULES.VIATOR_UNATTACHED_HOURLY_WINDOW_MS) {
        if (!list[r2h].isSynthetic && !list[r2h].hasVisitor) unatt2h += 1;
        r2h += 1;
      }
      while (l2h < list.length && list[l2h].ms < t - CLICK_QUALITY_RULES.VIATOR_UNATTACHED_HOURLY_WINDOW_MS) {
        if (!list[l2h].isSynthetic && !list[l2h].hasVisitor) unatt2h -= 1;
        l2h += 1;
      }
      while (r24 < list.length && list[r24].ms <= t + CLICK_QUALITY_RULES.VIATOR_UNATTACHED_DAILY_WINDOW_MS) {
        if (!list[r24].isSynthetic) {
          total24 += 1;
          if (!list[r24].hasVisitor) unatt24 += 1;
        }
        r24 += 1;
      }
      while (l24 < list.length && list[l24].ms < t - CLICK_QUALITY_RULES.VIATOR_UNATTACHED_DAILY_WINDOW_MS) {
        if (!list[l24].isSynthetic) {
          total24 -= 1;
          if (!list[l24].hasVisitor) unatt24 -= 1;
        }
        l24 += 1;
      }
      list[i].unattached2h = unatt2h;
      list[i].unattached24h = unatt24;
      list[i].total24h = total24;
    }
  }

  return items.map((cur, i) => {
    const prev = i > 0 ? items[i - 1] : null;
    const next = i + 1 < items.length ? items[i + 1] : null;
    const distinctInRun = (runOffers.get(cur.runId) || new Set()).size;
    const adjBurst =
      (prev && prev.offerId !== cur.offerId && cur.ms - prev.ms < CLICK_QUALITY_RULES.BURST_ADJACENT_MS) ||
      (next && next.offerId !== cur.offerId && next.ms - cur.ms < CLICK_QUALITY_RULES.BURST_ADJACENT_MS);
    const sameChain = runUnattachedSame.get(`${cur.runId}|${cur.offerId}`) || 0;
    const ratio24 = cur.total24h > 0 ? cur.unattached24h / cur.total24h : 0;

    let reason = null;
    if (cur.isSynthetic) {
      reason = "synthetic_fixture";
    } else if (distinctInRun >= CLICK_QUALITY_RULES.BURST_MIN_DISTINCT_OFFERS || adjBurst) {
      reason = "burst";
    } else if (
      !cur.hasVisitor &&
      (
        (cur.unattached2h >= CLICK_QUALITY_RULES.VIATOR_UNATTACHED_HOURLY_MIN && ratio24 >= CLICK_QUALITY_RULES.VIATOR_UNATTACHED_HOURLY_RATIO) ||
        (cur.unattached24h >= CLICK_QUALITY_RULES.VIATOR_UNATTACHED_DAILY_MIN && ratio24 >= CLICK_QUALITY_RULES.VIATOR_UNATTACHED_DAILY_RATIO) ||
        sameChain >= CLICK_QUALITY_RULES.VIATOR_UNATTACHED_CHAIN_MIN
      )
    ) {
      reason = "unattached_offer_spike";
    } else if (cur.prevSameMs !== null && cur.ms - cur.prevSameMs < CLICK_QUALITY_RULES.REPEAT_WINDOW_MS) {
      reason = "repeat";
    }

    return {
      ...cur.row,
      has_visitor: cur.hasVisitor,
      not_counted_reason: reason,
      counted: reason === null,
    };
  });
}

/**
 * Aggregate raw, counted, and filtered bot clicks with per-reason and top-offer
 * audit breakdowns. Works on rows from classifyViatorClickRows() or
 * public.wf_partner_clicks_audit.
 */
export function summarizePartnerClickQuality(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const byReason = {
    unattached_offer_spike: 0,
    burst: 0,
    same_offer_burst: 0,
    repeat: 0,
    synthetic_fixture: 0,
    other: 0,
  };
  const byProvider = {};
  const filteredByOffer = new Map();
  let counted = 0;
  let filtered = 0;
  let attachedVisitorClicks = 0;
  let unattachedCountedClicks = 0;

  for (const r of list) {
    if (!r || typeof r !== "object") continue;
    const provider = String(r.provider || "unknown").toLowerCase();
    const offerId = String(r.offer_id || "unknown");
    const reason = r.not_counted_reason ? String(r.not_counted_reason) : null;
    const isCounted = reason === null && r.counted !== false;
    if (!byProvider[provider]) byProvider[provider] = { raw: 0, counted: 0, filtered: 0 };
    byProvider[provider].raw += 1;

    if (isCounted) {
      counted += 1;
      byProvider[provider].counted += 1;
      if (r.has_visitor === true) attachedVisitorClicks += 1;
      else if (r.has_visitor === false) unattachedCountedClicks += 1;
    } else {
      filtered += 1;
      byProvider[provider].filtered += 1;
      if (reason && Object.prototype.hasOwnProperty.call(byReason, reason)) byReason[reason] += 1;
      else byReason.other += 1;
      const key = `${provider}:${offerId}`;
      const entry = filteredByOffer.get(key) || { provider, offer_id: offerId, filtered: 0, primary_reason: reason || "other" };
      entry.filtered += 1;
      filteredByOffer.set(key, entry);
    }
  }

  const topFilteredOffers = [...filteredByOffer.values()]
    .sort((a, b) => b.filtered - a.filtered)
    .slice(0, 10);

  return {
    raw: counted + filtered,
    counted,
    filtered,
    attachedVisitorClicks,
    unattachedCountedClicks,
    byReason,
    byProvider,
    topFilteredOffers,
  };
}

/**
 * Compute deterministic SHA-256 digest over a sorted list of `click_token`s
 * for archive-before-delete verification (Mission 4).
 */
export function hashClickTokenSet(tokens) {
  const sorted = [...new Set((tokens || []).map((t) => String(t || "").trim()).filter(Boolean))].sort();
  const h = crypto.createHash("sha256");
  for (const t of sorted) {
    h.update(t, "utf8");
    h.update("\n", "utf8");
  }
  return {
    count: sorted.length,
    sha256: h.digest("hex"),
  };
}
