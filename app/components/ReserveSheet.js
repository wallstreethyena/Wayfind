"use client";
// "Reserve a table" sheet. Lazy: lib/reserveOpen.js openReserveSheet() imports this file on the first tap.
// The sheet is only a host: the conversation, times, booking, request and OpenTable handoff all live in
// ReserveConcierge (Claude in the same chat). The OpenTable link always comes from the server (/api/reserve/go), never built here.
import { useState } from "react";
import ReserveConcierge from "./ReserveConcierge.js";
import ReservePicks from "./ReservePicks.js";
import { Shell, showInHost, field, label } from "./reserveUi.js";
import { C } from "./kit";
import { timeLabel, dateLabel } from "../../lib/reserveClientApi.js";
import { reserveLabel } from "../../lib/reserveCapability.js";

// A tap on a pick chip hands over what the guest already chose, as plain words for the concierge.
function seedMessage(pf) {
  if (!pf || (!pf.date && !pf.partySize && !pf.time)) return "";
  return ["Table", pf.partySize ? "for " + pf.partySize : "", pf.date ? "on " + dateLabel(pf.date) + " (" + pf.date + ")" : "", pf.time ? "around " + timeLabel(pf.time) : ""].filter(Boolean).join(" ");
}

export function ReserveSheet({ place, surface, lane, prefill, onClose }) {
  const name = (place && place.name) || "this restaurant";
  const openMine = () => { import("./ReserveHistory.js").then((m) => m.showReserveHistory()).catch(() => {}); };
  const header = (
    <button type="button" data-reserve-mine="1" onClick={openMine} style={{ background: "none", border: "none", padding: "0 0", minHeight: 44, color: C.accent, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>My reservations</button>
  );
  return (
    <Shell title={reserveLabel(lane) || "Find a table"} sub={name} onClose={onClose} extra={header}>
      <ReserveConcierge initialPlace={place} initialMessage={seedMessage(prefill)} />
    </Shell>
  );
}

export function showReserveSheet(place, opts) {
  if (typeof document === "undefined" || !place || !place.id) return;
  const o = opts || {};
  showInHost((close) => <ReserveSheet place={place} surface={o.surface || "place_card"} lane={o.lane || null} prefill={o.prefill || null} onClose={close} />);
}

function BookTableSheet({ onClose }) {
  const [query, setQuery] = useState("");
  const name = query.trim().slice(0, 60);
  return (
    <Shell title="Book a table" sub="Search a restaurant, then pick a time" onClose={onClose}>
      <label htmlFor="wf-book-table-search" style={label}>Restaurant</label>
      <input
        id="wf-book-table-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Search restaurants"
        placeholder="Search restaurants"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={field}
      />
      <ReservePicks intent={name ? { query: name } : null} title="Restaurants you can book" />
      <ReserveConcierge />
      <a href="/booking-agent" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 8, color: C.accent, fontWeight: 800, fontSize: 14 }}>How our booking helper works</a>
    </Shell>
  );
}

export function showBookTableSheet() {
  if (typeof document === "undefined") return;
  showInHost((close) => <BookTableSheet onClose={close} />);
}

export default ReserveSheet;
