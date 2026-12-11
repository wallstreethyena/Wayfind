#!/usr/bin/env node
/**
 * scripts/agent-preflight.mjs — run before you start editing, and again before you push.
 *
 *   node scripts/agent-preflight.mjs [file ...] [--pr <n>] [--hours <h>]
 *
 * With no files it uses the files your branch changes against origin/main.
 * It prints, for those files:
 *   1. the area each file belongs to and that area's owner (docs/agents/areas.json);
 *   2. every OTHER open pull request that changes the same files (who else is editing);
 *   3. commits that landed on main in the last <h> hours (default 24) touching them.
 * It changes nothing and always exits 0 unless it cannot read git: it informs, the
 * playbook (docs/agents/PLAYBOOK.md, "Before you start") says what to do with it.
 * Needs `git` and, for step 2, the GitHub CLI (`gh`); without `gh` it says so and goes on.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { areaFor, findOverlaps } from "./lib/agentMerge.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "wallstreethyena/wayfind";
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
const selfPr = flag("--pr") ? Number(flag("--pr")) : null;
const hours = Number(flag("--hours") || 24);
const VALUE_FLAGS = new Set(["--pr", "--hours"]);
const files = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUE_FLAGS.has(argv[i - 1])));

const git = (a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();

let mine = files;
if (!mine.length) {
  try {
    const base = git(["merge-base", "origin/main", "HEAD"]);
    mine = git(["diff", "--name-only", `${base}...HEAD`]).split("\n").filter(Boolean);
    const dirty = git(["status", "--porcelain"]).split("\n").filter(Boolean).map((l) => l.slice(3).trim());
    mine = [...new Set([...mine, ...dirty])];
  } catch (e) {
    console.error("agent-preflight: cannot read git (run `git fetch origin main` first): " + (e.message || e));
    process.exit(1);
  }
}
if (!mine.length) { console.log("agent-preflight: no files given and the branch changes nothing yet. Name the files you plan to edit."); process.exit(0); }

// 1. areas
const areasFile = path.join(ROOT, "docs/agents/areas.json");
const areas = existsSync(areasFile) ? JSON.parse(readFileSync(areasFile, "utf8")).areas || [] : [];
console.log(`agent-preflight: ${mine.length} file(s)`);
const byArea = new Map();
for (const f of mine) {
  const hit = areaFor(f, areas);
  const key = hit.length ? hit.map((a) => `${a.name} (owner: ${a.owner})`).join("; ") : "no named area (shared code: keep the change small)";
  if (!byArea.has(key)) byArea.set(key, []);
  byArea.get(key).push(f);
}
console.log("\n1. Areas");
for (const [k, fs] of byArea) console.log(`   ${k}: ${fs.length} file(s)${fs.length <= 3 ? " — " + fs.join(", ") : ""}`);

// 2. other open pull requests touching the same files
console.log("\n2. Other open pull requests on the same files");
try {
  const out = execFileSync("gh", ["api", `repos/${REPO}/pulls?state=open&per_page=100`, "--jq", ".[] | [.number, .head.ref, .draft, .title] | @tsv"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const prs = out.split("\n").filter(Boolean).map((l) => { const [n, ref, draft, ...t] = l.split("\t"); return { number: Number(n), headRef: ref, draft: draft === "true", title: t.join("\t") }; });
  for (const pr of prs) {
    if (pr.number === selfPr) { pr.files = []; continue; }
    const fl = execFileSync("gh", ["api", `repos/${REPO}/pulls/${pr.number}/files?per_page=100`, "--paginate", "--jq", ".[].filename"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    pr.files = fl.split("\n").filter(Boolean);
  }
  const overlaps = findOverlaps(mine, prs, selfPr);
  if (!overlaps.length) console.log(`   none (${prs.length} open pull request(s) checked)`);
  for (const o of overlaps) console.log(`   #${o.number}${o.draft ? " (draft)" : ""} ${o.headRef} "${o.title}": ${o.files.join(", ")}`);
  if (overlaps.length) console.log("   → read those diffs first. Same lines: coordinate (build on their branch, or wait for it to merge). Same file, different lines: fine, but rebase right before merging.");
} catch (e) {
  console.log("   could not list pull requests (gh missing or not signed in): check github.com/" + REPO + "/pulls by hand.");
}

// 3. recent commits on main touching the same files
console.log(`\n3. Commits on main in the last ${hours}h touching these files`);
try {
  const log = git(["log", "origin/main", `--since=${hours}.hours`, "--format=%h %s", "--", ...mine.filter((f) => existsSync(path.join(ROOT, f)))]);
  console.log(log ? log.split("\n").map((l) => "   " + l).join("\n") : "   none");
} catch {
  console.log("   could not read main's history (shallow clone? run `git fetch --depth=200 origin main`).");
}
process.exit(0);
