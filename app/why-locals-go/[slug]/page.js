// /why-locals-go/[slug] — one guide page of the Florida Experiences Editorial
// Index: city lists, Old Florida, Eater approved, seen in several guides,
// neighborhood guides and the MICHELIN Guide Florida 2026 pages with the Gulf
// Coast booking guide. A page exists only while lib/editorialIndex.js says it
// has enough checked places (isGuidePublished); otherwise it is a 404 and stays
// out of the sitemap.
import Link from "next/link";
import { notFound } from "next/navigation";
import ReturnToWayfind from "../../components/ReturnToWayfind";
import ShareButton from "../../components/ShareButton";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import EditorialIndexCard, { Badges, PhotoCredit, SourcesLine, TipCallout } from "../../components/EditorialIndexCard";
import EditorialBookingGuide from "../../components/EditorialBookingGuide";
import LicensedPhoto from "../../components/LicensedPhoto";
import cardStyles from "../../components/EditorialIndex.module.css";
import { SITE_URL } from "../../../lib/site";
import { ORG_ID, WEBSITE_ID } from "../../../lib/brandEntity";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import {
  AS_OF_LABEL, BOOKING_TABS, EDITORIAL_INDEX_PATH, EDITORIAL_INDEX_UPDATED, MICHELIN_LABELS, PLATFORM_LABELS, POLICY_NOTE,
  bookingGuide, cardModel, guidePage, guidePath, guideTitle, guideVenues, isGuidePublished, itemListJsonLd, michelinBadge, publishedGuides,
  heroCard,
} from "../../../lib/editorialIndex.js";
import styles from "../why.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return publishedGuides().map((g) => ({ slug: g.slug }));
}

function liveGuide(slug) {
  const g = guidePage(slug);
  return g && isGuidePublished(g) ? g : null;
}

const GUIDE_META_TITLE_OVERRIDES = Object.freeze({
  "old-florida-restaurants": "Old Florida Gulf Coast Restaurants (2026) | Wayfind",
  "michelin-florida-2026-gulf-coast": "MICHELIN Guide Florida 2026: Gulf Coast Booking | Wayfind",
});

function metaTitleFor(g) {
  const title = guideTitle(g);
  if (title.length <= 60) return title;
  if (GUIDE_META_TITLE_OVERRIDES[g.slug]) return GUIDE_META_TITLE_OVERRIDES[g.slug];
  return fitSeoTitle([
    title.replace(/: Why Locals Go/, ""),
    title.replace(/ \(2026\)$/, ""),
    title,
  ], { budget: 50 });
}

function describe(g, count) {
  const full = `${g.intro} ${count} places, each checked against its own website.`;
  if (full.length <= 155) return full;
  const medium = `${g.intro} ${count} checked places.`;
  if (medium.length <= 155) return medium;
  const tight = `${g.intro} ${count} checked spots.`;
  if (tight.length <= 155) return tight;
  const firstSentence = (String(g.intro || "").match(/^.*?[.!?](?:\s|$)/) || [String(g.intro || "")])[0].trim();
  const short = `${firstSentence} ${count} places, each checked against its own website.`;
  if (short.length <= 155) return short;
  return `${firstSentence} ${count} verified Florida places.`.slice(0, 155).replace(/\s+\S*$/, "");
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const g = liveGuide(slug);
  if (!g) return { title: "Not found", robots: { index: false, follow: false } };
  const title = metaTitleFor(g);
  const heading = guideTitle(g);
  const description = describe(g, guideVenues(g).length);
  const url = SITE_URL + guidePath(g);
  const og = SITE_URL + "/api/og?t=" + encodeURIComponent(heading.replace(/ \(2026\)$/, ""));
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: { title, description, url, siteName: "Wayfind", type: "article", images: [{ url: og, width: 1200, height: 630, alt: heading }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

const BACK_STYLE = { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 13, fontWeight: 700, color: "#9aa6b3", textDecoration: "none" };
const TIER_GROUP = { "one-star": "MICHELIN Stars", "two-star": "MICHELIN Stars", "three-star": "MICHELIN Stars", "bib-gourmand": "Bib Gourmand", selected: "Selected by the MICHELIN Guide" };
const UNCONFIRMED_GROUP = "Also on the 2026 list";

function updatedText(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function group(items, keyOf) {
  const out = [];
  for (const it of items) {
    const k = keyOf(it);
    const last = out[out.length - 1];
    if (last && last.key === k) last.items.push(it); else out.push({ key: k, items: [it] });
  }
  return out;
}

function ListingItem({ card }) {
  return (
    <li className={cardStyles.listItem} id={card.id}>
      <p className={cardStyles.eyebrow}>{card.cuisine ? `${card.cuisine} · ` : ""}{card.city}</p>
      <h3>{card.name}</h3>
      <Badges card={card} />
      {card.whyLocalsGo ? <p className={cardStyles.order}>{card.whyLocalsGo}</p> : null}
      {card.recommend.length ? <p className={cardStyles.order}><strong>What to order:</strong> {card.recommend.join(", ")}</p> : null}
      <TipCallout card={card} />
      {card.whyItsHere ? <p className={cardStyles.whyHere}><strong>{"Why it's here:"}</strong> {card.whyItsHere}</p> : null}
      {card.address ? <p className={cardStyles.address}>{card.address}</p> : null}
      <div className={cardStyles.actions}>
        {card.booking ? <a className={cardStyles.bookBtn} href={card.booking.url} target="_blank" rel="noopener nofollow">Book or plan a visit</a> : null}
        {card.officialUrl ? <a className={cardStyles.siteBtn} href={card.officialUrl} target="_blank" rel="noopener nofollow">Hours and menu</a> : null}
      </div>
      <SourcesLine card={card} />
    </li>
  );
}

function bookingRows(venues) {
  const bg = bookingGuide(venues);
  return bg.closed.map(({ r, b }) => {
    const badge = michelinBadge(r);
    // Booking guide badges: Stars and Bib Gourmand only (owner Phase 3G).
    const show = badge && badge.tier !== "selected" ? { label: MICHELIN_LABELS[badge.tier], url: badge.url } : null;
    return { id: r.id, name: r.name, city: r.city, badge: show, lines: b.lines, url: b.url, platformKey: b.platformKey, walkInsOk: b.walkInsOk, booksAhead30: b.booksAhead30, closedDays: b.closedDays, parking: b.parking, section: b.section };
  });
}

export default async function Page({ params }) {
  const { slug } = await params;
  const g = liveGuide(slug);
  if (!g) notFound();
  const venues = guideVenues(g);
  const cards = venues.map(cardModel);
  const title = guideTitle(g);
  const url = SITE_URL + guidePath(g);
  const hero = heroCard(cards, { cardsShowPhotos: g.kind !== "michelin" });
  const rows = g.kind === "michelin" && g.slug.endsWith("gulf-coast") ? bookingRows(venues) : [];
  const graph = [
    { "@type": "CollectionPage", "@id": url, url, name: title, description: describe(g, venues.length), dateModified: EDITORIAL_INDEX_UPDATED, isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORG_ID }, mainEntity: itemListJsonLd(title, venues, SITE_URL) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Why locals go", item: SITE_URL + EDITORIAL_INDEX_PATH },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ] },
  ];
  if (rows.length) {
    for (const t of BOOKING_TABS.slice(0, 4)) {
      const inTab = venues.filter((r) => rows.some((x) => x.id === r.id && x.section === t.key));
      if (inTab.length) graph.push(itemListJsonLd(`How to get a table: ${t.label}`, inTab, SITE_URL));
    }
  }
  const schema = { "@context": "https://schema.org", "@graph": graph };
  const others = publishedGuides().filter((x) => x.slug !== g.slug);
  const sections = g.kind === "michelin"
    ? group(cards, (c) => (c.michelin ? TIER_GROUP[c.michelin.tier] : UNCONFIRMED_GROUP))
    : g.groupBy === "city" ? group([...cards].sort((a, b) => a.city.localeCompare(b.city)), (c) => c.city) : [{ key: null, items: cards }];

  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <div className={styles.backRow}><ReturnToWayfind style={BACK_STYLE} /></div>
      <p className={styles.eyebrow}><Link href={EDITORIAL_INDEX_PATH} style={{ color: "inherit", textDecoration: "none" }}>Why locals go</Link></p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lede}>{g.intro}</p>
      <p className={styles.meta}>Updated {updatedText(EDITORIAL_INDEX_UPDATED)}. {cards.length} places, each checked against its own website.</p>
      <div className={styles.shareRow}>
        <ShareButton url={pageShareUrl(`/why-locals-go/${g.slug}`)} title={title} text={g.intro} tone="dark" event="page_share" meta={{ surface: "editorial_index_guide", guide: g.slug }} />
      </div>
      {hero ? (
        <figure className={styles.hero}>
          <LicensedPhoto src={hero.photo.src} alt={hero.photo.alt} width={hero.photo.width} height={hero.photo.height} sizes="(max-width: 1080px) calc(100vw - 36px), 1044px" className={styles.heroImg} style={{ objectPosition: hero.photo.position }} priority />
          <PhotoCredit photo={hero.photo} />
        </figure>
      ) : null}

      {rows.length ? (
        <EditorialBookingGuide
          tabs={BOOKING_TABS}
          rows={rows}
          cities={[...new Set(rows.map((r) => r.city))].sort()}
          platforms={[...new Set(rows.map((r) => r.platformKey))].map((k) => ({ key: k, label: PLATFORM_LABELS[k] }))}
          asOf={AS_OF_LABEL}
          policyNote={POLICY_NOTE}
          updatedLabel={`As of ${updatedText(EDITORIAL_INDEX_UPDATED)}`}
        />
      ) : null}

      {sections.map((s) => (
        <section key={s.key || "all"} className={styles.section}>
          {s.key ? <h2 className={styles.h2}>{s.key}</h2> : null}
          {g.kind === "michelin" ? (
            <ul className={cardStyles.listing}>{s.items.map((c) => <ListingItem key={c.id} card={c} />)}</ul>
          ) : (
            <div className={cardStyles.grid}>{s.items.map((c, i) => <EditorialIndexCard key={c.id} card={c} headingLevel={s.key ? 3 : 2} priority={!hero && i === 0} />)}</div>
          )}
        </section>
      ))}
      {g.note ? <p className={styles.note}>{g.note}</p> : null}
      {g.kind === "michelin" ? <p className={styles.note}>MICHELIN badges show only where the restaurant's own MICHELIN Guide page confirms them. Places under "{UNCONFIRMED_GROUP}" appear on the guide's Florida list, and we have not yet read their own pages. {POLICY_NOTE}</p> : null}

      {others.length ? (
        <section className={styles.section} aria-labelledby="ei-more">
          <h2 id="ei-more" className={styles.h2}>More local guides</h2>
          <ul className={styles.guideLinks}>
            {others.map((o) => <li key={o.slug}><Link href={guidePath(o)}>{guideTitle(o).replace(/ \(2026\)$/, "").replace(/: Why Locals Go$/, "")}<small>{guideVenues(o).length} places</small></Link></li>)}
          </ul>
        </section>
      ) : null}
      <section className={styles.section} aria-labelledby="ei-city-hubs" data-why-guide-links="">
        <h2 id="ei-city-hubs" className={styles.h2}>Keep exploring Florida</h2>
        <ul className={styles.guideLinks}>
          {g.slug.includes("tampa") ? (
            <>
              <li><Link href="/restaurants/tampa">Best restaurants in Tampa<small>Merit ranked shortlist</small></Link></li>
              <li><Link href="/things-to-do/tampa">Things to do in Tampa<small>Local picks</small></Link></li>
            </>
          ) : (
            <>
              <li><Link href="/restaurants/tampa">Tampa restaurants<small>Merit ranked shortlist</small></Link></li>
              <li><Link href="/restaurants/sarasota">Sarasota restaurants<small>Merit ranked shortlist</small></Link></li>
              <li><Link href="/restaurants/st-petersburg">St. Petersburg restaurants<small>Merit ranked shortlist</small></Link></li>
            </>
          )}
          <li><Link href="/restaurants">All Florida restaurants<small>By city</small></Link></li>
          <li><Link href="/compare">Florida showdowns<small>Parks, beaches &amp; cities</small></Link></li>
          <li><Link href="/florida/this-weekend">This weekend in Florida<small>Verified events</small></Link></li>
        </ul>
      </section>
      <section className={styles.method}>
        <p>Sources are named under each place. Sponsored listings never move a place up. Ratings are snapshots as of Dec 2026. Read our <Link href="/editorial-policy">editorial policy</Link>, check a featured venue&rsquo;s <Link href="/badge">Top Rated badge</Link>, or cite Wayfind data via our <Link href="/press">press desk</Link>.</p>
      </section>
    </article>
  );
}
