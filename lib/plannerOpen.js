// lib/plannerOpen.js: the event that opens the chat window, with nothing else attached. The app home and the top row load
// this on every visit, so it must not pull in the trip stores that lib/plannerCompanionBridge.js needs.
export const PLANNER_OPEN_EVENT = "wf:planner-open";
// The tab's stored conversation (read and written by lib/plannerArrival.js).
export const PLANNER_THREAD_KEY = "wf_planner_thread_v1";

export function openWayfindPlanner(detail = {}) {
  if (typeof window === "undefined") return false;
  try {
    window.__wfPendingPlannerOpen = detail;
    window.dispatchEvent(new CustomEvent(PLANNER_OPEN_EVENT, { detail }));
    return true;
  } catch {
    return false;
  }
}
