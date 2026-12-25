// lib/commandCenter/sources/vercel.js — deployment context, two tiers:
//
//   1. RUNTIME (always on, zero credentials): the deployment Vercel is
//      currently serving describes itself via system env vars
//      (VERCEL_GIT_COMMIT_SHA / REF / MESSAGE, VERCEL_ENV, VERCEL_URL) plus
//      the build stamp injected at build time (next.config.js →
//      WF_CC_BUILD_TIME). This is REAL data about the running build.
//   2. API (optional): VERCEL_API_TOKEN unlocks the recent-deployments list
//      (build states, failed deploys). Without it, that sub-panel is labeled
//      Not connected with the exact step.

import { memTTL } from "../cache.js";
import { srcOk, srcMissing, srcError } from "../respond.js";

const NAME = "Vercel";
const NEXT_API = "Create a Vercel access token (vercel.com/account/settings/tokens) and add VERCEL_API_TOKEN to the environment to list recent deployments and build states.";

// 2026-12-23 (dashboard "Vercel API: vercel 403"): the request never named the
// team. VERCEL_TEAM_ID / VERCEL_PROJECT_ID were never set, and Vercel does not
// inject either at runtime, so the call went to the token owner's PERSONAL
// scope, which a team-scoped token is refused for (403 forbidden). The
// production project lives in the "Gabriel" team; these ids are not secrets
// (they appear in every deployment URL the dashboard shows) and an env var
// still overrides them. Errors now carry Vercel's own code + message so the
// next failure names its cause instead of a bare status.
export const WAYFIND_VERCEL_TEAM_ID = "team_ZlDue3QHJ96NBcLAfIRsibzw";
export const WAYFIND_VERCEL_PROJECT_ID = "prj_Mwt0CfPmiqW7gBedVlvznVpgW8sp";

export function vercelScope(env = process.env) {
  return {
    teamId: String(env.VERCEL_TEAM_ID || "").trim() || WAYFIND_VERCEL_TEAM_ID,
    projectId: String(env.VERCEL_PROJECT_ID || "").trim() || WAYFIND_VERCEL_PROJECT_ID,
  };
}

// "vercel 403 forbidden: Not authorized ..." — the API's JSON error body
// ({error:{code,message}}) when present, else the bare status. Never echoes
// the request (which carries the token).
export async function vercelErrorNote(r) {
  let code = "", message = "";
  try {
    const body = await r.json();
    code = String(body?.error?.code || "").slice(0, 40);
    message = String(body?.error?.message || "").replace(/\s+/g, " ").slice(0, 160);
  } catch (e) { /* non-JSON body */ }
  const tail = [code, message].filter(Boolean).join(": ");
  const hint = r.status === 403 && /invalid|expired|revoked|missing/i.test(code + " " + message)
    ? " (the token was refused: create a new one at vercel.com/account/settings/tokens scoped to the Gabriel team and replace VERCEL_API_TOKEN)"
    : "";
  return `vercel ${r.status}${tail ? " " + tail : ""}${hint}`;
}

export function runtimeDeployment(env = process.env) {
  const has = !!(env.VERCEL || env.VERCEL_ENV);
  const data = {
    on_vercel: has,
    env: env.VERCEL_ENV || (process.env.NODE_ENV === "production" ? "production?" : "development"),
    url: env.VERCEL_URL || null,
    commit_sha: env.VERCEL_GIT_COMMIT_SHA || null,
    commit_ref: env.VERCEL_GIT_COMMIT_REF || null,
    commit_message: (env.VERCEL_GIT_COMMIT_MESSAGE || "").split("\n")[0].slice(0, 140) || null,
    repo: env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG ? `${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}` : null,
    built_at: env.WF_CC_BUILD_TIME || null,
    node_env: process.env.NODE_ENV || null,
  };
  return {
    source: srcOk(NAME + " (runtime)", { confidence: has ? "measured" : "partial", note: has ? undefined : "not running on Vercel — local/dev values" }),
    data,
  };
}

export async function deploymentsList(opts = {}) {
  const env = opts.env || process.env;
  const token = String(env.VERCEL_API_TOKEN || "").trim();
  if (!token) return { source: srcMissing(NAME + " API", NEXT_API), data: null };
  const fetchImpl = opts.fetchImpl || fetch;
  const { projectId, teamId } = vercelScope(env);
  try {
    const data = await memTTL("vercel:deploys", 3 * 60 * 1000, async () => {
      const qs = new URLSearchParams({ limit: "10" });
      if (projectId) qs.set("projectId", projectId);
      if (teamId) qs.set("teamId", teamId);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 8000);
      try {
        const r = await fetchImpl(`https://api.vercel.com/v6/deployments?${qs}`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: ctrl.signal,
        });
        if (!r.ok) {
          const note = await vercelErrorNote(r);
          try { console.warn("[command-center] Vercel deployments API refused: " + note); } catch (e) {}
          throw new Error(note);
        }
        const d = await r.json();
        return (d.deployments || []).map((x) => ({
          state: x.state, target: x.target || "preview",
          created: x.created, ref: x.meta && x.meta.githubCommitRef,
          sha: x.meta && x.meta.githubCommitSha ? String(x.meta.githubCommitSha).slice(0, 7) : null,
          message: x.meta && x.meta.githubCommitMessage ? String(x.meta.githubCommitMessage).split("\n")[0].slice(0, 100) : null,
        }));
      } finally { clearTimeout(timer); }
    });
    return { source: srcOk(NAME + " API"), data };
  } catch (e) {
    return { source: srcError(NAME + " API", e && e.message), data: null };
  }
}
