"use client";

import { useEffect } from "react";
import { wfOptedOut } from "../../lib/deviceId.js";
import { safeLocalStorage } from "../../lib/safeStorage.js";
import { captureOrQueue, analyticsSuppressionReason } from "../../lib/browserAnalytics.js";
import { watchEventOffers } from "../../lib/eventOfferExposure.js";

export default function EventOfferExposure({ admission }) {
  useEffect(() => watchEventOffers({
    doc: document,
    Observer: window.IntersectionObserver,
    admission,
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
  }), [admission]);
  return null;
}
