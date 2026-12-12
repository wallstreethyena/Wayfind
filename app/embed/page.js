import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import EmbedBuilderClient from "../components/EmbedBuilderClient";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { NYE_DATE, NYE_HUB_PATH, NYE_RESEARCHED_2026, nyeRegionForCity, nyeRegionPath } from "../../lib/newYearsEve";
import { freeThingsIndexModel, FREE_INDEX_CSV_PATH, FREE_INDEX_JSON_PATH, FREE_INDEX_PATH } from "../../lib/freeThingsIndex2027";
import { BADGE_HUB_PATH } from "../../lib/topRatedBadge";
import { PRESS_EMAIL, PRESS_PATH, REPORTS_PATH, buildTransparencyBadges } from "../../lib/pressResource";
import {
  EMBED_HUB_DESCRIPTION,
  EMBED_HUB_PATH,
  EMBED_HUB_TITLE,
  embedHubSchema,
  formatIsoLongDate,
} from "../../lib/trustEmbed";
import styles from "../press/press.module.css";

// ISR-safe: computes purely from committed verified datasets with zero Google
// spend and zero per-request DB fanout.
export const revalidate = 86400;

const PAGE_URL = SITE_URL + EMBED_HUB_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Embed Florida Data Cards & Widgets");

export const metadata = {
  title: EMBED_HUB_TITLE,
  description: EMBED_HUB_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: EMBED_HUB_TITLE,
    description: EMBED_HUB_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "website",
    images: [{ url: OG_URL, width: 1200, height: 630, alt: EMBED_HUB_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: EMBED_HUB_TITLE,
    description: EMBED_HUB_DESCRIPTION,
    images: [OG_URL],
  },
};

const BACK_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  fontSize: 13,
  fontWeight: 700,
  color: "#9aa6b3",
  textDecoration: "none",
};

export default function Page() {
  const freeIndex = freeThingsIndexModel();
  const verifiedEvents = (Array.isArray(NYE_RESEARCHED_2026) ? NYE_RESEARCHED_2026 : [])
    .filter((e) => e && e.id && e.name)
    .map((e) => {
      const reg = nyeRegionForCity(e.city);
      const priceText = String(e.price || "").trim().toLowerCase();
      return {
        slug: e.id,
        name: e.name,
        city: e.city || "Florida",
        start_date: NYE_DATE,
        end_date: e.endDate || NYE_DATE,
        price_kind: !priceText ? "unannounced" : priceText === "free" || priceText.startsWith("free ") ? "free" : "paid",
        detailHref: reg ? nyeRegionPath(reg) : NYE_HUB_PATH,
      };
    });

  const cities = freeIndex.cities.map((c) => ({
    rank: c.rank,
    city: c.city,
    region: c.region,
    freeTotal: c.freeTotal,
    freePlaceCount: c.freePlaceCount,
    freeEventCount: c.freeEventCount,
    pricedTotal: c.pricedTotal,
    freeSharePct: c.freeSharePct,
    hubHref: c.hubHref || null,
  }));

  const summary = {
    asOf: freeIndex.asOf,
    totalFree: freeIndex.totalFree,
    cityCount: freeIndex.cityCount,
    statewideFreeSharePct: freeIndex.statewideFreeSharePct,
  };

  const transparencyBadges = buildTransparencyBadges({
    surface: "reports",
    asOf: formatIsoLongDate(freeIndex.asOf),
  });
  const schema = embedHubSchema({
    siteUrl: SITE_URL,
    description: EMBED_HUB_DESCRIPTION,
    today: freeIndex.asOf,
  });

  return (
    <article className={`${styles.page} wf-page-canvas`} data-embed-hub="">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
      </div>

      <p className={styles.eyebrow}>For Newsrooms, Tourism Boards &amp; Organizers</p>
      <h1 className={styles.title}>Embed verified Florida data cards and event widgets</h1>
      <p className={styles.lede} id="embed-intro">
        Drop a lightweight, zero JavaScript Florida ranking card or verified event card straight into any article, city guide, newsletter, or chamber page. Every graphic is served as a crisp self contained SVG backed by Wayfind&rsquo;s verified Florida datasets.
      </p>

      <div className={styles.actions}>
        <ShareButton
          url={pageShareUrl("/embed")}
          title={EMBED_HUB_TITLE}
          text={EMBED_HUB_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "embed_hub" }}
        />
        <a className={styles.btnOutline} href={FREE_INDEX_PATH}>
          Read 2027 Free Things Index
        </a>
        <a className={styles.btnOutline} href={BADGE_HUB_PATH}>
          Top Rated venue badge
        </a>
        <a className={styles.btnOutline} href={PRESS_PATH}>
          Press &amp; organizer desk
        </a>
      </div>

      <ul className={styles.trustStrip} aria-label="Embed data methodology and transparency" data-methodology-transparency="">
        {transparencyBadges.map((badge) => (
          <li key={badge.id} className={styles.trustPill}>
            <span className={styles.trustLabel}>{badge.label}</span>
            <span className={styles.trustValue}>{badge.value}</span>
          </li>
        ))}
      </ul>

      <section className={styles.section} id="builder" aria-labelledby="builder-h">
        <h2 id="builder-h">Interactive Florida Embed &amp; Citation Generator</h2>
        <p className={styles.sub}>
          Choose any of Florida&rsquo;s {freeIndex.cityCount} ranked cities or {verifiedEvents.length} verified events below, switch between dark and light styles, and copy ready to publish HTML, Markdown, or AP style text.
        </p>
        <EmbedBuilderClient summary={summary} cities={cities} events={verifiedEvents} />
      </section>

      <section className={styles.section} id="embed-tools" aria-labelledby="tools-h">
        <h2 id="tools-h">More Wayfind Authority &amp; Partner Kits</h2>
        <div className={styles.grid2}>
          <div className={styles.card}>
            <p className={styles.cardKicker}>Local Venues &amp; Attractions</p>
            <h3 className={styles.cardTitle}>Top Rated on Wayfind venue badge</h3>
            <p className={styles.cardBody}>
              Florida restaurants, parks, museums, and attractions that clear the merit based Wayfind Score bar can check eligibility and grab a free 220&times;80 SVG badge plus a press mention kit.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={BADGE_HUB_PATH}>
                Find your venue badge
              </a>
            </div>
          </div>

          <div className={styles.card}>
            <p className={styles.cardKicker}>Open Datasets &middot; CSV &amp; JSON</p>
            <h3 className={styles.cardTitle}>Direct machine readable Florida data</h3>
            <p className={styles.cardBody}>
              Build your own charts or interactive tables directly from Wayfind&rsquo;s open CORS JSON endpoints and RFC 4180 CSV exports, updated without sign up or paywalls.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={REPORTS_PATH}>
                Browse all reports
              </a>
              <a className={styles.tapLink} href={FREE_INDEX_CSV_PATH} download>
                2027 CSV
              </a>
              <a className={styles.tapLink} href={FREE_INDEX_JSON_PATH} target="_blank" rel="noopener">
                2027 JSON API
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} id="embed-policy" aria-labelledby="policy-h">
        <h2 id="policy-h">Usage, Attribution &amp; Editorial Independence</h2>
        <p>
          Publishers, local blogs, tourism boards, chambers of commerce, and Florida event organizers are free to embed any stat card or quote any figure with attribution back to the canonical Wayfind report or event URL.
        </p>
        <p>
          Every count comes strictly from verified organizer listings and audited Florida venue datasets. Rankings, guide picks, and the Wayfind Score are never for sale. Need a custom city breakdown, high resolution chart, or listing correction? Email{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
            {PRESS_EMAIL}
          </a>{" "}
          or read our{" "}
          <a className={styles.link} href="/editorial-policy">
            editorial policy
          </a>{" "}
          and{" "}
          <a className={styles.link} href="/how-wayfind-ranks">
            ranking principles
          </a>
          .
        </p>
      </section>
    </article>
  );
}
