#!/usr/bin/env node
// scripts/test-revenue-heartbeat.mjs — REVENUE HEARTBEAT, layer 3 of the
// revenue-guard stack. Proves lib/revenueHeartbeat.js actually detects the
// "silent zero" signature — affiliate CTAs/clicks collapsing toward zero
// WHILE TRAFFIC IS STILL PRESENT — and, just as important, proves it is
// RATIO-based rather than absolute: a quiet night where both numbers drop
// together must NOT page (that would train everyone to ignore the alert —
// the exact failure jobPulse's own "idle, not incident" rule exists to
// avoid for the generic metered-job case; this is the same shape one layer
// up, for a ratio instead of a count).
//
// The live half (app/api/cron/revenue-heartbeat/route.js) queries real
// PostHog data and cannot run hermetically — this is what CAN be proven
// here: the pure classifier, red-proven by an applied mutation.
import {
  revenueSignal,
  baselineRatioFromHistory,
  toPulseRow,
  MIN_TRAFFIC_FOR_SIGNAL,
  COLLAPSE_FRACTION,
  HEARTBEAT_AFFILIATE_COUNT_SQL,
  HEARTBEAT_SCRIPT_EVENT_SQL,
  heartbeatTrafficCountSql,
  heartbeatWindowCounts,
} from "../lib/revenueHeartbeat.js";
import { earlyPageviewBody } from "../lib/browserAnalytics.js";
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIB_PATH = join(ROOT, "lib/revenueHeartbeat.js");

let pass = 0;
const fails = [];
const ok = (c, m) => { pass++; if (!c) fails.push(m); };

// ── 1. the silent-zero signature IS caught ──────────────────────────────────
{
  // Healthy traffic (well above the minimum), a normal 5% historical
  // conversion-to-affiliate-activity baseline, and affiliate activity has
  // gone to LITERAL zero — the exact env-placeholder incident this whole
  // task is a response to (traffic unaffected, every Viator link fails
  // closed with no visible error).
  const s = revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: 0.05 });
  ok(s.status === "incident", "5000 visits, 0 affiliate activity, 5% baseline -> INCIDENT (the silent-zero signature)");
  ok(s.ratio === 0, "…ratio computed as exactly 0");
}
{
  // Partial collapse — not literal zero, still well under the 20% floor.
  const s = revenueSignal({ trafficCount: 5000, affiliateCount: 20, baselineRatio: 0.05 }); // ratio 0.004, floor 0.01
  ok(s.status === "incident", "a partial collapse (ratio well under the 20% floor, not literal zero) is still caught — this is why the rule is a RATIO threshold, not 'affiliateCount === 0'");
}

// ── 2. RATIO-BASED, NOT ABSOLUTE — the property the task explicitly demands ─
{
  // A quiet night: traffic and affiliate activity both far below their usual
  // absolute scale, but in the SAME proportion as the baseline. An
  // absolute-count rule ("alert if affiliate clicks < 50") would page here
  // for no reason; a ratio rule must not.
  const quietButProportional = revenueSignal({ trafficCount: 200, affiliateCount: 10, baselineRatio: 0.05 }); // ratio exactly 0.05
  ok(quietButProportional.status === "healthy", "a quiet night where BOTH numbers drop but stay in the same 5% proportion is HEALTHY, not an incident — proves the rule is ratio-based");
}
{
  // Genuinely too quiet to judge at all (below MIN_TRAFFIC_FOR_SIGNAL) with
  // ZERO affiliate activity — an absolute rule reading "0 affiliate events"
  // would scream here; this must read as idle instead.
  const s = revenueSignal({ trafficCount: 5, affiliateCount: 0, baselineRatio: 0.05 });
  ok(s.status === "idle", `5 visits (below MIN_TRAFFIC_FOR_SIGNAL=${MIN_TRAFFIC_FOR_SIGNAL}) with 0 affiliate activity is IDLE, not an incident — this is the exact 'does not page on a quiet night' requirement`);
}
ok(revenueSignal({ trafficCount: MIN_TRAFFIC_FOR_SIGNAL - 1, affiliateCount: 0, baselineRatio: 0.05 }).status === "idle",
  "one visit under the minimum is idle");
ok(revenueSignal({ trafficCount: MIN_TRAFFIC_FOR_SIGNAL, affiliateCount: 0, baselineRatio: 0.05 }).status === "incident",
  "exactly at the minimum, with real traffic and zero affiliate activity, it DOES fire — the floor is inclusive, not a loophole");

// ── 3. no baseline yet -> never a false incident ────────────────────────────
ok(revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: null }).status === "no_baseline",
  "no historical baseline (null) never reads as an incident, even at 0 affiliate activity — nothing to compare against yet");
ok(revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: NaN }).status === "no_baseline", "NaN baseline is treated the same as null");
ok(revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: 0 }).status === "no_baseline", "a ZERO historical baseline (this surface has never converted) cannot itself be 'collapsed below' — treated as no_baseline, not a permanent false incident");

// ── 4. the floor boundary ───────────────────────────────────────────────────
ok(revenueSignal({ trafficCount: 1000, affiliateCount: 200, baselineRatio: 0.05 }).status === "healthy",
  "a ratio (0.2) far above the collapse floor (0.05*0.2=0.01) reads healthy — sanity check before the exact-boundary test below");
{
  const floor = 0.05 * COLLAPSE_FRACTION; // 0.01
  const justAbove = revenueSignal({ trafficCount: 1000, affiliateCount: Math.ceil(floor * 1000) + 1, baselineRatio: 0.05 });
  const justBelow = revenueSignal({ trafficCount: 1000, affiliateCount: Math.floor(floor * 1000) - 1, baselineRatio: 0.05 });
  ok(justAbove.status === "healthy", "one affiliate event above the collapse floor reads healthy");
  ok(justBelow.status === "incident", "one affiliate event below the collapse floor reads incident — the boundary is where the math says it is, not fuzzed");
}

// ── 5. never throws on junk ─────────────────────────────────────────────────
for (const junk of [undefined, {}, { trafficCount: "not a number" }, { trafficCount: -5, affiliateCount: -5, baselineRatio: -1 }]) {
  let threw = null;
  try { revenueSignal(junk); } catch (e) { threw = e; }
  ok(!threw, `revenueSignal does not throw on malformed input (${JSON.stringify(junk)})`);
}
ok(revenueSignal({ trafficCount: -5, affiliateCount: -5, baselineRatio: 0.05 }).status === "idle", "negative counts clamp to 0, which is below the minimum -> idle, never a crash or a negative ratio");

// ── 6. baselineRatioFromHistory sums first, never averages per-day ratios ──
{
  // One near-zero-traffic day with a wild 1/2=0.5 ratio must NOT drag a
  // 14-day baseline built mostly from normal 5%-ratio days up toward 0.5.
  const history = [
    { trafficCount: 2, affiliateCount: 1 },     // noise day: ratio 0.5, but tiny volume
    { trafficCount: 5000, affiliateCount: 250 }, // normal day: ratio 0.05
    { trafficCount: 5000, affiliateCount: 250 },
  ];
  const b = baselineRatioFromHistory(history);
  ok(Math.abs(b - (501 / 10002)) < 1e-9, "baseline sums counts first (501/10002 ≈ 0.0501), not the average of per-day ratios (which would be ~0.2)");
  ok(b < 0.06, "…so a single tiny noisy day cannot dominate the baseline");
}
ok(baselineRatioFromHistory([]) === null, "empty history -> null baseline, not zero or NaN");
ok(baselineRatioFromHistory([{ trafficCount: 0, affiliateCount: 0 }]) === null, "all-zero-traffic history -> null baseline");

// ── 7. toPulseRow reuses the EXISTING alert path (recordPulse/job-watch) ───
// Deliberately not a new alerting mechanism — see lib/jobPulse.js /
// app/api/cron/job-watch. attempted=traffic, succeeded=0 only on incident, so
// job-watch's existing "attempted>0, succeeded=0 for N consecutive runs"
// detector — the same one that already pages on atlas-build and provider
// circuit breaks — covers delivery without a second alert path to maintain.
{
  const incident = revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: 0.05 });
  const row = toPulseRow(incident, { trafficCount: 5000, affiliateCount: 0 });
  ok(row.attempted === 5000, "pulse row attempted === traffic count");
  ok(row.succeeded === 0, "pulse row succeeded === 0 on an incident — this is what job-watch's dead-run detector reads");
  ok(/incident:/.test(row.note), "pulse note names the incident status");

  const healthy = revenueSignal({ trafficCount: 5000, affiliateCount: 250, baselineRatio: 0.05 });
  const healthyRow = toPulseRow(healthy, { trafficCount: 5000, affiliateCount: 250 });
  ok(healthyRow.succeeded === healthyRow.attempted, "pulse row succeeded === attempted when healthy — never a false dead-run");

  const idle = revenueSignal({ trafficCount: 5, affiliateCount: 0, baselineRatio: 0.05 });
  const idleRow = toPulseRow(idle, { trafficCount: 5, affiliateCount: 0 });
  ok(idleRow.succeeded === idleRow.attempted, "pulse row succeeded === attempted when idle (quiet night) — job-watch must never see this as a dead run");
}

// ── 8. the live route actually calls this module, not its own re-derived math ─
const ROUTE_PATH = join(ROOT, "app/api/cron/revenue-heartbeat/route.js");
const ROUTE_SRC = readFileSync(ROUTE_PATH, "utf8");
ok(/import\s*\{[^}]*\brevenueSignal\b[^}]*\}\s*from\s*["'][^"']*\/lib\/revenueHeartbeat(?:\.js)?["']/.test(ROUTE_SRC),
  "app/api/cron/revenue-heartbeat/route.js imports revenueSignal from lib/revenueHeartbeat.js");
ok(/revenueSignal\(/.test(ROUTE_SRC), "…and actually calls it");
ok(/recordPulse\(/.test(ROUTE_SRC), "…and writes through recordPulse — the SAME wf_job_pulse table every other metered job uses, not a new table");
ok(/process\.env\.CRON_SECRET/.test(ROUTE_SRC), "the route is CRON_SECRET-gated, matching every other cron in this repo (job-watch, booking-audit, cc-alerts)");

// ── 9. bare early beacons are not traffic; script-loaded sessions still are ─
const SDK = "1.161.6";
const SESSION = "018f0000-0000-7000-8000-000000000001";
function beacon(sessionId) {
  return { event: "$pageview", properties: { $session_id: sessionId, $lib: "web", $pathname: "/" } };
}
function sdkEvent(sessionId, event = "$pageleave") {
  return { event, properties: { $session_id: sessionId, $lib: "web", $lib_version: SDK } };
}
function scriptPageview(sessionId) {
  return { event: "$pageview", properties: { $session_id: sessionId, $lib: "web", $lib_version: SDK } };
}
{
  const body = earlyPageviewBody({
    apiKey: "phc_testkey",
    distinctId: "person-1",
    sessionId: SESSION,
    origin: "https://www.gowayfind.com",
    pathname: "/",
    timestamp: "2026-12-01T09:05:00.000Z",
    referrer: "",
    search: "",
    userAgent: "Mozilla/5.0 (compatible; overnight-check)",
  });
  ok(body.event === "$pageview" && body.properties.$lib === "web" && body.properties.$lib_version == null,
    "the head beacon sends a $pageview with $lib web and no $lib_version");
  ok(body.properties.$session_id === SESSION, "the head beacon keeps the session id the SDK later bootstraps");
  ok(heartbeatWindowCounts([body]).trafficCount === 0, "a beacon pageview with no later SDK event is not traffic");
  ok(heartbeatWindowCounts([body, sdkEvent(SESSION)]).trafficCount === 1,
    "the same beacon counts once the session loads posthog-js, even though the pageview itself has no $lib_version");
}
{
  ok(heartbeatWindowCounts([scriptPageview("sdk-only")]).trafficCount === 1, "a pageview the full script sent counts on its own");
  ok(heartbeatWindowCounts([beacon("a"), sdkEvent("b"), scriptPageview("b")]).trafficCount === 1,
    "an SDK event in a different session does not qualify a bare beacon");
  ok(heartbeatWindowCounts([
    { event: "$pageview", properties: { $lib: "web", $lib_version: SDK } },
    { event: "$pageview", properties: { $session_id: "", $lib: "web", $lib_version: SDK } },
  ]).trafficCount === 0, "a pageview with no session id cannot be joined and does not count");
  ok(heartbeatWindowCounts([
    beacon("srv"),
    { event: "provider_redirect_started", properties: { $session_id: "srv", $lib: "wayfind-server", $lib_version: SDK, traffic_class: "human" } },
  ]).trafficCount === 0, "a server event does not prove the web SDK loaded, even with a library version");
}
{
  const affiliate = heartbeatWindowCounts([
    sdkEvent("c", "commerce_impression"),
    sdkEvent("c", "commerce_cta_clicked"),
    { event: "provider_redirect_started", properties: { $session_id: "c", traffic_class: "human", $lib: "wayfind-server" } },
    { event: "provider_redirect_started", properties: { $session_id: "c", traffic_class: "crawler", $lib: "wayfind-server" } },
    beacon("c"),
  ]);
  ok(affiliate.trafficCount === 1 && affiliate.affiliateCount === 3,
    "affiliate activity stays commerce impressions, commerce clicks, and human redirects; crawler redirects stay out");
}
ok(heartbeatWindowCounts(null).trafficCount === 0 && heartbeatWindowCounts([null, {}]).affiliateCount === 0,
  "malformed event lists count as empty instead of throwing");

// Dec 1 4:05 AM ET shape: 132 pageviews, 4 commerce events, ratio 0.0303
// against a 0.7737 baseline. 128 of the pageviews are bare beacons.
{
  const events = [];
  for (let i = 0; i < 128; i++) events.push(beacon("bot-" + i));
  for (let i = 0; i < 4; i++) {
    events.push(beacon("real-" + i));
    events.push(sdkEvent("real-" + i, "commerce_impression"));
  }
  const raw = revenueSignal({ trafficCount: 132, affiliateCount: 4, baselineRatio: 0.7737 });
  ok(raw.status === "incident" && Math.abs(4 / 132 - 0.030303) < 1e-4,
    "counting every pageview reproduces the false silent-zero incident (132 pageviews, 4 commerce, ratio about 0.0303 vs 0.7737)");
  const filtered = heartbeatWindowCounts(events);
  ok(filtered.trafficCount === 4 && filtered.affiliateCount === 4, "the same events leave 4 script-loaded pageviews and 4 commerce events");
  ok(revenueSignal({ ...filtered, baselineRatio: 0.7737 }).status === "idle",
    "after the filter the overnight burst is below the traffic minimum, so it is idle rather than an incident");
}

{
  const events = [];
  for (let i = 0; i < 400; i++) events.push(beacon("night-bot-" + i));
  for (let i = 0; i < 40; i++) events.push(beacon("night-real-" + i), sdkEvent("night-real-" + i));
  for (let i = 0; i < 31; i++) events.push(sdkEvent("night-real-" + i, "commerce_cta_clicked"));
  const filtered = heartbeatWindowCounts(events);
  ok(filtered.trafficCount === 40 && filtered.affiliateCount === 31, "proportional night keeps the 40 real pageviews and 31 commerce events");
  ok(revenueSignal({ ...filtered, baselineRatio: 0.7737 }).status === "healthy",
    "a proportional night of real traffic stays healthy when bare beacons are excluded");
  ok(revenueSignal({ trafficCount: 440, affiliateCount: 31, baselineRatio: 0.7737 }).status === "incident",
    "the same night is a false incident if the bare beacons are left in the denominator");
}

{
  const events = [];
  for (let i = 0; i < 500; i++) events.push(beacon("collapse-bot-" + i));
  for (let i = 0; i < 80; i++) events.push(beacon("collapse-real-" + i), sdkEvent("collapse-real-" + i));
  const filtered = heartbeatWindowCounts(events);
  ok(filtered.trafficCount === 80 && filtered.affiliateCount === 0,
    "beacon landings whose session later loaded the SDK count, and the bots do not");
  ok(revenueSignal({ ...filtered, baselineRatio: 0.4 }).status === "incident",
    "zero affiliate activity on 80 script-loaded pageviews is still a silent-zero incident");
}

{
  function historyDay(tag) {
    const events = [];
    for (let i = 0; i < 900; i++) events.push(beacon(tag + "-bot-" + i));
    for (let i = 0; i < 100; i++) events.push(scriptPageview(tag + "-real-" + i));
    for (let i = 0; i < 40; i++) events.push(sdkEvent(tag + "-real-" + i, "commerce_impression"));
    return events;
  }
  const day = heartbeatWindowCounts(historyDay("d1"));
  ok(day.trafficCount === 100 && day.affiliateCount === 40, "a baseline day drops 900 bare beacons and keeps 100 script pageviews with 40 commerce events");
  const baseline = baselineRatioFromHistory([day, heartbeatWindowCounts(historyDay("d2"))]);
  ok(Math.abs(baseline - 0.4) < 1e-9, "the filtered baseline is 80/200 = 0.4, summed across days");
  const current = heartbeatWindowCounts((() => {
    const events = [];
    for (let i = 0; i < 100; i++) events.push(scriptPageview("now-" + i));
    for (let i = 0; i < 7; i++) events.push(sdkEvent("now-" + i, "commerce_impression"));
    return events;
  })());
  ok(current.trafficCount === 100 && current.affiliateCount === 7, "the current window is a real drop: 100 script pageviews, 7 commerce events");
  ok(revenueSignal({ ...current, baselineRatio: baseline }).status === "incident",
    "against the filtered baseline (floor 0.08) that drop is an incident");
  const unfilteredBaseline = baselineRatioFromHistory([
    { trafficCount: 1000, affiliateCount: 40 },
    { trafficCount: 1000, affiliateCount: 40 },
  ]);
  ok(Math.abs(unfilteredBaseline - 0.04) < 1e-9, "leaving the bare beacons in history deflates the baseline to 0.04");
  ok(revenueSignal({ trafficCount: 100, affiliateCount: 7, baselineRatio: unfilteredBaseline }).status === "healthy",
    "the same drop reads healthy against the unfiltered baseline, which is why the window and the baseline must share the filter");
}

// ── 10. the issued HogQL uses that predicate for the window and the baseline ─
{
  let threw = null;
  try { heartbeatTrafficCountSql(""); } catch (e) { threw = e; }
  ok(threw && /heartbeat_window_required/.test(threw.message), "a missing window fails loudly instead of building an unbounded pageview subquery");
  const windowSql = "timestamp >= toDateTime('2026-12-01T09:05:00Z') AND timestamp < toDateTime('2026-12-01T12:05:00Z')";
  const trafficSql = heartbeatTrafficCountSql(windowSql);
  ok(trafficSql.includes(HEARTBEAT_SCRIPT_EVENT_SQL) && trafficSql.includes("event = '$pageview'") && trafficSql.includes(windowSql),
    "the traffic SQL requires a web SDK event inside the same window");
  ok(!HEARTBEAT_AFFILIATE_COUNT_SQL.includes("$lib_version"), "affiliate activity is not gated on the SDK library version");

  const queries = [];
  const { revenueHeartbeatCounts, revenueHeartbeatDaily } = await import("../lib/commandCenter/sources/posthog.js");
  const from = new Date("2026-12-01T09:05:00Z");
  const to = new Date("2026-12-01T12:05:00Z");
  const opts = {
    env: { POSTHOG_PERSONAL_API_KEY: "test-query-key", POSTHOG_PROJECT_ID: "507756", POSTHOG_API_HOST: "https://posthog.invalid" },
    excludedUserIds: ["uuid-owner"],
    fetchImpl: async (_url, init = {}) => {
      queries.push(JSON.parse(init.body || "{}").query.query);
      return { ok: true, status: 200, json: async () => ({ columns: [], results: [] }), text: async () => "" };
    },
  };
  await revenueHeartbeatCounts(from, to, opts);
  await revenueHeartbeatDaily(from, to, opts);
  ok(queries.length === 2, "the current window and the daily baseline each issue one query");
  const split = (sql) => {
    const fromAt = sql.lastIndexOf("FROM events WHERE ");
    const tail = sql.slice(fromAt + "FROM events WHERE ".length);
    const groupAt = tail.indexOf(" GROUP BY ");
    const where = groupAt === -1 ? tail : tail.slice(0, groupAt);
    const marker = " AND {filters} AND ";
    const idx = where.indexOf(marker);
    const trafficAt = sql.indexOf("countIf(event = '$pageview'");
    const trafficEnd = sql.indexOf(" AS traffic");
    return {
      windowSql: where.slice(0, idx),
      predicate: where.slice(idx + marker.length),
      traffic: sql.slice(trafficAt, trafficEnd),
    };
  };
  const parts = queries.map(split);
  ok(parts[0].traffic === parts[1].traffic, "the window and the baseline use the identical traffic clause");
  ok(parts[0].windowSql === windowSql && parts[1].windowSql === windowSql, "both queries are bounded to the same caller window");
  ok(parts.every((p) => p.traffic === heartbeatTrafficCountSql(p.windowSql).replaceAll("{wayfindRealEvents}", p.predicate)),
    "each issued traffic clause is heartbeatTrafficCountSql with the real-visitor predicate filled in");
  ok(parts.every((p) => p.traffic.includes("toString(properties.$lib) = 'web'") && p.traffic.includes("toString(properties.$lib_version) != ''") && p.traffic.includes("$virt_is_bot")),
    "script-loaded sessions are web SDK events inside the real-visitor scope");
  ok(queries.every((sql) => sql.includes(HEARTBEAT_AFFILIATE_COUNT_SQL) && (sql.match(/\$lib_version/g) || []).length === 1),
    "affiliate activity is the shared commerce and human-redirect count, and $lib_version gates traffic only");
}

// ── 11. RED-PROVE: an applied mutation that inverts the collapse comparison ─
{
  const original = readFileSync(LIB_PATH, "utf8");
  const target = "if (ratio < floor) {";
  if (!original.includes(target)) {
    fails.push("red-prove setup: the exact collapse comparison `if (ratio < floor) {` was not found verbatim in lib/revenueHeartbeat.js — the mutation target has drifted");
  } else {
    const mutated = original.replace(target, "if (ratio > floor) { // MUTATED BY test-revenue-heartbeat.mjs RED-PROVE");
    if (mutated === original) {
      fails.push("red-prove: replace() did not change the file — the mutation silently failed to apply");
    } else {
      writeFileSync(LIB_PATH, mutated);
      const applied = readFileSync(LIB_PATH, "utf8").includes("MUTATED BY test-revenue-heartbeat.mjs RED-PROVE");
      console.log(`red-prove: applied mutation to lib/revenueHeartbeat.js — collapse comparison inverted (verified written: ${applied})`);
      let childOk = null;
      try {
        execFileSync(process.execPath, ["-e", `
          import("${new URL("../lib/revenueHeartbeat.js", import.meta.url).href}").then(({ revenueSignal }) => {
            const s = revenueSignal({ trafficCount: 5000, affiliateCount: 0, baselineRatio: 0.05 });
            // With the comparison inverted, a real silent-zero (ratio 0 < floor)
            // must now read as HEALTHY instead of incident.
            if (s.status !== "healthy") { console.error("expected the mutation to hide the silent-zero incident as healthy; got " + s.status); process.exit(1); }
            process.exit(0);
          }).catch((e) => { console.error(String(e)); process.exit(1); });
        `], { stdio: "pipe" });
        childOk = true;
      } catch (e) {
        childOk = false;
      }
      writeFileSync(LIB_PATH, original);
      const restored = readFileSync(LIB_PATH, "utf8") === original;
      ok(restored, "red-prove: lib/revenueHeartbeat.js was restored byte-for-byte after the mutation");
      ok(childOk === true, "red-prove: inverting the collapse comparison makes a real silent-zero read as healthy in a fresh process — the assertions above are catching real logic, not decoration");
    }
  }
}

// ── 12. RED-PROVE: counting every pageview brings the false overnight incident back ─
{
  const original = readFileSync(LIB_PATH, "utf8");
  const target = "return sid !== \"\" && loadedSessions.has(sid);";
  if (!original.includes(target)) {
    fails.push("red-prove setup: the script-loaded pageview return was not found verbatim in lib/revenueHeartbeat.js — the mutation target has drifted");
  } else {
    const mutated = original.replace(target, "return true; // MUTATED BY test-revenue-heartbeat.mjs RED-PROVE pageview filter");
    if (mutated === original || !mutated.includes("MUTATED BY test-revenue-heartbeat.mjs RED-PROVE pageview filter")) {
      fails.push("red-prove: replace() did not change the pageview filter — the mutation silently failed to apply");
    } else {
      writeFileSync(LIB_PATH, mutated);
      const applied = readFileSync(LIB_PATH, "utf8").includes("MUTATED BY test-revenue-heartbeat.mjs RED-PROVE pageview filter");
      console.log(`red-prove: applied mutation to lib/revenueHeartbeat.js — bare pageviews count as traffic (verified written: ${applied})`);
      let childOk = null;
      try {
        execFileSync(process.execPath, ["-e", `
          import("${new URL("../lib/revenueHeartbeat.js", import.meta.url).href}").then(({ heartbeatWindowCounts, revenueSignal }) => {
            const events = [];
            for (let i = 0; i < 128; i++) events.push({ event: "$pageview", properties: { $session_id: "b" + i, $lib: "web" } });
            for (let i = 0; i < 4; i++) {
              events.push({ event: "$pageview", properties: { $session_id: "r" + i, $lib: "web" } });
              events.push({ event: "commerce_impression", properties: { $session_id: "r" + i, $lib: "web", $lib_version: "1.161.6" } });
            }
            const c = heartbeatWindowCounts(events);
            const s = revenueSignal({ trafficCount: c.trafficCount, affiliateCount: c.affiliateCount, baselineRatio: 0.7737 });
            if (s.status !== "incident" || c.trafficCount !== 132) {
              console.error("expected the broken filter to restore the false incident; got " + s.status + " traffic " + c.trafficCount);
              process.exit(1);
            }
            process.exit(0);
          }).catch((e) => { console.error(String(e)); process.exit(1); });
        `], { stdio: "pipe" });
        childOk = true;
      } catch (e) {
        childOk = false;
      }
      writeFileSync(LIB_PATH, original);
      const restored = readFileSync(LIB_PATH, "utf8") === original;
      ok(restored, "red-prove: lib/revenueHeartbeat.js was restored byte-for-byte after the pageview-filter mutation");
      ok(childOk === true, "red-prove: counting every pageview makes the Dec 1 beacon burst an incident in a fresh process — the filter assertions are catching real logic, not decoration");
    }
  }
}

if (fails.length) {
  console.error("test-revenue-heartbeat: FAIL");
  fails.forEach((f) => console.error("  ✗ " + f));
  process.exit(1);
}
console.log(`test-revenue-heartbeat: OK — ${pass} assertions; the silent-zero signature is caught, a proportional quiet night is not, no baseline never false-alarms, the boundary is exact, bare early beacons are excluded from the window and the baseline together, a real collapse on script-loaded sessions still alerts, the live route reuses the existing recordPulse/job-watch alert path, and applied mutations of the collapse comparison and the pageview filter are caught in a fresh process`);
