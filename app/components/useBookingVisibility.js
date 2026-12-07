"use client";
import { useEffect, useState } from "react";
import { readBookingVisibilityEnabled } from "../../lib/bookingVisibility.js";

// Starts false so the first paint matches today's UI. Preview query and PostHog
// can turn it on after mount. A thrown or missing read stays off.
export function useBookingVisibility() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let stop = false;
    let unsub = null;
    const read = () => {
      if (stop) return;
      try {
        const next = readBookingVisibilityEnabled({
          posthog: window.posthog,
          search: window.location.search,
          hostname: window.location.hostname,
        });
        setOn((prev) => (prev === next ? prev : next));
      } catch (e) {}
    };
    read();
    try {
      if (window.posthog && typeof window.posthog.onFeatureFlags === "function") unsub = window.posthog.onFeatureFlags(read);
    } catch (e) {}
    return () => {
      stop = true;
      if (typeof unsub === "function") { try { unsub(); } catch (e) {} }
    };
  }, []);
  return on;
}
