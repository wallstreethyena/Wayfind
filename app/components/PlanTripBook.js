// The trip row on an AI-made plan: hotels for the trip's nights and an airport
// rental car (owner 2026-12-16). Both hrefs come from lib/plannerBookActions.js,
// which only ever returns Wayfind's own tracked partner routes; this component
// renders nothing for a link that is not one of those.
import { isTrackedGoHref } from "../../lib/trackedGoHref.js";

const NIGHT_FMT = { month: "short", day: "numeric", timeZone: "UTC" };
function nightsLine(stay) {
  if (!stay || !stay.checkin || !stay.checkout) return "Near your stops";
  const f = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", NIGHT_FMT);
  const n = Number(stay.nights) || 0;
  return `${f(stay.checkin)} to ${f(stay.checkout)}${n ? ` · ${n} night${n === 1 ? "" : "s"}` : ""}`;
}

export default function PlanTripBook({ tripBook, tone = "dark", compact = false }) {
  const stay = tripBook && tripBook.stay && isTrackedGoHref(tripBook.stay.href) ? tripBook.stay : null;
  const car = tripBook && tripBook.car && isTrackedGoHref(tripBook.car.href) ? tripBook.car : null;
  if (!stay && !car) return null;
  const light = tone === "light";
  const box = {
    marginTop: compact ? 8 : 16,
    padding: compact ? 10 : 14,
    borderRadius: 14,
    background: light ? "#FFF7ED" : "rgba(251,191,36,.07)",
    border: `1px solid ${light ? "#FED7AA" : "rgba(251,191,36,.35)"}`,
    display: "grid",
    gap: 10,
  };
  const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" };
  const label = { minWidth: 0 };
  const title = { fontSize: 14.5, fontWeight: 900, color: light ? "#111827" : "#F8FAFC", margin: 0 };
  const sub = { fontSize: 12.5, color: light ? "#6B7280" : "#94A3B8", margin: "2px 0 0" };
  const button = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 40, padding: "8px 16px",
    borderRadius: 999, background: "#FBBF24", color: "#111827", border: "1px solid #FBBF24", fontSize: 14,
    fontWeight: 900, textDecoration: "none", whiteSpace: "nowrap",
  };
  return (
    <div data-plan-trip-book="" style={box}>
      <p style={{ margin: 0, fontSize: 11, fontWeight: 900, letterSpacing: ".12em", textTransform: "uppercase", color: "#F97316" }}>Your stay and ride</p>
      {stay ? (
        <div style={row}>
          <div style={label}>
            <p style={title}>Hotels near your plan</p>
            <p style={sub}>{nightsLine(stay)}</p>
          </div>
          <a href={/^\/hotels-nearby\?/.test(stay.pageHref || "") ? stay.pageHref : stay.href} target="_blank" rel="sponsored nofollow noopener" data-plan-book="stay" style={button}>{stay.label || "Find hotels"}</a>
        </div>
      ) : null}
      {car ? (
        <div style={row}>
          <div style={label}>
            <p style={title}>Airport rental car</p>
            <p style={sub}>Pick up at {car.airport || "the airport"} when you land</p>
          </div>
          <a href={car.href} target="_blank" rel="sponsored nofollow noopener" data-plan-book="car" style={button}>{car.label || "Rent a car"}</a>
        </div>
      ) : null}
    </div>
  );
}
