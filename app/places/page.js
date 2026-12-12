import { PlacesIndexPage, placesIndexMetadata } from "../../lib/placePage";
import { SITE_URL } from "../../lib/site";

// The /places directory hub; canonical carried by placesIndexMetadata().
export const revalidate = 86400;
export function generateMetadata() { return placesIndexMetadata(); }

const HUB_NAV_WRAP = {
  maxWidth: 760,
  margin: "0 auto",
  padding: "0 18px 48px",
  fontFamily: "var(--wf-sans, system-ui, -apple-system, sans-serif)",
  color: "#E6EDF3",
};
const HUB_NAV_H = {
  fontSize: 13,
  fontWeight: 800,
  letterSpacing: 1,
  textTransform: "uppercase",
  color: "#8ED6C4",
  margin: "0 0 10px",
};
const HUB_NAV_GRID = {
  display: "flex",
  flexWrap: "wrap",
  gap: "10px 16px",
  listStyle: "none",
  margin: 0,
  padding: 0,
};
const HUB_NAV_LINK = {
  color: "#F97316",
  fontWeight: 700,
  fontSize: 14,
  textDecoration: "none",
};

export default async function Page() {
  const meta = placesIndexMetadata();
  const pageUrl = `${SITE_URL}/places`;
  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Places on Wayfind",
    url: pageUrl,
    description: meta.description,
    isPartOf: { "@type": "WebSite", name: "Wayfind", url: SITE_URL },
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Places", item: pageUrl },
    ],
  };
  const body = await PlacesIndexPage();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} />
      {body}
      <nav aria-label="Browse Florida hubs" data-places-hub-links="" style={HUB_NAV_WRAP}>
        <h2 style={HUB_NAV_H}>Browse Florida hubs</h2>
        <ul style={HUB_NAV_GRID}>
          <li><a style={HUB_NAV_LINK} href="/things-to-do">Things to do by city →</a></li>
          <li><a style={HUB_NAV_LINK} href="/restaurants">Restaurants by city →</a></li>
          <li><a style={HUB_NAV_LINK} href="/beaches">Beaches by city →</a></li>
          <li><a style={HUB_NAV_LINK} href="/nightlife">Nightlife by city →</a></li>
          <li><a style={HUB_NAV_LINK} href="/why-locals-go">Why locals go →</a></li>
          <li><a style={HUB_NAV_LINK} href="/grand-openings">Florida grand openings →</a></li>
          <li><a style={HUB_NAV_LINK} href="/compare">Florida showdowns →</a></li>
          <li><a style={HUB_NAV_LINK} href="/florida/this-weekend">This weekend in Florida →</a></li>
          <li><a style={HUB_NAV_LINK} href="/florida/weekend">Florida weekend itineraries →</a></li>
          <li><a style={HUB_NAV_LINK} href="/plan-my-day">Plan my day →</a></li>
        </ul>
      </nav>
    </>
  );
}
