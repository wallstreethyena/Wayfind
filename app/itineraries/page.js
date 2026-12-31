// /itineraries — Wayfind's multi stop plans for Florida cities, refreshed
// weekly from the places and events Wayfind tracks (lib/itineraryTemplates.js).
import Link from "next/link";
import CommunityTripList from "../components/CommunityTripList";
import { SITE_URL } from "../../lib/site";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { siteTodayStr } from "../../lib/siteTime";
import { tripLogEnv } from "../../lib/tripLogServer";
import { listTemplates, liveStops } from "../../lib/itineraryTemplates";
import { noSaleEvents } from "../../lib/ticketAvailability";

export const revalidate = 600;

const TITLE = "Florida Itineraries: Day Trips & Weekend Plans | Wayfind";
const DESCRIPTION = "Ready made Florida itineraries for Tampa, St. Petersburg, Sarasota, Orlando, Miami and the Keys, built from real places and this week's events.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/itineraries" },
};

export default async function ItinerariesPage() {
  const today = siteTodayStr();
  let items = [];
  try { const unavailable = await noSaleEvents(); items = (await listTemplates(tripLogEnv())).map((t) => ({ ...t, stops: liveStops(t, today, unavailable) })).filter((t) => t.stops.length >= 3); } catch { items = []; }
  const pageUrl = `${SITE_URL}/itineraries`;
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Florida itineraries", item: pageUrl },
    ],
  };
  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Florida itineraries",
    url: pageUrl,
    description: DESCRIPTION,
    ...(items.length ? {
      mainEntity: {
        "@type": "ItemList",
        name: "Florida itineraries",
        url: pageUrl,
        numberOfItems: items.length,
        itemListElement: items.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t.title,
          url: `${SITE_URL}/itineraries/${t.slug}`,
        })),
      },
    } : {}),
  };
  return (
    <main className="wf-xmas-canvas" style={{ minHeight: "100vh", background: "#0D1117", color: "#F1F5F9", fontFamily: "var(--wf-sans, system-ui, -apple-system, sans-serif)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} />
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "28px 16px 64px", boxSizing: "border-box" }}>
        <h1 style={{ fontSize: "clamp(26px, 6vw, 36px)", fontWeight: 800, margin: "0 0 8px" }}>Florida itineraries</h1>
        <div style={{ margin: "0 0 12px" }}><ShareButton url={pageShareUrl("/itineraries")} title="Wayfind" text="Found this on Wayfind" event="itineraries_hub_share" /></div>
        <p style={{ fontSize: 16, color: "#CBD5E1", lineHeight: 1.55, margin: "0 0 16px", maxWidth: 640 }}>A perfect day and this weekend, city by city. Every stop is a real place or event on Wayfind. Save one and change it however you like.</p>
        <p style={{ margin: "0 0 8px" }}><Link href="/florida/weekend" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Weekend itineraries for Florida's biggest events ›</Link></p>
        <p style={{ margin: "0 0 22px" }}><Link href="/community" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>See trips from the community ›</Link></p>
        <CommunityTripList items={items} base="/itineraries" empty="New itineraries are on the way. Check back soon." />
        <nav aria-label="More Florida planning hubs" data-itineraries-hub-links="" style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid #21262D", display: "flex", flexWrap: "wrap", gap: "10px 18px", fontSize: 14 }}>
          <Link href="/plan-my-day" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Build a custom day plan ›</Link>
          <Link href="/florida/this-weekend" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>This weekend in Florida ›</Link>
          <Link href="/why-locals-go" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Why locals go ›</Link>
          <Link href="/compare" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Florida showdowns ›</Link>
          <Link href="/things-to-do" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Things to do by city ›</Link>
          <Link href="/places" style={{ color: "#FBBF24", fontWeight: 700, textDecoration: "none" }}>Florida places directory ›</Link>
        </nav>
      </div>
    </main>
  );
}
