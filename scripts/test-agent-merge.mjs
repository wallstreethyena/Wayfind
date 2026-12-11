#!/usr/bin/env node
// scripts/test-agent-merge.mjs — locks scripts/lib/agentMerge.mjs (the merge rule every
// agent uses through scripts/agent-merge.mjs), the overlap finder behind
// scripts/agent-preflight.mjs, and docs/agents/areas.json.
//
// The incident (2026-12-08): #3375 merged with "guards" green on a head that did not
// contain current main; the merged result broke the production build for four merges in
// a row. Case "dec8" below replays it: green guards on a stale head must UPDATE, never MERGE.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planMerge, findOverlaps, areaFor, globMatch, REQUIRED_CHECK } from "./lib/agentMerge.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let asserts = 0;
const fails = [];
const ok = (c, m) => { asserts++; if (!c) fails.push(m); };

const SHA = "a".repeat(40);
const pr = (o = {}) => ({ state: "open", draft: false, merged: false, headSha: SHA, baseRef: "main", ...o });
const run = (o = {}) => ({ name: REQUIRED_CHECK, status: "completed", conclusion: "success", headSha: SHA, completedAt: "2026-12-09T10:00:00Z", ...o });
const greenMain = [{ name: REQUIRED_CHECK, status: "completed", conclusion: "success" }];
const plan = (o) => planMerge({ pr: pr(), compare: { behindBy: 0 }, checks: [run()], mainChecks: greenMain, ...o });

// positive control
ok(plan({}).action === "merge", "up to date + guards green on the head + main green => merge");
// the Dec 8 replay
ok(plan({ compare: { behindBy: 3 } }).action === "update", "dec8: green guards on a head 3 commits behind main must UPDATE, never merge");
ok(plan({ compare: { behindBy: 1 } }).action === "update", "one commit behind is still behind");
// checks
ok(plan({ checks: [] }).action === "wait", "no guards run yet => wait");
ok(plan({ checks: [run({ status: "in_progress", conclusion: null })] }).action === "wait", "guards running => wait");
ok(plan({ checks: [run({ conclusion: "failure" })] }).action === "refuse", "guards red => refuse");
ok(plan({ checks: [run({ conclusion: "cancelled" })] }).action === "refuse", "guards cancelled => refuse");
ok(plan({ checks: [run({ headSha: "b".repeat(40) })] }).action === "wait", "a green run on a DIFFERENT head proves nothing => wait");
ok(plan({ checks: [run({ name: "Vercel" })] }).action === "wait", "another check's green is not guards");
ok(plan({ checks: [run({ conclusion: "failure", completedAt: "2026-12-09T09:00:00Z" }), run({ completedAt: "2026-12-09T10:00:00Z" })] }).action === "merge", "a newer green rerun beats an older red run");
ok(plan({ checks: [run(), run({ status: "queued", conclusion: null, completedAt: null })] }).action === "wait", "a rerun in flight => wait for it");
// pull request state
for (const [o, label] of [[{ draft: true }, "draft"], [{ state: "closed" }, "closed"], [{ merged: true }, "merged"], [{ baseRef: "release" }, "non-main base"], [{ headSha: "" }, "no head"]]) {
  ok(plan({ pr: pr(o) }).action === "refuse", `${label} => refuse`);
}
ok(planMerge({}).action === "refuse", "no input => refuse");
ok(plan({ compare: {} }).action === "refuse", "unknown comparison => refuse (fail closed)");
ok(plan({ compare: { behindBy: -1 } }).action === "refuse", "nonsense comparison => refuse");
// red main
const redMain = [{ name: REQUIRED_CHECK, status: "completed", conclusion: "failure" }];
ok(plan({ mainChecks: redMain }).action === "refuse", "main red => refuse a normal pull request");
ok(plan({ mainChecks: redMain, fixesMain: true }).action === "merge", "main red => the fix for main may merge");
ok(plan({ mainChecks: [{ name: REQUIRED_CHECK, status: "in_progress", conclusion: null }] }).action === "merge", "main still checking is not red");

// overlaps
const prs = [
  { number: 1, title: "a", headRef: "x", files: ["lib/a.js", "lib/b.js"] },
  { number: 2, title: "b", headRef: "y", files: ["lib/c.js"] },
  { number: 3, title: "self", headRef: "z", files: ["lib/a.js"] },
];
const ov = findOverlaps(["lib/a.js", "lib/c.js"], prs, 3);
ok(ov.length === 2 && ov.every((o) => o.number !== 3), "overlaps exclude the pull request itself");
ok(JSON.stringify(ov.find((o) => o.number === 1).files) === '["lib/a.js"]', "overlap lists only the shared files");
ok(findOverlaps(["docs/x.md"], prs).length === 0, "no shared file => no overlap");

// globs
ok(globMatch("app/guides/**", "app/guides/[slug]/page.js"), "** crosses folders");
ok(globMatch("lib/santa*.js", "lib/santaChat.js") && !globMatch("lib/santa*.js", "lib/sub/santaChat.js"), "* stays inside one folder");
ok(globMatch("vercel.json", "vercel.json") && !globMatch("vercel.json", "xvercel.json"), "exact paths are exact");
ok(!globMatch("lib/a.b", "lib/aXb"), "dots are literal");

// areas.json: valid, every pattern matches a tracked file, the guides directive is present
const areas = JSON.parse(readFileSync(path.join(ROOT, "docs/agents/areas.json"), "utf8")).areas;
ok(Array.isArray(areas) && areas.length >= 8, "areas.json lists the areas");
const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).split("\n").filter(Boolean);
for (const a of areas || []) {
  ok(a.name && a.owner && Array.isArray(a.paths) && a.paths.length, `area "${a.name}" has a name, an owner and paths`);
  for (const g of a.paths || []) ok(tracked.some((f) => globMatch(g, f)), `area "${a.name}": pattern ${g} matches no tracked file (stale row)`);
}
const guides = (areas || []).find((a) => /guides/i.test(a.name));
ok(guides && areaFor("app/guides/orlando/page.js", areas).some((a) => a === guides), "guide pages map to the guides area (owner directive 2026-11-27)");
ok(areaFor("scripts/agent-merge.mjs", areas).length >= 1, "the merge script itself has an owner");

// the CLI pins the merge to the tested head and squashes
const cli = readFileSync(path.join(ROOT, "scripts/agent-merge.mjs"), "utf8");
ok(/pulls\/\$\{prArg\}\/merge`,\s*\{\s*method:\s*"PUT",\s*fields:\s*\{\s*merge_method:\s*"squash",\s*sha:\s*s\.pr\.headSha\s*\}/.test(cli), "agent-merge squashes pinned to the tested head sha");
ok(/planMerge\(\{\s*\.\.\.again/.test(cli), "agent-merge re-reads the state right before merging");

if (fails.length) {
  console.error("test-agent-merge: FAIL");
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-agent-merge: OK — ${asserts} assertions (Dec 8 replay: green on a stale head updates, never merges; waits on running or missing guards; refuses red, drafts and red main except its fix; overlap finder; ${areas.length} areas, every pattern live)`);
