// Tiny gate for the feedback card. This file stays on the homepage first load.
// The queue, the impression post, and the card itself load only after the
// flag is exactly true (lib/feedbackQueue.js, app/components/FeedbackCard.js).

import { previewHostAllowsOverride } from "./outcomeLoopFlags.js";

export const FEEDBACK_CARD_FLAG = "feedback_card_v1";

function queryOn(search, key) {
  try {
    const q = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return q.get(key) === "1";
  } catch (e) {
    return false;
  }
}

export function readFeedbackCardEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, FEEDBACK_CARD_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(FEEDBACK_CARD_FLAG) === true;
  } catch (e) {
    return false;
  }
}

export function feedbackCardOn(win) {
  try {
    const w = win || (typeof window !== "undefined" ? window : null);
    if (!w) return false;
    return readFeedbackCardEnabled({
      posthog: w.posthog,
      search: w.location && w.location.search,
      hostname: w.location && w.location.hostname,
    });
  } catch (e) {
    return false;
  }
}

// Flag off returns before the queue module is fetched.
export function whenFeedbackOn(run) {
  try {
    if (!feedbackCardOn()) return;
    import("./feedbackQueue.js").then((mod) => {
      try { if (mod && typeof run === "function") run(mod); } catch (e) {}
    }, () => {});
  } catch (e) {}
}
