// "Christmas in Florida this season" links (owner, 2026-11-25): Wayfind's
// busiest Google pages (the Sarasota and Orlando guides, the city things to do
// pages) point readers and Google to the Christmas hub and its overview pages
// while the season runs. Plain server HTML; renders nothing after the season.
import { siteTodayStr } from "../../lib/siteTime";
import { christmasSeasonOver } from "../../lib/christmasBackdrop.js";
import { christmasTopicLinks, christmasRegionPageForPlace, christmasTopicPath } from "../../lib/christmasTopicPages.js";

const BOX = { margin: "26px 0", padding: "16px 18px", border: "1px solid #3a2b2c", borderRadius: 14, background: "#1b1415" };
const H = { margin: "0 0 8px", fontSize: 19, fontWeight: 800, color: "#fff" };
const P = { margin: "0 0 10px", fontSize: 14.5, color: "#d6c6bd", lineHeight: 1.5 };
const LIST = { display: "flex", flexWrap: "wrap", gap: 8, margin: 0, padding: 0, listStyle: "none" };
const LINK = { display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 13px", border: "1px solid #4a3536", borderRadius: 999, color: "#efd0a6", fontSize: 14, fontWeight: 700, textDecoration: "none" };

export default function ChristmasSeasonLinks({ today = siteTodayStr(), place = "" }) {
  if (christmasSeasonOver(today)) return null;
  // The six biggest searches only: the full list lives on the hub.
  const topics = christmasTopicLinks(today).slice(0, 6);
  if (!topics.length) return null;
  // The visitor's own region page first (SEO audit 2026-12-04): a Sarasota
  // page links "Christmas Events in Sarasota and Bradenton 2026".
  const regionPage = christmasRegionPageForPlace(place);
  return <aside style={BOX} aria-label="Christmas in Florida this season" data-christmas-season-links>
    <h2 style={H}>Christmas in Florida this season</h2>
    <p style={P}>{place ? `Visiting ${place} in December? ` : ""}See every Christmas event in Florida for 2026, with dates, times and tickets.</p>
    <ul style={LIST}>
      {regionPage ? <li><a href={christmasTopicPath(regionPage.slug)} style={LINK}>{regionPage.h1.replace(/ 2026$/, "")}</a></li> : null}
      <li><a href="/christmas-in-florida" style={LINK}>Christmas events in Florida 2026</a></li>
      {topics.map((l) => <li key={l.href}><a href={l.href} style={LINK}>{l.label.replace(/ 2026$/, "")}</a></li>)}
    </ul>
  </aside>;
}
