import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { styleHtml } from "../../lib/styleHtml";
import { springBreakPageModel } from "../../lib/springBreakData";
import {
  SPRING_BREAK_HUB_PATH, SPRING_BREAK_SURFACE, springBreakSearchTitle,
  springBreakQuickSummary, springBreakQuickTableRows, springBreakFaq, springBreakFaqSchema,
} from "../../lib/springBreak";
import { SB_STAY_BASES, SB_STAY_SURFACE, springBreakSections, springBreakTopPicks } from "../../lib/springBreakCategories";
import { SB_BACKDROP_CSS, SB_BG_GRADIENT } from "../../lib/springBreakBackdrop";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";
import { cityStayPicks } from "../../lib/stayCities.js";
import { homesSurfaceFor } from "../../lib/stayNearby.js";
import { MAIN_AIRPORT_CODES, airportByCode } from "../../lib/airports.js";
import { HOLIDAY_TOP_PICKS_CSS } from "../../lib/holidayTopPicks";
import { STAY_NEARBY_CSS } from "../../lib/stayNearbyCss.js";
import StatewideHolidayHeader, { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "../components/StatewideHolidayHeader.js";
import StatewideHolidayQuickLinks from "../components/StatewideHolidayQuickLinks";
import { TicketCardStyles } from "../components/ChristmasTicketCard";
import { TopPicks } from "../components/ChristmasTickets";
import CommerceClickBeacon from "../components/CommerceClickBeacon";
import StayCityPicks from "../components/StayCityPicks.js";
import AirportRides from "../components/AirportRides";
import ShareButton from "../components/ShareButton";
import SpringBreakSections, { SpringBreakCategoryNav } from "./SpringBreakSections";
import theme from "./theme.module.css";
import styles from "./experience.module.css";

// 2026-11-25 (owner: "build the seasonal pages also"). Spring break pages go
// live months early so they have time to rank. 2026-12-16 (owner, on a call):
// the hub wears the Christmas page's frame ("I definitely want to look like
// the Christmas [page], but the background needs to be like something Florida
// spring break") and is built around the most iconic spring break categories,
// plus Spring break parties and Festivals and parades. Places and dated 2027
// events only (lib/springBreakCategories.js). Event rows are curated wf_events
// rows running between Mar 1 and Apr 11, 2027 (lib/springBreak.js), read per
// request from the hourly cached list: a build-time read is a deliberate skip
// and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + SPRING_BREAK_HUB_PATH;
const title = "Spring Break in Florida 2027: Beaches, Parties, Festivals and Things to Do";
const description = "Spring break 2027 in Florida (Mar 1 to Apr 11): beaches, parties, festivals and parades, theme parks, springs, boat trips and where to stay.";
const OG_URL = SITE_URL + "/api/og?t=" + encodeURIComponent("Spring Break in Florida 2027");

export const metadata = {
  title: springBreakSearchTitle("Florida"),
  description,
  alternates: { canonical: URL_ },
  robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
  openGraph: { title, description, url: URL_, type: "website", siteName: "Wayfind", images: [{ url: OG_URL, width: 1200, height: 630, alt: "Spring Break in Florida 2027" }] },
  twitter: { card: "summary_large_image", title, description, images: [OG_URL] },
};

// Theme only: colors, borders and shadows on the shared pieces
// (lib/holidayPageStandard.js). The sunset sky is lib/springBreakBackdrop.js.
// The sky is a fixed layer; clip-path keeps it inside the page so it never
// covers the site footer or anything else outside this main element.
const PAGE_CSS = STATEWIDE_HOLIDAY_HEADER_CSS + HOLIDAY_TOP_PICKS_CSS + STAY_NEARBY_CSS + SB_BACKDROP_CSS + `
[data-sb-hub]{--wf-holiday-action-bg:linear-gradient(180deg,#FFE08A,#FFB547);--wf-holiday-action-text:#1B1209;--line:#FF9E6A99;background:#2B1748;clip-path:inset(0)}
[data-sb-hub]::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:${SB_BG_GRADIENT}}
[data-sb-hub] .xm-hero h1{text-shadow:0 2px 14px rgba(43,23,72,.85)}
[data-sb-hub] .xm-lede{color:#FFF1DE;text-shadow:0 1px 8px rgba(43,23,72,.8)}
[data-sb-hub] .wf-holiday-quick-links a{border-color:#FFE08A;color:#FFF7EA;background:rgba(43,23,72,.55)}
[data-sb-hub] .wf-holiday-quick-links a[data-holiday-tickets]{background:linear-gradient(180deg,#FFE08A,#FFB547);border-color:#FFB547;color:#1B1209}
[data-sb-hub] .xm-picks-label{color:#FFF7EA;text-shadow:0 1px 8px rgba(43,23,72,.8)}
[data-sb-hub] .xm-pick{border:1.5px solid #FF9E6A;background:linear-gradient(165deg,#4A1E5E,#2A1240);box-shadow:0 8px 22px rgba(30,8,40,.55)}
[data-sb-hub] .xm-pick-photo{background:#2A1240;border-bottom-color:#FF9E6A}
[data-sb-hub] .xm-pick-ph{background:linear-gradient(180deg,#4A1E5E,#2A1240);color:#F7DCE4}
[data-sb-hub] .xm-pick-meta{color:#F7DCE4}
[data-sb-hub] .xm-pick-from-lbl,[data-sb-hub] .xm-pick-via{color:#F3CFDB}
[data-sb-hub] .xm-pick-buy{background:linear-gradient(180deg,#FFE08A,#FFB547);color:#1B1209;border-color:#FFB547}
main[data-sb-hub] .xm-card{border:1.5px solid #FF9E6A}
main[data-sb-hub] .xm-photo{border-bottom-color:#FF9E6A}
main[data-sb-hub] .xm-card :is(h2,h3){color:#FFFFFF;text-shadow:0 1px 3px rgba(0,0,0,.6)}
main[data-sb-hub] .xm-line{color:#F7DCE4;text-shadow:none}
main[data-sb-hub] .xm-line svg{color:#FFC65C}
main[data-sb-hub] .xm-buy{border:1.5px solid #FFB547;background:linear-gradient(180deg,#FFE08A,#FFB547);color:#1B1209}
main[data-sb-hub] .xm-buybox{border:1.5px solid #FFB547;background:linear-gradient(180deg,#FFE08A,#FFB547)}
main[data-sb-hub] .xm-buybox>.xm-buy{border:0;background:none}
main[data-sb-hub] .xm-buyalt{color:#3B2405}
main[data-sb-hub] .xm-buyalt a{color:#1B1209}
main[data-sb-hub] .xm-price,main[data-sb-hub] .xm-note,main[data-sb-hub] .xm-from,main[data-sb-hub] .xm-via{color:#F3CFDB;text-shadow:none}
main[data-sb-hub] .xm-via a{color:#FFE08A}
main[data-sb-hub] .xm-amt{color:#FFF7EA;text-shadow:none}
main[data-sb-hub] .xm-actions>button{border:1.5px solid #FF9E6A99;background:rgba(42,18,64,.8);color:#FFF7EA}
main[data-sb-hub] .xm-actions>button svg{color:#FFC65C}
main[data-sb-hub] .wf-staycities{border-color:#FF9E6A66;background:rgba(42,18,64,.78)}
`;

const sbAirports = () => [...MAIN_AIRPORT_CODES, "ECP", "SRQ", "RSW", "EYW"].map(airportByCode).filter(Boolean);

export default async function Page() {
  const model = await springBreakPageModel({ includeCuratedRows: true });
  const today = model.today;
  const sections = springBreakSections(model, { curatedRows: model.curatedRows, today });
  const picks = springBreakTopPicks(sections);
  const stayPicks = cityStayPicks({ surface: SB_STAY_SURFACE, bases: SB_STAY_BASES, today });
  const quickSummary = springBreakQuickSummary(model);
  const tableRows = springBreakQuickTableRows(model);
  const faq = springBreakFaq(model);
  const regionLinks = model.regions.filter((r) => r.hasPage);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Spring Break in Florida 2027", item: URL_ },
    ],
  };
  // The events named on the page first, then every other spring break event.
  const eventIds = new Set(sections.filter((s) => s.events).flatMap((s) => [...s.rows, ...s.more].map((r) => r.id)));
  const listed = [...model.all.filter((c) => eventIds.has(c.id)), ...model.all.filter((c) => !eventIds.has(c.id))];
  const itemList = seasonItemListSchema(listed, { siteUrl: SITE_URL, name: "Spring break 2027 events in Florida", url: URL_ });
  const schema = [breadcrumbs, springBreakFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])];
  const stay = stayPicks.length ? (
    <StayCityPicks picks={stayPicks} surface={SB_STAY_SURFACE} homesSurface={homesSurfaceFor(SB_STAY_SURFACE)} cssLoaded
      title="Hotels and whole homes by beach town" sub="Options in each spring break base. Pick your dates on the next page." />
  ) : null;

  return (
    <main className={theme.page} data-sb-hub="" data-wf-own-theme="">
      <style dangerouslySetInnerHTML={styleHtml(PAGE_CSS)} />
      <TicketCardStyles />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <CommerceClickBeacon surface={SPRING_BREAK_SURFACE} />
      <div className="sb-sky" aria-hidden="true" />
      <div className="sb-waves" aria-hidden="true" />
      <StatewideHolidayHeader />
      <div className={theme.content}>
        <div className="xm-main">
          <StatewideHolidayIntro title={<>Spring Break in Florida 2027</>} titleId="sb-title" id="sb-hero"
            summary="The beaches, parties, festivals and parades, theme parks and springs that make a Florida spring break, March 1 to April 11, 2027. Pick a category, then a place."
            quickLinks={<StatewideHolidayQuickLinks ticketsId={picks.length ? "xm-top-picks" : "sb-categories"} filtersId="sb-categories" />}
            actions={<div className="xm-share"><ShareButton url={pageShareUrl("/spring-break-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: SPRING_BREAK_SURFACE }} /></div>}>
            <TopPicks picks={picks} surface={SPRING_BREAK_SURFACE} labelId="sb-picks-label" fallbackText="Spring break" max={8} />
          </StatewideHolidayIntro>
        </div>
        <div className={styles.frame} data-spring-break-hub="">
          <SpringBreakCategoryNav sections={sections} />
          <SpringBreakSections sections={sections} stay={stay} />
          <AirportRides airports={sbAirports()} surface="spring_break_airports" kicker="Flying in for spring break?" title="Rent a car or book your airport ride" style={{ margin: "30px 0 0" }} />
          {regionLinks.length ? (
            <nav className={styles.regionNav} aria-label="Spring break by area" data-sb-area-nav="">
              <h2>Spring break 2027 by area</h2>
              <ul>
                <li><a href="/plan-my-day" data-plan-my-day-link="">Plan my day</a></li>
                {regionLinks.map((r) => <li key={r.id}><a href={r.path}>{r.label}</a></li>)}
              </ul>
            </nav>
          ) : null}
          {tableRows.length ? (
            <section className={styles.block} aria-labelledby="sb-quick-table" data-q1-table-wrap="">
              <h2 id="sb-quick-table">Every area at a glance</h2>
              <p className={styles.line} data-q1-answer-box="">{quickSummary}</p>
              <div className={styles.tableWrap}>
                <table className={styles.table} data-q1-table="">
                  <caption className={styles.srOnly}>Florida regions for Spring Break 2027</caption>
                  <thead>
                    <tr><th scope="col">Area</th><th scope="col">Events</th><th scope="col">Free</th><th scope="col">Best for</th></tr>
                  </thead>
                  <tbody>
                    {tableRows.map((row) => (
                      <tr key={row.id}>
                        <th scope="row">{row.href && !row.href.startsWith("#") ? <a href={row.href}>{row.label}</a> : row.label}</th>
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
          <section className={styles.block} aria-labelledby="sb-faq" data-q1-faq="">
            <h2 id="sb-faq">Spring Break 2027 in Florida: common questions</h2>
            {faq.map((item) => (
              <div key={item.q} className={styles.faqItem}>
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </section>
          <section className={styles.block} aria-labelledby="sb-more">
            <h2 id="sb-more">More ways to plan</h2>
            <ul>
              <li><a href="/guides/sarasota-bradenton-spring-training">Sarasota and Bradenton spring training 2027 (Orioles &amp; Pirates)</a></li>
              <li><a href="/guides/jupiter-west-palm-beach-spring-training">Jupiter and West Palm Beach spring training 2027</a></li>
              <li><a href="/florida/weekend/florida-strawberry-festival">Florida Strawberry Festival weekend in Plant City</a></li>
              <li><a href="/compare/siesta-key-vs-anna-maria-island">Compare Siesta Key vs Anna Maria Island</a></li>
              <li><a href="/compare/clearwater-beach-vs-siesta-key">Compare Clearwater Beach vs Siesta Key</a></li>
              <li><a href="/compare/miami-beach-vs-fort-lauderdale-beach">Compare Miami Beach vs Fort Lauderdale Beach</a></li>
              <li><a href="/best-beaches/tampa">Best beaches around Tampa Bay</a></li>
              <li><a href="/best-beaches/manatee-sarasota">Best beaches in Sarasota and Manatee</a></li>
              <li><a href="/valentines-day-in-florida">Valentine&rsquo;s Day 2027 in Florida</a></li>
              <li><a href="/florida-events">Every upcoming Florida event, checked against official sources</a></li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
