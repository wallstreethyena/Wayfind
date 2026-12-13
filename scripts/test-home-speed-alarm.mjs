// test-home-speed-alarm: the home page phone speed alarm (owner decision 2026-12-12).
// Wayfind's own speed test (cwv_runs, mobile) scoring the home page under 85 raises one
// Command Center alert; 85 and above stays quiet; missing data is unknown, never an alarm.
// Asserted by CALLING computeAlerts, not by regex; the no-repeat rule is checked at the sender.
import { computeAlerts, HOME_SPEED_ALARM_LINE } from "../lib/commandCenter/alerts.js";
import { readFileSync } from "node:fs";

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error("  - " + m); } };
const HOME = "https://www.gowayfind.com/";
const RUN = "2026-12-12T14:00:03+00:00";
const row = (over = {}) => ({ url: HOME, strategy: "mobile", perf_score: 90, last_run: RUN, ...over });
const run = (labCwv) => computeAlerts({ labCwv }).filter((a) => a.id === "home_speed_low");

ok(HOME_SPEED_ALARM_LINE === 85, "the alarm line is exactly 85");

// The line: 84 alerts, 85 and above do not.
const low = run([row({ perf_score: 84 })]);
ok(low.length === 1, "score 84 must raise exactly one alert");
ok(low[0] && low[0].severity === "warn", "a slow home page warns, it does not page");
ok(low[0] && low[0].title === "Home page phone speed score dropped to 84 (alarm line is 85).", `plain English title (got ${low[0] && low[0].title})`);
ok(run([row({ perf_score: 85 })]).length === 0, "score 85 must not alert");
ok(run([row({ perf_score: 86 })]).length === 0, "score 86 must not alert");
ok(run([row({ perf_score: 99 })]).length === 0, "score 99 must not alert");
ok(run([row({ perf_score: 65 })]).length === 1, "score 65 (the real Dec 10 run) must alert");
ok(run([row({ perf_score: 0 })]).length === 1, "a real score of 0 is a failure and must alert");

// Missing or malformed data is unknown, never a false alarm.
ok(run(null).length === 0, "no lab data (null) must not alert");
ok(run(undefined).length === 0, "no lab data (undefined) must not alert");
ok(run([]).length === 0, "empty lab data must not alert");
ok(computeAlerts({}).filter((a) => a.id === "home_speed_low").length === 0, "an empty bundle must not alert");
ok(run([row({ perf_score: null })]).length === 0, "null score must not alert (Number(null) is 0)");
ok(run([row({ perf_score: undefined })]).length === 0, "missing score must not alert");
ok(run([row({ perf_score: "40" })]).length === 0, "a string score is not a measurement and must not alert");
ok(run([row({ perf_score: NaN })]).length === 0, "NaN score must not alert");
ok(run([null, undefined, 7, {}]).length === 0, "malformed rows are skipped, not thrown on");
ok(run([row({ url: undefined, perf_score: 10 })]).length === 0, "a row with no url must not alert");

// Only the home page on a phone counts.
ok(run([row({ url: "https://www.gowayfind.com/guides", perf_score: 10 })]).length === 0, "another page's low score is not the home alarm");
ok(run([row({ url: "https://www.gowayfind.com/?x=1", perf_score: 10 })]).length === 0, "a query-string variant is not the home page");
ok(run([row({ url: "https://example.com/", perf_score: 10 })]).length === 0, "another site is not the home page");
ok(run([row({ strategy: "desktop", perf_score: 10 })]).length === 0, "a desktop run is not the phone score");
ok(run([row({ url: "https://www.gowayfind.com/guides", perf_score: 10 }), row({ perf_score: 95 })]).length === 0, "a healthy home row wins over a slow other page");
ok(run([row({ url: "https://www.gowayfind.com/guides", perf_score: 95 }), row({ perf_score: 70 })]).length === 1, "the home row is found among other pages");

// Other subdomains are separate sites, never the home page.
const BLOG = "https://blog.gowayfind.com/";
ok(run([row({ url: BLOG, perf_score: 10 })]).length === 0, "a blog.gowayfind.com mobile row scoring 10 must not alert");
ok(run([row({ url: BLOG, perf_score: 10 }), row({ perf_score: 99 })]).length === 0, "blog at 10 listed before www at 99 must not alert");
const mixed = run([row({ url: BLOG, perf_score: 99 }), row({ perf_score: 84 })]);
ok(mixed.length === 1 && /dropped to 84 /.test(mixed[0].title), "blog at 99 before www at 84 must alert exactly once, reading 84");
ok(run([row({ url: "https://gowayfind.com/", perf_score: 84 })]).length === 1, "the bare gowayfind.com home page still counts");

// No repeat: the alert is keyed to the measurement and mailed once per key.
ok(low[0] && low[0].oncePerKey === true && low[0].dedupeKey === `home_speed_low:${RUN}`, "alert is keyed to the run time and flagged once per key");
const next = run([row({ perf_score: 84, last_run: "2026-12-13T14:00:03+00:00" })]);
ok(next[0] && next[0].dedupeKey !== low[0].dedupeKey, "a new low measurement is a new key (one reminder per run, not per hour)");
const sender = readFileSync(new URL("../app/api/cron/cc-alerts/route.js", import.meta.url), "utf8");
ok(/a\.oncePerKey && last > 0\) return false/.test(sender), "the existing cc-alerts sender must skip an already-mailed oncePerKey alert");
ok(/sent\[a\.dedupeKey \|\| a\.id\] = now\.toISOString\(\)/.test(sender), "the sender must still record sent keys so the skip can work");

if (bad) { console.error(`test-home-speed-alarm: FAIL ${bad}/${n}`); process.exit(1); }
console.log(`test-home-speed-alarm: OK (${n} checks) - 84 alerts, 85 does not, missing data is silent, one mail per measurement`);
