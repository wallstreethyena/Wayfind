// Shared owner report for the dashboard and daily email. Business results use
// the last complete ET day; the synthetic checks are measured when gathered.

import { rangeFor, dayStr, SITE_TZ } from "./time.js";
import { trafficCountsContradict, trafficTrackingState, VISIT_TRACKING_REPAIRED_AT } from "./trafficDataQuality.js";
import * as fp from "./sources/firstParty.js";
import { tpStats } from "./sources/travelpayouts.js";
import { selfCheck } from "./sources/synthetic.js";

const DASHBOARD_URL = "https://www.gowayfind.com/command-center";
const AFFILIATE_SCOPE = "Travelpayouts only; other booking channels not included.";
const UNKNOWN_NOTE = "Unknown means the source was unavailable or omitted that field; it is not a measured zero.";
// A review trigger only, never a conversion threshold: place-page opens do not
// prove that an eligible partner action rendered or was seen.
export const PARTNER_PATH_REVIEW_TRIGGER_OPENS = 30;

const number = (value) => {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const integer = (value) => value === null ? "unknown" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
const money = (value) => value === null ? "unknown" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

function errorSource(name, note, now) {
  return { name, connected: false, reason: "error", note: String(note || "collection failed").slice(0, 300), fetchedAt: now.toISOString(), confidence: "unavailable" };
}

function validResult(result, name, now) {
  return result && result.source && Object.prototype.hasOwnProperty.call(result, "data")
    ? result : { source: errorSource(name, "source returned an invalid response", now), data: null };
}

async function bounded(name, collect, timeoutMs, now) {
  let timer;
  try {
    return validResult(await Promise.race([
      Promise.resolve().then(collect),
      new Promise((resolve) => { timer = setTimeout(() => resolve({ source: errorSource(name, `collection exceeded ${timeoutMs}ms`, now), data: null }), timeoutMs); }),
    ]), name, now);
  } catch (error) {
    return { source: errorSource(name, error && error.message, now), data: null };
  } finally {
    clearTimeout(timer);
  }
}

function item(id, title, detail, nextStep, source, anchor, status = "needs_change") {
  return { id, title, detail, nextStep, status, anchor, source };
}

function affiliateUnavailable(source, confirmedBookings) {
  const clickNote = "Partner clicks are not used as a substitute.";
  if (source.reason === "not_configured") return {
    title: "Travelpayouts reporting is not configured",
    detail: `${source.nextStep || "Add TRAVELPAYOUTS_TOKEN to the server environment."} ${clickNote}`,
  };
  if (source.reason === "error") return {
    title: "Travelpayouts reporting failed",
    detail: `The provider request failed${source.note ? `: ${String(source.note).replace(/[.]+$/, "")}` : ""}. ${clickNote}`,
  };
  if (confirmedBookings !== null) return {
    title: "Paid earnings are unknown",
    detail: `Travelpayouts confirmed ${integer(confirmedBookings)} booking${confirmedBookings === 1 ? "" : "s"}, but did not return a usable paid commission total. ${clickNote}`,
  };
  return {
    title: "Confirmed bookings and paid earnings are unknown",
    detail: `Travelpayouts did not provide provider-confirmed totals. ${clickNote}`,
  };
}

function sumSignups(rows) {
  if (!Array.isArray(rows)) return null;
  let sum = 0;
  for (const row of rows) {
    const value = number(row && row.signups);
    if (value === null) return null;
    sum += value;
  }
  return sum;
}

function checksFrom(data) {
  if (!data || !Array.isArray(data.checks)) return null;
  return data.checks.map((check, index) => ({
    key: String((check && check.key) || `check_${index + 1}`),
    name: String((check && (check.label || check.name)) || `Check ${index + 1}`),
    ok: !!(check && check.ok === true),
    status: number(check && check.status),
    ms: number(check && check.ms),
    error: check && check.error ? String(check.error) : null,
  }));
}

function distinct(rows) {
  const seen = new Set();
  return rows.filter((row) => !seen.has(row.id) && seen.add(row.id));
}

export function buildOwnerBriefing({ now = new Date(), period, results = {}, operations = null } = {}) {
  const window = period || rangeFor("yesterday", now);
  const generatedAt = now.toISOString();
  const dateKey = dayStr(window.from);
  const kpis = validResult(results.kpis, "Supabase (first-party events)", now);
  const signupResult = validResult(results.signups, "Supabase Auth signups", now);
  const healthResult = validResult(results.health, "Synthetic check (this server to production)", now);
  const affiliateResult = validResult(results.affiliate, "Travelpayouts", now);
  const k = kpis.data && typeof kpis.data === "object" ? kpis.data : null;
  const partnerClickQualityResult = results.partnerClickQuality
    ? validResult(results.partnerClickQuality, "Supabase (partner click quality audit)", now)
    : null;
  const tapsPer100Visitors = partnerClickQualityResult
    ? fp.computeTapsPer100Visitors({
        clickQuality: partnerClickQualityResult,
        firstPartyDevices: kpis.source.connected === true ? number(k && k.active_devices) : null,
        firstPartySource: kpis.source,
      })
    : null;
  const tp = affiliateResult.data && typeof affiliateResult.data === "object" ? affiliateResult.data : null;
  const paidFieldVerified = !!(tp && Array.isArray(tp.fields_used) && tp.fields_used.includes("paid_profit_usd"));
  const pendingFieldVerified = !!(tp && Array.isArray(tp.fields_used) && tp.fields_used.includes("profit_usd"));
  const checks = healthResult.source.connected === true ? checksFrom(healthResult.data) : null;
  const signupCount = signupResult.source.connected === true ? sumSignups(signupResult.data) : null;
  const trafficState = trafficTrackingState(dateKey, now);
  const metrics = {
    traffic: { visitors: null, deviceCount: kpis.source.connected === true ? number(k && k.active_devices) : null, sessions: kpis.source.connected === true ? number(k && k.sessions) : null, label: "First-party browsers and devices", source: kpis.source, note: "One person can count more than once across browsers and devices." },
    engagement: {
      detailOpens: kpis.source.connected === true ? number(k && k.detail_opens) : null,
      saves: kpis.source.connected === true ? number(k && k.saves) : null,
      shares: kpis.source.connected === true ? number(k && k.shares) : null,
      directions: kpis.source.connected === true ? number(k && k.directions) : null,
      outClicks: kpis.source.connected === true ? number(k && k.out_clicks) : null,
      tapsPer100Visitors,
      source: kpis.source,
    },
    signups: { count: signupCount, source: signupResult.source },
    affiliate: {
      confirmedBookings: affiliateResult.source.connected === true ? number(tp && tp.confirmed_bookings) : null,
      paidEarningsUsd: affiliateResult.source.connected === true && paidFieldVerified ? number(tp && tp.revenue_paid_usd) : null,
      pendingEarningsUsd: affiliateResult.source.connected === true && pendingFieldVerified ? number(tp && tp.revenue_pending_usd) : null,
      source: affiliateResult.source, providerCalendarDate: dateKey,
      definition: "Bookings and earnings are provider-confirmed by Travelpayouts. Clicks are never treated as bookings or earnings.",
    },
  };
  const workingWell = [];
  const failures = [];
  const missing = [];
  const trafficContradiction = trafficCountsContradict(metrics.traffic.deviceCount, metrics.traffic.sessions);

  if (checks && checks.length) {
    const bad = checks.filter((check) => !check.ok);
    if (!bad.length) workingWell.push(`All ${checks.length} production checks passed when checked now.`);
    for (const check of bad) failures.push(item(
      `health-${check.key}`, `${check.name} failed its current health check`,
      check.error || (check.status === null ? "No HTTP status was returned." : `HTTP ${check.status}${check.ms === null ? "." : ` in ${check.ms}ms.`}`),
      "Open Health, check the failed page or service, and restore it.", healthResult.source, "health",
    ));
  } else missing.push(item("missing-health", "Current site health is unknown", "The automatic checks did not return a result.", "Open Health and run the automatic checks again.", healthResult.source, "health", "unknown"));

  if (metrics.traffic.deviceCount === null || metrics.traffic.sessions === null) {
    missing.push(item("missing-traffic", "Yesterday's traffic is unknown", "Browser, device, or visit totals were unavailable.", "Check the traffic connection in Visitors.", kpis.source, "traffic", "unknown"));
  } else if (trafficState === "historical_repaired" || trafficState === "active_known_incident") {
    const repaired = trafficState === "historical_repaired";
    const visitEvidence = metrics.traffic.sessions === 0
      ? "No visit events were recorded, but this must not be read as zero actual visits."
      : `${integer(metrics.traffic.sessions)} visit events were recorded, but the total is incomplete and must not be treated as the day's full visit count.`;
    missing.push(item("historical-session-gap", repaired ? "Yesterday includes a repaired visit-tracking gap" : "Yesterday overlaps the known visit-tracking incident",
      `${integer(metrics.traffic.deviceCount)} browsers and devices were recorded during the known session-writer incident. ${visitEvidence}`,
      repaired ? `Keep the device and action counts as historical context only. Visit recording was repaired in production on ${new Date(VISIT_TRACKING_REPAIRED_AT).toLocaleString("en-US", { timeZone: SITE_TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })}.` : "Do not judge traffic from visit totals until the production repair is live.",
      kpis.source, "traffic", "unknown"));
  } else if (trafficContradiction) {
    const missingVisits = metrics.traffic.deviceCount > 0;
    failures.push(item(missingVisits ? "traffic-session-gap" : "traffic-device-gap", "Traffic counters need attention",
      missingVisits
        ? `${integer(metrics.traffic.deviceCount)} browsers and devices were recorded, but no visit events were recorded. This does not establish that people made no visits.`
        : `${integer(metrics.traffic.sessions)} visit events were recorded, but no browser or device identifiers were counted. Sessions with missing device identifiers cannot support a reliable audience count.`,
      "Open Visitors and check both visit recording and device identifiers before judging audience quality.", kpis.source, "traffic"));
  } else if (metrics.traffic.deviceCount > 0 || metrics.traffic.sessions > 0) {
    workingWell.push(`Wayfind measured ${integer(metrics.traffic.deviceCount)} browsers and devices and ${integer(metrics.traffic.sessions)} visits yesterday. One person can count more than once across browsers and devices.`);
  }
  const engagementValues = [metrics.engagement.detailOpens, metrics.engagement.saves, metrics.engagement.shares, metrics.engagement.directions, metrics.engagement.outClicks];
  if (engagementValues.some((value) => value === null)) missing.push(item("missing-engagement", "Yesterday's product actions are unknown", "Place pages opened, saves, shares, directions, or partner clicks were unavailable.", "Check the tracking connection in Visitors.", kpis.source, "journey", "unknown"));
  else if (engagementValues.some((value) => value > 0)) workingWell.push(`${integer(metrics.engagement.detailOpens)} place pages opened, ${integer(metrics.engagement.saves)} saves, ${integer(metrics.engagement.shares)} shares, and ${integer(metrics.engagement.outClicks)} partner clicks were measured yesterday.`);

  if (signupCount === null || signupResult.source.connected !== true) missing.push(item("missing-signups", "Yesterday's signups are unknown", "The signup total was unavailable or invalid.", "Check the signup connection in Signups.", signupResult.source, "retention", "unknown"));
  else if (signupCount > 0) workingWell.push(`${integer(signupCount)} account signup${signupCount === 1 ? "" : "s"} were recorded yesterday.`);

  if (metrics.affiliate.confirmedBookings === null || metrics.affiliate.paidEarningsUsd === null) {
    const unavailable = affiliateUnavailable(affiliateResult.source, metrics.affiliate.confirmedBookings);
    missing.push(item("missing-affiliate", unavailable.title, unavailable.detail, "Check the earnings connection in Places & tickets.", affiliateResult.source, "places", "unknown"));
  } else if (metrics.affiliate.confirmedBookings > 0 || metrics.affiliate.paidEarningsUsd > 0) {
    workingWell.push(`Travelpayouts confirmed ${integer(metrics.affiliate.confirmedBookings)} booking${metrics.affiliate.confirmedBookings === 1 ? "" : "s"} and ${money(metrics.affiliate.paidEarningsUsd)} in paid earnings yesterday.`);
  }

  const trafficEvidence = trafficState === "comparable_repaired" && !trafficContradiction && metrics.traffic.deviceCount > 0 && metrics.traffic.sessions > 0
    ? item("traffic-denominator-recorded", "Visit events were recorded on a comparable completed day", `${integer(metrics.traffic.deviceCount)} browsers and devices and ${integer(metrics.traffic.sessions)} visit events were recorded on a complete repaired-era day. Their presence makes the day eligible for comparison; it does not prove every visit was captured.`, "Count this as one eligible comparison day; wait for seven internally consistent completed days before judging a traffic trend.", kpis.source, "traffic", "routine")
    : null;
  let partnerEvidence = null;
  if (!engagementValues.some((value) => value === null)) {
    if (metrics.engagement.detailOpens < PARTNER_PATH_REVIEW_TRIGGER_OPENS && metrics.engagement.outClicks === 0) {
      partnerEvidence = item("partner-path-sample-small", "Partner-click evidence is too thin to judge", `${integer(metrics.engagement.detailOpens)} place-page opens and 0 partner clicks were recorded. Eligible partner-action exposure is not measured, so this is not evidence of a conversion failure.`, `Wait for ${PARTNER_PATH_REVIEW_TRIGGER_OPENS} measured opens before even reviewing the path, then verify eligible action exposure first.`, kpis.source, "journey", "routine");
    } else if (metrics.engagement.detailOpens >= PARTNER_PATH_REVIEW_TRIGGER_OPENS && metrics.engagement.outClicks === 0) {
      partnerEvidence = item("partner-path-review-trigger", "The partner path has enough opens for a routine inspection", `${integer(metrics.engagement.detailOpens)} place-page opens and 0 partner clicks crossed the ${PARTNER_PATH_REVIEW_TRIGGER_OPENS}-open review trigger. Opens include places without an eligible partner action, and action exposure is not measured, so this is not a conversion failure.`, "Review whether eligible partner actions rendered and were exposed before considering any conversion change.", kpis.source, "journey", "routine");
    } else {
      partnerEvidence = item("partner-path-measured", "Partner-path counters were recorded", `${integer(metrics.engagement.detailOpens)} place-page opens and ${integer(metrics.engagement.outClicks)} partner click${metrics.engagement.outClicks === 1 ? "" : "s"} were recorded. These independent counters do not establish that an open produced a click, and eligible action exposure is not measured.`, "No partner-path repair is indicated by these counters; verify eligible exposure before interpreting a conversion rate.", kpis.source, "journey", "routine");
    }
  }
  const intentTotal = engagementValues.slice(1, 4).every((value) => value !== null)
    ? metrics.engagement.saves + metrics.engagement.shares + metrics.engagement.directions : null;
  const intentEvidence = intentTotal === null ? null : item("intent-actions-measured",
    intentTotal > 0 ? "High-intent actions were measured" : "No high-intent action was measured",
    `${integer(metrics.engagement.saves)} saves, ${integer(metrics.engagement.shares)} shares, and ${integer(metrics.engagement.directions)} direction taps were recorded.`,
    intentTotal > 0 ? "No intent-tracking repair is indicated by this report." : "Treat this as an observed zero, not a defect; wait for a multi-day baseline before judging demand.",
    kpis.source, "places", "routine");
  const routine = [trafficEvidence, partnerEvidence, intentEvidence].filter(Boolean);
  const needsChanges = distinct([...failures, ...missing]);
  const cards = distinct([...failures, ...missing, ...routine]).slice(0, 3);
  const status = failures.length ? "attention" : missing.length ? "limited" : "healthy";
  const healthPassed = checks ? checks.filter((check) => check.ok).length : null;
  const affiliateOnlyMissing = !failures.length && missing.length === 1 && missing[0].id === "missing-affiliate" && metrics.traffic.deviceCount !== null;
  const summary = {
    status,
    headline: status === "attention" ? "A measured issue needs attention" : needsChanges.some((row) => row.id === "historical-session-gap") ? "Yesterday includes a repaired visit-tracking gap" : affiliateOnlyMissing ? "Traffic is reporting. Earnings need attention." : status === "limited" ? "Some owner metrics are unavailable" : "Yesterday’s tracked metrics",
    detail: `Yesterday: ${integer(metrics.traffic.deviceCount)} browsers and devices, ${integer(signupCount)} signups, ${integer(metrics.affiliate.confirmedBookings)} provider-confirmed bookings, and ${money(metrics.affiliate.paidEarningsUsd)} paid earnings. ${AFFILIATE_SCOPE} Health checked now: ${healthPassed === null ? "unknown" : `${healthPassed} of ${checks.length} passed`}.`,
  };
  return {
    schemaVersion: "wayfind-owner-briefing-v1", generatedAt, dateKey,
    period: { key: "yesterday", label: "Yesterday", from: window.from.toISOString(), to: window.to.toISOString(), complete: true, timeZone: SITE_TZ },
    title: `Yesterday — ${new Intl.DateTimeFormat("en-US", { timeZone: SITE_TZ, month: "long", day: "numeric", year: "numeric" }).format(window.from)} · health checked now`,
    summary, unknownNote: UNKNOWN_NOTE, workingWell, needsChanges, improvements: cards, cards, metrics,
    health: { checkedAt: generatedAt, checks, source: healthResult.source },
    sources: { firstParty: kpis.source, signups: signupResult.source, health: healthResult.source, travelpayouts: affiliateResult.source },
    operations,
  };
}

export async function gatherOwnerBriefing(now = new Date(), opts = {}) {
  const current = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(current.getTime())) throw new TypeError("gatherOwnerBriefing requires a valid date");
  const period = rangeFor("yesterday", current);
  const timeoutMs = Math.max(1, Math.min(9500, number(opts.timeoutMs) || 9000));
  const env = opts.env || process.env;
  const collectors = opts.collectors || {};
  const calls = {
    kpis: ["Supabase (first-party events)", collectors.kpis ? (() => collectors.kpis(period.from, period.to)) : (() => fp.kpis(period.from, period.to))],
    signups: ["Supabase Auth signups", collectors.signups ? (() => collectors.signups(period.from, period.to)) : (() => fp.signups(period.from, period.to))],
    health: ["Synthetic check (this server to production)", collectors.health ? (() => collectors.health(now)) : (() => selfCheck(opts.selfCheckOptions || {}))],
    affiliate: ["Travelpayouts", collectors.affiliate ? (() => {
      const providerDay = dayStr(period.from);
      return collectors.affiliate(new Date(`${providerDay}T00:00:00.000Z`), new Date(`${providerDay}T23:59:59.999Z`));
    }) : (() => {
      const providerDay = dayStr(period.from);
      return tpStats(new Date(`${providerDay}T00:00:00.000Z`), new Date(`${providerDay}T23:59:59.999Z`), { env, timeoutMs: Math.min(timeoutMs, 8500) });
    })],
  };
  if (collectors.partnerClickQuality || !opts.collectors) {
    calls.partnerClickQuality = [
      "Supabase (partner click quality audit)",
      collectors.partnerClickQuality
        ? (() => collectors.partnerClickQuality(period.from, period.to))
        : (() => fp.partnerClickQuality(period.from, period.to)),
    ];
  }
  const entries = await Promise.all(Object.entries(calls).map(async ([key, [name, collect]]) => [key, await bounded(name, collect, timeoutMs, current)]));
  return buildOwnerBriefing({ now: current, period, results: Object.fromEntries(entries), operations: opts.operations || null });
}

export function withBriefingOperations(briefing, operations) { return { ...briefing, operations: operations || null }; }

function sections(briefing) {
  const m = briefing.metrics;
  const out = [
    { title: "Summary", rows: [briefing.summary.headline, briefing.summary.detail] },
    { title: "Yesterday's numbers", rows: [
      `Traffic: ${integer(m.traffic.deviceCount)} browsers and devices · ${integer(m.traffic.sessions)} visits (one person can count more than once across browsers and devices)`,
      `Engagement: ${integer(m.engagement.detailOpens)} place pages opened · ${integer(m.engagement.saves)} saves · ${integer(m.engagement.shares)} shares · ${integer(m.engagement.directions)} directions · ${integer(m.engagement.outClicks)} partner clicks${m.engagement.tapsPer100Visitors && m.engagement.tapsPer100Visitors.value != null ? ` · ${m.engagement.tapsPer100Visitors.value} taps per 100 visitors (${integer(m.engagement.tapsPer100Visitors.numerator)} counted)` : ""}`,
      `Growth: ${integer(m.signups.count)} account signups`,
      `Affiliate (${AFFILIATE_SCOPE}): ${integer(m.affiliate.confirmedBookings)} provider-confirmed bookings · ${money(m.affiliate.paidEarningsUsd)} paid earnings · ${money(m.affiliate.pendingEarningsUsd)} pending earnings`,
    ] },
    { title: "Working well", rows: briefing.workingWell.length ? briefing.workingWell.slice(0, 3) : ["No positive result could be confirmed from the available sources."] },
    { title: "Needs changes", rows: briefing.needsChanges.length ? briefing.needsChanges.map((row) => row.title) : ["No measured problem or missing source needs attention."] },
    { title: "Three next actions", rows: briefing.cards },
  ];
  if (briefing.operations && briefing.operations.osmWarm) {
    const o = briefing.operations.osmWarm;
    // Unit = OSM region (lib/osmRegional.REGIONS). Every region lands in
    // exactly one status, so the five counts sum to the total. "stale" is a
    // FAILED refresh whose visitors still get the last good copy; it is
    // shown as a failure, never folded into "cached".
    const n = (k) => integer(number(o[k]) || 0);
    const rows = [];
    if (o.unit === "region") {
      rows.push(`${n("refreshed")} refreshed · ${n("cached")} still fresh · ${n("stale")} refresh failed (serving last good copy) · ${n("unavailable")} refresh failed (no copy) · ${n("deferred")} not attempted, of ${n("total")} regions`);
      const sum = ["refreshed", "cached", "stale", "unavailable", "deferred"].reduce((t, k) => t + (number(o[k]) || 0), 0);
      if (sum !== number(o.total)) rows.push(`Counts do not reconcile (${integer(sum)} vs ${n("total")}); check the warm result.`);
      const why = Object.entries(o.regions || {}).filter(([, r]) => r && r.why).map(([slug, r]) => `${slug}: ${r.why}`);
      if (why.length) rows.push(`Why: ${why.join(", ")}`);
      if (o.error) rows.push(`The refresh stopped with an error: ${o.error}`);
      if (o.breaker && o.breaker.open) rows.push(`Provider cooldown is on (${o.breaker.reason || "rate limit"}); refreshes pause until it ends.`);
    } else {
      rows.push(`${n("live")} refreshed · ${n("cached")} cached · ${n("missed")} unavailable of ${n("total")} markets`);
    }
    out.push({ title: "Parks & beaches data refresh", rows });
  }
  if (briefing.operations && Array.isArray(briefing.operations.notes) && briefing.operations.notes.length) out.push({ title: "Today's reminders", rows: briefing.operations.notes.map(String) });
  out.push({ title: "About unknown values", rows: [briefing.unknownNote] });
  return out;
}

export function briefingText(briefing) {
  const lines = [briefing.title, `Generated ${briefing.generatedAt}`, `Dashboard: ${DASHBOARD_URL}`, ""];
  for (const section of sections(briefing)) {
    lines.push(section.title);
    section.rows.forEach((row, index) => lines.push(typeof row === "string" ? `${index + 1}. ${row}` : `${index + 1}. ${row.title}\n   ${row.detail}\n   Next: ${row.nextStep}`));
    lines.push("");
  }
  return lines.join("\n").trim();
}

const escapeHtml = (value) => String(value == null ? "unknown" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");

export function briefingHtml(briefing) {
  const rows = (items) => items.map((row) => typeof row === "string"
    ? `<li style="margin:0 0 10px">${escapeHtml(row)}</li>`
    : `<li style="margin:0 0 14px"><strong style="color:${row.status === "needs_change" ? "#ff9a52" : "#ffd2a8"}">${escapeHtml(row.title)}</strong><br><span style="color:#c8c3bb">${escapeHtml(row.detail)}</span><br><span style="color:#fff1e5">Next: ${escapeHtml(row.nextStep)}</span></li>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#0f0d0b;color:#fff8f1;font:15px/1.55 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif"><main style="max-width:600px;margin:0 auto;padding:28px 18px 40px"><header style="padding:24px;border:1px solid #573018;border-radius:18px;background:#1c130e"><div style="color:#ff8a3d;font-size:12px;font-weight:800;letter-spacing:.14em">WAYFIND · OWNER BRIEFING</div><h1 style="font-size:27px;line-height:1.2;margin:8px 0">${escapeHtml(briefing.title)}</h1><p style="margin:0;color:#aaa198;font-size:13px">Generated ${escapeHtml(briefing.generatedAt)}</p></header>${sections(briefing).map((section) => `<section style="margin-top:14px;padding:18px 20px;background:#191512;border:1px solid #362419;border-radius:14px"><h2 style="margin:0 0 12px;color:#ff8a3d;font-size:17px">${escapeHtml(section.title)}</h2><ol style="margin:0;padding-left:21px">${rows(section.rows)}</ol></section>`).join("")}<a href="${DASHBOARD_URL}" style="display:block;margin-top:18px;padding:14px 18px;text-align:center;border-radius:12px;background:#f26a21;color:#160d08;text-decoration:none;font-weight:800">Open Command Center</a></main></body></html>`;
}

export async function sendOwnerBriefingEmail({ briefing, apiKey, from, to, fetchImpl = fetch, timeoutMs = 10000, idempotencyKey } = {}) {
  if (!briefing || !apiKey || !from || !to) return { ok: false, status: 503, reason: "email_not_configured", id: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST", cache: "no-store", signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey || `wayfind-owner-briefing-${briefing.dateKey}` },
      body: JSON.stringify({ from, to: [to], subject: `Wayfind owner briefing — Yesterday, ${briefing.dateKey}${briefing.summary.status === "healthy" ? " ✓" : " ⚠"}`, text: briefingText(briefing), html: briefingHtml(briefing) }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, status: response.status || 502, reason: response.status === 409 ? "idempotency_conflict" : "email_provider_error", conflict: response.status === 409, note: String((payload && (payload.message || payload.error)) || `Resend HTTP ${response.status}`).slice(0, 200), id: null };
    const id = payload && typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : null;
    return id ? { ok: true, status: response.status, reason: null, id } : { ok: false, status: 502, reason: "email_confirmation_missing", id: null };
  } catch (error) {
    return { ok: false, status: 502, reason: error && error.name === "AbortError" ? "email_timeout" : "email_send_failed", note: String((error && error.message) || "send failed").slice(0, 200), id: null };
  } finally { clearTimeout(timer); }
}
