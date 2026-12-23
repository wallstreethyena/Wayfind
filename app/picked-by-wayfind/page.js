import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import PickedBadgeClient from "../components/PickedBadgeClient";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { GUIDES } from "../../lib/guides";
import { STANDALONE_GUIDE_INDEX } from "../../lib/guideDedicatedRoutes";
import { BADGE_HUB_PATH } from "../../lib/topRatedBadge";
import {
  PICKED_BADGE_COPY,
  PICKED_BADGE_DESCRIPTION,
  PICKED_BADGE_PATH,
  PICKED_BADGE_TITLE,
  pickedBadgeHubSchema,
} from "../../lib/pickedByWayfind";
import styles from "../press/press.module.css";

// ISR safe public explainer. The badge generator reads the place query in the
// browser, so this page stays cacheable and never spends Google.
export const revalidate = 86400;

const PAGE_URL = SITE_URL + PICKED_BADGE_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Picked by Wayfind Badge");

export const metadata = {
  title: PICKED_BADGE_TITLE,
  description: PICKED_BADGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: PICKED_BADGE_TITLE,
    description: PICKED_BADGE_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "website",
    images: [{ url: OG_URL, width: 1200, height: 630, alt: "Picked by Wayfind Badge" }],
  },
  twitter: {
    card: "summary_large_image",
    title: PICKED_BADGE_TITLE,
    description: PICKED_BADGE_DESCRIPTION,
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

function guideSlugList() {
  const slugs = new Set(Object.keys(GUIDES || {}));
  for (const row of STANDALONE_GUIDE_INDEX) {
    if (row && row.slug) slugs.add(row.slug);
  }
  return Array.from(slugs).sort();
}

export default function Page() {
  const schema = pickedBadgeHubSchema({ siteUrl: SITE_URL, description: PICKED_BADGE_DESCRIPTION });
  const guideSlugs = guideSlugList();

  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
      </div>

      <p className={styles.eyebrow}>{PICKED_BADGE_COPY.eyebrow}</p>
      <h1 className={styles.title}>{PICKED_BADGE_COPY.h1}</h1>
      <p className={styles.lede}>{PICKED_BADGE_COPY.lede}</p>
      <p className={styles.lede}>{PICKED_BADGE_COPY.ranking}</p>

      <div className={styles.actions}>
        <ShareButton
          url={pageShareUrl("/picked-by-wayfind")}
          title={PICKED_BADGE_TITLE}
          text={PICKED_BADGE_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "picked_badge_hub" }}
        />
        <a className={styles.btnOutline} href={BADGE_HUB_PATH}>
          {PICKED_BADGE_COPY.topRatedLink}
        </a>
        <a className={styles.btnOutline} href="/how-wayfind-ranks">
          {PICKED_BADGE_COPY.ranksLink}
        </a>
      </div>

      <section className={styles.section} id="make-badge" aria-labelledby="make-badge-h">
        <h2 id="make-badge-h">{PICKED_BADGE_COPY.howTitle}</h2>
        <p className={styles.sub}>{PICKED_BADGE_COPY.howBody}</p>
        <PickedBadgeClient siteUrl={SITE_URL} guideSlugs={guideSlugs} />
      </section>

      <section className={styles.section} id="why-free" aria-labelledby="why-h">
        <h2 id="why-h">Why the badge is free</h2>
        <div className={styles.grid2}>
          <div className={styles.card}>
            <p className={styles.cardKicker}>No fee</p>
            <h3 className={styles.cardTitle}>{PICKED_BADGE_COPY.freeTitle}</h3>
            <p className={styles.cardBody}>{PICKED_BADGE_COPY.freeBody}</p>
          </div>
          <div className={styles.card}>
            <p className={styles.cardKicker}>Clear rules</p>
            <h3 className={styles.cardTitle}>{PICKED_BADGE_COPY.honestTitle}</h3>
            <p className={styles.cardBody}>{PICKED_BADGE_COPY.honestBody}</p>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="more-h">
        <h2 id="more-h">More about ranking and listings</h2>
        <p>
          Read{" "}
          <a className={styles.link} href="/how-wayfind-ranks">
            {PICKED_BADGE_COPY.ranksLink}
          </a>{" "}
          and the{" "}
          <a className={styles.link} href="/editorial-policy">
            {PICKED_BADGE_COPY.policyLink}
          </a>
          . Places that earn a top merit score can also use the{" "}
          <a className={styles.link} href={BADGE_HUB_PATH}>
            Top Rated on Wayfind badge
          </a>
          .
        </p>
      </section>
    </article>
  );
}
