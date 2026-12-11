// The public page reads the verified cache. The alternate guides are Wayfind editorial.
import { notFound } from "next/navigation";
import { grokBuzzEnabled } from "../../lib/grokBuzz.js";
import { readBuzzForPage } from "../../lib/grokBuzzRead.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { FIELD_GUIDES } from "../../lib/fieldGuideIndex.js";
import { guideHero } from "../../lib/guideHero.js";
import { currentGuides } from "../../lib/guideLifecycle.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { WF_PLACE_CARD_CSS } from "../components/css";
import EditorialLandingHero, { editorialHeroCss } from "../components/EditorialLandingHero";
import GuideFigure, { GuideFigureCredit } from "../components/GuideFigure";
import BuzzingNowRail from "../components/BuzzingNowRail";
import ShareButton from "../components/ShareButton";
import guides from "../guides/guides.module.css";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const on = grokBuzzEnabled();
export const metadata = {
  title: "Buzzing now in Florida | Wayfind",
  description: "Explore Florida restaurants, beaches and local spots verified from public posts on X, with Wayfind guides, hours and directions to plan a visit.",
  alternates: { canonical: "https://www.gowayfind.com/buzzing" },
  robots: { index: on, follow: on },
};

const FIELD_GUIDE_SLUGS = [
  "st-augustine-lighthouse-with-kids",
  "kermits-key-lime-pie-key-west",
  "ding-darling-wildlife-drive-sanibel",
];

function FloridaFieldGuides() {
  const current = currentGuides(FIELD_GUIDES);
  const picks = FIELD_GUIDE_SLUGS.filter((slug) => current[slug] && guideHero(slug)?.kind === "documentary");
  if (!picks.length) return null;

  return (
    <section aria-labelledby="buzz-field-guides">
      <h2 id="buzz-field-guides" className={styles.sectionTitle}>Wayfind’s Florida field guides</h2>
      <div className={guides.grid}>
        {picks.map((slug, index) => {
          const guide = current[slug];
          const image = guideHero(slug);
          return (
            <article key={slug} className={guides.card}>
              <a className={guides.cardLink} href={`/guides/${slug}`}>
                <GuideFigure role="card" image={image} showCaption={false} priority={index === 0}
                  sizes="(max-width: 680px) 100vw, (max-width: 920px) 50vw, 350px" />
                <div className={guides.cardBody}>
                  <p className={guides.cardRegion}>{guide.region} · {guide.category}</p>
                  <h3>{guide.title}</h3>
                  <p className={guides.description}>{guide.description}</p>
                  <span className={guides.read}>Read the guide <span aria-hidden="true">→</span></span>
                </div>
              </a>
              <div className={styles.credit}>
                <GuideFigureCredit image={image} part="credit" />
                {image.modificationNotice && <details><summary>Photo details</summary>{image.modificationNotice}</details>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default async function BuzzingPage() {
  if (!grokBuzzEnabled()) notFound();
  const rail = await readBuzzForPage();
  const jsonLd = rail.visible ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buzzing now in Florida",
    url: "https://www.gowayfind.com/buzzing",
    numberOfItems: rail.items.length,
    itemListElement: rail.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.citations[0],
    })),
  } : null;
  const breadcrumbLd = rail.visible ? {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: "https://www.gowayfind.com" },
      { "@type": "ListItem", position: 2, name: "Buzzing now in Florida", item: "https://www.gowayfind.com/buzzing" },
    ],
  } : null;

  return (
    <article className={styles.page}>
      <style dangerouslySetInnerHTML={styleHtml(editorialHeroCss("wf-buzz") + (rail.visible ? WF_PLACE_CARD_CSS : ""))} />
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      {breadcrumbLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} /> : null}
      <EditorialLandingHero prefix="wf-buzz" headlineId="buzz-title" backHref="/?rail=trending" backLabel="Trending Now"
        headline="Buzzing now in Florida"
        dekBody={rail.visible
          ? "Grok found these places in public posts on X. Wayfind matched each one to a Florida destination you can visit."
          : "Recent picks from X are unavailable. Explore Sarasota and Tampa Bay with Wayfind, the AI Local Decision Engine."}
        actionSlot={<ShareButton url={pageShareUrl("/buzzing")} title="Buzzing now in Florida"
          text={rail.visible ? "Explore Florida places people are talking about on X." : "Find a Florida day out with these Wayfind guides."}
          label="Share" tone="dark" meta={{ surface: "buzzing", placement: "header" }} />}
      />
      <div className={styles.content}>
        {rail.visible ? <BuzzingNowRail items={rail.items} /> : <FloridaFieldGuides />}
        <nav aria-label="More Florida discoveries" className={styles.more} data-buzzing-hub-links="">
          <a href="/florida-events">Florida events calendar <span aria-hidden="true">→</span></a>
          <a href="/florida/this-weekend">This weekend in Florida <span aria-hidden="true">→</span></a>
          <a href="/why-locals-go">Why locals go in Florida <span aria-hidden="true">→</span></a>
          <a href="/trending">Trending places by city <span aria-hidden="true">→</span></a>
          <a href="/guides">All Florida guides <span aria-hidden="true">→</span></a>
        </nav>
      </div>
    </article>
  );
}
