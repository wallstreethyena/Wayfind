// Booking visibility: the "Book a table" nav entry, the Reserve handoff on
// recommendation rows, and the table quick reply in chat.
//
// Owner decision 2026-12-09: ON for every visitor. It used to be on only when
// PostHog answered exactly true, but every entry reads this once when it
// mounts, and PostHog boots later on idle (and never boots for the owner's own
// signed in session or for suppressed traffic), so the flag at 100% still
// showed nothing. Visibility of a product feature must not depend on the
// analytics SDK having loaded.
//
// Off switches, either one:
//   - NEXT_PUBLIC_BOOKING_VISIBILITY_OFF=1 (build time, everyone)
//   - the PostHog flag booking_visibility_v1 answering exactly false, wherever
//     PostHog has already loaded when the entry reads it
// Preview and local hosts may still force it on with ?booking_visibility_v1=1.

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

export function readBookingVisibilityEnabled({ posthog, search, hostname, env } = {}) {
  try {
    if (previewHostAllowsOverride(hostname) && queryOn(search, BOOKING_VISIBILITY_FLAG)) return true;
  } catch (e) {}
  try {
    const e = env || {};
    if (String(e.NEXT_PUBLIC_BOOKING_VISIBILITY_OFF || "") === "1") return false;
  } catch (e) {}
  try {
    if (posthog && typeof posthog.isFeatureEnabled === "function" && posthog.isFeatureEnabled(BOOKING_VISIBILITY_FLAG) === false) return false;
  } catch (e) {}
  return true;
}

export function bookingVisibilityOn() {
  try {
    if (typeof window === "undefined") return false;
    return readBookingVisibilityEnabled({
      env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: process.env.NEXT_PUBLIC_BOOKING_VISIBILITY_OFF },
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    });
  } catch (e) {
    return false;
  }
}
