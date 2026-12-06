"use client";

// This client bundle is requested by measured articles. The root provider
// still loads its SDK at idle on routes without these outbound links.
import posthog from "posthog-js";
import { track } from "../../lib/track.js";
import { activationContext } from "../../lib/browserAnalytics.js";

export default function MeasuredArticleLink({ href, measurement, children }) {
  const prepare = () => window.__WF_BOOT_ARTICLE_ANALYTICS?.(posthog);
  return <a href={href} onPointerDown={prepare} onFocus={prepare} onClick={() => {
    if (!["map_open", "directions"].includes(measurement?.event)) return;
    window.__WF_START_GUIDE_VISIT?.();
    window.__WF_BOOT_ARTICLE_ANALYTICS?.(posthog);
    track(measurement.event, {
      ...activationContext(window), placement: "article_inline", interaction_source: "article_body",
      cta_kind: measurement.event === "directions" ? "directions" : "map", monetized: false,
      map_action: measurement.map_action, outbound_domain: measurement.outbound_domain,
    });
  }}>{children}</a>;
}
