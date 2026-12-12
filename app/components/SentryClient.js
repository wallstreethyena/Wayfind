"use client";
// Lazy client-side Sentry. The browser SDK is loaded with a DYNAMIC import
// INSIDE a post-hydration effect, so webpack emits it as its own async chunk
// and it never counts toward first-load JS — the 325KB bundle ceiling
// (scripts/check-bundle.mjs) stays enforced. Errors that happen BEFORE this
// chunk loads are captured by the tiny inline shim in app/layout.js (which
// pushes to window.__wfSentryQueue); once the SDK is live we replay that queue
// and hand future errors to Sentry's own global handlers.
//
// Deferral policy (TBT/TTI): NEVER load Sentry during initial page paint or
// early idle when no error has occurred. Boot IMMEDIATELY if an error is
// already buffered in __wfSentryQueue or fires live (error/unhandledrejection),
// so error capture stays 100% lossless; otherwise wait for first user
// interaction (yielding into requestIdleCallback so INP stays clean) or a
// quiet post-TTI fallback timer.
import { useEffect } from "react";

const INTERACTION_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"];
const QUIET_FALLBACK_MS = 15000;

function isInnerElementScroll(ev) {
  if (!ev || ev.type !== "scroll" || !ev.target) return false;
  const t = ev.target;
  if (t === window) return false;
  if (typeof document === "undefined") return true;
  if (t !== document && t !== document.documentElement && t !== document.body) return true;
  const se = document.scrollingElement || document.documentElement;
  return ((window.pageYOffset || 0) || (se ? se.scrollTop || 0 : 0) || (document.body ? document.body.scrollTop || 0 : 0)) <= 8;
}

export default function SentryClient() {
  useEffect(() => {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (!dsn || typeof window === "undefined") return;
    let cancelled = false;
    let started = false;
    let idleId = null;
    let timerId = null;

    const detach = () => {
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
        idleId = null;
      }
      if (timerId !== null && typeof clearTimeout === "function") {
        clearTimeout(timerId);
        timerId = null;
      }
      if (typeof window.removeEventListener === "function") {
        window.removeEventListener("error", onUrgent);
        window.removeEventListener("unhandledrejection", onUrgent);
        window.removeEventListener("wheel", onInteract, true);
        for (const ev of INTERACTION_EVENTS) {
          window.removeEventListener(ev, onInteract, true);
        }
      }
    };

    const boot = async () => {
      if (cancelled || started) return;
      started = true;
      detach();
      try {
        // Picking only init + captureException lets webpack tree-shake unused
        // Sentry integrations (Replay, Feedback, Tracing) out of the async chunk.
        const [Sentry, shared] = await Promise.all([
          import("@sentry/nextjs").then((m) => ({
            init: m.init,
            captureException: m.captureException,
          })),
          import("../../lib/sentryShared.js"),
        ]);
        if (cancelled) return;

        Sentry.init(
          shared.baseSentryOptions(dsn, {
            // errors-only: no tracing, no replay bundle.
            replaysSessionSampleRate: 0,
            replaysOnErrorSampleRate: 0,
            denyUrls: shared.DENY_URLS,
            environment: process.env.NEXT_PUBLIC_VERCEL_ENV || "production",
            release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
          })
        );

        // Replay the pre-load buffer, then let the shim stand down so the SDK's
        // own global handlers own everything from here (no double capture).
        try {
          const q = (window.__wfSentryQueue || []).slice();
          window.__wfSentryQueue = [];
          window.__wfSentryReady = 1;
          for (const item of q) {
            if (shared.shouldDropBrowserNoise(item, null, true)) continue;
            // WAYFIND-1Y: a parse error has no stack, so keep its source on the
            // event and drop the ones from extension / third party scripts.
            const ctx = shared.earlyErrorContext(item);
            if (ctx.denied) continue;
            const err =
              item && item.error instanceof Error
                ? item.error
                : item && item.reason instanceof Error
                ? item.reason
                : new Error(
                    (item && (item.message || (item.reason && String(item.reason)))) ||
                      "Early error (captured before Sentry loaded)"
                  );
            Sentry.captureException(err, { tags: ctx.tags, extra: ctx.extra });
          }
        } catch (e) {
          /* buffer replay is best-effort */
        }
      } catch (e) {
        /* SDK failed to load — the app is unaffected; errors just aren't sent */
      }
    };

    const scheduleIdleBoot = () => {
      if (cancelled || started) return;
      detach();
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(() => { void boot(); }, { timeout: 2000 });
      } else if (typeof setTimeout === "function") {
        timerId = setTimeout(() => { void boot(); }, 100);
      } else {
        void boot();
      }
    };

    const onUrgent = () => { void boot(); };
    const onInteract = (ev) => {
      // Ignore programmatic scroll events on inner containers (e.g. .wf-scrollarea
      // landOnResults on /?app=1) so Sentry stays deferred until real user input.
      if (isInnerElementScroll(ev)) {
        if (!cancelled && !started && typeof window.addEventListener === "function") {
          window.addEventListener("scroll", onInteract, { once: true, passive: true, capture: true });
        }
        return;
      }
      scheduleIdleBoot();
    };

    // Pre-hydration error already buffered -> boot immediately (zero loss).
    if (Array.isArray(window.__wfSentryQueue) && window.__wfSentryQueue.length > 0) {
      void boot();
      return () => { cancelled = true; };
    }

    if (typeof window.addEventListener === "function") {
      window.addEventListener("error", onUrgent);
      window.addEventListener("unhandledrejection", onUrgent);
      window.addEventListener("wheel", onInteract, { once: true, passive: true, capture: true });
      for (const ev of INTERACTION_EVENTS) {
        window.addEventListener(ev, onInteract, { once: true, passive: true, capture: true });
      }
    }
    if (typeof setTimeout === "function") {
      timerId = setTimeout(() => { scheduleIdleBoot(); }, QUIET_FALLBACK_MS);
    }

    return () => {
      cancelled = true;
      detach();
    };
  }, []);

  return null;
}
