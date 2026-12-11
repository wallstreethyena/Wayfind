import { SITE_URL } from "../../lib/site";
import SeasonalEditorialPage from "../components/SeasonalEditorialPage";
import ShareButton from "../components/ShareButton";
import SeasonListings from "../components/NewYearsEveListings";
import { guideContextPhoto } from "../../lib/guideContextPhotos.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { springBreakPageModel } from "../../lib/springBreakData";
import {
  SPRING_BREAK_HUB_PATH, SPRING_BREAK_SURFACE, springBreakSearchTitle,
  springBreakQuickSummary, springBreakQuickTableRows, springBreakFaq, springBreakFaqSchema,
} from "../../lib/springBreak";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";
import styles from "../guides/guides.module.css";

// 2026-11-25 (owner: "build the seasonal pages also"). Spring break pages go
// live months early so they have time to rank. Every listing is a curated
// wf_events row running between Mar 1 and Apr 11, 2027 (lib/springBreak.js),
// behind the /florida-events gates. Per request from the hourly cached list:
// a build-time read is a deliberate skip and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + SPRING_BREAK_HUB_PATH;
const title = "Spring Break in Florida 2027: Events, Festivals and Things to Do";
const description = "Plan spring break 2027 in Florida (Mar 1 to Apr 11, Easter Mar 28): verified festivals, spring training, races and family events by area.";
const intro = "Florida's spring break runs through March and into Easter week (Easter Sunday is March 28, 2027). Pick your area, then see which festivals, races and concerts land on your dates. Every event listed was checked against the organizer's own site.";
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent(title);

export const metadata = {
  title: springBreakSearchTitle("Florida"),
  description,
  alternates: { canonical: URL_ },
  robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
  openGraph: { title, description, url: URL_, type: "website", siteName: "Wayfind", images: [{ url: OG_URL, width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: [OG_URL] },
};

const LINK = { color: "#fde68a", display: "inline-flex", alignItems: "center", minHeight: 44 };
const sbHeading = (r) => "Spring break in " + r.place;
const sbSeeAll = (r) => "See " + r.label + " spring break →";

export default async function Page() {
  const model = await springBreakPageModel();
  const hero = guideContextPhoto("spring-break-in-florida", { name: title }, { title, region: "Florida" }, { topic: "springbreak" });
  const areas = model.regions.filter((r) => r.count > 0).length + (model.elsewhere.length ? 1 : 0);
  const free = model.all.filter((c) => c.price === "Free").length;
  const eventCount = model.all.length ? ` ${model.all.length} ${model.all.length === 1 ? "event" : "events"} from Mar 1 to Apr 11, 2027 across ${areas} ${areas === 1 ? "area" : "areas"}${free ? `, ${free} free` : ""}.` : "";
  const quickSummary = springBreakQuickSummary(model);
  const tableRows = springBreakQuickTableRows(model);
  const faq = springBreakFaq(model);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Spring Break in Florida 2027", item: URL_ },
    ],
  };
  const itemList = seasonItemListSchema(model.all, { siteUrl: SITE_URL, name: "Spring break 2027 events in Florida", url: URL_ });
  const schema = [breadcrumbs, springBreakFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])];
  return <SeasonalEditorialPage title={title} summary={<>
    <section className={styles.q1Answer} data-q1-answer-box="" aria-label="Quick answer">
      <strong>Quick answer</strong>
      <p>{quickSummary}</p>
    </section>
    <p>{intro + eventCount}</p>
  </>} region="Florida" image={hero}
    facts={{ when: "March 1 to April 11, 2027", cost: "Varies by event", audience: "Families and spring break visitors" }}
    jumpHref="#season-listings" jumpLabel="See spring break events"
    note="Check the event page for changes before you go. Ticket links may earn Wayfind a commission, which never affects what we list or in what order."
    leading={<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />}
    actions={<ShareButton url={pageShareUrl("/spring-break-in-florida")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: SPRING_BREAK_SURFACE }} />}>
    <div data-spring-break-hub="">
      {tableRows.length ? (
        <section className={styles.section} aria-labelledby="sb-quick-table">
          <div className={styles.sectionHead}>
            <h2 id="sb-quick-table">Spring Break 2027 in Florida by area</h2>
            <span>Mar 1 to Apr 11, 2027</span>
          </div>
          <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
            <table className={styles.q1Table} data-q1-table="">
              <caption className={styles.q1SrOnly}>Florida regions for Spring Break 2027</caption>
              <thead>
                <tr>
                  <th scope="col">Florida Area</th>
                  <th scope="col">Window</th>
                  <th scope="col">Listed Events</th>
                  <th scope="col">Free Events</th>
                  <th scope="col">Best For</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.href ? <a href={row.href}>{row.label}</a> : row.label}</th>
                    <td>{row.window}</td>
                    <td>{row.events}</td>
                    <td>{row.free}</td>
                    <td>{row.bestFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <SeasonListings model={model} surface={SPRING_BREAK_SURFACE} id="season-listings" heading={sbHeading} seeAll={sbSeeAll} note={false} />
      <section className={styles.section} aria-labelledby="sb-faq" data-q1-faq="">
        <div className={styles.sectionHead}><h2 id="sb-faq">Spring Break 2027 in Florida: common questions</h2></div>
        <div className={styles.q1FaqList}>
          {faq.map((item) => (
            <div key={item.q} className={styles.q1FaqItem}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </div>
          ))}
        </div>
      </section>
      <section className={styles.section} aria-labelledby="sb-more">
        <div className={styles.sectionHead}><h2 id="sb-more">More ways to plan</h2></div>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li><a href="/guides/sarasota-bradenton-spring-training" style={LINK}>Sarasota and Bradenton spring training 2027 (Orioles &amp; Pirates)</a></li>
          <li><a href="/guides/jupiter-west-palm-beach-spring-training" style={LINK}>Jupiter and West Palm Beach spring training 2027</a></li>
          <li><a href="/florida/weekend/florida-strawberry-festival" style={LINK}>Florida Strawberry Festival weekend in Plant City</a></li>
          <li><a href="/valentines-day-in-florida" style={LINK}>Valentine&rsquo;s Day 2027 in Florida</a></li>
          <li><a href="/compare/siesta-key-vs-anna-maria-island" style={LINK}>Compare Siesta Key vs Anna Maria Island</a></li>
          <li><a href="/compare/clearwater-beach-vs-siesta-key" style={LINK}>Compare Clearwater Beach vs Siesta Key</a></li>
          <li><a href="/compare/tampa-vs-st-petersburg" style={LINK}>Compare Tampa vs St. Petersburg</a></li>
          <li><a href="/compare/sarasota-vs-st-petersburg" style={LINK}>Compare Sarasota vs St. Petersburg</a></li>
          <li><a href="/compare/miami-beach-vs-fort-lauderdale-beach" style={LINK}>Compare Miami Beach vs Fort Lauderdale Beach</a></li>
          <li><a href="/things-to-do/tampa" style={LINK}>Things to do in Tampa</a></li>
          <li><a href="/things-to-do/sarasota" style={LINK}>Things to do in Sarasota</a></li>
          <li><a href="/restaurants/tampa" style={LINK}>Best restaurants in Tampa</a></li>
          <li><a href="/best-beaches/tampa" style={LINK}>Best beaches around Tampa Bay</a></li>
          <li><a href="/best-beaches/manatee-sarasota" style={LINK}>Best beaches in Sarasota and Manatee</a></li>
          <li><a href="/florida-events" style={LINK}>Every upcoming Florida event, checked against official sources</a></li>
        </ul>
      </section>
    </div>
  </SeasonalEditorialPage>;
}
