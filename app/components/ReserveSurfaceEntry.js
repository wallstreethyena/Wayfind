"use client";
// A reserve handoff on a recommendation row. It appears only when the same
// partner list the place card already trusts says this place has a lane.
// The click opens the existing sheet. Outbound reserve links stay on /api/reserve/go.
import { useEffect, useRef } from "react";
import { useReserveEntry } from "../../lib/reserveClient.js";
import { openReserveSheet } from "../../lib/reserveOpen.js";
import { track } from "../../lib/track.js";

export default function ReserveSurfaceEntry({ place, surface }) {
  const entry = useReserveEntry(place);
  const seen = useRef("");
  const id = place && (place.id || place.place_id) ? String(place.id || place.place_id) : "";
  useEffect(() => {
    if (!entry || !id) return;
    const key = surface + ":" + id;
    if (seen.current === key) return;
    seen.current = key;
    try { track("reserve_entry_shown", { surface, place_id: id, lane: entry.lane }); } catch (e) {}
  }, [entry, id, surface]);
  if (!entry || !id) return null;
  const name = (place && place.name) || "this restaurant";
  const placeForSheet = { id, name };
  if (place && place.city) placeForSheet.city = place.city;
  return (
    <button
      type="button"
      data-reserve-surface={surface}
      data-reserve-cta="1"
      data-reserve-lane={entry.lane}
      aria-label={entry.label + " at " + name}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        openReserveSheet(placeForSheet, { surface, lane: entry.lane });
      }}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 8, minHeight: 44, padding: "8px 12px", borderRadius: 12, border: "1px solid #2D3748", background: "transparent", color: "#F1F5F9", fontWeight: 800, fontSize: 13, lineHeight: 1.2, cursor: "pointer", fontFamily: "inherit", maxWidth: "100%" }}
    >
      {entry.label}
    </button>
  );
}
