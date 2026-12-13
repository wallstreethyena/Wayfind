// lib/commandCenter/alerts.js — the actionable-alerts engine. PURE: takes the
// already-fetched panel bundle, returns alert objects; no network, so the unit
// lock (scripts/test-command-center.mjs) exercises every rule with fixtures.
//
// Anti-noise rules, in priority order:
//   1. A DISCONNECTED source never alerts on "its" metric (a missing PostHog
//      key is a setup note, not a traffic drop). Connection gaps surface as
//      one 'info' item, not as metric alarms.
//   2. Baselines need history: traffic/signup/conversion rules stay silent
//      until >= MIN_BASELINE_DAYS complete days exist in the window.
//   3. Ratios need volume: no-result-rate and conversion rules require a
//      minimum denominator before they may fire.
//   4. Every alert carries {current, baseline} so the UI states the comparison
//      instead of a bare adjective, plus an anchor into the relevant section.
//
// Severity: critical (site broken / money broken) > warn (trend broken) >
// info (setup / freshness).

import { trafficCountsContradict } from "./trafficDataQuality.js";

import { GOOGLE_PHOTOS_DAILY_QUOTA, PHOTO_PURCHASE_SPIKE_MIN, pacingBand, projectExhaustion, googleQuotaNextReset, googleQuotaDayKey, etClock } from "../googlePhotoQuota.js";

export const MIN_BASELINE_DAYS = 7;
export const FIELD_VITALS_WINDOW_DAYS = 7;

// Home page phone speed alarm (owner decision 2026-12-12): Wayfind's own speed
// test (cwv_runs, mobile) scoring the home page UNDER this line raises an alert.
// Exactly this score is fine; one point below is not.
export const HOME_SPEED_ALARM_LINE = 85;

// Boundary-burst thresholds. Exported so the guard pins the NUMBERS, not just the
// rule: these were chosen against a real incident (2026-07-30, 14 errors / 3
// people / one hour on v6.56), and a later "tidy up" that raised them past that
// shape would silently restore the blind spot.
export const BOUNDARY_MIN_ERRORS = 5;   // with 2+ people, this is systemic
export const BOUNDARY_MIN_PEOPLE = 2;   // 1 person retrying is not a page
export const BOUNDARY_FLOOD = 25;       // enough that even one person's loop matters
// Chunk failures (a script never arrived) are a delivery problem, not a shipped
// crash, and most come from datacenter Chrome sessions (Azure IPs, 1920px) that
// stall script loads. They warn, never page, and only when several people hit
// it — one slow connection must not email anyone.
export const CHUNK_MIN_FAILURES = 6;
export const CHUNK_MIN_PEOPLE = 4;

// Self-checks whose failure is a page, not a note. `home` was always here.
// `api_rails` joins it (v8.74) because it is the source of EVERY place card on
// the homepage: when it fails, the reader taps a rail and is shown nothing,
// which the owner has now reported twice, both times from his own phone,
// because nothing else was watching. The default 3s slow budget stays for
// ordinary endpoints; targets that cold-build carry their own (`slowMs`).
export const CRITICAL_CHECKS = ["home", "api_rails"];
export const SLOW_MS = 3000;

export const PHOTO_MIN_ATTEMPTS = 50;     // below this, too little demand to judge
export const PHOTO_LEDGER_OPERATIONAL_MIN = 20; // ledger-timeout+http+unconfigured in one ET day = the ledger is failing, not full
export const PHOTO_QUOTA_MIN_HOURS_LEFT = 2; // breaker must still hold this long, else the blackout is nearly over
export const PHOTO_REFUSED_SHARE = 0.9;   // 90%+ refused with real volume = early warning

const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const median = (arr) => {
  const a = arr.map(num).filter((x) => isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
};

function alert(id, severity, title, detail, extra = {}) {
  return { id, severity, title, detail, ...extra };
}

// bundle: {
//   fractionOfDay        0..1 (how much of the ET day has elapsed)
//   dailyHistory         [{day, devices, sessions, out_clicks, no_results, searches}] complete days, oldest→newest (today EXCLUDED)
//   trafficHistory       repaired-era subset eligible for traffic comparison
//   trafficPaceHistory   [{day, devices, sessions, out_clicks}] measured same-ET-clock windows
//   trafficAsOf          shared five-minute cutoff instant
//   trafficTracking      comparable_repaired | historical_repaired | active_known_incident | pre_filter_incomparable | unknown
//   today                {devices, sessions, out_clicks, searches, no_result_searches}
//   signupsHistory       [{day, signups}] complete days
//   signupsToday         number|null
//   webVitalsField       [{metric, device, p75, samples}] | null
//   labCwv               [{url, lcp_ms, cls}] | null
//   errors24h            {exceptions, app_errors}|null,  sentryUnresolved number|null
//   chunkFailures        {windowHours, byBuild:[{build, failures, people}]} | null  (scripts that never arrived)
//   synthetic            {checks:[{label,ok,status,ms}]}|null
//   deployments          [{state,target,created}]|null
//   sources              [{name, connected, reason, nextStep}]
//   tpRevenue            {confirmed_bookings, revenue_paid_usd}|null
//   dataFreshness        [{pipeline, last_success, hours_since}] | null
//   photoServing         {today:{class:n}, yesterday:{class:n}} | null  (wf_photo_outcome_daily)
//   asOf                 Date|ISO now (breaker hours-left check)
//   photoQuotaBreaker    {open, at, expiresAt} | null  (Google daily photo quota breaker; null = unreadable)
//   couponAudit          {today:'YYYY-MM-DD', fuses:[{id,label,expires}]} | null  (lib/coupons COUPON_AUDIT_FUSES)
// }
// Where the latest event of a Sentry issue happened (browser, page, script),
// from sources/sentry.js describeLatestEvents. Empty when unknown.
export function sentryWhere(latest) {
  if (!latest || typeof latest !== "object") return "";
  const parts = [latest.browser, latest.page && "on " + latest.page, (latest.early_file || latest.top_frame) && "in " + (latest.early_file || latest.top_frame)].filter(Boolean);
  return parts.length ? "; " + parts.join(" ") : "";
}

export function computeAlerts(bundle) {
  const out = [];
  const b = bundle || {};
  const frac = Math.min(1, Math.max(0, num(b.fractionOfDay)));
  const hist = Array.isArray(b.dailyHistory) ? b.dailyHistory : [];
  const trafficHist = Array.isArray(b.trafficHistory) ? b.trafficHistory : hist;
  const trafficContradiction = !!(b.today && trafficCountsContradict(b.today.devices, b.today.sessions));
  const currentTrafficUnreliable = trafficContradiction || b.trafficTracking === "historical_repaired" || b.trafficTracking === "active_known_incident";

  // — Site down / broken endpoints (synthetic; fires regardless of baselines) —
  if (b.synthetic && Array.isArray(b.synthetic.checks)) {
    const bad = b.synthetic.checks.filter((c) => !c.ok);
    if (bad.length) {
      const critical = bad.filter((c) => CRITICAL_CHECKS.includes(c.key));
      out.push(alert("site_check_failed", critical.length ? "critical" : "warn",
        critical.length ? `Production is failing a critical self-check: ${critical.map((c) => c.label).join(", ")}` : "An endpoint is failing its self-check",
        bad.map((c) => `${c.label}: ${c.error || "HTTP " + c.status} (${c.ms}ms)`).join(" · "),
        { anchor: "health", current: `${bad.length} failing`, baseline: "all checks passing" }));
    }
    // Per-check budget, falling back to the shared one. /api/rails cold-builds
    // a whole metro and is legitimately slower than /api/geo; holding every
    // target to 3s would page hourly for correct behaviour, and an alarm that
    // fires on correct behaviour is the one people learn to ignore.
    const slow = (b.synthetic.checks || []).filter((c) => c.ok && c.ms > (Number(c.slowMs) || SLOW_MS));
    if (slow.length) {
      out.push(alert("site_check_slow", "warn", "Slow responses from production",
        slow.map((c) => `${c.label} ${c.ms}ms (budget ${Number(c.slowMs) || SLOW_MS}ms)`).join(" · "),
        { anchor: "health", current: `${slow[0].ms}ms`, baseline: `< ${Number(slow[0].slowMs) || SLOW_MS}ms` }));
    }
  }

  // — Visit tracking quality —
  if (b.today && ((b.today.devices != null && Number(b.today.devices) > 0) || (b.today.sessions != null && Number(b.today.sessions) > 0))) {
    if (b.trafficTracking === "historical_repaired") {
      const visits = b.today.sessions == null ? "an unavailable visit total" : Number(b.today.sessions) === 0 ? "no recorded visit events" : `${num(b.today.sessions)} recorded visit events`;
      out.push(alert("visit_tracking_history_repaired", "info", "Today includes the repaired visit-tracking gap",
        `${num(b.today.devices)} active devices and ${visits} were measured on an ET day affected by the known session-writer incident. The visit total is incomplete historical data, not a current outage or a complete audience count.`,
        { anchor: "traffic", current: `${num(b.today.devices)} devices / incomplete visit total`, baseline: "repair live Sep 19, 9:35 PM ET" }));
    } else if (trafficContradiction && b.trafficTracking === "active_known_incident") {
      out.push(alert("visit_tracking_gap_active", "warn", "Visit tracking is in the known incident window",
        "The device and visit counters contradict each other during the known incident window. The measurement repair is not yet production-ready.",
        { anchor: "traffic", current: `${num(b.today.devices)} devices / ${num(b.today.sessions)} visits`, baseline: "both counters should agree" }));
    } else if (trafficContradiction && b.trafficTracking === "comparable_repaired") {
      const missingVisits = Number(b.today.devices) > 0;
      out.push(alert(missingVisits ? "visit_tracking_gap" : "device_tracking_gap", "warn", "Traffic measurement may have regressed after repair",
        missingVisits
          ? "Active devices are arriving on a repaired-era day while no visits are being recorded. Check the session writer before interpreting audience or conversion rates."
          : "Visit events are arriving on a repaired-era day while no browser or device identifiers are being counted. Check device identification before interpreting audience or conversion rates.",
        { anchor: "traffic", current: `${num(b.today.devices)} devices / ${num(b.today.sessions)} visits`, baseline: "both counters should agree" }));
    }
  }

  // — Traffic vs measured same-time baseline —
  // Full-day counts scaled linearly cannot describe overnight demand. In the
  // Oct 29 incident the 2% floor claimed ~7 expected at 00:07; measured median
  // for those seven minutes was 1. Never fall back to that estimate.
  const paceHist = Array.isArray(b.trafficPaceHistory) ? b.trafficPaceHistory : [];
  const validDeviceCount = b.today?.devices != null && Number.isFinite(Number(b.today.devices)) && Number(b.today.devices) >= 0;
  if (!currentTrafficUnreliable && trafficHist.length >= MIN_BASELINE_DAYS && paceHist.length >= MIN_BASELINE_DAYS && validDeviceCount) {
    const expected = median(paceHist.map((d) => d.devices));
    const cur = Number(b.today.devices);
    if (expected >= 5 && cur < expected * 0.5) {
      out.push(alert("traffic_drop", "warn", "Traffic is materially below baseline",
        `Active devices are ${cur} vs a measured median of ${expected} by the same Eastern time on ${paceHist.length} comparable repaired-era days. Counts use a shared five-minute cutoff${b.trafficAsOf ? ` (${new Date(b.trafficAsOf).toISOString()})` : ""}. Check site availability and tracking before interpreting this as a fall in demand.`,
        { anchor: "traffic", current: String(cur), baseline: `${expected} by the same ET time` }));
    }
  }

  // — No-result searches rising —
  if (hist.length >= MIN_BASELINE_DAYS && b.today) {
    const histSearches = hist.reduce((a, d) => a + num(d.searches), 0);
    const histNoRes = hist.reduce((a, d) => a + num(d.no_results), 0);
    const todayDen = num(b.today.searches) + num(b.today.no_result_searches);
    if (histSearches + histNoRes >= 50 && todayDen >= 10) {
      const baseRate = histNoRes / Math.max(1, histSearches + histNoRes);
      const curRate = num(b.today.no_result_searches) / todayDen;
      if (curRate > Math.max(0.15, baseRate * 1.5)) {
        out.push(alert("no_results_spike", "warn", "Empty-result searches are spiking",
          `${Math.round(curRate * 100)}% of today's searches/browses hit an empty state vs ${Math.round(baseRate * 100)}% baseline. Top gaps are listed in the Journey section.`,
          { anchor: "journey", current: `${Math.round(curRate * 100)}%`, baseline: `${Math.round(baseRate * 100)}%` }));
      }
    }
  }

  // — Partner clicks vs measured same-time baseline —
  const clickPace = paceHist.map((d) => d.out_clicks).filter((n) => Number.isInteger(n) && n >= 0);
  const curClicks = b.today?.out_clicks;
  if (clickPace.length >= MIN_BASELINE_DAYS && Number.isInteger(curClicks) && curClicks >= 0) {
    const expected = median(clickPace);
    if (expected >= 3 && curClicks < expected * 0.4) {
      out.push(alert("out_clicks_drop", "warn", "Partner clicks are below baseline",
        `${curClicks} affiliate/partner clicks today vs a measured median of ${expected} by the same Eastern time on ${clickPace.length} comparable days. Check outbound links and the affiliate section if the drop persists.`,
        { anchor: "places", current: String(curClicks), baseline: `${expected} by the same ET time` }));
    }
  }

  // — Signups drop —
  if (Array.isArray(b.signupsHistory) && b.signupsHistory.length >= MIN_BASELINE_DAYS && b.signupsToday != null) {
    const base = median(b.signupsHistory.map((d) => num(d.signups)));
    if (base != null && base >= 3) {
      const expected = base * frac;
      if (expected >= 2 && num(b.signupsToday) < expected * 0.4) {
        out.push(alert("signup_drop", "warn", "Signups are below baseline",
          `${num(b.signupsToday)} signups today vs ~${Math.round(expected)} expected by now (median ${base}/day).`,
          { anchor: "retention", current: String(num(b.signupsToday)), baseline: `~${Math.round(expected)} by now` }));
      }
    }
  }

  // — Error spike —
  if (b.errors24h) {
    const total = num(b.errors24h.exceptions) + num(b.errors24h.app_errors);
    if (total >= 20) {
      out.push(alert("error_spike", total >= 100 ? "critical" : "warn", "Elevated error volume in the last 24h",
        `${num(b.errors24h.exceptions)} exceptions + ${num(b.errors24h.app_errors)} app errors captured by PostHog in 24h.`,
        { anchor: "health", current: String(total), baseline: "near zero" }));
    }
  }
  // — Boundary-error burst, PER BUILD, PER HOUR —
  //
  // The 24h rule above could not have caught 2026-07-30: a ReferenceError in
  // v6.56 crashed every bookable place sheet and produced 14 errors from 3 users
  // in one afternoon — under the 20-in-24h threshold, and diluted by an otherwise
  // quiet day. The first report came from the owner's phone.
  //
  // TWO PEOPLE IS THE SIGNAL, NOT THE ERROR COUNT. One user can generate a dozen
  // errors by retrying, so a single flaky device must not page anyone. Two
  // distinct people on the same build in the same hour is systemic — that is what
  // separates "someone's browser is unhappy" from "we shipped a crash".
  if (b.boundaryErrors && Array.isArray(b.boundaryErrors.byBuild)) {
    for (const row of b.boundaryErrors.byBuild) {
      const errors = num(row && row.errors);
      const people = num(row && row.people);
      const build = (row && row.build) || "unknown build";
      const systemic = errors >= BOUNDARY_MIN_ERRORS && people >= BOUNDARY_MIN_PEOPLE;
      const flood = errors >= BOUNDARY_FLOOD;
      if (!systemic && !flood) continue;
      out.push(alert("boundary_errors_" + String(build).replace(/[^\w.-]/g, ""),
        people >= 3 || flood ? "critical" : "warn",
        `Build ${build} is crashing for real users`,
        `${errors} error-boundary crash${errors === 1 ? "" : "es"} from ${people} ${people === 1 ? "person" : "people"} in the last hour on ${build}. ` +
        "The boundary records message, stack and build on every one — read app_error in PostHog for the exact throw.",
        { anchor: "health", current: `${errors} crashes / ${people} people`, baseline: "zero" }));
    }
  }

  // — Scripts that did not arrive, per build, per hour (2026-10-27) —
  //   Excluded from the crash rule above and reported here at WARN. The fix for
  //   a real spike is delivery (CDN, a deploy mid-session), not a rollback.
  if (b.chunkFailures && Array.isArray(b.chunkFailures.byBuild)) {
    for (const row of b.chunkFailures.byBuild) {
      const failures = num(row && row.failures);
      const people = num(row && row.people);
      const build = (row && row.build) || "unknown build";
      if (failures < CHUNK_MIN_FAILURES || people < CHUNK_MIN_PEOPLE) continue;
      out.push(alert("chunk_failures_" + String(build).replace(/[^\w.-]/g, ""), "warn",
        `Scripts didn't finish loading for ${people} people on ${build}`,
        `${failures} chunk load failure${failures === 1 ? "" : "s"} from ${people} people in the last hour on ${build}. Not a code crash: the page asked for a script that never arrived (weak connections, datacenter browsers, or a deploy mid-session). Optional pieces now fail quietly; the page reloads itself once for the rest. Check app_error (chunk=true) and chunk_load_failed in PostHog.`,
        { anchor: "health", current: `${failures} failures / ${people} people`, baseline: "a handful" }));
    }
  }

  if (b.sentryUnresolved != null && num(b.sentryUnresolved) > 0) {
    out.push(alert("sentry_unresolved", "warn", "Unresolved Sentry issues",
      `${b.sentryHasMore ? "At least " : ""}${num(b.sentryUnresolved)} unresolved production issue(s) saw events in the last 24h.${(b.sentryIssues || []).length ? " Latest: " + b.sentryIssues.slice(0, 3).map((i) => `${i.shortId || i.id}: ${i.title} (last seen ${i.lastSeen}${sentryWhere(i.latest)})`).join("; ") : ""}`,
      { anchor: "health", current: String(num(b.sentryUnresolved)) + (b.sentryHasMore ? "+" : ""), baseline: "0" }));
  }

  // — Core Web Vitals regressions (field data; Google thresholds) —
  if (Array.isArray(b.webVitalsField)) {
    const TH = { LCP: 2500, INP: 200, CLS: 0.1 };
    for (const row of b.webVitalsField) {
      const th = TH[row.metric];
      if (!th || num(row.samples) < 20) continue;
      if (num(row.p75) > th) {
        const val = row.metric === "CLS" ? num(row.p75).toFixed(3) : Math.round(num(row.p75)) + "ms";
        out.push(alert(`cwv_${row.metric}_${row.device}`, "warn", `${row.metric} is failing on ${row.device}`,
          `Field p75 ${row.metric} on ${row.device} is ${val} over the last ${FIELD_VITALS_WINDOW_DAYS} days (${row.samples} samples). Google's "good" threshold is ${row.metric === "CLS" ? th : th + "ms"}.`,
          { anchor: "health", current: val, baseline: row.metric === "CLS" ? `≤ ${th}` : `≤ ${th}ms` }));
      }
    }
  }

  // — Home page phone speed score (lab; Wayfind's own speed test, cwv_runs) —
  //   Latest home mobile run under HOME_SPEED_ALARM_LINE warns. Missing, null or
  //   non-numeric data is "unknown", never a low score (Number(null) is 0).
  //   dedupeKey carries the run time and `oncePerKey` makes /api/cron/cc-alerts
  //   mail each measurement once, so an unchanged run is not re-sent every 6h.
  if (Array.isArray(b.labCwv)) {
    const isHomeMobile = (r) => {
      if (!r || r.strategy !== "mobile" || typeof r.url !== "string") return false;
      try { const u = new URL(r.url); return (u.hostname === "www.gowayfind.com" || u.hostname === "gowayfind.com") && u.pathname === "/" && !u.search; } catch (e) { return false; }
    };
    const home = b.labCwv.find(isHomeMobile);
    const score = home && typeof home.perf_score === "number" ? home.perf_score : NaN;
    if (Number.isFinite(score) && score < HOME_SPEED_ALARM_LINE) {
      out.push(alert("home_speed_low", "warn", `Home page phone speed score dropped to ${score} (alarm line is ${HOME_SPEED_ALARM_LINE}).`,
        `Wayfind's own speed test scored the home page ${score} on a phone${home.last_run ? ` (run ${String(home.last_run).slice(0, 16).replace("T", " ")} UTC)` : ""}. The alarm line is ${HOME_SPEED_ALARM_LINE}; a score at or above it stays quiet. Open the PageSpeed table in the Command Center to see what slowed down.`,
        { anchor: "health", current: String(score), baseline: `${HOME_SPEED_ALARM_LINE} or higher`, dedupeKey: `home_speed_low:${home.last_run || "unknown"}`, oncePerKey: true }));
    }
  }

  // — Stale/empty data pipelines (a cron that returns 200 while writing
  //   nothing is invisible to every other rule above — this reads the actual
  //   table timestamps the crons write to, not the cron's own exit status).
  //   Thresholds are ~3x each pipeline's own cadence, so a single missed run
  //   never fires; only a pipeline that's actually stopped writing does. —
  if (Array.isArray(b.dataFreshness)) {
    const THRESH = {
      cwv: { hours: 3, label: "PageSpeed CWV cron (cwv_runs)" },
      popularity: { hours: 9, label: "Place popularity cron (wf_place_popularity)" },
      beach_water: { hours: 120, label: "Beach water quality cron (wf_beach_water)" },
    };
    for (const row of b.dataFreshness) {
      const th = THRESH[row.pipeline];
      if (!th) continue;
      if (row.last_success == null) {
        out.push(alert(`stale_${row.pipeline}`, "warn", `${th.label} has never stored a row`,
          `The cron is configured but no successful write has ever landed in the table — check recent runtime logs for a silent failure.`,
          { anchor: "ops", current: "never", baseline: `within ${th.hours}h` }));
      } else if (num(row.hours_since) > th.hours) {
        out.push(alert(`stale_${row.pipeline}`, "warn", `${th.label} data is stale`,
          `Last successful write was ${num(row.hours_since).toFixed(1)}h ago, vs an expected cadence of ~${th.hours}h. The cron may be running without actually writing.`,
          { anchor: "ops", current: `${num(row.hours_since).toFixed(1)}h ago`, baseline: `within ${th.hours}h` }));
      }
    }
  }

  // — Owner-audit fuses (2026-10-01) —
  //   The Clipp cards carry a short `expires` so a human re-verifies them. A lapse
  //   hides the cards (safe) and re-points the guide CTA at an untracked URL
  //   (revenue on the floor) — and used to ALSO fail every Vercel build, because
  //   the prebuild guard read the real date. Builds no longer depend on it; this
  //   rule is where the lapse is announced instead, 2 days ahead and while lapsed.
  if (b.couponAudit && Array.isArray(b.couponAudit.fuses) && /^\d{4}-\d{2}-\d{2}$/.test(String(b.couponAudit.today))) {
    const dayNum = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
    const todayN = dayNum(b.couponAudit.today);
    for (const f of b.couponAudit.fuses) {
      if (!f || !/^\d{4}-\d{2}-\d{2}/.test(String(f.expires))) continue;
      const left = dayNum(f.expires) - todayN; // days until the last live day
      // Family evidence expires independently of coupons: missing verification
      // makes facts unknown and narrows filters, without changing guide links.
      if (f.id === "family_day_evidence") {
        const repair = "Open the source pages in a real browser, then update verifiedAt and expiresAt for each verified entry in lib/familyDayEvidence.js. Keep unsupported facts unknown.";
        if (left < 0) {
          out.push(alert(String(f.alertId || `coupon_audit_${f.id}`), "warn", `${f.label} lapsed — filter facts unavailable until re-audited`,
            `Audit deadline ${String(f.expires).slice(0, 10)} (${-left}d ago). Expired facts return to unknown, so filters that need those facts show fewer places. ${repair} Builds are NOT affected.`,
            { anchor: "ops", current: `lapsed ${-left}d ago`, baseline: "re-audited monthly" }));
        } else if (left <= 2) {
          out.push(alert(String(f.alertId || `coupon_audit_${f.id}`), "warn", `${f.label} lapse in ${left}d`,
            `Audit deadline ${String(f.expires).slice(0, 10)}. When verification expires, facts return to unknown and filters that need them show fewer places. ${repair}`,
            { anchor: "ops", current: `${left}d left`, baseline: "re-audited monthly" }));
        }
        continue;
      }
      if (f.id === "fall_offering_end") {
        // An enforced cutoff is routine information, not owner work. The
        // next-ending selector drops retired entries; unmanaged ones still warn.
        if (f.autoRetires === true) {
          if (left >= 0 && left <= 2) out.push(alert(String(f.alertId || `coupon_audit_${f.id}`), "info",
            `${f.label} ends ${left === 0 ? "today" : `in ${left}d`} · automatic retirement`,
            `Verified end: ${String(f.expires).slice(0, 10)} (inclusive, venue-local). Keep the verified end date. The fall listing, card styling and new share previews retire automatically after this date. The year-round venue and source evidence remain. No manual cleanup is needed.`,
            { anchor: "ops", current: `${left}d left`, baseline: "automatic dated-offering retirement" }));
          continue;
        }
        const repair = "This is a published event end, not a coupon audit date. Keep the verified end date. After it ends, retire the entry from lib/fallPool.js (FALL_PLACE_IDS, FALL_PLACE_RAIL, FALL_OFFERING_SOURCES) and lib/fallSkin.js (FALL_CARD_IDS); extend only if the organizer publishes a later end. check-fall-registry-integrity blocks builds if expired registry entries remain.";
        if (left <= 2) {
          out.push(alert(String(f.alertId || `coupon_audit_${f.id}`), "warn",
            left < 0 ? `${f.label} ended — retire the fall entry` : `${f.label} ends ${left === 0 ? "today" : `in ${left}d`}`,
            `Verified end: ${String(f.expires).slice(0, 10)} (inclusive, venue-local). ${repair}`,
            { anchor: "ops", current: left < 0 ? `ended ${-left}d ago` : `${left}d left`, baseline: "organizer-published end date" }));
        }
        continue;
      }
      if (left <= 2) {
        const spotCheck = f.id === "clipp_human_spot_check";
        const repair = spotCheck
          ? "Check the Clipp pages in a browser and record the completed spot check in lib/clippOffers.js."
          : "Check the offer pages in a browser and update the review date for verified offers in lib/coupons.js.";
        const due = left < 0 ? `lapsed ${-left}d ago` : `due in ${left}d`;
        out.push(alert(String(f.alertId || `coupon_audit_${f.id}`), "warn", `${f.label} · Wayfind recheck ${due}`,
          `Wayfind recheck date: ${String(f.expires).slice(0, 10)}. ${repair} Cards without current verification can be hidden, and guides can fall back to an untracked link.${left < 0 ? " Builds are NOT affected." : ""}`,
          { anchor: "ops", current: left < 0 ? due : `${left}d left`, baseline: spotCheck ? "30-day human spot check" : "audited every 2 weeks" }));
      }
    }
  }

  // — Place photos not serving (2026-09-28) —
  //   Counts come from /api/photo's own outcome ledger. "Refused" is a
  //   budget/gate denial or a Google quota answer; "served" is `ok`. A day
  //   with real demand and ZERO photos served is the blank-card outage that
  //   ran Sep 24–28 unnoticed; mostly-refused is its early warning. Days with
  //   too little demand (< PHOTO_MIN_ATTEMPTS refusals) never fire.
  if (b.photoServing && (b.photoServing.today || b.photoServing.yesterday)) {
    const judge = (counts) => {
      const c = counts || {};
      const measuredResponses = Object.hasOwn(c, "response-served") || Object.hasOwn(c, "response-refused");
      const quota = num(c["quota-open"]) + Object.entries(c).reduce((n, [cls, count]) => n + (/^(?:(?:place-lookup-failed|fresh-failed|stale-heal-failed):)?quota$/.test(cls) ? num(count) : 0), 0);
      const cap = num(c["ledger-denied"]) + num(c["ledger-cap"]);
      const ops = num(c["ledger-timeout"]) + num(c["ledger-http"]) + num(c["ledger-unconfigured"]);
      const key = Object.entries(c).reduce((n, [cls, count]) => n + (/^(?:(?:place-lookup-failed|fresh-failed|stale-heal-failed):)?key-denied$/.test(cls) ? num(count) : 0), 0);
      return { served: num(measuredResponses ? c["response-served"] : c.ok), refused: measuredResponses ? num(c["response-refused"]) : cap + ops + quota + key, measuredResponses, quota, cap, ops, key };
    };
    const t = judge(b.photoServing.today), y = judge(b.photoServing.yesterday);
    const dead = [t, y].find((d) => d.refused >= PHOTO_MIN_ATTEMPTS && d.served === 0);
    const worst = dead || [t, y].find((d) => d.refused >= PHOTO_MIN_ATTEMPTS * 2 && d.refused / (d.refused + d.served) >= PHOTO_REFUSED_SHARE);
    if (worst) {
      const which = worst === t ? "today" : "yesterday";
      const cause = ["quota", "cap", "ops", "key"].sort((a, z) => worst[z] - worst[a]).find(name => worst[name] > 0) || "other";
      const hold = b.photoQuotaBreaker;
      const advice = cause === "quota"
        ? hold?.open && hold.scope === "lookup"
          ? `Google Place Details lookup was rate limited. The photo breaker uses a short hold until ${etClock(Date.parse(hold.expiresAt))} ET; inspect the Places API rate-limit response and shared lookup traffic. This does not establish exhaustion of the monthly photo budget.`
          : "Google quota refusals or a quota breaker paused requests. A single 429 does not shut photos off. The breaker opens after repeated rate limits, or immediately on RESOURCE_EXHAUSTED or an over-daily-limit response, then backs off briefly and probes once. This does not establish exhaustion of the monthly photo budget."
        : cause === "ops"
          ? "Photo ledger requests failed. Check Supabase health, wf_spend_take, and SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY; these failures do not establish that the budget is full."
          : cause === "key"
            ? "Google refused the key or its permissions. Check Places API access and key restrictions; a budget increase does not repair this."
            : cause === "cap"
              ? "The photo ledger refused grants. Check GOOGLE_PHOTOS_MONTH_CAP / WAYFIND_PHOTOS_PAID and compare the effective ceiling with this month's wf_spend_ledger usage (sku=photos). Legacy ledger-denied counts do not identify the refusal cause."
              : "Image responses failed after resolution. Inspect the recorded upstream classes and photo storage health before changing a budget or quota.";
      const units = worst.measuredResponses ? "recorded image responses" : "recorded Google photo attempts (stored and licensed responses were not counted)";
      const latestSuccess = b.photoServing.latestSuccessfulResponseAt || b.photoServing.latestGoogleSuccessAt;
      const latestRefusal = b.photoServing.latestRefusalAt;
      const evidence = `${hold?.open === false ? " The photo breaker is currently closed; the counts above describe earlier observations." : ""}${Number.isFinite(Date.parse(latestSuccess)) ? ` Latest ${b.photoServing.latestSuccessfulResponseAt ? "successful image response" : "successful Google photo attempt"}: ${latestSuccess}.` : ""}${Number.isFinite(Date.parse(latestRefusal)) ? ` Latest recorded refusal: ${latestRefusal}.` : ""}`;
      out.push(alert("photos_not_serving", dead ? "critical" : "warn",
        dead ? "Photo refusals recorded without successful responses" : "Most recorded photo attempts were refused",
        `${which}: ${worst.refused} refused vs ${worst.served} successful ${units}. Cards without a usable saved or licensed image show the photo placeholder. ${advice}${evidence}`,
        { anchor: "health", current: `${worst.served} successful / ${worst.refused} refused (${which})`, baseline: worst.measuredResponses ? "successful image responses daily" : "successful Google photo attempts daily" }));
    }
  }

  // — Google's per-day photo quota is exhausted (2026-10-14) —
  //   The quota breaker (lib/placePhotoServe.js) stays open until Pacific
  //   midnight, so every Google-only card shows the placeholder for the rest
  //   of the day while the whole-day ratios in photos_not_serving stay under
  //   their lines. Fires only while the breaker is open with real hours left;
  //   skipped when photos_not_serving is already critical (same story, louder).
  //   Unreadable breaker (null) = no alert. Cooldown/dedupe is the cc-alerts
  //   mailer's per-id warn cooldown.
  {
    const q = b.photoQuotaBreaker;
    const critical = out.some((a) => a.id === "photos_not_serving" && a.severity === "critical");
    const expMs = q && q.open ? Date.parse(q.expiresAt) : NaN;
    const atMs = q && q.open ? Date.parse(q.at) : NaN;
    const nowMs = b.asOf ? new Date(b.asOf).getTime() || Date.now() : Date.now();
    if (!critical && q?.scope !== "lookup" && isFinite(expMs) && isFinite(atMs) && expMs - nowMs >= PHOTO_QUOTA_MIN_HOURS_LEFT * 3600000) {
      const et = (ms) => new Date(ms).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
      const today = (b.photoServing && b.photoServing.today) || {};
      const measuredResponses = Object.hasOwn(today, "response-served") || Object.hasOwn(today, "response-refused");
      const served = num(measuredResponses ? today["response-served"] : today.ok), refused = num(today["quota-open"]);
      out.push(alert("photos_quota_exhausted", "warn",
        `Google photo limit hit: place photos are off until ${et(expMs)} ET`,
        `A Google photo-media quota refusal opened the breaker at ${et(atMs)} ET; it holds until ${et(expMs)} ET. Today: ${served} ${measuredResponses ? "successful image responses" : "successful Google photo attempts"}, ${refused} quota-open refusals recorded. Places without a saved or licensed photo show the placeholder during the hold. Check GetPhotoMediaRequest usage and the actual limit in the Google Cloud console before changing any quota. GOOGLE_PHOTOS_MONTH_CAP controls a separate monthly budget.`,
        { anchor: "health", current: `breaker open since ${et(atMs)} ET, ${refused} refused`, baseline: "photos served all day" }));
    }
  }

  // — Google daily photo quota PACING (2026-10-15) —
  //   Early warning BEFORE photos_quota_exhausted: warn at 70% and 85%, critical
  //   at 95% of GOOGLE_PHOTOS_DAILY_QUOTA (Pacific day). Silent when the breaker
  //   is already open (that alert covers it) or the count could not be read
  //   (null = no alert). `dedupeKey` carries the Pacific day + band so the mailer
  //   re-sends only on crossing a HIGHER band, never the same band inside its
  //   cooldown. Nothing here (or anywhere) raises a Google quota.
  {
    const g = b.googlePhotoQuota;
    const breakerOpen = !!(b.photoQuotaBreaker && b.photoQuotaBreaker.open);
    const nowD = new Date(b.asOf ? new Date(b.asOf).getTime() || Date.now() : Date.now());
    if (g && isFinite(Number(g.used)) && !breakerOpen) {
      const used = num(g.used), limit = GOOGLE_PHOTOS_DAILY_QUOTA;
      const hit = pacingBand(used, limit);
      const hasRate = g.lastHour != null && isFinite(Number(g.lastHour));
      if (hit) {
        const pct = Math.round((used / limit) * 1000) / 10;
        const proj = hasRate ? projectExhaustion({ used, limit, lastHour: num(g.lastHour), now: nowD }) : { ms: null, beforeReset: null };
        const resetEt = etClock(googleQuotaNextReset(nowD).getTime());
        const projText = proj.ms == null
          ? "no projection (no purchases in the last hour)"
          : proj.beforeReset
            ? (used >= limit ? "limit already reached" : `projected to run out around ${etClock(proj.ms)} ET at the last-hour rate`)
            : `not projected to run out before Google's reset at ${resetEt} ET`;
        const monthText = g.monthUsed != null && g.monthCap != null && g.monthCap > 0
          ? `${Math.max(num(g.monthCap) - num(g.monthUsed), 0)} of ${num(g.monthCap)} left in the monthly budget`
          : "monthly budget remaining unknown";
        const hourText = hasRate ? `${num(g.lastHour)} photo calls in the last hour` : "last-hour rate unknown";
        out.push(alert("photos_quota_pacing", hit.severity,
          hit.band === 3 ? `Google photo quota almost gone: ${pct}% used` : hit.band === 2 ? `Google photo quota ${pct}% used and still climbing` : `Google photo quota ${pct}% used today`,
          `${used} of ${limit} Google photo calls used today (Pacific day, resets ${resetEt} ET), ${pct}%; ${projText}. ${hourText}; ${monthText}. When it runs out, places without a saved photo show the placeholder until the reset. Fix: raise the Google Cloud per-day quota for GetPhotoMediaRequest (Places API) in the Cloud console, only with owner approval; nothing raises it automatically.`,
          { anchor: "health", current: `${used}/${limit} (${pct}%), band ${hit.band}`, baseline: `${limit} Google daily quota`, dedupeKey: `photos_quota_pacing:${googleQuotaDayKey(nowD)}:b${hit.band}` }));
      }
    }
    // Spike: a burst of billed calls can burn the whole day's quota in hours.
    if (g && g.lastHour != null && num(g.lastHour) >= PHOTO_PURCHASE_SPIKE_MIN) {
      const top = g.topUa ? `top browser class ${g.topUa.ua_class} (${num(g.topUa.n)} calls)` : "top browser class unknown";
      const buckets = g.distinctBuckets != null ? `${num(g.distinctBuckets)} distinct visitor buckets` : "visitor bucket count unknown";
      out.push(alert("photos_purchase_spike", "warn",
        `Photo purchases spiking: ${num(g.lastHour)} Google photo calls in the last hour`,
        `${num(g.lastHour)} billed Google photo calls in the last 60 minutes (alert line ${PHOTO_PURCHASE_SPIKE_MIN}); ${top}; ${buckets}. ${num(g.used)} of ${GOOGLE_PHOTOS_DAILY_QUOTA} of today's Google quota used. A few buckets driving most calls points to a bot or loop; many buckets points to real traffic.`,
        { anchor: "health", current: `${num(g.lastHour)} calls/hour`, baseline: `under ${PHOTO_PURCHASE_SPIKE_MIN}/hour` }));
    }
  }

  // — Photo ledger failing operationally (2026-10-14) —
  //   Oct 9-13 recorded 41-92 `ledger-denied` a day with 3,303 of a 10,000
  //   cap used: timeouts / RPC errors / missing config counted as budget.
  //   Only the ledger-timeout, ledger-http and ledger-unconfigured classes
  //   count (never ledger-cap). "Headroom" is read from the same counters
  //   (no spend state is read here): the alert stays quiet when true cap
  //   refusals outnumber the operational failures, because then the budget,
  //   not the ledger service, is the story and photos_not_serving covers it.
  if (b.photoServing && (b.photoServing.today || b.photoServing.yesterday)) {
    const hit = [["today", b.photoServing.today], ["yesterday", b.photoServing.yesterday]].map(([which, c]) => {
      const x = c || {};
      const ops = num(x["ledger-timeout"]) + num(x["ledger-http"]) + num(x["ledger-unconfigured"]);
      return { which, ops, cap: num(x["ledger-cap"]), t: num(x["ledger-timeout"]), h: num(x["ledger-http"]), u: num(x["ledger-unconfigured"]) };
    }).find((d) => d.ops >= PHOTO_LEDGER_OPERATIONAL_MIN && d.ops > d.cap);
    if (hit) {
      out.push(alert("photos_ledger_operational", "warn",
        "Photo spend ledger is failing, not full",
        `${hit.which}: ${hit.ops} photo requests refused because the ledger call failed (${hit.t} timeout, ${hit.h} http error, ${hit.u} unconfigured) vs ${hit.cap} real cap refusals. These failures do not establish whether the monthly budget has headroom; check Supabase health, the wf_spend_take RPC and SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in Vercel.`,
        { anchor: "health", current: `${hit.ops} ledger failures (${hit.which})`, baseline: `under ${PHOTO_LEDGER_OPERATIONAL_MIN} a day` }));
    }
  }

  // — Failed deployment —
  if (Array.isArray(b.deployments) && b.deployments.length) {
    const latestProd = b.deployments.find((d) => d.target === "production");
    if (latestProd && String(latestProd.state).toUpperCase() === "ERROR") {
      out.push(alert("deploy_failed", "critical", "Latest production deployment failed",
        `${latestProd.ref || "?"} @ ${latestProd.sha || "?"} errored; production is serving the last good build.`,
        { anchor: "ops", current: "ERROR", baseline: "READY" }));
    }
  }

  // — Revenue drop (only when provider reporting is truly connected) —
  if (b.tpRevenue && Array.isArray(b.tpRevenueHistory) && b.tpRevenueHistory.length >= MIN_BASELINE_DAYS) {
    const base = median(b.tpRevenueHistory.map((d) => num(d.revenue)));
    if (base != null && base > 5 && num(b.tpRevenue.revenue_paid_usd) < base * 0.3) {
      out.push(alert("revenue_drop", "warn", "Confirmed commission is below baseline",
        `$${num(b.tpRevenue.revenue_paid_usd).toFixed(2)} paid commission in window vs ~$${base.toFixed(2)} median.`,
        { anchor: "places", current: `$${num(b.tpRevenue.revenue_paid_usd).toFixed(2)}`, baseline: `~$${base.toFixed(2)}` }));
    }
  }

  // — Disconnected / stale sources (one info line, never a metric alarm).
  //   Deduped by source NAME: several panels share one provider (PostHog
  //   feeds CWV + errors + traffic) and must not count twice. —
  if (Array.isArray(b.sources)) {
    const uniq = (list) => [...new Map(list.map((s) => [s.name, s])).values()];
    const missing = uniq(b.sources.filter((s) => s && s.connected === false && s.reason === "not_configured"));
    const erroring = uniq(b.sources.filter((s) => s && s.connected === false && s.reason === "error"));
    if (erroring.length) {
      out.push(alert("source_errors", "warn", "A connected data source is failing",
        erroring.map((s) => `${s.name}: ${s.note || "error"}`).join(" · "), { anchor: "health" }));
    }
    if (missing.length) {
      out.push(alert("sources_unconnected", "info", `${missing.length} data source${missing.length > 1 ? "s" : ""} not connected`,
        missing.map((s) => s.name).join(" · ") + " — each panel shows its exact setup step.", { anchor: "health" }));
    }
  }

  const rank = { critical: 0, warn: 1, info: 2 };
  out.sort((a, z) => (rank[a.severity] ?? 3) - (rank[z.severity] ?? 3));
  return out;
}
