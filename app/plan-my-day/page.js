// /plan-my-day — Wayfind's itinerary builder (owner, 2026-11-27). Paste trip
// notes or tap three quick picks, get a day by day plan of real Wayfind places
// and events with travel estimates and ticket links, then add, remove and
// reorder stops. Server page: metadata, the fixed pick lists and the crawlable
// intro; everything interactive lives in ItineraryBuilder.js.
import ItineraryBuilder from "./ItineraryBuilder.js";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { SITE_URL } from "../../lib/site";
import { siteTodayStr } from "../../lib/siteTime.js";
import { NYE_HUB_PATH, nyeSeasonActive } from "../../lib/newYearsEve.js";
import { PLAN_DAY_AREAS, PLAN_DAY_WHEN, vibesFor } from "../../lib/planMyDay.js";

export const revalidate = 3600;

const title = "Plan My Day in Florida: Free Itinerary Builder";
const description = "Build a free Florida day trip or weekend plan in seconds. Say who's going, where, budget and mood, then reorder stops, see travel times and get tickets.";

export const metadata = {
  title: title + " | Wayfind",
  description,
  alternates: { canonical: SITE_URL + "/plan-my-day" },
  robots: { index: true, follow: true },
  openGraph: {
    title, description, url: SITE_URL + "/plan-my-day", siteName: "Wayfind", type: "website",
    images: [{ url: SITE_URL + "/api/og?t=" + encodeURIComponent("Plan my day") + "&loc=" + encodeURIComponent("Florida"), width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title, description },
};

const S = {
  page: { maxWidth: 760, margin: "0 auto", padding: "26px 16px 70px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.55, minHeight: "70vh" },
  eyebrow: { color: "#F97316", fontSize: 11, fontWeight: 900, letterSpacing: ".14em", textTransform: "uppercase", margin: 0 },
  h1: { fontSize: 30, lineHeight: 1.15, margin: "6px 0 8px", color: "#F8FAFC", fontWeight: 900 },
  lede: { color: "#94A3B8", fontSize: 15, margin: "0 0 18px" },
  more: { marginTop: 32, paddingTop: 20, borderTop: "1px solid #21262D" },
  moreH: { fontSize: 13, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "#8ED6C4", margin: "0 0 10px" },
  moreGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 10, listStyle: "none", padding: 0, margin: 0 },
  moreLink: { display: "block", padding: "11px 13px", borderRadius: 12, background: "#161B22", border: "1px solid #21262D", color: "#F8FAFC", fontWeight: 700, fontSize: 14, textDecoration: "none" },
};

export default function Page() {
  const today = siteTodayStr();
  const showNewYear = nyeSeasonActive(today);
  const schema = {
    "@context": "https://schema.org", "@type": "WebApplication", name: "Wayfind itinerary builder",
    url: SITE_URL + "/plan-my-day", applicationCategory: "TravelApplication", operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description,
  };
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Plan my day", item: SITE_URL + "/plan-my-day" },
    ],
  };
  return (
    <main className="wf-page-canvas" style={S.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }} />
      <p style={S.eyebrow}>Plan my Florida trip</p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <h1 style={S.h1}>Plan my day</h1>
        <div style={{ marginTop: 8 }}><ShareButton url={pageShareUrl("/plan-my-day")} title={title} text={description} tone="dark" label="Share" /></div>
      </div>
      <p style={S.lede}>Tell us who's going, where, your budget and the mood, or pick a city, a day and a vibe. You get a plan built from real Wayfind places and events, checked against the forecast, with travel times between stops and ticket links. Then make it yours: add, remove or reorder anything.</p>
      <ItineraryBuilder areas={PLAN_DAY_AREAS} whens={PLAN_DAY_WHEN} vibes={vibesFor(today).map(({ id, label }) => ({ id, label }))} />
      <nav aria-label="Ready-made Florida planning guides" style={S.more} data-plan-hub-links="">
        <h2 style={S.moreH}>Or start from a ready-made Florida guide</h2>
        <ul style={S.moreGrid}>
          <li><a style={S.moreLink} href="/florida/this-weekend">This weekend in Florida</a></li>
          <li><a style={S.moreLink} href="/florida/weekend">Florida weekend itineraries</a></li>
          <li><a style={S.moreLink} href="/itineraries">City day-trip itineraries</a></li>
          <li><a style={S.moreLink} href="/why-locals-go">Why locals go in Florida</a></li>
          {showNewYear ? <li><a style={S.moreLink} href={NYE_HUB_PATH}>New Year&apos;s Eve in Florida 2026</a></li> : null}
          <li><a style={S.moreLink} href="/compare">Florida showdowns</a></li>
          <li><a style={S.moreLink} href="/things-to-do">Things to do by city</a></li>
          <li><a style={S.moreLink} href="/restaurants">Florida restaurants by city</a></li>
          <li><a style={S.moreLink} href="/places">Florida places directory</a></li>
        </ul>
      </nav>
    </main>
  );
}
