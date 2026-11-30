"use client";

import { useEffect, useState } from "react";
import { providerEventStoryCopy } from "../../../../lib/eventOverviewCopy.js";
import { shouldRequestEventStory } from "../../../../lib/eventStory.js";

export default function EventStory({ eventId, initialStory, organizerNotes }) {
  const [story, setStory] = useState(initialStory);
  useEffect(() => {
    if (!shouldRequestEventStory(initialStory)) return undefined;
    let alive = true;
    fetch("/api/events/story", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: eventId }),
    }).then((r) => r.ok ? r.json() : null).then((data) => {
      if (alive && data && data.story) setStory(data.story);
    }).catch(() => {});
    return () => { alive = false; };
  }, [eventId, initialStory]);
  const { whyGo, bestFor, expect } = providerEventStoryCopy(story, organizerNotes);
  if (!whyGo && !bestFor && !expect) return null;
  return (
    <section className="wf-event-story" aria-label="Why this event may fit your plans">
      <h2>{whyGo ? "Why it’s worth going" : "What to know"}</h2>
      {whyGo ? <p style={{ margin: "9px 0 0", color: "#F1F5F9", fontSize: 16, fontWeight: 700, lineHeight: 1.48 }}>{whyGo}</p> : null}
      {bestFor || expect ? <div style={{ display: "grid", gridTemplateColumns: bestFor && expect ? "repeat(2,minmax(0,1fr))" : "minmax(0,1fr)", gap: 9, marginTop: 15 }}>
        {bestFor ? <div style={{ minWidth: 0, padding: "11px 12px", borderRadius: 12, background: "rgba(255,255,255,.035)", border: "1px solid #2B374A" }}>
          <div style={{ color: "#94A3B8", fontSize: 9.5, fontWeight: 900, letterSpacing: ".12em", textTransform: "uppercase" }}>Best for</div>
          <div style={{ color: "#E2E8F0", fontSize: 12.5, fontWeight: 800, lineHeight: 1.35, marginTop: 5 }}>{bestFor}</div>
        </div> : null}
        {expect ? <div style={{ minWidth: 0, padding: "11px 12px", borderRadius: 12, background: "rgba(255,255,255,.035)", border: "1px solid #2B374A" }}>
          <div style={{ color: "#94A3B8", fontSize: 9.5, fontWeight: 900, letterSpacing: ".12em", textTransform: "uppercase" }}>What to expect</div>
          <div style={{ color: "#E2E8F0", fontSize: 12.5, fontWeight: 800, lineHeight: 1.35, marginTop: 5 }}>{expect}</div>
        </div> : null}
      </div> : null}
    </section>
  );
}
