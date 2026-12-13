"use client";
// app/components/GoogleTags.js — loads gtag.js once for BOTH Google Ads and GA4.
//
// Replaces the inline snippet that lived in app/layout.js. That snippet loaded
// the Ads tag and called gtag('config', 'AW-18342267447') — correct as far as it
// went, but nothing ever called gtag('event', ...), so the account could only
// ever report page loads. See lib/analytics.js for the bridge that fixes that.
//
// Three jobs, in order:
//   1. Load gtag.js and configure Ads (+ GA4 when a measurement ID is present).
//   2. Capture landing attribution (gclid / gbraid / wbraid / utm_*) first-party,
//      BEFORE the visitor navigates and the params are lost.
//   3. Send a GA4 page_view on App Router client navigations, which gtag's own
//      config only does for the first, hard-loaded page.
//
// `send_page_view: false` on the Ads config is deliberate: the Ads account
// currently counts an Orlando landing-page LOAD as a primary conversion, which
// is the thing this whole change exists to stop being the only signal. Page
// views belong in GA4, not in the Ads conversion column.
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ga4Id, adsId, trackPageView } from "../../lib/analytics";
import { captureAttribution } from "../../lib/attribution";
import { syncAdClickCookieFromWindow } from "../../lib/adClickCookie";
import { isNative } from "../../lib/isNativeQuick";
import { isGroupPlanPath } from "../../lib/groupPlanPrivacy.js";
import { analyticsSuppressionReason } from "../../lib/browserAnalytics";

const INTERACTION_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"];
const PAID_CLICK_RE = /[?&](?:gclid|gbraid|wbraid|fbclid)=|[?&]utm_medium=(?:cpc|ppc|paid)(?:&|$)/i;
const POST_LOAD_FALLBACK_MS = 8500;

function isAnalyticsSuppressed() {
  if (typeof window === "undefined") return false;
  try {
    if (window.__WF_ANALYTICS_SUPPRESSED) return true;
    let storage = null;
    try { storage = window.localStorage; } catch (e) {}
    const nav = typeof navigator !== "undefined" ? navigator : window.navigator;
    return !!analyticsSuppressionReason({
      storage,
      userAgent: nav && nav.userAgent,
      webdriver: !!(nav && nav.webdriver),
    });
  } catch (e) {
    return false;
  }
}

function isInnerElementScroll(ev) {
  if (!ev || ev.type !== "scroll" || !ev.target) return false;
  const t = ev.target;
  if (t === window) return false;
  if (typeof document === "undefined") return true;
  if (t !== document && t !== document.documentElement && t !== document.body) return true;
  const se = document.scrollingElement || document.documentElement;
  return ((window.pageYOffset || 0) || (se ? se.scrollTop || 0 : 0) || (document.body ? document.body.scrollTop || 0 : 0)) <= 8;
}

export default function GoogleTags() {
  const pathname = usePathname();
  // React Strict Mode double-invokes effects in development. Without this the
  // first page would report two page_views and any conversion fired on mount
  // would double. (lib/analytics also dedupes, belt and braces.)
  const firstRun = useRef(true);
  const [loadRemote, setLoadRemote] = useState(false);
  const ads = adsId();
  const ga4 = ga4Id();
  // Synchronous check (returns false during SSR; on the client, next/script
  // with strategy="afterInteractive"/"lazyOnload" also returns null during SSR
  // and hydration, so suppressing on render 1 causes zero hydration mismatch
  // and prevents <Script>'s child effect from firing before suppression runs).
  const suppressed = isAnalyticsSuppressed();

  // Capture attribution as early as a client effect can run.
  useEffect(() => {
    try {
      captureAttribution(typeof window !== "undefined" ? window.location.search : "");
      if (!isNative() && typeof window !== "undefined") syncAdClickCookieFromWindow(window);
    } catch (e) {}
  }, []);

  // Defer injecting the heavy remote gtag/js script past initial paint/TTI while
  // keeping the inline dataLayer queue stub immediate and lossless. Load at once
  // for paid-ad clicks (gclid/gbraid/wbraid/fbclid/cpc), on first user interaction,
  // or after a quiet post-load fallback timer.
  useEffect(() => {
    if (loadRemote || isNative() || isGroupPlanPath(pathname) || (!ads && !ga4) || typeof window === "undefined") return;
    if (isAnalyticsSuppressed()) return;
    if (PAID_CLICK_RE.test(window.location && window.location.search ? window.location.search : "")) {
      setLoadRemote(true);
      return;
    }
    let fired = false;
    let timerId = null;
    const cleanup = () => {
      if (timerId !== null) { clearTimeout(timerId); timerId = null; }
      window.removeEventListener("load", armTimer);
      window.removeEventListener("wheel", trigger, true);
      for (const ev of INTERACTION_EVENTS) window.removeEventListener(ev, trigger, true);
    };
    const trigger = (ev) => {
      if (fired) return;
      if (isInnerElementScroll(ev)) {
        window.addEventListener("scroll", trigger, { once: true, passive: true, capture: true });
        return;
      }
      if (isAnalyticsSuppressed()) {
        fired = true;
        cleanup();
        return;
      }
      fired = true;
      cleanup();
      setLoadRemote(true);
    };
    const armTimer = () => {
      if (fired || timerId !== null) return;
      timerId = setTimeout(trigger, POST_LOAD_FALLBACK_MS);
    };
    window.addEventListener("wheel", trigger, { once: true, passive: true, capture: true });
    for (const ev of INTERACTION_EVENTS) {
      window.addEventListener(ev, trigger, { once: true, passive: true, capture: true });
    }
    if (typeof document !== "undefined" && document.readyState === "complete") {
      armTimer();
    } else {
      window.addEventListener("load", armTimer, { once: true });
    }
    return cleanup;
  }, [loadRemote, pathname, ads, ga4]);

  // GA4 page_view on client-side route changes only — the initial page_view
  // comes from gtag's own config call, so firing here too would double it.
  useEffect(() => {
    if (isGroupPlanPath(pathname)) return;
    if (firstRun.current) { firstRun.current = false; return; }
    if (isAnalyticsSuppressed()) return;
    setLoadRemote(true);
    try { trackPageView(pathname); } catch (e) {}
  }, [pathname]);

  // NATIVE SHELL: no gtag.js at all (2026-08-05, App Store readiness ticket 4).
  //
  // Google Ads conversion tags inside the app are third-party advertising
  // measurement — "used to track you" in Apple's privacy questionnaire — and
  // this build ships no App Tracking Transparency prompt and no
  // NSUserTrackingUsageDescription. Declaring tracking without ATT is a 5.1.2
  // rejection; shipping the tags while declaring no tracking misrepresents the
  // privacy label, which is worse because it surfaces later.
  //
  // AFTER the hooks above, never before — hooks must not be conditional.
  //
  // Nothing of value is lost: these tags exist to attribute WEB campaign
  // traffic, and there is no gclid inside the app. PostHog and Sentry stay:
  // first-party product analytics and crash reporting are not "tracking" under
  // Apple's definition while nothing is shared with data brokers or joined to
  // third-party ad data.
  if (isNative()) return null;
  if (isGroupPlanPath(pathname)) return null;
  if (!ads && !ga4) return null; // nothing configured — render nothing at all
  if (suppressed) return null;

  const configLines = [
    ads ? `gtag('config', '${ads}', { send_page_view: false });` : "",
    ga4 ? `gtag('config', '${ga4}');` : "",
  ].filter(Boolean).join("\n");

  return (
    <>
      {loadRemote ? (
        <Script
          id="google-gtag-src"
          strategy="lazyOnload"
          src={`https://www.googletagmanager.com/gtag/js?id=${ads || ga4}`}
        />
      ) : null}
      <Script id="google-gtag-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = window.gtag || gtag;
          gtag('js', new Date());
          ${configLines}
        `}
      </Script>
    </>
  );
}
