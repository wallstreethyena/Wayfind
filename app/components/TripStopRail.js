"use client";

import { useEffect, useId, useRef, useState } from "react";
import { parseClockMinutes } from "../../lib/plannerActions";
import { kindsForPlace } from "../../lib/placeKinds";
import { legacyDayPlanNoteTiming, savedDayPlanSlotLabel } from "../../lib/dayPlanTiming";
import { C } from "./kit";

function filterLabel(item) {
  const place = item.place;
  if (place.itemType === "event" || place.kind === "event" || place._event) return "Events";
  const kinds = kindsForPlace(place);
  if (legacyDayPlanNoteTiming(item) || kinds.includes("dinner") || kinds.includes("bite") || /restaurant/i.test(place.type || "")) return "Food";
  return "Other places";
}

function scheduledMinute(row) {
  return parseClockMinutes(row.label.replace(/^(?:Suggested|Starts|Planned) /, "")) ?? 1440;
}

const control = { minHeight: 44, borderRadius: 10, border: "1px solid " + C.border, background: C.card, color: C.text, font: "inherit", fontSize: 13, fontWeight: 700, padding: "0 10px", cursor: "pointer" };

export default function TripStopRail({ group, children }) {
  const [filter, setFilter] = useState("All stops");
  const [order, setOrder] = useState("Trip order");
  const [edges, setEdges] = useState({ first: true, last: false });
  const rail = useRef(null);
  const id = useId();
  const rows = group.items.map((item, index) => ({
    item, index, category: filterLabel(item),
    label: savedDayPlanSlotLabel(item, group.day, group.items),
  }));
  const categories = [...new Set(rows.map(row => row.category))];
  const activeFilter = categories.includes(filter) ? filter : "All stops";
  const visible = rows.filter(row => activeFilter === "All stops" || row.category === activeFilter);
  if (order === "Name") visible.sort((a, b) => (a.item.place.name || "").localeCompare(b.item.place.name || ""));
  if (order === "Time") visible.sort((a, b) => scheduledMinute(a) - scheduledMinute(b));

  function updateEdges() {
    const el = rail.current;
    if (!el) return;
    const first = el.scrollLeft <= 2;
    const last = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdges(old => old.first === first && old.last === last ? old : { first, last });
  }
  useEffect(() => {
    if (rail.current) rail.current.scrollLeft = 0;
    updateEdges();
  }, [activeFilter, order]);
  useEffect(() => {
    updateEdges();
    if (!rail.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(rail.current);
    return () => observer.disconnect();
  }, [visible.length]);
  function step(direction) {
    const el = rail.current;
    if (!el?.firstElementChild) return;
    const width = el.firstElementChild.getBoundingClientRect().width + 12;
    el.scrollBy({ left: direction * width, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return (
    <section aria-label={group.label || "Trip stops"} style={{ minWidth: 0 }}>
      {rows.length > 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10 }}>
          {categories.length > 1 && (
            <select aria-label="Filter stops" aria-controls={id} value={activeFilter} onChange={event => setFilter(event.target.value)} style={control}>
              {["All stops", ...categories].map(label => <option key={label}>{label}</option>)}
            </select>
          )}
          <select aria-label="Order stops" aria-controls={id} value={order} onChange={event => setOrder(event.target.value)} style={control}>
            {["Trip order", "Time", "Name"].map(label => <option key={label}>{label}</option>)}
          </select>
          {!(edges.first && edges.last) && visible.length > 1 && (
            <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
              {[-1, 1].map(dir => <button type="button" key={dir} aria-label={dir < 0 ? "Previous stop" : "Next stop"} aria-controls={id} disabled={dir < 0 ? edges.first : edges.last} onClick={() => step(dir)} style={{ ...control, minWidth: 44, opacity: (dir < 0 ? edges.first : edges.last) ? .45 : 1 }}>{dir < 0 ? "‹" : "›"}</button>)}
            </div>
          )}
        </div>
      )}
      {activeFilter !== "All stops" && <div role="status" style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>{visible.length} of {rows.length} stops</div>}
      <div id={id} ref={rail} data-wf-stop-rail="1" role="region" aria-label="Saved stops" tabIndex={0} onScroll={updateEdges}
        style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "min(88%, 22rem)", alignItems: "stretch", gap: 12, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x proximity", padding: "2px 0 10px" }}>
        {visible.map(row => children(row.item, row.index, row.label, activeFilter === "All stops" && order === "Trip order"))}
      </div>
    </section>
  );
}
