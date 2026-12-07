// PostHog gate for the outcome loop. The live flag key is exactly
// "outcome_loop" (project 507756, flag id 1194155, 10% by distinct_id).
// Off unless that flag is exactly true. A missing SDK, a flag that has not
// loaded, a non-boolean, or a thrown read all stay off, so every surface
// behaves as it does today.
//
// Preview and local hosts may force the flag with ?outcome_loop=1. The
// production host ignores that query. This does not read or change `one_move`.

export const OUTCOME_LOOP_FLAG = "outcome_loop";
export const REC_ID_RX = /^rec_[0-9a-f]{32}$/;

const REC_MEM_KEY = "wf_outcome_rec";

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

export function readOutcomeLoopEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, OUTCOME_LOOP_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(OUTCOME_LOOP_FLAG) === true;
  } catch (e) {
    return false;
  }
}

export function readOutcomeLoopVariant({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, OUTCOME_LOOP_FLAG)) return "preview";
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return null;
    return posthog.isFeatureEnabled(OUTCOME_LOOP_FLAG) === true ? "on" : null;
  } catch (e) {
    return null;
  }
}

export function outcomeLoopOn() {
  try {
    if (typeof window === "undefined") return false;
    return readOutcomeLoopEnabled({
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    });
  } catch (e) {
    return false;
  }
}

export function mintRecId() {
  try {
    const uuid = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "";
    const hex = String(uuid).replace(/-/g, "");
    if (/^[0-9a-f]{32}$/.test(hex)) return "rec_" + hex;
  } catch (e) {}
  let out = "";
  for (let i = 0; i < 32; i++) out += "0123456789abcdef"[Math.floor(Math.random() * 16)];
  return "rec_" + out;
}

// Same object when there is no rec, so a flag-off event payload is unchanged.
export function withRec(props, recId) {
  if (!REC_ID_RX.test(String(recId || ""))) return props || {};
  return Object.assign({}, props || {}, { rec_id: recId });
}

export function rememberOutcomeRec(surface, recId) {
  try {
    if (!REC_ID_RX.test(String(recId || ""))) return;
    if (typeof sessionStorage === "undefined") return;
    const raw = sessionStorage.getItem(REC_MEM_KEY);
    const all = raw ? JSON.parse(raw) : {};
    const next = all && typeof all === "object" ? all : {};
    next[String(surface || "santa")] = recId;
    sessionStorage.setItem(REC_MEM_KEY, JSON.stringify(next));
  } catch (e) {}
}

export function peekOutcomeRec(surface) {
  try {
    if (!outcomeLoopOn()) return "";
    if (typeof sessionStorage === "undefined") return "";
    const all = JSON.parse(sessionStorage.getItem(REC_MEM_KEY) || "{}");
    const id = all && all[String(surface || "")];
    return REC_ID_RX.test(String(id || "")) ? id : "";
  } catch (e) {
    return "";
  }
}
