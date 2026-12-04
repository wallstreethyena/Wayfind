// PostHog gate for One Move. Off unless the flag is exactly true.
// A missing SDK, a flag that has not loaded, a non-boolean, or a thrown read
// all stay off, so Surprise me is unchanged.
//
// Preview and local hosts may force the flag with ?one_move=1. The production
// host ignores that query. ?one_move_sample=1 (same hosts) shows a fixed
// preview pool so the screen can be reviewed without a live place search.

export const ONE_MOVE_FLAG = "one_move";

export function previewHostAllowsOverride(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  return host.endsWith(".vercel.app");
}

function queryOn(search, key) {
  try {
    const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return q.get(key) === "1";
  } catch (e) {
    return false;
  }
}

export function readOneMoveEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, "one_move")) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(ONE_MOVE_FLAG) === true;
  } catch (e) {
    return false;
  }
}

export function readOneMoveSample({ search, hostname } = {}) {
  try {
    return previewHostAllowsOverride(hostname) && queryOn(search, "one_move_sample");
  } catch (e) {
    return false;
  }
}
