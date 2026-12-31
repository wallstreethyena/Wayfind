"use client";

// app/components/WayfindPlannerLoader.js — Lazy on-demand loader & calm
// proactive trigger boundary for Wayfind Planner.
//
// Keeps the full planner modal (`WayfindPlannerSheet` + `plannerActions` +
// `plannerGeo` + `plannerParse`) completely out of first-paint and idle JS
// until the user explicitly opens the planner or taps a proactive offer.

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { safeSessionStorage } from "../../lib/safeStorage.js";
import { styleHtml } from "../../lib/styleHtml.js";
import {
  PLANNER_OPEN_EVENT,
  PLANNER_THREAD_KEY,
  openWayfindPlanner,
  readStoredTripsSnapshot,
} from "../../lib/plannerCompanionBridge.js";
import { chatEntryIsBare } from "../../lib/browseHistory.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { isChristmasPath, isNewYearsPath, pickCharacter, santaDockOnPath, santaSeasonOpen, wayfindHostsChat } from "./companionCharacter.js";

// Santa season: the offer is Santa's, popped up in place of his dock and
// pointing at the button (owner 2026-11-13). Lazy, so his artwork stays out of
// first paint and out of every page that never shows an offer.
const PlannerSantaOffer = dynamic(() => import("./PlannerSantaOffer"), { ssr: false });

function santaSeasonOn(pathname) {
  try {
    if (!santaDockOnPath(pathname)) return false;
    return pickCharacter(pathname, siteTodayStr()) === "santa";
  } catch {
    return false;
  }
}

const WayfindPlannerSheet = dynamic(() => import("./WayfindPlannerSheet"), {
  ssr: false,
  loading: () => (
    <div
      data-wf-planner-loading="1"
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 960,
        background: "rgba(0,0,0,.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#F8FAFC",
        fontFamily: "var(--wf-sans),system-ui,sans-serif",
        fontSize: 13.5,
        fontWeight: 700,
      }}
    >
      <div
        style={{
          background: "#0B1120",
          border: "1px solid rgba(148,163,184,.25)",
          borderRadius: 16,
          padding: "16px 22px",
          boxShadow: "0 20px 44px rgba(0,0,0,.55)",
        }}
      >
        Opening your chat…
      </div>
    </div>
  ),
});

const PROACTIVE_CSS = `
.wfp-proactive{position:fixed;right:14px;bottom:88px;z-index:935;max-width:300px;background:#0F172A;border:1px solid rgba(249,115,22,.45);border-radius:16px;padding:11px 13px;color:#F8FAFC;font-family:var(--wf-sans),system-ui,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.48);display:flex;flex-direction:column;gap:8px}
@media (max-width:640px){.wfp-proactive{left:12px;right:12px;bottom:82px;max-width:none}}
.wfp-pro-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.wfp-pro-msg{font-size:13px;line-height:1.4;color:#E2E8F0;font-weight:600}
.wfp-pro-cta{align-self:flex-start;min-height:36px;padding:7px 14px;border-radius:999px;border:none;background:#F97316;color:#0D1117;font-size:12.5px;font-weight:800;cursor:pointer}
.wfp-pro-x{background:none;border:none;color:#94A3B8;font-size:16px;line-height:1;padding:2px 4px;cursor:pointer}
`;

function countUnassignedStops(trips) {
  let count = 0;
  for (const t of Object.values(trips || {})) {
    for (const it of (t && t.items) || []) {
      if (it && !it.day) count += 1;
    }
  }
  return count;
}

export default function WayfindPlannerLoader() {
  const pathname = usePathname() || "/";
  const [sheetMounted, setSheetMounted] = useState(false);
  const [routeOffer, setProactiveOffer] = useState(null);
  const proactiveOffer = routeOffer?.path === pathname ? routeOffer.offer : null;
  const [ctxTick, setCtxTick] = useState(0);
  // An offer already on screen steps aside while the Ask Santa button or the
  // picks row is visible again (owner 2026-11-26: never two Santa CTAs at once).
  const [offerHeld, setOfferHeld] = useState(false);
  const proactiveModRef = useRef(null);

  useEffect(() => {
    const onOpen = (e) => {
      try {
        if (e && e.detail && !window.__wfPendingPlannerOpen) {
          window.__wfPendingPlannerOpen = e.detail;
        }
      } catch { /* ignore */ }
      setProactiveOffer(null);
      setSheetMounted(true);
    };
    const onContext = () => setCtxTick((n) => n + 1);

    window.addEventListener(PLANNER_OPEN_EVENT, onOpen);
    window.addEventListener("wf:planner-context", onContext);
    try {
      if (window.__wfPendingPlannerOpen) {
        setSheetMounted(true);
      }
    } catch { /* ignore */ }
    // Back from a guide the chat linked, or from a plan it just saved, lands where the chat was open: show that chat
    // again with its messages, so no Back press does nothing.
    const onReturn = () => {
      if (!chatEntryIsBare(window) || !safeSessionStorage()?.getItem(PLANNER_THREAD_KEY)) return;
      openWayfindPlanner({ surface: "return", resume: true, pathname: window.location.pathname, hello: true });
    };
    onReturn();
    window.addEventListener("popstate", onReturn);

    return () => {
      window.removeEventListener("popstate", onReturn);
      window.removeEventListener(PLANNER_OPEN_EVENT, onOpen);
      window.removeEventListener("wf:planner-context", onContext);
    };
  }, []);

  useEffect(() => {
    // From Dec 26 the chat has a fixed home (search box, top row), so no offer ever floats over the cards. Before that:
    // leave the holiday chat controls visible. A Santa offer would cover the New Year's dock and open a different
    // conversation.
    if (sheetMounted || wayfindHostsChat(siteTodayStr()) || (isChristmasPath(pathname) && santaSeasonOpen(siteTodayStr())) || (isNewYearsPath(pathname) && santaSeasonOn(pathname))) {
      setProactiveOffer(null);
      return undefined;
    }
    let cancelled = false;
    let onScroll = null;
    const timer = window.setTimeout(() => {
      import("../../lib/plannerProactive.js").then((mod) => {
        if (cancelled) return;
        proactiveModRef.current = mod;
        try {
          // An ad visitor's picks row is still on screen: wait for a scroll
          // instead of covering the buttons they came for.
          if (mod.proactiveWaitsForAdPicks(document, window.innerHeight)) {
            onScroll = () => {
              if (mod.proactiveWaitsForAdPicks(document, window.innerHeight)) return;
              document.removeEventListener("scroll", onScroll, true);
              onScroll = null;
              setCtxTick((n) => n + 1);
            };
            // Capture phase: the page may scroll inside #wf-scroll, not the window.
            document.addEventListener("scroll", onScroll, { capture: true, passive: true });
            return;
          }
          const sess = safeSessionStorage();
          const trips = readStoredTripsSnapshot();
          const unassignedSaveCount = countUnassignedStops(trips);
          const appCtx = (typeof window !== "undefined" && window.__wfPlannerContext) || {};
          const offer = mod.selectProactivePlannerOffer({
            pathname,
            screen: appCtx.screen || "",
            activePlace: appCtx.activePlace || null,
            activeTrip: appCtx.activeTrip || null,
            unassignedSaveCount,
            storage: sess,
          });
          if (offer) {
            mod.recordProactiveShown(sess, offer.kind);
            setProactiveOffer({ path: pathname, offer });
          } else {
            setProactiveOffer(null);
          }
        } catch {
          setProactiveOffer(null);
        }
      }).catch(() => {
        if (!cancelled) setProactiveOffer(null);
      });
    }, 3200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (onScroll) document.removeEventListener("scroll", onScroll, true);
    };
  }, [pathname, sheetMounted, ctxTick]);

  useEffect(() => {
    if (!proactiveOffer) { setOfferHeld(false); return undefined; }
    let frame = 0;
    const check = () => {
      frame = 0;
      try {
        const waits = proactiveModRef.current && proactiveModRef.current.proactiveWaitsForAdPicks;
        setOfferHeld(waits ? waits(document, window.innerHeight) : false);
      } catch { setOfferHeld(false); }
    };
    const onMove = () => { if (!frame) frame = window.requestAnimationFrame(check); };
    check();
    document.addEventListener("scroll", onMove, { capture: true, passive: true });
    window.addEventListener("resize", onMove, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [proactiveOffer]);

  const dismissOffer = () => {
    if (!proactiveOffer) return;
    const kind = proactiveOffer.kind;
    if (proactiveModRef.current && proactiveModRef.current.dismissProactiveOffers) {
      proactiveModRef.current.dismissProactiveOffers(safeSessionStorage(), kind);
    } else {
      import("../../lib/plannerProactive.js").then((m) => m.dismissProactiveOffers(safeSessionStorage(), kind)).catch(() => {});
    }
    setProactiveOffer(null);
  };
  const acceptOffer = async () => {
    const offer = proactiveOffer;
    if (!offer) return;
    setProactiveOffer(null);
    const appCtx = (typeof window !== "undefined" && window.__wfPlannerContext) || {};
    // "Organize these into days": hand the chat the actual trip holding those stops (the selected one when it
    // qualifies, else the only one). Several trips: the chat asks which, it never merges them silently.
    let tripKey = offer.activeTripKey || "";
    if (offer.kind === "unassigned_saves") {
      try {
        const organizeMod = await import("../../lib/organizeTrips.js");
        const pick = organizeMod.resolveOrganizeTrip(readStoredTripsSnapshot(), appCtx.activeTrip && appCtx.activeTrip.key);
        tripKey = pick.kind === "one" ? pick.key : "";
      } catch { tripKey = ""; }
    }
    openWayfindPlanner({
      surface: `proactive_${offer.kind}`,
      city: offer.city || "",
      activeTripKey: tripKey,
      seedPlace: offer.kind === "place" ? appCtx.activePlace || null : null,
      prompt: offer.seedPrompt,
      pathname,
    });
  };
  const santaOffer = Boolean(proactiveOffer && !sheetMounted && !offerHeld && santaSeasonOn(pathname));

  return (
    <>
      {santaOffer && (
        <PlannerSantaOffer
          message={proactiveOffer.message}
          ctaLabel={proactiveOffer.ctaLabel}
          onOpen={acceptOffer}
          onDismiss={dismissOffer}
        />
      )}
      {proactiveOffer && !sheetMounted && !offerHeld && !santaOffer && (
        <>
          <style dangerouslySetInnerHTML={styleHtml(PROACTIVE_CSS)} />
          <aside
            className="wfp-proactive"
            data-wf-planner-proactive={proactiveOffer.kind}
            aria-label="Wayfind trip planner suggestion"
          >
            <div className="wfp-pro-top">
              <div className="wfp-pro-msg">{proactiveOffer.message}</div>
              <button
                type="button"
                className="wfp-pro-x"
                data-wf-proactive-dismiss="1"
                aria-label="Dismiss trip planner suggestion"
                onClick={dismissOffer}
              >
                ×
              </button>
            </div>
            <button
              type="button"
              className="wfp-pro-cta"
              onClick={acceptOffer}
            >
              ✨ {proactiveOffer.ctaLabel}
            </button>
          </aside>
        </>
      )}
      {sheetMounted ? <WayfindPlannerSheet /> : null}
    </>
  );
}
