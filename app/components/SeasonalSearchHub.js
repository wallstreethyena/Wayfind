import SeasonalEditorialPage from "./SeasonalEditorialPage";
import GuideFigure from "./GuideFigure";
import SeasonalSearchNav from "./SeasonalSearchNav";
import ShareButton from "../components/ShareButton";
import { seasonalSearchHub, seasonalSearchSections } from "../../lib/seasonalSearch";
import { siteTodayStr } from "../../lib/siteTime";
import { SITE_URL } from "../../lib/site";
import { guideContextPhoto } from "../../lib/guideContextPhotos.js";
import styles from "../guides/guides.module.css";

export function seasonalSearchMetadata(slug) {
  const hub = seasonalSearchHub(slug);
  if (!hub) throw new Error("Unknown seasonal search hub: " + slug);
  const url = SITE_URL + "/" + slug;
  const image = SITE_URL + "/api/og?t=" + encodeURIComponent(hub.title);
  return {
    title: hub.title + " | Wayfind", description: hub.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: { title: hub.title, description: hub.description, url, type: "website", siteName: "Wayfind", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: hub.title, description: hub.description, images: [image] }
  };
}

// A hub with listings above the planning guide supplies its own page frame.
export default function SeasonalSearchHub({ slug, today = siteTodayStr(), seoOnly = false, omitBreadcrumb = false, facts, className }) {
  const hub = seasonalSearchHub(slug);
  if (!hub) throw new Error("Unknown seasonal search hub: " + slug);
  const sections = seasonalSearchSections(hub, today);
  const feature = hub.feature && hub.feature.endsOn >= today ? hub.feature : null;
  const usedSrc = new Set();
  const hubTopic = slug === "new-years-in-florida" ? "fireworks"
    : slug === "christmas-in-florida" ? "holiday-lights"
    : slug === "halloween-in-florida" ? "halloween"
    : slug === "valentines-day-in-florida" ? "dining" : "farm";
  const hero = guideContextPhoto(slug, { name: hub.title }, hub, { topic: hubTopic, usedSrc });
  const sectionTopics = {
    lights: "holiday-lights",
    "boat-parades": "boat-parade",
    parks: "theme-park-christmas",
    "new-year": "fireworks",
    families: slug === "halloween-in-florida" ? "halloween-family" : "family",
    "night-out": "cocktails",
    fireworks: "fireworks",
    "new-years-day": "brunch",
    pumpkins: "farm",
    festivals: "fall-festival",
    "after-dark": "cocktails",
    haunts: "haunts",
    food: slug === "halloween-in-florida" ? "halloween-food" : "dining",
    dinner: "dining",
    sunset: "beach",
    "weekend-events": "culture",
    getaway: "hotel",
  };
  // These statewide overviews can illustrate a format with a named Florida
  // setting; the photo alt still identifies that setting, never a 2026 edition.
  const sectionContext = { ...hub, contextLocations: ["Orlando", "Sarasota", "Fort Lauderdale"] };
  // Under a holiday page's own listings (seoOnly), the planning guide is text
  // only: a stock "Illustrative ... photo" (goats for New Year's Eve with kids)
  // sits right under real event cards and reads as one (owner 2026-12-24).
  const sectionImages = seoOnly ? [] : sections.map((section) => guideContextPhoto(slug, { name: section.title }, sectionContext, { topic: sectionTopics[section.id], usedSrc }));
  const featureImage = feature && !seoOnly ? guideContextPhoto(slug, { name: feature.heading }, sectionContext, { topic: "fireworks", usedSrc }) : null;
  const shareUrl = SITE_URL + "/" + slug;
  const links = [...new Map(sections.flatMap((section) => section.links).filter((link) => !link.sponsored && link.href !== "/" + slug).map((link) => [link.href, link])).values()];
  const graph = [
    {
      "@type": "CollectionPage", "@id": shareUrl, url: shareUrl, name: hub.title, description: hub.description,
      mainEntity: { "@type": "ItemList", itemListElement: links.map((link, i) => ({ "@type": "ListItem", position: i + 1, name: link.label, url: new URL(link.href, SITE_URL).href })) },
    },
  ];
  if (!omitBreadcrumb) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: hub.label, item: shareUrl },
      ],
    });
  }
  const schema = { "@context": "https://schema.org", "@graph": graph };
  const content = <div className={className} data-seasonal-search={slug}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <SeasonalSearchNav />
    <article id="plan" className={styles.seasonalPlan}>
      <nav className={styles.regions} aria-label="Choose your seasonal outing">
        {sections.map((section) => <a href={"#" + section.id} key={section.id}>{section.title}</a>)}
      </nav>
      {feature ? <section className={styles.section} aria-labelledby="announcement">
        <div className={styles.sectionHead}><h2 id="announcement">{feature.heading}</h2></div>
        <GuideFigure role="pick" image={featureImage} />
        <p>{feature.text}</p>
        <a href={feature.href} style={{ color: hub.accent }}>{feature.label}</a>
        <p className={styles.description}>Announcement checked {feature.checkedAt}. Confirm the latest details with the organizer.</p>
      </section> : null}
      {sections.map((section, index) => <section className={styles.section} id={section.id} key={section.id}>
        <div className={styles.sectionHead}><h2>{section.title}</h2></div>
        <GuideFigure role="pick" image={sectionImages[index]} />
        <p style={{ fontSize: 17, lineHeight: 1.75 }}>{section.text}</p>
        {section.links.length ? <ul>{section.links.map((link) => <li key={link.href}><a href={link.href} rel={link.sponsored ? "sponsored nofollow noopener" : undefined} data-commerce-surface={link.sponsored ? "seasonal_hub" : undefined} style={{ color: hub.accent, display: "inline-flex", alignItems: "center", minHeight: 44 }}>{link.label}</a></li>)}</ul>
          : <p>Check <a href="/florida-events" style={{ color: hub.accent }}>upcoming Florida events</a> for current announcements. Previous editions are in <a href="/guides/past" style={{ color: hub.accent }}>past guides</a>.</p>}
      </section>)}
      <section className={styles.section} aria-labelledby="before-you-go">
        <div className={styles.sectionHead}><h2 id="before-you-go">Before you go</h2></div>
        <ul>{hub.checklist.map((item) => <li key={item} style={{ marginBottom: 12 }}>{item}</li>)}</ul>
        <p>Use each guide's organizer links to confirm dates, availability and admission details. Wayfind is an independent guide. Some links on this page and in our guides are affiliate links: we may earn a commission when you buy through them. It never changes our rankings.</p>
      </section>
    </article>
  </div>;
  if (seoOnly) return content;
  return <SeasonalEditorialPage title={hub.title} summary={hub.intro} image={hero} region="Florida" facts={facts}
    wideContent={false} jumpHref="#plan" jumpLabel="Choose your plan"
    actions={<ShareButton url={shareUrl} title={hub.title} text={hub.description} tone="dark" event="page_share" meta={{ surface: "seasonal_search", slug }} />}>
    {content}
  </SeasonalEditorialPage>;
}
