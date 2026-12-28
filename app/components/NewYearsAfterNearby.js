// app/components/NewYearsAfterNearby.js: "Still happening near <area>" on a New
// Year's Eve area page once the night has passed (lib/newYearsAfter.js; owner
// rule 2026-12-16: an ended page is never a dead end).
//
// Server rendered. The rows come from the shared ended event builder
// (lib/eventNearbyPicks.js loadEndedEventStillOn): each its own dates, partner
// tickets through our /go route first, else the official page, else its
// Wayfind event page. Options, never orders: the builder's distance order.
// A compact list on purpose: the holiday page standard forbids resizing the
// shared ticket cards, and a thumbnail too small for its credit line would
// break the photo credit rule. Every row reserves the same button column, so
// buttons line up (owner 2026-12-24). No rows: null, no reserved height.
import { NYE_AFTER_NEARBY_SURFACE, nyeAfterNearbyIntro } from "../../lib/newYearsAfter.js";

const CARD = { margin: "22px 0", padding: "18px 16px 14px", border: "1.5px solid #D9AE5F", borderRadius: 14, background: "linear-gradient(160deg,#161616,#0A0A0A)", color: "#F4EFE4" };
const TITLE = { margin: "0 0 6px", color: "#FFF6E8", fontSize: 19, lineHeight: 1.25 };
const BODY = { margin: "0 0 12px", color: "#D8DCF0", fontSize: 14, lineHeight: 1.5 };
const LIST = { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 };
const ROW = { display: "grid", gridTemplateColumns: "minmax(0,1fr) 128px", alignItems: "center", gap: 12, padding: 10, border: "1px solid #3a3222", borderRadius: 12, background: "rgba(255,255,255,.03)" };
const NAME = { margin: 0, color: "#FFFFFF", fontSize: 15, fontWeight: 800, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" };
const LINK = { color: "inherit", textDecoration: "none" };
const META = { margin: "2px 0 0", color: "#C9CDE4", fontSize: 13, lineHeight: 1.4 };
const BUY = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 44, padding: "0 10px", boxSizing: "border-box", borderRadius: 999, border: "1.5px solid #E9C27A", background: "linear-gradient(180deg,#FFEBB8,#E9C27A)", color: "#171717", fontSize: 14, fontWeight: 800, textDecoration: "none", textAlign: "center" };
const PLAIN = { ...BUY, background: "rgba(10,10,10,.72)", color: "#FFF6E8" };

function action(row) {
  const cta = row && row.cta;
  if (cta && cta.kind === "affiliate" && /^\/api\/[a-z0-9/_-]+\/go\?/i.test(String(cta.href || ""))) {
    return { href: cta.href, label: "Get tickets", rel: "sponsored nofollow", style: BUY };
  }
  if (cta && cta.kind === "organizer" && /^https:\/\//i.test(String(cta.href || ""))) {
    return { href: cta.href, label: "Official tickets", rel: "nofollow noopener", style: BUY, external: true };
  }
  if (row && row.eventHref) return { href: row.eventHref, label: "See the event", rel: undefined, style: PLAIN };
  return null;
}

export default function NewYearsAfterNearby({ picks, place = "" }) {
  const rows = (Array.isArray(picks) ? picks : []).filter((row) => row && row.id && row.name && action(row));
  if (!rows.length) return null;
  return <section aria-labelledby="nye-after-near" data-nye-after-nearby={rows.length} data-surface={NYE_AFTER_NEARBY_SURFACE} style={CARD}>
    <h2 id="nye-after-near" style={TITLE}>Still happening near {place}</h2>
    <p style={BODY}>{nyeAfterNearbyIntro(place)}</p>
    <ul style={LIST}>
      {rows.map((row) => {
        const go = action(row);
        const meta = [row.when, row.city, row.price && row.price.kind === "free" ? "Free" : null].filter(Boolean).join(" · ");
        return <li key={row.id} style={ROW} data-nye-after-pick={row.id}>
          <div style={{ minWidth: 0 }}>
            <p style={NAME}>{row.eventHref ? <a href={row.eventHref} style={LINK}>{row.name}</a> : row.name}</p>
            {meta ? <p style={META}>{meta}</p> : null}
          </div>
          <a href={go.href} style={go.style} rel={go.rel} {...(go.external ? { target: "_blank" } : {})} aria-label={`${go.label}: ${row.name}`}>{go.label}</a>
        </li>;
      })}
    </ul>
  </section>;
}
