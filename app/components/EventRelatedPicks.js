// "Related picks" near the bottom of /florida-events detail pages. Text links only:
// nearby upcoming events, the matching city guide, and nearby vetted places.
// No new card design and no photos, so this section cannot introduce a
// placeholder or change the place-card standard.
import { EVENT_RELATED_HEADING, EVENT_RELATED_SURFACE } from "../../lib/eventRelatedPicks.js";

const box = { maxWidth: 820, margin: "28px auto 8px" };
const h2 = { margin: "0 0 8px", fontSize: 19, lineHeight: 1.3, fontWeight: 800, color: "#FFFFFF" };
const intro = { margin: "0 0 12px", fontSize: 14, lineHeight: 1.5, color: "#C9D1D9" };
const h3 = { margin: "14px 0 6px", fontSize: 15, fontWeight: 800, color: "#F1F5F9" };
const list = { listStyle: "none", margin: 0, padding: 0 };
const item = { margin: "0 0 8px" };
const link = { color: "#FDBA74", fontWeight: 700, textDecoration: "none" };
const meta = { display: "block", fontSize: 13, color: "#94A3B8", marginTop: 2 };

export default function EventRelatedPicks({ picks, city = "" }) {
  if (!picks) return null;
  const events = Array.isArray(picks.events) ? picks.events.filter(Boolean) : [];
  const places = Array.isArray(picks.places) ? picks.places.filter(Boolean) : [];
  const guide = picks.guide && picks.guide.href ? picks.guide : null;
  if (!events.length && !places.length && !guide) return null;
  const where = String(city || "").trim();
  return (
    <section style={box} aria-labelledby="wf-related-picks-h" data-event-related-picks="" data-surface={EVENT_RELATED_SURFACE}>
      <h2 id="wf-related-picks-h" style={h2}>{EVENT_RELATED_HEADING}</h2>
      <p style={intro}>
        {where ? `More to do near ${where}: upcoming events, a local guide when we have one, and nearby places to eat or visit.` : "More to do nearby: upcoming events, a local guide when we have one, and nearby places to eat or visit."}
      </p>
      {events.length ? (
        <>
          <h3 style={h3}>Upcoming events nearby</h3>
          <ul style={list}>
            {events.map((row) => (
              <li key={row.href} style={item}>
                <a href={row.href} style={link}>{row.name}</a>
                <span style={meta}>{[row.city, row.when, row.soldOut ? "Sold out" : ""].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {guide ? (
        <>
          <h3 style={h3}>Wayfind guide</h3>
          <p style={item}>
            <a href={guide.href} style={link}>{guide.name}</a>
            {guide.teaser ? <span style={meta}>{guide.teaser}</span> : null}
          </p>
        </>
      ) : null}
      {places.length ? (
        <>
          <h3 style={h3}>Nearby places to eat or visit</h3>
          <ul style={list}>
            {places.map((row) => (
              <li key={row.id} style={item}>
                <a href={row.href} style={link}>{row.name}</a>
                <span style={meta}>{[row.line, row.city].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
