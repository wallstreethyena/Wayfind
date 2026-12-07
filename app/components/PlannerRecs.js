"use client";
import { useReserveEntry } from "../../lib/reserveClient.js";
import { readBookingVisibilityEnabled } from "../../lib/bookingVisibility.js";
import ReserveSurfaceEntry from "./ReserveSurfaceEntry.js";

function recsVisibilityOn() {
  try {
    if (typeof window === "undefined") return false;
    return readBookingVisibilityEnabled({
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    });
  } catch (e) {
    return false;
  }
}
// Picks the site AI returns for "one restaurant", "best brunch?", "3 bars in St Pete" (owner 2026-11-28: answer
// exactly what was asked). Exactly the places the server chose, each with its open or hours status, a link to its
// Wayfind page, "Book a table" for restaurants (a tap starts the booking, it never books), and one small optional
// "Turn this into a plan" button. Nothing here builds a plan unless that button is pressed.
// The kit palette's values, copied here on purpose: importing ./kit would pull the homepage card code into the
// chat's lazy chunk and split it into a shared chunk the homepage then downloads (check-bundle, 2026-11-28).
const C = { card: "#1C2230", border: "#2D3748", accent: "#F97316", green: "#22C55E", text: "#F1F5F9", muted: "#94A3B8", light: "#CBD5E1" };

const STATUS_COLOR = { open: C.green, today: C.green, unknown: C.muted, later: C.muted };

function TableAction({ pick, disabled, onBook }) {
  const entry = useReserveEntry(pick);
  if (!entry) return null;
  const label = entry.lane === "request" ? "Request a table" : "Check tables";
  return (
    <button type="button" data-wf-rec-book={pick.id} disabled={disabled} onClick={() => onBook({ placeId: pick.id, name: pick.name })}
      style={{ marginTop: 8, background: "transparent", border: `1px solid ${C.border}`, color: C.text, borderRadius: 999, padding: "6px 12px", fontWeight: 700, cursor: "pointer", minHeight: 32 }}>
      {label}
    </button>
  );
}

export default function PlannerRecs({ picks, planPrompt, disabled, onBook, onPlan }) {
  const bookingVisibility = recsVisibilityOn();
  const list = Array.isArray(picks) ? picks.filter((p) => p && p.id && p.name) : [];
  if (!list.length) return null;
  return (
    <div data-wf-recs={list.length} style={{ margin: "8px 0 4px", display: "grid", gap: 8 }}>
      {list.map((p, i) => {
        // A many-part answer ("dinner then something fun") titles each step once, above its first pick.
        const heading = p.group && p.group !== list[i - 1]?.group ? p.group : null;
        const meta = [p.type, p.city, Number.isFinite(p.distanceMi) ? `${p.distanceMi} mi` : null].filter(Boolean).join(" · ");
        return (
          <div key={(p.group || "") + p.id} style={{ display: "grid", gap: 6 }}>
          {heading ? <div data-wf-rec-group={heading} style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.3, textTransform: "uppercase", color: C.accent, marginTop: i ? 6 : 0 }}>{heading}</div> : null}
          <div data-wf-rec={p.id} data-wf-rec-status={p.status} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: C.text, overflowWrap: "anywhere" }}>
              {p.href ? <a href={p.href} style={{ color: C.text, textDecoration: "none" }}>{p.name}</a> : p.name}
            </div>
            {meta ? <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2, overflowWrap: "anywhere" }}>{meta}</div> : null}
            {p.statusLabel ? <div style={{ fontSize: 12.5, fontWeight: 700, color: STATUS_COLOR[p.status] || C.muted, marginTop: 4 }}>{p.statusLabel}</div> : null}
            {(p.fitReason || p.take) ? <div style={{ fontSize: 13, color: C.light, marginTop: 4, lineHeight: 1.4 }}>{p.fitReason || p.take}</div> : null}
            {p.cta ? (
              <a href={p.cta.href} rel={p.cta.rel} target="_blank" aria-label={`${p.cta.label}: ${p.name}`}
                style={{ marginTop: 4, display: "inline-flex", alignItems: "center", minHeight: 44, color: C.accent, fontSize: 13, fontWeight: 800 }}>
                {p.cta.label}
              </a>
            ) : null}
            {p.isFood && onBook && !p.cta ? <TableAction pick={p} disabled={disabled} onBook={onBook} /> : null}
            {bookingVisibility && !(p.isFood && onBook && !p.cta) ? <ReserveSurfaceEntry place={p} surface="planner_rec" /> : null}
          </div>
          </div>
        );
      })}
      {planPrompt && onPlan ? (
        <button type="button" data-wf-rec-plan="1" disabled={disabled} onClick={() => onPlan(planPrompt)}
          style={{ justifySelf: "start", background: "transparent", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, padding: "4px 2px", cursor: "pointer", minHeight: 32 }}>
          Turn this into a plan
        </button>
      ) : null}
    </div>
  );
}
