#!/usr/bin/env node
/**
 * scripts/agent-merge.mjs — the one way an agent merges a Wayfind pull request.
 *
 *   node scripts/agent-merge.mjs <pr-number> [--dry-run] [--fixes-main]
 *
 * main has no branch protection, so GitHub merges whatever it is asked to. This script
 * merges only when the pull request contains current main AND the "guards" check is
 * green on that exact head (rules: scripts/lib/agentMerge.mjs). It never pushes code
 * and never touches settings.
 *
 * Exit codes (read the printed line too):
 *   0  MERGED (squash, pinned to the tested head; a moved head is refused by GitHub)
 *   2  WAIT     "guards" is still running on the head: end the turn; the PR activity
 *               subscription wakes you when it finishes. Do not poll.
 *   3  UPDATED  main had moved: the branch was brought up to date (GitHub "Update
 *               branch"), which starts a fresh guards run. Same as WAIT.
 *   1  REFUSED  red check, draft, red main, or anything unexpected. Fix the cause.
 *
 * If the platform itself denies the merge call, that is a stop, not a puzzle: report
 * it as the playbook says (docs/agents/PLAYBOOK.md) and never route around it.
 * Needs the GitHub CLI (`gh`) signed in with push access, as every Wayfind agent has.
 */
import { execFileSync } from "node:child_process";
import { planMerge, REQUIRED_CHECK } from "./lib/agentMerge.mjs";

const REPO = "wallstreethyena/wayfind";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fixesMain = args.includes("--fixes-main");
const prArg = args.find((a) => /^\d+$/.test(a));
if (!prArg) {
  console.error("usage: node scripts/agent-merge.mjs <pr-number> [--dry-run] [--fixes-main]");
  process.exit(1);
}

function gh(path, { method = "GET", fields = {} } = {}) {
  const argv = ["api", "-X", method, `repos/${REPO}/${path}`, "-H", "Accept: application/vnd.github+json"];
  for (const [k, v] of Object.entries(fields)) argv.push("-f", `${k}=${v}`);
  try {
    const out = execFileSync("gh", argv, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    return out ? JSON.parse(out) : {};
  } catch (e) {
    const msg = String((e && (e.stderr || e.message)) || e).trim().split("\n").slice(-2).join(" ");
    throw new Error(`gh api ${method} ${path} failed: ${msg}`);
  }
}

function checksFor(sha) {
  const res = gh(`commits/${sha}/check-runs?per_page=100&check_name=${REQUIRED_CHECK}`);
  return (res.check_runs || []).map((r) => ({ name: r.name, status: r.status, conclusion: r.conclusion, headSha: r.head_sha, completedAt: r.completed_at }));
}

function readState() {
  const p = gh(`pulls/${prArg}`);
  const pr = { state: p.state, draft: !!p.draft, merged: !!p.merged, headSha: p.head && p.head.sha, baseRef: p.base && p.base.ref, title: p.title, headRef: p.head && p.head.ref };
  const cmp = gh(`compare/main...${pr.headSha}`);
  const main = gh("commits/main");
  return { pr, compare: { behindBy: cmp.behind_by }, checks: checksFor(pr.headSha), mainChecks: checksFor(main.sha), mainSha: main.sha };
}

try {
  const s = readState();
  const plan = planMerge({ ...s, fixesMain });
  const tag = `#${prArg} ${s.pr.title ? `"${s.pr.title}"` : ""}`.trim();

  if (plan.action === "refuse") { console.error(`agent-merge: REFUSED ${tag} — ${plan.reason}`); process.exit(1); }
  if (plan.action === "wait") { console.log(`agent-merge: WAIT ${tag} — ${plan.reason}. End the turn; the PR subscription wakes you.`); process.exit(2); }
  if (plan.action === "update") {
    if (dryRun) { console.log(`agent-merge: DRY RUN ${tag} — would update the branch: ${plan.reason}`); process.exit(3); }
    gh(`pulls/${prArg}/update-branch`, { method: "PUT", fields: { expected_head_sha: s.pr.headSha } });
    console.log(`agent-merge: UPDATED ${tag} — ${plan.reason}; branch brought up to date, "${REQUIRED_CHECK}" reruns on the new head. Run this again when it is green.`);
    process.exit(3);
  }

  // Re-read right before merging: main may have moved while we looked.
  const again = readState();
  const confirm = planMerge({ ...again, fixesMain });
  if (confirm.action !== "merge" || again.pr.headSha !== s.pr.headSha) {
    console.log(`agent-merge: WAIT ${tag} — state changed while checking (${confirm.reason}). Run again.`);
    process.exit(2);
  }
  if (dryRun) { console.log(`agent-merge: DRY RUN ${tag} — would merge: ${plan.reason}`); process.exit(0); }
  const res = gh(`pulls/${prArg}/merge`, { method: "PUT", fields: { merge_method: "squash", sha: s.pr.headSha } });
  if (!res || res.merged !== true) { console.error(`agent-merge: REFUSED ${tag} — GitHub did not merge: ${res && res.message}`); process.exit(1); }
  console.log(`agent-merge: MERGED ${tag} as ${String(res.sha || "").slice(0, 8)} — ${plan.reason}.`);
  console.log("agent-merge: next: confirm the change is on main by content, then verify the production deploy (CLAUDE.md completion standard). Delete the branch if it was yours.");
  process.exit(0);
} catch (e) {
  console.error(`agent-merge: REFUSED #${prArg} — ${e.message}`);
  process.exit(1);
}
