#!/usr/bin/env node
/**
 * scripts/check-guard-manifest.mjs — the meta-guard.
 *
 * A guard that exists on disk but runs nowhere protects nothing while looking
 * like protection. That was real: on 2026-07-28 five guard-shaped scripts were
 * found never wired into prebuild, two of which had silently gone stale.
 *
 * So: every scripts/{check,test}-*.mjs must be EITHER listed in
 * scripts/guards.txt OR declared below with a reason. There is no third
 * option, and "forgot to wire it up" cannot survive review.
 *
 * Also asserts the manifest can't rot in the other direction — a listed guard
 * whose file no longer exists fails here rather than at 3am in prebuild.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";

// Every exclusion needs a reason. Keep this list short and argued.
const EXCLUDED = {
  "test-live-trip-e2e.mjs": "Real-browser run of Live Trips (three people, phone and desktop sizes, offline and back) against a production `next build`; needs a completed build and a browser, too slow for every prebuild. Its pieces run on every build: test-live-trip-sync.mjs (engine), test-live-trip-route.mjs (server), test-live-trip-db.mjs (database rules) and test-live-trip-idb.mjs (IndexedDB in real Chromium) are all in guards.txt.",
  "check-live-jsonld.mjs": "Runs in .github/workflows/canary.yml against production (and against a preview with --base=): it reads live HTML, so a network outage must not block a repair deploy. test-jsonld-check.mjs runs the same validator, red/green controls and every callable builder in prebuild.",
  "check-job-watch-delivery.mjs": "Runs in .github/workflows/canary.yml against production with required credentials. Provider/email outages must fail the operational canary without blocking repair deploys; test-job-watch-delivery.mjs exercises the same evaluator in prebuild.",
  "harvest-owned-hotel-identity.mjs": "Not a guard: it is the operator tool that WRITES verified identity markers into lib/ownedHotels.json (dry run by default, --write to apply), so wiring it into prebuild would mean every build mutates a data file. Its refusals are the load-bearing part and test-harvest-owned-hotel-identity.mjs (in guards.txt) drives the real script as a child process against a throwaway library on every build, while check-owned-hotel-identity.mjs independently re-proves the resulting invariants on the committed data.",
  "check-bundle.mjs": "runs in `npm run audit:regression` — needs a completed next build, too slow for every prebuild",
  "check-function-size.mjs": "runs after `next build` from check-bundle.mjs (CI \"Homepage bundle ratchet\" step and Vercel postbuild) — it measures the built functions in .next, which do not exist during prebuild. Its hermetic test, test-function-size-gate.mjs, is in guards.txt.",
  "check-headers.mjs": "runs in `npm run audit:regression` — asserts deployed response headers, needs a live origin",
  "check-moment.mjs": "STALE as of 2026-07-28: fails on 'trust copy must appear in overlay AND sheet'. The UI it guards changed in the design release; needs triage — either the copy regressed or the guard is obsolete. Deliberately not wired in while red.",
  "check-inventory-integrity.mjs": "runs in the scheduled canary workflow, not prebuild — it reads PRODUCTION Supabase, and a stale row in the database must never be able to block a code deploy. Wrong coupling in that direction; see .github/workflows/canary.yml.",
  "check-christmas-twins-live.mjs": "same reasoning as check-inventory-integrity.mjs, which spawns it in the scheduled canary: it reads PRODUCTION wf_events to find a Christmas event listed twice, and a new database row must never be able to block a code deploy. The offline half is scripts/test-christmas-twins.mjs, which IS in prebuild.",
  "check-promote-metros-live-drift.mjs": "same reasoning as check-inventory-integrity.mjs, same file — runs in the scheduled canary workflow (ops/canary.workflow.yml), not prebuild, because it reads PRODUCTION Supabase (wf_promote_metros). It is CURRENTLY RED when run with live credentials: on 2026-08-23/09-01 five metros (miami-dade, broward, palm-beach, keys, florida) were added to the live table without a matching migration or PROMOTE_METROS update, and this PR deliberately does not widen PROMOTE_METROS to paper over that (doing so would desync it from check-promote-metros-parity.mjs, which pins it to the migration file this PR does not touch). The production bug is already closed — app/api/cron/promote-index/route.js and scripts/promote-worker.mjs fetch wf_promote_metros LIVE now and no longer depend on PROMOTE_METROS being current — this guard's red result is the tracked, visible reminder that the OFFLINE FALLBACK still needs a deliberate follow-up (a migration for the five rows, or an explicit decision not to serve them offline) before it can go green.",
  "check-ux.mjs": "STALE as of 2026-07-28: fails on 'mood kicker missing'. Same situation as check-moment.mjs — triage, then either fix the surface or retire the guard.",
  "check-rpc-schema-contract.mjs": "runs in the scheduled canary workflow, not prebuild — it reads PRODUCTION Supabase (wf_rpc_signatures()) to compare every db/supabase.rpc() call site's argument names against the live function signature, and a stale production schema must never be able to block a code deploy. Wrong coupling in that direction; see .github/workflows/canary.yml. Added 2026-09-07 after #1153 shipped a 5-arg RPC caller against a still-3-arg production function (the 08:23 UTC popularity cron did zero work across all four providers) — see supabase/migrations/20260907_wf_deploy_contract_audit.sql.",
  "check-migration-reconciliation.mjs": "same reasoning as check-rpc-schema-contract.mjs, same incident — runs in the scheduled canary workflow, not prebuild, because it reads PRODUCTION Supabase (wf_migration_ledger(), wf_schema_objects()) to confirm every supabase/migrations/*.sql file was actually applied, not merely merged. Added 2026-09-07.",
  "verify-seo-prod-deploy.mjs": "post-deploy production verification script (Req 6, 2026-12-07 SEO release): hits live https://www.gowayfind.com (or --base=<origin>) and optionally PageSpeed Insights (--cwv), so it must not run inside offline prebuild. Hermetic regression guards (scripts/test-seo-20261207-*.mjs) run in prebuild instead.",
  "seo-weekly-striking-distance.mjs": "manual 1-command weekly SEO striking-distance & conversion health CLI: queries live read-only Supabase (cwv_runs, wf_cc_kpis, wf_affiliate_sales, wf_viator_bookings, wf_tp_conversions) and optional GSC/PostHog APIs, so it must not run inside offline prebuild. Its pure aggregation/formatting logic is tested hermetically in scripts/test-seo-loop-lcp-report.mjs (in guards.txt).",
};

const MANIFEST = path.resolve("scripts/guards.txt");
const SCRIPTS = path.resolve("scripts");

let raw;
try {
  raw = readFileSync(MANIFEST, "utf8");
} catch (e) {
  console.error(`check-guard-manifest: FAIL — cannot read scripts/guards.txt: ${e.message}`);
  process.exit(1);
}

const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

// Which guard files does the manifest actually reach? Includes guards invoked
// indirectly via `npm run <script>`, so an npm-wrapped guard still counts.
const pkg = JSON.parse(readFileSync(path.resolve("package.json"), "utf8"));
const reached = new Set();
for (const line of lines) {
  const direct = line.match(/scripts\/([A-Za-z0-9._-]+\.mjs)/g) || [];
  direct.forEach((d) => reached.add(d.replace("scripts/", "")));
  const npmRun = line.match(/^npm run ([A-Za-z0-9:_-]+)$/);
  if (npmRun) {
    const body = (pkg.scripts || {})[npmRun[1]] || "";
    (body.match(/scripts\/([A-Za-z0-9._-]+\.mjs)/g) || []).forEach((d) => reached.add(d.replace("scripts/", "")));
  }
}

const onDisk = readdirSync(SCRIPTS).filter((f) => /^(check|test)-.*\.mjs$/.test(f));

let failed = 0;

// 1. Nothing guard-shaped may be silently unwired.
const unaccounted = onDisk.filter((f) => !reached.has(f) && !(f in EXCLUDED));
if (unaccounted.length) {
  failed++;
  console.error("check-guard-manifest: FAIL — guard-shaped scripts neither listed in scripts/guards.txt nor excluded:");
  unaccounted.forEach((f) => console.error(`    scripts/${f}`));
  console.error("  Add it to scripts/guards.txt (one line), or declare it in EXCLUDED with a reason.");
}

// 2. Exclusions must be real files, so the list can't accumulate ghosts.
const ghostExclusions = Object.keys(EXCLUDED).filter((f) => !existsSync(path.join(SCRIPTS, f)));
if (ghostExclusions.length) {
  failed++;
  console.error("check-guard-manifest: FAIL — EXCLUDED names a file that no longer exists:");
  ghostExclusions.forEach((f) => console.error(`    scripts/${f}`));
}

// 3. A guard can't be excluded AND listed — that reads as protected but the
//    reason says otherwise, which is exactly the ambiguity this file removes.
const both = Object.keys(EXCLUDED).filter((f) => reached.has(f));
if (both.length) {
  failed++;
  console.error("check-guard-manifest: FAIL — listed in guards.txt AND in EXCLUDED:");
  both.forEach((f) => console.error(`    scripts/${f}`));
}

// 4. The manifest can't reference a guard that isn't there.
const missing = [...reached].filter((f) => !existsSync(path.join(SCRIPTS, f)));
if (missing.length) {
  failed++;
  console.error("check-guard-manifest: FAIL — guards.txt references missing files:");
  missing.forEach((f) => console.error(`    scripts/${f}`));
}

if (failed) process.exit(1);

console.log(
  `check-guard-manifest: OK — ${onDisk.length} guard scripts accounted for ` +
  `(${reached.size} wired, ${Object.keys(EXCLUDED).length} excluded with reasons), no ghosts, no missing files`
);
