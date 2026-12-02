import { SITE_URL } from "../../lib/site";
import { NORMAL_MARK } from "../../lib/seasonalBrand";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { siteTodayParts } from "../../lib/siteTime";
import { styleHtml } from "../../lib/styleHtml";
import { nyePageModel } from "../../lib/newYearsEveData";
import { NYE_HUB_PATH, NYE_SURFACE, nyeItemListSchema } from "../../lib/newYearsEve";
import { nyeHolidayFeatured, nyeHolidayTicketRows } from "../../lib/newYearsEveHoliday";
import { nyeThemedRails } from "../../lib/newYearsEveRails";
import { withNyeRowExtras } from "../../lib/newYearsEveExtras";
import CommerceClickBeacon from "../components/CommerceClickBeacon";
import FieldVitals from "../components/FieldVitals";
import HolidayPromoSlot from "../components/HolidayPromoSlot";
import NewsletterSignup from "../components/NewsletterSignup";
import NewYearsAskSanta from "../components/NewYearsAskSanta";
import { pickCharacter, santaSeasonOpen } from "../components/companionCharacter";
import { TicketCard, TicketCardStyles } from "../components/ChristmasTicketCard";
import NewYearsHolidayBrowse from "../components/NewYearsHolidayBrowse";
import NewYearsEveRails from "../components/NewYearsEveRails";
import { WF_PLACE_CARD_CSS } from "../components/css";
import SeasonalSearchHub from "../components/SeasonalSearchHub";
import ShareButton from "../components/ShareButton";
import styles from "./experience.module.css";
import theme from "./theme.module.css";

// The model uses the shared hourly event cache. Read it at request time to
// distinguish unavailable local listings from an empty edition.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + NYE_HUB_PATH;
const description = "Plan New Year's Eve in Florida. Find free fireworks, early family countdowns and ticketed parties by area, with local start times and booking options.";
const titleFor = (year) => `New Year's Eve in Florida ${year}: Fireworks, Countdowns and Parties`;
const INITIAL_LIMIT = 18;
const TICKET_CHROME = { eventPage: "Full event page" };

export function generateMetadata() {
  const year = siteTodayParts().y;
  const title = titleFor(year);
  const hasArtwork = year === 2026;
  const imageUrl = SITE_URL + (hasArtwork
    ? "/og/florida-new-years-eve-2026.jpg"
    : "/api/og?t=" + encodeURIComponent(title));
  const imageAlt = hasArtwork
    ? "Wayfind’s New Year’s Eve in Florida guide for December 31, 2026, with fireworks reflecting over the Gulf."
    : title;
  return {
    title: title + " | Wayfind",
    description,
    alternates: { canonical: URL_ },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: {
      title, description, url: URL_, type: "website", siteName: "Wayfind",
      images: [{ url: imageUrl, alt: imageAlt, width: 1200, height: 630, type: hasArtwork ? "image/jpeg" : undefined }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: imageUrl, alt: imageAlt }] },
  };
}

function NewYearsHeader() {
  return (
    <header className={styles.header}>
      <a href="/" className={styles.brand} aria-label="Wayfind home">
        <picture>
          <source type="image/avif" srcSet={NORMAL_MARK.avif} />
          <source type="image/webp" srcSet={NORMAL_MARK.webp} />
          <img src={NORMAL_MARK.png} width={NORMAL_MARK.width} height={NORMAL_MARK.height} alt="Wayfind" />
        </picture>
      </a>
      <a className={styles.home} href="/">Go to Wayfind <span aria-hidden="true">→</span></a>
    </header>
  );
}

function FeaturedTickets({ rows }) {
  if (!rows.length) return null;
  return (
    <section className={styles.feature} aria-labelledby="nye-ticket-heading" data-nye-featured="">
      <h2 id="nye-ticket-heading">Top picks with tickets</h2>
      <p className={styles.disclosure}>Wayfind may earn a commission from partner ticket links.</p>
      <ul className={styles.rail}>
        {rows.map((row, index) => (
          <li key={row.id}>
            <TicketCard row={row} chrome={TICKET_CHROME} idPrefix="nye-pick-" headingLevel={3}
              priority={index === 0} surface={NYE_SURFACE} sharePath={NYE_HUB_PATH} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function Page() {
  const model = await nyePageModel({ includeCuratedRows: true });
  const year = model.year ?? siteTodayParts().y;
  const title = titleFor(year);
  // Start time, part of the day and Remind me facts on every card (owner
  // 2026-12-01: work like the Christmas page). Read from each listing's own data.
  const rows = withNyeRowExtras(nyeHolidayTicketRows(model, { curatedRows: model.curatedRows }), model.all, { today: model.today });
  const photosById = new Map(rows.filter((row) => row.photos.length).map((row) => [row.id, row.photos[0]]));
  const featured = nyeHolidayFeatured(rows);
  const rails = nyeThemedRails(model.all);
  const free = rows.filter((row) => row.isFree).length;
  // The same host as the Christmas page while his season is open (through Jan 1).
  const santaHosts = santaSeasonOpen(model.today) && pickCharacter(NYE_HUB_PATH, model.today) === "santa";
  const regions = model.regions.filter((region) => region.count > 0);
  const elsewhere = model.elsewhere.length;
  const areaOptions = elsewhere ? [...regions, { id: "elsewhere", label: "Elsewhere in Florida", count: elsewhere }] : regions;
  const regionLinks = regions.filter((region) => region.hasPage);
  const sarasotaArea = regions.find((region) => region.id === "sarasota-bradenton");
  const sarasotaArticle = year === 2026 ? sarasotaArea?.blog : null;
  const relatedArticles = regions.filter((region) => (
    region === sarasotaArea ? sarasotaArticle && !region.hasPage : region.blog
  ));
  const itemList = nyeItemListSchema(model.all.slice(0, INITIAL_LIMIT), { siteUrl: SITE_URL, name: title, url: URL_ });

  return (
    <main className={theme.page} data-nye-hub="" data-wf-own-theme="">
      <TicketCardStyles />
      {rails.length ? <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} /> : null}
      {itemList.numberOfItems ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} /> : null}
      <CommerceClickBeacon surface={NYE_SURFACE} />
      <FieldVitals />
      <div className={theme.sky} aria-hidden="true">
        <span className={theme.sparkles} />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={theme.burst} />)}
      </div>
      <div className={theme.content}>
        <div className={styles.frame}>
          <NewYearsHeader />
          <div className={styles.intro}>
            <div>
              <h1>New Year&rsquo;s Eve in Florida {year}</h1>
              <p>Fireworks, early family countdowns and parties across Florida on December 31.</p>
            </div>
            <div className={styles.actions}>
              {santaHosts ? <NewYearsAskSanta className={styles.ask} /> : null}
              <ShareButton url={pageShareUrl("/new-years-in-florida")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: NYE_SURFACE }} />
            </div>
          </div>
          <FeaturedTickets rows={featured} />
          <div className={styles.browseIntro}>
            {rows.length ? <p>{rows.length} {rows.length === 1 ? "plan" : "plans"}{free ? ` · ${free} free` : ""}. Times are local.</p> : null}
            {model.degraded ? <p role="status">Some local listings are temporarily unavailable.</p> : null}
          </div>
          <NewYearsHolidayBrowse rows={rows} regions={areaOptions} initialLimit={INITIAL_LIMIT} />
          <HolidayPromoSlot surface="new-years-in-florida" today={model.today} />
          <nav className={styles.regionNav} aria-label="New Year's Eve guides by area" data-nye-area-nav="">
            <h2>{regionLinks.length ? <>Explore New Year&rsquo;s Eve by area</> : <>Plan your night</>}</h2>
            <ul>
              {/* The itinerary builder's door, first in the row, as on the Christmas hub. */}
              <li><a href="/plan-my-day" data-plan-my-day-link="">Plan my day</a></li>
              {regionLinks.map((region) => {
                const article = region === sarasotaArea ? sarasotaArticle : null;
                return (
                  <li key={region.id} className={article ? styles.regionWithArticle : undefined}>
                    <a href={region.path}>{region.label}</a>
                    {article ? (
                      <a href={article.href} className={styles.regionArticle} aria-label={`Read article about ${article.label}`}>Read article</a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </nav>
          <NewYearsEveRails rails={rails} photosById={photosById} />
          <NewsletterSignup source="new-years" back="/new-years-in-florida" heading="Never miss a holiday weekend" style={{ padding: 0, margin: "28px 0 0", maxWidth: "none" }} />
          <section className={styles.more} aria-labelledby="nye-more">
            <h2 id="nye-more">More New Year&rsquo;s Eve ideas</h2>
            <ul>
              {year === 2026 ? <li><a href="/guides/florida-new-years-eve-2026">Florida New Year&rsquo;s Eve guide to fireworks and early countdowns</a></li> : null}
              {relatedArticles.map((region) => <li key={region.id}><a href={region.blog.href}>{region.blog.label}</a></li>)}
              <li><a href="/christmas-in-florida">Christmas lights and holiday outings in Florida</a></li>
              <li><a href="/valentines-day-in-florida">Valentine&rsquo;s Day in Florida</a></li>
              <li><a href="/spring-break-in-florida">Spring break in Florida</a></li>
            </ul>
          </section>
        </div>
        {year === 2026 ? <SeasonalSearchHub slug="new-years-in-florida" today={model.today} className={styles.guide} seoOnly /> : null}
      </div>
    </main>
  );
}
