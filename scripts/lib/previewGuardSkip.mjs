// scripts/lib/previewGuardSkip.mjs — should run-guards skip the suite on THIS build?
//
// THE PROBLEM (2026-12-09, agent coordination task). Vercel builds one deployment at a
// time for this team. A preview build spent ~6 min cloning and ~11 of its ~16 build
// minutes running the full guard suite (measured on dpl_ArjJ2F3QbPoRKJLNVXqYMQai9Pox,
// #3384's preview: 1356 guards, then next build). The same suite already runs, sharded,
// on GitHub for every pull request (.github/workflows/guards.yml), so a preview ran it a
// second time. With several agents pushing at once, ~10 previews queued ahead of each
// production build and live fixes waited an hour or more.
//
// THE RULE. Skip the suite only on a Vercel PREVIEW build. Everything else runs it:
//   - production builds (VERCEL_ENV=production) always run the full suite: it stays the
//     last gate before users;
//   - GitHub Actions never skips (the guards workflow is the merge gate; its final job
//     also fails when a shard reports fewer guards than the manifest);
//   - a shard run, a test manifest, or --verify-shards never skips;
//   - WAYFIND_PREVIEW_FULL_GUARDS=1 (a Vercel env var) turns the full suite back on for
//     previews, with no code change.
// Anything missing or unexpected runs the suite (fail closed). Locked by
// scripts/test-preview-guard-skip.mjs.

/**
 * @param {Record<string, string | undefined>} env  process.env
 * @param {string[]} argv  process.argv
 * @returns {{ skip: boolean, reason: string }}
 */
export function previewGuardSkip(env = {}, argv = []) {
  const e = env || {};
  const args = Array.isArray(argv) ? argv : [];
  if (String(e.GITHUB_ACTIONS || "").toLowerCase() === "true") return { skip: false, reason: "GitHub Actions always runs the suite" };
  if (args.includes("--verify-shards")) return { skip: false, reason: "--verify-shards always runs" };
  if (String(e.GUARD_SHARD || "") !== "") return { skip: false, reason: "a shard run always runs" };
  if (String(e.GUARD_MANIFEST || "") !== "") return { skip: false, reason: "a test manifest always runs" };
  if (String(e.WAYFIND_PREVIEW_FULL_GUARDS || "") === "1") return { skip: false, reason: "WAYFIND_PREVIEW_FULL_GUARDS=1 asks for the full suite" };
  if (e.VERCEL !== "1") return { skip: false, reason: "not a Vercel build" };
  if (e.VERCEL_ENV !== "preview") return { skip: false, reason: `Vercel ${e.VERCEL_ENV || "unknown"} build runs the full suite` };
  return {
    skip: true,
    reason: "Vercel preview build: the same suite runs on GitHub for this pull request (guards workflow) and again on the production build",
  };
}
