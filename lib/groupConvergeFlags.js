// group_converge_v1. Off unless a preview or local host asks for it.
// Production (VERCEL_ENV=production, or www.gowayfind.com) never turns on,
// including when GROUP_CONVERGE_V1 is set. That env is a preview convenience
// only. The query ?group_converge_v1=1 is ignored on the production host.
// Nothing here is a secret, and nothing is read from NEXT_PUBLIC.

export const GROUP_CONVERGE_FLAG = "group_converge_v1";
export const GROUP_CONVERGE_HEADER = "x-wf-group-converge";

const PRODUCTION_HOSTS = new Set(["gowayfind.com", "www.gowayfind.com"]);

export function groupConvergeHostKind(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/:\d+$/, "").split(",")[0].trim();
  if (PRODUCTION_HOSTS.has(host)) return "production";
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app")) return "preview";
  return "other";
}

function queryOn(search) {
  try {
    const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return q.get(GROUP_CONVERGE_FLAG) === "1";
  } catch (e) {
    return false;
  }
}

// Client read. Production hosts stay off even if PostHog says true, so a
// production bundle cannot show a control the server will refuse.
export function readGroupConvergeEnabled({ posthog, search, hostname } = {}) {
  if (groupConvergeHostKind(hostname) !== "preview") return false;
  try {
    if (queryOn(search)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(GROUP_CONVERGE_FLAG) === true;
  } catch (e) {
    return false;
  }
}

function previewDeployment(env, host) {
  if (String(env.VERCEL_ENV || "") === "production") return false;
  if (groupConvergeHostKind(host) === "production") return false;
  const vercel = String(env.VERCEL_ENV || "");
  if (vercel === "preview" || vercel === "development") return true;
  return vercel === "" && groupConvergeHostKind(host) === "preview";
}

// Server gate for storing reactions and attaching the shared pick.
// meta.converge is the explicit request (query on the page, or the header
// on the API). GROUP_CONVERGE_V1=1 forces it on a preview deployment only.
export function groupConvergeActive(env = {}, meta = {}) {
  const host = meta.host || "";
  if (!previewDeployment(env, host)) return false;
  if (String(env.GROUP_CONVERGE_V1 || "") === "1" && (String(env.VERCEL_ENV || "") === "preview" || String(env.VERCEL_ENV || "") === "development")) return true;
  return meta.converge === true;
}

export function groupConvergePageEnabled(env = {}, { host = "", flag } = {}) {
  return groupConvergeActive(env, { host, converge: flag === "1" || flag === true });
}

export function convergeRequestMeta(req) {
  let host = "";
  let header = "";
  try {
    host = String(req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim();
    header = req.headers.get(GROUP_CONVERGE_HEADER) || "";
  } catch (e) {
    return { host: "", converge: false };
  }
  return { host, converge: header === "1" };
}
