import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import BadgeLookupClient from "../components/BadgeLookupClient";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { listPrerenderIds } from "../../lib/placeIndex";
import { atlasPlaceFor } from "../../lib/atlasPlaceAllowlist";
import { guidePlaceFor } from "../../lib/guidePlaceIndex";
import { placeCity } from "../../lib/placeCity";
import { placeSegment } from "../../lib/placePaths";
import {
  BADGE_HUB_DESCRIPTION,
  BADGE_HUB_PATH,
  BADGE_HUB_TITLE,
} from "../../lib/topRatedBadge";
import { PRESS_EMAIL, PRESS_PATH, REPORTS_PATH, badgeHubSchema } from "../../lib/pressResource";
import { EMBED_HUB_PATH } from "../../lib/trustEmbed";
import styles from "../press/press.module.css";

// Server-cached 24h ISR directory lookup over Wayfind's in-repo durably
// eligible Florida places (zero Google Places spend, zero no-store Supabase
// fetches so Vercel ISR stays HIT). Individual eligibility is always verified
// live on /badge/[id] and /api/badge/[id].
export const revalidate = 86400;

const PAGE_URL = SITE_URL + BADGE_HUB_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Top Rated on Wayfind Venue Badge");

export const metadata = {
  title: BADGE_HUB_TITLE,
  description: BADGE_HUB_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: BADGE_HUB_TITLE,
    description: BADGE_HUB_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "website",
    images: [{ url: OG_URL, width: 1200, height: 630, alt: "Top Rated on Wayfind Venue Badge" }],
  },
  twitter: {
    card: "summary_large_image",
    title: BADGE_HUB_TITLE,
    description: BADGE_HUB_DESCRIPTION,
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
  const places = listPrerenderIds()
    .map((id) => {
      const atlas = atlasPlaceFor(id);
      const guide = guidePlaceFor(id);
      const name = (atlas && atlas.name) || (guide && guide.name) || null;
      if (!name) return null;
      const city = placeCity({
        address: (atlas && atlas.address) || (guide && guide.address) || null,
        guideCity: (guide && guide.city) || null,
        city: (atlas && atlas.city) || null,
      });
      return {
        id,
        segment: placeSegment(id),
        name,
        city: city || "",
        category: (atlas && atlas.category) || (guide && guide.category) || "",
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 600);

  const schema = badgeHubSchema({ siteUrl: SITE_URL, description: BADGE_HUB_DESCRIPTION });

  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
      </div>

      <p className={styles.eyebrow}>For Local Venues &amp; PR Teams</p>
      <h1 className={styles.title}>Top Rated on Wayfind website badge</h1>
      <p className={styles.lede}>
        Florida restaurants, museums, parks, attractions, and local businesses that earn a top merit based Wayfind Score can grab a free, lightweight HTML badge for their website in seconds. No sign up, no JavaScript, and never for sale.
      </p>

      <div className={styles.actions}>
        <ShareButton
          url={pageShareUrl("/badge")}
          title={BADGE_HUB_TITLE}
          text={BADGE_HUB_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "badge_hub" }}
        />
        <a className={styles.btnOutline} href={PRESS_PATH}>
          Press &amp; organizer desk
        </a>
        <a className={styles.btnOutline} href={EMBED_HUB_PATH}>
          Florida data cards &amp; embeds
        </a>
        <a className={styles.btnOutline} href="/how-wayfind-ranks">
          How Wayfind ranks
        </a>
      </div>

      <section className={styles.section} id="find-venue" aria-labelledby="find-venue-h">
        <h2 id="find-venue-h">Check if your venue qualifies</h2>
        <p className={styles.sub}>
          Search your venue name or Florida city below, or paste your Wayfind place URL to check live merit eligibility and copy your dark or light HTML embed code.
        </p>
        <BadgeLookupClient places={places} />
      </section>

      <section className={styles.section} id="how-it-works" aria-labelledby="how-h">
        <h2 id="how-h">How the merit badge works</h2>
        <div className={styles.grid2}>
          <div className={styles.card}>
            <p className={styles.cardKicker}>Merit only</p>
            <h3 className={styles.cardTitle}>Earned on verified reviews, never paid</h3>
            <p className={styles.cardBody}>
              Only indexable venues whose canonical Wayfind Score clears the top tier qualify. No business can pay to unlock a badge, and displaying the badge never changes a venue&rsquo;s ranking or Wayfind Score.
            </p>
          </div>

          <div className={styles.card}>
            <p className={styles.cardKicker}>Zero JavaScript</p>
            <h3 className={styles.cardTitle}>Fast hosted SVG for any website</h3>
            <p className={styles.cardBody}>
              Paste one clean HTML link with an SVG image sized at 220&times;80 (light or dark style). Zero third party scripts run on your website, and eligibility is automatically verified by our badge image service.
            </p>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} aria-labelledby="trust-h">
        <h2 id="trust-h">Questions, updates, and press resources</h2>
        <p>
          Need a correction to your venue hours, address, or listing page? Email{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
            {PRESS_EMAIL}
          </a>
          . Reporters, tourism boards, and local event organizers can also grab verified Florida holiday data and ready to copy citations on our{" "}
          <a className={styles.link} href={PRESS_PATH}>
            press page
          </a>{" "}
          and{" "}
          <a className={styles.link} href={REPORTS_PATH}>
            Florida data reports hub
          </a>
          .
        </p>
      </section>
    </article>
  );
}
