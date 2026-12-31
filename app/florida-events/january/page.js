import { SITE_URL } from "../../../lib/site";
import SeasonalEditorialPage from "../../components/SeasonalEditorialPage";
import ShareButton from "../../components/ShareButton";
import NewYearsEveListings, { NyeListingNote } from "../../components/NewYearsEveListings";
import { ValentinesFaq } from "../../components/ValentinesListings";
import { guideContextPhoto } from "../../../lib/guideContextPhotos.js";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { januaryPageModel } from "../../../lib/floridaMonthEventsData";
import {
  JANUARY_PATH, JANUARY_SURFACE, januaryDescription, januaryFaq, januaryFaqSchema, januaryKeyDates,
  januaryQuickSummary, januarySearchTitle, januaryTableRows, januaryTitle, januaryYear,
} from "../../../lib/floridaMonthEvents";
import styles from "../../guides/guides.module.css";

// /florida-events/january (SEO engine 2026-12-23, lib/floridaMonthEvents.js): every
// verified Florida event in the coming January, by area, with each event's own
// ticket button. Per request from the hourly cached curated list: a build-time
// read is a deliberate skip and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + JANUARY_PATH;

export async function generateMetadata() {
  const model = await januaryPageModel();
  const title = januaryTitle(model.year);
  const description = januaryDescription(model);
  const og = SITE_URL + "/api/og?t=" + encodeURIComponent(title);
  return {
    title: januarySearchTitle(model.year),
    description,
    alternates: { canonical: URL_ },
    // A thin January (a year out, before the event team has dated it) is not offered to search engines.
    robots: model.indexable
      ? { index: true, follow: true, googleBot: { "max-image-preview": "large" } }
      : { index: false, follow: true },
    openGraph: { title, description, url: URL_, type: "website", siteName: "Wayfind", images: [{ url: og, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

const MORE_LINKS = [
  { href: "/new-years-in-florida", label: "New Year's Eve in Florida: fireworks and countdowns" },
  { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
  { href: "/festivals-in-florida", label: "Festivals in Florida 2027" },
  { href: "/spring-break-in-florida", label: "Spring break 2027 in Florida" },
  { href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 in Tampa: dates, route and parking" },
  { href: "/florida/this-weekend", label: "This weekend in Florida, city by city" },
  { href: "/florida-events", label: "Every upcoming Florida event, checked against official sources" },
];

export default async function Page() {
  const model = await januaryPageModel();
  const y = model.year ?? januaryYear(siteTodayStr());
  const title = januaryTitle(y);
  const description = januaryDescription(model);
  const hero = guideContextPhoto("florida-events-january", { name: title }, { title, region: "Florida", contextLocations: ["Tampa"] }, { topic: "city-tampa" });
  const faq = januaryFaq(model);
  const tableRows = januaryTableRows(model);
  const keyDates = januaryKeyDates(model);
  const free = model.starting.filter((c) => c.price === "Free").length;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Florida Events", item: SITE_URL + "/florida-events" },
      { "@type": "ListItem", position: 3, name: `Florida Events in January ${y}`, item: URL_ },
    ],
  };
  // Names and links only: each event page carries its own Event markup.
  const listed = model.events.filter((c) => c.detailHref);
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Florida events in January ${y}`,
    url: URL_,
    numberOfItems: listed.length,
    itemListElement: listed.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: SITE_URL + c.detailHref })),
  };
  const schema = [breadcrumbs, ...(faq.length ? [januaryFaqSchema(faq)] : []), ...(listed.length ? [itemList] : [])];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <SeasonalEditorialPage
      title={title} region="Florida" image={hero}
      facts={{ when: `January 1 to 31, ${y}`, cost: free ? `${free} free events, the rest priced by event` : "Prices vary by event", audience: "Locals and visitors planning a January outing" }}
      summary={<>
        <section className={styles.q1Answer} data-q1-answer-box="" aria-label="Quick answer">
          <strong>Quick answer</strong>
          <p>{januaryQuickSummary(model)}</p>
        </section>
        <p>Every date below was checked against the organizer&rsquo;s own site. Pick your part of Florida, then open an event for times, parking and tickets.</p>
      </>}
      jumpHref="#jan-listings" jumpLabel="See January events"
      actions={<ShareButton url={pageShareUrl("/florida-events/january")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: JANUARY_SURFACE }} />}
    >
      <div data-january-hub="">
        {tableRows.length ? (
          <section className={styles.section} aria-labelledby="jan-by-area">
            <div className={styles.sectionHead}>
              <h2 id="jan-by-area">January {y} in Florida by area</h2>
              <span>Jan 1 to 31, {y}</span>
            </div>
            <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
              <table className={styles.q1Table} data-q1-table="">
                <caption className={styles.q1SrOnly}>Florida events in January {y} by area</caption>
                <thead>
                  <tr>
                    <th scope="col">Florida area</th>
                    <th scope="col">Events</th>
                    <th scope="col">Free</th>
                    <th scope="col">First up</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row"><a href={row.href}>{row.label}</a></th>
                      <td>{row.events}</td>
                      <td>{row.free}</td>
                      <td>{row.first}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        {keyDates.length ? (
          <section className={styles.section} aria-labelledby="jan-key-dates">
            <div className={styles.sectionHead}><h2 id="jan-key-dates">Big January dates</h2></div>
            <ul className={styles.relatedLinks} data-january-key-dates="">
              {keyDates.map((d) => <li key={d.id}>
                <strong>{d.label}:</strong>{" "}
                {d.cards.slice(0, 4).map((c, i) => <span key={c.key}>{i ? ", " : ""}{c.detailHref ? <a href={c.detailHref}>{c.name}</a> : c.name}{c.city ? ` (${c.city})` : ""}</span>)}
                {d.cards.length > 4 ? ` and ${d.cards.length - 4} more below` : ""}
              </li>)}
            </ul>
          </section>
        ) : null}
        <NewYearsEveListings
          model={model} regionLinks={false} surface={JANUARY_SURFACE} id="jan-listings" note={false}
          heading={(r) => <>January {y} events in {r.label}</>}
        />
        <NyeListingNote />
        {faq.length ? (
          <section className={styles.section} aria-labelledby="jan-faq">
            <div className={styles.sectionHead}><h2 id="jan-faq">Florida in January: common questions</h2></div>
            <ValentinesFaq faq={faq} />
          </section>
        ) : null}
        <section className={styles.section} aria-labelledby="jan-more">
          <div className={styles.sectionHead}><h2 id="jan-more">More ways to plan</h2></div>
          <ul className={styles.relatedLinks}>
            {MORE_LINKS.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
          </ul>
        </section>
      </div>
    </SeasonalEditorialPage>
  </>;
}
