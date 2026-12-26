// lib/commandCenter/sources/posthog.js — server-side PostHog analytics via the
// Query API (HogQL). This is where traffic, acquisition, geography, devices,
// entry/exit paths, field Core Web Vitals, and error trends come from.
//
// Credentials are SERVER-ONLY: a PostHog *personal API key* with Query Read
// scope in POSTHOG_PERSONAL_API_KEY (never NEXT_PUBLIC_*; the browser key that
// ingests events cannot read analytics and stays untouched). Without the key,
// every helper returns a labeled "Not connected" block with the exact setup
// step — the dashboard never guesses traffic numbers.
//
// Every HogQL string here was validated against the live project (project
// 507756, us.posthog.com) before shipping. Notes from that validation:
//   • $virt_is_bot is a PostHog query-time virtual event property. Every query
//     excludes it, the project's test-account rules, $internal_or_test_user,
//     and the same server-only account ids as the first-party Command Center.
//   • sessions table carries $channel_type, $entry_pathname, $exit_pathname,
//     $entry_referring_domain, $entry_utm_*, $is_bounce, $session_duration.
//   • The custom `web_vitals` event stores CLS ×1000 (see app/home.js).
//   • Field CWV uses PostHog's own test-account filter layer. The project owns
//     those rules; Wayfind never copies private filter values into source.

import { memTTL } from "../cache.js";
import { srcOk, srcMissing, srcError } from "../respond.js";
import { rpc, placeNames } from "../supabaseAdmin.js";
import { buildVisitorReport, placeIdFromPath } from "../visitorReport.js";
import { safePagePath } from "../../browserAnalytics.js";
import { GUIDES } from "../../guides.js";
import { qualifiedRedirectFailureSql } from "../../redirectFailureQuality.js";
import { HEARTBEAT_AFFILIATE_COUNT_SQL, heartbeatTrafficCountSql } from "../../revenueHeartbeat.js";

const NAME = "PostHog";
const NEXT = "Create a personal API key with Query Read scope (PostHog → Settings → Personal API keys), then add POSTHOG_PERSONAL_API_KEY (and optionally POSTHOG_PROJECT_ID / POSTHOG_API_HOST) to the Vercel environment.";
const REAL_EVENTS = "{filters} AND {wayfindRealEvents}";
// Visitor counts are about people LOADING Wayfind, not about our own server
// (2026-10-02). The /api/*/go redirect routes capture provider_redirect_* events
// server-side (lib/serverEvents.js, $lib "wayfind-server"), and when the click
// carries no PostHog cookie they fall back to the click id as distinct_id, so
// every such click minted a brand-new person: uniq(person_id) counted it as a
// visitor, including the owner's own partner clicks (owner browsers never boot
// PostHog, so they never have the cookie). Those events still feed the
// commerce/revenue panels through REAL_EVENTS; only the four visitor counts
// below leave them out. This also corrects history: it is a read-time filter.
const VISITOR_EVENTS = "coalesce(toString(properties.$lib), '') != 'wayfind-server'";

function cfg(env = process.env) {
  const key = String(env.POSTHOG_PERSONAL_API_KEY || "").trim();
  const project = String(env.POSTHOG_PROJECT_ID || "507756").trim();
  const host = String(env.POSTHOG_API_HOST || "https://us.posthog.com").trim().replace(/\/+$/, "");
  return key ? { key, project, host } : null;
}

export function posthogConfigured(env = process.env) { return !!cfg(env); }
export const posthogMissing = () => ({ source: srcMissing(NAME, NEXT), data: null });

// One slow PostHog query is not a failing data source. The 15s client-side
// timeout fired once on 2026-10-24 ("This operation was aborted") and the
// Command Center emailed "A connected data source is failing" for a single
// transient timeout. A timed-out query is retried ONCE with a longer budget;
// only a second timeout (or any real HTTP/network error) is reported, and the
// note names the timeout instead of the browser-ism "This operation was aborted".
//
// PostHog's OWN timeout is the same class (2026-11-03 09:07Z): a 504 whose body
// reads `"detail":"Query has hit the max execution time before completing"`
// paged "A connected data source is failing" once, at 04:07 ET, and the next
// run was fine. A server-side query timeout is retried the same way (one
// retry); only a second one is reported, in plain words.
const HOGQL_TIMEOUT_MS = 15000;
const HOGQL_RETRY_TIMEOUT_MS = 30000;
const isAbort = (e) => !!e && (e.name === "AbortError" || /aborted/i.test(String(e.message || "")));
const isServerTimeout = (e) => !!e && /max execution time|^posthog 504\b/i.test(String(e.message || ""));
export const isTransientHogqlFailure = (e) => isAbort(e) || isServerTimeout(e);

async function hogql(query, opts = {}) {
  const first = opts.timeoutMs || HOGQL_TIMEOUT_MS;
  try {
    return await hogqlOnce(query, { ...opts, timeoutMs: first });
  } catch (e) {
    if (!isTransientHogqlFailure(e)) throw e;
    const second = Math.max(first, opts.retryTimeoutMs || HOGQL_RETRY_TIMEOUT_MS);
    try {
      return await hogqlOnce(query, { ...opts, timeoutMs: second });
    } catch (e2) {
      if (isAbort(e2)) throw new Error(`posthog query timed out twice (${first / 1000}s, then ${second / 1000}s)`);
      if (isServerTimeout(e2)) throw new Error("posthog query timed out twice on PostHog's side (504: max execution time)");
      throw e2;
    }
  }
}

async function hogqlOnce(query, opts = {}) {
  const c = cfg(opts.env);
  if (!c) throw new Error("posthog_not_configured");
  const fetchImpl = opts.fetchImpl || fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || HOGQL_TIMEOUT_MS);
  try {
    const r = await fetchImpl(`${c.host}/api/environments/${encodeURIComponent(c.project)}/query/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: {
          kind: "HogQLQuery",
          query,
          filters: { filterTestAccounts: true },
        },
      }),
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!r.ok) {
      const t = await r.text().catch(() => "");
      throw new Error(`posthog ${r.status}: ${t.slice(0, 140)}`);
    }
    const d = await r.json();
    return { columns: d.columns || [], results: d.results || [] };
  } finally {
    clearTimeout(timer);
  }
}

// rows -> array of objects keyed by column name
function shape({ columns, results }) {
  return (results || []).map((row) => {
    const o = {};
    columns.forEach((c, i) => { o[String(c).replace(/^\$/, "")] = row[i]; });
    return o;
  });
}

const esc = (s) => String(s).replace(/'/g, "\\'");
const isoZ = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, "Z");
// All windows are explicit UTC instants (computed ET-boundary-correct by
// lib/commandCenter/time.js) — never interval arithmetic in the query.
const win = (from, to, col = "timestamp") =>
  `${col} >= toDateTime('${isoZ(from)}') AND ${col} < toDateTime('${isoZ(to)}')`;

function scalarIds(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    if (typeof row === "string") return row;
    if (!row || typeof row !== "object") return "";
    return row.wf_cc_excluded_users || row.id || Object.values(row)[0] || "";
  }).map((id) => String(id || "").trim()).filter(Boolean);
}

async function excludedUserIds(opts = {}) {
  const env = opts.env || process.env;
  if (Array.isArray(opts.excludedUserIds)) {
    return [...new Set([...opts.excludedUserIds, env.WF_OWNER_USER_ID].map((id) => String(id || "").trim()).filter(Boolean))];
  }
  const rows = await memTTL("ph:excluded-users:v1", 5 * 60 * 1000, () =>
    rpc("wf_cc_excluded_users", {}, {
      env,
      ...(opts.exclusionFetchImpl ? { fetchImpl: opts.exclusionFetchImpl } : {}),
      ...(opts.sb ? { sb: opts.sb } : {}),
    }));
  return [...new Set([...scalarIds(rows), String(env.WF_OWNER_USER_ID || "").trim()].filter(Boolean))];
}

function idList(ids) {
  return ids.length ? `(${ids.map((id) => `'${esc(id)}'`).join(", ")})` : "('')";
}

// A signed-in account may have earlier anonymous distinct_ids merged into the
// same PostHog person. The person_id subquery removes that history too; only
// aggregate report data leaves this server module.
function realEventPredicate(ids) {
  const list = idList(ids);
  const accountMatch = `(distinct_id IN ${list} OR coalesce(toString(properties.$user_id), '') IN ${list})`;
  return `coalesce(toString(properties.$virt_is_bot), 'false') NOT IN ('true', '1')
AND coalesce(toString(person.properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
AND NOT ${accountMatch}
AND person_id NOT IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN ${list})`;
}

// The visitor story classifies bots itself (lib/commandCenter/trafficQuality)
// and must be able to show filtered AND unfiltered traffic, so PostHog's bot
// flag is read as a column there instead of being filtered away in SQL.
// Internal/test people and owner accounts are still excluded here — they are
// not "traffic" in either view.
function peopleEventPredicate(ids) {
  return realEventPredicate(ids).replace(/^coalesce\(toString\(properties\.\$virt_is_bot\), 'false'\) NOT IN \('true', '1'\)\nAND /, "");
}

function excludedEventPredicate(ids) {
  const list = idList(ids);
  return `coalesce(toString(properties.$virt_is_bot), 'false') IN ('true', '1')
OR coalesce(toString(person.properties.$internal_or_test_user), 'false') IN ('true', '1')
OR distinct_id IN ${list}
OR coalesce(toString(properties.$user_id), '') IN ${list}
OR person_id IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN ${list})`;
}

function realSessionPredicate(ids, eventScope) {
  if (!eventScope) throw new Error("posthog_session_scope_required");
  const list = idList(ids);
  const linkedIds = `(SELECT distinct_id FROM person_distinct_ids WHERE person_id IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN ${list}))`;
  return `distinct_id NOT IN ${list}
AND distinct_id NOT IN ${linkedIds}
AND session_id IN (SELECT DISTINCT properties.$session_id FROM events WHERE ${eventScope} AND properties.$session_id IS NOT NULL AND {filters} AND ${realEventPredicate(ids)})
AND session_id NOT IN (SELECT DISTINCT properties.$session_id FROM events WHERE ${eventScope} AND properties.$session_id IS NOT NULL AND (${excludedEventPredicate(ids)}))`;
}

function exclusionFingerprint(ids) {
  let h = 5381;
  for (const ch of ids.slice().sort().join("|")) h = ((h << 5) + h) ^ ch.charCodeAt(0);
  return (h >>> 0).toString(36);
}

async function run(cacheKey, ttlMs, query, opts, eventScope) {
  if (!cfg(opts && opts.env)) return posthogMissing();
  try {
    const ids = await excludedUserIds(opts || {});
    const scoped = query
      .replaceAll("{wayfindRealEvents}", realEventPredicate(ids))
      .replaceAll("{wayfindPeopleEvents}", peopleEventPredicate(ids))
      .replaceAll("{wayfindRealSessions}", query.includes("{wayfindRealSessions}") ? realSessionPredicate(ids, eventScope) : "");
    if (scoped.includes("{wayfindReal")) throw new Error("posthog_query_missing_real_visitor_scope");
    const rows = await memTTL(`${cacheKey}:ex:${exclusionFingerprint(ids)}`, ttlMs, async () => shape(await hogql(scoped, opts)));
    const note = `project test-account filters applied; known bots, internal/test people, and ${ids.length} server-listed internal account id${ids.length === 1 ? "" : "s"} excluded`;
    return { source: srcOk(NAME, { confidence: "measured", note }), data: rows };
  } catch (e) {
    return { source: srcError(NAME, e && e.message), data: null };
  }
}

// ── people-only visitor counts (2026-12-25) ─────────────────────────────────
// PostHog's $virt_is_bot only knows bots that SAY they are bots. On
// 2026-12-13/14 a wave of desktop Chrome sessions (mostly Singapore and China
// datacenter addresses) loaded one page each with no referrer and no tap, and
// either left within 10 s or never sent page_exit (a headless tab left open).
// It tripled "visitors" for a week (8,064 vs 1,932 people), so the next week
// read as a 40% drop while real people moved -9%. The same behaviour rule the
// visitor story uses (lib/commandCenter/trafficQuality.js, tier
// repeated_no_engagement) is applied here in SQL: desktop, no outside
// referrer (our own domain counts as none), at most one page, zero taps, under
// QUICK exit or no exit at all, and the same browser|os fingerprint repeated
// in at least 5 such sessions in the window. Country never decides. Phones and
// tablets are never excluded. One empty desktop visit is still a person.
// Raw counts ride along (raw_visitors / raw_sessions) so the gap stays visible.
const AUTOMATED_REPEAT_MIN = 5;
const AUTOMATED_QUICK_EXIT_MS = 10000;
export function automatedSessionIdsSql(from, to) {
  const ref = "coalesce(argMinIf(toString(properties.referrer_domain), timestamp, event = 'page_visit'), '')";
  return `SELECT sid FROM (SELECT sid, count() OVER (PARTITION BY fp) AS fp_n FROM (SELECT toString($session_id) AS sid,
  concat(coalesce(toString(anyIf(properties.$browser, event = 'page_visit')), '?'), '|', coalesce(toString(anyIf(properties.$os, event = 'page_visit')), '?')) AS fp
FROM events WHERE ${win(from, to)} AND event IN ('page_visit', 'page_exit', 'element_click') AND $session_id IS NOT NULL
GROUP BY $session_id
HAVING anyIf(toString(properties.$device_type), event = 'page_visit') = 'Desktop'
  AND countIf(event = 'element_click') = 0
  AND uniqIf(toString(properties.page_path), event = 'page_visit') <= 1
  AND (${ref} = '' OR endsWith(${ref}, 'gowayfind.com'))
  AND (countIf(event = 'page_exit') = 0 OR maxIf(toFloat(properties.active_ms), event = 'page_exit') < ${AUTOMATED_QUICK_EXIT_MS}))) WHERE fp_n >= ${AUTOMATED_REPEAT_MIN}`;
}
const peopleSession = (from, to, col = "$session_id") => `coalesce(toString(${col}), '') NOT IN (${automatedSessionIdsSql(from, to)})`;

// ── traffic ─────────────────────────────────────────────────────────────────
export function overviewCounts(from, to, opts) {
  const q = `SELECT uniqIf(pid, is_person) AS visitors, uniqIf(sid, is_person) AS sessions, countIf(event = '$pageview' AND is_person) AS pageviews,
  uniq(pid) AS raw_visitors, uniq(sid) AS raw_sessions
FROM (SELECT person_id AS pid, $session_id AS sid, event, ${peopleSession(from, to)} AS is_person
  FROM events WHERE ${win(from, to)} AND ${REAL_EVENTS} AND ${VISITOR_EVENTS})`;
  return run(`ph:v3:ov:${+from}:${+to}`, 60 * 1000, q, opts);
}

export function liveByMinute(opts) {
  const q = `SELECT toStartOfMinute(timestamp) AS minute, uniq(person_id) AS visitors
FROM events WHERE timestamp >= now() - INTERVAL 60 MINUTE AND ${REAL_EVENTS} AND ${VISITOR_EVENTS} GROUP BY minute ORDER BY minute`;
  return run(`ph:v2:live:${Math.floor(Date.now() / 30000)}`, 25 * 1000, q, opts);
}

export function liveNow(opts) {
  const q = `SELECT uniq(person_id) AS visitors FROM events WHERE timestamp >= now() - INTERVAL 5 MINUTE AND ${REAL_EVENTS} AND ${VISITOR_EVENTS}`;
  return run(`ph:v2:now:${Math.floor(Date.now() / 30000)}`, 25 * 1000, q, opts);
}

export function dailyTraffic(from, to, opts) {
  const q = `SELECT toStartOfDay(timestamp, 'America/New_York') AS day, uniq(person_id) AS visitors, uniq($session_id) AS sessions, countIf(event = '$pageview') AS pageviews
FROM events WHERE ${win(from, to)} AND ${REAL_EVENTS} AND ${VISITOR_EVENTS} AND ${peopleSession(from, to)} GROUP BY day ORDER BY day`;
  return run(`ph:v3:daily:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

export function channels(from, to, opts) {
  const q = `SELECT coalesce(nullif($channel_type, ''), 'Unknown') AS channel, uniq(session_id) AS sessions, uniq(distinct_id) AS visitors, countIf($is_bounce) AS bounces, round(avg($session_duration)) AS avg_duration_s
FROM sessions WHERE ${win(from, to, "$start_timestamp")} AND {wayfindRealSessions} AND ${peopleSession(from, to, "session_id")} GROUP BY channel ORDER BY sessions DESC LIMIT 12`;
  return run(`ph:chan:v2:${+from}:${+to}`, 5 * 60 * 1000, q, opts, win(from, to));
}

export function referrers(from, to, opts) {
  const q = `SELECT coalesce(nullif($entry_referring_domain, ''), '$direct') AS referrer, uniq(session_id) AS sessions
FROM sessions WHERE ${win(from, to, "$start_timestamp")} AND {wayfindRealSessions} GROUP BY referrer ORDER BY sessions DESC LIMIT 12`;
  return run(`ph:ref:${+from}:${+to}`, 5 * 60 * 1000, q, opts, win(from, to));
}

export function utms(from, to, opts) {
  const q = `SELECT coalesce(nullif($entry_utm_source, ''), '(none)') AS utm_source, coalesce(nullif($entry_utm_campaign, ''), '(none)') AS utm_campaign, uniq(session_id) AS sessions
FROM sessions WHERE ${win(from, to, "$start_timestamp")} AND {wayfindRealSessions} AND ($entry_utm_source != '' OR $entry_utm_campaign != '')
GROUP BY utm_source, utm_campaign ORDER BY sessions DESC LIMIT 12`;
  return run(`ph:utm:${+from}:${+to}`, 5 * 60 * 1000, q, opts, win(from, to));
}

export function entryExit(from, to, opts) {
  const q = `SELECT coalesce(nullif($entry_pathname, ''), '/') AS entry, coalesce(nullif($exit_pathname, ''), '/') AS exit, uniq(session_id) AS sessions
FROM sessions WHERE ${win(from, to, "$start_timestamp")} AND {wayfindRealSessions} GROUP BY entry, exit ORDER BY sessions DESC LIMIT 40`;
  return run(`ph:ee:${+from}:${+to}`, 5 * 60 * 1000, q, opts, win(from, to));
}

export function topPages(from, to, opts) {
  const q = `SELECT coalesce(nullif(properties.$pathname, ''), '/') AS path, count() AS pageviews, uniq(person_id) AS visitors
FROM events WHERE event = '$pageview' AND ${win(from, to)} AND ${REAL_EVENTS} GROUP BY path ORDER BY pageviews DESC LIMIT 15`;
  return run(`ph:pages:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

export function devices(from, to, opts) {
  const q = `SELECT coalesce(nullif(properties.$device_type, ''), 'Unknown') AS device, coalesce(nullif(properties.$browser, ''), 'Unknown') AS browser, coalesce(nullif(properties.$os, ''), 'Unknown') AS os, uniq(person_id) AS visitors
FROM events WHERE event = '$pageview' AND ${win(from, to)} AND ${REAL_EVENTS} GROUP BY device, browser, os ORDER BY visitors DESC LIMIT 40`;
  return run(`ph:dev:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

export function viewports(from, to, opts) {
  const q = `SELECT multiIf(toFloat(properties.$viewport_width) < 480, '<480', toFloat(properties.$viewport_width) < 768, '480-767', toFloat(properties.$viewport_width) < 1024, '768-1023', toFloat(properties.$viewport_width) < 1440, '1024-1439', '1440+') AS bucket, uniq(person_id) AS visitors
FROM events WHERE event = '$pageview' AND ${win(from, to)} AND ${REAL_EVENTS} AND properties.$viewport_width IS NOT NULL
GROUP BY bucket ORDER BY visitors DESC`;
  return run(`ph:vp:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

// Aggregated + thresholded (>= minVisitors) — never street-level.
export function geo(from, to, opts) {
  const min = (opts && opts.minVisitors) || 3;
  const q = `SELECT coalesce(nullif(properties.$geoip_country_code, ''), '??') AS country, coalesce(nullif(properties.$geoip_subdivision_1_code, ''), '') AS region, uniq(person_id) AS visitors
FROM events WHERE event = '$pageview' AND ${win(from, to)} AND ${REAL_EVENTS} GROUP BY country, region HAVING visitors >= ${Number(min)} ORDER BY visitors DESC LIMIT 25`;
  return run(`ph:geo:${+from}:${+to}:${min}`, 10 * 60 * 1000, q, opts);
}

export function newVsReturning(from, to, opts) {
  const q = `SELECT toStartOfDay(timestamp, 'America/New_York') AS day, uniqIf(person_id, person.created_at >= toDateTime('${isoZ(from)}')) AS new_visitors, uniqIf(person_id, person.created_at < toDateTime('${isoZ(from)}')) AS returning_visitors
FROM events WHERE event = '$pageview' AND ${win(from, to)} AND ${REAL_EVENTS} GROUP BY day ORDER BY day`;
  return run(`ph:nvr:${+from}:${+to}`, 10 * 60 * 1000, q, opts);
}

// ── visitor story ───────────────────────────────────────────────────────────
const GUIDE_TITLES = Object.fromEntries(Object.entries(GUIDES).map(([slug, guide]) => [slug, guide && guide.title]).filter(([, title]) => title));

// Before 2026-09-30 the client redacted every 28+ character slug, so guide and
// event pages arrived as "/guides/:private". PostHog's own $pathname still
// holds the real path; it is re-run through the CURRENT sanitizer (share
// codes, auth tokens and ids stay redacted) and then dropped, so the raw value
// never leaves this module.
function recoverPagePath(row) {
  const { raw_pathname: raw, ...rest } = row;
  if (raw && String(rest.page_path || "").includes(":private")) {
    const recovered = safePagePath(String(raw));
    if (!recovered.includes(":private")) rest.page_path = recovered;
  }
  return rest;
}

async function visitorPlaceNames(rows, opts = {}) {
  const ids = new Set();
  for (const row of rows) {
    for (const id of [row.place_id, placeIdFromPath(row.page_path), placeIdFromPath(row.destination_path)]) if (id) ids.add(String(id));
  }
  if (!ids.size) return {};
  try {
    return await memTTL(`ph:visitor-place-names:${exclusionFingerprint([...ids])}:${ids.size}`, 30 * 60 * 1000,
      () => placeNames([...ids], { env: opts.env, ...(opts.sb ? { sb: opts.sb } : {}), ...(opts.namesFetchImpl ? { fetchImpl: opts.namesFetchImpl } : {}) }));
  } catch (e) {
    return null;
  }
}
// This intentionally reads a bounded set of privacy-safe interaction events
// and aggregates them in server memory. visit_id/session_id never leave this
// module; the API receives only ranked paths, counts, durations and buckets.
// The extra row detects truncation so a cap can never masquerade as complete.
// Partner-redirect failures in the daily report count PEOPLE only (2026-11-10).
// The partner go routes refuse crawlers on purpose and log provider_redirect_failed
// with traffic_class "crawler"; those events have no person profile, so each one
// looked like a new visitor. On 2026-11-10, 409 of 411 failures were crawlers
// (ElevenlabsCrawler, LinkupBot, MJ12bot) and the report raised a "131 visitors"
// alarm. Known automated classes are dropped; a missing or unknown class still
// counts (fail visible), matching the human-only rule the affiliate panels use.
const HUMAN_REDIRECT_FAILURES = "NOT (event = 'provider_redirect_failed' AND coalesce(toString(properties.traffic_class), '') IN ('crawler', 'qa', 'synthetic', 'prefetch'))";

export async function visitorStory(from, to, opts) {
  const q = `SELECT event, timestamp, coalesce(toString($session_id), '') AS session_id,
  coalesce(toString(properties.visit_id), '') AS visit_id,
  coalesce(toString(properties.page_path), '/') AS page_path,
  coalesce(toString(properties.page_surface), 'document') AS page_surface,
  properties.active_ms AS active_ms, properties.max_scroll_pct AS max_scroll_pct,
  properties.reason AS reason, properties.element_type AS element_type,
  properties.element_label AS element_label, properties.destination_type AS destination_type,
  properties.destination_path AS destination_path, properties.outbound_domain AS outbound_domain,
  properties.viewport_bucket AS viewport_bucket, properties.document_bucket AS document_bucket,
  properties.place_id AS place_id, properties.referrer_domain AS referrer_domain,
  properties.$pathname AS raw_pathname, properties.$raw_user_agent AS user_agent,
  properties.$browser AS browser, properties.$os AS os, properties.$device_type AS device,
  properties.$geoip_country_code AS country, properties.$virt_is_bot AS ph_bot
FROM events
WHERE event IN ('page_visit', 'page_active_time', 'page_exit', 'element_click', 'attention_sample')
  AND ${win(from, to)} AND {filters} AND {wayfindPeopleEvents}
ORDER BY timestamp, uuid
LIMIT 50001`;
  // provider_redirect_failed counts only QUALIFIED failures (lib/redirectFailureQuality.js):
  // crawler refusals and cold hits with no on-page tap or first-party proof are
  // automated noise, not broken links (2026-11-10: 288 of 290 rows that day were
  // crawler-refused). Raw counts ride along so the noise stays visible.
  const diagnosticCounted = `(event != 'provider_redirect_failed' OR ${qualifiedRedirectFailureSql(onPageClickIdsSql(from, to))})`;
  const diagnosticsQ = `SELECT event,
  coalesce(nullif(toString(properties.page_path), ''), nullif(toString(properties.$pathname), ''), 'Unknown page') AS page_path,
  countIf(${diagnosticCounted}) AS occurrences, uniqIf(person_id, ${diagnosticCounted}) AS visitors,
  count() AS raw_occurrences, uniq(person_id) AS raw_visitors
FROM events
WHERE event IN ('places_none', 'events_none', 'app_error', '$rageclick', 'provider_redirect_failed', 'primary_cta_null', 'content_disliked', 'dislike', 'rail_retry')
  AND ${win(from, to)} AND ${REAL_EVENTS}
  AND ${HUMAN_REDIRECT_FAILURES}
GROUP BY event, page_path
ORDER BY occurrences DESC, raw_occurrences DESC
LIMIT 51`;
  const [result, diagnosticResult] = await Promise.all([
    run(`ph:visitor-story:v3:${+from}:${+to}`, 5 * 60 * 1000, q, opts),
    run(`ph:visitor-diagnostics:v2:${+from}:${+to}`, 5 * 60 * 1000, diagnosticsQ, opts),
  ]);
  if (!result.data) {
    return {
      source: result.source,
      visitorReport: {
        source: result.source,
        coverage: { status: "unavailable", notes: [result.source.note || result.source.nextStep || "PostHog visitor events are unavailable."], events: {} },
        journeys: [], pageAttention: [], lastClicks: [], exits: [], heatmap: [], findings: [],
      },
    };
  }
  const truncated = result.data.length > 50000;
  const rows = (truncated ? result.data.slice(0, 50000) : result.data).map(recoverPagePath);
  const names = await visitorPlaceNames(rows, opts);
  const diagnosticsTruncated = (diagnosticResult.data || []).length > 50;
  const diagnostics = diagnosticsTruncated ? diagnosticResult.data.slice(0, 50) : (diagnosticResult.data || []);
  const report = buildVisitorReport(rows, { truncated, diagnostics, diagnosticsTruncated, names, guideTitles: GUIDE_TITLES });
  if (names === null) report.coverage.notes.push("Place names could not be looked up, so some places show as “a place page”.");
  if (!diagnosticResult.data) {
    report.coverage.status = report.coverage.status === "measured" ? "partial" : report.coverage.status;
    report.coverage.notes.push("Current issue/opportunity diagnostics were unavailable, so findings may be incomplete.");
  }
  return { source: result.source, visitorReport: { source: result.source, ...report } };
}

// ── quality ─────────────────────────────────────────────────────────────────
// Field Core Web Vitals p75 from the custom web_vitals event. CLS is stored
// ×1000 by the client (see app/home.js) — divided back here, at the ONE place.
// `{filters}` is not string interpolation: it is PostHog's HogQL filter
// placeholder. `filterTestAccounts:true` makes PostHog itself expand the
// project's current test-account rules, so the Command Center measures the
// same real-user population as PostHog without hardcoding private filter data.
// Existing historical policy omits INP reports above 60s from this aggregate,
// while keeping raw events. A long duration alone does not prove a background
// tab: inspect uncapped reports when investigating performance. Keep this
// boundary unchanged here so a release cannot look faster by raising the cap.
const INP_SAMPLE_CAP_MS = 60000;
// Test markers are event properties even when no identified person exists.
// Preserve the project/account/bot exclusions and also keep marked browser
// verification out of field performance without changing that sample policy.
const CWV_SAMPLE = `NOT (properties.metric = 'INP' AND toFloat(properties.value) > ${INP_SAMPLE_CAP_MS})
AND coalesce(toString(properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.is_test), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.wf_test), '') = ''`;

export function webVitalsField(from, to, opts) {
  const q = `SELECT properties.metric AS metric, coalesce(nullif(properties.device, ''), 'unknown') AS device, count() AS samples, round(quantile(0.75)(toFloat(properties.value)), 1) AS p75
FROM events WHERE event = 'web_vitals' AND ${win(from, to)} AND ${REAL_EVENTS} AND ${CWV_SAMPLE} GROUP BY metric, device ORDER BY metric, device`;
  return run(`ph:cwv:${+from}:${+to}`, 10 * 60 * 1000, q, opts).then((r) => {
    if (r.data) for (const row of r.data) { if (row.metric === "CLS") row.p75 = Math.round((row.p75 / 1000) * 1000) / 1000; }
    return r;
  });
}

export function webVitalsByRoute(from, to, opts) {
  const q = `SELECT coalesce(nullif(properties.route, ''), '/') AS route, count() AS samples, round(quantile(0.75)(toFloat(properties.value))) AS lcp_p75
FROM events WHERE event = 'web_vitals' AND properties.metric = 'LCP' AND ${win(from, to)} AND ${REAL_EVENTS} AND ${CWV_SAMPLE} GROUP BY route HAVING samples >= 5 ORDER BY lcp_p75 DESC LIMIT 10`;
  return run(`ph:cwvroute:${+from}:${+to}`, 10 * 60 * 1000, q, opts);
}

export function errorsDaily(from, to, opts) {
  const q = `SELECT toStartOfDay(timestamp, 'America/New_York') AS day, countIf(event = '$exception') AS exceptions, countIf(event = 'app_error') AS app_errors, countIf(event = '$rageclick') AS rage_clicks, countIf(event = '$dead_click') AS dead_clicks
FROM events WHERE event IN ('$exception', 'app_error', '$rageclick', '$dead_click') AND ${win(from, to)} AND ${REAL_EVENTS} GROUP BY day ORDER BY day`;
  return run(`ph:err:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

export function errorCount24h(opts) {
  const q = `SELECT countIf(event = '$exception') AS exceptions, countIf(event = 'app_error') AS app_errors
FROM events WHERE timestamp >= now() - INTERVAL 24 HOUR AND event IN ('$exception', 'app_error') AND ${REAL_EVENTS}`;
  return run(`ph:err24:${Math.floor(Date.now() / 60000)}`, 55 * 1000, q, opts);
}

// Boundary errors in the LAST HOUR, split by build.
//
// WHY NOT errorCount24h. On 2026-07-30 a ReferenceError shipped in v6.56 and took
// down every bookable place sheet: 14 boundary errors, 3 real users, one
// afternoon. Nothing paged — the first report was the owner's own phone. The
// existing rule needs 20+ errors across 24 HOURS, so a brand-new build failing
// hard is diluted by a quiet day and lands under the threshold.
//
// Two dimensions fix that. The HOUR makes a burst visible while it is still a
// burst, and the BUILD separates "a new deploy is broken" from a long-standing
// trickle — which is the difference between paging and not.
//
// `people` is uniq(person_id), not a row count: one user in a retry loop can post
// a dozen errors, and that must not read the same as a dozen users each hitting it
// once. The alert rule keys on people for exactly that reason.
// ── revenue heartbeat (app/api/cron/revenue-heartbeat) ──────────────────────
// Traffic vs. affiliate CTA activity in one window, and the same shape
// bucketed per day for a trailing baseline. commerce_impression/
// commerce_cta_clicked are the two COMMERCE_EVENTS (lib/commerce.js) that
// fire client-side before any redirect — the earliest place a "silent zero"
// (e.g. a placeholder NEXT_PUBLIC_VIATOR_PID making ticketsUrl() return null,
// see lib/envPlaceholder.js) would show up, because a null URL means the CTA
// never renders and never gets impression-tracked, well before anyone could
// click it.
// 2026-10-31: human partner redirects count too. That day's ad traffic landed on
// /halloween-in-florida, whose partner ticket buttons fire no commerce_impression
// or commerce_cta_clicked; the heartbeat read 0 affiliate activity and paged a
// "silent zero" while human provider_redirect_started was 8 to 20 an hour, above
// the prior day. A redirect is money actually leaving for a partner, so a surface
// without client CTA events can no longer read as revenue collapse.
//
// Traffic is not every $pageview. The head beacon records a landing before
// posthog-js loads and does not set $lib_version. Clients that execute that
// inline script and never boot the SDK were counted as healthy traffic, so a
// quiet affiliate numerator looked like a silent zero. The window and the
// daily baseline both use heartbeatTrafficCountSql: a pageview counts only
// when its session also sent a full web SDK event in that same range.
export function revenueHeartbeatCounts(from, to, opts) {
  const windowSql = win(from, to);
  const q = `SELECT ${heartbeatTrafficCountSql(windowSql)} AS traffic, ${HEARTBEAT_AFFILIATE_COUNT_SQL} AS affiliate_activity
FROM events WHERE ${windowSql} AND ${REAL_EVENTS}`;
  return run(`ph:rev:sdk:${+from}:${+to}`, 60 * 1000, q, opts);
}

export function revenueHeartbeatDaily(from, to, opts) {
  const windowSql = win(from, to);
  const q = `SELECT toStartOfDay(timestamp, 'America/New_York') AS day, ${heartbeatTrafficCountSql(windowSql)} AS traffic, ${HEARTBEAT_AFFILIATE_COUNT_SQL} AS affiliate_activity
FROM events WHERE ${windowSql} AND ${REAL_EVENTS} GROUP BY day ORDER BY day`;
  return run(`ph:revdaily:sdk:${+from}:${+to}`, 30 * 60 * 1000, q, opts);
}

// On-page commerce_cta_clicked click ids in the same window and real-visitor
// scope: the join key both qualified clicks and qualified failures use.
function onPageClickIdsSql(from, to) {
  return `SELECT toString(properties.click_id)
  FROM events
  WHERE event = 'commerce_cta_clicked'
  AND ${win(from, to)}
  AND ${REAL_EVENTS}
  AND toString(properties.click_id) != ''`;
}

// Partner redirect failures in a window: raw, qualified, and the reasons.
// Report-only (lib/redirectFailureQuality.js); it never pages or refuses.
export function redirectFailureCounts(from, to, opts) {
  const q = `SELECT coalesce(toString(properties.failure_reason), 'unknown') AS failure_reason,
  count() AS raw_failures,
  countIf(${qualifiedRedirectFailureSql(onPageClickIdsSql(from, to))}) AS qualified_failures
FROM events
WHERE event = 'provider_redirect_failed'
AND ${win(from, to)}
AND ${REAL_EVENTS}
GROUP BY failure_reason
ORDER BY raw_failures DESC
LIMIT 50`;
  return run(`ph:redirectfail:${+from}:${+to}`, 60 * 1000, q, opts);
}

// A redirect counts as a qualified click only when the same click_id was
// also captured on the page as commerce_cta_clicked. Raw provider_redirect_started
// counts, including ones labeled human, include bots that never tapped a button.
// This is a report. It does not refuse, delay, or rewrite a redirect.
export function qualifiedClickCounts(from, to, opts) {
  const q = `SELECT count() AS qualified_clicks
FROM events
WHERE event = 'provider_redirect_started'
AND ${win(from, to)}
AND ${REAL_EVENTS}
AND toString(properties.click_id) != ''
AND toString(properties.click_id) IN (
  SELECT toString(properties.click_id)
  FROM events
  WHERE event = 'commerce_cta_clicked'
  AND ${win(from, to)}
  AND ${REAL_EVENTS}
  AND toString(properties.click_id) != ''
)`;
  return run(`ph:qualclick:${+from}:${+to}`, 60 * 1000, q, opts);
}

// Report-only partner redirect quality breakdown by provider: keeps raw human
// redirects beside proven-human redirects (click_proof != 'none'), unproven
// personless redirects (click_proof = 'none'), and gateway-refused bot hits.
export function partnerRedirectQuality(from, to, opts) {
  const q = `SELECT
  coalesce(nullIf(toString(properties.provider), ''), 'unknown') AS provider,
  countIf(event = 'provider_redirect_started' AND coalesce(toString(properties.traffic_class), 'human') = 'human') AS raw_human_redirects,
  countIf(event = 'provider_redirect_started' AND coalesce(toString(properties.traffic_class), 'human') = 'human' AND coalesce(toString(properties.click_proof), '') IN ('client_click_id', 'first_party_cookie', 'first_party_referer', 'direct_link', 'continue_tap')) AS proven_human_redirects,
  countIf(event = 'provider_redirect_started' AND coalesce(toString(properties.traffic_class), 'human') = 'human' AND coalesce(toString(properties.click_proof), 'none') = 'none') AS unproven_redirects,
  countIf(event = 'provider_redirect_refused') AS refused_redirects
FROM events
WHERE event IN ('provider_redirect_started', 'provider_redirect_refused')
AND ${win(from, to)}
AND ${REAL_EVENTS}
GROUP BY provider
ORDER BY raw_human_redirects DESC
LIMIT 20`;
  return run(`ph:redirqual:${+from}:${+to}`, 5 * 60 * 1000, q, opts);
}

// Partner-path watch (app/api/cron/partner-path): pageviews for the traffic gate plus
// per-provider impressions and clicks in one window. Impressions are the EXPOSURE
// signal; clicks are read but never page (zero clicks alone is not an incident).
export function partnerPathExposure(from, to, opts) {
  const q = `SELECT if(event = '$pageview', '$pageview', coalesce(nullIf(toString(properties.provider), ''), '(none)')) AS provider,
countIf(event = '$pageview') AS pageviews, countIf(event = 'commerce_impression') AS impressions, countIf(event = 'commerce_cta_clicked') AS clicks
FROM events WHERE ${win(from, to)} AND ${REAL_EVENTS} AND event IN ('$pageview', 'commerce_impression', 'commerce_cta_clicked')
GROUP BY provider`;
  return run(`ph:partnerpath:${+from}:${+to}`, 60 * 1000, q, opts);
}

//
// CHUNK FAILURES ARE NOT CRASHES (2026-10-27). Both boundaries tag app_error
// with `chunk: true` when the throw was a script that never arrived (webpack
// "Loading chunk N failed", lib/chunkRecovery). On 2026-10-24 the
// CommunityFooter chunk timed out on datacenter Chrome sessions and 5 untagged
// events from 4 of them paged as "Build v8.63.0 is crashing for real users":
// nothing in the build was broken. Those rows are excluded here and counted
// by chunkFailuresHour below, which feeds a separate, lower-priority rule.
const NOT_CHUNK = "coalesce(toString(properties.chunk), '') != 'true'";

export function boundaryErrorsByBuild(opts) {
  const q = `SELECT properties.build AS build, count() AS errors, uniq(person_id) AS people
FROM events WHERE event = 'app_error' AND timestamp >= now() - INTERVAL 1 HOUR
AND ${REAL_EVENTS} AND ${NOT_CHUNK}
GROUP BY build ORDER BY errors DESC LIMIT 20`;
  return run(`ph:boundary1h:${Math.floor(Date.now() / 60000)}`, 55 * 1000, q, opts);
}

// Scripts that did not arrive in the last hour: boundary-caught chunk failures
// plus `chunk_load_failed` (optional chrome that gave up quietly, app/home.js
// optionalChunk). One row per build; people is uniq(person_id) for the same
// reason as above.
export function chunkFailuresHour(opts) {
  const q = `SELECT properties.build AS build, count() AS failures, uniq(person_id) AS people
FROM events WHERE ((event = 'app_error' AND NOT (${NOT_CHUNK})) OR event = 'chunk_load_failed') AND timestamp >= now() - INTERVAL 1 HOUR
AND ${REAL_EVENTS}
GROUP BY build ORDER BY failures DESC LIMIT 20`;
  return run(`ph:chunk1h:${Math.floor(Date.now() / 60000)}`, 55 * 1000, q, opts);
}
