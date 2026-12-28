"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CHRISTMAS_SITE_CSS, installChristmasBackdropClock } from "../../lib/christmasBackdrop.js";
import { styleHtml } from "../../lib/styleHtml.js";
import dynamic from "next/dynamic";
import { FestivalLights } from "./ChristmasDecor.js";

// Snow loads after the page, never in first load JS: the root layout ships on
// every page and the homepage budget (scripts/check-bundle.mjs) has no room.
const ChristmasSnow = dynamic(() => import("./ChristmasSnow.js").then((m) => m.ChristmasSnow), { ssr: false });
const SNOW_DEFER_MS = 18000;
const SNOW_INTERACT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"];

// Fixed red field, doodles, gentle snow and garland, the same look as
// /christmas-in-florida (owner 2026-11-28). Hidden unless html[data-wf-xmas="on"]
// and the page is not one that already owns a theme (see CHRISTMAS_SITE_CSS).
export default function ChristmasSiteBackdrop() {
  const bgRef = useRef(null);
  const [snowReady, setSnowReady] = useState(false);

  useLayoutEffect(() => installChristmasBackdropClock(document.documentElement), []);

  // Defer mounting the 2D canvas snow loop past initial paint/TTI (saves ~460ms
  // main-thread work on slow mobile loads) and skip it entirely on /start
  // ([data-insider-preview]): the first visit page shows the red field and doodles,
  // without the snow loop, to stay fast.
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let cancelled = false;
    let timerId = null;
    let idleId = null;
    let settled = false;
    const isSnowVisible = () => (
      document.documentElement.getAttribute("data-wf-xmas") === "on"
      && !document.querySelector("[data-insider-preview]")
      && (!bgRef.current || !bgRef.current.getClientRects || bgRef.current.getClientRects().length > 0)
    );
    const cleanup = () => {
      if (timerId !== null) { clearTimeout(timerId); timerId = null; }
      if (idleId !== null && typeof window.cancelIdleCallback === "function") { window.cancelIdleCallback(idleId); idleId = null; }
      window.removeEventListener("load", arm);
      for (const ev of SNOW_INTERACT_EVENTS) window.removeEventListener(ev, trigger, true);
    };
    const trigger = () => {
      if (cancelled) return;
      settled = true;
      cleanup();
      if (isSnowVisible()) setSnowReady(true);
    };
    const arm = () => {
      if (cancelled || settled || timerId !== null) return;
      timerId = setTimeout(() => {
        timerId = null;
        if (cancelled) return;
        if (typeof window.requestIdleCallback === "function") {
          idleId = window.requestIdleCallback(trigger, { timeout: 1500 });
        } else {
          trigger();
        }
      }, SNOW_DEFER_MS);
    };
    for (const ev of SNOW_INTERACT_EVENTS) {
      window.addEventListener(ev, trigger, { once: true, passive: true, capture: true });
    }
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
    // If the visitor navigates from an excluded/opaque route (e.g. /start) to a
    // Christmas-themed route after initial settle, mount snow once the red field shows.
    const checkAfterNav = () => {
      if (!cancelled && settled && isSnowVisible()) setSnowReady(true);
    };
    const ro = typeof ResizeObserver === "function" && bgRef.current
      ? new ResizeObserver(checkAfterNav)
      : null;
    if (ro && bgRef.current) ro.observe(bgRef.current);
    const previewEl = document.querySelector("[data-insider-preview]");
    const mo = previewEl && previewEl.parentNode && typeof MutationObserver === "function"
      ? new MutationObserver(() => {
        if (!document.querySelector("[data-insider-preview]")) {
          mo.disconnect();
          checkAfterNav();
        }
      })
      : null;
    if (mo && previewEl && previewEl.parentNode) mo.observe(previewEl.parentNode, { childList: true });
    return () => {
      cancelled = true;
      cleanup();
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
    };
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={styleHtml(CHRISTMAS_SITE_CSS)} />
      <div className="wf-xmas-bg" ref={bgRef} aria-hidden="true">
        <div className="xm-doodles" />
        <div className="xm-sparkles" />
        {snowReady ? <ChristmasSnow /> : null}
      </div>
      <div className="wf-xmas-lights" aria-hidden="true">
        <FestivalLights />
      </div>
    </>
  );
}
