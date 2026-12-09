#!/usr/bin/env node
// scripts/test-preview-guard-skip.mjs — locks scripts/lib/previewGuardSkip.mjs and its
// use in scripts/run-guards.mjs.
//
// The guard suite is skipped on a Vercel PREVIEW build only (2026-12-09: previews held the
// single Vercel build slot ~11 extra minutes running the suite GitHub already runs for the
// same pull request). Production, GitHub Actions, shard runs, test manifests and
// --verify-shards must never skip, and anything unexpected must run the suite.
//
// Checks the decision table by calling the function, then drives the REAL runner as a
// child process: a preview environment exits 0 with the SKIP line, and a production
// environment with a failing one-line manifest must exit non-zero (it really ran).
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { previewGuardSkip } from "./lib/previewGuardSkip.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let asserts = 0;
const fails = [];
const ok = (c, m) => { asserts++; if (!c) fails.push(m); };

// ── decision table ──────────────────────────────────────────────────────────
const preview = { VERCEL: "1", VERCEL_ENV: "preview" };
ok(previewGuardSkip(preview, []).skip === true, "a Vercel preview build skips (positive control)");
const mustRun = [
  [{ VERCEL: "1", VERCEL_ENV: "production" }, [], "production"],
  [{ VERCEL: "1", VERCEL_ENV: "development" }, [], "development"],
  [{ VERCEL: "1" }, [], "Vercel build with no VERCEL_ENV"],
  [{ VERCEL_ENV: "preview" }, [], "VERCEL_ENV without VERCEL=1"],
  [{}, [], "a local run"],
  [{ ...preview, GITHUB_ACTIONS: "true" }, [], "GitHub Actions, even with Vercel variables set"],
  [{ ...preview, GUARD_SHARD: "1/4" }, [], "a shard run"],
  [{ ...preview, GUARD_MANIFEST: "x.txt" }, [], "a test manifest"],
  [{ ...preview, WAYFIND_PREVIEW_FULL_GUARDS: "1" }, [], "the WAYFIND_PREVIEW_FULL_GUARDS=1 switch"],
  [preview, ["node", "run-guards.mjs", "--verify-shards"], "--verify-shards"],
  [{ VERCEL: "true", VERCEL_ENV: "preview" }, [], "VERCEL other than exactly 1"],
  [{ VERCEL: "1", VERCEL_ENV: "Preview" }, [], "VERCEL_ENV other than exactly preview"],
];
for (const [env, argv, label] of mustRun) ok(previewGuardSkip(env, argv).skip === false, `${label} must run the suite`);
ok(previewGuardSkip(undefined, undefined).skip === false, "no environment at all must run the suite");

// ── the runner calls it before anything else runs ─────────────────────────────
const runnerSrc = readFileSync(path.join(ROOT, "scripts/run-guards.mjs"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const callAt = runnerSrc.search(/previewGuardSkip\(\s*process\.env\s*,\s*process\.argv\s*\)/);
const manifestAt = runnerSrc.search(/readFileSync\(\s*MANIFEST/);
ok(callAt > 0, "run-guards.mjs calls previewGuardSkip(process.env, process.argv)");
ok(manifestAt > 0, "run-guards.mjs reads the manifest (probe finds a known positive)");
ok(callAt > 0 && manifestAt > callAt, "the preview decision is made before the manifest is read");

// ── the verify job's sparse checkout carries every module the runner imports ──
// (2026-12-09: the final "guards" job checks out only a few files and ran
// run-guards.mjs --verify-shards without this module: ERR_MODULE_NOT_FOUND, red.)
const runnerRaw = readFileSync(path.join(ROOT, "scripts/run-guards.mjs"), "utf8");
const localImports = [...runnerRaw.matchAll(/^import\s[^;]*?from\s+"\.\/(lib\/[^"]+)"/gm)].map((m) => "scripts/" + m[1]);
ok(localImports.includes("scripts/lib/previewGuardSkip.mjs") && localImports.includes("scripts/lib/guardShards.mjs"), `the import probe finds the runner's local modules (got ${localImports.join(", ")})`);
const wf = readFileSync(path.join(ROOT, ".github/workflows/guards.yml"), "utf8");
const verifyAt = wf.indexOf("run-guards.mjs --verify-shards");
const sparseBlock = wf.slice(wf.lastIndexOf("sparse-checkout: |", verifyAt), verifyAt);
ok(verifyAt > 0 && sparseBlock.includes("/scripts/run-guards.mjs"), "found the verify job's sparse checkout (positive control)");
for (const mod of localImports) ok(sparseBlock.includes("/" + mod), `guards.yml verify checkout must include /${mod} (run-guards.mjs imports it)`);

// ── the real runner ──────────────────────────────────────────────────────────
const baseEnv = { ...process.env };
for (const k of ["GITHUB_ACTIONS", "GUARD_SHARD", "GUARD_MANIFEST", "GUARD_SERIAL", "WAYFIND_PREVIEW_FULL_GUARDS", "VERCEL", "VERCEL_ENV", "GITHUB_OUTPUT"]) delete baseEnv[k];
const run = (env, args = []) => spawnSync(process.execPath, [path.join(ROOT, "scripts/run-guards.mjs"), ...args], { cwd: ROOT, env: { ...baseEnv, ...env }, encoding: "utf8", timeout: 60000 });

const p = run(preview);
ok(p.status === 0, `preview run exits 0 (got ${p.status}: ${p.stderr})`);
const SKIP_LINE = /run-guards: SKIP — Vercel preview build/;
const STARTED = /run-guards: \d+ guards from /;
ok(SKIP_LINE.test(p.stdout), "preview run prints the SKIP line (positive control for the absence below)");
ok(!STARTED.test(p.stdout), "preview run starts no guard");

const tmp = mkdtempSync(path.join(os.tmpdir(), "wf-preview-skip-"));
try {
  const manifest = path.join(tmp, "guards.txt");
  writeFileSync(manifest, `${JSON.stringify(process.execPath)} -e "process.exit(7)"\n`);
  const prod = run({ VERCEL: "1", VERCEL_ENV: "production", GUARD_MANIFEST: manifest, GUARD_JOBS: "1" });
  ok(prod.status === 7, `production run with a failing guard must exit 7, proving it ran (got ${prod.status})`);
  ok(STARTED.test(prod.stdout), "production run started its guards (positive control for the absence above)");
  ok(!SKIP_LINE.test(prod.stdout), "production run never prints the SKIP line");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (fails.length) {
  console.error("test-preview-guard-skip: FAIL");
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-preview-guard-skip: OK — ${asserts} assertions (only an exact Vercel preview skips; production, GitHub Actions, shards, test manifests, --verify-shards and the full-suite switch all run; the real runner skipped a preview and ran a production failure to exit 7)`);
