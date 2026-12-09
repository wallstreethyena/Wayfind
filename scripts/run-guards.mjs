#!/usr/bin/env node
/**
 * scripts/run-guards.mjs — runs every guard in scripts/guards.txt.
 *
 * This replaces the ~8KB single-line "prebuild" chain in package.json. It is
 * the safety net for the whole repo, so it is written to FAIL CLOSED: the
 * dangerous failure mode is not "crashes loudly", it is "silently runs fewer
 * guards than you think and prints OK". Every guard below exists to prevent
 * that.
 *
 *   - manifest missing / unreadable        -> exit 1
 *   - manifest parses to fewer than FLOOR  -> exit 1 (someone truncated it,
 *                                             or a bad merge ate the list)
 *   - any guard exits non-zero             -> exit with that code
 *   - a guard line that isn't runnable     -> exit 1
 *   - scripts/guards-serial.txt names a line that is not in the manifest
 *                                          -> exit 1 (a rename must not silently
 *                                             demote a guard into the parallel pool)
 *   - GUARD_JOBS is not a positive integer -> exit 1
 *
 * FLOOR is a ratchet, not a target. It is deliberately below the current count
 * so ordinary removals don't trip it, but far above zero so a truncated or
 * half-merged manifest can never pass. Raise it as the suite grows.
 *
 * ── PARALLEL EXECUTION (added 2026-10-27) ────────────────────────────────────
 * The serial suite took 18 to 20 minutes on a 4 vCPU runner against a 20 minute
 * job limit, so roughly every second PR was a coin flip and main itself was
 * cancelled once. The runner now executes guards through a small worker pool.
 *
 *   GUARD_JOBS=<n>   pool size. Default min(4, os.availableParallelism()), at
 *                    least 1. GUARD_JOBS=1 is the documented ESCAPE HATCH: it
 *                    restores the exact pre-parallel behaviour (one guard at a
 *                    time, in manifest order, output streamed live, stop at the
 *                    first failure). Use it to debug a guard that only fails in
 *                    the pool, or whenever output interleaving would confuse.
 *
 *   Launch order     is still manifest order. Each guard's stdout+stderr is
 *                    buffered and printed as ONE block when that guard finishes,
 *                    under a "[i/N] command (seconds)" header, so logs stay
 *                    readable per guard.
 *
 *   SERIAL GUARDS    scripts/guards-serial.txt lists, one exact guard line per
 *                    entry (same text as in guards.txt, "#" comments carry the
 *                    reason), the guards that MUST NOT overlap anything: they
 *                    write tracked files, use fixed /tmp paths or fixed ports,
 *                    mutate repo source for red-proofs, or launch a browser.
 *                    They run AFTER the parallel phase, alone, one at a time,
 *                    in manifest order. Be conservative: a guard that writes to
 *                    a path it did not mint uniquely belongs in that file.
 *
 *   Failure          the first non-zero exit stops NEW launches; guards already
 *                    in flight are allowed to finish (they are short, and the
 *                    extra output can show a second independent failure). The
 *                    runner then prints "run-guards: FAIL — guard i/N exited c"
 *                    for the LOWEST-indexed failing guard (deterministic when
 *                    two fail together), lists any others, and exits with that
 *                    guard's code. The serial phase and the credentialed pass do
 *                    not run after a failure.
 *
 *   Timing           after the run, the 15 slowest guards and the effective
 *                    speedup (sum of per-guard time / wall time) are printed.
 *                    Nothing is written to the tree.
 *
 * ── SHARDING (added 2026-11-13) ──────────────────────────────────────────────
 * CI splits the suite across parallel jobs; each job runs one slice.
 *
 *   GUARD_SHARD=i/n  run only shard i of n (1-based, 1 <= i <= n <= 16). Unset or
 *                    empty = the whole manifest, byte-identical to before: same
 *                    selection, same order, same output. Malformed values
 *                    ("0/4", "5/4", "1/17", "2", "a/b", " 1/4") exit 1.
 *
 *   Partition        a pure function of the manifest (scripts/lib/guardShards.mjs,
 *                    locked by scripts/test-guard-shards.mjs): pooled guards and
 *                    serial guards are numbered separately in manifest order and
 *                    the k-th of each goes to shard (k % n) + 1, so the serial tail
 *                    spreads over every shard. Shards are disjoint and their union
 *                    is the full manifest exactly once. A guard keeps its kind.
 *
 *   Inside a shard   everything above applies unchanged to the shard's slice:
 *                    manifest order, worker pool, serial guards alone afterwards,
 *                    fail-fast, timing summary. "[i/N]" in the logs is the index
 *                    WITHIN the shard. FLOOR and the guards-serial.txt check still
 *                    judge the FULL manifest, so a truncated manifest fails every
 *                    shard. A shard that selects zero guards exits 1.
 *
 *   Credentialed     a credentialed re-run happens in the shard that owns the
 *                    guard's bare run, so across all n shards each runs once.
 *
 *   Success line     names the shard: "run-guards: OK — shard 2/4: 281/281 guards
 *                    + 1 credentialed re-run(s) green in 140.2s". CI must run ALL
 *                    n shards; one green shard says nothing about the others.
 *
 * ── SHARD REPORT + VERIFICATION (added 2026-11-14) ───────────────────────────
 *   A sharded run that succeeds appends executed_<i>, digest_<i> and shards_<i>
 *   to $GITHUB_OUTPUT (scripts/lib/guardShards.mjs, shardOutputLines). Guards are
 *   spawned with GITHUB_OUTPUT/GITHUB_ENV/GITHUB_PATH blanked, so no guard can
 *   forge the report or inject env into a later step.
 *
 *   --verify-shards  the final "guards" job: reads GUARD_SHARD_COUNT and
 *                    GUARD_SHARD_REPORT (JSON of needs.shard.outputs), re-derives
 *                    the partition from this checkout's manifest and exits 1 unless
 *                    every shard 1..n reported exactly its assigned guards (count
 *                    and digest) and the counts sum to the manifest. Runs nothing.
 *
 *   This file and every local module it imports are OWNER-ONLY
 *   (formerly owner-only): a PR that edited the runner to exit 0 used to
 *   turn "guards" and Vercel's prebuild green with a failing guard (2026-11-14).
 *
 * TEST OVERRIDES (used only by scripts/test-run-guards.mjs):
 *   GUARD_MANIFEST=<file>  run that manifest instead of scripts/guards.txt and
 *                          bypass FLOOR (a 10 line fake manifest is the point).
 *   GUARD_SERIAL=<file>    serial list for that manifest (default: none). Only
 *                          honoured together with GUARD_MANIFEST; setting it
 *                          alone is an error, so it can never switch the real
 *                          suite's serial gate off.
 *
 * DEPLOY-TIME GOTCHA (found 2026-08-02, map fallback bug): npm only runs the
 * "prebuild" script automatically when the build is invoked as `npm run
 * build`. vercel.json's buildCommand had drifted to `npx next build`, which
 * calls the next binary directly and skips npm's pre/post script lifecycle
 * entirely — so this whole guard suite, including test-map-worker.mjs (the
 * byte-identity check that stops a maplibre-gl upgrade from silently
 * shipping a stale/renamed worker file and reproducing the "map could not
 * load" incident), never ran on a real deploy. There is no other CI in this
 * repo (no .github/workflows), so Vercel's build was the only place these
 * guards could run. Keep vercel.json's buildCommand as `npm run build` (or
 * anything else that goes through npm's script lifecycle) — never point it
 * at `next build` / `npx next build` directly.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { CREDENTIALED_GUARDS, credentialedEnv } from "./lib/guardEnv.mjs";
import { parseShardSpec, selectShard, shardOutputLines, verifyShardReport } from "./lib/guardShards.mjs";
import { previewGuardSkip } from "./lib/previewGuardSkip.mjs";

// Vercel PREVIEW builds only (2026-12-09): GitHub already runs this suite for the pull
// request and the production build runs it again, so a preview skips it and frees the
// single Vercel build slot ~11 minutes sooner. Rules, and every case that never skips:
// scripts/lib/previewGuardSkip.mjs (locked by scripts/test-preview-guard-skip.mjs).
{
  const decision = previewGuardSkip(process.env, process.argv);
  if (decision.skip) {
    console.log(`run-guards: SKIP — ${decision.reason}. Set WAYFIND_PREVIEW_FULL_GUARDS=1 to run it here.`);
    process.exit(0);
  }
}

const OVERRIDE = process.env.GUARD_MANIFEST || "";
const MANIFEST = OVERRIDE ? path.resolve(OVERRIDE) : path.resolve("scripts/guards.txt");
const FLOOR = 140;

if (!OVERRIDE && process.env.GUARD_SERIAL) {
  console.error("run-guards: FAIL — GUARD_SERIAL is only honoured together with GUARD_MANIFEST (test override).");
  console.error("run-guards: refusing to let an env var switch the serial gate off for the real suite.");
  process.exit(1);
}
const SERIAL_LIST = OVERRIDE
  ? (process.env.GUARD_SERIAL ? path.resolve(process.env.GUARD_SERIAL) : "")
  : path.resolve("scripts/guards-serial.txt");

let jobs;
{
  const rawJobs = process.env.GUARD_JOBS;
  if (rawJobs === undefined || rawJobs === "") {
    jobs = Math.max(1, Math.min(4, os.availableParallelism()));
  } else if (/^[1-9][0-9]*$/.test(rawJobs)) {
    jobs = Number(rawJobs);
  } else {
    console.error(`run-guards: FAIL — GUARD_JOBS must be a positive integer, got ${JSON.stringify(rawJobs)}.`);
    process.exit(1);
  }
}

// GUARD_SHARD=i/n (see header). Unset or empty = run everything, exactly as before.
// The shard applies to THIS run only: every guard is spawned with GUARD_SHARD=""
// so a guard that runs the runner itself (test-run-guards and its --red-prove)
// sees its own fake manifest whole. Found by the first sharded CI run, #2499.
let shard = null;
if (process.env.GUARD_SHARD) {
  try {
    shard = parseShardSpec(process.env.GUARD_SHARD);
  } catch (e) {
    console.error(`run-guards: FAIL — ${e.message}`);
    process.exit(1);
  }
}

let raw;
try {
  raw = readFileSync(MANIFEST, "utf8");
} catch (e) {
  console.error(`run-guards: FAIL — cannot read ${MANIFEST}: ${e.message}`);
  console.error("run-guards: refusing to report success without the manifest.");
  process.exit(1);
}

// Comments and blanks out; de-dupe (a union merge legitimately creates dupes
// when two branches add the same guard) while preserving first-seen order.
const seen = new Set();
let guards = [];
for (const line of raw.split(/\r?\n/)) {
  const cmd = line.trim();
  if (!cmd || cmd.startsWith("#")) continue;
  if (seen.has(cmd)) continue;
  seen.add(cmd);
  guards.push(cmd);
}

if (!OVERRIDE && guards.length < FLOOR) {
  console.error(`run-guards: FAIL — manifest has ${guards.length} guards, floor is ${FLOOR}.`);
  console.error("run-guards: this looks like a truncated or badly-merged manifest. Refusing to pass.");
  process.exit(1);
}

// The serial list. Every entry must be an exact manifest line: a stale entry
// (guard renamed or removed) would otherwise quietly turn "runs alone" into
// "runs in the pool" for its replacement.
const serialSet = new Set();
if (SERIAL_LIST) {
  let sraw;
  try {
    sraw = readFileSync(SERIAL_LIST, "utf8");
  } catch (e) {
    console.error(`run-guards: FAIL — cannot read ${SERIAL_LIST}: ${e.message}`);
    console.error("run-guards: refusing to run guards in parallel without knowing which must run alone.");
    process.exit(1);
  }
  for (const line of sraw.split(/\r?\n/)) {
    const cmd = line.trim();
    if (!cmd || cmd.startsWith("#")) continue;
    if (!seen.has(cmd)) {
      console.error(`run-guards: FAIL — ${path.basename(SERIAL_LIST)} lists a guard that is not in the manifest:`);
      console.error(`  ${cmd}`);
      console.error("run-guards: a renamed guard would silently lose its serial protection. Update the serial list.");
      process.exit(1);
    }
    serialSet.add(cmd);
  }
}

// WF_SUPPRESS_ANALYTICS: guards invoke real redirect handlers, and those end in
// captureServer(). This suite runs inside `npm run prebuild` DURING THE VERCEL
// BUILD, where the PostHog key is set — so without this every build fired the
// guards' deliberately-broken fixtures into the production project as real
// events, and minted a new "person" for each one. See lib/serverEvents.js.
// Set here rather than per-guard so a future guard cannot forget it.
// (Spelled out inline at each spawn below: scripts/check-guards-emit-no-analytics.mjs
// reads this file and wants the literal env object next to the spawn call.)

// ── SHARD VERIFICATION (the final "guards" job) ─────────────────────────────
if (process.argv.includes("--verify-shards")) {
  const rawCount = String(process.env.GUARD_SHARD_COUNT || "");
  const count = /^[1-9][0-9]*$/.test(rawCount) ? Number(rawCount) : NaN;
  let report;
  try {
    report = JSON.parse(String(process.env.GUARD_SHARD_REPORT || ""));
  } catch (e) {
    console.error(`run-guards: FAIL — GUARD_SHARD_REPORT is not JSON (${e.message}); the shard jobs' outputs are missing.`);
    process.exit(1);
  }
  const v = verifyShardReport(guards, serialSet, count, report);
  if (!v.ok) {
    console.error(`run-guards: FAIL — shard report does not cover the manifest exactly once:`);
    for (const e of v.errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`run-guards: OK — ${count} shard report(s) cover all ${v.expected} guards of the manifest exactly once (counts sum to ${v.total}, every shard's guard digest matches)`);
  process.exit(0);
}

// ── SHARDING ─────────────────────────────────────────────────────────────────
// Everything above (FLOOR, the serial-list check) judged the FULL manifest. From
// here on `guards` is just this shard's slice, still in manifest order, so the
// pool, the serial phase and the timing summary below run unchanged.
const fullGuards = guards;
let shardTag = "";
if (shard) {
  const idx = selectShard(fullGuards, serialSet, shard.index, shard.count);
  if (idx.length === 0) {
    console.error(`run-guards: FAIL — shard ${shard.index}/${shard.count} selected zero of ${fullGuards.length} guards.`);
    console.error("run-guards: an empty shard would report success while running nothing. Use fewer shards.");
    process.exit(1);
  }
  guards = idx.map((i) => fullGuards[i]);
  shardTag = `shard ${shard.index}/${shard.count}: `;
}

const t0 = Date.now();
const N = guards.length;
const durations = new Array(N).fill(0); // seconds per guard, for the timing summary
const shardSerial = shard ? guards.filter((g) => serialSet.has(g)).length : serialSet.size;
console.log(`run-guards: ${shardTag}${N} guards from ${OVERRIDE ? path.relative(process.cwd(), MANIFEST) || MANIFEST : "scripts/guards.txt"} (jobs=${jobs}, ${shardSerial} serial)`);

const fmt = (s) => s.toFixed(1) + "s";

function failUnrunnable(i, message) {
  console.error(`\nrun-guards: FAIL — could not run guard ${i + 1}/${N}: ${guards[i]}`);
  console.error(`  ${message}`);
  process.exit(1);
}

if (jobs === 1) {
  // ── EXACT SERIAL BEHAVIOUR (the escape hatch) ──────────────────────────────
  for (let i = 0; i < N; i++) {
    const cmd = guards[i];
    const gs = Date.now();
    const r = spawnSync(cmd, { shell: true, stdio: "inherit", env: { ...process.env, GUARD_SHARD: "", WF_SUPPRESS_ANALYTICS: "1", WF_GUARD_SUITE: "1", WF_VIATOR_TOKEN_CAPTURE: "0", GITHUB_OUTPUT: "", GITHUB_ENV: "", GITHUB_PATH: "" } });
    durations[i] = (Date.now() - gs) / 1000;
    if (r.error) failUnrunnable(i, r.error.message);
    if (r.status !== 0) {
      console.error(`\nrun-guards: FAIL — guard ${i + 1}/${N} exited ${r.status}`);
      console.error(`  ${cmd}`);
      process.exit(r.status || 1);
    }
  }
} else {
  // ── WORKER POOL ────────────────────────────────────────────────────────────
  // Runs one guard to completion. stdout+stderr are merged in arrival order and
  // returned, never streamed, so concurrent guards cannot interleave lines.
  const runBuffered = (cmd) => new Promise((resolve) => {
    const started = Date.now();
    const chunks = [];
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve({ ...r, secs: (Date.now() - started) / 1000, out: Buffer.concat(chunks) }); } };
    let child;
    try {
      child = spawn(cmd, { shell: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GUARD_SHARD: "", WF_SUPPRESS_ANALYTICS: "1", WF_GUARD_SUITE: "1", WF_VIATOR_TOKEN_CAPTURE: "0", GITHUB_OUTPUT: "", GITHUB_ENV: "", GITHUB_PATH: "" } });
    } catch (e) {
      done({ error: e, status: null, signal: null });
      return;
    }
    child.stdout.on("data", (d) => chunks.push(d));
    child.stderr.on("data", (d) => chunks.push(d));
    child.on("error", (e) => done({ error: e, status: null, signal: null }));
    child.on("close", (status, signal) => done({ error: null, status, signal }));
  });

  const failures = []; // { i, status, signal }
  // Pool of `size` workers over `indices` (manifest order = launch order).
  const runPool = async (indices, size) => {
    let next = 0;
    let stop = false;
    const worker = async () => {
      while (!stop) {
        const k = next++;
        if (k >= indices.length) return;
        const i = indices[k];
        const r = await runBuffered(guards[i]);
        durations[i] = r.secs;
        process.stdout.write(`\n── [${i + 1}/${N}] ${guards[i]} (${fmt(r.secs)})\n`);
        process.stdout.write(r.out);
        if (r.error) {
          // Unrunnable is a hard fail-closed stop: exit 1 immediately, as before.
          failUnrunnable(i, r.error.message);
        }
        if (r.status !== 0) {
          failures.push({ i, status: r.status, signal: r.signal });
          stop = true; // no NEW launches; in-flight guards finish
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(size, indices.length || 1)) }, worker));
  };

  const parallelIdx = [];
  const serialIdx = [];
  guards.forEach((g, i) => (serialSet.has(g) ? serialIdx : parallelIdx).push(i));

  await runPool(parallelIdx, jobs);
  if (!failures.length) await runPool(serialIdx, 1);

  if (failures.length) {
    failures.sort((a, b) => a.i - b.i);
    const f = failures[0];
    const code = f.status === null ? (f.signal ? `via signal ${f.signal}` : "abnormally") : f.status;
    console.error(`\nrun-guards: FAIL — guard ${f.i + 1}/${N} exited ${code}`);
    console.error(`  ${guards[f.i]}`);
    for (const o of failures.slice(1)) {
      console.error(`run-guards: also failed — guard ${o.i + 1}/${N} exited ${o.status ?? o.signal}: ${guards[o.i]}`);
    }
    process.exit(f.status || 1);
  }
}

// ── THE CREDENTIALED PASS ────────────────────────────────────────────────────
// Some assertions cannot execute without a public partner credential, so bare
// they pass VACUOUSLY. That is how the guide exact-CTA rule went stale through
// four PRs while every local run was green — see scripts/lib/guardEnv.mjs.
// These guards therefore run a second time with stubbed credentials, so both
// the credentialed and the degraded path are actually exercised. It runs after
// the parallel and serial phases, one at a time, exactly as before.
const guardsWallSecs = (Date.now() - t0) / 1000;
let credOk = 0;
for (const g of CREDENTIALED_GUARDS) {
  // Sharded: re-run a credentialed guard only in the shard that owns its bare
  // run, so the union of shards re-runs it exactly once. A credentialed guard
  // that is not in the manifest at all (fake test manifests) goes to shard 1.
  if (shard && !(guards.includes(g.cmd) || (shard.index === 1 && !seen.has(g.cmd)))) continue;
  console.log(`\nrun-guards: credentialed pass — ${g.cmd}`);
  const r = spawnSync(g.cmd, {
    shell: true,
    stdio: "inherit",
    env: { ...credentialedEnv(), GUARD_SHARD: "", WF_SUPPRESS_ANALYTICS: "1", WF_GUARD_SUITE: "1", WF_VIATOR_TOKEN_CAPTURE: "0", GITHUB_OUTPUT: "", GITHUB_ENV: "", GITHUB_PATH: "" },
  });
  if (r.error) {
    console.error(`\nrun-guards: FAIL — credentialed pass could not run: ${g.cmd}`);
    console.error(`  ${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`\nrun-guards: FAIL — credentialed pass exited ${r.status}: ${g.cmd}`);
    console.error(`  reason this guard is in the credentialed set: ${g.why}`);
    console.error("  This pass exists because the assertion above cannot run without the credential.");
    process.exit(r.status || 1);
  }
  credOk++;
}

// ── TIMING SUMMARY (stdout only; nothing is written into the tree) ───────────
{
  const sum = durations.reduce((a, b) => a + b, 0);
  const slow = durations.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s).slice(0, 15);
  console.log(`\nrun-guards: ${slow.length} slowest guards`);
  for (const { s, i } of slow) {
    console.log(`  ${s.toFixed(1).padStart(7)}s  [${String(i + 1).padStart(String(N).length)}/${N}] ${guards[i]}${serialSet.has(guards[i]) && jobs > 1 ? "  (serial)" : ""}`);
  }
  const speedup = guardsWallSecs > 0 ? sum / guardsWallSecs : 1;
  console.log(`run-guards: guard wall time ${fmt(guardsWallSecs)} vs ${fmt(sum)} summed guard time = ${speedup.toFixed(2)}x effective speedup (jobs=${jobs}${jobs > 1 ? `, ${N - shardSerial} pooled + ${shardSerial} serial` : ", all serial"})`);
}

// Shard report for the final "guards" job (see header). Only after success.
if (shard && process.env.GITHUB_OUTPUT) {
  try {
    appendFileSync(process.env.GITHUB_OUTPUT, shardOutputLines(shard.index, shard.count, guards).join("\n") + "\n");
  } catch (e) {
    console.error(`run-guards: FAIL — could not write the shard report to GITHUB_OUTPUT (${e.message}).`);
    process.exit(1);
  }
}

console.log(`\nrun-guards: OK — ${shardTag}${N}/${N} guards + ${credOk} credentialed re-run(s) green in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
