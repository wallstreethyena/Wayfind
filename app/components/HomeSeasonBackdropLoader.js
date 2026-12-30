"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { homeSeasonAt, nextHomeSeasonChangeMs } from "../../lib/homeSeasonBackdrop.js";

// Loads the home page's seasonal sky (app/components/HomeSeasonBackdrop.js)
// only in season, only after the page has loaded and gone idle, and never on
// the server: its art and the fireworks canvas stay out of the homepage's first
// load JS (scripts/check-bundle.mjs), and cached HTML can never show the wrong
// season. The season comes from the browser's clock (lib/homeSeasonBackdrop.js).
// A tab left open switches on the boundary instant (fireworks off at 00:00 ET
// Jan 2, Valentine's on at the same instant, off at 00:00 ET Feb 15) and checks
// again whenever the tab comes back into view.
const HomeSeasonBackdrop = dynamic(() => import("./HomeSeasonBackdrop.js"), { ssr: false });
const TIMEOUT_CEILING_MS = 2147483647;

export default function HomeSeasonBackdropLoader() {
  const [season, setSeason] = useState(null);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let cancelled = false;
    let started = false;
    let timer = 0;
    let idle = 0;
    const arm = () => {
      if (cancelled) return;
      clearTimeout(timer);
      setSeason(homeSeasonAt(Date.now()));
      const next = nextHomeSeasonChangeMs(Date.now());
      if (next === null) return;
      timer = setTimeout(arm, Math.min(Math.max(0, next - Date.now()), TIMEOUT_CEILING_MS));
    };
    const start = () => {
      if (started || cancelled) return;
      started = true;
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(arm, { timeout: 2000 });
      else timer = setTimeout(arm, 0);
    };
    const onVisible = () => { if (started && document.visibilityState === "visible") arm(); };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      window.removeEventListener("load", start);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return season ? <HomeSeasonBackdrop season={season} /> : null;
}
