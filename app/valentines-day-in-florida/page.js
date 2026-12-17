import { SITE_URL } from "../../lib/site";
import SeasonalEditorialPage from "../components/SeasonalEditorialPage";
import ShareButton from "../components/ShareButton";
import SeasonalSearchHub from "../components/SeasonalSearchHub";
import ValentinesListings, { ValentinesFaq, ValentinesTopPicks } from "../components/ValentinesListings";
import { guideContextPhoto } from "../../lib/guideContextPhotos.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { seasonalSearchHub } from "../../lib/seasonalSearch";
import { valentinesPageModel } from "../../lib/valentinesData";
import {
  VALENTINES_HUB_PATH, VALENTINES_SURFACE, valentinesFaq, valentinesFaqSchema, valentinesSearchTitle,
  valentinesQuickSummary, valentinesQuickTableRows,
} from "../../lib/valentines";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";
import styles from "../guides/guides.module.css";
import { styleHtml } from "../../lib/styleHtml";
import { WF_PLACE_CARD_CSS } from "../components/css";

// 2026-11-27 (owner: "a Valentine's in Florida page ... so that we can sell
// the events"; "I want him to rank in the top"). Built months early so it has
// time to rank. It answers the whole search on one page: the date and the long
// weekend, romantic experiences to book by area, the events running Feb 12 to
// 15, 2027, where to eat, and the common questions (lib/valentines.js). Per
// request from the hourly cached lists: a build-time read is a deliberate skip
// and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + VALENTINES_HUB_PATH;
const title = "Valentine's Day in Florida 2027: Romantic Things to Do, Events and Date Ideas";
const description = "Plan Valentine's Day 2027 in Florida (Sun, Feb 14): bookable sunset cruises, Feb 12 to 15 weekend events, and top dinner cities checked by Wayfind.";
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent(title);

export const metadata = {
  title: valentinesSearchTitle("Florida"),
  description,
  alternates: { canonical: URL_ },
  robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
  openGraph: { title, description, url: URL_, type: "website", siteName: "Wayfind", images: [{ url: OG_URL, width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: [OG_URL] },
};

export default async function Page() {
  const model = await valentinesPageModel();
  const hub = seasonalSearchHub("valentines-day-in-florida");
  const hero = guideContextPhoto("valentines-day-in-florida", { name: title }, { title, region: "Florida" }, { topic: "valentines" });
  const areas = model.regions.filter((r) => r.count > 0).length;
  const free = model.events.filter((c) => c.price === "Free").length;
  const faq = valentinesFaq(model);
  const quickSummary = valentinesQuickSummary(model);
  const tableRows = valentinesQuickTableRows(model);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Valentine's Day in Florida 2027", item: URL_ },
    ],
  };
  const itemList = seasonItemListSchema(model.events, { siteUrl: SITE_URL, name: "Valentine's weekend 2027 events in Florida", url: URL_ });
  const schema = [breadcrumbs, valentinesFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])];
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <SeasonalEditorialPage
      title={title} region="Florida" image={hero}
      facts={{ when: "February 12 to 15, 2027", cost: "Prices vary by plan", audience: "Couples looking for a Florida date" }}
      summary={<>
        <section className={styles.q1Answer} data-q1-answer-box="" aria-label="Quick answer">
          <strong>Quick answer</strong>
          <p>{quickSummary}</p>
        </section>
        <p>{hub.intro}</p>
        <p>
          {model.experiences.length} romantic experiences you can book{model.events.length ? ` and ${model.events.length} events on Valentine's weekend${free ? ` (${free} free)` : ""}` : ""}, across {areas} parts of Florida. Pick your area below.
        </p>
      </>}
      jumpHref="#vday-listings" jumpLabel="See Valentine's plans"
      actions={<ShareButton url={pageShareUrl("/valentines-day-in-florida")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: VALENTINES_SURFACE }} />}
    >
      <style data-vday-card-css="" dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <div data-valentines-hub="">
        <ValentinesTopPicks cards={model.topPicks} surface={VALENTINES_SURFACE} />
        {tableRows.length ? (
          <section className={styles.section} aria-labelledby="vday-quick-table">
            <div className={styles.sectionHead}>
              <h2 id="vday-quick-table">Valentine&rsquo;s Day 2027 in Florida by area</h2>
              <span>Feb 12 to 15, 2027</span>
            </div>
            <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
              <table className={styles.q1Table} data-q1-table="">
                <caption className={styles.q1SrOnly}>Florida regions for Valentine&rsquo;s Day 2027</caption>
                <thead>
                  <tr>
                    <th scope="col">Florida Area</th>
                    <th scope="col">Bookable Tours</th>
                    <th scope="col">Weekend Events</th>
                    <th scope="col">Starting Price</th>
                    <th scope="col">Best For</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row"><a href={row.href}>{row.label}</a></th>
                      <td>{row.experiences}</td>
                      <td>{row.events}</td>
                      <td>{row.startingPrice}</td>
                      <td>{row.bestFor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        <ValentinesListings model={model} surface={VALENTINES_SURFACE} />
        <section className={styles.section} aria-labelledby="vday-faq">
          <div className={styles.sectionHead}><h2 id="vday-faq">Valentine&rsquo;s Day in Florida: common questions</h2></div>
          <ValentinesFaq faq={faq} />
        </section>
        <section className={styles.section} aria-labelledby="vday-more">
          <div className={styles.sectionHead}><h2 id="vday-more">More ways to plan</h2></div>
          <ul className={styles.relatedLinks}>
            {model.regions.filter((r) => r.hasPage).map((r) => <li key={r.id}><a href={r.path}>Valentine&rsquo;s Day in {r.label}</a></li>)}
            <li><a href="/spring-break-in-florida">Spring break 2027 in Florida</a></li>
            <li><a href="/florida/weekend/florida-state-fair-tampa">Florida State Fair weekend in Tampa</a></li>
            <li><a href="/florida/weekend/daytona-500">Daytona 500 weekend plan</a></li>
            <li><a href="/guides/sarasota-bradenton-spring-training">Sarasota and Bradenton spring training 2027</a></li>
            <li><a href="/compare/tampa-vs-st-petersburg">Compare Tampa vs St. Petersburg</a></li>
            <li><a href="/compare/sarasota-vs-st-petersburg">Compare Sarasota vs St. Petersburg</a></li>
            <li><a href="/compare/siesta-key-vs-anna-maria-island">Compare Siesta Key vs Anna Maria Island</a></li>
            <li><a href="/compare/miami-beach-vs-fort-lauderdale-beach">Compare Miami Beach vs Fort Lauderdale Beach</a></li>
            <li><a href="/things-to-do/tampa">Things to do in Tampa</a></li>
            <li><a href="/things-to-do/sarasota">Things to do in Sarasota</a></li>
            <li><a href="/florida-events">Every upcoming Florida event, checked against official sources</a></li>
          </ul>
        </section>
      </div>
      <SeasonalSearchHub slug="valentines-day-in-florida" seoOnly omitBreadcrumb />
    </SeasonalEditorialPage>
  </>;
}
