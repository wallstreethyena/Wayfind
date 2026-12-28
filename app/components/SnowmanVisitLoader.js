"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SNOWMAN_ENDS_AT_MS, snowmanSeasonActive } from "../../lib/snowmanSeason.js";

// Loads the snowman (app/components/SnowmanVisit.js) only in season, only after
// the page has loaded, and never on the server: his code stays out of first load
// JS (the homepage budget in scripts/check-bundle.mjs has no room for it) and
// cached HTML can never show him outside his season. Reduced motion: nothing.
const SnowmanVisit = dynamic(() => import("./SnowmanVisit.js"), { ssr: false });
const TIMEOUT_CEILING_MS = 2147483647;

export default function SnowmanVisitLoader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !snowmanSeasonActive()) return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    setOn(true);
    // A tab left open past the end instant: he leaves on time, no reload needed.
    const left = SNOWMAN_ENDS_AT_MS - Date.now();
    if (left >= TIMEOUT_CEILING_MS) return undefined;
    const t = window.setTimeout(() => setOn(false), Math.max(0, left));
    return () => window.clearTimeout(t);
  }, []);
  return on ? <SnowmanVisit /> : null;
}
