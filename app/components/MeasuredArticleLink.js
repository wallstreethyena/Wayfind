"use client";

import { track } from "../../lib/track.js";
import { activationContext } from "../../lib/browserAnalytics.js";

export default function MeasuredArticleLink({ href, measurement, children }) {
  return <a href={href} onClick={() => {
    if (!["map_open", "directions"].includes(measurement?.event)) return;
    track(measurement.event, {
      ...activationContext(window), placement: "article_inline", interaction_source: "article_body",
      cta_kind: measurement.event === "directions" ? "directions" : "map", monetized: false,
      map_action: measurement.map_action, outbound_domain: measurement.outbound_domain,
    });
  }}>{children}</a>;
}
