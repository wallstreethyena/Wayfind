"use client";
// Reserve handoff on a recommendation row. Nothing renders unless
// booking_visibility_v1 is on AND the place already has a verified lane
// (the same reserveLaneFor check the place card uses). The agent offer
// inside the concierge still requires the allowlist.
import { useEffect, useState } from "react";
import { bookingVisibilityOn } from "../../lib/bookingVisibilityFlags.js";
import { useReserveEntry } from "../../lib/reserveClient.js";

const C = { border: "#2D3748", light: "#CBD5E1" };

function LiveEntry({ place, surface }) {
  const entry = useReserveEntry(place);
  useEffect(() => {
    if (!entry) return undefined;
    let stop = false;
    import("../../lib/track.js").then((m) => { if (!stop) m.track("reserve_entry_shown", { surface }); }).catch(() => {});
    return () => { stop = true; };
  }, [entry, surface]);
  if (!entry) return null;
  const name = (place && place.name) || "this place";
  const label = entry.label || "Reserve a table";
  return (
    <button
      type="button"
      data-reserve-surface={surface}
      aria-label={label + " at " + name}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        import("../../lib/reserveOpen.js").then((m) => m.openReserveSheet(place, { surface, lane: entry.lane })).catch(() => {});
      }}
      style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 44, marginTop: 8, padding: "0 12px", borderRadius: 12, border: `1px solid ${C.border}`, background: "transparent", color: C.light, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", boxSizing: "border-box" }}
    >
      {label}
    </button>
  );
}

export default function ReserveSurfaceEntry({ place, surface = "recommendation" }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = false;
    try { live = bookingVisibilityOn(); } catch (e) { live = false; }
    setOn(live);
  }, []);
  if (!on || !place || !(place.id || place.place_id)) return null;
  return <LiveEntry place={place} surface={surface} />;
}
