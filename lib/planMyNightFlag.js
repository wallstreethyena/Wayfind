// Flag for Plan my night. Off unless one of these is true:
//   PLAN_MY_NIGHT_V1 === "1"   (set this on Vercel Preview, not Production)
//   preview or local host AND ?plan_my_night_v1=1
//   preview or local host AND PostHog plan_my_night_v1 is exactly true
// www.gowayfind.com ignores the query and the PostHog read. A missing SDK,
// a flag that has not loaded, a non boolean, or a thrown read stays off.
// "true", "yes", and an empty string are off. Only the exact string "1" counts.

export const PLAN_MY_NIGHT_FLAG = "plan_my_night_v1";
export const PLAN_MY_NIGHT_ENV = "PLAN_MY_NIGHT_V1";

export const PLAN_NIGHT_COPY = Object.freeze({
  title: "Plan my night",
  lede: "Dinner, then a show, then a late spot.",
  cityLabel: "City or area",
  timeLabel: "Start time",
  hint: "7:00 PM is a good start for tonight.",
  submit: "Find a route",
  empty: "No route fits this evening. Try another city or a later start.",
  unavailable: "Places are not available right now. Try again in a little while.",
  unknownCity: "We do not cover that city yet.",
  badTime: "Choose a start time from 4:00 PM onward.",
  badDate: "Choose a night from today onward.",
  dinner: "Dinner",
  show: "Show",
  late: "Late night",
  swap: "Swap",
  swapEmpty: "No other stop fits this evening.",
  details: "Details",
  directions: "Directions",
  loading: "Building your night",
  gap: "min to the next stop",
});

export function previewHostAllowsOverride(hostname) {
  const host = String(hostname || "").toLowerCase().split(":")[0];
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

export function planMyNightEnabled({ env, search, hostname, posthog } = {}) {
  try {
    if (env && env[PLAN_MY_NIGHT_ENV] === "1") return true;
  } catch (e) {}
  let preview = false;
  try { preview = previewHostAllowsOverride(hostname); } catch (e) { preview = false; }
  if (!preview) return false;
  try {
    if (queryOn(search, PLAN_MY_NIGHT_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(PLAN_MY_NIGHT_FLAG) === true;
  } catch (e) {
    return false;
  }
}
