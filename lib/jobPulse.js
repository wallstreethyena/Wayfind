// lib/jobPulse.js — "it ran" and "it accomplished something" are separate facts.
//
// THE FAILURE THIS ANSWERS. atlas-build returned HTTP 200 on every invocation
// for five days while publishing nothing: 525 rows written, 0 published. Four
// layers reported green — the 200s, a guard asserting the cron was scheduled, an
// env audit that only checked key PRESENCE, and an Anthropic spend column nobody
// read. The earliest available signal was that spend dropped to zero on
// 2026-07-22 and stayed there. Nothing was watching it.
//
// The generic shape: a job that ATTEMPTS work and SUCCEEDS at none of it,
// repeatedly. Nothing about that is specific to atlas-build or to Anthropic — the
// same pattern catches Places going quiet, blurbs, or any metered job added
// later. So every metered job records attempted/succeeded per run and
// /api/cron/job-watch reads the streak.
//
// DELIBERATELY NOT a provider billing integration. Billing APIs lag hours to
// days, and the fact we care about — this job stopped accomplishing anything —
// is observable locally and immediately.
//
// FAIL-SOFT, ALWAYS. A pulse write must never break the job it is measuring.
// Every function here swallows its own errors and returns a boolean.

import { sbEnv } from "./serverCache.js";
import { TRUTH_JOB, isDeferredOnlyNote } from "./eventSafety.js";

/**
 * Record one run. Call it once, at the END of a metered job, on EVERY path
 * including the failure paths — a job that only pulses when it succeeds is
 * exactly as blind as one that never pulses at all.
 *
 *   attempted  units of work the run took on (0 = idle, nothing to do)
 *   succeeded  units that produced the thing the job exists to produce
 *   note       short dominant failure reason, so the alert can say WHAT broke
 */
// THE DESTRUCTURED SIGNATURE IS LOAD-BEARING. scripts/check-job-pulse-contract.mjs
// derives the set of legal option keys by READING this parameter list, then
// checks every recordPulse call site against it — because an unknown key is
// dropped silently, leaving attempted/succeeded at 0 so job-watch reads a dying
// job as idle. Collapsing this to `(job, opts)` emptied that contract and made
// all 172 call sites look wrong; the guard caught it immediately, which is the
// system working. Keep the keys spelled out here.
export async function recordPulse(job, { attempted = 0, succeeded = 0, failed = null, note = null } = {}) {
  const r = await recordPulseDetailed(job, { attempted, succeeded, failed, note });
  return r.ok;
}

/**
 * The same write, with the OUTCOME it actually had.
 *
 * WHY THIS EXISTS (2026-09-09). recordPulse returns a bare boolean, and that
 * boolean collapses three different states into one:
 *
 *     the row was written                       -> true
 *     the server refused it (4xx/5xx)           -> false
 *     the request timed out or the socket died  -> false
 *
 * The third is not the second. The abort happens CLIENT-side; the server may
 * already have committed. Observed live the day this was written: a heartbeat
 * printed "NOT RECORDED", and the row was sitting in the table (id 8788). An
 * instrument that reports a successful write as a failure is lying about
 * itself, which is the exact defect class this whole lane exists to catch — so
 * the boolean stays for every existing caller, and anything that REPORTS on
 * the write uses this instead and says "unknown" when it does not know.
 *
 * Returns { ok, status, indeterminate, error }:
 *   ok             true only on a 2xx that was actually read back
 *   status         the HTTP status when one was received, else null
 *   indeterminate  the request never completed — the row MAY exist
 *   error          short message, never a credential
 */
export async function recordPulseDetailed(job, { attempted = 0, succeeded = 0, failed = null, note = null } = {}) {
  const s = sbEnv();
  if (!s || !s.url || !s.key) {
    return { ok: false, status: null, indeterminate: false, error: "no Supabase env (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" };
  }
  const body = {
    job: String(job).slice(0, 80),
    attempted: Math.max(0, attempted | 0),
    succeeded: Math.max(0, succeeded | 0),
    failed: failed == null ? Math.max(0, (attempted | 0) - (succeeded | 0)) : Math.max(0, failed | 0),
    note: note == null ? null : String(note).slice(0, 200),
  };
  try {
    const r = await fetch(`${s.url}/rest/v1/wf_job_pulse`, {
      method: "POST",
      cache: "no-store",
      // 15s, not 10s. A cold process pays DNS + TLS before the first byte and
      // was measured at 3.8s on an ordinary connection; 10s left too little
      // headroom, and an abort here is worse than a slow write because it
      // reports a committed row as lost.
      signal: AbortSignal.timeout(15000),
      headers: {
        apikey: s.key, authorization: "Bearer " + s.key,
        "content-type": "application/json", prefer: "return=minimal",
      },
      body: JSON.stringify(body),
    });
    if (r.ok) return { ok: true, status: r.status, indeterminate: false, error: null };
    let detail = "";
    try { detail = (await r.text()).slice(0, 180); } catch { /* body is optional diagnostics */ }
    return { ok: false, status: r.status, indeterminate: false, error: detail || `HTTP ${r.status}` };
  } catch (e) {
    // Timeout, DNS, TLS, reset. The server may have committed — say so.
    return { ok: false, status: null, indeterminate: true, error: String((e && e.message) || e).slice(0, 160) };
  }
}

/**
 * Read per-job health without collapsing "the query returned no rows" into
 * "the query could not be performed". Callers that report operational state
 * need this provenance; the compatibility wrapper below keeps the historical
 * fail-soft [] contract for product callers.
 */
export async function jobHealthDetailed(lookbackHours = 48) {
  const s = sbEnv();
  if (!s || !s.url || !s.key) {
    return { ok: false, rows: [], status: null, indeterminate: false, error: "no Supabase env (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" };
  }
  try {
    const r = await fetch(`${s.url}/rest/v1/rpc/wf_job_health`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: { apikey: s.key, authorization: "Bearer " + s.key, "content-type": "application/json" },
      body: JSON.stringify({ p_lookback_hours: lookbackHours }),
    });
    if (!r.ok) {
      let detail = "";
      try { detail = (await r.text()).slice(0, 180); } catch { /* optional diagnostics */ }
      return { ok: false, rows: [], status: r.status, indeterminate: false, error: detail || `HTTP ${r.status}` };
    }
    let j;
    try {
      j = await r.json();
    } catch (e) {
      return { ok: false, rows: [], status: r.status, indeterminate: false, error: `invalid health JSON: ${String((e && e.message) || e).slice(0, 130)}` };
    }
    if (!Array.isArray(j)) {
      return { ok: false, rows: [], status: r.status, indeterminate: false, error: "invalid health payload (expected array)" };
    }
    return { ok: true, rows: j, status: r.status, indeterminate: false, error: null };
  } catch (e) {
    return { ok: false, rows: [], status: null, indeterminate: true, error: String((e && e.message) || e).slice(0, 160) };
  }
}

/** Read per-job health. Returns [] on any failure — never throws at a caller. */
export async function jobHealth(lookbackHours = 48) {
  const result = await jobHealthDetailed(lookbackHours);
  return result.ok ? result.rows : [];
}

// How many consecutive all-failure runs before a job is an incident.
//
// 1 is too twitchy: a single transient upstream blip would page. 2 is the first
// count that cannot be one bad minute, and at an hourly cadence it means the
// alert lands roughly two hours in rather than five days in. That is the number
// that matters here — the previous detection latency was 120 hours.
export const DEAD_RUN_THRESHOLD = 2;

// DETERMINISTIC FAILURE NOTE PREFIXES (2026-08-25, extended 2026-09-09).
//
// A note carrying one of these prefixes describes a failure that CANNOT be a
// transient blip, so classifyHealth below escalates it to an incident on the
// very run that produced it — no waiting for DEAD_RUN_THRESHOLD, and (as of
// 2026-09-09) no exemption just because the run "attempted" zero units.
//
//   billing:      a provider refused for lack of funds. Retrying does nothing;
//                 a human has to add credits. (2026-08-25, the 579-call
//                 Anthropic incident — see lib/providerHealth.js.)
//   quota:        a provider refused for exhausted plan/usage quota. Same
//                 shape as billing — deterministic until a human acts.
//   unavailable:  A REQUIRED INPUT COULD NOT BE READ. This is deterministic
//                 infrastructure failure (a worklist view timed out, a table
//                 could not be reached), never a transient blip, and — this
//                 is the point — NEVER "nothing to do". Added 2026-09-09
//                 after the hourly at-risk photo drain read wf_photo_at_risk,
//                 got PostgREST 500 / 57014 statement timeout, filed
//                 `note="place-photos: wf_photo_at_risk unavailable"` with
//                 attempted=0 failed=0, and was filed as IDLE by both this
//                 classifier (attempted===0 && zero===0 matched first) and
//                 by public.wf_job_health's `dead` expression (also gated on
//                 attempted>0 OR failed>0) — a job that cannot even ATTEMPT
//                 work because its input is gone could stay dead forever and
//                 never page. supabase/migrations/
//                 20260909_wf_job_health_unavailable_is_dead.sql carries the
//                 SAME three prefixes into the SQL `dead` expression so the
//                 two layers cannot drift — scripts/test-job-pulse.mjs counts
//                 both lists and asserts they match.
//
// EXPORTED (not inlined into classifyHealth) so callers that COMPOSE a note —
// app/api/cron/place-photos/route.js, in particular — can ask "does this note
// already carry a deterministic prefix?" before deciding whether to wrap it
// with a job-name prefix that would push the deterministic prefix off column
// 0 and break the `^` anchor. One definition, not a second copy re-derived at
// the call site.
export const DETERMINISTIC_NOTE_PREFIX = /^(billing|quota|unavailable):/i;

/** True when `note` carries a deterministic-failure prefix (see above). */
export function isDeterministicFailureNote(note) {
  return DETERMINISTIC_NOTE_PREFIX.test(String(note || ""));
}

// BUDGET-LIMIT NOTES (2026-10-13). A job refused by a spend cap or by the
// WAYFIND_GATE used to write notes like "budget: details_pro ceiling 6650
// reached" (promote-index), "intentional skip: gate=free" (atlas-*) or nothing
// at all, and with attempted=0 failed=0 it read exactly like a healthy idle run
// ("budget cap hit" looked identical to "nothing to do"). Every refusal now
// starts with BUDGET_LIMIT_PREFIX so it is greppable and distinguishable.
//
// THIS PREFIX IS DELIBERATELY NOT A DETERMINISTIC-FAILURE PREFIX. A spend cap
// is a decision the owner made, not a provider outage: it must never match
// DETERMINISTIC_NOTE_PREFIX (billing|quota|unavailable), or every capped month
// would page as an incident on the first run. The note changes the LABEL only;
// attempted/succeeded/failed keep whatever the call site already reported, so
// a run that did real work and published nothing (atlas-build deferrals, where
// attempted = candidates) still accrues the dead-run streak job-watch pages on.
export const BUDGET_LIMIT_PREFIX = "budget limit reached:";

// HUMAN TRAFFIC RESERVE PAUSE (2026-11-11). A background job that stops because a
// visitor-shared SKU is inside the last HUMAN_RESERVE_SHARE of its ceiling
// (lib/spendGate.js humanReserveLine) is doing what the owner asked, not failing.
// Its pulse is attempted=0, succeeded=0, failed=0 with this prefix:
//   * attempted=0 and failed=0 is IDLE to classifyHealth and to the SQL `dead`
//     expression (wf_job_health: dead needs attempted>0 OR failed>0), so no
//     dead-run streak ever accrues, however many runs pause;
//   * "skipped:" is not billing|quota|unavailable, so DETERMINISTIC_NOTE_PREFIX
//     never matches and nothing pages on the first run.
// The prefix is anchored and exported so the pause is greppable and so
// classifyHealth can list it next to budget-limit refusals (additive, below).
export const BUDGET_RESERVE_PREFIX = "skipped: budget-reserve";

/** "skipped: budget-reserve details_pro 3840/3840; ..." */
export function budgetReserveNote(sku, used, line) {
  const u = Number.isFinite(Number(used)) ? String(Number(used)) : "?";
  const l = Number.isFinite(Number(line)) ? String(Number(line)) : "?";
  return `${BUDGET_RESERVE_PREFIX} ${sku} ${u}/${l}; last 20% of this free line is kept for live visitors; background paused until next month`;
}

/**
 * BACKGROUND DAILY LINE pause (lib/spendGate.js). Same contract as budgetReserveNote: it
 * starts with BUDGET_RESERVE_PREFIX, so classifyHealth reads it as an expected idle pause
 * (attempted 0, failed 0, no dead-run streak) and nothing pages. `used` null = the day's
 * counter could not be read, so background paused (fail closed).
 */
export function budgetDailyReserveNote(used, line) {
  const l = Number.isFinite(Number(line)) ? String(Number(line)) : "?";
  if (!Number.isFinite(Number(used)) || used == null) return `${BUDGET_RESERVE_PREFIX} google-details-daily ?/${l}; the day's counter is unreadable, background Place Details paused (fail closed) until it can be read`;
  return `${BUDGET_RESERVE_PREFIX} google-details-daily ${Number(used)}/${l}; background Place Details paused so live visitors keep the rest of Google's daily quota; resumes at the Pacific-midnight reset`;
}

/** True when `note` is a human-traffic-reserve pause (anchored at column 0). */
export function isBudgetReserveNote(note) {
  return String(note || "").startsWith(BUDGET_RESERVE_PREFIX);
}

/** "budget limit reached: details_pro 6650/6650" (+ optional short detail). */
export function budgetLimitNote(sku, used, cap, detail = null) {
  const u = Number.isFinite(Number(used)) ? String(Number(used)) : "?";
  const c = Number.isFinite(Number(cap)) ? String(Number(cap)) : "?";
  return `${BUDGET_LIMIT_PREFIX} ${sku} ${u}/${c}${detail ? `; ${detail}` : ""}`;
}

/** "budget limit reached: paid generation disabled (gate=free)". */
export function budgetGateNote(mode, detail = null) {
  return `${BUDGET_LIMIT_PREFIX} paid generation disabled (gate=${mode})${detail ? `; ${detail}` : ""}`;
}

/** True when `note` is a budget-limit refusal (anchored at column 0). */
export function isBudgetLimitNote(note) {
  return String(note || "").startsWith(BUDGET_LIMIT_PREFIX);
}

/**
 * Current-month wf_spend_ledger usage for one sku, for labelling a refusal with
 * real numbers. Fail-soft: returns null when it cannot be read; callers fall
 * back to the cap they already hold. Read-only.
 */
export async function readLedgerUsage(sku) {
  const s = sbEnv();
  if (!s || !s.url || !s.key) return null;
  try {
    const now = new Date(); // UTC month, same key as wf_spend_take
    const month = now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0");
    const r = await fetch(`${s.url}/rest/v1/wf_spend_ledger?select=used,cap&month=eq.${month}&sku=eq.${encodeURIComponent(sku)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { apikey: s.key, authorization: "Bearer " + s.key },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return Array.isArray(rows) && rows[0] ? { used: Number(rows[0].used), cap: Number(rows[0].cap) } : null;
  } catch {
    return null;
  }
}

/**
 * Classify health rows into incidents. Pure — no I/O, so the thresholds are
 * unit-testable without a database.
 *
 * A job is an INCIDENT when it attempted real work and succeeded at none of it
 * for DEAD_RUN_THRESHOLD consecutive runs. A job that attempted nothing is IDLE
 * — self-terminating jobs legitimately have nothing to do, and treating that as
 * failure would train everyone to ignore the alert.
 *
 * THE ORDER BELOW IS LOAD-BEARING (2026-09-09). A deterministic-prefix note
 * (see DETERMINISTIC_NOTE_PREFIX above) is checked BEFORE the idle branch, and
 * it is checked without regard to `attempted` or `consecutive_zero` — a run
 * that failed before it could attempt anything still reports attempted=0,
 * and the old order (`zero >= threshold` first, "attempted===0 && zero===0 is
 * idle" second) let that zero silently classify as idle no matter what the
 * note said. Checking the note FIRST closes that hole for every job that
 * fails before it can attempt anything, not just this one.
 */
export function classifyHealth(rows, threshold = DEAD_RUN_THRESHOLD) {
  const incidents = [], healthy = [], idle = [], budgetLimited = [];
  for (const r of rows || []) {
    const attempted = Number(r.attempted || 0);
    const succeeded = Number(r.succeeded || 0);
    const zero = Number(r.consecutive_zero || 0);
    // The counts span the reporting window. A dead latest run with a
    // deterministic note must still alert when earlier runs succeeded.
    if (isDeterministicFailureNote(r.last_note) && (succeeded === 0 || zero > 0)) {
      incidents.push(r);
      continue;
    }
    // The daily event check with nothing left to do: every due row was already handled
    // by a sweep that day. The data itself is watched by `event-freshness`, which pages
    // the moment one listing goes stale.
    if (r.job === TRUTH_JOB && isDeferredOnlyNote(r.last_note)) { idle.push(r); continue; }
    if (zero >= threshold) incidents.push(r);
    else if (attempted === 0 && zero === 0) idle.push(r);
    else healthy.push(r);
    // Additive view (2026-10-13): a budget-limit refusal that is NOT an incident
    // stays in idle/healthy exactly as before, and is ALSO listed here so a
    // capped job is distinguishable from "nothing to do". Never an incident by
    // itself -- an incident only comes from the existing streak rules.
    if ((isBudgetLimitNote(r.last_note) || isBudgetReserveNote(r.last_note)) && zero < threshold) budgetLimited.push(r);
  }
  // Loudest first: the longest dead streak is the oldest undetected failure.
  incidents.sort((a, b) => Number(b.consecutive_zero || 0) - Number(a.consecutive_zero || 0));
  return { incidents, healthy, idle, budgetLimited };
}

/** One line per incident, in the form a human can act on without opening a dashboard. */
export function incidentLine(r) {
  const n = Number(r.consecutive_zero || 0);
  const att = Number(r.attempted || 0), suc = Number(r.succeeded || 0);
  // A note that already says "12 of 2107 recommendations failed" is the
  // count. Do not also print "0/2107 succeeded", which reads as a total outage.
  const stated = /^(\d+) of (\d+) recommendations failed/.exec(String(r.last_note || ""));
  const fraction = stated ? `${stated[1]} of ${stated[2]} failed` : `${suc}/${att} succeeded`;
  return `${r.job}: ${n} consecutive runs failed to produce results ` +
    `(${fraction} over the window)${r.last_note ? ` — last reason: ${r.last_note}` : ""}`;
}
