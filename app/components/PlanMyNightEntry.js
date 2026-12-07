"use client";

import { useEffect, useState } from "react";
import { PLAN_MY_NIGHT_ENV, PLAN_MY_NIGHT_FLAG, planMyNightEnabled, previewHostAllowsOverride } from "../../lib/planMyNightFlag.js";

// Renders nothing unless the flag is on. Preview PostHog and the query both
// count. Production ignores both, so this link stays hidden there.
export default function PlanMyNightEntry({ serverOn = false, keepFlag = false, city = "" }) {
  const [extra, setExtra] = useState(false);
  useEffect(() => {
    try {
      const env = serverOn ? { [PLAN_MY_NIGHT_ENV]: "1" } : {};
      setExtra(planMyNightEnabled({
        env,
        search: window.location.search,
        hostname: window.location.hostname,
        posthog: window.posthog,
      }) && !serverOn);
    } catch (e) {}
  }, [serverOn]);
  if (!serverOn && !extra) return null;
  const q = new URLSearchParams();
  let preview = false;
  try { preview = typeof window !== "undefined" && previewHostAllowsOverride(window.location.hostname); } catch (e) {}
  if (keepFlag || (extra && preview)) q.set(PLAN_MY_NIGHT_FLAG, "1");
  if (city) q.set("city", city);
  const href = "/plan-my-night" + (q.toString() ? "?" + q.toString() : "");
  return (
    <p style={{ margin: "12px 16px 0" }}>
      <a href={href} style={{ color: "#9a3412", fontWeight: 800, fontSize: 16, minHeight: 44, display: "inline-flex", alignItems: "center" }}>Plan my night</a>
    </p>
  );
}
