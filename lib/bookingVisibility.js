// PostHog gate for booking visibility. Off unless the flag is exactly true.
// A missing SDK, a flag that has not loaded, a non-boolean, or a thrown read
// all stay off, so navigation, cards, and chat stay as they are today.
//
// Preview and local hosts may force the flag with ?booking_visibility_v1=1.
// The production host ignores that query.

export const BOOKING_VISIBILITY_FLAG = "booking_visibility_v1";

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

export function readBookingVisibilityEnabled({ posthog, search, hostname } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, BOOKING_VISIBILITY_FLAG)) return true;
  } catch (e) {}
  try {
    if (!posthog || typeof posthog.isFeatureEnabled !== "function") return false;
    return posthog.isFeatureEnabled(BOOKING_VISIBILITY_FLAG) === true;
  } catch (e) {
    return false;
  }
}

/** The reserve sheet is a menu state, and only while this flag is on. */
export function bookTableSheetOpen(menuSheet, enabled) {
  return menuSheet === "book" && enabled === true;
}

export function bookingVisibilityOn() {
  try {
    if (typeof window === "undefined") return false;
    return readBookingVisibilityEnabled({
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    });
  } catch (e) {
    return false;
  }
}
