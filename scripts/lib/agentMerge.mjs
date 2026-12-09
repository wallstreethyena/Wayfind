// scripts/lib/agentMerge.mjs — the pure rules behind scripts/agent-merge.mjs and
// scripts/agent-preflight.mjs (no network, no git, no env). Tested by
// scripts/test-agent-merge.mjs.
//
// WHY (2026-12-09). main has no branch protection (owner removed it 2026-11-20 and asked
// not to be asked about rule settings again), so GitHub merges whatever an agent asks it
// to. On 2026-12-08 #3375 merged with its guards green, but they had run against an older
// main; the merged result broke the production build, and #3377, #3379 and #3380 then
// failed on top of it until #3378 repaired it. A green check only proves the code it ran
// on. These rules make every agent merge the way the merge train intended: the pull
// request must contain current main, and "guards" must be green on that exact head.

export const REQUIRED_CHECK = "guards";

/**
 * Decide what to do with one pull request.
 * @param {object} input
 * @param {{ state: string, draft: boolean, merged: boolean, headSha: string, baseRef: string }} input.pr
 * @param {{ behindBy: number }} input.compare  main...head comparison (commits on main the head lacks)
 * @param {Array<{ name: string, status: string, conclusion: string|null, headSha: string }>} input.checks  check runs on the head
 * @param {Array<{ name: string, status: string, conclusion: string|null }>} input.mainChecks  check runs on main's head
 * @param {boolean} [input.fixesMain]  this PR repairs a red main
 * @returns {{ action: "merge"|"update"|"wait"|"refuse", reason: string }}
 */
export function planMerge({ pr, compare, checks, mainChecks, fixesMain = false } = {}) {
  if (!pr || typeof pr !== "object") return { action: "refuse", reason: "pull request not found" };
  if (pr.merged) return { action: "refuse", reason: "already merged" };
  if (pr.state !== "open") return { action: "refuse", reason: `pull request is ${pr.state || "not open"}` };
  if (pr.draft) return { action: "refuse", reason: "pull request is a draft; mark it ready only when its work is finished" };
  if (pr.baseRef !== "main") return { action: "refuse", reason: `base is ${pr.baseRef || "unknown"}, not main` };
  if (!/^[0-9a-f]{40}$/.test(String(pr.headSha || ""))) return { action: "refuse", reason: "head commit unknown" };

  const behind = Number(compare && compare.behindBy);
  if (!Number.isInteger(behind) || behind < 0) return { action: "refuse", reason: "could not compare the branch with main" };
  if (behind > 0) return { action: "update", reason: `main has ${behind} commit(s) this branch was never tested with` };

  const mine = latestByName(checks, REQUIRED_CHECK, pr.headSha);
  if (!mine) return { action: "wait", reason: `no "${REQUIRED_CHECK}" run on ${pr.headSha.slice(0, 8)} yet` };
  if (mine.status !== "completed") return { action: "wait", reason: `"${REQUIRED_CHECK}" is ${mine.status} on ${pr.headSha.slice(0, 8)}` };
  if (mine.conclusion !== "success") return { action: "refuse", reason: `"${REQUIRED_CHECK}" ended ${mine.conclusion} on ${pr.headSha.slice(0, 8)}; fix it first` };

  const onMain = latestByName(mainChecks, REQUIRED_CHECK, null);
  if (onMain && onMain.status === "completed" && onMain.conclusion !== "success" && !fixesMain) {
    return { action: "refuse", reason: `main itself is red ("${REQUIRED_CHECK}" ${onMain.conclusion}); only the fix for main may merge now (pass --fixes-main if this PR is that fix)` };
  }
  return { action: "merge", reason: `"${REQUIRED_CHECK}" green on ${pr.headSha.slice(0, 8)}, which contains current main` };
}

function latestByName(runs, name, headSha) {
  const list = (Array.isArray(runs) ? runs : []).filter((r) => r && r.name === name && (!headSha || !r.headSha || r.headSha === headSha));
  if (!list.length) return null;
  // A rerun creates a newer run; prefer an in-flight one, then the newest completed.
  const active = list.find((r) => r.status !== "completed");
  if (active) return active;
  return list.slice().sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || "")))[0];
}

/**
 * Which other open pull requests touch the same files?
 * @param {string[]} myFiles
 * @param {Array<{ number: number, title: string, headRef: string, files: string[], draft?: boolean }>} openPrs
 * @param {number|null} [selfNumber]
 * @returns {Array<{ number: number, title: string, headRef: string, draft: boolean, files: string[] }>}
 */
export function findOverlaps(myFiles, openPrs, selfNumber = null) {
  const mine = new Set((myFiles || []).filter(Boolean));
  const out = [];
  for (const pr of openPrs || []) {
    if (!pr || pr.number === selfNumber) continue;
    const shared = (pr.files || []).filter((f) => mine.has(f));
    if (shared.length) out.push({ number: pr.number, title: pr.title || "", headRef: pr.headRef || "", draft: !!pr.draft, files: shared.sort() });
  }
  return out.sort((a, b) => b.files.length - a.files.length || a.number - b.number);
}

/**
 * Match a repo path against the area globs of docs/agents/areas.json.
 * Supports "dir/**", "dir/*.ext", exact paths and a single "*" inside a segment.
 */
export function areaFor(file, areas) {
  const hits = [];
  for (const area of areas || []) {
    for (const g of area.paths || []) {
      if (globMatch(g, file)) { hits.push(area); break; }
    }
  }
  return hits;
}

export function globMatch(glob, file) {
  const g = String(glob || "");
  const f = String(file || "");
  if (!g || !f) return false;
  const rx = "^" + g.split("**").map((part) => part.split("*").map(escapeRx).join("[^/]*")).join(".*") + "$";
  return new RegExp(rx).test(f);
}

function escapeRx(s) {
  return s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}
