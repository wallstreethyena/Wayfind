"use client";
// PostHog init (v5.50). Mounted in the root layout so it runs on EVERY
// route — the prior init lived only inside app/home.js's PageInner, which
// is rendered by app/page.js ("/") alone. 22 of 23 routes (every guide,
// city/culture page, /florida hub, /privacy, /terms, /about, and the
// /events, /map, /coupons bridge pages) never loaded PostHog at all, so
// they generated zero events regardless of CSP or key validity. That was
// the actual root cause; CSP already correctly allows PostHog (script-src,
// connect-src, worker-src all set) and needed no change.
//
// `defaults: "2026-05-30"` opts into PostHog's current dated default
// bundle. That default's capture_pageview is the string "history_change",
// which records the landing pageview and every later pathname. Init sets
// capture_pageview to false and captureLandingPageview sends the one
// landing through the SDK. A later in-site navigation is counted once by
// captureSpaPageview. The head script beacons only when the visitor leaves
// before that landing capture.
// `person_profiles: "identified_only"` is deliberate: Wayfind traffic is
// mostly anonymous, and we don't want to pay for a person profile per
// drive-by visitor — only identify() calls (real sign-ins) create one.
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
// The Supabase client (~53KB gz with auth-js) loads behind a dynamic import
// AFTER the page opens. A static import here put it in the root layout's
// first-load JS on every route (2026-11-28, homepage size gate).
import { getSupabase } from "../../lib/lazySupabase";
import { isGroupPlanPath } from "../../lib/groupPlanPrivacy.js";
import {
  EARLY_DISTINCT_KEY,
  EARLY_SESSION_KEY,
  INTERNAL_BROWSER_KEY,
  PRE_READY_QUEUE_MAX,
  analyticsSuppressionReason,
  captureLandingPageview,
  captureOrQueue,
  captureSpaPageview,
  clearPreReadyQueue,
  confirmGuideAudience,
  createPageVisitTracker,
  dispatchEarlyPageview,
  drainPreReadyQueue,
  isAnalyticsUuidV7,
  isOwnerUser,
  markInternalBrowser,
  measurementAudience,
  resolveGuideAudience,
  sanitizeAnalyticsProperties,
} from "../../lib/browserAnalytics";
import { readCrownCampaign } from "../../lib/crownCampaign.js";
import { attributionProps, captureLanding, installBridge, readState, sessionCampaignProps, visitorProps, writeLandingCookie } from "../../lib/campaignAttribution.js";
import { syncAdClickCookieFromWindow } from "../../lib/adClickCookie.js";
import { wfOptedOut } from "../../lib/deviceId.js";
import { isNative } from "../../lib/isNativeQuick";
import { safeLocalStorage, safeSessionStorage } from "../../lib/safeStorage.js";
import { captureSharedLinkVisit, installSharedConversionHook } from "../../lib/shareAttribution.js";

export default function PostHogProvider({ children }) {
  const pathname = usePathname();
  const startAuth = useRef(null);
  const fpVisit = useRef(null);

  useEffect(() => {
    if (!startAuth.current) return;
    // SHARE ATTRIBUTION v2 (2026-11-13, lib/shareAttribution.js). First, so
    // wf_st leaves the address bar before landing capture or any app effect
    // reads the URL, and so refresh/back cannot recount the visit. Fail-open.
    try { installSharedConversionHook(window); captureSharedLinkVisit(window); } catch (e) {}
    // CAMPAIGN LANDING CAPTURE (2026-10-29). Synchronous, on the first client
    // effect, BEFORE the 4 s idle PostHog boot and before any client navigation
    // can rewrite the URL. Stores first touch (90 d, localStorage) + session
    // attribution + the wf_test / wf_meta_test markers; installs the bridge that
    // lib/commerce.js uses to enrich and mirror commerce_cta_clicked. Not in the
    // native shell (same rule as lib/attribution.js).
    try {
      if (!isNative()) {
        const landed = captureLanding({ search: window.location.search, pathname: window.location.pathname, referrer: document.referrer, local: safeLocalStorage(), session: safeSessionStorage() });
        writeLandingCookie(document, landed, window.location.protocol === "https:");
        syncAdClickCookieFromWindow(window);
        installBridge(window, { relayEnabled: process.env.NEXT_PUBLIC_META_CAPI_RELAY === "1" });
      }
    } catch (e) {}
    startAuth.current();
    // Sitewide fallback RUM Core Web Vitals (LCP, INP, CLS, TTFB, FCP) tagged
    // with device class (mobile vs desktop) and target thresholds. Child routes
    // that already start vitals (app/home.js or <FieldVitals />) set
    // window._wfVitals before this parent effect runs, so nothing reports twice.
    if (!isGroupPlanPath(window.location.pathname) && !window._wfVitals) {
      import("../../lib/fieldVitals.js")
        .then(({ startFieldVitals }) => {
          try { startFieldVitals(window, { release: process.env.NEXT_PUBLIC_WF_BUILD || null }); } catch (e) {}
        })
        .catch(() => {});
    }
  }, []);

  useLayoutEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (typeof window === "undefined" || window._phInit) return;
    if (isGroupPlanPath(window.location.pathname)) { window.__wfTakeChunkIncident?.(); window.__WF_ANALYTICS_SUPPRESSED="private_group_plan"; clearPreReadyQueue(window); return; }
    window._phInit = "starting";
    let cancelled = false;
    // A leave before the idle SDK boot still needs a landing pageview when the
    // head beacon did not succeed (no sendBeacon, or it returned false).
    const onEarlyLeave = () => {
      // A BFCache restore starts a new visit. A later auth check must never
      // release an action from a document that departed before authorization.
      if (window.__WF_HOLD_GUIDE_AUTH) window.__WF_HOLD_GUIDE_AUTH = { allowed: false };
      try { dispatchEarlyPageview(window, key); } catch (e) {}
    };
    window.addEventListener("pagehide", onEarlyLeave);
    let tracker = null;
    let idleHandle = null;
    let timerHandle = null;
    let authSubscription = null;
    let bootUser = null;
    let phClient = null;
    const pendingEvents = [];
    let checkedSession = false;
    const onArticleRoute = (path = window.location.pathname) => /^\/(?:guides|florida-events)\/[^/]+\/?$/.test(path);
    const guidePolicyAllows = () => {
      if (window.__WF_ANALYTICS_SUPPRESSED || isGroupPlanPath(window.location.pathname)) return false;
      if (checkedSession && window.__WF_AUTH_CLASSIFIED !== true) return false;
      try {
        if (wfOptedOut() || window.navigator.globalPrivacyControl || window.posthog?.has_opted_out_capturing?.()) return false;
        // Access to either policy store can throw even when its getter succeeds.
        if (safeLocalStorage().getItem(INTERNAL_BROWSER_KEY) === "1") return false;
        safeSessionStorage().getItem("wf_test_v1");
        return true;
      } catch { return false; }
    };

    window.__WF_GUIDE_ACTION_ALLOWED = (path = window.location.pathname) => !onArticleRoute(path) || guidePolicyAllows();

    const suppress = (reason) => {
      window.__wfTakeChunkIncident?.();
      window.__WF_ANALYTICS_SUPPRESSED = reason;
      fpVisit.current?.cancelFirstPartyVisit();
      try { if (window.posthog) window.posthog.opt_out_capturing(); } catch (e) {}
      phClient = null;
      pendingEvents.length = 0;
      // Events app code queued before init (lib/browserAnalytics captureOrQueue)
      // die with the session: a suppressed session emits nothing, ever.
      clearPreReadyQueue(window);
      if (tracker) tracker.stop({ emitExit: false });
      tracker = null;
      try { delete window.posthog; } catch (e) { window.posthog = undefined; }
    };
    const noteAuthUser = (user) => {
      window.__WF_AUTH_CLASSIFIED = true;
      if (!isOwnerUser(user)) return false;
      markInternalBrowser(safeLocalStorage());
      suppress("internal");
      return true;
    };
    // home.js calls this before its auth_event capture. That closes the one
    // callback-order gap when the owner signs in after PostHog has initialized.
    window.__WF_NOTE_AUTH_USER = noteAuthUser;

    const reason = (user) => analyticsSuppressionReason({
      storage: safeLocalStorage(),
      user,
      userAgent: window.navigator && window.navigator.userAgent,
      webdriver: !!(window.navigator && window.navigator.webdriver),
    });

    // A pressed or focused article link can supply the already loaded SDK.
    // Unused links and other routes retain the regular idle start.
    const init = (ph) => {
      try {
        if (cancelled || phClient || window.__WF_ANALYTICS_SUPPRESSED || isGroupPlanPath(window.location.pathname)) return;
        const blocked = reason(bootUser);
        if (blocked) { suppress(blocked); return; }
        let bootstrap = null;
        try {
          const ss = safeSessionStorage();
          const distinct = ss && ss.getItem(EARLY_DISTINCT_KEY);
          const sessionId = ss && ss.getItem(EARLY_SESSION_KEY);
          const next = {};
          if (typeof distinct === "string" && distinct && distinct.length <= 200 && distinct.indexOf("@") < 0) next.distinctID = distinct;
          if (isAnalyticsUuidV7(sessionId)) next.sessionID = sessionId;
          if (Object.keys(next).length) bootstrap = next;
        } catch (e) {}
        ph.init(key, {
          api_host: "https://us.i.posthog.com",
          defaults: "2026-05-30",
          // false, not "history_change". That string is truthy, so the SDK
          // would capture the landing again on top of the head beacon.
          capture_pageview: false,
          ...(bootstrap ? { bootstrap } : {}),
          person_profiles: "identified_only",
          // Preserve the existing automatic signals, but prevent their DOM
          // payload from carrying text, input content, attributes or raw URLs.
          mask_all_text: true,
          mask_all_element_attributes: true,
          disable_capture_url_hashes: true,
          sanitize_properties: sanitizeAnalyticsProperties,
        });
        ph.register({ $internal_or_test_user: false });
        try {
          const st = readState({ local: safeLocalStorage(), session: safeSessionStorage() });
          const ft = attributionProps(st, "ft");
          const sess = attributionProps(st, "sess");
          if (Object.keys(ft).length) ph.register(ft);
          if (Object.keys(sess).length && typeof ph.register_for_session === "function") ph.register_for_session(sess);
          // First visit or a return (a device count, no identity): lets every event split new from returning visitors.
          const visit = visitorProps(safeLocalStorage());
          if (Object.keys(visit).length && typeof ph.register_for_session === "function") ph.register_for_session(visit);
          // The landing's own utm_* and click ids, so the session keeps its
          // source even when the page rewrote the address before this boot.
          const landing = sessionCampaignProps(st);
          if (Object.keys(landing).length && typeof ph.register_for_session === "function") ph.register_for_session(landing);
        } catch (e) {}
        try {
          const crown = readCrownCampaign(safeSessionStorage());
          if (crown && typeof ph.register_for_session === "function") ph.register_for_session(crown);
        } catch (e) {}
        phClient = ph;
        window.posthog = ph;
        window._phInit = "ready";
        const incident = window.__wfTakeChunkIncident?.();
        if (incident) captureOrQueue(window, "chunk_recovery", incident);
        while (pendingEvents.length) {
          const [event, held, timestamp] = pendingEvents.shift();
          const properties = resolveGuideAudience(window, held);
          if (properties) ph.capture(event, properties, { timestamp });
        }
        // One SDK landing pageview, then anything queued during boot. A
        // navigation queued first is a later pathname; it must not take the
        // place of the document that loaded. The flag is set inside
        // captureLandingPageview, so the pagehide beacon does not send too.
        try { captureLandingPageview(window); } catch (e) {}
        drainPreReadyQueue(window, ph);
      } catch (e) {}
    };
    const boot = () => import("posthog-js").then(({ default: ph }) => init(ph)).catch(() => {});

    const startTracker = () => {
      if (tracker) {
        tracker.navigate(window.location.pathname);
        return;
      }
      tracker = createPageVisitTracker({
        win: window,
        doc: document,
        capture: (event, properties) => {
          if (window.__WF_ANALYTICS_SUPPRESSED) return;
          if (phClient) {
            const resolved = resolveGuideAudience(window, properties);
            if (resolved) phClient.capture(event, resolved);
          } else if (pendingEvents.length < PRE_READY_QUEUE_MAX) pendingEvents.push([event, properties, new Date()]);
        },
      });
      window.__WF_PAGE_TRACKER = tracker;
    };
    // A guide interaction can precede getSession(). Start the actual native
    // lifetime at that tap. Keep its events and audience decision in memory.
    window.__WF_START_GUIDE_VISIT = () => {
      if (!key || !onArticleRoute() || reason(bootUser) || !window.__WF_GUIDE_ACTION_ALLOWED()) return;
      if (!checkedSession) window.__WF_HOLD_GUIDE_AUTH ||= { allowed: false };
      startTracker();
    };

    const schedule = (user, authResolved = true) => {
      if (cancelled) return;
      window.__WF_AUTH_CLASSIFIED = authResolved;
      const blocked = reason(user);
      if (blocked) { suppress(blocked); return; }
      if (window.__WF_ANALYTICS_SUPPRESSED || isGroupPlanPath(window.location.pathname)) return;
      if (!key) { window.__wfTakeChunkIncident?.(); return; }
      checkedSession = true;
      if (window.__WF_HOLD_GUIDE_AUTH) {
        // Public SPA navigation retains the original occurrence and identity.
        // Only the active visit can acquire the newly verified audience.
        if (authResolved && guidePolicyAllows() && measurementAudience(window).internal_traffic !== null) {
          window.__WF_HOLD_GUIDE_AUTH.allowed = true;
          if (onArticleRoute()) confirmGuideAudience(window);
        }
        delete window.__WF_HOLD_GUIDE_AUTH;
      }
      bootUser = user;
      startTracker();
      window.__WF_BOOT_ARTICLE_ANALYTICS = (ph) => {
        if (!phClient && window.__WF_AUTH_CLASSIFIED === true && onArticleRoute() && window.__WF_GUIDE_ACTION_ALLOWED()) init(ph);
      };
      if (typeof window.requestIdleCallback === "function") idleHandle = window.requestIdleCallback(boot, { timeout: 4000 });
      else timerHandle = setTimeout(boot, 1500);
    };

    const hasStoredSupabaseAuth = () => {
      try {
        const search = window.location && window.location.search ? window.location.search : "";
        const hash = window.location && window.location.hash ? window.location.hash : "";
        if (/[?&#](?:access_token|refresh_token|code|token_hash|provider_token|error_description)=|[?&#]type=recovery(?:&|$)/i.test(search + hash)) return true;
        const ss = safeSessionStorage();
        if (ss && typeof ss.getItem === "function" && (ss.getItem("wf_auth_attempt") || ss.getItem("wf_auth_return"))) return true;
        const ls = safeLocalStorage();
        if (!ls || typeof ls.length !== "number" || typeof ls.key !== "function") return false;
        for (let i = 0; i < ls.length; i += 1) {
          const k = ls.key(i);
          if (k && /^sb-[a-z0-9_-]+-auth-token/i.test(k) && ls.getItem(k)) return true;
        }
      } catch (e) {}
      return false;
    };

    // Install only the in-memory interaction hooks before hydration replays a
    // tap. Attribution, storage writes and auth still start after paint.
    startAuth.current = () => {
      // Anonymous visitors on non-article routes with no Supabase auth token in
      // storage have no session to check; skip downloading the ~59 KiB gz
      // @supabase/supabase-js bundle on cold page loads. Signed-in sessions and
      // article routes keep the full getSupabase() verification path, and later
      // sign-ins call window.__WF_NOTE_AUTH_USER directly.
      if (!onArticleRoute() && !hasStoredSupabaseAuth()) {
        schedule(null, true);
        return;
      }
      getSupabase().then((supabase) => {
        if (cancelled) return;
        if (!supabase) { schedule(null, false); return; }
        try {
          const result = supabase.auth.onAuthStateChange((_event, session) => noteAuthUser(session && session.user));
          authSubscription = result && result.data && result.data.subscription;
        } catch (e) {}
        supabase.auth.getSession().then(({ data, error }) => schedule(data && data.session && data.session.user, !error)).catch(() => schedule(null, false));
      }, () => schedule(null, false));
    };

    return () => {
      cancelled = true;
      startAuth.current = null;
      try { window.removeEventListener("pagehide", onEarlyLeave); } catch (e) {}
      if (idleHandle != null && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleHandle);
      if (timerHandle != null) clearTimeout(timerHandle);
      fpVisit.current?.cancelFirstPartyVisit();
      if (tracker) tracker.stop();
      try { if (authSubscription) authSubscription.unsubscribe(); } catch (e) {}
      try {
        delete window.__WF_NOTE_AUTH_USER;
        delete window.__WF_PAGE_TRACKER;
        delete window.__WF_START_GUIDE_VISIT;
        delete window.__WF_HOLD_GUIDE_AUTH;
        delete window.__WF_GUIDE_ACTION_ALLOWED;
        delete window.__WF_BOOT_ARTICLE_ANALYTICS;
      } catch (e) {}
      if (window._phInit === "starting") delete window._phInit;
    };
  }, []);

  const landingPageview = useRef(false);
  useEffect(() => {
    if (isGroupPlanPath(pathname)) {
      try { window.__wfTakeChunkIncident?.(); window.__WF_ANALYTICS_SUPPRESSED="private_group_plan";window.posthog?.opt_out_capturing();window.__WF_PAGE_TRACKER?.stop({emitExit:false});clearPreReadyQueue(window); } catch (e) {}
      return;
    }
    try { if (window.__WF_PAGE_TRACKER) window.__WF_PAGE_TRACKER.navigate(pathname); } catch (e) {}
    // The document that just loaded is the head beacon (or the one capture
    // in boot). Only a later pathname is another pageview.
    const t = setTimeout(() => {
      if (window.__WF_ANALYTICS_SUPPRESSED) return;
      import("../../lib/firstPartyVisitClient.js").then((m) => { fpVisit.current = m; m.scheduleFirstPartyVisit(pathname); }).catch(() => {});
    }, 2500);
    if (!landingPageview.current) { landingPageview.current = true; return () => clearTimeout(t); }
    try { captureSpaPageview(window); } catch (e) {}
    return () => clearTimeout(t);
  }, [pathname]);

  return children;
}
