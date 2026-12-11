// Client-side deferred first-party visit beacon for /api/metrics/visit.
// Loaded lazily via dynamic import() from PostHogProvider AFTER the initial
// paint + 2.5s post-idle delay so it adds zero bytes to root-layout first-load
// JS and never competes with LCP or TBT.
import { isGroupPlanPath } from "./groupPlanPrivacy.js";
import {
  INTERNAL_BROWSER_KEY,
  analyticsSuppressionReason,
  safePagePath,
  safeReferrerDomain,
} from "./browserAnalytics";
import { deviceId, wfOptedOut } from "./deviceId.js";
import { safeLocalStorage } from "./safeStorage.js";

const PRIVATE_PATH_RX = /^\/(?:group-plans|bell-estates|command-center|api)(?:\/|$)/i;

const fpSentPaths = new Set();
let fpIdleHandle = null;
let fpPagehideBound = false;

export function sendFirstPartyVisit(rawPath, { allowSendBeacon = true } = {}) {
  try {
    if (typeof window === "undefined" || window.__WF_ANALYTICS_SUPPRESSED) return false;
    if (window.__WF_AUTH_CLASSIFIED !== true) return false;
    const raw = String(rawPath || window.location.pathname || "/");
    if (isGroupPlanPath(raw) || PRIVATE_PATH_RX.test(raw)) return false;
    const ls = safeLocalStorage();
    const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (wfOptedOut() || window.navigator?.globalPrivacyControl || window.posthog?.has_opted_out_capturing?.()) return false;
    if (ls?.getItem(INTERNAL_BROWSER_KEY) === "1" || (phKey && ls?.getItem("__ph_opt_in_out_" + phKey) === "0")) return false;
    if (analyticsSuppressionReason({ storage: ls, userAgent: window.navigator?.userAgent, webdriver: !!window.navigator?.webdriver })) return false;
    const path = safePagePath(raw);
    if (!path || path.includes("/:private") || fpSentPaths.has(path)) return false;
    const did = deviceId();
    if (!did) return false;
    fpSentPaths.add(path);
    const body = JSON.stringify({
      path,
      device_id: did,
      ref_domain: safeReferrerDomain(document.referrer),
      vw: window.innerWidth,
      vh: window.innerHeight,
    });
    if (allowSendBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const payload = typeof Blob === "function" ? new Blob([body], { type: "application/json" }) : body;
      if (navigator.sendBeacon("/api/metrics/visit", payload)) return true;
    }
    fetch("/api/metrics/visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
    return true;
  } catch (e) {
    return false;
  }
}

export function cancelFirstPartyVisit() {
  try {
    if (fpIdleHandle != null && typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(fpIdleHandle);
    }
    fpIdleHandle = null;
  } catch (e) {}
}

export function scheduleFirstPartyVisit(rawPath) {
  try {
    if (typeof window === "undefined" || window.__WF_ANALYTICS_SUPPRESSED) return;
    if (!fpPagehideBound) {
      fpPagehideBound = true;
      window.addEventListener("pagehide", () => {
        sendFirstPartyVisit(window.location.pathname, { allowSendBeacon: false });
      });
    }
    cancelFirstPartyVisit();
    if (typeof window.requestIdleCallback === "function") {
      fpIdleHandle = window.requestIdleCallback(() => {
        fpIdleHandle = null;
        sendFirstPartyVisit(rawPath);
      }, { timeout: 2000 });
    } else {
      sendFirstPartyVisit(rawPath);
    }
  } catch (e) {}
}

export function resetFirstPartyVisitState() {
  cancelFirstPartyVisit();
  fpSentPaths.clear();
}
