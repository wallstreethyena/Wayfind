// app/components/AirportRides.js — the "Flying in?" box: car rental and
// airport ride choices for the airports nearest a city, event or holiday page
// (owner, 2026-12-16). Server rendered, no client JS. Every button goes through
// our own /api/commerce/go with an opaque offer id (lib/airports.js); the route
// adds the partner tracking, refuses crawlers and records the click. Options,
// not orders: each airport lists its choices side by side. Not sticky.
import { airportGoHref, airportPath, rideLabel } from "../../lib/airports.js";


// Inline style objects, not a <style> tag or a CSS module: the city landing
// pages must emit zero inline <style> tags (test-seo-20261207-isr-perf) and the
// event page render tests load this file without a CSS loader. Buttons grow to
// fill a phone row through flex, so no media query is needed.
const S = {
  box: { margin: "18px 14px 8px", padding: 16, borderRadius: 18, border: "1px solid rgba(56,189,248,.28)", background: "linear-gradient(135deg,rgba(56,189,248,.12),rgba(23,32,46,.66) 62%)", minWidth: 0 },
  k: { margin: "0 0 4px", fontSize: 11, fontWeight: 800, letterSpacing: ".8px", textTransform: "uppercase", color: "#38BDF8" },
  t: { margin: 0, fontSize: 18, fontWeight: 850, lineHeight: 1.25, color: "#F8FAFC" },
  d: { margin: "5px 0 0", fontSize: 13.5, lineHeight: 1.45, color: "#CBD5E1" },
  list: { display: "grid", gap: 10, margin: "12px 0 0", padding: 0, listStyle: "none" },
  ap: { padding: 12, borderRadius: 14, background: "rgba(13,17,23,.55)", border: "1px solid rgba(148,163,184,.16)", minWidth: 0 },
  name: { margin: "0 0 8px", fontSize: 14.5, fontWeight: 800, color: "#F1F5F9", overflowWrap: "anywhere" },
  nameA: { color: "inherit", textDecoration: "none" },
  code: { color: "#94A3B8", fontWeight: 700 },
  acts: { display: "flex", flexWrap: "wrap", gap: 8 },
  btn: { display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "1 1 auto", minHeight: 44, padding: "0 14px", borderRadius: 12, fontSize: 13.5, fontWeight: 850, textDecoration: "none", textAlign: "center" },
  car: { background: "#38BDF8", color: "#0D1117", border: "1px solid #38BDF8" },
  ride: { background: "transparent", color: "#E0F2FE", border: "1px solid rgba(56,189,248,.55)" },
  guide: { background: "transparent", color: "#CBD5E1", border: "1px solid rgba(148,163,184,.3)" },
  more: { margin: "10px 0 0", fontSize: 12.5 },
  moreA: { color: "#7DD3FC", fontWeight: 700, textDecoration: "none" },
};

/**
 * @param {{ airports: Array<object>, surface: string, title?: string, sub?: string, kicker?: string, showAll?: boolean, style?: object }} props
 */
export default function AirportRides({ airports = [], surface, title, sub, kicker = "Flying in?", showAll = true, style }) {
  const list = (airports || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <section aria-label="Car rental and airport rides" data-airport-rides={surface} style={{ ...S.box, ...(style || {}) }}>
      <p style={S.k}>{kicker}</p>
      <h2 style={S.t}>{title || "Rent a car or book your ride from the airport"}</h2>
      <p style={S.d}>{sub || "Pick the airport you land at. Compare rental cars from every company there, or book a ride before you fly."}</p>
      <ul style={S.list}>
        {list.map((a) => (
          <li key={a.code} style={S.ap}>
            <p style={S.name}><a style={S.nameA} href={airportPath(a)}>{a.short} <span style={S.code}>({a.code})</span></a></p>
            <div style={S.acts}>
              {a.car ? <a style={{ ...S.btn, ...S.car }} href={airportGoHref("awin_rentcars", a.car, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-car={a.code}>Compare rental cars at {a.code}</a> : null}
              {a.rides.slice(0, 1).map((r) => (
                <a key={r.offer} style={{ ...S.btn, ...S.ride }} href={airportGoHref(r.provider, r.offer, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-ride={r.provider}>{rideLabel(r).button}</a>
              ))}
              <a style={{ ...S.btn, ...S.guide }} href={airportPath(a)}>Airport guide</a>
            </div>
          </li>
        ))}
      </ul>
      {showAll ? <p style={S.more}><a style={S.moreA} href="/airports">All Florida airports: rental cars, rides and getting around</a></p> : null}
      {showAll ? <p style={S.more}><a style={S.moreA} href="/cruise-ports">Sailing from Florida? Cruise port guides: airport rides, parking and hotels</a></p> : null}
    </section>
  );
}
