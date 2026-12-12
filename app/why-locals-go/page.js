// /why-locals-go — hub of the Florida Experiences Editorial Index (owner spec,
// Dec 10 2026). Shows only cards that pass the card gate in
// lib/editorialIndex.js (open, address and hours confirmed on the venue's own
// site, a rights-cleared photo with its credit, a Why locals go line), plus
// links to every guide page that has enough of them to publish.
import Link from "next/link";
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import EditorialIndexBrowse from "../components/EditorialIndexBrowse";
import LicensedPhoto from "../components/LicensedPhoto";
import { PhotoCredit } from "../components/EditorialIndexCard";
import { SITE_URL } from "../../lib/site";
import { ORG_ID, WEBSITE_ID } from "../../lib/brandEntity";
import {
  CATEGORY_LABELS, EDITORIAL_INDEX_PATH, EDITORIAL_INDEX_UPDATED, OCCASION_LABELS, WHY_TAG_LABELS,
  cardModel, guidePath, guideTitle, guideVenues, hubCards, itemListJsonLd, publishedGuides,
  heroCard,
} from "../../lib/editorialIndex.js";
import styles from "./why.module.css";

const TITLE = "Why Locals Go: Florida's Local Favorites, Checked (2026)";
const DESCRIPTION = "Florida restaurants, bars and local spots recommended by multiple independent guides, with what to order and how to book. Every venue is checked.";
const PAGE_URL = SITE_URL + EDITORIAL_INDEX_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Why Locals Go: Florida");

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { title: TITLE, description: DESCRIPTION, url: PAGE_URL, siteName: "Wayfind", type: "website", images: [{ url: OG_URL, width: 1200, height: 630, alt: "Why Locals Go: Florida" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_URL] },
};

const BACK_STYLE = { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 13, fontWeight: 700, color: "#9aa6b3", textDecoration: "none" };

function updatedText(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default function Page() {
  const venues = hubCards();
  const cards = venues.map(cardModel);
  const guides = publishedGuides();
  const hero = heroCard(cards);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": PAGE_URL, url: PAGE_URL, name: TITLE, description: DESCRIPTION, dateModified: EDITORIAL_INDEX_UPDATED, isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID }, mainEntity: itemListJsonLd("Why locals go: Florida", venues, SITE_URL) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Why locals go", item: PAGE_URL },
      ] },
    ],
  };
  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <div className={styles.backRow}><ReturnToWayfind style={BACK_STYLE} /></div>
      <p className={styles.eyebrow}>Florida Experiences Editorial Index</p>
      <h1 className={styles.title}>Why locals go: Florida places worth the trip</h1>
      <p className={styles.lede}>
        The restaurants, bars and local spots that Florida guides keep recommending, rewritten in plain words with what to order, an insider tip and how to get a table. We only show a place once its own website confirms it is open, where it is and when.
      </p>
      <p className={styles.meta}>Updated {updatedText(EDITORIAL_INDEX_UPDATED)}. {cards.length} places shown so far, with more added as each one is checked.</p>
      <div className={styles.shareRow}>
        <ShareButton url={pageShareUrl("/why-locals-go")} title={TITLE} text={DESCRIPTION} tone="dark" event="page_share" meta={{ surface: "editorial_index" }} />
      </div>
      {hero ? (
        <figure className={styles.hero}>
          <LicensedPhoto src={hero.photo.src} alt={hero.photo.alt} width={hero.photo.width} height={hero.photo.height} sizes="(max-width: 1080px) calc(100vw - 36px), 1044px" className={styles.heroImg} style={{ objectPosition: hero.photo.position }} priority />
          <PhotoCredit photo={hero.photo} />
        </figure>
      ) : null}
      {guides.length ? (
        <section className={styles.section} aria-labelledby="ei-guides">
          <h2 id="ei-guides" className={styles.h2}>Guides</h2>
          <ul className={styles.guideLinks}>
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={guidePath(g)}>
                  {guideTitle(g).replace(/ \(2026\)$/, "").replace(/: Why Locals Go$/, "")}
                  <small>{guideVenues(g).length} places</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className={styles.section} aria-labelledby="ei-browse">
        <h2 id="ei-browse" className={styles.h2}>Browse every place</h2>
        <EditorialIndexBrowse cards={cards} categoryLabels={CATEGORY_LABELS} occasionLabels={OCCASION_LABELS} whyLabels={WHY_TAG_LABELS} />
      </section>
      <section className={styles.section} aria-labelledby="ei-explore" data-why-hub-links="">
        <h2 id="ei-explore" className={styles.h2}>Explore more Florida hubs</h2>
        <ul className={styles.guideLinks}>
          <li><Link href="/restaurants">Florida restaurants by city<small>Merit ranked dining</small></Link></li>
          <li><Link href="/things-to-do">Things to do in Florida<small>City shortlists</small></Link></li>
          <li><Link href="/compare">Florida showdowns<small>Parks, beaches &amp; cities</small></Link></li>
          <li><Link href="/florida/this-weekend">This weekend in Florida<small>Verified events</small></Link></li>
          <li><Link href="/florida/weekend">Florida weekend itineraries<small>Friday to Sunday plans</small></Link></li>
          <li><Link href="/places">Florida places directory<small>Browse by city</small></Link></li>
        </ul>
      </section>
      <section className={styles.method} aria-labelledby="ei-method">
        <h2 id="ei-method" className={styles.h2}>How we pick</h2>
        <p>We start from independent guides such as Eater, the MICHELIN Guide, Florida Go Guide and Florida Hidden Spots, and we name them under each place. A sponsored listing never moves a place up. Ratings and saves are snapshots as of Dec 2026, never added together across sites.</p>
        <p>Every place is checked against its own website for address, hours and whether it is open. MICHELIN badges appear only when the restaurant's own MICHELIN page shows them. Every photo is licensed or used with permission, and its credit sits on the photo.</p>
        <p>Read our <Link href="/editorial-policy">editorial policy</Link> and <Link href="/how-wayfind-ranks">how Wayfind ranks places</Link>. Own a featured Florida restaurant or local spot? Check eligibility for our free <Link href="/badge">Top Rated on Wayfind venue badge</Link>, or grab verified Florida data and citations on our <Link href="/press">press page</Link> and <Link href="/embed">embeddable data cards</Link>.</p>
      </section>
    </article>
  );
}
