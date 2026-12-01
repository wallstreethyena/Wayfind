import { notFound } from "next/navigation";
import GuideDayAction from "../../../../../components/GuideDayAction";
import EditorialStandard from "../../../../../components/EditorialStandard";
import ShareButton from "../../../../../components/ShareButton";
import { SITE_URL } from "../../../../../../lib/site.js";
import { findLocalGuide, listLocalGuides, localGuideSchema } from "../../../../../../lib/localGuides.js";
import { socialMeta } from "../../../../../../lib/socialMeta.js";
import { addressLine, appleDirectionsUrl } from "../../../../../../lib/placeWhere.js";
import styles from "../../../../guides.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return listLocalGuides().map(({ params }) => params);
}

export async function generateMetadata({ params }) {
  const guide = findLocalGuide(await params);
  if (!guide) notFound();
  return {
    title: `${guide.title} | Wayfind`,
    description: guide.summary,
    alternates: { canonical: guide.canonical },
    robots: { index: true, follow: true },
    ...socialMeta({ title: guide.title, description: guide.summary, url: guide.canonical }),
  };
}

export default async function LocalGuidePage({ params }) {
  const guide = findLocalGuide(await params);
  if (!guide) notFound();
  const first = guide.stops[0];
  const shareUrl = SITE_URL + guide.path;
  const location = (stop) => ({ ...stop, city: guide.cityName, state: guide.state });
  const sources = [...new Set([
    guide.official.url,
    ...guide.stops.flatMap(({ source, addressSource }) => [source, addressSource].filter(Boolean)),
  ])];
  const reviewed = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(guide.reviewedOn));

  return (
    <main className="wf-guide-editorial">
      <EditorialStandard
        backHref="/guides"
        backLabel="Florida guides"
        contentId="guide"
        contentSection="Walking route"
        leading={<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localGuideSchema(guide)).replace(/</g, "\\u003c") }} />}
        headerAction={<ShareButton url={shareUrl} title={guide.title} text={guide.summary} tone="dark" meta={{ surface: "local_guide", placement: "header" }} />}
        overview={
          <header id="event-overview" data-event-section="Overview" tabIndex={-1} className={`${styles.header} ${styles.localPage}`}>
            <h1>{guide.title}</h1>
            <p className={styles.lead}>{guide.summary}</p>
            <GuideDayAction slug={guide.path.slice("/guides/".length)} region={guide.cityName} action={{
              kind: "directions",
              label: "Get directions to the first stop",
              href: appleDirectionsUrl(location(first)),
              exact: true,
              place: first.name,
            }} />
          </header>
        }
        where={
          <section id="local-plan" className={`${styles.section} ${styles.localPage}`} aria-labelledby="local-plan-title" data-event-section="Plan your visit" tabIndex={-1}>
            <div className={styles.sectionHead}><h2 id="local-plan-title">Plan your visit</h2></div>
            <p>{guide.planning}</p>
            <p><a href={guide.official.url}>{guide.official.name}</a></p>
          </section>
        }
      >
        <article className={styles.localPage}>
          <section className={styles.section} aria-labelledby="local-stops">
            <div className={styles.sectionHead}><h2 id="local-stops">Stops in walking order</h2></div>
            <ol id="stops" className={styles.localStops}>
              {guide.stops.map((stop) => (
                <li key={stop.id} id={stop.id}>
                  <h3>{stop.name}</h3>
                  <p>{stop.detail}</p>
                  <a href={appleDirectionsUrl(location(stop))} aria-label={`Get directions to ${stop.name}`}>
                    {addressLine(location(stop))} {stop.postalCode}
                  </a>
                </li>
              ))}
            </ol>
          </section>
          <footer className={styles.section}>
            <p>Sources checked <time dateTime={guide.reviewedOn}>{reviewed}</time></p>
            <ul>
              {sources.map((source) => <li key={source}><a href={source}>{source === guide.official.url ? guide.official.name : new URL(source).hostname}</a></li>)}
            </ul>
          </footer>
        </article>
      </EditorialStandard>
    </main>
  );
}
