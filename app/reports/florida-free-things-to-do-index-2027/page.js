import ReturnToWayfind from "../../components/ReturnToWayfind";
import ShareButton from "../../components/ShareButton";
import PressCopySnippet from "../../components/PressCopySnippet";
import { SITE_URL } from "../../../lib/site";
import { siteTodayStr } from "../../../lib/siteTime";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import {
  FREE_INDEX_CSV_PATH,
  FREE_INDEX_DESCRIPTION,
  FREE_INDEX_JSON_PATH,
  FREE_INDEX_META_TITLE,
  FREE_INDEX_PATH,
  FREE_INDEX_PUBLISHED,
  FREE_INDEX_TITLE,
  freeCategoryLabel,
  freeThingsCitationCard,
  freeThingsIndexSchema,
  freeThingsIndexSnapshot,
  reportLongDate,
} from "../../../lib/freeThingsIndex2027";
import { EMBED_HUB_PATH } from "../../../lib/trustEmbed";
import { HOLIDAY_REPORT_PATH, HOLIDAY_REPORT_TITLE } from "../../../lib/holidayReport";
import { LIGHTS_INDEX_PATH, LIGHTS_INDEX_TITLE } from "../../../lib/lightsIndex";
import { EDITORIAL_INDEX_PATH } from "../../../lib/editorialIndex";
import styles from "./freeIndex.module.css";

// ISR-safe: computes strictly from committed verified datasets with zero
// no-store network reads, keeping Vercel Edge cache HITs fast for journalists.
export const revalidate = 3600;

const PAGE_URL = SITE_URL + FREE_INDEX_PATH;
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent(FREE_INDEX_TITLE);

export const metadata = {
  title: FREE_INDEX_META_TITLE,
  description: FREE_INDEX_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    title: FREE_INDEX_TITLE,
    description: FREE_INDEX_DESCRIPTION,
    url: PAGE_URL,
    siteName: "Wayfind",
    type: "article",
    publishedTime: FREE_INDEX_PUBLISHED,
    images: [{ url: OG_URL, width: 1200, height: 630, alt: FREE_INDEX_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: FREE_INDEX_TITLE,
    description: FREE_INDEX_DESCRIPTION,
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

const TABLE_SCROLL_STYLE = {
  overflowX: "auto",
  overscrollBehaviorX: "contain",
};

function Bars({ items, labelOf, valueOf, suffix = "", max, green = false, ariaLabel }) {
  const top = Math.max(1, max ?? Math.max(...items.map(valueOf)));
  return (
    <ul className={styles.bars} aria-label={ariaLabel}>
      {items.map((item) => {
        const val = valueOf(item);
        return (
          <li className={styles.bar} key={labelOf(item)}>
            <span className={styles.barLabel}>{labelOf(item)}</span>
            <span className={styles.barTrack}>
              <span
                className={`${styles.barFill} ${green ? styles.barFillGreen : ""}`}
                style={{ width: `${Math.max(2, (val / top) * 82)}%` }}
                aria-hidden="true"
              />
              <span className={styles.barValue}>
                {val}
                {suffix}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Page() {
  const m = freeThingsIndexSnapshot();
  const checkedDay = siteTodayStr();
  const verifiedLabel = reportLongDate(m.asOf);
  const checkedLabel = reportLongDate(checkedDay);
  const schema = freeThingsIndexSchema(m, { siteUrl: SITE_URL, description: FREE_INDEX_DESCRIPTION });
  const citeCard = freeThingsCitationCard(m, { siteUrl: SITE_URL });
  const citeText = `Wayfind, "${FREE_INDEX_TITLE}," gowayfind.com${FREE_INDEX_PATH}, data as of ${verifiedLabel}.`;

  const pctAudited = (n) => (m.totalAudited ? Math.round((n / m.totalAudited) * 100) : 0);

  return (
    <article className={`${styles.page} wf-page-canvas`} data-free-index-2027="">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />

      <div className={styles.backRow}>
        <ReturnToWayfind style={BACK_STYLE} />
        <p className={styles.crumbs}>
          <a href="/reports">Florida Data Reports</a> / 2027 Free Things Index
        </p>
      </div>

      <p className={styles.eyebrow}>Wayfind Original Data Study</p>
      <h1 className={styles.title}>Florida&rsquo;s Best Cities for Free Things to Do (2027 Index)</h1>

      <div className={styles.answerBox} data-answer-summary="true" aria-label="Key findings summary">
        <p className={styles.answerKicker}>Key findings at a glance</p>
        <p className={styles.answerText}>{m.answerSummary}</p>
      </div>

      <p className={styles.meta} data-snapshot-as-of={m.asOf}>
        Frozen citable snapshot &middot; Data as of <strong>{verifiedLabel}</strong> &middot; Published {reportLongDate(FREE_INDEX_PUBLISHED)} &middot; {m.totalAudited} Florida listings audited (page checked {checkedLabel}).
      </p>

      <div className={styles.actions}>
        <ShareButton
          url={pageShareUrl("/reports/florida-free-things-to-do-index-2027")}
          title={FREE_INDEX_TITLE}
          text={FREE_INDEX_DESCRIPTION}
          tone="dark"
          event="page_share"
          meta={{ surface: "free_things_index_2027" }}
        />
        <a className={styles.btnPrimary} href={FREE_INDEX_CSV_PATH} download>
          Download full CSV
        </a>
        <a className={styles.btnOutline} href={FREE_INDEX_JSON_PATH} target="_blank" rel="noopener">
          JSON API
        </a>
        <a className={styles.btnOutline} href={EMBED_HUB_PATH}>
          Embed city stat card
        </a>
        <a className={styles.btnOutline} href="#rankings">
          City ranking table
        </a>
        <a className={styles.btnOutline} href="#cite">
          Cite this study
        </a>
      </div>

      <ul className={styles.stats} aria-label="2027 Florida Free Things Index headline numbers">
        <li className={styles.stat}>
          <span className={styles.statValue}>{m.totalFree}</span>
          <span className={styles.statLabel}>verified free things to do across Florida</span>
        </li>
        <li className={styles.stat}>
          <span className={styles.statValue}>{m.statewideFreeSharePct}%</span>
          <span className={styles.statLabel}>
            of priced attractions and events are free ({m.totalFree} of {m.totalPriced})
          </span>
        </li>
        <li className={styles.stat}>
          <span className={styles.statValue}>{m.cityCount}</span>
          <span className={styles.statLabel}>Florida cities and towns with verified free options</span>
        </li>
        <li className={styles.stat}>
          <span className={styles.statValue}>{m.totalFreePlaces}</span>
          <span className={styles.statLabel}>always free permanent places plus {m.totalFreeEvents} free events</span>
        </li>
      </ul>

      <section className={styles.section} id="rankings" aria-labelledby="rankings-h">
        <h2 id="rankings-h">Top 15 Florida Cities for Free Things to Do (2027)</h2>
        <p className={styles.sub}>
          Ranked by total verified free experiences in Wayfind&rsquo;s frozen {verifiedLabel} Florida index snapshot (permanent zero admission places plus organizer confirmed free community events). Free share is computed strictly over listings with a confirmed free or paid price status.
        </p>

        <div className={styles.tableWrap} style={TABLE_SCROLL_STYLE}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col" className={styles.num}>Rank</th>
                <th scope="col">City</th>
                <th scope="col">Region</th>
                <th scope="col" className={styles.num}>Free Total</th>
                <th scope="col" className={styles.num}>Beaches &amp; Parks</th>
                <th scope="col" className={styles.num}>Museums &amp; Culture</th>
                <th scope="col" className={styles.num}>Waterfronts &amp; Family</th>
                <th scope="col" className={styles.num}>Free Events</th>
                <th scope="col" className={styles.num}>Free Share</th>
              </tr>
            </thead>
            <tbody>
              {m.topCities.map((row) => (
                <tr key={row.city}>
                  <td className={styles.num}>
                    <span className={styles.rankPill}>#{row.rank}</span>
                  </td>
                  <td>
                    {row.hubHref ? <a href={row.hubHref}>{row.city}</a> : <strong>{row.city}</strong>}
                  </td>
                  <td className={styles.muted}>{row.region}</td>
                  <td className={styles.num}>
                    <strong>{row.freeTotal}</strong>
                  </td>
                  <td className={styles.num}>{row.beachesParks}</td>
                  <td className={styles.num}>{row.museumsCulture}</td>
                  <td className={styles.num}>{row.waterfrontsFamily}</td>
                  <td className={styles.num}>{row.freeEventCount}</td>
                  <td className={styles.num}>
                    <span className={styles.sharePill}>{row.freeSharePct}%</span>{" "}
                    <span className={styles.muted}>({row.freeTotal}/{row.pricedTotal})</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className={styles.details}>
          <summary>View all {m.cityCount} Florida cities and towns in the 2027 dataset</summary>
          <div className={styles.tableWrap} style={TABLE_SCROLL_STYLE}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" className={styles.num}>Rank</th>
                  <th scope="col">City</th>
                  <th scope="col">Region</th>
                  <th scope="col" className={styles.num}>Free Total</th>
                  <th scope="col" className={styles.num}>Free Places</th>
                  <th scope="col" className={styles.num}>Free Events</th>
                  <th scope="col" className={styles.num}>Priced Audited</th>
                  <th scope="col" className={styles.num}>Free Share</th>
                </tr>
              </thead>
              <tbody>
                {m.cities.map((row) => (
                  <tr key={row.city}>
                    <td className={styles.num}>#{row.rank}</td>
                    <td>{row.hubHref ? <a href={row.hubHref}>{row.city}</a> : row.city}</td>
                    <td className={styles.muted}>{row.region}</td>
                    <td className={styles.num}>
                      <strong>{row.freeTotal}</strong>
                    </td>
                    <td className={styles.num}>{row.freePlaceCount}</td>
                    <td className={styles.num}>{row.freeEventCount}</td>
                    <td className={styles.num}>{row.pricedTotal}</td>
                    <td className={styles.num}>{row.freeSharePct != null ? `${row.freeSharePct}%` : "Not priced"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className={styles.section} id="visuals" aria-labelledby="visuals-h">
        <h2 id="visuals-h">Visual Breakdown: Cities, Regions &amp; Free Share</h2>
        <p className={styles.sub}>
          Side by side comparison of verified free experience totals across Florida&rsquo;s top cities, ten state regions, and highest free share markets (minimum 10 verified priced listings).
        </p>

        <div className={styles.grid2}>
          <div className={styles.panel}>
            <h3>Top 10 cities by verified free total</h3>
            <Bars
              items={m.topCities.slice(0, 10)}
              labelOf={(c) => c.city}
              valueOf={(c) => c.freeTotal}
              ariaLabel="Top 10 Florida cities by verified free things to do"
            />
          </div>

          <div className={styles.panel}>
            <h3>Verified free totals by Florida region</h3>
            <Bars
              items={m.regions}
              labelOf={(r) => r.region}
              valueOf={(r) => r.freeTotal}
              green
              ariaLabel="Verified free things to do by Florida region"
            />
          </div>
        </div>

        <div className={styles.grid2} style={{ marginTop: 18 }}>
          <div className={styles.panel}>
            <h3>Highest free share cities (10+ priced listings)</h3>
            <Bars
              items={m.highShareCities}
              labelOf={(c) => `${c.city} (${c.freeTotal}/${c.pricedTotal})`}
              valueOf={(c) => c.freeSharePct}
              suffix="%"
              max={100}
              green
              ariaLabel="Florida cities with highest free share of priced listings"
            />
          </div>

          <div className={styles.panel}>
            <h3>Breakdown by experience category</h3>
            <Bars
              items={m.categories}
              labelOf={(c) => c.label}
              valueOf={(c) => c.count}
              ariaLabel="Verified free Florida experiences by category"
            />
          </div>
        </div>

        <div className={styles.panel} style={{ marginTop: 18 }}>
          <h3>Statewide price status across all {m.totalAudited} audited listings</h3>
          <div
            className={styles.split}
            role="img"
            aria-label={`${m.totalFree} verified free, ${m.totalPaid} ticketed or fee based, and ${m.totalUnpriced} unpriced listings`}
          >
            <span className={styles.freeSeg} style={{ width: `${pctAudited(m.totalFree)}%` }} />
            <span className={styles.paidSeg} style={{ width: `${pctAudited(m.totalPaid)}%` }} />
            <span className={styles.unknownSeg} style={{ width: `${pctAudited(m.totalUnpriced)}%` }} />
          </div>
          <ul className={styles.legend}>
            <li>
              <span className={`${styles.swatch} ${styles.freeSeg}`} />
              Verified free: <strong>{m.totalFree}</strong> ({m.statewideFreeSharePct}% of priced; {pctAudited(m.totalFree)}% of all audited)
            </li>
            <li>
              <span className={`${styles.swatch} ${styles.paidSeg}`} />
              Ticketed or entry fee: <strong>{m.totalPaid}</strong> ({pctAudited(m.totalPaid)}% of all audited)
            </li>
            <li>
              <span className={`${styles.swatch} ${styles.unknownSeg}`} />
              Price not published: <strong>{m.totalUnpriced}</strong> ({pctAudited(m.totalUnpriced)}% of all audited)
            </li>
          </ul>
        </div>
      </section>

      <section className={styles.section} id="highlights" aria-labelledby="highlights-h">
        <h2 id="highlights-h">Top Verified Free Highlights by Florida Metro</h2>
        <p className={styles.sub}>
          Direct links to verified zero admission beaches, public parks, nature preserves, piers, riverwalks, and free cultural stops across Florida&rsquo;s leading metros.
        </p>

        <div className={styles.metroGrid}>
          {m.topMetrosWithHighlights.map((metro) => (
            <div className={styles.metroCard} key={metro.city}>
              <div className={styles.metroHead}>
                <h3 className={styles.metroName}>
                  {metro.hubHref ? <a href={metro.hubHref}>{metro.city}</a> : metro.city}
                </h3>
                <span className={styles.sharePill}>#{metro.rank} &middot; {metro.freeTotal} free</span>
              </div>
              <p className={styles.metroMeta}>
                {metro.region} &middot; {metro.freePlaceCount} permanent free places, {metro.freeEventCount} free events ({metro.freeSharePct}% free share)
              </p>
              <ul className={styles.highlightList}>
                {metro.highlights.map((h) => (
                  <li key={`${metro.city}-${h.name}`}>
                    {h.href ? <a href={h.href}>{h.name}</a> : <strong>{h.name}</strong>}{" "}
                    <span className={styles.muted}>({freeCategoryLabel(h.category)})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} id="findings" aria-labelledby="findings-h">
        <h2 id="findings-h">Quotable Findings for Journalists &amp; Trip Planners</h2>
        <p className={styles.sub}>
          Every figure below comes from Wayfind&rsquo;s frozen {verifiedLabel} dataset snapshot and matches the open CSV row for row.
        </p>
        <ol className={styles.findings}>
          {m.findings.map((f) => (
            <li className={styles.finding} id={`finding-${f.id}`} key={f.id}>
              {f.text}
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section} id="cite" aria-labelledby="cite-h">
        <h2 id="cite-h">Cite This 2027 Florida Dataset</h2>
        <PressCopySnippet
          id={citeCard.id}
          audience={citeCard.audience}
          title={citeCard.title}
          description={citeCard.description}
          html={citeCard.html}
          plainText={citeCard.plainText}
          csvHref={citeCard.csvPath}
          jsonHref={citeCard.jsonPath}
        />
        <p className={styles.citeBox}>{citeText}</p>
        <p className={styles.sub} style={{ marginTop: 12 }}>
          Publishing a city story? Grab a free zero JavaScript SVG stat card for any of the {m.cityCount} ranked Florida cities on our{" "}
          <a className={styles.link} href={EMBED_HUB_PATH}>
            Florida data card embed generator
          </a>
          , email{" "}
          <a className={styles.link} href="mailto:hello@gowayfind.com">
            hello@gowayfind.com
          </a>{" "}
          for a regional cut, visit our{" "}
          <a className={styles.link} href="/press">
            press and local organizer page
          </a>
          , or browse every open dataset in the{" "}
          <a className={styles.link} href="/reports">
            Florida Data Reports hub
          </a>
          .
        </p>
      </section>

      <section className={`${styles.section} ${styles.prose}`} id="method" aria-labelledby="method-h">
        <h2 id="method-h">Methodology &amp; Verification Standards</h2>
        <ul>
          <li>
            <strong>Data sources audited ({m.totalAudited} total listings):</strong> Wayfind&rsquo;s verified Florida Atlas cards and admission truth records (non dining attractions and public beaches), evergreen Florida destination and beach guides, verified open non dining venues in our{" "}
            <a className={styles.link} href={EDITORIAL_INDEX_PATH}>
              Florida Experiences Editorial Index
            </a>
            , and organizer confirmed Florida community and seasonal event datasets.
          </li>
          <li>
            <strong>Strict always free rule:</strong> Only zero admission permanent places and organizer confirmed free community events count as free. Florida State Parks with per vehicle admission fees, county parks with entry fees, ticketed museums with occasional free days, arcades, tours, shopping malls, restaurants, bars, and hotels are excluded from free totals.
          </li>
          <li>
            <strong>How free share is calculated:</strong> City and statewide free share percentages use only listings with an explicit verified free or paid price status: free divided by (free plus paid). Listings without a published price ({m.totalUnpriced} statewide) are reported transparently and excluded from the denominator.
          </li>
          <li>
            <strong>Coverage transparency:</strong> Rankings measure verified listings inside Wayfind&rsquo;s Florida catalog as of {verifiedLabel}, not an exhaustive census of every municipal park in Florida. Gulf Coast cities where Wayfind maintains its deepest neighborhood Atlas coverage naturally record higher permanent park totals than markets represented primarily through regional guides and community event feeds.
          </li>
          <li>
            <strong>Editorial independence:</strong> No city, venue, or tourism board can pay to be included or ranked higher. Read{" "}
            <a className={styles.link} href="/how-wayfind-ranks">
              how Wayfind ranks
            </a>{" "}
            and our{" "}
            <a className={styles.link} href="/editorial-policy">
              editorial policy
            </a>
            .
          </li>
        </ul>
      </section>

      <section className={styles.section} id="explore" aria-labelledby="explore-h">
        <h2 id="explore-h">Explore Related Florida Data Reports, Cities &amp; Matchups</h2>
        <div className={styles.grid2}>
          <div className={styles.panel}>
            <h3>Florida data reports &amp; city hubs</h3>
            <ul className={styles.linkList}>
              <li>
                <a href={LIGHTS_INDEX_PATH}>{LIGHTS_INDEX_TITLE}: ranked light displays and free counts</a>
              </li>
              <li>
                <a href={HOLIDAY_REPORT_PATH}>{HOLIDAY_REPORT_TITLE}: statewide holiday event counts</a>
              </li>
              <li>
                <a href={EDITORIAL_INDEX_PATH}>Why Locals Go: Florida Experiences Editorial Index</a>
              </li>
              <li>
                <a href="/things-to-do/sarasota">Things to do in Sarasota, FL</a>
              </li>
              <li>
                <a href="/things-to-do/venice">Things to do in Venice, FL</a>
              </li>
              <li>
                <a href="/things-to-do/tampa">Things to do in Tampa, FL</a>
              </li>
              <li>
                <a href="/things-to-do/bradenton">Things to do in Bradenton, FL</a>
              </li>
              <li>
                <a href="/things-to-do/st-petersburg">Things to do in St. Petersburg, FL</a>
              </li>
            </ul>
          </div>

          <div className={styles.panel}>
            <h3>Florida city &amp; beach comparisons</h3>
            <ul className={styles.linkList}>
              <li>
                <a href="/compare/sarasota-vs-st-petersburg">Sarasota vs St. Petersburg: which Gulf city fits your trip</a>
              </li>
              <li>
                <a href="/compare/tampa-vs-st-petersburg">Tampa vs St. Petersburg: Riverwalk, beaches and culture</a>
              </li>
              <li>
                <a href="/compare/siesta-key-vs-anna-maria-island">Siesta Key vs Anna Maria Island: Gulf beach comparison</a>
              </li>
              <li>
                <a href="/compare/clearwater-beach-vs-siesta-key">Clearwater Beach vs Siesta Key: sand, parking and crowds</a>
              </li>
              <li>
                <a href="/compare/miami-beach-vs-fort-lauderdale-beach">Miami Beach vs Fort Lauderdale Beach: South Florida sand</a>
              </li>
              <li>
                <a href="/things-to-do/orlando">Things to do in Orlando, FL</a>
              </li>
              <li>
                <a href="/things-to-do/miami">Things to do in Miami, FL</a>
              </li>
              <li>
                <a href="/reports">All Wayfind Florida Data Reports</a>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </article>
  );
}
