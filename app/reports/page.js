import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { holidayReportData } from "../../lib/holidayReportData";
import { lightsIndexData } from "../../lib/lightsIndexData";
import {
  HOLIDAY_REPORT_CSV_PATH,
  HOLIDAY_REPORT_JSON_PATH,
  HOLIDAY_REPORT_PATH,
  HOLIDAY_REPORT_PUBLISHED,
  HOLIDAY_REPORT_TITLE,
  reportLongDate,
  reportShortDay,
} from "../../lib/holidayReport";
import {
  LIGHTS_INDEX_CSV_PATH,
  LIGHTS_INDEX_JSON_PATH,
  LIGHTS_INDEX_PATH,
  LIGHTS_INDEX_PUBLISHED,
  LIGHTS_INDEX_TITLE,
} from "../../lib/lightsIndex";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_JSON_PATH,
  FREE_INDEX_PATH,
  FREE_INDEX_PUBLISHED,
  FREE_INDEX_TITLE,
  freeThingsDatasetNode,
  freeThingsIndexModel,
} from "../../lib/freeThingsIndex2027";
import { EMBED_HUB_PATH } from "../../lib/trustEmbed";
import {
  PRESS_EMAIL,
  PRESS_MEDIA_DESK_PATH,
  PRESS_PATH,
  PRESS_SUBMIT_PATH,
  REPORTS_DESCRIPTION,
  REPORTS_PATH,
  REPORTS_TITLE,
  buildOrganizerMailto,
  buildTransparencyBadges,
  pressFactSheet,
  reportsIndexSchema,
} from "../../lib/pressResource";
import { BADGE_HUB_PATH } from "../../lib/topRatedBadge";
import styles from "../press/press.module.css";

// Live report summaries are computed from Wayfind's verified cached datasets.
export const dynamic = "force-dynamic";

const PAGE_URL = SITE_URL + REPORTS_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Wayfind Florida Data Reports");

export const metadata = {
  title: REPORTS_TITLE,
  description: REPORTS_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: REPORTS_TITLE,
    description: REPORTS_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "website",
    images: [{ url: OG_URL, width: 1200, height: 630, alt: "Wayfind Florida Data Reports" }],
  },
  twitter: {
    card: "summary_large_image",
    title: REPORTS_TITLE,
    description: REPORTS_DESCRIPTION,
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

export default async function Page() {
  const [holidayRes, lightsRes] = await Promise.all([
    holidayReportData().catch(() => ({ ok: false, today: null })),
    lightsIndexData().catch(() => ({ ok: false, today: null })),
  ]);

  const today = holidayRes?.today || lightsRes?.today || null;
  const holidayModel = holidayRes?.ok ? holidayRes.model : null;
  const lightsModel = lightsRes?.ok ? lightsRes.model : null;

  const facts = pressFactSheet(holidayModel, lightsModel, { today });
  const transparencyBadges = buildTransparencyBadges({ surface: "reports", asOf: facts.asOf });
  const pressHref = buildOrganizerMailto("press");
  const freeIndex = freeThingsIndexModel();
  const baseSchema = reportsIndexSchema({ siteUrl: SITE_URL, today, description: REPORTS_DESCRIPTION });
  const schema = {
    ...baseSchema,
    "@graph": baseSchema["@graph"].map((node) => {
      if (node["@type"] === "CollectionPage" && node.mainEntity && Array.isArray(node.mainEntity.itemListElement)) {
        const items = [
          {
            "@type": "ListItem",
            position: 1,
            name: FREE_INDEX_TITLE,
            url: `${SITE_URL}${FREE_INDEX_PATH}`,
          },
          ...node.mainEntity.itemListElement.map((it, idx) => ({ ...it, position: idx + 2 })),
        ];
        return {
          ...node,
          mainEntity: { ...node.mainEntity, numberOfItems: items.length, itemListElement: items },
        };
      }
      if (node["@type"] === "DataCatalog" && Array.isArray(node.dataset)) {
        return {
          ...node,
          dataset: [freeThingsDatasetNode(SITE_URL, today ? freeIndex.asOf : null), ...node.dataset],
        };
      }
      return node;
    }),
  };

  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
      </div>

      <p className={styles.eyebrow}>Wayfind Research</p>
      <h1 className={styles.title}>Florida Data Reports</h1>
      <p className={styles.lede}>
        Original counts and indexes built exclusively from Wayfind&rsquo;s verified Florida event listings. Every report is recomputed daily with a free CSV download and transparent methodology for journalists, chambers, and local researchers.
      </p>
      {facts.asOf ? (
        <p className={styles.meta}>
          Data as of <strong>{facts.asOf}</strong>. Updated daily.
        </p>
      ) : null}

      <div className={styles.actions}>
        <ShareButton
          url={pageShareUrl("/reports")}
          title={REPORTS_TITLE}
          text={REPORTS_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "reports_hub" }}
        />
        <a className={styles.btnOutline} href={PRESS_PATH}>
          Press, citations &amp; organizer desk
        </a>
        <a className={styles.btnOutline} href={EMBED_HUB_PATH}>
          Embed Florida data cards
        </a>
      </div>

      <ul className={styles.trustStrip} aria-label="Editorial methodology and update transparency" data-methodology-transparency="">
        {transparencyBadges.map((badge) => (
          <li key={badge.id} className={styles.trustPill}>
            <span className={styles.trustLabel}>{badge.label}</span>
            <span className={styles.trustValue}>{badge.value}</span>
          </li>
        ))}
      </ul>

      <section className={styles.section} aria-labelledby="published-2027-h">
        <h2 id="published-2027-h">Flagship 2027 Florida Research</h2>
        <p className={styles.sub}>
          Original statewide study built exclusively from Wayfind&rsquo;s verified Florida places, guides, editorial index, and organizer confirmed community event feeds.
        </p>

        <div className={styles.card}>
          <p className={styles.cardKicker}>
            {today ? <>Published {reportLongDate(FREE_INDEX_PUBLISHED)} &middot; </> : null}Q1 2027 Open Dataset &middot; CSV &amp; JSON
          </p>
          <h3 className={styles.cardTitle}>{FREE_INDEX_TITLE}</h3>
          <p className={styles.cardBody}>
            City by city ranking of Florida&rsquo;s best destinations for free things to do across beaches, public parks, free museums and culture, walkable waterfronts, and free community events.
          </p>
          <p className={styles.cardMeta}>
            Verified snapshot: <strong>{freeIndex.totalFree}</strong> free things to do across{" "}
            <strong>{freeIndex.cityCount}</strong> Florida cities ({freeIndex.statewideFreeSharePct}% of priced listings free;{" "}
            {freeIndex.totalFreePlaces} permanent places and {freeIndex.totalFreeEvents} community events).
          </p>
          <div className={styles.cardActions}>
            <a className={styles.btnPrimary} href={FREE_INDEX_PATH}>
              Open 2027 index
            </a>
            <a className={styles.btnOutline} href={FREE_INDEX_CSV_PATH} download>
              Download CSV
            </a>
            <a className={styles.btnOutline} href={FREE_INDEX_JSON_PATH} target="_blank" rel="noopener">
              JSON API
            </a>
            <a className={styles.btnOutline} href={EMBED_HUB_PATH}>
              Embed city card
            </a>
          </div>
        </div>
      </section>

      <section className={styles.section} id="published-reports" aria-labelledby="published-h">
        <h2 id="published-h">Published 2026 Florida Reports</h2>
        <p className={styles.sub}>
          Each report excludes third party tour resellers and counts only listings verified against official organizer sources.
        </p>

        <div className={styles.grid2}>
          <div className={styles.card}>
            <p className={styles.cardKicker}>
              Published {reportLongDate(HOLIDAY_REPORT_PUBLISHED)} &middot; Updated daily
            </p>
            <h3 className={styles.cardTitle}>{HOLIDAY_REPORT_TITLE}</h3>
            <p className={styles.cardBody}>
              Statewide counts of verified Florida holiday events, parades, boat parades, markets, and shows by region, city, price status, and day, plus separate New Year&rsquo;s Eve totals.
            </p>
            {facts.holiday ? (
              <p className={styles.cardMeta}>
                Current snapshot: <strong>{facts.holiday.total}</strong> upcoming events across{" "}
                <strong>{facts.holiday.cityCount}</strong> Florida cities through {reportShortDay(facts.holiday.seasonEnd)}.
                {facts.freeShareOfPriced != null ? ` ${facts.freeShareOfPriced}% of priced events are free.` : ""}
              </p>
            ) : (
              <p className={styles.cardMeta}>Live counts refresh daily from Wayfind&rsquo;s verified holiday listings.</p>
            )}
            <div className={styles.cardActions}>
              <a className={styles.btnPrimary} href={HOLIDAY_REPORT_PATH}>
                Open full report
              </a>
              <a className={styles.btnOutline} href={HOLIDAY_REPORT_CSV_PATH} download>
                Download CSV
              </a>
              <a className={styles.btnOutline} href={HOLIDAY_REPORT_JSON_PATH} target="_blank" rel="noopener">
                JSON API
              </a>
            </div>
          </div>

          <div className={styles.card}>
            <p className={styles.cardKicker}>
              Published {reportLongDate(LIGHTS_INDEX_PUBLISHED)} &middot; Updated daily
            </p>
            <h3 className={styles.cardTitle}>{LIGHTS_INDEX_TITLE}</h3>
            <p className={styles.cardBody}>
              Every Florida holiday light display Wayfind tracks, ranked by season length with breakdowns by region, city, walk through vs drive through format, and free vs ticketed access.
            </p>
            {facts.lights ? (
              <p className={styles.cardMeta}>
                Current snapshot: <strong>{facts.lights.total}</strong> verified light displays across{" "}
                <strong>{facts.lights.cityCount}</strong> Florida cities ({facts.lights.free} free).
              </p>
            ) : (
              <p className={styles.cardMeta}>Live display rankings refresh daily from Wayfind&rsquo;s verified listings.</p>
            )}
            <div className={styles.cardActions}>
              <a className={styles.btnPrimary} href={LIGHTS_INDEX_PATH}>
                Open lights index
              </a>
              <a className={styles.btnOutline} href={LIGHTS_INDEX_CSV_PATH} download>
                Download CSV
              </a>
              <a className={styles.btnOutline} href={LIGHTS_INDEX_JSON_PATH} target="_blank" rel="noopener">
                JSON API
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} id="report-methodology" aria-labelledby="methodology-h">
        <h2 id="methodology-h">How to cite or request custom Florida counts</h2>
        <p>
          You are welcome to quote figures or embed tables from any report above with a link back to the report URL and the &ldquo;data as of&rdquo; date. Ready to copy citation snippets and official brand logos are available on our{" "}
          <a className={styles.link} href={PRESS_PATH}>
            press and local organizer page
          </a>
          .
        </p>
        <p>
          Need a regional cut for a local newsroom, chamber newsletter, or community calendar? Email{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
            {PRESS_EMAIL}
          </a>
          . Read how our editorial verification works in our{" "}
          <a className={styles.link} href="/editorial-policy">
            editorial policy
          </a>{" "}
          and{" "}
          <a className={styles.link} href="/how-wayfind-ranks">
            how Wayfind ranks
          </a>
          .
        </p>

        <div className={styles.mediaCard} data-media-contact-card="">
          <p className={styles.cardKicker}>Verified Media &amp; Organizer Desk</p>
          <h3 className={styles.cardTitle}>Request a city breakdown or verify a Florida listing</h3>
          <p className={styles.cardBody}>
            Reporters can request custom city or weekend cuts directly from our editorial desk, and Florida event organizers or venue owners can submit updates or check Top Rated badge eligibility for free.
          </p>
          <div className={styles.cardActions}>
            <a className={styles.tapLink} href={pressHref}>
              Email media desk ({PRESS_EMAIL})
            </a>
            <a className={styles.tapLink} href={PRESS_MEDIA_DESK_PATH}>
              Press &amp; media desk
            </a>
            <a className={styles.tapLink} href={PRESS_SUBMIT_PATH}>
              Submit an event update
            </a>
            <a className={styles.tapLink} href={BADGE_HUB_PATH}>
              Top Rated venue badge
            </a>
            <a className={styles.tapLink} href={EMBED_HUB_PATH}>
              Embed data cards
            </a>
          </div>
        </div>
      </section>
    </article>
  );
}
