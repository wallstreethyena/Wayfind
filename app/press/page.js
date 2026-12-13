import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import PressCopySnippet from "../components/PressCopySnippet";
import EventSubmitKitClient from "../components/EventSubmitKitClient";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { holidayReportData } from "../../lib/holidayReportData";
import { lightsIndexData } from "../../lib/lightsIndexData";
import { HOLIDAY_REPORT_CSV_PATH, HOLIDAY_REPORT_JSON_PATH, HOLIDAY_REPORT_PATH, HOLIDAY_REPORT_TITLE } from "../../lib/holidayReport";
import { LIGHTS_INDEX_CSV_PATH, LIGHTS_INDEX_JSON_PATH, LIGHTS_INDEX_PATH, LIGHTS_INDEX_TITLE } from "../../lib/lightsIndex";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_JSON_PATH,
  FREE_INDEX_PATH,
  FREE_INDEX_TITLE,
  freeThingsCitationCard,
  freeThingsDatasetNode,
  freeThingsIndexModel,
} from "../../lib/freeThingsIndex2027";
import { BADGE_HUB_PATH } from "../../lib/topRatedBadge";
import { EMBED_HUB_PATH } from "../../lib/trustEmbed";
import {
  PRESS_BRAND_ASSETS,
  PRESS_DESCRIPTION,
  PRESS_EMAIL,
  PRESS_FLORIDA_RESOURCES,
  PRESS_PATH,
  PRESS_TITLE,
  REPORTS_PATH,
  buildCitationSnippets,
  buildOrganizerMailto,
  buildTransparencyBadges,
  pressFactSheet,
  pressPageSchema,
} from "../../lib/pressResource";
import styles from "./press.module.css";

// Live verified data comes from the same cached Christmas & Lights Index reads
// that /reports/florida-holiday-events-2026 and /christmas-in-florida share.
// Build time reads are skipped by design, so render per request.
export const dynamic = "force-dynamic";

const PAGE_URL = SITE_URL + PRESS_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Wayfind Press & Local Organizers");

export const metadata = {
  title: PRESS_TITLE,
  description: PRESS_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: PRESS_TITLE,
    description: PRESS_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "website",
    images: [{ url: OG_URL, width: 1200, height: 630, alt: "Wayfind Press & Local Organizers" }],
  },
  twitter: {
    card: "summary_large_image",
    title: PRESS_TITLE,
    description: PRESS_DESCRIPTION,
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
  const transparencyBadges = buildTransparencyBadges({ surface: "press", asOf: facts.asOf });
  const freeIndex = freeThingsIndexModel();
  const freeCite = freeThingsCitationCard(freeIndex, { siteUrl: SITE_URL, includeDate: Boolean(today) });
  const snippets = [freeCite, ...buildCitationSnippets({ siteUrl: SITE_URL, today, holidayModel, lightsModel })];
  const baseSchema = pressPageSchema({ siteUrl: SITE_URL, today, description: PRESS_DESCRIPTION });
  const schema = {
    ...baseSchema,
    "@graph": baseSchema["@graph"].map((node) => {
      if (node["@type"] === "DataCatalog" && Array.isArray(node.dataset)) {
        return {
          ...node,
          dataset: [freeThingsDatasetNode(SITE_URL, today ? freeIndex.asOf : null), ...node.dataset],
        };
      }
      return node;
    }),
  };

  const submitHref = buildOrganizerMailto("submit");
  const pressHref = buildOrganizerMailto("press");

  return (
    <article className={`${styles.page} wf-page-canvas`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
      </div>

      <p className={styles.eyebrow}>Press, Media &amp; Local Organizers</p>
      <h1 className={styles.title}>Florida local data, free event listings, and press resources</h1>
      <p className={styles.lede}>
        Wayfind tracks verified Florida holiday events, parades, light displays, beaches, and local venues across the state. Reporters, tourism boards, chambers of commerce, and local event organizers can cite our daily updated datasets, request free event listing updates, and download official brand files here.
      </p>
      {facts.asOf ? (
        <p className={styles.meta}>
          Verified snapshot as of <strong>{facts.asOf}</strong>. Press and organizer desk:{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
            {PRESS_EMAIL}
          </a>
        </p>
      ) : (
        <p className={styles.meta}>
          Press and organizer desk:{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
            {PRESS_EMAIL}
          </a>
        </p>
      )}

      <div className={styles.actions}>
        <a className={styles.btnPrimary} href={submitHref}>
          Submit or update an event (free)
        </a>
        <a className={styles.btnOutline} href={pressHref}>
          Press or data inquiry
        </a>
        <a className={styles.btnOutline} href={EMBED_HUB_PATH}>
          Embed Florida data cards
        </a>
        <ShareButton
          url={pageShareUrl("/press")}
          title={PRESS_TITLE}
          text={PRESS_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "press_resource" }}
        />
      </div>

      <ul className={styles.trustStrip} aria-label="Editorial methodology and update transparency" data-methodology-transparency="">
        {transparencyBadges.map((badge) => (
          <li key={badge.id} className={styles.trustPill}>
            <span className={styles.trustLabel}>{badge.label}</span>
            <span className={styles.trustValue}>{badge.value}</span>
          </li>
        ))}
      </ul>

      <section className={styles.mediaCard} id="media-desk" aria-labelledby="media-desk-h" data-media-contact-card="">
        <p className={styles.cardKicker}>Verified Journalist &amp; Media Desk</p>
        <h2 id="media-desk-h" className={styles.cardTitle}>Direct contact for Florida reporters, editors, and producers</h2>
        <p className={styles.cardBody}>
          Every dataset below is computed daily from Wayfind&rsquo;s verified Florida organizer listings and reviewed by the Wayfind team under founder <strong>Gabriel Pereira</strong>. Email{" "}
          <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>{PRESS_EMAIL}</a>{" "}
          for city level cuts, organizer confirmation notes, or on the record background.
        </p>
        <div className={styles.cardActions}>
          <a className={styles.tapLink} href={pressHref}>
            Email press desk ({PRESS_EMAIL})
          </a>
          <a className={styles.tapLink} href={FREE_INDEX_JSON_PATH} target="_blank" rel="noopener">
            2027 Free Things JSON
          </a>
          <a className={styles.tapLink} href={HOLIDAY_REPORT_JSON_PATH} target="_blank" rel="noopener">
            Holiday events JSON
          </a>
          <a className={styles.tapLink} href={LIGHTS_INDEX_JSON_PATH} target="_blank" rel="noopener">
            Lights index JSON
          </a>
          <a className={styles.tapLink} href={EMBED_HUB_PATH}>
            Embed data cards
          </a>
          <a className={styles.tapLink} href="/editorial-policy#corrections">
            Corrections policy
          </a>
        </div>
      </section>

      <section className={styles.section} id="fact-sheet" aria-labelledby="fact-sheet-h">
        <h2 id="fact-sheet-h">Florida Holiday Data Fact Sheet</h2>
        <p className={styles.sub}>
          Every figure below is computed directly from Wayfind&rsquo;s verified Florida event listings and updated daily. Full counts and CSV downloads are published in our{" "}
          <a className={styles.link} href={REPORTS_PATH}>
            Florida Data Reports hub
          </a>
          .
        </p>

        {facts.hasData ? (
          <>
            <ul className={styles.stats} aria-label="Verified Florida holiday data snapshot">
              {facts.stats.map((s) => (
                <li key={s.id} className={styles.stat}>
                  <span className={styles.statValue}>{s.value}</span>
                  <span className={styles.statLabel}>{s.label}</span>
                </li>
              ))}
            </ul>

            {facts.busiestSummary || facts.nye ? (
              <p className={styles.meta}>
                {facts.busiestSummary ? (
                  <>
                    Busiest upcoming day: <strong>{facts.busiestSummary}</strong>.{" "}
                  </>
                ) : null}
                {facts.nye ? (
                  <>
                    New Year&rsquo;s Eve tracked separately: <strong>{facts.nye.total}</strong> plans across {facts.nye.areas} Florida areas ({facts.nye.free} free).
                  </>
                ) : null}
              </p>
            ) : null}

            {facts.findings.length ? (
              <ul className={styles.findings}>
                {facts.findings.map((f) => (
                  <li key={f.id} className={styles.finding}>
                    {f.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className={styles.notice}>
            Live Florida event counts are refreshing right now. You can browse current verified schedules on{" "}
            <a className={styles.link} href="/christmas-in-florida">
              Christmas in Florida
            </a>{" "}
            or download the latest reports from the{" "}
            <a className={styles.link} href={REPORTS_PATH}>
              Florida Data Reports hub
            </a>
            .
          </p>
        )}

        <div className={styles.card} style={{ marginTop: 18 }}>
          <p className={styles.cardKicker}>Featured 2027 Dataset &middot; CSV, JSON &amp; Embed Cards</p>
          <h3 className={styles.cardTitle}>{FREE_INDEX_TITLE}</h3>
          <p className={styles.cardBody}>
            Verified city by city rankings of Florida&rsquo;s best cities for free things to do: {freeIndex.totalFree} free experiences across {freeIndex.cityCount} cities ({freeIndex.statewideFreeSharePct}% of priced listings free; {freeIndex.totalFreePlaces} permanent places and {freeIndex.totalFreeEvents} community events).
          </p>
          <div className={styles.cardActions}>
            <a className={styles.tapLink} href={FREE_INDEX_PATH}>
              Read 2027 index
            </a>
            <a className={styles.tapLink} href={FREE_INDEX_CSV_PATH} download>
              Download CSV
            </a>
            <a className={styles.tapLink} href={FREE_INDEX_JSON_PATH} target="_blank" rel="noopener">
              JSON API
            </a>
            <a className={styles.tapLink} href={EMBED_HUB_PATH}>
              Embed city stat card
            </a>
          </div>
        </div>

        <div className={styles.grid2} style={{ marginTop: 14 }}>
          <div className={styles.card}>
            <p className={styles.cardKicker}>Dataset &middot; CSV &amp; JSON</p>
            <h3 className={styles.cardTitle}>{HOLIDAY_REPORT_TITLE}</h3>
            <p className={styles.cardBody}>
              Counts of verified Florida holiday events by region, city, category, price status, and day, computed daily from Wayfind&rsquo;s listings.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={HOLIDAY_REPORT_PATH}>
                Read report
              </a>
              <a className={styles.tapLink} href={HOLIDAY_REPORT_CSV_PATH} download>
                Download CSV
              </a>
              <a className={styles.tapLink} href={HOLIDAY_REPORT_JSON_PATH} target="_blank" rel="noopener">
                JSON API
              </a>
            </div>
          </div>

          <div className={styles.card}>
            <p className={styles.cardKicker}>Dataset &middot; CSV &amp; JSON</p>
            <h3 className={styles.cardTitle}>{LIGHTS_INDEX_TITLE}</h3>
            <p className={styles.cardBody}>
              Florida holiday light displays ranked by season length, with verified counts by region, city, format, and admission status.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={LIGHTS_INDEX_PATH}>
                Read index
              </a>
              <a className={styles.tapLink} href={LIGHTS_INDEX_CSV_PATH} download>
                Download CSV
              </a>
              <a className={styles.tapLink} href={LIGHTS_INDEX_JSON_PATH} target="_blank" rel="noopener">
                JSON API
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} id="organizers" aria-labelledby="organizers-h">
        <h2 id="organizers-h">For Florida Event, Parade &amp; Tourism Organizers</h2>
        <p className={styles.sub}>
          Listing a Florida community event, holiday parade, boat parade, or seasonal festival on Wayfind is free. Rankings and calendar placement are never sold.
        </p>
        <div className={styles.grid2}>
          <div className={styles.card} id="submit-event">
            <p className={styles.cardKicker}>Free listing &amp; corrections</p>
            <h3 className={styles.cardTitle}>Verify dates, times, routes, and parking</h3>
            <p className={styles.cardBody}>
              Send your official event page URL along with confirmed dates, launch times, viewing areas, and free or ticket pricing. We verify every listing against organizer sources before publishing.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={submitHref}>
                Email event details to {PRESS_EMAIL}
              </a>
              <a className={styles.tapLink} href={EMBED_HUB_PATH}>
                Grab verified event card
              </a>
            </div>
            <EventSubmitKitClient />
          </div>

          <div className={styles.card}>
            <p className={styles.cardKicker}>Local venues &amp; restaurants</p>
            <h3 className={styles.cardTitle}>Top Rated on Wayfind badge</h3>
            <p className={styles.cardBody}>
              Florida restaurants, museums, parks, and attractions that clear the merit based Wayfind Score bar can check eligibility and grab a free zero JavaScript website badge in seconds.
            </p>
            <div className={styles.cardActions}>
              <a className={styles.tapLink} href={BADGE_HUB_PATH}>
                Find your venue badge
              </a>
              <a className={styles.tapLink} href="/places">
                Florida places directory
              </a>
              <a className={styles.tapLink} href="/how-wayfind-ranks">
                How Wayfind ranks
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} id="citations" aria-labelledby="citations-h">
        <h2 id="citations-h">Ready to Copy Citations &amp; Resource Links</h2>
        <p className={styles.sub}>
          Reporters, chambers of commerce, parade organizers, and local blogs can copy a clean HTML link or plain text citation below.
        </p>
        <div className={styles.grid2}>
          {snippets.map((item) => (
            <PressCopySnippet
              key={item.id}
              id={item.id}
              audience={item.audience}
              title={item.title}
              description={item.description}
              html={item.html}
              plainText={item.plainText}
              csvHref={item.csvPath}
              jsonHref={item.jsonPath}
            />
          ))}
        </div>
      </section>

      <section className={styles.section} id="florida-calendars" aria-labelledby="calendars-h">
        <h2 id="calendars-h">Statewide Florida Calendars &amp; Hubs</h2>
        <p className={styles.sub}>
          Permanent canonical pages designed for community calendars, visitor guides, and local roundups.
        </p>
        <ul className={styles.list}>
          {PRESS_FLORIDA_RESOURCES.map((item) => (
            <li key={item.href} className={styles.listItem}>
              <a className={styles.tapLink} href={item.href}>
                {item.label}
              </a>
              <p className={styles.cardBody}>{item.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} id="brand-assets" aria-labelledby="brand-h">
        <h2 id="brand-h">Official Brand Assets</h2>
        <p className={styles.sub}>
          Approved Wayfind logos and square marks for editorial coverage, partner mentions, and community directories. Please keep proportions intact and avoid recoloring the logo.
        </p>
        <div className={styles.grid2}>
          {PRESS_BRAND_ASSETS.map((asset) => (
            <div key={asset.id} className={styles.card}>
              <p className={styles.cardKicker}>
                {asset.format} &middot; {asset.dimensions}
              </p>
              <h3 className={styles.cardTitle}>{asset.label}</h3>
              <p className={styles.cardBody}>{asset.notes}</p>
              <p className={styles.cardMeta}>Recommended surface: {asset.background}</p>
              <div className={styles.cardActions}>
                <a className={styles.tapLink} href={asset.path} download>
                  Download {asset.format}
                </a>
                <a className={styles.tapLink} href={asset.path} target="_blank" rel="noopener">
                  Open file
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.prose}`} id="about-wayfind" aria-labelledby="about-h">
        <h2 id="about-h">About Wayfind (Boilerplate &amp; Contact)</h2>
        <p>
          Wayfind (gowayfind.com) is an AI Local Decision Engine operated by WAYFIND LLC and founded by <strong>Gabriel Pereira</strong> in Sarasota and Tampa Bay. Wayfind helps residents and visitors pick local restaurants, beaches, attractions, and verified Florida events using ratings, review depth, live hours, distance, and weather.
        </p>
        <p>
          Rankings, organic list order, and the Wayfind Score are never for sale. Paid sponsorships are clearly labeled and sit outside organic ranked lists. Ratings and review counts originate with Google and should be attributed to Google rather than Wayfind.
        </p>
        <ul>
          <li>
            Press, data requests, and event listing updates:{" "}
            <a className={styles.link} href={`mailto:${PRESS_EMAIL}`}>
              {PRESS_EMAIL}
            </a>
          </li>
          <li>
            Company background:{" "}
            <a className={styles.link} href="/about">
              About Wayfind
            </a>
          </li>
          <li>
            Editorial standards:{" "}
            <a className={styles.link} href="/editorial-policy">
              Editorial policy
            </a>{" "}
            and{" "}
            <a className={styles.link} href="/how-wayfind-ranks">
              How Wayfind ranks
            </a>
          </li>
        </ul>
      </section>
    </article>
  );
}
