"use client";
// Measurement for "More near here tonight" (lib/eventTonightTracking.js).
// Renders a marker span and watches its parent section. Same consent and
// suppression checks as EventOfferExposure.
import { useEffect, useRef } from "react";
import { wfOptedOut } from "../../lib/deviceId.js";
import { safeLocalStorage } from "../../lib/safeStorage.js";
import { captureOrQueue, analyticsSuppressionReason } from "../../lib/browserAnalytics.js";
import { watchTonightRow } from "../../lib/eventTonightTracking.js";

export default function EventTonightTracker() {
  const marker = useRef(null);
  useEffect(() => watchTonightRow({
    section: marker.current ? marker.current.closest("[data-event-tonight]") : null,
    Observer: window.IntersectionObserver,
    doc: document,
    permitted() {
      if (window.__WF_ANALYTICS_SUPPRESSED || wfOptedOut() ||
          window.navigator.globalPrivacyControl || window.posthog?.has_opted_out_capturing?.()) return false;
      const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
      const storage = safeLocalStorage();
      const { userAgent, webdriver } = window.navigator;
      return !!key && !!storage && storage.getItem("wf_optout") !== "1" &&
        storage.getItem("__ph_opt_in_out_" + key) !== "0" &&
        !analyticsSuppressionReason({ storage, userAgent, webdriver });
    },
    capture: (event, props) => captureOrQueue(window, event, props),
  }), []);
  return <span ref={marker} hidden aria-hidden="true" />;
}
