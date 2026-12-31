"use client";
import { trackPlannerEvent, PLANNER_EVENTS } from "../../lib/plannerAnalytics.js";
// What the search box already knew about this message (owner 2026-12-31: the chat and the search box are one): a guide, an
// event page, a city page or a live coupon. Plain rows with a real link each, in the site's own order. The server only
// ever sends an on-site path (lib/siteFinds.js), and this draws nothing for anything else.
const LABEL = { guide: "Guide", event: "Event", page: "On Wayfind", coupon: "Coupon" };

export default function PlannerFinds({ finds }) {
  const rows = (Array.isArray(finds) ? finds : []).filter((f) => f && LABEL[f.kind] && f.title && /^\/(?![/\\])[\x21-\x7e]*$/.test(f.href || "")).slice(0, 3);
  if (!rows.length) return null;
  return (
    <ul data-wf-finds={rows.length} aria-label="From Wayfind" style={{ listStyle: "none", margin: 0, padding: 0, background: "#1C2230", border: "1px solid #2D3748", borderRadius: 14, overflow: "hidden" }}>
      {rows.map((f, i) => (
        <li key={f.href} style={{ borderTop: i ? "1px solid #2D3748" : "none" }}>
          <a href={f.href} data-wf-find={f.kind} onClick={() => trackPlannerEvent(PLANNER_EVENTS.FIND_OPEN, { kind: f.kind, href: f.href })}
            style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 56, padding: "9px 12px", boxSizing: "border-box", color: "#F1F5F9", textDecoration: "none" }}>
            <span style={{ minWidth: 0, flex: "1 1 auto" }}>
              <span style={{ display: "block", fontSize: 11.5, lineHeight: "15px", fontWeight: 700, color: "#F97316" }}>{LABEL[f.kind]}</span>
              <span style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", overflowWrap: "anywhere", fontSize: 14, lineHeight: "18px", fontWeight: 700 }}>{f.title}</span>
            </span>
            <span aria-hidden="true" style={{ flex: "none", fontSize: 18, color: "#94A3B8" }}>›</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
