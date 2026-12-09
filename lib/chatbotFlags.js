// PostHog gate for the year-round Wayfind chatbot. The live flag key is
// exactly "chatbot_year_round_v1". Off unless that flag is exactly true.
// A missing SDK, a flag that has not loaded, a non-boolean, or a thrown read
// all stay off, so the seasonal dock is unchanged.
//
// Preview and local hosts may force the flag with ?chatbot_year_round_v1=1.
// The production host ignores that query.

export const CHATBOT_YEAR_ROUND_FLAG = "chatbot_year_round_v1";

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

export function readChatbotYearRoundEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, CHATBOT_YEAR_ROUND_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(CHATBOT_YEAR_ROUND_FLAG) === true;
  } catch (e) {
    return false;
  }
}

export function chatbotYearRoundOn() {
  try {
    if (typeof window === "undefined") return false;
    return readChatbotYearRoundEnabled({
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    });
  } catch (e) {
    return false;
  }
}
