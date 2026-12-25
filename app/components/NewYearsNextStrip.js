// app/components/NewYearsNextStrip.js: "New Year's Eve is next", one compact
// card near the top of the Christmas pages, Dec 20 to Dec 31 (owner
// 2026-12-22: Christmas ends Thursday Dec 25, push New Year's to the top).
//
// Server rendered. The picks are the New Year's page's own partner ticket
// picks (lib/nyeNextPicks.js), each with a clear ticket button (owner
// 2026-10-22 buy button rule). Outside the window, or when the read finds no
// sellable pick, this returns null: no wrapper and no reserved height. It adds
// one piece above the listings and changes none of the standard pieces.
// Copy rules: plain words, no dashes, no countdowns or pressure.
import { NYE_HUB_PATH } from "../../lib/newYearsEve.js";
import { weekendTrackedHref } from "../../lib/christmasWeekendTile.js";

const CARD = { margin: "0 0 24px", padding: "18px 16px 14px", border: "1px solid #6b5a33", borderRadius: 14, background: "linear-gradient(180deg,#16130d,#0d0c0a)", color: "#f4efe4" };
const EYEBROW = { margin: "0 0 4px", color: "#e9c27a", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" };
const TITLE = { margin: "0 0 6px", color: "#fff", fontFamily: "Georgia,serif", fontSize: 21, lineHeight: 1.25 };
const BODY = { margin: "0 0 12px", color: "#d9d2c2", fontSize: 14, lineHeight: 1.5 };
const LIST = { listStyle: "none", margin: "0 0 4px", padding: 0, display: "grid", gap: 10 };
const ROW = { display: "flex", alignItems: "center", gap: 12, padding: "10px", border: "1px solid #3a3222", borderRadius: 12, background: "rgba(255,255,255,.03)" };
const TEXT = { flex: "1 1 auto", minWidth: 0 };
const NAME = { margin: 0, color: "#fff", fontSize: 15, fontWeight: 800, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" };
const META = { margin: "2px 0 0", color: "#c9c1ad", fontSize: 13, lineHeight: 1.4 };
const BUY = { flex: "0 0 auto", display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, padding: "0 14px", borderRadius: 999, border: "1.5px solid #e9c27a", background: "linear-gradient(180deg,#ffebb8,#e9c27a)", color: "#171717", fontSize: 14, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap" };
const MORE = { display: "inline-block", minHeight: 44, lineHeight: "44px", color: "#e9c27a", fontSize: 14, fontWeight: 800, textDecoration: "none" };

// Partner picks only (lib/nyeNextPicks.js), each through its own /go route
// with this strip's surface. No photo here: a thumbnail too small for its
// credit line would break the photo credit rule.
function ticketHref(cta, surface) {
  if (!cta || cta.kind !== "affiliate" || !cta.href) return "";
  return weekendTrackedHref(cta.href, surface);
}

// Synchronous on purpose: the page awaits loadNyeTicketPicks and passes the
// rows, so guards that render pages with renderToStaticMarkup still work.
export default function NewYearsNextStrip({ picks, surface = "christmas_nye_strip", max = 3 }) {
  const rows = (Array.isArray(picks) ? picks : []).filter((row) => ticketHref(row && row.cta, surface)).slice(0, max);
  if (!rows.length) return null;
  return <aside data-nye-next="" aria-labelledby="nye-next-h" style={CARD}>
    <p style={EYEBROW}>Next up after Christmas</p>
    <h2 id="nye-next-h" style={TITLE}>New Year&rsquo;s Eve in Florida</h2>
    <p style={BODY}>Free fireworks, early family countdowns and ticketed parties on Dec 31.</p>
    <ul style={LIST}>
      {rows.map((row) => {
        const href = ticketHref(row.cta, surface);
        const meta = [row.when, row.city].filter(Boolean).join(" · ");
        return <li key={row.id} style={ROW} data-nye-next-pick={row.id}>
          <div style={TEXT}>
            <p style={NAME}>{row.name}</p>
            {meta ? <p style={META}>{meta}</p> : null}
          </div>
          <a href={href} style={BUY} rel="sponsored nofollow" aria-label={`Get tickets: ${row.name}`}>Get tickets</a>
        </li>;
      })}
    </ul>
    <a href={NYE_HUB_PATH} style={MORE} data-nye-next-all="">See all New Year&rsquo;s Eve events</a>
  </aside>;
}
